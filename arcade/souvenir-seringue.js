/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le septum de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.seringue(TERRAIN) rend un jeu neuf { seringue(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  root.PharmacoSouvenir_seringue = 1;
  root.PharmacoSouvenirCopies.seringue = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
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
      s.cx = RSG.cx + n.ax * Math.sin(s.phx); s.cy = RSG.cy + n.ay * Math.sin(s.phy); s.r = n.r; s.vent = n.vent + n.raf * Math.sin(s.phv); TERRAIN.placer(s, n, RSG);
    };
    const creerSeringue = () => { const s = { t: 0, acc: 0, serie: 0, cote: 0, phx: 0, phy: 0, phv: 0, cx: 0, cy: 0, r: 0, vent: 0, vol: null, attente: 0.5, releve: 0, ancien: null, lances: 0, poses: 0, points: 0, septums: 0, centres: 0, capsules: 0, suite: 0, suiteMax: 0, impacts: [], ev: null, evT: -9, fini: false }; placerSeringue(s); return s; };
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
          const x = v.ax + v.dx, y = v.ay, pare = TERRAIN.pare(s, x, y), d = pare ? 999 : Math.hypot(x - s.cx, y - s.cy), pts = pointsSeringue(d, s.r), zone = zoneSeringue(d, s.r);
          s.points += pts; s.poses++; if (zone >= 2) s.septums++; if (zone === 3) s.centres++; if (zone === 1) s.capsules++;
          if (zone >= 2) { s.suite++; s.suiteMax = Math.max(s.suiteMax, s.suite); } else s.suite = 0;         // le combo : septums piqués d'affilée (pour le spectacle, sans effet sur les points)
          s.impacts.push({ dx: x - s.cx, dy: y - s.cy, zone, serie: s.serie, ser: n.ser, k: s.cote });
          s.ev = { pts, zone, x, y, ax: v.ax, ay: v.ay, cx: s.cx, cy: s.cy, ser: n.ser, pare }; s.evT = s.t; s.vol = null;
          if (TERRAIN.deux(s.serie)) { s.cote = 1 - s.cote; placerSeringue(s); }
          const reste = totalSeringue() - s.lances;
          s.attente = reste ? RSG.recharge : RSG.fin;
          if (reste && s.lances % RSG.par === 0) {                                                   // flacon suivant : le bras revient au centre, le flux change
            s.ancien = { x: s.cx, y: s.cy, r: s.r, serie: s.serie, k: s.cote };
            s.serie++; s.cote = 0; s.releve = RSG.releve; s.phx = s.phy = s.phv = 0; placerSeringue(s);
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
      if (TERRAIN.pare(c, c.ev.cx, c.ev.cy, true)) return null;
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
      let vuC = 0;                                                                                     // le flacon dessiné : 0 ou 1, quand il y en a deux
      const flaconCible = (x, y, r, serie, alpha) => {
        const der = s.impacts[s.impacts.length - 1], dtL = s.t - s.evT, lum = der && der.serie === serie && der.k === vuC && der.zone > 0 && dtL < 0.9 && !clos ? der : null;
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
        for (const p of s.impacts) if (p.serie === serie && p.k === vuC && p.zone >= 1) plantee(x + p.dx, y + p.dy, 0.6 + 0.4 * RSG.tailles[p.ser].k);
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
        // La zone de production. Un fond plein d'abord (correction du 21 décembre) : le décor en réserve peut revenir vide
        // (mémoire des canevas purgée sur iPhone et iPad), et sans fond tout ce qui bouge laissait une traînée. L'image du
        // décor est alors redessinée directement, sans passer par la réserve.
        ctx.fillStyle = "#F6F3FB"; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(decor, 0, 0, W, H);
        if (fondImg.complete && fondImg.naturalWidth) ctx.drawImage(fondImg, 0, 39, W, 353);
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
          const u = 1 - s.releve / RSG.releve, k = u * u * 330; vuC = s.ancien.k;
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
          if (TERRAIN.deux(s.serie)) { const a = TERRAIN.autre(s); vuC = 1 - s.cote; flaconCible(a[0], a[1], s.r, s.serie, 0.6); }
          vuC = s.cote; flaconCible(s.cx, s.cy, s.r, s.serie, 1);
        }
        TERRAIN.dessus(ctx, s, calme);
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
          const lieu = TERRAIN.deux(s.serie) ? TERRAIN.autre(s) : [s.cx, s.cy], dxF = s.releve > 0 || e.zone < 1 ? 0 : lieu[0] - e.cx, dyF = s.releve > 0 || e.zone < 1 ? 0 : lieu[1] - e.cy;   // un impact dans le septum suit le flacon
          if (s.releve <= 0 || e.zone < 1) {
            ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(e.ax, e.ay); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.setLineDash([]);
            ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.ax - 5, e.ay - 5); ctx.lineTo(e.ax + 5, e.ay + 5); ctx.moveTo(e.ax + 5, e.ay - 5); ctx.lineTo(e.ax - 5, e.ay + 5); ctx.stroke();
            if (e.zone < 1) { ctx.fillStyle = e.zone ? O : "rgba(38,7,109,.5)"; ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, 6.3); ctx.fill(); }
          }
          if (!calme && e.zone >= 1 && dtE < 0.6 && s.releve <= 0) { ctx.globalAlpha = 1 - dtE / 0.6; ctx.strokeStyle = e.zone === 3 ? O : e.zone === 2 ? G : B; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x + dxF, e.y + dyF, 12 + dtE * 50, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
          pilule((e.zone === 3 ? "+100 · Plein centre !" : e.zone === 2 ? "+" + e.pts + " · Dans le septum" : e.zone ? "+" + e.pts + " · Piqué sur la capsule" : e.pare || "À côté…") + (e.zone >= 2 && s.suite >= 2 ? " · combo ×" + s.suite : ""), 180, 368, e.zone === 3 ? Y : C);                // sous la course du flacon, pour ne rien masquer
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
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
