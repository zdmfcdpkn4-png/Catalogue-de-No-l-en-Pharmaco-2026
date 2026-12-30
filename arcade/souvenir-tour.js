/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   La tour de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.tour(TERRAIN) rend un jeu neuf { tour(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  root.PharmacoSouvenir_tour = 1;
  root.PharmacoSouvenirCopies.tour = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
    const TR_GAB = TERRAIN.gabarits;
    const gabaritTour = i => { const g = TR_GAB[i % TR_GAB.length]; return { w: Math.max(RTR.wmin, Math.round(g[0] - RTR.retrait * i)), h: g[1], lot: i + 1, sorte: g[2] || "" }; };
    const creerTour = () => ({ t: 0, acc: 0, pile: [], phase: -Math.PI / 2, souple: 0, penche: 0, servis: 0, attente: 0.5, tombe: null, bascule: null, debris: [], points: 0, poses: 0, parfaites: 0, effondrements: 0, tombees: 0, rates: 0, record: 0, ev: null, evT: -9, fini: false });
    // Centres des boîtes au repos (sans le balancement) : chaque boîte retient son décalage d par rapport à celle du dessous.
    const centresTour = s => { let x = 180; return s.pile.map(b => (x += b.d)); };
    const hauteurTour = s => s.pile.reduce((a, b) => a + b.h, 0);
    const allureTour = s => Math.min(RTR.wmax, RTR.w0 + RTR.dw * s.pile.length);
    // Où est (ou sera, dans « avance » secondes) la boîte portée par le palan.
    const pinceTour = (s, avance) => 180 + RTR.amp * TERRAIN.palan(s.phase + allureTour(s) * (avance || 0));
    // Le balancement : la boîte k (1 = celle du bas) s'écarte d'autant plus qu'elle est haute et que la tour penche.
    const deversTour = (s, k, avance) => s.souple * Math.pow(k, 1.5) / 30 * Math.sin(RTR.wb * (s.t + (avance || 0)));
    // Le centre du sommet (là où il faut viser), dans « avance » secondes. Sans boîte : le milieu de la palette.
    const cibleTour = (s, avance) => { const n = s.pile.length; return (n ? centresTour(s)[n - 1] + deversTour(s, n, avance) : 180) - (avance ? TERRAIN.derive(s.t, avance) : 0); };
    const chuteTour = () => Math.sqrt(2 * RTR.chute / RTR.g);                                        // durée de la chute d'une boîte
    // L'équilibre : pour chaque boîte, le centre de gravité de tout ce qu'elle porte (elle comprise) doit tomber dans son
    // appui (la partie commune avec la boîte du dessous, réduite par la marge). cede = la plus basse qui ne tient pas (-1 : tout tient).
    const equilibreTour = s => {
      const xs = centresTour(s); let m = 0, mx = 0, cede = -1, cote = 0, pire = 0;
      for (let j = xs.length - 1; j >= 0; j--) {
        const b = s.pile[j], x0 = j ? xs[j - 1] : 180, w0 = j ? s.pile[j - 1].w : RTR.palette;
        const p = b.w * b.h * (b.sorte === "lourd" ? 2.6 : 1); m += p; mx += p * xs[j];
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
      let dx = b.x - cibleTour(s); if (b.sorte === "givre" && Math.abs(dx) > RTR.parfait) dx *= 1.35;   // une boîte givrée glisse encore un peu
      s.tombe = null; s.attente = RTR.pause; s.evT = s.t;
      if (Math.abs(dx) > demi) {                                                                     // le milieu de la boîte est dans le vide : elle file par terre
        const c = dx > 0 ? 1 : -1;
        s.rates++; s.debris.push({ x: b.x, y: haut, w: b.w, h: b.h, lot: b.lot, sorte: b.sorte, vx: c * 70, vy: 0, rot: 0, vr: c * 5, age: 0 });
        s.ev = { type: "rate", x: b.x, y: haut }; return;
      }
      const parfait = Math.abs(dx) <= RTR.parfait; if (parfait) dx = 0;                              // pose parfaite : la boîte se cale pile dans l'axe
      const pts = (parfait ? 100 : RTR.base + Math.round(RTR.prime * Math.max(0, 1 - (Math.abs(dx) - RTR.parfait) / RTR.tol))) * (b.sorte === "or" ? 2 : 1);
      s.pile.push({ d: dx, w: b.w, h: b.h, lot: b.lot, sorte: b.sorte, pts }); s.poses++; if (parfait) s.parfaites++;
      const x = centresTour(s)[n];
      if (jugerTour(s)) s.ev = { type: "bascule", x, y: haut + b.h }; else { compterTour(s); s.ev = { type: parfait ? "parfait" : "pose", pts, x, y: haut + b.h, h: b.h }; }
    };
    // La bascule est finie : tout ce qui était au-dessus de la boîte qui a cédé part en vrac.
    const effondrerTour = s => {
      const { j, cote } = s.bascule, xs = centresTour(s); let y = 0;
      for (let k = 0; k < j; k++) y += s.pile[k].h;
      const partis = s.pile.splice(j); s.bascule = null;
      partis.forEach((b, k) => { s.debris.push({ x: xs[j + k] + cote * (6 + 5 * k), y, w: b.w, h: b.h, lot: b.lot, sorte: b.sorte, vx: cote * (70 + 22 * k), vy: 40 + 12 * k, rot: cote * 0.45, vr: cote * (2.5 + 0.5 * k), age: 0 }); y += b.h; });
      if (partis.length > 1) { s.effondrements++; s.tombees += partis.length; } else s.rates++;
      s.attente = RTR.pause; s.evT = s.t; s.ev = { type: "chute", n: partis.length, x: xs[j], y };
      if (!jugerTour(s)) compterTour(s);
    };
    const unPasTour = (s, duree) => {
      const dt = TR_PAS, n = s.pile.length;
      s.t += dt; s.phase += allureTour(s) * dt;
      if (s.attente > 0) s.attente -= dt;
      const visee = Math.min(RTR.bal0 + RTR.bal1 * Math.abs(s.penche), n ? RTR.balMax * 30 / Math.pow(n, 1.5) : 0);
      s.souple += (visee + TERRAIN.secousse(s.t, n) - s.souple) * Math.min(1, 3 * dt);
      for (const q of s.debris) { q.age += dt; q.vy -= 1500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
      if (s.debris.length && s.debris[0].age > 1.6) s.debris.shift();
      if (s.bascule) { s.bascule.t += dt; if (s.bascule.t >= RTR.bascule) effondrerTour(s); }
      const b = s.tombe;
      if (b) { b.x += TERRAIN.vent(s.t) * dt; b.v += RTR.g * dt; b.d += b.v * dt; if (b.d >= RTR.chute) poserTour(s); }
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
        if (b.sorte) TERRAIN.boite(ctx, b);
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
            texte(ctx, "+" + ev.pts + " · Pose parfaite !", ex, ey + 1, 14, Y);
          } else if (ev.type === "pose") {
            ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(ex - 28, ey - 13, 56, 26, 13); ctx.fill();
            texte(ctx, "+" + ev.pts, ex, ey + 1, 14, C);
          } else {
            const t = ev.type === "rate" ? "À côté…" : ev.type === "bascule" ? "Ça bascule !" : ev.n > 1 ? "Effondrement : " + ev.n + " boîtes à terre" : "Trop au bord…";
            ctx.fillStyle = ev.type === "rate" ? "rgba(38,7,109,.6)" : R; ctx.beginPath(); ctx.roundRect(180 - 120, RAIL + 52, 240, 28, 14); ctx.fill();
            texte(ctx, t, 180, RAIL + 67, 13.5, C);
          }
        }
        TERRAIN.dessus(ctx, s, calme);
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
