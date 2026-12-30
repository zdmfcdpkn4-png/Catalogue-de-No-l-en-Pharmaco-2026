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
  // Score brut à atteindre, niveau par niveau (première étoile), et celui de la quatrième, tirés de parties simulées avec les réglages ci-dessous (étalons du
  // dépôt, 29 décembre) : au niveau 1, neuf débutants simulés sur dix passent, puis un peu moins à chaque niveau ; au dixième, un joueur ordinaire sur dix en
  // moyenne, un joueur adroit deux fois sur trois ou mieux. Joueurs inventés, pas de vrais joueurs.
  const CIBLES = { bowling: [38, 56, 60, 64, 66, 68, 74, 74, 84, 92], tir: [380, 440, 460, 500, 510, 390, 570, 410, 380, 490], flipper: [110, 270, 310, 220, 420, 450, 390, 500, 510, 770], tennis: [1, 2, 2, 2, 3, 3, 3, 3, 3, 3], labyrinthe: [31, 23, 23, 14, 56, 28, 16, 27, 33, 50], basket: [11, 12, 26, 17, 18, 22, 21, 28, 15, 31], penalty: [130, 380, 270, 410, 410, 560, 390, 970, 410, 710], volley: [1, 2, 2, 2, 3, 5, 4, 6, 4, 7], haies: [500, 600, 800, 950, 1300, 1350, 1400, 1950, 2100, 2200], etageres: [85, 130, 130, 130, 110, 110, 150, 160, 120, 220], pastilles: [190, 400, 400, 380, 400, 420, 320, 440, 430, 410], twirling: [27, 39, 55, 62, 95, 122, 153, 142, 160, 205], tour: [150, 240, 370, 460, 720, 630, 450, 630, 520, 1190], seringue: [580, 610, 610, 630, 710, 1020, 820, 730, 1020, 940], minigolf: [350, 620, 640, 670, 700, 720, 810, 860, 880, 920], badminton: [200, 550, 860, 530, 650, 770, 430, 620, 810, 1380], halterophilie: [1050, 1050, 1100, 1100, 1150, 1150, 1200, 1300, 1300, 1350], handball: [1300, 1350, 1400, 1050, 1600, 2400, 2450, 2150, 2200, 3250], velo: [1100, 1150, 1150, 1450, 1650, 1450, 2250, 1250, 1900, 2150], biathlon: [630, 850, 1100, 750, 700, 650, 900, 600, 750, 750], natation: [1000, 1100, 1100, 1150, 1200, 1300, 1350, 1350, 1400, 1550] };
  const HAUTS = { bowling: [210, 190, 200, 175, 140, 130, 150, 140, 130, 145], tir: [890, 740, 750, 970, 870, 610, 720, 590, 530, 630], flipper: [790, 920, 880, 710, 1000, 1090, 770, 1070, 950, 1180], tennis: [8, 9, 9, 8, 8, 8, 7, 7, 6, 5], labyrinthe: [140, 138, 139, 125, 122, 87, 89, 91, 64, 79], basket: [120, 110, 128, 100, 97, 113, 117, 111, 66, 94], penalty: [1450, 1390, 1000, 1410, 870, 1420, 1040, 1410, 860, 1140], volley: [10, 13, 7, 7, 13, 13, 8, 12, 10, 12], haies: [2750, 2900, 2850, 2650, 3250, 2750, 2200, 3200, 2500, 2700], etageres: [490, 400, 520, 460, 360, 290, 300, 310, 290, 390], pastilles: [720, 1010, 890, 770, 850, 720, 540, 660, 600, 630], twirling: [400, 366, 349, 415, 437, 507, 577, 585, 521, 633], tour: [2400, 2230, 2310, 2190, 2530, 1860, 1280, 1690, 1180, 2500], seringue: [1700, 1550, 1610, 1270, 1410, 1600, 1490, 1300, 1360, 1290], minigolf: [890, 1210, 1210, 1240, 1280, 1200, 1270, 1270, 1270, 1190], badminton: [1350, 1320, 1700, 1310, 1330, 1440, 1090, 1200, 1180, 1750], halterophilie: [2500, 2550, 2650, 2350, 2350, 2450, 2250, 2350, 2300, 2000], handball: [5250, 5550, 5400, 4400, 5150, 5150, 5100, 4700, 4800, 4950], velo: [3700, 3200, 3200, 3100, 2900, 2350, 2550, 2150, 2200, 2300], biathlon: [2650, 2800, 3300, 2250, 2400, 2050, 2050, 1500, 1800, 1400], natation: [2250, 2250, 2050, 2000, 2000, 1900, 1850, 1750, 1650, 1700] };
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
