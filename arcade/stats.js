/* Statistiques de la salle d'arcade : le mur de bornes (demande du pharmacien, 23 décembre ; proposition C d'une maquette, puis, le 24,
   dessin et ergonomie repris et rubriques à déplier). Chargé à la demande par la salle, en plein écran : une borne jouée s'allume, une lampe par niveau
   atteint (dix au plus), brevet, total du grand chelem ; toucher une borne déplie son relevé juste sous sa rangée (record, échelle des brevets, vingt
   dernières parties, exploits propres au jeu, progression, tableau) ; trois tiroirs d'ensemble au-dessus du mur (brevets à portée, temps, records). Chaque joueur n'y voit que ses chiffres ; seul repère commun, le cinquième score du
   tableau, sans initiales. Lecture seule : aucune écriture, aucun appel serveur d'ici.

   PharmacoArcadeStats.ouvrir({ scores, jeux, jouer, fermer })
     scores : stats() et table(jeu) de jeux-carrousel.js ; joueur() ; statsServeur(), facultatif : promesse des mêmes statistiques sur tous les appareils
              du joueur, ou null. Les deux sources ne s'additionnent jamais.
     historique(), facultatif, lu après statsServeur : { lundi: [total au grand chelem, parties] }, la progression semaine par semaine.
     jeux   : PharmacoArcadeJeux (n, t, d, et st, facultatif : [{ cle, nom, max? }]) ; jouer(nom) lance la borne ; fermer() rend la main à la salle. */
window.PharmacoArcadeStats = (() => {
  const POINTS = 10, BREVETS = [[8, "d'or", "or", "or"], [5, "d'argent", "ar", "argent"], [3, "de bronze", "br", "bronze"]]; // recopiés de salle.js : à garder accordés
  const MOYENNE = 5, COMPARE = 10; // parties finies avant d'afficher une moyenne, puis de comparer les cinq dernières aux cinq d'avant
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), nb = x => Math.max(0, Number(x) || 0), fr = x => Math.round(x).toLocaleString("fr-FR");
  const plur = (n, un, des) => fr(n) + " " + (n > 1 ? des || un + "s" : un), moy = L => L.reduce((a, b) => a + b, 0) / L.length, rond = x => fr(Math.round(x / 10) * 10);
  const duree = s => { const m = Math.round(s / 60); return s < 60 ? Math.round(s) + " s" : m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };
  const brevet = n => BREVETS.find(b => n >= b[0]), sym = g => '<svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + (g.d || "") + "</svg>";
  const medaille = b => '<svg class="md ' + b[2] + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 1h4l1 7H9zM17 1h-4l-1 7h3z" fill="#EC7739"/><circle cx="12" cy="15" r="7.500"/><path d="M12 10.700l1.300 2.700 3 .4-2.200 2 .6 2.900-2.700-1.500-2.700 1.500.6-2.900-2.200-2 3-.4z" fill="#FFFBF2" stroke="none"/></svg>';
  // Médailles des niveaux réussis (demande du pharmacien, 24 décembre) : la qualité, quand le brevet dit jusqu'où on est allé. Seuils, clés et dessin (disque sans ruban) recopiés de MD et disque dans salle.js.
  const MD = [["Platine", "pl", "mpl"], ["Or", "or", "mor"], ["Argent", "ar", "mar"], ["Bronze", "br", "mbr"]];
  const disque = m => '<svg class="md dq ' + m[1] + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500"/><circle cx="12" cy="12" r="7.500" fill="none" stroke-width="1.200" opacity=".6"/><path d="M12 6.800l1.600 3.300 3.600.5-2.600 2.500.6 3.600-3.200-1.700-3.200 1.700.6-3.600-2.600-2.500 3.600-.5z" fill="#FFFBF2" stroke="none"/></svg>';
  const compte = (x, m) => Array.isArray(x.k[m[2]]) ? nb(x.k[m[2]][0]) : 0, qualite = x => MD.find(m => compte(x, m)); // aucune des quatre clés : parties d'avant les médailles ou aucun niveau réussi, rien n'est affiché
  const iridium = x => (x.n >= 10 ? 1 : 0); // cinquième médaille : une par borne menée jusqu'au niveau 10, comme au Palmarès (choix du pharmacien, 31 décembre)
  const medailles = (X, titre) => X.some(x => qualite(x) || iridium(x)) ? '<div class="as-md" role="group" aria-label="' + titre + '"><p aria-hidden="true">Médailles</p>' + [["Iridium", "ir"]].concat(MD).map(m => { const n = X.reduce((t, x) => t + (m[2] ? compte(x, m) : iridium(x)), 0); return '<span class="' + m[1] + (n ? "" : " nul") + '">' + disque(m) + "<b>" + fr(n) + "</b> " + m[0] + "</span>"; }).join("") + "</div>" : "";
  // Une borne n'est « allumée » qu'avec une partie finie ; toute valeur abîmée est lue comme zéro.
  const propre = (S, jeux) => { const o = {}; for (const g of jeux) { const x = S && S[g.n]; if (!x || !nb(x.p)) continue; o[g.n] = { p: nb(x.p), t: nb(x.t), b: nb(x.b), n: nb(x.n), s: nb(x.s), d: (Array.isArray(x.d) ? x.d : []).map(nb).slice(-20), e: (Array.isArray(x.e) ? x.e : []).map(nb).slice(0, POINTS), k: x.k || {} }; } return o; };
  const feuille = () => document.querySelector("link[data-as]") ? Promise.resolve() : new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "arcade/stats.css"; l.dataset.as = ""; l.onload = l.onerror = ok; document.head.append(l); });
  const TEINTES = ["#EC7739", "#ECD567", "#E5B4D9", "#7FC8E8", "#B9A6F0"]; // celles de l'anneau (salle.js)
  const case_ = (nom, val, note) => "<div><dt>" + nom + "</dt><dd>" + val + (note ? "<small>" + note + "</small>" : "") + "</dd></div>";
  const tiroir = (P, k, titre, corps) => '<details class="as-t" data-k="' + k + '"' + (P.has(k) ? " open" : "") + "><summary>" + titre + "</summary><div>" + corps + "</div></details>";
  let ouvert = null;

  /* ---------- Le relevé d'une borne ---------- */
  const graphe = x => {
    if (x.d.length < 2) return '<p class="as-n">Le graphique de vos parties commence à la deuxième.</p>';
    const haut = Math.max(x.b, ...x.d, 1), rec = x.d.lastIndexOf(x.b);
    return '<figure class="as-g" tabindex="0" role="group" aria-label="Scores de vos ' + x.d.length + ' dernières parties, flèches pour les parcourir"><div class="as-pl"><span><em>Record : ' + fr(x.b) + "</em></span>" + x.d.map((v, i) => '<i data-i="' + i + '" data-v="' + v + '"' + (i === rec ? ' class="rec"' : "") + '><b style="height:' + (v / haut * 100).toFixed(1) + '%"></b></i>').join("") + "</div><figcaption>" + (x.p > x.d.length ? "Les " + x.d.length + " dernières parties" : "Vos " + x.d.length + " parties") + ', la plus récente à droite</figcaption><output>Touchez une colonne pour lire son score.</output></figure>';
  };
  // Cinq parties contre cinq : un commentaire seulement si presque tous les scores récents dépassent les précédents (23 paires sur 25), sinon l'écart peut tenir au hasard.
  const allure = x => {
    if (x.p < COMPARE || x.d.length < COMPARE) return "<p>Encore " + plur(COMPARE - Math.min(x.p, x.d.length), "partie") + " et vos cinq dernières seront comparées aux cinq d'avant. Plus tôt, l'écart ne voudrait rien dire.</p>";
    const A = x.d.slice(-5), B = x.d.slice(-10, -5), mieux = A.reduce((t, a) => t + B.filter(b => a > b).length, 0);
    return '<dl class="as-dl">' + case_("Cinq dernières parties", rond(moy(A)), "points en moyenne") + case_("Les cinq d'avant", rond(moy(B)), "points en moyenne") + "</dl><p>" + (mieux >= 23 ? "Nette montée en charge !" : "D'une partie à l'autre, les scores varient : rien à conclure de cet écart.") + "</p>";
  };
  // Colonnes à valeur écrite : progression par semaine, niveaux où finissent les parties. L = [étiquette, valeur, mise en avant].
  const colonnes = L => { const max = Math.max(1, ...L.map(y => y[1])); return '<div class="as-co2" aria-hidden="true">' + L.map(([l, v, on]) => "<div" + (on ? ' class="on"' : "") + "><b>" + fr(v) + '</b><i style="height:' + Math.round(88 * v / max) + 'px"></i>' + l + "</div>").join("") + "</div>"; };
  // Niveau de fin de chaque partie : la régularité, quand le record dit le meilleur jour. La dernière case compte le niveau 10 et au-delà.
  const fins = x => {
    const T = x.e.reduce((a, b) => a + b, 0); if (T < 3) return '<p class="as-n">Le graphique commence à la troisième partie.</p>';
    const L = x.e.slice(0, x.e.reduce((h, v, i) => (v ? i : h), 0) + 1), m = Math.max(...L), I = L.map((v, i) => (v === m ? i : -1)).filter(i => i >= 0), dit = i => (i === POINTS - 1 ? POINTS + " ou plus" : i + 1);
    return colonnes(L.map((v, i) => [i === POINTS - 1 ? POINTS + "+" : i + 1, v, v === m])) + "<p>" + (I.length === 1 ? "Elles finissent le plus souvent au niveau " + dit(I[0]) + " : " + fr(m) + " sur " + fr(T) + "." : "Aucun niveau ne se détache pour l'instant, sur " + fr(T) + " parties.") + '</p><p class="as-n">Parties arrêtées par choix comprises.</p>';
  };
  const lundi = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 7 * n); return x.toISOString().slice(0, 10); };
  // Total au grand chelem à la fin de chaque semaine, huit au plus ; une semaine sans partie garde le total d'avant.
  const progression = H => {
    const C = Object.keys(H || {}).filter(c => /^\d{4}-\d\d-\d\d$/.test(c) && Array.isArray(H[c])).sort(); if (!C.length) return "";
    const T = [], fin = C[C.length - 1]; let av = 0; for (let c = C[0]; c <= fin; c = lundi(c, 1)) { if (H[c]) av = nb(H[c][0]); T.push([c, av, H[c] ? nb(H[c][1]) : 0]); }
    const V = T.slice(-8), d = T[T.length - 1], a = T[T.length - 2], jour = c => Number(c.slice(8)) + "/" + Number(c.slice(5, 7));
    return '<section class="as-prog"><h2>Votre progression par semaine</h2>' + (a ? colonnes(V.map((x, i) => [jour(x[0]), x[1], i === V.length - 1])) + '<p class="as-n">Points au grand chelem, semaine du lundi.</p>' : "<p>Le graphique commence à votre deuxième semaine de jeu.</p>") + "<p>Semaine du " + jour(d[0]) + " : <b>" + (d[1] - (a ? a[1] : 0) ? "+ " + plur(d[1] - (a ? a[1] : 0), "point") : "pas de nouveau point") + "</b>, " + plur(d[2], "partie") + ".</p></section>";
  };
  const exploits = (g, x) => Array.isArray(g.st) && g.st.length ? '<dl class="as-dl">' + g.st.map(({ cle, nom, max }) => { const [som, haut] = Array.isArray(x.k[cle]) ? x.k[cle].map(nb) : [0, 0]; return case_(h(nom), fr(max ? haut : som), !max && som && x.p > 1 ? fr(haut) + " au plus en une partie" : ""); }).join("") + "</dl>" : '<p class="as-n">Cette borne ne compte pas d\'exploits particuliers : score, niveau et temps seulement.</p>';
  const seuil = (scores, g, x) => { const T = (scores.table && scores.table(g.n)) || [], v = T.length >= 5 ? nb(T[4][1]) : 0; return !v ? "<p>Il reste de la place au tableau de cette borne : un bon score suffit pour y inscrire vos initiales.</p>" : "<p>" + (x.b > v ? "Votre record dépasse le cinquième score de cette borne (" + fr(v) + ") : il a le niveau des cinq affichés à son écran." : "Pour entrer dans les cinq scores affichés à l'écran de cette borne : plus de <b>" + fr(v) + "</b> points.") + "</p>"; };
  const suivant = n => [...BREVETS].reverse().find(q => n < q[0]);
  const echelle = n => '<div class="as-ec" aria-hidden="true">' + Array.from({ length: POINTS }, (_, i) => { const b = BREVETS.find(q => q[0] === i + 1); return '<i class="' + (i < n ? "a" : "") + '">' + (b ? medaille(b) : "") + "<b>" + (i + 1) + "</b></i>"; }).join("") + "</div>";
  const releve = (o, g, x, P) => {
    const tete = '<div class="as-rh"><h2>' + h(g.t) + '</h2><button type="button" class="as-x" data-clore aria-label="Replier le relevé">✕</button></div>', go = t => '<button type="button" class="as-go" data-go="' + g.n + '">' + t + "</button>";
    if (!x) return tete + "<p>Aucune partie finie ici pour l'instant. La première allumera la borne.</p>" + go("Jouer");
    const b = brevet(x.n), s = suivant(x.n);
    return tete + '<div class="as-co"><div><dl class="as-dl as-un">' + case_("Votre record", fr(x.b)) + case_("Meilleur niveau", fr(x.n)) + case_("Parties finies", fr(x.p)) + case_("Temps de jeu", duree(x.t)) + "</dl>" + medailles([x], "Vos médailles sur cette borne") + echelle(x.n) + "<p>" + (b ? "Brevet " + b[1] + " obtenu. " : "") + (s ? "Prochain : brevet " + s[1] + " au niveau " + s[0] + "." : x.n < POINTS ? "Encore " + plur(POINTS - x.n, "point") + " de grand chelem à prendre ici." : "Les dix points de cette borne sont acquis.") + "</p>" + go(x.n < POINTS ? "Viser le niveau " + (x.n + 1) : "Battre ce record") + "</div><div>" +
      tiroir(P, "parties", "Vos dernières parties", graphe(x)) + tiroir(P, "fins", "Où finissent vos parties", fins(x)) + tiroir(P, "exploits", "Vos exploits", exploits(g, x)) + tiroir(P, "allure", "Votre progression", (x.p >= MOYENNE ? "<p>Score moyen, toutes parties : <b>" + rond(x.s / x.p) + "</b>.</p>" : "") + allure(x)) + tiroir(P, "tableau", "Entrer au tableau", seuil(o.scores, g, x)) + "</div></div>";
  };

  /* ---------- Les tiroirs d'ensemble ---------- */
  const barres = (L, val, dit) => { const max = Math.max(1, ...L.map(val)); return '<ul class="as-ba">' + [...L].sort((a, b) => val(b) - val(a)).map(y => '<li><button type="button" data-va="' + y.g.n + '"><span>' + h(y.g.t) + "</span><b>" + dit(val(y)) + '</b><i style="width:' + (val(y) / max * 100).toFixed(1) + '%"></i></button></li>').join("") + "</ul>"; };
  const ensemble = (o, S, P) => {
    const L = o.jeux.filter(g => S[g.n]).map(g => ({ g, x: S[g.n] })); if (!L.length) return "";
    const pres = L.map(y => ({ g: y.g, s: suivant(y.x.n), n: y.x.n })).filter(y => y.s && y.s[0] - y.n <= 2).sort((a, b) => a.s[0] - a.n - b.s[0] + b.n || b.s[0] - a.s[0]).slice(0, 6);
    return '<div class="as-ti">' + tiroir(P, "pres", "Brevets à portée", pres.length ? '<ul class="as-ba as-pr">' + pres.map(y => '<li><button type="button" data-va="' + y.g.n + '">' + medaille(y.s) + "<span>" + h(y.g.t) + "<b>encore " + plur(y.s[0] - y.n, "niveau", "niveaux") + "</b></span></button></li>").join("") + "</ul>" : "<p>Aucun brevet à moins de deux niveaux pour l'instant.</p>") +
      tiroir(P, "temps", "Temps par borne", barres(L, y => y.x.t, duree)) + tiroir(P, "records", "Records par borne", "<p class=\"as-n\">Même barème sur toutes les bornes.</p>" + barres(L, y => y.x.b, fr)) + "</div>";
  };

  /* ---------- Le mur ---------- */
  const mur = (o, S, filtre, source, P, H) => {
    const X = o.jeux.map(g => S[g.n]).filter(Boolean), som = f => X.reduce((t, x) => t + f(x), 0), vus = o.jeux.filter(g => filtre === "tout" || (filtre === "on") === !!S[g.n]), B = BREVETS.map(b => [b, X.filter(x => brevet(x.n) === b).length]).filter(b => b[1]), total = som(x => Math.min(POINTS, x.n)), sur = POINTS * o.jeux.length;
    const borne = g => { const x = S[g.n], b = x && brevet(x.n), m = x && qualite(x); return '<li style="--k:' + TEINTES[o.jeux.indexOf(g) % 5] + '"><button type="button" class="as-b' + (x ? "" : " et") + '" data-b="' + g.n + '" aria-expanded="false"><span class="as-f">' + h(g.t) + '</span><span class="as-e">' + (x ? '<img src="arcade/ecrans/' + g.n + '.webp" alt="" loading="lazy">' : sym(g)) + (b ? medaille(b) : "") + '</span><span class="as-pu"></span><span class="as-la" aria-hidden="true">' + Array.from({ length: POINTS }, (_, i) => "<i" + (x && i < x.n ? ' class="a"' : "") + "></i>").join("") + '</span><span class="as-v">' + (x ? "<b>" + fr(x.b) + "</b>Niveau " + x.n + (b ? '<span class="as-vh">, brevet ' + b[1] + "</span>" : "") + (m ? '<span class="as-q ' + m[1] + '">' + disque(m) + '<span class="as-vh">, meilleure médaille : </span>' + m[0] + "</span>" : "") : "À essayer") + "</span></button></li>"; };
    return '<header><h1 id="as-t1" tabindex="-1" autofocus>Mes statistiques</h1><button type="button" class="as-x" data-fin aria-label="Retour à la salle">✕</button></header><div class="as-w">' +
      '<div class="as-tot"><div class="as-gc"><p><b>' + fr(total) + "</b> <span>sur " + sur + " au grand chelem</span></p>" + '<div class="as-ja" aria-hidden="true"><i style="width:' + total / sur * 100 + '%"></i></div>' + (B.length ? '<p class="as-br">Brevets ' + B.map(([b, n]) => "<span>" + medaille(b) + n + " " + b[3] + "</span>").join("") + "</p>" : "") + "</div>" + (X.length ? '<dl class="as-dl">' + case_(X.length > 1 ? "Bornes allumées" : "Borne allumée", X.length + "<em> sur " + o.jeux.length + "</em>") + case_("Parties finies", fr(som(x => x.p))) + case_("Temps de jeu", duree(som(x => x.t))) + "</dl>" : "") + medailles(X, "Toutes vos médailles") + "</div>" + progression(H) + ensemble(o, S, P) +
      "<p>" + (X.length ? "Une lampe par niveau atteint, dix au plus. Touchez une borne pour déplier son relevé." : "Toute la salle est à allumer : finissez une partie sur une borne, elle s'éclaire et garde votre record.") + '</p><div class="as-fi" role="group" aria-label="Bornes affichées">' + [["tout", "Toutes", o.jeux.length], ["on", "Allumées", X.length], ["off", "Éteintes", o.jeux.length - X.length]].map(([k, t, n]) => '<button type="button" data-f="' + k + '" aria-pressed="' + (k === filtre) + '">' + t + " <small>" + n + "</small></button>").join("") + "</div>" +
      (vus.length ? '<ul class="as-m">' + vus.map(borne).join("") + "</ul>" : "<p>" + (filtre === "on" ? "Aucune borne allumée pour l'instant." : "Plus une seule borne éteinte : salle entièrement libérée !") + "</p>") +
      tiroir(P, "source", "D'où viennent ces chiffres", '<ul class="as-no"><li>' + source + "</li><li>Un point de grand chelem par niveau atteint, dix au plus par borne. Brevet de bronze au niveau 3, d'argent au 5, d'or au 8.</li><li>Une médaille par niveau réussi, à chaque partie, selon ses points : bronze, niveau réussi ; argent, 60 % d'un niveau parfait ; or, 80 % ; platine, 98 %. Le brevet dit le niveau atteint, la médaille avec quelle précision.</li><li>L'iridium, à part : pour une borne menée jusqu'au niveau 10. Elle ne se perd jamais et chacun peut la viser.</li><li>Seules les parties finies comptent, pas celles que vous quittez.</li><li>Le temps est celui des niveaux joués, sans les pauses entre deux niveaux.</li><li>Le jour de chaque partie n'est pas gardé : on connaît l'ordre de vos vingt dernières, pas leur date. Le serveur retient seulement le jour de votre dernière partie, vos meilleurs niveaux de cette semaine et de la précédente, pour le classement de la semaine, et, semaine par semaine, votre total au grand chelem et votre nombre de parties, pour votre progression.</li><li>Vos parties du concours de décembre n'y sont pas.</li></ul>") + '<p class="as-bas"><button type="button" class="as-go" data-fin>Retour à la salle</button></p></div>';
  };

  async function ouvrir(o) {
    if (ouvert) return; const E = ouvert = document.createElement("dialog"); E.className = "as"; E.setAttribute("aria-labelledby", "as-t1");
    await feuille(); const moi = o.scores.joueur && o.scores.joueur(), q = s => E.querySelector(s), calme = matchMedia("(prefers-reduced-motion:reduce)").matches, avant = document.documentElement.style.overflow;
    let S = propre(o.scores.stats(), o.jeux), filtre = "tout", vu = null, lance = null, colonnes = 0, H = null;
    let source = moi ? "Parties jouées sur cet appareil avec votre fiche : celles de vos autres appareils n'y sont pas." : "Vous n'êtes pas connecté : les parties de toutes les personnes qui ont joué sans fiche sur cet appareil sont comptées ensemble.";
    const P = new Set(innerWidth < 760 ? ["parties"] : ["parties", "exploits"]); // rubriques dépliées, retenues d'une borne à l'autre tant que la page est ouverte
    // Le relevé se glisse sous la rangée de sa borne, à toute largeur ; il change de place si le nombre de colonnes change.
    const placer = () => {
      const ul = q(".as-m"), r = q(".as-r"), b = vu && q('[data-b="' + vu + '"]'); if (!ul || !r || !b) return; const li = b.parentElement; r.remove();
      const rang = [...ul.children].filter(e => Math.abs(e.offsetTop - li.offsetTop) < 4); rang[rang.length - 1].after(r); r.style.setProperty("--x", li.offsetLeft + li.offsetWidth / 2 + "px"); colonnes = getComputedStyle(ul).gridTemplateColumns;
    };
    const replier = () => { const r = q(".as-r"); if (r) r.remove(); E.querySelectorAll('[aria-expanded="true"]').forEach(b => b.setAttribute("aria-expanded", "false")); vu = null; };
    const deplier = (n, monter) => {
      replier(); const b = q('[data-b="' + n + '"]'); if (!b) return; vu = n; b.setAttribute("aria-expanded", "true"); const g = o.jeux.find(y => y.n === n), r = document.createElement("li"); r.className = "as-r"; r.id = "as-rel"; r.innerHTML = '<div role="region" aria-label="Relevé : ' + h(g.t) + '">' + releve(o, g, S[n], P) + "</div>"; b.setAttribute("aria-controls", "as-rel"); q(".as-m").append(r); placer();
      if (monter) E.scrollBy({ top: b.getBoundingClientRect().top - q("header").offsetHeight - 10, behavior: calme ? "auto" : "smooth" });
    };
    const poser = () => { const y = E.scrollTop, n = vu; E.innerHTML = mur(o, S, filtre, source, P, H); vu = null; if (n) deplier(n); E.scrollTop = y; };
    const lire = (f, i) => { const I = [...f.querySelectorAll("[data-i]")]; i = Math.max(0, Math.min(I.length - 1, i)); I.forEach((e, k) => e.classList.toggle("on", k === i)); f.dataset.vu = i; const r = I.length - 1 - i; f.querySelector("output").textContent = (r ? "Il y a " + plur(r, "partie") : "Dernière partie") + " : " + fr(+I[i].dataset.v) + " points" + (I[i].classList.contains("rec") ? ", votre record" : ""); };
    const quitter = () => E.close();
    E.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const D = b.dataset;
      if (D.f) { filtre = D.f; replier(); poser(); q('[data-f="' + filtre + '"]').focus({ preventScroll: true }); }
      else if (D.b) D.b === vu ? replier() : deplier(D.b, true); else if (D.va) { filtre = "tout"; replier(); poser(); deplier(D.va, true); q('[data-b="' + D.va + '"]').focus({ preventScroll: true }); }
      else if (D.go) { lance = D.go; quitter(); } else if ("clore" in D) { const n = vu; replier(); q('[data-b="' + n + '"]').focus(); } else if ("fin" in D) quitter();
    });
    E.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? P.add(k) : P.delete(k); }, true);
    for (const t of ["pointerdown", "pointermove"]) E.addEventListener(t, e => { const i = e.target.closest("[data-i]"); if (i) lire(i.closest(".as-g"), +i.dataset.i); });
    E.addEventListener("keydown", e => { const f = e.target.closest(".as-g"), s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (f && s) { e.preventDefault(); lire(f, (f.dataset.vu === undefined ? f.querySelectorAll("[data-i]").length : +f.dataset.vu) + s); } });
    E.addEventListener("cancel", e => { if (vu) { e.preventDefault(); const n = vu; replier(); q('[data-b="' + n + '"]').focus(); } }); // Échap replie d'abord le relevé
    const tailles = new ResizeObserver(() => { const ul = q(".as-m"); if (vu && ul && getComputedStyle(ul).gridTemplateColumns !== colonnes) placer(); });
    E.addEventListener("close", () => { ouvert = null; tailles.disconnect(); removeEventListener("hashchange", quitter); E.remove(); document.documentElement.style.overflow = avant; lance ? o.jouer(lance) : o.fermer && o.fermer(); });
    addEventListener("hashchange", quitter); document.body.append(E); poser(); document.documentElement.style.overflow = "hidden"; E.showModal(); E.scrollTop = 0; tailles.observe(E);
    if (!moi || !o.scores.statsServeur) return;
    const j = await Promise.resolve().then(() => o.scores.statsServeur()).catch(() => null); if (!j || ouvert !== E) return;
    S = propre(j, o.jeux); H = o.scores.historique ? o.scores.historique() : null; source = "Parties jouées avec votre fiche, sur tous vos appareils."; poser();
  }
  return { ouvrir };
})();
