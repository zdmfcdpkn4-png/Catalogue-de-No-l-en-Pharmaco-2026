/* Le surf du tube à essai : la borne de surf de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Un seul doigt : tenir pour ramer, relâcher quand la vague soulève la planche ; glisser vers le bas pour prendre de la vitesse, vers le haut
   pour grimper et freiner ; relâcher à la lèvre pour une figure ; tenir sans bouger pour se baisser et laisser le tube se refermer sur soi.
   Tout se joue à la distance du déferlement : devant, la vague s'éteint ; derrière, la mousse rattrape.
   Chaque niveau change de plage, de houle et de règle. Le cœur (vague, vitesse, figures, adversaires) est séparé du dessin et exposé sous _coeur
   pour l'étalon (outils/arcade/surf-etalon.js). La vague est une vraie surface en trois dimensions, calculée ici, puis peinte par la carte
   graphique (WebGL) ; sans carte graphique, la même surface est peinte en facettes. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, PI = Math.PI;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }, marche = (a, b, x) => doux((x - a) / (b - a));
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // q : avance du surfeur sur le point de déferlement, en hauteurs de vague (0 : sous la lèvre qui tombe) ; v : place dans la pente (0 au creux, 1 à la lèvre) ;
  // S : vitesse, 1 suffit pour suivre une vague ordinaire. Descendre donne de la vitesse, monter en coûte un peu moins : bien enchaîner fait accélérer.
  const REG = {
    fen: 0.09, bon: 0.42, rame: 0.35, ecart: 1.95, premier: 1.6,      // le départ : demi-fenêtres (s), temps de rame minimal, écart entre deux vagues
    vise: 8.2, vmax: 2.15, gain: 1, perte: 0.42, rappel: 0.62, fuite: 1.2, baisse: 0.17, debout: 0.07, epaule: 0.2,
    levre: 0.8, parfait: 0.9, attente: 0.42,                         // la lèvre : début de la zone, zone parfaite, temps accroché avant de glisser
    creux: 0.5, tube: 1.35, avale: 0.14, serie: 4.6, mulMax: 4, finalT: 3.6, finalK: 1.5, grace: 0.13, poche: 3, gigote: 0.3, bilan: 1, chute: 1.5, sortie: 0.75, rival: 1.2,
  };
  // Les figures. d : durée ; p : points ; dq : avance perdue ; g : part de vitesse gardée ; air : la planche quitte l'eau.
  const FIG = {
    pipette: { nom: "Le coup de pipette", quoi: "virage à la lèvre", d: 0.75, p: 40, dq: -0.16, g: 0.86 },
    capsule: { nom: "La capsule", quoi: "virage sous la lèvre", d: 0.8, p: 58, dq: -0.1, g: 0.84 },
    retour: { nom: "Le retour de lot", quoi: "demi-tour vers la mousse", d: 1.25, p: 48, dq: -0.95, g: 0.9 },
    suspension: { nom: "La suspension", quoi: "glissade sur la mousse", d: 1.05, p: 72, dq: 0.05, g: 0.9 },
    effervescent: { nom: "L'effervescent", quoi: "saut", d: 1.05, p: 92, dq: 0.05, g: 0.8, air: 1 },
    centrifugeuse: { nom: "La centrifugeuse", quoi: "saut avec un tour", d: 1.25, p: 135, dq: 0.1, g: 0.76, air: 1 },
  };
  const POT = [0, 1, 1.25, 1.55], NOM_POT = ["", "petite", "belle", "grosse"];
  const RIVAUX = [{ nom: "Gélule", a: R, b: C }, { nom: "Sirop", a: "#C4622A", b: Y }, { nom: "Comprimé", a: "#8E86C4", b: C }, { nom: "Ampoule", a: "#3E8FD0", b: "#FFFFFF" }, { nom: "Collyre", a: G, b: C }];
  // Les niveaux. haut : hauteur de la vague (m) ; nb : vagues à surfer ; duree : une vague (s) ; vp : vitesse du déferlement ; creux : part des sections creuses ;
  // mur : part des sections rapides ; ferme : sections qui se referment d'un coup ; tol : secondes tenues dans la mousse ; jeu : la règle du lieu ;
  // obj : points à réunir, max : total exceptionnel, étalonnés par simulation ; k : place à obtenir.
  const NIVEAUX = [
    { titre: "Les petites mousses du matin", court: "les petites mousses", lieu: "matin", haut: 1.5, nb: 3, duree: 13, vp: 0.94, creux: 0, mur: 0, ferme: 0, tol: 2.4, obj: 370, max: 4350 },
    { titre: "La grande plage, plein soleil", court: "la grande plage", lieu: "plage", haut: 1.9, nb: 3, duree: 14, vp: 0.98, creux: 0, mur: 0.3, ferme: 0, tol: 1.6, jeu: "choix", obj: 600, max: 2150, nouveau: "Trois vagues par série : la bonne n'est pas la première" },
    { titre: "Le récif : le tube à essai", court: "le récif", lieu: "recif", haut: 2.3, nb: 3, duree: 15, vp: 1, creux: 0.62, mur: 0.1, ferme: 0, tol: 1.3, jeu: "tube", obj: 1080, max: 5600, nouveau: "Le tube : baissez-vous, la vague se referme sur vous" },
    { titre: "Houle d'orage", court: "l'orage", lieu: "orage", haut: 2.6, nb: 3, duree: 15, vp: 1.02, creux: 0.25, mur: 0.2, ferme: 2, tol: 1.2, jeu: "ferme", obj: 1300, max: 3670, nouveau: "La vague se ferme d'un coup : dessus ou dessous" },
    { titre: "Longboard : au bout du blister", court: "le longboard", lieu: "lagon", haut: 1.6, nb: 3, duree: 15, vp: 0.94, creux: 0, mur: 0, ferme: 0, tol: 1.3, jeu: "nez", obj: 1420, max: 3960, nouveau: "Pieds au bord de la planche, tout en équilibre" },
    { titre: "Le couchant : l'ordonnance", court: "le couchant", lieu: "couchant", haut: 2.4, nb: 3, duree: 16, vp: 1.02, creux: 0.3, mur: 0.25, ferme: 0, tol: 1.1, jeu: "ordo", obj: 1700, max: 3520, nouveau: "Quatre figures prescrites : chacune rapporte un bonus" },
    { titre: "La vague artificielle", court: "le bassin à vagues", lieu: "bassin", haut: 2.1, nb: 4, duree: 14.4, vp: 1.03, creux: 0, mur: 0, ferme: 0, tol: 1, jeu: "prog", obj: 2850, max: 10570, nouveau: "La machine annonce la figure : points doublés" },
    { titre: "La nuit phosphorescente", court: "la nuit", lieu: "nuit", haut: 2.4, nb: 3, duree: 16, vp: 1.04, creux: 0.3, mur: 0.25, ferme: 0, tol: 1, jeu: "plancton", obj: 2080, max: 4440, nouveau: "Ramassez le plancton : il éclaire et multiplie" },
    { titre: "La grosse vague", court: "la grosse vague", lieu: "geante", haut: 9, nb: 2, duree: 22, vp: 1.04, creux: 0.25, mur: 0.35, ferme: 0, tol: 1.1, jeu: "clapot", obj: 1170, max: 1920, nouveau: "Neuf mètres d'eau : évitez les clapots, tenez bon" },
    { titre: "Le duel des deux meilleures", court: "le duel", lieu: "plage", soir: 1, haut: 2.3, nb: 3, best: 2, duree: 16, vp: 1.05, creux: 0.3, mur: 0.3, ferme: 1, tol: 0.95, jeu: "duel", k: 1, obj: 1100, max: 2250, nouveau: "Un adversaire : vos deux meilleures vagues comptent" },
    { titre: "Le tube de cristal", court: "le tube de cristal", lieu: "cristal", haut: 2.9, nb: 3, duree: 16, vp: 1.06, creux: 0.85, mur: 0, ferme: 0, tol: 0.9, jeu: "cristal", obj: 3400, max: 13250, nouveau: "Presque tout en tube : plus profond, plus de points" },
    { titre: "La grande finale", court: "la finale", lieu: "recif", lieux: ["recif", "orage", "couchant", "nuit"], haut: 2.7, nb: 4, duree: 16, vp: 1.08, creux: 0.4, mur: 0.3, ferme: 1, tol: 0.85, jeu: "finale", k: 1, obj: 2070, max: 4690, nouveau: "Quatre lieux, cinq adversaires, une seule place" },
  ];
  const SUITE = [3, 7, 5, 10, 8, 6, 2, 11];   // au-delà des niveaux dessinés, la tournée reprend, plus relevée à chaque fois
  const DUR = { vp: 0.012, tol: 0.95, suite: 1.03 };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = NIVEAUX[i], t = Object.assign({}, c), sup = Math.max(0, n - M + 1); t.n = n; t.i = i;
    if (sup) { t.titre = "Reprise " + sup + " : " + c.court; t.vp = Math.min(1.24, Math.max(c.vp, 1.06) + DUR.vp * sup); t.tol = Math.max(0.45, Math.min(c.tol, 0.9) * Math.pow(DUR.tol, sup)); t.obj = Math.round(c.obj * Math.min(1.5, 1.12 * Math.pow(DUR.suite, sup))); t.max = Math.max(t.max, t.obj * 2.2); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "La tournée reprend, houle plus rapide : " + c.court; }
    t.objectif = t.jeu === "duel" ? "Battre Gélule sur vos deux meilleures vagues" : t.k === 1 ? "Gagner la finale, en " + t.nb + " vagues" : "Réunir " + t.obj + " points en " + t.nb + " vagues"; return t;
  }
  const melange = g => () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const dire = (s, k, o) => s.evt.push(Object.assign({ k }, o));
  function creer(n, graine, elan) {
    const T = tour(n), al = melange(Math.floor(graine || 1)), s = {
      n, T, al, t: 0, acc: 0, tp: 0, phase: "serie", i: 0, tenu: false, rame: -1, vagues: [], iv: 0, ride: null, mul: elan ? 1.5 : 1, notes: [], lieu: T.lieu, regle: T.jeu,
      ordo: T.jeu === "ordo" ? ["pipette", "capsule", "retour", "effervescent"].map(k => ({ k, fait: 0 })) : null, evt: [], fini: false, reussi: false, place: 0,
      stats: { vagues: 0, figures: 0, sauts: 0, tube: 0, long: 0, meilleure: 0 },
    };
    if (T.k) {
      const L = T.jeu === "duel" ? RIVAUX.slice(0, 1) : RIVAUX;
      s.riv = L.map((r, i) => { const but = T.obj * (i ? 1 - 0.09 * i : 1) * (1 + (al() - 0.5) * 0.02), m = T.best || T.nb, pts = []; for (let j = 0; j < T.nb; j++) pts.push(0.75 + al() * 0.5); const tri = pts.slice().sort((a, b) => b - a).slice(0, m), som = tri.reduce((a, b) => a + b, 0); return Object.assign({ pts: pts.map(x => Math.round(x / som * but)) }, r); });
      s.cible = Math.max(...s.riv.map(r => cumul(s, r, T.nb))) + 1;
    } else s.cible = T.obj;
    lancer(s); return s;
  }
  const meilleurs = (s, L) => { const m = s.T.best; return m ? L.slice().sort((a, b) => b - a).slice(0, m).reduce((a, b) => a + b, 0) : L.reduce((a, b) => a + b, 0); };
  const cumul = (s, r, j) => meilleurs(s, r.pts.slice(0, j)), total = s => Math.floor(meilleurs(s, s.notes.map(x => x.pts).concat(s.ride && !s.ride.note ? [s.ride.pts] : [])) + (s.bonus || 0) + 1e-6);
  const place = (s, j) => s.riv ? 1 + s.riv.filter(r => cumul(s, r, j) >= total(s)).length : 0;

  /* --- La série de vagues --- */
  // La première se voit bien ; les suivantes ne se devinent qu'à l'horizon, et l'horizon se trompe trois fois sur dix.
  function lancer(s) {
    const T = s.T, al = s.al, une = T.jeu === "prog" || T.jeu === "clapot" || T.n === 0; if (T.lieux) { s.lieu = T.lieux[s.i % T.lieux.length]; s.regle = { recif: "tube", orage: "ferme", couchant: "vrai", nuit: "plancton" }[s.lieu]; }
    const nb = une ? 1 : 3, L = []; for (let i = 0; i < nb; i++) { const pot = une ? 2 : 1 + Math.floor(al() * 3); L.push({ pot, dit: al() < 0.7 ? pot : 1 + Math.floor(al() * 3) }); }
    s.vagues = L; s.iv = 0; s.phase = "serie"; s.tp = 0; s.rame = -1; s.tenu = false; s.ride = null; dire(s, "serie");
  }
  const arrivee = (s, i) => REG.premier + i * REG.ecart;
  const qual = e => { e = Math.abs(e); return e <= REG.fen ? 1 : e >= REG.bon ? 0 : Math.pow(1 - (e - REG.fen) / (REG.bon - REG.fen), 1.2); };
  function lever(s) {
    const r = s.rame < 0 ? 0 : s.tp - s.rame, e = s.tp - arrivee(s, s.iv); s.rame = -1; if (e < -REG.bon) return; if (r < REG.rame) { dire(s, "sansrame"); return; }
    partir(s, qual(e), e);
  }
  // Les sections de la vague : molle, rapide ou creuse, tirées au départ ; la dernière est toujours franche.
  function sections(s, pot) {
    const T = s.T, al = s.al, L = [], vp = T.vp * [0, 0.97, 1, 1.035][pot], fin = T.jeu === "finale", nuit = s.lieu === "nuit", creux = fin && nuit ? 0.2 : T.creux; let t = 0, dernier = "";
    if (T.jeu === "prog") { const P0 = ["levre", "tube", "saut", "tube"]; for (let i = 0; i < 4; i++) { const k = P0[i], a = 1.6 + i * 3.2; L.push({ a: a - (i ? 0 : 1.6), k: k === "tube" ? "creuse" : "franche", cr: k === "tube" ? 0.95 : 0.2, vp }); } L.push({ a: 14.4, k: "franche", cr: 0.2, vp }); return L; }
    while (t < T.duree + 3) { const u = al(), k = t < 1.6 ? "franche" : u < creux && dernier !== "creuse" || creux > 0.8 && u < 0.92 ? "creuse" : u > 1 - T.mur && dernier !== "mur" ? "mur" : "franche"; L.push({ a: t, k, cr: k === "creuse" ? 0.95 : k === "mur" ? 0.32 : 0.18, vp: vp * (k === "mur" ? 1.07 : 1) }); t += k === "creuse" ? 3.4 + al() * 1.6 : 1.9 + al() * 1.3; dernier = k; }
    return L;
  }
  function partir(s, qu, e) {
    const T = s.T, g = s.vagues[s.iv], pot = g.pot, al = s.al, L = sections(s, pot), duree = T.duree, D = s.ride = {
      t: 0, duree, pot, q: 0.22 + 0.34 * qu, v: 0.88, vv: 0, vise: 0.42, S: 0.86 + 0.3 * qu, vp: L[0].vp, cr: L[0].cr, sec: L, cap: 0, mv: s.t, haut: 0, mou: 0, loin: 0, fig: null, tube: null, tubeN: 0, pts: 0, fautes: 0, tFig: -9, faits: {}, saut: 0, depart: qu, bas: 0.88, gig: 0, tAppui: -9,
      baisse: 0, nez: null, bal: 0, w: 0, dx: 0, lum: 0, secoue: 0, ferme: [], objets: [], prog: null, x: 0, fin: "",
    };
    if (s.regle === "ferme" || T.ferme) { const m = T.ferme || 1; for (let i = 0; i < m; i++) D.ferme.push({ t: duree * (i + 0.75) / (m + 0.35) + (al() - 0.5) * 1.4, vu: 0 }); }
    if (T.jeu === "prog") D.prog = [{ a: 1, b: 4.8, k: "levre", nom: "À LA LÈVRE" }, { a: 4.4, b: 8, k: "tube", nom: "TUBE" }, { a: 7.6, b: 11.2, k: "saut", nom: "SAUT" }, { a: 10.8, b: 15, k: "tube", nom: "TUBE" }];
    if (s.regle === "plancton") { let t = 2; while (t < duree - 0.6) { const n = 4 + Math.floor(al() * 3), v0 = 0.2 + al() * 0.5, a = (al() < 0.5 ? -1 : 1) * (0.05 + al() * 0.05); for (let i = 0; i < n; i++) D.objets.push({ k: "plancton", t: t + i * 0.2, v: borne(v0 + a * i, 0.14, 0.82), pris: 0 }); t += 1.7 + al() * 0.9; } }
    if (T.jeu === "clapot") { let t = 3.1, v0 = 0.5; while (t < duree - 0.8) { v0 = borne(v0 + (al() < 0.5 ? -1 : 1) * (0.16 + al() * 0.25), 0.16, 0.8); D.objets.push({ k: "clapot", t, v: v0, pris: 0 }); if (al() < 0.3) D.objets.push({ k: "clapot", t: t + 0.12, v: v0 > 0.5 ? v0 - 0.42 : v0 + 0.42, pris: 0 }); t += 1.25 + al() * 0.75; } }
    s.phase = "glisse"; s.tp = 0; s.tenu = false; s.stats.vagues++; if (qu >= 1) parfait(s); dire(s, "debout", { q: qu, e, pot });
  }

  /* --- La glisse --- */
  function compter(s, p) { const D = s.ride; D.pts += p * POT[D.pot] * (1 + 0.5 * D.lum) * s.mul; }
  function appui(s) {
    if (s.fini || s.tenu) return; s.tenu = true; if (s.phase === "serie") { s.rame = s.tp; dire(s, "rame"); return; }
    if (s.phase !== "glisse") return; const D = s.ride; if (s.t - D.tAppui < 0.5) gigoter(s, 0.34); if (s.phase !== "glisse") return; D.tAppui = s.t; D.mv = s.t; D.dx = 0; if (D.fig) { if (FIG[D.fig.k].air && D.fig.t > D.fig.d - 0.5) D.fig.pose = 1; } else if (D.v < 0.95) D.vise = borne(D.v + D.vv * 0.08, 0.02, 0.9);
  }
  function relache(s) {
    if (!s.tenu) return; s.tenu = false; if (s.phase === "serie") { lever(s); return; } if (s.phase !== "glisse") return; const D = s.ride; D.mv = s.t; if (D.fig || D.tube) return;
    if (D.v > REG.levre && (D.vv > 0.22 || D.haut > 0)) figure(s); else { if (D.vv > 0.5) gigoter(s, REG.gigote); else if (s.t - D.tAppui < 1.6) D.gig += 0.32; if (s.phase === "glisse" && D.v < 0.95) D.vise = borne(D.v, 0.05, 0.72); }
  }
  // Le doigt glisse : dv, part de la pente ; dx, décalage de côté (l'équilibre du longboard).
  function bouger(s, dv, dx) { if (s.phase !== "glisse") return; const D = s.ride; if (dx) D.dx = borne(D.dx + dx, -1, 1); if (!dv || !s.tenu) return; D.vise = borne(D.vise + dv, 0.02, 1.16); if (Math.abs(dv) > 0.0025) { D.cap += Math.abs(dv); if (D.cap > 0.05) { D.mv = s.t; D.cap = 0; } } }
  // Lâcher en pleine montée, tapoter, rater la lèvre : la planche oscille ; trop de gigotage, et c'est le bain.
  function gigoter(s, k) { const D = s.ride; D.gig += k; D.secoue = 0.5; faute(s); if (D.gig >= 1) tomber(s, "gigote"); else dire(s, "gigote"); }
  const fermeture = D => D.ferme.find(f => !f.vu || D.t < f.t + 0.35), section = (D, t) => { let r = D.sec[0]; for (const x of D.sec) if (x.a <= t) r = x; return r; };
  function figure(s) {
    const D = s.ride, f = fermeture(D), long0 = s.T.jeu === "nez", qv = D.haut > REG.grace ? Math.max(0.1, 0.85 - (D.haut - REG.grace) * 2.6) : D.v >= REG.parfait ? 1 : 0.1 + 0.75 * (D.v - REG.levre) / (REG.parfait - REG.levre);
    const k = f && !f.vu && f.t - D.t < 0.85 && f.t - D.t > -0.05 ? "suspension" : !long0 && D.S > 1.26 && D.vv > 0.45 ? "centrifugeuse" : !long0 && D.S > 1.12 && D.vv > 0.35 ? "effervescent" : D.q > 1.15 ? "retour" : D.q < 0.5 ? "capsule" : "pipette", F = FIG[k];
    if (k === "suspension") f.sauf = 1; D.fig = { k, t: 0, d: F.d, q: qv, v0: D.v, crit: borne(1.28 - 0.3 * Math.max(0, D.q), 0.7, 1.28), pose: 0, S: D.S, q0: D.q, el: borne(1 - (D.bas - 0.24) / 0.26, 0, 1) }; D.haut = 0; D.bas = 1; D.nez = null; dire(s, "figure", { fig: k, q: qv });
  }
  // Chaque figure réussie, différente de la précédente, monte le multiplicateur d'un demi-point, de 1 à 4 ; un geste moyen ou répété n'y touche pas ;
  // une faute le ramène à 1. Le tube et la marche au bord comptent comme des figures ; le départ canon monte toujours.
  // Les dernières secondes de la vague, le bouquet final, comptent moitié plus.
  const parfait = (s, k) => { const neuf = !k || k !== s.avant; if (k) s.avant = k; if (neuf) s.mul = Math.min(REG.mulMax, s.mul + 0.5); return neuf; }, faute = s => { s.mul = 1; if (s.ride) s.ride.fautes++; };
  const bouquet = D => D.t > D.duree - REG.finalT, multi = s => bouquet(s.ride) ? REG.finalK : 1;
  function poser(s) {
    const D = s.ride, f = D.fig, F = FIG[f.k], air = F.air, rec = air ? (f.pose ? 1.25 : 0.65) : 1, deja = D.faits[f.k] || 0, bien = f.q > 0.8 && f.el > 0.6 && rec >= 1; D.tFig = s.t; D.faits[f.k] = deja + 1;
    let p = F.p * (0.12 + 0.88 * f.q * f.q) * (0.08 + 0.92 * Math.pow(f.el, 1.5)) * borne((f.S - 0.55) / 0.45, 0.2, 1.1) * f.crit * rec * Math.pow(0.62, deja) * multi(s), double = false, ordo = false; const m = D.prog && D.prog.find(x => !x.fait && D.t >= x.a && D.t <= x.b && (x.k === "saut" ? air : x.k === "levre"));
    if (m) { m.fait = 1; p *= 2; double = true; } if (s.ordo) { const o = s.ordo.find(x => !x.fait && (x.k === f.k || x.k === "effervescent" && air)); if (o && f.q > 0.5) { o.fait = 1; ordo = true; p += 55; } }
    compter(s, p); const gagne = Math.round(p * POT[D.pot] * (1 + 0.5 * D.lum) * s.mul); const neuf = bien && parfait(s, f.k); if (f.q < 0.34) { D.fig = null; gigoter(s, 0.4); if (s.phase !== "glisse") return; } s.stats.figures++; if (air) s.stats.sauts++; D.fig = null; D.v = 0.52; D.vv = -0.7; D.vise = 0.36; D.mv = s.t; D.S = Math.max(0.8, f.S * F.g + (air && !f.pose ? -0.12 : 0)); dire(s, "pose", { fig: f.k, q: f.q, pts: gagne, bien, neuf, rec, air, double, ordo, bouquet: bouquet(D) });
  }
  function tomber(s, quoi) { const D = s.ride; faute(s); if (D.tube) sortirTube(s, false); D.fin = "chute"; D.quoi = quoi; D.fig = null; D.nez = null; s.phase = "chute"; s.tp = 0; s.tenu = false; dire(s, "chute", { quoi }); }
  function finir(s, k) { const D = s.ride; D.fin = k; if (D.nez && D.nez.t > 1.4) s.stats.figures++; D.nez = null; if (k === "finie") { D.sans = !D.fautes && Object.keys(D.faits).length > 1; D.prime = Math.round(D.pts * (D.sans ? 0.2 : 0.12)); D.pts += D.prime; } s.phase = "sortie"; s.tp = 0; s.tenu = false; dire(s, k); }
  function sortirTube(s, propre) {
    const D = s.ride, u = D.tube; D.tube = null; s.stats.tube += u.t; s.stats.long = Math.max(s.stats.long, u.t); if (!propre) { dire(s, "tubeferme"); return; }
    if (u.t < 0.35) return; const deja = D.faits.tube || 0; D.tFig = s.t; D.faits.tube = deja + 1; let p = 14 + u.pts * 0.35 * multi(s); const m = D.prog && D.prog.find(x => !x.fait && x.k === "tube" && D.t >= x.a && D.t <= x.b + 0.6); if (m) { m.fait = 1; p += u.pts; }
    compter(s, p); D.S = Math.max(D.S, 1.16); dire(s, "sorti", { pts: Math.round((p + u.pts) * POT[D.pot] * s.mul), t: u.t, double: !!m }); if (u.t > 1) parfait(s, "tube");
  }
  function glisser(s, dt) {
    const D = s.ride, T = s.T, sec = section(D, D.t); D.t += dt; D.cr += (sec.cr - D.cr) * Math.min(1, dt * (sec.cr > D.cr ? 1.7 : 1.25)); D.vp += (sec.vp - D.vp) * Math.min(1, dt * 1.6); D.lum = Math.max(0, D.lum - dt * 0.09); D.gig = Math.max(0, D.gig - dt * 0.1); D.bas = Math.min(D.bas, D.v); D.secoue = Math.max(0, D.secoue - dt); D.x += D.S * dt;
    // Une section qui se ferme : la lèvre s'écroule d'un coup devant le surfeur.
    for (const f of D.ferme) if (!f.vu && D.t >= f.t) { f.vu = 1; if (f.sauf) dire(s, "dessus"); else if (D.v < 0.34 && D.S > 0.98) { D.saut = Math.min(0.4, Math.max(0, D.q - 0.12)); compter(s, 22); dire(s, "dessous", { pts: Math.round(22 * POT[D.pot]) }); } else { D.saut = Math.max(0.3, D.q + 0.12); D.mou += T.tol * 0.35; dire(s, "ecroule"); } } else if (!f.avis && D.t >= f.t - 1.75) { f.avis = 1; dire(s, "avis"); }
    if (D.saut > 0) { const a = Math.min(D.saut, dt * 2.4); D.saut -= a; D.q -= a; }
    if (D.fig) {
      const f = D.fig, F = FIG[f.k]; f.t += dt; const u = f.t / f.d; D.q = Math.max(-0.1, D.q + (f.k === "retour" ? borne(0.4 - f.q0, -1.4, 0) : F.dq) / f.d * dt); D.v = mel(1, 0.52, doux(u * 1.05)); D.vv = 0; D.mou = Math.max(0, D.mou - dt); if (f.t >= f.d) poser(s); if (f.k !== "retour") fuir(s, dt); return;
    }
    // La pente : la planche suit le doigt ; la vitesse vient de la descente.
    const cible = s.tenu ? D.vise : Math.min(D.vise, 0.72), vm = REG.vmax * borne(0.55 + 0.5 * D.S, 0.8, 1.35), k = REG.vise; D.vv += ((cible - D.v) * k * k - 2 * k * D.vv) * dt; D.vv = borne(D.vv, -vm, vm); let nv = D.v + D.vv * dt; if (nv < 0.02) { nv = 0.02; D.vv = 0; }
    if (nv >= 1) { nv = 1; D.vv = 0; D.haut += dt; if (D.haut > REG.attente) { D.haut = 0; D.S *= 0.86; D.vise = 0.45; faute(s); dire(s, "tard"); } } else if (nv < 0.97) D.haut = 0;
    const dv = nv - D.v; D.v = nv; const pente = borne(1.15 - 0.3 * Math.max(0, D.q - 0.4), 0.35, 1.15); if (D.S < 1.62) D.S += dv < 0 ? -dv * REG.gain * pente : 0; if (dv > 0) D.S -= dv * REG.perte;
    const immobile = s.tenu && s.t - D.mv > 0.26 && Math.abs(D.vv) < 0.35; D.baisse += ((immobile || D.tube && s.tenu ? 1 : 0) - D.baisse) * Math.min(1, dt * 7);
    if (D.tube) dansTube(s, dt); else {
      if (T.jeu === "nez") surNez(s, dt, immobile);
      // La vitesse d'équilibre : bonne à mi-pente, faible au creux (plat), en haut (on freine) et loin sur l'épaule (plus de pente).
      const base = (D.v < 0.1 ? 0.9 : D.v < 0.5 ? 1.05 : 1.05 - 0.36 * (D.v - 0.5)) + 0.16 * borne(0.55 - D.q, 0, 0.7), Sc = base * (D.vp * 0.35 + 0.65) - REG.epaule * Math.max(0, D.q - 1.2) - (D.nez ? 0 : immobile ? REG.baisse : s.tenu ? 0 : REG.debout); D.S += (Sc - D.S) * REG.rappel * dt; D.S = borne(D.S, 0.55, T.jeu === "nez" ? 1.3 : 1.7);
      if (D.q < 0) { if (D.cr > REG.creux && s.tenu && D.v < 0.86 && D.v > 0.08) { D.tube = { t: 0, pts: 0, prof: 0, f: s.al() * 6.3 }; D.mou = 0; dire(s, "tube"); } else { if (!D.mou) { faute(s); dire(s, "mousse"); } D.mou += dt; D.S += 0.16 * dt; if (D.mou > T.tol) { tomber(s, "mousse"); return; } } }
      else { D.mou = Math.max(0, D.mou - dt * 0.7); if (D.q < 1.5 && !D.nez) compter(s, REG.poche * (D.q < 0.8 ? 1 : 0.4) * dt); }
    }
    fuir(s, dt); if (s.phase !== "glisse") return;
    for (const o of D.objets) if (!o.pris && D.t >= o.t - 0.045) { if (D.t > o.t + 0.07) { o.pris = 2; if (o.k === "clapot" && Math.abs(o.v - D.v) < 0.27) { compter(s, 11); dire(s, "frole"); } continue; } if (Math.abs(o.v - D.v) < (o.k === "clapot" ? 0.12 : 0.115)) { o.pris = 1; if (o.k === "plancton") { D.lum = Math.min(1, D.lum + 0.13); compter(s, 5); dire(s, "plancton"); } else { D.S = Math.max(0.6, D.S - 0.3); D.secoue = 0.6; faute(s); dire(s, "clapot"); } } }
    if (T.jeu === "clapot" && !D.tube && D.q > 0 && D.q < 1.3) compter(s, 7 * dt);
    if (D.t >= D.duree && !D.tube && D.q > -0.02) { finir(s, "finie"); return; } if (D.t > D.duree + 2.5) { if (D.tube) sortirTube(s, true); finir(s, "finie"); return; }
    if (D.q > 2.5) { D.loin += dt; if (D.loin > 1.1) finir(s, "perdue"); } else D.loin = Math.max(0, D.loin - dt);
  }
  const fuir = (s, dt) => { const D = s.ride; D.q = Math.min(3.2, D.q + (D.S - D.vp) * REG.fuite * dt); };
  // Dans le tube : plus haut, on s'enfonce ; plus bas, on ressort. La vague respire, il faut accompagner.
  function dansTube(s, dt) {
    const D = s.ride, u = D.tube; u.t += dt; const pr = borne(-D.q / REG.tube, 0, 1), c = 0.42 + 0.05 * Math.sin(u.t * 1.9 + u.f), Sc = D.vp + (c - D.v) * 0.95 - 0.02; D.S += (Sc - D.S) * 2.6 * dt; u.prof = Math.max(u.prof, pr);
    const p = (s.T.jeu === "cristal" ? 34 : 30) * (0.7 + 1.1 * pr) * (1 + 0.12 * Math.min(4, u.t)) * (u.t > 4 ? 0.5 : 1) * dt; u.pts += p; compter(s, p); u.haut = s.tenu ? Math.max(0, (u.haut || 0) - dt * 2) : (u.haut || 0) + dt;
    if (D.q > 0.06) { sortirTube(s, true); return; } if (u.haut > 0.7) { tomber(s, "debout"); return; } if (D.v > 0.84 - 0.12 * pr) { tomber(s, "plafond"); return; } if (D.q < -REG.tube) { tomber(s, "avale"); return; }
    if (D.cr < REG.creux - REG.avale) tomber(s, "ferme"); else if (!u.avis && section(D, D.t + 0.95).cr < 0.5) { u.avis = 1; dire(s, "vite"); }
  }
  // Le longboard : immobile à mi-pente, on marche jusqu'au bout de la planche ; il faut alors garder l'équilibre en glissant de côté.
  function surNez(s, dt, immobile) {
    const D = s.ride; if (!D.nez) { if (immobile && D.v > 0.22 && D.v < 0.86 && D.q > 0.05 && s.t - (D.tNez || -9) > 0.7) { D.nez = { t: 0, pts: 0, f: s.al() * 6.3 }; D.bal = (s.al() - 0.5) * 0.3; D.w = 0; D.dx = 0; dire(s, "nez"); } return; }
    const u = D.nez; u.t += dt; const m = Math.min(1, u.t / 0.7), pousse = (0.42 * Math.sin(u.t * 1.7 + u.f) + 0.24 * Math.sin(u.t * 3.1 + u.f * 2)) * (0.8 + 0.62 * u.t); D.w += (D.bal * 1.5 + pousse * m + D.dx * 3.1 - D.w * 1.7) * dt; D.bal += D.w * dt;
    if (m >= 1) { const p = 7 * (1 + 0.5 * Math.min(6, u.t)) * (1.25 - 0.7 * Math.abs(D.bal)) * dt; u.pts += p; compter(s, p); }
    const quitte = k => { const pts = Math.round(u.pts * POT[D.pot] * s.mul); if (k && u.t > 1.4) { D.tFig = s.t; parfait(s, "nez"); compter(s, u.pts * 0.2); s.stats.figures++; } D.nez = null; D.tNez = s.t; dire(s, k ? "recule" : "glissade", { pts, t: u.t }); };
    if (Math.abs(D.bal) > 1) { D.S -= 0.2; D.secoue = 0.6; faute(s); quitte(false); D.tNez = s.t + 0.6; } else if (!s.tenu || Math.abs(D.vv) > 0.42) quitte(true);
  }
  function petit(s, dt) {
    s.t += dt; s.tp += dt;
    if (s.phase === "serie") { if (s.tp > arrivee(s, s.iv) + REG.bon) { dire(s, "passee"); s.iv++; if (s.iv >= s.vagues.length && s.i === 0 && !s.revenue) { s.revenue = 1; lancer(s); } else if (s.iv >= s.vagues.length) { s.notes.push({ pts: 0, pot: 0, fin: "manquee" }); s.phase = "bilan"; s.tp = 0; s.tenu = false; s.rame = -1; dire(s, "manquee"); } } }
    else if (s.phase === "glisse") glisser(s, dt);
    else if (s.phase === "chute" || s.phase === "sortie") { if (s.tp >= REG[s.phase]) noter(s); }
    else if (s.phase === "bilan") { if (s.tp >= REG.bilan) suivant(s); } else if (s.phase === "rival") { if (s.tp >= REG.rival) avancer(s); }
  }
  function noter(s) { const D = s.ride, pts = Math.floor(D.pts); s.notes.push({ pts, pot: D.pot, fin: D.fin, quoi: D.quoi }); D.note = 1; s.stats.meilleure = Math.max(s.stats.meilleure, pts); s.phase = "bilan"; s.tp = 0; dire(s, "bilan"); }
  function suivant(s) { if (s.riv) { s.phase = "rival"; s.tp = 0; dire(s, "rival"); } else avancer(s); }
  function avancer(s) {
    s.i++; if (s.i < s.T.nb) { lancer(s); return; }
    s.fini = true; s.phase = "fin"; s.place = place(s, s.T.nb); s.reussi = s.riv ? s.place <= s.T.k : total(s) >= s.T.obj; dire(s, "fin");
  }
  const passer = s => { if ((s.phase === "bilan" || s.phase === "rival") && s.tp > 0.35) { if (s.phase === "bilan") suivant(s); else avancer(s); return true; } return false; };
  // Pas fixes sur le temps réel : un appareil lent ne ralentit pas le jeu.
  function pas(s, dt) { s.acc += Math.min(0.5, dt); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; petit(s, PAS); } }
  // Le score : la base du niveau quand l'objectif est tout juste atteint, trois fois plus au total exceptionnel.
  function score(s) {
    const c = 1 + s.n / 2, t = total(s); let r = t >= s.cible ? 1 + 2 * (t - s.cible) / Math.max(1, Math.max(s.T.max, s.cible * 1.2) - s.cible) : t / s.cible * 0.99;
    // Au-delà de deux fois la base, la courbe s'aplatit : l'or se mérite, le platine reste rare.
    if (r > 2) { const x = r - 2; r = 2 + 0.43 * (1 - Math.exp(-x / 0.46)) + 0.016 * x; } return Math.min(3000 * c, Math.floor(1000 * c * r / 10) * 10);
  }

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
  const SOMMET = "attribute vec3 p;attribute vec3 n;attribute vec3 a;uniform vec4 C;uniform vec4 K;uniform vec4 E;varying vec3 P;varying vec3 M;varying vec3 A;void main(){P=p;M=n;A=a;vec3 d=p-C.xyz;float w=-d.x*K.x-d.z*K.y;float X=d.x*K.y-d.z*K.x;gl_Position=vec4(K.z*w+E.x*X,K.w*w+E.y*d.y,w-.12,w);}";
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
  const CIEL = `precision highp float;varying vec2 X;uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 cp;uniform vec3 sc;uniform vec4 so;uniform vec4 nu;uniform vec3 no;uniform vec3 nl;uniform vec4 nv;uniform vec2 ta;
float h(vec2 p){p=fract(p*vec2(.1031,.1131));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float b(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){s+=a*v(p);p=m*p+3.1;a*=.5;}return s;}
void main(){
  float x=X.x*ta.x,e=X.y*ta.y;vec2 d=vec2(x-so.x,(e-so.y)*1.25);float ds=length(d),pres=exp(-ds/so.w),cote=exp(-abs(x-so.x)/170.);
  float u=e/ta.y;vec3 c=mix(c0,c1,smoothstep(0.,.42,u));c=mix(c,c2,smoothstep(.28,1.05,u));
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
      const O0 = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "high-performance" }; if (/[?&]facettes=oui/.test(location.search)) return null; let c = toile(360, 582), gl = c.getContext("webgl", Object.assign({ failIfMajorPerformanceCaveat: true }, O0)), lente = false; if (!gl) { lente = true; c = toile(360, 582); gl = c.getContext("webgl", O0); } if (!gl) return null;
      const pr = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, COULEUR]]) { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); } gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("liaison"); gl.useProgram(pr);
      const U = {}; for (const k of ["C", "K", "E", "L", "prof", "corps", "clair", "ecume", "ombre", "haut", "hori", "feu", "R", "Q", "S", "J"]) U[k] = gl.getUniformLocation(pr, k); const g = grain(), tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.n, g.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, g.D); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      const pc = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 X;void main(){X=p*.5+.5;gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, CIEL]]) { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pc, o); } gl.linkProgram(pc); const UC = {}; for (const k of ["c0", "c1", "c2", "cp", "sc", "so", "nu", "no", "nl", "nv", "ta"]) UC[k] = gl.getUniformLocation(pc, k); const bc = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bc); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const tas = (T, I) => { const b = gl.createBuffer(), e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); return { b, e, T, n: I.length }; }, B1 = tas(nappe, I_NAPPE), B2 = tas(levre, I_LEVRE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
      const pose = q => { gl.bindBuffer(gl.ARRAY_BUFFER, q.b); if (q.neuf) { gl.bufferData(gl.ARRAY_BUFFER, q.T, gl.DYNAMIC_DRAW); q.neuf = 0; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.e);["p", "n", "a"].forEach((k, i) => { const l = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, CV * 4, i * 12); }); };
      let mort = false; c.addEventListener("webglcontextlost", e => { e.preventDefault(); mort = true; PEINTRE = null; });
      const rgb = c0 => hex(c0).map(x => x / 255);
      return PEINTRE = {
        c, lente, perdre: () => { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }, mort: () => mort, neuf() { B1.neuf = B2.neuf = 1; },
        // Le ciel, peint une fois par lieu : S0, ses couleurs, son astre, ses nuages.
        ciel(S0, w, h) {
          c.width = w; c.height = h; gl.viewport(0, 0, w, h); gl.useProgram(pc); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); for (const k of ["c0", "c1", "c2", "cp", "sc", "no", "nl"]) gl.uniform3fv(UC[k], rgb(S0[k])); gl.uniform4f(UC.so, S0.so[0], S0.so[1], S0.so[2], S0.so[3]); gl.uniform4f(UC.nu, ...S0.nu); gl.uniform4f(UC.nv, ...(S0.nv || [0, 0, 0, 0])); gl.uniform2f(UC.ta, W, 340);
          gl.bindBuffer(gl.ARRAY_BUFFER, bc); const l = gl.getAttribLocation(pc, "p"); for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST); return c;
        },
        // quoi : "tout" (nappe et lèvre), "nappe", ou "levre" seule sur fond transparent.
        peindre(quoi, k, M, m, larg, haut) {
          const w = Math.round(larg), h = Math.round(haut); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const f = k.F;
          gl.uniform4f(U.C, k.x, k.y, k.z, 0); gl.uniform4f(U.K, k.sa, k.ca, (k.cx - W / 2) / (W / 2), 1 - 2 * (k.hy - HV) / (H - HV)); gl.uniform4f(U.E, f / (W / 2), 2 * f / (H - HV), 0, 0); const l = Math.hypot(...M.soleil); gl.uniform3f(U.L, M.soleil[0] / l, M.soleil[1] / l, M.soleil[2] / l); for (const q of ["prof", "corps", "clair", "ecume", "ombre", "haut", "hori", "feu"]) gl.uniform3fv(U[q], rgb(M[q]));
          gl.uniform4f(U.Q, M.ride, M.trans, M.reflet, M.eclat); gl.uniform4f(U.S, (M.mou || 0), M.brume, 1, k.D); gl.uniform4f(U.J, M.lumineux ? 1 : 0, m.sx || 0, m.sy || 0, m.feu || 0);
          if (quoi !== "levre") { gl.disable(gl.BLEND); gl.uniform4f(U.R, m.def, m.t, 1, 0); pose(B1); gl.drawElements(gl.TRIANGLES, B1.n, gl.UNSIGNED_SHORT, 0); } if (quoi !== "nappe") { gl.enable(gl.BLEND); gl.uniform4f(U.R, m.def, m.t, m.voile === undefined ? 1 : m.voile, 1); pose(B2); gl.drawElements(gl.TRIANGLES, B2.n, gl.UNSIGNED_SHORT, 0); } return c;
        },
      };
    } catch (e) { return PEINTRE = null; }
  }
  const HV = 58;   // haut de la vue, sous le tableau de marque
  // Sans carte graphique : les mêmes facettes, peintes une à une, de l'horizon vers l'œil.
  function facettes(g, quoi, k, M, m) {
    const px = (T, i) => { const dx = T[i] - k.x, dy = T[i + 1] - k.y, dz = T[i + 2] - k.z, w = -dx * k.sa - dz * k.ca; return w < 0.12 ? null : [k.cx + k.F * (dx * k.ca - dz * k.sa) / w, k.hy - k.F * dy / w, w]; }, pf = hex(M.prof), co = hex(M.corps), cl = hex(M.clair), ec = hex(M.ecume), ho = hex(M.hori);
    const bande = (T, nx, nz, al) => { const L = []; for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = (i * nz + j) * CV, P0 = [px(T, a), px(T, a + CV), px(T, a + nz * CV + CV), px(T, a + nz * CV)]; if (P0.some(p => !p)) continue; const X0 = Math.min(...P0.map(p => p[0])), X1 = Math.max(...P0.map(p => p[0])); if (X1 < 0 || X0 > W) continue; L.push([P0[0][2] + P0[2][2], P0, a]); } L.sort((a, b) => b[0] - a[0]);
      for (const [d, P0, a] of L) { const mi = 1 - T[a + 8], jo = borne(0.5 + 0.5 * T[a + 4], 0, 1), tr = borne(Math.pow(mi, 1.3) * M.trans * 0.9, 0, 1), f = borne((T[a + 7] - 0.42) * 1.5 + 0.12 * Math.sin((T[a] + m.def) * 21 + T[a + 6] * 9), 0, 1), br = 1 - Math.exp(-Math.max(0, d / 2 - k.D) * M.brume), z = [0, 1, 2].map(i => Math.round(mel(mel(mel(mel(pf[i], co[i], borne(jo * 0.75 + mi * 0.5, 0, 1)), cl[i], tr), ec[i], f), ho[i], br))); g.fillStyle = g.strokeStyle = "rgba(" + z + "," + (al ? 0.72 + 0.28 * f : 1) + ")"; g.lineWidth = 0.7; poly(g, P0); g.fill(); if (!al) g.stroke(); } };
    if (quoi !== "levre") bande(nappe, NX, NZ, 0); if (quoi !== "nappe") bande(levre, XL, NL, 1);
  }

  /* ================= Les lieux ================= */
  // Ciel (voir CIEL), eau (couleurs, puis ride, trans : lumière qui traverse, reflet, éclat, brume), soleil : direction vers l'astre ;
  // oeil : hauteur de l'œil ; amb : teinte posée sur le surfeur ; vent : embruns arrachés à la lèvre ; pluie.
  const LIEUX = {
    matin: { ciel: { c0: "#F6D9C4", c1: "#C9D3E0", c2: "#8FA9C8", cp: "#FFE9C2", sc: "#FFF4DA", so: [96, 74, 11, 92], nu: [0.5, 1, 0.34, 0.9], no: "#B9BFD2", nl: "#F7EFEA", nv: [0.5, 0, 0, 0.5] }, eau: { prof: "#2B5B68", corps: "#5E9C9C", clair: "#BFE8CF", ecume: "#FFFDF6", ombre: "#A9BECB", haut: "#9DB6CF", hori: "#EBD9CF", feu: "#FFE6BE", ride: 0.7, trans: 0.95, reflet: 0.95, eclat: 0.5, brume: 0.085 }, oeil: 0.86, amb: ["#E8C7A8", 0.1], vent: 0.25 },
    plage: { ciel: { c0: "#CDEBF5", c1: "#6DBCEB", c2: "#1E74C8", cp: "#F2FBFF", sc: "#FFFDF0", so: [262, 250, 15, 60], nu: [0.47, 1, 0.24, 0.8], no: "#A9C4DC", nl: "#FFFFFF", nv: [0.3, 0, 0, 0] }, eau: { prof: "#04506B", corps: "#0C93A8", clair: "#7DF0CF", ecume: "#FFFFFF", ombre: "#93BDD6", haut: "#2F86D2", hori: "#BFE3F2", feu: "#FFF6DA", ride: 1, trans: 1.15, reflet: 0.8, eclat: 1, brume: 0.025 }, oeil: 0.8, vent: 0.8 },
    recif: { ciel: { c0: "#D6F1F2", c1: "#7CC9EC", c2: "#2B7FD0", cp: "#FFFFFF", sc: "#FFFDF0", so: [70, 268, 15, 70], nu: [0.55, 1, 0.22, 0.75], no: "#9DB9D6", nl: "#FFFFFF", nv: [0.15, 0, 0, 0] }, eau: { prof: "#006E8C", corps: "#0FB5B8", clair: "#A6FFDF", ecume: "#FFFFFF", ombre: "#8CC6D6", haut: "#3C93DA", hori: "#C6ECF2", feu: "#FFF8E0", ride: 0.85, trans: 1.3, reflet: 0.75, eclat: 1.1, brume: 0.02 }, oeil: 0.72, vent: 1 },
    orage: { ciel: { c0: "#8A9A9C", c1: "#4E5C6B", c2: "#2B3445", cp: "#C9CFB8", sc: "#E8E6C6", so: [250, 46, 0, 70], nu: [0.78, 1, 0.42, 1.05], no: "#2C3443", nl: "#77858F", nv: [0, 0, 0, 0.9] }, eau: { prof: "#0D2A2E", corps: "#2C6560", clair: "#8FC7A4", ecume: "#E9F0EE", ombre: "#6F8791", haut: "#3B4757", hori: "#87979A", feu: "#DDE2C2", ride: 1.7, trans: 0.75, reflet: 0.85, eclat: 0.25, brume: 0.07 }, oeil: 0.86, amb: ["#39485A", 0.24], vent: 1.6, pluie: 1, houle: 2.1 },
    lagon: { ciel: { c0: "#FFE3BE", c1: "#A9D3E2", c2: "#4F97CC", cp: "#FFF0C8", sc: "#FFF3CF", so: [84, 96, 13, 105], nu: [0.45, 1, 0.3, 0.8], no: "#B7B3CB", nl: "#FFF4E6", nv: [0.55, 0, 0, 0.3] }, eau: { prof: "#0C6672", corps: "#35ADA2", clair: "#D8F7B8", ecume: "#FFFDF2", ombre: "#A9C4C8", haut: "#6FAFD4", hori: "#F6E2C6", feu: "#FFE8B4", ride: 0.5, trans: 1.1, reflet: 1, eclat: 0.9, brume: 0.04 }, oeil: 0.9, amb: ["#FFD59A", 0.1], vent: 0.15 },
    couchant: { ciel: { c0: "#F58B4C", c1: "#C98A92", c2: "#3B4A83", cp: "#FFCB6B", sc: "#FFD27A", so: [238, 40, 18, 74], nu: [0.52, 1, 0.3, 0.95], no: "#5B4470", nl: "#E58F74", nv: [0.75, 0, 0, 1] }, eau: { prof: "#0D1436", corps: "#38507E", clair: "#FFB65E", ecume: "#FFE3CB", ombre: "#8B6C8C", haut: "#5D6A9C", hori: "#F0986A", feu: "#FFC873", ride: 0.85, trans: 1.05, reflet: 1.05, eclat: 1.5, brume: 0.045 }, oeil: 0.95, amb: ["#7A3A5A", 0.26], bord: "#FFCB7A", vent: 0.9, basL: 0.12 },
    bassin: { salle: 1, ciel: null, eau: { prof: "#0B4FA0", corps: "#1F93DA", clair: "#A8F0FF", ecume: "#FFFFFF", ombre: "#8DB4E0", haut: "#6C7FC4", hori: "#8FA6DC", feu: "#EAF4FF", ride: 0.55, trans: 1.15, reflet: 0.95, eclat: 1, brume: 0.012 }, oeil: 0.82, vent: 0 },
    nuit: { ciel: { c0: "#2A3C7A", c1: "#141B4E", c2: "#070A26", cp: "#5F7DC0", sc: "#FFF7DC", so: [276, 214, 14, 70], nu: [0.46, 1, 0.3, 0.8], no: "#10163C", nl: "#3A4A86", nv: [0.25, 1, 0, 0.3] }, eau: { prof: "#050B26", corps: "#0D2450", clair: "#1B5C86", ecume: "#4DF3FF", ombre: "#0B3A78", haut: "#141C50", hori: "#263874", feu: "#DCE8FF", ride: 0.9, trans: 0.55, reflet: 0.8, eclat: 0.55, brume: 0.03 }, oeil: 0.84, amb: ["#101A55", 0.42], bord: "#6FF6FF", vent: 0.5, lumineux: 1, nuit: 1 },
    geante: { ciel: { c0: "#DCE4E6", c1: "#9DB7C9", c2: "#51799F", cp: "#FFF7E2", sc: "#FFFBEA", so: [250, 236, 13, 100], nu: [0.6, 1, 0.34, 0.95], no: "#8295A9", nl: "#F2F5F6", nv: [0.7, 0, 0, 0.4] }, eau: { prof: "#062B3E", corps: "#17606E", clair: "#7FD8BE", ecume: "#FAFEFF", ombre: "#88A7B9", haut: "#5E86A8", hori: "#D3DEE2", feu: "#FFF4DC", ride: 1.25, trans: 0.85, reflet: 0.85, eclat: 0.6, brume: 0.05 }, oeil: 0.7, amb: ["#7E98AC", 0.08], vent: 2, houle: 1.5 },
    cristal: { ciel: { c0: "#E6FBF4", c1: "#8FE0E6", c2: "#2E9BD2", cp: "#FFFFFF", sc: "#FFFFF2", so: [180, 180, 17, 120], nu: [0.38, 1, 0.25, 0.8], no: "#B9DCE8", nl: "#FFFFFF", nv: [0.4, 0, 0, 0] }, eau: { prof: "#00909C", corps: "#35D6CC", clair: "#DBFFF0", ecume: "#FFFFFF", ombre: "#A4DEE2", haut: "#53B4E2", hori: "#D7F6F2", feu: "#FFFDEA", ride: 0.6, trans: 1.35, reflet: 0.7, eclat: 1.3, brume: 0.02 }, oeil: 0.66, vent: 0.8 },
  };
  const mots = (g, t, x, y, px, c, al) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(t, x, y); };
  const FO = 420, CX = 190, HY = 362, AL = 50 * PI / 180;
  // La direction du soleil, d'après sa place à l'écran.
  function versSoleil(L) { const s0 = L.ciel ? L.ciel.so : [180, 260], a = (s0[0] - CX) / FO, b = s0[1] / FO, sa = Math.sin(AL), ca = Math.cos(AL); return [-sa + a * ca, b + (L.basL || 0), -ca - a * sa]; }
  const CIELS = {};
  function ciel(nom) {
    if (CIELS[nom]) return CIELS[nom]; const L = LIEUX[nom], S = L.ciel, k = 1.6, c = toile(W * k, 340 * k), g = c.getContext("2d"), p = peintre();
    if (S && p) g.drawImage(p.ciel(S, c.width, c.height), 0, 0); else if (S) { g.fillStyle = lin(g, 0, c.height, 0, 0, [S.c0, [0.4, S.c1], S.c2]); g.fillRect(0, 0, c.width, c.height); }
    g.scale(k, k); if (S && !p) { lueur(g, S.so[0], 340 - S.so[1], S.so[3] * 1.3, S.cp, 0.55); if (S.so[2]) rond(g, S.so[0], 340 - S.so[1], S.so[2], S.sc); }
    if (DECORS[nom]) DECORS[nom](g, 340, melange(nom.length * 13 + 5)); return CIELS[nom] = c;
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
  function plier(A, Z, l1, l2, dir) { let d = plus(Z, A, -1), D = long3(d) || 0.001; const M = l1 + l2 - 0.002; if (D > M) { Z = plus(A, d, M / D); d = plus(Z, A, -1); D = M; } d = d.map(x => x / D); const u = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)); return [plus(plus(A, d, u), unit(plus(dir, d, -scal(dir, d))), h), Z]; }
  // hh, hf, hc : bassin (haut, avant, côté) ; bf, bc : buste penché vers l'avant, vers la poitrine ; tw : épaules tournées ; pa, pr : pieds avant et arrière le long de la planche ;
  // ma, mr : mains avant et arrière [avant, haut, côté] depuis les épaules ; pl : à plat ventre ; as : assis ; rg : regard vers l'avant.
  const POSES = {
    glisse: { hh: 0.6, hf: -0.04, hc: 0.04, bf: 0.14, bc: 0.3, tw: 0.35, pa: 0.36, pr: -0.42, ma: [0.52, -0.02, 0.2], mr: [-0.5, 0.06, 0.12], rg: 0.75 },
    creux: { hh: 0.46, hf: -0.02, hc: 0.12, bf: 0.3, bc: 0.5, tw: 0.6, pa: 0.38, pr: -0.44, ma: [0.5, -0.12, 0.3], mr: [-0.42, 0.16, -0.05], rg: 0.8 },
    monte: { hh: 0.66, hf: -0.1, hc: -0.02, bf: 0.02, bc: 0.12, tw: 0.15, pa: 0.36, pr: -0.42, ma: [0.45, 0.24, 0.12], mr: [-0.45, 0.2, 0.18], rg: 0.7 },
    baisse: { hh: 0.34, hf: -0.1, hc: 0.06, bf: 0.55, bc: 0.42, tw: 0.5, pa: 0.4, pr: -0.42, ma: [0.5, -0.1, 0.02], mr: [-0.36, 0.02, -0.42], rg: 0.95 },
    vire: { hh: 0.48, hf: -0.12, hc: 0.02, bf: -0.1, bc: 0.45, tw: -0.75, pa: 0.38, pr: -0.44, ma: [0.12, 0.05, 0.56], mr: [-0.52, 0.3, 0.05], rg: -0.2 },
    saut: { hh: 0.36, hf: -0.02, hc: 0.08, bf: 0.25, bc: 0.62, tw: 0.1, pa: 0.34, pr: -0.36, ma: [0.38, 0.42, 0.2], mr: [-0.02, -0.54, 0.1], rg: 0.5 },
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
    for (const [k, q, pied, m] of [["a", 1, p.pa, p.ma], ["r", -1, p.pr, p.mr]]) { const he = J["h" + k] = plus(J.h, ax, q * 0.09), ch0 = au(pied, 0.09, -0.03); [J["g" + k], J["p" + k]] = plier(he, ch0, CUISSE, TIBIA, plus(plus(plus([0, 0, 0], s, 1), f, q * 0.75), n, 0.25)); J["o" + k] = plus(plus(J["p" + k], s, 0.13), n, -0.045); const e = J["e" + k] = plus(J.n0, ax, q * 0.185); [J["k" + k], J["m" + k]] = plier(e, plus(plus(plus(e, f, m[0]), n, m[1]), s, m[2]), BRAS, AVANT, plus(plus([0, 0, 0], n, -0.8), ax, q * 0.6)); }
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

  /* ================= Le pilote de démonstration ================= */
  // Un surfeur régulier : il sert aux démonstrations des règles et au banc d'essai. A : les gestes (appui, relache, bouger) ; m : sa mémoire.
  function auto(s, m, A, dt) {
    if (s.phase === "serie") { const V0 = s.vagues, k = s.iv, d = s.tp - arrivee(s, k), prend = k === V0.length - 1 || V0[k].pot >= Math.max(2, ...V0.slice(k + 1).map(x => x.dit)); if (prend && !s.tenu && d > -1.15 && d < -0.45) A.appui(); if (s.tenu && d >= -0.02) { A.relache(); m.mode = "bas"; m.r = s.t; } return; }
    if (s.phase !== "glisse") { if (s.tenu) A.relache(); return; } const D = s.ride; if (D.fig) { if (!s.tenu && D.fig.t > D.fig.d - 0.24) A.appui(); m.mode = "bas"; return; } if (!s.tenu) { if (s.t - (m.r || 0) > 0.22) A.appui(); return; }
    let but = 0.2; const av = D.ferme.find(f => f.avis && !f.vu), nez = s.T.jeu === "nez", creuse = D.cr > 0.45 && section(D, D.t + 1.5).cr > 0.6;
    if (D.tube) but = D.tube.avis || D.q < -0.85 || D.t > D.duree - 0.5 ? 0.12 : 0.42 + (D.q < -0.6 ? -0.05 : 0.02); else if (D.nez) { A.bouger(0, borne(-(D.bal * 1.6 + D.w * 0.9) - D.dx, -4 * dt, 4 * dt)); return; }
    else {
      const seuil = m.vite ? 1.16 : 1; if (m.mode === "haut") { but = 1.14; if (D.v > 0.925) { A.relache(); m.mode = "bas"; m.r = s.t; m.vite = !m.vite; return; } if (s.t - m.h > 1.4) m.mode = "bas"; }
      else if (creuse && D.q < 1.1) but = 0.56; else if (nez && D.q > 0.3 && s.t - (D.tNez || -9) > 0.7 && D.q < 1.1) but = 0.45; else if (av && av.t - D.t < 1.1) { but = 0.2; if (av.t - D.t < 0.7 && D.S > 0.9) { m.mode = "haut"; m.h = s.t; } } else if (D.v < 0.27 && D.q > 0.2 && (D.S > seuil || D.q > 1 || s.t - (m.h || 0) > 2.4)) { m.mode = "haut"; m.h = s.t; }
      const o = D.objets.find(x => !x.pris && x.t > D.t && x.t < D.t + 0.8); if (o && m.mode !== "haut") { if (o.k === "plancton") but = o.v; else if (Math.abs(o.v - but) < 0.2 || Math.abs(o.v - D.v) < 0.18) but = o.v > 0.5 ? o.v - 0.25 : o.v + 0.25; }
    }
    const e = but - D.vise; if (Math.abs(e) > 0.012) A.bouger(borne(e, -3.2 * dt, 3.2 * dt), 0);
  }

  /* ================= Une partie ================= */
  const REGLES = {
    base: ["Restez devant la mousse", ["Tenez pour ramer, relâchez quand l'anneau se ferme", "Glissez vers le bas : la planche prend de la vitesse", "Glissez vers le haut, relâchez à la lèvre : figure !"], "Trop loin, la vague s'éteint. Trop près, elle vous rince.", "Mieux scorer : partez du creux, variez, enchaînez."],
    choix: ["Choisir sa vague", ["Trois vagues arrivent, une après l'autre", "La première se voit ; les autres se devinent", "Une grosse vague vaut moitié plus, mais elle court"], "Ne ramez pas : elle passe sous la planche.", "Les étoiles disent ce que vaut chaque vague."],
    tube: ["Le tube à essai", ["Quand la vague se creuse, tenez sans bouger", "Baissé, vous freinez : la lèvre passe par-dessus", "Plus bas, vous ressortez ; plus haut, vous vous enfoncez"], "Sortez dès que la lumière baisse.", "Plus long et plus profond : plus de points."],
    ferme: ["La vague se ferme", ["La lèvre blanchit devant vous : elle va s'écrouler", "Dessus : montez et relâchez à la lèvre", "Dessous : foncez au ras du creux"], "Au milieu, c'est la grande lessive.", "Par-dessus, c'est « la suspension », bien payée."],
    nez: ["Au bout de la plaquette", ["Tenez sans bouger : vous marchez jusqu'au bord", "Glissez de côté pour garder l'équilibre", "Relâchez, ou repartez, avant de tomber"], "Les pieds au bord, les points coulent.", "Plus vous tenez, plus la seconde rapporte."],
    ordo: ["L'ordonnance", ["Quatre figures prescrites, une fois chacune", "Pipette, capsule, retour de lot, saut", "Près de la mousse : capsule ; au large : retour de lot"], "Le saut demande de la vitesse : creusez, puis montez.", "Une figure répétée perd un tiers de ses points."],
    prog: ["La machine à vagues", ["La même vague, quatre fois : apprenez-la", "Le panneau annonce la figure attendue", "Faite à temps, elle compte double"], "Lèvre, tube, saut, tube.", "Prenez de l'avance avant le saut."],
    plancton: ["L'eau qui s'allume", ["Passez sur les grains de lumière", "Ils éclairent la vague et multiplient vos points", "L'éclat retombe : enchaînez les bancs"], "Rien à ramasser au large : restez près de la mousse.", "Pleine lumière : toutes les figures valent moitié plus."],
    clapot: ["Neuf mètres d'eau", ["Une descente, puis une ligne à tenir", "Évitez les clapots : ils cassent la vitesse", "Passez juste à côté : la prime du culot"], "Ici, tenir jusqu'au bout suffit presque.", "Deux vagues seulement : ménagez-les."],
    duel: ["Face à Gélule", ["Chacun trois vagues, à tour de rôle", "Seules les deux meilleures comptent", "Un essai raté n'est donc pas perdu"], "Attendez la grosse vague si vous êtes mené.", "Choisissez bien, puis risquez."],
    cristal: ["Le tube de cristal", ["La vague reste creuse presque tout du long", "Rentrez profond, ressortez, recommencez", "Le plafond descend quand on s'enfonce"], "Suivez la respiration du tube, sans à-coups.", "Un long tube vaut mieux que trois petits."],
    finale: ["Quatre lieux, une place", ["Récif, orage, couchant, puis nuit", "Chaque lieu garde sa règle", "Cinq adversaires surfent en même temps"], "Tout compte : aucune vague à perdre.", "Les règles déjà vues suffisent. Respirez."],
  };
  const DITS = { mousse: ["Rincé, essoré, libéré", "Programme coton, 60 degrés", "Lavage à grande eau : conforme"], plafond: ["Le plafond était bas", "Tête la première dans la cuvée"], debout: ["Il fallait rester baissé", "Trop grand pour le tube"], avale: ["Le tube vous a gardé", "Passé en mousse avec le lot"], ferme: ["Le tube s'est rebouché", "Bouchon serti, vous dedans"], gigote: ["Une planche n'est pas un clavier", "Trop de secousses : lot instable"], perdue: ["La vague est partie sans vous", "Vague périmée, on passe"], finie: ["Vague menée à terme", "Libérée, sans réserve", "Du creux à la plage"], manquee: ["Série manquée : l'horizon était joli", "Aucune vague prise"] };
  const hasard = L => L[Math.floor(Math.random() * L.length)];
  const NUAGES = {};   // les paquets d'écume, teintés par lieu : une boule calculée grain à grain
  function mousses(nom) {
    if (NUAGES[nom]) return NUAGES[nom]; const E = LIEUX[nom].eau, a = hex(E.ecume), b = hex(E.ombre), L = [], n = 96, al = melange(41), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = al(); const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let p = x - i, q = y - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const w = (m, l) => T[((m & 63) + ((l & 63) << 6)) & 4095]; return mel(mel(w(i, j), w(i + 1, j), p), mel(w(i, j + 1), w(i + 1, j + 1), p), q); }, fb = (x, y) => v(x, y) * 0.5 + v(x * 2.1 + 5, y * 2.1) * 0.27 + v(x * 4.3, y * 4.3 + 9) * 0.15 + v(x * 9, y * 9 + 3) * 0.08;
    for (let k = 0; k < 5; k++) { const c = toile(n, n), g = c.getContext("2d"), im = g.createImageData(n, n), D = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.hypot(x, y), f = fb(i * 0.085 + k * 11, j * 0.085 + k * 7), h = 0.98 - r - (1 - f) * 0.7 + 0.14, dou = (x0, y0) => v(x0, y0) * 0.7 + v(x0 * 2.1 + 5, y0 * 2.1) * 0.3, l = borne(0.74 - y * 0.42 + (dou(i * 0.075 + k * 11, j * 0.075 + k * 7) - dou((i + 5) * 0.075 + k * 11, (j + 6) * 0.075 + k * 7)) * 1.5 + (f - 0.5) * 0.5, 0, 1), q = (j * n + i) * 4; for (let z = 0; z < 3; z++) D[q + z] = mel(b[z], a[z], l); D[q + 3] = 255 * doux(h / 0.3); } g.putImageData(im, 0, 0); L.push(c); }
    const br = toile(64, 64), g = br.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, voile(E.ecume, 0.5)); q.addColorStop(0.5, voile(E.ecume, 0.17)); q.addColorStop(1, voile(E.ecume, 0)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return NUAGES[nom] = { L, br };
  }

  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, opt.elan), T = s.T, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } cv.style.touchAction = "none"; if (opt.espion) opt.espion(s);
    cv.setAttribute("aria-label", "Le surf du tube à essai. " + T.titre + ". " + T.objectif + ". Tenez Espace pour ramer et relâchez au bon moment. Flèche bas pour accélérer, flèche haut pour grimper, relâchez à la lèvre pour une figure. Espace tenu : se baisser.");
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, avant = performance.now(), msg = null, gloire = -9, secousse = 0, lent = 0, eco = false, ech = 1, nom = s.lieu, LI = LIEUX[nom], comment = "", gain = null, souffle = -9, eclat = -9, tPhase = 0, phasePrec = "", tamis = 0;
    const HM = T.haut, U0 = Math.min(0.46, 0.4 * Math.pow(2.4 / HM, 0.65)) * (T.jeu === "nez" ? 0.88 : 1), VIS = 5.4 / Math.pow(HM, 0.8), LENT = Math.pow(2.3 / HM, 0.4);   // U0 : un mètre de surfeur, en hauteurs de vague
    // La salle présente elle-même les règles illustrées ; cette fiche ne sert qu'à la page d'essai (fiche: true), avec une démonstration derrière.
    const cle = "r" + T.jeu; let cartes = []; if (opt.fiche) cartes.push("base"); if (opt.fiche && T.jeu && T.nouveau && REGLES[T.jeu] && !(opt.memoire && opt.memoire[cle])) cartes.push(T.jeu); let carteT = 0, demo = null;
    const h1 = melange(9), grains = []; for (let i = 0; i < 60; i++) grains.push([h1(), h1(), h1(), h1()]);
    const gouttes = [], trace = [], bouffees = [], scene = { def: 3, am: 0.12, recul: 2.6, cr: 0.2, q: 0.55, v: -0.12, phi: 0, x: [0, 0, 0], lisse: 0 };

    /* --- La caméra : devant l'épaule, au ras de l'eau, tournée vers le déferlement --- */
    const cam = { tx: 0.4, tz: 0.6, D: 2.3, cy: LI.oeil, al: AL, hy: HY }, vise = Object.assign({}, cam), K = { F: FO, cx: CX, hy: HY, D: 2, sa: 0, ca: 1, x: 0, y: 0, z: 0 };
    const cadrer = () => { K.sa = Math.sin(cam.al); K.ca = Math.cos(cam.al); K.D = cam.D; K.hy = cam.hy; K.x = cam.tx + K.sa * cam.D; K.y = cam.cy; K.z = cam.tz + K.ca * cam.D; };
    const P3 = p => { const dx = p[0] - K.x, dy = p[1] - K.y, dz = p[2] - K.z, w = Math.max(0.08, -dx * K.sa - dz * K.ca); return [K.cx + K.F * (dx * K.ca - dz * K.sa) / w, K.hy - K.F * dy / w, K.F / w, w]; };

    /* --- L'état de la vague et du surfeur, vus par le dessin --- */
    const M = { cr: 0, def: 0, t: 0, houle: 1, lever: 1, recul: 0, ferme: 0, sx: 0, sy: 0.4, feu: 0 }, O2 = {}, pt = [0, 0];
    function lieu3(x, v) { const xr = x + M.recul, o = coupe(xr, M.cr, x + M.def, O2); if (M.lever < 1.3) { o.h *= M.lever; o.y2 *= M.lever; } if (v < 0) return [x, 0.018 * M.houle * bosse((x + M.def) * 0.5, (o.z0 - v * 3) * 0.35 + M.t * 0.35), o.z0 - v * 3]; if (v > 1) { const u = v - 1; return [x, mel(o.h, 0.1, doux(u * 1.6)), o.z3 - u * 1.6]; } place3(o, v, pt); return [x, pt[0], pt[1]]; }
    // Le repère de la planche posée sur la vague, cap phi (0 : le long de la vague, positif : vers la lèvre).
    function repere(x, v, phi, haut, gite) {
      const a = lieu3(x, borne(v, -0.9, 1)), e = 0.03, b = lieu3(x + 0.05, borne(v, -0.9, 1)), c1 = lieu3(x, borne(v + e, -0.9, 1)), c2 = lieu3(x, borne(v - e, -0.9, 1)), tx = unit(plus(b, a, -1)); let tv = unit(plus(c1, c2, -1)); if (v < 0) tv = [0, 0, -1]; tv = unit(plus(tv, tx, -scal(tv, tx))); let n = croix(tx, tv); if (n[1] + n[2] < 0) n = n.map(q => -q); const f = unit(plus(tx.map(q => q * Math.cos(phi)), tv, Math.sin(phi))), nb = unit(plus(n, [0, 1, 0], gite === undefined ? 0.12 : gite)), f2 = unit(plus(f, nb, -scal(f, nb))); let c = croix(nb, f2); const bas = plus([0, 0, 0], tv, -1); if (scal(c, bas) * Math.cos(phi) < -0.02) c = c.map(q => -q); const p = plus(a, [0, 1, 0], haut || 0); return { c: p, f: f2, n: nb, s: c };
    }
    const POT_H = [0, 0.86, 1, 1.13];
    // Où est le surfeur, comment se tient-il : pour la partie en cours ou pour la démonstration.
    function etat(j, dt) {
      const D = j.ride, r = { v: scene.v, q: scene.q, phi: 0, pose: POSES.glisse, haut: 0, gite: 0.12, roule: 0, mine: "", planche: 1, corps: 1, nu: false }, ph = j.phase;
      if (ph === "serie") { const e = j.tp - arrivee(j, j.iv), u = marche(-1.05, 0, e) * (j.iv < j.vagues.length ? 1 : 0); r.q = 0.62; r.v = mel(-0.12, 0.86, u * u); r.phi = -PI / 2 + 0.55; r.pose = j.tenu ? POSES.rame : POSES.assis; r.gite = 0.5; r.leve = Math.max(0.12, marche(-1.6, -0.1, e)) * POT_H[(j.vagues[Math.min(j.iv, j.vagues.length - 1)] || { pot: 2 }).pot]; r.recul = 2.6; r.cr = 0.15; return r; }
      if (!D || ph === "bilan" || ph === "rival" || ph === "fin") { r.leve = 0.12; r.recul = 2.6; r.cr = 0.1; r.q = 0.62; r.v = -0.12; r.phi = -PI / 2 + 0.55; const ko = D && D.fin === "chute"; r.pose = ko ? POSES.assis : POSES.assis; r.gite = 0.5; r.nu = ko; if (D && D.fin !== "chute" && ph === "bilan") r.salue = 1; if (ph === "fin" && j.reussi) r.salue = 1; return r; }
      r.leve = POT_H[D.pot]; r.recul = Math.max(0, 1.5 * (1 - j.tp / 0.9)) * (ph === "glisse" ? 1 : 0); r.cr = D.cr; r.q = D.q; r.v = D.v; const pente = Math.atan2(D.vv * 1.5, 1.35 * D.S);
      if (ph === "glisse") {
        if (D.fig) {
          const f = D.fig, u = borne(f.t / f.d, 0, 1), k = f.k; r.fig = f; r.v = mel(1, 0.52, doux((u - 0.3) / 0.7)); const a0 = 1.05;
          if (k === "pipette") { r.phi = u < 0.45 ? mel(a0, -0.95, doux(u / 0.45)) : mel(-0.95, -0.45, (u - 0.45) / 0.55); r.pose = melPose(POSES.vire, POSES.creux, doux((u - 0.5) * 2)); r.gite = 0.05; }
          else if (k === "capsule") { r.phi = u < 0.55 ? mel(a0, PI * 1.68, doux(u / 0.55)) : mel(PI * 1.68, PI * 1.86, (u - 0.55) / 0.45); r.pose = melPose(POSES.vire, POSES.creux, doux((u - 0.55) * 2.2)); r.haut = 0.07 * Math.sin(u * PI); }
          else if (k === "retour") { r.phi = u < 0.3 ? mel(0.7, -0.9, doux(u / 0.3)) : u < 0.62 ? mel(-0.9, -2.75, doux((u - 0.3) / 0.32)) : mel(-2.75, -0.3, doux((u - 0.62) / 0.38)); r.v = mel(0.95, 0.5, doux(u * 1.3)); r.pose = melPose(POSES.vire, POSES.creux, 0.5 + 0.5 * Math.cos(u * 9)); }
          else if (k === "suspension") { r.phi = mel(0.25, -0.5, doux(u * 1.2 - 0.3)); r.v = mel(1, 0.52, doux((u - 0.62) / 0.38)); r.haut = -0.02; r.pose = melPose(POSES.monte, POSES.baisse, Math.sin(u * PI)); r.gite = 0.4; }
          else { r.v = mel(1, 0.52, doux((u - 0.45) / 0.55)); r.haut = 0.62 * Math.sin(Math.pow(u, 0.85) * PI) * (k === "centrifugeuse" ? 1.12 : 1); r.phi = mel(0.95, -0.55, doux(u)) + (k === "centrifugeuse" ? -2 * PI * doux((u - 0.1) / 0.75) : 0); r.pose = melPose(melPose(POSES.monte, POSES.saut, doux(u * 4)), POSES.creux, doux((u - 0.72) * 4)); r.gite = 0.5 * Math.sin(u * PI) + 0.1; r.air = 1; r.mine = u < 0.8 ? "joie" : ""; }
        } else if (D.tube) { r.pose = POSES.baisse; r.phi = pente * 0.5 + 0.03; const e = doux(D.tube.t / 0.5); r.q = D.q - e * (0.62 + 0.3 * borne(-D.q, 0, 1)); r.v = D.v + 0.13 * e; }
        else if (D.nez) { const u = doux(D.nez.t / 0.7); r.pose = melPose(melPose(POSES.glisse, POSES.marche, doux(u * 2)), POSES.nez, doux(u * 2 - 1)); r.pose = Object.assign({}, r.pose, { bc: r.pose.bc + D.bal * 0.55 * u, hc: r.pose.hc + D.bal * 0.12 * u, ma: [r.pose.ma[0], r.pose.ma[1] - D.bal * 0.35 * u, r.pose.ma[2]], mr: [r.pose.mr[0], r.pose.mr[1] + D.bal * 0.35 * u, r.pose.mr[2]] }); r.phi = 0.04; r.mine = Math.abs(D.bal) > 0.62 ? "oh" : ""; }
        else { let p = melPose(POSES.glisse, POSES.creux, borne(-D.vv * 1.3 + (D.v < 0.22 ? 0.6 : 0), 0, 1)); p = melPose(p, POSES.monte, borne(D.vv * 1.1, 0, 1)); p = melPose(p, POSES.baisse, D.baisse); if (j.tp < 0.3) p = melPose(POSES.rame.pl ? Object.assign({}, POSES.baisse, { hh: 0.24 }) : p, p, doux(j.tp / 0.3)); if (D.secoue > 0 || D.mou > 0.15) p = melPose(p, POSES.bancal, borne(Math.max(D.secoue * 1.6, D.mou * 1.3), 0, 0.85) * (0.6 + 0.4 * Math.sin(tv * 17))); r.pose = p; r.phi = borne(pente, -1.05, 1.1); r.mine = D.secoue > 0.1 || D.mou > 0.25 ? "oh" : ""; if (D.mou > 0) r.haut = 0.03 * Math.sin(tv * 15); }
      } else if (ph === "sortie") { const u = j.tp * 1.7; r.v = mel(D.v, -0.12, doux(u / 1.2)); r.phi = mel(0, -0.7, doux(u)); r.pose = melPose(POSES.glisse, POSES.joie, doux((u - 0.3) * 2.5)); r.leve = POT_H[D.pot] * mel(1, 0.2, doux((u - 0.25) / 0.9)); r.mine = "joie"; r.q = mel(D.q, 0.62, doux(u / 1.2)); r.recul = 2.6 * doux(u); }
      else if (ph === "chute") {
        const u = j.tp * 1.6; r.tombe = u; r.leve = POT_H[D.pot] * mel(1, 0.15, doux((u - 0.6) / 0.9)); r.recul = 2 * doux((u - 0.7) / 0.9); r.cr = D.cr * (1 - doux(u)); r.mine = u < 1.5 ? "oh" : "ko"; r.nu = u > 0.9; if (u < 0.75) { r.v = D.v; r.haut = 0.5 * Math.sin(u / 0.75 * PI) + 0.05; r.phi = u * 8; r.gite = 0.6; r.pose = Object.assign({}, POSES.saut, { hh: 0.5 + 0.2 * Math.sin(u * 20), ma: [0.4 * Math.sin(u * 13), 0.55, 0.3 * Math.cos(u * 11)], mr: [-0.4, 0.5 * Math.cos(u * 15), 0.2], pa: 0.3 + 0.2 * Math.sin(u * 17), pr: -0.3 }); r.planche = 0; r.libre = 1; } else { r.corps = u > 1.35 ? 2 : 0; r.planche = 0; r.libre = 2; r.v = -0.12; r.q = 0.62; }
      } return r;
    }

    /* --- Écume, embruns, éclaboussures, sillage --- */
    function gicler(p, n, f, dir, large) { if (eco) n *= 0.5; if (calme) n *= 0.5; for (let i = 0; i < n; i++) { const a = Math.random(), v = f * (0.35 + 0.9 * Math.random()); gouttes.push({ x: p[0] + M.def + (Math.random() - 0.5) * 0.1, y: p[1] + 0.02, z: p[2] + (Math.random() - 0.5) * 0.08, vx: dir[0] * v + (Math.random() - 0.5) * large, vy: dir[1] * v + Math.random() * large * 0.8, vz: dir[2] * v + (Math.random() - 0.5) * large, r: 0.005 + 0.013 * a * a, t: 0, d: 0.5 + Math.random() * 0.5 }); } if (gouttes.length > 520) gouttes.splice(0, gouttes.length - 520); }
    const souffler = (p, n, r, vx, vy) => { for (let i = 0; i < n; i++) bouffees.push({ x: p[0] + M.def + (Math.random() - 0.5) * r, y: p[1] + (Math.random() - 0.3) * r, z: p[2] + (Math.random() - 0.5) * r, vx: vx * (0.6 + Math.random() * 0.8), vy: vy * (0.5 + Math.random()), r: r * (0.5 + Math.random() * 0.7), t: 0, d: 0.7 + Math.random() * 0.7 }); if (bouffees.length > 70) bouffees.splice(0, bouffees.length - 70); };
    function particules(dt) {
      const ge = 3.4; for (let i = gouttes.length - 1; i >= 0; i--) { const p = gouttes[i]; p.t += dt; p.vy -= ge * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t > p.d || p.y < -0.05) gouttes.splice(i, 1); }
      for (let i = bouffees.length - 1; i >= 0; i--) { const p = bouffees[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 1.6; p.r += dt * 0.16; if (p.t > p.d) bouffees.splice(i, 1); } for (let i = trace.length - 1; i >= 0; i--) { trace[i].t += dt; if (trace[i].t > 1.5) trace.splice(i, 1); } secousse = Math.max(0, secousse - dt);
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
      if (trace.length < 3) return; const c = LI.eau.ecume, bord = (p, dv) => P3(lieu3(p.x - M.def, borne(p.v + dv + p.t * 0.035, -0.3, 1)));
      const B0 = mousses(nom); for (let i = 0; i < trace.length; i++) { const p = trace[i], u = p.t / 1.5, g = grains[Math.floor(Math.abs(p.x * 23)) % 60], q = bord(p, (g[0] - 0.5) * 0.03), z = q[2] * (0.045 + 0.075 * p.t) * (0.8 + 0.4 * g[1]); if (q[3] < 0.3 || p.coupe) continue; ctx.globalAlpha = 0.62 * Math.pow(1 - u, 1.2); ctx.drawImage(B0.br, q[0] - z * 1.7, q[1] - z, 3.4 * z, 2 * z); } ctx.globalAlpha = 1;
      { let av = null; ctx.lineCap = "butt"; for (let i = Math.max(0, trace.length - 9); i < trace.length; i++) { const p = trace[i], q = bord(p, -0.012), u = (trace.length - 1 - i) / 9; if (av && !p.coupe && q[3] > 0.2) { ctx.strokeStyle = voile(c, 0.75 * (1 - u)); ctx.lineWidth = Math.max(0.6, q[2] * 0.016 * (0.6 + u)); ctx.beginPath(); ctx.moveTo(av[0], av[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } av = q; } }
      for (let i = 0; i < trace.length; i++) { const p = trace[i], u = p.t / 1.5, g = grains[Math.floor(Math.abs(p.x * 31)) % 60], q = bord(p, (g[0] - 0.5) * 0.13 * (0.3 + p.t)), z = q[2] * (0.018 + 0.03 * g[1]) * (0.7 + p.t); if (q[3] < 0.3) continue; ctx.globalAlpha = 0.75 * (1 - u); ctx.drawImage(B0.L[i % 5], q[0] - z, q[1] - z * 0.7, 2 * z, 1.4 * z); } ctx.globalAlpha = 1;
    }

    /* --- Le surfeur dans la scène --- */
    const AM = LI.amb, teintes = {}; const col = c => { const k = nom + c; return teintes[k] || (teintes[k] = LIEUX[nom].amb ? teinteVers(c, LIEUX[nom].amb[0], LIEUX[nom].amb[1]) : c); }; void AM;
    function dessinerSurfeur(r, j) {
      const U = U0, L = LI, lu = { cote: (L.ciel ? L.ciel.so[0] : 180) > 190 ? 1 : -1, bord: L.bord || null, trait: borne(U * 210 * 0.012, 0.7, 1.4), col, oeil: null, droite: [K.ca, 0, -K.sa] }, vers = c => { lu.oeil = [(K.x - c[0]) / U, (K.y - c[1]) / U, (K.z - c[2]) / U]; };
      const poserPl = (R, tenue, pose, long) => { const c0 = R.c, PT = p => P3([c0[0] + p[0] * U, c0[1] + p[1] * U, c0[2] + p[2] * U]).map((x, i) => i === 2 ? x * U : x), RP = { c: [0, 0, 0], f: R.f, n: R.n, s: R.s }; vers(c0); return { PT, RP, long }; };
      const longue = T.jeu === "nez" ? 2.7 : 1.9, tenue = j.riv && 0 ? TENUES.gelule : TENUES.moi;
      if (r.planche) {
        const R = repere(r.q, r.v, r.phi, r.haut, r.gite), q = poserPl(R), lon = T.jeu === "nez" ? 2.7 : 1.9; if (!r.air) { const p = P3(plus(R.c, R.n, 0.005)), l = U * p[2]; ctx.save(); ctx.globalAlpha = 0.2; ell(ctx, p[0], p[1] + l * 0.05, l * lon * 0.45, l * 0.2, "#031A2E", Math.atan2(P3(plus(R.c, R.f, 0.1))[1] - p[1], P3(plus(R.c, R.f, 0.1))[0] - p[0])); ctx.restore(); } else { const p = P3(lieu3(r.q, r.v)), l = U * p[2]; ctx.globalAlpha = 0.22; ell(ctx, p[0], p[1], l * 0.6, l * 0.12, "#031A2E", -0.2); ctx.globalAlpha = 1; }
        const nc = unit(plus(R.n, [0, 1, 0], r.pose.pl || r.pose.as ? 0.6 : 0.85)), s2 = unit(plus(R.s, nc, -scal(R.s, nc))), f2 = unit(plus(R.f, nc, -scal(R.f, nc)));
        const RS = { c: [0, 0, 0], f: f2, n: nc, s: s2 }; if (r.pose.as) { ctx.globalAlpha = 0.4; surfeur(ctx, q.PT, RS, r.pose, tenue, lu, tv, { seul: "eau" }); ctx.globalAlpha = 1; } planche(ctx, q.PT, q.RP, lon, col, lu); const X = surfeur(ctx, q.PT, RS, r.pose, tenue, lu, tv, { mine: r.mine, nu: r.nu, seul: r.pose.as ? "air" : "" }); if (r.salue && X.t) { ctx.save(); ctx.translate(X.t[0], X.t[1] - X.t[2] * 0.42); const b = calme ? 0 : Math.sin(tv * 6) * 2; mots(ctx, "★", 0, b, X.t[2] * 0.3, Y); ctx.restore(); } r.X = X;
      } else {
        if (r.libre === 1) { const u = r.tombe, R = repere(r.q - 0.05, r.v, -u * 4, 0.25 * Math.sin(u / 0.75 * PI) + 0.03, 0.2), q = poserPl(R); R.f = unit(plus(R.f, [0, 1, 0], u * 1.4)); R.n = unit(plus(R.n, R.f, -scal(R.n, R.f))); R.s = croix(R.n, R.f); q.RP.f = R.f; q.RP.n = R.n; q.RP.s = R.s; planche(ctx, q.PT, q.RP, longue, col, lu); const R2 = repere(r.q + 0.1 + u * 0.3, r.v, r.phi, r.haut, 0.6), q2 = poserPl(R2); let f = R2.f, n = [0, 1, 0]; [f, n] = tourner(unit(plus(f, n, -scal(f, n))), n, u * 7.5); r.X = surfeur(ctx, q2.PT, { c: plus([0, 0, 0], n, -0.5), f, n, s: croix(n, f) }, r.pose, tenue, lu, tv, { mine: "oh", nu: u > 0.5 }); }
        else {
          const b = calme ? 0 : Math.sin(tv * 2.6) * 0.012, c = lieu3(r.q + 0.42, -0.12); const u = r.tombe, haut = u < 1.5 ? doux((u - 0.8) / 0.3) : 1; // la planche ressort debout, puis se couche
          { const a = mel(1.45, 0.06, doux((u - 1.35) / 0.6)), R = { c: plus(c, [0, 1, 0], b - 0.25 * (1 - haut)), f: unit([Math.cos(a) * 0.85, Math.sin(a), -Math.cos(a) * 0.5]), n: [0, 0, 0], s: [0, 0, 0] }; R.n = unit([-Math.sin(a) * 0.4, Math.cos(a) + 0.3, 0.8]); R.n = unit(plus(R.n, R.f, -scal(R.n, R.f))); R.s = croix(R.n, R.f); const q = poserPl(R); ctx.save(); const z = P3(c); ctx.beginPath(); ctx.rect(0, 0, W, z[1] + z[2] * U * (0.12 + 0.5 * doux((u - 1.6) / 0.4))); ctx.clip(); planche(ctx, q.PT, q.RP, longue, col, lu); ctx.restore(); }
          if (r.corps === 2) { const c1 = lieu3(r.q, -0.2), mt = doux((u - 1.35) / 0.35), R = { c: plus(c1, [0, 1, 0], b - 0.62 * U * (2 - mt) - 0.2 * U), f: [0.8, 0, 0.6], n: [0, 1, 0], s: [-0.6, 0, 0.8] }, q = poserPl(R), z = P3(c1); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, z[1] + 1.5); ctx.clip(); r.X = surfeur(ctx, q.PT, { c: [0, 0, 0], f: R.f, n: R.n, s: R.s }, Object.assign({}, POSES.joie, { hh: 0.7, ma: [0.32, 0.12, 0.25], mr: [-0.34, 0.1, 0.25] }), tenue, lu, tv, { mine: u > 2 ? "" : "ko", nu: true }); ctx.restore(); const e = z[2] * U; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.4; for (const k of [0.32, 0.5]) { ctx.beginPath(); ctx.ellipse(z[0], z[1] + 1, e * k * (1 + 0.1 * Math.sin(tv * 4 + k * 9)), e * k * 0.3, 0, 0, 6.3); ctx.stroke(); }
            const h = r.X && r.X.t; if (h) { etoile(h[0] + h[2] * 0.02, h[1] - h[2] * 0.17, h[2] * 0.13); if (!calme) for (let i = 0; i < 3; i++) { const a = tv * 3 + i * 2.1; mots(ctx, "✦", h[0] + Math.cos(a) * h[2] * 0.3, h[1] - h[2] * 0.3 + Math.sin(a) * h[2] * 0.07, h[2] * 0.15, Y); } } const cx = z[0] - e * 0.75, cy = z[1] - 1 + 2 * Math.sin(tv * 2.2); ell(ctx, cx, cy, e * 0.16, e * 0.1, N); ell(ctx, cx, cy, e * 0.145, e * 0.085, col("#A9D6EE")); ell(ctx, cx - e * 0.04, cy - e * 0.03, e * 0.05, e * 0.025, "#FFFFFF"); }
        }
      }
    }
    // L'étoile de mer, passagère imprévue.
    const etoile = (x, y, r) => { ctx.save(); ctx.translate(x, y); ctx.rotate(0.2 + (calme ? 0 : 0.1 * Math.sin(tv * 5))); ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.46 : r; ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.lineJoin = "round"; ctx.lineWidth = r * 0.42; ctx.strokeStyle = N; ctx.stroke(); ctx.lineWidth = r * 0.24; ctx.strokeStyle = "#FF9A5C"; ctx.stroke(); ctx.fillStyle = "#FF9A5C"; ctx.fill(); rond(ctx, -r * 0.17, -r * 0.05, r * 0.08, N); rond(ctx, r * 0.17, -r * 0.05, r * 0.08, N); ctx.restore(); };

    /* --- Ce qui flotte dans la pente : plancton, clapots --- */
    function objets(j) {
      const D = j.ride; if (!D || j.phase !== "glisse") return; for (const o of D.objets) { const x = D.q + (o.t - D.t) * 1.25; if (o.t < D.t - 0.5 || x > 3.6) continue; const p = P3(plus(lieu3(x, o.v), [0, 0.35, 0.94], 0.02)); if (p[3] < 0.25) continue; const r = p[2] * 0.045;
        if (o.k === "plancton") { if (o.pris === 1) continue; const a = marche(3.6, 2.6, x), b = 0.75 + 0.25 * Math.sin(tv * 5 + o.t * 7); lueur(ctx, p[0], p[1], r * 4.2 * b, "#6FF6FF", 0.85 * a); lueur(ctx, p[0], p[1], r * 1.8, "#C8FFE8", a); rond(ctx, p[0], p[1], r * 0.55, "rgba(240,255,250," + a + ")"); for (let i = 0; i < 5; i++) { const q = i * 1.26 + tv * 1.4; rond(ctx, p[0] + Math.cos(q) * r * 1.3, p[1] + Math.sin(q) * r * 0.9, r * 0.16, "rgba(180,255,245," + a + ")"); } }
        else { const B0 = mousses(nom), a = marche(3.6, 2.8, x), l = p[2] * 0.17, h = p[2] * 0.07, bo = Math.sin(tv * 6 + o.t * 5) * 1.5; ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] + bo); ctx.rotate(-0.12); ctx.scale(l, h); { const q = ctx.createRadialGradient(0, 0.2, 0, 0, 0.2, 1); q.addColorStop(0, voile(LI.eau.prof, 0.85)); q.addColorStop(0.6, voile(LI.eau.prof, 0.5)); q.addColorStop(1, voile(LI.eau.prof, 0)); rond(ctx, 0, 0.2, 1, q); } ctx.fillStyle = lin(ctx, 0, -0.9, 0, 0.5, [LI.eau.clair, voile(LI.eau.corps, 0.9), voile(LI.eau.corps, 0)]); ctx.beginPath(); ctx.moveTo(-0.95, 0.5); ctx.bezierCurveTo(-0.5, 0.1, -0.35, -0.75, -0.05, -0.85); ctx.bezierCurveTo(0.3, -0.95, 0.5, -0.1, 0.95, 0.5); ctx.closePath(); ctx.fill(); ctx.scale(1 / l, 1 / h); for (let i = 0; i < 9; i++) { const u = i / 8, q = mel(-0.62, 0.6, u) * l, k = h * (0.3 + 0.2 * Math.sin(u * PI) + 0.08 * Math.sin(tv * 8 + i * 2)); ctx.drawImage(B0.L[i % 5], q - k * 1.3, -h * 0.85 * Math.sin(PI * (0.12 + u * 0.76)) - k * 0.6, 2.6 * k, 1.5 * k); } ctx.restore(); if (o.pris === 1 && !o.vu) o.vu = 1; } }
    }

    /* --- Une image de la scène --- */
    function scener(j, dt) {
      const r = etat(j, dt), D = j.ride; nom = j.lieu; LI = LIEUX[nom]; tamis = Math.max(0, tamis - dt * 1.6);
      scene.am += ((r.leve || 1) - scene.am) * (1 - Math.exp(-dt * (j.phase === "serie" ? 4.5 : 7))); scene.recul += ((r.recul || 0) - scene.recul) * (1 - Math.exp(-dt * 6)); scene.cr += ((r.cr === undefined ? 0.3 : r.cr) - scene.cr) * (1 - Math.exp(-dt * 5));
      const saut = Math.abs(r.q - scene.q) > 0.9 || j.phase === "serie" !== (phasePrec === "serie"); const kq = saut ? 1 : 1 - Math.exp(-dt * 18); if (saut) trace.length = 0; scene.q += (r.q - scene.q) * kq; scene.v += (r.v - scene.v) * (saut ? 1 : 1 - Math.exp(-dt * 24)); let dp = r.phi - scene.phi; while (dp > PI) dp -= 2 * PI; while (dp < -PI) dp += 2 * PI; scene.phi += dp * (saut ? 1 : 1 - Math.exp(-dt * 16)); r.q = scene.q; r.v = scene.v; r.phi = scene.phi; phasePrec = j.phase;
      const vit = j.phase === "glisse" || j.phase === "chute" ? (D ? D.vp : 1) : j.phase === "sortie" ? 0.6 : 0.12; scene.def += vit * VIS * dt; if (scene.def > 400) { scene.def -= 390; trace.length = gouttes.length = bouffees.length = 0; } Object.assign(M, { cr: scene.cr, def: scene.def, t: tv * LENT, houle: LI.houle || 1, lever: scene.am, recul: scene.recul, sx: r.q, sy: 0.5, feu: D ? D.lum * 0.8 + tamis * 0.6 : 0 }); { const f = D && j.phase === "glisse" && D.ferme.find(x => x.avis && !x.vu); M.ferme += ((f ? 1 : 0) - M.ferme) * Math.min(1, dt * 5); }
      // Le cadre suit le surfeur sans perdre la mousse de vue ; il se glisse à l'entrée du tube.
      const tube = D && D.tube && j.phase === "glisse", so = LI.oeil; vise.tx = j.phase === "serie" || !D || j.phase === "bilan" || j.phase === "rival" || j.phase === "fin" ? 0.12 : tube ? mel(-0.3, -0.75, borne(-r.q - 0.4, 0, 1)) : borne(r.q * 0.94 - 0.02 + (r.air ? 0.12 : 0), -0.05, 2.4); vise.D = (tube ? 1.75 : 1.95 + 0.12 * Math.max(0, r.q - 0.8)) * (T.jeu === "clapot" ? 0.86 : 1); vise.cy = tube ? Math.min(so, 0.62) : j.phase === "serie" ? so + 0.12 : so + (r.air ? 0.2 : 0); vise.al = tube ? AL * 1.16 : AL; vise.hy = carteOuverte() ? 214 : HY; vise.tz = 0.6;
      if (j.phase !== "glisse" && (j.phase !== "chute" || r.tombe > 0.6)) { const c = lieu3(r.q, r.v), u = j.phase === "serie" ? marche(0.15, 0.7, r.v) : 0; vise.tx = c[0] - 0.2; vise.tz = c[2] - 0.18; vise.D = j.phase === "sortie" ? 2.7 : mel(2.35, 2.15, u); vise.cy = so + (j.phase === "sortie" ? 0.25 : 0.1); }
      if (carteOuverte()) vise.D *= 1.32;
      const a = scener.pret ? 1 - Math.exp(-dt * (tube ? 3 : j.phase === "glisse" ? 4.5 : 8)) : 1; for (const k in cam) cam[k] += (vise[k] - cam[k]) * a; scener.pret = 1; cadrer(); M.sy = lieu3(r.q, borne(r.v, 0, 1))[1];
      ctx.save(); ctx.beginPath(); ctx.rect(0, HV, W, H - HV); ctx.clip(); if (secousse > 0 && !calme) ctx.translate(Math.sin(tv * 62) * secousse * 7, Math.cos(tv * 51) * secousse * 6);
      ctx.drawImage(ciel(nom), 0, K.hy - 340, W, 340); if (K.hy > 398) { ctx.fillStyle = LI.ciel ? LI.ciel.c2 : "#1C1650"; ctx.fillRect(0, HV, W, K.hy - 398); } ctx.fillStyle = lin(ctx, 0, K.hy, 0, H, [LI.eau.hori, [0.12, LI.eau.corps], LI.eau.prof]); ctx.fillRect(-10, K.hy - 1.5, W + 20, H); if (LI.nuit && !calme) for (let i = 0; i < 9; i++) { const g = grains[i], b = 0.5 + 0.5 * Math.sin(tv * (0.8 + g[2]) + g[3] * 6); lueur(ctx, g[0] * W, HV + 10 + g[1] * 190, 3 + 4 * b, "#FFFFFF", 0.35 * b); }
      const p = peintre(), Mt = Object.assign({ soleil: versSoleil(LI), lumineux: LI.lumineux }, LI.eau), lw = cv.width * ech, lh = lw * (H - HV) / W, dedans = r.q < 0.42 && j.phase === "glisse" && !r.air; mailler(M); M.voile = dedans && r.q < 0 ? 0.86 : 1; const nappe0 = q => { if (p) ctx.drawImage(p.peindre(q, K, Mt, M, lw, lh), 0, HV, W, H - HV); else facettes(ctx, q, K, Mt, M); }; if (p) p.neuf();
      const corps = () => { objets(j); sillage(); dessinerSurfeur(r, j); };
      if (dedans) { nappe0("nappe"); corps(); nappe0("levre"); embruns(); bouillon(); } else { nappe0(scene.am < 0.4 ? "nappe" : "tout"); embruns(); bouillon(); corps(); } tracerBouffees(); tracerGouttes();
      if (LI.pluie) pluie(); if (j.phase === "glisse" && D) emettre(r, j, dt); if (tube && !calme) { const u = borne(-r.q / REG.tube, 0, 1), q = ctx.createRadialGradient(215, 330, 70, 190, 330, 330); q.addColorStop(0, "rgba(2,20,40,0)"); q.addColorStop(1, "rgba(2,20,40," + (0.16 + 0.26 * u) + ")"); ctx.fillStyle = q; ctx.fillRect(0, HV, W, H - HV); }
      lumieres(); ctx.restore(); return r;
    }
    function emettre(r, j, dt) {
      const D = j.ride, R = lieu3(r.q, borne(r.v, 0, 1)); if (!r.air) { const d = trace[trace.length - 1]; if (!d || Math.hypot(r.q + M.def - d.x, (r.v - d.v) * 1.4) > 0.05) trace.push({ x: r.q + M.def - 0.06, v: r.v, t: 0, coupe: emettre.air }); emettre.air = 0; } else emettre.air = 1;
      const f = D.fig; if (f && !r.air) { const u = f.t / f.d; if (u < 0.55 && u > 0.04) gicler(R, dt * (f.k === "capsule" ? 330 : f.k === "suspension" ? 160 : 240) * (0.4 + 0.6 * f.q), 1.25, [f.k === "retour" ? 0.5 : -0.25, 0.95, 0.25], 0.55); } else if (!f && Math.abs(D.vv) > 0.35) gicler(R, dt * 46 * Math.abs(D.vv), 0.5, [-0.7, 0.55, 0.25], 0.3); else if (!f) gicler(R, dt * 16, 0.35, [-0.8, 0.4, 0.2], 0.2);
    }
    function pluie() { if (calme) return; ctx.strokeStyle = "rgba(220,232,236,.34)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < (eco ? 26 : 54); i++) { const g = grains[i % 60], v = 620 + 260 * g[2], y = (g[0] * 700 + tv * v + i * 97) % 640, x = ((g[1] * 460 - tv * 150 + i * 61) % 440 + 440) % 440 - 40; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 20); } ctx.stroke(); }
    function lumieres() {
      if (calme) return; const u = (tv - eclat) / 0.9; if (u < 1 && scene.X) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(255,226,140," + 0.45 * (1 - u) + ")"; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(scene.X[0], scene.X[1], 24 + 90 * doux(u), 0, 6.3); ctx.stroke(); ctx.restore(); lueur(ctx, scene.X[0], scene.X[1], 90, "#FFE08A", 0.4 * Math.sin(PI * Math.min(1, u * 1.1))); }
      const g = (tv - gloire) / 2.6; if (g < 1 && clos) { lueur(ctx, 180, 240, 260, "#FFD88A", 0.35 * Math.sin(PI * g)); const CO = [O, V, P, Y, B, G]; for (let i = 0; i < 44; i++) { const q = grains[i % 60], x = (q[0] * W + i * 37 + 20 * Math.sin(tv * 2 + i)) % W, y = HV + ((q[1] + g * (0.7 + q[2] * 0.5)) % 1) * 340; ctx.fillStyle = CO[i % 6]; ctx.save(); ctx.translate(x, y); ctx.rotate(tv * 3 + i); ctx.beginPath(); ctx.roundRect(-4, -1.8, 8, 3.6, 1.8); ctx.fill(); ctx.restore(); } }
    }

    /* --- Les repères et les textes --- */
    // Trois couleurs partout, chacune avec sa forme : vert et rond, orange et losange, rouge et croix.
    const TON = { v: "#45D68F", o: "#FFA23A", r: "#F2543D" }; let tMul = -9, mulAv = s.mul;
    function arc(x, y, ray, mil, ouv, Z, val, sens) {
      const A = u => mil + (sens ? -1 : 1) * u * ouv; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y, ray, mil - ouv, mil + ouv); ctx.strokeStyle = "rgba(38,7,109,.78)"; ctx.lineWidth = 11; ctx.stroke(); ctx.lineCap = "butt"; let ici = "v"; for (const [a, b, c] of Z) { const p = A(a), q = A(b); ctx.beginPath(); ctx.arc(x, y, ray, Math.min(p, q), Math.max(p, q)); ctx.strokeStyle = TON[c]; ctx.lineWidth = c === "v" ? 7 : 4.5; ctx.stroke(); if (val >= a && val <= b) ici = c; }
      const px = x + Math.cos(A(val)) * ray, py0 = y + Math.sin(A(val)) * ray; ctx.save(); ctx.translate(px, py0); ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.fillStyle = TON[ici]; ctx.beginPath(); if (ici === "o") { ctx.rotate(PI / 4); ctx.rect(-7, -7, 14, 14); } else ctx.arc(0, 0, ici === "r" ? 10 : 8.5, 0, 6.3); ctx.fill(); ctx.stroke(); if (ici !== "o") { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.beginPath(); if (ici === "r") { ctx.moveTo(-4, -4); ctx.lineTo(4, 4); ctx.moveTo(4, -4); ctx.lineTo(-4, 4); } else { ctx.moveTo(-3.8, 0); ctx.lineTo(-1, 3); ctx.lineTo(4, -3); } ctx.stroke(); } ctx.restore();
    }
    const sauts = [], feux = [], mult = k => virgule(k, k % 1 ? 1 : 0);
    const sauter = (t, px, c, dy) => { const X = scene.X || [180, 330]; sauts.push({ t, px, c, d: tv, x: borne(X[0], 74, 286), y: borne(X[1] - 34 + (dy || 0), 150, 520) }); if (sauts.length > 6) sauts.shift(); };
    const eclater = (k, c) => { if (calme || !scene.X) return; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + Math.random() * 0.4, v = 90 + Math.random() * 190; feux.push({ x: scene.X[0], y: scene.X[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, d: 0.5 + Math.random() * 0.45, r: 2.5 + Math.random() * 4, c: i % 3 ? c : "#FFFFFF" }); } if (feux.length > 120) feux.splice(0, feux.length - 120); };
    function tracerSauts(dt) {
      for (let i = feux.length - 1; i >= 0; i--) { const p = feux[i]; p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.d) { feux.splice(i, 1); continue; } const k = 1 - p.t / p.d, r = p.r * (0.4 + k); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(p.x, p.y - r * 1.5); ctx.lineTo(p.x + r * 0.4, p.y - r * 0.4); ctx.lineTo(p.x + r * 1.5, p.y); ctx.lineTo(p.x + r * 0.4, p.y + r * 0.4); ctx.lineTo(p.x, p.y + r * 1.5); ctx.lineTo(p.x - r * 0.4, p.y + r * 0.4); ctx.lineTo(p.x - r * 1.5, p.y); ctx.lineTo(p.x - r * 0.4, p.y - r * 0.4); ctx.fill(); }
      for (let i = sauts.length - 1; i >= 0; i--) { const p = sauts[i], u = (tv - p.d) / 1.15; if (u > 1) { sauts.splice(i, 1); continue; } const z = calme ? 1 : u < 0.12 ? 0.4 + u / 0.12 * 0.95 : 1 + 0.35 * Math.exp(-(u - 0.12) * 14), y = p.y - (calme ? 0 : 74 * doux(u)); ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.translate(p.x, y); ctx.scale(z, z); ctx.rotate(-0.06); ctx.font = "800 " + p.px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = p.px * 0.26; ctx.strokeStyle = N; ctx.strokeText(p.t, 0, 0); ctx.fillStyle = p.c; ctx.fillText(p.t, 0, 0); ctx.restore(); }
    }
    const VERT = "#8FF0B4", pastille = (t, y, px, fond, c, x) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 26; boite(ctx, (x || 180) - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95, fond || "rgba(38,7,109,.9)"); texte(ctx, t, x || 180, y + 1, px, c || C); };
    const pastille2 = (t, px) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 26; boite(ctx, -l / 2, -px * 0.95, l, px * 1.9, px * 0.95, O); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, t, 0, 1, px, N); };
    const annoncer = (t, c, pts) => { msg = { t, c: c || 0, d: tv }; if (pts) sauter("+" + pts, pts >= 150 ? 42 : pts >= 70 ? 34 : 26, c > 0 ? Y : C); };
    const etoiles = (x, y, n, r, vide) => { for (let i = 0; i < 3; i++) { ctx.fillStyle = i < n ? Y : vide || "rgba(255,251,242,.22)"; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, q = k % 2 ? r * 0.45 : r; ctx[k ? "lineTo" : "moveTo"](x + (i - 1) * r * 2.3 + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); } };
    function reperes(j, r) {
      const D = j.ride;
      if (j.phase === "serie") {
        const e = arrivee(j, j.iv) - j.tp, V0 = j.vagues, X = scene.C || [190, 420, 60], ox = X[0], oy = X[1] - 8; let nx = 0; for (let i = j.iv + 1; i < V0.length; i++, nx++) { const x = 306 - (V0.length - 1 - i) * 84, y = K.hy - 26 - nx * 0; boite(ctx, x - 36, y - 12, 72, 24, 12, "rgba(38,7,109,.72)"); etoiles(x - 8, y, V0[i].dit, 6.4); texte(ctx, "?", x + 25, y + 1, 14, Y); }
        if (e < 1.35 && e > -REG.bon) { const u = Math.max(0, e) / 1.35, bon = Math.abs(e) <= REG.fen * 1.6; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.beginPath(); ctx.arc(ox, oy, 34, 0, 6.3); ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = bon ? VERT : j.tenu ? Y : P; ctx.beginPath(); ctx.arc(ox, oy, 34 + 74 * u, 0, 6.3); ctx.stroke(); if (bon && j.tenu) lueur(ctx, ox, oy, 60, "#FFE08A", 0.6); }
        if (j.iv < V0.length) { boite(ctx, ox - 40, oy - 96, 80, 27, 13, "rgba(38,7,109,.92)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); etoiles(ox, oy - 82, V0[j.iv].pot, 8.5); }
        const t = !j.tenu ? (e < 1.25 && e > 0.36 ? "Tenez !" : "") : e > 0.3 ? "Ramez" : "Lâchez !"; if (t) pastille(t, borne(oy + 74, 200, H - 22), 17, t === "Lâchez !" ? "rgba(24,112,74,.95)" : "rgba(38,7,109,.9)", C, borne(ox, 60, 300));
        return;
      }
      if (j.phase !== "glisse" || !D) return;
      // La lèvre : un anneau se resserre quand on grimpe vers elle.
      if (!D.fig && !D.tube && j.tenu && D.v > 0.5 && (D.vv > 0.12 || D.haut > 0)) { const q = P3(lieu3(D.q + 0.06, 1)), u = borne((0.94 - D.v) / 0.44, 0, 1), or = D.v >= REG.levre && D.haut < 0.2; ctx.strokeStyle = or ? VERT : "rgba(255,251,242,.85)"; ctx.lineWidth = or ? 5 : 3; ctx.beginPath(); ctx.arc(q[0], q[1], 15 + 40 * u, 0, 6.3); ctx.stroke(); if (or) { lueur(ctx, q[0], q[1], 46, "#A8FFC8", 0.7); pastille("Relâchez !", Math.max(HV + 22, q[1] - 40), 15, "rgba(24,112,74,.95)", C, borne(q[0], 60, 300)); } }
      if (D.tube) { const u = D.tube; const Q = scene.C, x = borne(Q[0], 60, 300); pastille(u.avis ? "Sortez !" : virgule(u.t, 1) + " s", borne(Q[1] - Q[2] - 34, 90, 560), u.avis ? 19 : 20, u.avis ? "rgba(184,48,28,.95)" : "rgba(38,7,109,.88)", u.avis ? C : Y, x); if (u.avis) for (let i = 0; i < 2; i++) { const y = Q[1] + Q[2] + 14 + i * 13 + (calme ? 0 : 3 * Math.sin(tv * 7)); poly(ctx, [[Q[0] - 11, y], [Q[0] + 11, y], [Q[0], y + 11]], "#FF7A5C"); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); } }
      if (D.nez && D.nez.t > 0.4) { const Q = scene.C; arc(Q[0], Q[1] - 6, Q[2] + 34, -PI * 0.5, 0.95, [[-1, -0.82, "r"], [-0.82, -0.55, "o"], [-0.55, 0.55, "v"], [0.55, 0.82, "o"], [0.82, 1, "r"]], D.bal); }
      const f = D.ferme.find(x => x.avis && !x.vu); if (f && !D.fig) { const q = P3(lieu3(D.q + 1, 1)); const x = borne(q[0], 60, 326), y = Math.max(HV + 40, q[1] - 26); pastille("Ça ferme !", y - 24, 16, "rgba(184,48,28,.95)", C, borne(x, 62, 298)); ctx.fillStyle = "#FF7A5C"; ctx.strokeStyle = N; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const o = calme ? 0 : 3 * Math.sin(tv * 6 - i); poly(ctx, [[x - 9 + i * 0, y + i * 9 + o], [x + 9, y + i * 9 + o], [x, y + 10 + i * 9 + o]]); ctx.fill(); ctx.stroke(); } }
      if (D.prog && !D.tube) { const m = D.prog.find(x => !x.fait && D.t <= x.b); if (m) { const on = D.t >= m.a; boite(ctx, 90, 166, 180, 44, 10, "#120A3E"); ctx.strokeStyle = on ? "#FFB03A" : "rgba(255,176,58,.4)"; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, on ? "MAINTENANT, POINTS x 2" : "DANS " + Math.ceil(m.a - D.t) + " S", 180, 177, 10, on ? "#FFD27A" : "rgba(255,210,122,.75)"); texte(ctx, m.nom, 180, 196, 21, "#FFB03A"); } }
      // Les jauges : un arc sous le surfeur dit sa distance à la mousse, un autre à droite sa vitesse, avec l'étoile du saut.
      if (D.fig || !scene.C) return; const Q = scene.C, x = Q[0], y = Q[1] - 4, ray = Q[2] + 20;
      arc(x, y, ray, PI * 0.5, 0.92, D.tube ? [[-1, -0.72, "r"], [-0.72, -0.45, "o"], [-0.45, 0.6, "v"], [0.6, 1, "o"]] : [[-1, -0.8, "r"], [-0.8, -0.62, "o"], [-0.62, 0.12, "v"], [0.12, 0.62, "o"], [0.62, 1, "r"]], D.tube ? borne(1 + D.q / REG.tube * 2, -1, 1) : borne((D.q + 0.3) / 1.45 - 1, -1, 1), true);
      if (T.jeu !== "nez") { const v = borne((D.S - 0.6) / 0.9, 0, 1), a0 = PI * 0.12, a1 = -PI * 0.4, A = u => mel(a0, a1, u), c = D.S > 1.12 ? "v" : D.S > 0.88 ? "o" : "r", s0 = (1.12 - 0.6) / 0.9; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y, ray + 1, a1, a0); ctx.strokeStyle = "rgba(38,7,109,.78)"; ctx.lineWidth = 10; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, ray + 1, A(Math.max(0.03, v)), a0); ctx.strokeStyle = TON[c]; ctx.lineWidth = 6; ctx.stroke(); const ex = x + Math.cos(A(s0)) * (ray + 1), ey = y + Math.sin(A(s0)) * (ray + 1), or = D.S > 1.12; etoile5(ctx, ex, ey, or ? 8.5 : 6.5, or ? Y : "#CFC4EE"); if (or && !calme) lueur(ctx, ex, ey, 18, "#FFE08A", 0.6); }
      if (s === j && s.mul > 1) { const px = 15 + 3.4 * s.mul, z = calme ? 1 : 1 + 0.3 * Math.exp(-(tv - tMul) * 9); ctx.save(); ctx.translate(x - ray - 4 < 26 ? x + ray * 0.2 : x - ray * 0.86, x - ray - 4 < 26 ? y - ray - 14 : y - ray * 0.72); ctx.scale(z, z); gros(ctx, "x" + mult(s.mul), 0, 0, px, s.mul >= 4 ? O : s.mul >= 2.5 ? VERT : Y); ctx.restore(); }
    }
    function tableau() {
      const pts = total(s); ctx.fillStyle = lin(ctx, 0, 0, 0, HV, ["#2E0E80", "#1F0660"]); ctx.fillRect(0, 0, W, HV); const nbv = Math.min(s.i + 1, T.nb); texte(ctx, nbv + " sur " + T.nb, 14, 20, 18, Y, "left"); texte(ctx, "vague", 14, 38, 11, P, "left"); texte(ctx, String(pts), 180, 20, 23, C); texte(ctx, s.riv ? (T.best ? "points, " + T.best + " vagues" : "points") : "points sur " + s.cible, 180, 38, 11, P); const D = s.ride;
      if (s.riv) { const L = s.riv.map(r => cumul(s, r, Math.min(T.nb, s.i + (s.phase === "rival" || s.phase === "fin" ? 1 : 0)))), pl0 = 1 + L.filter(x => x >= pts && x > 0).length; texte(ctx, s.i || s.phase === "rival" ? rang(pl0) : "Prêt", W - 14, 20, 18, pl0 <= T.k ? VERT : Y, "right"); texte(ctx, "sur " + (s.riv.length + 1), W - 14, 38, 11, P, "right"); } else if (s.ordo) { s.ordo.forEach((o, i) => { const x = W - 72 + i * 18; boite(ctx, x - 7, 12, 15, 15, 4, o.fait ? "#2E8B62" : "rgba(255,251,242,.16)"); texte(ctx, { pipette: "P", capsule: "C", retour: "R", effervescent: "S" }[o.k], x + 0.5, 20, 11, o.fait ? "#FFFFFF" : P); }); texte(ctx, "ordonnance", W - 14, 38, 11, P, "right"); } else if (D && s.phase === "glisse") { etoiles(W - 32, 19, D.pot, 6.5); texte(ctx, NOM_POT[D.pot] + " vague", W - 14, 38, 11, P, "right"); }
      const x0 = 14, l = W - 28, m = Math.max(s.cible * 1.35, pts); boite(ctx, x0, 47, l, 6, 3, "rgba(255,251,242,.18)"); if (pts > 0) boite(ctx, x0, 47, Math.max(6, l * pts / m), 6, 3, pts >= s.cible ? VERT : Y); ctx.fillStyle = C; ctx.fillRect(x0 + l * s.cible / m - 1, 44, 2.5, 12); if (D && s.phase === "glisse") { ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.fillRect(0, HV - 2, W, 2); const bq = D.t > D.duree - REG.finalT; ctx.fillStyle = bq ? O : "#8FC7E8"; ctx.fillRect(0, HV - (bq ? 5 : 3), W * borne(1 - D.t / D.duree, 0, 1), bq ? 5 : 3); }
    }
    function bilan() {
      const n = s.notes[s.notes.length - 1]; if (!n || (s.phase !== "bilan" && s.phase !== "rival")) return; const u = calme ? 1 : doux(s.tp * 4), y = 92;
      ctx.save(); ctx.globalAlpha = u; ctx.translate(0, (1 - u) * -14); if (s.phase === "bilan") { boite(ctx, 30, y, 300, 96, 18, "rgba(38,7,109,.93)"); ctx.strokeStyle = n.fin === "finie" ? VERT : n.fin === "chute" ? "#FF9A7A" : Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, comment, 180, y + 22, 14.5, C); texte(ctx, "+ " + n.pts, 180, y + 53, 31, n.fin === "finie" ? VERT : Y); const D = s.ride; texte(ctx, n.fin === "finie" && D.prime ? "dont " + D.prime + (D.sans ? " de prime, sans faute" : " de prime, menée au bout") : n.pot ? NOM_POT[n.pot] + " vague, " + pl(Object.keys(D.faits).length, "figure différente", "figures différentes") : "pas de vague, pas de point", 180, y + 80, 12, P); }
      else { const L = s.riv.map(r => ({ nom: r.nom, a: r.a, pts: cumul(s, r, s.i + 1), v: r.pts[s.i] })).concat([{ nom: "Vous", a: O, pts: total(s), v: n.pts, moi: 1 }]).sort((a, b) => b.pts - a.pts), h = 26 * L.length + 34; boite(ctx, 40, y - 14, 280, h, 18, "rgba(38,7,109,.93)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, T.best ? "Les " + T.best + " meilleures vagues" : "Classement", 180, y + 4, 13, P); L.forEach((r, i) => { const yy = y + 30 + i * 26; if (r.moi) boite(ctx, 48, yy - 12, 264, 24, 9, "rgba(236,213,103,.2)"); texte(ctx, String(i + 1), 64, yy, 14, i < T.k ? VERT : P); rond(ctx, 86, yy, 8, r.a); texte(ctx, r.nom, 102, yy, 14.5, r.moi ? Y : C, "left"); texte(ctx, "+ " + r.v, 238, yy, 11.5, P, "right"); texte(ctx, String(r.pts), 304, yy, 15, C, "right"); }); } ctx.restore();
    }

    /* --- Les règles, avec leur démonstration --- */
    const carteOuverte = () => cartes.length > 0;
    function lancerDemo() { const k = cartes[0], graine = { base: 5, tube: 3, cristal: 3, ferme: 4 }[k] || 7, n0 = k === "base" ? 0 : T.i; demo = { s: creer(n0, graine), m: {}, t: 0, main: 0, y: 0 }; demo.A = { appui: () => { appui(demo.s); demo.main = 1; }, relache: () => { relache(demo.s); demo.main = 0; demo.lache = tv; }, bouger: (a, b) => { bouger(demo.s, a, b); demo.y = borne(demo.y - a * 60, -60, 60); demo.x = (demo.x || 0) * 0.98 + (b || 0) * 30; } }; const v = demo.s.vagues; if (k !== "choix") { v.length = 1; v[0].pot = v[0].dit = 2; demo.s.tp = 0.9; } trace.length = 0; scener.pret = 0; }
    function avancerDemo(dt) { if (!demo) lancerDemo(); const d = demo; d.t += dt; if (!calme || d.t < 6) { let r = Math.min(dt, 0.1); while (r > 0) { const p = Math.min(r, 1 / 60); auto(d.s, d.m, d.A, p); pas(d.s, p); r -= p; } } for (const e of d.s.evt.splice(0)) if (e.k === "pose") { d.dit = FIG[e.fig].nom; d.tDit = tv; } else if (e.k === "sorti") { d.dit = "Le tube à essai"; d.tDit = tv; } if (d.t > 17 || d.s.phase === "bilan" || d.s.fini) lancerDemo(); }
    function regles() {
      const k = cartes[0], L = REGLES[k], y0 = 366, hh = 262, d = demo; pastille("Démonstration", HV + 18, 12, "rgba(38,7,109,.85)", P); if (d.dit && tv - d.tDit < 1.4) pastille(d.dit, HV + 46, 16, "rgba(24,112,74,.95)");
      // Le doigt de la démonstration.
      { const x = 316, y = 292 + d.y * 0.62; boite(ctx, x - 27, 222, 54, 134, 20, "rgba(38,7,109,.8)"); ctx.strokeStyle = "rgba(255,251,242,.4)"; ctx.lineWidth = 1.5; ctx.stroke(); const xx = x + borne(d.x || 0, -14, 14), yy = borne(y, 262, 340); if (d.main) { lueur(ctx, xx, yy, 24, "#FFE08A", 0.7); rond(ctx, xx, yy, 11, Y); } else { rond(ctx, xx, yy, 13, "rgba(255,251,242,.25)"); ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.stroke(); } texte(ctx, d.main ? "tenu" : "lâché", x, 235, 11, d.main ? Y : C); }
      boite(ctx, 10, y0, 340, hh, 18, "rgba(38,7,109,.96)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, L[0], 180, y0 + 24, 19, Y); L[1].forEach((t, i) => { const y = y0 + 58 + i * 34; rond(ctx, 34, y, 11, "rgba(255,251,242,.14)"); texte(ctx, String(i + 1), 34, y + 1, 13, Y); ajuster(t, 52, y + 1, 286, 13.2, C); }); ajuster(L[2], 180, y0 + 160, 316, 12.6, P, "center"); ajuster(L[3], 180, y0 + 180, 316, 12.6, VERT, "center"); if (k === "base") texte(ctx, tactile ? "Le doigt se pose où il veut." : "Souris tenue et glissée, ou flèches et Espace.", 180, y0 + 199, 11, B);
      const yb = y0 + hh - 28, z = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, yb); ctx.scale(z, z); boite(ctx, -116, -17, 232, 34, 17, carteT > 0.6 ? Y : "rgba(236,213,103,.5)"); texte(ctx, (tactile ? "Touchez" : "Clic ou Espace") + (cartes.length > 1 ? " : la suite" : " : à l'eau"), 0, 1, 14.5, N); ctx.restore();
    }
    const ajuster = (t, x, y, l, px, c, al) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const m = ctx.measureText(t).width; texte(ctx, t, x, y, m > l ? px * l / m : px, c, al || "left"); };

    // Ralenti court sur les grands moments ; les gestes restent jugés à l'instant où ils tombent.
    let ralenti = 0; const freiner = d => { if (!calme) ralenti = Math.max(ralenti, d); }, avancerJeu = d => { const l = Math.min(d, ralenti); ralenti -= l; pas(s, l * 0.35 + d - l); };
    /* --- Les commandes --- */
    const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; }, PXV = 118; let doigt = null, py = 0, px = 0, bas = new Set();
    // L'instant du geste, entre deux images : le jeu avance jusqu'à lui avant de le juger.
    const rattraper = () => { const t = performance.now(), d = (t - avant) / 1000; avant = t; if (d > 0 && !carteOuverte() && !clos) { avancerJeu(Math.min(0.25, d)); suivre(); } };
    const entamer = () => { if (!carteOuverte()) return false; if (carteT > 0.6) { const k = cartes.shift(); if (opt.memoire && k !== "base") opt.memoire["r" + k] = 1; carteT = 0; demo = null; vib("tic"); trace.length = gouttes.length = 0; scener.pret = 0; avant = performance.now(); scene.q = 0.62; scene.v = -0.12; } return true; };
    const presser = () => { rattraper(); if (clos || entamer()) return; if (!passer(s)) appui(s); suivre(); }, lacher = () => { rattraper(); if (!clos && !carteOuverte()) { relache(s); suivre(); } };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (e.pointerType === "mouse" && e.button > 0 || doigt !== null) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = e.pointerId; py = yDe(e); px = xDe(e); presser(); };
    const glisse = e => { if (e.pointerId !== doigt) return; const y = yDe(e), x = xDe(e); if (clos || carteOuverte()) { py = y; px = x; return; } rattraper(); bouger(s, (py - y) / PXV, (x - px) / 70); py = y; px = x; }, enHaut = e => { if (e.pointerId !== doigt) return; doigt = null; lacher(); };
    const TOUCHES = [" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], enfonce = e => { if (!TOUCHES.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); if (e.repeat || clos) return; const lat = /Left|Right/.test(e.key); if (carteOuverte()) { if (!lat) entamer(); return; } const deja = [...bas].some(k => !/Left|Right/.test(k)); bas.add(e.key); if (!lat && !deja) presser(); };
    const leve = e => { if (!bas.delete(e.key)) return; if (/Left|Right/.test(e.key)) return; if (![...bas].some(k => !/Left|Right/.test(k))) lacher(); }, perte = () => { bas.clear(); doigt = null; if (s.tenu) lacher(); }, non = e => e.preventDefault(), cache0 = () => { avant = performance.now(); if (document.hidden) perte(); };
    const clavier = dt => { if (!bas.size || clos || carteOuverte()) return; const v = (bas.has("ArrowUp") ? 1 : 0) - (bas.has("ArrowDown") ? 1 : 0), l = (bas.has("ArrowRight") ? 1 : 0) - (bas.has("ArrowLeft") ? 1 : 0); if (v || l) bouger(s, v * 2.3 * dt, l * 2.4 * dt); };
    const EC = [[cv, "pointerdown", enBas], [cv, "pointermove", glisse], [cv, "pointerup", enHaut], [cv, "pointercancel", enHaut], [cv, "contextmenu", non], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", perte], [document, "visibilitychange", cache0]]; EC.forEach(q => q[0].addEventListener(q[1], q[2])); const retirer = () => EC.forEach(q => q[0].removeEventListener(q[1], q[2]));

    /* --- Ce qui arrive --- */
    function suivre() {
      for (const e of s.evt.splice(0)) {
        const D = s.ride, R = D ? lieu3(D.q, borne(D.v, 0, 1)) : [0, 0, 1];
        if (e.k === "debout") { vib(e.q >= 1 ? "ok" : "tic"); if (e.q >= 1) { eclater(18, Y); secousse = Math.max(secousse, 0.12); } annoncer(e.q >= 1 ? "Départ canon !" : e.q > 0.45 ? "Debout !" : e.e < 0 ? "Un peu tôt" : "Un peu tard", e.q >= 1 ? 1 : 0); if (e.q >= 1) eclat = tv; } else if (e.k === "sansrame") annoncer("Tenez plus longtemps", -1); else if (e.k === "passee") { if (s.iv < s.vagues.length) annoncer("Passée", 0); }
        else if (e.k === "figure") { vib("tic"); if (FIG[e.fig].air) { freiner(0.42); eclater(12, B); } else if (e.q >= 1) freiner(0.12); } else if (e.k === "pose") { const F = FIG[e.fig]; vib(e.q > 0.8 ? "bravo" : "ok"); annoncer((e.double ? "Doublé ! " : e.ordo ? "Prescrit ! " : "") + F.nom + (e.air && e.rec < 1 ? ", bancal" : e.bien && !e.neuf && s.mul < 4 ? " : variez !" : ""), e.q > 0.8 && e.rec >= 1 ? 1 : 0, e.pts); if (e.q > 0.8) { eclat = tv; tamis = 1; eclater(e.air || e.bouquet ? 26 : 14, e.bouquet ? O : Y); if (e.air || e.bouquet) secousse = Math.max(secousse, 0.12); } if (e.air) { gicler(R, 60, 1, [0.2, 0.9, 0.3], 0.8); } }
        else if (e.k === "gigote") { vib("rate"); annoncer("Doucement !", -1); } else if (e.k === "tard") { vib("rate"); annoncer("Trop tard", -1); } else if (e.k === "mousse") { annoncer("Descendez !", -1); vib("coup"); } else if (e.k === "tube") { if (msg && msg.c < 0) msg = null; vib("ok"); tamis = 1; } else if (e.k === "vite") vib("coup");
        else if (e.k === "sorti") { souffle = tv; freiner(e.t > 1.5 ? 0.4 : 0.15); eclater(30, B);  vib("bravo"); eclat = tv; annoncer((e.double ? "Doublé ! " : "") + "Tube de " + virgule(e.t, 1) + " s", 1, e.pts); for (let i = 0; i < 3; i++) souffler([-0.25 - i * 0.25, 0.45, 0.7], 9, 0.16, 1.7, 0.35); } else if (e.k === "avis") vib("coup"); else if (e.k === "dessous") { annoncer("Passé dessous", 1, e.pts); vib("ok"); secousse = 0.18; } else if (e.k === "ecroule") { annoncer("Refermée !", -1); secousse = 0.3; vib("boum"); }
        else if (e.k === "nez") annoncer("Pieds au bord", 1); else if (e.k === "recule") { if (e.pts > 3) annoncer(virgule(e.t, 1) + " s au bord", 1, e.pts); } else if (e.k === "glissade") { annoncer("Glissade", -1); vib("rate"); } else if (e.k === "plancton") { vib("tic"); tamis = 0.7; eclater(5, "#6FF6FF"); } else if (e.k === "clapot") { annoncer("Clapot !", -1); vib("rate"); gicler(R, 40, 0.8, [0, 1, 0.3], 0.7); secousse = 0.2; } else if (e.k === "frole") { annoncer("Au ras !", 1, 11); eclater(8, Y); }
        else if (e.k === "chute") { comment = hasard(DITS[e.quoi] || DITS.mousse); vib("boum"); secousse = 0.4; gicler(R, 110, 1.6, [0.1, 1, 0.3], 1.3); souffler(R, 12, 0.25, 0.1, 0.5); annoncer(e.quoi === "gigote" ? "Trop de gigotage" : "Plouf !", -1); } else if (e.k === "finie" || e.k === "perdue") { comment = hasard(DITS[e.k]); vib(e.k === "finie" ? "ok" : "rate"); annoncer(e.k === "finie" ? (D.sans ? "Sans faute !" : "Au bout !") : "Trop loin", e.k === "finie" ? 1 : -1); } else if (e.k === "manquee") { comment = hasard(DITS.manquee); vib("rate"); } else if (e.k === "serie") { msg = null; trace.length = 0; } else if (e.k === "fin") { if (s.reussi) gloire = tv; vib(s.reussi ? "bravo" : "fin"); }
      }
      if (s.mul !== mulAv) { if (s.mul > mulAv) tMul = tv; else if (mulAv >= 2 && scene.C) sauter("x1", 26, "#FF7A5C", -40); mulAv = s.mul; }
      const D0 = s.ride; if (D0 && s.phase === "glisse" && !D0.annonce && D0.t > D0.duree - REG.finalT) { D0.annonce = 1; sauter("BOUQUET FINAL", 27, O, -70); }
      const v = score(s); if (v !== direct) { direct = v; if (opt.onScore) opt.onScore(v); }
    }

    function dessiner(dt) {
      tv += dt; const j = carteOuverte() && demo ? demo.s : s; particules(Math.min(dt, 0.05)); const r = scener(j, dt); if (r.X && r.X.n0) { scene.X = r.X.n0; const h = r.X.h; scene.C = [h[0], h[1], borne(h[2] * 0.95, 50, 80)]; } ctx.save(); ctx.beginPath(); ctx.rect(0, HV, W, H - HV); ctx.clip();
      if (carteOuverte()) regles(); else { reperes(j, r); tracerSauts(Math.min(dt, 0.05)); bilan(); if (msg && tv - msg.d < 1.1 && s.phase !== "bilan" && s.phase !== "rival" && s.phase !== "fin") { const Q = scene.C || [180, 380, 60], px = msg.t.length > 22 ? 13.5 : 16; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(msg.t).width / 2 + 17; pastille(msg.t, borne(Q[1] + Q[2] + 34, 180, H - 22), px, msg.c > 0 ? "rgba(24,112,74,.95)" : msg.c < 0 ? "rgba(184,48,28,.95)" : "rgba(38,7,109,.9)", C, borne(Q[0], l, W - l)); } }
      if (clos) { const t = s.reussi ? (s.riv ? "Victoire !" : "Objectif atteint !") : s.riv ? rang(s.place) + " : il fallait gagner" : "Il manquait " + pl(s.cible - total(s), "point", "points"); boite(ctx, 24, 96, 312, 74, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, t, 180, 122, t.length > 24 ? 17 : 23, s.reussi ? VERT : Y); texte(ctx, total(s) + " points, " + pl(s.stats.figures, "figure", "figures"), 180, 150, 13, C); } ctx.restore(); tableau();
    }
    const arret = boucle(() => {
      // Le temps réel, par petits pas fixes : sous 20 images par seconde, le jeu ne ralentit pas ; seul le dessin s'allège.
      const t = performance.now(), dt = Math.min(0.3, Math.max(0, (t - avant) / 1000)); avant = t; if (carteOuverte()) { carteT += dt; avancerDemo(Math.min(dt, 0.1)); if (carteT > 40) entamer(); } else if (!clos) { clavier(dt); avancerJeu(dt); suivre(); }
      if (document.visibilityState !== "hidden") { lent = dt > 0.024 ? lent + dt : Math.max(0, lent - dt * 0.5); if (lent > 0.8) { lent = 0; if (ech * cv.width > 230) ech *= 0.72; else eco = true; if (ech * cv.width < 420) eco = true; } } dessiner(Math.min(dt, 0.1));
      if (s.fini && !clos) {
        clos = true; const st = { vagues: s.stats.vagues, figures: s.stats.figures, sauts: s.stats.sauts, tube: Math.floor(s.stats.tube), long: Math.floor(s.stats.long), meilleure: s.stats.meilleure }, tb = s.stats.tube, faits = s.notes.filter(x => x.fin === "finie").length, detail = (s.riv ? rang(s.place) + " sur " + (s.riv.length + 1) + " avec " + total(s) + " points" : total(s) + " points pour " + s.cible) + ", " + pl(st.figures, "figure", "figures") + (tb >= 0.5 ? ", " + virgule(tb, 1) + " s de tube" : "") + ", " + pl(faits, "vague menée au bout", "vagues menées au bout") + (faits < T.nb && !s.reussi ? ". Une vague finie rapporte une prime" : "");
        minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: st }); }, 2100);
      }
    });
    { const p = peintre(); ech = Math.min(1, (p && p.lente ? 400 : 860) / cv.width); } cv.focus({ preventScroll: true });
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
  // La jauge en arc du jeu, en petit : val de -1 à 1, vert au milieu, orange, rouge aux bouts, avec la forme de chaque couleur.
  function miniArc(g, x, y, ray, mil, ouv, val, sens) { const A = u => mil + (sens ? -1 : 1) * u * ouv, Z = [[-1, -0.7, "#F2543D"], [-0.7, -0.45, "#FFA23A"], [-0.45, 0.45, "#45D68F"], [0.45, 0.7, "#FFA23A"], [0.7, 1, "#F2543D"]]; g.lineCap = "round"; g.beginPath(); g.arc(x, y, ray, mil - ouv, mil + ouv); g.strokeStyle = N; g.lineWidth = 8.5; g.stroke(); g.lineCap = "butt"; for (const [a, b, c] of Z) { const p = A(a), q = A(b); g.beginPath(); g.arc(x, y, ray, Math.min(p, q), Math.max(p, q)); g.strokeStyle = c; g.lineWidth = 5; g.stroke(); } const v = Math.abs(val); marque(g, x + Math.cos(A(val)) * ray, y + Math.sin(A(val)) * ray, v < 0.6, 8); }
  const etoile5 = (g, x, y, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.45 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = N; g.lineWidth = 1.2; g.lineJoin = "round"; g.stroke(); };
  const gros = (g, t, x, y, px, c) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = px * 0.26; g.strokeStyle = N; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
  const ballant = (s, v, a) => 0.5 + 0.5 * Math.sin(s * v + (a || 0));
  // Une montée vers la crête puis un lâcher à t0 = 0,95 s : u, l'avancement de la figure. Sert à plusieurs cartes.
  function montee(g, s, o) {
    const c = s % 2.6, M = miniVague(g, { lieu: o.lieu, s, mx: o.mx, cret: o.cret, blanc: o.blanc && c < 1.5 }), t0 = 0.95, v = c < 0.25 ? 0.08 : c < t0 ? mel(0.08, 0.96, doux((c - 0.25) / (t0 - 0.25))) : 0, u = borne((c - t0) / 0.75, 0, 1), x = o.x || 88; miniMousse(g, M, { s });
    if (c < t0) pion(g, x, M.y(v), 25, c < 0.25 ? 0 : 0.95, c < 0.25 ? POSES.creux : POSES.monte, M.L); else { const h = o.saut ? 24 * Math.sin(PI * u) : 6 * Math.sin(PI * u), y = M.y(mel(0.96, 0.4, doux((u - 0.35) / 0.65))) - h; gerbe(g, x - 6, M.y(0.95), u * 1.1, M.E.ecume); pion(g, x + (o.saut ? 10 * u : 0), y, 25, o.tour ? mel(0.9, -5.6, doux(u)) : mel(0.95, -0.7, doux(u * 1.4)), o.saut ? melPose(POSES.saut, POSES.creux, doux((u - 0.7) * 3)) : melPose(POSES.vire, POSES.creux, u), M.L); if (u > 0.12 && c < 2.3) for (let i = 0; i < 3; i++) etoile5(g, 60 + i * 28, 16 + 3 * Math.sin(s * 6 + i), 6.5, Y); }
    const fy = c < 0.25 ? 98 : mel(98, 48, doux((c - 0.25) / (t0 - 0.25))); doigt(g, 143, fy, c < t0, [[143, 98], [143, fy]]); return { c, u, M };
  }
  const CARTES = {
    depart: ["Tenez, puis lâchez", "Tenez pour ramer. L'anneau se ferme : lâchez !", (g, L, H1, s) => { const c = s % 2.6, M = miniVague(g, { lieu: "matin", s, mx: -30, cret: mel(62, 38, doux(c / 1)) }), u = borne(c / 1, 0, 1), x = 78, y = mel(96, 62, doux(u)) + (c > 1 ? 24 * doux((c - 1) / 0.6) : 0); pion(g, x + (c > 1 ? 18 * doux((c - 1) / 0.8) : 0), y, 27, c < 1 ? 0.1 : -0.35, c < 1 ? POSES.rame : POSES.glisse, M.L, { t: s }); if (c < 1.35) { g.strokeStyle = "rgba(255,251,242,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(x + 4, y - 8, 19, 0, 6.3); g.stroke(); g.strokeStyle = c > 0.9 ? "#8FF0B4" : Y; g.lineWidth = 4; g.beginPath(); g.arc(x + 4, y - 8, 19 + 26 * (1 - u), 0, 6.3); g.stroke(); } if (c > 1.02) marque(g, 24, 24, true, 11); doigt(g, 136, 94, c < 1); }],
    vite: ["Glissez vers le bas", "Vers le bas, la planche file et fuit la mousse.", (g, L, H1, s) => { const c = s % 2.4, u = doux((c - 0.3) / 0.8), M = miniVague(g, { lieu: "matin", s: s * 1.4, mx: mel(40, 16, u) }); miniMousse(g, M, { s }); const x = mel(66, 100, u), y = M.y(mel(0.72, 0.1, u)); if (u > 0.2) { g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); for (let i = 0; i < 4; i++) { const l = 14 + 6 * i, k = x - 30 - ((s * 120 + i * 19) % 26); g.moveTo(k, y - 24 + i * 9); g.lineTo(k - l, y - 24 + i * 9); } g.stroke(); } pion(g, x, y, 27, c < 0.3 ? 0.1 : mel(-0.8, -0.05, doux((c - 0.7) / 0.5)), POSES.creux, M.L); const fy = mel(44, 96, u); doigt(g, 143, fy, true, [[143, 44], [143, fy]]); }],
    figure: ["Lâchez à la crête", "Glissez vers le haut, lâchez tout en haut : figure !", (g, L, H1, s) => { montee(g, s, { lieu: "matin", mx: 26 }); }],
    vert: ["Restez dans le vert", "Ni dans la mousse, ni trop loin : suivez l'arc.", (g, L, H1, s) => { const c = s % 3.6, q = c < 0.7 ? 0.1 : c < 2.2 ? 0.42 : 0.86, M = miniVague(g, { lieu: "matin", s, mx: 34, cret: 40 }); miniMousse(g, M, { s }); const x = mel(30, 132, q), bon = q > 0.2 && q < 0.7; pion(g, x, M.y(0.36) - 6 + (bon ? 0 : Math.sin(s * 16)), 21, 0, bon ? POSES.glisse : POSES.bancal, M.L, { mine: bon ? "" : "oh" }); miniArc(g, x, M.y(0.36) - 14, 31, PI * 0.5, 0.95, bon ? 0 : q < 0.2 ? -0.86 : 0.86, true); }],
    choix: ["Choisissez la vague", "Trois étoiles valent plus : laissez passer, puis ramez.", (g, L, H1, s) => { const c = s % 3, i = c < 0.75 ? 0 : 1, u = i ? (c - 0.75) / 0.9 : c / 0.75, M = miniVague(g, { lieu: "plage", s, mx: -40, cret: i ? mel(66, 32, doux(u)) : mel(68, 56, Math.sin(PI * u)) }); const y = i ? mel(92, 56, doux(u)) : 92 - 7 * Math.sin(PI * u); pion(g, 76, y, 25, 0.1, i ? (c > 1.7 ? POSES.glisse : POSES.rame) : POSES.assis, M.L, { t: s }); [1, 3].forEach((n, k) => { const x = 40 + k * 66; boite(g, x - 28, 6, 56, 20, 8, k === i ? N : "rgba(38,7,109,.5)"); g.strokeStyle = k === i ? Y : "rgba(255,255,255,.3)"; g.lineWidth = 2; g.stroke(); for (let q = 0; q < 3; q++) { const X = x - 15 + q * 15; if (q < n) etoile5(g, X, 16, 5.4, Y); else rond(g, X, 16, 1.8, "rgba(255,255,255,.5)"); } }); marque(g, 40 + i * 66, 38, !!i, 8); doigt(g, 136, 96, !!i && c < 1.7); }],
    serie: ["Changez de figure", "Une figure différente à chaque fois : jusqu'à x4.", (g, L, H1, s) => { const c = s % 2.7, i = Math.min(2, Math.floor(c / 0.8)), u = (c - i * 0.8) / 0.8, M = miniVague(g, { lieu: "plage", s: s * 1.3, mx: 24 }); miniMousse(g, M, { s }); const v = Math.sin(PI * borne(u, 0, 1)); gerbe(g, 82, M.y(0.95), (u - 0.4) * 1.8, M.E.ecume); pion(g, 88, M.y(0.1 + 0.88 * v), 24, u < 0.45 ? 0.95 : mel(0.9, -0.9, doux((u - 0.45) * 4)), u < 0.45 ? POSES.monte : POSES.vire, M.L); gros(g, "x" + ["1", "1,5", "2"][i], 128, 26, 20 + i * 4, i === 2 ? "#8FF0B4" : Y); for (let k = 0; k <= i; k++) etoile5(g, 18 + k * 17, 18, 7, Y); }],
    tube: ["Tenez sans bouger", "La vague se creuse : baissé, la lèvre passe sur vous.", (g, L, H1, s) => { const c = s % 2.8, u = doux(c / 1), mx = mel(0, 48, u), M = miniVague(g, { lieu: "recif", s, mx, cret: 28 }); g.fillStyle = "rgba(0,40,70,.4)"; g.beginPath(); g.ellipse(mx + 34, 68, 40, 34, 0, 0, 6.3); g.fill(); pion(g, 82, M.y(0.32), 27, 0, melPose(POSES.glisse, POSES.baisse, doux(c * 2.4)), M.L); miniMousse(g, M, { s, tube: 1 }); if (c > 1.05) { gros(g, "+" + Math.min(90, 10 * Math.floor((c - 0.95) * 8)), 118, 18, 17, Y); } doigt(g, 143, 84, true); }],
    sortie: ["Sortez par le bas", "La lumière baisse ? Glissez vers le bas, vite !", (g, L, H1, s) => { const c = s % 2.4, u = doux((c - 0.6) / 0.6), M = miniVague(g, { lieu: "recif", s, mx: 46, cret: 28 }), noir = 0.5 * doux(c / 0.6) * (1 - u); g.fillStyle = "rgba(0,40,70,.4)"; g.beginPath(); g.ellipse(80, 68, 40, 34, 0, 0, 6.3); g.fill(); const dehors = u > 0.4; if (dehors) miniMousse(g, M, { s, tube: 1 }); if (u > 0.3) gerbe(g, 78, 78, (c - 0.8) / 1, M.E.ecume); pion(g, mel(72, 116, u), M.y(mel(0.36, 0.06, u)), 26, mel(0, -0.35, u), u > 0.85 ? POSES.joie : POSES.baisse, M.L); if (!dehors) miniMousse(g, M, { s, tube: 1 }); if (noir > 0.02) { g.fillStyle = "rgba(4,10,50," + noir + ")"; g.fillRect(0, 0, 160, 120); } if (u > 0.8) marque(g, 22, 20, true, 10); const fy = mel(52, 100, u); doigt(g, 143, fy, true, [[143, 52], [143, fy]]); }],
    dessus: ["Passez par-dessus", "La crête blanchit : montez et lâchez tout en haut.", (g, L, H1, s) => { const { c } = montee(g, s, { lieu: "orage", mx: 20, blanc: 1, x: 84 }); if (c < 0.95) for (let i = 0; i < 2; i++) { const x = 104 + i * 18, y = 20 + 3 * Math.sin(s * 6); poly(g, [[x - 6, y], [x + 6, y], [x, y + 9]], "#FF7A5C"); g.strokeStyle = N; g.lineWidth = 1.5; g.stroke(); } }],
    dessous: ["Ou par-dessous", "Trop tard pour monter ? Foncez au ras de l'eau.", (g, L, H1, s) => { const c = s % 2.4, u = doux((c - 0.2) / 0.7), M = miniVague(g, { lieu: "orage", s: s * 1.5, mx: 10, blanc: 1 }), t = borne((c - 0.8) / 0.7, 0, 1); miniMousse(g, M, { s }); pion(g, mel(66, 112, doux((c - 0.3) / 1.2)), M.y(mel(0.7, 0.02, u)) + 3, 25, mel(-0.6, 0, u), POSES.baisse, M.L); for (let i = 0; i < 9; i++) { const y = mel(M.cr, 78, t * t) + 6 * Math.sin(i * 2 + s * 5) * t; if (t > 0) { rond(g, 46 + i * 11, y + 1.5, 7 + (i % 3) * 2, M.E.ombre); rond(g, 46 + i * 11, y, 6.4 + (i % 3) * 2, M.E.ecume); } } if (c > 1.05) marque(g, 22, 20, true, 10); const fy = mel(50, 102, u); doigt(g, 146, fy, true, [[146, 50], [146, fy]]); }],
    bord: ["Marchez au bord", "Doigt immobile : il va au bout de la planche.", (g, L, H1, s) => { const c = s % 2.6, u = doux((c - 0.25) / 0.75), M = miniVague(g, { lieu: "lagon", s, mx: 14, cret: 44 }); miniMousse(g, M, { s }); pion(g, 78, 84, 28, 0, melPose(melPose(POSES.glisse, POSES.marche, doux(u * 2)), POSES.nez, doux(u * 2 - 1)), M.L, { long: 2.7 }); if (c > 1) gros(g, "+" + 5 * Math.floor((c - 0.8) * 9), 40, 20, 16, Y); doigt(g, 140, 98, true); }],
    equilibre: ["Gardez l'équilibre", "Il penche ? Glissez le doigt de l'autre côté.", (g, L, H1, s) => { const c = s % 2.8, b = c < 0.8 ? doux(c / 0.8) : c < 1.6 ? 1 - doux((c - 0.8) / 0.55) : 0, M = miniVague(g, { lieu: "lagon", s, mx: 8, cret: 44 }), n = POSES.nez; miniMousse(g, M, { s }); g.save(); g.translate(98, 84); g.rotate(b * 0.42); pion(g, -20, 0, 28, 0, Object.assign({}, n, { ma: [n.ma[0], n.ma[1] - b * 0.3, n.ma[2]], mr: [n.mr[0], n.mr[1] + b * 0.35, n.mr[2]] }), M.L, { long: 2.7, mine: b > 0.5 ? "oh" : "" }); g.restore(); miniArc(g, 92, 66, 54, -PI * 0.5, 0.85, b * 0.88); const fx = c < 0.8 ? 112 : mel(112, 64, doux((c - 0.8) / 0.5)); doigt(g, fx, 104, true, [[112, 104], [fx, 104]]); }],
    ordo: ["Variez les figures", "Quatre figures prescrites : une prime pour chacune.", (g, L, H1, s) => { const c = s % 3.2, i = Math.min(3, Math.floor(c / 0.7)), u = borne((c - i * 0.7) / 0.7, 0, 1), M = miniVague(g, { lieu: "couchant", s, mx: 24 }); miniMousse(g, M, { s }); const ph = [mel(0.9, -0.9, u), mel(0.9, 5.4, u), mel(-0.4, -2.8, Math.sin(PI * u)), 0.2][i]; pion(g, 94, M.y(i === 2 ? 0.5 : 0.82) - (i === 3 ? 24 * Math.sin(PI * u) : 0), 24, ph, i === 3 ? POSES.saut : POSES.vire, M.L); boite(g, 8, 6, 30, 78, 6, "#FFFBF2"); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke(); for (let k = 0; k < 4; k++) { const y = 17 + k * 18.5; boite(g, 15, y - 6.5, 13, 13, 3, "#E3DAF6"); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke(); if (k < i || k === i && u > 0.55) marque(g, 21.5, y, true, 7); } }],
    saut: ["Sautez", "Prenez de la vitesse en bas, puis lâchez en haut.", (g, L, H1, s) => { const { c } = montee(g, s, { lieu: "couchant", mx: 20, cret: 56, saut: 1, tour: 1 }); const v = c < 0.95 ? mel(0.4, 0.95, doux(c / 0.5)) : mel(0.95, 0.4, doux((c - 0.95) / 1)), a0 = PI * 0.8, a1 = PI * 1.35; g.lineCap = "round"; g.beginPath(); g.arc(88, 72, 44, a0, a1); g.strokeStyle = N; g.lineWidth = 9; g.stroke(); g.beginPath(); g.arc(88, 72, 44, a0, mel(a0, a1, v)); g.strokeStyle = v > 0.66 ? "#45D68F" : "#FFA23A"; g.lineWidth = 5.5; g.stroke(); { const a = mel(a0, a1, 0.66); etoile5(g, 88 + 44 * Math.cos(a), 72 + 44 * Math.sin(a), 6.5, v > 0.66 ? Y : "#CFC4EE"); } }],
    panneau: ["Suivez le panneau", "La figure annoncée, faite à temps, compte double.", (g, L, H1, s) => { const c = s % 2.8, u = doux((c - 0.3) / 0.7), mx = mel(8, 46, u), M = miniVague(g, { lieu: "bassin", s, mx, cret: 44 }); g.fillStyle = "rgba(0,30,90,.4)"; g.beginPath(); g.ellipse(mx + 32, 76, 34, 28, 0, 0, 6.3); g.fill(); pion(g, 80, M.y(0.24), 24, 0, POSES.baisse, M.L); miniMousse(g, M, { s, tube: 1 }); boite(g, 40, 5, 74, 24, 6, "#120A3E"); g.strokeStyle = "#FFB03A"; g.lineWidth = 2; g.stroke(); mots(g, "TUBE", 77, 18, 17, "#FFB03A"); if (c > 1) gros(g, "x 2", 134, 30, 24 + 3 * Math.sin(s * 5), "#8FF0B4"); doigt(g, 143, 90, true); }],
    lumiere: ["Ramassez la lumière", "Passez sur les grains : tous vos points grimpent.", (g, L, H1, s) => { const c = s % 2.4, M = miniVague(g, { lieu: "nuit", s, mx: 18 }), n = Math.min(5, Math.floor(c / 0.36)); miniMousse(g, M, { s }); const trajet = q => M.y(0.36 + 0.3 * Math.sin(q * 1.3)); for (let i = 0; i < 6; i++) { const x = 84 + (i * 0.36 + 0.3 - c) * 74; if (x < 78 || x > 158) continue; lueur(g, x, trajet(i * 0.36 + 0.3) - 6, 15, "#6FF6FF", 0.9); rond(g, x, trajet(i * 0.36 + 0.3) - 6, 3.2, "#EFFFFB"); } lueur(g, 74, trajet(c) - 8, 24 + n * 5, "#6FF6FF", 0.12 + n * 0.09); pion(g, 74, trajet(c), 24, 0.5 * Math.cos(c * 1.3), POSES.glisse, M.L); boite(g, 44, 8, 72, 12, 6, N); boite(g, 46, 10, 68 * (0.12 + n * 0.17), 8, 4, "#6FF6FF"); }],
    clapot: ["Évitez les clapots", "Contournez les bosses ; de justesse, c'est une prime.", (g, L, H1, s) => { const c = s % 2.4, M = miniVague(g, { lieu: "geante", s, mx: 14, cret: 22 }), x = 150 - c * 62, v = mel(0.32, 0.72, doux((c - 0.4) / 0.5)) - 0.4 * doux((c - 1.6) / 0.6); miniMousse(g, M, { s }); ell(g, x, 84, 17, 6, voile(M.E.prof, 0.8)); g.fillStyle = M.E.corps; g.beginPath(); g.moveTo(x - 17, 85); g.quadraticCurveTo(x - 4, 66, x + 2, 68); g.quadraticCurveTo(x + 10, 72, x + 17, 85); g.fill(); for (let i = 0; i < 5; i++) rond(g, x - 10 + i * 5, 74 - 5 * Math.sin(PI * (0.15 + i * 0.17)), 4, "#FFFFFF"); pion(g, 74, M.y(v), 19, c < 0.9 ? 0.6 : -0.2, POSES.creux, M.L); if (c > 0.95 && c < 2.1) { marque(g, 24, 18, true, 10); gros(g, "+11", 104, 24, 17, Y); } const fy = mel(94, 52, doux((c - 0.4) / 0.5)); doigt(g, 143, fy, true, [[143, 94], [143, fy]]); }],
    duel: ["Battez Gélule", "Vos deux meilleures vagues contre les deux siennes.", (g, L, H1, s) => { const c = s % 3, M = miniVague(g, { lieu: "plage", s, mx: -30, cret: 52 }); pion(g, 42, 98, 21, 0.1 * Math.sin(s * 2), POSES.glisse, M.L); pion(g, 120, 98, 21, 0.1 * Math.sin(s * 2 + 2), POSES.monte, M.L, { tenue: TENUES.gelule }); const J1 = [[40, [22, 9, 27], O], [118, [18, 20, 7], "#D43F62"]]; J1.forEach(([x, H2, co], k) => { boite(g, x - 31, 5, 62, 38, 7, "rgba(38,7,109,.88)"); const min = Math.min(...H2); H2.forEach((h, i) => { const u = doux((c - i * 0.3) / 0.3), y = h * u, X = x - 21 + i * 16; boite(g, X, 38 - y, 11, Math.max(1, y), 2, h === min && c > 0.95 ? "#6F66A6" : co); if (h === min && c > 0.95) { g.strokeStyle = "#FFFFFF"; g.lineWidth = 2; g.beginPath(); g.moveTo(X, 38); g.lineTo(X + 11, 27); g.stroke(); } }); if (!k && c > 1.05) marque(g, x + 31, 9, true, 8); }); }],
    fond: ["Enfoncez-vous", "Vers le haut, plus profond ; vers le bas, la sortie.", (g, L, H1, s) => { const c = s % 3, a = c < 1.6 ? doux(c / 1) : 1 - doux((c - 1.6) / 0.7), M = miniVague(g, { lieu: "cristal", s, mx: 44, cret: 24 }); g.fillStyle = "rgba(0,70,90,.35)"; g.beginPath(); g.ellipse(78, 66, 44, 38, 0, 0, 6.3); g.fill(); pion(g, mel(106, 58, a), M.y(mel(0.2, 0.42, a)), 25, 0, POSES.baisse, M.L); miniMousse(g, M, { s, tube: 1 }); gros(g, "+" + Math.round(10 + 50 * a), 118, 18, 14 + 8 * a, a > 0.5 ? "#8FF0B4" : Y); const fy = mel(98, 54, a); doigt(g, 143, fy, true, [[143, 98], [143, 54]]); }],
    finale: ["Gagnez partout", "Quatre lieux, cinq rivaux : toutes les vagues comptent.", (g, L, H1, s) => { const c = s % 4, i = Math.floor(c), lieu = ["recif", "orage", "couchant", "nuit"][i], M = miniVague(g, { lieu, s, mx: 22 }); miniMousse(g, M, { s }); pion(g, 88, M.y(0.45 + 0.35 * Math.sin(s * 3)), 25, 0.7 * Math.cos(s * 3), POSES.glisse, M.L); for (let k = 0; k < 4; k++) { rond(g, 50 + k * 20, 12, 6, k < i ? "#5CE0A0" : k === i ? Y : "rgba(38,7,109,.6)"); g.strokeStyle = N; g.lineWidth = 1.8; g.stroke(); } const y = 34; g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.moveTo(132, y - 10); g.lineTo(152, y - 10); g.quadraticCurveTo(151, y + 5, 142, y + 7); g.quadraticCurveTo(133, y + 5, 132, y - 10); g.fill(); g.stroke(); boite(g, 136, y + 9, 12, 5, 2, Y); g.stroke(); mots(g, "1", 142, y - 2, 11, N); }],
  };
  const PLAN = [["depart", "vite", "figure", "vert"], ["choix", "serie"], ["tube", "sortie"], ["dessus", "dessous"], ["bord", "equilibre"], ["ordo", "saut"], ["panneau"], ["lumiere"], ["clapot"], ["duel"], ["fond"], ["finale"]];
  const cartesDe = n => { const t = tour(n), L = PLAN[t.i]; return (n < NIVEAUX.length ? L : L.slice(0, 1)).map(k => ({ titre: CARTES[k][0], texte: CARTES[k][1], dessin: (g, l, h, s) => { if (!LOGO && typeof Image !== "undefined") { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } CARTES[k][2](g, l, h, s); } })); };
  PharmacoArcadeNiveaux.surf = {
    stats: [{ cle: "vagues", nom: "Vagues prises" }, { cle: "figures", nom: "Figures réussies" }, { cle: "sauts", nom: "Sauts au-dessus de la lèvre" }, { cle: "tube", nom: "Secondes dans le tube" }, { cle: "long", nom: "Plus long tube (s)", max: 1 }, { cle: "meilleure", nom: "Meilleure vague (points)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles: cartesDe,
    jouer,
    _coeur: { creer, pas, tour, appui, relache, bouger, passer, score, total, arrivee, section, auto, peintre, REG, FIG, NIVEAUX, DUR },
  };
})();
