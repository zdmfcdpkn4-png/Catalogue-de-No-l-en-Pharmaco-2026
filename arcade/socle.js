/* Socle des jeux de la salle d'arcade : les aides communes, recopiées de jeux.js, que le concours continue d'utiliser tel quel.
   Chaque jeu d'arcade vit dans arcade/jeux/<nom>.js et s'inscrit dans PharmacoArcadeNiveaux. Contrat : outils/arcade/CONTRAT.md. */
(root => {
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", P = "#E5B4D9", V = "#B9A6F0", G = "#3E9B76", R = "#D8402B", B = "#8FC7E8", W = 360;
  const vib = n => { try { if (root.PharmacoVibre) root.PharmacoVibre(n); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.vib(n); } catch (e) {} };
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
  function boucle(etape) {
    let avant = performance.now(), vivant = true;
    const tour = t => { if (!vivant) return; const dt = Math.min(0.05, (t - avant) / 1000); avant = t; etape(dt); if (vivant) requestAnimationFrame(tour); };
    requestAnimationFrame(tour);
    return () => { vivant = false; };
  }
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
  /* --- Les pictogrammes communs (demande du pharmacien, 26 décembre) : un même sens a le même signe dans toute la salle, et un signe ne veut dire qu'une chose.
     Dessins au trait sur une grille de 24, préparés une fois par taille et par couleur, puis collés. Planche : outils/arcade/pictos-planche.js.
     picto(ctx, nom, x, y, taille, couleur, { vif, miroir, fond }) : x, y au centre ; taille de 12 à 16 ; opacité douce, nette si vif (jauge critique) ; fond : pastille violette, pour un signe posé sur le décor.
     pt : cercle ; li : ligne brisée ; ar : arc, angles en tours. */
  const TR = Math.PI * 2, pt = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TR); }, li = (g, ...q) => { for (let i = 0; i < q.length; i += 2) g[i ? "lineTo" : "moveTo"](q[i], q[i + 1]); }, ar = (g, x, y, r, a, b, inv) => { g.moveTo(x + r * Math.cos(a * TR), y + r * Math.sin(a * TR)); g.arc(x, y, r, a * TR, b * TR, !!inv); };
  // Le doigt des gestes : un index levé, pointe en (12, y) ; le signe du mouvement se lit autour de lui.
  const main = (g, x, y) => { g.moveTo(x - 2.2, y + 9.5); g.lineTo(x - 2.2, y + 2.2); g.arc(x, y + 2.2, 2.2, Math.PI, 0); g.lineTo(x + 2.2, y + 6.6); g.lineTo(x + 5, y + 7.4); g.quadraticCurveTo(x + 7, y + 8, x + 6.6, y + 10.2); g.lineTo(x + 5.6, y + 14); g.lineTo(x - 2.4, y + 14); g.lineTo(x - 5.6, y + 9.6); g.quadraticCurveTo(x - 4.6, y + 7.4, x - 2.2, y + 9.5); };
  const PICTOS = {
    // Ce que la jauge mesure
    souffle: g => { li(g, 12, 2.5, 12, 10); g.moveTo(12, 10); g.lineTo(9.6, 12); g.moveTo(12, 10); g.lineTo(14.4, 12); for (const s of [-1, 1]) { const x = d => 12 + s * d; g.moveTo(x(2.6), 7.4); g.bezierCurveTo(x(5.4), 4.2, x(9.6), 10.5, x(9.8), 17.6); g.bezierCurveTo(x(9.8), 21.6, x(6.6), 20.8, x(4.2), 19.4); g.bezierCurveTo(x(2.4), 18.4, x(2.6), 16.6, x(2.6), 14.6); } },
    force: g => { li(g, 7.5, 12, 16.5, 12); li(g, 7, 5.5, 7, 18.5); li(g, 17, 5.5, 17, 18.5); li(g, 3, 8.5, 3, 15.5); li(g, 21, 8.5, 21, 15.5); },
    vitesse: g => { for (const x of [3, 9.5, 16]) li(g, x, 5.5, x + 5.5, 12, x, 18.5); },
    equilibre: g => { li(g, 12, 3, 12, 20.5); li(g, 7.5, 20.5, 16.5, 20.5); li(g, 4.5, 6, 19.5, 6); for (const x of [5.2, 18.8]) { li(g, x, 6, x - 3.2, 13.5); li(g, x, 6, x + 3.2, 13.5); ar(g, x, 13.5, 3.2, 0, .5); } },
    precision: g => { pt(g, 12, 12, 6.5); li(g, 12, 2, 12, 7.5); li(g, 12, 16.5, 12, 22); li(g, 2, 12, 7.5, 12); li(g, 16.5, 12, 22, 12); },
    hauteur: g => { li(g, 5, 2.8, 19, 2.8); li(g, 5, 21.2, 19, 21.2); li(g, 12, 6.5, 12, 17.5); li(g, 8.5, 9.8, 12, 6.3, 15.5, 9.8); li(g, 8.5, 14.2, 12, 17.7, 15.5, 14.2); },
    angle: g => { li(g, 18.5, 3.5, 3.5, 19.5, 21.5, 19.5); ar(g, 3.5, 19.5, 11, -.13, 0); },
    effet: g => { ar(g, 12, 12.5, 8, -.06, .68, false); li(g, 2.6, 6.2, 7.4, 5.8, 8.2, 10.8); },
    // Lifté : la balle, la flèche passe par-dessus. Coupé : la flèche passe par-dessous.
    lifte: g => { pt(g, 11, 15.4, 3.8); ar(g, 11, 15.4, 9.6, .52, .93); li(g, 21.2, 5.9, 19.7, 11.3, 14.6, 9.1); },
    coupe: g => { pt(g, 11, 8.6, 3.8); ar(g, 11, 8.6, 9.6, .48, .07, true); li(g, 21.2, 18.1, 19.7, 12.7, 14.6, 14.9); },
    derapage: g => { for (const x of [0, 8.4]) { g.moveTo(7 + x, 21.6); g.bezierCurveTo(-1.6 + x, 15.4, 14.8 + x, 11, 8.6 + x, 2.4); } }, // deux traces qui chassent
    vague: g => { g.moveTo(2, 20.4); g.bezierCurveTo(6.4, 20, 6, 4.4, 14, 4.4); g.bezierCurveTo(19.6, 4.4, 21.6, 9, 19.6, 12.6); g.bezierCurveTo(18, 9.8, 13, 9.6, 13, 14.2); g.bezierCurveTo(13, 18.6, 17, 20.4, 22, 20.4); },
    vent: g => { g.moveTo(2.5, 9); g.lineTo(12.5, 9); g.arc(12.5, 6, 3, .25 * TR, -.42 * TR, true); g.moveTo(2.5, 13.2); g.lineTo(18, 13.2); g.arc(18, 10, 3.2, .25 * TR, -.4 * TR, true); g.moveTo(5.5, 17.4); g.lineTo(13.5, 17.4); g.arc(13.5, 19.6, 2.2, -.25 * TR, .36 * TR); },
    aspiration: g => { li(g, 12.6, 6.4, 22, 12, 12.6, 17.6, 15, 12, 12.6, 6.4); g.closePath(); li(g, 2.6, 8.8, 8.4, 12, 2.6, 15.2, 4, 12, 2.6, 8.8); g.closePath(); for (const y of [3, 21]) li(g, 3, y, 13.5, y); }, // deux flèches, la petite à l'abri dans le sillage de la grande
    energie: g => { li(g, 13.6, 2.4, 5, 13.6, 11.4, 13.6, 10.2, 21.6, 19, 10.2, 12.6, 10.2, 13.6, 2.4); g.closePath(); },
    pouls: g => { g.moveTo(12, 20.8); g.bezierCurveTo(3.8, 15, 2.4, 11.4, 2.4, 8.6); g.bezierCurveTo(2.4, 3, 9.6, 2.2, 12, 7); g.bezierCurveTo(14.4, 2.2, 21.6, 3, 21.6, 8.6); g.bezierCurveTo(21.6, 11.4, 20.2, 15, 12, 20.8); g.closePath(); li(g, 6.4, 11.2, 9.6, 11.2, 11.4, 8.4, 13, 14, 14.4, 11.2, 17.6, 11.2); },
    garde: g => { g.moveTo(12, 2.6); g.lineTo(20, 5.4); g.lineTo(20, 11.4); g.bezierCurveTo(20, 16.6, 16.4, 19.8, 12, 21.6); g.bezierCurveTo(7.6, 19.8, 4, 16.6, 4, 11.4); g.lineTo(4, 5.4); g.closePath(); },
    serie: g => { g.moveTo(12.6, 2.4); g.bezierCurveTo(13.4, 7.2, 19.2, 9, 19.2, 14.6); g.bezierCurveTo(19.2, 19, 16, 21.6, 12, 21.6); g.bezierCurveTo(8, 21.6, 4.8, 19, 4.8, 14.8); g.bezierCurveTo(4.8, 12, 6.4, 10.2, 7.6, 8.6); g.bezierCurveTo(8, 10.6, 8.8, 11.4, 10, 11.8); g.bezierCurveTo(9.4, 8, 10.4, 4.8, 12.6, 2.4); g.closePath(); },
    temperature: g => { g.moveTo(9, 13.6); g.lineTo(9, 5.4); g.arc(12, 5.4, 3, .5 * TR, 0); g.lineTo(15, 13.6); g.arc(12, 17, 4.5, -.13 * TR, -.37 * TR + TR); g.closePath(); li(g, 12, 9.5, 12, 17); },
    charge: g => { ar(g, 12, 5.6, 2.9, .3, 1.2); li(g, 7, 9, 17, 9, 20.6, 20.8, 3.4, 20.8, 7, 9); g.closePath(); },
    temps: g => { pt(g, 12, 13.6, 7.8); li(g, 12, 13.6, 12, 9); li(g, 9.4, 2.6, 14.6, 2.6); li(g, 12, 2.6, 12, 5.6); },
    rythme: g => { li(g, 8.8, 3, 15.2, 3, 19, 21, 5, 21, 8.8, 3); g.closePath(); li(g, 12, 17, 18.6, 6.4); },
    // Le geste attendu
    toucher: g => { main(g, 12, 8); ar(g, 12, 10, 5.4, .56, .94); ar(g, 12, 10, 8.8, .6, .9); },
    tenir: g => { main(g, 12, 8); pt(g, 12, 9.6, 7.2); },
    lacher: g => { main(g, 12, 10.6); li(g, 12, 7.6, 12, .8); li(g, 8.4, 4.2, 12, .6, 15.6, 4.2); }, // le doigt se lève
    haut: g => { main(g, 9, 9); li(g, 18.6, 15, 18.6, 3.4); li(g, 14.9, 7, 18.6, 3.2, 22.3, 7); },
    bas: g => { main(g, 9, 6); li(g, 18.6, 4, 18.6, 15.8); li(g, 14.9, 12.2, 18.6, 16, 22.3, 12.2); },
    cotes: g => { main(g, 12, 8); li(g, 5.4, 2.2, 2, 5.6, 5.4, 9); li(g, 18.6, 2.2, 22, 5.6, 18.6, 9); li(g, 2.4, 5.6, 7.6, 5.6); li(g, 16.4, 5.6, 21.6, 5.6); },
    alterner: g => { for (const [x, y] of [[6.6, 4], [17.4, 9]]) { g.moveTo(x - 2.8, y + 11); g.lineTo(x - 2.8, y + 2.8); g.arc(x, y + 2.8, 2.8, Math.PI, 0); g.lineTo(x + 2.8, y + 11); } li(g, 14.6, 4.6, 17.4, 1.8, 20.2, 4.6); li(g, 3.8, 18.4, 6.6, 21.2, 9.4, 18.4); },
    rythmer: g => { main(g, 12, 8); for (const x of [3.6, 12, 20.4]) li(g, x, x === 12 ? 1.4 : 3, x, x === 12 ? 4.6 : 6.4); },
    viser: g => { main(g, 9, 9); pt(g, 18, 6, 3); li(g, 18, 1, 18, 2.6); li(g, 18, 9.4, 18, 11); li(g, 13, 6, 14.6, 6); li(g, 21.4, 6, 23, 6); },
    tourner: g => { main(g, 12, 9); ar(g, 12, 10, 8, .5, .93); li(g, 15.6, 5.4, 19.8, 6.2, 20.6, 1.8); },
  };
  let colles = new Map(); if (root.document && root.document.addEventListener) root.document.addEventListener("visibilitychange", () => { colles = new Map(); }); // un navigateur peut vider les images gardées d'un onglet mis de côté
  const clair = c => { const m = /^#(..)(..)(..)/.exec(c); return !m || parseInt(m[1], 16) * .3 + parseInt(m[2], 16) * .59 + parseInt(m[3], 16) * .11 > 110; };
  function picto(ctx, nom, x, y, taille, couleur, o) {
    const T = taille || 14, c = couleur || C, d = PICTOS[nom]; if (!d || !root.document) return;
    const m = ctx.getTransform ? ctx.getTransform() : { a: 2, b: 0 }, k = Math.min(6, Math.max(1, Math.ceil(Math.hypot(m.a, m.b) * 4) / 4)), mi = !!(o && o.miroir), fo = !!(o && o.fond), cle = nom + c + T + "/" + k + mi + fo, B = T * (fo ? 40 : 28) / 24; let i = colles.get(cle);
    if (!i) { if (colles.size > 160) colles.clear(); i = root.document.createElement("canvas"); i.width = i.height = Math.ceil(B * k); const g = i.getContext("2d"), e = i.width / (fo ? 40 : 28), m0 = fo ? 8 : 2; if (fo) { g.fillStyle = N; g.globalAlpha = .84; g.beginPath(); g.arc(i.width / 2, i.width / 2, i.width / 2 - .5, 0, TR); g.fill(); g.globalAlpha = 1; } g.setTransform(mi ? -e : e, 0, 0, e, (mi ? 24 + m0 : m0) * e, m0 * e); g.lineCap = g.lineJoin = "round"; for (const [q, l] of fo ? [[c, 2.4]] : [[clair(c) ? N : C, 4.8], [c, 2.2]]) { g.strokeStyle = q; g.lineWidth = l; g.beginPath(); d(g); g.stroke(); } colles.set(cle, i); }
    const a = ctx.globalAlpha; ctx.globalAlpha = a * (o && o.vif ? 1 : .74); ctx.drawImage(i, x - B / 2, y - B / 2, B, B); ctx.globalAlpha = a;
  }
  // Le signe d'un geste : const gs = gestes(memoire, niveau), puis à chaque image gs(ctx, nom, attendu, x, y, taille, couleur). Il paraît tant que le geste est attendu,
  // six secondes au plus, trois fois au premier niveau, une seule ensuite pour un geste jamais fait dans la partie (1,2 s vues au moins), puis s'efface. Compte rangé à part : la memoire du jeu n'est pas touchée.
  const FAITS = new WeakMap();
  function gestes(memoire, niveau) {
    const cl = memoire && typeof memoire === "object" ? memoire : {}, F = FAITS.get(cl) || {}, V = {}; FAITS.set(cl, F);
    return (ctx, nom, attendu, x, y, taille, couleur) => {
      const t = performance.now(), v = V[nom] || (V[nom] = { a: 0, t, d: 0, on: false }), dt = Math.min(.1, (t - v.t) / 1000), on = !!attendu && !v.las && (v.on || (F[nom] || 0) < (niveau ? 1 : 3)); v.t = t;
      if (on) { v.d += dt; v.x = x; v.y = y; } else if (v.on) { v.c = (v.c || 0) + v.d; if (v.c > (niveau ? 1.2 : .25)) { F[nom] = (F[nom] || 0) + 1; v.c = 0; } v.las = !!attendu; v.d = 0; } if (!attendu) v.las = false; v.on = on; if (v.d > 6) { v.las = true; v.on = false; F[nom] = (F[nom] || 0) + 1; v.d = 0; } v.a = on ? Math.min(1, v.a + dt / .2) : 0; // effacé aussitôt : jamais le signe du geste d'avant
      if (v.a > 0) { const a = ctx.globalAlpha; ctx.globalAlpha = a * v.a; picto(ctx, nom, v.x, v.y, taille || 16, couleur, { vif: true, fond: true }); ctx.globalAlpha = a; }
    };
  }
  // Même épreuve pour tous : une graine fixe par jeu et par niveau. k : numéro du tirage, choisi pour ne pas s'écarter de la médiane (outils/arcade/equite.js).
  function graineNiveau(cle, n, k) { let h = 2166136261; for (const c of cle + "|" + n + "|" + (k || 0)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return 1 + ((h ^ h >>> 13) >>> 0) % 1000000000; }
  root.PharmacoSocle = { N, C, Y, O, P, V, G, R, B, W, vib, monter, trait, texte, boucle, garder, picto, gestes, PICTOS, graineNiveau };
  root.PharmacoArcadeNiveaux = root.PharmacoArcadeNiveaux || {};
})(typeof window !== "undefined" ? window : globalThis);
