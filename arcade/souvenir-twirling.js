/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   La parade de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.twirling(TERRAIN) rend un jeu neuf { twirling(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-variantes.js). */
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
  root.PharmacoSouvenir_twirling = 1;
  root.PharmacoSouvenirCopies.twirling = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [twirling] : le twirling ----- */
  /* La parade des seringues : le préparateur fait tournoyer une seringue (sans aiguille) comme un bâton de majorette. Elle retombe tantôt
     dans sa main gauche, tantôt dans sa main droite : on la rattrape (et on la relance du même geste) en touchant le bon côté
     au moment où elle arrive dans le gant. Plus le geste est juste, plus il rapporte ; une série sans chute ajoute un bonus.
     À mi-parcours un infuseur entre dans la danse, et si tout se passe bien, une seconde seringue pour le bouquet final. La chorégraphie est la même pour tout le monde (graine fixe) et
     calée sur le temps : un rattrapage en avance ou en retard ne change pas l'instant des suivants. */
  {
    /* --- Le cœur : règles et trajectoires, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-twirling.js) : ils fixent la difficulté.
    // parfait, bien, juste : écarts tolérés (s) autour de l'instant d'arrivée. gel, vide : blocage de la main (s) et points perdus après un geste dans le vide.
    // pA, pC, pD : fin de l'échauffement, entrée de le deuxième objet, bouquet final à trois (parts de la durée). dA, dB, eC, eD : écarts entre deux retombées.
    // trois : le troisième objet n'entre que si le joueur a déjà marqué cette part des points possibles jusque-là.
    // serie, bonus : +1 point par tranche de « serie » rattrapages d'affilée, plafonné à « bonus ». seuils : parts du maximum.
    const RTW = { g: 1020, hmax: 250, parfait: 0.05, bien: 0.1, juste: 0.18, gel: 0.5, vide: 1, ramasse: 0.9, relance: 1, tmin: 0.6, depart: 1.9, envoi: 1.2, pA: 0.22, pC: 0.44, pD: 0.72, trois: 0.45, dA: 1.1, dB: [0.8, 0.95, 1.4], eC: [0.48, 0.54, 0.6], eD: [0.4, 0.44, 0.5], serie: 4, bonus: 3, seuils: [0.025, 0.06, 0.11, 0.18, 0.27, 0.37, 0.49, 0.63, 0.8, 0.93], plafond: 600 };
    const TW_PAS = 1 / 120, TW_MX = [96, 264], TW_YH = 330, TW_SOL = 436;
    // La chorégraphie : la liste des retombées { t : instant, m : main (0 gauche, 1 droite), b : objet lancé }.
    function choreeTwirling(duree, graine) {
      let a = graine || 20261218, m = 1, suite = 0, t = RTW.depart, k = 0;
      const h = () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
      // Jamais plus de trois retombées de suite dans la même main.
      const main = () => { let n = h() < 0.55 ? 1 - m : m; if (n === m && ++suite > 2) n = 1 - m; if (n !== m) suite = 0; m = n; return m; };
      const L = [], poser = b => L.push({ t: Math.round(t * 1000) / 1000, m: main(), b });
      while (t < duree * RTW.pA && t <= duree - 0.8) { poser(0); t += RTW.dA; }                      // échauffement : tempo régulier
      while (t < duree * RTW.pC && t <= duree - 0.8) { poser(0); const r = h(); t += RTW.dB[r < 0.5 ? 0 : r < 0.72 ? 1 : 2]; }   // le tempo varie, avec de grands lancers
      while (t < duree * RTW.pD && t <= duree - 0.8) { poser(k++ % 2); t += RTW.eC[Math.floor(h() * RTW.eC.length)]; }   // deux objets, en alternance
      k = 0; while (t <= duree - 0.8) { poser(k++ % 3); t += RTW.eD[Math.floor(h() * RTW.eD.length)]; }                 // bouquet final : trois spatules, à tour de rôle
      return L;
    }
    const gainTwirling = (q, serie) => q + Math.min(RTW.bonus, Math.floor(serie / RTW.serie));
    // Où est l'objet b à l'instant t ? En vol : une cloche d'une main à l'autre, qui se prolonge jusqu'au sol si personne ne la rattrape.
    const placerTwirling = (b, t) => {
      if (b.etat === "main") { b.x = TW_MX[b.m]; b.y = TW_YH; b.rot = 0; return b; }
      if (b.etat === "sol") return b;
      const u = (t - b.t0) / (b.t1 - b.t0);
      b.x = borne(b.x0 + (b.x1 - b.x0) * u + b.bombe * Math.sin(Math.PI * borne(u, 0, 1)), 16, W - 16);
      b.y = TW_YH - 4 * b.h * u * (1 - u);
      b.rot = 2 * Math.PI * b.tours * u;
      return b;
    };
    // L'objet b quitte la main b.m à l'instant t, pour retomber à l'heure dite dans la main prévue par la chorégraphie.
    const envolTwirling = (b, t) => {
      const e = b.liste[b.i], T = e.t - t;
      b.etat = "vol"; b.t0 = t; b.t1 = e.t; b.m1 = e.m; b.x0 = TW_MX[b.m]; b.x1 = TW_MX[e.m];
      b.h = Math.min(RTW.hmax, RTW.g * T * T / 8); b.tours = Math.max(1, Math.round(T * 1.7)); b.bombe = b.m === e.m ? (e.m ? 16 : -16) : 0; TERRAIN.figure(b, e, T);
    };
    const creerTwirling = (duree, graine) => {
      const choree = TERRAIN.choree(duree, RTW);
      const batons = [0, 1, 2].map(k => {
        const liste = choree.filter(e => e.b === k), tl = liste.length ? Math.max(0.3, liste[0].t - (k ? RTW.relance : RTW.envoi)) : Infinity;
        return placerTwirling({ k, liste, i: 0, etat: "main", m: k === 1 ? 0 : 1, tl, entree: k ? tl - 1.5 : 0, x: 0, y: 0, rot: 0 }, 0);
      });
      let max = 0; choree.forEach((e, i) => { max += gainTwirling(3, i + 1); e.cumul = max; });    // cumul : le maximum possible jusqu'à cette retombée
      // q : rattrapages par qualité (1 juste, 2 bien, 3 parfait). geste : dernier appui de chaque main. gel : fin du blocage de chaque main.
      return { t: 0, acc: 0, duree, choree, batons, max, points: 0, serie: 0, meilleure: 0, pris: 0, q: [0, 0, 0, 0], tombees: 0, vides: 0, gel: [0, 0], geste: [-9, -9], ev: null, evT: -9, trois: null, fini: false };
    };
    // Un geste de la main m (0 gauche, 1 droite), « sup » secondes après le dernier pas affiché.
    // Rend la qualité du rattrapage (1 à 3), ou 0 pour un geste dans le vide : il coûte un point, la série repart de zéro
    // et la main reste fermée un instant. Taper à tout-va ne paie donc pas : un appui sur une main encore fermée prolonge son blocage.
    const frapperTwirling = (s, m, sup) => {
      if (s.fini) return 0;
      const t = s.t + s.acc + (sup || 0);
      s.geste[m] = t;
      let b = null, d = RTW.juste;
      if (s.gel[m] <= t) for (const c of s.batons) if (c.etat === "vol" && c.m1 === m && Math.abs(t - c.t1) <= d) { b = c; d = Math.abs(t - c.t1); }
      if (!b) { s.gel[m] = t + RTW.gel; s.vides++; s.serie = 0; s.points = Math.max(0, s.points - RTW.vide); s.ev = { q: -1, m }; s.evT = s.t; return 0; }
      const q = d <= RTW.parfait ? 3 : d <= RTW.bien ? 2 : 1;
      s.serie++; s.meilleure = Math.max(s.meilleure, s.serie); s.pris++; s.q[q]++;
      const gain = gainTwirling(q, s.serie); s.points += gain;
      s.ev = { q, m, gain }; s.evT = s.t;
      b.m = m; b.i++;
      if (b.i < b.liste.length) envolTwirling(b, t); else { b.etat = "main"; b.tl = Infinity; }
      placerTwirling(b, t);
      return q;
    };
    const unPasTwirling = s => {
      s.t += TW_PAS;
      // Le troisième objet se mérite : au moment d'entrer, il faut avoir marqué une part suffisante des points possibles jusque-là.
      const b3 = s.batons[2];
      if (s.trois === null && b3.liste.length && s.t >= b3.entree) {
        let possible = 0; for (const e of s.choree) if (e.t + RTW.juste < s.t) possible = e.cumul;
        s.trois = s.points >= RTW.trois * possible; s.troisT = s.t;
        if (!s.trois) { b3.liste = []; b3.tl = Infinity; b3.absent = true; }
      }
      for (const b of s.batons) {
        if (b.etat === "main") { if (s.t >= b.tl) envolTwirling(b, b.tl); }
        else if (b.etat === "vol") {
          if (s.t > b.t1 + RTW.juste) {
            // Trop tard : l'objet tombe. Le préparateur la ramasse et la relance pour la première retombée encore jouable.
            b.etat = "chute"; s.tombees++; s.serie = 0; s.ev = { q: 0, m: b.m1 }; s.evT = s.t;
            let k = b.i + 1; while (k < b.liste.length && b.liste[k].t < s.t + RTW.ramasse + RTW.tmin) k++;
            b.i = k; b.tl = k < b.liste.length ? Math.max(s.t + RTW.ramasse, b.liste[k].t - RTW.relance) : Infinity;
          }
        } else if (b.etat === "sol" && s.t >= b.tl - 0.35) { b.etat = "main"; b.m = b.x < W / 2 ? 0 : 1; }
        placerTwirling(b, s.t);
        if (b.etat === "chute" && b.y >= TW_SOL - 6) { b.etat = "sol"; b.y = TW_SOL - 6; b.rot = Math.PI / 2; }
      }
      if (s.t >= s.duree) s.fini = true;
    };
    const pasTwirling = (s, dt) => { s.acc += dt; while (s.acc >= TW_PAS && !s.fini) { s.acc -= TW_PAS; unPasTwirling(s); } };
    // La note : le nombre de paliers atteints, chaque palier étant une part du maximum de la chorégraphie.
    const palierTwirling = (s, i) => Math.max(1, Math.ceil(RTW.seuils[i] * s.max));
    const noteTwirling = s => RTW.seuils.filter((_, i) => s.points >= palierTwirling(s, i)).length;
    const brutTwirling = s => Math.min(RTW.plafond, s.points);

    /* --- Dessin et commandes (navigateur seulement) --- */
    const twirling = (el, opt) => {
      const duree = opt.duree || 50, { cv, ctx, xDe, liberer } = monter(el, H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "La parade des seringues. La seringue tournoie et retombe dans la main gauche ou la main droite du préparateur : touchez ou cliquez le côté où elle retombe, au moment où elle arrive dans le gant. Un infuseur la rejoint en cours de partie, puis une seconde seringue si tout se passe bien. Au clavier : flèche gauche et flèche droite, ou F et J.");
      const s = creerTwirling(duree), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      const logo = new Image(); logo.src = opt.logo || api._logo;
      let clos = false, minuterie = 0, vu = performance.now(), joue = false, tFin = 0, salve = 0;
      // L'appui est daté au plus juste : le temps écoulé depuis la dernière image s'ajoute à l'horloge du jeu.
      // Le geste vibre selon son verdict : dans le vide, rattrapé, parfait, ou palier de série (les mêmes paliers que l'annonce de combo).
      const geste = m => {
        if (clos) return; joue = true;
        const q = frapperTwirling(s, m, borne((performance.now() - vu) / 1000, 0, 0.05));
        vib(!q ? "rate" : (s.serie % RTW.serie === 0 && s.serie / RTW.serie <= RTW.bonus) || (s.serie >= 20 && s.serie % 10 === 0) ? "bravo" : q === 3 ? "ok" : "tic");
      };
      const TOUCHES = { ArrowLeft: 0, ArrowRight: 1, f: 0, F: 0, j: 1, J: 1 };
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (e.pointerType === "mouse" && e.button > 0) return; geste(xDe(e) < W / 2 ? 0 : 1); };
      const enfonce = e => {
        if (!(e.key in TOUCHES) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return;
        e.preventDefault(); if (!e.repeat) geste(TOUCHES[e.key]);
      };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce);
      const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); };
      const TEINTES = [O, "#4FA3D9", "#C2409B"];
      // Les objets lancés : une seringue (sans aiguille, bouchon en place), un infuseur, puis une seconde seringue.
      // rot = 0 : l'objet est tenu droit dans le gant. Un léger dégradé leur donne du volume.
      const spatule = (x, y, rot, teinte, alpha) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
        const volume = (x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.45, "rgba(255,255,255,.25)"); g.addColorStop(1, "rgba(38,7,109,.22)"); return g; };
        trait(ctx, 2.2);
        if (teinte === TEINTES[1]) {
          // L'infuseur : une coque transparente, le ballonnet plein à l'intérieur, le bouchon et un bout de tubulure.
          ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 15); ctx.bezierCurveTo(0, 26, 12, 24, 9, 17); ctx.stroke();
          ctx.fillStyle = B; ctx.beginPath(); ctx.arc(9, 16, 2.6, 0, 6.3); ctx.fill(); ctx.stroke();
          trait(ctx, 2.2); ctx.fillStyle = "#F3F7FB"; ctx.beginPath(); ctx.roundRect(-11, -16, 22, 31, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = teinte; ctx.beginPath(); ctx.ellipse(0, 0, 7, 11, 0, 0, 6.3); ctx.fill();
          ctx.fillStyle = volume(-11, 11); ctx.beginPath(); ctx.roundRect(-11, -16, 22, 31, 8); ctx.fill();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, -23, 12, 8, 2); ctx.fill();
        } else {
          // La seringue : le corps gradué et son produit, le bouchon, les ailettes, le piston et son poussoir.
          ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 22); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-7, 21, 14, 4, 2); ctx.fill();
          ctx.fillStyle = "#F3F7FB"; ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.fill();
          ctx.fillStyle = teinte; ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 19, 2); ctx.fill();
          ctx.fillStyle = N; ctx.fillRect(-6.5, 3, 13, 3);                                             // le joint du piston
          ctx.fillStyle = volume(-6.5, 6.5); ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.fill();
          ctx.beginPath(); ctx.roundRect(-6.5, -15, 13, 27, 2); ctx.stroke();
          ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-6.5, -11 + i * 4.5); ctx.lineTo(-1.5, -11 + i * 4.5); } ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-10.5, 11, 21, 3.5, 1.5); ctx.fill();    // les ailettes
          ctx.fillStyle = Y; trait(ctx, 2); ctx.beginPath(); ctx.roundRect(-3, -24, 6, 9, 2); ctx.fill(); ctx.stroke();   // le bouchon
        }
        ctx.restore();
      };
      const rond = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); };
      const FANIONS = [Y, O, P, V, G, B];
      const bonus = () => Math.min(RTW.bonus, Math.floor(s.serie / RTW.serie));
      // Les effets : confettis, paillettes (k = "p") et rubans (k = "r") dans parts, annonce de combo dans pop. Rien de tout cela en mouvements réduits.
      let parts = [], pop = null, serieVue = 0, evVu = -9, secousse = -9;
      const jet = (x, y, n, coul, force, bas) => { if (calme) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = force * (0.4 + Math.random() * 0.6); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (bas ? 0 : force * 0.5), vie: 0.5 + Math.random() * 0.5, age: 0, c: coul || FANIONS[i % 6], r: 2 + Math.random() * 2.5, tour: Math.random() * 6 }); } };
      const paillettes = (x, y, n, rayon) => { if (calme) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, d = Math.random() * rayon; parts.push({ k: "p", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vx: Math.cos(a) * 26, vy: -10 - Math.random() * 30, vie: 0.7 + Math.random() * 0.8, age: 0, c: clos ? [Y, C, "#fff", P][i % 4] : [O, "#E0B400", "#C2409B", V][i % 4], r: 3 + Math.random() * 3.5, tour: Math.random() * 6 }); } };
      const rubans = n => { if (calme) return; for (let i = 0; i < n; i++) parts.push({ k: "r", x: 20 + Math.random() * (W - 40), y: 44 - Math.random() * 50, vx: 0, vy: 95 + Math.random() * 70, vie: 2.2 + Math.random(), age: 0, c: FANIONS[(i + (Math.random() * 6 | 0)) % 6], r: 5 + Math.random() * 4, tour: Math.random() * 6 }); };
      function effets(dt) {
        if (s.evT !== evVu) {                                                                        // un nouveau geste vient d'être jugé
          evVu = s.evT; const e = s.ev;
          if (e && e.q === 3) paillettes(TW_MX[e.m], TW_YH, 5 + 2 * bonus(), 26);
          if (e && e.q === 0) { secousse = s.t; vib("rate"); }
        }
        if (s.serie > serieVue) {
          const k = Math.floor(s.serie / RTW.serie);
          if (s.serie % RTW.serie === 0 && k <= RTW.bonus) { pop = { txt: "Combo ! bonus +" + k, t: s.t, c: [V, Y, O][k - 1] }; jet(180, 150, 10 + 6 * k, null, 190); rubans(4 + 3 * k); paillettes(180, 150, 12 + 6 * k, 110); }
          else if (s.serie >= 20 && s.serie % 10 === 0) { pop = { txt: "Série de " + s.serie + " !", t: s.t, c: O }; rubans(12); paillettes(180, 180, 26, 150); }
        } else if (s.serie < serieVue && serieVue >= RTW.serie) pop = { txt: "Série rompue", t: s.t, c: "#C9C3DA", bas: true };
        serieVue = s.serie;
        for (const q of parts) { q.age += dt; q.vy += (q.k === "r" ? 0 : q.k === "p" ? 70 : 520) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.tour += dt * 9; }
        parts = parts.filter(q => q.age < q.vie && q.y < (clos ? H + 60 : TW_SOL));
      }
      function decor() {
        const t = tAff(), k = bonus();
        // La salle de préparation, vue en perspective : plafond, murs fuyants, mur du fond, carrelage. Point de fuite au centre.
        const FX = 180, FY = 236, G0 = 46, D0 = 314, HT = 72, BAS = 398;                            // le mur du fond : de G0 à D0, de HT à BAS
        const mur = ctx.createLinearGradient(0, HT, 0, BAS); mur.addColorStop(0, "#E3DDF6"); mur.addColorStop(1, "#F5F2FC");
        ctx.fillStyle = "#CFC6EC"; ctx.fillRect(0, 0, W, H);                                         // les murs de côté, dans l'ombre
        ctx.fillStyle = "#F4F1FB"; ctx.beginPath(); ctx.moveTo(0, 39); ctx.lineTo(W, 39); ctx.lineTo(D0, HT); ctx.lineTo(G0, HT); ctx.closePath(); ctx.fill();   // le plafond
        ctx.fillStyle = mur; ctx.fillRect(G0, HT, D0 - G0, BAS - HT);                                // le mur du fond
        const sol = ctx.createLinearGradient(0, BAS, 0, H); sol.addColorStop(0, "#E9DDB4"); sol.addColorStop(1, "#F9EDC6");
        ctx.fillStyle = sol; ctx.beginPath(); ctx.moveTo(G0, BAS); ctx.lineTo(D0, BAS); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill(); ctx.save(); ctx.clip();
        // Le carrelage : les joints fuient vers le point de fuite, les rangées se resserrent vers le fond.
        ctx.strokeStyle = "rgba(38,7,109,.13)"; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let i = -6; i <= 6; i++) { const xb = FX + i * 60, k = (BAS - FY) / (H - FY); ctx.moveTo(FX + (xb - FX) * k, BAS); ctx.lineTo(xb, H); }
        for (const y of [407, 419, 436, 458]) { const k = (y - FY) / (BAS - FY); ctx.moveTo(FX + (G0 - FX) * k, y); ctx.lineTo(FX + (D0 - FX) * k, y); }
        ctx.stroke(); ctx.restore();
        // Les arêtes de la salle, et la plinthe.
        ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.moveTo(0, 39); ctx.lineTo(G0, HT); ctx.lineTo(G0, BAS); ctx.lineTo(0, H); ctx.moveTo(W, 39); ctx.lineTo(D0, HT); ctx.lineTo(D0, BAS); ctx.lineTo(W, H); ctx.moveTo(G0, HT); ctx.lineTo(D0, HT); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.3)"; ctx.fillRect(G0, BAS - 5, D0 - G0, 5);
        // Mur de gauche : la porte du sas, avec son hublot (en perspective).
        ctx.fillStyle = "#BDB2E2"; ctx.beginPath(); ctx.moveTo(8, 196); ctx.lineTo(36, 206); ctx.lineTo(36, 408); ctx.lineTo(8, 458); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.stroke();
        ctx.fillStyle = "#EAF4FB"; ctx.beginPath(); ctx.ellipse(22, 262, 8, 17, 0.08, 0, 6.3); ctx.fill(); ctx.stroke();
        // Mur de droite : le passe-plat, par où sortent les préparations libérées.
        ctx.fillStyle = "#EAF4FB"; ctx.beginPath(); ctx.moveTo(324, 248); ctx.lineTo(352, 240); ctx.lineTo(352, 318); ctx.lineTo(324, 312); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.45)"; ctx.beginPath(); ctx.moveTo(324, 312); ctx.lineTo(352, 318); ctx.lineTo(352, 324); ctx.lineTo(324, 317); ctx.closePath(); ctx.fill();
        // Au fond à gauche : le poste de sécurité (la hotte), sa vitre inclinée, ses deux manchettes, son piètement.
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.ellipse(110, BAS + 2, 62, 6, 0, 0, 6.3); ctx.fill();
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)";
        ctx.fillStyle = "#D7D0EF"; ctx.fillRect(62, 344, 6, 54); ctx.fillRect(152, 344, 6, 54);     // les pieds
        ctx.fillStyle = "#C3B9E6"; ctx.beginPath(); ctx.moveTo(160, 196); ctx.lineTo(172, 206); ctx.lineTo(172, 352); ctx.lineTo(160, 344); ctx.closePath(); ctx.fill(); ctx.stroke();   // le flanc, qui donne l'épaisseur
        ctx.fillStyle = "#FBFAFE"; ctx.beginPath(); ctx.roundRect(58, 196, 102, 148, 5); ctx.fill(); ctx.stroke();   // le caisson
        ctx.fillStyle = "#D7D0EF"; ctx.fillRect(58, 196, 102, 26); ctx.strokeRect(58, 196, 102, 26);  // le bandeau du ventilateur
        ctx.fillStyle = G; rond(72, 209, 3.2); ctx.fill(); ctx.fillStyle = "rgba(38,7,109,.4)"; for (let x = 90; x < 150; x += 7) ctx.fillRect(x, 204, 3, 10);
        const vitre = ctx.createLinearGradient(66, 228, 152, 300); vitre.addColorStop(0, "#DDF0FA"); vitre.addColorStop(0.5, "#F6FBFE"); vitre.addColorStop(1, "#CFE7F5");
        ctx.fillStyle = vitre; ctx.beginPath(); ctx.moveTo(66, 230); ctx.lineTo(152, 230); ctx.lineTo(152, 304); ctx.lineTo(66, 304); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(76, 290); ctx.lineTo(104, 238); ctx.moveTo(90, 292); ctx.lineTo(112, 252); ctx.stroke();   // les reflets
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.fillStyle = "#EDEAF6"; ctx.fillRect(58, 304, 102, 40); ctx.strokeRect(58, 304, 102, 40);
        for (const x of [88, 130]) { ctx.fillStyle = V; ctx.beginPath(); ctx.ellipse(x, 324, 13, 11, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(38,7,109,.35)"; ctx.beginPath(); ctx.ellipse(x, 324, 6, 5, 0, 0, 6.3); ctx.fill(); }
        // Au fond à droite : deux étagères de flacons, avec leur tranche, et l'horloge de la salle.
        for (const y of [250, 304]) {
          ctx.fillStyle = "rgba(38,7,109,.5)"; ctx.fillRect(206, y, 96, 4); ctx.fillStyle = "rgba(38,7,109,.25)"; ctx.beginPath(); ctx.moveTo(206, y + 4); ctx.lineTo(302, y + 4); ctx.lineTo(296, y + 9); ctx.lineTo(212, y + 9); ctx.closePath(); ctx.fill();
          [20, 48, 76].forEach((dx, i) => flacon(ctx, 206 + dx, y - 14, 0, FANIONS[(i + (y > 260 ? 3 : 0)) % 6]));
        }
        trait(ctx, 2); ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.fillStyle = "#FBFAFE"; rond(254, 170, 15); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(254, 170); ctx.lineTo(254, 160); ctx.moveTo(254, 170); ctx.lineTo(261, 174); ctx.stroke();
        ctx.globalAlpha = 1;
        // Les plafonniers : leur lumière tombe sur le préparateur, et monte avec le bonus de série.
        for (const m of [0, 1]) {
          const x0 = m ? 248 : 112, xc = (m ? 222 : 138) + (calme ? 0 : Math.sin(t * 1.3 + m * 2) * 14 * (k ? 1 : 0.3));
          const g = ctx.createLinearGradient(x0, 58, xc, TW_SOL); g.addColorStop(0, "rgba(236,213,103," + (0.14 + 0.12 * k) + ")"); g.addColorStop(1, "rgba(236,213,103,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 30, 58); ctx.lineTo(x0 + 30, 58); ctx.lineTo(xc + 84, TW_SOL); ctx.lineTo(xc - 84, TW_SOL); ctx.closePath(); ctx.fill();
          ctx.fillStyle = k ? "#FFF6C9" : "#FFFFFF"; ctx.strokeStyle = "rgba(38,7,109,.4)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 - 40, 50); ctx.lineTo(x0 + 40, 50); ctx.lineTo(x0 + 32, 62); ctx.lineTo(x0 - 32, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // La guirlande de fanions, sous le bandeau : elle s'illumine fanion après fanion avec la série.
        const yG = x => 46 + 16 * Math.sin(Math.PI * x / W);
        ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, yG(x)); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const x = 15 + i * 30, y = yG(x), vif = i < s.serie;
          ctx.fillStyle = FANIONS[i % 6]; ctx.globalAlpha = vif ? 1 : 0.38; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 15); ctx.closePath(); ctx.fill();
          if (vif) { ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
      }
      const tAff = () => s.t + s.acc;
      function preparateur() {
        const t = tAff();
        ctx.fillStyle = "rgba(38,7,109,.13)"; ctx.beginPath(); ctx.ellipse(180, TW_SOL + 3, 60, 7, 0, 0, 6.3); ctx.fill();
        trait(ctx, 10); ctx.beginPath(); ctx.moveTo(168, 416); ctx.lineTo(168, TW_SOL - 4); ctx.moveTo(192, 416); ctx.lineTo(192, TW_SOL - 4); ctx.stroke();
        const hy = m => TW_YH + 3 + (!calme && t - s.geste[m] < 0.12 ? -5 : 0);
        if (!calme && t - secousse < 0.3) ctx.translate(Math.sin((t - secousse) * 60) * 2.5, 0);       // un sursaut quand un objet tombe
        for (const m of [0, 1]) {                                                                    // les bras, levés vers les gants
          const ex = 180 + (m ? 24 : -24), bras = () => { ctx.beginPath(); ctx.moveTo(ex, 364); ctx.quadraticCurveTo((ex + TW_MX[m]) / 2 + (m ? 10 : -10), 392, TW_MX[m], hy(m) + 8); ctx.stroke(); };
          trait(ctx, 15); bras(); ctx.strokeStyle = C; ctx.lineWidth = 9; bras();
        }
        trait(ctx, 3); ctx.fillStyle = C;                                                            // la blouse
        ctx.beginPath(); ctx.moveTo(154, 352); ctx.lineTo(206, 352); ctx.quadraticCurveTo(216, 392, 213, 424); ctx.lineTo(147, 424); ctx.quadraticCurveTo(144, 392, 154, 352); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 168, 376, 24, 24);
        ctx.fillStyle = "#F4D6BF"; rond(180, 326, 20); ctx.fill(); ctx.stroke();                     // la tête, la charlotte, le masque
        ctx.fillStyle = B; ctx.beginPath(); ctx.ellipse(180, 319, 24, 17, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(165, 331, 30, 14, 6); ctx.fill(); ctx.stroke();
        // Les yeux suivent l'objet qui vole.
        const v = s.batons.find(b => b.etat === "vol" || b.etat === "chute"), a = v ? Math.atan2(v.y - 324, v.x - 180) : -Math.PI / 2;
        ctx.fillStyle = N; for (const x of [173, 187]) { rond(x + Math.cos(a) * 1.8, 325 + Math.sin(a) * 1.8, 2.3); ctx.fill(); }
        for (const m of [0, 1]) {                                                                    // les gants
          const bloque = s.gel[m] > t;
          trait(ctx, 3); ctx.fillStyle = bloque ? "#C9C3DA" : t - s.geste[m] < 0.12 ? Y : V; rond(TW_MX[m], hy(m), 13); ctx.fill(); ctx.stroke();
        }
      }
      function dessiner() {
        const t = tAff();
        decor();
        // Les deux côtés à toucher, au pied de la scène.
        for (const m of [0, 1]) {
          const bloque = s.gel[m] > t, vif = t - s.geste[m] < 0.12;
          ctx.fillStyle = bloque ? "rgba(216,64,43,.22)" : vif ? Y : "rgba(38,7,109,.1)"; ctx.beginPath(); ctx.roundRect(m ? 186 : 10, 447, 164, 26, 13); ctx.fill();
          texte(ctx, m ? (tactile ? "DROITE" : "DROITE →") : (tactile ? "GAUCHE" : "← GAUCHE"), m ? 268 : 92, 461, 12, bloque ? "rgba(216,64,43,.8)" : "rgba(38,7,109,.6)");
        }
        ctx.save(); preparateur(); ctx.restore();
        // Le repère de rythme : un anneau se referme sur le gant où l'objet va retomber.
        if (!clos) for (const b of s.batons) {
          if (b.etat !== "vol") continue;
          const r = b.t1 - t;
          if (r > 0.75 || r < -RTW.juste) continue;
          ctx.globalAlpha = borne(1.15 - r / 0.75, 0, 1); ctx.strokeStyle = Math.abs(r) <= RTW.parfait ? O : N; ctx.lineWidth = Math.abs(r) <= RTW.parfait ? 4.5 : 3;
          rond(TW_MX[b.m1], TW_YH + 3, 16 + Math.max(0, r) * 62); ctx.stroke(); ctx.globalAlpha = 1;
        }
        for (const b of s.batons) {
          if (t < b.entree || b.absent) continue;
          if (!calme && b.etat === "vol") {
            const k = bonus();
            if (k) {                                                                                 // en combo, l'objet traîne un ruban à sa couleur
              ctx.strokeStyle = TEINTES[b.k]; ctx.lineCap = "round";
              let o = placerTwirling(Object.assign({}, b), t);
              for (let i = 1; i <= 4 + 3 * k; i++) { const q = placerTwirling(Object.assign({}, b), Math.max(b.t0, t - i * 0.022)); ctx.globalAlpha = 0.5 * (1 - i / (5 + 3 * k)); ctx.lineWidth = 7 - i * 0.4; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke(); o = q; }
              ctx.globalAlpha = 1;
            }
            for (let i = 3; i >= 1; i--) { const o = placerTwirling(Object.assign({}, b), t - i * 0.03); spatule(o.x, o.y, o.rot, TEINTES[b.k], 0.1); }
          }
          const o = b.etat === "vol" || b.etat === "chute" ? placerTwirling(Object.assign({}, b), t) : b;
          spatule(o.x + (b.etat === "main" ? (b.k - 1) * 5 : 0), o.y - (b.etat === "main" ? 6 : 0), o.rot, TEINTES[b.k], 1);
        }
        if (!clos) confettis();
        function confettis() { for (const q of parts) {
          const a = 1 - q.age / q.vie;
          if (q.k === "r") {                                                                         // un ruban : il descend en ondulant
            ctx.globalAlpha = Math.min(1, a * 3) * 0.9; ctx.strokeStyle = q.c; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.beginPath();
            for (let i = 0; i <= 9; i++) ctx.lineTo(q.x + Math.sin(q.age * 6 + i * 0.75 + q.tour) * q.r, q.y - i * 6);
            ctx.stroke();
          } else if (q.k === "p") {                                                                  // une paillette : une étoile à quatre branches qui scintille
            ctx.globalAlpha = a * (0.45 + 0.55 * Math.abs(Math.sin(q.age * 18 + q.tour))); ctx.fillStyle = q.c; ctx.beginPath();
            for (let i = 0; i < 8; i++) { const r = i % 2 ? q.r * 0.3 : q.r, b = i * Math.PI / 4; ctx.lineTo(q.x + Math.cos(b) * r, q.y + Math.sin(b) * r); }
            ctx.fill();
          } else { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.tour); ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(-q.r, -q.r * 0.6, q.r * 2, q.r * 1.2); ctx.restore(); }
        }
        ctx.globalAlpha = 1; }
        if (!clos) TERRAIN.dessus(ctx, s, t);
        // Les annonces : l'entrée des spatules, les combos.
        const b2 = s.batons[1], b3 = s.batons[2];
        const annonce = (txt, y, fond, encre) => { ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(40, y - 16, 280, 32, 16); ctx.fill(); texte(ctx, txt, 180, y + 1, 15, encre); };
        if (!clos && b2.liste.length && t > b2.entree && t < b2.entree + 2.4) annonce("Et maintenant, un infuseur !", 120, N, Y);
        if (!clos && s.trois !== null && t < s.troisT + 2.6) annonce(s.trois ? "Bouquet final : trois à la fois !" : "La seconde seringue reste dans son sachet", 120, s.trois ? O : N, s.trois ? N : C);
        if (pop && !clos && t - pop.t < 1.1) {
          const a = t - pop.t, z = calme ? 1 : 1 + 0.35 * Math.max(0, 1 - a * 6);
          ctx.save(); ctx.translate(180, pop.bas ? 270 : 164); ctx.scale(z, z); ctx.globalAlpha = Math.min(1, (1.1 - a) * 3);
          trait(ctx, 3); ctx.fillStyle = pop.c; ctx.beginPath(); ctx.roundRect(-96, -17, 192, 34, 17); ctx.fill(); ctx.stroke();
          texte(ctx, pop.txt, 0, 1, 16, N); ctx.restore();
        }
        // Le résultat du dernier geste.
        const dtE = s.t - s.evT, e = s.ev;
        if (e && dtE < 0.8 && !clos) {
          if (e.q) {
            if (!calme && e.q === 3) { ctx.globalAlpha = 1 - dtE / 0.8; ctx.strokeStyle = O; ctx.lineWidth = 4; rond(TW_MX[e.m], TW_YH + 3, 18 + dtE * 40); ctx.stroke(); ctx.globalAlpha = 1; }
            const x = e.m ? 286 : 74, y = 388 - (calme ? 0 : Math.min(dtE, 0.3) * 20);
            ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(x - 62, y - 14, 124, 28, 14); ctx.fill();
            texte(ctx, e.q < 0 ? "Dans le vide −" + RTW.vide : ["", "Juste", "Bien", "Parfait !"][e.q] + " +" + e.gain, x, y + 1, e.q < 0 ? 13 : 14, e.q === 3 ? Y : e.q < 0 ? P : C);
          } else texte(ctx, "À terre… on ramasse !", 180, 290, 14, "rgba(38,7,109,.75)");
        }
        if (s.serie >= 2 && !clos) {                                                                  // le compteur de série, et ses trois pastilles de bonus
          const k = bonus();
          ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(112, 72, 136, 24, 12); ctx.fill();
          texte(ctx, "Série " + s.serie, 158, 85, 13, k ? Y : C);
          for (let i = 0; i < RTW.bonus; i++) { ctx.fillStyle = i < k ? [V, Y, O][i] : "rgba(255,251,242,.25)"; rond(206 + i * 14, 84, 4.6); ctx.fill(); }
        }
        if (t < 6 && !clos && !joue) {
          ctx.globalAlpha = Math.min(1, 6 - t) * 0.94;
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(14, 196, 332, 46, 16); ctx.fill();
          texte(ctx, tactile ? "Touchez le côté où la seringue retombe," : "Cliquez le côté où elle retombe (ou ← →),", 180, 211, 13, Y);
          texte(ctx, "pile quand elle arrive dans le gant", 180, 228, 13, Y);
          ctx.globalAlpha = 1;
        }
        const n = noteTwirling(s);
        bandeau(ctx, s.points + " pts · " + n + "/10" + (n < 10 ? " · palier à " + palierTwirling(s, n) : ""), duree - s.t, duree);
        if (clos) {
          // Le tableau final : la note en grand au cœur du logo de l'unité, et quelques chiffres de la partie.
          ctx.fillStyle = "rgba(38,7,109,.8)"; ctx.fillRect(0, 39, W, H - 39);
          const z = calme ? 1 : 1 + 0.03 * Math.sin(tFin * 3) + 0.25 * Math.max(0, 1 - tFin * 4);
          ctx.save(); ctx.translate(180, 196); ctx.scale(z, z);
          ctx.fillStyle = C; rond(0, 0, 124); ctx.fill();
          if (logo.complete && logo.naturalWidth) { ctx.save(); if (!calme) ctx.rotate(Math.sin(tFin * 0.9) * 0.05); ctx.drawImage(logo, -122, -119, 244, 244); ctx.restore(); }
          trait(ctx, 4); ctx.fillStyle = N; rond(0, 0, 60); ctx.fill(); ctx.strokeStyle = Y; ctx.stroke();
          texte(ctx, String(n), n === 10 ? -14 : -10, -3, 62, Y); texte(ctx, "/10", n === 10 ? 38 : 30, 12, 20, C);
          ctx.restore();
          const stats = [[s.points, s.points > 1 ? "points" : "point"], [s.pris + "/" + s.choree.length, "rattrapées"], [s.q[3], s.q[3] > 1 ? "parfaits" : "parfait"], [s.meilleure, "série max"]];
          ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(12, 340, 336, 64, 16); ctx.fill(); trait(ctx, 3); ctx.stroke();
          stats.forEach((q, i) => { const x = 54 + i * 84; texte(ctx, String(q[0]), x, 363, 21, N); texte(ctx, q[1], x, 387, 11, "rgba(38,7,109,.7)"); if (i) { ctx.strokeStyle = "rgba(38,7,109,.18)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 42, 350); ctx.lineTo(x - 42, 394); ctx.stroke(); } });
          texte(ctx, s.trois ? "Bouquet final à trois réussi !" : n >= 5 ? "Belle parade !" : "La parade est libérée", 180, 424, 14, Y);
          confettis();                                                                               // rubans et paillettes passent devant le tableau
        }
      }
      const arret = boucle(dt => {
        vu = performance.now();
        if (!clos) {
          pasTwirling(s, dt); effets(dt);
          if (s.fini) {
            clos = true; serieVue = s.serie; vib("fin"); if (s.points) { rubans(14); paillettes(180, 196, 30, 150); }
            const n = noteTwirling(s), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
            const bilan = pl(s.pris, "rattrapage", "rattrapages") + " sur " + s.choree.length + ", dont " + pl(s.q[3], "parfait", "parfaits") + ", meilleure série de " + s.meilleure + (s.trois ? ", bouquet final à trois objets" : "") + " : " + pl(s.points, "point", "points") + ", soit " + n + " sur 10 (1 à 3 points selon la justesse du geste, jusqu'à 3 de bonus de série, 1 point perdu par geste dans le vide ; 10 sur 10 à partir de " + palierTwirling(s, 9) + " points).";
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brutTwirling(s)); }, 3600);
          }
        } else {
          // Le tableau final : la fête continue quelques secondes, plus fournie quand la note est bonne.
          tFin += dt; effets(dt);
          if (noteTwirling(s) >= 5 && tFin > salve) { salve += 0.7; rubans(6); paillettes(180, 196, 14, 160); }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.twirling = twirling;
    Object.assign(api._coeur, { REGL_TWIRLING: RTW, TW_MX, TW_YH, choreeTwirling, creerTwirling, pasTwirling, frapperTwirling, noteTwirling, brutTwirling, palierTwirling, gainTwirling });
  }
  /* ----- Fin [twirling] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
