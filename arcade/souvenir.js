/* Pharmacogames de Noël 2026 : la borne souvenir de la salle d'arcade (demande du pharmacien, 29 décembre). Les vingt et un jeux d'adresse du
   concours, dans leur version d'origine (jeux.js, réglages intacts, tableau final d'origine), puis dix niveaux par jeu, de plus en plus durs (demande
   du pharmacien, 29 décembre) : réglages et durées de niveaux.js, posés le temps d'un niveau puis rendus ; objectifs et étoiles ci-dessous. Hors classement : ni palmarès, ni brevet, ni grand
   chelem, ni coupe, ni statistique, aucun appel serveur ; seules les meilleures notes et marques sont gardées sur l'appareil (clés pm-arcade-noel et
   pm-arcade-noel-niv).
   La borne n'est pas dans PharmacoArcadeJeux, que le serveur lit et que les comptes de la salle parcourent : salle.js l'ajoute à l'anneau.
   PharmacoSouvenir.ouvrir({ z, jeux, h, prudent, clavier, fermer, viser, lancer, libre }) : z, l'écran de la salle ; jeux, PharmacoArcadeJeux, pour les
   pictogrammes ; lancer(nom, titre, fin, niveau), fin(note, bilan, brut) à la fin de la partie, fin() si elle est quittée ; niveau, absent pour la version du
   concours : { n, objectif, fiche, cle, regles, duree } ; libre, tous les niveaux ouverts (page d'essai). */
(() => {
  // Titres du concours ; l'ordre est celui de jeux.js.
  const J = { bowling: "Le bowling des flacons", tir: "La hotte en folie", flipper: "Le flipper du préparatoire", tennis: "Le tennis de paillasse", labyrinthe: "Le labyrinthe de la ZAC", basket: "Le basket du pilulier", penalty: "Penalty au préparatoire", volley: "Le volley des poches", haies: "Le sprint du couloir", etageres: "Les étagères de la réserve", pastilles: "Les pastilles effervescentes", twirling: "La parade des seringues", tour: "La tour de garde", seringue: "Droit au septum", minigolf: "Le minigolf de la paillasse", badminton: "Le badminton des bouchons", halterophilie: "Le total du préparatoire", handball: "Le tir en suspension", velo: "L'échappée du préparatoire", biathlon: "Le biathlon du préparatoire", natation: "Le 100 mètres bain-marie" };
  // « Droit au septum » a changé de jeu dans la salle : son signe d'origine revient ici.
  const SIGNES = { seringue: '<g transform="rotate(45 12 12)"><path d="M12 .5v4M9.3 .5h5.400M12 18.500v5"/><rect x="8.700" y="5.500" width="6.600" height="13" rx="1.200" fill="#FFFBF2"/><rect x="8.700" y="11.500" width="6.600" height="7" rx="1.200" fill="#EC7739"/><path d="M7 5.500h10"/></g>' };
  // Sans stockage (navigation privée), notes et niveaux tiennent le temps de la visite.
  const CLE = "pm-arcade-noel", SECOURS = {}, prendre = k => { if (SECOURS[k]) return SECOURS[k]; try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, poser = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { SECOURS[k] = v; } }, lire = () => prendre(CLE);
  const garder = (n, note) => { const M = lire(), avant = M[n]; if (avant === undefined || note > avant) { M[n] = note; poser(CLE, M); } return avant; };
  const dire = v => String(v).replace(".", ",") + " sur 10";
  // Score brut à atteindre, niveau par niveau (première étoile), et celui de la quatrième, tirés des parties simulées des étalons du concours
  // (outils/propositions/jeux-carrousel/etalonnage) : au niveau 1, neuf débutants simulés sur dix passent ; au dixième, un joueur ordinaire sur
  // cinq au plus, un adroit une fois sur deux ou mieux. Joueurs inventés, pas de vrais joueurs.
  const CIBLES = {bowling:[24,29,38,40,40,48,48,48,48,50],flipper:[80,150,160,200,280,280,340,340,380,400],tennis:[2,2,3,3,3,3,3,3,3,3],labyrinthe:[41,51,54,57,58,62,62,62,62,62],basket:[3,5,8,11,14,15,18,19,20,30],penalty:[130,250,270,280,400,410,410,410,410,410],volley:[1,1,2,2,2,2,2,2,2,2],haies:[150,250,350,450,550,700,850,1050,1250,1450],etageres:[65,95,110,120,140,170,180,190,200,200],pastilles:[160,180,220,230,270,290,320,350,370,410],twirling:[12,17,29,32,46,62,73,93,95,120],tour:[170,220,360,410,480,500,510,590,610,660],seringue:[290,320,320,340,440,470,470,500,520,530],minigolf:[160,230,230,290,290,290,290,290,290,300],halterophilie:[460,490,500,510,530,540,540,560,560,600],handball:[710,760,790,890,1150,1200,1300,1600,1700,1850],velo:[500,510,520,540,590,670,680,690,690,690],biathlon:[740,750,830,830,830,830,830,830,830,830],tir:[380,390,410,420,450,450,450,450,450,450],badminton:[140,180,300,360,360,390,470,470,490,490],natation:[1000,1100,1100,1150,1300,1300,1350,1400,1450,1450]};
  const HAUTS = {bowling:[140,130,160,120,110,95,88,69,92,100],flipper:[500,530,560,590,700,770,710,730,750,790],tennis:[8,8,8,7,7,7,7,6,6,6],labyrinthe:[120,120,110,110,110,110,91,88,83,75],basket:[49,60,58,62,57,56,58,77,65,73],penalty:[720,720,720,720,720,720,720,720,710,580],volley:[9,9,8,8,8,7,6,5,5,6],haies:[1200,1350,1400,1500,1600,1750,1800,1950,2000,2150],etageres:[350,360,360,350,350,350,330,320,320,300],pastilles:[510,530,530,550,570,550,570,610,610,590],twirling:[190,210,230,240,250,250,260,270,290,290],tour:[1950,2000,1950,1800,1600,1400,1300,1350,1250,1300],seringue:[880,870,850,850,830,810,810,780,690,690],minigolf:[820,820,810,790,810,810,770,770,760,760],halterophilie:[1100,1100,1000,1050,1050,1050,1050,1050,980,970],handball:[2050,2050,2050,2050,2050,2050,2050,2050,2050,2050],velo:[1550,1500,1450,1450,1450,1400,1350,1300,1200,940],biathlon:[2800,2750,2650,2500,2400,2300,2050,1700,1650,1600],tir:[890,810,830,750,740,680,650,600,630,550],badminton:[1200,1100,1100,1050,1050,1050,1050,980,840,850],natation:[2250,2250,2250,2250,2100,1950,1850,1750,1750,1650]};
  // Au dixième niveau, ces deux jeux gardent les réglages du neuvième : plus durs, même un joueur adroit n'y arrivait plus.
  const PLAFOND = { bowling: 8, volley: 8 }, NIV = 10, CLEN = "pm-arcade-noel-niv";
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
      montrer('<h2>Pharmacogames de Noël 2026</h2><p class="suite">Les jeux du concours, version de décembre, puis dix niveaux de plus en plus durs. Hors classement, juste pour le plaisir.</p><div class="sv-g">' + noms.map(n => { const f = faits(n); return '<button type="button" data-sv="' + n + '">' + signe(n) + "<span>" + h(J[n]) + "</span><small>" + (f ? "Niveau " + f + " réussi" : "10 niveaux") + "</small></button>"; }).join("") + '</div><div class="jgo"><button type="button" class="ha" id="ja-svf">Retour à la salle</button></div>', y);
      z.querySelectorAll("[data-sv]").forEach(b => o.prudent(b, () => jeu(b.dataset.sv, "", z.scrollTop))); z.querySelector("#ja-svf").onclick = fermer; touche(fermer); aller('[data-sv="' + (dernier || noms[0]) + '"]');
    }
    // Un jeu : la version du concours et ses dix niveaux. Un niveau s'ouvre quand le précédent est réussi.
    function jeu(j, mot, y) {
      const note = lire()[j], f = faits(j), T = marques()[j] || [], retour = () => menu(y, j), et = n => (T[n] ? PharmacoBilan.rang(T[n], 1 + n / 2) : 0);
      montrer('<div class="sv-t">' + signe(j) + "<h2>" + h(J[j]) + "</h2></div>" + (mot ? '<p class="suite">' + mot + "</p>" : "") + '<div class="jgo"><button type="button" class="' + (mot ? "" : "ha") + '" id="ja-svc">' + (mot ? "Rejouer la version du concours" : "Version du concours") + '</button></div><p class="suite">' + (note === undefined ? "Pas encore rejouée." : "Votre meilleure note : " + dire(note) + ".") + '</p><h3>Dix niveaux</h3><div class="sv-n">' + CIBLES[j].map((c, n) => { const e = et(n); return '<button type="button" data-niv="' + n + '"' + (n > f && !o.libre ? " disabled" : "") + (n === f ? ' class="ici"' : "") + ' aria-label="Niveau ' + (n + 1) + (n > f && !o.libre ? ", réussissez d'abord le précédent" : e ? ", " + e + (e > 1 ? " étoiles" : " étoile") : ", objectif : " + h(o.viser(j, c))) + '"><b>' + (n + 1) + "</b><small>" + (n > f && !o.libre ? "···" : e ? "★".repeat(e) : "à jouer") + "</small></button>"; }).join("") + '</div><p class="suite">' + (f < NIV ? "Niveau " + (f + 1) + " : " + h(o.viser(j, CIBLES[j][f])) + " à atteindre." : "Les dix niveaux sont réussis : visez les quatre étoiles.") + '</p><div class="jgo"><button type="button" class="ha" id="ja-svm">Tous les jeux</button></div>');
      o.prudent(z.querySelector("#ja-svc"), () => concours(j, y)); z.querySelectorAll("[data-niv]").forEach(b => o.prudent(b, () => niveau(j, +b.dataset.niv, true, y))); z.querySelector("#ja-svm").onclick = retour; touche(retour); aller(mot ? "#ja-svc" : ".ici,[data-niv]");
    }
    function concours(j, y) {
      o.clavier(null); o.lancer(j, J[j], (note, bilan) => { if (note === undefined) return jeu(j, "", y); const v = Math.max(0, Math.min(10, Number(note) || 0)), avant = garder(j, v);
        jeu(j, "<b>" + dire(v) + "</b>" + (avant !== undefined && v > avant ? " Votre meilleure note sur cet appareil !" : "") + "<br>" + h(bilan || ""), y); });
    }
    function niveau(j, n, fiche, y) {
      const N = A.N[j], k = Math.min(n, PLAFOND[j] === undefined ? n : PLAFOND[j]), c = CIBLES[j][n], but = o.viser(j, c); o.clavier(null);
      o.lancer(j, J[j], (note, bilan, brut) => { if (note === undefined) return jeu(j, "", y); const b = Math.max(0, A.brutDe(j, Math.round(brut) || 0)), ok = b >= c, pts = points(j, n, b), record = marquer(j, n, pts), s = n + 1 < NIV;
        z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; const fin = () => { PharmacoBilan.couper(); jeu(j, "", y); };
        PharmacoBilan.montrer(z, { n, coef: 1 + n / 2, ok, pts, record, detail: "Vous : " + h(o.viser(j, b)) + ". Objectif : " + h(but) + ".", objectif: h(but) + ". Vous : " + h(o.viser(j, b)) + ".", stats: [], lignes: [], suite: ok && s ? { titre: "Niveau " + (n + 2), texte: h(N.dur) + ". Objectif : " + h(o.viser(j, CIBLES[j][n + 1])) } : null, bouton: ok ? (s ? "Niveau " + (n + 2) : "Voir mes niveaux") : "Rejouer", second: ok && !s ? "" : "Mes niveaux",
          onSuite: () => { PharmacoBilan.couper(); if (ok && !s) return jeu(j, "", y); niveau(j, ok ? n + 1 : n, false, y); }, onSecond: fin }); touche(fin);
      }, { n, objectif: but, fiche, cle: N.cle, regles: N.r(k), duree: N.d(k) });
    }
    menu(0);
  }
  window.PharmacoSouvenir = { ouvrir, JEUX: J, CIBLES, HAUTS, PLAFOND, points };
})();
