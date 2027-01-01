/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   La natation de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.natation(TERRAIN) rend un jeu neuf { natation(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-epreuves.js). */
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
  root.PharmacoSouvenir_natation = 1;
  root.PharmacoSouvenirCopies.natation = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [natation] : la natation ----- */
  // Le 100 mètres bain-marie. Un 100 mètres crawl vu de profil, à travers la vitre d'un bassin de 25 mètres : quatre longueurs, trois
  // virages, trois concurrents dans les couloirs voisins (demande du pharmacien, 10 décembre). Le chrono de course part au bip et s'arrête
  // quand la main touche le mur ; une barrière horaire (la durée annoncée) arrête la course et la classe telle quelle.
  // Le départ : sur le plot, on attend le bip. Toucher au bip, c'est plonger : plus la réaction est vive, plus l'entrée dans l'eau est
  // rapide. Toucher avant le bip : faux départ, deux secondes de pénalité, et l'on remonte sur le plot.
  // La nage : un bras après l'autre, gauche, droite (moitié gauche et moitié droite de l'écran, ou les flèches). Un coup de bras donné
  // quand la glisse du précédent s'achève rend tout son élan ; trop tôt, il brasse de la mousse ; deux fois le même bras, il ne prend rien.
  // Le souffle : la réserve d'air baisse sans arrêt. Garder le doigt posé sur un coup de bras, c'est tourner la tête et respirer : la
  // réserve remonte, au prix d'un peu de vitesse. Respirer tous les trois coups (un côté, puis l'autre) est le bon compromis ; réserve
  // basse, les bras ne rendent plus ; réserve vide, on boit la tasse.
  // Le virage : dans les deux derniers mètres, le toucher suivant lance la culbute. Lancée à bonne distance du mur, la poussée est franche ;
  // trop loin, les pieds effleurent le mur ; sans culbute, on se cogne et on repart à l'arrêt.
  // La coulée : après le plongeon et chaque virage, le nageur file sous l'eau, où l'eau freine moins. Reprendre la nage quand la vitesse
  // de coulée retombe à la vitesse de nage : plus tôt, on gâche l'élan ; plus tard, on traîne (et l'air s'épuise).
  // L'arrivée : dans les deux derniers mètres, le toucher suivant allonge le bras jusqu'à la plaque.
  // Le classement : un capital de points (la distance nagée, le temps gagné sur le temps de référence, les beaux gestes et leurs combos,
  // la place à l'arrivée). Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-natation.js) : ils fixent la difficulté. Unités réelles (m, s, m/s).
    // La nage : cycle : durée du bon rythme entre deux coups de bras ; fen : fenêtre du coup parfait (en part du cycle depuis le précédent) ;
    //  tot : en deçà, coup précipité (qualité en puissance « tot », jamais sous qMin) ; lache : part du cycle au-delà de laquelle la série
    //  de coups parfaits s'éteint ; meme : qualité d'un coup donné deux fois du même bras ; elan : gain de vitesse d'un coup parfait à
    //  l'arrêt, annulé à vlim ; trainee, traineeSous : freinage de l'eau (par mètre) en surface et en coulée.
    // Le souffle : o2Nage, o2Sous : part de la réserve (sur 100) perdue par seconde ; respT : durée d'appui qui fait une respiration ;
    //  respGain : réserve rendue ; respCout : part de vitesse perdue ; teteHaute : freinage tant que la tête reste tournée ; o2Dur : réserve
    //  sous laquelle les bras rendent moins (jusqu'à effMin, à vide) ; tasse : durée de la tasse ; o2Tasse : réserve après la tasse.
    // Le départ : marques : attente du bip (tirée entre ces deux bornes) ; reacMax : au-delà, le nageur plonge d'office ; faux : pénalité
    //  d'un faux départ (s) ; fauxMax : au-delà, le nageur attend le bip et plonge d'office, sans élan ; rebond : appuis ignorés à la montée
    //  sur le plot ; vol, volDist : durée et longueur du plongeon ; vPlongeon : vitesse d'entrée pour une réaction sous reacBonne,
    //  vPlongeonMin pour une réaction au-delà de reacLente.
    // La coulée : couleeMin : temps sous l'eau avant de pouvoir reprendre ; vReprise : fenêtre de vitesse de la belle reprise ; vRemonte :
    //  vitesse sous laquelle le nageur remonte tout seul ; precipite : part de vitesse gardée par une reprise au-dessus de la fenêtre.
    // Le virage : zone : distance au mur où le toucher lance la culbute ; ideal : fenêtre de la culbute parfaite ; mur : distance du choc ;
    //  culbute : durée de la culbute ; vPousse : vitesse de la poussée parfaite, réduite jusqu'à qLoin (lancée en bord de zone) ou qPres
    //  (lancée contre le mur), la poussée gardant au moins la part pousseMin ; choc, qChoc : temps perdu et poussée après un choc.
    // L'arrivée : allonge : portée du bras tendu ; touche : fenêtre de la touche parfaite ; vMin : vitesse plancher bras tendu.
    // Les points : kD par mètre nagé ; kT par seconde d'avance sur ref, à l'arrivée ; les beaux gestes rapportent leur base plus comboPlus
    //  par geste déjà enchaîné (jusqu'à comboMax) ; la chaîne s'éteint après comboDelai secondes sans beau geste, ou sur une faute (faux
    //  départ, tasse, choc contre le mur). gDepart (réaction sous reacBonne), gCoulee, gSerie (serieN coups parfaits d'affilée), gTrois
    //  (respiration au troisième coup), gCulbute, gTouche, gLongueur (une longueur sans faute dont la part « longueurPart » des coups est
    //  parfaite), gPlace (première, deuxième, troisième place). seuils : points des dix notes ; plafond : borne du score brut.
    // La fiche du départ : chrono en pause, on monte sur le plot au premier appui (pas avant ficheMin, d'office après ficheMax).
    const RNA = { bassin: 25, longueurs: TERRAIN.longueurs,
      cycle: 0.6, fen: [0.85, 1.2], tot: 2.4, qMin: 0.04, lache: 1.9, meme: 0.15, elan: 0.8, vlim: 3.4, trainee: 0.26, traineeSous: 0.085,
      o2Nage: 8, o2Sous: 7, respT: 0.24, respGain: 24, respCout: 0.07, teteHaute: 1.25, o2Dur: 35, effMin: 0.55, tasse: 1.6, o2Tasse: 45,
      marques: [1.3, 2.9], reacMax: 1.5, faux: 2, fauxMax: 2, rebond: 0.4, vol: 0.55, volDist: 3.2, vPlongeon: 3.5, vPlongeonMin: 2.5, reacBonne: 0.4, reacLente: 1,
      couleeMin: 0.35, vReprise: [1.85, 2.2], vRemonte: 1.25, precipite: 0.92,
      zone: 2.2, ideal: [0.7, 1.3], mur: 0.25, culbute: 0.7, vPousse: 3.05, qLoin: 0.3, qPres: 0.6, pousseMin: 0.3, choc: 1.5, qChoc: 0.35,
      allonge: 0.8, touche: [0.8, 1.4], vMin: 0.5,
      kD: 2, kT: 40, ref: 85, gDepart: 15, gCoulee: 12, gSerie: 6, serieN: 6, gTrois: 4, gCulbute: 15, gTouche: 15, gLongueur: 10, longueurPart: 0.8, gPlace: [60, 30, 12],
      comboDelai: 8, comboPlus: 1, comboMax: 10,
      seuils: [250, 500, 700, 900, 1100, 1300, 1500, 1700, 1900, 2100], plafond: 3000, ficheMin: 0.8, ficheMax: 12 };
    const NA_PAS = 1 / 120, NA_TOTAL = RNA.bassin * RNA.longueurs;
    // Les trois concurrents : des métronomes, toujours les mêmes temps (ils donnent des repères, et la place à l'arrivée).
    const NA_RIVAUX = TERRAIN.rivaux;
    // Où en est un concurrent au temps de course tc : longueur, distance dans la longueur, arrivé ou non.
    const rivalNa = (i, tc) => { const D = TERRAIN.rival(i, Math.max(0, tc), RNA.bassin * RNA.longueurs), k = Math.floor(D / RNA.bassin + 1e-9); return k >= RNA.longueurs ? { L: RNA.longueurs - 1, d: RNA.bassin, fini: true } : { L: k, d: D - k * RNA.bassin, fini: false }; };
    const naAlea = s => { s.graine = (s.graine * 1103515245 + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
    // graine : elle ne tire que l'attente du bip (la même pour tous serait apprise par cœur).
    const creerNatation = graine => ({ equipier: 0, passages: [], relais: false, vus: {}, t: 0, acc: 0, tp: 0, D: 0, phase: "fiche", L: 0, d: 0, v: 0, tc: 0, penal: 0, tm: 0, signal: 0, parti: false, reac: null, faux: 0, vEntree: 0,
      o2: 100, eff: 1, c: 9, bras: -1, tenu: null, tete: false, depuisResp: 0, nets: 0, resp: 0, trois: 0, coups: 0, parfaits: 0, serie: 0, serieMax: 0, memes: 0, tasses: 0, chocs: 0,
      sousT: 0, minuteur: 0, cul: null, culs: [], coulees: [], lg: { coups: 0, parfaits: 0, faute: false }, longueursNettes: 0, dernier: null, touche: null,
      pts: 0, ptsDist: 0, ptsTemps: 0, combo: 0, comboMax: 0, comboT: 0, comboPts: 0, gestes: 0, vmax: 0,
      graine: (Math.abs(Math.floor(graine || 0)) % 0x7fffffff) || 20261210, arrivee: false, tA: 0, place: 0, journal: [], fini: false });
    const distNa = s => s.L * RNA.bassin + Math.min(RNA.bassin, s.d);
    const qualiteNa = u => u >= RNA.fen[0] ? 1 : Math.max(RNA.qMin, Math.pow(Math.max(0, u) / RNA.fen[0], RNA.tot));
    const effNa = o => o >= RNA.o2Dur ? 1 : RNA.effMin + (1 - RNA.effMin) * Math.max(0, o) / RNA.o2Dur;
    const gesteNa = (s, nom, base) => { s.combo++; s.comboT = RNA.comboDelai; s.comboMax = Math.max(s.comboMax, s.combo); s.gestes++; const g = base + RNA.comboPlus * (Math.min(s.combo, RNA.comboMax) - 1); s.comboPts += g; s.journal.push({ t: s.t, type: "geste", nom, pts: g, n: s.combo }); return g; };
    const fauteNa = (s, nom) => { s.journal.push({ t: s.t, type: "faute", nom, n: s.combo }); s.combo = 0; s.comboT = 0; s.lg.faute = true; };
    const plotsNa = s => { s.phase = "marques"; s.tm = 0; s.parti = false; s.signal = RNA.marques[0] + naAlea(s) * (RNA.marques[1] - RNA.marques[0]); };
    const plongerNa = (s, r, office) => {
      const q = 1 - borne((r - RNA.reacBonne) / (RNA.reacLente - RNA.reacBonne), 0, 1);
      s.reac = r; s.vEntree = RNA.vPlongeonMin + (RNA.vPlongeon - RNA.vPlongeonMin) * q; s.phase = "vol"; s.minuteur = RNA.vol; s.d = 0;
      s.journal.push({ t: s.t, type: "plongeon", r, office: !!office });
      if (!office && r <= RNA.reacBonne) gesteNa(s, "Départ canon", RNA.gDepart);
    };
    const coupNa = (s, cote, premier) => {
      const u = s.c / RNA.cycle, meme = !premier && cote === s.bras, q = premier ? 1 : meme ? RNA.meme : qualiteNa(u), parfait = premier || (!meme && u >= RNA.fen[0] && u <= RNA.fen[1]);
      s.eff = effNa(s.o2);
      s.v += q * s.eff * RNA.elan * TERRAIN.jet(s, parfait && !premier, gesteNa) * Math.max(0, 1 - s.v / RNA.vlim);
      s.c = 0; s.bras = cote; s.coups++; s.lg.coups++; s.depuisResp++; s.nets = q >= 1 ? s.nets + 1 : 0; s.tenu = { cote, t: 0, fait: false }; s.tete = false;
      if (meme) s.memes++;
      if (parfait) { s.parfaits++; s.lg.parfaits++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); if (s.serie % RNA.serieN === 0) gesteNa(s, "Belle série", RNA.gSerie); } else s.serie = 0;
      s.dernier = { t: s.t, u, q, parfait, meme, cote };
      return { type: "coup", q, parfait, meme, u, cote };
    };
    // La longueur s'achève (virage ou arrivée) : une longueur d'école, si elle est nette.
    const finLongueurNa = s => { const g = s.lg; if (!g.faute && g.coups >= 8 && g.parfaits >= RNA.longueurPart * g.coups) { s.longueursNettes++; gesteNa(s, "Longueur d'école", RNA.gLongueur); } s.lg = { coups: 0, parfaits: 0, faute: false }; };
    // Le joueur touche l'écran : cote = 0 (bras gauche) ou 1 (bras droit). Rend ce qui s'est passé, ou null.
    const appuiNatation = (s, cote) => {
      if (s.fini) return null;
      cote = cote ? 1 : 0;
      if (s.phase === "fiche") { if (s.tp < RNA.ficheMin) return null; plotsNa(s); return { type: "plots" }; }
      if (s.phase === "marques") {
        if (s.tm < RNA.rebond || s.faux >= RNA.fauxMax) return null;
        if (s.tm < s.signal) { s.faux++; s.penal += RNA.faux; fauteNa(s, "faux départ"); plotsNa(s); return { type: "faux" }; }
        const r = s.tm - s.signal; plongerNa(s, r, false); return { type: "plongeon", r };
      }
      if (s.phase === "coulee") {
        if (s.sousT < RNA.couleeMin) return null;
        const v = s.v, belle = v >= RNA.vReprise[0] && v <= RNA.vReprise[1], tot = v > RNA.vReprise[1];
        if (tot) s.v *= RNA.precipite;
        s.coulees.push({ v, belle, tot, d: s.d }); s.journal.push({ t: s.t, type: "reprise", v, belle, tot, d: s.d });
        s.phase = "nage"; const r = coupNa(s, cote, belle); if (belle) r.pts = gesteNa(s, "Belle coulée", RNA.gCoulee);
        r.type = "reprise"; r.belle = belle; r.tot = tot; r.v = v; return r;
      }
      if (s.phase !== "nage") return null;
      const dm = RNA.bassin - s.d;
      if (dm >= RNA.zone) return coupNa(s, cote, false);
      s.tenu = null; s.tete = false;
      if (s.L < RNA.longueurs - 1 && !TERRAIN.relais(s.L)) {
        const parfaite = dm >= RNA.ideal[0] && dm <= RNA.ideal[1];
        const q = parfaite ? 1 : dm > RNA.ideal[1] ? 1 - (1 - RNA.qLoin) * (dm - RNA.ideal[1]) / (RNA.zone - RNA.ideal[1]) : 1 - (1 - RNA.qPres) * (RNA.ideal[0] - dm) / (RNA.ideal[0] - RNA.mur);
        const duree = RNA.culbute + Math.max(0, dm - RNA.ideal[1]) / Math.max(s.v, 0.8);
        s.cul = { d0: s.d, dm, q, parfaite, duree, choc: false }; s.phase = "culbute"; s.minuteur = duree;
        s.journal.push({ t: s.t, type: "culbute", dm, q, parfaite });
        const r = { type: "culbute", dm, q, parfaite }; if (parfaite) r.pts = gesteNa(s, "Culbute parfaite", RNA.gCulbute); return r;
      }
      const parfaite = dm >= RNA.touche[0] && dm <= RNA.touche[1];
      s.touche = { dm, parfaite }; s.relais = s.L < RNA.longueurs - 1; s.phase = "allonge"; s.journal.push({ t: s.t, type: "allonge", dm, parfaite });
      return { type: "allonge", dm, parfaite };
    };
    // Le joueur relâche : la tête retourne dans l'eau.
    const relacheNatation = (s, cote) => { if (s.tenu && s.tenu.cote === (cote ? 1 : 0)) { s.tenu = null; s.tete = false; } };
    const tasseNa = s => { s.tasses++; s.phase = "tasse"; s.minuteur = RNA.tasse; s.o2 = 0; s.tenu = null; s.tete = false; s.serie = 0; fauteNa(s, "tasse"); };
    // Le relais : la main touche la plaque, l'équipier plonge, réserve pleine. Bonne touche, bon plongeon ; sans touche, il part à froid.
    const relayerNa = s => {
      const ok = !!(s.relais && s.touche), nette = ok && s.touche.parfaite; s.passages.push(nette ? 2 : ok ? 1 : 0); if (!ok) fauteNa(s, "relais oublié"); s.d = RNA.bassin; finLongueurNa(s); if (!ok) s.lg.faute = false;
      s.L++; s.d = 0; s.v = 0; s.o2 = 100; s.equipier++; s.relais = false; s.touche = null; s.tenu = null; s.tete = false; s.depuisResp = 0; s.nets = 0; s.c = 9; s.bras = -1; s.serie = 0;
      s.vEntree = nette ? RNA.vPlongeon : ok ? (RNA.vPlongeon + RNA.vPlongeonMin) / 2 : RNA.vPlongeonMin; s.phase = "vol"; s.minuteur = RNA.vol * (ok ? 1 : 1.8);
      if (nette) gesteNa(s, "Relais parfait", RNA.gCulbute); s.journal.push({ t: s.t, type: "mur", L: s.L, tc: s.tc, relais: true }); TERRAIN.passer(s, gesteNa);
    };
    const arriveeNa = (s, reste) => {
      s.arrivee = true; s.fini = true; s.d = RNA.bassin; s.phase = "fin";
      s.tA = s.tc - Math.max(0, reste) / Math.max(s.v, 0.3) + s.penal;
      if (s.touche && s.touche.parfaite) gesteNa(s, "Touche parfaite", RNA.gTouche);
      finLongueurNa(s);
      s.place = 1 + NA_RIVAUX.filter(r => r.t < s.tA).length;
      if (s.place <= RNA.gPlace.length && s.coups) gesteNa(s, ["Première place", "Deuxième place", "Troisième place"][s.place - 1], RNA.gPlace[s.place - 1]);
      TERRAIN.arriver(s, gesteNa); s.ptsTemps = RNA.kT * Math.max(0, RNA.ref - s.tA);
      s.journal.push({ t: s.t, type: "arrivee", tA: s.tA, place: s.place });
    };
    const unPasNa = s => {
      const dt = NA_PAS;
      if (s.phase === "fiche") { s.tp += dt; if (s.tp >= RNA.ficheMax) plotsNa(s); return; }
      s.t += dt;
      if (s.t >= s.D) { s.fini = true; s.journal.push({ t: s.t, type: "barriere", m: distNa(s) }); return; }
      if (s.combo > 0) { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; s.comboT = 0; } }
      if (s.phase === "marques") {
        s.tm += dt;
        if (s.tm >= s.signal) { if (!s.parti) { s.parti = true; s.journal.push({ t: s.t, type: "bip" }); } s.tc += dt; if (s.faux >= RNA.fauxMax) plongerNa(s, RNA.reacLente, true); else if (s.tm - s.signal >= RNA.reacMax) plongerNa(s, RNA.reacMax, true); }
        return;
      }
      s.tc += dt;
      if (s.phase === "vol") { s.minuteur -= dt; s.d = RNA.volDist * (1 - Math.min(1, Math.max(0, s.minuteur) / RNA.vol)); if (s.minuteur <= 0) { s.phase = "coulee"; s.v = s.vEntree; s.sousT = 0; } }
      else if (s.phase === "coulee") {
        s.sousT += dt; s.v = Math.max(0, s.v - RNA.traineeSous * s.v * s.v * dt); s.d += s.v * dt; s.o2 -= RNA.o2Sous * dt;
        if (s.o2 <= 0) tasseNa(s);
        else if (s.v < RNA.vRemonte) { s.coulees.push({ v: s.v, belle: false, tot: false, tard: true, d: s.d }); s.journal.push({ t: s.t, type: "reprise", v: s.v, tard: true, d: s.d }); s.phase = "nage"; s.c = 9; s.bras = -1; s.serie = 0; }
      } else if (s.phase === "nage") {
        s.c += dt; if (s.serie && s.c > RNA.lache * RNA.cycle) s.serie = 0;
        if (s.tenu && !s.tenu.fait) {
          s.tenu.t += dt;
          if (s.tenu.t >= RNA.respT) {
            s.tenu.fait = true; s.tete = true; s.resp++; const couvert = TERRAIN.couvert(s); if (couvert) { s.journal.push({ t: s.t, type: "couvert" }); fauteNa(s, couvert); } else s.o2 = Math.min(100, s.o2 + RNA.respGain * TERRAIN.souffle(s, gesteNa)); s.v *= 1 - RNA.respCout;
            const trois = !couvert && s.depuisResp === 3 && s.nets >= 3; s.journal.push({ t: s.t, type: "souffle", n: s.depuisResp, cote: s.tenu.cote });
            if (trois) { s.trois++; gesteNa(s, "Trois temps", RNA.gTrois); }
            s.depuisResp = 0; s.nets = 0;
          }
        }
        s.v = Math.max(0, s.v - RNA.trainee * (s.tete ? RNA.teteHaute : 1) * s.v * s.v * dt);
        s.o2 -= RNA.o2Nage * TERRAIN.air(s) * dt;
        const avant = s.d; s.d += Math.max(0.1, s.v + TERRAIN.courant(s)) * dt;
        if (s.o2 <= 0) tasseNa(s);
        else if (s.L < RNA.longueurs - 1) {
          if (s.d >= RNA.bassin - RNA.mur) if (TERRAIN.relais(s.L)) { s.chocs++; relayerNa(s); } else { s.chocs++; fauteNa(s, "mur"); s.serie = 0; s.cul = { d0: s.d, dm: RNA.bassin - s.d, q: RNA.qChoc, parfaite: false, duree: RNA.choc, choc: true }; s.phase = "culbute"; s.minuteur = RNA.choc; s.tenu = null; s.tete = false; s.journal.push({ t: s.t, type: "choc" }); }
        } else if (s.d >= RNA.bassin - 0.05) arriveeNa(s, RNA.bassin - 0.05 - avant - s.v * dt);
        // Sans élan près du mur, le nageur y dérive quand même.
        if (s.phase === "nage" && s.v < 0.2 && RNA.bassin - s.d < RNA.zone) s.v = 0.2;
      } else if (s.phase === "tasse") {
        s.minuteur -= dt; s.v = Math.max(0, s.v - 2 * RNA.trainee * s.v * s.v * dt - 0.6 * dt); s.d = Math.min(RNA.bassin - RNA.mur - 0.02, s.d + s.v * dt);
        if (s.minuteur <= 0) { s.phase = "nage"; s.o2 = RNA.o2Tasse; s.c = 9; s.bras = -1; s.depuisResp = 0; }
      } else if (s.phase === "culbute") {
        s.minuteur -= dt; const k = s.cul; s.d = k.d0 + (RNA.bassin - k.d0) * biDouxNa(1 - Math.max(0, s.minuteur) / k.duree);
        if (s.minuteur <= 0) {
          s.culs.push(k); s.d = RNA.bassin; finLongueurNa(s); if (k.choc) s.lg.faute = false;
          s.L++; s.d = 0; s.v = RNA.vPousse * (RNA.pousseMin + (1 - RNA.pousseMin) * k.q); s.phase = "coulee"; s.sousT = 0; s.c = 9; s.bras = -1; s.serie = 0;
          s.journal.push({ t: s.t, type: "mur", L: s.L, tc: s.tc }); TERRAIN.passer(s, gesteNa);
        }
      } else if (s.phase === "allonge") {
        s.v = Math.max(RNA.vMin, s.v - 1.6 * RNA.traineeSous * s.v * s.v * dt); const avant = s.d; s.d += s.v * dt;
        if (s.d >= RNA.bassin - RNA.allonge) if (s.relais) relayerNa(s); else arriveeNa(s, RNA.bassin - RNA.allonge - avant - s.v * dt);
      }
      s.vmax = Math.max(s.vmax, s.v);
      s.ptsDist = RNA.kD * distNa(s); s.pts = s.coups ? s.ptsDist + s.comboPts + s.ptsTemps : 0;
    };
    const biDouxNa = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
    const pasNatation = (s, dt, duree) => { s.D = duree * TERRAIN.temps; s.acc += dt; while (s.acc >= NA_PAS && !s.fini) { s.acc -= NA_PAS; unPasNa(s); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond. Sans un seul coup de bras, rien.
    const noteNatation = s => RNA.seuils.filter(p => s.pts >= p).length;
    const brutNatation = s => Math.min(RNA.plafond, Math.max(0, Math.round(s.pts)));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const NA_H = 500;
    const natation = (el, opt) => {
      const base = opt.duree || 90, duree = Math.round(base * TERRAIN.temps), { cv, ctx, liberer } = monter(el, NA_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le 100 mètres bain-marie. Un 100 mètres crawl vu de profil dans un bassin de 25 mètres : quatre longueurs, trois virages, trois concurrents. Montez sur le plot d'un toucher, puis plongez au bip (avant le bip : faux départ, deux secondes de pénalité). Nagez un bras après l'autre : moitié gauche de l'écran ou flèche gauche pour le bras gauche, moitié droite ou flèche droite pour le bras droit (à la souris : clic gauche, clic droit), quand le curseur du rythme passe dans le vert. Gardez l'appui un instant pour respirer : la réserve d'air remonte ; vide, on boit la tasse. Dans les deux derniers mètres, le toucher suivant lance la culbute, ou la touche finale à la dernière longueur : visez la zone verte. Après le plongeon et chaque virage, reprenez la nage quand la vitesse de coulée passe dans le vert.");
      const s = creerNatation(opt.graine || Date.now()), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const logoPret = () => logo.complete && logo.naturalWidth > 0;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", VERT = "#5FE0A8", ROSE = "#FFB59E", CARREAU = "#EFE9FB", EAU = ["#A9E0F2", "#6CC3E8", "#3F8FD0", "#2A5DB0", "#1C3A86"], BONNETS = TERRAIN.rivaux.map(q => q.c), vire = () => s.L < RNA.longueurs - 1 && !TERRAIN.relais(s.L);
      const S = 36, HAUT = 96, BAS = 404, YS = 262, YL = 160, YF = 372, FL = 0.62, LB = RNA.bassin, DER = RNA.longueurs - 1;
      const COULOIRS = [0.6675, 0.7625, 0.8575, 0.9525], CORDES = [0.715, 0.81, 0.905];             // du fond vers la vitre : Sirop, Comprimé, Gélule, le joueur
      const temps = t => { const c = Math.floor(t * 100 + 1e-6), m = Math.floor(c / 6000); return m + ":" + String(Math.floor(c / 100) % 60).padStart(2, "0") + "," + String(c % 100).padStart(2, "0"); };
      const virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1re" : n + "e";
      let clos = false, minuterie = 0, tv = 0, vuJ = 0, comboT = -9, gesteA = null, coupT = -9, coupQ = null, bipT = -9, flashT = -9, flashC = "", joie = -9, XR = 124, xv = 0, prof = 0, ang = 0, vuBulle = 0, masque = 0;
      const tenus = {}, sourisC = {}, cotes = new Map();
      const confs = [], annonces = [], bulles = [], gouttes = [], flottants = [];
      const etoiles = [], ondes = [], petales = [], debris = []; let jalon = null, foule = -9;
      const confettis = n => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 110; i++) confs.push({ x: 20 + Math.random() * 320, y: HAUT + 10 - Math.random() * 40, vx: (Math.random() - 0.5) * 30, vy: 70 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const annoncer = (t, fond, coul) => { annonces.push({ t, fond, coul, n: tv }); if (annonces.length > 3) annonces.shift(); };
      const eclabousser = (x, y, n, force) => { if (calme) return; for (let i = 0; i < n && gouttes.length < 70; i++) gouttes.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 70 * force, vy: -(30 + Math.random() * 80) * force, t: 0, r: 1 + Math.random() * 1.8 }); };
      const buller = (x, y, n) => { if (calme) return; for (let i = 0; i < n && bulles.length < 60; i++) bulles.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 6, vy: 18 + Math.random() * 26, t: 0, r: 0.8 + Math.random() * 2, ph: Math.random() * 6.3 }); };
      /* Le repère : le bassin est vu de profil à travers une vitre ; la surface fuit vers le fond de la halle. */
      const sensJ = () => s.L % 2 ? -1 : 1, wxDe = (L, d) => L % 2 ? LB - d : d;
      const ex = wx => XR + (wx - xv) * S, fx = (wx, f) => 180 + (ex(wx) - 180) * f, fy = f => YL + (YS - YL) * (f - FL) / (1 - FL);
      const gy = f => YS + (YF - YS) * f;                                                          // le fond du bassin, sous le plan f
      // Les paliers du combo : la pastille change de couleur, le nageur prend un halo, puis un sillage d'étincelles, puis le liseré d'or.
      const JALONS = [5, 10, 20, 30, 40], COMBOS = [[O, C], [O, C], [R, C], [V, C], [Y, N], [Y, N]], palier = n => JALONS.filter(j => n >= j).length;
      // Un flacon de verre serti (décor) et un meeple de la tribune, qui saute aux beaux gestes.
      const flacon = (x, y, h, coul) => {
        const l = h * 0.46; ctx.fillStyle = "rgba(13,2,40,.18)"; ctx.beginPath(); ctx.ellipse(x + 2, y, l * 0.62, 2.2, 0, 0, 6.3); ctx.fill();
        trait(ctx, 1.4); ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.beginPath(); ctx.roundRect(x - l / 2, y - h * 0.74, l, h * 0.74, [l * 0.28, l * 0.28, 2.5, 2.5]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(x - l / 2 + 1.2, y - h * 0.46, l - 2.4, h * 0.46 - 1.2, [0, 0, 2, 2]); ctx.fill();
        ctx.fillStyle = C; ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.rect(x - l / 2 + 1.6, y - h * 0.4, l - 3.2, h * 0.22); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(x - l / 2 + 3, y - h * 0.34, l - 6, 1.2); ctx.fillRect(x - l / 2 + 3, y - h * 0.28, (l - 6) * 0.6, 1.2);
        trait(ctx, 1.4); ctx.fillStyle = "#C9CBD6"; ctx.beginPath(); ctx.roundRect(x - l * 0.3, y - h * 0.9, l * 0.6, h * 0.18, 1.5); ctx.fill(); ctx.stroke(); ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(x - l * 0.34, y - h, l * 0.68, h * 0.11, 1.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x - l / 2 + 2.2, y - h * 0.7, 1.6, h * 0.6);
      };
      const meeple = (x, y, h, coul, k) => {
        const saut = calme ? 0 : Math.max(0, 1 - (tv - foule) / 0.7) * Math.abs(Math.sin((tv - foule) * 10 + k)) * 5 + Math.abs(Math.sin(tv * 2 + k * 1.7)) * 0.8;
        ctx.save(); ctx.translate(x, y - saut); ctx.scale(h, h); ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 0.13; ctx.fillStyle = coul;
        ctx.beginPath(); ctx.moveTo(-0.14, -0.62); ctx.lineTo(-0.5, -0.52); ctx.lineTo(-0.52, -0.34); ctx.lineTo(-0.22, -0.36); ctx.lineTo(-0.42, 0); ctx.lineTo(-0.12, 0); ctx.lineTo(0, -0.2); ctx.lineTo(0.12, 0); ctx.lineTo(0.42, 0); ctx.lineTo(0.22, -0.36); ctx.lineTo(0.52, -0.34); ctx.lineTo(0.5, -0.52); ctx.lineTo(0.14, -0.62); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -0.78, 0.21, 0, 6.3); ctx.stroke(); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(-0.07, -0.85, 0.07, 0, 6.3); ctx.fill(); ctx.restore();
      };
      /* Les commandes : un toucher par coup de bras, à gauche ou à droite ; garder l'appui, c'est respirer. */
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * NA_H]; };
      const appuyer = c => {
        if (clos) return; tenus[c] = true; const r = appuiNatation(s, c); if (!r) return;
        const X = ex(wxDe(s.L, s.d)), sj = sensJ();
        if (r.type === "plots") vib("tic");
        else if (r.type === "faux") { vib("rate"); flashT = tv; flashC = "216,64,43"; }
        else if (r.type === "plongeon") vib("ok");
        else if (r.type === "coup" || r.type === "reprise") { coupT = tv; coupQ = r; if (r.parfait) vib("tic"); eclabousser(X + sj * 8, YS, r.parfait ? 5 : r.meme ? 9 : 3, r.meme ? 1.3 : 0.8); buller(X - sj * 12, YS + 12, 3); if (r.type === "reprise") eclabousser(X, YS, 8, 1); }
        else if (r.type === "culbute") { vib(r.parfaite ? "coup" : "tic"); buller(X, YS + 12, 8); }
        else if (r.type === "allonge") vib("tic");
      };
      const relacher = c => { tenus[c] = false; if (!clos) relacheNatation(s, c); };
      // La souris : clic gauche = bras du côté cliqué, clic droit = bras droit ; les deux boutons se suivent sur le même pointeur.
      const souris = e => { const m = e.type === "pointerup" || e.type === "pointercancel" ? 0 : e.buttons & 3, ch = m ^ masque; masque = m; for (const bit of [1, 2]) if (ch & bit) { if (m & bit) { sourisC[bit] = bit === 2 || pos(e)[0] >= W / 2 ? 1 : 0; appuyer(sourisC[bit]); } else relacher(sourisC[bit]); } };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (e.pointerType === "mouse") return souris(e); if (cotes.has(e.pointerId)) return; const c = pos(e)[0] >= W / 2 ? 1 : 0; cotes.set(e.pointerId, c); appuyer(c); };
      const glisse = e => { if (e.pointerType === "mouse" && masque !== (e.buttons & 3)) souris(e); };
      const leve = e => { if (e.pointerType === "mouse") return souris(e); if (!cotes.has(e.pointerId)) return; const c = cotes.get(e.pointerId); cotes.delete(e.pointerId); relacher(c); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TOUCHES = { ArrowLeft: 0, f: 0, F: 0, ArrowRight: 1, j: 1, J: 1 }, LIBRES = { " ": 1, Spacebar: 1, Enter: 1 };
      // Espace et Entrée ne servent que là où le côté ne compte pas (plot, bip, reprise de coulée, mur) : la nage demande les deux mains.
      const indifferent = () => s.phase !== "nage" || LB - s.d < RNA.zone;
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TOUCHES) { e.preventDefault(); if (!e.repeat) appuyer(TOUCHES[e.key]); }
        else if (e.key in LIBRES) { e.preventDefault(); if (!e.repeat && indifferent()) appuyer(s.bras === 0 ? 1 : 0); }
      };
      const relacheT = e => { if (e.key in TOUCHES) relacher(TOUCHES[e.key]); else if (e.key in LIBRES) { relacher(0); relacher(1); } };
      const perdu = () => { cotes.clear(); masque = 0; relacher(0); relacher(1); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const teintes = {}, teinte = (cle, ...a) => teintes[cle] || (teintes[cle] = degrade(ctx, ...a));
      const doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
      // Un membre en volume : liseré marine, couleur, reflet.
      const membre = (g, pts, large, coul, bord) => {
        g.lineCap = "round"; g.lineJoin = "round";
        for (const [w, c, d] of [[large + 3, bord || N, 0], [large, coul, 0], [large * 0.3, "rgba(255,255,255,.3)", -large * 0.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + d); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1] + d); g.stroke(); }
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
      /* La halle, peinte une fois (720 de large, elle se répète) : mur carrelé, baies sur la nuit de neige, guirlande, banderoles. */
      const LF = 720, HH = YL - HAUT;
      const HALLE = (() => {
        const c = document.createElement("canvas"); c.width = LF * 2; c.height = HH * 2; const g = c.getContext("2d"); g.scale(2, 2); const h = suite(11);
        g.fillStyle = degrade(g, 0, 0, 0, HH, 0, "#CFC3EE", 1, "#EDE7FA"); g.fillRect(0, 0, LF, HH);
        g.strokeStyle = "rgba(122,99,201,.18)"; g.lineWidth = 0.6; g.beginPath(); for (let x = 0; x <= LF; x += 12) { g.moveTo(x, 0); g.lineTo(x, HH); } for (let y = 4; y < HH; y += 12) { g.moveTo(0, y); g.lineTo(LF, y); } g.stroke();
        for (let i = 0; i < 4; i++) {
          const x = 24 + i * 180, l = 112;
          g.save(); g.beginPath(); g.roundRect(x, 8, l, 40, [18, 18, 3, 3]); g.clip();
          g.fillStyle = degrade(g, 0, 8, 0, 48, 0, "#150A45", 1, "#3B2A8C"); g.fillRect(x, 8, l, 40);
          g.fillStyle = "rgba(255,251,242,.9)"; for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(x + h() * l, 10 + h() * 26, 0.5 + h() * 0.8, 0, 6.3); g.fill(); }
          g.fillStyle = "#8C7AD6"; g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 38); g.quadraticCurveTo(x + l * 0.3, 26 + h() * 6, x + l * 0.55, 38); g.quadraticCurveTo(x + l * 0.8, 30, x + l, 40); g.lineTo(x + l, 48); g.fill();
          g.fillStyle = "#F7F4FC"; g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 43); g.quadraticCurveTo(x + l * 0.5, 36, x + l, 44); g.lineTo(x + l, 48); g.fill();
          for (let k = 0; k < 3; k++) { const sx = x + 14 + k * 36 + h() * 10; g.fillStyle = "#1F5C49"; g.beginPath(); g.moveTo(sx, 46); g.lineTo(sx + 6, 28); g.lineTo(sx + 12, 46); g.fill(); g.fillStyle = "#F7F4FC"; g.beginPath(); g.moveTo(sx + 3.5, 35); g.lineTo(sx + 6, 28); g.lineTo(sx + 8.5, 35); g.fill(); }
          g.restore();
          g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.roundRect(x, 8, l, 40, [18, 18, 3, 3]); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + l / 2, 8); g.lineTo(x + l / 2, 48); g.stroke();
        }
        // La guirlande et ses lampions.
        g.strokeStyle = "#1F5C49"; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= LF; x += 60) { g.moveTo(x, 2); g.quadraticCurveTo(x + 30, 13, x + 60, 2); } g.stroke();
        for (let x = 6, k = 0; x < LF; x += 12, k++) { const u = (x % 60) / 60, y = 2 + 22 * u * (1 - u); g.fillStyle = [Y, R, C, O, P][k % 5]; g.beginPath(); g.arc(x, y + 2, 2, 0, 6.3); g.fill(); }
        // Les banderoles entre les baies.
        [[148, "LOT 2026", V, C], [328, "BIEN DOSÉ", O, C], [508, "LIBÉRÉ !", G, C], [688, "AU MG PRÈS", Y, N]].forEach(([x, t, fond, coul]) => { g.fillStyle = fond; g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - 26, 20, 52, 16, 4); g.fill(); g.stroke(); g.font = "800 7px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.fillStyle = coul; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, 28.5); });
        // La plage du fond et son banc.
        g.fillStyle = "#F7F2FF"; g.fillRect(0, HH - 12, LF, 12); g.fillStyle = "rgba(38,7,109,.16)"; g.fillRect(0, HH - 12, LF, 1.5); g.fillStyle = "rgba(38,7,109,.3)"; g.fillRect(0, HH - 2.5, LF, 2.5);
        return c;
      })();
      /* Le nageur du joueur, de profil, tête à l'origine, nageant vers la droite (le dessin est retourné au retour). */
      const EQUIPE = [Y, P, O], MAILLOT = V, KN = 1.2;
      const tete = (x, y, haute, joieT) => {
        // La tête : bonnet jaune à liseré marine, lunettes, bouche qui prend l'air quand elle se tourne.
        ctx.save(); ctx.translate(x, y); if (haute) ctx.rotate(-0.5);
        trait(ctx, 1.6); ctx.fillStyle = PEAU; ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = EQUIPE[(s.equipier + (attend ? 1 : 0)) % 3]; ctx.beginPath(); ctx.arc(0, 0, 6.6, haute ? 2.2 : 1.7, haute ? 5.6 : 5.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        rond(ctx, haute ? -3.4 : -2.9, haute ? -1.2 : -2.2, 3, N);
        ctx.fillStyle = N; ctx.beginPath(); ctx.ellipse(haute ? 3.6 : 3.2, haute ? -0.6 : 2.4, 2.4, 1.7, haute ? 0.2 : 0.7, 0, 6.3); ctx.fill(); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(haute ? 4 : 3.5, haute ? -0.8 : 2.6, 0.9, 0, 6.3); ctx.fill();
        if (haute || joieT) { ctx.fillStyle = "#7A2E3A"; ctx.beginPath(); ctx.ellipse(5, 3.2, 1.4, joieT ? 1 : 1.7, 0.3, 0, 6.3); ctx.fill(); }
        ctx.restore();
      };
      // Le bras d'un coup de bras : angle 0, main loin devant ; il tire sous l'eau jusqu'à la hanche (-π), puis revient par-dessus (-2π).
      const bras = (th, long) => {
        const ax = -15, ay = 3, l = long || 11.6, hx = ax + (l * 1.82) * Math.cos(th), hy = ay - 15 * Math.sin(th) * (l / 11.6), sous = Math.sin(th) < 0;
        const c = pli(ax, ay, hx, hy, l, l, sous ? -0.4 : -0.2, sous ? 1 : -1);
        membre(ctx, [[ax, ay], c, [hx, hy]], 4.8, PEAU);
        return [hx, hy];
      };
      const jambes = (hx, hy, amp, raides) => {
        for (let i = 0; i < 2; i++) {
          const ph = (calme ? 0.8 : tv * 15) + i * 3.14, a = raides ? amp * Math.sin((calme ? 0 : tv * 9)) : amp * Math.sin(ph), k = raides ? a * 0.5 : amp * 0.5 * Math.sin(ph - 0.7);
          membre(ctx, [[hx, hy], [hx - 17, hy + 0.5 + k]], 6.4, MAILLOT); membre(ctx, [[hx - 17, hy + 0.5 + k], [hx - 32, hy + a], [hx - 37, hy + a + (raides ? 0 : 1)]], 4.8, PEAU);
          if (raides) break;
        }
      };
      const torse = (ax, ay, hx, hy) => { membre(ctx, [[ax, ay], [hx, hy]], 11, MAILLOT); ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo((ax + hx) / 2 - 3, (ay + hy) / 2 - 4.5); ctx.lineTo((ax + hx) / 2 + 3, (ay + hy) / 2 + 4.5); ctx.stroke(); };
      // Les poses. Toutes rendent la position de la bouche (pour les bulles), dans le repère local.
      const poseNage = () => {
        const pr = doux((tv - coupT) / (0.62 * RNA.cycle)), b = s.bras, actif = b >= 0 && s.phase !== "fin";
        const th = [actif ? (b === 0 ? -3.1416 * pr : -3.1416 - 3.1416 * pr) : 0, actif ? (b === 1 ? -3.1416 * pr : -3.1416 - 3.1416 * pr) : 0];
        const pres = sensJ() > 0 ? 1 : 0, loin = 1 - pres, amp = calme ? 3 : 2 + 3.5 * Math.min(1, s.v / 1.6);
        bras(th[loin]); jambes(-42, 5, amp, false); torse(-15, 3, -42, 5); tete(-6, s.tete ? -2.5 : 1.5, s.tete, false); bras(th[pres]);
        return [-1, 4];
      };
      const poseCoulee = allonge => {
        jambes(-42, 2.5, calme ? 0 : 3.5, true); torse(-15, 2.5, -42, 2.5);
        if (allonge) { membre(ctx, [[-15, 3], [-30, 5], [-40, 4]], 4.8, PEAU); tete(-6, 1.5, false, false); membre(ctx, [[-15, 2.5], [6, 1.5], [24, 1]], 4.8, PEAU); }
        else { membre(ctx, [[-15, 2.5], [0, 1], [13, 1.5]], 4.8, PEAU); tete(-5, 2.8, false, false); membre(ctx, [[-15, 2.5], [0, 3.2], [14, 2.4]], 4.8, PEAU); }
        return [0, 5];
      };
      const poseBoule = () => { membre(ctx, [[-16, 8], [-6, 13], [-17, 15]], 5.6, PEAU); membre(ctx, [[-3, 1], [-17, 7]], 11, MAILLOT); membre(ctx, [[-17, 7], [-6, 12]], 6.4, MAILLOT); membre(ctx, [[-4, 2], [-2, 10], [-9, 13]], 4.8, PEAU); tete(3, 5, false, false); return [6, 8]; };
      const poseTasse = fete => {
        const a = calme ? 0.5 : Math.sin(tv * 11);
        membre(ctx, [[-8, 22], [-12, 38], [-9 + a * 2, 52]], 6, MAILLOT); membre(ctx, [[-10, 22], [-6, 38], [-10 - a * 2, 52]], 6, MAILLOT);
        if (fete) membre(ctx, [[-10, 4], [-20, -8], [-16, -24 + a]], 4.8, PEAU); else membre(ctx, [[-10, 4], [-22, 0 + a * 2], [-28, -6 - a * 3]], 4.8, PEAU);
        membre(ctx, [[-9, 2], [-9, 22]], 11, MAILLOT); tete(-7, -9, true, fete);
        if (fete) { membre(ctx, [[-8, 4], [4, 4], [fete === 2 ? 26 : 12, fete === 2 ? 1 : -4]], 4.8, PEAU); } else membre(ctx, [[-8, 4], [3, 0 - a * 2], [9, -6 + a * 3]], 4.8, PEAU);
        return [-2, -5];
      };
      const posePlot = pret => {
        // Accroupi sur le plot, les mains au bord (origine : les pieds).
        membre(ctx, [[-2, -1], [7, -10], [-3, -17]], 6.4, MAILLOT); membre(ctx, [[7, -10], [1, -1]], 5, PEAU);
        membre(ctx, [[-3, -17], [12, pret ? -20 : -24]], 11, MAILLOT); membre(ctx, [[11, -20], [14, -10], [13, -1]], 4.8, PEAU); tete(18, pret ? -19 : -24, false, false);
      };
      // Au bout d'une longueur de relais, l'équipier suivant attend sur le plot.
      let attend = false;
      const equipier = () => { if (!TERRAIN.relais(s.L) || LB - s.d > 11 || s.phase === "vol" || clos) return; attend = true; ctx.save(); ctx.translate(ex(-0.55), YS - 27); ctx.scale(KN, KN); posePlot(LB - s.d < 4); ctx.restore(); attend = false; };
      function nageur() {
        equipier();
        const sj = sensJ(), wx = wxDe(s.L, dA), X = ex(wx);
        ctx.save();
        if (s.phase === "fiche" || s.phase === "marques") { ctx.translate(ex(-0.55), YS - 27); ctx.scale(KN, KN); posePlot(s.phase === "marques"); ctx.restore(); return; }
        if (s.phase === "vol") {
          const u = 1 - Math.min(1, Math.max(0, s.minuteur) / RNA.vol), h = 27 * (1 - u) + 42 * u * (1 - u) - 14 * u * u, pente = -27 + 42 * (1 - 2 * u) - 28 * u;
          ctx.translate(X, YS - h); ctx.rotate(Math.atan2(-pente, RNA.volDist * S)); ctx.scale(KN, KN); poseCoulee(false); ctx.restore(); return;
        }
        ctx.translate(X, YS + prof); ctx.scale(sj * KN, KN);
        let b = [0, 4];
        if (s.phase === "culbute") {
          const k = s.cul, u = 1 - Math.max(0, s.minuteur) / k.duree;
          if (k.choc) { ctx.rotate(0.25 * Math.sin(u * 9) * (1 - u)); b = poseTasse(0); }
          else { const r = doux((u - 0.25) / 0.7); ctx.translate(-8, 8); ctx.rotate(r * 6.2832); ctx.translate(8, -8); b = r > 0.02 && r < 0.98 ? poseBoule() : poseCoulee(false); }
        }
        else if (s.phase === "tasse") b = poseTasse(0);
        else if (s.phase === "coulee") { ctx.rotate(ang); b = poseCoulee(false); }
        else if (s.phase === "allonge") b = poseCoulee(true);
        else if (s.phase === "fin" || clos) b = poseTasse(s.arrivee ? (s.touche ? 2 : 1) : 0);
        else { ctx.translate(0, -3.5); b = poseNage(); }
        ctx.restore();
        bouche = [X + sj * b[0] * KN, YS + prof + b[1] * KN];
      }
      let bouche = [0, 0], dA = 0;
      /* Un concurrent, au loin : bonnet, bras qui tourne, sillage. */
      const rival = i => {
        const f = COULOIRS[2 - i], q = rivalNa(i, s.parti ? s.tc : -1), sj = q.L % 2 ? -1 : 1, parti = s.parti && s.tc > 0.25 + i * 0.07, wx = parti ? wxDe(q.L, Math.max(q.d, 1.2)) : -0.5, X = fx(wx, f), Yr = fy(f), k = f * 0.82;
        ctx.save(); ctx.translate(X, Yr); ctx.scale(k * sj, k);
        if (!parti) { ctx.translate(0, -15); membre(ctx, [[-4, 0], [2, -9], [9, -11]], 7, V); ctx.fillStyle = BONNETS[i]; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(13, -11, 5.5, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); return; }
        if (q.fini) { membre(ctx, [[-2, 2], [-8, -8], [-5, -17]], 4.4, PEAU); ctx.fillStyle = PEAU; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(0, -3, 6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = BONNETS[i]; ctx.beginPath(); ctx.arc(0, -3, 6, 2.6, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); return; }
        ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(-58, 0); ctx.lineTo(-8, 3); ctx.fill();
        const a = (calme ? 1 : tv * 6.5) + i * 2;
        membre(ctx, [[-10, 0], [-10 + 11 * Math.cos(a), -9 * Math.abs(Math.sin(a))]], 4.4, PEAU); membre(ctx, [[-24, 1], [-8, 1]], 8, V);
        ctx.fillStyle = BONNETS[i]; trait(ctx, 1.6); ctx.beginPath(); ctx.arc(0, 0, 6, 3.3, 6.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (!calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(-34 - j * 5 + 3 * Math.sin(tv * 17 + j * 2), -2 - 3 * Math.abs(Math.sin(tv * 13 + j)), 1.8, 0, 6.3); ctx.fill(); } }
        ctx.restore();
      };
      /* La scène. */
      const mur = (wx, cote) => {
        // Un mur du bassin (cote = -1 : celui du départ, 1 : celui d'en face) : la plage en perspective, les plots, la tranche derrière la vitre.
        const X1 = ex(wx), loin = wx + cote * 14;
        if (cote < 0 ? X1 < -30 : X1 > W + 30) return;
        ctx.fillStyle = "#F7F2FF"; ctx.beginPath(); ctx.moveTo(fx(wx, 1), YS - 9); ctx.lineTo(fx(wx, FL), YL - 5); ctx.lineTo(fx(loin, FL), YL - 5); ctx.lineTo(fx(loin, 1), YS - 9); ctx.fill();
        ctx.strokeStyle = "rgba(122,99,201,.28)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 1; k < 14; k++) { ctx.moveTo(fx(wx + cote * k, 1), YS - 9); ctx.lineTo(fx(wx + cote * k, FL), YL - 5); } for (const f of [0.715, 0.81, 0.905]) { ctx.moveTo(fx(wx, f), fy(f) - 4 - 5 * f); ctx.lineTo(fx(loin, f), fy(f) - 4 - 5 * f); } ctx.stroke();
        // La face du mur côté eau, et son liseré.
        ctx.fillStyle = "#D9CFF3"; ctx.beginPath(); ctx.moveTo(fx(wx, 1), YS - 9); ctx.lineTo(fx(wx, FL), YL - 5); ctx.lineTo(fx(wx, FL), YL); ctx.lineTo(fx(wx, 1), YS); ctx.fill();
        trait(ctx, 2); ctx.beginPath(); ctx.moveTo(fx(wx, 1), YS - 9); ctx.lineTo(fx(wx, FL), YL - 5); ctx.stroke();
        // Les plaques de touche et les plots numérotés.
        COULOIRS.forEach((f, i) => {
          const Xp = fx(wx, f), Yp = fy(f);
          ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Xp - 8 * f * 0.36, Yp + 5 * f - 2); ctx.lineTo(Xp + 8 * f * 0.36, Yp - 5 * f - 2); ctx.lineTo(Xp + 8 * f * 0.36, Yp - 5 * f - 9 * f); ctx.lineTo(Xp - 8 * f * 0.36, Yp + 5 * f - 9 * f); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (cote < 0 && i < 3) { const Xb = fx(wx - 0.55, f), k = f; trait(ctx, 1.6); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(Xb - 9 * k, Yp - 20 * k, 18 * k, 13 * k, 2.5); ctx.fill(); ctx.stroke(); ctx.fillStyle = BONNETS[2 - i]; ctx.beginPath(); ctx.roundRect(Xb - 11 * k, Yp - 23 * k, 22 * k, 5 * k, 2); ctx.fill(); ctx.stroke(); texte(ctx, String(i + 1), Xb, Yp - 13 * k, 8 * k, C); }
        });
      };
      const tranche = (wx, cote) => {
        // La tranche du mur derrière la vitre : carrelage, plaque de touche, et au départ le plot du joueur.
        const X1 = ex(wx); if (cote < 0 ? X1 < -4 : X1 > W + 4) return;
        const x0 = cote < 0 ? -4 : X1, l = cote < 0 ? X1 + 4 : W + 4 - X1;
        ctx.fillStyle = CARREAU; ctx.fillRect(x0, YS - 9, l, BAS - YS + 9);
        ctx.strokeStyle = "rgba(122,99,201,.3)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 1; k < 12; k++) { const x = X1 + cote * k * 12; ctx.moveTo(x, YS - 9); ctx.lineTo(x, BAS); } for (let y = YS + 3; y < BAS; y += 12) { ctx.moveTo(x0, y); ctx.lineTo(x0 + l, y); } ctx.stroke();
        trait(ctx, 2.4); ctx.beginPath(); ctx.moveTo(cote < 0 ? -4 : W + 4, YS - 9); ctx.lineTo(X1, YS - 9); ctx.lineTo(X1, YF); ctx.stroke();
        ctx.fillStyle = Y; trait(ctx, 1.4); ctx.beginPath(); ctx.roundRect(X1 - (cote < 0 ? 0 : 3.5), YS - 7, 3.5, 34, 1.5); ctx.fill(); ctx.stroke();
        if (cote < 0) { const xb = ex(-0.55); trait(ctx, 2); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(xb - 12, YS - 24, 24, 15, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(xb - 15, YS - 24); ctx.lineTo(xb + 15, YS - 27); ctx.lineTo(xb + 15, YS - 23); ctx.lineTo(xb - 15, YS - 20); ctx.closePath(); ctx.fill(); ctx.stroke(); rond(ctx, xb - 5, YS - 16.5, 5.2, Y); texte(ctx, "4", xb + 6, YS - 15.5, 8, Y);
          // Le feu du départ : rouge en attendant, vert au bip.
          const vert = s.parti; trait(ctx, 1.6); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(xb - 30, YS - 46, 9, 37, 3); ctx.fill(); ctx.fillStyle = vert ? "#3A2A6E" : R; ctx.beginPath(); ctx.arc(xb - 25.5, YS - 39, 3, 0, 6.3); ctx.fill(); ctx.fillStyle = vert ? VERT : "#3A2A6E"; ctx.beginPath(); ctx.arc(xb - 25.5, YS - 29, 3, 0, 6.3); ctx.fill(); }
      };
      const fanions = wx => {
        // La ligne de fanions à cinq mètres du mur, tendue en travers des couloirs.
        const x0 = fx(wx, FL), y0 = YL - 30 * FL, x1 = fx(wx, 1), y1 = YS - 46;
        if (Math.min(x0, x1) > W + 10 || Math.max(x0, x1) < -10) return;
        trait(ctx, 1.6); ctx.beginPath(); ctx.moveTo(x0, YL - 4); ctx.lineTo(x0, y0); ctx.stroke();
        ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9, f = FL + (1 - FL) * u, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, bal = calme ? 0 : Math.sin(tv * 2.4 + k) * 1.2 * f; ctx.fillStyle = [R, Y, C, O, G][k % 5]; ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 4 * f, y); ctx.lineTo(x + 4 * f, y); ctx.lineTo(x + bal, y + 9 * f); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      };
      const onde = x => calme ? 0 : 1.5 * Math.sin(x * 0.07 + tv * 2.3) + 0.9 * Math.sin(x * 0.19 - tv * 3.1);
      function scene(dt) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, HAUT, W, BAS - HAUT); ctx.clip();
        // La halle, au loin.
        { const d = ((xv * S * FL * 0.8) % LF + LF) % LF; ctx.drawImage(HALLE, -d, HAUT, LF, HH); if (d > LF - W) ctx.drawImage(HALLE, LF - d, HAUT, LF, HH); }
        // Sur la plage du fond : les flacons géants de l'unité et la tribune des meeples.
        for (let wx = -3.5; wx < LB + 5; wx += 5) { const x = fx(wx, FL - 0.02); if (x > -20 && x < W + 20) flacon(x, YL - 4, 30, [V, O, G, P, Y, B][Math.abs(Math.round(wx / 5)) % 6]); }
        for (let k = 0; k < 30; k++) { const wx = -2 + k * 1 + (k % 5 === 0 ? 0.4 : 0), x = fx(wx, FL - 0.02); if (k % 5 === 4 || x < -10 || x > W + 10) continue; meeple(x, YL - 4 - (k % 2) * 3, 13 + (k % 3), [O, G, P, Y, R, V, C][k % 7], k); }
        // La surface : l'eau qui fuit vers le fond, les lignes de fond devinées, les lignes d'eau.
        ctx.fillStyle = teinte("surf", 0, YL, 0, YS, 0, EAU[0], 1, EAU[1]); ctx.fillRect(0, YL, W, YS - YL);
        { const d = disque(), cx = fx(LB / 2, 0.81), cy = fy(0.81); if (d && cx > -110 && cx < W + 110) { ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(cx, cy); ctx.scale(1, 0.4); ctx.drawImage(d, -86, -86, 172, 172); ctx.restore(); } }
        ctx.fillStyle = "rgba(255,255,255,.1)"; { const dd = ((xv * S * FL * 0.8) % LF + LF) % LF; for (let i = 0; i < 8; i++) { const x = 80 + i * 180 - dd; if (x < -60 || x > W + 60) continue; ctx.beginPath(); ctx.moveTo(x - 30, YL); ctx.lineTo(x + 30, YL); ctx.lineTo(x + 50 + (x - 180) * 0.2, YS); ctx.lineTo(x - 50 + (x - 180) * 0.2, YS); ctx.fill(); } }
        ctx.fillStyle = teinte("lustre", 0, YL, 0, YL + 30, 0, "rgba(255,255,255,.4)", 1, "rgba(255,255,255,0)"); ctx.fillRect(0, YL, W, 30);
        ctx.fillStyle = teinte("bord", 0, YS - 16, 0, YS, 0, "rgba(28,58,134,0)", 1, "rgba(28,58,134,.22)"); ctx.fillRect(0, YS - 16, W, 16);
        COULOIRS.forEach(f => { const a = fx(2, f), b = fx(LB - 2, f), y = fy(f); ctx.fillStyle = "rgba(28,58,134,.28)"; ctx.fillRect(a, y - 1.6 * f, b - a, 3.2 * f); ctx.fillRect(a - 1.5 * f, y - 7 * f, 3 * f, 14 * f); ctx.fillRect(b - 1.5 * f, y - 7 * f, 3 * f, 14 * f); });
        if (!calme) { ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 16; i++) { const f = FL + 0.02 + ((i * 0.618) % 1) * (1 - FL - 0.04), wx = ((i * 7.3 + Math.sin(tv * 0.6 + i) * 0.6) % 40) - 6, x = fx(wx, f), y = fy(f); ctx.moveTo(x - 7 * f, y); ctx.quadraticCurveTo(x, y - 2.4 * f, x + 7 * f, y); } ctx.stroke(); }
        mur(0, -1); mur(LB, 1);
        for (const f of CORDES) {
          const y = fy(f), a = Math.max(0, Math.ceil((xv + (-20 - XR) / S / f) * 2) / 2), b = Math.min(LB, xv + (W + 20 - XR) / S / f + 10);
          ctx.strokeStyle = "rgba(28,58,134,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx(0, f), y + 2.2 * f); ctx.lineTo(fx(LB, f), y + 2.2 * f); ctx.stroke();
          // Les flotteurs : des gélules à deux couleurs, qui dansent un peu.
          for (let wx = a; wx <= b; wx += 0.5) { const x = fx(wx, f); if (x < -6 || x > W + 6) continue; const r = 2.3 * f, l = 4.3 * f, yy = y + (calme ? 0 : Math.sin(tv * 2 + wx * 1.7) * 0.5 * f); ctx.fillStyle = "rgba(13,2,40,.16)"; ctx.beginPath(); ctx.ellipse(x, y + r + 0.8, l, r * 0.45, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = wx < 5 || wx > LB - 5 ? R : Math.abs(wx - LB / 2) < 0.3 ? Y : (wx * 2) % 2 ? O : "#3B62C9"; ctx.beginPath(); ctx.roundRect(x - l, yy - r, l, r * 2, [r, 0, 0, r]); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, yy - r, l, r * 2, [0, r, r, 0]); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(x - l * 0.6, yy - r * 0.6, l * 1.2, r * 0.36); }
        }
        for (let i = 2; i >= 0; i--) rival(i);
        if (!clos) for (let i = 2; i >= 0; i--) { const f = COULOIRS[2 - i], q = rivalNa(i, s.parti ? s.tc : -1), X = s.parti ? fx(wxDe(q.L, Math.max(q.d, 1.2)), f) : fx(-0.18, f); if (X > -20 && X < W + 20) TERRAIN.nom(ctx, i, X, fy(f) - (s.parti ? 0 : 24 * f), f * 0.82, q, s.parti); }
        fanions(5); fanions(LB - 5);
        // Derrière la vitre : l'eau en épaisseur, les rais de lumière, le fond carrelé et sa ligne noire.
        ctx.fillStyle = teinte("fond", 0, YS, 0, YF, 0, EAU[2], 0.55, EAU[3], 1, EAU[4]); ctx.fillRect(0, YS, W, YF - YS);
        { // Le volume du bassin en perspective : la paroi d'en face, les deux murs, le fond carrelé qui vient vers la vitre.
          const xa = fx(0, FL), xb = fx(LB, FL), yb = gy(FL), x0 = ex(0), x1 = ex(LB), d = disque();
          ctx.fillStyle = teinte("paroi", 0, YS, 0, yb, 0, "#58A6DC", 1, "#2F68B8"); ctx.fillRect(xa, YS, xb - xa, yb - YS);
          ctx.strokeStyle = "rgba(255,255,255,.13)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let wx = 0; wx <= LB; wx++) { const x = fx(wx, FL); if (x < -2 || x > W + 2) continue; ctx.moveTo(x, YS); ctx.lineTo(x, yb); } for (let y = YS + 11; y < yb; y += 11) { ctx.moveTo(Math.max(0, xa), y); ctx.lineTo(Math.min(W, xb), y); } ctx.stroke();
          // La frise de gélules en mosaïque et le logo de l'unité, sur la paroi d'en face.
          for (let wx = 0.5; wx < LB; wx++) { const x = fx(wx, FL); if (x < -12 || x > W + 12 || Math.abs(wx - LB / 2) < 1) continue; const l = 5.5, k = Math.floor(wx); ctx.globalAlpha = 0.62; ctx.fillStyle = [Y, O, P, V, G][k % 5]; ctx.beginPath(); ctx.roundRect(x - l, yb - 11, l, 5, [2.5, 0, 0, 2.5]); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, yb - 11, l, 5, [0, 2.5, 2.5, 0]); ctx.fill(); ctx.globalAlpha = 1; }
          if (d) { const x = fx(LB / 2, FL); if (x > -30 && x < W + 30) { ctx.globalAlpha = 0.72; ctx.drawImage(d, x - 21, YS + 9, 42, 42); ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, YS + 30, 22.5, 0, 6.3); ctx.stroke(); } }
          ctx.fillStyle = "rgba(47,104,184,.3)"; ctx.fillRect(xa, YS, xb - xa, yb - YS);
          for (const [wx, X, xf] of [[0, x0, xa], [LB, x1, xb]]) { if (Math.min(X, xf) > W || Math.max(X, xf) < 0) continue;
            ctx.fillStyle = teinte("mur" + wx, xf, 0, X, 0, 0, "#2B5FAE", 1, "#4C93D2"); ctx.beginPath(); ctx.moveTo(xf, YS); ctx.lineTo(X, YS); ctx.lineTo(X, YF); ctx.lineTo(xf, yb); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (const f of [0.715, 0.81, 0.905]) { ctx.moveTo(fx(wx, f), YS); ctx.lineTo(fx(wx, f), gy(f)); } ctx.stroke();
            ctx.strokeStyle = "#17224F"; ctx.lineCap = "butt"; for (const f of COULOIRS) { const cx = fx(wx, f), cy = YS + (gy(f) - YS) * 0.5; ctx.lineWidth = 2.2 * f; ctx.beginPath(); ctx.moveTo(cx, cy - 9 * f); ctx.lineTo(cx, cy + 9 * f); ctx.stroke(); } }
          // Le fond : carrelage fuyant, logo géant au centre, lignes noires des quatre couloirs et leurs T.
          ctx.save(); ctx.beginPath(); ctx.moveTo(xa, yb); ctx.lineTo(xb, yb); ctx.lineTo(x1, YF); ctx.lineTo(x0, YF); ctx.closePath(); ctx.clip();
          ctx.fillStyle = teinte("sol", 0, yb, 0, YF, 0, "#3A7EC6", 1, "#7CC4EC"); ctx.fillRect(0, yb, W, YF - yb);
          ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let wx = 0; wx <= LB; wx++) { ctx.moveTo(fx(wx, FL), yb); ctx.lineTo(ex(wx), YF); } for (const f of [0.715, 0.81, 0.905]) { ctx.moveTo(0, gy(f)); ctx.lineTo(W, gy(f)); } ctx.stroke();
          if (d) { const x = fx(LB / 2, 0.81); if (x > -110 && x < W + 110) { ctx.save(); ctx.globalAlpha = 0.6; ctx.translate(x, gy(0.81)); ctx.scale(1, 0.2); ctx.drawImage(d, -92, -92, 184, 184); ctx.restore(); } }
          ctx.fillStyle = "#17224F"; for (const f of COULOIRS) { const e = 0.011; ctx.beginPath(); ctx.moveTo(fx(2, f - e), gy(f - e)); ctx.lineTo(fx(LB - 2, f - e), gy(f - e)); ctx.lineTo(fx(LB - 2, f + e), gy(f + e)); ctx.lineTo(fx(2, f + e), gy(f + e)); ctx.fill(); for (const wx of [2, LB - 2]) { ctx.beginPath(); ctx.moveTo(fx(wx - 0.14, f - 0.034), gy(f - 0.034)); ctx.lineTo(fx(wx + 0.14, f - 0.034), gy(f - 0.034)); ctx.lineTo(fx(wx + 0.14, f + 0.034), gy(f + 0.034)); ctx.lineTo(fx(wx - 0.14, f + 0.034), gy(f + 0.034)); ctx.fill(); } }
          // Les reflets de lumière qui dansent sur le fond, puis les ombres portées des nageurs.
          ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,255,255,.11)"; for (let i = 0; i < 18; i++) { const f = FL + 0.03 + ((i * 0.618) % 1) * (1 - FL - 0.05), wx = (i * 1.47 + (calme ? 0 : Math.sin(tv * 0.9 + i * 1.3) * 0.5)) % LB, x = fx(wx, f); if (x < -30 || x > W + 30) continue; ctx.beginPath(); ctx.ellipse(x, gy(f), (18 + (i % 4) * 6) * f * (calme ? 1 : 1 + 0.25 * Math.sin(tv * 1.7 + i)), 2.2 * f, 0, 0, 6.3); ctx.fill(); } ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = "rgba(13,2,40,.24)"; if (s.parti) for (let i = 0; i < 3; i++) { const q = rivalNa(i, s.tc), f = COULOIRS[2 - i]; ctx.beginPath(); ctx.ellipse(fx(wxDe(q.L, Math.max(q.d, 1.2)), f) - (q.L % 2 ? -1 : 1) * 16 * f, gy(f), 24 * f, 2.6 * f, 0, 0, 6.3); ctx.fill(); }
          if (s.phase !== "fiche" && s.phase !== "marques" && s.phase !== "vol") { ctx.beginPath(); ctx.ellipse(ex(xv) - sensJ() * 32, gy(0.9525), 36, 3.2, 0, 0, 6.3); ctx.fill(); }
          ctx.restore();
          ctx.strokeStyle = "rgba(13,2,40,.35)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(Math.max(0, xa), yb); ctx.lineTo(Math.min(W, xb), yb); ctx.stroke();
        }
        { const p = palier(s.combo); ctx.fillStyle = p >= 3 && !clos && !calme ? "rgba(255,236,150,.1)" : "rgba(255,255,255,.07)"; for (let i = 0; i < 6; i++) { const x = (((i * 83 - xv * S * 0.6 + (calme ? 0 : tv * 5)) % 480) + 480) % 480 - 60, l = 16 + (i % 3) * 9; ctx.beginPath(); ctx.moveTo(x, YS); ctx.lineTo(x + l, YS); ctx.lineTo(x + l - 46, YF); ctx.lineTo(x - 56, YF); ctx.fill(); } }
        // Le socle de la vitre : carrelage, repères de distance, plaque du bain-marie.
        ctx.fillStyle = teinte("socle", 0, YF, 0, BAS, 0, "#E4DCF7", 1, "#C9BEEA"); ctx.fillRect(0, YF, W, BAS - YF); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(0, YF, W, 2);
        ctx.strokeStyle = "rgba(122,99,201,.35)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let wx = Math.ceil((xv - XR / S) * 2) / 2; ex(wx) < W + 2; wx += 0.5) { ctx.moveTo(ex(wx), YF + 2); ctx.lineTo(ex(wx), BAS); } ctx.moveTo(0, YF + 17); ctx.lineTo(W, YF + 17); ctx.stroke();
        { const x = ex(LB / 2); if (TERRAIN.plaque && x > -70 && x < W + 70) { trait(ctx, 1.4); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(x - 58, YF + 7, 116, 20, 4); ctx.fill(); ctx.stroke(); rond(ctx, x - 46, YF + 17, 7, N); texte(ctx, "BAIN-MARIE · 37 °C", x + 8, YF + 17.5, 8, N); } }
        for (let m = 5; m < LB; m += 5) { const x = ex(m); if (x > -30 && x < W + 30) pastille(m + " m", x, YF + 25, 8, "rgba(38,7,109,.82)", C); }
        // La zone du mur qui vient : la bande où lancer la culbute (ou la touche), en vert, et l'entrée de la zone.
        if (!clos && (s.phase === "nage" || s.phase === "coulee") && LB - s.d < 9) {
          const fen = vire() ? RNA.ideal : RNA.touche, wm = wxDe(s.L, LB), sj = sensJ(), a = ex(wm - sj * fen[1]), b = ex(wm - sj * fen[0]), x0 = Math.min(a, b), l = Math.abs(b - a), bat = calme ? 0.8 : 0.65 + 0.35 * Math.sin(tv * 7);
          ctx.fillStyle = "rgba(95,224,168," + 0.16 * bat + ")"; ctx.fillRect(x0, YS, l, YF - YS); ctx.fillStyle = VERT; ctx.fillRect(x0, YF - 6, l, 6);
          ctx.strokeStyle = "rgba(255,251,242,.6)"; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(ex(wm - sj * RNA.zone), YS + 4); ctx.lineTo(ex(wm - sj * RNA.zone), YF); ctx.stroke(); ctx.setLineDash([]);
          pastille(vire() ? "CULBUTE" : "TOUCHE", x0 + l / 2, YF - 17, 7.6, VERT, N);
        }
        TERRAIN.eau(ctx, { ex, s, tv, calme, YS, YF, W, LB, xv, pastille, clos });
        tranche(0, -1); tranche(LB, 1);
        // Le nageur, puis l'eau devant lui, la ligne de flottaison, les bulles et les gouttes.
        // Le halo du nageur en combo, puis le nageur.
        { const p = palier(s.combo); if (p > 0 && !calme && !clos && s.phase !== "fiche" && s.phase !== "marques") { const X = ex(xv) - sensJ() * 34, Yc = YS + prof + 2, b = 1 + 0.08 * Math.sin(tv * 9), g = ctx.createRadialGradient(X, Yc, 4, X, Yc, 74 * b); g.addColorStop(0, "rgba(" + (p >= 4 ? "236,119,57" : "236,213,103") + "," + (0.16 + 0.07 * p) + ")"); g.addColorStop(1, "rgba(236,213,103,0)"); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(X, Yc); ctx.scale(1, 0.4); ctx.translate(-X, -Yc); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Yc, 74 * b, 0, 6.3); ctx.fill(); ctx.restore();
          if (p >= 2) { ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.4; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 5; i++) { const yy = Yc - 8 + i * 6 + ((i * 7) % 5), xx = X - sensJ() * (50 + ((tv * 240 + i * 47) % 70)); ctx.moveTo(xx, yy); ctx.lineTo(xx - sensJ() * (10 + 4 * p), yy); } ctx.stroke(); } } }
        nageur();
        ctx.beginPath(); ctx.moveTo(0, YF); ctx.lineTo(0, YS); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, YS + onde(x + xv * S)); ctx.lineTo(W, YF); ctx.closePath(); ctx.fillStyle = "rgba(63,143,208,.17)"; ctx.fill();
        { const p = palier(s.combo); ctx.strokeStyle = p >= 2 && !clos ? "rgba(255,240,170,.95)" : "rgba(255,255,255,.9)"; ctx.lineWidth = p >= 2 && !clos ? 2.6 : 2; } ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const y = YS + onde(x + xv * S); if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(0, YS + 2, W, 3);
        { const xa = Math.max(0, ex(0)), xb = Math.min(W, ex(LB)); if (xa > 0) { ctx.fillStyle = CARREAU; ctx.fillRect(0, YS - 3, xa - 1, 8); } if (xb < W) { ctx.fillStyle = CARREAU; ctx.fillRect(xb + 1, YS - 3, W - xb, 8); } }
        for (let i = bulles.length - 1; i >= 0; i--) { const q = bulles[i]; q.t += dt; q.y -= q.vy * dt; q.x += Math.sin(q.t * 9 + q.ph) * 8 * dt; if (q.y < YS + 2 || q.t > 2.5) { bulles.splice(i, 1); continue; } ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 0.9; ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); ctx.stroke(); }
        for (let i = gouttes.length - 1; i >= 0; i--) { const q = gouttes[i]; q.t += dt; q.vy += 300 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > YS + 2 || q.t > 1) { gouttes.splice(i, 1); continue; } ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); }
        // Le reflet de la vitre et son montant du bas.
        ctx.globalCompositeOperation = "lighter";
        for (let i = etoiles.length - 1; i >= 0; i--) { const q = etoiles[i]; q.t += dt; if (q.t > q.vie) { etoiles.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; const u = 1 - q.t / q.vie, r = q.r * (0.5 + u); ctx.globalAlpha = u; ctx.fillStyle = q.c; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = q.a + q.t * 3 + k * 0.7854, d = k % 2 ? r * 0.38 : r * 1.5; ctx.lineTo(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); } ctx.fill(); }
        for (let i = ondes.length - 1; i >= 0; i--) { const q = ondes[i], u = (tv - q.t) / 0.6; if (u < 0) continue; if (u > 1) { ondes.splice(i, 1); continue; } ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(" + q.c + "," + 0.75 * (1 - u) + ")"; ctx.lineWidth = 4 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r * doux(u), q.r * doux(u) * 0.42, 0, 0, 6.3); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        for (let i = petales.length - 1; i >= 0; i--) { const q = petales[i]; q.t += dt; if (q.t > 1.2) { petales.splice(i, 1); continue; } q.vy += 260 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.save(); ctx.globalAlpha = Math.min(1, (1.2 - q.t) * 3); ctx.translate(q.x, q.y); ctx.rotate(q.w * q.t); rond(ctx, 0, 0, q.r, Y); ctx.restore(); }
        // La vitre : son reflet, ses bords dans l'ombre, et le liseré d'or des grands combos.
        if (!calme) { ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.beginPath(); ctx.moveTo(40, YS + 4); ctx.lineTo(86, YS + 4); ctx.lineTo(30, YF); ctx.lineTo(-16, YF); ctx.fill(); }
        ctx.fillStyle = teinte("ombreG", 0, 0, 22, 0, 0, "rgba(13,2,40,.3)", 1, "rgba(13,2,40,0)"); ctx.fillRect(0, YS, 22, BAS - YS); ctx.fillStyle = teinte("ombreD", W - 22, 0, W, 0, 0, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); ctx.fillRect(W - 22, YS, 22, BAS - YS);
        ctx.fillStyle = teinte("ombreH", 0, HAUT, 0, HAUT + 12, 0, "rgba(13,2,40,.35)", 1, "rgba(13,2,40,0)"); ctx.fillRect(0, HAUT, W, 12);
        { const p = palier(s.combo); if (p >= 3 && !clos) { const b = calme ? 0.6 : 0.5 + 0.5 * Math.sin(tv * 6); ctx.strokeStyle = "rgba(" + (p >= 4 ? "236,119,57" : "236,213,103") + "," + (0.35 + 0.4 * b) + ")"; ctx.lineWidth = 5 + 2 * b; ctx.strokeRect(1.5, HAUT + 1.5, W - 3, BAS - HAUT - 3); } }
        for (let i = debris.length - 1; i >= 0; i--) { const q = debris[i]; q.t += dt; if (q.t > 0.9) { debris.splice(i, 1); continue; } q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.save(); ctx.globalAlpha = 1 - q.t / 0.9; ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 8); ctx.fillStyle = q.c; ctx.fillRect(-q.l / 2, -2, q.l, 4); ctx.restore(); }
        if (tv - flashT < 0.45) { ctx.fillStyle = "rgba(" + flashC + "," + 0.34 * (1 - (tv - flashT) / 0.45) + ")"; ctx.fillRect(0, HAUT, W, BAS - HAUT); }
        ctx.restore();
      }
      /* Les instruments : la réserve d'air, la vitesse, les coups depuis le dernier souffle, le combo. */
      function instruments() {
        const x = 6, y = 102, l = 138, o = Math.max(0, s.o2), zone = o < 15 ? R : o < RNA.o2Dur ? O : o < 60 ? Y : VERT, bat = calme || o >= RNA.o2Dur ? 1 : 1 + 0.2 * Math.abs(Math.sin(tv * 8));
        ctx.fillStyle = "rgba(13,2,40,.66)"; ctx.beginPath(); ctx.roundRect(x, y, l, 62, 12); ctx.fill();
        if (o < RNA.o2Dur && (calme || Math.floor(tv * 5) % 2 === 0)) { ctx.strokeStyle = R; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.save(); ctx.translate(x + 19, y + 18); ctx.scale(bat, bat); ctx.fillStyle = zone; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(-3, -3.4, 2.6, 0, 6.3); ctx.fill(); ctx.restore();
        texte(ctx, String(Math.round(o)), x + 35, y + 16, 17, C, "left"); texte(ctx, "réserve d'air", x + 36, y + 29.5, 6.6, "rgba(255,251,242,.75)", "left");
        texte(ctx, virgule(s.v, 1) + " m/s", x + l - 8, y + 16, 11.5, C, "right"); texte(ctx, s.phase === "tasse" ? "la tasse !" : o < RNA.o2Dur ? "respirez !" : s.phase === "coulee" ? "en coulée" : s.tete ? "on respire" : "", x + l - 8, y + 29.5, 7, o < RNA.o2Dur ? ROSE : s.phase === "coulee" ? B : "#8FF0C4", "right");
        const gx = x + 10, gl = l - 20, gy = y + 37;
        ctx.fillStyle = "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.roundRect(gx, gy, gl, 5, 2.5); ctx.fill(); ctx.fillStyle = R; ctx.fillRect(gx + gl * RNA.o2Dur / 100 - 0.6, gy - 1.5, 1.2, 8);
        ctx.fillStyle = zone; ctx.beginPath(); ctx.roundRect(gx, gy, Math.max(2.5, gl * o / 100), 5, 2.5); ctx.fill();
        // Trois pastilles : les coups de bras depuis le dernier souffle. À la troisième, on respire.
        const n = s.phase === "nage" ? Math.min(3, s.depuisResp) : 0;
        for (let i = 0; i < 3; i++) { ctx.fillStyle = i < n ? (n >= 3 ? Y : C) : "rgba(255,251,242,.22)"; ctx.beginPath(); ctx.arc(gx + 5 + i * 13, y + 52, i === 2 && n >= 3 && !calme ? 4.4 + Math.sin(tv * 10) : 4, 0, 6.3); ctx.fill(); }
        texte(ctx, n >= 3 ? "gardez l'appui : air !" : "3e coup : on respire", gx + 44, y + 52.5, 7, n >= 3 ? Y : "rgba(255,251,242,.7)", "left");
        if (s.combo > 0) { const p = palier(s.combo), kC = (1 + 0.05 * p) * (calme ? 1 : 1 + Math.max(0, 0.22 - (tv - comboT)) * 1.6), [fond, coul] = COMBOS[p];
          ctx.save(); ctx.translate(300, 114); ctx.scale(kC, kC);
          if (p >= 2 && !calme) { for (let i = 0; i < 4 + p; i++) { const a = tv * (1.4 + 0.2 * p) + i * 6.283 / (4 + p); ctx.fillStyle = i % 2 ? Y : C; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(Math.cos(a) * 56, Math.sin(a) * 17, 2 + (i % 3) * 0.6, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; }
          ctx.fillStyle = fond; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-50, -12, 100, 24, 12); ctx.fill(); ctx.strokeStyle = p >= 4 ? N : C; ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.roundRect(-44, -9.5, 88, 6, 3); ctx.fill();
          texte(ctx, "COMBO ×" + s.combo, 0, -2, 11.5, coul); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.roundRect(-38, 6.5, 76, 2.6, 1.3); ctx.fill(); ctx.fillStyle = s.comboT < 3 ? (p >= 4 ? R : Y) : coul; ctx.beginPath(); ctx.roundRect(-38, 6.5, Math.max(1.5, 76 * s.comboT / RNA.comboDelai), 2.6, 1.3); ctx.fill(); ctx.restore(); }
        if (gesteA && tv - gesteA.n < 1.4 && !clos) pastille(gesteA.t, 262, 137, 9, gesteA.ok ? "rgba(255,251,242,.96)" : "rgba(13,2,40,.85)", gesteA.ok ? N : ROSE, calme ? 1 : 1 + Math.max(0, 0.14 - (tv - gesteA.n)) * 1.5);
      }
      /* Le bandeau : le chrono de course, les quatre longueurs, la barrière horaire. */
      function entete() {
        const reste = duree - s.t;
        ctx.fillStyle = N; ctx.fillRect(0, 0, W, 34);
        texte(ctx, "CHRONO", 10, 9, 6.6, "rgba(255,251,242,.7)", "left"); texte(ctx, temps(s.arrivee ? s.tA : s.tc + s.penal), 10, 22.5, 16, s.penal ? ROSE : Y, "left");
        texte(ctx, "LONGUEURS", 140 - (DER - 3) * 10.5 + (DER * 21 + 17) / 2, 8, 6, "rgba(255,251,242,.6)");
        for (let i = 0; i <= DER; i++) { const fait = s.arrivee || i < s.L, ici = i === s.L && !s.arrivee && s.phase !== "fiche"; ctx.fillStyle = fait ? C : ici ? Y : "rgba(255,251,242,.22)"; ctx.beginPath(); ctx.roundRect(140 - (DER - 3) * 10.5 + i * 21, 15.5, 17, 9, 4.5); ctx.fill(); texte(ctx, String((i + 1) * LB), 148.5 - (DER - 3) * 10.5 + i * 21, 20.5, 6.2, fait || ici ? N : "rgba(255,251,242,.5)"); }
        texte(ctx, "BARRIÈRE", W - 10, 9, 6.6, "rgba(255,251,242,.7)", "right"); texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 10, 22.5, 14, reste <= 15 ? O : C, "right");
        ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, 34, W, 5); ctx.fillStyle = reste <= 15 ? O : Y; ctx.fillRect(0, 34, W * Math.max(0, reste / duree), 5);
      }
      /* Le bassin vu de haut : les quatre couloirs, où en est chacun, la place du joueur. */
      function bassin() {
        const Y0 = 39, x0 = 14, L = 332, y0 = 59, hc = 8.4, px = wx => x0 + wx * L / LB;
        ctx.fillStyle = NUIT; ctx.fillRect(0, Y0, W, HAUT - Y0);
        const dj = distNa(s), devant = s.parti ? [0, 1, 2].filter(i => { const q = rivalNa(i, s.tc); return q.L * LB + q.d > dj + 0.01; }).length : 0, place = s.arrivee ? s.place : 1 + devant;
        const t = s.phase === "fiche" ? NA_TOTAL + " m crawl · " + RNA.longueurs + " longueurs de 25 m" : s.phase === "marques" ? "À vos marques…" : s.arrivee ? "Arrivée en " + temps(s.tA) : "Longueur " + (s.L + 1) + "/" + RNA.longueurs + " · " + (vire() ? "virage" : s.L < DER ? "relais" : "arrivée") + " dans " + Math.max(0, Math.ceil(LB - s.d - 0.05)) + " m";
        texte(ctx, t, 10, Y0 + 10, 9.6, C, "left"); if (s.parti) texte(ctx, rang(place) + " sur 4" + TERRAIN.ecart(s, dj, i => { const q = rivalNa(i, s.tc); return q.L * LB + q.d; }), W - 10, Y0 + 10, 9.6, place === 1 ? Y : C, "right");
        ctx.fillStyle = "#16306E"; ctx.beginPath(); ctx.roundRect(x0 - 3, y0 - 2, L + 6, hc * 4 + 4, 4); ctx.fill();
        ctx.strokeStyle = "rgba(255,251,242,.22)"; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x0, y0 + i * hc); ctx.lineTo(x0 + L, y0 + i * hc); } ctx.stroke();
        ctx.fillStyle = "rgba(216,64,43,.7)"; ctx.fillRect(px(5) - 0.6, y0, 1.2, hc * 4); ctx.fillRect(px(LB - 5) - 0.6, y0, 1.2, hc * 4);
        TERRAIN.haut(ctx, s, px, y0, hc * 4);
        for (let i = 2; i >= 0; i--) { const q = rivalNa(i, s.parti ? s.tc : 0), sj = q.L % 2 ? -1 : 1, X = px(wxDe(q.L, q.d)), Yc = y0 + (2 - i + 0.5) * hc; ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(sj > 0 ? X - 10 : X, Yc - 0.8, 10, 1.6); ctx.fillStyle = BONNETS[i]; ctx.beginPath(); ctx.arc(X, Yc, 3.1, 0, 6.3); ctx.fill(); }
        { const X = px(wxDe(s.L, s.d)), Yc = y0 + 3.5 * hc, sj = sensJ(); ctx.fillStyle = "rgba(236,213,103,.5)"; ctx.fillRect(sj > 0 ? X - 12 : X, Yc - 1, 12, 2); rond(ctx, X, Yc, 4.4, Y); }
      }
      /* Le pupitre : la consigne, les deux bras, et la jauge du moment (le rythme, la vitesse de coulée, la distance au mur). */
      function jauge(x0, L, yb, segs, u, vif) {
        ctx.fillStyle = "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x0 - 4, yb - 13, L + 8, 26, 13); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x0, yb - 9, L, 18, 9); ctx.clip();
        for (const [a, b, coul] of segs) { ctx.fillStyle = coul; ctx.fillRect(x0 + L * a, yb - 9, L * (b - a) + 0.5, 18); }
        ctx.restore();
        for (const [a, b, , t, ct, px] of segs) if (t) texte(ctx, t, x0 + L * (a + b) / 2, yb + 0.5, px || 7.6, ct);
        if (u !== null) { const xc = x0 + L * borne(u, 0, 1), kP = calme ? 1 : 1 + Math.max(0, 0.16 - (tv - coupT)) * 2; ctx.fillStyle = vif ? Y : C; trait(ctx, 2.2); ctx.beginPath(); ctx.roundRect(xc - 3.5 * kP, yb - 15, 7 * kP, 30, 3.5); ctx.fill(); ctx.stroke(); }
      }
      function pupitre() {
        ctx.fillStyle = N; ctx.fillRect(0, BAS, W, NA_H - BAS); ctx.fillStyle = Y; ctx.fillRect(0, BAS, W, 2.5);
        const u = s.c / RNA.cycle, dm = LB - s.d, x0 = 72, L = 216, yb = BAS + 47, ROUGE = "rgba(216,64,43,.78)", ORANGE = "rgba(236,119,57,.8)", BLEU = "rgba(143,199,232,.6)", GRIS = "rgba(255,251,242,.16)", clair = "rgba(255,251,242,.9)", sombre = "rgba(13,2,40,.75)";
        const mur = s.phase === "nage" && dm < 4, zone = s.phase === "nage" && dm < RNA.zone, dansVert = s.phase === "nage" && !mur && u >= RNA.fen[0] && u <= RNA.fen[1];
        let t, coul = C, aide = tactile ? "gauche, droite · garder l'appui = respirer" : "← → (ou F J, ou clics gauche et droit) · maintenir = respirer";
        if (clos) { t = s.arrivee ? "Plaque touchée : chrono arrêté" : "Barrière horaire : course arrêtée"; coul = Y; }
        else if (s.phase === "fiche") t = "Le chrono partira au bip";
        else if (s.phase === "marques") { t = s.parti ? "BIP ! Plongez !" : s.faux >= RNA.fauxMax ? "Deux faux départs : départ d'office au bip" : s.faux ? "Faux départ : +" + RNA.faux * s.faux + " s. Attendez le bip…" : "À vos marques… attendez le bip"; coul = s.parti ? VERT : s.faux ? ROSE : Y; aide = tactile ? "au bip : touchez pour plonger · avant : faux départ" : "au bip : une touche ou un clic pour plonger · avant : faux départ"; }
        else if (s.phase === "vol") { if (s.equipier) { const k = s.passages[s.passages.length - 1]; t = k === 2 ? "Relais parfait : votre équipier file" : k ? "Relais passé : air plein, on repart" : "Relais sans touche : départ à froid"; coul = k === 2 ? "#8FF0C4" : k ? C : ROSE; } else { t = "Réaction : " + virgule(s.reac, 2) + " s"; coul = s.reac <= RNA.reacBonne ? "#8FF0C4" : C; } }
        else if (s.phase === "coulee") { t = s.v > RNA.vReprise[1] ? "En coulée : attendez le vert pour reprendre" : "Reprenez la nage : un coup de bras !"; coul = s.v > RNA.vReprise[1] ? B : "#8FF0C4"; aide = "sous l'eau, l'eau freine moins : on file tant que ça glisse"; }
        else if (s.phase === "culbute") { t = s.cul.choc ? "Aïe, le mur ! Culbute oubliée" : s.cul.parfaite ? "Culbute parfaite : poussée franche" : s.cul.dm > RNA.ideal[1] ? "Culbute lancée trop loin : poussée molle" : "Culbute trop près : poussée à l'étroit"; coul = s.cul.choc ? ROSE : s.cul.parfaite ? "#8FF0C4" : Y; }
        else if (s.phase === "tasse") { t = "La tasse ! Réserve d'air vide"; coul = ROSE; aide = "gardez l'appui sur un coup de bras pour respirer"; }
        else if (s.phase === "allonge") { t = "Bras tendu vers la plaque…"; coul = Y; }
        else if (zone) { t = vire() ? "Touchez dans le vert : culbute !" : "Touchez dans le vert : la plaque !"; coul = "#8FF0C4"; }
        else if (mur) { t = vire() ? "Le mur approche : préparez la culbute" : (s.L < DER ? "Le relais approche : préparez la touche" : "Dernier mur : préparez la touche"); coul = Y; }
        else if (s.o2 < RNA.o2Dur) { t = "À bout de souffle : gardez l'appui pour respirer"; coul = ROSE; }
        else if (s.dernier && s.dernier.meme && tv - coupT < 1) { t = "Même bras deux fois : alternez gauche et droite"; coul = ROSE; }
        else if (s.coups < 5) t = "Gauche, droite : un coup à chaque passage au vert";
        else if (s.serie >= 3) { t = "Nage parfaite ×" + s.serie + " : gardez ce rythme"; coul = "#8FF0C4"; }
        else t = "Un bras après l'autre, dans le vert";
        if (!clos && s.phase === "nage" && !mur) { const q = TERRAIN.consigne(s); if (q) { t = q[0]; coul = q[1] ? "#8FF0C4" : ROSE; } }
        texte(ctx, t, 180, BAS + 16, 11, coul);
        // La jauge.
        if (s.phase === "coulee") { const a = 3.3, b = 1.1, U = v => (a - v) / (a - b); jauge(x0, L, yb, [[0, U(RNA.vReprise[1]), ORANGE, "trop tôt", clair], [U(RNA.vReprise[1]), U(RNA.vReprise[0]), s.v <= RNA.vReprise[1] && s.v >= RNA.vReprise[0] ? VERT : G, "NAGEZ", s.v <= RNA.vReprise[1] && s.v >= RNA.vReprise[0] ? N : C, 8.4], [U(RNA.vReprise[0]), 1, BLEU, "tard", sombre]], U(s.v), false); }
        else if (mur || s.phase === "culbute" || s.phase === "allonge") { const fen = vire() ? RNA.ideal : RNA.touche, a = 4, U = d => 1 - d / a, d = s.phase === "culbute" ? s.cul.dm : s.phase === "allonge" ? s.touche.dm : dm, v = zone && dm >= fen[0] && dm <= fen[1];
          jauge(x0, L, yb, [[0, U(RNA.zone), GRIS, "nagez", clair], [U(RNA.zone), U(fen[1]), ORANGE, "tôt", clair], [U(fen[1]), U(fen[0]), v ? VERT : G, vire() ? "HOP" : "TOUCHE", v ? N : C, 8], [U(fen[0]), 1, ROUGE, "mur", clair]], U(d), zone); }
        else { const M = RNA.lache, U = q => Math.min(1, q / M), actif = s.phase === "nage";
          jauge(x0, L, yb, [[0, U(RNA.fen[0]), ORANGE, "trop tôt", clair], [U(RNA.fen[0]), U(RNA.fen[1]), dansVert ? VERT : G, "NAGEZ", dansVert ? N : C, 8.4], [U(RNA.fen[1]), 1, BLEU, "tard", sombre]], actif ? U(u >= M ? RNA.fen[0] + 0.1 : u) : s.phase === "fiche" || s.phase === "marques" ? U(RNA.fen[0] + 0.1) : null, false); }
        if (coupQ && tv - coupT < 0.7 && s.phase === "nage" && !mur) { const q = coupQ, m = q.meme ? "Même bras !" : q.type === "reprise" ? (q.belle ? "Belle coulée !" : q.tot ? "Reprise précipitée" : "Reprise tardive") : q.parfait ? "Parfait !" : q.u < RNA.fen[0] ? (q.q < 0.5 ? "Précipité" : "Un peu tôt") : "Tardif"; texte(ctx, m, 180, yb + 20, 8.6, q.parfait || q.belle ? "#8FF0C4" : q.meme || q.u < RNA.fen[0] ? ROSE : B); }
        // Les deux bras : le prochain s'allume ; l'anneau se ferme quand vient le moment du coup.
        const libres = s.phase !== "nage" || zone, prochain = s.bras < 0 ? -1 : 1 - s.bras;
        for (let i = 0; i < 2; i++) {
          const cx = i ? W - 36 : 36, cy = BAS + 47, vient = !clos && (libres ? s.phase === "fiche" || s.phase === "marques" || s.phase === "coulee" || zone : prochain < 0 || prochain === i), appuye = !!tenus[i], r = appuye ? 22 : 24, air = s.tete && s.tenu && s.tenu.cote === i;
          ctx.fillStyle = air ? B : vient ? (dansVert || (s.phase === "marques" && s.parti) ? VERT : Y) : "rgba(255,251,242,.14)"; trait(ctx, 2.4); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.fill(); if (vient || air) ctx.stroke();
          texte(ctx, i ? "D" : "G", cx, cy - 2, 17, vient || air ? N : "rgba(255,251,242,.6)"); texte(ctx, air ? "air" : i ? (tactile ? "droite" : "→ J") : (tactile ? "gauche" : "← F"), cx, cy + 12, 6.6, vient || air ? "rgba(38,7,109,.8)" : "rgba(255,251,242,.5)");
          if (s.phase === "nage" && !zone && vient && prochain >= 0) { ctx.strokeStyle = dansVert ? C : "rgba(255,251,242,.85)"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx, cy, 28.5, -1.5708, -1.5708 + 6.2832 * Math.min(1, u / RNA.fen[0])); ctx.stroke(); }
        }
        texte(ctx, aide, 180, yb + 35, 7.8, "rgba(255,251,242,.6)");
      }
      /* La fiche du départ : la règle en quatre gestes, chrono en pause. */
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 70, GT = 8, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 214, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, NA_H - 39);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(14, 108, 332, 300, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 108, 332, 50, [16, 16, 0, 0]); ctx.fill(); rond(ctx, 40, 133, 17, Y);
        texte(ctx, RNA.longueurs + " LONGUEURS · " + TERRAIN.entete + " · BARRIÈRE À " + Math.round(duree) + " S", 196, 123, 8.6, Y); texte(ctx, "Le " + NA_TOTAL + " mètres bain-marie", 196, 141, 15.5, C);
        texte(ctx, "Nagez en rythme, un bras après l'autre, gardez de l'air", 180, 176, 9.6, N); texte(ctx, "et soignez vos virages. " + TERRAIN.rivaux[0].nom + " est à battre !", 180, 189, 9.6, N);
        const doigtF = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const TITRES = ["Au bip", "Gauche, droite", "Garder l'appui", "Dans le vert"], SOUS = ["touchez : on plonge", "en rythme : dans le vert", "on respire : au 3e coup", "culbute au mur : et reprise"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2, ph = calme ? 0.62 : (tv * 0.8) % 1;
          trait(ctx, 2); ctx.fillStyle = CARREAU; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { const vert = ph > 0.55; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(cx - 21, YT + 14, 14, 34, 5); ctx.fill(); ctx.fillStyle = vert ? "#3A2A6E" : R; ctx.beginPath(); ctx.arc(cx - 14, YT + 23, 4.4, 0, 6.3); ctx.fill(); ctx.fillStyle = vert ? VERT : "#3A2A6E"; ctx.beginPath(); ctx.arc(cx - 14, YT + 38, 4.4, 0, 6.3); ctx.fill(); texte(ctx, vert ? "BIP" : "…", cx + 12, YT + 24, 10, vert ? G : "rgba(38,7,109,.5)"); doigtF(cx + 12, YT + 54, vert && ph < 0.8); }
          else if (i === 1) { const g = ph < 0.5; for (let j = 0; j < 2; j++) { const on = (j === 0) === g; trait(ctx, 2); ctx.fillStyle = on ? Y : "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.arc(cx - 15 + j * 30, YT + 28, 11, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, j ? "D" : "G", cx - 15 + j * 30, YT + 28.5, 10, N); } doigtF(cx + (g ? -15 : 15), YT + 56, (ph % 0.5) < 0.2); }
          else if (i === 2) { ctx.fillStyle = "rgba(236,119,57,.8)"; ctx.beginPath(); ctx.roundRect(x + 9, YT + 16, 52, 8, 4); ctx.fill(); ctx.fillStyle = VERT; ctx.beginPath(); ctx.roundRect(x + 9, YT + 16, 52 * (0.35 + 0.6 * ph), 8, 4); ctx.fill(); for (let j = 0; j < 3; j++) { ctx.fillStyle = B; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(cx - 16 + j * 9, YT + 44 - j * 7 - ph * 4, 3 + j, 0, 6.3); ctx.fill(); ctx.stroke(); } doigtF(cx + 20, YT + 54, true); }
          else { ctx.fillStyle = EAU[2]; ctx.beginPath(); ctx.roundRect(x + 8, YT + 14, 46, 30, 4); ctx.fill(); ctx.fillStyle = CARREAU; trait(ctx, 1.6); ctx.beginPath(); ctx.rect(x + 52, YT + 10, 10, 38); ctx.fill(); ctx.stroke(); ctx.fillStyle = VERT; ctx.fillRect(x + 34, YT + 14, 10, 30); ctx.fillStyle = Y; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(x + 12 + ph * 30, YT + 24, 4, 0, 6.3); ctx.fill(); ctx.stroke(); doigtF(cx + 2, YT + 58, ph > 0.7 && ph < 0.95); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, i === 1 || i === 2 ? 8.8 : 10.4, N);
          const mots = SOUS[i].split(" : "); texte(ctx, mots[0], cx, YT + HT + 24, 7.2, "rgba(38,7,109,.78)"); texte(ctx, mots[1], cx, YT + HT + 33.5, 7.2, "rgba(38,7,109,.78)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        texte(ctx, "Réserve d'air vide : on boit la tasse. Avant le bip : faux départ.", 180, 338, 8.6, "rgba(38,7,109,.85)");
        texte(ctx, tactile ? "Moitié gauche de l'écran : bras gauche ; moitié droite : bras droit." : "Flèches gauche et droite (ou F et J, ou clics gauche et droit) ; maintenir pour respirer.", 180, 351, tactile ? 7.8 : 7.2, "rgba(38,7,109,.7)");
        const pret = s.tp >= RNA.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(58, 366, 244, 30, 15); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour monter sur le plot" : "Une flèche ou un clic pour monter sur le plot") : "Chrono en pause…", 180, 381.5, tactile ? 11.4 : 10.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      function dessiner(dt) {
        tv += dt;
        // La position affichée, lissée entre deux pas du cœur ; la caméra regarde devant le nageur.
        dA = s.d + (!s.fini && (s.phase === "nage" || s.phase === "coulee" || s.phase === "allonge" || s.phase === "tasse") ? s.v * s.acc : 0);
        xv = wxDe(s.L, dA); { const cible = sensJ() > 0 ? 124 : 236; XR = calme ? cible : XR + (cible - XR) * Math.min(1, dt * 2.6); }
        { const cible = s.phase === "coulee" ? (s.sousT < 0.25 ? 30 : 34 * borne((s.v - 1.35) / 1.1, 0.25, 1)) : s.phase === "culbute" && !s.cul.choc ? 20 : 0; ang = borne((cible - prof) * 0.035, -0.4, 0.4); prof += (cible - prof) * Math.min(1, dt * (s.phase === "coulee" && s.sousT < 0.25 ? 14 : 5)); if (s.phase === "vol") prof = 14; }
        // Les évènements de la course.
        for (; vuJ < s.journal.length; vuJ++) { const e = s.journal[vuJ];
          if (e.type === "geste") { vib(e.n % 5 === 0 ? "bravo" : "coup"); comboT = tv; gesteA = { t: e.nom + " +" + e.pts, n: tv, ok: true }; const p = palier(e.n), Xs = ex(xv) + sensJ() * 4; flottants.push({ t: "+" + e.pts, x: Xs, y: YS - 26, n: tv, c: COMBOS[p][1] === C ? Y : COMBOS[p][1], px: 15 + 2 * p }); foule = tv;
            if (!calme) ondes.push({ x: Xs - sensJ() * 24, y: YS + prof, t: tv, r: 24 + 6 * p, c: "255,251,242" });
            const k = JALONS.indexOf(e.n); if (k >= 0) { jalon = { n: e.n, t: tv, txt: ["Bien dosé !", "Lot conforme !", "Scellé !", "Libéré !", "Bain-marie en ébullition !"][k] }; if (!calme) { ondes.push({ x: Xs - sensJ() * 24, y: YS + prof, t: tv, r: 120, c: "236,213,103" }, { x: Xs - sensJ() * 24, y: YS + prof, t: tv + 0.12, r: 170, c: "236,119,57" }); confettis(24 + 10 * k); for (let i = 0; i < 5 + k; i++) { const a = -0.4 - Math.random() * 2.3; petales.push({ x: Xs - sensJ() * 20, y: YS - 4, vx: Math.cos(a) * (70 + Math.random() * 90), vy: Math.sin(a) * (90 + Math.random() * 90), t: 0, r: 5 + Math.random() * 4, w: (Math.random() - 0.5) * 9 }); } } } }
          else if (e.type === "faute") { gesteA = { t: (e.n > 1 ? "Combo perdu : " : "") + e.nom, n: tv, ok: false }; if (e.n >= 5 && !calme) { const coul = COMBOS[palier(e.n)][0]; for (let i = 0; i < 16; i++) debris.push({ x: 262 + Math.random() * 84, y: 104 + Math.random() * 20, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 80, t: 0, a: Math.random() * 6.3, c: i % 3 ? coul : "#7A6E9E", l: 5 + Math.random() * 8 }); } }
          else if (e.type === "bip") { bipT = tv; flashT = tv; flashC = "95,224,168"; vib("coup"); }
          else if (e.type === "plongeon") annoncer(e.office ? "Départ d'office" : "Réaction " + virgule(e.r, 2) + " s", e.office ? R : N, e.office ? C : Y);
          else if (e.type === "reprise") { if (e.tard) annoncer("Remontée tardive", "rgba(13,2,40,.85)", B); }
          else if (e.type === "couvert") vib("rate");
          else if (e.type === "souffle") { eclabousser(ex(xv), YS, 3, 0.6); }
          else if (e.type === "choc") { vib("rate"); flashT = tv; flashC = "216,64,43"; eclabousser(ex(xv), YS, 14, 1.4); }
          else if (e.type === "mur") { annoncer(e.L * LB + " m en " + temps(e.tc + s.penal), "rgba(255,251,242,.96)", N); buller(ex(xv), YS + 22, 10); }
          else if (e.type === "arrivee") { vib("bravo"); joie = tv; eclabousser(ex(xv), YS, 16, 1.4); if (!calme) confettis(e.place <= 3 ? 70 : 30); annoncer(rang(e.place) + " place !", e.place === 1 ? Y : C, N); }
          else if (e.type === "barriere") vib("rate");
        }
        if (s.phase === "nage" && !calme && Math.random() < dt * 12) eclabousser(ex(xv) - sensJ() * 84, YS, 1, 0.45);
        if (s.phase === "tasse" && !calme && Math.random() < dt * 14) eclabousser(ex(xv) - sensJ() * 6, YS, 2, 1);
        if (s.phase === "vol" && s.minuteur < 0.12 && s.minuteur > 0.12 - dt * 1.5) eclabousser(ex(xv), YS, 16, 1.5);
        ctx.fillStyle = NUIT; ctx.fillRect(0, 0, W, NA_H);
        { const p = palier(s.combo), sj = sensJ(), Xs = ex(xv);
          if (p > 0 && !calme && !clos && (s.phase === "nage" || s.phase === "coulee") && Math.random() < dt * (6 + 9 * p) && etoiles.length < 90) etoiles.push({ x: Xs - sj * (18 + Math.random() * 70), y: YS + prof + (Math.random() - 0.4) * 14, vx: -sj * (10 + Math.random() * 30), vy: -6 - Math.random() * 22, t: 0, vie: 0.5 + Math.random() * 0.5, r: 1.6 + Math.random() * (1.2 + p * 0.5), c: [Y, C, O, P, V][Math.floor(Math.random() * (2 + p))], a: Math.random() * 6.3 }); }
        scene(dt);
        // Les bulles de la coulée et du souffle.
        { const n = Math.floor(tv * (s.phase === "coulee" ? 9 : 2.5)); if (n !== vuBulle) { vuBulle = n; if (s.phase === "coulee" || s.phase === "culbute" || (s.phase === "nage" && !s.tete)) buller(bouche[0], Math.max(YS + 5, bouche[1]), 1); } }
        if (!clos && s.phase !== "fiche") instruments();
        for (let i = flottants.length - 1; i >= 0; i--) { const q = flottants[i], u = (tv - q.n) / 0.9; if (u > 1) { flottants.splice(i, 1); continue; } ctx.globalAlpha = 1 - u * u; ctx.lineWidth = 3; ctx.strokeStyle = NUIT; ctx.font = "800 " + (q.px || 15) + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeText(q.t, q.x, q.y - u * 30); texte(ctx, q.t, q.x, q.y - u * 30, q.px || 15, q.c); ctx.globalAlpha = 1; }
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
        if (!clos) { const a = annonces[annonces.length - 1]; if (a && tv - a.n < 1.9) pastille(a.t, 180, 182, 9.6, a.fond, a.coul, calme ? 1 : 1 + Math.max(0, 0.16 - (tv - a.n)) * 1.8); }
        if (jalon && !clos && tv - jalon.t < 1.5) { const u = tv - jalon.t, k = calme ? 1 : 1 + Math.max(0, 0.28 - u) * 2.6, al = u > 1.1 ? 1 - (u - 1.1) / 0.4 : 1; ctx.save(); ctx.globalAlpha = al; ctx.translate(180, 222); ctx.scale(k, k); if (!calme) ctx.rotate(-0.05 + 0.03 * Math.sin(u * 12)); ctx.lineJoin = "round"; ctx.font = "800 30px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 7; ctx.strokeStyle = NUIT; ctx.strokeText("COMBO ×" + jalon.n, 0, 0); texte(ctx, "COMBO ×" + jalon.n, 0, 0, 30, Y); ctx.restore(); ctx.globalAlpha = al; pastille(jalon.txt, 180, 248, 11, N, Y, k); ctx.globalAlpha = 1; }
        if (s.phase === "marques" && !clos) { if (s.parti) pastille("BIP !", 240, 204, 22, VERT, N, calme ? 1 : 1 + Math.max(0, 0.2 - (tv - bipT)) * 1.5); else pastille("À vos marques…", 240, 204, 13, "rgba(13,2,40,.82)", Y); }
        entete(); bassin(); pupitre();
        if (s.phase === "fiche" && !clos) fiche();
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.93)"; trait(ctx, 3); ctx.beginPath(); ctx.roundRect(36, 130, 288, 110, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke(); texte(ctx, s.arrivee ? "Arrivée ! " + rang(s.place) + " place" : "Barrière horaire", 180, 152, 15, C); texte(ctx, s.arrivee ? temps(s.tA) : Math.floor(distNa(s)) + " m sur " + NA_TOTAL, 180, 184, 34, Y); texte(ctx, Math.round(100 * s.parfaits / Math.max(1, s.coups)) + " % de coups parfaits · " + brutNatation(s) + " pts · " + noteNatation(s) + "/10", 180, 220, 12, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasNatation(s, dt, base);
          if (s.fini) {
            clos = true;
            const n = noteNatation(s), brut = brutNatation(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), parf = Math.round(100 * s.parfaits / Math.max(1, s.coups)), culP = s.culs.filter(k => k.parfaite).length, belles = s.coulees.filter(k => k.belle).length;
            const bilan = (s.arrivee ? "100 m en " + temps(s.tA) + ", " + rang(s.place) + " place sur 4" : "Arrêté par la barrière horaire après " + Math.floor(distNa(s)) + " m sur " + NA_TOTAL) + (s.reac !== null ? ", réaction au bip " + virgule(s.reac, 2) + " s" : "") + (s.faux ? ", " + pl(s.faux, "faux départ", "faux départs") + " (+" + s.penal + " s)" : "") + ", " + parf + " % de coups de bras parfaits sur " + s.coups + ", " + pl(culP, "culbute parfaite", "culbutes parfaites") + " sur 3, " + pl(belles, "belle coulée", "belles coulées") + " sur 4, " + pl(s.resp, "respiration", "respirations") + (s.tasses ? ", " + pl(s.tasses, "tasse", "tasses") : "") + (s.chocs ? ", " + pl(s.chocs, "choc contre le mur", "chocs contre le mur") : "") + ", meilleur combo ×" + s.comboMax + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (" + RNA.kD + " points par mètre nagé, " + RNA.kT + " par seconde gagnée sur " + RNA.ref + " s à l'arrivée, les beaux gestes et la place ; barème progressif, 10 sur 10 à partir de " + RNA.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : temps de course, place, coups parfaits, meilleur combo.
            const chiffres = [[s.arrivee ? temps(s.tA) : Math.floor(distNa(s)) + " m", s.arrivee ? "temps de course" : "avant la barrière"], [s.arrivee ? rang(s.place) : "-", "place sur 4"], [parf + " %", "de coups parfaits"], ["×" + s.comboMax, "meilleur combo"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };

    api.natation = natation;
    Object.assign(api._coeur, { REGL_NATATION: RNA, NA: { PAS: NA_PAS, TOTAL: NA_TOTAL, RIVAUX: NA_RIVAUX }, creerNatation, pasNatation, appuiNatation, relacheNatation, rivalNa, distNa, qualiteNa, effNa, noteNatation, brutNatation });
  }
  /* ----- Fin [natation] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
