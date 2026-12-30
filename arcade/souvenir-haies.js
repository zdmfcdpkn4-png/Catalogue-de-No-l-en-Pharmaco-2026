/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le sprint de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.haies(TERRAIN) rend un jeu neuf { haies(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_haies = 1;
  root.PharmacoSouvenirCopies.haies = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
      file: TERRAIN.parcours(RH, (RH.vmax + RH.sur) * (duree || 50) + 500), suivant: 0, francs: 0, chutes: 0, sauts: 0, salto: null, saltos: 0, fini: false };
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
    s.elan = Math.max(s.elan, Math.min(RH.vmax - RH.v0, s.elan + RH.acc * HA_PAS)); s.v = (RH.v0 + s.elan) * TERRAIN.sol(s.x);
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
    TERRAIN.bouger(s, HA_PAS);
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
    if (opt.essai || opt.espion) (opt.essai || opt.espion)(s);                                                                       // pour le banc d'essai : l'état du jeu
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
      if (TERRAIN.obstacle(ctx, o, x, s, calme)) return;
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
      decor(cam); TERRAIN.sols(ctx, cam, s, calme);
      for (let i = Math.max(0, s.suivant - 2); i < s.file.length; i++) {
        const o = s.file[i], x = o.x - cam;
        if (x > W + 30) break;
        if (o.touche && o.quand === undefined) o.quand = s.t;
        obstacle(o, x);
        if (o.aide && !o.touche && x + o.w > HA_XJ) pastille(o.mot || (o.bas ? "SAUT BREF" : "MAINTENIR"), x + o.w / 2, o.bas ? HA_SOL - o.bas - 40 : HA_SOL - 150);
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
      if (!clos && s.arret > 0 && s.dernier) pastilleGrande(s.dernier.tete ? "Attention la tête !" : s.dernier.aie || HA_MOTS[s.dernier.k], P);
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
