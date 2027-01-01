/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le vélo de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.velo(TERRAIN) rend un jeu neuf { velo(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-terrains.js). */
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
  function goutte(ctx, ang, r0, r1, larg, coul) {
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = coul; ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + (r1 - r0) * 0.5, -larg * 0.15, r1 + larg * 0.1, -larg, r1, 0);
    ctx.bezierCurveTo(r1 + larg * 0.1, larg, r0 + (r1 - r0) * 0.5, larg * 0.15, r0, 0);
    ctx.fill(); ctx.restore();
  }
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_velo = 1;
  root.PharmacoSouvenirCopies.velo = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [velo] : le vélo ----- */
  // L'échappée du préparatoire. Une étape de montagne vue de profil : faux plats, côtes, cols et descentes, toujours les mêmes pour
  // tous les joueurs (le classement compare les mêmes routes). Le joueur pédale tant qu'il appuie et change de vitesse en glissant :
  // tout l'art est de garder la bonne cadence de pédalage quand la pente change, de relâcher dans les vraies descentes (position
  // aérodynamique, on récupère) et de ne pas vider sa réserve avant le dernier mur. Devant lui, les collègues de l'échappée : on prend
  // leur roue (aspiration), puis on les double.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-velo.js) : ils fixent la difficulté.
    // Mécanique, en unités réelles (m, kg, s, W) :
    //  masse : coureur et vélo ; g : pesanteur ; crr : résistance au roulement ; rho : masse volumique de l'air ; cda : surface de traînée
    //  mains en haut du guidon, cdaAero : en position de recherche de vitesse (roue libre au-dessus de vAero) ;
    //  dev : développement de chacune des huit vitesses (mètres par tour de pédalier), depart : la vitesse engagée au départ ;
    //  copt : la bonne cadence (tr/min), où la puissance est la plus forte et vaut pic (W), coureur frais ; en dessous, le couple
    //  décroît en ligne droite du double (à l'arrêt) au simple (loi force-vitesse du muscle) : on avance encore, mais en force ;
    //  au-dessus, les jambes ne suivent plus : la puissance s'effondre et s'annule à cmax (on mouline dans le vide) ;
    //  coupe : temps sans transmission à chaque changement de vitesse (la chaîne saute d'un pignon à l'autre).
    // La réserve (modèle de la puissance critique) : cp : puissance tenable sans fin ; reserve : travail (J) disponible au-dessus ;
    //  elle se vide de ce que l'effort dépasse cp, se refait de recup fois ce qui lui manque pour l'atteindre ; force : surcoût d'un
    //  pédalage en force, sous la bonne cadence (part du pic, au carré de l'écart), vide : celui d'un pédalage dans le vide, au-dessus ; sous la part « seuil » de réserve, la puissance fond jusqu'à la
    //  part « creux » du pic ; rupture, reprise : parts de réserve où la rupture de stock s'annonce puis se lève.
    // Les pièges : calage : temps à l'arrêt, braquet trop gros pour repartir, avant le pied à terre ; pied : sa durée.
    // L'aspiration : aspi : part de traînée effacée dans la roue d'un collègue, sur aspiD mètres ; double : distance d'avance qui vaut dépassement.
    // Les points : un par mètre, plus prime par niveau de rythme ; vert : la bonne plage de cadence ; palier : secondes dans le vert par
    //  niveau, jusqu'à niveaux ; grace : temps hors du vert toléré, fonte : niveaux perdus par seconde ensuite ; passe, passePlus : prime
    //  du premier collègue doublé et supplément pour chacun des suivants ; les sommets ont leur prime dans le tracé de l'étape.
    // Les combos (demande du pharmacien, 9 décembre) : une chaîne de beaux gestes, chacun payé de sa base plus comboPlus par geste déjà
    //  enchaîné (jusqu'à comboMax) ; elle retombe à zéro après comboDelai secondes sans beau geste, ou sur une faute (pied à terre, rupture
    //  de stock, vitesse passée à contretemps). Les beaux gestes : gVitesse, la vitesse au cordeau (un changement fait quand l'aiguille
    //  touchait le bord du vert, à moins de « marge » tr/min, et qui la ramène dedans, jugé « juge » secondes après ; un aller-retour en
    //  moins de « aller » secondes ne compte pas) ; gSommet, le sommet au train (franchi en pédalant dans le vert) ; gAspi, le coup
    //  d'aspiration (collègue doublé après aspiMin secondes dans sa roue) ; gDescente, la descente à l'abri (une vraie descente passée
    //  en position aérodynamique pour la part « abri » du temps au moins).
    //  seuils : points des dix notes ; plafond : borne du score brut.
    // La fiche du départ : chrono en pause, il part au premier appui (pas avant ficheMin, d'office après ficheMax).
    const RVE = { masse: 75, g: 9.81, crr: 0.006, rho: 1.2, cda: 0.38, cdaAero: 0.22, vAero: 5, dev: [2, 2.5, 3.1, 3.85, 4.8, 5.95, 7.4, 9.2], depart: 0,
      copt: 90, cmax: 135, pic: 440, coupe: 0.2, cp: 200, reserve: 5000, recup: 1.2, force: 3, vide: 0.6, seuil: 0.3, creux: 0.45, rupture: 0.02, reprise: 0.2,
      calage: 0.5, pied: 1.2, aspi: 0.4, aspiD: 9, double: 1, vert: [78, 102], palier: 3, niveaux: 8, grace: 0.8, fonte: 1, prime: 0.2,
      passe: 20, passePlus: 4, comboDelai: 10, comboPlus: 3, comboMax: 12, gVitesse: 4, gSommet: 10, gAspi: 8, gDescente: 6, juge: 0.5, marge: 5, aller: 3, aspiMin: 0.8, abri: 0.7, seuils: [100, 300, 550, 800, 1050, 1350, 1700, 2100, 2550, 3000], plafond: 6000, ficheMin: 0.8, ficheMax: 12 };
    const VE_PAS = 1 / 120, VE_LISSE = 4;
    // L'étape (tracé nerveux, demande du pharmacien, 9 décembre) : [longueur (m), pente (%), sommet à la fin du tronçon, sa prime, son genre].
    // Genres : "site" (une ville à livrer : le coureur part de La Roche-sur-Yon, son sac de préparations sur le dos, et y revient), "service"
    // (oncologie, hématologie), sinon un clin d'œil de pharmacotechnie. Les pentes se raccordent sur VE_LISSE mètres de part et d'autre.
    const VE_ETAPE = TERRAIN.etape;
    const VE_TR = (() => { let x = 0; return VE_ETAPE.map(e => { const k = { x0: x, x1: x + e[0], p: e[1] / 100, nom: e[2] || "", pts: e[3] || 0, genre: e[4] || "" }; x += e[0]; return k; }); })();
    const VE_LONG = VE_TR[VE_TR.length - 1].x1, VE_SOMMETS = VE_TR.filter(k => k.nom).map(k => ({ x: k.x1, nom: k.nom, pts: k.pts, genre: k.genre })), VE_SITES = VE_SOMMETS.filter(c => c.genre === "site").length;
    const veDoux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
    const tronconVelo = x => { let i = 0; while (i < VE_TR.length - 1 && x >= VE_TR[i].x1) i++; return i; };
    // La pente (en fraction) au point x de l'étape.
    const penteVelo = x => {
      const i = tronconVelo(x), k = VE_TR[i];
      if (i > 0 && x - k.x0 < VE_LISSE) { const a = VE_TR[i - 1].p; return a + (k.p - a) * veDoux(0.5 + (x - k.x0) / (2 * VE_LISSE)); }
      if (i < VE_TR.length - 1 && k.x1 - x < VE_LISSE) { const b = VE_TR[i + 1].p; return k.p + (b - k.p) * veDoux(0.5 - (k.x1 - x) / (2 * VE_LISSE)); }
      return k.p;
    };
    // L'altitude (m), par pas d'un demi-mètre, de 20 m avant le départ jusqu'au bout de l'étape.
    const VE_ALT = (() => { const T = [0]; for (let i = 1; i <= (VE_LONG + 20) * 2; i++) T.push(T[i - 1] + penteVelo(-20 + (i - 0.5) / 2) / 2); const z = T[40]; return T.map(a => a - z); })();
    const altVelo = x => { const u = borne((x + 20) * 2, 0, VE_ALT.length - 1.001), i = Math.floor(u); return VE_ALT[i] + (VE_ALT[i + 1] - VE_ALT[i]) * (u - i); };
    // Les collègues de l'échappée : [avance au départ (m), puissance (W)]. Ils roulent à puissance constante, sans jamais faiblir.
    const VE_COLLEGUES = [[8, 70], [22, 85], [40, 100], [60, 112], [82, 124], [105, 136], [130, 150], [155, 165], [180, 185], [205, 210]];
    const resisteVelo = (x, v, cda) => RVE.masse * RVE.g * (penteVelo(x) + (v > 0.01 ? RVE.crr * TERRAIN.sol(x) : 0)) + 0.5 * RVE.rho * cda * (v + TERRAIN.vent(x)) * Math.abs(v + TERRAIN.vent(x));
    const creerVelo = () => ({ t: 0, acc: 0, tp: 0, phase: "fiche", x: 0, v: 0, vit: RVE.depart, tient: false, pedale: false, coupe: 0, pied: 0, cale: 0, res: RVE.reserve, rupture: false, ruptures: 0, pieds: 0,
      rt: 0, hors: 0, niveau: 0, niveauMax: 0, pts: 0, doubles: 0, cols: 0, livraisons: 0, primes: 0, sommet: 0, combo: 0, comboMax: 0, comboT: 0, comboPts: 0, gestes: 0, juge: null, sensT: -9, sensV: 0, aspT: 0, desc: null, cad: 0, watts: 0, forme: 1, asp: 0, pente: 0, aero: false, vmax: 0, vertT: 0, pedT: 0, changes: 0, tour: 0,
      autres: VE_COLLEGUES.map((c, i) => ({ i, x: c[0], v: 5, w: c[1], passe: false })), journal: [], fini: false });
    const cadenceVelo = (s, vit) => s.v / RVE.dev[vit === undefined ? s.vit : vit] * 60;
    // La part du pic de puissance disponible à la cadence c, et la force à la roue (N) à la vitesse v sur la vitesse vit, pour une forme donnée.
    const rendementVelo = c => { const u = c / RVE.copt; if (u <= 1) return u * (2 - u); const q = (c - RVE.copt) / (RVE.cmax - RVE.copt); return Math.max(0, 1 - q * q); };
    const forceVelo = (v, vit, forme) => {
      const d = RVE.dev[vit], c = v / d * 60, c90 = RVE.pic * forme / (2 * Math.PI * RVE.copt / 60);   // c90 : le couple (N·m) à la bonne cadence
      return 2 * Math.PI / d * (c <= RVE.copt ? c90 * (2 - c / RVE.copt) : c90 * rendementVelo(c) * RVE.copt / c);
    };
    const formeVelo = s => RVE.creux + (1 - RVE.creux) * Math.min(1, Math.max(0, s.res) / (RVE.seuil * RVE.reserve));
    // Un beau geste : il allonge la chaîne et rapporte d'autant plus qu'elle est longue. Une faute : la chaîne retombe.
    const gesteVelo = (s, nom, base) => { s.combo++; s.comboT = RVE.comboDelai; s.comboMax = Math.max(s.comboMax, s.combo); s.gestes++; const g = base + RVE.comboPlus * (Math.min(s.combo, RVE.comboMax) - 1); s.pts += g; s.comboPts += g; s.journal.push({ t: s.t, type: "geste", nom, pts: g, n: s.combo }); };
    const fauteVelo = (s, nom) => { if (s.combo > 1) s.journal.push({ t: s.t, type: "faute", nom, n: s.combo }); s.combo = 0; s.comboT = 0; };
    const dansLeVert = c => c >= RVE.vert[0] && c <= RVE.vert[1];
    const partir = s => { if (s.phase === "fiche") { s.phase = "course"; s.tp = 0; } };
    // Le joueur appuie (il pédale tant qu'il tient) : rend vrai si l'appui a lancé le chrono. Il relâche : roue libre.
    const appuiVelo = s => { if (s.fini) return false; s.tient = true; if (s.phase === "fiche" && s.tp >= RVE.ficheMin) { partir(s); return true; } return false; };
    const relacheVelo = s => { s.tient = false; };
    // Changer de vitesse : sens = 1 (plus dur) ou -1 (plus facile). La chaîne saute : un court instant sans transmission.
    const vitesseVelo = (s, sens) => {
      if (s.fini || s.phase !== "course") return false;
      const n = borne(s.vit + (sens > 0 ? 1 : -1), 0, RVE.dev.length - 1);
      if (n === s.vit) return false;
      // Le changement sera jugé un instant plus tard : utile (l'aiguille touchait le bord du vert, du bon côté) ou à contretemps.
      const c = cadenceVelo(s), d = sens > 0 ? 1 : -1, utile = s.tient && s.pied <= 0 && (d > 0 ? c >= RVE.vert[1] - RVE.marge : c <= RVE.vert[0] + RVE.marge && s.v > 1), retour = d === -s.sensV && s.t - s.sensT < RVE.aller;
      s.juge = { t: s.t + RVE.juge, utile: utile && !retour, tort: s.tient && s.pied <= 0 && dansLeVert(c) && !retour && c > RVE.vert[0] + 2 * RVE.marge && c < RVE.vert[1] - 2 * RVE.marge };
      s.sensV = d; s.sensT = s.t;
      s.vit = n; s.coupe = RVE.coupe; s.changes++; return true;
    };
    const unPasVelo = (s, duree) => {
      const dt = VE_PAS;
      if (s.phase === "fiche") { s.tp += dt; if (s.tp >= RVE.ficheMax) partir(s); return; }
      s.t += dt; s.tp += dt;
      if (s.t >= duree) { s.fini = true; s.pedale = false; return; }
      if (s.coupe > 0) s.coupe -= dt;
      if (s.pied > 0) { s.pied -= dt; s.v = 0; }
      const p = penteVelo(s.x), d = RVE.dev[s.vit];
      s.pente = p; s.pedale = s.tient && s.pied <= 0; s.forme = formeVelo(s); s.cad = cadenceVelo(s);
      const transmet = s.pedale && s.coupe <= 0;
      const F = transmet ? forceVelo(s.v, s.vit, s.forme) : 0;
      s.watts = F * s.v;
      // L'aspiration : dans la roue d'un collègue, l'air freine moins.
      let asp = 0;
      for (const o of s.autres) { const e = o.x - s.x; if (e > 0.2 && e < RVE.aspiD) asp = Math.max(asp, 1 - e / RVE.aspiD); }
      s.asp = asp; s.aero = !s.pedale && s.v > RVE.vAero;
      const Fr = resisteVelo(s.x, s.v, (s.aero ? RVE.cdaAero : RVE.cda) * (1 - RVE.aspi * asp));
      // Braquet trop gros pour repartir dans la pente : pied à terre, et le petit braquet est remis d'office.
      if (transmet && s.v < 0.4 && F <= Fr) { s.cale += dt; if (s.cale >= RVE.calage) { s.cale = 0; s.pied = RVE.pied; s.pieds++; s.vit = 0; s.rt = 0; s.v = 0; s.juge = null; s.journal.push({ t: s.t, type: "pied" }); fauteVelo(s, "pied à terre"); } } else s.cale = 0;
      if (s.pied <= 0) { s.v = Math.max(0, s.v + (F - Fr) / RVE.masse * dt); if (s.v === 0 && !transmet) s.v = 0; }
      const dx = s.v * dt; s.x += dx; s.vmax = Math.max(s.vmax, s.v);
      if (s.pedale) { s.tour += s.cad / 60 * dt; s.pedT += dt; }
      // La réserve : elle se vide au-dessus de la puissance critique, se refait en dessous.
      const u = transmet ? Math.max(0, 1 - s.cad / RVE.copt) : 0, w = transmet ? borne((s.cad - RVE.copt) / (RVE.cmax - RVE.copt), 0, 1) : 0, meta = s.watts + RVE.pic * (RVE.force * u * u + RVE.vide * w * w);
      s.res = borne(s.res + (meta > RVE.cp ? RVE.cp - meta : RVE.recup * (RVE.cp - meta)) * dt, 0, RVE.reserve);
      if (!s.rupture && s.res <= RVE.rupture * RVE.reserve) { s.rupture = true; s.ruptures++; s.rt = 0; s.journal.push({ t: s.t, type: "rupture" }); fauteVelo(s, "rupture de stock"); }
      else if (s.rupture && s.res >= RVE.reprise * RVE.reserve) s.rupture = false;
      // Le rythme : du temps dans la bonne plage de cadence fait monter le niveau ; la roue libre en position aérodynamique et le
      // changement de vitesse le gèlent ; hors du vert, il fond après un temps de grâce.
      const vert = transmet && s.cad >= RVE.vert[0] && s.cad <= RVE.vert[1];
      if (vert) { s.rt = Math.min(RVE.niveaux * RVE.palier + 0.01, s.rt + dt); s.hors = 0; s.vertT += dt; }
      else if (s.aero || s.pedale && s.coupe > 0) s.hors = 0;
      else { s.hors += dt; if (s.hors > RVE.grace) s.rt = Math.max(0, s.rt - RVE.fonte * RVE.palier * dt); }
      s.niveau = Math.min(RVE.niveaux, Math.floor(s.rt / RVE.palier)); s.niveauMax = Math.max(s.niveauMax, s.niveau);
      s.pts += dx * (1 + RVE.prime * s.niveau);
      // Les combos : le changement de vitesse jugé, la roue d'un collègue, la descente à l'abri, la chaîne qui s'éteint.
      if (s.juge && s.t >= s.juge.t) { const q = s.juge; s.juge = null; if (s.pedale && s.pied <= 0) { if (q.utile && dansLeVert(s.cad)) gesteVelo(s, "Vitesse au cordeau", RVE.gVitesse); else if (q.tort && !dansLeVert(s.cad)) fauteVelo(s, "vitesse à contretemps"); } }
      s.aspT = asp > 0.3 ? s.aspT + dt : Math.max(0, s.aspT - dt * 0.5);
      if (p <= -0.05 && s.v > RVE.vAero) { if (!s.desc) s.desc = { t: 0, a: 0 }; s.desc.t += dt; if (s.aero) s.desc.a += dt; }
      else if (s.desc && p > -0.03) { const q = s.desc; s.desc = null; if (q.t > 1 && q.a >= RVE.abri * q.t) gesteVelo(s, "Descente à l'abri", RVE.gDescente); }
      if (s.combo > 0) { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; s.comboT = 0; } }
      // Les sommets : la prime de la montagne.
      while (s.sommet < VE_SOMMETS.length && s.x >= VE_SOMMETS[s.sommet].x) { const c = VE_SOMMETS[s.sommet++]; s.cols++; if (c.genre === "site") s.livraisons++; s.primes += c.pts; s.pts += c.pts; s.journal.push({ t: s.t, type: "col", nom: c.nom, pts: c.pts, genre: c.genre, x: c.x }); if (transmet && dansLeVert(s.cad)) gesteVelo(s, "Sommet au train", RVE.gSommet); }
      // Les collègues : ils roulent à leur train ; les doubler rapporte.
      for (const o of s.autres) {
        o.v = Math.max(1.5, o.v + (o.w / Math.max(o.v, 1.5) - resisteVelo(o.x, o.v, RVE.cda)) / RVE.masse * dt); o.x += o.v * dt;
        if (!o.passe && s.x > o.x + RVE.double) { o.passe = true; const g = RVE.passe + RVE.passePlus * s.doubles; s.doubles++; s.primes += g; s.pts += g; s.journal.push({ t: s.t, type: "double", i: o.i, pts: g }); if (s.aspT >= RVE.aspiMin) gesteVelo(s, "Coup d'aspiration", RVE.gAspi); s.aspT = 0; }
      }
    };
    const pasVelo = (s, dt, duree) => { s.acc += dt; while (s.acc >= VE_PAS && !s.fini) { s.acc -= VE_PAS; unPasVelo(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteVelo = s => RVE.seuils.filter(p => s.pts >= p).length;
    const brutVelo = s => Math.min(RVE.plafond, Math.round(s.pts));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const VE_H = 500;
    const velo = (el, opt) => {
      const duree = opt.duree || 90, { cv, ctx, liberer } = monter(el, VE_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "L'échappée du préparatoire. Une étape de montagne à vélo, vue de profil. Appuyez et tenez (doigt, clic ou Espace) pour pédaler ; glissez vers le haut pour passer une vitesse plus dure, vers le bas pour une vitesse plus facile (ou flèches haut et bas, ou la molette). Gardez l'aiguille du compte-tours dans le vert quand la pente change. Dans les vraies descentes, relâchez : le coureur se couche sur le vélo et refait sa réserve. Le coureur part de La Roche-sur-Yon, un sac isotherme de préparations sur le dos, et livre cinq sites : Mont Aigu, Mont-Luçon, Mont Challans, Fontenay-le-Mont, puis retour à La Roche-sur-Yon. Doublez les collègues de l'échappée, franchissez les sommets et enchaînez les beaux gestes (vitesse passée au bon moment, sommet franchi dans le vert, collègue doublé après avoir pris sa roue, descente en position aérodynamique) pour faire grimper le combo.");
      const s = creerVelo(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", NEIGE = "#F4EFFB", OMBRE = "#CFC3EE", ACIER = "#C9CCDD";
      const S = 46, EX = 2, XR = 122, YR = 352, HAUT = 96, BAS = 404, CRAN = 24, NV = RVE.dev.length;   // S : pixels par mètre ; EX : relief accentué à l'écran ; CRAN : course du doigt par vitesse
      const lerp = (a, b, u) => a + (b - a) * u, doux = veDoux, kmh = v => Math.round(v * 3.6);
      let clos = false, minuterie = 0, tv = 0, vuJ = 0, vuNiv = 0, doigt = null, yRef = 0, clavier = false, geste = -9, sensVu = 0, clac = -9, joie = -9, niveauT = -9;
      let aero = 0, danse = 0, vuX = 0, roule = 0, saut = 0, comboT = -9, gesteA = null, secousse = -9;
      const colis = [];                                                                              // les préparations qui volent du sac vers l'équipe du site
      const confs = [], gouttes = [], flocons = [], annonces = [], poudre = [];
      const confettis = n => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: HAUT + 10 - Math.random() * 40, vx: (Math.random() - 0.5) * 30, vy: 70 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const annoncer = (t, fond, coul) => { annonces.push({ t, fond, coul, n: tv }); if (annonces.length > 3) annonces.shift(); };
      /* Les commandes : appuyer et tenir pour pédaler, glisser vers le haut ou le bas pour changer de vitesse. */
      const yDe = e => { const r = cv.getBoundingClientRect(); return (e.clientY - r.top) / r.height * VE_H; };
      const changer = sens => { if (clos) return; if (vitesseVelo(s, sens)) { vib("tic"); clac = tv; sensVu = sens; geste = tv; } };
      const pedaler = () => { if (clos) return; if (appuiVelo(s)) vib("ok"); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; yRef = yDe(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} clavier = false; pedaler(); };
      const glisse = e => {
        if (doigt !== e.pointerId) return;
        const y = yDe(e);
        while (yRef - y >= CRAN) { yRef -= CRAN; changer(1); }
        while (y - yRef >= CRAN) { yRef += CRAN; changer(-1); }
      };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; relacheVelo(s); };
      const molette = e => { e.preventDefault(); if (Math.abs(e.deltaY) > 2) changer(e.deltaY < 0 ? 1 : -1); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIENT = { " ": 1, Spacebar: 1, Enter: 1 };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIENT) { e.preventDefault(); if (!e.repeat) { clavier = true; pedaler(); } }
        else if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); clavier = true; if (!e.repeat) changer(1); }
        else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); clavier = true; if (!e.repeat) changer(-1); }
      };
      const relacheT = e => { if (e.key in TIENT && doigt === null) relacheVelo(s); };
      const perdu = () => { doigt = null; relacheVelo(s); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("wheel", molette, { passive: false }); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("wheel", molette); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const membre = (g, pts, large, coul, bord) => { for (const [w, c] of [[large + 3.6, bord || N], [large, coul]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); } };
      // L'articulation entre deux segments de longueurs l1 et l2 : des deux positions possibles, celle qui va le plus loin dans la direction (kx, ky).
      const pli = (ax, ay, bx, by, l1, l2, kx, ky) => {
        const dx = bx - ax, dy = by - ay, d = borne(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * kx + p[1] * ky >= q[0] * kx + q[1] * ky ? p : q;
      };
      /* Le fond, peint une fois hors écran : le ciel du soir, puis trois plans qui défilent à des allures différentes (montagnes, forêt, sapins du bord). */
      const LF = 720, HF = BAS - HAUT;
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); return [c, g]; };
      const sapin = (g, x, y, h, coul, neige) => {
        g.fillStyle = "#3B2412"; g.fillRect(x - h * 0.04, y - h * 0.12, h * 0.08, h * 0.12);
        for (let i = 0; i < 3; i++) { const b = y - h * (0.1 + i * 0.27), l = h * (0.3 - i * 0.07), t = b - h * 0.42; g.fillStyle = coul; g.beginPath(); g.moveTo(x - l, b); g.lineTo(x, t); g.lineTo(x + l, b); g.closePath(); g.fill();
          if (neige) { g.fillStyle = neige; g.beginPath(); g.moveTo(x, t); g.lineTo(x - l * 0.55, t + (b - t) * 0.6); g.lineTo(x - l * 0.2, t + (b - t) * 0.48); g.lineTo(x + l * 0.1, t + (b - t) * 0.62); g.lineTo(x + l * 0.5, t + (b - t) * 0.55); g.closePath(); g.fill(); } }
      };
      const CIEL = (() => {
        const [c, g] = calque(W, HF), h = suite(31);
        g.fillStyle = degrade(g, 0, 0, 0, HF, 0, "#170845", 0.45, "#4A2C9C", 0.78, "#B67FCB", 1, "#F2C9D8"); g.fillRect(0, 0, W, HF);
        for (let i = 0; i < 70; i++) { const y = h() * HF * 0.6; g.fillStyle = "rgba(255,251,242," + (0.25 + 0.6 * h()) * (1 - y / (HF * 0.65)) + ")"; g.beginPath(); g.arc(h() * W, y, 0.5 + h() * 0.8, 0, 6.3); g.fill(); }
        const lune = g.createRadialGradient(64, 70, 4, 64, 70, 60); lune.addColorStop(0, "rgba(255,251,242,.35)"); lune.addColorStop(1, "rgba(255,251,242,0)"); g.fillStyle = lune; g.fillRect(0, 0, 140, 140);
        g.fillStyle = "#FFF6D8"; g.beginPath(); g.arc(64, 70, 15, 0, 6.3); g.fill(); g.fillStyle = "rgba(201,182,87,.35)"; for (const [x, y, r] of [[59, 65, 3.4], [69, 75, 2.4], [66, 62, 1.6]]) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
        return c;
      })();
      const PLANS = (() => {
        const l = [];
        { // Les cimes, au loin : crêtes enneigées.
          const [c, g] = calque(LF, HF), h = suite(5), pics = []; for (let i = 0; i < 9; i++) pics.push([i * 80 + h() * 40, 70 + h() * 70, 46 + h() * 34]);
          const crete = (x, base) => { let y = base; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const u = Math.abs(x - px - d) / pl; if (u < 1) y = Math.min(y, base - ph * (1 - u) * (0.85 + 0.15 * Math.cos(u * 9))); } return y; };
          for (const [base, coul, cap] of [[212, "#5A3FAE", "rgba(244,239,251,.85)"]]) {
            g.fillStyle = degrade(g, 0, 60, 0, 230, 0, coul, 1, "#8D6CC9"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 2) g.lineTo(x, crete(x, base)); g.lineTo(LF, HF); g.closePath(); g.fill();
            g.fillStyle = cap; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = base - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x - pl * 0.3, y + ph * 0.34); g.lineTo(x - pl * 0.12, y + ph * 0.24); g.lineTo(x + pl * 0.04, y + ph * 0.38); g.lineTo(x + pl * 0.18, y + ph * 0.26); g.lineTo(x + pl * 0.32, y + ph * 0.36); g.closePath(); g.fill(); }
          }
          l.push({ c, k: 0.012, y: 0 });
        }
        { // La forêt : collines boisées, quelques chalets aux fenêtres allumées.
          const [c, g] = calque(LF, HF), h = suite(11), col = x => 236 + 16 * Math.sin(x / LF * 6.283 * 2) + 9 * Math.sin(x / LF * 6.283 * 5 + 1);
          g.fillStyle = degrade(g, 0, 200, 0, HF, 0, "#3A2488", 1, "#6C52B8"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 3) g.lineTo(x, col(x)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 64; i++) { const x = h() * LF, t = 18 + h() * 22, y = col(x) + 4 + h() * 26; for (const d of [-LF, 0, LF]) sapin(g, x + d, y, t, "#22145E", "rgba(244,239,251,.55)"); }
          for (const x of [150, 420, 610]) { const y = col(x) + 12; g.fillStyle = "#2A1A55"; g.fillRect(x - 11, y - 12, 22, 12); g.fillStyle = "#EFE9FB"; g.beginPath(); g.moveTo(x - 15, y - 11); g.lineTo(x, y - 23); g.lineTo(x + 15, y - 11); g.closePath(); g.fill(); g.fillStyle = Y; g.fillRect(x - 7, y - 8, 4.5, 4.5); g.fillRect(x + 2.5, y - 8, 4.5, 4.5); }
          l.push({ c, k: 0.05, y: 0 });
        }
        { // Les sapins du bord de la route, sous la neige, avec leurs guirlandes.
          const [c, g] = calque(LF, HF), h = suite(23), T = [Y, O, P, B, C];
          g.fillStyle = degrade(g, 0, 262, 0, HF, 0, "#D9CEF2", 1, NEIGE); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 4) g.lineTo(x, 268 + 5 * Math.sin(x / LF * 6.283 * 3)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 11; i++) { const x = i * 65.4 + h() * 26, t = 62 + h() * 44, y = 276 + h() * 12, lum = h() < 0.6;
            for (const d of [-LF, 0, LF]) { sapin(g, x + d, y, t, "#1F5C49", "rgba(244,239,251,.9)"); if (lum) for (let j = 0; j < 7; j++) { const u = j / 6, yy = y - t * (0.2 + 0.6 * u), ll = t * 0.24 * (1 - u * 0.7); g.fillStyle = T[(i + j) % 5]; g.beginPath(); g.arc(x + d + ll * Math.sin(j * 2.4 + i), yy, 1.7, 0, 6.3); g.fill(); } } }
          l.push({ c, k: 0.22, y: 0 });
        }
        return l;
      })();
      // Le premier plan, devant la route : congères et touffes sous la neige, qui filent plus vite que tout le reste.
      const DEVANT = (() => {
        const [c, g] = calque(LF, 40), h = suite(47), dos = x => 22 + 7 * Math.sin(x / LF * 6.283 * 4) + 4 * Math.sin(x / LF * 6.283 * 9 + 2);
        g.fillStyle = degrade(g, 0, 10, 0, 40, 0, NEIGE, 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, 40); for (let x = 0; x <= LF; x += 3) g.lineTo(x, dos(x)); g.lineTo(LF, 40); g.closePath(); g.fill();
        g.strokeStyle = "rgba(122,99,201,.45)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= LF; x += 3) x ? g.lineTo(x, dos(x)) : g.moveTo(x, dos(x)); g.stroke();
        for (let i = 0; i < 14; i++) { const x = 20 + i * 50 + h() * 24, y = dos(x) + 2; g.strokeStyle = "#5B4A9C"; g.lineWidth = 1.4; g.lineCap = "round"; g.beginPath(); for (const a of [-0.7, -0.25, 0.2, 0.65]) { g.moveTo(x, y); g.lineTo(x + Math.sin(a) * (6 + h() * 5), y - Math.cos(a) * (6 + h() * 5)); } g.stroke(); }
        return c;
      })();
      /* Le repère de la route : abscisse et hauteur à l'écran d'un point de l'étape, relief accentué. */
      const ex = wx => XR + (wx - s.x) * S, ey = wx => YR - (altVelo(wx) - altVelo(s.x)) * S * EX, inclin = wx => Math.atan(penteVelo(wx) * EX);
      // Une roue : pneu, jante, rayons (ou un voile quand elle tourne trop vite pour qu'on les compte), moyeu.
      const roue = (x, y, rot, vite, pleine) => {
        ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.3); ctx.stroke();
        // La roue pleine du joueur : un disque crème au logo de l'unité, qui tourne avec elle (demande du pharmacien, 9 décembre).
        if (pleine && logo.complete && logo.naturalWidth) {
          ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, y, 12.4, 0, 6.3); ctx.fill();
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.arc(0, 0, 12.2, 0, 6.3); ctx.clip(); ctx.drawImage(logo, -12.4, -12.4, 24.8, 24.8); ctx.restore();
          ctx.strokeStyle = ACIER; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 12.2, 0, 6.3); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.3); ctx.fill();
          return;
        }
        ctx.strokeStyle = ACIER; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, 11.6, 0, 6.3); ctx.stroke();
        if (vite > 0.55 && !calme) { ctx.fillStyle = "rgba(201,204,221," + (0.16 + 0.2 * vite) + ")"; ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.3); ctx.fill(); }
        ctx.strokeStyle = "rgba(201,204,221," + (calme ? 0.9 : 1 - 0.75 * vite) + ")"; ctx.lineWidth = 0.9; ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 6; ctx.moveTo(x + Math.cos(a) * 11.4, y + Math.sin(a) * 11.4); ctx.lineTo(x - Math.cos(a) * 11.4, y - Math.sin(a) * 11.4); } ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.3); ctx.fill();
      };
      // Un coureur sur son vélo, de profil, posé sur la route au point (x, y), incliné de a. Repère local : origine au sol sous le pédalier.
      //  q : { tour (tours de pédalier), rot (angle des roues), aero, danse (0 à 1), pied (pied à terre), joie, mine, vit (vitesse engagée), vite (0 à 1), maillot, casque, logo (le joueur : logo sur le maillot et roue arrière pleine au logo) }
      function coureur(x, y, a, q) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
        ctx.fillStyle = "rgba(13,2,40,.22)"; ctx.beginPath(); ctx.ellipse(4, 1.5, 32, 3.6, 0, 0, 6.3); ctx.fill();
        if (q.saut) ctx.translate(0, -q.saut);                                                       // sur une crête prise vite, le vélo décolle un peu (l'ombre reste au sol)
        const th = q.tour * 6.2832, PY = -12.5, AR = [-19, -15.5], AV = [27, -15.5];
        const ped = k => { const t = th + (k ? Math.PI : 0); return [8 * Math.cos(t), PY + 8 * Math.sin(t)]; };
        const bob = q.danse * Math.sin(th * 2) * 1.6;
        const hanche = [lerp(lerp(-8, -2, q.danse), -10, q.aero), lerp(lerp(-48, -52, q.danse), -47, q.aero) + bob];
        const epaule = [hanche[0] + lerp(lerp(17, 15, q.danse), 23, q.aero), hanche[1] + lerp(lerp(-15, -16, q.danse), -5.5, q.aero) + (q.mine === "vide" ? 3 : 0)];
        const mainB = [lerp(24, 25.5, q.aero), lerp(-48, -40, q.aero)], tete = [epaule[0] + lerp(6, 8.5, q.aero), epaule[1] + lerp(-8.5, -4, q.aero) + (q.mine === "vide" ? 2 : 0)];
        const jambe = (k, loin) => {
          const p = q.pied && !k ? [7, -1.2] : ped(k), ch = [p[0] - 4, p[1] - 3.6], g = pli(hanche[0], hanche[1], ch[0], ch[1], 20.5, 20.5, 1, -0.25);
          membre(ctx, [g, ch], 5, loin ? "#D9B596" : PEAU);
          membre(ctx, [hanche, [lerp(hanche[0], g[0], 0.78), lerp(hanche[1], g[1], 0.78)]], 7, loin ? "#1B0550" : N, loin ? "#0D0228" : N);
          ctx.fillStyle = loin ? "#C2602D" : O; trait(ctx, 1.5); ctx.beginPath(); ctx.roundRect(p[0] - 6, p[1] - 3.4, 12.5, 5, 2.2); ctx.fill(); ctx.stroke();
          if (!(q.pied && !k)) { ctx.fillStyle = N; ctx.fillRect(p[0] - 3.2, p[1] + 1.2, 6.4, 1.6); }
        };
        const bras = (loin, leve) => { const m = leve ? [epaule[0] + 5, epaule[1] - 23] : mainB, c = pli(epaule[0], epaule[1], m[0], m[1], 12.5, 12.5, leve ? 1 : -0.4, leve ? 0 : 1); membre(ctx, [epaule, c, m], 4.4, loin ? "#D9B596" : PEAU); if (leve) { ctx.fillStyle = PEAU; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(m[0], m[1] - 1.5, 3, 0, 6.3); ctx.fill(); ctx.stroke(); } };
        // Derrière le cadre : la jambe et le bras du côté caché.
        jambe(1, true); bras(true, false);
        roue(AR[0], AR[1], q.rot, q.vite, q.logo); roue(AV[0], AV[1], q.rot + 0.4, q.vite);
        // Le cadre, la fourche, la tige de selle, le cintre.
        const selle = [-9.5, -45.5], douille = [19.5, -42], bas = [21, -34];
        for (const [w, c] of [[5.2, N], [2.6, q.cadre]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
          ctx.moveTo(0, PY); ctx.lineTo(-7.5, -38.5); ctx.lineTo(douille[0], douille[1]); ctx.lineTo(bas[0], bas[1]); ctx.lineTo(0, PY); ctx.lineTo(AR[0], AR[1]); ctx.lineTo(-7.5, -38.5); ctx.moveTo(bas[0], bas[1]); ctx.quadraticCurveTo(24, -24, AV[0], AV[1]); ctx.stroke(); }
        trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(-7.5, -38.5); ctx.lineTo(selle[0] + 1.2, selle[1] + 1); ctx.moveTo(douille[0], douille[1]); ctx.lineTo(20.5, -47); ctx.lineTo(24.5, -48.5); ctx.quadraticCurveTo(29.5, -47, 27, -41.5); ctx.lineTo(24.5, -39.5); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(selle[0] - 6.5, selle[1] - 2.4, 13, 3.6, 1.8); ctx.fill();
        // La transmission : plateau, chaîne, pignon (plus grand quand la vitesse est plus facile), manivelles et pédales.
        const rp = 2.6 + (NV - 1 - q.vit) * 0.55;
        ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, PY - 5.6); ctx.lineTo(AR[0], AR[1] - rp); ctx.moveTo(0, PY + 5.6); ctx.lineTo(AR[0] + 1, AR[1] + rp + 1.5); ctx.stroke();
        trait(ctx, 1.3); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.arc(AR[0], AR[1], rp, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, PY, 5.6, 0, 6.3); ctx.fill(); ctx.stroke();
        trait(ctx, 2.4); ctx.beginPath(); const p0 = ped(0), p1 = ped(1); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p0[0], p0[1]); ctx.stroke();
        // Le buste : maillot au logo de l'unité, dossard.
        membre(ctx, [hanche, epaule], 11.5, q.maillot);
        if (q.logo && logo.complete && logo.naturalWidth) { const mx = lerp(hanche[0], epaule[0], 0.55), my = lerp(hanche[1], epaule[1], 0.55); ctx.drawImage(logo, mx - 4.6, my - 4.6, 9.2, 9.2); }
        // Le sac isotherme du coureur (demande du pharmacien, 9 décembre) : il transporte les préparations vers les sites. Sangle, couvercle,
        // croix verte, scellé rouge qui pend ; une pastille par préparation encore à livrer.
        if (q.sac !== undefined) {
          const tx = epaule[0] - hanche[0], ty = epaule[1] - hanche[1], n = Math.hypot(tx, ty) || 1, ux = tx / n, uy = ty / n;
          trait(ctx, 2); ctx.beginPath(); ctx.moveTo(epaule[0] - ux * 2, epaule[1] - uy * 2); ctx.lineTo(hanche[0] + ux * 5 - uy * 3, hanche[1] + uy * 5 + ux * 3); ctx.stroke();
          ctx.save(); ctx.translate(lerp(hanche[0], epaule[0], 0.52) + uy * 11.5, lerp(hanche[1], epaule[1], 0.52) - ux * 11.5); ctx.rotate(Math.atan2(uy, ux));
          trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-10, -7, 20, 14, 3.2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(6, -7, 4, 14, [0, 3.2, 3.2, 0]); ctx.fill(); ctx.stroke();
          ctx.fillStyle = G; ctx.fillRect(-7.6, -1.3, 6.4, 2.6); ctx.fillRect(-5.7, -3.2, 2.6, 6.4);
          ctx.fillStyle = N; for (let i = 0; i < q.sac; i++) { ctx.beginPath(); ctx.arc(0.6 + (i % 3) * 2.2, i < 3 ? -3.4 : -0.6, 0.85, 0, 6.3); ctx.fill(); }
          ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-10, 5); ctx.lineTo(-12.5, 8.5 + (calme ? 0 : Math.sin(tv * 9) * 1.2)); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.arc(-12.8, 9.6 + (calme ? 0 : Math.sin(tv * 9) * 1.2), 2, 0, 6.3); ctx.fill();
          ctx.restore();
        }
        // La tête : casque sur la charlotte (on ne se refait pas), lunettes.
        trait(ctx, 1.8); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(tete[0], tete[1], 6.6, 0, 6.3); ctx.fill(); ctx.stroke();
        if (q.mine === "effort" || q.mine === "vide") { ctx.fillStyle = "rgba(236,119,57," + (q.mine === "vide" ? 0.7 : 0.4) + ")"; ctx.beginPath(); ctx.arc(tete[0] + 2.2, tete[1] + 2.4, 2.2, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(tete[0], tete[1], 6.6, Math.PI * 0.9, Math.PI * 1.75); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = q.casque; ctx.beginPath(); ctx.moveTo(tete[0] - 8.2, tete[1] - 1.4); ctx.quadraticCurveTo(tete[0] - 6.5, tete[1] - 10.5, tete[0] + 2, tete[1] - 9.2); ctx.quadraticCurveTo(tete[0] + 8.5, tete[1] - 7.6, tete[0] + 8.6, tete[1] - 3.2); ctx.lineTo(tete[0] - 3, tete[1] - 3.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(tete[0] + 1.6, tete[1] - 2.6, 5.6, 2.6, 1.2); ctx.fill();
        trait(ctx, 1.2); ctx.beginPath(); if (q.mine === "joie") ctx.arc(tete[0] + 3.2, tete[1] + 2, 2.2, 0.1 * Math.PI, 0.8 * Math.PI); else if (q.mine === "vide") ctx.arc(tete[0] + 3.6, tete[1] + 4.6, 1.8, 1.1 * Math.PI, 1.9 * Math.PI); else if (q.mine === "effort") ctx.arc(tete[0] + 3.8, tete[1] + 3, 1.3, 0, 6.3); else { ctx.moveTo(tete[0] + 2.4, tete[1] + 3); ctx.lineTo(tete[0] + 5.2, tete[1] + 3); } ctx.stroke();
        // Devant le cadre : la jambe et le bras du côté visible.
        jambe(0, false); bras(false, q.joie);
        ctx.restore();
      }
      const COLLEGUES = [[O, Y], [G, C], [B, O], [P, V], [Y, R], [R, C], [C, G], [V, Y], [O, B], [G, P]];   // maillot, casque
      const pastille = (t, x, y, px, fond, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      const pct = p => (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(Math.round(p * 100)) + " %";
      const teinte = p => p <= -0.02 ? B : p < 0.02 ? G : p < 0.065 ? Y : p < 0.1 ? O : R;
      /* Le profil de l'étape : ce qui arrive, sur 230 m, coloré selon la pente. */
      function profil() {
        const Y0 = 39, Y1 = HAUT, x0 = s.x - 30, L = 260, px = wx => 10 + (wx - x0) * 340 / L;
        ctx.fillStyle = NUIT; ctx.fillRect(0, Y0, W, Y1 - Y0);
        let lo = 1e9, hi = -1e9; for (let i = 0; i <= 52; i++) { const a = altVelo(x0 + i * 5); lo = Math.min(lo, a); hi = Math.max(hi, a); }
        const k = Math.min(2.4, 30 / (hi - lo + 0.5)), py = a => Y1 - 7 - (a - lo) * k;
        for (let i = 0; i < 52; i++) { const a = x0 + i * 5, b = a + 5; ctx.fillStyle = teinte(penteVelo(a + 2.5)); ctx.beginPath(); ctx.moveTo(px(a), Y1 - 2); ctx.lineTo(px(a), py(altVelo(a))); ctx.lineTo(px(b) + 0.5, py(altVelo(b))); ctx.lineTo(px(b) + 0.5, Y1 - 2); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = "rgba(13,2,40,.55)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 52; i++) { const a = x0 + i * 5; if (Math.round(a / 5) % 10 === 0) { ctx.moveTo(px(a), Y1 - 2); ctx.lineTo(px(a), py(altVelo(a))); } } ctx.stroke();
        for (const c of VE_SOMMETS) if (c.x > x0 + 4 && c.x < x0 + L - 4) { const X = px(c.x), Yc = py(altVelo(c.x)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 11); ctx.stroke(); ctx.fillStyle = c.x <= s.x ? "rgba(255,251,242,.45)" : c.genre === "site" ? C : c.genre === "service" ? P : Y; ctx.beginPath(); ctx.moveTo(X, Yc - 11); ctx.lineTo(X + 8, Yc - 8); ctx.lineTo(X, Yc - 5); ctx.closePath(); ctx.fill(); }
        for (const o of s.autres) if (o.x > x0 && o.x < x0 + L) { ctx.fillStyle = COLLEGUES[o.i][0]; ctx.strokeStyle = NUIT; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px(o.x), py(altVelo(o.x)) - 3.2, 2.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        const X = px(s.x), Ys = py(altVelo(s.x)); ctx.fillStyle = C; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(X, Ys - 4.5, 4.2, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = V; ctx.beginPath(); ctx.arc(X, Ys - 4.5, 2, 0, 6.3); ctx.fill();
        // Ce qui vient : le prochain changement de pente, le prochain sommet.
        const i = tronconVelo(s.x), k1 = VE_TR[i], nx = VE_TR[Math.min(i + 1, VE_TR.length - 1)], d = Math.max(0, Math.round(k1.x1 - s.x)), mot = p => p >= 0.02 ? "montée à " + Math.round(p * 100) + " %" : p <= -0.02 ? "descente à " + Math.round(-p * 100) + " %" : "plat";
        texte(ctx, "Pente " + pct(s.pente), 10, Y0 + 9.5, 10.5, teinte(s.pente), "left");
        if (s.phase === "course") texte(ctx, "Dans " + d + " m : " + mot(nx.p), W - 10, Y0 + 9.5, 10.5, C, "right");
        const c = VE_SOMMETS[s.sommet]; if (c && s.phase === "course") texte(ctx, c.nom + " : " + Math.max(0, Math.round(c.x - s.x)) + " m", W - 10, Y0 + 21.5, 8.6, "rgba(236,213,103,.95)", "right");
      }
      /* Le décor : le ciel, les trois plans, la route et son talus, les piquets, les bornes, les banderoles des sommets et leur public. */
      const PUBLIC = (() => { const h = suite(9), T = [O, G, B, P, Y, R, V, C]; return VE_SOMMETS.map(c => [0, 1, 2, 3, 4].map(j => ({ dx: -2.6 + j * 1.25 + (h() - 0.5) * 0.4, c: c.genre === "site" ? C : T[Math.floor(h() * 8)], ph: h() * 6.3, ch: c.genre === "site" || h() < 0.6 }))); })();
      // Une banderole tendue entre deux mâts, qui ondule au vent. Trois habillages : le panneau d'entrée de ville d'un site à livrer (fond
      // clair, liseré rouge, colis), le service (rose au ruban pour l'oncologie, rouge à la goutte pour l'hématologie), et le clin d'œil de
      // pharmacotechnie (fond nuit, flacon ou scellé). Dessous, une guirlande de fanions.
      function banderole(wx, nom, sous, genre) {
        const X = ex(wx), Yp = ey(wx), L = 1.95 * S, onde = k => calme ? 0 : Math.sin(tv * 4.2 + k * 0.9 + wx) * 1.7;
        for (const dx of [-1.95, 1.95]) { const xm = X + dx * S, ym = ey(wx + dx) - 6; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(xm, Yp - 134); ctx.stroke(); ctx.strokeStyle = genre === "site" ? C : Y; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = genre === "site" ? R : Y; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(xm, Yp - 136, 3.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        const onc = /Oncologie/.test(nom), fond = genre === "site" ? C : genre === "service" ? (onc ? P : R) : N, encre = genre === "site" ? N : genre === "service" ? (onc ? N : C) : Y, bord = genre === "site" ? R : genre === "service" ? N : Y;
        ctx.beginPath(); for (let i = 0; i <= 12; i++) { const x = X - L + i * L / 6, y = Yp - 131 + onde(i); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } for (let i = 12; i >= 0; i--) ctx.lineTo(X - L + i * L / 6, Yp - 103 + onde(i + 0.6));
        ctx.closePath(); ctx.fillStyle = fond; ctx.fill(); ctx.strokeStyle = bord; ctx.lineWidth = genre === "site" ? 3 : 2.2; ctx.lineJoin = "round"; ctx.stroke(); if (genre === "site") { ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.stroke(); }
        const ym = Yp - 117 + onde(6.3), xi = X - L + 15;
        // Le pictogramme, à gauche du nom.
        trait(ctx, 1.5);
        if (genre === "site") { ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(xi - 7, ym - 5.5, 14, 11, 2.4); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(xi - 7, ym - 5.5, 14, 3.2); ctx.strokeRect(xi - 7, ym - 5.5, 14, 3.2); ctx.fillStyle = G; ctx.fillRect(xi - 3.2, ym + 0.6, 6.4, 2); ctx.fillRect(xi - 1, ym - 1.6, 2, 6.4); }
        else if (genre === "service" && onc) { ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(xi - 4.5, ym + 7); ctx.bezierCurveTo(xi + 7, ym - 5, xi + 2, ym - 9, xi, ym - 5); ctx.bezierCurveTo(xi - 2, ym - 9, xi - 7, ym - 5, xi + 4.5, ym + 7); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.2; ctx.stroke(); }
        else if (genre === "service") { ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(xi, ym - 8); ctx.bezierCurveTo(xi + 8, ym + 1, xi + 5, ym + 7, xi, ym + 7); ctx.bezierCurveTo(xi - 5, ym + 7, xi - 8, ym + 1, xi, ym - 8); ctx.fill(); ctx.stroke(); }
        else if (genre === "scelle") { ctx.fillStyle = R; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a2 = i * Math.PI / 8, r2 = i % 2 ? 6 : 8; ctx.lineTo(xi + Math.cos(a2) * r2, ym + Math.sin(a2) * r2); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(xi, ym, 2.4, 0, 6.3); ctx.fill(); }
        else flacon(ctx, xi, ym + 1, 0, O);
        texte(ctx, nom, X + 9, ym - 4, nom.length > 17 ? 9.4 : 10.6, encre); texte(ctx, sous, X + 9, ym + 7.5, 7.2, genre === "site" ? "rgba(38,7,109,.8)" : genre === "service" && onc ? "rgba(38,7,109,.8)" : C);
        const T = genre === "site" ? [R, C] : genre === "service" ? [P, C, R] : [Y, O, P, B, G, C];
        for (let k = 0; k < 12; k++) { const fx = X - L + 5 + k * (2 * L - 10) / 11, fy = Yp - 102 + onde(k + 0.6), bat = calme ? 0 : Math.sin(tv * 7 + k) * 1.6; ctx.fillStyle = T[k % T.length]; ctx.beginPath(); ctx.moveTo(fx - 4, fy); ctx.lineTo(fx + 4, fy); ctx.lineTo(fx + bat, fy + 8.5); ctx.closePath(); ctx.fill(); }
      }
      function decor() {
        ctx.drawImage(CIEL, 0, HAUT, W, HF);
        const haut = altVelo(s.x);
        for (const p of PLANS) { const d = ((s.x * S * p.k) % LF + LF) % LF, yy = HAUT + Math.min(18, haut * p.k * 9); ctx.drawImage(p.c, -d, yy, LF, HF); if (d > LF - W) ctx.drawImage(p.c, LF - d, yy, LF, HF); }
        // Le talus de neige, puis la chaussée.
        const pts = []; for (let wx = s.x - 3.2; wx <= s.x + 5.8; wx += 0.2) pts.push([ex(wx), ey(wx)]);
        ctx.fillStyle = degrade(ctx, 0, YR - 60, 0, BAS, 0, NEIGE, 1, OMBRE); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 9); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        // Derrière la route : les piquets à neige tous les cinq mètres, les bornes tous les cinquante, les panneaux.
        const i0 = Math.ceil((s.x - 3.4) / 5), i1 = Math.floor((s.x + 6) / 5);
        for (let i = i0; i <= i1; i++) {
          const wx = i * 5, X = ex(wx), Yp = ey(wx) - 9;
          if (i % 10 === 0 && wx > 0) { trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 8, Yp - 17, 16, 18, [7, 7, 1, 1]); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(X - 8, Yp - 17, 16, 7, [7, 7, 0, 0]); ctx.fill(); ctx.stroke(); texte(ctx, String(wx), X, Yp - 5.5, 6.6, N); }
          else { ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 1); ctx.lineTo(X, Yp - 15); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(X, Yp); ctx.lineTo(X, Yp - 15); ctx.stroke(); ctx.strokeStyle = C; ctx.beginPath(); ctx.moveTo(X, Yp - 9); ctx.lineTo(X, Yp - 12.5); ctx.stroke(); }
        }
        // Les panneaux de pente, plantés dix mètres avant chaque montée ou descente franche.
        for (const k of VE_TR) { const wx = k.x0 - 10; if (Math.abs(k.p) < 0.065 || wx < s.x - 4 || wx > s.x + 6.5) continue; const X = ex(wx), Yp = ey(wx) - 9;
          ctx.strokeStyle = N; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(X, Yp); ctx.lineTo(X, Yp - 34); ctx.stroke();
          trait(ctx, 2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(X, Yp - 58); ctx.lineTo(X + 17, Yp - 30); ctx.lineTo(X - 17, Yp - 30); ctx.closePath(); ctx.fill(); ctx.strokeStyle = R; ctx.stroke();
          texte(ctx, Math.round(Math.abs(k.p) * 100) + "%", X, Yp - 38.5, 8.4, N); texte(ctx, k.p > 0 ? "▲" : "▼", X, Yp - 48, 6, N); }
        if (s.x < 9) banderole(1.6, "La Roche-sur-Yon", "Départ · " + VE_SITES + " sites à livrer", "site");
        // Les sommets : le public derrière la route, les deux mâts et la banderole.
        VE_SOMMETS.forEach((c, n) => {
          if (c.x < s.x - 5 || c.x > s.x + 7.5) return;
          for (const q of PUBLIC[n]) { const X = ex(c.x + q.dx), Yp = ey(c.x + q.dx) - 9, saute = calme ? 0 : Math.abs(Math.sin(tv * 6 + q.ph)) * 3;
            membre(ctx, [[X, Yp - 2], [X, Yp - 15 - saute]], 8, q.c); membre(ctx, [[X - 3, Yp - 13 - saute], [X - 8, Yp - 24 - saute]], 2.6, q.c); membre(ctx, [[X + 3, Yp - 13 - saute], [X + 8, Yp - 24 - saute]], 2.6, q.c);
            trait(ctx, 1.5); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, 0, 6.3); ctx.fill(); ctx.stroke(); if (q.ch) { ctx.fillStyle = B; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
          banderole(c.x, c.nom, (c.genre === "site" ? "Livraison" : c.genre === "service" ? "Service" : "Sommet") + " · prime +" + c.pts, c.genre || (/Scellé|Libération/.test(c.nom) ? "scelle" : "flacon"));
        });
        // La chaussée : un ruban sombre, un liseré clair, des joints qui défilent.
        ctx.strokeStyle = "#2E2060"; ctx.lineWidth = 11; ctx.lineJoin = "round"; ctx.lineCap = "butt"; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] + 4.5) : ctx.moveTo(p[0], p[1] + 4.5)); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 1.4; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 0.4) : ctx.moveTo(p[0], p[1] - 0.4)); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.22)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = Math.ceil(s.x - 3.2); i <= s.x + 5.8; i++) { const a = inclin(i), X = ex(i), Yj = ey(i); ctx.moveTo(X + Math.sin(a) * 1.5, Yj + 1.5); ctx.lineTo(X + Math.sin(a) * 8.5, Yj + 8.5); } ctx.stroke();
        if (TERRAIN.route) TERRAIN.route(ctx, ex, ey, s, calme);
        // Sous la route : le talus dans l'ombre.
        ctx.fillStyle = degrade(ctx, 0, YR, 0, BAS, 0, "#B9A6F0", 1, "#7A63C9"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] + 10); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        if (root.PharmacoMondes && root.PharmacoMondes.talus) root.PharmacoMondes.talus(ctx, pts, ex(0), YR + altVelo(s.x) * S * EX, 10, BAS);
        ctx.strokeStyle = "rgba(255,251,242,.3)"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = Math.ceil((s.x - 3.4) / 1.7); i * 1.7 <= s.x + 6; i++) { const X = ex(i * 1.7), Yt = ey(i * 1.7) + 17 + (i * 37 % 11); ctx.moveTo(X, Yt); ctx.lineTo(X + 7, Yt); } ctx.stroke();
      }
      /* Les instruments, posés dans le ciel : le flacon de réserve, la vitesse, le rythme, et le compte-tours avec la vitesse engagée. */
      function instruments() {
        // Le flacon de réserve.
        const r = s.res / RVE.reserve, fx = 14, fy = 110, alerte = s.rupture || r < 0.15, vif = alerte && !calme && Math.floor(tv * 4) % 2 === 0;
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.beginPath(); ctx.roundRect(6, 102, 150, 70, 12); ctx.fill();
        trait(ctx, 2); ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.clip(); ctx.fillStyle = s.rupture ? R : r > 0.5 ? G : r > 0.25 ? Y : O; ctx.fillRect(fx, fy + 54 - 44 * r, 24, 44 * r); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(fx + 3, fy + 12, 4, 40); ctx.restore();
        ctx.strokeStyle = vif ? R : C; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(fx, fy + 10, 24, 44, 6); ctx.stroke();
        ctx.fillStyle = vif ? R : C; ctx.beginPath(); ctx.roundRect(fx + 6, fy + 2, 12, 8, 2); ctx.fill(); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(fx + 4, fy - 2, 16, 5, 2); ctx.fill();
        texte(ctx, "RÉSERVE", 46, 116, 7.6, "rgba(255,251,242,.75)", "left"); texte(ctx, Math.round(r * 100) + " %", 46, 129, 13, s.rupture ? "#FFB59E" : C, "left");
        texte(ctx, kmh(s.v) + " km/h", 149, 121, 13.5, C, "right"); if (s.asp > 0.05) texte(ctx, "aspiration", 149, 134, 7.6, B, "right");
        // Le rythme : le niveau et l'avancée vers le suivant.
        const u = s.niveau >= RVE.niveaux ? 1 : (s.rt - s.niveau * RVE.palier) / RVE.palier, kN = calme ? 1 : 1 + Math.max(0, 0.25 - (tv - niveauT)) * 1.1;
        ctx.save(); ctx.translate(100, 154); ctx.scale(kN, kN);
        ctx.fillStyle = s.niveau ? "rgba(236,213,103,.96)" : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.roundRect(-46, -11, 92, 22, 11); ctx.fill();
        texte(ctx, s.niveau ? "Rythme ×" + String(Math.round((1 + RVE.prime * s.niveau) * 10) / 10).replace(".", ",") : "Rythme", 0, -1.5, 10.4, s.niveau ? N : "rgba(255,251,242,.7)");
        ctx.fillStyle = s.niveau ? "rgba(38,7,109,.25)" : "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(-34, 5.5, 68, 2.6, 1.3); ctx.fill(); ctx.fillStyle = s.niveau ? N : Y; ctx.beginPath(); ctx.roundRect(-34, 5.5, Math.max(1.5, 68 * borne(u, 0, 1)), 2.6, 1.3); ctx.fill();
        ctx.restore();
        // Le combo : la chaîne de beaux gestes, et le temps qu'il reste pour l'allonger.
        if (s.combo > 0) { const kC = calme ? 1 : 1 + Math.max(0, 0.22 - (tv - comboT)) * 1.6;
          ctx.save(); ctx.translate(81, 192); ctx.scale(kC, kC); ctx.fillStyle = O; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-58, -13, 116, 26, 13); ctx.fill(); ctx.strokeStyle = C; ctx.stroke();
          texte(ctx, "COMBO ×" + s.combo, 0, -2, 12.5, C); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.roundRect(-44, 7, 88, 2.8, 1.4); ctx.fill(); ctx.fillStyle = s.comboT < 3 ? Y : C; ctx.beginPath(); ctx.roundRect(-44, 7, Math.max(1.5, 88 * s.comboT / RVE.comboDelai), 2.8, 1.4); ctx.fill(); ctx.restore(); }
        if (gesteA && tv - gesteA.n < 1.4 && !clos) pastille(gesteA.t, 81, 218, 9.4, gesteA.ok ? "rgba(255,251,242,.95)" : "rgba(13,2,40,.8)", gesteA.ok ? N : "#FFB59E", calme ? 1 : 1 + Math.max(0, 0.14 - (tv - gesteA.n)) * 1.5);
        // Le compte-tours : la cadence de pédalage, la plage verte, et la vitesse engagée au centre.
        const cx = 276, cy = 176, R0 = 50, A0 = Math.PI * 160 / 180, AT = Math.PI * 220 / 180, CM = 150, ang = c => A0 + AT * borne(c, 0, CM) / CM;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.beginPath(); ctx.arc(cx, cy, R0 + 12, 0, 6.3); ctx.fill();
        if (!calme && gesteA && gesteA.ok && tv - gesteA.n < 0.35) { const u = (tv - gesteA.n) / 0.35; ctx.strokeStyle = "rgba(95,224,168," + (1 - u) + ")"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, R0 + 12 + u * 10, 0, 6.3); ctx.stroke(); }
        const arc = (c0, c1, coul, w) => { ctx.strokeStyle = coul; ctx.lineWidth = w; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(cx, cy, R0, ang(c0), ang(c1)); ctx.stroke(); };
        const cad = s.cad, tourne = s.pedale && s.coupe <= 0, vert = cad >= RVE.vert[0] && cad <= RVE.vert[1];
        arc(0, RVE.vert[0] - 1, "rgba(236,119,57,.6)", 8); arc(RVE.vert[0], RVE.vert[1], tourne && vert ? "#5FE0A8" : G, 11); arc(RVE.vert[1] + 1, CM, "rgba(216,64,43,.7)", 8);
        for (let c = 0; c <= CM; c += 15) { const a = ang(c), l = c % 30 ? 4 : 7; ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R0 - 8), cy + Math.sin(a) * (R0 - 8)); ctx.lineTo(cx + Math.cos(a) * (R0 - 8 - l), cy + Math.sin(a) * (R0 - 8 - l)); ctx.stroke(); }
        texte(ctx, "en force", cx - 37, cy + 37, 6.6, "rgba(236,119,57,.95)"); texte(ctx, "dans le vide", cx + 34, cy + 37, 6.6, "rgba(255,160,140,.95)");
        const an = ang(cad), tremble = !calme && cad > CM - 12 ? Math.sin(tv * 60) * 0.03 : 0;
        ctx.strokeStyle = tourne ? (vert ? C : Y) : "rgba(255,251,242,.5)"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an + tremble) * 20, cy + Math.sin(an + tremble) * 20); ctx.lineTo(cx + Math.cos(an + tremble) * (R0 - 4), cy + Math.sin(an + tremble) * (R0 - 4)); ctx.stroke();
        // Au centre : la vitesse engagée, en grand.
        const kV = calme ? 1 : 1 + Math.max(0, 0.18 - (tv - clac)) * 1.6;
        ctx.save(); ctx.translate(cx, cy - 2); ctx.scale(kV, kV); ctx.fillStyle = tv - clac < 0.2 ? Y : C; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.3); ctx.fill(); texte(ctx, String(s.vit + 1), 0, 1, 22, N); ctx.restore();
        texte(ctx, Math.round(cad) + " tr/min", cx, cy + 25, 9, tourne ? (vert ? "#8FF0C4" : Y) : "rgba(255,251,242,.6)");
        // La consigne de changement : une flèche qui bat, du côté où glisser.
        const sens = !tourne && !(s.pedale && s.coupe > 0) ? 0 : cad > RVE.vert[1] && s.vit < NV - 1 ? 1 : cad < RVE.vert[0] && s.vit > 0 && s.t > 1.2 ? -1 : 0;
        if (sens && s.phase === "course" && !clos) { const bat = calme ? 0 : Math.sin(tv * 10) * 3, yy = cy + R0 + 27 - sens * bat; ctx.fillStyle = Y; trait(ctx, 2.2); ctx.beginPath(); ctx.moveTo(cx, yy - sens * 11); ctx.lineTo(cx + 14, yy + sens * 7); ctx.lineTo(cx - 14, yy + sens * 7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        return sens;
      }
      /* Le pupitre : la consigne du moment, et les huit vitesses. */
      function pupitre(sens) {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, VE_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const vert = s.pedale && s.cad >= RVE.vert[0] && s.cad <= RVE.vert[1], haut = tactile ? "glissez vers le haut" : clavier ? "flèche haut" : "glissez vers le haut", bas = tactile ? "glissez vers le bas" : clavier ? "flèche bas" : "glissez vers le bas";
        let t, coul = C;
        if (clos) { t = "Chrono tombé : étape terminée"; coul = Y; }
        else if (s.phase === "fiche") { t = "Le chrono partira à votre premier appui"; }
        else if (s.pied > 0) { t = "Pied à terre : braquet trop gros, on repart sur la 1"; coul = "#FFB59E"; }
        else if (s.rupture) { t = s.pente < -0.02 ? "Rupture de stock : relâchez, la réserve se refait" : "Rupture de stock : tenez bon jusqu'à la descente"; coul = "#FFB59E"; }
        else if (!s.pedale) { t = s.aero ? (s.pente < -0.02 ? "Position aéro : la réserve se refait" : "Roue libre… appuyez pour relancer") : s.t < 3 ? (tactile ? "Appuyez et tenez pour pédaler" : "Tenez Espace ou le clic pour pédaler") : "Appuyez et tenez pour pédaler"; coul = s.aero && s.pente < -0.02 ? "#8FF0C4" : Y; }
        else if (sens > 0) { t = "Ça mouline : vitesse plus dure, " + haut; coul = Y; }
        else if (sens < 0) { t = "Ça force : vitesse plus facile, " + bas; coul = Y; }
        else if (s.pente < -0.035 && s.v > 9) { t = "Vraie descente : relâchez pour récupérer"; coul = "#8FF0C4"; }
        else if (vert) { t = s.asp > 0.15 ? "Dans la roue : l'aspiration vous porte" : s.niveau >= RVE.niveaux ? "Rythme au sommet : ne changez rien !" : "Dans le vert : le rythme monte"; coul = "#8FF0C4"; }
        else t = "Gardez l'aiguille dans le vert";
        texte(ctx, t, 180, BAS + 17, 11.4, coul);
        // Les huit vitesses : un pignon par case, de plus en plus petit ; la case engagée est dorée.
        const L = 33, GP = 5, x0 = 180 - (NV * L + (NV - 1) * GP) / 2, yb = BAS + 32;
        for (let i = 0; i < NV; i++) { const x = x0 + i * (L + GP), ici = i === s.vit, k = ici && !calme ? 1 + Math.max(0, 0.18 - (tv - clac)) * 1.2 : 1;
          ctx.save(); ctx.translate(x + L / 2, yb + 17); ctx.scale(k, k);
          ctx.fillStyle = ici ? Y : "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(-L / 2, -17, L, 34, 8); ctx.fill(); if (ici) { trait(ctx, 2); ctx.strokeStyle = C; ctx.stroke(); }
          const rp = 9.2 - i * 0.92; ctx.strokeStyle = ici ? N : "rgba(255,251,242,.55)"; ctx.lineWidth = 2; ctx.setLineDash([2.2, 1.6]); ctx.beginPath(); ctx.arc(-6, 0, rp, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
          texte(ctx, String(i + 1), 9, 1, 14, ici ? N : "rgba(255,251,242,.75)"); ctx.restore(); }
        texte(ctx, "▼ plus facile", x0 - 2, yb + 49, 8.6, sens < 0 ? Y : "rgba(255,251,242,.6)", "left"); texte(ctx, "plus dur ▲", x0 + NV * L + (NV - 1) * GP + 2, yb + 49, 8.6, sens > 0 ? Y : "rgba(255,251,242,.6)", "right");
        texte(ctx, tactile ? "doigt posé : on pédale" : "Espace ou clic tenu : on pédale", 180, yb + 49, 8, "rgba(255,251,242,.5)");
      }
      /* La fiche du départ, chrono en pause : l'étape en quatre vignettes, un pictogramme et deux mots chacune. */
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 70, GT = 8, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 222, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, VE_H - 39);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(14, 128, 332, 282, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 128, 332, 48, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "TOURNÉE DE LIVRAISON · " + Math.round(duree) + " S DE CHRONO", 180, 142, 9, Y); texte(ctx, "L'échappée du préparatoire", 180, 160, 16.5, C);
        texte(ctx, "Livrez les " + VE_SITES + " sites, l'aiguille du compte-tours dans le vert,", 180, 192, 10.2, N); texte(ctx, "et enchaînez les beaux gestes pour faire grimper le combo.", 180, 205, 10.2, N);
        const doigt = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const fleche = (x, y, dy, coul) => { ctx.strokeStyle = coul; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x, y - dy); ctx.lineTo(x, y + dy); ctx.moveTo(x - 6, y + dy - Math.sign(dy) * 6); ctx.lineTo(x, y + dy); ctx.lineTo(x + 6, y + dy - Math.sign(dy) * 6); ctx.stroke(); };
        const cadran = (x, y, c) => { ctx.lineCap = "butt"; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(236,119,57,.8)"; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI, Math.PI * 1.38); ctx.stroke(); ctx.strokeStyle = G; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI * 1.38, Math.PI * 1.66); ctx.stroke(); ctx.strokeStyle = "rgba(216,64,43,.8)"; ctx.beginPath(); ctx.arc(x, y, 15, Math.PI * 1.66, Math.PI * 2); ctx.stroke(); const a = Math.PI * (1 + c); trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.3); ctx.fill(); };
        const pedalier = (x, y) => { trait(ctx, 2); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.3); ctx.fill(); ctx.stroke(); const a = calme ? 0.6 : tv * 5; trait(ctx, 2.8); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.stroke(); ctx.fillStyle = O; for (const q of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + q * Math.cos(a) * 14 - 5, y + q * Math.sin(a) * 14 - 2, 10, 4, 2); ctx.fill(); } };
        const TITRES = ["Appuyer", "Glisser ↑", "Glisser ↓", "Relâcher"], SOUS = ["et tenir : on pédale", "ça mouline : plus dur", "ça force : plus facile", "en descente : on récupère"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { pedalier(cx - 6, YT + 30); doigt(cx + 20, YT + 58, true); }
          else if (i === 1) { cadran(cx - 12, YT + 38, 0.88); fleche(cx + 20, YT + 30, -13, O); doigt(cx + 20, YT + 58, true); }
          else if (i === 2) { cadran(cx - 12, YT + 38, 0.16); fleche(cx + 20, YT + 30, 13, O); doigt(cx + 20, YT + 14, true); }
          else { ctx.strokeStyle = B; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + 10, YT + 24); ctx.lineTo(x + LT - 10, YT + 48); ctx.stroke(); trait(ctx, 2); ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.roundRect(cx - 7, YT + 8, 13, 22, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(cx - 5.5, YT + 16, 10, 12.5, 2.5); ctx.fill(); texte(ctx, "+", cx + 15, YT + 16, 13, G); doigt(cx + 20, YT + 58, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 10.6, N);
          const mots = SOUS[i].split(" : "); texte(ctx, mots[0], cx, YT + HT + 24, 7.4, "rgba(38,7,109,.78)"); texte(ctx, mots[1], cx, YT + HT + 33.5, 7.4, "rgba(38,7,109,.78)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        texte(ctx, tactile ? "" : "Au clavier : Espace tenu pour pédaler, flèches haut et bas pour les vitesses.", 180, 346, 7.8, "rgba(38,7,109,.7)");
        // L'invitation : le chrono part au premier appui.
        const pret = s.tp >= RVE.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 30, 15); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 381.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      function dessiner(dt) {
        tv += dt;
        // Les évènements de l'étape : sommets, dépassements, pied à terre, rupture de stock.
        for (; vuJ < s.journal.length; vuJ++) { const e = s.journal[vuJ];
          if (e.type === "col") { vib("bravo"); joie = tv; annoncer((e.genre === "site" ? "Livré à " + e.nom : e.nom) + " : +" + e.pts, G, C); if (!calme) confettis(30); if (e.genre === "site") colis.push({ t: tv, wx: e.x + 1 }); }
          else if (e.type === "geste") { vib(e.n >= 5 ? "bravo" : "coup"); comboT = tv; gesteA = { t: e.nom + " +" + e.pts, n: tv, ok: true }; }
          else if (e.type === "faute") { gesteA = { t: "Combo perdu : " + e.nom, n: tv, ok: false }; }
          else if (e.type === "double") { vib("ok"); annoncer("Collègue doublé : +" + e.pts, "rgba(255,251,242,.96)", N); }
          else if (e.type === "pied") { vib("rate"); secousse = tv; annoncer("Pied à terre !", R, C); }
          else if (e.type === "rupture") { vib("rate"); annoncer("Rupture de stock !", R, C); } }
        if (s.niveau !== vuNiv) { if (s.niveau > vuNiv) { vib("coup"); niveauT = tv; } vuNiv = s.niveau; }
        // La posture : couché sur le vélo en roue libre rapide, en danseuse quand ça force ou au démarrage.
        const force = s.pedale && s.pied <= 0 && s.cad < 62 && (s.pente > 0.03 || s.v < 3);
        aero += ((s.aero ? 1 : 0) - aero) * Math.min(1, 7 * dt); danse += ((force ? 1 : 0) - danse) * Math.min(1, 6 * dt);
        roule += (s.x - vuX) / 0.34; vuX = s.x;
        // Le tracé nerveux se sent : sur une crête prise vite, le vélo s'allège et décolle un peu ; un pied à terre secoue l'image.
        const courbe = (penteVelo(s.x + 1.5) - penteVelo(s.x - 1.5)) / 3, leve = calme ? 0 : borne((s.v * s.v * -courbe - 0.5) * 7, 0, 10);
        saut += (leve - saut) * Math.min(1, (leve > saut ? 9 : 5) * dt);
        const choc = !calme && tv - secousse < 0.3 ? (0.3 - (tv - secousse)) / 0.3 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.4 * choc, Math.cos(tv * 75) * 2 * choc);
        decor();
        // La neige qui tombe, emportée par la vitesse.
        if (!calme) { if (flocons.length < 26 && Math.random() < dt * 14) flocons.push({ x: Math.random() * (W + 120), y: HAUT - 4, vy: 26 + Math.random() * 24, r: 0.9 + Math.random() * 1.3, ph: Math.random() * 6.3 });
          ctx.fillStyle = "rgba(255,251,242,.85)"; for (let i = flocons.length - 1; i >= 0; i--) { const f = flocons[i]; f.y += f.vy * dt; f.x += (Math.sin(tv * 1.7 + f.ph) * 8 - s.v * 9) * dt; if (f.y > BAS - 6 || f.x < -6) { flocons.splice(i, 1); continue; } ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.fill(); } }
        // Les collègues de l'échappée, puis le joueur.
        for (const o of s.autres) { const X = ex(o.x); if (X < -50 || X > W + 50) continue; coureur(X, ey(o.x), inclin(o.x), { tour: calme ? 0.1 + o.i * 0.13 : tv * 1.25 + o.i * 0.37, rot: o.x / 0.34, aero: 0, danse: penteVelo(o.x) > 0.08 ? 0.8 : 0, pied: false, joie: false, mine: o.passe ? "calme" : "effort", vit: 3, vite: borne((o.v - 6) / 8, 0, 1), maillot: COLLEGUES[o.i][0], casque: COLLEGUES[o.i][1], cadre: C, logo: false }); }
        const fete = tv - joie < 1.1, mine = s.rupture ? "vide" : fete ? "joie" : s.pedale && (s.forme < 0.95 || danse > 0.4 || s.pente > 0.05) ? "effort" : "calme";
        // L'aspiration : des filets d'air autour du coureur. Le rythme : une auréole dorée sous les roues, de plus en plus vive.
        if (s.niveau >= 2) { const gl = ctx.createRadialGradient(XR + 4, YR - 14, 4, XR + 4, YR - 14, 58); gl.addColorStop(0, "rgba(236,213,103," + (0.12 + 0.05 * s.niveau) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(XR + 4, YR - 14, 58, 0, 6.3); ctx.fill(); }
        coureur(XR, YR, inclin(s.x), { tour: s.tour, rot: roule, aero, danse, pied: s.pied > 0, joie: fete && !s.aero, mine, vit: s.vit, vite: borne((s.v - 6) / 8, 0, 1), maillot: V, casque: Y, cadre: R, logo: true, saut, sac: VE_SITES - s.livraisons });
        // Une livraison : la préparation quitte le sac et vole jusqu'à l'équipe du site.
        for (let i = colis.length - 1; i >= 0; i--) { const q = colis[i], u = (tv - q.t) / 0.75; if (u >= 1) { colis.splice(i, 1); continue; }
          const x1 = ex(q.wx), y1 = ey(q.wx) - 34, x = lerp(XR - 12, x1, u), y = lerp(YR - 62, y1, u) - Math.sin(u * Math.PI) * 46;
          ctx.save(); ctx.translate(x, y); ctx.rotate(calme ? 0 : u * 7); trait(ctx, 1.6); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-7, -5.5, 14, 11, 2.4); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(-7, -5.5, 14, 3); ctx.fillStyle = G; ctx.fillRect(-3.2, 0.4, 6.4, 2); ctx.fillRect(-1, -1.8, 2, 6.4); ctx.restore(); }
        if (!calme) {
          const a = inclin(s.x);
          if (s.v > 9 || s.asp > 0.15) { const n = s.asp > 0.15 ? 6 : 4, f = Math.min(0.6, (s.v - 6) * 0.05 + s.asp * 0.4); ctx.strokeStyle = s.asp > 0.15 ? "rgba(143,199,232," + f + ")" : "rgba(255,251,242," + f + ")"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < n; i++) { const yy = YR - 14 - i * 11 - ((tv * 50 + i * 17) % 9), xx = XR - 34 - ((tv * 260 + i * 53) % 60); ctx.moveTo(xx, yy + Math.tan(a) * (XR - xx)); ctx.lineTo(xx - 12 - s.v, yy + Math.tan(a) * (XR - xx + 12 + s.v)); } ctx.stroke(); }
          // La neige soulevée par la roue arrière, la sueur quand la réserve baisse, l'étincelle du dérailleur.
          if (s.v > 4 && poudre.length < 24 && Math.random() < dt * s.v * 2.2) poudre.push({ x: XR - 26, y: YR - 2 + Math.sin(a) * 26, vx: -20 - Math.random() * 30, vy: -14 - Math.random() * 26, t: 0, r: 1.2 + Math.random() * 1.8 });
          for (let i = poudre.length - 1; i >= 0; i--) { const q = poudre[i]; q.t += dt; if (q.t > 0.5) { poudre.splice(i, 1); continue; } q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,251,242," + (0.8 * (1 - q.t / 0.5)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); }
          if (s.pedale && s.forme < 0.9 && gouttes.length < 10 && Math.random() < dt * 9 * (1.1 - s.forme)) gouttes.push({ x: XR + 14, y: YR - 70, vx: -30 - s.v * 4, vy: -16, t: 0 });
          for (let i = gouttes.length - 1; i >= 0; i--) { const q = gouttes[i]; q.t += dt; if (q.t > 0.6) { gouttes.splice(i, 1); continue; } q.vy += 240 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(143,199,232," + (1 - q.t / 0.6) + ")"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 1.5, 2.4, 0, 0, 6.3); ctx.fill(); }
          if (tv - clac < 0.22) { const u = (tv - clac) / 0.22; ctx.strokeStyle = "rgba(236,213,103," + (1 - u) + ")"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 6; i++) { const b = i * 1.05 + 0.3; ctx.moveTo(XR - 19 + Math.cos(b) * (4 + u * 5), YR - 15 + Math.sin(b) * (4 + u * 5)); ctx.lineTo(XR - 19 + Math.cos(b) * (8 + u * 9), YR - 15 + Math.sin(b) * (8 + u * 9)); } ctx.stroke(); }
        }
        // Les confettis d'un sommet : une pluie de gélules.
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
        { const d = ((s.x * S * 1.35) % LF + LF) % LF; ctx.drawImage(DEVANT, -d, BAS - 34, LF, 40); if (d > LF - W) ctx.drawImage(DEVANT, LF - d, BAS - 34, LF, 40); }
        ctx.restore();
        const sens = instruments();
        // Les annonces : la dernière en grand, sous le compte-tours.
        if (!clos) { const a = annonces[annonces.length - 1]; if (a && tv - a.n < 1.7) pastille(a.t, 180, 262, 13.5, a.fond, a.coul, calme ? 1 : 1 + Math.max(0, 0.16 - (tv - a.n)) * 1.8); }
        profil();
        if (s.phase === "fiche" && !clos) fiche();
        pupitre(sens);
        const note = noteVelo(s), pts = Math.round(s.pts);
        bandeau(ctx, pts + " pts · " + Math.round(s.x) + " m · " + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 190, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 230, 40, Y); texte(ctx, pts + (pts > 1 ? " points" : " point") + " · " + Math.round(s.x) + " m", 180, 272, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasVelo(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteVelo(s), brut = brutVelo(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), fois = "×" + String(Math.round((1 + RVE.prime * s.niveauMax) * 10) / 10).replace(".", ",");
            const bilan = Math.round(s.x) + " m d'étape en " + Math.round(duree) + " s, " + pl(s.livraisons, "site livré", "sites livrés") + " sur " + VE_SITES + ", " + pl(s.cols, "sommet franchi", "sommets franchis") + ", meilleur combo ×" + s.comboMax + " (" + pl(s.gestes, "beau geste", "beaux gestes") + "), " + pl(s.doubles, "collègue doublé", "collègues doublés") + ", " + Math.round(100 * s.vertT / Math.max(1, s.t)) + " % du temps dans le vert, meilleur rythme " + fois + ", pointe à " + kmh(s.vmax) + " km/h" + (s.ruptures ? ", " + pl(s.ruptures, "rupture de stock", "ruptures de stock") : "") + (s.pieds ? ", " + pl(s.pieds, "pied à terre", "pieds à terre") : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un point par mètre, multiplié par le rythme tenu dans le vert, plus les primes des sommets, des livraisons, des collègues doublés et des combos ; barème progressif, 10 sur 10 à partir de " + RVE.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, distance, sites livrés, meilleur combo.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [Math.round(s.x) + " m", "d'étape"], [s.livraisons + "/" + VE_SITES, s.livraisons > 1 ? "sites livrés" : "site livré"], ["×" + s.comboMax, "meilleur combo"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.velo = velo;
    Object.assign(api._coeur, { REGL_VELO: RVE, VE: { PAS: VE_PAS, TR: VE_TR, LONG: VE_LONG, SOMMETS: VE_SOMMETS, SITES: VE_SITES, COLLEGUES: VE_COLLEGUES }, creerVelo, pasVelo, appuiVelo, relacheVelo, vitesseVelo, penteVelo, altVelo, cadenceVelo, rendementVelo, forceVelo, formeVelo, resisteVelo, noteVelo, brutVelo });
  }
  /* ----- Fin [velo] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
