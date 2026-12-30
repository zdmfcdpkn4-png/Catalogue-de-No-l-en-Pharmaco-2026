/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le penalty de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.penalty(TERRAIN) rend un jeu neuf { penalty(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-adversaires.js). */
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
  const ICI = "";
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_penalty = 1;
  root.PharmacoSouvenirCopies.penalty = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
    TERRAIN.lire(s, s.tir, RP, PN);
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
      s.kx = 180 + RP.amp * Math.sin(s.pat); s.kv = Math.cos(s.pat);
    } else if (s.phase === "vol") {
      v.t += dt; if (TERRAIN.barre(s, v, PN)) { v.issue = "mur"; v.T = v.t; v.portee = TERRAIN.mur.u; }
      if (v.t > v.reac) versPenalty(s, v.t < v.lect ? v.gvx : v.gx, v.gz, v.vit * dt);
      if (v.t >= v.T) {
        if (v.issue === "cadre") {
          if (Math.hypot(s.kx - v.ax, s.kz - v.z) <= TERRAIN.taille(s.t, RP.rg) + PN.RB) v.issue = "arret";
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
    if (opt.espion) opt.espion(s);
    let clos = false, minuterie = 0, prise = null, visee = null, auClavier = false, ka = 0, kp = 0.5, ke = 0, type = "tendu", maj = false, vuIssue = 0, horloge = 0, vuTir = null;
    const touches = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false }, eclats = [];
    const TYPES = [["tendu", "Tendu"], ["brosse", "Brossé"], ["boulet", "Boulet"]], pastille = i => [12 + i * 114, 448, 108, 26];
    const MSG = { but: "Lot libéré !", arret: "Intercepté par " + TERRAIN.nom, mur: "Dans le barrage…", poteau: "Sur le montant…", barre: "Sur la barre…", cote: "À côté de la cage…", dessus: "Au-dessus…", court: "Trop mou…" };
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
      const x = s.kx, y = PN.SOL - s.kz, rg = TERRAIN.taille(s.t, RP.rg);
      trait(ctx, 4); ctx.beginPath(); ctx.moveTo(x, PN.SOL - PN.HAUT + 4); ctx.lineTo(x, y - rg + 2); ctx.stroke();                 // le bras télescopique
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 15, PN.SOL - PN.HAUT - 9, 30, 13, 4); ctx.fill();                     // le chariot sur la barre
      trait(ctx, 2.6);
      for (const c of [-1, 1]) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x + c * (rg + 1) - 4, y - 9, 8, 18, 3); ctx.fill(); }   // les mors de la pince
      ctx.fillStyle = vif ? Y : TERRAIN.teinte; ctx.beginPath(); ctx.arc(x, y, rg, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x - 12, y - 8, 24, 12, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = vif ? O : G; ctx.beginPath(); ctx.arc(x - 5, y - 2, 2.6, 0, 6.3); ctx.arc(x + 5, y - 2, 2.6, 0, 6.3); ctx.fill(); TERRAIN.coiffe(ctx, x, y, rg);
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
      automate(issue === "arret"); TERRAIN.fond(ctx, s, PN, issue === "mur");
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
          vib(r === "but" ? (v && v.lucarne ? "bravo" : "ok") : r === "arret" || r === "mur" || r === "poteau" || r === "barre" ? "coup" : "rate");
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
