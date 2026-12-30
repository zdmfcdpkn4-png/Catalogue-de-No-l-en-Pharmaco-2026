/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le badminton de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.badminton(TERRAIN) rend un jeu neuf { badminton(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-adversaires.js). */
(root => {
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", P = "#E5B4D9", V = "#B9A6F0", G = "#3E9B76", R = "#D8402B", B = "#8FC7E8";
  const W = 360, H = 480;
  const vib = n => { try { if (root.PharmacoVibre) root.PharmacoVibre(n); } catch (e) {} };
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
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
  const SEG = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F];
  function chiffre(ctx, x, y, w, h, n, coul) {
    const e = 2.4, m = h / 2, T = [[x + e, y, w - 2 * e, e], [x + w - e, y + e, e, m - 1.5 * e], [x + w - e, y + m + e / 2, e, m - 1.5 * e], [x + e, y + h - e, w - 2 * e, e], [x, y + m + e / 2, e, m - 1.5 * e], [x, y + e, e, m - 1.5 * e], [x + e, y + m - e / 2, w - 2 * e, e]];
    T.forEach((r, i) => { ctx.fillStyle = n >= 0 && SEG[n] >> i & 1 ? coul : "rgba(255,251,242,.07)"; ctx.fillRect(r[0], r[1], r[2], r[3]); });
  }
  function goutte(ctx, ang, r0, r1, larg, coul) {
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + (r1 - r0) * 0.5, -larg * 0.15, r1 + larg * 0.1, -larg, r1, 0);
    ctx.bezierCurveTo(r1 + larg * 0.1, larg, r0 + (r1 - r0) * 0.5, larg * 0.15, r0, 0);
    ctx.fill(); ctx.restore();
  }
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_badminton = 1;
  root.PharmacoSouvenirCopies.badminton = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
    const BD_PAS = 1 / 120, BD_H = 440, BD_SOL = 372, BD_G = 20, BD_D = 340, BD_FX = 180, BD_FH = 50, BD_J = 92, BD_A = TERRAIN.base, BD_MAIN = 10;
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
      if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + TERRAIN.lenteur(b, RBD.reflexe); s.aplan = null; }
      if (s.t < s.aquand) return;
      let p = s.aplan;
      if (!p) {
        const r = prevoirVolant(b);
        if (r.filet || r.sol < BD_FX || r.sol > BD_D + 5 || r.xn === null) { s.aplan = { type: "laisse" }; return; }
        const haut = r.xs !== null && r.xs < RBD.fond && r.xs > BD_FX + RBD.pres;
        const type = haut && s.h() < RBD.malice ? "smash" : TERRAIN.coup(s, s.h() < (s.x < 70 ? 0.7 : s.x > 115 ? 0.25 : 0.5) ? "amorti" : "degage");
        s.acible = borne((type === "smash" ? r.xs : r.xn) + BD_MAIN, BD_FX + 16, BD_D - 6); s.aretour = false;
        p = s.aplan = { type, bruit: Math.abs(gaussBadminton(s)) * RBD.erreur + RBD.fatigue * s.echange + RBD.course * Math.abs(s.acible - s.ax) / 100 + TERRAIN.bruit(s, b, r), qmax: 0, xn: r.xn };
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
          finEchange(s, gagne, faute ? (b.filet ? (joueur ? "Dans le filet" : "Filet : point pour vous !") : dehors ? (joueur ? "Dehors" : "Dehors : point pour vous !") : (joueur ? "Trop court" : "Trop court : point pour vous !")) : (joueur ? "Point !" : "Point pour " + TERRAIN.nom));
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
        trait(ctx, 2.2); ctx.fillStyle = TERRAIN.teinte; ctx.beginPath(); ctx.roundRect(x - 10, BD_SOL - 24, 30, 19, 5); ctx.fill(); ctx.stroke();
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
        raquette(rx, ry, ra, e >= 0 && e < 0.5, false); TERRAIN.coiffe(ctx, x + 12, BD_SOL - 18, 9);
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
        texte(ctx, "VOUS", x0 + 36, y0 + 14, 8.5, C); texte(ctx, TERRAIN.nom.toUpperCase(), x0 + l - 36, y0 + 14, 8.5, C);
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
