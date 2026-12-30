/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le basket de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.basket(TERRAIN) rend un jeu neuf { basket(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  function goutte(ctx, ang, r0, r1, larg, coul) {
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + (r1 - r0) * 0.5, -larg * 0.15, r1 + larg * 0.1, -larg, r1, 0);
    ctx.bezierCurveTo(r1 + larg * 0.1, larg, r0 + (r1 - r0) * 0.5, larg * 0.15, r0, 0);
    ctx.fill(); ctx.restore();
  }
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_basket = 1;
  root.PharmacoSouvenirCopies.basket = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
      s.balles.push({ x: RBK.x0, y: RBK.y0, vx: vx * f, vy: vy * f, tour: 0, touche: false, age: 0, ok: false, or: TERRAIN.dore(s.lances) }); s.lances++; s.attente = RBK.pause;
      return true;
    };
    // Pour une vitesse verticale donnée, la vitesse horizontale qui amène le comprimé là où sera le pilulier à sa descente.
    const viseBasket = (s, vy) => {
      const q = vy * vy - 2 * RBK.g * (RBK.y0 - s.top - 2);
      if (q <= 0) return null;
      const T = (-vy + Math.sqrt(q)) / RBK.g, L = RBK.xmax - RBK.xmin, p = s.px - RBK.xmin;
      const u = ((s.dir > 0 ? p : 2 * L - p) + vitesseBasket(s) * TERRAIN.course(s.t, T)) % (2 * L), x = RBK.xmin + (u > L ? 2 * L - u : u);
      const xv = x - TERRAIN.derive(s.t, T); return { vx: (xv - RBK.x0) / T, T, x: xv };
    };
    const unPasBasket = (s, duree) => {
      const dt = BK_PAS, D = demiBasket(s) + RBK.ep;
      s.t += dt;
      s.pvx = s.dir * vitesseBasket(s) * TERRAIN.allure(s.t); s.px += s.pvx * dt;
      if (s.px > RBK.xmax) { s.px = 2 * RBK.xmax - s.px; s.dir = -1; } else if (s.px < RBK.xmin) { s.px = 2 * RBK.xmin - s.px; s.dir = 1; }
      const dy = borne(RBK.tops[etageBasket(s)] - s.top, -RBK.monte * dt, RBK.monte * dt); s.top += dy; s.pvy = dy / dt;
      if (s.attente > 0) s.attente -= dt;
      for (const q of s.perdus) { q.vy += RBK.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.tour += dt * q.vx / 40; }
      if (s.perdus.length && s.perdus[0].y > H + 30) s.perdus.shift();
      const bas = s.top + RBK.haut;
      for (const b of s.balles.slice()) {
        b.age += dt; b.vx += TERRAIN.vent(s.t) * dt; b.vy += RBK.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * b.vx / 40;
        TERRAIN.defendre(s, b, RBK);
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
          const direct = !b.touche, bonus = Math.min(RBK.combo, s.serie - 1), pts = (direct ? 3 : 2) + bonus + (b.or ? 3 : 0);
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
        TERRAIN.dessus(ctx, s, calme, pret, echelle);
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
