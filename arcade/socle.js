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
  root.PharmacoSocle = { N, C, Y, O, P, V, G, R, B, W, vib, monter, trait, texte, boucle, garder };
  root.PharmacoArcadeNiveaux = root.PharmacoArcadeNiveaux || {};
})(typeof window !== "undefined" ? window : globalThis);
