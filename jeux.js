/* Mini-jeux des Pharmacogames de Noël : cinq jeux d'adresse originaux, dans l'esprit des bornes d'arcade
   et des micro-ordinateurs des années 80. Chargé à la demande par enigme.js, propre au site Vercel.
   Chaque jeu se dessine dans un canevas, dure un temps limité et rend une note de 0 à 10, un bilan et un score brut
   (onFin(note, bilan, brut)) : le score brut sert au classement de la porte.
   Le cœur de chaque jeu (règles, trajectoires) est séparé du dessin pour pouvoir être vérifié hors navigateur. */
(root => {
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", P = "#E5B4D9", V = "#B9A6F0", G = "#3E9B76", R = "#D8402B", B = "#8FC7E8";
  const W = 360, H = 480; // repère logique des jeux
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // Vibration du téléphone (vibre.js) : vib("tic" | "ok" | "coup" | "rate" | "bravo" | "boum"). Sans effet hors navigateur, sans le
  // fichier, en mouvement réduit. À appeler depuis le dessin ou les gestes d'un jeu, jamais depuis son cœur (simulé hors navigateur).
  const vib = n => { try { if (root.PharmacoVibre) root.PharmacoVibre(n); } catch (e) {} };

  /* ================= Bowling des flacons : le cœur ================= */
  const RB = 15, RQ = 11, RS = 7, GAUCHE = 46, DROITE = 314, DEPART = 526, HB = 574, B_HAUT = 66; // B_HAUT : hauteur de la feuille de marque en tête du bowling // HB : hauteur propre au bowling, la paillasse est plus longue que le repère commun
  // Réglages étalonnés par simulation (voir le banc d'essai) : ils fixent la difficulté.
  const REGL = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, cadence: 0.4, vitesse: 280, chute: 85, acc: 3, pas: 0.9, portee: 2, sy: 364, sl: 40, sv: 2.4, courbe: 200, couche: 4, hate: 0.08 };
  const PLACES = (() => { const q = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) q.push({ x: 180 + (i - r / 2) * 37, y: 180 - r * 32 }); return q; })();
  // La seringue de garde : elle balaie la paillasse d'un bord à l'autre, à la hauteur sy. sl = demi-longueur, sv = cadence.
  const xSeringue = t => 180 + ((DROITE - GAUCHE) / 2 - REGL.sl - RS) * Math.sin(t * REGL.sv);
  // Un lancer : la boule part de x avec un angle en degrés (0 = tout droit). debout[i] dit si le flacon i est encore là.
  // t0 = horloge de la seringue à l'instant du lancer (sans t0, pas de seringue).
  // effet = -1 (la boule crochète à gauche), 0 (tout droit) ou 1 (à droite) : le crochet se creuse en fin de course, comme sur une vraie piste.
  // cadence = allure de la seringue pendant ce lancer (1 par défaut) : elle presse le pas au fil des séries.
  function creerLancer(x, angle, debout, t0, effet, cadence) {
    const a = angle * Math.PI / 180;
    return {
      boule: { x, y: DEPART, vx: Math.sin(a) * 540, vy: -Math.cos(a) * 540, rigole: false, sortie: false, bloquee: false, tour: 0, effet: effet || 0 },
      quilles: PLACES.map((p, i) => ({ x: p.x, y: p.y, vx: 0, vy: 0, la: debout[i], tombee: false, rot: 0 })),
      ts: t0, cadence: cadence || 1, fini: false,
    };
  }
  function pasLancer(s, dt) {
    const b = s.boule;
    if (s.ts != null) {
      s.ts += dt * s.cadence;
      if (!b.sortie && !b.bloquee && !b.rigole) {
        const sx = xSeringue(s.ts), px = Math.max(sx - REGL.sl, Math.min(sx + REGL.sl, b.x));
        // Touchée, la boule repart vers le lanceur : le lancer est perdu.
        if (Math.hypot(b.x - px, b.y - REGL.sy) < RB + RS) { b.bloquee = true; b.vy = Math.abs(b.vy) * 0.45; b.vx = b.vx * 0.45 + (xSeringue(s.ts) - xSeringue(s.ts - dt)) / dt * 0.5; }
      }
    }
    if (!b.sortie) {
      if (b.effet && !b.rigole && !b.bloquee) b.vx += b.effet * REGL.courbe * 2 * Math.max(0, Math.min(1, (DEPART - b.y) / (DEPART - 208))) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * (9 + 5 * b.effet);
      if (!b.rigole && (b.x < GAUCHE + RB - 4 || b.x > DROITE - RB + 4)) { b.rigole = true; b.x = b.x < 180 ? GAUCHE - 8 : DROITE + 8; b.vx = 0; }
      if (b.y < -30 || b.y > HB + 30) b.sortie = true;
      if (!b.rigole) for (const q of s.quilles) {
        if (!q.la || q.tombee) continue;
        const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy);
        if (d < RB + RQ) {
          const nx = dx / d, ny = dy / d;
          q.tombee = true; q.vx = nx * REGL.elan + b.vx * 0.22; q.vy = ny * REGL.elan + b.vy * 0.22;
          const k = (b.vx * nx + b.vy * ny) * 0.3; b.vx -= k * nx; b.vy -= k * ny;
        }
      }
    }
    let bouge = false;
    for (const q of s.quilles) {
      if (!q.la || !q.tombee) continue;
      const v = Math.hypot(q.vx, q.vy);
      if (v < 14) { q.vx = q.vy = 0; continue; }
      bouge = true;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * v / 22;
      const f = Math.max(0, 1 - REGL.frein * dt); q.vx *= f; q.vy *= f;
      if (v > REGL.seuil) for (const o of s.quilles) {
        if (!o.la || o.tombee) continue;
        const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy);
        if (d >= RQ * 2 + REGL.couche) continue;                       // un flacon couché balaie plus large qu'un flacon debout
        // Choc de deux quilles de même masse : la vitesse portée par l'axe du choc passe au flacon percuté (part = relais),
        // le percuteur garde le reste et sa vitesse de travers : il dévie et peut en toucher un autre.
        const nx = dx / d, ny = dy / d, vn = q.vx * nx + q.vy * ny;
        if (vn <= REGL.seuil * 0.5) continue;
        o.tombee = true; o.vx = nx * vn * REGL.relais; o.vy = ny * vn * REGL.relais;
        q.vx -= nx * vn * REGL.relais; q.vy -= ny * vn * REGL.relais;
      }
    }
    s.fini = b.sortie && !bouge;
  }
  const tombees = s => s.quilles.filter(q => q.la && q.tombee).length;
  // Le début de la trajectoire d'un lancer, sans flacon ni seringue : sert à dessiner la ligne de visée, courbe comprise.
  function traceLancer(x, angle, effet, duree) {
    const s = creerLancer(x, angle, PLACES.map(() => false), undefined, effet), pts = [[x, DEPART - 20]];
    for (let i = 0; i < duree * 120 && !s.boule.rigole; i++) { pasLancer(s, 1 / 120); if (i % 6 === 5 && s.boule.y < DEPART - 20) pts.push([s.boule.x, s.boule.y]); }
    return pts;
  }

  /* ================= Le tennis de paillasse : le cœur ================= */
  // Réglages étalonnés par simulation (node outils/etalon-tennis.js) : ils fixent la difficulté.
  const RT = { v0: 300, vmax: 860, gain: 1.12, angle: 55, service: 22, demi: 34, demiA: 30, main: 1100, clavier: 430, robot: 210, erreur: 18, pause: 0.9 };
  const T_PAS = 1 / 240, T_RB = 11, T_EP = 6, T_G = 14, T_D = 346, T_YJ = 436, T_YA = 86, T_HAUT = 39;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  // Où la balle b coupera-t-elle la ligne y, rebonds sur les bords compris ?
  function viseTennis(b, y) {
    const L = T_D - T_G - 2 * T_RB, u = (((b.x + b.vx * (y - b.y) / b.vy - T_G - T_RB) % (2 * L)) + 2 * L) % (2 * L);
    return T_G + T_RB + (u > L ? 2 * L - u : u);
  }
  // Un match : cible est l'endroit où le joueur veut sa spatule. Le hasard (services, erreurs de l'automate) vient de la graine.
  function creerTennis(graine) {
    let a = graine || 20261213;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { t: 0, acc: 0, x: 180, cible: 180, ax: 180, avise: 180, balle: null, attente: 1.2, vers: 1, pour: 0, contre: 0, echange: 0, record: 0, renvois: 0, serie: 0, suite: 0, tape: [-9, -9], msg: "", msgT: -9, h, fini: false };
  }
  // L'automate choisit où attendre la balle qui monte vers lui : le bon endroit, à une erreur près qui grandit avec la vitesse.
  function automateVise(s, b) {
    const g = (s.h() + s.h() + s.h() + s.h() - 2) * 1.7;
    s.avise = viseTennis(b, T_YA + T_EP + T_RB) + g * RT.erreur * Math.hypot(b.vx, b.vy) / RT.v0;
  }
  // Renvoi par la raquette centrée en px : l'angle de départ dépend du point d'impact, et la balle accélère.
  function renvoi(s, b, px, demi, sens) {
    const u = borne((b.x - px) / (demi + T_RB * 0.7), -1, 1), a = u * RT.angle * Math.PI / 180, v = Math.min(RT.vmax, Math.hypot(b.vx, b.vy) * RT.gain);
    b.vx = Math.sin(a) * v; b.vy = sens * Math.cos(a) * v;
    b.y = sens < 0 ? T_YJ - T_EP - T_RB : T_YA + T_EP + T_RB;
    s.echange++; s.record = Math.max(s.record, s.echange); s.tape[sens < 0 ? 0 : 1] = s.t;
    if (sens < 0) { s.renvois++; s.suite = Math.max(s.suite, ++s.serie); automateVise(s, b); }
  }
  function unPasTennis(s, duree) {
    const dt = T_PAS;
    s.t += dt;
    if (s.t >= duree) { s.fini = true; return; }
    s.x += borne(borne(s.cible, T_G + RT.demi, T_D - RT.demi) - s.x, -RT.main * dt, RT.main * dt);
    const b = s.balle;
    // Sans balle montante, l'automate se replace : au centre, en suivant un peu la balle qui descend.
    if (!b) s.avise = 180; else if (b.vy > 0) s.avise = 180 + (b.x - 180) * 0.35;
    s.ax += borne(borne(s.avise, T_G + RT.demiA, T_D - RT.demiA) - s.ax, -RT.robot * dt, RT.robot * dt);
    if (!b) {
      s.attente -= dt;
      if (s.attente <= 0) {
        const a = (s.h() * 2 - 1) * RT.service * Math.PI / 180;
        s.balle = { x: 180, y: 261, vx: Math.sin(a) * RT.v0, vy: s.vers * Math.cos(a) * RT.v0, tour: 0 }; s.echange = 0; s.serie = 0;
        if (s.vers < 0) automateVise(s, s.balle);
      }
      return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * b.vx / 110;
    if (b.x < T_G + T_RB) { b.x = 2 * (T_G + T_RB) - b.x; b.vx = Math.abs(b.vx); }
    else if (b.x > T_D - T_RB) { b.x = 2 * (T_D - T_RB) - b.x; b.vx = -Math.abs(b.vx); }
    // Zone de frappe plus épaisse que le plus grand pas de la balle : elle ne peut pas traverser une raquette.
    if (b.vy > 0 && b.y + T_RB >= T_YJ - T_EP && b.y <= T_YJ && Math.abs(b.x - s.x) <= RT.demi + T_RB * 0.7) renvoi(s, b, s.x, RT.demi, -1);
    else if (b.vy < 0 && b.y - T_RB <= T_YA + T_EP && b.y >= T_YA && Math.abs(b.x - s.ax) <= RT.demiA + T_RB * 0.7) renvoi(s, b, s.ax, RT.demiA, 1);
    if (b.y > H + 14) { s.contre++; s.vers = 1; s.msg = "En quarantaine…"; s.msgT = s.t; s.balle = null; s.attente = RT.pause; }
    else if (b.y < T_HAUT + 6) { s.pour++; s.vers = -1; s.msg = "Comprimé libéré !"; s.msgT = s.t; s.balle = null; s.attente = RT.pause; }
  }
  // Pas fixe, comme le flipper : la physique avance par tranches de 1/240 s quel que soit le rythme d'affichage.
  function pasTennis(s, dt, duree) { s.acc += dt; while (s.acc >= T_PAS && !s.fini) { s.acc -= T_PAS; unPasTennis(s, duree); } }
  // La note : la part des points gagnés, ramenée sur 10 (6 points gagnés sur 10 joués = 6 sur 10).
  const noteTennis = s => s.pour + s.contre ? Math.round(10 * s.pour / (s.pour + s.contre)) : 0;

  /* ================= La hotte en folie : le cœur ================= */
  const TOTAL = 40;
  // Même pluie de particules pour tout le monde : le hasard est tiré d'une graine fixe.
  function pluie() {
    let a = 20261225;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const L = [];
    for (let i = 0; i < TOTAL; i++) L.push({ t: 0.8 + i * REGL.pas + h() * 0.5, x: 34 + h() * 292, r: 12 + Math.floor(h() * 3) * 2.5, amp: 10 + h() * 26, ph: h() * 6.28, k: Math.floor(h() * 3) });
    return L;
  }
  function creerTir() {
    return { t: 0, x: 180, cible: 180, tirs: [], germes: [], file: pluie(), suivant: 0, recharge: 0, touches: 0, rates: 0, serie: 0, record: 0, gouttes: 0, points: 0, eclats: [], fini: false };
  }
  // Le barème : chaque particule vaut de 10 points (touchée au ras du plan de travail) à 20 (touchée sous le filtre),
  // plus un bonus de série : 1 point par particule déjà neutralisée d'affilée, 10 au plus. Laisser passer une particule remet la série à zéro.
  const TIR_PALIER = 85, TIR_MAX = 1145;                                          // 1 point de note par tranche de 85 points ; score parfait théorique
  const pointsTir = (y, serie) => 10 + Math.max(0, Math.min(10, Math.round((446 - y) / 36))) + Math.min(10, serie - 1);
  function pasTir(s, dt, duree) {
    s.t += dt;
    const dx = s.cible - s.x, vmax = REGL.vitesse * dt;
    s.x += Math.max(-vmax, Math.min(vmax, dx));
    s.recharge -= dt;
    if (s.recharge <= 0) { s.tirs.push({ x: s.x, y: 408 }); s.gouttes++; s.recharge = REGL.cadence; }
    while (s.suivant < s.file.length && s.file[s.suivant].t <= s.t) { const g = s.file[s.suivant++]; s.germes.push({ x0: g.x, x: g.x, y: -20, r: g.r, amp: g.amp, ph: g.ph, k: g.k, v: REGL.chute + s.t * REGL.acc }); }
    for (const t of s.tirs) t.y -= 520 * dt;
    s.tirs = s.tirs.filter(t => t.y > -10);
    for (const g of s.germes) {
      g.y += g.v * dt;
      g.x = Math.max(g.r + 20, Math.min(W - g.r - 20, g.x0 + Math.sin(g.ph + g.y / 34) * g.amp));
      for (const t of s.tirs) if (!t.mort && Math.hypot(t.x - g.x, t.y - g.y) < g.r + REGL.portee) { t.mort = g.mort = true; s.touches++; s.serie++; if (s.serie > s.record) s.record = s.serie; const pts = pointsTir(g.y, s.serie); s.points += pts; s.eclats.push({ x: g.x, y: g.y, t: 0, k: g.k, pts }); break; }
      if (!g.mort && g.y > 446) { g.mort = true; s.rates++; s.serie = 0; s.eclats.push({ x: g.x, y: 452, t: 0, k: -1 }); }
    }
    s.tirs = s.tirs.filter(t => !t.mort);
    s.germes = s.germes.filter(g => !g.mort);
    for (const e of s.eclats) e.t += dt;
    s.eclats = s.eclats.filter(e => e.t < 0.45);
    if (s.t >= duree || (s.suivant >= s.file.length && !s.germes.length)) s.fini = true;
  }
  const noteTir = s => Math.min(10, Math.floor(s.points / TIR_PALIER));

  /* ================= Le flipper du préparatoire : le cœur ================= */
  // Réglages étalonnés par simulation (node outils/etalon.js) : ils fixent la difficulté.
  const RF = { g: 820, vmax: 960, monte: 20, descend: 14, repos: 0.5, leve: -0.5, long: 62, kick: 400, bouchon: 10, etiquette: 25, deja: 5, lot: 150, relance: 2, perte: 40, palier: 80, delai: 1.2, fronde: 5, tilts: 3, tiltPause: 2 };
  const F_PAS = 1 / 240, F_RB = 8, F_EP = 5;
  const F_H = 560, F_BAS = 410;   // plateau plus long que les autres jeux ; F_BAS : là où les parois deviennent les guides
  const F_MURS = [[10, F_BAS, 10, 110], [10, 110, 70, 49], [70, 49, 290, 49], [290, 49, 350, 110], [350, 110, 350, F_BAS], [10, F_BAS, 104, 488], [350, F_BAS, 256, 488], [104, 488, 120, F_H], [256, 488, 240, F_H]];
  // Les frondes : deux triangles au-dessus des batteurs, dont le grand côté renvoie la bille. Derrière chacune, un couloir mène au batteur.
  const F_FRONDES = [{ a: [44, 322], b: [44, 398], c: [86, 432], n: [0.934, -0.357] }, { a: [316, 322], b: [316, 398], c: [274, 432], n: [-0.934, -0.357] }];
  const F_PLOTS = [{ x: 118, y: 292, r: 6 }, { x: 242, y: 292, r: 6 }];
  const F_BOUCHONS = [{ x: 112, y: 160, r: 19 }, { x: 248, y: 160, r: 19 }, { x: 180, y: 238, r: 19 }, { x: 180, y: 348, r: 14 }];
  const F_ETIQ = [[17, 165, 17, 197], [17, 232, 17, 264], [164, 57, 196, 57], [343, 165, 343, 197], [343, 232, 343, 264]];
  const F_PIVOTS = [{ x: 108, y: 494, sens: 1 }, { x: 252, y: 494, sens: -1 }];
  const boutBatteur = (i, ang) => { const p = F_PIVOTS[i]; return [p.x + p.sens * Math.cos(ang) * RF.long, p.y + Math.sin(ang) * RF.long]; };
  // Une partie : g et d disent si les batteurs gauche et droit sont tenus levés.
  function creerFlipper(graine) {
    let a = graine || 20261207;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { t: 0, acc: 0, score: 0, pertes: 0, lots: 0, coups: 0, lancers: 0, lot: F_ETIQ.map(() => false), tape: F_BOUCHONS.map(() => -9), bille: null, attente: 0.9, g: false, d: false, ang: [RF.repos, RF.repos], vit: [0, 0], calme: 0, msg: "", msgT: -9, serie: 0, serieT: -9, choc: null, tilts: 0, tiltT: -9, frondeT: [-9, -9], h, fini: false };
  }
  // La bille touche-t-elle le segment (épaisseur ep) ? Si oui, elle est repoussée dehors et on rend la normale.
  function contact(b, x1, y1, x2, y2, ep) {
    const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy)));
    const cx = x1 + dx * u, cy = y1 + dy * u, nx = b.x - cx, ny = b.y - cy, d = Math.hypot(nx, ny), R = F_RB + ep;
    if (d >= R || d === 0) return null;
    b.x = cx + nx / d * R; b.y = cy + ny / d * R;
    return { nx: nx / d, ny: ny / d, cx, cy };
  }
  // Rebond d'élasticité e sur une surface qui se déplace à (vsx, vsy). Rend la vitesse d'approche.
  function rebond(b, c, e, vsx, vsy) {
    const vn = (b.vx - vsx) * c.nx + (b.vy - vsy) * c.ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * c.nx; b.vy -= (1 + e) * vn * c.ny; }
    return -vn;
  }
  // Une série : des touches qui s'enchaînent à moins de RF.delai secondes. Elle ne rapporte rien, elle sert au spectacle.
  function marquer(s, x, y) { s.serie = s.t - s.serieT < RF.delai ? s.serie + 1 : 1; s.serieT = s.t; s.serieMax = Math.max(s.serieMax || 0, s.serie); s.choc = { x, y, n: s.serie }; }
  function unPasFlipper(s, duree) {
    const dt = F_PAS;
    s.t += dt;
    if (s.t >= duree) { s.fini = true; return; }
    for (let i = 0; i < 2; i++) {
      const vise = (i ? s.d : s.g) ? RF.leve : RF.repos, av = s.ang[i], w = vise < av ? -RF.monte : vise > av ? RF.descend : 0;
      let n = av + w * dt; if ((w < 0 && n < vise) || (w > 0 && n > vise)) n = vise;
      s.vit[i] = (n - av) / dt; s.ang[i] = n;
    }
    if (!s.bille) {
      s.attente -= dt;
      if (s.attente <= 0) { const k = s.lancers++ % 2 ? -1 : 1; s.bille = { x: 180 - k * (151 + s.h() * 4), y: 104, vx: k * (1 + s.h() * 5), vy: 0 }; s.calme = 0; }
      return;
    }
    const b = s.bille;
    b.vy += RF.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    let tenue = false;
    for (let i = 0; i < 2; i++) {
      const p = F_PIVOTS[i], bout = boutBatteur(i, s.ang[i]), c = contact(b, p.x, p.y, bout[0], bout[1], F_EP);
      if (!c) continue;
      const w = s.vit[i] * p.sens;
      rebond(b, c, 0.3, -w * (c.cy - p.y), w * (c.cx - p.x));
      if ((i ? s.d : s.g)) tenue = true;
    }
    for (const m of F_MURS) { const c = contact(b, m[0], m[1], m[2], m[3], 0); if (c) rebond(b, c, 0.45, 0, 0); }
    F_FRONDES.forEach((f, i) => {
      for (const [p, q] of [[f.a, f.b], [f.b, f.c]]) { const c = contact(b, p[0], p[1], q[0], q[1], 0); if (c) rebond(b, c, 0.45, 0, 0); }
      const c = contact(b, f.a[0], f.a[1], f.c[0], f.c[1], 0);
      if (!c) return;
      const vn = b.vx * f.n[0] + b.vy * f.n[1];
      if (c.nx * f.n[0] + c.ny * f.n[1] > 0.3 && vn < -50) { const sortie = Math.max(-vn, RF.kick * 0.9); b.vx += (sortie - vn) * f.n[0]; b.vy += (sortie - vn) * f.n[1]; s.score += RF.fronde; s.frondeT[i] = s.t; marquer(s, c.cx, c.cy); }
      else rebond(b, c, 0.45, 0, 0);
    });
    for (const o of F_PLOTS) {
      const nx = b.x - o.x, ny = b.y - o.y, d = Math.hypot(nx, ny), R = o.r + F_RB;
      if (d < R && d > 0) { b.x = o.x + nx / d * R; b.y = o.y + ny / d * R; rebond(b, { nx: nx / d, ny: ny / d }, 0.6, 0, 0); }
    }
    F_ETIQ.forEach((m, i) => {
      const c = contact(b, m[0], m[1], m[2], m[3], 3);
      if (!c || rebond(b, c, 0.5, 0, 0) < 40) return;
      marquer(s, c.cx, c.cy);
      if (s.lot[i]) { s.score += RF.deja; return; }
      s.lot[i] = true; s.score += RF.etiquette;
      if (s.lot.every(Boolean)) { s.score += RF.lot; s.lots++; s.lot = s.lot.map(() => false); s.msg = "Lot libéré ! +" + RF.lot; s.msgT = s.t; }
    });
    F_BOUCHONS.forEach((o, i) => {
      const nx = b.x - o.x, ny = b.y - o.y, d = Math.hypot(nx, ny), R = o.r + F_RB;
      if (d >= R || d === 0) return;
      const ux = nx / d, uy = ny / d, vn = b.vx * ux + b.vy * uy, sortie = Math.max(-vn, RF.kick);
      b.x = o.x + ux * R; b.y = o.y + uy * R;
      b.vx += (sortie - vn) * ux; b.vy += (sortie - vn) * uy;
      s.score += RF.bouchon; s.tape[i] = s.t; marquer(s, o.x + ux * o.r, o.y + uy * o.r);
    });
    if (b.y < F_BAS) b.x = Math.max(10 + F_RB, Math.min(350 - F_RB, b.x));   // filet de sécurité : jamais hors des parois
    if (b.y < 49 + F_RB) { b.y = 49 + F_RB; if (b.vy < 0) b.vy = -b.vy * 0.45; }
    const v = Math.hypot(b.vx, b.vy);
    if (v > RF.vmax) { b.vx *= RF.vmax / v; b.vy *= RF.vmax / v; }
    // Déblocage : une bille immobile ailleurs que sur un batteur tenu levé reçoit un coup de pouce.
    s.calme = v < 30 && !tenue ? s.calme + dt : 0;
    if (s.calme > 1.2) { b.vx = (s.h() - 0.5) * 300; b.vy = -330; s.calme = 0; s.coups++; }
    if (b.y > F_H + 16) { s.bille = null; s.pertes++; s.attente = RF.relance; s.score = Math.max(0, s.score - RF.perte); s.lot = s.lot.map(() => false); s.serie = 0; s.msg = "Bille perdue : -" + RF.perte; s.msgT = s.t; }
    else if (!(b.x > -20 && b.x < W + 20 && b.y > 0)) { s.bille = null; s.attente = 0.3; }                   // ne devrait pas arriver
  }
  // Pas fixe : quel que soit le rythme d'affichage, la physique avance par tranches de 1/240 s.
  // Secouer la table (« tilt ») : les batteurs reviennent au repos et la bille reçoit une bourrade. Trois fois par partie,
  // et sans effet sur une bille déjà passée sous les batteurs : ce n'est pas un sauvetage.
  function secouerFlipper(s) {
    if (s.fini || s.tilts >= RF.tilts || s.t - s.tiltT < RF.tiltPause) return false;
    s.tilts++; s.tiltT = s.t; s.g = s.d = false; s.ang = [RF.repos, RF.repos]; s.vit = [0, 0]; s.calme = 0;
    const b = s.bille;
    if (b && b.y < F_PIVOTS[0].y + 6) { b.vx += (s.h() - 0.5) * 320; b.vy = Math.min(b.vy, 0) - 300; }
    s.msg = "Tilt ! Reste " + (RF.tilts - s.tilts); s.msgT = s.t;
    return true;
  }
  function pasFlipper(s, dt, duree) { s.acc += dt; while (s.acc >= F_PAS && !s.fini) { s.acc -= F_PAS; unPasFlipper(s, duree); } }
  const noteFlipper = s => Math.min(10, Math.floor(s.score / RF.palier));

  /* ================= Le labyrinthe de la ZAC : le cœur ================= */
  // Une grille de 15 x 18 cases, parcourue case par case, sans aucune impasse : une salle et son mobilier. Le jeton ramasse les étiquettes ;
  // trois germes le cherchent, chacun à sa façon, et ne le sentent que de près (flair, en cases de couloir).
  const RL = { allure: 4.6, germe: 4.3, palier: 13, amende: 8, prime: 3, fige: 4, abri: 2, arret: 0.8, contact: 0.6, avance: 4 };
  const L_PLAN = [
    "###############",
    "#.............#",
    "#.##.###.##.#.#",
    "#.##.###.##.#.#",
    "#o..........#.#",
    "#.#.##.##.#...#",
    "#.#.##.##.#.#.#",
    "#.............#",
    "#.###.#.#.###.#",
    "#.....#.#....o#",
    "#.#.#.....#.#.#",
    "#.#.###o###.#.#",
    "#.............#",
    "#.##.#.##.#.#.#",
    "#.##.#.##.#.#.#",
    "#...... ......#",
    "#...#######...#",
    "###############"];
  const L_NC = 15, L_NR = 18, L_PAS = 1 / 120, L_DEPART = [7, 15];
  const L_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];                       // haut, droite, bas, gauche
  // Le pisteur suit la trace, l'embusqué vise quelques cases devant le préparateur, le vagabond erre et ne réagit que de près.
  const L_GERMES = [{ c: 1, r: 1, flair: 9, zele: 0.85, attente: 1 }, { c: 13, r: 1, flair: 11, zele: 0.75, attente: 2.5 }, { c: 7, r: 1, flair: 5, zele: 0.9, attente: 4 }];
  const lOuvert = (c, r) => { const k = (L_PLAN[r] || "")[c]; return !!k && k !== "#"; };
  // Distance en cases de couloir depuis une case vers toutes les autres.
  function lDistances(c, r) {
    const d = new Int16Array(L_NC * L_NR).fill(999), f = [c + r * L_NC];
    d[f[0]] = 0;
    for (let i = 0; i < f.length; i++) {
      const k = f[i], x = k % L_NC, y = (k - x) / L_NC;
      for (const [dx, dy] of L_DIRS) { const n = k + dx + dy * L_NC; if (d[n] === 999 && lOuvert(x + dx, y + dy)) { d[n] = d[k] + 1; f.push(n); } }
    }
    return d;
  }
  const lPos = e => e.d < 0 ? [e.c, e.r] : [e.c + L_DIRS[e.d][0] * e.p, e.r + L_DIRS[e.d][1] * e.p];
  function lRemplir(s) {
    s.reste = 0;
    for (let r = 0; r < L_NR; r++) for (let c = 0; c < L_NC; c++) { const k = L_PLAN[r][c]; s.objets[c + r * L_NC] = k === "." ? 1 : k === "o" ? 2 : 0; if (k === ".") s.reste++; }
  }
  function lRenvoi(g, attente) { const o = L_GERMES[g.type]; g.c = o.c; g.r = o.r; g.d = -1; g.p = 0; g.attente = attente; }
  function creerLaby(graine) {
    let a = graine || 20261219;
    const hasard = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const s = { t: 0, acc: 0, hasard, j: { c: L_DEPART[0], r: L_DEPART[1], d: -1, p: 0, veut: -1, vu: 2 }, germes: L_GERMES.map((o, i) => ({ type: i, c: o.c, r: o.r, d: -1, p: 0, flair: o.flair, zele: o.zele, attente: o.attente })),
      objets: new Uint8Array(L_NC * L_NR), reste: 0, etiq: 0, compte: 0, prises: 0, sprays: 0, elimines: 0, lots: 0, fige: 0, abri: 0, arret: 0, msg: "", msgT: -9, fini: false };
    lRemplir(s); lFlairer(s);
    return s;
  }
  // Ce que les germes peuvent sentir : la trace du préparateur, et la case qu'il vise quelques pas plus loin.
  function lFlairer(s) {
    const j = s.j; let c = j.c, r = j.r;
    s.piste = lDistances(c, r);
    if (j.d >= 0) for (let i = 0; i < RL.avance && lOuvert(c + L_DIRS[j.d][0], r + L_DIRS[j.d][1]); i++) { c += L_DIRS[j.d][0]; r += L_DIRS[j.d][1]; }
    s.devant = c === j.c && r === j.r ? s.piste : lDistances(c, r);
  }
  function lRamasser(s) {
    const k = s.j.c + s.j.r * L_NC, o = s.objets[k];
    if (!o) return;
    s.objets[k] = 0;
    if (o === 2) { s.fige = RL.fige; s.sprays++; s.msg = "Bionettoyage !"; s.msgT = s.t; return; }
    s.etiq++; s.compte++;
    if (--s.reste === 0) { lRemplir(s); s.lots++; s.msg = "Lot complet !"; s.msgT = s.t; }
  }
  // Le préparateur : le virage demandé (veut) est gardé en mémoire jusqu'à la première case où il devient possible.
  function lJoueur(s, dist) {
    const j = s.j, va = d => d >= 0 && lOuvert(j.c + L_DIRS[d][0], j.r + L_DIRS[d][1]);
    const choix = () => { const d = va(j.veut) ? j.veut : va(j.d) ? j.d : -1; if (d !== j.d) { j.d = d; if (d >= 0) j.vu = d; lFlairer(s); } };
    if (j.d >= 0 && j.p > 0 && j.veut === (j.d + 2) % 4) { j.c += L_DIRS[j.d][0]; j.r += L_DIRS[j.d][1]; j.p = 1 - j.p; j.d = j.vu = j.veut; lFlairer(s); }   // demi-tour immédiat
    if (j.p === 0) choix();
    if (j.d < 0) return;
    j.p += dist;
    if (j.p >= 1) {
      const reste = j.p - 1;
      j.c += L_DIRS[j.d][0]; j.r += L_DIRS[j.d][1]; j.p = 0;
      lRamasser(s);
      const avant = j.d; choix(); if (j.d === avant) lFlairer(s);
      if (j.d >= 0) j.p = reste;
    }
  }
  // Un germe ne fait jamais demi-tour. À chaque case, s'il sent le préparateur et ne se trompe pas, il prend le plus court ; sinon il erre.
  function lChoisir(s, g) {
    const dos = g.d < 0 ? -1 : (g.d + 2) % 4, opts = [];
    for (let d = 0; d < 4; d++) if (d !== dos && lOuvert(g.c + L_DIRS[d][0], g.r + L_DIRS[d][1])) opts.push(d);
    if (!opts.length) opts.push(dos);
    let d = opts[Math.floor(s.hasard() * opts.length)];
    const k = g.c + g.r * L_NC, carte = g.type === 1 ? s.devant : s.piste, suit = s.hasard() < g.zele;
    if (suit && s.abri <= 0 && s.piste[k] <= g.flair) { let m = 1e9; for (const o of opts) { const v = carte[k + L_DIRS[o][0] + L_DIRS[o][1] * L_NC]; if (v < m) { m = v; d = o; } } }
    g.d = d;
  }
  function unPasLaby(s, duree) {
    const dt = L_PAS, j = s.j;
    s.t += dt;
    if (s.t >= duree) { s.fini = true; return; }
    if (s.fige > 0) s.fige -= dt;
    if (s.abri > 0) s.abri -= dt;
    if (s.arret > 0) s.arret -= dt; else lJoueur(s, RL.allure * dt);
    const pj = lPos(j);
    for (const g of s.germes) {
      if (g.attente > 0) {                                                 // encore dans sa bouche d'aération : inoffensif
        g.attente -= dt;
        if (g.attente <= 0 && Math.abs(g.c - pj[0]) + Math.abs(g.r - pj[1]) < 2.5) g.attente = 0.3;   // il ne sort pas sous les pieds du préparateur
        continue;
      }
      if (s.fige <= 0) {
        if (g.d < 0) lChoisir(s, g);
        g.p += RL.germe * dt;
        if (g.p >= 1) { g.c += L_DIRS[g.d][0]; g.r += L_DIRS[g.d][1]; g.p -= 1; lChoisir(s, g); }
      }
      const pg = lPos(g);
      if (Math.abs(pg[0] - pj[0]) + Math.abs(pg[1] - pj[1]) >= RL.contact) continue;
      // Germe figé : un coup de lingette, il est éliminé (prime au compteur) et repart de sa bouche d'aération.
      if (s.fige > 0) { lRenvoi(g, 2); s.elimines++; s.compte += RL.prime; s.msg = "Germe éliminé ! +" + RL.prime; s.msgT = s.t; continue; }
      if (s.abri > 0) continue;
      // Contamination : amende au compteur, tout le monde repart de sa place, la partie continue.
      s.prises++; s.compte = Math.max(0, s.compte - RL.amende);
      s.germes.forEach((x, i) => lRenvoi(x, 1 + i * 1.2));
      j.c = L_DEPART[0]; j.r = L_DEPART[1]; j.d = j.veut = -1; j.p = 0; j.vu = 2;
      s.arret = RL.arret; s.abri = RL.arret + RL.abri; s.msg = "Contamination ! −" + RL.amende; s.msgT = s.t;
      lFlairer(s);
      break;
    }
  }
  function pasLaby(s, dt, duree) { s.acc += dt; while (s.acc >= L_PAS && !s.fini) { s.acc -= L_PAS; unPasLaby(s, duree); } }
  const noteLaby = s => Math.min(10, Math.floor(s.compte / RL.palier));

  /* ================= Dessin et commandes (navigateur seulement) ================= */
  function monter(el, hauteur) {
    const cv = document.createElement("canvas");
    cv.className = "pj-cv";
    cv.tabIndex = 0;
    cv.setAttribute("role", "application");
    // Sur téléphone, un appui long ou répété ne doit ni sélectionner le jeu ni ouvrir le menu copier / coller.
    cv.style.userSelect = cv.style.webkitUserSelect = "none"; cv.style.webkitTouchCallout = "none";
    for (const t of ["selectstart", "contextmenu"]) cv.addEventListener(t, e => e.preventDefault());
    el.innerHTML = "";
    el.appendChild(cv);
    const ctx = cv.getContext("2d");
    // Sur ordinateur (fenêtre d'au moins 1000 px, souris), le jeu prend la largeur libre et tient en entier dans la hauteur
    // de la fenêtre ; ailleurs, rien ne change. Agrandissement visuel seul : le jeu calcule toujours dans ses coordonnées.
    const grand = () => !!(window.matchMedia && matchMedia("(min-width:1000px) and (hover:hover) and (pointer:fine)").matches);
    const taille = () => {
      const g = grand();
      el.style.maxWidth = ""; // place libre mesurée sans contrainte, puis, sur ordinateur, la zone épouse le jeu (le tableau final s'y pose)
      // Un bouton posé juste avant la zone (sortie d'un essai, enigme.js) tient à l'écran avec le jeu : sa hauteur est retirée.
      // Barre de la page (enigme.js : plein écran, sortie d'un essai) : sa hauteur aussi. En plein écran (classe eg-plein sur la page),
      // le jeu prend toute la place sous la barre, sur tout appareil, en gardant ses proportions.
      const av = el.previousElementSibling, barre = av && (av.tagName === "BUTTON" || av.classList.contains("eg-jbar")) ? av.offsetHeight + (parseFloat(getComputedStyle(av).marginBottom) || 0) : 0;
      const plein = document.documentElement.classList.contains("eg-plein"), vv = window.visualViewport;
      const w = plein ? Math.max(160, Math.floor(Math.min((vv ? vv.width : window.innerWidth) - 12, ((vv ? vv.height : window.innerHeight) - barre - 14) * W / hauteur)))
        : g ? Math.max(300, Math.floor(Math.min((el.clientWidth || 320) - 6, (window.innerHeight - 30 - barre) * W / hauteur))) : Math.min(el.clientWidth || 320, 430);
      const r = Math.min(window.devicePixelRatio || 1, 2.5, g || plein ? Math.sqrt(2.4e6 * W / (w * w * hauteur)) : 9);
      if (g || plein) el.style.maxWidth = (w + (plein ? 0 : 6)) + "px";
      el.style.top = plein ? barre + "px" : "";
      cv.style.width = w + "px"; cv.style.height = Math.round(w * hauteur / W) + "px";
      cv.width = Math.round(w * r); cv.height = Math.round(w * hauteur / W * r);
      ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    };
    taille();
    window.addEventListener("resize", taille);
    const xDe = e => (e.clientX - cv.getBoundingClientRect().left) / cv.getBoundingClientRect().width * W;
    return { cv, ctx, xDe, liberer: () => window.removeEventListener("resize", taille) };
  }
  const trait = (ctx, w) => { ctx.strokeStyle = N; ctx.lineWidth = w || 3; ctx.lineJoin = "round"; ctx.lineCap = "round"; };
  function texte(ctx, t, x, y, px, coul, align) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.fillStyle = coul || N; ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.fillText(t, x, y); }
  // Bandeau commun : libellé à gauche, chrono à droite, barre de temps.
  function bandeau(ctx, gauche, reste, duree) {
    ctx.fillStyle = N; ctx.fillRect(0, 0, W, 34);
    texte(ctx, gauche, 12, 18, 15, Y, "left");
    texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 12, 18, 15, reste <= 5 ? O : C, "right");
    ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, 34, W, 5);
    ctx.fillStyle = reste <= 5 ? O : Y; ctx.fillRect(0, 34, W * Math.max(0, reste / duree), 5);
  }
  function flacon(ctx, x, y, rot, coul) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    trait(ctx, 2.4);
    ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-8, -9, 16, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(-8, 0, 16, 11, [0, 0, 4, 4]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, -14, 12, 6, 2); ctx.fill();
    ctx.restore();
  }
  function boucle(etape) {
    let avant = performance.now(), vivant = true;
    const tour = t => { if (!vivant) return; const dt = Math.min(0.05, (t - avant) / 1000); avant = t; etape(dt); if (vivant) requestAnimationFrame(tour); };
    requestAnimationFrame(tour);
    return () => { vivant = false; };
  }

  /* ----- Bowling des flacons : une vraie partie de bowling, dix séries, score de 0 à 300 ----- */
  // Feuille de marque : feuille[série] = flacons renversés à chaque tir de la série (deux tirs, un seul après un strike,
  // jusqu'à trois dans la dixième). Comptage du bowling : un spare vaut 10 plus le tir suivant, un strike 10 plus les deux
  // tirs suivants ; la dixième série donne un tir de plus après un spare, deux après un strike.
  // cumulBowling rend le cumul série par série ; une case dont la prime n'est pas encore jouée est rendue « en attente »
  // (attente : true) avec ce qui est acquis. Partie arrêtée par le chrono : les tirs non joués comptent zéro.
  const SERIES = 10, BRUT_MAX_BOWLING = 300;
  function cumulBowling(feuille) {
    const tirs = [], debut = []; feuille.forEach((f, i) => { debut[i] = tirs.length; (f || []).forEach(n => tirs.push(n)); });
    const cases = []; let cumul = 0;
    for (let i = 0; i < SERIES && feuille[i] && feuille[i].length; i++) {
      const f = feuille[i], d = debut[i]; let pts, attente = false;
      if (i === SERIES - 1) { pts = f.reduce((a, b) => a + b, 0); attente = !(f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)); }
      else if (f[0] === 10) { pts = 10 + (tirs[d + 1] || 0) + (tirs[d + 2] || 0); attente = tirs[d + 2] == null; }
      else if (f.length === 2 && f[0] + f[1] === 10) { pts = 10 + (tirs[d + 2] || 0); attente = tirs[d + 2] == null; }
      else { pts = f[0] + (f[1] || 0); attente = f.length < 2; }
      cumul += pts; cases.push({ cumul, attente });
    }
    return cases;
  }
  const brutBowling = feuille => { const c = cumulBowling(feuille); return c.length ? c[c.length - 1].cumul : 0; };
  // Note d'affichage : 1 point de note par tranche de 16 points de score, 10 à partir de 160 (arrondi : dès 152). Le classement, lui, se fait sur le score.
  const noteBowling = brut => Math.min(10, Math.round(brut / 16));
  // Les marques d'une série, comme sur une feuille de bowling : X strike, / spare, – rien.
  function marquesBowling(f, derniere) {
    const m = v => v === 10 ? "X" : v || "–";
    if (!f || !f.length) return [];
    if (!derniere) return f[0] === 10 ? ["X"] : [m(f[0])].concat(f.length > 1 ? [f[0] + f[1] === 10 ? "/" : m(f[1])] : []);
    const out = [m(f[0])];
    if (f.length > 1) out.push(f[0] < 10 && f[0] + f[1] === 10 ? "/" : m(f[1]));
    if (f.length > 2) out.push(f[0] === 10 && f[1] < 10 && f[1] + f[2] === 10 ? "/" : m(f[2]));
    return out;
  }
  const allureSeringue = serie => 1 + REGL.hate * (serie - 1);
  function bowling(el, opt) {
    const duree = opt.duree || 150, { cv, ctx, liberer } = monter(el, HB);
    cv.setAttribute("aria-label", "Bowling des flacons. Dix séries comptées comme au bowling : un spare vaut 10 plus le tir suivant, un strike 10 plus les deux suivants. La seringue accélère au fil des séries. Appuyez ou tapez Espace pour fixer la position, puis l'angle du lancer. Une seringue balaie la paillasse : lancez quand la voie est libre. Flèches gauche et droite, ou boutons du bas : donner de l'effet à la boule.");
    const debout = PLACES.map(() => true);
    let phase = "position", lancerN = 1, serie = 1, aTerre = 0, horsTemps = false, t = 0, reste = duree, posX = 180, angle = 0, effet = 0, sim = null, total = 0, annonce = "", annonceT = 0, clos = false, horloge = 0;
    const COUL = [O, Y, P, V, Y, O, V, P, O, Y];
    const feuille = [];                       // feuille[série - 1] = [flacons du tir 1, flacons du tir 2]
    const logo = new Image(); logo.src = "img/menu-pharmacogames.webp"; // le logo de l'unité roule sur la boule ; sans image, un comprimé sécable
    // La feuille de marque suspendue : dix cases (les tirs, puis le cumul), et une ligne d'état (série, seringue, score, chrono).
    function ecran() {
      const h = 40, lc = 34, x0 = 5;
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, B_HAUT - 4);
      const cases = cumulBowling(feuille);
      for (let i = 0; i < SERIES; i++) {
        const der = i === SERIES - 1, x = x0 + i * lc, l = der ? W - x0 - x : lc, f = feuille[i] || [], actif = i === serie - 1 && phase !== "fin";
        ctx.fillStyle = actif ? "rgba(236,213,103,.24)" : "rgba(255,251,242,.08)"; ctx.beginPath(); ctx.roundRect(x + 1.5, 3, l - 3, h - 5, 4); ctx.fill();
        if (actif) { ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke(); }
        const m = marquesBowling(f, der), pas = der ? 13 : 12, x1 = x + l / 2 - pas * ((der ? 3 : 2) - 1) / 2;
        m.forEach((v, k) => texte(ctx, v, x1 + (!der && v === "X" ? pas / 2 : k * pas), 13, 12, v === "X" || v === "/" ? O : C));
        if (cases[i]) texte(ctx, cases[i].cumul, x + l / 2, 28, 12, cases[i].attente ? "rgba(236,213,103,.5)" : Y);
      }
      const pts = brutBowling(feuille), al = allureSeringue(serie);
      texte(ctx, "Série " + serie + "/" + SERIES, 8, h + 11, 12, C, "left");
      texte(ctx, "seringue ×" + al.toFixed(1).replace(".", ","), 128, h + 11, 12, al > 1.45 ? O : C);
      texte(ctx, pts + (pts > 1 ? " pts" : " pt"), 236, h + 11, 13, Y);
      texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 8, h + 11, 13, reste <= 10 ? O : C, "right");
      ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, B_HAUT - 4, W, 4);
      ctx.fillStyle = reste <= 10 ? O : Y; ctx.fillRect(0, B_HAUT - 4, W * Math.max(0, reste / duree), 4);
    }
    function agir() {
      if (clos) return;
      if (phase === "position") { phase = "angle"; t = 0; vib("tic"); }
      else if (phase === "angle") { sim = creerLancer(posX, angle, debout, horloge, effet, allureSeringue(serie)); ages.length = 0; phase = "roule"; pique0 = false; vib("tic"); }
    }
    // L'effet se choisit avant le tir : boutons du bas (ou flèches du clavier). Un second appui sur le même bouton revient au tir droit.
    const choisirEffet = v => { if (!clos && (phase === "position" || phase === "angle")) effet = effet === v ? 0 : v; };
    const surClic = e => {
      e.preventDefault(); cv.focus({ preventScroll: true });
      const c = cv.getBoundingClientRect(), x = (e.clientX - c.left) / c.width * W, y = (e.clientY - c.top) / c.height * HB;
      if (y > HB - 38 && x < 96) choisirEffet(-1); else if (y > HB - 38 && x > W - 96) choisirEffet(1); else agir();
    };
    const surTouche = e => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); agir(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); choisirEffet(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); choisirEffet(1); }
    };
    cv.addEventListener("pointerdown", surClic);
    cv.addEventListener("keydown", surTouche);
    // Les quatre chiffres de la partie pour le tableau final : points, strikes, spares, flacons.
    const compte = () => {
      let x = 0, sp = 0;
      feuille.forEach((f, i) => marquesBowling(f, i === SERIES - 1).forEach(v => { if (v === "X") x++; else if (v === "/") sp++; }));
      return { x, sp, pts: brutBowling(feuille) };
    };
    function chiffres() {
      const c = compte();
      return [[c.pts, c.pts > 1 ? "points" : "point"], [c.x, c.x > 1 ? "strikes" : "strike"], [c.sp, c.sp > 1 ? "spares" : "spare"], [total, total > 1 ? "flacons" : "flacon"]];
    }
    function finir() {
      if (clos) return;
      clos = true; phase = "fin";
      setTimeout(() => {
        arret(); liberer(); const c = compte();
        opt.onFin(noteBowling(c.pts), c.pts + (c.pts > 1 ? " points sur " : " point sur ") + BRUT_MAX_BOWLING + (c.x ? ", " + c.x + (c.x > 1 ? " strikes" : " strike") : "") + (c.sp ? ", " + c.sp + (c.sp > 1 ? " spares" : " spare") : "")
          + (horsTemps ? ". Temps écoulé à la série " + serie + " : les tirs non joués comptent zéro." : "."), c.pts, chiffres());
      }, 1100);
    }
    // Vue en perspective : la piste fuit vers le fond. Le cœur du jeu reste à plat ; seul le dessin est projeté.
    // PF = échelle au fond de la piste, PH = hauteur d'écran du fond. Une droite du jeu reste une droite à l'écran.
    const PF = 0.74, PH = B_HAUT + 14, PD = PF * (HB - B_HAUT) / (1 - PF), PK = (HB - PH) / (1 - PF);
    const proj = (x, y) => { const s = PD / Math.max(60, PD + HB - y); return { x: 180 + (x - 180) * s, y: HB - PK * (1 - s), s }; };
    const quad = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y1), c = proj(x2, y2), d = proj(x1, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
    const ligne = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const pose = (x, y, f) => { const q = proj(x, y); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s); f(); ctx.restore(); };
    const ombre = (x, y, rx, ry) => pose(x, y, () => { ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill(); });
    function piste() {
      let g = ctx.createLinearGradient(0, B_HAUT, 0, HB); g.addColorStop(0, "#1B0550"); g.addColorStop(1, "#3B1C8E");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, HB);                                                    // la salle
      g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#A79BC8"); g.addColorStop(1, "#E4DFF0");
      ctx.fillStyle = g; quad(-400, B_HAUT, GAUCHE - 16, HB + 40); ctx.fill(); quad(DROITE + 16, B_HAUT, W + 400, HB + 40); ctx.fill(); // les abords
      g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#12033A"); g.addColorStop(1, "#2A0B78");
      ctx.fillStyle = g; quad(GAUCHE - 16, B_HAUT, GAUCHE, HB + 40); ctx.fill(); quad(DROITE, B_HAUT, DROITE + 16, HB + 40); ctx.fill();   // les rigoles, en creux
      ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 1.5; ligne(GAUCHE - 16, B_HAUT, GAUCHE - 16, HB + 40); ligne(DROITE + 16, B_HAUT, DROITE + 16, HB + 40);
      g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#D2B47A"); g.addColorStop(0.45, "#EFD79E"); g.addColorStop(1, "#FBEBC2");
      ctx.fillStyle = g; quad(GAUCHE, B_HAUT, DROITE, HB + 40); ctx.fill();                               // la paillasse vernie
      ctx.strokeStyle = "rgba(120,78,20,.16)"; ctx.lineWidth = 1;
      for (let k = 1; k < 12; k++) { const x = GAUCHE + k * (DROITE - GAUCHE) / 12; ligne(x, B_HAUT, x, HB + 40); }          // les lattes
      ctx.fillStyle = "rgba(255,251,242,.3)"; quad(GAUCHE, B_HAUT, DROITE, 208); ctx.fill();              // le plateau des flacons
      ctx.strokeStyle = "rgba(120,78,20,.3)"; ctx.lineWidth = 1.5; ligne(GAUCHE, 208, DROITE, 208);
      ctx.fillStyle = "rgba(236,119,57,.6)";                                                           // les flèches de visée
      for (let k = -2; k <= 2; k++) { const x = 180 + k * 46, y = 422 + Math.abs(k) * 15, a = proj(x, y - 16), b = proj(x - 6, y + 6), c = proj(x + 6, y + 6); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.fill(); }
      g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,.3)"); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; quad(150, B_HAUT, 206, HB + 40); ctx.fill();                                      // le reflet du vernis
      g = ctx.createLinearGradient(0, PH, 0, PH + 170); g.addColorStop(0, "rgba(27,5,80,.45)"); g.addColorStop(1, "rgba(27,5,80,0)");
      ctx.fillStyle = g; ctx.fillRect(0, PH, W, 170);                                                  // le fond s'assombrit
      ctx.fillStyle = "#0E022E"; ctx.fillRect(0, B_HAUT, W, PH - B_HAUT);                                      // la fosse
      ctx.strokeStyle = O; ctx.lineWidth = 3; ligne(GAUCHE, DEPART - 26, DROITE, DEPART - 26);         // la ligne de tir
    }
    // Le flacon brisé : le haut a volé en éclats, le fond roule encore avec son reste de liquide.
    function flaconBrise(rot, coul) {
      ctx.rotate(rot); trait(ctx, 2.2);
      ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(-8, 11); ctx.lineTo(-8, -3); ctx.lineTo(-4.5, 1); ctx.lineTo(-1.5, -5); ctx.lineTo(1.5, 0); ctx.lineTo(5, -6); ctx.lineTo(8, -1); ctx.lineTo(8, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(-8, 4, 16, 7, [0, 0, 3, 3]); ctx.fill(); ctx.stroke();
    }
    // Le bris d'un flacon (dessin seul) : une flaque à l'endroit du choc, des éclats de verre et des gouttes qui giclent, une secousse.
    const ages = [], eclats = [], flaques = []; let secousse = 0, pique0 = false; // pique0 : la boule de ce lancer a déjà été piquée (vibration, une fois)
    function briser(q, i) {
      vib("coup");
      flaques.push({ x: q.x, y: q.y + 8, r: 5 + Math.random() * 3, c: COUL[i] });
      if (calme) return;
      secousse = 0.2;
      const cap = Math.atan2(q.vy, q.vx);
      for (let k = 0; k < 9; k++) { const a = cap + (Math.random() - 0.5) * 3.4, v = 70 + Math.random() * 190; eclats.push({ x: q.x, y: q.y, vx: q.vx * 0.4 + Math.cos(a) * v, vy: q.vy * 0.4 + Math.sin(a) * v, t: 0, vie: 0.45 + Math.random() * 0.45, c: k % 3 === 0 ? COUL[i] : k % 3 === 1 ? "rgba(255,251,242,.95)" : "rgba(143,199,232,.9)", l: 2 + Math.random() * 3.5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 20, goutte: k % 3 === 0 }); }
    }
    function dessiner() {
      const tremble = secousse > 0 && !calme;
      if (tremble) { ctx.save(); ctx.translate((Math.random() - 0.5) * 5 * secousse / 0.2, (Math.random() - 0.5) * 4 * secousse / 0.2); }
      piste();
      for (const f of flaques) pose(f.x, f.y, () => { ctx.globalAlpha = 0.55; ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, f.r * 1.6, f.r * 0.75, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 0.5; ctx.fillStyle = C; ctx.beginPath(); ctx.ellipse(-f.r * 0.5, -f.r * 0.2, f.r * 0.35, f.r * 0.14, 0, 0, 6.3); ctx.fill(); });
      const Q = sim ? sim.quilles : PLACES.map((p, i) => ({ x: p.x, y: p.y, la: debout[i], tombee: false, rot: 0 }));
      Q.map((q, i) => [q, i]).filter(e => e[0].la).sort((a, b) => a[0].y - b[0].y).forEach(([q, i]) => {
        ombre(q.x + 3, q.y + 10, 11, 4.5);
        if (!q.tombee) pose(q.x, q.y + 11, () => { ctx.scale(1, -0.7); ctx.globalAlpha = 0.16; flacon(ctx, 0, -11, 0, COUL[i]); }); // reflet sur le vernis
        if (!q.tombee) pose(q.x, q.y, () => flacon(ctx, 0, 0, 0, COUL[i]));
        else pose(q.x, q.y, () => { const a = ages[i] || 0, h = calme ? 1 : 1 + 0.45 * Math.sin(Math.PI * Math.min(1, a / 0.38)); ctx.scale(h, h); flaconBrise(q.rot * 1.8, COUL[i]); }); // il saute sous le choc, puis roule, brisé
      });
      for (const e of eclats) pose(e.x, e.y, () => {
        ctx.globalAlpha = Math.max(0, 1 - e.t / e.vie); ctx.rotate(e.rot); ctx.fillStyle = e.c;
        if (e.goutte) { ctx.beginPath(); ctx.arc(0, 0, e.l * 0.6, 0, 6.3); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(-e.l, e.l * 0.5); ctx.lineTo(0, -e.l); ctx.lineTo(e.l, e.l * 0.6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.stroke(); }
      });
      // La seringue de garde, aiguille en avant dans le sens de la marche.
      const ts = sim ? sim.ts : horloge, L = REGL.sl;
      ombre(xSeringue(ts) + 3, REGL.sy + 11, L, 4);
      pose(xSeringue(ts), REGL.sy, () => {
        ctx.scale(Math.cos(ts * REGL.sv) < 0 ? -1 : 1, 1);
        trait(ctx, 2.4);
        ctx.beginPath(); ctx.moveTo(L - 16, 0); ctx.lineTo(L, 0); ctx.stroke();                              // aiguille
        ctx.beginPath(); ctx.moveTo(-L + 2, 0); ctx.lineTo(-L + 14, 0); ctx.moveTo(-L + 2, -RS); ctx.lineTo(-L + 2, RS); ctx.stroke(); // piston
        ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-L + 12, -RS, 2 * L - 28, 2 * RS, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-L + 30, -RS, 2 * L - 46, 2 * RS, [0, 3, 3, 0]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(-L + 15, -RS + 2.5, 2 * L - 34, 2.5);          // reflet du corps
        ctx.fillStyle = N; ctx.fillRect(-L + 9, -RS - 3, 4, 2 * RS + 6);                                    // collerette
      });
      // La boule : le logo de l'unité sur une sphère (ou un comprimé sécable si l'image manque).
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
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, RB - 1.5, 0, 6.3); ctx.fill();                  // le volume de la sphère
        });
      }
      if (phase === "position" || phase === "angle") {
        const a = (phase === "angle" ? angle : 0) * Math.PI / 180;
        ctx.strokeStyle = O; ctx.lineWidth = 4; ctx.setLineDash([9, 8]);
        ctx.beginPath(); traceLancer(posX, phase === "angle" ? angle : 0, effet, effet ? 0.62 : 0.3).forEach((q, i) => { const v = proj(q[0], q[1]); if (i) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y); }); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(100, HB - 30, 160, 24, 12); ctx.fill();
        texte(ctx, phase === "position" ? "Fixez la position" : "Fixez l'angle", 180, HB - 18, 13, Y);
        for (const v of [-1, 1]) {                                                                       // les deux boutons d'effet
          const x = v < 0 ? 6 : W - 94, on = effet === v;
          ctx.fillStyle = on ? Y : N; ctx.beginPath(); ctx.roundRect(x, HB - 32, 88, 28, 14); ctx.fill();
          ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke();
          texte(ctx, "effet", x + 44 + v * 14, HB - 18, 13, on ? N : Y);
          const cx = x + 44 - v * 31, cy = HB - 14;                                                      // flèche courbe
          ctx.strokeStyle = on ? N : Y; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx + v * 7, cy, 9, v < 0 ? Math.PI : 0, v < 0 ? Math.PI * 1.55 : -Math.PI * 0.55, v > 0); ctx.stroke();
          const ex = cx + v * 7 + Math.cos(v < 0 ? Math.PI * 1.55 : -Math.PI * 0.55) * 9, ey = cy + Math.sin(-Math.PI * 0.55) * 9;
          ctx.fillStyle = on ? N : Y; ctx.beginPath(); ctx.moveTo(ex + v * 5, ey); ctx.lineTo(ex - v * 2, ey - 4.5); ctx.lineTo(ex - v * 2, ey + 4.5); ctx.fill();
        }
      }
      if (tremble) ctx.restore();
      ecran();
      if (phase !== "fin") dessinerFx();
      if (annonceT > 0) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(60, 250, 240, 60, 16); ctx.fill(); texte(ctx, annonce, 180, 281, 24, Y); }
      if (phase === "fin") { ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(50, 230, 260, 100, 18); ctx.fill(); texte(ctx, noteBowling(brutBowling(feuille)) + " / 10", 180, 268, 40, Y); texte(ctx, brutBowling(feuille) + " points sur " + BRUT_MAX_BOWLING + (horsTemps ? " · temps écoulé" : ""), 180, 306, 15, C); }
    }
    // Effets visuels (dessin seul, sans effet sur le jeu ni sur le chrono) : strike, spare, tir à zéro.
    // Ils se jouent pendant la visée suivante. En mouvement réduit : le panneau seul, sans confettis ni rebond.
    const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let fx = null, fxT = 0, fxMot = "", confettis = [];
    function lancerFx(genre, mot) {
      fx = genre; fxT = 0; fxMot = mot; confettis = [];
      if (calme || genre === "zero") return;
      const n = genre === "strike" ? 54 : 24, cols = genre === "strike" ? [Y, O, P, V, C, B] : [Y, C, V];
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * (genre === "strike" ? 260 : 170); confettis.push({ x: 180 + (Math.random() - 0.5) * 90, y: 150, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, l: 4 + Math.random() * 5, c: cols[i % cols.length] }); }
    }
    function dessinerFx() {
      if (!fx) return;
      const D = 1.5, k = fxT / D, saut = calme ? 1 : 1 + 0.7 * Math.max(0, 1 - fxT / 0.16), fondu = Math.min(1, (D - fxT) / 0.3);
      for (const c of confettis) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k) ; ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.l / 2, -c.l / 3, c.l, c.l * 0.66); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = Math.max(0, fondu); ctx.translate(180, 284);
      if (fx === "zero") {                                                  // un coup de tampon, de travers, qui fait sourire
        ctx.rotate(-0.12); ctx.scale(saut, saut);
        ctx.fillStyle = "rgba(255,251,242,.94)"; ctx.beginPath(); ctx.roundRect(-112, -36, 224, 72, 10); ctx.fill();
        ctx.strokeStyle = O; ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-105, -29, 210, 58, 7); ctx.stroke();
        texte(ctx, "LOT INTACT", 0, -8, 25, O); texte(ctx, fxMot, 0, 16, 13, N);
      } else {
        if (!calme) { ctx.strokeStyle = fx === "strike" ? Y : C; ctx.lineWidth = 5 * (1 - k); ctx.globalAlpha = Math.max(0, 1 - k * 1.6) * fondu; ctx.beginPath(); ctx.arc(0, 0, 30 + k * 230, 0, 6.3); ctx.stroke(); ctx.globalAlpha = Math.max(0, fondu); }
        ctx.scale(saut, saut);
        ctx.fillStyle = fx === "strike" ? "rgba(236,119,57,.96)" : "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(-118, -38, 236, 76, 18); ctx.fill();
        ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.stroke();
        texte(ctx, fx === "strike" ? "STRIKE !" : "SPARE !", 0, -9, fx === "strike" ? 32 : 28, fx === "strike" ? N : Y); texte(ctx, fxMot, 0, 18, 13, C);
      }
      ctx.restore();
    }
    // Après un tir : la suite de la série, la série suivante, ou la fin. Dixième série : un tir de plus après un spare, deux après un strike.
    function suite() {
      const f = feuille[serie - 1], der = serie === SERIES, redresser = () => { aTerre = 0; debout.fill(true); flaques.length = 0; };
      if (horsTemps) return finir();
      if (!der) {
        if (aTerre < 10 && f.length === 1) lancerN = 2;
        else { serie++; lancerN = 1; redresser(); }
      } else {
        if (f.length === 3 || (f.length === 2 && f[0] < 10 && f[0] + f[1] < 10)) return finir();
        lancerN = f.length + 1; if (aTerre === 10) redresser();
      }
      phase = "position"; t = 0;
    }
    const arret = boucle(dt => {
      t += dt; annonceT -= dt; secousse -= dt;
      for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 1 - 2.5 * dt; e.vy *= 1 - 2.5 * dt; e.rot += e.vr * dt; }
      for (let k = eclats.length - 1; k >= 0; k--) if (eclats[k].t > eclats[k].vie) eclats.splice(k, 1);
      if (fx) { fxT += dt; if (fxT > 1.5) { fx = null; confettis = []; } for (const c of confettis) { c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; } }
      if (phase !== "fin" && !horsTemps) { reste -= dt; if (reste <= 0) { reste = 0; horsTemps = true; annonce = "Temps écoulé"; annonceT = 1.2; if (phase !== "roule") finir(); } } // le chrono court aussi pendant que la boule roule ; un tir parti est compté
      if (phase === "position" || phase === "angle") {
        horloge += dt * allureSeringue(serie);
        if (phase === "position") posX = 180 + Math.sin(t * 2.5) * 100; else angle = Math.sin(t * 3.6) * 12;
      } else if (phase === "roule") {
        for (let i = 0; i < 4; i++) pasLancer(sim, dt / 4);
        if (sim.boule.bloquee && !pique0) { pique0 = true; vib("coup"); }
        sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { if (ages[i] == null) { ages[i] = 0; briser(q, i); } else ages[i] += dt; } });
        if (sim.fini) {
          const n = tombees(sim), pique = sim.boule.bloquee, rigole = sim.boule.rigole;
          sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { debout[i] = false; flaques.push({ x: q.x, y: q.y + 6, r: 7, c: COUL[i] }); } }); // le lot renversé laisse sa flaque
          horloge = sim.ts; total += n; aTerre += n; sim = null; (feuille[serie - 1] = feuille[serie - 1] || []).push(n);
          const m = marquesBowling(feuille[serie - 1], serie === SERIES), v = m[m.length - 1];
          if (!horsTemps) {
            if (v === "X") vib("bravo"); else if (v === "/") vib("ok"); else if (n === 0) vib("rate");
            if (v === "X") lancerFx("strike", "Lot libéré d'un seul geste");
            else if (v === "/") lancerFx("spare", "Lot rattrapé au second tir");
            else if (n === 0) lancerFx("zero", pique ? "Piqué au vif par la seringue" : rigole ? "Parti dans la rigole" : "Aucun flacon touché");
            else { annonce = "+" + n; annonceT = 0.9; }
          }
          suite();
        }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { arret(); liberer(); };
  }

  /* ----- Le tennis de paillasse ----- */
  function tennis(el, opt) {
    const duree = opt.duree || 60, { cv, ctx, xDe, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le tennis de paillasse. Glissez le doigt, bougez la souris ou utilisez les flèches gauche et droite pour déplacer la spatule et renvoyer le comprimé.");
    const s = creerTennis(), tactile = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    let clos = false, minuterie = 0, gauche = false, droite = false;
    // La balle porte le logo de l'unité ; tant que l'image n'est pas là (ou si elle manque), c'est un comprimé sécable.
    const logo = new Image(); logo.src = opt.logo || "img/logo-pharmacotechnie.webp";
    const viser = e => { e.preventDefault(); s.cible = borne(xDe(e), T_G + RT.demi, T_D - RT.demi); };
    const appui = e => { cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } viser(e); };
    const glisse = e => { if (e.pointerType === "mouse" || e.buttons || e.pressure) viser(e); };
    const fleche = (e, v) => {
      const g = e.key === "ArrowLeft", d = e.key === "ArrowRight";
      if (!g && !d) return;
      if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName || ""))) return;
      if (v) e.preventDefault();
      if (g) gauche = v; else droite = v;
    };
    const enfonce = e => fleche(e, true), leve = e => fleche(e, false), lache = () => { gauche = droite = false; }, menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
    };
    // Une spatule vue de dessus : la lame fait raquette, le manche part vers l'arrière (sens = 1 vers le bas).
    function spatule(x, y, demi, sens, coul, vif) {
      trait(ctx, 2.6);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 5, sens > 0 ? y + 3 : y - 25, 10, 22, 4); ctx.fill();
      ctx.fillStyle = vif ? Y : coul; ctx.beginPath(); ctx.roundRect(x - demi, y - T_EP, demi * 2, T_EP * 2, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(38,7,109,.3)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - demi + 8, y); ctx.lineTo(x + demi - 8, y); ctx.stroke();
    }
    function dessiner() {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, H);
      // Le terrain : un court vert bloc opératoire, lignes crème, tracé comme un vrai (couloirs, carrés de service).
      ctx.fillStyle = "#A9D9BE"; ctx.fillRect(T_G, T_HAUT, T_D - T_G, H - T_HAUT);                          // les dégagements
      ctx.fillStyle = "#A8D4EA"; ctx.fillRect(T_G, T_HAUT, T_D - T_G, 22);                     // derrière l'automate : la libération
      ctx.fillStyle = "#F3C5A5"; ctx.fillRect(T_G, H - 20, T_D - T_G, 20);                       // derrière le joueur : la quarantaine
      texte(ctx, "LIBÉRATION", 180, T_HAUT + 12, 10, "rgba(38,7,109,.6)"); texte(ctx, "QUARANTAINE", 180, H - 9, 10, "rgba(38,7,109,.6)");
      ctx.fillStyle = "#63B892"; ctx.fillRect(34, 100, 292, 322);                                           // le court
      ctx.fillStyle = "#57AD87"; ctx.fillRect(64, 180, 232, 162);                                           // les carrés de service, un ton plus soutenu
      // En filigrane dans les carrés de service : croix de pharmacie, gélule, comprimé sécable, flacon.
      ctx.save(); ctx.strokeStyle = "rgba(255,251,242,.32)"; ctx.fillStyle = "rgba(255,251,242,.32)"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.fillRect(115, 204, 14, 38); ctx.fillRect(103, 216, 38, 14);                                       // croix
      ctx.save(); ctx.translate(238, 223); ctx.rotate(-0.6); ctx.beginPath(); ctx.roundRect(-22, -9, 44, 18, 9); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke(); ctx.restore();   // gélule
      ctx.beginPath(); ctx.arc(122, 304, 17, 0, 6.3); ctx.moveTo(112, 304); ctx.lineTo(132, 304); ctx.stroke();                                                                  // comprimé
      ctx.beginPath(); ctx.roundRect(224, 296, 28, 30, 5); ctx.rect(231, 284, 14, 12); ctx.moveTo(224, 310); ctx.lineTo(252, 310); ctx.stroke();                                    // flacon
      ctx.restore();
      ctx.strokeStyle = C; ctx.lineWidth = 3; ctx.lineJoin = "miter"; ctx.lineCap = "butt"; ctx.beginPath();
      ctx.rect(34, 100, 292, 322);                                                                          // lignes de fond et de côté
      ctx.moveTo(64, 100); ctx.lineTo(64, 422); ctx.moveTo(296, 100); ctx.lineTo(296, 422);                   // couloirs
      ctx.moveTo(64, 180); ctx.lineTo(296, 180); ctx.moveTo(64, 342); ctx.lineTo(296, 342);                   // lignes de service
      ctx.moveTo(180, 180); ctx.lineTo(180, 342);                                                           // ligne médiane
      ctx.moveTo(180, 100); ctx.lineTo(180, 108); ctx.moveTo(180, 414); ctx.lineTo(180, 422);                 // marques centrales
      ctx.stroke();
      // Dans les couloirs, le marquage du lot, comme un panneau de bord de court.
      for (const [x, y, t] of [[311, 165, "LOT 2026-12"], [49, 357, "PÉR. 25/12/2026"]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2); texte(ctx, t, 0, 0, 9, "rgba(255,251,242,.75)"); ctx.restore(); }
      // Le filet : une réglette graduée posée en travers.
      trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.rect(T_G, 255, T_D - T_G, 12); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 1; i * 8 < T_D - T_G; i++) { ctx.moveTo(T_G + i * 8, 255); ctx.lineTo(T_G + i * 8, i % 5 ? 259 : 263); }
      ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(T_G + 4, 261, 5, 0, 6.3); ctx.arc(T_D - 4, 261, 5, 0, 6.3); ctx.fill();   // les poteaux
      // Le score, sur le côté du terrain : celui de l'automate au-dessus de la réglette, le vôtre en dessous.
      texte(ctx, "AUTOMATE", T_G + 8, 222, 9, "rgba(38,7,109,.7)", "left"); texte(ctx, String(s.contre), T_G + 8, 239, 22, N, "left");
      texte(ctx, String(s.pour), T_G + 8, 284, 22, N, "left"); texte(ctx, "VOUS", T_G + 8, 301, 9, "rgba(38,7,109,.7)", "left");
      // L'automate : un chariot sur son rail, qui tient sa spatule.
      trait(ctx, 3); ctx.beginPath(); ctx.moveTo(T_G, T_YA - 24); ctx.lineTo(T_D, T_YA - 24); ctx.stroke();
      const vifA = s.t - s.tape[1] < 0.12, vifJ = s.t - s.tape[0] < 0.12;
      spatule(s.ax, T_YA, RT.demiA, -1, V, vifA);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(s.ax - 13, T_YA - 31, 26, 14, 4); ctx.fill();
      ctx.fillStyle = vifA ? Y : G; ctx.beginPath(); ctx.arc(s.ax - 5, T_YA - 24, 2.4, 0, 6.3); ctx.arc(s.ax + 5, T_YA - 24, 2.4, 0, 6.3); ctx.fill();
      spatule(s.x, T_YJ, RT.demi, 1, O, vifJ);
      // La balle : un comprimé sécable.
      if (s.balle) {
        const b = s.balle;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.tour);
        trait(ctx, 2.4); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, T_RB, 0, 6.3); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -T_RB, -T_RB, T_RB * 2, T_RB * 2);
        else { ctx.beginPath(); ctx.moveTo(-T_RB + 3, 0); ctx.lineTo(T_RB - 3, 0); ctx.stroke(); }
        ctx.restore();
      } else if (!clos && s.t - s.msgT >= 1) texte(ctx, "Nouveau comprimé…", 180, 300, 14, "rgba(38,7,109,.6)");
      if (s.t < 4.5 && !clos) {
        ctx.globalAlpha = Math.min(1, 4.5 - s.t) * 0.92;
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(50, 366, 260, 28, 14); ctx.fill();
        texte(ctx, tactile ? "Glissez le doigt pour bouger la spatule" : "Souris ou flèches ◀ ▶ pour la spatule", 180, 381, 13, Y);
        ctx.globalAlpha = 1;
      }
      const n = noteTennis(s);
      bandeau(ctx, "Vous " + s.pour + " · Automate " + s.contre + " · " + n + "/10", duree - s.t, duree);
      if (!clos && s.t - s.msgT < 1) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(60, 140, 240, 40, 14); ctx.fill(); texte(ctx, s.msg, 180, 161, 17, s.msg.endsWith("!") ? Y : P); }
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 220, 40, Y); texte(ctx, s.pour + " gagnés sur " + (s.pour + s.contre) + " joués", 180, 262, 16, C); }
    }
    const arret = boucle(dt => {
      if (!clos) {
        if (gauche !== droite) s.cible = borne(s.x + (gauche ? -1 : 1) * RT.clavier * dt, T_G + RT.demi, T_D - RT.demi);
        const vPour = s.pour, vContre = s.contre, vRenvois = s.renvois, vBalle = !!s.balle;
        pasTennis(s, dt, duree);
        // Vibrations : point gagné, point perdu, renvoi du joueur (le cinquième d'affilée, le dixième… : exploit), service.
        if (s.pour > vPour) vib("ok"); else if (s.contre > vContre) vib("rate");
        else if (s.renvois > vRenvois) vib(s.serie % 5 === 0 ? "bravo" : "tic");
        else if (s.balle && !vBalle) vib("tic");
        if (s.fini) {
          clos = true; lache();
          const n = noteTennis(s), joues = s.pour + s.contre, pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.pour, "point gagné", "points gagnés") + " sur " + pl(joues, "joué", "joués") + " contre l'automate : " + n + " sur 10 (la note est la part des points gagnés).";
          // Les quatre chiffres du tableau final : points gagnés, points encaissés, renvois réussis, meilleure série de renvois dans un échange.
          const chiffres = [[s.pour, s.pour > 1 ? "points gagnés" : "point gagné"], [s.contre, s.contre > 1 ? "encaissés" : "encaissé"], [s.renvois, s.renvois > 1 ? "renvois réussis" : "renvoi réussi"], [s.suite, s.suite > 1 ? "renvois d'affilée" : "renvoi d'affilée"]];
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, joues ? Math.round(100 * s.pour / joues) * 100 + Math.min(99, s.pour) : 0, chiffres); }, 1300);
        }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }

  /* ----- La hotte en folie ----- */
  function tir(el, opt) {
    const duree = opt.duree || 45, { cv, ctx, xDe, liberer } = monter(el, H);
    cv.setAttribute("aria-label", "La hotte en folie. Glissez le doigt ou utilisez les flèches pour déplacer la seringue : elle tire toute seule.");
    const s = creerTir(), calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let clos = false, gauche = false, droite = false;
    const viser = e => { e.preventDefault(); s.cible = Math.max(24, Math.min(W - 24, xDe(e))); };
    cv.addEventListener("pointerdown", e => { cv.focus({ preventScroll: true }); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); viser(e); });
    cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons || e.pressure) viser(e); });
    const touche = (e, v) => { if (e.key === "ArrowLeft") { gauche = v; e.preventDefault(); } else if (e.key === "ArrowRight") { droite = v; e.preventDefault(); } };
    cv.addEventListener("keydown", e => touche(e, true));
    cv.addEventListener("keyup", e => touche(e, false));
    function germe(g) {
      const c = [G, R, V][g.k];
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.y / 40);
      trait(ctx, 2.4);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * g.r * 0.8, Math.sin(a) * g.r * 0.8); ctx.lineTo(Math.cos(a) * (g.r + 5), Math.sin(a) * (g.r + 5)); ctx.stroke(); }
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, g.r, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(-g.r * 0.32, -g.r * 0.15, 2.2, 0, 6.3); ctx.arc(g.r * 0.32, -g.r * 0.15, 2.2, 0, 6.3); ctx.fill();
      ctx.restore();
    }
    // Les séries : un petit « ×N » à chaque touche d'affilée, et aux paliers un numéro en relief qui pivote, entouré de flacons en orbite.
    const PALIERS = [[5, "Geste sûr"], [10, "Asepsie parfaite"], [15, "Lot conforme"], [20, "Zone maîtrisée"], [30, "Classe A !"], [40, "Lot libéré !"]];
    // Les figures : des coups remarquables salués d'une étiquette. Comme la série, elles ne rapportent rien : c'est du spectacle.
    const pops = [], gerbes = [], debris = [], mots = [];
    let tt = 0, combo = null, alerte = 9, serieVue = 0, rafale = 0, rafaleT = -9, teinte = -1, memeTeinte = 0, secousse = 9, souffle = 0;
    // De 0 à 1 : la force du souffle, calée sur la vitesse de chute des particules, qui croît au fil de la partie.
    const vent = () => Math.min(1, s.t * REGL.acc / 110);
    const figure = (mot, x, y, coul) => mots.push({ mot, x: Math.max(62, Math.min(W - 62, x)), y: Math.max(70, y) - 20 - mots.filter(m => m.t < 0.3).length * 22, t: 0, coul: coul || Y });
    // Après chaque pas du cœur : repérer les nouvelles touches et les paliers franchis.
    function suivre() {
      for (const e of s.eclats) {
        if (e.vu) continue;
        e.vu = true;
        if (e.k < 0) {
          alerte = 0; secousse = 0; rafale = 0; memeTeinte = 0; teinte = -1;
          if (serieVue >= 5) figure("Série rompue", e.x, 440, "#FF9C8C");
          vib("rate");
          continue;
        }
        // La particule éclate : ses piquants s'envolent, quelques gouttes retombent.
        const mcx = [];
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + Math.random() * 0.4, v = 60 + Math.random() * 90; mcx.push({ a, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, w: (Math.random() - 0.5) * 16, pique: i % 3 > 0 }); }
        debris.push({ x: e.x, y: e.y, k: e.k, t: 0, mcx });
        pops.push({ x: e.x, y: e.y, n: e.pts, t: 0 });
        rafale = s.t - rafaleT < 0.6 ? rafale + 1 : 1; rafaleT = s.t;
        memeTeinte = e.k === teinte ? memeTeinte + 1 : 1; teinte = e.k;
        if (rafale === 2) figure("Doublé !", e.x, e.y); else if (rafale === 3) figure("Triplé !", e.x, e.y); else if (rafale > 3) figure("Rafale ×" + rafale, e.x, e.y);
        if (e.y > 392) figure("In extremis !", e.x, e.y, "#FFD0C2"); else if (e.y < 112) figure("Dès le filtre !", e.x, e.y, "#CFE9FF");
        if (memeTeinte === 3) { figure("Lot homogène !", e.x, e.y, [G, R, V][e.k] === R ? "#FFB8AC" : [G, R, V][e.k] === G ? "#A9E8CC" : "#DCD0FF"); memeTeinte = 0; }
        const p = PALIERS.find(q => serieVue < q[0] && s.serie >= q[0]);
        vib(p ? "bravo" : "ok");
        if (p) {
          combo = { n: p[0], mot: p[1], t: 0 };
          const pts = [];
          for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = 90 + Math.random() * 110; pts.push({ vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, c: [Y, B, C, P][i % 4] }); }
          gerbes.push({ x: e.x, y: e.y, t: 0, pts });
        }
      }
      serieVue = s.serie;
    }
    function animer(dt) {
      tt += dt; alerte += dt; secousse += dt;
      souffle += dt * (46 + 170 * vent());                                        // le flux s'emballe avec la vitesse des particules
      for (const d of debris) d.t += dt;
      for (const m of mots) m.t += dt;
      while (debris.length && debris[0].t > 0.55) debris.shift();
      while (mots.length && mots[0].t > 1.1) mots.shift();
      for (const p of pops) p.t += dt;
      for (const g of gerbes) g.t += dt;
      while (pops.length && pops[0].t > 0.7) pops.shift();
      while (gerbes.length && gerbes[0].t > 0.9) gerbes.shift();
      if (combo && (combo.t += dt) > 1.5) combo = null;
    }
    const quad = (c, pts, coul) => { c.fillStyle = coul; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
    const ligne = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    // Les traits du décor sont plus fins et plus doux que ceux du jeu : les particules et la seringue restent au premier plan.
    const FIN = "#6E6A9C", ENCRE = "#4A3F8C";
    const fin = (c, w) => { c.strokeStyle = FIN; c.lineWidth = w || 1.4; c.lineJoin = "round"; c.lineCap = "round"; };
    const boite = (c, x, y, w, h, r, coul) => { c.fillStyle = coul; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke(); };
    const degrade = (c, y1, y2, a, b) => { const g = c.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    // Le décor fixe : l'intérieur d'une hotte à flux laminaire vu par l'opérateur. Fond de l'enceinte de (52,86) à (308,388).
    // Il est peint une seule fois dans une image, recopiée ensuite à chaque tour.
    const ombre = (c, x, y, rx, ry, a) => { c.fillStyle = "rgba(60,55,110," + (a || 0.16) + ")"; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.3); c.fill(); };
    function peindre(c) {
      c.fillStyle = "#D9DDE8"; c.fillRect(0, 0, W, H);
      quad(c, [[8, 47], [352, 47], [308, 86], [52, 86]], degrade(c, 47, 86, "#FFFFFF", "#EDF1F8"));      // plafond : le filtre absolu, éclairé
      const vg = c.createLinearGradient(8, 0, 52, 0); vg.addColorStop(0, "#AEB4C8"); vg.addColorStop(0.5, "#CBD0DE"); vg.addColorStop(1, "#BDC2D3");
      quad(c, [[8, 47], [52, 86], [52, 388], [8, 452]], vg);                                              // vitres latérales
      const vd = c.createLinearGradient(352, 0, 308, 0); vd.addColorStop(0, "#AEB4C8"); vd.addColorStop(0.5, "#CBD0DE"); vd.addColorStop(1, "#BDC2D3");
      quad(c, [[352, 47], [308, 86], [308, 388], [352, 452]], vd);
      c.fillStyle = degrade(c, 86, 388, "#EEF1F6", "#D6DAE6"); c.fillRect(52, 86, 256, 302);              // fond en inox
      c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 0.6;                                         // le brossé de l'inox
      for (let y = 90; y < 388; y += 5) ligne(c, 53, y, 307, y);
      c.strokeStyle = "rgba(110,106,156,.07)"; for (let y = 92.5; y < 388; y += 5) ligne(c, 53, y, 307, y);
      const lum = c.createRadialGradient(180, 86, 10, 180, 86, 230);                                      // la lumière tombe du plafond
      lum.addColorStop(0, "rgba(255,255,255,.55)"); lum.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = lum; c.fillRect(52, 86, 256, 302);
      quad(c, [[52, 388], [308, 388], [352, 452], [8, 452]], degrade(c, 388, 452, "#B4B9CB", "#E3E6EF")); // plan de travail
      quad(c, [[120, 388], [240, 388], [262, 452], [98, 452]], "rgba(255,255,255,.2)");                   // son reflet
      c.strokeStyle = "rgba(110,106,156,.32)"; c.lineWidth = 1;
      for (let i = 0; i <= 16; i++) ligne(c, 8 + i * 21.5, 47, 52 + i * 16, 86);                          // plis du filtre
      ligne(c, 23, 60, 337, 60); ligne(c, 38, 73, 322, 73);
      c.fillStyle = "rgba(110,106,156,.4)";                                                               // reprise d'air : tôle perforée au bas du fond
      for (let r = 0; r < 3; r++) for (let i = 0; i < 31; i++) { c.beginPath(); c.arc(60 + i * 8 + (r % 2) * 4, 362 + r * 8, 1.3, 0, 6.3); c.fill(); }
      c.strokeStyle = "rgba(110,106,156,.5)"; c.lineWidth = 1.6; c.lineCap = "round";
      for (let i = 0; i < 27; i++) ligne(c, 20 + i * 12.3, 443, 19 + i * 12.4, 449);                      // grille d'aspiration à l'avant
      quad(c, [[15, 70], [28, 82], [28, 300], [15, 330]], "rgba(255,255,255,.38)");                       // reflets des vitres
      quad(c, [[345, 70], [332, 82], [332, 300], [345, 330]], "rgba(255,255,255,.38)");
      quad(c, [[34, 96], [40, 101], [40, 240], [34, 250]], "rgba(255,255,255,.22)");
      quad(c, [[326, 96], [320, 101], [320, 240], [326, 250]], "rgba(255,255,255,.22)");
      c.fillStyle = degrade(c, 300, 388, "rgba(60,55,110,0)", "rgba(60,55,110,.1)"); c.fillRect(52, 300, 256, 88);   // le bas du fond, plus sombre
      // Le champ stérile, posé au milieu du plan de travail, avec ses plis.
      ombre(c, 180, 424, 108, 21, 0.12);
      fin(c, 1.4); quad(c, [[104, 400], [256, 400], [284, 442], [76, 442]], degrade(c, 400, 442, "#BFE1D5", "#D6EEE6")); c.stroke();
      c.strokeStyle = "rgba(110,106,156,.3)"; ligne(c, 180, 400, 180, 442); ligne(c, 91, 420, 269, 420);
      c.strokeStyle = "rgba(255,255,255,.6)"; ligne(c, 182, 400, 182, 442); ligne(c, 91, 421.5, 269, 421.5);
      fin(c, 2); c.strokeRect(52, 86, 256, 302);
      ligne(c, 8, 47, 52, 86); ligne(c, 352, 47, 308, 86); ligne(c, 8, 452, 52, 388); ligne(c, 352, 452, 308, 388);
      // Les plaques vissées au fond.
      c.fillStyle = "rgba(60,55,110,.14)"; c.beginPath(); c.roundRect(63.5, 99.5, 152, 22, 4); c.roundRect(225.5, 99.5, 74, 22, 4); c.fill();
      fin(c, 1.4);
      boite(c, 62, 97, 152, 22, 4, C); boite(c, 224, 97, 74, 22, 4, C);
      texte(c, "Zéro particule, même à Noël", 138, 109, 10, ENCRE); texte(c, "ZAC · ISO 5", 261, 109, 10, ENCRE);
      c.fillStyle = FIN; for (const x of [66, 210, 228, 294]) { c.beginPath(); c.arc(x, 108, 1.2, 0, 6.3); c.fill(); }
      // La barre de suspension et ses crochets.
      c.strokeStyle = "rgba(60,55,110,.14)"; c.lineWidth = 3; ligne(c, 66, 140, 298, 140);
      fin(c, 4); ligne(c, 64, 136, 296, 136);
      c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 1.2; ligne(c, 66, 135, 294, 135);
      fin(c, 2); ligne(c, 64, 129, 64, 143); ligne(c, 296, 129, 296, 143);
      fin(c, 1.8); for (const x of [104, 158]) { c.beginPath(); c.arc(x, 142, 4.5, -1.5, 2.7); c.stroke(); }
      // La poche de perfusion : œillet, graduations, étiquette au logo de l'unité, sites d'injection, chambre compte-gouttes, roulette.
      c.fillStyle = "rgba(60,55,110,.13)"; c.beginPath(); c.roundRect(81, 153, 56, 80, 10); c.fill();     // son ombre sur le fond
      fin(c, 1.6);
      c.beginPath(); c.moveTo(104, 242); c.lineTo(104, 250); c.stroke();
      boite(c, 99.5, 250, 9, 20, 3, "rgba(255,255,255,.75)");                                             // la chambre compte-gouttes
      c.fillStyle = "#F3D9EC"; c.fillRect(100.5, 262, 7, 7);
      c.beginPath(); c.moveTo(104, 270); c.bezierCurveTo(104, 300, 134, 292, 130, 322); c.bezierCurveTo(128, 340, 114, 338, 116, 354); c.stroke();
      boite(c, 123, 306, 13, 17, 3, "#EEF1F6"); c.fillStyle = FIN; c.beginPath(); c.arc(129.5, 316, 3, 0, 6.3); c.fill();   // la roulette
      boite(c, 113, 353, 6, 7, 2, O);                                                                    // le bouchon de la tubulure
      const pp = c.createLinearGradient(76, 0, 132, 0); pp.addColorStop(0, "#F4F6FA"); pp.addColorStop(0.5, "#FFFFFF"); pp.addColorStop(1, "#E6E9F1");
      boite(c, 76, 148, 56, 80, 10, pp);
      c.save(); c.beginPath(); c.roundRect(76, 148, 56, 80, 10); c.clip();
      const liq = c.createLinearGradient(76, 0, 132, 0); liq.addColorStop(0, "#EBC6E1"); liq.addColorStop(0.5, "#F6E0F0"); liq.addColorStop(1, "#E2B9D7");
      c.fillStyle = liq; c.fillRect(76, 166, 56, 64);
      c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(76, 166, 56, 1.5);                               // le ménisque
      c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.roundRect(80, 154, 4, 66, 2); c.fill();     // le reflet du plastique
      c.restore();
      fin(c, 1.6); c.beginPath(); c.roundRect(76, 148, 56, 80, 10); c.stroke();
      boite(c, 99, 151, 10, 5, 2.5, "#DADEE9");                                                          // l'œillet de suspension
      c.strokeStyle = FIN; c.lineWidth = 0.9; for (let i = 0; i < 6; i++) ligne(c, 126, 172 + i * 9, i % 2 ? 129 : 130.5, 172 + i * 9);   // graduations
      fin(c, 1); boite(c, 85, 160, 38, 56, 3, "#FFFFFF");
      if (logo.complete && logo.naturalWidth) c.drawImage(logo, 91, 162, 26, 26);
      texte(c, "Joyeux", 104, 194, 8.5, ENCRE); texte(c, "Noël", 104, 203, 8.5, ENCRE);
      texte(c, "500 mL", 104, 211.5, 6, ENCRE);
      fin(c, 1.4); boite(c, 95, 227, 6, 9, 1.5, "#EEF1F6"); boite(c, 101, 227, 6, 15, 1.5, "#EEF1F6"); boite(c, 108, 227, 6, 9, 1.5, "#8FC7E8");
      c.beginPath(); c.ellipse(158, 164, 9, 17, 0, 0, 6.3); c.stroke(); c.beginPath(); c.ellipse(159, 166, 6, 13, 0.2, 0, 6.3); c.stroke();   // une tubulure lovée
      // Le manomètre (son aiguille est dessinée à chaque tour).
      c.fillStyle = "rgba(60,55,110,.14)"; c.beginPath(); c.roundRect(242, 155, 44, 52, 6); c.fill();
      fin(c, 2); boite(c, 240, 152, 44, 52, 6, degrade(c, 152, 204, "#F4F6FA", "#DDE1EA"));
      c.fillStyle = C; c.beginPath(); c.arc(262, 176, 17, 0, 6.3); c.fill(); c.stroke();
      c.lineWidth = 3.5; c.strokeStyle = G; c.beginPath(); c.arc(262, 176, 12.5, Math.PI * 1.1, Math.PI * 1.72); c.stroke();
      c.strokeStyle = R; c.beginPath(); c.arc(262, 176, 12.5, Math.PI * 1.76, Math.PI * 1.98); c.stroke();
      c.strokeStyle = FIN; c.lineWidth = 0.9; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.1 + i * 0.11); ligne(c, 262 + Math.cos(a) * 15, 176 + Math.sin(a) * 15, 262 + Math.cos(a) * 16.5, 176 + Math.sin(a) * 16.5); }
      c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 1.4; c.beginPath(); c.arc(262, 176, 14.5, Math.PI * 0.2, Math.PI * 0.45); c.stroke();
      texte(c, "Pa", 262, 198, 7.5, ENCRE);
      // Au fond du plan de travail : le plateau, ses compresses et deux seringues capuchonnées ; les flacons ; le collecteur jaune.
      ombre(c, 95, 393, 42, 5); ombre(c, 202, 388, 40, 4.5); ombre(c, 283, 391, 23, 5);
      fin(c, 1.4); quad(c, [[64, 378], [126, 378], [132, 392], [58, 392]], degrade(c, 378, 392, "#FFFFFF", "#DDE1EA")); c.stroke();
      boite(c, 70, 371, 16, 10, 2, "#FFFFFF"); boite(c, 72, 367, 16, 10, 2, "#FFFFFF");
      c.strokeStyle = "rgba(110,106,156,.4)"; c.lineWidth = 0.8; ligne(c, 75, 370, 85, 370); ligne(c, 75, 373, 85, 373);
      for (const y of [376, 384]) {
        fin(c, 1.4); boite(c, 94, y, 24, 5, 2, C); c.fillStyle = O; c.fillRect(110, y + 0.8, 7, 3.4); c.fillStyle = FIN; c.fillRect(88, y + 1.4, 6, 2.2);
        c.strokeStyle = FIN; c.lineWidth = 0.7; for (let i = 0; i < 4; i++) ligne(c, 97 + i * 3.2, y + 0.8, 97 + i * 3.2, y + 2.4);
      }
      fin(c, 1.4);
      const cj = c.createLinearGradient(264, 0, 298, 0); cj.addColorStop(0, "#DDBF3E"); cj.addColorStop(0.4, "#F2DC6C"); cj.addColorStop(1, "#D2B436");
      c.fillStyle = cj; c.beginPath(); c.moveTo(264, 353); c.lineTo(298, 353); c.lineTo(295, 388); c.quadraticCurveTo(295, 391, 292, 391); c.lineTo(270, 391); c.quadraticCurveTo(267, 391, 267, 388); c.closePath(); c.fill(); c.stroke();
      boite(c, 261, 345, 40, 10, 4, "#F3DE7A");
      c.fillStyle = ENCRE; c.beginPath(); c.roundRect(272, 348, 18, 4, 2); c.fill();
      c.beginPath(); c.arc(275, 366, 1.6, 0, 6.3); c.arc(287, 366, 1.6, 0, 6.3); c.fill();                // le collecteur a l'air content : il a déjà mangé
      c.strokeStyle = ENCRE; c.lineWidth = 1.6; c.beginPath(); c.arc(281, 371, 6, 0.35, Math.PI - 0.35); c.stroke();
      texte(c, "DASRI", 281, 384, 6.5, ENCRE);
      c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.roundRect(269, 357, 3, 28, 1.5); c.fill();
      // Le cadre de la hotte, le bord de la vitre relevée et son reflet.
      const mo = c.createLinearGradient(0, 0, 8, 0); mo.addColorStop(0, "#7C8199"); mo.addColorStop(0.45, "#A9AEC2"); mo.addColorStop(1, "#80859C");
      c.fillStyle = mo; c.fillRect(0, 39, 8, 413); c.save(); c.translate(352, 0); c.fillRect(0, 39, 8, 413); c.restore();
      c.fillStyle = degrade(c, 39, 47, "#A9AEC2", "#7C8199"); c.fillRect(0, 39, W, 8);
      c.fillStyle = degrade(c, 47, 62, "rgba(190,215,235,.45)", "rgba(190,215,235,0)"); c.fillRect(8, 47, 344, 15);
      fin(c, 1.4); boite(c, 150, 40.5, 60, 5, 2.5, "#D9DDE8");
      c.fillStyle = degrade(c, 452, H, "#D9DDE8", "#C2C7D6"); c.fillRect(0, 452, W, H - 452);             // le bandeau de commande
      c.fillStyle = FIN; for (const x of [5, 355]) { c.beginPath(); c.arc(x, 458, 1.3, 0, 6.3); c.arc(x, 475, 1.3, 0, 6.3); c.fill(); }
      fin(c, 1.4); boite(c, 8, 457, 132, 19, 4, "#17251F");
      c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(10, 458.5, 128, 6);
    }
    // Le logo de l'unité, sur l'étiquette de la poche : le décor est repeint dès qu'il est chargé.
    const logo = new Image();
    logo.onload = () => { fond = null; };
    logo.src = opt.logo || ICI + "img/logo-pharmacotechnie.webp";
    let fond = null;
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fond = null; });
    // Les trois flacons en attente au fond suivent des yeux la particule la plus basse, et sursautent quand elle passe.
    function flacons() {
      let vise = null;
      for (const g of s.germes) if (!vise || g.y > vise.y) vise = g;
      const saut = alerte < 0.5 && !calme ? Math.sin(Math.PI * alerte / 0.5) * 7 : 0, joie = combo && !calme ? Math.abs(Math.sin(combo.t * 9)) * 3 : 0;
      [[178, P], [202, Y], [226, V]].forEach(([x, coul], i) => {
        const y = 374 - saut * (1 - i * 0.15) - joie;
        flacon(ctx, x, y, 0, coul);
        // Le ruban cadeau : une bande en croix sur le ventre du flacon, le nœud sur le bouchon.
        const ruban = [R, G, R][i];
        ctx.fillStyle = ruban; ctx.fillRect(x - 8, y + 3.5, 16, 3); ctx.fillRect(x - 1.5, y + 0.5, 3, 10);
        trait(ctx, 1.2); ctx.beginPath(); ctx.ellipse(x - 4.2, y - 16.5, 4, 2.6, -0.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x + 4.2, y - 16.5, 4, 2.6, 0.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y - 15.5, 2, 0, 6.3); ctx.fill(); ctx.stroke();
        const dx = vise ? vise.x - x : 0, dy = vise ? vise.y - y : -1, d = Math.hypot(dx, dy) || 1, r = alerte < 0.5 ? 3.4 : 2.8;
        for (const k of [-3.6, 3.6]) {
          ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + k, y - 4, r, 0, 6.3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + k + dx / d * 1.3, y - 4 + dy / d * 1.3, 1.3, 0, 6.3); ctx.fill();
        }
      });
    }
    function decor() {
      if (!fond || fond.width !== cv.width || fond.height !== cv.height) {
        fond = document.createElement("canvas"); fond.width = cv.width; fond.height = cv.height;
        const c = fond.getContext("2d"); c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); peindre(c);
      }
      ctx.drawImage(fond, 0, 0, W, H);
      // L'aiguille du manomètre : elle frémit, et file dans le rouge quand une particule passe.
      const a = (-118 + (calme ? 0 : Math.sin(tt * 2.3) * 5) + 92 * Math.max(0, 1 - alerte / 0.9)) * Math.PI / 180;
      trait(ctx, 1.8); ligne(ctx, 262, 176, 262 + Math.cos(a) * 12, 176 + Math.sin(a) * 12);
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(262, 176, 2.2, 0, 6.3); ctx.fill();
      flacons();
      // Le flux laminaire : des filets d'air qui descendent du filtre, plus longs, plus denses et plus rapides quand les particules accélèrent.
      const f = vent(), nb = f > 0.66 ? 4 : f > 0.33 ? 3 : 2;
      ctx.strokeStyle = "rgba(74,63,140," + (0.11 + 0.13 * f) + ")"; ctx.lineWidth = 2; ctx.lineCap = "round";
      for (let i = 0; i < 11; i++) for (let j = 0; j < nb; j++) { const x = 30 + i * 30, y = 90 + ((calme ? 0 : souffle) + i * 67 + j * 330 / nb) % 330; ligne(ctx, x, y, x, y + 16 + 38 * f); }
      ctx.strokeStyle = "rgba(255,255,255," + (0.5 * f) + ")"; ctx.lineWidth = 1.2;                    // des bouffées claires entre les filets
      if (f > 0.15) for (let i = 0; i < 10; i++) { const x = 45 + i * 30, y = 90 + ((calme ? 0 : souffle * 1.35) + i * 113) % 330; ligne(ctx, x, y, x, y + 10 + 30 * f); }
    }
    // Un texte en relief qui pivote autour de son axe vertical : les tranches du fond d'abord, la face ensuite.
    function relief(t, px, a, face) {
      const c = Math.max(0.05, Math.cos(a)), si = Math.sin(a);
      for (let i = 7; i >= 0; i--) {
        ctx.save(); ctx.translate(-si * i * 1.6, i * 0.7); ctx.transform(c, si * 0.1, 0, 1, 0, 0);
        if (i) texte(ctx, t, 0, 0, px, N);
        else { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; trait(ctx, 5); ctx.strokeText(t, 0, 0); ctx.fillStyle = face; ctx.fillText(t, 0, 0); }
        ctx.restore();
      }
    }
    function orbite(k, devant) {
      const t = combo.t, ray = 96 * Math.min(1, t / 0.4);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + (calme ? 0 : t * 4.2), z = Math.sin(a);
        if ((z > 0) !== devant) continue;
        const e = (0.62 + 0.3 * z) * k;
        ctx.save(); ctx.translate(Math.cos(a) * ray * k, z * 24 * k); ctx.scale(e, e); ctx.globalAlpha *= devant ? 1 : 0.55;
        flacon(ctx, 0, 0, calme ? 0 : a * 2, [O, Y, P, V][i % 4]);
        ctx.restore();
      }
    }
    function animations() {
      for (const g of gerbes) {                                                   // la gerbe : des gouttes projetées dans les trois dimensions
        ctx.globalAlpha = Math.max(0, 1 - g.t / 0.9);
        for (const p of g.pts) {
          const z = p.vz * g.t, k = 260 / (260 + z), x = g.x + p.vx * g.t * k, y = g.y + (p.vy * g.t + 160 * g.t * g.t) * k;
          ctx.fillStyle = p.c; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(x, y, Math.max(1, 4.2 * k), 0, 6.3); ctx.fill(); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (!combo) return;
      const t = combo.t, e = Math.min(1, t / 0.45), rebond = 1 + 2.7 * Math.pow(e - 1, 3) + 1.7 * Math.pow(e - 1, 2);
      const a = calme ? 0 : (1 - rebond) * -1.45 + (t > 0.45 ? Math.sin((t - 0.45) * 6) * 0.22 : 0);
      const sortie = Math.max(0, (t - 1.15) / 0.35), k = (0.4 + 0.6 * Math.min(1, t / 0.3)) * (1 + (calme ? 0 : sortie * 0.9));
      ctx.save(); ctx.translate(180, 168); ctx.globalAlpha = Math.min(1, t / 0.12) * (1 - sortie);
      orbite(k, false);
      ctx.save(); ctx.scale(k, k); relief("×" + combo.n, 62, a, Y); ctx.restore();
      orbite(k, true);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-88, 46 * k, 176, 28, 14); ctx.fill();
      texte(ctx, combo.mot, 0, 46 * k + 15, 16, C);
      ctx.restore();
    }
    function effets() {
      for (const d of debris) {                                                   // les éclats de la particule touchée
        const k = d.t / 0.55, coul = [G, R, V][d.k];
        ctx.globalAlpha = 1 - k * k;
        for (const m of d.mcx) {
          const x = d.x + m.vx * d.t, y = d.y + m.vy * d.t + 220 * d.t * d.t;
          if (m.pique) { const a = m.a + m.w * d.t; trait(ctx, 2.2); ligne(ctx, x - Math.cos(a) * 4, y - Math.sin(a) * 4, x + Math.cos(a) * 4, y + Math.sin(a) * 4); }
          else { ctx.fillStyle = coul; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(x, y, 3.6 * (1 - k * 0.5), 0, 6.3); ctx.fill(); ctx.stroke(); }
        }
        if (d.t < 0.12) { ctx.globalAlpha = 1 - d.t / 0.12; ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(d.x, d.y, 10 + d.t * 120, 0, 6.3); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      for (const m of mots) {                                                     // les étiquettes des figures
        const k = m.t / 1.1, g = calme ? 1 : 1 + 0.35 * Math.sin(Math.min(1, m.t / 0.25) * Math.PI);
        ctx.save(); ctx.translate(m.x, m.y - (calme ? 0 : k * 22)); ctx.scale(g, g); ctx.globalAlpha = Math.min(1, (1 - k) * 3);
        ctx.font = "800 12px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(m.mot).width + 18;
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-l / 2, -10, l, 20, 10); ctx.fill();
        texte(ctx, m.mot, 0, 0.5, 12, m.coul);
        ctx.restore();
      }
    }
    function dessiner() {
      const tremble = secousse < 0.3 && !calme, chaud = Math.min(3, Math.floor(s.serie / 5));
      ctx.save();
      if (tremble) { const f = (1 - secousse / 0.3) * 4; ctx.translate(Math.sin(secousse * 90) * f, Math.cos(secousse * 70) * f * 0.6); }
      decor();
      animations();
      if (chaud) {                                                                // la seringue s'échauffe avec la série : un halo, des gouttes dorées
        const r = 24 + chaud * 7 + (calme ? 0 : Math.sin(tt * 9) * 2.5), h = ctx.createRadialGradient(s.x, 424, 4, s.x, 424, r);
        h.addColorStop(0, "rgba(236,213,103," + (0.3 + chaud * 0.12) + ")"); h.addColorStop(1, "rgba(236,213,103,0)");
        ctx.fillStyle = h; ctx.beginPath(); ctx.arc(s.x, 424, r, 0, 6.3); ctx.fill();
      }
      ctx.lineCap = "round"; ctx.lineWidth = 3; ctx.strokeStyle = chaud >= 2 ? "rgba(236,213,103,.55)" : "rgba(143,199,232,.5)";
      for (const t of s.tirs) ligne(ctx, t.x, t.y + 7, t.x, t.y + 20);            // le sillage des gouttes
      for (const t of s.tirs) { ctx.fillStyle = chaud >= 2 ? Y : B; trait(ctx, 2); ctx.beginPath(); ctx.moveTo(t.x, t.y - 8); ctx.quadraticCurveTo(t.x + 5, t.y, t.x, t.y + 4); ctx.quadraticCurveTo(t.x - 5, t.y, t.x, t.y - 8); ctx.fill(); ctx.stroke(); }
      ctx.lineCap = "round"; ctx.lineWidth = 2;                                    // l'air file derrière chaque particule, d'autant plus qu'elle tombe vite
      for (const g of s.germes) {
        const l = Math.max(0, (g.v - 80) * 0.3), y0 = g.y - g.r - 7;
        if (l < 3 || y0 < 50) continue;
        ctx.strokeStyle = "rgba(74,63,140," + Math.min(0.5, 0.18 + l / 90) + ")";
        for (const k of [-0.7, 0, 0.7]) ligne(ctx, g.x + k * g.r, y0 - (k ? 0 : 4), g.x + k * g.r, Math.max(48, y0 - l * (k ? 0.7 : 1)));
      }
      for (const g of s.germes) germe(g);
      for (const e of s.eclats) { const k = e.t / 0.45; ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.k < 0 ? R : Y; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, e.y, 8 + k * 22, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
      for (const p of pops) {                                                     // « ×N » qui s'élève de la particule touchée
        const k = p.t / 0.7, g = 1 + 0.5 * Math.sin(Math.min(1, k * 3) * Math.PI);
        ctx.save(); ctx.translate(Math.max(30, Math.min(W - 30, p.x)), p.y - 14 - k * 30); ctx.scale(g, g); ctx.globalAlpha = 1 - k * k;
        ctx.font = "800 17px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; trait(ctx, 4); ctx.strokeText("+" + p.n, 0, 0); ctx.fillStyle = Y; ctx.fillText("+" + p.n, 0, 0);
        ctx.restore();
      }
      effets();
      // Le bandeau de commande de la hotte : l'afficheur à gauche, la série en cours à droite. La ligne du plan de travail reste nette.
      ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 452); ctx.lineTo(W, 452); ctx.stroke();
      const rouge = alerte < 0.6;
      texte(ctx, rouge ? "CONTAMINATION !" : "FLUX CONFORME", 74, 467, 11, rouge ? "#FF9C8C" : "#8DF0B4");
      trait(ctx, 2); ctx.fillStyle = rouge ? R : G; ctx.beginPath(); ctx.arc(154, 466.5, 6, 0, 6.3); ctx.fill(); ctx.stroke();
      if (s.serie >= 2) texte(ctx, "Série ×" + s.serie, W - 14, 467, 13, N, "right");
      // La seringue, pointe en l'air.
      const recul = calme ? 0 : Math.max(0, (s.recharge - REGL.cadence + 0.09) / 0.09);                     // le petit recul à chaque goutte
      if (recul > 0) { ctx.globalAlpha = recul; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, 404, 4 + (1 - recul) * 7, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.save(); ctx.translate(s.x, 430 + recul * 2.5); trait(ctx, 2.6);
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-9, -12, 18, 30, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = O; ctx.fillRect(-7.5, 2, 15, 14);
      ctx.fillStyle = N; ctx.fillRect(-2, -24, 4, 12); ctx.beginPath(); ctx.roundRect(-13, 18, 26, 5, 2); ctx.fill();
      ctx.restore();
      ctx.restore();
      if (alerte < 0.5 && !calme) {                                               // une particule est passée : les bords rougissent
        const v = ctx.createLinearGradient(0, 0, W, 0), a = 0.5 * (1 - alerte / 0.5);
        v.addColorStop(0, "rgba(216,64,43," + a + ")"); v.addColorStop(0.16, "rgba(216,64,43,0)"); v.addColorStop(0.84, "rgba(216,64,43,0)"); v.addColorStop(1, "rgba(216,64,43," + a + ")");
        ctx.fillStyle = v; ctx.fillRect(0, 39, W, 413);
      }
      if (combo && combo.t < 0.22 && !calme) { ctx.fillStyle = "rgba(255,255,255," + 0.4 * (1 - combo.t / 0.22) + ")"; ctx.fillRect(0, 39, W, 413); }   // l'éclair du palier
      if (s.t < 6 && !clos) {                                                     // la règle du barème, le temps de la lire
        ctx.globalAlpha = Math.min(1, 6 - s.t) * 0.94; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(34, 228, 292, 46, 14); ctx.fill();
        texte(ctx, "Plus haut, plus de points", 180, 243, 14, Y); texte(ctx, "et chaque série rapporte un bonus", 180, 261, 12, C); ctx.globalAlpha = 1;
      }
      bandeau(ctx, s.points + " pts · " + s.touches + "/" + TOTAL, duree - s.t, duree);
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, noteTir(s) + " / 10", 180, 220, 40, Y); texte(ctx, s.points + " points · " + s.touches + " sur " + TOTAL, 180, 262, 16, C); }
    }
    const arret = boucle(dt => {
      if (!clos) {
        if (gauche) s.cible = Math.max(24, s.x - 60); if (droite) s.cible = Math.min(W - 24, s.x + 60);
        pasTir(s, dt, duree);
        suivre();
        if (s.fini) { clos = true; setTimeout(() => { arret(); liberer(); opt.onFin(noteTir(s), s.points + (s.points > 1 ? " points : " : " point : ") + s.touches + (s.touches > 1 ? " particules neutralisées" : " particule neutralisée") + " sur " + TOTAL + ", meilleure série de " + s.record + ".", s.points, [[s.points, s.points > 1 ? "points" : "point"], [s.touches + "/" + TOTAL, s.touches > 1 ? "neutralisées" : "neutralisée"], [s.record, "d'affilée"], [s.rates, s.rates > 1 ? "passées" : "passée"]]); }, 1300); }
      }
      animer(dt);
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { arret(); liberer(); };
  }

  /* ----- Le flipper du préparatoire ----- */
  // Un chiffre à sept segments, comme sur les afficheurs des vieilles bornes.
  const SEG = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F];
  function chiffre(ctx, x, y, w, h, n, coul) {
    const e = 2.4, m = h / 2, T = [[x + e, y, w - 2 * e, e], [x + w - e, y + e, e, m - 1.5 * e], [x + w - e, y + m + e / 2, e, m - 1.5 * e], [x + e, y + h - e, w - 2 * e, e], [x, y + m + e / 2, e, m - 1.5 * e], [x, y + e, e, m - 1.5 * e], [x + e, y + m - e / 2, w - 2 * e, e]];
    T.forEach((r, i) => { ctx.fillStyle = n >= 0 && SEG[n] >> i & 1 ? coul : "rgba(255,251,242,.07)"; ctx.fillRect(r[0], r[1], r[2], r[3]); });
  }
  // Une goutte, pointe au centre et ventre vers l'extérieur : le pétale de la fleur du logo.
  function goutte(ctx, ang, r0, r1, larg, coul) {
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + (r1 - r0) * 0.5, -larg * 0.15, r1 + larg * 0.1, -larg, r1, 0);
    ctx.bezierCurveTo(r1 + larg * 0.1, larg, r0 + (r1 - r0) * 0.5, larg * 0.15, r0, 0);
    ctx.fill(); ctx.restore();
  }
  function flipper(el, opt) {
    const duree = opt.duree || 60, { cv, ctx, xDe, liberer } = monter(el, F_H);
    cv.style.touchAction = "none"; cv.style.userSelect = cv.style.webkitUserSelect = "none"; cv.style.webkitTouchCallout = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "Le flipper du préparatoire. Batteur gauche : flèche gauche, touche S ou moitié gauche de l'écran. Batteur droit : flèche droite, touche L ou moitié droite. Secouer la table, trois fois par partie : barre d'espace, ou toucher l'afficheur en haut.");
    const s = creerFlipper(), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    const logo = new Image(); logo.src = api._logo;
    let clos = false, minuterie = 0, tFin = 0, affiche = 0, vu = null, secousse = 0, eclair = 0, vLots = 0, vPertes = 0, vBille = false; // vLots, vPertes, vBille : mémoire des vibrations
    const etincelles = [], bulles = [];
    const doigts = new Map(), touches = { g: false, d: false };
    const maj = () => { let g = touches.g, d = touches.d; doigts.forEach(c => { if (c === "g") g = true; else d = true; }); if (!clos && ((g && !s.g) || (d && !s.d))) vib("tic"); s.g = g; s.d = d; };
    const secouer = () => { if (secouerFlipper(s)) { vib("coup"); doigts.clear(); touches.g = touches.d = false; eclair = 0.3; if (!calme) secousse = 0.3; } };
    // Au doigt, un relâchement peut ne jamais être signalé (appui long, geste du système) et le batteur resterait levé.
    // On ne compte donc pas les appuis et les relâchements : à chaque événement tactile, on relit la liste des doigts encore posés.
    let auDoigt = false; const enHaut = y => { const r = cv.getBoundingClientRect(); return (y - r.top) / r.height * F_H < 47; };
    const tactiles = e => {
      auDoigt = true;
      // Seuls les touchers du jeu sont retenus : un toucher fini ailleurs (barre « Plein écran », « Musique », « Quitter l'essai ») doit garder son clic.
      if (e.cancelable && e.target === cv) e.preventDefault();
      if (e.type === "touchstart") for (const d of e.changedTouches) if (enHaut(d.clientY)) secouer();
      doigts.clear();
      for (const d of e.touches) if (d.target === cv && !enHaut(d.clientY)) doigts.set("t" + d.identifier, xDe(d) < W / 2 ? "g" : "d");
      maj();
    };
    const survol = e => { if (e.pointerType === "mouse" && !e.buttons && doigts.has(e.pointerId)) relache(e); };
    const appui = e => { if (auDoigt && e.pointerType === "touch") return; e.preventDefault(); cv.focus({ preventScroll: true }); const r = cv.getBoundingClientRect(); if ((e.clientY - r.top) / r.height * F_H < 47) { secouer(); return; } try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigts.set(e.pointerId, xDe(e) < W / 2 ? "g" : "d"); maj(); };
    const relache = e => { doigts.delete(e.pointerId); maj(); };
    const cote = e => { const k = e.key; return k === "ArrowLeft" || k === "s" || k === "S" ? "g" : k === "ArrowRight" || k === "l" || k === "L" ? "d" : null; };
    const enfonce = e => { if ((e.key === " " || e.key === "ArrowUp") && !e.repeat && !/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "")) { e.preventDefault(); secouer(); return; } const c = cote(e); if (!c || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); touches[c] = true; maj(); };
    const leve = e => { const c = cote(e); if (c) { touches[c] = false; maj(); } };
    const lache = () => { doigts.clear(); touches.g = touches.d = false; maj(); };
    const cache = () => { if (document.hidden) lache(); };
    const TACT = ["touchstart", "touchmove", "touchend", "touchcancel"];
    const menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointerup", relache); cv.addEventListener("pointercancel", relache); cv.addEventListener("lostpointercapture", relache); cv.addEventListener("pointermove", survol); cv.addEventListener("contextmenu", menu);
    TACT.forEach(n => cv.addEventListener(n, tactiles, { passive: false })); window.addEventListener("touchend", tactiles); window.addEventListener("touchcancel", tactiles);
    window.addEventListener("pointerup", relache); document.addEventListener("visibilitychange", cache);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointerup", relache); cv.removeEventListener("pointercancel", relache); cv.removeEventListener("lostpointercapture", relache); cv.removeEventListener("pointermove", survol); cv.removeEventListener("contextmenu", menu);
      TACT.forEach(n => cv.removeEventListener(n, tactiles)); window.removeEventListener("touchend", tactiles); window.removeEventListener("touchcancel", tactiles);
      window.removeEventListener("pointerup", relache); document.removeEventListener("visibilitychange", cache);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
    };
    const COUL = [O, P, V, G], FETE = [O, Y, P, V, C];
    // Les effets : chaque touche lance des gouttelettes, et une série qui s'allonge fait monter le spectacle.
    function effets(dt) {
      // Vibrations : lot libéré, bille perdue, bille mise en jeu ; plus bas, chaque touche (la cinquième d'une série : exploit).
      if (s.lots > vLots) vib("bravo"); else if (s.pertes > vPertes) vib("rate"); else if (s.bille && !vBille) vib("tic");
      vLots = s.lots; vPertes = s.pertes; vBille = !!s.bille;
      if (s.choc && s.choc !== vu) {
        vu = s.choc;
        vib(vu.n === 5 ? "bravo" : "tic");
        const n = vu.n, k = Math.min(3 + n * 2, 16);
        for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, v = 60 + Math.random() * (60 + n * 14); etincelles.push({ x: vu.x, y: vu.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, c: FETE[(i + n) % FETE.length] }); }
        if (n >= 3) bulles.push({ x: Math.max(40, Math.min(W - 40, vu.x)), y: vu.y, t: 0, n, onde: n === 3 || n === 5 || n >= 8 });
        if (n === 5 || n >= 8) { eclair = 0.35; if (!calme) secousse = 0.18; }
      }
      for (const e of etincelles) { e.t += dt; e.vy += 420 * dt; e.x += e.vx * dt; e.y += e.vy * dt; }
      for (const b of bulles) b.t += dt;
      while (etincelles.length && etincelles[0].t > 0.55) etincelles.shift();
      while (bulles.length && bulles[0].t > 0.9) bulles.shift();
      if (etincelles.length > 90) etincelles.splice(0, etincelles.length - 90);
      secousse -= dt; eclair -= dt;
      affiche += (s.score - affiche) * Math.min(1, dt * 9); if (Math.abs(s.score - affiche) < 0.6) affiche = s.score;
    }
    const enSerie = () => s.serie >= 3 && s.t - s.serieT < RF.delai;
    // L'afficheur en tête de plateau : score et chrono en sept segments, messages défilants, guirlande de lampes.
    function afficheur() {
      const reste = Math.max(0, duree - s.t);
      ctx.fillStyle = "#12033A"; ctx.fillRect(0, 0, W, 47);
      ctx.fillStyle = "#1D0A52"; ctx.beginPath(); ctx.roundRect(4, 4, 104, 32, 5); ctx.roundRect(112, 4, 198, 32, 5); ctx.roundRect(314, 4, 42, 32, 5); ctx.fill();
      const neuf = Math.round(affiche) !== s.score, sc = String(Math.max(0, Math.round(affiche))).padStart(6, " ");
      for (let i = 0; i < 6; i++) chiffre(ctx, 10 + i * 16, 9, 11, 22, sc[i] === " " ? -1 : +sc[i], neuf ? C : Y);
      const sec = String(Math.ceil(reste)).padStart(2, " "), alerte = reste <= 5 && !clos;
      for (let i = 0; i < 2; i++) chiffre(ctx, 320 + i * 16, 9, 11, 22, sec[i] === " " ? -1 : +sec[i], alerte ? (Math.floor(s.t * 4) % 2 ? O : R) : C);
      // Le message : un événement, une série en cours, ou sinon un tour d'horizon qui défile.
      let msg, coul = Y, dx = 0, clign = false;
      if (clos) { msg = "LOT CONTRÔLÉ"; clign = true; }
      else if (s.t - s.msgT < 1.5) { msg = s.msg.toUpperCase(); coul = s.msg.indexOf("perdue") > 0 || s.msg.indexOf("Tilt") === 0 ? O : "#7BE0B0"; clign = true; }
      else if (enSerie()) { msg = (s.serie >= 8 ? "CADENCE DE PROD ×" : s.serie >= 5 ? "BELLE SÉRIE ×" : "COMBO ×") + s.serie; coul = FETE[s.serie % 4]; dx = calme ? 0 : Math.sin(s.t * 30) * 1.5; }
      else {
        const tour = ["NOTE " + noteFlipper(s) + "/10", "LOT " + s.lot.filter(Boolean).length + "/5", "PHARMACOGAMES", s.tilts < RF.tilts ? (tactile ? "SECOUER : ICI" : "SECOUER : ESPACE") : "TILT ÉPUISÉ"], k = s.t / 2.6, f = k % 1;
        msg = tour[Math.floor(k) % tour.length]; dx = calme ? 0 : f < 0.14 ? (1 - f / 0.14) * 190 : f > 0.9 ? -(f - 0.9) / 0.1 * 190 : 0;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(114, 5, 194, 30); ctx.clip();
      if (!clign || Math.floor(s.t * 6) % 3) { ctx.font = "800 15px 'Courier New',monospace"; ctx.fillStyle = coul; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(msg, 211 + dx, 21, 186); }
      ctx.fillStyle = "rgba(18,3,58,.5)"; for (let y = 6; y < 35; y += 2.5) ctx.fillRect(114, y, 194, 0.9);        // trame de l'écran
      ctx.restore();
      const N_L = 36, allume = Math.ceil(N_L * reste / duree), pas = Math.floor(s.t * 7);
      for (let i = 0; i < N_L; i++) {
        const on = i < allume, fete = enSerie() || eclair > 0;
        ctx.fillStyle = !on ? "rgba(255,251,242,.14)" : fete ? FETE[(i + pas) % 4] : alerte ? (pas % 2 ? O : R) : (i + pas) % 4 === 0 && !calme ? C : Y;
        ctx.beginPath(); ctx.arc(5 + i * 10, 42, 2.3, 0, 6.3); ctx.fill();
      }
    }
    // Le score final, au cœur d'une fleur de gouttes qui s'ouvre.
    function fleur() {
      const n = noteFlipper(s), cx = 180, cy = 292, tons = [N, Y, O, P, N, Y, P, O, N, O, Y, P];
      ctx.fillStyle = "rgba(38,7,109,.55)"; ctx.fillRect(0, 47, W, F_H - 47);
      const fond = Math.min(1, tFin / 0.25);
      trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(cx, cy, 122 * fond, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(calme ? 0 : tFin * 0.25);
      for (let i = 0; i < 30; i++) {
        const u = calme ? 1 : Math.max(0, Math.min(1, (tFin - 0.1 - i * 0.012) / 0.35)), k = u === 0 ? 0 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
        const long = 62 + (i * 37 % 5) * 12, larg = 9 + (i * 53 % 4) * 3.5;
        if (k > 0) goutte(ctx, i * 6.283 / 30 + (i % 3) * 0.05, 44, 44 + long * 0.66 * k, larg * k, tons[i % tons.length]);
      }
      ctx.restore();
      trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 6.3); ctx.fill(); ctx.stroke();
      texte(ctx, String(n), cx, cy - 5, 38, N); texte(ctx, "sur 10", cx, cy + 22, 12, N);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(90, 432, 180, 30, 15); ctx.fill();
      texte(ctx, s.score + (s.score > 1 ? " points" : " point") + " au compteur", 180, 448, 14, Y);
    }
    // Le décor ne bouge pas : il est peint une fois, puis recopié à chaque image.
    const fond = document.createElement("canvas"); fond.width = W * 2; fond.height = F_H * 2;
    const PLATEAU = [[10, 110], [70, 49], [290, 49], [350, 110], [350, F_BAS], [256, 488], [240, F_H], [120, F_H], [104, 488], [10, F_BAS]];
    function decor() {
      const g = fond.getContext("2d"); g.setTransform(2, 0, 0, 2, 0, 0);
      const tracer = () => { g.beginPath(); PLATEAU.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
      // La caisse, avec son tablier rayé en bas.
      g.fillStyle = "#1A0550"; g.fillRect(0, 0, W, F_H);
      g.save(); g.beginPath(); g.rect(0, F_BAS, W, F_H - F_BAS); g.clip();
      g.strokeStyle = "rgba(236,119,57,.5)"; g.lineWidth = 7; for (let x = -F_H; x < W; x += 22) { g.beginPath(); g.moveTo(x, F_H); g.lineTo(x + 170, F_BAS); g.stroke(); }
      g.restore();
      // Le plateau : un dégradé de nuit, des rayons, et la fleur de gouttes du logo autour du bouchon central.
      const d = g.createLinearGradient(0, 49, 0, F_H); d.addColorStop(0, "#5B37C4"); d.addColorStop(0.55, "#3A1B92"); d.addColorStop(1, "#28106C");
      tracer(); g.fillStyle = d; g.fill();
      g.save(); tracer(); g.clip();
      g.translate(180, 238);
      for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? "rgba(255,251,242,.055)" : "rgba(38,7,109,.12)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 420, i * Math.PI / 9, (i + 1) * Math.PI / 9); g.fill(); }
      g.globalAlpha = 0.5; const tons = [O, Y, P, V, Y, O, P, V];
      for (let i = 0; i < 24; i++) goutte(g, i * 6.283 / 24 + (i % 3) * 0.06, 30, 62 + (i * 37 % 5) * 11, 8 + (i * 53 % 4) * 3, tons[i % tons.length]);
      g.globalAlpha = 1; g.setTransform(2, 0, 0, 2, 0, 0);
      // Des noyaux aromatiques, un flacon, une seringue et une gélule, comme sérigraphiés sur le bois.
      g.strokeStyle = "rgba(255,251,242,.2)"; g.lineWidth = 1.6; g.lineJoin = "round";
      for (const [x, y, r] of [[62, 96, 15], [88, 111, 15], [298, 96, 15], [272, 111, 15], [58, 470, 12], [302, 470, 12]]) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; k ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.55, 0, 6.3); g.stroke(); }
      g.strokeStyle = "rgba(255,251,242,.3)"; g.lineWidth = 2;
      g.save(); g.translate(70, 228); g.rotate(-0.2); g.beginPath(); g.roundRect(-13, -12, 26, 34, 5); g.roundRect(-7, -20, 14, 8, 2); g.moveTo(-13, 2); g.lineTo(13, 2); g.moveTo(-13, 14); g.lineTo(13, 14); g.stroke(); g.restore();
      g.save(); g.translate(292, 232); g.rotate(0.55); g.beginPath(); g.roundRect(-8, -22, 16, 40, 3); g.moveTo(0, 18); g.lineTo(0, 34); g.moveTo(-12, -22); g.lineTo(12, -22); g.moveTo(0, -22); g.lineTo(0, -34); g.moveTo(-8, -34); g.lineTo(8, -34); g.moveTo(-8, -6); g.lineTo(-2, -6); g.moveTo(-8, 4); g.lineTo(-2, 4); g.stroke(); g.restore();
      g.save(); g.translate(180, 440); g.rotate(-0.5); g.beginPath(); g.roundRect(-20, -8, 40, 16, 8); g.moveTo(0, -8); g.lineTo(0, 8); g.stroke(); g.restore();
      // Les halos sous les bouchons, les logements des témoins du lot.
      for (const o of F_BOUCHONS) { const h = g.createRadialGradient(o.x, o.y, o.r, o.x, o.y, o.r + 16); h.addColorStop(0, "rgba(236,213,103,.45)"); h.addColorStop(1, "rgba(236,213,103,0)"); g.fillStyle = h; g.beginPath(); g.arc(o.x, o.y, o.r + 16, 0, 6.3); g.fill(); }
      g.fillStyle = "rgba(18,3,58,.55)"; g.beginPath(); g.roundRect(128, 80, 104, 42, 12); g.fill();
      texte(g, "LOT", 180, 92, 12, "rgba(255,251,242,.75)");
      // Le bac des DASRI, bordé de jaune et de violet.
      g.fillStyle = "#12033A"; g.fillRect(104, 528, 152, 32);
      for (let x = 100; x < 260; x += 16) { g.fillStyle = Y; g.beginPath(); g.moveTo(x, 528); g.lineTo(x + 8, 528); g.lineTo(x + 2, 536); g.lineTo(x - 6, 536); g.fill(); }
      texte(g, "DASRI", 180, 549, 11, "rgba(255,251,242,.6)");
      g.restore();
      // Les rails chromés.
      g.lineCap = "round"; g.lineJoin = "round";
      for (const [coul, larg] of [["#12033A", 8], ["#BEB7D6", 4.5], ["rgba(255,255,255,.85)", 1.3]]) { g.strokeStyle = coul; g.lineWidth = larg; g.beginPath(); F_MURS.forEach(m => { g.moveTo(m[0], m[1]); g.lineTo(m[2], m[3]); }); g.stroke(); }
      // Les deux distributeurs de billes et les cartons du tablier.
      g.fillStyle = "#BEB7D6"; g.strokeStyle = "#12033A"; g.lineWidth = 2; g.beginPath(); g.roundRect(15, 84, 26, 9, 3); g.roundRect(319, 84, 26, 9, 3); g.fill(); g.stroke();
      for (const [x, mot] of [[14, "TILT ×" + RF.tilts], [282, "LOT ×5"]]) { g.fillStyle = C; g.beginPath(); g.roundRect(x, 522, 64, 26, 6); g.fill(); g.stroke(); texte(g, mot, x + 32, 536, 12, N); }
      for (const [x, y] of [[22, 62], [42, 52], [338, 62], [318, 52]]) { g.fillStyle = Y; g.beginPath(); g.arc(x, y, 2.5, 0, 6.3); g.fill(); }
    }
    decor();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!clos) decor(); });
    function dessiner() {
      ctx.fillStyle = "#1A0550"; ctx.fillRect(0, 0, W, F_H);
      ctx.save();
      if (secousse > 0) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      ctx.drawImage(fond, 0, 0, W, F_H);
      if (eclair > 0) { ctx.strokeStyle = FETE[Math.floor(s.t * 14) % 4]; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); F_MURS.forEach(m => { ctx.moveTo(m[0], m[1]); ctx.lineTo(m[2], m[3]); }); ctx.stroke(); }
      // Les témoins du lot et les flèches qui désignent les étiquettes encore à coller.
      s.lot.forEach((v, i) => { ctx.fillStyle = v ? "#7BE0B0" : "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.arc(148 + i * 16, 108, 5, 0, 6.3); ctx.fill(); if (v) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(146.5 + i * 16, 106.5, 1.6, 0, 6.3); ctx.fill(); } });
      const bat = Math.floor(s.t * 3) % 2;
      [[34, 181, -1], [34, 248, -1], [326, 181, 1], [326, 248, 1]].forEach((f, k) => {
        const i = k < 2 ? k : k + 1; ctx.fillStyle = s.lot[i] ? "rgba(255,251,242,.1)" : bat ? Y : "rgba(236,213,103,.45)";
        ctx.beginPath(); ctx.moveTo(f[0] + f[2] * 6, f[1]); ctx.lineTo(f[0] - f[2] * 5, f[1] - 7); ctx.lineTo(f[0] - f[2] * 5, f[1] + 7); ctx.fill();
      });
      ctx.fillStyle = s.lot[2] ? "rgba(255,251,242,.1)" : bat ? Y : "rgba(236,213,103,.45)"; ctx.beginPath(); ctx.moveTo(180, 66); ctx.lineTo(173, 76); ctx.lineTo(187, 76); ctx.fill();
      // Les étiquettes : blanches, puis vertes une fois collées.
      F_ETIQ.forEach((m, i) => {
        const hz = m[1] === m[3];
        trait(ctx, 2); ctx.fillStyle = s.lot[i] ? "#7BE0B0" : C; ctx.beginPath();
        if (hz) ctx.roundRect(m[0] - 3, m[1] - 4, m[2] - m[0] + 6, 8, 3); else ctx.roundRect(m[0] - 4, m[1] - 3, 8, m[3] - m[1] + 6, 3);
        ctx.fill(); ctx.stroke();
      });
      // Les frondes : un triangle de plastique et son élastique, qui claque quand la bille le touche.
      F_FRONDES.forEach((f, i) => {
        const k = Math.max(0, 1 - (s.t - s.frondeT[i]) / 0.18);
        trait(ctx, 2.6); ctx.fillStyle = k > 0 ? Y : O; ctx.beginPath(); ctx.moveTo(f.a[0], f.a[1]); ctx.lineTo(f.b[0], f.b[1]); ctx.lineTo(f.c[0], f.c[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
        const mx = (f.a[0] + f.c[0]) / 2 + f.n[0] * (2 + k * 7), my = (f.a[1] + f.c[1]) / 2 + f.n[1] * (2 + k * 7);
        ctx.strokeStyle = C; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(f.a[0], f.a[1]); ctx.quadraticCurveTo(mx, my, f.c[0], f.c[1]); ctx.stroke();
        for (const p of [f.a, f.b, f.c]) { ctx.fillStyle = "#BEB7D6"; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, 6.3); ctx.fill(); ctx.stroke(); }
      });
      for (const o of F_PLOTS) { trait(ctx, 2); ctx.fillStyle = P; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#BEB7D6"; ctx.beginPath(); ctx.arc(o.x, o.y, 2.6, 0, 6.3); ctx.fill(); }
      // Les bouchons : ils renvoient la bille, et portent le logo de la pharmacotechnie.
      F_BOUCHONS.forEach((o, i) => {
        const k = Math.max(0, 1 - (s.t - s.tape[i]) / 0.3), r = o.r + k * 3, ri = r - 4;
        if (k > 0) { ctx.fillStyle = "rgba(236,213,103," + (0.5 * k) + ")"; ctx.beginPath(); ctx.arc(o.x, o.y, r + 12, 0, 6.3); ctx.fill(); }
        trait(ctx, 3); ctx.fillStyle = k > 0 ? Y : COUL[i % COUL.length]; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, ri, 0, 6.3); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) {
          ctx.save(); ctx.translate(o.x, o.y); if (!calme) ctx.rotate(k * k * (i % 2 ? -1.6 : 1.6));
          ctx.beginPath(); ctx.arc(0, 0, ri - 1, 0, 6.3); ctx.clip(); ctx.drawImage(logo, -ri + 0.5, -ri + 0.5, ri * 2 - 1, ri * 2 - 1); ctx.restore();
        } else texte(ctx, "P", o.x, o.y + 1, o.r, N);
      });
      // Les batteurs.
      for (let i = 0; i < 2; i++) {
        const p = F_PIVOTS[i], bout = boutBatteur(i, s.ang[i]);
        ctx.lineCap = "round"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = F_EP * 2 + 4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(bout[0], bout[1]); ctx.stroke();
        ctx.strokeStyle = O; ctx.lineWidth = F_EP * 2 - 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(bout[0], bout[1]); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.55)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x, p.y - 2.2); ctx.lineTo(bout[0], bout[1] - 2.2); ctx.stroke();
        ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 6.3); ctx.fill();
      }
      for (const e of etincelles) { ctx.globalAlpha = 1 - e.t / 0.55; ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(e.x, e.y, 3.2 - e.t * 3, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const b of bulles) {
        const u = b.t / 0.9, px = Math.min(30, 15 + b.n * 1.6) * (u < 0.15 ? 0.6 + u / 0.15 * 0.6 : 1.2 - Math.min(0.2, (u - 0.15) * 0.8));
        if (b.onde) { ctx.globalAlpha = 1 - u; ctx.strokeStyle = FETE[b.n % 4]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(b.x, b.y, 12 + u * 70, 0, 6.3); ctx.stroke(); }
        ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
        ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
        ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5; ctx.strokeText("×" + b.n, b.x, b.y - 18 - u * 26); ctx.fillStyle = FETE[b.n % 4]; ctx.fillText("×" + b.n, b.x, b.y - 18 - u * 26);
      }
      ctx.globalAlpha = 1;
      if (s.bille) {
        const b = s.bille, r = ctx.createRadialGradient(b.x - 2.5, b.y - 3, 1, b.x, b.y, F_RB);
        r.addColorStop(0, "#FFFFFF"); r.addColorStop(0.55, "#D9D4E8"); r.addColorStop(1, "#8F86B4");
        ctx.fillStyle = "rgba(18,3,58,.35)"; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, F_RB, 0, 6.3); ctx.fill();
        ctx.fillStyle = r; ctx.strokeStyle = "#12033A"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(b.x, b.y, F_RB, 0, 6.3); ctx.fill(); ctx.stroke();
      } else if (!clos) texte(ctx, "Nouvelle bille…", 180, 406, 14, "rgba(255,251,242,.8)");
      if (s.t < 5 && !clos) {
        ctx.globalAlpha = Math.min(1, 5 - s.t) * 0.92;
        ctx.fillStyle = "#12033A"; ctx.beginPath(); ctx.roundRect(16, 286, 150, 28, 14); ctx.roundRect(194, 286, 150, 28, 14); ctx.roundRect(70, 320, 220, 26, 13); ctx.fill();
        texte(ctx, tactile ? "Touchez à gauche" : "Gauche : ◀ ou S", 91, 301, 13, Y); texte(ctx, tactile ? "Touchez à droite" : "Droite : ▶ ou L", 269, 301, 13, Y);
        texte(ctx, tactile ? "Bloqué ? Touchez l'afficheur" : "Bloqué ? Espace pour secouer", 180, 334, 12, C);
        ctx.globalAlpha = 1;
      }
      if (!clos && !s.bille && s.t - s.msgT < 1) { ctx.fillStyle = "rgba(18,3,58,.88)"; ctx.beginPath(); ctx.roundRect(70, 430, 220, 36, 14); ctx.fill(); texte(ctx, s.msg, 180, 449, 16, Y); }
      ctx.restore();
      if (clos) fleur();
      afficheur();
    }
    const arret = boucle(dt => {
      if (!clos) {
        pasFlipper(s, dt, duree);
        if (s.fini) {
          clos = true; lache();
          const n = noteFlipper(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.score, "point", "points") + " : " + n + " sur 10 (1 point de note par tranche de " + RF.palier + " points). " + pl(s.lots, "lot libéré", "lots libérés") + ", " + pl(s.pertes, "bille perdue", "billes perdues") + ".";
          const chiffres = [[s.score, s.score > 1 ? "points" : "point"], [s.lots, s.lots > 1 ? "lots libérés" : "lot libéré"], ["×" + (s.serieMax || 0), "meilleure série"], [s.pertes, s.pertes > 1 ? "billes perdues" : "bille perdue"]];
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, Math.max(0, Math.round(s.score)), chiffres); }, 2200);
        }
      } else tFin += dt;
      effets(dt);
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }

  /* ----- Le labyrinthe de la ZAC ----- */
  function labyrinthe(el, opt) {
    const duree = opt.duree || 60, { cv, ctx, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le labyrinthe de la ZAC. Guidez le logo de la pharmacotechnie avec les flèches ou les touches Z, Q, S, D, ou en glissant le doigt dans la direction voulue. Ramassez les étiquettes, évitez les germes.");
    const s = creerLaby(), tactile = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    const T = 24, Y0 = 44, cx = c => c * T + T / 2, cy = r => Y0 + r * T + T / 2;
    let clos = false, minuterie = 0, ancre = null;
    const TOUCHES = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, z: 0, w: 0, d: 1, s: 2, q: 3, a: 3 };
    const enfonce = e => {
      const d = TOUCHES[e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (d === undefined || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName || "")) return;
      e.preventDefault(); s.j.veut = d;
    };
    // Au doigt ou à la souris : un glissement donne la direction (plusieurs virages possibles sans lever le doigt) ;
    // un simple appui vise le point touché par rapport au préparateur.
    const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.width * W]; };
    const vers = (dx, dy) => { s.j.veut = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); };
    const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } const p = point(e); ancre = { id: e.pointerId, x: p[0], y: p[1], glisse: false }; };
    const bouge = e => {
      if (!ancre || e.pointerId !== ancre.id) return;
      const p = point(e), dx = p[0] - ancre.x, dy = p[1] - ancre.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= 16) { vers(dx, dy); ancre.x = p[0]; ancre.y = p[1]; ancre.glisse = true; }
    };
    const relache = e => {
      if (!ancre || e.pointerId !== ancre.id) return;
      if (!ancre.glisse && e.type === "pointerup") { const q = lPos(s.j), dx = ancre.x - cx(q[0]), dy = ancre.y - cy(q[1]); if (Math.max(Math.abs(dx), Math.abs(dy)) > 10) vers(dx, dy); }
      ancre = null;
    };
    const menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", relache); cv.addEventListener("pointercancel", relache); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", relache); cv.removeEventListener("pointercancel", relache); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce);
    };
    // ----- Le décor : une ZAC vue de haut, en léger relief. Il est dessiné une fois pour toutes dans deux images :
    // `fond` (sol, lumière, ombres portées, mobilier) et `murs` (le mobilier seul, reposé par-dessus ce qui passe derrière lui).
    const reduit = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const HM = 7, ECH = 2, X = c => c * T, YH = r => Y0 + r * T;
    const mur = (c, r) => c >= 0 && c < L_NC && r >= 0 && r < L_NR && !lOuvert(c, r);
    // Les meubles : chaque bloc de cases pleines d'un seul tenant. Le premier trouvé est la cloison de la salle.
    const meuble = new Int16Array(L_NC * L_NR).fill(-1), meubles = [];
    for (let k = 0; k < L_NC * L_NR; k++) {
      if (meuble[k] >= 0 || !mur(k % L_NC, Math.floor(k / L_NC))) continue;
      const f = [k], id = meubles.length; meuble[k] = id;
      for (let i = 0; i < f.length; i++) { const x = f[i] % L_NC, y = (f[i] - x) / L_NC; for (const [dx, dy] of L_DIRS) { const n = f[i] + dx + dy * L_NC; if (mur(x + dx, y + dy) && meuble[n] < 0) { meuble[n] = id; f.push(n); } } }
      meubles.push(f);
    }
    // Dessus et façade : cloison, isolateur vitré, paillasse inox, armoire, bac jaune, chariot rose.
    const GENRES = [["#B9A6F0", "#8873D2"], ["#8FC7E8", "#5C97BF"], ["#D9DFE7", "#9BA7B7"], ["#FFFBF2", "#DDCFAF"], ["#ECD567", "#C4AC45"], ["#E5B4D9", "#BD86B0"]];
    const genre = meubles.map((f, i) => i === 0 ? 0 : f.length >= 6 ? 1 : f.length >= 4 ? 2 + i % 2 : 4 + i % 2);
    const paillasse = (c, r) => r === L_NR - 2 && c > 0 && c < L_NC - 1 && mur(c, r);              // la paillasse d'accueil, accolée à la cloison du bas
    const teinte = (c, r) => GENRES[paillasse(c, r) ? 2 : genre[meuble[c + r * L_NC]]];
    function decor(g, complet) {
      g.setTransform(ECH, 0, 0, ECH, 0, 0); g.lineJoin = g.lineCap = "round";
      const cases = fn => { for (let r = 0; r < L_NR; r++) for (let c = 0; c < L_NC; c++) if (mur(c, r)) fn(c, r, X(c), YH(r)); };
      if (complet) {
        g.fillStyle = N; g.fillRect(0, 0, W, H);
        for (let r = 0; r < L_NR; r++) for (let c = 0; c < L_NC; c++) { g.fillStyle = (c + r) % 2 ? "#E3EAF1" : "#EEF2F7"; g.fillRect(X(c), YH(r), T, T); }   // le sol, en dalles
        for (const [lx, ly] of [[96, 150], [264, 150], [96, 352], [264, 352]]) {      // les plafonniers
          const gr = g.createRadialGradient(lx, ly, 4, lx, ly, 96); gr.addColorStop(0, "rgba(255,255,255,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = gr; g.fillRect(lx - 96, ly - 96, 192, 192);
        }
        // Le sas d'entrée du jeton, et les bouches d'aération d'où sortent les germes.
        const sx = cx(L_DEPART[0]), sy = cy(L_DEPART[1]);
        g.fillStyle = "#FCE3D2"; g.beginPath(); g.roundRect(sx - 11, sy - 11, 22, 22, 5); g.fill();
        g.strokeStyle = O; g.lineWidth = 2; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
        texte(g, "SAS", sx, sy + 0.5, 8, O);
        for (const o of L_GERMES) {
          const x = cx(o.c), y = cy(o.r);
          g.fillStyle = "#3A3F55"; g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - 9, y - 9, 18, 18, 4); g.fill(); g.stroke();
          g.strokeStyle = "#7C849E"; g.lineWidth = 1.4; g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x - 6, y + i * 5); g.lineTo(x + 6, y + i * 5); } g.stroke();
          g.fillStyle = G; g.beginPath(); g.arc(x + 6, y + 9, 2.2, 0, 6.3); g.arc(x + 2.5, y + 10, 1.3, 0, 6.3); g.fill();
        }
        g.save(); g.shadowColor = "rgba(38,7,109,.4)"; g.shadowBlur = 7 * ECH; g.shadowOffsetX = 3 * ECH; g.shadowOffsetY = 5 * ECH;   // les ombres portées
        g.fillStyle = "#59607A"; g.beginPath(); cases((c, r, x, y) => g.rect(x, y, T, T)); g.fill(); g.restore();
      }
      cases((c, r, x, y) => {
        const coul = teinte(c, r), bas = !mur(c, r + 1), cloison = coul === GENRES[0];
        if (bas) { g.fillStyle = coul[1]; g.fillRect(x, y + T - HM, T, HM); }
        g.fillStyle = cloison ? N : coul[0]; g.fillRect(x, y - HM, T, T + (bas ? 0 : 0.6));
      });
      // La cloison de la salle : dehors il fait sombre, seul son chant clair borde la pièce.
      g.strokeStyle = GENRES[0][0]; g.lineWidth = 7; g.lineCap = "butt"; g.beginPath();
      cases((c, r, x, y) => {
        if (teinte(c, r) !== GENRES[0]) return;
        const yt = y - HM, ouvert = (a, b) => a >= 0 && a < L_NC && b >= 0 && b < L_NR && (!mur(a, b) || paillasse(a, b));
        if (ouvert(c + 1, r)) { g.moveTo(x + T - 3.5, yt - 3.5); g.lineTo(x + T - 3.5, yt + T + 3.5); }
        if (ouvert(c - 1, r)) { g.moveTo(x + 3.5, yt - 3.5); g.lineTo(x + 3.5, yt + T + 3.5); }
        if (ouvert(c, r + 1)) { g.moveTo(x - 3.5, yt + T - 3.5); g.lineTo(x + T + 3.5, yt + T - 3.5); }
        if (ouvert(c, r - 1)) { g.moveTo(x - 3.5, yt + 3.5); g.lineTo(x + T + 3.5, yt + 3.5); }
      });
      g.stroke(); g.lineCap = "round";
      // Les arêtes : contour foncé, pli entre dessus et façade, liseré de lumière côté nord.
      g.strokeStyle = N; g.lineWidth = 2; g.beginPath();
      cases((c, r, x, y) => {
        const yt = y - HM, bas = !mur(c, r + 1), yb = bas ? y + T : y + T - HM;
        if (!mur(c - 1, r)) { g.moveTo(x, yt); g.lineTo(x, yb); }
        if (!mur(c + 1, r)) { g.moveTo(x + T, yt); g.lineTo(x + T, yb); }
        if (!mur(c, r - 1)) { g.moveTo(x, yt); g.lineTo(x + T, yt); }
        if (bas) { g.moveTo(x, y + T); g.lineTo(x + T, y + T); }
      });
      g.stroke();
      g.strokeStyle = "rgba(38,7,109,.4)"; g.lineWidth = 1.2; g.beginPath();
      cases((c, r, x, y) => { if (!mur(c, r + 1)) { g.moveTo(x + 1, y + T - HM); g.lineTo(x + T - 1, y + T - HM); } }); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.5; g.beginPath();
      cases((c, r, x, y) => { if (!mur(c, r - 1)) { g.moveTo(x + (mur(c - 1, r) ? 0 : 3), y - HM + 2.6); g.lineTo(x + T - (mur(c + 1, r) ? 0 : 3), y - HM + 2.6); } }); g.stroke();
      // Ce qui traîne sur le mobilier.
      meubles.forEach((f, i) => {
        if (!i) return;
        const cs = f.map(k => k % L_NC), rs = f.map(k => Math.floor(k / L_NC)), c0 = Math.min(...cs), c1 = Math.max(...cs), r0 = Math.min(...rs), r1 = Math.max(...rs);
        const x0 = X(c0), y0 = YH(r0) - HM, w = (c1 - c0 + 1) * T, h = (r1 - r0 + 1) * T, plein = f.length === (c1 - c0 + 1) * (r1 - r0 + 1), ge = genre[i];
        g.strokeStyle = N; g.lineWidth = 1.2;
        if (ge === 1 && plein) {                                           // l'isolateur : sa vitre, ses ronds de gants
          g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.roundRect(x0 + 5, y0 + 5, w - 10, h - 10, 5); g.fill(); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 11, y0 + h - 12); g.lineTo(x0 + 24, y0 + 11); g.moveTo(x0 + 20, y0 + h - 12); g.lineTo(x0 + 29, y0 + 17); g.stroke();
          g.fillStyle = N; for (let c = c0; c <= c1; c++) { g.beginPath(); g.arc(X(c) + 7, y0 + h + 3.6, 2.1, 0, 6.3); g.arc(X(c) + 17, y0 + h + 3.6, 2.1, 0, 6.3); g.fill(); }
        } else if (ge === 3 && plein) {                                    // l'armoire : deux portes, deux poignées, une boîte posée dessus
          g.beginPath(); g.moveTo(x0 + w / 2, y0 + 4); g.lineTo(x0 + w / 2, y0 + h - 3); g.stroke();
          g.fillStyle = O; g.beginPath(); g.roundRect(x0 + 6, y0 + 6, 13, 9, 2); g.fill(); g.stroke();
          g.fillStyle = N; g.beginPath(); g.arc(x0 + w / 2 - 4, y0 + h + 3.4, 1.5, 0, 6.3); g.arc(x0 + w / 2 + 4, y0 + h + 3.4, 1.5, 0, 6.3); g.fill();
        } else if (ge === 4) {                                             // le bac jaune : son couvercle et son orifice
          g.beginPath(); g.roundRect(x0 + 4, y0 + 4, w - 8, h - 8, 4); g.stroke();
          g.fillStyle = N; g.beginPath(); g.arc(x0 + w / 2, y0 + 12, 4, 0, 6.3); g.fill();
        } else f.forEach((k, n) => {                                       // paillasse ou chariot : flacons, poches, plateaux
          const x = X(k % L_NC) + T / 2, y = YH(Math.floor(k / L_NC)) + T / 2 - HM, q = (k + i) % 3;
          if (q === 0) { g.fillStyle = C; g.beginPath(); g.roundRect(x - 4, y - 4, 8, 10, 2); g.fill(); g.stroke(); g.fillStyle = [O, G, V][n % 3]; g.fillRect(x - 3, y - 7, 6, 3.5); g.strokeRect(x - 3, y - 7, 6, 3.5); }
          else if (q === 1) { g.fillStyle = B; g.beginPath(); g.roundRect(x - 6, y - 5, 12, 11, 3); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x - 3.5, y - 2.5, 7, 3); }
          else { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 7, y + 5); g.lineTo(x + 2, y - 6); g.moveTo(x - 1, y + 6); g.lineTo(x + 7, y - 4); g.stroke(); g.strokeStyle = N; g.lineWidth = 1.2; }
        });
      });
    }
    const toile = complet => { const c = document.createElement("canvas"); c.width = W * ECH; c.height = H * ECH; decor(c.getContext("2d"), complet); return c; };
    const fond = toile(true), murs = toile(false);
    // Repose le mobilier de la rangée du dessous par-dessus ce qui vient d'être dessiné : le relief cache le bas des personnages.
    const derriere = (x, rang) => { const sx = Math.max(0, Math.min(W - 44, x - 22)), sy = YH(rang + 1) - HM; if (sy + T <= H) ctx.drawImage(murs, sx * ECH, sy * ECH, 44 * ECH, T * ECH, sx, sy, 44, T); };

    // ----- Les effets : étincelles, anneaux, bulles, confettis. Purement visuels, ils ne touchent pas au cœur du jeu.
    const parts = [];
    let tv = 0, choc = -9, serie = 0, tRam = -9, tSerie = -9, annonce = "", tAnnonce = -9, fete = false;
    const jet = (x, y, n, coul, v, g, vie) => { if (reduit) return; for (let i = 0; i < n && parts.length < 170; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.65); parts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w, t: 0, vie: vie * (0.7 + Math.random() * 0.6), coul, g, r: 1.4 + Math.random() * 2, a }); } };
    const anneau = (x, y, coul, v, vie) => { if (!reduit) parts.push({ x, y, vx: v, vy: 0, t: 0, vie, coul, g: 1, r: 4, a: 0 }); };
    const confettis = n => { if (reduit) return; for (let i = 0; i < n && parts.length < 200; i++) parts.push({ x: 20 + Math.random() * 320, y: 30 - Math.random() * 60, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 90, t: 0, vie: 2.2 + Math.random(), coul: [Y, O, P, V, G, B][i % 6], g: 2, r: 3 + Math.random() * 2, a: Math.random() * 6 }); };
    const SERIES_DITES = { 10: "Belle série !", 20: "Cadence de production !", 35: "Série en or !", 50: "Libération express !" };
    // Compare l'état du jeu d'une image à l'autre pour déclencher les effets. La série compte les étiquettes
    // ramassées sans s'arrêter plus de 1,2 s : elle s'affiche, mais ne rapporte rien de plus.
    let av = null; const primes = [];                                     // les « +5 » qui s'envolent d'un germe éliminé
    function effets(dt) {
      tv += dt;
      const q = lPos(s.j), hx = cx(q[0]), hy = cy(q[1]);
      if (av) {
        if (s.etiq > av.etiq) {
          serie = tv - tRam < 1.2 ? serie + s.etiq - av.etiq : 1; tRam = tSerie = tv;
          jet(hx, hy, 3, Y, 60, 0, 0.4); if (serie % 5 === 0) anneau(hx, hy, serie >= 20 ? O : Y, 70, 0.35);
          if (SERIES_DITES[serie]) { annonce = SERIES_DITES[serie] + " ×" + serie; tAnnonce = tv; jet(hx, hy, 14, O, 120, 0, 0.6); vib("bravo"); }
          else if (s.lots > av.lots) vib("bravo"); else if (serie % 5 === 0) vib("tic");
        } else if (tv - tRam > 1.2) serie = 0;
        if (s.prises > av.prises) { vib("rate"); serie = 0; choc = tv; jet(av.hx, av.hy, 22, R, 170, 0, 0.7); jet(av.hx, av.hy, 10, G, 110, 0, 0.7); anneau(av.hx, av.hy, R, 150, 0.45); }
        if (s.sprays > av.sprays) { vib("ok"); anneau(hx, hy, G, 420, 0.7); anneau(hx, hy, "#fff", 300, 0.6); jet(hx, hy, 18, "#fff", 90, 3, 1.1); }
        if (s.lots > av.lots) confettis(60);
        s.germes.forEach((g, i) => { if (g.attente > 0 && av.g[i][2] <= 0 && s.prises === av.prises) { vib("coup"); jet(av.g[i][0], av.g[i][1], 12, "#fff", 80, 3, 0.8); jet(av.g[i][0], av.g[i][1], 10, G, 130, 0, 0.6); anneau(av.g[i][0], av.g[i][1], G, 90, 0.35); primes.push([av.g[i][0], av.g[i][1], tv]); } });
      }
      if (s.fige > 0 && !clos && Math.random() < 0.35) jet(12 + Math.random() * 336, YH(1) + Math.random() * 380, 1, "#fff", 12, 3, 1.6);
      if (clos && !fete) { fete = true; if (noteLaby(s) >= 6) confettis(70); }
      av = { etiq: s.etiq, prises: s.prises, sprays: s.sprays, lots: s.lots, hx, hy, g: s.germes.map(g => { const p = lPos(g); return [cx(p[0]), cy(p[1]), g.attente]; }) };
      for (const p of parts) { p.t += dt; if (p.g === 1) p.r += p.vx * dt; else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g === 0) { p.vx *= 0.94; p.vy = p.vy * 0.94 + 90 * dt; } else if (p.g === 3) p.vy = p.vy * 0.96 - 40 * dt; else p.a += dt * 7; } }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t >= parts[i].vie) parts.splice(i, 1);
    }
    function particules() {
      for (const p of parts) {
        const k = 1 - p.t / p.vie;
        ctx.globalAlpha = Math.min(1, k * 1.6);
        if (p.g === 1) { ctx.strokeStyle = p.coul; ctx.lineWidth = 1 + 4 * k; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.stroke(); }
        else if (p.g === 2) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.coul; ctx.fillRect(-p.r, -p.r * 0.5 * Math.cos(p.a * 1.7), p.r * 2, p.r * Math.cos(p.a * 1.7)); ctx.restore(); }
        else if (p.g === 3) { ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 1, 0, 6.3); ctx.fill(); ctx.stroke(); }
        else { ctx.fillStyle = p.coul; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.7), 0, 6.3); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }

    // ----- Les personnages.
    // Le jeton : le logo de la pharmacotechnie (img/logo-p.png, réduit à 88 px) sur une rondelle épaisse, qui roule en avançant.
    const logo = new Image(); let roule = 0, vieux = null;
    logo.src = "data:image/webp;base64,UklGRoILAABXRUJQVlA4IHYLAAAQMACdASpYAFgAPk0cjEQioaEZWw6oKATEtgBbQhDjl+E83Kv/1v8N8gsZLr+/Ufcr8Ff0g91XmAfrH0kfMB+236q+7L/pf1d91n03fIB/Rv8r1k3oHfsB6bXsf/uN+7XtZZpv/Ru0v+y+HPiV8pe4fLfiQfG/sH+E/Mv+0/tB8ed7PwH1AvU3+X3scAH1X/2v5mec7/D+hH1E/yv5M/QB/LP5//mvzF5nb7F6gH8l/qH/P/yf5S/HR/wf4v0Dfnv+C/7f+L/xHyFfy/+q/7b+7e1x7RvRu/aZy1/Aa+Nj0lsy7pgX2FPG6M5hkxnD8xHUHU3or/ha5lOl7axkvST+XdNiUfUopqUgegBrrXT+PjqCl4xjE+I/Ozj9Pwta/y1H9z7L3EC2DSdwb8fGsSlT9fKaPkehFsYNr6PZNb/N6ToG7nMlc9kUI6aSjG0EJ31He+WdTsAVGzFpU4k+24qCDqaQ/lvRg+uidQcjqtjYFPKvyaVuFi6qUKYvVeZMcQwdivb7E++l3AAA/v+Yge2mB9XPHRVjJkAlhjrC00HqlhP8D8N9hT1DmJ1HdkK/+XH8yz4n5NHufuo4otugDVd5ZKNU9ca/F7rsk42hvqrETLY+WxtK16FbfXQvV4gYtIkT+dyXUNdny37v6Vv4KyqpAOOkaVK7j/pKwITtglsvA2051Qu6yEUsPFsAFaw2XPV/5YOicRSlZcnn/tq8D6NwlN+/RE0GIkp+OiuBwKSwZ5HxoOBN6cU1ETNFXm3ONSGjl9ITJ/U+Rvr6BwJwp5cX4Bf2If5dXKAj/PEHN6Ofv56u8bjN3/4G/MQcs6bzP+jnBx5C2H+IR4nVzr9CZRQN1P56tkm753xRLMkMf/ThXvfRtnIb2aFzQljOHd19tcGqXi/s1mQ7GRuCB115Tl/02ctEa15lLbtVNdkz7wBx/coQTFuv4JhkSiasYhieSZuYqqQRD7WQnOfhy/zleAPPwYnF++pVxjvH60rCQcRUIqEajHdmTNa/ZhwH0mkMMq0cD8r5X8c4CHbKT5WXYMyNWM5wzcChTXVaXkH6VCJYxqSphqRNnswLf8QSF6/P1kkP/y8hc/+rIZNs7ZPPqBfrn9sG84+X/6254n3Kn3Vobktk3gDIqjjjN4qjKofxUF/jnjGXm/eOIHj0v+vnNreTapRXPUdAyLw8+IDD5lBmkuFA4PUaLUd0mrphT+i0SVTd49s2Oywbd/3kNutzODG5S5FrQjx/wO0YeTnRhVwdw1qc18/TpffqIhb8/p/fY9blCVPl/WVKB7XiV4nk2acGS/DiRLaS3zn9y5gkVv/AkWnWTaH4zYkfZmFcDbaphff8S5b9eZzGiH17lD+Fq+Iv7qct+zqn42i0h/2GGn+ODKn32aTWZvDob6Y8wcVdZXvcshzMICqYNqZlxTrZ/inoKmjBgZI6HUBkWtWuNzqDi6MOrMq8tCD9fAk1/P9uNz4nE21v9I1NGLizJL1sRkhDMqNvmpRkLIKjAyhAkio85DgTGKjLkkvFJ/eNmWv34JUd5N2eEGCHY7UBS5MszQuEB94OyTK7vblP5mIeDb+DvbMady7BS1dcwCdPsY5PoLA+BdQe3n8cF0LUXPcNqwaS3ofyz/3Dc0PeuC0PJLTdyNwvs5sQpJZe9ncSdiNQfw+rRAyviO6ooy0IPODEeI0WjiwqEFvl73v8CdYfbImVlBfZGmSZrmtHGKzf9+QA925gc0qZwaTnmYX1pnMUhc8V6zOQNnbQutRKB2TpRu0AIdBHp0ABWrJQexnES4/O2LSQ+phxYO3qjdA8nlMRTAfbBfcjxGBZ06mrgSIyHq8bn/6xnGCUEVBi4z2hRvOr8TGfLaujMvylPfD5eI1QLz9hLyiiq5fGfGcQ7pCmmqn61bptN4sWbMeG91sK2tD18HvWsfm3t9NWptt4n9LSkCVq84Hh5ZS0fQRHjpujt64pXw6QL/cGNDQPmPyWiLNa8FqKVJ2Ed3pcOzn/e5qQgtRUzbodyKu7etaXLfj7HNytByDR0zm8VEw3udkR5hYCP+9nJqeztoeGIijVl75sKEy4qmejC4gC+Br+bLMW9vkZROG3OItz7zSiUEgxmcAb187E6QLpX60p2EubEfKRgc8nsUnpPgmJAOMymWjge59NAqow+EKnqdxZHCvzqzgUPKc8LxDi8COdd1+0VmD7BdqH70GsZ/ooJ/gMo2n5vJlEcGTHW7T6JwzF386OnTKNjrtywzhsxNYOF3Z+YO07XbhBxU3bhbupB8o8Om0r+K6l0G6jp1chXgTaGpelpRfW8GzbbqxesBrMLVVXAux3yA5Cnr1efSZMPgWfPo7Z2tMg8d8inybyW/8VkQhBs+t/zi5n9WJcdN2sh1AZpuFE5ehQi0ZgcHZkRyh5kb5lKc7MzZC38odH8XxqeLr47FmgimxYnIgLv6ePfxr4AU8UBF5Bd5DcbrW4VeNcp9EuPNu5ypyiAzCOKFkgWd1VM//+vO0Xmh4PJ1nwTNmkDEFtpGdT2d9vz5e21ucoh2JQOJwP98UXNv8dwWxcvUAzmUGuiwVCxhOUto7rQMzoJBdNH+PMb+lTtrrdfC2qxcTej0gdsdjkulA0YF//4CaVn/m+9ISeRkTSFwbMBTxr8CLfzTv8knrqjhdugCJPG2nHQMDFPfyh7clyZhdctXEWwYR9C+10QVfOX0KBjiP8U2M2B9Y8X+pYdP3LHjkWS1ndoIgl4x7fMlFp9HqUC1XkjdkEXbzvQJXmREZnNClpFgxCOjZNc+AufRHNfWkf/pj8TTw7102Nfb1K9qi7LkmRUp++cPT9onmx0aYTuYHiJ8OzRRG9BjeHW5uF8dZViZcd1U/g0B7HHQslBnbZTqt95lqaKNuhYsDOr9bZdBpah7klTtHMa5fcA/yksAB0ZKRgHjo4HTSfSU7xde9reLDlIczCEbIFbrhLGqP4P2f2XtHhEo+1aqqztmBIduAx4KXZ6hqc4Z/j6gXcNj2nfrxwYVcUdfBfSs61TrzK2N61AVcpr71G9rNNf0OGe5lCqvSXEMtjZMoHc7TiI90PwRuFSXb2ZPdkY7Zo47NoclRnm2fZ3vooPzcaAcO/cnXHVmcrs6nNsa4JvnJxMNWedL4fY9VFFyVdtt71CM40RfFw/dpELoKF4Zjora8gnyIilW0hjN2oejMoatEvInHhqyxOW3+IRprAzNQ8pSTVjpUoeUZsb3i2irowWokTth/ckHoJ3dizppMs2BEjfzfHDrl7j4fgAeqOeA7Lx90CTKOux2x/18uZSfM7HBhZ6aWNWsP+zGxUt8XgF38Mx63QhyZiwApvOmO7C6zMK+jKMv5hRmLsK1IHZH7HoF5p2TlH/Og/Dn6Iv1ZRXfqOj0L7tsAjXS4ZQdYLLIaplYYNPn/MLRA6EE+zSNhX8B4W9tMVvBK92CLamseQ9P/hOVBcJQK21UZoA4ia8cXZn4c7EljcAuYtgGSIyoqadNbv+VGpJVTSeq2DsEVvlYtGyOR/jmQpUI6L83hrNspud+sUIFT+SrkrbBAo5/79AIArdiKQwiG6VJ/+D9+5K9AFrsO8PIXfc4k1VYJaNF1YAsN52xk/03/vZ/WTOBqU8VgJqlDrcGhfZAxndgsKrMaeur/IRMfYsXviW6zaAS1iEvmHy9BU29qSc78nQKESRgOALRqZHSzIg+YqHtQC4pC8CCRyKmgUuhFxV2SD0ru5zHL0djQuNL2NROZAJtCXW+IbieEKBswhsio5QD4ovB951/H0Q0nlNxssevFpNyqvQCm3uDczcv2E6jsZsyc5+SP3eNW4zL2ZG+JFq5YB+bonjyRT5vXefkWfWgq3lQOWXH3aIxJrexMUrT2gtmfARqoQJGpV9d1RaO06Sv7jHKdhQHMoywx/KZ0pwYLyAAAAAAA=";
    function jeton(x, y) {
      // Il roule sans glisser : l'angle suit le chemin parcouru (vers la droite ou le bas, dans le sens des aiguilles).
      if (vieux) { const d = (x - vieux[0]) + (y - vieux[1]); if (Math.abs(d) < T) roule += d / 14; }
      vieux = [x, y];
      const abri = s.abri > 0 && !clos;
      if (abri && !reduit && Math.floor(tv * 8) % 2) return;                // il clignote tant qu'il est à l'abri
      ctx.fillStyle = "rgba(38,7,109,.26)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 11.5, 13.5, 4.2, 0, 0, 6.3); ctx.fill();
      if (serie >= 10) { const gr = ctx.createRadialGradient(x, y, 8, x, y, 24); gr.addColorStop(0, serie >= 20 ? "rgba(236,119,57,.55)" : "rgba(236,213,103,.6)"); gr.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 24, 0, 6.3); ctx.fill(); }
      ctx.save(); ctx.translate(x, y - 2);
      if (abri) ctx.globalAlpha = 0.55;
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 4.5, 14, 0, 6.3); ctx.fill();          // la tranche
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.fill();
      if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.rotate(roule); ctx.drawImage(logo, -13.6, -13.6, 27.2, 27.2); ctx.restore(); }   // l'image a un fond blanc : on la découpe en rond
      else { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.3); ctx.fill(); }
      trait(ctx, 1.6); ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.stroke();   // pas de reflet : il masquerait les pétales
      ctx.restore();
    }
    // Les germes : le bacille piste, le staphylocoque tend des embuscades, la moisissure vagabonde. Tous regardent le jeton.
    const COUL = [G, R, V];
    function germe(g, x, y) {
      const dort = g.attente > 0, fige = s.fige > 0 && !dort, k = g.type, vif = !dort && !fige && !reduit && !clos;
      const saut = vif ? -Math.abs(Math.sin(tv * 9 + k * 2)) * 3 : 0, e = dort ? 0.6 : 1;
      const q = lPos(s.j), dx = cx(q[0]) - x, dy = cy(q[1]) - y, dh = Math.hypot(dx, dy) || 1, rx = dx / dh * 1.3, ry = dy / dh * 1.1;
      ctx.fillStyle = "rgba(38,7,109,.24)"; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 8.5, (9 + saut) * e, 3.2 * e, 0, 0, 6.3); ctx.fill();
      ctx.save(); ctx.translate(x + (fige && !reduit ? Math.sin(tv * 40) * 0.6 : 0), y + saut - 1); ctx.scale(e, e);
      if (dort) ctx.globalAlpha = 0.6;
      trait(ctx, 1.8); ctx.fillStyle = fige ? "#E6EAEE" : COUL[k];
      if (k === 0) {                                                        // le bacille : une gélule à flagelles
        const sens = g.d === 3 ? -1 : 1;
        ctx.lineWidth = 1.5; ctx.beginPath();
        for (let i = -1; i <= 1; i += 2) { ctx.moveTo(-8 * sens, i * 2.5); ctx.quadraticCurveTo(-12 * sens, i * 2.5 + (vif ? Math.sin(tv * 12 + i) * 3 : 0), -15.5 * sens, i * 3.5); }
        ctx.stroke(); ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(-10, -6.5, 20, 13, 6.5); ctx.fill(); ctx.stroke();
      } else if (k === 1) {                                                 // le staphylocoque : une grappe
        for (const [bx, by, br] of [[-6.5, 3, 4.5], [6.5, 3.5, 4.5], [-4.5, -5.5, 4], [4.5, -6, 4]]) { ctx.beginPath(); ctx.arc(bx, by + (vif ? Math.sin(tv * 9 + bx) * 0.8 : 0), br, 0, 6.3); ctx.fill(); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, 6.3); ctx.fill(); ctx.stroke();
      } else {                                                              // la moisissure : une houppette
        ctx.beginPath();
        for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr = (i % 2 ? 6.6 : 10.2) + (vif ? Math.sin(tv * 7 + i) * 0.8 : 0); if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(rr, 0); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (fige) {                                                           // figé : les yeux en croix, coiffé de mousse
        ctx.lineWidth = 1.4; ctx.beginPath();
        for (const ex of [-3.2, 3.2]) { ctx.moveTo(ex - 1.6, -2.4); ctx.lineTo(ex + 1.6, 0.8); ctx.moveTo(ex + 1.6, -2.4); ctx.lineTo(ex - 1.6, 0.8); }
        ctx.stroke(); ctx.fillStyle = "#fff"; ctx.lineWidth = 1.1;
        for (const [bx, by, br] of [[-4.5, -7, 3], [1, -9, 3.6], [5.5, -6.5, 2.6]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.3); ctx.fill(); ctx.stroke(); }
      } else {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-3.2, -1, 2.9, 0, 6.3); ctx.arc(3.2, -1, 2.9, 0, 6.3); ctx.fill();
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(-3.2 + rx, -1 + ry, 1.45, 0, 6.3); ctx.arc(3.2 + rx, -1 + ry, 1.45, 0, 6.3); ctx.fill();
        ctx.lineWidth = 1.4; ctx.beginPath();
        if (k === 0) { ctx.moveTo(-6.2, -5.2); ctx.lineTo(-1.4, -3.4); ctx.moveTo(6.2, -5.2); ctx.lineTo(1.4, -3.4); }   // sourcils froncés
        else if (k === 1) ctx.arc(0, 2.4, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);                                         // sourire en coin
        else { ctx.moveTo(-6.2, -2.2); ctx.lineTo(-0.4, -2.2); ctx.moveTo(0.4, -2.2); ctx.lineTo(6.2, -2.2); }          // paupières lourdes
        ctx.stroke();
      }
      ctx.restore();
    }
    function dessiner() {
      const sec = !reduit && tv - choc < 0.35 ? (0.35 - (tv - choc)) * 16 : 0;
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (sec) ctx.translate(Math.sin(tv * 90) * sec, Math.cos(tv * 70) * sec * 0.6);   // la contamination secoue la salle
      ctx.drawImage(fond, 0, 0, W, H);
      for (let r = 1; r < L_NR - 1; r++) for (let c = 1; c < L_NC - 1; c++) {
        const o = s.objets[c + r * L_NC], x = cx(c), y = cy(r);
        if (o === 1) {                                                     // une étiquette, posée un peu de travers
          ctx.save(); ctx.translate(x, y - 2.5); ctx.rotate(((c * 7 + r * 13) % 5 - 2) * 0.16);
          ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.fillRect(-3.2, -1.6, 8.6, 5.8);
          trait(ctx, 1); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-4, -2.8, 8, 5.6, 1.2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = [Y, O, P][(c + r * 2) % 3]; ctx.fillRect(-3.3, -2.1, 2.4, 4.2);
          ctx.restore();
        } else if (o === 2) {                                              // le flacon de désinfectant, dans son halo
          const k = reduit ? 0 : Math.sin(tv * 5), gr = ctx.createRadialGradient(x, y, 3, x, y, 15 + k * 2);
          gr.addColorStop(0, "rgba(62,155,118,.55)"); gr.addColorStop(1, "rgba(62,155,118,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 17, 0, 6.3); ctx.fill();
          ctx.fillStyle = "rgba(38,7,109,.25)"; ctx.beginPath(); ctx.ellipse(x + 1, y + 9, 6, 2.2, 0, 0, 6.3); ctx.fill();
          ctx.save(); ctx.translate(x, y - 1.5 - k * 1.5); trait(ctx, 1.8);
          ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-5.5, -2, 11, 11, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-2.5, -8, 5, 6, 1); ctx.roundRect(-7.5, -8, 6, 3, 1); ctx.fill();
          ctx.fillStyle = C; ctx.fillRect(-3, 2, 6, 3.5);
          ctx.restore();
        }
      }
      // Les personnages, du fond vers l'avant ; après chacun, le mobilier placé devant lui est reposé.
      const q = lPos(s.j), acteurs = s.germes.map(g => { const p = lPos(g); return [p[1], g, cx(p[0]), cy(p[1])]; });
      acteurs.push([q[1] + 0.01, null, cx(q[0]), cy(q[1])]);
      acteurs.sort((a, b) => a[0] - b[0]);
      for (const a of acteurs) { if (a[1]) germe(a[1], a[2], a[3]); else jeton(a[2], a[3]); derriere(a[2], Math.floor(a[0] + 0.5)); }
      if (s.fige > 0 && !clos && (s.fige > 1 || reduit || Math.floor(tv * 8) % 2)) { ctx.fillStyle = "rgba(62,155,118,.16)"; ctx.fillRect(0, YH(0), W, L_NR * T); }   // la brume du bionettoyage
      particules();
      for (let i = primes.length - 1; i >= 0; i--) {
        const [px, py, t0] = primes[i], k = (tv - t0) / 0.9;
        if (k >= 1) { primes.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.lineWidth = 3; ctx.strokeStyle = N; ctx.lineJoin = "round";
        ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const y = Math.max(YH(0) + 12, py - 10 - (reduit ? 12 : k * 22)); ctx.strokeText("+" + RL.prime, px, y); texte(ctx, "+" + RL.prime, px, y, 15, Y);
        ctx.globalAlpha = 1;
      }
      if (serie >= 5 && !clos) {                                           // la série en cours, au-dessus du jeton
        const x = Math.max(22, Math.min(W - 22, cx(q[0]))), y = Math.max(YH(0) + 16, cy(q[1]) - 25), k = reduit ? 1 : 1 + Math.max(0, 0.18 - (tv - tSerie)) * 2.2;
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
        ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(-17, -8.5, 34, 17, 8.5); ctx.fill();
        texte(ctx, "×" + serie, 0, 0.5, 12, serie >= 20 ? O : Y);
        ctx.restore();
      }
      ctx.restore();
      const rouge = tv - choc < 0.35 ? (reduit ? 0.14 : (0.35 - (tv - choc)) * 1.1) : 0;
      if (rouge) { ctx.fillStyle = "rgba(216,64,43," + rouge.toFixed(3) + ")"; ctx.fillRect(0, YH(0), W, L_NR * T); }
      // L'écran de supervision, sur la paillasse du bas : le rappel des commandes, remplacé un instant par les annonces
      // (rien ne masque les couloirs).
      const dit = !clos && s.t - s.msgT < 1.3 ? s.msg : !clos && tv - tAnnonce < 1.4 ? annonce : "";
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(100, 438, 160, 28, 8); ctx.fill();
      ctx.strokeStyle = dit ? Y : V; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(102.5, 440.5, 155, 23, 6); ctx.stroke();
      texte(ctx, dit || (tactile ? "Glissez pour tourner" : "Flèches ou Z Q S D"), 180, 453, dit.length > 20 ? 10.5 : 12.5, dit ? Y : V);
      const n = noteLaby(s);
      bandeau(ctx, s.compte + (s.compte > 1 ? " étiquettes · " : " étiquette · ") + n + "/10", duree - s.t, duree);
      if (clos && !rendu) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 220, 40, Y); texte(ctx, s.compte + (s.compte > 1 ? " étiquettes" : " étiquette") + " au compteur", 180, 262, 16, C); }
    }
    let rendu = false;   // au moment de rendre la main, le panneau de fin s'efface : le tableau final commun se pose sur la salle seule
    const arret = boucle(dt => {
      if (!clos) {
        pasLaby(s, dt, duree);
        if (s.fini) {
          clos = true; ancre = null;
          const n = noteLaby(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.etiq, "étiquette ramassée", "étiquettes ramassées") + ", " + pl(s.prises, "contamination", "contaminations") + (s.prises ? " (−" + (s.etiq + s.elimines * RL.prime - s.compte) + ")" : "") + (s.elimines ? ", " + pl(s.elimines, "germe éliminé", "germes éliminés") + " (+" + s.elimines * RL.prime + ")" : "") + " : " + s.compte + " au compteur, soit " + n + " sur 10 (1 point de note par tranche de " + RL.palier + " étiquettes).";
          minuterie = setTimeout(() => { rendu = true; dessiner(); arret(); liberer(); retirer(); opt.onFin(n, bilan, Math.max(0, s.compte), [[s.etiq, s.etiq > 1 ? "étiquettes" : "étiquette"], [s.prises, "fois contaminé"], [s.elimines, s.elimines > 1 ? "germes éliminés" : "germe éliminé"], [s.compte, "au compteur"]]); }, 1300);
        }
      }
      effets(dt);
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }

  const api = { bowling, tir, flipper, tennis, labyrinthe, _logo: ICI + "img/logo-p-verre.png", _coeur: { REGL, creerLancer, pasLancer, tombees, PLACES, DEPART, xSeringue, traceLancer, SERIES, noteBowling, brutBowling, cumulBowling, marquesBowling, allureSeringue, BRUT_MAX_BOWLING, creerTir, pasTir, noteTir, TOTAL, TIR_PALIER, TIR_MAX, pointsTir, REGL_FLIPPER: RF, creerFlipper, pasFlipper, noteFlipper, secouerFlipper, F_PIVOTS, boutBatteur, REGL_LABY: RL, creerLaby, pasLaby, noteLaby, L_PLAN, L_DIRS, L_GERMES, L_DEPART, lOuvert, lDistances, REGL_TENNIS: RT, creerTennis, pasTennis, noteTennis, viseTennis, T_YJ } };

  /* ===== Nouveaux jeux : chacun vit en entier sous son repère (cœur, dessin, inscription), sans toucher au reste du fichier.
     Inscription : api.<nom> = <fonction> ; Object.assign(api._coeur, { … }) pour ce que les outils doivent voir. ===== */

  /* ----- Repère [basket] : le basket ----- */
  // Le basket du pilulier : on lance des comprimés, d'un geste glissé-lâché, dans un pilulier qui va et vient sur ses étagères.
  // Jusqu'à RBK.vol comprimés peuvent voler en même temps : inutile d'attendre la chute du premier pour lancer le suivant.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-basket.js) : ils fixent la difficulté.
    const RBK = { g: 900, x0: 180, y0: 432, r: 11, demi: 42, dmin: 27, dd: 1.2, haut: 34, ep: 3, v0: 70, dv: 6, vmax: 130, xmin: 62, xmax: 298, rebond: 0.5, pause: 0.3, vol: 3, lot: 0.8, combo: 3, k: 5.5, vmin: 380, vlim: 960, vxlim: 460, seuils: [4, 8, 13, 19, 25, 32, 43, 60, 102, 138], tops: [184, 156, 206], etage: 4, monte: 70, vie: 4 };
    const BK_PAS = 1 / 240;
    const vitesseBasket = s => Math.min(RBK.vmax, RBK.v0 + RBK.dv * s.paniers);                      // le pilulier accélère à chaque panier
    const demiBasket = s => Math.max(RBK.dmin, RBK.demi - RBK.dd * s.paniers);                       // et rétrécit
    const etageBasket = s => Math.floor(s.paniers / RBK.etage) % RBK.tops.length;                   // et change d'étagère tous les RBK.etage paniers
    // Le lot : RBK.lot comprimés par seconde de partie (48 pour 60 s), pas un de plus. Mitrailler sans viser vide le lot pour rien.
    const lotBasket = duree => Math.round(RBK.lot * duree);
    const creerBasket = () => ({ t: 0, acc: 0, px: 180, dir: 1, pvx: 0, pvy: 0, top: RBK.tops[0], balles: [], attente: 0.4, perdus: [], points: 0, paniers: 0, directs: 0, lances: 0, serie: 0, record: 0, ev: null, evT: -9, choc: -9, fini: false });
    // Un lancer : vitesse en px/s, vy négatif = vers le haut. Refusé s'il y a déjà RBK.vol comprimés en vol, pendant la courte
    // recharge du godet (RBK.pause), une fois le lot épuisé ou le temps écoulé.
    const lancerBasket = (s, vx, vy, duree) => {
      if (s.balles.length >= RBK.vol || s.attente > 0 || s.fini || s.t >= duree || s.lances >= lotBasket(duree)) return false;
      vy = borne(vy, -RBK.vlim, -RBK.vmin); vx = borne(vx, -RBK.vxlim, RBK.vxlim);
      const v = Math.hypot(vx, vy), f = v > RBK.vlim ? RBK.vlim / v : 1;
      s.balles.push({ x: RBK.x0, y: RBK.y0, vx: vx * f, vy: vy * f, tour: 0, touche: false, age: 0, ok: false }); s.lances++; s.attente = RBK.pause;
      return true;
    };
    // Pour une vitesse verticale donnée, la vitesse horizontale qui amène le comprimé là où sera le pilulier à sa descente.
    const viseBasket = (s, vy) => {
      const q = vy * vy - 2 * RBK.g * (RBK.y0 - s.top - 2);
      if (q <= 0) return null;
      const T = (-vy + Math.sqrt(q)) / RBK.g, L = RBK.xmax - RBK.xmin, p = s.px - RBK.xmin;
      const u = ((s.dir > 0 ? p : 2 * L - p) + vitesseBasket(s) * T) % (2 * L), x = RBK.xmin + (u > L ? 2 * L - u : u);
      return { vx: (x - RBK.x0) / T, T, x };
    };
    const unPasBasket = (s, duree) => {
      const dt = BK_PAS, D = demiBasket(s) + RBK.ep;
      s.t += dt;
      s.pvx = s.dir * vitesseBasket(s); s.px += s.pvx * dt;
      if (s.px > RBK.xmax) { s.px = 2 * RBK.xmax - s.px; s.dir = -1; } else if (s.px < RBK.xmin) { s.px = 2 * RBK.xmin - s.px; s.dir = 1; }
      const dy = borne(RBK.tops[etageBasket(s)] - s.top, -RBK.monte * dt, RBK.monte * dt); s.top += dy; s.pvy = dy / dt;
      if (s.attente > 0) s.attente -= dt;
      for (const q of s.perdus) { q.vy += RBK.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.tour += dt * q.vx / 40; }
      if (s.perdus.length && s.perdus[0].y > H + 30) s.perdus.shift();
      const bas = s.top + RBK.haut;
      for (const b of s.balles.slice()) {
        b.age += dt; b.vy += RBK.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * b.vx / 40;
        // Les parois du pilulier (deux côtés et le fond) : des traits épais, plus épais que le plus grand pas du comprimé.
        for (const [x1, y1, x2, y2] of [[s.px - D, s.top, s.px - D, bas], [s.px + D, s.top, s.px + D, bas], [s.px - D, bas, s.px + D, bas]]) {
          const ux = x2 - x1, uy = y2 - y1, k = borne(((b.x - x1) * ux + (b.y - y1) * uy) / (ux * ux + uy * uy), 0, 1);
          const cx = x1 + ux * k, cy = y1 + uy * k, d = Math.hypot(b.x - cx, b.y - cy);
          if (d >= RBK.r + RBK.ep || d === 0) continue;
          const nx = (b.x - cx) / d, ny = (b.y - cy) / d, vn = (b.vx - s.pvx) * nx + (b.vy - s.pvy) * ny;
          b.x = cx + nx * (RBK.r + RBK.ep); b.y = cy + ny * (RBK.r + RBK.ep);
          if (vn < 0) { b.vx -= (1 + RBK.rebond) * vn * nx; b.vy -= (1 + RBK.rebond) * vn * ny; b.touche = true; s.choc = s.t; }
        }
        if (Math.abs(b.x - s.px) < D - RBK.ep && b.y > s.top + 9 && b.y < bas) {
          // Dans le pilulier : 3 points sans avoir touché le bord, 2 sinon. Combo : chaque panier enchaîné sans en manquer un
          // rapporte 1 point de plus que le précédent, jusqu'à RBK.combo points de bonus. Un comprimé perdu remet le combo à zéro.
          s.record = Math.max(s.record, ++s.serie);
          const direct = !b.touche, bonus = Math.min(RBK.combo, s.serie - 1), pts = (direct ? 3 : 2) + bonus;
          s.paniers++; s.points += pts; if (direct) s.directs++;
          b.ok = true; s.ev = { pts, direct, combo: s.serie, x: s.px, y: s.top }; s.evT = s.t; s.balles.splice(s.balles.indexOf(b), 1);
        } else if ((b.vy > 0 && b.y > bas + 30) || b.x < -20 || b.x > W + 20 || b.age > RBK.vie) {
          // Plus aucune chance : le comprimé finit sa chute pour le décor, et le suivant arrive.
          s.perdus.push(b); s.serie = 0; if (!s.ev || !s.ev.pts || s.t - s.evT > 0.6) { s.ev = { pts: 0, x: b.x, y: b.y }; s.evT = s.t; } s.balles.splice(s.balles.indexOf(b), 1);
        }
      }
      // Fin : le temps est écoulé ou le lot épuisé, et les derniers comprimés lancés ont fini leur course.
      if ((s.t >= duree || s.lances >= lotBasket(duree)) && !s.balles.length) s.fini = true;
    };
    // Pas fixe, comme le flipper : la physique avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasBasket = (s, dt, duree) => { s.acc += dt; while (s.acc >= BK_PAS && !s.fini) { s.acc -= BK_PAS; unPasBasket(s, duree); } };
    // La note : le nombre de paliers atteints. Le barème est progressif : les premiers points de note viennent vite, les derniers se méritent.
    const noteBasket = s => RBK.seuils.filter(p => s.points >= p).length;

    /* --- Dessin et commandes (navigateur seulement) --- */
    const basket = (el, opt) => {
      const duree = opt.duree || 60, { cv, ctx, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le basket du pilulier. Glissez vers le haut puis lâchez pour lancer un comprimé dans le pilulier qui se déplace, jusqu'à trois comprimés en vol à la fois. Au clavier : flèches gauche et droite pour l'angle, haut et bas pour la force, Espace pour lancer.");
      const s = creerBasket(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      let clos = false, minuterie = 0, depart = null, vise = null, clavier = false, angle = 0, force = 780, vus = 0;
      const logo = new Image(); logo.src = opt.logo || ICI + "img/logo-pharmacotechnie.webp";      // le comprimé porte le logo de l'unité
      const petales = [], COULEURS = [N, Y, O, P, Y, O];                                          // la gerbe qui sort du pilulier à chaque panier, aux couleurs du logo
      const touches = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false };
      const posDe = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.width * W]; };
      // Le geste : un glissé vers le pilulier. Sa direction donne l'angle, sa longueur la force.
      const mesurer = e => {
        const [x, y] = posDe(e), dx = x - depart[0], dy = y - depart[1], l = Math.hypot(dx, dy);
        if (l < 25 || dy * RBK.k > -RBK.vmin) { vise = null; return; }
        const f = Math.min(1, RBK.vlim / (l * RBK.k));
        vise = { vx: borne(dx * RBK.k * f, -RBK.vxlim, RBK.vxlim), vy: dy * RBK.k * f };
      };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } clavier = false; depart = posDe(e); vise = null; };
      const glisse = e => { if (depart) { e.preventDefault(); mesurer(e); } };
      const lacher = e => { if (!depart) return; mesurer(e); if (vise && !clos) lancerBasket(s, vise.vx, vise.vy, duree); depart = vise = null; };
      const annule = () => { depart = vise = null; };
      const viseClavier = () => { const a = angle * Math.PI / 180; vise = { vx: Math.sin(a) * force, vy: -Math.cos(a) * force }; };
      const touche = (e, v) => {
        const tir = e.key === " " || e.key === "Spacebar" || e.key === "Enter";
        if (!(e.key in touches) && !tir) return;
        if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""))) return;
        if (v) e.preventDefault();
        if (tir) { if (v && !e.repeat && !clos) { clavier = true; depart = null; viseClavier(); lancerBasket(s, vise.vx, vise.vy, duree); } return; }
        touches[e.key] = v; if (v) { clavier = true; depart = null; viseClavier(); }
      };
      const enfonce = e => touche(e, true), leve = e => touche(e, false), lache = () => { for (const k in touches) touches[k] = false; }, menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", lacher); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", menu);
      window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", lacher); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", menu);
        window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
      };
      /* --- Le rendu : tout est dessiné en relief, éclairé d'en haut à gauche. Le cœur du jeu n'en sait rien. --- */
      const lin = (c, x0, y0, x1, y1, ...p) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) g.addColorStop(p[i], p[i + 1]); return g; };
      const rad = (c, x0, y0, r0, x1, y1, r1, ...p) => { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); for (let i = 0; i < p.length; i += 2) g.addColorStop(p[i], p[i + 1]); return g; };
      // Une ombre portée douce : une ellipse qui s'efface vers le bord (un seul dégradé, réutilisé sous transformation).
      const ombreSur = c => { const g = rad(c, 0, 0, 0, 0, 0, 1, 0, "rgba(24,6,70,1)", 0.55, "rgba(24,6,70,.55)", 1, "rgba(24,6,70,0)"); return (x, y, rx, ry, a) => { if (a <= 0.01) return; c.save(); c.translate(x, y); c.scale(rx, ry); c.globalAlpha *= a; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore(); }; };
      const ombre = ombreSur(ctx), RC = RBK.r;
      const gFace = rad(ctx, -RC * 0.35, -RC * 0.4, RC * 0.1, 0, 0, RC * 1.05, 0, "#FFFFFF", 0.55, "#FBF4E2", 1, "#DCCFAE");                          // la face du comprimé
      const gVolume = rad(ctx, -RC * 0.4, -RC * 0.45, RC * 0.05, 0, 0, RC * 1.02, 0, "rgba(255,255,255,.6)", 0.3, "rgba(255,255,255,0)", 0.72, "rgba(70,40,110,0)", 1, "rgba(50,20,100,.42)");
      const gHalo = rad(ctx, 0, 0, 0, 0, 0, 1, 0, "rgba(255,244,170,.95)", 0.4, "rgba(236,213,103,.5)", 1, "rgba(236,213,103,0)");
      const gFeu = rad(ctx, 0, 0, 0, 0, 0, 1, 0, "rgba(255,214,150,.95)", 0.4, "rgba(236,119,57,.5)", 1, "rgba(236,119,57,0)");
      // La profondeur du lancer : le comprimé part du premier plan (plus gros) et rejoint le plan du mur, où vit le pilulier.
      const echelle = y => 1 + 0.3 * borne((y - 250) / 182, 0, 1);
      // Un comprimé : une pastille épaisse, bombée, au logo de la pharmacotechnie (sécable tant que l'image manque).
      const comprime = (x, y, tour, alpha, k) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha = alpha;
        ctx.fillStyle = "#BFAF8A"; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 2.4, RC, 0, 6.3); ctx.fill(); ctx.stroke();   // la tranche
        ctx.fillStyle = gFace; ctx.beginPath(); ctx.arc(0, 0, RC, 0, 6.3); ctx.fill();
        ctx.rotate(tour);
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -RC + 2, -RC + 2, RC * 2 - 4, RC * 2 - 4);
        else { ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-RC + 3.5, 0); ctx.lineTo(RC - 3.5, 0); ctx.stroke(); }
        ctx.rotate(-tour);
        ctx.fillStyle = gVolume; ctx.beginPath(); ctx.arc(0, 0, RC, 0, 6.3); ctx.fill();                                                               // le bombé et son reflet
        ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, RC, 0, 6.3); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 0, RC - 2.6, 3.5, 4.5); ctx.stroke();
        ctx.restore();
      };
      // Ses ombres : au sol tant qu'il est près du lanceur, sur le mur quand il monte vers les étagères.
      const ombresComprime = (q, a) => {
        const h = borne((RBK.y0 - q.y) / 250, 0, 1);
        ombre(q.x + 3, 456 - h * 44, 13 - h * 6, 4.2 - h * 2, a * 0.5 * (1 - h) * (1 - h));
        if (q.y < SOL - 8) ombre(q.x + 7 + h * 3, q.y + 9 + h * 3, RC + 2, RC + 2, a * 0.2 * h);
      };
      // La gerbe : des pétales en goutte, comme ceux du logo, qui jaillissent de l'ouverture du pilulier puis retombent.
      // Un panier direct ou un combo y ajoute des étincelles.
      const gerbe = (x, y, n, etincelles) => {
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = 170 + Math.random() * 330;
          petales.push({ x: x + (Math.random() - 0.5) * 30, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, vie: 0.9 + Math.random() * 0.7, l: 13 + Math.random() * 15, c: COULEURS[i % COULEURS.length] });
        }
        for (let i = 0; i < etincelles; i++) {
          const a = Math.random() * 6.283, v = 60 + Math.random() * 190;
          petales.push({ x, y: y + 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, vie: 0.45 + Math.random() * 0.5, l: 3 + Math.random() * 4, etoile: true, c: i % 3 ? "#FFF6C2" : "#FFFFFF" });
        }
        if (petales.length > 220) petales.splice(0, petales.length - 180);
      };
      const animer = dt => {
        if (s.paniers > vus && s.ev && s.ev.pts && !calme) {
          const b = Math.min(RBK.combo, s.ev.combo - 1);
          gerbe(s.px, s.top + 4, (s.ev.direct ? 40 : 28) + 10 * b, (s.ev.direct ? 10 : 0) + 8 * b);
        }
        vus = s.paniers;
        for (const q of petales) { q.t += dt; q.vy += (q.etoile ? 160 : 520) * dt; q.vx *= 1 - 1.2 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
        for (let i = petales.length - 1; i >= 0; i--) if (petales[i].t > petales[i].vie) petales.splice(i, 1);
      };
      const dessinerGerbe = () => {
        for (const q of petales) {
          ctx.save(); ctx.translate(q.x, q.y); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3);
          if (q.etoile) {
            ctx.rotate(q.t * 7); ctx.fillStyle = q.c; ctx.beginPath();
            for (let i = 0; i < 8; i++) { const r = i % 2 ? q.l * 0.3 : q.l, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
            ctx.fill();
          } else {
            const a = Math.atan2(q.vy, q.vx);
            goutte(ctx, a, -q.l * 0.6, q.l * 0.4, q.l * 0.5, q.c);
            ctx.globalAlpha *= 0.38; ctx.translate(-1.2, -1.6); goutte(ctx, a, -q.l * 0.3, q.l * 0.28, q.l * 0.22, "#FFFFFF");                      // le reflet du pétale
          }
          ctx.restore();
        }
      };
      // Un flacon de tribune, en verre : corps arrondi, liquide, bouchon, reflet.
      const flaconVerre = (g, om, x, y, coul) => {
        om(x + 2, y + 12, 11, 3, 0.35);
        g.save(); g.translate(x, y);
        g.fillStyle = lin(g, -8, 0, 8, 0, 0, "#FFFFFF", 0.6, "#EFEAF8", 1, "#C9C0E4"); g.beginPath(); g.roundRect(-8, -9, 16, 20, 4); g.fill();
        g.fillStyle = coul; g.beginPath(); g.roundRect(-8, 0, 16, 11, [0, 0, 4, 4]); g.fill();
        g.fillStyle = lin(g, -8, 0, 8, 0, 0, "rgba(255,255,255,.35)", 0.5, "rgba(255,255,255,0)", 1, "rgba(38,7,109,.3)"); g.beginPath(); g.roundRect(-8, -9, 16, 20, 4); g.fill();
        g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-8, -9, 16, 20, 4); g.stroke();
        g.fillStyle = lin(g, -6, 0, 6, 0, 0, "#5A3BB4", 1, N); g.beginPath(); g.roundRect(-6, -14, 12, 6, 2); g.fill();
        g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.roundRect(-5.5, -6, 2, 13, 1); g.fill();
        g.restore();
      };
      // Le décor, dessiné une fois puis gardé en mémoire : un gymnase vu des tribunes du préparatoire. Mur éclairé, panneau de verre
      // à la croix verte, flacons spectateurs sur leurs gradins, parquet verni et raquette, et les trois étagères du pilulier.
      const SOL = 398, MOMENTS = ["MATIN", "MIDI", "SOIR"];
      const TEINTES = [{ c: Y, clair: "#FAF0B4", fonce: "#BFA63A" }, { c: B, clair: "#CFE9F8", fonce: "#5B9BC2" }, { c: P, clair: "#F6DDF0", fonce: "#BD7FAE" }];
      const yEtagere = i => RBK.tops[i] + RBK.haut + RBK.ep + 2;
      function decor(g) {
        const om = ombreSur(g);
        g.fillStyle = lin(g, 0, 39, 0, SOL, 0, "#CFC8EA", 0.3, "#EFECF9", 0.75, "#E6E1F5", 1, "#D9D2F0"); g.fillRect(0, 0, W, SOL);                  // le mur
        g.fillStyle = rad(g, 180, 120, 10, 180, 120, 230, 0, "rgba(255,255,255,.75)", 1, "rgba(255,255,255,0)"); g.fillRect(0, 0, W, SOL);            // le projecteur
        g.strokeStyle = "rgba(38,7,109,.035)"; g.lineWidth = 1; g.beginPath(); for (let x = 30; x < W; x += 60) { g.moveTo(x, 39); g.lineTo(x, 298); } g.stroke();
        g.fillStyle = lin(g, 0, 300, 0, SOL, 0, "#C9BEEF", 1, "#AFA3E0"); g.fillRect(0, 300, W, SOL - 300);                                          // le soubassement
        g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(0, 298, W, 2); g.fillStyle = "rgba(38,7,109,.22)"; g.fillRect(0, 300, W, 2);
        // Le panneau : une plaque de verre épaisse, tenue par une potence, qui porte son ombre sur le mur.
        g.fillStyle = lin(g, 172, 0, 188, 0, 0, "#8C84B5", 0.4, "#D6D1EA", 1, "#6F6699"); g.fillRect(174, 39, 12, 30);
        g.save(); g.shadowColor = "rgba(24,6,70,.3)"; g.shadowBlur = 16; g.shadowOffsetX = 8; g.shadowOffsetY = 12;
        g.fillStyle = "#8E86B8"; g.beginPath(); g.roundRect(100, 68, 168, 104, 8); g.fill(); g.restore();                                             // la tranche
        g.fillStyle = lin(g, 96, 64, 264, 168, 0, "#FFFFFF", 0.5, "#F1F5FB", 1, "#DDE6F2"); g.beginPath(); g.roundRect(96, 64, 168, 104, 8); g.fill();
        g.fillStyle = lin(g, 0, 88, 0, 146, 0, "rgba(62,155,118,.5)", 1, "rgba(40,120,90,.6)"); g.fillRect(169, 88, 22, 58); g.fillRect(151, 106, 58, 22);
        g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(171, 90, 5, 54); g.fillRect(153, 108, 54, 4);
        g.save(); g.beginPath(); g.roundRect(96, 64, 168, 104, 8); g.clip();
        g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.moveTo(112, 64); g.lineTo(150, 64); g.lineTo(96, 150); g.lineTo(96, 112); g.fill();    // le reflet du verre
        g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.moveTo(214, 64); g.lineTo(228, 64); g.lineTo(162, 168); g.lineTo(148, 168); g.fill(); g.restore();
        g.strokeStyle = "rgba(38,7,109,.6)"; g.lineWidth = 2.5; g.beginPath(); g.roundRect(96, 64, 168, 104, 8); g.stroke();
        // Les trois étagères : un dessus clair, une façade, deux équerres, et leur ombre sur le mur.
        RBK.tops.forEach((t, i) => {
          const y = yEtagere(i);
          g.fillStyle = lin(g, 0, y + 6, 0, y + 22, 0, "rgba(24,6,70,.2)", 1, "rgba(24,6,70,0)"); g.fillRect(22, y + 6, W - 36, 16);
          for (const x of [58, W - 58]) { g.fillStyle = "#6B5AB0"; g.beginPath(); g.moveTo(x - 3, y + 5); g.lineTo(x + 3, y + 5); g.lineTo(x + 3, y + 17); g.closePath(); g.fill(); }
          g.fillStyle = lin(g, 0, y - 5, 0, y, 0, "#FFFFFF", 1, "#E9E4F8"); g.beginPath(); g.moveTo(25, y - 5); g.lineTo(W - 25, y - 5); g.lineTo(W - 18, y); g.lineTo(18, y); g.fill();
          g.fillStyle = lin(g, 0, y, 0, y + 6, 0, "#9C8DDC", 1, "#6F5EBB"); g.fillRect(18, y, W - 36, 6);
          g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(18, y, W - 36, 1);
        });
        // Les gradins et leurs flacons, de part et d'autre.
        for (let r = 0; r < 2; r++) {
          const y = 344 + r * 30, l = 92 - r * 18;
          for (const x of [0, W - l]) {
            g.fillStyle = lin(g, 0, y + 12, 0, y + 16, 0, "#F3F0FC", 1, "#D8D0F2"); g.fillRect(x, y + 12, l, 4);
            g.fillStyle = lin(g, 0, y + 16, 0, y + 30, 0, "#8D7FD0", 1, "#6C5CB6"); g.fillRect(x, y + 16, l, 14);
          }
          for (let i = 0; i < 3 - r; i++) { flaconVerre(g, om, 16 + i * 26 + r * 6, y, [O, Y, P, V, B][(i + r * 2) % 5]); flaconVerre(g, om, W - 16 - i * 26 - r * 6, y, [B, P, O, Y, V][(i + r) % 5]); }
        }
        // Le parquet verni, en perspective : lames, reflet du projecteur, raquette, plinthe.
        g.fillStyle = lin(g, 0, SOL, 0, H, 0, "#F3CB8C", 0.45, "#E7B269", 1, "#D0914A"); g.fillRect(0, SOL, W, H - SOL);
        for (let i = -12; i < 12; i++) if (i & 1) { g.fillStyle = "rgba(120,62,10,.07)"; g.beginPath(); g.moveTo(180 + i * 22, SOL); g.lineTo(180 + (i + 1) * 22, SOL); g.lineTo(180 + (i + 1) * 64, H); g.lineTo(180 + i * 64, H); g.fill(); }
        g.strokeStyle = "rgba(96,48,8,.22)"; g.lineWidth = 1; g.beginPath();
        for (let i = -12; i <= 12; i++) { g.moveTo(180 + i * 22, SOL); g.lineTo(180 + i * 64, H); }
        for (const y of [408, 422, 442, 468]) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke();
        g.save(); g.translate(180, SOL); g.scale(1, 0.34); g.fillStyle = rad(g, 0, 0, 0, 0, 0, 190, 0, "rgba(255,255,255,.5)", 1, "rgba(255,255,255,0)"); g.fillRect(-190, 0, 380, 240); g.restore();
        g.strokeStyle = "rgba(255,252,244,.95)"; g.lineJoin = "round"; g.lineCap = "round";
        g.lineWidth = 3.4; g.beginPath(); g.moveTo(132, SOL); g.lineTo(84, H); g.moveTo(228, SOL); g.lineTo(276, H); g.stroke();
        g.lineWidth = 3; g.beginPath(); g.ellipse(180, 458, 82, 20, 0, 0, 6.3); g.stroke();
        g.fillStyle = lin(g, 0, SOL - 5, 0, SOL + 1, 0, "#4A2AA0", 1, N); g.fillRect(0, SOL - 5, W, 6); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, SOL - 5, W, 1);
        g.fillStyle = lin(g, 0, SOL + 1, 0, SOL + 12, 0, "rgba(24,6,70,.28)", 1, "rgba(24,6,70,0)"); g.fillRect(0, SOL + 1, W, 11);
        g.fillStyle = rad(g, 180, 250, 170, 180, 250, 330, 0, "rgba(24,6,70,0)", 1, "rgba(24,6,70,.2)"); g.fillRect(0, 0, W, H);                       // les coins s'assombrissent
      }
      let fond = null;
      // Le pilulier, en volume. Fond : la paroi arrière et ses cases, vues par l'ouverture. Façade : le plastique teinté, ses reflets, son étiquette.
      const pilulierFond = (D, e) => {
        const T = TEINTES[e], h = RBK.haut;
        ctx.fillStyle = lin(ctx, 0, -6, 0, h, 0, T.fonce, 0.35, "#FFFFFF", 1, T.clair);
        ctx.beginPath(); ctx.moveTo(-D + 5, -6); ctx.lineTo(D - 5, -6); ctx.lineTo(D, 0); ctx.lineTo(D, h); ctx.lineTo(-D, h); ctx.lineTo(-D, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lin(ctx, -D, 0, -D + 12, 0, 0, "rgba(24,6,70,.3)", 1, "rgba(24,6,70,0)"); ctx.fillRect(-D, -6, 12, h + 6);                     // l'ombre de la paroi gauche, à l'intérieur
        ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let i = 1; i < 4; i++) { const x = -D + i * D / 2; ctx.moveTo(x * (D - 5) / D, -6); ctx.lineTo(x, 2); ctx.lineTo(x, h); }                 // les cloisons des cases
        ctx.stroke();
        ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-D, 0); ctx.lineTo(-D + 5, -6); ctx.lineTo(D - 5, -6); ctx.lineTo(D, 0); ctx.stroke();
      };
      const pilulierFace = (D, e, eclat, heurt) => {
        const T = TEINTES[e], h = RBK.haut, ep = RBK.ep;
        ctx.fillStyle = lin(ctx, 0, 7, 0, h, 0, T.clair, 0.3, T.c, 1, T.fonce); ctx.fillRect(-D, 7, 2 * D, h - 7);
        ctx.strokeStyle = "rgba(38,7,109,.22)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 1; i < 4; i++) { const x = -D + i * D / 2; ctx.moveTo(x, 9); ctx.lineTo(x, h); } ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); for (let i = 1; i < 4; i++) { const x = -D + i * D / 2 + 1.2; ctx.moveTo(x, 9); ctx.lineTo(x, h); } ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.rect(-D, 7, 2 * D, h - 7); ctx.clip();
        ctx.fillStyle = "rgba(255,255,255,.34)"; ctx.beginPath(); ctx.moveTo(-D + 8, 7); ctx.lineTo(-D + 24, 7); ctx.lineTo(-D + 6, h); ctx.lineTo(-D - 10, h); ctx.fill();   // le reflet du plastique
        ctx.fillStyle = lin(ctx, 0, h - 9, 0, h, 0, "rgba(24,6,70,0)", 1, "rgba(24,6,70,.25)"); ctx.fillRect(-D, h - 9, 2 * D, 9);
        if (eclat > 0) { ctx.fillStyle = "rgba(255,255,255," + (0.75 * eclat).toFixed(3) + ")"; ctx.fillRect(-D, 7, 2 * D, h - 7); }
        ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(-D, 7, 2 * D, 1.6);                                                                      // la lèvre de la façade
        ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-D, 7); ctx.lineTo(D, 7); ctx.stroke();
        // Les parois : deux montants et le fond, arrondis et éclairés (ce sont elles qui font rebondir le comprimé).
        for (const sx of [-1, 1]) {
          ctx.fillStyle = heurt ? lin(ctx, sx * D - ep, 0, sx * D + ep, 0, 0, "#FFB483", 1, O) : lin(ctx, sx * D - ep, 0, sx * D + ep, 0, 0, "#6A45C8", 0.45, "#3A1790", 1, "#1B0452");
          ctx.beginPath(); ctx.roundRect(sx * D - ep, -ep, 2 * ep, h + 2 * ep, ep); ctx.fill();
        }
        ctx.fillStyle = lin(ctx, 0, h - ep, 0, h + ep, 0, "#4A25A6", 1, "#1B0452"); ctx.beginPath(); ctx.roundRect(-D - ep, h - ep, 2 * (D + ep), 2 * ep, ep); ctx.fill();
        // L'étiquette du moment de prise, collée sur la façade.
        ctx.fillStyle = "rgba(24,6,70,.25)"; ctx.beginPath(); ctx.roundRect(-22, 13.5, 46, 16, 4); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, 12, 0, 28, 0, "#FFFFFF", 1, "#F1EADB"); ctx.beginPath(); ctx.roundRect(-23, 12, 46, 16, 4); ctx.fill();
        ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-23, 12, 46, 16, 4); ctx.stroke();
        texte(ctx, MOMENTS[e], 0, 20.5, 10, N);
      };
      function dessiner() {
        const D = demiBasket(s) + RBK.ep, e = etageBasket(s), dtE = s.t - s.evT, marque = !clos && s.ev && s.ev.pts && dtE < 1;
        if (!fond || fond.width !== cv.width || fond.height !== cv.height) {
          fond = document.createElement("canvas"); fond.width = cv.width; fond.height = cv.height;
          const g = fond.getContext("2d"); g.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); decor(g);
        }
        ctx.drawImage(fond, 0, 0, W, H);
        // L'étagère où roule le pilulier s'allume ; les deux autres attendent leur tour.
        MOMENTS.forEach((m, i) => {
          const y = yEtagere(i);
          if (i === e) { ctx.fillStyle = lin(ctx, 0, y, 0, y + 6, 0, "#FFF2A8", 1, "#E2C445"); ctx.fillRect(18, y, W - 36, 6); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(18, y, W - 36, 1); }
          texte(ctx, m, 24, y + 14, 9, i === e ? "rgba(38,7,109,.7)" : "rgba(38,7,109,.3)", "left");
        });
        // Le combo chauffe le pilulier : un halo qui grandit avec la série, puis vire à l'orange au bonus maximal.
        if (s.serie > 1 && !clos) {
          const f = Math.min(1, (s.serie - 1) / RBK.combo), p = calme ? 1 : 0.86 + 0.14 * Math.sin(s.t * 9);
          ctx.save(); ctx.translate(s.px, s.top + 14); ctx.scale((D + 34 + 22 * f) * p, (40 + 18 * f) * p); ctx.globalAlpha = 0.45 + 0.4 * f;
          ctx.fillStyle = s.serie > RBK.combo ? gFeu : gHalo; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.3); ctx.fill(); ctx.restore();
        }
        // Le panier : un éclat de lumière derrière le pilulier, doré s'il est direct, avec des rayons en combo.
        if (marque && dtE < 0.5 && !calme) {
          const k = dtE / 0.5;
          ctx.save(); ctx.translate(s.px, s.top + 8); ctx.globalAlpha = (1 - k) * (s.ev.direct ? 0.95 : 0.6);
          if (s.ev.combo > 1) {
            ctx.rotate(s.t * 1.6); ctx.fillStyle = "rgba(255,246,190,.55)";
            for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -(70 + 50 * k)); ctx.lineTo(7, -(70 + 50 * k)); ctx.fill(); }
          }
          ctx.scale(60 + 70 * k, 60 + 70 * k); ctx.fillStyle = s.ev.direct || s.ev.combo > 1 ? gHalo : rad(ctx, 0, 0, 0, 0, 0, 1, 0, "rgba(255,255,255,.9)", 1, "rgba(255,255,255,0)");
          ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.3); ctx.fill(); ctx.restore();
        }
        // Le pilulier : son ombre sur l'étagère et sur le mur, sa paroi arrière, puis les comprimés, puis sa façade
        // (le comprimé qui entre passe derrière l'étiquette).
        ombre(s.px + 9, s.top + 26, D + 12, 26, 0.16);
        ombre(s.px + 4, s.top + RBK.haut + RBK.ep + 1, D + 9, 4.5, 0.5);
        ctx.save(); ctx.translate(s.px, s.top); pilulierFond(D, e); ctx.restore();
        for (const q of s.perdus) ombresComprime(q, 0.6);
        for (const q of s.balles) ombresComprime(q, 1);
        for (const q of s.perdus) comprime(q.x, q.y, q.tour, 0.6, echelle(q.y));
        for (const q of s.balles) comprime(q.x, q.y, q.tour, 1, echelle(q.y));
        ctx.save(); ctx.translate(s.px, s.top); pilulierFace(D, e, marque ? Math.max(0, 1 - dtE * 4) : 0, s.t - s.choc < 0.1); ctx.restore();
        // Le lanceur : un godet posé sur le parquet, avec le comprimé prêt à partir et la réserve à côté.
        const x0 = RBK.x0, yg = RBK.y0 + 6;
        ombre(x0 + 5, 454, 27, 6, 0.5);
        ctx.fillStyle = lin(ctx, x0 - 18, 0, x0 + 18, 0, 0, "#7D68CC", 0.35, "#DCD2FA", 0.6, "#B9A6F0", 1, "#6652B8");
        ctx.beginPath(); ctx.moveTo(x0 - 18, yg); ctx.lineTo(x0 + 18, yg); ctx.lineTo(x0 + 12, 452); ctx.quadraticCurveTo(x0, 456, x0 - 12, 452); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
        ctx.fillStyle = lin(ctx, 0, yg - 4, 0, yg + 4, 0, "#3A1790", 1, "#7A62CE"); ctx.beginPath(); ctx.ellipse(x0, yg, 18, 4.2, 0, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x0, yg, 16.5, 3.2, 0, 3.4, 5.4); ctx.stroke();
        const reste = lotBasket(duree) - s.lances, libres = s.t < duree ? Math.min(reste, RBK.vol - s.balles.length) : 0, pret = libres > 0 && s.attente <= 0;
        for (let i = 1; i < libres; i++) { const x = x0 - 22 - i * 30; ombre(x + 3, 455, 14, 4, 0.45); comprime(x, 443, 0, 1, echelle(443)); }      // la réserve : les comprimés encore disponibles
        if (pret) comprime(x0, RBK.y0 - 8, 0, 1, echelle(RBK.y0 - 8));
        // Le compteur du lot, sur une boîte posée au sol.
        ombre(x0 + 82, 455, 34, 5, 0.4);
        ctx.fillStyle = lin(ctx, 0, 428, 0, 452, 0, "#FFFFFF", 1, "#EDE4D0"); ctx.beginPath(); ctx.roundRect(x0 + 50, 428, 62, 24, 5); ctx.fill();
        ctx.fillStyle = reste <= 5 ? R : G; ctx.beginPath(); ctx.roundRect(x0 + 50, 428, 62, 6, [5, 5, 0, 0]); ctx.fill();
        ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(x0 + 50, 428, 62, 24, 5); ctx.stroke();
        texte(ctx, "lot : " + reste, x0 + 81, 443.5, 12, reste <= 5 ? R : N);
        // Le témoin de combo : il grossit à chaque panier enchaîné, et disparaît au premier comprimé perdu.
        if (s.serie > 1 && !clos) {
          const k = calme ? 1 : 1 + 0.25 * Math.max(0, 1 - dtE * 4), plein = s.serie > RBK.combo;
          ctx.save(); ctx.translate(52, 422); ctx.scale(k, k);
          ombre(3, 19, 40, 5, 0.45);
          ctx.fillStyle = plein ? lin(ctx, 0, -17, 0, 17, 0, "#FFC08F", 0.5, O, 1, "#C4551C") : lin(ctx, 0, -17, 0, 17, 0, "#FFF7C4", 0.5, Y, 1, "#C7AE3C");
          ctx.beginPath(); ctx.roundRect(-40, -17, 80, 34, 12); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.roundRect(-36, -14, 72, 10, 7); ctx.fill();
          ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.roundRect(-40, -17, 80, 34, 12); ctx.stroke();
          texte(ctx, "COMBO", 0, -8, 9, N); texte(ctx, "×" + s.serie, 0, 5, 15, N);
          ctx.restore();
        }
        // La visée : le début de la trajectoire seulement, le reste se juge à l'œil. Les repères rapetissent avec la distance.
        if (vise && !clos) {
          for (let i = 1; i <= 7; i++) {
            const t = i * 0.065, x = x0 + vise.vx * t, y = RBK.y0 - 8 + vise.vy * t + RBK.g * t * t / 2, r = (3.6 - i * 0.22) * echelle(y);
            ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x, y, r + 1.2, 0, 6.3); ctx.fill();
            ctx.fillStyle = pret ? N : "rgba(38,7,109,.4)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
          }
          const f = Math.hypot(vise.vx, vise.vy) / RBK.vlim;                                         // la jauge de force : une éprouvette qui se remplit
          ctx.fillStyle = lin(ctx, x0 + 28, 0, x0 + 40, 0, 0, "#FFFFFF", 0.5, "#EDEAF6", 1, "#C9C0E4"); ctx.beginPath(); ctx.roundRect(x0 + 28, 398, 12, 50, 6); ctx.fill();
          ctx.fillStyle = f > 0.97 ? lin(ctx, x0 + 30, 0, x0 + 38, 0, 0, "#FFB483", 1, O) : lin(ctx, x0 + 30, 0, x0 + 38, 0, 0, "#7FD3AE", 1, G);
          ctx.beginPath(); ctx.roundRect(x0 + 30.5, 445.5 - 45 * f, 7, 45 * f, 3.5); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x0 + 31, 402, 1.6, 40);
          ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(x0 + 28, 398, 12, 50, 6); ctx.stroke();
        }
        if (depart && !clos) { ctx.strokeStyle = "rgba(38,7,109,.3)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(depart[0], depart[1], 12, 0, 6.3); ctx.stroke(); }
        // Les effets du panier : l'onde, la gerbe de pétales et d'étincelles, puis le message.
        if (marque && !calme) {
          ctx.lineWidth = 4; ctx.strokeStyle = s.ev.direct ? O : G; ctx.globalAlpha = 1 - dtE; ctx.beginPath(); ctx.arc(s.ev.x, s.ev.y + 10, 20 + dtE * 46, 0, 6.3); ctx.stroke();
          if (s.ev.direct || s.ev.combo > 1) { ctx.lineWidth = 2; ctx.strokeStyle = Y; ctx.globalAlpha = Math.max(0, 1 - dtE * 1.6); ctx.beginPath(); ctx.arc(s.ev.x, s.ev.y + 10, 12 + dtE * 84, 0, 6.3); ctx.stroke(); }
          ctx.globalAlpha = 1;
        }
        dessinerGerbe();
        if (s.ev && dtE < 1 && !clos) {
          if (s.ev.pts) {
            const y = Math.max(62, s.ev.y - 32 - (calme ? 0 : dtE * 16)), x = borne(s.ev.x, 96, W - 96), fort = s.ev.direct || s.ev.combo > 1;
            ombre(x + 3, y + 16, 88, 6, 0.35);
            ctx.fillStyle = lin(ctx, 0, y - 15, 0, y + 15, 0, "#4A25A6", 1, N); ctx.beginPath(); ctx.roundRect(x - 92, y - 15, 184, 30, 15); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.roundRect(x - 88, y - 12, 176, 10, 8); ctx.fill();
            if (fort) { ctx.strokeStyle = Y; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(x - 92, y - 15, 184, 30, 15); ctx.stroke(); }
            texte(ctx, "+" + s.ev.pts + " · " + (s.ev.combo > 1 ? "Combo ×" + s.ev.combo + " !" : s.ev.direct ? "Dose parfaite !" : "Dans le pilulier !"), x, y + 1, 14, fort ? Y : C);
          } else if (dtE < 0.7) { ctx.fillStyle = "rgba(255,251,242,.8)"; ctx.beginPath(); ctx.roundRect(126, 373, 108, 20, 10); ctx.fill(); texte(ctx, "Hors pilulier…", 180, 383.5, 12, "rgba(38,7,109,.75)"); }
        }
        if (s.t < 5 && !clos && !s.lances) {
          ctx.globalAlpha = Math.min(1, 5 - s.t) * 0.94;
          ctx.fillStyle = lin(ctx, 0, 322, 0, 350, 0, "#4A25A6", 1, N); ctx.beginPath(); ctx.roundRect(28, 322, 304, 28, 14); ctx.fill();
          texte(ctx, tactile ? "Glissez vers le pilulier, puis lâchez" : "Glissez-lâchez, ou flèches puis Espace", 180, 337, 13, Y);
          ctx.globalAlpha = 1;
        }
        const n = noteBasket(s);
        bandeau(ctx, s.points + " pts · " + n + "/10" + (n < 10 ? " · palier à " + RBK.seuils[n] : ""), duree - s.t, duree);
      }
      const arret = boucle(dt => {
        if (!clos) {
          if (clavier) {
            angle = borne(angle + ((touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0)) * 26 * dt, -32, 32);
            force = borne(force + ((touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0)) * 170 * dt, 620, RBK.vlim);
            viseClavier();
          }
          // Vibrations : l'état est comparé avant et après le pas, le cœur n'en sait rien.
          const vLances = s.lances, vPaniers = s.paniers, vEvT = s.evT, vChoc = s.choc, vNote = noteBasket(s);
          pasBasket(s, dt, duree);
          if (s.paniers > vPaniers) vib(noteBasket(s) > vNote || s.serie >= 3 ? "bravo" : "ok");   // panier ; palier de note ou combo de trois : exploit
          else if (s.evT !== vEvT && s.ev && !s.ev.pts) vib("rate");                                // comprimé hors pilulier
          else if (s.choc - vChoc > 0.15) vib("tic");                                               // rebond sur le bord du pilulier
          else if (s.lances > vLances) vib("tic");                                                  // lancer
          animer(dt);
          if (s.fini) {
            clos = true; lache(); annule();
            const n = noteBasket(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = pl(s.paniers, "panier", "paniers") + " sur " + pl(s.lances, "lancer", "lancers") + ", dont " + pl(s.directs, "direct", "directs") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (2 points le panier, 3 sans toucher le bord, jusqu'à " + RBK.combo + " de bonus en combo ; barème progressif, 10 sur 10 à partir de " + RBK.seuils[9] + " points).";
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, s.points, [[s.points, s.points > 1 ? "points" : "point"], [s.paniers + "/" + s.lances, "paniers"], [s.directs, s.directs > 1 ? "paniers directs" : "panier direct"], [s.record, "combo max"]]); }, 1300);
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.basket = basket;
    Object.assign(api._coeur, { REGL_BASKET: RBK, creerBasket, pasBasket, noteBasket, lancerBasket, viseBasket, vitesseBasket, etageBasket, demiBasket, lotBasket });
  }
  /* ----- Fin [basket] ----- */

  /* ----- Repère [penalty] : le penalty ----- */
  /* Penalty au préparatoire : dix tirs au bouchon face à l'automate de garde. Le cœur d'abord, le dessin ensuite. */
  // Réglages étalonnés par simulation (node outils/etalon-penalty.js) : ils fixent la difficulté.
  // reac, alea : temps de réaction de l'automate et son aléa ; vit, dvit : vitesse de plongeon et son gain par tir ; rg : rayon de la pince ;
  // amp, w, dw : va-et-vient de l'automate avant le tir ; mou, fort : durée du vol du tir le plus mou et du plus fort ;
  // pmin, pmax : en dessous le bouchon n'arrive pas, au-dessus il passe la barre ; but, prime : points bruts d'un but et prime de placement.
  // dev : déviation à l'arrivée d'un effet plein (px) ; lect : part du vol après laquelle l'automate lit l'effet ; hes : retard de réaction que lui coûte un effet plein (s) ; disp : dispersion du boulet (px).
  // types : pour chaque tir, t = durée du vol (1 = tendu), e = prise de l'effet, d = dispersion.
  const RP = { tirs: 10, reac: 0.2, alea: 0.03, vit: 30, dvit: 33, rg: 18, amp: 45, w: 2.1, dw: 0.14, mou: 0.8, fort: 0.45, pmin: 0.15, pmax: 0.85, pause: 0.95, but: 100, prime: 50,
    dev: 55, lect: 0.55, hes: 0.18, disp: 11, types: { tendu: { t: 1, e: 0.2, d: 0 }, brosse: { t: 1.12, e: 1.5, d: 0 }, boulet: { t: 0.78, e: 0, d: 1 } } };
  // La cage est vue de face : montants en PN_G et PN_D, sol en PN_SOL, barre PN_HAUT plus haut. Le bouchon part de (PN_X0, PN_Y0).
  const PN = { PAS: 1 / 240, G: 60, D: 300, SOL: 190, HAUT: 110, RB: 13, RD: 24, X0: 180, Y0: 410, KZ: 30, AMAX: 0.62, TIRE: 190 };
  function creerPenalty(graine) {
    let a = graine || 20261224;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const pat = h() * 6.283;
    return { t: 0, acc: 0, phase: "vise", n: 0, buts: 0, lucarnes: 0, brut: 0, pat, kx: 180 + RP.amp * Math.sin(pat), kz: PN.KZ, tir: null, attente: 0, issues: [], h, fini: false };
  }
  // Un tir : angle en radians (0 = plein axe, positif vers la droite), puissance de 0 à 1. La direction fixe l'endroit où le bouchon
  // coupe la ligne de but, la puissance fixe sa hauteur et sa vitesse : trop mou il n'arrive pas, trop fort il passe au-dessus.
  // effet de -1 à 1 : le bouchon part dans la direction visée puis dévie (positif vers la droite) ; l'automate plonge d'abord vers
  // l'endroit visé et ne lit l'effet qu'en cours de vol. type : "tendu" (peu d'effet), "brosse" (plus lent, beaucoup d'effet)
  // ou "boulet" (rapide, sans effet, un peu dispersé).
  function tirerPenalty(s, angle, puissance, effet, type) {
    if (s.fini || s.phase !== "vise" || !isFinite(angle) || !isFinite(puissance)) return false;
    const ty = RP.types[type] || RP.types.tendu, e = isFinite(effet) ? borne(effet, -1, 1) : 0, ga = () => (s.h() + s.h() + s.h() + s.h() - 2) * 1.7;
    const a = borne(angle, -PN.AMAX, PN.AMAX), p = borne(puissance, 0, 1), vue = PN.X0 + Math.tan(a) * (PN.Y0 - PN.SOL), g = ga(), gx = ga(), gz = ga();
    const ax = vue + e * RP.dev * ty.e + ty.d * gx * RP.disp;
    const z = Math.max(0, (p - RP.pmin) / (RP.pmax - RP.pmin) * PN.HAUT + ty.d * gz * RP.disp * 0.8), court = p < RP.pmin;
    const issue = court ? "court" : ax < PN.G - PN.RB || ax > PN.D + PN.RB ? "cote" : z > PN.HAUT + PN.RB ? "dessus"
      : Math.abs(ax - PN.G) <= PN.RB || Math.abs(ax - PN.D) <= PN.RB ? "poteau" : z >= PN.HAUT - PN.RB ? "barre" : "cadre";
    const T = (RP.mou - (RP.mou - RP.fort) * p) * ty.t, bx = x => borne(x, PN.G + RP.rg / 2, PN.D - RP.rg / 2);
    s.tir = { a, p, e, type: RP.types[type] ? type : "tendu", vue, ax, z, t: 0, T, issue, portee: court ? 0.3 + 0.45 * p / RP.pmin : 1,
      reac: court ? 99 : Math.max(0.08, RP.reac + g * RP.alea + RP.hes * Math.abs(e) * ty.e), vit: RP.vit + RP.dvit * s.n, lect: T * RP.lect,
      gvx: bx(vue), gx: bx(ax), gz: borne(z, 14, PN.HAUT - 10) };
    s.phase = "vol";
    return true;
  }
  // Le placement d'un tir cadré, de 0 (plein centre, au ras du sol) à 1 (au ras d'un montant et de la barre).
  function placementPenalty(v) {
    const u = Math.min(1, Math.abs(v.ax - 180) / ((PN.D - PN.G) / 2 - PN.RB)), w = Math.min(1, v.z / (PN.HAUT - PN.RB));
    return { u, w, part: 0.6 * u + 0.4 * w, lucarne: u > 0.8 && w > 0.75 };
  }
  const versPenalty = (s, x, z, pas) => { const dx = x - s.kx, dz = z - s.kz, d = Math.hypot(dx, dz); if (d <= pas) { s.kx = x; s.kz = z; } else { s.kx += dx / d * pas; s.kz += dz / d * pas; } };
  function unPasPenalty(s, duree) {
    const dt = PN.PAS, v = s.tir;
    s.t += dt;
    if (s.phase === "vise") {
      if (s.t >= duree) { s.fini = true; return; }
      s.pat += (RP.w + RP.dw * s.n) * dt;
      s.kx = 180 + RP.amp * Math.sin(s.pat);
    } else if (s.phase === "vol") {
      v.t += dt;
      if (v.t > v.reac) versPenalty(s, v.t < v.lect ? v.gvx : v.gx, v.gz, v.vit * dt);
      if (v.t >= v.T) {
        if (v.issue === "cadre") {
          if (Math.hypot(s.kx - v.ax, s.kz - v.z) <= RP.rg + PN.RB) v.issue = "arret";
          else { const q = placementPenalty(v); v.issue = "but"; v.lucarne = q.lucarne; v.points = RP.but + Math.round(RP.prime * q.part); s.buts++; s.lucarnes += q.lucarne ? 1 : 0; s.brut += v.points; }
        }
        s.issues.push(v.issue); s.phase = "bilan"; s.attente = RP.pause;
      }
    } else {
      s.attente -= dt;
      if (s.attente < RP.pause - 0.4) versPenalty(s, 180 + RP.amp * Math.sin(s.pat), PN.KZ, 420 * dt);
      if (s.attente <= 0) { s.n++; s.tir = null; if (s.n >= RP.tirs || s.t >= duree) s.fini = true; else { s.phase = "vise"; s.kz = PN.KZ; } }
    }
  }
  // Pas fixe, comme le tennis : la partie avance par tranches de 1/240 s quel que soit le rythme d'affichage.
  function pasPenalty(s, dt, duree) { s.acc += dt; while (s.acc >= PN.PAS && !s.fini) { s.acc -= PN.PAS; unPasPenalty(s, duree); } }
  // La note : le nombre de buts sur les dix tirs (un tir non joué faute de temps compte comme manqué).
  const notePenalty = s => Math.round(10 * s.buts / RP.tirs);

  function penalty(el, opt) {
    const duree = opt.duree || 50, { cv, ctx, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Penalty au préparatoire. Glissez vers la cage puis lâchez pour tirer le bouchon : la direction du geste vise, sa longueur dose la force, sa courbure donne de l'effet. Trois tirs au choix en bas : tendu, brossé, boulet. Au clavier : flèches gauche et droite pour viser, haut et bas pour la force, Majuscule avec gauche ou droite pour l'effet, 1, 2, 3 pour le type de tir, Espace pour tirer.");
    const media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    const s = creerPenalty(opt.graine || Math.floor(Math.random() * 2147483646) + 1);
    let clos = false, minuterie = 0, prise = null, visee = null, auClavier = false, ka = 0, kp = 0.5, ke = 0, type = "tendu", maj = false, vuIssue = 0, horloge = 0, vuTir = null;
    const touches = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false }, eclats = [];
    const TYPES = [["tendu", "Tendu"], ["brosse", "Brossé"], ["boulet", "Boulet"]], pastille = i => [12 + i * 114, 448, 108, 26];
    const MSG = { but: "Lot libéré !", arret: "Intercepté par l'automate", poteau: "Sur le montant…", barre: "Sur la barre…", cote: "À côté de la cage…", dessus: "Au-dessus…", court: "Trop mou…" };
    const point = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    // Le geste : la corde (du départ au doigt) donne la direction et la force ; le ventre du tracé donne l'effet, du côté opposé au ventre
    // (le bouchon prolonge la courbe du geste). Un tracé presque droit ne donne aucun effet.
    const mesurer = e => {
      const [x, y] = point(e), dx = x - prise.x, dy = y - prise.y, l = Math.hypot(dx, dy), q = prise.pts, d = q[q.length - 1];
      if (Math.hypot(x - d[0], y - d[1]) > 4 && q.length < 80) q.push([x, y]);
      if (!(dy < -4 && l >= 12)) { visee = null; return; }
      let ventre = 0;
      for (const [px, py] of q) { const c = -((px - prise.x) * dy - (py - prise.y) * dx) / l; if (Math.abs(c) > Math.abs(ventre)) ventre = c; }
      const k = Math.abs(ventre) / l;
      visee = { a: borne(Math.atan2(dx, -dy), -PN.AMAX, PN.AMAX), p: Math.min(1, l / PN.TIRE), e: k < 0.06 ? 0 : -Math.sign(ventre) * Math.min(1, (k - 0.06) / 0.2) };
    };
    const appui = e => {
      if (clos) return;
      e.preventDefault(); cv.focus({ preventScroll: true });
      const [x, y] = point(e), i = TYPES.findIndex((_, k) => { const b = pastille(k); return x >= b[0] && x <= b[0] + b[2] && y >= b[1] - 4 && y <= b[1] + b[3] + 4; });
      if (i >= 0) { type = TYPES[i][0]; return; }
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      prise = { id: e.pointerId, x, y, pts: [[x, y]] }; visee = null; auClavier = false;
    };
    const glisse = e => { if (prise && e.pointerId === prise.id) { e.preventDefault(); mesurer(e); } };
    const leve = e => { if (!prise || e.pointerId !== prise.id) return; mesurer(e); if (visee && !clos) tirerPenalty(s, visee.a, visee.p, visee.e, type); prise = visee = null; };
    const annule = e => { if (prise && e.pointerId === prise.id) prise = visee = null; };
    const clavier = (e, v) => {
      const tir = e.key === " " || e.key === "Spacebar" || e.key === "Enter", choix = /^(Digit|Numpad)[123]$/.test(e.code || "") ? +e.code.slice(-1) - 1 : -1;
      if (e.key === "Shift") { maj = v; return; }
      if (!(e.key in touches) && !tir && choix < 0) return;
      if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""))) return;
      maj = e.shiftKey;
      if (v) { e.preventDefault(); auClavier = true; prise = visee = null; }
      if (choix >= 0) { if (v) type = TYPES[choix][0]; }
      else if (tir) { if (v && !e.repeat && !clos) tirerPenalty(s, ka, kp, ke, type); } else touches[e.key] = v;
    };
    const enfonce = e => clavier(e, true), relache = e => clavier(e, false), lache = () => { for (const k in touches) touches[k] = false; maj = false; }, menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relache); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relache); window.removeEventListener("blur", lache);
    };
    // Où dessiner le bouchon : il rapetisse en s'éloignant, monte vers sa hauteur d'arrivée, et son ombre reste au sol.
    function bouchonEn(v) {
      const u = Math.min(1, v.t / v.T) * v.portee, sol = PN.Y0 - (PN.Y0 - PN.SOL) * u;
      return { x: PN.X0 + (v.vue - PN.X0) * u + (v.ax - v.vue) * u * u, sol, y: sol - v.z * u - Math.sin(Math.PI * Math.min(1, v.t / v.T)) * 16 * v.p * (v.portee < 1 ? 0 : 1), r: PN.RD - (PN.RD - PN.RB) * u };
    }
    // Le bouchon porte le logo de l'unité ; tant que l'image n'est pas là (ou si elle manque), c'est une capsule orange.
    const logo = new Image(); logo.src = opt.logo || ICI + "img/logo-pharmacotechnie.webp";
    function bouchon(x, y, r, tour) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(tour);
      trait(ctx, 2.6); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
      if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -r + 1, -r + 1, 2 * r - 2, 2 * r - 2); ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.stroke(); }
      else { ctx.stroke(); ctx.fillStyle = O; ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, 6.3); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.lineTo(r * 0.3, 0); ctx.stroke(); }
      ctx.restore();
    }
    // La visée : un pointillé qui suit la trajectoire prévue (courbe s'il y a de l'effet), puis la jauge de force.
    function fleche(a, p, e) {
      const coul = p < RP.pmin ? P : p > RP.pmax ? O : C, um = (46 + p * 150) * Math.cos(a) / (PN.Y0 - PN.SOL), u0 = (PN.RD + 9) * Math.cos(a) / (PN.Y0 - PN.SOL);
      const vue = PN.X0 + Math.tan(a) * (PN.Y0 - PN.SOL), dev = e * RP.dev * RP.types[type].e * 1.6;   // courbure un peu forcée : sur ce court tronçon elle se verrait mal
      const en = u => [PN.X0 + (vue - PN.X0) * u + dev * u * u, PN.Y0 - (PN.Y0 - PN.SOL) * u];
      ctx.lineCap = "round"; ctx.setLineDash([2, 11]);
      for (const [c, w] of [[N, 8], [coul, 4.5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const q = en(u0 + (um - u0) * i / 14); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
      ctx.setLineDash([]);
      const b = en(um), b0 = en(um - 0.03);
      ctx.save(); ctx.translate(b[0], b[1]); ctx.rotate(Math.atan2(b[0] - b0[0], b0[1] - b[1])); trait(ctx, 2.4); ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 5); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      // La jauge de force : rose trop mou, verte dans le cadre, rouge au-dessus de la barre.
      const jx = 328, jy = 300, jh = 124, yDe = q => jy + jh * (1 - q);
      ctx.fillStyle = R; ctx.fillRect(jx, jy, 12, jh); ctx.fillStyle = Y; ctx.fillRect(jx, yDe(RP.pmax), 12, yDe(RP.pmin) - yDe(RP.pmax)); ctx.fillStyle = P; ctx.fillRect(jx, yDe(RP.pmin), 12, jy + jh - yDe(RP.pmin));
      trait(ctx, 2.4); ctx.beginPath(); ctx.rect(jx, jy, 12, jh); ctx.stroke();
      ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(jx - 3, yDe(p)); ctx.lineTo(jx - 14, yDe(p) - 7); ctx.lineTo(jx - 14, yDe(p) + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      texte(ctx, "FORCE", jx + 6, jy - 10, 9, C);
      if (e && RP.types[type].e) texte(ctx, e < 0 ? "↶ effet" : "effet ↷", jx - 4, jy + jh + 12, 10, C, "right");
    }
    // Le public : six rangées de supporters aux couleurs de l'unité. Ils ondulent doucement et sautent sur un but.
    const PEAU = [C, "#F2D3B8", "#C9966B", "#8A5A3C"], MAILLOT = [P, B, Y, O, V, C, G], BRINS = Array.from({ length: 38 }, (_, i) => [(i * 97 + 31) % 348 + 6, 204 + (i * 61 + i * i * 7) % 236]);
    function tribunes(fete) {
      ctx.fillStyle = "#33237A"; ctx.fillRect(0, 39, W, PN.SOL - 39);
      for (let r = 0; r < 6; r++) {
        const y = 86 + r * 16.5;
        ctx.fillStyle = r % 2 ? "#3B2A86" : "#45339A"; ctx.fillRect(0, y - 9, W, 16.5);
        for (let i = 0; i < 21; i++) {
          const k = r * 21 + i, x = 4 + i * 17.6 + (r % 2) * 8.8, h = fete ? Math.abs(Math.sin(horloge * 10 + k * 1.7)) * 6 : calme ? 0 : Math.sin(horloge * 1.7 + k * 0.9) * 0.9;
          ctx.fillStyle = MAILLOT[k * 5 % 7]; ctx.beginPath(); ctx.roundRect(x - 6, y - h, 12, 11, 4); ctx.fill();
          ctx.fillStyle = PEAU[k * 3 % 4]; ctx.beginPath(); ctx.arc(x, y - 4.5 - h, 4.4, 0, 6.3); ctx.fill();
          if (fete && k % 3 === 0) { ctx.strokeStyle = PEAU[k * 3 % 4]; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x - 5, y + 1 - h); ctx.lineTo(x - 8, y - 9 - h); ctx.moveTo(x + 5, y + 1 - h); ctx.lineTo(x + 8, y - 9 - h); ctx.stroke(); }
        }
      }
      // La guirlande de Noël au-dessus des gradins, et les panneaux au bord du terrain.
      ctx.strokeStyle = "rgba(255,251,242,.45)"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = 0; x <= W; x += 60) { ctx.moveTo(x, 72); ctx.quadraticCurveTo(x + 30, 82, x + 60, 72); } ctx.stroke();
      for (let i = 0; i < 24; i++) { const u = (i % 4 + 0.5) / 4; ctx.globalAlpha = calme ? 1 : 0.55 + 0.45 * Math.sin(horloge * 4 + i * 2.1); ctx.fillStyle = [Y, O, P, B][i % 4]; ctx.beginPath(); ctx.arc(Math.floor(i / 4) * 60 + u * 60, 72 + 20 * u * (1 - u), 2.6, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = C; ctx.fillRect(0, 175, W, 15); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 175); ctx.lineTo(W, 175); ctx.stroke();
      for (const [t, x] of [["LOT LIBÉRÉ", 104], ["PHARMACOTECHNIE", 185], ["100 % SCELLÉ", 264]]) texte(ctx, t, x, 183, 9, N);
    }
    function pelouse() {
      for (let k = 0; k < 5; k++) { const y = PN.SOL + k * k * 11.6; ctx.fillStyle = k % 2 ? "#3F9A66" : "#4DAA74"; ctx.fillRect(0, y, W, (k === 4 ? H : PN.SOL + (k + 1) * (k + 1) * 11.6) - y); }
      ctx.strokeStyle = "rgba(38,7,109,.2)"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; ctx.beginPath();
      for (const [x, y] of BRINS) { const t = 2 + (y - PN.SOL) / 60; ctx.moveTo(x - t, y - t * 1.6); ctx.lineTo(x, y); ctx.lineTo(x + t, y - t * 1.6); }
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.beginPath();
      ctx.moveTo(0, PN.SOL + 1.5); ctx.lineTo(W, PN.SOL + 1.5);
      ctx.moveTo(36, PN.SOL); ctx.lineTo(6, 268); ctx.lineTo(354, 268); ctx.lineTo(324, PN.SOL);
      ctx.moveTo(104, PN.SOL); ctx.lineTo(92, 222); ctx.lineTo(268, 222); ctx.lineTo(256, PN.SOL);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,251,242,.85)"; ctx.beginPath(); ctx.ellipse(PN.X0, PN.Y0 + 14, 26, 8, 0, 0, 6.3); ctx.fill();
    }
    function automate(vif) {
      const x = s.kx, y = PN.SOL - s.kz, rg = RP.rg;
      trait(ctx, 4); ctx.beginPath(); ctx.moveTo(x, PN.SOL - PN.HAUT + 4); ctx.lineTo(x, y - rg + 2); ctx.stroke();                 // le bras télescopique
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 15, PN.SOL - PN.HAUT - 9, 30, 13, 4); ctx.fill();                     // le chariot sur la barre
      trait(ctx, 2.6);
      for (const c of [-1, 1]) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x + c * (rg + 1) - 4, y - 9, 8, 18, 3); ctx.fill(); }   // les mors de la pince
      ctx.fillStyle = vif ? Y : V; ctx.beginPath(); ctx.arc(x, y, rg, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x - 12, y - 8, 24, 12, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = vif ? O : G; ctx.beginPath(); ctx.arc(x - 5, y - 2, 2.6, 0, 6.3); ctx.arc(x + 5, y - 2, 2.6, 0, 6.3); ctx.fill();
    }
    function dessiner() {
      const v = s.tir, issue = s.phase === "bilan" && v ? v.issue : "", fete = issue === "but" && !calme;
      tribunes(fete);
      pelouse();
      // Les spectateurs : quatre flacons, qui sautent de joie sur un but.
      for (const [i, x] of [16, 38, 322, 344].entries()) flacon(ctx, x, PN.SOL - 13 - (fete ? Math.abs(Math.sin(horloge * 11 + i)) * 9 : 0), 0, [P, B, Y, P][i]);
      // La cage : le filet, puis les montants et la barre.
      ctx.fillStyle = "rgba(255,251,242,.74)"; ctx.fillRect(PN.G, PN.SOL - PN.HAUT, PN.D - PN.G, PN.HAUT);
      ctx.strokeStyle = "rgba(38,7,109,.2)"; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let x = PN.G + 20; x < PN.D; x += 20) { ctx.moveTo(x, PN.SOL - PN.HAUT); ctx.lineTo(x, PN.SOL); }
      for (let y = PN.SOL - PN.HAUT + 18; y < PN.SOL; y += 18) { ctx.moveTo(PN.G, y); ctx.lineTo(PN.D, y); }
      ctx.stroke();
      ctx.strokeStyle = N; ctx.lineWidth = 9; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(PN.G, PN.SOL); ctx.lineTo(PN.G, PN.SOL - PN.HAUT); ctx.lineTo(PN.D, PN.SOL - PN.HAUT); ctx.lineTo(PN.D, PN.SOL); ctx.stroke();
      ctx.strokeStyle = C; ctx.lineWidth = 3.5; ctx.stroke();
      // Le tableau de marque : une pastille par tir.
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(62, 44, 236, 26, 9); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < RP.tirs; i++) {
        const x = 180 + (i - (RP.tirs - 1) / 2) * 22, r = s.issues[i];
        trait(ctx, 2); ctx.fillStyle = r === "but" ? G : r ? R : C; ctx.beginPath(); ctx.arc(x, 57, 7, 0, 6.3); ctx.fill(); ctx.stroke();
        if (i === s.n && !r && !clos) { ctx.strokeStyle = O; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, 57, 10.5, 0, 6.3); ctx.stroke(); }
      }
      automate(issue === "arret");
      // Le bouchon : posé sur son point, en vol, ou là où il a fini.
      if (v) {
        const b = bouchonEn(v);
        ctx.fillStyle = "rgba(38,7,109,.18)"; ctx.beginPath(); ctx.ellipse(b.x, b.sol + b.r * 0.7, b.r, b.r * 0.35, 0, 0, 6.3); ctx.fill();
        if (s.phase === "vol" && !calme) for (let k = 3; k > 0; k--) { const q = bouchonEn({ ...v, t: Math.max(0, v.t - k * 0.035) }); ctx.globalAlpha = 0.12 * (4 - k); ctx.fillStyle = O; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 0.8, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
        bouchon(b.x, b.y, b.r, calme ? 0 : v.t * (v.e ? 16 * Math.sign(v.e) : 9 * (v.a < 0 ? -1 : 1)));
      } else if (!clos) {
        bouchon(PN.X0, PN.Y0, PN.RD, 0);
        if (visee) fleche(visee.a, visee.p, visee.e); else if (auClavier) fleche(ka, kp, ke);
        // Le choix du tir : trois pastilles en bas du terrain.
        for (const [i, [id, nom]] of TYPES.entries()) {
          const b = pastille(i), choisi = id === type;
          ctx.fillStyle = choisi ? Y : "rgba(38,7,109,.8)"; ctx.beginPath(); ctx.roundRect(b[0], b[1], b[2], b[3], 13); ctx.fill();
          if (choisi) { trait(ctx, 2.4); ctx.stroke(); }
          texte(ctx, (auClavier ? i + 1 + " · " : "") + nom, b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, 13, choisi ? N : C);
        }
      }
      for (const e of eclats) { const k = e.t / e.d; ctx.globalAlpha = 1 - k; ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(e.x + e.vx * e.t, e.y + e.vy * e.t + 260 * e.t * e.t, 3.5, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
      if (s.n === 0 && s.phase === "vise" && !visee && !auClavier && !clos) {
        ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(28, 300, 284, 50, 14); ctx.fill();
        texte(ctx, "Glissez vers la cage, puis lâchez", 180, 316, 13, Y);
        texte(ctx, tactile ? "Geste courbe = effet · type de tir en bas" : "Geste courbe = effet · clavier : flèches, Espace", 180, 335, 11.5, C);
      }
      bandeau(ctx, "Tir " + Math.min(RP.tirs, s.n + 1) + "/" + RP.tirs + " · " + s.buts + (s.buts > 1 ? " buts" : " but"), duree - s.t, duree);
      if (issue && !clos) {
        const m = v.lucarne ? "Pleine lucarne, lot libéré !" : MSG[issue];
        ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(46, 222, 268, 40, 14); ctx.fill(); texte(ctx, m, 180, 243, 17, issue === "but" ? Y : P);
      }
      if (clos) {
        ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 200, 280, 110, 18); ctx.fill();
        texte(ctx, notePenalty(s) + " / 10", 180, 240, 40, Y); texte(ctx, s.buts + (s.buts > 1 ? " buts" : " but") + " sur " + RP.tirs + " tirs", 180, 282, 16, C);
      }
    }
    const arret = boucle(dt => {
      horloge += dt;
      if (!clos) {
        const g = touches.ArrowRight - touches.ArrowLeft, f = touches.ArrowUp - touches.ArrowDown;
        if (g && maj) ke = borne(ke + g * 1.3 * dt, -1, 1); else if (g) ka = borne(ka + g * 0.75 * dt, -PN.AMAX, PN.AMAX);
        if (f) kp = borne(kp + f * 0.5 * dt, 0, 1);
        pasPenalty(s, dt, duree);
        if (s.tir !== vuTir) { vuTir = s.tir; if (vuTir) vib("tic"); }                               // vibration : le tir part
        if (s.issues.length > vuIssue) {
          vuIssue = s.issues.length;
          const v = s.tir, r = s.issues[vuIssue - 1];
          // Vibrations : but (lucarne : exploit), arrêt de l'automate ou montant (gros impact), tir manqué.
          vib(r === "but" ? (v && v.lucarne ? "bravo" : "ok") : r === "arret" || r === "poteau" || r === "barre" ? "coup" : "rate");
          if (v && v.issue === "but" && !calme) for (let i = 0; i < 14; i++) eclats.push({ x: v.ax, y: PN.SOL - v.z, vx: (i - 6.5) * 22, vy: -150 - (i * 37 % 90), t: 0, d: 0.8, c: [Y, O, G, P][i % 4] });
        }
        if (s.fini) {
          clos = true; lache(); prise = visee = null;
          const n = notePenalty(s), joues = s.issues.length, pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.buts, "bouchon", "bouchons") + " au fond de la cage sur " + RP.tirs + " tirs" + (s.lucarnes ? ", dont " + s.lucarnes + " en pleine lucarne" : "") + (joues < RP.tirs ? " (" + pl(RP.tirs - joues, "tir non joué", "tirs non joués") + " faute de temps)" : "") + " : " + n + " sur 10 (la note est le nombre de buts).";
          // Quatre chiffres pour le tableau final : points, tirs réussis, lucarnes, plus longue série de buts.
          let serie = 0, suite = 0; for (const r of s.issues) { suite = r === "but" ? suite + 1 : 0; serie = Math.max(serie, suite); }
          const chiffres = [[s.brut, s.brut > 1 ? "points" : "point"], [s.buts + "/" + RP.tirs, s.buts > 1 ? "tirs réussis" : "tir réussi"], [s.lucarnes, s.lucarnes > 1 ? "lucarnes" : "lucarne"], [serie, serie > 1 ? "buts d'affilée" : "but d'affilée"]];
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, s.brut, chiffres); }, 1300);
        }
      }
      for (let i = eclats.length - 1; i >= 0; i--) { eclats[i].t += dt; if (eclats[i].t >= eclats[i].d) eclats.splice(i, 1); }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  api.penalty = penalty;
  Object.assign(api._coeur, { REGL_PENALTY: RP, PN, creerPenalty, tirerPenalty, pasPenalty, notePenalty, placementPenalty });
  /* ----- Fin [penalty] ----- */

  /* ----- Repère [volley] : le volley ----- */
  /* Le volley des poches. Vue de côté : une poche de perfusion retombe sous son poids, il faut la renvoyer par-dessus le pied
     à perfusion sans qu'elle touche le sol, face à un automate sur roulettes. Le cœur d'abord (simulable hors navigateur). */
  // Réglages étalonnés par simulation (node outils/etalon-volley.js) : ils fixent la difficulté.
  const RVO = { g: 880, frappe: 470, gain: 1.03, vmax: 640, elan: 0.35, main: 320, clavier: 280, saut: 480, poids: 1350, robot: 190, reflexe: 0.25, erreur: 8, malice: 0.5, pause: 0.7, touches: 3, smash: 1.4, haut: 22 };
  const VO_PAS = 1 / 240, VO_RB = 12, VO_RJ = 18, VO_G = 14, VO_D = 346, VO_SOL = 404, VO_HAUT = 39, VO_FX = 180, VO_FE = 4, VO_FH = 92, VO_TETE = 34, VO_H = 460;
  // Le vol libre de la poche pendant dt : pesanteur, murs, plafond et pied à perfusion (un trait vertical au bout arrondi).
  function volPoche(b, dt) {
    b.vy += RVO.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < VO_G + VO_RB) { b.x = 2 * (VO_G + VO_RB) - b.x; b.vx = Math.abs(b.vx) * 0.9; }
    else if (b.x > VO_D - VO_RB) { b.x = 2 * (VO_D - VO_RB) - b.x; b.vx = -Math.abs(b.vx) * 0.9; }
    if (b.y < VO_HAUT + VO_RB) { b.y = 2 * (VO_HAUT + VO_RB) - b.y; b.vy = Math.abs(b.vy) * 0.9; }
    const py = Math.max(VO_SOL - VO_FH, b.y), dx = b.x - VO_FX, dy = b.y - py, d = Math.hypot(dx, dy), r = VO_RB + VO_FE;
    if (d < r) {
      const nx = d ? dx / d : (b.vx > 0 ? -1 : 1), ny = d ? dy / d : 0, vn = b.vx * nx + b.vy * ny;
      b.x = VO_FX + nx * r; b.y = py + ny * r;
      if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; }
    }
  }
  // Où et quand la poche redescendra-t-elle à la hauteur y ? (vx, vy : pour essayer une autre vitesse de départ)
  function prevoirPoche(b, y, vx, vy) {
    const c = { x: b.x, y: b.y, vx: vx === undefined ? b.vx : vx, vy: vy === undefined ? b.vy : vy };
    let t = 0;
    while (t < 5 && !(c.vy > 0 && c.y >= y)) { volPoche(c, 1 / 120); t += 1 / 120; }
    return { x: c.x, t };
  }
  const elanPoche = s => Math.min(RVO.vmax, RVO.frappe * Math.pow(RVO.gain, s.echange));
  // Un match : cible est l'endroit où le joueur veut être, saut une demande de saut (en secondes de validité).
  // x, y : le joueur (y = hauteur des pieds au-dessus du sol) ; ax : l'automate. Le hasard vient de la graine.
  function creerVolley(graine) {
    let a = graine || 20261219;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { t: 0, acc: 0, x: 40, y: 0, vy: 0, cible: 40, saut: 0, ax: 268, avise: 268, avu: -1, aquand: 1e9, balle: null, attente: 1.4, vers: -1, pour: 0, contre: 0, echange: 0, record: 0, dernier: -1, touches: 0, tape: [-9, -9], smashT: -9, smashs: 0, frappes: 0, msg: "", msgT: -9, impact: null, h, fini: false };
  }
  // L'automate lit la trajectoire à chaque nouvelle frappe : si la poche retombe chez lui, il choisit où la renvoyer (plutôt loin
  // du joueur, selon sa malice), cherche l'angle de frappe qui y mène et se place en conséquence, après un
  // temps de réflexion et à une erreur près, qui grandit quand l'échange s'accélère.
  function automateVolley(s) {
    const b = s.balle;
    if (!b) { s.avise = 268; s.avu = -1; return; }
    if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + RVO.reflexe; }
    if (s.t < s.aquand) return;
    s.aquand = 1e9;
    const yc = VO_SOL - VO_TETE - 26, p = prevoirPoche(b, yc);
    if (p.x < VO_FX + VO_FE) { s.avise = 268; return; }
    const b1 = 40 + s.h() * 110, b2 = 40 + s.h() * 110, but = s.h() < RVO.malice && Math.abs(b2 - s.x) > Math.abs(b1 - s.x) ? b2 : b1, v = elanPoche(s);
    let mieux = 0.3, ecart = 1e9;
    for (let a = 0.06; a < 1.15; a += 0.07) {
      const q = prevoirPoche({ x: p.x, y: yc }, VO_SOL - VO_RB, -Math.sin(a) * v, -Math.cos(a) * v);
      if (q.x < VO_FX && Math.abs(q.x - but) < ecart) { ecart = Math.abs(q.x - but); mieux = a; }
    }
    const g = (s.h() + s.h() + s.h() + s.h() - 2) * 1.7;
    s.avise = p.x + (VO_RB + VO_RJ) * Math.sin(mieux) + g * RVO.erreur * v / RVO.frappe;
  }
  // Une tête ronde (centre cx, cy, vitesse vx, vy) touche-t-elle la poche ? Si oui, la poche repart dans l'axe tête-poche,
  // avec une part de l'élan de la tête. qui : 0 le joueur, 1 l'automate. Rend vrai si la frappe est de trop (4e touche).
  function touchePoche(s, b, cx, cy, vx, vy, qui) {
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy), r = VO_RB + VO_RJ;
    if (d >= r || s.t - s.tape[qui] < 0.12) return false;
    const nx = d ? dx / d : 0, ny = d ? dy / d : -1;
    if ((b.vx - vx) * nx + (b.vy - vy) * ny >= 0) return false;
    if (s.dernier === qui) s.touches++; else { if (s.dernier >= 0) { s.echange++; s.record = Math.max(s.record, s.echange); } s.dernier = qui; s.touches = 1; }
    const v = elanPoche(s);
    b.vx = nx * v + vx * RVO.elan; b.vy = ny * v + vy * RVO.elan;
    const w = Math.hypot(b.vx, b.vy); if (w > RVO.vmax) { b.vx *= RVO.vmax / w; b.vy *= RVO.vmax / w; }
    b.x = cx + nx * r; b.y = cy + ny * r; b.n++; s.tape[qui] = s.t; if (qui === 0) s.frappes++;
    // Le smash : le joueur frappe en l'air (pieds à plus de RVO.haut du sol) une poche qui est devant lui. Elle part alors tout
    // droit et plus vite, selon l'angle le plus plongeant qui passe encore le pied à perfusion.
    if (qui === 0 && s.y > RVO.haut && nx > 0.15 && b.x < VO_FX) {
      const vs = Math.min(RVO.vmax * 1.25, v * RVO.smash);
      for (let a = 0.7; a > -0.75; a -= 0.05) {
        const sx = Math.cos(a) * vs, sy = Math.sin(a) * vs, tf = (VO_FX - b.x) / sx;
        if (b.y + sy * tf + RVO.g * tf * tf / 2 < VO_SOL - VO_FH - VO_RB - VO_FE - 5) { b.vx = sx; b.vy = sy; s.smashT = s.t; s.smashs++; break; }
      }
    }
    return s.touches > RVO.touches;
  }
  function pointVolley(s, pourJoueur, msg) {
    if (pourJoueur) { s.pour++; s.vers = 1; } else { s.contre++; s.vers = -1; }
    s.msg = msg; s.msgT = s.t; s.impact = { x: s.balle.x, y: s.balle.y, t: s.t }; s.balle = null; s.attente = RVO.pause;
  }
  function unPasVolley(s, duree) {
    const dt = VO_PAS;
    s.t += dt;
    if (s.t >= duree) { s.fini = true; return; }
    const x0 = s.x, a0 = s.ax;
    s.x += borne(borne(s.cible, VO_G + VO_RJ, VO_FX - VO_FE - VO_RJ) - s.x, -RVO.main * dt, RVO.main * dt);
    if (s.saut > 0) { s.saut -= dt; if (s.y === 0) { s.vy = RVO.saut; s.saut = 0; } }
    if (s.y > 0 || s.vy > 0) { s.y += s.vy * dt; s.vy -= RVO.poids * dt; if (s.y <= 0) { s.y = 0; s.vy = 0; } }
    automateVolley(s);
    s.ax += borne(borne(s.avise, VO_FX + VO_FE + VO_RJ, VO_D - VO_RJ) - s.ax, -RVO.robot * dt, RVO.robot * dt);
    const b = s.balle;
    if (!b) {
      s.attente -= dt;
      // Mise en jeu : la poche est lâchée du plafond, du côté de celui qui vient de perdre le point,
      // jamais au-dessus de la place de départ du joueur (un joueur qui ne fait rien ne renvoie rien).
      if (s.attente <= 0) { s.balle = { x: 180 + s.vers * (48 + s.h() * 57), y: VO_HAUT + 40, vx: -s.vers * s.h() * 30, vy: 0, tour: 0, n: 0 }; s.echange = 0; s.dernier = -1; s.touches = 0; }
      return;
    }
    volPoche(b, dt); b.tour += dt * b.vx / 90;
    if (touchePoche(s, b, s.x, VO_SOL - VO_TETE - s.y, (s.x - x0) / dt, -s.vy, 0)) pointVolley(s, false, "Quatre touches : faute…");
    else if (touchePoche(s, b, s.ax, VO_SOL - VO_TETE, (s.ax - a0) / dt, 0, 1)) pointVolley(s, true, "Faute de l'automate !");
    else if (b.y + VO_RB >= VO_SOL) { if (b.x < VO_FX) pointVolley(s, false, "Poche à terre…"); else pointVolley(s, true, "Poche livrée !"); }
  }
  // Pas fixe, comme le tennis : la physique avance par tranches de 1/240 s quel que soit le rythme d'affichage.
  function pasVolley(s, dt, duree) { s.acc += dt; while (s.acc >= VO_PAS && !s.fini) { s.acc -= VO_PAS; unPasVolley(s, duree); } }
  // La note : la part des points gagnés, ramenée sur 10.
  const noteVolley = s => s.pour + s.contre ? Math.round(10 * s.pour / (s.pour + s.contre)) : 0;

  /* ----- Le volley des poches : dessin et commandes (navigateur seulement) ----- */
  function volley(el, opt) {
    const duree = opt.duree || 60, { cv, ctx, xDe, liberer } = monter(el, VO_H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le volley des poches. Glissez le doigt, bougez la souris ou utilisez les flèches gauche et droite pour vous déplacer ; touchez l'écran, cliquez ou appuyez sur Espace pour sauter. Renvoyez la poche par-dessus le pied à perfusion sans qu'elle touche le sol, en trois touches au plus. Frappée en l'air, la poche part en smash.");
    const s = creerVolley(), media = q => typeof matchMedia === "function" && matchMedia(q).matches;
    const tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    const XMIN = VO_G + VO_RJ, XMAX = VO_FX - VO_FE - VO_RJ, PALE = "rgba(38,7,109,.5)";
    let clos = false, minuterie = 0, gauche = false, droite = false, pilote = null;
    // La poche porte le logo de la pharmacotechnie sur son étiquette ; tant que l'image n'est pas là (ou si elle manque), l'étiquette reste vierge.
    const logo = new Image(); logo.src = opt.logo || api._logo;
    const viser = e => { s.cible = borne(xDe(e), XMIN, XMAX); };
    // Tout appui fait sauter. Au doigt, le premier doigt posé dirige ; un autre doigt (l'autre pouce) ne fait que sauter.
    const appui = e => {
      e.preventDefault(); cv.focus({ preventScroll: true });
      if (e.pointerType === "mouse") viser(e);
      else if (pilote === null) { pilote = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (_) { } viser(e); }
      s.saut = 0.12;
    };
    const glisse = e => { if (e.pointerType === "mouse" || e.pointerId === pilote) { e.preventDefault(); viser(e); } };
    const releve = e => { if (e.pointerId === pilote) pilote = null; };
    const touche = (e, v) => {
      const g = e.key === "ArrowLeft", d = e.key === "ArrowRight", h = e.key === "ArrowUp" || e.key === " " || e.key === "Spacebar";
      if (!g && !d && !h) return;
      if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || ""))) return;
      if (v) e.preventDefault();
      if (g) gauche = v; else if (d) droite = v; else if (v && !e.repeat) s.saut = 0.12;
    };
    const enfonce = e => touche(e, true), leve = e => touche(e, false), lache = () => { gauche = droite = false; pilote = null; }, menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", releve); cv.addEventListener("pointercancel", releve); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", releve); cv.removeEventListener("pointercancel", releve); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
    };
    // Le regard : les pupilles suivent la poche.
    const regard = (x, y, k) => { const b = s.balle; if (!b) return [0, 0]; const d = Math.hypot(b.x - x, b.y - y) || 1; return [(b.x - x) / d * k, (b.y - y) / d * k]; };
    // Le préparateur : charlotte, masque et blouse. Sa tête (le cercle de rayon VO_RJ) est ce qui frappe la poche.
    function preparateur(x, sol, vif) {
      const cy = sol - VO_TETE, [ex, ey] = regard(x, cy, 2.2);
      trait(ctx, 2.4);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 9, sol - 5, 7, 5, 2); ctx.roundRect(x + 2, sol - 5, 7, 5, 2); ctx.fill();
      ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(x - 11, sol - 20, 22, 17, [7, 7, 3, 3]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = vif ? Y : C; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(x - 10, cy + 5, 20, 9, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x - 6 + ex, cy - 1 + ey, 2.3, 0, 6.3); ctx.arc(x + 6 + ex, cy - 1 + ey, 2.3, 0, 6.3); ctx.fill();
    }
    // L'automate : un chariot à roulettes coiffé d'une cloche, avec un seul œil (son objectif).
    function automate(x, vif) {
      const cy = VO_SOL - VO_TETE, [ex, ey] = regard(x, cy, 3.5);
      trait(ctx, 2.4);
      ctx.beginPath(); ctx.moveTo(x, cy - VO_RJ); ctx.lineTo(x, cy - VO_RJ - 7); ctx.stroke();
      ctx.fillStyle = s.t < s.aquand && s.balle ? G : O; ctx.beginPath(); ctx.arc(x, cy - VO_RJ - 8, 3, 0, 6.3); ctx.fill();
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 14, VO_SOL - 19, 28, 13, 4); ctx.fill();
      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x - 8, VO_SOL - 4.5, 3.5, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 8, VO_SOL - 4.5, 3.5, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = vif ? Y : V; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x - 3, cy - 1, 8.5, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x - 3 + ex, cy - 1 + ey, 4, 0, 6.3); ctx.fill();
    }
    // La poche de perfusion : œillet de suspension en haut, soluté dans le bas, embout en dessous.
    function poche(b) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(calme ? 0 : b.tour);
      trait(ctx, 2.2);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-2.5, 10, 5, 5, 1.5); ctx.fill();
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-9.5, -13, 19, 25, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-9.5, 3, 19, 9, [0, 0, 6, 6]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, -10, 1.5, 0, 6.3); ctx.fill();
      if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.arc(0, -1, 6.6, 0, 6.3); ctx.clip(); ctx.drawImage(logo, -6.6, -7.6, 13.2, 13.2); ctx.restore(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -1, 6.6, 0, 6.3); ctx.stroke(); }
      ctx.restore();
    }
    // Le fond : une salle de sport. Sous les projecteurs, une tribune de cinq gradins de collègues (certains ont gardé leur
    // charlotte), qui se lèvent quand vous marquez ; devant, les panneaux du bord de terrain, puis le sol du terrain. Au milieu,
    // le tableau d'affichage du score, en chiffres à segments (ceux du flipper). Le public est tiré une fois pour toutes.
    const foule = [], PEAUX = ["#F3D2B3", "#E0B48C", "#B98458", "#8A5A3A"], TENUES = [O, P, V, G, B, Y, C, R, "#5B4AA8", "#2F7F86"], CHEVEUX = ["#2B1B12", "#5A3A1E", "#B9772E", "#D9D2C4", "#1A1030"];
    { let gr = 20261219; const al = () => (gr = gr * 16807 % 2147483647) / 2147483647, un = t => t[Math.floor(al() * t.length)];
      for (let r = 0; r < 5; r++) { const e = 0.72 + r * 0.1, pas = 16.5 * e; for (let x = VO_G + 3 + (r % 2) * pas / 2; x < VO_D + 4; x += pas) foule.push({ r, x: x + (al() - 0.5) * 3, e, tenue: un(TENUES), peau: un(PEAUX), cheveux: al() < 0.35 ? B : un(CHEVEUX), ph: al() * 6.3, vif: al() }); } }
    const GRADIN = r => 158 + r * 31 + r * r * 1.2;        // la ligne des épaules du rang r
    function decor() {
      const g0 = VO_G, l = VO_D - VO_G, joie = !clos && s.msg.endsWith("!") && s.t - s.msgT < 1.1 ? Math.sin((s.t - s.msgT) / 1.1 * Math.PI) : 0;
      // La salle : le haut dans l'ombre, deux projecteurs et leur halo.
      let d = ctx.createLinearGradient(0, VO_HAUT, 0, 320); d.addColorStop(0, "#120338"); d.addColorStop(0.45, "#2A1568"); d.addColorStop(1, "#3B2784");
      ctx.fillStyle = d; ctx.fillRect(g0, VO_HAUT, l, VO_SOL - VO_HAUT);
      ctx.strokeStyle = "rgba(255,251,242,.07)"; ctx.lineWidth = 3; ctx.beginPath();                                   // la charpente
      for (let x = g0 - 20; x < VO_D; x += 46) { ctx.moveTo(x, VO_HAUT + 34); ctx.lineTo(x + 23, VO_HAUT + 4); ctx.lineTo(x + 46, VO_HAUT + 34); }
      ctx.moveTo(g0, VO_HAUT + 34); ctx.lineTo(VO_D, VO_HAUT + 34); ctx.stroke();
      for (const x of [46, 314]) {
        d = ctx.createRadialGradient(x, 62, 2, x, 62, 150); d.addColorStop(0, "rgba(255,244,200,.5)"); d.addColorStop(0.25, "rgba(255,244,200,.14)"); d.addColorStop(1, "rgba(255,244,200,0)");
        ctx.fillStyle = d; ctx.fillRect(g0, VO_HAUT, l, 280);
        ctx.fillStyle = "#0D0228"; ctx.beginPath(); ctx.roundRect(x - 13, 50, 26, 12, 3); ctx.fill();
        ctx.fillStyle = "#FFF6D0"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - 8 + i * 8, 58, 2.6, 0, 6.3); ctx.fill(); }
      }
      // La tribune, du fond vers l'avant : le gradin, puis ses spectateurs (épaules, tête, cheveux ou charlotte).
      for (let r = 0; r < 5; r++) {
        const y = GRADIN(r), e = 0.72 + r * 0.1;
        d = ctx.createLinearGradient(0, y - 4, 0, y + 34); d.addColorStop(0, r % 2 ? "#3A2880" : "#33217A"); d.addColorStop(1, "#1C0B4E");
        ctx.fillStyle = d; ctx.fillRect(g0, y - 4 * e, l, 40);
        ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.fillRect(g0, y + 9 * e, l, 1.5);                                 // le nez de marche, éclairé
        for (const p of foule) {
          if (p.r !== r) continue;
          const leve = joie * (0.4 + 0.6 * p.vif), dy = calme ? 0 : -leve * 7 * e + Math.sin(s.t * 1.3 + p.ph) * 0.5, x = p.x, t = y + dy;
          ctx.fillStyle = p.tenue; ctx.beginPath(); ctx.roundRect(x - 6.5 * e, t - 1 * e, 13 * e, 16 * e, [5 * e, 5 * e, 0, 0]); ctx.fill();
          ctx.fillStyle = "rgba(18,3,56,.28)"; ctx.fillRect(x - 6.5 * e, t + 7 * e, 13 * e, 8 * e);                    // l'ombre du rang de devant
          if (leve > 0.35 && !calme) { ctx.strokeStyle = p.tenue; ctx.lineWidth = 2.6 * e; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 5 * e, t + 2 * e); ctx.lineTo(x - 8 * e, t - 9 * e * leve); ctx.moveTo(x + 5 * e, t + 2 * e); ctx.lineTo(x + 8 * e, t - 9 * e * leve); ctx.stroke(); }
          ctx.fillStyle = p.peau; ctx.beginPath(); ctx.arc(x, t - 5.5 * e, 4.6 * e, 0, 6.3); ctx.fill();
          ctx.fillStyle = p.cheveux; ctx.beginPath(); ctx.arc(x, t - 6.3 * e, 4.8 * e, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.arc(x - 1.6 * e, t - 7 * e, 1.5 * e, 0, 6.3); ctx.fill();   // le reflet des projecteurs
        }
      }
      // Le voile : la tribune recule dans la pénombre, pour que la poche et les joueurs se détachent.
      d = ctx.createLinearGradient(0, 130, 0, 326); d.addColorStop(0, "rgba(18,3,56,.5)"); d.addColorStop(1, "rgba(18,3,56,.2)");
      ctx.fillStyle = d; ctx.fillRect(g0, 130, l, 196);
      // Les panneaux du bord de terrain.
      const PANNEAUX = [["PHARMACOTECHNIE", C], ["ZÉRO POCHE À TERRE", Y], ["LOT LIBÉRÉ", B]];
      ctx.fillStyle = "#0D0228"; ctx.fillRect(g0, 322, l, 34);
      PANNEAUX.forEach(([mot, coul], i) => {
        const x = g0 + 2 + i * (l - 4) / 3, w = (l - 4) / 3 - 2;
        d = ctx.createLinearGradient(0, 325, 0, 353); d.addColorStop(0, coul); d.addColorStop(1, "rgba(38,7,109,.35)");
        ctx.fillStyle = coul; ctx.fillRect(x, 325, w, 28); ctx.fillStyle = d; ctx.fillRect(x, 339, w, 14);
        texte(ctx, mot, x + w / 2, 339.5, 8.5, N);
      });
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(g0, 322, l, 1.5);
      // Le sol du terrain, vu de trois quarts : il fuit vers le fond, avec le reflet des projecteurs.
      d = ctx.createLinearGradient(0, 356, 0, VO_H); d.addColorStop(0, "#2C6E96"); d.addColorStop(0.3, "#3F8FB8"); d.addColorStop(1, "#63AFD6");
      ctx.fillStyle = d; ctx.fillRect(g0, 356, l, VO_H - 356);
      d = ctx.createLinearGradient(0, 356, 0, 372); d.addColorStop(0, "rgba(13,2,40,.45)"); d.addColorStop(1, "rgba(13,2,40,0)");
      ctx.fillStyle = d; ctx.fillRect(g0, 356, l, 16);                                                                // l'ombre des panneaux
      for (const x of [70, 290]) { d = ctx.createRadialGradient(x, 400, 2, x, 400, 70); d.addColorStop(0, "rgba(255,255,255,.22)"); d.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = d; ctx.save(); ctx.translate(0, 400); ctx.scale(1, 0.35); ctx.translate(0, -400); ctx.fillRect(g0, 200, l, 400); ctx.restore(); }
      ctx.fillStyle = "rgba(255,251,242,.85)"; ctx.fillRect(g0, 366, l, 2); ctx.fillRect(g0, VO_SOL, l, 3);           // les lignes du terrain
      ctx.fillStyle = "rgba(255,251,242,.5)"; ctx.beginPath(); ctx.moveTo(VO_FX - 1.5, 367); ctx.lineTo(VO_FX + 1.5, 367); ctx.lineTo(VO_FX + 2.5, VO_SOL); ctx.lineTo(VO_FX - 2.5, VO_SOL); ctx.fill();
      texte(ctx, "LE SOL N'EST PAS UNE ÉTAGÈRE", 180, VO_SOL + 31, 11, "rgba(255,251,242,.6)");
      // Le tableau d'affichage, pendu au plafond.
      ctx.strokeStyle = "#0D0228"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(122, VO_HAUT); ctx.lineTo(122, 56); ctx.moveTo(238, VO_HAUT); ctx.lineTo(238, 56); ctx.stroke();
      ctx.fillStyle = "#0D0228"; ctx.beginPath(); ctx.roundRect(84, 54, 192, 66, 10); ctx.fill();
      ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(88.5, 58.5, 183, 57, 7); ctx.stroke();
      texte(ctx, "VOUS", 133, 69, 9, C); texte(ctx, "AUTOMATE", 227, 69, 9, C);
      const deux = (x, n, coul) => { const m = Math.min(99, n); chiffre(ctx, x - 18, 79, 15, 28, m > 9 ? Math.floor(m / 10) : -1, coul); chiffre(ctx, x + 3, 79, 15, 28, m % 10, coul); };
      deux(133, s.pour, s.msg.endsWith("!") && s.t - s.msgT < 1 ? Y : O); deux(227, s.contre, !s.msg.endsWith("!") && s.t - s.msgT < 1 ? Y : V);
      ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(180, 87, 2, 0, 6.3); ctx.arc(180, 99, 2, 0, 6.3); ctx.fill();
    }
    function dessiner() {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, VO_H);
      decor();
      // L'ombre de la poche aide à juger où elle retombe.
      const b = s.balle;
      if (b) { const k = 1 - (VO_SOL - b.y) / (VO_SOL - VO_HAUT) * 0.6; ctx.fillStyle = "rgba(13,2,40,.35)"; ctx.beginPath(); ctx.ellipse(b.x, VO_SOL + 6, 13 * k, 3.5 * k, 0, 0, 6.3); ctx.fill(); }
      // Le filet : un pied à perfusion.
      trait(ctx, 2.4); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(VO_FX - 17, VO_SOL - 5, 34, 6, 3); ctx.fill();
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(VO_FX - VO_FE, VO_SOL - VO_FH - VO_FE, VO_FE * 2, VO_FH + VO_FE, VO_FE); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = C; ctx.beginPath(); ctx.arc(VO_FX - 9, VO_SOL - VO_FH + 5, 5, 0.2, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(VO_FX + 9, VO_SOL - VO_FH + 5, 5, 0, Math.PI - 0.2); ctx.stroke();
      const vifJ = s.t - s.tape[0] < 0.12, vifA = s.t - s.tape[1] < 0.12;
      automate(s.ax, vifA);
      preparateur(s.x, VO_SOL - s.y, vifJ);
      // Les touches du joueur : trois pastilles au-dessus de sa tête, qui s'allument à chaque frappe.
      if (b && s.dernier === 0) for (let i = 0; i < RVO.touches; i++) { trait(ctx, 1.6); ctx.fillStyle = i < s.touches ? (s.touches >= RVO.touches ? R : O) : C; ctx.beginPath(); ctx.arc(s.x - 9 + i * 9, VO_SOL - s.y - VO_TETE - VO_RJ - 9, 3.2, 0, 6.3); ctx.fill(); ctx.stroke(); }
      if (b && s.t - s.smashT < 0.45) {
        if (!calme) { ctx.strokeStyle = "rgba(236,119,57," + (0.75 * (1 - (s.t - s.smashT) / 0.45)).toFixed(2) + ")"; ctx.lineWidth = 9; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.07, b.y - b.vy * 0.07); ctx.stroke(); }
        texte(ctx, "SMASH !", 97, 146, 20, O);
      }
      if (b) poche(b);
      else if (s.impact && s.t - s.impact.t < 0.7) {
        // La poche à terre, et l'onde de sa chute.
        const u = (s.t - s.impact.t) / 0.7;
        poche({ x: s.impact.x, y: VO_SOL - 9, tour: 1.57 });
        if (!calme) { ctx.strokeStyle = "rgba(38,7,109," + (0.5 * (1 - u)).toFixed(2) + ")"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(s.impact.x, VO_SOL + 4, 14 + 26 * u, 4 + 5 * u, 0, 0, 6.3); ctx.stroke(); }
      } else if (!clos && s.t - s.msgT >= 1) texte(ctx, "Nouvelle poche…", 180, 140, 14, "rgba(255,251,242,.85)");
      if (s.t < 5 && !clos) {
        ctx.globalAlpha = Math.min(1, 5 - s.t) * 0.92;
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(42, 196, 276, 48, 14); ctx.fill();
        texte(ctx, tactile ? "Glissez le doigt pour vous déplacer" : "Souris ou flèches ◀ ▶ pour vous déplacer", 180, 211, 13, Y);
        texte(ctx, tactile ? "Touchez pour sauter : en l'air, smash !" : "Clic ou Espace pour sauter : en l'air, smash !", 180, 229, 13, Y);
        ctx.globalAlpha = 1;
      }
      const n = noteVolley(s);
      bandeau(ctx, "Vous " + s.pour + " · Automate " + s.contre + " · " + n + "/10", duree - s.t, duree);
      if (!clos && s.t - s.msgT < 1) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(50, 130, 260, 40, 14); ctx.fill(); texte(ctx, s.msg, 180, 151, 17, s.msg.endsWith("!") ? Y : P); }
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 170, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 210, 40, Y); texte(ctx, s.pour + " gagnés sur " + (s.pour + s.contre) + " joués", 180, 252, 16, C); }
    }
    const arret = boucle(dt => {
      if (!clos) {
        if (gauche !== droite) s.cible = borne(s.x + (gauche ? -1 : 1) * RVO.clavier * dt, XMIN, XMAX);
        // Vibrations : l'état est comparé avant et après le pas, le cœur n'en sait rien.
        const vPour = s.pour, vContre = s.contre, vFrappes = s.frappes, vSmashs = s.smashs;
        pasVolley(s, dt, duree);
        if (s.pour > vPour) vib(s.t - s.smashT < 1.5 ? "bravo" : "ok");                              // point gagné ; sur un smash : exploit
        else if (s.contre > vContre) vib("rate");                                                    // point perdu
        else if (s.smashs > vSmashs) vib("coup");                                                    // smash
        else if (s.frappes > vFrappes) vib("tic");                                                   // frappe du joueur
        if (s.fini) {
          clos = true; lache();
          const n = noteVolley(s), joues = s.pour + s.contre, pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.pour, "point gagné", "points gagnés") + " sur " + pl(joues, "joué", "joués") + " contre l'automate : " + n + " sur 10 (la note est la part des points gagnés).";
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, joues ? Math.round(100 * s.pour / joues) * 100 + Math.min(99, s.pour) : 0, [[s.pour + "/" + joues, s.pour > 1 ? "points gagnés" : "point gagné"], [s.smashs, s.smashs > 1 ? "smashs" : "smash"], [s.frappes, s.frappes > 1 ? "frappes" : "frappe"], [s.record, s.record > 1 ? "renvois d'affilée" : "renvoi d'affilée"]]); }, 1300);
        }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  api.volley = volley;
  Object.assign(api._coeur, { REGL_VOLLEY: RVO, creerVolley, pasVolley, noteVolley, prevoirPoche, VO: { RB: VO_RB, RJ: VO_RJ, G: VO_G, D: VO_D, SOL: VO_SOL, HAUT: VO_HAUT, FX: VO_FX, FE: VO_FE, FH: VO_FH, TETE: VO_TETE, H: VO_H } });
  /* ----- Fin [volley] ----- */

  /* ----- Repère [haies] : le saut de haies ----- */
  /* Le sprint du couloir : une livraison urgente à porter au bout du couloir de la ZAC. Le préparateur court tout seul ;
     un seul bouton pour sauter (appui bref : petit saut, appui maintenu : grand saut). Une chute fait perdre du temps et l'élan,
     pas la partie. Le score brut est l'avance prise, en décimètres, sur un coureur témoin qui ne sauterait jamais : sans rien
     faire, on finit à sa hauteur, donc à 0. */
  // Le cœur. Distances en px (HA_M px pour un mètre), hauteurs comptées depuis le sol.
  const RH = { v0: 190, vmax: 285, acc: 7, g: 1800, saut: 420, seuil: 0.14, tenue: 0.34, gTenu: 150, chute: 0.8, tampon: 0.08, salto: 0.28, gain: 12, sur: 30, ecart: 270, serre: 60, flou: 120, double: 175, plein: 9000, palier: 0.55 };
  const HA_PAS = 1 / 120, HA_M = 25, HA_DEMI = 7, HA_TAILLE = 78;
  // w : longueur, h : hauteur à franchir ; grand : demande un grand saut ; sol : ne gêne que les pieds posés ; bas : hauteur libre sous un portique.
  const HA_TYPES = { carton: { w: 26, h: 24 }, bidon: { w: 22, h: 28 }, chariot: { w: 54, h: 38, grand: 1 }, flaque: { w: 84, h: 1, sol: 1, grand: 1 }, portique: { w: 26, h: 24, bas: 134 } };
  // Même couloir pour tout le monde : le hasard est tiré d'une graine fixe. Les obstacles se resserrent avec la distance.
  function parcoursHaies(graine, longueur) {
    let a = graine || 20261224;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const L = [], vus = {}, debut = ["carton", "carton", "bidon", "flaque", "carton", "chariot", "bidon", "flaque", "chariot"];
    const poser = (k, x) => { const o = Object.assign({ k, x }, HA_TYPES[k]); vus[k] = (vus[k] || 0) + 1; if ((o.grand || o.bas) && vus[k] <= 2) o.aide = true; L.push(o); return x + o.w; };
    let x = 430;
    while (x < longueur) {
      const prog = Math.min(1, x / RH.plein), r = h();
      let k = debut[L.length];
      if (!k) k = r < 0.2 ? "carton" : r < 0.36 ? "bidon" : r < 0.55 ? "flaque" : r < 0.74 ? "chariot" : r < 0.88 ? "double" : "portique";
      if (k === "double") { poser("carton", x); x = poser(h() < 0.5 ? "carton" : "bidon", x + RH.double); }
      else x = poser(k, x);
      x += RH.ecart - RH.serre * prog + h() * RH.flou;
    }
    return L;
  }
  // Le coureur témoin : la même course sans jamais sauter (il percute tout). temoin[i] est sa position après i pas.
  const HA_TEMOINS = {};
  function temoinHaies(graine, duree) {
    const cle = (graine || 0) + ":" + duree + ":" + JSON.stringify(RH);
    if (!HA_TEMOINS[cle]) { const s = creerHaies(graine, duree, true), T = [0]; while (!s.fini) { unPasHaies(s, duree); T.push(s.x); } HA_TEMOINS[cle] = T; }
    return HA_TEMOINS[cle];
  }
  function creerHaies(graine, duree, seul) {
    return { temoin: seul ? null : temoinHaies(graine, duree || 50), pas: 0, t: 0, x: 0, y: 0, vy: 0, v: RH.v0, elan: 0, sol: true, tenu: false, lache: true, grand: false, demande: -1, tSaut: -9, tSalto: -9, tVide: -9, arret: 0, tChute: -9, dernier: null,
      file: parcoursHaies(graine, (RH.vmax + RH.sur) * (duree || 50) + 500), suivant: 0, francs: 0, chutes: 0, sauts: 0, salto: null, saltos: 0, fini: false };
  }
  // Le bouton : enfoncé (true) ou relâché (false). Un appui juste avant de toucher le sol est gardé en mémoire un instant.
  // Un second appui en plein saut lance un salto, s'il reste assez de temps de vol pour le boucler (RH.salto). La trajectoire ne
  // change pas ; à la réception, le salto donne de l'élan (RH.gain), jusqu'à RH.sur au-delà de la vitesse de croisière, mais
  // seulement s'il a passé un obstacle : un salto dans le vide est gratuit, pour que l'appui au hasard ne rapporte rien.
  function appuiHaies(s, on) {
    s.tenu = !!on; if (!on) return;
    s.demande = s.t;
    if (!s.sol && !s.salto && s.arret <= 0) {
      const reste = (s.vy + Math.sqrt(s.vy * s.vy + 2 * RH.g * s.y)) / RH.g;
      if (reste >= RH.salto) s.salto = { t0: s.t, d: RH.salto };
    }
  }
  function unPasHaies(s, duree) {
    s.t += HA_PAS; s.pas++;
    if (s.t >= duree) { s.fini = true; return; }
    if (s.arret > 0) { s.arret -= HA_PAS; s.demande = -1; return; }             // à terre : le temps de se relever
    s.elan = Math.max(s.elan, Math.min(RH.vmax - RH.v0, s.elan + RH.acc * HA_PAS)); s.v = RH.v0 + s.elan;
    s.x += s.v * HA_PAS;
    if (s.sol && s.demande >= 0 && s.t - s.demande <= RH.tampon) { s.sol = false; s.vy = RH.saut; s.tSaut = s.t; s.xSaut = s.x; s.demande = -1; s.lache = false; s.grand = false; s.sauts++; }
    if (!s.sol) {
      const ts = s.t - s.tSaut;
      if (!s.tenu) s.lache = true;
      const plane = !s.lache && ts >= RH.seuil && ts < RH.tenue;                // bouton tenu : le saut s'allonge
      if (plane) s.grand = true;
      s.vy -= (plane ? RH.gTenu : RH.g) * HA_PAS; s.y += s.vy * HA_PAS;
      if (s.y <= 0) { s.y = 0; s.vy = 0; s.sol = true; if (s.salto) { s.saltos++; if (s.file.slice(Math.max(0, s.suivant - 2), s.suivant + 1).some(o => !o.touche && o.x >= s.xSaut && o.x + o.w <= s.x + HA_DEMI)) { s.tSalto = s.t; s.elan = Math.min(RH.vmax - RH.v0 + RH.sur, s.elan + RH.gain); } else s.tVide = s.t; } s.salto = null; }
    }
    let o = s.file[s.suivant];
    while (o && o.x + o.w < s.x - HA_DEMI) { if (!o.touche) s.francs++; o = s.file[++s.suivant]; }
    if (!o || o.touche) return;
    const d = o.sol ? 0 : HA_DEMI;
    if (o.x < s.x + d && o.x + o.w > s.x - d && (s.y < o.h || (o.bas && s.y + HA_TAILLE > o.bas))) {
      o.touche = true; o.tete = !(s.y < o.h); s.dernier = o; s.chutes++; s.tChute = s.t; s.arret = RH.chute; s.elan = 0; s.v = 0; s.y = 0; s.vy = 0; s.sol = true; s.demande = -1; s.salto = null;
    }
  }
  function pasHaies(s, dt, duree) { s.acc = (s.acc || 0) + dt; while (s.acc >= HA_PAS && !s.fini) { s.acc -= HA_PAS; unPasHaies(s, duree); } }
  const metresHaies = s => s.x / HA_M;
  // L'avance sur le témoin, en mètres : 0 tant qu'on n'a pas sauté, et jamais négative.
  const avanceHaies = s => s.sauts && s.temoin ? Math.max(0, s.x - s.temoin[Math.min(s.pas, s.temoin.length - 1)]) / HA_M : 0;
  // La note suit l'avance gagnée par seconde de course : un point par tranche de RH.palier (en m/s), arrondi au plus proche.
  const noteHaies = (s, duree) => borne(Math.round(avanceHaies(s) / duree / RH.palier), 0, 10);
  const brutHaies = s => Math.round(avanceHaies(s) * 10);

  // Le dessin et les commandes. Le coureur reste à HA_XJ et le couloir défile ; en mouvement réduit, le décor ne défile pas
  // (mur et sol unis), le coureur ne s'agite pas et seuls les obstacles avancent.
  const HA_H = 330, HA_SOL = 262, HA_XJ = 78, HA_HAUT = 66;
  const HA_PORTES = ["ONCO", "HÉMATO", "GASTRO", "PNEUMO"];   // les services à livrer, sur les pancartes des portes
  // Les affiches du couloir : un jeu de société, une consigne de bonnes pratiques. [dessin, couleur du fond, trois lignes]
  const HA_AFFICHES = [["de", O, "ON NE JOUE", "PAS LES DOSES", "AUX DÉS"], ["meeple", B, "MEEPLE", "EN CHARLOTTE,", "MEEPLE ADMIS"], ["cartes", P, "PAS DE BLUFF", "À LA", "LIBÉRATION"],
    ["pion", G, "ÉCHEC ET MAT", "AUX GERMES", "EN 3 COUPS"], ["sablier", Y, "LE SABLIER", "N'EST PAS UN", "CHRONO VALIDÉ"], ["domino", V, "DOUBLE SIX ?", "DOUBLE", "CONTRÔLE !"]];
  const HA_MOTS = { carton: "Carton renversé !", bidon: "Aïe, le bidon !", chariot: "Chariot percuté !", flaque: "Ça glisse !", portique: "Carton renversé !" };
  function haies(el, opt) {
    const duree = opt.duree || 50, { cv, ctx, liberer } = monter(el, HA_H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le sprint du couloir. Le préparateur court tout seul : touchez, cliquez ou appuyez sur Espace pour sauter les obstacles. Appui bref : petit saut. Appui maintenu : grand saut. Un second appui en plein saut : un salto, qui donne de l'élan s'il passe un obstacle.");
    const media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    const s = creerHaies(0, duree);
    if (opt.essai) opt.essai(s);                                                                       // pour le banc d'essai : l'état du jeu
    let clos = false, minuterie = 0;
    const logo = new Image(); logo.src = opt.logo || "img/logo-pharmacotechnie.webp";               // le logo de l'unité, sur le colis
    // Sur téléphone, un appui long (le grand saut) ou un double appui (le salto) ne doit ouvrir ni sélection de texte, ni menu
    // « copier / coller », ni loupe : rien n'est sélectionnable dans la zone de jeu tant que la partie dure, et le geste par défaut du doigt est annulé.
    const STYLES = ["userSelect", "webkitUserSelect", "webkitTouchCallout", "webkitTapHighlightColor"], avantStyles = STYLES.map(k => el.style[k]);
    for (const k of STYLES) cv.style[k] = el.style[k] = k === "webkitTapHighlightColor" ? "transparent" : "none";
    const rien = e => e.preventDefault(), deselect = () => { try { const sel = window.getSelection && window.getSelection(); if (sel && sel.rangeCount) sel.removeAllRanges(); } catch (_) { } };
    const appui = e => { e.preventDefault(); deselect(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } appuiHaies(s, true); };
    const lache = () => appuiHaies(s, false);
    const clavier = (e, v) => {
      if (e.key !== " " && e.key !== "Spacebar" && e.key !== "ArrowUp") return;
      if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""))) return;
      if (v) { e.preventDefault(); if (e.repeat) return; }
      appuiHaies(s, v);
    };
    const enfonce = e => clavier(e, true), leve = e => clavier(e, false), menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("contextmenu", menu);
    cv.addEventListener("touchstart", rien, { passive: false }); cv.addEventListener("touchend", rien, { passive: false }); cv.addEventListener("selectstart", rien); cv.addEventListener("dblclick", rien);
    window.addEventListener("pointerup", lache); window.addEventListener("pointercancel", lache);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("contextmenu", menu);
      cv.removeEventListener("touchstart", rien); cv.removeEventListener("touchend", rien); cv.removeEventListener("selectstart", rien); cv.removeEventListener("dblclick", rien);
      STYLES.forEach((k, i) => { el.style[k] = avantStyles[i]; });
      window.removeEventListener("pointerup", lache); window.removeEventListener("pointercancel", lache);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
    };
    const boite = (x, y, w, h, r, coul) => { ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke(); };
    const pastille = (t, x, y, coul) => { ctx.font = "800 9px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(t).width + 14; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 8, w, 16, 8); ctx.fill(); texte(ctx, t, x, y + 0.5, 9, coul || Y); };
    function decor(cam) {
      ctx.fillStyle = "#EDEAF6"; ctx.fillRect(0, 39, W, HA_SOL - 39);                                  // le mur
      ctx.fillStyle = "#D9D2EE"; ctx.fillRect(0, 39, W, HA_HAUT - 39);                                  // le faux plafond
      ctx.fillStyle = "rgba(185,166,240,.32)"; ctx.fillRect(0, HA_SOL - 44, W, 44);                     // le soubassement
      ctx.fillStyle = "#F7E7B8"; ctx.fillRect(0, HA_SOL, W, HA_H - HA_SOL);                             // le sol
      if (!calme) {
        ctx.strokeStyle = "rgba(38,7,109,.1)"; ctx.lineWidth = 2;                                       // les joints du sol
        for (let x = -((cam % 60) + 60) % 60; x < W + 40; x += 60) { ctx.beginPath(); ctx.moveTo(x, HA_SOL); ctx.lineTo(x - 26, HA_H); ctx.stroke(); }
        for (let i = Math.floor((cam - 80) / 190); i * 190 < cam + W; i++) { trait(ctx, 2); boite(i * 190 + 40 - cam, 47, 62, 9, 4, C); }   // les néons
        for (let i = Math.max(0, Math.floor((cam - 380) / 560)); i * 560 + 300 < cam + W; i++) {       // les portes
          const x = i * 560 + 300 - cam;
          trait(ctx, 2.6); boite(x, HA_SOL - 120, 64, 120, [6, 6, 0, 0], i % 2 ? P : B);
          boite(x + 20, HA_SOL - 98, 24, 24, 12, C); ctx.fillStyle = N; ctx.fillRect(x + 52, HA_SOL - 62, 5, 14);
          trait(ctx, 2.4); boite(x - 6, HA_SOL - 146, 76, 20, 5, C); texte(ctx, HA_PORTES[i % HA_PORTES.length], x + 32, HA_SOL - 135.5, 12, N);   // la pancarte du service
        }
        for (let i = Math.max(0, Math.floor((cam - 100) / 560)); i * 560 + 20 < cam + W; i++) affiche(HA_AFFICHES[i % HA_AFFICHES.length], i * 560 + 14 - cam, 94);
        for (let i = Math.max(1, Math.floor(cam / (50 * HA_M))); i * 50 * HA_M < cam + W + 40; i++) {   // un repère tous les 50 m
          const x = i * 50 * HA_M - cam;
          ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, HA_SOL + 4); ctx.lineTo(x - 22, HA_H - 6); ctx.stroke();
          texte(ctx, i * 50 + " m", x + 6, HA_SOL + 16, 11, "rgba(38,7,109,.5)", "left");
        }
      }
      ctx.strokeStyle = "rgba(38,7,109,.25)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, HA_SOL - 44); ctx.lineTo(W, HA_SOL - 44); ctx.moveTo(0, HA_HAUT); ctx.lineTo(W, HA_HAUT); ctx.stroke();
      trait(ctx, 3); ctx.beginPath(); ctx.moveTo(0, HA_SOL); ctx.lineTo(W, HA_SOL); ctx.stroke();
    }
    function affiche(a, x, y) {
      trait(ctx, 2.2); boite(x, y, 76, 76, 3, C);
      ctx.fillStyle = a[1]; ctx.fillRect(x + 4, y + 4, 68, 36);
      const cx = x + 38, cy = y + 22;
      trait(ctx, 2);
      if (a[0] === "de") { boite(cx - 11, cy - 11, 22, 22, 5, C); ctx.fillStyle = N; for (const [dx, dy] of [[-5, -5], [5, 5], [0, 0], [-5, 5], [5, -5]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 1.9, 0, 6.3); ctx.fill(); } }
      else if (a[0] === "meeple") {
        ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 12, cy + 14); ctx.lineTo(cx - 6, cy + 2); ctx.lineTo(cx - 14, cy - 1); ctx.lineTo(cx - 12, cy - 6); ctx.lineTo(cx - 4, cy - 5); ctx.arc(cx, cy - 8, 5, Math.PI * 0.8, Math.PI * 0.2); ctx.lineTo(cx + 12, cy - 6); ctx.lineTo(cx + 14, cy - 1); ctx.lineTo(cx + 6, cy + 2); ctx.lineTo(cx + 12, cy + 14); ctx.lineTo(cx + 3, cy + 14); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx - 3, cy + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.beginPath(); ctx.arc(cx, cy - 9.5, 6.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();                 // sa charlotte
      } else if (a[0] === "cartes") {
        for (const [r, dx, coul] of [[-0.3, -6, C], [0.25, 6, Y]]) { ctx.save(); ctx.translate(cx + dx, cy); ctx.rotate(r); boite(-8, -12, 16, 24, 3, coul); ctx.fillStyle = R; ctx.beginPath(); ctx.roundRect(-5, -2, 10, 5, 2.5); ctx.fill(); ctx.restore(); }
      } else if (a[0] === "pion") {
        ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(cx - 9, cy + 13); ctx.lineTo(cx - 4, cy - 2); ctx.lineTo(cx + 4, cy - 2); ctx.lineTo(cx + 9, cy + 13); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy - 7, 6, 0, 6.3); ctx.fill(); ctx.stroke();
      } else if (a[0] === "sablier") {
        ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(cx - 9, cy - 13); ctx.lineTo(cx + 9, cy - 13); ctx.lineTo(cx + 1.5, cy); ctx.lineTo(cx + 9, cy + 13); ctx.lineTo(cx - 9, cy + 13); ctx.lineTo(cx - 1.5, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 6, cy + 12); ctx.lineTo(cx, cy + 5); ctx.lineTo(cx + 6, cy + 12); ctx.closePath(); ctx.fill();
      } else {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.2); boite(-17, -9, 34, 18, 3, C); ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
        ctx.fillStyle = N; for (const sx of [-8.5, 8.5]) for (const dx of [-4, 0, 4]) for (const dy of [-4, 4]) { ctx.beginPath(); ctx.arc(sx + dx, dy, 1.4, 0, 6.3); ctx.fill(); }
        ctx.restore();
      }
      for (let i = 0; i < 3; i++) texte(ctx, a[2 + i], cx, y + 48 + i * 9, 7.5, N);
    }
    function carton(x, w, h) {
      boite(x, HA_SOL - h, w, h, 2, "#E0B77A");
      ctx.fillStyle = C; ctx.fillRect(x + w / 2 - 3, HA_SOL - h + 1.2, 6, h - 2.4);
      ctx.fillStyle = N; ctx.fillRect(x + 3, HA_SOL - 8, 6, 2); ctx.fillRect(x + 3, HA_SOL - 5, 4, 2);
    }
    function obstacle(o, x) {
      const renverse = o.touche && !o.tete, k = o.touche ? Math.min(1, (s.t - o.quand) / 0.2) : 0;
      trait(ctx, 2.4);
      if (o.k === "flaque") {
        ctx.fillStyle = "rgba(143,199,232,.9)"; ctx.beginPath(); ctx.ellipse(x + o.w / 2, HA_SOL + 7, o.w / 2, 6, 0, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 16, HA_SOL + 5); ctx.lineTo(x + 34, HA_SOL + 5); ctx.moveTo(x + 46, HA_SOL + 9); ctx.lineTo(x + 60, HA_SOL + 9); ctx.stroke();
        return;
      }
      if (o.bas) {                                                                                     // le rideau du sas, pendu au plafond
        const y = HA_SOL - o.bas - 3, balance = o.tete && !calme ? Math.sin((s.t - o.quand) * 14) * Math.exp(-(s.t - o.quand) * 3) * 0.12 : 0;
        ctx.save(); ctx.translate(x + o.w / 2, HA_HAUT); ctx.rotate(balance);
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-16, y - 26 - HA_HAUT); ctx.moveTo(16, 0); ctx.lineTo(16, y - 26 - HA_HAUT); ctx.stroke();
        boite(-24, y - 26 - HA_HAUT, 48, 26, 4, Y);
        texte(ctx, "SAS", 0, y - 15 - HA_HAUT, 11, N);
        ctx.fillStyle = N; for (let i = -20; i < 20; i += 10) { ctx.beginPath(); ctx.moveTo(i, y - HA_HAUT - 1); ctx.lineTo(i + 5, y - HA_HAUT - 1); ctx.lineTo(i + 8, y - HA_HAUT - 6); ctx.lineTo(i + 3, y - HA_HAUT - 6); ctx.fill(); }
        ctx.restore();
      }
      ctx.save();
      if (renverse) { ctx.translate(x + o.w + (o.k === "chariot" ? 16 * k : 6 * k), HA_SOL); ctx.rotate(o.k === "chariot" ? 0.07 * k : 0.6 * k); ctx.translate(-x - o.w, -HA_SOL); }
      if (o.k === "carton" || o.k === "portique") carton(x, o.w, o.h);
      else if (o.k === "bidon") {
        ctx.fillStyle = N; ctx.fillRect(x + 3, HA_SOL - o.h, 8, 6);
        boite(x, HA_SOL - o.h + 5, o.w, o.h - 5, 5, B);
        trait(ctx, 2); boite(x + 4, HA_SOL - o.h + 12, o.w - 8, 9, 2, C);
        ctx.fillStyle = O; ctx.beginPath(); ctx.arc(x + o.w / 2, HA_SOL - o.h + 17, 2.4, 0, 6.3); ctx.fill();
      } else {                                                                                         // le chariot et ses bacs
        ctx.beginPath(); ctx.moveTo(x + 4, HA_SOL - 10); ctx.lineTo(x + 4, HA_SOL - o.h + 1); ctx.lineTo(x + 10, HA_SOL - o.h + 1); ctx.stroke();
        boite(x + 12, HA_SOL - 25, 17, 13, 2, P); boite(x + 31, HA_SOL - 31, 19, 19, 2, G); boite(x + 14, HA_SOL - o.h + 1, 14, 12, 2, O);
        boite(x + 2, HA_SOL - 13, o.w - 4, 5, 2, V);
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 10, HA_SOL - 4, 4, 0, 6.3); ctx.arc(x + o.w - 10, HA_SOL - 4, 4, 0, 6.3); ctx.fill();
      }
      ctx.restore();
    }
    // Le préparateur en blouse (charlotte, masque, pyjama de bloc, sabots), son colis au logo de l'unité tenu devant lui.
    // Repère local : les pieds à l'origine, la hanche à 34, le sommet de la charlotte à HA_TAILLE. Une jambe = cuisse + tibia.
    let auSol = true, tPose = -9;
    function jambe(a, pli, fond) {
      const kx = Math.sin(a) * 17, ky = -34 + Math.cos(a) * 17, fx = kx + Math.sin(a - pli) * 17, fy = ky + Math.cos(a - pli) * 17;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [coul, w] of [[N, 8.5], [fond, 4.5]]) { ctx.strokeStyle = coul; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke(); }
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(-(a - pli) * 0.6); trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-4, -3.5, 12, 7, [3, 4, 2, 3]); ctx.fill(); ctx.stroke(); ctx.restore();   // le sabot
    }
    function coureur() {
      const tombe = s.arret > 0, vif = s.sol && !tombe && !calme, ph = s.x / 16, tour = s.salto && !calme;
      if (s.sol && !auSol) tPose = s.t; auSol = s.sol;
      // À terre : il bascule en avant, puis se relève juste avant de repartir.
      const k = tombe ? (calme ? 1 : Math.min(1, (s.t - s.tChute) / 0.16) * Math.min(1, s.arret / 0.22)) : 0;
      const pose = vif ? Math.max(0, 1 - (s.t - tPose) / 0.13) : 0;                                      // l'amorti de la réception
      ctx.fillStyle = "rgba(38,7,109,.16)"; ctx.beginPath(); ctx.ellipse(HA_XJ + 2 + 34 * k, HA_SOL + 3, Math.max(8, 20 - s.y / 8) + 14 * k, 4, 0, 0, 6.3); ctx.fill();
      // Les deux jambes : [angle de la cuisse, pli du genou], l'avant du corps vers la droite.
      let J1, J2;
      if (tombe) { J1 = [0.25, 0.5]; J2 = [-0.3, 0.2]; }
      else if (tour) { J1 = [1.25, 1.9]; J2 = [1.05, 1.9]; }                                             // groupé pendant le salto
      else if (!s.sol) {
        const m = borne(s.vy / RH.saut, -1, 1);                                                          // 1 à l'appel, -1 à la réception
        J1 = [0.95 + 0.25 * m, 0.75 + 0.75 * m]; J2 = [-0.55 - 0.3 * m, 0.55 - 0.3 * m];                 // le genou d'attaque monte, la jambe d'appel traîne
      } else if (vif) {
        const f = i => { const p = ph + i * Math.PI; return [0.78 * Math.sin(p), 0.22 + 1.15 * Math.max(0, Math.cos(p)) + 0.5 * pose]; };
        J1 = f(0); J2 = f(1);
      } else { J1 = [0.4, 0.25]; J2 = [-0.4, 0.3]; }
      const bas = j => -34 + Math.cos(j[0]) * 17 + Math.cos(j[0] - j[1]) * 17, leve = s.sol && !tombe ? -Math.max(bas(J1), bas(J2)) - 3.5 : 0;   // le pied le plus bas touche le sol
      ctx.save(); ctx.translate(HA_XJ, HA_SOL - s.y + leve); ctx.rotate(1.35 * k);
      if (tour) { ctx.translate(0, -40); ctx.rotate(6.2832 * Math.min(1, (s.t - s.salto.t0) / s.salto.d)); ctx.translate(0, 40); }   // le salto : un tour complet avant de retomber
      jambe(J2[0], J2[1], V);
      jambe(J1[0], J1[1], B);
      // Le buste penche avec l'élan ; à l'appel il se redresse, à la réception il plonge un peu.
      const penche = calme ? 0.1 : tombe ? 0.1 : !s.sol ? 0.16 - 0.1 * borne(s.vy / RH.saut, -1, 1) : 0.1 + 0.13 * Math.min(1, s.elan / (RH.vmax - RH.v0)) + 0.1 * pose;
      ctx.translate(0, -34); ctx.rotate(penche); ctx.translate(0, 34);
      const pan = vif ? 4 + 3 * Math.sin(ph * 2) : !s.sol ? 6 : 2, hop = vif ? Math.sin(ph * 2) * 1.2 : 0;
      trait(ctx, 2.4);
      ctx.fillStyle = C; ctx.beginPath();                                                                // la blouse, dont le pan vole à l'arrière
      ctx.moveTo(-9, -52); ctx.quadraticCurveTo(-9, -59, -2, -59); ctx.lineTo(5, -59); ctx.quadraticCurveTo(11, -59, 11, -52); ctx.lineTo(11, -27); ctx.lineTo(-6, -25);
      ctx.quadraticCurveTo(-10 - pan, -22, -14 - pan, -27 + pan * 0.4); ctx.quadraticCurveTo(-11, -38, -9, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(7, -58); ctx.lineTo(3, -49); ctx.lineTo(4, -27); ctx.moveTo(-6, -40); ctx.lineTo(0, -40); ctx.lineTo(0, -34); ctx.stroke();   // le revers, la fermeture, la poche
      ctx.fillStyle = O; ctx.fillRect(-4.5, -44, 2, 5);                                                  // le stylo de la poche
      ctx.fillStyle = C; trait(ctx, 2.2); ctx.beginPath(); ctx.roundRect(-1, -64, 7, 7, 2); ctx.fill(); ctx.stroke();   // le cou
      trait(ctx, 2); boite(9, -61 + hop, 25, 23, 3, C);                                                  // le colis, serré contre lui
      if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 11, -60 + hop, 21, 21);
      else { ctx.fillStyle = O; ctx.fillRect(19.5, -56 + hop, 4, 13); ctx.fillRect(15, -51.5 + hop, 13, 4); }
      for (const [coul, w] of [[N, 8], [C, 4.2]]) { ctx.strokeStyle = coul; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(1, -54); ctx.lineTo(6, -43 + hop * 0.5); ctx.lineTo(17, -44 + hop); ctx.stroke(); }   // le bras, coude plié
      trait(ctx, 2); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(18, -44 + hop, 3.6, 0, 6.3); ctx.fill(); ctx.stroke();           // le gant
      trait(ctx, 2.4); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(3, -67, 8.5, 0, 6.3); ctx.fill(); ctx.stroke();                  // la tête
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4, -65); ctx.lineTo(6, -66); ctx.stroke();                                 // l'élastique du masque
      trait(ctx, 1.8); boite(5.5, -68.5, 7.5, 8, 2.5, B);                                                // le masque
      trait(ctx, 2.4); ctx.fillStyle = V; ctx.beginPath(); ctx.ellipse(1, -70.5, 11, 7.5, -0.12, Math.PI * 0.93, Math.PI * 2.07); ctx.closePath(); ctx.fill(); ctx.stroke();   // la charlotte, bouffante
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(7.2, -70.3, 1.4, 0, 6.3); ctx.fill();
      ctx.lineWidth = 1.5; ctx.beginPath();
      if (tombe) { ctx.moveTo(5, -73.5); ctx.lineTo(9.5, -72); } else { ctx.moveTo(5, -72.2); ctx.lineTo(9.5, -73.4); }   // le sourcil : décidé en course, penaud à terre
      ctx.stroke();
      ctx.restore();
      if (tombe && !calme) for (let i = 0; i < 3; i++) { const a = s.t * 7 + i * 2.1; texte(ctx, "✦", HA_XJ + 70 + Math.cos(a) * 14, HA_SOL - 46 + Math.sin(a) * 7, 13, O); }
      if (!calme && !tombe && !s.salto && s.elan > 55) {                                                 // les traits de vitesse
        ctx.strokeStyle = "rgba(38,7,109," + Math.min(0.5, 0.1 + 0.25 * (s.elan - 55) / 40) + ")"; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { const y = HA_SOL - s.y - 20 - i * 18, l = 12 + ((s.t * 9 + i * 1.7) % 1) * 16; ctx.beginPath(); ctx.moveTo(HA_XJ - 26 - l, y); ctx.lineTo(HA_XJ - 26, y); ctx.stroke(); }
      }
    }
    function dessiner() {
      const cam = s.x - HA_XJ, m = Math.floor(metresHaies(s)), n = noteHaies(s, duree);
      const gagne = s.t - s.tSalto, flash = gagne < 0.7 && !clos;                                      // un salto vient de rapporter de l'élan
      decor(cam);
      for (let i = Math.max(0, s.suivant - 2); i < s.file.length; i++) {
        const o = s.file[i], x = o.x - cam;
        if (x > W + 30) break;
        if (o.touche && o.quand === undefined) o.quand = s.t;
        obstacle(o, x);
        if (o.aide && !o.touche && x + o.w > HA_XJ) pastille(o.bas ? "SAUT BREF" : "MAINTENIR", x + o.w / 2, o.bas ? HA_SOL - o.bas - 40 : HA_SOL - 150);
      }
      coureur();
      if (flash) {                                                                                     // le gain se voit sur le coureur : chevrons de vitesse et « + ÉLAN » qui s'envole
        const q = gagne / 0.7;
        ctx.globalAlpha = 1 - q * q;
        if (!calme) { trait(ctx, 4); ctx.strokeStyle = O; for (let i = 0; i < 3; i++) { const x = HA_XJ - 34 - i * 13 - q * 22; ctx.beginPath(); ctx.moveTo(x - 7, HA_SOL - 58); ctx.lineTo(x, HA_SOL - 42); ctx.lineTo(x - 7, HA_SOL - 26); ctx.stroke(); } }
        const y = HA_SOL - 96 - (calme ? 0 : q * 22);
        ctx.fillStyle = Y; trait(ctx, 2.2); ctx.beginPath(); ctx.roundRect(HA_XJ - 26, y - 10, 62, 20, 10); ctx.fill(); ctx.stroke(); texte(ctx, "+ ÉLAN", HA_XJ + 5, y + 0.5, 12, N);
        ctx.globalAlpha = 1;
      }
      texte(ctx, "ÉLAN", 10, HA_H - 12, 9, "rgba(38,7,109,.6)", "left");                                // la jauge d'élan
      if (flash) { ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(36, HA_H - 20, 102, 16, 8); ctx.fill(); trait(ctx, 2); ctx.stroke(); texte(ctx, "+", 126, HA_H - 12, 13, N); }
      ctx.fillStyle = "rgba(38,7,109,.15)"; ctx.beginPath(); ctx.roundRect(40, HA_H - 16, 70, 8, 4); ctx.fill();
      const plein = RH.vmax - RH.v0;
      if (s.elan > plein) { ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(40, HA_H - 16, 70 + 24 * (s.elan - plein) / RH.sur, 8, 4); ctx.fill(); }   // le surplus gagné aux saltos
      ctx.fillStyle = s.arret > 0 ? R : G; ctx.beginPath(); ctx.roundRect(40, HA_H - 16, 4 + 66 * Math.min(1, s.elan / plein), 8, 4); ctx.fill();
      if (s.t < 5.5 && !clos) {
        ctx.globalAlpha = Math.min(1, 5.5 - s.t) * 0.92;
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 282, 332, 26, 13); ctx.fill();
        texte(ctx, tactile ? "Touchez : petit saut · maintenez : grand saut" : "Espace ou clic : petit saut · maintenu : grand saut", 180, 295.5, 12, Y);
        ctx.globalAlpha = 1;
      }
      bandeau(ctx, m + " m · " + s.chutes + (s.chutes > 1 ? " chutes" : " chute") + " · " + n + "/10", duree - s.t, duree);
      const cent = Math.floor(m / 100);
      if (!clos && s.arret > 0 && s.dernier) pastilleGrande(s.dernier.tete ? "Attention la tête !" : HA_MOTS[s.dernier.k], P);
      else if (!clos && (s.salto || gagne < 0.9)) pastilleGrande(s.salto ? "Salto !" : "Salto réussi : + vite !", Y);
      else if (!clos && s.t - s.tVide < 0.9) pastilleGrande("Salto à vide : pas d'élan", P);
      else if (!clos && cent > 0 && metresHaies(s) - cent * 100 < 9) pastilleGrande(cent * 100 + " m !", Y);
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 96, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 136, 40, Y); texte(ctx, m + " m · " + Math.floor(avanceHaies(s)) + " m d'avance", 180, 178, 16, C); }
    }
    function pastilleGrande(t, coul) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(80, 78, 200, 34, 14); ctx.fill(); texte(ctx, t, 180, 96, 16, coul); }
    const arret = boucle(dt => {
      if (!clos) {
        // Vibrations : l'état est comparé avant et après le pas, le cœur n'en sait rien.
        const vSauts = s.sauts, vChutes = s.chutes, vFrancs = s.francs, vSalto = s.tSalto, vCent = Math.floor(metresHaies(s) / 100);
        pasHaies(s, dt, duree);
        if (s.chutes > vChutes) vib("rate");                                                         // chute sur un obstacle
        else if (s.tSalto !== vSalto || Math.floor(metresHaies(s) / 100) > vCent) vib("bravo");      // salto réussi, ou cent mètres de plus
        else if (s.francs > vFrancs) vib("ok");                                                      // obstacle franchi
        else if (s.sauts > vSauts) vib("tic");                                                       // saut
        if (s.fini) {
          clos = true;
          const n = noteHaies(s, duree), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const av = Math.floor(avanceHaies(s)), bilan = Math.floor(metresHaies(s)) + " m parcourus en " + duree + " s, soit " + av + " m d'avance sur un coureur qui ne sauterait jamais, " + pl(s.francs, "obstacle franchi", "obstacles franchis") + ", " + pl(s.chutes, "chute", "chutes") + (s.saltos ? ", " + pl(s.saltos, "salto", "saltos") : "") + " : " + n + " sur 10 (la note suit l'avance).";
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brutHaies(s), [[Math.floor(metresHaies(s)) + " m", "parcourus"], [av + " m", "d'avance"], [s.francs, s.francs > 1 ? "obstacles franchis" : "obstacle franchi"], [s.chutes, s.chutes > 1 ? "chutes" : "chute"]]); }, 1300);
        }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  api.haies = haies;
  Object.assign(api._coeur, { REGL_HAIES: RH, HA_TYPES, HA_M, HA_DEMI, HA_TAILLE, parcoursHaies, creerHaies, appuiHaies, pasHaies, noteHaies, metresHaies, avanceHaies, brutHaies });
  /* ----- Fin [haies] ----- */

  /* ----- Repère [etageres] : le jeu de plateformes ----- */
  /* --- Les étagères de la réserve : le cœur --- */
  // Un rayonnage de cinq niveaux à plat, percés de vides, reliés par des élévateurs à ciseaux. Le préparateur part du sol et va chercher
  // le lot urgent tout en haut ; il le livre, repart d'en bas, et recommence. L'étiqueteuse du dernier rayon lâche des bobines
  // d'étiquettes et des rouleaux de film qui roulent, tombent par les vides et rebondissent sur les montants.
  // Réglages étalonnés par simulation (node outils/etalon-etageres.js) : ils fixent la difficulté.
  const RE = { marche: 104, grimpe: 88, saut: 250, pesanteur: 900, bobine: 96, film: 132, partFilm: 0.3, cadence: 2.3, presse: 1.5, etourdi: 0.8, abri: 1.3, amende: 5, etage: 10, lot: 20, bonus: 10, palier: 50 };
  const E_PAS = 1 / 120, E_XG = 16, E_XD = 344, E_RB = 9, E_PRISE = 12, E_TAMPON = 0.12;
  const E_NIV = [418, 346, 274, 202, 130];                                  // hauteur du plancher de chaque niveau, du sol au dernier rayon
  const E_VIDES = [[], [[16, 52], [308, 344]], [[165, 195]], [[56, 86], [290, 320]], [[196, 226]]];   // les vides de chaque niveau
  const E_ESC = [[130, 230], [84, 276], [110, 250], [150]];                 // les élévateurs qui partent de chaque niveau
  const E_LOT = 306, E_SOURCE = 72, E_MUR = 62, E_DEPART = 180;
  const eVide = (niv, x, marge) => E_VIDES[niv].some(v => x > v[0] + marge && x < v[1] - marge);
  function creerEtageres(graine) {
    let a = graine || 20261222;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { t: 0, acc: 0, h, j: { x: E_DEPART, y: E_NIV[0], vy: 0, niv: 0, bas: 0, etat: "sol", vu: 1, pas: 0 }, cmd: { gx: 0, gy: 0 }, saute: 0, bobines: [], prochaine: 1,
      points: 0, haut: 0, lots: 0, etages: 0, chocs: 0, perdu: 0, touche: false, serie: 0, serieMax: 0, propres: 0, primes: 0, propreT: -9, etourdi: 0, abri: 0, msg: "", msgT: -9, gainT: -9, gain: 0, chocT: -9, livreT: -9, fini: false };
  }
  // Un niveau gagné ne compte qu'une fois par montée : retomber puis remonter ne rapporte rien.
  function eGagner(s) {
    const j = s.j;
    if (j.niv > s.haut) { const k = j.niv - s.haut; s.haut = j.niv; s.etages += k; s.points += k * RE.etage; s.gain = k * RE.etage; s.gainT = s.t; }
  }
  function eBobines(s, dt, duree) {
    s.prochaine -= dt;
    if (s.prochaine <= 0) {
      const film = s.h() < RE.partFilm;
      s.bobines.push({ x: E_SOURCE, y: E_NIV[4] - E_RB, niv: 4, d: 1, v: film ? RE.film : RE.bobine, film, chute: false, vy: 0, tour: 0 });
      s.prochaine = (RE.cadence + (RE.presse - RE.cadence) * s.t / duree) * (0.8 + 0.4 * s.h());   // la cadence monte au fil de la partie
    }
    let partie = false;
    for (const b of s.bobines) {
      if (b.chute) {
        b.vy += RE.pesanteur * dt; b.y += b.vy * dt;
        const sol = E_NIV[b.niv - 1] - E_RB;
        if (b.y >= sol) { b.y = sol; b.niv--; b.chute = false; b.vy = 0; if (s.h() < 0.5) b.d = -b.d; }   // en touchant le rayon, elle repart d'un côté ou de l'autre
        continue;
      }
      b.x += b.d * b.v * dt; b.tour += b.d * b.v * dt / E_RB;
      if (b.x < E_XG + E_RB || b.x > E_XD - E_RB) {
        if (b.niv === 0) { b.partie = partie = true; }                    // au sol, elle finit dans le bac de récupération
        else { b.d = b.x < 180 ? 1 : -1; b.x = b.x < 180 ? E_XG + E_RB : E_XD - E_RB; }
      } else if (eVide(b.niv, b.x, 3)) b.chute = true;
    }
    if (partie) s.bobines = s.bobines.filter(b => !b.partie);
  }
  function unPasEtageres(s, duree) {
    const dt = E_PAS, j = s.j;
    s.t += dt;
    if (s.t >= duree) { s.fini = true; return; }
    if (s.saute > 0) s.saute -= dt;
    if (s.abri > 0) s.abri -= dt;
    if (s.etourdi > 0) s.etourdi -= dt;
    eBobines(s, dt, duree);
    const libre = s.etourdi <= 0, gx = libre ? s.cmd.gx : 0, gy = libre ? s.cmd.gy : 0;
    const marcher = () => { j.x = borne(j.x + gx * RE.marche * dt, (j.y <= E_NIV[4] + 30 ? E_MUR : E_XG) + 8, E_XD - 8); if (gx) { j.vu = gx; j.pas += dt; } };
    if (j.etat === "sol") {
      // L'élévateur se prend en poussant vers le haut (ou vers le bas, du rayon du dessus) quand on est à son pied.
      const liste = gy < 0 ? E_ESC[j.niv] : gy > 0 ? E_ESC[j.niv - 1] : null, ex = liste && liste.find(x => Math.abs(x - j.x) <= E_PRISE);
      if (ex !== undefined && ex !== null) { j.etat = "esc"; j.x = ex; j.bas = gy < 0 ? j.niv : j.niv - 1; }
      else {
        marcher();
        if (libre && s.saute > 0) { s.saute = 0; j.etat = "air"; j.vy = -RE.saut; }
        else if (eVide(j.niv, j.x, 4)) { j.etat = "air"; j.vy = 0; }
        else if (j.niv === 4 && Math.abs(j.x - E_LOT) < 12) {
          // Lot livré : il part par le passe-plat, le préparateur repart d'en bas pour le suivant.
          s.lots++; s.points += RE.lot; s.haut = 0; s.livreT = s.t; s.msg = "Lot urgent livré ! +" + RE.lot; s.msgT = s.t;
          // Livré sans avoir reçu de bobine depuis le départ : un bonus, et la série sans faute s'allonge.
          if (!s.touche) { s.serie++; s.propres++; s.serieMax = Math.max(s.serieMax, s.serie); s.propreT = s.t; s.points += RE.bonus; s.primes += RE.bonus; s.msg = "Sans faute ! +" + (RE.lot + RE.bonus); }
          s.touche = false;
          j.x = E_DEPART; j.y = E_NIV[0]; j.niv = 0; j.vu = 1; s.abri = Math.max(s.abri, 1);
        }
      }
    }
    if (j.etat === "esc") {
      j.y += gy * RE.grimpe * dt; if (gy) j.pas += dt;
      if (j.y <= E_NIV[j.bas + 1]) { j.y = E_NIV[j.bas + 1]; j.niv = j.bas + 1; j.etat = "sol"; eGagner(s); }
      else if (j.y >= E_NIV[j.bas]) { j.y = E_NIV[j.bas]; j.niv = j.bas; j.etat = "sol"; }
    } else if (j.etat === "air") {
      marcher();
      const y0 = j.y;
      j.vy += RE.pesanteur * dt; j.y += j.vy * dt;
      if (j.vy > 0) for (let k = 4; k >= 0; k--) if (y0 < E_NIV[k] && j.y >= E_NIV[k] && !eVide(k, j.x, 4)) { j.y = E_NIV[k]; j.niv = k; j.vy = 0; j.etat = "sol"; eGagner(s); break; }
    }
    // Une bobine reçue : étourdi un instant, une amende au compteur, et la partie continue.
    if (s.abri <= 0) for (const b of s.bobines) {
      if (Math.abs(b.x - j.x) >= 13 || Math.abs(b.y - (j.y - 13)) >= 20) continue;
      const perte = Math.min(RE.amende, s.points);
      s.chocs++; s.touche = true; s.serie = 0; s.points -= perte; s.perdu += perte; s.etourdi = RE.etourdi; s.abri = RE.etourdi + RE.abri; s.chocT = s.t;
      s.msg = (b.film ? "Rouleau de film !" : "Bobine d'étiquettes !") + (perte ? " −" + perte : ""); s.msgT = s.t;
      break;
    }
  }
  function pasEtageres(s, dt, duree) { s.acc += dt; while (s.acc >= E_PAS && !s.fini) { s.acc -= E_PAS; unPasEtageres(s, duree); } }
  const noteEtageres = s => Math.min(10, Math.floor(s.points / RE.palier));

  /* --- Les étagères de la réserve : dessin et commandes --- */
  function etageres(el, opt) {
    const duree = opt.duree || 60, HE = 540, { cv, ctx, liberer } = monter(el, HE);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Les étagères de la réserve. Flèches ou Z, Q, S, D pour marcher et prendre les élévateurs, Espace pour sauter. Au doigt : la croix à gauche pour se déplacer, le bouton Saut à droite. Montez chercher le lot urgent tout en haut en évitant les bobines.");
    const s = creerEtageres(), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    const PX = 80, PY = 486, SX = 284, SY = 486, BANDE = 430;
    const touches = new Set(), doigts = new Map();
    let clos = false, minuterie = 0, pad = null, sautT = -9;
    const maj = () => { const k = n => touches.has(n) ? 1 : 0; s.cmd.gx = pad ? pad.gx : k("d") - k("g"); s.cmd.gy = pad ? pad.gy : k("b") - k("h"); };
    const sauter = () => { s.saute = E_TAMPON; sautT = s.t; };
    const TOUCHES = { ArrowUp: "h", ArrowRight: "d", ArrowDown: "b", ArrowLeft: "g", z: "h", w: "h", d: "d", s: "b", q: "g", a: "g", " ": "saut", Spacebar: "saut" };
    const code = e => TOUCHES[e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key];
    const enfonce = e => {
      const k = code(e);
      if (!k || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "")) return;
      e.preventDefault();
      if (k === "saut") { if (!e.repeat) sauter(); } else { touches.add(k); maj(); }
    };
    const relache = e => { const k = code(e); if (k && k !== "saut") { touches.delete(k); maj(); } };
    const oubli = () => { touches.clear(); doigts.clear(); pad = null; maj(); };
    // Au doigt : la croix suit le pouce sans qu'il se lève (huit directions) ; tout le reste de l'écran fait sauter.
    const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.width * W]; };
    const viser = p => { const dx = p[0] - PX, dy = p[1] - PY, d = Math.hypot(dx, dy); pad = d < 9 ? { gx: 0, gy: 0 } : { gx: Math.abs(dx) > d * 0.5 ? Math.sign(dx) : 0, gy: Math.abs(dy) > d * 0.5 ? Math.sign(dy) : 0 }; maj(); };
    const appui = e => {
      e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      const p = point(e);
      if (p[1] >= BANDE - 6 && p[0] < 180) { doigts.set(e.pointerId, "pad"); viser(p); } else { doigts.set(e.pointerId, "saut"); sauter(); }
    };
    const bouge = e => { if (doigts.get(e.pointerId) === "pad") viser(point(e)); };
    const leve = e => { if (doigts.get(e.pointerId) === "pad") { pad = null; maj(); } doigts.delete(e.pointerId); };
    const menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relache); window.addEventListener("blur", oubli);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relache); window.removeEventListener("blur", oubli);
    };
    // Le logo de la pharmacotechnie, sur le flanc de tout ce qui roule.
    const logo = new Image(); logo.src = api._logo;
    // Une réserve en relief : la profondeur fuit vers le haut et la droite (DX, DY). Chaque volume a sa façade, son dessus
    // plus clair et son flanc plus sombre ; la lumière vient des néons, en haut. Palette : acier laqué, lino, carton.
    const DX = 8, DY = -6;
    const ACIER = "#EEF1F7", ACIER_F = "#BCC5D8", ACIER_O = "#8E99B3", LINO = "#CBDDD8", LINO_O = "#AFC6C0", BLANC = "#FBFAF6";
    const quad = (coul, x1, y1, x2, y2, x3, y3, x4, y4) => { ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill(); };
    function caisse(x, y, l, h, face, dessus, flanc, p) {
      const dx = DX * (p || 0.6), dy = DY * (p || 0.6);
      quad(flanc, x + l, y, x + l + dx, y + dy, x + l + dx, y - h + dy, x + l, y - h);
      quad(dessus, x, y - h, x + l, y - h, x + l + dx, y - h + dy, x + dx, y - h + dy);
      ctx.fillStyle = face; ctx.fillRect(x, y - h, l, h);
    }
    const ombre = (x, y, rx, ry, a) => { ctx.fillStyle = "rgba(38,7,109," + (a || 0.2) + ")"; ctx.beginPath(); ctx.ellipse(x, y, rx, ry || rx * 0.28, 0, 0, 6.3); ctx.fill(); };
    // Le stock, posé au fond des rayons : [genre, x, niveau, largeur, hauteur]. Sans contour, pour ne pas se confondre avec le jeu.
    const STOCK = [
      ["palette", 54, 0, 50, 36], ["bac", 158, 0, 42, 20], ["cartons", 254, 0, 44, 30],
      ["cartons", 98, 1, 20, 22], ["flacons", 150, 1, 60, 24], ["bac", 244, 1, 20, 15],
      ["bac", 24, 2, 40, 19], ["boites", 126, 2, 32, 30], ["flacons", 202, 2, 30, 22], ["cartons", 294, 2, 40, 34],
      ["boites", 22, 3, 26, 34], ["flacons", 170, 3, 26, 24], ["bac", 206, 3, 26, 17], ["boites", 325, 3, 12, 26],
      ["poches", 126, 2, 36, 0], ["poches", 262, 3, 24, 0]];
    const LAMPES = [R, Y, G, B, P, O], CAPS = [O, G, P, Y, B];
    function objet(genre, x, y, l, ht) {
      if (genre === "palette" || genre === "cartons") {
        if (genre === "palette") {                                         // la palette de bois sous ses cartons
          caisse(x - 3, y, l + 6, 2.5, "#B8946A", "#D2B48C", "#9C7B55"); caisse(x - 3, y - 2.5, l + 6, 2.5, "#C9A77E", "#DEC29C", "#A8875F");
          ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.fillRect(x + 6, y - 2.5, 13, 2.5); ctx.fillRect(x + l - 16, y - 2.5, 13, 2.5);
          y -= 5; ht -= 5;
        }
        const n = l > 30 ? 2 : 1, lc = l / n;
        for (let i = n - 1; i >= 0; i--) {
          const h = ht * (i ? 0.72 : 1), cx = x + i * lc;
          caisse(cx + 0.5, y, lc - 1.5, h, "#D8BA93", "#EAD3B2", "#BB9B74");
          ctx.fillStyle = "#C6A57C"; ctx.fillRect(cx + lc / 2 - 2, y - h, 3, h);                       // le ruban adhésif
          quad("#D6BC98", cx + lc / 2 - 2, y - h, cx + lc / 2 + 1, y - h, cx + lc / 2 + 1 + DX * 0.6, y - h + DY * 0.6, cx + lc / 2 - 2 + DX * 0.6, y - h + DY * 0.6);
          ctx.fillStyle = BLANC; ctx.fillRect(cx + 2.5, y - h * 0.66, lc * 0.36, 6);
          ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.fillRect(cx + 3.5, y - h * 0.66 + 1.5, lc * 0.36 - 2, 1); ctx.fillRect(cx + 3.5, y - h * 0.66 + 3.5, lc * 0.2, 1);
        }
      } else if (genre === "bac") {                                        // le bac gerbable bleu, ouvert, et son porte-étiquette
        const dx = DX * 0.6, dy = DY * 0.6;
        quad("#84B4D0", x + l, y - ht, x + l + dx, y - ht + dy, x + l + dx - 2, y + dy, x + l - 3, y);
        quad("#5F93B3", x, y - ht, x + l, y - ht, x + l + dx, y - ht + dy, x + dx, y - ht + dy);
        quad("#A9D0E8", x, y - ht, x + l, y - ht, x + l - 3, y, x + 3, y);
        ctx.fillStyle = "#C6E2F2"; ctx.fillRect(x - 1, y - ht - 1, l + 2, 2.6);
        ctx.fillStyle = BLANC; ctx.fillRect(x + l / 2 - 6.5, y - ht * 0.62, 13, 5.5);
        ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.fillRect(x + l / 2 - 5, y - ht * 0.62 + 2, 8, 1);
      } else if (genre === "flacons") {                                    // une rangée de flacons de verre, capsules de couleur
        const n = Math.max(2, Math.round(l / 10)), lf = l / n;
        for (let i = 0; i < n; i++) {
          const fx = x + i * lf, h = ht * (i % 3 === 1 ? 0.82 : 1), w = lf - 2;
          const g = ctx.createLinearGradient(fx + 1, 0, fx + 1 + w, 0); g.addColorStop(0, "#C9C5DF"); g.addColorStop(0.3, "#F4F3FA"); g.addColorStop(1, "#B5B0D0");
          ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(fx + 1, y - h + 6, w, h - 6, [3, 3, 1.5, 1.5]); ctx.rect(fx + lf / 2 - 2, y - h + 2.5, 4, 4); ctx.fill();
          ctx.globalAlpha = 0.5; ctx.fillStyle = CAPS[(i + l) % CAPS.length]; ctx.fillRect(fx + 1.6, y - h * 0.42, w - 1.2, h * 0.42 - 1.5); ctx.globalAlpha = 1;   // la solution
          ctx.fillStyle = CAPS[i % CAPS.length]; ctx.beginPath(); ctx.roundRect(fx + lf / 2 - 3, y - h, 6, 3.2, 1); ctx.fill();
          ctx.fillStyle = BLANC; ctx.fillRect(fx + 1.6, y - h * 0.68, w - 1.2, 5);
        }
      } else if (genre === "boites") {                                     // des boîtes de médicaments empilées, à croix verte
        const etages = Math.max(2, Math.round(ht / 9)), he = ht / etages;
        for (let i = 0; i < etages; i++) {
          const d = i % 2 ? 2 : 0, rose = i % 2, by = y - i * he;
          caisse(x + d, by, l - 3 - d, he - 0.8, rose ? "#EBCDE2" : BLANC, rose ? "#F5E1EE" : "#FFFFFF", rose ? "#D3B0C8" : "#DAD7E6");
          ctx.fillStyle = "#6FB896"; ctx.fillRect(x + d + 2.5, by - he / 2 - 1.2, 5, 1.6); ctx.fillRect(x + d + 4.2, by - he / 2 - 2.9, 1.6, 5);
        }
      } else {                                                             // des poches de perfusion suspendues sous le rayon du dessus
        const n = Math.max(1, Math.round(l / 12));
        for (let i = 0; i < n; i++) {
          const px = x + 6 + i * 12, py = y + 8;
          ctx.strokeStyle = "rgba(38,7,109,.3)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, py - 2); ctx.lineTo(px, py + 5); ctx.moveTo(px, py + 24); ctx.lineTo(px, py + 30); ctx.stroke();
          const g = ctx.createLinearGradient(px - 5, 0, px + 5, 0); g.addColorStop(0, "#BFDDEE"); g.addColorStop(0.35, "#F2FAFD"); g.addColorStop(1, "#A7CDE3");
          ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(px - 5, py + 5, 10, 19, 3.5); ctx.fill();
          ctx.globalAlpha = 0.6; ctx.fillStyle = i % 2 ? Y : B; ctx.beginPath(); ctx.roundRect(px - 5, py + 13, 10, 11, [0, 0, 3.5, 3.5]); ctx.fill(); ctx.globalAlpha = 1;
          ctx.fillStyle = BLANC; ctx.fillRect(px - 3.2, py + 8, 6.4, 3.6);
        }
      }
    }
    // Les élévateurs à ciseaux : la plate-forme suit le préparateur, puis redescend seule. Clé « niveau:x ».
    const levees = {};
    function elevateur(n, ex, dt) {
      const j = s.j, cle = n + ":" + ex, monte = j.etat === "esc" && j.bas === n && j.x === ex, y0 = E_NIV[n];
      let h = levees[cle] || 0;
      h = monte ? y0 - j.y : Math.max(0, h - 260 * dt);
      levees[cle] = h;
      const yp = y0 - h;
      if (h > 3) {                                                         // les ciseaux, trois étages
        for (const [coul, ep] of [[N, 4.6], ["#F0C63E", 2.2]]) {
          ctx.strokeStyle = coul; ctx.lineWidth = ep; ctx.lineCap = "round"; ctx.beginPath();
          for (let k = 0; k < 3; k++) { const a = y0 - h * k / 3, b = y0 - h * (k + 1) / 3; ctx.moveTo(ex - 9, a); ctx.lineTo(ex + 9, b); ctx.moveTo(ex + 9, a); ctx.lineTo(ex - 9, b); }
          ctx.stroke();
        }
        ctx.fillStyle = N; for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.arc(ex, y0 - h * (k - 0.5) / 3, 1.6, 0, 6.3); ctx.fill(); }
        ombre(ex, y0 + 1.5, 13, 2.6, 0.22);
      }
      // La plate-forme : un plateau jaune de sécurité, bord rayé, sous les pieds.
      trait(ctx, 1.8);
      quad("#F7DE7A", ex - 12, yp, ex + 12, yp, ex + 12 + DX * 0.5, yp + DY * 0.5, ex - 12 + DX * 0.5, yp + DY * 0.5); ctx.stroke();
      ctx.fillStyle = "#F0C63E"; ctx.beginPath(); ctx.rect(ex - 12, yp, 24, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; for (let k = 0; k < 4; k++) quad(N, ex - 10 + k * 6, yp + 0.9, ex - 7 + k * 6, yp + 0.9, ex - 9 + k * 6, yp + 4.1, ex - 12 + k * 6, yp + 4.1);
      if (h <= 3 && !clos) {                                               // au repos : la flèche d'appel
        const k = calme ? 0 : Math.sin(s.t * 5 + ex) * 1.5;
        ctx.fillStyle = "rgba(38,7,109,.55)"; ctx.beginPath(); ctx.moveTo(ex, yp - 17 + k); ctx.lineTo(ex - 5, yp - 10 + k); ctx.lineTo(ex + 5, yp - 10 + k); ctx.closePath(); ctx.fill();
      }
    }
    function rayon(n) {
      const y = E_NIV[n];
      let x = E_XG;
      for (const v of E_VIDES[n].concat([[E_XD, E_XD]])) {
        const l = v[0] - x;
        if (l > 0) {
          const g = ctx.createLinearGradient(0, y + 6, 0, y + 22); g.addColorStop(0, "rgba(38,7,109,.2)"); g.addColorStop(1, "rgba(38,7,109,0)");
          ctx.fillStyle = g; ctx.fillRect(x + 3, y + 6, l + DX - 3, 16);                                // l'ombre portée sur le mur
          trait(ctx, 1.7);
          quad(ACIER_O, x + l, y, x + l + DX, y + DY, x + l + DX, y + DY + 6, x + l, y + 6); ctx.stroke();
          quad(ACIER, x, y, x + l, y, x + l + DX, y + DY, x + DX, y + DY); ctx.stroke();
          ctx.fillStyle = ACIER_F; ctx.beginPath(); ctx.rect(x, y, l, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x + 1, y + 0.9, l - 2, 1.2);
          for (let t = x + 9; t < x + l - 12; t += 27) { ctx.fillStyle = BLANC; ctx.fillRect(t, y + 2.4, 11, 2.8); ctx.fillStyle = CAPS[Math.round(t) % 5]; ctx.fillRect(t, y + 2.4, 2.2, 2.8); }   // les porte-étiquettes
        }
        x = v[1];
      }
    }
    function decor(dt) {
      // Le mur du fond sous les néons, le lino, la plaque, le thermomètre de contrôle et, Noël oblige, une guirlande.
      const fete = !clos && s.t - s.propreT < 1.5, sol = E_NIV[0];
      const mur = ctx.createLinearGradient(0, 39, 0, sol); mur.addColorStop(0, "#F6F4FA"); mur.addColorStop(1, "#D6D2E6");
      ctx.fillStyle = mur; ctx.fillRect(0, 39, W, sol - 39);
      ctx.strokeStyle = "rgba(38,7,109,.05)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 36; x < W; x += 36) { ctx.moveTo(x, 39); ctx.lineTo(x, sol - 12); }
      for (let y = 58; y < sol - 12; y += 36) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      for (const lx of [96, 268]) { const g = ctx.createRadialGradient(lx, 44, 4, lx, 44, 150); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.fillRect(0, 39, W, 200); }
      // Le sol : un lino en perspective, sa plinthe, puis le nez de dalle.
      quad(LINO, 0, sol + DY * 2, W, sol + DY * 2, W, sol, 0, sol);
      ctx.fillStyle = "#B9B4CF"; ctx.fillRect(0, sol + DY * 2 - 3, W, 3);
      ctx.strokeStyle = LINO_O; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -20; x < W; x += 30) { ctx.moveTo(x, sol); ctx.lineTo(x + DX * 2, sol + DY * 2); } ctx.stroke();
      ctx.fillStyle = N; ctx.fillRect(0, sol, W, BANDE - sol);
      ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(0, sol, W, 1.5);
      ctx.fillStyle = "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.roundRect(88, 80, 100, 15, 4); ctx.fill();
      texte(ctx, "RÉSERVE · 15-25 °C", 138, 88, 8, "rgba(38,7,109,.55)");
      ctx.fillStyle = "rgba(38,7,109,.12)"; ctx.beginPath(); ctx.roundRect(234, 78, 9, 26, 4.5); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.roundRect(232, 76, 9, 26, 4.5); ctx.fill();
      ctx.fillStyle = "#E0705F"; ctx.beginPath(); ctx.roundRect(235, 88, 3, 11, 1.5); ctx.arc(236.5, 98, 3, 0, 6.3); ctx.fill();
      ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let x = 0; x < W; x += 60) { ctx.moveTo(x, 41); ctx.quadraticCurveTo(x + 30, 55, x + 60, 41); }
      ctx.stroke();
      for (let i = 0; i < 18; i++) {
        const u = (i % 3 + 0.5) / 3, x = Math.floor(i / 3) * 60 + u * 60, y = 41 + 14 * 2 * u * (1 - u), allume = calme || clos || fete || (Math.floor(s.t * 2) + i) % 3 !== 0;
        if (allume) { ctx.globalAlpha = fete ? 0.5 : 0.22; ctx.fillStyle = LAMPES[i % 6]; ctx.beginPath(); ctx.arc(x, y + 3, fete && !calme ? 7.5 : 5.5, 0, 6.3); ctx.fill(); }
        ctx.globalAlpha = allume ? 1 : 0.3; ctx.fillStyle = LAMPES[i % 6]; ctx.beginPath(); ctx.arc(x, y + 3, 2.8, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
      }
      // Les montants du fond, puis chaque niveau de bas en haut : son rayon, puis ce qui est posé dessus.
      ctx.fillStyle = ACIER_O; ctx.fillRect(E_XG + DX - 5, 96 + DY, 5, sol - 96); ctx.fillRect(E_XD + DX - 1, 96 + DY, 5, sol - 96);
      for (let n = 0; n <= 4; n++) {
        if (n) rayon(n);
        for (const [genre, x, niv, l, ht] of STOCK) {
          if (genre === "poches") { if (niv + 1 === n) objet(genre, x, E_NIV[n], l, ht); }
          else if (niv === n) { ombre(x + l / 2 + 3, E_NIV[n] - 2.5, l / 2 + 3, 2.2, 0.16); objet(genre, x, E_NIV[n] - 3, l, ht); }
        }
      }
      // Les bacs de récupération, au pied des montants : c'est là que finit tout ce qui a dévalé.
      for (const bx of [E_XG + 1, E_XD - 22]) {
        ombre(bx + 12, sol - 1, 14, 2.4, 0.2);
        quad("#D9B93A", bx + 20, sol - 24, bx + 20 + DX * 0.6, sol - 24 + DY * 0.6, bx + 18 + DX * 0.6, sol + DY * 0.6, bx + 18, sol);
        quad("#F0D45C", bx, sol - 24, bx + 20, sol - 24, bx + 18, sol, bx + 2, sol);
        quad("#A8891F", bx, sol - 24, bx + 20, sol - 24, bx + 20 + DX * 0.6, sol - 24 + DY * 0.6, bx + DX * 0.6, sol - 24 + DY * 0.6);
        ctx.fillStyle = BLANC; ctx.fillRect(bx + 4.5, sol - 16, 11, 7);
      }
      // Les montants de façade : cornières perforées, voyants des rayons gagnés à gauche, tube pneumatique à droite.
      for (const mx of [E_XG - 8, E_XD]) {
        const g = ctx.createLinearGradient(mx, 0, mx + 8, 0); g.addColorStop(0, "#4A3A8C"); g.addColorStop(0.45, "#6F62A8"); g.addColorStop(1, N);
        ctx.fillStyle = g; ctx.fillRect(mx, 96, 8, sol - 96);
        ctx.fillStyle = "rgba(255,251,242,.3)"; for (let y = 104; y < sol - 4; y += 9) ctx.fillRect(mx + 3, y, 2, 4);
      }
      for (let n = 1; n <= 4; n++) { const ok = s.haut >= n; trait(ctx, 1.2); ctx.fillStyle = ok ? "#7BE0A6" : "#3A2A7A"; ctx.beginPath(); ctx.arc(E_XG - 4, E_NIV[n] - 9, 3, 0, 6.3); ctx.fill(); ctx.stroke(); if (ok) { ctx.fillStyle = "rgba(123,224,166,.3)"; ctx.beginPath(); ctx.arc(E_XG - 4, E_NIV[n] - 9, 6, 0, 6.3); ctx.fill(); } }
      ctx.strokeStyle = "rgba(143,199,232,.75)"; ctx.lineWidth = 5; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(355.5, E_NIV[4] - 14); ctx.lineTo(355.5, sol - 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(354.2, E_NIV[4] - 14); ctx.lineTo(354.2, sol - 2); ctx.stroke();
      ctx.fillStyle = "#6F62A8"; for (let y = E_NIV[4] + 30; y < sol; y += 72) ctx.fillRect(352, y, 8, 3);
      for (let n = 0; n < 4; n++) for (const ex of E_ESC[n]) elevateur(n, ex, dt);
      // L'étiqueteuse emballée, en haut à gauche, et sa bouche d'où sortent les bobines.
      const yh = E_NIV[4], lm = E_MUR - E_XG - 6;
      ombre(E_XG + 24, yh - 1, 26, 3, 0.2);
      trait(ctx, 2);
      quad("#C7602A", E_XG + 2 + lm, yh, E_XG + 2 + lm + DX, yh + DY, E_XG + 2 + lm + DX, yh - 40 + DY, E_XG + 2 + lm, yh - 40); ctx.stroke();
      quad("#F6A473", E_XG + 2, yh - 40, E_XG + 2 + lm, yh - 40, E_XG + 2 + lm + DX, yh - 40 + DY, E_XG + 2 + DX, yh - 40 + DY); ctx.stroke();
      const gm = ctx.createLinearGradient(0, yh - 40, 0, yh); gm.addColorStop(0, "#F08A4E"); gm.addColorStop(1, "#E06A2C");
      ctx.fillStyle = gm; ctx.beginPath(); ctx.rect(E_XG + 2, yh - 40, lm, 40); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(E_XG + 2 + lm - 13, yh - 20, 13, 20, [5, 0, 0, 0]); ctx.fill();
      ctx.fillStyle = "#1B0550"; ctx.beginPath(); ctx.roundRect(E_XG + 6, yh - 13, 17, 9, 2); ctx.fill();
      ctx.strokeStyle = "#7BE0A6"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(E_XG + 8, yh - 8); for (let i = 1; i <= 6; i++) ctx.lineTo(E_XG + 8 + i * 2.2, yh - 8 + (i % 2 ? -2.5 : 2) * (calme ? 0.6 : Math.sin(s.t * 9 + i))); ctx.stroke();
      ctx.save(); ctx.translate(E_XG + 16, yh - 27); ctx.rotate(calme ? 0 : s.t * 4); trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore();
      const voyant = s.prochaine < 0.45 && !clos; trait(ctx, 1.5); ctx.fillStyle = voyant ? R : Y; ctx.beginPath(); ctx.arc(E_XG + lm - 4, yh - 32, 3.2, 0, 6.3); ctx.fill(); ctx.stroke();
      if (voyant) { ctx.fillStyle = "rgba(216,64,43,.3)"; ctx.beginPath(); ctx.arc(E_XG + lm - 4, yh - 32, 7, 0, 6.3); ctx.fill(); }
      // Le lot urgent : une caisse isotherme rouge, sous son gyrophare, à côté de la gare du pneumatique.
      const k = calme || clos ? 1 : 1 + Math.sin(s.t * 7) * 0.05;
      ombre(E_LOT + 2, yh - 1, 16, 2.6, 0.22);
      ctx.fillStyle = "#6F62A8"; ctx.beginPath(); ctx.roundRect(E_XD - 12, yh - 26, 14, 26, 3); ctx.fill(); ctx.fillStyle = "#1B0550"; ctx.fillRect(E_XD - 9, yh - 21, 8, 10);
      ctx.save(); ctx.translate(E_LOT, yh); ctx.scale(k, k);
      trait(ctx, 2);
      quad("#A82C1C", 12, 0, 12 + DX * 0.7, DY * 0.7, 12 + DX * 0.7, -19 + DY * 0.7, 12, -19); ctx.stroke();
      quad("#EE7D6C", -12, -19, 12, -19, 12 + DX * 0.7, -19 + DY * 0.7, -12 + DX * 0.7, -19 + DY * 0.7); ctx.stroke();
      ctx.fillStyle = R; ctx.beginPath(); ctx.rect(-12, -19, 24, 19); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(-11, -18, 22, 3);
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-8, -13, 16, 10, 2); ctx.fill();
      texte(ctx, "!", 0, -7.5, 11, R);
      ctx.restore();
      const gyro = calme || clos ? 0.6 : 0.5 + 0.5 * Math.sin(s.t * 9);
      ctx.fillStyle = "rgba(236,119,57," + (0.12 + 0.3 * gyro) + ")"; ctx.beginPath(); ctx.arc(E_LOT, yh - 44, 9, 0, 6.3); ctx.fill();
      trait(ctx, 1.4); ctx.fillStyle = O; ctx.beginPath(); ctx.arc(E_LOT, yh - 43, 4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      texte(ctx, "LOT URGENT", E_LOT, yh - 33, 8, N);
    }
    function bobine(b) {
      const roule = !b.chute;
      if (roule) ombre(b.x, E_NIV[b.niv] + 0.5, 9, 2.4, 0.26);
      // Le ruban déroulé qui traîne derrière : des étiquettes pour la bobine, un voile bleu pour le film.
      for (let i = 1; i <= 3; i++) {
        const onde = calme ? 0 : Math.sin(s.t * 14 - i * 1.3 + b.x * 0.05) * 1.6, tx = roule ? b.x - b.d * (7 + i * 7) : b.x + onde, ty = roule ? b.y + 6 + onde : b.y - 7 - i * 7;
        ctx.globalAlpha = 0.9 - i * 0.22;
        if (b.film) { ctx.fillStyle = B; ctx.fillRect(tx - 4, ty - 1.2, 8, 2.4); }
        else { ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.rect(tx - 3, ty - 2, 6, 4); ctx.fill(); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(b.x, b.y);
      const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, E_RB); g.addColorStop(0, b.film ? "#D8EEF9" : "#FFF3B8"); g.addColorStop(0.75, b.film ? B : Y); g.addColorStop(1, b.film ? "#5E9FC4" : "#C9AE3A");
      trait(ctx, 2); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, E_RB, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.rotate(b.tour);
      // Le flanc : le logo de l'unité, qui tourne avec la bobine ; sans image, un simple mandrin.
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, 6.3); ctx.fill();
      if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -6.6, -6.6, 13.2, 13.2); ctx.restore(); }
      else { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, 6.3); ctx.fill(); }
      ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, 6.3); ctx.stroke();
      ctx.restore();
    }
    function preparateur() {
      const j = s.j, sonne = s.etourdi > 0 && !clos, esc = j.etat === "esc", air = j.etat === "air";
      const balance = clos || sonne ? 0 : Math.sin(j.pas * 16) * (s.cmd.gx || (esc && s.cmd.gy) ? 1 : 0);
      // L'ombre au sol : sous les pieds, ou sur le rayon au-dessus duquel il saute.
      let ys = j.y; if (air) for (let k = 4; k >= 0; k--) if (E_NIV[k] >= j.y - 0.5 && !eVide(k, j.x, 4)) { ys = E_NIV[k]; break; }
      const haut = Math.min(1, (ys - j.y) / 60);
      ombre(j.x, ys + 0.5, 8 - haut * 3, 2.2 - haut * 0.8, 0.28 - haut * 0.14);
      // En série sans faute, un halo doré l'accompagne.
      if (s.serie > 0 && !clos) { const g = ctx.createRadialGradient(j.x, j.y - 14, 2, j.x, j.y - 14, 22); g.addColorStop(0, "rgba(236,213,103,.55)"); g.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = g; ctx.fillRect(j.x - 24, j.y - 38, 48, 48); }
      ctx.save(); ctx.translate(j.x, j.y);
      if (s.abri > 0 && !clos && !sonne) ctx.globalAlpha = calme ? 0.55 : Math.floor(s.t * 10) % 2 ? 0.35 : 0.9;
      if (sonne) ctx.rotate(0.22 * j.vu);
      if (!esc) ctx.scale(j.vu, 1);
      const ecart = esc ? 1.5 : air ? 4.5 : balance * 4.5, pg = 0;   // sur l'élévateur, il se tient debout, de dos
      // Le pantalon de tenue et les sabots.
      ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-2.4, -9); ctx.lineTo(-2.4 - ecart, -1.5 + pg); ctx.moveTo(2.4, -9); ctx.lineTo(2.4 + ecart, -1.5 - pg); ctx.stroke();
      ctx.strokeStyle = "#9CC3DD"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-2.4, -9); ctx.lineTo(-2.4 - ecart, -1.5 + pg); ctx.moveTo(2.4, -9); ctx.lineTo(2.4 + ecart, -1.5 - pg); ctx.stroke();
      trait(ctx, 1.2); ctx.fillStyle = G;
      ctx.beginPath(); ctx.ellipse(-2 - ecart + (esc ? 0 : 1), -0.9 + pg, 3.2, 1.7, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(2.8 + ecart + (esc ? 0 : 1), -0.9 - pg, 3.2, 1.7, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      // La blouse : un côté dans l'ombre, la poche et son stylo.
      trait(ctx, 1.8);
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.roundRect(-6, -20.5, 12, 13.5, 3.5); ctx.fill();
      ctx.fillStyle = "#DCD9EA"; ctx.beginPath(); ctx.roundRect(-6, -20.5, 4.2, 13.5, [3.5, 0, 0, 3.5]); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-6, -20.5, 12, 13.5, 3.5); ctx.stroke();
      if (!esc) { ctx.fillStyle = O; ctx.fillRect(1.8, -16.5, 1.4, 3.6); ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.lineWidth = 0.9; ctx.strokeRect(0.8, -14, 3.6, 3.4); }
      // Les bras et les gants.
      const main = (x, y) => { trait(ctx, 1); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.3); ctx.fill(); ctx.stroke(); };
      ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round";
      const bras = esc ? [[-6, -17, -7.5, -10.5], [6, -17, 7.5, -10.5]] : [[0.5, -17, air ? 8 : 4 - balance * 3, air ? -22.5 : -10.5]];
      for (const [x1, y1, x2, y2] of bras) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); main(x2, y2); }
      // La tête, la charlotte et le masque.
      trait(ctx, 1.6);
      ctx.fillStyle = "#F6D2B8"; ctx.beginPath(); ctx.arc(0, -24.5, 4.8, 0, 6.3); ctx.fill(); ctx.stroke();
      if (!esc) { ctx.fillStyle = "#DDEFF8"; ctx.beginPath(); ctx.moveTo(0.6, -24); ctx.lineTo(4.6, -24.4); ctx.lineTo(4, -20.6); ctx.lineTo(0.6, -20); ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.9; ctx.stroke(); }
      trait(ctx, 1.6);
      const gc = ctx.createLinearGradient(-6, 0, 6, 0); gc.addColorStop(0, "#6FB1D8"); gc.addColorStop(0.6, "#B7DDF2"); gc.addColorStop(1, B);
      ctx.fillStyle = gc; ctx.beginPath(); ctx.ellipse(-0.4, -26.6, 6, 4.4, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!esc) { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(2.4, -24.6, 0.95, 0, 6.3); ctx.fill(); }
      ctx.restore();
      if (sonne) for (let i = 0; i < 3; i++) { const a = (calme ? 0 : s.t * 6) + i * 2.1; texte(ctx, "✦", j.x + Math.cos(a) * 11, j.y - 35 + Math.sin(a) * 3, 9, O); }
    }
    // Les effets : éclats de papier, anneaux et capsule du pneumatique. Rien de tout cela sous « mouvement réduit ».
    const eclats = [], anneaux = [];
    let vuLots = 0, vuChocs = 0, vuEtages = 0, vuEtat = "sol", banniere = null;
    function evenements() {
      const j = s.j;
      // Vibrations : le saut et la pose, puis le rayon gagné, la bobine reçue, le lot livré.
      if (j.etat !== vuEtat) { if ((j.etat === "air" && j.vy < 0) || (vuEtat === "air" && j.etat === "sol")) vib("tic"); vuEtat = j.etat; }
      if (s.etages > vuEtages) { vuEtages = s.etages; vib("ok"); if (!calme) anneaux.push({ x: j.x, y: j.y - 2, t: 0, coul: G }); }
      if (s.chocs > vuChocs) {
        vuChocs = s.chocs; vib("rate");
        if (!calme) for (let i = 0; i < 12; i++) eclats.push({ x: j.x, y: j.y - 16, vx: (i - 5.5) * 22 + Math.sin(i * 7) * 20, vy: -150 - (i * 37 % 90), rot: i, vr: 6 + i % 5, t: 0, vie: 0.8, coul: i % 3 ? "#FFFFFF" : Y, l: 6, h: 4 });
      }
      if (s.lots > vuLots) {
        vuLots = s.lots;
        const propre = s.propreT === s.livreT;
        vib(propre ? "bravo" : "ok");
        if (propre) banniere = { t: s.t, titre: s.serie > 1 ? "ZÉRO DÉFAUT ×" + s.serie : "LIBÉRÉ SANS RÉSERVE", sous: (s.serie > 1 ? s.serie + " livraisons sans faute d'affilée" : "aucune bobine reçue") + " : +" + RE.bonus + " de bonus" };
        if (!calme) {
          anneaux.push({ x: E_LOT, y: E_NIV[4] - 10, t: 0, coul: O });
          const n = propre ? 26 + Math.min(3, s.serie) * 8 : 8;
          for (let i = 0; i < n; i++) { const a = -Math.PI * (0.1 + 0.8 * ((i * 0.618) % 1)), v = 120 + (i * 53 % 170); eclats.push({ x: propre ? 180 + (i % 7 - 3) * 40 : E_LOT, y: propre ? 250 : E_NIV[4] - 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.3, rot: i, vr: 5 + i % 7, t: 0, vie: propre ? 1.5 : 0.9, coul: LAMPES[i % 6], l: 5, h: 3 }); }
        }
      }
    }
    function effets(dt) {
      for (let i = eclats.length - 1; i >= 0; i--) {
        const e = eclats[i]; e.t += dt; if (e.t > e.vie) { eclats.splice(i, 1); continue; }
        e.vy += 420 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.vr * dt;
        ctx.save(); ctx.globalAlpha = Math.min(1, (e.vie - e.t) * 3); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.fillStyle = e.coul; ctx.fillRect(-e.l / 2, -e.h / 2, e.l, e.h); ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.lineWidth = 0.6; ctx.strokeRect(-e.l / 2, -e.h / 2, e.l, e.h); ctx.restore();
      }
      for (let i = anneaux.length - 1; i >= 0; i--) {
        const a = anneaux[i]; a.t += dt; if (a.t > 0.45) { anneaux.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - a.t / 0.45; ctx.strokeStyle = a.coul; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(a.x, a.y, 6 + a.t * 60, (6 + a.t * 60) * 0.4, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // La capsule du lot file dans le tube pneumatique.
      const l = s.t - s.livreT;
      if (l < 0.5 && !calme && !clos) { const y = E_NIV[4] - 10 + (E_NIV[0] - E_NIV[4]) * l / 0.5; trait(ctx, 1.2); ctx.fillStyle = R; ctx.beginPath(); ctx.roundRect(353, y - 6, 5, 12, 2.5); ctx.fill(); ctx.stroke(); }
    }
    // L'annonce du combo : une livraison sans avoir reçu de bobine, et le compte de celles qui s'enchaînent.
    function annonceCombo() {
      if (!banniere || clos) return;
      const f = s.t - banniere.t;
      if (f > 1.7) { banniere = null; return; }
      const k = calme ? 1 : f < 0.14 ? 0.5 + 0.5 * (f / 0.14) * (2 - f / 0.14) * 1.1 : 1 + Math.sin(f * 12) * 0.02;
      ctx.save(); ctx.translate(180, 236); ctx.globalAlpha = f > 1.4 ? (1.7 - f) / 0.3 : 1; ctx.scale(k, k);
      if (!calme) { ctx.save(); ctx.rotate(f * 0.8); for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); quad(i % 2 ? "rgba(236,213,103,.28)" : "rgba(236,119,57,.2)", 0, 0, 150, -16, 150, 16, 0, 0); } ctx.restore(); }
      trait(ctx, 2.5); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-150, -30, 300, 60, 14); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke();
      texte(ctx, banniere.titre, 0, -8, 21, Y);
      texte(ctx, banniere.sous, 0, 14, 11, C);
      ctx.restore();
    }
    function commandes() {
      ctx.fillStyle = N; ctx.fillRect(0, BANDE, W, HE - BANDE);
      const c = s.cmd, fl = [[1, 0, c.gx > 0], [-1, 0, c.gx < 0], [0, -1, c.gy < 0], [0, 1, c.gy > 0]];
      ctx.fillStyle = "rgba(255,251,242,.08)"; ctx.strokeStyle = "rgba(185,166,240,.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(PX, PY, 47, 0, 6.3); ctx.fill(); ctx.stroke();
      for (const [dx, dy, actif] of fl) {
        ctx.save(); ctx.translate(PX + dx * 29, PY + dy * 29); ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = actif && !clos ? Y : V; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -10); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      const presse = s.t - sautT < 0.15 && !clos;
      ctx.fillStyle = presse ? Y : O; ctx.strokeStyle = C; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(SX, SY, 38, 0, 6.3); ctx.fill(); ctx.stroke();
      texte(ctx, "SAUT", SX, SY + 1, 16, N);
      if (!tactile) { texte(ctx, "Flèches", 184, PY - 9, 12, V); texte(ctx, "+ Espace", 184, PY + 9, 12, V); }
    }
    function dessiner(dt) {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, HE);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 39, W, BANDE - 39); ctx.clip();
      const f = s.t - s.chocT;
      if (!calme && !clos && f < 0.25) ctx.translate(Math.sin(f * 90) * 3 * (1 - f / 0.25), 0);   // la secousse du choc
      decor(dt);
      for (const b of s.bobines) bobine(b);
      preparateur();
      effets(dt);
      // Les gains : « +10 » au-dessus du préparateur à chaque rayon gagné.
      const g = s.t - s.gainT;
      if (g < 0.7 && !clos) { ctx.globalAlpha = 1 - g / 0.7; ctx.lineWidth = 3; ctx.strokeStyle = "#FFFFFF"; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeText("+" + s.gain, s.j.x, s.j.y - 42 - (calme ? 0 : g * 22)); texte(ctx, "+" + s.gain, s.j.x, s.j.y - 42 - (calme ? 0 : g * 22), 14, G); ctx.globalAlpha = 1; }
      // Une bobine reçue : un voile rouge, bref. L'éclairage de la réserve : les bords un peu plus sombres.
      if (!calme && !clos && f < 0.3) { ctx.fillStyle = "rgba(216,64,43," + 0.26 * (1 - f / 0.3) + ")"; ctx.fillRect(-8, 39, W + 16, BANDE - 39); }
      const vg = ctx.createRadialGradient(180, 220, 150, 180, 220, 330); vg.addColorStop(0, "rgba(38,7,109,0)"); vg.addColorStop(1, "rgba(38,7,109,.2)");
      ctx.fillStyle = vg; ctx.fillRect(-8, 39, W + 16, BANDE - 39);
      annonceCombo();
      ctx.restore();
      if (!clos && s.serie > 0) {                                          // la série en cours de livraisons sans faute
        const k = calme ? 1 : 1 + Math.sin(s.t * 6) * 0.04;
        ctx.save(); ctx.translate(58, 61); ctx.scale(k, k); trait(ctx, 1.6); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-46, -11, 92, 22, 11); ctx.fill(); ctx.stroke(); texte(ctx, "sans faute ×" + s.serie, 0, 0.5, 11.5, "#FFFFFF"); ctx.restore();
      }
      if (!clos && s.t - s.msgT < 1.4) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(112, 48, 238, 26, 10); ctx.fill(); texte(ctx, s.msg, 231, 62, 13, Y); }
      commandes();
      const n = noteEtageres(s);
      bandeau(ctx, s.points + " pts · " + s.lots + (s.lots > 1 ? " lots · " : " lot · ") + n + "/10", duree - s.t, duree);
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 220, 40, Y); texte(ctx, s.points + " points, " + s.lots + (s.lots > 1 ? " lots livrés" : " lot livré"), 180, 262, 16, C); }
    }
    const arret = boucle(dt => {
      if (!clos) {
        pasEtageres(s, dt, duree);
        evenements();
        if (s.fini) {
          clos = true; oubli();
          const n = noteEtageres(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
          const bilan = pl(s.lots, "lot urgent livré", "lots urgents livrés") + ", " + pl(s.etages, "rayon gravi", "rayons gravis") + ", " + pl(s.chocs, "bobine reçue", "bobines reçues") + (s.perdu ? " (−" + s.perdu + ")" : "") + (s.propres ? ", " + pl(s.propres, "livraison sans faute", "livraisons sans faute") + " (+" + s.primes + ")" : "") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (1 point de note par tranche de " + RE.palier + " points).";
          // Les quatre chiffres du tableau final commun.
          const chiffres = [[s.points, s.points > 1 ? "points" : "point"], [s.lots, s.lots > 1 ? "lots livrés" : "lot livré"], [s.propres, "sans faute"], [s.chocs, s.chocs > 1 ? "bobines reçues" : "bobine reçue"]];
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, Math.max(0, s.points), chiffres); }, 1300);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  api.etageres = etageres;
  Object.assign(api._coeur, { REGL_ETAGERES: RE, creerEtageres, pasEtageres, noteEtageres, eVide, E_NIV, E_VIDES, E_ESC, E_LOT, E_XG, E_XD, E_RB });
  /* ----- Fin [etageres] ----- */

  /* ----- Repère [pastilles] : le jeu du poseur ----- */
  {
    /* ================= Les pastilles effervescentes : le cœur =================
       Le sas de décartonnage : 11 x 10 cases, des étagères fixes, des cartons livrés au hasard. Le préparateur pose une
       pastille ; après un délai, la mousse part en croix (portée en cases), s'arrête aux étagères et au premier carton,
       qu'elle dissout. Trois pastilles au plus à la fois. Un carton cachait un flacon (à ramasser), un germe (il éclot puis rôde) ou rien. La mousse
       neutralise les germes et fait glisser le préparateur : rien n'arrête la partie, on perd des points et du temps.
       Tout ce qui est emporté par une même pastille vaut de plus en plus (lot). Sas presque vide : nouvelle livraison. */
    const RE = { allure: 4.6, delai: 1.5, chaine: 0.12, portee: 2, mousse: 0.55, tube: 3, germe: 1.5, flair: 4, zele: 0.5, eclosion: 1.4, contact: 0.6,
      carton: 5, flacon: 15, neutralise: 30, lot: 5, livraison: 40, savon: 15, amende: 20, glisse: 1.1, repit: 0.7, abri: 1.6, reste: 3, densite: 0.5, pFlacon: 0.3, pGerme: 0.12, palier: 75 };
    const PLAN = [
      "...........",
      ".##.....##.",
      "....#.#....",
      ".#.......#.",
      ".#..#.#..#.",
      "....#.#....",
      ".##.....##.",
      "....###....",
      ".#.......#.",
      "..........."];
    const NC = 11, NR = 10, PAS = 1 / 120, DEPART = [5, 9], RODEURS = [[1, 0], [9, 0]];
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];                       // haut, droite, bas, gauche
    const dans = (c, r) => c >= 0 && c < NC && r >= 0 && r < NR;
    const libre = (s, c, r) => dans(c, r) && s.sol[c + r * NC] === 0;      // sol : 0 libre, 1 étagère, 2 carton
    const caseDe = e => e.d >= 0 && e.p >= 0.5 ? [e.c + DIRS[e.d][0], e.r + DIRS[e.d][1]] : [e.c, e.r];
    const posDe = e => e.d < 0 ? [e.c, e.r] : [e.c + DIRS[e.d][0] * e.p, e.r + DIRS[e.d][1] * e.p];
    // La croix d'une pastille : sa case, puis « portee » cases par direction ; une étagère arrête la mousse, un carton l'absorbe.
    const croix = (s, c, r) => {
      const cases = [c + r * NC];
      for (const [dx, dy] of DIRS) for (let i = 1; i <= RE.portee; i++) {
        const x = c + dx * i, y = r + dy * i;
        if (!dans(x, y) || s.sol[x + y * NC] === 1) break;
        cases.push(x + y * NC);
        if (s.sol[x + y * NC] === 2) break;
      }
      return cases;
    };
    // Une livraison : des cartons sur les cases libres, jamais sur le préparateur ni autour, ni sur un germe, un flacon, une pastille.
    const livrer = s => {
      const j = s.j, pris = new Uint8Array(NC * NR);
      const marque = (c, r, rayon) => { for (let y = r - rayon; y <= r + rayon; y++) for (let x = c - rayon; x <= c + rayon; x++) if (dans(x, y)) pris[x + y * NC] = 1; };
      marque(j.c, j.r, 1); if (j.d >= 0) marque(j.c + DIRS[j.d][0], j.r + DIRS[j.d][1], 1);
      for (const g of s.germes) { marque(g.c, g.r, 0); if (g.d >= 0) marque(g.c + DIRS[g.d][0], g.r + DIRS[g.d][1], 0); }
      for (const q of s.pastilles) pris[q.k] = 1;
      for (const m of s.mousses) for (const k of m.cases) pris[k] = 1;
      for (let k = 0; k < NC * NR; k++) {
        if (s.sol[k] !== 0 || pris[k] || s.flacons[k] || s.hasard() >= RE.densite) continue;
        const h = s.hasard();
        s.sol[k] = 2; s.cache[k] = h < RE.pFlacon ? 1 : h < RE.pFlacon + RE.pGerme ? 2 : 0; s.cartons++;
      }
      s.livreT = s.t;
    };
    const creer = graine => {
      let a = graine || 20261224;
      const hasard = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const s = { t: 0, acc: 0, hasard, j: { c: DEPART[0], r: DEPART[1], d: -1, p: 0, veut: -1, coup: -1, vu: 0, pose: false },
        sol: new Uint8Array(NC * NR), cache: new Uint8Array(NC * NR), flacons: new Uint8Array(NC * NR), pastilles: [], mousses: [],
        germes: RODEURS.map(([c, r], i) => ({ c, r, d: -1, p: 0, attente: 2 + i, neuf: false })), cartons: 0, score: 0, dissous: 0, ramasses: 0, neutralises: 0,
        savons: 0, prises: 0, livraisons: 0, poses: 0, arret: 0, abri: 0, msg: "", msgT: -9, livreT: -9, evts: [], fini: false };
      for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) if (PLAN[r][c] === "#") s.sol[c + r * NC] = 1;
      livrer(s); s.livreT = -9;
      return s;
    };
    const noter = (s, k, pts) => { s.score = Math.max(0, s.score + pts); s.evts.push({ k, pts, t: s.t }); if (s.evts.length > 14) s.evts.shift(); };
    const butin = (s, m, k, base) => noter(s, k, base + RE.lot * m.n++);   // chaque prise de plus d'une même pastille vaut « lot » de plus
    const annoncer = (s, msg) => { s.msg = msg; s.msgT = s.t; };
    const poser = s => {
      const j = s.j, q = caseDe(j), k = q[0] + q[1] * NC;
      j.pose = false;
      if (s.pastilles.length >= RE.tube || s.pastilles.some(o => o.k === k)) return;
      s.pastilles.push({ k, c: q[0], r: q[1], t: RE.delai }); s.poses++;
    };
    const mousser = (s, q) => {
      const m = { c: q.c, r: q.r, cases: croix(s, q.c, q.r), t: RE.mousse, n: 0 };
      s.mousses.push(m);
      for (const k of m.cases) {
        if (s.sol[k] === 2) {
          const quoi = s.cache[k];
          s.sol[k] = 0; s.cache[k] = 0; s.cartons--; s.dissous++; butin(s, m, k, RE.carton);
          if (quoi === 1) s.flacons[k] = 1;
          else if (quoi === 2) s.germes.push({ c: k % NC, r: (k - k % NC) / NC, d: -1, p: 0, attente: RE.eclosion, neuf: true });
        }
        for (const o of s.pastilles) if (o !== q && o.k === k && o.t > RE.chaine) o.t = RE.chaine;   // la mousse réveille la pastille voisine
      }
    };
    // Le préparateur avance case par case tant qu'une direction est tenue (veut) ; un appui bref (coup) vaut une case.
    const joueur = (s, dist) => {
      const j = s.j, va = d => libre(s, j.c + DIRS[d][0], j.r + DIRS[d][1]), envie = () => j.veut >= 0 ? j.veut : j.coup;
      if (j.d >= 0 && j.p > 0 && envie() === (j.d + 2) % 4) { j.c += DIRS[j.d][0]; j.r += DIRS[j.d][1]; j.p = 1 - j.p; j.d = j.vu = envie(); j.coup = -1; }   // demi-tour immédiat
      if (j.d < 0) { const e = envie(); if (e >= 0) { j.vu = e; j.coup = -1; if (va(e)) j.d = e; } }
      if (j.d < 0) return;
      j.p += dist;
      if (j.p < 1) return;
      const reste = j.p - 1, k = (j.c += DIRS[j.d][0]) + (j.r += DIRS[j.d][1]) * NC, e = envie();
      j.p = 0; j.coup = -1;
      if (s.flacons[k]) { s.flacons[k] = 0; s.ramasses++; noter(s, k, RE.flacon); }
      if (e >= 0) j.vu = e;
      j.d = e >= 0 && va(e) ? e : -1;
      if (j.d >= 0) j.p = reste;
    };
    // Un germe rôde au hasard, sans demi-tour ; de près (flair), une fois sur deux, il se rapproche du préparateur.
    const choisir = (s, g) => {
      const dos = g.d < 0 ? -1 : (g.d + 2) % 4, opts = [];
      for (let d = 0; d < 4; d++) if (d !== dos && libre(s, g.c + DIRS[d][0], g.r + DIRS[d][1])) opts.push(d);
      if (!opts.length) { g.d = dos >= 0 && libre(s, g.c + DIRS[dos][0], g.r + DIRS[dos][1]) ? dos : -1; return; }
      let d = opts[Math.floor(s.hasard() * opts.length)];
      const q = caseDe(s.j), loin = (x, y) => Math.abs(x - q[0]) + Math.abs(y - q[1]);
      if (s.abri <= 0 && loin(g.c, g.r) <= RE.flair && s.hasard() < RE.zele) { let m = 1e9; for (const o of opts) { const v = loin(g.c + DIRS[o][0], g.r + DIRS[o][1]); if (v < m) { m = v; d = o; } } }
      g.d = d;
    };
    const unPas = (s, duree) => {
      const dt = PAS, j = s.j;
      s.t += dt;
      if (s.t >= duree) { s.fini = true; return; }
      if (s.abri > 0) s.abri -= dt;
      if (s.arret > 0) { s.arret -= dt; j.pose = false; j.coup = -1; } else { if (j.pose) poser(s); joueur(s, RE.allure * dt); }
      for (let i = s.pastilles.length - 1; i >= 0; i--) { const q = s.pastilles[i]; if ((q.t -= dt) <= 0) { s.pastilles.splice(i, 1); mousser(s, q); } }
      const qj = caseDe(j), jk = qj[0] + qj[1] * NC, pj = posDe(j);
      for (let i = s.mousses.length - 1; i >= 0; i--) {
        const m = s.mousses[i];
        if ((m.t -= dt) <= 0) { s.mousses.splice(i, 1); continue; }
        if (s.abri <= 0 && m.cases.includes(jk)) { s.savons++; noter(s, jk, -RE.savon); s.arret = RE.glisse; s.abri = RE.glisse + RE.repit; annoncer(s, "Glissade dans la mousse ! −" + RE.savon); }
        for (let n = s.germes.length - 1; n >= 0; n--) {
          const g = s.germes[n], qg = caseDe(g), gk = qg[0] + qg[1] * NC;
          if (g.neuf && g.attente > 0 || !m.cases.includes(gk)) continue;   // un germe qui éclot est encore à l'abri dans son carton
          s.germes.splice(n, 1); s.neutralises++; butin(s, m, gk, RE.neutralise);
        }
      }
      if (s.cartons <= RE.reste && !s.mousses.length) { s.livraisons++; noter(s, jk, RE.livraison); livrer(s); annoncer(s, "Sas dégagé ! +" + RE.livraison + " · livraison"); }
      for (const g of s.germes) {
        if (g.attente > 0) { g.attente -= dt; continue; }
        if (g.d < 0) choisir(s, g);
        if (g.d >= 0) { g.p += RE.germe * dt; if (g.p >= 1) { g.c += DIRS[g.d][0]; g.r += DIRS[g.d][1]; g.p -= 1; choisir(s, g); if (g.d < 0) g.p = 0; } }
        const pg = posDe(g);
        if (s.abri > 0 || Math.abs(pg[0] - pj[0]) + Math.abs(pg[1] - pj[1]) >= RE.contact) continue;
        s.prises++; noter(s, jk, -RE.amende); s.abri = RE.abri; annoncer(s, "Contamination ! −" + RE.amende);
      }
    };
    const pasPastilles = (s, dt, duree) => { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s, duree); } };
    const notePastilles = s => Math.min(10, Math.floor(s.score / RE.palier));

    /* ----- Les pastilles effervescentes : dessin et commandes ----- */
    const HP = 540, T = 32, X0 = 4, Y0 = 54, BAS = Y0 + NR * T + 6, HE = 12, HC = 8, KRAFT = "#C08A4E", RUBAN = "#EBCB97";   // HE, HC : hauteur des étagères et des cartons
    const PAD = { x: 92, y: 472, pas: 43, t: 40 }, BTN = { x: 272, y: 474, r: 46 };
    const pastilles = (el, opt) => {
      const duree = opt.duree || 60, { cv, ctx, liberer } = monter(el, HP);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Les pastilles effervescentes. Déplacez le préparateur avec les flèches ou les touches Z, Q, S, D, ou avec la croix en bas à gauche. Posez une pastille (trois au plus à la fois) avec la barre d'espace ou le bouton en bas à droite, puis écartez-vous : la mousse part en croix, dissout les cartons et neutralise les germes.");
      const mq = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const s = creer(), tactile = mq("(pointer: coarse)"), calme = mq("(prefers-reduced-motion: reduce)");
      const cx = c => X0 + c * T + T / 2, cy = r => Y0 + r * T + T / 2, kx = k => cx(k % NC), ky = k => cy((k - k % NC) / NC);
      let clos = false, minuterie = 0, pad = null, eclat = -9;
      const logo = new Image(), TEINTES = [N, Y, O, P], MOUSSE = [Y, P, O, V]; logo.src = api._logo;   // la pastille porte le logo de la pharmacotechnie, et éclabousse à ses couleurs
      const tenues = [], TOUCHES = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, z: 0, w: 0, d: 1, s: 2, q: 3, a: 3 };
      const maj = () => { s.j.veut = tenues.length ? tenues[tenues.length - 1] : pad ? pad.d : -1; };
      const nom = e => e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const enfonce = e => {
        const k = nom(e), d = TOUCHES[k], pose = k === " " || k === "Enter";
        if (d === undefined && !pose || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName || "")) return;
        e.preventDefault();
        if (pose) { if (!e.repeat) { s.j.pose = true; eclat = s.t; } return; }
        if (!tenues.includes(d)) { tenues.push(d); s.j.coup = d; }
        maj();
      };
      const leve = e => { const i = tenues.indexOf(TOUCHES[nom(e)]); if (i >= 0) { tenues.splice(i, 1); maj(); } };
      const perdu = () => { tenues.length = 0; pad = null; maj(); };
      // Au doigt ou à la souris : la croix à gauche se tient (on glisse d'une flèche à l'autre sans lever le doigt), tout le côté droit pose.
      const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.width * W]; };
      const dirPad = (x, y) => { const dx = x - PAD.x, dy = y - PAD.y; return Math.max(Math.abs(dx), Math.abs(dy)) < 10 ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); };
      const appui = e => {
        e.preventDefault(); cv.focus({ preventScroll: true });
        const p = point(e);
        if (p[1] < BAS) return;
        try { cv.setPointerCapture(e.pointerId); } catch (_) { }
        if (p[0] < 190) { pad = { id: e.pointerId, d: dirPad(p[0], p[1]) }; if (pad.d >= 0) s.j.coup = pad.d; maj(); }
        else { s.j.pose = true; eclat = s.t; }
      };
      const bouge = e => { if (!pad || e.pointerId !== pad.id) return; const p = point(e), d = dirPad(p[0], p[1]); if (d >= 0 && d !== pad.d) { pad.d = d; maj(); } };
      const relache = e => { if (pad && e.pointerId === pad.id) { pad = null; maj(); } };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", relache); cv.addEventListener("pointercancel", relache); cv.addEventListener("contextmenu", menu);
      window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", relache); cv.removeEventListener("pointercancel", relache); cv.removeEventListener("contextmenu", menu);
        window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", perdu);
      };
      // Vue en volume : chaque objet a un dessus et une face avant, une ombre portée au sol, et tout est dessiné rangée par
      // rangée, du fond vers l'avant, pour que ce qui est devant cache ce qui est derrière.
      const rond = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); };
      const ombre = (x, y, rx, ry, a) => { ctx.fillStyle = "rgba(38,7,109," + (a || 0.2) + ")"; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.3); ctx.fill(); };
      const bloc = (x, y, h, dessus, face) => {                            // un pavé posé sur la case : face avant, puis dessus décalé de sa hauteur
        trait(ctx, 2);
        ctx.fillStyle = face; ctx.beginPath(); ctx.roundRect(x - 14, y - 13 - h, 28, 27 + h, 4); ctx.fill(); ctx.stroke();
        const gf = ctx.createLinearGradient(0, y + 14 - h, 0, y + 14); gf.addColorStop(0, "rgba(38,7,109,.08)"); gf.addColorStop(1, "rgba(38,7,109,.34)");
        ctx.fillStyle = gf; ctx.fillRect(x - 13, y + 14 - h, 26, h - 1);                                                   // la face avant s'assombrit vers le sol
        ctx.fillStyle = "rgba(38,7,109,.12)"; ctx.fillRect(x + 8, y + 14 - h, 5, h - 1);                                    // et vers la droite, à l'opposé de la lumière
        ctx.fillStyle = dessus; ctx.beginPath(); ctx.roundRect(x - 14, y - 13 - h, 28, 27, 4); ctx.fill();
        const gd = ctx.createLinearGradient(x - 14, y - 13 - h, x + 14, y + 14 - h); gd.addColorStop(0, "rgba(255,255,255,.34)"); gd.addColorStop(0.55, "rgba(255,255,255,0)"); gd.addColorStop(1, "rgba(38,7,109,.14)");
        ctx.fillStyle = gd; ctx.fill(); ctx.stroke();                                                                      // le dessus, éclairé depuis le fond à gauche
        ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.roundRect(x - 11, y - 10.5 - h, 22, 3, 1.5); ctx.fill();   // le reflet de l'arête
      };
      const bulles = (x, y, k, t, coul) => {                               // un paquet de mousse : quelques bulles rondes, avec leur reflet
        ombre(x + 2, y + 10, 13 * t, 4 * t, 0.12);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + k, d = i ? 8.5 : 0, r = (i ? 5.5 + (i * 7 + k) % 3 : 8) * t, bx = x + Math.cos(a) * d, by = y - 3 + Math.sin(a) * d * 0.8;
          ctx.fillStyle = i % 2 ? "#fff" : coul ? coul[(i + k) % 4] : "#E4F3FB"; ctx.strokeStyle = coul ? N : B; ctx.lineWidth = coul ? 1.2 : 1.4;
          rond(bx, by, r); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.85)"; rond(bx - r * 0.32, by - r * 0.36, r * 0.24); ctx.fill();
        }
      };
      // Les éclaboussures : des gouttes aux couleurs du logo, lancées de la pastille vers le bout de chaque bras de mousse.
      const eclabousser = (m, u) => {
        const x0 = cx(m.c), y0 = cy(m.r) - 3;
        m.cases.forEach((k, i) => {
          const dx = kx(k) - x0, dy = ky(k) - 3 - y0, loin = Math.hypot(dx, dy), n = i ? 3 : 8;
          for (let g = 0; g < n; g++) {
            const a = i ? Math.atan2(dy, dx) + (g - 1) * 0.5 : g * Math.PI / 4 + 0.39, r0 = i ? loin - 14 + u * 12 : 8 + u * 6, long = (i ? 15 : 11) + (k + g) % 3 * 3;
            ctx.save(); ctx.translate(x0, y0 - Math.sin(Math.PI * u) * 5); ctx.globalAlpha = Math.min(1, 4 * (1 - u)); goutte(ctx, a, r0, r0 + long * Math.min(1, 0.4 + u * 2), 7, TEINTES[(k + g + i) % 4]); ctx.restore();
          }
        });
      };
      const etagere = (x, y) => {
        bloc(x, y, HE, "#D3C6F7", V);
        ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 14, y + 14 - HE + 6); ctx.lineTo(x + 14, y + 14 - HE + 6); ctx.stroke();   // la tablette de la face avant
        ctx.fillStyle = N; ctx.fillRect(x - 9, y + 15 - HE, 4, 4.5); ctx.fillRect(x + 4, y + 8, 4, 4.5); ctx.fillStyle = C; ctx.fillRect(x - 3, y + 15 - HE, 4, 4.5); ctx.fillRect(x - 7, y + 8, 4, 4.5);
        ctx.fillStyle = Y; ctx.fillRect(x + 4, y + 15 - HE, 4, 4.5);
        ctx.fillStyle = "rgba(38,7,109,.5)"; ctx.fillRect(x - 9, y - 9 - HE + 6, 7, 9); ctx.fillStyle = C; ctx.fillRect(x + 1, y - 9 - HE + 4, 8, 6); ctx.fillStyle = O; ctx.fillRect(x + 2, y - HE + 4, 6, 6);   // ce qui traîne sur le dessus
      };
      const carton = (x, y, k) => {
        const haut = (1 - k) * 34;                                         // à la livraison, il tombe du haut
        ctx.save(); ctx.translate(x, y - haut); ctx.globalAlpha = Math.min(1, 0.3 + k);
        bloc(0, 0, HC, "#DDB077", KRAFT);
        ctx.fillStyle = RUBAN; ctx.fillRect(-3.5, -12 - HC, 7, 25 + HC);
        ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-14, 14 - HC); ctx.lineTo(14, 14 - HC); ctx.moveTo(-13, -HC); ctx.lineTo(-3.5, -HC); ctx.moveTo(3.5, -HC); ctx.lineTo(13, -HC); ctx.stroke();   // l'arête et les rabats
        ctx.restore();
      };
      const pastille = q => {
        const x = cx(q.c), y = cy(q.r), f = 1 - q.t / RE.delai, chute = calme ? 0 : Math.max(0, 1 - (RE.delai - q.t) / 0.16), k = calme ? 1 : 1 + Math.sin(s.t * (8 + 22 * f)) * 0.08;
        ombre(x + 2, y + 7, 12 - chute * 5, 4.5 - chute * 2, 0.22);
        ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(x, y + 4, 15, 9.5, 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * f); ctx.stroke();   // le délai qui s'écoule, tracé au sol
        if (!calme) for (let i = 0; i < 4; i++) { const u = (s.t * 1.6 + i * 0.25 + q.k * 0.13) % 1; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.strokeStyle = B; ctx.lineWidth = 1; rond(x + Math.sin(i * 2.4 + q.k) * 9, y - 8 - u * 14, 1.5 + f * 2 * (1 - u)); ctx.fill(); ctx.stroke(); }
        ctx.save(); ctx.translate(x, y - chute * 26); ctx.scale(k, k);
        trait(ctx, 2); ctx.fillStyle = "#CFC8E6"; rond(0, 2, 10.5); ctx.fill(); ctx.stroke();                              // la tranche du comprimé
        ctx.fillStyle = "#fff"; rond(0, -2, 10.5); ctx.fill();
        if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -10.5, -12.5, 21, 21); ctx.restore(); rond(0, -2, 10.5); }
        else { ctx.lineWidth = 1.5; ctx.moveTo(-6, -2); ctx.lineTo(6, -2); }
        ctx.stroke();
        ctx.restore();
      };
      const germe = g => {
        const q = posDe(g), eclot = g.attente > 0, r = eclot ? 5.5 : 8.5, x = cx(q[0]), y = cy(q[1]), saut = eclot || calme ? 0 : Math.abs(Math.sin(s.t * 6 + g.c)) * 3;
        ombre(x + 1, y + 9, r * (1 - saut * 0.06), 3, eclot ? 0.1 : 0.2);
        ctx.save(); ctx.translate(x, y - 2 - saut);
        if (eclot) ctx.globalAlpha = 0.55;
        trait(ctx, 2); ctx.fillStyle = g.neuf ? P : G; ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const a = i * Math.PI / 12, rr = r + Math.sin(a * 3 + (calme ? 0 : s.t * 5) + g.c) * 1.7; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill();
        const gg = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 0.5, 0, 0, r * 1.25); gg.addColorStop(0, "rgba(255,255,255,.38)"); gg.addColorStop(0.5, "rgba(255,255,255,0)"); gg.addColorStop(1, "rgba(38,7,109,.3)");
        ctx.fillStyle = gg; ctx.fill(); ctx.stroke();                                                                      // une boule : claire en haut à gauche, sombre en bas à droite
        ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.5, r * 0.3, r * 0.17, -0.5, 0, 6.3); ctx.fill();   // le reflet : il a du volume
        if (!eclot) { ctx.fillStyle = "#fff"; rond(-3, -1, 2.6); ctx.fill(); rond(3, -1, 2.6); ctx.fill(); ctx.fillStyle = N; rond(-3, -1, 1.2); ctx.fill(); rond(3, -1, 1.2); ctx.fill(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 2.5, 3, 0.3, 2.84); ctx.stroke(); }
        ctx.restore();
      };
      const preparateur = () => {
        const j = s.j, q = posDe(j), x = cx(q[0]), y = cy(q[1]), glisse = s.arret > 0 && !clos, marche = j.d >= 0 && !calme && !clos ? Math.abs(Math.sin(j.p * Math.PI)) * 2 : 0;
        ombre(x + 1, y + 11, 10, 3.5, 0.22);
        if (s.abri > 0 && !glisse && !clos && Math.floor(s.t * 8) % 2) return;   // il clignote tant qu'il est à l'abri
        ctx.save(); ctx.translate(x, y - 5 - marche);
        if (glisse) ctx.rotate(calme ? 0.5 : Math.sin(s.t * 14) * 0.6);
        trait(ctx, 2);
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, 11, 5, 5, 2); ctx.roundRect(1, 11, 5, 5, 2); ctx.fill();          // les sabots
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-8, -1, 16, 15, [5, 5, 3, 3]); ctx.fill(); ctx.stroke();        // la blouse
        ctx.fillStyle = "rgba(38,7,109,.12)"; ctx.fillRect(2, 1, 5, 12); ctx.fillStyle = "rgba(38,7,109,.1)"; ctx.fillRect(-7, 9, 14, 4);   // le côté et le bas de la blouse, dans l'ombre
        const gt = ctx.createRadialGradient(-3, -9, 1, 0, -6, 9); gt.addColorStop(0, "#FBE6D2"); gt.addColorStop(1, "#E3B893");
        ctx.fillStyle = gt; rond(0, -6, 8); ctx.fill(); ctx.stroke();                                                       // la tête, ronde
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(0, -7.5, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill(); ctx.stroke();   // la charlotte
        ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.ellipse(-3.5, -12.5, 3, 1.5, -0.4, 0, 6.3); ctx.fill();
        const ox = j.vu === 1 ? 1.8 : j.vu === 3 ? -1.8 : 0;
        if (j.vu !== 0) { ctx.fillStyle = N; rond(ox - 2.8, -5.5, 1.3); ctx.fill(); rond(ox + 2.8, -5.5, 1.3); ctx.fill(); ctx.fillStyle = "#fff"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(ox - 4.5, -3.2, 9, 5, 1.5); ctx.fill(); ctx.stroke(); }   // les yeux et le masque (de dos : rien)
        ctx.restore();
        if (glisse) bulles(x, y + 6, 1, 0.5);
      };
      const fleche = (d, actif) => {                                       // une touche en relief, qui s'enfonce quand on la tient
        const x = PAD.x + DIRS[d][0] * PAD.pas, y = PAD.y + DIRS[d][1] * PAD.pas, h = PAD.t / 2, e = actif ? 3 : 0;
        ctx.fillStyle = "#7C68C4"; ctx.beginPath(); ctx.roundRect(x - h, y - h + 4, PAD.t, PAD.t, 10); ctx.fill();
        ctx.fillStyle = actif ? Y : V; ctx.beginPath(); ctx.roundRect(x - h, y - h + e, PAD.t, PAD.t, 10); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.roundRect(x - h + 5, y - h + e + 4, PAD.t - 10, 4, 2); ctx.fill();
        ctx.save(); ctx.translate(x, y + e + 1); ctx.rotate(d * Math.PI / 2); ctx.fillStyle = N; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(8.5, 6.5); ctx.lineTo(-8.5, 6.5); ctx.closePath(); ctx.fill(); ctx.restore();
      };
      // Le sol du sas, dessiné une fois : un damier de dalles à joints, plus clair au centre, avec la plinthe du mur du fond.
      const sol = document.createElement("canvas"), ECH = 2;
      sol.width = NC * T * ECH; sol.height = NR * T * ECH;
      (() => {
        const g = sol.getContext("2d"); g.scale(ECH, ECH);
        for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
          g.fillStyle = (c + r) % 2 ? "#E9E3D3" : "#F6F2E7"; g.fillRect(c * T, r * T, T, T);
          g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(c * T + 1, r * T + 1, T - 2, 1.5); g.fillRect(c * T + 1, r * T + 1, 1.5, T - 2);   // l'arête éclairée de la dalle
          g.fillStyle = "rgba(38,7,109,.09)"; g.fillRect(c * T, (r + 1) * T - 1.5, T, 1.5); g.fillRect((c + 1) * T - 1.5, r * T, 1.5, T);     // le joint dans l'ombre
        }
        const l = g.createRadialGradient(NC * T / 2, NR * T * 0.45, 30, NC * T / 2, NR * T / 2, NC * T * 0.75);
        l.addColorStop(0, "rgba(255,255,255,.3)"); l.addColorStop(0.6, "rgba(255,255,255,0)"); l.addColorStop(1, "rgba(38,7,109,.16)");
        g.fillStyle = l; g.fillRect(0, 0, NC * T, NR * T);
        const m = g.createLinearGradient(0, 0, 0, 9); m.addColorStop(0, "rgba(38,7,109,.28)"); m.addColorStop(1, "rgba(38,7,109,0)");
        g.fillStyle = m; g.fillRect(0, 0, NC * T, 9);                      // l'ombre du mur du fond
        const mg = g.createLinearGradient(0, 0, 7, 0); mg.addColorStop(0, "rgba(38,7,109,.2)"); mg.addColorStop(1, "rgba(38,7,109,0)");
        g.fillStyle = mg; g.fillRect(0, 0, 7, NR * T);                     // et celle du mur de gauche
        g.save(); g.globalAlpha = 0.16; g.fillStyle = "#fff"; g.transform(1, 0, -0.55, 1, 0, 0);
        g.fillRect(NC * T * 0.42, 0, 26, NR * T); g.fillRect(NC * T * 0.42 + 38, 0, 9, NR * T); g.fillRect(NC * T * 0.95, 0, 16, NR * T); g.restore();   // le carrelage brille : reflets du plafonnier
      })();
      const dessiner = () => {
        ctx.fillStyle = N; ctx.fillRect(0, 0, W, HP);
        ctx.drawImage(sol, X0, Y0, NC * T, NR * T);
        ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.roundRect(cx(DEPART[0]) - 13, cy(DEPART[1]) - 13, 26, 26, 6); ctx.stroke(); ctx.setLineDash([]);   // la porte du sas
        // La zone que chaque pastille va mouiller : de plus en plus marquée à mesure que le délai s'écoule.
        for (const q of s.pastilles) { ctx.fillStyle = "rgba(143,199,232," + (0.25 + 0.4 * (1 - q.t / RE.delai)).toFixed(2) + ")"; for (const k of croix(s, q.c, q.r)) { ctx.beginPath(); ctx.roundRect(kx(k) - 14, ky(k) - 14, 28, 28, 6); ctx.fill(); } }
        const arrive = calme ? 1 : Math.min(1, (s.t - s.livreT) / 0.35);
        for (let k = 0; k < NC * NR; k++) if (s.sol[k]) { ctx.fillStyle = "rgba(38,7,109," + (s.sol[k] === 1 ? 0.2 : 0.17 * arrive).toFixed(2) + ")"; ctx.beginPath(); ctx.roundRect(kx(k) - 11, ky(k) - 8, 31, 27, 5); ctx.fill(); ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.roundRect(kx(k) - 9, ky(k) - 5, 34, 28, 7); ctx.fill(); ctx.globalAlpha = 1; }   // les ombres portées, vers la droite : le cœur, puis la pénombre
        // Rangée par rangée : les pavés de la rangée, puis ce qui s'y tient debout.
        const rang = e => Math.max(0, Math.min(NR - 1, Math.round(posDe(e)[1])));
        for (let r = 0; r < NR; r++) {
          for (let c = 0; c < NC; c++) {
            const k = c + r * NC, x = cx(c), y = cy(r);
            if (s.sol[k] === 1) etagere(x, y);
            else if (s.sol[k] === 2) carton(x, y, arrive);
            else if (s.flacons[k]) { const v = calme ? 0 : Math.sin(s.t * 5 + k) * 1.5; ombre(x + 1, y + 11, 7 - v, 2.5); ctx.save(); ctx.translate(x, y - 1 + v); ctx.scale(0.8, 0.8); flacon(ctx, 0, 0, 0, G); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(-5.5, -6, 2, 12); ctx.restore(); }
          }
          for (const q of s.pastilles) if (q.r === r) pastille(q);
          for (const g of s.germes) if (rang(g) === r) germe(g);
          if (rang(s.j) === r) preparateur();
        }
        for (const m of s.mousses) { const f = m.t / RE.mousse, t = calme ? 1 : Math.min(1, Math.sin(Math.PI * Math.min(1, 1.15 - f)) * 1.25); for (const k of m.cases) bulles(kx(k), ky(k), k, t, MOUSSE); eclabousser(m, calme ? 0.6 : 1 - f); }
        for (const e of s.evts) {                                          // les points gagnés ou perdus s'envolent de leur case
          const u = (s.t - e.t) / 0.9; if (u >= 1 || clos) continue;
          const x = Math.max(22, Math.min(W - 22, kx(e.k))), y = ky(e.k) - 12 - (calme ? 8 : u * 16), t = (e.pts > 0 ? "+" : "−") + Math.abs(e.pts);
          ctx.globalAlpha = 1 - u * u; ctx.lineWidth = 3.5; ctx.strokeStyle = "#fff"; ctx.lineJoin = "round"; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeText(t, x, y);
          texte(ctx, t, x, y, 14, e.pts > 0 ? N : R); ctx.globalAlpha = 1;
        }
        // Les murs du sas, en relief : le mur du fond montre sa face (plus claire en haut), les côtés et l'avant leur tranche.
        const LS = NC * T, HS = NR * T, gm = ctx.createLinearGradient(0, Y0 - 8, 0, Y0);
        gm.addColorStop(0, "#E4DAFB"); gm.addColorStop(0.3, V); gm.addColorStop(1, "#7C68C4");
        ctx.fillStyle = gm; ctx.fillRect(X0 - 3, Y0 - 8, LS + 6, 8);
        ctx.fillStyle = "#8F7BD6"; ctx.fillRect(X0 - 3, Y0, 3, HS + 3); ctx.fillStyle = V; ctx.fillRect(X0 + LS, Y0, 3, HS + 3);
        ctx.fillStyle = "#D3C6F7"; ctx.fillRect(X0 - 3, Y0 + HS, LS + 6, 3);
        // Le bas : annonces et rappel des commandes, la croix de direction, le bouton de pose avec le tube de pastilles.
        ctx.fillStyle = N; ctx.fillRect(0, Y0 + NR * T + 2, W, HP);
        const annonce = !clos && s.t - s.msgT < 1.4;
        texte(ctx, annonce ? s.msg : tactile ? "Croix : avancer · bouton : pastille" : "Flèches ou Z Q S D · Espace : pastille", 180, BAS + 12, 13, annonce ? Y : V);
        for (let d = 0; d < 4; d++) fleche(d, !clos && s.j.veut === d);
        ctx.fillStyle = "rgba(185,166,240,.35)"; rond(PAD.x, PAD.y + 2, 7); ctx.fill();
        const dispo = RE.tube - s.pastilles.length, vif = s.t - eclat < 0.12, e = vif ? 4 : 0;
        ctx.fillStyle = "#B4501F"; rond(BTN.x, BTN.y + 5, BTN.r); ctx.fill();                                              // l'épaisseur du bouton
        ctx.fillStyle = vif ? Y : dispo ? O : "#8E7FB5"; rond(BTN.x, BTN.y + e, BTN.r); ctx.fill(); ctx.strokeStyle = C; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(BTN.x, BTN.y + e, BTN.r - 8, Math.PI * 1.15, Math.PI * 1.6); ctx.stroke();
        trait(ctx, 2.2); ctx.fillStyle = "#CFC8E6"; rond(BTN.x, BTN.y - 5 + e, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; rond(BTN.x, BTN.y - 9 + e, 14); ctx.fill();
        if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, BTN.x - 14, BTN.y - 23 + e, 28, 28); ctx.restore(); rond(BTN.x, BTN.y - 9 + e, 14); } else { ctx.moveTo(BTN.x - 9, BTN.y - 9 + e); ctx.lineTo(BTN.x + 9, BTN.y - 9 + e); }
        ctx.stroke();
        texte(ctx, "Pastille", BTN.x, BTN.y + 22 + e, 13, N);
        for (let i = 0; i < RE.tube; i++) { ctx.fillStyle = i < dispo ? "#CFC8E6" : "rgba(255,251,242,.12)"; rond(BTN.x + 62, BTN.y - 16 + i * 18, 6); ctx.fill(); ctx.fillStyle = i < dispo ? "#fff" : "rgba(255,251,242,.2)"; rond(BTN.x + 62, BTN.y - 18 + i * 18, 6); ctx.fill(); }
        const n = notePastilles(s);
        bandeau(ctx, s.score + " points · " + n + "/10", duree - s.t, duree);
      };
      // Vibrations : l'état des compteurs avant et après le pas, un seul battement par image, le plus marquant d'abord.
      const vu = { rates: 0, livraisons: 0, prises: 0, parties: 0, poses: 0 };
      const vibrer = () => {
        const rates = s.savons + s.prises, prises = s.ramasses + s.neutralises, parties = s.poses - s.pastilles.length;
        const n = rates > vu.rates ? "rate" : s.livraisons > vu.livraisons ? "bravo" : prises > vu.prises ? "ok" : parties > vu.parties ? "boum" : s.poses > vu.poses ? "tic" : "";
        vu.rates = rates; vu.livraisons = s.livraisons; vu.prises = prises; vu.parties = parties; vu.poses = s.poses;
        if (n) vib(n);
      };
      const arret = boucle(dt => {
        if (!clos) {
          pasPastilles(s, dt, duree);
          vibrer();
          if (s.fini) {
            clos = true; perdu();
            const n = notePastilles(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = pl(s.savons, "glissade", "glissades") + ", " + pl(s.prises, "contamination", "contaminations") + " : " + n + " sur 10.";   // court : les autres chiffres sont dans le tableau final
            const chiffres = [[s.score, s.score > 1 ? "points" : "point"], [s.dissous, s.dissous > 1 ? "cartons" : "carton"], [s.ramasses, s.ramasses > 1 ? "flacons" : "flacon"], [s.neutralises, s.neutralises > 1 ? "germes" : "germe"]];   // pour le tableau final commun
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, Math.max(0, Math.round(s.score)), chiffres); }, 450);   // le tableau final commun prend la suite, sans panneau en double
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.pastilles = pastilles;
    Object.assign(api._coeur, { REGL_PASTILLES: RE, creerPastilles: creer, pasPastilles, notePastilles, croixPastilles: croix, casePastilles: caseDe, E_PLAN: PLAN, E_DIRS: DIRS, E_DEPART: DEPART, E_RODEURS: RODEURS });
  }
  /* ----- Fin [pastilles] ----- */

  /* ----- Repère [twirling] : le twirling ----- */
  /* La parade des seringues : le préparateur fait tournoyer une seringue (sans aiguille) comme un bâton de majorette. Elle retombe tantôt
     dans sa main gauche, tantôt dans sa main droite : on la rattrape (et on la relance du même geste) en touchant le bon côté
     au moment où elle arrive dans le gant. Plus le geste est juste, plus il rapporte ; une série sans chute ajoute un bonus.
     À mi-parcours un infuseur entre dans la danse, et si tout se passe bien, une seconde seringue pour le bouquet final. La chorégraphie est la même pour tout le monde (graine fixe) et
     calée sur le temps : un rattrapage en avance ou en retard ne change pas l'instant des suivants. */
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-twirling.js) : ils fixent la difficulté.
    // parfait, bien, juste : écarts tolérés (s) autour de l'instant d'arrivée. gel, vide : blocage de la main (s) et points perdus après un geste dans le vide.
    // pA, pC, pD : fin de l'échauffement, entrée de le deuxième objet, bouquet final à trois (parts de la durée). dA, dB, eC, eD : écarts entre deux retombées.
    // trois : le troisième objet n'entre que si le joueur a déjà marqué cette part des points possibles jusque-là.
    // serie, bonus : +1 point par tranche de « serie » rattrapages d'affilée, plafonné à « bonus ». seuils : parts du maximum.
    const RTW = { g: 1020, hmax: 250, parfait: 0.05, bien: 0.1, juste: 0.18, gel: 0.5, vide: 1, ramasse: 0.9, relance: 1, tmin: 0.6, depart: 1.9, envoi: 1.2, pA: 0.22, pC: 0.44, pD: 0.72, trois: 0.45, dA: 1.1, dB: [0.8, 0.95, 1.4], eC: [0.48, 0.54, 0.6], eD: [0.4, 0.44, 0.5], serie: 4, bonus: 3, seuils: [0.025, 0.06, 0.11, 0.18, 0.27, 0.37, 0.49, 0.63, 0.8, 0.93], plafond: 600 };
    const TW_PAS = 1 / 120, TW_MX = [96, 264], TW_YH = 330, TW_SOL = 436;
    // La chorégraphie : la liste des retombées { t : instant, m : main (0 gauche, 1 droite), b : objet lancé }.
    function choreeTwirling(duree, graine) {
      let a = graine || 20261218, m = 1, suite = 0, t = RTW.depart, k = 0;
      const h = () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
      // Jamais plus de trois retombées de suite dans la même main.
      const main = () => { let n = h() < 0.55 ? 1 - m : m; if (n === m && ++suite > 2) n = 1 - m; if (n !== m) suite = 0; m = n; return m; };
      const L = [], poser = b => L.push({ t: Math.round(t * 1000) / 1000, m: main(), b });
      while (t < duree * RTW.pA && t <= duree - 0.8) { poser(0); t += RTW.dA; }                      // échauffement : tempo régulier
      while (t < duree * RTW.pC && t <= duree - 0.8) { poser(0); const r = h(); t += RTW.dB[r < 0.5 ? 0 : r < 0.72 ? 1 : 2]; }   // le tempo varie, avec de grands lancers
      while (t < duree * RTW.pD && t <= duree - 0.8) { poser(k++ % 2); t += RTW.eC[Math.floor(h() * RTW.eC.length)]; }   // deux objets, en alternance
      k = 0; while (t <= duree - 0.8) { poser(k++ % 3); t += RTW.eD[Math.floor(h() * RTW.eD.length)]; }                 // bouquet final : trois spatules, à tour de rôle
      return L;
    }
    const gainTwirling = (q, serie) => q + Math.min(RTW.bonus, Math.floor(serie / RTW.serie));
    // Où est l'objet b à l'instant t ? En vol : une cloche d'une main à l'autre, qui se prolonge jusqu'au sol si personne ne la rattrape.
    const placerTwirling = (b, t) => {
      if (b.etat === "main") { b.x = TW_MX[b.m]; b.y = TW_YH; b.rot = 0; return b; }
      if (b.etat === "sol") return b;
      const u = (t - b.t0) / (b.t1 - b.t0);
      b.x = borne(b.x0 + (b.x1 - b.x0) * u + b.bombe * Math.sin(Math.PI * borne(u, 0, 1)), 16, W - 16);
      b.y = TW_YH - 4 * b.h * u * (1 - u);
      b.rot = 2 * Math.PI * b.tours * u;
      return b;
    };
    // L'objet b quitte la main b.m à l'instant t, pour retomber à l'heure dite dans la main prévue par la chorégraphie.
    const envolTwirling = (b, t) => {
      const e = b.liste[b.i], T = e.t - t;
      b.etat = "vol"; b.t0 = t; b.t1 = e.t; b.m1 = e.m; b.x0 = TW_MX[b.m]; b.x1 = TW_MX[e.m];
      b.h = Math.min(RTW.hmax, RTW.g * T * T / 8); b.tours = Math.max(1, Math.round(T * 1.7)); b.bombe = b.m === e.m ? (e.m ? 16 : -16) : 0;
    };
    const creerTwirling = (duree, graine) => {
      const choree = choreeTwirling(duree, graine);
      const batons = [0, 1, 2].map(k => {
        const liste = choree.filter(e => e.b === k), tl = liste.length ? Math.max(0.3, liste[0].t - (k ? RTW.relance : RTW.envoi)) : Infinity;
        return placerTwirling({ k, liste, i: 0, etat: "main", m: k === 1 ? 0 : 1, tl, entree: k ? tl - 1.5 : 0, x: 0, y: 0, rot: 0 }, 0);
      });
      let max = 0; choree.forEach((e, i) => { max += gainTwirling(3, i + 1); e.cumul = max; });    // cumul : le maximum possible jusqu'à cette retombée
      // q : rattrapages par qualité (1 juste, 2 bien, 3 parfait). geste : dernier appui de chaque main. gel : fin du blocage de chaque main.
      return { t: 0, acc: 0, duree, choree, batons, max, points: 0, serie: 0, meilleure: 0, pris: 0, q: [0, 0, 0, 0], tombees: 0, vides: 0, gel: [0, 0], geste: [-9, -9], ev: null, evT: -9, trois: null, fini: false };
    };
    // Un geste de la main m (0 gauche, 1 droite), « sup » secondes après le dernier pas affiché.
    // Rend la qualité du rattrapage (1 à 3), ou 0 pour un geste dans le vide : il coûte un point, la série repart de zéro
    // et la main reste fermée un instant. Taper à tout-va ne paie donc pas : un appui sur une main encore fermée prolonge son blocage.
    const frapperTwirling = (s, m, sup) => {
      if (s.fini) return 0;
      const t = s.t + s.acc + (sup || 0);
      s.geste[m] = t;
      let b = null, d = RTW.juste;
      if (s.gel[m] <= t) for (const c of s.batons) if (c.etat === "vol" && c.m1 === m && Math.abs(t - c.t1) <= d) { b = c; d = Math.abs(t - c.t1); }
      if (!b) { s.gel[m] = t + RTW.gel; s.vides++; s.serie = 0; s.points = Math.max(0, s.points - RTW.vide); s.ev = { q: -1, m }; s.evT = s.t; return 0; }
      const q = d <= RTW.parfait ? 3 : d <= RTW.bien ? 2 : 1;
      s.serie++; s.meilleure = Math.max(s.meilleure, s.serie); s.pris++; s.q[q]++;
      const gain = gainTwirling(q, s.serie); s.points += gain;
      s.ev = { q, m, gain }; s.evT = s.t;
      b.m = m; b.i++;
      if (b.i < b.liste.length) envolTwirling(b, t); else { b.etat = "main"; b.tl = Infinity; }
      placerTwirling(b, t);
      return q;
    };
    const unPasTwirling = s => {
      s.t += TW_PAS;
      // Le troisième objet se mérite : au moment d'entrer, il faut avoir marqué une part suffisante des points possibles jusque-là.
      const b3 = s.batons[2];
      if (s.trois === null && b3.liste.length && s.t >= b3.entree) {
        let possible = 0; for (const e of s.choree) if (e.t + RTW.juste < s.t) possible = e.cumul;
        s.trois = s.points >= RTW.trois * possible; s.troisT = s.t;
        if (!s.trois) { b3.liste = []; b3.tl = Infinity; b3.absent = true; }
      }
      for (const b of s.batons) {
        if (b.etat === "main") { if (s.t >= b.tl) envolTwirling(b, b.tl); }
        else if (b.etat === "vol") {
          if (s.t > b.t1 + RTW.juste) {
            // Trop tard : l'objet tombe. Le préparateur la ramasse et la relance pour la première retombée encore jouable.
            b.etat = "chute"; s.tombees++; s.serie = 0; s.ev = { q: 0, m: b.m1 }; s.evT = s.t;
            let k = b.i + 1; while (k < b.liste.length && b.liste[k].t < s.t + RTW.ramasse + RTW.tmin) k++;
            b.i = k; b.tl = k < b.liste.length ? Math.max(s.t + RTW.ramasse, b.liste[k].t - RTW.relance) : Infinity;
          }
        } else if (b.etat === "sol" && s.t >= b.tl - 0.35) { b.etat = "main"; b.m = b.x < W / 2 ? 0 : 1; }
        placerTwirling(b, s.t);
        if (b.etat === "chute" && b.y >= TW_SOL - 6) { b.etat = "sol"; b.y = TW_SOL - 6; b.rot = Math.PI / 2; }
      }
      if (s.t >= s.duree) s.fini = true;
    };
    const pasTwirling = (s, dt) => { s.acc += dt; while (s.acc >= TW_PAS && !s.fini) { s.acc -= TW_PAS; unPasTwirling(s); } };
    // La note : le nombre de paliers atteints, chaque palier étant une part du maximum de la chorégraphie.
    const palierTwirling = (s, i) => Math.max(1, Math.ceil(RTW.seuils[i] * s.max));
    const noteTwirling = s => RTW.seuils.filter((_, i) => s.points >= palierTwirling(s, i)).length;
    const brutTwirling = s => Math.min(RTW.plafond, s.points);

    /* --- Dessin et commandes (navigateur seulement) --- */
    const twirling = (el, opt) => {
      const duree = opt.duree || 50, { cv, ctx, xDe, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "La parade des seringues. La seringue tournoie et retombe dans la main gauche ou la main droite du préparateur : touchez ou cliquez le côté où elle retombe, au moment où elle arrive dans le gant. Un infuseur la rejoint en cours de partie, puis une seconde seringue si tout se passe bien. Au clavier : flèche gauche et flèche droite, ou F et J.");
      const s = creerTwirling(duree), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      let clos = false, minuterie = 0, vu = performance.now(), joue = false, tFin = 0, salve = 0;
      // L'appui est daté au plus juste : le temps écoulé depuis la dernière image s'ajoute à l'horloge du jeu.
      // Le geste vibre selon son verdict : dans le vide, rattrapé, parfait, ou palier de série (les mêmes paliers que l'annonce de combo).
      const geste = m => {
        if (clos) return; joue = true;
        const q = frapperTwirling(s, m, borne((performance.now() - vu) / 1000, 0, 0.05));
        vib(!q ? "rate" : (s.serie % RTW.serie === 0 && s.serie / RTW.serie <= RTW.bonus) || (s.serie >= 20 && s.serie % 10 === 0) ? "bravo" : q === 3 ? "ok" : "tic");
      };
      const TOUCHES = { ArrowLeft: 0, ArrowRight: 1, f: 0, F: 0, j: 1, J: 1 };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (e.pointerType === "mouse" && e.button > 0) return; geste(xDe(e) < W / 2 ? 0 : 1); };
      const enfonce = e => {
        if (!(e.key in TOUCHES) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return;
        e.preventDefault(); if (!e.repeat) geste(TOUCHES[e.key]);
      };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce);
      const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); };
      const TEINTES = [O, "#4FA3D9", "#C2409B"];
      // Les objets lancés : une seringue (sans aiguille, bouchon en place), un infuseur, puis une seconde seringue.
      // rot = 0 : l'objet est tenu droit dans le gant. Un léger dégradé leur donne du volume.
      const spatule = (x, y, rot, teinte, alpha) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
        const volume = (x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.45, "rgba(255,255,255,.25)"); g.addColorStop(1, "rgba(38,7,109,.22)"); return g; };
        trait(ctx, 2.2);
        if (teinte === TEINTES[1]) {
          // L'infuseur : une coque transparente, le ballonnet plein à l'intérieur, le bouchon et un bout de tubulure.
          ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 15); ctx.bezierCurveTo(0, 26, 12, 24, 9, 17); ctx.stroke();
          ctx.fillStyle = B; ctx.beginPath(); ctx.arc(9, 16, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          trait(ctx, 2.2); ctx.fillStyle = "#F3F7FB"; ctx.beginPath(); ctx.roundRect(-11, -16, 22, 31, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = teinte; ctx.beginPath(); ctx.ellipse(0, 0, 7, 11, 0, 0, 6.3); ctx.fill();
          ctx.fillStyle = volume(-11, 11); ctx.beginPath(); ctx.roundRect(-11, -16, 22, 31, 8); ctx.fill();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, -23, 12, 8, 2); ctx.fill();
        } else {
          // La seringue : le corps gradué et son produit, le bouchon, les ailettes, le piston et son poussoir.
          ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 22); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-7, 21, 14, 4, 2); ctx.fill();
          ctx.fillStyle = "#F3F7FB"; ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.fill();
          ctx.fillStyle = teinte; ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 19, 2); ctx.fill();
          ctx.fillStyle = N; ctx.fillRect(-6.5, 3, 13, 3);                                             // le joint du piston
          ctx.fillStyle = volume(-6.5, 6.5); ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.fill();
          ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.stroke();
          ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-6.5, -11 + i * 4.5); ctx.lineTo(-1.5, -11 + i * 4.5); } ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-10.5, 11, 21, 3.5, 1.5); ctx.fill();    // les ailettes
          ctx.fillStyle = Y; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-3, -24, 6, 9, 2); ctx.fill(); ctx.stroke();   // le bouchon
        }
        ctx.restore();
      };
      const rond = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); };
      const FANIONS = [Y, O, P, V, G, B];
      const bonus = () => Math.min(RTW.bonus, Math.floor(s.serie / RTW.serie));
      // Les effets : confettis, paillettes (k = "p") et rubans (k = "r") dans parts, annonce de combo dans pop. Rien de tout cela en mouvements réduits.
      let parts = [], pop = null, serieVue = 0, evVu = -9, secousse = -9;
      const jet = (x, y, n, coul, force, bas) => { if (calme) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = force * (0.4 + Math.random() * 0.6); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (bas ? 0 : force * 0.5), vie: 0.5 + Math.random() * 0.5, age: 0, c: coul || FANIONS[i % 6], r: 2 + Math.random() * 2.5, tour: Math.random() * 6 }); } };
      const paillettes = (x, y, n, rayon) => { if (calme) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, d = Math.random() * rayon; parts.push({ k: "p", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vx: Math.cos(a) * 26, vy: -10 - Math.random() * 30, vie: 0.7 + Math.random() * 0.8, age: 0, c: clos ? [Y, C, "#fff", P][i % 4] : [O, "#E0B400", "#C2409B", V][i % 4], r: 3 + Math.random() * 3.5, tour: Math.random() * 6 }); } };
      const rubans = n => { if (calme) return; for (let i = 0; i < n; i++) parts.push({ k: "r", x: 20 + Math.random() * (W - 40), y: 44 - Math.random() * 50, vx: 0, vy: 95 + Math.random() * 70, vie: 2.2 + Math.random(), age: 0, c: FANIONS[(i + (Math.random() * 6 | 0)) % 6], r: 5 + Math.random() * 4, tour: Math.random() * 6 }); };
      function effets(dt) {
        if (s.evT !== evVu) {                                                                        // un nouveau geste vient d'être jugé
          evVu = s.evT; const e = s.ev;
          if (e && e.q === 3) paillettes(TW_MX[e.m], TW_YH, 5 + 2 * bonus(), 26);
          if (e && e.q === 0) { secousse = s.t; vib("rate"); }
        }
        if (s.serie > serieVue) {
          const k = Math.floor(s.serie / RTW.serie);
          if (s.serie % RTW.serie === 0 && k <= RTW.bonus) { pop = { txt: "Combo ! bonus +" + k, t: s.t, c: [V, Y, O][k - 1] }; jet(180, 150, 10 + 6 * k, null, 190); rubans(4 + 3 * k); paillettes(180, 150, 12 + 6 * k, 110); }
          else if (s.serie >= 20 && s.serie % 10 === 0) { pop = { txt: "Série de " + s.serie + " !", t: s.t, c: O }; rubans(12); paillettes(180, 180, 26, 150); }
        } else if (s.serie < serieVue && serieVue >= RTW.serie) pop = { txt: "Série rompue", t: s.t, c: "#C9C3DA", bas: true };
        serieVue = s.serie;
        for (const q of parts) { q.age += dt; q.vy += (q.k === "r" ? 0 : q.k === "p" ? 70 : 520) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.tour += dt * 9; }
        parts = parts.filter(q => q.age < q.vie && q.y < (clos ? H + 60 : TW_SOL));
      }
      function decor() {
        const t = tAff(), k = bonus();
        // La salle de préparation, vue en perspective : plafond, murs fuyants, mur du fond, carrelage. Point de fuite au centre.
        const FX = 180, FY = 236, G0 = 46, D0 = 314, HT = 72, BAS = 398;                            // le mur du fond : de G0 à D0, de HT à BAS
        const mur = ctx.createLinearGradient(0, HT, 0, BAS); mur.addColorStop(0, "#E3DDF6"); mur.addColorStop(1, "#F5F2FC");
        ctx.fillStyle = "#CFC6EC"; ctx.fillRect(0, 0, W, H);                                         // les murs de côté, dans l'ombre
        ctx.fillStyle = "#F4F1FB"; ctx.beginPath(); ctx.moveTo(0, 39); ctx.lineTo(W, 39); ctx.lineTo(D0, HT); ctx.lineTo(G0, HT); ctx.closePath(); ctx.fill();   // le plafond
        ctx.fillStyle = mur; ctx.fillRect(G0, HT, D0 - G0, BAS - HT);                                // le mur du fond
        const sol = ctx.createLinearGradient(0, BAS, 0, H); sol.addColorStop(0, "#E9DDB4"); sol.addColorStop(1, "#F9EDC6");
        ctx.fillStyle = sol; ctx.beginPath(); ctx.moveTo(G0, BAS); ctx.lineTo(D0, BAS); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill(); ctx.save(); ctx.clip();
        // Le carrelage : les joints fuient vers le point de fuite, les rangées se resserrent vers le fond.
        ctx.strokeStyle = "rgba(38,7,109,.13)"; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let i = -6; i <= 6; i++) { const xb = FX + i * 60, k = (BAS - FY) / (H - FY); ctx.moveTo(FX + (xb - FX) * k, BAS); ctx.lineTo(xb, H); }
        for (const y of [407, 419, 436, 458]) { const k = (y - FY) / (BAS - FY); ctx.moveTo(FX + (G0 - FX) * k, y); ctx.lineTo(FX + (D0 - FX) * k, y); }
        ctx.stroke(); ctx.restore();
        // Les arêtes de la salle, et la plinthe.
        ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.moveTo(0, 39); ctx.lineTo(G0, HT); ctx.lineTo(G0, BAS); ctx.lineTo(0, H); ctx.moveTo(W, 39); ctx.lineTo(D0, HT); ctx.lineTo(D0, BAS); ctx.lineTo(W, H); ctx.moveTo(G0, HT); ctx.lineTo(D0, HT); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.3)"; ctx.fillRect(G0, BAS - 5, D0 - G0, 5);
        // Mur de gauche : la porte du sas, avec son hublot (en perspective).
        ctx.fillStyle = "#BDB2E2"; ctx.beginPath(); ctx.moveTo(8, 196); ctx.lineTo(36, 206); ctx.lineTo(36, 408); ctx.lineTo(8, 458); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.stroke();
        ctx.fillStyle = "#EAF4FB"; ctx.beginPath(); ctx.ellipse(22, 262, 8, 17, 0.08, 0, 6.3); ctx.fill(); ctx.stroke();
        // Mur de droite : le passe-plat, par où sortent les préparations libérées.
        ctx.fillStyle = "#EAF4FB"; ctx.beginPath(); ctx.moveTo(324, 248); ctx.lineTo(352, 240); ctx.lineTo(352, 318); ctx.lineTo(324, 312); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.45)"; ctx.beginPath(); ctx.moveTo(324, 312); ctx.lineTo(352, 318); ctx.lineTo(352, 324); ctx.lineTo(324, 317); ctx.closePath(); ctx.fill();
        // Au fond à gauche : le poste de sécurité (la hotte), sa vitre inclinée, ses deux manchettes, son piètement.
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.ellipse(110, BAS + 2, 62, 6, 0, 0, 6.3); ctx.fill();
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)";
        ctx.fillStyle = "#D7D0EF"; ctx.fillRect(62, 344, 6, 54); ctx.fillRect(152, 344, 6, 54);     // les pieds
        ctx.fillStyle = "#C3B9E6"; ctx.beginPath(); ctx.moveTo(160, 196); ctx.lineTo(172, 206); ctx.lineTo(172, 352); ctx.lineTo(160, 344); ctx.closePath(); ctx.fill(); ctx.stroke();   // le flanc, qui donne l'épaisseur
        ctx.fillStyle = "#FBFAFE"; ctx.beginPath(); ctx.roundRect(58, 196, 102, 148, 5); ctx.fill(); ctx.stroke();   // le caisson
        ctx.fillStyle = "#D7D0EF"; ctx.fillRect(58, 196, 102, 26); ctx.strokeRect(58, 196, 102, 26);  // le bandeau du ventilateur
        ctx.fillStyle = G; rond(72, 209, 3.2); ctx.fill(); ctx.fillStyle = "rgba(38,7,109,.4)"; for (let x = 90; x < 150; x += 7) ctx.fillRect(x, 204, 3, 10);
        const vitre = ctx.createLinearGradient(66, 228, 152, 300); vitre.addColorStop(0, "#DDF0FA"); vitre.addColorStop(0.5, "#F6FBFE"); vitre.addColorStop(1, "#CFE7F5");
        ctx.fillStyle = vitre; ctx.beginPath(); ctx.moveTo(66, 230); ctx.lineTo(152, 230); ctx.lineTo(152, 304); ctx.lineTo(66, 304); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(76, 290); ctx.lineTo(104, 238); ctx.moveTo(90, 292); ctx.lineTo(112, 252); ctx.stroke();   // les reflets
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.fillStyle = "#EDEAF6"; ctx.fillRect(58, 304, 102, 40); ctx.strokeRect(58, 304, 102, 40);
        for (const x of [88, 130]) { ctx.fillStyle = V; ctx.beginPath(); ctx.ellipse(x, 324, 13, 11, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.ellipse(x, 324, 6, 5, 0, 0, 6.3); ctx.fill(); }
        // Au fond à droite : deux étagères de flacons, avec leur tranche, et l'horloge de la salle.
        for (const y of [250, 304]) {
          ctx.fillStyle = "rgba(38,7,109,.5)"; ctx.fillRect(206, y, 96, 4); ctx.fillStyle = "rgba(38,7,109,.25)"; ctx.beginPath(); ctx.moveTo(206, y + 4); ctx.lineTo(302, y + 4); ctx.lineTo(296, y + 9); ctx.lineTo(212, y + 9); ctx.closePath(); ctx.fill();
          [20, 48, 76].forEach((dx, i) => flacon(ctx, 206 + dx, y - 14, 0, FANIONS[(i + (y > 260 ? 3 : 0)) % 6]));
        }
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.fillStyle = "#FBFAFE"; rond(254, 170, 15); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(254, 170); ctx.lineTo(254, 160); ctx.moveTo(254, 170); ctx.lineTo(261, 174); ctx.stroke();
        ctx.globalAlpha = 1;
        // Les plafonniers : leur lumière tombe sur le préparateur, et monte avec le bonus de série.
        for (const m of [0, 1]) {
          const x0 = m ? 248 : 112, xc = (m ? 222 : 138) + (calme ? 0 : Math.sin(t * 1.3 + m * 2) * 14 * (k ? 1 : 0.3));
          const g = ctx.createLinearGradient(x0, 58, xc, TW_SOL); g.addColorStop(0, "rgba(236,213,103," + (0.14 + 0.12 * k) + ")"); g.addColorStop(1, "rgba(236,213,103,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 30, 58); ctx.lineTo(x0 + 30, 58); ctx.lineTo(xc + 84, TW_SOL); ctx.lineTo(xc - 84, TW_SOL); ctx.closePath(); ctx.fill();
          ctx.fillStyle = k ? "#FFF6C9" : "#FFFFFF"; ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 - 40, 50); ctx.lineTo(x0 + 40, 50); ctx.lineTo(x0 + 32, 62); ctx.lineTo(x0 - 32, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // La guirlande de fanions, sous le bandeau : elle s'illumine fanion après fanion avec la série.
        const yG = x => 46 + 16 * Math.sin(Math.PI * x / W);
        ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, yG(x)); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const x = 15 + i * 30, y = yG(x), vif = i < s.serie;
          ctx.fillStyle = FANIONS[i % 6]; ctx.globalAlpha = vif ? 1 : 0.38; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 15); ctx.closePath(); ctx.fill();
          if (vif) { ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
      }
      const tAff = () => s.t + s.acc;
      function preparateur() {
        const t = tAff();
        ctx.fillStyle = "rgba(38,7,109,.13)"; ctx.beginPath(); ctx.ellipse(180, TW_SOL + 3, 60, 7, 0, 0, 6.3); ctx.fill();
        trait(ctx, 10); ctx.beginPath(); ctx.moveTo(168, 416); ctx.lineTo(168, TW_SOL - 4); ctx.moveTo(192, 416); ctx.lineTo(192, TW_SOL - 4); ctx.stroke();
        const hy = m => TW_YH + 3 + (!calme && t - s.geste[m] < 0.12 ? -5 : 0);
        if (!calme && t - secousse < 0.3) ctx.translate(Math.sin((t - secousse) * 60) * 2.5, 0);       // un sursaut quand un objet tombe
        for (const m of [0, 1]) {                                                                    // les bras, levés vers les gants
          const ex = 180 + (m ? 24 : -24), bras = () => { ctx.beginPath(); ctx.moveTo(ex, 364); ctx.quadraticCurveTo((ex + TW_MX[m]) / 2 + (m ? 10 : -10), 392, TW_MX[m], hy(m) + 8); ctx.stroke(); };
          trait(ctx, 15); bras(); ctx.strokeStyle = C; ctx.lineWidth = 9; bras();
        }
        trait(ctx, 3); ctx.fillStyle = C;                                                            // la blouse
        ctx.beginPath(); ctx.moveTo(154, 352); ctx.lineTo(206, 352); ctx.quadraticCurveTo(216, 392, 213, 424); ctx.lineTo(147, 424); ctx.quadraticCurveTo(144, 392, 154, 352); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 168, 376, 24, 24);
        ctx.fillStyle = "#F4D6BF"; rond(180, 326, 20); ctx.fill(); ctx.stroke();                     // la tête, la charlotte, le masque
        ctx.fillStyle = B; ctx.beginPath(); ctx.ellipse(180, 319, 24, 17, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(165, 331, 30, 14, 6); ctx.fill(); ctx.stroke();
        // Les yeux suivent l'objet qui vole.
        const v = s.batons.find(b => b.etat === "vol" || b.etat === "chute"), a = v ? Math.atan2(v.y - 324, v.x - 180) : -Math.PI / 2;
        ctx.fillStyle = N; for (const x of [173, 187]) { rond(x + Math.cos(a) * 1.8, 325 + Math.sin(a) * 1.8, 2.3); ctx.fill(); }
        for (const m of [0, 1]) {                                                                    // les gants
          const bloque = s.gel[m] > t;
          trait(ctx, 3); ctx.fillStyle = bloque ? "#C9C3DA" : t - s.geste[m] < 0.12 ? Y : V; rond(TW_MX[m], hy(m), 13); ctx.fill(); ctx.stroke();
        }
      }
      function dessiner() {
        const t = tAff();
        decor();
        // Les deux côtés à toucher, au pied de la scène.
        for (const m of [0, 1]) {
          const bloque = s.gel[m] > t, vif = t - s.geste[m] < 0.12;
          ctx.fillStyle = bloque ? "rgba(216,64,43,.22)" : vif ? Y : "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.roundRect(m ? 186 : 10, 447, 164, 26, 13); ctx.fill();
          texte(ctx, m ? (tactile ? "DROITE" : "DROITE →") : (tactile ? "GAUCHE" : "← GAUCHE"), m ? 268 : 92, 461, 12, bloque ? "rgba(216,64,43,.8)" : "rgba(38,7,109,.6)");
        }
        ctx.save(); preparateur(); ctx.restore();
        // Le repère de rythme : un anneau se referme sur le gant où l'objet va retomber.
        if (!clos) for (const b of s.batons) {
          if (b.etat !== "vol") continue;
          const r = b.t1 - t;
          if (r > 0.75 || r < -RTW.juste) continue;
          ctx.globalAlpha = borne(1.15 - r / 0.75, 0, 1); ctx.strokeStyle = Math.abs(r) <= RTW.parfait ? O : N; ctx.lineWidth = Math.abs(r) <= RTW.parfait ? 4.5 : 3;
          rond(TW_MX[b.m1], TW_YH + 3, 16 + Math.max(0, r) * 62); ctx.stroke(); ctx.globalAlpha = 1;
        }
        for (const b of s.batons) {
          if (t < b.entree || b.absent) continue;
          if (!calme && b.etat === "vol") {
            const k = bonus();
            if (k) {                                                                                 // en combo, l'objet traîne un ruban à sa couleur
              ctx.strokeStyle = TEINTES[b.k]; ctx.lineCap = "round";
              let o = placerTwirling(Object.assign({}, b), t);
              for (let i = 1; i <= 4 + 3 * k; i++) { const q = placerTwirling(Object.assign({}, b), Math.max(b.t0, t - i * 0.022)); ctx.globalAlpha = 0.5 * (1 - i / (5 + 3 * k)); ctx.lineWidth = 7 - i * 0.4; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke(); o = q; }
              ctx.globalAlpha = 1;
            }
            for (let i = 3; i >= 1; i--) { const o = placerTwirling(Object.assign({}, b), t - i * 0.03); spatule(o.x, o.y, o.rot, TEINTES[b.k], 0.1); }
          }
          const o = b.etat === "vol" || b.etat === "chute" ? placerTwirling(Object.assign({}, b), t) : b;
          spatule(o.x + (b.etat === "main" ? (b.k - 1) * 5 : 0), o.y - (b.etat === "main" ? 6 : 0), o.rot, TEINTES[b.k], 1);
        }
        if (!clos) confettis();
        function confettis() { for (const q of parts) {
          const a = 1 - q.age / q.vie;
          if (q.k === "r") {                                                                         // un ruban : il descend en ondulant
            ctx.globalAlpha = Math.min(1, a * 3) * 0.9; ctx.strokeStyle = q.c; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.beginPath();
            for (let i = 0; i <= 9; i++) ctx.lineTo(q.x + Math.sin(q.age * 6 + i * 0.75 + q.tour) * q.r, q.y - i * 6);
            ctx.stroke();
          } else if (q.k === "p") {                                                                  // une paillette : une étoile à quatre branches qui scintille
            ctx.globalAlpha = a * (0.45 + 0.55 * Math.abs(Math.sin(q.age * 18 + q.tour))); ctx.fillStyle = q.c; ctx.beginPath();
            for (let i = 0; i < 8; i++) { const r = i % 2 ? q.r * 0.3 : q.r, b = i * Math.PI / 4; ctx.lineTo(q.x + Math.cos(b) * r, q.y + Math.sin(b) * r); }
            ctx.fill();
          } else { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.tour); ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(-q.r, -q.r * 0.6, q.r * 2, q.r * 1.2); ctx.restore(); }
        }
        ctx.globalAlpha = 1; }
        // Les annonces : l'entrée des spatules, les combos.
        const b2 = s.batons[1], b3 = s.batons[2];
        const annonce = (txt, y, fond, encre) => { ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(40, y - 16, 280, 32, 16); ctx.fill(); texte(ctx, txt, 180, y + 1, 15, encre); };
        if (!clos && b2.liste.length && t > b2.entree && t < b2.entree + 2.4) annonce("Et maintenant, un infuseur !", 120, N, Y);
        if (!clos && s.trois !== null && t < s.troisT + 2.6) annonce(s.trois ? "Bouquet final : trois à la fois !" : "La seconde seringue reste dans son sachet", 120, s.trois ? O : N, s.trois ? N : C);
        if (pop && !clos && t - pop.t < 1.1) {
          const a = t - pop.t, z = calme ? 1 : 1 + 0.35 * Math.max(0, 1 - a * 6);
          ctx.save(); ctx.translate(180, pop.bas ? 270 : 164); ctx.scale(z, z); ctx.globalAlpha = Math.min(1, (1.1 - a) * 3);
          trait(ctx, 3); ctx.fillStyle = pop.c; ctx.beginPath(); ctx.roundRect(-96, -17, 192, 34, 17); ctx.fill(); ctx.stroke();
          texte(ctx, pop.txt, 0, 1, 16, N); ctx.restore();
        }
        // Le résultat du dernier geste.
        const dtE = s.t - s.evT, e = s.ev;
        if (e && dtE < 0.8 && !clos) {
          if (e.q) {
            if (!calme && e.q === 3) { ctx.globalAlpha = 1 - dtE / 0.8; ctx.strokeStyle = O; ctx.lineWidth = 4; rond(TW_MX[e.m], TW_YH + 3, 18 + dtE * 40); ctx.stroke(); ctx.globalAlpha = 1; }
            const x = e.m ? 286 : 74, y = 388 - (calme ? 0 : Math.min(dtE, 0.3) * 20);
            ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(x - 62, y - 14, 124, 28, 14); ctx.fill();
            texte(ctx, e.q < 0 ? "Dans le vide −" + RTW.vide : ["", "Juste", "Bien", "Parfait !"][e.q] + " +" + e.gain, x, y + 1, e.q < 0 ? 13 : 14, e.q === 3 ? Y : e.q < 0 ? P : C);
          } else texte(ctx, "À terre… on ramasse !", 180, 290, 14, "rgba(38,7,109,.75)");
        }
        if (s.serie >= 2 && !clos) {                                                                  // le compteur de série, et ses trois pastilles de bonus
          const k = bonus();
          ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(112, 72, 136, 24, 12); ctx.fill();
          texte(ctx, "Série " + s.serie, 158, 85, 13, k ? Y : C);
          for (let i = 0; i < RTW.bonus; i++) { ctx.fillStyle = i < k ? [V, Y, O][i] : "rgba(255,251,242,.25)"; rond(206 + i * 14, 84, 4.6); ctx.fill(); }
        }
        if (t < 6 && !clos && !joue) {
          ctx.globalAlpha = Math.min(1, 6 - t) * 0.94;
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 196, 332, 46, 16); ctx.fill();
          texte(ctx, tactile ? "Touchez le côté où la seringue retombe," : "Cliquez le côté où elle retombe (ou ← →),", 180, 211, 13, Y);
          texte(ctx, "pile quand elle arrive dans le gant", 180, 228, 13, Y);
          ctx.globalAlpha = 1;
        }
        const n = noteTwirling(s);
        bandeau(ctx, s.points + " pts · " + n + "/10" + (n < 10 ? " · palier à " + palierTwirling(s, n) : ""), duree - s.t, duree);
        if (clos) {
          // Le tableau final : la note en grand au cœur du logo de l'unité, et quelques chiffres de la partie.
          ctx.fillStyle = "rgba(38,7,109,.8)"; ctx.fillRect(0, 39, W, H - 39);
          const z = calme ? 1 : 1 + 0.03 * Math.sin(tFin * 3) + 0.25 * Math.max(0, 1 - tFin * 4);
          ctx.save(); ctx.translate(180, 196); ctx.scale(z, z);
          ctx.fillStyle = C; rond(0, 0, 124); ctx.fill();
          if (logo.complete && logo.naturalWidth) { ctx.save(); if (!calme) ctx.rotate(Math.sin(tFin * 0.9) * 0.05); ctx.drawImage(logo, -122, -119, 244, 244); ctx.restore(); }
          trait(ctx, 4); ctx.fillStyle = N; rond(0, 0, 60); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke();
          texte(ctx, String(n), n === 10 ? -14 : -10, -3, 62, Y); texte(ctx, "/10", n === 10 ? 38 : 30, 12, 20, C);
          ctx.restore();
          const stats = [[s.points, s.points > 1 ? "points" : "point"], [s.pris + "/" + s.choree.length, "rattrapées"], [s.q[3], s.q[3] > 1 ? "parfaits" : "parfait"], [s.meilleure, "série max"]];
          ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(12, 340, 336, 64, 16); ctx.fill(); trait(ctx, 3); ctx.stroke();
          stats.forEach((q, i) => { const x = 54 + i * 84; texte(ctx, String(q[0]), x, 363, 21, N); texte(ctx, q[1], x, 387, 11, "rgba(38,7,109,.7)"); if (i) { ctx.strokeStyle = "rgba(38,7,109,.18)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 42, 350); ctx.lineTo(x - 42, 394); ctx.stroke(); } });
          texte(ctx, s.trois ? "Bouquet final à trois réussi !" : n >= 5 ? "Belle parade !" : "La parade est libérée", 180, 424, 14, Y);
          confettis();                                                                               // rubans et paillettes passent devant le tableau
        }
      }
      const arret = boucle(dt => {
        vu = performance.now();
        if (!clos) {
          pasTwirling(s, dt); effets(dt);
          if (s.fini) {
            clos = true; serieVue = s.serie; vib("fin"); if (s.points) { rubans(14); paillettes(180, 196, 30, 150); }
            const n = noteTwirling(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = pl(s.pris, "rattrapage", "rattrapages") + " sur " + s.choree.length + ", dont " + pl(s.q[3], "parfait", "parfaits") + ", meilleure série de " + s.meilleure + (s.trois ? ", bouquet final à trois objets" : "") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (1 à 3 points selon la justesse du geste, jusqu'à 3 de bonus de série, 1 point perdu par geste dans le vide ; 10 sur 10 à partir de " + palierTwirling(s, 9) + " points).";
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brutTwirling(s)); }, 3600);
          }
        } else {
          // Le tableau final : la fête continue quelques secondes, plus fournie quand la note est bonne.
          tFin += dt; effets(dt);
          if (noteTwirling(s) >= 5 && tFin > salve) { salve += 0.7; rubans(6); paillettes(180, 196, 14, 160); }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.twirling = twirling;
    Object.assign(api._coeur, { REGL_TWIRLING: RTW, TW_MX, TW_YH, choreeTwirling, creerTwirling, pasTwirling, frapperTwirling, noteTwirling, brutTwirling, palierTwirling, gainTwirling });
  }
  /* ----- Fin [twirling] ----- */

  /* ----- Repère [tour] : la tour de boîtes ----- */
  // La tour de garde : un palan fait aller et venir des boîtes au-dessus d'une palette de la réserve. On lâche chaque boîte
  // au bon moment pour monter la pile la plus haute et la plus droite possible. Une boîte posée de travers fait pencher la
  // tour ; quand le poids du dessus sort de son appui, tout ce qui est au-dessus bascule. Seules comptent les boîtes encore
  // debout à la fin. Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et équilibre, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-tour.js) : ils fixent la difficulté.
    //  chute : hauteur de chute d'une boîte ; amp, w0, dw, wmax : va-et-vient du palan (il accélère avec la hauteur) ;
    //  marge : part de l'appui qui porte vraiment (1 = équilibre parfait de physicien, moins = plus sévère) ;
    //  parfait : écart (px) en dessous duquel la pose est parfaite ; tol : écart au-delà duquel la boîte ne vaut plus que « base » ;
    //  bal0, bal1, balMax, wb : balancement de la tour, plus ample quand elle penche.
    const RTR = { g: 2400, chute: 150, amp: 116, w0: 2.2, dw: 0.035, wmax: 3.4, palette: 150, pause: 0.45, bascule: 0.6, marge: 0.75, parfait: 4, tol: 26, base: 40, prime: 55, bal0: 1.3, bal1: 5.4, balMax: 26, wb: 2.1, retrait: 0.5, wmin: 46, metre: 140,
      seuils: [150, 300, 450, 600, 780, 980, 1250, 1600, 2100, 2700] };
    const TR_PAS = 1 / 240;
    // Les gabarits : largeur et hauteur des boîtes, dans un ordre fixe (le même pour tous les joueurs). Elles rétrécissent peu à peu.
    const TR_GAB = [[74, 30], [62, 26], [80, 28], [58, 32], [68, 26], [56, 30], [76, 28], [64, 32]];
    const gabaritTour = i => { const g = TR_GAB[i % TR_GAB.length]; return { w: Math.max(RTR.wmin, Math.round(g[0] - RTR.retrait * i)), h: g[1], lot: i + 1 }; };
    const creerTour = () => ({ t: 0, acc: 0, pile: [], phase: -Math.PI / 2, souple: 0, penche: 0, servis: 0, attente: 0.5, tombe: null, bascule: null, debris: [], points: 0, poses: 0, parfaites: 0, effondrements: 0, tombees: 0, rates: 0, record: 0, ev: null, evT: -9, fini: false });
    // Centres des boîtes au repos (sans le balancement) : chaque boîte retient son décalage d par rapport à celle du dessous.
    const centresTour = s => { let x = 180; return s.pile.map(b => (x += b.d)); };
    const hauteurTour = s => s.pile.reduce((a, b) => a + b.h, 0);
    const allureTour = s => Math.min(RTR.wmax, RTR.w0 + RTR.dw * s.pile.length);
    // Où est (ou sera, dans « avance » secondes) la boîte portée par le palan.
    const pinceTour = (s, avance) => 180 + RTR.amp * Math.sin(s.phase + allureTour(s) * (avance || 0));
    // Le balancement : la boîte k (1 = celle du bas) s'écarte d'autant plus qu'elle est haute et que la tour penche.
    const deversTour = (s, k, avance) => s.souple * Math.pow(k, 1.5) / 30 * Math.sin(RTR.wb * (s.t + (avance || 0)));
    // Le centre du sommet (là où il faut viser), dans « avance » secondes. Sans boîte : le milieu de la palette.
    const cibleTour = (s, avance) => { const n = s.pile.length; return n ? centresTour(s)[n - 1] + deversTour(s, n, avance) : 180; };
    const chuteTour = () => Math.sqrt(2 * RTR.chute / RTR.g);                                        // durée de la chute d'une boîte
    // L'équilibre : pour chaque boîte, le centre de gravité de tout ce qu'elle porte (elle comprise) doit tomber dans son
    // appui (la partie commune avec la boîte du dessous, réduite par la marge). cede = la plus basse qui ne tient pas (-1 : tout tient).
    const equilibreTour = s => {
      const xs = centresTour(s); let m = 0, mx = 0, cede = -1, cote = 0, pire = 0;
      for (let j = xs.length - 1; j >= 0; j--) {
        const b = s.pile[j], x0 = j ? xs[j - 1] : 180, w0 = j ? s.pile[j - 1].w : RTR.palette;
        m += b.w * b.h; mx += b.w * b.h * xs[j];
        const g = Math.max(xs[j] - b.w / 2, x0 - w0 / 2), d = Math.min(xs[j] + b.w / 2, x0 + w0 / 2);
        const r = (mx / m - (g + d) / 2) / Math.max(1, (d - g) / 2 * RTR.marge);
        if (Math.abs(r) > 1) { cede = j; cote = r > 0 ? 1 : -1; pire = 0; } else if (Math.abs(r) > Math.abs(pire)) pire = r;
      }
      return { cede, cote, penche: pire };
    };
    const compterTour = s => { s.points = s.pile.reduce((a, b) => a + b.pts, 0); s.record = Math.max(s.record, s.pile.length); };
    const jugerTour = s => {
      const e = equilibreTour(s);
      if (e.cede >= 0) { s.bascule = { j: e.cede, cote: e.cote, t: 0 }; s.penche = e.cote; } else s.penche = e.penche;
      return e.cede >= 0;
    };
    // Lâcher la boîte. Refusé tant que la précédente tombe, que la tour bascule, que la suivante n'est pas arrivée, ou une fois le temps écoulé.
    const lacherTour = (s, duree) => {
      if (s.fini || s.t >= duree || s.attente > 0 || s.tombe || s.bascule) return false;
      s.tombe = Object.assign(gabaritTour(s.servis), { x: pinceTour(s), d: 0, v: 0 }); s.servis++;
      return true;
    };
    const poserTour = s => {
      const b = s.tombe, n = s.pile.length, demi = (n ? s.pile[n - 1].w : RTR.palette) / 2, haut = hauteurTour(s);
      let dx = b.x - cibleTour(s);
      s.tombe = null; s.attente = RTR.pause; s.evT = s.t;
      if (Math.abs(dx) > demi) {                                                                     // le milieu de la boîte est dans le vide : elle file par terre
        const c = dx > 0 ? 1 : -1;
        s.rates++; s.debris.push({ x: b.x, y: haut, w: b.w, h: b.h, lot: b.lot, vx: c * 70, vy: 0, rot: 0, vr: c * 5, age: 0 });
        s.ev = { type: "rate", x: b.x, y: haut }; return;
      }
      const parfait = Math.abs(dx) <= RTR.parfait; if (parfait) dx = 0;                              // pose parfaite : la boîte se cale pile dans l'axe
      const pts = parfait ? 100 : RTR.base + Math.round(RTR.prime * Math.max(0, 1 - (Math.abs(dx) - RTR.parfait) / RTR.tol));
      s.pile.push({ d: dx, w: b.w, h: b.h, lot: b.lot, pts }); s.poses++; if (parfait) s.parfaites++;
      const x = centresTour(s)[n];
      if (jugerTour(s)) s.ev = { type: "bascule", x, y: haut + b.h }; else { compterTour(s); s.ev = { type: parfait ? "parfait" : "pose", pts, x, y: haut + b.h, h: b.h }; }
    };
    // La bascule est finie : tout ce qui était au-dessus de la boîte qui a cédé part en vrac.
    const effondrerTour = s => {
      const { j, cote } = s.bascule, xs = centresTour(s); let y = 0;
      for (let k = 0; k < j; k++) y += s.pile[k].h;
      const partis = s.pile.splice(j); s.bascule = null;
      partis.forEach((b, k) => { s.debris.push({ x: xs[j + k] + cote * (6 + 5 * k), y, w: b.w, h: b.h, lot: b.lot, vx: cote * (70 + 22 * k), vy: 40 + 12 * k, rot: cote * 0.45, vr: cote * (2.5 + 0.5 * k), age: 0 }); y += b.h; });
      if (partis.length > 1) { s.effondrements++; s.tombees += partis.length; } else s.rates++;
      s.attente = RTR.pause; s.evT = s.t; s.ev = { type: "chute", n: partis.length, x: xs[j], y };
      if (!jugerTour(s)) compterTour(s);
    };
    const unPasTour = (s, duree) => {
      const dt = TR_PAS, n = s.pile.length;
      s.t += dt; s.phase += allureTour(s) * dt;
      if (s.attente > 0) s.attente -= dt;
      const visee = Math.min(RTR.bal0 + RTR.bal1 * Math.abs(s.penche), n ? RTR.balMax * 30 / Math.pow(n, 1.5) : 0);
      s.souple += (visee - s.souple) * Math.min(1, 3 * dt);
      for (const q of s.debris) { q.age += dt; q.vy -= 1500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
      if (s.debris.length && s.debris[0].age > 1.6) s.debris.shift();
      if (s.bascule) { s.bascule.t += dt; if (s.bascule.t >= RTR.bascule) effondrerTour(s); }
      const b = s.tombe;
      if (b) { b.v += RTR.g * dt; b.d += b.v * dt; if (b.d >= RTR.chute) poserTour(s); }
      // Fin : le temps est écoulé, la dernière boîte lâchée est posée et la tour a fini de bouger.
      if (s.t >= duree && !s.tombe && !s.bascule) s.fini = true;
    };
    // Pas fixe : la simulation avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasTour = (s, dt, duree) => { s.acc += dt; while (s.acc >= TR_PAS && !s.fini) { s.acc -= TR_PAS; unPasTour(s, duree); } };
    // La note : le nombre de paliers atteints. Barème progressif : les premiers points de note viennent vite, les derniers se méritent.
    const noteTour = s => RTR.seuils.filter(p => s.points >= p).length;

    /* --- Dessin et commandes (navigateur seulement) --- */
    const tour = (el, opt) => {
      const duree = opt.duree || 50, { cv, ctx, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "La tour de garde. Un palan promène une boîte au-dessus de la palette : touchez l'écran, cliquez ou tapez Espace pour la lâcher au bon moment. Empilez haut et droit : une tour qui penche trop s'effondre en partie, et seules comptent les boîtes encore debout à la fin.");
      const s = creerTour(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;                                  // le logo de l'unité, sur une boîte sur quatre
      const SOL = 426, RAIL = 52, TEINTES = [Y, O, P, V, B, G];
      let clos = false, minuterie = 0, cam = 0, hautVu = 0, evVu = null;
      const lacher = () => { if (!clos && lacherTour(s, duree)) vib("tic"); };
      // Vibrations : le verdict de la dernière boîte (pose, pose parfaite, à côté, bascule, effondrement), une fois par verdict.
      const VIBS = { pose: "ok", parfait: "bravo", rate: "rate", bascule: "coup" };
      const vibrer = () => { const e = s.ev; if (e === evVu) return; evVu = e; if (e) vib(e.type === "chute" ? (e.n > 1 ? "boum" : "rate") : VIBS[e.type]); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); lacher(); };
      const enfonce = e => {
        if (e.key !== " " && e.key !== "Spacebar" && e.key !== "Enter" && e.key !== "ArrowDown") return;
        if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return;
        e.preventDefault(); if (!e.repeat) lacher();
      };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce);
      const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); };
      // Une boîte de médicament : étui crème, bandeau de couleur, numéro de lot ; une sur quatre porte le logo de l'unité.
      const boite = (x, y, b, alpha) => {                                                            // x : centre, y : dessous de la boîte (écran)
        const c = TEINTES[b.lot % TEINTES.length], g = -b.w / 2;
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
        trait(ctx, 2.4); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(g, -b.h, b.w, b.h, 4); ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(g, -b.h, 18, b.h); ctx.fillStyle = "rgba(38,7,109,.1)"; ctx.fillRect(g, -5, b.w, 5); ctx.restore();
        ctx.beginPath(); ctx.roundRect(g, -b.h, b.w, b.h, 4); ctx.stroke();
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(g + 18, -b.h); ctx.lineTo(g + 18, 0); ctx.stroke();
        if (b.lot % 4 === 0 && logo.complete && logo.naturalWidth) ctx.drawImage(logo, g + 2.5, -b.h / 2 - 6.5, 13, 13);
        else { ctx.fillStyle = N; ctx.fillRect(g + 7.5, -b.h / 2 - 5, 3, 10); ctx.fillRect(g + 4, -b.h / 2 - 1.5, 10, 3); }       // la croix
        texte(ctx, (b.w >= 64 ? "LOT " : b.w >= 54 ? "N°" : "") + (b.lot < 10 ? "0" : "") + b.lot, g + 23, -b.h / 2 - 3, 9, N, "left");   // l'étiquette se raccourcit avec la boîte
        ctx.fillStyle = "rgba(38,7,109,.28)"; ctx.fillRect(g + 23, -b.h / 2 + 4, Math.max(8, b.w - 34), 2.5);
        ctx.restore();
      };
      function dessiner(dt) {
        const n = s.pile.length, haut = hauteurTour(s), xs = centresTour(s);
        hautVu += (haut - hautVu) * Math.min(1, 10 * dt);
        cam += (Math.max(0, hautVu - 150) - cam) * Math.min(1, (calme ? 9 : 5) * dt);
        const yE = y => SOL - y + cam;                                                               // hauteur dans la réserve -> écran
        // Le mur de la réserve, plus sombre vers le plafond.
        const mur = ctx.createLinearGradient(0, 0, 0, H); mur.addColorStop(0, "#DDD6EF"); mur.addColorStop(1, "#F3F0FA");
        ctx.fillStyle = mur; ctx.fillRect(0, 0, W, H);
        const face = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); ctx.fill(); };
        // Les rayonnages : deux travées vues en perspective, de part et d'autre de l'allée (leurs lignes fuient vers le milieu).
        // Ils défilent un peu moins vite que la tour, comme un plan plus lointain. Tout reste pâle pour ne pas gêner la lecture de la pile.
        const pied = SOL - 30 + cam * 0.7, LR = 88;
        for (const c of [1, -1]) {                                                                   // 1 : travée de gauche, -1 : travée de droite
          const x0 = c > 0 ? 40 : W - 40 - LR, fx = c * 13, fy = -9;
          ctx.fillStyle = "rgba(38,7,109,.05)"; ctx.fillRect(x0 + fx, 0, LR, pied + fy);              // le fond de la travée, dans l'ombre
          ctx.fillStyle = "#CBC2E4"; for (const x of [x0, x0 + LR - 4]) ctx.fillRect(x + fx, 0, 4, pied + fy);   // montants arrière
          for (let m = Math.max(1, Math.floor((pied - H - 40) / 84)); pied - m * 84 > 20; m++) {
            const y = pied - m * 84;
            ctx.fillStyle = "rgba(38,7,109,.07)"; ctx.fillRect(x0 + fx, y + 5, LR, 9);               // l'ombre sous la tablette
            face("#E4DFF2", x0, y, x0 + LR, y, x0 + LR + fx, y + fy, x0 + fx, y + fy);               // le dessus de la tablette
            for (let k = 0; k < 3; k++) {                                                            // les cartons : face, dessus et flanc côté allée
              const i = c > 0 ? k : 2 - k, h = (m * 7 + i * 5 + (c > 0 ? 0 : 3)) % 11;
              if (h === 0 || h === 5) continue;                                                      // une place vide de temps en temps
              const bw = 16 + h % 4 * 2, bh = 15 + h * 5 % 19, bx = x0 + 6 + i * 28, p = 6 * c, q = -5, kraft = h % 3 === 0;
              const xf = c > 0 ? bx + bw : bx;
              face(kraft ? "#F1E6CC" : "#EFEBF8", bx, y - bh, bx + bw, y - bh, bx + bw + p, y - bh + q, bx + p, y - bh + q);
              face(kraft ? "#D6C7A2" : "#C4BADF", xf, y - bh, xf + p, y - bh + q, xf + p, y + q, xf, y);
              ctx.fillStyle = kraft ? "#E6D8B6" : "#DAD3EC"; ctx.fillRect(bx, y - bh, bw, bh);
              ctx.fillStyle = "rgba(38,7,109,.13)"; ctx.fillRect(bx + 3, y - bh + 5, bw - 6, 2.5); if (h % 2) ctx.fillRect(bx + 3, y - bh + 10, (bw - 6) / 2, 2);
            }
            ctx.fillStyle = "#B9AEDA"; ctx.fillRect(x0, y, LR, 5);                                   // le chant de la tablette
          }
          ctx.fillStyle = "#AA9ED2"; for (const x of [x0 - 1, x0 + LR - 4]) ctx.fillRect(x, 0, 5, pied);   // montants avant
        }
        // La toise, fixée au mur : un trait tous les 20 cm, un chiffre tous les mètres.
        ctx.fillStyle = "rgba(255,251,242,.7)"; ctx.fillRect(0, 0, 37, H);
        ctx.fillStyle = "rgba(38,7,109,.4)"; ctx.fillRect(36, 0, 1, H);
        for (let m = Math.max(0, Math.floor((cam - 60) / 28)); m * 28 < cam + SOL; m++) {
          const y = yE(m * 28), long = m % 5 ? 6 : 12; ctx.fillRect(3, y - 0.75, long, 1.5);
          if (m && m % 5 === 0) texte(ctx, m / 5 + " m", 17, y, 10, "rgba(38,7,109,.55)", "left");
        }
        // Le sol de l'allée, en fuite vers le mur du fond, et la palette posée au premier plan.
        const ys = yE(0), yh = ys - 30;
        if (yh < H) {
          const sol = ctx.createLinearGradient(0, yh, 0, yh + 84); sol.addColorStop(0, "#E3CD92"); sol.addColorStop(1, "#F7E7B8");
          ctx.fillStyle = sol; ctx.fillRect(0, yh, W, H - yh);
          ctx.save(); ctx.beginPath(); ctx.rect(0, yh, W, H - yh); ctx.clip();
          ctx.strokeStyle = "rgba(38,7,109,.14)"; ctx.lineWidth = 1.2; ctx.beginPath();
          for (let i = -9; i <= 9; i++) { ctx.moveTo(180 + i * 16, yh); ctx.lineTo(180 + i * 64, yh + 84); }     // les joints des dalles fuient vers le fond
          for (const d of [8, 22, 46]) { ctx.moveTo(0, yh + d); ctx.lineTo(W, yh + d); }                         // et se resserrent en s'éloignant
          ctx.stroke(); ctx.restore();
          ctx.fillStyle = "#AA9ED2"; ctx.fillRect(0, yh - 4, W, 4);                                  // la plinthe
          trait(ctx, 2); ctx.beginPath(); ctx.moveTo(0, yh); ctx.lineTo(W, yh); ctx.stroke();
          const g = 180 - RTR.palette / 2, d = g + RTR.palette;
          ctx.fillStyle = "rgba(38,7,109,.17)"; ctx.beginPath(); ctx.ellipse(180, ys + 18, RTR.palette / 2 + 12, 7, 0, 0, 6.3); ctx.fill();   // l'ombre de la palette
          trait(ctx, 2.4);
          face("#EBCB98", g, ys, d, ys, d - 9, ys - 8, g + 9, ys - 8); ctx.stroke();                 // le dessus de la palette, en fuite
          ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of [0.25, 0.5, 0.75]) { ctx.moveTo(g + u * RTR.palette, ys); ctx.lineTo(g + 9 + u * (RTR.palette - 18), ys - 8); } ctx.stroke();
          trait(ctx, 2.4); ctx.fillStyle = "#C99A5B";
          for (const x of [g + 4, 180 - 9, d - 22]) { ctx.beginPath(); ctx.rect(x, ys + 6, 18, 11); ctx.fill(); ctx.stroke(); }
          ctx.fillStyle = "#D9A866"; ctx.beginPath(); ctx.roundRect(g, ys, RTR.palette, 7, 2); ctx.fill(); ctx.stroke();
          if (!n) { ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(180, ys - 10); ctx.lineTo(180, ys - 46); ctx.stroke(); ctx.setLineDash([]); }
        }
        // Les boîtes par terre ou en train de tomber.
        for (const q of s.debris) { ctx.save(); ctx.translate(q.x, yE(q.y) - q.h / 2); ctx.rotate(q.rot); boite(0, q.h / 2, q, Math.max(0, Math.min(1, 1.6 - q.age) * 0.75)); ctx.restore(); }
        // La tour. Pendant une bascule, tout ce qui est au-dessus de la boîte qui cède pivote sur son arête.
        let y = 0;
        for (let k = 0; k < n; k++) {
          const b = s.pile[k], bs = s.bascule;
          if (bs && k === bs.j) {
            const px = xs[k] + deversTour(s, k + 1) + bs.cote * b.w / 2 * 0.6, u = bs.t / RTR.bascule;
            ctx.save(); ctx.translate(px, yE(y)); ctx.rotate(bs.cote * u * u * 0.45); ctx.translate(-px, -yE(y));
          }
          boite(xs[k] + deversTour(s, k + 1), yE(y), b, 1); y += b.h;
        }
        if (s.bascule) ctx.restore();
        // Le palan : un rail au plafond, un chariot, deux câbles et une pince.
        const px = pinceTour(s), yp = yE(hautVu) - RTR.chute, pret = !s.tombe && !s.bascule && s.attente <= 0 && s.t < duree && !clos;
        const porte = gabaritTour(s.servis), hp = pret ? porte.h : 0, lp = pret ? porte.w : 44;
        ctx.fillStyle = N; ctx.fillRect(0, RAIL - 3, W, 6);
        trait(ctx, 1.8); ctx.beginPath(); ctx.moveTo(px - 10, RAIL + 6); ctx.lineTo(px - 10, yp - hp - 5); ctx.moveTo(px + 10, RAIL + 6); ctx.lineTo(px + 10, yp - hp - 5); ctx.stroke();
        trait(ctx, 2.4); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(px - 19, RAIL - 8, 38, 16, 5); ctx.fill(); ctx.stroke();
        if (pret) {
          boite(px, yp, porte, 1);
          { ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(px, yp + 5); ctx.lineTo(px, yp + 44); ctx.stroke(); ctx.setLineDash([]); }   // le fil à plomb
        }
        trait(ctx, 2.4); ctx.fillStyle = V; ctx.beginPath(); ctx.roundRect(px - lp / 2 - 4, yp - hp - 7, lp + 8, 7, 3); ctx.fill(); ctx.stroke();
        if (pret) { ctx.fillStyle = V; for (const c of [-1, 1]) { ctx.beginPath(); ctx.rect(px + c * (lp / 2 + 2.5) - 2.5, yp - hp - 2, 5, 12); ctx.fill(); ctx.stroke(); } }
        if (s.tombe) boite(s.tombe.x, yp + s.tombe.d, s.tombe, 1);
        // Le résultat de la dernière boîte.
        const dtE = s.t - s.evT, ev = s.ev;
        if (ev && dtE < 1 && !clos) {
          const ex = borne(ev.x, 92, W - 92), ey = Math.max(RAIL + 70, yE(ev.y) - 30 - (calme ? 0 : dtE * 14));
          if ((ev.type === "parfait" || ev.type === "pose") && !calme && dtE < 0.35) {                // un peu de poussière sous la boîte
            ctx.fillStyle = "rgba(38,7,109," + (0.25 * (1 - dtE / 0.35)) + ")";
            for (const c of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(ev.x + c * (20 + i * 7 + dtE * 60), yE(ev.y - ev.h) - 3 - i * 2 - dtE * 10, 3.2 - i * 0.6, 0, 6.3); ctx.fill(); }
          }
          if (ev.type === "parfait") {
            if (!calme) { ctx.globalAlpha = 1 - dtE; ctx.strokeStyle = O; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ev.x, yE(ev.y) + 12, 22 + dtE * 44, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
            ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(ex - 88, ey - 15, 176, 30, 15); ctx.fill();
            texte(ctx, "+100 · Pose parfaite !", ex, ey + 1, 14, Y);
          } else if (ev.type === "pose") {
            ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(ex - 28, ey - 13, 56, 26, 13); ctx.fill();
            texte(ctx, "+" + ev.pts, ex, ey + 1, 14, C);
          } else {
            const t = ev.type === "rate" ? "À côté…" : ev.type === "bascule" ? "Ça bascule !" : ev.n > 1 ? "Effondrement : " + ev.n + " boîtes à terre" : "Trop au bord…";
            ctx.fillStyle = ev.type === "rate" ? "rgba(38,7,109,.6)" : R; ctx.beginPath(); ctx.roundRect(180 - 120, RAIL + 52, 240, 28, 14); ctx.fill();
            texte(ctx, t, 180, RAIL + 67, 13.5, C);
          }
        }
        // Le niveau à bulle : il dit de quel côté la tour penche, et vire à l'orange quand elle est près de céder.
        const p = borne(s.penche, -1, 1), danger = Math.abs(p) > 0.7;
        ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.beginPath(); ctx.roundRect(W - 122, H - 30, 116, 24, 12); ctx.fill(); trait(ctx, 2); ctx.stroke();
        texte(ctx, "NIVEAU", W - 114, H - 17.5, 8.5, N, "left");
        ctx.fillStyle = danger ? "#F6C9B4" : "#CFE8DD"; ctx.beginPath(); ctx.roundRect(W - 76, H - 25, 64, 14, 7); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W - 51, H - 25); ctx.lineTo(W - 51, H - 11); ctx.moveTo(W - 37, H - 25); ctx.lineTo(W - 37, H - 11); ctx.stroke();
        ctx.fillStyle = danger ? O : G; ctx.beginPath(); ctx.arc(W - 44 + p * 24, H - 18, 5, 0, 6.3); ctx.fill(); ctx.stroke();
        if (danger && !s.bascule && !clos && (calme || Math.floor(s.t * 3) % 2 === 0)) texte(ctx, "Ça penche !", W - 64, H - 40, 12, R);
        if (s.t < 6 && !clos && !s.servis) {
          ctx.globalAlpha = Math.min(1, 6 - s.t) * 0.92;
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(28, 92, 304, 28, 14); ctx.fill();
          texte(ctx, tactile ? "Touchez l'écran pour lâcher la boîte" : "Cliquez ou tapez Espace pour lâcher", 180, 107, 13, Y);
          ctx.globalAlpha = 1;
        }
        const note = noteTour(s);
        bandeau(ctx, n + (n > 1 ? " boîtes · " : " boîte · ") + s.points + " pts · " + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 220, 40, Y); texte(ctx, s.points + " points · " + n + (n > 1 ? " boîtes debout" : " boîte debout"), 180, 262, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasTour(s, dt, duree);
          vibrer();
          if (s.fini) {
            clos = true;
            const n = noteTour(s), k = s.pile.length, pl = (q, un, des) => q + " " + (q > 1 ? des : un);
            const bilan = pl(k, "boîte debout", "boîtes debout") + " (" + (hauteurTour(s) / RTR.metre).toFixed(1).replace(".", ",") + " m) sur " + pl(s.poses, "posée", "posées") + ", dont " + pl(s.parfaites, "pose parfaite", "poses parfaites") + ", " + pl(s.effondrements, "effondrement", "effondrements") + ", " + pl(s.rates, "boîte à côté", "boîtes à côté") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (de " + RTR.base + " à 100 points par boîte encore debout à la fin, selon son alignement ; barème progressif, 10 sur 10 à partir de " + RTR.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, boîtes debout sur boîtes posées, hauteur de la tour, poses parfaites.
            const haut = (hauteurTour(s) / RTR.metre).toFixed(1).replace(".", ",") + " m";
            const chiffres = [[s.points, s.points > 1 ? "points" : "point"], [k + "/" + s.poses, k > 1 ? "boîtes debout" : "boîte debout"], [haut, "de haut"], [s.parfaites, s.parfaites > 1 ? "poses parfaites" : "pose parfaite"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, s.points, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.tour = tour;
    Object.assign(api._coeur, { REGL_TOUR: RTR, creerTour, pasTour, noteTour, lacherTour, pinceTour, cibleTour, chuteTour, centresTour, hauteurTour, equilibreTour, gabaritTour, deversTour });
  }
  /* ----- Fin [tour] ----- */

  /* ----- Repère [seringue] : le lancer de seringue ----- */
  // Droit au septum : un jeu de précision. L'automate promène un flacon, bouchon tourné vers le joueur ; on vise le septum, on lance
  // la seringue (embout Luer bouché, sans aiguille), et le flux d'air la fait dériver pendant son vol. Dix-huit seringues, par séries de trois, en trois séquences : 1 mL, 10 mL, 50 mL.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-seringue.js) : ils fixent la difficulté.
    // series, par : nombre de flacons et de seringues par flacon ; recharge, releve : pause entre deux seringues, et pour changer de flacon ;
    // coeur, septum : rayons du plein centre et du septum, en part du rayon du flacon ; capsule : points d'un impact sur la capsule ;
    // decal : au doigt, la mire se tient decal px au-dessus du doigt pour rester visible.
    // niv : pour chaque flacon, ser = taille de seringue (rang dans tailles), r = rayon, ax, ay, wx, wy = va-et-vient du bras (amplitude en px, cadence en rad/s), vent = flux en crans (+ vers la droite), raf, wraf = rafales.
    const RSG = { series: 6, par: 3, recharge: 0.45, releve: 0.9, fin: 0.7, cx: 180, cy: 185, coeur: 0.15, septum: 0.62, capsule: 15, x0: 180, y0: 436, xmin: 16, xmax: 344, ymin: 48, ymax: 340, decal: 64,
      // Trois séquences, des seringues de plus en plus grosses : la petite file vite mais le flux l'emporte, la grosse tient tête au flux mais prend son temps (il faut viser plus en avance).
      // vol : durée du vol (s) ; cran : dérive latérale d'un cran de flux (px/s) ; k : échelle du dessin.
      tailles: [{ nom: "1 mL", vol: 0.34, cran: 30, k: 0.78 }, { nom: "10 mL", vol: 0.42, cran: 22, k: 1 }, { nom: "50 mL", vol: 0.5, cran: 12, k: 1.3 }],
      niv: [{ ser: 0, r: 46, ax: 60, ay: 0, wx: 0.75, wy: 0, vent: 1, raf: 0, wraf: 0 }, { ser: 0, r: 42, ax: 75, ay: 0, wx: 0.85, wy: 0, vent: -2, raf: 0, wraf: 0 },
        { ser: 1, r: 40, ax: 80, ay: 22, wx: 0.8, wy: 1.2, vent: 2, raf: 0, wraf: 0 }, { ser: 1, r: 37, ax: 80, ay: 32, wx: 0.85, wy: 1.4, vent: -2.5, raf: 0, wraf: 0 },
        { ser: 2, r: 36, ax: 75, ay: 34, wx: 0.8, wy: 1.3, vent: 3, raf: 0, wraf: 0 }, { ser: 2, r: 33, ax: 80, ay: 38, wx: 0.9, wy: 1.5, vent: -2, raf: 1, wraf: 1.6 }],
      seuils: [100, 300, 520, 740, 930, 1100, 1280, 1440, 1590, 1720] };
    const SG_PAS = 1 / 240;
    const totalSeringue = () => RSG.series * RSG.par;
    const tailleSeringue = s => RSG.tailles[RSG.niv[s.serie].ser];
    const placerSeringue = s => {
      const n = RSG.niv[s.serie];
      s.cx = RSG.cx + n.ax * Math.sin(s.phx); s.cy = RSG.cy + n.ay * Math.sin(s.phy); s.r = n.r; s.vent = n.vent + n.raf * Math.sin(s.phv);
    };
    const creerSeringue = () => { const s = { t: 0, acc: 0, serie: 0, phx: 0, phy: 0, phv: 0, cx: 0, cy: 0, r: 0, vent: 0, vol: null, attente: 0.5, releve: 0, ancien: null, lances: 0, poses: 0, points: 0, septums: 0, centres: 0, capsules: 0, suite: 0, suiteMax: 0, impacts: [], ev: null, evT: -9, fini: false }; placerSeringue(s); return s; };
    // Les points d'un impact à la distance d du centre d'un flacon de rayon r : 100 en plein centre, de 90 à 40 dans le septum, un lot de consolation sur la capsule.
    const pointsSeringue = (d, r) => { const c = r * RSG.coeur, sp = r * RSG.septum; return d <= c ? 100 : d <= sp ? Math.round(90 - 50 * (d - c) / (sp - c)) : d <= r ? RSG.capsule : 0; };
    const zoneSeringue = (d, r) => d <= r * RSG.coeur ? 3 : d <= r * RSG.septum ? 2 : d <= r ? 1 : 0;
    // Un lancer vers le point visé (x, y). Refusé tant qu'une seringue vole, pendant la recharge ou le changement de flacon, ou une fois le temps écoulé.
    const lancerSeringue = (s, x, y, duree) => {
      if (s.vol || s.attente > 0 || s.releve > 0 || s.fini || s.t >= duree || s.lances >= totalSeringue()) return false;
      s.vol = { ax: borne(x, RSG.xmin, RSG.xmax), ay: borne(y, RSG.ymin, RSG.ymax), t: 0, dx: 0 }; s.lances++;
      return true;
    };
    const unPasSeringue = (s, duree) => {
      const dt = SG_PAS, n = RSG.niv[s.serie], tl = RSG.tailles[n.ser];
      s.t += dt;
      if (s.attente > 0) s.attente -= dt;
      if (s.releve > 0) s.releve -= dt; else { s.phx += n.wx * dt; s.phy += n.wy * dt; s.phv += n.wraf * dt; }
      placerSeringue(s);
      const v = s.vol;
      if (v) {
        v.t += dt; v.dx += s.vent * tl.cran * dt;                                                   // le flux pousse la seringue tout le long du vol
        if (v.t >= tl.vol) {
          const x = v.ax + v.dx, y = v.ay, d = Math.hypot(x - s.cx, y - s.cy), pts = pointsSeringue(d, s.r), zone = zoneSeringue(d, s.r);
          s.points += pts; s.poses++; if (zone >= 2) s.septums++; if (zone === 3) s.centres++; if (zone === 1) s.capsules++;
          if (zone >= 2) { s.suite++; s.suiteMax = Math.max(s.suiteMax, s.suite); } else s.suite = 0;         // le combo : septums piqués d'affilée (pour le spectacle, sans effet sur les points)
          s.impacts.push({ dx: x - s.cx, dy: y - s.cy, zone, serie: s.serie, ser: n.ser });
          s.ev = { pts, zone, x, y, ax: v.ax, ay: v.ay, cx: s.cx, cy: s.cy, ser: n.ser }; s.evT = s.t; s.vol = null;
          const reste = totalSeringue() - s.lances;
          s.attente = reste ? RSG.recharge : RSG.fin;
          if (reste && s.lances % RSG.par === 0) {                                                   // flacon suivant : le bras revient au centre, le flux change
            s.ancien = { x: s.cx, y: s.cy, r: s.r, serie: s.serie };
            s.serie++; s.releve = RSG.releve; s.phx = s.phy = s.phv = 0; placerSeringue(s);
          }
        }
      }
      // Fin : plus de seringue (la dernière a eu le temps d'être vue), ou temps écoulé une fois la dernière arrivée.
      if (!s.vol && (s.t >= duree || (s.lances >= totalSeringue() && s.attente <= 0))) s.fini = true;
    };
    // Pas fixe : la physique avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasSeringue = (s, dt, duree) => { s.acc += dt; while (s.acc >= SG_PAS && !s.fini) { s.acc -= SG_PAS; unPasSeringue(s, duree); } };
    // Où viser, là, tout de suite, pour toucher le plein centre ? Le lancer est rejoué sur une copie (le cœur n'a pas de hasard). null si on ne peut pas lancer.
    const viserSeringue = s => {
      const c = JSON.parse(JSON.stringify(s)); c.acc = 0;
      if (!lancerSeringue(c, RSG.cx, RSG.cy, 1e9)) return null;
      while (c.vol) unPasSeringue(c, 1e9);
      return { x: c.ev.cx - (c.ev.x - c.ev.ax), y: c.ev.cy };
    };
    // La note : le nombre de paliers atteints.
    const noteSeringue = s => RSG.seuils.filter(p => s.points >= p).length;

    /* --- Dessin et commandes (navigateur seulement) --- */
    const seringue = (el, opt) => {
      const duree = opt.duree || 70, { cv, ctx, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Droit au septum. Dix-huit seringues à lancer sur le septum d'un flacon qui se déplace, par séries de trois, en trois séquences de seringues de plus en plus grosses (1, 10 puis 50 millilitres) : la petite est rapide mais sensible au flux, la grosse plus lente ; le flux d'air les fait dériver. Au doigt : posez, glissez pour viser (la mire se tient au-dessus du doigt), lâchez pour lancer. À la souris : visez et cliquez. Au clavier : flèches pour viser, Espace pour lancer.");
      const s = creerSeringue(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      let clos = false, minuterie = 0, tenu = false, clavier = false, tenue = 0, vus = 0, souffle = 0;
      const mire = { x: 180, y: 310 }, chutes = [], eclats = [];
      // Les paliers du combo (septums piqués d'affilée) : seuil, teinte, nom. Pour le spectacle seulement.
      const PALIERS = [[2, Y, "Bien dosé"], [4, O, "Série stérile"], [7, P, "Lot conforme"], [10, B, "Libération !"]];
      const palier = n => n >= 10 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0;
      let pop = -9, rompu = null, eclair = null;                                                     // dernier combo monté, combo rompu, éclair de changement de palier
      let vibL = 0, vibP = 0;                                                                        // vibrations : lancers et impacts déjà signalés
      // Le décor : la zone de production, isolateur à gauche, hotte à flux laminaire à droite. Dessiné une fois, en teintes pâles pour laisser la vedette au flacon.
      const decor = document.createElement("canvas"); decor.width = W * 2; decor.height = H * 2;
      (g => {
        const L = "rgba(38,7,109,.3)", PALE = "#F6F3FB", TOLE = "#DDD6F0", VITRE = "rgba(143,199,232,.34)";
        const rr = (x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } g.stroke(); };
        const rond = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); if (f) { g.fillStyle = f; g.fill(); } g.stroke(); };
        const ligne = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
        const mot = (t, x, y, px) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.fillStyle = "rgba(38,7,109,.42)"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
        g.scale(2, 2); g.lineJoin = g.lineCap = "round";
        g.fillStyle = "#EDEAF6"; g.fillRect(0, 0, W, H);                                              // les panneaux lisses de la salle
        g.fillStyle = "#E2DDF0"; g.fillRect(0, 356, W, 36);                                           // le sol, plinthe à gorge
        g.strokeStyle = "rgba(38,7,109,.07)"; g.lineWidth = 2; for (const x of [90, 180, 270]) ligne(x, 49, x, 356);
        g.strokeStyle = "rgba(38,7,109,.16)"; ligne(0, 356, W, 356);
        g.strokeStyle = L; g.lineWidth = 2;
        for (const x of [34, 256]) { rr(x, 51, 70, 12, 3, PALE); g.lineWidth = 1; for (let i = 1; i < 7; i++) ligne(x + i * 10, 54, x + i * 10, 60); g.lineWidth = 2; }   // les bouches de soufflage au plafond
        rr(146, 92, 68, 20, 6, PALE); mot("ZAC · ISO 7", 180, 103, 9);                             // l'affichage de la salle
        rond(180, 132, 11, PALE); ligne(180, 132, 186, 126); g.lineWidth = 1; for (let i = 0; i < 5; i++) { const a = Math.PI * (1 + i / 4); ligne(180 + Math.cos(a) * 7, 132 + Math.sin(a) * 7, 180 + Math.cos(a) * 9, 132 + Math.sin(a) * 9); } g.lineWidth = 2;   // le manomètre de surpression
        // L'isolateur : caisson sur pieds, vitre, deux ronds de gants, sas de transfert sur le côté.
        rr(24, 322, 9, 36, 2, TOLE); rr(121, 322, 9, 36, 2, TOLE);
        rr(132, 214, 26, 60, 6, TOLE); rond(145, 244, 8, VITRE);
        rr(10, 150, 132, 174, 12, TOLE);
        rr(20, 160, 112, 74, 8, VITRE);
        g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; ligne(32, 222, 70, 170); ligne(48, 224, 78, 184); g.strokeStyle = L; g.lineWidth = 2;
        for (const x of [48, 104]) { rond(x, 276, 20, "#F1DCEB"); rond(x, 276, 12, "#E6C6DD"); g.lineWidth = 1.5; ligne(x - 6, 272, x + 6, 280); g.lineWidth = 2; }
        rr(20, 302, 112, 14, 5, PALE); mot("ISOLATEUR", 84, 310, 8);
        g.fillStyle = G; g.globalAlpha = 0.7; g.beginPath(); g.arc(30, 309, 3, 0, 6.3); g.fill(); g.fillStyle = Y; g.beginPath(); g.arc(39, 309, 3, 0, 6.3); g.fill(); g.globalAlpha = 1;
        // La hotte à flux laminaire : plénum et sa grille, volume de travail vitré, vitre guillotine, piètement.
        rr(214, 300, 132, 58, 6, TOLE); ligne(280, 306, 280, 352); rond(273, 330, 2); rond(287, 330, 2);
        rr(206, 118, 148, 42, 8, TOLE); g.lineWidth = 1.2; for (let i = 0; i < 9; i++) ligne(218 + i * 9, 128, 218 + i * 9, 150); g.lineWidth = 2;
        rr(304, 126, 42, 14, 4, PALE); mot("HOTTE", 325, 134, 8);
        g.fillStyle = G; g.globalAlpha = 0.7; g.beginPath(); g.arc(312, 149, 3, 0, 6.3); g.fill(); g.globalAlpha = 1;
        rr(212, 160, 136, 140, 4, VITRE);
        g.lineWidth = 1; g.setLineDash([2, 5]); for (const x of [236, 258, 280, 302, 324]) ligne(x, 166, x, 228); g.setLineDash([]); g.lineWidth = 2;        // le flux qui descend
        ligne(320, 168, 320, 246); ligne(308, 168, 332, 168); rr(309, 246, 22, 32, 7, PALE); ligne(320, 278, 320, 292);                                        // une poche à sa potence
        rr(232, 276, 14, 22, 3, PALE); rr(235, 270, 8, 6, 2, "rgba(38,7,109,.3)"); rr(254, 282, 12, 16, 3, PALE); rr(256, 277, 8, 5, 2, "rgba(38,7,109,.3)");   // deux flacons en attente
        g.lineWidth = 4; ligne(212, 238, 348, 238); g.lineWidth = 2;
        g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; ligne(224, 226, 252, 176);
      })(decor.getContext("2d"));
      // Le décor en image (un couloir d'isolateurs) recouvre le décor dessiné, qui reste en place si l'image ne se charge pas.
      const fondImg = new Image(); fondImg.onload = () => { const g = decor.getContext("2d"); g.setTransform(2, 0, 0, 2, 0, 0); g.drawImage(fondImg, 0, 39, W, 353); }; fondImg.src = opt.decor || "img/decor-seringue.webp";
      const touches = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false };
      const posDe = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.width * W]; };
      // À la souris, la mire est sous le pointeur ; au doigt ou au stylet, elle se tient au-dessus pour ne pas être cachée.
      const viser = e => { const [x, y] = posDe(e); mire.x = borne(x, RSG.xmin, RSG.xmax); mire.y = borne(y - (e.pointerType === "mouse" ? 0 : RSG.decal), RSG.ymin, RSG.ymax); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } clavier = false; tenu = true; viser(e); };
      const glisse = e => { if (tenu) e.preventDefault(); if (tenu || e.pointerType === "mouse") { clavier = false; viser(e); } };
      const lacher = e => { if (!tenu) return; tenu = false; viser(e); if (!clos) lancerSeringue(s, mire.x, mire.y, duree); };
      const annule = () => { tenu = false; };
      const touche = (e, v) => {
        const tir = e.key === " " || e.key === "Spacebar" || e.key === "Enter";
        if (!(e.key in touches) && !tir) return;
        if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""))) return;
        if (v) e.preventDefault();
        if (tir) { if (v && !e.repeat && !clos) { clavier = true; tenu = false; lancerSeringue(s, mire.x, mire.y, duree); } return; }
        touches[e.key] = v; if (v) { clavier = true; tenu = false; }
      };
      const enfonce = e => touche(e, true), leve = e => touche(e, false), lache = () => { for (const k in touches) touches[k] = false; }, menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", lacher); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", menu);
      window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", lacher); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", menu);
        window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
      };
      // La seringue vue de profil, embout vers la droite : poussoir, corps gradué à moitié plein, embout Luer et son bouchon. Pas d'aiguille.
      // pointe : (x, y) désigne le bout de l'embout, et non le milieu du corps (en vol, c'est la pointe qui arrive au point d'impact).
      const profil = (x, y, a, k, alpha, pointe) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); if (pointe) ctx.translate(-28, 0); ctx.globalAlpha = alpha;
        trait(ctx, 3.2); ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-17, 0); ctx.stroke();
        trait(ctx, 2.2); ctx.fillStyle = V; ctx.beginPath(); ctx.roundRect(-38, -7, 5, 14, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-17, -7, 33, 14, 3); ctx.fill();
        ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-3, -7, 19, 14, [0, 3, 3, 0]); ctx.fill();
        ctx.beginPath(); ctx.roundRect(-17, -7, 33, 14, 3); ctx.stroke();
        ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(-10 + i * 5, -7); ctx.lineTo(-10 + i * 5, -2); } ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-20, -11, 4, 22, 2); ctx.fill();
        trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.rect(16, -3, 4, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(20, -4.5, 8, 9, 3); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      // La seringue plantée dans le septum, vue de l'arrière : les ailettes et le poussoir.
      const plantee = (x, y, k) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k); x = y = 0;
        ctx.fillStyle = "rgba(38,7,109,.22)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 8, 4, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 10, y - 2.5, 20, 5, 2.5); ctx.fill();
        trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = V; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      // Le flacon au bout du bras de l'automate, bouchon vers le joueur : capsule, septum, plein centre, et les seringues déjà plantées.
      // Un voyant ou un anneau allumé : la couleur pleine et son halo.
      const lueur = (coul, flou) => { ctx.shadowColor = coul; ctx.shadowBlur = flou; };
      const NV = 16, ROSE = "#F3D3E9";                                                               // les voyants sertis dans la capsule ; la teinte du septum intérieur
      // Les quatre zones de points, du centre vers le bord : c'est aussi la légende affichée près du plateau.
      const ZONES = [[Y, "100"], [ROSE, "90 à 65"], [C, "65 à 40"], [B, "15"]];
      const degrade = (g, arrets) => { arrets.forEach((c, k) => g.addColorStop(k / (arrets.length - 1), c)); return g; };
      const rond = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); };
      // Un secteur d'anneau entre les rayons r0 et r1 et les angles a0 et a1.
      const secteur = (x, y, r0, r1, a0, a1) => { ctx.beginPath(); ctx.arc(x, y, r1, a0, a1); ctx.arc(x, y, r0, a1, a0, true); ctx.closePath(); };
      // Le flacon vu de face, en relief : capsule d'aluminium sertie (bleue), septum de caoutchouc en creux (deux couronnes), plein centre bombé.
      // La lumière vient d'en haut à gauche. Chaque zone est découpée en huit secteurs : celui que la seringue pique s'allume.
      const flaconCible = (x, y, r, serie, alpha) => {
        const der = s.impacts[s.impacts.length - 1], dtL = s.t - s.evT, lum = der && der.serie === serie && der.zone > 0 && dtL < 0.9 && !clos ? der : null;
        const ang = lum ? Math.atan2(lum.dy, lum.dx) : 0, tic = calme ? 0 : Math.floor(dtL * 10) % 2, rc = r * RSG.coeur, rs = r * RSG.septum, rm = (rc + rs) / 2, rv = (r + rs) / 2;
        const sk = Math.floor(((ang % 6.2832) + 6.2832) % 6.2832 / 0.7854), a0 = sk * 0.7854, a1 = a0 + 0.7854, centre = lum && lum.zone === 3;
        const force = calme ? 1 : Math.max(0.35, 1 - dtL / 0.9);                                    // la lumière s'éteint en douceur
        ctx.globalAlpha = alpha;
        if (centre) { ctx.fillStyle = degrade(ctx.createRadialGradient(x, y, r * 0.7, x, y, r + 30), ["rgba(236,213,103,.85)", "rgba(236,213,103,0)"]); rond(x, y, r + 30); ctx.fill(); }
        ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, 47); ctx.lineTo(x, y - r - 9); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.2)"; rond(x + r * 0.1, y + r * 0.17, r + 2); ctx.fill();                                                          // l'ombre portée du flacon
        ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r + 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();   // la pince de l'automate : tout le disque du flacon rapporte
        // La capsule (15 points) : métal bleuté, bord serti, reflet.
        trait(ctx, 3); ctx.fillStyle = degrade(ctx.createLinearGradient(x - r, y - r, x + r, y + r), ["#D6EEFB", B, "#5C9BC8"]); rond(x, y, r); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(38,7,109,.22)"; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = 0; k < 40; k++) { const a = k * 0.15708; ctx.moveTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2)); ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5)); }
        ctx.stroke();
        if (lum && lum.zone === 1) { ctx.save(); lueur(O, 14); ctx.globalAlpha = alpha * force; ctx.fillStyle = degrade(ctx.createRadialGradient(x, y, rs, x, y, r), ["#FFE7A8", O]); secteur(x, y, rs + 1.5, r - 2, a0, a1); ctx.fill(); ctx.restore(); }
        else if (centre) { ctx.save(); ctx.globalAlpha = alpha * 0.45 * force; ctx.fillStyle = Y; secteur(x, y, rs + 1.5, r - 2, 0, 6.2832); ctx.fill(); ctx.restore(); }
        ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y, r - 4.5, 3.5, 4.5); ctx.stroke();
        // Les voyants sertis dans la capsule : de petits dômes, allumés du côté de l'impact (tous en plein centre).
        for (let k = 0; k < NV; k++) {
          const a = (k + 0.5) * 6.2832 / NV, vx = x + Math.cos(a) * rv, vy = y + Math.sin(a) * rv, rl = Math.min(3.2, (r - rs) * 0.19), dans = Math.floor(k / 2) === sk;
          let c = null, f = 1;
          if (lum) c = centre ? ((k + tic) % 2 ? Y : O) : dans ? (lum.zone === 2 ? G : O) : null;
          else if (!calme && !clos) { const d = (Math.floor(s.t * 8) - k + NV * 9999) % NV; if (d < 3) { c = Y; f = 1 - d * 0.33; } }
          ctx.save(); if (c) { lueur(c, 8 * f); }
          ctx.fillStyle = c ? degrade(ctx.createRadialGradient(vx - rl * 0.3, vy - rl * 0.3, 0.3, vx, vy, rl + 1), ["#FFFFFF", c]) : degrade(ctx.createRadialGradient(vx - rl * 0.3, vy - rl * 0.3, 0.3, vx, vy, rl), ["#F7F4FC", "#A9A2CC"]);
          ctx.globalAlpha = alpha * (c ? 0.45 + 0.55 * f : 1); ctx.strokeStyle = N; ctx.lineWidth = 1.1; rond(vx, vy, rl); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        // Le septum, en creux : couronne extérieure (de 40 à 65 points), couronne intérieure (de 65 à 90).
        trait(ctx, 2.4); ctx.fillStyle = degrade(ctx.createRadialGradient(x - r * 0.12, y - r * 0.12, rc, x, y, rs), ["#FFFDF7", "#F3EAD3", "#D9CDAF"]); rond(x, y, rs); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(38,7,109,.16)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, rs - 2.6, 2.6, 5.4); ctx.stroke();                // l'ombre de la capsule dans le creux
        trait(ctx, 2); ctx.fillStyle = degrade(ctx.createRadialGradient(x - r * 0.1, y - r * 0.1, rc * 0.5, x, y, rm), ["#FDEFF8", ROSE, "#DBA9CC"]); rond(x, y, rm); ctx.fill(); ctx.stroke();
        if (lum && lum.zone >= 2) {
          const dedans = Math.hypot(lum.dx, lum.dy) <= rm, r0 = centre || dedans ? rc + 1 : rm + 1, r1 = centre || !dedans ? rs - 1.5 : rm - 1;
          ctx.save(); lueur(centre ? Y : G, 14); ctx.globalAlpha = alpha * force;
          ctx.fillStyle = centre ? (tic ? "rgba(236,119,57,.6)" : "rgba(236,213,103,.9)") : degrade(ctx.createRadialGradient(x, y, r0, x, y, r1), ["#C9F3DF", G]);
          secteur(x, y, r0, r1, centre ? 0 : a0, centre ? 6.2832 : a1); ctx.fill(); ctx.restore();
        }
        ctx.strokeStyle = "rgba(38,7,109,.26)"; ctx.lineWidth = 1.1; ctx.beginPath();
        for (let k = 0; k < 8; k++) { const a = k * 0.7854; ctx.moveTo(x + Math.cos(a) * rc, y + Math.sin(a) * rc); ctx.lineTo(x + Math.cos(a) * rs, y + Math.sin(a) * rs); }
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, rs - 2.6, 5.7, 7.6); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, rm - 2, 3.4, 4.6); ctx.stroke();   // filets de lumière
        // Le plein centre (100 points) : un bouton bombé, toujours un peu lumineux, éclatant quand il est touché.
        ctx.save(); lueur(centre ? O : Y, centre ? 18 : 6);
        trait(ctx, 2.2); ctx.fillStyle = degrade(ctx.createRadialGradient(x - rc * 0.35, y - rc * 0.35, rc * 0.1, x, y, rc), centre && !tic ? ["#FFE9C9", O, "#B9501C"] : ["#FFFBE0", Y, "#C2A235"]); rond(x, y, rc); ctx.fill(); ctx.stroke(); ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.ellipse(x - rc * 0.35, y - rc * 0.4, rc * 0.28, rc * 0.17, -0.6, 0, 6.3); ctx.fill();
        for (const p of s.impacts) if (p.serie === serie && p.zone >= 1) plantee(x + p.dx, y + p.dy, 0.6 + 0.4 * RSG.tailles[p.ser].k);
        ctx.globalAlpha = 1;
      };
      const pilule = (t, x, y, coul, px) => {
        ctx.font = "800 " + (px || 14) + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif";
        const l = Math.min(W - 16, ctx.measureText(t).width + 26), cx = borne(x, l / 2 + 8, W - l / 2 - 8);
        ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(cx - l / 2, y - 15, l, 30, 15); ctx.fill();
        texte(ctx, t, cx, y + 1, px || 14, coul);
      };
      function dessiner() {
        const combo = s.suite >= 2 && !clos, pal = palier(s.suite), TEINTE = PALIERS[pal][1], dtP = s.t - pop;
        const tl = tailleSeringue(s), seq = RSG.niv[s.serie].ser;
        const total = totalSeringue(), reste = total - s.lances, pret = !s.vol && s.attente <= 0 && s.releve <= 0 && reste > 0 && s.t < duree;
        ctx.drawImage(decor, 0, 0, W, H);                                                            // la zone de production
        ctx.fillStyle = "#F7E7B8"; ctx.fillRect(0, 392, W, H - 392);                                 // le plan de travail
        trait(ctx, 3); ctx.beginPath(); ctx.moveTo(0, 392); ctx.lineTo(W, 392); ctx.stroke();
        // Les filets d'air : ils filent dans le sens du flux, d'autant plus vite qu'il est fort.
        if (!calme) {
          ctx.strokeStyle = "rgba(38,7,109,.13)"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
          for (let i = 0; i < 8; i++) { const x = (((i * 97 + souffle) % (W + 80)) + W + 80) % (W + 80) - 40, y = 96 + i * 37 % 280, l = 10 + Math.abs(s.vent) * 8; ctx.beginPath(); ctx.moveTo(x - l, y); ctx.lineTo(x + l, y); ctx.stroke(); }
        }
        // Le rail de l'automate, puis le flacon. Pendant la relève, l'ancien flacon remonte et le nouveau descend.
        ctx.fillStyle = "rgba(38,7,109,.45)"; ctx.fillRect(0, 44, W, 5);
        if (s.releve > 0 && s.ancien) {
          const u = 1 - s.releve / RSG.releve, k = u * u * 330;
          if (calme) { flaconCible(s.ancien.x, s.ancien.y, s.ancien.r, s.ancien.serie, 1 - u); flaconCible(s.cx, s.cy, s.r, s.serie, u); }
          else {
            ctx.save(); ctx.beginPath(); ctx.rect(0, 39, W, 353); ctx.clip();
            flaconCible(s.ancien.x, s.ancien.y - k, s.ancien.r, s.ancien.serie, 1); flaconCible(s.cx, s.cy - (1 - u) * (1 - u) * 330, s.r, s.serie, 1);
            ctx.restore();
          }
        } else {
          if (combo) {                                                                               // le flacon s'auréole tant que la série tient : des tirets de lumière qui tournent
            const k = calme ? 0 : Math.max(0, 0.3 - dtP) * 26;                                       // l'auréole gonfle à chaque septum de plus
            ctx.save(); lueur(TEINTE, 10); ctx.strokeStyle = TEINTE; ctx.lineCap = "round";
            for (let n = 0; n <= pal; n++) {
              ctx.globalAlpha = 0.9 - n * 0.2; ctx.lineWidth = 4 - n * 0.6; ctx.setLineDash([10 + n * 4, 9]); ctx.lineDashOffset = calme ? 0 : (n % 2 ? 1 : -1) * s.t * (34 + n * 10);
              ctx.beginPath(); ctx.arc(s.cx, s.cy, s.r + 11 + n * 7 + k, 0, 6.3); ctx.stroke();
            }
            ctx.restore();
          }
          flaconCible(s.cx, s.cy, s.r, s.serie, 1);
        }
        // La manche à air : le sens et la force du flux, en chevrons.
        const fv = Math.abs(s.vent), sens = s.vent < 0 ? -1 : 1;
        ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(110, 54, 140, 24, 12); ctx.fill();
        texte(ctx, "FLUX", 180, 67, 12, C);
        for (let i = 0; i < 4; i++) {
          const a = borne(fv - i, 0, 1); if (a <= 0) break;
          const x = 180 + sens * (26 + i * 11); ctx.globalAlpha = a; ctx.fillStyle = fv >= 2.5 ? O : Y;
          ctx.beginPath(); ctx.moveTo(x - sens * 3, 60); ctx.lineTo(x + sens * 5, 66); ctx.lineTo(x - sens * 3, 72); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // Le poste de lancer : la pastille de l'unité, la seringue prête, et le plateau des seringues restantes.
        trait(ctx, 2.4); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(RSG.x0, RSG.y0, 25, 0, 6.3); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) { ctx.globalAlpha = 0.5; ctx.drawImage(logo, RSG.x0 - 17, RSG.y0 - 17, 34, 34); ctx.globalAlpha = 1; }
        ZONES.forEach(([c, t], i) => {                                                               // la légende des zones de points
          trait(ctx, 1.4); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(18, 404 + i * 12.5, 5, 0, 6.3); ctx.fill(); ctx.stroke();
          texte(ctx, t + (i ? "" : " pts"), 28, 404.5 + i * 12.5, 11.5, N, "left");
        });
        for (let i = 0; i < total; i++) {                                                            // le plateau : des seringues de plus en plus hautes, séquence après séquence
          const x = 10 + i * 6.3 + Math.floor(i / RSG.par) * 4.5, la = i >= s.lances, h = 9 + 3.5 * RSG.niv[Math.floor(i / RSG.par)].ser;
          ctx.globalAlpha = la ? 1 : 0.22; trait(ctx, 1.4); ctx.fillStyle = la ? C : "rgba(38,7,109,.2)";
          ctx.beginPath(); ctx.roundRect(x, 470 - h, 4.4, h, 1.5); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(x - 0.8, 470, 6, 2.2);
        }
        ctx.globalAlpha = 1;
        texte(ctx, "Séquence " + (seq + 1) + "/" + RSG.tailles.length + " · " + tl.nom, W - 10, 467, 11, "rgba(38,7,109,.65)", "right");
        // La médaille du combo, près du poste de lancer : rayons qui tournent, jauge vers le palier suivant, étoile en relief, nom du palier.
        if (combo) {
          const mx = 292, my = 416, k = calme ? 1 : 1 + Math.max(0, 0.32 - dtP) * 1.5, suiv = PALIERS[pal + 1], bas = PALIERS[pal][0];
          if (!calme && dtP < 0.55) { ctx.globalAlpha = 1 - dtP / 0.55; ctx.strokeStyle = TEINTE; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx, my, 24 + dtP * 70, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }   // l'onde du septum de plus
          ctx.save(); ctx.translate(mx, my);
          ctx.save(); if (!calme) ctx.rotate(-s.t * 0.5); ctx.fillStyle = TEINTE; ctx.globalAlpha = 0.3;
          for (let n = 0; n < 10; n++) { const a = n * 0.6283; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.12) * 37, Math.sin(a - 0.12) * 37); ctx.lineTo(Math.cos(a + 0.12) * 37, Math.sin(a + 0.12) * 37); ctx.closePath(); ctx.fill(); }
          ctx.restore();
          ctx.lineCap = "round"; ctx.strokeStyle = "rgba(38,7,109,.18)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.3); ctx.stroke();
          ctx.strokeStyle = N; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 30, -1.5708, -1.5708 + 6.2832 * (suiv ? (s.suite - bas + 1) / (suiv[0] - bas + 1) : 1)); ctx.stroke();
          ctx.scale(k, k); ctx.save(); if (!calme) ctx.rotate(s.t * 0.8);
          lueur(TEINTE, 12); trait(ctx, 2.4); ctx.fillStyle = degrade(ctx.createRadialGradient(-6, -7, 2, 0, 0, 25), ["#FFFFFF", TEINTE, TEINTE]); ctx.beginPath();
          const br = 10 + pal * 2; for (let n = 0; n < 2 * br; n++) { const a = n * Math.PI / br, rr = n % 2 ? 18 : 25; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
          trait(ctx, 2); ctx.fillStyle = degrade(ctx.createRadialGradient(-4, -5, 1, 0, 0, 14), ["#FFFFFF", C]); rond(0, 0, 14); ctx.fill(); ctx.stroke();
          texte(ctx, "×" + s.suite, 0, 1, s.suite > 9 ? 13 : 16, N);
          ctx.restore();
          texte(ctx, PALIERS[pal][2], mx, 453, 9, N);
        } else if (rompu && s.t - rompu.t < 0.8 && !clos) {                                           // le combo rompu : la médaille grise bascule et tombe
          const d = s.t - rompu.t, u = calme ? 0 : d / 0.8;
          ctx.save(); ctx.globalAlpha = 1 - d / 0.8; ctx.translate(292 + u * 14, 416 + u * u * 46); ctx.rotate(u * 1.1);
          trait(ctx, 2); ctx.fillStyle = "#CFCADB"; ctx.beginPath(); for (let n = 0; n < 20; n++) { const a = n * Math.PI / 10, rr = n % 2 ? 18 : 25; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
          texte(ctx, "×" + rompu.n, 0, 1, 15, "rgba(38,7,109,.6)"); ctx.restore();
          ctx.globalAlpha = 1 - d / 0.8; texte(ctx, "Série rompue", 292, 453, 9, "rgba(38,7,109,.7)"); ctx.globalAlpha = 1;
        }
        // Le « ×N » qui s'envole du septum à chaque combo, et l'éclair de bord d'écran quand on change de palier.
        if (combo && dtP < 0.9 && s.ev) {
          const u = calme ? 0 : dtP / 0.9, k = calme ? 1 : 0.7 + Math.min(1, dtP / 0.12) * 0.5;
          ctx.save(); ctx.globalAlpha = calme ? 1 : 1 - u * u; ctx.translate(borne(s.ev.x + 30, 40, W - 40), s.ev.y - 34 - u * 34); ctx.scale(k, k);
          ctx.font = "800 24px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.strokeText("×" + s.suite, 0, 0); ctx.fillStyle = TEINTE; ctx.fillText("×" + s.suite, 0, 0);
          ctx.restore();
        }
        if (eclair && !calme && s.t - eclair.t < 0.5 && !clos) {
          const g = ctx.createRadialGradient(180, 215, 120, 180, 215, 290); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, eclair.c);
          ctx.globalAlpha = (1 - (s.t - eclair.t) / 0.5) * 0.75; ctx.fillStyle = g; ctx.fillRect(0, 39, W, 353); ctx.globalAlpha = 1;
        }
        for (const q of eclats) {
          ctx.globalAlpha = Math.max(0, 1 - q.t / 0.9); ctx.fillStyle = q.c; trait(ctx, 1.2); ctx.beginPath();
          if (q.e) { for (let n = 0; n < 8; n++) { const a = n * 0.7854 + q.t * 6, rr = n % 2 ? q.r * 0.45 : q.r * 1.5; ctx.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr); } ctx.closePath(); }
          else ctx.ellipse(q.x, q.y, q.r, q.r * 1.5, Math.atan2(q.vy, q.vx) + 1.57, 0, 6.3);
          ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (pret) profil(RSG.x0, RSG.y0 - (tl.k - 1) * 22, -Math.PI / 2, tl.k, 1);
        // Les seringues qui n'ont pas tenu : elles retombent sur le plan de travail.
        for (const c of chutes) profil(c.x, c.y, c.a, 0.45 * c.k, Math.max(0, 1 - c.t / 0.9));
        // Le dernier impact : d'où l'on visait, où la seringue est arrivée.
        const dtE = s.t - s.evT, e = s.ev;
        if (e && dtE < 1.3 && !clos) {
          const dxF = s.releve > 0 || e.zone < 1 ? 0 : s.cx - e.cx, dyF = s.releve > 0 || e.zone < 1 ? 0 : s.cy - e.cy;   // un impact dans le septum suit le flacon
          if (s.releve <= 0 || e.zone < 1) {
            ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(e.ax, e.ay); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.setLineDash([]);
            ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.ax - 5, e.ay - 5); ctx.lineTo(e.ax + 5, e.ay + 5); ctx.moveTo(e.ax + 5, e.ay - 5); ctx.lineTo(e.ax - 5, e.ay + 5); ctx.stroke();
            if (e.zone < 1) { ctx.fillStyle = e.zone ? O : "rgba(38,7,109,.5)"; ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, 6.3); ctx.fill(); }
          }
          if (!calme && e.zone >= 1 && dtE < 0.6 && s.releve <= 0) { ctx.globalAlpha = 1 - dtE / 0.6; ctx.strokeStyle = e.zone === 3 ? O : e.zone === 2 ? G : B; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x + dxF, e.y + dyF, 12 + dtE * 50, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
          pilule((e.zone === 3 ? "+100 · Plein centre !" : e.zone === 2 ? "+" + e.pts + " · Dans le septum" : e.zone ? "+" + e.pts + " · Piqué sur la capsule" : "À côté…") + (e.zone >= 2 && s.suite >= 2 ? " · combo ×" + s.suite : ""), 180, 368, e.zone === 3 ? Y : C);                // sous la course du flacon, pour ne rien masquer
          if (dtE < 1.1) {                                                                           // les points marqués jaillissent de l'impact, gros et lisibles
            const m = calme ? 0 : dtE, k = calme ? 1 : 1 + Math.max(0, 0.15 - m) * 3, cl = e.zone === 3 ? Y : e.zone === 2 ? ROSE : e.zone ? B : "#FFFBF2";
            const px = e.zone === 3 ? 34 : e.zone === 2 ? 28 : 22, yP = borne(e.y + dyF - 30 - m * 34, 34, 330), xP = borne(e.x + dxF, 40, W - 40);
            ctx.save(); ctx.globalAlpha = Math.min(1, (1.1 - dtE) / 0.35); ctx.translate(xP, yP); ctx.scale(k, k);
            ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
            const tP = e.zone ? "+" + e.pts : "0";
            ctx.strokeStyle = N; ctx.lineWidth = 6; ctx.strokeText(tP, 0, 0); ctx.fillStyle = cl; ctx.fillText(tP, 0, 0);
            ctx.restore();
          }
        }
        // La seringue en vol : elle s'éloigne (donc rapetisse) et dérive avec le flux.
        if (s.vol) {
          const v = s.vol, u = v.t / tl.vol;
          if (combo && !calme) {                                                                     // en combo, la seringue laisse un trait de lumière effilé
            const pt = w => [RSG.x0 + (v.ax - RSG.x0) * w + v.dx * w / u, RSG.y0 + (v.ay - RSG.y0) * w - Math.sin(w * Math.PI) * 16];
            ctx.save(); lueur(TEINTE, 10); ctx.lineCap = "round";
            for (let n = 6 + pal * 2; n >= 1; n--) {
              const w0 = u - n * 0.045, w1 = w0 + 0.05; if (w0 <= 0) continue;
              const [x0, y0] = pt(w0), [x1, y1] = pt(Math.min(u, w1));
              ctx.globalAlpha = 0.75 - n * 0.06; ctx.strokeStyle = n < 3 ? "#FFFFFF" : TEINTE; ctx.lineWidth = Math.max(1, (9 - n * 0.8) * tl.k * (1 - 0.55 * w0)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            }
            ctx.restore();
          }
          ctx.globalAlpha = 1;
          profil(RSG.x0 + (v.ax - RSG.x0) * u + v.dx, RSG.y0 + (v.ay - RSG.y0) * u - (calme ? 0 : Math.sin(u * Math.PI) * 16), Math.atan2(v.ay - RSG.y0, v.ax - RSG.x0), tl.k * (1 - 0.55 * u), 1, true);
        }
        // La mire.
        if (!clos) {
          ctx.globalAlpha = pret ? 1 : 0.35;
          ctx.strokeStyle = C; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(mire.x, mire.y, 10, 0, 6.3); ctx.stroke();
          trait(ctx, 2.2); ctx.beginPath(); ctx.arc(mire.x, mire.y, 10, 0, 6.3);
          ctx.moveTo(mire.x - 16, mire.y); ctx.lineTo(mire.x - 5, mire.y); ctx.moveTo(mire.x + 5, mire.y); ctx.lineTo(mire.x + 16, mire.y);
          ctx.moveTo(mire.x, mire.y - 16); ctx.lineTo(mire.x, mire.y - 5); ctx.moveTo(mire.x, mire.y + 5); ctx.lineTo(mire.x, mire.y + 16); ctx.stroke();
          ctx.fillStyle = O; ctx.beginPath(); ctx.arc(mire.x, mire.y, 1.8, 0, 6.3); ctx.fill();
          ctx.globalAlpha = 1;
        }
        // L'annonce du plein centre, graduée selon les pleins centres d'affilée.
        if (e && e.zone === 3 && dtE < 1.3 && !clos) {
          let nc = 0; for (let i = s.impacts.length - 1; i >= 0 && s.impacts[i].zone === 3; i--) nc++;
          const an = nc >= 4 ? ["LOT PARFAIT ! ×" + nc, nc + " pleins centres d'affilée"] : nc === 3 ? ["TRIPLÉ ASEPTIQUE !", "trois pleins centres d'affilée"] : nc === 2 ? ["DOUBLÉ !", "deux pleins centres d'affilée"] : ["PLEIN CENTRE !", "septum piqué net"];
          const k = calme ? 1 : 1 + Math.max(0, 0.16 - dtE) * 2.5, cl = nc >= 3 ? O : Y;
          ctx.save(); ctx.translate(180, 284); ctx.scale(k, k);
          ctx.save(); lueur(cl, 18); ctx.fillStyle = N; ctx.strokeStyle = cl; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-132, -25, 264, 50, 16); ctx.fill(); ctx.stroke(); ctx.restore();
          for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.fillStyle = calme || (Math.floor(dtE * 10) + i) % 2 ? cl : "rgba(255,251,242,.35)"; ctx.beginPath(); ctx.arc(sx * 118, -12 + i * 12, 3, 0, 6.3); ctx.fill(); }
          texte(ctx, an[0], 0, -6, 20, cl); texte(ctx, an[1], 0, 14, 11, C);
          ctx.restore();
        }
        if (s.releve > 0 || (s.serie > 0 && s.lances % RSG.par === 0 && !s.vol && s.t - s.evT < 2.2 && s.t - s.evT >= 1.3 && !clos)) pilule(seq !== RSG.niv[s.serie - 1].ser ? "Séquence " + (seq + 1) + " · seringues de " + tl.nom + (seq === 1 ? " : plus lentes" : " : lentes, mais le flux les pousse peu") : RSG.niv[s.serie].raf ? "Flacon suivant · flux en rafales !" : "Flacon suivant · le flux a changé", 180, 330, Y, 13);
        else if (s.t < 6 && !clos && !s.lances) {
          ctx.globalAlpha = Math.min(1, 6 - s.t);
          pilule(tactile ? "Glissez pour viser, lâchez pour lancer" : "Visez et cliquez, ou flèches puis Espace", 180, 368, Y, 13);
          ctx.globalAlpha = 1;
        }
        const n = noteSeringue(s);
        bandeau(ctx, s.points + " pts · " + n + "/10" + (n < 10 ? " · palier à " + RSG.seuils[n] : ""), duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 180, 280, 110, 18); ctx.fill(); texte(ctx, n + " / 10", 180, 220, 40, Y); texte(ctx, s.points + " points · " + s.septums + (s.septums > 1 ? " septums piqués" : " septum piqué"), 180, 262, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dy = (touches.ArrowDown ? 1 : 0) - (touches.ArrowUp ? 1 : 0);
          if (clavier && (dx || dy)) {                                                               // la mire part doucement, pour la précision, puis accélère
            tenue += dt; const v = Math.min(260, 70 + 420 * tenue) * dt / (dx && dy ? 1.414 : 1);
            mire.x = borne(mire.x + dx * v, RSG.xmin, RSG.xmax); mire.y = borne(mire.y + dy * v, RSG.ymin, RSG.ymax);
          } else tenue = 0;
          pasSeringue(s, dt, duree);
          souffle += s.vent * 55 * dt;
          if (s.lances > vibL) { vibL = s.lances; vib("tic"); }                                      // vibration : la seringue part
          if (s.poses > vibP) { vibP = s.poses; const z = s.ev.zone; vib(z === 3 || (z === 2 && s.suite > 2 && PALIERS.some(q => q[0] === s.suite)) ? "bravo" : z === 2 ? "ok" : z ? "tic" : "rate"); }   // vibration de l'impact : plein centre ou palier de combo, septum, capsule, à côté
          if (s.poses > vus) {
            const avant = s.impacts.length > 1 ? (() => { let n = 0; for (let k = s.impacts.length - 2; k >= 0 && s.impacts[k].zone >= 2; k--) n++; return n; })() : 0;
            if (s.suite >= 2) {
              pop = s.t;
              const monte = PALIERS.some(q => q[0] === s.suite) && s.suite > 2;                        // un nouveau palier : éclair et gerbe double
              if (monte) eclair = { t: s.t, c: PALIERS[palier(s.suite)][1] };
              if (!calme) for (let k = 0, n = Math.min(30, 8 + 2 * s.suite) * (monte ? 2 : 1); k < n; k++) {   // gerbe de gouttes et d'étoiles aux couleurs de l'unité
                const a = k / n * 6.283 + s.suite, v = (monte ? 150 : 110) + (k * 53 % 90);
                eclats.push({ x: s.ev.x, y: s.ev.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 2.5 + k % 3, c: [Y, O, P, V, B][k % 5], e: k % 3 === 0, t: 0 });
              }
            } else if (avant >= 2) rompu = { t: s.t, n: avant };
          }
          for (const q of eclats) { q.t += dt; q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
          while (eclats.length && eclats[0].t > 0.9) eclats.shift();
          if (s.poses > vus) { vus = s.poses; if (!calme && s.ev.zone < 1) chutes.push({ x: s.ev.x, y: s.ev.y, a: -Math.PI / 2, vx: (s.ev.x < 180 ? -1 : 1) * 30, vy: -60, w: (s.ev.x < 180 ? -1 : 1) * 5, t: 0, k: RSG.tailles[s.ev.ser].k }); }
          for (const c of chutes) { c.t += dt; c.vy += 900 * dt; c.x += c.vx * dt; c.y = Math.min(400, c.y + c.vy * dt); c.a += c.w * dt; }
          while (chutes.length && chutes[0].t > 0.9) chutes.shift();
          if (s.fini) {
            clos = true; lache(); annule();
            const n = noteSeringue(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = pl(s.septums, "seringue", "seringues") + " dans le septum sur " + pl(s.lances, "lancée", "lancées") + ", dont " + s.centres + " en plein centre : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (jusqu'à 100 points par seringue selon la précision ; 10 sur 10 à partir de " + RSG.seuils[9] + " points).";
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, s.points, [[s.points, s.points > 1 ? "points" : "point"], [s.septums + "/" + s.lances, s.septums > 1 ? "septums piqués" : "septum piqué"], [s.centres, s.centres > 1 ? "pleins centres" : "plein centre"], ["×" + s.suiteMax, "meilleur combo"]]); }, 1300);
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.seringue = seringue;
    Object.assign(api._coeur, { REGL_SERINGUE: RSG, tailleSeringue, creerSeringue, pasSeringue, noteSeringue, lancerSeringue, viserSeringue, pointsSeringue, zoneSeringue, totalSeringue });
  }
  /* ----- Fin [seringue] ----- */

  /* ----- Repère [minigolf] : le minigolf ----- */
  // Le minigolf de la paillasse : un parcours de cinq trous sur le green de l'unité de production. D'un coup de piston, on fait
  // rouler un comprimé jusqu'au trou, entre portoirs, flacons, isolateur, flux laminaire, tapis collant, agitateur et collecteur DASRI.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-minigolf.js) : ils fixent la difficulté.
    // r : comprimé, rt : trou, ep : demi-épaisseur d'un portoir, fa et fb : frottement (constant et proportionnel), colle : frein du tapis,
    // vcap : au-delà, le comprimé saute le trou, k : px/s par px de piston tiré, gains : points d'un trou selon le nombre de coups (1, 2, 3...),
    // temps : points par seconde restante une fois le parcours bouclé, approche : points au plus pour un trou entamé mais pas fini.
    const RM = { r: 7, rt: 13, ep: 4, x0: 12, x1: 348, y0: 50, y1: 470, vmax: 620, vmin: 70, fa: 120, fb: 1, colle: 4, rebond: 0.72, vcap: 300, arret: 10, pause: 1.1, k: 5.6, gains: [300, 230, 170, 120, 80, 50, 30, 20], temps: 1, approche: 40, sursis: 3, plafond: 2000, seuils: [100, 260, 420, 520, 590, 650, 710, 780, 860, 960] };
    const MG_PAS = 1 / 120;
    // Le parcours. d : départ, t : trou, par : nombre de coups de référence, murs : portoirs [x1, y1, x2, y2], flacons : [x, y, rayon],
    // blocs : isolateurs [x, y, largeur, hauteur], flux : flux laminaires [x, y, largeur, hauteur, ax, ay] (poussée en px/s²),
    // tapis : tapis collants [x, y, largeur, hauteur], bacs : collecteurs jaunes DASRI [x, y, rayon] (comprimé perdu : un coup de pénalité),
    // barre : agitateur magnétique [x, y, demi-longueur, vitesse en rad/s].
    const PLANS = [
      { nom: "Le sas d'entrée", par: 2, d: [180, 432], t: [262, 108], murs: [[12, 285, 92, 285], [150, 285, 348, 285]], flacons: [[225, 200, 12], [305, 160, 12], [90, 150, 12]], blocs: [], flux: [], tapis: [[30, 345, 60, 55], [215, 345, 85, 60]], bacs: [] },
      { nom: "La chicane des portoirs", par: 3, d: [295, 430], t: [70, 105], murs: [[112, 345, 348, 345], [12, 215, 248, 215]], flacons: [[205, 282, 12], [150, 140, 12]], blocs: [], flux: [], tapis: [], bacs: [[322, 250, 15]] },
      { nom: "Sous le flux laminaire", par: 3, d: [300, 430], t: [70, 100], murs: [[180, 50, 180, 165]], flacons: [[120, 345, 12], [240, 345, 12]], blocs: [], flux: [[12, 215, 336, 80, 270, 0]], tapis: [], bacs: [[316, 110, 16]] },
      { nom: "Le tour de l'isolateur", par: 3, d: [180, 432], t: [180, 100], murs: [], flacons: [[70, 120, 12], [290, 120, 12]], blocs: [[112, 195, 136, 130]], flux: [], tapis: [[12, 215, 100, 90]], bacs: [], barre: [298, 260, 38, 1.7] },
      { nom: "La libération du lot", par: 4, d: [50, 432], t: [70, 98], murs: [[12, 362, 258, 362], [102, 256, 348, 256], [12, 152, 240, 152]], flacons: [[170, 310, 12]], blocs: [], flux: [[110, 164, 130, 80, -230, 0]], tapis: [], bacs: [[322, 96, 15]] },
    ];
    const planMinigolf = n => PLANS[n];
    const installer = (s, n) => {
      const p = PLANS[n];
      s.n = n; s.plan = p; s.b = { x: p.d[0], y: p.d[1], vx: 0, vy: 0, tour: 0 }; s.avant = { x: p.d[0], y: p.d[1] }; s.coups = 0; s.dedans = false; s.pause = 0;
    };
    // carte : les coups joués sur chaque trou fini (la carte de score), penalites : les passages au DASRI.
    const creerMinigolf = () => { const s = { t: 0, acc: 0, points: 0, trous: 0, premiers: 0, coupsT: 0, penalites: 0, carte: [], approche: 0, bonus: 0, boucle: false, ev: null, evT: -9, choc: -9, saut: -9, bac: null, bacT: -9, fini: false }; installer(s, 0); return s; };
    const roule = s => s.b.vx !== 0 || s.b.vy !== 0;
    const pretMinigolf = (s, duree) => !s.fini && s.pause <= 0 && !roule(s) && s.t < duree;
    // Un coup : vitesse en px/s. Refusé tant que le comprimé roule, pendant le changement de trou, ou une fois le temps écoulé.
    const tirerMinigolf = (s, vx, vy, duree) => {
      const v = Math.hypot(vx, vy);
      if (!pretMinigolf(s, duree) || !(v > 0)) return false;
      const f = borne(v, RM.vmin, RM.vmax) / v;
      s.avant = { x: s.b.x, y: s.b.y }; s.b.vx = vx * f; s.b.vy = vy * f; s.coups++; s.coupsT++;
      return true;
    };
    // Les deux bouts de l'agitateur à l'instant t.
    const barreMinigolf = (p, t) => { const [x, y, l, w] = p.barre, a = w * t; return [x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l]; };
    // Le comprimé contre un obstacle dont le point le plus proche est (cx, cy), animé de la vitesse (wx, wy) : repoussé, et renvoyé s'il arrivait dessus.
    const heurt = (s, cx, cy, wx, wy, dist) => {
      const b = s.b, d = Math.hypot(b.x - cx, b.y - cy);
      if (d >= dist || d === 0) return;
      const nx = (b.x - cx) / d, ny = (b.y - cy) / d, vn = (b.vx - wx) * nx + (b.vy - wy) * ny;
      b.x = cx + nx * dist; b.y = cy + ny * dist;
      if (vn < 0) { b.vx -= (1 + RM.rebond) * vn * nx; b.vy -= (1 + RM.rebond) * vn * ny; if (vn < -40) s.choc = s.t; }
    };
    const dansZone = (b, z) => b.x >= z[0] && b.x <= z[0] + z[2] && b.y >= z[1] && b.y <= z[1] + z[3];
    // Le chemin qui reste jusqu'au trou en contournant portoirs, flacons, isolateurs et bacs (l'agitateur est ignoré) : il sert aux points
    // d'approche et aux bancs d'essai. Calculé une fois par trou.
    const cartes = new Map();
    const distancesMinigolf = p => {
      if (cartes.has(p)) return cartes.get(p);
      const c = 8, nx = Math.ceil(W / c), ny = Math.ceil(H / c), D = new Float32Array(nx * ny).fill(1e9);
      const libre = (i, j) => {
        const x = (i + 0.5) * c, y = (j + 0.5) * c;
        if (x < RM.x0 + RM.r || x > RM.x1 - RM.r || y < RM.y0 + RM.r || y > RM.y1 - RM.r) return false;
        for (const [fx, fy, r] of p.flacons) if (Math.hypot(x - fx, y - fy) < r + RM.r + 1) return false;
        for (const [fx, fy, r] of p.bacs) if (Math.hypot(x - fx, y - fy) < r + 2) return false;
        for (const [bx, by, bw, bh] of p.blocs) if (x > bx - RM.r - 1 && x < bx + bw + RM.r + 1 && y > by - RM.r - 1 && y < by + bh + RM.r + 1) return false;
        for (const [x1, y1, x2, y2] of p.murs) {
          const ux = x2 - x1, uy = y2 - y1, k = borne(((x - x1) * ux + (y - y1) * uy) / (ux * ux + uy * uy), 0, 1);
          if (Math.hypot(x - x1 - ux * k, y - y1 - uy * k) < RM.r + RM.ep + 1) return false;
        }
        return true;
      };
      const file = [[Math.floor(p.t[0] / c), Math.floor(p.t[1] / c)]]; D[file[0][1] * nx + file[0][0]] = 0;
      // Relaxations successives (huit voisins) : la grille est petite, la simplicité prime.
      for (let q = 0; q < file.length; q++) {
        const [i, j] = file[q], d = D[j * nx + i];
        for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) {
          const u = i + a, v = j + e, k = v * nx + u, cout = d + c * (a && e ? 1.414 : 1);
          if ((a || e) && u >= 0 && v >= 0 && u < nx && v < ny && cout < D[k] - 0.01 && libre(u, v)) { D[k] = cout; file.push([u, v]); }
        }
      }
      const f = (x, y) => D[borne(Math.floor(y / c), 0, ny - 1) * nx + borne(Math.floor(x / c), 0, nx - 1)];
      cartes.set(p, f);
      return f;
    };
    const unPasMinigolf = (s, duree) => {
      const dt = MG_PAS, b = s.b, p = s.plan;
      s.t += dt;
      if (s.pause > 0) {
        s.pause -= dt;
        if (s.pause <= 0) {
          if (s.n + 1 < PLANS.length) { if (s.t < duree) installer(s, s.n + 1); }
          else {
            // Parcours bouclé : la partie s'arrête là, et chaque seconde restante rapporte.
            s.boucle = true; s.fini = true; s.bonus = Math.max(0, Math.round((duree - s.t) * RM.temps));
            s.points = Math.min(s.points + s.bonus, RM.plafond);
            return;
          }
        }
      } else {
        if (roule(s)) {
          let frein = 1;
          for (const z of p.tapis) if (dansZone(b, z)) frein = RM.colle;
          for (const z of p.flux) if (dansZone(b, z)) { b.vx += z[4] * dt; b.vy += z[5] * dt; }
          const v = Math.hypot(b.vx, b.vy), f = v > 0 ? Math.max(0, v - (RM.fa + RM.fb * v) * frein * dt) / v : 0;
          b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.tour += v * f * dt / RM.r;
        }
        for (const [x1, y1, x2, y2] of p.murs) {
          const ux = x2 - x1, uy = y2 - y1, k = borne(((b.x - x1) * ux + (b.y - y1) * uy) / (ux * ux + uy * uy), 0, 1);
          heurt(s, x1 + ux * k, y1 + uy * k, 0, 0, RM.r + RM.ep);
        }
        for (const [x, y, r] of p.flacons) heurt(s, x, y, 0, 0, RM.r + r);
        for (const [x, y, w, h] of p.blocs) {
          const cx = borne(b.x, x, x + w), cy = borne(b.y, y, y + h);
          if (cx === b.x && cy === b.y) {                                                              // entré dedans (ne doit pas arriver) : ressorti par le côté le plus proche
            const g = b.x - x, d = x + w - b.x, ha = b.y - y, ba = y + h - b.y, m = Math.min(g, d, ha, ba);
            if (m === g) b.x = x - RM.r; else if (m === d) b.x = x + w + RM.r; else if (m === ha) b.y = y - RM.r; else b.y = y + h + RM.r;
          } else heurt(s, cx, cy, 0, 0, RM.r);
        }
        if (p.barre) {
          const [x1, y1, x2, y2] = barreMinigolf(p, s.t), ux = x2 - x1, uy = y2 - y1, k = borne(((b.x - x1) * ux + (b.y - y1) * uy) / (ux * ux + uy * uy), 0, 1);
          const cx = x1 + ux * k, cy = y1 + uy * k, w = p.barre[3];
          heurt(s, cx, cy, -w * (cy - p.barre[1]), w * (cx - p.barre[0]), RM.r + RM.ep);
        }
        // Le bord du green, en dernier : rien ne peut en faire sortir le comprimé.
        if (b.x < RM.x0 + RM.r) { b.x = RM.x0 + RM.r; if (b.vx < 0) { if (b.vx < -40) s.choc = s.t; b.vx *= -RM.rebond; } }
        if (b.x > RM.x1 - RM.r) { b.x = RM.x1 - RM.r; if (b.vx > 0) { if (b.vx > 40) s.choc = s.t; b.vx *= -RM.rebond; } }
        if (b.y < RM.y0 + RM.r) { b.y = RM.y0 + RM.r; if (b.vy < 0) { if (b.vy < -40) s.choc = s.t; b.vy *= -RM.rebond; } }
        if (b.y > RM.y1 - RM.r) { b.y = RM.y1 - RM.r; if (b.vy > 0) { if (b.vy > 40) s.choc = s.t; b.vy *= -RM.rebond; } }
        if (roule(s)) {
          const v = Math.hypot(b.vx, b.vy), d = Math.hypot(b.x - p.t[0], b.y - p.t[1]);
          const bac = p.bacs.find(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r - 1);
          if (bac) {
            // Dans le DASRI : comprimé perdu. Un autre repart d'où le coup avait été joué, avec un coup de pénalité.
            s.bac = { x: bac[0], y: bac[1] }; s.bacT = s.t; s.coups++; s.coupsT++; s.penalites++;
            b.x = s.avant.x; b.y = s.avant.y; b.vx = b.vy = 0;
          } else if (d < RM.rt - 2 && v < RM.vcap) {
            // Dans le trou : d'autant plus de points que le comprimé y est arrivé en peu de coups.
            const c = Math.max(1, s.coups), pts = RM.gains[Math.min(c, RM.gains.length) - 1];
            s.trous++; s.points += pts; s.carte.push(c); if (c === 1) s.premiers++;
            s.ev = { pts, coups: c, par: p.par, x: p.t[0], y: p.t[1] }; s.evT = s.t;
            b.x = p.t[0]; b.y = p.t[1]; b.vx = b.vy = 0; s.dedans = true; s.pause = RM.pause;
          } else {
            if (d < RM.rt - 2) s.saut = s.t;                                                          // trop vite : il saute le trou
            if (v < RM.arret) b.vx = b.vy = 0;
          }
        }
      }
      // Fin au temps : le temps est écoulé et le comprimé s'est arrêté (ou le sursis est passé). Un trou entamé mais pas fini rapporte
      // quelques points d'approche, selon le chemin fait vers le trou : ils départagent, sans valoir un trou.
      if (s.t >= duree && (!roule(s) || s.t >= duree + RM.sursis)) {
        s.fini = true;
        if (!s.dedans && s.coups > 0) {
          const D = distancesMinigolf(p), d0 = D(p.d[0], p.d[1]), d = D(b.x, b.y);
          s.approche = d0 > 0 && d < 1e8 ? Math.round(RM.approche * borne(1 - d / d0, 0, 1)) : 0; s.points += s.approche;
        }
        s.points = Math.min(s.points, RM.plafond);
      }
    };
    // Pas fixe : la physique avance par tranches de 1/120 s quel que soit le rythme d'affichage.
    const pasMinigolf = (s, dt, duree) => { s.acc += dt; while (s.acc >= MG_PAS && !s.fini) { s.acc -= MG_PAS; unPasMinigolf(s, duree); } };
    // La note : le nombre de paliers atteints.
    const noteMinigolf = s => RM.seuils.filter(p => s.points >= p).length;
    // Pour les bancs d'essai : où finirait ce coup ? Rejoué sur une copie de la partie (le cœur n'a pas de hasard).
    const apresMinigolf = (s, vx, vy) => {
      const c = Object.assign({}, s, { b: Object.assign({}, s.b), carte: s.carte.slice(), acc: 0, fini: false });
      if (!tirerMinigolf(c, vx, vy, 1e9)) return null;
      const t0 = c.t; while (roule(c) && c.t < t0 + 8) unPasMinigolf(c, 1e9);
      return { x: c.b.x, y: c.b.y, dedans: c.dedans, bac: c.penalites > s.penalites, t: c.t - t0 };
    };
    // Le mot du golfeur pour un trou fini.
    const motMinigolf = (coups, par) => coups === 1 ? "Trou en un !" : coups <= par - 2 ? "Eagle !" : coups === par - 1 ? "Birdie !" : coups === par ? "Dans le par" : coups === par + 1 ? "Bogey" : "+" + (coups - par);

    /* --- Dessin et commandes (navigateur seulement) --- */
    const minigolf = (el, opt) => {
      const duree = opt.duree || 150, { cv, ctx, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le minigolf de la paillasse. Un parcours de cinq trous : faites rouler le comprimé jusqu'au trou en le moins de coups possible, en évitant le collecteur DASRI. Au doigt ou à la souris : appuyez, tirez en arrière comme un piston de seringue, puis lâchez. Au clavier : flèches gauche et droite pour la direction, haut et bas pour la force, Espace pour jouer.");
      const s = creerMinigolf(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      // Le comprimé porte le logo de l'unité ; tant que l'image n'est pas là (ou si elle manque), c'est un comprimé sécable.
      const logo = new Image(); logo.src = opt.logo || api._logo;
      let clos = false, minuterie = 0, depart = null, vise = null, clavier = false, angle = 0, force = 330, tenue = 0, vuN = -1, etaitPret = false;
      const vu = { coups: 0, pen: 0, choc: -9, saut: -9, ev: null };                                 // vibrations : ce qui a déjà été signalé
      const touches = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false };
      const posDe = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.width * W]; };
      // Le geste : on tire le piston en arrière. Le comprimé part à l'opposé, d'autant plus fort que le piston est tiré loin.
      const mesurer = e => {
        const [x, y] = posDe(e), dx = depart[0] - x, dy = depart[1] - y, l = Math.hypot(dx, dy);
        if (l < 12) { vise = null; return; }
        const v = Math.min(RM.vmax, l * RM.k);
        vise = { vx: dx / l * v, vy: dy / l * v };
      };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } clavier = false; depart = posDe(e); vise = null; };
      const glisse = e => { if (depart) { e.preventDefault(); mesurer(e); } };
      const lacher = e => { if (!depart) return; mesurer(e); if (vise && !clos) tirerMinigolf(s, vise.vx, vise.vy, duree); depart = vise = null; };
      const annule = () => { depart = vise = null; };
      const viseClavier = () => { vise = { vx: Math.sin(angle) * force, vy: -Math.cos(angle) * force }; };
      const versTrou = () => { angle = Math.atan2(s.plan.t[0] - s.b.x, s.b.y - s.plan.t[1]); };
      const touche = (e, v) => {
        const tir = e.key === " " || e.key === "Spacebar" || e.key === "Enter";
        if (!(e.key in touches) && !tir) return;
        if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""))) return;
        if (v) e.preventDefault();
        if (tir) { if (v && !e.repeat && !clos) { clavier = true; depart = null; viseClavier(); tirerMinigolf(s, vise.vx, vise.vy, duree); } return; }
        touches[e.key] = v; if (v) { clavier = true; depart = null; viseClavier(); }
      };
      const enfonce = e => touche(e, true), leve = e => touche(e, false), lache = () => { for (const k in touches) touches[k] = false; }, menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", lacher); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", menu);
      window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", lacher); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", menu);
        window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
      };
      // Les teintes du green : le rough autour, deux verts pour les bandes de tonte, l'ombre des obstacles.
      const ROUGH = "#1F5E48", VERT1 = "#63B585", VERT2 = "#58AA7A", OMBRE = "rgba(20,50,40,.28)", ENCRE = "rgba(20,50,40,.55)";
      const COULEURS = [O, P, B, Y, V];
      const comprime = (x, y, tour, k) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
        ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.arc(1.5, 2.5, RM.r, 0, 6.3); ctx.fill();          // l'ombre portée
        ctx.rotate(tour); trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, RM.r, 0, 6.3); ctx.fill();
        if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -RM.r, -RM.r, 2 * RM.r, 2 * RM.r); ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, RM.r, 0, 6.3); ctx.stroke(); }
        else { ctx.stroke(); ctx.beginPath(); ctx.moveTo(-RM.r + 2.5, 0); ctx.lineTo(RM.r - 2.5, 0); ctx.stroke(); }
        ctx.restore();
      };
      // Une étiquette posée sur le gazon.
      const etiquette = (t, x, y, coul) => { ctx.font = "800 9px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 12; x = borne(x, RM.x0 + 3 + l / 2, RM.x1 - 3 - l / 2); ctx.fillStyle = "rgba(255,251,242,.82)"; ctx.beginPath(); ctx.roundRect(x - l / 2, y - 7, l, 14, 7); ctx.fill(); texte(ctx, t, x, y + 0.5, 9, coul || N); };
      function dessiner() {
        const p = s.plan, b = s.b, pret = pretMinigolf(s, duree);
        // Le green, vu de dessus : le rough sombre autour, le gazon tondu en bandes, un liseré plus clair le long du bord.
        ctx.fillStyle = ROUGH; ctx.fillRect(0, 0, W, H);
        for (let y = RM.y0, i = 0; y < RM.y1; y += 30, i++) { ctx.fillStyle = i % 2 ? VERT2 : VERT1; ctx.fillRect(RM.x0, y, RM.x1 - RM.x0, Math.min(30, RM.y1 - y)); }
        ctx.strokeStyle = "rgba(255,251,242,.22)"; ctx.lineWidth = 5; ctx.strokeRect(RM.x0 + 2.5, RM.y0 + 2.5, RM.x1 - RM.x0 - 5, RM.y1 - RM.y0 - 5);
        // Le tapis de départ et ses deux repères.
        ctx.fillStyle = "rgba(31,94,72,.5)"; ctx.beginPath(); ctx.roundRect(p.d[0] - 26, p.d[1] - 13, 52, 26, 5); ctx.fill();
        ctx.fillStyle = C; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(p.d[0] + k * 20, p.d[1], 2.6, 0, 6.3); ctx.fill(); }
        // Le tapis collant : il freine tout ce qui le traverse.
        for (const [x, y, w, h] of p.tapis) {
          ctx.fillStyle = "#8FB9E6"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
          ctx.strokeStyle = "rgba(38,7,109,.3)"; ctx.lineWidth = 1; ctx.beginPath();
          for (let u = x + 10; u < x + w - 4; u += 10) { ctx.moveTo(u, y + 4); ctx.lineTo(u, y + h - 4); }
          ctx.stroke();
          trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.stroke();
          etiquette(w > 80 ? "TAPIS COLLANT" : "COLLANT", x + w / 2, y + h / 2);
        }
        // Le flux laminaire : il pousse le comprimé qui le traverse, dans le sens des chevrons.
        for (const [x, y, w, h, ax, ay] of p.flux) {
          ctx.fillStyle = "rgba(214,238,250,.5)"; ctx.fillRect(x, y, w, h);
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
          const a = Math.atan2(ay, ax), pas = 40, gl = calme ? 0 : (s.t * 60) % pas;
          ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
          for (let i = -1; i * pas < Math.max(w, h) + pas; i++) for (let j = 0; j * 26 < Math.max(w, h) + 26; j++) {
            const u = i * pas + gl, v = j * 26 + 13, cx = ax ? (ax > 0 ? x + u : x + w - u) : x + v, cy = ax ? y + v : (ay > 0 ? y + u : y + h - u);
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(2, 0); ctx.lineTo(-5, 6); ctx.stroke(); ctx.restore();
          }
          ctx.restore();
          ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.setLineDash([]);
          etiquette("FLUX LAMINAIRE", x + w / 2, y + h - 10);
        }
        // Le collecteur jaune DASRI : un comprimé qui y tombe est perdu.
        for (const [x, y, r] of p.bacs) {
          ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.roundRect(x - r - 2, y - r, 2 * r + 8, 2 * r + 8, 7); ctx.fill();
          trait(ctx, 2.2); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(x - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#3A2A10"; ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 6.3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = R; ctx.beginPath(); ctx.roundRect(x - r - 1, y - r - 1, 9, 5, 2); ctx.fill();
          etiquette("DASRI", x, y + r + 14, R);
        }
        // Le trou, cerclé de blanc.
        const [tx, ty] = p.t;
        ctx.fillStyle = "rgba(31,94,72,.45)"; ctx.beginPath(); ctx.arc(tx, ty, RM.rt + 9, 0, 6.3); ctx.fill();
        ctx.fillStyle = "#12261F"; ctx.beginPath(); ctx.arc(tx, ty, RM.rt, 0, 6.3); ctx.fill();
        ctx.strokeStyle = C; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(tx, ty, RM.rt, 0, 6.3); ctx.stroke();
        // L'isolateur : un caisson vu de dessus, sa vitre et ses deux ronds de gants.
        for (const [x, y, w, h] of p.blocs) {
          ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.roundRect(x + 3, y + 5, w, h, 8); ctx.fill();
          trait(ctx, 2.6); ctx.fillStyle = "#E9E7F2"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#BFE0F2"; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x + 10, y + 12, w - 20, h - 46, 5); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 20, y + 40); ctx.lineTo(x + 44, y + 20); ctx.moveTo(x + 34, y + 44); ctx.lineTo(x + 52, y + 29); ctx.stroke();
          for (const k of [0.3, 0.7]) { trait(ctx, 2); ctx.fillStyle = P; ctx.beginPath(); ctx.arc(x + w * k, y + h - 18, 10, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + w * k, y + h - 18, 4, 0, 6.3); ctx.fill(); }
          texte(ctx, "ISOLATEUR", x + w / 2, y + (h - 34) / 2 + 12, 11, "rgba(38,7,109,.55)");
        }
        // Les portoirs : des réglettes claires percées de leurs puits.
        for (const [x1, y1, x2, y2] of p.murs) {
          const l = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1);
          ctx.fillStyle = OMBRE; ctx.save(); ctx.translate(x1 + 2, y1 + 4); ctx.rotate(a); ctx.beginPath(); ctx.roundRect(-RM.ep, -RM.ep, l + 2 * RM.ep, 2 * RM.ep, RM.ep); ctx.fill(); ctx.restore();
          ctx.save(); ctx.translate(x1, y1); ctx.rotate(a);
          trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-RM.ep - 1, -RM.ep - 1, l + 2 * RM.ep + 2, 2 * RM.ep + 2, RM.ep + 1); ctx.fill(); ctx.stroke();
          for (let u = 8, i = 0; u < l - 4; u += 14, i++) { ctx.fillStyle = i % 3 ? N : O; ctx.beginPath(); ctx.arc(u, 0, 2.2, 0, 6.3); ctx.fill(); }
          ctx.restore();
        }
        // Les flacons, vus de dessus : le verre, l'étiquette de couleur, la capsule.
        p.flacons.forEach(([x, y, r], i) => {
          const vif = s.t - s.choc < 0.12 && Math.hypot(b.x - x, b.y - y) < r + RM.r + 3;
          ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.arc(x + 2.5, y + 4, r, 0, 6.3); ctx.fill();
          trait(ctx, 2.2); ctx.fillStyle = vif ? C : COULEURS[(i + s.n) % COULEURS.length]; ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 6.3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, 6.3); ctx.fill();
        });
        // L'agitateur magnétique : un barreau qui tourne sur sa plaque.
        if (p.barre) {
          const [x, y, l] = p.barre, [x1, y1, x2, y2] = barreMinigolf(p, s.t);
          ctx.fillStyle = "rgba(233,231,242,.55)"; ctx.beginPath(); ctx.arc(x, y, l + RM.ep + 2, 0, 6.3); ctx.fill();
          ctx.strokeStyle = "rgba(38,7,109,.3)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(x, y, l + RM.ep + 2, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
          ctx.lineCap = "round"; ctx.strokeStyle = OMBRE; ctx.lineWidth = 2 * RM.ep + 3; ctx.beginPath(); ctx.moveTo(x1 + 2, y1 + 4); ctx.lineTo(x2 + 2, y2 + 4); ctx.stroke();
          ctx.strokeStyle = N; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = C; ctx.lineWidth = 2 * RM.ep - 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = O; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(x + (x1 - x) * 0.14, y + (y1 - y) * 0.14); ctx.lineTo(x + (x2 - x) * 0.14, y + (y2 - y) * 0.14); ctx.stroke();
        }
        // Le rough autour du green et sa bordure : seule la seringue peut les chevaucher.
        ctx.fillStyle = ROUGH; ctx.fillRect(0, 0, W, RM.y0); ctx.fillRect(0, RM.y1, W, H - RM.y1); ctx.fillRect(0, 0, RM.x0, H); ctx.fillRect(RM.x1, 0, W - RM.x1, H);
        ctx.strokeStyle = C; ctx.lineWidth = 3; ctx.strokeRect(RM.x0 - 1.5, RM.y0 - 1.5, RM.x1 - RM.x0 + 3, RM.y1 - RM.y0 + 3);
        // La visée : la seringue derrière le comprimé, piston tiré selon la force, et le début de la trajectoire.
        if (vise && !clos && !s.dedans) {
          const v = Math.hypot(vise.vx, vise.vy), f = v / RM.vmax, ux = vise.vx / v, uy = vise.vy / v;
          ctx.fillStyle = pret ? C : "rgba(255,251,242,.4)";
          for (let i = 1; i <= 6; i++) { ctx.beginPath(); ctx.arc(b.x + ux * (10 + i * (8 + 14 * f)), b.y + uy * (10 + i * (8 + 14 * f)), 3.4 - i * 0.3, 0, 6.3); ctx.fill(); }
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(uy, ux) + Math.PI); ctx.globalAlpha = pret ? 1 : 0.4;
          trait(ctx, 2); ctx.beginPath(); ctx.moveTo(RM.r + 2, 0); ctx.lineTo(RM.r + 8, 0); ctx.stroke();                  // l'embout
          ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.roundRect(RM.r + 8, -6, 22, 12, 3); ctx.fill(); ctx.stroke();   // le corps
          const pz = 2 + 16 * f, bout = RM.r + 32 + pz * 0.55;                                                             // le piston
          ctx.fillStyle = f > 0.97 ? O : Y; ctx.fillRect(RM.r + 10, -4, Math.max(0, 18 - pz), 8);
          ctx.fillStyle = N; ctx.fillRect(RM.r + 28 - pz, -5, 3, 10);
          ctx.beginPath(); ctx.moveTo(RM.r + 30 - pz, 0); ctx.lineTo(bout, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(bout, -7); ctx.lineTo(bout, 7); ctx.stroke();
          ctx.restore();
        }
        if (depart && !clos) { ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(depart[0], depart[1], 12, 0, 6.3); ctx.stroke(); }
        // Le comprimé : il rétrécit en tombant dans le trou.
        const dtE = s.t - s.evT;
        if (s.dedans) comprime(b.x, b.y, b.tour, calme ? 0.8 : Math.max(0.7, 1 - dtE * 1.2));
        else {
          if (pret && !vise && !calme) { ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, RM.r + 5 + Math.sin(s.t * 6) * 1.5, 0, 6.3); ctx.stroke(); }
          comprime(b.x, b.y, b.tour, 1);
        }
        // Le drapeau, planté au bord du trou : son fanion porte le numéro du trou et flotte un peu.
        if (!s.dedans) {
          const vent = calme ? 0 : Math.sin(s.t * 3) * 2;
          ctx.strokeStyle = OMBRE; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(tx + 3, ty + 2); ctx.lineTo(tx + 16, ty + 9); ctx.stroke();
          trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(tx + 3, ty); ctx.lineTo(tx + 3, ty - 40); ctx.stroke();
          trait(ctx, 2); ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(tx + 3, ty - 40); ctx.quadraticCurveTo(tx + 16, ty - 38 + vent, tx + 27, ty - 31 + vent); ctx.lineTo(tx + 3, ty - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
          texte(ctx, String(s.n + 1), tx + 11, ty - 30.5 + vent * 0.3, 10, C);
        }
        // Le résultat du trou, le temps du changement de trou.
        if (s.ev && s.dedans && !clos) {
          const bon = s.ev.coups <= s.ev.par;
          if (!calme) { ctx.globalAlpha = Math.max(0, 1 - dtE); ctx.strokeStyle = bon ? Y : C; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(s.ev.x, s.ev.y, 18 + dtE * 44, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
          const x = borne(s.ev.x, 122, W - 122), y = borne(s.ev.y + (s.ev.y < 140 ? 46 : -46), 70, H - 30);
          ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(x - 104, y - 15, 208, 30, 15); ctx.fill();
          texte(ctx, "+" + s.ev.pts + " · " + motMinigolf(s.ev.coups, s.ev.par), x, y + 1, 14, bon ? Y : C);
        } else if (s.t - s.bacT < 1.3 && !clos) {
          ctx.fillStyle = "rgba(216,64,43,.94)"; ctx.beginPath(); ctx.roundRect(180 - 116, 62, 232, 28, 14); ctx.fill();
          texte(ctx, "Dans le DASRI : +1 coup", 180, 77, 13, C);
        } else if (s.t - s.saut < 0.7 && !s.dedans && !clos) etiquette("Trop fort : il saute le trou", borne(tx, 80, W - 80), ty + 30);
        // Le nom du trou et son par, à l'arrivée sur le trou.
        if (!clos && !s.dedans && s.coups === 0 && s.coupsT > 0) {
          ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(40, 228, 280, 46, 14); ctx.fill();
          texte(ctx, "Trou " + (s.n + 1) + " · par " + p.par, 180, 243, 15, Y); texte(ctx, p.nom, 180, 262, 12, C);
        }
        if (s.t < 8 && !clos && !s.coupsT) {
          ctx.globalAlpha = Math.min(1, 8 - s.t) * 0.94;
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(18, 228, 324, 28, 14); ctx.fill();
          texte(ctx, tactile ? "Tirez en arrière comme un piston, lâchez" : "Tirez en arrière et lâchez, ou flèches + Espace", 180, 243, 13, Y);
          ctx.globalAlpha = 1;
        }
        bandeau(ctx, "Trou " + (s.n + 1) + "/" + PLANS.length + " · par " + p.par + " · coup " + (s.dedans ? s.coups : s.coups + 1) + " · " + s.points + " pts", duree - s.t, duree);
        if (clos) {
          // La carte de score : pour chaque trou, le par et les coups joués.
          const n = noteMinigolf(s), x0 = 46, lc = 46;
          ctx.fillStyle = "rgba(38,7,109,.95)"; ctx.beginPath(); ctx.roundRect(24, 132, 312, 226, 18); ctx.fill();
          texte(ctx, n + " / 10", 180, 166, 38, Y);
          texte(ctx, s.points + " points" + (s.boucle ? " · parcours bouclé" : " · " + s.trous + (s.trous > 1 ? " trous finis" : " trou fini")), 180, 200, 14, C);
          texte(ctx, "TROU", x0, 232, 9, V, "left"); texte(ctx, "PAR", x0, 262, 9, V, "left"); texte(ctx, "COUPS", x0, 296, 9, V, "left");
          PLANS.forEach((q, i) => {
            const x = x0 + 62 + i * lc, c = s.carte[i];
            texte(ctx, String(i + 1), x, 232, 13, C); texte(ctx, String(q.par), x, 262, 13, C);
            ctx.fillStyle = c === undefined ? "rgba(255,251,242,.14)" : c <= q.par ? G : O; ctx.beginPath(); ctx.roundRect(x - 15, 282, 30, 28, 8); ctx.fill();
            texte(ctx, c === undefined ? "·" : String(c), x, 297, 15, C);
          });
          const fait = s.carte.reduce((a, c) => a + c, 0), ref = PLANS.slice(0, s.carte.length).reduce((a, q) => a + q.par, 0);
          texte(ctx, s.carte.length ? fait + " coups pour un par de " + ref + (s.bonus ? " · +" + s.bonus + " de temps" : "") : "Aucun trou fini", 180, 336, 12, C);
        }
      }
      const arret = boucle(dt => {
        if (!clos) {
          const pret = pretMinigolf(s, duree);
          // À chaque arrêt du comprimé, la visée au clavier repart en direction du trou.
          if (pret && (!etaitPret || vuN !== s.n)) { versTrou(); vuN = s.n; if (clavier) viseClavier(); }
          etaitPret = pret;
          if (clavier) {
            const sens = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0);
            tenue = sens ? tenue + dt : 0;                                                            // lent d'abord, pour viser fin, puis plus vite
            angle += sens * (0.5 + 2.3 * Math.min(1, tenue * 1.6)) * dt;
            force = borne(force + ((touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0)) * 260 * dt, 100, RM.vmax);
            viseClavier();
          }
          pasMinigolf(s, dt, duree);
          // Vibrations : pénalité au DASRI, coup de piston, trou (en un coup : exploit), trou sauté, rebond.
          if (s.penalites > vu.pen) { vu.pen = s.penalites; vu.coups = s.coupsT; vib("rate"); }
          else if (s.coupsT > vu.coups) { vu.coups = s.coupsT; vib("tic"); }
          if (s.ev && s.ev !== vu.ev) { vu.ev = s.ev; vib(s.ev.coups === 1 ? "bravo" : "ok"); }
          if (s.saut !== vu.saut) { if (s.saut - vu.saut > 0.5) vib("rate"); vu.saut = s.saut; }
          if (s.choc !== vu.choc) { vu.choc = s.choc; vib("tic"); }
          if (s.fini) {
            clos = true; lache(); annule();
            const n = noteMinigolf(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = (s.boucle ? "Parcours bouclé" : pl(s.trous, "trou fini", "trous finis") + " sur " + PLANS.length) + " en " + pl(s.coupsT, "coup", "coups") + (s.carte.length ? " (carte : " + s.carte.join(", ") + ")" : "") + (s.penalites ? ", dont " + pl(s.penalites, "pénalité", "pénalités") + " au DASRI" : "") + (s.bonus ? ", " + pl(s.bonus, "point", "points") + " de temps" : "") + (s.approche ? ", " + pl(s.approche, "point", "points") + " d'approche" : "") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (par trou : " + RM.gains[0] + " points en un coup, " + RM.gains[1] + " en deux, " + RM.gains[2] + " en trois, puis de moins en moins).";
            // Les quatre chiffres du tableau final commun : points, trous finis, coups joués sur le par de ces trous, temps restant.
            const fait = s.carte.reduce((a, c) => a + c, 0), ref = PLANS.slice(0, s.carte.length).reduce((a, q) => a + q.par, 0), reste = Math.max(0, Math.round(duree - s.t));
            const chiffres = [[s.points, s.points > 1 ? "points" : "point"], [s.trous + "/" + PLANS.length, s.trous > 1 ? "trous finis" : "trou fini"], s.carte.length ? [fait + "/" + ref, "coups/par"] : [s.coupsT, s.coupsT > 1 ? "coups" : "coup"], [reste + " s", reste > 1 ? "restantes" : "restante"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, s.points, chiffres); }, 2600);
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.minigolf = minigolf;
    Object.assign(api._coeur, { REGL_MINIGOLF: RM, MG_PLANS: PLANS, planMinigolf, creerMinigolf, pasMinigolf, noteMinigolf, tirerMinigolf, pretMinigolf, apresMinigolf, distancesMinigolf, barreMinigolf, motMinigolf });
  }
  /* ----- Fin [minigolf] ----- */

  /* ----- Repère [badminton] : le badminton ----- */
  // Le badminton des bouchons. Vue de côté, en salle blanche : le volant est un bouchon de flacon coiffé de quatre pétales. Freiné par
  // l'air, il part vite, s'essouffle et retombe à pic. Le préparateur se place tout seul ; au joueur de choisir son coup (amorti au
  // filet, dégagement au fond, smash) et de frapper au bon moment, face au bras d'un automate sur son rail.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-badminton.js) : ils fixent la difficulté.
    // g : pesanteur, k : frein de l'air (proportionnel au carré de la vitesse), rx, ry : demi-axes de la zone de frappe autour de la
    // raquette, hn : hauteur de la raquette, hs et rys : hauteur et demi-hauteur de la zone de smash (frappe sautée),
    // pas, robot, retour : vitesses du joueur, de l'automate, et de son retour vers le centre après une frappe, reflexe : temps de lecture de l'automate, erreur : son imprécision,
    // fatigue : ce qu'il perd à chaque frappe de l'échange, course : ce qu'il perd pour 100 px de course, malice : son goût du smash,
    // fond, pres : trop au fond ou trop près du filet, il ne smashe pas, lob : angle du dégagement, smash : vitesse du smash,
    // asmash : part de cette vitesse pour le smash de l'automate,
    // vide : raquette perdue après un geste dans le vide, geste : après une frappe, faute : qualité sous laquelle le coup est raté,
    // parfait, bien : qualités des deux paliers, pts : points d'une frappe renvoyée (limite, bien, parfaite), gain : point gagné,
    // tueur : prime du smash gagnant, serie : prime par frappe réussie d'affilée (bien ou parfaite), jusqu'à seriemax frappes, sursis : temps laissé à l'échange en cours quand le chrono tombe.
    const RBD = { g: 620, k: 0.0045, rx: 28, ry: 40, hn: 58, hs: 92, rys: 34, pas: 190, robot: 210, retour: 40, reflexe: 0.18, erreur: 0.12, fatigue: 0.03, course: 0.2, malice: 0.35, fond: 300, pres: 28, lob: 0.96, smash: 1050, asmash: 0.72, vide: 0.45, geste: 0.22, faute: 0.1, parfait: 0.62, bien: 0.3, pts: [5, 10, 15], gain: 100, tueur: 25, serie: 3, seriemax: 5, pause: 0.85, sursis: 3, plafond: 3000, seuils: [60, 150, 260, 380, 510, 650, 800, 960, 1130, 1320] };
    const BD_PAS = 1 / 120, BD_H = 440, BD_SOL = 372, BD_G = 20, BD_D = 340, BD_FX = 180, BD_FH = 50, BD_J = 92, BD_A = 268, BD_MAIN = 10;
    // Le vol libre du volant pendant dt : pesanteur, frein de l'air, filet (un trait vertical de BD_FH de haut).
    function volVolant(b, dt) {
      const f = RBD.k * Math.hypot(b.vx, b.vy), x0 = b.x, y0 = b.y;
      b.vx -= f * b.vx * dt; b.vy += (RBD.g - f * b.vy) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (!b.filet && x0 !== b.x && (x0 - BD_FX) * (b.x - BD_FX) <= 0) {
        const y = y0 + (b.y - y0) * (BD_FX - x0) / (b.x - x0);
        if (y > BD_SOL - BD_FH) { b.filet = true; b.x = BD_FX + (x0 < BD_FX ? -4 : 4); b.y = y; b.vx *= -0.06; b.vy = Math.max(0, b.vy) * 0.3; }
        else b.yf = BD_SOL - BD_FH - y;                                                              // la marge au-dessus de la bande
      }
    }
    // Où finit un volant lancé de (x, y) à la vitesse (vx, vy) ? Rend le point de chute, la marge au filet, et si le filet l'a arrêté.
    function chuteVolant(x, y, vx, vy) {
      const c = { x, y, vx, vy, filet: false, yf: null }; let t = 0;
      while (c.y < BD_SOL && t < 4) { volVolant(c, BD_PAS); t += BD_PAS; }
      return { x: c.x, t, filet: c.filet, yf: c.yf };
    }
    // Ce que le receveur doit savoir d'un volant en vol : où il redescendra à hauteur de raquette (xn, tn) et, s'il passe assez
    // haut, à hauteur de smash (xs, ts) ; où il tombera (sol), et s'il s'arrête dans le filet.
    function prevoirVolant(b) {
      const c = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, filet: !!b.filet }, cote = b.de ? -1 : 1, r = { xn: null, tn: 0, xs: null, ts: 0, sol: 0, t: 0, filet: false };
      let t = 0;
      while (c.y < BD_SOL && t < 4) {
        const y0 = c.y; volVolant(c, BD_PAS); t += BD_PAS;
        if ((c.x - BD_FX) * cote > 0 && c.vy > 0) {
          if (r.xs === null && r.xn === null && y0 < BD_SOL - RBD.hs && c.y >= BD_SOL - RBD.hs) { r.xs = c.x; r.ts = t; }
          if (r.xn === null && c.y >= BD_SOL - RBD.hn) { r.xn = c.x; r.tn = t; }
        }
      }
      r.sol = c.x; r.t = t; r.filet = c.filet; return r;
    }
    // La vitesse de départ qui fait tomber le volant à xt, pour un angle donné (en radians au-dessus de l'horizontale).
    function doserVolant(x, y, sens, angle, xt) {
      let a = 30, b = 1500; const ca = Math.cos(angle) * sens, sa = -Math.sin(angle);
      for (let i = 0; i < 13; i++) {
        const v = (a + b) / 2, r = chuteVolant(x, y, ca * v, sa * v);
        if ((r.x - xt) * sens < 0) a = v; else b = v;
      }
      return (a + b) / 2;
    }
    // La qualité d'une frappe : 1 au cœur de la zone (le tamis de la raquette, ou plus haut pour un smash), 0 au bord, négative au-delà.
    const qualiteBadminton = (main, type, b) => 1 - Math.hypot((b.x - main) / RBD.rx, (b.y - (BD_SOL - (type === "smash" ? RBD.hs : RBD.hn))) / (type === "smash" ? RBD.rys : RBD.ry));
    const gradeBadminton = q => q >= RBD.parfait ? 2 : q >= RBD.bien ? 1 : 0;
    // Un coup : qui (0 le joueur, 1 l'automate) renvoie le volant d'où il est, avec la qualité q (de 0 à 1).
    // amorti : juste derrière le filet, au ras de la bande. degage : haut, jusqu'au fond. smash : sec et plongeant.
    // Moins la frappe est juste, plus l'amorti flotte, plus le dégagement est court, plus le smash est mou. Sous RBD.faute, c'est raté.
    function coupBadminton(s, qui, type, q) {
      const b = s.v, sens = qui ? -1 : 1, x = b.x, y = Math.min(b.y, BD_SOL - 6), dn = Math.abs(BD_FX - x), h0 = BD_SOL - y, rate = q < RBD.faute, hasard = s.h() - 0.5;
      let vx, vy;
      if (type === "smash") {
        let v = RBD.smash * (qui ? RBD.asmash : 1) * (0.72 + 0.28 * q); const marge = 5 + 16 * (1 - q);
        if (rate || h0 < BD_FH + 8) { const a = Math.atan2(h0 - BD_FH + 14, dn); vx = Math.cos(a) * v * sens; vy = Math.sin(a) * v; }       // trop bas : dans le filet
        else {
          // L'angle le plus plongeant qui passe encore la bande avec la marge voulue.
          // Frappé de trop loin, il sortirait : il part alors moins fort.
          let m = 0;
          for (let n = 0; n < 8; n++, v *= 0.88) {
            let a = -1.1, c = 0.35;
            for (let i = 0; i < 11; i++) { const u = (a + c) / 2, r = chuteVolant(x, y, Math.cos(u) * v * sens, -Math.sin(u) * v); if (r.filet || r.yf === null || r.yf < marge) a = u; else c = u; }
            m = c; const r = chuteVolant(x, y, Math.cos(m) * v * sens, -Math.sin(m) * v);
            if ((r.x - BD_FX) * sens < BD_D - BD_FX - 12) break;
          }
          vx = Math.cos(m) * v * sens; vy = -Math.sin(m) * v;
        }
      } else if (type === "degage") {
        const u = rate ? -16 : (BD_D - BD_FX) - 9 - 108 * Math.pow(1 - q, 1.4) + hasard * 8 * (1 - q), a = RBD.lob, v = doserVolant(x, y, sens, a, BD_FX + sens * u);
        vx = Math.cos(a) * v * sens; vy = -Math.sin(a) * v;
      } else {
        const u = rate ? -14 : 17 + 82 * (1 - q) * (1 - q) + hasard * 6 * (1 - q), marge = 6 + 30 * (1 - q), xt = BD_FX + sens * u;
        // L'angle le plus tendu qui passe la bande avec la marge voulue, en retombant à l'endroit visé.
        let a = Math.max(0.2, Math.atan2(BD_FH + marge - h0, dn) + 0.12), v = 0;
        for (let i = 0; i < 9; i++, a += 0.11) { v = doserVolant(x, y, sens, a, xt); if (rate) break; const r = chuteVolant(x, y, Math.cos(a) * v * sens, -Math.sin(a) * v); if (!r.filet && r.yf !== null && r.yf >= marge) break; }
        vx = Math.cos(a) * v * sens; vy = -Math.sin(a) * v;
      }
      s.v = { x, y, vx, vy, de: qui, n: ++s.nv, type, q, filet: false, yf: null, tour: 0 };
      s.echange++; s.impact = { x, y, t: s.t, qui, type, grade: gradeBadminton(q) };
    }
    // Une partie. x : le joueur, ax : l'automate (leurs pieds) ; phase : service (au joueur de servir), jeu, pause (entre deux échanges).
    // Le hasard (les choix et l'imprécision de l'automate) vient de la graine.
    function creerBadminton(graine) {
      let a = graine || 20261224;
      const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return { t: 0, acc: 0, x: BD_J, ax: BD_A, cible: BD_J, acible: BD_A, v: null, nv: 0, phase: "service", pause: 0, bloque: -9, vide: false, geste: null, ageste: null, avu: -1, aquand: 0, aplan: null, prevu: null, gage: null, echange: 0, pour: 0, contre: 0, points: 0, frappes: 0, parfaites: 0, smashs: 0, combo: 0, comboMax: 0, comboT: -9, casseT: -9, gain: null, gainPoint: null, prevuT: 0, vides: 0, services: 0, record: 0, msg: "", msgT: -9, bon: false, impact: null, h, fini: false };
    }
    const direBadminton = (s, msg, bon) => { s.msg = msg; s.msgT = s.t; s.bon = !!bon; };
    // La frappe du joueur est validée dès que l'automate la reprend ou qu'elle tombe bonne : elle rapporte alors ses points.
    // Le combo : le nombre de frappes au moins « bien » renvoyées d'affilée. Il tient d'un échange à l'autre, grossit la prime de
    // chaque frappe, et casse sur une frappe limite, un geste dans le vide ou un échange perdu.
    const casserBadminton = s => { if (s.combo >= 2) s.casseT = s.t; s.combo = 0; };
    function validerBadminton(s) {
      const g = s.gage; if (!g) return;
      s.gage = null; s.frappes++; if (g.grade === 2) s.parfaites++;
      if (g.grade) { s.combo++; s.comboT = s.t; s.comboMax = Math.max(s.comboMax, s.combo); } else casserBadminton(s);
      const pts = RBD.pts[g.grade] + (g.grade ? RBD.serie * Math.min(RBD.seriemax, s.combo - 1) : 0);
      s.points += pts; s.gain = { t: s.t, pts, grade: g.grade };
    }
    function finEchange(s, gagne, msg) {
      const b = s.v;
      if (gagne) { validerBadminton(s); s.pour++; let pts = RBD.gain; if (b && b.de === 0 && b.type === "smash" && !b.service) { s.smashs++; pts += RBD.tueur; msg = "Smash gagnant !"; } s.points += pts; s.gainPoint = { t: s.t, pts }; }
      else { s.gage = null; s.contre++; casserBadminton(s); }
      s.record = Math.max(s.record, s.echange);
      direBadminton(s, msg, gagne);
      if (b) { b.mort = true; b.vx = b.vy = 0; }
      s.phase = "pause"; s.pause = RBD.pause; s.cible = BD_J; s.acible = BD_A; s.aretour = false; s.aplan = null; s.prevu = null;
    }
    // Le joueur demande un coup : "amorti", "degage" ou "smash". Au service, l'amorti sert court, les deux autres servent long.
    // Rend vrai si le volant est parti. Un geste dans le vide coûte RBD.vide secondes de raquette, et taper encore pendant ce temps le prolonge.
    function frapperBadminton(s, type, duree) {
      if (s.fini || s.phase === "pause" || (duree !== undefined && s.t >= duree && s.phase !== "jeu")) return false;
      if (s.t < s.bloque) { if (s.vide) s.bloque = s.t + RBD.vide; return false; }                  // marteler ne sert à rien : la raquette reste perdue
      s.vide = false;
      s.geste = { t: s.t, type, ok: false };
      if (s.phase === "service") {
        s.v = { x: s.x + BD_MAIN, y: BD_SOL - 42, vx: 0, vy: 0 }; s.echange = 0; s.gage = null;
        coupBadminton(s, 0, type === "amorti" ? "amorti" : "degage", type === "amorti" ? 0.96 : 0.85);
        s.v.service = true; s.echange = 0; s.impact.grade = -1; s.services++; s.phase = "jeu"; s.geste.ok = true; s.bloque = s.t + RBD.geste; s.cible = BD_J;
        return true;
      }
      const b = s.v, q = b && b.de === 1 && !b.mort ? qualiteBadminton(s.x + BD_MAIN, type, b) : -1;
      if (q <= 0) { s.bloque = s.t + RBD.vide; s.vide = true; s.vides++; casserBadminton(s); direBadminton(s, "Dans le vide", false); return false; }
      coupBadminton(s, 0, type, q);
      s.gage = { grade: gradeBadminton(q) }; s.geste.ok = true; s.bloque = s.t + RBD.geste; s.cible = BD_J; s.prevu = null;
      if (q < RBD.faute) s.gage = null;
      return true;
    }
    const gaussBadminton = s => (s.h() + s.h() + s.h() + s.h() - 2) * 1.7;
    // L'automate : à chaque frappe du joueur, il lit la trajectoire (après un temps de réflexion), choisit son coup (un smash si le
    // volant passe assez haut et pas trop au fond, sinon amorti ou dégagement selon la place du joueur), va se placer et frappe au
    // meilleur moment, puis revient sans hâte vers le centre. Plus il a dû courir et plus l'échange dure, moins son coup est juste.
    function automateBadminton(s) {
      const b = s.v;
      if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + RBD.reflexe; s.aplan = null; }
      if (s.t < s.aquand) return;
      let p = s.aplan;
      if (!p) {
        const r = prevoirVolant(b);
        if (r.filet || r.sol < BD_FX || r.sol > BD_D + 5 || r.xn === null) { s.aplan = { type: "laisse" }; return; }
        const haut = r.xs !== null && r.xs < RBD.fond && r.xs > BD_FX + RBD.pres;
        const type = haut && s.h() < RBD.malice ? "smash" : s.h() < (s.x < 70 ? 0.7 : s.x > 115 ? 0.25 : 0.5) ? "amorti" : "degage";
        s.acible = borne((type === "smash" ? r.xs : r.xn) + BD_MAIN, BD_FX + 16, BD_D - 6); s.aretour = false;
        p = s.aplan = { type, bruit: Math.abs(gaussBadminton(s)) * RBD.erreur + RBD.fatigue * s.echange + RBD.course * Math.abs(s.acible - s.ax) / 100, qmax: 0, xn: r.xn };
      }
      if (p.type === "laisse") return;
      // Smash manqué (le volant est déjà passé sous la zone) : il se rabat sur un coup ordinaire.
      if (p.type === "smash" && b.vy > 0 && b.y > BD_SOL - RBD.hs + RBD.rys * 0.8) { p.type = s.x < 92 ? "amorti" : "degage"; p.qmax = 0; s.acible = borne(p.xn + BD_MAIN, BD_FX + 16, BD_D - 6); }
      const q = qualiteBadminton(s.ax - BD_MAIN, p.type, b);
      if (q > 0 && (q < p.qmax - 1e-9 || q > 0.93)) {
        validerBadminton(s);
        s.ageste = { t: s.t, type: p.type };
        coupBadminton(s, 1, p.type, Math.max(0, Math.max(q, p.qmax) - p.bruit));
        s.aplan = null; s.acible = BD_A; s.aretour = true;
        // Le joueur se place tout seul, là où le volant redescendra à hauteur de raquette.
        const r = s.prevu = prevoirVolant(s.v); s.prevuT = s.t;
        if (!r.filet && r.xn !== null) s.cible = borne(r.xn - BD_MAIN, BD_G + 6, BD_FX - 16);
        return;
      }
      p.qmax = Math.max(p.qmax, q);
    }
    function unPasBadminton(s, duree) {
      s.t += BD_PAS;
      const va = (s.aretour ? RBD.retour : RBD.robot) * BD_PAS, vj = RBD.pas * BD_PAS;
      s.x += borne(s.cible - s.x, -vj, vj);
      if (s.phase !== "jeu" || s.t >= s.aquand || s.aretour) s.ax += borne(s.acible - s.ax, -va, va);
      if (s.phase === "pause") { s.pause -= BD_PAS; if (s.pause <= 0) { s.phase = "service"; s.v = null; } }
      else if (s.phase === "jeu") {
        const b = s.v;
        volVolant(b, BD_PAS); b.tour += BD_PAS;
        if (b.de === 0 && !b.filet) automateBadminton(s);
        if (s.phase === "jeu" && s.v === b && b.y >= BD_SOL) {
          b.y = BD_SOL;
          const chezLui = (b.x < BD_FX) === (b.de === 0), dehors = b.x < BD_G || b.x > BD_D, faute = b.filet || chezLui || dehors;
          const joueur = b.de === 0, gagne = joueur ? !faute : faute;
          finEchange(s, gagne, faute ? (b.filet ? (joueur ? "Dans le filet" : "Filet : point pour vous !") : dehors ? (joueur ? "Dehors" : "Dehors : point pour vous !") : (joueur ? "Trop court" : "Trop court : point pour vous !")) : (joueur ? "Point !" : "Point pour l'automate"));
        }
      }
      if (s.t >= duree && (s.phase !== "jeu" || s.t >= duree + RBD.sursis)) s.fini = true;
    }
    // Pas fixe : la physique avance par tranches de 1/120 s quel que soit le rythme d'affichage.
    const pasBadminton = (s, dt, duree) => { s.acc += dt; while (s.acc >= BD_PAS && !s.fini) { s.acc -= BD_PAS; unPasBadminton(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteBadminton = s => RBD.seuils.filter(p => s.points >= p).length;
    const brutBadminton = s => Math.min(RBD.plafond, Math.round(s.points));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const COUPS = ["amorti", "degage", "smash"], NOMS = ["AMORTI", "DÉGAGÉ", "SMASH"];
    const badminton = (el, opt) => {
      const duree = opt.duree || 60, { cv, ctx, xDe, liberer } = monter(el, BD_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le badminton des bouchons. Renvoyez le volant par-dessus le filet, face à l'automate : le préparateur se place tout seul, à vous de choisir le coup et de frapper quand le volant arrive sur la raquette. Trois coups : amorti (tiers gauche de l'écran, flèche gauche ou touche 1), dégagement au fond (tiers du milieu, flèche haut, Espace ou touche 2), smash quand le volant arrive haut (tiers droit, flèche droite ou touche 3). Le premier coup de chaque échange est votre service.");
      const s = creerBadminton(opt.graine), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      let clos = false, minuterie = 0, pasJ = 0, xAvant = s.x, vuImpact = null, vuPoint = null, secousse = -9;
      let vibPoint = null, vibContre = 0, vibVides = 0;                                              // vibrations : points gagnés, échanges perdus et gestes dans le vide déjà signalés
      const appuiT = [-9, -9, -9];
      const trace = [], eclats = [];
      const jouer = i => { if (clos) return; appuiT[i] = s.t; frapperBadminton(s, COUPS[i], duree); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); jouer(borne(Math.floor(xDe(e) / (W / 3)), 0, 2)); };
      const TOUCHES = { ArrowLeft: 0, "1": 0, "&": 0, ArrowUp: 1, " ": 1, Spacebar: 1, "2": 1, "é": 1, ArrowRight: 2, "3": 2, '"': 2 };
      const enfonce = e => {
        if (!(e.key in TOUCHES) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return;
        e.preventDefault(); if (!e.repeat) jouer(TOUCHES[e.key]);
      };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce);
      const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); };
      const NUIT = "#0D0228", OMBRE = "rgba(13,2,40,.3)", PETALES = [Y, O, P, V], FIEVRE = [Y, Y, Y, O, O, P];
      // La fièvre du gymnase : de 0 (calme) à 1 (combo de six frappes et plus). Elle anime le public, les lampes et la traînée du volant.
      const fievre = () => Math.min(1, s.combo / 6);
      // Le volant : un bouchon de flacon (élastomère gris, capsule sertie) et sa jupe de quatre pétales aux couleurs du logo.
      const volant = (x, y, a, k) => {
        ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.arc(x, y, 13 * k, 0, 6.3); ctx.fill();
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
        const PET = PETALES;
        trait(ctx, 1.6);
        for (let i = 0; i < 4; i++) {
          const o = (i - 1.5) * 0.3;
          ctx.fillStyle = PET[i]; ctx.beginPath(); ctx.moveTo(-3, o * 6); ctx.quadraticCurveTo(-11, o * 26 - 3.2, -17, o * 26); ctx.quadraticCurveTo(-11, o * 26 + 3.2, -3, o * 6 + 0.01); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(-4, -4.6, 9, 9.2, [1.5, 4.5, 4.5, 1.5]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#D9DCE8"; ctx.fillRect(-4.6, -5.2, 3.4, 10.4); ctx.strokeRect(-4.6, -5.2, 3.4, 10.4);
        ctx.restore();
      };
      // La raquette : un tamis de laboratoire au bout d'un manche de spatule. (x, y) : le centre du tamis, a : l'inclinaison du manche.
      // vif : elle vient de frapper ; perdue : geste dans le vide, elle ne répond plus un instant.
      const raquette = (x, y, a, vif, perdue) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (perdue) ctx.globalAlpha = 0.45;
        trait(ctx, 3.2); ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, 27); ctx.stroke();
        ctx.strokeStyle = O; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, 27); ctx.stroke();
        ctx.fillStyle = vif ? "rgba(236,213,103,.85)" : "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 10.5, 0, 0, 6.3); ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 0.8; ctx.beginPath();
        for (let u = -8; u <= 8; u += 4) { ctx.moveTo(u, -11); ctx.lineTo(u, 11); ctx.moveTo(-9, u); ctx.lineTo(9, u); }
        ctx.stroke(); ctx.restore();
        trait(ctx, 2.2); ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 10.5, 0, 0, 6.3); ctx.stroke();
        ctx.restore();
      };
      // Le geste dure 0,3 s. elan rend son avancement de 0 à 1 (-1 au repos) ; angleGeste, l'inclinaison de la raquette, qui tourne
      // autour de la main : elle fouette vers l'avant puis revient à sa garde (0,25 rad). L'amorti est un geste retenu.
      const elan = g => g && s.t - g.t < 0.3 ? (s.t - g.t) / 0.3 : -1;
      const angleGeste = (e, type) => { if (e < 0) return 0.25; const a0 = type === "amorti" ? -0.35 : -0.95, a1 = type === "amorti" ? 0.8 : 1.45; return e < 0.45 ? a0 + (a1 - a0) * (e / 0.45) : a1 + (0.25 - a1) * ((e - 0.45) / 0.55); };
      // Le préparateur, de profil : sabots, pantalon, blouse, masque et charlotte. Il court, arme et saute pour smasher.
      function preparateur() {
        const x = s.x, e = elan(s.geste), saute = e >= 0 && s.geste.type === "smash" ? Math.sin(e * Math.PI) * 24 : 0, sol = BD_SOL - saute;
        const court = Math.abs(s.x - xAvant) > 0.2, f = court ? Math.sin(pasJ) : 0, hanche = sol - 26, epaule = sol - 47;
        ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.ellipse(x, BD_SOL + 3, 15 - saute * 0.3, 3.5, 0, 0, 6.3); ctx.fill();
        // Les jambes.
        trait(ctx, 5.4); ctx.strokeStyle = B;
        for (const k of [-1, 1]) { const px = x + k * (4 + f * 7 * k) * (court ? k : 1), py = sol - 2 - (court && k * f > 0 ? 3 : 0); ctx.beginPath(); ctx.moveTo(x, hanche); ctx.quadraticCurveTo(x + k * 3 + f * k * 3, hanche + 14, px, py); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(px - 3, py - 1, 9, 4.5, 2); ctx.fill(); }
        // La blouse.
        trait(ctx, 2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(x - 8, epaule - 2); ctx.quadraticCurveTo(x + 1, epaule - 6, x + 8, epaule - 1); ctx.lineTo(x + 9, hanche + 5); ctx.lineTo(x - 10, hanche + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, x - 5, epaule + 4, 10, 10);
        // La tête : charlotte bleue, masque, un œil qui suit le volant.
        const ty = epaule - 15, b = s.v, d = b ? Math.hypot(b.x - x, b.y - ty) || 1 : 1, ex = b ? (b.x - x) / d * 1.6 : 1.2, ey = b ? (b.y - ty) / d * 1.6 : 0;
        ctx.fillStyle = "#F3D2B3"; ctx.beginPath(); ctx.arc(x + 1, ty, 9.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x + 1, ty, 9.5, Math.PI * 0.92, Math.PI * 1.98); ctx.quadraticCurveTo(x - 2, ty - 7, x - 9, ty + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x + 2, ty + 2, 9, 7, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 5 + ex, ty - 1.5 + ey, 1.9, 0, 6.3); ctx.fill();
        // Le bras et la raquette : au repos, le tamis attend le volant au cœur de la zone de frappe.
        const smash = e >= 0 && s.geste.type === "smash", ra = angleGeste(e, e >= 0 ? s.geste.type : ""), leve = smash ? Math.sin(e * Math.PI) : 0;
        const hx = x + BD_MAIN - 6, hy = BD_SOL - RBD.hn + 23 - leve * (RBD.hs - RBD.hn), rx = hx + Math.sin(ra) * 24, ry = hy - Math.cos(ra) * 24;
        for (const [w, c] of [[6.6, N], [3.4, C]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + 2, epaule + 2); ctx.quadraticCurveTo((x + hx) / 2 - 6, (epaule + hy) / 2 + 6, hx, hy); ctx.stroke(); }
        raquette(rx, ry, ra, e >= 0 && s.geste.ok, e >= 0 && !s.geste.ok || s.t < s.bloque && s.vide);
        ctx.fillStyle = P; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(hx, hy, 3.4, 0, 6.3); ctx.fill(); ctx.stroke();
      }
      // L'automate : un chariot sur son rail, un œil de caméra, et un bras articulé qui tient le tamis.
      function automate() {
        const x = s.ax, e = elan(s.ageste), lit = s.phase === "jeu" && s.v && s.v.de === 0 && s.t < s.aquand;
        ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.ellipse(x + 4, BD_SOL + 3, 19, 3.5, 0, 0, 6.3); ctx.fill();
        // Le chariot et ses galets.
        trait(ctx, 2.2); ctx.fillStyle = V; ctx.beginPath(); ctx.roundRect(x - 10, BD_SOL - 24, 30, 19, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; for (const u of [-4, 14]) { ctx.beginPath(); ctx.arc(x + u, BD_SOL - 4, 4, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x + 12, BD_SOL - 15, 5.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = lit ? O : G; ctx.beginPath(); ctx.arc(x + 12, BD_SOL - 15, 2.6, 0, 6.3); ctx.fill();
        ctx.fillStyle = Y; ctx.fillRect(x - 6, BD_SOL - 20, 8, 3);
        // Le bras : épaule sur le chariot, coude, poignet. La main vise le cœur de la zone de frappe.
        const smash = e >= 0 && s.ageste.type === "smash", ra = -angleGeste(e, e >= 0 ? s.ageste.type : ""), leve = smash ? Math.sin(e * Math.PI) : 0;
        const hx = x - BD_MAIN + 6, hy = BD_SOL - RBD.hn + 23 - leve * (RBD.hs - RBD.hn), rx = hx + Math.sin(ra) * 24, ry = hy - Math.cos(ra) * 24, ox = x + 4, oy = BD_SOL - 24;
        // Le coude : à égale distance de l'épaule et de la main, déporté vers l'arrière.
        const dx = hx - ox, dy = hy - oy, d = Math.hypot(dx, dy) || 1, l = Math.max(d / 2 + 1, 27), hc = Math.sqrt(l * l - d * d / 4), cx = (ox + hx) / 2 - dy / d * hc * -1, cy = (oy + hy) / 2 + dx / d * hc * -1;
        for (const [w, c] of [[8, N], [4.6, "#C9CCDD"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(cx, cy); ctx.lineTo(hx, hy); ctx.stroke(); }
        trait(ctx, 1.8); ctx.fillStyle = O; for (const [u, w] of [[ox, oy], [cx, cy]]) { ctx.beginPath(); ctx.arc(u, w, 4, 0, 6.3); ctx.fill(); ctx.stroke(); }
        raquette(rx, ry, ra, e >= 0 && e < 0.5, false);
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, 6.3); ctx.fill();
      }
      // Le décor : une salle blanche. Plafond soufflant, cloisons, hublot du sas, affiche au logo de l'unité ; le terrain vert et ses lignes.
      // Le public, tiré une fois pour toutes : trois rangs de collègues, dont certains ont gardé leur charlotte.
      const foule = [], PEAUX = ["#F3D2B3", "#E0B48C", "#B98458", "#8A5A3A"], TENUES = [O, P, V, G, B, Y, C, R, "#5B4AA8", "#2F7F86"], CHEVEUX = ["#2B1B12", "#5A3A1E", "#B9772E", "#D9D2C4", "#1A1030"];
      { let gr = 20261224; const al = () => (gr = gr * 16807 % 2147483647) / 2147483647, un = l => l[Math.floor(al() * l.length)];
        for (let r = 0; r < 3; r++) { const e = 0.82 + r * 0.13, pas = 17 * e; for (let x = 4 + (r % 2) * pas / 2; x < W + 4; x += pas) foule.push({ r, x: x + (al() - 0.5) * 3, e, tenue: un(TENUES), peau: un(PEAUX), cheveux: al() < 0.4 ? B : un(CHEVEUX), ph: al() * 6.3, vif: al() }); } }
      const RANG = r => 250 + r * 22;
      const FANIONS = [];
      for (let i = 0; i < 9; i++) { for (const g of [0, 1]) { const u = (i + 0.5) / 9, x = g ? 268 + u * 92 : 92 - u * 92, y = 48 + 22 * (1 - Math.pow(2 * u - 1, 2)) * 0.9 + (g ? u : u) * 6; FANIONS.push([x, y, PETALES[(i + g) % 4], i + g * 3]); } }
      // Le décor : un gymnase un soir de match. Charpente et verrière, fanions, écussons au logo, espaliers ; la tribune et son public,
      // les panneaux du bord de terrain, puis le parquet et le tapis vert du court. Au milieu, le tableau d'affichage.
      function decor() {
        const joie = !clos && s.bon && s.t - s.msgT < 1.1 ? Math.sin((s.t - s.msgT) / 1.1 * Math.PI) : 0, fv = fievre();
        let d = ctx.createLinearGradient(0, 39, 0, 330); d.addColorStop(0, "#170646"); d.addColorStop(0.5, "#2D1A73"); d.addColorStop(1, "#40308F");
        ctx.fillStyle = d; ctx.fillRect(0, 39, W, BD_SOL - 39);
        // La verrière : de hautes baies sur la nuit d'hiver, quelques flocons.
        for (let i = 0; i < 6; i++) {
          const x = 8 + i * 58.4; d = ctx.createLinearGradient(0, 62, 0, 150); d.addColorStop(0, "#24407F"); d.addColorStop(1, "#5B79B8");
          ctx.fillStyle = d; ctx.beginPath(); ctx.roundRect(x, 62, 52, 88, [14, 14, 2, 2]); ctx.fill();
          ctx.fillStyle = "rgba(255,251,242,.7)"; for (let k = 0; k < 4; k++) { const fy = calme ? 0 : s.t * (7 + k * 2); ctx.beginPath(); ctx.arc(x + 8 + (k * 13 + i * 7) % 40, 66 + (k * 23 + i * 11 + fy) % 80, 1.1, 0, 6.3); ctx.fill(); }
          ctx.strokeStyle = "#170646"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 26, 62); ctx.lineTo(x + 26, 150); ctx.moveTo(x, 106); ctx.lineTo(x + 52, 106); ctx.stroke();
        }
        // La charpente et ses deux rampes de projecteurs.
        ctx.strokeStyle = "rgba(255,251,242,.1)"; ctx.lineWidth = 3; ctx.beginPath();
        for (let x = -20; x < W; x += 46) { ctx.moveTo(x, 58); ctx.lineTo(x + 23, 41); ctx.lineTo(x + 46, 58); }
        ctx.moveTo(0, 58); ctx.lineTo(W, 58); ctx.stroke();
        for (const x of [40, 320]) {
          d = ctx.createRadialGradient(x, 60, 2, x, 60, 170); d.addColorStop(0, "rgba(255,244,200," + (0.42 + 0.2 * fv) + ")"); d.addColorStop(0.3, "rgba(255,244,200,.12)"); d.addColorStop(1, "rgba(255,244,200,0)");
          ctx.fillStyle = d; ctx.fillRect(0, 39, W, 300);
          ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(x - 15, 50, 30, 11, 3); ctx.fill();
          ctx.fillStyle = "#FFF6D0"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - 9 + i * 9, 57.5, 2.7, 0, 6.3); ctx.fill(); }
        }
        // La guirlande de fanions, aux couleurs du logo : elle frémit quand le combo monte.
        ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 48); ctx.quadraticCurveTo(46, 82, 92, 54); ctx.moveTo(268, 54); ctx.quadraticCurveTo(314, 82, 360, 48); ctx.stroke();
        for (const [x, y, c, i] of FANIONS) { const o = calme ? 0 : Math.sin(s.t * (2 + 6 * fv) + i) * (0.6 + 2.4 * fv); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 4.5, y - 1); ctx.lineTo(x + 4.5, y - 1); ctx.lineTo(x + o, y + 10); ctx.closePath(); ctx.fill(); }
        // Deux écussons du club : le logo de l'unité dans son rond, de part et d'autre.
        for (const x of [62, 298]) {
          ctx.fillStyle = "rgba(13,2,40,.35)"; ctx.beginPath(); ctx.arc(x + 1.5, 202, 27, 0, 6.3); ctx.fill();
          ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 200, 26, 0, 6.3); ctx.fill();
          if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, x - 24, 176, 48, 48); else texte(ctx, "P", x, 201, 30, N);
          ctx.strokeStyle = Y; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, 200, 26, 0, 6.3); ctx.stroke();
        }
        // Les espaliers, contre le mur.
        for (const x of [142, 196]) {
          ctx.fillStyle = "#6E4A34"; ctx.fillRect(x, 168, 3, 70); ctx.fillRect(x + 19, 168, 3, 70);
          ctx.fillStyle = "#A98455"; for (let y = 172; y < 236; y += 8) ctx.fillRect(x + 1, y, 20, 2.6);
        }
        // La tribune : trois gradins. Le public suit l'échange, se lève sur vos points et s'agite avec le combo.
        for (let r = 0; r < 3; r++) {
          const y = RANG(r), e = 0.82 + r * 0.13;
          d = ctx.createLinearGradient(0, y - 4, 0, y + 30); d.addColorStop(0, r % 2 ? "#3A2880" : "#33217A"); d.addColorStop(1, "#1C0B4E");
          ctx.fillStyle = d; ctx.fillRect(0, y - 3 * e, W, 34);
          ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.fillRect(0, y + 9 * e, W, 1.5);
          for (const p of foule) {
            if (p.r !== r) continue;
            const ola = fv >= 0.8 ? Math.max(0, Math.sin(s.t * 5 - p.x * 0.035)) : 0, leve = Math.max(joie * (0.4 + 0.6 * p.vif), ola * 0.9);
            const dy = calme ? 0 : -leve * 7 * e + Math.sin(s.t * (1.3 + 7 * fv) + p.ph) * (0.5 + 1.6 * fv), x = p.x, h = y + dy;
            ctx.fillStyle = p.tenue; ctx.beginPath(); ctx.roundRect(x - 6.5 * e, h - 1 * e, 13 * e, 16 * e, [5 * e, 5 * e, 0, 0]); ctx.fill();
            ctx.fillStyle = "rgba(18,3,56,.28)"; ctx.fillRect(x - 6.5 * e, h + 7 * e, 13 * e, 8 * e);
            if (leve > 0.35 && !calme) { ctx.strokeStyle = p.tenue; ctx.lineWidth = 2.6 * e; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 5 * e, h + 2 * e); ctx.lineTo(x - 8 * e, h - 9 * e * leve); ctx.moveTo(x + 5 * e, h + 2 * e); ctx.lineTo(x + 8 * e, h - 9 * e * leve); ctx.stroke(); }
            ctx.fillStyle = p.peau; ctx.beginPath(); ctx.arc(x, h - 5.5 * e, 4.6 * e, 0, 6.3); ctx.fill();
            ctx.fillStyle = p.cheveux; ctx.beginPath(); ctx.arc(x, h - 6.3 * e, 4.8 * e, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
          }
        }
        // Le voile : la tribune recule dans la pénombre, pour que le volant et les joueurs se détachent.
        d = ctx.createLinearGradient(0, 150, 0, 326); d.addColorStop(0, "rgba(18,3,56,.4)"); d.addColorStop(0.55, "rgba(18,3,56,.38)"); d.addColorStop(1, "rgba(18,3,56,.62)");
        ctx.fillStyle = d; ctx.fillRect(0, 150, W, 176);
        // Les panneaux du bord de terrain : trois mots d'ordre, et le logo entre eux.
        ctx.fillStyle = NUIT; ctx.fillRect(0, 322, W, 32);
        [["PHARMACOTECHNIE", C, 3, 104], ["VOLANT SERTI", Y, 135, 90], ["LOT CONFORME", B, 253, 104]].forEach(([mot, coul, x, w]) => {
          ctx.fillStyle = coul; ctx.fillRect(x, 325, w, 26);
          d = ctx.createLinearGradient(0, 338, 0, 351); d.addColorStop(0, "rgba(38,7,109,0)"); d.addColorStop(1, "rgba(38,7,109,.3)"); ctx.fillStyle = d; ctx.fillRect(x, 338, w, 13);
          texte(ctx, mot, x + w / 2, 338.5, 8.5, N);
        });
        for (const x of [121, 239]) { ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 338, 12, 0, 6.3); ctx.fill(); if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, x - 11, 327, 22, 22); }
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(0, 322, W, 1.5);
        // Le parquet, puis le tapis vert du court, vu de trois quarts, et ses lignes.
        d = ctx.createLinearGradient(0, 354, 0, BD_H); d.addColorStop(0, "#B9803F"); d.addColorStop(1, "#DDAE6C");
        ctx.fillStyle = d; ctx.fillRect(0, 354, W, BD_H - 354);
        ctx.strokeStyle = "rgba(90,58,30,.28)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = -6; i <= 18; i++) { ctx.moveTo(180 + (i - 6) * 20, 354); ctx.lineTo(180 + (i - 6) * 46, BD_H); } ctx.stroke();
        d = ctx.createLinearGradient(0, 360, 0, BD_H); d.addColorStop(0, "#2F7F62"); d.addColorStop(0.35, G); d.addColorStop(1, "#4FB088");
        ctx.fillStyle = d; ctx.beginPath(); ctx.moveTo(BD_G - 8, 360); ctx.lineTo(BD_D + 8, 360); ctx.lineTo(BD_D + 26, BD_H); ctx.lineTo(BD_G - 26, BD_H); ctx.closePath(); ctx.fill();
        d = ctx.createLinearGradient(0, 354, 0, 368); d.addColorStop(0, "rgba(13,2,40,.4)"); d.addColorStop(1, "rgba(13,2,40,0)"); ctx.fillStyle = d; ctx.fillRect(0, 354, W, 14);
        ctx.fillStyle = "rgba(255,251,242,.85)"; ctx.fillRect(BD_G - 6, 363, BD_D - BD_G + 12, 1.6); ctx.fillRect(BD_G - 2, BD_SOL, BD_D - BD_G + 4, 3);
        for (const x of [BD_G, BD_D]) { ctx.fillStyle = C; ctx.fillRect(x - 1.5, BD_SOL - 5, 3, 8); }
        // Le filet : tendu sur un pied à perfusion, sa poche accrochée en haut.
        ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.ellipse(BD_FX, BD_SOL + 3, 16, 3, 0, 0, 6.3); ctx.fill();
        trait(ctx, 3); ctx.strokeStyle = NUIT; ctx.beginPath(); ctx.moveTo(BD_FX - 13, BD_SOL - 1); ctx.lineTo(BD_FX + 13, BD_SOL - 1); ctx.stroke();
        ctx.fillStyle = NUIT; for (const u of [-13, 13]) { ctx.beginPath(); ctx.arc(BD_FX + u, BD_SOL - 1, 2.6, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = "rgba(255,251,242,.82)"; ctx.fillRect(BD_FX - 3, BD_SOL - BD_FH, 6, BD_FH - 6);
        ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let y = BD_SOL - BD_FH + 5; y < BD_SOL - 6; y += 5) { ctx.moveTo(BD_FX - 3, y); ctx.lineTo(BD_FX + 3, y); } ctx.stroke();
        ctx.strokeStyle = "#D9DCE8"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(BD_FX, BD_SOL - 2); ctx.lineTo(BD_FX, BD_SOL - BD_FH - 26); ctx.stroke();
        ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(BD_FX - 9, BD_SOL - BD_FH - 22); ctx.quadraticCurveTo(BD_FX - 9, BD_SOL - BD_FH - 28, BD_FX, BD_SOL - BD_FH - 26); ctx.quadraticCurveTo(BD_FX + 9, BD_SOL - BD_FH - 28, BD_FX + 9, BD_SOL - BD_FH - 22); ctx.stroke();
        trait(ctx, 1.6); ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.roundRect(BD_FX + 4.5, BD_SOL - BD_FH - 22, 9, 14, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P; ctx.beginPath(); ctx.roundRect(BD_FX + 4.5, BD_SOL - BD_FH - 15, 9, 7, [0, 0, 3, 3]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = O; ctx.fillRect(BD_FX - 4.5, BD_SOL - BD_FH - 2, 9, 4); trait(ctx, 1.4); ctx.strokeRect(BD_FX - 4.5, BD_SOL - BD_FH - 2, 9, 4);   // la bande du filet
        tableau();
      }
      // Le tableau d'affichage, pendu à la charpente : les échanges gagnés de chacun en chiffres à segments, le logo au centre,
      // et la jauge du combo. Sa bordure de lampes court d'autant plus vite que le combo est haut.
      function tableau() {
        const x0 = 96, y0 = 44, l = 168, h = 62, fv = fievre(), gagne = s.t - s.msgT < 1 && s.msg;
        ctx.strokeStyle = NUIT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x0 + 26, 39); ctx.lineTo(x0 + 26, y0); ctx.moveTo(x0 + l - 26, 39); ctx.lineTo(x0 + l - 26, y0); ctx.stroke();
        ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(x0, y0, l, h, 10); ctx.fill();
        // Les lampes de la bordure.
        const n = 30, tour = calme ? 0 : Math.floor(s.t * (2 + 10 * fv));
        for (let i = 0; i < n; i++) {
          const u = i / n * 2 * (l + h - 16); let x, y;
          if (u < l - 8) { x = x0 + 4 + u; y = y0 + 4; } else if (u < l + h - 16) { x = x0 + l - 4; y = y0 + 4 + u - (l - 8); } else if (u < 2 * l + h - 24) { x = x0 + l - 4 - (u - (l + h - 16)); y = y0 + h - 4; } else { x = x0 + 4; y = y0 + h - 4 - (u - (2 * l + h - 24)); }
          const vif = s.combo >= 2 ? (i + tour) % 3 === 0 : i % 3 === 0;
          ctx.fillStyle = vif ? (s.combo >= 2 ? FIEVRE[Math.min(5, s.combo - 1)] : "rgba(236,213,103,.75)") : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 6.3); ctx.fill();
        }
        texte(ctx, "VOUS", x0 + 36, y0 + 14, 8.5, C); texte(ctx, "AUTOMATE", x0 + l - 36, y0 + 14, 8.5, C);
        const deux = (x, v, coul) => { const m = Math.min(99, v); chiffre(ctx, x - 17, y0 + 22, 14, 26, m > 9 ? Math.floor(m / 10) : -1, coul); chiffre(ctx, x + 3, y0 + 22, 14, 26, m % 10, coul); };
        deux(x0 + 36, s.pour, gagne && s.bon ? Y : O); deux(x0 + l - 36, s.contre, gagne && !s.bon ? Y : V);
        // Le logo, au centre : il bat à chaque point gagné.
        const k = !calme && gagne && s.bon ? 1 + 0.18 * Math.sin((s.t - s.msgT) * Math.PI) : 1;
        ctx.fillStyle = C; ctx.beginPath(); ctx.arc(180, y0 + 24, 14 * k, 0, 6.3); ctx.fill();
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 180 - 13 * k, y0 + 24 - 13 * k, 26 * k, 26 * k);
        // La jauge du combo : cinq lampes.
        for (let i = 0; i < 5; i++) { ctx.fillStyle = s.combo - 1 > i ? FIEVRE[i + 1] : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.roundRect(162 + i * 7.6, y0 + 46, 5.6, 7, 1.5); ctx.fill(); }
      }
      // Les trois boutons : toute la colonne au-dessus de chacun répond aussi.
      function boutons() {
        const b = s.v, vient = s.phase === "jeu" && b && b.de === 1 && !b.mort, haut = vient && s.prevu && s.prevu.xs !== null, service = s.phase === "service" && s.t < duree;
        for (let i = 0; i < 3; i++) {
          const x = 6 + i * 117, vif = s.t - appuiT[i] < 0.14, actif = service || (i < 2 ? vient : haut);
          ctx.fillStyle = "rgba(20,60,45,.35)"; ctx.beginPath(); ctx.roundRect(x, 383, 114, 52, 13); ctx.fill();
          trait(ctx, 2.4); ctx.fillStyle = vif ? Y : i === 2 ? (actif ? O : "#F6D9C6") : C; ctx.globalAlpha = actif || vif ? 1 : 0.8;
          ctx.beginPath(); ctx.roundRect(x, vif ? 382 : 380, 114, 52, 13); ctx.fill(); ctx.stroke();
          const y = (vif ? 382 : 380) + 26, coul = i === 2 && actif && !vif ? C : N;
          // Le pictogramme : la trajectoire du coup par-dessus le filet.
          ctx.strokeStyle = coul; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath();
          const px = x + 22;
          if (i === 0) { ctx.moveTo(px - 11, y + 2); ctx.quadraticCurveTo(px - 1, y - 12, px + 5, y + 7); }
          else if (i === 1) { ctx.moveTo(px - 12, y + 6); ctx.quadraticCurveTo(px + 6, y - 26, px + 12, y + 7); }
          else { ctx.moveTo(px - 12, y - 9); ctx.lineTo(px + 10, y + 7); ctx.moveTo(px + 10, y + 7); ctx.lineTo(px + 3, y + 6); ctx.moveTo(px + 10, y + 7); ctx.lineTo(px + 8, y); }
          ctx.stroke(); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(px, y + 8); ctx.lineTo(px, y - 1); ctx.stroke();
          texte(ctx, service ? (i ? "LONG" : "COURT") : NOMS[i], x + 70, y - (tactile ? 0 : 6), service ? 13 : 14, coul);
          if (service) texte(ctx, "service", x + 70, y - (tactile ? 13 : 19), 8.5, coul);
          if (!tactile) texte(ctx, ["←  ou 1", "↑  ou 2", "→  ou 3"][i], x + 70, y + 10, 9.5, coul);
          ctx.globalAlpha = 1;
        }
      }
      // Les éclats : pétales du logo qui giclent d'une frappe parfaite, confettis d'un point gagné. Aucun en mouvements réduits.
      const eclater = (x, y, n, force, haut) => { if (calme) return; for (let i = 0; i < n; i++) { const a = haut ? Math.PI * (0.15 + 0.7 * Math.random()) : Math.random() * 6.3, v = force * (0.4 + 0.6 * Math.random()); eclats.push({ x, y, vx: Math.cos(a) * v, vy: haut ? Math.abs(Math.sin(a)) * v * 0.3 : Math.sin(a) * v - 40, t: s.t, vie: 0.5 + Math.random() * 0.5, c: PETALES[i % 4], r: 3 + Math.random() * 3, a }); } if (eclats.length > 140) eclats.splice(0, eclats.length - 140); };
      function animer() {
        const im = s.impact;
        if (im && im !== vuImpact) {
          vuImpact = im;
          if (!im.qui && im.grade === 2) eclater(im.x, im.y, 6 + 2 * Math.min(6, s.combo), 130 + 12 * Math.min(6, s.combo));
          if (im.type === "smash") secousse = s.t;
          if (im.type === "smash") vib("coup"); else if (!im.qui) vib(im.grade === 2 ? "ok" : "tic");   // vibration : smash (des deux côtés), frappe parfaite, frappe ou service du joueur
        }
        if (s.gainPoint && s.gainPoint !== vuPoint) { vuPoint = s.gainPoint; for (const x of [60, 180, 300]) eclater(x, 112, 14, 190, true); }
        if (s.gainPoint && s.gainPoint !== vibPoint) { vibPoint = s.gainPoint; vib(s.gainPoint.pts > RBD.gain ? "bravo" : "ok"); }   // vibration : point gagné, smash gagnant
        if (s.contre > vibContre) { vibContre = s.contre; vib("rate"); }                              // vibration : point perdu
        if (s.vides > vibVides) { vibVides = s.vides; vib("rate"); }                                  // vibration : geste dans le vide
      }
      function dessiner() {
        animer();
        const tremble = !calme && s.t - secousse < 0.18 ? Math.sin((s.t - secousse) * 90) * 2.2 * (1 - (s.t - secousse) / 0.18) : 0;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 39, W, BD_H - 39); ctx.clip(); ctx.translate(tremble, 0);
        decor();
        const b = s.v, vient = s.phase === "jeu" && b && b.de === 1 && !b.mort, fv = fievre();
        // Les deux zones de frappe : le tamis (frappe ordinaire) et, quand le volant arrive haut, la zone de smash au-dessus.
        // Un cercle se referme sur chacune : il la rejoint à l'instant idéal de la frappe.
        if (vient && !clos) {
          const hx = s.cible + BD_MAIN, qn = qualiteBadminton(s.x + BD_MAIN, "amorti", b), qs = qualiteBadminton(s.x + BD_MAIN, "smash", b), pr = s.prevu;
          const cercle = (y, r, dt, coul, dedans) => {
            ctx.strokeStyle = coul; ctx.lineWidth = dedans ? 3.4 : 2.2; ctx.globalAlpha = dedans ? 1 : 0.75; ctx.beginPath(); ctx.arc(hx, y, r, 0, 6.3); ctx.stroke();
            if (dt > 0 && dt < 1.3) { ctx.globalAlpha = 0.25 + 0.6 * (1 - dt / 1.3); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(hx, y, r + dt * 42, 0, 6.3); ctx.stroke(); }
            ctx.globalAlpha = 1;
          };
          if (pr && pr.xs !== null) { ctx.setLineDash([5, 4]); cercle(BD_SOL - RBD.hs, 12, s.prevuT + pr.ts - s.t, O, qs > 0); ctx.setLineDash([]); texte(ctx, "SMASH", hx, BD_SOL - RBD.hs - 20, 8.5, O); }
          cercle(BD_SOL - RBD.hn, 14, pr ? s.prevuT + pr.tn - s.t : 0, C, qn > 0);
        }
        automate(); preparateur();
        // Le volant : son ombre au sol, sa traînée (des pétales quand le combo monte), puis lui, le bouchon en avant.
        if (b) {
          const k = Math.max(0.35, 1 - (BD_SOL - b.y) / 420);
          ctx.fillStyle = OMBRE; ctx.beginPath(); ctx.ellipse(b.x, BD_SOL + 3, 8 * k, 2.6 * k, 0, 0, 6.3); ctx.fill();
          if (!calme && !b.mort) for (let i = 0; i < trace.length; i++) {
            const u = (i + 1) / trace.length;
            if (s.combo >= 3 && b.de === 0) { ctx.globalAlpha = 0.25 + 0.5 * u; ctx.fillStyle = PETALES[(i + Math.floor(s.t * 12)) % 4]; ctx.beginPath(); ctx.arc(trace[i][0], trace[i][1], (2 + 3.5 * u) * (0.8 + 0.6 * fv), 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
            else { ctx.fillStyle = "rgba(255,251,242," + (0.08 + 0.2 * u) + ")"; ctx.beginPath(); ctx.arc(trace[i][0], trace[i][1], 1.6 + 2 * u, 0, 6.3); ctx.fill(); }
          }
          volant(b.x, b.mort ? BD_SOL - 4 : b.y, b.mort ? (b.de ? Math.PI * 0.9 : 0.3) : Math.atan2(b.vy, b.vx), 1);
        } else if (s.phase === "service" && !clos) volant(s.x + BD_MAIN + 13, BD_SOL - 30, -1.2, 1);
        // Les éclats.
        for (let i = eclats.length - 1; i >= 0; i--) {
          const e = eclats[i], u = (s.t - e.t) / e.vie; if (u >= 1 || u < 0) { eclats.splice(i, 1); continue; }
          const dt = s.t - e.t; ctx.save(); ctx.translate(e.x + e.vx * dt, e.y + e.vy * dt + 260 * dt * dt); ctx.globalAlpha = 1 - u * u;
          goutte(ctx, e.a + dt * 5, 0, e.r * 2.4, e.r, e.c); ctx.restore();
        }
        ctx.globalAlpha = 1;
        // L'éclat de la frappe, son appréciation et les points qu'elle rapporte une fois renvoyée.
        const im = s.impact;
        if (im && s.t - im.t < 0.5) {
          const u = (s.t - im.t) / 0.5;
          if (!calme) { ctx.globalAlpha = 1 - u; ctx.strokeStyle = im.type === "smash" ? O : im.grade === 2 ? Y : C; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(im.x, im.y, 8 + u * 22, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
          if (!im.qui && im.grade >= 0) { const m = ["Limite", "Bien", "Parfait !"][im.grade], x = borne(im.x, 40, W - 40), y = Math.max(124, im.y - 34 - (calme ? 0 : u * 10)); ctx.fillStyle = im.grade === 2 ? Y : im.grade ? C : "rgba(255,251,242,.75)"; ctx.beginPath(); ctx.roundRect(x - 36, y - 10, 72, 20, 10); ctx.fill(); texte(ctx, m, x, y + 0.5, 11.5, N); }
        }
        const gn = s.gain;
        if (gn && s.t - gn.t < 0.8 && !clos) { const u = (s.t - gn.t) / 0.8; ctx.globalAlpha = 1 - u * u; texte(ctx, "+" + gn.pts, borne(s.x + 4, 30, 150) + 1, BD_SOL - 118 - (calme ? 0 : u * 22) + 1, 17, NUIT); texte(ctx, "+" + gn.pts, borne(s.x + 4, 30, 150), BD_SOL - 118 - (calme ? 0 : u * 22), 17, gn.grade === 2 ? Y : C); ctx.globalAlpha = 1; }
        // Le combo : son compteur grossit à chaque frappe réussie d'affilée, et s'éteint quand la série casse.
        if (s.combo >= 2 && !clos) {
          const u = Math.min(1, (s.t - s.comboT) / 0.25), k = calme ? 1 : 1 + 0.45 * (1 - u) * (1 - u), coul = FIEVRE[Math.min(5, s.combo - 1)], pouls = calme ? 0 : Math.sin(s.t * (5 + 8 * fv)) * fv * 1.5;
          ctx.save(); ctx.translate(52, 136); ctx.rotate(-0.1); ctx.scale(k, k);
          if (s.combo >= 4 && !calme) for (let i = 0; i < 8; i++) goutte(ctx, i * 0.785 + s.t * 1.6, 25 + pouls, 36 + pouls + (s.combo >= 6 ? 5 : 0), 5, PETALES[i % 4]);
          ctx.fillStyle = NUIT; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.3); ctx.fill(); ctx.strokeStyle = coul; ctx.lineWidth = 3; ctx.stroke();
          texte(ctx, "COMBO", 0, -11, 8.5, C); texte(ctx, "×" + s.combo, 0, 5, 22, coul);
          ctx.restore();
        } else if (!clos && s.t - s.casseT < 0.7) { ctx.globalAlpha = 1 - (s.t - s.casseT) / 0.7; ctx.fillStyle = NUIT; ctx.beginPath(); ctx.arc(52, 136, 26, 0, 6.3); ctx.fill(); texte(ctx, "COMBO", 52, 126, 8.5, "rgba(255,251,242,.6)"); texte(ctx, "perdu", 52, 141, 12, "rgba(255,251,242,.6)"); ctx.globalAlpha = 1; }
        // L'annonce du point et ce qu'il rapporte, la consigne du service.
        if (!clos && s.t - s.msgT < 1.1 && s.msg) {
          ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const gp = s.bon && s.gainPoint ? "  +" + s.gainPoint.pts : "", l = Math.min(336, ctx.measureText(s.msg + gp).width + 34);
          ctx.fillStyle = s.bon ? Y : "rgba(216,64,43,.95)"; ctx.beginPath(); ctx.roundRect(180 - l / 2, 222, l, 32, 16); ctx.fill();
          if (s.bon) { ctx.strokeStyle = N; ctx.lineWidth = 2.5; ctx.stroke(); }
          texte(ctx, s.msg + gp, 180, 238.5, 15, s.bon ? N : C);
        } else if (!clos && s.phase === "service" && s.t < duree) {
          ctx.fillStyle = "rgba(13,2,40,.9)"; ctx.beginPath(); ctx.roundRect(30, 216, 300, s.services ? 32 : 50, 16); ctx.fill();
          texte(ctx, "À vous de servir : choisissez un coup", 180, 232.5, 13.5, Y);
          if (!s.services) texte(ctx, "Ensuite, frappez quand le cercle se referme sur le tamis", 180, 252, 10.2, C);
        }
        ctx.restore();
        bandeau(ctx, s.points + (s.points > 1 ? " points" : " point") + (s.combo >= 2 ? " · combo ×" + s.combo : ""), duree - s.t, duree);
        boutons();
        if (clos) { ctx.fillStyle = "rgba(13,2,40,.94)"; ctx.beginPath(); ctx.roundRect(60, 196, 240, 46, 23); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2.5; ctx.stroke(); texte(ctx, "Fin du match !", 180, 220, 19, Y); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          xAvant = s.x;
          pasBadminton(s, dt, duree);
          pasJ += Math.abs(s.x - xAvant) * 0.22;
          const b = s.v; if (b && !b.mort && s.phase === "jeu") { trace.push([b.x, b.y]); while (trace.length > (s.combo >= 3 ? 9 : 5)) trace.shift(); } else trace.length = 0;
          if (s.fini) {
            clos = true;
            const n = noteBadminton(s), brut = brutBadminton(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un), joues = s.pour + s.contre;
            const bilan = joues ? pl(s.pour, "échange gagné", "échanges gagnés") + " sur " + joues + ", " + pl(s.frappes, "frappe renvoyée", "frappes renvoyées") + (s.parfaites ? " dont " + pl(s.parfaites, "parfaite", "parfaites") : "") + (s.smashs ? ", " + pl(s.smashs, "smash gagnant", "smashs gagnants") : "") + (s.comboMax >= 2 ? ", meilleur combo ×" + s.comboMax : "") + "." : "Le volant n'a pas quitté la paillasse : pas de service, pas de point.";
            // Les quatre chiffres du tableau final commun : points, échanges gagnés sur échanges joués, meilleur combo, smashs gagnants.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [s.pour + "/" + joues, s.pour > 1 ? "échanges gagnés" : "échange gagné"], ["×" + s.comboMax, "meilleur combo"], [s.smashs, s.smashs > 1 ? "smashs gagnants" : "smash gagnant"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1100);
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.badminton = badminton;
    Object.assign(api._coeur, { REGL_BADMINTON: RBD, BD: { PAS: BD_PAS, SOL: BD_SOL, G: BD_G, D: BD_D, FX: BD_FX, FH: BD_FH, MAIN: BD_MAIN }, creerBadminton, pasBadminton, frapperBadminton, noteBadminton, brutBadminton, qualiteBadminton, prevoirVolant, chuteVolant, volVolant });
  }
  /* ----- Fin [badminton] ----- */

  /* ----- Repère [halterophilie] : l'haltérophilie ----- */
  // Le total du préparatoire. Vue de face, sur un plateau de bois : les trois mouvements d'une épreuve de force, toujours dans le même
  // ordre et chacun avec sa barre : un développé strict (1 répétition, la barre poussée des épaules jusqu'au bout des bras, sans l'aide
  // des jambes), un squat (2 répétitions, barre sur le dos, flexion sous la parallèle) et un soulevé de terre (3 répétitions, du sol
  // jusqu'au verrouillage des hanches). Pour chaque barre : la prise (on dose son élan), le geste (une répétition se verrouille en
  // relâchant au bon moment) et le scellé (la barre tenue immobile jusqu'aux trois voyants). Chaque barre validée appelle, au prochain
  // passage du même mouvement, une barre plus lourde ; le total additionne le record de chacun.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-halterophilie.js) : ils fixent la difficulté.
    // Mécanique de la barre, en unités réelles (m, kg, s), jouée un peu ralentie (ralenti : part du temps réel par seconde de jeu) :
    //  g : pesanteur ; marge : force de l'athlète, en multiple du poids de la barre pleine du mouvement ; vmax : vitesse au-delà de
    //  laquelle il ne pousse plus (loi force-vitesse) ; tol : écart au verrouillage encore accepté (m) ; tient0, tient1, tientMin : temps
    //  pendant lequel il tient la barre verrouillée (ou au fond du squat) avant de céder, plus court quand elle est lourde ;
    //  lent, repit : à partir de la deuxième répétition d'un mouvement qui en compte plusieurs, la barre va moins vite et se tient plus
    //  longtemps au bout (demande du pharmacien, 9 décembre : les enchaînements de plus de deux gestes étaient trop durs à manier) ;
    //  focus, approche : à l'approche du trait doré (dernière part « approche » de la course) et tant que la barre est tenue au bout, le
    //  temps du geste passe au ralenti « focus » (demande du pharmacien, 9 décembre) : le moment de relâcher se lit et se vise mieux ;
    //  descente : vitesse de la flexion du squat ; pose : vitesse à laquelle la barre du soulevé de terre est reposée ;
    //  rebond : part de la force qui dépend de la relance du squat (relâché au plus près de la parallèle).
    // L'élan : jauge en va-et-vient (periode0 à periode1 selon la charge), cible : la graduation à viser, large : écart qui annule l'élan,
    //  elan : part de la force qui dépend de l'élan ; usure : ce que la fatigue retire à la force, effort, effortRep, repos : fatigue prise
    //  par essai, par répétition, rendue par seconde. Le geste : fen : écart (s de jeu) au trait doré qui annule la qualité d'une répétition.
    // L'équilibre (x de -1 à 1, perdu au-delà) : w0, w1 : instabilité, qui croît avec la charge ; main : autorité du joueur ; frein : amortissement ;
    //  (depuis le 9 décembre, la bulle part assez loin et assez vite pour qu'aucune barre ne se valide sans que le joueur corrige) ;
    //  houle0, houle1, houleF : perturbation (base, selon la charge, selon la fatigue) ; coup0, coup1 : écart au verrouillage final (base,
    //  selon la qualité du geste) ; xok, vok : barre « immobile » ; lasse : ce que l'instabilité gagne par seconde au-delà de 3 s sous la barre.
    // Le concours : ajouts : multiples du pas du mouvement ajoutés selon le nombre de voyants blancs ; blancs : seuils des trois voyants (élan,
    //  geste, équilibre) ; prime : part de la charge ajoutée pour un style sans défaut ; parfait : prime des trois voyants, qui grandit à
    //  chaque mouvement parfait d'affilée, jusqu'à suitemax fois ; serie : part de la charge ajoutée par barre validée d'affilée (à partir de
    //  la deuxième, jusqu'à seriemax) ; sursis : temps laissé à l'essai en cours quand le chrono de la manche tombe.
    //  combo, combomax : le combo d'or (demande du pharmacien, 9 décembre, pour écarter les scores) : part de la charge ajoutée par barre
    //  d'affilée validée avec au moins comboVoyants voyant blanc, à partir de la deuxième, jusqu'à combomax crans.
    // Les manches (demande du pharmacien, 9 décembre) : une par mouvement, un tiers de la durée chacune. Chacune s'ouvre sur une fiche, chrono
    //  en pause : il part au premier appui du joueur (pas avant ficheMin, pour ne pas la passer par mégarde ; d'office après ficheMax).
    //  barres : une manche est une série de quatre barres du même mouvement (trois d'abord, quatre à sa demande) (même demande : ne pas changer de geste à chaque barre) ;
    //  elle s'arrête plus tôt si son chrono tombe.
    const RHA = { g: 9.81, ralenti: 0.8, marge: 1.42, vmax: 1.7, tol: 0.03, tient0: 0.95, tient1: 1.25, tientMin: 0.22, lent: 0.75, repit: 1.4, focus: 0.55, approche: 0.16, descente: 1.25, pose: 1.7, rebond: 0.08,
      periode0: 1.5, periode1: 1.0, cible: 0.75, large: 0.42, elan: 0.14, usure: 0.08, effort: 0.09, effortRep: 0.012, repos: 0.012, fen: 0.28,
      w0: 0.8, w1: 2.2, main: 3.3, frein: 1.3, lasse: 0.1, houle0: 0.25, houle1: 1, houleF: 0.35, coup0: 0.24, coup1: 0.4, xok: 0.3, vok: 0.9, eqRef: 0.8,
      barres: 4, ficheMin: 0.7, ficheMax: 15, entree: 1.0, bon: 1.3, rate: 1.25, ajouts: [1, 2, 3, 5], blancs: [0.8, 0.75, 0.7], prime: 0.5, parfait: 10, suitemax: 5, serie: 0.06, seriemax: 5, combo: 0.15, combomax: 8, comboVoyants: 1, sursis: 9, plafond: 4500,
      seuils: [40, 130, 280, 480, 720, 1000, 1300, 1650, 2100, 2800] };
    // Les trois mouvements du total, toujours dans cet ordre, chacun avec sa barre et son record.
    //  reps : répétitions à enchaîner pour valider la barre ; bas, haut : course de la barre (m) ; par : la parallèle du squat (la flexion
    //  doit passer dessous), fond : sa butée basse ; depart, plein, pas, allege : première barre, barre pleine, plus petit ajout, kg retirés
    //  après deux essais manqués ; creux, uc : profondeur et position du « point dur » dans la course ; stab : instabilité du verrouillage
    //  final (1 : barre au-dessus de la tête) ; tenue : durée du maintien final.
    const HA_MV = [
      { id: "developpe", nom: "Développé strict", court: "DÉVELOPPÉ", reps: 1, bas: 1.4, haut: 1.95, depart: 30, plein: 90, pas: 5, allege: 5, creux: 0.22, uc: 0.45, stab: 1, tenue: 1 },
      { id: "squat", nom: "Squat", court: "SQUAT", reps: 2, bas: 0.8, fond: 0.8, par: 0.95, haut: 1.42, depart: 60, plein: 210, pas: 10, allege: 10, creux: 0.2, uc: 0.2, stab: 0.9, tenue: 0.7 },
      { id: "terre", nom: "Soulevé de terre", court: "SOULEVÉ", reps: 3, bas: 0.225, haut: 0.78, depart: 80, plein: 230, pas: 10, allege: 10, creux: 0.18, uc: 0.4, stab: 0.8, tenue: 0.7 }];
    const HA_PAS = 1 / 240;
    // Le seul hasard : le sens du déséquilibre à chaque verrouillage final et la houle qui suit, tirés d'une graine (reproductible dans l'étalon).
    // En jeu, la graine change à chaque partie : on ne peut pas apprendre par cœur de quel côté la barre va pencher.
    const creerHalterophilie = graine => {
      let a = graine || 20261208;
      const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return { t: 0, acc: 0, h, phase: "fiche", tp: 0, tm: 0, pause: 0, faites: 0, proche: false, mv: 0, charges: HA_MV.map(m => m.depart), manques: [0, 0, 0], records: [0, 0, 0], charge: HA_MV[0].depart, essai: 1, fat: 0, jauge: 0, elan: 0,
        y: HA_MV[0].bas, v: 0, tient: false, temps: "", ts: 0, rep: 0, qs: [], relance: 1, tdore: null, tfond: 0, dernierQ: 0, repT: -9,
        passage: 0, sous: 0, x: 0, vx: 0, cmd: 0, sens: 1, ph: [0, 0, 0], tenu: 0, ecart: 0, ecartT: 0, equilibre: 0, voyants: null, gain: 0, ajout: 0, motif: "", msgT: -9,
        chocs: 0, serie: 0, suite: 0, chaine: 0, serieMax: 0, suiteMax: 0, chaineMax: 0, primeSerie: 0, primeParfait: 0, primeCombo: 0, points: 0, valides: 0, tentes: 0, parfaits: 0, journal: [], fini: false };
    };
    const mouvementHalt = s => HA_MV[s.mv];
    const relatifHalt = s => s.charge / HA_MV[s.mv].plein;                    // la charge, en part de la barre pleine du mouvement
    const totalHalt = s => s.records[0] + s.records[1] + s.records[2];
    // La part de la force disponible le long de la course (u de 0 à 1) : un creux au « point dur » du mouvement.
    const profilHalt = (m, u) => 1 - m.creux * Math.exp(-Math.pow((u - m.uc) / 0.2, 2));
    const forceHalt = (s, relance) => HA_MV[s.mv].plein * RHA.g * RHA.marge * (1 - RHA.elan + RHA.elan * s.elan) * (1 - RHA.usure * s.fat) * (1 - RHA.rebond + RHA.rebond * relance);
    // Combien de temps l'athlète tient la barre verrouillée, ou au fond de sa flexion, avant de céder.
    const suiteHalt = s => HA_MV[s.mv].reps > 1 && s.rep >= 1;               // une répétition de plus dans un enchaînement : geste ralenti, tenue allongée
    const tenirHalt = s => Math.max(RHA.tientMin, RHA.tient0 * (RHA.tient1 - relatifHalt(s))) * (suiteHalt(s) ? RHA.repit : 1);
    const allureHalt = s => RHA.ralenti * (suiteHalt(s) ? RHA.lent : 1);       // temps réel par seconde de jeu
    // Le ralenti près de la cible : vrai quand la barre du mouvement m, à la hauteur y, approche du trait doré pendant le temps « temps »
    // du geste (montée du développé ou du soulevé de terre, flexion du squat), ou y est tenue.
    const procheHalt = (m, y, temps) => temps === "verrou" || temps === "fond" ? true
      : temps === "montee" ? m.id !== "squat" && y >= m.haut - RHA.approche * (m.haut - m.bas)
      : temps === "flexion" ? y <= m.par + RHA.approche * (m.haut - m.fond) : false;
    // Le temps (s de jeu) que mettra la flexion du squat pour passer sous la parallèle, ralenti compris.
    const flechirHalt = s => { const m = HA_MV[s.mv], v = RHA.descente * allureHalt(s), seuil = m.par + RHA.approche * (m.haut - m.fond); return Math.max(0, s.y - Math.max(seuil, m.par)) / v + Math.max(0, Math.min(s.y, seuil) - m.par) / (v * RHA.focus); };
    // La jauge d'élan : un va-et-vient en dents de scie, plus vif quand la barre est lourde.
    const periodeHalt = r => RHA.periode0 + (RHA.periode1 - RHA.periode0) * Math.min(1, Math.max(0, (r - 0.3) / 0.7));
    const jaugeHalt = (r, tp) => { const u = tp / periodeHalt(r) % 1; return u < 0.5 ? u * 2 : 2 - u * 2; };
    const elanHalt = j => Math.max(0, 1 - Math.abs(j - RHA.cible) / RHA.large);
    // Un pas de montée (dt en temps réel) : poussée de l'athlète, pesanteur ; la barre s'arrête au verrouillage.
    const monterHalt = (b, m, charge, F, dt) => {
      const pousse = F * profilHalt(m, (b.y - m.bas) / (m.haut - m.bas)) * Math.max(0, 1 - b.v / RHA.vmax);
      b.v += (pousse / charge - RHA.g) * dt; b.y += b.v * dt;
      if (b.y >= m.haut) { b.y = m.haut; b.v = 0; return true; }
      return false;
    };
    // Ce que donnerait la montée en cours si elle est menée au bout : le temps (s de jeu) jusqu'au verrouillage, ou null si la barre cale.
    // Sert aux joueurs simulés et à l'affichage ; depuis la prise, il dit ce que vaudrait le premier effort avec cet élan.
    const prevoirHalt = (s, elan, depuis) => {
      const m = HA_MV[s.mv], c = Object.assign({}, s, { elan: elan === undefined ? s.elan : elan }), b = { y: depuis === undefined ? s.y : depuis, v: depuis === undefined ? s.v : 0 }, F = forceHalt(c, s.phase === "geste" ? s.relance : 1);
      for (let i = 1; i < 4800; i++) { if (monterHalt(b, m, s.charge, F, HA_PAS * allureHalt(s) * (procheHalt(m, b.y, "montee") ? RHA.focus : 1))) return i * HA_PAS; if (i > 120 && b.v < 0.02) return null; }
      return null;
    };
    const ajoutHalt = (m, n) => m.pas * RHA.ajouts[n];
    const mancheHalt = duree => duree / HA_MV.length;                         // la durée d'une manche
    // Fin de la manche : la fiche du mouvement suivant, chrono en pause ; après la troisième, le concours est fini.
    const finManche = s => {
      if (s.mv >= HA_MV.length - 1) { s.fini = true; return; }
      s.mv++; s.charge = s.charges[s.mv]; const n = HA_MV[s.mv];
      s.phase = "fiche"; s.tp = 0; s.tm = 0; s.faites = 0; s.temps = ""; s.tient = false; s.y = n.id === "squat" ? n.haut : n.bas; s.v = 0; s.x = 0; s.cmd = 0; s.voyants = null;
    };
    const manquer = (s, motif) => {
      const m = HA_MV[s.mv];
      s.phase = "rate"; s.tp = 0; s.temps = ""; s.tient = false; s.motif = motif; s.msgT = s.t; s.cmd = 0; s.voyants = null; s.gain = 0; s.serie = 0; s.suite = 0; s.chaine = 0;
      s.journal.push({ mv: m.id, charge: s.charge, bon: false, motif });
      if (++s.manques[s.mv] >= 2) { s.ajout = -Math.min(m.allege, s.charge - m.depart); s.manques[s.mv] = 0; } else s.ajout = 0;
    };
    const qualite = ecart => Math.max(0, 1 - Math.abs(ecart) / RHA.fen);
    // Une répétition est acquise (q : sa qualité). La dernière ouvre le verrouillage final : la barre doit rester immobile.
    const repetition = (s, q) => {
      const m = HA_MV[s.mv];
      s.qs.push(q); s.dernierQ = q; s.repT = s.t; s.rep++; s.fat = Math.min(1, s.fat + RHA.effortRep);
      if (s.rep < m.reps) return false;
      s.passage = s.qs.reduce((a, b) => a + b, 0) / s.qs.length;
      s.phase = "maintien"; s.tp = 0; s.temps = ""; s.tient = false; s.v = 0; s.y = m.haut;
      s.sens = s.h() < 0.5 ? -1 : 1; s.ph = [s.h() * 6.283, s.h() * 6.283, s.h() * 6.283];
      const k = RHA.coup0 + RHA.coup1 * (1 - s.passage);
      s.x = s.sens * k; s.vx = s.sens * k * instabiliteHalt(s) * 0.6; s.cmd = 0; s.tenu = 0; s.ecart = 0; s.ecartT = 0; s.sous = 0;
      return true;
    };
    // Le joueur appuie : il lance le geste depuis la prise, ou la répétition suivante (flexion du squat, reprise du soulevé de terre).
    function appuiHalt(s, duree) {
      if (s.fini) return false;
      const m = HA_MV[s.mv];
      if (s.phase === "fiche") { if (s.tp < RHA.ficheMin) return false; s.phase = "entree"; s.tp = 0; return true; }   // le chrono de la manche part
      if (s.phase === "prise") {
        if (s.tm >= mancheHalt(duree)) return false;
        s.elan = elanHalt(s.jauge); s.phase = "geste"; s.tp = 0; s.ts = 0; s.tient = true; s.rep = 0; s.qs = []; s.relance = 1; s.tdore = null; s.v = 0; s.tentes++;
        s.temps = m.id === "squat" ? "flexion" : "montee";
        s.fat = Math.min(1, s.fat + RHA.effort * (0.5 + relatifHalt(s)));
        return true;
      }
      if (s.phase !== "geste" || s.tient) return false;
      if (s.temps === "debout") { s.temps = "flexion"; s.ts = 0; s.tdore = null; s.tient = true; return true; }
      // Soulevé de terre : la reprise, sans rythme à tenir. Au sol, elle part tout de suite ; pendant que la barre redescend, elle attend le contact.
      if (s.temps === "sol") { s.relance = 1; s.temps = "montee"; s.ts = 0; s.tdore = null; s.v = 0; s.tient = true; return true; }
      if (s.temps === "pose") { s.tient = true; return true; }
      return false;
    }
    // Le joueur relâche : il verrouille la répétition (développé, soulevé de terre) ou relance sa flexion (squat).
    function relacheHalt(s) {
      if (s.fini || s.phase !== "geste" || !s.tient) return false;
      const m = HA_MV[s.mv]; s.tient = false;
      if (s.temps === "pose") return true;                                   // reprise annulée avant le contact
      if (m.id === "squat") {
        if (s.temps !== "flexion" && s.temps !== "fond") { s.tient = true; return false; }
        if (s.y > m.par + 0.005) { manquer(s, "haut"); return true; }         // pas sous la parallèle : la répétition ne compte pas
        const q = qualite(s.ts - s.tdore); s.qs.push(q); s.dernierQ = q; s.repT = s.t; s.relance = q; s.temps = "montee"; s.ts = 0; s.v = 0;
        return true;
      }
      if (s.temps === "verrou") { repetition(s, qualite(s.ts)) || (s.temps = "pose", s.ts = 0); return true; }
      if (s.temps === "montee") {
        if (s.y < m.haut - RHA.tol) { manquer(s, "tot"); return true; }
        repetition(s, qualite(s.v > 0.05 ? (m.haut - s.y) / s.v / allureHalt(s) : 0)) || (s.temps = "pose", s.ts = 0);
        return true;
      }
      s.tient = true; return false;
    }
    const houleHalt = s => (Math.sin(1.7 * s.t + s.ph[0]) + Math.sin(2.9 * s.t + s.ph[1]) + Math.sin(4.3 * s.t + s.ph[2])) / 3 * (RHA.houle0 + RHA.houle1 * relatifHalt(s) + RHA.houleF * s.fat);
    const instabiliteHalt = s => (RHA.w0 + RHA.w1 * relatifHalt(s)) * HA_MV[s.mv].stab;
    function unPasHalt(s, duree) {
      const dt = HA_PAS, m = HA_MV[s.mv], dm = mancheHalt(duree);
      s.proche = s.phase === "geste" && procheHalt(m, s.y, s.temps);
      const dr = dt * allureHalt(s) * (s.proche ? RHA.focus : 1);
      if (s.phase === "fiche") { s.tp += dt; s.pause += dt; if (s.tp >= RHA.ficheMax) { s.phase = "entree"; s.tp = 0; } return; }   // chrono en pause
      s.t += dt; s.tm += dt; s.tp += dt; s.ts += s.proche ? dt * RHA.focus : dt;
      if (s.tm >= dm + RHA.sursis) { finManche(s); return; }
      s.fat = Math.max(0, s.fat - RHA.repos * dt);
      const ph = s.phase;
      if (ph === "entree") {
        if (s.tm >= dm) { finManche(s); return; }
        if (s.tp >= RHA.entree) { s.phase = "prise"; s.tp = 0; s.jauge = 0; s.y = m.id === "squat" ? m.haut : m.bas; s.v = 0; s.x = s.vx = 0; }
      } else if (ph === "prise") {
        if (s.tm >= dm) { finManche(s); return; }                             // pas de nouvel essai après le chrono de la manche ; un essai lancé va au bout
        s.jauge = jaugeHalt(relatifHalt(s), s.tp);
      } else if (ph === "geste") {
        const tp = s.temps;
        if (tp === "montee") {
          if (monterHalt(s, m, s.charge, forceHalt(s, s.relance), dr)) {
            // Au sommet : le squat est acquis d'office ; le développé et le soulevé de terre attendent que le joueur verrouille.
            if (m.id === "squat") { if (s.rep + 1 >= m.reps) { s.qs.pop(); repetition(s, s.dernierQ); } else { s.rep++; s.fat = Math.min(1, s.fat + RHA.effortRep); s.temps = "debout"; s.ts = 0; } }
            else { s.temps = "verrou"; s.ts = 0; }
          } else if (s.ts > 0.5 && s.v < 0.02) manquer(s, "lourd");
        } else if (tp === "verrou" || tp === "fond") { if (s.ts > tenirHalt(s)) manquer(s, "tard"); }
        else if (tp === "flexion") {
          s.y -= RHA.descente * dr;
          if (s.tdore === null && s.y <= m.par) s.tdore = s.ts;
          if (s.y <= m.fond) { s.y = m.fond; s.temps = "fond"; s.tfond = s.ts; s.ts = 0; s.tdore -= s.tfond; }
        } else if (tp === "pose") {
          s.y -= RHA.pose * RHA.ralenti * dt;
          if (s.y <= m.bas) {
            s.y = m.bas; s.chocs++;
            if (s.tient) { s.relance = 1; s.temps = "montee"; s.ts = 0; s.tdore = null; s.v = 0; } else { s.temps = "sol"; s.ts = 0; }
          }
        }
      } else if (ph === "maintien") {
        s.sous += dt; const w = instabiliteHalt(s) * (1 + RHA.lasse * Math.max(0, s.sous - 3));
        s.vx += (w * w * s.x + RHA.main * Math.max(-1, Math.min(1, s.cmd)) - RHA.frein * s.vx + houleHalt(s)) * dt; s.x += s.vx * dt;
        s.ecart += Math.abs(s.x) * dt; s.ecartT += dt;
        if (Math.abs(s.x) >= 1) { manquer(s, "perdu"); return; }
        s.tenu = Math.abs(s.x) < RHA.xok && Math.abs(s.vx) < RHA.vok ? s.tenu + dt : 0;
        if (s.tenu >= m.tenue) {
          s.equilibre = Math.max(0, 1 - s.ecart / s.ecartT / RHA.eqRef);
          const v = [s.elan >= RHA.blancs[0], s.passage >= RHA.blancs[1], s.equilibre >= RHA.blancs[2]], n = v.filter(Boolean).length;
          const style = 0.3 * s.elan + 0.4 * s.passage + 0.3 * s.equilibre;
          // Les combos : la série (barres validées d'affilée) et la suite parfaite (trois voyants blancs d'affilée).
          s.serie++; s.suite = n === 3 ? s.suite + 1 : 0; s.serieMax = Math.max(s.serieMax, s.serie); s.suiteMax = Math.max(s.suiteMax, s.suite);
          s.primeSerie = Math.round(s.charge * RHA.serie * Math.min(s.serie - 1, RHA.seriemax)); s.primeParfait = n === 3 ? RHA.parfait * Math.min(s.suite, RHA.suitemax) : 0;
          // Le combo d'or : les barres d'affilée validées avec au moins un voyant blanc. Il récompense la qualité tenue dans la durée.
          s.chaine = n >= RHA.comboVoyants ? s.chaine + 1 : 0; s.chaineMax = Math.max(s.chaineMax, s.chaine);
          s.primeCombo = Math.round(s.charge * RHA.combo * Math.min(Math.max(0, s.chaine - 1), RHA.combomax));
          s.voyants = v; s.gain = Math.round(s.charge * (1 + RHA.prime * style)) + s.primeSerie + s.primeParfait + s.primeCombo;
          s.points += s.gain; s.valides++; if (n === 3) s.parfaits++; s.records[s.mv] = Math.max(s.records[s.mv], s.charge);
          s.journal.push({ mv: m.id, charge: s.charge, bon: true, gain: s.gain, voyants: n });
          s.ajout = Math.min(ajoutHalt(m, n), m.plein - s.charge); s.manques[s.mv] = 0;
          s.phase = "bon"; s.tp = 0; s.msgT = s.t; s.cmd = 0;
        }
      } else if (ph === "bon" || ph === "rate") {
        // La barre retrouve son appui (affichage) : reposée sur le support après une barre validée (le soulevé de terre, lâché au sol) ;
        // après un essai manqué, elle retombe sur le support, sur les barres de sécurité du squat, ou au sol.
        const appui = m.id === "terre" ? m.bas : ph === "rate" && m.id === "squat" ? m.fond - 0.06 : m.id === "squat" ? m.haut : m.bas;
        if (ph === "bon" && m.id !== "terre") { if (s.tp > 0.45) s.y = Math.max(appui, s.y - 1.4 * dt); }
        else if (!(ph === "bon" && s.tp < 0.45)) { s.v -= RHA.g * 0.9 * dt; s.y += s.v * dt; if (s.y < appui) { s.y = appui; if (s.v < -1.2) { s.v = -s.v * 0.28; s.chocs++; } else s.v = 0; } }
        s.x *= 1 - Math.min(1, 6 * dt); s.vx = 0;
        if (s.tp >= (ph === "bon" ? RHA.bon : RHA.rate)) {
          s.charges[s.mv] += s.ajout; s.essai++; s.charge = s.charges[s.mv];
          if (++s.faites >= RHA.barres || s.tm >= dm) { finManche(s); return; }
          s.phase = "entree"; s.tp = 0; s.y = m.id === "squat" ? m.haut : m.bas; s.v = 0; s.x = 0;
        }
      }
    }
    // Pas fixe : la simulation avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasHalterophilie = (s, dt, duree) => { s.acc += dt; while (s.acc >= HA_PAS && !s.fini) { s.acc -= HA_PAS; unPasHalt(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteHalterophilie = s => RHA.seuils.filter(p => s.points >= p).length;
    const brutHalterophilie = s => Math.min(RHA.plafond, Math.round(s.points));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const HA_H = 500;
    const halterophilie = (el, opt) => {
      const duree = opt.duree || 120, { cv, ctx, xDe, liberer } = monter(el, HA_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le total du préparatoire. Trois mouvements de force s'enchaînent, chacun avec sa barre : un développé strict (1 répétition), un squat (2 répétitions) et un soulevé de terre (3 répétitions). Pour chaque barre : appuyez et tenez (doigt, clic ou Espace) quand la jauge d'élan est dans la zone verte ; la barre bouge tant que vous tenez ; relâchez au trait doré pour verrouiller la répétition (au squat, relâchez une fois descendu sous le trait doré, puis appuyez de nouveau pour la répétition suivante ; au soulevé de terre, rappuyez quand la barre touche le sol). Après la dernière répétition, gardez la barre immobile en glissant le doigt ou la souris vers la gauche ou la droite, ou avec les flèches, jusqu'aux trois voyants.");
      const s = creerHalterophilie(opt.graine || 1 + Math.floor(Math.random() * 2e9)), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const SOL = 430, PX = 132, CX = 180, DZ = 0.61, NUIT = "#0D0228", PEAU = "#F3D2B3", ACIER = "#C9CCDD";
      const ye = m => SOL - m * PX, lerp = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
      let clos = false, minuterie = 0, tv = 0, vuPhase = "", vuRep = -9, shVu = 1.44, vAvant = 0, fl = 0, flv = 0, vuChocs = 0, pied = 30, saut = 0, secousse = -9, eclair = -9, fievre = 0, zoom = 0, vuProche = false;
      const confs = [], gouttes = [];                                                                // confettis, gouttes de sueur
      let doigt = null, gauche = false, droite = false, clavier = false, cmdK = 0, xVu = null, xRef = null;
      const pous = [];                                                                               // la magnésie qui vole
      const confettis = n => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: 40 - Math.random() * 50, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const nuage = (x, y, n) => { if (calme) return; for (let i = 0; i < n && pous.length < 60; i++) pous.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 50, vy: -12 - Math.random() * 30, t: 0, r: 2 + Math.random() * 3 }); };
      /* Les commandes : appuyer et tenir pour bouger la barre, relâcher pour verrouiller, puis gauche ou droite pour l'équilibre. */
      const equilibre = () => s.phase === "maintien";
      // L'équilibre se commande en glissant : la poussée suit l'écart entre le doigt et l'endroit où il s'est posé (pour la souris,
      // l'endroit où elle se trouvait au verrouillage final). 70 px de course donnent la poussée entière.
      const viser = e => { xVu = xDe(e); if (equilibre()) { if (xRef === null) xRef = xVu; clavier = false; s.cmd = borne((xVu - xRef) / 70, -1, 1); } };
      const tirer = () => { if (clos) return; const prise = s.phase === "prise"; if (s.phase === "fiche") { if (appuiHalt(s, duree)) vib("ok"); return; } if (appuiHalt(s, duree)) { vib("tic"); if (prise) { const y = ye(s.y) + 4; nuage(CX - 46, y, 4); nuage(CX + 46, y, 4); } } };
      const passer = () => { if (!clos && relacheHalt(s)) vib("tic"); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {} tirer(); if (e.pointerType !== "mouse") xRef = null; viser(e); };
      const glisse = e => { if (e.pointerType === "mouse" || doigt === e.pointerId) viser(e); };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; passer(); if (e.pointerType !== "mouse" && equilibre() && !clavier) s.cmd = 0; };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIRE = { " ": 1, Spacebar: 1, Enter: 1, ArrowUp: 1 };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIRE) { e.preventDefault(); if (!e.repeat) tirer(); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); gauche = true; clavier = true; }
        else if (e.key === "ArrowRight") { e.preventDefault(); droite = true; clavier = true; }
      };
      const relacheT = e => { if (e.key in TIRE) passer(); else if (e.key === "ArrowLeft") gauche = false; else if (e.key === "ArrowRight") droite = false; };
      const perdu = () => { gauche = droite = false; passer(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      // Les disques d'un côté de la barre (barre de 20 kg) : [rayon, épaisseur, couleur], du plus lourd au plus léger, comme sur un vrai plateau.
      const DISQUES = [[25, 30, 7.5, R], [20, 30, 6.5, B], [15, 30, 5.5, Y], [10, 30, 4.5, G], [5, 15, 4.5, C], [2.5, 12, 3.5, P], [1.25, 9.5, 3, V]];
      const chargement = c => { const l = []; let k = (c - 20) / 2; for (const d of DISQUES) while (k >= d[0] - 0.01) { l.push(d); k -= d[0]; } return l; };
      // Le coude : l'articulation entre deux segments de même longueur l. Des deux positions possibles, celle qui pointe vers
      // l'extérieur (cote : 1 vers la droite de l'écran) et vers le bas : coudes sous la barre au développé et au squat.
      const pli = (ax, ay, bx, by, l, cote) => {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, a = Math.min(d, 2 * l - 0.01) / 2, h = Math.sqrt(Math.max(0, l * l - a * a)), ux = dx / d, uy = dy / d;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * cote + p[1] * 0.8 >= q[0] * cote + q[1] * 0.8 ? p : q;
      };
      const membre = (pts, large, coul) => { for (const [w, c] of [[large + 4.4, N], [large, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); } };
      // La barre : un fût d'acier qui plie sous la charge (fleche, en px aux extrémités), les disques vus par la tranche, les colliers.
      function barre(x, y, a, fleche) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        for (const [w, c, o] of [[6.4, N, 0], [3.2, ACIER, 0], [0.9, "rgba(255,255,255,.9)", -0.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-145, fleche + o); ctx.quadraticCurveTo(0, -fleche + o, 145, fleche + o); ctx.stroke(); }
        const l = chargement(s.charge);
        for (const k of [-1, 1]) {
          ctx.save(); ctx.translate(k * 86, fleche * 0.3); ctx.rotate(k * fleche / 90);
          trait(ctx, 1.8); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.roundRect(k > 0 ? -5 : 0, -5, 5, 10, 1.5); ctx.fill(); ctx.stroke();        // la butée du manchon
          let u = 0;
          for (const d of l) {
            const x0 = k > 0 ? u : -u - d[2];
            ctx.fillStyle = d[3]; ctx.beginPath(); ctx.roundRect(x0, -d[1], d[2], d[1] * 2, 2.4); ctx.fill(); volume(x0, -d[1], d[2], d[1] * 2, 2.4);   // un cylindre vu par la tranche
            trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(x0, -d[1], d[2], d[1] * 2, 2.4); ctx.stroke();
            u += d[2] + 0.6;
          }
          ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(k > 0 ? u : -u - 6, -6.5, 6, 13, 2); ctx.fill(); ctx.stroke();                  // le collier de serrage
          ctx.restore();
        }
        ctx.restore();
      }
      // L'athlète, de face : charlotte (on ne se refait pas), maillot au logo de l'unité, ceinture de force, genouillères.
      // sx, sy : milieu des épaules ; hx, hy : milieu des hanches ; mains : [[x, y], [x, y]] (gauche, droite) ; mine : calme, effort, joie, dépit.
      function athlete(sx, sy, hx, hy, mains, mine) {
        ctx.fillStyle = "rgba(13,2,40,.2)"; ctx.beginPath(); ctx.ellipse(CX, SOL + 4, 52, 6, 0, 0, 6.3); ctx.fill();
        for (const k of [-1, 1]) {                                                                   // les jambes : cuisse, genou tourné vers l'extérieur, mollet
          // Vu de face, un genou qui plie avance vers nous : la cuisse raccourcit à l'écran, le genou s'écarte un peu et reste à hauteur de tibia.
          const ax = hx + k * 13, px = CX + k * pied, flex = borne(1 - (SOL - 5 - hy) / 118, 0, 1), g = [px + k * (1 + 25 * flex), SOL - 5 - lerp(61, 50, flex)], sp = SOL - saut;
          membre([g, [px, sp - 5]], 9.5, PEAU);
          membre([[ax, hy], g], 9.5 + 3 * flex, PEAU);
          membre([[ax, hy], [lerp(ax, g[0], 0.6), lerp(hy, g[1], 0.6)]], 11.5 + 3 * flex, N);        // le cuissard
          trait(ctx, 1.8); ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(g[0] - 6.5, g[1] - 5.5, 13, 11, 4.5); ctx.fill(); ctx.stroke();   // la genouillère
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(px - 9 + k * 3, sp - 9, 18, 9.5, [4, 4, 2, 2]); ctx.fill(); ctx.stroke();   // la chaussure, talon de bois
          ctx.fillStyle = N; ctx.fillRect(px - 9 + k * 3, sp - 2.2, 18, 2.2);
        }
        // Le buste : maillot, ceinture.
        trait(ctx, 2.4); ctx.fillStyle = V;
        ctx.beginPath(); ctx.moveTo(sx - 25, sy); ctx.quadraticCurveTo(sx, sy - 5, sx + 25, sy); ctx.lineTo(hx + 19, hy + 5); ctx.lineTo(hx - 19, hy + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        const haut = hy - sy;
        if (haut > 34 && logo.complete && logo.naturalWidth) ctx.drawImage(logo, sx - 9, sy + haut * 0.2, 18, 18);
        ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(lerp(sx, hx, 0.82) - 20.5, lerp(sy, hy, 0.82) - 4.5, 41, 10, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.fillRect(lerp(sx, hx, 0.82) - 3.5, lerp(sy, hy, 0.82) - 2.5, 7, 6);
        // La tête.
        const tx = sx, ty = sy - 21;
        ctx.fillStyle = PEAU; ctx.beginPath(); ctx.roundRect(tx - 5, ty + 8, 10, 12, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 13.5, 0, 6.3); ctx.fill(); ctx.stroke();
        if (mine === "effort") { ctx.fillStyle = "rgba(236,119,57," + (0.3 + 0.45 * s.fat) + ")";   // les joues rougissent avec la fatigue
          for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + k * 7.5, ty + 3.5, 3.6, 0, 6.3); ctx.fill(); } }
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(tx, ty, 13.5, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(tx, ty - 9, tx - 13.3, ty - 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; trait(ctx, 1.8);
        if (mine === "effort") { for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx + k * 2.6, ty - 1.2); ctx.lineTo(tx + k * 7.6, ty - 3); ctx.stroke(); } ctx.beginPath(); ctx.roundRect(tx - 4, ty + 4.6, 8, 4.4, 1.6); ctx.fill(); }
        else {
          for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + k * 5, ty - 1, 1.7, 0, 6.3); ctx.fill(); }
          ctx.beginPath();
          if (mine === "joie") ctx.arc(tx, ty + 3.6, 5, 0.15 * Math.PI, 0.85 * Math.PI); else if (mine === "depit") ctx.arc(tx, ty + 9.4, 4, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(tx - 3, ty + 6); ctx.lineTo(tx + 3, ty + 6); }
          ctx.stroke();
        }
        // Les bras : épaule, coude tourné vers l'extérieur, main.
        for (const k of [-1, 1]) { const ax = sx + k * 24, m = mains[k < 0 ? 0 : 1]; membre([[ax, sy + 3], pli(ax, sy + 3, m[0], m[1], 42, k), m], 7, PEAU); }
      }
      const main = m => { trait(ctx, 2); ctx.fillStyle = "#FBF3E4"; ctx.beginPath(); ctx.arc(m[0], m[1], 5.6, 0, 6.3); ctx.fill(); ctx.stroke(); };   // la main, blanche de magnésie
      // Le gymnase est vu en perspective : tout file vers le point de fuite (FX, FY), à hauteur de poitrine de l'athlète.
      // Les rangs du public : [hauteur des têtes, échelle], du fond (petit, serré, dans la pénombre) vers le plateau.
      const FX = CX, FY = 275, RANGS = [[274, 0.8], [293, 0.86], [314, 0.92], [337, 0.98], [362, 1.04]];
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      // Le public, tiré une fois pour toutes : cinq rangs de collègues dans les gradins, dont certains ont gardé leur charlotte.
      const PUBLIC = (() => {
        const h = suite(77), l = [];
        const T = ["#5B4A9C", "#7A63C9", "#3E9B76", "#C96A3A", "#B98FB0", "#6FA3C4", "#C9B657", "#8C8A9E", "#D8402B", "#E9E3F5"], PE = ["#F3D2B3", "#E2B48F", "#C8946B", "#8E5F42", "#F6DFC8"], CH = ["#2A1A55", "#3B2412", "#5A3A1E", "#1A1030", "#8A6A3A", "#B9B4C9"];
        for (let r = 0; r < 5; r++) for (let i = -2; i < 18; i++) {
          const k = RANGS[r][1], q = { x: FX + (-6 + i * 24.6 + (r % 2 ? 12 : 0) + (h() - 0.5) * 6 - FX) * k, y: RANGS[r][0] + (h() - 0.5) * 4 * k, k, c: T[Math.floor(h() * T.length)], p: PE[Math.floor(h() * PE.length)], ch: h() < 0.3, cv: CH[Math.floor(h() * CH.length)], ph: h() * 6.3, r };
          if (q.x > -11 && q.x < W + 11) l.push(q);
        }
        return l;
      })();
      // Les vitres de la verrière, en retrait dans l'épaisseur du mur : plus la fenêtre est loin du centre, plus on voit son embrasure.
      const VITRES = [0, 1, 2, 3, 4, 5].map(i => 11.5 + i * 58.6 + (FX - (32.5 + i * 58.6)) * 0.03), VY = 139;
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const halo = (g, x, y, r0, r1, ...p) => { const d = g.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 3; c.height = h * 3; const g = c.getContext("2d"); g.scale(3, 3); return [c, g]; };
      // Le volume : un reflet d'un côté, une ombre de l'autre, posés sur une forme déjà peinte (de haut en bas, ou de gauche à droite pour un tube debout).
      const volume = (x, y, l, h, r, debout) => {
        ctx.fillStyle = debout ? degrade(ctx, x, 0, x + l, 0, 0, "rgba(255,255,255,.08)", 0.28, "rgba(255,255,255,.5)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.36)") : degrade(ctx, 0, y, 0, y + h, 0, "rgba(255,255,255,.08)", 0.28, "rgba(255,255,255,.5)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.36)");
        ctx.beginPath(); ctx.roundRect(x, y, l, h, r || 0); ctx.fill();
      };
      // Chaque spectateur est peint une fois, en volume, sur une planche (une case de 30 x 46 chacun) : il ne reste qu'à le poser à chaque image.
      const peindrePublic = () => {
        const [c, g] = calque(300, 46 * Math.ceil(PUBLIC.length / 10));
        PUBLIC.forEach((q, i) => {
          const k = q.k, x = (i % 10) * 30 + 15, y = Math.floor(i / 10) * 46 + 11;                   // le centre de la tête
          g.save(); g.beginPath(); g.rect(x - 15, y - 11, 30, 46); g.clip();
          const corps = () => { g.beginPath(); g.moveTo(x - 10 * k, y + 36 * k); g.lineTo(x - 10 * k, y + 14 * k); g.quadraticCurveTo(x - 10 * k, y + 6.6 * k, x - 3 * k, y + 6 * k); g.lineTo(x + 3 * k, y + 6 * k); g.quadraticCurveTo(x + 10 * k, y + 6.6 * k, x + 10 * k, y + 14 * k); g.lineTo(x + 10 * k, y + 36 * k); g.closePath(); };
          g.fillStyle = q.c; corps(); g.fill();
          g.fillStyle = degrade(g, 0, y + 6 * k, 0, y + 34 * k, 0, "rgba(255,255,255,.2)", 0.2, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.6)"); corps(); g.fill();
          g.fillStyle = degrade(g, x - 10 * k, 0, x + 10 * k, 0, 0, "rgba(13,2,40,.3)", 0.3, "rgba(13,2,40,0)", 0.7, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); corps(); g.fill();
          g.fillStyle = "rgba(13,2,40,.35)"; g.beginPath(); g.ellipse(x, y + 7.4 * k, 5.4 * k, 2.6 * k, 0, 0, 6.3); g.fill();          // l'ombre du menton
          g.fillStyle = q.p; g.beginPath(); g.arc(x, y, 7.2 * k, 0, 6.3); g.fill();
          g.fillStyle = halo(g, x - 2.2 * k, y - 2.4 * k, 0.6 * k, 8.6 * k, 0, "rgba(255,255,255,.34)", 0.45, "rgba(255,255,255,0)", 1, "rgba(70,20,60,.45)"); g.fill();
          g.fillStyle = q.ch ? B : q.cv; g.beginPath(); g.arc(x, y - 0.6 * k, 7.5 * k, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
          g.strokeStyle = q.ch ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.2)"; g.lineWidth = 1.1 * k; g.lineCap = "round"; g.beginPath(); g.arc(x, y - 0.6 * k, 5.6 * k, Math.PI * 1.2, Math.PI * 1.48); g.stroke();
          if (q.r) { g.fillStyle = "rgba(20,5,50,.78)"; for (const u of [-1, 1]) { g.beginPath(); g.arc(x + u * 2.7 * k, y + 1.3 * k, 0.8 * k, 0, 6.3); g.fill(); } }
          g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(20,7,66," + (0.46 - q.r * 0.09) + ")"; g.fillRect(x - 15, y - 11, 30, 46);   // les rangs du fond dans la pénombre
          g.restore();
        });
        return c;
      };
      // Le fond fixe, peint une fois pour toutes sur un calque : charpente, murs, verrière sur la neige, gradins, balustrade, parquet et plateau.
      const BAND = [[4, 112, C, "", O], [124, 112, Y, "", N], [244, 112, B, "", N]];
      const peindreFond = () => {
        const [c, g] = calque(W, HA_H), h = suite(2026), d = (...p) => degrade(g, ...p);
        const quad = (coul, ...p) => { g.fillStyle = coul; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
        const ligne = (coul, w, ...p) => { g.strokeStyle = coul; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
        // Le plafond : les pannes filent vers le point de fuite, les fermes traversent la salle de plus en plus près de nous.
        g.fillStyle = d(0, 39, 0, 124, 0, "#07011C", 1, "#1B0B50"); g.fillRect(0, 0, W, 124);
        const KP = (FY - 39) / (FY - 124), fx = (x, k) => FX + (x - FX) * k;
        for (let x = 0; x <= W; x += 60) { quad("#2A1B6C", x - 2, 124, x + 2, 124, fx(x + 2, KP), 39, fx(x - 2, KP), 39); ligne("rgba(170,150,255,.3)", 0.7, x - 2, 124, fx(x - 2, KP), 39); }
        for (const k of [1.14, 1.3, 1.5]) { const y = FY - (FY - 124) * k; g.fillStyle = d(0, y - 2 * k, 0, y + 2 * k, 0, "#150847", 0.7, "#34257E", 1, "#5A48B0"); g.fillRect(0, y - 2 * k, W, 4 * k); for (let x = -30; x < W + 30; x += 15 * k) ligne("rgba(7,1,28,.5)", 0.6 * k, x, y - 2 * k, x + 7.5 * k, y + 2 * k, x + 15 * k, y - 2 * k); }
        // Le mur du fond : plus clair vers le bas, plus sombre dans les angles, une corniche qui porte son ombre.
        g.fillStyle = d(0, 124, 0, 258, 0, "#1A0A50", 0.55, "#2C1A7C", 1, "#35228E"); g.fillRect(0, 124, W, 136);
        g.fillStyle = d(0, 0, W, 0, 0, "rgba(7,1,28,.55)", 0.22, "rgba(7,1,28,0)", 0.78, "rgba(7,1,28,0)", 1, "rgba(7,1,28,.55)"); g.fillRect(0, 39, W, 221);
        g.fillStyle = d(0, 121, 0, 128, 0, "#7A69D2", 0.4, "#4C3BA8", 1, "#2A1A72"); g.fillRect(0, 121, W, 7);
        g.fillStyle = d(0, 128, 0, 140, 0, "rgba(7,1,28,.6)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 128, W, 12);
        // La verrière : six hautes fenêtres en retrait dans l'épaisseur du mur. Derrière la vitre, la nuit, la lune, les sapins sous la neige.
        const SAPINS = []; for (let x = -4; x < W + 6; x += 7 + h() * 9) SAPINS.push([x, 234 + h() * 5, 7 + h() * 13]);
        for (let i = 0; i < 6; i++) {
          const x = 7 + i * 58.6, vx = VITRES[i], aGauche = vx - x > 4.5;
          g.save(); g.beginPath(); g.roundRect(x, 132, 51, 110, [14, 14, 0, 0]); g.clip();
          g.fillStyle = d(x, 0, x + 51, 0, 0, aGauche ? "#5545B4" : "#241466", 1, aGauche ? "#241466" : "#5545B4"); g.fillRect(x, 132, 51, 110);      // l'embrasure, éclairée par la salle
          g.fillStyle = d(0, 132, 0, 152, 0, "rgba(7,1,28,.75)", 1, "rgba(7,1,28,0)"); g.fillRect(x, 132, 51, 20);
          g.save(); g.beginPath(); g.roundRect(vx, VY, 42, 106, [11, 11, 0, 0]); g.clip();
          g.fillStyle = d(0, VY, 0, 244, 0, "#16245C", 0.55, "#34549C", 1, "#86A4DA"); g.fillRect(vx, VY, 42, 106);
          g.fillStyle = "rgba(255,255,255,.75)"; for (let n = 0; n < 5; n++) g.fillRect(vx + 3 + h() * 36, VY + 6 + h() * 46, 0.7, 0.7);                    // quelques étoiles
          if (i === 4) { g.fillStyle = halo(g, vx + 29, VY + 24, 3, 24, 0, "rgba(255,250,220,.5)", 1, "rgba(255,250,220,0)"); g.fillRect(vx, VY, 42, 60); g.fillStyle = "#F6F1D8"; g.beginPath(); g.arc(vx + 29, VY + 24, 6, 0, 6.3); g.fill(); g.fillStyle = "rgba(160,160,190,.45)"; g.beginPath(); g.arc(vx + 27, VY + 22.5, 1.5, 0, 6.3); g.arc(vx + 31.5, VY + 26.5, 1, 0, 6.3); g.fill(); }
          g.fillStyle = "#93A9D8"; g.beginPath(); g.ellipse(FX + 30, 270, 330, 38, 0, 0, 6.3); g.fill();                                              // la colline sous la neige
          for (const [sx, sy, sh] of SAPINS) { quad("#1C2F62", sx - sh * 0.3, sy, sx + sh * 0.3, sy, sx, sy - sh); quad("rgba(233,238,248,.55)", sx - sh * 0.12, sy - sh * 0.62, sx + sh * 0.12, sy - sh * 0.62, sx, sy - sh); }
          g.fillStyle = "#E9EEF8"; g.beginPath(); g.ellipse(vx + 21, 245, 28, 5 + i % 2 * 2, 0, 0, 6.3); g.fill();                                     // la neige sur l'appui
          quad("rgba(255,255,255,.075)", vx + 24, VY, vx + 35, VY, vx + 5, VY + 106, vx - 6, VY + 106); quad("rgba(255,255,255,.05)", vx + 39, VY, vx + 43, VY, vx + 13, VY + 106, vx + 9, VY + 106);   // les reflets de la salle sur la vitre
          g.fillStyle = d(vx, 0, vx + 42, 0, 0, aGauche ? "rgba(7,1,28,.5)" : "rgba(7,1,28,0)", 0.18, "rgba(7,1,28,0)", 0.82, "rgba(7,1,28,0)", 1, aGauche ? "rgba(7,1,28,0)" : "rgba(7,1,28,.5)"); g.fillRect(vx, VY, 42, 106);   // l'ombre de l'embrasure
          g.restore();
          ligne("#120538", 2.6, vx + 21, VY, vx + 21, 242); ligne("#120538", 2.6, vx, 191, vx + 42, 191); ligne("rgba(140,122,230,.75)", 0.7, vx + 20, VY + 1, vx + 20, 242); ligne("rgba(140,122,230,.75)", 0.7, vx, 190, vx + 42, 190);
          g.strokeStyle = "#120538"; g.lineWidth = 2.2; g.beginPath(); g.roundRect(vx, VY, 42, 106, [11, 11, 0, 0]); g.stroke();
          g.restore();
          g.strokeStyle = "#6453C0"; g.lineWidth = 1.3; g.beginPath(); g.roundRect(x, 132, 51, 110, [14, 14, 0, 0]); g.stroke();
        }
        // L'appui qui court sous la verrière : sa tranche éclairée, son dessous dans l'ombre.
        g.fillStyle = "#130645"; g.fillRect(0, 250, W, 136);
        g.fillStyle = d(0, 242, 0, 250, 0, "#8676DC", 0.22, "#5445B0", 1, "#33238A"); g.fillRect(0, 242, W, 8);
        // Les gradins : une marche par rang, le nez de marche accroche la lumière.
        RANGS.forEach(([y, k], r) => { const y0 = y + 13 * k, y1 = r < 4 ? RANGS[r + 1][0] + 13 * RANGS[r + 1][1] : 386; g.fillStyle = d(0, y0, 0, y1, 0, "#2E1D78", 0.25, "#1C0C56", 1, "#0E033A"); g.fillRect(0, y0, W, y1 - y0); ligne("rgba(170,150,255,.3)", 0.8, 0, y0, W, y0); });
        g.fillStyle = d(0, 250, 0, 266, 0, "rgba(7,1,28,.8)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 250, W, 16);
        // Le tableau lumineux est suspendu à la charpente : ses câbles, et son ombre sur le mur.
        ligne("#8C8A9E", 0.9, 100, 39, 100, 66); ligne("#8C8A9E", 0.9, 260, 39, 260, 66);
        g.save(); g.shadowColor = "rgba(3,0,16,.8)"; g.shadowBlur = 30; g.shadowOffsetY = 18; g.fillStyle = "#0D0228"; g.beginPath(); g.roundRect(76, 68, 208, 44, 9); g.fill(); g.restore();
        // Les rampes de projecteurs, pendues à la ferme : boîtier, lentilles, halo.
        for (const k of [-1, 1]) {
          const x = CX + k * 142;
          ligne("#55516F", 1.4, x - 15, 60, x - 15, 73); ligne("#55516F", 1.4, x + 15, 60, x + 15, 73);
          g.fillStyle = d(0, 72, 0, 86, 0, "#4A4468", 0.3, "#1D1638", 1, "#05010F"); g.beginPath(); g.roundRect(x - 24, 72, 48, 14, 5); g.fill(); ligne("rgba(255,255,255,.28)", 0.7, x - 20, 72.8, x + 20, 72.8);
          for (const u of [-13, 0, 13]) { g.fillStyle = halo(g, x + u, 79, 2, 11, 0, "rgba(255,240,190,.6)", 1, "rgba(255,240,190,0)"); g.beginPath(); g.arc(x + u, 79, 11, 0, 6.3); g.fill(); g.fillStyle = halo(g, x + u - 0.8, 78.2, 0.3, 4.2, 0, "#FFFFFF", 0.55, "#FFF1B8", 1, "#D9A93A"); g.beginPath(); g.arc(x + u, 79, 3.8, 0, 6.3); g.fill(); }
        }
        // La guirlande de fanions : chaque fanion a son pli.
        g.strokeStyle = "rgba(255,251,242,.6)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 44); g.quadraticCurveTo(90, 60, 180, 47); g.quadraticCurveTo(270, 60, 360, 44); g.stroke();
        const F = [Y, O, P, V, B, G];
        for (let i = 0; i < 14; i++) { const x = 13 + i * 25.7, y = 45.5 + Math.sin((x % 180) / 180 * Math.PI) * 7; quad(F[i % 6], x - 6.5, y, x + 6.5, y, x, y + 13); quad("rgba(13,2,40,.22)", x + 1, y, x + 6.5, y, x, y + 13); quad("rgba(255,255,255,.22)", x - 6.5, y, x - 3.5, y, x, y + 13); }
        // La balustrade : la lisse ronde, le panneau, les banderoles et leur reflet.
        g.fillStyle = d(0, 386, 0, 416, 0, "#0A0122", 1, "#1D0E52"); g.fillRect(0, 386, W, 30);
        g.fillStyle = d(0, 381, 0, 388, 0, "#9C8CEC", 0.35, "#5445B0", 1, "#1B0B50"); g.fillRect(0, 381, W, 7);
        for (const [x, l, fond] of BAND) {
          g.fillStyle = fond; g.beginPath(); g.roundRect(x, 390, l, 21, 3); g.fill();
          g.fillStyle = d(0, 390, 0, 411, 0, "rgba(255,255,255,.42)", 0.4, "rgba(255,255,255,0)", 0.7, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); g.fill();
          g.fillStyle = "rgba(13,2,40,.45)"; for (const [u, v] of [[3, 3], [l - 3, 3], [3, 18], [l - 3, 18]]) { g.beginPath(); g.arc(x + u, 390 + v, 0.9, 0, 6.3); g.fill(); }           // les œillets
        }
        // Le parquet du gymnase : les lames filent vers le point de fuite, la balustrade y porte son ombre.
        g.fillStyle = d(0, 416, 0, HA_H, 0, "#8F82C4", 0.3, "#C6BDE2", 1, "#DAD3EC"); g.fillRect(0, 416, W, HA_H - 416);
        for (let x = -300; x <= 660; x += 24) ligne("rgba(38,7,109,.16)", 0.6, fx(x, (416 - FY) / (HA_H - FY)), 416, x, HA_H);
        g.fillStyle = d(0, 416, 0, 424, 0, "rgba(7,1,28,.6)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 416, W, 8);
        // Le plateau, en volume : caoutchouc granuleux là où retombent les disques, bois verni au centre, une tranche épaisse.
        const Y0 = SOL - 9, Y1 = SOL + 13, prof = (x, y) => fx(x, (y - FY) / (Y1 - FY));               // x sur le bord avant -> x à la profondeur y
        g.save(); g.shadowColor = "rgba(3,0,16,.75)"; g.shadowBlur = 24; g.shadowOffsetY = 12; quad("#3A2B78", 26, Y0, 334, Y0, 356, Y1 + 8, 4, Y1 + 8); g.restore();
        g.save(); g.beginPath(); g.moveTo(26, Y0); g.lineTo(334, Y0); g.lineTo(356, Y1); g.lineTo(4, Y1); g.closePath(); g.clip();
        g.fillStyle = d(0, Y0, 0, Y1, 0, "#33246E", 1, "#5B4DA6"); g.fillRect(0, Y0, W, 22);
        for (let n = 0; n < 420; n++) { const y = Y0 + h() * 22; g.fillStyle = h() < 0.5 ? "rgba(255,255,255,.16)" : "rgba(7,1,28,.3)"; g.fillRect(4 + h() * 352, y, 0.5 + (y - Y0) / 40, 0.45); }
        for (const x of [49, 311]) ligne("rgba(7,1,28,.5)", 0.7, prof(x, Y0), Y0, x, Y1);
        ligne("rgba(7,1,28,.45)", 0.6, 0, Y0 + 9, W, Y0 + 9);
        g.restore();
        g.save(); g.beginPath(); g.moveTo(104, Y0); g.lineTo(256, Y0); g.lineTo(266, Y1); g.lineTo(94, Y1); g.closePath(); g.clip();
        g.fillStyle = d(0, Y0, 0, Y1, 0, "#C79C62", 1, "#F3D7A6"); g.fillRect(90, Y0, 180, 22);
        for (let n = 0; n < 8; n++) { const x0 = 94 + 21.5 * n, x1 = x0 + 21.5; if (n % 2) quad("rgba(150,92,36,.13)", prof(x0, Y0), Y0, prof(x1, Y0), Y0, x1, Y1, x0, Y1); ligne("rgba(110,64,20,.5)", 0.6, prof(x0, Y0), Y0, x0, Y1); const y = Y0 + 3 + h() * 16; ligne("rgba(110,64,20,.5)", 0.6, prof(x0, y), y, prof(x1, y), y); }
        for (let n = 0; n < 90; n++) { const x = 94 + h() * 172, y = Y0 + h() * 18, l = 2 + h() * 5; ligne("rgba(110,64,20,.24)", 0.35, prof(x, y), y, prof(x, y + l), y + l); }
        g.save(); g.translate(CX, Y1 - 6); g.scale(1, 0.11); g.fillStyle = halo(g, 0, 0, 4, 84, 0, "rgba(255,255,255,.5)", 1, "rgba(255,255,255,0)"); g.beginPath(); g.arc(0, 0, 84, 0, 6.3); g.fill(); g.restore();   // le vernis
        for (const x of [CX - 30, CX + 30]) { g.save(); g.translate(x, SOL + 2); g.scale(1, 0.3); g.fillStyle = halo(g, 0, 0, 1, 13, 0, "rgba(255,255,255,.5)", 1, "rgba(255,255,255,0)"); g.beginPath(); g.arc(0, 0, 13, 0, 6.3); g.fill(); g.restore(); }   // la magnésie, là où se posent les pieds
        g.restore();
        g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.1; g.lineJoin = "round"; g.beginPath(); g.moveTo(104, Y0); g.lineTo(94, Y1); g.moveTo(256, Y0); g.lineTo(266, Y1); g.stroke();
        g.fillStyle = d(0, Y1, 0, Y1 + 8, 0, "#3D2E90", 1, "#100438"); g.fillRect(4, Y1, 352, 8);
        g.fillStyle = d(0, Y1, 0, Y1 + 8, 0, "#C0915A", 1, "#6E4A26"); g.fillRect(94, Y1, 172, 8);
        for (const x of [49, 94, 266, 311]) ligne("rgba(7,1,28,.55)", 0.7, x, Y1, x, Y1 + 8);
        ligne("rgba(255,255,255,.5)", 0.8, 5, Y1 + 0.9, 355, Y1 + 0.9);
        trait(g, 2); g.beginPath(); g.moveTo(26, Y0); g.lineTo(334, Y0); g.lineTo(356, Y1); g.lineTo(356, Y1 + 8); g.lineTo(4, Y1 + 8); g.lineTo(4, Y1); g.closePath(); g.stroke();
        return c;
      };
      let fond = null, planche = null;
      // Le décor : un gymnase un soir de décembre. Sur le fond peint, ce qui bouge : la neige, le public, les faisceaux, les ombres, le matériel.
      function decor() {
        if (!fond) { fond = peindreFond(); planche = peindrePublic(); }
        ctx.drawImage(fond, 0, 0, W, HA_H);
        // La neige qui tombe derrière les vitres.
        for (let i = 0; i < 6; i++) {
          const x = VITRES[i];
          ctx.save(); ctx.beginPath(); ctx.roundRect(x, VY, 42, 242 - VY, [11, 11, 0, 0]); ctx.clip(); ctx.fillStyle = "rgba(255,255,255,.8)";
          for (let n = 0; n < 5; n++) { const u = (i * 5 + n) * 0.618 % 1, v = ((i * 3 + n * 7) * 0.377 + (calme ? 0 : tv * (0.05 + 0.03 * (n % 3)))) % 1; ctx.beginPath(); ctx.arc(x + 3 + u * 36 + (calme ? 0 : Math.sin(tv * 0.8 + n + i) * 3), VY + v * 106, 1 + n % 2 * 0.6, 0, 6.3); ctx.fill(); }
          ctx.restore();
        }
        // Le public. Après une barre validée, tout le monde se lève.
        const fete = s.phase === "bon" && !calme ? Math.min(1, s.tp * 4) : 0, houle = calme ? 0 : fievre;
        PUBLIC.forEach((q, i) => {
          // La fièvre de la série : le public ondule de plus en plus, et se lève tout à fait pour une barre validée.
          const k = q.k, y = q.y - (fete ? Math.abs(Math.sin(tv * 9 + q.ph)) * 5 * fete : houle ? Math.max(0, Math.sin(tv * 5 + q.ph + q.x * 0.03)) * 3 * houle : 0) * k, vu = Math.min(46, 381.5 - (y - 11));
          if (fete) { ctx.strokeStyle = q.c; ctx.lineWidth = 3.6 * k; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(q.x - 8 * k, y + 10 * k); ctx.lineTo(q.x - 12 * k, y - 6 * k); ctx.moveTo(q.x + 8 * k, y + 10 * k); ctx.lineTo(q.x + 12 * k, y - 6 * k); ctx.stroke(); }
          ctx.drawImage(planche, (i % 10) * 90, Math.floor(i / 10) * 138, 90, vu * 3, q.x - 15, y - 11, 30, vu);
        });
        // Les faisceaux des projecteurs traversent la salle jusqu'au plateau, où ils font une flaque de lumière : plus vifs avec la série.
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const feu = 0.1 + 0.12 * fievre;
        for (const k of [-1, 1]) {
          const x = CX + k * 142;
          ctx.fillStyle = degrade(ctx, x, 86, CX + k * 20, SOL + 10, 0, "rgba(255,236,170," + feu * 1.7 + ")", 0.45, "rgba(255,236,170," + feu * 0.6 + ")", 1, "rgba(255,236,170," + feu * 0.15 + ")");
          ctx.beginPath(); ctx.moveTo(x - 20, 86); ctx.lineTo(x + 20, 86); ctx.lineTo(CX + k * 20 + 95, SOL + 10); ctx.lineTo(CX + k * 20 - 95, SOL + 10); ctx.closePath(); ctx.fill();
        }
        ctx.translate(CX, SOL + 3); ctx.scale(1, 0.12); ctx.fillStyle = halo(ctx, 0, 0, 10, 130, 0, "rgba(255,236,170," + (feu + 0.08) + ")", 1, "rgba(255,236,170,0)"); ctx.beginPath(); ctx.arc(0, 0, 130, 0, 6.3); ctx.fill();
        ctx.restore();
        // Les banderoles : le nom du mouvement en cours à gauche et au centre, la charge de la barre qui défile à droite, là où les jambes de l'athlète ne la cachent pas ; le logo de l'unité entre elles.
        const m = mouvementHalt(s), annonce = "BARRE : " + String(s.charge).replace(".", ",") + " KG   \u00b7   ";
        for (const [x, l, , , coul] of [BAND[0], BAND[1]]) texte(ctx, m.court, x + l / 2, 401, 10.5, coul);
        ctx.save(); ctx.beginPath(); ctx.rect(253, 390, 103, 21); ctx.clip();
        if (calme) texte(ctx, String(s.charge).replace(".", ",") + " KG", 304, 401, 10.5, N);
        else { texte(ctx, "", 0, 0, 10.5, N); const la = ctx.measureText(annonce).width; for (let x = 253 - tv * 26 % la; x < 356; x += la) texte(ctx, annonce, x, 401, 10.5, N, "left"); }
        ctx.restore();
        if (logo.complete && logo.naturalWidth) for (const x of [120, 240]) { ctx.fillStyle = "rgba(7,1,28,.45)"; ctx.beginPath(); ctx.arc(x, 402, 12.6, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 400.5, 12, 0, 6.3); ctx.fill(); ctx.drawImage(logo, x - 11, 389.5, 22, 22); }
        // Les ombres portées sur le plateau : celle des disques se resserre et fonce quand la barre descend.
        const hb = borne(s.y / 2, 0, 1), xb = CX + (s.phase === "maintien" ? s.x * 13 : 0);
        for (const k of [-1, 1]) for (const [e, a] of [[1.35, 0.14], [1, 0.2]]) { ctx.fillStyle = "rgba(7,1,28," + a * (1.5 - hb) + ")"; ctx.beginPath(); ctx.ellipse(xb + k * 104, SOL + 6, (20 + 12 * hb) * e, (3.2 + 1.6 * hb) * e, 0, 0, 6.3); ctx.fill(); }
        // Le support de barre, pour le développé et le squat : deux montants d'acier, les crochets à hauteur d'épaules, les barres de sécurité du squat.
        if (m.id !== "terre") for (const k of [-1, 1]) {
          const x = CX + k * 73, yc = ye(m.id === "squat" ? m.haut : m.bas);
          ctx.fillStyle = "rgba(7,1,28,.3)"; ctx.beginPath(); ctx.ellipse(x + 2, SOL + 3.5, 19, 3.2, 0, 0, 6.3); ctx.fill();
          trait(ctx, 2); ctx.fillStyle = "#6E6A8C"; ctx.beginPath(); ctx.moveTo(x - 11, SOL - 4); ctx.lineTo(x + 11, SOL - 4); ctx.lineTo(x + 14, SOL + 3); ctx.lineTo(x - 14, SOL + 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = degrade(ctx, 0, SOL - 4, 0, SOL + 3, 0, "rgba(255,255,255,.4)", 1, "rgba(13,2,40,.25)"); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(x - 4, yc - 26, 8, SOL - yc + 24, 2); ctx.fill(); volume(x - 4, yc - 26, 8, SOL - yc + 24, 2, true);
          trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x - 4, yc - 26, 8, SOL - yc + 24, 2); ctx.stroke();
          ctx.fillStyle = "rgba(13,2,40,.55)"; for (let y = yc - 18; y < SOL - 10; y += 11) { ctx.beginPath(); ctx.arc(x, y + 1.2, 1.3, 0, 6.3); ctx.fill(); }          // les trous de réglage
          for (const [a, b, l, h, r] of [[x - 7, yc + 4, 14, 7, 2], [x + (k > 0 ? 3 : -7), yc - 5, 4, 10, 1.5]]) { ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(a, b, l, h, r); ctx.fill(); volume(a, b, l, h, r); trait(ctx, 2); ctx.beginPath(); ctx.roundRect(a, b, l, h, r); ctx.stroke(); }   // le crochet
          if (m.id === "squat") { const ys = ye(m.fond - 0.06) + 4; ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(x - 16, ys, 32, 6, 2.5); ctx.fill(); volume(x - 16, ys, 32, 6, 2.5); trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x - 16, ys, 32, 6, 2.5); ctx.stroke(); }
        }
        // La toise est une seringue géante, embout en bas : son corps de verre gradué mesure la hauteur de la barre, son piston la suit.
        // Le trait doré du mouvement (le verrouillage, ou la parallèle du squat) y est marqué.
        const ys = ye(2.02), hs = 2.02 * PX - 12;
        trait(ctx, 1.8); ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(10, ys + hs, 5, 9, 1.5); ctx.fill(); ctx.stroke(); ctx.fillRect(11.8, ys + hs + 9, 1.4, 6);      // l'embout et l'aiguille
        ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.beginPath(); ctx.roundRect(4, ys, 17, hs, 4); ctx.fill();
        const yp = ye(Math.min(2, Math.max(0.1, s.y)));
        ctx.fillStyle = "rgba(143,199,232,.5)"; ctx.fillRect(5.5, yp, 14, ys + hs - yp - 1.5);                                                                    // le liquide, jusqu'à la barre
        ctx.fillStyle = N; ctx.fillRect(5, yp - 2, 15, 4); ctx.fillRect(11.2, ys - 13, 2.6, yp - ys + 12); ctx.beginPath(); ctx.roundRect(6, ys - 16, 13, 4, 2); ctx.fill();   // le piston et sa tige
        ctx.fillStyle = "rgba(38,7,109,.55)"; for (let i = 1; i <= 9; i++) ctx.fillRect(5, ye(i * 0.2) - 0.6, i % 5 ? 5 : 9, 1.2);
        texte(ctx, "1 m", 15, ye(1) - 5, 5.6, "rgba(38,7,109,.75)");
        ctx.fillStyle = "#C9A227"; ctx.fillRect(5, ye(m.id === "squat" ? m.par : m.haut) - 1.5, 15, 3);
        ctx.fillStyle = degrade(ctx, 4, 0, 21, 0, 0, "rgba(13,2,40,.16)", 0.16, "rgba(255,255,255,.75)", 0.3, "rgba(255,255,255,0)", 0.75, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); ctx.beginPath(); ctx.roundRect(4, ys, 17, hs, 4); ctx.fill();   // le reflet du verre
        trait(ctx, 1.8); ctx.stroke();
        ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(1, ys - 4, 23, 5, 2); ctx.fill(); volume(1, ys - 4, 23, 5, 2); trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(1, ys - 4, 23, 5, 2); ctx.stroke();   // la collerette
        // Le coin de l'athlète, à droite : un pied à perfusion (sa boisson d'effort, en poche) et le mortier de magnésie avec son pilon.
        const px = 349;
        ctx.fillStyle = "rgba(7,1,28,.28)"; ctx.beginPath(); ctx.ellipse(px - 6, SOL + 3, 19, 3, 0, 0, 6.3); ctx.fill();
        trait(ctx, 1.8); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, SOL + 2); ctx.lineTo(px, 262); ctx.moveTo(px - 8, 262); ctx.lineTo(px + 3, 262); ctx.moveTo(px - 9, SOL + 2); ctx.lineTo(px + 6, SOL + 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(px - 0.7, SOL); ctx.lineTo(px - 0.7, 264); ctx.stroke();                 // le reflet de l'acier
        const vide = Math.min(9, s.t / duree * 10);
        ctx.fillStyle = "rgba(255,251,242,.9)"; ctx.beginPath(); ctx.roundRect(px - 16, 266, 15, 24, 4); ctx.fill();
        ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(px - 15, 277 + vide, 13, 12 - vide, [0, 0, 3, 3]); ctx.fill();   // la poche se vide au fil du chrono
        ctx.fillStyle = N; ctx.fillRect(px - 12, 270, 7, 1.4); ctx.fillRect(px - 12, 273, 5, 1.4);
        volume(px - 16, 266, 15, 24, 4, true); trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(px - 16, 266, 15, 24, 4); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px - 8.5, 290); ctx.quadraticCurveTo(px - 14, 330, px - 6, 362); ctx.stroke();
        trait(ctx, 1.8); ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(px - 2, SOL - 21); ctx.lineTo(px - 11, SOL - 6); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.6; ctx.stroke();                 // le pilon
        trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(px - 21, SOL - 12); ctx.lineTo(px - 3, SOL - 12); ctx.quadraticCurveTo(px - 4, SOL + 1, px - 9, SOL + 1); ctx.lineTo(px - 15, SOL + 1); ctx.quadraticCurveTo(px - 20, SOL + 1, px - 21, SOL - 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = degrade(ctx, px - 21, 0, px - 3, 0, 0, "rgba(13,2,40,.1)", 0.3, "rgba(255,255,255,.6)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.34)"); ctx.fill(); ctx.stroke();   // la porcelaine
        ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(px - 12, SOL - 12, 8, 2.2, 0, 0, 6.3); ctx.fill(); ctx.stroke();
        // Des flacons sur l'appui de la verrière : les lots libérés, un par barre validée (six au plus).
        for (let i = 0; i < Math.min(6, s.valides); i++) flacon(ctx, 33 + i * 58.6, 232, 0, [Y, O, P, V, B, G][i % 6]);
      }
      // Le tableau lumineux : le mouvement et ses répétitions, la charge, les trois voyants (la dose, le geste, le scellé).
      function tableau() {
        const m = mouvementHalt(s);
        trait(ctx, 2.4); ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(72, 64, 216, 52, 9); ctx.fill(); ctx.stroke();
        texte(ctx, m.court + " ×" + m.reps + " · barre " + Math.min(RHA.barres, s.faites + 1) + "/" + RHA.barres + " · " + Math.max(0, Math.ceil(mancheHalt(duree) - s.tm)) + " s", 80, 77, 6.9, "rgba(255,251,242,.8)", "left");
        texte(ctx, String(s.charge).replace(".", ",") + " kg", 82, 98, 23, Y, "left");
        const ph = s.phase, v = s.voyants, NOMS = ["DOSE", "GESTE", "SCELLÉ"];
        for (let i = 0; i < 3; i++) {
          const x = 196 + i * 33, y = 85;
          let c = "#3A2F63";
          // Chaque voyant s'allume dès que son verdict est connu : blanc si le critère est rempli, orange sinon ; rouge, essai refusé.
          if (ph === "bon" && v) c = v[i] ? "#FFFFFF" : O; else if (ph === "rate") c = R;
          else if ((ph === "geste" || ph === "maintien") && i === 0) c = s.elan >= RHA.blancs[0] ? "#FFFFFF" : O;
          else if (ph === "maintien" && i === 1) c = s.passage >= RHA.blancs[1] ? "#FFFFFF" : O;
          if (c !== "#3A2F63") { ctx.fillStyle = c === R ? "rgba(216,64,43,.3)" : c === O ? "rgba(236,119,57,.25)" : "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(x, y, 13.5, 0, 6.3); ctx.fill(); }
          ctx.fillStyle = c; ctx.strokeStyle = "rgba(255,251,242,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9.5, 0, 6.3); ctx.fill(); ctx.stroke();
          if (ph === "maintien" && i === 2 && s.tenu > 0) { ctx.strokeStyle = Y; ctx.lineWidth = 3.4; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(x, y, 9.5, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, s.tenu / m.tenue)); ctx.stroke(); }
          texte(ctx, NOMS[i], x, 105, 6.4, "rgba(255,251,242,.75)");
        }
      }
      // Le pupitre, en bas : la consigne du moment et son instrument (seringue d'élan, réglette du geste, niveau à bulle).
      const X0 = 62, X1 = 300, YG = 482, PART = 0.78;                                              // PART : part de la réglette qui suit la course de la barre ; le reste, le temps tenu au bout
      const MOTIFS = { tot: "Relâché avant le trait doré : la barre n'était pas verrouillée.", haut: "Squat trop haut : descendez sous le trait doré avant de relâcher.", tard: "Tenu trop longtemps : relâchez dès le trait doré.", lourd: "Barre trop lourde pour cet élan : soignez la dose.", perdu: "Équilibre perdu : corrigez plus tôt, par petites touches." };
      function pupitre() {
        trait(ctx, 2.4); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(6, 453, 348, 43, 10); ctx.fill();
        const ph = s.phase, m = mouvementHalt(s), ligne = (t, coul) => texte(ctx, t, 180, 464.5, 10.6, coul || C);
        const tube = coul => { ctx.fillStyle = coul || "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(X0, YG - 7, X1 - X0, 14, 7); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.5; ctx.stroke(); };
        const zone = (a, b, coul) => { ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(lerp(X0, X1, borne(a, 0, 1)), YG - 6, Math.max(2, (borne(b, 0, 1) - borne(a, 0, 1)) * (X1 - X0)), 12, 3); ctx.fill(); };
        const curseur = (u, coul) => { const x = lerp(X0, X1, borne(u, 0, 1)); ctx.fillStyle = coul || C; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(x - 3.5, YG - 10, 7, 20, 2.5); ctx.fill(); ctx.stroke(); };
        const dore = u => { const x = lerp(X0, X1, u); if (zoom > 0.02) { ctx.fillStyle = "rgba(236,213,103," + (0.45 * zoom) + ")"; ctx.beginPath(); ctx.roundRect(x - 7, YG - 12, 14, 24, 6); ctx.fill(); } ctx.fillStyle = Y; ctx.fillRect(x - 1.5, YG - 9, 3, 18); };
        // Les répétitions : une pastille par répétition, pleine quand elle est acquise.
        const pastilles = () => { for (let i = 0; i < m.reps; i++) { const x = 34 + (i - (m.reps - 1) / 2) * 13; ctx.fillStyle = i < s.rep ? Y : "rgba(255,251,242,.2)"; ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, YG, 4.6, 0, 6.3); ctx.fill(); ctx.stroke(); } };
        if (ph === "fiche") {
          ligne("Manche " + (s.mv + 1) + " sur " + HA_MV.length + " : " + m.nom + " · chrono en pause", Y);
          texte(ctx, tactile ? "Touchez l'écran quand vous êtes prêt : le chrono part" : "Espace ou clic quand vous êtes prêt : le chrono part", 180, YG, 10, C);
        } else if (ph === "entree") {
          const rec = s.records[s.mv];
          ligne(m.nom + " : " + m.reps + (m.reps > 1 ? " répétitions à " : " répétition à ") + String(s.charge).replace(".", ",") + " kg" + (rec ? " · record " + String(rec).replace(".", ",") + " kg" : ""), Y);
          texte(ctx, m.id === "terre" ? "L'athlète se place, les mains dans la magnésie…" : "L'athlète se place sous la barre, les mains dans la magnésie…", 180, YG, 9.6, "rgba(255,251,242,.8)");
        } else if (ph === "prise") {
          ligne(tactile ? "Dosez l'élan : appuyez et tenez dans le vert" : "Dosez l'élan : maintenez Espace ou le clic dans le vert");
          // La seringue : le piston va et vient, la zone verte est la bonne dose.
          tube(); const d = RHA.large * (1 - RHA.blancs[0]); zone(RHA.cible - d, RHA.cible + d, "rgba(62,155,118,.9)");
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(X0 + 2, YG - 3.5, Math.max(1, s.jauge * (X1 - X0) - 4), 7, 3); ctx.fill();
          curseur(s.jauge);
          ctx.fillStyle = C; ctx.fillRect(X1, YG - 2.5, 9, 5); ctx.fillRect(X1 + 9, YG - 0.8, 14, 1.6);             // l'embout et l'aiguille
          texte(ctx, "DOSE", 34, YG + 0.5, 9, Y);
          for (let i = 1; i < 10; i++) { ctx.fillStyle = "rgba(255,251,242,.45)"; ctx.fillRect(lerp(X0, X1, i / 10) - 0.5, YG + 7, 1, i % 5 ? 3 : 5); }
        } else if (ph === "geste") {
          // La réglette : le curseur suit la barre, puis le temps qu'on la tient au bout ; relâcher dans le vert, au plus près du trait doré.
          const tp = s.temps, tmax = RHA.tient0 * RHA.tient1, fin = PART + (1 - PART) * tenirHalt(s) / tmax, squat = m.id === "squat";
          const course = squat ? (m.haut - s.y) / (m.haut - m.fond) : (s.y - m.bas) / (m.haut - m.bas), or = squat ? PART * (m.haut - m.par) / (m.haut - m.fond) : PART;
          const n = (s.rep + 1) + " sur " + m.reps;
          ligne(tp === "verrou" ? "Verrouillé : relâchez !" : tp === "fond" ? "Au fond : relâchez !" : tp === "flexion" ? "Descendez… et relâchez sous le trait doré" : tp === "debout" ? "Squat " + n + " : appuyez et tenez pour redescendre" : tp === "pose" || tp === "sol" ? "Répétition " + n + " : rappuyez et tenez, sans vous presser" : squat ? "Remontez !" : (m.id === "terre" ? "Tirez" : "Poussez") + "… et relâchez au trait doré", tp === "verrou" || tp === "fond" ? Y : C);
          tube();
          if (tp === "pose" || tp === "sol") { } else if (!(squat && (tp === "montee" || tp === "debout"))) zone(squat ? or : PART * (1 - RHA.tol / (m.haut - m.bas)), fin, "rgba(62,155,118,.9)");
          if (tp !== "pose" && tp !== "sol") dore(or);
          curseur(tp === "verrou" || tp === "fond" ? PART + (1 - PART) * s.ts / tmax : PART * borne(course, 0, 1), tp === "verrou" || tp === "fond" ? Y : C);
          pastilles();
        } else if (ph === "maintien") {
          ligne("Tenez la barre immobile : " + Math.round(Math.min(1, s.tenu / m.tenue) * 100) + " %" + (s.tp < 1.2 ? tactile ? " (glissez le doigt)" : " (souris ou flèches)" : ""), Y);
          // Le niveau à bulle : au centre, la zone où la barre est tenue pour immobile.
          tube("rgba(207,232,221,.25)"); zone(0.5 - RHA.xok / 2, 0.5 + RHA.xok / 2, "rgba(62,155,118,.75)");
          const x = lerp(X0, X1, 0.5 + borne(s.x, -1, 1) / 2), alerte = Math.abs(s.x) > 0.6;
          ctx.fillStyle = alerte ? O : C; trait(ctx, 1.8); ctx.beginPath(); ctx.arc(x, YG, 7.5, 0, 6.3); ctx.fill(); ctx.stroke();
          // Les flèches : de quel côté pousser ; la petite marque : la poussée du joueur.
          const pousse = Math.abs(s.x) > RHA.xok * 0.6 ? -Math.sign(s.x) : 0;
          for (const k of [-1, 1]) { const fx = k < 0 ? 34 : 326, vif = pousse === k && (calme || Math.floor(tv * 5) % 2 === 0); ctx.fillStyle = vif ? Y : "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.moveTo(fx + k * 11, YG); ctx.lineTo(fx - k * 6, YG - 9); ctx.lineTo(fx - k * 6, YG + 9); ctx.closePath(); ctx.fill(); }
          ctx.fillStyle = Y; ctx.beginPath(); const cxm = lerp(X0, X1, 0.5 + borne(s.cmd, -1, 1) * 0.46); ctx.moveTo(cxm, YG + 8); ctx.lineTo(cxm - 4.5, YG + 13.5); ctx.lineTo(cxm + 4.5, YG + 13.5); ctx.closePath(); ctx.fill();
        } else if (ph === "bon") {
          const n = s.voyants.filter(Boolean).length, combo = (s.primeSerie ? " · série +" + s.primeSerie : "") + (s.primeCombo ? " · combo d'or +" + s.primeCombo : "") + (s.primeParfait > RHA.parfait ? " · parfait +" + s.primeParfait : "");
          ligne((n === 3 ? "Parfait ! +" : "Bon ! +") + s.gain + " pts" + combo, Y);
          texte(ctx, s.charge >= m.plein ? "Barre pleine : on la garde !" : n + (n > 1 ? " voyants blancs sur 3 : " : " voyant blanc sur 3 : ") + m.nom.toLowerCase() + " +" + String(s.ajout).replace(".", ",") + " kg", 180, YG, 10.2, C);
        } else if (ph === "rate") {
          ligne("Essai refusé" + (s.ajout < 0 ? " deux fois : on allège de " + -s.ajout + " kg" : " : même barre au prochain passage"), "#FFB59E");
          texte(ctx, MOTIFS[s.motif] || "", 180, YG, 9.6, C);
        }
      }
      // La fiche de la manche, chrono en pause : le mouvement, puis l'enchaînement en quatre vignettes, un pictogramme et deux mots chacune
      // (appuyer, tenir, relâcher, équilibrer). Un crochet marque ce qui se répète. Le rond plein : le doigt appuyé ; le rond vide : relâché.
      function fiche() {
        const m = mouvementHalt(s), squat = m.id === "squat", k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 66, GT = 9, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 238, HT = 70;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.fillRect(0, 39, W, 414);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(18, 142, 324, 262, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(18, 142, 324, 46, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "MANCHE " + (s.mv + 1) + " SUR " + HA_MV.length, 180, 155, 9, Y);
        texte(ctx, m.nom, 180, 173, 17, C);
        texte(ctx, RHA.barres + " barres · " + Math.round(mancheHalt(duree)) + " s de chrono", 180, 203, 11, N);
        const doigt = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const fleche = (x, y, dy, coul) => { ctx.strokeStyle = coul; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x, y - dy); ctx.lineTo(x, y + dy); ctx.moveTo(x - 6, y + dy - Math.sign(dy) * 6); ctx.lineTo(x, y + dy); ctx.lineTo(x + 6, y + dy - Math.sign(dy) * 6); ctx.stroke(); };
        const haltere = (x, y) => { trait(ctx, 2.6); ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.stroke(); ctx.fillStyle = R; for (const c of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + c * 14 - 2.5, y - 8, 5, 16, 2); ctx.fill(); trait(ctx, 1.6); ctx.stroke(); } };
        const reglette = (x, y, vert0, vert1, cur) => { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 24, y - 5, 48, 10, 5); ctx.fill(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(x - 24 + 48 * vert0, y - 3.5, 48 * (vert1 - vert0), 7, 2.5); ctx.fill(); trait(ctx, 1.6); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x - 24 + 48 * cur - 2.5, y - 8, 5, 16, 2); ctx.fill(); ctx.stroke(); };
        const TITRES = ["Appuyer", "Tenir", "Relâcher", "Équilibrer"], SOUS = ["dans le vert", squat ? "on descend" : "la barre monte", squat ? "sous le trait doré" : "au trait doré", "bulle au centre"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { reglette(cx, YT + 24, 0.62, 0.88, 0.75); doigt(cx, YT + 50, true); }
          else if (i === 1) { haltere(cx, YT + (squat ? 22 : 38)); fleche(cx, YT + (squat ? 42 : 18), squat ? 8 : -8, O); doigt(cx + 23, YT + 57, true); }
          else if (i === 2) { ctx.strokeStyle = "#C9A227"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x + 7, YT + 27); ctx.lineTo(x + LT - 7, YT + 27); ctx.stroke(); ctx.setLineDash([]); haltere(cx, YT + (squat ? 37 : 22)); doigt(cx + 23, YT + 57, false); }
          else { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(cx - 24, YT + 19, 48, 10, 5); ctx.fill(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(cx - 9, YT + 20.5, 18, 7, 2.5); ctx.fill(); trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(cx + 2, YT + 24, 6, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, "←  →", cx, YT + 50, 15, O); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 10.4, N); texte(ctx, SOUS[i], cx, YT + HT + 24, 7.4, "rgba(38,7,109,.75)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        // Ce qui se répète : un crochet au-dessus des vignettes 2 et 3.
        if (m.reps > 1) {
          const xa = X0f + LT + GT + 4, xb = X0f + 3 * LT + 2 * GT - 4, y = YT - 9;
          ctx.strokeStyle = O; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(xa, y + 6); ctx.lineTo(xa, y); ctx.lineTo(xb, y); ctx.lineTo(xb, y + 6); ctx.stroke();
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect((xa + xb) / 2 - 34, y - 9, 68, 17, 8.5); ctx.fill(); texte(ctx, m.reps + " fois de suite", (xa + xb) / 2, y, 8.6, C);
        }
        // L'invitation : le chrono part au premier appui.
        const pret = s.tp >= RHA.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 28, 14); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 380.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      const pastilleBas = (t, a) => { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "rgba(236,213,103,.95)"; ctx.beginPath(); ctx.roundRect(290, 121, 64, 18, 9); ctx.fill(); texte(ctx, t, 322, 130.5, 10, N); ctx.restore(); };
      function dessiner(dt) {
        tv += dt;
        const ph = s.phase, m = mouvementHalt(s), id = m.id, monte = ph === "geste" && s.temps === "montee";
        // Vibrations et poussière : une fois par changement de phase, et à chaque répétition acquise.
        if (ph !== vuPhase) {
          if (ph === "maintien") { xRef = doigt === null ? xVu : null; flv += s.charge * 0.5; }
          else if (ph === "bon") { const pf = s.voyants.every(Boolean); vib(pf || s.serie >= 3 ? "bravo" : "ok"); if (!calme) confettis(pf ? 26 + 8 * Math.min(s.suite, 5) : s.serie >= 3 ? 14 : 0); }
          else if (ph === "rate") vib("rate");
          vuPhase = ph;
        }
        if (s.repT !== vuRep) { vuRep = s.repT; eclair = tv; vib("coup"); }
        // La barre qui touche le plateau ou retombe sur son support.
        if (s.chocs !== vuChocs) { if (s.chocs === vuChocs + 1) { vib("boum"); if (ph !== "geste") secousse = tv; if (id === "terre") { nuage(CX - 110, SOL, 5); nuage(CX + 110, SOL, 5); } } vuChocs = s.chocs; }
        // La flèche de la barre : elle plie sous la charge, un peu plus quand on l'arrache à son appui, et vibre à chaque verrouillage.
        const acc = monte ? borne((s.v - vAvant) / Math.max(dt, 0.004) / allureHalt(s), -12, 24) : 0; vAvant = s.v;
        const tenue = ph === "geste" || ph === "maintien" || ph === "bon" && s.tp < 0.45, repos = tenue ? relatifHalt(s) * (2.4 + Math.max(0, acc) * 0.3) : 0;
        if (calme) { fl = repos; flv = 0; } else { flv += (-150 * (fl - repos) - 11 * flv) * dt; fl = borne(fl + flv * dt, -9, 12); }
        // L'appui des pieds : large pour le squat, serré pour le soulevé de terre.
        pied += ((id === "squat" ? 38 : id === "terre" ? 27 : 30) - pied) * Math.min(1, 10 * dt);
        // Le ralenti près de la cible : le regard se resserre (bords assombris), le trait doré s'illumine, un battement dans la main.
        zoom += ((s.proche ? 1 : 0) - zoom) * Math.min(1, 9 * dt);
        if (s.proche && !vuProche) vib("tic"); vuProche = s.proche;
        // La fièvre du gymnase : elle monte avec la série de barres validées.
        fievre += (Math.min(1, s.serie / 5) - fievre) * Math.min(1, 2 * dt);
        // Le plateau tremble quand la barre retombe.
        const choc = !calme && tv - secousse < 0.28 ? (0.28 - (tv - secousse)) / 0.28 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.2 * choc, Math.cos(tv * 75) * 2.6 * choc);
        decor(); tableau();
        // La pose de l'athlète selon le mouvement et le moment du geste. Épaules : sous la barre au squat (elle repose sur le haut du dos),
        // au-dessus d'elle à bout de bras au soulevé de terre, à hauteur fixe au développé (seuls les bras travaillent : c'est un développé strict).
        const porte = y => id === "squat" ? y - 0.02 : id === "terre" ? Math.min(y + 0.64, 1.44) : 1.44;
        const tient = ph === "prise" || ph === "geste" || ph === "maintien" || ph === "bon" && (s.tp < 0.45 || id !== "terre" && s.y > (id === "squat" ? m.haut : m.bas) - 0.005 && s.tp < 0.95);
        let sh, prise = 1, libres = "bas", mine = ph === "geste" || ph === "maintien" ? "effort" : ph === "bon" ? "joie" : ph === "rate" ? "depit" : "calme";
        if (ph === "entree") { const u = doux((s.tp - 0.25) / (RHA.entree - 0.3)); sh = lerp(1.44, porte(s.y), u); prise = doux((u - 0.55) / 0.4); }
        else if (tient) sh = porte(s.y) + (ph === "prise" && !calme ? Math.sin(tv * 3.2) * 0.008 : 0);
        else { sh = lerp(shVu, 1.44, Math.min(1, 7 * dt)); prise = 0; libres = ph === "bon" ? "haut" : "bas"; }
        shVu = sh;
        const hh = borne(sh - 0.52, 0.4, 0.99), penche = ph === "maintien" ? s.x : 0, tremble = !calme && (ph === "maintien" || ph === "geste" && (s.temps === "verrou" || s.temps === "fond")) ? Math.sin(tv * 47) * (0.4 + Math.abs(penche)) * relatifHalt(s) * 1.2 : 0;
        const sx = CX + penche * 8 + tremble, sy = ye(sh), hx = CX + penche * 3, hy = ye(hh);
        const bx = CX + penche * 13 + tremble, by = ye(s.y), ba = penche * 0.1, ecart = id === "squat" ? 52 : id === "terre" ? 44 : 40;
        const mains = [-1, 1].map(k => {
          const tx = bx + k * ecart * Math.cos(ba), ty = by + k * ecart * Math.sin(ba) - fl * 0.2;
          const lx = sx + k * (libres === "haut" ? 46 : 33), ly = sy + (libres === "haut" ? -66 : 76);
          return [lerp(lx, tx, prise), lerp(ly, ty, prise)];
        });
        // Combo d'or : les disques s'auréolent, de plus en plus fort. Pendant une montée, des traits de vitesse.
        const aureole = () => { if (s.chaine >= 2 && prise > 0.9) for (const k of [-1, 1]) { const gl = ctx.createRadialGradient(bx + k * 100, by, 6, bx + k * 100, by, 44); gl.addColorStop(0, "rgba(236,213,103," + (0.3 + 0.08 * Math.min(s.chaine, 6)) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bx + k * 100, by, 44, 0, 6.3); ctx.fill(); } };
        // Au squat, la barre passe derrière la nuque : elle se dessine avant l'athlète. Ailleurs, elle est devant lui.
        if (id === "squat") { aureole(); barre(bx, by, ba, fl); }
        athlete(sx, sy, hx, hy, mains, mine);
        if (id !== "squat") { aureole(); barre(bx, by, ba, fl); }
        if (!calme && monte && s.v > 0.5) { ctx.strokeStyle = "rgba(255,251,242," + Math.min(0.55, s.v * 0.35) + ")"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (const k of [-1, 1]) for (const u of [88, 100, 112]) { ctx.moveTo(bx + k * u, by + 36); ctx.lineTo(bx + k * u, by + 36 + s.v * (14 + u % 9)); } ctx.stroke(); }
        // Une répétition acquise : un éclair bref autour des disques.
        if (!calme && tv - eclair < 0.3) { const u = (tv - eclair) / 0.3; ctx.strokeStyle = "rgba(255,255,255," + (0.8 * (1 - u)) + ")"; ctx.lineWidth = 4 * (1 - u) + 1; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(bx + k * 100, by, 30 + u * 26, 0, 6.3); ctx.stroke(); } }
        // La sueur : plus la fatigue monte, plus elle perle pendant l'effort.
        if (!calme && mine === "effort" && s.fat > 0.25 && gouttes.length < 12 && Math.random() < dt * 10 * s.fat) gouttes.push({ x: sx + (Math.random() < 0.5 ? -13 : 13), y: sy - 22, vx: (Math.random() - 0.5) * 30, vy: -20, t: 0 });
        for (let i = gouttes.length - 1; i >= 0; i--) { const q = gouttes[i]; q.t += dt; if (q.t > 0.6) { gouttes.splice(i, 1); continue; } q.vy += 260 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(143,199,232," + (1 - q.t / 0.6) + ")"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 1.6, 2.6, 0, 0, 6.3); ctx.fill(); }
        if (prise > 0.9) mains.forEach(main);
        // La magnésie.
        for (let i = pous.length - 1; i >= 0; i--) { const q = pous[i]; q.t += dt; if (q.t > 0.7) { pous.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.75 * (1 - q.t / 0.7)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 6, 0, 6.3); ctx.fill(); }
        // Les annonces : le mouvement et sa barre, le trait doré, la répétition acquise, le verdict.
        const pastille = (t, y, px, fond, coul, k) => { ctx.save(); ctx.translate(180, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 30; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
        if (!clos) {
          const OR = "rgba(236,213,103,.95)", BLANC = "rgba(255,251,242,.95)";
          if (ph === "entree" && s.tp < 0.9) pastille(m.nom + (m.reps > 1 ? " ×" + m.reps : "") + " : " + String(s.charge).replace(".", ",") + " kg", 134, 14, BLANC, N);
          else if (ph === "geste" && s.temps === "verrou") pastille("Verrouillez !", 134, 14, OR, N, calme ? 1 : 1 + Math.max(0, 0.12 - s.ts) * 2);
          else if (ph === "geste" && (s.temps === "flexion" && s.tdore !== null || s.temps === "fond")) pastille("Parallèle : relâchez !", 134, 14, OR, N);
          else if (ph === "geste" && s.rep > 0 && s.t - s.repT < 0.6 && s.temps !== "montee") pastille("Répétition " + s.rep + " sur " + m.reps, 134, 13, BLANC, N);
          else if (ph === "bon") pastille(s.voyants.every(Boolean) ? "Parfait ! +" + s.gain : "Bon ! +" + s.gain, 134, 16.5, G, C, calme ? 1 : 1 + Math.max(0, 0.18 - s.tp) * 1.6);
          else if (ph === "rate" && s.tp < 1.1) pastille("Essai refusé", 134, 16, R, C);
          else if (ph === "maintien" && s.tm >= mancheHalt(duree)) pastille(s.mv < HA_MV.length - 1 ? "Chrono tombé : dernière barre de la manche !" : "Chrono tombé : dernière barre !", 134, 12.5, BLANC, N);
        }
        // Les confettis d'un mouvement parfait ou d'une belle série : une pluie de gélules.
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }   // des gélules, moitié couleur, moitié crème
        // Les combos : la série en cours, à droite sous la rampe, et le combo d'or, à gauche.
        const badge = (t, x, coul, fond, n) => { const k = calme ? 1 : 1 + Math.max(0, 0.25 - (s.phase === "bon" ? s.tp : 9)) * 1.2; ctx.save(); ctx.translate(x, 106); ctx.scale(k, k); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-30, -10, 60, 20, 10); ctx.fill(); ctx.strokeStyle = coul; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t + " ×" + n, 0, 0.5, 9.4, coul); ctx.restore(); };
        if (!clos && s.serie >= 2) badge("Série", 322, Y, "rgba(13,2,40,.9)", s.serie);
        if (!clos && s.chaine >= 2) badge("Combo", 38, N, "rgba(236,213,103,.96)", s.chaine);
        if (zoom > 0.02) {
          const vg = ctx.createRadialGradient(bx, by, 60, bx, by, 300); vg.addColorStop(0, "rgba(13,2,40,0)"); vg.addColorStop(1, "rgba(13,2,40," + (0.62 * zoom) + ")");
          ctx.fillStyle = vg; ctx.fillRect(0, 39, W, 414);
          // Le trait doré, tiré en travers du plateau à la hauteur à atteindre, et son halo.
          const yo = ye(id === "squat" ? m.par : m.haut), bat = calme ? 1 : 0.75 + 0.25 * Math.sin(tv * 14);
          ctx.strokeStyle = "rgba(236,213,103," + (0.9 * zoom * bat) + ")"; ctx.lineWidth = 2.6; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.moveTo(24, yo); ctx.lineTo(W - 6, yo); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(236,213,103," + (0.25 * zoom * bat) + ")"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(24, yo); ctx.lineTo(W - 6, yo); ctx.stroke();
          pastilleBas("Ralenti", zoom);
        }
        ctx.restore();
        if (ph === "fiche" && !clos) fiche();
        pupitre();
        const note = noteHalterophilie(s), kg = String(totalHalt(s)).replace(".", ",");
        bandeau(ctx, s.points + " pts · total " + kg + " kg · " + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 190, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 230, 40, Y); texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · total " + kg + " kg", 180, 272, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          // Au clavier, la poussée monte progressivement : une touche brève donne une petite correction.
          if (clavier) { const but = (droite ? 1 : 0) - (gauche ? 1 : 0); cmdK += borne(but - cmdK, -9 * dt, 9 * dt); if (equilibre()) s.cmd = cmdK; }
          if (!equilibre()) cmdK = 0;
          pasHalterophilie(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteHalterophilie(s), brut = brutHalterophilie(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), kg = v => String(v).replace(".", ",") + " kg";
            const bilan = pl(s.valides, "barre validée", "barres validées") + " sur " + pl(s.tentes, "essai", "essais") + ", total de " + kg(totalHalt(s)) + " (développé " + kg(s.records[0]) + ", squat " + kg(s.records[1]) + ", soulevé de terre " + kg(s.records[2]) + "), dont " + pl(s.parfaits, "mouvement parfait", "mouvements parfaits") + " (trois voyants blancs)" + (s.serieMax > 1 ? ", meilleure série de " + s.serieMax + " barres" : "") + (s.chaineMax > 1 ? ", meilleur combo d'or ×" + s.chaineMax : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (chaque barre validée rapporte sa charge en points, jusqu'à moitié plus selon l'élan, le geste et l'équilibre, plus les primes de série, de combo d'or et de mouvements parfaits enchaînés ; barème progressif, 10 sur 10 à partir de " + RHA.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, total des trois records, barres validées sur essais, meilleur combo d'or.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [kg(totalHalt(s)), "total des 3 records"], [s.valides + "/" + s.tentes, s.valides > 1 ? "barres validées" : "barre validée"], ["×" + s.chaineMax, "meilleur combo d'or"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.halterophilie = halterophilie;
    Object.assign(api._coeur, { REGL_HALTEROPHILIE: RHA, HA: { PAS: HA_PAS, MV: HA_MV }, creerHalterophilie, pasHalterophilie, appuiHalt, relacheHalt, prevoirHalt, tenirHalt, allureHalt, procheHalt, flechirHalt, mancheHalt, noteHalterophilie, brutHalterophilie, jaugeHalt, elanHalt, periodeHalt, profilHalt, instabiliteHalt, relatifHalt, totalHalt, mouvementHalt, ajoutHalt });
  }
  /* ----- Fin [halterophilie] ----- */

  /* ----- Repère [handball] : le handball ----- */
  // Le tir en suspension. Vue de derrière et de haut, face au but : le tireur reçoit le ballon, prend ses trois appuis d'élan (pas un de
  // plus : au quatrième, « marcher »), décolle devant le mur de défenseurs, vise en l'air et arme son bras ; le tir part quand on relâche.
  // Trois tirs (demande du pharmacien, 9 décembre) : en force (relâché au sommet du saut, tendu), en lob (relâché à la redescente, jauge
  // basse : une cloche lente qui passe au-dessus d'un gardien sorti de sa ligne) et à rebond (viseur posé au sol devant le but : le ballon
  // rebondit avant d'entrer, le gardien le lit plus tard). Le mur saute, bras levés, et couvre une partie du but (son ombre se lit dans la
  // cage et au sol) ; le gardien suit le bras du tireur, puis plonge, ou recule face au lob ; il sort parfois de sa ligne (le lob s'ouvre)
  // ou prend une garde haute, bras levés (le bas et le rebond s'ouvrent).
  // Trois buts d'affilée : la défense fait faute, jet de sept mètres (trois secondes pour tirer, seul face au gardien avancé).
  // La défense monte d'un cran tous les deux buts : mur plus haut, plus mobile, à trois ; gardien plus vif, qui sort plus souvent.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-handball.js) : ils fixent la difficulté. Unités réelles (m, s, m/s).
    // L'élan : pas : durée d'un appui ; y0, y3 : distance au but au départ et au troisième appui ; aile : décalage des postes d'arrière ;
    //  fenE : écart (s) au troisième appui qui annule l'élan ; tolE : délai après le troisième appui avant le « marcher ».
    // La suspension : ralenti : part du temps réel pendant le saut (on a le temps de viser) ; h0, h1 : hauteur du saut sans élan, avec un élan
    //  parfait ; bras : hauteur de la main au-dessus des pieds ; court : vitesse vers l'avant en l'air ; armeMin : temps de saut avant lequel
    //  le bras n'est pas armé ; fenP : écart au sommet du saut (en part de la montée) qui annule la puissance ; v0, v1 : vitesse du ballon
    //  sans puissance, à pleine puissance ; rb : rayon du ballon ; clavier : vitesse du viseur aux flèches ;
    //  houle0, houleN, houleE : flottement du viseur (base, par cran de défense, par manque d'élan).
    // Les genres de tir : lobC : au-dessus de cette hauteur visée (la barre est à 2 m), le tir part en lob (demande du pharmacien, 9 décembre :
    //  sans timing à trouver) ; lobA0, lobA1 : là où il retombe dans la cage, viseur juste au-dessus de lobC, viseur tout en haut ;
    //  lob0 : hauteur du sommet de la cloche au-dessus du plus haut de la main ou du point d'arrivée ;
    //  rebY : mètres devant le but par mètre de viseur sous la ligne ; rebMin, rebMax : point de rebond le plus proche, le plus loin ;
    //  rebV : part de la vitesse gardée par un tir à rebond ; rebE, rebH : ce que le rebond rend de la vitesse verticale, horizontale ;
    //  rebX, rebZ : sa main, écartée sur le côté et plus basse (bras bas).
    // Le mur : demi : demi-largeur d'un défenseur bras levés, demiBas : sous les épaules (epaule : leur hauteur) ; base0, baseN : hauteur des
    //  mains, pieds au sol (base, par cran) ; ecart : entre deux défenseurs ; decal : ce que la place du mur varie (un côté s'ouvre) ;
    //  trois : cran à partir duquel ils sont trois ; saut0, sautN : hauteur de leur saut ; react0, reactN : leur
    //  retard sur le tireur ; glisseN : leur pas chassé, par cran.
    // Le gardien : gy : avancée devant sa ligne ; sortie0, sortieN, gyS0, gyS1 : il sort de sa ligne (probabilité, par cran ; avancée, et ce
    //  qu'elle varie) ; garde0, gardeN, basH, zBasH : il prend une garde haute, bras levés (probabilité, par cran ; ce qu'un ballon
    //  au ras du sol lui retire alors, jusqu'à quelle hauteur : il ne perd plus rien en haut) ; R0, RN : ce qu'il couvre sans bouger (base, par cran) ; suit0, suitN, gv0, gvN, gmax : il se décale vers le côté visé (part, par cran ;
    //  vitesse, par cran ; limite) ; gacc, gk : son accélération, sa raideur (il ralentit en arrivant à sa place) ; tr0, trN : temps de réaction au tir ; vd0, vdN : vitesse du plongeon ; haut : ce que la hauteur lui
    //  retire, bas, zBas : ce qu'un ballon au ras du sol lui retire ; hautG : le plus haut qu'il touche ; trLob, recul : face au lob, son
    //  retard et sa vitesse de recul vers sa ligne ; trReb : son retard sur un ballon qui a rebondi devant lui.
    // Le jet de sept mètres : y7, gy7, bras7 : places du tireur, du gardien avancé (sort7 : une fois sur combien), hauteur de la main ; per7 : période de la jauge de puissance ;
    //  delai7 : secondes pour tirer après le coup de sifflet (siffle) ; suit7, gv7 : le gardien y suit de plus près, plus vite.
    // Le concours : passe : durée de la passe ; bon, rate : durée du verdict ; palier : buts par cran de défense, nmax : dernier cran ;
    //  serie7 : buts d'affilée qui valent un jet de sept mètres ; pts : barème d'un but (base, placement, puissance, élan, lucarne, feinte,
    //  lob, rebond) ; sept : coefficient d'un but sur jet de sept mètres ; serie, seriemax : prime par but d'affilée ;
    //  ficheMin, ficheMax : la fiche d'ouverture, chrono en pause (pas avant, d'office après) ; plafond : borne du score brut ; seuils : notes.
    const RHB = { g: 9.81, pas: 0.42, y0: 12.3, y3: 9.6, aile: 1.9, fenE: 0.2, tolE: 0.3,
      ralenti: 0.45, h0: 0.36, h1: 0.8, bras: 2.15, court: 2.3, armeMin: 0.07, fenP: 0.8, v0: 15, v1: 27, rb: 0.095, clavier: 2.6, houle0: 0.03, houleN: 0.018, houleE: 0.12,
      lobC: 2.12, lobA0: 1.55, lobA1: 1.9, lob0: 1.85, rebY: 2.6, rebMin: 0.5, rebMax: 3.4, rebV: 0.85, rebE: 0.62, rebH: 0.85, rebX: 0.5, rebZ: 0.6,
      demi: 0.28, demiBas: 0.22, epaule: 1.45, base0: 1.9, baseN: 0.05, ecart: 0.78, decal: 1.3, trois: 5, saut0: 0.06, sautN: 0.04, react0: 0.36, reactN: 0.036, glisseN: 0.07,
      gy: 0.7, sortie0: 0.15, sortieN: 0.035, garde0: 0.18, gardeN: 0.035, basH: 0.55, zBasH: 0.8, gyS0: 1.5, gyS1: 0.8, R0: 0.28, suit0: 0.2, suitN: 0.05, gv0: 1, gvN: 0.25, gmax: 1, gacc: 22, gk: 20, RN: 0.025, tr0: 0.36, trN: 0.022, vd0: 2.2, vdN: 0.28,
      haut: 0.35, bas: 0.15, zBas: 0.4, hautG: 2.55, trLob: 0.3, recul: 1.0, trReb: 0.18,
      y7: 7, gy7: 2.4, sort7: 0.5, bras7: 2.1, per7: 0.9, delai7: 3, siffle: 0.7, suit7: 0.8, gv7: 1.3,
      passe: 0.6, bon: 1.1, rate: 0.95, palier: 2, nmax: 7, serie7: 3, pts: { but: 40, coin: 60, force: 30, elan: 20, lucarne: 20, feinte: 25, lob: 40, rebond: 40 }, sept: 1.25, serie: 0.1, seriemax: 10,
      ficheMin: 0.7, ficheMax: 12, plafond: 8000, seuils: [70, 200, 380, 600, 880, 1200, 1650, 2300, 3000, 3900] };
    const HB_PAS = 1 / 240, HB_L = 1.5, HB_HT = 2;                                                  // demi-largeur et hauteur du but (m)
    // La ligne de zone : à 6 m du but, droite devant la cage, en quart de cercle autour de chaque poteau.
    const zoneHB = x => Math.abs(x) <= HB_L ? 6 : Math.sqrt(Math.max(0, 36 - Math.pow(Math.abs(x) - HB_L, 2)));
    // Le seul hasard : le poste du tireur, la place et la détente du mur, le flottement du viseur, tirés d'une graine (reproductible dans l'étalon).
    const creerHandball = graine => {
      let a = graine || 20261209;
      const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return { t: 0, acc: 0, h, phase: "fiche", tp: 0, n: 0, type: "neuf", poste: 0, niveau: 0, tireur: { x: 0, y: RHB.y0, z: 0 }, q: 0, tau: 0, vz: 0, ta: 0, p: 0, lache: false,
        cx: 0, cz: 1, ax: 0, az: 1, kx: 0, kz: 0, ph: [0, 0], mur: [], gk: { x: 0, x0: 0, y: RHB.gy, sens: 0 }, res: null, bt: 0, gain: 0,
        points: 0, buts: 0, tirs: 0, attaques: 0, serie: 0, serieMax: 0, lucarnes: 0, feintes: 0, lobs: 0, rebonds: 0, septs: 0, vmax: 0, septDu: false, journal: [], fini: false };
    };
    const niveauHB = s => Math.min(RHB.nmax, Math.floor(s.buts / RHB.palier));
    const sommetHB = s => s.vz / RHB.g;                                                              // l'instant (temps du saut) du sommet
    // La main qui tient le ballon : le point d'où part le tir.
    //  Le tir à rebond part bras bas, écarté sur le côté visé (rebX plus loin, rebZ plus bas) : il passe à côté des défenseurs.
    const mainHB = (s, genre, x) => { const z = s.type === "sept" ? RHB.bras7 : s.tireur.z + RHB.bras; return genre === "rebond" ? { x: s.tireur.x + (x >= s.tireur.x ? 1 : -1) * RHB.rebX, y: s.tireur.y, z: z - RHB.rebZ } : { x: s.tireur.x, y: s.tireur.y, z }; };
    const vitesseHB = p => RHB.v0 + (RHB.v1 - RHB.v0) * p;
    // Le genre du tir s'il partait maintenant, visé en (x, c) : c, hauteur dans le plan du but, ou sous zéro, point du sol devant le but.
    //  Viseur au sol : rebond ; viseur au-dessus de la barre (plus haut que lobC) : lob ; sinon, tir en force. Le moment du relâcher n'y change rien.
    const genreHB = (s, c) => c < 0 ? "rebond" : c > RHB.lobC ? "lob" : "force";
    // Le point d'arrivée d'un lob dans la cage, pour un viseur à la hauteur c (au-dessus de la barre).
    const arriveeLobHB = c => RHB.lobA0 + (RHB.lobA1 - RHB.lobA0) * borne((c - RHB.lobC) / (2.5 - RHB.lobC), 0, 1);
    // Un segment de vol libre (pesanteur seule) : parti de o à l'instant t0, vitesses vx, vy (vers le but, donc négative), vz.
    const segHB = (o, t0, vx, vy, vz) => ({ o, t0, vx, vy, vz });
    const versHB = (o, x, y, z, T, t0) => segHB(o, t0 || 0, (x - o.x) / T, (y - o.y) / T, (z - o.z) / T + 0.5 * RHB.g * T);
    // Une trajectoire : un segment, ou deux pour un tir à rebond. pos(t), vit(t) ; quand(y) : l'instant où le ballon passe à y mètres du but.
    const trajHB = segs => {
      const seg = t => { let k = segs.length - 1; while (k > 0 && t < segs[k].t0) k--; return segs[k]; };
      return { segs,
        pos: t => { const g = seg(t), d = t - g.t0; return { x: g.o.x + g.vx * d, y: g.o.y + g.vy * d, z: g.o.z + g.vz * d - 0.5 * RHB.g * d * d }; },
        vit: t => { const g = seg(t); return { x: g.vx, y: g.vy, z: g.vz - RHB.g * (t - g.t0) }; },
        quand: y => { for (let k = 0; k < segs.length; k++) { const g = segs[k], d = (y - g.o.y) / g.vy, fin = k + 1 < segs.length ? segs[k + 1].t0 - g.t0 : Infinity; if (d >= -1e-9 && d <= fin + 1e-9) return g.t0 + Math.max(0, d); } return null; } };
    };
    // Le vol d'un tir visé en (x, c), à la puissance p, selon son genre : { o (la main), v (vitesse au départ), tr (trajectoire), T (arrivée
    //  dans le plan du but), yb (point de rebond) }.
    //  En force : tendu, la vitesse croît avec la puissance. En lob : la cloche qui monte à lob0 au-dessus de son départ ou de son arrivée, et retombe sous la barre (arriveeLobHB).
    //  À rebond : droit vers le sol, puis le rebond (il garde rebH de sa vitesse horizontale, rend rebE de sa vitesse verticale).
    const tirHB = (s, x, c, p, genre) => {
      const o = mainHB(s, genre, x), g = RHB.g;
      if (genre === "rebond") {
        const yb = borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax), v = vitesseHB(p) * RHB.rebV, T1 = Math.hypot(x - o.x, yb - o.y, o.z) / v, a = versHB(o, x, yb, 0, T1);
        const b = segHB({ x, y: yb, z: 0 }, T1, a.vx * RHB.rebH, a.vy * RHB.rebH, -(a.vz - g * T1) * RHB.rebE);
        return { o, v, yb, tr: trajHB([a, b]), T: T1 + yb / -b.vy };
      }
      if (genre === "lob") {
        const ca = arriveeLobHB(c), som = Math.max(o.z, ca) + RHB.lob0, T = Math.sqrt(2 * (som - o.z) / g) + Math.sqrt(2 * (som - ca) / g), a = versHB(o, x, 0, ca, T);
        return { o, v: Math.hypot(a.vx, a.vy, a.vz), tr: trajHB([a]), T };
      }
      const v = vitesseHB(p), T = Math.hypot(x - o.x, o.y, c - o.z) / v;
      return { o, v, tr: trajHB([versHB(o, x, 0, c, T)]), T };
    };
    // Le mur : le premier défenseur que le ballon touche (corps sous les épaules, bras levés au-dessus), ou rien.
    const murHB = (s, w) => {
      for (let i = 0; i < s.mur.length; i++) {
        const m = s.mur[i], t = w.tr.quand(m.y); if (t === null) continue;
        const q = w.tr.pos(t), l = (q.z > RHB.epaule ? RHB.demi : RHB.demiBas) + RHB.rb;
        if (Math.abs(q.x - m.x) < l && q.z < m.haut + RHB.rb) return { i, t };
      }
      return null;
    };
    // Le gardien : sa portée de côté croît après son temps de réaction ; il ne touche rien au-dessus de hautG, perd un peu au ras du sol, lit
    //  plus tard un ballon qui a rebondi devant lui ; face au lob, il recule vers sa ligne : la rencontre se fait là où ils se croisent.
    const gardienHB = (s, w, genre) => {
      const g = s.gk, n = s.niveau, tr = RHB.tr0 - RHB.trN * n + (genre === "lob" ? RHB.trLob : 0);
      let yk = g.y, t = w.tr.quand(yk);
      if (genre === "lob") for (let k = 0; k < 6 && t !== null; k++) { yk = Math.max(0.05, g.y - RHB.recul * Math.max(0, t - tr)); t = w.tr.quand(yk); }
      if (t === null) return null;
      const k = w.tr.pos(t), reb = w.tr.segs.length > 1 && t >= w.tr.segs[1].t0;
      const hg = g.garde === "haute", zb = hg ? RHB.zBasH : RHB.zBas;
      const portee = RHB.R0 + RHB.RN * n + (RHB.vd0 + RHB.vdN * n) * Math.max(0, t - tr - (reb ? RHB.trReb : 0)) - (hg ? 0 : RHB.haut * Math.max(0, k.z - 1.3)) - (hg ? RHB.basH : RHB.bas) * Math.max(0, zb - k.z) / zb;
      return { k, t, yk, portee, trk: tr + (reb ? RHB.trReb : 0), prend: Math.abs(k.x - g.x) <= portee + RHB.rb && k.z <= RHB.hautG + RHB.rb };
    };
    // Ce que donnerait un tir visé en (x, c) à la puissance p (genre : celui du moment, sauf s'il est donné), tout de suite : contré par le
    //  mur, hors cadre, sur le cadre, arrêté, ou but. xa, za : là où le ballon passe le plan du but.
    const issueHB = (s, x, c, p, genre) => {
      genre = genre || genreHB(s, c, p);
      const w = tirHB(s, x, c, p, genre), e = w.tr.pos(w.T), rb = RHB.rb, g = s.gk;
      const r = { genre, ax: x, c, p, v: w.v, T: w.T, o: w.o, tr: w.tr, yb: w.yb, xa: e.x, za: Math.max(rb, e.z), type: "but", fin: w.T };
      const mu = murHB(s, w); if (mu) { r.type = "contre"; r.qui = mu.i; r.fin = mu.t; return r; }
      const ex = Math.abs(r.xa) - HB_L, ez = r.za - HB_HT;
      if (ex > rb || ez > rb) { r.type = ex > rb ? "cote" : "dessus"; return r; }
      if (ex > -rb || ez > -rb) { r.type = ex > -rb ? "poteau" : "barre"; return r; }
      const gk = gardienHB(s, w, genre);
      if (gk) { r.pk = gk.k; r.yk = gk.yk; r.tk = gk.t; r.portee = gk.portee; r.trk = gk.trk; if (gk.prend) { r.type = "arret"; r.fin = gk.t; return r; } }
      // Le placement : loin du centre, haut. La lucarne : le coin haut. La feinte : le gardien parti de l'autre côté.
      r.coin = 0.6 * borne((Math.abs(r.xa) - 0.45) / 0.9, 0, 1) + 0.4 * borne((r.za - 0.9) / 0.95, 0, 1);
      r.lucarne = Math.abs(r.xa) > 1.1 && r.za > 1.55;
      r.feinte = !!gk && Math.abs(g.x - g.x0) >= 0.25 && (gk.k.x - g.x) * (g.x - g.x0) < 0;
      return r;
    };
    // L'ombre du mur : les points visés que le mur contrerait pour le tir qui partirait maintenant, dans la cage (genre du moment) et au sol
    //  (tir à rebond). Une grille de cases : [x, c] de leur centre.
    const HB_OX = Array.from({ length: 23 }, (_, i) => -1.65 + i * 0.15), HB_OC = Array.from({ length: 14 }, (_, i) => 0.075 + i * 0.15).concat(Array.from({ length: 8 }, (_, i) => -0.075 - i * 0.15));
    const ombreHB = s => {
      const l = [];
      if (s.mur.length) for (const x of HB_OX) for (const c of HB_OC) if (murHB(s, tirHB(s, x, c, s.p, genreHB(s, c)))) l.push([x, c]);
      return l;
    };
    const gainHB = (s, r) => {
      const pt = RHB.pts, sept = s.type === "sept", tir = r.genre === "lob" ? pt.lob : pt.force * r.p + (r.genre === "rebond" ? pt.rebond : 0);
      return Math.round((pt.but + pt.coin * r.coin + tir + pt.elan * (sept ? 0.5 : s.q) + (r.lucarne ? pt.lucarne : 0) + (r.feinte ? pt.feinte : 0)) * (sept ? RHB.sept : 1) * (1 + RHB.serie * Math.min(s.serie, RHB.seriemax)));
    };
    // Une nouvelle attaque : la passe, puis l'élan (ou le coup de sifflet du jet de sept mètres).
    const attaqueHB = s => {
      const sept = s.septDu, n = s.niveau = niveauHB(s);
      s.septDu = false; s.n++; s.attaques++; s.type = sept ? "sept" : "neuf"; s.phase = "passe"; s.tp = 0; s.res = null; s.lache = false; s.q = 0; s.p = 0; s.tau = 0; s.ta = 0; s.gain = 0;
      s.ph = [s.h() * 6.283, s.h() * 6.283];
      if (sept) { s.septs++; s.poste = 0; s.tireur = { x: 0, y: RHB.y7, z: 0 }; s.mur = []; const av = s.h() < RHB.sort7; s.gk = { x: 0, x0: 0, y: av ? RHB.gy7 : RHB.gy, sens: 0, sorti: av, garde: "mi" }; }   // au jet de 7 m, il avance une fois sur deux
      else {
        s.poste = Math.floor(s.h() * 3) - 1;
        const xs = s.poste * RHB.aile, c = xs * 0.73 + (s.h() - 0.5) * RHB.decal, nb = n < RHB.trois ? 2 : 3, base = RHB.base0 + RHB.baseN * n;
        s.tireur = { x: xs * 1.12, y: RHB.y0, z: 0 };
        s.mur = []; for (let i = 0; i < nb; i++) {
          const x0 = c + (i - (nb - 1) / 2) * RHB.ecart, hj = (RHB.saut0 + RHB.sautN * n) * (0.7 + 0.6 * s.h());
          s.mur.push({ x0, x: x0, y: zoneHB(x0) + 0.35, z: 0, haut: base, amp: RHB.glisseN * n * (0.6 + 0.8 * s.h()), w: 4 + 3 * s.h(), ph: s.h() * 6.283, react: Math.max(0.03, RHB.react0 - RHB.reactN * n + (s.h() - 0.5) * 0.12), vj: Math.sqrt(2 * RHB.g * hj) });
        }
        const sort = s.h() < RHB.sortie0 + RHB.sortieN * n, gy = sort ? RHB.gyS0 + RHB.gyS1 * s.h() : RHB.gy;   // il sort parfois de sa ligne : le lob s'ouvre
        const garde = !sort && s.h() < RHB.garde0 + RHB.gardeN * n ? "haute" : "mi";                 // ou il lève les bras : le bas s'ouvre
        s.gk = { x: xs * 0.1, x0: xs * 0.1, y: gy, sens: 0, sorti: sort, garde };
      }
      s.cx = s.ax = s.gk.x0; s.cz = s.az = 1;
    };
    const fauteHB = (s, motif) => { s.res = { type: motif }; s.serie = 0; s.phase = "verdict"; s.tp = 0; s.lache = false; s.journal.push({ n: s.n, type: s.type, res: motif }); };
    const tirerHB = s => { s.res = issueHB(s, s.ax, s.az, s.p); s.bt = 0; s.phase = "vol"; s.tp = 0; s.tirs++; s.lache = false; };
    const conclureHB = s => {
      const r = s.res;
      if (r.type === "but") {
        s.gain = gainHB(s, r); s.points += s.gain; s.buts++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); if (r.genre !== "lob") s.vmax = Math.max(s.vmax, Math.round(r.v * 3.6));
        if (r.lucarne) s.lucarnes++; if (r.feinte) s.feintes++; if (r.genre === "lob") s.lobs++; if (r.genre === "rebond") s.rebonds++;
        if (s.serie % RHB.serie7 === 0) s.septDu = true;
      } else s.serie = 0;
      s.phase = "verdict"; s.tp = 0;
      s.journal.push({ n: s.n, type: s.type, genre: r.genre, res: r.type, gain: s.gain, p: +r.p.toFixed(2), q: +s.q.toFixed(2) });
    };
    // Le joueur appuie : il lance le chrono (fiche), décolle (élan) ou arme son bras (jet de sept mètres).
    function appuiHB(s) {
      if (s.fini) return false;
      if (s.phase === "fiche") { if (s.tp < RHB.ficheMin) return false; attaqueHB(s); return true; }
      if (s.phase === "elan" && s.tp >= 0.1) {
        s.q = Math.max(0, 1 - Math.abs(s.tp - 3 * RHB.pas) / RHB.fenE); s.vz = Math.sqrt(2 * RHB.g * (RHB.h0 + (RHB.h1 - RHB.h0) * s.q));
        s.phase = "air"; s.tp = 0; s.tau = 0; s.lache = false; return true;
      }
      if (s.phase === "sept" && s.tp >= RHB.siffle) { s.phase = "arme"; s.ta = 0; s.lache = false; return true; }
      return false;
    }
    // Le joueur relâche : le tir part (dès que le bras est armé).
    function relacheHB(s) { if (s.fini || s.phase !== "air" && s.phase !== "arme") return false; s.lache = true; return true; }
    // La puissance du tir s'il partait maintenant : en suspension, entière au sommet du saut ; au jet de sept mètres, une jauge en va-et-vient.
    const puissanceHB = s => { if (s.phase === "arme") { const u = s.ta / RHB.per7 % 1; return u < 0.5 ? u * 2 : 2 - u * 2; } const ts = sommetHB(s); return Math.max(0, 1 - Math.abs(s.tau - ts) / (RHB.fenP * ts)); };
    // Le viseur (commandé en cx, cz ; il flotte un peu) et le gardien, qui se décale vers le côté visé. dg : le temps qui passe pour le gardien.
    const viserHB = (s, dt, dg) => {
      const n = s.niveau, g = s.gk, sept = s.type === "sept";
      s.cx = borne(s.cx + s.kx * RHB.clavier * dt, -2.1, 2.1); s.cz = borne(s.cz + s.kz * RHB.clavier * dt, -RHB.rebMax / RHB.rebY, 2.5);
      const A = RHB.houle0 + RHB.houleN * n + (sept ? 0 : RHB.houleE * (1 - s.q));
      s.ax = s.cx + A * Math.sin(5.1 * s.tp + s.ph[0]); s.az = s.cz + 0.6 * A * Math.sin(6.7 * s.tp + s.ph[1]);
      s.az = s.cz < 0 ? Math.min(-0.01, s.az) : Math.max(0, s.az);                                   // le flottement ne change pas le genre du tir
      const o = mainHB(s), uk = (o.y - g.y) / o.y, vise = o.x + (s.ax - o.x) * uk, but = borne(g.x0 + (sept ? RHB.suit7 : RHB.suit0 + RHB.suitN * n) * (vise - g.x0), -RHB.gmax, RHB.gmax);
      // Il se déplace en pas chassés : il accélère (gacc), ne dépasse pas sa vitesse, ralentit en approchant de sa place (gk : raideur).
      const vm = RHB.gv0 + RHB.gvN * n, voulu = borne((but - g.x) * RHB.gk, -vm, vm); g.v = (g.v || 0) + borne(voulu - (g.v || 0), -RHB.gacc * dg, RHB.gacc * dg);
      const dx = g.v * dg;
      g.x += dx; if (Math.abs(dx) > 1e-6) g.sens = Math.sign(dx);
    };
    function unPasHB(s, duree) {
      const dt = HB_PAS; s.tp += dt;
      if (s.phase === "fiche") { if (s.tp >= RHB.ficheMax) attaqueHB(s); return; }                  // chrono en pause
      s.t += dt;
      const ph = s.phase, J = s.tireur;
      if (ph === "passe") { if (s.tp >= RHB.passe) { s.phase = s.type === "sept" ? "sept" : "elan"; s.tp = 0; } }
      else if (ph === "elan") {
        const u = Math.min(1, s.tp / (3 * RHB.pas)); J.y = RHB.y0 + (RHB.y3 - RHB.y0) * u; J.x = s.poste * RHB.aile * (1.12 - 0.12 * u);
        if (s.tp > 3 * RHB.pas + RHB.tolE) fauteHB(s, "marcher");                                    // un quatrième appui
      } else if (ph === "air") {
        const d = dt * RHB.ralenti, base = RHB.base0 + RHB.baseN * s.niveau; s.tau += d;
        J.z = Math.max(0, s.vz * s.tau - 0.5 * RHB.g * s.tau * s.tau); J.y -= RHB.court * d;
        for (const m of s.mur) { const tj = s.tau - m.react; m.z = tj > 0 ? Math.max(0, m.vj * tj - 0.5 * RHB.g * tj * tj) : 0; m.x = m.x0 + m.amp * Math.sin(m.w * s.tau + m.ph); m.haut = base + m.z; }
        viserHB(s, dt, d); s.p = puissanceHB(s);
        if (s.lache && s.tau >= RHB.armeMin) tirerHB(s);
        else if (J.z <= 0 && s.tau > sommetHB(s)) fauteHB(s, "retombe");                              // retombé ballon en main
      } else if (ph === "sept") { if (s.tp > RHB.siffle + RHB.delai7) fauteHB(s, "trois"); }
      else if (ph === "arme") {
        s.ta += dt; viserHB(s, dt, dt * RHB.gv7); s.p = puissanceHB(s);
        if (s.lache && s.ta >= 0.12) tirerHB(s); else if (s.tp > RHB.siffle + RHB.delai7) fauteHB(s, "trois");
      } else if (ph === "vol") { s.bt += dt; if (s.bt >= s.res.fin) conclureHB(s); }
      else if (ph === "verdict") { if (s.tp >= (s.res.type === "but" ? RHB.bon : RHB.rate)) { if (s.t >= duree) s.fini = true; else attaqueHB(s); } }
    }
    // Pas fixe : la simulation avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasHandball = (s, dt, duree) => { s.acc += dt; while (s.acc >= HB_PAS && !s.fini) { s.acc -= HB_PAS; unPasHB(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteHandball = s => RHB.seuils.filter(p => s.points >= p).length;
    const brutHandball = s => Math.min(RHB.plafond, Math.round(s.points));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const HB_H = 540;
    const handball = (el, opt) => {
      const duree = opt.duree || 90, { cv, ctx, liberer } = monter(el, HB_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le tir en suspension, un jeu de handball. Le tireur prend trois appuis d'élan : appuyez et tenez (doigt, clic ou Espace) au troisième appui pour sauter. En l'air, visez en glissant le doigt ou la souris, ou avec les flèches, hors de l'ombre du mur de défenseurs et loin du gardien, puis relâchez. Trois tirs : relâché au sommet du saut, tir en force ; viseur glissé au-dessus de la barre, un lob par-dessus le gardien ; viseur posé au sol devant le but, un tir à rebond. Trois buts d'affilée donnent un jet de sept mètres : appuyez, visez, relâchez en moins de trois secondes.");
      const s = creerHandball(opt.graine || 1 + Math.floor(Math.random() * 2e9)), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      let fond = null, cage = null, foule = null, ruban = null, motif = null;
      const logo = new Image(); logo.onload = () => { fond = null; ruban = null; cage = null; }; logo.src = opt.logo || api._logo;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", GAIN = 0.027;                                        // GAIN : mètres de viseur par pixel de glissé
      // La salle est vue de derrière le tireur et de haut : le but en haut de l'écran, le terrain qui descend vers nous.
      // E : pixels par mètre à la distance y du but ; PY : hauteur à l'écran du sol ; KZ : part des hauteurs qu'on voit sous cet angle.
      const KZ = 0.85, E = y => 56 + y, PY = y => 190 + 20.3 * y + 0.22 * y * y, PX = (x, y) => 180 + x * E(y), PZ = (y, z) => PY(y) - z * KZ * E(y);
      const lerp = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
      const YM = PY(-3), Y_TRIB = 39, H_TRIB = 53;                                                   // pied du mur du fond ; bande des tribunes
      let clos = false, minuterie = 0, tv = 0, doigt = null, ref = null, depart = null, vuPhase = "", vuPas = -1, zVu = 0, secousse = -9, eclair = -9, premierSept = true, joie = 0, gxVu = 0, pasG = 0, vitG = 0, sortiesVues = 0, gardesVues = 0;
      const touches = { g: false, d: false, h: false, b: false }, confs = [], pous = [], trainee = [], flashs = [];
      const confettis = n => { if (calme) return; const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: 40 - Math.random() * 50, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const nuage = (x, y, n) => { if (calme) return; for (let i = 0; i < n && pous.length < 40; i++) pous.push({ x: x + (Math.random() - 0.5) * 12, y, vx: (Math.random() - 0.5) * 44, vy: -8 - Math.random() * 18, t: 0, r: 1.6 + Math.random() * 2.4 }); };
      /* Les commandes : appuyer pour sauter, glisser (doigt posé) pour viser, relâcher pour tirer. Au clavier : Espace et les flèches. */
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * HB_H]; };
      const enVisee = () => s.phase === "air" || s.phase === "arme";
      const presser = () => { if (clos) return; const ph = s.phase; if (appuiHB(s)) vib(ph === "fiche" ? "ok" : "tic"); };
      const lacher = () => { if (!clos) relacheHB(s); };
      const CZMIN = -RHB.rebMax / RHB.rebY;
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {} presser(); ref = pos(e); depart = [s.cx, s.cz]; };
      const glisse = e => { if (doigt !== e.pointerId || !ref || !enVisee()) return; const p = pos(e); s.cx = borne(depart[0] + (p[0] - ref[0]) * GAIN, -2.1, 2.1); s.cz = borne(depart[1] - (p[1] - ref[1]) * GAIN, CZMIN, 2.5); };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; ref = null; lacher(); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIRE = { " ": 1, Spacebar: 1, Enter: 1 }, FLECHES = { ArrowLeft: "g", ArrowRight: "d", ArrowUp: "h", ArrowDown: "b" };
      const fleches = () => { s.kx = (touches.d ? 1 : 0) - (touches.g ? 1 : 0); s.kz = (touches.h ? 1 : 0) - (touches.b ? 1 : 0); };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIRE) { e.preventDefault(); if (!e.repeat) presser(); }
        else if (FLECHES[e.key]) { e.preventDefault(); touches[FLECHES[e.key]] = true; fleches(); }
      };
      const relacheT = e => { if (e.key in TIRE) lacher(); else if (FLECHES[e.key]) { touches[FLECHES[e.key]] = false; fleches(); } };
      const perdu = () => { for (const k in touches) touches[k] = false; fleches(); lacher(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 3; c.height = h * 3; const g = c.getContext("2d"); g.scale(3, 3); return [c, g]; };
      const suite = g0 => { let a = g0; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const neufM = x => Math.abs(x) <= HB_L ? 9 : Math.sqrt(Math.max(0, 81 - Math.pow(Math.abs(x) - HB_L, 2)));   // la ligne de jet franc, à 9 m
      const TEINTES = ["#5B4A9C", "#7A63C9", "#3E9B76", "#C96A3A", "#B98FB0", "#6FA3C4", "#C9B657", "#8C8A9E", "#D8402B", "#E9E3F5"], PEAUX = ["#F3D2B3", "#E2B48F", "#C8946B", "#8E5F42", "#F6DFC8"], CHEV = ["#2A1A55", "#3B2412", "#5A3A1E", "#1A1030", "#8A6A3A", "#B9B4C9"];
      // Le public, sur son calque, quatre rangs en gradins (du fond, petit et dans la pénombre, vers nous) : écharpes, charlottes, bonnets de Noël.
      // Il est dessiné en tranches qui sautent quand un but est marqué.
      function peindreFoule() {
        const [c, g] = calque(W, H_TRIB), h = suite(77);
        g.fillStyle = "#24106A"; g.fillRect(0, 0, W, H_TRIB);
        for (let r = 0; r < 4; r++) {
          const k = 0.8 + r * 0.08, y = 7 + r * 12.4;
          g.fillStyle = r % 2 ? "#2F1A7E" : "#3A2390"; g.fillRect(0, y + 6 * k, W, 13);
          g.fillStyle = "rgba(255,251,242,.1)"; g.fillRect(0, y + 6 * k, W, 1);
          const pasX = 14.6 * k;
          for (let x = -5 + (r % 2) * pasX / 2; x < W + 8; x += pasX) {
            const xx = x + (h() - 0.5) * 3, yy = y + (h() - 0.5) * 2, t = TEINTES[Math.floor(h() * TEINTES.length)];
            if (h() < 0.12) { g.strokeStyle = t; g.lineWidth = 2.6 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(xx - 4 * k, yy + 5 * k); g.lineTo(xx - 7.5 * k, yy - 4.5 * k); g.moveTo(xx + 4 * k, yy + 5 * k); g.lineTo(xx + 7.5 * k, yy - 4.5 * k); g.stroke(); g.fillStyle = PEAUX[0]; for (const c2 of [-1, 1]) { g.beginPath(); g.arc(xx + c2 * 7.5 * k, yy - 5 * k, 1.6 * k, 0, 6.3); g.fill(); } }
            g.fillStyle = t; g.beginPath(); g.roundRect(xx - 5.8 * k, yy + 3.2 * k, 11.6 * k, 12 * k, 3.6 * k); g.fill();
            g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.roundRect(xx - 5.8 * k, yy + 3.2 * k, 4 * k, 12 * k, [3.6 * k, 0, 0, 3.6 * k]); g.fill();
            if (h() < 0.2) { g.fillStyle = h() < 0.5 ? Y : O; g.fillRect(xx - 5.2 * k, yy + 4.2 * k, 10.4 * k, 2.4 * k); }   // l'écharpe
            g.fillStyle = PEAUX[Math.floor(h() * PEAUX.length)]; g.beginPath(); g.arc(xx, yy, 3.9 * k, 0, 6.3); g.fill();
            const ch = h();
            if (ch < 0.28) { g.fillStyle = B; g.beginPath(); g.arc(xx, yy - 0.6 * k, 4.2 * k, Math.PI, 0); g.fill(); }                                // la charlotte
            else if (ch < 0.36) { g.fillStyle = R; g.beginPath(); g.moveTo(xx - 4.2 * k, yy - 1.4 * k); g.lineTo(xx + 4.2 * k, yy - 1.4 * k); g.lineTo(xx + 5.5 * k, yy - 8 * k); g.closePath(); g.fill(); g.fillStyle = C; g.fillRect(xx - 4.4 * k, yy - 2.4 * k, 8.8 * k, 1.8 * k); g.beginPath(); g.arc(xx + 5.5 * k, yy - 8 * k, 1.5 * k, 0, 6.3); g.fill(); }   // le bonnet de Noël
            else if (ch < 0.8) { g.fillStyle = CHEV[Math.floor(h() * CHEV.length)]; g.beginPath(); g.arc(xx, yy - 0.8 * k, 4 * k, Math.PI * 1.05, Math.PI * 1.95); g.fill(); }
          }
          g.fillStyle = "rgba(13,2,40,.14)"; g.fillRect(0, 0, W, y + 18);                                 // chaque rang assombrit ceux du fond
        }
        return c;
      }
      // Les panneaux lumineux du bord de terrain : un long ruban de messages, peint une fois, qui défile ; une version dorée pour les buts.
      const PANNEAUX = [["AGITER AVANT EMPLOI", O, C], ["LOT 2026", Y, N], ["SCELLÉ GARANTI", G, C], ["LIBÉRÉ CONFORME", P, N]], HP = YM - 92;
      function peindreRuban() {
        const [c, g] = calque(W * 3, HP * 2);
        for (let j = 0; j < 2; j++) {
          const y0 = j * HP;
          for (let i = 0; i < 12; i++) {
            const x = i * 90, p = j ? [i % 2 ? "BUT !" : "LOT LIBÉRÉ", i % 2 ? Y : C, NUIT] : PANNEAUX[i % 4];
            g.fillStyle = j ? (i % 2 ? "#1C0C55" : "#2A1470") : p[1]; g.fillRect(x, y0, 90, HP);
            const d = g.createLinearGradient(0, y0, 0, y0 + HP); d.addColorStop(0, "rgba(255,255,255,.2)"); d.addColorStop(0.5, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.25)"); g.fillStyle = d; g.fillRect(x, y0, 90, HP);
            texte(g, p[0], x + 45, y0 + HP / 2, p[0].length > 12 ? 7.6 : 10, j ? (i % 2 ? Y : C) : p[2]);
            if (!j && i % 4 === 1 && logo.complete && logo.naturalWidth) g.drawImage(logo, x + 4, y0 + HP / 2 - 9, 18, 18);
            g.fillStyle = "rgba(13,2,40,.55)"; g.fillRect(x + 89, y0, 1, HP);
          }
          g.fillStyle = "rgba(13,2,40,.22)"; for (let y = y0; y < y0 + HP; y += 1.6) g.fillRect(0, y, W * 3, 0.5);   // les lignes de diodes
        }
        return c;
      }
      // Le fond fixe, peint une fois pour toutes sur un calque : mur du fond, terrain (zone, lignes, reflets des projecteurs). La cage a le sien.
      function peindreFond() {
        const [c, g] = calque(W, HB_H), h = suite(2026);
        let d = g.createLinearGradient(0, 36, 0, 92); d.addColorStop(0, NUIT); d.addColorStop(1, "#2B1470"); g.fillStyle = d; g.fillRect(0, 0, W, 92);
        g.fillStyle = "#0E0530"; g.fillRect(0, 89, W, YM - 89);
        // Le terrain : un sol synthétique bleu, la zone ocre, des grains, les reflets allongés des projecteurs du toit.
        d = g.createLinearGradient(0, YM, 0, HB_H); d.addColorStop(0, "#4F8FBE"); d.addColorStop(0.3, "#79B6DE"); d.addColorStop(1, "#5E9FCF"); g.fillStyle = d; g.fillRect(0, YM, W, HB_H - YM);
        const tracer = f => { g.beginPath(); for (let i = 0; i <= 64; i++) { const x = -8 + i * 0.25, y = f(x); i ? g.lineTo(PX(x, y), PY(y)) : g.moveTo(PX(x, y), PY(y)); } };
        tracer(zoneHB); g.lineTo(W + 20, YM); g.lineTo(-20, YM); g.closePath(); d = g.createLinearGradient(0, PY(0), 0, PY(6)); d.addColorStop(0, "#E2C775"); d.addColorStop(1, "#F3E2A6"); g.fillStyle = d; g.fill();
        for (let i = 0; i < 900; i++) { g.fillStyle = h() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(13,2,40,.05)"; g.fillRect(h() * W, YM + h() * (HB_H - YM), 1.2, 0.8); }
        for (const x of [62, 180, 298]) { d = g.createRadialGradient(x, 0, 0, x, 0, 1); d.addColorStop(0, "rgba(255,255,255,.26)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.save(); g.translate(x, 228); g.scale(26, 92); g.translate(-x, 0); g.fillStyle = d; g.beginPath(); g.arc(x, 0, 1, 0, 6.3); g.fill(); g.restore(); }
        d = g.createRadialGradient(180, 300, 20, 180, 300, 260); d.addColorStop(0, "rgba(255,255,255,.14)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, YM, W, HB_H - YM);
        if (logo.complete && logo.naturalWidth) { g.save(); g.globalAlpha = 0.22; g.translate(180, PY(11.2)); g.scale(1, 0.5); g.drawImage(logo, -46, -46, 92, 92); g.restore(); }
        g.strokeStyle = C; g.lineWidth = 2.6; g.lineJoin = "round"; g.lineCap = "round";
        g.beginPath(); g.moveTo(0, PY(0)); g.lineTo(W, PY(0)); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.moveTo(PX(-HB_L, 0), PY(0)); g.lineTo(PX(HB_L, 0), PY(0)); g.stroke(); g.lineWidth = 2.6;
        tracer(zoneHB); g.stroke();
        g.setLineDash([9, 7]); tracer(neufM); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(PX(-0.5, 7), PY(7)); g.lineTo(PX(0.5, 7), PY(7)); g.moveTo(PX(-0.12, 4), PY(4)); g.lineTo(PX(0.12, 4), PY(4)); g.stroke();
        d = g.createLinearGradient(0, 430, 0, HB_H); d.addColorStop(0, "rgba(13,2,40,0)"); d.addColorStop(1, "rgba(13,2,40,.3)"); g.fillStyle = d; g.fillRect(0, 430, W, HB_H - 430);
        d = g.createLinearGradient(0, YM, 0, YM + 26); d.addColorStop(0, "rgba(13,2,40,.35)"); d.addColorStop(1, "rgba(13,2,40,0)"); g.fillStyle = d; g.fillRect(0, YM, W, 26);   // l'ombre du pied des panneaux
        return c;
      }
      // La cage, sur son propre calque transparent : dessinée après les panneaux et le tableau de score, elle passe devant eux.
      function peindreCage() {
        const [c, g] = calque(W, HB_H);
        let d;
        // La cage : l'ombre au sol, le filet (fond, toit, côtés), puis les poteaux et la barre, ronds et rayés.
        const q = (x, y, z) => [PX(x, y), PZ(y, z)], A = q(-HB_L, 0, 0), Bq = q(HB_L, 0, 0), Ah = q(-HB_L, 0, HB_HT), Bh = q(HB_L, 0, HB_HT), Af = q(-HB_L, -1, 0), Bf = q(HB_L, -1, 0), Afh = q(-HB_L, -0.5, HB_HT), Bfh = q(HB_L, -0.5, HB_HT);
        g.fillStyle = "rgba(13,2,40,.22)"; g.beginPath(); for (const p of [A, Bq, q(HB_L + 0.25, 0.35, 0), q(-HB_L + 0.25, 0.35, 0)]) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
        d = g.createLinearGradient(0, Afh[1], 0, Af[1]); d.addColorStop(0, "rgba(13,2,40,.5)"); d.addColorStop(1, "rgba(13,2,40,.28)"); g.fillStyle = d; g.beginPath(); for (const p of [A, Af, Afh, Bfh, Bf, Bq]) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,251,242,.45)"; g.lineWidth = 0.7;
        const maille = (a, b, c2, d2, nu, nv) => { g.beginPath(); for (let i = 0; i <= nu; i++) { const u = i / nu; g.moveTo(lerp(a[0], b[0], u), lerp(a[1], b[1], u)); g.lineTo(lerp(d2[0], c2[0], u), lerp(d2[1], c2[1], u)); } for (let i = 0; i <= nv; i++) { const u = i / nv; g.moveTo(lerp(a[0], d2[0], u), lerp(a[1], d2[1], u)); g.lineTo(lerp(b[0], c2[0], u), lerp(b[1], c2[1], u)); } g.stroke(); };
        maille(Afh, Bfh, Bf, Af, 18, 10); maille(Ah, Bh, Bfh, Afh, 18, 2); maille(Ah, Afh, Af, A, 3, 10); maille(Bh, Bfh, Bf, Bq, 3, 10);
        g.strokeStyle = "rgba(255,251,242,.8)"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(Af[0], Af[1]); g.lineTo(Afh[0], Afh[1]); g.lineTo(Bfh[0], Bfh[1]); g.lineTo(Bf[0], Bf[1]); g.stroke();   // les tubes du fond
        const raye = (a, b, n) => {
          g.lineCap = "butt"; g.strokeStyle = N; g.lineWidth = 7.6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          for (let i = 0; i < n; i++) { g.strokeStyle = i % 2 ? C : R; g.lineWidth = 4.8; g.beginPath(); g.moveTo(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)); g.lineTo(lerp(a[0], b[0], (i + 1) / n), lerp(a[1], b[1], (i + 1) / n)); g.stroke(); }
          const vx = b[1] - a[1], vy = a[0] - b[0], l = Math.hypot(vx, vy) || 1;                     // le reflet du tube, côté lumière
          g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a[0] - vx / l * 1.2, a[1] - vy / l * 1.2); g.lineTo(b[0] - vx / l * 1.2, b[1] - vy / l * 1.2); g.stroke();
        };
        raye(A, Ah, 8); raye(Bq, Bh, 8); raye([Ah[0] - 3.8, Ah[1]], [Bh[0] + 3.8, Bh[1]], 13);
        return c;
      }
      // Les sept segments du tableau de score : un chiffre allumé sur ses segments éteints.
      const SEG = ["1111110", "0110000", "1101101", "1111001", "0110011", "1011011", "1011111", "1110000", "1111111", "1111011"];
      const chiffre = (x, y, w, h, n, coul) => {
        const e = Math.max(1.1, h * 0.13), m = h / 2, S = [[x + e, y, w - 2 * e, e], [x + w - e, y + e, e, m - e * 1.5], [x + w - e, y + m + e / 2, e, m - e * 1.5], [x + e, y + h - e, w - 2 * e, e], [x, y + m + e / 2, e, m - e * 1.5], [x, y + e, e, m - e * 1.5], [x + e, y + m - e / 2, w - 2 * e, e]], on = SEG[n] || "0000000";
        for (let i = 0; i < 7; i++) { ctx.fillStyle = on[i] === "1" ? coul : "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(S[i][0], S[i][1], S[i][2], S[i][3], e / 2); ctx.fill(); }
      };
      // Le tableau de score, suspendu au-dessus des tribunes : PHARMA contre DÉFENSE (arrêts, contres et fautes), le chrono qui reste.
      function tableauScore() {
        const x0 = 112, y0 = 41, l = 136, h = 46, def = s.journal.length - s.buts, reste = Math.max(0, Math.ceil(duree - s.t)), fete = joie > 0 && !calme;
        ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 18, 34); ctx.lineTo(x0 + 18, y0); ctx.moveTo(x0 + l - 18, 34); ctx.lineTo(x0 + l - 18, y0); ctx.stroke();
        ctx.fillStyle = "rgba(13,2,40,.35)"; ctx.beginPath(); ctx.roundRect(x0 + 2, y0 + 3, l, h, 6); ctx.fill();
        ctx.fillStyle = "#08031C"; ctx.strokeStyle = "#4A3A8C"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x0, y0, l, h, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(x0 + 2, y0 + 2, l - 4, 9, [4, 4, 0, 0]); ctx.fill();
        texte(ctx, "PHARMA", x0 + 24, y0 + 9, 6.6, C); texte(ctx, "DÉFENSE", x0 + l - 24, y0 + 9, 6.6, C);
        const a = Math.floor(s.buts / 10) % 10, b = s.buts % 10, c2 = Math.floor(def / 10) % 10, d = def % 10, ja = fete && Math.floor(tv * 8) % 2 ? C : Y;
        chiffre(x0 + 10, y0 + 15, 11, 21, a, ja); chiffre(x0 + 24, y0 + 15, 11, 21, b, ja);
        chiffre(x0 + l - 37, y0 + 15, 11, 21, c2, O); chiffre(x0 + l - 23, y0 + 15, 11, 21, d, O);
        const mn = Math.floor(reste / 60), sc = reste % 60, ch = reste <= 10 ? R : "#7FE3A8";
        chiffre(x0 + 50, y0 + 7, 7, 13, mn, ch); ctx.fillStyle = ch; ctx.fillRect(x0 + 59.5, y0 + 10, 1.6, 1.6); ctx.fillRect(x0 + 59.5, y0 + 15, 1.6, 1.6);
        chiffre(x0 + 63, y0 + 7, 7, 13, Math.floor(sc / 10), ch); chiffre(x0 + 72, y0 + 7, 7, 13, sc % 10, ch);
        const msg = fete ? "BUT !" : s.type === "sept" && s.phase !== "verdict" ? "JET DE 7 M" : "DÉF. " + (s.niveau + 1) + "/" + (RHB.nmax + 1);
        ctx.fillStyle = fete ? Y : "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x0 + 46, y0 + 25, 44, 14, 3); ctx.fill();
        texte(ctx, msg, x0 + 68, y0 + 32.5, msg.length > 7 ? 6.2 : 7.6, fete ? N : msg[0] === "J" && Math.floor(tv * 3) % 2 ? Y : C);
      }
      const membre = (pts, large, coul, reflet) => {
        for (const [w, c] of [[large + 5, N], [large, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
        if (reflet !== false) { ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = large * 0.28; ctx.beginPath(); ctx.moveTo(pts[0][0] - large * 0.22, pts[0][1] - large * 0.1); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - large * 0.22, pts[i][1] - large * 0.1); ctx.stroke(); }
      };
      // Le coude ou le genou : l'articulation entre deux segments de longueur l, tournée vers le côté « cote », plutôt vers le bas si « bas » est positif.
      const pli = (ax, ay, bx, by, l, cote, bas) => {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, a = Math.min(d, 2 * l - 0.01) / 2, hh = Math.sqrt(Math.max(0, l * l - a * a)), ux = dx / d, uy = dy / d;
        const p = [ax + ux * a - uy * hh, ay + uy * a + ux * hh], q = [ax + ux * a + uy * hh, ay + uy * a - ux * hh];
        return p[0] * cote + p[1] * bas >= q[0] * cote + q[1] * bas ? p : q;
      };
      // Le ballon : il porte le logo de l'unité (demande du pharmacien, 9 décembre) ; sans l'image, cuir clair et coutures. r : rayon, a : rotation, e : épaisseur du trait.
      const ballon = (x, y, r, a, e) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = "#FFF6DC"; ctx.strokeStyle = N; ctx.lineWidth = e; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
        if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -r * 1.04, -r * 1.04, r * 2.08, r * 2.08); ctx.restore(); }
        else { ctx.save(); ctx.strokeStyle = O; ctx.lineWidth = e * 0.8; ctx.beginPath(); ctx.arc(-r * 0.9, 0, r, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 0.9, 0, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); ctx.restore(); }
        ctx.rotate(-a); const d = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); d.addColorStop(0, "rgba(255,255,255,.45)"); d.addColorStop(0.55, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.3)");
        ctx.fillStyle = d; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.stroke();
        ctx.restore();
      };
      // Un joueur, en centimètres, l'origine au sol sous le bassin (y négatif vers le haut), dessiné à l'échelle k.
      //  h : hauteur du bassin ; dx : épaules décalées ; pieds, mains : [[x, y] gauche, [x, y] droite] ; dos : vu de dos ; balle : main qui tient le ballon ;
      //  rot : corps basculé autour du bassin (plongeon) ; mine : calme, effort, joie, dépit ; maillot, short, bas (pantalon), manches (longues), coiffe, num, nom, encre.
      function perso(X, Yp, k, o) {
        ctx.save(); ctx.translate(X, Yp); ctx.scale(k, k);
        const hy = -(o.h || 96), peau = o.peau || PEAU;
        if (o.rot) { ctx.translate(0, hy); ctx.rotate(o.rot); ctx.translate(0, -hy); }
        const sx = o.dx || 0, sy = hy - 56, lim = (ax, ay, m, l) => { const dx = m[0] - ax, dy = m[1] - ay, d = Math.hypot(dx, dy); return d > l ? [ax + dx / d * l, ay + dy / d * l] : m; };   // un membre ne s'allonge pas
        for (const c of [-1, 1]) {
          const ax = c * 10, f0 = lim(ax, hy, [o.pieds[c < 0 ? 0 : 1][0], o.pieds[c < 0 ? 0 : 1][1] - 6], 91.5), f = [f0[0], f0[1] + 6];
          const gn = pli(ax, hy, f[0], f[1] - 6, 46, c, 0.3);
          membre([[ax, hy], gn, [f[0], f[1] - 6]], 12, o.bas || peau);
          membre([[ax, hy], [lerp(ax, gn[0], 0.6), lerp(hy, gn[1], 0.6)]], 15.5, o.bas || o.short, false);
          if (o.bas) { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(gn[0], gn[1], 6.5, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); }   // la genouillère du gardien
          else { membre([[lerp(gn[0], f[0], 0.55), lerp(gn[1], f[1] - 6, 0.55)], [f[0], f[1] - 6]], 12, C, false); ctx.strokeStyle = o.maillot; ctx.lineWidth = 3; ctx.beginPath(); const u = 0.62; ctx.moveTo(lerp(gn[0], f[0], u) - 6, lerp(gn[1], f[1] - 6, u)); ctx.lineTo(lerp(gn[0], f[0], u) + 6, lerp(gn[1], f[1] - 6, u)); ctx.stroke(); }
          ctx.fillStyle = o.chaussure || O; ctx.strokeStyle = N; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.roundRect(f[0] - 9, f[1] - 10, 18, 11, 4.5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = C; ctx.fillRect(f[0] - 8, f[1] - 2.2, 16, 1.6);                              // la semelle
        }
        // Le buste : maillot (ombré du côté opposé à la lumière), short à bandes.
        const torse = () => { ctx.beginPath(); ctx.moveTo(sx - 23, sy); ctx.quadraticCurveTo(sx, sy - 7, sx + 23, sy); ctx.lineTo(16.5, hy + 7); ctx.lineTo(-16.5, hy + 7); ctx.closePath(); };
        ctx.lineWidth = 4.4; ctx.strokeStyle = N; ctx.lineJoin = "round"; ctx.fillStyle = o.maillot; torse(); ctx.fill();
        const d = ctx.createLinearGradient(sx - 23, 0, sx + 23, 0); d.addColorStop(0, "rgba(255,255,255,.22)"); d.addColorStop(0.45, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.25)"); ctx.fillStyle = d; torse(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.short; ctx.beginPath(); ctx.roundRect(-17.5, hy - 6, 35, 15, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.encre || C; ctx.fillRect(-17.5, hy - 1, 3.5, 9); ctx.fillRect(14, hy - 1, 3.5, 9);
        if (o.nom) texte(ctx, o.nom, sx * 0.7, sy + 10, 8, o.encre || C);
        if (o.num) texte(ctx, o.num, sx * 0.7, sy + (o.nom ? 27 : 24), 25, o.encre || C);
        const tx = sx, ty = sy - 20 + (o.mine === "depit" ? 3 : 0);
        ctx.lineWidth = 4.4; ctx.strokeStyle = N; ctx.fillStyle = peau; ctx.beginPath(); ctx.roundRect(tx - 5.5, ty + 8, 11, 12, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 13.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.coiffe || B;
        if (o.dos) { ctx.beginPath(); ctx.arc(tx, ty - 1, 13.5, Math.PI * 0.88, Math.PI * 2.12); ctx.quadraticCurveTo(tx, ty + 10, tx - 12.6, ty + 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else {
          ctx.beginPath(); ctx.arc(tx, ty, 13.5, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(tx, ty - 9, tx - 13.3, ty - 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (o.bandeau) { ctx.fillStyle = o.bandeau; ctx.beginPath(); ctx.roundRect(tx - 13.6, ty - 6.5, 27.2, 4.4, 2); ctx.fill(); }
          ctx.fillStyle = N; ctx.lineWidth = 3.2; ctx.lineCap = "round";
          if (o.mine === "effort") { for (const c of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx + c * 2.6, ty - 0.2); ctx.lineTo(tx + c * 7.6, ty - 2.4); ctx.stroke(); } ctx.beginPath(); ctx.roundRect(tx - 3.6, ty + 4.8, 7.2, 4.4, 1.6); ctx.fill(); }
          else {
            const rg = o.regard || [0, 0]; for (const c of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + c * 5 + rg[0] * 1.8, ty + rg[1] * 1.4, 2, 0, 6.3); ctx.fill(); }
            ctx.beginPath();
            if (o.mine === "joie") ctx.arc(tx, ty + 4, 4.6, 0.15 * Math.PI, 0.85 * Math.PI); else if (o.mine === "depit") ctx.arc(tx, ty + 10, 4, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(tx - 3, ty + 6.4); ctx.lineTo(tx + 3, ty + 6.4); }
            ctx.stroke();
          }
        }
        for (const c of [-1, 1]) {
          const ax = sx + c * 21, m = lim(ax, sy + 4, o.mains[c < 0 ? 0 : 1], 61.5), cd = pli(ax, sy + 4, m[0], m[1], 31, c, o.coudes === undefined ? 0.7 : o.coudes);
          membre([[ax, sy + 4], cd, m], 9.5, o.manches ? o.maillot : peau);
          if (!o.manches) membre([[ax, sy + 4], [lerp(ax, cd[0], 0.5), lerp(sy + 4, cd[1], 0.5)]], 12.5, o.maillot, false);
          ctx.fillStyle = peau; ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(m[0], m[1], o.manches ? 7.2 : 6.4, 0, 6.3); ctx.fill(); ctx.stroke();
        }
        if (o.balle !== undefined) { const c = o.balle ? 1 : -1, m = lim(sx + c * 21, sy + 4, o.mains[o.balle], 61.5); ballon(m[0] + (o.deux ? -m[0] : 2), m[1] - (o.deux ? 2 : 10), 13, 0, 3.4); }
        ctx.restore();
      }
      const ombreSol = (x, y, l) => { ctx.fillStyle = "rgba(13,2,40,.24)"; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y) + 1.5, l * E(y) / 100, l * E(y) / 330, 0, 0, 6.3); ctx.fill(); };
      const echelle = y => KZ * E(y) / 100;                                                          // pixels par centimètre d'un joueur à la distance y
      // Le reflet sur le sol brillant : la même figure, retournée sous la ligne du sol (y à l'écran) et écrasée de moitié.
      const reflet = (yf, f) => { ctx.save(); ctx.globalAlpha = 0.13; ctx.translate(0, 1.5 * yf); ctx.scale(1, -0.5); f(); ctx.restore(); };
      const pastille = (t, x, y, px, fondP, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fondP; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      const GENRES = { force: "TIR EN FORCE", lob: "LOB", rebond: "REBOND" };
      const VERDICTS = { contre: ["Contré !", "Visez hors de l'ombre du mur"], arret: ["Arrêt du gardien", "Retenu en quarantaine : visez loin de lui"], poteau: ["Poteau !", "Hors tolérance, de peu"], barre: ["Barre !", "Hors tolérance, de peu"], cote: ["À côté", "Hors spécifications"], dessus: ["Au-dessus", "Léger surdosage"],
        marcher: ["Marcher !", "Sautez dès le troisième appui"], retombe: ["Retombé ballon en main", "Relâchez avant de toucher le sol"], trois: ["Trois secondes !", "Le jet de 7 m n'attend pas"] };
      const conseil = r => r.type === "arret" && r.genre === "lob" ? "Il a reculé à temps : lobez un gardien sorti" : r.type === "arret" && r.genre === "rebond" ? "Rebond lu : visez plus loin de lui" : r.type === "dessus" && r.genre === "rebond" ? "Rebond trop haut : posez le viseur plus près" : r.type === "dessus" && r.genre === "lob" ? "Lob trop long : visez plus bas dans la cage" : VERDICTS[r.type][1];
      const POSTES = ["Arrière gauche", "Demi-centre", "Arrière droit"];
      // Le tireur, vu de dos : maillot de l'unité, charlotte (on ne se refait pas). mir : rendre la fonction qui le dessine (pour son reflet).
      function tireur(mir) {
        const ph = s.phase, J = s.tireur, r = s.res, sept = s.type === "sept", o = { dos: true, maillot: V, short: N, num: "7", nom: "PHARMA", encre: Y, h: 96, pieds: [[-11, 0], [11, 0]], mains: [[-25, -100], [25, -100]], coiffe: B };
        let saut = 0;
        if (ph === "passe") { o.h = 92; o.mains = [[-13, -124], [13, -124]]; if (sept) { o.pieds = [[-15, 0], [15, 0]]; o.balle = 1; o.deux = true; } }
        else if (ph === "elan") {
          const u = s.tp / RHB.pas, k = Math.floor(u), f = u - k, leve = u < 3 ? Math.sin(f * Math.PI) * 26 : 0, gauche = k % 2 === 0;
          o.pieds = [[-11, gauche ? -leve : 0], [11, gauche ? 0 : -leve]]; o.h = u < 3 ? 93 + Math.sin(f * Math.PI) * 4 : 88; o.dx = gauche ? -2 : 2;
          o.mains = [[-27, -112 + (gauche ? -8 : 8) * Math.sin(f * Math.PI)], [24, -158]]; o.balle = 1;
        } else if (ph === "air") {
          o.pieds = [[-9, -3], [15, -36]]; o.mains = [[-34, -150 - 16 * doux(s.tau / 0.15)], [24, -208]]; o.dx = 3; o.balle = 1; o.coudes = -0.2;
          if (genreHB(s, s.az) === "rebond") { const c = s.ax >= J.x ? 1 : -1; o.mains = c > 0 ? [[-30, -176], [48, -148]] : [[-48, -148], [30, -176]]; o.balle = c > 0 ? 1 : 0; o.dx = 8 * c; o.coudes = 0.4; }   // bras bas, sur le côté
        }
        else if (ph === "sept") { o.pieds = [[-15, 0], [15, 0]]; o.mains = [[-10, -126], [10, -126]]; o.balle = 1; o.deux = true; }
        else if (ph === "arme") { o.pieds = [[-16, 0], [13, 0]]; o.mains = [[-28, -134], [24, -206]]; o.dx = 3; o.balle = 1; o.coudes = -0.2; }
        else if (ph === "vol" || ph === "verdict") {
          const depuis = ph === "vol" ? s.tp : 9, u = doux(depuis / 0.14), faute = r && !r.tr, lob = r && r.genre === "lob";
          if (faute) { o.mains = [[-22, -100], [22, -100]]; o.mine = "depit"; o.h = 94; o.balle = r.type === "trois" || r.type === "retombe" || r.type === "marcher" ? 1 : undefined; if (o.balle !== undefined) { o.mains = [[-10, -118], [10, -118]]; o.deux = true; } }
          else if (ph === "verdict" && r.type === "but") { o.mains = [[-31, -203], [31, -203]]; saut = calme ? 0 : Math.abs(Math.sin(s.tp * 9)) * 0.12 * Math.max(0, 1 - s.tp); }
          else if (ph === "verdict" && s.tp > 0.25) { o.mains = [[-21, -98], [21, -98]]; o.mine = "depit"; }
          else { o.mains = [[-31, -122], lob ? [lerp(24, 18, u), lerp(-208, -196, u)] : [lerp(24, 3, u), lerp(-208, -132, u)]]; o.dx = lerp(3, -3, u); if (zVu > 0.02) o.pieds = [[-10, -2], [12, -14]]; }
        }
        if (mir) return () => perso(PX(J.x, J.y), PZ(J.y, zVu + saut), echelle(J.y), o);
        ombreSol(J.x, J.y, 30);
        perso(PX(J.x, J.y), PZ(J.y, zVu + saut), echelle(J.y), o);
      }
      const NUMS = ["3", "5", "8"];
      function defenseur(m, i, mir) {
        const ph = s.phase, r = s.res, haut = ph === "air" || ph === "vol" || ph === "verdict" && r && r.type === "contre", k = echelle(m.y) * (RHB.base0 + RHB.baseN * s.niveau) / 2.16;
        const o = { maillot: O, short: "#3B2A7A", num: NUMS[i], encre: C, coiffe: CHEV[i + 1], h: 88, pieds: [[-17, 0], [17, 0]], mains: [[-33, -124], [33, -124]], mine: "calme" };
        let x = m.x, z = m.z;
        if (haut) { o.h = 96; o.pieds = z > 0.01 ? [[-10, -3], [10, -3]] : [[-13, 0], [13, 0]]; o.mains = [[-13, -209], [13, -209]]; o.mine = "effort"; o.coudes = 0; if (ph === "verdict") { o.mine = r.qui === i ? "joie" : "calme"; z = 0; } else if (ph === "vol") z = Math.max(0, m.z - s.tp * 1.6); }
        else if (ph === "verdict" && r && r.type === "but") { o.mine = "depit"; o.mains = [[-22, -96], [22, -96]]; o.h = 94; }
        else if (!calme) x += Math.sin(tv * 3 + i * 2.1) * 0.05;
        if (mir) return () => perso(PX(x, m.y), PZ(m.y, z), k, o);
        ombreSol(x, m.y, 30);
        perso(PX(x, m.y), PZ(m.y, z), k, o);
      }
      // Le ballon est-il capté (et non repoussé) ? Un arrêt près du corps, à mi-hauteur, ou un lob cueilli : il le garde dans les mains.
      const capte = r => !!(r && r.type === "arret" && r.pk && (r.genre === "lob" || Math.abs(r.pk.x - s.gk.x) < 0.45 && r.pk.z > 0.5 && r.pk.z < 1.75));
      // Le gardien, de face, en tenue à manches longues et pantalon, genouillères, bandeau. Position de base : genoux fléchis, bras en W à
      // hauteur de tête, poids vers l'avant ; il suit le bras du tireur en pas chassés (le pied d'attaque part, l'autre le rejoint), penche
      // les épaules et lève le bras du côté menacé, suit le ballon des yeux ; au moment du tir, un sautillement d'appel (pieds décollés),
      // puis l'appel (il fléchit) et la parade selon la hauteur du ballon : grand écart au ras du sol, plongeon en arc à mi-hauteur ou en
      // lucarne, qui finit au sol, couché sur le côté, avant de se relever ; face au lob, il recule à petits pas puis saute bras tendus.
      // Un ballon près du corps est capté et gardé contre la poitrine. Il va aussi loin que sa portée le permet au moment où le ballon le
      // passe : sur un but, on le voit s'étirer sans l'atteindre.
      function gardien(mir) {
        const ph = s.phase, g = s.gk, r = s.res, sept = s.type === "sept", L = 100 / KZ;            // L : centimètres de figure par mètre de terrain
        const o = { maillot: G, manches: true, short: "#1B4D3A", bas: "#1B4D3A", num: "1", encre: Y, coiffe: "#3B2412", bandeau: Y, h: 80, pieds: [[-26, 0], [26, 0]], mains: [[-44, -152], [44, -152]], coudes: 0.15, mine: "calme", chaussure: Y };
        let x = g.x, y = g.y, z = 0;
        // Le regard : vers le ballon (dans la main du tireur, ou en vol).
        const bv = balle(), J = s.tireur, cible = bv ? { x: bv[0], z: bv[2] } : { x: J.x, z: J.z + RHB.bras };
        o.regard = [borne((cible.x - x) * 1.4, -1, 1), borne((1.5 - cible.z) * 0.6, -1, 1)];
        const enJeu = !(ph === "vol" || ph === "verdict") || !r || !r.pk;
        if (enJeu) {
          // Les pas chassés : la phase avance avec la distance parcourue ; le pied du côté où il va décolle le premier.
          const mov = calme ? 0 : Math.min(1, vitG * 26), phi = pasG, dir = Math.sign(g.v || 0) || 1;
          const tete = mov * 8 * Math.max(0, Math.sin(phi)), suit = mov * 8 * Math.max(0, -Math.sin(phi)), lg = 26 + mov * 6 * Math.cos(phi);
          o.pieds = dir > 0 ? [[-lg, -suit], [lg, -tete]] : [[-lg, -tete], [lg, -suit]];
          o.h = 80 - mov * 3 * Math.abs(Math.sin(phi)) + (calme ? 0 : Math.sin(tv * 6) * 1.1 * (1 - mov));
          // Le côté menacé : les épaules penchent, le bras de ce côté monte un peu.
          const menace = enVisee() ? borne((s.ax - x) * 0.8, -1, 1) : 0;
          o.dx = menace * 6;
          if (sept && ph !== "passe" || g.sorti && ph === "air") o.mains = [[-52, -176], [52, -176]];
          else if (g.garde === "haute" && ph !== "passe") { o.mains = [[-30, -214], [30, -214]]; o.coudes = 0; o.h = 88; }
          o.mains = o.mains.map((m, i) => [m[0], m[1] - Math.max(0, (i ? 1 : -1) * menace) * 12]);
          // Le sautillement d'appel, juste avant le tir : au sommet du saut du tireur, ou quand la jauge du jet de 7 m approche du plein.
          const ts = ph === "air" ? sommetHB(s) : 0, hop = ph === "air" ? borne((s.tau - 0.7 * ts) / (0.3 * ts), 0, 1) : ph === "arme" ? borne((s.p - 0.6) / 0.3, 0, 1) : 0;
          if (hop > 0 && !calme) { const k = Math.sin(Math.PI * hop); z = 0.05 * k; o.pieds = o.pieds.map(f => [f[0] * 0.92, f[1] - 4 * k]); o.h += 2 * k; }
          if (ph === "verdict" && r && r.type === "but") o.mine = "depit";
        } else {
          const k = r.pk, dx = k.x - g.x, cote = Math.sign(dx) || g.sens || 1, tn = ph === "vol" ? s.bt : r.fin + s.tp, tR = r.trk, tk = r.tk;
          // Sur un tir rapide, le ballon le passe à peine son temps de réaction écoulé : à l'image, il part dès le tir (il anticipe, comme un
          // vrai gardien) et arrive en extension au contact. Sur un but, il s'étire un peu au-delà de sa portée et le manque de peu.
          const t0 = Math.min(tR, tk * 0.4), appel = doux(tn / 0.08) * (1 - doux((tn - t0) / 0.1));   // il fléchit pour prendre son appel
          const a = doux((tn - t0) / Math.max(0.12, tk - t0)), apres = Math.max(0, tn - tk), pris = capte(r);
          const lat = (r.type === "arret" ? Math.abs(dx) : Math.min(Math.abs(dx), Math.max(0.12, r.portee + 0.25))) * L, H = k.z * L;
          const releve = doux((apres - 0.62) / 0.32);                                               // il se relève
          o.h = 80 - 7 * appel;
          if (r.genre === "lob") {
            const u = doux((tn - t0) / Math.max(0.2, tk - t0)), pas = calme ? 0 : Math.sin(tn * 16) * 7 * (1 - u * 0.5);
            y = g.y + (r.yk - g.y) * u;
            const sa = doux((tn - tk + 0.32) / 0.28) * (1 - doux((apres - 0.15) / 0.3));
            z = sa * 0.42; o.h = lerp(78, 94, sa);
            o.pieds = [[-16, -Math.max(0, pas) - 6 * sa], [16, -Math.max(0, -pas) - 6 * sa]];
            const hx = pris && apres > 0 ? 0 : cote * Math.min(lat, 60) * 0.5;
            o.mains = [[hx - 14, -226], [hx + 14, -226]]; o.coudes = 0;
            if (pris && apres > 0) { o.balle = 1; o.deux = true; o.mains = apres > 0.35 ? [[-12, -150], [12, -150]] : [[-12, -222], [12, -222]]; }
          } else if (pris) {
            // L'arrêt capté : il glisse vers le ballon, les mains se referment dessus, puis il le serre contre lui.
            x = g.x + dx * 0.55 * a;
            const vise = [(k.x - x) * L, -Math.max(70, H)], tenu = apres > 0;
            o.mains = tenu ? (apres > 0.25 ? [[-12, -150], [12, -150]] : [[vise[0] - 11, vise[1]], [vise[0] + 11, vise[1]]]) : [[lerp(-44, vise[0] - 12, a), lerp(-152, vise[1], a)], [lerp(44, vise[0] + 12, a), lerp(-152, vise[1], a)]];
            if (tenu) { o.balle = 1; o.deux = true; }
            if (k.z < 0.9) { o.h = lerp(80 - 7 * appel, 62, a); o.pieds = [[-30, 0], [30, 0]]; }
            else { z = 0.12 * a * (1 - doux(apres / 0.25)); o.h = lerp(o.h, 90, a); }
            o.coudes = 0.5;
          } else if (k.z < 0.6) {
            // Le grand écart : la jambe part vers le ballon, la main du même côté descend, l'autre bras reste haut ; il se relève ensuite.
            const e = a * (1 - releve), hanche = cote * Math.min(lat * 0.4, 36) * e, pied = Math.max(30, lat - Math.abs(hanche) + 10);
            x = g.x + hanche / L; o.h = lerp(80 - 7 * appel, 46, e);
            o.pieds = cote > 0 ? [[lerp(-26, -40, e), 0], [lerp(26, pied, e), 0]] : [[lerp(-26, -pied, e), 0], [lerp(26, 40, e), 0]];
            const basse = [cote * lerp(44, Math.min(lat, 80), e), lerp(-152, -Math.max(40, H + 30), e)], libre = [-cote * 34, lerp(-152, -176, e)];
            o.mains = cote > 0 ? [libre, basse] : [basse, libre];
          } else {
            // Le plongeon : une poussée de la jambe opposée, le corps part en arc vers le ballon en basculant, bras tendus ; après le contact,
            // il retombe au sol, couché sur le côté, puis se relève.
            const glisse = cote * Math.max(0, lat - 70) * a, haut = Math.min(0.45, Math.max(0.08, k.z - 0.9) * 0.5 + (lat > 90 ? 0.1 : 0));
            const chute = doux(apres / 0.32) * (1 - releve), bascule = cote * a * borne((lat - 15) / 130, 0, 1) * (k.z > 1.45 ? 0.6 : 1.1);
            x = g.x + glisse / L * (1 - 0.6 * releve);
            z = haut * Math.sin(Math.PI * 0.5 * a) * (1 - chute) * (1 - releve);
            o.rot = lerp(bascule, cote * 1.38, chute) * (1 - releve);
            o.h = lerp(lerp(80 - 7 * appel, 94, a), 30, chute); o.coudes = 0;
            const tendue = [cote * 34, -212], autre = [cote * 6, -206];
            o.mains = cote > 0 ? [autre, tendue] : [tendue, autre];
            const pousse = lerp(0, 34, a) * (1 - chute);
            o.pieds = cote > 0 ? [[-18 - 10 * a, -lerp(0, 8, a)], [lerp(26, 46, a), -pousse]] : [[lerp(-26, -46, a), -pousse], [18 + 10 * a, -lerp(0, 8, a)]];
            if (releve > 0) { o.mains = o.mains.map(m => [lerp(m[0], m[0] > 0 ? 44 : -44, releve), lerp(m[1], -152, releve)]); o.pieds = [[lerp(o.pieds[0][0], -26, releve), o.pieds[0][1] * (1 - releve)], [lerp(o.pieds[1][0], 26, releve), o.pieds[1][1] * (1 - releve)]]; o.h = lerp(o.h, 80, releve); }
          }
          o.mine = r.type === "arret" ? (ph === "verdict" ? "joie" : "effort") : ph === "verdict" && s.tp > 0.2 ? "depit" : "effort";
          if (ph === "verdict" && r.type === "but") o.regard = [0, -1];                               // il regarde le ballon au fond du filet
        }
        if (mir) return () => perso(PX(x, y), PZ(y, z), echelle(y), o);
        ombreSol(x, y, 36);
        perso(PX(x, y), PZ(y, z), echelle(y), o);
      }
      // Les rebonds au sol d'un ballon lâché de la hauteur z0 avec la vitesse verticale vz0 (il perd près de la moitié à chaque rebond).
      const rebondir = (z0, vz0, t) => { let z = z0, v = vz0; for (let i = 0; i < 6; i++) { const t1 = (v + Math.sqrt(v * v + 2 * RHB.g * Math.max(0, z - RHB.rb))) / RHB.g; if (t < t1) return z + v * t - 0.5 * RHB.g * t * t; t -= t1; v = -(v - RHB.g * t1) * 0.55; z = RHB.rb; } return RHB.rb; };
      // Où est le ballon quand il n'est dans la main de personne : [x, y, z], ou rien.
      function balle() {
        const ph = s.phase, J = s.tireur, r = s.res;
        if (ph === "passe" && s.type !== "sept") { const u = s.tp / RHB.passe, cote = s.poste > 0 ? 1 : -1; return [lerp(J.x - cote * 5.5, J.x, u), J.y + 0.2, 1.2 + 0.66 * Math.sin(u * Math.PI) + 0.1 * u]; }
        if ((ph !== "vol" && ph !== "verdict") || !r || !r.tr) return null;
        if (ph === "vol") { const q = r.tr.pos(Math.min(s.bt, r.fin)); return [q.x, q.y, Math.max(RHB.rb, q.z)]; }
        const a = s.tp, e = r.tr.pos(r.fin), v = r.tr.vit(r.fin);
        if (r.type === "but") return [e.x + v.x * 0.05 * Math.min(1, a * 6), -Math.min(0.85, a * 7), rebondir(e.z, 0, a)];
        if (r.type === "contre") return [e.x + (v.x * 0.3 + (e.x - J.x) * 0.3) * a, e.y - v.y * 0.25 * a, rebondir(e.z, 1.8, a)];
        if (r.type === "arret" && capte(r)) return null;                                          // capté : il le tient (dessiné dans ses mains)
        if (r.type === "arret" && e.z > 1.6) return [e.x + Math.sign(e.x - s.gk.x || 1) * 0.6 * a, e.y - Math.min(1, a * 3), rebondir(e.z, 3, a)];   // claqué par-dessus la barre
        if (r.type === "arret") { const c = Math.sign(e.x - s.gk.x) || 1; return [e.x + c * 1.6 * a, e.y + 2.2 * a, rebondir(e.z, 2.2, a)]; }
        if (r.type === "poteau" || r.type === "barre") return [e.x + (r.type === "poteau" ? -Math.sign(e.x) * 2.2 : v.x * 0.2) * a, -v.y * 0.35 * a, rebondir(e.z, r.type === "barre" ? 2.5 : v.z * 0.3, a)];
        if (a > 0.45) return null;
        const q = r.tr.pos(r.fin + a); return [q.x, q.y, Math.max(RHB.rb, q.z)];
      }
      // Le pupitre, en bas : la série vers le jet de 7 m, la consigne et son instrument, le cran de la défense.
      const X0 = 78, X1 = 282, YG = 523;
      function pupitre() {
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(6, 492, 348, 44, 10); ctx.fill();
        const ph = s.phase, r = s.res, ligne = (t, coul) => { let px = 10.2; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width; if (l > 206) px = Math.max(7.4, px * 206 / l); texte(ctx, t, 180, 504, px, coul || C); };
        const tube = () => { ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(X0, YG - 6, X1 - X0, 12, 6); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.4; ctx.stroke(); };
        const plein = (u, coul) => { if (u <= 0.01) return; ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(X0 + 1.5, YG - 4.5, Math.max(6, (X1 - X0 - 3) * borne(u, 0, 1)), 9, 4.5); ctx.fill(); };
        const curseur = (u, coul) => { const x = lerp(X0, X1, borne(u, 0, 1)); ctx.fillStyle = coul || C; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(x - 3.2, YG - 9, 6.4, 18, 2.5); ctx.fill(); ctx.stroke(); };
        texte(ctx, "SÉRIE", 40, 503, 7.6, Y); const dans = s.septDu ? 3 : s.serie % RHB.serie7;
        for (let i = 0; i < 3; i++) { ctx.fillStyle = i < dans ? Y : "rgba(255,251,242,.18)"; ctx.strokeStyle = Y; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(26 + i * 14, 518, 4.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        texte(ctx, s.serie > 1 ? "×" + s.serie : "7 m", 40, 530.5, 7.4, s.serie > 1 ? C : "rgba(255,251,242,.6)");
        texte(ctx, "DÉFENSE", 320, 503, 7.6, Y);
        for (let i = 0; i <= RHB.nmax; i++) { ctx.fillStyle = i <= s.niveau ? (i > 4 ? R : i > 1 ? O : G) : "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.roundRect(297 + i * 5.9, 524 - 2 - i * 1.3, 4.3, 6 + i * 1.3, 1.5); ctx.fill(); }
        if (ph === "fiche") { ligne("Chrono en pause", Y); texte(ctx, tactile ? "Touchez l'écran quand vous êtes prêt" : "Espace ou clic quand vous êtes prêt", 180, YG, 9.6, C); }
        else if (ph === "passe" || ph === "elan") {
          if (s.type === "sept") { ligne("Jet de 7 mètres : attendez le coup de sifflet", Y); tube(); return; }
          const tot = 3 * RHB.pas + RHB.tolE, u = ph === "elan" ? s.tp / tot : 0, k = 3 * RHB.pas / tot;
          ligne(ph === "passe" ? POSTES[s.poste + 1] + " : la passe arrive…" : tactile ? "Touchez et tenez au 3e appui : saut" : "Espace (tenu) au 3e appui : saut", ph === "elan" && s.tp > 2 * RHB.pas ? Y : C);
          tube(); ctx.fillStyle = "rgba(236,213,103,.9)"; ctx.beginPath(); ctx.roundRect(lerp(X0, X1, k - RHB.fenE * 0.5 / tot), YG - 4.5, (X1 - X0) * RHB.fenE / tot, 9, 3); ctx.fill();
          for (let i = 1; i <= 3; i++) { const x = lerp(X0, X1, k * i / 3); ctx.fillStyle = i === 3 ? N : C; ctx.fillRect(x - 1, YG - 5, 2, 10); }
          curseur(u, C);
        } else if (ph === "air" || ph === "arme" || ph === "sept") {
          const genre = ph === "sept" ? "force" : genreHB(s, s.az);
          if (ph === "sept") ligne(s.tp < RHB.siffle ? "Jet de 7 mètres : attendez le coup de sifflet" : tactile ? "Sifflé ! Touchez, visez, relâchez : 3 s" : "Sifflé ! Espace, flèches, relâchez : 3 s", Y);
          else if (genre === "rebond") ligne("Viseur au sol : tir à rebond · relâchez " + (ph === "air" ? "au sommet" : "jauge haute"), Y);
          else if (genre === "lob") ligne("Viseur au-dessus de la barre : lob · relâchez quand vous voulez", Y);
          else ligne(tactile ? "Glissez pour viser · relâchez " + (ph === "air" ? "au sommet" : "jauge pleine") : "Flèches pour viser · relâchez " + (ph === "air" ? "au sommet" : "jauge pleine"), s.p > 0.85 ? Y : C);
          tube();
          plein(ph === "sept" ? 0 : genre === "lob" ? 1 : s.p, genre === "lob" ? V : s.p > 0.85 ? Y : s.p > 0.5 ? G : B);
          if (ph !== "sept") texte(ctx, genre === "lob" ? "LOB" : "PUISSANCE", 180, YG + 0.5, 7, genre === "lob" || s.p > 0.5 ? N : "rgba(255,251,242,.85)");
        } else if (ph === "vol" || ph === "verdict") {
          const tir = r && r.tr;
          if (r && r.type === "but") ligne((r.genre === "lob" ? "Lob · " : r.genre === "rebond" ? "Rebond · " : "") + "élan " + Math.round((s.type === "sept" ? 0.5 : s.q) * 100) + " % · " + (r.genre === "lob" ? "" : "puissance " + Math.round(r.p * 100) + " % · ") + "placement " + Math.round(r.coin * 100) + " %", Y);
          else if (ph === "verdict" && r) ligne(r.tr ? conseil(r) : VERDICTS[r.type][1]);
          else ligne("Le tir est parti…");
          tube(); if (tir) { plein(r.genre === "lob" ? 0.25 : r.p, r.genre === "lob" ? V : r.p > 0.85 ? Y : r.p > 0.5 ? G : B); texte(ctx, Math.round(r.v * 3.6) + " km/h", 180, YG + 0.5, 7.6, r.p > 0.5 && r.genre !== "lob" ? N : C); }
        }
      }
      // La fiche d'ouverture, chrono en pause : le geste en trois vignettes (sauter, viser, tirer), puis les trois tirs. Le rond plein : le doigt appuyé ; le rond vide : relâché.
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 92, GT = 10, X0f = 180 - (3 * LT + 2 * GT) / 2, YT = 210, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, 453);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(16, 124, 328, 350, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(16, 124, 328, 46, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "HANDBALL · " + duree + " S DE CHRONO", 180, 137, 9, Y);
        texte(ctx, "Le tir en suspension", 180, 155, 17, C);
        texte(ctx, "Agiter avant emploi : trois appuis, un saut, un tir.", 180, 188, 10.6, N);
        const doigtF = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const cage = (x, y) => { ctx.strokeStyle = R; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - 26, y + 14); ctx.lineTo(x - 26, y - 14); ctx.lineTo(x + 26, y - 14); ctx.lineTo(x + 26, y + 14); ctx.stroke(); ctx.fillStyle = "rgba(38,7,109,.3)"; ctx.fillRect(x - 24, y, 30, 14); };
        const mire = (x, y, r2) => { ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.3); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke(); if (r2) { ctx.strokeStyle = "#C9A227"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, r2, 0, 6.3); ctx.stroke(); } };
        const TITRES = ["Sauter", "Viser", "Tirer"], SOUS = [tactile ? "touchez au 3e appui" : "Espace au 3e appui", tactile ? "glissez, doigt posé" : "flèches, Espace tenu", "relâchez"];
        for (let i = 0; i < 3; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { for (let j = 0; j < 3; j++) { const px = cx - 26 + j * 24, py = YT + 44 - j * 12; ctx.fillStyle = j === 2 ? Y : "rgba(38,7,109,.35)"; trait(ctx, j === 2 ? 2 : 0.01); ctx.beginPath(); ctx.ellipse(px, py, 5, 8.5, 0.5, 0, 6.3); ctx.fill(); if (j === 2) ctx.stroke(); texte(ctx, String(j + 1), px + 12, py - 8, 9, j === 2 ? O : "rgba(38,7,109,.6)"); } doigtF(cx + 30, YT + 59, true); }
          else if (i === 1) { cage(cx, YT + 30); mire(cx + 14, YT + 23); texte(ctx, "↔", cx - 16, YT + 58, 17, O); doigtF(cx + 12, YT + 58, true); }
          else { cage(cx, YT + 30); mire(cx + 14, YT + 23, 8.5); doigtF(cx, YT + 58, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 11, N); texte(ctx, SOUS[i], cx, YT + HT + 25, 8, "rgba(38,7,109,.78)");
          if (i < 2) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        // Les trois tirs : un pictogramme de la trajectoire, le nom, quand relâcher.
        const YR = 346, TIRS = [["En force", "au sommet du saut", 0], ["Lob", "viseur sur la barre", 1], ["Rebond", "viseur au sol", 2]];
        texte(ctx, "TROIS TIRS", 180, YR - 18, 8.6, O);
        TIRS.forEach(([t, st, j], i) => {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          ctx.fillStyle = "#F6F1E2"; ctx.beginPath(); ctx.roundRect(x, YR - 6, LT, 50, 9); ctx.fill(); trait(ctx, 1.4); ctx.stroke();
          ctx.strokeStyle = j === 1 ? V : j === 2 ? G : O; ctx.lineWidth = 2.4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x + 10, YR + 16);
          if (j === 0) ctx.quadraticCurveTo(cx, YR + 2, x + LT - 14, YR + 6); else if (j === 1) ctx.quadraticCurveTo(cx - 6, YR - 22, x + LT - 14, YR + 10); else { ctx.lineTo(cx + 4, YR + 22); ctx.lineTo(x + LT - 14, YR + 8); }
          ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = Y; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(x + LT - 14, YR + (j === 0 ? 6 : j === 1 ? 10 : 8), 3.6, 0, 6.3); ctx.fill(); ctx.stroke();
          texte(ctx, t, cx, YR + 28, 9.6, N); texte(ctx, st, cx, YR + 38, 7.4, "rgba(38,7,109,.78)");
        });
        texte(ctx, "Visez hors de l'ombre du mur. Gardien sorti : lobez-le.", 180, 408, 9.2, N); texte(ctx, "Bras levés : tirez bas ou à rebond.", 180, 420, 9.2, N);
        const pret = s.tp >= RHB.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 432, 232, 28, 14); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 446.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      // Les points visés, dans le plan du but ou au sol pour le rebond, ramenés à l'écran.
      const ecranVise = (x, c) => c < 0 ? [PX(x, borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax)), PY(borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax))] : [PX(x, 0), PZ(0, c)];
      function dessiner(dt) {
        tv += dt;
        if (!fond) fond = peindreFond(); if (!cage) cage = peindreCage(); if (!foule) foule = peindreFoule(); if (!ruban) ruban = peindreRuban();
        if (!motif) { const t = document.createElement("canvas"); t.width = t.height = 12; const g = t.getContext("2d"); g.fillStyle = "rgba(13,2,40,.6)"; g.fillRect(0, 0, 12, 12); g.strokeStyle = "rgba(236,119,57,.85)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-3, 15); g.lineTo(15, -3); g.moveTo(-3, 3); g.lineTo(3, -3); g.moveTo(9, 15); g.lineTo(15, 9); g.stroke(); motif = ctx.createPattern(t, "repeat"); }
        const ph = s.phase, J = s.tireur, r = s.res, sept = s.type === "sept";
        // Ce qui vient de se passer : vibrations, poussière, confettis, public.
        if (ph !== vuPhase) {
          if (ph === "air") nuage(PX(J.x, J.y), PY(J.y), 6);
          if (ph === "vol") { vib("coup"); trainee.length = 0; }
          if (ph === "sept") vib("tic");
          if (ph === "passe" && s.gk.sorti && !sept) sortiesVues++;
          if (ph === "passe" && s.gk.garde === "haute") gardesVues++;
          if (ph === "verdict" && r) {
            if (r.type === "but") { vib(r.lucarne || s.septDu || r.genre !== "force" ? "bravo" : "ok"); eclair = tv; joie = 1.6; if (r.lucarne || s.septDu || r.genre === "lob") confettis(r.lucarne && s.septDu ? 46 : 28); }
            else if (r.tr) { vib(r.type === "poteau" || r.type === "barre" || r.type === "contre" ? "boum" : "rate"); if (r.type === "poteau" || r.type === "barre" || r.type === "contre") secousse = tv; }
            else vib("rate");
          }
          if (vuPhase === "sept" || vuPhase === "arme") premierSept = false;
          vuPhase = ph; vuPas = -1;
        }
        if (ph === "elan") { const k = Math.min(3, Math.floor(s.tp / RHB.pas)); if (k !== vuPas) { if (k > 0) { vib("tic"); nuage(PX(J.x, J.y), PY(J.y), 2); } vuPas = k; } }
        zVu = ph === "air" ? J.z : Math.max(0, zVu - 3.2 * dt);
        joie = Math.max(0, joie - dt);
        vitG = Math.abs(s.gk.x - gxVu) / Math.max(dt, 1e-3) * 0.05 + vitG * 0.8; gxVu = s.gk.x; pasG += Math.abs(s.gk.v || 0) * dt * 14;   // un pas chassé tous les 45 cm environ
        const choc = !calme && tv - secousse < 0.25 ? (0.25 - (tv - secousse)) / 0.25 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2 * choc, Math.cos(tv * 75) * 2 * choc);
        ctx.drawImage(fond, 0, 0, W, HB_H);
        // Le public, en seize tranches : il saute quand un but est marqué, ondule à peine sinon. Les flashs des téléphones.
        ctx.fillStyle = "#24106A"; ctx.fillRect(0, Y_TRIB, W, H_TRIB);
        const NT = 16, lt = W / NT;
        for (let i = 0; i < NT; i++) { const dy = calme ? 0 : joie > 0 ? -5 * Math.abs(Math.sin(tv * 11 + i * 1.7)) * Math.min(1, joie) : -0.7 * Math.abs(Math.sin(tv * 1.4 + i * 0.9)); ctx.drawImage(foule, i * lt * 3, 0, lt * 3 + 1, H_TRIB * 3, i * lt, Y_TRIB + dy, lt + 0.4, H_TRIB); }
        if (!calme && Math.random() < dt * (joie > 0 ? 14 : 0.7) && flashs.length < 12) flashs.push({ x: 6 + Math.random() * (W - 12), y: Y_TRIB + 6 + Math.random() * 40, t: 0 });
        for (let i = flashs.length - 1; i >= 0; i--) { const f = flashs[i]; f.t += dt; if (f.t > 0.18) { flashs.splice(i, 1); continue; } const a = 1 - f.t / 0.18, d = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 9); d.addColorStop(0, "rgba(255,255,255," + a + ")"); d.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = d; ctx.fillRect(f.x - 9, f.y - 9, 18, 18); }
        const voile = ctx.createLinearGradient(0, Y_TRIB, 0, Y_TRIB + 26); voile.addColorStop(0, "rgba(13,2,40,.55)"); voile.addColorStop(1, "rgba(13,2,40,0)"); ctx.fillStyle = voile; ctx.fillRect(0, Y_TRIB, W, 26);
        ctx.fillStyle = N; ctx.fillRect(0, 89, W, 3.5);
        // Les panneaux lumineux, qui défilent ; dorés et clignotants sur un but.
        const or = joie > 0, dec = calme ? 0 : (tv * (or ? 60 : 16)) % 360;
        ctx.drawImage(ruban, dec * 3, or ? HP * 3 : 0, W * 3, HP * 3, 0, 92, W, HP);
        if (or && !calme && Math.floor(tv * 6) % 2) { ctx.fillStyle = "rgba(236,213,103,.18)"; ctx.fillRect(0, 92, W, HP); }
        ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, 92, W, 1.2);
        tableauScore();
        ctx.drawImage(cage, 0, 0, W, HB_H);                                                          // la cage, devant les panneaux et le tableau
        if (ph !== "fiche") {
          // Les appuis de l'élan, marqués au sol : le troisième, doré, est celui du saut.
          if (!sept && (ph === "passe" || ph === "elan")) for (let i = 1; i <= 3; i++) {
            const u = i / 3, y = RHB.y0 + (RHB.y3 - RHB.y0) * u, x = s.poste * RHB.aile * (1.12 - 0.12 * u) + (i % 2 ? -0.13 : 0.13), fait = ph === "elan" && s.tp >= i * RHB.pas, e = E(y) / 100;
            if (i === 3) { const bat = calme ? 1 : 0.6 + 0.4 * Math.sin(tv * 9); ctx.strokeStyle = "rgba(236,213,103," + (0.9 * bat) + ")"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y), 26 * e, 11 * e, 0, 0, 6.3); ctx.stroke(); }
            ctx.fillStyle = i === 3 ? Y : fait ? "rgba(38,7,109,.6)" : "rgba(255,251,242,.75)"; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y), 9 * e, 9 * e, 0, 0, 6.3); ctx.fill(); ctx.stroke();
            texte(ctx, String(i), PX(x, y) + (i % 2 ? -17 : 17) * e * 1.2, PY(y), 12, i === 3 ? Y : C);
          }
          // L'ombre du mur : les points de la cage, et du sol devant elle, que le mur contrerait pour le tir qui partirait maintenant.
          if (ph === "air") {
            const cases = ombreHB(s);
            ctx.save(); ctx.fillStyle = motif;
            ctx.beginPath(); ctx.rect(PX(-HB_L, 0) + 2, PZ(0, HB_HT) + 2, 2 * HB_L * E(0) - 4, HB_HT * KZ * E(0) - 2); ctx.rect(0, PY(0) + 2, W, PY(RHB.rebMax + 0.2) - PY(0)); ctx.clip();
            ctx.beginPath();
            for (const [x, c] of cases) {
              if (c >= 0) { const xa = PX(x - 0.076, 0), ya = PZ(0, c + 0.076); ctx.rect(xa, ya, PX(x + 0.076, 0) - xa, PZ(0, c - 0.076) - ya); }
              else { const y0 = borne(-(c + 0.076) * RHB.rebY, 0, RHB.rebMax + 0.2), y1 = borne(-(c - 0.076) * RHB.rebY, 0, RHB.rebMax + 0.2); ctx.moveTo(PX(x - 0.076, y0), PY(y0)); ctx.lineTo(PX(x + 0.076, y0), PY(y0)); ctx.lineTo(PX(x + 0.076, y1), PY(y1)); ctx.lineTo(PX(x - 0.076, y1), PY(y1)); ctx.closePath(); }
            }
            ctx.fill(); ctx.restore();
          }
          // Le filet qui se creuse sur un but.
          if (ph === "verdict" && r && r.type === "but" && s.tp < 0.9 && !calme) {
            const u = Math.min(1, s.tp / 0.12) * Math.max(0, 1 - (s.tp - 0.3) / 0.6), x = PX(r.xa, -0.3), y = PZ(-0.3, r.za), rr = 16 + 10 * u;
            const d = ctx.createRadialGradient(x, y, 2, x, y, rr); d.addColorStop(0, "rgba(13,2,40," + (0.45 * u) + ")"); d.addColorStop(1, "rgba(13,2,40,0)"); ctx.fillStyle = d; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.fill();
            ctx.strokeStyle = "rgba(255,251,242," + (0.7 * u) + ")"; ctx.lineWidth = 0.9;
            for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(x - rr, y + k * 4); ctx.quadraticCurveTo(x, y + k * 4 + 7 * u * (1 - Math.abs(k) / 4), x + rr, y + k * 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + k * 4, y - rr); ctx.quadraticCurveTo(x + k * 4 + 5 * u * (1 - Math.abs(k) / 4), y, x + k * 4, y + rr); ctx.stroke(); }
          }
          // Les acteurs, du plus loin au plus près, et le ballon à sa place dans la profondeur ; d'abord leurs reflets sur le sol brillant.
          const acteurs = [[s.gk.y, m => gardien(m), s.gk.y]]; s.mur.forEach((m, i) => acteurs.push([m.y, mi => defenseur(m, i, mi), m.y])); acteurs.push([J.y, m => tireur(m), J.y]);
          const b = balle();
          if (b) acteurs.push([b[1] - 0.05, mi => {
            const x = PX(b[0], b[1]), y = PZ(b[1], b[2]), rr = Math.max(6.4, 0.125 * E(b[1]));
            if (mi) return () => ballon(x, y, rr, 0, 1.8);
            ctx.fillStyle = "rgba(13,2,40," + Math.max(0.08, 0.26 - b[2] * 0.04) + ")"; ctx.beginPath(); ctx.ellipse(x, PY(b[1]) + 1, rr, rr * 0.35, 0, 0, 6.3); ctx.fill();
            if (ph === "vol" && !calme) { trainee.push([x, y]); if (trainee.length > 7) trainee.shift(); trainee.forEach((p, i) => { ctx.fillStyle = "rgba(255,246,220," + (0.07 * i) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], rr * (0.5 + 0.07 * i), 0, 6.3); ctx.fill(); }); }
            ballon(x, y, rr, calme ? 0 : tv * 9, 1.8);
          }, Math.max(0, b[1])]);
          acteurs.sort((a, c) => a[0] - c[0]);
          ctx.save(); ctx.beginPath(); ctx.rect(0, YM, W, 492 - YM); ctx.clip();
          for (const a of acteurs) { const f = a[1](true); if (f) reflet(PY(a[2]), f); }
          ctx.restore();
          acteurs.forEach(a => a[1](false));
          // La poussière des appuis.
          for (let i = pous.length - 1; i >= 0; i--) { const q = pous[i]; q.t += dt; if (q.t > 0.6) { pous.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.6 * (1 - q.t / 0.6)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 5, 0, 6.3); ctx.fill(); }
          // En suspension : le regard se resserre sur la cage (bords assombris).
          if (enVisee() && !calme) { const vg = ctx.createRadialGradient(180, 170, 120, 180, 170, 400); vg.addColorStop(0, "rgba(13,2,40,0)"); vg.addColorStop(1, "rgba(13,2,40,.45)"); ctx.fillStyle = vg; ctx.fillRect(0, 39, W, 453); }
          // Le viseur : la mire dans la cage (ou l'anneau posé au sol pour un rebond, avec le point d'arrivée), le début de la trajectoire en
          // pointillé, le cercle de puissance qui se referme au sommet du saut, et le nom du tir qui partirait.
          if (enVisee()) {
            const genre = genreHB(s, s.az), w = issueHB(s, s.ax, s.az, s.p, genre), [x, y] = ecranVise(s.ax, s.az), fort = s.p > 0.85, coul = genre === "lob" ? V : genre === "rebond" ? G : fort ? Y : C;
            ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.6; ctx.setLineDash([2, 5]); ctx.beginPath();
            const fin = genre === "rebond" ? w.T : w.T * 0.45;
            for (let i = 0; i <= 18; i++) { const q = w.tr.pos(fin * i / 18), px = PX(q.x, q.y), py = PZ(q.y, Math.max(0, q.z)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
            ctx.stroke(); ctx.setLineDash([]);
            if (genre === "lob") { const xa = PX(w.xa, 0), ya = PZ(0, w.za); ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(xa, ya, 7, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }   // où il retombera
            if (genre === "rebond") {
              const e = E(w.yb) / 100;
              for (const [l, c] of [[4.5, N], [2.2, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.ellipse(x, y, 20 * e, 8 * e, 0, 0, 6.3); ctx.stroke(); }
              const xa = PX(w.xa, 0), ya = PZ(0, w.za); ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(xa, ya, 7, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
            } else for (const [l, c] of [[5, N], [2.2, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.3); ctx.moveTo(x - 13, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 13, y); ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 13); ctx.stroke(); }
            const rr = genre === "lob" ? 12 : 10 + 26 * (1 - s.p);
            ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.stroke();
            ctx.strokeStyle = genre === "lob" ? V : fort ? Y : s.p > 0.5 ? G : B; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.stroke();
            if (s.type !== "sept" || s.ta > 0.2) pastille(GENRES[genre], borne(x, 44, W - 44), Math.min(480, y + rr + 13), 8.4, coul, N);
          }
          // Le jet de sept mètres : les trois secondes qui s'égrènent autour du tireur.
          if ((ph === "sept" || ph === "arme") && s.tp >= RHB.siffle) {
            const u = borne((s.tp - RHB.siffle) / RHB.delai7, 0, 1), x = PX(J.x, J.y) + 44, y = PY(J.y) - 70;
            ctx.fillStyle = "rgba(13,2,40,.85)"; ctx.beginPath(); ctx.arc(x, y, 15, 0, 6.3); ctx.fill();
            ctx.strokeStyle = u > 0.66 ? O : Y; ctx.lineWidth = 4; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(x, y, 11, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - u)); ctx.stroke();
            texte(ctx, String(Math.max(1, Math.ceil(RHB.delai7 * (1 - u)))), x, y + 0.5, 12, C);
          }
          // Les annonces.
          if (!clos) {
            const OR = "rgba(236,213,103,.96)", BLANC = "rgba(255,251,242,.96)", YA = 68, YV = 450;   // annonces en haut (sur le public) avant le tir ; verdict en bas, sous le tireur
            if (ph === "passe" && sept) { pastille("Faute du mur : jet de 7 mètres !", 180, YA, 13.5, OR, N, calme ? 1 : 1 + Math.max(0, 0.15 - s.tp) * 1.6); if (premierSept) pastille(tactile ? "Touchez, visez, relâchez en 3 s" : "Espace, flèches, relâchez en 3 s", 180, YA + 22, 10, BLANC, N); }
            else if ((ph === "passe" || ph === "elan") && s.gk.sorti && sortiesVues <= 3) pastille("Gardien sorti de sa ligne : tentez le lob !", 180, YA, 11, "rgba(185,166,240,.96)", N);
            else if ((ph === "passe" || ph === "elan") && s.gk.garde === "haute" && gardesVues <= 3) pastille("Garde haute : tirez bas ou à rebond !", 180, YA, 11, "rgba(62,155,118,.96)", C);
            else if (ph === "sept" && s.tp >= RHB.siffle && s.tp < RHB.siffle + 0.7) pastille("Sifflé !", 180, YA, 15, OR, N);
            else if (ph === "elan") { const k = Math.min(3, Math.floor(s.tp / RHB.pas)), f = s.tp - k * RHB.pas; if (k > 0) pastille(k === 3 ? "3 : sautez !" : String(k), PX(J.x, J.y), PZ(J.y, 2.3), k === 3 ? 14 : 13, k === 3 ? OR : BLANC, N, calme ? 1 : 1 + Math.max(0, 0.12 - f) * 2.5); }
            else if (ph === "air" && s.tp < 0.5 && s.n <= 2) pastille(s.q > 0.75 ? "Bel élan !" : s.q > 0.3 ? "Élan correct" : "Élan trop court", PX(J.x, J.y), PY(J.y) + 14, 10, BLANC, N);
            else if (ph === "verdict" && r) {
              const k = calme ? 1 : 1 + Math.max(0, 0.18 - s.tp) * 1.6;
              if (r.type === "but") {
                pastille((r.genre === "lob" ? "Lob ! " : r.genre === "rebond" ? "Rebond ! " : r.lucarne ? "Lucarne ! " : "But ! ") + "+" + s.gain, 180, YV, 17, G, C, k);
                const mots = []; if (r.lucarne && r.genre !== "force") mots.push("lucarne"); if (r.feinte) mots.push("feinte"); mots.push(Math.round(r.v * 3.6) + " km/h"); if (s.serie > 1) mots.push("série ×" + s.serie); if (mots.length === 1) mots.unshift("lot libéré");
                pastille(mots.join(" · "), 180, YV + 23, 10, BLANC, N);
              } else pastille(VERDICTS[r.type][0], 180, YV, 16, R, C, k);
            }
          }
          // Les confettis d'une lucarne, d'un lob ou d'une série : une pluie de gélules.
          for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
          if (!calme && tv - eclair < 0.25) { ctx.fillStyle = "rgba(255,251,242," + (0.25 * (1 - (tv - eclair) / 0.25)) + ")"; ctx.fillRect(0, 39, W, 453); }
        }
        ctx.restore();
        if (ph === "fiche" && !clos) fiche();
        pupitre();
        const note = noteHandball(s);
        bandeau(ctx, s.points + " pts · " + s.buts + (s.buts > 1 ? " buts · " : " but · ") + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 200, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 240, 40, Y); texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · " + s.buts + (s.buts > 1 ? " buts" : " but"), 180, 282, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasHandball(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteHandball(s), brut = brutHandball(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un);
            const bilan = pl(s.buts, "but", "buts") + " en " + pl(s.attaques, "attaque", "attaques") + " (" + pl(s.tirs, "tir", "tirs") + "), dont " + pl(s.lobs, "lob", "lobs") + ", " + pl(s.rebonds, "tir à rebond", "tirs à rebond") + ", " + pl(s.lucarnes, "lucarne", "lucarnes") + " et " + pl(s.feintes, "feinte réussie", "feintes réussies") + (s.serieMax > 1 ? ", meilleure série de " + s.serieMax + " buts" : "") + (s.vmax ? ", tir le plus fort à " + s.vmax + " km/h" : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un but rapporte de 40 à 210 points selon le placement, la puissance ou le lob, le rebond, l'élan, la lucarne et la feinte, un quart de plus sur jet de 7 mètres, plus 10 % par but d'affilée ; barème progressif, 10 sur 10 à partir de " + RHB.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, buts sur attaques, meilleure série, tir le plus fort.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [s.buts + "/" + s.attaques, s.buts > 1 ? "buts marqués" : "but marqué"], ["×" + s.serieMax, "meilleure série"], [s.vmax, "km/h, tir le plus fort"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.handball = handball;
    Object.assign(api._coeur, { REGL_HANDBALL: RHB, HB: { PAS: HB_PAS, L: HB_L, HT: HB_HT }, creerHandball, pasHandball, appuiHB, relacheHB, issueHB, ombreHB, tirHB, murHB, gardienHB, genreHB, arriveeLobHB, trajHB, mainHB, sommetHB, puissanceHB, vitesseHB, zoneHB, niveauHB, gainHB, noteHandball, brutHandball });
  }
  /* ----- Fin [handball] ----- */

  /* ----- Repère [velo] : le vélo ----- */
  // L'échappée du préparatoire. Une étape de montagne vue de profil : faux plats, côtes, cols et descentes, toujours les mêmes pour
  // tous les joueurs (le classement compare les mêmes routes). Le joueur pédale tant qu'il appuie et change de vitesse en glissant :
  // tout l'art est de garder la bonne cadence de pédalage quand la pente change, de relâcher dans les vraies descentes (position
  // aérodynamique, on récupère) et de ne pas vider sa réserve avant le dernier mur. Devant lui, les collègues de l'échappée : on prend
  // leur roue (aspiration), puis on les double.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-velo.js) : ils fixent la difficulté.
    // Mécanique, en unités réelles (m, kg, s, W) :
    //  masse : coureur et vélo ; g : pesanteur ; crr : résistance au roulement ; rho : masse volumique de l'air ; cda : surface de traînée
    //  mains en haut du guidon, cdaAero : en position de recherche de vitesse (roue libre au-dessus de vAero) ;
    //  dev : développement de chacune des huit vitesses (mètres par tour de pédalier), depart : la vitesse engagée au départ ;
    //  copt : la bonne cadence (tr/min), où la puissance est la plus forte et vaut pic (W), coureur frais ; en dessous, le couple
    //  décroît en ligne droite du double (à l'arrêt) au simple (loi force-vitesse du muscle) : on avance encore, mais en force ;
    //  au-dessus, les jambes ne suivent plus : la puissance s'effondre et s'annule à cmax (on mouline dans le vide) ;
    //  coupe : temps sans transmission à chaque changement de vitesse (la chaîne saute d'un pignon à l'autre).
    // La réserve (modèle de la puissance critique) : cp : puissance tenable sans fin ; reserve : travail (J) disponible au-dessus ;
    //  elle se vide de ce que l'effort dépasse cp, se refait de recup fois ce qui lui manque pour l'atteindre ; force : surcoût d'un
    //  pédalage en force, sous la bonne cadence (part du pic, au carré de l'écart), vide : celui d'un pédalage dans le vide, au-dessus ; sous la part « seuil » de réserve, la puissance fond jusqu'à la
    //  part « creux » du pic ; rupture, reprise : parts de réserve où la rupture de stock s'annonce puis se lève.
    // Les pièges : calage : temps à l'arrêt, braquet trop gros pour repartir, avant le pied à terre ; pied : sa durée.
    // L'aspiration : aspi : part de traînée effacée dans la roue d'un collègue, sur aspiD mètres ; double : distance d'avance qui vaut dépassement.
    // Les points : un par mètre, plus prime par niveau de rythme ; vert : la bonne plage de cadence ; palier : secondes dans le vert par
    //  niveau, jusqu'à niveaux ; grace : temps hors du vert toléré, fonte : niveaux perdus par seconde ensuite ; passe, passePlus : prime
    //  du premier collègue doublé et supplément pour chacun des suivants ; les sommets ont leur prime dans le tracé de l'étape.
    // Les combos (demande du pharmacien, 9 décembre) : une chaîne de beaux gestes, chacun payé de sa base plus comboPlus par geste déjà
    //  enchaîné (jusqu'à comboMax) ; elle retombe à zéro après comboDelai secondes sans beau geste, ou sur une faute (pied à terre, rupture
    //  de stock, vitesse passée à contretemps). Les beaux gestes : gVitesse, la vitesse au cordeau (un changement fait quand l'aiguille
    //  touchait le bord du vert, à moins de « marge » tr/min, et qui la ramène dedans, jugé « juge » secondes après ; un aller-retour en
    //  moins de « aller » secondes ne compte pas) ; gSommet, le sommet au train (franchi en pédalant dans le vert) ; gAspi, le coup
    //  d'aspiration (collègue doublé après aspiMin secondes dans sa roue) ; gDescente, la descente à l'abri (une vraie descente passée
    //  en position aérodynamique pour la part « abri » du temps au moins).
    //  seuils : points des dix notes ; plafond : borne du score brut.
    // La fiche du départ : chrono en pause, il part au premier appui (pas avant ficheMin, d'office après ficheMax).
    const RVE = { masse: 75, g: 9.81, crr: 0.006, rho: 1.2, cda: 0.38, cdaAero: 0.22, vAero: 5, dev: [2, 2.5, 3.1, 3.85, 4.8, 5.95, 7.4, 9.2], depart: 0,
      copt: 90, cmax: 135, pic: 440, coupe: 0.2, cp: 200, reserve: 5000, recup: 1.2, force: 3, vide: 0.6, seuil: 0.3, creux: 0.45, rupture: 0.02, reprise: 0.2,
      calage: 0.5, pied: 1.2, aspi: 0.4, aspiD: 9, double: 1, vert: [78, 102], palier: 3, niveaux: 8, grace: 0.8, fonte: 1, prime: 0.2,
      passe: 20, passePlus: 4, comboDelai: 10, comboPlus: 3, comboMax: 12, gVitesse: 4, gSommet: 10, gAspi: 8, gDescente: 6, juge: 0.5, marge: 5, aller: 3, aspiMin: 0.8, abri: 0.7, seuils: [100, 300, 550, 800, 1050, 1350, 1700, 2100, 2550, 3000], plafond: 6000, ficheMin: 0.8, ficheMax: 12 };
    const VE_PAS = 1 / 120, VE_LISSE = 4;
    // L'étape (tracé nerveux, demande du pharmacien, 9 décembre) : [longueur (m), pente (%), sommet à la fin du tronçon, sa prime, son genre].
    // Genres : "site" (une ville à livrer : le coureur part de La Roche-sur-Yon, son sac de préparations sur le dos, et y revient), "service"
    // (oncologie, hématologie), sinon un clin d'œil de pharmacotechnie. Les pentes se raccordent sur VE_LISSE mètres de part et d'autre.
    const VE_ETAPE = [[24, 0], [20, 4], [20, 8], [25, 5, "Côte de la Pesée", 30], [30, -7], [20, 2], [16, -4], [24, 9, "Mont Aigu", 40, "site"],
      [30, -8], [16, 3], [16, -3], [20, 10, "Col du Dosage", 40], [34, -9], [18, 7], [16, -5], [22, 10, "Mont-Luçon", 50, "site"],
      [26, -8], [16, 4], [16, -4], [18, 9], [18, 12, "Col de l'Hématologie", 50, "service"], [38, -10], [16, 2], [16, 8], [16, -6], [20, 11, "Mont Challans", 60, "site"],
      [24, -8], [16, 6], [16, -5], [16, 9], [18, 13, "Col de l'Oncologie", 60, "service"], [34, -10], [16, 3], [16, -6], [22, 12, "Fontenay-le-Mont", 70, "site"],
      [30, -9], [16, 0], [24, 12, "La Roche-sur-Yon", 100, "site"], [30, -9], [16, 7], [16, -4], [20, 14, "Mur du Scellé", 80],
      [35, -8], [16, 5], [30, 15, "Mur de la Libération", 120], [60, -8], [600, 2]];
    const VE_TR = (() => { let x = 0; return VE_ETAPE.map(e => { const k = { x0: x, x1: x + e[0], p: e[1] / 100, nom: e[2] || "", pts: e[3] || 0, genre: e[4] || "" }; x += e[0]; return k; }); })();
    const VE_LONG = VE_TR[VE_TR.length - 1].x1, VE_SOMMETS = VE_TR.filter(k => k.nom).map(k => ({ x: k.x1, nom: k.nom, pts: k.pts, genre: k.genre })), VE_SITES = VE_SOMMETS.filter(c => c.genre === "site").length;
    const veDoux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
    const tronconVelo = x => { let i = 0; while (i < VE_TR.length - 1 && x >= VE_TR[i].x1) i++; return i; };
    // La pente (en fraction) au point x de l'étape.
    const penteVelo = x => {
      const i = tronconVelo(x), k = VE_TR[i];
      if (i > 0 && x - k.x0 < VE_LISSE) { const a = VE_TR[i - 1].p; return a + (k.p - a) * veDoux(0.5 + (x - k.x0) / (2 * VE_LISSE)); }
      if (i < VE_TR.length - 1 && k.x1 - x < VE_LISSE) { const b = VE_TR[i + 1].p; return k.p + (b - k.p) * veDoux(0.5 - (k.x1 - x) / (2 * VE_LISSE)); }
      return k.p;
    };
    // L'altitude (m), par pas d'un demi-mètre, de 20 m avant le départ jusqu'au bout de l'étape.
    const VE_ALT = (() => { const T = [0]; for (let i = 1; i <= (VE_LONG + 20) * 2; i++) T.push(T[i - 1] + penteVelo(-20 + (i - 0.5) / 2) / 2); const z = T[40]; return T.map(a => a - z); })();
    const altVelo = x => { const u = borne((x + 20) * 2, 0, VE_ALT.length - 1.001), i = Math.floor(u); return VE_ALT[i] + (VE_ALT[i + 1] - VE_ALT[i]) * (u - i); };
    // Les collègues de l'échappée : [avance au départ (m), puissance (W)]. Ils roulent à puissance constante, sans jamais faiblir.
    const VE_COLLEGUES = [[8, 70], [22, 85], [40, 100], [60, 112], [82, 124], [105, 136], [130, 150], [155, 165], [180, 185], [205, 210]];
    const resisteVelo = (x, v, cda) => RVE.masse * RVE.g * (penteVelo(x) + (v > 0.01 ? RVE.crr : 0)) + 0.5 * RVE.rho * cda * v * v;
    const creerVelo = () => ({ t: 0, acc: 0, tp: 0, phase: "fiche", x: 0, v: 0, vit: RVE.depart, tient: false, pedale: false, coupe: 0, pied: 0, cale: 0, res: RVE.reserve, rupture: false, ruptures: 0, pieds: 0,
      rt: 0, hors: 0, niveau: 0, niveauMax: 0, pts: 0, doubles: 0, cols: 0, livraisons: 0, primes: 0, sommet: 0, combo: 0, comboMax: 0, comboT: 0, comboPts: 0, gestes: 0, juge: null, sensT: -9, sensV: 0, aspT: 0, desc: null, cad: 0, watts: 0, forme: 1, asp: 0, pente: 0, aero: false, vmax: 0, vertT: 0, pedT: 0, changes: 0, tour: 0,
      autres: VE_COLLEGUES.map((c, i) => ({ i, x: c[0], v: 5, w: c[1], passe: false })), journal: [], fini: false });
    const cadenceVelo = (s, vit) => s.v / RVE.dev[vit === undefined ? s.vit : vit] * 60;
    // La part du pic de puissance disponible à la cadence c, et la force à la roue (N) à la vitesse v sur la vitesse vit, pour une forme donnée.
    const rendementVelo = c => { const u = c / RVE.copt; if (u <= 1) return u * (2 - u); const q = (c - RVE.copt) / (RVE.cmax - RVE.copt); return Math.max(0, 1 - q * q); };
    const forceVelo = (v, vit, forme) => {
      const d = RVE.dev[vit], c = v / d * 60, c90 = RVE.pic * forme / (2 * Math.PI * RVE.copt / 60);   // c90 : le couple (N·m) à la bonne cadence
      return 2 * Math.PI / d * (c <= RVE.copt ? c90 * (2 - c / RVE.copt) : c90 * rendementVelo(c) * RVE.copt / c);
    };
    const formeVelo = s => RVE.creux + (1 - RVE.creux) * Math.min(1, Math.max(0, s.res) / (RVE.seuil * RVE.reserve));
    // Un beau geste : il allonge la chaîne et rapporte d'autant plus qu'elle est longue. Une faute : la chaîne retombe.
    const gesteVelo = (s, nom, base) => { s.combo++; s.comboT = RVE.comboDelai; s.comboMax = Math.max(s.comboMax, s.combo); s.gestes++; const g = base + RVE.comboPlus * (Math.min(s.combo, RVE.comboMax) - 1); s.pts += g; s.comboPts += g; s.journal.push({ t: s.t, type: "geste", nom, pts: g, n: s.combo }); };
    const fauteVelo = (s, nom) => { if (s.combo > 1) s.journal.push({ t: s.t, type: "faute", nom, n: s.combo }); s.combo = 0; s.comboT = 0; };
    const dansLeVert = c => c >= RVE.vert[0] && c <= RVE.vert[1];
    const partir = s => { if (s.phase === "fiche") { s.phase = "course"; s.tp = 0; } };
    // Le joueur appuie (il pédale tant qu'il tient) : rend vrai si l'appui a lancé le chrono. Il relâche : roue libre.
    const appuiVelo = s => { if (s.fini) return false; s.tient = true; if (s.phase === "fiche" && s.tp >= RVE.ficheMin) { partir(s); return true; } return false; };
    const relacheVelo = s => { s.tient = false; };
    // Changer de vitesse : sens = 1 (plus dur) ou -1 (plus facile). La chaîne saute : un court instant sans transmission.
    const vitesseVelo = (s, sens) => {
      if (s.fini || s.phase !== "course") return false;
      const n = borne(s.vit + (sens > 0 ? 1 : -1), 0, RVE.dev.length - 1);
      if (n === s.vit) return false;
      // Le changement sera jugé un instant plus tard : utile (l'aiguille touchait le bord du vert, du bon côté) ou à contretemps.
      const c = cadenceVelo(s), d = sens > 0 ? 1 : -1, utile = s.tient && s.pied <= 0 && (d > 0 ? c >= RVE.vert[1] - RVE.marge : c <= RVE.vert[0] + RVE.marge && s.v > 1), retour = d === -s.sensV && s.t - s.sensT < RVE.aller;
      s.juge = { t: s.t + RVE.juge, utile: utile && !retour, tort: s.tient && s.pied <= 0 && dansLeVert(c) && !retour && c > RVE.vert[0] + 2 * RVE.marge && c < RVE.vert[1] - 2 * RVE.marge };
      s.sensV = d; s.sensT = s.t;
      s.vit = n; s.coupe = RVE.coupe; s.changes++; return true;
    };
    const unPasVelo = (s, duree) => {
      const dt = VE_PAS;
      if (s.phase === "fiche") { s.tp += dt; if (s.tp >= RVE.ficheMax) partir(s); return; }
      s.t += dt; s.tp += dt;
      if (s.t >= duree) { s.fini = true; s.pedale = false; return; }
      if (s.coupe > 0) s.coupe -= dt;
      if (s.pied > 0) { s.pied -= dt; s.v = 0; }
      const p = penteVelo(s.x), d = RVE.dev[s.vit];
      s.pente = p; s.pedale = s.tient && s.pied <= 0; s.forme = formeVelo(s); s.cad = cadenceVelo(s);
      const transmet = s.pedale && s.coupe <= 0;
      const F = transmet ? forceVelo(s.v, s.vit, s.forme) : 0;
      s.watts = F * s.v;
      // L'aspiration : dans la roue d'un collègue, l'air freine moins.
      let asp = 0;
      for (const o of s.autres) { const e = o.x - s.x; if (e > 0.2 && e < RVE.aspiD) asp = Math.max(asp, 1 - e / RVE.aspiD); }
      s.asp = asp; s.aero = !s.pedale && s.v > RVE.vAero;
      const Fr = resisteVelo(s.x, s.v, (s.aero ? RVE.cdaAero : RVE.cda) * (1 - RVE.aspi * asp));
      // Braquet trop gros pour repartir dans la pente : pied à terre, et le petit braquet est remis d'office.
      if (transmet && s.v < 0.4 && F <= Fr) { s.cale += dt; if (s.cale >= RVE.calage) { s.cale = 0; s.pied = RVE.pied; s.pieds++; s.vit = 0; s.rt = 0; s.v = 0; s.juge = null; s.journal.push({ t: s.t, type: "pied" }); fauteVelo(s, "pied à terre"); } } else s.cale = 0;
      if (s.pied <= 0) { s.v = Math.max(0, s.v + (F - Fr) / RVE.masse * dt); if (s.v === 0 && !transmet) s.v = 0; }
      const dx = s.v * dt; s.x += dx; s.vmax = Math.max(s.vmax, s.v);
      if (s.pedale) { s.tour += s.cad / 60 * dt; s.pedT += dt; }
      // La réserve : elle se vide au-dessus de la puissance critique, se refait en dessous.
      const u = transmet ? Math.max(0, 1 - s.cad / RVE.copt) : 0, w = transmet ? borne((s.cad - RVE.copt) / (RVE.cmax - RVE.copt), 0, 1) : 0, meta = s.watts + RVE.pic * (RVE.force * u * u + RVE.vide * w * w);
      s.res = borne(s.res + (meta > RVE.cp ? RVE.cp - meta : RVE.recup * (RVE.cp - meta)) * dt, 0, RVE.reserve);
      if (!s.rupture && s.res <= RVE.rupture * RVE.reserve) { s.rupture = true; s.ruptures++; s.rt = 0; s.journal.push({ t: s.t, type: "rupture" }); fauteVelo(s, "rupture de stock"); }
      else if (s.rupture && s.res >= RVE.reprise * RVE.reserve) s.rupture = false;
      // Le rythme : du temps dans la bonne plage de cadence fait monter le niveau ; la roue libre en position aérodynamique et le
      // changement de vitesse le gèlent ; hors du vert, il fond après un temps de grâce.
      const vert = transmet && s.cad >= RVE.vert[0] && s.cad <= RVE.vert[1];
      if (vert) { s.rt = Math.min(RVE.niveaux * RVE.palier + 0.01, s.rt + dt); s.hors = 0; s.vertT += dt; }
      else if (s.aero || s.pedale && s.coupe > 0) s.hors = 0;
      else { s.hors += dt; if (s.hors > RVE.grace) s.rt = Math.max(0, s.rt - RVE.fonte * RVE.palier * dt); }
      s.niveau = Math.min(RVE.niveaux, Math.floor(s.rt / RVE.palier)); s.niveauMax = Math.max(s.niveauMax, s.niveau);
      s.pts += dx * (1 + RVE.prime * s.niveau);
      // Les combos : le changement de vitesse jugé, la roue d'un collègue, la descente à l'abri, la chaîne qui s'éteint.
      if (s.juge && s.t >= s.juge.t) { const q = s.juge; s.juge = null; if (s.pedale && s.pied <= 0) { if (q.utile && dansLeVert(s.cad)) gesteVelo(s, "Vitesse au cordeau", RVE.gVitesse); else if (q.tort && !dansLeVert(s.cad)) fauteVelo(s, "vitesse à contretemps"); } }
      s.aspT = asp > 0.3 ? s.aspT + dt : Math.max(0, s.aspT - dt * 0.5);
      if (p <= -0.05 && s.v > RVE.vAero) { if (!s.desc) s.desc = { t: 0, a: 0 }; s.desc.t += dt; if (s.aero) s.desc.a += dt; }
      else if (s.desc && p > -0.03) { const q = s.desc; s.desc = null; if (q.t > 1 && q.a >= RVE.abri * q.t) gesteVelo(s, "Descente à l'abri", RVE.gDescente); }
      if (s.combo > 0) { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; s.comboT = 0; } }
      // Les sommets : la prime de la montagne.
      while (s.sommet < VE_SOMMETS.length && s.x >= VE_SOMMETS[s.sommet].x) { const c = VE_SOMMETS[s.sommet++]; s.cols++; if (c.genre === "site") s.livraisons++; s.primes += c.pts; s.pts += c.pts; s.journal.push({ t: s.t, type: "col", nom: c.nom, pts: c.pts, genre: c.genre, x: c.x }); if (transmet && dansLeVert(s.cad)) gesteVelo(s, "Sommet au train", RVE.gSommet); }
      // Les collègues : ils roulent à leur train ; les doubler rapporte.
      for (const o of s.autres) {
        o.v = Math.max(1.5, o.v + (o.w / Math.max(o.v, 1.5) - resisteVelo(o.x, o.v, RVE.cda)) / RVE.masse * dt); o.x += o.v * dt;
        if (!o.passe && s.x > o.x + RVE.double) { o.passe = true; const g = RVE.passe + RVE.passePlus * s.doubles; s.doubles++; s.primes += g; s.pts += g; s.journal.push({ t: s.t, type: "double", i: o.i, pts: g }); if (s.aspT >= RVE.aspiMin) gesteVelo(s, "Coup d'aspiration", RVE.gAspi); s.aspT = 0; }
      }
    };
    const pasVelo = (s, dt, duree) => { s.acc += dt; while (s.acc >= VE_PAS && !s.fini) { s.acc -= VE_PAS; unPasVelo(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteVelo = s => RVE.seuils.filter(p => s.pts >= p).length;
    const brutVelo = s => Math.min(RVE.plafond, Math.round(s.pts));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const VE_H = 500;
    const velo = (el, opt) => {
      const duree = opt.duree || 90, { cv, ctx, liberer } = monter(el, VE_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "L'échappée du préparatoire. Une étape de montagne à vélo, vue de profil. Appuyez et tenez (doigt, clic ou Espace) pour pédaler ; glissez vers le haut pour passer une vitesse plus dure, vers le bas pour une vitesse plus facile (ou flèches haut et bas, ou la molette). Gardez l'aiguille du compte-tours dans le vert quand la pente change. Dans les vraies descentes, relâchez : le coureur se couche sur le vélo et refait sa réserve. Le coureur part de La Roche-sur-Yon, un sac isotherme de préparations sur le dos, et livre cinq sites : Mont Aigu, Mont-Luçon, Mont Challans, Fontenay-le-Mont, puis retour à La Roche-sur-Yon. Doublez les collègues de l'échappée, franchissez les sommets et enchaînez les beaux gestes (vitesse passée au bon moment, sommet franchi dans le vert, collègue doublé après avoir pris sa roue, descente en position aérodynamique) pour faire grimper le combo.");
      const s = creerVelo(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", NEIGE = "#F4EFFB", OMBRE = "#CFC3EE", ACIER = "#C9CCDD";
      const S = 46, EX = 2, XR = 122, YR = 352, HAUT = 96, BAS = 404, CRAN = 24, NV = RVE.dev.length;   // S : pixels par mètre ; EX : relief accentué à l'écran ; CRAN : course du doigt par vitesse
      const lerp = (a, b, u) => a + (b - a) * u, doux = veDoux, kmh = v => Math.round(v * 3.6);
      let clos = false, minuterie = 0, tv = 0, vuJ = 0, vuNiv = 0, doigt = null, yRef = 0, clavier = false, geste = -9, sensVu = 0, clac = -9, joie = -9, niveauT = -9;
      let aero = 0, danse = 0, vuX = 0, roule = 0, saut = 0, comboT = -9, gesteA = null, secousse = -9;
      const colis = [];                                                                              // les préparations qui volent du sac vers l'équipe du site
      const confs = [], gouttes = [], flocons = [], annonces = [], poudre = [];
      const confettis = n => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: HAUT + 10 - Math.random() * 40, vx: (Math.random() - 0.5) * 30, vy: 70 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const annoncer = (t, fond, coul) => { annonces.push({ t, fond, coul, n: tv }); if (annonces.length > 3) annonces.shift(); };
      /* Les commandes : appuyer et tenir pour pédaler, glisser vers le haut ou le bas pour changer de vitesse. */
      const yDe = e => { const r = cv.getBoundingClientRect(); return (e.clientY - r.top) / r.height * VE_H; };
      const changer = sens => { if (clos) return; if (vitesseVelo(s, sens)) { vib("tic"); clac = tv; sensVu = sens; geste = tv; } };
      const pedaler = () => { if (clos) return; if (appuiVelo(s)) vib("ok"); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; yRef = yDe(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} clavier = false; pedaler(); };
      const glisse = e => {
        if (doigt !== e.pointerId) return;
        const y = yDe(e);
        while (yRef - y >= CRAN) { yRef -= CRAN; changer(1); }
        while (y - yRef >= CRAN) { yRef += CRAN; changer(-1); }
      };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; relacheVelo(s); };
      const molette = e => { e.preventDefault(); if (Math.abs(e.deltaY) > 2) changer(e.deltaY < 0 ? 1 : -1); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIENT = { " ": 1, Spacebar: 1, Enter: 1 };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIENT) { e.preventDefault(); if (!e.repeat) { clavier = true; pedaler(); } }
        else if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); clavier = true; if (!e.repeat) changer(1); }
        else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); clavier = true; if (!e.repeat) changer(-1); }
      };
      const relacheT = e => { if (e.key in TIENT && doigt === null) relacheVelo(s); };
      const perdu = () => { doigt = null; relacheVelo(s); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("wheel", molette, { passive: false }); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("wheel", molette); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const membre = (g, pts, large, coul, bord) => { for (const [w, c] of [[large + 3.6, bord || N], [large, coul]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); } };
      // L'articulation entre deux segments de longueurs l1 et l2 : des deux positions possibles, celle qui va le plus loin dans la direction (kx, ky).
      const pli = (ax, ay, bx, by, l1, l2, kx, ky) => {
        const dx = bx - ax, dy = by - ay, d = borne(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * kx + p[1] * ky >= q[0] * kx + q[1] * ky ? p : q;
      };
      /* Le fond, peint une fois hors écran : le ciel du soir, puis trois plans qui défilent à des allures différentes (montagnes, forêt, sapins du bord). */
      const LF = 720, HF = BAS - HAUT;
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); return [c, g]; };
      const sapin = (g, x, y, h, coul, neige) => {
        g.fillStyle = "#3B2412"; g.fillRect(x - h * 0.04, y - h * 0.12, h * 0.08, h * 0.12);
        for (let i = 0; i < 3; i++) { const b = y - h * (0.1 + i * 0.27), l = h * (0.3 - i * 0.07), t = b - h * 0.42; g.fillStyle = coul; g.beginPath(); g.moveTo(x - l, b); g.lineTo(x, t); g.lineTo(x + l, b); g.closePath(); g.fill();
          if (neige) { g.fillStyle = neige; g.beginPath(); g.moveTo(x, t); g.lineTo(x - l * 0.55, t + (b - t) * 0.6); g.lineTo(x - l * 0.2, t + (b - t) * 0.48); g.lineTo(x + l * 0.1, t + (b - t) * 0.62); g.lineTo(x + l * 0.5, t + (b - t) * 0.55); g.closePath(); g.fill(); } }
      };
      const CIEL = (() => {
        const [c, g] = calque(W, HF), h = suite(31);
        g.fillStyle = degrade(g, 0, 0, 0, HF, 0, "#170845", 0.45, "#4A2C9C", 0.78, "#B67FCB", 1, "#F2C9D8"); g.fillRect(0, 0, W, HF);
        for (let i = 0; i < 70; i++) { const y = h() * HF * 0.6; g.fillStyle = "rgba(255,251,242," + (0.25 + 0.6 * h()) * (1 - y / (HF * 0.65)) + ")"; g.beginPath(); g.arc(h() * W, y, 0.5 + h() * 0.8, 0, 6.3); g.fill(); }
        const lune = g.createRadialGradient(64, 70, 4, 64, 70, 60); lune.addColorStop(0, "rgba(255,251,242,.35)"); lune.addColorStop(1, "rgba(255,251,242,0)"); g.fillStyle = lune; g.fillRect(0, 0, 140, 140);
        g.fillStyle = "#FFF6D8"; g.beginPath(); g.arc(64, 70, 15, 0, 6.3); g.fill(); g.fillStyle = "rgba(201,182,87,.35)"; for (const [x, y, r] of [[59, 65, 3.4], [69, 75, 2.4], [66, 62, 1.6]]) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
        return c;
      })();
      const PLANS = (() => {
        const l = [];
        { // Les cimes, au loin : crêtes enneigées.
          const [c, g] = calque(LF, HF), h = suite(5), pics = []; for (let i = 0; i < 9; i++) pics.push([i * 80 + h() * 40, 70 + h() * 70, 46 + h() * 34]);
          const crete = (x, base) => { let y = base; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const u = Math.abs(x - px - d) / pl; if (u < 1) y = Math.min(y, base - ph * (1 - u) * (0.85 + 0.15 * Math.cos(u * 9))); } return y; };
          for (const [base, coul, cap] of [[212, "#5A3FAE", "rgba(244,239,251,.85)"]]) {
            g.fillStyle = degrade(g, 0, 60, 0, 230, 0, coul, 1, "#8D6CC9"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 2) g.lineTo(x, crete(x, base)); g.lineTo(LF, HF); g.closePath(); g.fill();
            g.fillStyle = cap; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = base - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x - pl * 0.3, y + ph * 0.34); g.lineTo(x - pl * 0.12, y + ph * 0.24); g.lineTo(x + pl * 0.04, y + ph * 0.38); g.lineTo(x + pl * 0.18, y + ph * 0.26); g.lineTo(x + pl * 0.32, y + ph * 0.36); g.closePath(); g.fill(); }
          }
          l.push({ c, k: 0.012, y: 0 });
        }
        { // La forêt : collines boisées, quelques chalets aux fenêtres allumées.
          const [c, g] = calque(LF, HF), h = suite(11), col = x => 236 + 16 * Math.sin(x / LF * 6.283 * 2) + 9 * Math.sin(x / LF * 6.283 * 5 + 1);
          g.fillStyle = degrade(g, 0, 200, 0, HF, 0, "#3A2488", 1, "#6C52B8"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 3) g.lineTo(x, col(x)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 64; i++) { const x = h() * LF, t = 18 + h() * 22, y = col(x) + 4 + h() * 26; for (const d of [-LF, 0, LF]) sapin(g, x + d, y, t, "#22145E", "rgba(244,239,251,.55)"); }
          for (const x of [150, 420, 610]) { const y = col(x) + 12; g.fillStyle = "#2A1A55"; g.fillRect(x - 11, y - 12, 22, 12); g.fillStyle = "#EFE9FB"; g.beginPath(); g.moveTo(x - 15, y - 11); g.lineTo(x, y - 23); g.lineTo(x + 15, y - 11); g.closePath(); g.fill(); g.fillStyle = Y; g.fillRect(x - 7, y - 8, 4.5, 4.5); g.fillRect(x + 2.5, y - 8, 4.5, 4.5); }
          l.push({ c, k: 0.05, y: 0 });
        }
        { // Les sapins du bord de la route, sous la neige, avec leurs guirlandes.
          const [c, g] = calque(LF, HF), h = suite(23), T = [Y, O, P, B, C];
          g.fillStyle = degrade(g, 0, 262, 0, HF, 0, "#D9CEF2", 1, NEIGE); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 4) g.lineTo(x, 268 + 5 * Math.sin(x / LF * 6.283 * 3)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 11; i++) { const x = i * 65.4 + h() * 26, t = 62 + h() * 44, y = 276 + h() * 12, lum = h() < 0.6;
            for (const d of [-LF, 0, LF]) { sapin(g, x + d, y, t, "#1F5C49", "rgba(244,239,251,.9)"); if (lum) for (let j = 0; j < 7; j++) { const u = j / 6, yy = y - t * (0.2 + 0.6 * u), ll = t * 0.24 * (1 - u * 0.7); g.fillStyle = T[(i + j) % 5]; g.beginPath(); g.arc(x + d + ll * Math.sin(j * 2.4 + i), yy, 1.7, 0, 6.3); g.fill(); } } }
          l.push({ c, k: 0.22, y: 0 });
        }
        return l;
      })();
      // Le premier plan, devant la route : congères et touffes sous la neige, qui filent plus vite que tout le reste.
      const DEVANT = (() => {
        const [c, g] = calque(LF, 40), h = suite(47), dos = x => 22 + 7 * Math.sin(x / LF * 6.283 * 4) + 4 * Math.sin(x / LF * 6.283 * 9 + 2);
        g.fillStyle = degrade(g, 0, 10, 0, 40, 0, NEIGE, 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, 40); for (let x = 0; x <= LF; x += 3) g.lineTo(x, dos(x)); g.lineTo(LF, 40); g.closePath(); g.fill();
        g.strokeStyle = "rgba(122,99,201,.45)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= LF; x += 3) x ? g.lineTo(x, dos(x)) : g.moveTo(x, dos(x)); g.stroke();
        for (let i = 0; i < 14; i++) { const x = 20 + i * 50 + h() * 24, y = dos(x) + 2; g.strokeStyle = "#5B4A9C"; g.lineWidth = 1.4; g.lineCap = "round"; g.beginPath(); for (const a of [-0.7, -0.25, 0.2, 0.65]) { g.moveTo(x, y); g.lineTo(x + Math.sin(a) * (6 + h() * 5), y - Math.cos(a) * (6 + h() * 5)); } g.stroke(); }
        return c;
      })();
      /* Le repère de la route : abscisse et hauteur à l'écran d'un point de l'étape, relief accentué. */
      const ex = wx => XR + (wx - s.x) * S, ey = wx => YR - (altVelo(wx) - altVelo(s.x)) * S * EX, inclin = wx => Math.atan(penteVelo(wx) * EX);
      // Une roue : pneu, jante, rayons (ou un voile quand elle tourne trop vite pour qu'on les compte), moyeu.
      const roue = (x, y, rot, vite, pleine) => {
        ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.3); ctx.stroke();
        // La roue pleine du joueur : un disque crème au logo de l'unité, qui tourne avec elle (demande du pharmacien, 9 décembre).
        if (pleine && logo.complete && logo.naturalWidth) {
          ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, y, 12.4, 0, 6.3); ctx.fill();
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.arc(0, 0, 12.2, 0, 6.3); ctx.clip(); ctx.drawImage(logo, -12.4, -12.4, 24.8, 24.8); ctx.restore();
          ctx.strokeStyle = ACIER; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 12.2, 0, 6.3); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.3); ctx.fill();
          return;
        }
        ctx.strokeStyle = ACIER; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, 11.6, 0, 6.3); ctx.stroke();
        if (vite > 0.55 && !calme) { ctx.fillStyle = "rgba(201,204,221," + (0.16 + 0.2 * vite) + ")"; ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.3); ctx.fill(); }
        ctx.strokeStyle = "rgba(201,204,221," + (calme ? 0.9 : 1 - 0.75 * vite) + ")"; ctx.lineWidth = 0.9; ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 6; ctx.moveTo(x + Math.cos(a) * 11.4, y + Math.sin(a) * 11.4); ctx.lineTo(x - Math.cos(a) * 11.4, y - Math.sin(a) * 11.4); } ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.3); ctx.fill();
      };
      // Un coureur sur son vélo, de profil, posé sur la route au point (x, y), incliné de a. Repère local : origine au sol sous le pédalier.
      //  q : { tour (tours de pédalier), rot (angle des roues), aero, danse (0 à 1), pied (pied à terre), joie, mine, vit (vitesse engagée), vite (0 à 1), maillot, casque, logo (le joueur : logo sur le maillot et roue arrière pleine au logo) }
      function coureur(x, y, a, q) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
        ctx.fillStyle = "rgba(13,2,40,.22)"; ctx.beginPath(); ctx.ellipse(4, 1.5, 32, 3.6, 0, 0, 6.3); ctx.fill();
        if (q.saut) ctx.translate(0, -q.saut);                                                       // sur une crête prise vite, le vélo décolle un peu (l'ombre reste au sol)
        const th = q.tour * 6.2832, PY = -12.5, AR = [-19, -15.5], AV = [27, -15.5];
        const ped = k => { const t = th + (k ? Math.PI : 0); return [8 * Math.cos(t), PY + 8 * Math.sin(t)]; };
        const bob = q.danse * Math.sin(th * 2) * 1.6;
        const hanche = [lerp(lerp(-8, -2, q.danse), -10, q.aero), lerp(lerp(-48, -52, q.danse), -47, q.aero) + bob];
        const epaule = [hanche[0] + lerp(lerp(17, 15, q.danse), 23, q.aero), hanche[1] + lerp(lerp(-15, -16, q.danse), -5.5, q.aero) + (q.mine === "vide" ? 3 : 0)];
        const mainB = [lerp(24, 25.5, q.aero), lerp(-48, -40, q.aero)], tete = [epaule[0] + lerp(6, 8.5, q.aero), epaule[1] + lerp(-8.5, -4, q.aero) + (q.mine === "vide" ? 2 : 0)];
        const jambe = (k, loin) => {
          const p = q.pied && !k ? [7, -1.2] : ped(k), ch = [p[0] - 4, p[1] - 3.6], g = pli(hanche[0], hanche[1], ch[0], ch[1], 20.5, 20.5, 1, -0.25);
          membre(ctx, [g, ch], 5, loin ? "#D9B596" : PEAU);
          membre(ctx, [hanche, [lerp(hanche[0], g[0], 0.78), lerp(hanche[1], g[1], 0.78)]], 7, loin ? "#1B0550" : N, loin ? "#0D0228" : N);
          ctx.fillStyle = loin ? "#C2602D" : O; trait(ctx, 1.5); ctx.beginPath(); ctx.roundRect(p[0] - 6, p[1] - 3.4, 12.5, 5, 2.2); ctx.fill(); ctx.stroke();
          if (!(q.pied && !k)) { ctx.fillStyle = N; ctx.fillRect(p[0] - 3.2, p[1] + 1.2, 6.4, 1.6); }
        };
        const bras = (loin, leve) => { const m = leve ? [epaule[0] + 5, epaule[1] - 23] : mainB, c = pli(epaule[0], epaule[1], m[0], m[1], 12.5, 12.5, leve ? 1 : -0.4, leve ? 0 : 1); membre(ctx, [epaule, c, m], 4.4, loin ? "#D9B596" : PEAU); if (leve) { ctx.fillStyle = PEAU; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(m[0], m[1] - 1.5, 3, 0, 6.3); ctx.fill(); ctx.stroke(); } };
        // Derrière le cadre : la jambe et le bras du côté caché.
        jambe(1, true); bras(true, false);
        roue(AR[0], AR[1], q.rot, q.vite, q.logo); roue(AV[0], AV[1], q.rot + 0.4, q.vite);
        // Le cadre, la fourche, la tige de selle, le cintre.
        const selle = [-9.5, -45.5], douille = [19.5, -42], bas = [21, -34];
        for (const [w, c] of [[5.2, N], [2.6, q.cadre]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
          ctx.moveTo(0, PY); ctx.lineTo(-7.5, -38.5); ctx.lineTo(douille[0], douille[1]); ctx.lineTo(bas[0], bas[1]); ctx.lineTo(0, PY); ctx.lineTo(AR[0], AR[1]); ctx.lineTo(-7.5, -38.5); ctx.moveTo(bas[0], bas[1]); ctx.quadraticCurveTo(24, -24, AV[0], AV[1]); ctx.stroke(); }
        trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(-7.5, -38.5); ctx.lineTo(selle[0] + 1.2, selle[1] + 1); ctx.moveTo(douille[0], douille[1]); ctx.lineTo(20.5, -47); ctx.lineTo(24.5, -48.5); ctx.quadraticCurveTo(29.5, -47, 27, -41.5); ctx.lineTo(24.5, -39.5); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(selle[0] - 6.5, selle[1] - 2.4, 13, 3.6, 1.8); ctx.fill();
        // La transmission : plateau, chaîne, pignon (plus grand quand la vitesse est plus facile), manivelles et pédales.
        const rp = 2.6 + (NV - 1 - q.vit) * 0.55;
        ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, PY - 5.6); ctx.lineTo(AR[0], AR[1] - rp); ctx.moveTo(0, PY + 5.6); ctx.lineTo(AR[0] + 1, AR[1] + rp + 1.5); ctx.stroke();
        trait(ctx, 1.3); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.arc(AR[0], AR[1], rp, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, PY, 5.6, 0, 6.3); ctx.fill(); ctx.stroke();
        trait(ctx, 2.4); ctx.beginPath(); const p0 = ped(0), p1 = ped(1); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p0[0], p0[1]); ctx.stroke();
        // Le buste : maillot au logo de l'unité, dossard.
        membre(ctx, [hanche, epaule], 11.5, q.maillot);
        if (q.logo && logo.complete && logo.naturalWidth) { const mx = lerp(hanche[0], epaule[0], 0.55), my = lerp(hanche[1], epaule[1], 0.55); ctx.drawImage(logo, mx - 4.6, my - 4.6, 9.2, 9.2); }
        // Le sac isotherme du coureur (demande du pharmacien, 9 décembre) : il transporte les préparations vers les sites. Sangle, couvercle,
        // croix verte, scellé rouge qui pend ; une pastille par préparation encore à livrer.
        if (q.sac !== undefined) {
          const tx = epaule[0] - hanche[0], ty = epaule[1] - hanche[1], n = Math.hypot(tx, ty) || 1, ux = tx / n, uy = ty / n;
          trait(ctx, 2); ctx.beginPath(); ctx.moveTo(epaule[0] - ux * 2, epaule[1] - uy * 2); ctx.lineTo(hanche[0] + ux * 5 - uy * 3, hanche[1] + uy * 5 + ux * 3); ctx.stroke();
          ctx.save(); ctx.translate(lerp(hanche[0], epaule[0], 0.52) + uy * 11.5, lerp(hanche[1], epaule[1], 0.52) - ux * 11.5); ctx.rotate(Math.atan2(uy, ux));
          trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-10, -7, 20, 14, 3.2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(6, -7, 4, 14, [0, 3.2, 3.2, 0]); ctx.fill(); ctx.stroke();
          ctx.fillStyle = G; ctx.fillRect(-7.6, -1.3, 6.4, 2.6); ctx.fillRect(-5.7, -3.2, 2.6, 6.4);
          ctx.fillStyle = N; for (let i = 0; i < q.sac; i++) { ctx.beginPath(); ctx.arc(0.6 + (i % 3) * 2.2, i < 3 ? -3.4 : -0.6, 0.85, 0, 6.3); ctx.fill(); }
          ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-10, 5); ctx.lineTo(-12.5, 8.5 + (calme ? 0 : Math.sin(tv * 9) * 1.2)); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.arc(-12.8, 9.6 + (calme ? 0 : Math.sin(tv * 9) * 1.2), 2, 0, 6.3); ctx.fill();
          ctx.restore();
        }
        // La tête : casque sur la charlotte (on ne se refait pas), lunettes.
        trait(ctx, 1.8); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(tete[0], tete[1], 6.6, 0, 6.3); ctx.fill(); ctx.stroke();
        if (q.mine === "effort" || q.mine === "vide") { ctx.fillStyle = "rgba(236,119,57," + (q.mine === "vide" ? 0.7 : 0.4) + ")"; ctx.beginPath(); ctx.arc(tete[0] + 2.2, tete[1] + 2.4, 2.2, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(tete[0], tete[1], 6.6, Math.PI * 0.9, Math.PI * 1.75); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = q.casque; ctx.beginPath(); ctx.moveTo(tete[0] - 8.2, tete[1] - 1.4); ctx.quadraticCurveTo(tete[0] - 6.5, tete[1] - 10.5, tete[0] + 2, tete[1] - 9.2); ctx.quadraticCurveTo(tete[0] + 8.5, tete[1] - 7.6, tete[0] + 8.6, tete[1] - 3.2); ctx.lineTo(tete[0] - 3, tete[1] - 3.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(tete[0] + 1.6, tete[1] - 2.6, 5.6, 2.6, 1.2); ctx.fill();
        trait(ctx, 1.2); ctx.beginPath(); if (q.mine === "joie") ctx.arc(tete[0] + 3.2, tete[1] + 2, 2.2, 0.1 * Math.PI, 0.8 * Math.PI); else if (q.mine === "vide") ctx.arc(tete[0] + 3.6, tete[1] + 4.6, 1.8, 1.1 * Math.PI, 1.9 * Math.PI); else if (q.mine === "effort") ctx.arc(tete[0] + 3.8, tete[1] + 3, 1.3, 0, 6.3); else { ctx.moveTo(tete[0] + 2.4, tete[1] + 3); ctx.lineTo(tete[0] + 5.2, tete[1] + 3); } ctx.stroke();
        // Devant le cadre : la jambe et le bras du côté visible.
        jambe(0, false); bras(false, q.joie);
        ctx.restore();
      }
      const COLLEGUES = [[O, Y], [G, C], [B, O], [P, V], [Y, R], [R, C], [C, G], [V, Y], [O, B], [G, P]];   // maillot, casque
      const pastille = (t, x, y, px, fond, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      const pct = p => (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(Math.round(p * 100)) + " %";
      const teinte = p => p <= -0.02 ? B : p < 0.02 ? G : p < 0.065 ? Y : p < 0.1 ? O : R;
      /* Le profil de l'étape : ce qui arrive, sur 230 m, coloré selon la pente. */
      function profil() {
        const Y0 = 39, Y1 = HAUT, x0 = s.x - 30, L = 260, px = wx => 10 + (wx - x0) * 340 / L;
        ctx.fillStyle = NUIT; ctx.fillRect(0, Y0, W, Y1 - Y0);
        let lo = 1e9, hi = -1e9; for (let i = 0; i <= 52; i++) { const a = altVelo(x0 + i * 5); lo = Math.min(lo, a); hi = Math.max(hi, a); }
        const k = Math.min(2.4, 30 / (hi - lo + 0.5)), py = a => Y1 - 7 - (a - lo) * k;
        for (let i = 0; i < 52; i++) { const a = x0 + i * 5, b = a + 5; ctx.fillStyle = teinte(penteVelo(a + 2.5)); ctx.beginPath(); ctx.moveTo(px(a), Y1 - 2); ctx.lineTo(px(a), py(altVelo(a))); ctx.lineTo(px(b) + 0.5, py(altVelo(b))); ctx.lineTo(px(b) + 0.5, Y1 - 2); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = "rgba(13,2,40,.55)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 52; i++) { const a = x0 + i * 5; if (Math.round(a / 5) % 10 === 0) { ctx.moveTo(px(a), Y1 - 2); ctx.lineTo(px(a), py(altVelo(a))); } } ctx.stroke();
        for (const c of VE_SOMMETS) if (c.x > x0 + 4 && c.x < x0 + L - 4) { const X = px(c.x), Yc = py(altVelo(c.x)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 11); ctx.stroke(); ctx.fillStyle = c.x <= s.x ? "rgba(255,251,242,.45)" : c.genre === "site" ? C : c.genre === "service" ? P : Y; ctx.beginPath(); ctx.moveTo(X, Yc - 11); ctx.lineTo(X + 8, Yc - 8); ctx.lineTo(X, Yc - 5); ctx.closePath(); ctx.fill(); }
        for (const o of s.autres) if (o.x > x0 && o.x < x0 + L) { ctx.fillStyle = COLLEGUES[o.i][0]; ctx.strokeStyle = NUIT; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px(o.x), py(altVelo(o.x)) - 3.2, 2.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        const X = px(s.x), Ys = py(altVelo(s.x)); ctx.fillStyle = C; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(X, Ys - 4.5, 4.2, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = V; ctx.beginPath(); ctx.arc(X, Ys - 4.5, 2, 0, 6.3); ctx.fill();
        // Ce qui vient : le prochain changement de pente, le prochain sommet.
        const i = tronconVelo(s.x), k1 = VE_TR[i], nx = VE_TR[Math.min(i + 1, VE_TR.length - 1)], d = Math.max(0, Math.round(k1.x1 - s.x)), mot = p => p >= 0.02 ? "montée à " + Math.round(p * 100) + " %" : p <= -0.02 ? "descente à " + Math.round(-p * 100) + " %" : "plat";
        texte(ctx, "Pente " + pct(s.pente), 10, Y0 + 9.5, 10.5, teinte(s.pente), "left");
        if (s.phase === "course") texte(ctx, "Dans " + d + " m : " + mot(nx.p), W - 10, Y0 + 9.5, 10.5, C, "right");
        const c = VE_SOMMETS[s.sommet]; if (c && s.phase === "course") texte(ctx, c.nom + " : " + Math.max(0, Math.round(c.x - s.x)) + " m", W - 10, Y0 + 21.5, 8.6, "rgba(236,213,103,.95)", "right");
      }
      /* Le décor : le ciel, les trois plans, la route et son talus, les piquets, les bornes, les banderoles des sommets et leur public. */
      const PUBLIC = (() => { const h = suite(9), T = [O, G, B, P, Y, R, V, C]; return VE_SOMMETS.map(c => [0, 1, 2, 3, 4].map(j => ({ dx: -2.6 + j * 1.25 + (h() - 0.5) * 0.4, c: c.genre === "site" ? C : T[Math.floor(h() * 8)], ph: h() * 6.3, ch: c.genre === "site" || h() < 0.6 }))); })();
      // Une banderole tendue entre deux mâts, qui ondule au vent. Trois habillages : le panneau d'entrée de ville d'un site à livrer (fond
      // clair, liseré rouge, colis), le service (rose au ruban pour l'oncologie, rouge à la goutte pour l'hématologie), et le clin d'œil de
      // pharmacotechnie (fond nuit, flacon ou scellé). Dessous, une guirlande de fanions.
      function banderole(wx, nom, sous, genre) {
        const X = ex(wx), Yp = ey(wx), L = 1.95 * S, onde = k => calme ? 0 : Math.sin(tv * 4.2 + k * 0.9 + wx) * 1.7;
        for (const dx of [-1.95, 1.95]) { const xm = X + dx * S, ym = ey(wx + dx) - 6; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(xm, Yp - 134); ctx.stroke(); ctx.strokeStyle = genre === "site" ? C : Y; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = genre === "site" ? R : Y; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(xm, Yp - 136, 3.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        const onc = /Oncologie/.test(nom), fond = genre === "site" ? C : genre === "service" ? (onc ? P : R) : N, encre = genre === "site" ? N : genre === "service" ? (onc ? N : C) : Y, bord = genre === "site" ? R : genre === "service" ? N : Y;
        ctx.beginPath(); for (let i = 0; i <= 12; i++) { const x = X - L + i * L / 6, y = Yp - 131 + onde(i); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } for (let i = 12; i >= 0; i--) ctx.lineTo(X - L + i * L / 6, Yp - 103 + onde(i + 0.6));
        ctx.closePath(); ctx.fillStyle = fond; ctx.fill(); ctx.strokeStyle = bord; ctx.lineWidth = genre === "site" ? 3 : 2.2; ctx.lineJoin = "round"; ctx.stroke(); if (genre === "site") { ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.stroke(); }
        const ym = Yp - 117 + onde(6.3), xi = X - L + 15;
        // Le pictogramme, à gauche du nom.
        trait(ctx, 1.5);
        if (genre === "site") { ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(xi - 7, ym - 5.5, 14, 11, 2.4); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(xi - 7, ym - 5.5, 14, 3.2); ctx.strokeRect(xi - 7, ym - 5.5, 14, 3.2); ctx.fillStyle = G; ctx.fillRect(xi - 3.2, ym + 0.6, 6.4, 2); ctx.fillRect(xi - 1, ym - 1.6, 2, 6.4); }
        else if (genre === "service" && onc) { ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(xi - 4.5, ym + 7); ctx.bezierCurveTo(xi + 7, ym - 5, xi + 2, ym - 9, xi, ym - 5); ctx.bezierCurveTo(xi - 2, ym - 9, xi - 7, ym - 5, xi + 4.5, ym + 7); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.2; ctx.stroke(); }
        else if (genre === "service") { ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(xi, ym - 8); ctx.bezierCurveTo(xi + 8, ym + 1, xi + 5, ym + 7, xi, ym + 7); ctx.bezierCurveTo(xi - 5, ym + 7, xi - 8, ym + 1, xi, ym - 8); ctx.fill(); ctx.stroke(); }
        else if (genre === "scelle") { ctx.fillStyle = R; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a2 = i * Math.PI / 8, r2 = i % 2 ? 6 : 8; ctx.lineTo(xi + Math.cos(a2) * r2, ym + Math.sin(a2) * r2); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(xi, ym, 2.4, 0, 6.3); ctx.fill(); }
        else flacon(ctx, xi, ym + 1, 0, O);
        texte(ctx, nom, X + 9, ym - 4, nom.length > 17 ? 9.4 : 10.6, encre); texte(ctx, sous, X + 9, ym + 7.5, 7.2, genre === "site" ? "rgba(38,7,109,.8)" : genre === "service" && onc ? "rgba(38,7,109,.8)" : C);
        const T = genre === "site" ? [R, C] : genre === "service" ? [P, C, R] : [Y, O, P, B, G, C];
        for (let k = 0; k < 12; k++) { const fx = X - L + 5 + k * (2 * L - 10) / 11, fy = Yp - 102 + onde(k + 0.6), bat = calme ? 0 : Math.sin(tv * 7 + k) * 1.6; ctx.fillStyle = T[k % T.length]; ctx.beginPath(); ctx.moveTo(fx - 4, fy); ctx.lineTo(fx + 4, fy); ctx.lineTo(fx + bat, fy + 8.5); ctx.closePath(); ctx.fill(); }
      }
      function decor() {
        ctx.drawImage(CIEL, 0, HAUT, W, HF);
        const haut = altVelo(s.x);
        for (const p of PLANS) { const d = ((s.x * S * p.k) % LF + LF) % LF, yy = HAUT + Math.min(18, haut * p.k * 9); ctx.drawImage(p.c, -d, yy, LF, HF); if (d > LF - W) ctx.drawImage(p.c, LF - d, yy, LF, HF); }
        // Le talus de neige, puis la chaussée.
        const pts = []; for (let wx = s.x - 3.2; wx <= s.x + 5.8; wx += 0.2) pts.push([ex(wx), ey(wx)]);
        ctx.fillStyle = degrade(ctx, 0, YR - 60, 0, BAS, 0, NEIGE, 1, OMBRE); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 9); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        // Derrière la route : les piquets à neige tous les cinq mètres, les bornes tous les cinquante, les panneaux.
        const i0 = Math.ceil((s.x - 3.4) / 5), i1 = Math.floor((s.x + 6) / 5);
        for (let i = i0; i <= i1; i++) {
          const wx = i * 5, X = ex(wx), Yp = ey(wx) - 9;
          if (i % 10 === 0 && wx > 0) { trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 8, Yp - 17, 16, 18, [7, 7, 1, 1]); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(X - 8, Yp - 17, 16, 7, [7, 7, 0, 0]); ctx.fill(); ctx.stroke(); texte(ctx, String(wx), X, Yp - 5.5, 6.6, N); }
          else { ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 1); ctx.lineTo(X, Yp - 15); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(X, Yp); ctx.lineTo(X, Yp - 15); ctx.stroke(); ctx.strokeStyle = C; ctx.beginPath(); ctx.moveTo(X, Yp - 9); ctx.lineTo(X, Yp - 12.5); ctx.stroke(); }
        }
        // Les panneaux de pente, plantés dix mètres avant chaque montée ou descente franche.
        for (const k of VE_TR) { const wx = k.x0 - 10; if (Math.abs(k.p) < 0.065 || wx < s.x - 4 || wx > s.x + 6.5) continue; const X = ex(wx), Yp = ey(wx) - 9;
          ctx.strokeStyle = N; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(X, Yp); ctx.lineTo(X, Yp - 34); ctx.stroke();
          trait(ctx, 2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(X, Yp - 58); ctx.lineTo(X + 17, Yp - 30); ctx.lineTo(X - 17, Yp - 30); ctx.closePath(); ctx.fill(); ctx.strokeStyle = R; ctx.stroke();
          texte(ctx, Math.round(Math.abs(k.p) * 100) + "%", X, Yp - 38.5, 8.4, N); texte(ctx, k.p > 0 ? "▲" : "▼", X, Yp - 48, 6, N); }
        if (s.x < 9) banderole(1.6, "La Roche-sur-Yon", "Départ · " + VE_SITES + " sites à livrer", "site");
        // Les sommets : le public derrière la route, les deux mâts et la banderole.
        VE_SOMMETS.forEach((c, n) => {
          if (c.x < s.x - 5 || c.x > s.x + 7.5) return;
          for (const q of PUBLIC[n]) { const X = ex(c.x + q.dx), Yp = ey(c.x + q.dx) - 9, saute = calme ? 0 : Math.abs(Math.sin(tv * 6 + q.ph)) * 3;
            membre(ctx, [[X, Yp - 2], [X, Yp - 15 - saute]], 8, q.c); membre(ctx, [[X - 3, Yp - 13 - saute], [X - 8, Yp - 24 - saute]], 2.6, q.c); membre(ctx, [[X + 3, Yp - 13 - saute], [X + 8, Yp - 24 - saute]], 2.6, q.c);
            trait(ctx, 1.5); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, 0, 6.3); ctx.fill(); ctx.stroke(); if (q.ch) { ctx.fillStyle = B; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
          banderole(c.x, c.nom, (c.genre === "site" ? "Livraison" : c.genre === "service" ? "Service" : "Sommet") + " · prime +" + c.pts, c.genre || (/Scellé|Libération/.test(c.nom) ? "scelle" : "flacon"));
        });
        // La chaussée : un ruban sombre, un liseré clair, des joints qui défilent.
        ctx.strokeStyle = "#2E2060"; ctx.lineWidth = 11; ctx.lineJoin = "round"; ctx.lineCap = "butt"; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] + 4.5) : ctx.moveTo(p[0], p[1] + 4.5)); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 1.4; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 0.4) : ctx.moveTo(p[0], p[1] - 0.4)); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.22)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = Math.ceil(s.x - 3.2); i <= s.x + 5.8; i++) { const a = inclin(i), X = ex(i), Yj = ey(i); ctx.moveTo(X + Math.sin(a) * 1.5, Yj + 1.5); ctx.lineTo(X + Math.sin(a) * 8.5, Yj + 8.5); } ctx.stroke();
        // Sous la route : le talus dans l'ombre.
        ctx.fillStyle = degrade(ctx, 0, YR, 0, BAS, 0, "#B9A6F0", 1, "#7A63C9"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] + 10); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,251,242,.3)"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = Math.ceil((s.x - 3.4) / 1.7); i * 1.7 <= s.x + 6; i++) { const X = ex(i * 1.7), Yt = ey(i * 1.7) + 17 + (i * 37 % 11); ctx.moveTo(X, Yt); ctx.lineTo(X + 7, Yt); } ctx.stroke();
      }
      /* Les instruments, posés dans le ciel : le flacon de réserve, la vitesse, le rythme, et le compte-tours avec la vitesse engagée. */
      function instruments() {
        // Le flacon de réserve.
        const r = s.res / RVE.reserve, fx = 14, fy = 110, alerte = s.rupture || r < 0.15, vif = alerte && !calme && Math.floor(tv * 4) % 2 === 0;
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.beginPath(); ctx.roundRect(6, 102, 150, 70, 12); ctx.fill();
        trait(ctx, 2); ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.clip(); ctx.fillStyle = s.rupture ? R : r > 0.5 ? G : r > 0.25 ? Y : O; ctx.fillRect(fx, fy + 54 - 44 * r, 24, 44 * r); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(fx + 3, fy + 12, 4, 40); ctx.restore();
        ctx.strokeStyle = vif ? R : C; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.stroke();
        ctx.fillStyle = vif ? R : C; ctx.beginPath(); ctx.roundRect(fx + 6, fy + 2, 12, 8, 2); ctx.fill(); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(fx + 4, fy - 2, 16, 5, 2); ctx.fill();
        texte(ctx, "RÉSERVE", 46, 116, 7.6, "rgba(255,251,242,.75)", "left"); texte(ctx, Math.round(r * 100) + " %", 46, 129, 13, s.rupture ? "#FFB59E" : C, "left");
        texte(ctx, kmh(s.v) + " km/h", 149, 121, 13.5, C, "right"); if (s.asp > 0.05) texte(ctx, "aspiration", 149, 134, 7.6, B, "right");
        // Le rythme : le niveau et l'avancée vers le suivant.
        const u = s.niveau >= RVE.niveaux ? 1 : (s.rt - s.niveau * RVE.palier) / RVE.palier, kN = calme ? 1 : 1 + Math.max(0, 0.25 - (tv - niveauT)) * 1.1;
        ctx.save(); ctx.translate(100, 154); ctx.scale(kN, kN);
        ctx.fillStyle = s.niveau ? "rgba(236,213,103,.96)" : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.roundRect(-46, -11, 92, 22, 11); ctx.fill();
        texte(ctx, s.niveau ? "Rythme ×" + String(Math.round((1 + RVE.prime * s.niveau) * 10) / 10).replace(".", ",") : "Rythme", 0, -1.5, 10.4, s.niveau ? N : "rgba(255,251,242,.7)");
        ctx.fillStyle = s.niveau ? "rgba(38,7,109,.25)" : "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(-34, 5.5, 68, 2.6, 1.3); ctx.fill(); ctx.fillStyle = s.niveau ? N : Y; ctx.beginPath(); ctx.roundRect(-34, 5.5, Math.max(1.5, 68 * borne(u, 0, 1)), 2.6, 1.3); ctx.fill();
        ctx.restore();
        // Le combo : la chaîne de beaux gestes, et le temps qu'il reste pour l'allonger.
        if (s.combo > 0) { const kC = calme ? 1 : 1 + Math.max(0, 0.22 - (tv - comboT)) * 1.6;
          ctx.save(); ctx.translate(81, 192); ctx.scale(kC, kC); ctx.fillStyle = O; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-58, -13, 116, 26, 13); ctx.fill(); ctx.strokeStyle = C; ctx.stroke();
          texte(ctx, "COMBO ×" + s.combo, 0, -2, 12.5, C); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.roundRect(-44, 7, 88, 2.8, 1.4); ctx.fill(); ctx.fillStyle = s.comboT < 3 ? Y : C; ctx.beginPath(); ctx.roundRect(-44, 7, Math.max(1.5, 88 * s.comboT / RVE.comboDelai), 2.8, 1.4); ctx.fill(); ctx.restore(); }
        if (gesteA && tv - gesteA.n < 1.4 && !clos) pastille(gesteA.t, 81, 218, 9.4, gesteA.ok ? "rgba(255,251,242,.95)" : "rgba(13,2,40,.8)", gesteA.ok ? N : "#FFB59E", calme ? 1 : 1 + Math.max(0, 0.14 - (tv - gesteA.n)) * 1.5);
        // Le compte-tours : la cadence de pédalage, la plage verte, et la vitesse engagée au centre.
        const cx = 276, cy = 176, R0 = 50, A0 = Math.PI * 160 / 180, AT = Math.PI * 220 / 180, CM = 150, ang = c => A0 + AT * borne(c, 0, CM) / CM;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.beginPath(); ctx.arc(cx, cy, R0 + 12, 0, 6.3); ctx.fill();
        if (!calme && gesteA && gesteA.ok && tv - gesteA.n < 0.35) { const u = (tv - gesteA.n) / 0.35; ctx.strokeStyle = "rgba(95,224,168," + (1 - u) + ")"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, R0 + 12 + u * 10, 0, 6.3); ctx.stroke(); }
        const arc = (c0, c1, coul, w) => { ctx.strokeStyle = coul; ctx.lineWidth = w; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(cx, cy, R0, ang(c0), ang(c1)); ctx.stroke(); };
        const cad = s.cad, tourne = s.pedale && s.coupe <= 0, vert = cad >= RVE.vert[0] && cad <= RVE.vert[1];
        arc(0, RVE.vert[0] - 1, "rgba(236,119,57,.6)", 8); arc(RVE.vert[0], RVE.vert[1], tourne && vert ? "#5FE0A8" : G, 11); arc(RVE.vert[1] + 1, CM, "rgba(216,64,43,.7)", 8);
        for (let c = 0; c <= CM; c += 15) { const a = ang(c), l = c % 30 ? 4 : 7; ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R0 - 8), cy + Math.sin(a) * (R0 - 8)); ctx.lineTo(cx + Math.cos(a) * (R0 - 8 - l), cy + Math.sin(a) * (R0 - 8 - l)); ctx.stroke(); }
        texte(ctx, "en force", cx - 37, cy + 37, 6.6, "rgba(236,119,57,.95)"); texte(ctx, "dans le vide", cx + 34, cy + 37, 6.6, "rgba(255,160,140,.95)");
        const an = ang(cad), tremble = !calme && cad > CM - 12 ? Math.sin(tv * 60) * 0.03 : 0;
        ctx.strokeStyle = tourne ? (vert ? C : Y) : "rgba(255,251,242,.5)"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an + tremble) * 20, cy + Math.sin(an + tremble) * 20); ctx.lineTo(cx + Math.cos(an + tremble) * (R0 - 4), cy + Math.sin(an + tremble) * (R0 - 4)); ctx.stroke();
        // Au centre : la vitesse engagée, en grand.
        const kV = calme ? 1 : 1 + Math.max(0, 0.18 - (tv - clac)) * 1.6;
        ctx.save(); ctx.translate(cx, cy - 2); ctx.scale(kV, kV); ctx.fillStyle = tv - clac < 0.2 ? Y : C; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.3); ctx.fill(); texte(ctx, String(s.vit + 1), 0, 1, 22, N); ctx.restore();
        texte(ctx, Math.round(cad) + " tr/min", cx, cy + 25, 9, tourne ? (vert ? "#8FF0C4" : Y) : "rgba(255,251,242,.6)");
        // La consigne de changement : une flèche qui bat, du côté où glisser.
        const sens = !tourne && !(s.pedale && s.coupe > 0) ? 0 : cad > RVE.vert[1] && s.vit < NV - 1 ? 1 : cad < RVE.vert[0] && s.vit > 0 && s.t > 1.2 ? -1 : 0;
        if (sens && s.phase === "course" && !clos) { const bat = calme ? 0 : Math.sin(tv * 10) * 3, yy = cy + R0 + 27 - sens * bat; ctx.fillStyle = Y; trait(ctx, 2.2); ctx.beginPath(); ctx.moveTo(cx, yy - sens * 11); ctx.lineTo(cx + 14, yy + sens * 7); ctx.lineTo(cx - 14, yy + sens * 7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        return sens;
      }
      /* Le pupitre : la consigne du moment, et les huit vitesses. */
      function pupitre(sens) {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, VE_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const vert = s.pedale && s.cad >= RVE.vert[0] && s.cad <= RVE.vert[1], haut = tactile ? "glissez vers le haut" : clavier ? "flèche haut" : "glissez vers le haut", bas = tactile ? "glissez vers le bas" : clavier ? "flèche bas" : "glissez vers le bas";
        let t, coul = C;
        if (clos) { t = "Chrono tombé : étape terminée"; coul = Y; }
        else if (s.phase === "fiche") { t = "Le chrono partira à votre premier appui"; }
        else if (s.pied > 0) { t = "Pied à terre : braquet trop gros, on repart sur la 1"; coul = "#FFB59E"; }
        else if (s.rupture) { t = s.pente < -0.02 ? "Rupture de stock : relâchez, la réserve se refait" : "Rupture de stock : tenez bon jusqu'à la descente"; coul = "#FFB59E"; }
        else if (!s.pedale) { t = s.aero ? (s.pente < -0.02 ? "Position aéro : la réserve se refait" : "Roue libre… appuyez pour relancer") : s.t < 3 ? (tactile ? "Appuyez et tenez pour pédaler" : "Tenez Espace ou le clic pour pédaler") : "Appuyez et tenez pour pédaler"; coul = s.aero && s.pente < -0.02 ? "#8FF0C4" : Y; }
        else if (sens > 0) { t = "Ça mouline : vitesse plus dure, " + haut; coul = Y; }
        else if (sens < 0) { t = "Ça force : vitesse plus facile, " + bas; coul = Y; }
        else if (s.pente < -0.035 && s.v > 9) { t = "Vraie descente : relâchez pour récupérer"; coul = "#8FF0C4"; }
        else if (vert) { t = s.asp > 0.15 ? "Dans la roue : l'aspiration vous porte" : s.niveau >= RVE.niveaux ? "Rythme au sommet : ne changez rien !" : "Dans le vert : le rythme monte"; coul = "#8FF0C4"; }
        else t = "Gardez l'aiguille dans le vert";
        texte(ctx, t, 180, BAS + 17, 11.4, coul);
        // Les huit vitesses : un pignon par case, de plus en plus petit ; la case engagée est dorée.
        const L = 33, GP = 5, x0 = 180 - (NV * L + (NV - 1) * GP) / 2, yb = BAS + 32;
        for (let i = 0; i < NV; i++) { const x = x0 + i * (L + GP), ici = i === s.vit, k = ici && !calme ? 1 + Math.max(0, 0.18 - (tv - clac)) * 1.2 : 1;
          ctx.save(); ctx.translate(x + L / 2, yb + 17); ctx.scale(k, k);
          ctx.fillStyle = ici ? Y : "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(-L / 2, -17, L, 34, 8); ctx.fill(); if (ici) { trait(ctx, 2); ctx.strokeStyle = C; ctx.stroke(); }
          const rp = 9.2 - i * 0.92; ctx.strokeStyle = ici ? N : "rgba(255,251,242,.55)"; ctx.lineWidth = 2; ctx.setLineDash([2.2, 1.6]); ctx.beginPath(); ctx.arc(-6, 0, rp, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
          texte(ctx, String(i + 1), 9, 1, 14, ici ? N : "rgba(255,251,242,.75)"); ctx.restore(); }
        texte(ctx, "▼ plus facile", x0 - 2, yb + 49, 8.6, sens < 0 ? Y : "rgba(255,251,242,.6)", "left"); texte(ctx, "plus dur ▲", x0 + NV * L + (NV - 1) * GP + 2, yb + 49, 8.6, sens > 0 ? Y : "rgba(255,251,242,.6)", "right");
        texte(ctx, tactile ? "doigt posé : on pédale" : "Espace ou clic tenu : on pédale", 180, yb + 49, 8, "rgba(255,251,242,.5)");
      }
      /* La fiche du départ, chrono en pause : l'étape en quatre vignettes, un pictogramme et deux mots chacune. */
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 70, GT = 8, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 222, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, VE_H - 39);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(14, 128, 332, 282, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 128, 332, 48, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "TOURNÉE DE LIVRAISON · " + Math.round(duree) + " S DE CHRONO", 180, 142, 9, Y); texte(ctx, "L'échappée du préparatoire", 180, 160, 16.5, C);
        texte(ctx, "Livrez les " + VE_SITES + " sites, l'aiguille du compte-tours dans le vert,", 180, 192, 10.2, N); texte(ctx, "et enchaînez les beaux gestes pour faire grimper le combo.", 180, 205, 10.2, N);
        const doigt = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const fleche = (x, y, dy, coul) => { ctx.strokeStyle = coul; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x, y - dy); ctx.lineTo(x, y + dy); ctx.moveTo(x - 6, y + dy - Math.sign(dy) * 6); ctx.lineTo(x, y + dy); ctx.lineTo(x + 6, y + dy - Math.sign(dy) * 6); ctx.stroke(); };
        const cadran = (x, y, c) => { ctx.lineCap = "butt"; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(236,119,57,.8)"; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI, Math.PI * 1.38); ctx.stroke(); ctx.strokeStyle = G; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI * 1.38, Math.PI * 1.66); ctx.stroke(); ctx.strokeStyle = "rgba(216,64,43,.8)"; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI * 1.66, Math.PI * 2); ctx.stroke(); const a = Math.PI * (1 + c); trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.3); ctx.fill(); };
        const pedalier = (x, y) => { trait(ctx, 2); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.3); ctx.fill(); ctx.stroke(); const a = calme ? 0.6 : tv * 5; trait(ctx, 2.8); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.stroke(); ctx.fillStyle = O; for (const q of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + q * Math.cos(a) * 14 - 5, y + q * Math.sin(a) * 14 - 2, 10, 4, 2); ctx.fill(); } };
        const TITRES = ["Appuyer", "Glisser ↑", "Glisser ↓", "Relâcher"], SOUS = ["et tenir : on pédale", "ça mouline : plus dur", "ça force : plus facile", "en descente : on récupère"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { pedalier(cx - 6, YT + 30); doigt(cx + 20, YT + 58, true); }
          else if (i === 1) { cadran(cx - 12, YT + 38, 0.88); fleche(cx + 20, YT + 30, -13, O); doigt(cx + 20, YT + 58, true); }
          else if (i === 2) { cadran(cx - 12, YT + 38, 0.16); fleche(cx + 20, YT + 30, 13, O); doigt(cx + 20, YT + 14, true); }
          else { ctx.strokeStyle = B; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + 10, YT + 24); ctx.lineTo(x + LT - 10, YT + 48); ctx.stroke(); trait(ctx, 2); ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.roundRect(cx - 7, YT + 8, 13, 22, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(cx - 5.5, YT + 16, 10, 12.5, 2.5); ctx.fill(); texte(ctx, "+", cx + 15, YT + 16, 13, G); doigt(cx + 20, YT + 58, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 10.6, N);
          const mots = SOUS[i].split(" : "); texte(ctx, mots[0], cx, YT + HT + 24, 7.4, "rgba(38,7,109,.78)"); texte(ctx, mots[1], cx, YT + HT + 33.5, 7.4, "rgba(38,7,109,.78)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        texte(ctx, tactile ? "" : "Au clavier : Espace tenu pour pédaler, flèches haut et bas pour les vitesses.", 180, 346, 7.8, "rgba(38,7,109,.7)");
        // L'invitation : le chrono part au premier appui.
        const pret = s.tp >= RVE.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 30, 15); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 381.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      function dessiner(dt) {
        tv += dt;
        // Les évènements de l'étape : sommets, dépassements, pied à terre, rupture de stock.
        for (; vuJ < s.journal.length; vuJ++) { const e = s.journal[vuJ];
          if (e.type === "col") { vib("bravo"); joie = tv; annoncer((e.genre === "site" ? "Livré à " + e.nom : e.nom) + " : +" + e.pts, G, C); if (!calme) confettis(30); if (e.genre === "site") colis.push({ t: tv, wx: e.x + 1 }); }
          else if (e.type === "geste") { vib(e.n >= 5 ? "bravo" : "coup"); comboT = tv; gesteA = { t: e.nom + " +" + e.pts, n: tv, ok: true }; }
          else if (e.type === "faute") { gesteA = { t: "Combo perdu : " + e.nom, n: tv, ok: false }; }
          else if (e.type === "double") { vib("ok"); annoncer("Collègue doublé : +" + e.pts, "rgba(255,251,242,.96)", N); }
          else if (e.type === "pied") { vib("rate"); secousse = tv; annoncer("Pied à terre !", R, C); }
          else if (e.type === "rupture") { vib("rate"); annoncer("Rupture de stock !", R, C); } }
        if (s.niveau !== vuNiv) { if (s.niveau > vuNiv) { vib("coup"); niveauT = tv; } vuNiv = s.niveau; }
        // La posture : couché sur le vélo en roue libre rapide, en danseuse quand ça force ou au démarrage.
        const force = s.pedale && s.pied <= 0 && s.cad < 62 && (s.pente > 0.03 || s.v < 3);
        aero += ((s.aero ? 1 : 0) - aero) * Math.min(1, 7 * dt); danse += ((force ? 1 : 0) - danse) * Math.min(1, 6 * dt);
        roule += (s.x - vuX) / 0.34; vuX = s.x;
        // Le tracé nerveux se sent : sur une crête prise vite, le vélo s'allège et décolle un peu ; un pied à terre secoue l'image.
        const courbe = (penteVelo(s.x + 1.5) - penteVelo(s.x - 1.5)) / 3, leve = calme ? 0 : borne((s.v * s.v * -courbe - 0.5) * 7, 0, 10);
        saut += (leve - saut) * Math.min(1, (leve > saut ? 9 : 5) * dt);
        const choc = !calme && tv - secousse < 0.3 ? (0.3 - (tv - secousse)) / 0.3 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.4 * choc, Math.cos(tv * 75) * 2 * choc);
        decor();
        // La neige qui tombe, emportée par la vitesse.
        if (!calme) { if (flocons.length < 26 && Math.random() < dt * 14) flocons.push({ x: Math.random() * (W + 120), y: HAUT - 4, vy: 26 + Math.random() * 24, r: 0.9 + Math.random() * 1.3, ph: Math.random() * 6.3 });
          ctx.fillStyle = "rgba(255,251,242,.85)"; for (let i = flocons.length - 1; i >= 0; i--) { const f = flocons[i]; f.y += f.vy * dt; f.x += (Math.sin(tv * 1.7 + f.ph) * 8 - s.v * 9) * dt; if (f.y > BAS - 6 || f.x < -6) { flocons.splice(i, 1); continue; } ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.fill(); } }
        // Les collègues de l'échappée, puis le joueur.
        for (const o of s.autres) { const X = ex(o.x); if (X < -50 || X > W + 50) continue; coureur(X, ey(o.x), inclin(o.x), { tour: calme ? 0.1 + o.i * 0.13 : tv * 1.25 + o.i * 0.37, rot: o.x / 0.34, aero: 0, danse: penteVelo(o.x) > 0.08 ? 0.8 : 0, pied: false, joie: false, mine: o.passe ? "calme" : "effort", vit: 3, vite: borne((o.v - 6) / 8, 0, 1), maillot: COLLEGUES[o.i][0], casque: COLLEGUES[o.i][1], cadre: C, logo: false }); }
        const fete = tv - joie < 1.1, mine = s.rupture ? "vide" : fete ? "joie" : s.pedale && (s.forme < 0.95 || danse > 0.4 || s.pente > 0.05) ? "effort" : "calme";
        // L'aspiration : des filets d'air autour du coureur. Le rythme : une auréole dorée sous les roues, de plus en plus vive.
        if (s.niveau >= 2) { const gl = ctx.createRadialGradient(XR + 4, YR - 14, 4, XR + 4, YR - 14, 58); gl.addColorStop(0, "rgba(236,213,103," + (0.12 + 0.05 * s.niveau) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(XR + 4, YR - 14, 58, 0, 6.3); ctx.fill(); }
        coureur(XR, YR, inclin(s.x), { tour: s.tour, rot: roule, aero, danse, pied: s.pied > 0, joie: fete && !s.aero, mine, vit: s.vit, vite: borne((s.v - 6) / 8, 0, 1), maillot: V, casque: Y, cadre: R, logo: true, saut, sac: VE_SITES - s.livraisons });
        // Une livraison : la préparation quitte le sac et vole jusqu'à l'équipe du site.
        for (let i = colis.length - 1; i >= 0; i--) { const q = colis[i], u = (tv - q.t) / 0.75; if (u >= 1) { colis.splice(i, 1); continue; }
          const x1 = ex(q.wx), y1 = ey(q.wx) - 34, x = lerp(XR - 12, x1, u), y = lerp(YR - 62, y1, u) - Math.sin(u * Math.PI) * 46;
          ctx.save(); ctx.translate(x, y); ctx.rotate(calme ? 0 : u * 7); trait(ctx, 1.6); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-7, -5.5, 14, 11, 2.4); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(-7, -5.5, 14, 3); ctx.fillStyle = G; ctx.fillRect(-3.2, 0.4, 6.4, 2); ctx.fillRect(-1, -1.8, 2, 6.4); ctx.restore(); }
        if (!calme) {
          const a = inclin(s.x);
          if (s.v > 9 || s.asp > 0.15) { const n = s.asp > 0.15 ? 6 : 4, f = Math.min(0.6, (s.v - 6) * 0.05 + s.asp * 0.4); ctx.strokeStyle = s.asp > 0.15 ? "rgba(143,199,232," + f + ")" : "rgba(255,251,242," + f + ")"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < n; i++) { const yy = YR - 14 - i * 11 - ((tv * 50 + i * 17) % 9), xx = XR - 34 - ((tv * 260 + i * 53) % 60); ctx.moveTo(xx, yy + Math.tan(a) * (XR - xx)); ctx.lineTo(xx - 12 - s.v, yy + Math.tan(a) * (XR - xx + 12 + s.v)); } ctx.stroke(); }
          // La neige soulevée par la roue arrière, la sueur quand la réserve baisse, l'étincelle du dérailleur.
          if (s.v > 4 && poudre.length < 24 && Math.random() < dt * s.v * 2.2) poudre.push({ x: XR - 26, y: YR - 2 + Math.sin(a) * 26, vx: -20 - Math.random() * 30, vy: -14 - Math.random() * 26, t: 0, r: 1.2 + Math.random() * 1.8 });
          for (let i = poudre.length - 1; i >= 0; i--) { const q = poudre[i]; q.t += dt; if (q.t > 0.5) { poudre.splice(i, 1); continue; } q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,251,242," + (0.8 * (1 - q.t / 0.5)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); }
          if (s.pedale && s.forme < 0.9 && gouttes.length < 10 && Math.random() < dt * 9 * (1.1 - s.forme)) gouttes.push({ x: XR + 14, y: YR - 70, vx: -30 - s.v * 4, vy: -16, t: 0 });
          for (let i = gouttes.length - 1; i >= 0; i--) { const q = gouttes[i]; q.t += dt; if (q.t > 0.6) { gouttes.splice(i, 1); continue; } q.vy += 240 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(143,199,232," + (1 - q.t / 0.6) + ")"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 1.5, 2.4, 0, 0, 6.3); ctx.fill(); }
          if (tv - clac < 0.22) { const u = (tv - clac) / 0.22; ctx.strokeStyle = "rgba(236,213,103," + (1 - u) + ")"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 6; i++) { const b = i * 1.05 + 0.3; ctx.moveTo(XR - 19 + Math.cos(b) * (4 + u * 5), YR - 15 + Math.sin(b) * (4 + u * 5)); ctx.lineTo(XR - 19 + Math.cos(b) * (8 + u * 9), YR - 15 + Math.sin(b) * (8 + u * 9)); } ctx.stroke(); }
        }
        // Les confettis d'un sommet : une pluie de gélules.
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
        { const d = ((s.x * S * 1.35) % LF + LF) % LF; ctx.drawImage(DEVANT, -d, BAS - 34, LF, 40); if (d > LF - W) ctx.drawImage(DEVANT, LF - d, BAS - 34, LF, 40); }
        ctx.restore();
        const sens = instruments();
        // Les annonces : la dernière en grand, sous le compte-tours.
        if (!clos) { const a = annonces[annonces.length - 1]; if (a && tv - a.n < 1.7) pastille(a.t, 180, 262, 13.5, a.fond, a.coul, calme ? 1 : 1 + Math.max(0, 0.16 - (tv - a.n)) * 1.8); }
        profil();
        if (s.phase === "fiche" && !clos) fiche();
        pupitre(sens);
        const note = noteVelo(s), pts = Math.round(s.pts);
        bandeau(ctx, pts + " pts · " + Math.round(s.x) + " m · " + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 190, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 230, 40, Y); texte(ctx, pts + (pts > 1 ? " points" : " point") + " · " + Math.round(s.x) + " m", 180, 272, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasVelo(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteVelo(s), brut = brutVelo(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), fois = "×" + String(Math.round((1 + RVE.prime * s.niveauMax) * 10) / 10).replace(".", ",");
            const bilan = Math.round(s.x) + " m d'étape en " + Math.round(duree) + " s, " + pl(s.livraisons, "site livré", "sites livrés") + " sur " + VE_SITES + ", " + pl(s.cols, "sommet franchi", "sommets franchis") + ", meilleur combo ×" + s.comboMax + " (" + pl(s.gestes, "beau geste", "beaux gestes") + "), " + pl(s.doubles, "collègue doublé", "collègues doublés") + ", " + Math.round(100 * s.vertT / Math.max(1, s.t)) + " % du temps dans le vert, meilleur rythme " + fois + ", pointe à " + kmh(s.vmax) + " km/h" + (s.ruptures ? ", " + pl(s.ruptures, "rupture de stock", "ruptures de stock") : "") + (s.pieds ? ", " + pl(s.pieds, "pied à terre", "pieds à terre") : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un point par mètre, multiplié par le rythme tenu dans le vert, plus les primes des sommets, des livraisons, des collègues doublés et des combos ; barème progressif, 10 sur 10 à partir de " + RVE.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, distance, sites livrés, meilleur combo.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [Math.round(s.x) + " m", "d'étape"], [s.livraisons + "/" + VE_SITES, s.livraisons > 1 ? "sites livrés" : "site livré"], ["×" + s.comboMax, "meilleur combo"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.velo = velo;
    Object.assign(api._coeur, { REGL_VELO: RVE, VE: { PAS: VE_PAS, TR: VE_TR, LONG: VE_LONG, SOMMETS: VE_SOMMETS, SITES: VE_SITES, COLLEGUES: VE_COLLEGUES }, creerVelo, pasVelo, appuiVelo, relacheVelo, vitesseVelo, penteVelo, altVelo, cadenceVelo, rendementVelo, forceVelo, formeVelo, resisteVelo, noteVelo, brutVelo });
  }
  /* ----- Fin [velo] ----- */

  /* ----- Repère [biathlon] : le biathlon ----- */
  // Le biathlon du préparatoire. Une course vue de profil, au pas de patineur, en trois boucles : départ, tir couché, deuxième boucle,
  // tir debout, dernière boucle jusqu'à l'arrivée (demande du pharmacien, 9 décembre). Le chrono de course tourne du premier appui à la
  // ligne d'arrivée, tir compris, comme en vrai ; une barrière horaire (la durée annoncée) arrête la course et la classe telle quelle.
  // Le ski : chaque toucher est une poussée (une jambe, puis l'autre, avec les deux bâtons). Une poussée donnée au bon moment, quand la
  // glisse de la précédente s'achève, rend tout son élan ; trop tôt, elle se perd dans la neige ; trop tard, on a déjà ralenti. Le bon
  // rythme est plus serré dans les côtes, plus ample sur le plat ; en vraie descente, on lâche tout : position de recherche de vitesse,
  // et le pouls retombe. Chaque poussée fait monter le pouls ; au-delà du seuil, dans le rouge, les jambes ne rendent plus.
  // Le tir : cinq bouchons noirs à sceller par séance, avec la carabine à bouchons, sous un compte à rebours. Doigt posé : on bloque sa
  // respiration (la mire ne respire plus, mais l'apnée ne dure pas) ; glisser : on guide la mire ; relâcher : le coup part. La mire tremble
  // à chaque battement du cœur (le pouls de la course se paie au tir, il retombe si l'on attend, mais le compte à rebours presse),
  // le vent la pousse ; debout, le corps oscille en plus : la cible est plus grande, mais la mire danse bien davantage.
  // Chaque bouchon manqué coûte un anneau de pénalité, à skier aussitôt (règle du sprint) : la faute se paie en temps de course.
  // Le classement : un capital de points (la distance parcourue, le temps gagné sur la barrière, les bouchons scellés, les combos).
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-biathlon.js) : ils fixent la difficulté. Unités réelles (m, s, m/s, pulsations/min).
    // La glisse : g : pesanteur ; mu : frottement des skis sur la neige ; air, airSchuss : traînée (par kg) debout et en position de recherche
    //  de vitesse ; schussV, schussT : vitesse et temps sans poussée à partir desquels le skieur se met en boule ; elan : gain de vitesse
    //  d'une poussée parfaite à l'arrêt, divisé par (1 + v / v0) et annulé à vlim (au-delà, pousser ne sert plus) ;
    //  cycle : durée du bon rythme sur le plat, raccourcie de cyclePente par unité de pente (bornée de cycleMin à cycleMax) ;
    //  fen : fenêtre de la poussée parfaite (en part du cycle depuis la précédente) ; tot : en deçà, poussée précipitée (qTot, puis qMin) ;
    //  lache : part du cycle au-delà de laquelle la série de poussées parfaites s'éteint.
    // Le pouls : repos ; kPoussee : battements ajoutés par poussée, majorés de kMontee par unité de pente ; tau : temps de retour vers le
    //  repos (tauTir : au pas de tir, immobile) ; dur : seuil au-delà duquel les jambes rendent moins (jusqu'à effMin, à max) ; rouge : entrée dans le rouge (faute), sortie
    //  rougeSortie plus bas.
    // Le stand : frein : décélération (chasse-neige) avant le pas de tir ; pose : temps pour se mettre en position ; releve : pour repartir ;
    //  anneau : longueur d'un anneau de pénalité (m).
    // Le tir (repère de la cible : unités de la plaque, cibles espacées de 20) : par séance, duree du compte à rebours, r : rayon du bouchon,
    //  souffle : ampleur de la respiration, tremble : à-coup de chaque battement (par 100 pulsations au-dessus de 75), roulis : oscillation
    //  du corps (roulisT : sa période propre), vent : poussée du vent ; fb : fréquence de la respiration ; apnee : part du souffle qui reste en apnée, apneeT : temps pour
    //  la bloquer ; hypoxie : durée d'apnée sans peine, hypoxieK : tremblement ajouté par seconde au-delà ; rearme : temps entre deux coups ;
    //  recul : relèvement de la mire au départ du coup ; ecart : erreur de placement sur la cible suivante.
    // Les points : kD par mètre de piste (hors anneaux) ; kT par seconde d'avance sur la barrière, à l'arrivée ; gTouche, gCentre : bouchon
    //  scellé, plus la précision ; les combos (demande du pharmacien, 9 décembre) : chaque beau geste rapporte sa base plus comboPlus par
    //  geste déjà enchaîné (jusqu'à comboMax) ; la chaîne s'éteint après comboDelai secondes sans beau geste, ou sur une faute (bouchon
    //  manqué, entrée dans le rouge). Les beaux gestes : gGlisse (glisseN poussées parfaites d'affilée), gSchuss (une vraie descente en
    //  position de recherche de vitesse pour la part « abri » du temps), gCalme (entrée au pas de tir sous « calme » pulsations), le bouchon
    //  scellé, gMouche (en plein centre, à moins de « mouche » du rayon), gSansFaute (cinq sur cinq) ; et, demande du pharmacien du 9 décembre
    //  (davantage de combos) : gSommet (un sommet franchi sur sommetN poussées parfaites d'affilée au moins), gEclair (un bouchon scellé moins
    //  de « eclair » secondes après le coup précédent), gBattement (un coup parti entre deux battements du cœur, dans la part « battement »
    //  du cycle cardiaque : la mire y est calme), gSprint (la ligne franchie sur sprintN poussées parfaites d'affilée).
    //  seuils : points des dix notes ; plafond : borne du score brut.
    // La fiche du départ : chrono en pause, il part au premier appui (pas avant ficheMin, d'office après ficheMax).
    const RBI = { g: 9.81, mu: 0.03, air: 0.004, airSchuss: 0.0022, schussV: 5, schussT: 0.6, elan: 1.8, v0: 4, vlim: 14,
      cycle: 0.8, cyclePente: 2.4, cycleMin: 0.5, cycleMax: 1.1, fen: [0.85, 1.15], tot: 1.5, qMin: 0.1, lache: 1.7,
      repos: 70, kPoussee: 7, kMontee: 3, tau: 10, tauTir: 18, dur: 178, max: 205, effMin: 0.7, rouge: 188, rougeSortie: 178,
      frein: 4, pose: 1.2, releve: 0.9, anneau: 20,
      seances: [{ nom: "couché", duree: 20, r: 4.2, souffle: 3, tremble: 5, roulis: 1, roulisT: 0.7, vent: 0.8 }, { nom: "debout", duree: 22, r: 6, souffle: 5, tremble: 9, roulis: 4.5, roulisT: 0.4, vent: 2.4 }],
      fb: 0.28, apnee: 0.15, apneeT: 0.6, hypoxie: 3, hypoxieK: 0.8, rearme: 0.45, recul: 2.5, ecart: 2,
      kD: 1, kT: 12, gTouche: 25, gCentre: 15, mouche: 0.3, gMouche: 10, gGlisse: 6, glisseN: 8, gSchuss: 6, abri: 0.7, gCalme: 10, calme: 150, gSansFaute: 40, gSommet: 8, sommetN: 3, gEclair: 6, eclair: 1.8, gBattement: 4, battement: [0.45, 0.95], gSprint: 12, sprintN: 4,
      comboDelai: 10, comboPlus: 3, comboMax: 12,
      seuils: [150, 400, 650, 900, 1150, 1400, 1700, 2000, 2300, 2600], plafond: 4500, ficheMin: 0.8, ficheMax: 12 };
    const BI_PAS = 1 / 120, BI_LISSE = 3, BI_CIBLES = 5, BI_ESP = 20;
    // Le parcours : trois boucles de [longueur (m), pente (%), nom du sommet]. Les deux premières finissent au pas de tir, la troisième à l'arrivée.
    const BI_BOUCLES = [
      [[22, 0], [16, 4], [22, 9, "Côte du Flacon"], [26, -8], [12, 0], [18, 6], [20, -6], [18, 0]],
      [[16, 0], [16, 5], [24, 11, "Mont du Dosage"], [30, -10], [12, 2], [18, 8], [22, -8], [18, 0]],
      [[16, 0], [18, 6], [22, 12, "Mur du Scellé"], [28, -10], [12, 4], [22, 13, "Côte de la Libération"], [30, -9], [22, 0]]];
    const BI_TR = [], BI_FINS = [];
    { let x = 0; BI_BOUCLES.forEach((b, i) => { for (const e of b) { BI_TR.push({ x0: x, x1: x + e[0], p: e[1] / 100, nom: e[2] || "", boucle: i }); x += e[0]; } BI_FINS.push(x); }); }
    const BI_LONG = BI_FINS[2], BI_STANDS = [BI_FINS[0], BI_FINS[1]], BI_SOMMETS = BI_TR.filter(k => k.nom).map(k => ({ x: k.x1, nom: k.nom }));
    const biDoux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
    const tronconBi = x => { let i = 0; while (i < BI_TR.length - 1 && x >= BI_TR[i].x1) i++; return i; };
    const penteBi = x => {
      const i = tronconBi(x), k = BI_TR[i];
      if (i > 0 && x - k.x0 < BI_LISSE) { const a = BI_TR[i - 1].p; return a + (k.p - a) * biDoux(0.5 + (x - k.x0) / (2 * BI_LISSE)); }
      if (i < BI_TR.length - 1 && k.x1 - x < BI_LISSE) { const b = BI_TR[i + 1].p; return k.p + (b - k.p) * biDoux(0.5 - (k.x1 - x) / (2 * BI_LISSE)); }
      return x < 0 || x > BI_LONG ? 0 : k.p;
    };
    // L'altitude (m), par pas d'un demi-mètre, de 20 m avant le départ jusqu'à 30 m après l'arrivée.
    const BI_ALT = (() => { const T = [0]; for (let i = 1; i <= (BI_LONG + 50) * 2; i++) T.push(T[i - 1] + penteBi(-20 + (i - 0.5) / 2) / 2); const z = T[40]; return T.map(a => a - z); })();
    const altBi = x => { const u = borne((x + 20) * 2, 0, BI_ALT.length - 1.001), i = Math.floor(u); return BI_ALT[i] + (BI_ALT[i + 1] - BI_ALT[i]) * (u - i); };
    // Les cibles d'une séance : cinq bouchons sur une ligne, centrés.
    const BI_X = [0, 1, 2, 3, 4].map(i => (i - 2) * BI_ESP);
    // Un tirage pseudo-aléatoire propre à la partie, toujours le même départ : vent et oscillations sont les mêmes pour tous les joueurs.
    const biAlea = s => { s.graine = (s.graine * 1103515245 + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
    const biGauss = s => (biAlea(s) + biAlea(s) + biAlea(s) + biAlea(s) - 2) * 1.732;
    const creerBiathlon = () => ({ t: 0, acc: 0, tp: 0, D: 0, phase: "fiche", etape: 0, x: 0, d: 0, v: 0, pouls: RBI.repos + 30, c: 9, cote: 0, schuss: false, chasse: false, minuteur: 0,
      poussees: 0, parfaites: 0, serie: 0, serieMax: 0, sommet: 0, cols: 0, derniere: null, desc: null, rouge: false, rouges: 0, eff: 1,
      pen: 0, penFait: 0, anneaux: 0, anneauxFaits: 0, st: null, seancesFaites: [], touches: 0, mouches: 0, inter: [],
      pts: 0, ptsDist: 0, ptsTemps: 0, combo: 0, comboMax: 0, comboT: 0, comboPts: 0, gestes: 0, vmax: 0, poulsMax: 0,
      graine: 20261209, arrivee: false, tA: 0, journal: [], fini: false });
    const cycleBi = s => borne(RBI.cycle - RBI.cyclePente * (s.pen > 0 ? 0 : penteBi(s.x)), RBI.cycleMin, RBI.cycleMax);
    const qualiteBi = u => u >= RBI.fen[0] ? 1 : Math.max(RBI.qMin, Math.pow(Math.max(0, u) / RBI.fen[0], RBI.tot));
    const effBi = p => p <= RBI.dur ? 1 : Math.max(RBI.effMin, 1 - (1 - RBI.effMin) * (p - RBI.dur) / (RBI.max - RBI.dur));
    const gesteBi = (s, nom, base) => { s.combo++; s.comboT = RBI.comboDelai; s.comboMax = Math.max(s.comboMax, s.combo); s.gestes++; const g = base + RBI.comboPlus * (Math.min(s.combo, RBI.comboMax) - 1); s.pts += g; s.comboPts += g; s.journal.push({ t: s.t, type: "geste", nom, pts: g, n: s.combo }); return g; };
    const fauteBi = (s, nom) => { if (s.combo > 1) s.journal.push({ t: s.t, type: "faute", nom, n: s.combo }); s.combo = 0; s.comboT = 0; };
    const partirBi = s => { if (s.phase === "fiche") { s.phase = "course"; s.tp = 0; } };
    // Une séance de tir : k = 0 couché, 1 debout. La mire part sous la première cible (la carabine se lève), un peu à côté.
    const seanceBi = (s, k) => {
      const q = { k, reste: RBI.seances[k].duree, tt: 0, cible: 0, res: [], A: { x: BI_X[0] + biGauss(s) * RBI.ecart, y: 6 + biAlea(s) * 3 }, apnee: false, ta: 0, damp: 0, arme: 0,
        phb: biAlea(s) * 6.28, phh: 0, ou: { x: 0, y: 0 }, sw: { x: 0, y: 0 }, R: { x: 0, y: 0 }, vent: k ? -1 : 1, ventF: 0, tirs: 0, dernier: -9, fin: "" };
      q.R = { x: q.A.x, y: q.A.y }; return q;
    };
    // Le joueur touche l'écran (ou enfonce Espace) : en course, une poussée ; au tir, il bloque sa respiration. Rend ce qui s'est passé.
    const appuiBiathlon = s => {
      if (s.fini) return null;
      if (s.phase === "fiche") { if (s.tp < RBI.ficheMin) return null; partirBi(s); }
      if (s.phase === "course") {
        const T = cycleBi(s), u = s.c / T, q = qualiteBi(u), parfaite = u >= RBI.fen[0] && u <= RBI.fen[1];
        const p = s.pen > 0 ? 0 : penteBi(s.x);
        s.eff = effBi(s.pouls);
        s.v += q * s.eff * RBI.elan / (1 + s.v / RBI.v0) * Math.max(0, 1 - s.v / RBI.vlim);
        s.pouls = Math.min(RBI.max, s.pouls + RBI.kPoussee * (1 + RBI.kMontee * Math.max(0, p)));
        s.c = 0; s.cote ^= 1; s.poussees++; s.schuss = false;
        s.derniere = { t: s.t, u, q, parfaite };
        if (parfaite) { s.parfaites++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); if (s.serie % RBI.glisseN === 0) gesteBi(s, "Glisse parfaite", RBI.gGlisse); }
        else s.serie = 0;
        return { type: "poussee", q, parfaite, u };
      }
      if (s.phase === "tir" && !s.st.apnee) { s.st.apnee = true; s.st.ta = 0; return { type: "apnee" }; }
      return null;
    };
    // Le joueur relâche : au tir, en apnée et réarmé, le coup part. Rend le coup, ou null.
    const relacheBiathlon = s => {
      if (s.fini || s.phase !== "tir" || !s.st.apnee) return null;
      const q = s.st, cfg = RBI.seances[q.k]; q.apnee = false; q.ta = 0;
      if (q.arme > 0) return { type: "arme" };
      const i = q.cible, dx = q.R.x - BI_X[i], dy = q.R.y, d = Math.hypot(dx, dy), ok = d < cfg.r, e = d / cfg.r;
      const coup = { i, ok, e, dx, dy, t: s.t }; q.res.push(coup); q.tirs++;
      if (ok) {
        s.touches++; coup.pts = gesteBi(s, "Bouchon scellé", RBI.gTouche + Math.round(RBI.gCentre * (1 - e)));
        if (e < RBI.mouche) { s.mouches++; coup.mouche = true; gesteBi(s, "En plein centre", RBI.gMouche); }
        const f = q.phh % 1; if (f >= RBI.battement[0] && f <= RBI.battement[1]) { coup.battement = true; gesteBi(s, "Entre deux battements", RBI.gBattement); }
        if (q.dernier >= 0 && q.tt - q.dernier < RBI.eclair) { coup.eclair = true; gesteBi(s, "Tir éclair", RBI.gEclair); }
      } else fauteBi(s, "bouchon manqué");
      s.journal.push({ t: s.t, type: "tir", ok, i, e, k: q.k, mouche: !!coup.mouche });
      q.cible++; q.dernier = q.tt;
      if (q.cible >= BI_CIBLES) finSeanceBi(s, "");
      else { q.arme = RBI.rearme; q.A.x += BI_ESP + biGauss(s) * RBI.ecart * 0.5; q.A.y += -RBI.recul * (0.7 + 0.6 * biAlea(s)) + biGauss(s) * RBI.ecart * 0.3; }
      return { type: "tir", coup };
    };
    // Guider la mire (unités de la plaque) : le doigt qui glisse, ou les flèches.
    const viserBiathlon = (s, dx, dy) => { if (s.phase !== "tir" || s.fini) return; const q = s.st; q.A.x = borne(q.A.x + dx, -70, 70); q.A.y = borne(q.A.y + dy, -30, 30); };
    const finSeanceBi = (s, raison) => {
      const q = s.st, faits = q.res.filter(c => c.ok).length;
      while (q.res.length < BI_CIBLES) { q.res.push({ i: q.res.length, ok: false, e: 9, perdu: true }); }
      if (raison === "temps") { fauteBi(s, "temps écoulé"); }
      q.fin = raison || "fini"; q.apnee = false;
      if (faits === BI_CIBLES) gesteBi(s, "Cinq sur cinq", RBI.gSansFaute);
      const manques = BI_CIBLES - faits;
      s.seancesFaites.push({ k: q.k, touches: faits, temps: RBI.seances[q.k].duree - q.reste, raison: q.fin });
      s.journal.push({ t: s.t, type: "seance", k: q.k, touches: faits, manques, raison: q.fin });
      s.anneaux += manques; s.pen = manques * RBI.anneau; s.penFait = 0;
      s.phase = "releve"; s.minuteur = RBI.releve;
    };
    const majTirBi = (s, dt) => {
      const q = s.st, cfg = RBI.seances[q.k];
      q.reste -= dt; q.tt += dt; if (q.arme > 0) q.arme -= dt;
      q.damp += ((q.apnee ? 1 : 0) - q.damp) * Math.min(1, dt * 3 / RBI.apneeT);
      if (q.apnee) q.ta += dt;
      const hyp = q.apnee ? Math.max(0, q.ta - RBI.hypoxie) * RBI.hypoxieK : 0, amp = 1 + hyp;
      // La respiration, presque arrêtée en apnée.
      q.phb += dt * 6.2832 * RBI.fb * (1 - 0.85 * q.damp);
      const ab = cfg.souffle * (1 - (1 - RBI.apnee) * q.damp);
      const rx = ab * (q.k ? 0.45 : 0.2) * Math.sin(q.phb * 0.5 + 1), ry = ab * Math.sin(q.phb);
      // Le cœur : un à-coup à chaque battement.
      q.phh += dt * s.pouls / 60;
      const kick = Math.exp(-(q.phh % 1) / 0.09), T = cfg.tremble * Math.max(0, s.pouls - 75) / 100 * amp;
      // Le corps qui oscille (marche au hasard rappelée vers zéro).
      const k = Math.sqrt(2 * dt / cfg.roulisT);
      q.ou.x += -q.ou.x / cfg.roulisT * dt + cfg.roulis * k * biGauss(s); q.ou.y += -q.ou.y / cfg.roulisT * dt + cfg.roulis * 0.7 * k * biGauss(s);
      // Le vent, par rafales.
      q.ventF = cfg.vent * q.vent * (0.65 + 0.35 * Math.sin(0.8 * q.tt + 1.7 * Math.sin(0.31 * q.tt + q.k)));
      q.sw.x = rx + T * 0.35 * kick + q.ou.x * amp + q.ventF; q.sw.y = ry - T * kick + q.ou.y * amp;
      q.R.x = q.A.x + q.sw.x; q.R.y = q.A.y + q.sw.y;
      if (q.reste <= 0) { q.reste = 0; finSeanceBi(s, "temps"); }
    };
    const unPasBi = s => {
      const dt = BI_PAS;
      if (s.phase === "fiche") { s.tp += dt; if (s.tp >= RBI.ficheMax) partirBi(s); return; }
      s.t += dt; s.tp += dt;
      if (s.t >= s.D) { s.fini = true; s.journal.push({ t: s.t, type: "barriere" }); return; }
      // Le pouls revient vers le repos ; dans le rouge, faute.
      s.pouls += -(s.pouls - RBI.repos) / (s.phase === "tir" ? RBI.tauTir : RBI.tau) * dt; s.poulsMax = Math.max(s.poulsMax, s.pouls);
      if (!s.rouge && s.pouls >= RBI.rouge) { s.rouge = true; s.rouges++; s.journal.push({ t: s.t, type: "rouge" }); fauteBi(s, "dans le rouge"); }
      else if (s.rouge && s.pouls < RBI.rougeSortie) s.rouge = false;
      if (s.combo > 0 && s.phase !== "tir") { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; s.comboT = 0; } }
      if (s.phase === "pose") { s.minuteur -= dt; if (s.minuteur <= 0) { s.st = seanceBi(s, s.etape === 1 ? 0 : 1); s.phase = "tir"; } return; }
      if (s.phase === "tir") { majTirBi(s, dt); return; }
      if (s.phase === "releve") { s.minuteur -= dt; if (s.minuteur <= 0) { s.phase = "course"; s.etape++; s.c = 9; s.serie = 0; } return; }
      // La course.
      const p = s.pen > 0 ? 0 : penteBi(s.x), T = cycleBi(s);
      s.c += dt; if (s.serie && s.c > RBI.lache * T) s.serie = 0;
      s.schuss = s.c > RBI.schussT && s.v > RBI.schussV;
      s.v = Math.max(0, s.v + (-RBI.g * (p + (s.v > 0.05 ? RBI.mu : 0)) - (s.schuss ? RBI.airSchuss : RBI.air) * s.v * s.v) * dt);
      // Le pas de tir approche : chasse-neige pour s'arrêter pile.
      s.chasse = false;
      if (s.etape < 4 && s.pen <= 0) { const reste = BI_STANDS[s.etape >> 1] - s.x; if (reste < 9) { const vm = Math.sqrt(2 * RBI.frein * Math.max(0, reste)) + 0.4; if (s.v > vm) { s.v = vm; s.chasse = true; } } }
      const dx = s.v * dt; s.d += dx; s.vmax = Math.max(s.vmax, s.v);
      if (s.pen > 0) {
        s.pen -= dx; s.penFait += dx;
        if (s.penFait >= RBI.anneau) { s.penFait -= RBI.anneau; s.anneauxFaits++; s.journal.push({ t: s.t, type: "anneau", n: s.anneauxFaits }); }
        if (s.pen <= 0) { s.x += -s.pen; s.pen = 0; s.penFait = 0; }
      } else { s.x += dx; s.ptsDist += RBI.kD * dx; s.pts += RBI.kD * dx; }
      // La descente à l'abri, en position de recherche de vitesse.
      if (p <= -0.05 && s.v > RBI.schussV && s.pen <= 0) { if (!s.desc) s.desc = { t: 0, a: 0 }; s.desc.t += dt; if (s.schuss) s.desc.a += dt; }
      else if (s.desc && p > -0.03) { const d = s.desc; s.desc = null; if (d.t > 1 && d.a >= RBI.abri * d.t) gesteBi(s, "Schuss à l'abri", RBI.gSchuss); }
      // Les sommets : franchis en rythme, un beau geste.
      while (s.pen <= 0 && s.sommet < BI_SOMMETS.length && s.x >= BI_SOMMETS[s.sommet].x) { const c = BI_SOMMETS[s.sommet++]; s.cols++; s.journal.push({ t: s.t, type: "col", nom: c.nom, x: c.x }); if (s.serie >= RBI.sommetN) gesteBi(s, "Sommet au train", RBI.gSommet); }
      // Le pas de tir, l'arrivée.
      if (s.etape < 4 && s.pen <= 0 && s.x >= BI_STANDS[s.etape >> 1]) {
        s.x = BI_STANDS[s.etape >> 1]; s.v = 0; s.desc = null; s.serie = 0;
        s.inter.push(s.t); s.journal.push({ t: s.t, type: "stand", k: s.etape >> 1, pouls: Math.round(s.pouls) });
        if (s.pouls < RBI.calme) gesteBi(s, "Entrée au calme", RBI.gCalme);
        s.etape++; s.phase = "pose"; s.minuteur = RBI.pose;
      } else if (s.etape === 4 && s.x >= BI_LONG) {
        s.x = BI_LONG; s.arrivee = true; s.tA = s.t; s.inter.push(s.t); if (s.serie >= RBI.sprintN) gesteBi(s, "Sprint final", RBI.gSprint); s.ptsTemps = RBI.kT * Math.max(0, s.D - s.t); s.pts += s.ptsTemps;
        s.journal.push({ t: s.t, type: "arrivee", pts: Math.round(s.ptsTemps) }); s.fini = true;
      }
    };
    const pasBiathlon = (s, dt, duree) => { s.D = duree; s.acc += dt; while (s.acc >= BI_PAS && !s.fini) { s.acc -= BI_PAS; unPasBi(s); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteBiathlon = s => RBI.seuils.filter(p => s.pts >= p).length;
    const brutBiathlon = s => Math.min(RBI.plafond, Math.round(s.pts));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const BI_H = 500;
    const biathlon = (el, opt) => {
      const duree = opt.duree || 150, { cv, ctx, liberer } = monter(el, BI_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le biathlon du préparatoire. Une course de ski de fond vue de profil, en trois boucles, avec un tir couché puis un tir debout. En course, chaque toucher (doigt, clic ou Espace) est une poussée : touchez en rythme, quand le curseur passe dans la zone verte ; dans les vraies descentes, ne touchez plus, le skieur se met en boule et son pouls retombe. Au pas de tir, cinq bouchons noirs à sceller sous un compte à rebours : posez le doigt pour bloquer la respiration, glissez pour guider la mire (ou flèches du clavier), relâchez pour tirer. La mire saute à chaque battement du cœur : un pouls calme aide à viser. Chaque bouchon manqué coûte un anneau de pénalité à skier. Le chrono de course tourne jusqu'à l'arrivée ; une barrière horaire arrête la course.");
      const s = creerBiathlon(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const logoPret = () => logo.complete && logo.naturalWidth > 0;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", NEIGE = "#F7F4FC", OMBRE = "#CFC3EE", BOIS = "#B5793C", SAPIN = "#1F5C49", LIEGE = "#E3B98A";
      const S = 40, EX = 1.6, XR = 124, YR = 340, HAUT = 96, BAS = 404, GAIN = 0.16, CLAVIER = 16, Z = 3.8, LX = 180, LY = 240, LR = 100;
      const lerp = (a, b, u) => a + (b - a) * u, kmh = v => Math.round(v * 3.6);
      const temps = t => { const d = Math.floor(t * 10 + 1e-6), m = Math.floor(d / 600); return m + ":" + String(Math.floor(d / 10) % 60).padStart(2, "0") + "," + d % 10; };
      let clos = false, minuterie = 0, tv = 0, vuJ = 0, doigt = null, px0 = 0, py0 = 0, clavier = false, secousse = -9, joie = -9, comboT = -9, gesteA = null, pousseT = -9, pousseQ = null, coupT = -9, coupA = null, uVu = 0, schuss = 0, poseU = 0, battT = -9, vuBeat = 0, decompte = 9, flashRouge = -9;
      const fleches = { x: 0, y: 0 }, tenues = {};
      const confs = [], flocons = [], annonces = [], poudre = [], buees = [], eclats = [], flottants = [];
      const confettis = (n, x, y) => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 110; i++) confs.push({ x: x === undefined ? 20 + Math.random() * 320 : x + (Math.random() - 0.5) * 40, y: y === undefined ? HAUT + 10 - Math.random() * 40 : y, vx: (Math.random() - 0.5) * (x === undefined ? 30 : 160), vy: x === undefined ? 70 + Math.random() * 80 : -120 - Math.random() * 120, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const annoncer = (t, fond, coul) => { annonces.push({ t, fond, coul, n: tv }); if (annonces.length > 3) annonces.shift(); };
      /* Les commandes : un toucher par poussée ; au tir, poser (apnée), glisser (viser), relâcher (tirer). */
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * BI_H]; };
      const appuyer = () => {
        if (clos) return; const r = appuiBiathlon(s); if (!r) return;
        if (r.type === "poussee") { pousseT = tv; pousseQ = r; if (s.poussees === 1) vib("ok"); else if (r.parfaite) vib("tic"); if (!calme) for (let i = 0; i < (r.parfaite ? 7 : 3); i++) poudre.push({ x: XR - 16 - Math.random() * 14, y: YR - 2, vx: -30 - Math.random() * 60, vy: -20 - Math.random() * 50, t: 0, r: 1.2 + Math.random() * 2 }); }
        else if (r.type === "apnee") vib("tic");
      };
      const relacher = () => {
        if (clos) return; const r = relacheBiathlon(s); if (!r || r.type !== "tir") return;
        const c = r.coup; coupT = tv; coupA = c; vib(c.ok ? (c.mouche ? "bravo" : "coup") : "rate");
        if (!calme) for (let i = 0; i < (c.ok ? 12 : 6); i++) { const a = Math.random() * 6.3, v = 40 + Math.random() * (c.ok ? 120 : 60); eclats.push({ x: LX, y: LY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: c.ok ? (i % 2 ? Y : C) : OMBRE }); }
        flottants.push({ t: c.ok ? "+" + c.pts : "Manqué", x: LX, y: LY - 30, n: tv, c: c.ok ? Y : "#FFB59E" });
      };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); clavier = false; if (s.phase === "tir") { if (doigt !== null) return; doigt = e.pointerId; [px0, py0] = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} } appuyer(); };
      const glisse = e => { if (doigt !== e.pointerId || s.phase !== "tir") return; const [x, y] = pos(e); viserBiathlon(s, (x - px0) * GAIN, (y - py0) * GAIN); px0 = x; py0 = y; };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; relacher(); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIENT = { " ": 1, Spacebar: 1, Enter: 1 }, FL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const majFleches = () => { fleches.x = fleches.y = 0; for (const k in tenues) if (tenues[k]) { fleches.x += FL[k][0]; fleches.y += FL[k][1]; } };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIENT) { e.preventDefault(); if (!e.repeat) { clavier = true; appuyer(); } }
        else if (e.key in FL) { e.preventDefault(); clavier = true; tenues[e.key] = true; majFleches(); }
      };
      const relacheT = e => { if (e.key in TIENT) { if (doigt === null) relacher(); } else if (e.key in FL) { tenues[e.key] = false; majFleches(); } };
      const perdu = () => { doigt = null; for (const k in tenues) tenues[k] = false; majFleches(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const membre = (g, pts, large, coul, bord) => {
        g.lineCap = "round"; g.lineJoin = "round";
        for (const [w, c, d] of [[large + 3.4, bord || N, 0], [large, coul, 0], [large * 0.3, "rgba(255,255,255,.3)", -large * 0.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0] + d, pts[0][1] + d); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] + d, pts[i][1] + d); g.stroke(); }
      };
      // L'articulation entre deux segments de longueurs l1 et l2 : des deux positions possibles, celle qui va le plus loin dans la direction (kx, ky).
      const pli = (ax, ay, bx, by, l1, l2, kx, ky) => {
        const dx = bx - ax, dy = by - ay, d = borne(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * kx + p[1] * ky >= q[0] * kx + q[1] * ky ? p : q;
      };
      const pastille = (t, x, y, px, fond, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      // Le logo de l'unité dans un disque (repli : un disque crème au liseré doré).
      let logoD = null;
      const disque = () => { if (!logoD && logoPret()) { const c = document.createElement("canvas"); c.width = c.height = 192; const g = c.getContext("2d"); g.fillStyle = C; g.beginPath(); g.arc(96, 96, 96, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.arc(96, 96, 96, 0, 6.3); g.clip(); g.drawImage(logo, 0, 0, 192, 192); g.restore(); logoD = c; } return logoD; };
      const rond = (g, x, y, r, bord) => { const d = disque(); if (d) g.drawImage(d, x - r, y - r, r * 2, r * 2); else { g.fillStyle = C; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); } g.strokeStyle = bord || Y; g.lineWidth = Math.max(0.5, r * 0.12); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); };
      /* Le fond, peint une fois hors écran : un matin d'hiver, puis trois plans qui défilent à des allures différentes. */
      const LF = 720, HF = BAS - HAUT;
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); return [c, g]; };
      const sapin = (g, x, y, h, coul, neige) => {
        g.fillStyle = "#3B2412"; g.fillRect(x - h * 0.04, y - h * 0.12, h * 0.08, h * 0.12);
        for (let i = 0; i < 3; i++) { const b = y - h * (0.1 + i * 0.27), l = h * (0.3 - i * 0.07), t = b - h * 0.42; g.fillStyle = coul; g.beginPath(); g.moveTo(x - l, b); g.lineTo(x, t); g.lineTo(x + l, b); g.closePath(); g.fill();
          if (neige) { g.fillStyle = neige; g.beginPath(); g.moveTo(x, t); g.lineTo(x - l * 0.55, t + (b - t) * 0.6); g.lineTo(x - l * 0.2, t + (b - t) * 0.48); g.lineTo(x + l * 0.1, t + (b - t) * 0.62); g.lineTo(x + l * 0.5, t + (b - t) * 0.55); g.closePath(); g.fill(); } }
      };
      // Un grand flacon de verre (décor) : corps, épaule, col, bouchon serti, étiquette, reflet.
      const grandFlacon = (g, x, y, h, coul, etiq) => {
        const l = h * 0.46; g.save(); g.translate(x, y);
        g.fillStyle = "rgba(13,2,40,.14)"; g.beginPath(); g.ellipse(0, 0, l * 0.62, h * 0.05, 0, 0, 6.3); g.fill();
        g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = Math.max(1.2, h * 0.035);
        g.fillStyle = "rgba(255,251,242,.78)"; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(-l / 2, -h * 0.62); g.quadraticCurveTo(-l / 2, -h * 0.76, -l * 0.2, -h * 0.8); g.lineTo(-l * 0.2, -h * 0.9); g.lineTo(l * 0.2, -h * 0.9); g.lineTo(l * 0.2, -h * 0.8); g.quadraticCurveTo(l / 2, -h * 0.76, l / 2, -h * 0.62); g.lineTo(l / 2, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = coul; g.globalAlpha = 0.8; g.beginPath(); g.roundRect(-l / 2 + h * 0.03, -h * 0.4, l - h * 0.06, h * 0.38, h * 0.03); g.fill(); g.globalAlpha = 1;
        g.fillStyle = C; g.fillRect(-l / 2 + h * 0.04, -h * 0.5, l - h * 0.08, h * 0.24); g.strokeStyle = N; g.lineWidth = Math.max(0.6, h * 0.015); g.strokeRect(-l / 2 + h * 0.04, -h * 0.5, l - h * 0.08, h * 0.24);
        if (etiq) etiq(g, 0, -h * 0.38, h * 0.1);
        g.fillStyle = "#C9CCDD"; g.strokeStyle = N; g.lineWidth = Math.max(1, h * 0.028); g.beginPath(); g.roundRect(-l * 0.27, -h, l * 0.54, h * 0.12, h * 0.02); g.fill(); g.stroke(); g.fillStyle = O; g.beginPath(); g.roundRect(-l * 0.22, -h * 1.04, l * 0.44, h * 0.05, h * 0.02); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.roundRect(-l / 2 + h * 0.06, -h * 0.7, h * 0.04, h * 0.6, h * 0.02); g.fill();
        g.restore();
      };
      const CIEL = (() => {
        const [c, g] = calque(W, HF), h = suite(31);
        g.fillStyle = degrade(g, 0, 0, 0, HF, 0, "#5FA3DC", 0.5, "#A9D6F0", 0.8, "#F3E9F6", 1, "#FFF3DE"); g.fillRect(0, 0, W, HF);
        const sol = g.createRadialGradient(286, 64, 4, 286, 64, 90); sol.addColorStop(0, "rgba(255,246,216,.95)"); sol.addColorStop(0.16, "rgba(255,246,216,.6)"); sol.addColorStop(1, "rgba(255,246,216,0)"); g.fillStyle = sol; g.fillRect(180, 0, 180, 170);
        g.fillStyle = "#FFF9E6"; g.beginPath(); g.arc(286, 64, 13, 0, 6.3); g.fill();
        g.fillStyle = "rgba(255,255,255,.75)"; for (const [x, y, k] of [[60, 50, 1], [170, 86, 0.7], [230, 30, 0.55]]) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + (i - 2) * 13 * k + h() * 4, y + (i % 2) * 4 * k, 17 * k, 8 * k, 0, 0, 6.3); g.fill(); }
        return c;
      })();
      const PLANS = (() => {
        const l = [];
        { // Les cimes, au loin.
          const [c, g] = calque(LF, HF), h = suite(5), pics = []; for (let i = 0; i < 9; i++) pics.push([i * 80 + h() * 40, 60 + h() * 70, 50 + h() * 34]);
          const crete = (x, base) => { let y = base; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const u = Math.abs(x - px - d) / pl; if (u < 1) y = Math.min(y, base - ph * (1 - u) * (0.85 + 0.15 * Math.cos(u * 9))); } return y; };
          g.fillStyle = degrade(g, 0, 60, 0, 230, 0, "#8D7AD6", 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 2) g.lineTo(x, crete(x, 196)); g.lineTo(LF, HF); g.closePath(); g.fill();
          g.fillStyle = "rgba(255,255,255,.92)"; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = 196 - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x - pl * 0.34, y + ph * 0.38); g.lineTo(x - pl * 0.12, y + ph * 0.26); g.lineTo(x + pl * 0.04, y + ph * 0.42); g.lineTo(x + pl * 0.18, y + ph * 0.28); g.lineTo(x + pl * 0.36, y + ph * 0.4); g.closePath(); g.fill(); }
          g.fillStyle = "rgba(94,72,170,.3)"; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = 196 - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x + pl * 0.95, 196); g.lineTo(x + pl * 0.2, 196); g.lineTo(x + pl * 0.04, y + ph * 0.42); g.closePath(); g.fill(); }
          g.fillStyle = degrade(g, 0, 130, 0, 250, 0, "rgba(255,255,255,0)", 1, "rgba(255,255,255,.75)"); g.fillRect(0, 130, LF, HF - 130);
          l.push({ c, k: 0.012 });
        }
        { // La forêt, le chalet de l'unité et sa cheminée, une tour de flacons géants.
          const [c, g] = calque(LF, HF), h = suite(11), col = x => 214 + 14 * Math.sin(x / LF * 6.283 * 2) + 8 * Math.sin(x / LF * 6.283 * 5 + 1);
          g.fillStyle = degrade(g, 0, 190, 0, HF, 0, "#5E86B5", 1, "#C9D9EE"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 3) g.lineTo(x, col(x)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 70; i++) { const x = h() * LF, t = 18 + h() * 24, y = col(x) + 4 + h() * 30; for (const d of [-LF, 0, LF]) sapin(g, x + d, y, t, "#2B5E6B", "rgba(255,255,255,.7)"); }
          for (const x of [130, 470]) { const y = col(x) + 16; g.fillStyle = "#6B4A2E"; g.fillRect(x - 16, y - 14, 32, 14); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(x - 21, y - 13); g.lineTo(x, y - 29); g.lineTo(x + 21, y - 13); g.closePath(); g.fill(); g.fillStyle = Y; g.fillRect(x - 10, y - 10, 5, 5); g.fillRect(x + 5, y - 10, 5, 5); g.fillStyle = G; g.fillRect(x - 2, y - 11, 4, 1.4); g.fillRect(x - 0.7, y - 12.3, 1.4, 4); }
          for (const [x, hh, cc] of [[300, 34, O], [318, 26, P], [620, 30, B]]) grandFlacon(g, x, col(x) + 14, hh, cc);
          g.fillStyle = degrade(g, 0, 226, 0, 290, 0, "rgba(255,255,255,0)", 1, "rgba(255,255,255,.7)"); g.fillRect(0, 226, LF, HF - 226);
          l.push({ c, k: 0.05 });
        }
        { // Le bord de la piste : sapins sous la neige, guirlandes de gélules, bonshommes de neige en charlotte.
          const [c, g] = calque(LF, HF), h = suite(23), T = [Y, O, P, B, C];
          g.fillStyle = degrade(g, 0, 246, 0, HF, 0, "#E4DCF5", 1, NEIGE); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 4) g.lineTo(x, 254 + 5 * Math.sin(x / LF * 6.283 * 3)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 9; i++) { const x = i * 80 + h() * 26, t = 62 + h() * 40, y = 266 + h() * 10, lum = h() < 0.7;
            for (const d of [-LF, 0, LF]) { sapin(g, x + d, y, t, SAPIN, "rgba(255,255,255,.95)"); if (lum) for (let j = 0; j < 7; j++) { const u = j / 6, yy = y - t * (0.2 + 0.6 * u), ll = t * 0.24 * (1 - u * 0.7), xx = x + d + ll * Math.sin(j * 2.4 + i); g.save(); g.translate(xx, yy); g.rotate(j); g.fillStyle = T[(i + j) % 5]; g.beginPath(); g.roundRect(-3, -1.3, 6, 2.6, 1.3); g.fill(); g.fillStyle = C; g.beginPath(); g.roundRect(0, -1.3, 3, 2.6, [0, 1.3, 1.3, 0]); g.fill(); g.restore(); } } }
          for (const x of [56, 392]) for (const d of [-LF, 0, LF]) { const X = x + d, y = 272; g.strokeStyle = N; g.lineWidth = 1.4; g.fillStyle = "#FFFFFF"; for (const [dy, r] of [[-9, 10], [-24, 7.5], [-35, 5.5]]) { g.beginPath(); g.arc(X, y + dy, r, 0, 6.3); g.fill(); g.stroke(); }
            g.fillStyle = B; g.beginPath(); g.ellipse(X, y - 39.5, 7, 4.2, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = N; g.beginPath(); g.arc(X - 2, y - 35.5, 0.8, 0, 6.3); g.arc(X + 2, y - 35.5, 0.8, 0, 6.3); g.fill(); g.fillStyle = O; g.beginPath(); g.moveTo(X, y - 34); g.lineTo(X + 6, y - 33); g.lineTo(X, y - 32); g.closePath(); g.fill(); g.fillStyle = G; g.fillRect(X - 2.6, y - 25, 5.2, 1.6); g.fillRect(X - 0.8, y - 26.8, 1.6, 5.2); }
          l.push({ c, k: 0.22 });
        }
        return l;
      })();
      const DEVANT = (() => {
        const [c, g] = calque(LF, 44), h = suite(47), dos = x => 20 + 7 * Math.sin(x / LF * 6.283 * 4) + 4 * Math.sin(x / LF * 6.283 * 9 + 2);
        g.fillStyle = degrade(g, 0, 8, 0, 44, 0, "#FFFFFF", 1, "#DCD2F3"); g.beginPath(); g.moveTo(0, 44); for (let x = 0; x <= LF; x += 3) g.lineTo(x, dos(x)); g.lineTo(LF, 44); g.closePath(); g.fill();
        g.strokeStyle = "rgba(122,99,201,.35)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= LF; x += 3) x ? g.lineTo(x, dos(x)) : g.moveTo(x, dos(x)); g.stroke();
        for (let i = 0; i < 12; i++) { const x = 20 + i * 58 + h() * 26, y = dos(x) + 3; g.strokeStyle = "#7A63C9"; g.lineWidth = 1.3; g.lineCap = "round"; g.beginPath(); for (const a of [-0.7, -0.25, 0.2, 0.65]) { g.moveTo(x, y); g.lineTo(x + Math.sin(a) * (6 + h() * 5), y - Math.cos(a) * (6 + h() * 5)); } g.stroke(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(x, y - 9, 2, 0, 6.3); g.fill(); }
        for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(143,199,232,.5)"; g.beginPath(); g.arc(h() * LF, 24 + h() * 18, 0.7, 0, 6.3); g.fill(); }
        return c;
      })();
      /* La neige : des flocons sur trois profondeurs (les lointains petits et lents, les proches gros et vifs, emportés par la vitesse). */
      const semer = () => { while (flocons.length < 64) flocons.push({ x: Math.random() * (W + 20) - 10, y: HAUT + Math.random() * (BAS - HAUT), z: 0.3 + Math.random() * 1.4, ph: Math.random() * 6.3 }); };
      const neiger = (dt, vent) => { for (const f of flocons) { f.y += (16 + f.z * 34) * dt; f.x += (Math.sin(tv * 1.3 + f.ph) * 6 - vent * f.z * 7) * dt; if (f.y > BAS + 4) { f.y = HAUT - 4; f.x = Math.random() * (W + 20) - 10; } if (f.x < -10) f.x += W + 20; else if (f.x > W + 10) f.x -= W + 20; } };
      const flocon = devant => { ctx.fillStyle = "#FFFFFF"; for (const f of flocons) { if ((f.z >= 1.15) !== devant) continue; ctx.globalAlpha = 0.45 + 0.3 * f.z; ctx.beginPath(); ctx.arc(f.x, f.y, 0.6 + f.z * 1.15, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; };
      // Un dégradé du décor n'est créé qu'une fois.
      const teintes = {}, teinte = (cle, ...a) => teintes[cle] || (teintes[cle] = degrade(ctx, ...a));
      let xv = 0, dv = 0;                                                                          // la position affichée, lissée entre deux pas du cœur
      /* Le repère de la piste : abscisse et hauteur à l'écran d'un point du parcours (dans l'anneau de pénalité, la piste est plate). */
      const anneau = () => s.pen > 0;
      const ex = wx => XR + (wx - xv) * S, ey = wx => anneau() ? YR : YR - (altBi(wx) - altBi(xv)) * S * EX, inclin = wx => anneau() ? 0 : Math.atan(penteBi(wx) * EX);
      /* Le skieur, de profil, posé sur la piste au point (x, y), incliné de a. Repère local : origine sous le pied de glisse.
         q : { u (part du cycle depuis la poussée), cote (jambe qui pousse), schuss (0 à 1), chasse, joie, mine, rouge } */
      function skieur(x, y, a, q) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
        ctx.fillStyle = "rgba(38,7,109,.16)"; ctx.beginPath(); ctx.ellipse(2, 2, 30, 3.4, 0, 0, 6.3); ctx.fill();
        const u = q.u, k = q.schuss, ext = u < 0.18 ? u / 0.18 : Math.max(0, 1 - (u - 0.18) / 0.55), bras = u < 0.3 ? u / 0.3 : 1 - Math.min(1, (u - 0.3) / 0.6), pouss = Math.max(0, 1 - u / 0.35);
        const droit = q.chasse ? 1 : 0, lean = lerp(lerp(0.44 + 0.2 * pouss, 1.2, k), 0.16, droit);
        const H = [lerp(-3, -8, k), lerp(-37 + 2.5 * pouss, -24, k) + (q.joie ? -1 : 0)], E = [H[0] + 25 * Math.sin(lean), H[1] - 25 * Math.cos(lean)], T = [E[0] + 7.5 * Math.sin(lean) + 1.5, E[1] - 8.5 * Math.cos(lean) - 1.5];
        const pg = [3, 0], pp = [lerp(lerp(0, -20, ext), -3, k), lerp(-5 * Math.sin(ext * Math.PI) * 0.6 - 2 * ext, 0, k)];
        const ski = (p, angle, court, loin) => { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); const L = 24 * (1 - court); ctx.strokeStyle = N; ctx.lineWidth = 4.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-L * 0.85, 1.6); ctx.lineTo(L, 1.6); ctx.quadraticCurveTo(L + 5, 1.2, L + 7, -2.6); ctx.stroke(); ctx.strokeStyle = loin ? "#C2602D" : O; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(-4, -1.6, 9, 2.4); ctx.restore(); };
        const jambe = (p, loin) => { const g = pli(H[0], H[1], p[0], p[1] - 2, 19.5, 19.5, 1, -0.2); membre(ctx, [H, g, [p[0], p[1] - 2]], 6.4, loin ? "#8E7AD0" : V); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(p[0] - 5, p[1] - 5, 11, 5, 2); ctx.fill(); };
        const baton = (loin) => {
          const main = k > 0.5 ? [E[0] + 7, E[1] + 13] : q.joie && !loin ? [E[0] + 6, E[1] - 20] : [lerp(E[0] + 14, H[0] - 5, bras), lerp(E[1] + 9, H[1] + 5, bras)];
          const th = k > 0.5 ? 1.75 : q.joie && !loin ? -0.3 : lerp(0.35, 1.2, bras), bout = [main[0] - 46 * Math.sin(th), Math.min(1, main[1] + 46 * Math.cos(th))];
          const c = pli(E[0], E[1], main[0], main[1], 12.5, 12.5, -0.3, 1);
          ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(main[0], main[1]); ctx.lineTo(bout[0], bout[1]); ctx.stroke(); ctx.strokeStyle = loin ? "#9A9CB0" : "#C9CCDD"; ctx.lineWidth = 0.9; ctx.stroke();
          ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(bout[0] + 2.2 * Math.sin(th), bout[1] - 2.2 * Math.cos(th), 2.2, 0, 6.3); ctx.stroke();
          membre(ctx, [E, c, main], 4.6, loin ? "#8E7AD0" : V); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(main[0], main[1], 2.8, 0, 6.3); ctx.fill();
        };
        const pousseLoin = q.cote === 0;
        // Côté caché : le bâton, puis la jambe du fond.
        baton(true);
        if (q.chasse) { ski([1, 0], 0.1, 0.1, true); jambe([1, 0], true); }
        else if (pousseLoin) { ski(pp, -0.32 * ext * (1 - k), 0.3 * ext * (1 - k), true); jambe(pp, true); } else { ski(pg, 0, 0, true); jambe(pg, true); }
        // La carabine à bouchons, en travers du dos : crosse de bois, canon, bouchon de liège.
        { const nx = Math.sin(lean), ny = -Math.cos(lean), bx = lerp(H[0], E[0], 0.5) - ny * -7, by = lerp(H[1], E[1], 0.5) + nx * -7;
          ctx.save(); ctx.translate(bx - 5, by); ctx.rotate(lean - 0.5); ctx.strokeStyle = N; ctx.lineWidth = 6.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, -19); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, -2); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, -19); ctx.stroke(); ctx.fillStyle = LIEGE; trait(ctx, 1.1); ctx.beginPath(); ctx.roundRect(-2.4, -24, 4.8, 5.6, 1.4); ctx.fill(); ctx.stroke(); ctx.restore(); }
        // Le buste : combinaison, dossard au logo de l'unité.
        membre(ctx, [H, E], 12, V);
        { const mx = lerp(H[0], E[0], 0.55), my = lerp(H[1], E[1], 0.55); ctx.save(); ctx.translate(mx, my); ctx.rotate(lean); ctx.fillStyle = C; trait(ctx, 1.2); ctx.beginPath(); ctx.roundRect(-5.6, -8.5, 11.2, 15, 2.5); ctx.fill(); ctx.stroke(); ctx.restore(); rond(ctx, mx, my - 0.5, 4.6, N); }
        // La tête : bonnet à pompon, lunettes, la bouche selon l'effort.
        trait(ctx, 1.8); ctx.fillStyle = q.rouge ? "#F4B9A0" : PEAU; ctx.beginPath(); ctx.arc(T[0], T[1], 6.6, 0, 6.3); ctx.fill(); ctx.stroke();
        if (q.mine === "effort" || q.rouge) { ctx.fillStyle = "rgba(216,64,43," + (q.rouge ? 0.6 : 0.3) + ")"; ctx.beginPath(); ctx.arc(T[0] + 2, T[1] + 2.6, 2.3, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(T[0], T[1], 6.8, Math.PI * 0.95, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(T[0] - 6.6, T[1] - 2.4, 12.6, 2.2); ctx.strokeRect(T[0] - 6.6, T[1] - 2.4, 12.6, 2.2);
        ctx.fillStyle = C; ctx.beginPath(); ctx.arc(T[0] - 4.6, T[1] - 8, 3, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(T[0] + 1.2, T[1] - 0.4, 5.8, 2.8, 1.2); ctx.fill(); ctx.fillStyle = B; ctx.fillRect(T[0] + 2.6, T[1] + 0.2, 3.4, 1.4);
        trait(ctx, 1.2); ctx.beginPath(); if (q.joie) ctx.arc(T[0] + 3, T[1] + 3.6, 2, 0.1 * Math.PI, 0.8 * Math.PI); else if (q.mine === "effort" || q.rouge) ctx.arc(T[0] + 4, T[1] + 4.4, 1.3, 0, 6.3); else { ctx.moveTo(T[0] + 2.6, T[1] + 4.4); ctx.lineTo(T[0] + 5.2, T[1] + 4.4); } ctx.stroke();
        // Côté visible : la jambe et le bâton du premier plan.
        if (q.chasse) { ski([5, 0], -0.1, 0.1, false); jambe([5, 0], false); }
        else if (pousseLoin) { ski(pg, 0, 0, false); jambe(pg, false); } else { ski(pp, -0.32 * ext * (1 - k), 0.3 * ext * (1 - k), false); jambe(pp, false); }
        baton(false);
        ctx.restore();
        return [x + (T[0] + 8) * Math.cos(a) + T[1] * Math.sin(a), y - (T[0] + 8) * Math.sin(a) + (T[1] + 4) * Math.cos(a)];   // la bouche, pour la buée
      }
      /* Le tireur en position, de profil : k = 0 couché sur son tapis, 1 debout ; la carabine vers la droite. */
      function tireur(x, y, k, recul, e) {
        ctx.save(); ctx.translate(x, y); ctx.scale(e || 1, e || 1);
        if (!k) {
          trait(ctx, 1.6); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-44, -2, 78, 5, 2); ctx.fill(); ctx.stroke();
          for (const dx of [-2, 4]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-58 + dx, -1 - dx); ctx.lineTo(-22 + dx, -1 - dx); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke(); }
          membre(ctx, [[-40, -6], [-22, -7]], 6, "#8E7AD0"); membre(ctx, [[-42, -4], [-20, -8]], 6.4, V); membre(ctx, [[-20, -8], [4, -13]], 12, V);
          membre(ctx, [[4, -14], [10, -3], [20, -10]], 4.6, V);
          ctx.save(); ctx.translate(-recul * 2, 0); ctx.strokeStyle = N; ctx.lineWidth = 5.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(2, -13); ctx.lineTo(44, -16); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -13); ctx.lineTo(22, -14.4); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(22, -14.4); ctx.lineTo(44, -16); ctx.stroke(); ctx.restore();
          trait(ctx, 1.6); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(10, -19, 6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(10, -19, 6.2, Math.PI * 0.85, Math.PI * 1.85); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(5, -25, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          rond(ctx, -8, -11, 4.4, N);
        } else {
          for (const dx of [-9, 7]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(dx - 14, 1.4); ctx.lineTo(dx + 18, 1.4); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke(); }
          membre(ctx, [[-2, -36], [-8, -18], [-8, -2]], 6.4, "#8E7AD0"); membre(ctx, [[-2, -36], [6, -18], [8, -2]], 6.4, V); membre(ctx, [[-2, -36], [-1, -60]], 12, V);
          ctx.save(); ctx.translate(-recul * 2, 0); ctx.strokeStyle = N; ctx.lineWidth = 5.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(40, -60); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(16, -58.4); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, -58.4); ctx.lineTo(40, -60); ctx.stroke(); ctx.restore();
          membre(ctx, [[-1, -58], [8, -50], [18, -57]], 4.6, V);
          trait(ctx, 1.6); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(2, -68, 6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(2, -68, 6.2, Math.PI * 0.95, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(-3, -75, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          rond(ctx, -2, -47, 4.4, N);
        }
        ctx.restore();
      }
      /* Le décor de la piste. */
      const PANNEAUX = [[38, "LOT 2026", V, C], [92, "AU MG PRÈS", Y, N], [196, "BIEN DOSÉ", O, C], [262, "SCELLÉ !", R, C], [352, "LIBÉRÉ", G, C], [446, "PHARMACOGAMES", N, Y]];
      const PUBLIC = (() => { const h = suite(9), T = [O, G, B, P, Y, R, V, C]; return [0, 1, 2, 3].map(() => [0, 1, 2, 3, 4, 5].map(j => ({ dx: -3 + j * 1.2 + (h() - 0.5) * 0.4, c: T[Math.floor(h() * 8)], ph: h() * 6.3, ch: h() < 0.6 }))); })();
      const spectateurs = (wx, n, fete) => { for (const q of PUBLIC[n]) { const X = ex(wx + q.dx), Yp = ey(wx + q.dx) - 12, saute = calme ? 0 : Math.abs(Math.sin(tv * (fete ? 9 : 5) + q.ph)) * (fete ? 5 : 2.4);
        membre(ctx, [[X, Yp - 2], [X, Yp - 15 - saute]], 8, q.c); membre(ctx, [[X - 3, Yp - 13 - saute], [X - 8, Yp - 24 - saute]], 2.6, q.c); membre(ctx, [[X + 3, Yp - 13 - saute], [X + 8, Yp - 24 - saute]], 2.6, q.c);
        trait(ctx, 1.5); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, 0, 6.3); ctx.fill(); ctx.stroke(); if (q.ch) { ctx.fillStyle = B; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); } } };
      // Une arche gonflable au logo de l'unité : départ, arrivée.
      const arche = (wx, mot, coul) => {
        const X = ex(wx), Yp = ey(wx), l = 1.7 * S;
        ctx.strokeStyle = N; ctx.lineWidth = 17; ctx.lineCap = "butt"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(X - l, Yp - 6); ctx.lineTo(X - l, Yp - 118); ctx.quadraticCurveTo(X - l, Yp - 146, X - l + 28, Yp - 146); ctx.lineTo(X + l - 28, Yp - 146); ctx.quadraticCurveTo(X + l, Yp - 146, X + l, Yp - 118); ctx.lineTo(X + l, Yp - 6); ctx.stroke();
        ctx.strokeStyle = coul; ctx.lineWidth = 13; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 3; ctx.setLineDash([10, 14]); ctx.stroke(); ctx.setLineDash([]);
        texte(ctx, mot, X, Yp - 145.5, 11, coul === Y ? N : C); rond(ctx, X - l + 0, Yp - 80, 9, N); rond(ctx, X + l, Yp - 80, 9, N);
      };
      const chapeau = (x, y, l) => { ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "rgba(122,99,201,.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 1); const n = Math.max(3, Math.round(l / 16)); for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x + (i + 0.5) * l / n, y - 5.5 - (i % 2) * 2, x + (i + 1) * l / n, y + 1); ctx.lineTo(x + l, y + 3.5); ctx.quadraticCurveTo(x + l * 0.5, y + 5.5, x, y + 3.5); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      // Un texte de panneau : la plus grande taille qui tient dans la largeur donnée (mesurée une fois par texte).
      const TAILLES = new Map();
      const ajuste = (t, px, large) => { const k = t + "|" + px + "|" + large; let v = TAILLES.get(k); if (!v) { v = px; for (; v > 7; v -= 0.5) { ctx.font = "800 " + v + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; if (ctx.measureText(t).width <= large) break; } if (document.fonts && document.fonts.status === "loaded") TAILLES.set(k, v); } return v; };
      // Le fond d'écriture d'un panneau : un cartouche crème à texte marine sur les panneaux de couleur, le jaune sur marine sinon.
      const cartouche = (x, y, l, h, fond) => { if (fond === N) return Y; ctx.fillStyle = C; ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x, y, l, h, 4); ctx.fill(); ctx.stroke(); return N; };
      const enseigne = (wx, t1, t2, fond) => {
        const X = ex(wx), Yp = ey(wx) - 10, L = 84;
        ctx.fillStyle = "rgba(38,7,109,.12)"; ctx.beginPath(); ctx.ellipse(X + 6, Yp + 3, L + 4, 4, 0, 0, 6.3); ctx.fill();
        for (const dx of [-L + 8, L - 8]) { ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X + dx, Yp + 2); ctx.lineTo(X + dx, Yp - 122); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(X + dx - 0.8, Yp); ctx.lineTo(X + dx - 0.8, Yp - 120); ctx.stroke(); }
        ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(X - L + 3.5, Yp - 124.5, L * 2, 44, 6); ctx.fill();
        trait(ctx, 2.2); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(X - L, Yp - 128, L * 2, 44, 6); ctx.fill(); ctx.stroke();
        const coul = cartouche(X - L + 32, Yp - 122, L * 2 - 37, 34, fond), lt = L * 2 - 47, xt = X - L + 32 + (L * 2 - 37) / 2;
        rond(ctx, X - L + 17, Yp - 105, 11.5, fond === N ? Y : C); texte(ctx, t1, xt, Yp - 111, ajuste(t1, 13, lt), coul); texte(ctx, t2, xt, Yp - 96, ajuste(t2, 9.5, lt), coul);
        chapeau(X - L + 3, Yp - 130, L * 2 - 6);
      };
      // La montgolfière de l'unité, peinte une fois : enveloppe à fuseaux, ombre de volume, jupe, suspentes, nacelle d'osier, le logo sur le ventre.
      let BALLON = null;
      const ballon = () => {
        if (BALLON || !logoPret()) return BALLON; const K = 4, c = document.createElement("canvas"); c.width = 72 * K; c.height = 108 * K; const g = c.getContext("2d"); g.scale(K, K); g.translate(36, 36);
        const ray = y => y <= -6 ? 27 * Math.sqrt(Math.max(0, 1 - ((y + 6) / 26) * ((y + 6) / 26))) : 6.5 + 20.5 * Math.pow(Math.cos((y + 6) / 34 * Math.PI / 2), 1.2);
        const ys = []; for (let y = -32; y <= 28.01; y += 1.5) ys.push(y);
        const bord = k => { g.beginPath(); ys.forEach((y, n) => { const x = k * ray(y); n ? g.lineTo(x, y) : g.moveTo(x, y); }); };
        const coupe = (a, b) => { g.beginPath(); ys.forEach((y, n) => { const x = Math.sin(a) * ray(y); n ? g.lineTo(x, y) : g.moveTo(x, y); }); for (let n = ys.length - 1; n >= 0; n--) g.lineTo(Math.sin(b) * ray(ys[n]), ys[n]); g.closePath(); };
        const F = [V, C, O, C, V, C, O, C, V], nf = F.length;
        for (let i = 0; i < nf; i++) { const a = -Math.PI / 2 + i * Math.PI / nf, b = a + Math.PI / nf; coupe(a, b); g.fillStyle = F[i]; g.fill(); }
        // La ceinture, puis les coutures entre fuseaux.
        g.save(); coupe(-Math.PI / 2, Math.PI / 2); g.clip(); g.fillStyle = N; g.beginPath(); g.ellipse(0, 12.5, 30, 3.2, 0, 0, 6.3); g.fill(); g.fillStyle = Y; g.beginPath(); g.ellipse(0, 12, 30, 1.6, 0, 0, 6.3); g.fill();
        g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = 0.5; for (let i = 1; i < nf; i++) bord(Math.sin(-Math.PI / 2 + i * Math.PI / nf)), g.stroke();
        // Le volume : la lumière vient d'en haut à gauche, le flanc droit et le dessous sont à l'ombre.
        let d = g.createRadialGradient(-10, -18, 2, -4, -6, 36); d.addColorStop(0, "rgba(255,255,255,.5)"); d.addColorStop(0.35, "rgba(255,255,255,.08)"); d.addColorStop(0.7, "rgba(13,2,40,.1)"); d.addColorStop(1, "rgba(13,2,40,.42)"); g.fillStyle = d; g.fillRect(-30, -34, 60, 64);
        d = g.createLinearGradient(0, 4, 0, 28); d.addColorStop(0, "rgba(13,2,40,0)"); d.addColorStop(1, "rgba(13,2,40,.3)"); g.fillStyle = d; g.fillRect(-30, 4, 60, 26); g.restore();
        coupe(-Math.PI / 2, Math.PI / 2); g.strokeStyle = N; g.lineWidth = 1.5; g.lineJoin = "round"; g.stroke();
        // Le logo, la jupe, les suspentes, le brûleur et la nacelle.
        rond(g, 0, -9, 11.5, N);
        g.fillStyle = "#3A1A8C"; g.strokeStyle = N; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-6.5, 28); g.lineTo(6.5, 28); g.lineTo(5, 33); g.lineTo(-5, 33); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = N; g.lineWidth = 0.6; for (const [a, b] of [[-5, -6], [-1.8, -2.2], [1.8, 2.2], [5, 6]]) { g.beginPath(); g.moveTo(a, 33); g.lineTo(b, 46); g.stroke(); }
        g.fillStyle = "#8C8A9E"; g.lineWidth = 0.8; g.beginPath(); g.roundRect(-2.4, 38.5, 4.8, 3, 1); g.fill(); g.stroke();
        d = g.createLinearGradient(-7, 0, 7, 0); d.addColorStop(0, "#C89355"); d.addColorStop(0.5, "#A8713A"); d.addColorStop(1, "#7A4E24"); g.fillStyle = d; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-6.5, 46, 13, 10.5, [1, 1, 3, 3]); g.fill(); g.stroke();
        g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = 0.5; for (let y = 49.5; y < 56; y += 2.2) { g.beginPath(); g.moveTo(-6, y); g.lineTo(6, y); g.stroke(); } for (let x = -4; x <= 4; x += 2.7) { g.beginPath(); g.moveTo(x, 47.5); g.lineTo(x, 56); g.stroke(); }
        g.fillStyle = "#5E3A18"; g.strokeStyle = N; g.lineWidth = 0.9; g.beginPath(); g.roundRect(-7.3, 45, 14.6, 2.6, 1.2); g.fill(); g.stroke();
        return BALLON = c;
      };
      function decor() {
        ctx.drawImage(CIEL, 0, HAUT, W, HF);
        // La montgolfière de l'unité, tout là-haut ; la flamme du brûleur souffle par bouffées.
        { const bx = 250 - ((dv * 0.35) % 480) + 120, by = HAUT + 64 + (calme ? 0 : Math.sin(tv * 0.7) * 3), b = ballon();
          if (b) { ctx.save(); ctx.translate(bx, by); if (!calme) ctx.rotate(Math.sin(tv * 0.5) * 0.03); ctx.drawImage(b, -36, -36, 72, 108);
            const f = calme ? 0.6 : Math.max(0, Math.sin(tv * 1.3)) * (0.7 + 0.3 * Math.sin(tv * 23)); if (f > 0.05) { ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(-2.2, 38.5); ctx.quadraticCurveTo(-3, 34, 0, 38.5 - 9 * f); ctx.quadraticCurveTo(3, 34, 2.2, 38.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(-1.1, 38.5); ctx.quadraticCurveTo(-1.4, 36, 0, 38.5 - 5 * f); ctx.quadraticCurveTo(1.4, 36, 1.1, 38.5); ctx.closePath(); ctx.fill(); }
            ctx.restore(); } }
        const haut = anneau() ? 0 : altBi(xv);
        for (const p of PLANS) { const d = ((dv * S * p.k) % LF + LF) % LF, yy = HAUT + Math.min(16, Math.max(-6, haut * p.k * 10)); ctx.drawImage(p.c, -d, yy, LF, HF); if (d > LF - W) ctx.drawImage(p.c, LF - d, yy, LF, HF); }
        // Le talus de neige derrière la piste.
        const pts = []; for (let wx = s.x - 3.4; wx <= s.x + 6.2; wx += 0.2) pts.push([ex(wx), ey(wx)]);
        ctx.fillStyle = teinte("talus", 0, YR - 70, 0, BAS, 0, "#FFFFFF", 1, "#E4DCF5"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 12); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        if (anneau()) {
          // L'anneau de pénalité : barrières rouges et blanches, banderole, compteur de tours.
          const d0 = dv;
          for (let i = Math.ceil((d0 - 3.6) / 1.5); i * 1.5 <= d0 + 6.4; i++) { const X = XR + (i * 1.5 - d0) * S, Yp = YR - 12; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 2); ctx.lineTo(X, Yp - 22); ctx.stroke(); ctx.fillStyle = i % 2 ? R : C; trait(ctx, 1.2); ctx.beginPath(); ctx.rect(X, Yp - 21, 1.5 * S, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = i % 2 ? C : R; ctx.beginPath(); ctx.rect(X, Yp - 12, 1.5 * S, 5); ctx.fill(); ctx.stroke(); }
        } else {
          // Les fanions de piste tous les six mètres, les panneaux des partenaires, les sommets, les stands, les arches.
          for (let i = Math.ceil((s.x - 3.6) / 6); i * 6 <= s.x + 6.4; i++) { const wx = i * 6, X = ex(wx), Yp = ey(wx) - 12; ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 2); ctx.lineTo(X, Yp - 24); ctx.stroke(); const bat = calme ? 0 : Math.sin(tv * 6 + i) * 2; ctx.fillStyle = i % 2 ? B : R; trait(ctx, 1.1); ctx.beginPath(); ctx.moveTo(X, Yp - 24); ctx.lineTo(X + 13, Yp - 20 + bat); ctx.lineTo(X, Yp - 15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
          for (const [wx, t, fond] of PANNEAUX) { if (wx < s.x - 6 || wx > s.x + 8) continue; const X = ex(wx), Yp = ey(wx) - 11, l = t.length > 10 ? 148 : 116;
            // Un panneau de bord de piste : deux pieds, l'épaisseur du caisson, le cartouche d'écriture, la neige posée dessus, l'ombre au sol.
            ctx.fillStyle = "rgba(38,7,109,.13)"; ctx.beginPath(); ctx.ellipse(X + 5, Yp + 3, l / 2 + 4, 3.6, 0, 0, 6.3); ctx.fill();
            for (const dx of [-l / 2 + 10, l / 2 - 10]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X + dx, Yp + 2); ctx.lineTo(X + dx, Yp - 8); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.stroke(); }
            ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(X - l / 2 + 3.5, Yp - 40.5, l, 34, 5); ctx.fill();
            trait(ctx, 2); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(X - l / 2, Yp - 44, l, 34, 5); ctx.fill(); ctx.stroke();
            const coul = cartouche(X - l / 2 + 30, Yp - 38.5, l - 35, 24, fond), lt = l - 45;
            rond(ctx, X - l / 2 + 16, Yp - 26.5, 11, fond === N ? Y : C); texte(ctx, t, X - l / 2 + 30 + (l - 35) / 2, Yp - 26, ajuste(t, 14, lt), coul); chapeau(X - l / 2 + 2, Yp - 46, l - 4); }
          BI_SOMMETS.forEach((c, n) => { if (c.x < s.x - 5 || c.x > s.x + 8) return; spectateurs(c.x - 0.5, n, tv - joie < 1.2);
            grandFlacon(ctx, ex(c.x + 1.9), ey(c.x + 1.9) - 10, 58, [O, B, P, G][n], (g, x, y, r) => rond(g, x, y, r * 1.05, N));
            enseigne(c.x, c.nom, "Sommet · " + (n < 1 ? "1re" : n < 2 ? "2e" : "3e") + " boucle", N, Y); });
          BI_STANDS.forEach((wx, k) => { if (wx < s.x - 8 || wx > s.x + 9) return;
            spectateurs(wx - 3.4, 2 + k, false);
            enseigne(wx - 0.6, "Pas de tir · " + (k ? "debout" : "couché"), "5 bouchons à sceller", k ? O : G, C);
            // Au fond, la rampe de cibles : cinq bouchons noirs sur leur plaque.
            const X = ex(wx + 4.2), Yp = ey(wx + 4.2) - 12; trait(ctx, 1.8); ctx.fillStyle = "#3B2412"; ctx.fillRect(X - 30, Yp - 6, 4, 8); ctx.fillRect(X + 26, Yp - 6, 4, 8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 36, Yp - 22, 72, 17, 3); ctx.fill(); ctx.stroke();
            const res = s.seancesFaites.find(q => q.k === k) ? s.journal.filter(e => e.type === "tir" && e.k === k) : s.st && s.st.k === k ? s.st.res : [];
            for (let i = 0; i < 5; i++) { const r = res[i]; ctx.fillStyle = r && r.ok ? "#FFFFFF" : NUIT; ctx.strokeStyle = r && !r.ok ? R : N; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X - 26 + i * 13, Yp - 13.5, k ? 4.6 : 3.4, 0, 6.3); ctx.fill(); ctx.stroke(); }
            // Le tapis du tireur.
            const Xt = ex(wx), Yt = ey(wx); ctx.fillStyle = G; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(Xt - 40, Yt - 1, 84, 5, 2); ctx.fill(); ctx.stroke(); });
          if (s.x < 9) arche(1.2, "DÉPART", V);
          if (s.x > BI_LONG - 11) { spectateurs(BI_LONG - 2.6, 3, true); arche(BI_LONG, "ARRIVÉE", Y); }
        }
        // La piste damée : la neige, ses stries, sa lisière dans l'ombre.
        ctx.fillStyle = teinte("piste", 0, YR - 30, 0, BAS, 0, "#FFFFFF", 0.5, "#F1ECFB", 1, "#DDD3F2"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 3); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(122,99,201,.5)"; ctx.lineWidth = 1.2; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 3) : ctx.moveTo(p[0], p[1] - 3)); ctx.stroke();
        ctx.strokeStyle = "rgba(122,99,201,.22)"; ctx.lineWidth = 1; ctx.beginPath(); const ref = anneau() ? dv : xv; for (let i = Math.ceil((ref - 3.4) * 2); i / 2 <= ref + 6.2; i++) { const wx = anneau() ? s.x : i / 2, X = XR + (i / 2 - ref) * S, Yj = anneau() ? YR : ey(wx); ctx.moveTo(X, Yj + 3); ctx.lineTo(X - 7, Yj + 16); } ctx.stroke();
        if (!anneau() && s.x > BI_LONG - 11) { const X = ex(BI_LONG), Yl = ey(BI_LONG); for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? N : C; ctx.beginPath(); ctx.moveTo(X - i * 1.6, Yl - 2 + i * 4); ctx.lineTo(X + 5 - i * 1.6, Yl - 2 + i * 4); ctx.lineTo(X + 3.4 - i * 1.6, Yl + 2 + i * 4); ctx.lineTo(X - 1.6 - i * 1.6, Yl + 2 + i * 4); ctx.closePath(); ctx.fill(); } }
      }
      /* Le profil du parcours, en tête : les trois boucles, les deux pas de tir, l'arrivée, et où l'on en est. */
      function profil() {
        const Y0 = 39, Y1 = HAUT, px = wx => 12 + wx * 336 / BI_LONG;
        ctx.fillStyle = NUIT; ctx.fillRect(0, Y0, W, Y1 - Y0);
        let lo = 1e9, hi = -1e9; for (let x = 0; x <= BI_LONG; x += 4) { const a = altBi(x); lo = Math.min(lo, a); hi = Math.max(hi, a); }
        const k = 24 / (hi - lo + 0.5), py = a => Y1 - 9 - (a - lo) * k;
        for (let x = 0; x < BI_LONG; x += 4) { const p = penteBi(x + 2), fait = x + 4 <= s.x; ctx.fillStyle = fait ? "#4A3D7A" : p > 0.085 ? R : p > 0.03 ? O : p < -0.03 ? B : G; ctx.beginPath(); ctx.moveTo(px(x), Y1 - 3); ctx.lineTo(px(x), py(altBi(x))); ctx.lineTo(px(x + 4) + 0.5, py(altBi(x + 4))); ctx.lineTo(px(x + 4) + 0.5, Y1 - 3); ctx.closePath(); ctx.fill(); }
        BI_STANDS.forEach((wx, i) => { const X = px(wx), Yc = py(altBi(wx)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 13); ctx.stroke(); ctx.fillStyle = s.etape > i * 2 + 1 ? "rgba(255,251,242,.5)" : C; ctx.beginPath(); ctx.arc(X, Yc - 16, 5, 0, 6.3); ctx.fill(); ctx.fillStyle = NUIT; ctx.beginPath(); ctx.arc(X, Yc - 16, 2.4, 0, 6.3); ctx.fill(); });
        { const X = px(BI_LONG), Yc = py(altBi(BI_LONG)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 16); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.fillStyle = (i + (i >> 1)) % 2 ? N : Y; ctx.fillRect(X - 9 + (i % 2) * 4.5, Yc - 16 + (i >> 1) * 4, 4.5, 4); } }
        const X = px(s.x), Ys = py(altBi(s.x)); rond(ctx, X, Ys - 5, 5, C);
        const tete = s.phase === "fiche" ? "3 boucles · 2 tirs · " + BI_LONG + " m" : s.pen > 0 ? "Anneau de pénalité : encore " + Math.ceil(s.pen) + " m" : s.etape < 4 ? "Boucle " + ((s.etape >> 1) + 1) + "/3 · tir " + (s.etape < 2 ? "couché" : "debout") + " dans " + Math.max(0, Math.round(BI_STANDS[s.etape >> 1] - s.x)) + " m" : "Boucle 3/3 · arrivée dans " + Math.max(0, Math.round(BI_LONG - s.x)) + " m";
        texte(ctx, s.phase === "tir" || s.phase === "pose" ? "Pas de tir · " + (s.etape === 1 ? "couché" : "debout") : tete, 10, Y0 + 9, 9.6, C, "left");
      }
      /* Les instruments de course : le pouls, la vitesse, le combo. */
      function cardio(x, y, l) {
        const p = s.pouls, zone = p >= RBI.rouge ? R : p >= RBI.dur ? O : p >= RBI.calme ? Y : "#5FE0A8", bat = calme ? 1 : 1 + 0.22 * Math.exp(-((tv * p / 60) % 1) / 0.18);
        ctx.fillStyle = "rgba(13,2,40,.62)"; ctx.beginPath(); ctx.roundRect(x, y, l, 50, 12); ctx.fill();
        if (s.rouge && !calme && Math.floor(tv * 5) % 2 === 0) { ctx.strokeStyle = R; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.save(); ctx.translate(x + 20, y + 19); ctx.scale(bat, bat); ctx.fillStyle = zone; ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-13, -1, -8, -11, 0, -4); ctx.bezierCurveTo(8, -11, 13, -1, 0, 8); ctx.fill(); ctx.restore();
        texte(ctx, String(Math.round(p)), x + 36, y + 17, 17, C, "left"); texte(ctx, "puls./min", x + 37, y + 30, 6.6, "rgba(255,251,242,.7)", "left");
        const gx = x + 10, gl = l - 20, gy = y + 39, u = q => borne((q - 90) / (RBI.max - 90), 0, 1);
        for (const [a, b, c] of [[90, RBI.calme, "#5FE0A8"], [RBI.calme, RBI.dur, Y], [RBI.dur, RBI.rouge, O], [RBI.rouge, RBI.max, R]]) { ctx.fillStyle = c; ctx.fillRect(gx + gl * u(a), gy, gl * (u(b) - u(a)) - 0.8, 4.4); }
        ctx.fillStyle = C; trait(ctx, 1.2); ctx.beginPath(); ctx.moveTo(gx + gl * u(p), gy + 6.5); ctx.lineTo(gx + gl * u(p) - 4, gy - 3); ctx.lineTo(gx + gl * u(p) + 4, gy - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      function instruments() {
        cardio(6, 102, 132);
        texte(ctx, kmh(s.v) + " km/h", 132, 118, 12.5, C, "right"); texte(ctx, s.rouge ? "dans le rouge" : s.schuss ? "en boule" : s.pouls >= RBI.dur ? "ça chauffe" : "", 132, 131, 7, s.rouge ? "#FFB59E" : s.schuss ? B : Y, "right");
        if (s.combo > 0) { const kC = calme ? 1 : 1 + Math.max(0, 0.22 - (tv - comboT)) * 1.6;
          ctx.save(); ctx.translate(72, 172); ctx.scale(kC, kC); ctx.fillStyle = O; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-58, -13, 116, 26, 13); ctx.fill(); ctx.strokeStyle = C; ctx.stroke();
          texte(ctx, "COMBO ×" + s.combo, 0, -2, 12.5, C); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.roundRect(-44, 7, 88, 2.8, 1.4); ctx.fill(); ctx.fillStyle = s.comboT < 3 ? Y : C; ctx.beginPath(); ctx.roundRect(-44, 7, Math.max(1.5, 88 * s.comboT / RBI.comboDelai), 2.8, 1.4); ctx.fill(); ctx.restore(); }
        if (gesteA && tv - gesteA.n < 1.4 && !clos) pastille(gesteA.t, s.phase === "tir" ? 180 : 86, s.phase === "tir" ? 362 : 198, 9.4, gesteA.ok ? "rgba(255,251,242,.96)" : "rgba(13,2,40,.85)", gesteA.ok ? N : "#FFB59E", calme ? 1 : 1 + Math.max(0, 0.14 - (tv - gesteA.n)) * 1.5);
      }
      /* Le bandeau : le chrono de course, les dix bouchons, la barrière horaire. */
      function entete() {
        const reste = duree - s.t;
        ctx.fillStyle = N; ctx.fillRect(0, 0, W, 34);
        texte(ctx, "CHRONO", 10, 9, 6.6, "rgba(255,251,242,.7)", "left"); texte(ctx, temps(s.arrivee ? s.tA : s.t), 10, 22.5, 16, Y, "left");
        for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) { const f = s.seancesFaites.find(q => q.k === k), L = f ? s.journal.filter(e => e.type === "tir" && e.k === k) : s.st && s.st.k === k && s.phase !== "course" ? s.st.res : [], r = L[i], x = 112 + k * 62 + i * 10.5; ctx.fillStyle = r ? (r.ok ? C : R) : f ? R : "rgba(255,251,242,.22)"; ctx.beginPath(); ctx.arc(x, 20, 3.8, 0, 6.3); ctx.fill(); if (r && r.ok) { ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(x, 20, 1.6, 0, 6.3); ctx.fill(); } }
        texte(ctx, "COUCHÉ", 133, 8, 6, "rgba(255,251,242,.6)"); texte(ctx, "DEBOUT", 195, 8, 6, "rgba(255,251,242,.6)");
        texte(ctx, "BARRIÈRE", W - 10, 9, 6.6, "rgba(255,251,242,.7)", "right"); texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 10, 22.5, 14, reste <= 15 ? O : C, "right");
        ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, 34, W, 5); ctx.fillStyle = reste <= 15 ? O : Y; ctx.fillRect(0, 34, W * Math.max(0, reste / duree), 5);
      }
      /* Le pupitre de course : la consigne, et la barre du rythme (le curseur repart à chaque poussée, on pousse dans le vert). */
      function pupitreCourse() {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, BI_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const T = cycleBi(s), u = s.c / T, p = s.pen > 0 ? 0 : penteBi(s.x), M = 1.7, x0 = 30, L = 300, yb = BAS + 44, X = q => x0 + L * Math.min(1, q / M);
        let t, coul = C;
        if (clos) { t = s.arrivee ? "Ligne franchie : chrono arrêté" : "Barrière horaire : course arrêtée"; coul = Y; }
        else if (s.phase === "fiche") t = "Le chrono partira à votre premier appui";
        else if (s.phase === "pose") { t = "Au pas de tir : on se met en position…"; coul = Y; }
        else if (s.phase === "releve") { const m = s.pen / RBI.anneau; t = m > 0 ? Math.round(m) + (m > 1.5 ? " anneaux" : " anneau") + " de pénalité à skier" : "Sans faute : on repart !"; coul = m > 0 ? "#FFB59E" : "#8FF0C4"; }
        else if (s.chasse) { t = "Chasse-neige : le pas de tir est là"; coul = Y; }
        else if (s.rouge) { t = "Dans le rouge : espacez vos poussées"; coul = "#FFB59E"; }
        else if (s.schuss && p < -0.03) { t = "En boule : la pente travaille, le pouls retombe"; coul = "#8FF0C4"; }
        else if (p < -0.05 && s.v > 5) { t = "Vraie descente : ne touchez plus, laissez glisser"; coul = "#8FF0C4"; }
        else if (s.etape < 4 && s.pen <= 0 && BI_STANDS[s.etape >> 1] - s.x < 28) { t = s.pouls > RBI.calme ? "Le pas de tir approche : levez le pied, calmez le pouls" : "Pouls calme : parfait pour tirer"; coul = s.pouls > RBI.calme ? Y : "#8FF0C4"; }
        else if (s.pen > 0) { t = "Anneau de pénalité : poussez en rythme"; coul = "#FFB59E"; }
        else if (u >= M && s.v < 1) t = tactile ? "Touchez pour pousser sur vos skis" : "Espace ou clic pour pousser sur vos skis";
        else if (s.poussees < 4) t = tactile ? "Touchez quand le curseur est dans le vert" : "Espace ou clic quand le curseur est dans le vert";
        else if (p > 0.05) { t = "Ça grimpe : le bon rythme se resserre"; coul = Y; }
        else if (s.serie >= 3) { t = "Glisse parfaite ×" + s.serie + " : gardez ce rythme"; coul = "#8FF0C4"; }
        else t = "Poussez à chaque passage dans le vert";
        texte(ctx, t, 180, BAS + 17, 11.2, coul);
        // La barre : trop tôt (orangé), la fenêtre parfaite (vert), la glisse qui meurt (bleu).
        ctx.fillStyle = "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x0 - 4, yb - 13, L + 8, 26, 13); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x0, yb - 9, L, 18, 9); ctx.clip();
        ctx.fillStyle = degrade(ctx, x0, 0, X(RBI.fen[0]), 0, 0, "rgba(216,64,43,.75)", 1, "rgba(236,119,57,.8)"); ctx.fillRect(x0, yb - 9, X(RBI.fen[0]) - x0, 18);
        const vert = u >= RBI.fen[0] && u <= RBI.fen[1] && s.phase === "course" && !s.schuss; ctx.fillStyle = vert ? "#5FE0A8" : G; ctx.fillRect(X(RBI.fen[0]), yb - 9, X(RBI.fen[1]) - X(RBI.fen[0]), 18);
        ctx.fillStyle = "rgba(143,199,232,.6)"; ctx.fillRect(X(RBI.fen[1]), yb - 9, x0 + L - X(RBI.fen[1]), 18); ctx.restore();
        texte(ctx, "trop tôt", (x0 + X(RBI.fen[0])) / 2, yb + 0.5, 8, "rgba(255,251,242,.9)"); texte(ctx, "POUSSEZ", (X(RBI.fen[0]) + X(RBI.fen[1])) / 2, yb + 0.5, 8.6, vert ? N : C); texte(ctx, "trop tard", (X(RBI.fen[1]) + x0 + L) / 2, yb + 0.5, 8, "rgba(13,2,40,.75)");
        if (s.phase === "course" || s.phase === "fiche") { const arret = s.phase === "course" && u >= M, xc = s.phase === "fiche" || arret ? X(RBI.fen[0] + 0.15) : X(u), kP = calme ? 1 : 1 + Math.max(0, 0.16 - (tv - pousseT)) * 2;
          ctx.fillStyle = C; trait(ctx, 2.2); ctx.beginPath(); ctx.roundRect(xc - 3.5 * kP, yb - 15, 7 * kP, 30, 3.5); ctx.fill(); ctx.stroke(); }
        if (pousseQ && tv - pousseT < 0.7 && s.phase === "course") { const q = pousseQ, m = q.parfaite ? "Parfait !" : q.u < RBI.fen[0] ? (q.q < 0.5 ? "Précipité" : "Un peu tôt") : "Tardif"; texte(ctx, m, borne(X(Math.min(q.u, M)), 50, 310), yb + 20, 8.6, q.parfaite ? "#8FF0C4" : q.u < RBI.fen[0] ? "#FFB59E" : B); }
        texte(ctx, tactile ? "un toucher = une poussée · descente : on lâche tout" : "Espace ou clic = une poussée · descente : on lâche tout", 180, yb + 34, 8, "rgba(255,251,242,.55)");
      }
      /* Le pas de tir : la lunette (la plaque défile derrière la mire fixe), le compte à rebours, le pouls, le souffle, le vent. */
      // Le stand vu du tireur, peint une fois : la forêt, la butte, la rampe des cinq couloirs au loin, les lignes qui fuient, le tapis.
      let STAND = null;
      const stand = () => {
        if (STAND) return STAND; const [c, g] = calque(W, HF), h = suite(71);
        g.drawImage(CIEL, 0, 0, W, HF); g.drawImage(PLANS[0].c, -140, -34, LF, HF); g.drawImage(PLANS[1].c, -200, -52, LF, HF);
        // La butte de tir, son ombre, la rampe et ses cinq plaques.
        g.fillStyle = degrade(g, 0, 150, 0, 190, 0, "#FFFFFF", 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, 190); g.lineTo(0, 168); for (let x = 0; x <= W; x += 6) g.lineTo(x, 160 + 4 * Math.sin(x / 40) + 3 * Math.sin(x / 17 + 1)); g.lineTo(W, 190); g.closePath(); g.fill();
        for (let i = 0; i < 9; i++) sapin(g, 18 + i * 41 + h() * 10, 164, 34 + h() * 14, "#2B5E6B", "rgba(255,255,255,.85)");
        g.fillStyle = degrade(g, 0, 176, 0, HF, 0, "#FFFFFF", 0.5, "#F1ECFB", 1, "#D9CEF2"); g.fillRect(0, 178, W, HF - 178);
        g.fillStyle = "rgba(38,7,109,.14)"; g.beginPath(); g.ellipse(180, 184, 150, 5, 0, 0, 6.3); g.fill();
        g.fillStyle = "#3B2412"; for (const x of [44, 316]) g.fillRect(x - 2, 162, 4, 22); g.fillStyle = "#2A1A55"; g.beginPath(); g.roundRect(38, 160, 284, 15, 3); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(180, 160, 142, 3, 0, Math.PI, 0); g.fill();
        for (let i = 0; i < 5; i++) { const x = 68 + i * 56; g.fillStyle = C; g.beginPath(); g.roundRect(x - 22, 162.5, 44, 10, 1.5); g.fill(); g.fillStyle = NUIT; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x - 16 + j * 8, 167.5, 2.4, 0, 6.3); g.fill(); } }
        // Les couloirs, en perspective : cordes, fanions, numéros.
        for (let i = 0; i <= 5; i++) { const x0 = 40 + i * 56, x1 = 180 + (i - 2.5) * 190; g.strokeStyle = "rgba(122,99,201,.4)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, 186); g.lineTo(x1, HF); g.stroke();
          for (let j = 1; j < 6; j++) { const u = j / 6, e = u * u, x = lerp(x0, x1, e), y = lerp(186, HF, e); g.fillStyle = (i + j) % 2 ? R : B; g.beginPath(); g.moveTo(x, y - 2 - 8 * e); g.lineTo(x + 3 + 8 * e, y + 1); g.lineTo(x, y + 2); g.closePath(); g.fill(); } }
        // Le tapis du tireur, au premier plan, et la pénombre des bords : le regard va à la lunette.
        g.fillStyle = degrade(g, 0, 262, 0, HF, 0, "#2F8A66", 1, "#1F5C49"); g.beginPath(); g.moveTo(118, 270); g.lineTo(242, 270); g.lineTo(300, HF); g.lineTo(60, HF); g.closePath(); g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(118 + i * 24.8, 270); g.lineTo(60 + i * 48, HF); g.stroke(); }
        const v = g.createRadialGradient(180, 150, 120, 180, 150, 300); v.addColorStop(0, "rgba(13,2,40,0)"); v.addColorStop(1, "rgba(13,2,40,.5)"); g.fillStyle = v; g.fillRect(0, 0, W, HF);
        return (STAND = c);
      };
      // La rampe de cibles vue dans la lunette, peinte une fois par séance (8 points par unité de plaque) : la butte, les sapins, le
      // portique de bois, le caisson d'acier coiffé de neige et ses cinq bouchons sertis.
      const PLAQUES = {}, PK = 8, PL = 110, PH = 46;
      const plaque = k => {
        if (PLAQUES[k]) return PLAQUES[k]; const r = RBI.seances[k].r, c = document.createElement("canvas"); c.width = PL * 2 * PK; c.height = PH * 2 * PK; const g = c.getContext("2d"), h = suite(13 + k); g.scale(PK, PK); g.translate(PL, PH);
        g.fillStyle = degrade(g, 0, -PH, 0, PH, 0, "#BCD6EE", 0.35, "#E6EEF8", 0.5, "#FFFFFF", 1, "#DCD2F3"); g.fillRect(-PL, -PH, PL * 2, PH * 2);
        for (let i = -6; i <= 6; i++) sapin(g, i * 18 + h() * 6, -17 + h() * 3, 15 + h() * 7, "#2B5E6B", "rgba(255,255,255,.85)");
        g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-PL, -15); for (let x = -PL; x <= PL; x += 4) g.lineTo(x, -17 + 1.6 * Math.sin(x / 9)); g.lineTo(PL, PH); g.lineTo(-PL, PH); g.closePath(); g.fill();
        g.fillStyle = "rgba(38,7,109,.12)"; g.beginPath(); g.ellipse(4, 31, 64, 3.4, 0, 0, 6.3); g.fill();
        // Le portique de bois.
        for (const x of [-68, 64]) { g.fillStyle = degrade(g, x, 0, x + 4, 0, 0, "#6B4A2E", 0.5, "#B5793C", 1, "#4A2F1A"); g.fillRect(x, -24, 4, 55); } g.fillStyle = degrade(g, 0, -27, 0, -22, 0, "#C48A4C", 1, "#6B4A2E"); g.fillRect(-72, -27, 144, 4.5);
        // Le caisson d'acier, son biseau, sa plaque blanche, ses boulons.
        g.fillStyle = "#0D0228"; g.beginPath(); g.roundRect(-55, -14, 112, 30, 3); g.fill();
        g.fillStyle = degrade(g, 0, -15.5, 0, 14.5, 0, "#5B4A9C", 0.12, "#2A1A55", 1, "#170845"); g.beginPath(); g.roundRect(-56, -15.5, 112, 30, 3); g.fill();
        g.fillStyle = degrade(g, 0, -12, 0, 11, 0, "#FFFFFF", 1, "#E9E1F6"); g.beginPath(); g.roundRect(-53, -12, 106, 23, 1.6); g.fill(); g.strokeStyle = "rgba(13,2,40,.35)"; g.lineWidth = 0.4; g.stroke();
        g.fillStyle = "#C9CCDD"; for (const [x, y] of [[-54.3, -13.8], [54.3, -13.8], [-54.3, 12.8], [54.3, 12.8]]) { g.beginPath(); g.arc(x, y, 0.8, 0, 6.3); g.fill(); }
        for (let i = 0; i < BI_CIBLES; i++) { const X = BI_X[i];
          // Le logement dans l'ombre, la bague sertie, le bouchon bombé et son reflet.
          g.fillStyle = "rgba(13,2,40,.28)"; g.beginPath(); g.arc(X + 0.7, 0.9, r + 1.5, 0, 6.3); g.fill();
          const ba = g.createLinearGradient(X - r, -r, X + r, r); ba.addColorStop(0, "#F4F4FA"); ba.addColorStop(0.5, "#9A9CB0"); ba.addColorStop(1, "#E3E4EE"); g.fillStyle = ba; g.beginPath(); g.arc(X, 0, r + 1.3, 0, 6.3); g.fill();
          g.strokeStyle = "rgba(13,2,40,.45)"; g.lineWidth = 0.18; g.beginPath(); for (let j = 0; j < 28; j++) { const a = j * 6.2832 / 28; g.moveTo(X + Math.cos(a) * (r + 0.25), Math.sin(a) * (r + 0.25)); g.lineTo(X + Math.cos(a) * (r + 1.2), Math.sin(a) * (r + 1.2)); } g.stroke();
          const bo = g.createRadialGradient(X - r * 0.35, -r * 0.4, r * 0.05, X, 0, r); bo.addColorStop(0, "#5A506E"); bo.addColorStop(0.35, "#221A30"); bo.addColorStop(1, "#08040F"); g.fillStyle = bo; g.beginPath(); g.arc(X, 0, r, 0, 6.3); g.fill();
          g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(X - r * 0.36, -r * 0.42, r * 0.3, r * 0.17, -0.6, 0, 6.3); g.fill();
          g.fillStyle = N; g.beginPath(); g.roundRect(X - 2.6, 17.2, 5.2, 4.4, 1); g.fill(); g.font = "800 3.2px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = Y; g.fillText(String(i + 1), X, 19.6); }
        // La neige posée sur le caisson et sur le portique.
        g.fillStyle = "#FFFFFF"; g.strokeStyle = "rgba(122,99,201,.4)"; g.lineWidth = 0.25; for (const [x0, l, y] of [[-55, 110, -15.6], [-71, 142, -27.2]]) { g.beginPath(); g.moveTo(x0, y + 0.4); for (let j = 0; j < 9; j++) g.quadraticCurveTo(x0 + (j + 0.5) * l / 9, y - 2.4 - (j % 3) * 0.7, x0 + (j + 1) * l / 9, y + 0.4); g.lineTo(x0 + l, y + 1.2); g.lineTo(x0, y + 1.2); g.closePath(); g.fill(); g.stroke(); }
        return (PLAQUES[k] = c);
      };
      let VERRE = null;
      function vueTir() {
        const q = s.st, cfg = RBI.seances[q.k], r = cfg.r;
        ctx.drawImage(stand(), 0, HAUT, W, HF);
        if (!calme) flocon(false);
        // Le fanion du vent, sur son mât.
        { const fx = 322, fy = 168, f = q.ventF / 3, bat = calme ? 0 : Math.sin(tv * 9) * 2; ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(fx, fy + 40); ctx.lineTo(fx, fy); ctx.stroke(); ctx.strokeStyle = "#C9CCDD"; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = O; trait(ctx, 1.4); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + f * 16, fy + 2 + bat * 0.5, fx + f * 32, fy + 5 + bat + (1 - Math.abs(f)) * 12); ctx.lineTo(fx, fy + 13); ctx.closePath(); ctx.fill(); ctx.stroke(); pastille("VENT", fx - 2, fy + 50, 6.6, "rgba(13,2,40,.6)", C); }
        // La lunette : son ombre portée, puis ce qu'elle montre.
        const rec = calme ? 0 : Math.max(0, 0.16 - (tv - coupT)) / 0.16, cy = LY - rec * 9;
        ctx.fillStyle = "rgba(13,2,40,.28)"; ctx.beginPath(); ctx.arc(LX + 5, cy + 8, LR + 8, 0, 6.3); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(LX, cy, LR, 0, 6.3); ctx.clip();
        ctx.drawImage(plaque(q.k), LX - (q.R.x + PL) * Z, cy - (q.R.y + PH) * Z, PL * 2 * Z, PH * 2 * Z);
        ctx.save(); ctx.translate(LX - q.R.x * Z, cy - q.R.y * Z); ctx.scale(Z, Z);
        for (let i = 0; i < BI_CIBLES; i++) {
          const X = BI_X[i], c = q.res[i];
          if (c && c.ok) { const a = calme || !c.t ? 1 : Math.min(1, (s.t - c.t) / 0.2); ctx.fillStyle = "rgba(13,2,40,.3)"; ctx.beginPath(); ctx.arc(X + 0.8, 1, r + 0.9, 0, 6.3); ctx.fill(); ctx.save(); ctx.translate(X, -(1 - a) * r); ctx.scale(1, Math.max(0.06, a)); rond(ctx, 0, 0, r + 0.7, Y); ctx.fillStyle = "rgba(255,255,255," + 0.5 * (1 - a) + ")"; ctx.beginPath(); ctx.arc(0, 0, r + 0.7, 0, 6.3); ctx.fill(); ctx.restore(); }
          else if (c) { ctx.strokeStyle = R; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(X, 0, r + 2, 0, 6.3); ctx.stroke(); if (!c.perdu) { const ix = X + c.dx, iy = c.dy; ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.beginPath(); ctx.arc(ix, iy, 0.9, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.9)"; for (let j = 0; j < 7; j++) { ctx.beginPath(); ctx.arc(ix + Math.cos(j * 0.9) * 2, iy + Math.sin(j * 0.9) * 2, 0.55, 0, 6.3); ctx.fill(); } } }
          else if (i === q.cible) { ctx.strokeStyle = Y; ctx.lineWidth = 0.5; ctx.setLineDash([1.6, 1.2]); ctx.lineDashOffset = calme ? 0 : -tv * 6; ctx.beginPath(); ctx.arc(X, 0, r + 2.6, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }
        }
        ctx.restore();
        // Le bouchon de liège qui part, la neige qui passe devant l'objectif.
        if (coupA && tv - coupT < 0.12 && !calme) { const u = (tv - coupT) / 0.12; ctx.fillStyle = LIEGE; trait(ctx, 1.2); ctx.beginPath(); ctx.roundRect(LX - 5 * (1 - u) - 1, lerp(cy + LR, cy, u) - 4 * (1 - u), 10 * (1 - u) + 2, 12 * (1 - u) + 2, 2); ctx.fill(); ctx.stroke(); }
        if (!calme) flocon(true);
        // Le verre : l'ombre du bord, un reflet ; le voile rouge de l'apnée qui dure.
        if (!VERRE) { VERRE = ctx.createRadialGradient(LX, LY, LR * 0.6, LX, LY, LR); VERRE.addColorStop(0, "rgba(13,2,40,0)"); VERRE.addColorStop(0.8, "rgba(13,2,40,.28)"); VERRE.addColorStop(1, "rgba(13,2,40,.78)"); }
        ctx.save(); ctx.translate(0, cy - LY); ctx.fillStyle = VERRE; ctx.fillRect(LX - LR, LY - LR, LR * 2, LR * 2); ctx.restore();
        ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 13; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(LX, cy, LR - 15, 3.5, 4.5); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(LX, cy, LR - 28, 0.5, 1.0); ctx.stroke();
        const hyp = q.apnee ? Math.max(0, q.ta - RBI.hypoxie) : 0; if (hyp > 0) { ctx.fillStyle = "rgba(216,64,43," + Math.min(0.35, hyp * 0.2) + ")"; ctx.fillRect(LX - LR, cy - LR, LR * 2, LR * 2); }
        ctx.restore();
        // Le dioptre : l'anneau de visée, ses quatre repères, le point central (vert sur le bouchon).
        const dedans = Math.hypot(q.R.x - BI_X[Math.min(q.cible, 4)], q.R.y) < r, kb = calme ? 0 : Math.exp(-((q.phh) % 1) / 0.12), ra = (r + 2.6) * Z;
        ctx.strokeStyle = "rgba(13,2,40,.9)"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(LX, cy, ra, 0, 6.3); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(LX, cy, ra + 1.8, 3.4, 5.2); ctx.stroke();
        ctx.strokeStyle = "rgba(13,2,40,.9)"; ctx.lineWidth = 1.8; ctx.lineCap = "butt"; ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(LX + dx * ra, cy + dy * ra); ctx.lineTo(LX + dx * (LR - 4), cy + dy * (LR - 4)); } ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i <= 3; i++) for (const sg of [-1, 1]) { const d = ra + i * (LR - ra) / 4; ctx.moveTo(LX + sg * d, cy - 3); ctx.lineTo(LX + sg * d, cy + 3); ctx.moveTo(LX - 3, cy + sg * d); ctx.lineTo(LX + 3, cy + sg * d); } ctx.stroke();
        ctx.fillStyle = dedans && q.cible < 5 ? "#2FBF7F" : R; trait(ctx, 1.2); ctx.beginPath(); ctx.arc(LX, cy, 3.2, 0, 6.3); ctx.fill(); ctx.stroke(); if (dedans && q.cible < 5 && !calme) { ctx.strokeStyle = "rgba(47,191,127,.6)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(LX, cy, 6 + Math.sin(tv * 12) * 1.2, 0, 6.3); ctx.stroke(); }
        // Le corps de la lunette : un tube d'acier bleui, son filet clair, ses molettes.
        ctx.strokeStyle = NUIT; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(LX, cy, LR + 4, 0, 6.3); ctx.stroke(); ctx.strokeStyle = teinte("tube", LX - LR, LY - LR, LX + LR, LY + LR, 0, "#8D7AD6", 0.3, "#3A2A80", 0.6, "#170845", 1, "#5B4A9C"); ctx.lineWidth = 8; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(LX, cy, LR + 7, 3.5, 4.9); ctx.stroke();
        for (const [a, cc] of [[-Math.PI / 2, Y], [0, "#C9CCDD"]]) { ctx.save(); ctx.translate(LX + Math.cos(a) * (LR + 11), cy + Math.sin(a) * (LR + 11)); ctx.rotate(a + Math.PI / 2); trait(ctx, 1.8); ctx.fillStyle = cc; ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(13,2,40,.4)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 3, -4); ctx.lineTo(i * 3, 4); } ctx.stroke(); ctx.restore(); }
        ctx.strokeStyle = "rgba(216,64,43," + kb * Math.min(1, Math.max(0, s.pouls - 110) / 60) + ")"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(LX, cy, LR - 2, 0, 6.3); ctx.stroke();
        if (!calme && tv - coupT < 0.3 && coupA) { const u = (tv - coupT) / 0.3; ctx.strokeStyle = (coupA.ok ? "rgba(236,213,103," : "rgba(255,251,242,") + (1 - u) + ")"; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(LX, cy, 14 + u * (coupA.ok ? 70 : 34), 0, 6.3); ctx.stroke(); }
        // La carabine à bouchons, au premier plan : le fût de bois galbé, le canon d'acier, le guidon, le bouchon réarmé.
        { const by = cy + LR + 10, d = rec * 8; trait(ctx, 2.2);
          ctx.fillStyle = teinte("fut", LX - 22, 0, LX + 22, 0, 0, "#5E3B1C", 0.3, "#C48A4C", 0.55, "#D9A566", 0.8, "#9A6430", 1, "#4A2F1A"); ctx.beginPath(); ctx.moveTo(LX - 24, BAS); ctx.quadraticCurveTo(LX - 15, by + 40 + d, LX - 10, by + 20 + d); ctx.lineTo(LX + 10, by + 20 + d); ctx.quadraticCurveTo(LX + 15, by + 40 + d, LX + 24, BAS); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(74,47,26,.5)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (const x of [-7, -1, 6]) { ctx.moveTo(LX + x, by + 26 + d); ctx.quadraticCurveTo(LX + x * 1.5, by + 44, LX + x * 2, BAS); } ctx.stroke();
          trait(ctx, 2); ctx.fillStyle = teinte("canon", LX - 7, 0, LX + 7, 0, 0, "#4A4860", 0.4, "#D5D7E6", 0.6, "#C9CCDD", 1, "#3A384E"); ctx.beginPath(); ctx.roundRect(LX - 7, by + 1 + d, 14, 21, 2.5); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(LX, by - 3 + d, 5.4, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(LX - 5.4, by - 3 + d); ctx.lineTo(LX - 5.4, by + 2 + d); ctx.moveTo(LX + 5.4, by - 3 + d); ctx.lineTo(LX + 5.4, by + 2 + d); ctx.stroke();
          if (q.arme <= 0 && q.cible < 5) { trait(ctx, 1.4); ctx.fillStyle = teinte("liege", LX - 4, 0, LX + 4, 0, 0, "#B98A5A", 0.5, "#F0CFA4", 1, "#A87848"); ctx.beginPath(); ctx.roundRect(LX - 4, by - 4 + d, 8, 7, 2); ctx.fill(); ctx.stroke(); } }
        // Le tireur, en médaillon : couché sur son tapis, ou debout.
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.beginPath(); ctx.roundRect(6, 346, 104, 52, 12); ctx.fill(); tireur(q.k ? 50 : 64, q.k ? 394 : 388, q.k, rec, q.k ? 0.62 : 0.8); texte(ctx, q.k ? "DEBOUT" : "COUCHÉ", 100, 356, 7, Y, "right");
        // Le compte à rebours.
        { const t = q.reste, press = t <= 5, k = press && !calme ? 1 + 0.08 * Math.abs(Math.sin(tv * 8)) : 1; ctx.save(); ctx.translate(300, 120); ctx.scale(k, k); ctx.fillStyle = press ? R : "rgba(13,2,40,.72)"; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-52, -18, 104, 36, 12); ctx.fill(); if (press) { ctx.strokeStyle = C; ctx.stroke(); }
          texte(ctx, "COMPTE À REBOURS", 0, -9.5, 6.4, "rgba(255,251,242,.8)"); texte(ctx, String(Math.max(0, t).toFixed(1)).replace(".", ",") + " s", 0, 5.5, 16, press ? C : Y); ctx.restore();
          ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.roundRect(250, 141, 100, 3.4, 1.7); ctx.fill(); ctx.fillStyle = press ? R : Y; ctx.beginPath(); ctx.roundRect(250, 141, Math.max(2, 100 * t / cfg.duree), 3.4, 1.7); ctx.fill(); }
        cardio(6, 102, 132);
        // Le souffle : l'apnée qui se charge, puis l'air qui manque.
        { const x = 256, y = 352, l = 96, u = q.apnee ? q.ta / (RBI.hypoxie + 2) : 0; ctx.fillStyle = "rgba(13,2,40,.62)"; ctx.beginPath(); ctx.roundRect(x - 6, y - 6, l + 12, 46, 12); ctx.fill();
          texte(ctx, q.apnee ? (hyp > 0 ? "L'AIR MANQUE !" : "APNÉE") : "RESPIRATION", x + l / 2, y + 4, 7.4, hyp > 0 ? "#FFB59E" : q.apnee ? "#8FF0C4" : "rgba(255,251,242,.75)");
          ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(x, y + 13, l, 7, 3.5); ctx.fill(); const lim = l * RBI.hypoxie / (RBI.hypoxie + 2); ctx.fillStyle = "rgba(216,64,43,.5)"; ctx.beginPath(); ctx.roundRect(x + lim, y + 13, l - lim, 7, [0, 3.5, 3.5, 0]); ctx.fill();
          if (q.apnee) { ctx.fillStyle = hyp > 0 ? R : "#5FE0A8"; ctx.beginPath(); ctx.roundRect(x, y + 13, Math.max(3, l * Math.min(1, u)), 7, 3.5); ctx.fill(); }
          else { const b = calme ? 0.5 : 0.5 + 0.5 * Math.sin(q.phb); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x + l / 2, y + 16.5, 2.5 + b * 3, 0, 6.3); ctx.fill(); }
          texte(ctx, q.arme > 0 ? "réarmement…" : q.apnee ? "relâchez : le coup part" : tactile ? "posez le doigt" : "tenez Espace ou le clic", x + l / 2, y + 30, 7, "rgba(255,251,242,.8)"); }
      }
      function pupitreTir() {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, BI_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const q = s.st, cfg = RBI.seances[q.k]; let t, coul = C;
        if (q.arme > 0) { t = "Réarmement : la mire passe au bouchon suivant"; coul = Y; }
        else if (!q.apnee) { t = s.pouls > RBI.calme + 10 && q.reste > 8 ? "Pouls haut : la mire saute. Attendre calme… ou tirer" : tactile ? "Posez le doigt : on bloque la respiration" : "Tenez Espace (ou le clic) : on bloque la respiration"; coul = s.pouls > RBI.calme + 10 && q.reste > 8 ? Y : C; }
        else if (q.ta > RBI.hypoxie) { t = "L'air manque, la mire tremble : relâchez !"; coul = "#FFB59E"; }
        else { t = tactile ? "Glissez pour centrer le bouchon, relâchez pour tirer" : "Flèches (ou souris) pour centrer, relâchez pour tirer"; coul = "#8FF0C4"; }
        texte(ctx, t, 180, BAS + 17, 10.8, coul);
        // Les cinq bouchons de la séance, en grand.
        for (let i = 0; i < 5; i++) { const x = 84 + i * 48, y = BAS + 50, c = q.res[i], ici = i === q.cible, k = ici && !calme ? 1 + 0.06 * Math.sin(tv * 7) : 1;
          ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
          if (ici) { ctx.strokeStyle = Y; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.3); ctx.stroke(); }
          ctx.fillStyle = "#C9CCDD"; ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, 6.3); ctx.fill(); ctx.fillStyle = "#17101F"; ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, 6.3); ctx.fill();
          if (c && c.ok) rond(ctx, 0, 0, 14.5, Y); else if (c) { ctx.strokeStyle = R; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); }
          ctx.restore(); }
        texte(ctx, "Tir " + cfg.nom + " · bouchon manqué : un anneau de pénalité de " + RBI.anneau + " m", 180, BAS + 82, 8, "rgba(255,251,242,.6)");
      }
      /* La fiche du départ, chrono en pause : la course et le tir en quatre vignettes. */
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 70, GT = 8, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 214, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, BI_H - 39);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(14, 108, 332, 300, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 108, 332, 50, [16, 16, 0, 0]); ctx.fill(); rond(ctx, 40, 133, 17, Y);
        texte(ctx, "3 BOUCLES · 2 TIRS · BARRIÈRE À " + Math.round(duree) + " S", 196, 123, 8.6, Y); texte(ctx, "Le biathlon du préparatoire", 196, 141, 15.5, C);
        texte(ctx, "Skiez en rythme et scellez les dix bouchons. Chaque bouchon", 180, 176, 9.6, N); texte(ctx, "manqué : un anneau de pénalité à skier. Le chrono tourne !", 180, 189, 9.6, N);
        const doigtF = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const TITRES = ["Toucher", "Lâcher", "Poser, glisser", "Relâcher"], SOUS = ["dans le vert : on pousse", "en descente : le pouls retombe", "apnée : on centre le bouchon", "le coup part : scellé !"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { const u = calme ? 0.62 : (tv * 0.9) % 1; ctx.fillStyle = "rgba(236,119,57,.8)"; ctx.beginPath(); ctx.roundRect(x + 9, YT + 22, 30, 10, [5, 0, 0, 5]); ctx.fill(); ctx.fillStyle = G; ctx.fillRect(x + 39, YT + 22, 13, 10); ctx.fillStyle = "rgba(143,199,232,.8)"; ctx.beginPath(); ctx.roundRect(x + 52, YT + 22, 10, 10, [0, 5, 5, 0]); ctx.fill(); ctx.fillStyle = C; trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(x + 9 + u * 50 - 2.5, YT + 18, 5, 18, 2.5); ctx.fill(); ctx.stroke(); doigtF(cx + 10, YT + 56, u > 0.56 && u < 0.86); }
          else if (i === 1) { ctx.strokeStyle = B; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + 10, YT + 26); ctx.lineTo(x + LT - 10, YT + 50); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.moveTo(cx - 14, YT + 20); ctx.bezierCurveTo(cx - 24, YT + 12, cx - 20, YT + 5, cx - 14, YT + 10); ctx.bezierCurveTo(cx - 8, YT + 5, cx - 4, YT + 12, cx - 14, YT + 20); ctx.fill(); texte(ctx, "↓", cx - 1, YT + 13, 12, G); doigtF(cx + 20, YT + 20, false); }
          else if (i === 2) { ctx.fillStyle = "#17101F"; ctx.beginPath(); ctx.arc(cx - 8, YT + 34, 9, 0, 6.3); ctx.fill(); trait(ctx, 2); ctx.beginPath(); ctx.arc(cx - 2, YT + 30, 14, 0, 6.3); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.arc(cx - 2, YT + 30, 2.4, 0, 6.3); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx + 26, YT + 58); ctx.lineTo(cx + 14, YT + 62); ctx.moveTo(cx + 18, YT + 58); ctx.lineTo(cx + 14, YT + 62); ctx.lineTo(cx + 18, YT + 66); ctx.stroke(); doigtF(cx + 26, YT + 58, true); }
          else { rond(ctx, cx - 4, YT + 32, 13, Y); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j * 0.785; ctx.moveTo(cx - 4 + Math.cos(a) * 17, YT + 32 + Math.sin(a) * 17); ctx.lineTo(cx - 4 + Math.cos(a) * 22, YT + 32 + Math.sin(a) * 22); } ctx.stroke(); doigtF(cx + 24, YT + 60, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, i === 2 ? 9.6 : 10.6, N);
          const mots = SOUS[i].split(" : "); texte(ctx, mots[0], cx, YT + HT + 24, 7.2, "rgba(38,7,109,.78)"); texte(ctx, mots[1], cx, YT + HT + 33.5, 7.2, "rgba(38,7,109,.78)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        texte(ctx, "Pouls haut, mire qui saute : levez le pied avant le pas de tir.", 180, 338, 8.6, "rgba(38,7,109,.85)");
        texte(ctx, tactile ? "" : "Au clavier : Espace pour pousser, bloquer et tirer ; flèches pour viser.", 180, 351, 7.8, "rgba(38,7,109,.7)");
        const pret = s.tp >= RBI.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 30, 15); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 381.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      function dessiner(dt) {
        tv += dt;
        { const av = s.phase === "course" && !s.fini ? s.v * s.acc : 0; xv = s.x + (s.pen > 0 ? 0 : av); dv = s.d + av; }
        if (!calme) { semer(); neiger(dt, s.phase === "course" ? s.v : s.phase === "tir" ? -s.st.ventF * 2 : 0); }
        // Les évènements de la course.
        for (; vuJ < s.journal.length; vuJ++) { const e = s.journal[vuJ];
          if (e.type === "geste") { vib(e.n % 5 === 0 ? "bravo" : "coup"); comboT = tv; gesteA = { t: e.nom + " +" + e.pts, n: tv, ok: true }; if (e.nom === "Cinq sur cinq" && !calme) confettis(40); }
          else if (e.type === "faute") gesteA = { t: "Combo perdu : " + e.nom, n: tv, ok: false };
          else if (e.type === "col") { joie = tv; annoncer(e.nom + " franchi", "rgba(255,251,242,.96)", N); }
          else if (e.type === "stand") { vib("ok"); annoncer("Pas de tir en " + temps(e.t) + " · pouls " + e.pouls, N, Y); }
          else if (e.type === "seance") { annoncer(e.touches + "/5" + (e.raison === "temps" ? " · temps écoulé" : "") + (e.manques ? " · " + e.manques + (e.manques > 1 ? " anneaux" : " anneau") : " · sans faute !"), e.manques ? R : G, C); if (e.raison === "temps") vib("rate"); }
          else if (e.type === "anneau") { vib("tic"); annoncer("Anneau bouclé", "rgba(255,251,242,.96)", N); }
          else if (e.type === "rouge") { vib("rate"); secousse = tv; flashRouge = tv; annoncer("Dans le rouge !", R, C); }
          else if (e.type === "arrivee") { vib("bravo"); joie = tv; if (!calme) confettis(70); }
          else if (e.type === "barriere") vib("rate"); }
        if (s.phase === "tir") { const q = s.st, n = Math.ceil(q.reste); if (n !== decompte) { if (n <= 3 && n > 0 && n < decompte) vib("tic"); decompte = n; } if (fleches.x || fleches.y) viserBiathlon(s, fleches.x * CLAVIER * dt, fleches.y * CLAVIER * dt); } else decompte = 9;
        schuss += ((s.schuss && s.phase === "course" ? 1 : 0) - schuss) * Math.min(1, 7 * dt);
        const T = cycleBi(s); uVu = s.phase === "course" ? Math.min(1.4, s.c / T) : 1.4;
        entete();
        if (s.phase === "tir") { vueTir(); instruments(); }
        else {
          const choc = !calme && tv - secousse < 0.3 ? (0.3 - (tv - secousse)) / 0.3 : 0;
          ctx.save(); ctx.beginPath(); ctx.rect(0, HAUT, W, BAS - HAUT); ctx.clip(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.4 * choc, Math.cos(tv * 75) * 2 * choc);
          decor();
          if (!calme) flocon(false);
          // Le skieur : en course, ou en position au pas de tir.
          const auStand = s.phase === "pose" || s.phase === "releve", k = s.etape === 1 ? 0 : 1;
          poseU += ((s.phase === "pose" ? 1 : 0) - poseU) * Math.min(1, 6 * dt);
          const fete = tv - joie < 1.2 || (clos && s.arrivee), a = inclin(s.x);
          // L'onde d'une poussée parfaite sur la neige, l'auréole d'une belle série.
          if (!calme && pousseQ && pousseQ.parfaite && tv - pousseT < 0.35 && s.phase === "course") { const u = (tv - pousseT) / 0.35; ctx.strokeStyle = "rgba(95,224,168," + (1 - u) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(XR, YR + 2, 14 + u * 34, 3 + u * 6, -a, 0, 6.3); ctx.stroke(); }
          if (s.serie >= 4 && s.phase === "course") { const gl = ctx.createRadialGradient(XR, YR - 22, 4, XR, YR - 22, 60); gl.addColorStop(0, "rgba(236,213,103," + Math.min(0.34, 0.1 + 0.03 * s.serie) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(XR, YR - 22, 60, 0, 6.3); ctx.fill(); }
          let bouche = null;
          if (auStand && poseU > 0.5 && s.phase === "pose") tireur(XR + (k ? 0 : 6), YR, k, 0);
          else bouche = skieur(XR, YR, a, { u: auStand ? 1.4 : uVu, cote: s.cote, schuss, chasse: s.chasse || auStand, joie: fete, mine: s.pouls > RBI.calme + 10 ? "effort" : "calme", rouge: s.rouge });
          if (!calme) {
            // La buée de l'effort, au rythme du pouls ; les filets d'air en boule ; la neige soulevée.
            const beat = Math.floor(tv * s.pouls / 120); if (bouche && beat !== vuBeat && s.pouls > 100 && buees.length < 8) { vuBeat = beat; buees.push({ x: bouche[0], y: bouche[1], t: 0, r: 2 + (s.pouls - 100) / 40 }); }
            for (let i = buees.length - 1; i >= 0; i--) { const q = buees[i]; q.t += dt; if (q.t > 0.7) { buees.splice(i, 1); continue; } q.x += (12 - s.v * 6) * dt; q.y -= 10 * dt; ctx.fillStyle = "rgba(255,255,255," + 0.55 * (1 - q.t / 0.7) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 9, 0, 6.3); ctx.fill(); }
            if (schuss > 0.4 && s.v > 6) { const f = Math.min(0.6, (s.v - 5) * 0.06); ctx.strokeStyle = "rgba(255,255,255," + f + ")"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 5; i++) { const yy = YR - 10 - i * 9 - ((tv * 50 + i * 17) % 9), xx = XR - 30 - ((tv * 260 + i * 53) % 60); ctx.moveTo(xx, yy + Math.tan(a) * (XR - xx)); ctx.lineTo(xx - 12 - s.v, yy + Math.tan(a) * (XR - xx + 12 + s.v)); } ctx.stroke(); }
            if (s.chasse && poudre.length < 30) for (let i = 0; i < 2; i++) poudre.push({ x: XR + 22, y: YR - 2, vx: 30 + Math.random() * 50, vy: -20 - Math.random() * 40, t: 0, r: 1.2 + Math.random() * 2 });
            for (let i = poudre.length - 1; i >= 0; i--) { const q = poudre[i]; q.t += dt; if (q.t > 0.5) { poudre.splice(i, 1); continue; } q.vy += 160 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.9 * (1 - q.t / 0.5)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); }
          }
          if (anneau()) enseigne(s.x + 0.4, "Anneau de pénalité", "encore " + Math.ceil(s.pen / RBI.anneau - 1e-6) + " tour" + (s.pen > RBI.anneau ? "s" : "") + " · " + Math.ceil(s.pen) + " m", R, C);
          { const d = ((dv * S * 1.3) % LF + LF) % LF; ctx.drawImage(DEVANT, -d, BAS - 36, LF, 44); if (d > LF - W) ctx.drawImage(DEVANT, LF - d, BAS - 36, LF, 44); }
          if (!calme) flocon(true);
          if (!calme && tv - flashRouge < 0.4) { ctx.fillStyle = "rgba(216,64,43," + 0.3 * (1 - (tv - flashRouge) / 0.4) + ")"; ctx.fillRect(0, HAUT, W, BAS - HAUT); }
          ctx.restore();
          instruments();
          if (s.phase === "fiche" && !clos) { profil(); fiche(); }
        }
        // Les éclats et les points qui s'envolent, les confettis (une pluie de gélules).
        for (let i = eclats.length - 1; i >= 0; i--) { const q = eclats[i]; q.t += dt; if (q.t > 0.45) { eclats.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; ctx.fillStyle = q.c; ctx.globalAlpha = 1 - q.t / 0.45; ctx.beginPath(); ctx.arc(q.x, q.y, 2.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
        for (let i = flottants.length - 1; i >= 0; i--) { const q = flottants[i], u = (tv - q.n) / 0.9; if (u > 1) { flottants.splice(i, 1); continue; } ctx.globalAlpha = 1 - u * u; ctx.lineWidth = 3; ctx.strokeStyle = NUIT; ctx.font = "800 17px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.strokeText(q.t, q.x, q.y - u * 34); texte(ctx, q.t, q.x, q.y - u * 34, 17, q.c); ctx.globalAlpha = 1; }
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
        if (!clos) { const a = annonces[annonces.length - 1]; if (a && tv - a.n < 1.9) pastille(a.t, s.phase === "tir" ? 180 : 248, s.phase === "tir" ? 158 : 116, 9.6, a.fond, a.coul, calme ? 1 : 1 + Math.max(0, 0.16 - (tv - a.n)) * 1.8); }
        if (s.phase !== "fiche" || clos) profil();
        if (s.phase === "tir") pupitreTir(); else pupitreCourse();
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.93)"; trait(ctx, 3); ctx.beginPath(); ctx.roundRect(36, 176, 288, 124, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke(); texte(ctx, s.arrivee ? "Arrivée !" : "Barrière horaire", 180, 200, 15, C); texte(ctx, s.arrivee ? temps(s.tA) : Math.round(s.x) + " m sur " + BI_LONG, 180, 236, 36, Y); texte(ctx, s.touches + "/10 bouchons · " + Math.round(s.pts) + " pts · " + noteBiathlon(s) + "/10", 180, 276, 13, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasBiathlon(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteBiathlon(s), brut = brutBiathlon(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), tc = s.seancesFaites.find(q => q.k === 0), td = s.seancesFaites.find(q => q.k === 1);
            const bilan = (s.arrivee ? "Arrivée en " + temps(s.tA) + " (barrière à " + Math.round(duree) + " s)" : "Arrêté par la barrière horaire après " + Math.round(s.x) + " m sur " + BI_LONG) + ", " + (tc ? tc.touches + "/5 au tir couché" : "tir couché non atteint") + ", " + (td ? td.touches + "/5 au tir debout" : "tir debout non atteint") + ", " + pl(s.anneaux, "anneau de pénalité", "anneaux de pénalité") + ", meilleur combo ×" + s.comboMax + " (" + pl(s.gestes, "beau geste", "beaux gestes") + "), " + Math.round(100 * s.parfaites / Math.max(1, s.poussees)) + " % de poussées parfaites, pouls maximal " + Math.round(s.poulsMax) + (s.rouges ? ", " + s.rouges + " fois dans le rouge" : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un point par mètre de piste, " + RBI.kT + " par seconde d'avance sur la barrière à l'arrivée, les bouchons scellés et les combos ; barème progressif, 10 sur 10 à partir de " + RBI.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : temps de course, bouchons scellés, meilleur combo, anneaux de pénalité.
            const chiffres = [[s.arrivee ? temps(s.tA) : Math.round(s.x) + " m", s.arrivee ? "temps de course" : "avant la barrière"], [s.touches + "/10", s.touches > 1 ? "bouchons scellés" : "bouchon scellé"], ["×" + s.comboMax, "meilleur combo"], [s.anneaux, s.anneaux > 1 ? "anneaux de pénalité" : "anneau de pénalité"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };

    api.biathlon = biathlon;
    Object.assign(api._coeur, { REGL_BIATHLON: RBI, BI: { PAS: BI_PAS, TR: BI_TR, LONG: BI_LONG, STANDS: BI_STANDS, FINS: BI_FINS, SOMMETS: BI_SOMMETS, X: BI_X, CIBLES: BI_CIBLES }, creerBiathlon, pasBiathlon, appuiBiathlon, relacheBiathlon, viserBiathlon, penteBi, altBi, cycleBi, qualiteBi, effBi, noteBiathlon, brutBiathlon });
  }
  /* ----- Fin [biathlon] ----- */

  /* ----- Tableau final commun ----- */
  // À la fin de chaque jeu, avant de rendre la main : la note en grand au cœur du logo de l'unité, et les chiffres de la partie.
  // Le jeu appelle onFin(note, bilan, brut, chiffres) comme avant ; le tableau s'affiche par-dessus, puis onFin est transmis.
  // `chiffres` (facultatif) : [[valeur, libellé], …], quatre au plus. Sans lui, ils sont tirés du score brut.
  // Un jeu qui dessine déjà ce tableau lui-même se déclare dans SANS_TABLEAU. Un toucher ou une touche abrège l'attente.
  {
    const SANS_TABLEAU = { twirling: 1 }, DUREE_TABLEAU = 3200;
    const pts = b => [[b, b > 1 ? "points" : "point"]];
    const echanges = b => [[b % 100, b % 100 > 1 ? "points gagnés" : "point gagné"], [Math.floor(b / 100) + " %", "des échanges"]];
    const CHIFFRES = {
      bowling: b => [[b, b > 1 ? "flacons renversés" : "flacon renversé"]],
      tir: b => [[b, b > 1 ? "particules neutralisées" : "particule neutralisée"]],
      tennis: echanges, volley: echanges,
      haies: b => [[String(Math.round(b) / 10).replace(".", ",") + " m", "d'avance"]],
      penalty: (b, n) => [[n, n > 1 ? "buts" : "but"]],
    };
    const STYLE = ".pj-fin{position:absolute;inset:0;z-index:5;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px 12px;box-sizing:border-box;background:rgba(38,7,109,.97);border-radius:inherit;color:#FFFBF2;text-align:center;overflow:hidden;cursor:pointer;container-type:size;animation:pj-fin-in .35s ease-out both}"
      + ".pj-fin-logo{position:relative;width:min(62%,250px);width:min(62cqw,52cqh,250px);aspect-ratio:1;border-radius:50%;background:#FFFBF2;flex:none;animation:pj-fin-pop .5s cubic-bezier(.3,1.5,.5,1) both}"
      + ".pj-fin-logo img{position:absolute;inset:1.5%;width:97%;height:97%;object-fit:contain;animation:pj-fin-tourne 6s ease-in-out infinite alternate}"
      + ".pj-fin-note{position:absolute;left:50%;top:50%;width:48%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:#26076D;border:4px solid #EBD56B;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#EBD56B;font-weight:800;line-height:1}"
      + ".pj-fin-note b{font-size:clamp(2.2rem,15vw,3.9rem);font-size:clamp(1.5rem,min(15cqw,13cqh),3.9rem)}.pj-fin-note small{font-size:clamp(.8rem,4.6vw,1.2rem);font-size:clamp(.7rem,min(4.6cqw,4cqh),1.2rem);color:#FFFBF2;align-self:flex-end;margin:0 0 20% 3px}"
      + ".pj-fin-ch{display:flex;width:100%;max-width:340px;background:#FFFBF2;color:#26076D;border:3px solid #26076D;border-radius:16px;box-sizing:border-box;flex:none}"
      + ".pj-fin-ch span{flex:1;min-width:0;padding:8px 4px;display:flex;flex-direction:column;gap:2px}.pj-fin-ch span+span{border-left:1.5px solid rgba(38,7,109,.18)}"
      + ".pj-fin-ch b{font-size:1.25rem;font-size:clamp(.95rem,5.6cqw,1.25rem);font-weight:800;line-height:1.1;white-space:nowrap}.pj-fin-ch small{font-size:.7rem;font-size:clamp(.58rem,3.3cqw,.7rem);line-height:1.15;opacity:.75;overflow-wrap:anywhere;hyphens:auto}"
      + ".pj-fin-bilan{margin:0;max-width:340px;font-size:.82rem;line-height:1.3;color:#EBD56B;font-weight:700;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}"
      + "@keyframes pj-fin-in{from{opacity:0}}@keyframes pj-fin-pop{from{transform:scale(.6)}}@keyframes pj-fin-tourne{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}"
      + "@container (max-height:300px){.pj-fin{gap:6px;padding:8px}.pj-fin-ch span{padding:4px}.pj-fin-bilan{-webkit-line-clamp:2;font-size:.74rem}}@media (prefers-reduced-motion:reduce){.pj-fin,.pj-fin-logo,.pj-fin-logo img{animation:none}}";
    const tableauFinal = (el, nom, note, bilan, brut, chiffres, suite) => {
      const doc = el.ownerDocument;
      if (!doc.getElementById("pj-fin-style")) { const st = doc.createElement("style"); st.id = "pj-fin-style"; st.textContent = STYLE; doc.head.appendChild(st); }
      let L = Array.isArray(chiffres) && chiffres.length ? chiffres : Number.isFinite(brut) ? (CHIFFRES[nom] || pts)(brut, note) : [];
      L = L.filter(c => Array.isArray(c) && c.length === 2).slice(0, 4);
      const avant = el.style.position, pose = getComputedStyle(el).position === "static";
      if (pose) el.style.position = "relative";
      const d = doc.createElement("div"), mk = (t, c, txt) => { const x = doc.createElement(t); if (c) x.className = c; if (txt !== undefined) x.textContent = txt; return x; };
      d.className = "pj-fin"; d.setAttribute("role", "status"); d.tabIndex = 0;
      const logo = mk("div", "pj-fin-logo"), img = doc.createElement("img"), rond = mk("div", "pj-fin-note");
      img.alt = ""; img.src = api._logo; img.onerror = () => img.remove();
      rond.append(mk("b", "", String(note)), mk("small", "", "/10")); logo.append(img, rond); d.append(logo);
      if (L.length) { const r = mk("div", "pj-fin-ch"); L.forEach(c => { const x = mk("span"); x.append(mk("b", "", String(c[0])), mk("small", "", String(c[1]))); r.append(x); }); d.append(r); }
      if (bilan) d.append(mk("p", "pj-fin-bilan", String(bilan)));
      el.appendChild(d);
      let fait = false;
      const fermer = appeler => {
        if (fait) return; fait = true;
        clearTimeout(minuterie); doc.removeEventListener("keydown", touche, true);
        d.remove(); if (pose) el.style.position = avant;
        if (appeler) suite();
      };
      const touche = e => { if (e.key === " " || e.key === "Enter" || e.key === "Escape") { e.preventDefault(); fermer(true); } };
      const minuterie = setTimeout(() => fermer(true), DUREE_TABLEAU);
      const pret = performance.now();
      d.addEventListener("click", () => { if (performance.now() - pret > 500) fermer(true); });   // pas d'abandon par un geste de jeu encore en cours
      setTimeout(() => { if (!fait) doc.addEventListener("keydown", touche, true); }, 500);
      return () => fermer(false);
    };
    // Pendant une partie, ni sélection, ni menu contextuel, ni copier, couper, coller ou glisser dans la zone du jeu :
    // un appui long ou un double toucher ne doit pas ouvrir la loupe ou le menu du téléphone. Tout est rendu en fin de partie.
    const GARDES = ["selectstart", "contextmenu", "copy", "cut", "paste", "dragstart"], STYLES_GARDE = ["userSelect", "webkitUserSelect", "webkitTouchCallout"];
    const garder = el => {
      const avant = STYLES_GARDE.map(k => el.style[k]), non = e => e.preventDefault();
      STYLES_GARDE.forEach(k => { el.style[k] = "none"; });
      GARDES.forEach(t => el.addEventListener(t, non, true));
      // Sur iPhone et iPad, un doigt tenu sur le jeu (la croix des pastilles, par exemple) ouvrait la bulle « Copier » du système :
      // le toucher posé sur le dessin du jeu est donc retenu dès son départ (demande du pharmacien, 10 décembre). Les gestes du jeu
      // passent par les évènements de pointeur, qui continuent d'arriver ; les boutons posés ailleurs gardent leur clic.
      const tact = e => { if (e.cancelable && e.target && e.target.classList && e.target.classList.contains("pj-cv")) e.preventDefault(); };
      const TACT_G = ["touchstart", "touchend"], OPT_G = { capture: true, passive: false };
      TACT_G.forEach(t => el.addEventListener(t, tact, OPT_G));
      let rendu = false;
      return () => { if (rendu) return; rendu = true; TACT_G.forEach(t => el.removeEventListener(t, tact, OPT_G)); GARDES.forEach(t => el.removeEventListener(t, non, true)); STYLES_GARDE.forEach((k, i) => { el.style[k] = avant[i]; }); };
    };
    for (const nom of Object.keys(api)) {
      const jeu = api[nom];
      if (nom[0] === "_" || typeof jeu !== "function") continue;
      api[nom] = (el, opt) => {
        let fermerTableau = null, arrete = false;
        const rendre = garder(el);
        const stop = jeu(el, Object.assign({}, opt, { onFin: (note, bilan, brut, chiffres) => {
          if (arrete || !opt || !opt.onFin) { rendre(); return; }
          if (!SANS_TABLEAU[nom]) vib("fin"); // le twirling vibre à l'affichage de son propre tableau
          if (SANS_TABLEAU[nom]) { rendre(); return opt.onFin(note, bilan, brut, chiffres); }
          fermerTableau = tableauFinal(el, nom, note, bilan, brut, chiffres, () => { fermerTableau = null; rendre(); if (!arrete) opt.onFin(note, bilan, brut); });
        } }));
        return () => { arrete = true; rendre(); if (fermerTableau) fermerTableau(); if (typeof stop === "function") stop(); };
      };
    }
    api._tableauFinal = tableauFinal;
  }
  /* ----- Fin du tableau final commun ----- */

  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PharmacoJeux = api;
})(typeof window !== "undefined" ? window : globalThis);
