/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   Le tir en suspension de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.handball(TERRAIN) rend un jeu neuf { handball(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-adversaires.js). */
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
  root.PharmacoSouvenir_handball = 1;
  root.PharmacoSouvenirCopies.handball = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
  /* ----- Repère [handball] : le handball ----- */
  // Le tir en suspension. Vue de derrière et de haut, face au but : le tireur reçoit le ballon, prend ses trois appuis d'élan (pas un de
  // plus : au quatrième, « marcher »), décolle devant le mur de défenseurs, vise en l'air et arme son bras ; le tir part quand on relâche.
  // Trois tirs (demande du pharmacien, 9 décembre) : en force (relâché au sommet du saut, tendu), en lob (relâché à la redescente, jauge
  // basse : une cloche lente qui passe au-dessus d'un gardien sorti de sa ligne) et à rebond (viseur posé au sol devant le but : le ballon
  // rebondit avant d'entrer, le gardien le lit plus tard). Le mur saute, bras levés, et couvre une partie du but (son ombre se lit dans la
  // cage et au sol) ; le gardien suit le bras du tireur, puis plonge, ou recule face au lob ; il sort parfois de sa ligne (le lob s'ouvre)
  // ou prend une garde haute, bras levés (le bas et le rebond s'ouvrent).
  // Trois buts d'affilée : la défense fait faute, jet de sept mètres (trois secondes pour tirer, seul face au gardien avancé).
  // La défense monte d'un cran tous les deux buts : mur plus haut, plus mobile, à trois ; gardien plus vif, qui sort plus souvent.
  // Tout le jeu vit dans ce bloc (cœur, dessin, inscription) : aucun nom ne déborde sur les jeux voisins.
  {
    /* --- Le cœur : règles et mécanique, sans navigateur --- */
    // Réglages étalonnés par simulation (node outils/etalon-handball.js) : ils fixent la difficulté. Unités réelles (m, s, m/s).
    // L'élan : pas : durée d'un appui ; y0, y3 : distance au but au départ et au troisième appui ; aile : décalage des postes d'arrière ;
    //  fenE : écart (s) au troisième appui qui annule l'élan ; tolE : délai après le troisième appui avant le « marcher ».
    // La suspension : ralenti : part du temps réel pendant le saut (on a le temps de viser) ; h0, h1 : hauteur du saut sans élan, avec un élan
    //  parfait ; bras : hauteur de la main au-dessus des pieds ; court : vitesse vers l'avant en l'air ; armeMin : temps de saut avant lequel
    //  le bras n'est pas armé ; fenP : écart au sommet du saut (en part de la montée) qui annule la puissance ; v0, v1 : vitesse du ballon
    //  sans puissance, à pleine puissance ; rb : rayon du ballon ; clavier : vitesse du viseur aux flèches ;
    //  houle0, houleN, houleE : flottement du viseur (base, par cran de défense, par manque d'élan).
    // Les genres de tir : lobC : au-dessus de cette hauteur visée (la barre est à 2 m), le tir part en lob (demande du pharmacien, 9 décembre :
    //  sans timing à trouver) ; lobA0, lobA1 : là où il retombe dans la cage, viseur juste au-dessus de lobC, viseur tout en haut ;
    //  lob0 : hauteur du sommet de la cloche au-dessus du plus haut de la main ou du point d'arrivée ;
    //  rebY : mètres devant le but par mètre de viseur sous la ligne ; rebMin, rebMax : point de rebond le plus proche, le plus loin ;
    //  rebV : part de la vitesse gardée par un tir à rebond ; rebE, rebH : ce que le rebond rend de la vitesse verticale, horizontale ;
    //  rebX, rebZ : sa main, écartée sur le côté et plus basse (bras bas).
    // Le mur : demi : demi-largeur d'un défenseur bras levés, demiBas : sous les épaules (epaule : leur hauteur) ; base0, baseN : hauteur des
    //  mains, pieds au sol (base, par cran) ; ecart : entre deux défenseurs ; decal : ce que la place du mur varie (un côté s'ouvre) ;
    //  trois : cran à partir duquel ils sont trois ; saut0, sautN : hauteur de leur saut ; react0, reactN : leur
    //  retard sur le tireur ; glisseN : leur pas chassé, par cran.
    // Le gardien : gy : avancée devant sa ligne ; sortie0, sortieN, gyS0, gyS1 : il sort de sa ligne (probabilité, par cran ; avancée, et ce
    //  qu'elle varie) ; garde0, gardeN, basH, zBasH : il prend une garde haute, bras levés (probabilité, par cran ; ce qu'un ballon
    //  au ras du sol lui retire alors, jusqu'à quelle hauteur : il ne perd plus rien en haut) ; R0, RN : ce qu'il couvre sans bouger (base, par cran) ; suit0, suitN, gv0, gvN, gmax : il se décale vers le côté visé (part, par cran ;
    //  vitesse, par cran ; limite) ; gacc, gk : son accélération, sa raideur (il ralentit en arrivant à sa place) ; tr0, trN : temps de réaction au tir ; vd0, vdN : vitesse du plongeon ; haut : ce que la hauteur lui
    //  retire, bas, zBas : ce qu'un ballon au ras du sol lui retire ; hautG : le plus haut qu'il touche ; trLob, recul : face au lob, son
    //  retard et sa vitesse de recul vers sa ligne ; trReb : son retard sur un ballon qui a rebondi devant lui.
    // Le jet de sept mètres : y7, gy7, bras7 : places du tireur, du gardien avancé (sort7 : une fois sur combien), hauteur de la main ; per7 : période de la jauge de puissance ;
    //  delai7 : secondes pour tirer après le coup de sifflet (siffle) ; suit7, gv7 : le gardien y suit de plus près, plus vite.
    // Le concours : passe : durée de la passe ; bon, rate : durée du verdict ; palier : buts par cran de défense, nmax : dernier cran ;
    //  serie7 : buts d'affilée qui valent un jet de sept mètres ; pts : barème d'un but (base, placement, puissance, élan, lucarne, feinte,
    //  lob, rebond) ; sept : coefficient d'un but sur jet de sept mètres ; serie, seriemax : prime par but d'affilée ;
    //  ficheMin, ficheMax : la fiche d'ouverture, chrono en pause (pas avant, d'office après) ; plafond : borne du score brut ; seuils : notes.
    const RHB = { g: 9.81, pas: 0.42, y0: 12.3, y3: 9.6, aile: 1.9, fenE: 0.2, tolE: 0.3,
      ralenti: 0.45, h0: 0.36, h1: 0.8, bras: 2.15, court: 2.3, armeMin: 0.07, fenP: 0.8, v0: 15, v1: 27, rb: 0.095, clavier: 2.6, houle0: 0.03, houleN: 0.018, houleE: 0.12,
      lobC: 2.12, lobA0: 1.55, lobA1: 1.9, lob0: 1.85, rebY: 2.6, rebMin: 0.5, rebMax: 3.4, rebV: 0.85, rebE: 0.62, rebH: 0.85, rebX: 0.5, rebZ: 0.6,
      demi: 0.28, demiBas: 0.22, epaule: 1.45, base0: 1.9, baseN: 0.05, ecart: 0.78, decal: 1.3, trois: 5, saut0: 0.06, sautN: 0.04, react0: 0.36, reactN: 0.036, glisseN: 0.07,
      gy: 0.7, sortie0: 0.15, sortieN: 0.035, garde0: 0.18, gardeN: 0.035, basH: 0.55, zBasH: 0.8, gyS0: 1.5, gyS1: 0.8, R0: 0.28, suit0: 0.2, suitN: 0.05, gv0: 1, gvN: 0.25, gmax: 1, gacc: 22, gk: 20, RN: 0.025, tr0: 0.36, trN: 0.022, vd0: 2.2, vdN: 0.28,
      haut: 0.35, bas: 0.15, zBas: 0.4, hautG: 2.55, trLob: 0.3, recul: 1.0, trReb: 0.18,
      y7: 7, gy7: 2.4, sort7: 0.5, bras7: 2.1, per7: 0.9, delai7: 3, siffle: 0.7, suit7: 0.8, gv7: 1.3,
      passe: 0.6, bon: 1.1, rate: 0.95, palier: 2, nmax: 7, serie7: 3, pts: { but: 40, coin: 60, force: 30, elan: 20, lucarne: 20, feinte: 25, lob: 40, rebond: 40 }, sept: 1.25, serie: 0.1, seriemax: 10,
      ficheMin: 0.7, ficheMax: 12, plafond: 8000, seuils: [70, 200, 380, 600, 880, 1200, 1650, 2300, 3000, 3900] };
    const HB_PAS = 1 / 240, HB_L = 1.5, HB_HT = 2;                                                  // demi-largeur et hauteur du but (m)
    // La ligne de zone : à 6 m du but, droite devant la cage, en quart de cercle autour de chaque poteau.
    const zoneHB = x => Math.abs(x) <= HB_L ? 6 : Math.sqrt(Math.max(0, 36 - Math.pow(Math.abs(x) - HB_L, 2)));
    // Le seul hasard : le poste du tireur, la place et la détente du mur, le flottement du viseur, tirés d'une graine (reproductible dans l'étalon).
    const creerHandball = graine => {
      let a = graine || 20261209;
      const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return { t: 0, acc: 0, h, phase: "fiche", tp: 0, n: 0, type: "neuf", poste: 0, niveau: 0, tireur: { x: 0, y: RHB.y0, z: 0 }, q: 0, tau: 0, vz: 0, ta: 0, p: 0, lache: false,
        cx: 0, cz: 1, ax: 0, az: 1, kx: 0, kz: 0, ph: [0, 0], mur: [], gk: { x: 0, x0: 0, y: RHB.gy, sens: 0 }, res: null, bt: 0, gain: 0,
        points: 0, buts: 0, tirs: 0, attaques: 0, serie: 0, serieMax: 0, lucarnes: 0, feintes: 0, lobs: 0, rebonds: 0, septs: 0, vmax: 0, septDu: false, journal: [], fini: false };
    };
    const niveauHB = s => Math.min(RHB.nmax, Math.floor(s.buts / RHB.palier));
    const sommetHB = s => s.vz / RHB.g;                                                              // l'instant (temps du saut) du sommet
    // La main qui tient le ballon : le point d'où part le tir.
    //  Le tir à rebond part bras bas, écarté sur le côté visé (rebX plus loin, rebZ plus bas) : il passe à côté des défenseurs.
    const mainHB = (s, genre, x) => { const z = s.type === "sept" ? RHB.bras7 : s.tireur.z + RHB.bras; return genre === "rebond" ? { x: s.tireur.x + (x >= s.tireur.x ? 1 : -1) * RHB.rebX, y: s.tireur.y, z: z - RHB.rebZ } : { x: s.tireur.x, y: s.tireur.y, z }; };
    const vitesseHB = p => RHB.v0 + (RHB.v1 - RHB.v0) * p;
    // Le genre du tir s'il partait maintenant, visé en (x, c) : c, hauteur dans le plan du but, ou sous zéro, point du sol devant le but.
    //  Viseur au sol : rebond ; viseur au-dessus de la barre (plus haut que lobC) : lob ; sinon, tir en force. Le moment du relâcher n'y change rien.
    const genreHB = (s, c) => c < 0 ? "rebond" : c > RHB.lobC ? "lob" : "force";
    // Le point d'arrivée d'un lob dans la cage, pour un viseur à la hauteur c (au-dessus de la barre).
    const arriveeLobHB = c => RHB.lobA0 + (RHB.lobA1 - RHB.lobA0) * borne((c - RHB.lobC) / (2.5 - RHB.lobC), 0, 1);
    // Un segment de vol libre (pesanteur seule) : parti de o à l'instant t0, vitesses vx, vy (vers le but, donc négative), vz.
    const segHB = (o, t0, vx, vy, vz) => ({ o, t0, vx, vy, vz });
    const versHB = (o, x, y, z, T, t0) => segHB(o, t0 || 0, (x - o.x) / T, (y - o.y) / T, (z - o.z) / T + 0.5 * RHB.g * T);
    // Une trajectoire : un segment, ou deux pour un tir à rebond. pos(t), vit(t) ; quand(y) : l'instant où le ballon passe à y mètres du but.
    const trajHB = segs => {
      const seg = t => { let k = segs.length - 1; while (k > 0 && t < segs[k].t0) k--; return segs[k]; };
      return { segs,
        pos: t => { const g = seg(t), d = t - g.t0; return { x: g.o.x + g.vx * d, y: g.o.y + g.vy * d, z: g.o.z + g.vz * d - 0.5 * RHB.g * d * d }; },
        vit: t => { const g = seg(t); return { x: g.vx, y: g.vy, z: g.vz - RHB.g * (t - g.t0) }; },
        quand: y => { for (let k = 0; k < segs.length; k++) { const g = segs[k], d = (y - g.o.y) / g.vy, fin = k + 1 < segs.length ? segs[k + 1].t0 - g.t0 : Infinity; if (d >= -1e-9 && d <= fin + 1e-9) return g.t0 + Math.max(0, d); } return null; } };
    };
    // Le vol d'un tir visé en (x, c), à la puissance p, selon son genre : { o (la main), v (vitesse au départ), tr (trajectoire), T (arrivée
    //  dans le plan du but), yb (point de rebond) }.
    //  En force : tendu, la vitesse croît avec la puissance. En lob : la cloche qui monte à lob0 au-dessus de son départ ou de son arrivée, et retombe sous la barre (arriveeLobHB).
    //  À rebond : droit vers le sol, puis le rebond (il garde rebH de sa vitesse horizontale, rend rebE de sa vitesse verticale).
    const tirHB = (s, x, c, p, genre) => {
      const o = mainHB(s, genre, x), g = RHB.g;
      if (genre === "rebond") {
        const yb = borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax), v = vitesseHB(p) * RHB.rebV, T1 = Math.hypot(x - o.x, yb - o.y, o.z) / v, a = versHB(o, x, yb, 0, T1);
        const b = segHB({ x, y: yb, z: 0 }, T1, a.vx * RHB.rebH, a.vy * RHB.rebH, -(a.vz - g * T1) * RHB.rebE);
        return { o, v, yb, tr: trajHB([a, b]), T: T1 + yb / -b.vy };
      }
      if (genre === "lob") {
        const ca = arriveeLobHB(c), som = Math.max(o.z, ca) + RHB.lob0, T = Math.sqrt(2 * (som - o.z) / g) + Math.sqrt(2 * (som - ca) / g), a = versHB(o, x, 0, ca, T);
        return { o, v: Math.hypot(a.vx, a.vy, a.vz), tr: trajHB([a]), T };
      }
      const v = vitesseHB(p), T = Math.hypot(x - o.x, o.y, c - o.z) / v;
      return { o, v, tr: trajHB([versHB(o, x, 0, c, T)]), T };
    };
    // Le mur : le premier défenseur que le ballon touche (corps sous les épaules, bras levés au-dessus), ou rien.
    const murHB = (s, w) => {
      for (let i = 0; i < s.mur.length; i++) {
        const m = s.mur[i], t = w.tr.quand(m.y); if (t === null) continue;
        const q = w.tr.pos(t), l = (q.z > RHB.epaule ? RHB.demi : RHB.demiBas) + RHB.rb;
        if (Math.abs(q.x - m.x) < l && q.z < m.haut + RHB.rb) return { i, t };
      }
      return null;
    };
    // Le gardien : sa portée de côté croît après son temps de réaction ; il ne touche rien au-dessus de hautG, perd un peu au ras du sol, lit
    //  plus tard un ballon qui a rebondi devant lui ; face au lob, il recule vers sa ligne : la rencontre se fait là où ils se croisent.
    const gardienHB = (s, w, genre) => {
      const g = s.gk, n = s.niveau, tr = RHB.tr0 - RHB.trN * n + (genre === "lob" ? RHB.trLob : 0);
      let yk = g.y, t = w.tr.quand(yk);
      if (genre === "lob") for (let k = 0; k < 6 && t !== null; k++) { yk = Math.max(0.05, g.y - RHB.recul * Math.max(0, t - tr)); t = w.tr.quand(yk); }
      if (t === null) return null;
      const k = w.tr.pos(t), reb = w.tr.segs.length > 1 && t >= w.tr.segs[1].t0;
      const hg = g.garde === "haute", zb = hg ? RHB.zBasH : RHB.zBas;
      const portee = RHB.R0 + RHB.RN * n + (RHB.vd0 + RHB.vdN * n) * Math.max(0, t - tr - (reb ? RHB.trReb : 0)) - (hg ? 0 : RHB.haut * Math.max(0, k.z - 1.3)) - (hg ? RHB.basH : RHB.bas) * Math.max(0, zb - k.z) / zb;
      return { k, t, yk, portee, trk: tr + (reb ? RHB.trReb : 0), prend: Math.abs(k.x - g.x) <= portee + RHB.rb && k.z <= RHB.hautG + RHB.rb };
    };
    // Ce que donnerait un tir visé en (x, c) à la puissance p (genre : celui du moment, sauf s'il est donné), tout de suite : contré par le
    //  mur, hors cadre, sur le cadre, arrêté, ou but. xa, za : là où le ballon passe le plan du but.
    const issueHB = (s, x, c, p, genre) => {
      genre = genre || genreHB(s, c, p);
      const w = tirHB(s, x, c, p, genre), e = w.tr.pos(w.T), rb = RHB.rb, g = s.gk;
      const r = { genre, ax: x, c, p, v: w.v, T: w.T, o: w.o, tr: w.tr, yb: w.yb, xa: e.x, za: Math.max(rb, e.z), type: "but", fin: w.T };
      const mu = murHB(s, w); if (mu) { r.type = "contre"; r.qui = mu.i; r.fin = mu.t; return r; }
      const ex = Math.abs(r.xa) - HB_L, ez = r.za - HB_HT;
      if (ex > rb || ez > rb) { r.type = ex > rb ? "cote" : "dessus"; return r; }
      if (ex > -rb || ez > -rb) { r.type = ex > -rb ? "poteau" : "barre"; return r; }
      const gk = gardienHB(s, w, genre);
      if (gk) { r.pk = gk.k; r.yk = gk.yk; r.tk = gk.t; r.portee = gk.portee; r.trk = gk.trk; if (gk.prend) { r.type = "arret"; r.fin = gk.t; return r; } }
      // Le placement : loin du centre, haut. La lucarne : le coin haut. La feinte : le gardien parti de l'autre côté.
      r.coin = 0.6 * borne((Math.abs(r.xa) - 0.45) / 0.9, 0, 1) + 0.4 * borne((r.za - 0.9) / 0.95, 0, 1);
      r.lucarne = Math.abs(r.xa) > 1.1 && r.za > 1.55;
      r.feinte = !!gk && Math.abs(g.x - g.x0) >= 0.25 && (gk.k.x - g.x) * (g.x - g.x0) < 0;
      return r;
    };
    // L'ombre du mur : les points visés que le mur contrerait pour le tir qui partirait maintenant, dans la cage (genre du moment) et au sol
    //  (tir à rebond). Une grille de cases : [x, c] de leur centre.
    const HB_OX = Array.from({ length: 23 }, (_, i) => -1.65 + i * 0.15), HB_OC = Array.from({ length: 14 }, (_, i) => 0.075 + i * 0.15).concat(Array.from({ length: 8 }, (_, i) => -0.075 - i * 0.15));
    const ombreHB = s => {
      const l = [];
      if (s.mur.length) for (const x of HB_OX) for (const c of HB_OC) if (murHB(s, tirHB(s, x, c, s.p, genreHB(s, c)))) l.push([x, c]);
      return l;
    };
    const gainHB = (s, r) => {
      const pt = RHB.pts, sept = s.type === "sept", tir = r.genre === "lob" ? pt.lob : pt.force * r.p + (r.genre === "rebond" ? pt.rebond : 0);
      return Math.round((pt.but + pt.coin * r.coin + tir + pt.elan * (sept ? 0.5 : s.q) + (r.lucarne ? pt.lucarne : 0) + (r.feinte ? pt.feinte : 0)) * (sept ? RHB.sept : 1) * (1 + RHB.serie * Math.min(s.serie, RHB.seriemax)));
    };
    // Une nouvelle attaque : la passe, puis l'élan (ou le coup de sifflet du jet de sept mètres).
    const attaqueHB = s => {
      const sept = s.septDu, n = s.niveau = niveauHB(s);
      s.septDu = false; s.n++; s.attaques++; s.type = sept ? "sept" : "neuf"; s.phase = "passe"; s.tp = 0; s.res = null; s.lache = false; s.q = 0; s.p = 0; s.tau = 0; s.ta = 0; s.gain = 0;
      s.ph = [s.h() * 6.283, s.h() * 6.283];
      if (sept) { s.septs++; s.poste = 0; s.tireur = { x: 0, y: RHB.y7, z: 0 }; s.mur = []; const av = s.h() < RHB.sort7; s.gk = { x: 0, x0: 0, y: av ? RHB.gy7 : RHB.gy, sens: 0, sorti: av, garde: "mi" }; }   // au jet de 7 m, il avance une fois sur deux
      else {
        s.poste = Math.floor(s.h() * 3) - 1;
        const xs = s.poste * RHB.aile, c = xs * 0.73 + (s.h() - 0.5) * RHB.decal, nb = TERRAIN.mur(n, n < RHB.trois ? 2 : 3), base = RHB.base0 + RHB.baseN * n;
        s.tireur = { x: xs * 1.12, y: RHB.y0, z: 0 };
        s.mur = []; for (let i = 0; i < nb; i++) {
          const x0 = c + (i - (nb - 1) / 2) * RHB.ecart, hj = (RHB.saut0 + RHB.sautN * n) * (0.7 + 0.6 * s.h());
          s.mur.push({ x0, x: x0, y: zoneHB(x0) + 0.35 + TERRAIN.avance(i, nb), z: 0, haut: base, amp: (TERRAIN.glisse + RHB.glisseN * n) * (0.6 + 0.8 * s.h()), w: 4 + 3 * s.h(), ph: s.h() * 6.283, react: Math.max(0.03, RHB.react0 - RHB.reactN * n + (s.h() - 0.5) * 0.12), vj: Math.sqrt(2 * RHB.g * hj) });
        }
        const sort = TERRAIN.sort(s, s.h() < RHB.sortie0 + RHB.sortieN * n), gy = sort ? RHB.gyS0 + RHB.gyS1 * s.h() : RHB.gy;   // il sort parfois de sa ligne : le lob s'ouvre
        const garde = !sort && s.h() < RHB.garde0 + RHB.gardeN * n ? "haute" : "mi";                 // ou il lève les bras : le bas s'ouvre
        s.gk = { x: xs * 0.1, x0: xs * 0.1, y: gy, sens: 0, sorti: sort, garde };
      }
      s.cx = s.ax = s.gk.x0; s.cz = s.az = 1;
    };
    const fauteHB = (s, motif) => { s.res = { type: motif }; s.serie = 0; s.phase = "verdict"; s.tp = 0; s.lache = false; s.journal.push({ n: s.n, type: s.type, res: motif }); };
    const tirerHB = s => { s.res = issueHB(s, s.ax, s.az, s.p); s.bt = 0; s.phase = "vol"; s.tp = 0; s.tirs++; s.lache = false; };
    const conclureHB = s => {
      const r = s.res;
      if (r.type === "but") {
        s.gain = gainHB(s, r); s.points += s.gain; s.buts++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); if (r.genre !== "lob") s.vmax = Math.max(s.vmax, Math.round(r.v * 3.6));
        if (r.lucarne) s.lucarnes++; if (r.feinte) s.feintes++; if (r.genre === "lob") s.lobs++; if (r.genre === "rebond") s.rebonds++;
        if (s.serie % RHB.serie7 === 0) s.septDu = true;
      } else s.serie = 0;
      s.phase = "verdict"; s.tp = 0;
      s.journal.push({ n: s.n, type: s.type, genre: r.genre, res: r.type, gain: s.gain, p: +r.p.toFixed(2), q: +s.q.toFixed(2) });
    };
    // Le joueur appuie : il lance le chrono (fiche), décolle (élan) ou arme son bras (jet de sept mètres).
    function appuiHB(s) {
      if (s.fini) return false;
      if (s.phase === "fiche") { if (s.tp < RHB.ficheMin) return false; attaqueHB(s); return true; }
      if (s.phase === "elan" && s.tp >= 0.1) {
        s.q = Math.max(0, 1 - Math.abs(s.tp - 3 * RHB.pas) / RHB.fenE); s.vz = Math.sqrt(2 * RHB.g * (RHB.h0 + (RHB.h1 - RHB.h0) * s.q));
        s.phase = "air"; s.tp = 0; s.tau = 0; s.lache = false; return true;
      }
      if (s.phase === "sept" && s.tp >= RHB.siffle) { s.phase = "arme"; s.ta = 0; s.lache = false; return true; }
      return false;
    }
    // Le joueur relâche : le tir part (dès que le bras est armé).
    function relacheHB(s) { if (s.fini || s.phase !== "air" && s.phase !== "arme") return false; s.lache = true; return true; }
    // La puissance du tir s'il partait maintenant : en suspension, entière au sommet du saut ; au jet de sept mètres, une jauge en va-et-vient.
    const puissanceHB = s => { if (s.phase === "arme") { const u = s.ta / RHB.per7 % 1; return u < 0.5 ? u * 2 : 2 - u * 2; } const ts = sommetHB(s); return Math.max(0, 1 - Math.abs(s.tau - ts) / (RHB.fenP * ts)); };
    // Le viseur (commandé en cx, cz ; il flotte un peu) et le gardien, qui se décale vers le côté visé. dg : le temps qui passe pour le gardien.
    const viserHB = (s, dt, dg) => {
      const n = s.niveau, g = s.gk, sept = s.type === "sept";
      s.cx = borne(s.cx + s.kx * RHB.clavier * dt, -2.1, 2.1); s.cz = borne(s.cz + s.kz * RHB.clavier * dt, -RHB.rebMax / RHB.rebY, 2.5);
      const A = RHB.houle0 + RHB.houleN * n + (sept ? 0 : RHB.houleE * (1 - s.q));
      s.ax = s.cx + A * Math.sin(5.1 * s.tp + s.ph[0]); s.az = s.cz + 0.6 * A * Math.sin(6.7 * s.tp + s.ph[1]);
      s.az = s.cz < 0 ? Math.min(-0.01, s.az) : Math.max(0, s.az);                                   // le flottement ne change pas le genre du tir
      const o = mainHB(s), uk = (o.y - g.y) / o.y, vise = o.x + (s.ax - o.x) * uk, but = borne(g.x0 + (sept ? RHB.suit7 : RHB.suit0 + RHB.suitN * n) * (vise - g.x0), -RHB.gmax, RHB.gmax);
      // Il se déplace en pas chassés : il accélère (gacc), ne dépasse pas sa vitesse, ralentit en approchant de sa place (gk : raideur).
      const vm = RHB.gv0 + RHB.gvN * n, voulu = borne((but - g.x) * RHB.gk, -vm, vm); g.v = (g.v || 0) + borne(voulu - (g.v || 0), -RHB.gacc * dg, RHB.gacc * dg);
      const dx = g.v * dg;
      g.x += dx; if (Math.abs(dx) > 1e-6) g.sens = Math.sign(dx);
    };
    function unPasHB(s, duree) {
      const dt = HB_PAS; s.tp += dt;
      if (s.phase === "fiche") { if (s.tp >= RHB.ficheMax) attaqueHB(s); return; }                  // chrono en pause
      s.t += dt;
      const ph = s.phase, J = s.tireur;
      if (ph === "passe") { if (s.tp >= RHB.passe) { s.phase = s.type === "sept" ? "sept" : "elan"; s.tp = 0; } }
      else if (ph === "elan") {
        const u = Math.min(1, s.tp / (3 * RHB.pas)); J.y = RHB.y0 + (RHB.y3 - RHB.y0) * u; J.x = s.poste * RHB.aile * (1.12 - 0.12 * u);
        if (s.tp > 3 * RHB.pas + RHB.tolE) fauteHB(s, "marcher");                                    // un quatrième appui
      } else if (ph === "air") {
        const d = dt * RHB.ralenti, base = RHB.base0 + RHB.baseN * s.niveau; s.tau += d;
        J.z = Math.max(0, s.vz * s.tau - 0.5 * RHB.g * s.tau * s.tau); J.y -= RHB.court * d;
        for (const m of s.mur) { const tj = s.tau - m.react; m.z = tj > 0 ? Math.max(0, m.vj * tj - 0.5 * RHB.g * tj * tj) : 0; m.x = m.x0 + m.amp * Math.sin(m.w * s.tau + m.ph); m.haut = base + m.z; }
        viserHB(s, dt, d); s.p = puissanceHB(s);
        if (s.lache && s.tau >= RHB.armeMin) tirerHB(s);
        else if (J.z <= 0 && s.tau > sommetHB(s)) fauteHB(s, "retombe");                              // retombé ballon en main
      } else if (ph === "sept") { if (s.tp > RHB.siffle + RHB.delai7) fauteHB(s, "trois"); }
      else if (ph === "arme") {
        s.ta += dt; viserHB(s, dt, dt * RHB.gv7); s.p = puissanceHB(s);
        if (s.lache && s.ta >= 0.12) tirerHB(s); else if (s.tp > RHB.siffle + RHB.delai7) fauteHB(s, "trois");
      } else if (ph === "vol") { s.bt += dt; if (s.bt >= s.res.fin) conclureHB(s); }
      else if (ph === "verdict") { if (s.tp >= (s.res.type === "but" ? RHB.bon : RHB.rate)) { if (s.t >= duree) s.fini = true; else attaqueHB(s); } }
    }
    // Pas fixe : la simulation avance par tranches de 1/240 s quel que soit le rythme d'affichage.
    const pasHandball = (s, dt, duree) => { s.acc += dt; while (s.acc >= HB_PAS && !s.fini) { s.acc -= HB_PAS; unPasHB(s, duree); } };
    // La note : le nombre de paliers atteints. Le score brut : les points, bornés par le plafond.
    const noteHandball = s => RHB.seuils.filter(p => s.points >= p).length;
    const brutHandball = s => Math.min(RHB.plafond, Math.round(s.points));

    /* --- Dessin et commandes (navigateur seulement) --- */
    const HB_H = 540;
    const handball = (el, opt) => {
      const duree = opt.duree || 90, { cv, ctx, liberer } = monter(el, HB_H);
      cv.style.touchAction = "none";
      cv.setAttribute("aria-label", "Le tir en suspension, un jeu de handball. Le tireur prend trois appuis d'élan : appuyez et tenez (doigt, clic ou Espace) au troisième appui pour sauter. En l'air, visez en glissant le doigt ou la souris, ou avec les flèches, hors de l'ombre du mur de défenseurs et loin du gardien, puis relâchez. Trois tirs : relâché au sommet du saut, tir en force ; viseur glissé au-dessus de la barre, un lob par-dessus le gardien ; viseur posé au sol devant le but, un tir à rebond. Trois buts d'affilée donnent un jet de sept mètres : appuyez, visez, relâchez en moins de trois secondes.");
      const s = creerHandball(opt.graine || 1 + Math.floor(Math.random() * 2e9)), mm = q => typeof matchMedia === "function" && matchMedia(q).matches;
      const tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
      if (typeof opt.espion === "function") opt.espion(s);                                         // pour le banc d'essai seulement
      let fond = null, cage = null, foule = null, ruban = null, motif = null;
      const logo = new Image(); logo.onload = () => { fond = null; ruban = null; cage = null; }; logo.src = opt.logo || api._logo;
      const NUIT = "#0D0228", PEAU = "#F3D2B3", GAIN = 0.027;                                        // GAIN : mètres de viseur par pixel de glissé
      // La salle est vue de derrière le tireur et de haut : le but en haut de l'écran, le terrain qui descend vers nous.
      // E : pixels par mètre à la distance y du but ; PY : hauteur à l'écran du sol ; KZ : part des hauteurs qu'on voit sous cet angle.
      const KZ = 0.85, E = y => 56 + y, PY = y => 190 + 20.3 * y + 0.22 * y * y, PX = (x, y) => 180 + x * E(y), PZ = (y, z) => PY(y) - z * KZ * E(y);
      const lerp = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
      const YM = PY(-3), Y_TRIB = 39, H_TRIB = 53;                                                   // pied du mur du fond ; bande des tribunes
      let clos = false, minuterie = 0, tv = 0, doigt = null, ref = null, depart = null, vuPhase = "", vuPas = -1, zVu = 0, secousse = -9, eclair = -9, premierSept = true, joie = 0, gxVu = 0, pasG = 0, vitG = 0, sortiesVues = 0, gardesVues = 0;
      const touches = { g: false, d: false, h: false, b: false }, confs = [], pous = [], trainee = [], flashs = [];
      const confettis = n => { if (calme) return; const T = [Y, O, P, V, B, G, C]; for (let i = 0; i < n && confs.length < 90; i++) confs.push({ x: 20 + Math.random() * 320, y: 40 - Math.random() * 50, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 80, t: 0, vie: 1.6 + Math.random() * 0.8, a: Math.random() * 6.3, c: T[i % 7] }); };
      const nuage = (x, y, n) => { if (calme) return; for (let i = 0; i < n && pous.length < 40; i++) pous.push({ x: x + (Math.random() - 0.5) * 12, y, vx: (Math.random() - 0.5) * 44, vy: -8 - Math.random() * 18, t: 0, r: 1.6 + Math.random() * 2.4 }); };
      /* Les commandes : appuyer pour sauter, glisser (doigt posé) pour viser, relâcher pour tirer. Au clavier : Espace et les flèches. */
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * HB_H]; };
      const enVisee = () => s.phase === "air" || s.phase === "arme";
      const presser = () => { if (clos) return; const ph = s.phase; if (appuiHB(s)) vib(ph === "fiche" ? "ok" : "tic"); };
      const lacher = () => { if (!clos) relacheHB(s); };
      const CZMIN = -RHB.rebMax / RHB.rebY;
      const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); doigt = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {} presser(); ref = pos(e); depart = [s.cx, s.cz]; };
      const glisse = e => { if (doigt !== e.pointerId || !ref || !enVisee()) return; const p = pos(e); s.cx = borne(depart[0] + (p[0] - ref[0]) * GAIN, -2.1, 2.1); s.cz = borne(depart[1] - (p[1] - ref[1]) * GAIN, CZMIN, 2.5); };
      const leve = e => { if (doigt !== e.pointerId) return; doigt = null; ref = null; lacher(); };
      const libre = e => !(e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || ""));
      const TIRE = { " ": 1, Spacebar: 1, Enter: 1 }, FLECHES = { ArrowLeft: "g", ArrowRight: "d", ArrowUp: "h", ArrowDown: "b" };
      const fleches = () => { s.kx = (touches.d ? 1 : 0) - (touches.g ? 1 : 0); s.kz = (touches.h ? 1 : 0) - (touches.b ? 1 : 0); };
      const enfonce = e => {
        if (!libre(e)) return;
        if (e.key in TIRE) { e.preventDefault(); if (!e.repeat) presser(); }
        else if (FLECHES[e.key]) { e.preventDefault(); touches[FLECHES[e.key]] = true; fleches(); }
      };
      const relacheT = e => { if (e.key in TIRE) lacher(); else if (FLECHES[e.key]) { touches[FLECHES[e.key]] = false; fleches(); } };
      const perdu = () => { for (const k in touches) touches[k] = false; fleches(); lacher(); };
      const menu = e => e.preventDefault();
      cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve);
      cv.addEventListener("contextmenu", menu); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relacheT); window.addEventListener("blur", perdu);
      const retirer = () => {
        cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve);
        cv.removeEventListener("contextmenu", menu); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relacheT); window.removeEventListener("blur", perdu);
      };
      const calque = (l, h) => { const c = document.createElement("canvas"); c.width = l * 3; c.height = h * 3; const g = c.getContext("2d"); g.scale(3, 3); return [c, g]; };
      const suite = g0 => { let a = g0; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
      const neufM = x => Math.abs(x) <= HB_L ? 9 : Math.sqrt(Math.max(0, 81 - Math.pow(Math.abs(x) - HB_L, 2)));   // la ligne de jet franc, à 9 m
      const TEINTES = ["#5B4A9C", "#7A63C9", "#3E9B76", "#C96A3A", "#B98FB0", "#6FA3C4", "#C9B657", "#8C8A9E", "#D8402B", "#E9E3F5"], PEAUX = ["#F3D2B3", "#E2B48F", "#C8946B", "#8E5F42", "#F6DFC8"], CHEV = ["#2A1A55", "#3B2412", "#5A3A1E", "#1A1030", "#8A6A3A", "#B9B4C9"];
      // Le public, sur son calque, quatre rangs en gradins (du fond, petit et dans la pénombre, vers nous) : écharpes, charlottes, bonnets de Noël.
      // Il est dessiné en tranches qui sautent quand un but est marqué.
      function peindreFoule() {
        const [c, g] = calque(W, H_TRIB), h = suite(77);
        g.fillStyle = "#24106A"; g.fillRect(0, 0, W, H_TRIB);
        for (let r = 0; r < 4; r++) {
          const k = 0.8 + r * 0.08, y = 7 + r * 12.4;
          g.fillStyle = r % 2 ? "#2F1A7E" : "#3A2390"; g.fillRect(0, y + 6 * k, W, 13);
          g.fillStyle = "rgba(255,251,242,.1)"; g.fillRect(0, y + 6 * k, W, 1);
          const pasX = 14.6 * k;
          for (let x = -5 + (r % 2) * pasX / 2; x < W + 8; x += pasX) {
            const xx = x + (h() - 0.5) * 3, yy = y + (h() - 0.5) * 2, t = TEINTES[Math.floor(h() * TEINTES.length)];
            if (h() < 0.12) { g.strokeStyle = t; g.lineWidth = 2.6 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(xx - 4 * k, yy + 5 * k); g.lineTo(xx - 7.5 * k, yy - 4.5 * k); g.moveTo(xx + 4 * k, yy + 5 * k); g.lineTo(xx + 7.5 * k, yy - 4.5 * k); g.stroke(); g.fillStyle = PEAUX[0]; for (const c2 of [-1, 1]) { g.beginPath(); g.arc(xx + c2 * 7.5 * k, yy - 5 * k, 1.6 * k, 0, 6.3); g.fill(); } }
            g.fillStyle = t; g.beginPath(); g.roundRect(xx - 5.8 * k, yy + 3.2 * k, 11.6 * k, 12 * k, 3.6 * k); g.fill();
            g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.roundRect(xx - 5.8 * k, yy + 3.2 * k, 4 * k, 12 * k, [3.6 * k, 0, 0, 3.6 * k]); g.fill();
            if (h() < 0.2) { g.fillStyle = h() < 0.5 ? Y : O; g.fillRect(xx - 5.2 * k, yy + 4.2 * k, 10.4 * k, 2.4 * k); }   // l'écharpe
            g.fillStyle = PEAUX[Math.floor(h() * PEAUX.length)]; g.beginPath(); g.arc(xx, yy, 3.9 * k, 0, 6.3); g.fill();
            const ch = h();
            if (ch < 0.28) { g.fillStyle = B; g.beginPath(); g.arc(xx, yy - 0.6 * k, 4.2 * k, Math.PI, 0); g.fill(); }                                // la charlotte
            else if (ch < 0.36) { g.fillStyle = R; g.beginPath(); g.moveTo(xx - 4.2 * k, yy - 1.4 * k); g.lineTo(xx + 4.2 * k, yy - 1.4 * k); g.lineTo(xx + 5.5 * k, yy - 8 * k); g.closePath(); g.fill(); g.fillStyle = C; g.fillRect(xx - 4.4 * k, yy - 2.4 * k, 8.8 * k, 1.8 * k); g.beginPath(); g.arc(xx + 5.5 * k, yy - 8 * k, 1.5 * k, 0, 6.3); g.fill(); }   // le bonnet de Noël
            else if (ch < 0.8) { g.fillStyle = CHEV[Math.floor(h() * CHEV.length)]; g.beginPath(); g.arc(xx, yy - 0.8 * k, 4 * k, Math.PI * 1.05, Math.PI * 1.95); g.fill(); }
          }
          g.fillStyle = "rgba(13,2,40,.14)"; g.fillRect(0, 0, W, y + 18);                                 // chaque rang assombrit ceux du fond
        }
        return c;
      }
      // Les panneaux lumineux du bord de terrain : un long ruban de messages, peint une fois, qui défile ; une version dorée pour les buts.
      const PANNEAUX = [["AGITER AVANT EMPLOI", O, C], ["LOT 2026", Y, N], ["SCELLÉ GARANTI", G, C], ["LIBÉRÉ CONFORME", P, N]], HP = YM - 92;
      function peindreRuban() {
        const [c, g] = calque(W * 3, HP * 2);
        for (let j = 0; j < 2; j++) {
          const y0 = j * HP;
          for (let i = 0; i < 12; i++) {
            const x = i * 90, p = j ? [i % 2 ? "BUT !" : "LOT LIBÉRÉ", i % 2 ? Y : C, NUIT] : PANNEAUX[i % 4];
            g.fillStyle = j ? (i % 2 ? "#1C0C55" : "#2A1470") : p[1]; g.fillRect(x, y0, 90, HP);
            const d = g.createLinearGradient(0, y0, 0, y0 + HP); d.addColorStop(0, "rgba(255,255,255,.2)"); d.addColorStop(0.5, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.25)"); g.fillStyle = d; g.fillRect(x, y0, 90, HP);
            texte(g, p[0], x + 45, y0 + HP / 2, p[0].length > 12 ? 7.6 : 10, j ? (i % 2 ? Y : C) : p[2]);
            if (!j && i % 4 === 1 && logo.complete && logo.naturalWidth) g.drawImage(logo, x + 4, y0 + HP / 2 - 9, 18, 18);
            g.fillStyle = "rgba(13,2,40,.55)"; g.fillRect(x + 89, y0, 1, HP);
          }
          g.fillStyle = "rgba(13,2,40,.22)"; for (let y = y0; y < y0 + HP; y += 1.6) g.fillRect(0, y, W * 3, 0.5);   // les lignes de diodes
        }
        return c;
      }
      // Le fond fixe, peint une fois pour toutes sur un calque : mur du fond, terrain (zone, lignes, reflets des projecteurs). La cage a le sien.
      function peindreFond() {
        const [c, g] = calque(W, HB_H), h = suite(2026);
        let d = g.createLinearGradient(0, 36, 0, 92); d.addColorStop(0, NUIT); d.addColorStop(1, "#2B1470"); g.fillStyle = d; g.fillRect(0, 0, W, 92);
        g.fillStyle = "#0E0530"; g.fillRect(0, 89, W, YM - 89);
        // Le terrain : un sol synthétique bleu, la zone ocre, des grains, les reflets allongés des projecteurs du toit.
        d = g.createLinearGradient(0, YM, 0, HB_H); d.addColorStop(0, "#4F8FBE"); d.addColorStop(0.3, "#79B6DE"); d.addColorStop(1, "#5E9FCF"); g.fillStyle = d; g.fillRect(0, YM, W, HB_H - YM);
        const tracer = f => { g.beginPath(); for (let i = 0; i <= 64; i++) { const x = -8 + i * 0.25, y = f(x); i ? g.lineTo(PX(x, y), PY(y)) : g.moveTo(PX(x, y), PY(y)); } };
        tracer(zoneHB); g.lineTo(W + 20, YM); g.lineTo(-20, YM); g.closePath(); d = g.createLinearGradient(0, PY(0), 0, PY(6)); d.addColorStop(0, "#E2C775"); d.addColorStop(1, "#F3E2A6"); g.fillStyle = d; g.fill();
        for (let i = 0; i < 900; i++) { g.fillStyle = h() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(13,2,40,.05)"; g.fillRect(h() * W, YM + h() * (HB_H - YM), 1.2, 0.8); }
        for (const x of [62, 180, 298]) { d = g.createRadialGradient(x, 0, 0, x, 0, 1); d.addColorStop(0, "rgba(255,255,255,.26)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.save(); g.translate(x, 228); g.scale(26, 92); g.translate(-x, 0); g.fillStyle = d; g.beginPath(); g.arc(x, 0, 1, 0, 6.3); g.fill(); g.restore(); }
        d = g.createRadialGradient(180, 300, 20, 180, 300, 260); d.addColorStop(0, "rgba(255,255,255,.14)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, YM, W, HB_H - YM);
        if (logo.complete && logo.naturalWidth) { g.save(); g.globalAlpha = 0.22; g.translate(180, PY(11.2)); g.scale(1, 0.5); g.drawImage(logo, -46, -46, 92, 92); g.restore(); }
        g.strokeStyle = C; g.lineWidth = 2.6; g.lineJoin = "round"; g.lineCap = "round";
        g.beginPath(); g.moveTo(0, PY(0)); g.lineTo(W, PY(0)); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.moveTo(PX(-HB_L, 0), PY(0)); g.lineTo(PX(HB_L, 0), PY(0)); g.stroke(); g.lineWidth = 2.6;
        tracer(zoneHB); g.stroke();
        g.setLineDash([9, 7]); tracer(neufM); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(PX(-0.5, 7), PY(7)); g.lineTo(PX(0.5, 7), PY(7)); g.moveTo(PX(-0.12, 4), PY(4)); g.lineTo(PX(0.12, 4), PY(4)); g.stroke();
        d = g.createLinearGradient(0, 430, 0, HB_H); d.addColorStop(0, "rgba(13,2,40,0)"); d.addColorStop(1, "rgba(13,2,40,.3)"); g.fillStyle = d; g.fillRect(0, 430, W, HB_H - 430);
        d = g.createLinearGradient(0, YM, 0, YM + 26); d.addColorStop(0, "rgba(13,2,40,.35)"); d.addColorStop(1, "rgba(13,2,40,0)"); g.fillStyle = d; g.fillRect(0, YM, W, 26);   // l'ombre du pied des panneaux
        return c;
      }
      // La cage, sur son propre calque transparent : dessinée après les panneaux et le tableau de score, elle passe devant eux.
      function peindreCage() {
        const [c, g] = calque(W, HB_H);
        let d;
        // La cage : l'ombre au sol, le filet (fond, toit, côtés), puis les poteaux et la barre, ronds et rayés.
        const q = (x, y, z) => [PX(x, y), PZ(y, z)], A = q(-HB_L, 0, 0), Bq = q(HB_L, 0, 0), Ah = q(-HB_L, 0, HB_HT), Bh = q(HB_L, 0, HB_HT), Af = q(-HB_L, -1, 0), Bf = q(HB_L, -1, 0), Afh = q(-HB_L, -0.5, HB_HT), Bfh = q(HB_L, -0.5, HB_HT);
        g.fillStyle = "rgba(13,2,40,.22)"; g.beginPath(); for (const p of [A, Bq, q(HB_L + 0.25, 0.35, 0), q(-HB_L + 0.25, 0.35, 0)]) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
        d = g.createLinearGradient(0, Afh[1], 0, Af[1]); d.addColorStop(0, "rgba(13,2,40,.5)"); d.addColorStop(1, "rgba(13,2,40,.28)"); g.fillStyle = d; g.beginPath(); for (const p of [A, Af, Afh, Bfh, Bf, Bq]) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,251,242,.45)"; g.lineWidth = 0.7;
        const maille = (a, b, c2, d2, nu, nv) => { g.beginPath(); for (let i = 0; i <= nu; i++) { const u = i / nu; g.moveTo(lerp(a[0], b[0], u), lerp(a[1], b[1], u)); g.lineTo(lerp(d2[0], c2[0], u), lerp(d2[1], c2[1], u)); } for (let i = 0; i <= nv; i++) { const u = i / nv; g.moveTo(lerp(a[0], d2[0], u), lerp(a[1], d2[1], u)); g.lineTo(lerp(b[0], c2[0], u), lerp(b[1], c2[1], u)); } g.stroke(); };
        maille(Afh, Bfh, Bf, Af, 18, 10); maille(Ah, Bh, Bfh, Afh, 18, 2); maille(Ah, Afh, Af, A, 3, 10); maille(Bh, Bfh, Bf, Bq, 3, 10);
        g.strokeStyle = "rgba(255,251,242,.8)"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(Af[0], Af[1]); g.lineTo(Afh[0], Afh[1]); g.lineTo(Bfh[0], Bfh[1]); g.lineTo(Bf[0], Bf[1]); g.stroke();   // les tubes du fond
        const raye = (a, b, n) => {
          g.lineCap = "butt"; g.strokeStyle = N; g.lineWidth = 7.6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          for (let i = 0; i < n; i++) { g.strokeStyle = i % 2 ? C : R; g.lineWidth = 4.8; g.beginPath(); g.moveTo(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)); g.lineTo(lerp(a[0], b[0], (i + 1) / n), lerp(a[1], b[1], (i + 1) / n)); g.stroke(); }
          const vx = b[1] - a[1], vy = a[0] - b[0], l = Math.hypot(vx, vy) || 1;                     // le reflet du tube, côté lumière
          g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a[0] - vx / l * 1.2, a[1] - vy / l * 1.2); g.lineTo(b[0] - vx / l * 1.2, b[1] - vy / l * 1.2); g.stroke();
        };
        raye(A, Ah, 8); raye(Bq, Bh, 8); raye([Ah[0] - 3.8, Ah[1]], [Bh[0] + 3.8, Bh[1]], 13);
        return c;
      }
      // Les sept segments du tableau de score : un chiffre allumé sur ses segments éteints.
      const SEG = ["1111110", "0110000", "1101101", "1111001", "0110011", "1011011", "1011111", "1110000", "1111111", "1111011"];
      const chiffre = (x, y, w, h, n, coul) => {
        const e = Math.max(1.1, h * 0.13), m = h / 2, S = [[x + e, y, w - 2 * e, e], [x + w - e, y + e, e, m - e * 1.5], [x + w - e, y + m + e / 2, e, m - e * 1.5], [x + e, y + h - e, w - 2 * e, e], [x, y + m + e / 2, e, m - e * 1.5], [x, y + e, e, m - e * 1.5], [x + e, y + m - e / 2, w - 2 * e, e]], on = SEG[n] || "0000000";
        for (let i = 0; i < 7; i++) { ctx.fillStyle = on[i] === "1" ? coul : "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(S[i][0], S[i][1], S[i][2], S[i][3], e / 2); ctx.fill(); }
      };
      // Le tableau de score, suspendu au-dessus des tribunes : PHARMA contre DÉFENSE (arrêts, contres et fautes), le chrono qui reste.
      function tableauScore() {
        const x0 = 112, y0 = 41, l = 136, h = 46, def = s.journal.length - s.buts, reste = Math.max(0, Math.ceil(duree - s.t)), fete = joie > 0 && !calme;
        ctx.strokeStyle = "#8C8A9E"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 18, 34); ctx.lineTo(x0 + 18, y0); ctx.moveTo(x0 + l - 18, 34); ctx.lineTo(x0 + l - 18, y0); ctx.stroke();
        ctx.fillStyle = "rgba(13,2,40,.35)"; ctx.beginPath(); ctx.roundRect(x0 + 2, y0 + 3, l, h, 6); ctx.fill();
        ctx.fillStyle = "#08031C"; ctx.strokeStyle = "#4A3A8C"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x0, y0, l, h, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(x0 + 2, y0 + 2, l - 4, 9, [4, 4, 0, 0]); ctx.fill();
        texte(ctx, "PHARMA", x0 + 24, y0 + 9, 6.6, C); texte(ctx, "DÉFENSE", x0 + l - 24, y0 + 9, 6.6, C);
        const a = Math.floor(s.buts / 10) % 10, b = s.buts % 10, c2 = Math.floor(def / 10) % 10, d = def % 10, ja = fete && Math.floor(tv * 8) % 2 ? C : Y;
        chiffre(x0 + 10, y0 + 15, 11, 21, a, ja); chiffre(x0 + 24, y0 + 15, 11, 21, b, ja);
        chiffre(x0 + l - 37, y0 + 15, 11, 21, c2, O); chiffre(x0 + l - 23, y0 + 15, 11, 21, d, O);
        const mn = Math.floor(reste / 60), sc = reste % 60, ch = reste <= 10 ? R : "#7FE3A8";
        chiffre(x0 + 50, y0 + 7, 7, 13, mn, ch); ctx.fillStyle = ch; ctx.fillRect(x0 + 59.5, y0 + 10, 1.6, 1.6); ctx.fillRect(x0 + 59.5, y0 + 15, 1.6, 1.6);
        chiffre(x0 + 63, y0 + 7, 7, 13, Math.floor(sc / 10), ch); chiffre(x0 + 72, y0 + 7, 7, 13, sc % 10, ch);
        const msg = fete ? "BUT !" : s.type === "sept" && s.phase !== "verdict" ? "JET DE 7 M" : "DÉF. " + (s.niveau + 1) + "/" + (RHB.nmax + 1);
        ctx.fillStyle = fete ? Y : "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x0 + 46, y0 + 25, 44, 14, 3); ctx.fill();
        texte(ctx, msg, x0 + 68, y0 + 32.5, msg.length > 7 ? 6.2 : 7.6, fete ? N : msg[0] === "J" && Math.floor(tv * 3) % 2 ? Y : C);
      }
      const membre = (pts, large, coul, reflet) => {
        for (const [w, c] of [[large + 5, N], [large, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
        if (reflet !== false) { ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = large * 0.28; ctx.beginPath(); ctx.moveTo(pts[0][0] - large * 0.22, pts[0][1] - large * 0.1); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - large * 0.22, pts[i][1] - large * 0.1); ctx.stroke(); }
      };
      // Le coude ou le genou : l'articulation entre deux segments de longueur l, tournée vers le côté « cote », plutôt vers le bas si « bas » est positif.
      const pli = (ax, ay, bx, by, l, cote, bas) => {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, a = Math.min(d, 2 * l - 0.01) / 2, hh = Math.sqrt(Math.max(0, l * l - a * a)), ux = dx / d, uy = dy / d;
        const p = [ax + ux * a - uy * hh, ay + uy * a + ux * hh], q = [ax + ux * a + uy * hh, ay + uy * a - ux * hh];
        return p[0] * cote + p[1] * bas >= q[0] * cote + q[1] * bas ? p : q;
      };
      // Le ballon : il porte le logo de l'unité (demande du pharmacien, 9 décembre) ; sans l'image, cuir clair et coutures. r : rayon, a : rotation, e : épaisseur du trait.
      const ballon = (x, y, r, a, e) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = "#FFF6DC"; ctx.strokeStyle = N; ctx.lineWidth = e; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
        if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.drawImage(logo, -r * 1.04, -r * 1.04, r * 2.08, r * 2.08); ctx.restore(); }
        else { ctx.save(); ctx.strokeStyle = O; ctx.lineWidth = e * 0.8; ctx.beginPath(); ctx.arc(-r * 0.9, 0, r, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 0.9, 0, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); ctx.restore(); }
        ctx.rotate(-a); const d = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); d.addColorStop(0, "rgba(255,255,255,.45)"); d.addColorStop(0.55, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.3)");
        ctx.fillStyle = d; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.stroke();
        ctx.restore();
      };
      // Un joueur, en centimètres, l'origine au sol sous le bassin (y négatif vers le haut), dessiné à l'échelle k.
      //  h : hauteur du bassin ; dx : épaules décalées ; pieds, mains : [[x, y] gauche, [x, y] droite] ; dos : vu de dos ; balle : main qui tient le ballon ;
      //  rot : corps basculé autour du bassin (plongeon) ; mine : calme, effort, joie, dépit ; maillot, short, bas (pantalon), manches (longues), coiffe, num, nom, encre.
      function perso(X, Yp, k, o) {
        ctx.save(); ctx.translate(X, Yp); ctx.scale(k, k);
        const hy = -(o.h || 96), peau = o.peau || PEAU;
        if (o.rot) { ctx.translate(0, hy); ctx.rotate(o.rot); ctx.translate(0, -hy); }
        const sx = o.dx || 0, sy = hy - 56, lim = (ax, ay, m, l) => { const dx = m[0] - ax, dy = m[1] - ay, d = Math.hypot(dx, dy); return d > l ? [ax + dx / d * l, ay + dy / d * l] : m; };   // un membre ne s'allonge pas
        for (const c of [-1, 1]) {
          const ax = c * 10, f0 = lim(ax, hy, [o.pieds[c < 0 ? 0 : 1][0], o.pieds[c < 0 ? 0 : 1][1] - 6], 91.5), f = [f0[0], f0[1] + 6];
          const gn = pli(ax, hy, f[0], f[1] - 6, 46, c, 0.3);
          membre([[ax, hy], gn, [f[0], f[1] - 6]], 12, o.bas || peau);
          membre([[ax, hy], [lerp(ax, gn[0], 0.6), lerp(hy, gn[1], 0.6)]], 15.5, o.bas || o.short, false);
          if (o.bas) { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(gn[0], gn[1], 6.5, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); }   // la genouillère du gardien
          else { membre([[lerp(gn[0], f[0], 0.55), lerp(gn[1], f[1] - 6, 0.55)], [f[0], f[1] - 6]], 12, C, false); ctx.strokeStyle = o.maillot; ctx.lineWidth = 3; ctx.beginPath(); const u = 0.62; ctx.moveTo(lerp(gn[0], f[0], u) - 6, lerp(gn[1], f[1] - 6, u)); ctx.lineTo(lerp(gn[0], f[0], u) + 6, lerp(gn[1], f[1] - 6, u)); ctx.stroke(); }
          ctx.fillStyle = o.chaussure || O; ctx.strokeStyle = N; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.roundRect(f[0] - 9, f[1] - 10, 18, 11, 4.5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = C; ctx.fillRect(f[0] - 8, f[1] - 2.2, 16, 1.6);                              // la semelle
        }
        // Le buste : maillot (ombré du côté opposé à la lumière), short à bandes.
        const torse = () => { ctx.beginPath(); ctx.moveTo(sx - 23, sy); ctx.quadraticCurveTo(sx, sy - 7, sx + 23, sy); ctx.lineTo(16.5, hy + 7); ctx.lineTo(-16.5, hy + 7); ctx.closePath(); };
        ctx.lineWidth = 4.4; ctx.strokeStyle = N; ctx.lineJoin = "round"; ctx.fillStyle = o.maillot; torse(); ctx.fill();
        const d = ctx.createLinearGradient(sx - 23, 0, sx + 23, 0); d.addColorStop(0, "rgba(255,255,255,.22)"); d.addColorStop(0.45, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(13,2,40,.25)"); ctx.fillStyle = d; torse(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.short; ctx.beginPath(); ctx.roundRect(-17.5, hy - 6, 35, 15, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.encre || C; ctx.fillRect(-17.5, hy - 1, 3.5, 9); ctx.fillRect(14, hy - 1, 3.5, 9);
        if (o.nom) texte(ctx, o.nom, sx * 0.7, sy + 10, 8, o.encre || C);
        if (o.num) texte(ctx, o.num, sx * 0.7, sy + (o.nom ? 27 : 24), 25, o.encre || C);
        const tx = sx, ty = sy - 20 + (o.mine === "depit" ? 3 : 0);
        ctx.lineWidth = 4.4; ctx.strokeStyle = N; ctx.fillStyle = peau; ctx.beginPath(); ctx.roundRect(tx - 5.5, ty + 8, 11, 12, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 13.5, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = o.coiffe || B;
        if (o.dos) { ctx.beginPath(); ctx.arc(tx, ty - 1, 13.5, Math.PI * 0.88, Math.PI * 2.12); ctx.quadraticCurveTo(tx, ty + 10, tx - 12.6, ty + 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else {
          ctx.beginPath(); ctx.arc(tx, ty, 13.5, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(tx, ty - 9, tx - 13.3, ty - 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (o.bandeau) { ctx.fillStyle = o.bandeau; ctx.beginPath(); ctx.roundRect(tx - 13.6, ty - 6.5, 27.2, 4.4, 2); ctx.fill(); }
          ctx.fillStyle = N; ctx.lineWidth = 3.2; ctx.lineCap = "round";
          if (o.mine === "effort") { for (const c of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx + c * 2.6, ty - 0.2); ctx.lineTo(tx + c * 7.6, ty - 2.4); ctx.stroke(); } ctx.beginPath(); ctx.roundRect(tx - 3.6, ty + 4.8, 7.2, 4.4, 1.6); ctx.fill(); }
          else {
            const rg = o.regard || [0, 0]; for (const c of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + c * 5 + rg[0] * 1.8, ty + rg[1] * 1.4, 2, 0, 6.3); ctx.fill(); }
            ctx.beginPath();
            if (o.mine === "joie") ctx.arc(tx, ty + 4, 4.6, 0.15 * Math.PI, 0.85 * Math.PI); else if (o.mine === "depit") ctx.arc(tx, ty + 10, 4, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(tx - 3, ty + 6.4); ctx.lineTo(tx + 3, ty + 6.4); }
            ctx.stroke();
          }
        }
        for (const c of [-1, 1]) {
          const ax = sx + c * 21, m = lim(ax, sy + 4, o.mains[c < 0 ? 0 : 1], 61.5), cd = pli(ax, sy + 4, m[0], m[1], 31, c, o.coudes === undefined ? 0.7 : o.coudes);
          membre([[ax, sy + 4], cd, m], 9.5, o.manches ? o.maillot : peau);
          if (!o.manches) membre([[ax, sy + 4], [lerp(ax, cd[0], 0.5), lerp(sy + 4, cd[1], 0.5)]], 12.5, o.maillot, false);
          ctx.fillStyle = peau; ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(m[0], m[1], o.manches ? 7.2 : 6.4, 0, 6.3); ctx.fill(); ctx.stroke();
        }
        if (o.balle !== undefined) { const c = o.balle ? 1 : -1, m = lim(sx + c * 21, sy + 4, o.mains[o.balle], 61.5); ballon(m[0] + (o.deux ? -m[0] : 2), m[1] - (o.deux ? 2 : 10), 13, 0, 3.4); }
        ctx.restore();
      }
      const ombreSol = (x, y, l) => { ctx.fillStyle = "rgba(13,2,40,.24)"; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y) + 1.5, l * E(y) / 100, l * E(y) / 330, 0, 0, 6.3); ctx.fill(); };
      const echelle = y => KZ * E(y) / 100;                                                          // pixels par centimètre d'un joueur à la distance y
      // Le reflet sur le sol brillant : la même figure, retournée sous la ligne du sol (y à l'écran) et écrasée de moitié.
      const reflet = (yf, f) => { ctx.save(); ctx.globalAlpha = 0.13; ctx.translate(0, 1.5 * yf); ctx.scale(1, -0.5); f(); ctx.restore(); };
      const pastille = (t, x, y, px, fondP, coul, k) => { ctx.save(); ctx.translate(x, y); ctx.scale(k || 1, k || 1); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 22; ctx.fillStyle = fondP; ctx.beginPath(); ctx.roundRect(-l / 2, -px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t, 0, 1, px, coul); ctx.restore(); };
      const GENRES = { force: "TIR EN FORCE", lob: "LOB", rebond: "REBOND" };
      const VERDICTS = { contre: ["Contré !", "Visez hors de l'ombre du mur"], arret: ["Arrêt du gardien", "Retenu en quarantaine : visez loin de lui"], poteau: ["Poteau !", "Hors tolérance, de peu"], barre: ["Barre !", "Hors tolérance, de peu"], cote: ["À côté", "Hors spécifications"], dessus: ["Au-dessus", "Léger surdosage"],
        marcher: ["Marcher !", "Sautez dès le troisième appui"], retombe: ["Retombé ballon en main", "Relâchez avant de toucher le sol"], trois: ["Trois secondes !", "Le jet de 7 m n'attend pas"] };
      const conseil = r => r.type === "arret" && r.genre === "lob" ? "Il a reculé à temps : lobez un gardien sorti" : r.type === "arret" && r.genre === "rebond" ? "Rebond lu : visez plus loin de lui" : r.type === "dessus" && r.genre === "rebond" ? "Rebond trop haut : posez le viseur plus près" : r.type === "dessus" && r.genre === "lob" ? "Lob trop long : visez plus bas dans la cage" : VERDICTS[r.type][1];
      const POSTES = ["Arrière gauche", "Demi-centre", "Arrière droit"];
      // Le tireur, vu de dos : maillot de l'unité, charlotte (on ne se refait pas). mir : rendre la fonction qui le dessine (pour son reflet).
      function tireur(mir) {
        const ph = s.phase, J = s.tireur, r = s.res, sept = s.type === "sept", o = { dos: true, maillot: V, short: N, num: "7", nom: "PHARMA", encre: Y, h: 96, pieds: [[-11, 0], [11, 0]], mains: [[-25, -100], [25, -100]], coiffe: B };
        let saut = 0;
        if (ph === "passe") { o.h = 92; o.mains = [[-13, -124], [13, -124]]; if (sept) { o.pieds = [[-15, 0], [15, 0]]; o.balle = 1; o.deux = true; } }
        else if (ph === "elan") {
          const u = s.tp / RHB.pas, k = Math.floor(u), f = u - k, leve = u < 3 ? Math.sin(f * Math.PI) * 26 : 0, gauche = k % 2 === 0;
          o.pieds = [[-11, gauche ? -leve : 0], [11, gauche ? 0 : -leve]]; o.h = u < 3 ? 93 + Math.sin(f * Math.PI) * 4 : 88; o.dx = gauche ? -2 : 2;
          o.mains = [[-27, -112 + (gauche ? -8 : 8) * Math.sin(f * Math.PI)], [24, -158]]; o.balle = 1;
        } else if (ph === "air") {
          o.pieds = [[-9, -3], [15, -36]]; o.mains = [[-34, -150 - 16 * doux(s.tau / 0.15)], [24, -208]]; o.dx = 3; o.balle = 1; o.coudes = -0.2;
          if (genreHB(s, s.az) === "rebond") { const c = s.ax >= J.x ? 1 : -1; o.mains = c > 0 ? [[-30, -176], [48, -148]] : [[-48, -148], [30, -176]]; o.balle = c > 0 ? 1 : 0; o.dx = 8 * c; o.coudes = 0.4; }   // bras bas, sur le côté
        }
        else if (ph === "sept") { o.pieds = [[-15, 0], [15, 0]]; o.mains = [[-10, -126], [10, -126]]; o.balle = 1; o.deux = true; }
        else if (ph === "arme") { o.pieds = [[-16, 0], [13, 0]]; o.mains = [[-28, -134], [24, -206]]; o.dx = 3; o.balle = 1; o.coudes = -0.2; }
        else if (ph === "vol" || ph === "verdict") {
          const depuis = ph === "vol" ? s.tp : 9, u = doux(depuis / 0.14), faute = r && !r.tr, lob = r && r.genre === "lob";
          if (faute) { o.mains = [[-22, -100], [22, -100]]; o.mine = "depit"; o.h = 94; o.balle = r.type === "trois" || r.type === "retombe" || r.type === "marcher" ? 1 : undefined; if (o.balle !== undefined) { o.mains = [[-10, -118], [10, -118]]; o.deux = true; } }
          else if (ph === "verdict" && r.type === "but") { o.mains = [[-31, -203], [31, -203]]; saut = calme ? 0 : Math.abs(Math.sin(s.tp * 9)) * 0.12 * Math.max(0, 1 - s.tp); }
          else if (ph === "verdict" && s.tp > 0.25) { o.mains = [[-21, -98], [21, -98]]; o.mine = "depit"; }
          else { o.mains = [[-31, -122], lob ? [lerp(24, 18, u), lerp(-208, -196, u)] : [lerp(24, 3, u), lerp(-208, -132, u)]]; o.dx = lerp(3, -3, u); if (zVu > 0.02) o.pieds = [[-10, -2], [12, -14]]; }
        }
        if (mir) return () => perso(PX(J.x, J.y), PZ(J.y, zVu + saut), echelle(J.y), o);
        ombreSol(J.x, J.y, 30);
        perso(PX(J.x, J.y), PZ(J.y, zVu + saut), echelle(J.y), o);
      }
      const NUMS = ["3", "5", "8", "11"];
      function defenseur(m, i, mir) {
        const ph = s.phase, r = s.res, haut = ph === "air" || ph === "vol" || ph === "verdict" && r && r.type === "contre", k = echelle(m.y) * (RHB.base0 + RHB.baseN * s.niveau) / 2.16;
        const o = { maillot: TERRAIN.teinte, short: "#3B2A7A", num: NUMS[i], encre: C, coiffe: CHEV[i + 1], h: 88, pieds: [[-17, 0], [17, 0]], mains: [[-33, -124], [33, -124]], mine: "calme" };
        let x = m.x, z = m.z;
        if (haut) { o.h = 96; o.pieds = z > 0.01 ? [[-10, -3], [10, -3]] : [[-13, 0], [13, 0]]; o.mains = [[-13, -209], [13, -209]]; o.mine = "effort"; o.coudes = 0; if (ph === "verdict") { o.mine = r.qui === i ? "joie" : "calme"; z = 0; } else if (ph === "vol") z = Math.max(0, m.z - s.tp * 1.6); }
        else if (ph === "verdict" && r && r.type === "but") { o.mine = "depit"; o.mains = [[-22, -96], [22, -96]]; o.h = 94; }
        else if (!calme) x += Math.sin(tv * 3 + i * 2.1) * 0.05;
        if (mir) return () => perso(PX(x, m.y), PZ(m.y, z), k, o);
        ombreSol(x, m.y, 30);
        perso(PX(x, m.y), PZ(m.y, z), k, o);
      }
      // Le ballon est-il capté (et non repoussé) ? Un arrêt près du corps, à mi-hauteur, ou un lob cueilli : il le garde dans les mains.
      const capte = r => !!(r && r.type === "arret" && r.pk && (r.genre === "lob" || Math.abs(r.pk.x - s.gk.x) < 0.45 && r.pk.z > 0.5 && r.pk.z < 1.75));
      // Le gardien, de face, en tenue à manches longues et pantalon, genouillères, bandeau. Position de base : genoux fléchis, bras en W à
      // hauteur de tête, poids vers l'avant ; il suit le bras du tireur en pas chassés (le pied d'attaque part, l'autre le rejoint), penche
      // les épaules et lève le bras du côté menacé, suit le ballon des yeux ; au moment du tir, un sautillement d'appel (pieds décollés),
      // puis l'appel (il fléchit) et la parade selon la hauteur du ballon : grand écart au ras du sol, plongeon en arc à mi-hauteur ou en
      // lucarne, qui finit au sol, couché sur le côté, avant de se relever ; face au lob, il recule à petits pas puis saute bras tendus.
      // Un ballon près du corps est capté et gardé contre la poitrine. Il va aussi loin que sa portée le permet au moment où le ballon le
      // passe : sur un but, on le voit s'étirer sans l'atteindre.
      function gardien(mir) {
        const ph = s.phase, g = s.gk, r = s.res, sept = s.type === "sept", L = 100 / KZ;            // L : centimètres de figure par mètre de terrain
        const o = { maillot: G, manches: true, short: "#1B4D3A", bas: "#1B4D3A", num: "1", encre: Y, coiffe: "#3B2412", bandeau: Y, h: 80, pieds: [[-26, 0], [26, 0]], mains: [[-44, -152], [44, -152]], coudes: 0.15, mine: "calme", chaussure: Y };
        let x = g.x, y = g.y, z = 0;
        // Le regard : vers le ballon (dans la main du tireur, ou en vol).
        const bv = balle(), J = s.tireur, cible = bv ? { x: bv[0], z: bv[2] } : { x: J.x, z: J.z + RHB.bras };
        o.regard = [borne((cible.x - x) * 1.4, -1, 1), borne((1.5 - cible.z) * 0.6, -1, 1)];
        const enJeu = !(ph === "vol" || ph === "verdict") || !r || !r.pk;
        if (enJeu) {
          // Les pas chassés : la phase avance avec la distance parcourue ; le pied du côté où il va décolle le premier.
          const mov = calme ? 0 : Math.min(1, vitG * 26), phi = pasG, dir = Math.sign(g.v || 0) || 1;
          const tete = mov * 8 * Math.max(0, Math.sin(phi)), suit = mov * 8 * Math.max(0, -Math.sin(phi)), lg = 26 + mov * 6 * Math.cos(phi);
          o.pieds = dir > 0 ? [[-lg, -suit], [lg, -tete]] : [[-lg, -tete], [lg, -suit]];
          o.h = 80 - mov * 3 * Math.abs(Math.sin(phi)) + (calme ? 0 : Math.sin(tv * 6) * 1.1 * (1 - mov));
          // Le côté menacé : les épaules penchent, le bras de ce côté monte un peu.
          const menace = enVisee() ? borne((s.ax - x) * 0.8, -1, 1) : 0;
          o.dx = menace * 6;
          if (sept && ph !== "passe" || g.sorti && ph === "air") o.mains = [[-52, -176], [52, -176]];
          else if (g.garde === "haute" && ph !== "passe") { o.mains = [[-30, -214], [30, -214]]; o.coudes = 0; o.h = 88; }
          o.mains = o.mains.map((m, i) => [m[0], m[1] - Math.max(0, (i ? 1 : -1) * menace) * 12]);
          // Le sautillement d'appel, juste avant le tir : au sommet du saut du tireur, ou quand la jauge du jet de 7 m approche du plein.
          const ts = ph === "air" ? sommetHB(s) : 0, hop = ph === "air" ? borne((s.tau - 0.7 * ts) / (0.3 * ts), 0, 1) : ph === "arme" ? borne((s.p - 0.6) / 0.3, 0, 1) : 0;
          if (hop > 0 && !calme) { const k = Math.sin(Math.PI * hop); z = 0.05 * k; o.pieds = o.pieds.map(f => [f[0] * 0.92, f[1] - 4 * k]); o.h += 2 * k; }
          if (ph === "verdict" && r && r.type === "but") o.mine = "depit";
        } else {
          const k = r.pk, dx = k.x - g.x, cote = Math.sign(dx) || g.sens || 1, tn = ph === "vol" ? s.bt : r.fin + s.tp, tR = r.trk, tk = r.tk;
          // Sur un tir rapide, le ballon le passe à peine son temps de réaction écoulé : à l'image, il part dès le tir (il anticipe, comme un
          // vrai gardien) et arrive en extension au contact. Sur un but, il s'étire un peu au-delà de sa portée et le manque de peu.
          const t0 = Math.min(tR, tk * 0.4), appel = doux(tn / 0.08) * (1 - doux((tn - t0) / 0.1));   // il fléchit pour prendre son appel
          const a = doux((tn - t0) / Math.max(0.12, tk - t0)), apres = Math.max(0, tn - tk), pris = capte(r);
          const lat = (r.type === "arret" ? Math.abs(dx) : Math.min(Math.abs(dx), Math.max(0.12, r.portee + 0.25))) * L, H = k.z * L;
          const releve = doux((apres - 0.62) / 0.32);                                               // il se relève
          o.h = 80 - 7 * appel;
          if (r.genre === "lob") {
            const u = doux((tn - t0) / Math.max(0.2, tk - t0)), pas = calme ? 0 : Math.sin(tn * 16) * 7 * (1 - u * 0.5);
            y = g.y + (r.yk - g.y) * u;
            const sa = doux((tn - tk + 0.32) / 0.28) * (1 - doux((apres - 0.15) / 0.3));
            z = sa * 0.42; o.h = lerp(78, 94, sa);
            o.pieds = [[-16, -Math.max(0, pas) - 6 * sa], [16, -Math.max(0, -pas) - 6 * sa]];
            const hx = pris && apres > 0 ? 0 : cote * Math.min(lat, 60) * 0.5;
            o.mains = [[hx - 14, -226], [hx + 14, -226]]; o.coudes = 0;
            if (pris && apres > 0) { o.balle = 1; o.deux = true; o.mains = apres > 0.35 ? [[-12, -150], [12, -150]] : [[-12, -222], [12, -222]]; }
          } else if (pris) {
            // L'arrêt capté : il glisse vers le ballon, les mains se referment dessus, puis il le serre contre lui.
            x = g.x + dx * 0.55 * a;
            const vise = [(k.x - x) * L, -Math.max(70, H)], tenu = apres > 0;
            o.mains = tenu ? (apres > 0.25 ? [[-12, -150], [12, -150]] : [[vise[0] - 11, vise[1]], [vise[0] + 11, vise[1]]]) : [[lerp(-44, vise[0] - 12, a), lerp(-152, vise[1], a)], [lerp(44, vise[0] + 12, a), lerp(-152, vise[1], a)]];
            if (tenu) { o.balle = 1; o.deux = true; }
            if (k.z < 0.9) { o.h = lerp(80 - 7 * appel, 62, a); o.pieds = [[-30, 0], [30, 0]]; }
            else { z = 0.12 * a * (1 - doux(apres / 0.25)); o.h = lerp(o.h, 90, a); }
            o.coudes = 0.5;
          } else if (k.z < 0.6) {
            // Le grand écart : la jambe part vers le ballon, la main du même côté descend, l'autre bras reste haut ; il se relève ensuite.
            const e = a * (1 - releve), hanche = cote * Math.min(lat * 0.4, 36) * e, pied = Math.max(30, lat - Math.abs(hanche) + 10);
            x = g.x + hanche / L; o.h = lerp(80 - 7 * appel, 46, e);
            o.pieds = cote > 0 ? [[lerp(-26, -40, e), 0], [lerp(26, pied, e), 0]] : [[lerp(-26, -pied, e), 0], [lerp(26, 40, e), 0]];
            const basse = [cote * lerp(44, Math.min(lat, 80), e), lerp(-152, -Math.max(40, H + 30), e)], libre = [-cote * 34, lerp(-152, -176, e)];
            o.mains = cote > 0 ? [libre, basse] : [basse, libre];
          } else {
            // Le plongeon : une poussée de la jambe opposée, le corps part en arc vers le ballon en basculant, bras tendus ; après le contact,
            // il retombe au sol, couché sur le côté, puis se relève.
            const glisse = cote * Math.max(0, lat - 70) * a, haut = Math.min(0.45, Math.max(0.08, k.z - 0.9) * 0.5 + (lat > 90 ? 0.1 : 0));
            const chute = doux(apres / 0.32) * (1 - releve), bascule = cote * a * borne((lat - 15) / 130, 0, 1) * (k.z > 1.45 ? 0.6 : 1.1);
            x = g.x + glisse / L * (1 - 0.6 * releve);
            z = haut * Math.sin(Math.PI * 0.5 * a) * (1 - chute) * (1 - releve);
            o.rot = lerp(bascule, cote * 1.38, chute) * (1 - releve);
            o.h = lerp(lerp(80 - 7 * appel, 94, a), 30, chute); o.coudes = 0;
            const tendue = [cote * 34, -212], autre = [cote * 6, -206];
            o.mains = cote > 0 ? [autre, tendue] : [tendue, autre];
            const pousse = lerp(0, 34, a) * (1 - chute);
            o.pieds = cote > 0 ? [[-18 - 10 * a, -lerp(0, 8, a)], [lerp(26, 46, a), -pousse]] : [[lerp(-26, -46, a), -pousse], [18 + 10 * a, -lerp(0, 8, a)]];
            if (releve > 0) { o.mains = o.mains.map(m => [lerp(m[0], m[0] > 0 ? 44 : -44, releve), lerp(m[1], -152, releve)]); o.pieds = [[lerp(o.pieds[0][0], -26, releve), o.pieds[0][1] * (1 - releve)], [lerp(o.pieds[1][0], 26, releve), o.pieds[1][1] * (1 - releve)]]; o.h = lerp(o.h, 80, releve); }
          }
          o.mine = r.type === "arret" ? (ph === "verdict" ? "joie" : "effort") : ph === "verdict" && s.tp > 0.2 ? "depit" : "effort";
          if (ph === "verdict" && r.type === "but") o.regard = [0, -1];                               // il regarde le ballon au fond du filet
        }
        if (mir) return () => perso(PX(x, y), PZ(y, z), echelle(y), o);
        ombreSol(x, y, 36);
        perso(PX(x, y), PZ(y, z), echelle(y), o);
      }
      // Les rebonds au sol d'un ballon lâché de la hauteur z0 avec la vitesse verticale vz0 (il perd près de la moitié à chaque rebond).
      const rebondir = (z0, vz0, t) => { let z = z0, v = vz0; for (let i = 0; i < 6; i++) { const t1 = (v + Math.sqrt(v * v + 2 * RHB.g * Math.max(0, z - RHB.rb))) / RHB.g; if (t < t1) return z + v * t - 0.5 * RHB.g * t * t; t -= t1; v = -(v - RHB.g * t1) * 0.55; z = RHB.rb; } return RHB.rb; };
      // Où est le ballon quand il n'est dans la main de personne : [x, y, z], ou rien.
      function balle() {
        const ph = s.phase, J = s.tireur, r = s.res;
        if (ph === "passe" && s.type !== "sept") { const u = s.tp / RHB.passe, cote = s.poste > 0 ? 1 : -1; return [lerp(J.x - cote * 5.5, J.x, u), J.y + 0.2, 1.2 + 0.66 * Math.sin(u * Math.PI) + 0.1 * u]; }
        if ((ph !== "vol" && ph !== "verdict") || !r || !r.tr) return null;
        if (ph === "vol") { const q = r.tr.pos(Math.min(s.bt, r.fin)); return [q.x, q.y, Math.max(RHB.rb, q.z)]; }
        const a = s.tp, e = r.tr.pos(r.fin), v = r.tr.vit(r.fin);
        if (r.type === "but") return [e.x + v.x * 0.05 * Math.min(1, a * 6), -Math.min(0.85, a * 7), rebondir(e.z, 0, a)];
        if (r.type === "contre") return [e.x + (v.x * 0.3 + (e.x - J.x) * 0.3) * a, e.y - v.y * 0.25 * a, rebondir(e.z, 1.8, a)];
        if (r.type === "arret" && capte(r)) return null;                                          // capté : il le tient (dessiné dans ses mains)
        if (r.type === "arret" && e.z > 1.6) return [e.x + Math.sign(e.x - s.gk.x || 1) * 0.6 * a, e.y - Math.min(1, a * 3), rebondir(e.z, 3, a)];   // claqué par-dessus la barre
        if (r.type === "arret") { const c = Math.sign(e.x - s.gk.x) || 1; return [e.x + c * 1.6 * a, e.y + 2.2 * a, rebondir(e.z, 2.2, a)]; }
        if (r.type === "poteau" || r.type === "barre") return [e.x + (r.type === "poteau" ? -Math.sign(e.x) * 2.2 : v.x * 0.2) * a, -v.y * 0.35 * a, rebondir(e.z, r.type === "barre" ? 2.5 : v.z * 0.3, a)];
        if (a > 0.45) return null;
        const q = r.tr.pos(r.fin + a); return [q.x, q.y, Math.max(RHB.rb, q.z)];
      }
      // Le pupitre, en bas : la série vers le jet de 7 m, la consigne et son instrument, le cran de la défense.
      const X0 = 78, X1 = 282, YG = 523;
      function pupitre() {
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(6, 492, 348, 44, 10); ctx.fill();
        const ph = s.phase, r = s.res, ligne = (t, coul) => { let px = 10.2; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width; if (l > 206) px = Math.max(7.4, px * 206 / l); texte(ctx, t, 180, 504, px, coul || C); };
        const tube = () => { ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(X0, YG - 6, X1 - X0, 12, 6); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.4; ctx.stroke(); };
        const plein = (u, coul) => { if (u <= 0.01) return; ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(X0 + 1.5, YG - 4.5, Math.max(6, (X1 - X0 - 3) * borne(u, 0, 1)), 9, 4.5); ctx.fill(); };
        const curseur = (u, coul) => { const x = lerp(X0, X1, borne(u, 0, 1)); ctx.fillStyle = coul || C; trait(ctx, 1.6); ctx.beginPath(); ctx.roundRect(x - 3.2, YG - 9, 6.4, 18, 2.5); ctx.fill(); ctx.stroke(); };
        texte(ctx, "SÉRIE", 40, 503, 7.6, Y); const dans = s.septDu ? 3 : s.serie % RHB.serie7;
        for (let i = 0; i < 3; i++) { ctx.fillStyle = i < dans ? Y : "rgba(255,251,242,.18)"; ctx.strokeStyle = Y; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(26 + i * 14, 518, 4.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
        texte(ctx, s.serie > 1 ? "×" + s.serie : "7 m", 40, 530.5, 7.4, s.serie > 1 ? C : "rgba(255,251,242,.6)");
        texte(ctx, "DÉFENSE", 320, 503, 7.6, Y);
        for (let i = 0; i <= RHB.nmax; i++) { ctx.fillStyle = i <= s.niveau ? (i > 4 ? R : i > 1 ? O : G) : "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.roundRect(297 + i * 5.9, 524 - 2 - i * 1.3, 4.3, 6 + i * 1.3, 1.5); ctx.fill(); }
        if (ph === "fiche") { ligne("Chrono en pause", Y); texte(ctx, tactile ? "Touchez l'écran quand vous êtes prêt" : "Espace ou clic quand vous êtes prêt", 180, YG, 9.6, C); }
        else if (ph === "passe" || ph === "elan") {
          if (s.type === "sept") { ligne("Jet de 7 mètres : attendez le coup de sifflet", Y); tube(); return; }
          const tot = 3 * RHB.pas + RHB.tolE, u = ph === "elan" ? s.tp / tot : 0, k = 3 * RHB.pas / tot;
          ligne(ph === "passe" ? POSTES[s.poste + 1] + " : la passe arrive…" : tactile ? "Touchez et tenez au 3e appui : saut" : "Espace (tenu) au 3e appui : saut", ph === "elan" && s.tp > 2 * RHB.pas ? Y : C);
          tube(); ctx.fillStyle = "rgba(236,213,103,.9)"; ctx.beginPath(); ctx.roundRect(lerp(X0, X1, k - RHB.fenE * 0.5 / tot), YG - 4.5, (X1 - X0) * RHB.fenE / tot, 9, 3); ctx.fill();
          for (let i = 1; i <= 3; i++) { const x = lerp(X0, X1, k * i / 3); ctx.fillStyle = i === 3 ? N : C; ctx.fillRect(x - 1, YG - 5, 2, 10); }
          curseur(u, C);
        } else if (ph === "air" || ph === "arme" || ph === "sept") {
          const genre = ph === "sept" ? "force" : genreHB(s, s.az);
          if (ph === "sept") ligne(s.tp < RHB.siffle ? "Jet de 7 mètres : attendez le coup de sifflet" : tactile ? "Sifflé ! Touchez, visez, relâchez : 3 s" : "Sifflé ! Espace, flèches, relâchez : 3 s", Y);
          else if (genre === "rebond") ligne("Viseur au sol : tir à rebond · relâchez " + (ph === "air" ? "au sommet" : "jauge haute"), Y);
          else if (genre === "lob") ligne("Viseur au-dessus de la barre : lob · relâchez quand vous voulez", Y);
          else ligne(tactile ? "Glissez pour viser · relâchez " + (ph === "air" ? "au sommet" : "jauge pleine") : "Flèches pour viser · relâchez " + (ph === "air" ? "au sommet" : "jauge pleine"), s.p > 0.85 ? Y : C);
          tube();
          plein(ph === "sept" ? 0 : genre === "lob" ? 1 : s.p, genre === "lob" ? V : s.p > 0.85 ? Y : s.p > 0.5 ? G : B);
          if (ph !== "sept") texte(ctx, genre === "lob" ? "LOB" : "PUISSANCE", 180, YG + 0.5, 7, genre === "lob" || s.p > 0.5 ? N : "rgba(255,251,242,.85)");
        } else if (ph === "vol" || ph === "verdict") {
          const tir = r && r.tr;
          if (r && r.type === "but") ligne((r.genre === "lob" ? "Lob · " : r.genre === "rebond" ? "Rebond · " : "") + "élan " + Math.round((s.type === "sept" ? 0.5 : s.q) * 100) + " % · " + (r.genre === "lob" ? "" : "puissance " + Math.round(r.p * 100) + " % · ") + "placement " + Math.round(r.coin * 100) + " %", Y);
          else if (ph === "verdict" && r) ligne(r.tr ? conseil(r) : VERDICTS[r.type][1]);
          else ligne("Le tir est parti…");
          tube(); if (tir) { plein(r.genre === "lob" ? 0.25 : r.p, r.genre === "lob" ? V : r.p > 0.85 ? Y : r.p > 0.5 ? G : B); texte(ctx, Math.round(r.v * 3.6) + " km/h", 180, YG + 0.5, 7.6, r.p > 0.5 && r.genre !== "lob" ? N : C); }
        }
      }
      // La fiche d'ouverture, chrono en pause : le geste en trois vignettes (sauter, viser, tirer), puis les trois tirs. Le rond plein : le doigt appuyé ; le rond vide : relâché.
      function fiche() {
        const k = calme ? 1 : Math.min(1, s.tp / 0.25), LT = 92, GT = 10, X0f = 180 - (3 * LT + 2 * GT) / 2, YT = 210, HT = 74;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = "rgba(13,2,40,.6)"; ctx.fillRect(0, 39, W, 453);
        trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(16, 124, 328, 350, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(16, 124, 328, 46, [16, 16, 0, 0]); ctx.fill();
        texte(ctx, "HANDBALL · " + duree + " S DE CHRONO", 180, 137, 9, Y);
        texte(ctx, "Le tir en suspension", 180, 155, 17, C);
        texte(ctx, "Agiter avant emploi : trois appuis, un saut, un tir.", 180, 188, 10.6, N);
        const doigtF = (x, y, appuye) => { trait(ctx, 2.2); ctx.fillStyle = appuye ? N : C; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
        const cage = (x, y) => { ctx.strokeStyle = R; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - 26, y + 14); ctx.lineTo(x - 26, y - 14); ctx.lineTo(x + 26, y - 14); ctx.lineTo(x + 26, y + 14); ctx.stroke(); ctx.fillStyle = "rgba(38,7,109,.3)"; ctx.fillRect(x - 24, y, 30, 14); };
        const mire = (x, y, r2) => { ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.3); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke(); if (r2) { ctx.strokeStyle = "#C9A227"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, r2, 0, 6.3); ctx.stroke(); } };
        const TITRES = ["Sauter", "Viser", "Tirer"], SOUS = [tactile ? "touchez au 3e appui" : "Espace au 3e appui", tactile ? "glissez, doigt posé" : "flèches, Espace tenu", "relâchez"];
        for (let i = 0; i < 3; i++) {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          trait(ctx, 2); ctx.fillStyle = "#EFE9FB"; ctx.beginPath(); ctx.roundRect(x, YT, LT, HT, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + 4, YT + 4, 9, 0, 6.3); ctx.fill(); texte(ctx, String(i + 1), x + 4, YT + 4.5, 10, Y);
          if (i === 0) { for (let j = 0; j < 3; j++) { const px = cx - 26 + j * 24, py = YT + 44 - j * 12; ctx.fillStyle = j === 2 ? Y : "rgba(38,7,109,.35)"; trait(ctx, j === 2 ? 2 : 0.01); ctx.beginPath(); ctx.ellipse(px, py, 5, 8.5, 0.5, 0, 6.3); ctx.fill(); if (j === 2) ctx.stroke(); texte(ctx, String(j + 1), px + 12, py - 8, 9, j === 2 ? O : "rgba(38,7,109,.6)"); } doigtF(cx + 30, YT + 59, true); }
          else if (i === 1) { cage(cx, YT + 30); mire(cx + 14, YT + 23); texte(ctx, "↔", cx - 16, YT + 58, 17, O); doigtF(cx + 12, YT + 58, true); }
          else { cage(cx, YT + 30); mire(cx + 14, YT + 23, 8.5); doigtF(cx, YT + 58, false); }
          texte(ctx, TITRES[i], cx, YT + HT + 12, 11, N); texte(ctx, SOUS[i], cx, YT + HT + 25, 8, "rgba(38,7,109,.78)");
          if (i < 2) texte(ctx, "›", x + LT + GT / 2, YT + HT / 2, 16, "rgba(38,7,109,.5)");
        }
        // Les trois tirs : un pictogramme de la trajectoire, le nom, quand relâcher.
        const YR = 346, TIRS = [["En force", "au sommet du saut", 0], ["Lob", "viseur sur la barre", 1], ["Rebond", "viseur au sol", 2]];
        texte(ctx, "TROIS TIRS", 180, YR - 18, 8.6, O);
        TIRS.forEach(([t, st, j], i) => {
          const x = X0f + i * (LT + GT), cx = x + LT / 2;
          ctx.fillStyle = "#F6F1E2"; ctx.beginPath(); ctx.roundRect(x, YR - 6, LT, 50, 9); ctx.fill(); trait(ctx, 1.4); ctx.stroke();
          ctx.strokeStyle = j === 1 ? V : j === 2 ? G : O; ctx.lineWidth = 2.4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x + 10, YR + 16);
          if (j === 0) ctx.quadraticCurveTo(cx, YR + 2, x + LT - 14, YR + 6); else if (j === 1) ctx.quadraticCurveTo(cx - 6, YR - 22, x + LT - 14, YR + 10); else { ctx.lineTo(cx + 4, YR + 22); ctx.lineTo(x + LT - 14, YR + 8); }
          ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = Y; trait(ctx, 1.4); ctx.beginPath(); ctx.arc(x + LT - 14, YR + (j === 0 ? 6 : j === 1 ? 10 : 8), 3.6, 0, 6.3); ctx.fill(); ctx.stroke();
          texte(ctx, t, cx, YR + 28, 9.6, N); texte(ctx, st, cx, YR + 38, 7.4, "rgba(38,7,109,.78)");
        });
        texte(ctx, "Visez hors de l'ombre du mur. Gardien sorti : lobez-le.", 180, 408, 9.2, N); texte(ctx, "Bras levés : tirez bas ou à rebond.", 180, 420, 9.2, N);
        const pret = s.tp >= RHB.ficheMin, vif = pret && (calme || Math.floor(tv * 2.4) % 2 === 0);
        ctx.fillStyle = pret ? (vif ? Y : "#F3E7A8") : "rgba(38,7,109,.12)"; trait(ctx, 2.4); ctx.beginPath(); ctx.roundRect(64, 432, 232, 28, 14); ctx.fill(); if (pret) ctx.stroke();
        texte(ctx, pret ? (tactile ? "Touchez pour lancer le chrono" : "Espace ou clic pour lancer le chrono") : "Chrono en pause…", 180, 446.5, 11.4, pret ? N : "rgba(38,7,109,.55)");
        ctx.restore();
      }
      // Les points visés, dans le plan du but ou au sol pour le rebond, ramenés à l'écran.
      const ecranVise = (x, c) => c < 0 ? [PX(x, borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax)), PY(borne(-c * RHB.rebY, RHB.rebMin, RHB.rebMax))] : [PX(x, 0), PZ(0, c)];
      function dessiner(dt) {
        tv += dt;
        if (!fond) fond = peindreFond(); if (!cage) cage = peindreCage(); if (!foule) foule = peindreFoule(); if (!ruban) ruban = peindreRuban();
        if (!motif) { const t = document.createElement("canvas"); t.width = t.height = 12; const g = t.getContext("2d"); g.fillStyle = "rgba(13,2,40,.6)"; g.fillRect(0, 0, 12, 12); g.strokeStyle = "rgba(236,119,57,.85)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-3, 15); g.lineTo(15, -3); g.moveTo(-3, 3); g.lineTo(3, -3); g.moveTo(9, 15); g.lineTo(15, 9); g.stroke(); motif = ctx.createPattern(t, "repeat"); }
        const ph = s.phase, J = s.tireur, r = s.res, sept = s.type === "sept";
        // Ce qui vient de se passer : vibrations, poussière, confettis, public.
        if (ph !== vuPhase) {
          if (ph === "air") nuage(PX(J.x, J.y), PY(J.y), 6);
          if (ph === "vol") { vib("coup"); trainee.length = 0; }
          if (ph === "sept") vib("tic");
          if (ph === "passe" && s.gk.sorti && !sept) sortiesVues++;
          if (ph === "passe" && s.gk.garde === "haute") gardesVues++;
          if (ph === "verdict" && r) {
            if (r.type === "but") { vib(r.lucarne || s.septDu || r.genre !== "force" ? "bravo" : "ok"); eclair = tv; joie = 1.6; if (r.lucarne || s.septDu || r.genre === "lob") confettis(r.lucarne && s.septDu ? 46 : 28); }
            else if (r.tr) { vib(r.type === "poteau" || r.type === "barre" || r.type === "contre" ? "boum" : "rate"); if (r.type === "poteau" || r.type === "barre" || r.type === "contre") secousse = tv; }
            else vib("rate");
          }
          if (vuPhase === "sept" || vuPhase === "arme") premierSept = false;
          vuPhase = ph; vuPas = -1;
        }
        if (ph === "elan") { const k = Math.min(3, Math.floor(s.tp / RHB.pas)); if (k !== vuPas) { if (k > 0) { vib("tic"); nuage(PX(J.x, J.y), PY(J.y), 2); } vuPas = k; } }
        zVu = ph === "air" ? J.z : Math.max(0, zVu - 3.2 * dt);
        joie = Math.max(0, joie - dt);
        vitG = Math.abs(s.gk.x - gxVu) / Math.max(dt, 1e-3) * 0.05 + vitG * 0.8; gxVu = s.gk.x; pasG += Math.abs(s.gk.v || 0) * dt * 14;   // un pas chassé tous les 45 cm environ
        const choc = !calme && tv - secousse < 0.25 ? (0.25 - (tv - secousse)) / 0.25 : 0;
        ctx.save(); if (choc) ctx.translate(Math.sin(tv * 90) * 2 * choc, Math.cos(tv * 75) * 2 * choc);
        ctx.drawImage(fond, 0, 0, W, HB_H);
        // Le public, en seize tranches : il saute quand un but est marqué, ondule à peine sinon. Les flashs des téléphones.
        ctx.fillStyle = "#24106A"; ctx.fillRect(0, Y_TRIB, W, H_TRIB);
        const NT = 16, lt = W / NT;
        for (let i = 0; i < NT; i++) { const dy = calme ? 0 : joie > 0 ? -5 * Math.abs(Math.sin(tv * 11 + i * 1.7)) * Math.min(1, joie) : -0.7 * Math.abs(Math.sin(tv * 1.4 + i * 0.9)); ctx.drawImage(foule, i * lt * 3, 0, lt * 3 + 1, H_TRIB * 3, i * lt, Y_TRIB + dy, lt + 0.4, H_TRIB); }
        if (!calme && Math.random() < dt * (joie > 0 ? 14 : 0.7) && flashs.length < 12) flashs.push({ x: 6 + Math.random() * (W - 12), y: Y_TRIB + 6 + Math.random() * 40, t: 0 });
        for (let i = flashs.length - 1; i >= 0; i--) { const f = flashs[i]; f.t += dt; if (f.t > 0.18) { flashs.splice(i, 1); continue; } const a = 1 - f.t / 0.18, d = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 9); d.addColorStop(0, "rgba(255,255,255," + a + ")"); d.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = d; ctx.fillRect(f.x - 9, f.y - 9, 18, 18); }
        const voile = ctx.createLinearGradient(0, Y_TRIB, 0, Y_TRIB + 26); voile.addColorStop(0, "rgba(13,2,40,.55)"); voile.addColorStop(1, "rgba(13,2,40,0)"); ctx.fillStyle = voile; ctx.fillRect(0, Y_TRIB, W, 26);
        ctx.fillStyle = N; ctx.fillRect(0, 89, W, 3.5);
        // Les panneaux lumineux, qui défilent ; dorés et clignotants sur un but.
        const or = joie > 0, dec = calme ? 0 : (tv * (or ? 60 : 16)) % 360;
        ctx.drawImage(ruban, dec * 3, or ? HP * 3 : 0, W * 3, HP * 3, 0, 92, W, HP);
        if (or && !calme && Math.floor(tv * 6) % 2) { ctx.fillStyle = "rgba(236,213,103,.18)"; ctx.fillRect(0, 92, W, HP); }
        ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, 92, W, 1.2);
        tableauScore();
        ctx.drawImage(cage, 0, 0, W, HB_H);                                                          // la cage, devant les panneaux et le tableau
        if (ph !== "fiche") {
          // Les appuis de l'élan, marqués au sol : le troisième, doré, est celui du saut.
          if (!sept && (ph === "passe" || ph === "elan")) for (let i = 1; i <= 3; i++) {
            const u = i / 3, y = RHB.y0 + (RHB.y3 - RHB.y0) * u, x = s.poste * RHB.aile * (1.12 - 0.12 * u) + (i % 2 ? -0.13 : 0.13), fait = ph === "elan" && s.tp >= i * RHB.pas, e = E(y) / 100;
            if (i === 3) { const bat = calme ? 1 : 0.6 + 0.4 * Math.sin(tv * 9); ctx.strokeStyle = "rgba(236,213,103," + (0.9 * bat) + ")"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y), 26 * e, 11 * e, 0, 0, 6.3); ctx.stroke(); }
            ctx.fillStyle = i === 3 ? Y : fait ? "rgba(38,7,109,.6)" : "rgba(255,251,242,.75)"; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(PX(x, y), PY(y), 9 * e, 9 * e, 0, 0, 6.3); ctx.fill(); ctx.stroke();
            texte(ctx, String(i), PX(x, y) + (i % 2 ? -17 : 17) * e * 1.2, PY(y), 12, i === 3 ? Y : C);
          }
          // L'ombre du mur : les points de la cage, et du sol devant elle, que le mur contrerait pour le tir qui partirait maintenant.
          if (ph === "air") {
            const cases = ombreHB(s);
            ctx.save(); ctx.fillStyle = motif;
            ctx.beginPath(); ctx.rect(PX(-HB_L, 0) + 2, PZ(0, HB_HT) + 2, 2 * HB_L * E(0) - 4, HB_HT * KZ * E(0) - 2); ctx.rect(0, PY(0) + 2, W, PY(RHB.rebMax + 0.2) - PY(0)); ctx.clip();
            ctx.beginPath();
            for (const [x, c] of cases) {
              if (c >= 0) { const xa = PX(x - 0.076, 0), ya = PZ(0, c + 0.076); ctx.rect(xa, ya, PX(x + 0.076, 0) - xa, PZ(0, c - 0.076) - ya); }
              else { const y0 = borne(-(c + 0.076) * RHB.rebY, 0, RHB.rebMax + 0.2), y1 = borne(-(c - 0.076) * RHB.rebY, 0, RHB.rebMax + 0.2); ctx.moveTo(PX(x - 0.076, y0), PY(y0)); ctx.lineTo(PX(x + 0.076, y0), PY(y0)); ctx.lineTo(PX(x + 0.076, y1), PY(y1)); ctx.lineTo(PX(x - 0.076, y1), PY(y1)); ctx.closePath(); }
            }
            ctx.fill(); ctx.restore();
          }
          // Le filet qui se creuse sur un but.
          if (ph === "verdict" && r && r.type === "but" && s.tp < 0.9 && !calme) {
            const u = Math.min(1, s.tp / 0.12) * Math.max(0, 1 - (s.tp - 0.3) / 0.6), x = PX(r.xa, -0.3), y = PZ(-0.3, r.za), rr = 16 + 10 * u;
            const d = ctx.createRadialGradient(x, y, 2, x, y, rr); d.addColorStop(0, "rgba(13,2,40," + (0.45 * u) + ")"); d.addColorStop(1, "rgba(13,2,40,0)"); ctx.fillStyle = d; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.fill();
            ctx.strokeStyle = "rgba(255,251,242," + (0.7 * u) + ")"; ctx.lineWidth = 0.9;
            for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(x - rr, y + k * 4); ctx.quadraticCurveTo(x, y + k * 4 + 7 * u * (1 - Math.abs(k) / 4), x + rr, y + k * 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + k * 4, y - rr); ctx.quadraticCurveTo(x + k * 4 + 5 * u * (1 - Math.abs(k) / 4), y, x + k * 4, y + rr); ctx.stroke(); }
          }
          // Les acteurs, du plus loin au plus près, et le ballon à sa place dans la profondeur ; d'abord leurs reflets sur le sol brillant.
          const acteurs = [[s.gk.y, m => gardien(m), s.gk.y]]; s.mur.forEach((m, i) => acteurs.push([m.y, mi => defenseur(m, i, mi), m.y])); acteurs.push([J.y, m => tireur(m), J.y]);
          const b = balle();
          if (b) acteurs.push([b[1] - 0.05, mi => {
            const x = PX(b[0], b[1]), y = PZ(b[1], b[2]), rr = Math.max(6.4, 0.125 * E(b[1]));
            if (mi) return () => ballon(x, y, rr, 0, 1.8);
            ctx.fillStyle = "rgba(13,2,40," + Math.max(0.08, 0.26 - b[2] * 0.04) + ")"; ctx.beginPath(); ctx.ellipse(x, PY(b[1]) + 1, rr, rr * 0.35, 0, 0, 6.3); ctx.fill();
            if (ph === "vol" && !calme) { trainee.push([x, y]); if (trainee.length > 7) trainee.shift(); trainee.forEach((p, i) => { ctx.fillStyle = "rgba(255,246,220," + (0.07 * i) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], rr * (0.5 + 0.07 * i), 0, 6.3); ctx.fill(); }); }
            ballon(x, y, rr, calme ? 0 : tv * 9, 1.8);
          }, Math.max(0, b[1])]);
          acteurs.sort((a, c) => a[0] - c[0]);
          ctx.save(); ctx.beginPath(); ctx.rect(0, YM, W, 492 - YM); ctx.clip();
          for (const a of acteurs) { const f = a[1](true); if (f) reflet(PY(a[2]), f); }
          ctx.restore();
          acteurs.forEach(a => a[1](false));
          // La poussière des appuis.
          for (let i = pous.length - 1; i >= 0; i--) { const q = pous[i]; q.t += dt; if (q.t > 0.6) { pous.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; ctx.fillStyle = "rgba(255,255,255," + (0.6 * (1 - q.t / 0.6)) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.t * 5, 0, 6.3); ctx.fill(); }
          // En suspension : le regard se resserre sur la cage (bords assombris).
          if (enVisee() && !calme) { const vg = ctx.createRadialGradient(180, 170, 120, 180, 170, 400); vg.addColorStop(0, "rgba(13,2,40,0)"); vg.addColorStop(1, "rgba(13,2,40,.45)"); ctx.fillStyle = vg; ctx.fillRect(0, 39, W, 453); }
          // Le viseur : la mire dans la cage (ou l'anneau posé au sol pour un rebond, avec le point d'arrivée), le début de la trajectoire en
          // pointillé, le cercle de puissance qui se referme au sommet du saut, et le nom du tir qui partirait.
          if (enVisee()) {
            const genre = genreHB(s, s.az), w = issueHB(s, s.ax, s.az, s.p, genre), [x, y] = ecranVise(s.ax, s.az), fort = s.p > 0.85, coul = genre === "lob" ? V : genre === "rebond" ? G : fort ? Y : C;
            ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 1.6; ctx.setLineDash([2, 5]); ctx.beginPath();
            const fin = genre === "rebond" ? w.T : w.T * 0.45;
            for (let i = 0; i <= 18; i++) { const q = w.tr.pos(fin * i / 18), px = PX(q.x, q.y), py = PZ(q.y, Math.max(0, q.z)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
            ctx.stroke(); ctx.setLineDash([]);
            if (genre === "lob") { const xa = PX(w.xa, 0), ya = PZ(0, w.za); ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(xa, ya, 7, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }   // où il retombera
            if (genre === "rebond") {
              const e = E(w.yb) / 100;
              for (const [l, c] of [[4.5, N], [2.2, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.ellipse(x, y, 20 * e, 8 * e, 0, 0, 6.3); ctx.stroke(); }
              const xa = PX(w.xa, 0), ya = PZ(0, w.za); ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(xa, ya, 7, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
            } else for (const [l, c] of [[5, N], [2.2, coul]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.3); ctx.moveTo(x - 13, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 13, y); ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 13); ctx.stroke(); }
            const rr = genre === "lob" ? 12 : 10 + 26 * (1 - s.p);
            ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.stroke();
            ctx.strokeStyle = genre === "lob" ? V : fort ? Y : s.p > 0.5 ? G : B; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.3); ctx.stroke();
            if (s.type !== "sept" || s.ta > 0.2) pastille(GENRES[genre], borne(x, 44, W - 44), Math.min(480, y + rr + 13), 8.4, coul, N);
          }
          // Le jet de sept mètres : les trois secondes qui s'égrènent autour du tireur.
          if ((ph === "sept" || ph === "arme") && s.tp >= RHB.siffle) {
            const u = borne((s.tp - RHB.siffle) / RHB.delai7, 0, 1), x = PX(J.x, J.y) + 44, y = PY(J.y) - 70;
            ctx.fillStyle = "rgba(13,2,40,.85)"; ctx.beginPath(); ctx.arc(x, y, 15, 0, 6.3); ctx.fill();
            ctx.strokeStyle = u > 0.66 ? O : Y; ctx.lineWidth = 4; ctx.lineCap = "butt"; ctx.beginPath(); ctx.arc(x, y, 11, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - u)); ctx.stroke();
            texte(ctx, String(Math.max(1, Math.ceil(RHB.delai7 * (1 - u)))), x, y + 0.5, 12, C);
          }
          // Les annonces.
          if (!clos) {
            const OR = "rgba(236,213,103,.96)", BLANC = "rgba(255,251,242,.96)", YA = 68, YV = 450;   // annonces en haut (sur le public) avant le tir ; verdict en bas, sous le tireur
            if (ph === "passe" && sept) { pastille("Faute du mur : jet de 7 mètres !", 180, YA, 13.5, OR, N, calme ? 1 : 1 + Math.max(0, 0.15 - s.tp) * 1.6); if (premierSept) pastille(tactile ? "Touchez, visez, relâchez en 3 s" : "Espace, flèches, relâchez en 3 s", 180, YA + 22, 10, BLANC, N); }
            else if ((ph === "passe" || ph === "elan") && s.gk.sorti && sortiesVues <= 3) pastille("Gardien sorti de sa ligne : tentez le lob !", 180, YA, 11, "rgba(185,166,240,.96)", N);
            else if ((ph === "passe" || ph === "elan") && s.gk.garde === "haute" && gardesVues <= 3) pastille("Garde haute : tirez bas ou à rebond !", 180, YA, 11, "rgba(62,155,118,.96)", C);
            else if (ph === "sept" && s.tp >= RHB.siffle && s.tp < RHB.siffle + 0.7) pastille("Sifflé !", 180, YA, 15, OR, N);
            else if (ph === "elan") { const k = Math.min(3, Math.floor(s.tp / RHB.pas)), f = s.tp - k * RHB.pas; if (k > 0) pastille(k === 3 ? "3 : sautez !" : String(k), PX(J.x, J.y), PZ(J.y, 2.3), k === 3 ? 14 : 13, k === 3 ? OR : BLANC, N, calme ? 1 : 1 + Math.max(0, 0.12 - f) * 2.5); }
            else if (ph === "air" && s.tp < 0.5 && s.n <= 2) pastille(s.q > 0.75 ? "Bel élan !" : s.q > 0.3 ? "Élan correct" : "Élan trop court", PX(J.x, J.y), PY(J.y) + 14, 10, BLANC, N);
            else if (ph === "verdict" && r) {
              const k = calme ? 1 : 1 + Math.max(0, 0.18 - s.tp) * 1.6;
              if (r.type === "but") {
                pastille((r.genre === "lob" ? "Lob ! " : r.genre === "rebond" ? "Rebond ! " : r.lucarne ? "Lucarne ! " : "But ! ") + "+" + s.gain, 180, YV, 17, G, C, k);
                const mots = []; if (r.lucarne && r.genre !== "force") mots.push("lucarne"); if (r.feinte) mots.push("feinte"); mots.push(Math.round(r.v * 3.6) + " km/h"); if (s.serie > 1) mots.push("série ×" + s.serie); if (mots.length === 1) mots.unshift("lot libéré");
                pastille(mots.join(" · "), 180, YV + 23, 10, BLANC, N);
              } else pastille(VERDICTS[r.type][0], 180, YV, 16, R, C, k);
            }
          }
          // Les confettis d'une lucarne, d'un lob ou d'une série : une pluie de gélules.
          for (let i = confs.length - 1; i >= 0; i--) { const q = confs[i]; q.t += dt; if (q.t > q.vie) { confs.splice(i, 1); continue; } q.vy += 60 * dt; q.x += (q.vx + Math.sin(q.t * 6 + q.a) * 22) * dt; q.y += q.vy * dt; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 7); ctx.globalAlpha = Math.min(1, (q.vie - q.t) * 3); ctx.fillStyle = q.c; ctx.beginPath(); ctx.roundRect(-4.5, -2, 9, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 4.5, 4, [0, 2, 2, 0]); ctx.fill(); ctx.restore(); }
          if (!calme && tv - eclair < 0.25) { ctx.fillStyle = "rgba(255,251,242," + (0.25 * (1 - (tv - eclair) / 0.25)) + ")"; ctx.fillRect(0, 39, W, 453); }
        }
        ctx.restore();
        if (ph === "fiche" && !clos) fiche(); else if (!clos) TERRAIN.dessus(ctx, s);
        pupitre();
        const note = noteHandball(s);
        bandeau(ctx, s.points + " pts · " + s.buts + (s.buts > 1 ? " buts · " : " but · ") + note + "/10", duree - s.t, duree);
        if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 200, 280, 110, 18); ctx.fill(); texte(ctx, note + " / 10", 180, 240, 40, Y); texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · " + s.buts + (s.buts > 1 ? " buts" : " but"), 180, 282, 16, C); }
      }
      const arret = boucle(dt => {
        if (!clos) {
          pasHandball(s, dt, duree);
          if (s.fini) {
            clos = true;
            const n = noteHandball(s), brut = brutHandball(s), pl = (q, un, des) => q + " " + (q > 1 ? des : un);
            const bilan = pl(s.buts, "but", "buts") + " en " + pl(s.attaques, "attaque", "attaques") + " (" + pl(s.tirs, "tir", "tirs") + "), dont " + pl(s.lobs, "lob", "lobs") + ", " + pl(s.rebonds, "tir à rebond", "tirs à rebond") + ", " + pl(s.lucarnes, "lucarne", "lucarnes") + " et " + pl(s.feintes, "feinte réussie", "feintes réussies") + (s.serieMax > 1 ? ", meilleure série de " + s.serieMax + " buts" : "") + (s.vmax ? ", tir le plus fort à " + s.vmax + " km/h" : "") + " : " + pl(brut, "point", "points") + ", soit " + n + " sur 10 (un but rapporte de 40 à 210 points selon le placement, la puissance ou le lob, le rebond, l'élan, la lucarne et la feinte, un quart de plus sur jet de 7 mètres, plus 10 % par but d'affilée ; barème progressif, 10 sur 10 à partir de " + RHB.seuils[9] + " points).";
            // Les quatre chiffres du tableau final : points, buts sur attaques, meilleure série, tir le plus fort.
            const chiffres = [[brut, brut > 1 ? "points" : "point"], [s.buts + "/" + s.attaques, s.buts > 1 ? "buts marqués" : "but marqué"], ["×" + s.serieMax, "meilleure série"], [s.vmax, "km/h, tir le plus fort"]];
            minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin(n, bilan, brut, chiffres); }, 1300);
          }
        }
        dessiner(dt);
      });
      cv.focus({ preventScroll: true });
      return () => { clearTimeout(minuterie); arret(); liberer(); retirer(); };
    };
    api.handball = handball;
    Object.assign(api._coeur, { REGL_HANDBALL: RHB, HB: { PAS: HB_PAS, L: HB_L, HT: HB_HT }, creerHandball, pasHandball, appuiHB, relacheHB, issueHB, ombreHB, tirHB, murHB, gardienHB, genreHB, arriveeLobHB, trajHB, mainHB, sommetHB, puissanceHB, vitesseHB, zoneHB, niveauHB, gainHB, noteHandball, brutHandball });
  }
  /* ----- Fin [handball] ----- */
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
