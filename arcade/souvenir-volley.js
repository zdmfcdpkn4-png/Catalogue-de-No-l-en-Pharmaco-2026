/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le volley de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.volley(TERRAIN) rend un jeu neuf { volley(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-adversaires.js). */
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
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_volley = 1;
  root.PharmacoSouvenirCopies.volley = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
    if (!b) { s.avise = TERRAIN.place(s.t); s.avu = -1; return; }
    if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + TERRAIN.lenteur(s, RVO.reflexe); }
    if (s.t < s.aquand) return;
    s.aquand = 1e9;
    const yc = VO_SOL - VO_TETE - 26, p = prevoirPoche(b, yc);
    if (p.x < VO_FX + VO_FE) { s.avise = TERRAIN.place(s.t); return; }
    const b1 = 40 + s.h() * 110, b2 = 40 + s.h() * 110, but = TERRAIN.but(s, b1, b2, s.h() < RVO.malice && Math.abs(b2 - s.x) > Math.abs(b1 - s.x) ? b2 : b1), v = elanPoche(s);
    let mieux = 0.3, ecart = 1e9;
    for (let a = 0.06; a < 1.15; a += 0.07) {
      const q = prevoirPoche({ x: p.x, y: yc }, VO_SOL - VO_RB, -Math.sin(a) * v, -Math.cos(a) * v);
      const e = Math.abs(q.x - but) + TERRAIN.tendu * q.t; if (q.x < VO_FX && e < ecart) { ecart = e; mieux = a; }
    }
    const g = (s.h() + s.h() + s.h() + s.h() - 2) * 1.7;
    s.avise = p.x + (VO_RB + VO_RJ) * Math.sin(mieux) + g * RVO.erreur * TERRAIN.gene(s, p.x) * v / RVO.frappe;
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
    s.ax += borne(borne(s.avise, VO_FX + VO_FE + VO_RJ, VO_D - VO_RJ) - s.ax, -RVO.robot * TERRAIN.elan(s) * dt, RVO.robot * TERRAIN.elan(s) * dt);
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
    else if (touchePoche(s, b, s.ax, VO_SOL - VO_TETE, (s.ax - a0) / dt, 0, 1)) pointVolley(s, true, "Faute de " + TERRAIN.nom + " !");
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
    const s = creerVolley(); if (opt.espion) opt.espion(s); const media = q => typeof matchMedia === "function" && matchMedia(q).matches;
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
      ctx.fillStyle = vif ? Y : TERRAIN.teinte; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x - 3, cy - 1, 8.5, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x - 3 + ex, cy - 1 + ey, 4, 0, 6.3); ctx.fill(); TERRAIN.coiffe(ctx, x, cy, VO_RJ);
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
      texte(ctx, "VOUS", 133, 69, 9, C); texte(ctx, TERRAIN.nom.toUpperCase(), 227, 69, 9, C);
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
      bandeau(ctx, "Vous " + s.pour + " · " + TERRAIN.nom + " " + s.contre + " · " + n + "/10", duree - s.t, duree);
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
