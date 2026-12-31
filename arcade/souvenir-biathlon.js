/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le biathlon de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.biathlon(TERRAIN) rend un jeu neuf { biathlon(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-terrains.js). */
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
  root.PharmacoSouvenir_biathlon = 1;
  root.PharmacoSouvenirCopies.biathlon = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [biathlon] : le biathlon ----- */
  // Le biathlon du préparatoire. Une course vue de profil, au pas de patineur, en trois boucles : départ, tir couché, deuxième boucle,
  // tir debout, dernière boucle jusqu'à l'arrivée (demande du pharmacien, 9 décembre). Le chrono de course tourne du premier appui à la
  // ligne d'arrivée, tir compris, comme en vrai ; une barrière horaire (la durée annoncée) arrête la course et la classe telle quelle.
  // Le ski : chaque toucher est une poussée (une jambe, puis l'autre, avec les deux bâtons). Une poussée donnée au bon moment, quand la
  // glisse de la précédente s'achève, rend tout son élan ; trop tôt, elle se perd dans la neige ; trop tard, on a déjà ralenti. Le bon
  // rythme est plus serré dans les côtes, plus ample sur le plat ; en vraie descente, on lâche tout : position de recherche de vitesse,
  // et le pouls retombe. Chaque poussée fait monter le pouls ; au-delà du seuil, dans le rouge, les jambes ne rendent plus.
  // Le tir : cinq bouchons noirs à sceller par séance, avec la carabine à bouchons, sous un compte à rebours. Doigt posé : on bloque sa
  // respiration (la mire ne respire plus, mais l'apnée ne dure pas) ; glisser : on guide la mire ; relâcher : le coup part. La mire tremble
  // à chaque battement du cœur (le pouls de la course se paie au tir, il retombe si l'on attend, mais le compte à rebours presse),
  // le vent la pousse ; debout, le corps oscille en plus : la cible est plus grande, mais la mire danse bien davantage.
  // Chaque bouchon manqué coûte un anneau de pénalité, à skier aussitôt (règle du sprint) : la faute se paie en temps de course.
  // Le classement : un capital de points (la distance parcourue, le temps gagné sur la barrière, les bouchons scellés, les combos).
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-biathlon.js) : ils fixent la difficulté. Unités réelles (m, s, m/s, pulsations/min).
    // La glisse : g : pesanteur ; mu : frottement des skis sur la neige ; air, airSchuss : traînée (par kg) debout et en position de recherche
    //  de vitesse ; schussV, schussT : vitesse et temps sans poussée à partir desquels le skieur se met en boule ; elan : gain de vitesse
    //  d'une poussée parfaite à l'arrêt, divisé par (1 + v / v0) et annulé à vlim (au-delà, pousser ne sert plus) ;
    //  cycle : durée du bon rythme sur le plat, raccourcie de cyclePente par unité de pente (bornée de cycleMin à cycleMax) ;
    //  fen : fenêtre de la poussée parfaite (en part du cycle depuis la précédente) ; tot : en deçà, poussée précipitée (qTot, puis qMin) ;
    //  lache : part du cycle au-delà de laquelle la série de poussées parfaites s'éteint.
    // Le pouls : repos ; kPoussee : battements ajoutés par poussée, majorés de kMontee par unité de pente ; tau : temps de retour vers le
    //  repos (tauTir : au pas de tir, immobile) ; dur : seuil au-delà duquel les jambes rendent moins (jusqu'à effMin, à max) ; rouge : entrée dans le rouge (faute), sortie
    //  rougeSortie plus bas.
    // Le stand : frein : décélération (chasse-neige) avant le pas de tir ; pose : temps pour se mettre en position ; releve : pour repartir ;
    //  anneau : longueur d'un anneau de pénalité (m).
    // Le tir (repère de la cible : unités de la plaque, cibles espacées de 20) : par séance, duree du compte à rebours, r : rayon du bouchon,
    //  souffle : ampleur de la respiration, tremble : à-coup de chaque battement (par 100 pulsations au-dessus de 75), roulis : oscillation
    //  du corps (roulisT : sa période propre), vent : poussée du vent ; fb : fréquence de la respiration ; apnee : part du souffle qui reste en apnée, apneeT : temps pour
    //  la bloquer ; hypoxie : durée d'apnée sans peine, hypoxieK : tremblement ajouté par seconde au-delà ; rearme : temps entre deux coups ;
    //  recul : relèvement de la mire au départ du coup ; ecart : erreur de placement sur la cible suivante.
    // Les points : kD par mètre de piste (hors anneaux) ; kT par seconde d'avance sur la barrière, à l'arrivée ; gTouche, gCentre : bouchon
    //  scellé, plus la précision ; les combos (demande du pharmacien, 9 décembre) : chaque beau geste rapporte sa base plus comboPlus par
    //  geste déjà enchaîné (jusqu'à comboMax) ; la chaîne s'éteint après comboDelai secondes sans beau geste, ou sur une faute (bouchon
    //  manqué, entrée dans le rouge). Les beaux gestes : gGlisse (glisseN poussées parfaites d'affilée), gSchuss (une vraie descente en
    //  position de recherche de vitesse pour la part « abri » du temps), gCalme (entrée au pas de tir sous « calme » pulsations), le bouchon
    //  scellé, gMouche (en plein centre, à moins de « mouche » du rayon), gSansFaute (cinq sur cinq) ; et, demande du pharmacien du 9 décembre
    //  (davantage de combos) : gSommet (un sommet franchi sur sommetN poussées parfaites d'affilée au moins), gEclair (un bouchon scellé moins
    //  de « eclair » secondes après le coup précédent), gBattement (un coup parti entre deux battements du cœur, dans la part « battement »
    //  du cycle cardiaque : la mire y est calme), gSprint (la ligne franchie sur sprintN poussées parfaites d'affilée).
    //  seuils : points des dix notes ; plafond : borne du score brut.
    // La fiche du départ : chrono en pause, il part au premier appui (pas avant ficheMin, d'office après ficheMax).
    const RBI = { g: 9.81, mu: 0.03, air: 0.004, airSchuss: 0.0022, schussV: 5, schussT: 0.6, elan: 1.8, v0: 4, vlim: 14,
      cycle: 0.8, cyclePente: 2.4, cycleMin: 0.5, cycleMax: 1.1, fen: [0.85, 1.15], tot: 1.5, qMin: 0.1, lache: 1.7,
      repos: 70, kPoussee: 7, kMontee: 3, tau: 10, tauTir: 18, dur: 178, max: 205, effMin: 0.7, rouge: 188, rougeSortie: 178,
      frein: 4, pose: 1.2, releve: 0.9, anneau: 20,
      seances: [{ nom: "couché", duree: 20, r: 4.2, souffle: 3, tremble: 5, roulis: 1, roulisT: 0.7, vent: 0.8 }, { nom: "debout", duree: 22, r: 6, souffle: 5, tremble: 9, roulis: 4.5, roulisT: 0.4, vent: 2.4 }],
      fb: 0.28, apnee: 0.15, apneeT: 0.6, hypoxie: 3, hypoxieK: 0.8, rearme: 0.45, recul: 2.5, ecart: 2,
      kD: 1, kT: 12, gTouche: 25, gCentre: 15, mouche: 0.3, gMouche: 10, gGlisse: 6, glisseN: 8, gSchuss: 6, abri: 0.7, gCalme: 10, calme: 150, gSansFaute: 40, gSommet: 8, sommetN: 3, gEclair: 6, eclair: 1.8, gBattement: 4, battement: [0.45, 0.95], gSprint: 12, sprintN: 4,
      comboDelai: 10, comboPlus: 3, comboMax: 12,
      seuils: [150, 400, 650, 900, 1150, 1400, 1700, 2000, 2300, 2600], plafond: 4500, ficheMin: 0.8, ficheMax: 12 };
    const BI_PAS = 1 / 120, BI_LISSE = 3, BI_CIBLES = 5, BI_ESP = 20;
    // Le parcours : trois boucles de [longueur (m), pente (%), nom du sommet]. Les deux premières finissent au pas de tir, la troisième à l'arrivée.
    const BI_BOUCLES = TERRAIN.boucles;
    const BI_TR = [], BI_FINS = [];
    { let x = 0; BI_BOUCLES.forEach((b, i) => { for (const e of b) { BI_TR.push({ x0: x, x1: x + e[0], p: e[1] / 100, nom: e[2] || "", boucle: i }); x += e[0]; } BI_FINS.push(x); }); }
    const BI_LONG = BI_FINS[2], BI_STANDS = [BI_FINS[0], BI_FINS[1]], BI_SOMMETS = BI_TR.filter(k => k.nom).map(k => ({ x: k.x1, nom: k.nom }));
    const biDoux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
    const tronconBi = x => { let i = 0; while (i < BI_TR.length - 1 && x >= BI_TR[i].x1) i++; return i; };
    const penteBi = x => {
      const i = tronconBi(x), k = BI_TR[i];
      if (i > 0 && x - k.x0 < BI_LISSE) { const a = BI_TR[i - 1].p; return a + (k.p - a) * biDoux(0.5 + (x - k.x0) / (2 * BI_LISSE)); }
      if (i < BI_TR.length - 1 && k.x1 - x < BI_LISSE) { const b = BI_TR[i + 1].p; return k.p + (b - k.p) * biDoux(0.5 - (k.x1 - x) / (2 * BI_LISSE)); }
      return x < 0 || x > BI_LONG ? 0 : k.p;
    };
    // L'altitude (m), par pas d'un demi-mètre, de 20 m avant le départ jusqu'à 30 m après l'arrivée.
    const BI_ALT = (() => { const T = [0]; for (let i = 1; i <= (BI_LONG + 50) * 2; i++) T.push(T[i - 1] + penteBi(-20 + (i - 0.5) / 2) / 2); const z = T[40]; return T.map(a => a - z); })();
    const altBi = x => { const u = borne((x + 20) * 2, 0, BI_ALT.length - 1.001), i = Math.floor(u); return BI_ALT[i] + (BI_ALT[i + 1] - BI_ALT[i]) * (u - i); };
    // Les cibles d'une séance : cinq bouchons sur une ligne, centrés.
    const BI_X = [0, 1, 2, 3, 4].map(i => (i - 2) * BI_ESP);
    // Un tirage pseudo-aléatoire propre à la partie, toujours le même départ : vent et oscillations sont les mêmes pour tous les joueurs.
    const biAlea = s => { s.graine = (s.graine * 1103515245 + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
    const biGauss = s => (biAlea(s) + biAlea(s) + biAlea(s) + biAlea(s) - 2) * 1.732;
    const creerBiathlon = () => ({ t: 0, acc: 0, tp: 0, D: 0, phase: "fiche", etape: 0, x: 0, d: 0, v: 0, pouls: RBI.repos + 30, c: 9, cote: 0, schuss: false, chasse: false, minuteur: 0,
      poussees: 0, parfaites: 0, serie: 0, serieMax: 0, sommet: 0, cols: 0, derniere: null, desc: null, rouge: false, rouges: 0, eff: 1,
      pen: 0, penFait: 0, anneaux: 0, anneauxFaits: 0, st: null, seancesFaites: [], touches: 0, mouches: 0, inter: [],
      pts: 0, ptsDist: 0, ptsTemps: 0, combo: 0, comboMax: 0, comboT: 0, comboPts: 0, gestes: 0, vmax: 0, poulsMax: 0,
      graine: 20261209, arrivee: false, tA: 0, journal: [], fini: false });
    const cycleBi = s => borne(RBI.cycle - RBI.cyclePente * (s.pen > 0 ? 0 : penteBi(s.x)), RBI.cycleMin, RBI.cycleMax);
    const qualiteBi = u => u >= RBI.fen[0] ? 1 : Math.max(RBI.qMin, Math.pow(Math.max(0, u) / RBI.fen[0], RBI.tot));
    const effBi = p => p <= RBI.dur ? 1 : Math.max(RBI.effMin, 1 - (1 - RBI.effMin) * (p - RBI.dur) / (RBI.max - RBI.dur));
    const gesteBi = (s, nom, base) => { s.combo++; s.comboT = RBI.comboDelai; s.comboMax = Math.max(s.comboMax, s.combo); s.gestes++; const g = base + RBI.comboPlus * (Math.min(s.combo, RBI.comboMax) - 1); s.pts += g; s.comboPts += g; s.journal.push({ t: s.t, type: "geste", nom, pts: g, n: s.combo }); return g; };
    const fauteBi = (s, nom) => { if (s.combo > 1) s.journal.push({ t: s.t, type: "faute", nom, n: s.combo }); s.combo = 0; s.comboT = 0; };
    const partirBi = s => { if (s.phase === "fiche") { s.phase = "course"; s.tp = 0; } };
    // Une séance de tir : k = 0 couché, 1 debout. La mire part sous la première cible (la carabine se lève), un peu à côté.
    const seanceBi = (s, k) => {
      const q = { k, reste: RBI.seances[k].duree, tt: 0, cible: 0, res: [], A: { x: BI_X[0] + biGauss(s) * RBI.ecart, y: 6 + biAlea(s) * 3 }, apnee: false, ta: 0, damp: 0, arme: 0,
        phb: biAlea(s) * 6.28, phh: 0, ou: { x: 0, y: 0 }, sw: { x: 0, y: 0 }, R: { x: 0, y: 0 }, vent: k ? -1 : 1, ventF: 0, tirs: 0, dernier: -9, fin: "" };
      q.R = { x: q.A.x, y: q.A.y }; return q;
    };
    // Le joueur touche l'écran (ou enfonce Espace) : en course, une poussée ; au tir, il bloque sa respiration. Rend ce qui s'est passé.
    const appuiBiathlon = s => {
      if (s.fini) return null;
      if (s.phase === "fiche") { if (s.tp < RBI.ficheMin) return null; partirBi(s); }
      if (s.phase === "course") {
        const T = cycleBi(s), u = s.c / T, q = qualiteBi(u), parfaite = u >= RBI.fen[0] && u <= RBI.fen[1];
        const p = s.pen > 0 ? 0 : penteBi(s.x);
        s.eff = effBi(s.pouls);
        s.v += q * s.eff * RBI.elan / (1 + s.v / RBI.v0) * Math.max(0, 1 - s.v / RBI.vlim);
        s.pouls = Math.min(RBI.max, s.pouls + RBI.kPoussee * (1 + RBI.kMontee * Math.max(0, p)));
        s.c = 0; s.cote ^= 1; s.poussees++; s.schuss = false;
        s.derniere = { t: s.t, u, q, parfaite };
        if (parfaite) { s.parfaites++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); if (s.serie % RBI.glisseN === 0) gesteBi(s, "Glisse parfaite", RBI.gGlisse); }
        else s.serie = 0;
        return { type: "poussee", q, parfaite, u };
      }
      if (s.phase === "tir" && !s.st.apnee) { s.st.apnee = true; s.st.ta = 0; return { type: "apnee" }; }
      return null;
    };
    // Le joueur relâche : au tir, en apnée et réarmé, le coup part. Rend le coup, ou null.
    const relacheBiathlon = s => {
      if (s.fini || s.phase !== "tir" || !s.st.apnee) return null;
      const q = s.st, cfg = RBI.seances[q.k]; q.apnee = false; q.ta = 0;
      if (q.arme > 0) return { type: "arme" };
      const i = q.cible, dx = q.R.x - BI_X[i], dy = q.R.y, d = Math.hypot(dx, dy), ok = d < cfg.r, e = d / cfg.r;
      const coup = { i, ok, e, dx, dy, t: s.t }; q.res.push(coup); q.tirs++;
      if (ok) {
        s.touches++; coup.pts = gesteBi(s, "Bouchon scellé", RBI.gTouche + Math.round(RBI.gCentre * (1 - e)));
        if (e < RBI.mouche) { s.mouches++; coup.mouche = true; gesteBi(s, "En plein centre", RBI.gMouche); }
        const f = q.phh % 1; if (f >= RBI.battement[0] && f <= RBI.battement[1]) { coup.battement = true; gesteBi(s, "Entre deux battements", RBI.gBattement); }
        if (q.dernier >= 0 && q.tt - q.dernier < RBI.eclair) { coup.eclair = true; gesteBi(s, "Tir éclair", RBI.gEclair); }
      } else fauteBi(s, "bouchon manqué");
      s.journal.push({ t: s.t, type: "tir", ok, i, e, k: q.k, mouche: !!coup.mouche });
      q.cible++; q.dernier = q.tt;
      if (q.cible >= BI_CIBLES) finSeanceBi(s, "");
      else { q.arme = RBI.rearme; q.A.x += BI_ESP + biGauss(s) * RBI.ecart * 0.5; q.A.y += -RBI.recul * (0.7 + 0.6 * biAlea(s)) + biGauss(s) * RBI.ecart * 0.3; }
      return { type: "tir", coup };
    };
    // Guider la mire (unités de la plaque) : le doigt qui glisse, ou les flèches.
    const viserBiathlon = (s, dx, dy) => { if (s.phase !== "tir" || s.fini) return; const q = s.st; q.A.x = borne(q.A.x + dx, -70, 70); q.A.y = borne(q.A.y + dy, -30, 30); };
    const finSeanceBi = (s, raison) => {
      const q = s.st, faits = q.res.filter(c => c.ok).length;
      while (q.res.length < BI_CIBLES) { q.res.push({ i: q.res.length, ok: false, e: 9, perdu: true }); }
      if (raison === "temps") { fauteBi(s, "temps écoulé"); }
      q.fin = raison || "fini"; q.apnee = false;
      if (faits === BI_CIBLES) gesteBi(s, "Cinq sur cinq", RBI.gSansFaute);
      const manques = BI_CIBLES - faits;
      s.seancesFaites.push({ k: q.k, touches: faits, temps: RBI.seances[q.k].duree - q.reste, raison: q.fin });
      s.journal.push({ t: s.t, type: "seance", k: q.k, touches: faits, manques, raison: q.fin });
      s.anneaux += manques; s.pen = manques * RBI.anneau; s.penFait = 0;
      s.phase = "releve"; s.minuteur = RBI.releve;
    };
    const majTirBi = (s, dt) => {
      const q = s.st, cfg = RBI.seances[q.k];
      q.reste -= dt; q.tt += dt; if (q.arme > 0) q.arme -= dt;
      q.damp += ((q.apnee ? 1 : 0) - q.damp) * Math.min(1, dt * 3 / RBI.apneeT);
      if (q.apnee) q.ta += dt;
      const hyp = q.apnee ? Math.max(0, q.ta - RBI.hypoxie) * RBI.hypoxieK : 0, amp = 1 + hyp;
      // La respiration, presque arrêtée en apnée.
      q.phb += dt * 6.2832 * RBI.fb * (1 - 0.85 * q.damp);
      const ab = cfg.souffle * (1 - (1 - RBI.apnee) * q.damp);
      const rx = ab * (q.k ? 0.45 : 0.2) * Math.sin(q.phb * 0.5 + 1), ry = ab * Math.sin(q.phb);
      // Le cœur : un à-coup à chaque battement.
      q.phh += dt * s.pouls / 60;
      const kick = Math.exp(-(q.phh % 1) / 0.09), T = cfg.tremble * Math.max(0, s.pouls - 75) / 100 * amp;
      // Le corps qui oscille (marche au hasard rappelée vers zéro).
      const k = Math.sqrt(2 * dt / cfg.roulisT);
      q.ou.x += -q.ou.x / cfg.roulisT * dt + cfg.roulis * k * biGauss(s); q.ou.y += -q.ou.y / cfg.roulisT * dt + cfg.roulis * 0.7 * k * biGauss(s);
      // Le vent, par rafales.
      q.ventF = cfg.vent * q.vent * TERRAIN.souffle(q.tt, q.k) * (0.65 + 0.35 * Math.sin(0.8 * q.tt + 1.7 * Math.sin(0.31 * q.tt + q.k)));
      q.sw.x = rx + T * 0.35 * kick + q.ou.x * amp + q.ventF; q.sw.y = ry - T * kick + q.ou.y * amp;
      q.R.x = q.A.x + q.sw.x; q.R.y = q.A.y + q.sw.y;
      if (q.reste <= 0) { q.reste = 0; finSeanceBi(s, "temps"); }
    };
    const unPasBi = s => {
      const dt = BI_PAS;
      if (s.phase === "fiche") { s.tp += dt; if (s.tp >= RBI.ficheMax) partirBi(s); return; }
      s.t += dt; s.tp += dt;
      if (s.t >= s.D) { s.fini = true; s.journal.push({ t: s.t, type: "barriere" }); return; }
      // Le pouls revient vers le repos ; dans le rouge, faute.
      s.pouls += -(s.pouls - RBI.repos) / (s.phase === "tir" ? RBI.tauTir : RBI.tau) * dt; s.poulsMax = Math.max(s.poulsMax, s.pouls);
      if (!s.rouge && s.pouls >= RBI.rouge) { s.rouge = true; s.rouges++; s.journal.push({ t: s.t, type: "rouge" }); fauteBi(s, "dans le rouge"); }
      else if (s.rouge && s.pouls < RBI.rougeSortie) s.rouge = false;
      if (s.combo > 0 && s.phase !== "tir") { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; s.comboT = 0; } }
      if (s.phase === "pose") { s.minuteur -= dt; if (s.minuteur <= 0) { s.st = seanceBi(s, s.etape === 1 ? 0 : 1); s.phase = "tir"; } return; }
      if (s.phase === "tir") { majTirBi(s, dt); return; }
      if (s.phase === "releve") { s.minuteur -= dt; if (s.minuteur <= 0) { s.phase = "course"; s.etape++; s.c = 9; s.serie = 0; } return; }
      // La course.
      const p = s.pen > 0 ? 0 : penteBi(s.x), T = cycleBi(s);
      s.c += dt; if (s.serie && s.c > RBI.lache * T) s.serie = 0;
      s.schuss = s.c > RBI.schussT && s.v > RBI.schussV;
      s.v = Math.max(0, s.v + (-RBI.g * (p + (s.v > 0.05 ? RBI.mu * (s.pen > 0 ? 1 : TERRAIN.neige(s.x)) : 0)) - (s.schuss ? RBI.airSchuss : RBI.air) * s.v * s.v) * dt);
      // Le pas de tir approche : chasse-neige pour s'arrêter pile.
      s.chasse = false;
      if (s.etape < 4 && s.pen <= 0) { const reste = BI_STANDS[s.etape >> 1] - s.x; if (reste < 9) { const vm = Math.sqrt(2 * RBI.frein * Math.max(0, reste)) + 0.4; if (s.v > vm) { s.v = vm; s.chasse = true; } } }
      const dx = s.v * dt; s.d += dx; s.vmax = Math.max(s.vmax, s.v);
      if (s.pen > 0) {
        s.pen -= dx; s.penFait += dx;
        if (s.penFait >= RBI.anneau) { s.penFait -= RBI.anneau; s.anneauxFaits++; s.journal.push({ t: s.t, type: "anneau", n: s.anneauxFaits }); }
        if (s.pen <= 0) { s.x += -s.pen; s.pen = 0; s.penFait = 0; }
      } else { s.x += dx; s.ptsDist += RBI.kD * dx; s.pts += RBI.kD * dx; }
      // La descente à l'abri, en position de recherche de vitesse.
      if (p <= -0.05 && s.v > RBI.schussV && s.pen <= 0) { if (!s.desc) s.desc = { t: 0, a: 0 }; s.desc.t += dt; if (s.schuss) s.desc.a += dt; }
      else if (s.desc && p > -0.03) { const d = s.desc; s.desc = null; if (d.t > 1 && d.a >= RBI.abri * d.t) gesteBi(s, "Schuss à l'abri", RBI.gSchuss); }
      // Les sommets : franchis en rythme, un beau geste.
      while (s.pen <= 0 && s.sommet < BI_SOMMETS.length && s.x >= BI_SOMMETS[s.sommet].x) { const c = BI_SOMMETS[s.sommet++]; s.cols++; s.journal.push({ t: s.t, type: "col", nom: c.nom, x: c.x }); if (s.serie >= RBI.sommetN) gesteBi(s, "Sommet au train", RBI.gSommet); }
      // Le pas de tir, l'arrivée.
      if (s.etape < 4 && s.pen <= 0 && s.x >= BI_STANDS[s.etape >> 1]) {
        s.x = BI_STANDS[s.etape >> 1]; s.v = 0; s.desc = null; s.serie = 0;
        s.inter.push(s.t); s.journal.push({ t: s.t, type: "stand", k: s.etape >> 1, pouls: Math.round(s.pouls) });
        if (s.pouls < RBI.calme) gesteBi(s, "Entrée au calme", RBI.gCalme);
        s.etape++; s.phase = "pose"; s.minuteur = RBI.pose;
      } else if (s.etape === 4 && s.x >= BI_LONG) {
        s.x = BI_LONG; s.arrivee = true; s.tA = s.t; s.inter.push(s.t); if (s.serie >= RBI.sprintN) gesteBi(s, "Sprint final", RBI.gSprint); s.ptsTemps = RBI.kT * Math.max(0, s.D - s.t); s.pts += s.ptsTemps;
        s.journal.push({ t: s.t, type: "arrivee", pts: Math.round(s.ptsTemps) }); s.fini = true;
      }
    };
    const pasBiathlon = (s, dt, duree) => { s.D = duree; s.acc += dt; while (s.acc >= BI_PAS && !s.fini) { s.acc -= BI_PAS; unPasBi(s); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteBiathlon = s => RBI.seuils.filter(p => s.pts >= p).length;
    const brutBiathlon = s => Math.min(RBI.plafond, Math.round(s.pts));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const BI_H = 500;
    const biathlon = (el, opt) => {
      const duree = opt.duree || 150, { cv, ctx, liberer } = monter(el, BI_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le biathlon du préparatoire. Une course de ski de fond vue de profil, en trois boucles, avec un tir couché puis un tir debout. En course, chaque toucher (doigt, clic ou Espace) est une poussée : touchez en rythme, quand le curseur passe dans la zone verte ; dans les vraies descentes, ne touchez plus, le skieur se met en boule et son pouls retombe. Au pas de tir, cinq bouchons noirs à sceller sous un compte à rebours : posez le doigt pour bloquer la respiration, glissez pour guider la mire (ou flèches du clavier), relâchez pour tirer. La mire saute à chaque battement du cœur : un pouls calme aide à viser. Chaque bouchon manqué coûte un anneau de pénalité à skier. Le chrono de course tourne jusqu'à l'arrivée ; une barrière horaire arrête la course.");
      const s = creerBiathlon(), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const logoPret = () => logo.complete && logo.naturalWidth > 0;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", NEIGE = "#F7F4FC", OMBRE = "#CFC3EE", BOIS = "#B5793C", SAPIN = "#1F5C49", LIEGE = "#E3B98A";
      const S = 40, EX = 1.6, XR = 124, YR = 340, HAUT = 96, BAS = 404, GAIN = 0.16, CLAVIER = 16, Z = 3.8, LX = 180, LY = 240, LR = 100;
      const lerp = (a, b, u) => a + (b - a) * u, kmh = v => Math.round(v * 3.6);
      const temps = t => { const d = Math.floor(t * 10 + 1e-6), m = Math.floor(d / 600); return m + ":" + String(Math.floor(d / 10) % 60).padStart(2, "0") + "," + d % 10; };
      let clos = false, minuterie = 0, tv = 0, vuJ = 0, doigt = null, px0 = 0, py0 = 0, clavier = false, secousse = -9, joie = -9, comboT = -9, gesteA = null, pousseT = -9, pousseQ = null, coupT = -9, coupA = null, uVu = 0, schuss = 0, poseU = 0, battT = -9, vuBeat = 0, decompte = 9, flashRouge = -9;
      const fleches = { x: 0, y: 0 }, tenues = {};
      const confs = [], flocons = [], annonces = [], poudre = [], buees = [], eclats = [], flottants = [];
      const confettis = (n, x, y) => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 110; i++) confs.push({ x: x === undefined ? 20 + Math.random() * 320 : x + (Math.random() - 0.5) * 40, y: y === undefined ? HAUT + 10 - Math.random() * 40 : y, vx: (Math.random() - 0.5) * (x === undefined ? 30 : 160), vy: x === undefined ? 70 + Math.random() * 80 : -120 - Math.random() * 120, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const annoncer = (t, fond, coul) => { annonces.push({ t, fond, coul, n: tv }); if (annonces.length > 3) annonces.shift(); };
      /* Les commandes : un toucher par poussée ; au tir, poser (apnée), glisser (viser), relâcher (tirer). */
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * BI_H]; };
      const appuyer = () => {
        if (clos) return; const r = appuiBiathlon(s); if (!r) return;
        if (r.type === "poussee") { pousseT = tv; pousseQ = r; if (s.poussees === 1) vib("ok"); else if (r.parfaite) vib("tic"); if (!calme) for (let i = 0; i < (r.parfaite ? 7 : 3); i++) poudre.push({ x: XR - 16 - Math.random() * 14, y: YR - 2, vx: -30 - Math.random() * 60, vy: -20 - Math.random() * 50, t: 0, r: 1.2 + Math.random() * 2 }); }
        else if (r.type === "apnee") vib("tic");
      };
      const relacher = () => {
        if (clos) return; const r = relacheBiathlon(s); if (!r || r.type !== "tir") return;
        const c = r.coup; coupT = tv; coupA = c; vib(c.ok ? (c.mouche ? "bravo" : "coup") : "rate");
        if (!calme) for (let i = 0; i < (c.ok ? 12 : 6); i++) { const a = Math.random() * 6.3, v = 40 + Math.random() * (c.ok ? 120 : 60); eclats.push({ x: LX, y: LY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: c.ok ? (i % 2 ? Y : C) : OMBRE }); }
        flottants.push({ t: c.ok ? "+" + c.pts : "Manqué", x: LX, y: LY - 30, n: tv, c: c.ok ? Y : "#FFB59E" });
      };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); clavier = false; if (s.phase === "tir") { if (doigt !== null) return; doigt = e.pointerId; [px0, py0] = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} } appuyer(); };
      const glisse = e => { if (doigt !== e.pointerId || s.phase !== "tir") return; const [x, y] = pos(e); viserBiathlon(s, (x - px0) * GAIN, (y - py0) * GAIN); px0 = x; py0 = y; };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; relacher(); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIENT = { " ": 1, Spacebar: 1, Enter: 1 }, FL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const majFleches = () => { fleches.x = fleches.y = 0; for (const k in tenues) if (tenues[k]) { fleches.x += FL[k][0]; fleches.y += FL[k][1]; } };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIENT) { e.preventDefault(); if (!e.repeat) { clavier = true; appuyer(); } }
        else if (e.key in FL) { e.preventDefault(); clavier = true; tenues[e.key] = true; majFleches(); }
      };
      const relacheT = e => { if (e.key in TIENT) { if (doigt === null) relacher(); } else if (e.key in FL) { tenues[e.key] = false; majFleches(); } };
      const perdu = () => { doigt = null; for (const k in tenues) tenues[k] = false; majFleches(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const membre = (g, pts, large, coul, bord) => {
        g.lineCap = "round"; g.lineJoin = "round";
        for (const [w, c, d] of [[large + 3.4, bord || N, 0], [large, coul, 0], [large * 0.3, "rgba(255,255,255,.3)", -large * 0.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0] + d, pts[0][1] + d); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] + d, pts[i][1] + d); g.stroke(); }
      };
      // L'articulation entre deux segments de longueurs l1 et l2 : des deux positions possibles, celle qui va le plus loin dans la direction (kx, ky).
      const pli = (ax, ay, bx, by, l1, l2, kx, ky) => {
        const dx = bx - ax, dy = by - ay, d = borne(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * kx + p[1] * ky >= q[0] * kx + q[1] * ky ? p : q;
      };
      const pastille = (t, x, y, px, fond, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      // Le logo de l'unité dans un disque (repli : un disque crème au liseré doré).
      let logoD = null;
      const disque = () => { if (!logoD && logoPret()) { const c = document.createElement("canvas"); c.width = c.height = 192; const g = c.getContext("2d"); g.fillStyle = C; g.beginPath(); g.arc(96, 96, 96, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.arc(96, 96, 96, 0, 6.3); g.clip(); g.drawImage(logo, 0, 0, 192, 192); g.restore(); logoD = c; } return logoD; };
      const rond = (g, x, y, r, bord) => { const d = disque(); if (d) g.drawImage(d, x - r, y - r, r * 2, r * 2); else { g.fillStyle = C; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); } g.strokeStyle = bord || Y; g.lineWidth = Math.max(0.5, r * 0.12); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); };
      /* Le fond, peint une fois hors écran : un matin d'hiver, puis trois plans qui défilent à des allures différentes. */
      const LF = 720, HF = BAS - HAUT;
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); return [c, g]; };
      const sapin = (g, x, y, h, coul, neige) => {
        g.fillStyle = "#3B2412"; g.fillRect(x - h * 0.04, y - h * 0.12, h * 0.08, h * 0.12);
        for (let i = 0; i < 3; i++) { const b = y - h * (0.1 + i * 0.27), l = h * (0.3 - i * 0.07), t = b - h * 0.42; g.fillStyle = coul; g.beginPath(); g.moveTo(x - l, b); g.lineTo(x, t); g.lineTo(x + l, b); g.closePath(); g.fill();
          if (neige) { g.fillStyle = neige; g.beginPath(); g.moveTo(x, t); g.lineTo(x - l * 0.55, t + (b - t) * 0.6); g.lineTo(x - l * 0.2, t + (b - t) * 0.48); g.lineTo(x + l * 0.1, t + (b - t) * 0.62); g.lineTo(x + l * 0.5, t + (b - t) * 0.55); g.closePath(); g.fill(); } }
      };
      // Un grand flacon de verre (décor) : corps, épaule, col, bouchon serti, étiquette, reflet.
      const grandFlacon = (g, x, y, h, coul, etiq) => {
        const l = h * 0.46; g.save(); g.translate(x, y);
        g.fillStyle = "rgba(13,2,40,.14)"; g.beginPath(); g.ellipse(0, 0, l * 0.62, h * 0.05, 0, 0, 6.3); g.fill();
        g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = Math.max(1.2, h * 0.035);
        g.fillStyle = "rgba(255,251,242,.78)"; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(-l / 2, -h * 0.62); g.quadraticCurveTo(-l / 2, -h * 0.76, -l * 0.2, -h * 0.8); g.lineTo(-l * 0.2, -h * 0.9); g.lineTo(l * 0.2, -h * 0.9); g.lineTo(l * 0.2, -h * 0.8); g.quadraticCurveTo(l / 2, -h * 0.76, l / 2, -h * 0.62); g.lineTo(l / 2, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = coul; g.globalAlpha = 0.8; g.beginPath(); g.roundRect(-l / 2 + h * 0.03, -h * 0.4, l - h * 0.06, h * 0.38, h * 0.03); g.fill(); g.globalAlpha = 1;
        g.fillStyle = C; g.fillRect(-l / 2 + h * 0.04, -h * 0.5, l - h * 0.08, h * 0.24); g.strokeStyle = N; g.lineWidth = Math.max(0.6, h * 0.015); g.strokeRect(-l / 2 + h * 0.04, -h * 0.5, l - h * 0.08, h * 0.24);
        if (etiq) etiq(g, 0, -h * 0.38, h * 0.1);
        g.fillStyle = "#C9CCDD"; g.strokeStyle = N; g.lineWidth = Math.max(1, h * 0.028); g.beginPath(); g.roundRect(-l * 0.27, -h, l * 0.54, h * 0.12, h * 0.02); g.fill(); g.stroke(); g.fillStyle = O; g.beginPath(); g.roundRect(-l * 0.22, -h * 1.04, l * 0.44, h * 0.05, h * 0.02); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.roundRect(-l / 2 + h * 0.06, -h * 0.7, h * 0.04, h * 0.6, h * 0.02); g.fill();
        g.restore();
      };
      const CIEL = (() => {
        const [c, g] = calque(W, HF), h = suite(31);
        g.fillStyle = degrade(g, 0, 0, 0, HF, 0, "#5FA3DC", 0.5, "#A9D6F0", 0.8, "#F3E9F6", 1, "#FFF3DE"); g.fillRect(0, 0, W, HF);
        const sol = g.createRadialGradient(286, 64, 4, 286, 64, 90); sol.addColorStop(0, "rgba(255,246,216,.95)"); sol.addColorStop(0.16, "rgba(255,246,216,.6)"); sol.addColorStop(1, "rgba(255,246,216,0)"); g.fillStyle = sol; g.fillRect(180, 0, 180, 170);
        g.fillStyle = "#FFF9E6"; g.beginPath(); g.arc(286, 64, 13, 0, 6.3); g.fill();
        g.fillStyle = "rgba(255,255,255,.75)"; for (const [x, y, k] of [[60, 50, 1], [170, 86, 0.7], [230, 30, 0.55]]) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + (i - 2) * 13 * k + h() * 4, y + (i % 2) * 4 * k, 17 * k, 8 * k, 0, 0, 6.3); g.fill(); }
        return c;
      })();
      const PLANS = (() => {
        const l = [];
        { // Les cimes, au loin.
          const [c, g] = calque(LF, HF), h = suite(5), pics = []; for (let i = 0; i < 9; i++) pics.push([i * 80 + h() * 40, 60 + h() * 70, 50 + h() * 34]);
          const crete = (x, base) => { let y = base; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const u = Math.abs(x - px - d) / pl; if (u < 1) y = Math.min(y, base - ph * (1 - u) * (0.85 + 0.15 * Math.cos(u * 9))); } return y; };
          g.fillStyle = degrade(g, 0, 60, 0, 230, 0, "#8D7AD6", 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 2) g.lineTo(x, crete(x, 196)); g.lineTo(LF, HF); g.closePath(); g.fill();
          g.fillStyle = "rgba(255,255,255,.92)"; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = 196 - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x - pl * 0.34, y + ph * 0.38); g.lineTo(x - pl * 0.12, y + ph * 0.26); g.lineTo(x + pl * 0.04, y + ph * 0.42); g.lineTo(x + pl * 0.18, y + ph * 0.28); g.lineTo(x + pl * 0.36, y + ph * 0.4); g.closePath(); g.fill(); }
          g.fillStyle = "rgba(94,72,170,.3)"; for (const [px, ph, pl] of pics) for (const d of [-LF, 0, LF]) { const x = px + d, y = 196 - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x + pl * 0.95, 196); g.lineTo(x + pl * 0.2, 196); g.lineTo(x + pl * 0.04, y + ph * 0.42); g.closePath(); g.fill(); }
          g.fillStyle = degrade(g, 0, 130, 0, 250, 0, "rgba(255,255,255,0)", 1, "rgba(255,255,255,.75)"); g.fillRect(0, 130, LF, HF - 130);
          l.push({ c, k: 0.012 });
        }
        { // La forêt, le chalet de l'unité et sa cheminée, une tour de flacons géants.
          const [c, g] = calque(LF, HF), h = suite(11), col = x => 214 + 14 * Math.sin(x / LF * 6.283 * 2) + 8 * Math.sin(x / LF * 6.283 * 5 + 1);
          g.fillStyle = degrade(g, 0, 190, 0, HF, 0, "#5E86B5", 1, "#C9D9EE"); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 3) g.lineTo(x, col(x)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 70; i++) { const x = h() * LF, t = 18 + h() * 24, y = col(x) + 4 + h() * 30; for (const d of [-LF, 0, LF]) sapin(g, x + d, y, t, "#2B5E6B", "rgba(255,255,255,.7)"); }
          for (const x of [130, 470]) { const y = col(x) + 16; g.fillStyle = "#6B4A2E"; g.fillRect(x - 16, y - 14, 32, 14); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(x - 21, y - 13); g.lineTo(x, y - 29); g.lineTo(x + 21, y - 13); g.closePath(); g.fill(); g.fillStyle = Y; g.fillRect(x - 10, y - 10, 5, 5); g.fillRect(x + 5, y - 10, 5, 5); g.fillStyle = G; g.fillRect(x - 2, y - 11, 4, 1.4); g.fillRect(x - 0.7, y - 12.3, 1.4, 4); }
          for (const [x, hh, cc] of [[300, 34, O], [318, 26, P], [620, 30, B]]) grandFlacon(g, x, col(x) + 14, hh, cc);
          g.fillStyle = degrade(g, 0, 226, 0, 290, 0, "rgba(255,255,255,0)", 1, "rgba(255,255,255,.7)"); g.fillRect(0, 226, LF, HF - 226);
          l.push({ c, k: 0.05 });
        }
        { // Le bord de la piste : sapins sous la neige, guirlandes de gélules, bonshommes de neige en charlotte.
          const [c, g] = calque(LF, HF), h = suite(23), T = [Y, O, P, B, C];
          g.fillStyle = degrade(g, 0, 246, 0, HF, 0, "#E4DCF5", 1, NEIGE); g.beginPath(); g.moveTo(0, HF); for (let x = 0; x <= LF; x += 4) g.lineTo(x, 254 + 5 * Math.sin(x / LF * 6.283 * 3)); g.lineTo(LF, HF); g.closePath(); g.fill();
          for (let i = 0; i < 9; i++) { const x = i * 80 + h() * 26, t = 62 + h() * 40, y = 266 + h() * 10, lum = h() < 0.7;
            for (const d of [-LF, 0, LF]) { sapin(g, x + d, y, t, SAPIN, "rgba(255,255,255,.95)"); if (lum) for (let j = 0; j < 7; j++) { const u = j / 6, yy = y - t * (0.2 + 0.6 * u), ll = t * 0.24 * (1 - u * 0.7), xx = x + d + ll * Math.sin(j * 2.4 + i); g.save(); g.translate(xx, yy); g.rotate(j); g.fillStyle = T[(i + j) % 5]; g.beginPath(); g.roundRect(-3, -1.3, 6, 2.6, 1.3); g.fill(); g.fillStyle = C; g.beginPath(); g.roundRect(0, -1.3, 3, 2.6, [0, 1.3, 1.3, 0]); g.fill(); g.restore(); } } }
          for (const x of [56, 392]) for (const d of [-LF, 0, LF]) { const X = x + d, y = 272; g.strokeStyle = N; g.lineWidth = 1.4; g.fillStyle = "#FFFFFF"; for (const [dy, r] of [[-9, 10], [-24, 7.5], [-35, 5.5]]) { g.beginPath(); g.arc(X, y + dy, r, 0, 6.3); g.fill(); g.stroke(); }
            g.fillStyle = B; g.beginPath(); g.ellipse(X, y - 39.5, 7, 4.2, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = N; g.beginPath(); g.arc(X - 2, y - 35.5, 0.8, 0, 6.3); g.arc(X + 2, y - 35.5, 0.8, 0, 6.3); g.fill(); g.fillStyle = O; g.beginPath(); g.moveTo(X, y - 34); g.lineTo(X + 6, y - 33); g.lineTo(X, y - 32); g.closePath(); g.fill(); g.fillStyle = G; g.fillRect(X - 2.6, y - 25, 5.2, 1.6); g.fillRect(X - 0.8, y - 26.8, 1.6, 5.2); }
          l.push({ c, k: 0.22 });
        }
        return l;
      })();
      const DEVANT = (() => {
        const [c, g] = calque(LF, 44), h = suite(47), dos = x => 20 + 7 * Math.sin(x / LF * 6.283 * 4) + 4 * Math.sin(x / LF * 6.283 * 9 + 2);
        g.fillStyle = degrade(g, 0, 8, 0, 44, 0, "#FFFFFF", 1, "#DCD2F3"); g.beginPath(); g.moveTo(0, 44); for (let x = 0; x <= LF; x += 3) g.lineTo(x, dos(x)); g.lineTo(LF, 44); g.closePath(); g.fill();
        g.strokeStyle = "rgba(122,99,201,.35)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= LF; x += 3) x ? g.lineTo(x, dos(x)) : g.moveTo(x, dos(x)); g.stroke();
        for (let i = 0; i < 12; i++) { const x = 20 + i * 58 + h() * 26, y = dos(x) + 3; g.strokeStyle = "#7A63C9"; g.lineWidth = 1.3; g.lineCap = "round"; g.beginPath(); for (const a of [-0.7, -0.25, 0.2, 0.65]) { g.moveTo(x, y); g.lineTo(x + Math.sin(a) * (6 + h() * 5), y - Math.cos(a) * (6 + h() * 5)); } g.stroke(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(x, y - 9, 2, 0, 6.3); g.fill(); }
        for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(143,199,232,.5)"; g.beginPath(); g.arc(h() * LF, 24 + h() * 18, 0.7, 0, 6.3); g.fill(); }
        return c;
      })();
      /* La neige : des flocons sur trois profondeurs (les lointains petits et lents, les proches gros et vifs, emportés par la vitesse). */
      const semer = () => { while (flocons.length < 64) flocons.push({ x: Math.random() * (W + 20) - 10, y: HAUT + Math.random() * (BAS - HAUT), z: 0.3 + Math.random() * 1.4, ph: Math.random() * 6.3 }); };
      const neiger = (dt, vent) => { for (const f of flocons) { f.y += (16 + f.z * 34) * dt; f.x += (Math.sin(tv * 1.3 + f.ph) * 6 - vent * f.z * 7) * dt; if (f.y > BAS + 4) { f.y = HAUT - 4; f.x = Math.random() * (W + 20) - 10; } if (f.x < -10) f.x += W + 20; else if (f.x > W + 10) f.x -= W + 20; } };
      const flocon = devant => { ctx.fillStyle = "#FFFFFF"; for (const f of flocons) { if ((f.z >= 1.15) !== devant) continue; ctx.globalAlpha = 0.45 + 0.3 * f.z; ctx.beginPath(); ctx.arc(f.x, f.y, 0.6 + f.z * 1.15, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; };
      // Un dégradé du décor n'est créé qu'une fois.
      const teintes = {}, teinte = (cle, ...a) => teintes[cle] || (teintes[cle] = degrade(ctx, ...a));
      let xv = 0, dv = 0;                                                                          // la position affichée, lissée entre deux pas du cœur
      /* Le repère de la piste : abscisse et hauteur à l'écran d'un point du parcours (dans l'anneau de pénalité, la piste est plate). */
      const anneau = () => s.pen > 0;
      const ex = wx => XR + (wx - xv) * S, ey = wx => anneau() ? YR : YR - (altBi(wx) - altBi(xv)) * S * EX, inclin = wx => anneau() ? 0 : Math.atan(penteBi(wx) * EX);
      /* Le skieur, de profil, posé sur la piste au point (x, y), incliné de a. Repère local : origine sous le pied de glisse.
         q : { u (part du cycle depuis la poussée), cote (jambe qui pousse), schuss (0 à 1), chasse, joie, mine, rouge } */
      function skieur(x, y, a, q) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
        ctx.fillStyle = "rgba(38,7,109,.16)"; ctx.beginPath(); ctx.ellipse(2, 2, 30, 3.4, 0, 0, 6.3); ctx.fill();
        const u = q.u, k = q.schuss, ext = u < 0.18 ? u / 0.18 : Math.max(0, 1 - (u - 0.18) / 0.55), bras = u < 0.3 ? u / 0.3 : 1 - Math.min(1, (u - 0.3) / 0.6), pouss = Math.max(0, 1 - u / 0.35);
        const droit = q.chasse ? 1 : 0, lean = lerp(lerp(0.44 + 0.2 * pouss, 1.2, k), 0.16, droit);
        const H = [lerp(-3, -8, k), lerp(-37 + 2.5 * pouss, -24, k) + (q.joie ? -1 : 0)], E = [H[0] + 25 * Math.sin(lean), H[1] - 25 * Math.cos(lean)], T = [E[0] + 7.5 * Math.sin(lean) + 1.5, E[1] - 8.5 * Math.cos(lean) - 1.5];
        const pg = [3, 0], pp = [lerp(lerp(0, -20, ext), -3, k), lerp(-5 * Math.sin(ext * Math.PI) * 0.6 - 2 * ext, 0, k)];
        const ski = (p, angle, court, loin) => { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); const L = 24 * (1 - court); ctx.strokeStyle = N; ctx.lineWidth = 4.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-L * 0.85, 1.6); ctx.lineTo(L, 1.6); ctx.quadraticCurveTo(L + 5, 1.2, L + 7, -2.6); ctx.stroke(); ctx.strokeStyle = loin ? "#C2602D" : O; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(-4, -1.6, 9, 2.4); ctx.restore(); };
        const jambe = (p, loin) => { const g = pli(H[0], H[1], p[0], p[1] - 2, 19.5, 19.5, 1, -0.2); membre(ctx, [H, g, [p[0], p[1] - 2]], 6.4, loin ? "#8E7AD0" : V); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(p[0] - 5, p[1] - 5, 11, 5, 2); ctx.fill(); };
        const baton = (loin) => {
          const main = k > 0.5 ? [E[0] + 7, E[1] + 13] : q.joie && !loin ? [E[0] + 6, E[1] - 20] : [lerp(E[0] + 14, H[0] - 5, bras), lerp(E[1] + 9, H[1] + 5, bras)];
          const th = k > 0.5 ? 1.75 : q.joie && !loin ? -0.3 : lerp(0.35, 1.2, bras), bout = [main[0] - 46 * Math.sin(th), Math.min(1, main[1] + 46 * Math.cos(th))];
          const c = pli(E[0], E[1], main[0], main[1], 12.5, 12.5, -0.3, 1);
          ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(main[0], main[1]); ctx.lineTo(bout[0], bout[1]); ctx.stroke(); ctx.strokeStyle = loin ? "#9A9CB0" : "#C9CCDD"; ctx.lineWidth = 0.9; ctx.stroke();
          ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(bout[0] + 2.2 * Math.sin(th), bout[1] - 2.2 * Math.cos(th), 2.2, 0, 6.3); ctx.stroke();
          membre(ctx, [E, c, main], 4.6, loin ? "#8E7AD0" : V); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(main[0], main[1], 2.8, 0, 6.3); ctx.fill();
        };
        const pousseLoin = q.cote === 0;
        // Côté caché : le bâton, puis la jambe du fond.
        baton(true);
        if (q.chasse) { ski([1, 0], 0.1, 0.1, true); jambe([1, 0], true); }
        else if (pousseLoin) { ski(pp, -0.32 * ext * (1 - k), 0.3 * ext * (1 - k), true); jambe(pp, true); } else { ski(pg, 0, 0, true); jambe(pg, true); }
        // La carabine à bouchons, en travers du dos : crosse de bois, canon, bouchon de liège.
        { const nx = Math.sin(lean), ny = -Math.cos(lean), bx = lerp(H[0], E[0], 0.5) - ny * -7, by = lerp(H[1], E[1], 0.5) + nx * -7;
          ctx.save(); ctx.translate(bx - 5, by); ctx.rotate(lean - 0.5); ctx.strokeStyle = N; ctx.lineWidth = 6.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, -19); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, -2); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, -19); ctx.stroke(); ctx.fillStyle = LIEGE; trait(ctx, 1.1); ctx.beginPath(); ctx.roundRect(-2.4, -24, 4.8, 5.6, 1.4); ctx.fill(); ctx.stroke(); ctx.restore(); }
        // Le buste : combinaison, dossard au logo de l'unité.
        membre(ctx, [H, E], 12, V);
        { const mx = lerp(H[0], E[0], 0.55), my = lerp(H[1], E[1], 0.55); ctx.save(); ctx.translate(mx, my); ctx.rotate(lean); ctx.fillStyle = C; trait(ctx, 1.2); ctx.beginPath(); ctx.roundRect(-5.6, -8.5, 11.2, 15, 2.5); ctx.fill(); ctx.stroke(); ctx.restore(); rond(ctx, mx, my - 0.5, 4.6, N); }
        // La tête : bonnet à pompon, lunettes, la bouche selon l'effort.
        trait(ctx, 1.8); ctx.fillStyle = q.rouge ? "#F4B9A0" : PEAU; ctx.beginPath(); ctx.arc(T[0], T[1], 6.6, 0, 6.3); ctx.fill(); ctx.stroke();
        if (q.mine === "effort" || q.rouge) { ctx.fillStyle = "rgba(216,64,43," + (q.rouge ? 0.6 : 0.3) + ")"; ctx.beginPath(); ctx.arc(T[0] + 2, T[1] + 2.6, 2.3, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(T[0], T[1], 6.8, Math.PI * 0.95, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.fillRect(T[0] - 6.6, T[1] - 2.4, 12.6, 2.2); ctx.strokeRect(T[0] - 6.6, T[1] - 2.4, 12.6, 2.2);
        ctx.fillStyle = C; ctx.beginPath(); ctx.arc(T[0] - 4.6, T[1] - 8, 3, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(T[0] + 1.2, T[1] - 0.4, 5.8, 2.8, 1.2); ctx.fill(); ctx.fillStyle = B; ctx.fillRect(T[0] + 2.6, T[1] + 0.2, 3.4, 1.4);
        trait(ctx, 1.2); ctx.beginPath(); if (q.joie) ctx.arc(T[0] + 3, T[1] + 3.6, 2, 0.1 * Math.PI, 0.8 * Math.PI); else if (q.mine === "effort" || q.rouge) ctx.arc(T[0] + 4, T[1] + 4.4, 1.3, 0, 6.3); else { ctx.moveTo(T[0] + 2.6, T[1] + 4.4); ctx.lineTo(T[0] + 5.2, T[1] + 4.4); } ctx.stroke();
        // Côté visible : la jambe et le bâton du premier plan.
        if (q.chasse) { ski([5, 0], -0.1, 0.1, false); jambe([5, 0], false); }
        else if (pousseLoin) { ski(pg, 0, 0, false); jambe(pg, false); } else { ski(pp, -0.32 * ext * (1 - k), 0.3 * ext * (1 - k), false); jambe(pp, false); }
        baton(false);
        ctx.restore();
        return [x + (T[0] + 8) * Math.cos(a) + T[1] * Math.sin(a), y - (T[0] + 8) * Math.sin(a) + (T[1] + 4) * Math.cos(a)];   // la bouche, pour la buée
      }
      /* Le tireur en position, de profil : k = 0 couché sur son tapis, 1 debout ; la carabine vers la droite. */
      function tireur(x, y, k, recul, e) {
        ctx.save(); ctx.translate(x, y); ctx.scale(e || 1, e || 1);
        if (!k) {
          trait(ctx, 1.6); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-44, -2, 78, 5, 2); ctx.fill(); ctx.stroke();
          for (const dx of [-2, 4]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-58 + dx, -1 - dx); ctx.lineTo(-22 + dx, -1 - dx); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke(); }
          membre(ctx, [[-40, -6], [-22, -7]], 6, "#8E7AD0"); membre(ctx, [[-42, -4], [-20, -8]], 6.4, V); membre(ctx, [[-20, -8], [4, -13]], 12, V);
          membre(ctx, [[4, -14], [10, -3], [20, -10]], 4.6, V);
          ctx.save(); ctx.translate(-recul * 2, 0); ctx.strokeStyle = N; ctx.lineWidth = 5.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(2, -13); ctx.lineTo(44, -16); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -13); ctx.lineTo(22, -14.4); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(22, -14.4); ctx.lineTo(44, -16); ctx.stroke(); ctx.restore();
          trait(ctx, 1.6); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(10, -19, 6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(10, -19, 6.2, Math.PI * 0.85, Math.PI * 1.85); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(5, -25, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          rond(ctx, -8, -11, 4.4, N);
        } else {
          for (const dx of [-9, 7]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(dx - 14, 1.4); ctx.lineTo(dx + 18, 1.4); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke(); }
          membre(ctx, [[-2, -36], [-8, -18], [-8, -2]], 6.4, "#8E7AD0"); membre(ctx, [[-2, -36], [6, -18], [8, -2]], 6.4, V); membre(ctx, [[-2, -36], [-1, -60]], 12, V);
          ctx.save(); ctx.translate(-recul * 2, 0); ctx.strokeStyle = N; ctx.lineWidth = 5.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(40, -60); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(16, -58.4); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, -58.4); ctx.lineTo(40, -60); ctx.stroke(); ctx.restore();
          membre(ctx, [[-1, -58], [8, -50], [18, -57]], 4.6, V);
          trait(ctx, 1.6); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(2, -68, 6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(2, -68, 6.2, Math.PI * 0.95, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(-3, -75, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          rond(ctx, -2, -47, 4.4, N);
        }
        ctx.restore();
      }
      /* Le décor de la piste. */
      const PANNEAUX = [[38, "LOT 2026", V, C], [92, "AU MG PRÈS", Y, N], [196, "BIEN DOSÉ", O, C], [262, "SCELLÉ !", R, C], [352, "LIBÉRÉ", G, C], [446, "PHARMACOGAMES", N, Y]];
      const PUBLIC = (() => { const h = suite(9), T = [O, G, B, P, Y, R, V, C]; return [0, 1, 2, 3].map(() => [0, 1, 2, 3, 4, 5].map(j => ({ dx: -3 + j * 1.2 + (h() - 0.5) * 0.4, c: T[Math.floor(h() * 8)], ph: h() * 6.3, ch: h() < 0.6 }))); })();
      const spectateurs = (wx, n, fete) => { for (const q of PUBLIC[n]) { const X = ex(wx + q.dx), Yp = ey(wx + q.dx) - 12, saute = calme ? 0 : Math.abs(Math.sin(tv * (fete ? 9 : 5) + q.ph)) * (fete ? 5 : 2.4);
        membre(ctx, [[X, Yp - 2], [X, Yp - 15 - saute]], 8, q.c); membre(ctx, [[X - 3, Yp - 13 - saute], [X - 8, Yp - 24 - saute]], 2.6, q.c); membre(ctx, [[X + 3, Yp - 13 - saute], [X + 8, Yp - 24 - saute]], 2.6, q.c);
        trait(ctx, 1.5); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, 0, 6.3); ctx.fill(); ctx.stroke(); if (q.ch) { ctx.fillStyle = B; ctx.beginPath(); ctx.arc(X, Yp - 23 - saute, 5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); } } };
      // Une arche gonflable au logo de l'unité : départ, arrivée.
      const arche = (wx, mot, coul) => {
        const X = ex(wx), Yp = ey(wx), l = 1.7 * S;
        ctx.strokeStyle = N; ctx.lineWidth = 17; ctx.lineCap = "butt"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(X - l, Yp - 6); ctx.lineTo(X - l, Yp - 118); ctx.quadraticCurveTo(X - l, Yp - 146, X - l + 28, Yp - 146); ctx.lineTo(X + l - 28, Yp - 146); ctx.quadraticCurveTo(X + l, Yp - 146, X + l, Yp - 118); ctx.lineTo(X + l, Yp - 6); ctx.stroke();
        ctx.strokeStyle = coul; ctx.lineWidth = 13; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 3; ctx.setLineDash([10, 14]); ctx.stroke(); ctx.setLineDash([]);
        texte(ctx, mot, X, Yp - 145.5, 11, coul === Y ? N : C); rond(ctx, X - l + 0, Yp - 80, 9, N); rond(ctx, X + l, Yp - 80, 9, N);
      };
      const chapeau = (x, y, l) => { ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "rgba(122,99,201,.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 1); const n = Math.max(3, Math.round(l / 16)); for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x + (i + 0.5) * l / n, y - 5.5 - (i % 2) * 2, x + (i + 1) * l / n, y + 1); ctx.lineTo(x + l, y + 3.5); ctx.quadraticCurveTo(x + l * 0.5, y + 5.5, x, y + 3.5); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      // Un texte de panneau : la plus grande taille qui tient dans la largeur donnée (mesurée une fois par texte).
      const TAILLES = new Map();
      const ajuste = (t, px, large) => { const k = t + "|" + px + "|" + large; let v = TAILLES.get(k); if (!v) { v = px; for (; v > 7; v -= 0.5) { ctx.font = "800 " + v + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; if (ctx.measureText(t).width <= large) break; } if (document.fonts && document.fonts.status === "loaded") TAILLES.set(k, v); } return v; };
      // Le fond d'écriture d'un panneau : un cartouche crème à texte marine sur les panneaux de couleur, le jaune sur marine sinon.
      const cartouche = (x, y, l, h, fond) => { if (fond === N) return Y; ctx.fillStyle = C; ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x, y, l, h, 4); ctx.fill(); ctx.stroke(); return N; };
      const enseigne = (wx, t1, t2, fond) => {
        const X = ex(wx), Yp = ey(wx) - 10, L = 84;
        ctx.fillStyle = "rgba(38,7,109,.12)"; ctx.beginPath(); ctx.ellipse(X + 6, Yp + 3, L + 4, 4, 0, 0, 6.3); ctx.fill();
        for (const dx of [-L + 8, L - 8]) { ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X + dx, Yp + 2); ctx.lineTo(X + dx, Yp - 122); ctx.stroke(); ctx.strokeStyle = BOIS; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(X + dx - 0.8, Yp); ctx.lineTo(X + dx - 0.8, Yp - 120); ctx.stroke(); }
        ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(X - L + 3.5, Yp - 124.5, L * 2, 44, 6); ctx.fill();
        trait(ctx, 2.2); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(X - L, Yp - 128, L * 2, 44, 6); ctx.fill(); ctx.stroke();
        const coul = cartouche(X - L + 32, Yp - 122, L * 2 - 37, 34, fond), lt = L * 2 - 47, xt = X - L + 32 + (L * 2 - 37) / 2;
        rond(ctx, X - L + 17, Yp - 105, 11.5, fond === N ? Y : C); texte(ctx, t1, xt, Yp - 111, ajuste(t1, 13, lt), coul); texte(ctx, t2, xt, Yp - 96, ajuste(t2, 9.5, lt), coul);
        chapeau(X - L + 3, Yp - 130, L * 2 - 6);
      };
      // La montgolfière de l'unité, peinte une fois : enveloppe à fuseaux, ombre de volume, jupe, suspentes, nacelle d'osier, le logo sur le ventre.
      let BALLON = null;
      const ballon = () => {
        if (BALLON || !logoPret()) return BALLON; const K = 4, c = document.createElement("canvas"); c.width = 72 * K; c.height = 108 * K; const g = c.getContext("2d"); g.scale(K, K); g.translate(36, 36);
        const ray = y => y <= -6 ? 27 * Math.sqrt(Math.max(0, 1 - ((y + 6) / 26) * ((y + 6) / 26))) : 6.5 + 20.5 * Math.pow(Math.cos((y + 6) / 34 * Math.PI / 2), 1.2);
        const ys = []; for (let y = -32; y <= 28.01; y += 1.5) ys.push(y);
        const bord = k => { g.beginPath(); ys.forEach((y, n) => { const x = k * ray(y); n ? g.lineTo(x, y) : g.moveTo(x, y); }); };
        const coupe = (a, b) => { g.beginPath(); ys.forEach((y, n) => { const x = Math.sin(a) * ray(y); n ? g.lineTo(x, y) : g.moveTo(x, y); }); for (let n = ys.length - 1; n >= 0; n--) g.lineTo(Math.sin(b) * ray(ys[n]), ys[n]); g.closePath(); };
        const F = [V, C, O, C, V, C, O, C, V], nf = F.length;
        for (let i = 0; i < nf; i++) { const a = -Math.PI / 2 + i * Math.PI / nf, b = a + Math.PI / nf; coupe(a, b); g.fillStyle = F[i]; g.fill(); }
        // La ceinture, puis les coutures entre fuseaux.
        g.save(); coupe(-Math.PI / 2, Math.PI / 2); g.clip(); g.fillStyle = N; g.beginPath(); g.ellipse(0, 12.5, 30, 3.2, 0, 0, 6.3); g.fill(); g.fillStyle = Y; g.beginPath(); g.ellipse(0, 12, 30, 1.6, 0, 0, 6.3); g.fill();
        g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = 0.5; for (let i = 1; i < nf; i++) bord(Math.sin(-Math.PI / 2 + i * Math.PI / nf)), g.stroke();
        // Le volume : la lumière vient d'en haut à gauche, le flanc droit et le dessous sont à l'ombre.
        let d = g.createRadialGradient(-10, -18, 2, -4, -6, 36); d.addColorStop(0, "rgba(255,255,255,.5)"); d.addColorStop(0.35, "rgba(255,255,255,.08)"); d.addColorStop(0.7, "rgba(13,2,40,.1)"); d.addColorStop(1, "rgba(13,2,40,.42)"); g.fillStyle = d; g.fillRect(-30, -34, 60, 64);
        d = g.createLinearGradient(0, 4, 0, 28); d.addColorStop(0, "rgba(13,2,40,0)"); d.addColorStop(1, "rgba(13,2,40,.3)"); g.fillStyle = d; g.fillRect(-30, 4, 60, 26); g.restore();
        coupe(-Math.PI / 2, Math.PI / 2); g.strokeStyle = N; g.lineWidth = 1.5; g.lineJoin = "round"; g.stroke();
        // Le logo, la jupe, les suspentes, le brûleur et la nacelle.
        rond(g, 0, -9, 11.5, N);
        g.fillStyle = "#3A1A8C"; g.strokeStyle = N; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-6.5, 28); g.lineTo(6.5, 28); g.lineTo(5, 33); g.lineTo(-5, 33); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = N; g.lineWidth = 0.6; for (const [a, b] of [[-5, -6], [-1.8, -2.2], [1.8, 2.2], [5, 6]]) { g.beginPath(); g.moveTo(a, 33); g.lineTo(b, 46); g.stroke(); }
        g.fillStyle = "#8C8A9E"; g.lineWidth = 0.8; g.beginPath(); g.roundRect(-2.4, 38.5, 4.8, 3, 1); g.fill(); g.stroke();
        d = g.createLinearGradient(-7, 0, 7, 0); d.addColorStop(0, "#C89355"); d.addColorStop(0.5, "#A8713A"); d.addColorStop(1, "#7A4E24"); g.fillStyle = d; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-6.5, 46, 13, 10.5, [1, 1, 3, 3]); g.fill(); g.stroke();
        g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = 0.5; for (let y = 49.5; y < 56; y += 2.2) { g.beginPath(); g.moveTo(-6, y); g.lineTo(6, y); g.stroke(); } for (let x = -4; x <= 4; x += 2.7) { g.beginPath(); g.moveTo(x, 47.5); g.lineTo(x, 56); g.stroke(); }
        g.fillStyle = "#5E3A18"; g.strokeStyle = N; g.lineWidth = 0.9; g.beginPath(); g.roundRect(-7.3, 45, 14.6, 2.6, 1.2); g.fill(); g.stroke();
        return BALLON = c;
      };
      function decor() {
        ctx.drawImage(CIEL, 0, HAUT, W, HF);
        // La montgolfière de l'unité, tout là-haut ; la flamme du brûleur souffle par bouffées.
        { const bx = 250 - ((dv * 0.35) % 480) + 120, by = HAUT + 64 + (calme ? 0 : Math.sin(tv * 0.7) * 3), b = ballon();
          if (b) { ctx.save(); ctx.translate(bx, by); if (!calme) ctx.rotate(Math.sin(tv * 0.5) * 0.03); ctx.drawImage(b, -36, -36, 72, 108);
            const f = calme ? 0.6 : Math.max(0, Math.sin(tv * 1.3)) * (0.7 + 0.3 * Math.sin(tv * 23)); if (f > 0.05) { ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(-2.2, 38.5); ctx.quadraticCurveTo(-3, 34, 0, 38.5 - 9 * f); ctx.quadraticCurveTo(3, 34, 2.2, 38.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(-1.1, 38.5); ctx.quadraticCurveTo(-1.4, 36, 0, 38.5 - 5 * f); ctx.quadraticCurveTo(1.4, 36, 1.1, 38.5); ctx.closePath(); ctx.fill(); }
            ctx.restore(); } }
        const haut = anneau() ? 0 : altBi(xv);
        for (const p of PLANS) { const d = ((dv * S * p.k) % LF + LF) % LF, yy = HAUT + Math.min(16, Math.max(-6, haut * p.k * 10)); ctx.drawImage(p.c, -d, yy, LF, HF); if (d > LF - W) ctx.drawImage(p.c, LF - d, yy, LF, HF); }
        // Le talus de neige derrière la piste.
        const pts = []; for (let wx = s.x - 3.4; wx <= s.x + 6.2; wx += 0.2) pts.push([ex(wx), ey(wx)]);
        ctx.fillStyle = teinte("talus", 0, YR - 70, 0, BAS, 0, "#FFFFFF", 1, "#E4DCF5"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 12); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        if (anneau()) {
          // L'anneau de pénalité : barrières rouges et blanches, banderole, compteur de tours.
          const d0 = dv;
          for (let i = Math.ceil((d0 - 3.6) / 1.5); i * 1.5 <= d0 + 6.4; i++) { const X = XR + (i * 1.5 - d0) * S, Yp = YR - 12; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 2); ctx.lineTo(X, Yp - 22); ctx.stroke(); ctx.fillStyle = i % 2 ? R : C; trait(ctx, 1.2); ctx.beginPath(); ctx.rect(X, Yp - 21, 1.5 * S, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = i % 2 ? C : R; ctx.beginPath(); ctx.rect(X, Yp - 12, 1.5 * S, 5); ctx.fill(); ctx.stroke(); }
        } else {
          // Les fanions de piste tous les six mètres, les panneaux des partenaires, les sommets, les stands, les arches.
          for (let i = Math.ceil((s.x - 3.6) / 6); i * 6 <= s.x + 6.4; i++) { const wx = i * 6, X = ex(wx), Yp = ey(wx) - 12; ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, Yp + 2); ctx.lineTo(X, Yp - 24); ctx.stroke(); const bat = calme ? 0 : Math.sin(tv * 6 + i) * 2; ctx.fillStyle = i % 2 ? B : R; trait(ctx, 1.1); ctx.beginPath(); ctx.moveTo(X, Yp - 24); ctx.lineTo(X + 13, Yp - 20 + bat); ctx.lineTo(X, Yp - 15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
          for (const [wx, t, fond] of PANNEAUX) { if (wx < s.x - 6 || wx > s.x + 8) continue; const X = ex(wx), Yp = ey(wx) - 11, l = t.length > 10 ? 148 : 116;
            // Un panneau de bord de piste : deux pieds, l'épaisseur du caisson, le cartouche d'écriture, la neige posée dessus, l'ombre au sol.
            ctx.fillStyle = "rgba(38,7,109,.13)"; ctx.beginPath(); ctx.ellipse(X + 5, Yp + 3, l / 2 + 4, 3.6, 0, 0, 6.3); ctx.fill();
            for (const dx of [-l / 2 + 10, l / 2 - 10]) { ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X + dx, Yp + 2); ctx.lineTo(X + dx, Yp - 8); ctx.stroke(); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 2; ctx.stroke(); }
            ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(X - l / 2 + 3.5, Yp - 40.5, l, 34, 5); ctx.fill();
            trait(ctx, 2); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(X - l / 2, Yp - 44, l, 34, 5); ctx.fill(); ctx.stroke();
            const coul = cartouche(X - l / 2 + 30, Yp - 38.5, l - 35, 24, fond), lt = l - 45;
            rond(ctx, X - l / 2 + 16, Yp - 26.5, 11, fond === N ? Y : C); texte(ctx, t, X - l / 2 + 30 + (l - 35) / 2, Yp - 26, ajuste(t, 14, lt), coul); chapeau(X - l / 2 + 2, Yp - 46, l - 4); }
          BI_SOMMETS.forEach((c, n) => { if (c.x < s.x - 5 || c.x > s.x + 8) return; spectateurs(c.x - 0.5, n, tv - joie < 1.2);
            grandFlacon(ctx, ex(c.x + 1.9), ey(c.x + 1.9) - 10, 58, [O, B, P, G][n], (g, x, y, r) => rond(g, x, y, r * 1.05, N));
            enseigne(c.x, c.nom, "Sommet · " + (n < 1 ? "1re" : n < 2 ? "2e" : "3e") + " boucle", N, Y); });
          BI_STANDS.forEach((wx, k) => { if (wx < s.x - 8 || wx > s.x + 9) return;
            spectateurs(wx - 3.4, 2 + k, false);
            enseigne(wx - 0.6, "Pas de tir · " + (k ? "debout" : "couché"), "5 bouchons à sceller", k ? O : G, C);
            // Au fond, la rampe de cibles : cinq bouchons noirs sur leur plaque.
            const X = ex(wx + 4.2), Yp = ey(wx + 4.2) - 12; trait(ctx, 1.8); ctx.fillStyle = "#3B2412"; ctx.fillRect(X - 30, Yp - 6, 4, 8); ctx.fillRect(X + 26, Yp - 6, 4, 8); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 36, Yp - 22, 72, 17, 3); ctx.fill(); ctx.stroke();
            const res = s.seancesFaites.find(q => q.k === k) ? s.journal.filter(e => e.type === "tir" && e.k === k) : s.st && s.st.k === k ? s.st.res : [];
            for (let i = 0; i < 5; i++) { const r = res[i]; ctx.fillStyle = r && r.ok ? "#FFFFFF" : NUIT; ctx.strokeStyle = r && !r.ok ? R : N; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X - 26 + i * 13, Yp - 13.5, k ? 4.6 : 3.4, 0, 6.3); ctx.fill(); ctx.stroke(); }
            // Le tapis du tireur.
            const Xt = ex(wx), Yt = ey(wx); ctx.fillStyle = G; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(Xt - 40, Yt - 1, 84, 5, 2); ctx.fill(); ctx.stroke(); });
          if (s.x < 9) arche(1.2, "DÉPART", V);
          if (s.x > BI_LONG - 11) { spectateurs(BI_LONG - 2.6, 3, true); arche(BI_LONG, "ARRIVÉE", Y); }
        }
        // La piste damée : la neige, ses stries, sa lisière dans l'ombre.
        ctx.fillStyle = teinte("piste", 0, YR - 30, 0, BAS, 0, "#FFFFFF", 0.5, "#F1ECFB", 1, "#DDD3F2"); ctx.beginPath(); ctx.moveTo(pts[0][0], BAS); for (const p of pts) ctx.lineTo(p[0], p[1] - 3); ctx.lineTo(pts[pts.length - 1][0], BAS); ctx.closePath(); ctx.fill();
        if (TERRAIN.piste && !anneau()) TERRAIN.piste(ctx, ex, ey, s, calme);
        if (root.PharmacoMondes && root.PharmacoMondes.talus) root.PharmacoMondes.talus(ctx, pts, XR - dv * S, YR + altBi(xv) * S * EX, 22, BAS);
        ctx.strokeStyle = "rgba(122,99,201,.5)"; ctx.lineWidth = 1.2; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 3) : ctx.moveTo(p[0], p[1] - 3)); ctx.stroke();
        ctx.strokeStyle = "rgba(122,99,201,.22)"; ctx.lineWidth = 1; ctx.beginPath(); const ref = anneau() ? dv : xv; for (let i = Math.ceil((ref - 3.4) * 2); i / 2 <= ref + 6.2; i++) { const wx = anneau() ? s.x : i / 2, X = XR + (i / 2 - ref) * S, Yj = anneau() ? YR : ey(wx); ctx.moveTo(X, Yj + 3); ctx.lineTo(X - 7, Yj + 16); } ctx.stroke();
        if (!anneau() && s.x > BI_LONG - 11) { const X = ex(BI_LONG), Yl = ey(BI_LONG); for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? N : C; ctx.beginPath(); ctx.moveTo(X - i * 1.6, Yl - 2 + i * 4); ctx.lineTo(X + 5 - i * 1.6, Yl - 2 + i * 4); ctx.lineTo(X + 3.4 - i * 1.6, Yl + 2 + i * 4); ctx.lineTo(X - 1.6 - i * 1.6, Yl + 2 + i * 4); ctx.closePath(); ctx.fill(); } }
      }
      /* Le profil du parcours, en tête : les trois boucles, les deux pas de tir, l'arrivée, et où l'on en est. */
      function profil() {
        const Y0 = 39, Y1 = HAUT, px = wx => 12 + wx * 336 / BI_LONG;
        ctx.fillStyle = NUIT; ctx.fillRect(0, Y0, W, Y1 - Y0);
        let lo = 1e9, hi = -1e9; for (let x = 0; x <= BI_LONG; x += 4) { const a = altBi(x); lo = Math.min(lo, a); hi = Math.max(hi, a); }
        const k = 24 / (hi - lo + 0.5), py = a => Y1 - 9 - (a - lo) * k;
        for (let x = 0; x < BI_LONG; x += 4) { const p = penteBi(x + 2), fait = x + 4 <= s.x; ctx.fillStyle = fait ? "#4A3D7A" : p > 0.085 ? R : p > 0.03 ? O : p < -0.03 ? B : G; ctx.beginPath(); ctx.moveTo(px(x), Y1 - 3); ctx.lineTo(px(x), py(altBi(x))); ctx.lineTo(px(x + 4) + 0.5, py(altBi(x + 4))); ctx.lineTo(px(x + 4) + 0.5, Y1 - 3); ctx.closePath(); ctx.fill(); }
        BI_STANDS.forEach((wx, i) => { const X = px(wx), Yc = py(altBi(wx)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 13); ctx.stroke(); ctx.fillStyle = s.etape > i * 2 + 1 ? "rgba(255,251,242,.5)" : C; ctx.beginPath(); ctx.arc(X, Yc - 16, 5, 0, 6.3); ctx.fill(); ctx.fillStyle = NUIT; ctx.beginPath(); ctx.arc(X, Yc - 16, 2.4, 0, 6.3); ctx.fill(); });
        { const X = px(BI_LONG), Yc = py(altBi(BI_LONG)); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Yc); ctx.lineTo(X, Yc - 16); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.fillStyle = (i + (i >> 1)) % 2 ? N : Y; ctx.fillRect(X - 9 + (i % 2) * 4.5, Yc - 16 + (i >> 1) * 4, 4.5, 4); } }
        const X = px(s.x), Ys = py(altBi(s.x)); rond(ctx, X, Ys - 5, 5, C);
        const tete = s.phase === "fiche" ? "3 boucles · 2 tirs · " + BI_LONG + " m" : s.pen > 0 ? "Anneau de pénalité : encore " + Math.ceil(s.pen) + " m" : s.etape < 4 ? "Boucle " + ((s.etape >> 1) + 1) + "/3 · tir " + (s.etape < 2 ? "couché" : "debout") + " dans " + Math.max(0, Math.round(BI_STANDS[s.etape >> 1] - s.x)) + " m" : "Boucle 3/3 · arrivée dans " + Math.max(0, Math.round(BI_LONG - s.x)) + " m";
        texte(ctx, s.phase === "tir" || s.phase === "pose" ? "Pas de tir · " + (s.etape === 1 ? "couché" : "debout") : tete, 10, Y0 + 9, 9.6, C, "left");
      }
      /* Les instruments de course : le pouls, la vitesse, le combo. */
      function cardio(x, y, l) {
        const p = s.pouls, zone = p >= RBI.rouge ? R : p >= RBI.dur ? O : p >= RBI.calme ? Y : "#5FE0A8", bat = calme ? 1 : 1 + 0.22 * Math.exp(-((tv * p / 60) % 1) / 0.18);
        ctx.fillStyle = "rgba(13,2,40,.62)"; ctx.beginPath(); ctx.roundRect(x, y, l, 50, 12); ctx.fill();
        if (s.rouge && !calme && Math.floor(tv * 5) % 2 === 0) { ctx.strokeStyle = R; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.save(); ctx.translate(x + 20, y + 19); ctx.scale(bat, bat); ctx.fillStyle = zone; ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-13, -1, -8, -11, 0, -4); ctx.bezierCurveTo(8, -11, 13, -1, 0, 8); ctx.fill(); ctx.restore();
        texte(ctx, String(Math.round(p)), x + 36, y + 17, 17, C, "left"); texte(ctx, "puls./min", x + 37, y + 30, 6.6, "rgba(255,251,242,.7)", "left");
        const gx = x + 10, gl = l - 20, gy = y + 39, u = q => borne((q - 90) / (RBI.max - 90), 0, 1);
        for (const [a, b, c] of [[90, RBI.calme, "#5FE0A8"], [RBI.calme, RBI.dur, Y], [RBI.dur, RBI.rouge, O], [RBI.rouge, RBI.max, R]]) { ctx.fillStyle = c; ctx.fillRect(gx + gl * u(a), gy, gl * (u(b) - u(a)) - 0.8, 4.4); }
        ctx.fillStyle = C; trait(ctx, 1.2); ctx.beginPath(); ctx.moveTo(gx + gl * u(p), gy + 6.5); ctx.lineTo(gx + gl * u(p) - 4, gy - 3); ctx.lineTo(gx + gl * u(p) + 4, gy - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      function instruments() {
        cardio(6, 102, 132);
        texte(ctx, kmh(s.v) + " km/h", 132, 118, 12.5, C, "right"); texte(ctx, s.rouge ? "dans le rouge" : s.schuss ? "en boule" : s.pouls >= RBI.dur ? "ça chauffe" : "", 132, 131, 7, s.rouge ? "#FFB59E" : s.schuss ? B : Y, "right");
        if (s.combo > 0) { const kC = calme ? 1 : 1 + Math.max(0, 0.22 - (tv - comboT)) * 1.6;
          ctx.save(); ctx.translate(72, 172); ctx.scale(kC, kC); ctx.fillStyle = O; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-58, -13, 116, 26, 13); ctx.fill(); ctx.strokeStyle = C; ctx.stroke();
          texte(ctx, "COMBO ×" + s.combo, 0, -2, 12.5, C); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.roundRect(-44, 7, 88, 2.8, 1.4); ctx.fill(); ctx.fillStyle = s.comboT < 3 ? Y : C; ctx.beginPath(); ctx.roundRect(-44, 7, Math.max(1.5, 88 * s.comboT / RBI.comboDelai), 2.8, 1.4); ctx.fill(); ctx.restore(); }
        if (gesteA && tv - gesteA.n < 1.4 && !clos) pastille(gesteA.t, s.phase === "tir" ? 180 : 86, s.phase === "tir" ? 362 : 198, 9.4, gesteA.ok ? "rgba(255,251,242,.96)" : "rgba(13,2,40,.85)", gesteA.ok ? N : "#FFB59E", calme ? 1 : 1 + Math.max(0, 0.14 - (tv - gesteA.n)) * 1.5);
      }
      /* Le bandeau : le chrono de course, les dix bouchons, la barrière horaire. */
      function entete() {
        const reste = duree - s.t;
        ctx.fillStyle = N; ctx.fillRect(0, 0, W, 34);
        texte(ctx, "CHRONO", 10, 9, 6.6, "rgba(255,251,242,.7)", "left"); texte(ctx, temps(s.arrivee ? s.tA : s.t), 10, 22.5, 16, Y, "left");
        for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) { const f = s.seancesFaites.find(q => q.k === k), L = f ? s.journal.filter(e => e.type === "tir" && e.k === k) : s.st && s.st.k === k && s.phase !== "course" ? s.st.res : [], r = L[i], x = 112 + k * 62 + i * 10.5; ctx.fillStyle = r ? (r.ok ? C : R) : f ? R : "rgba(255,251,242,.22)"; ctx.beginPath(); ctx.arc(x, 20, 3.8, 0, 6.3); ctx.fill(); if (r && r.ok) { ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(x, 20, 1.6, 0, 6.3); ctx.fill(); } }
        texte(ctx, "COUCHÉ", 133, 8, 6, "rgba(255,251,242,.6)"); texte(ctx, "DEBOUT", 195, 8, 6, "rgba(255,251,242,.6)");
        texte(ctx, "BARRIÈRE", W - 10, 9, 6.6, "rgba(255,251,242,.7)", "right"); texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 10, 22.5, 14, reste <= 15 ? O : C, "right");
        ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, 34, W, 5); ctx.fillStyle = reste <= 15 ? O : Y; ctx.fillRect(0, 34, W * Math.max(0, reste / duree), 5);
      }
      /* Le pupitre de course : la consigne, et la barre du rythme (le curseur repart à chaque poussée, on pousse dans le vert). */
      function pupitreCourse() {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, BI_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const T = cycleBi(s), u = s.c / T, p = s.pen > 0 ? 0 : penteBi(s.x), M = 1.7, x0 = 30, L = 300, yb = BAS + 44, X = q => x0 + L * Math.min(1, q / M);
        let t, coul = C;
        if (clos) { t = s.arrivee ? "Ligne franchie : chrono arrêté" : "Barrière horaire : course arrêtée"; coul = Y; }
        else if (s.phase === "fiche") t = "Le chrono partira à votre premier appui";
        else if (s.phase === "pose") { t = "Au pas de tir : on se met en position…"; coul = Y; }
        else if (s.phase === "releve") { const m = s.pen / RBI.anneau; t = m > 0 ? Math.round(m) + (m > 1.5 ? " anneaux" : " anneau") + " de pénalité à skier" : "Sans faute : on repart !"; coul = m > 0 ? "#FFB59E" : "#8FF0C4"; }
        else if (s.chasse) { t = "Chasse-neige : le pas de tir est là"; coul = Y; }
        else if (s.rouge) { t = "Dans le rouge : espacez vos poussées"; coul = "#FFB59E"; }
        else if (s.schuss && p < -0.03) { t = "En boule : la pente travaille, le pouls retombe"; coul = "#8FF0C4"; }
        else if (p < -0.05 && s.v > 5) { t = "Vraie descente : ne touchez plus, laissez glisser"; coul = "#8FF0C4"; }
        else if (s.etape < 4 && s.pen <= 0 && BI_STANDS[s.etape >> 1] - s.x < 28) { t = s.pouls > RBI.calme ? "Le pas de tir approche : levez le pied, calmez le pouls" : "Pouls calme : parfait pour tirer"; coul = s.pouls > RBI.calme ? Y : "#8FF0C4"; }
        else if (s.pen > 0) { t = "Anneau de pénalité : poussez en rythme"; coul = "#FFB59E"; }
        else if (u >= M && s.v < 1) t = tactile ? "Touchez pour pousser sur vos skis" : "Espace ou clic pour pousser sur vos skis";
        else if (s.poussees < 4) t = tactile ? "Touchez quand le curseur est dans le vert" : "Espace ou clic quand le curseur est dans le vert";
        else if (p > 0.05) { t = "Ça grimpe : le bon rythme se resserre"; coul = Y; }
        else if (s.serie >= 3) { t = "Glisse parfaite ×" + s.serie + " : gardez ce rythme"; coul = "#8FF0C4"; }
        else t = "Poussez à chaque passage dans le vert";
        texte(ctx, t, 180, BAS + 17, 11.2, coul);
        // La barre : trop tôt (orangé), la fenêtre parfaite (vert), la glisse qui meurt (bleu).
        ctx.fillStyle = "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x0 - 4, yb - 13, L + 8, 26, 13); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x0, yb - 9, L, 18, 9); ctx.clip();
        ctx.fillStyle = degrade(ctx, x0, 0, X(RBI.fen[0]), 0, 0, "rgba(216,64,43,.75)", 1, "rgba(236,119,57,.8)"); ctx.fillRect(x0, yb - 9, X(RBI.fen[0]) - x0, 18);
        const vert = u >= RBI.fen[0] && u <= RBI.fen[1] && s.phase === "course" && !s.schuss; ctx.fillStyle = vert ? "#5FE0A8" : G; ctx.fillRect(X(RBI.fen[0]), yb - 9, X(RBI.fen[1]) - X(RBI.fen[0]), 18);
        ctx.fillStyle = "rgba(143,199,232,.6)"; ctx.fillRect(X(RBI.fen[1]), yb - 9, x0 + L - X(RBI.fen[1]), 18); ctx.restore();
        texte(ctx, "trop tôt", (x0 + X(RBI.fen[0])) / 2, yb + 0.5, 8, "rgba(255,251,242,.9)"); texte(ctx, "POUSSEZ", (X(RBI.fen[0]) + X(RBI.fen[1])) / 2, yb + 0.5, 8.6, vert ? N : C); texte(ctx, "trop tard", (X(RBI.fen[1]) + x0 + L) / 2, yb + 0.5, 8, "rgba(13,2,40,.75)");
        if (s.phase === "course" || s.phase === "fiche") { const arret = s.phase === "course" && u >= M, xc = s.phase === "fiche" || arret ? X(RBI.fen[0] + 0.15) : X(u), kP = calme ? 1 : 1 + Math.max(0, 0.16 - (tv - pousseT)) * 2;
          ctx.fillStyle = C; trait(ctx, 2.2); ctx.beginPath(); ctx.roundRect(xc - 3.5 * kP, yb - 15, 7 * kP, 30, 3.5); ctx.fill(); ctx.stroke(); }
        if (pousseQ && tv - pousseT < 0.7 && s.phase === "course") { const q = pousseQ, m = q.parfaite ? "Parfait !" : q.u < RBI.fen[0] ? (q.q < 0.5 ? "Précipité" : "Un peu tôt") : "Tardif"; texte(ctx, m, borne(X(Math.min(q.u, M)), 50, 310), yb + 20, 8.6, q.parfaite ? "#8FF0C4" : q.u < RBI.fen[0] ? "#FFB59E" : B); }
        texte(ctx, tactile ? "un toucher = une poussée · descente : on lâche tout" : "Espace ou clic = une poussée · descente : on lâche tout", 180, yb + 34, 8, "rgba(255,251,242,.55)");
      }
      /* Le pas de tir : la lunette (la plaque défile derrière la mire fixe), le compte à rebours, le pouls, le souffle, le vent. */
      // Le stand vu du tireur, peint une fois : la forêt, la butte, la rampe des cinq couloirs au loin, les lignes qui fuient, le tapis.
      let STAND = null;
      const stand = () => {
        if (STAND) return STAND; const [c, g] = calque(W, HF), h = suite(71);
        g.drawImage(CIEL, 0, 0, W, HF); g.drawImage(PLANS[0].c, -140, -34, LF, HF); g.drawImage(PLANS[1].c, -200, -52, LF, HF);
        // La butte de tir, son ombre, la rampe et ses cinq plaques.
        g.fillStyle = degrade(g, 0, 150, 0, 190, 0, "#FFFFFF", 1, "#D9CEF2"); g.beginPath(); g.moveTo(0, 190); g.lineTo(0, 168); for (let x = 0; x <= W; x += 6) g.lineTo(x, 160 + 4 * Math.sin(x / 40) + 3 * Math.sin(x / 17 + 1)); g.lineTo(W, 190); g.closePath(); g.fill();
        for (let i = 0; i < 9; i++) sapin(g, 18 + i * 41 + h() * 10, 164, 34 + h() * 14, "#2B5E6B", "rgba(255,255,255,.85)");
        g.fillStyle = degrade(g, 0, 176, 0, HF, 0, "#FFFFFF", 0.5, "#F1ECFB", 1, "#D9CEF2"); g.fillRect(0, 178, W, HF - 178);
        g.fillStyle = "rgba(38,7,109,.14)"; g.beginPath(); g.ellipse(180, 184, 150, 5, 0, 0, 6.3); g.fill();
        g.fillStyle = "#3B2412"; for (const x of [44, 316]) g.fillRect(x - 2, 162, 4, 22); g.fillStyle = "#2A1A55"; g.beginPath(); g.roundRect(38, 160, 284, 15, 3); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(180, 160, 142, 3, 0, Math.PI, 0); g.fill();
        for (let i = 0; i < 5; i++) { const x = 68 + i * 56; g.fillStyle = C; g.beginPath(); g.roundRect(x - 22, 162.5, 44, 10, 1.5); g.fill(); g.fillStyle = NUIT; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x - 16 + j * 8, 167.5, 2.4, 0, 6.3); g.fill(); } }
        // Les couloirs, en perspective : cordes, fanions, numéros.
        for (let i = 0; i <= 5; i++) { const x0 = 40 + i * 56, x1 = 180 + (i - 2.5) * 190; g.strokeStyle = "rgba(122,99,201,.4)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, 186); g.lineTo(x1, HF); g.stroke();
          for (let j = 1; j < 6; j++) { const u = j / 6, e = u * u, x = lerp(x0, x1, e), y = lerp(186, HF, e); g.fillStyle = (i + j) % 2 ? R : B; g.beginPath(); g.moveTo(x, y - 2 - 8 * e); g.lineTo(x + 3 + 8 * e, y + 1); g.lineTo(x, y + 2); g.closePath(); g.fill(); } }
        // Le tapis du tireur, au premier plan, et la pénombre des bords : le regard va à la lunette.
        g.fillStyle = degrade(g, 0, 262, 0, HF, 0, "#2F8A66", 1, "#1F5C49"); g.beginPath(); g.moveTo(118, 270); g.lineTo(242, 270); g.lineTo(300, HF); g.lineTo(60, HF); g.closePath(); g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(118 + i * 24.8, 270); g.lineTo(60 + i * 48, HF); g.stroke(); }
        const v = g.createRadialGradient(180, 150, 120, 180, 150, 300); v.addColorStop(0, "rgba(13,2,40,0)"); v.addColorStop(1, "rgba(13,2,40,.5)"); g.fillStyle = v; g.fillRect(0, 0, W, HF);
        return (STAND = c);
      };
      // La rampe de cibles vue dans la lunette, peinte une fois par séance (8 points par unité de plaque) : la butte, les sapins, le
      // portique de bois, le caisson d'acier coiffé de neige et ses cinq bouchons sertis.
      const PLAQUES = {}, PK = 8, PL = 110, PH = 46;
      const plaque = k => {
        if (PLAQUES[k]) return PLAQUES[k]; const r = RBI.seances[k].r, c = document.createElement("canvas"); c.width = PL * 2 * PK; c.height = PH * 2 * PK; const g = c.getContext("2d"), h = suite(13 + k); g.scale(PK, PK); g.translate(PL, PH);
        g.fillStyle = degrade(g, 0, -PH, 0, PH, 0, "#BCD6EE", 0.35, "#E6EEF8", 0.5, "#FFFFFF", 1, "#DCD2F3"); g.fillRect(-PL, -PH, PL * 2, PH * 2);
        for (let i = -6; i <= 6; i++) sapin(g, i * 18 + h() * 6, -17 + h() * 3, 15 + h() * 7, "#2B5E6B", "rgba(255,255,255,.85)");
        g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-PL, -15); for (let x = -PL; x <= PL; x += 4) g.lineTo(x, -17 + 1.6 * Math.sin(x / 9)); g.lineTo(PL, PH); g.lineTo(-PL, PH); g.closePath(); g.fill();
        g.fillStyle = "rgba(38,7,109,.12)"; g.beginPath(); g.ellipse(4, 31, 64, 3.4, 0, 0, 6.3); g.fill();
        // Le portique de bois.
        for (const x of [-68, 64]) { g.fillStyle = degrade(g, x, 0, x + 4, 0, 0, "#6B4A2E", 0.5, "#B5793C", 1, "#4A2F1A"); g.fillRect(x, -24, 4, 55); } g.fillStyle = degrade(g, 0, -27, 0, -22, 0, "#C48A4C", 1, "#6B4A2E"); g.fillRect(-72, -27, 144, 4.5);
        // Le caisson d'acier, son biseau, sa plaque blanche, ses boulons.
        g.fillStyle = "#0D0228"; g.beginPath(); g.roundRect(-55, -14, 112, 30, 3); g.fill();
        g.fillStyle = degrade(g, 0, -15.5, 0, 14.5, 0, "#5B4A9C", 0.12, "#2A1A55", 1, "#170845"); g.beginPath(); g.roundRect(-56, -15.5, 112, 30, 3); g.fill();
        g.fillStyle = degrade(g, 0, -12, 0, 11, 0, "#FFFFFF", 1, "#E9E1F6"); g.beginPath(); g.roundRect(-53, -12, 106, 23, 1.6); g.fill(); g.strokeStyle = "rgba(13,2,40,.35)"; g.lineWidth = 0.4; g.stroke();
        g.fillStyle = "#C9CCDD"; for (const [x, y] of [[-54.3, -13.8], [54.3, -13.8], [-54.3, 12.8], [54.3, 12.8]]) { g.beginPath(); g.arc(x, y, 0.8, 0, 6.3); g.fill(); }
        for (let i = 0; i < BI_CIBLES; i++) { const X = BI_X[i];
          // Le logement dans l'ombre, la bague sertie, le bouchon bombé et son reflet.
          g.fillStyle = "rgba(13,2,40,.28)"; g.beginPath(); g.arc(X + 0.7, 0.9, r + 1.5, 0, 6.3); g.fill();
          const ba = g.createLinearGradient(X - r, -r, X + r, r); ba.addColorStop(0, "#F4F4FA"); ba.addColorStop(0.5, "#9A9CB0"); ba.addColorStop(1, "#E3E4EE"); g.fillStyle = ba; g.beginPath(); g.arc(X, 0, r + 1.3, 0, 6.3); g.fill();
          g.strokeStyle = "rgba(13,2,40,.45)"; g.lineWidth = 0.18; g.beginPath(); for (let j = 0; j < 28; j++) { const a = j * 6.2832 / 28; g.moveTo(X + Math.cos(a) * (r + 0.25), Math.sin(a) * (r + 0.25)); g.lineTo(X + Math.cos(a) * (r + 1.2), Math.sin(a) * (r + 1.2)); } g.stroke();
          const bo = g.createRadialGradient(X - r * 0.35, -r * 0.4, r * 0.05, X, 0, r); bo.addColorStop(0, "#5A506E"); bo.addColorStop(0.35, "#221A30"); bo.addColorStop(1, "#08040F"); g.fillStyle = bo; g.beginPath(); g.arc(X, 0, r, 0, 6.3); g.fill();
          g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(X - r * 0.36, -r * 0.42, r * 0.3, r * 0.17, -0.6, 0, 6.3); g.fill();
          g.fillStyle = N; g.beginPath(); g.roundRect(X - 2.6, 17.2, 5.2, 4.4, 1); g.fill(); g.font = "800 3.2px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = Y; g.fillText(String(i + 1), X, 19.6); }
        // La neige posée sur le caisson et sur le portique.
        g.fillStyle = "#FFFFFF"; g.strokeStyle = "rgba(122,99,201,.4)"; g.lineWidth = 0.25; for (const [x0, l, y] of [[-55, 110, -15.6], [-71, 142, -27.2]]) { g.beginPath(); g.moveTo(x0, y + 0.4); for (let j = 0; j < 9; j++) g.quadraticCurveTo(x0 + (j + 0.5) * l / 9, y - 2.4 - (j % 3) * 0.7, x0 + (j + 1) * l / 9, y + 0.4); g.lineTo(x0 + l, y + 1.2); g.lineTo(x0, y + 1.2); g.closePath(); g.fill(); g.stroke(); }
        return (PLAQUES[k] = c);
      };
      let VERRE = null;
      function vueTir() {
        const q = s.st, cfg = RBI.seances[q.k], r = cfg.r;
        ctx.drawImage(stand(), 0, HAUT, W, HF);
        if (!calme) flocon(false);
        // Le fanion du vent, sur son mât.
        { const fx = 322, fy = 168, f = q.ventF / 3, bat = calme ? 0 : Math.sin(tv * 9) * 2; ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(fx, fy + 40); ctx.lineTo(fx, fy); ctx.stroke(); ctx.strokeStyle = "#C9CCDD"; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = O; trait(ctx, 1.4); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + f * 16, fy + 2 + bat * 0.5, fx + f * 32, fy + 5 + bat + (1 - Math.abs(f)) * 12); ctx.lineTo(fx, fy + 13); ctx.closePath(); ctx.fill(); ctx.stroke(); pastille("VENT", fx - 2, fy + 50, 6.6, "rgba(13,2,40,.6)", C); }
        // La lunette : son ombre portée, puis ce qu'elle montre.
        const rec = calme ? 0 : Math.max(0, 0.16 - (tv - coupT)) / 0.16, cy = LY - rec * 9;
        ctx.fillStyle = "rgba(13,2,40,.28)"; ctx.beginPath(); ctx.arc(LX + 5, cy + 8, LR + 8, 0, 6.3); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(LX, cy, LR, 0, 6.3); ctx.clip();
        ctx.drawImage(plaque(q.k), LX - (q.R.x + PL) * Z, cy - (q.R.y + PH) * Z, PL * 2 * Z, PH * 2 * Z);
        ctx.save(); ctx.translate(LX - q.R.x * Z, cy - q.R.y * Z); ctx.scale(Z, Z);
        for (let i = 0; i < BI_CIBLES; i++) {
          const X = BI_X[i], c = q.res[i];
          if (c && c.ok) { const a = calme || !c.t ? 1 : Math.min(1, (s.t - c.t) / 0.2); ctx.fillStyle = "rgba(13,2,40,.3)"; ctx.beginPath(); ctx.arc(X + 0.8, 1, r + 0.9, 0, 6.3); ctx.fill(); ctx.save(); ctx.translate(X, -(1 - a) * r); ctx.scale(1, Math.max(0.06, a)); rond(ctx, 0, 0, r + 0.7, Y); ctx.fillStyle = "rgba(255,255,255," + 0.5 * (1 - a) + ")"; ctx.beginPath(); ctx.arc(0, 0, r + 0.7, 0, 6.3); ctx.fill(); ctx.restore(); }
          else if (c) { ctx.strokeStyle = R; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(X, 0, r + 2, 0, 6.3); ctx.stroke(); if (!c.perdu) { const ix = X + c.dx, iy = c.dy; ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.beginPath(); ctx.arc(ix, iy, 0.9, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.9)"; for (let j = 0; j < 7; j++) { ctx.beginPath(); ctx.arc(ix + Math.cos(j * 0.9) * 2, iy + Math.sin(j * 0.9) * 2, 0.55, 0, 6.3); ctx.fill(); } } }
          else if (i === q.cible) { ctx.strokeStyle = Y; ctx.lineWidth = 0.5; ctx.setLineDash([1.6, 1.2]); ctx.lineDashOffset = calme ? 0 : -tv * 6; ctx.beginPath(); ctx.arc(X, 0, r + 2.6, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }
        }
        ctx.restore();
        // Le bouchon de liège qui part, la neige qui passe devant l'objectif.
        if (coupA && tv - coupT < 0.12 && !calme) { const u = (tv - coupT) / 0.12; ctx.fillStyle = LIEGE; trait(ctx, 1.2); ctx.beginPath(); ctx.roundRect(LX - 5 * (1 - u) - 1, lerp(cy + LR, cy, u) - 4 * (1 - u), 10 * (1 - u) + 2, 12 * (1 - u) + 2, 2); ctx.fill(); ctx.stroke(); }
        if (!calme) flocon(true);
        // Le verre : l'ombre du bord, un reflet ; le voile rouge de l'apnée qui dure.
        if (!VERRE) { VERRE = ctx.createRadialGradient(LX, LY, LR * 0.6, LX, LY, LR); VERRE.addColorStop(0, "rgba(13,2,40,0)"); VERRE.addColorStop(0.8, "rgba(13,2,40,.28)"); VERRE.addColorStop(1, "rgba(13,2,40,.78)"); }
        ctx.save(); ctx.translate(0, cy - LY); ctx.fillStyle = VERRE; ctx.fillRect(LX - LR, LY - LR, LR * 2, LR * 2); ctx.restore();
        ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 13; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(LX, cy, LR - 15, 3.5, 4.5); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(LX, cy, LR - 28, 0.5, 1.0); ctx.stroke();
        const hyp = q.apnee ? Math.max(0, q.ta - RBI.hypoxie) : 0; if (hyp > 0) { ctx.fillStyle = "rgba(216,64,43," + Math.min(0.35, hyp * 0.2) + ")"; ctx.fillRect(LX - LR, cy - LR, LR * 2, LR * 2); }
        ctx.restore();
        // Le dioptre : l'anneau de visée, ses quatre repères, le point central (vert sur le bouchon).
        const dedans = Math.hypot(q.R.x - BI_X[Math.min(q.cible, 4)], q.R.y) < r, kb = calme ? 0 : Math.exp(-((q.phh) % 1) / 0.12), ra = (r + 2.6) * Z;
        ctx.strokeStyle = "rgba(13,2,40,.9)"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(LX, cy, ra, 0, 6.3); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(LX, cy, ra + 1.8, 3.4, 5.2); ctx.stroke();
        ctx.strokeStyle = "rgba(13,2,40,.9)"; ctx.lineWidth = 1.8; ctx.lineCap = "butt"; ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(LX + dx * ra, cy + dy * ra); ctx.lineTo(LX + dx * (LR - 4), cy + dy * (LR - 4)); } ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i <= 3; i++) for (const sg of [-1, 1]) { const d = ra + i * (LR - ra) / 4; ctx.moveTo(LX + sg * d, cy - 3); ctx.lineTo(LX + sg * d, cy + 3); ctx.moveTo(LX - 3, cy + sg * d); ctx.lineTo(LX + 3, cy + sg * d); } ctx.stroke();
        ctx.fillStyle = dedans && q.cible < 5 ? "#2FBF7F" : R; trait(ctx, 1.2); ctx.beginPath(); ctx.arc(LX, cy, 3.2, 0, 6.3); ctx.fill(); ctx.stroke(); if (dedans && q.cible < 5 && !calme) { ctx.strokeStyle = "rgba(47,191,127,.6)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(LX, cy, 6 + Math.sin(tv * 12) * 1.2, 0, 6.3); ctx.stroke(); }
        // Le corps de la lunette : un tube d'acier bleui, son filet clair, ses molettes.
        ctx.strokeStyle = NUIT; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(LX, cy, LR + 4, 0, 6.3); ctx.stroke(); ctx.strokeStyle = teinte("tube", LX - LR, LY - LR, LX + LR, LY + LR, 0, "#8D7AD6", 0.3, "#3A2A80", 0.6, "#170845", 1, "#5B4A9C"); ctx.lineWidth = 8; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(LX, cy, LR + 7, 3.5, 4.9); ctx.stroke();
        for (const [a, cc] of [[-Math.PI / 2, Y], [0, "#C9CCDD"]]) { ctx.save(); ctx.translate(LX + Math.cos(a) * (LR + 11), cy + Math.sin(a) * (LR + 11)); ctx.rotate(a + Math.PI / 2); trait(ctx, 1.8); ctx.fillStyle = cc; ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(13,2,40,.4)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 3, -4); ctx.lineTo(i * 3, 4); } ctx.stroke(); ctx.restore(); }
        ctx.strokeStyle = "rgba(216,64,43," + kb * Math.min(1, Math.max(0, s.pouls - 110) / 60) + ")"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(LX, cy, LR - 2, 0, 6.3); ctx.stroke();
        if (!calme && tv - coupT < 0.3 && coupA) { const u = (tv - coupT) / 0.3; ctx.strokeStyle = (coupA.ok ? "rgba(236,213,103," : "rgba(255,251,242,") + (1 - u) + ")"; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(LX, cy, 14 + u * (coupA.ok ? 70 : 34), 0, 6.3); ctx.stroke(); }
        // La carabine à bouchons, au premier plan : le fût de bois galbé, le canon d'acier, le guidon, le bouchon réarmé.
        { const by = cy + LR + 10, d = rec * 8; trait(ctx, 2.2);
          ctx.fillStyle = teinte("fut", LX - 22, 0, LX + 22, 0, 0, "#5E3B1C", 0.3, "#C48A4C", 0.55, "#D9A566", 0.8, "#9A6430", 1, "#4A2F1A"); ctx.beginPath(); ctx.moveTo(LX - 24, BAS); ctx.quadraticCurveTo(LX - 15, by + 40 + d, LX - 10, by + 20 + d); ctx.lineTo(LX + 10, by + 20 + d); ctx.quadraticCurveTo(LX + 15, by + 40 + d, LX + 24, BAS); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(74,47,26,.5)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (const x of [-7, -1, 6]) { ctx.moveTo(LX + x, by + 26 + d); ctx.quadraticCurveTo(LX + x * 1.5, by + 44, LX + x * 2, BAS); } ctx.stroke();
          trait(ctx, 2); ctx.fillStyle = teinte("canon", LX - 7, 0, LX + 7, 0, 0, "#4A4860", 0.4, "#D5D7E6", 0.6, "#C9CCDD", 1, "#3A384E"); ctx.beginPath(); ctx.roundRect(LX - 7, by + 1 + d, 14, 21, 2.5); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(LX, by - 3 + d, 5.4, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(LX - 5.4, by - 3 + d); ctx.lineTo(LX - 5.4, by + 2 + d); ctx.moveTo(LX + 5.4, by - 3 + d); ctx.lineTo(LX + 5.4, by + 2 + d); ctx.stroke();
          if (q.arme <= 0 && q.cible < 5) { trait(ctx, 1.4); ctx.fillStyle = teinte("liege", LX - 4, 0, LX + 4, 0, 0, "#B98A5A", 0.5, "#F0CFA4", 1, "#A87848"); ctx.beginPath(); ctx.roundRect(LX - 4, by - 4 + d, 8, 7, 2); ctx.fill(); ctx.stroke(); } }
        // Le tireur, en médaillon : couché sur son tapis, ou debout.
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.beginPath(); ctx.roundRect(6, 346, 104, 52, 12); ctx.fill(); tireur(q.k ? 50 : 64, q.k ? 394 : 388, q.k, rec, q.k ? 0.62 : 0.8); texte(ctx, q.k ? "DEBOUT" : "COUCHÉ", 100, 356, 7, Y, "right");
        // Le compte à rebours.
        { const t = q.reste, press = t <= 5, k = press && !calme ? 1 + 0.08 * Math.abs(Math.sin(tv * 8)) : 1; ctx.save(); ctx.translate(300, 120); ctx.scale(k, k); ctx.fillStyle = press ? R : "rgba(13,2,40,.72)"; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-52, -18, 104, 36, 12); ctx.fill(); if (press) { ctx.strokeStyle = C; ctx.stroke(); }
          texte(ctx, "COMPTE À REBOURS", 0, -9.5, 6.4, "rgba(255,251,242,.8)"); texte(ctx, String(Math.max(0, t).toFixed(1)).replace(".", ",") + " s", 0, 5.5, 16, press ? C : Y); ctx.restore();
          ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.roundRect(250, 141, 100, 3.4, 1.7); ctx.fill(); ctx.fillStyle = press ? R : Y; ctx.beginPath(); ctx.roundRect(250, 141, Math.max(2, 100 * t / cfg.duree), 3.4, 1.7); ctx.fill(); }
        cardio(6, 102, 132);
        // Le souffle : l'apnée qui se charge, puis l'air qui manque.
        { const x = 256, y = 352, l = 96, u = q.apnee ? q.ta / (RBI.hypoxie + 2) : 0; ctx.fillStyle = "rgba(13,2,40,.62)"; ctx.beginPath(); ctx.roundRect(x - 6, y - 6, l + 12, 46, 12); ctx.fill();
          texte(ctx, q.apnee ? (hyp > 0 ? "L'AIR MANQUE !" : "APNÉE") : "RESPIRATION", x + l / 2, y + 4, 7.4, hyp > 0 ? "#FFB59E" : q.apnee ? "#8FF0C4" : "rgba(255,251,242,.75)");
          ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(x, y + 13, l, 7, 3.5); ctx.fill(); const lim = l * RBI.hypoxie / (RBI.hypoxie + 2); ctx.fillStyle = "rgba(216,64,43,.5)"; ctx.beginPath(); ctx.roundRect(x + lim, y + 13, l - lim, 7, [0, 3.5, 3.5, 0]); ctx.fill();
          if (q.apnee) { ctx.fillStyle = hyp > 0 ? R : "#5FE0A8"; ctx.beginPath(); ctx.roundRect(x, y + 13, Math.max(3, l * Math.min(1, u)), 7, 3.5); ctx.fill(); }
          else { const b = calme ? 0.5 : 0.5 + 0.5 * Math.sin(q.phb); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x + l / 2, y + 16.5, 2.5 + b * 3, 0, 6.3); ctx.fill(); }
          texte(ctx, q.arme > 0 ? "réarmement…" : q.apnee ? "relâchez : le coup part" : tactile ? "posez le doigt" : "tenez Espace ou le clic", x + l / 2, y + 30, 7, "rgba(255,251,242,.8)"); }
      }
      function pupitreTir() {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, BI_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const q = s.st, cfg = RBI.seances[q.k]; let t, coul = C;
        if (q.arme > 0) { t = "Réarmement : la mire passe au bouchon suivant"; coul = Y; }
        else if (!q.apnee) { t = s.pouls > RBI.calme + 10 && q.reste > 8 ? "Pouls haut : la mire saute. Attendre calme… ou tirer" : tactile ? "Posez le doigt : on bloque la respiration" : "Tenez Espace (ou le clic) : on bloque la respiration"; coul = s.pouls > RBI.calme + 10 && q.reste > 8 ? Y : C; }
        else if (q.ta > RBI.hypoxie) { t = "L'air manque, la mire tremble : relâchez !"; coul = "#FFB59E"; }
        else { t = tactile ? "Glissez pour centrer le bouchon, relâchez pour tirer" : "Flèches (ou souris) pour centrer, relâchez pour tirer"; coul = "#8FF0C4"; }
        texte(ctx, t, 180, BAS + 17, 10.8, coul);
        // Les cinq bouchons de la séance, en grand.
        for (let i = 0; i < 5; i++) { const x = 84 + i * 48, y = BAS + 50, c = q.res[i], ici = i === q.cible, k = ici && !calme ? 1 + 0.06 * Math.sin(tv * 7) : 1;
          ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
          if (ici) { ctx.strokeStyle = Y; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.3); ctx.stroke(); }
          ctx.fillStyle = "#C9CCDD"; ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, 6.3); ctx.fill(); ctx.fillStyle = "#17101F"; ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, 6.3); ctx.fill();
          if (c && c.ok) rond(ctx, 0, 0, 14.5, Y); else if (c) { ctx.strokeStyle = R; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); }
          ctx.restore(); }
        texte(ctx, "Tir " + cfg.nom + " · bouchon manqué : un anneau de pénalité de " + RBI.anneau + " m", 180, BAS + 82, 8, "rgba(255,251,242,.6)");
      }
      /* La fiche du départ, chrono en pause : la course et le tir en quatre vignettes. */
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 70, GT = 8, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 214, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, BI_H - 39);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(14, 108, 332, 300, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 108, 332, 50, [16, 16, 0, 0]); ctx.fill(); rond(ctx, 40, 133, 17, Y);
        texte(ctx, "3 BOUCLES · 2 TIRS · BARRIÈRE À " + Math.round(duree) + " S", 196, 123, 8.6, Y); texte(ctx, "Le biathlon du préparatoire", 196, 141, 15.5, C);
        texte(ctx, "Skiez en rythme et scellez les dix bouchons. Chaque bouchon", 180, 176, 9.6, N); texte(ctx, "manqué : un anneau de pénalité à skier. Le chrono tourne !", 180, 189, 9.6, N);
        const doigtF = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const TITRES = ["Toucher", "Lâcher", "Poser, glisser", "Relâcher"], SOUS = ["dans le vert : on pousse", "en descente : le pouls retombe", "apnée : on centre le bouchon", "le coup part : scellé !"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { const u = calme ? 0.62 : (tv * 0.9) % 1; ctx.fillStyle = "rgba(236,119,57,.8)"; ctx.beginPath(); ctx.roundRect(x + 9, YT + 22, 30, 10, [5, 0, 0, 5]); ctx.fill(); ctx.fillStyle = G; ctx.fillRect(x + 39, YT + 22, 13, 10); ctx.fillStyle = "rgba(143,199,232,.8)"; ctx.beginPath(); ctx.roundRect(x + 52, YT + 22, 10, 10, [0, 5, 5, 0]); ctx.fill(); ctx.fillStyle = C; trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(x + 9 + u * 50 - 2.5, YT + 18, 5, 18, 2.5); ctx.fill(); ctx.stroke(); doigtF(cx + 10, YT + 56, u > 0.56 && u < 0.86); }
          else if (i === 1) { ctx.strokeStyle = B; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + 10, YT + 26); ctx.lineTo(x + LT - 10, YT + 50); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.moveTo(cx - 14, YT + 20); ctx.bezierCurveTo(cx - 24, YT + 12, cx - 20, YT + 5, cx - 14, YT + 10); ctx.bezierCurveTo(cx - 8, YT + 5, cx - 4, YT + 12, cx - 14, YT + 20); ctx.fill(); texte(ctx, "↓", cx - 1, YT + 13, 12, G); doigtF(cx + 20, YT + 20, false); }
          else if (i === 2) { ctx.fillStyle = "#17101F"; ctx.beginPath(); ctx.arc(cx - 8, YT + 34, 9, 0, 6.3); ctx.fill(); trait(ctx, 2); ctx.beginPath(); ctx.arc(cx - 2, YT + 30, 14, 0, 6.3); ctx.stroke(); ctx.fillStyle = R; ctx.beginPath(); ctx.arc(cx - 2, YT + 30, 2.4, 0, 6.3); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx + 26, YT + 58); ctx.lineTo(cx + 14, YT + 62); ctx.moveTo(cx + 18, YT + 58); ctx.lineTo(cx + 14, YT + 62); ctx.lineTo(cx + 18, YT + 66); ctx.stroke(); doigtF(cx + 26, YT + 58, true); }
          else { rond(ctx, cx - 4, YT + 32, 13, Y); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j * 0.785; ctx.moveTo(cx - 4 + Math.cos(a) * 17, YT + 32 + Math.sin(a) * 17); ctx.lineTo(cx - 4 + Math.cos(a) * 22, YT + 32 + Math.sin(a) * 22); } ctx.stroke(); doigtF(cx + 24, YT + 60, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, i === 2 ? 9.6 : 10.6, N);
          const mots = SOUS[i].split(" : "); texte(ctx, mots[0], cx, YT + HT + 24, 7.2, "rgba(38,7,109,.78)"); texte(ctx, mots[1], cx, YT + HT + 33.5, 7.2, "rgba(38,7,109,.78)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        texte(ctx, "Pouls haut, mire qui saute : levez le pied avant le pas de tir.", 180, 338, 8.6, "rgba(38,7,109,.85)");
        texte(ctx, tactile ? "" : "Au clavier : Espace pour pousser, bloquer et tirer ; flèches pour viser.", 180, 351, 7.8, "rgba(38,7,109,.7)");
        const pret = s.tp >= RBI.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 30, 15); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 381.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      function dessiner(dt) {
        tv += dt;
        { const av = s.phase === "course" && !s.fini ? s.v * s.acc : 0; xv = s.x + (s.pen > 0 ? 0 : av); dv = s.d + av; }
        if (!calme) { semer(); neiger(dt, s.phase === "course" ? s.v : s.phase === "tir" ? -s.st.ventF * 2 : 0); }
        // Les évènements de la course.
        for (; vuJ < s.journal.length; vuJ++) { const e = s.journal[vuJ];
          if (e.type === "geste") { vib(e.n % 5 === 0 ? "bravo" : "coup"); comboT = tv; gesteA = { t: e.nom + " +" + e.pts, n: tv, ok: true }; if (e.nom === "Cinq sur cinq" && !calme) confettis(40); }
          else if (e.type === "faute") gesteA = { t: "Combo perdu : " + e.nom, n: tv, ok: false };
          else if (e.type === "col") { joie = tv; annoncer(e.nom + " franchi", "rgba(255,251,242,.96)", N); }
          else if (e.type === "stand") { vib("ok"); annoncer("Pas de tir en " + temps(e.t) + " · pouls " + e.pouls, N, Y); }
          else if (e.type === "seance") { annoncer(e.touches + "/5" + (e.raison === "temps" ? " · temps écoulé" : "") + (e.manques ? " · " + e.manques + (e.manques > 1 ? " anneaux" : " anneau") : " · sans faute !"), e.manques ? R : G, C); if (e.raison === "temps") vib("rate"); }
          else if (e.type === "anneau") { vib("tic"); annoncer("Anneau bouclé", "rgba(255,251,242,.96)", N); }
          else if (e.type === "rouge") { vib("rate"); secousse = tv; flashRouge = tv; annoncer("Dans le rouge !", R, C); }
          else if (e.type === "arrivee") { vib("bravo"); joie = tv; if (!calme) confettis(70); }
          else if (e.type === "barriere") vib("rate"); }
        if (s.phase === "tir") { const q = s.st, n = Math.ceil(q.reste); if (n !== decompte) { if (n <= 3 && n > 0 && n < decompte) vib("tic"); decompte = n; } if (fleches.x || fleches.y) viserBiathlon(s, fleches.x * CLAVIER * dt, fleches.y * CLAVIER * dt); } else decompte = 9;
        schuss += ((s.schuss && s.phase === "course" ? 1 : 0) - schuss) * Math.min(1, 7 * dt);
        const T = cycleBi(s); uVu = s.phase === "course" ? Math.min(1.4, s.c / T) : 1.4;
        entete();
        if (s.phase === "tir") { vueTir(); instruments(); }
        else {
          const choc = !calme && tv - secousse < 0.3 ? (0.3 - (tv - secousse)) / 0.3 : 0;
          ctx.save(); ctx.beginPath(); ctx.rect(0, HAUT, W, BAS - HAUT); ctx.clip(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.4 * choc, Math.cos(tv * 75) * 2 * choc);
          decor();
          if (!calme) flocon(false);
          // Le skieur : en course, ou en position au pas de tir.
          const auStand = s.phase === "pose" || s.phase === "releve", k = s.etape === 1 ? 0 : 1;
          poseU += ((s.phase === "pose" ? 1 : 0) - poseU) * Math.min(1, 6 * dt);
          const fete = tv - joie < 1.2 || (clos && s.arrivee), a = inclin(s.x);
          // L'onde d'une poussée parfaite sur la neige, l'auréole d'une belle série.
          if (!calme && pousseQ && pousseQ.parfaite && tv - pousseT < 0.35 && s.phase === "course") { const u = (tv - pousseT) / 0.35; ctx.strokeStyle = "rgba(95,224,168," + (1 - u) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(XR, YR + 2, 14 + u * 34, 3 + u * 6, -a, 0, 6.3); ctx.stroke(); }
          if (s.serie >= 4 && s.phase === "course") { const gl = ctx.createRadialGradient(XR, YR - 22, 4, XR, YR - 22, 60); gl.addColorStop(0, "rgba(236,213,103," + Math.min(0.34, 0.1 + 0.03 * s.serie) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(XR, YR - 22, 60, 0, 6.3); ctx.fill(); }
          let bouche = null;
          if (auStand && poseU > 0.5 && s.phase === "pose") tireur(XR + (k ? 0 : 6), YR, k, 0);
          else bouche = skieur(XR, YR, a, { u: auStand ? 1.4 : uVu, cote: s.cote, schuss, chasse: s.chasse || auStand, joie: fete, mine: s.pouls > RBI.calme + 10 ? "effort" : "calme", rouge: s.rouge });
          if (!calme) {
            // La buée de l'effort, au rythme du pouls ; les filets d'air en boule ; la neige soulevée.
            const beat = Math.floor(tv * s.pouls / 120); if (bouche && beat !== vuBeat && s.pouls > 100 && buees.length < 8) { vuBeat = beat; buees.push({ x: bouche[0], y: bouche[1], t: 0, r: 2 + (s.pouls - 100) / 40 }); }
            for (let i = buees.length - 1; i >= 0; i--) { const q = buees[i]; q.t += dt; if (q.t > 0.7) { buees.splice(i, 1); continue; } q.x += (12 - s.v * 6) * dt; q.y -= 10 * dt; ctx.fillStyle = "rgba(255,255,255," + 0.55 * (1 - q.t / 0.7) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 9, 0, 6.3); ctx.fill(); }
            if (schuss > 0.4 && s.v > 6) { const f = Math.min(0.6, (s.v - 5) * 0.06); ctx.strokeStyle = "rgba(255,255,255," + f + ")"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 5; i++) { const yy = YR - 10 - i * 9 - ((tv * 50 + i * 17) % 9), xx = XR - 30 - ((tv * 260 + i * 53) % 60); ctx.moveTo(xx, yy + Math.tan(a) * (XR - xx)); ctx.lineTo(xx - 12 - s.v, yy + Math.tan(a) * (XR - xx + 12 + s.v)); } ctx.stroke(); }
            if (s.chasse && poudre.length < 30) for (let i = 0; i < 2; i++) poudre.push({ x: XR + 22, y: YR - 2, vx: 30 + Math.random() * 50, vy: -20 - Math.random() * 40, t: 0, r: 1.2 + Math.random() * 2 });
            for (let i = poudre.length - 1; i >= 0; i--) { const q = poudre[i]; q.t += dt; if (q.t > 0.5) { poudre.splice(i, 1); continue; } q.vy += 160 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.9 * (1 - q.t / 0.5)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); }
          }
          if (anneau()) enseigne(s.x + 0.4, "Anneau de pénalité", "encore " + Math.ceil(s.pen / RBI.anneau - 1e-6) + " tour" + (s.pen > RBI.anneau ? "s" : "") + " · " + Math.ceil(s.pen) + " m", R, C);
          { const d = ((dv * S * 1.3) % LF + LF) % LF; ctx.drawImage(DEVANT, -d, BAS - 36, LF, 44); if (d > LF - W) ctx.drawImage(DEVANT, LF - d, BAS - 36, LF, 44); }
          if (!calme) flocon(true);
          if (!calme && tv - flashRouge < 0.4) { ctx.fillStyle = "rgba(216,64,43," + 0.3 * (1 - (tv - flashRouge) / 0.4) + ")"; ctx.fillRect(0, HAUT, W, BAS - HAUT); }
          ctx.restore();
          instruments();
          if (s.phase === "fiche" && !clos) { profil(); fiche(); }
        }
        // Les éclats et les points qui s'envolent, les confettis (une pluie de gélules).
        for (let i = eclats.length - 1; i >= 0; i--) { const q = eclats[i]; q.t += dt; if (q.t > 0.45) { eclats.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; ctx.fillStyle = q.c; ctx.globalAlpha = 1 - q.t / 0.45; ctx.beginPath(); ctx.arc(q.x, q.y, 2.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
        for (let i = flottants.length - 1; i >= 0; i--) { const q = flottants[i], u = (tv - q.n) / 0.9; if (u > 1) { flottants.splice(i, 1); continue; } ctx.globalAlpha = 1 - u * u; ctx.lineWidth = 3; ctx.strokeStyle = NUIT; ctx.font = "800 17px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.strokeText(q.t, q.x, q.y - u * 34); texte(ctx, q.t, q.x, q.y - u * 34, 17, q.c); ctx.globalAlpha = 1; }
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
        if (!clos) { const a = annonces[annonces.length - 1]; if (a && tv - a.n < 1.9) pastille(a.t, s.phase === "tir" ? 180 : 248, s.phase === "tir" ? 158 : 116, 9.6, a.fond, a.coul, calme ? 1 : 1 + Math.max(0, 0.16 - (tv - a.n)) * 1.8); }
        if (s.phase !== "fiche" || clos) profil();
        if (s.phase === "tir") pupitreTir(); else pupitreCourse();
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.93)"; trait(ctx, 3); ctx.beginPath(); ctx.roundRect(36, 176, 288, 124, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke(); texte(ctx, s.arrivee ? "Arrivée !" : "Barrière horaire", 180, 200, 15, C); texte(ctx, s.arrivee ? temps(s.tA) : Math.round(s.x) + " m sur " + BI_LONG, 180, 236, 36, Y); texte(ctx, s.touches + "/10 bouchons · " + Math.round(s.pts) + " pts · " + noteBiathlon(s) + "/10", 180, 276, 13, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasBiathlon(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteBiathlon(s), brut = brutBiathlon(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), tc = s.seancesFaites.find(q => q.k === 0), td = s.seancesFaites.find(q => q.k === 1);
            const bilan = (s.arrivee ? "Arrivée en " + temps(s.tA) + " (barrière à " + Math.round(duree) + " s)" : "Arrêté par la barrière horaire après " + Math.round(s.x) + " m sur " + BI_LONG) + ", " + (tc ? tc.touches + "/5 au tir couché" : "tir couché non atteint") + ", " + (td ? td.touches + "/5 au tir debout" : "tir debout non atteint") + ", " + pl(s.anneaux, "anneau de pénalité", "anneaux de pénalité") + ", meilleur combo ×" + s.comboMax + " (" + pl(s.gestes, "beau geste", "beaux gestes") + "), " + Math.round(100 * s.parfaites / Math.max(1, s.poussees)) + " % de poussées parfaites, pouls maximal " + Math.round(s.poulsMax) + (s.rouges ? ", " + s.rouges + " fois dans le rouge" : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un point par mètre de piste, " + RBI.kT + " par seconde d'avance sur la barrière à l'arrivée, les bouchons scellés et les combos ; barème progressif, 10 sur 10 à partir de " + RBI.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : temps de course, bouchons scellés, meilleur combo, anneaux de pénalité.
            const chiffres = [[s.arrivee ? temps(s.tA) : Math.round(s.x) + " m", s.arrivee ? "temps de course" : "avant la barrière"], [s.touches + "/10", s.touches > 1 ? "bouchons scellés" : "bouchon scellé"], ["×" + s.comboMax, "meilleur combo"], [s.anneaux, s.anneaux > 1 ? "anneaux de pénalité" : "anneau de pénalité"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };

    api.biathlon = biathlon;
    Object.assign(api._coeur, { REGL_BIATHLON: RBI, BI: { PAS: BI_PAS, TR: BI_TR, LONG: BI_LONG, STANDS: BI_STANDS, FINS: BI_FINS, SOMMETS: BI_SOMMETS, X: BI_X, CIBLES: BI_CIBLES }, creerBiathlon, pasBiathlon, appuiBiathlon, relacheBiathlon, viserBiathlon, penteBi, altBi, cycleBi, qualiteBi, effBi, noteBiathlon, brutBiathlon });
  }
  /* ----- Fin [biathlon] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
