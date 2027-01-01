/* Pharmacogames de Noël 2026 : la borne souvenir de la salle d'arcade (demandes du pharmacien, 29 décembre). Les vingt et un jeux d'adresse du concours,
   dix niveaux chacun. Niveau 1 : le jeu du concours, tel quel (jeux.js, réglages, durée et décor intacts, note sur 10 comprise). Niveaux 2 à 10 : un décor
   par niveau (souvenir-mondes.js) et une difficulté qui monte pas à pas depuis les réglages du concours (reglages, ci-dessous), posés le temps d'un niveau
   puis rendus. Hors classement : ni palmarès, ni brevet, ni grand chelem, ni coupe, ni statistique, aucun appel serveur ; seules les meilleures notes et
   marques sont gardées sur l'appareil (clés pm-arcade-noel et pm-arcade-noel-niveaux).
   La borne n'est pas dans PharmacoArcadeJeux, que le serveur lit et que les comptes de la salle parcourent : salle.js l'ajoute à l'anneau.
   PharmacoSouvenir.ouvrir({ z, jeux, h, prudent, clavier, fermer, viser, lancer, libre }) : z, l'écran de la salle ; jeux, PharmacoArcadeJeux, pour les
   pictogrammes ; lancer(nom, titre, fin, niveau), fin(note, bilan, brut) à la fin de la partie, fin() si elle est quittée ; niveau : { n, lieu, objectif,
   fiche, cle, regles, duree, partir(zone, jouer) }, jouer(options) démarrant le jeu (options à joindre à celles du jeu ; options.jeu, s'il existe, remplace celui de jeux.js) et rendant sa fonction d'arrêt ; libre, tous les niveaux ouverts (page d'essai). */
(() => {
  // Titres du concours ; l'ordre est celui de jeux.js.
  const J = { bowling: "Le bowling des flacons", tir: "La hotte en folie", flipper: "Le flipper du préparatoire", tennis: "Le tennis de paillasse", labyrinthe: "Le labyrinthe de la ZAC", basket: "Le basket du pilulier", penalty: "Penalty au préparatoire", volley: "Le volley des poches", haies: "Le sprint du couloir", etageres: "Les étagères de la réserve", pastilles: "Les pastilles effervescentes", twirling: "La parade des seringues", tour: "La tour de garde", seringue: "Droit au septum", minigolf: "Le minigolf de la paillasse", badminton: "Le badminton des bouchons", halterophilie: "Le total du préparatoire", handball: "Le tir en suspension", velo: "L'échappée du préparatoire", biathlon: "Le biathlon du préparatoire", natation: "Le 100 mètres bain-marie" };
  // « Droit au septum » a changé de jeu dans la salle : son signe d'origine revient ici.
  const SIGNES = { seringue: '<g transform="rotate(45 12 12)"><path d="M12 .5v4M9.3 .5h5.400M12 18.500v5"/><rect x="8.700" y="5.500" width="6.600" height="13" rx="1.200" fill="#FFFBF2"/><rect x="8.700" y="11.500" width="6.600" height="7" rx="1.200" fill="#EC7739"/><path d="M7 5.500h10"/></g>' };
  // Sans stockage (navigation privée), notes et niveaux tiennent le temps de la visite.
  const CLE = "pm-arcade-noel", SECOURS = {}, prendre = k => { if (SECOURS[k]) return SECOURS[k]; try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, poser = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { SECOURS[k] = v; } }, lire = () => prendre(CLE);
  const garder = (n, note) => { const M = lire(), avant = M[n]; if (avant === undefined || note > avant) { M[n] = note; poser(CLE, M); } return avant; };
  const dire = v => String(v).replace(".", ",") + " sur 10";
  // Score brut à atteindre, niveau par niveau (première étoile), et celui de la quatrième, calculés par outils/arcade/souvenir-difficulte.js d'après quatre joueurs
  // simulés (31 décembre, demande du pharmacien : « 38 points pour le premier niveau c'est trop faible » ; bowling à 80 choisi par lui). Niveau 1 : le joueur moyen
  // passe presque toujours, le débutant une fois sur cinq ; ensuite le même supplément d'adresse à chaque niveau ; au dixième, un bon joueur passe une fois sur
  // trois, un très bon deux fois sur trois. Joueurs inventés, pas de vrais joueurs. Un terrain changé : mesurer puis appliquer ce jeu.
  const CIBLES = { bowling: [80, 100, 100, 100, 100, 100, 120, 120, 120, 130], tir: [510, 560, 560, 670, 670, 490, 650, 500, 480, 600], flipper: [320, 480, 520, 420, 650, 780, 540, 760, 680, 950], tennis: [3, 3, 4, 4, 4, 4, 4, 4, 4, 4], labyrinthe: [66, 46, 52, 50, 80, 55, 58, 74, 50, 61], basket: [23, 27, 48, 33, 44, 57, 73, 92, 62, 96], penalty: [570, 820, 540, 910, 610, 1020, 710, 1270, 710, 1050], volley: [3, 4, 3, 4, 7, 9, 5, 9, 7, 10], haies: [950, 1000, 1250, 1550, 1950, 2050, 1850, 2800, 2300, 2650], etageres: [195, 220, 290, 260, 235, 205, 240, 275, 235, 330], pastilles: [350, 560, 540, 530, 570, 560, 430, 560, 500, 500], twirling: [80, 121, 158, 203, 241, 299, 435, 548, 488, 627], tour: [640, 640, 750, 860, 1340, 1060, 770, 1140, 850, 2330], seringue: [960, 1030, 1090, 1030, 1110, 1360, 1280, 1210, 1320, 1190], minigolf: [530, 880, 900, 910, 960, 960, 1080, 1130, 1190, 1190], badminton: [460, 870, 1330, 950, 1000, 1110, 800, 1060, 1020, 1650], halterophilie: [1350, 1550, 1400, 1750, 1100, 1350, 1200, 1700, 3000, 1800], handball: [2050, 2400, 2700, 2300, 3000, 3300, 3650, 3150, 3600, 3950], velo: [1550, 1700, 1550, 2500, 2700, 1650, 2400, 1500, 2150, 2100], biathlon: [1100, 1150, 1200, 1000, 1000, 950, 1200, 750, 950, 750], natation: [1250, 1350, 1350, 1340, 1630, 1650, 1460, 1600, 1690, 1720] };
  const HAUTS = { bowling: [210, 210, 225, 185, 150, 150, 160, 160, 150, 155], tir: [940, 830, 800, 1020, 970, 660, 780, 630, 630, 740], flipper: [900, 1080, 1040, 830, 1150, 1250, 890, 1200, 1060, 1320], tennis: [8, 9, 9, 8, 8, 8, 8, 7, 6, 5], labyrinthe: [142, 145, 145, 128, 125, 99, 100, 97, 70, 85], basket: [195, 179, 208, 150, 147, 152, 155, 162, 103, 147], penalty: [1440, 1400, 1010, 1410, 980, 1420, 1160, 1410, 860, 1270], volley: [12, 13, 7, 7, 14, 15, 8, 13, 10, 13], haies: [3300, 3550, 3400, 2900, 3850, 3000, 2500, 3750, 2650, 3000], etageres: [550, 435, 560, 480, 390, 310, 340, 345, 305, 410], pastilles: [760, 1050, 940, 810, 910, 810, 580, 710, 620, 640], twirling: [425, 381, 363, 434, 457, 555, 636, 651, 576, 731], tour: [3270, 3030, 3000, 3350, 3120, 2850, 2050, 2550, 1890, 3570], seringue: [1770, 1740, 1730, 1410, 1620, 1720, 1670, 1360, 1580, 1420], minigolf: [950, 1280, 1270, 1290, 1280, 1260, 1330, 1410, 1330, 1330], badminton: [1600, 1410, 1790, 1400, 1470, 1590, 1190, 1300, 1210, 2110], halterophilie: [2600, 3000, 2700, 3400, 2200, 2700, 2050, 2600, 4800, 2900], handball: [5450, 5550, 5550, 4900, 5350, 5250, 5300, 4900, 5100, 5150], velo: [3700, 3150, 3200, 3100, 2900, 2350, 2600, 2100, 2250, 2250], biathlon: [2150, 2200, 2600, 1750, 1750, 1450, 1700, 1100, 1400, 1050], natation: [2100, 2150, 2050, 1850, 2300, 2250, 2050, 2100, 2100, 2150] };
  // Réglages d'un niveau (n de 0 à 9) : au niveau 1, ceux du concours, à l'identique (rien n'est posé) ; ensuite, un neuvième du chemin de plus à chaque
  // niveau vers les réglages les plus durs de niveaux.js (rang 9, ou celui de DUR). Les nombres de tirs, de barres et de séries restent ceux du concours.
  const NIV = 10, CLEN = "pm-arcade-noel-niveaux", DUR = { volley: 8 }, FIXES = ["tirs", "barres", "series"],
    // Tennis, minigolf, bowling : leurs niveaux 2 à 10 sont faits par souvenir-jeux.js et souvenir-bowling.js (neuf adversaires, parcours, pistes), pas par ces réglages.
    PROPRES = ["tennis", "minigolf", "bowling"];
  // Durées du concours, en secondes ; la piste du bowling s'allonge, sa durée aussi ; deux jeux perdent du temps, un peu à chaque niveau (durée au dixième).
  const DUREES = { bowling: 150, tir: 60, flipper: 60, tennis: 60, labyrinthe: 60, basket: 60, penalty: 50, volley: 60, haies: 50, etageres: 60, pastilles: 60, twirling: 50, tour: 50, seringue: 70, minigolf: 150, badminton: 60, halterophilie: 120, handball: 90, velo: 90, biathlon: 150, natation: 90 }, COURTES = { bowling: 180, biathlon: 120, natation: 74 };
  const entre = (a, b, t) => typeof a === "number" && typeof b === "number" ? Math.round((a + (b - a) * t) * 1000) / 1000 : Array.isArray(a) && Array.isArray(b) && a.length === b.length ? a.map((x, i) => entre(x, b[i], t)) : a && b && typeof a === "object" && !Array.isArray(a) ? Object.fromEntries(Object.keys(a).map(k => [k, k in b ? entre(a[k], b[k], t) : a[k]])) : a;
  // N : fiche du jeu dans niveaux.js ; C : ses réglages du concours, tels quels dans jeux.js.
  const reglages = (j, n, N, C) => {
    if (!n || PROPRES.includes(j)) return {}; const t = n / (NIV - 1), dur = N.r(DUR[j] || 9), R = {}; for (const k in dur) if (!FIXES.includes(k) && k !== "niv") R[k] = entre(C[k], dur[k], t);
    // Le septum garde ses six flacons : chacun rétrécit, bouge plus vite et prend plus de vent ; dès le niveau 7, des rafales.
    if (j === "seringue") R.niv = C.niv.map(q => Object.assign({}, q, { r: Math.round(q.r * (1 - 0.3 * t) * 10) / 10, wx: q.wx * (1 + 0.5 * t), wy: q.wy * (1 + 0.5 * t), vent: q.vent * (1 + 0.6 * t) }, n > 5 ? { raf: 1, wraf: 1.6 } : {}));
    if (j === "flipper") R.perte = Math.round(R.perte); // des points, donc un nombre entier
    return R;
  };
  // Haies : le jeu garde en mémoire son coureur témoin d'après la durée ; un centième de seconde par niveau l'oblige à le refaire.
  const duree = (j, n) => Math.round(DUREES[j] + ((COURTES[j] || DUREES[j]) - DUREES[j]) * n / (NIV - 1)) + (j === "haies" ? n / 100 : 0);
  const marques = () => prendre(CLEN), marquer = (j, n, pts) => { const M = marques(), T = M[j] || (M[j] = []), avant = T[n] || 0; if (pts > avant) { T[n] = pts; poser(CLEN, M); } return avant; };
  // Mêmes seuils que la salle : 1 000 points à l'objectif, 2 450 à la quatrième étoile, 3 000 au plus, multipliés par le niveau.
  const points = (j, n, b) => { const c = CIBLES[j][n], q = HAUTS[j][n], v = b < c ? 1000 * b / c : 1000 + 1450 * (b - c) / (q - c); return Math.floor(Math.max(0, Math.min(3000, v)) / 10) * 10 * (1 + n / 2); };
  const faits = j => { const T = marques()[j] || []; let n = 0; while (n < NIV && T[n] >= 1000 * (1 + n / 2)) n++; return n; };
  function ouvrir(o) {
    const { z, h } = o, A = window.PharmacoArcade, noms = Object.keys(J), signe = n => '<svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + (SIGNES[n] || (o.jeux.find(g => g.n === n) || {}).d || "") + "</svg>", fr = v => Number(v).toLocaleString("fr-FR");
    const montrer = (html, y) => { z.innerHTML = '<div class="large sv">' + html + "</div>"; z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.scrollTop = y || 0; }, touche = f => o.clavier(e => { if (e.key === "Escape") f(); }), aller = s => { const e = z.querySelector(s); if (e) e.focus({ preventScroll: true }); };
    const fermer = () => { o.clavier(null); o.fermer(); };
    // Tous les jeux
    function menu(y, dernier) {
      montrer('<h2>Pharmacogames de Noël 2026</h2><p class="suite">Niveau 1 : le jeu du concours, tel quel. Ensuite, un décor par niveau, de plus en plus dur. Hors classement, juste pour le plaisir.</p><div class="sv-g">' + noms.map(n => { const f = faits(n); return '<button type="button" data-sv="' + n + '">' + signe(n) + "<span>" + h(J[n]) + "</span><small>" + (f ? "Niveau " + f + " réussi" : "10 niveaux") + "</small></button>"; }).join("") + '</div><div class="jgo"><button type="button" class="ha" id="ja-svf">Retour à la salle</button></div>', y);
      z.querySelectorAll("[data-sv]").forEach(b => o.prudent(b, () => jeu(b.dataset.sv, z.scrollTop))); z.querySelector("#ja-svf").onclick = fermer; touche(fermer); aller('[data-sv="' + (dernier || noms[0]) + '"]');
    }
    // Un jeu : ses dix niveaux, chacun avec l'image de son décor. Un niveau s'ouvre quand le précédent est réussi.
    const M = window.PharmacoMondes, calme = matchMedia("(prefers-reduced-motion:reduce)").matches, X = window.PharmacoSouvenirJeux, lieu = n => (n && M ? M.MONDES[n - 1].nom : "Le jeu du concours"), titre = (j, n) => { const q = X && X.sous(j, n); return lieu(n) + (q ? ", " + q : ""); }, dur = j => (X && X.DUR[j]) || A.N[j].dur;
    function jeu(j, y) {
      const note = lire()[j], f = faits(j), T = marques()[j] || [], retour = () => menu(y, j), et = n => (T[n] ? PharmacoBilan.rang(T[n], 1 + n / 2) : 0), ferme = n => n > f && !o.libre;
      const carte = (c, n) => { const e = et(n), v = n && M ? M.vignette(n - 1) : ""; return '<button type="button" data-niv="' + n + '"' + (ferme(n) ? " disabled" : "") + (n === f ? ' class="ici"' : "") + ' aria-label="Niveau ' + (n + 1) + ", " + h(lieu(n)) + (ferme(n) ? ", réussissez d'abord le précédent" : (e ? ", " + e + (e > 1 ? " étoiles" : " étoile") : "") + ", objectif : " + h(o.viser(j, c))) + '"><i' + (v ? ' style="background-image:url(' + v + ')"' : "") + ">" + (n ? "" : signe(j)) + "</i><b>" + (n + 1) + "</b><span>" + h(lieu(n)) + "</span><small>" + (ferme(n) ? "Sous scellé" : e ? "★".repeat(e) : "À jouer") + "</small></button>"; };
      montrer('<div class="sv-t">' + signe(j) + "<h2>" + h(J[j]) + '</h2></div><p class="suite">' + (f < NIV ? "Niveau " + (f + 1) + " : " + h(o.viser(j, CIBLES[j][f])) + " à atteindre." : "Les dix niveaux sont réussis : visez les quatre étoiles.") + (note === undefined ? "" : "<br>Votre meilleure note au jeu du concours : " + dire(note) + ".") + '</p><div class="sv-n">' + CIBLES[j].map(carte).join("") + '</div><p class="suite">' + h(dur(j)) + (X && X.DUR[j] ? '' : ', un peu plus à chaque niveau') + '.</p><div class="jgo"><button type="button" class="ha" id="ja-svm">Tous les jeux</button></div>');
      z.querySelectorAll("[data-niv]").forEach(b => o.prudent(b, () => niveau(j, +b.dataset.niv, true, y))); z.querySelector("#ja-svm").onclick = retour; touche(retour); aller(".ici,[data-niv]");
    }
    function niveau(j, n, fiche, y) {
      const N = A.N[j], c = CIBLES[j][n], but = o.viser(j, c); o.clavier(null);
      o.lancer(j, J[j], (note, bilan, brut) => { if (note === undefined) return jeu(j, y); const b = Math.max(0, A.brutDe(j, Math.round(brut) || 0)), ok = b >= c, pts = points(j, n, b), record = marquer(j, n, pts), s = n + 1 < NIV, v = Math.max(0, Math.min(10, Number(note) || 0)); if (!n) garder(j, v);
        z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; const fin = () => { PharmacoBilan.couper(); jeu(j, y); };
        PharmacoBilan.montrer(z, { n, coef: 1 + n / 2, ok, pts, record, detail: "Vous : " + h(o.viser(j, b)) + ". Objectif : " + h(but) + "." + (n ? "" : " Au concours : " + dire(v) + "."), objectif: h(but) + ". Vous : " + h(o.viser(j, b)) + ".", stats: [], lignes: [], suite: ok && s ? { titre: "Niveau " + (n + 2) + " : " + h(titre(j, n + 1)), texte: h(dur(j)) + ". Objectif : " + h(o.viser(j, CIBLES[j][n + 1])) } : null, bouton: ok ? (s ? "Niveau " + (n + 2) : "Voir mes niveaux") : "Rejouer", second: ok && !s ? "" : "Mes niveaux",
          onSuite: () => { PharmacoBilan.couper(); if (ok && !s) return jeu(j, y); niveau(j, ok ? n + 1 : n, false, y); }, onSecond: fin }); touche(fin);
      }, { n, lieu: titre(j, n), objectif: but, fiche, cle: N.cle, regles: reglages(j, n, N, PharmacoJeux._coeur[N.cle]), duree: duree(j, n), partir: (zone, jouer) => { if (!n || !M) return jouer(); const x = X ? X.monter(j, n, PharmacoJeux._coeur) : null; return M.jouer(j, n - 1, zone, calme, () => {
          const go = () => jouer(x ? Object.assign({ jeu: x.jeu }, x.options, x.dit ? { fiche: false } : {}) : undefined); if (!x || !x.dit) return go();
          let arret = null; const oter = X.annoncer(zone, "Niveau " + (n + 1) + " : " + lieu(n), x.dit, () => { arret = go(); }); return () => { oter(); if (arret) arret(); };
        }, x); } });
    }
    menu(0);
  }
  window.PharmacoSouvenir = { ouvrir, JEUX: J, CIBLES, HAUTS, points, reglages, duree, DUREES };
})();
