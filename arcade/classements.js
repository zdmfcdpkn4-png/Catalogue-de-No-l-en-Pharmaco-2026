/* Classements de l'arcade (demande du pharmacien, 30 décembre ; maquette « Les classements de l'arcade », lot 1 accepté le soir même) : le contenu de
   l'onglet Palmarès de la page Arcade, monté par arcade/module.js. Classement individuel (demande du pharmacien, 31 décembre :
   sans les brigades) ; quatre sous-menus : Général, ouvert d'office, Vue d'ensemble, Disciplines, Badges et médailles ; lignes à déplier. Lecture seule, aucun appel serveur d'ici : tout vient de GET /api/arcade (champ k, voir classer dans api/arcade.js)
   et des tableaux des bornes. Joueurs par leurs initiales, jamais de temps de jeu ni de nombre de parties d'une personne : aucun badge ne récompense
   l'assiduité, et aucun ne donne d'avantage. Cinquième sous-menu « Compétitions » (demande du pharmacien, 1er janvier) : l'échelle et les tournois
   terminés, lus dans window.PharmacoCompetitions = { tournois, defis }, que pose arcade/tournois.js (évènement pm-competitions) ; absent sinon.

   PharmacoClassements(pan, scores, o) -> { dessiner(alerte) } ; pan : le panneau ; scores : classements(), table(jeu), initiales() ;
   o : semaine() et coupes(), qui rendent le HTML des deux blocs gardés du Palmarès. */
window.PharmacoClassements = (pan, scores, o) => {
  "use strict";
  const TOUS = window.PharmacoArcadeTous || window.PharmacoArcadeJeux, T = Object.fromEntries(TOUS.map(g => [g.n, g.t])), h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), fr = n => Number(n).toLocaleString("fr-FR");
  const pl = (n, un, des) => fr(n) + " " + (n > 1 ? des || un + "s" : un), som = L => L.reduce((t, v) => t + v, 0), img = n => '<img src="arcade/ecrans/' + n + '.webp" alt="" loading="lazy" width="46" height="46">';
  // Couleur et symbole des six disciplines, dans l'ordre du serveur (DISCIPLINES, api/arcade.js).
  const ALLURE = window.PharmacoClassements.couleurs.map((k, i) => [k, ["M12 2v20M3.500 7l17 10M20.500 7l-17 10", "M2 9c3-3 5-3 7 0s5 3 7 0 4-2 6-1M2 16c3-3 5-3 7 0s5 3 7 0 4-2 6-1", "M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12", "M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18", "M12 4a8 8 0 100 16 8 8 0 000-16M12 9a3 3 0 100 6 3 3 0 000-6M12 1v5M12 18v5M1 12h5M18 12h5", "M9 3h6M10 3v6L4 20h16L14 9V3M7 15h10"][i]]);
  const icone = i => '<svg class="cl-ic" viewBox="0 0 24 24" fill="none" stroke="' + ALLURE[i][0] + '" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ALLURE[i][1] + '"/></svg>';
  let K = null, D = [], ou = {}, JO = [], vue = "general", dis = 0, tri = 0, borne = "", bad = 0, dernier = ""; const ouverts = new Set();
  // Ligne d'un joueur telle que servie : [initiales, points par discipline, médailles, bornes, coupes, meilleur niveau, disciplines jouées, au bronze, à l'or, records, bornes au niveau 10, rang à la fin de chaque semaine de K.r].
  const lire = () => { K = scores.classements(); D = K.q.map(([nom, b], i) => ({ i, nom, b, k: ALLURE[i][0], max: 10 * b.length })); ou = Object.fromEntries(D.flatMap(d => d.b.map(n => [n, d]))); JO = K.j.map(x => ({ i: x[0], d: x[1], t: som(x[1]), m: x[2], nb: x[3], c: x[4], haut: x[5], c1: x[6], c3: x[7], c8: x[8], rec: x[9], ir: x[10] || 0, r: x[11] || [] })); if (!ou[borne]) borne = (D.find(d => d.b.length) || { b: [] }).b[0]; if (!D[dis].b.length) dis = Math.max(0, D.findIndex(d => d.b.length)); };
  const nbB = () => som(D.map(d => d.b.length)); // bornes libérées, selon le serveur : la page peut rester ouverte quand un lot sort
  const moi = () => scores.initiales(), ini = i => h(i) + (i && i === moi() ? '<span class="sr"> (vous)</span>' : "");

  /* ---------- Médailles et badges ---------- */
  const MD = [["platine", "#7FE3D8"], ["or", "#ECD567"], ["argent", "#C9CFE0"], ["bronze", "#C98B52"]];
  const medailles = (m, ir) => '<div class="cl-md"><span><i class="arc-m" data-m="ir" aria-hidden="true"></i><b>' + fr(ir) + "</b> iridium</span>" + MD.map(([n], i) => '<span><i class="arc-m" data-m="' + n.slice(0, 2) + '" aria-hidden="true"></i><b>' + fr(m[i]) + "</b> " + n + "</span>").join("") + "</div>";
  const BADGES = [["Premier flacon", "Jouer une première borne", x => x.nb, 1, "1", 3], ["Touche-à-tout", "Jouer au moins une borne de chaque discipline", x => x.c1, 6, "6", 3], ["Tour de salle", "Jouer les " + TOUS.length + " bornes", x => x.nb, TOUS.length, String(TOUS.length), 1], ["Polyvalence", "Un brevet de bronze (niveau 3) dans chaque discipline", x => x.c3, 6, "3", 2], ["Spécialités réunies", "Un brevet d'or (niveau 8) dans chaque discipline", x => x.c8, 6, "8", 1], ["Dose maximale", "Atteindre le niveau 10 sur une borne", x => x.haut, 10, "10", 2], ["Au-delà du titre", "Atteindre le niveau 12 sur une borne", x => x.haut, 12, "12", 0], ["Haute pureté", "Gagner dix médailles de platine", x => x.m[0], 10, "98", 0], ["Lot de référence", "Tenir le record d'au moins une borne ; il se perd avec le record", x => x.rec, 1, "n° 1", 1], ["Collection de coupes", "Finir cinq coupes différentes et y inscrire ses initiales", x => x.c, 5, "5", 2]];
  // Bouchon serti : jupe crantée, disque nuit, chiffre de la règle.
  const DENTS = Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24, r = i % 2 ? 46 : 42; return (50 + r * Math.cos(a)).toFixed(1) + "," + (48 + r * Math.sin(a)).toFixed(1); }).join(" ");
  const bouchon = b => { const k = MD[b[5]][1], g = b[4].length > 3; return '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="' + DENTS + '" transform="translate(0 4)" fill="#0E0229"/><polygon points="' + DENTS + '" fill="' + k + '" stroke="#26076D" stroke-width="2"/><path d="M18 40a34 34 0 0130-26" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="48" r="32" fill="#26076D"/><circle cx="50" cy="48" r="27.500" fill="none" stroke="' + k + '" stroke-width="2" stroke-dasharray="3 4"/><text x="50" y="' + (g ? 55 : 59) + '" text-anchor="middle" font-size="' + (g ? 20 : 31) + '" fill="#FFFBF2">' + b[4] + "</text></svg>"; };
  const aB = (x, b) => b[2](x) >= b[3];

  /* ---------- Briques ---------- */
  const jauge = (v, max) => '<span class="cl-ba" aria-hidden="true"><i style="width:' + Math.min(100, 100 * v / Math.max(1, max)).toFixed(1) + '%"></i></span>';
  const parDiscipline = L => '<div class="cl-pt">' + D.map((d, i) => '<span style="--k:' + d.k + '">' + d.nom + " : <b>" + fr(L[i]) + "</b><small>sur " + d.max + "</small>" + jauge(L[i], d.max) + "</span>").join("") + "</div>";
  const plie = (cle, cls, tete, corps) => '<details data-cle="' + cle + '" class="' + cls + '"' + (ouverts.has(cle) ? " open" : "") + "><summary>" + tete + "</summary><div>" + corps + "</div></details>";
  const rang = r => "<span" + (r < 4 ? ' data-r="' + r + '"' : "") + ">" + r + "</span>"; // trois premiers : médaille au logo, rang en pastille
  const podium = (L, dit, g) => '<div class="cl-pod">' + [1, 0, 2].map(k => (L[k] ? '<div><i class="sr">Place ' + (k + 1) + " : </i>" + (g ? tete(L[k][0]) + "<b class=\"pn\">" + h(nom(L[k][0])) : "<b>" + ini(L[k][0])) + "</b>" + dit(L[k][1]) + "</div>" : '<div class="nul"></div>')).join("") + "</div>";
  // Lignes de joueurs, déjà triées ; à valeur égale, même rang, sauf au grand chelem (rangs du serveur, départagés par la somme des records).
  const lignes = (p, L, val, corps, barre, suite) => { const mx = Math.max(1, ...L.map(val)); return L.map((x, k) => plie(p + x.i, "cl-l" + (x.i === moi() ? " moi" : ""), rang(suite ? k + 1 : 1 + L.filter(y => val(y) > val(x)).length) + "<b>" + ini(x.i) + "</b>" + (barre ? barre(x, mx) : jauge(val(x), mx)) + "<em>" + fr(val(x)) + (suite ? evolution(x) : "") + "</em>", corps(x))).join(""); };
  const tranches = (x, mx) => '<span class="cl-tr" aria-hidden="true">' + D.map((d, i) => (x.d[i] ? '<i style="background:' + d.k + ";width:" + (100 * x.d[i] / mx).toFixed(1) + '%"></i>' : "")).join("") + "</span>";
  const pastilles = (a, L, actif) => '<div class="cl-ch" role="group">' + L.map((t, i) => '<button type="button" data-' + a + '="' + i + '" aria-pressed="' + (i === actif) + '">' + t + "</button>").join("") + "</div>";
  const uns = n => scores.table(n).filter((x, i, L) => L.findIndex(y => y[0] === x[0]) === i); // la meilleure ligne de chacun
  const vide = t => '<p class="cl-m">' + t + "</p>", vingt = n => '<button type="button" class="cl-bt" data-n="' + n + '">' + (scores.table(n).length ? "Ses meilleurs scores" : "Voir cette borne") + "</button>";

  /* ---------- Les sous-menus ---------- */
  const uneBorne = () => {
    const n = borne, d = ou[n], e = K.e[n], P = uns(n);
    return '<div class="cl-c" id="cl-borne" style="--k:' + d.k + '"><h3>' + T[n] + '</h3><p class="cl-m">' + d.nom + ". " + (!e ? "Personne ne l'a encore jouée : premier record à prendre." : "Meilleur niveau de l'équipe : " + e[0] + ". " + (e[0] < 10 ? pl(10 - e[0], "niveau", "niveaux") + " à gagner pour tous." : "Les dix points sont acquis.")) + "</p>" + (P.length ? podium(P.slice(0, 3).map(x => [x[0], x[1]]), fr) : "") + (e ? "<p>" + pl(e[1], "joueur") + ". Brevets : " + e[2] + " de bronze, " + e[3] + " d'argent, " + e[4] + " d'or.</p>" : "") + vingt(n) + "</div>";
  };
  const jours = () => {
    if (!K.d.length) return ""; const P = Object.fromEntries(K.d), fin = K.d[K.d.length - 1][0], L = []; for (let i = 13; i >= 0; i--) { const x = new Date(fin + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - i); const c = x.toISOString().slice(0, 10); if (c >= K.d[0][0] && c >= "2027-01-06") L.push([c, P[c] || 0]); }
    const mx = Math.max(1, ...L.map(x => x[1])), pas = L.length > 7 ? 2 : 1;
    return '<div class="cl-c"><h3>Parties de l\'équipe, par jour</h3><div class="cl-co">' + L.map(([c, v], i) => "<div><b>" + v + '</b><i style="height:' + Math.round(80 * v / mx) + 'px"></i>' + ((L.length - 1 - i) % pas ? "&nbsp;" : Number(c.slice(8)) + "/" + Number(c.slice(5, 7))) + "</div>").join("") + "</div></div>";
  };
  const ensemble = () => {
    const E = Object.values(K.e), pts = som(E.map(e => Math.min(10, e[0])));
    return '<div class="cl-t">' + [["#FFE27A", fr(pts) + " / " + 10 * nbB(), "grand chelem de l'équipe"], ["#7FE3D8", E.filter(e => e[0] >= 10).length + " / " + nbB(), "bornes au niveau 10"], ["#F2A7C3", fr(K.n[0]), K.n[0] > 1 ? "joueurs venus" : "joueur venu"], ["#7FC8E8", fr(K.n[1]), K.n[1] > 1 ? "parties jouées" : "partie jouée"]].map(([k, a, b]) => '<div class="cl-c" style="--k:' + k + '"><b>' + a + "</b><span>" + b + "</span></div>").join("") + "</div>"
      + '<div class="cl-g2"><div class="cl-c"><h3>La salle, borne par borne</h3><p class="cl-m">Meilleur niveau atteint par l\'équipe : dix points au plus par borne, à gagner ensemble. Le cadre a la couleur de la discipline.</p><div class="cl-sal">' + D.flatMap(d => d.b).map(n => { const v = (K.e[n] || [0])[0]; return '<button type="button" data-cb="' + n + '" aria-pressed="' + (n === borne) + '" class="' + (v ? "" : "nul") + '" style="--k:' + ou[n].k + '" aria-label="' + h(T[n]) + ", " + (v ? "niveau " + v : "pas encore jouée") + '">' + img(n) + "<b>" + v + "</b></button>"; }).join("") + '</div></div><div class="cl-pile">' + uneBorne() + jours() + "</div></div>"
      + '<div class="arc-g"><section class="cl">' + o.semaine() + '</section><section class="cl">' + o.coupes() + "</section></div>";
  };
  const disciplines = () => {
    const d = D[dis], L = JO.filter(x => x.d[dis]).sort((a, b) => b.d[dis] - a.d[dis]);
    // Détail d'un joueur : ses meilleures lignes aux tableaux publics des bornes, rien de plus.
    const detail = x => '<div class="cl-pt">' + d.b.map(n => { const y = scores.table(n).find(z => z[0] === x.i); return "<span>" + T[n] + "<small>" + (y ? fr(y[1]) + " points, niveau " + Number(y[2]) : "pas au tableau") + "</small></span>"; }).join("") + "</div>";
    return pastilles("cd", D.map(x => x.nom), dis) + '<div class="cl-g2" style="--k:' + d.k + '"><div class="cl-c"><div class="cl-di">' + icone(dis) + "<div><h3>" + d.nom + '</h3><p class="cl-m">' + pl(d.b.length, "borne", "bornes") + ", " + d.max + " points au plus : un par niveau atteint</p></div></div>" + (L.length ? podium(L.slice(0, 3).map(x => [x.i, x.d[dis]]), v => pl(v, "point")) + lignes("d" + dis, L, x => x.d[dis], detail) : vide("Aucun joueur classé ici : la première place est libre.")) + "</div>"
      + '<div class="cl-c"><h3>Ses épreuves</h3>' + (d.b.length ? "" : vide("Aucune borne de cette discipline n'est encore libérée.")) + d.b.map(n => { const L = uns(n), r = L[0]; return plie("e" + n, "cl-e", img(n) + "<span>" + T[n] + "<small>" + (r ? "Record : " + ini(r[0]) : "À prendre") + "</small></span><em>" + (r ? fr(r[1]) : "–") + "</em>", (L.length ? '<div class="cl-pt">' + L.slice(0, 6).map((x, i) => "<span>" + (i + 1) + ". <b>" + ini(x[0]) + "</b> " + fr(x[1]) + "<small>niveau " + Number(x[2]) + "</small></span>").join("") + "</div>" : vide("Aucun score : le premier sera le bon.")) + vingt(n)); }).join("") + "</div></div>";
  };
  const TRIS = [["Grand chelem", "Classement général", "Somme des six disciplines, une couleur chacune ; # points au plus. À égalité, la somme des records départage.", x => x.t], ["Médailles", "Classement aux médailles", "Platine 4 points, or 3, argent 2, bronze 1. Une médaille par niveau réussi. L'iridium, à part, n'y compte pas.", x => x.m[0] * 4 + x.m[1] * 3 + x.m[2] * 2 + x.m[3]], ["Records", "Records tenus", "Nombre de bornes dont le joueur est premier en ce moment.", x => x.rec]];
  // Évolution au classement général : rang d'aujourd'hui contre celui de la fin de la semaine passée. Rien la première semaine.
  const place = x => JO.indexOf(x) + 1, evolution = x => {
    const n = (K.r || []).length; if (!n) return ""; const a = x.r[n - 1], e = a ? a - place(x) : 0, t = a ? (e > 0 ? "u" : e < 0 ? "d" : "e") : "n", q = Math.abs(e);
    return '<span class="cl-ev" data-e="' + t + '"><span aria-hidden="true">' + { u: "▲ " + q, d: "▼ " + q, e: "=", n: "nouveau" }[t] + '</span><span class="sr">' + { u: pl(q, "rang gagné", "rangs gagnés"), d: pl(q, "rang perdu", "rangs perdus"), e: "rang inchangé", n: "nouveau" }[t] + " depuis la semaine passée</span></span>";
  };
  // Courbe du rang : une valeur écrite par semaine, son meilleur rang en haut ; dates : le dimanche.
  const courbe = x => {
    const P = (K.r || []).map((l, i) => [l, x.r[i]]).filter(p => p[1]).concat([["", place(x)]]); if (P.length < 2) return "";
    const V = P.map(p => p[1]), mn = Math.min(...V), mx = Math.max(mn + 1, ...V), X = i => 22 + i * 276 / (P.length - 1), Y = r => 26 + (r - mn) * 40 / (mx - mn), jm = l => { const d = new Date(l + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 6); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }, pas = P.length > 7 ? 2 : 1;
    return '<div class="cl-cr"><b>Rang à la fin de chaque semaine</b><svg viewBox="0 0 320 94" role="img" aria-label="' + P.map(p => (p[0] ? "dimanche " + jm(p[0]) : "aujourd'hui") + ", rang " + p[1]).join(" ; ") + '"><polyline points="' + P.map((p, i) => X(i).toFixed(1) + "," + Y(p[1]).toFixed(1)).join(" ") + '"/>' + P.map((p, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="4.5"' + (p[0] ? "" : ' class="ici"') + '/><text x="' + X(i).toFixed(1) + '" y="' + (Y(p[1]) - 10).toFixed(1) + '">' + p[1] + "</text>" + (!p[0] ? '<text class="da" x="298" y="90">auj.</text>' : (P.length - 1 - i) % pas || (i === P.length - 2 && P.length > 9) ? "" : '<text class="da" x="' + X(i).toFixed(1) + '" y="90">' + jm(p[0]) + "</text>")).join("") + "</svg></div>";
  };
  const general = () => {
    const [, titre, dit, val] = TRIS[tri], L = tri ? JO.filter(val).sort((a, b) => val(b) - val(a)) : JO;
    const corps = x => { const B = BADGES.filter(b => aB(x, b)); return courbe(x) + parDiscipline(x.d) + medailles(x.m, x.ir) + '<div class="cl-pet" role="img" aria-label="Badges : ' + h(B.map(b => b[0]).join(", ") || "aucun") + '">' + B.map(bouchon).join("") + "</div><p>" + pl(x.nb, "borne jouée", "bornes jouées") + ", " + pl(x.rec, "record tenu", "records tenus") + ", " + pl(x.c, "coupe courue", "coupes courues") + ".</p>"; };
    return pastilles("ct", TRIS.map(x => x[0]), tri) + '<div class="cl-c"><h3>' + titre + '</h3><p class="cl-m">' + dit.replace("#", 10 * nbB()) + "</p>" + (L.length ? lignes("g", L, val, corps, tri ? null : tranches, !tri) : vide("Personne pour l'instant : la première place est libre.")) + '<p class="cl-m">Un joueur paraît ici dès qu\'il a inscrit ses initiales au tableau d\'une borne.</p></div>';
  };
  const badges = () => {
    const x = JO.find(y => y.i === moi()), b = BADGES[bad], v = x ? Math.min(b[2](x), b[3]) : 0, H = JO.filter(y => aB(y, b));
    return '<div class="cl-g2"><div class="cl-c"><h3>' + (x ? "Vos badges : " + BADGES.filter(y => aB(x, y)).length + " sur " + BADGES.length : "Les dix badges") + '</h3><p class="cl-m">Des bouchons sertis, pour l\'honneur : aucun avantage de jeu.' + (x ? "" : " Inscrivez vos initiales au tableau d'une borne pour suivre les vôtres.") + '</p><div class="cl-bd">' + BADGES.map((y, i) => { const n = x ? Math.min(y[2](x), y[3]) : 0; return '<button type="button" data-cg="' + i + '" aria-pressed="' + (i === bad) + '" class="' + (x && n >= y[3] ? "" : "nul") + '">' + bouchon(y) + "<b>" + y[0] + "</b><small>" + (!x ? "Voir la règle" : n >= y[3] ? "Obtenu" : n + " sur " + y[3]) + "</small></button>"; }).join("") + '</div></div><div class="cl-pile"><div class="cl-c" id="cl-badge" style="--k:' + MD[b[5]][1] + '"><h3>' + b[0] + "</h3><p>" + b[1] + ".</p>" + (x ? jauge(v, b[3]) + "<p>Vous : " + v + " sur " + b[3] + (v >= b[3] ? ", badge obtenu" : "") + ".</p>" : "") + '<p class="cl-m">' + (H.length ? pl(H.length, "joueur l'a", "joueurs l'ont") + " : " + H.map(y => h(y.i)).join(", ") + "." : "Personne ne l'a encore.") + '</p></div><div class="cl-c"><h3>' + (x ? "Vos médailles" : "Les médailles") + '</h3><p class="cl-m">Une par niveau réussi : bronze, niveau réussi ; argent, 60 % d\'un niveau parfait ; or, 80 % ; platine, 98 %.</p><p class="cl-m"><b>Iridium :</b> pour une borne menée jusqu\'au niveau 10. Elle ne se perd jamais et chacun peut la viser.</p>' + (x ? medailles(x.m, x.ir) + "<h3>Tous les joueurs classés</h3>" : "") + medailles([0, 1, 2, 3].map(i => som(JO.map(y => y.m[i]))), som(JO.map(y => y.ir))) + "</div></div></div>";
  };
  // Compétitions : initiales et résultats seulement, jamais un nombre de défis par personne. defis est nul avant l'ouverture, le 25 janvier (date tenue par le serveur).
  const duels = () => { const c = window.PharmacoCompetitions || {}; return { E: (c.defis && c.defis.echelle) || [], F: (c.tournois || []).filter(t => t.phase === "fini" && t.podium) }; };
  const nom = i => (window.PharmacoArbre ? PharmacoArbre.nom(i) : i), tete = i => (window.PharmacoArbre ? PharmacoArbre.meeple(i) : ""); // meeple et pseudo (arbre.js)
  const competitions = () => {
    const { E, F } = duels(), le = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");
    const echelle = E.length ? '<div class="cl-c" style="--k:#FFE27A"><h3>L\'échelle</h3><p class="cl-m">Battez l\'une des trois personnes juste au-dessus de vous et prenez sa place. Les défis se lancent dans l\'onglet Jouer.</p><ol class="cl-ec">' + E.map((x, k) => "<li" + (x.moi ? ' class="moi"' : "") + ">" + rang(k + 1) + tete(x.i) + "<b>" + h(nom(x.i)) + (x.moi ? '<span class="sr"> (vous)</span>' : "") + "</b><small>" + (x.occupe ? "Défi en cours" : x.defi ? "À votre portée" : "") + "</small></li>").join("") + "</ol></div>" : "";
    const tournois = F.map(t => { const [[v], [f], d, q] = t.podium; return '<div class="cl-c"><h3>' + h(t.nom) + '</h3><p class="cl-m">Tournoi terminé le ' + le(t.fin) + ", " + pl(t.n, "joueur") + ".</p>" + podium([[v, "Vainqueur"], [f, "Finaliste"]].concat(q ? [[d[0], "Troisième"]] : []), x => x, 1) + (!q && d.length ? "<p>" + (d.length > 1 ? "Demi-finalistes : " : "Demi-finaliste : ") + d.map(i => h(nom(i))).join(" et ") + ".</p>" : "") + "</div>"; }).join("");
    return '<div class="' + (echelle && tournois ? "cl-g2" : "cl-pile") + '">' + echelle + (tournois && '<div class="cl-pile">' + tournois + "</div>") + "</div>";
  };
  const VUES = [["general", "Général", general], ["ensemble", "Vue d'ensemble", ensemble], ["disciplines", "Disciplines", disciplines], ["badges", "Badges et médailles", badges]], COMP = ["competitions", "Compétitions", competitions];

  /* ---------- Affichage ---------- */
  const repere = e => { const x = e && e.closest && e.closest("[data-cv],[data-cb],[data-cd],[data-ct],[data-cg],[data-n],summary"); if (!x || !pan.contains(x)) return ""; if (x.matches("summary")) return '[data-cle="' + x.parentElement.dataset.cle + '"]>summary'; for (const a of ["cv", "cb", "cd", "ct", "cg", "n"]) if (x.dataset[a] !== undefined) return "[data-" + a + '="' + x.dataset[a] + '"]'; return ""; };
  function dessiner(alerte) {
    lire(); const c0 = duels(), V = c0.E.length || c0.F.length ? VUES.concat([COMP]) : VUES; if (!V.some(x => x[0] === vue)) vue = "general"; // plus rien à montrer : retour au général
    const html = ((alerte || "") + '<div class="cla"><nav class="cl-ch cl-nav" aria-label="Classements de l\'arcade">' + V.map(([k, t]) => '<button type="button" data-cv="' + k + '"' + (k === vue ? ' aria-current="true"' : "") + ">" + t + '</button>').join("") + '</nav><div class="cl-vue">' + V.find(x => x[0] === vue)[2]() + '</div></div><p class="arc-p arc-l">Le concours de Noël garde son propre palmarès, inchangé : <a href="#vote">Palmarès 2026</a>.</p>').replace(/ ([:;?])/g, "\u00a0$1"); // pas de deux-points seul en début de ligne
    if (html === dernier && pan.querySelector(".cla")) return; dernier = html;
    const f = repere(document.activeElement), X = [...pan.querySelectorAll(".cl-ch")].map(e => e.scrollLeft); pan.innerHTML = html; if (window.PharmacoArbre) PharmacoArbre.poser(pan);
    const N = [...pan.querySelectorAll(".cl-ch")]; N.forEach((e, i) => { e.scrollLeft = X[i] || 0; const a = e.querySelector("[aria-current],[aria-pressed=true]"); if (a && (a.offsetLeft - e.offsetLeft < e.scrollLeft || a.offsetLeft - e.offsetLeft + a.offsetWidth > e.scrollLeft + e.clientWidth)) e.scrollLeft = a.offsetLeft - e.offsetLeft - 40; });
    const c = f && pan.querySelector(f); if (c) c.focus({ preventScroll: true });
  }
  // Un choix redessine sans l'alerte : la relecture suivante du module la repose si le serveur ne répond toujours pas.
  pan.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || !K || !pan.contains(b)) return; const y = b.dataset, garde = pan.querySelector(".cla").previousElementSibling; let bas = "";
    if (y.cv) { vue = y.cv; ouverts.clear(); } else if (y.cb) { borne = y.cb; bas = "#cl-borne"; } else if (y.cd) { dis = +y.cd; ouverts.clear(); } else if (y.ct) { tri = +y.ct; ouverts.clear(); } else if (y.cg) { bad = +y.cg; bas = "#cl-badge"; } else return;
    dessiner(garde ? garde.outerHTML : ""); const c = bas && pan.querySelector(bas); if (c && innerWidth < 860) c.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  });
  pan.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.cle; if (k) { e.target.open ? ouverts.add(k) : ouverts.delete(k); dernier = ""; } }, true);
  addEventListener("pm-competitions", () => { const c = K && !pan.hidden && pan.querySelector(".cla"), a = c && c.previousElementSibling; if (c) dessiner(a ? a.outerHTML : ""); });
  return { dessiner };
};
// Couleur des disciplines, dans l'ordre de scores.classements().q ([[nom, [bornes]]]) : lue aussi par module.js.
window.PharmacoClassements.couleurs = ["#7FC8E8", "#7FE3D8", "#EC7739", "#F2A7C3", "#ECD567", "#B9A6F0"];
