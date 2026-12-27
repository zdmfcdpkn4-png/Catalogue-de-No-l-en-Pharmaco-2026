/* Le surf du tube à essai : la borne de surf de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Une vague est une suite de figures annoncées par un signe et un prix ; chaque figure est une courte suite de gestes à un doigt (glisser, lever, toucher, tenir),
   à faire quand l'anneau se referme : juste, bien ou « Pile », payé selon la précision. Trois figures réussies de suite montent le multiplicateur ; deux ratées, la mousse rattrape.
   Chaque niveau change de plage, de houle et de règle. Le cœur (vague, vitesse, figures, adversaires) est séparé du dessin et exposé sous _coeur
   pour l'étalon (outils/arcade/surf-etalon.js). La vague est une vraie surface en trois dimensions, calculée ici, puis peinte par la carte
   graphique (WebGL) ; sans carte graphique, la même surface est peinte en facettes. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto, gestes } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, PI = Math.PI;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }, marche = (a, b, x) => doux((x - a) / (b - a));
  const milliers = v => String(v).replace(/\B(?=(\d{3})+$)/g, "\u00a0"), pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // Une vague est une suite de figures annoncées par un signe et un prix. Chaque figure est une courte suite de gestes, un seul temps à saisir à la fois :
  // B, H, G, D : glisser vers le bas, le haut, la gauche, la droite ; L : lever ; T : toucher ; M : poser et tenir.
  // Entre deux figures, la planche glisse d'elle-même. g : les gestes, jamais les mêmes pour deux figures ; c : difficulté, de 1 à 5 ; p : prix de base ; d : durée du mouvement ; v : place du signe dans la pente ; air : la planche quitte l'eau.
  const FIG = {
    depart: { c: 1, nom: "Départ", g: "H", p: 20, d: 0.45, v: 0.8 },
    creux: { c: 1, nom: "Virage", g: "B", p: 30, d: 0.5, v: 0.2 },
    pipette: { c: 2, nom: "Pipette", g: "HL", p: 40, d: 0.72, v: 0.96 },
    capsule: { c: 3, nom: "Capsule", g: "BHL", p: 60, d: 0.78, v: 0.96 },
    retour: { c: 2, nom: "Retour de lot", g: "GD", p: 60, d: 0.5, v: 0.55 },
    effervescent: { c: 3, nom: "Effervescent", g: "HLT", p: 90, d: 0.95, v: 1.12, air: 1, h: 0.3 },
    centrifugeuse: { c: 5, nom: "Centrifugeuse", g: "BHLT", p: 150, d: 1.12, v: 1.16, air: 1, h: 0.75 },
    tube: { c: 2, nom: "Tube", g: "ML", p: 100, d: 0.4, v: 0.7, tient: 1.7 },
    profond: { c: 5, nom: "Tube profond", g: "MHBL", p: 180, d: 0.4, v: 0.7, tient: 0.62 },
    suspension: { c: 3, nom: "Suspension", g: "HB", p: 70, d: 0.5, v: 0.96, urgent: 1 },
    bord: { c: 4, nom: "Pas au bord", g: "DGD", p: 90, d: 0.45, v: 0.5 },
    lumiere: { c: 3, nom: "Lumière", g: "BHB", p: 80, d: 0.4, v: 0.5 },
    dessus: { c: 3, nom: "Par-dessus", g: "HD", p: 60, d: 0.4, v: 0.3, urgent: 1 },
    dessous: { c: 3, nom: "Par-dessous", g: "BD", p: 60, d: 0.4, v: 0.75, urgent: 1 },
  };
  const RIVAUX = [{ nom: "Gélule", a: R, b: C }, { nom: "Sirop", a: "#C4622A", b: Y }, { nom: "Comprimé", a: "#8E86C4", b: C }, { nom: "Ampoule", a: "#3E8FD0", b: "#FFFFFF" }, { nom: "Collyre", a: G, b: C }];
  const REG = {
    premier: 1.35, avance: 0.95, seuil: 28, main: 0.03,          // le premier temps ; durée de l'anneau ; longueur d'une glissade (360 de large) ; ce qu'elle prend au doigt
    cran: 3, mulMax: 3, cal: [24, 2, -0.03, 0.1], fin: 0.2, parts: [0.6, 1, 1.08], tenue: 0.36,   // figures réussies d'affilée, « Bien » ou « Pile », par cran de multiplicateur ; part d'un geste : juste, bien, pile ; fin : ce que la précision ajoute à un « Pile » ; prime des vagues tenues ; cal : gestes retenus pour le recentrage, amortissement, bornes (s)
    reprise: 1.75, creux: 0.5, tube: 1.35, vo: 1.25, remonte: 1.05, sortie: 0.6, bilan: 0.55, rival: 1.3,
  };
  // Les niveaux. haut : hauteur de la vague (m) ; vp : vitesse ; pas : temps entre deux gestes ; air : répit entre deux figures ; pile, bien : demi-fenêtres du geste ; vue : avance des signes ; prix : échelle des prix.
  // V : les vagues ; « a/b » : au choix ; « * » : en or, prix doublé ; « ? » : tirée au sort dans tir.
  const NIVEAUX = [
    { titre: "Les petites mousses du matin", court: "les petites mousses", lieu: "matin", haut: 1.5, vp: 0.94, pas: 0.62, air: 0.7, pile: 0.086, bien: 0.34, vue: 2.4, prix: 1.217,
      V: ["creux pipette creux pipette creux", "creux pipette creux capsule pipette", "creux capsule pipette creux pipette capsule*"] },
    { titre: "La grande plage, plein soleil", court: "la grande plage", lieu: "plage", haut: 1.9, vp: 0.98, pas: 0.6, air: 0.62, pile: 0.08, bien: 0.33, vue: 2.3, prix: 0.615, jeu: "choix", nouveau: "Deux signes côte à côte : le sûr ou le risqué",
      V: ["creux pipette creux/effervescent creux capsule pipette", "creux/effervescent pipette creux/effervescent capsule creux pipette", "creux pipette creux/effervescent capsule creux effervescent*"] },
    { titre: "Le récif : le tube à essai", court: "le récif", lieu: "recif", haut: 2.3, vp: 1, pas: 0.57, air: 0.56, pile: 0.074, bien: 0.26, vue: 2.2, prix: 0.441, jeu: "tube", nouveau: "Le tube : posez le doigt, tenez, sortez au bon moment",
      V: ["creux pipette tube creux pipette capsule tube", "creux capsule tube creux/effervescent pipette tube", "creux tube capsule creux/effervescent pipette capsule tube*"] },
    { titre: "Houle d'orage", court: "l'orage", lieu: "orage", haut: 2.6, vp: 1.02, pas: 0.54, air: 0.52, pile: 0.069, bien: 0.29, vue: 2.1, prix: 0.4131, jeu: "ferme", nouveau: "La vague se ferme : signe rouge, réagissez vite",
      V: ["creux pipette suspension creux capsule suspension pipette", "creux suspension pipette/capsule retour suspension creux pipette", "creux capsule suspension retour tube creux/effervescent suspension centrifugeuse*"] },
    { titre: "Longboard : au bout du blister", court: "le longboard", lieu: "lagon", haut: 1.6, vp: 0.94, pas: 0.52, air: 0.5, pile: 0.064, bien: 0.24, vue: 2.1, prix: 0.3779, jeu: "nez", nouveau: "La danse au bord de la planche, de gauche à droite",
      V: ["creux bord pipette creux bord retour", "creux bord retour pipette/capsule bord creux", "creux bord tube creux suspension bord", "creux bord pipette/capsule bord retour bord*"] },
    { titre: "Le couchant : l'ordonnance", court: "le couchant", lieu: "couchant", haut: 2.4, vp: 1.02, pas: 0.5, air: 0.47, pile: 0.06, bien: 0.245, vue: 2, prix: 0.3189, jeu: "ordo", nouveau: "Quatre figures prescrites : la première fois compte double",
      V: ["creux pipette retour creux/effervescent capsule pipette", "creux capsule retour pipette/centrifugeuse suspension effervescent", "creux/effervescent bord capsule tube creux retour", "creux/effervescent retour capsule pipette/centrifugeuse suspension creux centrifugeuse"] },
    { titre: "La vague artificielle", court: "le bassin à vagues", lieu: "bassin", haut: 2.1, vp: 1.03, pas: 0.52, air: 0.46, pile: 0.057, bien: 0.195, vue: 2, prix: 0.2583, jeu: "prog", nouveau: "La même vague quatre fois, toujours plus vite",
      V: ["creux capsule tube retour bord suspension effervescent*", "creux capsule tube* retour bord suspension effervescent", "creux capsule* tube retour bord suspension effervescent", "creux capsule tube retour bord suspension effervescent*"] },
    { titre: "La nuit phosphorescente", court: "la nuit", lieu: "nuit", haut: 2.4, vp: 1.04, pas: 0.48, air: 0.44, pile: 0.055, bien: 0.19, vue: 1.05, prix: 0.2648, jeu: "plancton", nouveau: "Dans le noir, les signes sortent tard : éclairez l'eau",
      V: ["creux lumiere ? retour lumiere ? pipette", "lumiere ? capsule tube lumiere pipette/centrifugeuse ?", "creux lumiere ? suspension retour lumiere ?", "creux lumiere ? tube lumiere bord ? centrifugeuse*"], tir: ["pipette", "capsule", "retour", "effervescent"] },
    { titre: "La grosse vague", court: "la grosse vague", lieu: "geante", haut: 9, vp: 1.04, pas: 0.46, air: 0.42, pile: 0.052, bien: 0.195, vue: 1.9, prix: 0.2754, jeu: "clapot", nouveau: "Neuf mètres d'eau : esquivez les bosses au dernier moment",
      V: ["creux dessus pipette dessous capsule dessus retour", "creux dessous retour dessus ? dessous pipette/centrifugeuse", "creux dessus tube suspension dessous capsule dessus retour", "dessus creux dessous capsule dessus ? dessous centrifugeuse*"], tir: ["pipette", "capsule", "retour", "tube"] },
    { titre: "Le duel du soir", court: "le duel", lieu: "plage", soir: 1, haut: 2.3, vp: 1.05, pas: 0.45, air: 0.4, pile: 0.05, bien: 0.185, vue: 1.9, prix: 0.2507, jeu: "duel", k: 1, nouveau: "Gélule surfe avec vous : son score est à battre",
      V: ["creux ? pipette/centrifugeuse retour ? tube capsule", "creux ? suspension pipette/centrifugeuse bord ? creux/effervescent capsule", "creux dessus ? tube retour dessous pipette/centrifugeuse", "creux/effervescent ? retour pipette/centrifugeuse tube suspension ? centrifugeuse*"], tir: ["pipette", "capsule", "retour", "effervescent"] },
    { titre: "Le tube de cristal", court: "le tube de cristal", lieu: "cristal", haut: 2.9, vp: 1.06, pas: 0.44, air: 0.4, pile: 0.048, bien: 0.175, vue: 1.9, prix: 0.2076, jeu: "cristal", nouveau: "Le tube profond : tenez, montez, descendez, levez",
      V: ["creux profond pipette tube capsule retour profond", "creux tube retour profond pipette/centrifugeuse suspension tube", "creux/effervescent bord profond capsule dessus tube pipette/centrifugeuse retour", "profond capsule tube creux/effervescent suspension retour capsule profond*"] },
    { titre: "La grande finale", court: "la finale", lieu: "recif", lieux: ["recif", "orage", "couchant", "nuit"], haut: 2.7, vp: 1.08, pas: 0.42, air: 0.37, pile: 0.046, bien: 0.17, vue: 1.8, prix: 0.2362, jeu: "finale", k: 1, nouveau: "Quatre lieux, cinq adversaires, une seule place",
      V: ["creux tube ? profond bord pipette/centrifugeuse retour", "creux suspension ? retour suspension dessus creux/effervescent capsule", "retour ? creux/effervescent capsule tube pipette/centrifugeuse bord dessous", "lumiere ? profond pipette/centrifugeuse suspension lumiere retour centrifugeuse*"], tir: ["pipette", "capsule", "retour", "effervescent"] },
  ];
  // Un passage au centième vaut 2 515 x coefficient à chaque niveau : prix réglé par simulation (surf-etalon.js regler). PRIX : la correction des reprises, dont les fenêtres se resserrent.
  const PRIX = [0.9984, 1.044, 1.0081, 1.0124, 1.0951, 1.0328, 1.0428, 1.0322, 1.0162, 1.7587, 2.5989, 2.8178, 9.6549, 4.262, 1.6924, 5.4571, 6.6636, 6.6506, 4.8439, 2.8221, 7.2433, 4.2619, 1.6912, 5.535];
  const SUITE = [3, 7, 5, 10, 8, 6, 2, 11];   // au-delà des niveaux dessinés, la tournée reprend, plus vite à chaque fois
  const ORDO = ["pipette", "capsule", "retour", "effervescent"];
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0); const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = NIVEAUX[i], t = Object.assign({}, c), sup = Math.max(0, n - M + 1); t.n = n; t.i = i; t.nb = t.V.length; t.mul = i < 1 ? 2 : 3; t.but = 1000 * (1 + n / 2); t.tenue = Math.round(t.but * REG.tenue / t.nb / 10) * 10;
    if (sup) { const k = Math.pow(0.86, sup); t.titre = "Reprise " + sup + " : " + c.court; t.vp = Math.min(1.24, Math.max(c.vp, 1.06) + 0.012 * sup); t.pas = Math.max(0.32, Math.min(c.pas, 0.42) * Math.pow(0.96, sup)); t.air = Math.max(0.26, Math.min(c.air, 0.37) * Math.pow(0.92, sup)); t.pile = Math.max(0.018, 0.046 * k); t.bien = Math.max(0.03, 0.165 * k); t.prix = c.prix * (PRIX[sup - 1] || 1); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "La tournée reprend, houle plus rapide : " + c.court; }
    t.moyen = t.pile + (t.bien - t.pile) * 0.45; t.objectif = t.jeu === "duel" ? "Battre Gélule : " + milliers(t.but) + " points" : t.k ? "Gagner la finale : " + milliers(t.but) + " points" : "Réunir " + milliers(t.but) + " points en " + t.nb + " vagues"; return t;
  }
  const melange = g => () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const dire = (s, k, o) => s.evt.push(Object.assign({ k }, o)), dix = v => Math.max(10, Math.round(v / 10) * 10);
  function creer(n, elan, retards) {   // retards : les derniers écarts du joueur, repris d'un niveau à l'autre
    const T = tour(n), al = melange(7919 * (T.n + 1)), s = {   // à armes égales : un niveau propose toujours les mêmes vagues, dans le même ordre, à tout le monde
      n, T, al, t: 0, acc: 0, tp: 0, phase: "serie", i: 0, tenu: false, main: { x: 0, y: 0, der: "", t: -9 }, vagues: [], iv: 0, ride: null, serie: elan ? 1 : 0, mul: 1, turbo: 0, pts: 0, brut: 0, rates: 0, notes: [], file: [], ix: 0, lieu: T.lieu, regle: T.jeu,
      ordo: T.jeu === "ordo" ? ORDO.map(k => ({ k, fait: 0 })) : null, evt: [], fautes: [], retards: retards || [], cal: 0, gagne: {}, perdu: {}, fini: false, reussi: false, place: 0, cible: T.but, vu: 0, stats: { vagues: 0, figures: 0, sauts: 0, tube: 0, long: 0, meilleure: 0 },
    };
    if (T.k) s.riv = (T.jeu === "duel" ? RIVAUX.slice(0, 1) : RIVAUX).map((r, i) => { const but = (T.but - 10) * (1 - 0.09 * i), p = []; for (let j = 0; j < T.nb; j++) p.push(0.8 + al() * 0.4); const som = p.reduce((a, b) => a + b, 0); let reste = but; return Object.assign({ pts: p.map((x, j) => { const v = j === T.nb - 1 ? reste : Math.round(x / som * but / 10) * 10; reste -= v; return Math.round(v / 10) * 10; }) }, r); });
    caler(s); lancer(s); return s;
  }
  // Un écran, un doigt ou un clavier ont un retard constant : le juge se recentre peu à peu sur l'écart moyen des derniers gestes du joueur, dans des bornes étroites.
  // Il n'enlève que le retard, le même pour tous les gestes ; la dispersion, elle, reste entière : un joueur irrégulier n'y gagne rien.
  function caler(s) { const L = s.retards; if (L.length > REG.cal[0]) L.shift(); s.cal = borne(L.reduce((a, b) => a + b, 0) / (L.length + REG.cal[1]), REG.cal[2], REG.cal[3]); }
  const cumul = (s, r, j) => r.pts.slice(0, j).reduce((a, b) => a + b, 0), total = s => s.pts, score = s => Math.min(3 * s.T.but, s.pts), place = (s, j) => s.riv ? 1 + s.riv.filter(r => cumul(s, r, j) >= s.pts).length : 0, arrivee = () => REG.premier;

  /* --- La suite de figures --- */
  const prixDe = (s, k, or) => Math.max(10, Math.round(FIG[k].p * s.T.but / 1000 * s.T.prix * (or ? 2 : 1) / 5) * 5);
  // Les temps d'une figure à partir du premier : le toucher tombe à la réception, le lever du tube au bout de la tenue.
  function temps(s, k, t0) { const F = FIG[k], pas = s.T.pas * s.vif * (F.urgent ? 0.86 : 1), L = []; let t = t0; F.g.split("").forEach((g, i) => { if (i) t += g === "T" ? F.d : F.tient ? F.g === "ML" ? Math.max(0.95, F.tient * s.vif) : Math.max(0.5, F.tient * s.vif) : pas; L.push({ g, t, q: -1 }); }); return L; }
  const fin = A => A.pas[A.pas.length - 1].t + (FIG[A.f].air ? 0.12 : FIG[A.f].d);
  function lancer(s) {
    const T = s.T, al = s.al, derniere = s.i === T.nb - 1; if (T.lieux) { s.lieu = T.lieux[s.i % T.lieux.length]; s.regle = { recif: "tube", orage: "ferme", couchant: "vrai", nuit: "plancton" }[s.lieu]; }
    s.monstre = derniere && T.nb > 1 && T.jeu !== "prog"; s.vagues = [{ pot: s.monstre ? 3 : 2, dit: 2 }]; s.iv = 0; s.phase = "serie"; s.tp = 0; s.ride = null; s.rates = 0; s.vif = T.jeu === "prog" ? Math.pow(0.93, s.i) : 1; s.avant = s.pts; s.pile = 0; s.faites = 0;
    let t = s.t + REG.premier, der = "creux"; s.file = []; s.ix = 0;
    for (const mot of ["depart"].concat(T.V[s.i].split(" "))) {
      const or = mot.endsWith("*"), [a, b] = mot.replace("*", "").split("/"); let k = a; if (a === "?") { const L = T.tir.filter(x => x !== der); k = L[Math.floor(al() * L.length)]; } der = k;
      const A = { f: k, or, p: 0, etat: 0, pas: temps(s, k, t), prix: prixDe(s, k, or) }; if (b) A.alt = { f: b, pas: temps(s, b, t), prix: prixDe(s, b, or) }; s.file.push(A); t = fin(A) + T.air * s.vif;
    }
    prescrire(s); dire(s, s.monstre ? "monstre" : "serie");
  }
  // L'ordonnance : une figure prescrite pas encore faite vaut double ; seule la prochaine de chaque sorte est dorée.
  function prescrire(s) { if (!s.ordo) return; const vues = {}; for (const A of s.file.slice(s.ix)) for (const B of A.alt ? [A, A.alt] : [A]) { const o = s.ordo.find(x => x.k === B.f), or = !!o && !o.fait && !vues[B.f]; if (o) vues[B.f] = 1; B.or = or; B.prix = prixDe(s, B.f, or); } }
  const actif = s => s.phase === "serie" || s.phase === "glisse" ? s.file[s.ix] : null;
  // L'instant où un geste commence à compter : à mi-chemin du geste d'avant, jamais plus de six dixièmes avant.
  function ouvre(s, A) { const p = A.pas[A.p], av = A.p ? A.pas[A.p - 1].t : s.ix ? s.finAv : -9; return Math.max(p.t - 0.6, av + (p.t - av) * 0.5); }
  function partir(s) {
    const T = s.T, pot = s.vagues[0].pot; s.ride = { t: 0, duree: Math.max(4, fin(s.file[s.file.length - 1]) - s.t), pot, q: 0.35, v: 0.88, vv: 0, S: 1, vp: T.vp, cr: 0.2, haut: 0, mou: 0, fig: null, tube: null, pts: 0, chutes: 0, faits: {}, monstre: s.monstre, baisse: 0, nez: null, bal: 0, balV: 0, balC: 0, lum: 0, secoue: 0, ferme: [], but: 0.5, vise: 0.8, butq: 0.6, fin: "", remonte: 0, tv: 0 };
    s.phase = "glisse"; s.tp = 0; s.stats.vagues++;
  }

  /* --- Le juge --- */
  function juger(s, g) {
    const A = actif(s); if (!A) return; let p = A.pas[A.p]; if (s.t < ouvre(s, A) + s.cal) return; const glisse = "BHGD".includes(g), e = s.t - p.t - s.cal - (glisse ? REG.main : 0);
    if ("BHGD".includes(p.g)) {
      if (!glisse) return; if (A.alt && !A.p && g === A.alt.pas[0].g) prendre(s, A); else if (g !== p.g) { manquer(s, "sens"); return; } p = A.pas[A.p];
    } else if (p.g === "L") { if (glisse || g === "L" && e < -s.T.bien && !A.tient || g === "T" && A.tient) return; }   // un doigt levé trop vite après une glissade n'est pas une faute : on touche alors au bon moment
    else if (g !== "T") return;
    if (e < -s.T.bien) { manquer(s, "tot"); return; } valider(s, A, p, e); s.retards.push(e + s.cal); caler(s);
  }
  // Le choix se fait par le premier geste : la figure retenue prend la place, la suite se recale.
  function prendre(s, A) { const f0 = fin(A), B = A.alt; Object.assign(A, { f: B.f, pas: B.pas, prix: B.prix, or: B.or, ose: 1 }); decaler(s, s.ix + 1, fin(A) - f0); }
  function decaler(s, i, d) { for (const A of s.file.slice(i)) for (const p of A.pas.concat(A.alt ? A.alt.pas : [])) p.t += d; }
  // Chaque geste vaut sa part du prix : juste, bien ou pile ; un « Pile » vaut d'autant plus qu'il est près de l'instant exact.
  function valider(s, A, p, e) {
    if (A.alt && !A.p) A.alt = null; const a = Math.abs(e), q = a <= s.T.pile ? 2 : a <= s.T.moyen ? 1 : 0; p.q = q; p.e = e; p.part = REG.parts[q] + (q > 1 ? REG.fin * (1 - a / s.T.pile) : 0); s.fautes.push([p.g, e]); const D = s.ride, F = FIG[A.f], suite = A.pas[A.p + 1]; A.p++;
    if (A.f === "depart") { partir(s); dire(s, "debout", { q }); }
    else {
      if (p.g === "B") { D.but = A.f === "suspension" ? 0.5 : 0.13; D.dS = 0.2; if (A.f === "suspension") dire(s, "dessus"); } else if (p.g === "H") { D.but = A.f === "suspension" || F.tient ? D.but : 0.93; if (A.f === "suspension") animer(s, A, (suite.t - s.t) + 0.5, 2); }
      if (F.tient && p.g !== "L") { D.butq = p.g === "H" ? -1.35 : p.g === "B" ? -0.6 : -0.95; D.but = 0.42; }
      if (p.g === "M") { A.tient = 1; D.tube = { t: 0, f: 0, prof: 0, pts: 0 }; dire(s, "tube"); }
      if (A.f === "retour" && p.g === "G") animer(s, A, (suite.t - s.t) + 0.62, 2);
      if (A.f === "bord") { if (!D.nez) D.nez = { t: 0, pts: 0 }; D.balC = p.g === "D" ? 0.55 : -0.55; }
      if (p.g === "L" && !F.tient) animer(s, A, F.air ? suite.t - s.t : F.d, q); if (p.g === "L" && F.tient) sortirTube(s, true);
    }
    if (A.p < A.pas.length) { dire(s, "pas", { g: p.g, q, n: A.p }); return; } reussir(s, A);
  }
  const animer = (s, A, d, q) => { const D = s.ride, F = FIG[A.f]; D.nez = null; D.fig = { k: A.f, t: 0, d, h: F.h || 0, q: 0.7 + 0.15 * q, v0: D.v, q0: D.q, S: D.S, el: 1 }; dire(s, "figure", { fig: A.f, q }); };
  function sortirTube(s, propre) { const D = s.ride, u = D.tube; if (!u) return; D.tube = null; D.butq = 0.6; D.but = 0.5; if (propre) { s.stats.tube += u.t; s.stats.long = Math.max(s.stats.long, u.t); D.dS = 0.3; dire(s, "sorti", { t: u.t }); } else dire(s, "tubeferme"); }
  // La note d'une figure : la moyenne de ses gestes, fois le prix, fois la série. Bien ou Pile : la série monte ; un geste manqué : elle perd un cran, et la mousse se rapproche.
  const note = A => A.pas.reduce((x, p) => x + (p.part || 0), 0) / A.pas.length;
  // brut : la somme de ce qui est gagné. serrer : ce qu'elle vaut au score ; un raté coûte un cran et jamais tout, et la troisième étoile s'atteint sans « Pile » ; au-delà, la montée se resserre jusqu'au sans-faute.
  const COURBE = [[0, 0], [700, 1000], [1200, 1650], [2050, 2100], [2250, 2250], [2512, 2512], [3325, 3000]], serrer = x => { for (let i = 1; i < COURBE.length; i++) if (x <= COURBE[i][0]) { const [a, y] = COURBE[i - 1], [b, z] = COURBE[i]; return y + (z - y) * (x - a) / (b - a); } return 3000; };
  function encaisser(s, v) { if (!v) return 0; const c = s.T.but / 1000; s.brut += v; const g = Math.max(10, Math.floor(serrer(s.brut / c) * c / 10 + 1e-6) * 10 - s.pts); s.pts += g; return g; }
  function payer(s, A, x) { const gain = x > 0 ? encaisser(s, dix(A.prix * x * s.mul)) : 0; s.gagne[A.f] = (s.gagne[A.f] || 0) + gain; if (gain && s.pts - gain < s.cible && s.pts >= s.cible) dire(s, "objectif"); return gain; }
  function reussir(s, A) {
    if (A.manque) { rater(s, A.manque); return; }
    const x = note(A), net = A.pas.reduce((a, p) => a + Math.min(1, p.part), 0) / A.pas.length, v = A.pas.every(p => p.q === 2) ? 2 : net >= 0.62 ? 1 : 0, D = s.ride, mul = s.mul, gain = payer(s, A, x), pire = A.pas.reduce((a, p) => a.part < p.part ? a : p); A.etat = 1; s.rates = 0; s.stats.figures++; s.faites++; if (v > 1) s.pile++; if (FIG[A.f].air) s.stats.sauts++; D.but = D.fig || A.f === "creux" ? D.but : 0.5; if (!D.tube) D.butq = 0.6; D.mou = 0; if (A.f === "lumiere") D.lum = 1; else if (s.lieu === "nuit") D.lum = Math.min(1, D.lum + 0.3);
    if (s.ordo && A.or) { const o = s.ordo.find(y => y.k === A.f); if (o) o.fait = 1; } if (v) grimper(s); dire(s, "reussi", { fig: A.f, v, x, e: pire.e, prix: A.prix, mul, gain, or: A.or, ose: A.ose, h: FIG[A.f].h || 0 }); suivante(s, A);
  }
  function grimper(s) { const av = s.mul; s.serie = Math.min(REG.cran * s.T.mul, s.serie + 1); s.mul = Math.min(s.T.mul, 1 + Math.floor(s.serie / REG.cran)); s.turbo = s.mul >= s.T.mul ? 1 : 0; if (s.mul > av) dire(s, s.turbo ? "pleinpot" : "mult", { mul: s.mul }); }
  // Un geste manqué coûte sa part ; la figure continue si la planche le permet : une glissade se rattrape, pas un décollage ni une entrée de tube.
  function manquer(s, quoi) {
    const A = actif(s), p = A.pas[A.p]; if (A.alt) A.alt = null; p.q = 3; p.part = 0; A.manque = A.manque || quoi; s.perdu[quoi] = (s.perdu[quoi] || 0) + 1; if (A.f === "depart" || !"BHGD".includes(p.g) || A.p > A.pas.length - 2) { rater(s, A.manque); return; }
    const D = s.ride; D.secoue = 0.4; A.p++; dire(s, "manque", { quoi, n: A.p });
  }
  function rater(s, quoi) {
    const A = actif(s); A.etat = 2; const depart = A.f === "depart"; if (depart) partir(s); const D = s.ride, gain = payer(s, A, note(A)); if (D.tube) sortirTube(s, false); s.mul = Math.max(1, s.mul - 1); s.serie = (s.mul - 1) * REG.cran; s.turbo = 0; if (!depart) s.rates++; D.secoue = 0.6; D.nez = null; D.but = 0.42; D.butq = 0.22; D.mou = 0.2; D.dS = -0.15; dire(s, "rate", { quoi, fig: A.f, depart, gain, prix: A.prix, i: A.p }); suivante(s, A);
    if (s.rates > 1) tomber(s, A.f); else if (s.rates) dire(s, "mousse");
  }
  function suivante(s, A) { s.finAv = Math.min(fin(A), Math.max(s.t, A.pas[Math.min(A.p, A.pas.length - 1)].t)); s.finVague = s.t + (A.etat === 1 ? FIG[A.f].air ? 0.5 : FIG[A.f].d + 0.25 : 0.7); s.ix++; prescrire(s); }
  // Une vague menée au bout sans se faire rattraper rapporte une prime fixe. Deux ratés de suite : la mousse le rattrape. Il remonte, la vague continue, une figure est perdue.
  function tomber(s, f) {
    const D = s.ride; s.phase = "chute"; s.tp = 0; s.rates = 0; D.chutes++; D.fig = null; D.remonte = 1; dire(s, "chute", { quoi: "mousse", fig: f }); if (s.ix < s.file.length - 1) s.file.splice(s.ix, 1); if (s.ix < s.file.length) { const d = s.t + REG.remonte + REG.reprise * 0.75 - s.file[s.ix].pas[0].t; decaler(s, s.ix, d); s.finAv = s.t + REG.remonte; } prescrire(s);
  }
  function remonter(s) { const D = s.ride; D.remonte = 0; D.q = 0.7; D.v = 0.5; D.vv = 0; D.S = 1; D.but = 0.5; D.butq = 0.55; D.mou = D.secoue = 0; s.phase = "glisse"; s.tp = 0; s.finVague = s.t + 0.6; dire(s, "remonte"); }

  /* --- Les gestes --- */
  function appui(s) { if (s.fini || s.tenu) return; s.tenu = true; s.main = { x: 0, y: 0, der: "", t: -9 }; juger(s, "T"); }
  function relache(s) { if (!s.tenu) return; s.tenu = false; juger(s, "L"); }
  // Le doigt glisse de dx, dy (écran de 360 de large) : une glissade franche compte une fois, jusqu'à ce qu'elle change de sens.
  function bouger(s, dx, dy) {
    if (!s.tenu) return; const m = s.main, suit = (a, d) => a * d < 0 ? Math.abs(d) * 3 > Math.abs(a) ? d : a + d * 3 : a + d; m.x = suit(m.x, dx); m.y = suit(m.y, dy); const X = Math.abs(m.x), Y1 = Math.abs(m.y); if (Math.max(X, Y1) < REG.seuil) return;
    const g = Y1 >= X ? m.y > 0 ? "B" : "H" : m.x > 0 ? "D" : "G"; m.x = m.y = 0; const meme = g === m.der && s.t - m.t < 0.3; m.der = g; m.t = s.t; if (!meme) juger(s, g);
  }
  // Une direction donnée d'un coup, au clavier.
  const fleche = (s, g) => { if (!s.fini) juger(s, g); };

  /* --- Le temps --- */
  function glisser(s, dt) {
    const D = s.ride, T = s.T, A = s.file[s.ix]; D.t += dt; D.secoue = Math.max(0, D.secoue - dt); D.lum = Math.max(0, D.lum - dt * 0.12); D.dS = (D.dS || 0) * Math.exp(-dt * 2.2);
    const creuse = D.tube || A && FIG[A.f].tient && A.pas[0].t - s.t < 1.2; D.cr += ((creuse ? 0.95 : s.lieu === "cristal" ? 0.45 : 0.2) - D.cr) * (1 - Math.exp(-dt * (creuse ? 2.6 : 1.6))); D.S += (1 + 0.13 * (s.mul - 1) + D.dS - D.S) * (1 - Math.exp(-dt * 4)); D.q += (D.butq + 0.05 * Math.sin(s.t * 1.3) - D.q) * (1 - Math.exp(-dt * 2.4));
    D.ferme = D.ferme.filter(f => !f.vu); const urg = A && A.f === "suspension"; if (urg && !D.ferme.length && A.pas[0].t - s.t < T.vue * 0.6) { D.ferme.push({ t: 0, avis: 1, vu: 0 }); dire(s, "avis"); } if (!urg) for (const f of D.ferme) f.vu = 1;
    if (D.tube) { D.tube.t += dt; D.tube.prof = Math.max(D.tube.prof, borne(-D.q / REG.tube, 0, 1)); }
    if (D.nez) { D.nez.t += dt; D.balV += ((D.balC - D.bal) * 40 - 7 * D.balV) * dt; D.bal += D.balV * dt; D.balC *= Math.exp(-dt * 1.2); if (!A || A.f !== "bord" && D.nez.t > 0.6 && A.pas[0].t - s.t < 0.75) D.nez = null; }
    if (D.fig) { const f = D.fig, u = Math.min(1, (f.t += dt) / f.d); D.v = mel(1, 0.52, doux(u * 1.05)); D.vv = 0; if (f.t >= f.d) { D.fig = null; D.v = 0.52; D.vv = FIG[f.k].air ? -0.9 : -0.6; D.vise = 0.42; D.but = 0.45; if (FIG[f.k].air) dire(s, "pose", { h: f.h }); } return; }
    // La planche va d'elle-même où le geste l'envoie, puis revient à mi-pente en ondulant.
    if (D.but < 0.3 || D.but > 0.8) { D.tv += dt; if (D.tv > (A && A.p ? 9 : 0.42)) { D.but = 0.5; D.tv = 0; } } else D.tv = 0;
    const but = D.but === 0.5 && !D.tube ? 0.48 + 0.07 * Math.sin(s.t * 2.1) : D.but, w = 11; D.vise += (but - D.vise) * (1 - Math.exp(-dt * 20)); D.vv += ((D.vise - D.v) * w * w - 2 * w * 0.9 * D.vv) * dt; D.v = borne(D.v + D.vv * dt, 0.02, 1);
  }
  function petit(s, dt) {
    s.t += dt; s.tp += dt; s.main.x *= 1 - dt * 3; s.main.y *= 1 - dt * 3; const A = actif(s);
    if (A) { const p = A.pas[A.p]; if (p.g === "M" && s.tenu && s.t >= p.t) valider(s, A, p, 0.012); else if (A.tient && !s.tenu && s.t < p.t + s.cal - s.T.bien) { p.q = 3; s.perdu.lache = (s.perdu.lache || 0) + 1; rater(s, "lache"); } else if (s.t > p.t + s.cal + s.T.bien) manquer(s, "tard"); }
    if (s.phase === "glisse") { glisser(s, dt); if (s.ix >= s.file.length && s.t >= s.finVague && !s.ride.fig) { s.ride.fin = "finie"; s.phase = "sortie"; s.tp = 0; const av = s.pts < s.cible, tenue = encaisser(s, s.ride.chutes ? 0 : s.T.tenue); dire(s, "finie", { tenue, pile: s.pile, faites: s.faites, nb: s.file.length }); if (av && s.pts >= s.cible) dire(s, "objectif"); } }
    else if (s.phase === "chute") { if (s.tp >= REG.remonte) remonter(s); }
    else if (s.phase === "sortie") { if (s.tp >= REG.sortie) { const pts = s.pts - s.avant; s.notes.push({ pts, fin: "finie", faites: s.faites, pile: s.pile, nb: s.file.length }); s.ride.note = 1; s.stats.meilleure = Math.max(s.stats.meilleure, pts); s.phase = "bilan"; s.tp = 0; dire(s, "bilan"); } }
    else if (s.phase === "bilan") { if (s.tp >= (s.riv ? 0.1 : REG.bilan)) { if (s.riv) { s.phase = "rival"; s.tp = 0; dire(s, "rival"); } else avancer(s); } } else if (s.phase === "rival") { if (s.tp >= REG.rival) avancer(s); }
  }
  function avancer(s) { s.i++; if (s.i < s.T.nb) { lancer(s); return; } s.fini = true; s.phase = "fin"; s.place = place(s, s.T.nb); s.reussi = s.pts >= s.cible; dire(s, "fin"); }
  // Une seule chose à travailler : ce qui a coûté le plus, faute répétée d'abord, puis penchant à partir trop tôt ou trop tard, puis précision.
  function conseil(s) {
    const P = Object.entries(s.perdu).sort((a, b) => b[1] - a[1])[0], N0 = { B: "la glissade vers le bas", H: "la glissade vers le haut", G: "la glissade à gauche", D: "la glissade à droite", L: "le lever", T: "le toucher d'arrivée", M: "l'entrée du tube" }, F = {}; if (P && P[1] > 1) return { tard: "vos gestes manqués partent trop tard", tot: "attendez que l'anneau touche le signe", sens: "regardez la flèche avant l'anneau", lache: "tenez le tube jusqu'à l'anneau" }[P[0]];
    for (const [g, e] of s.fautes) { const f = F[g] || (F[g] = { n: 0, e: 0, a: 0 }); f.n++; f.e += e; f.a += Math.abs(e); } const L = Object.entries(F).filter(x => x[1].n > 2).sort((a, b) => b[1].a / b[1].n - a[1].a / a[1].n)[0]; if (!L) return ""; const m = L[1].e / L[1].n, k = Math.abs(m) > 0.55 * L[1].a / L[1].n; return N0[L[0]] + (k ? m > 0 ? ", souvent un peu tard" : ", souvent un peu tôt" : ", à caler sur l'anneau");
  }
  const passer = s => { if (s.phase === "rival" && s.tp > 0.4) { avancer(s); return true; } return false; };
  // Pas fixes sur le temps réel : un appareil lent ne ralentit pas le jeu.
  function pas(s, dt) { s.acc += Math.min(0.5, dt); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; petit(s, PAS); } }

  /* ================= Le dessin : outils ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), teinte = (c, k) => { const q = hex(c), v = k < 0 ? 0 : 255; k = Math.abs(k); return "#" + q.map(x => Math.round(x + (v - x) * k).toString(16).padStart(2, "0")).join(""); }, voile = (c, a) => "rgba(" + hex(c).join() + "," + a + ")";
  const teinteVers = (c, d, k) => { const a = hex(c), b = hex(d); return "#" + a.map((x, i) => Math.round(mel(x, b[i], k)).toString(16).padStart(2, "0")).join(""); };
  const lin = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(i / (L.length - 1), c)); return q; };
  const poly = (g, L, c) => { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } };
  const rond = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } }, ell = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } };
  const boite = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const HALOS = {}, lueur = (g, x, y, r, c, a) => { if (a <= 0.01) return; const h = HALOS[c] || (HALOS[c] = (() => { const t = toile(96, 96), k = t.getContext("2d"), q = k.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, voile(c, 1)); q.addColorStop(0.3, voile(c, 0.4)); q.addColorStop(1, voile(c, 0)); k.fillStyle = q; k.fillRect(0, 0, 96, 96); return t; })()); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.min(1, a); g.drawImage(h, x - r, y - r, 2 * r, 2 * r); g.restore(); };

  /* ================= La vague ================= */
  // Tout est en hauteurs de vague. x : le long de la crête (0 au point de déferlement, positif devant le surfeur) ; y : vers le haut ; z : vers la plage, donc vers l'œil.
  // Une coupe de la vague : une courbe de Bézier du creux à la lèvre, douce sur l'épaule, creusée puis en surplomb près du déferlement.
  function coupe(x, cr, ond, o) {
    const st = doux((2.7 - x) / 2.5), av = doux((4.6 - x) / 4), fin = marche(-1.7, -4, x), h = (0.3 + 0.7 * av) * (1 - 0.42 * fin) * (1 + 0.035 * Math.sin(ond * 1.9) + 0.022 * Math.sin(ond * 4.3 + 1)), c = 0.25 + 0.75 * cr;
    o.h = h; o.st = st; o.z0 = mel(2.2, 1.2, st); o.y0 = -0.02 - 0.05 * st; o.z1 = mel(1.35, 0.16 - 0.14 * c, st); o.y1 = -0.02 - 0.07 * st; o.z2 = mel(0.8, -0.02 - 0.28 * c, st); o.y2 = mel(h, 0.5 * h, st); o.z3 = mel(0, 0.08 + 0.12 * c, st); return o;
  }
  const O1 = {}, place3 = (o, v, r) => { const u = borne(v, 0, 1), w = 1 - u, a = w * w * w, b = 3 * w * w * u, c = 3 * w * u * u, d = u * u * u; r[0] = a * o.y0 + b * o.y1 + c * o.y2 + d * o.h; r[1] = a * o.z0 + b * o.z1 + c * o.z2 + d * o.z3; return r; };
  // La lèvre jetée : une nappe balistique, de plus en plus longue derrière le point de déferlement, jusqu'à toucher l'eau.
  const jet = (o, cr, t, r) => { const c = 0.25 + 0.75 * cr; r[0] = o.h + 0.36 * t - 1.36 * t * t; r[1] = o.z3 + (0.32 + 0.86 * cr) * t * (1 - 0.06 * t) + 0.02 * c; return r; };
  const NX = 58, NZ = 46, XS = new Float32Array(NX), NL = 15, XL = 26;
  for (let i = 0; i < NX; i++) { const u = i / (NX - 1), a = u * 2 - 0.62; XS[i] = a < 0 ? -9.5 * Math.pow(-a / 0.62, 2) : 9 * Math.pow(a / 1.38, 1.7); }
  XS[0] = -30; XS[1] = -15;
  const bosse = (x, z) => Math.sin(x * 5.1 + z * 3.3) * 0.5 + Math.sin(x * 9.7 - z * 7.1 + 2) * 0.3 + Math.sin(x * 2.3 + z * 11 + 4) * 0.2;
  // Le maillage : la nappe d'eau (de la plage à l'horizon) et la lèvre. Neuf nombres par sommet : place, normale, puis abscisse courbe, écume, épaisseur.
  const CV = 9, nappe = new Float32Array(NX * NZ * CV), levre = new Float32Array(XL * NL * CV), V0 = [0, 0];
  const indices = (nx, nz) => { const L = new Uint16Array((nx - 1) * (nz - 1) * 6); let k = 0; for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = i * nz + j; L[k++] = a; L[k++] = a + 1; L[k++] = a + nz; L[k++] = a + 1; L[k++] = a + nz + 1; L[k++] = a + nz; } return L; };
  const I_NAPPE = indices(NX, NZ), I_LEVRE = indices(XL, NL);
  function normales(T, nx, nz) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = (Math.min(nx - 1, i + 1) * nz + j) * CV, b = (Math.max(0, i - 1) * nz + j) * CV, c = (i * nz + Math.min(nz - 1, j + 1)) * CV, d = (i * nz + Math.max(0, j - 1)) * CV, ax = T[a] - T[b], ay = T[a + 1] - T[b + 1], az = T[a + 2] - T[b + 2], bx = T[c] - T[d], by = T[c + 1] - T[d + 1], bz = T[c + 2] - T[d + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1, k = (i * nz + j) * CV; T[k + 3] = x / l; T[k + 4] = y / l; T[k + 5] = z / l; }
  }
  // m : { cr, def (défilement de l'eau), t, houle, ferme (lèvre qui blanchit devant), plate (série : la vague qui arrive, 0 à 1) }
  function mailler(m) {
    const cr = m.cr, def = m.def, t = m.t, mg = m.ferme || 0, am = m.lever === undefined ? 1 : m.lever, ho = m.houle; let k = 0;
    for (let i = 0; i < NX; i++) {
      const x = XS[i], xr = x + (m.recul || 0), xw = x + def, o = coupe(xr, cr, xw, O1), ec = marche(-0.35, -1.5, xr) * marche(0.35, 0.85, am), pres = marche(1.1, -0.1, xr); let s = 0, py = 0, pz = 0; if (am < 1) { o.h *= am; o.y2 *= am; }
      for (let j = 0; j < NZ; j++) {
        let y, z, mo, ep;
        if (j < 13) { const u = j / 13, e = 1 - u; z = o.z0 + 7.5 * Math.pow(e, 1.9); y = o.y0 * u + 0.018 * ho * bosse(xw * 0.5, z * 0.35 + t * 0.35) * (0.3 + e * 3); const f = ec * marche(3.4, 1.6, z) * 0.42; y += f * (0.62 + 0.38 * bosse(xw * 1.1, z * 1.3 + t * 2.2)); mo = 0.2 + 0.16 * u + ec * marche(4.4, 2, z) * 1.1 + 0.3 * pres * u; ep = 1; }
        else if (j < 36) { const v = (j - 13) / 22; place3(o, v, V0); y = V0[0]; z = V0[1]; const w = Math.sin(v * PI); z += ho * 0.02 * w * bosse(xw * 0.8, y * 2 - t * 0.8); if (ec > 0.75 && cr < 0.5) z += (ec - 0.75) * 0.5 * w * bosse(xw, y * 3 + t * 2); mo = 0.13 + 0.24 * marche(0.25, 0, v) + pres * (0.12 + 0.2 * marche(0.6, 1, v)) + ec * (0.25 + 0.75 * (1 - cr)) + (v > 0.86 ? (v - 0.86) * 7 * (0.16 + 0.8 * marche(0.75, -0.1, xr) + mg * marche(2.8, 1.6, x)) : 0); ep = 1 - Math.pow(v, 1.6) * (0.55 + 0.45 * o.st); }
        else { const u = (j - 35) / 10; z = o.z3 - (1.5 * u + 60 * Math.pow(u, 5)); y = mel(o.h, 0.1, doux(Math.min(1, (u - 0.22) * 1.9))) + (u > 0.4 ? 0.09 * ho * Math.sin(z * 1.9 + t * 0.8 + 0.3 * x) * Math.min(1, u) : 0); mo = 0.06 + (u < 0.25 ? 0.5 * marche(0.6, -0.2, xr) : 0); ep = u < 0.2 ? 0.55 : 1; }
        if (j) s += Math.hypot(y - py, z - pz); py = y; pz = z; nappe[k] = j > 35 && z < -0.4 ? x * (1 - (z + 0.4) * (x < 0 ? 0.9 : 0.4)) + (z + 0.4) * 1.2 : x; nappe[k + 1] = y; nappe[k + 2] = z; nappe[k + 6] = s; nappe[k + 7] = mo; nappe[k + 8] = ep; k += CV;
      }
    }
    normales(nappe, NX, NZ); k = 0;
    for (let i = 0; i < XL; i++) {
      const u = i / (XL - 1), x = 0.42 - 5.2 * Math.pow(u, 1.6), xr = x + (m.recul || 0), xw = x + def, o = coupe(xr, cr, xw, O1), den = 0.05 * bosse(xw * 1.7, 0) + 0.03 * bosse(xw * 4, 3), tm = borne((0.36 - xr) / 0.95 + den * marche(0.3, 0, xr), 0.004, 1.03) * Math.max(0.05, am), ec = marche(-0.75, -1.9, xr) * am; let s = 0, py = o.h, pz = o.z3; if (am < 1) o.h *= am;
      for (let j = 0; j < NL; j++) { const v = j / (NL - 1), q = v * tm; jet(o, cr, q, V0); let y = Math.max(V0[0], -0.03), z = V0[1]; const g = ec * Math.sin(v * 2.6); z += g * (0.24 + 0.2 * bosse(xw * 1.2, v * 2.4 - t * 1.6)); y += g * 0.08 * bosse(xw * 1.7, v * 3 - t * 2.1); s += Math.hypot(y - py, z - pz); py = y; pz = z; levre[k] = x; levre[k + 1] = y; levre[k + 2] = z; levre[k + 6] = s; levre[k + 7] = 0.16 + ec * 1.1 + 0.5 * (1 - cr) * marche(0.1, -0.5, xr) + marche(0.55, 1, v) * 0.55 + (v < 0.12 ? 0.3 : 0); levre[k + 8] = 0.12 + 0.3 * (1 - v); k += CV; }
    }
    normales(levre, XL, NL);
  }

  /* --- La peinture de la vague : la carte graphique --- */
  const SOMMET = "attribute vec3 p;attribute vec3 n;attribute vec3 a;uniform vec4 C;uniform vec4 K;uniform vec4 E;varying vec3 P;varying vec3 M;varying vec3 A;uniform vec4 I;void main(){P=p;M=n;A=a;vec3 d=p-C.xyz;float w=-d.x*K.x-d.z*K.y;float X=d.x*K.y-d.z*K.x;float x=K.z*w+E.x*X-I.x*w,y=K.w*w+E.y*d.y-I.y*w;gl_Position=vec4(I.x*w+x*E.w+y*E.z*I.w,I.y*w+y*E.w-x*E.z*I.z,w-.12,w);}";
  const COULEUR = `precision highp float;varying vec3 P;varying vec3 M;varying vec3 A;uniform sampler2D tx;uniform vec4 C;uniform vec3 L;uniform vec3 prof;uniform vec3 corps;uniform vec3 clair;uniform vec3 ecume;uniform vec3 ombre;uniform vec3 haut;uniform vec3 hori;uniform vec3 feu;uniform vec4 R;uniform vec4 Q;uniform vec4 S;uniform vec4 J;
void main(){
  float def=R.x,t=R.y,gl=R.z,nap=R.w;
  vec2 uv=vec2(P.x+def,A.x);
  float dist=length(C.xyz-P);
  vec4 a=texture2D(tx,uv*vec2(.21,.085)+vec2(0.,t*.035));
  vec4 b=texture2D(tx,uv*vec2(.55,.3)+vec2(.3,t*.09));
  vec4 c=texture2D(tx,uv*vec2(1.7,.95)+vec2(.7,t*.16));
  float fin=1./(1.+dist*.09);
  vec3 n=normalize(M);vec3 V=normalize(C.xyz-P);if(dot(n,V)<0.)n=-n;
  vec2 g=(a.xy-.5)*Q.x+(b.xy-.5)*Q.x*.8+(c.xy-.5)*Q.x*.55*fin;
  n=normalize(n+vec3(g.x,g.y*.55,g.y*.6));
  float nv=max(dot(n,V),0.);
  float F=.02+.98*pow(1.-nv,5.);
  vec3 r=reflect(-V,n);
  float ry=clamp(r.y*1.15+.06,0.,1.);
  vec3 ciel=mix(hori,haut,pow(ry,.55));
  float sr=max(dot(r,L),0.);
  ciel+=feu*pow(sr,18.)*Q.w*.16;
  // La lumière qui traverse : d'autant plus vive que l'eau est mince et que le soleil est derrière.
  float mince=1.-A.z;
  float der=clamp(.35+.65*dot(-V,L),0.,1.);
  float tr=pow(mince,1.35)*der*Q.y*(.72+.5*a.z+.25*(b.x-.5));
  float jour=clamp(.5+.5*n.y+.25*dot(n,L),0.,1.);
  // Le creux et l'intérieur du tube restent dans l'ombre de la lèvre ; la face s'éclaircit en montant.
  float creux=nap>.5?0.:smoothstep(.55,-.7,P.x)*smoothstep(1.6,.5,P.z)*smoothstep(1.05,.2,P.y)*smoothstep(1.25,.75,A.y);
  float haute=nap>.5?.6:smoothstep(-.05,.95,P.y);
  vec3 col=mix(prof*.8,corps,clamp(jour*.34+haute*.62+mince*.35+(a.x-.5)*.55+(b.y-.5)*.3-creux*.55,0.,1.));
  col=mix(col,clair,clamp(tr*(1.-creux*.4),0.,1.));
  col+=clair*max(0.,tr-.8)*.35;
  col=mix(col,ciel,clamp(F*Q.z,0.,.92));
  col+=feu*pow(sr,260.)*Q.w*1.3*smoothstep(.42,.75,c.z);
  // L'écume : une dentelle qui s'étire en montant, dense près du déferlement.
  float d1=texture2D(tx,uv*vec2(.42,.2)+vec2(a.x*.05,t*.05)).b;
  float d2=c.b;
  float mo=A.y+S.x;
  float de=d1*.62+d2*.38;
  float f=smoothstep(1.02-mo,1.36-mo*.72,de)*step(.02,mo);
  float lu=clamp(.56+.36*n.y+.3*dot(n,L)+(b.x-.5)*1.3+(c.y-.5)*.8+(d1-.45)*.9,0.,1.);
  vec3 em=mix(ombre,ecume,lu)+clair*mince*der*Q.y*.16;
  // La nuit, l'eau remuée s'allume d'elle-même.
  if(J.x>0.){float rem=f*(.35+.65*c.w)+pow(clamp(c.w*1.25-.3,0.,1.),6.)*.5*smoothstep(3.4,.2,abs(P.x-J.y))+J.w*exp(-abs(P.x-J.y)*2.2-abs(P.y-J.z)*4.)*(.25+b.x*.6);em=mix(ombre,ecume,clamp(rem*1.2,0.,1.))*(.35+.9*rem);col+=ecume*rem*.34;}
  col=mix(col,em*(1.-creux*.42),f*S.z);
  float br=1.-exp(-max(0.,dist-S.w)*S.y);
  col=mix(col,hori,br*(1.-.35*f));
  float al=1.;
  if(nap>.5){al=clamp(.62+f*.4+F*.4+(1.-mince)*.2,0.,1.)*gl;}
  gl_FragColor=vec4(col*al,al);
}`;
  // Le ciel : un dégradé qui tourne autour du soleil, un voile haut et étiré, des cumulus en perspective éclairés du côté de l'astre.
  // so : abscisse, hauteur au-dessus de l'horizon, rayon (px), halo ; nu : couverture, échelle, épaisseur, étirement ; nv : voile haut, étoiles, ligne d'horizon, bandes.
  const DEB = 60;   // le ciel déborde du cadre de chaque côté : la caméra peut se décaler
  const CIEL = `precision highp float;varying vec2 X;uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 cp;uniform vec3 sc;uniform vec4 so;uniform vec4 nu;uniform vec3 no;uniform vec3 nl;uniform vec4 nv;uniform vec2 ta;
float h(vec2 p){p=fract(p*vec2(.1031,.1131));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float b(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){s+=a*v(p);p=m*p+3.1;a*=.5;}return s;}
void main(){
  float x=X.x*ta.x-${DEB}.,e=X.y*ta.y;vec2 d=vec2(x-so.x,(e-so.y)*1.25);float ds=length(d),pres=exp(-ds/so.w),cote=exp(-abs(x-so.x)/170.);
  float u=min(1.,e/215.);vec3 c=mix(c0,c1,smoothstep(0.,.42,u));c=mix(c,c2,smoothstep(.28,1.05,u));
  c=mix(c,cp,clamp(pres*.95+cote*exp(-e/46.)*.55,0.,1.));
  // Voile haut : cirrus étirés.
  float ci=b(vec2(x*.006+e*.004,e*.03)+7.);ci=smoothstep(.45,.85,ci+.12*b(vec2(x*.05,e*.2)))*nv.x*smoothstep(8.,70.,e);c=mix(c,mix(nl,sc,pres),ci*.7);
  // Étoiles.
  if(nv.y>0.){vec2 g=floor(vec2(x,e)/3.);float k=h(g+5.);if(k>.965){vec2 q=(g+.5+.3*(vec2(h(g+9.),h(g+17.))-.5))*3.;c+=nv.y*(k-.965)*26.*exp(-dot(vec2(x,e)-q,vec2(x,e)-q)*3.5)*smoothstep(6.,60.,e);}}
  // L'astre, un peu aplati près de l'horizon.
  float r=length(vec2(x-so.x,(e-so.y)*(1.+6./(so.y+12.))));vec3 disque=mix(sc,vec3(1.),.25+.4*smoothstep(-so.z,so.z*.8,e-so.y));
  c=mix(c,disque,smoothstep(so.z+.9,so.z-.7,r)*step(.1,so.z));c+=sc*exp(-max(0.,r-so.z)/(so.z*1.1+1.))*.42*step(.1,so.z);
  // Cumulus : la nappe nuageuse fuit vers l'horizon.
  float p=1./(e*.0022+.62);vec2 q=vec2((x-180.)*.0098*p,(e*.0225-e*e*.000024)*nu.w)+vec2(nu.y*4.7,3.);vec2 l=normalize(vec2(so.x-x,(so.y-e))+.001)*.15;
  float n=b(q),n2=b(q+vec2(l.x,l.y)),co=smoothstep(1.-nu.x,1.-nu.x+nu.z,n)*smoothstep(0.,14.,e);
  float li=clamp(.5+(n-n2)*3.6,0.,1.);float bord=1.-smoothstep(1.-nu.x,1.-nu.x+nu.z*1.4,n);
  vec3 nc=mix(no,nl,li);nc=mix(nc,sc,clamp(pres*1.1+cote*.35,0.,1.)*clamp(bord*1.1+li*.35,0.,1.));
  c=mix(c,nc,co*mix(1.,.55,exp(-e/30.)));
  // Bandes fines au ras de l'horizon.
  float bd=smoothstep(.55,.8,b(vec2(x*.012+2.,e*.17+9.)))*exp(-e/52.)*nv.w;c=mix(c,mix(no,sc,pres*.55),bd);
  c=mix(c,mix(c0,cp,cote*.8),exp(-e/7.)*.5);
  c+=(h(vec2(x,e)*7.)-.5)/160.;
  gl_FragColor=vec4(c,1.);
}`;
  // Une seule carte graphique pour toute la salle : elle peint sur une toile à part, que le jeu recopie.
  let PEINTRE;
  // Le grain de l'eau : deux pentes de vaguelettes, une dentelle d'écume, un semis ; un carreau sans couture de 256 de côté.
  function grain() {
    const n = 256, h = melange(77), D = new Uint8Array(n * n * 4), Z = new Float32Array(n * n), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = h();
    const bv = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (m, l) => T[((((m % p) + p) % p) + (((l % p) + p) % p) * 61 + o * 977) & 4095]; return mel(mel(q(i, j), q(i + 1, j), a), mel(q(i, j + 1), q(i + 1, j + 1), a), b); };
    const fb = (x, y, p, o) => { let s = 0, a = 0.5; for (let k = 0; k < 4; k++) { s += a * bv(x * p / n, y * p / n, p, o + k); a *= 0.5; p *= 2; } return s / 0.9375; };
    const G0 = [], m0 = 11; for (let i = 0; i < m0 * m0; i++) G0.push([(i % m0 + h()) * n / m0, (Math.floor(i / m0) + h()) * n / m0]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) Z[y * n + x] = fb(x, y, 5, 0);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = x + (fb(x, y, 6, 9) - 0.5) * 34, py = y + (fb(x, y, 6, 15) - 0.5) * 34, ci = Math.floor(px * m0 / n), cj = Math.floor(py * m0 / n); let a = 1e9, b = 1e9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = G0[((ci + u + m0) % m0) + ((cj + v + m0) % m0) * m0]; let dx = Math.abs(px - q[0]) % n, dy = Math.abs(py - q[1]) % n; dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const bo = Math.sqrt(b) - Math.sqrt(a), k = (y * n + x) * 4, i = y * n, la = Math.pow(borne(1 - bo / 13, 0, 1), 1.3), z = Z[i + x]; D[k] = borne(128 + (Z[i + ((x + 2) & 255)] - z) * 900, 0, 255); D[k + 1] = borne(128 + (Z[((y + 2) & 255) * n + x] - z) * 900, 0, 255); D[k + 2] = borne((la * 0.62 + fb(x, y, 9, 21) * 0.52) * 255, 0, 255); D[k + 3] = borne(Math.pow(fb(x, y, 24, 31), 2) * 420, 0, 255);
    }
    return { n, D };
  }
  function peintre() {
    if (PEINTRE !== undefined) return PEINTRE; PEINTRE = null; try {
      const O0 = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "high-performance" }; if (/[?&]facettes=oui/.test(location.search)) return null; let c = toile(360, 582), gl = c.getContext("webgl", Object.assign({ failIfMajorPerformanceCaveat: true }, O0)), lente = false; if (!gl) { lente = true; c = toile(360, 582); gl = c.getContext("webgl", Object.assign(O0, { antialias: false })); } if (!gl) return null;
      const pr = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, COULEUR]]) { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); } gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("liaison"); gl.useProgram(pr);
      const U = {}; for (const k of ["C", "K", "E", "I", "L", "prof", "corps", "clair", "ecume", "ombre", "haut", "hori", "feu", "R", "Q", "S", "J"]) U[k] = gl.getUniformLocation(pr, k); const g = grain(), tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.n, g.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, g.D); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      const pc = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 X;void main(){X=p*.5+.5;gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, CIEL]]) { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pc, o); } gl.linkProgram(pc); const UC = {}; for (const k of ["c0", "c1", "c2", "cp", "sc", "so", "nu", "no", "nl", "nv", "ta"]) UC[k] = gl.getUniformLocation(pc, k); const bc = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bc); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const tas = (T, I) => { const b = gl.createBuffer(), e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); return { b, e, T, n: I.length }; }, B1 = tas(nappe, I_NAPPE), B2 = tas(levre, I_LEVRE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
      const pose = q => { gl.bindBuffer(gl.ARRAY_BUFFER, q.b); if (q.neuf) { gl.bufferData(gl.ARRAY_BUFFER, q.T, gl.DYNAMIC_DRAW); q.neuf = 0; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.e);["p", "n", "a"].forEach((k, i) => { const l = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, CV * 4, i * 12); }); };
      let mort = false; c.addEventListener("webglcontextlost", e => { e.preventDefault(); mort = true; PEINTRE = null; });
      const rgb = c0 => hex(c0).map(x => x / 255);
      return PEINTRE = {
        c, lente, perdre: () => { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }, mort: () => mort, neuf() { B1.neuf = B2.neuf = 1; },
        // Le ciel, peint une fois par lieu : S0, ses couleurs, son astre, ses nuages.
        ciel(S0, w, h) {
          c.width = w; c.height = h; gl.viewport(0, 0, w, h); gl.useProgram(pc); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); for (const k of ["c0", "c1", "c2", "cp", "sc", "no", "nl"]) gl.uniform3fv(UC[k], rgb(S0[k])); gl.uniform4f(UC.so, S0.so[0], S0.so[1], S0.so[2], S0.so[3]); gl.uniform4f(UC.nu, ...S0.nu); gl.uniform4f(UC.nv, ...(S0.nv || [0, 0, 0, 0])); gl.uniform2f(UC.ta, W + 2 * DEB, 340);
          gl.bindBuffer(gl.ARRAY_BUFFER, bc); const l = gl.getAttribLocation(pc, "p"); for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST); return c;
        },
        // quoi : "tout" (nappe et lèvre), "nappe", ou "levre" seule sur fond transparent.
        peindre(quoi, k, M, m, larg, haut, y0) {
          const w = Math.round(larg), h = Math.round(haut); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const f = k.F;
          gl.uniform4f(U.C, k.x, k.y, k.z, 0); gl.uniform4f(U.K, k.sa, k.ca, (k.cx - W / 2) / (W / 2), 1 - 2 * (k.hy - y0) / (H - y0)); gl.uniform4f(U.E, f / (W / 2), 2 * f / (H - y0), k.ps, k.pc); { const a = W / 2, b = (H - y0) / 2; gl.uniform4f(U.I, (PIV[0] - a) / a, 1 - (PIV[1] - y0) / b, a / b, b / a); } const l = Math.hypot(...M.soleil); gl.uniform3f(U.L, M.soleil[0] / l, M.soleil[1] / l, M.soleil[2] / l); for (const q of ["prof", "corps", "clair", "ecume", "ombre", "haut", "hori", "feu"]) gl.uniform3fv(U[q], rgb(M[q]));
          gl.uniform4f(U.Q, M.ride, M.trans, M.reflet, M.eclat); gl.uniform4f(U.S, (M.mou || 0), M.brume, 1, k.D); gl.uniform4f(U.J, M.lumineux ? 1 : 0, m.sx || 0, m.sy || 0, m.feu || 0);
          if (quoi !== "levre") { gl.disable(gl.BLEND); gl.uniform4f(U.R, m.def, m.t, 1, 0); pose(B1); gl.drawElements(gl.TRIANGLES, B1.n, gl.UNSIGNED_SHORT, 0); } if (quoi !== "nappe") { gl.enable(gl.BLEND); gl.uniform4f(U.R, m.def, m.t, m.voile === undefined ? 1 : m.voile, 1); pose(B2); gl.drawElements(gl.TRIANGLES, B2.n, gl.UNSIGNED_SHORT, 0); } return c;
        },
      };
    } catch (e) { return PEINTRE = null; }
  }
  const PIV = [178, 300];   // le point autour duquel la caméra penche
  const HV = 0;   // haut de la vue : tout l'écran
  // Sans carte graphique : les mêmes facettes, peintes une à une, de l'horizon vers l'œil.
  function facettes(g, quoi, k, M, m) {
    const px = (T, i) => { const dx = T[i] - k.x, dy = T[i + 1] - k.y, dz = T[i + 2] - k.z, w = -dx * k.sa - dz * k.ca; if (w < 0.12) return null; const x = k.cx + k.F * (dx * k.ca - dz * k.sa) / w - PIV[0], y = k.hy - k.F * dy / w - PIV[1]; return [PIV[0] + x * k.pc - y * k.ps, PIV[1] + y * k.pc + x * k.ps, w]; }, pf = hex(M.prof), co = hex(M.corps), cl = hex(M.clair), ec = hex(M.ecume), ho = hex(M.hori);
    const bande = (T, nx, nz, al) => { const L = []; for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = (i * nz + j) * CV, P0 = [px(T, a), px(T, a + CV), px(T, a + nz * CV + CV), px(T, a + nz * CV)]; if (P0.some(p => !p)) continue; const X0 = Math.min(...P0.map(p => p[0])), X1 = Math.max(...P0.map(p => p[0])); if (X1 < 0 || X0 > W) continue; L.push([P0[0][2] + P0[2][2], P0, a]); } L.sort((a, b) => b[0] - a[0]);
      for (const [d, P0, a] of L) { const mi = 1 - T[a + 8], jo = borne(0.5 + 0.5 * T[a + 4], 0, 1), tr = borne(Math.pow(mi, 1.3) * M.trans * 0.9, 0, 1), f = borne((T[a + 7] - 0.42) * 1.5 + 0.12 * Math.sin((T[a] + m.def) * 21 + T[a + 6] * 9), 0, 1), br = 1 - Math.exp(-Math.max(0, d / 2 - k.D) * M.brume), z = [0, 1, 2].map(i => Math.round(mel(mel(mel(mel(pf[i], co[i], borne(jo * 0.75 + mi * 0.5, 0, 1)), cl[i], tr), ec[i], f), ho[i], br))); g.fillStyle = g.strokeStyle = "rgba(" + z + "," + (al ? 0.72 + 0.28 * f : 1) + ")"; g.lineWidth = 0.7; poly(g, P0); g.fill(); if (!al) g.stroke(); } };
    if (quoi !== "levre") bande(nappe, NX, NZ, 0); if (quoi !== "nappe") bande(levre, XL, NL, 1);
  }

  /* ================= Les lieux ================= */
  // Ciel (voir CIEL), eau (couleurs, puis ride, trans : lumière qui traverse, reflet, éclat, brume), soleil : direction vers l'astre ;
  // oeil : hauteur de l'œil ; amb : teinte posée sur le surfeur ; vent : embruns arrachés à la lèvre ; pluie.
  const LIEUX = {
    matin: { ciel: { c0: "#F6D9C4", c1: "#C9D3E0", c2: "#8FA9C8", cp: "#FFE9C2", sc: "#FFF4DA", so: [96, 74, 11, 92], nu: [0.5, 1, 0.34, 0.9], no: "#B9BFD2", nl: "#F7EFEA", nv: [0.5, 0, 0, 0.5] }, eau: { prof: "#2B5B68", corps: "#5E9C9C", clair: "#BFE8CF", ecume: "#FFFDF6", ombre: "#A9BECB", haut: "#9DB6CF", hori: "#EBD9CF", feu: "#FFE6BE", ride: 0.7, trans: 0.95, reflet: 0.95, eclat: 0.5, brume: 0.085 }, oeil: 0.86, amb: ["#E8C7A8", 0.1], vent: 0.25 },
    plage: { ciel: { c0: "#CDEBF5", c1: "#6DBCEB", c2: "#1E74C8", cp: "#F2FBFF", sc: "#FFFDF0", so: [262, 112, 15, 60], nu: [0.47, 1, 0.24, 0.8], no: "#A9C4DC", nl: "#FFFFFF", nv: [0.3, 0, 0, 0] }, eau: { prof: "#04506B", corps: "#0C93A8", clair: "#7DF0CF", ecume: "#FFFFFF", ombre: "#93BDD6", haut: "#2F86D2", hori: "#BFE3F2", feu: "#FFF6DA", ride: 1, trans: 1.15, reflet: 0.8, eclat: 1, brume: 0.025 }, oeil: 0.8, vent: 0.8 },
    recif: { ciel: { c0: "#D6F1F2", c1: "#7CC9EC", c2: "#2B7FD0", cp: "#FFFFFF", sc: "#FFFDF0", so: [70, 114, 15, 70], nu: [0.55, 1, 0.22, 0.75], no: "#9DB9D6", nl: "#FFFFFF", nv: [0.15, 0, 0, 0] }, eau: { prof: "#006E8C", corps: "#0FB5B8", clair: "#A6FFDF", ecume: "#FFFFFF", ombre: "#8CC6D6", haut: "#3C93DA", hori: "#C6ECF2", feu: "#FFF8E0", ride: 0.85, trans: 1.3, reflet: 0.75, eclat: 1.1, brume: 0.02 }, oeil: 0.72, vent: 1 },
    orage: { ciel: { c0: "#8A9A9C", c1: "#4E5C6B", c2: "#2B3445", cp: "#C9CFB8", sc: "#E8E6C6", so: [250, 46, 0, 70], nu: [0.78, 1, 0.42, 1.05], no: "#2C3443", nl: "#77858F", nv: [0, 0, 0, 0.9] }, eau: { prof: "#0D2A2E", corps: "#2C6560", clair: "#8FC7A4", ecume: "#E9F0EE", ombre: "#6F8791", haut: "#3B4757", hori: "#87979A", feu: "#DDE2C2", ride: 1.7, trans: 0.75, reflet: 0.85, eclat: 0.25, brume: 0.07 }, oeil: 0.86, amb: ["#39485A", 0.24], vent: 1.6, pluie: 1, houle: 2.1 },
    lagon: { ciel: { c0: "#FFE3BE", c1: "#A9D3E2", c2: "#4F97CC", cp: "#FFF0C8", sc: "#FFF3CF", so: [84, 96, 13, 105], nu: [0.45, 1, 0.3, 0.8], no: "#B7B3CB", nl: "#FFF4E6", nv: [0.55, 0, 0, 0.3] }, eau: { prof: "#0C6672", corps: "#35ADA2", clair: "#D8F7B8", ecume: "#FFFDF2", ombre: "#A9C4C8", haut: "#6FAFD4", hori: "#F6E2C6", feu: "#FFE8B4", ride: 0.5, trans: 1.1, reflet: 1, eclat: 0.9, brume: 0.04 }, oeil: 0.9, amb: ["#FFD59A", 0.1], vent: 0.15 },
    couchant: { ciel: { c0: "#F58B4C", c1: "#C98A92", c2: "#3B4A83", cp: "#FFCB6B", sc: "#FFD27A", so: [238, 40, 18, 74], nu: [0.52, 1, 0.3, 0.95], no: "#5B4470", nl: "#E58F74", nv: [0.75, 0, 0, 1] }, eau: { prof: "#0D1436", corps: "#38507E", clair: "#FFB65E", ecume: "#FFE3CB", ombre: "#8B6C8C", haut: "#5D6A9C", hori: "#F0986A", feu: "#FFC873", ride: 0.85, trans: 1.05, reflet: 1.05, eclat: 1.5, brume: 0.045 }, oeil: 0.95, amb: ["#7A3A5A", 0.26], bord: "#FFCB7A", vent: 0.9, basL: 0.12 },
    bassin: { salle: 1, ciel: null, eau: { prof: "#0B4FA0", corps: "#1F93DA", clair: "#A8F0FF", ecume: "#FFFFFF", ombre: "#8DB4E0", haut: "#6C7FC4", hori: "#8FA6DC", feu: "#EAF4FF", ride: 0.55, trans: 1.15, reflet: 0.95, eclat: 1, brume: 0.012 }, oeil: 0.82, vent: 0 },
    nuit: { ciel: { c0: "#2A3C7A", c1: "#141B4E", c2: "#070A26", cp: "#5F7DC0", sc: "#FFF7DC", so: [276, 107, 14, 70], nu: [0.46, 1, 0.3, 0.8], no: "#10163C", nl: "#3A4A86", nv: [0.25, 1, 0, 0.3] }, eau: { prof: "#050B26", corps: "#0D2450", clair: "#1B5C86", ecume: "#4DF3FF", ombre: "#0B3A78", haut: "#141C50", hori: "#263874", feu: "#DCE8FF", ride: 0.9, trans: 0.55, reflet: 0.8, eclat: 0.55, brume: 0.03 }, oeil: 0.84, amb: ["#26357E", 0.24], bord: "#6FF6FF", vent: 0.5, lumineux: 1, nuit: 1 },
    geante: { ciel: { c0: "#DCE4E6", c1: "#9DB7C9", c2: "#51799F", cp: "#FFF7E2", sc: "#FFFBEA", so: [250, 110, 13, 100], nu: [0.6, 1, 0.34, 0.95], no: "#8295A9", nl: "#F2F5F6", nv: [0.7, 0, 0, 0.4] }, eau: { prof: "#062B3E", corps: "#17606E", clair: "#7FD8BE", ecume: "#FAFEFF", ombre: "#88A7B9", haut: "#5E86A8", hori: "#D3DEE2", feu: "#FFF4DC", ride: 1.25, trans: 0.85, reflet: 0.85, eclat: 0.6, brume: 0.05 }, oeil: 0.7, amb: ["#7E98AC", 0.08], vent: 2, houle: 1.5 },
    cristal: { ciel: { c0: "#E6FBF4", c1: "#8FE0E6", c2: "#2E9BD2", cp: "#FFFFFF", sc: "#FFFFF2", so: [180, 102, 17, 120], nu: [0.38, 1, 0.25, 0.8], no: "#B9DCE8", nl: "#FFFFFF", nv: [0.4, 0, 0, 0] }, eau: { prof: "#00909C", corps: "#35D6CC", clair: "#DBFFF0", ecume: "#FFFFFF", ombre: "#A4DEE2", haut: "#53B4E2", hori: "#D7F6F2", feu: "#FFFDEA", ride: 0.6, trans: 1.35, reflet: 0.7, eclat: 1.3, brume: 0.02 }, oeil: 0.66, vent: 0.8 },
  };
  const mots = (g, t, x, y, px, c, al) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(t, x, y); };
  // La caméra. F : focale ; al : angle avec la vague ; D : recul ; oeil : hauteur de l'œil ; hy : ligne d'horizon (le ciel prend moins d'un quart de l'image) ;
  // cx : axe ; taille : un mètre de surfeur, en hauteurs de vague ; marge : part de l'écran où le surfeur n'entre jamais.
  const CAM = { F: 480, al: 36, D: 2.6, oeil: 1.58, hy: 148, cx: 178, taille: 0.36, marge: 0.125, avance: 0.16, tubeAl: 70, tubeD: 1.55, tubeOeil: 0.66, tubeX: 0.06, tubeZ: 0.72, tubeHy: 236 };
  const FO = CAM.F, CX = CAM.cx, HY = CAM.hy, AL = CAM.al * PI / 180;
  // La direction du soleil, d'après sa place à l'écran.
  function versSoleil(L) { const s0 = L.ciel ? L.ciel.so : [180, 260], a = (s0[0] - CX) / FO, b = s0[1] / FO, sa = Math.sin(AL), ca = Math.cos(AL); return [-sa + a * ca, b + (L.basL || 0), -ca - a * sa]; }
  const CIELS = {};
  function ciel(nom) {
    if (CIELS[nom]) return CIELS[nom]; const L = LIEUX[nom], S = L.ciel, k = 1.6, c = toile((W + 2 * DEB) * k, 340 * k), g = c.getContext("2d"), p = peintre();
    if (S && p) g.drawImage(p.ciel(S, c.width, c.height), 0, 0); else if (S) { g.fillStyle = lin(g, 0, c.height, 0, 0, [S.c0, [0.4, S.c1], S.c2]); g.fillRect(0, 0, c.width, c.height); }
    g.scale(k, k); g.translate(DEB, 0); if (S && !p) { lueur(g, S.so[0], 340 - S.so[1], S.so[3] * 1.3, S.cp, 0.55); if (S.so[2]) rond(g, S.so[0], 340 - S.so[1], S.so[2], S.sc); }
    if (DECORS[nom]) { const d = toile(W * k, 340 * k), q = d.getContext("2d"); q.scale(k, k); DECORS[nom](q, 340, melange(nom.length * 13 + 5)); g.drawImage(d, 0, 0, 2, d.height, -DEB, 0, DEB + 0.5, 340); g.drawImage(d, d.width - 2, 0, 2, d.height, W - 0.5, 0, DEB + 0.5, 340); g.drawImage(d, 0, 0, W, 340); } return CIELS[nom] = c;
  }
  // Le lointain de chaque lieu, peint sur l'horizon (H0).
  const DECORS = {};
  const cote = (g, H0, L, c1, c2, h) => { g.fillStyle = lin(g, 0, H0 - h, 0, H0, [c1, c2]); g.beginPath(); g.moveTo(L[0][0], H0 + 2); L.forEach((p, i) => { if (!i) { g.lineTo(p[0], H0 - p[1]); return; } const a = L[i - 1]; for (let k = 1; k <= 8; k++) { const u = k / 8; g.lineTo(mel(a[0], p[0], u), H0 - mel(a[1], p[1], doux(u)) - Math.sin((a[0] + u * 40) * 0.9) * 1.1 * Math.sin(u * PI)); } }); g.lineTo(L[L.length - 1][0], H0 + 2); g.fill(); };
  const palmier = (g, x, y, h, c, inc) => { g.strokeStyle = c; g.lineCap = "round"; g.lineWidth = Math.max(0.8, h * 0.05); const X = x + inc * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + inc * h * 0.2, y - h * 0.6, X, y - h); g.stroke(); for (let i = 0; i < 8; i++) { const a = -PI * (0.02 + i / 7 * 0.96), l = h * (0.42 + 0.06 * (i % 3)); g.lineWidth = Math.max(0.6, h * 0.042); g.beginPath(); g.moveTo(X, y - h); g.quadraticCurveTo(X + Math.cos(a) * l * 0.7, y - h + Math.sin(a) * l * 0.75, X + Math.cos(a) * l, y - h + Math.sin(a) * l * 0.2 + l * 0.22); g.stroke(); } };
  const phare = (g, x, y, h, a, b) => { poly(g, [[x - h * 0.1, y], [x - h * 0.065, y - h * 0.8], [x + h * 0.065, y - h * 0.8], [x + h * 0.1, y]], a); g.fillStyle = b; for (const k of [0.16, 0.46]) g.fillRect(x - h * 0.092, y - h * (k + 0.15), h * 0.184, h * 0.13); g.fillRect(x - h * 0.09, y - h * 0.83, h * 0.18, h * 0.04); g.fillStyle = "#FFF3B8"; g.fillRect(x - h * 0.045, y - h * 0.94, h * 0.09, h * 0.11); poly(g, [[x - h * 0.07, y - h * 0.94], [x, y - h * 1.03], [x + h * 0.07, y - h * 0.94]], b); };
  const voilier = (g, x, y, h, c) => { poly(g, [[x, y - 2], [x, y - h], [x + h * 0.42, y - 3]], c); poly(g, [[x - 1.2, y - 3], [x - 1.2, y - h * 0.82], [x - h * 0.3, y - 3]], teinte(c, -0.1)); poly(g, [[x - h * 0.36, y - 2], [x + h * 0.46, y - 2], [x + h * 0.32, y + 2], [x - h * 0.24, y + 2]], "#5C3A66"); };
  const oiseaux = (g, L, c) => { g.strokeStyle = c; g.lineCap = "round"; for (const [x, y, r] of L) { g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(x - r, y - r * 0.24); g.quadraticCurveTo(x - r * 0.45, y - r * 0.55, x, y); g.quadraticCurveTo(x + r * 0.45, y - r * 0.55, x + r, y - r * 0.2); g.stroke(); } };
  Object.assign(DECORS, {
    matin(g, H0, a) { cote(g, H0, [[-10, 74], [40, 78], [96, 52], [150, 30], [210, 8], [240, 0]], "#AEB6C8", "#E3D2CC", 80); cote(g, H0, [[-10, 58], [30, 56], [70, 38], [120, 14], [150, 0]], "#8996A9", "#D2C4C4", 60); for (let i = 0; i < 17; i++) { const x = -4 + i * 6.4 + a() * 4, y = H0 - 58 + Math.pow(i / 17, 1.5) * 36, h = 11 + a() * 8; g.fillStyle = "#7C8A9E"; poly(g, [[x, y - h], [x + h * 0.26, y + 4], [x - h * 0.26, y + 4]], "#7C8A9E"); } g.fillStyle = lin(g, 0, H0 - 60, 0, H0, ["rgba(246,226,212,0)", "rgba(246,226,212,.75)"]); g.fillRect(0, H0 - 60, W, 62); oiseaux(g, [[214, H0 - 122, 7], [232, H0 - 130, 5.4], [196, H0 - 136, 4.6]], "#7886A0"); },
    plage(g, H0) { cote(g, H0, [[-10, 92], [44, 90], [70, 74], [92, 40], [112, 30], [128, 0]], "#CDBB9E", "#8FA892", 94); cote(g, H0, [[-10, 96], [40, 95], [68, 82], [80, 72], [58, 70], [-10, 66]], "#6FA05F", "#5E9058", 98); phare(g, 38, H0 - 90, 44, "#FFFFFF", "#D8402B"); cote(g, H0, [[262, 0], [292, 24], [330, 40], [372, 44]], "#9EC2D8", "#BFDBE6", 46); voilier(g, 168, H0 - 34, 26, "#FFFFFF"); voilier(g, 205, H0 - 36, 16, "#FFE3B8"); oiseaux(g, [[128, H0 - 150, 8], [150, H0 - 162, 6], [112, H0 - 170, 5]], "#5C7FA4"); },
    recif(g, H0) { cote(g, H0, [[150, 0], [196, 30], [232, 66], [256, 100], [270, 96], [300, 72], [338, 58], [374, 60]], "#6E9FBE", "#A9D2DC", 100); cote(g, H0, [[222, 0], [262, 34], [306, 54], [344, 46], [374, 52]], "#4E8E8C", "#8CC5B4", 56); cote(g, H0, [[-14, 48], [30, 50], [66, 38], [96, 0]], "#4B9A6B", "#E8DDB0", 52); for (const [x, y, h, i] of [[12, 44, 40, 0.16], [34, 46, 52, -0.12], [52, 40, 36, 0.22], [70, 32, 27, 0.1]]) palmier(g, x, H0 - y, h, "#2F6E54", i); },
    orage(g, H0, a) { for (let i = 0; i < 26; i++) { const x = -20 + i * 17 + a() * 12, l = 26 + a() * 34, o = 0.05 + 0.1 * a(); g.fillStyle = lin(g, 0, H0 - 150, 0, H0, ["rgba(52,62,76,0)", "rgba(52,62,76," + o + ")", "rgba(70,82,92," + o * 0.7 + ")"]); poly(g, [[x, H0 - 150], [x + l, H0 - 150], [x + l - 40, H0], [x - 44, H0]]); g.fill(); } cote(g, H0, [[-10, 78], [34, 82], [58, 62], [82, 30], [100, 0]], "#2E3947", "#4B5963", 84); phare(g, 30, H0 - 78, 42, "#AEB8BE", "#7E3A38"); lueur(g, 30, H0 - 78 - 37, 46, "#FFE9A6", 0.75); },
    lagon(g, H0) { cote(g, H0, [[196, 0], [236, 34], [270, 74], [292, 80], [322, 52], [374, 40]], "#A9BCCB", "#E6D9C6", 82); cote(g, H0, [[-14, 46], [40, 44], [104, 38], [132, 0]], "#6FA184", "#F0DCAE", 48); for (const [x, y, h, i] of [[10, 42, 46, 0.1], [30, 44, 34, -0.18], [92, 36, 42, 0.24], [106, 30, 26, 0.1]]) palmier(g, x, H0 - y, h, "#5B7F6C", i); for (const x of [48, 72]) { g.fillStyle = "#8A6A58"; g.fillRect(x - 9, H0 - 50, 2, 14); g.fillRect(x + 7, H0 - 50, 2, 14); g.fillStyle = "#C79A72"; g.fillRect(x - 10, H0 - 58, 20, 11); poly(g, [[x - 14, H0 - 57], [x, H0 - 72], [x + 14, H0 - 57]], "#7D5F55"); } },
    couchant(g, H0) { cote(g, H0, [[-10, 66], [28, 70], [62, 52], [96, 34], [128, 12], [148, 0]], "#6A4470", "#C4697A", 72); cote(g, H0, [[-10, 40], [24, 42], [56, 26], [84, 0]], "#3A2650", "#7E4766", 44); for (const [x, y, h, i] of [[8, 38, 44, 0.14], [22, 39, 32, -0.16], [36, 34, 26, 0.2]]) palmier(g, x, H0 - y, h, "#2E1D44", i); oiseaux(g, [[176, H0 - 112, 9], [198, H0 - 124, 7], [158, H0 - 128, 5.6], [214, H0 - 108, 5]], "#4A2E55"); },
    nuit(g, H0, a) { cote(g, H0, [[-10, 62], [40, 66], [88, 44], [140, 30], [196, 8], [220, 0]], "#0B1034", "#16204E", 68); for (let i = 0; i < 46; i++) { const x = a() * 150, y = H0 - 8 - a() * (50 - x * 0.24); lueur(g, x, y, 5, i % 3 ? "#FFD68A" : "#FFB0C8", 0.55); rond(g, x, y, 0.8, "#FFF4D2"); } },
    geante(g, H0, a) { cote(g, H0, [[-10, 122], [44, 126], [74, 112], [92, 82], [106, 40], [122, 0]], "#8D8A86", "#B9BFBE", 128); cote(g, H0, [[-10, 128], [42, 130], [72, 116], [60, 108], [-10, 106]], "#7C8F6A", "#71835F", 132); phare(g, 26, H0 - 122, 46, "#F2F2EE", "#C4463A"); for (let i = 0; i < 26; i++) { const x = 42 + a() * 30, y = H0 - 121 + Math.max(0, x - 54) * 0.6; g.fillStyle = ["#EC7739", "#B9A6F0", "#ECD567", "#E5B4D9", "#FFFFFF"][i % 5]; g.fillRect(x, y - 3.4, 1.5, 3.4); rond(g, x + 0.75, y - 4.2, 0.9, "#F1C9A5"); } oiseaux(g, [[146, H0 - 176, 7], [166, H0 - 188, 5]], "#6B8096"); },
    cristal(g, H0) { cote(g, H0, [[214, 0], [246, 40], [284, 70], [318, 76], [374, 58]], "#8CCAD6", "#CDEEEA", 78); cote(g, H0, [[-14, 40], [26, 40], [58, 30], [80, 0]], "#6CC0A0", "#F2F0CE", 42); palmier(g, 14, H0 - 38, 40, "#3F9A80", 0.18); palmier(g, 38, H0 - 34, 28, "#3F9A80", -0.12); },
    // Le bassin à vagues : une halle d'essai, ses fermes, ses projecteurs et la machine qui pousse l'eau.
    bassin(g, H0) {
      g.fillStyle = lin(g, 0, 0, 0, H0, ["#1C1650", "#4A3F9A", "#8C86CC"]); g.fillRect(0, 0, W, H0); for (let i = 0; i < 6; i++) { const x = 6 + i * 62; g.fillStyle = lin(g, 0, H0 - 206, 0, H0 - 84, ["#A8D8F6", "#EAF6FF"]); boite(g, x, H0 - 206, 50, 118, [25, 25, 2, 2]); g.fill(); g.strokeStyle = "#5C52A8"; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x + 25, H0 - 206); g.lineTo(x + 25, H0 - 88); g.moveTo(x, H0 - 146); g.lineTo(x + 50, H0 - 146); g.stroke(); }
      g.strokeStyle = "#2B2370"; g.lineWidth = 5; for (let i = 0; i < 3; i++) { const y = H0 - 222 - i * 40; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.lineWidth = 2; g.beginPath(); for (let x = -10; x < W; x += 24) { g.moveTo(x, y); g.lineTo(x + 12, y - 16); g.lineTo(x + 24, y); } g.moveTo(0, y - 16); g.lineTo(W, y - 16); g.stroke(); g.lineWidth = 5 - i; } for (let i = 0; i < 5; i++) { lueur(g, 36 + i * 74, H0 - 214, 34, "#FFF6DC", 0.8); boite(g, 26 + i * 74, H0 - 220, 20, 8, 3, "#FFFDF2"); }
      g.fillStyle = lin(g, 0, H0 - 84, 0, H0, ["#6D65B8", "#39318A"]); g.fillRect(0, H0 - 84, W, 86); for (let i = 0; i < 12; i++) { const x = i * 31; boite(g, x + 2, H0 - 74, 26, 60, 3, lin(g, x, 0, x + 28, 0, ["#8F98B8", "#E8ECF8", "#7F88AA"])); g.fillStyle = "#EC7739"; g.fillRect(x + 2, H0 - 72, 26, 5); g.fillStyle = "#26076D"; g.fillRect(x + 12, H0 - 60, 6, 40); }
      boite(g, 112, H0 - 122, 136, 30, 6, "#26076D"); mots(g, "BASSIN D'ESSAI N° 7", 180, H0 - 112, 11, "#ECD567"); mots(g, "HOULE CONFORME, 25 °C", 180, H0 - 99, 8.4, "#FFFBF2");
    },
  });

  /* ================= Le surfeur ================= */
  // Un squelette en mètres dans le repère de la planche : f vers l'avant, n au-dessus du pont, c du côté de la poitrine.
  const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], v3 = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)], scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long3 = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = long3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const tourner = (a, b, t) => [plus([a[0] * Math.cos(t), a[1] * Math.cos(t), a[2] * Math.cos(t)], b, Math.sin(t)), plus([b[0] * Math.cos(t), b[1] * Math.cos(t), b[2] * Math.cos(t)], a, -Math.sin(t))];
  function plier(A, Z, l1, l2, dir) { let d = plus(Z, A, -1), D = long3(d) || 0.001; const M = (l1 + l2) * 0.965; if (D > M) { Z = plus(A, d, M / D); d = plus(Z, A, -1); D = M; } d = d.map(x => x / D); const u = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)); return [plus(plus(A, d, u), unit(plus(dir, d, -scal(dir, d))), h), Z]; }
  // hh, hf, hc : bassin (haut, avant, côté) ; bf, bc : buste penché vers l'avant, vers la poitrine ; tw : épaules tournées ; pa, pr : pieds avant et arrière le long de la planche ;
  // ma, mr : mains avant et arrière [avant, haut, côté] depuis les épaules ; pl : à plat ventre ; as : assis ; rg : regard vers l'avant.
  const POSES = {
    glisse: { hh: 0.6, hf: -0.04, hc: 0.04, bf: 0.14, bc: 0.3, tw: 0.35, pa: 0.36, pr: -0.42, ma: [0.52, -0.02, 0.2], mr: [-0.5, 0.06, 0.12], rg: 0.75 },
    creux: { hh: 0.46, hf: -0.02, hc: 0.12, bf: 0.3, bc: 0.5, tw: 0.6, pa: 0.38, pr: -0.44, ma: [0.5, -0.12, 0.3], mr: [-0.42, 0.16, -0.05], rg: 0.8 },
    monte: { hh: 0.66, hf: -0.1, hc: -0.02, bf: 0.02, bc: 0.12, tw: 0.15, pa: 0.36, pr: -0.42, ma: [0.45, 0.24, 0.12], mr: [-0.45, 0.2, 0.18], rg: 0.7 },
    baisse: { hh: 0.34, hf: -0.1, hc: 0.06, bf: 0.55, bc: 0.42, tw: 0.5, pa: 0.4, pr: -0.42, ma: [0.5, -0.1, 0.02], mr: [-0.36, 0.02, -0.42], rg: 0.95 },
    vire: { hh: 0.48, hf: -0.12, hc: 0.02, bf: -0.1, bc: 0.45, tw: -0.75, pa: 0.38, pr: -0.44, ma: [0.12, 0.05, 0.56], mr: [-0.52, 0.3, 0.05], rg: -0.2 },
    saut: { hh: 0.36, hf: -0.02, hc: 0.08, bf: 0.25, bc: 0.62, tw: 0.1, pa: 0.34, pr: -0.36, ma: [0.38, 0.42, 0.2], mr: [-0.02, -0.54, 0.1], rg: 0.5 },
    etire: { hh: 0.42, hf: -0.14, hc: -0.1, bf: -0.34, bc: 0.34, tw: -0.35, pa: 0.34, pr: -0.36, ma: [0.16, -0.5, 0.16], mr: [-0.5, 0.52, 0.05], rg: 0.2 },
    nez: { hh: 0.84, hf: 0.62, hc: -0.02, bf: -0.16, bc: -0.04, tw: 0.3, pa: 0.86, pr: 0.68, ma: [0.5, 0.06, 0.12], mr: [-0.5, 0.1, 0.12], rg: 0.8 },
    marche: { hh: 0.78, hf: 0.25, hc: 0, bf: 0.05, bc: 0.05, tw: 0.3, pa: 0.52, pr: 0.05, ma: [0.4, 0.05, 0.2], mr: [-0.4, 0.05, 0.1], rg: 1 },
    joie: { hh: 0.74, hf: 0, hc: 0, bf: -0.08, bc: 0, tw: 0.2, pa: 0.34, pr: -0.36, ma: [0.3, 0.5, 0.1], mr: [-0.3, 0.52, 0.1], rg: 0.4 },
    bancal: { hh: 0.6, hf: -0.16, hc: -0.12, bf: -0.35, bc: -0.25, tw: 0.2, pa: 0.36, pr: -0.42, ma: [0.36, 0.5, 0.1], mr: [-0.55, 0.3, 0.2], rg: 0.4 },
    rame: { pl: 1 }, assis: { as: 1 },
  };
  const melPose = (a, b, u) => { if (u <= 0) return a; if (u >= 1) return b; const r = {}; for (const k in a) r[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mel(x, b[k][i], u)) : mel(a[k], b[k], u); return r; };
  const TRONC = 0.46, CUISSE = 0.42, TIBIA = 0.42, BRAS = 0.29, AVANT = 0.27;
  // R0 : { c, f, n, s } en mètres ; rend les articulations.
  function squelette(R0, p, t) {
    const { c, f, n } = R0, s = R0.s, J = { f, n, s }, au = (a, b, d) => plus(plus(plus(c, f, a), n, b), s, d);
    if (p.pl) { // à plat ventre, les bras rament
      J.h = au(-0.12, 0.17, 0); J.up = unit(plus(plus([0, 0, 0], f, 1), n, 0.3)); J.n0 = plus(J.h, J.up, TRONC); J.ax = s; J.ch = unit(plus(plus([0, 0, 0], n, -1), f, 0.3)); J.t = plus(plus(J.n0, f, 0.14), n, 0.17); J.fh = unit(plus(plus([0, 0, 0], f, 1), n, 0.1)); J.uh = n;
      for (const [k, q, d] of [["a", 1, 0], ["r", -1, PI]]) { const b = Math.sin(t * 2 * 3.1 + d) * 0.03; J["h" + k] = plus(J.h, s, q * 0.09); J["g" + k] = plus(plus(J["h" + k], f, -0.4), n, -0.05); J["p" + k] = plus(plus(J["g" + k], f, -0.36), n, 0.12 + b); J["o" + k] = plus(J["p" + k], f, -0.1); const e = J["e" + k] = plus(J.n0, s, q * 0.18), a = t * 6.2 + d, m = plus(plus(plus(e, f, 0.46 * Math.cos(a)), n, 0.3 * Math.sin(a) - 0.12), s, q * 0.2); [J["k" + k], J["m" + k]] = plier(e, m, BRAS, AVANT, plus(plus([0, 0, 0], n, 1), s, q * 0.5)); }
      return J;
    }
    if (p.as) { // assis à califourchon, les jambes dans l'eau
      J.h = au(-0.3, 0.16, 0); J.up = unit(plus(n, f, 0.08)); J.n0 = plus(J.h, J.up, TRONC); J.ax = s; J.ch = f; J.t = plus(J.n0, J.up, 0.235); J.fh = unit(plus(f, s, 0.9 * Math.sin(t * 0.7))); J.uh = n;
      for (const [k, q] of [["a", 1], ["r", -1]]) { J["h" + k] = plus(J.h, s, q * 0.1); J["g" + k] = plus(plus(plus(J["h" + k], f, 0.34), s, q * 0.18), n, -0.05); J["p" + k] = plus(plus(J["g" + k], n, -0.4), f, 0.04 * Math.sin(t * 2 + q)); J["o" + k] = plus(J["p" + k], f, 0.14); const e = J["e" + k] = plus(J.n0, s, q * 0.18); [J["k" + k], J["m" + k]] = plier(e, plus(plus(plus(J.h, f, 0.36), s, q * 0.2), n, 0.04), BRAS, AVANT, plus(plus([0, 0, 0], s, q), f, -0.5)); }
      return J;
    }
    J.h = au(p.hf, p.hh, p.hc); J.up = unit(plus(plus(n, f, p.bf), s, p.bc)); J.n0 = plus(J.h, J.up, TRONC); let ax = unit(plus(f, J.up, -scal(f, J.up))), ch = croix(ax, J.up); if (scal(ch, s) < 0) ch = ch.map(x => -x); [ax, ch] = tourner(ax, ch, -p.tw * 0.7); J.ax = ax; J.ch = ch; J.t = plus(plus(J.n0, J.up, 0.225), n, 0.03); J.uh = unit(plus(J.up, n, 0.8)); J.fh = unit(plus(f.map(x => x * p.rg), s, 1.05 - Math.abs(p.rg) * 0.7)); J.fh = unit(plus(J.fh, J.uh, -scal(J.fh, J.uh)));
    for (const [k, q, pied, m] of [["a", 1, p.pa, p.ma], ["r", -1, p.pr, p.mr]]) { const he = J["h" + k] = plus(J.h, ax, q * 0.09), ch0 = au(pied, 0.09, -0.03); [J["g" + k], J["p" + k]] = plier(he, ch0, CUISSE, TIBIA, plus(plus(plus([0, 0, 0], s, 1), f, q * 0.75), n, 0.25)); J["o" + k] = plus(plus(J["p" + k], s, 0.13), n, -0.045); const e = J["e" + k] = plus(J.n0, ax, q * 0.185); [J["k" + k], J["m" + k]] = plier(e, plus(plus(plus(e, f, m[0]), n, m[1]), s, m[2]), BRAS, AVANT, plus(plus(plus([0, 0, 0], n, -0.8), ax, q * 0.6), s, -0.5)); }
    return J;
  }
  const TENUES = { moi: { haut: O, bas: "#3A1D8C", peau: "#F1C9A5", coiffe: "#A9D6EE", logo: 1 }, gelule: { haut: "#D43F62", bas: "#FFF1E6", peau: "#C98F62", coiffe: "#FFF6EA", lettre: "G" } };
  function capsule(g, a, b, ra, rb) { const t = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); g.arc(a[0], a[1], Math.max(0.2, ra), t + PI / 2, t + PI * 1.5); g.arc(b[0], b[1], Math.max(0.2, rb), t - PI / 2, t + PI / 2); g.closePath(); }
  // Membres : un contour, puis un volume éclairé du côté de la lumière ; lu : { cote, bord } (liseré du contre-jour).
  function membres(g, lu, M) { g.fillStyle = N; for (const [a, b, ra, rb] of M) { capsule(g, a, b, ra + lu.trait, rb + lu.trait); g.fill(); } for (const [a, b, ra, rb, c] of M) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let nx = -dy / l, ny = dx / l; if (nx * lu.cote - ny * 0.7 < 0) { nx = -nx; ny = -ny; } const r = Math.max(ra, rb), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, q = g.createLinearGradient(mx + nx * r, my + ny * r, mx - nx * r, my - ny * r); q.addColorStop(0, lu.bord ? teinteVers(c, lu.bord, 0.75) : teinte(c, 0.42)); q.addColorStop(lu.bord ? 0.22 : 0.35, c); q.addColorStop(1, teinte(c, -0.36)); g.fillStyle = q; capsule(g, a, b, ra, rb); g.fill(); } }
  let LOGO = null; const logoOk = () => LOGO && LOGO.complete && LOGO.naturalWidth > 0;
  // La planche : une plaquette de comprimés géante, alvéoles et logo sur le pont, feuille d'aluminium dessous. l : longueur (m).
  function planche(g, PT, R0, l, col, lu) {
    const { c, f, n, s } = R0, la = l > 2.2 ? 0.29 : 0.255, bord = [], sous = [], K = 26, forme = u => la * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.5 : 4.4)), 0.62), pos = (u, w, h) => plus(plus(plus(c, f, u * l / 2), s, w), n, h + 0.02 + 0.11 * Math.pow(Math.max(0, u), 3.2) + 0.03 * Math.pow(Math.max(0, -u), 4));
    for (let i = 0; i <= K; i++) { const u = Math.cos(PI * i / K); bord.push(pos(u, forme(u), 0)); sous.push(pos(u, forme(u) * 0.93, -0.06)); } for (let i = K - 1; i > 0; i--) { const u = Math.cos(PI * i / K); bord.push(pos(u, -forme(u), 0)); sous.push(pos(u, -forme(u) * 0.93, -0.06)); }
    const A = bord.map(PT), D = sous.map(PT), aire = L => { let a = 0; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; }, pc = PT(c), dessus = aire(A) * (scal(croix(f, s), n) > 0 ? -1 : 1) > 0, F0 = dessus ? A : D, E0 = dessus ? D : A; if (A.some(p => p[2] < 2)) return;
    const contour = L => { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }; g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = 2 * lu.trait + 0.6; for (const L of [E0, F0]) { contour(L); g.stroke(); } contour(E0); g.fillStyle = col("#8E86C4"); g.fill(); g.strokeStyle = col("#8E86C4"); g.lineWidth = 0.8; g.stroke();
    const P1 = PT(pos(0.9, 0, 0)), P2 = PT(pos(-0.9, 0, 0)); contour(F0); g.fillStyle = dessus ? lin(g, P1[0], P1[1], P2[0], P2[1], [col("#FFFFFF"), [0.3, col("#D9E2F2")], [0.5, col("#FFFFFF")], [0.72, col("#C2CDE4")], col("#F2F5FC")]) : lin(g, P1[0], P1[1], P2[0], P2[1], [col("#C9CFE0"), col("#8D96B4"), col("#DCE1EE")]); g.fill();
    if (dessus) {
      g.save(); contour(F0); g.clip(); const cer = (u, w, r, h) => { const L = []; for (let i = 0; i < 12; i++) { const a = i * PI / 6; L.push(PT(pos(u + Math.cos(a) * r / (l / 2), w + Math.sin(a) * r, h))); } return L; }, nb = l > 2.2 ? 8 : 6;
      for (let i = 0; i < nb; i++) { const u = mel(-0.82, 0.8, i / (nb - 1)); if (Math.abs(u) < (l > 2.2 ? 0.16 : 0.2)) continue; for (const q of [-1, 1]) { const w = q * Math.min(0.115, forme(u) * 0.5), r = Math.min(0.062, forme(u) * 0.4); if (r < 0.02) continue; const b = col((i + (q > 0 ? 1 : 0)) % 2 ? "#EC7739" : "#7B5BE0"); contour(cer(u, w - 0.006, r * 1.12, 0)); g.fillStyle = "rgba(60,50,120,.35)"; g.fill(); const Q = cer(u, w, r, 0.012), m = PT(pos(u, w, 0.02)), R1 = Math.hypot(Q[0][0] - m[0], Q[0][1] - m[1]) + 0.5; contour(Q); const gr = g.createRadialGradient(m[0] - R1 * 0.3, m[1] - R1 * 0.4, 0, m[0], m[1], R1 * 1.2); gr.addColorStop(0, teinte(b, 0.7)); gr.addColorStop(0.5, b); gr.addColorStop(1, teinte(b, -0.3)); g.fillStyle = gr; g.fill(); } }
      const a = PT(pos(0, 0, 0.005)), b = PT(plus(pos(0, 0, 0.005), f, 0.1)), d = PT(plus(pos(0, 0, 0.005), s, 0.1)), r = 2.1; g.transform((b[0] - a[0]), (b[1] - a[1]), (d[0] - a[0]), (d[1] - a[1]), a[0], a[1]); rond(g, 0, 0, r, "#FFFBF2"); g.lineWidth = 0.12; g.strokeStyle = N; g.stroke(); if (logoOk()) g.drawImage(LOGO, -r * 0.96, -r * 0.96, r * 1.92, r * 1.92); else mots(g, "P", 0, 0.1, 2.6, N); g.restore();
    } else { for (const q of [-0.13, 0, 0.13]) { const a = PT(pos(-0.72, q, -0.05)), b = PT(pos(-0.9, q, -0.06)), d = PT(plus(pos(-0.92, q, -0.05), n, -0.15)); poly(g, [a, b, d], N); } }
    if (lu.bord) { g.strokeStyle = voile(lu.bord, 0.85); g.lineWidth = 1.1; contour(F0); g.stroke(); }
    return pc;
  }
  // Peindre le surfeur : R0 en mètres, p sa pose, PT la projection (abscisse, ordonnée, pixels par mètre, profondeur).
  function surfeur(g, PT, R0, p, T, lu, t, o) {
    o = o || {}; const J = squelette(R0, p, t), X = {}, col = lu.col; for (const k of ["h", "n0", "t", "ha", "hr", "ga", "gr", "pa", "pr", "oa", "or", "ea", "er", "ka", "kr", "ma", "mr"]) X[k] = PT(J[k]); const S = X.h[2]; if (!(S > 4)) return X; const M0 = lu, R1 = [], prof = (...L) => L.reduce((a, k) => a + X[k][3], 0) / L.length, bas = col(T.bas), haut = col(T.haut), peau = col(T.peau);
    if (o.seul === "eau") { for (const k of ["a", "r"]) membres(g, M0, [[X["p" + k], X["o" + k], 0.05 * S, 0.036 * S, peau], [X["g" + k], X["p" + k], 0.066 * S, 0.044 * S, bas]]); return X; }
    for (const k of ["a", "r"]) { R1.push([prof("h" + k, "g" + k, "p" + k), () => membres(g, M0, (o.seul ? [] : [[X["p" + k], X["o" + k], 0.05 * S, 0.036 * S, peau], [X["g" + k], X["p" + k], 0.066 * S, 0.044 * S, bas]]).concat([[X["h" + k], X["g" + k], 0.092 * S, 0.068 * S, bas]]))]); R1.push([prof("e" + k, "k" + k, "m" + k), () => membres(g, M0, [[X["m" + k], X["m" + k], 0.046 * S, 0.046 * S, peau], [X["k" + k], X["m" + k], 0.045 * S, 0.035 * S, bas], [X["e" + k], X["k" + k], 0.06 * S, 0.046 * S, haut]])]); }
    R1.push([prof("h", "n0"), () => {
      const L = [X.ea, X.er, X.hr, X.ha], w = 0.075 * S, tr = l => { g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.lineWidth = l; }; g.lineJoin = "round"; tr(2 * w + 2 * lu.trait); g.strokeStyle = g.fillStyle = N; g.stroke(); g.fill(); const cx = (X.n0[0] + X.h[0]) / 2, cy = (X.n0[1] + X.h[1]) / 2, r = 0.27 * S, q = lin(g, cx + lu.cote * r, cy - r * 0.6, cx - lu.cote * r, cy + r * 0.5, [lu.bord ? teinteVers(haut, lu.bord, 0.65) : teinte(haut, 0.38), [0.34, haut], teinte(haut, -0.36)]); tr(2 * w); g.strokeStyle = g.fillStyle = q; g.stroke(); g.fill();
      g.lineCap = "round"; g.strokeStyle = bas; g.lineWidth = 0.18 * S; g.beginPath(); g.moveTo(X.ha[0], X.ha[1]); g.lineTo(X.hr[0], X.hr[1]); g.stroke(); const m = v3(J.h, J.n0, 0.62), a = PT(m), b = PT(plus(m, J.ax, 0.1)), d = PT(plus(m, J.up, -0.1)), k = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / (S * S * 0.01), sgn = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0 ? -1 : 1; if (k > 0.24 && S > 26) { g.save(); g.transform((b[0] - a[0]) * sgn, (b[1] - a[1]) * sgn, d[0] - a[0], d[1] - a[1], a[0], a[1]); const r1 = 1.08; rond(g, 0, 0, r1 * 1.05, "#FFFBF2"); if (T.logo && logoOk()) g.drawImage(LOGO, -r1, -r1, 2 * r1, 2 * r1); else mots(g, T.logo ? "P" : T.lettre, 0, 0.08, 1.5, N); g.restore(); } }]);
    R1.push([X.t[3] - 0.04, () => {
      membres(g, M0, [[X.n0, X.t, 0.052 * S, 0.05 * S, peau]]); const r = 0.125 * S, q = X.t, e1 = PT(plus(J.t, J.uh, 0.1)), an = Math.atan2(e1[0] - q[0], -(e1[1] - q[1])), vers = unit([lu.oeil[0] - J.t[0] * 1, lu.oeil[1] - J.t[1], lu.oeil[2] - J.t[2]]), dr = lu.droite, vx = scal(J.fh, dr), fz = scal(J.fh, vers); g.save(); g.translate(q[0], q[1]); g.rotate(an);
      rond(g, 0, 0, r + lu.trait, N); const h = g.createRadialGradient(lu.cote * r * 0.45, -r * 0.4, r * 0.1, 0, 0, r * 1.25); h.addColorStop(0, teinte(peau, 0.32)); h.addColorStop(0.55, peau); h.addColorStop(1, teinte(peau, -0.3)); rond(g, 0, 0, r, h);
      if (fz > -0.4 && S > 20) { const dx = vx * r * 0.6, bo = o.mine; for (const c of [-1, 1]) { const x = dx + c * r * 0.36 * Math.max(0.3, Math.min(1, fz + 0.3)); if (Math.abs(x) > r * 0.93) continue; if (bo === "ko") { g.strokeStyle = N; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(x - r * 0.13, -r * 0.1); g.lineTo(x + r * 0.13, r * 0.16); g.moveTo(x + r * 0.13, -r * 0.1); g.lineTo(x - r * 0.13, r * 0.16); g.stroke(); } else { ell(g, x, r * 0.04, r * (bo === "oh" ? 0.21 : 0.16), r * (bo === "oh" ? 0.24 : 0.18), "#FFFFFF"); rond(g, x + vx * r * 0.06, r * 0.06, r * 0.1, N); } } g.strokeStyle = N; g.lineWidth = r * 0.12; g.lineCap = "round"; g.beginPath(); if (bo === "oh" || bo === "ko") { ell(g, dx, r * 0.55, r * 0.15, r * 0.19, "#7A1F2E"); } else { g.arc(dx, r * 0.36, r * 0.27, 0.35, PI - 0.35); g.stroke(); } }
      // La charlotte étanche.
      if (o.nu) { g.strokeStyle = col("#6B3A1E"); g.lineWidth = r * 0.3; g.lineCap = "round"; g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(i * r * 0.36, -r * 0.72); g.lineTo(i * r * 0.62, -r * (1.3 + 0.12 * Math.sin(t * 7 + i))); } g.stroke(); } else { const cc = col(T.coiffe); g.fillStyle = N; g.beginPath(); g.ellipse(0, -r * 0.34, r * 1.1 + lu.trait, r * 0.86 + lu.trait, 0, PI, 0); g.quadraticCurveTo(0, r * 0.02, -r * 1.1 - lu.trait, -r * 0.34); g.fill(); const q1 = g.createRadialGradient(lu.cote * r * 0.4, -r, r * 0.1, 0, -r * 0.5, r * 1.3); q1.addColorStop(0, lu.bord || teinte(cc, 0.75)); q1.addColorStop(0.45, cc); q1.addColorStop(1, teinte(cc, -0.34)); g.fillStyle = q1; g.beginPath(); g.ellipse(0, -r * 0.34, r * 1.1, r * 0.86, 0, PI, 0); g.quadraticCurveTo(0, -r * 0.04, -r * 1.1, -r * 0.34); g.fill(); if (S > 40) { g.strokeStyle = "rgba(38,7,109,.28)"; g.lineWidth = r * 0.06; g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(i * r * 0.42, -r * 0.28); g.quadraticCurveTo(i * r * 0.46, -r * 0.75, i * r * 0.18, -r * 1.12); } g.stroke(); } }
      g.restore(); }]);
    R1.sort((a, b) => b[0] - a[0]); for (const q of R1) q[1](); return X;
  }

  /* ================= Une partie ================= */
  const DITS = ["Rincé, essoré, libéré", "Programme coton, 60 degrés", "Lavage à grande eau : conforme"];
  const hasard = L => L[Math.floor(Math.random() * L.length)];
  const NUAGES = {};   // les paquets d'écume, teintés par lieu : une boule calculée grain à grain
  function mousses(nom) {
    if (NUAGES[nom]) return NUAGES[nom]; const E = LIEUX[nom].eau, a = hex(E.ecume), b = hex(E.ombre), L = [], n = 96, al = melange(41), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = al(); const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let p = x - i, q = y - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const w = (m, l) => T[((m & 63) + ((l & 63) << 6)) & 4095]; return mel(mel(w(i, j), w(i + 1, j), p), mel(w(i, j + 1), w(i + 1, j + 1), p), q); }, fb = (x, y) => v(x, y) * 0.5 + v(x * 2.1 + 5, y * 2.1) * 0.27 + v(x * 4.3, y * 4.3 + 9) * 0.15 + v(x * 9, y * 9 + 3) * 0.08;
    for (let k = 0; k < 5; k++) { const c = toile(n, n), g = c.getContext("2d"), im = g.createImageData(n, n), D = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.hypot(x, y), f = fb(i * 0.085 + k * 11, j * 0.085 + k * 7), h = 0.98 - r - (1 - f) * 0.7 + 0.14, dou = (x0, y0) => v(x0, y0) * 0.7 + v(x0 * 2.1 + 5, y0 * 2.1) * 0.3, l = borne(0.74 - y * 0.42 + (dou(i * 0.075 + k * 11, j * 0.075 + k * 7) - dou((i + 5) * 0.075 + k * 11, (j + 6) * 0.075 + k * 7)) * 1.5 + (f - 0.5) * 0.5, 0, 1), q = (j * n + i) * 4; for (let z = 0; z < 3; z++) D[q + z] = mel(b[z], a[z], l); D[q + 3] = 255 * doux(h / 0.3); } g.putImageData(im, 0, 0); L.push(c); }
    const br = toile(64, 64), g = br.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, voile(E.ecume, 0.5)); q.addColorStop(0.5, voile(E.ecume, 0.17)); q.addColorStop(1, voile(E.ecume, 0)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return NUAGES[nom] = { L, br };
  }

  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), mem = opt.memoire || {}, s = creer(opt.niveau, opt.elan, mem.surfRetards = mem.surfRetards || []), T = s.T, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)");
    if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } cv.style.touchAction = "none"; if (opt.espion) opt.espion(s);
    cv.setAttribute("aria-label", "Le surf du tube à essai. " + T.titre + ". " + T.objectif + ". Des figures s'annoncent une à une : faites les gestes quand l'anneau se ferme. Flèches : glisser. Relâcher la flèche : lever. Espace : poser ou toucher.");
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, avant = performance.now(), msg = null, gloire = -9, secousse = 0, lent = 0, eco = false, ech = 1, nom = s.lieu, LI = LIEUX[nom], comment = "", gain = null, souffle = -9, eclat = -9, jour = -9, phasePrec = "", tamis = 0;
    const HM = T.haut, U0 = CAM.taille * Math.pow(2.4 / HM, 0.32), VIS = 5.4 / Math.pow(HM, 0.8), LENT = Math.pow(2.3 / HM, 0.4);   // U0 : un mètre de surfeur, en hauteurs de vague
    const h1 = melange(9), grains = []; for (let i = 0; i < 60; i++) grains.push([h1(), h1(), h1(), h1()]);
    const gouttes = [], trace = [], bouffees = [], vitre = []; let allure = 0, potVu = 0, moy = 0.016, tAdapte = 0, compteCalme = 0, echMax = 1, bat = -9, gronde = -9, chaine = 0, fiche = null, compte = 0, tCompte = -9, dtVu = 0, tEau = 0, coulee = 1, image = 0; const nappes = [], ondes = [], filet = []; const scene = { def: 3, am: 0.12, recul: 2.6, cr: 0.2, q: 0.55, v: -0.12, phi: 0, x: [0, 0, 0], lisse: 0 };

    /* --- La caméra : en recul devant l'épaule, tournée vers le déferlement ; elle garde toujours le surfeur entier dans le cadre --- */
    const cam = { tx: 0.4, tz: 0.6, D: CAM.D, cy: CAM.oeil, al: AL, hy: HY, F: FO, z: 1, pres: 0, pen: 0 }, vise = Object.assign({}, cam), elan = {}, K = { F: FO, cx: CX, hy: HY, D: 2, sa: 0, ca: 1, x: 0, y: 0, z: 0, ps: 0, pc: 1 };
    const cadrer = () => { K.ps = Math.sin(cam.pen); K.pc = Math.cos(cam.pen); K.sa = Math.sin(cam.al); K.ca = Math.cos(cam.al); K.D = cam.D; K.F = cam.F * cam.z; K.hy = cam.hy; K.x = cam.tx + K.sa * (cam.D + cam.pres); K.y = cam.cy; K.z = cam.tz + K.ca * (cam.D + cam.pres); };
    // Suivi par ressort amorti : ni à-coup ni saut d'un plan à l'autre.
    const suivreCam = (dt, w) => { let r = dt; while (r > 1e-6) { const h = Math.min(r, 1 / 90); r -= h; for (const k in vise) { if (k === "z" || k === "pres") continue; const v = elan[k] || 0, a = (vise[k] - cam[k]) * w * w - 2 * w * v; elan[k] = v + a * h; cam[k] += elan[k] * h; } } };
    const P3 = p => { const dx = p[0] - K.x, dy = p[1] - K.y, dz = p[2] - K.z, w = Math.max(0.08, -dx * K.sa - dz * K.ca); const x = K.cx + K.F * (dx * K.ca - dz * K.sa) / w - PIV[0], y = K.hy - K.F * dy / w - PIV[1]; return [PIV[0] + x * K.pc - y * K.ps, PIV[1] + y * K.pc + x * K.ps, K.F / w, w]; };

    // Une trajectoire sans arrêt : une courbe qui passe par les clés [instant, valeur], à vitesse continue, sans jamais les dépasser.
    const courbe = (u, C) => { u = borne(u, C[0][0], C[C.length - 1][0]); let i = 0; while (i < C.length - 2 && u > C[i + 1][0]) i++; const a = C[i], b = C[i + 1], h = b[0] - a[0], x = (u - a[0]) / h, pe = k => (C[k + 1][1] - C[k][1]) / (C[k + 1][0] - C[k][0]), p = k => k < 1 ? pe(0) * 0.6 : k > C.length - 2 || pe(k - 1) * pe(k) <= 0 ? 0 : (C[k + 1][1] - C[k - 1][1]) / (C[k + 1][0] - C[k - 1][0]), x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * h * p(i) + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * h * p(i + 1); };
    // Le corps suit sa pose par ressorts : il accompagne, dépasse un peu et revient ; jamais de pose changée d'une image à l'autre.
    const PLAT = Object.keys(POSES.glisse), corpsR = { x: null, v: {} }; const assouplir = (p, dt, j) => {
      if (p.pl || p.as || !dt) { if (p.pl || p.as) corpsR.x = null; return p; } const C = []; for (const k of PLAT) Array.isArray(p[k]) ? C.push(...p[k]) : C.push(p[k]); if (!corpsR.x || corpsR.j !== j) { corpsR.x = C.slice(); corpsR.v = C.map(() => 0); corpsR.j = j; }
      const X = corpsR.x, V = corpsR.v, w = 19, z = 0.74; let r = dt; while (r > 1e-6) { const h = Math.min(r, 1 / 120); r -= h; for (let i = 0; i < C.length; i++) { V[i] += ((C[i] - X[i]) * w * w - 2 * z * w * V[i]) * h; X[i] += V[i] * h; } }
      const q = {}; let i = 0; for (const k of PLAT) q[k] = Array.isArray(p[k]) ? [X[i++], X[i++], X[i++]] : X[i++]; return q;
    };

    /* --- L'état de la vague et du surfeur, vus par le dessin --- */
    const M = { cr: 0, def: 0, t: 0, houle: 1, lever: 1, recul: 0, ferme: 0, sx: 0, sy: 0.4, feu: 0 }, O2 = {}, pt = [0, 0];
    function lieu3(x, v) { const xr = x + M.recul, o = coupe(xr, M.cr, x + M.def, O2); if (M.lever < 1.3) { o.h *= M.lever; o.y2 *= M.lever; } if (v < 0) return [x, 0.018 * M.houle * bosse((x + M.def) * 0.5, (o.z0 - v * 3) * 0.35 + M.t * 0.35), o.z0 - v * 3]; if (v > 1) { const u = v - 1; return [x, mel(o.h, 0.1, doux(u * 1.6)), o.z3 - u * 1.6]; } place3(o, v, pt); return [x, pt[0], pt[1]]; }
    // Le repère de la planche posée sur la vague, cap phi (0 : le long de la vague, positif : vers la lèvre).
    function repere(x, v, phi, haut, gite) {
      const a = lieu3(x, borne(v, -0.9, 1)), e = 0.03, b = lieu3(x + 0.05, borne(v, -0.9, 1)), c1 = lieu3(x, borne(v + e, -0.9, 1)), c2 = lieu3(x, borne(v - e, -0.9, 1)), tx = unit(plus(b, a, -1)); let tv = unit(plus(c1, c2, -1)); if (v < 0) tv = [0, 0, -1]; tv = unit(plus(tv, tx, -scal(tv, tx))); const n = croix(tx, tv); const nb = unit(plus(n, [0, 1, 0], (gite === undefined ? 0.12 : gite) + 1.3 * Math.max(0, 0.3 - n[1]))), t2 = unit(plus(tx, nb, -scal(tx, nb))), m2 = croix(nb, t2), f2 = unit(plus(t2.map(q => q * Math.cos(phi)), m2, Math.sin(phi))), c = croix(f2, nb); /* le cap tourne dans le plan du pont : aucun retournement, même planche à la verticale */ const p = plus(a, [0, 1, 0], haut || 0); return { c: p, f: f2, n: nb, s: c };
    }
    // La planche et le corps à leur place : la tête reste vers le ciel, sauf en plein salto, où tout tourne autour du ventre.
    function tenue(r) {
      const R = repere(r.q, r.v, r.phi, r.haut, r.gite), w = (r.pose.pl || r.pose.as ? 0.6 : 0.85) * (1 - (r.droit || 0)); if (r.salto) { const n0 = R.n, [f, n] = tourner(R.f, R.n, -r.salto); R.f = f; R.n = n; R.c = plus(plus(R.c, n0, 0.62 * U0), n, -0.62 * U0); }
      const nc = unit(plus(R.n, [0, 1, 0], w)); return { R, RS: { c: [0, 0, 0], f: unit(plus(R.f, nc, -scal(R.f, nc))), n: nc, s: unit(plus(R.s, nc, -scal(R.s, nc))) } };
    }
    const POT_H = [0, 0.86, 1, 1.13], hauteur = (pot, m) => POT_H[pot] * (m ? 1.13 : 1);
    // Où est le surfeur, comment se tient-il : pour la partie en cours ou pour la démonstration.
    function etat(j, dt) {
      const D = j.ride, avance = Math.min(PAS, j.acc || 0) * (j.phase === "glisse" ? 1 : 0), r = { v: scene.v, q: scene.q, phi: 0, pose: POSES.glisse, haut: 0, gite: 0.12, roule: 0, mine: "", planche: 1, corps: 1, nu: false }, ph = j.phase;
      if (ph === "serie") { const e = j.tp - arrivee(j, j.iv), u = marche(-1.05, 0, e) * (j.iv < j.vagues.length ? 1 : 0); r.q = 0.62; r.v = mel(-0.12, 0.86, u * u); r.phi = -PI / 2 + 0.55; r.pose = e > -1.15 ? POSES.rame : POSES.assis; r.gite = 0.5; r.leve = Math.max(0.12, marche(-1.6, -0.1, e)) * hauteur((j.vagues[Math.min(j.iv, j.vagues.length - 1)] || { pot: 2 }).pot, j.monstre); r.recul = 2.6; r.cr = 0.15; return r; }
      if (!D || ph === "bilan" || ph === "rival" || ph === "fin") { r.leve = 0.12; r.recul = 2.6; r.cr = 0.1; r.q = 0.62; r.v = -0.12; r.phi = -PI / 2 + 0.55; const ko = D && D.fin === "chute"; r.pose = ko ? POSES.assis : POSES.assis; r.gite = 0.5; r.nu = ko; if (D && D.fin !== "chute" && ph === "bilan") r.salue = 1; if (ph === "fin" && j.reussi) r.salue = 1; return r; }
      r.leve = hauteur(D.pot, D.monstre); r.recul = D.t < 0.9 && !D.chutes ? Math.max(0, 1.5 * (1 - j.tp / 0.9)) * (ph === "glisse" ? 1 : 0) : 0; r.cr = D.cr; r.q = D.q; r.v = borne(D.v + (D.fig ? 0 : D.vv * avance), 0, 1); const pente = Math.atan2(D.vv * 1.5, 1.35 * D.S);
      if (ph === "glisse") {
        if (D.fig) {
          const f = D.fig, u = borne((f.t + avance) / f.d, 0, 1), k = f.k; r.fig = f; if (f.phi0 === undefined) f.phi0 = borne(Math.atan2(Math.sin(scene.phi), Math.cos(scene.phi)), -1.2, 1.25); const p0 = f.phi0, V = [0.12, 0.52];
          if (k === "pipette") { r.phi = courbe(u, [[0, p0], [0.2, 0.95], [0.5, -1.15], [0.72, -1.05], [1, -0.55]]); r.v = courbe(u, [[0, 1], [0.35, 1], [0.75, 0.68], [1, 0.52]]); r.pose = u < 0.6 ? POSES.vire : POSES.creux; r.gite = 0.12 - 0.24 * Math.sin(u * PI); }
          else if (k === "capsule") { r.phi = courbe(u, [[0, p0], [0.16, 1.35], [0.5, PI * 1.3], [0.74, PI * 1.72], [1, PI * 1.84]]); r.v = courbe(u, [[0, 1], [0.4, 1], [0.8, 0.62], [1, 0.52]]); r.pose = u < 0.58 ? POSES.vire : POSES.creux; r.haut = 0.1 * Math.sin(u * PI) * Math.sin(u * PI); r.gite = 0.12 - 0.2 * Math.sin(u * PI); }
          else if (k === "retour") { r.phi = courbe(u, [[0, p0], [0.16, 0.2], [0.38, -1.7], [0.56, -2.85], [0.7, -2.5], [0.88, -0.9], [1, -0.4]]); r.v = courbe(u, [[0, 0.5], [0.3, 0.78], [0.62, 0.7], [1, 0.52]]); r.pose = u < 0.42 || u > 0.58 && u < 0.8 ? POSES.vire : POSES.creux; r.gite = 0.12 - 0.22 * Math.abs(Math.sin(u * PI * 2)); }
          else if (k === "suspension") { r.phi = courbe(u, [[0, p0], [0.25, 0.2], [0.7, -0.15], [1, -0.6]]); r.v = courbe(u, [[0, 1], [0.6, 1], [1, 0.52]]); r.haut = -0.02 * Math.sin(u * PI); r.pose = u > 0.15 && u < 0.72 ? POSES.baisse : POSES.creux; r.gite = 0.4; }
          else {
            // La voltige : une vraie parabole, un tour complet, et la tête en bas quand la planche est partie assez vite.
            r.v = courbe(u, [[0, 1], [0.45, 0.98], [0.85, 0.62], [1, 0.52]]); r.haut = (0.4 + 0.62 * f.h) * 4 * u * (1 - u); r.phi = courbe(u, [[0, p0], [0.14, 1.05], [0.5, 0.25], [1, -0.55]]) - (k === "centrifugeuse" ? 2 * PI * marche(0.1, 0.9, u) : 0); r.gite = 0.12 + 0.55 * Math.sin(u * PI); r.air = 1; r.mine = u < 0.8 ? "joie" : ""; r.pose = u < 0.1 ? POSES.monte : u < 0.7 ? k === "effervescent" && u > 0.3 ? POSES.etire : POSES.saut : POSES.creux;
            if (k === "centrifugeuse" && f.h > 0.41 && !calme) { r.salto = 2 * PI * marche(0.12, 0.84, u); r.droit = doux(u * 7) * doux((1 - u) * 6); } else r.salto = 0;
          }
          r.v = mel(f.v0, r.v, doux((f.t + avance) / 0.16));
        } else if (D.tube) { r.pose = POSES.baisse; r.phi = pente * 0.5 + 0.03; const e = doux(D.tube.t / 0.5); r.q = mel(D.q, -0.5 - 0.42 * borne(-D.q / REG.tube, 0, 1), e); r.v = r.v + 0.13 * e; }
        else if (D.nez) { const u = doux(D.nez.t / 0.7); r.pose = melPose(melPose(POSES.glisse, POSES.marche, doux(u * 2)), POSES.nez, doux(u * 2 - 1)); r.pose = Object.assign({}, r.pose, { bc: r.pose.bc + D.bal * 0.55 * u, hc: r.pose.hc + D.bal * 0.12 * u, ma: [r.pose.ma[0], r.pose.ma[1] - D.bal * 0.35 * u, r.pose.ma[2]], mr: [r.pose.mr[0], r.pose.mr[1] + D.bal * 0.35 * u, r.pose.mr[2]] }); r.phi = 0.04; r.mine = Math.abs(D.bal) > 0.62 ? "oh" : ""; }
        else { let p = melPose(POSES.glisse, POSES.creux, borne(-D.vv * 1.3 + 0.6 * marche(0.36, 0.14, D.v), 0, 1)); p = melPose(p, POSES.monte, borne(D.vv * 1.1, 0, 1)); p = melPose(p, POSES.baisse, D.baisse); if (j.tp < 0.3) p = melPose(POSES.rame.pl ? Object.assign({}, POSES.baisse, { hh: 0.24 }) : p, p, doux(j.tp / 0.3)); if (D.secoue > 0 || D.mou > 0.15) p = melPose(p, POSES.bancal, borne(Math.max(D.secoue * 1.6, D.mou * 1.3), 0, 0.85) * (0.6 + 0.4 * Math.sin(tv * 17))); r.pose = p; r.phi = borne(pente, -1.05, 1.1); r.mine = D.secoue > 0.1 || D.mou > 0.25 ? "oh" : ""; if (D.mou > 0) r.haut = 0.03 * Math.sin(tv * 15); }
      } else if (ph === "sortie") { const u = j.tp * 2.1; r.v = mel(D.v, -0.12, doux(u / 1.2)); r.phi = mel(0, -0.7, doux(u)); r.pose = melPose(POSES.glisse, POSES.joie, doux((u - 0.3) * 2.5)); r.leve = hauteur(D.pot, D.monstre) * mel(1, 0.2, doux((u - 0.25) / 0.9)); r.mine = "joie"; r.q = mel(D.q, 0.62, doux(u / 1.2)); r.recul = 2.6 * doux(u); }
      else if (ph === "chute") {
        const re = D.remonte, u = j.tp * (re ? 2.1 : 1.75); r.tombe = u; if (!re) { r.leve = hauteur(D.pot, D.monstre) * mel(1, 0.15, doux((u - 0.6) / 0.9)); r.recul = 2 * doux((u - 0.7) / 0.9); r.cr = D.cr * (1 - doux(u)); } r.mine = u < 1.5 ? "oh" : "ko"; r.nu = u > 0.9; if (u < 0.75) { r.v = D.v; r.haut = 0.5 * Math.sin(u / 0.75 * PI) + 0.05; r.phi = u * 8; r.gite = 0.6; r.pose = Object.assign({}, POSES.saut, { hh: 0.5 + 0.2 * Math.sin(u * 20), ma: [0.4 * Math.sin(u * 13), 0.55, 0.3 * Math.cos(u * 11)], mr: [-0.4, 0.5 * Math.cos(u * 15), 0.2], pa: 0.3 + 0.2 * Math.sin(u * 17), pr: -0.3 }); r.planche = 0; r.libre = 1; } else { r.corps = u > 1.35 ? 2 : 0; r.planche = 0; r.libre = 2; r.v = -0.12; r.q = 0.62; }
      } return r;
    }

    /* --- Écume, embruns, éclaboussures, sillage --- */
    function gicler(p, n, f, dir, large) { if (eco) n *= 0.5; if (calme) n *= 0.5; for (let i = 0; i < n; i++) { const a = Math.random(), v = f * (0.35 + 0.9 * Math.random()); gouttes.push({ x: p[0] + M.def + (Math.random() - 0.5) * 0.1, y: p[1] + 0.02, z: p[2] + (Math.random() - 0.5) * 0.08, vx: dir[0] * v + (Math.random() - 0.5) * large, vy: dir[1] * v + Math.random() * large * 0.8, vz: dir[2] * v + (Math.random() - 0.5) * large, r: 0.005 + 0.013 * a * a, t: 0, d: 0.5 + Math.random() * 0.5 }); } if (gouttes.length > (eco ? 260 : 460)) gouttes.splice(0, gouttes.length - (eco ? 260 : 460)); }
    const souffler = (p, n, r, vx, vy) => { for (let i = 0; i < n; i++) bouffees.push({ x: p[0] + M.def + (Math.random() - 0.5) * r, y: p[1] + (Math.random() - 0.3) * r, z: p[2] + (Math.random() - 0.5) * r, vx: vx * (0.6 + Math.random() * 0.8), vy: vy * (0.5 + Math.random()), r: r * (0.5 + Math.random() * 0.7), t: 0, d: 0.7 + Math.random() * 0.7 }); if (bouffees.length > 70) bouffees.splice(0, bouffees.length - 70); };
    function particules(dt) {
      for (let i = feux.length - 1; i >= 0; i--) { const p = feux[i]; p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.d) feux.splice(i, 1); }
      const ge = 3.4; for (let i = gouttes.length - 1; i >= 0; i--) { const p = gouttes[i]; p.t += dt; p.vy -= ge * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t > p.d || p.y < -0.05) gouttes.splice(i, 1); }
      for (let i = bouffees.length - 1; i >= 0; i--) { const p = bouffees[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 1.6; p.r += dt * 0.16; if (p.t > p.d) bouffees.splice(i, 1); } for (let i = trace.length - 1; i >= 0; i--) { trace[i].t += dt; if (trace[i].t > 1.5) trace.splice(i, 1); } for (let i = nappes.length - 1; i >= 0; i--) { const L = nappes[i]; for (const p of L) p.t += dt; while (L.length && L[0].t > L[0].d) L.shift(); if (!L.length && i < nappes.length - 1) nappes.splice(i, 1); } for (const p of filet) p.t += dt; while (filet.length && filet[0].t > 0.62) filet.shift(); for (const p of ondes) p.t += dt; while (ondes.length && ondes[0].t > ondes[0].d) ondes.shift(); secousse = Math.max(0, secousse - dt);
    }
    function tracerGouttes() { const E = LI.eau, c1 = E.ecume, c2 = LI.lumineux ? "#1C9FC8" : teinteVers(E.ombre, E.ecume, 0.35); for (const p of gouttes) { const q = P3([p.x - M.def, p.y, p.z]), r = Math.max(0.55, p.r * q[2]), v = Math.hypot(p.vx, p.vy), a = Math.atan2(-p.vy, p.vx * 0.7), k = 1 - p.t / p.d; ctx.globalAlpha = Math.min(1, k * 2.2) * 0.95; ell(ctx, q[0], q[1], r * (1 + Math.min(1.6, v * 0.5)), r, c2, a); if (r > 1) ell(ctx, q[0] - r * 0.2, q[1] - r * 0.3, r * 0.6 * (1 + v * 0.3), r * 0.5, c1, a); } ctx.globalAlpha = 1; }
    function tracerBouffees() { const B0 = mousses(nom); for (const p of bouffees) { const q = P3([p.x - M.def, p.y, p.z]), r = p.r * q[2], u = p.t / p.d; ctx.globalAlpha = Math.sin(PI * Math.min(1, u * 1.15 + 0.12)) * 0.8; if (ctx.globalAlpha > 0.02) ctx.drawImage(B0.br, q[0] - r * 1.5, q[1] - r * 1.5, 3 * r, 3 * r); } ctx.globalAlpha = 1; }
    // Le bouillon au pied de la lèvre, et la mousse qui suit le déferlement.
    function bouillon(devant) {
      if (scene.am < 0.35) return; const B0 = mousses(nom), L = [], n = eco ? 20 : 34, vis = marche(0.35, 0.8, scene.am) * marche(1.4, 0.2, M.recul); if (vis <= 0.01) return; const cr = M.cr;
      for (let i = 0; i < n; i++) { const g = grains[i], u = i / n, x = -0.5 - 3.4 * Math.pow(u, 1.25) - M.recul, ph = (tv * (0.7 + g[1]) * LENT * 1.3 + g[0]) % 1, z = 0.16 + 0.12 * cr + (0.32 + 0.86 * cr) + (g[2] - 0.45) * (0.3 + u) + 0.12 * ph, y = (0.05 + (0.26 + 0.3 * u) * g[3] + 0.2 * Math.sin(ph * PI)) * scene.am, r = (0.13 + 0.17 * g[1] + 0.12 * u) * (0.75 + 0.35 * Math.sin(ph * PI)); L.push([x, y, z, r, (0.55 + 0.45 * Math.sin(ph * PI)) * Math.min(1, 0.45 + u * 3), i % 5, g[0] * 6 + tv * 0.5 * (g[2] - 0.5)]); }
      for (let i = 0; i < 15; i++) { const g = grains[i + 40], u = i / 15, x = -0.42 - 1.15 * u - M.recul, ph = (tv * (1.1 + g[0]) * LENT + g[2]) % 1; L.push([x, 0.03 + 0.1 * g[1] * u + 0.09 * Math.sin(ph * PI), 0.2 + 0.12 * cr + (0.32 + 0.86 * cr) * 0.98 + (g[3] - 0.5) * 0.16, (0.07 + 0.09 * u + 0.05 * g[1]) * (0.75 + 0.4 * Math.sin(ph * PI)), 0.6 + 0.4 * u, i % 5, g[0] * 6]); }
      if (cr < 0.6) for (let i = 0; i < 12; i++) { const g = grains[i + 20], u = i / 12, x = 0.05 - 1.5 * u - M.recul, o = lieu3(x, 0.97 - 0.75 * Math.min(1, u * 1.2) * (0.4 + g[1] * 0.6)), ph = (tv * (1 + g[0]) + g[2]) % 1; L.push([x, o[1] + 0.02, o[2] + 0.06, (0.07 + 0.1 * g[3] + 0.05 * u) * (0.8 + 0.3 * Math.sin(ph * PI)), 0.9 * (1 - cr / 0.6), i % 5, g[0] * 6]); }
      const Q = L.map(p => [P3(p), p]).sort((a, b) => b[0][3] - a[0][3]); for (const [q, p] of Q) { if (q[3] < 0.35) continue; const r = p[3] * q[2]; if (q[0] < -r || q[0] > W + r) continue; ctx.save(); ctx.globalAlpha = p[4] * vis * 0.95; ctx.translate(q[0], q[1]); ctx.rotate(Math.sin(p[6]) * 0.5); ctx.drawImage(B0.L[p[5]], -r, -r, 2 * r, 2 * r); ctx.restore(); }
    }
    function embruns() {   // le vent de terre arrache la crête
      const ve = LI.vent * marche(0.5, 1, scene.am) * marche(1.8, 0, M.recul); if (ve < 0.05) return; const B0 = mousses(nom), n = Math.round((eco ? 9 : 18) * Math.min(1.5, 0.5 + ve * 0.5)); for (let i = 0; i < n; i++) { const g = grains[(i * 3) % 60], ph = (tv * (0.55 + 0.5 * g[0]) * LENT + g[1]) % 1, x = mel(-1.5, 0.75, g[2]), o = lieu3(x, 1), q = P3([x + 0.05 * ph, o[1] + 0.02 + ph * (0.16 + 0.2 * g[3]) * Math.min(1.7, 0.6 + ve * 0.6), o[2] - ph * 0.5 * ve]), r = (0.1 + 0.24 * ph) * q[2]; ctx.globalAlpha = Math.sin(PI * ph) * Math.min(0.62, 0.3 * ve + 0.12); ctx.drawImage(B0.br, q[0] - r * 1.5, q[1] - r, 3 * r, 2 * r); } ctx.globalAlpha = 1;
    }
    function sillage() {
      if (trace.length < 3) return; const c = LI.eau.ecume, gr = 1 + 0.9 * allure, bord = (p, dv) => P3(lieu3(p.x - M.def, borne(p.v + dv + p.t * 0.035, -0.3, 1)));
      const B0 = mousses(nom); for (let i = 0; i < trace.length; i++) { const p = trace[i], u = p.t / 1.5, g = grains[Math.floor(Math.abs(p.x * 23)) % 60], q = bord(p, (g[0] - 0.5) * 0.03), z = q[2] * (0.04 + 0.085 * p.t) * (0.8 + 0.4 * g[1]) * gr; if (q[3] < 0.3 || p.coupe) continue; ctx.globalAlpha = 0.62 * Math.pow(1 - u, 1.2); ctx.drawImage(B0.br, q[0] - z * 1.7, q[1] - z, 3.4 * z, 2 * z); } ctx.globalAlpha = 1;
      { let av = null; ctx.lineCap = "butt"; for (let i = Math.max(0, trace.length - 9); i < trace.length; i++) { const p = trace[i], q = bord(p, -0.012), u = (trace.length - 1 - i) / 9; if (av && !p.coupe && q[3] > 0.2) { ctx.strokeStyle = voile(c, 0.75 * (1 - u)); ctx.lineWidth = Math.max(0.6, q[2] * 0.016 * (0.6 + u)); ctx.beginPath(); ctx.moveTo(av[0], av[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } av = q; } }
      for (let i = 0; i < trace.length; i++) { const p = trace[i], u = p.t / 1.5, g = grains[Math.floor(Math.abs(p.x * 31)) % 60], q = bord(p, (g[0] - 0.5) * 0.13 * (0.3 + p.t)), z = q[2] * (0.018 + 0.034 * g[1]) * (0.7 + p.t) * gr; if (q[3] < 0.3) continue; ctx.globalAlpha = 0.75 * (1 - u); ctx.drawImage(B0.L[i % 5], q[0] - z, q[1] - z * 0.7, 2 * z, 1.4 * z); } ctx.globalAlpha = 1;
    }

    // La gerbe : un panache levé par le rail dans les virages ; de la brume, des jets en pointe, des gouttelettes. Peu de tracés : tout ce qui a le même âge part ensemble.
    const vol = (p, k, d) => P3([p.x - M.def + (p.cx + (p.vx + (d || 0)) * k) * p.t, Math.max(0, p.y + (p.vy * p.t * k - 1.7 * p.t * p.t)), p.z + p.vz * p.t * k]), JETS = [[0.62, -0.3], [0.8, 0.28], [0.95, -0.12], [1.08, 0.12]], AGES = 6;
    function tracerNappes() {
      const E = LI.eau, B0 = mousses(nom), J = []; for (const L of nappes) for (const p of L) J.push(p); if (!J.length) return;
      for (const p of J) { const u = p.t / p.d, a = Math.min(1, u * 7) * Math.pow(1 - u, 1.2); for (const k of eco ? [0.6] : [0.35, 0.62, 0.86]) { const b = vol(p, k, p.j), q = b[2] * (0.055 + 0.21 * u) * (0.7 + 0.5 * k) * p.k; ctx.globalAlpha = Math.min(1, 0.95 * a * (1.15 - 0.6 * k)); ctx.drawImage(B0.br, b[0] - q * 1.5, b[1] - q * 1.5, 3 * q, 3 * q); } }
      const T0 = Array.from({ length: AGES }, () => []); for (const p of J) T0[Math.min(AGES - 1, Math.floor(p.t / p.d * AGES))].push(p);
      for (const passe of eco ? [1] : [0, 1]) T0.forEach((L, n) => { if (!L.length) return; const u = (n + 0.5) / AGES; ctx.fillStyle = passe ? E.ecume : E.clair; ctx.globalAlpha = (passe ? 0.92 : 0.5) * Math.min(1, 1.6 * (1 - u)); ctx.beginPath(); for (const p of L) JETS.forEach(([k, d], i) => { const z = vol(p, k * (passe ? 1 : 0.9), d + p.j), a = vol(p, k * mel(p.f ? 0.4 : 0.72, 0.94, p.t / p.d), d + p.j), dx = z[0] - a[0], dy = z[1] - a[1], l = Math.hypot(dx, dy); if (l > 2) { const e = z[2] * (passe ? 0.008 : 0.02) * (1.3 - 0.7 * p.t / p.d) * p.k, x = -dy / l * e, y = dx / l * e; ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + dx * 0.72 + x, a[1] + dy * 0.72 + y); ctx.lineTo(z[0], z[1]); ctx.lineTo(a[0] + dx * 0.72 - x, a[1] + dy * 0.72 - y); ctx.closePath(); } if (passe) { const r = z[2] * (0.006 + 0.008 * ((i * 7 + Math.floor(p.k * 90)) % 5) / 5), g = vol(p, k * 1.1, d * 1.5 + p.j); ctx.moveTo(g[0] + r, g[1]); ctx.arc(g[0], g[1], r, 0, 6.2832); } }); ctx.fill(); }); ctx.globalAlpha = 1;
    }
    // Le trait de lumière que la planche laisse dans l'air ; sa couleur dit la série en cours.
    function tracerFilet() {
      if (filet.length < 2) return; const T3 = s.turbo > 0 ? ["#FF6A2C", "#FFD24A"] : s.mul >= 2 ? ["#FF9A3C", "#FFF0A8"] : LI.lumineux ? ["#1CB8E8", "#C8FBFF"] : ["#EC7739", "#FFE08A"], Q = filet.map(p => [P3([p.a[0] - M.def, p.a[1], p.a[2]]), P3([p.b[0] - M.def, p.b[1], p.b[2]]), p.t / 0.62, p.n]);
      for (const [c, l, a0] of [[T3[0], 0.4, 0.5], [T3[1], 0.17, 0.85]]) { ctx.fillStyle = c; for (let i = 1; i < Q.length; i++) { const [a, b, u, n] = Q[i], [d, e, w, m] = Q[i - 1]; if (n !== m) continue; const k = l * (1 - u), g = l * (1 - w); ctx.globalAlpha = a0 * Math.pow(1 - u, 1.6); ctx.beginPath(); ctx.moveTo(mel(a[0], b[0], 0.5 - k), mel(a[1], b[1], 0.5 - k)); ctx.lineTo(mel(a[0], b[0], 0.5 + k), mel(a[1], b[1], 0.5 + k)); ctx.lineTo(mel(d[0], e[0], 0.5 + g), mel(d[1], e[1], 0.5 + g)); ctx.lineTo(mel(d[0], e[0], 0.5 - g), mel(d[1], e[1], 0.5 - g)); ctx.fill(); } } ctx.globalAlpha = 1;
    }
    // L'onde qui s'ouvre sur l'eau à chaque impact.
    const onde = (p, l) => { ondes.push({ x: p[0] + M.def, y: p[1], z: p[2], l, t: 0, d: 0.6 }); if (ondes.length > 6) ondes.shift(); };
    function tracerOndes() { for (const p of ondes) { const q = P3([p.x - M.def, p.y, p.z]), u = p.t / p.d, e = 1 - (1 - u) * (1 - u), w = p.l * q[2] * e; ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = LI.eau.ecume; ctx.lineWidth = Math.max(0.6, 7 * (1 - u)); ctx.beginPath(); ctx.ellipse(q[0], q[1], w, w * 0.42, -0.2, 0, 6.2832); ctx.stroke(); } ctx.globalAlpha = 1; }

    // Plein pot : un ruban de lumière dans le sillage.
    function ruban() {
      if (potVu < 0.02 || trace.length < 4) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; const L = trace.slice(-34).map(p => [P3(plus(lieu3(p.x - M.def, borne(p.v, 0, 1)), [0, 0.05, 0.03], 1)), p]);
      for (const [c, l, a] of [["#FF8A3C", 0.17, 0.28], ["#FFD24A", 0.09, 0.42], ["#FFF6D8", 0.035, 0.7]]) { ctx.strokeStyle = c; for (let i = 1; i < L.length; i++) { const [q, p] = L[i], b = L[i - 1][0]; if (p.coupe || q[3] < 0.2 || b[3] < 0.2) continue; const u = i / L.length; ctx.globalAlpha = a * u * potVu; ctx.lineWidth = Math.max(0.5, q[2] * l * (0.25 + 0.75 * u)); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } } ctx.restore();
    }
    // Les filets d'eau étirés qui passent sous l'objectif : d'autant plus longs que la planche va vite.
    function filets() {
      const a = calme ? 0 : borne(allure * 1.15, 0, 1.3); if (a < 0.08 || scene.am < 0.5) return; ctx.lineCap = "round"; const n = eco ? 16 : 30, c = LI.lumineux ? "#7FE9FF" : LI.eau.ecume; ctx.fillStyle = c;
      for (let i = 0; i < n; i++) { const g = grains[i], l = (0.25 + 1.25 * g[3]) * a, x = K.x + 0.9 - ((M.def * (1.15 + 0.5 * g[2]) + g[0] * 7 + i) % 5.6), z = mel(1.5, K.z - 0.45, g[1]), P0 = [x, 0.02, z], P1 = [x - l, 0.02, z], q = P3(P0), b = P3(P1); if (q[3] < 0.55 || b[3] < 0.55 || Math.min(q[0], b[0]) > W || Math.max(q[0], b[0]) < 0) continue; const e = Math.min(1.7, q[2] * 0.0055 * (0.5 + g[2])), dx = q[0] - b[0], dy = q[1] - b[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d * e, ny = dx / d * e; ctx.globalAlpha = Math.min(0.62, 0.55 * a) * (0.45 + 0.55 * g[2]); ctx.beginPath(); const m0 = mel(b[0], q[0], 0.7), m1 = mel(b[1], q[1], 0.7); ctx.moveTo(b[0], b[1]); ctx.lineTo(m0 + nx, m1 + ny); ctx.lineTo(q[0], q[1]); ctx.lineTo(m0 - nx, m1 - ny); ctx.fill(); } ctx.globalAlpha = 1;
    }
    // Les bords de l'image qui filent, et l'eau qui perle sur l'objectif.
    function bords() {
      if (!calme) { const a = borne((allure - 0.5) * 1.7, 0, 1); if (a > 0.02) { const X = scene.C || [180, 300], n = 18; ctx.fillStyle = potVu > 0.3 ? "#FFE9A8" : "#FFFFFF"; for (let i = 0; i < n; i++) { const g = grains[(i * 7 + 3) % 60], an = i / n * 6.283 + g[0] * 0.3, ph = (tv * (1.5 + g[1]) + g[2]) % 1, r1 = 430 - 190 * ph * (0.5 + 0.5 * g[3]), r2 = r1 + 70 + 90 * g[1], c = Math.cos(an), s1 = Math.sin(an) * 1.25, e = 2.6 + 2 * g[3]; ctx.globalAlpha = 0.42 * a * Math.sin(PI * ph); ctx.beginPath(); ctx.moveTo(X[0] + c * r1, X[1] + s1 * r1); ctx.lineTo(X[0] + c * r2 - s1 * e, X[1] + s1 * r2 + c * e); ctx.lineTo(X[0] + c * r2 + s1 * e, X[1] + s1 * r2 - c * e); ctx.fill(); } ctx.globalAlpha = 1; } }
      for (let i = vitre.length - 1; i >= 0; i--) { const p = vitre[i], u = (tv - p.t) / p.d; if (u >= 1) { vitre.splice(i, 1); continue; } const a = Math.min(1, u * 9) * Math.min(1, (1 - u) * 2.2), y = p.y + (calme ? 0 : 46 * u * u * p.l); ctx.save(); ctx.translate(p.x, y); ctx.scale(1, 1.12 + 0.25 * u); ctx.globalAlpha = a; const q = ctx.createRadialGradient(0, -p.r * 0.2, p.r * 0.15, 0, 0, p.r); q.addColorStop(0, "rgba(255,255,255,.05)"); q.addColorStop(0.72, "rgba(255,255,255,.14)"); q.addColorStop(0.94, "rgba(255,255,255,.5)"); q.addColorStop(1, "rgba(255,255,255,0)"); rond(ctx, 0, 0, p.r, q); ell(ctx, -p.r * 0.34, -p.r * 0.42, p.r * 0.24, p.r * 0.13, "rgba(255,255,255,.85)", -0.6); ctx.restore(); }
    }
    const mouiller = n => { for (let i = 0; i < (calme ? Math.min(3, n) : n); i++) { const b = Math.random() < 0.5; vitre.push({ x: b ? Math.random() * W : (Math.random() < 0.5 ? 20 + Math.random() * 70 : W - 20 - Math.random() * 70), y: b ? 440 + Math.random() * 180 : 170 + Math.random() * 400, r: 6 + Math.random() * 15, l: Math.random(), t: tv + Math.random() * 0.12, d: 0.8 + Math.random() * 0.9 }); } if (vitre.length > 16) vitre.splice(0, vitre.length - 16); };

    /* --- Le surfeur dans la scène --- */
    const AM = LI.amb, teintes = {}; const col = c => { const k = nom + c; return teintes[k] || (teintes[k] = LIEUX[nom].amb ? teinteVers(c, LIEUX[nom].amb[0], LIEUX[nom].amb[1]) : c); }; void AM;
    function dessinerSurfeur(r, j) {
      const U = U0, L = LI, lu = { cote: (L.ciel ? L.ciel.so[0] : 180) > 190 ? 1 : -1, bord: L.bord || null, trait: borne(U * 210 * 0.012, 0.7, 1.4), col, oeil: null, droite: [K.ca, 0, -K.sa] }, vers = c => { lu.oeil = [(K.x - c[0]) / U, (K.y - c[1]) / U, (K.z - c[2]) / U]; };
      const poserPl = R => { const c0 = R.c, PT = p => P3([c0[0] + p[0] * U, c0[1] + p[1] * U, c0[2] + p[2] * U]).map((x, i) => i === 2 ? x * U : x), RP = { c: [0, 0, 0], f: R.f, n: R.n, s: R.s }; vers(c0); return { PT, RP }; };
      const longue = T.jeu === "nez" ? 2.7 : 1.9, habit = TENUES.moi;
      if (r.planche) {
        const { R, RS } = tenue(r), q = poserPl(R), lon = T.jeu === "nez" ? 2.7 : 1.9; if (!r.air) { const p = P3(plus(R.c, R.n, 0.005)), l = U * p[2]; ctx.save(); ctx.globalAlpha = 0.2; ell(ctx, p[0], p[1] + l * 0.05, l * lon * 0.45, l * 0.2, "#031A2E", Math.atan2(P3(plus(R.c, R.f, 0.1))[1] - p[1], P3(plus(R.c, R.f, 0.1))[0] - p[0])); ctx.restore(); } else { const p = P3(lieu3(r.q, r.v)), l = U * p[2]; ctx.globalAlpha = 0.22; ell(ctx, p[0], p[1], l * 0.6, l * 0.12, "#031A2E", -0.2); ctx.globalAlpha = 1; }
        if (r.pose.as) { ctx.globalAlpha = 0.4; surfeur(ctx, q.PT, RS, r.pose, habit, lu, tv, { seul: "eau" }); ctx.globalAlpha = 1; } planche(ctx, q.PT, q.RP, lon, col, lu); const X = surfeur(ctx, q.PT, RS, r.pose, habit, lu, tv, { mine: r.mine, nu: r.nu, seul: r.pose.as ? "air" : "" }); if (r.salue && X.t) { ctx.save(); ctx.translate(X.t[0], X.t[1] - X.t[2] * 0.42); const b = calme ? 0 : Math.sin(tv * 6) * 2; mots(ctx, "★", 0, b, X.t[2] * 0.3, Y); ctx.restore(); } r.X = X;
      } else {
        if (r.libre === 1) { const u = r.tombe, R = repere(r.q - 0.05, r.v, -u * 4, 0.25 * Math.sin(u / 0.75 * PI) + 0.03, 0.2), q = poserPl(R); R.f = unit(plus(R.f, [0, 1, 0], u * 1.4)); R.n = unit(plus(R.n, R.f, -scal(R.n, R.f))); R.s = croix(R.n, R.f); q.RP.f = R.f; q.RP.n = R.n; q.RP.s = R.s; planche(ctx, q.PT, q.RP, longue, col, lu); const R2 = repere(r.q + 0.1 + u * 0.3, r.v, r.phi, r.haut, 0.6), q2 = poserPl(R2); let f = R2.f, n = [0, 1, 0]; [f, n] = tourner(unit(plus(f, n, -scal(f, n))), n, u * 7.5); r.X = surfeur(ctx, q2.PT, { c: plus([0, 0, 0], n, -0.5), f, n, s: croix(n, f) }, r.pose, habit, lu, tv, { mine: "oh", nu: u > 0.5 }); }
        else {
          const b = calme ? 0 : Math.sin(tv * 2.6) * 0.012, c = lieu3(r.q + 0.42, -0.12); const u = r.tombe, haut = u < 1.5 ? doux((u - 0.8) / 0.3) : 1; // la planche ressort debout, puis se couche
          { const a = mel(1.45, 0.06, doux((u - 1.35) / 0.6)), R = { c: plus(c, [0, 1, 0], b - 0.25 * (1 - haut)), f: unit([Math.cos(a) * 0.85, Math.sin(a), -Math.cos(a) * 0.5]), n: [0, 0, 0], s: [0, 0, 0] }; R.n = unit([-Math.sin(a) * 0.4, Math.cos(a) + 0.3, 0.8]); R.n = unit(plus(R.n, R.f, -scal(R.n, R.f))); R.s = croix(R.n, R.f); const q = poserPl(R); ctx.save(); const z = P3(c); ctx.beginPath(); ctx.rect(0, 0, W, z[1] + z[2] * U * (0.12 + 0.5 * doux((u - 1.6) / 0.4))); ctx.clip(); planche(ctx, q.PT, q.RP, longue, col, lu); ctx.restore(); }
          if (r.corps === 2) { const c1 = lieu3(r.q, -0.2), mt = doux((u - 1.35) / 0.35), R = { c: plus(c1, [0, 1, 0], b - 0.62 * U * (2 - mt) - 0.2 * U), f: [0.8, 0, 0.6], n: [0, 1, 0], s: [-0.6, 0, 0.8] }, q = poserPl(R), z = P3(c1); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, z[1] + 1.5); ctx.clip(); r.X = surfeur(ctx, q.PT, { c: [0, 0, 0], f: R.f, n: R.n, s: R.s }, Object.assign({}, POSES.joie, { hh: 0.7, ma: [0.32, 0.12, 0.25], mr: [-0.34, 0.1, 0.25] }), habit, lu, tv, { mine: u > 2 ? "" : "ko", nu: true }); ctx.restore(); const e = z[2] * U; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.4; for (const k of [0.32, 0.5]) { ctx.beginPath(); ctx.ellipse(z[0], z[1] + 1, e * k * (1 + 0.1 * Math.sin(tv * 4 + k * 9)), e * k * 0.3, 0, 0, 6.3); ctx.stroke(); }
            const h = r.X && r.X.t; if (h) { etoile(h[0] + h[2] * 0.02, h[1] - h[2] * 0.17, h[2] * 0.13); if (!calme) for (let i = 0; i < 3; i++) { const a = tv * 3 + i * 2.1; mots(ctx, "✦", h[0] + Math.cos(a) * h[2] * 0.3, h[1] - h[2] * 0.3 + Math.sin(a) * h[2] * 0.07, h[2] * 0.15, Y); } } const cx = z[0] - e * 0.75, cy = z[1] - 1 + 2 * Math.sin(tv * 2.2); ell(ctx, cx, cy, e * 0.16, e * 0.1, N); ell(ctx, cx, cy, e * 0.145, e * 0.085, col("#A9D6EE")); ell(ctx, cx - e * 0.04, cy - e * 0.03, e * 0.05, e * 0.025, "#FFFFFF"); }
        }
      }
    }
    // L'étoile de mer, passagère imprévue.
    const etoile = (x, y, r) => { ctx.save(); ctx.translate(x, y); ctx.rotate(0.2 + (calme ? 0 : 0.1 * Math.sin(tv * 5))); ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.46 : r; ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.lineJoin = "round"; ctx.lineWidth = r * 0.42; ctx.strokeStyle = N; ctx.stroke(); ctx.lineWidth = r * 0.24; ctx.strokeStyle = "#FF9A5C"; ctx.stroke(); ctx.fillStyle = "#FF9A5C"; ctx.fill(); rond(ctx, -r * 0.17, -r * 0.05, r * 0.08, N); rond(ctx, r * 0.17, -r * 0.05, r * 0.08, N); ctx.restore(); };

    // Ce qui flotte dans la pente, à la place de la figure annoncée : le banc de lumière sur son chemin, la bosse à esquiver.
    function objets(j) {
      const D = j.ride; if (!D || j.phase !== "glisse" || D.tube) return; for (let n = j.ix; n < Math.min(j.file.length, j.ix + 2); n++) {
        const A = j.file[n], t0 = A.pas[0].t; if (A.f === "lumiere") { const t1 = A.pas[2].t; for (let i = 0; i < 9; i++) { const u = i / 8, t = mel(t0 - 0.1, t1 + 0.25, u), x = scene.q + 0.05 + (t - j.t) * REG.vo; if (t < j.t || x > 3.2) continue; const p = P3(plus(lieu3(x, 0.5 + 0.34 * Math.sin(u * 6.283 + PI)), [0, 0.35, 0.94], 0.03)); if (p[3] < 0.3) continue; const r = p[2] * 0.045, a = marche(3.2, 2.2, x), b = 0.75 + 0.25 * Math.sin(tv * 5 + i); lueur(ctx, p[0], p[1], r * 4 * b, "#6FF6FF", 0.8 * a); lueur(ctx, p[0], p[1], r * 1.7, "#C8FFE8", a); rond(ctx, p[0], p[1], r * 0.55, "rgba(240,255,250," + a + ")"); } }
        else if (/^dess/.test(A.f)) { const x = scene.q + 0.3 + (t0 + 0.12 - j.t) * REG.vo; if (x > 3.4) continue; bosse3(P3(plus(lieu3(x, A.f === "dessus" ? 0.26 : 0.74), [0, 0.35, 0.94], 0.02)), marche(3.4, 2.6, x), n); }
      }
      const E = scene.passe; if (E) { const x = scene.q + 0.3 + (E.t - j.t) * REG.vo; if (x < -1.4) scene.passe = null; else bosse3(P3(plus(lieu3(x, E.v), [0, 0.35, 0.94], 0.02)), marche(-1.4, -0.7, x), 0); }
    }
    function bosse3(p, a, g0) {
      if (p[3] < 0.25) return; const B0 = mousses(nom), l = p[2] * 0.2, h = p[2] * 0.09, bo = Math.sin(tv * 6 + g0) * 1.5; ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] + bo); ctx.rotate(-0.12); ctx.scale(l, h); { const q = ctx.createRadialGradient(0, 0.2, 0, 0, 0.2, 1); q.addColorStop(0, voile(LI.eau.prof, 0.85)); q.addColorStop(0.6, voile(LI.eau.prof, 0.5)); q.addColorStop(1, voile(LI.eau.prof, 0)); rond(ctx, 0, 0.2, 1, q); } ctx.fillStyle = lin(ctx, 0, -0.9, 0, 0.5, [LI.eau.clair, voile(LI.eau.corps, 0.9), voile(LI.eau.corps, 0)]); ctx.beginPath(); ctx.moveTo(-0.95, 0.5); ctx.bezierCurveTo(-0.5, 0.1, -0.35, -0.75, -0.05, -0.85); ctx.bezierCurveTo(0.3, -0.95, 0.5, -0.1, 0.95, 0.5); ctx.closePath(); ctx.fill(); ctx.scale(1 / l, 1 / h); for (let i = 0; i < 9; i++) { const u = i / 8, q = mel(-0.62, 0.6, u) * l, k = h * (0.3 + 0.2 * Math.sin(u * PI) + 0.08 * Math.sin(tv * 8 + i * 2)); ctx.drawImage(B0.L[i % 5], q - k * 1.3, -h * 0.85 * Math.sin(PI * (0.12 + u * 0.76)) - k * 0.6, 2.6 * k, 1.5 * k); } ctx.restore();
    }

    /* --- Le cadrage --- */
    // Tous les points qui doivent rester à l'écran : le corps entier et les deux bouts de la planche, avec leur épaisseur.
    function points(r) {
      const L = [], lon = T.jeu === "nez" ? 2.7 : 1.9, met = (R, p, e) => L.push([R[0] + p[0] * U0, R[1] + p[1] * U0, R[2] + p[2] * U0, e * U0]);
      if (r.planche || r.libre === 1) {
        const { R, RS } = tenue(r), J = squelette(RS, r.pose, tv);
        for (const k of ["t", "ma", "mr", "ka", "kr", "pa", "pr", "h"]) met(R.c, J[k], k === "t" ? 0.2 : 0.07); for (const q of [-0.5, 0.5]) met(R.c, plus([0, 0, 0], R.f, q * lon), 0.12);
        if (r.libre) for (const q of [[0.75, 0], [-0.75, 0], [0, 0.95], [0, -0.75]]) L.push([R.c[0] + q[0] * U0 * K.ca, R.c[1] + q[1] * U0, R.c[2] - q[0] * U0 * K.sa, 0.1 * U0]);
      } else for (const [x, v] of [[r.q, -0.2], [r.q + 0.42, -0.12]]) { const c = lieu3(x, v); L.push([c[0], c[1] + 1.35 * U0, c[2], 0.1 * U0], [c[0] + 0.9 * U0, c[1], c[2], 0.1 * U0], [c[0] - 0.9 * U0, c[1], c[2], 0.1 * U0]); }
      return L;
    }
    const BASM = 150;   // en bas, la place du chemin de gestes
    function filmer(r, j, dt, tube) {
      const D = j.ride, gl = j.phase === "glisse", S = D ? D.S : 1, c = lieu3(r.q, borne(r.v, -0.9, 1)), vite = borne((S - 0.95) / 0.6, 0, 1), haut = r.air ? borne(r.haut / 0.6, 0, 1) : 0;
      if (gl || j.phase === "chute" && r.tombe < 0.6) {
        // Devant lui, la place de voir venir ; il recule quand la planche file ou s'envole, il s'approche dans le tube.
        vise.tx = r.q + (tube ? CAM.tubeX : CAM.avance + 0.16 * vite); vise.tz = tube ? mel(CAM.tubeZ, c[2], 0.75) : mel(0.62, c[2], 0.35); vise.D = tube ? CAM.tubeD : CAM.D * (1 + 0.1 * vite + 0.08 * haut); vise.cy = tube ? CAM.tubeOeil : CAM.oeil - (HM > 6 ? 0.28 : 0) + 0.42 * haut + 0.1 * vite; vise.al = (tube ? CAM.tubeAl : CAM.al) * PI / 180; vise.F = CAM.F * (tube || calme ? 1 : 1 - 0.1 * vite); vise.hy = tube ? CAM.tubeHy : CAM.hy; K.cx = CAM.cx;
        // En l'air, elle tourne autour de lui et se rapproche ; au retour sur l'eau, elle reprend sa place.
        if (r.air && !calme) { const u = borne(r.fig.t / r.fig.d, 0, 1), k = doux(u * 4) * doux((1 - u) * 2.6) * (0.55 + 0.45 * r.fig.h); vise.al += 0.42 * k; vise.F *= 1 + 0.3 * k; vise.cy -= 0.3 * k; vise.hy += 150 * r.haut * k; }
      } else { vise.tx = c[0] - (j.phase === "serie" ? 0.28 : 0); vise.tz = mel(0.7, c[2], 0.5); vise.D = CAM.D * (j.phase === "sortie" ? 1.05 : j.phase === "serie" ? 1.22 : 1); vise.cy = CAM.oeil + (j.phase === "sortie" ? 0.12 : 0.06); vise.al = CAM.al * PI / 180; vise.F = CAM.F; vise.hy = CAM.hy; K.cx = CAM.cx; }
      // La caméra penche avec la planche, trois degrés au plus.
      vise.pen = gl && !calme && !tube ? borne((r.air ? 0.3 : D.vv * 0.34), -1, 1) * 0.055 : 0;
      if (!scener.pret) { Object.assign(cam, vise); for (const k in vise) elan[k] = 0; scener.pret = 1; } else suivreCam(dt, gl ? 6.5 : 4.5);
      // La zone sûre : le zoom recule juste ce qu'il faut pour que chaque point tienne dans la marge, tout de suite ; il revient doucement.
      // Jamais trop près non plus : l'œil garde une distance minimale avec le corps.
      const z0 = cam.z, PT0 = points(r); cam.z = 1; cam.pres = 0; cadrer(); cam.pres = Math.max(0, 1.35 - Math.min(...PT0.map(p => -(p[0] - K.x) * K.sa - (p[2] - K.z) * K.ca))); cadrer(); let z = 1; const ox = K.cx - PIV[0], oy = K.hy - PIV[1], OX = PIV[0] + ox * K.pc - oy * K.ps, OY = PIV[1] + oy * K.pc + ox * K.ps, mx = W * CAM.marge, my = H * CAM.marge; for (const p of PT0) { const q = P3(p), e = p[3] * q[2]; for (const [v, o, a, b] of [[q[0], OX, mx, W - mx], [q[1], OY, my, H - BASM]]) { if (v - e < a) z = Math.min(z, (o - a) / Math.max(1, o - v + e)); if (v + e > b) z = Math.min(z, (b - o) / Math.max(1, v + e - o)); } }
      cam.z = Math.max(0.3, Math.min(z, z0 + (1 - z0) * (1 - Math.exp(-dt * 1.6)))); cadrer(); if (opt.cadre) opt.cadre(PT0.map(P3));
    }

    /* --- Une image de la scène --- */
    function scener(j, dt) {
      const r = etat(j, dt), D = j.ride; nom = j.lieu; LI = LIEUX[nom]; tamis = Math.max(0, tamis - dt * 1.6);
      scene.am += ((r.leve || 1) - scene.am) * (1 - Math.exp(-dt * (j.phase === "serie" ? 4.5 : 7))); scene.recul += ((r.recul || 0) - scene.recul) * (1 - Math.exp(-dt * 6)); scene.cr += ((r.cr === undefined ? 0.3 : r.cr) - scene.cr) * (1 - Math.exp(-dt * 5));
      const saut = !scener.pret, kq = saut ? 1 : 1 - Math.exp(-dt * (j.phase === "glisse" ? 20 : 5)); if (saut || j.phase === "serie" && phasePrec !== "serie") trace.length = 0; scene.q += (r.q - scene.q) * kq; scene.v += (r.v - scene.v) * (saut ? 1 : 1 - Math.exp(-dt * (j.phase === "glisse" ? 45 : 9))); let dp = r.phi - scene.phi; while (dp > PI) dp -= 2 * PI; while (dp < -PI) dp += 2 * PI; scene.phi += dp * (saut ? 1 : 1 - Math.exp(-dt * (r.fig ? 60 : 16))); r.pose = assouplir(r.pose, saut ? 0 : dt, j); { const g = saut || scene.gite === undefined ? r.gite : scene.gite + (r.gite - scene.gite) * (1 - Math.exp(-dt * 14)); scene.gite = g; r.gite = g; const h = saut || scene.haut === undefined ? r.haut : scene.haut + (r.haut - scene.haut) * (1 - Math.exp(-dt * 45)); scene.haut = h; r.haut = h; } r.q = scene.q; r.v = scene.v; r.phi = scene.phi; phasePrec = j.phase;
      const enGlisse = j.phase === "glisse" && D, S1 = enGlisse ? D.S : 0.6, pot = enGlisse && j.turbo > 0 ? 1 : 0; allure += ((enGlisse ? borne((S1 - 0.92) / 0.6, 0, 1) + 0.35 * pot : 0) - allure) * (1 - Math.exp(-dt * 5)); potVu += (pot - potVu) * (1 - Math.exp(-dt * 7));
      const vit = enGlisse ? 0.5 * D.vp + 0.85 * D.S + 0.45 * potVu : j.phase === "chute" ? (D.remonte ? 0.9 : 0.6) : j.phase === "sortie" ? 0.7 : 0.14; scene.vit = (scene.vit === undefined ? vit : scene.vit) + (vit - (scene.vit === undefined ? vit : scene.vit)) * (1 - Math.exp(-dt * 6)); scene.def += scene.vit * VIS * dt * (j === s ? coulee : 1); tEau += dt * (j === s ? coulee : 1); if (scene.def > 400) { scene.def -= 390; trace.length = gouttes.length = bouffees.length = nappes.length = ondes.length = filet.length = 0; } Object.assign(M, { cr: scene.cr, def: scene.def, t: tEau * LENT, houle: LI.houle || 1, lever: scene.am, recul: scene.recul, sx: r.q, sy: 0.5, feu: D ? D.lum * 0.8 + tamis * 0.6 : 0 }); { const f = D && j.phase === "glisse" && D.ferme.find(x => x.avis && !x.vu); M.ferme += ((f ? 1 : 0) - M.ferme) * Math.min(1, dt * 5); }
      const tube = D && D.tube && j.phase === "glisse"; filmer(r, j, dt, tube); M.sy = lieu3(r.q, borne(r.v, 0, 1))[1]; if (j.phase === "glisse" && D) emettre(r, j, dt); if (opt.aveugle && opt.aveugle()) return r;
      ctx.save(); ctx.beginPath(); ctx.rect(0, HV, W, H - HV); ctx.clip(); if (secousse > 0 && !calme) ctx.translate(Math.sin(tv * 41) * secousse * 6, Math.cos(tv * 35) * secousse * 7);
      ctx.save(); ctx.translate(PIV[0], PIV[1]); ctx.rotate(cam.pen); ctx.translate(-PIV[0], -PIV[1]); ctx.drawImage(ciel(nom), borne(-DEB - (cam.tx - 0.7) * 26, -2 * DEB + 22, -22), K.hy - 340, W + 2 * DEB, 340); ctx.fillStyle = lin(ctx, 0, K.hy, 0, H, [LI.eau.hori, [0.12, LI.eau.corps], LI.eau.prof]); ctx.fillRect(-60, K.hy - 1.5, W + 120, H); ctx.restore(); if (LI.nuit && !calme) for (let i = 0; i < 9; i++) { const g = grains[i], b = 0.5 + 0.5 * Math.sin(tv * (0.8 + g[2]) + g[3] * 6); lueur(ctx, g[0] * W, HV + 10 + g[1] * 190, 3 + 4 * b, "#FFFFFF", 0.35 * b); }
      const p = peintre(), Mt = Object.assign({ soleil: versSoleil(LI), lumineux: LI.lumineux }, LI.eau), lw = cv.width * ech, eauY = 1.12 * scene.am < cam.cy ? Math.max(0, Math.floor(K.hy - Math.abs(K.ps) * 190) - 5) : 0, lh = lw * (H - eauY) / W, dedans = r.q < 0.42 && j.phase === "glisse" && !r.air; mailler(M); M.voile = dedans && r.q < 0 ? 0.86 : 1; const nappe0 = q => { if (p) ctx.drawImage(p.peindre(q, K, Mt, M, lw, lh, eauY), 0, eauY, W, H - eauY); else facettes(ctx, q, K, Mt, M); }; if (p) p.neuf();
      const corps = () => { objets(j); sillage(); ruban(); tracerOndes(); tracerNappes(); tracerFilet(); dessinerSurfeur(r, j); };
      if (dedans) { nappe0("nappe"); corps(); nappe0("levre"); embruns(); bouillon(); } else { nappe0(scene.am < 0.4 ? "nappe" : "tout"); embruns(); bouillon(); corps(); } filets(); tracerBouffees(); tracerGouttes();
      if (LI.pluie) pluie(); if (tube && !calme) { const u = borne(-r.q / REG.tube, 0, 1), X = scene.C || [180, 300], q = ctx.createRadialGradient(X[0], X[1], 70, X[0], X[1], 340); q.addColorStop(0, "rgba(2,20,40,0)"); q.addColorStop(1, "rgba(2,20,40," + (0.16 + 0.26 * u) + ")"); ctx.fillStyle = q; ctx.fillRect(0, HV, W, H - HV); }
      lumieres(); bords(); ctx.restore(); return r;
    }
    // Lever un voile : dir, sens du jet ; f, sa force. Un point tous les cinquantièmes de seconde ; à l'arrêt du virage, le voile est fini.
    let leveT = 0, leveOn = false; const lever0 = (on, R, dir, f, dt, fig) => { if (!on || calme && f > 0 && eco) { leveOn = false; return; } if (!leveOn) { nappes.push([]); if (nappes.length > 5) nappes.shift(); leveOn = true; leveT = 1; } leveT += dt * (eco ? 34 : 58); const L = nappes[nappes.length - 1]; if (leveT < 1) return; leveT = Math.min(1, leveT - 1); const g = 0.66 + 0.5 * Math.random(), e = f * g * Math.min(1, 0.35 + L.length * 0.16); L.push({ x: R[0] + M.def, y: R[1], z: R[2] + 0.02, vx: dir[0] * e, vy: dir[1] * e, vz: dir[2] * e, cx: (scene.vit || 0) * VIS * 0.74, t: 0, d: 0.78 + 0.3 * g, k: 0.7 + 0.6 * Math.random(), j: (Math.random() - 0.5) * (fig ? 0.5 : 1), f: fig }); if (L.length > 40) L.shift(); };
    function emettre(r, j, dt) {
      const D = j.ride, R = lieu3(r.q, borne(r.v, 0, 1)), dv = dt * coulee;
      { const f = D.fig, u = f ? f.t / f.d : 0, w = f ? 0 : borne((D.vv - 0.55) / 1.2, 0, 1) * marche(0.72, 0.45, D.v) * borne(D.S, 0, 1.3); if (f && !r.air && f.k !== "suspension") { const a = f.k === "retour" ? 0.55 - 1.5 * marche(0.25, 0.7, u) : mel(0.5, -0.75, u / 0.6); lever0(u > 0.02 && u < (f.k === "retour" ? 0.75 : 0.6), R, [a, 1.05, 0.34], (2 + 0.9 * borne(f.S - 0.6, 0, 1)) * (0.6 + 0.4 * f.q), dv, 1); } else lever0(w > 0.12 && !D.tube, R, [-0.8, 0.8, 0.4], 0.75 + 0.95 * w, dv, 0); }
      if (r.air || potVu > 0.4 && !D.tube) { const Q = tenue(r).R, h = 0.95 * U0, a = plus(Q.c, Q.f, h), b = plus(Q.c, Q.f, -h); a[0] += M.def; b[0] += M.def; if (!emettre.vol) emettre.no = (emettre.no || 0) + 1; emettre.vol = 1; if (r.air) filet.push({ a, b, t: 0, n: emettre.no }); if (filet.length > 60) filet.shift(); } else emettre.vol = 0;
      if (!r.air) { const d = trace[trace.length - 1]; if (!d || Math.hypot(r.q + M.def - d.x, (r.v - d.v) * 1.4) > 0.05) trace.push({ x: r.q + M.def - 0.06, v: r.v, t: 0, coupe: emettre.air || d && Math.hypot(r.q + M.def - d.x, r.v - d.v) > 0.45 }); emettre.air = 0; } else emettre.air = 1;
      const f = D.fig; if (f && !r.air) { const u = f.t / f.d; if (u < 0.55 && u > 0.04) gicler(R, dt * (f.k === "capsule" ? 330 : f.k === "suspension" ? 160 : 240) * (0.4 + 0.6 * f.q), 1.25, [f.k === "retour" ? 0.5 : -0.25, 0.95, 0.25], 0.55); } else if (!f) { const w = Math.min(1.6, Math.abs(D.vv)); if (w > 0.35) gicler(R, dt * (52 + 90 * allure) * w, 0.5 + 0.45 * allure, [-0.7, 0.6, 0.25], 0.3 + 0.15 * allure); else gicler(R, dt * (16 + 70 * allure), 0.35 + 0.5 * allure, [-0.95, 0.42, 0.2], 0.2); if (allure > 0.45 && Math.random() < dt * 14 * allure) souffler(plus(R, [-0.12, 0.04, 0.05], 1), 1, 0.07 + 0.05 * allure, -0.9, 0.35); }
    }
    function pluie() { if (calme) return; ctx.strokeStyle = "rgba(220,232,236,.34)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < (eco ? 26 : 54); i++) { const g = grains[i % 60], v = 620 + 260 * g[2], y = (g[0] * 700 + tv * v + i * 97) % 640, x = ((g[1] * 460 - tv * 150 + i * 61) % 440 + 440) % 440 - 40; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 20); } ctx.stroke(); }
    function lumieres() {
      if (calme) return; const u = (tv - eclat) / 0.9; if (u < 1 && scene.X) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(255,226,140," + 0.45 * (1 - u) + ")"; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(scene.X[0], scene.X[1], 24 + 90 * doux(u), 0, 6.3); ctx.stroke(); ctx.restore(); lueur(ctx, scene.X[0], scene.X[1], 90, "#FFE08A", 0.4 * Math.sin(PI * Math.min(1, u * 1.1))); }
      { const j1 = (tv - jour) / 0.8; if (j1 < 1 && scene.C) lueur(ctx, scene.C[0] + 30, scene.C[1] - 40, 260, "#FFF6DA", 0.5 * Math.sin(PI * Math.pow(j1, 0.6))); } const g = (tv - gloire) / 2.6; if (g < 1 && clos) { lueur(ctx, 180, 240, 260, "#FFD88A", 0.35 * Math.sin(PI * g)); const CO = [O, V, P, Y, B, G]; for (let i = 0; i < 44; i++) { const q = grains[i % 60], x = (q[0] * W + i * 37 + 20 * Math.sin(tv * 2 + i)) % W, y = HV + ((q[1] + g * (0.7 + q[2] * 0.5)) % 1) * 340; ctx.fillStyle = CO[i % 6]; ctx.save(); ctx.translate(x, y); ctx.rotate(tv * 3 + i); ctx.beginPath(); ctx.roundRect(-4, -1.8, 8, 3.6, 1.8); ctx.fill(); ctx.restore(); } }
    }

    /* --- Les repères et les textes --- */
    const VERT = "#8FF0B4", police = px => "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; let tMul = -9;
    const pastille = (t, y, px, fond, c, x) => { ctx.font = police(px); const l = ctx.measureText(t).width + 26; boite(ctx, (x || 180) - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95, fond || "rgba(38,7,109,.9)"); texte(ctx, t, x || 180, y + 1, px, c || C); };
    const feux = [], sauts = [], vols = [], fantomes = [], eclater = (n, c) => { const X = scene.X || [180, 330]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 60 + 190 * Math.random(); feux.push({ x: X[0], y: X[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: 2 + 3 * Math.random(), t: 0, d: 0.45 + 0.4 * Math.random(), c: i % 3 ? c : "#FFFFFF" }); } if (feux.length > 120) feux.splice(0, feux.length - 120); };
    const sauter = (t, px, c, dy) => { const X = scene.X || [180, 330]; sauts.push({ t, px, c, d: tv, x: borne(X[0], 74, 286), y: borne(X[1] - 52 + (dy || 0), 96, 430) }); if (sauts.length > 4) sauts.shift(); };
    const annoncer = (t, c) => { msg = { t, c: c || 0, d: tv }; };
    function tracerSauts() {
      for (const p of feux) { const k = 1 - p.t / p.d, r = p.r * (0.4 + k); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(p.x, p.y - r * 1.5); ctx.lineTo(p.x + r * 0.4, p.y - r * 0.4); ctx.lineTo(p.x + r * 1.5, p.y); ctx.lineTo(p.x + r * 0.4, p.y + r * 0.4); ctx.lineTo(p.x, p.y + r * 1.5); ctx.lineTo(p.x - r * 0.4, p.y + r * 0.4); ctx.lineTo(p.x - r * 1.5, p.y); ctx.lineTo(p.x - r * 0.4, p.y - r * 0.4); ctx.fill(); }
      for (let i = sauts.length - 1; i >= 0; i--) { const p = sauts[i], u = (tv - p.d) / 1.15; if (u > 1) { sauts.splice(i, 1); continue; } const z = calme ? 1 : u < 0.12 ? 0.4 + u / 0.12 * 0.95 : 1 + 0.35 * Math.exp(-(u - 0.12) * 14); ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.font = police(p.px); const l0 = ctx.measureText(p.t).width / 2 + 10, zz = Math.min(z, 176 / l0), l = l0 * zz; ctx.translate(borne(p.x, l, W - l), p.y - (calme ? 0 : 50 * doux(u))); ctx.scale(zz, zz); ctx.rotate(-0.06); gros(ctx, p.t, 0, 0, p.px, p.c); ctx.restore(); }
      // Les points gagnés : la raison et le compte près de l'action, puis ils rejoignent le total, en haut à droite.
      for (let i = vols.length - 1; i >= 0; i--) { const p = vols[i], e = tv - p.d, a = 0.62, b = 0.4; if (e > a + b || calme && e > 1) { vols.splice(i, 1); compte += p.g; tCompte = tv; continue; } const u = calme ? 0 : doux((e - a) / b), z = (calme ? 1 : 1 - 0.5 * Math.exp(-e * 14) * Math.cos(e * 20)) * mel(1, 0.45, u), x = mel(p.x, W - 28, u), y = mel(p.y - 14 * Math.min(1, e * 2), 14, u) - 46 * Math.sin(PI * u); ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.globalAlpha = 1 - doux((u - 0.8) * 5) * 0.6; gros(ctx, "+" + milliers(p.g), 0, 0, p.or ? 34 : 29, p.bon ? Y : C); if (u < 0.5) { ctx.globalAlpha = 1 - 2 * u; ctx.font = police(13.5); const l = ctx.measureText(p.t).width / 2 + 8, px = 13.5 * Math.min(1, (W / 2) / l), m = l * px / 13.5; gros(ctx, p.t, (borne(x, m, W - m) - x) / z, 25, px, C); } ctx.restore(); }
    }
    // L'anneau se ferme sur la puce : blanc, orange, vert, et doré à l'instant exact.
    function anneau(x, y, r, e) { const u = borne(-e / REG.avance, 0, 1), a = Math.abs(e), c = a <= T.pile ? "#FFD23A" : a <= T.moyen ? "#5BEB9B" : a <= T.bien ? "#FFA23A" : "#FFFFFF", R0 = r + 3 + 50 * u; for (const [cc, l] of [["rgba(20,4,60,.55)", 7], [c, a <= T.pile ? 5.5 : 3.6]]) { ctx.strokeStyle = cc; ctx.lineWidth = l; ctx.globalAlpha = Math.min(1, (1 - u) * 5); ctx.beginPath(); ctx.arc(x, y, R0, 0, 6.2832); ctx.stroke(); } ctx.globalAlpha = 1; }
    const CACHE = s.n > 8, PY = 548, PR = 25, PS = 72, gs = gestes(opt.memoire, opt.niveau), SIGNE = { B: "bas", H: "haut", G: "cotes", D: "cotes", L: "lacher", T: "toucher", M: "tenir" };
    // Le chemin de gestes, sous le pouce : une puce par geste, l'anneau sur celle qui compte, la main qui montre au premier niveau.
    function chemin() {
      const A = actif(s); for (let i = fantomes.length - 1; i >= 0; i--) { const f = fantomes[i], u = (tv - f.d) / 0.42; if (u > 1) { fantomes.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = 1 - u; puce(ctx, f.k, f.x, f.y - (calme ? 0 : 12 * u), PR * (1 + (calme ? 0 : 0.25 * u)), false, f.q); ctx.restore(); }
      if (!A || s.phase === "chute") return; const p = A.pas[A.p], e = s.t - p.t, vu = borne((A.p ? 1 : (REG.avance + 0.35 + e) / 0.3), 0, 1); if (vu <= 0) return; ctx.save(); ctx.globalAlpha = vu;
      const etiquette = (B, x, l) => { const px = 15, t = FIG[B.f].nom, v = milliers(B.prix); ctx.font = police(px); const a = ctx.measureText(t).width, b = ctx.measureText(v).width, z = Math.min(1, l / (a + b + 8)); ctx.save(); ctx.translate(x, 602); ctx.scale(z, z); gros(ctx, t, -(b + 8) / 2, 0, px, C); gros(ctx, v, (a + 8) / 2, 0, px + 1.5, Y); ctx.restore(); };
      if (A.alt && !A.p) { [A, A.alt].forEach((B, i) => { const x = i ? 262 : 98; boite(ctx, x - 78, 510, 156, 118, 24, i ? "rgba(122,48,10,.62)" : "rgba(38,7,109,.6)"); B.pas.slice(1).forEach((q, k) => puce(ctx, q.g, x + 30 + k * 24 - (B.pas.length - 2) * 4, PY + 4, 9, false, -1)); const X = x - (B.pas.length > 1 ? 26 : 0); puce(ctx, B.pas[0].g, X, PY, PR, true, -1); anneau(X, PY, PR, e); etiquette(B, x, 146); pastilles(ctx, x, 619, FIG[B.f].c, 2.6); }); texte(ctx, "ou", 180, PY, 15, C); ctx.restore(); return; }
      pastilles(ctx, 180, 619, FIG[A.f].c, 2.6); const n = A.pas.length, x0 = 180 - (n - 1) * PS / 2, X = i => x0 + i * PS; boite(ctx, x0 - 46, 510, (n - 1) * PS + 92, 118, 30, A.f === "suspension" || /^dess/.test(A.f) ? "rgba(140,26,16,.6)" : "rgba(38,7,109,.6)");
      ctx.lineCap = "round"; for (let i = 1; i < n; i++) { const tenu = FIG[A.f].tient && A.tient && i === A.p, u = i < A.p ? 1 : i === A.p && A.p ? borne((s.t - A.pas[i - 1].t) / (A.pas[i].t - A.pas[i - 1].t), 0, 1) : 0; ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X(i - 1) + PR + 4, PY); ctx.lineTo(X(i) - PR - 4, PY); ctx.stroke(); if (u > 0) { ctx.strokeStyle = tenu ? "#6FE0FF" : Y; ctx.beginPath(); ctx.moveTo(X(i - 1) + PR + 4, PY); ctx.lineTo(mel(X(i - 1) + PR + 4, X(i) - PR - 4, u), PY); ctx.stroke(); } }
      A.pas.forEach((q, i) => { const on = i === A.p, z = on && !calme ? 1 + 0.08 * doux(1 + e / 0.4) : 1; if (CACHE && i > A.p + 1) { rond(ctx, X(i), PY, 7, "rgba(255,251,242,.55)"); return; } puce(ctx, q.g, X(i), PY, PR * z, on, i < A.p ? q.q : -1); }); anneau(X(A.p), PY, PR, e); etiquette(A, 180, 330);
      { const attendu = e > -REG.avance && e < 0.1; gs(ctx, SIGNE[p.g], attendu, borne(X(A.p) + 43, 16, W - 16), PY - 34, 17, C); if (!s.n && s.i === 0 && !calme && attendu && "BHGD".includes(p.g)) { const u = doux((e + 0.45) / 0.45), d = { B: [0, 1], H: [0, -1], G: [-1, 0], D: [1, 0] }[p.g]; rond(ctx, X(A.p) + d[0] * mel(-20, 20, u) + (d[1] ? 21 : 0), PY + d[1] * mel(-20, 20, u) + (d[0] ? 21 : 0), 8, "rgba(255,251,242,.92)"); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); } } ctx.restore();
    }
    // Les signes sur la vague, à la place exacte de la figure : son dessin, son prix ; la suivante se voit déjà derrière.
    function signes() {
      if (s.phase === "chute" || s.phase !== "serie" && s.phase !== "glisse") return; const L = []; for (let n = s.ix; n < Math.min(s.file.length, s.ix + 3); n++) { const A = s.file[n], d = A.pas[0].t - s.t, vue = T.vue * (s.lieu === "nuit" && s.ride ? 1 + 0.9 * s.ride.lum : 1) * (FIG[A.f].urgent ? 0.72 : 1); if (A.f === "depart" || d > vue && n > s.ix || d > vue) continue; [A].concat(A.alt || []).forEach((B, i) => L.push([B, d, vue, n, i, A])); }
      for (const [B, d, vue, n, i, A] of L.reverse()) {
        const F = FIG[B.f], x1 = 0.62 + Math.max(0, d) * 0.62 + (n - s.ix && d < 0.4 ? 0.3 : 0); B.x = B.x === undefined || !dtVu ? x1 : B.x + (x1 - B.x) * (1 - Math.exp(-dtVu * 9)); const c = lieu3(scene.q + B.x, borne(F.v, 0, 1)), p = P3(plus(c, [0, 1, 0], (F.v > 1 ? (F.v - 1) * 2 : 0) + 0.05)); if (p[3] < 0.4) continue;
        const r = borne(p[2] * 0.115, 13, 23) * (n === s.ix ? 1 : 0.84), a = Math.min(1, (vue - d) * 5) * (n === s.ix ? 1 : 0.86), risque = i || A.ose, x = borne(p[0], 40, W - 30), y = borne(p[1], 78, 440); ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); const z = calme ? 1 : 1 - 0.4 * Math.exp(-(vue - d) * 9); ctx.scale(z, z);
        rond(ctx, 0, 2, r + 3.5, "rgba(20,4,60,.4)"); rond(ctx, 0, 0, r + 3, "#FFFBF2"); rond(ctx, 0, 0, r, B.or ? Y : F.urgent ? "#C8301E" : risque ? O : N); signeFig(ctx, B.f, 0, 0, r * 1.3, B.or ? N : "#FFFFFF"); ctx.font = police(13); const t = milliers(B.prix), l = ctx.measureText(t).width + 14; boite(ctx, -l / 2, r - 1, l, 18, 9, B.or ? Y : "#FFFBF2"); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t, 0, r + 8.6, 13, N); pastilles(ctx, 0, -r - 8, F.c, 2.6); ctx.restore();
      }
    }
    function reperes(j, r) {
      signes(); const D = j.ride; if (j.phase === "serie") { const Q = scene.C; if (s.monstre && Q) pastille("Tout sur la dernière !", 96, 15, "rgba(150,52,10,.95)"); } else if (D && j.phase === "glisse" && scene.C) {
        const Q = scene.C, x = Q[0], y = Q[1], ray = Q[2] + 22;
        // Près de lui : le multiplicateur et ses pastilles à remplir ; la mousse, quand un second raté le ferait tomber.
        if (s.mul > 1 || s.serie) { const X = x - ray < 40 ? x + ray : x - ray + 4, Y0 = y - ray * 0.62, z = calme ? 1 : 1 + 0.35 * Math.exp(-(tv - tMul) * 8), plein = s.mul >= T.mul; ctx.save(); ctx.translate(borne(X, 26, W - 26), borne(Y0, 74, 440)); ctx.scale(z, z); gros(ctx, "x" + s.mul, 0, 0, 20 + 4 * s.mul, plein ? O : s.mul > 1 ? VERT : C); const m = plein ? REG.cran : s.serie % REG.cran; for (let i = 0; i < REG.cran; i++) { rond(ctx, (i - 1) * 12, 21, 5, N); rond(ctx, (i - 1) * 12, 21, 3.6, i < m ? plein ? O : Y : "rgba(255,251,242,.3)"); } ctx.restore(); }
        if (s.rates) { const b = calme ? 1 : 0.8 + 0.2 * Math.sin(tv * 9); ctx.save(); ctx.translate(borne(x - ray, 30, 300), borne(y + ray * 0.55, 90, 440)); ctx.scale(b, b); rond(ctx, 0, 0, 17, "#C8301E"); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.stroke(); picto(ctx, "vague", 0, 0, 20, "#FFFFFF", { vif: true }); ctx.restore(); }
      }
      if (j.phase !== "chute") chemin();
      if (msg && tv - msg.d < 0.95) { const Q = scene.C || [180, 380, 60], e = tv - msg.d, bon = msg.c > 0, px = msg.c > 2 ? 21 : 17; ctx.font = police(px); const l = ctx.measureText(msg.t).width / 2 + 27, x = borne(Q[0], l, W - l), y = borne(Q[1] + Q[2] + 30, 150, 474), z = calme ? 1 : 1 - 0.55 * Math.exp(-e * 13) * Math.cos(e * 21); if (msg.x === undefined) { msg.x = x; msg.y = y; } else { const k = 1 - Math.exp(-dtVu * 9); msg.x += (x - msg.x) * k; msg.y += (y - msg.y) * k; } ctx.save(); ctx.globalAlpha = Math.min(1, e * 14, (0.95 - e) * 6); ctx.translate(msg.x, msg.y); ctx.scale(z, z); const or = msg.c > 2, h = px * 1.9; if (or) boite(ctx, -l - 2.5, -h / 2 - 2.5, 2 * l + 5, h + 5, h / 2 + 2, N); boite(ctx, -l, -h / 2, 2 * l, h, h / 2, or ? Y : msg.c > 1 ? "#1E7A4E" : bon ? "#A8570C" : msg.c < 0 ? "#B02A1C" : "rgba(38,7,109,.92)"); if (msg.c) { ctx.strokeStyle = or ? N : "#FFFFFF"; ctx.lineWidth = 3.4; ctx.lineCap = ctx.lineJoin = "round"; const a = -l + 19; ctx.beginPath(); if (msg.c < 0) { ctx.moveTo(a - 5, -5); ctx.lineTo(a + 5, 5); ctx.moveTo(a + 5, -5); ctx.lineTo(a - 5, 5); } else { ctx.moveTo(a - 6, 0); ctx.lineTo(a - 1.5, 5); ctx.lineTo(a + 7, -5.5); } ctx.stroke(); } texte(ctx, msg.t, msg.c ? 10 : 0, 1, px, or ? N : "#FFFFFF"); ctx.restore(); }
    }
    // En haut : la vague en cours et ce qui manque ; à droite, la place, l'ordonnance ou le panneau du bassin. Le score, lui, est dans la barre de la salle.
    function tableau() {
      const L = 26, x0 = 10, D = s.ride; boite(ctx, x0 - 4, 5, T.nb * (L + 4) + 4, 14, 7, "rgba(38,7,109,.72)"); for (let i = 0; i < T.nb; i++) { const x = x0 + i * (L + 4), u = i < s.i || s.fini ? 1 : i === s.i ? s.phase === "serie" || s.phase === "glisse" || s.phase === "chute" ? s.ix / Math.max(1, s.file.length) : 1 : 0; boite(ctx, x, 8.5, L, 7, 3.5, "rgba(255,251,242,.25)"); if (u > 0) boite(ctx, x, 8.5, Math.max(7, L * u), 7, 3.5, u >= 1 ? VERT : Y); }
      if (!s.riv) { const manque = Math.max(0, s.cible - compte), ok = !manque, t1 = ok ? "Objectif atteint" : "Encore " + milliers(manque); ctx.font = police(13); const l = ctx.measureText(t1).width + 18, z = calme ? 1 : 1 + 0.12 * Math.exp(-(tv - tCompte) * 8); ctx.save(); ctx.translate(x0 - 4, 33); ctx.scale(z, z); boite(ctx, 0, -10, l, 20, 10, "rgba(38,7,109,.76)"); texte(ctx, t1, l / 2, 0.5, 13, ok ? VERT : C); ctx.restore(); }
      else { const j = s.i + (s.phase === "glisse" || s.phase === "chute" ? s.ix / s.file.length : s.phase === "serie" ? 0 : 1), L1 = s.riv.map(r => ({ nom: r.nom, v: Math.round(mel(cumul(s, r, Math.floor(j)), cumul(s, r, Math.min(T.nb, Math.floor(j) + 1)), j % 1) / 10) * 10 })), pl = 1 + L1.filter(x => x.v > compte).length, dev = L1.filter(x => x.v > compte).sort((a, b) => a.v - b.v)[0]; pastille(rang(pl) + " sur " + (s.riv.length + 1), 19, 13, "rgba(38,7,109,.8)", pl < 2 ? VERT : Y, W - 46); pastille(dev ? dev.nom + " : " + milliers(dev.v - compte) + " devant" : "Vous menez", 34, 12.5, "rgba(38,7,109,.76)", dev ? C : VERT, 84); }
      if (s.ordo) { boite(ctx, W - 100, 5, 94, 28, 9, "rgba(38,7,109,.8)"); s.ordo.forEach((o, i) => { const x = W - 86 + i * 22; rond(ctx, x, 19, 9.5, o.fait ? "#1E7A4E" : Y); if (o.fait) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - 4, 19); ctx.lineTo(x - 1, 22.4); ctx.lineTo(x + 4.4, 15.6); ctx.stroke(); } else signeFig(ctx, o.k, x, 19, 13, N); }); }
      if (T.jeu === "prog" && D && s.phase === "glisse") { const A = s.file.slice(s.ix).find(x => x.or); if (A) { boite(ctx, 104, 40, 152, 40, 10, "#120A3E"); ctx.strokeStyle = "#FFB03A"; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, "PRIX DOUBLÉ", 180, 51, 10, "#FFD27A"); texte(ctx, FIG[A.f].nom.toUpperCase(), 180, 67, 16, "#FFB03A"); } }
    }
    function bilan() {
      if (fiche && tv - fiche.t < 1.5 && s.phase !== "rival" && s.phase !== "fin" && s.phase !== "glisse") { const n = fiche.n, a = tv - fiche.t, u = calme ? 1 : Math.min(doux(a * 6), doux((1.5 - a) * 5)); ctx.save(); ctx.globalAlpha = u; ctx.translate(180, 84 - (calme ? 0 : (1 - u) * 16)); boite(ctx, -126, -28, 252, 56, 18, "rgba(38,7,109,.92)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, "+ " + milliers(n.pts), 0, -8, 23, Y); texte(ctx, pl(n.faites, "figure", "figures") + " sur " + n.nb + (n.pile ? ", " + n.pile + " pile" : ""), 0, 14, 13, C); ctx.restore(); }
      if (s.phase !== "rival") return; const u = calme ? 1 : doux(s.tp * 4), y = 92, n = s.notes[s.notes.length - 1], L = s.riv.map(r => ({ nom: r.nom, a: r.a, pts: cumul(s, r, s.i + 1), v: r.pts[s.i] })).concat([{ nom: "Vous", a: O, pts: s.pts, v: n.pts, moi: 1 }]).sort((a, b) => b.pts - a.pts); ctx.save(); ctx.globalAlpha = u; ctx.translate(0, (1 - u) * -14); boite(ctx, 40, y - 14, 280, 26 * L.length + 34, 18, "rgba(38,7,109,.93)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, "Classement", 180, y + 4, 13, P); L.forEach((r, i) => { const yy = y + 30 + i * 26; if (r.moi) boite(ctx, 48, yy - 12, 264, 24, 9, "rgba(236,213,103,.2)"); texte(ctx, String(i + 1), 64, yy, 14, i ? P : VERT); rond(ctx, 86, yy, 8, r.a); texte(ctx, r.nom, 102, yy, 14.5, r.moi ? Y : C, "left"); texte(ctx, "+ " + milliers(r.v), 238, yy, 11.5, P, "right"); texte(ctx, milliers(r.pts), 304, yy, 15, C, "right"); }); ctx.restore();
    }

    // Le temps se courbe puis se redresse, sans marche : un seul ralenti par niveau, sur le grand saut en or.
    const freins = [], freiner = (d, p) => { if (!calme) freins.push({ t: 0, d, p }); }, avancerJeu = d => {
      let r = d; while (r > 1e-7) { const h = Math.min(r, 1 / 120); r -= h; let k = 1; for (let i = freins.length - 1; i >= 0; i--) { const q = freins[i]; q.t += h; if (q.t >= q.d) { freins.splice(i, 1); continue; } const u = q.t / q.d; k = Math.min(k, 1 - q.p * doux(u * 5) * doux((1 - u) * 2.4)); } coulee = k; pas(s, h * k); }
    };
    /* --- Les commandes --- */
    let doigt = null, py = 0, px = 0; const bas = new Set(), yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    // L'instant du geste, entre deux images : le jeu avance jusqu'à lui avant de le juger.
    const rattraper = e => { const n = performance.now(), v = e && e.timeStamp, t = v > 0 && n - v >= 0 && n - v < 120 ? v : n, d = (t - avant) / 1000; if (d <= 0) return; avant = t; if (!clos) { avancerJeu(Math.min(0.25, d)); suivre(); } };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (e.pointerType === "mouse" && e.button > 0 || doigt !== null) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = e.pointerId; py = yDe(e); px = xDe(e); rattraper(e); if (clos || passer(s)) { s.tenu = true; return; } appui(s); suivre(); };
    // Un doigt déjà posé avant le niveau n'a pas été entendu : son premier mouvement le fait entendre.
    const glisse = e => { if (doigt === null && e.buttons & 1 && !clos) return enBas(e); if (e.pointerId !== doigt) return; const y = yDe(e), x = xDe(e); rattraper(e); if (!clos) { bouger(s, x - px, y - py); suivre(); } py = y; px = x; }, lacher = e => { rattraper(e); if (!clos) { relache(s); suivre(); } }, enHaut = e => { if (e.pointerId !== doigt) return; doigt = null; lacher(e); };
    // Au clavier : une flèche vaut une glissade, la relever vaut lever le doigt ; Espace pose le doigt.
    const SENS = { ArrowUp: "H", ArrowDown: "B", ArrowLeft: "G", ArrowRight: "D" }, enfonce = e => { if (!SENS[e.key] && e.key !== " " && e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); if (e.repeat || clos) return; bas.add(e.key); rattraper(e); if (passer(s)) return; if (SENS[e.key]) { s.tenu = true; fleche(s, SENS[e.key]); } else if (s.tenu) fleche(s, "T"); else appui(s); suivre(); };
    const leve = e => { if (bas.delete(e.key) && !bas.size && doigt === null) lacher(e); }, perte = () => { bas.clear(); doigt = null; if (s.tenu) lacher(); }, non = e => e.preventDefault(), cache0 = () => { avant = image = performance.now(); if (document.hidden) perte(); };
    const EC = [[cv, "pointerdown", enBas], [cv, "pointermove", glisse], [cv, "pointerup", enHaut], [cv, "pointercancel", enHaut], [cv, "contextmenu", non], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", perte], [document, "visibilitychange", cache0]]; EC.forEach(q => q[0].addEventListener(q[1], q[2])); const retirer = () => EC.forEach(q => q[0].removeEventListener(q[1], q[2]));

    /* --- Ce qui arrive --- */
    const son = (f, ...a) => { const q = window.PharmacoBilan; try { if (q && q[f]) q[f](...a); } catch (_) { } }, RATES = { tot: "Trop tôt", tard: "Trop tard", sens: "Mauvais sens", lache: "Lâché trop tôt" };
    function suivre() {
      for (const e of s.evt.splice(0)) {
        const D = s.ride, R = D ? lieu3(D.q, borne(D.v, 0, 1)) : [0, 0, 1], k = e.k; if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(k === "reussi" ? e.v > 1 ? e.or ? "dore" : "pile" : "bien" : k, { combo: s.serie, rang: e.n, force: e.h ? 0.5 + 0.4 * e.h : 0.6 }), PharmacoArcadeSon.etat({ serie: s.serie, puissance: allure });
        if (k === "debout") { gicler(R, 30, 0.9, [-0.4, 0.8, 0.3], 0.5); eclat = tv; }
        else if (k === "pas" || k === "reussi" || k === "rate" || k === "manque") {
          const encours = k === "pas" || k === "manque", A = encours ? s.file[s.ix] : s.file.find(x => x.etat && x.f === e.fig && !x.vu) || s.file[0]; if (!encours) A.vu = 1; const n = A ? A.pas.length : 1, i = encours ? e.n - 1 : k === "rate" ? Math.min(n - 1, e.i) : n - 1; if (A && A.pas[i]) fantomes.push({ k: A.pas[i].g, x: 180 + (i - (n - 1) / 2) * PS, y: PY, q: A.pas[i].q, d: tv });
          if (k === "pas") { vib("tic"); gicler(R, 18 + 24 * allure, 0.9, [-0.4, 0.8, 0.3], 0.5); }
          else if (k === "manque") { annoncer(RATES[e.quoi], -1); vib("coup"); gicler(R, 14, 0.6, [-0.3, 0.8, 0.3], 0.6); }
          else if (k === "reussi") {
            const X = scene.X || [180, 330], F = FIG[e.fig], pile = e.v > 1; annoncer(pile ? "Pile !" : (e.v ? "Bien" : "Juste") + (e.e > 0 ? ", un peu tard" : ", un peu tôt"), e.v > 1 ? 3 : e.v ? 2 : 1); vols.push({ t: e.gain < Math.round(e.prix * e.mul * e.x / 10) * 10 ? F.nom + ", haut du barème" : F.nom + " " + (e.x < 1 ? Math.round(100 * e.x) + " % de " : "") + milliers(e.prix) + (e.mul > 1 ? " x" + e.mul : "") + (e.gain > e.prix * e.mul ? ", précision +" + milliers(e.gain - e.prix * e.mul) : ""), g: e.gain, bon: pile, or: e.or, x: borne(X[0] + 92, 84, 268), y: borne(X[1] - 30, 104, 420), d: tv });
            vib(pile ? "bravo" : "ok"); if (pile) { eclat = tv; tamis = 1; eclater(e.or ? 34 : 18, e.or ? O : Y); chaine++; son("serie", chaine); } if (/^dess/.test(e.fig)) scene.passe = { t: A.pas[0].t + 0.12, v: e.fig === "dessus" ? 0.26 : 0.74 }; if (e.or && e.h > 0.5 && pile) freiner(0.6, 0.5); if (e.h) { gicler(R, 70 + 60 * e.h, 1 + 0.4 * e.h, [0.1, 0.9, 0.3], 0.9); mouiller(3 + Math.round(4 * e.h)); }
          } else { annoncer(RATES[e.quoi], -1); vib("rate"); if (e.gain) vols.push({ t: FIG[e.fig].nom + ", en partie", g: e.gain, x: borne((scene.X || [180])[0] + 92, 84, 296), y: borne((scene.X || [0, 330])[1] - 30, 104, 420), d: tv }); chaine = 0; mouiller(2); gicler(R, 26, 0.7, [-0.3, 0.8, 0.3], 0.7); if (/^dess/.test(e.fig)) scene.passe = { t: s.t, v: e.fig === "dessus" ? 0.26 : 0.74 }; }
        }
        else if (k === "figure") { onde(R, 0.2 + 0.18 * allure); gicler(R, 26 + 40 * allure, 1.1, [-0.2, 1, 0.3], 0.5); if (e.q) souffler(R, 8, 0.15, -0.2, 0.9); }
        else if (k === "pose") { souffler(R, 12, 0.18, -0.3, 0.6); onde(R, 0.42 + 0.3 * e.h); secousse = Math.max(secousse, 0.14 + 0.12 * e.h); if (!calme) { elan.cy = (elan.cy || 0) - 0.9 - 0.8 * e.h; elan.F = (elan.F || 0) + 260 * (0.5 + e.h); } }
        else if (k === "mult" || k === "pleinpot") { tMul = tv; if (k === "pleinpot") { sauter("PLEIN POT !", 34, O, -60); eclater(30, O); secousse = Math.max(secousse, 0.16); } }
        else if (k === "monstre") { msg = null; trace.length = 0; sauter("VAGUE MONSTRE", 30, O, -120); vib("boum"); secousse = 0.3; }
        else if (k === "serie") { msg = null; trace.length = 0; }
        else if (k === "avis") vib("coup"); else if (k === "mousse") mouiller(2);
        else if (k === "sorti") { souffle = tv; eclat = jour = tv; mouiller(e.t > 1 ? 9 : 4); onde([0.1, 0.35, 0.7], 0.6); for (let i = 0; i < 4; i++) souffler([-0.3 - i * 0.25, 0.45, 0.7], 11, 0.18, 1.9, 0.4); }
        else if (k === "chute") { vib("boum"); secousse = 0.35; gicler(R, 110, 1.6, [0.1, 1, 0.3], 1.3); souffler(R, 12, 0.25, 0.1, 0.5); mouiller(7); sauter(hasard(DITS), 19, C, -40); }
        else if (k === "remonte") { gicler(R, 30, 0.8, [-0.2, 1, 0.3], 0.5); }
        else if (k === "finie") { if (e.tenue) vols.push({ t: "Vague tenue", g: e.tenue, bon: 1, x: borne((scene.X || [180])[0] + 60, 84, 296), y: 300, d: tv + 0.12 }); vib("ok"); }
        else if (k === "objectif") { sauter("OBJECTIF !", 32, VERT, -90); eclater(26, VERT); }
        else if (k === "bilan") fiche = { n: s.notes[s.notes.length - 1], t: tv }; else if (k === "fin") { if (s.reussi) gloire = tv; vib(s.reussi ? "bravo" : "fin"); }
      }
      montrer();
    }
    // La barre de la salle suit le total affiché ici : les points y arrivent quand ils ont fini leur vol.
    function montrer() { const v = Math.min(3 * s.cible, compte); if (v !== direct) { direct = v; if (opt.onScore) opt.onScore(v); } }

    function dessiner(dt) {
      if (clos) coulee = 1; tv += dt; dtVu = dt; particules(Math.min(dt, 0.05) * coulee); const r = scener(s, dt); if (opt.aveugle && opt.aveugle()) { const L = points(r), a = P3(L[0]), b = P3(L[7] || L[0]); scene.X = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; scene.C = [b[0], b[1], 60]; for (const p of vols.splice(0)) compte += p.g; montrer(); return; } if (r.X && r.X.n0) { scene.X = r.X.n0; const h = r.X.h; scene.C = [h[0], h[1], borne(h[2] * 0.95, 50, 80)]; } if (opt.affiche) return;   // la scène seule, pour l'affiche de la borne
      ctx.save(); ctx.beginPath(); ctx.rect(0, HV, W, H - HV); ctx.clip(); if (!clos) { reperes(s, r); bilan(); }
      if (clos) { const t = s.reussi ? s.riv ? "Victoire !" : "Objectif atteint !" : s.riv ? rang(s.place) + " : il fallait gagner" : "Il manquait " + milliers(s.cible - s.pts) + " points"; boite(ctx, 24, 96, 312, 74, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, t, 180, 122, t.length > 24 ? 17 : 23, s.reussi ? VERT : Y); texte(ctx, milliers(score(s)) + " points, " + pl(s.stats.figures, "figure", "figures"), 180, 150, 13, C); } tracerSauts(); ctx.restore(); tableau(); montrer();
    }
    // La finesse de l'eau suit l'appareil par petites marches (4 % le plus souvent), invisibles à l'œil ; elle remonte seulement si l'aisance dure.
    function adapter(dt) {
      if (dt >= 0.3) return; moy += (dt - moy) * Math.min(0.4, 0.08 + dt); tAdapte += dt; if (tAdapte < 0.22) return; tAdapte = 0; const large = ech * cv.width;
      if (moy > 0.0205) { compteCalme = 0; if (large > 220) ech *= moy > 0.07 ? 0.85 : moy > 0.03 ? 0.92 : 0.96; if (moy > 0.024 && large < 520) eco = true; } else if (moy < 0.0175 && ech < echMax) { if (++compteCalme > 14) ech = Math.min(echMax, ech * 1.03); } else compteCalme = 0;
    }
    // Le grondement de la vague, qui monte avec l'allure, et le cœur des cinq dernières secondes.
    function bruits() {
      if (clos || s.phase !== "glisse") return; const D = s.ride; if (tv - gronde > 0.2) { gronde = tv; const w = Math.min(1.5, Math.abs(D.vv)); if (D.tube) son("note", 38 + 8 * Math.sin(tv * 3), 0, 0.42, 0.16, "triangle"); else if (!D.fig || !FIG[D.fig.k].air) son("note", 52 + 58 * allure + 34 * w + 16 * potVu, 0, 0.34, 0.025 + 0.05 * allure + 0.02 * w, "triangle"); } if (s.i === T.nb - 1 && s.file.length - s.ix < 3 && tv - bat > 1) { bat = tv; son("coeur"); }
    }
    // Deux horloges : celle du jeu (avant), que chaque geste avance jusqu'à lui, et celle de l'image, qui suit le rafraîchissement de l'écran et rien d'autre.
    image = performance.now(); const arret = boucle(pasEcran => {
      // Le temps réel, par petits pas fixes : sous 20 images par seconde, le jeu ne ralentit pas ; seul le dessin s'allège.
      const n = performance.now(); let t = image + pasEcran * 1000; if (pasEcran >= 0.0499 || Math.abs(n - t) > 60) t = n; const dt = borne((t - image) / 1000, 0, 0.3), dj = borne((t - avant) / 1000, 0, 0.3); image = t; avant = Math.max(avant, t); if (!clos) { avancerJeu(dj); suivre(); }
      if (document.visibilityState !== "hidden") { adapter(dt); } bruits(); dessiner(Math.min(dt, 0.1));
      if (s.fini && !clos) {
        clos = true; for (const p of vols.splice(0)) compte += p.g; compte = s.pts; montrer(); const st = Object.assign({}, s.stats, { tube: Math.floor(s.stats.tube), long: Math.floor(s.stats.long) }), pile = s.notes.reduce((a, x) => a + x.pile, 0), nb = s.notes.reduce((a, x) => a + x.nb, 0), tete = (s.riv ? rang(s.place) + " sur " + (s.riv.length + 1) + ", " : "") + pl(st.figures, "figure", "figures") + " sur " + nb + ", " + pile + " pile" + (s.stats.tube >= 0.5 ? ", " + virgule(s.stats.tube, 1) + " s de tube" : ""), top = Object.entries(s.gagne).sort((a, b) => b[1] - a[1])[0], c = conseil(s), detail = tete + (top && top[1] ? ". Rapporté surtout : " + FIG[top[0]].nom.toLowerCase() + ", " + milliers(top[1]) : "") + (c ? ". Conseil : " + c : "");
        minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: st }); }, 1500);
      }
    });
    { const p = peintre(); echMax = ech = Math.min(1, (p && p.lente ? 380 : 900) / cv.width); } cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }

  /* ================= Les règles illustrées ================= */
  // Des cartes de 160 x 120 que la salle affiche avant chaque niveau : la même vague, le même surfeur, en petit, et le doigt qui montre le geste.
  const coulM = L => c => L.amb ? teinteVers(c, L.amb[0], L.amb[1]) : c;
  // o : { lieu, s, mx : la mousse, cret : hauteur de la crête, tube, blanc : crête qui va s'écrouler }. bas : le creux de la vague.
  function miniVague(g, o) {
    const L = LIEUX[o.lieu], S = L.ciel || { c0: "#8C86CC", c1: "#5A50A6", c2: "#2B2370" }, E = L.eau, s = o.s, mx = o.mx === undefined ? 34 : o.mx, cr = o.cret || 38, bas = 104;
    g.fillStyle = lin(g, 0, 0, 0, 66, [S.c2, S.c1, S.c0]); g.fillRect(0, 0, 160, 120); if (S.so && S.so[2]) { const x = S.so[0] * 0.444, y = Math.max(12, 58 - S.so[1] * 0.2); lueur(g, x, y, 26, S.cp, 0.7); rond(g, x, y, 6.5, S.sc); }
    if (o.lieu === "nuit") for (let i = 0; i < 16; i++) rond(g, (i * 47) % 158, (i * 31) % 50, 0.7, "#FFFFFF"); if (o.lieu === "bassin") for (let i = 0; i < 6; i++) boite(g, 5 + i * 26, 6, 20, 34, [10, 10, 1, 1], "#BFE3F7");
    const y0 = x => cr + 2 + 24 * doux((x - 96) / 90) + 1.4 * Math.sin(x * 0.09 + s * 1.6); g.fillStyle = lin(g, 0, cr, 0, 120, [E.clair, [0.22, E.corps], [0.75, E.prof], E.corps]); g.beginPath(); g.moveTo(0, 120); g.lineTo(0, cr + 4); for (let x = 0; x <= 160; x += 5) g.lineTo(x, y0(x)); g.lineTo(160, 120); g.fill();
    g.strokeStyle = voile(E.clair, 0.35); g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 8; i++) { const x = ((i * 27 - s * 46) % 216 + 216) % 216 - 20; g.moveTo(x + 24, y0(x + 24) + 4); g.quadraticCurveTo(x + 16, 80, x - 14, bas + 6); } g.stroke(); g.strokeStyle = voile(E.ecume, 0.85); g.lineWidth = o.blanc ? 5 + 2 * Math.sin(s * 6) : 1.6; g.lineCap = "round"; g.beginPath(); for (let x = Math.max(mx, 0); x <= (o.blanc ? 160 : mx + 56); x += 5) g[x > Math.max(mx, 0) ? "lineTo" : "moveTo"](x, y0(x)); g.stroke();
    return { E, L, mx, cr, bas, y0, y: v => mel(bas - 6, cr + 5, v) };
  }
  // La lèvre et la mousse, à peindre devant le surfeur quand il est dans le tube.
  function miniMousse(g, M, o) {
    const { E, mx, cr, bas } = M, s = o.s, l = o.tube ? 40 : 20; g.fillStyle = lin(g, mx - 20, 0, mx + l, 0, [voile(E.ecume, 0.95), [0.5, voile(E.clair, 0.75)], voile(E.clair, 0.3)]); g.beginPath(); g.moveTo(-4, cr); g.lineTo(mx + l, cr - 1); g.bezierCurveTo(mx + l * 0.8, cr + 14, mx + 8, cr + 28, mx, bas); g.lineTo(-4, bas); g.fill(); g.strokeStyle = voile(E.ecume, 0.9); g.lineWidth = 1.8; g.beginPath(); g.moveTo(mx + l, cr - 1); g.bezierCurveTo(mx + l * 0.8, cr + 14, mx + 8, cr + 28, mx, bas); g.stroke();
    for (let i = 0; i < 17; i++) { const a = (i * 0.618) % 1, b = (i * 0.383 + s * (0.5 + a * 0.4)) % 1, x = mx + 5 - 44 * a, y = mel(bas + 4, bas - 6 - 44 * a, b * 0.8), r = 4.5 + 5 * Math.sin(b * PI) + 3 * a; rond(g, x + 0.8, y + 1.6, r, E.ombre); rond(g, x, y, r * 0.92, E.ecume); }
  }
  // Le surfeur du jeu, en petit : k pixels par mètre, cap phi dans la pente.
  function pion(g, x, y, k, phi, pose, L, o) {
    o = o || {}; const a = [Math.cos(phi), Math.sin(phi) * 0.86, -Math.sin(phi) * 0.5], n0 = [0, 0.5, 0.86], f = unit(a), n = unit(plus(n0, f, -scal(n0, f))), sC = croix(n, f), bas = [0, -1, 0.4], s2 = scal(sC, bas) < 0 ? sC.map(q => -q) : sC, PT = p => [x + k * (p[0] + p[2] * 0.12), y - k * (p[1] - p[2] * 0.3), k, 5 - p[2]], lu = { cote: 1, bord: null, trait: 0.8, col: coulM(L), oeil: [1, 2, 9], droite: [1, 0, 0] };
    planche(g, PT, { c: [0, 0, 0], f, n, s: s2 }, o.long || 1.9, lu.col, lu); const m = unit(plus(n, [0, 1, 0], 1.1)), f2 = unit(plus(f, m, -scal(f, m))); surfeur(g, PT, { c: [0, 0, 0], f: f2, n: m, s: unit(plus(s2, m, -scal(s2, m))) }, pose, o.tenue || TENUES.moi, lu, o.t || 0, { mine: o.mine });
  }
  function doigt(g, x, y, appui, trace) { if (trace && trace.length > 1) { g.strokeStyle = "rgba(255,251,242,.75)"; g.lineWidth = 6; g.lineCap = g.lineJoin = "round"; g.beginPath(); trace.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } const r = appui ? 8 : 11; if (appui) { g.strokeStyle = "rgba(255,251,242,.9)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, 6.3); g.stroke(); } rond(g, x, y, r, "#FFFBF2"); g.strokeStyle = N; g.lineWidth = 2.6; g.stroke(); }
  function marque(g, x, y, bon, r) { r = r || 9; rond(g, x, y, r, bon ? "#2E8B62" : R); g.strokeStyle = "#FFFFFF"; g.lineWidth = r * 0.32; g.lineCap = g.lineJoin = "round"; g.stroke(); g.beginPath(); if (bon) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.48, y - r * 0.36); } else { g.moveTo(x - r * 0.36, y - r * 0.36); g.lineTo(x + r * 0.36, y + r * 0.36); g.moveTo(x + r * 0.36, y - r * 0.36); g.lineTo(x - r * 0.36, y + r * 0.36); } g.stroke(); }
  function gerbe(g, x, y, u, c) { if (u <= 0 || u >= 1) return; for (let i = 0; i < 9; i++) { const a = -0.3 - i * 0.31, d = 8 + 26 * doux(u) * (0.6 + 0.4 * ((i * 0.618) % 1)); rond(g, x + Math.cos(a) * d, y + Math.sin(a) * d + 14 * u * u, 2.6 * (1 - u) + 0.5, i % 2 ? c : "#FFFFFF"); } }
  const gros = (g, t, x, y, px, c) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = px * 0.26; g.strokeStyle = N; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
  // Un geste : une flèche franche, ou le signe commun de la salle. q : -1 à faire, 0 juste, 1 bien, 2 pile, 3 manqué.
  function puce(g, k, x, y, r, on, q) {
    rond(g, x, y + r * 0.08, r + 2.5, "rgba(20,4,60,.45)"); rond(g, x, y, r + 2, on ? Y : "rgba(255,251,242,.8)"); rond(g, x, y, r, q === 2 ? "#F2C230" : q === 1 ? "#1E7A4E" : q === 0 ? "#B85E10" : q === 3 ? "#B02A1C" : on ? N : "rgba(58,34,130,.96)");
    if (q >= 0) { g.strokeStyle = q === 2 ? N : "#FFFFFF"; g.lineWidth = r * 0.2; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (q === 3) { g.moveTo(x - r * 0.34, y - r * 0.34); g.lineTo(x + r * 0.34, y + r * 0.34); g.moveTo(x + r * 0.34, y - r * 0.34); g.lineTo(x - r * 0.34, y + r * 0.34); } else if (q) { g.moveTo(x - r * 0.42, y); g.lineTo(x - r * 0.1, y + r * 0.34); g.lineTo(x + r * 0.46, y - r * 0.34); } else { g.moveTo(x - r * 0.42, y + r * 0.08); g.quadraticCurveTo(x - r * 0.2, y - r * 0.3, x, y); g.quadraticCurveTo(x + r * 0.2, y + r * 0.3, x + r * 0.42, y - r * 0.08); } g.stroke(); return; }
    flecheOuSigne(g, k, x, y, r, on);
  }
  // Une flèche franche pour les glissades, le signe commun de la salle pour lever, toucher, tenir.
  function flecheOuSigne(g, k, x, y, r, on) {
    const d = { B: PI / 2, H: -PI / 2, G: PI, D: 0 }[k]; if (d === undefined) { picto(g, k === "L" ? "lacher" : k === "T" ? "toucher" : "tenir", x, y, r * 1.32, "#FFFFFF", { vif: true }); return; }
    g.save(); g.translate(x, y); g.rotate(d); g.beginPath(); g.moveTo(-r * 0.56, -r * 0.2); g.lineTo(0, -r * 0.2); g.lineTo(0, -r * 0.54); g.lineTo(r * 0.64, 0); g.lineTo(0, r * 0.54); g.lineTo(0, r * 0.2); g.lineTo(-r * 0.56, r * 0.2); g.closePath(); g.lineJoin = "round"; g.fillStyle = on ? "#FFFFFF" : "rgba(255,255,255,.8)"; g.fill(); g.restore();
  }
  // La difficulté, de une à cinq pastilles.
  function pastilles(g, x, y, n, r) { for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * r * 3; rond(g, X, y, r + 1.5, N); rond(g, X, y, r, Y); } }
  // Le dessin de chaque figure, au trait, dans un cercle de rayon r.
  const TRAITS = {
    depart: g => { g.moveTo(-0.5, 0.45); g.quadraticCurveTo(0.2, 0.4, 0.45, -0.4); g.moveTo(0.12, -0.2); g.lineTo(0.47, -0.45); g.lineTo(0.62, -0.05); },
    creux: g => { g.moveTo(-0.62, -0.4); g.bezierCurveTo(-0.4, 0.65, 0.3, 0.65, 0.52, -0.3); g.moveTo(0.22, -0.12); g.lineTo(0.55, -0.42); g.lineTo(0.7, 0); },
    pipette: g => { g.moveTo(-0.55, 0.55); g.bezierCurveTo(-0.45, -0.7, 0.4, -0.75, 0.48, 0.25); g.moveTo(0.16, 0.02); g.lineTo(0.5, 0.36); g.lineTo(0.74, -0.04); },
    capsule: g => { g.moveTo(-0.62, 0.6); g.bezierCurveTo(0.5, 0.45, 0.72, -0.62, 0.05, -0.62); g.bezierCurveTo(-0.55, -0.62, -0.4, 0.2, 0.62, 0.42); g.moveTo(0.36, 0.1); g.lineTo(0.68, 0.44); g.lineTo(0.28, 0.66); },
    retour: g => { g.moveTo(0.6, -0.5); g.bezierCurveTo(-0.9, -0.65, -0.9, 0.05, 0, 0); g.bezierCurveTo(0.6, -0.02, 0.6, 0.55, -0.3, 0.5); g.moveTo(-0.02, 0.2); g.lineTo(-0.36, 0.5); g.lineTo(0, 0.76); },
    effervescent: g => { g.moveTo(-0.7, 0.35); g.quadraticCurveTo(0, -1.05, 0.62, 0.2); g.moveTo(0.26, 0.02); g.lineTo(0.64, 0.28); g.lineTo(0.78, -0.18); g.moveTo(-0.7, 0.66); g.lineTo(0.7, 0.66); },
    centrifugeuse: g => { g.arc(0, -0.08, 0.5, 2.5, 7.9); g.moveTo(-0.32, 0.16); g.lineTo(0.02, 0.46); g.lineTo(-0.22, 0.76); g.moveTo(-0.14, -0.08); g.arc(0, -0.08, 0.14, PI, 3 * PI); },
    tube: g => { g.arc(0, 0.02, 0.62, 0.35, 5.5); g.moveTo(0.34, 0.02); g.arc(0, 0.02, 0.34, 0, 5.4); },
    profond: g => { g.arc(0, 0, 0.68, 0.35, 5.5); g.moveTo(0.44, 0); g.arc(0, 0, 0.44, 0, 5.4); g.moveTo(0.2, 0); g.arc(0, 0, 0.2, 0, 6.2832); },
    suspension: g => { g.moveTo(-0.7, 0.1); g.quadraticCurveTo(-0.1, -0.75, 0.6, -0.2); g.moveTo(0.24, -0.5); g.lineTo(0.64, -0.18); g.lineTo(0.26, 0.08); for (const x of [-0.45, 0, 0.45]) { g.moveTo(x + 0.18, 0.5); g.arc(x, 0.5, 0.18, 0, PI, true); } },
    bord: g => { g.moveTo(-0.7, 0.42); g.quadraticCurveTo(0.3, 0.5, 0.72, 0.2); g.moveTo(0.42, 0.18); g.lineTo(0.42, -0.62); g.moveTo(0.16, -0.36); g.lineTo(0.42, -0.62); g.lineTo(0.68, -0.36); },
    lumiere: g => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.moveTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4); g.lineTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72); } g.moveTo(0.2, 0); g.arc(0, 0, 0.2, 0, 6.2832); },
    dessus: g => { g.moveTo(-0.6, 0.62); g.quadraticCurveTo(0, -0.05, 0.6, 0.62); g.moveTo(-0.66, 0.05); g.quadraticCurveTo(0, -1, 0.56, -0.1); g.moveTo(0.2, -0.22); g.lineTo(0.6, -0.06); g.lineTo(0.66, -0.46); },
    dessous: g => { g.moveTo(-0.6, -0.62); g.quadraticCurveTo(0, 0.05, 0.6, -0.62); g.moveTo(-0.66, -0.05); g.quadraticCurveTo(0, 1, 0.56, 0.1); g.moveTo(0.2, 0.22); g.lineTo(0.6, 0.06); g.lineTo(0.66, 0.46); },
  };
  function signeFig(g, k, x, y, r, c) { g.save(); g.translate(x, y); g.scale(r, r); g.lineCap = g.lineJoin = "round"; g.strokeStyle = c; g.lineWidth = 0.17; g.beginPath(); TRAITS[k](g); g.stroke(); g.restore(); }
  // Une figure jouée en petit : le surfeur, ses puces, l'anneau et le doigt, en boucle.
  function jouee(g, s, o) {
    const F = FIG[o.f], pasG = o.pas || 0.6, T = []; let t = o.t0 || 0.75; F.g.split("").forEach((k, i) => { if (i) t += k === "T" ? 0.8 : F.g === "ML" ? 1.1 : pasG; T.push(t); }); const c = s % (t + 1.15), n = F.g.length, p = T.findIndex(x => c < x), a = p < 0 ? n : p, tub = !!F.tient && c > T[0] && c < t, M = miniVague(g, { lieu: o.lieu, s, mx: tub ? 46 : 18, cret: o.cret || 36, blanc: F.urgent && o.f === "suspension" }), fait = F.g.slice(0, a), iL = F.g.indexOf("L"), saute = iL >= 0 && !F.tient && c > T[iL], u = saute ? borne((c - T[iL]) / 0.8, 0, 1) : 0, d = i => i < 0 ? 1 : doux((c - T[i]) / 0.32), der = fait[a - 1];
    let v = 0.5, phi = 0, pose = POSES.glisse, h = 0; const de = g0 => g0 === "B" ? 0.1 : g0 === "H" ? 0.92 : 0.5; if (a) v = mel(a > 1 ? de(fait[a - 2]) : 0.5, de(der), d(a - 1)); if (der === "B") { pose = POSES.creux; phi = -0.5 * (1 - d(a - 1)); } if (der === "H") { pose = POSES.monte; phi = 0.9; }
    if (saute) { v = mel(0.95, 0.35, doux((u - 0.4) / 0.6)); h = F.air ? (o.f === "centrifugeuse" ? 22 : 15) * Math.sin(PI * u) : 5 * Math.sin(PI * u); phi = o.f === "centrifugeuse" ? mel(0.9, -5.6, doux(u)) : o.f === "capsule" ? mel(0.9, 5.6, doux(u)) : mel(0.9, -0.7, doux(u * 1.4)); pose = F.air ? melPose(POSES.saut, POSES.creux, doux((u - 0.7) * 3)) : melPose(POSES.vire, POSES.creux, u); }
    if (F.tient) { v = 0.32; pose = tub ? POSES.baisse : POSES.glisse; phi = 0; } if (o.f === "retour" && a) { phi = a > 1 ? mel(-2.7, -0.3, d(1)) : mel(0, -2.7, d(0)); pose = POSES.vire; v = 0.55; } if (o.f === "bord") { pose = melPose(POSES.marche, POSES.nez, doux(c * 1.5)); v = 0.2; } if (o.f === "suspension" && a) { v = a > 1 ? mel(0.98, 0.3, d(1)) : 0.98; pose = POSES.baisse; phi = 0; }
    if (!tub) miniMousse(g, M, { s }); if (saute || der && !F.tient) gerbe(g, 74, M.y(saute ? 0.95 : v), saute ? u * 1.1 : d(a - 1) * 0.9, M.E.ecume); const X = 82 + (tub ? 4 : 0), pen = o.f === "bord" && a ? (der === "D" ? 0.22 : -0.22) * d(a - 1) : 0; g.save(); g.translate(X, M.y(v) - h - 10); g.rotate(pen); pion(g, 0, 0, 23, phi, pose, M.L, { long: o.f === "bord" ? 2.7 : 1.9, t: s }); g.restore(); if (tub) miniMousse(g, M, { s, tube: 1 });
    rangee(g, F.g, T, c, 74, 98, a); if (p < 0 && !o.sans) marque(g, 24, 20, true, 10); return { c, a, T, M };
  }
  function rangee(g, G0, T, c, x, y, a) {
    const n = G0.length, P0 = i => x + (i - (n - 1) / 2) * 31; boite(g, P0(0) - 18, y - 16, (n - 1) * 31 + 36, 32, 14, "rgba(38,7,109,.72)"); G0.split("").forEach((k, i) => puce(g, k, P0(i), y, 11, i === a, i < a ? 2 : -1)); if (a >= n) return; const e = c - T[a], u = borne(-e / 0.6, 0, 1); g.strokeStyle = N; g.lineWidth = 4.5; g.beginPath(); g.arc(P0(a), y, 14 + 17 * u, 0, 6.3); g.stroke(); g.strokeStyle = u < 0.2 ? "#8FF0B4" : Y; g.lineWidth = 2.6; g.stroke();
    const k = G0[a], q = doux((e + 0.35) / 0.35), d = { B: [0, 1], H: [0, -1], G: [-1, 0], D: [1, 0] }[k] || [0, 0]; doigt(g, P0(a) + d[0] * mel(-8, 9, q) + 16, y + d[1] * mel(-8, 7, q) + 11, k === "L" ? e < -0.05 : k === "T" || k === "M" ? e > -0.12 : true);
  }
  const CARTES = {
    glisser: ["Glissez au signal", "L'anneau se ferme : glissez dans le sens de la flèche.", (g, L, H1, s) => { jouee(g, s, { f: "creux", lieu: "matin" }); }],
    lever: ["Enchaînez les gestes", "Glissez vers le haut, puis levez le doigt à l'anneau.", (g, L, H1, s) => { jouee(g, s, { f: "pipette", lieu: "matin", t0: 0.6 }); }],
    pile: ["Visez le « Pile ! »", "Plus près de l'instant, plus de points. Trois réussites : fois 2.", (g, L, H1, s) => { const c = s % 3, i = Math.min(2, Math.floor(c / 0.75)), u = (c - i * 0.75) / 0.75, M = miniVague(g, { lieu: "matin", s, mx: 20 }); miniMousse(g, M, { s }); pion(g, 84, M.y(0.5 + 0.3 * Math.sin(c * 4)) - 4, 24, 0.7 * Math.cos(c * 4), POSES.glisse, M.L); for (let k = 0; k < 3; k++) { rond(g, 56 + k * 24, 100, 9.5, N); rond(g, 56 + k * 24, 100, 7, k < i || k === i && u > 0.4 ? Y : "rgba(255,251,242,.35)"); } if (c > 1.8) gros(g, "x2", 132, 30, 26, "#8FF0B4"); else if (u > 0.4) marque(g, 132, 30, true, 12); }],
    mousse: ["Deux ratés : la mousse", "Une figure ratée l'approche ; deux, elle vous rattrape.", (g, L, H1, s) => { const c = s % 3.2, k = c < 1 ? 0 : c < 2 ? 1 : 2, mx = c < 1 ? mel(6, 38, doux(c * 1.4)) : c < 2 ? mel(38, 84, doux((c - 1) * 1.4)) : 88, M = miniVague(g, { lieu: "matin", s, mx }); if (k < 2) pion(g, 92, M.y(0.4) + (k ? 1.5 * Math.sin(s * 15) : 0), 24, 0, k ? POSES.bancal : POSES.glisse, M.L, { mine: "oh" }); miniMousse(g, M, { s }); if (k > 1) { gerbe(g, 92, 78, (c - 2) / 0.9, "#FFFFFF"); } for (let i = 0; i < 2; i++) if (c > 0.3 + i) marque(g, 62 + i * 34, 100, false, 12); }],
    choix: ["Choisissez", "Deux signes : le premier geste décide. Osez, c'est payé.", (g, L, H1, s) => { const c = s % 3, M = miniVague(g, { lieu: "plage", s, mx: 16 }); miniMousse(g, M, { s }); const u = doux((c - 1.1) / 0.4), h = c > 1.2 ? 20 * Math.sin(PI * borne((c - 1.2) / 1, 0, 1)) : 0; pion(g, 78, M.y(mel(0.5, 0.9, u)) - h, 23, 0.8 * u - 1.2 * doux((c - 1.6) / 0.6), h ? POSES.saut : POSES.glisse, M.L); [["B", "creux", 30, N], ["H", "effervescent", 90, O]].forEach(([k, f, p, co], i) => { const x = i ? 118 : 42, pris = i && c > 1.1; g.globalAlpha = !i && c > 1.1 ? 0.4 : 1; boite(g, x - 34, 82, 68, 36, 13, pris ? "rgba(122,48,10,.95)" : "rgba(38,7,109,.8)"); puce(g, k, x - 15, 100, 11, true, pris ? 2 : -1); gros(g, String(p), x + 15, 100, 16, Y); g.globalAlpha = 1; }); if (c < 1.4) doigt(g, 108, mel(112, 92, u), true); }],
    recevoir: ["Touchez à l'arrivée", "Un saut se finit d'un toucher, quand la planche se pose.", (g, L, H1, s) => { jouee(g, s, { f: "effervescent", lieu: "plage", cret: 48, t0: 0.5, pas: 0.5 }); }],
    tube: ["Tenez dans le tube", "Posez le doigt, tenez, levez quand l'anneau se ferme.", (g, L, H1, s) => { jouee(g, s, { f: "tube", lieu: "recif", cret: 28, t0: 0.6 }); }],
    ferme: ["Rouge : vite !", "La vague se ferme : haut, puis bas, sans traîner.", (g, L, H1, s) => { jouee(g, s, { f: "suspension", lieu: "orage", t0: 0.6, pas: 0.5 }); }],
    retour: ["Tracez le retour", "À gauche, puis à droite : la planche revient à la mousse.", (g, L, H1, s) => { jouee(g, s, { f: "retour", lieu: "orage" }); }],
    bord: ["Dansez au bord", "Droite, gauche, droite : un pas à chaque anneau.", (g, L, H1, s) => { jouee(g, s, { f: "bord", lieu: "lagon", cret: 44, t0: 0.6, pas: 0.55 }); }],
    ordo: ["Suivez l'ordonnance", "Quatre figures prescrites : la première fois, prix doublé.", (g, L, H1, s) => { const c = s % 3.4, M = miniVague(g, { lieu: "couchant", s, mx: 18 }); miniMousse(g, M, { s }); const i = Math.min(3, Math.floor(c / 0.75)), u = borne((c - i * 0.75) / 0.75, 0, 1); pion(g, 96, M.y(0.75) - 10 * Math.sin(PI * u), 23, mel(0.9, i % 2 ? 5.6 : -0.8, u), POSES.vire, M.L); boite(g, 8, 6, 144, 34, 11, "#FFFBF2"); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); ORDO.forEach((k, q) => { const x = 27 + q * 35, f = q < i || q === i && u > 0.5; rond(g, x, 23, 13, f ? "#1E7A4E" : Y); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke(); if (f) marque(g, x, 23, true, 11); else signeFig(g, k, x, 23, 17, N); }); if (u > 0.5) gros(g, "x2", 40, 62, 20, Y); }],
    salto: ["Osez la centrifugeuse", "Bas, haut, levez, touchez : quatre temps, le gros prix.", (g, L, H1, s) => { jouee(g, s, { f: "centrifugeuse", lieu: "couchant", cret: 50, t0: 0.45, pas: 0.45 }); }],
    retenir: ["Retenez la suite", "La même vague quatre fois, plus vite à chaque passage.", (g, L, H1, s) => { const c = s % 3.2, k = Math.floor(c / 0.8), M = miniVague(g, { lieu: "bassin", s: s * (1 + k * 0.4), mx: 18 }); miniMousse(g, M, { s }); pion(g, 88, M.y(0.5 + 0.35 * Math.sin(s * (4 + k))), 23, 0.7 * Math.cos(s * (4 + k)), POSES.glisse, M.L); boite(g, 12, 7, 136, 28, 10, "#120A3E"); g.strokeStyle = "#FFB03A"; g.lineWidth = 2; g.stroke(); ["creux", "capsule", "tube", "retour", "effervescent"].forEach((f, i) => { const on = i === Math.floor((c % 0.8) / 0.16); rond(g, 28 + i * 26, 21, on ? 11 : 9.5, on ? Y : "#4A3AA0"); signeFig(g, f, 28 + i * 26, 21, on ? 14 : 12, on ? N : "#FFFFFF"); }); for (let i = 0; i < 4; i++) { rond(g, 53 + i * 18, 104, 6.5, N); rond(g, 53 + i * 18, 104, 4.6, i <= k ? "#FFB03A" : "rgba(255,255,255,.35)"); } }],
    nuit: ["Éclairez la nuit", "Les signes sortent tard. La lumière les montre plus tôt.", (g, L, H1, s) => { jouee(g, s, { f: "lumiere", lieu: "nuit", t0: 0.6, pas: 0.55 }); for (let i = 0; i < 5; i++) { const x = 100 + i * 14 - (s * 40) % 14, y = 56 + 14 * Math.sin(x * 0.08 + s); lueur(g, x, y, 11, "#6FF6FF", 0.9); rond(g, x, y, 2.6, "#EFFFFB"); } }],
    bosse: ["Esquivez les bosses", "Haut ou bas, puis à droite : contournez au dernier moment.", (g, L, H1, s) => { const c = s % 2.4, r = jouee(g, s % 1.9 + 0.001, { f: "dessus", lieu: "geante", cret: 22, sans: 1 }), x = 82 + (0.95 - r.c) * 70; if (x > 20 && x < 170) { ell(g, x, 80, 15, 5, "rgba(0,30,50,.4)"); g.fillStyle = r.M.E.corps; g.beginPath(); g.moveTo(x - 15, 81); g.quadraticCurveTo(x - 3, 62, x + 2, 64); g.quadraticCurveTo(x + 9, 68, x + 15, 81); g.fill(); for (let i = 0; i < 5; i++) rond(g, x - 9 + i * 4.5, 71 - 5 * Math.sin(PI * (0.15 + i * 0.17)), 3.6, "#FFFFFF"); } void c; }],
    duel: ["Battez Gélule", "Son score est l'objectif : passez devant avant la fin.", (g, L, H1, s) => { const c = s % 3, M = miniVague(g, { lieu: "plage", s, mx: -30, cret: 52 }), a = mel(20, 60, doux(c / 2.4)), b = mel(8, 78, doux(c / 2.2)); pion(g, 44, 98, 21, 0.1 * Math.sin(s * 2), POSES.glisse, M.L); pion(g, 118, 98, 21, 0.1 * Math.sin(s * 2 + 2), POSES.monte, M.L, { tenue: TENUES.gelule }); [[b, O, 10], [a, "#D43F62", 26]].forEach(([l, co, y]) => { boite(g, 36, y, 88, 11, 5.5, N); boite(g, 37.5, y + 1.5, Math.max(8, l), 8, 4, co); }); if (b > a) marque(g, 138, 16, true, 10); }],
    profond: ["Allez au fond du tube", "Tenez, puis montez, descendez, et levez à la lumière.", (g, L, H1, s) => { jouee(g, s, { f: "profond", lieu: "cristal", cret: 24, t0: 0.45, pas: 0.5 }); }],
    finale: ["Gagnez partout", "Quatre lieux, leurs figures, cinq rivaux derrière vous.", (g, L, H1, s) => { const c = s % 4, i = Math.floor(c), lieu = ["recif", "orage", "couchant", "nuit"][i], M = miniVague(g, { lieu, s, mx: 22 }); miniMousse(g, M, { s }); pion(g, 88, M.y(0.45 + 0.35 * Math.sin(s * 3)), 25, 0.7 * Math.cos(s * 3), POSES.glisse, M.L); ["tube", "suspension", "retour", "lumiere"].forEach((f, k) => { rond(g, 30 + k * 24, 18, 10.5, k < i ? "#1E7A4E" : k === i ? Y : N); g.strokeStyle = "#FFFBF2"; g.lineWidth = 1.6; g.stroke(); signeFig(g, f, 30 + k * 24, 18, 13, k === i ? N : "#FFFFFF"); }); const y = 20; g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.moveTo(132, y - 10); g.lineTo(152, y - 10); g.quadraticCurveTo(151, y + 5, 142, y + 7); g.quadraticCurveTo(133, y + 5, 132, y - 10); g.fill(); g.stroke(); boite(g, 136, y + 9, 12, 5, 2, Y); g.stroke(); mots(g, "1", 142, y - 2, 11, N); }],
  };
  const PLAN = [["glisser", "lever", "pile", "mousse"], ["choix", "recevoir"], ["tube"], ["ferme", "retour"], ["bord"], ["ordo", "salto"], ["retenir"], ["nuit"], ["bosse"], ["duel"], ["profond"], ["finale"]];
  const cartesDe = n => { const t = tour(n), L = PLAN[t.i]; return (n < NIVEAUX.length ? L : L.slice(0, 1)).map(k => ({ titre: CARTES[k][0], texte: CARTES[k][1], dessin: (g, l, h, s) => { if (!LOGO && typeof Image !== "undefined") { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } CARTES[k][2](g, l, h, s); } })); };
  PharmacoArcadeNiveaux.surf = {
    stats: [{ cle: "vagues", nom: "Vagues prises" }, { cle: "figures", nom: "Figures réussies" }, { cle: "sauts", nom: "Sauts au-dessus de la lèvre" }, { cle: "tube", nom: "Secondes dans le tube" }, { cle: "long", nom: "Plus long tube (s)", max: 1 }, { cle: "meilleure", nom: "Meilleure vague (points)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles: cartesDe,
    jouer,
    _coeur: { SUITE, PRIX, creer, pas, tour, appui, relache, bouger, fleche, passer, conseil, score, total, peintre, REG, FIG, NIVEAUX, CAM },
  };
})();
