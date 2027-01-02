/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   L'haltérophilie de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.halterophilie(TERRAIN) rend un jeu neuf { halterophilie(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-epreuves.js). */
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
  root.PharmacoSouvenir_halterophilie = 1;
  root.PharmacoSouvenirCopies.halterophilie = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [halterophilie] : l'haltérophilie ----- */
  // Le total du préparatoire. Vue de face, sur un plateau de bois : les trois mouvements d'une épreuve de force, toujours dans le même
  // ordre et chacun avec sa barre : un développé strict (1 répétition, la barre poussée des épaules jusqu'au bout des bras, sans l'aide
  // des jambes), un squat (2 répétitions, barre sur le dos, flexion sous la parallèle) et un soulevé de terre (3 répétitions, du sol
  // jusqu'au verrouillage des hanches). Pour chaque barre : la prise (on dose son élan), le geste (une répétition se verrouille en
  // relâchant au bon moment) et le scellé (la barre tenue immobile jusqu'aux trois voyants). Chaque barre validée appelle, au prochain
  // passage du même mouvement, une barre plus lourde ; le total additionne le record de chacun.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-halterophilie.js) : ils fixent la difficulté.
    // Mécanique de la barre, en unités réelles (m, kg, s), jouée un peu ralentie (ralenti : part du temps réel par seconde de jeu) :
    //  g : pesanteur ; marge : force de l'athlète, en multiple du poids de la barre pleine du mouvement ; vmax : vitesse au-delà de
    //  laquelle il ne pousse plus (loi force-vitesse) ; tol : écart au verrouillage encore accepté (m) ; tient0, tient1, tientMin : temps
    //  pendant lequel il tient la barre verrouillée (ou au fond du squat) avant de céder, plus court quand elle est lourde ;
    //  lent, repit : à partir de la deuxième répétition d'un mouvement qui en compte plusieurs, la barre va moins vite et se tient plus
    //  longtemps au bout (demande du pharmacien, 9 décembre : les enchaînements de plus de deux gestes étaient trop durs à manier) ;
    //  focus, approche : à l'approche du trait doré (dernière part « approche » de la course) et tant que la barre est tenue au bout, le
    //  temps du geste passe au ralenti « focus » (demande du pharmacien, 9 décembre) : le moment de relâcher se lit et se vise mieux ;
    //  descente : vitesse de la flexion du squat ; pose : vitesse à laquelle la barre du soulevé de terre est reposée ;
    //  rebond : part de la force qui dépend de la relance du squat (relâché au plus près de la parallèle).
    // L'élan : jauge en va-et-vient (periode0 à periode1 selon la charge), cible : la graduation à viser, large : écart qui annule l'élan,
    //  elan : part de la force qui dépend de l'élan ; usure : ce que la fatigue retire à la force, effort, effortRep, repos : fatigue prise
    //  par essai, par répétition, rendue par seconde. Le geste : fen : écart (s de jeu) au trait doré qui annule la qualité d'une répétition.
    // L'équilibre (x de -1 à 1, perdu au-delà) : w0, w1 : instabilité, qui croît avec la charge ; main : autorité du joueur ; frein : amortissement ;
    //  (depuis le 9 décembre, la bulle part assez loin et assez vite pour qu'aucune barre ne se valide sans que le joueur corrige) ;
    //  houle0, houle1, houleF : perturbation (base, selon la charge, selon la fatigue) ; coup0, coup1 : écart au verrouillage final (base,
    //  selon la qualité du geste) ; xok, vok : barre « immobile » ; lasse : ce que l'instabilité gagne par seconde au-delà de 3 s sous la barre.
    // Le concours : ajouts : multiples du pas du mouvement ajoutés selon le nombre de voyants blancs ; blancs : seuils des trois voyants (élan,
    //  geste, équilibre) ; prime : part de la charge ajoutée pour un style sans défaut ; parfait : prime des trois voyants, qui grandit à
    //  chaque mouvement parfait d'affilée, jusqu'à suitemax fois ; serie : part de la charge ajoutée par barre validée d'affilée (à partir de
    //  la deuxième, jusqu'à seriemax) ; sursis : temps laissé à l'essai en cours quand le chrono de la manche tombe.
    //  combo, combomax : le combo d'or (demande du pharmacien, 9 décembre, pour écarter les scores) : part de la charge ajoutée par barre
    //  d'affilée validée avec au moins comboVoyants voyant blanc, à partir de la deuxième, jusqu'à combomax crans.
    // Les manches (demande du pharmacien, 9 décembre) : une par mouvement, un tiers de la durée chacune. Chacune s'ouvre sur une fiche, chrono
    //  en pause : il part au premier appui du joueur (pas avant ficheMin, pour ne pas la passer par mégarde ; d'office après ficheMax).
    //  barres : une manche est une série de quatre barres du même mouvement (trois d'abord, quatre à sa demande) (même demande : ne pas changer de geste à chaque barre) ;
    //  elle s'arrête plus tôt si son chrono tombe.
    const RHA = { g: 9.81, ralenti: 0.8, marge: 1.42, vmax: 1.7, tol: 0.03, tient0: 0.95, tient1: 1.25, tientMin: 0.22, lent: 0.75, repit: 1.4, focus: 0.55, approche: 0.16, descente: 1.25, pose: 1.7, rebond: 0.08,
      periode0: 1.5, periode1: 1.0, cible: 0.75, large: 0.42, elan: 0.14, usure: 0.08, effort: 0.09, effortRep: 0.012, repos: 0.012, fen: 0.28,
      w0: 0.8, w1: 2.2, main: 3.3, frein: 1.3, lasse: 0.1, houle0: 0.25, houle1: 1, houleF: 0.35, coup0: 0.24, coup1: 0.4, xok: 0.3, vok: 0.9, eqRef: 0.8,
      barres: 4, ficheMin: 0.7, ficheMax: 15, entree: 1.0, bon: 1.3, rate: 1.25, ajouts: [1, 2, 3, 5], blancs: [0.8, 0.75, 0.7], prime: 0.5, parfait: 10, suitemax: 5, serie: 0.06, seriemax: 5, combo: 0.15, combomax: 8, comboVoyants: 1, sursis: 9, plafond: 4500,
      seuils: [40, 130, 280, 480, 720, 1000, 1300, 1650, 2100, 2800] };
    // Les trois mouvements du total, toujours dans cet ordre, chacun avec sa barre et son record.
    //  reps : répétitions à enchaîner pour valider la barre ; bas, haut : course de la barre (m) ; par : la parallèle du squat (la flexion
    //  doit passer dessous), fond : sa butée basse ; depart, plein, pas, allege : première barre, barre pleine, plus petit ajout, kg retirés
    //  après deux essais manqués ; creux, uc : profondeur et position du « point dur » dans la course ; stab : instabilité du verrouillage
    //  final (1 : barre au-dessus de la tête) ; tenue : durée du maintien final.
    const HA_MV = TERRAIN.mv;
    const HA_PAS = 1 / 240;
    // Le seul hasard : le sens du déséquilibre à chaque verrouillage final et la houle qui suit, tirés d'une graine (reproductible dans l'étalon).
    // En jeu, la graine change à chaque partie : on ne peut pas apprendre par cœur de quel côté la barre va pencher.
    const creerHalterophilie = graine => {
      let a = graine || 20261208;
      const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return TERRAIN.suivre({ duels: 0, primeDuel: 0, t: 0, acc: 0, h, phase: "fiche", tp: 0, tm: 0, pause: 0, faites: 0, proche: false, mv: 0, charges: HA_MV.map(m => m.depart), manques: HA_MV.map(() => 0), records: HA_MV.map(() => 0), charge: HA_MV[0].depart, essai: 1, fat: 0, jauge: 0, elan: 0,
        y: HA_MV[0].bas, v: 0, tient: false, temps: "", ts: 0, rep: 0, qs: [], relance: 1, tdore: null, tfond: 0, dernierQ: 0, repT: -9,
        passage: 0, sous: 0, x: 0, vx: 0, cmd: 0, sens: 1, ph: [0, 0, 0], tenu: 0, ecart: 0, ecartT: 0, equilibre: 0, voyants: null, gain: 0, ajout: 0, motif: "", msgT: -9,
        chocs: 0, serie: 0, suite: 0, chaine: 0, serieMax: 0, suiteMax: 0, chaineMax: 0, primeSerie: 0, primeParfait: 0, primeCombo: 0, points: 0, valides: 0, tentes: 0, parfaits: 0, journal: [], fini: false });
    };
    const mouvementHalt = s => HA_MV[s.mv];
    const relatifHalt = s => s.charge / HA_MV[s.mv].plein;                    // la charge, en part de la barre pleine du mouvement
    const totalHalt = s => s.records.reduce((a, b) => a + b, 0);
    // La part de la force disponible le long de la course (u de 0 à 1) : un creux au « point dur » du mouvement.
    const profilHalt = (m, u) => 1 - m.creux * Math.exp(-Math.pow((u - m.uc) / 0.2, 2));
    const forceHalt = (s, relance) => HA_MV[s.mv].plein * RHA.g * RHA.marge * (1 - RHA.elan + RHA.elan * s.elan) * (1 - RHA.usure * s.fat) * (1 - RHA.rebond + RHA.rebond * relance);
    // Combien de temps l'athlète tient la barre verrouillée, ou au fond de sa flexion, avant de céder.
    const suiteHalt = s => HA_MV[s.mv].reps > 1 && s.rep >= 1;               // une répétition de plus dans un enchaînement : geste ralenti, tenue allongée
    const tenirHalt = s => Math.max(RHA.tientMin, RHA.tient0 * (RHA.tient1 - relatifHalt(s))) * (suiteHalt(s) ? RHA.repit : 1);
    const allureHalt = s => RHA.ralenti * (suiteHalt(s) ? RHA.lent : 1);       // temps réel par seconde de jeu
    // Le ralenti près de la cible : vrai quand la barre du mouvement m, à la hauteur y, approche du trait doré pendant le temps « temps »
    // du geste (montée du développé ou du soulevé de terre, flexion du squat), ou y est tenue.
    const procheHalt = (m, y, temps) => temps === "verrou" || temps === "fond" ? true
      : temps === "montee" ? m.id !== "squat" && y >= m.haut - RHA.approche * (m.haut - m.bas)
      : temps === "flexion" ? y <= m.par + RHA.approche * (m.haut - m.fond) : false;
    // Le temps (s de jeu) que mettra la flexion du squat pour passer sous la parallèle, ralenti compris.
    const flechirHalt = s => { const m = HA_MV[s.mv], v = RHA.descente * allureHalt(s), seuil = m.par + RHA.approche * (m.haut - m.fond); return Math.max(0, s.y - Math.max(seuil, m.par)) / v + Math.max(0, Math.min(s.y, seuil) - m.par) / (v * RHA.focus); };
    // La jauge d'élan : un va-et-vient en dents de scie, plus vif quand la barre est lourde.
    const periodeHalt = r => RHA.periode0 + (RHA.periode1 - RHA.periode0) * Math.min(1, Math.max(0, (r - 0.3) / 0.7));
    const jaugeHalt = (r, tp) => { const u = tp / periodeHalt(r) % 1; return u < 0.5 ? u * 2 : 2 - u * 2; };
    const elanHalt = j => Math.max(0, 1 - Math.abs(j - RHA.cible) / RHA.large);
    // Un pas de montée (dt en temps réel) : poussée de l'athlète, pesanteur ; la barre s'arrête au verrouillage.
    const monterHalt = (b, m, charge, F, dt) => {
      const pousse = F * profilHalt(m, (b.y - m.bas) / (m.haut - m.bas)) * Math.max(0, 1 - b.v / RHA.vmax);
      b.v += (pousse / charge - RHA.g) * dt; b.y += b.v * dt;
      if (b.y >= m.haut) { b.y = m.haut; b.v = 0; return true; }
      return false;
    };
    // Ce que donnerait la montée en cours si elle est menée au bout : le temps (s de jeu) jusqu'au verrouillage, ou null si la barre cale.
    // Sert aux joueurs simulés et à l'affichage ; depuis la prise, il dit ce que vaudrait le premier effort avec cet élan.
    const prevoirHalt = (s, elan, depuis) => {
      const m = HA_MV[s.mv], c = Object.assign({}, s, { elan: elan === undefined ? s.elan : elan }), b = { y: depuis === undefined ? s.y : depuis, v: depuis === undefined ? s.v : 0 }, F = forceHalt(c, s.phase === "geste" ? s.relance : 1);
      for (let i = 1; i < 4800; i++) { if (monterHalt(b, m, s.charge, F, HA_PAS * allureHalt(s) * (procheHalt(m, b.y, "montee") ? RHA.focus : 1))) return i * HA_PAS; if (i > 120 && b.v < 0.02) return null; }
      return null;
    };
    const ajoutHalt = (m, n) => m.pas * RHA.ajouts[n];
    const mancheHalt = duree => duree * TERRAIN.temps / HA_MV.length;                         // la durée d'une manche
    // Fin de la manche : la fiche du mouvement suivant, chrono en pause ; après la troisième, le concours est fini.
    const finManche = s => {
      TERRAIN.juger(s, s.mv >= HA_MV.length - 1);
      if (s.mv >= HA_MV.length - 1) { s.fini = true; return; }
      s.mv++; s.charge = s.charges[s.mv]; const n = HA_MV[s.mv];
      s.phase = "fiche"; s.tp = 0; s.tm = 0; s.faites = 0; s.temps = ""; s.tient = false; s.y = n.id === "squat" ? n.haut : n.bas; s.v = 0; s.x = 0; s.cmd = 0; s.voyants = null;
    };
    const manquer = (s, motif) => {
      const m = HA_MV[s.mv];
      s.phase = "rate"; s.tp = 0; s.temps = ""; s.tient = false; s.motif = motif; s.msgT = s.t; s.cmd = 0; s.voyants = null; s.gain = 0; s.serie = 0; s.suite = 0; s.chaine = 0;
      s.journal.push({ mv: m.id, charge: s.charge, bon: false, motif });
      if (++s.manques[s.mv] >= 2) { s.ajout = -Math.min(m.allege, s.charge - m.depart); s.manques[s.mv] = 0; } else s.ajout = 0;
    };
    const qualite = ecart => Math.max(0, 1 - Math.abs(ecart) / RHA.fen);
    // Une répétition est acquise (q : sa qualité). La dernière ouvre le verrouillage final : la barre doit rester immobile.
    const repetition = (s, q) => {
      const m = HA_MV[s.mv];
      s.qs.push(q); s.dernierQ = q; s.repT = s.t; s.rep++; s.fat = Math.min(1, s.fat + RHA.effortRep);
      if (s.rep < m.reps) return false;
      s.passage = s.qs.reduce((a, b) => a + b, 0) / s.qs.length;
      s.phase = "maintien"; s.tp = 0; s.temps = ""; s.tient = false; s.v = 0; s.y = m.haut;
      s.sens = s.h() < 0.5 ? -1 : 1; s.ph = [s.h() * 6.283, s.h() * 6.283, s.h() * 6.283];
      const k = RHA.coup0 + RHA.coup1 * (1 - s.passage);
      s.x = s.sens * k; s.vx = s.sens * k * instabiliteHalt(s) * 0.6; s.cmd = 0; s.tenu = 0; s.ecart = 0; s.ecartT = 0; s.sous = 0;
      return true;
    };
    // Le joueur appuie : il lance le geste depuis la prise, ou la répétition suivante (flexion du squat, reprise du soulevé de terre).
    function appuiHalt(s, duree) {
      if (s.fini) return false;
      const m = HA_MV[s.mv];
      if (s.phase === "fiche") { if (s.tp < RHA.ficheMin) return false; s.phase = "entree"; s.tp = 0; return true; }   // le chrono de la manche part
      if (s.phase === "prise") {
        if (s.tm >= mancheHalt(duree)) return false;
        s.elan = elanHalt(s.jauge); s.phase = "geste"; s.tp = 0; s.ts = 0; s.tient = true; s.rep = 0; s.qs = []; s.relance = 1; s.tdore = null; s.v = 0; s.tentes++;
        s.temps = m.id === "squat" ? "flexion" : "montee";
        s.fat = Math.min(1, s.fat + RHA.effort * (0.5 + relatifHalt(s)));
        return true;
      }
      if (s.phase !== "geste" || s.tient) return false;
      if (s.temps === "debout") { s.temps = "flexion"; s.ts = 0; s.tdore = null; s.tient = true; return true; }
      // Soulevé de terre : la reprise, sans rythme à tenir. Au sol, elle part tout de suite ; pendant que la barre redescend, elle attend le contact.
      if (s.temps === "sol") { s.relance = 1; s.temps = "montee"; s.ts = 0; s.tdore = null; s.v = 0; s.tient = true; return true; }
      if (s.temps === "pose") { s.tient = true; return true; }
      return false;
    }
    // Le joueur relâche : il verrouille la répétition (développé, soulevé de terre) ou relance sa flexion (squat).
    function relacheHalt(s) {
      if (s.fini || s.phase !== "geste" || !s.tient) return false;
      const m = HA_MV[s.mv]; s.tient = false;
      if (s.temps === "pose") return true;                                   // reprise annulée avant le contact
      if (m.id === "squat") {
        if (s.temps !== "flexion" && s.temps !== "fond") { s.tient = true; return false; }
        if (s.y > m.par + 0.005) { manquer(s, "haut"); return true; }         // pas sous la parallèle : la répétition ne compte pas
        const q = qualite(s.ts - s.tdore); s.qs.push(q); s.dernierQ = q; s.repT = s.t; s.relance = q; s.temps = "montee"; s.ts = 0; s.v = 0;
        return true;
      }
      if (s.temps === "verrou") { repetition(s, qualite(s.ts)) || (s.temps = "pose", s.ts = 0); return true; }
      if (s.temps === "montee") {
        if (s.y < m.haut - RHA.tol) { manquer(s, "tot"); return true; }
        repetition(s, qualite(s.v > 0.05 ? (m.haut - s.y) / s.v / allureHalt(s) : 0)) || (s.temps = "pose", s.ts = 0);
        return true;
      }
      s.tient = true; return false;
    }
    const houleHalt = s => (Math.sin(1.7 * s.t + s.ph[0]) + Math.sin(2.9 * s.t + s.ph[1]) + Math.sin(4.3 * s.t + s.ph[2])) / 3 * (RHA.houle0 + RHA.houle1 * relatifHalt(s) + RHA.houleF * s.fat);
    const instabiliteHalt = s => (RHA.w0 + RHA.w1 * relatifHalt(s)) * HA_MV[s.mv].stab;
    function unPasHalt(s, duree) {
      const dt = HA_PAS, m = HA_MV[s.mv], dm = mancheHalt(duree);
      s.proche = s.phase === "geste" && procheHalt(m, s.y, s.temps);
      const dr = dt * allureHalt(s) * (s.proche ? RHA.focus : 1);
      if (s.phase === "fiche") { s.tp += dt; s.pause += dt; if (s.tp >= RHA.ficheMax) { s.phase = "entree"; s.tp = 0; } return; }   // chrono en pause
      s.t += dt; s.tm += dt; s.tp += dt; s.ts += s.proche ? dt * RHA.focus : dt;
      if (s.tm >= dm + RHA.sursis) { finManche(s); return; }
      s.fat = Math.max(0, s.fat - RHA.repos * dt);
      const ph = s.phase;
      if (ph === "entree") {
        if (s.tm >= dm) { finManche(s); return; }
        if (s.tp >= RHA.entree) { s.phase = "prise"; s.tp = 0; s.jauge = 0; s.y = m.id === "squat" ? m.haut : m.bas; s.v = 0; s.x = s.vx = 0; }
      } else if (ph === "prise") {
        if (s.tm >= dm) { finManche(s); return; }                             // pas de nouvel essai après le chrono de la manche ; un essai lancé va au bout
        s.jauge = jaugeHalt(relatifHalt(s), s.tp);
      } else if (ph === "geste") {
        const tp = s.temps;
        if (tp === "montee") {
          if (monterHalt(s, m, s.charge, forceHalt(s, s.relance), dr)) {
            // Au sommet : le squat est acquis d'office ; le développé et le soulevé de terre attendent que le joueur verrouille.
            if (m.id === "squat") { if (s.rep + 1 >= m.reps) { s.qs.pop(); repetition(s, s.dernierQ); } else { s.rep++; s.fat = Math.min(1, s.fat + RHA.effortRep); s.temps = "debout"; s.ts = 0; } }
            else { s.temps = "verrou"; s.ts = 0; }
          } else if (s.ts > 0.5 && s.v < 0.02) manquer(s, "lourd");
        } else if (tp === "verrou" || tp === "fond") { if (s.ts > tenirHalt(s)) manquer(s, "tard"); }
        else if (tp === "flexion") {
          s.y -= RHA.descente * dr;
          if (s.tdore === null && s.y <= m.par) s.tdore = s.ts;
          if (s.y <= m.fond) { s.y = m.fond; s.temps = "fond"; s.tfond = s.ts; s.ts = 0; s.tdore -= s.tfond; }
        } else if (tp === "pose") {
          s.y -= RHA.pose * RHA.ralenti * dt;
          if (s.y <= m.bas) {
            s.y = m.bas; if (m.bas < 0.5) s.chocs++;
            if (s.tient) { s.relance = 1; s.temps = "montee"; s.ts = 0; s.tdore = null; s.v = 0; } else { s.temps = "sol"; s.ts = 0; }
          }
        }
      } else if (ph === "maintien") {
        s.sous += dt; const w = instabiliteHalt(s) * (1 + RHA.lasse * Math.max(0, s.sous - 3));
        s.vx += (w * w * s.x + RHA.main * Math.max(-1, Math.min(1, s.cmd)) - RHA.frein * s.vx + houleHalt(s) + TERRAIN.pousse(s)) * dt; s.x += s.vx * dt;
        s.ecart += Math.abs(s.x) * dt; s.ecartT += dt;
        if (Math.abs(s.x) >= 1) { manquer(s, "perdu"); return; }
        s.tenu = Math.abs(s.x) < RHA.xok && Math.abs(s.vx) < RHA.vok ? s.tenu + dt : 0;
        if (s.tenu >= m.tenue) {
          s.equilibre = Math.max(0, 1 - s.ecart / s.ecartT / RHA.eqRef);
          const v = [s.elan >= RHA.blancs[0], s.passage >= RHA.blancs[1], s.equilibre >= RHA.blancs[2]], n = v.filter(Boolean).length;
          const style = 0.3 * s.elan + 0.4 * s.passage + 0.3 * s.equilibre;
          // Les combos : la série (barres validées d'affilée) et la suite parfaite (trois voyants blancs d'affilée).
          s.serie++; s.suite = n === 3 ? s.suite + 1 : 0; s.serieMax = Math.max(s.serieMax, s.serie); s.suiteMax = Math.max(s.suiteMax, s.suite);
          s.primeSerie = Math.round(s.charge * RHA.serie * Math.min(s.serie - 1, RHA.seriemax)); s.primeParfait = n === 3 ? RHA.parfait * Math.min(s.suite, RHA.suitemax) : 0;
          // Le combo d'or : les barres d'affilée validées avec au moins un voyant blanc. Il récompense la qualité tenue dans la durée.
          s.chaine = n >= RHA.comboVoyants ? s.chaine + 1 : 0; s.chaineMax = Math.max(s.chaineMax, s.chaine);
          s.primeCombo = Math.round(s.charge * RHA.combo * Math.min(Math.max(0, s.chaine - 1), RHA.combomax));
          s.voyants = v; s.gain = Math.round(s.charge * (1 + RHA.prime * style)) + s.primeSerie + s.primeParfait + s.primeCombo;
          s.points += s.gain; s.valides++; if (n === 3) s.parfaits++; s.records[s.mv] = Math.max(s.records[s.mv], s.charge);
          s.journal.push({ mv: m.id, charge: s.charge, bon: true, gain: s.gain, voyants: n });
          s.ajout = Math.min(ajoutHalt(m, n), m.plein - s.charge); s.manques[s.mv] = 0;
          s.phase = "bon"; s.tp = 0; s.msgT = s.t; s.cmd = 0;
        }
      } else if (ph === "bon" || ph === "rate") {
        // La barre retrouve son appui (affichage) : reposée sur le support après une barre validée (le soulevé de terre, lâché au sol) ;
        // après un essai manqué, elle retombe sur le support, sur les barres de sécurité du squat, ou au sol.
        const appui = m.id === "terre" ? m.bas : ph === "rate" && m.id === "squat" ? m.fond - 0.06 : m.id === "squat" ? m.haut : m.bas;
        if (ph === "bon" && m.id !== "terre") { if (s.tp > 0.45) s.y = Math.max(appui, s.y - 1.4 * dt); }
        else if (!(ph === "bon" && s.tp < 0.45)) { s.v -= RHA.g * 0.9 * dt; s.y += s.v * dt; if (s.y < appui) { s.y = appui; if (s.v < -1.2) { s.v = -s.v * 0.28; s.chocs++; } else s.v = 0; } }
        s.x *= 1 - Math.min(1, 6 * dt); s.vx = 0;
        if (s.tp >= (ph === "bon" ? RHA.bon : RHA.rate)) {
          s.charges[s.mv] += s.ajout; s.essai++; s.charge = s.charges[s.mv];
          if (++s.faites >= RHA.barres || s.tm >= dm) { finManche(s); return; }
          s.phase = "entree"; s.tp = 0; s.y = m.id === "squat" ? m.haut : m.bas; s.v = 0; s.x = 0;
        }
      }
    }
    // Pas fixe : la simulation avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasHalterophilie = (s, dt, duree) => { s.acc += dt; while (s.acc >= HA_PAS && !s.fini) { s.acc -= HA_PAS; unPasHalt(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteHalterophilie = s => RHA.seuils.filter(p => s.points >= p).length;
    const brutHalterophilie = s => Math.min(RHA.plafond, Math.round(s.points));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const HA_H = 500;
    const halterophilie = (el, opt) => {
      const duree = opt.duree || 120, TOT = duree * TERRAIN.temps, { cv, ctx, xDe, liberer } = monter(el, HA_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le total du préparatoire. Trois mouvements de force s'enchaînent, chacun avec sa barre : un développé strict (1 répétition), un squat (2 répétitions) et un soulevé de terre (3 répétitions). Pour chaque barre : appuyez et tenez (doigt, clic ou Espace) quand la jauge d'élan est dans la zone verte ; la barre bouge tant que vous tenez ; relâchez au trait doré pour verrouiller la répétition (au squat, relâchez une fois descendu sous le trait doré, puis appuyez de nouveau pour la répétition suivante ; au soulevé de terre, rappuyez quand la barre touche le sol). Après la dernière répétition, gardez la barre immobile en glissant le doigt ou la souris vers la gauche ou la droite, ou avec les flèches, jusqu'aux trois voyants.");
      const s = creerHalterophilie(opt.graine || 1 + Math.floor(Math.random() * 2e9)), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      const SOL = 430, PX = 132, CX = 180, DZ = 0.61, NUIT = "#0D0228", PEAU = "#F3D2B3", ACIER = "#C9CCDD";
      const ye = m => SOL - m * PX, lerp = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
      let clos = false, minuterie = 0, tv = 0, vuPhase = "", vuRep = -9, shVu = 1.44, vAvant = 0, fl = 0, flv = 0, vuChocs = 0, pied = 30, saut = 0, secousse = -9, eclair = -9, fievre = 0, zoom = 0, vuProche = false;
      const confs = [], gouttes = [];                                                                // confettis, gouttes de sueur
      let doigt = null, gauche = false, droite = false, clavier = false, cmdK = 0, xVu = null, xRef = null;
      const pous = [];                                                                               // la magnésie qui vole
      const confettis = n => { const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: 40 - Math.random() * 50, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const nuage = (x, y, n) => { if (calme) return; for (let i = 0; i < n && pous.length < 60; i++) pous.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 50, vy: -12 - Math.random() * 30, t: 0, r: 2 + Math.random() * 3 }); };
      /* Les commandes : appuyer et tenir pour bouger la barre, relâcher pour verrouiller, puis gauche ou droite pour l'équilibre. */
      const equilibre = () => s.phase === "maintien";
      // L'équilibre se commande en glissant : la poussée suit l'écart entre le doigt et l'endroit où il s'est posé (pour la souris,
      // l'endroit où elle se trouvait au verrouillage final). 70 px de course donnent la poussée entière.
      const viser = e => { xVu = xDe(e); if (equilibre()) { if (xRef === null) xRef = xVu; clavier = false; s.cmd = borne((xVu - xRef) / 70, -1, 1); } };
      const tirer = () => { if (clos) return; const prise = s.phase === "prise"; if (s.phase === "fiche") { if (appuiHalt(s, duree)) vib("ok"); return; } if (appuiHalt(s, duree)) { vib("tic"); if (prise) { const y = ye(s.y) + 4; nuage(CX - 46, y, 4); nuage(CX + 46, y, 4); } } };
      const passer = () => { if (!clos && relacheHalt(s)) vib("tic"); };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {} tirer(); if (e.pointerType !== "mouse") xRef = null; viser(e); };
      const glisse = e => { if (e.pointerType === "mouse" || doigt === e.pointerId) viser(e); };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; passer(); if (e.pointerType !== "mouse" && equilibre() && !clavier) s.cmd = 0; };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIRE = { " ": 1, Spacebar: 1, Enter: 1, ArrowUp: 1 };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIRE) { e.preventDefault(); if (!e.repeat) tirer(); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); gauche = true; clavier = true; }
        else if (e.key === "ArrowRight") { e.preventDefault(); droite = true; clavier = true; }
      };
      const relacheT = e => { if (e.key in TIRE) passer(); else if (e.key === "ArrowLeft") gauche = false; else if (e.key === "ArrowRight") droite = false; };
      const perdu = () => { gauche = droite = false; passer(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      // Les disques d'un côté de la barre (barre de 20 kg) : [rayon, épaisseur, couleur], du plus lourd au plus léger, comme sur un vrai plateau.
      const DISQUES = [[25, 30, 7.5, R], [20, 30, 6.5, B], [15, 30, 5.5, Y], [10, 30, 4.5, G], [5, 15, 4.5, C], [2.5, 12, 3.5, P], [1.25, 9.5, 3, V]];
      const chargement = c => { const l = []; let k = (c - 20) / 2; for (const d of DISQUES) while (k >= d[0] - 0.01) { l.push(d); k -= d[0]; } return l; };
      // Le coude : l'articulation entre deux segments de même longueur l. Des deux positions possibles, celle qui pointe vers
      // l'extérieur (cote : 1 vers la droite de l'écran) et vers le bas : coudes sous la barre au développé et au squat.
      const pli = (ax, ay, bx, by, l, cote) => {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, a = Math.min(d, 2 * l - 0.01) / 2, h = Math.sqrt(Math.max(0, l * l - a * a)), ux = dx / d, uy = dy / d;
        const p = [ax + ux * a - uy * h, ay + uy * a + ux * h], q = [ax + ux * a + uy * h, ay + uy * a - ux * h];
        return p[0] * cote + p[1] * 0.8 >= q[0] * cote + q[1] * 0.8 ? p : q;
      };
      const membre = (pts, large, coul) => { for (const [w, c] of [[large + 4.4, N], [large, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); } };
      // La barre : un fût d'acier qui plie sous la charge (fleche, en px aux extrémités), les disques vus par la tranche, les colliers.
      function barre(x, y, a, fleche) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        for (const [w, c, o] of [[6.4, N, 0], [3.2, ACIER, 0], [0.9, "rgba(255,255,255,.9)", -0.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-145, fleche + o); ctx.quadraticCurveTo(0, -fleche + o, 145, fleche + o); ctx.stroke(); }
        const l = chargement(s.charge);
        for (const k of [-1, 1]) {
          ctx.save(); ctx.translate(k * 86, fleche * 0.3); ctx.rotate(k * fleche / 90);
          trait(ctx, 1.8); ctx.fillStyle = ACIER; ctx.beginPath(); ctx.roundRect(k > 0 ? -5 : 0, -5, 5, 10, 1.5); ctx.fill(); ctx.stroke();        // la butée du manchon
          let u = 0;
          for (const d of l) {
            const x0 = k > 0 ? u : -u - d[2];
            ctx.fillStyle = d[3]; ctx.beginPath(); ctx.roundRect(x0, -d[1], d[2], d[1] * 2, 2.4); ctx.fill(); volume(x0, -d[1], d[2], d[1] * 2, 2.4);   // un cylindre vu par la tranche
            trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(x0, -d[1], d[2], d[1] * 2, 2.4); ctx.stroke();
            u += d[2] + 0.6;
          }
          ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(k > 0 ? u : -u - 6, -6.5, 6, 13, 2); ctx.fill(); ctx.stroke();                  // le collier de serrage
          ctx.restore();
        }
        ctx.restore();
      }
      // L'athlète, de face : charlotte (on ne se refait pas), maillot au logo de l'unité, ceinture de force, genouillères.
      // sx, sy : milieu des épaules ; hx, hy : milieu des hanches ; mains : [[x, y], [x, y]] (gauche, droite) ; mine : calme, effort, joie, dépit.
      function athlete(sx, sy, hx, hy, mains, mine) {
        ctx.fillStyle = "rgba(13,2,40,.2)"; ctx.beginPath(); ctx.ellipse(CX, SOL + 4, 52, 6, 0, 0, 6.3); ctx.fill();
        for (const k of [-1, 1]) {                                                                   // les jambes : cuisse, genou tourné vers l'extérieur, mollet
          // Cuisse et mollet gardent leur longueur : le genou qui plie s'ouvre vers l'extérieur.
          const ax = hx + k * 13, px = CX + k * pied, flex = borne(1 - (SOL - 5 - hy) / 118, 0, 1), l1 = 58 * (1 - 0.1 * flex), l2 = 61 * (1 - 0.06 * flex), dx = px - ax, dy = SOL - 5 - hy, dd = Math.max(1, Math.hypot(dx, dy)), aa = borne((l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), -l1, l1), hg = Math.sqrt(Math.max(0, l1 * l1 - aa * aa)), g = [ax + dx / dd * aa + k * dy / dd * hg, hy + dy / dd * aa - k * dx / dd * hg], sp = SOL - saut;
          membre([g, [px, sp - 5]], 9.5, PEAU);
          membre([[ax, hy], g], 9.5 + 3 * flex, PEAU);
          membre([[ax, hy], [lerp(ax, g[0], 0.6), lerp(hy, g[1], 0.6)]], 11.5 + 3 * flex, N);        // le cuissard
          trait(ctx, 1.8); ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(g[0] - 6.5, g[1] - 5.5, 13, 11, 4.5); ctx.fill(); ctx.stroke();   // la genouillère
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(px - 9 + k * 3, sp - 9, 18, 9.5, [4, 4, 2, 2]); ctx.fill(); ctx.stroke();   // la chaussure, talon de bois
          ctx.fillStyle = N; ctx.fillRect(px - 9 + k * 3, sp - 2.2, 18, 2.2);
        }
        // Le buste : maillot, ceinture.
        trait(ctx, 2.4); ctx.fillStyle = V;
        ctx.beginPath(); ctx.moveTo(sx - 25, sy); ctx.quadraticCurveTo(sx, sy - 5, sx + 25, sy); ctx.lineTo(hx + 19, hy + 5); ctx.lineTo(hx - 19, hy + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        const haut = hy - sy;
        if (haut > 34 && logo.complete && logo.naturalWidth) ctx.drawImage(logo, sx - 9, sy + haut * 0.2, 18, 18);
        ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(lerp(sx, hx, 0.82) - 20.5, lerp(sy, hy, 0.82) - 4.5, 41, 10, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.fillRect(lerp(sx, hx, 0.82) - 3.5, lerp(sy, hy, 0.82) - 2.5, 7, 6);
        // La tête.
        const tx = sx, ty = sy - 21;
        ctx.fillStyle = PEAU; ctx.beginPath(); ctx.roundRect(tx - 5, ty + 8, 10, 12, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 13.5, 0, 6.3); ctx.fill(); ctx.stroke();
        if (mine === "effort") { ctx.fillStyle = "rgba(236,119,57," + (0.3 + 0.45 * s.fat) + ")";   // les joues rougissent avec la fatigue
          for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + k * 7.5, ty + 3.5, 3.6, 0, 6.3); ctx.fill(); } }
        ctx.fillStyle = B; ctx.beginPath(); ctx.arc(tx, ty, 13.5, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(tx, ty - 9, tx - 13.3, ty - 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; trait(ctx, 1.8);
        if (mine === "effort") { for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx + k * 2.6, ty - 1.2); ctx.lineTo(tx + k * 7.6, ty - 3); ctx.stroke(); } ctx.beginPath(); ctx.roundRect(tx - 4, ty + 4.6, 8, 4.4, 1.6); ctx.fill(); }
        else {
          for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + k * 5, ty - 1, 1.7, 0, 6.3); ctx.fill(); }
          ctx.beginPath();
          if (mine === "joie") ctx.arc(tx, ty + 3.6, 5, 0.15 * Math.PI, 0.85 * Math.PI); else if (mine === "depit") ctx.arc(tx, ty + 9.4, 4, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(tx - 3, ty + 6); ctx.lineTo(tx + 3, ty + 6); }
          ctx.stroke();
        }
        // Les bras : épaule, coude tourné vers l'extérieur, main.
        for (const k of [-1, 1]) { const ax = sx + k * 24, m = mains[k < 0 ? 0 : 1]; membre([[ax, sy + 3], pli(ax, sy + 3, m[0], m[1], 42, k), m], 7, PEAU); }
      }
      const main = m => { trait(ctx, 2); ctx.fillStyle = "#FBF3E4"; ctx.beginPath(); ctx.arc(m[0], m[1], 5.6, 0, 6.3); ctx.fill(); ctx.stroke(); };   // la main, blanche de magnésie
      // Le gymnase est vu en perspective : tout file vers le point de fuite (FX, FY), à hauteur de poitrine de l'athlète.
      // Les rangs du public : [hauteur des têtes, échelle], du fond (petit, serré, dans la pénombre) vers le plateau.
      const FX = CX, FY = 275, RANGS = [[274, 0.8], [293, 0.86], [314, 0.92], [337, 0.98], [362, 1.04]];
      const suite = g => { let a = g; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      // Le public, tiré une fois pour toutes : cinq rangs de collègues dans les gradins, dont certains ont gardé leur charlotte.
      const PUBLIC = (() => {
        const h = suite(77), l = [];
        const T = ["#5B4A9C", "#7A63C9", "#3E9B76", "#C96A3A", "#B98FB0", "#6FA3C4", "#C9B657", "#8C8A9E", "#D8402B", "#E9E3F5"], PE = ["#F3D2B3", "#E2B48F", "#C8946B", "#8E5F42", "#F6DFC8"], CH = ["#2A1A55", "#3B2412", "#5A3A1E", "#1A1030", "#8A6A3A", "#B9B4C9"];
        for (let r = 0; r < 5; r++) for (let i = -2; i < 18; i++) {
          const k = RANGS[r][1], q = { x: FX + (-6 + i * 24.6 + (r % 2 ? 12 : 0) + (h() - 0.5) * 6 - FX) * k, y: RANGS[r][0] + (h() - 0.5) * 4 * k, k, c: T[Math.floor(h() * T.length)], p: PE[Math.floor(h() * PE.length)], ch: h() < 0.3, cv: CH[Math.floor(h() * CH.length)], ph: h() * 6.3, r };
          if (q.x > -11 && q.x < W + 11) l.push(q);
        }
        return l;
      })();
      // Les vitres de la verrière, en retrait dans l'épaisseur du mur : plus la fenêtre est loin du centre, plus on voit son embrasure.
      const VITRES = [0, 1, 2, 3, 4, 5].map(i => 11.5 + i * 58.6 + (FX - (32.5 + i * 58.6)) * 0.03), VY = 139;
      const degrade = (g, x0, y0, x1, y1, ...p) => { const d = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const halo = (g, x, y, r0, r1, ...p) => { const d = g.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < p.length; i += 2) d.addColorStop(p[i], p[i + 1]); return d; };
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 3; c.height = h * 3; const g = c.getContext("2d"); g.scale(3, 3); return [c, g]; };
      // Le volume : un reflet d'un côté, une ombre de l'autre, posés sur une forme déjà peinte (de haut en bas, ou de gauche à droite pour un tube debout).
      const volume = (x, y, l, h, r, debout) => {
        ctx.fillStyle = debout ? degrade(ctx, x, 0, x + l, 0, 0, "rgba(255,255,255,.08)", 0.28, "rgba(255,255,255,.5)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.36)") : degrade(ctx, 0, y, 0, y + h, 0, "rgba(255,255,255,.08)", 0.28, "rgba(255,255,255,.5)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.36)");
        ctx.beginPath(); ctx.roundRect(x, y, l, h, r || 0); ctx.fill();
      };
      // Chaque spectateur est peint une fois, en volume, sur une planche (une case de 30 x 46 chacun) : il ne reste qu'à le poser à chaque image.
      const peindrePublic = () => {
        const [c, g] = calque(300, 46 * Math.ceil(PUBLIC.length / 10));
        PUBLIC.forEach((q, i) => {
          const k = q.k, x = (i % 10) * 30 + 15, y = Math.floor(i / 10) * 46 + 11;                   // le centre de la tête
          g.save(); g.beginPath(); g.rect(x - 15, y - 11, 30, 46); g.clip();
          const corps = () => { g.beginPath(); g.moveTo(x - 10 * k, y + 36 * k); g.lineTo(x - 10 * k, y + 14 * k); g.quadraticCurveTo(x - 10 * k, y + 6.6 * k, x - 3 * k, y + 6 * k); g.lineTo(x + 3 * k, y + 6 * k); g.quadraticCurveTo(x + 10 * k, y + 6.6 * k, x + 10 * k, y + 14 * k); g.lineTo(x + 10 * k, y + 36 * k); g.closePath(); };
          g.fillStyle = q.c; corps(); g.fill();
          g.fillStyle = degrade(g, 0, y + 6 * k, 0, y + 34 * k, 0, "rgba(255,255,255,.2)", 0.2, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.6)"); corps(); g.fill();
          g.fillStyle = degrade(g, x - 10 * k, 0, x + 10 * k, 0, 0, "rgba(13,2,40,.3)", 0.3, "rgba(13,2,40,0)", 0.7, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); corps(); g.fill();
          g.fillStyle = "rgba(13,2,40,.35)"; g.beginPath(); g.ellipse(x, y + 7.4 * k, 5.4 * k, 2.6 * k, 0, 0, 6.3); g.fill();          // l'ombre du menton
          g.fillStyle = q.p; g.beginPath(); g.arc(x, y, 7.2 * k, 0, 6.3); g.fill();
          g.fillStyle = halo(g, x - 2.2 * k, y - 2.4 * k, 0.6 * k, 8.6 * k, 0, "rgba(255,255,255,.34)", 0.45, "rgba(255,255,255,0)", 1, "rgba(70,20,60,.45)"); g.fill();
          g.fillStyle = q.ch ? B : q.cv; g.beginPath(); g.arc(x, y - 0.6 * k, 7.5 * k, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
          g.strokeStyle = q.ch ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.2)"; g.lineWidth = 1.1 * k; g.lineCap = "round"; g.beginPath(); g.arc(x, y - 0.6 * k, 5.6 * k, Math.PI * 1.2, Math.PI * 1.48); g.stroke();
          if (q.r) { g.fillStyle = "rgba(20,5,50,.78)"; for (const u of [-1, 1]) { g.beginPath(); g.arc(x + u * 2.7 * k, y + 1.3 * k, 0.8 * k, 0, 6.3); g.fill(); } }
          g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(20,7,66," + (0.46 - q.r * 0.09) + ")"; g.fillRect(x - 15, y - 11, 30, 46);   // les rangs du fond dans la pénombre
          g.restore();
        });
        return c;
      };
      // Le fond fixe, peint une fois pour toutes sur un calque : charpente, murs, verrière sur la neige, gradins, balustrade, parquet et plateau.
      const BAND = [[4, 112, C, "", O], [124, 112, Y, "", N], [244, 112, B, "", N]];
      const peindreFond = () => {
        const [c, g] = calque(W, HA_H), h = suite(2026), d = (...p) => degrade(g, ...p);
        const quad = (coul, ...p) => { g.fillStyle = coul; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
        const ligne = (coul, w, ...p) => { g.strokeStyle = coul; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
        // Le plafond : les pannes filent vers le point de fuite, les fermes traversent la salle de plus en plus près de nous.
        g.fillStyle = d(0, 39, 0, 124, 0, "#07011C", 1, "#1B0B50"); g.fillRect(0, 0, W, 124);
        const KP = (FY - 39) / (FY - 124), fx = (x, k) => FX + (x - FX) * k;
        for (let x = 0; x <= W; x += 60) { quad("#2A1B6C", x - 2, 124, x + 2, 124, fx(x + 2, KP), 39, fx(x - 2, KP), 39); ligne("rgba(170,150,255,.3)", 0.7, x - 2, 124, fx(x - 2, KP), 39); }
        for (const k of [1.14, 1.3, 1.5]) { const y = FY - (FY - 124) * k; g.fillStyle = d(0, y - 2 * k, 0, y + 2 * k, 0, "#150847", 0.7, "#34257E", 1, "#5A48B0"); g.fillRect(0, y - 2 * k, W, 4 * k); for (let x = -30; x < W + 30; x += 15 * k) ligne("rgba(7,1,28,.5)", 0.6 * k, x, y - 2 * k, x + 7.5 * k, y + 2 * k, x + 15 * k, y - 2 * k); }
        // Le mur du fond : plus clair vers le bas, plus sombre dans les angles, une corniche qui porte son ombre.
        g.fillStyle = d(0, 124, 0, 258, 0, "#1A0A50", 0.55, "#2C1A7C", 1, "#35228E"); g.fillRect(0, 124, W, 136);
        g.fillStyle = d(0, 0, W, 0, 0, "rgba(7,1,28,.55)", 0.22, "rgba(7,1,28,0)", 0.78, "rgba(7,1,28,0)", 1, "rgba(7,1,28,.55)"); g.fillRect(0, 39, W, 221);
        g.fillStyle = d(0, 121, 0, 128, 0, "#7A69D2", 0.4, "#4C3BA8", 1, "#2A1A72"); g.fillRect(0, 121, W, 7);
        g.fillStyle = d(0, 128, 0, 140, 0, "rgba(7,1,28,.6)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 128, W, 12);
        // La verrière : six hautes fenêtres en retrait dans l'épaisseur du mur. Derrière la vitre, la nuit, la lune, les sapins sous la neige.
        const SAPINS = []; for (let x = -4; x < W + 6; x += 7 + h() * 9) SAPINS.push([x, 234 + h() * 5, 7 + h() * 13]);
        for (let i = 0; i < 6; i++) {
          const x = 7 + i * 58.6, vx = VITRES[i], aGauche = vx - x > 4.5;
          g.save(); g.beginPath(); g.roundRect(x, 132, 51, 110, [14, 14, 0, 0]); g.clip();
          g.fillStyle = d(x, 0, x + 51, 0, 0, aGauche ? "#5545B4" : "#241466", 1, aGauche ? "#241466" : "#5545B4"); g.fillRect(x, 132, 51, 110);      // l'embrasure, éclairée par la salle
          g.fillStyle = d(0, 132, 0, 152, 0, "rgba(7,1,28,.75)", 1, "rgba(7,1,28,0)"); g.fillRect(x, 132, 51, 20);
          g.save(); g.beginPath(); g.roundRect(vx, VY, 42, 106, [11, 11, 0, 0]); g.clip();
          g.fillStyle = d(0, VY, 0, 244, 0, "#16245C", 0.55, "#34549C", 1, "#86A4DA"); g.fillRect(vx, VY, 42, 106);
          g.fillStyle = "rgba(255,255,255,.75)"; for (let n = 0; n < 5; n++) g.fillRect(vx + 3 + h() * 36, VY + 6 + h() * 46, 0.7, 0.7);                    // quelques étoiles
          if (i === 4) { g.fillStyle = halo(g, vx + 29, VY + 24, 3, 24, 0, "rgba(255,250,220,.5)", 1, "rgba(255,250,220,0)"); g.fillRect(vx, VY, 42, 60); g.fillStyle = "#F6F1D8"; g.beginPath(); g.arc(vx + 29, VY + 24, 6, 0, 6.3); g.fill(); g.fillStyle = "rgba(160,160,190,.45)"; g.beginPath(); g.arc(vx + 27, VY + 22.5, 1.5, 0, 6.3); g.arc(vx + 31.5, VY + 26.5, 1, 0, 6.3); g.fill(); }
          g.fillStyle = "#93A9D8"; g.beginPath(); g.ellipse(FX + 30, 270, 330, 38, 0, 0, 6.3); g.fill();                                              // la colline sous la neige
          for (const [sx, sy, sh] of SAPINS) { quad("#1C2F62", sx - sh * 0.3, sy, sx + sh * 0.3, sy, sx, sy - sh); quad("rgba(233,238,248,.55)", sx - sh * 0.12, sy - sh * 0.62, sx + sh * 0.12, sy - sh * 0.62, sx, sy - sh); }
          g.fillStyle = "#E9EEF8"; g.beginPath(); g.ellipse(vx + 21, 245, 28, 5 + i % 2 * 2, 0, 0, 6.3); g.fill();                                     // la neige sur l'appui
          quad("rgba(255,255,255,.075)", vx + 24, VY, vx + 35, VY, vx + 5, VY + 106, vx - 6, VY + 106); quad("rgba(255,255,255,.05)", vx + 39, VY, vx + 43, VY, vx + 13, VY + 106, vx + 9, VY + 106);   // les reflets de la salle sur la vitre
          g.fillStyle = d(vx, 0, vx + 42, 0, 0, aGauche ? "rgba(7,1,28,.5)" : "rgba(7,1,28,0)", 0.18, "rgba(7,1,28,0)", 0.82, "rgba(7,1,28,0)", 1, aGauche ? "rgba(7,1,28,0)" : "rgba(7,1,28,.5)"); g.fillRect(vx, VY, 42, 106);   // l'ombre de l'embrasure
          g.restore();
          ligne("#120538", 2.6, vx + 21, VY, vx + 21, 242); ligne("#120538", 2.6, vx, 191, vx + 42, 191); ligne("rgba(140,122,230,.75)", 0.7, vx + 20, VY + 1, vx + 20, 242); ligne("rgba(140,122,230,.75)", 0.7, vx, 190, vx + 42, 190);
          g.strokeStyle = "#120538"; g.lineWidth = 2.2; g.beginPath(); g.roundRect(vx, VY, 42, 106, [11, 11, 0, 0]); g.stroke();
          g.restore();
          g.strokeStyle = "#6453C0"; g.lineWidth = 1.3; g.beginPath(); g.roundRect(x, 132, 51, 110, [14, 14, 0, 0]); g.stroke();
        }
        // L'appui qui court sous la verrière : sa tranche éclairée, son dessous dans l'ombre.
        g.fillStyle = "#130645"; g.fillRect(0, 250, W, 136);
        g.fillStyle = d(0, 242, 0, 250, 0, "#8676DC", 0.22, "#5445B0", 1, "#33238A"); g.fillRect(0, 242, W, 8);
        // Les gradins : une marche par rang, le nez de marche accroche la lumière.
        RANGS.forEach(([y, k], r) => { const y0 = y + 13 * k, y1 = r < 4 ? RANGS[r + 1][0] + 13 * RANGS[r + 1][1] : 386; g.fillStyle = d(0, y0, 0, y1, 0, "#2E1D78", 0.25, "#1C0C56", 1, "#0E033A"); g.fillRect(0, y0, W, y1 - y0); ligne("rgba(170,150,255,.3)", 0.8, 0, y0, W, y0); });
        g.fillStyle = d(0, 250, 0, 266, 0, "rgba(7,1,28,.8)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 250, W, 16);
        // Le tableau lumineux est suspendu à la charpente : ses câbles, et son ombre sur le mur.
        ligne("#8C8A9E", 0.9, 100, 39, 100, 66); ligne("#8C8A9E", 0.9, 260, 39, 260, 66);
        g.save(); g.shadowColor = "rgba(3,0,16,.8)"; g.shadowBlur = 30; g.shadowOffsetY = 18; g.fillStyle = "#0D0228"; g.beginPath(); g.roundRect(76, 68, 208, 44, 9); g.fill(); g.restore();
        // Les rampes de projecteurs, pendues à la ferme : boîtier, lentilles, halo.
        for (const k of [-1, 1]) {
          const x = CX + k * 142;
          ligne("#55516F", 1.4, x - 15, 60, x - 15, 73); ligne("#55516F", 1.4, x + 15, 60, x + 15, 73);
          g.fillStyle = d(0, 72, 0, 86, 0, "#4A4468", 0.3, "#1D1638", 1, "#05010F"); g.beginPath(); g.roundRect(x - 24, 72, 48, 14, 5); g.fill(); ligne("rgba(255,255,255,.28)", 0.7, x - 20, 72.8, x + 20, 72.8);
          for (const u of [-13, 0, 13]) { g.fillStyle = halo(g, x + u, 79, 2, 11, 0, "rgba(255,240,190,.6)", 1, "rgba(255,240,190,0)"); g.beginPath(); g.arc(x + u, 79, 11, 0, 6.3); g.fill(); g.fillStyle = halo(g, x + u - 0.8, 78.2, 0.3, 4.2, 0, "#FFFFFF", 0.55, "#FFF1B8", 1, "#D9A93A"); g.beginPath(); g.arc(x + u, 79, 3.8, 0, 6.3); g.fill(); }
        }
        // La guirlande de fanions : chaque fanion a son pli.
        g.strokeStyle = "rgba(255,251,242,.6)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 44); g.quadraticCurveTo(90, 60, 180, 47); g.quadraticCurveTo(270, 60, 360, 44); g.stroke();
        const F = [Y, O, P, V, B, G];
        for (let i = 0; i < 14; i++) { const x = 13 + i * 25.7, y = 45.5 + Math.sin((x % 180) / 180 * Math.PI) * 7; quad(F[i % 6], x - 6.5, y, x + 6.5, y, x, y + 13); quad("rgba(13,2,40,.22)", x + 1, y, x + 6.5, y, x, y + 13); quad("rgba(255,255,255,.22)", x - 6.5, y, x - 3.5, y, x, y + 13); }
        // La balustrade : la lisse ronde, le panneau, les banderoles et leur reflet.
        g.fillStyle = d(0, 386, 0, 416, 0, "#0A0122", 1, "#1D0E52"); g.fillRect(0, 386, W, 30);
        g.fillStyle = d(0, 381, 0, 388, 0, "#9C8CEC", 0.35, "#5445B0", 1, "#1B0B50"); g.fillRect(0, 381, W, 7);
        for (const [x, l, fond] of BAND) {
          g.fillStyle = fond; g.beginPath(); g.roundRect(x, 390, l, 21, 3); g.fill();
          g.fillStyle = d(0, 390, 0, 411, 0, "rgba(255,255,255,.42)", 0.4, "rgba(255,255,255,0)", 0.7, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); g.fill();
          g.fillStyle = "rgba(13,2,40,.45)"; for (const [u, v] of [[3, 3], [l - 3, 3], [3, 18], [l - 3, 18]]) { g.beginPath(); g.arc(x + u, 390 + v, 0.9, 0, 6.3); g.fill(); }           // les œillets
        }
        // Le parquet du gymnase : les lames filent vers le point de fuite, la balustrade y porte son ombre.
        g.fillStyle = d(0, 416, 0, HA_H, 0, "#8F82C4", 0.3, "#C6BDE2", 1, "#DAD3EC"); g.fillRect(0, 416, W, HA_H - 416);
        for (let x = -300; x <= 660; x += 24) ligne("rgba(38,7,109,.16)", 0.6, fx(x, (416 - FY) / (HA_H - FY)), 416, x, HA_H);
        g.fillStyle = d(0, 416, 0, 424, 0, "rgba(7,1,28,.6)", 1, "rgba(7,1,28,0)"); g.fillRect(0, 416, W, 8);
        // Le plateau, en volume : caoutchouc granuleux là où retombent les disques, bois verni au centre, une tranche épaisse.
        const Y0 = SOL - 9, Y1 = SOL + 13, prof = (x, y) => fx(x, (y - FY) / (Y1 - FY));               // x sur le bord avant -> x à la profondeur y
        g.save(); g.shadowColor = "rgba(3,0,16,.75)"; g.shadowBlur = 24; g.shadowOffsetY = 12; quad("#3A2B78", 26, Y0, 334, Y0, 356, Y1 + 8, 4, Y1 + 8); g.restore();
        g.save(); g.beginPath(); g.moveTo(26, Y0); g.lineTo(334, Y0); g.lineTo(356, Y1); g.lineTo(4, Y1); g.closePath(); g.clip();
        g.fillStyle = d(0, Y0, 0, Y1, 0, "#33246E", 1, "#5B4DA6"); g.fillRect(0, Y0, W, 22);
        for (let n = 0; n < 420; n++) { const y = Y0 + h() * 22; g.fillStyle = h() < 0.5 ? "rgba(255,255,255,.16)" : "rgba(7,1,28,.3)"; g.fillRect(4 + h() * 352, y, 0.5 + (y - Y0) / 40, 0.45); }
        for (const x of [49, 311]) ligne("rgba(7,1,28,.5)", 0.7, prof(x, Y0), Y0, x, Y1);
        ligne("rgba(7,1,28,.45)", 0.6, 0, Y0 + 9, W, Y0 + 9);
        g.restore();
        g.save(); g.beginPath(); g.moveTo(104, Y0); g.lineTo(256, Y0); g.lineTo(266, Y1); g.lineTo(94, Y1); g.closePath(); g.clip();
        g.fillStyle = d(0, Y0, 0, Y1, 0, "#C79C62", 1, "#F3D7A6"); g.fillRect(90, Y0, 180, 22);
        for (let n = 0; n < 8; n++) { const x0 = 94 + 21.5 * n, x1 = x0 + 21.5; if (n % 2) quad("rgba(150,92,36,.13)", prof(x0, Y0), Y0, prof(x1, Y0), Y0, x1, Y1, x0, Y1); ligne("rgba(110,64,20,.5)", 0.6, prof(x0, Y0), Y0, x0, Y1); const y = Y0 + 3 + h() * 16; ligne("rgba(110,64,20,.5)", 0.6, prof(x0, y), y, prof(x1, y), y); }
        for (let n = 0; n < 90; n++) { const x = 94 + h() * 172, y = Y0 + h() * 18, l = 2 + h() * 5; ligne("rgba(110,64,20,.24)", 0.35, prof(x, y), y, prof(x, y + l), y + l); }
        g.save(); g.translate(CX, Y1 - 6); g.scale(1, 0.11); g.fillStyle = halo(g, 0, 0, 4, 84, 0, "rgba(255,255,255,.5)", 1, "rgba(255,255,255,0)"); g.beginPath(); g.arc(0, 0, 84, 0, 6.3); g.fill(); g.restore();   // le vernis
        for (const x of [CX - 30, CX + 30]) { g.save(); g.translate(x, SOL + 2); g.scale(1, 0.3); g.fillStyle = halo(g, 0, 0, 1, 13, 0, "rgba(255,255,255,.5)", 1, "rgba(255,255,255,0)"); g.beginPath(); g.arc(0, 0, 13, 0, 6.3); g.fill(); g.restore(); }   // la magnésie, là où se posent les pieds
        g.restore();
        g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.1; g.lineJoin = "round"; g.beginPath(); g.moveTo(104, Y0); g.lineTo(94, Y1); g.moveTo(256, Y0); g.lineTo(266, Y1); g.stroke();
        g.fillStyle = d(0, Y1, 0, Y1 + 8, 0, "#3D2E90", 1, "#100438"); g.fillRect(4, Y1, 352, 8);
        g.fillStyle = d(0, Y1, 0, Y1 + 8, 0, "#C0915A", 1, "#6E4A26"); g.fillRect(94, Y1, 172, 8);
        for (const x of [49, 94, 266, 311]) ligne("rgba(7,1,28,.55)", 0.7, x, Y1, x, Y1 + 8);
        ligne("rgba(255,255,255,.5)", 0.8, 5, Y1 + 0.9, 355, Y1 + 0.9);
        trait(g, 2); g.beginPath(); g.moveTo(26, Y0); g.lineTo(334, Y0); g.lineTo(356, Y1); g.lineTo(356, Y1 + 8); g.lineTo(4, Y1 + 8); g.lineTo(4, Y1); g.closePath(); g.stroke();
        return c;
      };
      let fond = null, planche = null;
      // Le décor : un gymnase un soir de décembre. Sur le fond peint, ce qui bouge : la neige, le public, les faisceaux, les ombres, le matériel.
      function decor() {
        if (!fond) { fond = peindreFond(); planche = peindrePublic(); }
        ctx.drawImage(fond, 0, 0, W, HA_H);
        // La neige qui tombe derrière les vitres.
        for (let i = 0; i < 6; i++) {
          const x = VITRES[i];
          ctx.save(); ctx.beginPath(); ctx.roundRect(x, VY, 42, 242 - VY, [11, 11, 0, 0]); ctx.clip(); ctx.fillStyle = "rgba(255,255,255,.8)";
          for (let n = 0; n < 5; n++) { const u = (i * 5 + n) * 0.618 % 1, v = ((i * 3 + n * 7) * 0.377 + (calme ? 0 : tv * (0.05 + 0.03 * (n % 3)))) % 1; ctx.beginPath(); ctx.arc(x + 3 + u * 36 + (calme ? 0 : Math.sin(tv * 0.8 + n + i) * 3), VY + v * 106, 1 + n % 2 * 0.6, 0, 6.3); ctx.fill(); }
          ctx.restore();
        }
        // Le public. Après une barre validée, tout le monde se lève.
        const fete = s.phase === "bon" && !calme ? Math.min(1, s.tp * 4) : 0, houle = calme ? 0 : fievre;
        PUBLIC.forEach((q, i) => {
          // La fièvre de la série : le public ondule de plus en plus, et se lève tout à fait pour une barre validée.
          const k = q.k, y = q.y - (fete ? Math.abs(Math.sin(tv * 9 + q.ph)) * 5 * fete : houle ? Math.max(0, Math.sin(tv * 5 + q.ph + q.x * 0.03)) * 3 * houle : 0) * k, vu = Math.min(46, 381.5 - (y - 11));
          if (fete) { ctx.strokeStyle = q.c; ctx.lineWidth = 3.6 * k; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(q.x - 8 * k, y + 10 * k); ctx.lineTo(q.x - 12 * k, y - 6 * k); ctx.moveTo(q.x + 8 * k, y + 10 * k); ctx.lineTo(q.x + 12 * k, y - 6 * k); ctx.stroke(); }
          ctx.drawImage(planche, (i % 10) * 90, Math.floor(i / 10) * 138, 90, vu * 3, q.x - 15, y - 11, 30, vu);
        });
        // Les faisceaux des projecteurs traversent la salle jusqu'au plateau, où ils font une flaque de lumière : plus vifs avec la série.
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const feu = 0.1 + 0.12 * fievre;
        for (const k of [-1, 1]) {
          const x = CX + k * 142;
          ctx.fillStyle = degrade(ctx, x, 86, CX + k * 20, SOL + 10, 0, "rgba(255,236,170," + feu * 1.7 + ")", 0.45, "rgba(255,236,170," + feu * 0.6 + ")", 1, "rgba(255,236,170," + feu * 0.15 + ")");
          ctx.beginPath(); ctx.moveTo(x - 20, 86); ctx.lineTo(x + 20, 86); ctx.lineTo(CX + k * 20 + 95, SOL + 10); ctx.lineTo(CX + k * 20 - 95, SOL + 10); ctx.closePath(); ctx.fill();
        }
        ctx.translate(CX, SOL + 3); ctx.scale(1, 0.12); ctx.fillStyle = halo(ctx, 0, 0, 10, 130, 0, "rgba(255,236,170," + (feu + 0.08) + ")", 1, "rgba(255,236,170,0)"); ctx.beginPath(); ctx.arc(0, 0, 130, 0, 6.3); ctx.fill();
        ctx.restore();
        // Les banderoles : le nom du mouvement en cours à gauche et au centre, la charge de la barre qui défile à droite, là où les jambes de l'athlète ne la cachent pas ; le logo de l'unité entre elles.
        const m = mouvementHalt(s), annonce = "BARRE : " + String(s.charge).replace(".", ",") + " KG   \u00b7   ";
        for (const [x, l, , , coul] of [BAND[0], BAND[1]]) texte(ctx, m.court, x + l / 2, 401, 10.5, coul);
        ctx.save(); ctx.beginPath(); ctx.rect(253, 390, 103, 21); ctx.clip();
        if (calme) texte(ctx, String(s.charge).replace(".", ",") + " KG", 304, 401, 10.5, N);
        else { texte(ctx, "", 0, 0, 10.5, N); const la = ctx.measureText(annonce).width; for (let x = 253 - tv * 26 % la; x < 356; x += la) texte(ctx, annonce, x, 401, 10.5, N, "left"); }
        ctx.restore();
        if (logo.complete && logo.naturalWidth) for (const x of [120, 240]) { ctx.fillStyle = "rgba(7,1,28,.45)"; ctx.beginPath(); ctx.arc(x, 402, 12.6, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 400.5, 12, 0, 6.3); ctx.fill(); ctx.drawImage(logo, x - 11, 389.5, 22, 22); }
        // Les ombres portées sur le plateau : celle des disques se resserre et fonce quand la barre descend.
        const hb = borne(s.y / 2, 0, 1), xb = CX + (s.phase === "maintien" ? s.x * 13 : 0);
        for (const k of [-1, 1]) for (const [e, a] of [[1.35, 0.14], [1, 0.2]]) { ctx.fillStyle = "rgba(7,1,28," + a * (1.5 - hb) + ")"; ctx.beginPath(); ctx.ellipse(xb + k * 104, SOL + 6, (20 + 12 * hb) * e, (3.2 + 1.6 * hb) * e, 0, 0, 6.3); ctx.fill(); }
        // Le support de barre, pour le développé et le squat : deux montants d'acier, les crochets à hauteur d'épaules, les barres de sécurité du squat.
        if (m.id !== "terre") for (const k of [-1, 1]) {
          const x = CX + k * 73, yc = ye(m.id === "squat" ? m.haut : m.bas);
          ctx.fillStyle = "rgba(7,1,28,.3)"; ctx.beginPath(); ctx.ellipse(x + 2, SOL + 3.5, 19, 3.2, 0, 0, 6.3); ctx.fill();
          trait(ctx, 2); ctx.fillStyle = "#6E6A8C"; ctx.beginPath(); ctx.moveTo(x - 11, SOL - 4); ctx.lineTo(x + 11, SOL - 4); ctx.lineTo(x + 14, SOL + 3); ctx.lineTo(x - 14, SOL + 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = degrade(ctx, 0, SOL - 4, 0, SOL + 3, 0, "rgba(255,255,255,.4)", 1, "rgba(13,2,40,.25)"); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(x - 4, yc - 26, 8, SOL - yc + 24, 2); ctx.fill(); volume(x - 4, yc - 26, 8, SOL - yc + 24, 2, true);
          trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x - 4, yc - 26, 8, SOL - yc + 24, 2); ctx.stroke();
          ctx.fillStyle = "rgba(13,2,40,.55)"; for (let y = yc - 18; y < SOL - 10; y += 11) { ctx.beginPath(); ctx.arc(x, y + 1.2, 1.3, 0, 6.3); ctx.fill(); }          // les trous de réglage
          for (const [a, b, l, h, r] of [[x - 7, yc + 4, 14, 7, 2], [x + (k > 0 ? 3 : -7), yc - 5, 4, 10, 1.5]]) { ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(a, b, l, h, r); ctx.fill(); volume(a, b, l, h, r); trait(ctx, 2); ctx.beginPath(); ctx.roundRect(a, b, l, h, r); ctx.stroke(); }   // le crochet
          if (m.id === "squat") { const ys = ye(m.fond - 0.06) + 4; ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(x - 16, ys, 32, 6, 2.5); ctx.fill(); volume(x - 16, ys, 32, 6, 2.5); trait(ctx, 2); ctx.beginPath(); ctx.roundRect(x - 16, ys, 32, 6, 2.5); ctx.stroke(); }
        }
        // La toise est une seringue géante, embout en bas : son corps de verre gradué mesure la hauteur de la barre, son piston la suit.
        // Le trait doré du mouvement (le verrouillage, ou la parallèle du squat) y est marqué.
        const ys = ye(2.02), hs = 2.02 * PX - 12;
        trait(ctx, 1.8); ctx.fillStyle = "#8C8A9E"; ctx.beginPath(); ctx.roundRect(10, ys + hs, 5, 9, 1.5); ctx.fill(); ctx.stroke(); ctx.fillRect(11.8, ys + hs + 9, 1.4, 6);      // l'embout et l'aiguille
        ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.beginPath(); ctx.roundRect(4, ys, 17, hs, 4); ctx.fill();
        const yp = ye(Math.min(2, Math.max(0.1, s.y)));
        ctx.fillStyle = "rgba(143,199,232,.5)"; ctx.fillRect(5.5, yp, 14, ys + hs - yp - 1.5);                                                                    // le liquide, jusqu'à la barre
        ctx.fillStyle = N; ctx.fillRect(5, yp - 2, 15, 4); ctx.fillRect(11.2, ys - 13, 2.6, yp - ys + 12); ctx.beginPath(); ctx.roundRect(6, ys - 16, 13, 4, 2); ctx.fill();   // le piston et sa tige
        ctx.fillStyle = "rgba(38,7,109,.55)"; for (let i = 1; i <= 9; i++) ctx.fillRect(5, ye(i * 0.2) - 0.6, i % 5 ? 5 : 9, 1.2);
        texte(ctx, "1 m", 15, ye(1) - 5, 5.6, "rgba(38,7,109,.75)");
        ctx.fillStyle = "#C9A227"; ctx.fillRect(5, ye(m.id === "squat" ? m.par : m.haut) - 1.5, 15, 3);
        ctx.fillStyle = degrade(ctx, 4, 0, 21, 0, 0, "rgba(13,2,40,.16)", 0.16, "rgba(255,255,255,.75)", 0.3, "rgba(255,255,255,0)", 0.75, "rgba(13,2,40,0)", 1, "rgba(13,2,40,.3)"); ctx.beginPath(); ctx.roundRect(4, ys, 17, hs, 4); ctx.fill();   // le reflet du verre
        trait(ctx, 1.8); ctx.stroke();
        ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(1, ys - 4, 23, 5, 2); ctx.fill(); volume(1, ys - 4, 23, 5, 2); trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(1, ys - 4, 23, 5, 2); ctx.stroke();   // la collerette
        // Le coin de l'athlète, à droite : un pied à perfusion (sa boisson d'effort, en poche) et le mortier de magnésie avec son pilon.
        const px = 349;
        ctx.fillStyle = "rgba(7,1,28,.28)"; ctx.beginPath(); ctx.ellipse(px - 6, SOL + 3, 19, 3, 0, 0, 6.3); ctx.fill();
        trait(ctx, 1.8); ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, SOL + 2); ctx.lineTo(px, 262); ctx.moveTo(px - 8, 262); ctx.lineTo(px + 3, 262); ctx.moveTo(px - 9, SOL + 2); ctx.lineTo(px + 6, SOL + 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(px - 0.7, SOL); ctx.lineTo(px - 0.7, 264); ctx.stroke();                 // le reflet de l'acier
        const vide = Math.min(9, s.t / TOT * 10);
        ctx.fillStyle = "rgba(255,251,242,.9)"; ctx.beginPath(); ctx.roundRect(px - 16, 266, 15, 24, 4); ctx.fill();
        ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(px - 15, 277 + vide, 13, 12 - vide, [0, 0, 3, 3]); ctx.fill();   // la poche se vide au fil du chrono
        ctx.fillStyle = N; ctx.fillRect(px - 12, 270, 7, 1.4); ctx.fillRect(px - 12, 273, 5, 1.4);
        volume(px - 16, 266, 15, 24, 4, true); trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(px - 16, 266, 15, 24, 4); ctx.stroke();
        ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px - 8.5, 290); ctx.quadraticCurveTo(px - 14, 330, px - 6, 362); ctx.stroke();
        trait(ctx, 1.8); ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(px - 2, SOL - 21); ctx.lineTo(px - 11, SOL - 6); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.6; ctx.stroke();                 // le pilon
        trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(px - 21, SOL - 12); ctx.lineTo(px - 3, SOL - 12); ctx.quadraticCurveTo(px - 4, SOL + 1, px - 9, SOL + 1); ctx.lineTo(px - 15, SOL + 1); ctx.quadraticCurveTo(px - 20, SOL + 1, px - 21, SOL - 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = degrade(ctx, px - 21, 0, px - 3, 0, 0, "rgba(13,2,40,.1)", 0.3, "rgba(255,255,255,.6)", 0.55, "rgba(255,255,255,0)", 1, "rgba(13,2,40,.34)"); ctx.fill(); ctx.stroke();   // la porcelaine
        ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(px - 12, SOL - 12, 8, 2.2, 0, 0, 6.3); ctx.fill(); ctx.stroke();
        // Des flacons sur l'appui de la verrière : les lots libérés, un par barre validée (six au plus).
        for (let i = 0; i < Math.min(6, s.valides); i++) flacon(ctx, 33 + i * 58.6, 232, 0, [Y, O, P, V, B, G][i % 6]);
      }
      // Le tableau lumineux : le mouvement et ses répétitions, la charge, les trois voyants (la dose, le geste, le scellé).
      function tableau() {
        const m = mouvementHalt(s);
        trait(ctx, 2.4); ctx.fillStyle = NUIT; ctx.beginPath(); ctx.roundRect(72, 64, 216, 52, 9); ctx.fill(); ctx.stroke();
        texte(ctx, m.court + (m.etages ? "" : " ×" + m.reps) + " · barre " + Math.min(RHA.barres, s.faites + 1) + "/" + RHA.barres + " · " + Math.max(0, Math.ceil(mancheHalt(duree) - s.tm)) + " s", 80, 77, 6.9, "rgba(255,251,242,.8)", "left");
        texte(ctx, String(s.charge).replace(".", ",") + " kg", 82, 98, 23, Y, "left");
        const ph = s.phase, v = s.voyants, NOMS = ["DOSE", "GESTE", "SCELLÉ"];
        for (let i = 0; i < 3; i++) {
          const x = 196 + i * 33, y = 85;
          let c = "#3A2F63";
          // Chaque voyant s'allume dès que son verdict est connu : blanc si le critère est rempli, orange sinon ; rouge, essai refusé.
          if (ph === "bon" && v) c = v[i] ? "#FFFFFF" : O; else if (ph === "rate") c = R;
          else if ((ph === "geste" || ph === "maintien") && i === 0) c = s.elan >= RHA.blancs[0] ? "#FFFFFF" : O;
          else if (ph === "maintien" && i === 1) c = s.passage >= RHA.blancs[1] ? "#FFFFFF" : O;
          if (c !== "#3A2F63") { ctx.fillStyle = c === R ? "rgba(216,64,43,.3)" : c === O ? "rgba(236,119,57,.25)" : "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(x, y, 13.5, 0, 6.3); ctx.fill(); }
          ctx.fillStyle = c; ctx.strokeStyle = "rgba(255,251,242,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9.5, 0, 6.3); ctx.fill(); ctx.stroke();
          if (ph === "maintien" && i === 2 && s.tenu > 0) { ctx.strokeStyle = Y; ctx.lineWidth = 3.4; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(x, y, 9.5, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, s.tenu / m.tenue)); ctx.stroke(); }
          texte(ctx, NOMS[i], x, 105, 6.4, "rgba(255,251,242,.75)");
        }
      }
      // Le pupitre, en bas : la consigne du moment et son instrument (seringue d'élan, réglette du geste, niveau à bulle).
      const X0 = 62, X1 = 300, YG = 482, PART = 0.78;                                              // PART : part de la réglette qui suit la course de la barre ; le reste, le temps tenu au bout
      const MOTIFS = { tot: "Relâché avant le trait doré : la barre n'était pas verrouillée.", haut: "Squat trop haut : descendez sous le trait doré avant de relâcher.", tard: "Tenu trop longtemps : relâchez dès le trait doré.", lourd: "Barre trop lourde pour cet élan : soignez la dose.", perdu: "Équilibre perdu : corrigez plus tôt, par petites touches." };
      function pupitre() {
        trait(ctx, 2.4); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(6, 453, 348, 43, 10); ctx.fill();
        const ph = s.phase, m = mouvementHalt(s), ligne = (t, coul) => texte(ctx, t, 180, 464.5, 10.6, coul || C);
        const tube = coul => { ctx.fillStyle = coul || "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(X0, YG - 7, X1 - X0, 14, 7); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.5; ctx.stroke(); };
        const zone = (a, b, coul) => { ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(lerp(X0, X1, borne(a, 0, 1)), YG - 6, Math.max(2, (borne(b, 0, 1) - borne(a, 0, 1)) * (X1 - X0)), 12, 3); ctx.fill(); };
        const curseur = (u, coul) => { const x = lerp(X0, X1, borne(u, 0, 1)); ctx.fillStyle = coul || C; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(x - 3.5, YG - 10, 7, 20, 2.5); ctx.fill(); ctx.stroke(); };
        const dore = u => { const x = lerp(X0, X1, u); if (zoom > 0.02) { ctx.fillStyle = "rgba(236,213,103," + (0.45 * zoom) + ")"; ctx.beginPath(); ctx.roundRect(x - 7, YG - 12, 14, 24, 6); ctx.fill(); } ctx.fillStyle = Y; ctx.fillRect(x - 1.5, YG - 9, 3, 18); };
        // Les répétitions : une pastille par répétition, pleine quand elle est acquise.
        const pastilles = () => { for (let i = 0; i < m.reps; i++) { const x = 34 + (i - (m.reps - 1) / 2) * 13; ctx.fillStyle = i < s.rep ? Y : "rgba(255,251,242,.2)"; ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, YG, 4.6, 0, 6.3); ctx.fill(); ctx.stroke(); } };
        if (ph === "fiche") {
          ligne("Manche " + (s.mv + 1) + " sur " + HA_MV.length + " : " + m.nom + " · chrono en pause", Y);
          texte(ctx, tactile ? "Touchez l'écran quand vous êtes prêt : le chrono part" : "Espace ou clic quand vous êtes prêt : le chrono part", 180, YG, 10, C);
        } else if (ph === "entree") {
          const rec = s.records[s.mv];
          ligne(m.nom + (m.etages ? " à " + String(s.charge).replace(".", ",") + " kg : épaulez, puis jetez" : " : " + m.reps + (m.reps > 1 ? " répétitions à " : " répétition à ") + String(s.charge).replace(".", ",") + " kg") + (rec ? " · record " + String(rec).replace(".", ",") + " kg" : ""), Y);
          texte(ctx, m.id === "terre" ? "L'athlète se place, les mains dans la magnésie…" : "L'athlète se place sous la barre, les mains dans la magnésie…", 180, YG, 9.6, "rgba(255,251,242,.8)");
        } else if (ph === "prise") {
          ligne(tactile ? "Dosez l'élan : appuyez et tenez dans le vert" : "Dosez l'élan : maintenez Espace ou le clic dans le vert");
          // La seringue : le piston va et vient, la zone verte est la bonne dose.
          tube(); const d = RHA.large * (1 - RHA.blancs[0]); zone(RHA.cible - d, RHA.cible + d, "rgba(62,155,118,.9)");
          ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(X0 + 2, YG - 3.5, Math.max(1, s.jauge * (X1 - X0) - 4), 7, 3); ctx.fill();
          curseur(s.jauge);
          ctx.fillStyle = C; ctx.fillRect(X1, YG - 2.5, 9, 5); ctx.fillRect(X1 + 9, YG - 0.8, 14, 1.6);             // l'embout et l'aiguille
          texte(ctx, "DOSE", 34, YG + 0.5, 9, Y);
          for (let i = 1; i < 10; i++) { ctx.fillStyle = "rgba(255,251,242,.45)"; ctx.fillRect(lerp(X0, X1, i / 10) - 0.5, YG + 7, 1, i % 5 ? 3 : 5); }
        } else if (ph === "geste") {
          // La réglette : le curseur suit la barre, puis le temps qu'on la tient au bout ; relâcher dans le vert, au plus près du trait doré.
          const tp = s.temps, tmax = RHA.tient0 * RHA.tient1, fin = PART + (1 - PART) * tenirHalt(s) / tmax, squat = m.id === "squat";
          const course = squat ? (m.haut - s.y) / (m.haut - m.fond) : (s.y - m.bas) / (m.haut - m.bas), or = squat ? PART * (m.haut - m.par) / (m.haut - m.fond) : PART;
          const n = (s.rep + 1) + " sur " + m.reps;
          ligne(tp === "verrou" ? "Verrouillé : relâchez !" : tp === "fond" ? "Au fond : relâchez !" : tp === "flexion" ? "Descendez… et relâchez sous le trait doré" : tp === "debout" ? "Squat " + n + " : appuyez et tenez pour redescendre" : tp === "pose" || tp === "sol" ? (m.etages ? "Barre aux épaules : rappuyez et tenez pour jeter" : "Répétition " + n + " : rappuyez et tenez, sans vous presser") : squat ? "Remontez !" : (m.etages && s.rep ? "Jetez" : m.id === "terre" ? "Tirez" : "Poussez") + "… et relâchez au trait doré", tp === "verrou" || tp === "fond" ? Y : C);
          tube();
          if (tp === "pose" || tp === "sol") { } else if (!(squat && (tp === "montee" || tp === "debout"))) zone(squat ? or : PART * (1 - RHA.tol / (m.haut - m.bas)), fin, "rgba(62,155,118,.9)");
          if (tp !== "pose" && tp !== "sol") dore(or);
          curseur(tp === "verrou" || tp === "fond" ? PART + (1 - PART) * s.ts / tmax : PART * borne(course, 0, 1), tp === "verrou" || tp === "fond" ? Y : C);
          pastilles();
        } else if (ph === "maintien") {
          ligne(TERRAIN.consigne + " : " + Math.round(Math.min(1, s.tenu / m.tenue) * 100) + " %" + (s.tp < 1.2 ? tactile ? " (glissez le doigt)" : " (souris ou flèches)" : ""), Y);
          // Le niveau à bulle : au centre, la zone où la barre est tenue pour immobile.
          tube("rgba(207,232,221,.25)"); zone(0.5 - RHA.xok / 2, 0.5 + RHA.xok / 2, "rgba(62,155,118,.75)");
          const x = lerp(X0, X1, 0.5 + borne(s.x, -1, 1) / 2), alerte = Math.abs(s.x) > 0.6;
          ctx.fillStyle = alerte ? O : C; trait(ctx, 1.8); ctx.beginPath(); ctx.arc(x, YG, 7.5, 0, 6.3); ctx.fill(); ctx.stroke();
          // Les flèches : de quel côté pousser ; la petite marque : la poussée du joueur.
          const pousse = Math.abs(s.x) > RHA.xok * 0.6 ? -Math.sign(s.x) : 0;
          for (const k of [-1, 1]) { const fx = k < 0 ? 34 : 326, vif = pousse === k && (calme || Math.floor(tv * 5) % 2 === 0); ctx.fillStyle = vif ? Y : "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.moveTo(fx + k * 11, YG); ctx.lineTo(fx - k * 6, YG - 9); ctx.lineTo(fx - k * 6, YG + 9); ctx.closePath(); ctx.fill(); }
          ctx.fillStyle = Y; ctx.beginPath(); const cxm = lerp(X0, X1, 0.5 + borne(s.cmd, -1, 1) * 0.46); ctx.moveTo(cxm, YG + 8); ctx.lineTo(cxm - 4.5, YG + 13.5); ctx.lineTo(cxm + 4.5, YG + 13.5); ctx.closePath(); ctx.fill();
        } else if (ph === "bon") {
          const n = s.voyants.filter(Boolean).length, combo = (s.primeSerie ? " · série +" + s.primeSerie : "") + (s.primeCombo ? " · combo d'or +" + s.primeCombo : "") + (s.primeParfait > RHA.parfait ? " · parfait +" + s.primeParfait : "");
          ligne((n === 3 ? "Parfait ! +" : "Bon ! +") + s.gain + " pts" + combo, Y);
          texte(ctx, s.charge >= m.plein ? "Barre pleine : on la garde !" : n + (n > 1 ? " voyants blancs sur 3 : " : " voyant blanc sur 3 : ") + m.nom.toLowerCase() + " +" + String(s.ajout).replace(".", ",") + " kg", 180, YG, 10.2, C);
        } else if (ph === "rate") {
          ligne("Essai refusé" + (s.ajout < 0 ? " deux fois : on allège de " + -s.ajout + " kg" : " : même barre au prochain passage"), "#FFB59E");
          texte(ctx, MOTIFS[s.motif] || "", 180, YG, 9.6, C);
        }
      }
      // La fiche de la manche, chrono en pause : le mouvement, puis l'enchaînement en quatre vignettes, un pictogramme et deux mots chacune
      // (appuyer, tenir, relâcher, équilibrer). Un crochet marque ce qui se répète. Le rond plein : le doigt appuyé ; le rond vide : relâché.
      function fiche() {
        const m = mouvementHalt(s), squat = m.id === "squat", k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 66, GT = 9, X0f = 180 - (4 * LT + 3 * GT) / 2, YT = 238, HT = 70;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.55)"; ctx.fillRect(0, 39, W, 414);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(18, 142, 324, 262, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(18, 142, 324, 46, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "MANCHE " + (s.mv + 1) + " SUR " + HA_MV.length, 180, 155, 9, Y);
        texte(ctx, m.nom, 180, 173, 17, C);
        texte(ctx, RHA.barres + " barres · " + Math.round(mancheHalt(duree)) + " s" + TERRAIN.ligne(s), 180, 203, 10.4, N);
        const doigt = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const fleche = (x, y, dy, coul) => { ctx.strokeStyle = coul; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x, y - dy); ctx.lineTo(x, y + dy); ctx.moveTo(x - 6, y + dy - Math.sign(dy) * 6); ctx.lineTo(x, y + dy); ctx.lineTo(x + 6, y + dy - Math.sign(dy) * 6); ctx.stroke(); };
        const haltere = (x, y) => { trait(ctx, 2.6); ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.stroke(); ctx.fillStyle = R; for (const c of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + c * 14 - 2.5, y - 8, 5, 16, 2); ctx.fill(); trait(ctx, 1.6); ctx.stroke(); } };
        const reglette = (x, y, vert0, vert1, cur) => { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 24, y - 5, 48, 10, 5); ctx.fill(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(x - 24 + 48 * vert0, y - 3.5, 48 * (vert1 - vert0), 7, 2.5); ctx.fill(); trait(ctx, 1.6); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x - 24 + 48 * cur - 2.5, y - 8, 5, 16, 2); ctx.fill(); ctx.stroke(); };
        const TITRES = ["Appuyer", "Tenir", "Relâcher", "Équilibrer"], SOUS = ["dans le vert", squat ? "on descend" : "la barre monte", squat ? "sous le trait doré" : "au trait doré", "bulle au centre"];
        for (let i = 0; i < 4; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { reglette(cx, YT + 24, 0.62, 0.88, 0.75); doigt(cx, YT + 50, true); }
          else if (i === 1) { haltere(cx, YT + (squat ? 22 : 38)); fleche(cx, YT + (squat ? 42 : 18), squat ? 8 : -8, O); doigt(cx + 23, YT + 57, true); }
          else if (i === 2) { ctx.strokeStyle = "#C9A227"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x + 7, YT + 27); ctx.lineTo(x + LT - 7, YT + 27); ctx.stroke(); ctx.setLineDash([]); haltere(cx, YT + (squat ? 37 : 22)); doigt(cx + 23, YT + 57, false); }
          else { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(cx - 24, YT + 19, 48, 10, 5); ctx.fill(); ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(cx - 9, YT + 20.5, 18, 7, 2.5); ctx.fill(); trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(cx + 2, YT + 24, 6, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, "←  →", cx, YT + 50, 15, O); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 10.4, N); texte(ctx, SOUS[i], cx, YT + HT + 24, 7.4, "rgba(38,7,109,.75)");
          if (i < 3) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        // Ce qui se répète : un crochet au-dessus des vignettes 2 et 3.
        if (m.reps > 1) {
          const xa = X0f + LT + GT + 4, xb = X0f + 3 * LT + 2 * GT - 4, y = YT - 9;
          ctx.strokeStyle = O; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(xa, y + 6); ctx.lineTo(xa, y); ctx.lineTo(xb, y); ctx.lineTo(xb, y + 6); ctx.stroke();
          ctx.fillStyle = O; ctx.beginPath(); { const l = m.pyramide ? 124 : m.etages ? 88 : 68; ctx.roundRect((xa + xb) / 2 - l / 2, y - 9, l, 17, 8.5); } ctx.fill(); texte(ctx, m.etages ? "épaulé, puis jeté" : m.pyramide ? "une de plus à chaque barre" : m.reps + " fois de suite", (xa + xb) / 2, y, 8.6, C);
        }
        // L'invitation : le chrono part au premier appui.
        const pret = s.tp >= RHA.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 366, 232, 28, 14); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 380.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      const pastilleBas = (t, a) => { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "rgba(236,213,103,.95)"; ctx.beginPath(); ctx.roundRect(290, 121, 64, 18, 9); ctx.fill(); texte(ctx, t, 322, 130.5, 10, N); ctx.restore(); };
      function dessiner(dt) {
        tv += dt;
        const ph = s.phase, m = mouvementHalt(s), id = m.id, monte = ph === "geste" && s.temps === "montee";
        // Vibrations et poussière : une fois par changement de phase, et à chaque répétition acquise.
        if (ph !== vuPhase) {
          if (ph === "maintien") { xRef = doigt === null ? xVu : null; flv += s.charge * 0.5; }
          else if (ph === "bon") { const pf = s.voyants.every(Boolean); vib(pf || s.serie >= 3 ? "bravo" : "ok"); if (!calme) confettis(pf ? 26 + 8 * Math.min(s.suite, 5) : s.serie >= 3 ? 14 : 0); }
          else if (ph === "rate") vib("rate");
          vuPhase = ph;
        }
        if (s.repT !== vuRep) { vuRep = s.repT; eclair = tv; vib("coup"); }
        // La barre qui touche le plateau ou retombe sur son support.
        if (s.chocs !== vuChocs) { if (s.chocs === vuChocs + 1) { vib("boum"); if (ph !== "geste") secousse = tv; if (id === "terre") { nuage(CX - 110, SOL, 5); nuage(CX + 110, SOL, 5); } } vuChocs = s.chocs; }
        // La flèche de la barre : elle plie sous la charge, un peu plus quand on l'arrache à son appui, et vibre à chaque verrouillage.
        const acc = monte ? borne((s.v - vAvant) / Math.max(dt, 0.004) / allureHalt(s), -12, 24) : 0; vAvant = s.v;
        const tenue = ph === "geste" || ph === "maintien" || ph === "bon" && s.tp < 0.45, repos = tenue ? relatifHalt(s) * (2.4 + Math.max(0, acc) * 0.3) : 0;
        if (calme) { fl = repos; flv = 0; } else { flv += (-150 * (fl - repos) - 11 * flv) * dt; fl = borne(fl + flv * dt, -9, 12); }
        // L'appui des pieds : large pour le squat, serré pour le soulevé de terre.
        pied += ((id === "squat" ? 38 : id === "terre" ? 27 : 30) - pied) * Math.min(1, 10 * dt);
        // Le ralenti près de la cible : le regard se resserre (bords assombris), le trait doré s'illumine, un battement dans la main.
        zoom += ((s.proche ? 1 : 0) - zoom) * Math.min(1, 9 * dt);
        if (s.proche && !vuProche) vib("tic"); vuProche = s.proche;
        // La fièvre du gymnase : elle monte avec la série de barres validées.
        fievre += (Math.min(1, s.serie / 5) - fievre) * Math.min(1, 2 * dt);
        // Le plateau tremble quand la barre retombe.
        const choc = !calme && tv - secousse < 0.28 ? (0.28 - (tv - secousse)) / 0.28 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2.2 * choc, Math.cos(tv * 75) * 2.6 * choc);
        decor(); tableau();
        // La pose de l'athlète selon le mouvement et le moment du geste. Épaules : sous la barre au squat (elle repose sur le haut du dos),
        // au-dessus d'elle à bout de bras au soulevé de terre, à hauteur fixe au développé (seuls les bras travaillent : c'est un développé strict).
        const porte = y => id === "squat" ? y - 0.02 : id === "terre" ? Math.min(y + 0.64, 1.44) : 1.44;
        const tient = ph === "prise" || ph === "geste" || ph === "maintien" || ph === "bon" && (s.tp < 0.45 || id !== "terre" && s.y > (id === "squat" ? m.haut : m.bas) - 0.005 && s.tp < 0.95);
        let sh, prise = 1, libres = "bas", mine = ph === "geste" || ph === "maintien" ? "effort" : ph === "bon" ? "joie" : ph === "rate" ? "depit" : "calme";
        if (ph === "entree") { const u = doux((s.tp - 0.25) / (RHA.entree - 0.3)); sh = lerp(1.44, porte(s.y), u); prise = doux((u - 0.55) / 0.4); }
        else if (tient) sh = porte(s.y) + (ph === "prise" && !calme ? Math.sin(tv * 3.2) * 0.008 : 0);
        else { sh = lerp(shVu, 1.44, Math.min(1, 7 * dt)); prise = 0; libres = ph === "bon" ? "haut" : "bas"; }
        shVu = sh;
        const hh = id === "terre" ? borne(0.6 + (sh - 0.865) * 0.557, 0.55, 0.99) : borne(sh - 0.52, 0.4, 0.99), penche = ph === "maintien" ? s.x : 0, tremble = !calme && (ph === "maintien" || ph === "geste" && (s.temps === "verrou" || s.temps === "fond")) ? Math.sin(tv * 47) * (0.4 + Math.abs(penche)) * relatifHalt(s) * 1.2 : 0;
        const sx = CX + penche * 8 + tremble, sy = ye(sh), hx = CX + penche * 3, hy = ye(hh);
        const bx = CX + penche * 13 + tremble, by = ye(s.y), ba = penche * 0.1, ecart = id === "squat" ? 52 : id === "terre" ? 44 : 40;
        const mains = [-1, 1].map(k => {
          const tx = bx + k * ecart * Math.cos(ba), ty = by + k * ecart * Math.sin(ba) - fl * 0.2;
          const lx = sx + k * (libres === "haut" ? 46 : 33), ly = sy + (libres === "haut" ? -66 : 76);
          return [lerp(lx, tx, prise), lerp(ly, ty, prise)];
        });
        // Combo d'or : les disques s'auréolent, de plus en plus fort. Pendant une montée, des traits de vitesse.
        const aureole = () => { if (s.chaine >= 2 && prise > 0.9) for (const k of [-1, 1]) { const gl = ctx.createRadialGradient(bx + k * 100, by, 6, bx + k * 100, by, 44); gl.addColorStop(0, "rgba(236,213,103," + (0.3 + 0.08 * Math.min(s.chaine, 6)) + ")"); gl.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bx + k * 100, by, 44, 0, 6.3); ctx.fill(); } };
        // Au squat, la barre passe derrière la nuque : elle se dessine avant l'athlète. Ailleurs, elle est devant lui.
        if (id === "squat") { aureole(); barre(bx, by, ba, fl); }
        athlete(sx, sy, hx, hy, mains, mine);
        if (id !== "squat") { aureole(); barre(bx, by, ba, fl); }
        if (!calme && monte && s.v > 0.5) { ctx.strokeStyle = "rgba(255,251,242," + Math.min(0.55, s.v * 0.35) + ")"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (const k of [-1, 1]) for (const u of [88, 100, 112]) { ctx.moveTo(bx + k * u, by + 36); ctx.lineTo(bx + k * u, by + 36 + s.v * (14 + u % 9)); } ctx.stroke(); }
        // Une répétition acquise : un éclair bref autour des disques.
        if (!calme && tv - eclair < 0.3) { const u = (tv - eclair) / 0.3; ctx.strokeStyle = "rgba(255,255,255," + (0.8 * (1 - u)) + ")"; ctx.lineWidth = 4 * (1 - u) + 1; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(bx + k * 100, by, 30 + u * 26, 0, 6.3); ctx.stroke(); } }
        // La sueur : plus la fatigue monte, plus elle perle pendant l'effort.
        if (!calme && mine === "effort" && s.fat > 0.25 && gouttes.length < 12 && Math.random() < dt * 10 * s.fat) gouttes.push({ x: sx + (Math.random() < 0.5 ? -13 : 13), y: sy - 22, vx: (Math.random() - 0.5) * 30, vy: -20, t: 0 });
        for (let i = gouttes.length - 1; i >= 0; i--) { const q = gouttes[i]; q.t += dt; if (q.t > 0.6) { gouttes.splice(i, 1); continue; } q.vy += 260 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(143,199,232," + (1 - q.t / 0.6) + ")"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 1.6, 2.6, 0, 0, 6.3); ctx.fill(); }
        if (prise > 0.9) mains.forEach(main);
        // La magnésie.
        for (let i = pous.length - 1; i >= 0; i--) { const q = pous[i]; q.t += dt; if (q.t > 0.7) { pous.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.75 * (1 - q.t / 0.7)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 6, 0, 6.3); ctx.fill(); }
        // Les annonces : le mouvement et sa barre, le trait doré, la répétition acquise, le verdict.
        const pastille = (t, y, px, fond, coul, k) => { ctx.save(); ctx.translate(180, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 30; ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
        if (!clos) {
          const OR = "rgba(236,213,103,.95)", BLANC = "rgba(255,251,242,.95)";
          if (ph === "entree" && s.tp < 0.9) pastille(m.nom + (m.reps > 1 && !m.etages ? " ×" + m.reps : "") + " : " + String(s.charge).replace(".", ",") + " kg", 134, 14, BLANC, N);
          else if (ph === "geste" && s.temps === "verrou") pastille("Verrouillez !", 134, 14, OR, N, calme ? 1 : 1 + Math.max(0, 0.12 - s.ts) * 2);
          else if (ph === "geste" && (s.temps === "flexion" && s.tdore !== null || s.temps === "fond")) pastille("Parallèle : relâchez !", 134, 14, OR, N);
          else if (ph === "geste" && s.rep > 0 && s.t - s.repT < 0.6 && s.temps !== "montee") pastille(m.etages ? "Épaulé ! Maintenant, le jeté" : "Répétition " + s.rep + " sur " + m.reps, 134, 13, BLANC, N);
          else if (ph === "bon") pastille(s.voyants.every(Boolean) ? "Parfait ! +" + s.gain : "Bon ! +" + s.gain, 134, 16.5, G, C, calme ? 1 : 1 + Math.max(0, 0.18 - s.tp) * 1.6);
          else if (ph === "rate" && s.tp < 1.1) pastille("Essai refusé", 134, 16, R, C);
          else if (ph === "maintien" && s.tm >= mancheHalt(duree)) pastille(s.mv < HA_MV.length - 1 ? "Chrono tombé : dernière barre de la manche !" : "Chrono tombé : dernière barre !", 134, 12.5, BLANC, N);
        }
        // Les confettis d'un mouvement parfait ou d'une belle série : une pluie de gélules.
        for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }   // des gélules, moitié couleur, moitié crème
        // Les combos : la série en cours, à droite sous la rampe, et le combo d'or, à gauche.
        const badge = (t, x, coul, fond, n) => { const k = calme ? 1 : 1 + Math.max(0, 0.25 - (s.phase === "bon" ? s.tp : 9)) * 1.2; ctx.save(); ctx.translate(x, 106); ctx.scale(k, k); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(-30, -10, 60, 20, 10); ctx.fill(); ctx.strokeStyle = coul; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t + " ×" + n, 0, 0.5, 9.4, coul); ctx.restore(); };
        if (!clos && s.serie >= 2) badge("Série", 322, Y, "rgba(13,2,40,.9)", s.serie);
        if (!clos && s.chaine >= 2) badge("Combo", 38, N, "rgba(236,213,103,.96)", s.chaine);
        if (zoom > 0.02) {
          const vg = ctx.createRadialGradient(bx, by, 60, bx, by, 300); vg.addColorStop(0, "rgba(13,2,40,0)"); vg.addColorStop(1, "rgba(13,2,40," + (0.62 * zoom) + ")");
          ctx.fillStyle = vg; ctx.fillRect(0, 39, W, 414);
          // Le trait doré, tiré en travers du plateau à la hauteur à atteindre, et son halo.
          const yo = ye(id === "squat" ? m.par : m.haut), bat = calme ? 1 : 0.75 + 0.25 * Math.sin(tv * 14);
          ctx.strokeStyle = "rgba(236,213,103," + (0.9 * zoom * bat) + ")"; ctx.lineWidth = 2.6; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.moveTo(24, yo); ctx.lineTo(W - 6, yo); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(236,213,103," + (0.25 * zoom * bat) + ")"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(24, yo); ctx.lineTo(W - 6, yo); ctx.stroke();
          pastilleBas("Ralenti", zoom);
        }
        if (!clos && ph !== "fiche") TERRAIN.dessus(ctx, s, tv, calme, s.charge);
        ctx.restore();
        if (ph === "fiche" && !clos) fiche();
        pupitre();
        const note = noteHalterophilie(s), kg = String(totalHalt(s)).replace(".", ",");
        bandeau(ctx, s.points + " pts · total " + kg + " kg · " + note + "/10", TOT - s.t, TOT);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 190, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 230, 40, Y); texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · total " + kg + " kg", 180, 272, 16, C); TERRAIN.final(ctx, s); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          // Au clavier, la poussée monte progressivement : une touche brève donne une petite correction.
          if (clavier) { const but = (droite ? 1 : 0) - (gauche ? 1 : 0); cmdK += borne(but - cmdK, -9 * dt, 9 * dt); if (equilibre()) s.cmd = cmdK; }
          if (!equilibre()) cmdK = 0;
          pasHalterophilie(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteHalterophilie(s), brut = brutHalterophilie(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un), kg = v => String(v).replace(".", ",") + " kg";
            const bilan = pl(s.valides, "barre validée", "barres validées") + " sur " + pl(s.tentes, "essai", "essais") + ", total de " + kg(totalHalt(s)) + " (" + HA_MV.map((m, i) => m.nom.toLowerCase() + " " + kg(s.records[i])).join(", ") + "), dont " + pl(s.parfaits, "mouvement parfait", "mouvements parfaits") + " (trois voyants blancs)" + (s.serieMax > 1 ? ", meilleure série de " + s.serieMax + " barres" : "") + (s.chaineMax > 1 ? ", meilleur combo d'or ×" + s.chaineMax : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (chaque barre validée rapporte sa charge en points, jusqu'à moitié plus selon l'élan, le geste et l'équilibre, plus les primes de série, de combo d'or et de mouvements parfaits enchaînés ; barème progressif, 10 sur 10 à partir de " + RHA.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, total des trois records, barres validées sur essais, meilleur combo d'or.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [kg(totalHalt(s)), "total des records"], [s.valides + "/" + s.tentes, s.valides > 1 ? "barres validées" : "barre validée"], ["×" + s.chaineMax, "meilleur combo d'or"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.halterophilie = halterophilie;
    Object.assign(api._coeur, { REGL_HALTEROPHILIE: RHA, HA: { PAS: HA_PAS, MV: HA_MV }, creerHalterophilie, pasHalterophilie, appuiHalt, relacheHalt, prevoirHalt, tenirHalt, allureHalt, procheHalt, flechirHalt, mancheHalt, noteHalterophilie, brutHalterophilie, jaugeHalt, elanHalt, periodeHalt, profilHalt, instabiliteHalt, relatifHalt, totalHalt, mouvementHalt, ajoutHalt });
  }
  /* ----- Fin [halterophilie] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
