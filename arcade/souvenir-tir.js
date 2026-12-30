/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   La hotte de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.tir(TERRAIN) rend un jeu neuf { tir(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  const REGL = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, cadence: 0.4, vitesse: 280, chute: 85, acc: 3, pas: 0.9, portee: 2, sy: 364, sl: 40, sv: 2.4, courbe: 200, couche: 4, hate: 0.08 };
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_tir = 1;
  root.PharmacoSouvenirCopies.tir = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  const TOTAL = TERRAIN.total;
  function creerTir() {
    return { t: 0, x: 180, cible: 180, tirs: [], germes: [], file: TERRAIN.pluie(REGL), suivant: 0, recharge: 0, touches: 0, rates: 0, serie: 0, record: 0, gouttes: 0, points: 0, eclats: [], fini: false };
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
    while (s.suivant < s.file.length && s.file[s.suivant].t <= s.t) { const g = s.file[s.suivant++]; s.germes.push({ x0: g.x, x: g.x, y: -20, r: g.r, amp: g.amp, ph: g.ph, k: g.k, v: (REGL.chute + s.t * REGL.acc) * (g.lent || 1), sorte: g.sorte, pv: g.pv || 1, pv0: g.pv || 1, prime: g.prime || 0, onde: g.onde || 34, choc: -9 }); }
    for (const t of s.tirs) t.y -= 520 * dt;
    s.tirs = s.tirs.filter(t => t.y > -10);
    for (const g of s.germes) {
      g.y += g.v * dt; TERRAIN.bouger(s, g, dt);
      g.x = Math.max(g.r + 20, Math.min(W - g.r - 20, g.x0 + Math.sin(g.ph + g.y / g.onde) * g.amp));
      for (const t of s.tirs) if (!t.mort && Math.hypot(t.x - g.x, t.y - g.y) < g.r + REGL.portee) { t.mort = true; if (--g.pv > 0) { g.choc = s.t; break; } g.mort = true; TERRAIN.eclater(s, g); s.touches++; s.serie++; if (s.serie > s.record) s.record = s.serie; const pts = pointsTir(g.y, s.serie) + g.prime; s.points += pts; s.eclats.push({ x: g.x, y: g.y, t: 0, k: g.k, pts }); break; }
      if (!g.mort && g.y > 446) { g.mort = true; s.rates++; s.serie = 0; s.eclats.push({ x: g.x, y: 452, t: 0, k: -1 }); }
    }
    s.tirs = s.tirs.filter(t => !t.mort);
    s.germes = s.germes.filter(g => !g.mort);
    for (const e of s.eclats) e.t += dt;
    s.eclats = s.eclats.filter(e => e.t < 0.45);
    if (s.t >= duree || (s.suivant >= s.file.length && !s.germes.length)) s.fini = true;
  }
  const noteTir = s => Math.min(10, Math.floor(s.points / TIR_PALIER));
  function tir(el, opt) {
    const duree = opt.duree || 45, { cv, ctx, xDe, liberer } = monter(el, H);
    cv.setAttribute("aria-label", "La hotte en folie. Glissez le doigt ou utilisez les flèches pour déplacer la seringue : elle tire toute seule.");
    const s = creerTir(); if (opt.espion) opt.espion(s); const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      ctx.restore(); TERRAIN.germe(ctx, g, s.t);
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
      TERRAIN.dessus(ctx, s, calme);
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
  Object.assign(api, { tir }); Object.assign(api._coeur, { REGL, creerTir, pasTir, noteTir, pointsTir });
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
