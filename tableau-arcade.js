/* Vue « Salle d'arcade » du tableau de bord (demande du pharmacien, 31 décembre ; proposition A d'une maquette : une vue à part, à côté
   du concours). Chargé par tableau.js une fois le code d'administration accepté ; lui prête ses outils (o) et ne fait aucun appel au
   serveur. Lit la réponse de POST /api/arcade { tableau: true } (relever, api/arcade.js) : chiffres d'équipe seulement.
   Vie privée, à ne pas relâcher : le détail d'une borne (parties, niveaux, durée, courbe) n'est montré qu'à partir de trois joueurs, et
   une journée où moins de trois joueurs sont venus n'est jamais comptée borne par borne : elle désignerait quelqu'un.
   Deux champs facultatifs, sans lesquels leur bloc ne paraît pas : coupes [[nom, joueurs]], joueurs à null quand ils sont un ou deux ;
   heures, vingt-quatre totaux de parties par heure de Paris, sans date. Troisième champ facultatif : competitions (défis et échelle, api/_defis.js),
   montré à partir de sa date ouvre ; un bilan à null réunit moins de trois joueurs et n'affiche aucun chiffre.
   PharmacoTableauArcade(o) -> { sections(A, P, i), clic(cible), brancher(racine) } ; styles préfixés .ta-. */
window.PharmacoTableauArcade = o => {
  "use strict";
  const { h, nb, pl, pc, dec, sec, tip, colonnes, repere, barresH, suite, court, date, simple, dans } = o;
  const MINI = 3, COUL = ["#7FC8E8", "#7FE3D8", "#EC7739", "#F2A7C3", "#ECD567", "#B9A6F0"]; // six disciplines, mêmes couleurs que arcade/classements.js
  const SEUIL_DUR = 0.5, SEUIL_FACILE = 0.5, SEUIL_REJOUE = 1.5; // réglages des signaux, à revoir sur des parties réelles
  const SIG = {
    nul: ["Jamais jouées", "Ouvertes depuis un jour au moins, aucune partie.", "Jamais jouée"],
    dure: ["Trop dures ?", "Moins d'un joueur sur deux atteint le niveau 3.", "Trop dure ?"],
    facile: ["Trop faciles ?", "Un joueur sur deux ou plus au niveau 10.", "Trop facile ?"],
    quittee: ["Essayées, peu rejouées", "Moins de 1,5 partie par joueur.", "Peu rejouée"],
  };
  const som = L => L.reduce((t, v) => t + v, 0), heures = s => (s < 3600 ? Math.round(s / 60) + " min" : nb(Math.round(s / 3600)) + " h"), parT = (a, b) => a.t.localeCompare(b.t, "fr");
  const TRIS = {
    p: ["parties jouées", (a, b) => b.p - a.p], m: ["les moins jouées", (a, b) => a.p - b.p], j: ["joueurs", (a, b) => (b.su ? b.x.j : 0) - (a.su ? a.x.j : 0)],
    d: ["les plus dures", (a, b) => (a.su ? a.r3 : 9) - (b.su ? b.r3 : 9)], t: ["nom", () => 0],
  };
  let A = null, P = null, L = [], tri = "p", dis = -1, sig = "", cherche = "", tout = false, voile = false, racine = null, jourJ = "";

  /* ---------- Relevé ---------- */
  // Bornes libérées par lots (table PharmacoArcadeLots, arcade/donnees.js) : date d'ouverture d'une borne, et si elle est encore fermée au jour du serveur.
  const ouvreLe = n => (window.PharmacoArcadeToutOuvert || !window.PharmacoArcadeDate ? "" : window.PharmacoArcadeDate(n)), clair = d => Number(d.slice(8)) + (Number(d.slice(8)) === 1 ? "er" : "") + " " + ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][d.slice(5, 7) - 1];
  const joursP = () => Object.keys(A.jours).filter(d => dans(d, P)).sort(), sur = d => A.jours[d].j >= MINI; // journée assez fréquentée pour être détaillée
  function relever() {
    voile = joursP().length > 0 && !joursP().some(sur); // aucune journée détaillable sur la période : parties par borne masquées, et non nulles
    const JEUX = window.PharmacoArcadeTous || window.PharmacoArcadeJeux || [], T = Object.fromEntries(JEUX.map(g => [g.n, g])), J = joursP().filter(sur), Q = A.q || [];
    const vues = Q.flatMap(([, B], i) => B.map(n => [n, i])), connues = new Set(vues.map(x => x[0]));
    JEUX.map(g => g.n).concat(Object.keys(A.jeux)).forEach(n => { if (!connues.has(n)) { connues.add(n); vues.push([n, -1]); } });
    return vues.map(([n, i]) => {
      const x = A.jeux[n] || { p: 0, j: 0 }, su = x.j >= MINI && Array.isArray(x.n), b = { n, i, x, su, d: i < 0 ? "" : Q[i][0], k: i < 0 ? "#C9BEDF" : COUL[i % 6], t: T[n] ? T[n].t : n, ph: T[n] ? T[n].p : "", o: ouvreLe(n) }; b.f = b.o > jourJ; // f : encore fermée
      b.p = su ? som(J.map(d => (A.jours[d].b || {})[n] || 0)) : 0; b.r3 = su ? x.n[2] / x.j : null; b.r10 = su ? x.n[9] / x.j : null; b.rj = su ? x.p / x.j : null;
      b.s = b.f || (!x.p && b.o === jourJ) ? "" : !x.p ? "nul" : !su ? "" : b.r3 < SEUIL_DUR ? "dure" : b.r10 >= SEUIL_FACILE ? "facile" : b.rj < SEUIL_REJOUE ? "quittee" : "";
      return b;
    });
  }
  const triees = () => { const q = simple(cherche).trim(); return L.filter(b => (dis < 0 || b.i === dis) && (!sig || b.s === sig) && (!q || simple(b.t).includes(q))).sort((a, b) => a.f - b.f || (a.f ? a.o.localeCompare(b.o) : 0) || TRIS[tri][1](a, b) || parT(a, b)); }; // les bornes fermées toujours en fin

  /* ---------- Morceaux ---------- */
  const img = b => '<img src="arcade/ecrans/' + b.n + '.webp" alt="" loading="lazy" decoding="async">';
  const combien = b => (b.f ? "Ouvre le " + clair(b.o) : b.su ? "<b>" + (voile ? "Parties masquées" : pl(b.p, "partie", "parties")) + "</b>, " + pl(b.x.j, "joueur", "joueurs") : b.x.p ? "Moins de trois joueurs" : "Aucun joueur");
  const carte = b => '<button type="button" class="ta-b' + (b.x.p ? "" : " nul") + '" data-borne="' + h(b.n) + '" style="--k:' + b.k + '">' + img(b) + "<span><strong>" + h(b.t) + '</strong><span class="c">' + combien(b) + "</span>"
    + (b.su ? '<span class="ta-e" aria-hidden="true">' + b.x.n.map(v => '<i class="' + (v ? "" : "z") + '" style="height:' + pc(v, b.x.j) + '%"></i>').join("") + '</span><span class="ta-sr">' + pc(b.x.n[2], b.x.j) + " % des joueurs ont atteint le niveau 3.</span>" : "")
    + (b.s ? '<span class="ta-s" data-s="' + b.s + '">' + SIG[b.s][2] + "</span>" : "") + "</span></button>";
  function grille() {
    const V = triees(), n = innerWidth < 680 ? 10 : 18, M = tout ? V : V.slice(0, n);
    return (sig ? '<p class="ta-act"><button type="button" class="tdb-btn disc" data-ta="sans-sig">' + SIG[sig][0] + ' <span aria-hidden="true">×</span><span class="ta-sr">, retirer ce filtre</span></button></p>' : "")
      + (V.length ? '<div class="ta-g">' + M.map(carte).join("") + "</div>" : '<p class="tdb-vide">Aucune borne ne correspond.</p>')
      + (V.length > M.length ? '<button type="button" class="tdb-btn disc ta-m" data-ta="tout">Voir les ' + V.length + " bornes</button>" : "");
  }
  const suivi = () => '<div class="ta-al">' + Object.entries(SIG).map(([k, x]) => {
    const B = L.filter(b => b.s === k).sort((a, b) => (k === "dure" ? a.r3 - b.r3 : k === "facile" ? b.r10 - a.r10 : k === "quittee" ? a.rj - b.rj : 0) || parT(a, b)), v = b => (k === "dure" ? pc(b.x.n[2], b.x.j) + " %" : k === "facile" ? pc(b.x.n[9], b.x.j) + " %" : k === "quittee" ? dec(b.rj, 1) : "");
    return "<div><h4><b>" + B.length + "</b> " + x[0] + "</h4><p>" + x[1] + "</p>" + (B.length ? "<ul>" + B.slice(0, 4).map(b => '<li><button type="button" data-borne="' + h(b.n) + '">' + img(b) + "<span>" + h(b.t) + "</span><small>" + v(b) + "</small></button></li>").join("") + "</ul>" : "") + (B.length > 4 ? '<button type="button" class="ta-plus" data-ta="sig" data-s="' + k + '">Voir les ' + B.length + " bornes</button>" : "") + "</div>";
  }).join("") + "</div>";
  // Journées de la période, jours vides compris ; f rend une valeur, ou null quand le jour est masqué.
  const parJour = (f, dit) => {
    const J = joursP(); if (!J.length) return '<p class="tdb-vide">Aucune partie sur la période.</p>';
    const S = suite(J.map(d => ({ d, v: f(d) })), { v: 0 }), pas = Math.ceil(S.length / (innerWidth < 600 ? 6 : 12)), serre = S.length > (innerWidth < 600 ? 9 : 24);
    return colonnes(S.map((x, k) => ({ l: (S.length - 1 - k) % pas ? "\u00a0" : court(x.d), v: x.v || 0, m: x.v === null && !serre, txt: x.v === null ? "–" : serre ? "" : String(x.v), tip: "<b>" + date(x.d) + "</b><br>" + dit(x) })), "arc");
  };
  const tuile = (c, l, v, s) => '<div class="tdb-tuile ' + c + '"><span class="lab">' + l + "</span><b>" + v + "</b><small>" + s + "</small></div>";

  // Défis entre deux joueurs et échelle (demande du pharmacien, 1er janvier ; ouverture le 25) : totaux d'équipe. À l'échelle, qui ne joue pas perd
  // et un défi ne se décline pas : les libellés diffèrent.
  function defis(i) {
    const K = A.competitions; if (!K || !K.ouvre || jourJ < K.ouvre) return ""; const peu = '<p class="tdb-vide">Pas assez de joueurs : moins de trois.</p>';
    const bloc = (t, x, M, plus) => '<div><h4 class="tdb-h4">' + t + "</h4>" + (x ? '<div class="tdb-reps">' + M.map(([k, l, s]) => repere(l, nb(x[k]), s)).join("") + "</div>" : peu) + (plus || "") + "</div>";
    return sec("🤝", "Défis et échelle", "En cours, et terminés sur les " + K.jours + " derniers jours : les plus anciens ne sont pas gardés. Totaux de l'équipe, à partir de trois joueurs.", '<div class="tdb-grille g2b ta-df">'
      + bloc("Défis entre deux joueurs", K.defis, [["encours", "En cours", "48 heures pour jouer"], ["joues", "Joués", "par les deux joueurs"], ["sans", "Expirés", "sans que les deux aient joué"], ["declines", "Déclinés", "par le joueur défié"]])
      + bloc("Échelle", K.echelle, [["encours", "En cours", "sept jours pour jouer"], ["joues", "Terminés", "forfaits compris"], ["sans", "Expirés", "sans aucun essai"]], '<p class="tdb-note">' + (K.inscrits === null ? "Moins de trois joueurs inscrits à l'échelle." : pl(K.inscrits, "joueur inscrit", "joueurs inscrits") + " à l'échelle aujourd'hui.") + "</p>") + "</div>", i, "a-defis");
  }

  /* ---------- La vue ---------- */
  function sections(donnees, periode, i, auj) {
    A = donnees; P = periode; jourJ = auj;
    if (!A) return sec("🕹️", "Salle d'arcade", "", '<p class="tdb-off">Le serveur de la salle n\'a pas répondu : aucun chiffre à montrer. « Actualiser », en bas du tableau, le redemande.</p>', i, "a-bornes");
    if (!A.joueurs) return sec("🕹️", "Salle d'arcade", "", '<p class="tdb-vide">' + (auj < "2027-01-06" ? "La salle ouvre le mercredi 6 janvier 2027 à 0 h. Les chiffres paraîtront avec les premières parties." : "Aucune partie pour l'instant.") + "</p>", i, "a-bornes");
    L = relever();
    const J = joursP(), S = J.filter(d => A.jours[d].t !== null), t = som(S.map(d => A.jours[d].t)), q = som(S.map(d => A.jours[d].p)), mu = J.length - S.length, mj = J.filter(d => !sur(d)).length, jouees = L.filter(b => b.x.p).length, ouvertes = L.filter(b => !b.f || b.x.p).length;
    const D = (A.q || []).map(([nom, B], k) => ({ nom, k, n: L.filter(b => b.i === k && !b.f).length, p: som(L.filter(b => b.i === k).map(b => b.p)) })), moy = d => (d.n ? d.p / d.n : -1); D.sort((a, b) => moy(b) - moy(a)); const mx = Math.max(0.1, ...D.map(moy));
    const masque = mj ? " " + (mj === J.length ? "Sur cette période, aucune journée n'a réuni trois joueurs : les parties par borne sont masquées." : pl(mj, "journée", "journées") + " à moins de trois joueurs, non " + (mj > 1 ? "comptées" : "comptée") + " borne par borne.") : "";
    let s = '<div class="ta-reps">' + tuile("t2", "Joueurs venus", nb(A.joueurs), "depuis l'ouverture") + tuile("t3", "Parties", nb(som(J.map(d => A.jours[d].p))), "sur la période")
      + tuile("t4", "Temps de jeu", q ? heures(t) : "–", (q ? Math.round(t / q) + " s par partie" : "sur la période") + (mu ? ", hors " + pl(mu, "jour", "jours") + " à moins de trois joueurs" : "")) + tuile("t5", "Bornes jouées", jouees + '<span class="ta-sur"> / ' + ouvertes + "</span>", ouvertes < L.length ? pl(ouvertes, "borne ouverte", "bornes ouvertes") + " sur " + L.length : "depuis l'ouverture") + "</div>";
    s += sec("🔎", "À surveiller", "Des bornes à revoir ou à mettre en avant, d'après toutes les parties depuis l'ouverture. Trop dure, trop facile et peu rejouée : à partir de trois joueurs. Un toucher ouvre la fiche.", suivi(), i++, "a-suivi");
    s += sec("🕹️", "Les " + L.length + " bornes", "Parties de la période. Petites barres : part des joueurs arrivés à chaque niveau, de 1 à 10, depuis l'ouverture." + masque,
      (D.length ? '<div class="ta-ch" role="group" aria-label="Discipline"><button type="button" data-ta="dis" data-d="-1" aria-pressed="' + (dis < 0) + '">Toutes</button>' + A.q.map(([n], k) => '<button type="button" data-ta="dis" data-d="' + k + '" aria-pressed="' + (dis === k) + '" style="--k:' + COUL[k % 6] + '"><i></i>' + h(n) + "</button>").join("") + "</div>" : "")
      + '<div class="ta-o"><label for="taTri">Trier par</label><select id="taTri">' + Object.entries(TRIS).map(([k, x]) => '<option value="' + k + '"' + (k === tri ? " selected" : "") + ">" + x[0] + "</option>").join("") + '</select><input type="search" id="taQ" placeholder="Chercher une borne" aria-label="Chercher une borne" value="' + h(cherche) + '"></div><div id="taB">' + grille() + "</div>", i++, "a-bornes");
    s += '<div class="tdb-grille g2">' + sec("📈", "Parties par jour", "Toute la salle, administrateur compris.", parJour(d => A.jours[d].p, x => { const y = A.jours[x.d]; return pl(x.v, "partie", "parties") + (y ? "<br>" + (y.j >= MINI ? pl(y.j, "joueur", "joueurs") + (y.t ? "<br>" + heures(y.t) : "") : "Moins de trois joueurs, temps masqué") : ""); }), i++, "a-jours")
      + (D.length ? sec("⚖️", "Par discipline", "Parties par borne en moyenne, sur la période : seules les bornes ouvertes comptent, et une borne ouverte plus tard a eu moins de temps pour être jouée.", voile ? '<p class="tdb-vide">Masqué : aucune journée de la période n\'a réuni trois joueurs.</p>' : '<div class="ta-dl">' + D.map(d => '<div style="--k:' + COUL[d.k % 6] + '"><i></i><span>' + h(d.nom) + "</span><em>" + (d.n ? dec(moy(d), 1) + " par borne, " + pl(d.n, "borne", "bornes") : "pas encore ouverte") + '</em><div class="p"><u style="width:' + (100 * Math.max(0, moy(d)) / mx).toFixed(1) + '%"></u></div></div>').join("") + "</div>", i++, "a-dis") : "") + "</div>";
    const H = Array.isArray(A.heures) && A.heures.length === 24 && som(A.heures) ? A.heures : null, C = Array.isArray(A.coupes) ? A.coupes : null, bloc = [];
    if (H) bloc.push(sec("🕒", "À quelle heure joue-t-on ?", "Parties finies à chaque heure (heure de Paris), tous les jours réunis depuis l'ouverture.", colonnes(H.map((v, k) => ({ l: k % 6 ? "\u00a0" : k + " h", v, txt: "\u00a0", tip: "<b>" + k + " h</b><br>" + pl(v, "partie", "parties") })), "arc"), i++, "a-heures"));
    if (C) { const V = C.filter(x => x[1]).sort((a, b) => b[1] - a[1]), peu = C.filter(x => x[1] === null).length, zero = C.filter(x => x[1] === 0).length;
      bloc.push(sec("🏆", "Coupes", "Joueurs ayant couru chaque coupe depuis l'ouverture.", (V.length ? barresH(V.map(x => ({ l: x[0], v: x[1], txt: pl(x[1], "joueur", "joueurs") }))) : "") + '<p class="tdb-note">' + [peu ? "Moins de trois joueurs : " + pl(peu, "coupe", "coupes") + "." : "", zero ? "Jamais courues : " + pl(zero, "coupe", "coupes") + "." : ""].join(" ") + "</p>", i++, "a-coupes")); }
    if (bloc.length) s += bloc.length > 1 ? '<div class="tdb-grille g2b">' + bloc.join("") + "</div>" : bloc[0];
    return s + sec("🛂", "Modération des initiales", "« Effacer » retire ces initiales et leurs scores du tableau ; « Refuser » les interdit aussi pour la suite. Sans retour possible.",
      (A.initiales.length ? '<ul class="tdb-puces tdb-ini">' + A.initiales.map(x => '<li><button type="button" data-ini="' + h(x[0]) + '">' + h(x[0]) + " (" + x[1] + ")</button></li>").join("") + "</ul>" : '<p class="tdb-vide">Aucune initiale au tableau.</p>')
      + '<div class="ta-o"><input id="tdbIni" maxlength="3" size="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC" aria-label="Trois initiales"><button class="tdb-btn disc" type="button" data-a="arc-effacer">Effacer</button><button class="tdb-btn disc" type="button" data-a="arc-refuser">Refuser</button><span id="tdbIniM" role="status"></span></div>'
      + (A.refus.length ? '<p class="tdb-note">Déjà refusées : ' + h(A.refus.join(", ")) + ".</p>" : ""), i++, "a-mod") + defis(i);
  }

  /* ---------- Fiche d'une borne ---------- */
  function phrase(b) {
    const x = b.x; if (b.f) return "Encore fermée : elle ouvre le " + clair(b.o) + " à 0 h."; if (!x.p) return "Personne n'y a encore joué. À mettre en avant, ou son affiche n'attire pas.";
    if (!b.su) return "Moins de trois joueurs depuis l'ouverture : parties, niveaux et durée restent masqués, pour ne désigner personne.";
    const c = x.n.slice(1).map((v, k) => [x.n[k] - v, k + 1]).sort((a, z) => z[0] - a[0])[0], a = (v, n) => (v ? v + " sur " + x.j + (v > 1 ? " ont" : " a") : "aucun n'a") + " atteint le niveau " + n;
    return (b.s === "dure" ? "Borne peut-être trop dure. " : b.s === "facile" ? "Borne peut-être trop facile. " : b.s === "quittee" ? "Borne essayée, mais peu rejouée. " : "") + "Sur " + x.j + " joueurs, " + a(x.n[2], 3) + ", " + a(x.n[9], 10) + "."
      + (c[0] > 1 ? " Le plus gros décrochage est au niveau " + c[1] + " : " + c[0] + " joueurs n'ont pas atteint le suivant." : "");
  }
  function fiche(n) {
    const b = L.find(x => x.n === n), O = triees(), k = O.findIndex(x => x.n === n); if (!b) return; const x = b.x, r = 1 + L.filter(y => y.p > b.p).length, nO = L.filter(y => !y.f).length, av = O[k - 1], ap = k < 0 ? null : O[k + 1];
    const nav = (y, t) => '<button type="button" class="tdb-btn disc" ' + (y ? 'data-borne="' + h(y.n) + '" aria-label="' + t + " : " + h(y.t) + '"' : "disabled") + ">" + t + "</button>";
    o.panneau('<header class="tdb-pan-t ta-ft" style="--bc:' + b.k + '">' + img(b) + '<div class="id"><h2>' + h(b.t) + "</h2><p>" + h([b.d, b.ph].filter(Boolean).join(". ") + (b.o && !b.f ? " Ouverte le " + clair(b.o) + "." : "")) + '</p></div><button type="button" class="tdb-pan-x" aria-label="Fermer">×</button></header><div class="tdb-pan-c ta-f"><p class="ta-lire">' + h(phrase(b)) + "</p>"
      + (b.su ? '<div class="tdb-reps r4">' + repere("Parties", voile ? "–" : nb(b.p), voile ? "masquées sur la période" : b.p ? r + (r > 1 ? "e" : "re") + " sur " + nO + ", sur la période" : "sur la période") + repere("Joueurs", x.j, pc(x.j, A.joueurs) + " % des joueurs venus") + repere("Parties par joueur", dec(b.rj, 1), "depuis l'ouverture") + repere("Durée d'une partie", Math.round(x.t / x.p) + " s", "en moyenne") + "</div>"
        + '<h4 class="tdb-h4">Parties par jour</h4>' + parJour(d => (sur(d) ? (A.jours[d].b || {})[n] || 0 : null), y => (y.v === null ? "Moins de trois joueurs dans la salle : masqué" : pl(y.v, "partie", "parties"))) + (joursP().some(d => !sur(d)) ? '<p class="tdb-note">Les journées à moins de trois joueurs dans la salle sont masquées.</p>' : "")
        + '<div class="tdb-grille g2b"><div><h4 class="tdb-h4">Joueurs arrivés à chaque niveau</h4>' + colonnes(x.n.map((v, q) => ({ l: String(q + 1), v, txt: String(v), tip: "<b>Niveau " + (q + 1) + "</b><br>" + v + " sur " + x.j + ", " + pc(v, x.j) + " %" })), "arc") + '</div><div><h4 class="tdb-h4">Niveau où finissent les parties</h4>' + colonnes((x.e || []).map((v, q) => ({ l: String(q + 1), v, txt: String(v), tip: "<b>Niveau " + (q + 1) + (q === 9 ? " et au-delà" : "") + "</b><br>" + pl(v, "partie", "parties") })), "arc") + '</div></div><p class="tdb-note">Niveaux : depuis l\'ouverture. Un arrêt choisi par le joueur compte comme une fin de partie.</p>' : "")
      + '</div><footer class="tdb-pan-p">' + nav(av, "Précédente") + nav(ap, "Suivante") + "</footer>", b.t);
  }

  /* ---------- Gestes ---------- */
  const refaire = () => { const z = racine && racine.querySelector("#taB"); if (z) z.innerHTML = grille(); };
  const filtrer = () => racine.querySelectorAll('[data-ta="dis"]').forEach(x => x.setAttribute("aria-pressed", String(Number(x.dataset.d) === dis)));
  // Rend vrai si le toucher était pour cette vue.
  function clic(t) {
    const f = t.closest("[data-borne]"); if (f) { fiche(f.dataset.borne); return true; }
    const b = t.closest("[data-ta]"); if (!b) return false; const q = b.dataset.ta;
    if (q === "dis") { dis = Number(b.dataset.d); tout = false; filtrer(); refaire(); }
    if (q === "tout") { const n = racine.querySelectorAll("#taB .ta-b").length; tout = true; refaire(); const e = racine.querySelectorAll("#taB .ta-b")[n]; if (e) e.focus({ preventScroll: true }); }
    if (q === "sig") { sig = b.dataset.s; dis = -1; cherche = ""; tout = true; racine.querySelector("#taQ").value = ""; filtrer(); refaire(); o.aller("a-bornes"); }
    if (q === "sans-sig") { sig = ""; tout = false; refaire(); racine.querySelector("#taTri").focus({ preventScroll: true }); }
    return true;
  }
  function brancher(r) {
    racine = r; const T = r.querySelector("#taTri"), Q = r.querySelector("#taQ");
    if (T) T.addEventListener("change", () => { tri = T.value; tout = false; refaire(); });
    if (Q) Q.addEventListener("input", () => { cherche = Q.value; refaire(); });
  }
  if (!document.getElementById("taStyle")) { const st = document.createElement("style"); st.id = "taStyle"; st.textContent = `
.ta-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.tdb .ta-reps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 16px}
.ta-reps .tdb-tuile{min-height:126px}.ta-sur{font-size:19px}
@media(min-width:760px){.tdb .ta-reps{grid-template-columns:repeat(4,minmax(0,1fr))}}
.ta-al{display:grid;gap:14px}@media(min-width:820px){.ta-al{grid-template-columns:repeat(4,minmax(0,1fr))}}
.ta-al h4{margin:0;font:800 15px/1.2 "Bricolage Grotesque",Urbanist,sans-serif}.ta-al h4 b{font-size:22px;margin-right:4px}
.ta-al p{margin:2px 0 6px;font-size:13px;color:var(--doux)}.ta-al ul{list-style:none;margin:0;padding:0}
.ta-al li button{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;border:0;border-top:1px solid var(--trait);background:none;color:var(--v);font:600 14px/1.2 Urbanist,system-ui,sans-serif;text-align:left;cursor:pointer;padding:3px 0}
.ta-al li button:hover{background:#F6F1FD}.ta-al li img{width:34px;height:34px;border-radius:8px;object-fit:cover;object-position:top;flex:none}.ta-al li small{margin-left:auto;color:var(--doux);font-size:12.5px;white-space:nowrap}
.ta-plus{border:0;background:none;color:var(--v);font:700 14px/1.2 Urbanist,system-ui,sans-serif;min-height:44px;padding:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.ta-ch{display:flex;gap:6px;overflow-x:auto;margin:0 -14px 10px;padding:4px 14px;scrollbar-width:none}
@media(min-width:760px){.ta-ch{flex-wrap:wrap;margin:0 0 10px;padding:0;overflow:visible}}
.ta-ch button{flex:none;min-height:44px;border:2px solid var(--v);border-radius:999px;background:var(--carte);color:var(--v);font:700 14px/1 Urbanist,system-ui,sans-serif;padding:0 14px;display:inline-flex;align-items:center;gap:7px;cursor:pointer}
.ta-ch button[aria-pressed=true]{background:var(--v);color:#fff}
.ta-ch i,.ta-dl i{width:12px;height:12px;border-radius:50%;background:var(--k);border:1.5px solid var(--v);flex:none}.ta-ch button[aria-pressed=true] i{border-color:#fff}
.ta-o{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 10px;font-size:14px}.ta-o select,.ta-o input,.ta-o .tdb-btn{min-height:44px}.ta-o select,.ta-o input{font-size:15px}
.ta-o input[type=search]{flex:1 1 150px;max-width:240px;min-width:0}.ta-act{margin:0 0 10px}.ta-act .tdb-btn{min-height:44px}
.ta-g{display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}
@media(min-width:680px){.ta-g{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1020px){.ta-g{grid-template-columns:repeat(3,minmax(0,1fr))}}
.ta-b{display:grid;grid-template-columns:62px minmax(0,1fr);gap:11px;align-items:center;width:100%;min-height:86px;text-align:left;font:inherit;color:var(--v);background:#FDFBF6;border:2px solid var(--trait);border-radius:14px;padding:8px;cursor:pointer}
.ta-b:hover{border-color:var(--v)}.ta-b>img{width:62px;height:67px;border-radius:9px;object-fit:cover;border-bottom:5px solid var(--k)}
.ta-b>span{position:relative}.ta-b strong{display:block;font:800 15px/1.2 "Bricolage Grotesque",Urbanist,sans-serif}.ta-b .c{display:block;font-size:13.5px;margin:2px 0 5px}.ta-b .c b{font-size:15px}
.ta-b.nul{background:repeating-linear-gradient(135deg,#FAF7F0 0 6px,#F3EEE4 6px 8px)}.ta-b.nul>img{filter:grayscale(1);opacity:.75}
.ta-e{display:flex;align-items:flex-end;gap:2px;height:20px}.ta-e i{flex:1;background:var(--serie);border-radius:2px 2px 0 0;min-height:1px}.ta-e i.z{background:#C9BEDF}
.ta-s{display:inline-block;margin-top:4px;border:1.5px solid var(--v);border-radius:999px;padding:1px 8px;font:700 12px/1.4 Urbanist,system-ui,sans-serif;background:var(--j)}
.ta-s[data-s=dure]{background:#FDE3D2}.ta-s[data-s=facile]{background:#DDF1EA}.ta-s[data-s=quittee]{background:#E9E2FA}
.ta-m{display:block;margin:12px auto 0;min-height:44px}
.ta-dl{display:grid;gap:10px}.ta-dl>div{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:3px 9px;align-items:center;font-size:14px}
.ta-dl span{font-weight:700}.ta-dl em{font-style:normal;color:var(--doux);font-size:13px}.ta-dl .p{grid-column:2/4;height:12px;background:#F1ECFA;border-radius:0 4px 4px 0}.ta-dl u{display:block;height:100%;background:var(--serie);border-radius:0 4px 4px 0}
.ta-ft>img{width:84px;height:91px;object-fit:cover;border-radius:12px;border:3px solid #fff;flex:none}.ta-ft .tdb-pan-x{width:44px;height:44px}
.ta-lire{background:#FFF8DC;border:2px dashed #C9A24B;border-radius:14px;padding:10px 12px;font-size:14.5px;margin:0 0 12px}.ta-f .tdb-cols{height:150px}.ta-f .tdb-grille{margin:0 0 8px}
.ta-f~.tdb-pan-p .tdb-btn{min-height:44px}
.tdb-ini li{padding:0}.tdb-ini button{min-height:44px;padding:0 13px;border:0;border-radius:999px;background:none;font:600 14px/1 Urbanist,system-ui,sans-serif;color:var(--v);cursor:pointer}
@media(max-width:480px){.ta-ft{gap:10px}.ta-ft>img{width:58px;height:63px;align-self:flex-start}.ta-ft h2{font-size:20px}.tdb-cols.arc{gap:3px}.tdb-cols.arc em{font-size:10.5px}}
.ta-al button:focus-visible,.ta-ch button:focus-visible,.ta-b:focus-visible,.ta-plus:focus-visible,.tdb-ini button:focus-visible,.ta-vues button:focus-visible{outline:3px solid var(--o);outline-offset:2px}
`; document.head.appendChild(st); }
  return { sections, clic, brancher };
};
