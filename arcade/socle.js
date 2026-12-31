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
  // Pendant une partie, la page ne bouge pas, quels que soient le nombre de doigts et l'endroit touché : ni défilement, ni zoom à deux doigts,
  // ni rebond (demande du pharmacien, 29 décembre). Un doigt seul sur un bouton garde son clic. Les évènements de pointeur des jeux continuent d'arriver.
  const PAGE_G = ["touchstart", "touchmove", "gesturestart", "gesturechange"], FIGE = ["touchAction", "overscrollBehavior"];
  const figer = () => {
    const D = document, st = D.documentElement.style, avant = FIGE.map(k => st[k]), opt = { capture: true, passive: false }; let poses = 0, fini = false;
    const non = e => {
      if (e.touches) poses = e.touches.length;
      // Partie finie : l'écran de résultats répond tout de suite ; seul un geste à plusieurs doigts commencé en jeu reste retenu.
      if (fini && (e.type === "touchstart" || poses < 2)) { if (poses < 2) oter(); return; }
      if (e.cancelable && !(poses < 2 && e.touches && e.target.closest && e.target.closest("button,a,input,select,textarea,label"))) e.preventDefault();
    };
    const leve = e => { poses = e.touches.length; if (fini && !poses) oter(); };
    const oter = () => { PAGE_G.forEach(t => D.removeEventListener(t, non, opt)); ["touchend", "touchcancel"].forEach(t => D.removeEventListener(t, leve, true)); };
    PAGE_G.forEach(t => D.addEventListener(t, non, opt)); ["touchend", "touchcancel"].forEach(t => D.addEventListener(t, leve, true)); FIGE.forEach(k => { st[k] = "none"; });
    // En fin de partie, les doigts encore posés sont tenus jusqu'à ce qu'ils se lèvent.
    return () => { fini = true; FIGE.forEach((k, i) => { st[k] = avant[i]; }); if (!poses) oter(); };
  };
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
    const rouvrir = figer();
    let rendu = false;
    return () => { if (rendu) return; rendu = true; rouvrir(); TACT_G.forEach(t => el.removeEventListener(t, tact, OPT_G)); GARDES.forEach(t => el.removeEventListener(t, non, true)); STYLES_GARDE.forEach((k, i) => { el.style[k] = avant[i]; }); };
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
    // Les actions, pour les boutons du pavé (« garde » est plus haut)
    sauter: g => { pt(g, 12, 4.4, 2.5); li(g, 4.6, 4.4, 8.4, 8.8, 15.6, 8.8, 19.4, 4.4); li(g, 12, 8.8, 12, 13); li(g, 8.6, 18.2, 7.2, 14.6, 12, 13, 16.8, 14.6, 15.4, 18.2); li(g, 5, 22, 19, 22); },
    reception: g => { pt(g, 12, 4.6, 2.5); li(g, 2.6, 11.2, 8, 9, 16, 9, 21.4, 11.2); li(g, 12, 9, 12, 13.2); li(g, 6.8, 21.6, 6.2, 15.6, 12, 13.2, 17.8, 15.6, 17.2, 21.6); li(g, 2.4, 21.6, 21.6, 21.6); },
    frapper: g => { li(g, 1.4, 9.4, 5.8, 9.4); g.quadraticCurveTo(7.4, 6.2, 10.6, 6.2); g.lineTo(15, 6.2); for (const y of [8, 11.6, 15.2]) g.arc(15, y, 1.8, -Math.PI / 2, Math.PI / 2); g.lineTo(10, 17); g.lineTo(5.8, 15.4); g.lineTo(1.4, 15.4); li(g, 11.6, 9.8, 15, 9.8); li(g, 11.6, 13.4, 15, 13.4); li(g, 19.8, 11.6, 22.6, 11.6); li(g, 19, 5.6, 21.2, 3.4); li(g, 19, 17.6, 21.2, 19.8); }, // le poing, de profil, et le choc
    saisir: g => { li(g, 8, 2, 8, 5.6); g.quadraticCurveTo(4.6, 7, 4.6, 10.6); g.lineTo(4.6, 17.6); for (const x of [6.45, 10.15, 13.85, 17.55]) g.arc(x, 17.6, 1.85, Math.PI, 0, true); g.lineTo(19.4, 10.6); g.quadraticCurveTo(19.4, 7, 16, 5.6); g.lineTo(16, 2); for (const x of [8.3, 12, 15.7]) li(g, x, 12.6, x, 17.6); li(g, .8, 15, 2, 15); li(g, 22, 15, 23.2, 15); }, // la main se referme sur une barre
    esquiver: g => { li(g, 4.4, 2.6, 4.4, 18.6); li(g, 1.2, 15.2, 4.4, 18.8, 7.6, 15.2); pt(g, 19.4, 5, 2.5); li(g, 17.6, 8.4, 13.8, 15); li(g, 10.4, 21.8, 13.8, 15, 17, 21.8); li(g, 10.4, 8.8, 16.6, 10.2, 21.8, 13.2); },
    vriller: g => { pt(g, 12, 4, 2.5); li(g, 12, 7.6, 12, 13); li(g, 12, 19.6, 12, 22.2); g.moveTo(17.4, 9.8); g.bezierCurveTo(23.4, 11.4, 21.4, 16.4, 12, 16.4); g.bezierCurveTo(2.6, 16.4, .6, 11.4, 6.6, 9.8); li(g, 3.4, 7.2, 7, 9.7, 4.6, 13.4); },
    grouper: g => { pt(g, 14.6, 5, 2.5); g.moveTo(10.4, 6.4); g.bezierCurveTo(1.6, 8.4, 2.4, 20.6, 10.6, 20.6); g.bezierCurveTo(14.4, 20.6, 14.4, 11.4, 18, 11.4); g.bezierCurveTo(21.8, 11.4, 19.6, 17, 17, 20.6); li(g, 9.2, 10.6, 11.4, 14.4); },
    ouvrir: g => { pt(g, 12, 4, 2.5); li(g, 4.6, 4.6, 12, 9, 19.4, 4.6); li(g, 12, 9, 12, 14.2); li(g, 6.6, 21.8, 12, 14.2, 17.4, 21.8); li(g, 4.8, 10.6, 1.8, 13.6, 4.8, 16.6); li(g, 19.2, 10.6, 22.2, 13.6, 19.2, 16.6); },
    passer: g => { pt(g, 4.8, 13.4, 3); g.moveTo(5.2, 6.8); g.quadraticCurveTo(8.8, 2.4, 12.8, 6.6); li(g, 12.8, 2.4, 13, 6.8, 8.8, 6.9); pt(g, 18, 9, 2.7); g.moveTo(12.8, 21.4); g.bezierCurveTo(12.8, 13.4, 23.2, 13.4, 23.2, 21.4); },
    tirer: g => { li(g, 2.4, 14.6, 2.4, 2.8, 21.6, 2.8, 21.6, 14.6); li(g, 7, 2.8, 7, 5.4); li(g, 17, 2.8, 17, 5.4); pt(g, 12, 19.2, 2.9); li(g, 12, 13.6, 12, 7); li(g, 8.6, 10, 12, 6.6, 15.4, 10); },
    feinter: g => { li(g, 12.4, 22, 6.6, 14, 20, 8.2); li(g, 15.6, 5.8, 20.4, 8, 18.6, 12.8); li(g, 5.4, 10.6, 5, 8.8); li(g, 4.4, 5.6, 4, 3.8); },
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
  /* --- Le pavé commun : une croix sous le pouce gauche, un à quatre boutons ronds sous le droit (demande du pharmacien, 27 décembre ; quatre, en losange comme sur une manette, pour le duel), au dessin de la borne des pastilles.
     Emploi : outils/arcade/CONTRAT.md, « Le pavé ». Banc et planche : outils/arcade/pave-essai.js. Les gestes s'empilent dans les évènements et ne se lisent que dans l'image, par pas(dt).
     La manette, sans dessin ni écran, pour qu'un banc y pose un pouce simulé : elle naît sous le doigt et se laisse entraîner ; cran de 0 à n - 1 dans le sens des aiguilles, 0 en haut, -1 au repos. */
  const MAN = { mort: 9, traine: 24, fleche: 34, prise: 0, biais: .45, bord: 1.4, envers: .6, roule: 17, bord8: .16 };         // zone morte, laisse et recul du centre quand on se pose sur une flèche, en pixels de jeu ; délai d'une flèche touchée en ms, écart exigé pour changer d'axe (à 4) ou de secteur (à 8, en radians)
  const vecteur = (d, n) => { if (d < 0) return [0, 0]; const a = d * TR / n, r = v => Math.round(v * 1e6) / 1e6 || 0; return [r(Math.sin(a)), r(-Math.cos(a))]; };
  const manette = (x, y, t, bras, mort, n) => ({ ox: x, oy: y, x0: x, y0: y, t, d: -1, n: n || 4, bras: bras === undefined ? -1 : bras, mort: mort || MAN.mort });
  const secteur = (dx, dy) => ((Math.round(Math.atan2(dx, -dy) / TR * 8) % 8) + 8) % 8;
  function guider(m, x, y) {                                                     // le doigt a bougé : rend la direction tenue
    if (m.bras >= 0) { if (Math.hypot(x - m.x0, y - m.y0) < 7) return m.d; m.bras = -1; const v = vecteur(m.d, m.n); m.tr = MAN.fleche; m.d0 = m.d; m.ox = m.x0 - v[0] * MAN.fleche; m.oy = m.y0 - v[1] * MAN.fleche; }     // posé sur une flèche dessinée puis glissé : c'est le glissement qui compte
    // Un petit glissé franc, de côté, depuis la flèche touchée : le pouce roule, il tourne aussitôt.
    if (m.n === 4 && m.d >= 0 && m.d === m.d0) { const lo = m.d % 2 ? x - m.x0 : y - m.y0, tr = m.d % 2 ? y - m.y0 : x - m.x0; if (Math.abs(tr) >= MAN.roule && Math.abs(lo) < Math.abs(tr) * .5) { m.d = m.d % 2 ? tr > 0 ? 2 : 0 : tr > 0 ? 1 : 3; const v = vecteur(m.d, 4); m.ox = x - v[0] * MAN.traine; m.oy = y - v[1] * MAN.traine; m.tr = 0; } }
    let dx = x - m.ox, dy = y - m.oy; const l = Math.hypot(dx, dy); const tr = m.tr || MAN.traine; if (l > tr) { m.ox = x - dx / l * tr; m.oy = y - dy / l * tr; dx = x - m.ox; dy = y - m.oy; } m.qx = dx; m.qy = dy;
    if (m.n === 8) { if (Math.hypot(dx, dy) < m.mort) return m.d; if (m.d >= 0) { const e = Math.atan2(dx, -dy) - m.d * TR / 8; if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < TR / 16 + MAN.bord8) return m.d; } return m.d = secteur(dx, dy); }
    const ax = Math.abs(dx), ay = Math.abs(dy); if (Math.max(ax, ay) < m.mort) return m.d; const envers = m.d === 1 ? dx < 0 : m.d === 3 ? dx > 0 : m.d === 0 ? dy > 0 : dy < 0, b = envers ? MAN.envers : MAN.bord, f = m.d < 0 ? [1, 1] : m.d % 2 ? [b, 1] : [1, b]; return m.d = ax * f[0] > ay * f[1] ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  }
  // Où naît la manette : (dx, dy), écart au centre de la croix dessinée. Posé sur une flèche, le doigt vaut aussitôt sa direction ; glissé ensuite vers une autre, il la donne sans se lever.
  const naitre = (x, y, t, dx, dy, o) => { o = o || {}; const ec = o.ech || 1, ax = Math.abs(dx), ay = Math.abs(dy), l = Math.max(ax, ay), sur = !o.aire && l > 22 * ec && l < 80 * ec && (o.n === 8 || Math.min(ax, ay) < 30 * ec), m = manette(x, y, t, !sur ? -1 : o.n === 8 ? secteur(dx, dy) : ax > ay ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0, o.aire ? 14 : 0, o.n); m.vx = dx; m.vy = dy; return m; };
  // Le pouce penche vers une seconde flèche (à quatre directions) : le jeu peut la préférer quand la première bute sur un mur. -1 s'il vise franchement.
  const biais = m => { if (!m || m.n === 8 || m.d < 0) return -1; const dx = m.bras >= 0 ? m.vx || 0 : m.qx || 0, dy = m.bras >= 0 ? m.vy || 0 : m.qy || 0, ax = Math.abs(dx), ay = Math.abs(dy); return m.d % 2 ? ay > ax * MAN.biais ? dy > 0 ? 2 : 0 : -1 : ax > ay * MAN.biais ? dx > 0 ? 1 : 3 : -1; };
  const tenir = (m, t) => { if (m.bras >= 0 && m.d < 0 && t - m.t >= MAN.prise) m.d = m.bras; return m.d; };   // flèche touchée et tenue sans glisser : elle vaut direction

  const degr = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const rond = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, 6.3); g.fill(); };
  // La croix, 168 de large à l'échelle 1 ; huit : les diagonales ont leur repère, et une diagonale tenue allume ses deux bras.
  function croixPave(ctx, x, y, cran, huit, ech) {
    const A = 50, B = 27; ctx.save(); ctx.translate(x, y); if (ech && ech !== 1) ctx.scale(ech, ech); rond(ctx, "rgba(0,0,0,.3)", 0, 5, 85); rond(ctx, "#3D2A92", 0, 0, 84); ctx.strokeStyle = "rgba(185,166,240,.5)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 82, 0, 6.3); ctx.stroke();
    if (huit) for (let d = 0; d < 4; d++) { const on = cran === d * 2 + 1; ctx.save(); ctx.rotate((d + .5) * Math.PI / 2); ctx.fillStyle = on ? "#FFE98A" : "rgba(185,166,240,.75)"; ctx.beginPath(); ctx.moveTo(0, on ? -76 : -72); ctx.lineTo(on ? 11 : 8, -56); ctx.lineTo(on ? -11 : -8, -56); ctx.fill(); ctx.restore(); }
    const branche = (e, c) => { ctx.beginPath(); ctx.roundRect(-B, -A - 26 + e, 2 * B, 2 * A + 52, 13); ctx.roundRect(-A - 26, -B + e, 2 * A + 52, 2 * B, 13); ctx.fillStyle = c; ctx.fill("nonzero"); }; branche(6, "#1A0B4E"); branche(0, "#8B77DA"); ctx.save(); ctx.clip(); ctx.fillStyle = degr(ctx, -70, -76, 60, 76, ["#C9BBF6", "#9A86E4", "#6B55BE"]); ctx.fillRect(-90, -90, 180, 180);
    for (const d of cran < 0 ? [] : !huit ? [cran] : cran % 2 ? [(cran - 1) / 2, (cran + 1) / 2 % 4] : [cran / 2]) { ctx.save(); ctx.rotate(d * Math.PI / 2); ctx.fillStyle = degr(ctx, 0, -78, 0, -20, ["#FFE98A", "rgba(236,213,103,.25)"]); ctx.fillRect(-B, -80, 2 * B, 58); ctx.restore(); } ctx.restore();
    for (let d = 0; d < 4; d++) { ctx.save(); ctx.rotate(d * Math.PI / 2); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(12, -46); ctx.lineTo(-12, -46); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(12, -48); ctx.lineTo(-12, -48); ctx.fill(); ctx.restore(); } rond(ctx, degr(ctx, -10, -12, 10, 14, ["#6B55BE", "#B9A6F0"]), 0, 0, 15); ctx.restore();
  }
  // Un bouton. b : { mot, picto, couleur, etat, jauge, zone, peindre }. Couleurs : tranche, bord, bas de la face. L'état se lit à la forme autant qu'à la teinte.
  const TEINTES = { violet: ["#5E2F9A", "#D9CCFA", "#D3C6F7"], jaune: ["#8F6A08", "#ECD567", "#F6DF7C"], orange: ["#8A3414", "#F0803C", "#FFD2B4"], bleu: ["#1F5F96", "#7DBFEF", "#AEDBF8"], eteint: ["#3B2C70", "#7468A6", "#9A90C4"] };
  function boutonPave(ctx, x, y, r, b, bas, o) {
    o = o || {}; const et = b.etat || "pret", nul = et === "eteint", v = !!b.peindre, c = TEINTES[nul && !v ? "eteint" : b.couleur] || TEINTES.jaune, k = r / 51; ctx.save(); ctx.translate(x, y); if (o.ech && o.ech !== 1) ctx.scale(o.ech, o.ech);
    rond(ctx, "rgba(0,0,0,.34)", 0, 9 * k, r + 6); rond(ctx, "#150845", 0, 5, r + 5);
    if (et === "conseille") { ctx.strokeStyle = C; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, 3, r + 6.4, 0, 6.3); ctx.stroke(); }     // un anneau crème et une pointe : fixe, jamais clignotant
    const pointe = et === "conseille" ? () => { ctx.beginPath(); ctx.moveTo(0, 3 - r); ctx.lineTo(8.5, -r - 9); ctx.lineTo(-8.5, -r - 9); ctx.closePath(); ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); ctx.fill(); } : null;
    rond(ctx, c[0], 0, 5, r); ctx.translate(0, bas ? 4 : 0); rond(ctx, nul ? TEINTES.eteint[1] : c[1], 0, 0, r); rond(ctx, degr(ctx, 0, -50 * k, 0, 50 * k, [nul && !v ? "#B9B1D8" : bas && !v ? c[2] : "#FFFFFF", c[2]]), 0, -1, r - 5 * Math.max(.7, k));
    if (v) b.peindre(ctx, r, bas); else {
      const f = typeof b.picto === "function", mot = !o.nu && b.mot, py = mot ? -r * .2 : -1, t = Math.round(r * (mot ? .98 : 1.2)), a = ctx.globalAlpha; if (nul) ctx.globalAlpha = a * .5; if (f) { ctx.save(); ctx.translate(0, py); b.picto(ctx, t); ctx.restore(); } else if (b.picto) picto(ctx, b.picto, 0, py, t, N, { vif: true });
      if (mot) { let px = b.picto ? 13 : 14; const L = 2 * r - 2; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; let w = ctx.measureText(mot).width; if (w > L - 10) { px = Math.max(9.5, px * (L - 10) / w); w = Math.min(L - 10, w); } const h = px + 6, my = b.picto ? r * .56 : 0; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-w / 2 - 7, my - h / 2, w + 14, h, h / 2); ctx.fill(); ctx.globalAlpha = a; texte(ctx, mot, 0, my + .8, px, nul ? "#B9A6F0" : C); } ctx.globalAlpha = a;
    }
    if (b.jauge !== undefined && b.jauge !== null) { const R0 = r + 2, u = Math.max(0, Math.min(1, b.jauge)), arc = (p, q, w, s) => { ctx.strokeStyle = s; ctx.lineWidth = w; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(0, 0, R0, (p - .25) * TR, (q - .25) * TR); ctx.stroke(); }; arc(0, 1, 7, N); if (b.zone) arc(b.zone[0], b.zone[1], 7, "#3EBE8A"); if (u > 0) arc(0, u, b.zone ? 3.4 : 5, "#FFE34A"); }
    if (pointe) pointe(); if (o.touche) { const [kx, ky] = o.coin || [-.72, -.72], x = r * kx, y = r * ky; rond(ctx, N, x, y, 9.5); rond(ctx, V, x, y, 8); texte(ctx, o.touche, x, y + .7, 11, N); } ctx.restore();
  }
  // Les places, en pixels de jeu, depuis le bas du tableau : [x, hauteur, rayon] ; le premier bouton est au repos du pouce, les autres en éventail autour.
  const PLACES = [[], [[285, 95, 51]], [[296, 66, 44], [217, 116, 34]], [[299, 62, 38], [217, 86, 34], [284, 146, 34]], [[268, 44, 35], [322, 96, 35], [214, 96, 35], [268, 148, 35]]], CROIX = [92, 95];
  const CLES = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, z: 0, w: 0, d: 1, s: 2, q: 3, a: 3 }, CLES_B = { j: 0, k: 1, l: 2, i: 3, " ": 0, Enter: 0 };
  /* pave({ cv, H, directions, boutons, glisse, croix, filtre }) : cv et H, le canevas de monter() et la hauteur du jeu ; directions 4 ou 8 ; boutons, zéro à quatre ; croix: false sans croix ;
     glisse: true, un doigt glissé sur l'aire de jeu dirige aussi ; filtre(geste), geste { k: "croix" | "appui", b }, rend vrai pour avaler un geste (fiche ouverte, partie finie). */
  function pave(o) {
    const cv = o.cv, H = o.H, n = o.directions === 8 ? 8 : 4, ec = Math.min(1, H / 3 / 192), avec = o.croix !== false, media = q => !!(root.matchMedia && root.matchMedia(q).matches), tactile = media("(pointer: coarse)");
    const BT = (o.boutons || []).slice(0, 4).map(b => Object.assign({ couleur: "jaune", etat: "pret" }, b)), M = BT.length, PL = (o.places || PLACES[M]).map(p => [360 - (360 - p[0]) * ec, H - p[1] * ec, p[2] * ec]), X0 = CROIX[0] * ec, Y0 = H - CROIX[1] * ec, HAUT = H - 188 * ec, MIL = (M > 1 ? 178 : 184) * ec, LIM = M > 1 ? 94 : 150;
    const etat = BT.map(() => ({ ids: new Set(), clav: new Set(), depuis: 0, duree: 0, h: -9, file: -1, bas: false })), tenues = [], centre = { x: X0, y: Y0 }; let man = null, evts = [], h = 0, mort = false;
    const P = { x: 0, y: 0, cran: -1, get second() { return tenues.length ? tenues.length > 1 && n === 4 ? tenues[tenues.length - 2] : -1 : biais(man); }, boutons: BT, places: PL, centre, haut: H - 192 * ec, directions: n };
    const maj = coup => { const q = tenues; let d = -1; if (q.length) { if (n === 4) d = q[q.length - 1]; else { const u = i => q.lastIndexOf(i), dx = u(1) === u(3) ? 0 : u(1) > u(3) ? 1 : -1, dy = u(2) === u(0) ? 0 : u(2) > u(0) ? 1 : -1; d = dx || dy ? secteur(dx, dy) : -1; } } else if (man) d = man.d;
      const c = P.cran; if (d === c && coup === undefined) return; P.cran = d; const v = vecteur(d, n); P.x = v[0]; P.y = v[1]; const e = { k: "cran", d, x: v[0], y: v[1], coup: coup === undefined ? c < 0 && d >= 0 ? d : -1 : coup }; evts.push(e); };
    const presser = (i, id, clavier) => { const E = etat[i]; if (o.filtre && o.filtre({ k: "appui", b: i })) return false; const neuf = !E.bas; (clavier ? E.clav : E.ids).add(id); if (!neuf) return true; E.bas = true; E.depuis = performance.now(); E.duree = 0; E.h = h; if (BT[i].etat === "eteint" && !BT[i].peindre) { evts.push({ k: "refus", b: i }); return true; } E.file = 0; evts.push({ k: "appui", b: i, t: E.depuis }); return true; };
    const quitter = (i, id, clavier, annule) => { const E = etat[i], S = clavier ? E.clav : E.ids; if (!S.delete(id) || E.ids.size || E.clav.size || !E.bas) return; E.bas = false; E.duree = 0; evts.push({ k: "relache", b: i, duree: (performance.now() - E.depuis) / 1000, annule: !!annule }); };
    const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
    const vise = (q, marge) => { let i0 = -1, d0 = marge; PL.forEach((p, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) - p[2]; if (d < d0) { d0 = d; i0 = i; } }); return i0; };
    const poser = (e, q, aire) => { man = naitre(q[0], q[1], performance.now() - (e.pointerType === "mouse" ? 99 : 0), q[0] - X0, q[1] - Y0, { ech: ec, n, aire }); man.id = e.pointerId; man.aire = aire; tenir(man, performance.now()); maj(); };
    const appui = e => {
      const q = point(e), aire = q[1] < HAUT; let i = aire ? -1 : vise(q, 8), croix = i < 0 && avec && (aire ? !!o.glisse : q[0] < MIL); if (!aire && i < 0 && !croix) i = vise(q, M > 1 ? 40 : 999); if (i < 0 && !croix) return;
      e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (i >= 0) return void presser(i, e.pointerId); if (o.filtre && o.filtre({ k: "croix" })) return; poser(e, q, aire);
    };
    const bouge = e => { if (man && e.pointerId === man.id) { const q = point(e); guider(man, q[0], q[1]); return maj(); } if (M < 2) return; const i = etat.findIndex(E => E.ids.has(e.pointerId)); if (i < 0) return; const j = vise(point(e), 0); if (j >= 0 && j !== i) { quitter(i, e.pointerId); presser(j, e.pointerId); } };      // d'un bouton à l'autre sans lever le pouce ; hors des boutons, le dernier reste tenu
    const leve = e => { if (man && e.pointerId === man.id) { const b = man.bras >= 0 && man.d < 0 ? man.bras : -1; man = null; maj(b >= 0 ? b : undefined); } etat.forEach((E, i) => quitter(i, e.pointerId, false, e.type === "pointercancel")); };
    const nomT = e => e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const enfonce = e => { const k = nomT(e), d = avec ? CLES[k] : undefined, i = CLES_B[k]; if (d === undefined && (i === undefined || i >= M) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); if (e.repeat) return;
      if (d === undefined) return void presser(i, k, true); if (o.filtre && o.filtre({ k: "croix" })) return; if (!tenues.includes(d)) { tenues.push(d); maj(n === 4 ? d : undefined); } };
    const remonte = e => { const k = nomT(e), t = tenues.indexOf(CLES[k]), i = CLES_B[k]; if (t >= 0) { tenues.splice(t, 1); maj(); } if (i !== undefined && i < M) quitter(i, k, true); };
    const lacher = () => { tenues.length = 0; man = null; maj(); etat.forEach((E, i) => { for (const id of [...E.ids]) quitter(i, id, false, true); for (const id of [...E.clav]) quitter(i, id, true, true); E.file = -1; }); }, cache = () => { if (root.document.hidden) lacher(); }, non = e => e.preventDefault();
    const EV = [[cv, "pointerdown", appui], [cv, "pointermove", bouge], [cv, "pointerup", leve], [cv, "pointercancel", leve], [cv, "contextmenu", non], [root, "keydown", enfonce], [root, "keyup", remonte], [root, "blur", lacher], [root.document, "visibilitychange", cache]]; for (const [q, k, f] of EV) q.addEventListener(k, f); cv.style.touchAction = "none";
    // Une fois par image, avant le pas du jeu : rend les évènements arrivés depuis l'image d'avant, dans l'ordre.
    P.pas = dt => { if (man && man.bras >= 0) { tenir(man, performance.now()); maj(); } h += dt; for (const E of etat) { if (E.bas) E.duree = (performance.now() - E.depuis) / 1000; if (E.file >= 0) { E.file += E.vu ? dt : 0; E.vu = true; if (E.file > .12) E.file = -1; } if (E.file < 0) E.vu = false; } const L = evts; evts = []; return L; };
    P.prendre = i => { const E = etat[i || 0]; if (!E || E.file < 0) return false; E.file = -1; E.vu = false; return true; };       // un appui des 120 dernières millisecondes, une seule fois
    P.tenu = i => { const E = etat[i || 0]; return E && E.bas ? Math.max(.001, E.duree) : 0; };                                  // durée de l'appui en cours, en secondes ; 0 si levé
    P.regler = (i, c) => Object.assign(BT[i], c); P.lacher = lacher; P.vide = () => { for (const E of etat) E.file = -1; evts = []; };
    P.dessiner = (ctx, dt, q) => {
      if (avec) { const pose = man && !man.aire && man.bras < 0, x = pose ? Math.max(64, Math.min(LIM, man.ox)) : X0, y = pose ? Math.max(Y0 - 25, Math.min(Y0 + 21, man.oy)) : Y0, u = Math.min(1, (dt || 0) * (pose ? 22 : 9)); centre.x += (x - centre.x) * u; centre.y += (y - centre.y) * u; croixPave(ctx, centre.x, centre.y, q && q.cran !== undefined ? q.cran : P.cran, n === 8, ec); }      // elle va sous le pouce sans saut, puis revient
      const conseil = b => b.etat === "conseille" ? 1 : 0; BT.map((b, i) => i).sort((i, j) => conseil(BT[i]) - conseil(BT[j])).forEach(i => { const b = BT[i], E = etat[i], p = PL[i], t = b.tenue ? Object.assign({}, b, { jauge: Math.min(1, P.tenu(i) / b.tenue) }) : b; boutonPave(ctx, p[0], p[1], p[2], t, h - E.h < .14 || E.bas && !b.rebond, { touche: tactile || b.peindre ? "" : "JKLI"[i], coin: M === 4 ? [[-.86, .5], [.6, -.86], [-.6, -.86], [-.86, -.5]][i] : null }); });
    };
    P.liberer = () => { if (mort) return; mort = true; for (const [q, k, f] of EV) q.removeEventListener(k, f); };
    return P;
  }
  /* Pour les cartes de règles : le pavé joue tout seul. pave.demo(ctx, s, { x, y, l, directions, boutons, T, suite: [{ t, d, cran }, { t, d, b }], doigt }) : coin haut gauche et largeur en pixels de la carte ;
     à t secondes, pendant d secondes, la croix va au cran ou le bouton b s'enfonce (jauge: true, sa jauge se remplit). Sans mot : la carte porte déjà son titre. Rend ce qui est tenu, { cran, b, u }, pour animer la scène. */
  pave.demo = (ctx, s, q) => {
    const L = q.l || 150, e = L / 360, HD = 192, B = q.boutons || [], n = q.directions === 8 ? 8 : 4, T = q.T || 3, u = s % T, R = { cran: -1, b: -1, u: 0 }; let dc = null, db = null; for (const a of q.suite || []) if (u >= a.t && u < a.t + a.d) { if (a.cran !== undefined) { R.cran = a.cran; dc = a; } else { R.b = a.b; R.u = (u - a.t) / a.d; db = a; } }
    ctx.save(); ctx.translate(q.x || 0, q.y || 0); ctx.scale(e, e); ctx.fillStyle = "rgba(28,10,86,.9)"; ctx.beginPath(); ctx.roundRect(0, 0, 360, HD, 40); ctx.fill(); const XB = q.places || PLACES[Math.min(4, B.length)]; if (q.croix !== false) croixPave(ctx, 92, HD - 95, R.cran, n === 8, 1);
    const doigt = (x, y) => { if (q.doigt === false) return; rond(ctx, "rgba(255,251,242,.92)", x, y, 21); ctx.strokeStyle = "#5B45B0"; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y, 21, 0, 6.3); ctx.stroke(); };
    B.slice(0, 4).forEach((b, i) => { const p = XB[i], on = R.b === i, c = Object.assign({}, b); if (on && db.jauge) c.jauge = R.u; boutonPave(ctx, p[0], HD - p[1], p[2], c, on, { nu: true }); });
    if (dc) { const v = vecteur(R.cran, n); doigt(92 + v[0] * 52, HD - 95 + v[1] * 52); } if (db) { const p = XB[R.b]; doigt(p[0] + p[2] * .45, HD - p[1] + p[2] * .6); } ctx.restore(); return R;
  };
  Object.assign(pave, { MAN, manette, naitre, biais, guider, tenir, vecteur, croix: croixPave, bouton: boutonPave });
  // Même épreuve pour tous : une graine fixe par jeu et par niveau. k : numéro du tirage, choisi pour ne pas s'écarter de la médiane (outils/arcade/equite.js).
  function graineNiveau(cle, n, k) { let h = 2166136261; for (const c of cle + "|" + n + "|" + (k || 0)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return 1 + ((h ^ h >>> 13) >>> 0) % 1000000000; }
  root.PharmacoSocle = { N, C, Y, O, P, V, G, R, B, W, vib, monter, trait, texte, boucle, garder, picto, gestes, PICTOS, pave, graineNiveau };
  root.PharmacoArcadeNiveaux = root.PharmacoArcadeNiveaux || {};
})(typeof window !== "undefined" ? window : globalThis);
