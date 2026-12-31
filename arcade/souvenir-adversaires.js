/* La borne souvenir : un adversaire par niveau pour le volley, le badminton et le penalty, une défense par niveau pour le tir en suspension, niveaux 2 à 10
   (accord du pharmacien, 30 décembre). Le niveau 1 reste le jeu du concours. Chaque adversaire a un nom, un style et un point faible, dits avant la partie :
   le battre, c'est trouver sa faille plutôt que réagir plus vite. Ses réglages multiplient ceux du niveau (souvenir.js) ; il ne s'adapte jamais au score du
   joueur, les parties restent comparables. Ces jeux sont des copies à terrain variable de jeux.js (souvenir-volley.js, -badminton.js, -penalty.js, -handball.js,
   produites par outils/arcade/souvenir-extraire.js). La borne de handball de la salle (arcade/jeux/handball.js) n'est pas concernée.
   Étalon : node outils/arcade/souvenir-terrains-etalon.js <volley|badminton|penalty|handball>. */
(() => {
  const T = window.PharmacoSouvenirTerrains, TAU = 2 * Math.PI, borne = (v, a, b) => Math.max(a, Math.min(b, v)), W = 360;
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", V = "#B9A6F0", G = "#3E9B76", R = "#D8402B", B = "#8FC7E8";
  const trait = (c, w, k) => { c.strokeStyle = k || N; c.lineWidth = w; c.lineJoin = c.lineCap = "round"; };
  const police = (c, px) => { c.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; };
  const mot = (c, m, x, y, coul, px) => { police(c, px || 10); const l = c.measureText(m).width + 16, h = (px || 10) + 8; x = borne(x, l / 2 + 6, W - l / 2 - 6); c.fillStyle = "rgba(38,7,109,.88)"; c.beginPath(); c.roundRect(x - l / 2, y - h / 2, l, h, h / 2); c.fill(); c.fillStyle = coul || Y; c.fillText(m, x, y + 0.5); };

  // Les neuf automates, un par décor : nom, couleur, et ce qu'ils portent sur la tête.
  const EQUIPE = [["Givré", "#A9D6EE", "bonnet"], ["Parasol", "#F2A65A", "lunettes"], ["Racine", "#8CBF7A", "feuille"], ["Méduse", "#D9A6E0", "tuba"], ["Sirocco", "#E3B866", "bandeau"], ["Néon", "#F07FC0", "casquette"], ["Magma", "#E8623C", "flammes"], ["Orbite", "#9DA8F0", "antennes"], ["Le Grand Automate", "#ECD567", "couronne"]];
  // Coiffe posée sur une tête ronde de centre (x, y) et de rayon r.
  const COIFFES = {
    bonnet: (c, r) => { c.fillStyle = R; c.beginPath(); c.moveTo(-r * 0.95, -r * 0.45); c.quadraticCurveTo(-r * 0.3, -r * 1.9, r * 1.1, -r * 1.35); c.quadraticCurveTo(r * 0.7, -r * 1.1, r * 0.95, -r * 0.45); c.closePath(); c.fill(); c.stroke(); c.fillStyle = C; c.beginPath(); c.roundRect(-r * 1.1, -r * 0.65, r * 2.2, r * 0.36, r * 0.18); c.fill(); c.stroke(); c.beginPath(); c.arc(r * 1.15, -r * 1.3, r * 0.26, 0, TAU); c.fill(); c.stroke(); },
    lunettes: (c, r) => { c.fillStyle = N; for (const k of [-1, 1]) { c.beginPath(); c.roundRect(k * r * 0.45 - r * 0.4, -r * 0.4, r * 0.8, r * 0.55, r * 0.18); c.fill(); } c.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.14); c.fillStyle = "rgba(255,255,255,.55)"; for (const k of [-1, 1]) { c.beginPath(); c.arc(k * r * 0.45 - r * 0.12, -r * 0.2, r * 0.1, 0, TAU); c.fill(); } },
    feuille: (c, r) => { c.fillStyle = "#4E9B4A"; for (const k of [-1, 1]) { c.save(); c.translate(0, -r * 0.9); c.rotate(k * 0.75); c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.3, r * 0.6, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); } },
    tuba: (c, r) => { trait(c, r * 0.3); c.beginPath(); c.moveTo(r * 0.95, r * 0.4); c.lineTo(r * 1.15, -r * 1.35); c.stroke(); trait(c, r * 0.16, O); c.beginPath(); c.moveTo(r * 0.95, r * 0.4); c.lineTo(r * 1.15, -r * 1.35); c.stroke(); trait(c, 2); c.fillStyle = "rgba(143,199,232,.55)"; c.beginPath(); c.roundRect(-r * 0.85, -r * 0.5, r * 1.6, r * 0.75, r * 0.25); c.fill(); c.stroke(); },
    bandeau: (c, r) => { c.fillStyle = O; c.beginPath(); c.roundRect(-r * 1.02, -r * 0.72, r * 2.04, r * 0.34, r * 0.1); c.fill(); c.stroke(); c.beginPath(); c.moveTo(r, -r * 0.6); c.lineTo(r * 1.75, -r * 0.95); c.lineTo(r * 1.6, -r * 0.3); c.closePath(); c.fill(); c.stroke(); },
    casquette: (c, r) => { c.fillStyle = "#26C5D9"; c.beginPath(); c.arc(0, -r * 0.35, r * 0.95, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-r * 1.7, -r * 0.5, r * 1.3, r * 0.28, r * 0.12); c.fill(); c.stroke(); },
    flammes: (c, r) => { c.fillStyle = "#FFC247"; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.6); c.lineTo(-r * 0.65, -r * 1.5); c.lineTo(-r * 0.25, -r * 1.05); c.lineTo(0, -r * 1.9); c.lineTo(r * 0.3, -r * 1.05); c.lineTo(r * 0.7, -r * 1.5); c.lineTo(r * 0.8, -r * 0.6); c.closePath(); c.fill(); c.stroke(); },
    antennes: (c, r) => { for (const k of [-1, 1]) { trait(c, 2); c.beginPath(); c.moveTo(k * r * 0.4, -r * 0.9); c.lineTo(k * r * 0.75, -r * 1.6); c.stroke(); c.fillStyle = Y; c.beginPath(); c.arc(k * r * 0.75, -r * 1.65, r * 0.2, 0, TAU); c.fill(); c.stroke(); } },
    couronne: (c, r) => { c.fillStyle = "#F4C531"; c.beginPath(); c.moveTo(-r * 0.85, -r * 0.6); c.lineTo(-r * 0.95, -r * 1.5); c.lineTo(-r * 0.4, -r * 1.05); c.lineTo(0, -r * 1.7); c.lineTo(r * 0.4, -r * 1.05); c.lineTo(r * 0.95, -r * 1.5); c.lineTo(r * 0.85, -r * 0.6); c.closePath(); c.fill(); c.stroke(); c.fillStyle = R; c.beginPath(); c.arc(0, -r * 0.88, r * 0.15, 0, TAU); c.fill(); },
  };
  const coiffe = n => (c, x, y, r) => { c.save(); c.translate(x, y); trait(c, 2); COIFFES[EQUIPE[n - 1][2]](c, r); c.restore(); };
  // Nom court pour les tableaux d'affichage.
  const nom = n => (n === 9 ? "Légende" : EQUIPE[n - 1][0]), dire = (n, L) => [EQUIPE[n - 1][0] + ". " + L[n - 1].style, "Point faible : " + L[n - 1].faible];
  const fois = (C, q, L) => { const P = {}; for (const [k, m] of L) if (q[m] !== undefined) P[k] = C[k] * q[m]; return Object.assign(P, q.regl); };

  /* ================= Le volley ================= */
  // vite, lit, tremble : multiplient sa vitesse, son temps de lecture, son imprécision ; malice : son goût du contre-pied ; place : où il attend ; erre : il flâne ;
  // filet, fond : maladresse sur vos renvois qui retombent près du filet, ou au fond (jamais sur la mise en jeu).
  // vif : ses jambes sur vos smashs. but : court, long, alterne, loin (de vous) ; tendu : goût des balles rapides ; smash : retard de lecture sur vos smashs ; use : imprécision par renvoi de l'échange.
  const VOLLEY = [
    { style: "Il réagit tard, mais ne tremble pas.", faible: "le démarrage. Jouez vite, smashez.", vite: 1, lit: 1.7, tremble: 0.7, smash: 0.15 },
    { style: "Il flâne le long du filet.", faible: "il s'emmêle près du filet. Jouez court.", vite: 0.95, tremble: 0.4, erre: 26, place: 296, but: "long", filet: 60 },
    { style: "Un mur : presque aucune faute.", faible: "dos au mur, il panique. Jouez tout au fond.", vite: 1, tremble: 0.4, but: "long", tendu: 40, fond: 26 },
    { style: "Une balle courte, une balle longue, toujours dans cet ordre.", faible: "ses balles courtes. Attendez-les, et smashez.", vite: 1, tremble: 0.5, but: "alterne", smash: 0.1 },
    { style: "Il vise toujours loin de vous.", faible: "vos smashs, qu'il lit très tard.", vite: 1.05, tremble: 0.7, malice: 1, but: "loin", smash: 0.35 },
    { style: "Très vif, il ramasse même les smashs.", faible: "il campe au filet. Jouez tout au fond.", vite: 1.1, tremble: 0.4, place: 226, tendu: 40, fond: 40, vif: 4, smash: -0.19 },
    { style: "Chaque renvoi part plus fort que le précédent.", faible: "les échanges courts. Concluez vite.", vite: 1.12, tremble: 0.6, tendu: 60, smash: 0.15, regl: { gain: 1.065, vmax: 700 } },
    { style: "Tout flotte, et il attend tranquillement au fond.", faible: "vous aussi, vous flottez. Sautez, prenez le temps, smashez.", vite: 1, tremble: 0.35, place: 306, but: "loin", smash: 0.1, regl: { g: 690, frappe: 430, poids: 1050 } },
    { style: "Rapide, malin, il varie tout.", faible: "un smash après un long échange.", vite: 1.18, lit: 0.85, tremble: 0.45, malice: 1, but: "loin", tendu: 50, smash: 0.2, use: 0.12 },
  ];
  function volley(n) {
    const Q = VOLLEY[n - 1]; let tour = 0;
    return { nom: nom(n), teinte: EQUIPE[n - 1][1], coiffe: coiffe(n), regl: C => fois(Object.assign({}, C), Q, [["robot", "vite"], ["erreur", "tremble"]]), tendu: Q.tendu || 0,
      elan: s => (Q.vif && s.smashT > s.tape[1] ? Q.vif : 1), place: t => (Q.place || 268) + (Q.erre ? Q.erre * Math.sin(t * 1.1) : 0), lenteur: (s, r) => r * (Q.lit || 1) + (s.t - s.smashT < 0.05 ? Q.smash || 0 : 0), gene: (s, x) => (s.dernier !== 0 ? 1 : 1 + (Q.use || 0) * s.echange + (Q.filet && x < 256 ? Q.filet : 0) + (Q.fond && x > 282 ? Q.fond : 0)),
      but: (s, a, b, natif) => (Q.but === "court" ? 128 + (a - 95) * 0.25 : Q.but === "long" ? 58 + (a - 95) * 0.3 : Q.but === "alterne" ? (tour++ % 2 ? 48 : 138) : Q.but === "loin" ? (Math.abs(a - s.x) > Math.abs(b - s.x) ? (s.x > 95 ? Math.min(a, 62) : Math.max(a, 128)) : (s.x > 95 ? Math.min(b, 62) : Math.max(b, 128))) : natif) };
  }

  /* ================= Le badminton ================= */
  // coup : ce qu'il joue le plus (degage, amorti, alterne, contre : loin de vous) ; malice : goût du smash ; base : où il attend ; fond, pres, dessmash, longue : ce que perd
  // son coup quand il joue du fond du court, près du filet, sur votre smash, après une longue course ; use : ce qu'il perd par frappe de l'échange.
  const BADMINTON = [
    { style: "Il renvoie tout au fond, tranquillement.", faible: "l'amorti, qui le cueille loin du filet.", vite: 0.8, coup: "degage", malice: 0.1, base: 292, pres: 0.5 },
    { style: "Des amortis, encore des amortis.", faible: "le fond du court. Dégagez loin.", vite: 0.75, coup: "amorti", malice: 0.2, base: 228, fond: 0.6 },
    { style: "Il défend tout, sans jamais smasher.", faible: "ses jambes. Alternez court et long.", vite: 0.78, tremble: 0.5, malice: 0, longue: 0.15 },
    { style: "Un amorti, un dégagé, toujours dans cet ordre.", faible: "il est prévisible. Et vos smashs le surprennent.", vite: 1, tremble: 0.8, coup: "alterne", malice: 0.15, dessmash: 0.3 },
    { style: "Il joue toujours loin de vous.", faible: "les longues courses. Faites-le traverser le court.", vite: 0.9, tremble: 0.7, coup: "contre", longue: 0.6 },
    { style: "Il smashe dès qu'il peut.", faible: "les volants bas. L'amorti le désarme.", vite: 1, tremble: 0.6, malice: 1, base: 284, pres: 0.5, regl: { asmash: 0.8 } },
    { style: "Il commence chaque échange à pleine puissance.", faible: "il s'essouffle. Tenez l'échange, puis smashez.", vite: 1.15, tremble: 0.4, malice: 0.7, use: 0.09 },
    { style: "En apesanteur, le volant plane, et lui couvre le fond.", faible: "l'amorti, juste derrière le filet.", vite: 0.8, tremble: 0.5, base: 308, coup: "contre", malice: 0.4, pres: 0.5, regl: { g: 470 } },
    { style: "Rapide, précis, il sait tout faire.", faible: "votre smash, juste après une longue course.", vite: 1.2, lit: 0.85, tremble: 0.6, coup: "contre", malice: 0.7, longue: 0.15, dessmash: 0.2 },
  ];
  function badminton(n) {
    const Q = BADMINTON[n - 1]; let tour = 0;
    return { nom: nom(n), teinte: EQUIPE[n - 1][1], coiffe: coiffe(n), base: Q.base || 268, regl: C => Object.assign(fois(Object.assign({}, C), Q, [["robot", "vite"], ["erreur", "tremble"], ["reflexe", "lit"]]), Q.malice !== undefined && { malice: Q.malice }), lenteur: (b, r) => r,
      coup: (s, natif) => (Q.coup === "alterne" ? (tour++ % 2 ? "degage" : "amorti") : Q.coup === "contre" ? (s.x > 92 ? "degage" : "amorti") : Q.coup && s.nv % 4 ? Q.coup : natif),
      bruit: (s, b, r) => (Q.fond && r.xn > 286 ? Q.fond : 0) + (Q.pres && r.xn < 232 ? Q.pres : 0) + (Q.dessmash && b.type === "smash" ? Q.dessmash : 0) + (Q.longue && Math.abs(s.acible - s.ax) > 44 ? Q.longue : 0) + (Q.use || 0) * s.echange };
  }

  /* ================= Le penalty ================= */
  // tard, vite, pince : multiplient son temps de réaction, sa vitesse, la taille de sa pince ; amp : son va-et-vient ; elan : retard quand on tire à contresens de sa course ;
  // courbe : retard de plus par effet ; haut, bas : jusqu'où sa pince monte ou descend ; pari : il plonge avant de voir, à l'opposé de votre tir précédent ;
  // pouls : sa pince enfle et rétrécit ; barrage [amplitude, période] : trois flacons devant la cage.
  const PENALTY = [
    { style: "Une très grande pince, mais engourdie.", faible: "les tirs puissants. Osez le boulet.", tard: 1.5, vite: 0.9, pince: 1.3 },
    { style: "Il reste planté au milieu.", faible: "les coins. Oubliez le centre.", amp: 12, pince: 1.35, vite: 0.75 },
    { style: "Il lit la direction dès que vous tirez.", faible: "l'effet le trompe. Brossez.", tard: 0.75, vite: 1.05, courbe: 0.22 },
    { style: "Il glisse sans arrêt d'un poteau à l'autre.", faible: "son élan. Tirez à contresens de sa course.", amp: 74, vite: 1.2, tard: 0.75, elan: 0.24 },
    { style: "Il plonge vite, au ras du sable.", faible: "la lucarne, qu'il ne peut pas atteindre.", tard: 0.75, vite: 1.35, haut: 38 },
    { style: "Trois flacons font barrage, et il garde le haut.", faible: "le sol, à côté du barrage.", tard: 0.85, vite: 1.25, bas: 56, barrage: [0, 1, -34] },
    { style: "Il parie : vous changerez de côté.", faible: "tirez deux fois du même côté.", pari: 1, vite: 1.5, tard: 0.8 },
    { style: "Sa pince enfle et rétrécit.", faible: "le moment où elle est toute petite.", pouls: 2.6, vite: 0.8, tard: 0.95, pince: 1.1, amp: 34 },
    { style: "Il lit tout, et le barrage se promène.", faible: "un tir brossé dans la lucarne, à contresens.", tard: 0.75, vite: 1.2, haut: 50, courbe: 0.12, elan: 0.1, barrage: [62, 5, 0] },
  ];
  function penalty(n) {
    const Q = PENALTY[n - 1], U = 0.42, D = Q.barrage, mx = t => 180 + D[2] + D[0] * Math.sin(TAU * t / D[1]), taille = (t, r) => (Q.pouls ? r * (1 + 0.55 * Math.sin(TAU * t / Q.pouls)) : r); let avant = 0;
    return { nom: nom(n), teinte: EQUIPE[n - 1][1], coiffe: coiffe(n), regl: C => Object.assign(fois(Object.assign({}, C), Q, [["reac", "tard"], ["vit", "vite"], ["dvit", "vite"], ["rg", "pince"]]), Q.amp && { amp: Q.amp }), taille, mur: { u: U },
      lire: (s, v, K, P) => { if (v.issue === "court") return; const cote = Math.sign(v.ax - 180) || 1; if (Q.elan && Math.abs(s.kv || 0) > 0.35 && Math.sign(v.gvx - s.kx) !== Math.sign(s.kv)) v.reac += Q.elan; if (Q.courbe) v.reac += Q.courbe * Math.abs(v.e) * K.types[v.type].e; if (Q.haut) v.gz = Math.min(v.gz, Q.haut); if (Q.bas) v.gz = Math.max(v.gz, Q.bas);
        if (Q.pari) { if (avant) { v.reac = 0.05; v.gvx = 180 - avant * 78; v.lect = v.T * 0.72; } avant = cote; } },
      barre: (s, v, P) => { if (!D || v.issue === "court" || v.vuMur || v.t < U * v.T) return false; v.vuMur = 1; const x = P.X0 + (v.vue - P.X0) * U + (v.ax - v.vue) * U * U, z = v.z * U + 16 * v.p * Math.sin(Math.PI * U); return Math.abs(x - mx(s.t)) < 39 + 9 && z < 30; },
      fond: (c, s, P, touche) => { if (Q.pari && avant && s.phase === "vise") mot(c, "IL PARIE " + (avant > 0 ? "À GAUCHE" : "À DROITE"), 180, 208, Y, 10); if (!D) return; const y = P.Y0 - (P.Y0 - P.SOL) * U, X = mx(s.t); c.fillStyle = "rgba(38,7,109,.22)"; c.beginPath(); c.ellipse(X, y + 3, 46, 6, 0, 0, TAU); c.fill();
        for (let i = 0; i < 3; i++) { const x = X + (i - 1) * 27, t = touche ? Math.sin(s.attente * 30 + i) * 2 : 0; trait(c, 2.4); c.fillStyle = C; c.beginPath(); c.roundRect(x - 11 + t, y - 30, 22, 31, 5); c.fill(); c.stroke(); c.fillStyle = [O, V, B][i]; c.beginPath(); c.roundRect(x - 11 + t, y - 14, 22, 15, [0, 0, 5, 5]); c.fill(); c.stroke(); c.fillStyle = N; c.beginPath(); c.roundRect(x - 7 + t, y - 40, 14, 10, 3); c.fill(); c.beginPath(); c.arc(x - 4 + t, y - 21, 1.8, 0, TAU); c.arc(x + 4 + t, y - 21, 1.8, 0, TAU); c.fill(); } } };
  }

  /* ================= Le tir en suspension : neuf défenses ================= */
  // nb : défenseurs ; serre : écart entre eux ; ouvre : un côté s'ouvre plus ou moins ; avance : jusqu'où chacun sort ; glisse : pas chassés ; bras, saut, retard : hauteur
  // des mains (m), du saut (m), retard sur vous (s) ; sort, garde : probabilité que le gardien sorte, ou lève les bras ; suivi, vif : son suivi de votre bras, son plongeon.
  const DEFENSES = [
    { nom: "la ligne basse", style: "Trois défenseurs serrés, bras bas.", faible: "le haut. Tirez par-dessus, au sommet du saut.", nb: 3, serre: 0.62, bras: 1.72, saut: 0.05, teinte: "#A9D6EE" },
    { nom: "la 5-1", style: "Un défenseur sort au-devant de vous.", faible: "les côtés, laissés aux deux autres.", nb: 3, serre: 1.05, avance: [0, 1.5, 0], bras: 1.92, teinte: "#F2A65A" },
    { nom: "les grands bras", style: "Deux géants qui montent très haut.", faible: "le sol. Le tir à rebond passe à côté d'eux.", nb: 2, serre: 0.8, bras: 2.2, saut: 0.3, garde: 0, teinte: "#8CBF7A" },
    { nom: "la vague", style: "Le mur glisse d'un côté à l'autre.", faible: "attendez qu'il passe, puis tirez.", nb: 2, serre: 0.62, glisse: 0.5, bras: 1.95, teinte: "#D9A6E0" },
    { nom: "le mirage", style: "Le gardien sort presque toujours de sa ligne.", faible: "dans son dos. Lobez-le.", nb: 2, sort: 0.8, ouvre: 1.6, bras: 1.98, vif: 1.25, teinte: "#E3B866" },
    { nom: "la 3-2-1", style: "Trois défenseurs en escalier.", faible: "le côté que l'escalier découvre.", nb: 3, serre: 0.72, avance: [0, 0.8, 1.6], ouvre: 1.8, bras: 1.98, teinte: "#F07FC0" },
    { nom: "l'éruption", style: "Un mur qui saute haut, mais tard.", faible: "tirez tôt, avant qu'il décolle.", nb: 3, serre: 0.66, bras: 1.86, saut: 0.55, retard: 0.44, teinte: "#E8623C" },
    { nom: "la garde haute", style: "Le gardien attend bras levés.", faible: "en bas. Tirez au ras du sol ou à rebond.", nb: 3, garde: 0.95, sort: 0.05, bras: 2, vif: 1.35, regl: { basH: 1.3, zBasH: 1.2, trLob: 0.05, hautG: 3.3 }, teinte: "#9DA8F0" },
    { nom: "la forteresse", style: "Quatre défenseurs, et un gardien qui alterne.", faible: "le gardien. Sorti, lobez ; bras levés, tirez bas.", nb: 4, serre: 0.7, avance: [0, 0.5, 0.5, 0], ouvre: 1.5, alterne: 1, bras: 2, teinte: "#D9B93A" },
  ];
  function defense(n) {
    const Q = DEFENSES[n - 1]; let att = 0;
    return { teinte: Q.teinte, glisse: Q.glisse || 0, mur: () => Q.nb, avance: i => (Q.avance ? Q.avance[i] || 0 : 0), sort: (s, natif) => (Q.alterne ? att++ % 2 === 0 : natif),
      regl: C => Object.assign({}, Q.serre && { ecart: Q.serre }, Q.ouvre && { decal: Q.ouvre }, Q.bras && { base0: Q.bras }, Q.saut !== undefined && { saut0: Q.saut }, Q.retard && { react0: Q.retard }, Q.sort !== undefined && { sortie0: Q.sort, sortieN: 0 }, Q.garde !== undefined && { garde0: Q.garde, gardeN: 0 }, Q.alterne && { garde0: 1, gardeN: 0 }, Q.vif && { vd0: C.vd0 * Q.vif }, Q.regl),
      dessus: (c, s) => { if (s.type !== "sept" && (s.phase === "passe" || s.phase === "elan") && s.n <= 6) mot(c, Q.nom[0].toUpperCase() + Q.nom.slice(1), 180, 474, C, 10); } };
  }

  const M = { volley: ["REGL_VOLLEY", volley, VOLLEY, "Un adversaire neuf à chaque niveau, avec son style et son point faible"], badminton: ["REGL_BADMINTON", badminton, BADMINTON, "Un adversaire neuf à chaque niveau, avec son style et son point faible"], penalty: ["REGL_PENALTY", penalty, PENALTY, "Un gardien neuf à chaque niveau, avec son style et son point faible"], handball: ["REGL_HANDBALL", defense, DEFENSES, "Une défense neuve à chaque niveau, avec sa faille"] };
  for (const j in M) { const [cle, faire, L, dur] = M[j]; T.COPIES[j] = [cle, faire, n => (j === "handball" ? [L[n - 1].nom[0].toUpperCase() + L[n - 1].nom.slice(1) + ". " + L[n - 1].style, "Point faible : " + L[n - 1].faible] : dire(n, L))]; T.DUR[j] = dur; T.SOUS[j] = j === "handball" ? n => "face à " + L[n - 1].nom : n => "contre " + EQUIPE[n - 1][0].replace(/^Le /, "le "); }
  window.PharmacoSouvenirAdversaires = { VOLLEY, BADMINTON, PENALTY, DEFENSES };
  window.PharmacoSouvenirEquipe = { EQUIPE, coiffe, nom }; // les mêmes automates nagent et soulèvent (souvenir-epreuves.js)
})();
