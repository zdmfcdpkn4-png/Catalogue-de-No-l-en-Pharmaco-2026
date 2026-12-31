/* La borne souvenir : le tennis et le minigolf des niveaux 2 à 10 (demande du pharmacien, 30 décembre, d'après deux notes de conseils qu'il a jointes). Le
   niveau 1 reste le jeu du concours. jeux.js n'est pas modifié : le temps d'une partie, ses tables de réglages exposées (_coeur.REGL_TENNIS, REGL_MINIGOLF
   et MG_PLANS) reçoivent ce qui suit, puis sont rendues.
   Tennis : neuf adversaires, du « régulier » à la « légende » (table ADVERSAIRES). L'automate lit la balle après un temps de réaction, la suit puis l'anticipe,
   apprend les rebonds, place mieux sa spatule, se trompe de moins en moins et finit par viser loin de vous. Son niveau ne dépend pas du score (règle de la salle,
   31 décembre : la forme, qui l'ajustait d'après les derniers points, est retirée).
   Minigolf : neuf parcours de cinq trous (PARCOURS), un trou de plus en plus étroit, des points selon le par. Le rayon du trou ne dépend que du niveau
   (le coup de pouce d'après les trous finis est retiré le 31 décembre, même règle).
   PharmacoSouvenirJeux.monter(jeu, n, C) : n de 1 à 9 ; rend null (autre jeu), ou { options, geste, sol, mots, teintes, oter }, voir souvenir-mondes.js ;
   bowling : { jeu } , une partie à lancer à la place de celle de jeux.js (souvenir-bowling.js).
   Banc et tableau de suivi, sans navigateur : node outils/arcade/souvenir-etalon.js tennis|minigolf. */
(() => {
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = 2 * Math.PI, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  // Pose des propriétés calculées sur une table de réglages, et rend de quoi les ôter : les valeurs d'origine reviennent telles quelles.
  const poser = (C, P) => { const avant = {}; for (const k in P) { avant[k] = Object.getOwnPropertyDescriptor(C, k); Object.defineProperty(C, k, { configurable: true, enumerable: true, get: P[k] }); } return () => { for (const k in avant) Object.defineProperty(C, k, avant[k]); }; };

  /* ================= Tennis : l'automate ================= */
  // Une colonne par niveau, de 2 à 10. vit : vitesse (px/s) ; reac : temps de réaction (s) ; antic : part du point de chute dans ce qu'il vise (le reste : la balle
  // elle-même) ; rebonds : part des rebonds qu'il prévoit ; ecart : erreur de placement (px, à la vitesse du service) ; faute : part des coups où il se trompe
  // franchement ; effet : à quel point il cherche le côté libre ; v0 : vitesse du service (px/s), chaque renvoi accélérant la balle comme au concours.
  // Le premier de ces adversaires est déjà vif : l'automate du concours (niveau 1), sans temps de réaction et rebonds compris, l'était aussi.
  const ADVERSAIRES = {
    nom: ["le régulier", "l'amateur éclairé", "l'intermédiaire", "le confirmé", "l'avancé", "l'expert", "le champion", "le professionnel", "la légende"],
    vit: [230, 237, 244, 252, 260, 269, 278, 287, 296], reac: [0.22, 0.2, 0.18, 0.16, 0.14, 0.12, 0.1, 0.075, 0.05], antic: [0.7, 0.74, 0.78, 0.82, 0.86, 0.9, 0.94, 0.97, 1],
    rebonds: [0.4, 0.5, 0.6, 0.7, 0.79, 0.87, 0.94, 1, 1], ecart: [16, 15, 14, 13, 12, 10.9, 9.8, 8.7, 7.5], faute: [0.12, 0.11, 0.1, 0.09, 0.08, 0.069, 0.058, 0.046, 0.035],
    effet: [0.14, 0.19, 0.24, 0.29, 0.34, 0.4, 0.46, 0.52, 0.58], v0: [308, 313, 318, 323, 328, 334, 340, 346, 352],
  };
  const PAS = 1 / 240, G = 14, D = 346, RB = 11, YA = 103, YJ = 419, DEMIJ = 7.7;
  const auNiveau = n => { const i = borne(n - 1, 0, 8), a = Math.floor(i), b = Math.min(8, a + 1), P = {}; for (const k in ADVERSAIRES) if (k !== "nom") P[k] = ADVERSAIRES[k][a] + (ADVERSAIRES[k][b] - ADVERSAIRES[k][a]) * (i - a); return P; };
  const replier = x => { const g = G + RB, L = D - G - 2 * RB, u = (((x - g) % (2 * L)) + 2 * L) % (2 * L); return g + (u > L ? 2 * L - u : u); };
  // source() : où est la balle qui part vers l'automate ; relire(M) : facultatif, remet le miroir M d'accord avec la partie (étalon seulement).
  function automate(n, C, source, relire) {
    const M = { t: 0, ax: 180, px: 180, b: null, pour: 0, contre: 0, demi: C.demiA, forme: 0, suivi: { coups: 0, touches: 0, fautes: 0, ecart: 0 } }, derniers = [], ouvre = Math.hypot; let P = auNiveau(n), libre = true, v = 0, paire = false, lit = 0, vise = 180;
    const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7;
    // Une balle part vers lui, vitesse (vx, vy) : il ne la lira qu'après son temps de réaction, avec l'erreur tirée pour ce coup.
    const part = (vx, vy) => { const [x, y] = source(M); M.b = { x, y, vx, vy }; lit = M.t + P.reac * (0.8 + 0.4 * Math.random()); const k = ouvre(vx, vy) / P.v0, f = Math.random() < P.faute; M.err = f ? (Math.random() < 0.5 ? -1 : 1) * (M.demi + DEMIJ + 6 + 22 * Math.random()) : borne(gauss() * P.ecart * k, -60, 60); M.effet = f ? 0 : P.effet * (0.6 + 0.4 * Math.random()); M.suivi.coups++; if (f) M.suivi.fautes++; };
    // Le point s'achève : sur les cinq derniers, il hausse ou baisse un peu son jeu, sans à-coup.
    const compter = (pour, contre) => { if (pour + contre <= M.pour + M.contre) { M.pour = pour; M.contre = contre; return; } derniers.push(pour > M.pour ? 1 : -1); if (derniers.length > 5) derniers.shift(); M.pour = pour; M.contre = contre; }; // Le niveau de l'automate ne bouge pas avec le score : les parties restent comparables (règle de la salle, 31 décembre).
    function avancer() {
      M.t += PAS; if (relire) relire(M, compter); const b = M.b; libre = !b; if (!b) return;
      if (M.t >= lit) {
        // Le point de chute : droit devant, puis, avec l'expérience, rebonds compris. Moins il anticipe, plus il court après la balle.
        const X = b.x + b.vx * (YA - b.y) / b.vy, chute = borne(X, G + RB, D - RB) * (1 - P.rebonds) + replier(X) * P.rebonds, pres = borne((b.y - YA) / (YJ - YA), 0, 1), a = P.antic + (1 - P.antic) * (1 - pres) * 0.6;
        vise = borne(chute * a + b.x * (1 - a) + M.err + (M.px < 180 ? -1 : 1) * M.effet * M.demi, G + M.demi, D - M.demi);
        v += borne(borne((vise - M.ax) * 14, -P.vit, P.vit) - v, -P.vit * 12 * PAS, P.vit * 12 * PAS);
      } else v *= 1 - 10 * PAS;
      M.ax += v * PAS; b.x += b.vx * PAS; b.y += b.vy * PAS; if (b.x < G + RB) { b.x = 2 * (G + RB) - b.x; b.vx = Math.abs(b.vx); } else if (b.x > D - RB) { b.x = 2 * (D - RB) - b.x; b.vx = -Math.abs(b.vx); }
      if (b.y <= YA) { const e = Math.abs(b.x - M.ax); M.suivi.ecart += e; if (e <= M.demi + DEMIJ) M.suivi.touches++; M.b = null; }
    }
    // Le cœur du concours borne chaque pas de l'automate entre -robot et +robot, lus dans cet ordre : rendre -v puis v lui dicte sa vitesse. Il lit « erreur »
    // quand une balle part vers le haut, puis mesure sa vitesse par Math.hypot : on écoute cette seule mesure.
    const oter = poser(C, {
      robot() { paire = !paire; if (paire) avancer(); return libre ? P.vit : paire ? -v : v; }, v0: () => P.v0,
      erreur() { Math.hypot = (a, b) => { Math.hypot = ouvre; if (b < 0) { v = 0; part(a, b); } return ouvre(a, b); }; return 0; },
    });
    return { M, compter, oter: () => { Math.hypot = ouvre; oter(); } };
  }
  function tennis(n, C) {
    let a = null, b = null; const vu = PharmacoSouvenirJeux.vu = { derive: 0, coups: 0 };
    // Dans la page, la balle, les spatules et le score se lisent dans ce que le jeu dessine : son état n'est pas exposé.
    const source = M => { if (!b || M.t - b[2] > 0.3) return [180, 261]; let x = b[0]; if (a && b[2] - a[2] < 0.12 && b[1] > a[1]) x = replier(b[0] + (b[0] - a[0]) / (b[1] - a[1]) * (YJ - b[1])); return [x, YJ]; };
    const A = automate(n, C, source), M = A.M;
    const geste = (k, q) => {
      if (k === "translate" && q[1] !== 223 && q[1] !== 165 && q[1] !== 357) { a = b; b = [q[0], q[1], M.t]; if (M.b) { vu.coups = M.suivi.coups; vu.derive = Math.max(vu.derive, Math.abs(M.b.x - q[0])); } }
      else if (k === "roundRect" && q[3] === 12) { if (q[1] === 80) M.ax = q[0] + M.demi; else if (q[1] === 430) M.px = q[0] + q[2] / 2; }
      else if (k === "fillText" && q[1] === 22 && q[2] > 235 && q[2] < 243) M.vc = +q[0]; else if (k === "fillText" && q[1] === 22 && q[2] > 280 && q[2] < 288) A.compter(+q[0], M.vc || 0);
    };
    return { geste, oter: A.oter, suivi: M };
  }

  /* ================= Minigolf : neuf parcours ================= */
  // Champs du jeu du concours : d départ, t trou, par, murs, flacons, blocs, flux, tapis, bacs, barre (voir jeux.js). En plus :
  // glisse [x1, y1, x2, y2, ax, ay, période, phase] : portoir qui va et vient ; ronde [x, y, r, ax, ay, période, phase] : flacon qui va et vient ;
  // tours [x, y, demi-longueur, rad/s, phase] : portoir qui tourne ; portes [x1, y1, x2, y2, période, phase, part ouverte] : portoir qui se rétracte ;
  // souffle [x, y, l, h, ax, ay, période] : poussée par bouffées ; glace [x, y, l, h] ; portails [x1, y1, x2, y2] : on entre par l'un, on sort par l'autre ;
  // puits [x, y, rayon, force] : attire (ou repousse, force négative).
  const RT = [13, 12.6, 12.2, 11.8, 11.4, 11, 10.7, 10.4, 10], VCAP = [300, 295, 288, 280, 272, 264, 256, 248, 240];
  const PARCOURS = [
    { mots: { "COLLANT": "NEIGE", "TAPIS COLLANT": "POUDREUSE" }, tapis: "#F4FAFF", trous: [
      { nom: "La première trace", par: 2, d: [180, 432], t: [180, 112], flacons: [[180, 270, 16]], tapis: [[36, 200, 84, 70], [240, 200, 84, 70]] },
      { nom: "Le virage du chalet", par: 3, d: [70, 432], t: [285, 420], murs: [[180, 470, 180, 190]], tapis: [[206, 86, 118, 62]] },
      { nom: "La patinoire", par: 2, d: [60, 430], t: [296, 104], glace: [[60, 150, 240, 200]], flacons: [[180, 250, 14], [112, 186, 11], [248, 316, 11]] },
      { nom: "L'entonnoir", par: 2, d: [180, 432], t: [180, 100], murs: [[12, 330, 135, 262], [348, 330, 225, 262]], flacons: [[90, 150, 12], [270, 150, 12]] },
      { nom: "La congère", par: 2, d: [180, 432], t: [62, 108], murs: [[120, 50, 120, 322], [240, 140, 240, 470]], tapis: [[22, 316, 80, 66]] },
    ] },
    { mots: { "COLLANT": "SABLE", "TAPIS COLLANT": "SABLE", "FLUX LAMINAIRE": "LA VAGUE" }, tapis: "#EBCB8B", trous: [
      { nom: "Le château de sable", par: 2, d: [180, 432], t: [180, 108], flacons: [[180, 250, 26], [128, 282, 12], [232, 282, 12]], tapis: [[96, 150, 168, 44]] },
      { nom: "La marée", par: 2, d: [60, 430], t: [300, 108], souffle: [[12, 180, 336, 110, 0, 190, 5]] },
      { nom: "Les parasols", par: 2, d: [180, 432], t: [180, 104], flacons: [[86, 330, 20], [180, 262, 20], [274, 330, 20], [92, 176, 20], [268, 176, 20]] },
      { nom: "La planche du surfeur", par: 2, d: [180, 432], t: [70, 108], murs: [[12, 260, 122, 260], [238, 260, 348, 260]], glisse: [[150, 226, 210, 226, 46, 0, 4.2, 0]] },
      { nom: "Le retour de baignade", par: 3, d: [46, 432], t: [184, 424], murs: [[86, 470, 86, 130], [262, 470, 262, 210]], tapis: [[104, 58, 140, 44]], bacs: [[308, 430, 15]] },
    ] },
    { mots: { "COLLANT": "MOUSSE", "TAPIS COLLANT": "MOUSSE", "FLUX LAMINAIRE": "LA PENTE" }, tapis: "#8DB266", trous: [
      { nom: "Le dévers", par: 2, d: [180, 432], t: [180, 104], flux: [[12, 170, 336, 170, 170, 0]], flacons: [[110, 138, 12], [250, 138, 12]] },
      { nom: "Les souches", par: 2, d: [60, 432], t: [304, 106], flacons: [[120, 366, 14], [206, 338, 14], [292, 356, 14], [84, 268, 14], [170, 240, 14], [256, 256, 14], [318, 196, 14], [132, 150, 14], [226, 162, 14]] },
      { nom: "Le tronc qui roule", par: 3, d: [306, 430], t: [56, 104], murs: [[12, 340, 218, 286], [348, 212, 142, 158]], ronde: [[230, 232, 15, 74, 20, 4, 0]] },
      { nom: "Le toboggan", par: 2, d: [186, 432], t: [66, 420], murs: [[126, 150, 126, 470], [246, 150, 246, 470]], flux: [[130, 190, 112, 150, 0, -150], [16, 190, 106, 110, 0, 150]] },
      { nom: "Le gué", par: 2, d: [180, 432], t: [180, 106], bacs: [[128, 256, 15], [180, 256, 15], [232, 256, 15]], tapis: [[24, 200, 60, 54], [276, 200, 60, 54]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "LE COURANT", "COLLANT": "VASE", "TAPIS COLLANT": "VASE" }, tapis: "#7FA79A", trous: [
      { nom: "Les courants contraires", par: 2, d: [180, 432], t: [180, 102], flux: [[12, 296, 336, 70, 210, 0], [12, 168, 336, 70, -210, 0]] },
      { nom: "Les coquillages jumeaux", par: 2, d: [276, 430], t: [66, 104], murs: [[12, 262, 348, 262]], portails: [[90, 316, 270, 206]], flacons: [[180, 344, 14], [160, 150, 13]] },
      { nom: "Les méduses", par: 2, d: [58, 432], t: [302, 102], ronde: [[96, 256, 15, 0, 72, 4, 0], [180, 256, 15, 0, 72, 4, 2.1], [264, 256, 15, 0, 72, 4, 4.2]] },
      { nom: "La grotte", par: 3, d: [180, 440], t: [294, 318], murs: [[150, 196, 150, 360], [210, 196, 210, 360], [12, 360, 150, 360], [210, 360, 348, 360]], flacons: [[180, 108, 15]] },
      { nom: "Le tourbillon", par: 2, d: [180, 436], t: [180, 96], bacs: [[180, 256, 15]], puits: [[180, 256, 128, 240]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "LA RAFALE", "COLLANT": "SABLE", "TAPIS COLLANT": "SABLE" }, tapis: "#E2B56C", trous: [
      { nom: "Les dunes", par: 2, d: [60, 432], t: [300, 98], tapis: [[12, 330, 216, 36], [132, 238, 216, 36], [12, 148, 216, 36]] },
      { nom: "La rafale", par: 2, d: [302, 430], t: [302, 102], souffle: [[12, 150, 336, 220, -270, 0, 4.4]], flacons: [[302, 262, 14]] },
      { nom: "Le serpent", par: 5, d: [54, 96], t: [306, 96], murs: [[96, 50, 96, 372], [180, 148, 180, 470], [264, 50, 264, 372]] },
      { nom: "L'oasis", par: 2, d: [180, 432], t: [180, 196], murs: [[112, 306, 248, 306]], bacs: [[132, 196, 13], [228, 196, 13], [144, 130, 13], [216, 130, 13]] },
      { nom: "La caravane", par: 2, d: [60, 432], t: [300, 98], ronde: [[180, 336, 14, 118, 0, 4.6, 0], [180, 256, 14, 118, 0, 4, 2], [180, 176, 14, 118, 0, 3.5, 4]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "TURBO", "COLLANT": "GRAVIER", "TAPIS COLLANT": "GRAVIER" }, tapis: "#9A93B8", trous: [
      { nom: "Le boulevard", par: 2, d: [180, 432], t: [180, 100], glisse: [[156, 342, 204, 342, 124, 0, 3.6, 0], [156, 262, 204, 262, 124, 0, 3.1, 2.1], [156, 182, 204, 182, 124, 0, 2.7, 4.2]] },
      { nom: "La rampe de lancement", par: 3, d: [62, 432], t: [300, 102], murs: [[122, 470, 122, 210]], flux: [[24, 270, 78, 60, 0, -760]], tapis: [[136, 58, 100, 96]], bacs: [[180, 246, 15], [240, 246, 15], [300, 246, 15]] },
      { nom: "Les feux tricolores", par: 4, d: [300, 430], t: [290, 102], murs: [[12, 312, 138, 312], [222, 312, 348, 312], [12, 192, 86, 192], [170, 192, 348, 192]], portes: [[138, 312, 222, 312, 5, 0, 0.52], [86, 192, 170, 192, 5, 2.4, 0.52]] },
      { nom: "Le périphérique", par: 3, d: [54, 436], t: [306, 430], blocs: [[106, 176, 148, 150]], murs: [[180, 334, 180, 470]], flux: [[20, 206, 76, 80, 0, -420], [264, 206, 76, 80, 0, 260]] },
      { nom: "Le parking à étages", par: 3, d: [300, 432], t: [58, 98], murs: [[12, 326, 348, 326], [12, 192, 348, 192]], portails: [[62, 376, 300, 276], [62, 242, 300, 142]], bacs: [[180, 258, 14], [180, 122, 13]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "LA PENTE", "COLLANT": "CENDRE", "TAPIS COLLANT": "CENDRE", DASRI: "LAVE" }, tapis: "#8B7A78", trous: [
      { nom: "Le bord du cratère", par: 2, d: [180, 436], t: [180, 98], bacs: [[180, 256, 20], [138, 236, 14], [222, 236, 14], [148, 290, 14], [212, 290, 14]], puits: [[180, 256, 164, 170]] },
      { nom: "Les coulées", par: 4, d: [180, 432], t: [304, 98], bacs: [[34, 330, 14], [78, 330, 14], [122, 330, 14], [230, 330, 14], [274, 330, 14], [318, 330, 14], [34, 204, 14], [142, 204, 14], [186, 204, 14], [230, 204, 14], [274, 204, 14], [318, 204, 14]] },
      { nom: "Le double tourniquet", par: 2, d: [180, 432], t: [180, 98], tours: [[112, 262, 58, 1.7, 0], [248, 262, 58, -1.7, 0]], tapis: [[132, 140, 96, 40]] },
      { nom: "La cheminée", par: 3, d: [304, 432], t: [62, 316], murs: [[260, 130, 260, 366], [12, 366, 260, 366]], flux: [[266, 180, 80, 130, 0, 230]], ronde: [[150, 230, 14, 0, 80, 3.2, 0]] },
      { nom: "L'éruption", par: 2, d: [180, 436], t: [180, 98], puits: [[180, 262, 136, -360]], bacs: [[44, 176, 14], [316, 176, 14]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "RAYON TRACTEUR", "COLLANT": "POUSSIÈRE", "TAPIS COLLANT": "POUSSIÈRE", DASRI: "TROU NOIR" }, tapis: "#8E93C9", lisse: 0.62, trous: [
      { nom: "La mise en orbite", par: 2, d: [58, 432], t: [302, 100], flacons: [[180, 262, 24]], puits: [[180, 262, 140, 280]] },
      { nom: "Le trou de ver", par: 2, d: [60, 430], t: [292, 98], murs: [[12, 262, 348, 262]], portails: [[300, 330, 62, 176]], ronde: [[190, 350, 15, 0, 66, 3, 0]], flacons: [[180, 130, 14]] },
      { nom: "La ceinture d'astéroïdes", par: 2, d: [180, 436], t: [180, 96], ronde: [[180, 350, 12, 130, 0, 4, 0], [180, 304, 14, -120, 0, 3.4, 1], [180, 256, 12, 130, 0, 3, 2.4], [180, 208, 14, -120, 0, 3.6, 3.6], [180, 162, 12, 130, 0, 2.7, 5]] },
      { nom: "Les deux lunes", par: 3, d: [58, 432], t: [302, 430], murs: [[180, 306, 180, 470]], flacons: [[96, 226, 17], [264, 226, 17]], puits: [[96, 226, 92, 260], [264, 226, 92, 260]], bacs: [[180, 262, 14]] },
      { nom: "L'écluse", par: 4, d: [60, 432], t: [60, 98], murs: [[12, 336, 248, 336], [100, 212, 348, 212]], portes: [[248, 336, 348, 336, 4.4, 0, 0.48], [12, 212, 100, 212, 4.4, 2.2, 0.48]], puits: [[180, 274, 84, 200]], bacs: [[180, 274, 13]] },
    ] },
    { mots: { "FLUX LAMINAIRE": "TURBO", "COLLANT": "NEIGE", "TAPIS COLLANT": "NEIGE" }, tapis: "#F4EFFA", trous: [
      { nom: "Le carrousel", par: 2, d: [180, 436], t: [180, 96], barre: [180, 262, 84, 1.7], murs: [[12, 262, 62, 262], [298, 262, 348, 262]] },
      { nom: "La cheminée du père Noël", par: 5, d: [56, 432], t: [300, 420], murs: [[104, 470, 104, 150], [156, 50, 156, 360], [208, 470, 208, 150]], portes: [[104, 150, 156, 150, 4, 0, 0.5]], glace: [[158, 60, 188, 140]] },
      { nom: "Le bouquet final", par: 3, d: [58, 436], t: [302, 96], tours: [[96, 316, 50, 1.9, 0], [222, 330, 50, -2.1, 1], [140, 190, 50, -2.1, 2], [268, 204, 50, 1.9, 0.5]] },
      { nom: "Les paquets piégés", par: 3, d: [180, 436], t: [58, 96], murs: [[12, 316, 348, 316], [180, 50, 180, 316]], portails: [[56, 380, 304, 266], [304, 380, 60, 266]], bacs: [[262, 170, 15], [306, 206, 13], [96, 190, 14]], glisse: [[30, 142, 66, 142, 42, 0, 3, 0]] },
      { nom: "Les douze coups", par: 4, d: [56, 436], t: [180, 190], murs: [[250, 470, 250, 388], [12, 330, 186, 330], [110, 262, 110, 130], [250, 262, 250, 130], [110, 130, 250, 130]], portes: [[186, 330, 250, 330, 3.8, 0, 0.5]], ronde: [[180, 296, 12, 60, 0, 2.8, 0]], flux: [[268, 300, 74, 60, 0, -560]], bacs: [[50, 90, 14], [120, 372, 13]] },
    ] },
  ];
  // Les points d'un trou selon l'écart au par : trou en un, trois sous le par… Les mots, eux, sont ceux du jeu.
  const GAINS = { un: 400, e: [[-3, 380], [-2, 330], [-1, 260], [0, 190], [1, 130], [2, 85], [3, 55], [4, 35]], fond: 20 }, gains = par => Array.from({ length: 12 }, (_, i) => { const c = i + 1; if (c === 1) return GAINS.un; const g = GAINS.e.find(q => q[0] === c - par); return g ? g[1] : c - par < -3 ? 380 : GAINS.fond; });
  // Le coup de pouce : ce que le trou courant gagne ou perd de rayon, d'après les trous finis.
  // Retiré le 31 décembre (règle de la salle : rien ne s'adapte au joueur) : le rayon reste celui du niveau.
  const pouce = () => 0;
  const onde = (t, per, ph) => Math.sin(TAU * t / per + (ph || 0)), bouffee = (t, per) => 0.5 + 0.5 * borne(1.5 * onde(t, per), -1, 1);
  // Part rétractée d'une porte : 0 fermée, 1 ouverte ; elle coulisse en un quart de seconde environ.
  const ouverte = (q, t) => { const u = ((t + q[5]) / q[4]) % 1, o = q[6]; return u < o ? doux(Math.min(u, o - u) * q[4] / 0.35) : 0; };
  // Un trou prêt pour jeux.js : tout ce qui bouge est recalculé à chaque lecture, à l'instant de la partie suivie (E.s). fixe : ce que voit la carte des distances.
  function planDe(q, E) {
    const p = { nom: q.nom, par: q.par, d: q.d, t: q.t, q, blocs: q.blocs || [], tapis: q.tapis || [], bacs: q.bacs || [] }; if (q.barre) p.barre = q.barre; const T = () => (E.s ? E.s.t : 0);
    Object.defineProperties(p, {
      murs: { enumerable: true, get() { const L = (q.murs || []).slice(); if (E.fixe) return L; const t = T(); for (const g of q.glisse || []) { const k = onde(t, g[6], g[7]); L.push([g[0] + g[4] * k, g[1] + g[5] * k, g[2] + g[4] * k, g[3] + g[5] * k]); } for (const g of q.tours || []) { const a = g[3] * t + g[4], c = Math.cos(a) * g[2], s = Math.sin(a) * g[2]; L.push([g[0] - c, g[1] - s, g[0] + c, g[1] + s]); } for (const g of q.portes || []) { const k = 1 - ouverte(g, t); if (k > 0.04) L.push([g[0], g[1], g[0] + (g[2] - g[0]) * k, g[1] + (g[3] - g[1]) * k]); } return L; } },
      flacons: { enumerable: true, get() { const L = (q.flacons || []).slice(); if (E.fixe) return L; const t = T(); for (const g of q.ronde || []) { const k = onde(t, g[5], g[6]); L.push([g[0] + g[3] * k, g[1] + g[4] * k, g[2]]); } return L; } },
      flux: { enumerable: true, get() { const L = (q.flux || []).slice(); if (!q.souffle || E.fixe) return L; const t = T(); for (const g of q.souffle) { const k = bouffee(t, g[6]); L.push([g[0], g[1], g[2], g[3], g[4] * k, g[5] * k]); } return L; } },
    });
    return p;
  }
  const dedans = (b, z) => b.x >= z[0] && b.x <= z[0] + z[2] && b.y >= z[1] && b.y <= z[1] + z[3];
  // Pose un parcours dans le cœur du jeu. E.s est la partie suivie ; l'étalon y met tour à tour la partie et ses copies.
  function parcours(n, C, coeur) {
    const E = { s: null, fixe: true }, Q = PARCOURS[n - 1], plans = Q.trous.map(q => planDe(q, E)), avant = coeur.MG_PLANS.slice(), fa = C.fa, R0 = RT[n - 1]; coeur.MG_PLANS.splice(0, avant.length, ...plans); plans.forEach(p => coeur.distancesMinigolf(p)); E.fixe = false;
    // Lu une fois par pas tant que le comprimé roule : c'est là que jouent la glace, les puits et les portails.
    const frottement = () => {
      const s = E.s; if (!s) return fa; const b = s.b, q = s.plan.q; let f = fa * (Q.lisse || 1); if (!q) return f; for (const z of q.glace || []) if (dedans(b, z)) f = fa * 0.22;
      for (const [x, y, r, k] of q.puits || []) { const dx = x - b.x, dy = y - b.y, d = Math.sqrt(dx * dx + dy * dy); if (d < r && d > 1) { const a = k * Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * d / r)) / d / 120; b.vx += dx * a; b.vy += dy * a; } }
      if (q.portails) { let dans = -1; q.portails.forEach((o, i) => [0, 2].forEach(k => { if ((b.x - o[k]) ** 2 + (b.y - o[k + 1]) ** 2 < 196) dans = i * 4 + k; })); if (dans < 0) b.sas = 0; else if (!b.sas) { const o = q.portails[dans >> 2], k = 2 - dans % 4; b.x = o[k]; b.y = o[k + 1]; b.sas = 1; s.passe = s.t; } }
      return f;
    };
    const G2 = plans.map(p => gains(p.par)), oter = poser(C, { fa: frottement, rt: () => (E.s && E.s.carte ? Math.round((R0 + pouce({ carte: E.s.carte.slice(0, E.s.n), plans })) * 100) / 100 : R0), vcap: () => VCAP[n - 1], gains: () => G2[E.s ? E.s.n : 0] });
    return { E, plans, oter: () => { oter(); coeur.MG_PLANS.splice(0, coeur.MG_PLANS.length, ...avant); } };
  }
  function minigolf(n, C, coeur) {
    const P = parcours(n, C, coeur), Q = PARCOURS[n - 1], calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches;
    // Au sol, sous l'action : glace, champs d'attraction, rails de ce qui bouge, seuil jaune sous chaque porte, portails. Le reste est dessiné par le jeu.
    const sol = c => {
      const s = P.E.s; if (!s || !s.plan.q) return; const q = s.plan.q, t = calme ? 0 : s.t; c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = "round"; const F = (k, ...a) => CanvasRenderingContext2D.prototype[k].apply(c, a);
      for (const [x, y, l, h] of q.glace || []) { c.fillStyle = "rgba(196,236,255,.78)"; c.beginPath(); F("roundRect", x, y, l, h, 22); F("fill"); c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 3; F("stroke"); c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 5; i++) { const u = x + 24 + (i * 53) % (l - 60), v = y + 22 + (i * 37) % (h - 40); c.moveTo(u, v + 12); c.lineTo(u + 26, v - 4); } F("stroke"); mot(c, "GLACE", x + l / 2, y + h - 14); }
      for (const [x, y, r, k] of q.puits || []) { const g = CanvasRenderingContext2D.prototype.createRadialGradient.call(c, x, y, 4, x, y, r); const [a, b] = k > 0 ? ["rgba(60,30,140,.55)", "rgba(60,30,140,0)"] : ["rgba(255,120,40,.6)", "rgba(255,120,40,0)"]; g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); F("fill"); c.strokeStyle = "rgba(255,251,242,.6)"; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const u = ((i / 3 + t * 0.22 * (k > 0 ? -1 : 1)) % 1 + 1) % 1; c.globalAlpha = Math.sin(Math.PI * u); c.beginPath(); c.arc(x, y, Math.max(3, r * u), 0, TAU); F("stroke"); } c.globalAlpha = 1; }
      c.strokeStyle = "rgba(255,212,92,.62)"; c.lineWidth = 24; c.lineCap = "butt"; for (const g of q.portes || []) { c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(g[2], g[3]); F("stroke"); } c.lineCap = "round";
      c.strokeStyle = "rgba(20,50,40,.38)"; c.lineWidth = 5; c.setLineDash([1, 9]); const rail = (x, y, ax, ay) => { c.beginPath(); c.moveTo(x - ax, y - ay); c.lineTo(x + ax, y + ay); F("stroke"); };
      for (const g of q.glisse || []) { const l = Math.sqrt((g[2] - g[0]) ** 2 + (g[3] - g[1]) ** 2) / 2, k = 1 + l / Math.max(1, Math.abs(g[4]) + Math.abs(g[5])); rail((g[0] + g[2]) / 2, (g[1] + g[3]) / 2, g[4] * k, g[5] * k); } for (const g of q.ronde || []) rail(g[0], g[1], g[3], g[4]); for (const g of q.portes || []) rail((g[0] + g[2]) / 2, (g[1] + g[3]) / 2, (g[2] - g[0]) / 2, (g[3] - g[1]) / 2); for (const g of q.tours || []) { c.beginPath(); c.arc(g[0], g[1], g[2], 0, TAU); F("stroke"); } c.setLineDash([]);
      (q.portails || []).forEach((o, i) => { for (const k of [0, 2]) { const x = o[k], y = o[k + 1], T1 = ["#EC7739", "#7A63C9", "#3FA37A"][i % 3]; c.fillStyle = "#1B0B4A"; c.beginPath(); c.arc(x, y, 16, 0, TAU); F("fill"); c.strokeStyle = T1; c.lineWidth = 4; F("stroke"); c.strokeStyle = "rgba(255,251,242,.85)"; c.lineWidth = 2; for (let j = 0; j < 3; j++) { const a = t * 1.6 + j * TAU / 3; c.beginPath(); c.arc(x, y, 4 + j * 3.4, a, a + 2.2); F("stroke"); } mot(c, k ? "SORTIE" : "ENTRÉE", x, y + 26); } });
      c.restore();
    };
    const mot = (c, m, x, y) => { const f = CanvasRenderingContext2D.prototype; c.font = "800 9px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; const l = c.measureText(m).width + 12; c.fillStyle = "rgba(255,251,242,.86)"; c.beginPath(); f.roundRect.call(c, x - l / 2, y - 7, l, 14, 7); f.fill.call(c); c.fillStyle = "#26076D"; f.fillText.call(c, m, x, y + 0.5); };
    return { options: { espion: s => { P.E.s = s; } }, sol, mots: Q.mots, teintes: { "#8FB9E6": Q.tapis }, oter: P.oter };
  }
  /* ================= Ce que dit l'annonce, avant la partie ================= */
  // Demande du pharmacien, 31 décembre : dire ce qui change à chaque niveau. Les jeux à terrain, variante ou adversaire portent leurs phrases (dit) avec leurs
  // tables : souvenir-terrains.js, -variantes.js, -adversaires.js, -bowling.js. Ici, les quatre autres, du niveau 2 au niveau 10 : [ce qui change, le geste],
  // une ligne chacun sur un téléphone de 390 px. N'écrire que ce que le code fait. Un jeu dont le montage rend son propre dit l'emporte sur cette table.
  // Relecture et mesure des lignes : node outils/arcade/souvenir-annonces.js (écrit outils/arcade/ANNONCES.md).
  const ANNONCES = {
    // ADVERSAIRES : rebonds (part des rebonds devinés), reac, effet (côté libre), v0 (vitesse de la balle), faute.
    tennis: [
      ["Le régulier devine mal les rebonds", "Du bord de la spatule, passez par le mur"],
      ["L'amateur éclairé réagit plus tôt", "Croisez : il court encore après la balle"],
      ["L'intermédiaire lit mieux les murs", "Variez : un mur, puis tout droit"],
      ["Le confirmé cherche le côté libre", "Revenez au centre après chaque coup"],
      ["L'avancé devine la plupart des rebonds", "Envoyez-le d'un bord à l'autre"],
      ["L'expert réagit vite et se trompe peu", "Ne visez pas deux fois le même côté"],
      ["Le champion joue des balles plus vives", "Placez-vous tôt, puis jouez les angles"],
      ["Le professionnel lit tous les rebonds", "Le mur ne suffit plus : faites-le courir"],
      ["La légende réagit presque aussitôt", "Patience : sa faute est rare, guettez-la"],
    ],
    // PARCOURS : ce que les cinq trous ont de neuf. Le trou rétrécit aussi à chaque niveau (RT).
    minigolf: [
      ["Une patinoire : le comprimé y file loin", "Dosez plus court sur la glace"],
      ["Par moments, une vague vous repousse", "Attendez qu'elle faiblisse pour jouer"],
      ["Des pentes dévient, un tronc va et vient", "Sur la pente, visez du côté haut"],
      ["Des courants, et deux coquillages reliés", "On entre dans l'un, on ressort de l'autre"],
      ["Le sable freine, la rafale pousse de côté", "Jouez entre deux rafales"],
      ["Ça circule : murs mobiles et barrières", "Observez leur rythme avant de jouer"],
      ["De la lave, et un cratère qui attire", "Passez au large, sans traîner"],
      ["Les astres courbent la trajectoire", "Le comprimé roule loin : dosez court"],
      ["Carrousel, tourniquets et portes", "Attendez que le passage s'ouvre"],
    ],
    // Réglages du niveau (reglages, souvenir.js) : marge (force), large (zone d'élan), fen (verrouillage), houle1 (équilibre). Les quatre durcissent ensemble ;
    // chaque phrase en met un en avant.
    halterophilie: [
      ["Dans le froid, la barre pèse un peu plus", "Prenez votre élan : jauge dans le vert"],
      ["Comme la houle, la barre tangue", "Corrigez par petites touches"],
      ["Moins de temps pour bien relâcher", "Guettez le trait doré, puis relâchez"],
      ["Sous l'eau, la barre monte moins vite", "Tenez l'appui jusqu'au trait doré"],
      ["La bonne zone d'élan rétrécit encore", "Suivez un aller-retour avant d'appuyer"],
      ["Le relâcher se joue à presque rien", "Pas de hâte : le trait doré d'abord"],
      ["Sur le volcan, la barre tangue plus fort", "Ramenez la bulle au centre aussitôt"],
      ["Même en orbite, la barre pèse lourd", "Sans bon élan, elle peut caler"],
      ["Force, élan, équilibre : tout est serré", "Assurez chaque geste, l'un après l'autre"],
    ],
    // Réglages du niveau : fen (rythme des bras), o2Nage (souffle), zone (culbute), et la durée. Les quatre durcissent ensemble.
    natation: [
      ["Eau glacée : le souffle s'épuise plus vite", "Respirez tous les trois coups de bras"],
      ["Le rythme des bras devient plus strict", "Laissez finir la glisse entre deux bras"],
      ["La culbute se lance plus près du mur", "À un mètre du mur, elle est parfaite"],
      ["Au fond des mers, l'air file plus vite", "Gardez le doigt posé pour respirer"],
      ["Le temps limite se rapproche", "Soignez la coulée après chaque mur"],
      ["La cadence se resserre encore", "Gauche, droite, sans doubler un bras"],
      ["Eau brûlante, souffle court", "Respirez avant d'être à court d'air"],
      ["La zone de culbute devient étroite", "Trop tôt, ce n'est qu'un coup de bras"],
      ["Rythme, souffle, virage : tout est serré", "Gardez la cadence, respirez à temps"],
    ],
  };
  // Un seul montage à la fois : le précédent rend toujours ses tables avant que le suivant pose les siennes.
  let oterDernier = null;
  function monter(jeu, n, coeur) {
    if (oterDernier) oterDernier(); const x = n < 1 || n > 9 ? null : jeu === "tennis" ? tennis(n, coeur.REGL_TENNIS) : jeu === "minigolf" ? minigolf(n, coeur.REGL_MINIGOLF, coeur) : jeu === "bowling" && window.PharmacoSouvenirBowling ? { jeu: PharmacoSouvenirBowling.jouer(n, coeur), dit: (P => ["Piste de " + P.long + " mètres"].concat(P.dit))(PharmacoSouvenirBowling.PISTES[n - 1]), oter() {} } : window.PharmacoSouvenirTerrains ? PharmacoSouvenirTerrains.monter(jeu, n, coeur) : null, D = (ANNONCES[jeu] || [])[n - 1];
    if (!x) return D ? { dit: D, oter() {} } : null; if (!x.dit && D) x.dit = D;
    const o = x.oter, une = () => { if (oterDernier !== une) return; oterDernier = null; o(); }; x.oter = oterDernier = une; return x;
  }
  // Ce que le rideau et le bilan disent du niveau en plus du décor (l'adversaire du tennis), et ce qui change d'un niveau à l'autre.
  const sous = (jeu, n) => { const q = n && window.PharmacoSouvenirTerrains && PharmacoSouvenirTerrains.SOUS[jeu]; return jeu === "tennis" && n ? "contre " + ADVERSAIRES.nom[n - 1] : q ? q(n) : ""; }, DUR = { tennis: "L'automate lit plus tôt, anticipe mieux, se trompe moins", minigolf: "Cinq trous neufs à chaque niveau, des obstacles de plus en plus vifs, un trou plus étroit", bowling: "Une piste plus longue à chaque niveau, de nouveaux obstacles, des flacons disposés autrement" };
  if (window.PharmacoSouvenirTerrains) Object.assign(DUR, PharmacoSouvenirTerrains.DUR);
  // Avant la partie, chrono pas encore lancé : ce que ce niveau a de nouveau (x.dit). Rend une fonction qui retire la fiche.
  function annoncer(zone, titre, dit, lancer) {
    const d = document.createElement("div"), b = document.createElement("button"), h = document.createElement("b"); let fait = false; d.className = "pj-fiche"; d.style.cssText = "position:fixed;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:calc(100vw - 28px);max-width:420px;margin:0;padding:22px 18px 20px;box-shadow:0 0 0 100vmax rgba(18,3,58,.55);border:3px solid #ECD567;border-radius:20px;background:#26076D;color:#FFFBF2;text-align:center;font-weight:700;font-size:1.02rem;line-height:1.35;font-family:inherit";
    h.textContent = titre; h.style.cssText = "display:block;margin-bottom:12px;color:#ECD567;font-size:1.4rem;line-height:1.15"; d.append(h); for (const m of dit) { const p = document.createElement("p"); p.textContent = m.replace(/ ([:;!?])/g, "\u00a0$1"); p.style.cssText = "margin:0 0 8px;text-wrap:balance"; d.append(p); }
    b.type = "button"; b.textContent = "Touchez pour jouer"; b.style.cssText = "margin-top:10px;padding:10px 22px;border:0;border-radius:999px;background:#ECD567;color:#26076D;font:inherit;font-weight:800;cursor:pointer"; d.append(b); zone.innerHTML = ""; zone.append(d);
    const oter = () => { fait = true; document.removeEventListener("keydown", touche, true); d.remove(); }, aller = () => { if (!fait && performance.now() - t0 > 350) { oter(); lancer(); } }, t0 = performance.now(), touche = e => { if (e.key !== " " && e.key !== "Enter" || e.target !== b && e.target.closest && e.target.closest("button,a")) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; aller(); if (fait) { document.addEventListener("keydown", tenue, true); document.addEventListener("keyup", lache, true); } },
      // La touche qui passe l'annonce, si elle reste enfoncée, ne joue pas dans la partie.
      tenue = e => { if (e.repeat) { e.preventDefault(); e.stopPropagation(); } else lache(); }, lache = () => { document.removeEventListener("keydown", tenue, true); document.removeEventListener("keyup", lache, true); };
    d.addEventListener("click", aller); document.addEventListener("keydown", touche, true); b.focus({ preventScroll: true }); return () => { if (!fait) oter(); };
  }
  window.PharmacoSouvenirJeux = { annoncer, ANNONCES, monter, sous, DUR, ADVERSAIRES, PARCOURS, RT, automate, parcours, gains, YJ };
})();
