/* Page « Arcade » (demande du pharmacien, 30 décembre, d'après la maquette) : le module de la salle, chargé par jeux-carrousel.js à la première
   visite, à partir du 6 janvier 2027. Jouer (deux entrées, les bornes classées et la borne rétro, « Trouver une borne », le mode d'emploi, la salle, salle.js),
   Scores (classements.js s'il est là ; sinon grand chelem, semaine, coupes, records des bornes) et Mes statistiques (stats.js, ouvert par-dessus la salle).
   Le palmarès du concours (page Palmarès) n'est ni lu ni changé. Lecture seule : aucune écriture d'ici.

   PharmacoArcadeModule(page, scores) : page, la section #arcade posée par jeux-carrousel.js ; scores, son lecteur (grand, championnat,
   semaine, table, initiales, commun, joueur, lire). La classe arc-pal sur la page masque la salle et la met au repos (absent, salle.js). */
window.PharmacoArcadeModule = function (page, scores) {
  "use strict";
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), fr = n => Number(n).toLocaleString("fr-FR");
  const JEUX = window.PharmacoArcadeJeux, TOUS = window.PharmacoArcadeTous || JEUX, JOUR = window.PharmacoArcadeJour || "", LOTS = window.PharmacoArcadeLots || [], SUITE = JOUR ? LOTS.filter(x => x[0] > JOUR) : [], VITRINE = (JEUX.find(g => g.n === "ski") || JEUX[0]).n, SUR = 10 * JEUX.length, bornes = n => n + (n > 1 ? " bornes" : " borne"), clair = d => Number(d.slice(8)) + (d.slice(5, 7) === "01" ? " janvier" : "/" + d.slice(5, 7)), image = n => "arcade/ecrans/" + n + ".webp";
  page.innerHTML = '<div class="arc-tete"><h2 class="sr">La salle d\'arcade</h2><div class="arc-ong"><div role="tablist" aria-label="La salle d\'arcade" style="display:contents"><button type="button" role="tab" id="arc-o-jouer" aria-controls="ja-salle" aria-selected="true">Jouer</button><button type="button" role="tab" id="arc-o-pal" aria-controls="arc-palmares" aria-selected="false" tabindex="-1">Scores</button></div><button type="button" id="arc-o-stats" aria-haspopup="dialog">Mes statistiques</button></div>'
    + '<div class="arc-deux"><button type="button" class="arc-a" aria-pressed="false"><img src="' + image(VITRINE) + '" alt="" width="74" height="74"><span><b>Les bornes classées</b><small><span class="lg">' + (SUITE.length ? JEUX.length + ' bornes libérées sur ' + TOUS.length + ', un tableau pour toute l\'équipe' : JEUX.length + ' jeux, 13 coupes, un tableau pour toute l\'équipe') + '</span><span class="ct">' + JEUX.length + (SUITE.length ? ' sur ' + TOUS.length + ', tableau d\'équipe' : ' jeux, tableau d\'équipe') + '</span></small></span></button><button type="button" class="arc-b" aria-pressed="false"><img src="' + image("noel2026") + '" alt="" width="74" height="74"><span><b>La borne rétro</b><small><span class="lg">Les 21 jeux du concours, dix niveaux chacun, hors classement</span><span class="ct">Noël 2026, sans classement</span></small></span></button></div>'
    + '<button type="button" class="arc-tr arc-vc" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/></svg>Trouver une borne<small>' + JEUX.length + ' jeux</small></button>' + (SUITE.length ? '<button type="button" class="arc-tr arc-vc arc-ca" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.500V6M16 2.500V6"/></svg>Prochain lot : ' + clair(SUITE[0][0]) + '<small>' + bornes(SUITE[0][1].length) + '</small></button>' : '') + '</div>'
    + '<div id="arc-palmares" class="arc-pan" role="tabpanel" aria-labelledby="arc-o-pal" hidden></div>';
  const q = s => page.querySelector(s), tete = q(".arc-tete"), pan = q("#arc-palmares"), salle = window.PharmacoSalle(tete, scores), O = [...page.querySelectorAll(".arc-ong [role=tab]")];
  const S = q("#ja-salle"); S.setAttribute("role", "tabpanel"); S.setAttribute("aria-labelledby", "arc-o-jouer"); S.removeAttribute("aria-label");

  /* ---------- Tournois construits par l'administration (tournois.js) : rien tant qu'aucun n'est annoncé, rien non plus si le fichier manque ---------- */
  [["link", { rel: "stylesheet", href: "arcade/tournois.css" }], ["script", { src: "arcade/tournois.js", onload: () => window.PharmacoTournois(tete, salle, scores) }]].forEach(([t, o]) => document.head.append(Object.assign(document.createElement(t), o)));

  /* ---------- Les deux entrées ---------- */
  let derniere = VITRINE; const A = q(".arc-a"), R = q(".arc-b");
  if (!salle.retro) q(".arc-deux").hidden = true;
  salle.suivre((n, retro) => { if (!retro) derniere = n; A.setAttribute("aria-pressed", String(!retro)); R.setAttribute("aria-pressed", String(retro)); });
  const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, versSalle = () => q("#ja-salle").scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" });
  A.onclick = () => { salle.aller(derniere, true); versSalle(); }; R.onclick = () => { salle.aller("noel2026", true); versSalle(); };

  /* ---------- Mode d'emploi (choix du pharmacien, 31 décembre) : trois phrases à la première visite, ensuite repliées sous la salle ---------- */
  const EMPLOI = "<ol>" + ["Choisissez une borne et jouez autant que vous voulez : les niveaux durcissent.", "Un bon score ? Connectez-vous, signez de trois initiales : vous voilà au tableau de l'équipe.", "Chaque niveau atteint rapporte un point au grand chelem, dix au plus par borne."].map((x, k) => "<li><i aria-hidden=\"true\">" + (k + 1) + "</i><span>" + x + "</span></li>").join("") + "</ol>";
  const ranger = () => S.insertAdjacentHTML("afterend", '<details class="arc-em"><summary>L\'arcade, mode d\'emploi</summary>' + EMPLOI + "</details>");
  let vu = false; try { vu = localStorage.getItem("pm-arcade-emploi") === "vu"; } catch (e) {}
  if (vu) ranger(); else {
    tete.insertAdjacentHTML("beforeend", '<section class="arc-mo" aria-label="Mode d\'emploi"><h3>L\'arcade, mode d\'emploi</h3>' + EMPLOI + '<button type="button" class="arc-vj">C\'est parti</button></section>');
    q(".arc-mo button").onclick = () => { try { localStorage.setItem("pm-arcade-emploi", "vu"); } catch (e) {} q(".arc-mo").remove(); ranger(); q("#ja-jouer").focus({ preventScroll: true }); versSalle(); };
  }

  /* ---------- Trouver une borne : recherche, disciplines du serveur (celles des classements), « Jamais jouées » ---------- */
  // Mots qu'on taperait pour un jeu et que ni son titre ni sa phrase ne contiennent ; un jeu ajouté sans ligne ici se trouve par son titre.
  const MOTS = { bowling: "quilles boule", flipper: "bille pinball", tennis: "raquette balle", labyrinthe: "maze fantômes", basket: "ballon panier", penalty: "football foot but gardien ballon", volley: "ballon volleyball", haies: "course saut", etageres: "échelles plateforme", pastilles: "bombes explosion", twirling: "bâton danse rythme", tour: "empiler équilibre", seringue: "parcours obstacles", minigolf: "golf balle trou", halterophilie: "haltères poids musculation", handball: "ballon but", velo: "cyclisme course", biathlon: "ski tir carabine neige", natation: "piscine nager crawl", tir: "vaisseau espace microbes", badminton: "raquette volant", plongeon: "piscine tremplin saut", athletisme: "stade course saut lancer", blisters: "casse-briques balle raquette", gelule: "tube corps", chariots: "course karting voiture", ski: "neige slalom", kayak: "canoë rivière eau", sautski: "saut à ski neige", bobsleigh: "luge glace", surf: "vagues mer eau", escalade: "grimper mur", curling: "glace pierre balai", caisses: "puzzle blocs rangement", boxe: "combat gants", serpent: "snake", duel: "combat baston", gym: "gymnastique agrès", judo: "combat arts martiaux", escrime: "épée combat", arc: "tir cible flèches", rugby: "ballon mêlée", patinage: "patins vitesse", voile: "bateau mer vent", hockey: "glace palet patins", aviron: "bateau rame eau", pharmadoku: "logique sudoku enquête casse-tête réflexion" };
  const net = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " "), LI = document.createElement("dialog");
  LI.className = "arc-d arc-tl"; LI.setAttribute("aria-labelledby", "arc-lt"); page.append(LI); let choix = "";
  LI.innerHTML = '<div class="arc-lh"><h3 id="arc-lt">Trouver une borne</h3><button type="button" class="arc-vv" aria-label="Fermer">✕</button></div><input type="search" aria-label="Chercher une borne" placeholder="Un jeu, un sport, un mot : ski, puzzle…" autocomplete="off" enterkeyhint="search"><div class="arc-lf" role="group" aria-label="Filtrer les bornes"></div><p class="arc-ln" role="status"></p><ul></ul>';
  const lq = s => LI.querySelector(s), champ = lq("input"), familles = () => { const C = window.PharmacoClassements && window.PharmacoClassements.couleurs || []; return scores.disciplines().map(([nom, B], i) => ({ nom, B, k: /^#[0-9A-F]{6}$/i.test(C[i]) ? C[i] : "#B9A6F0" })).filter(f => f.B.length); }; // une discipline sans borne libérée attend son lot
  function lister() {
    const F = familles(), de = n => F.find(f => f.B.includes(n)), jamais = JEUX.filter(g => !scores.niveau(g.n)), M = net(champ.value).split(" ").filter(Boolean);
    const L = JEUX.filter(g => (!choix || (choix === "jamais" ? jamais.includes(g) : (de(g.n) || {}).nom === choix)) && (t => M.every(m => t.includes(" " + m)))(" " + net([g.t, g.p, g.n, MOTS[g.n] || "", (de(g.n) || {}).nom || ""].join(" "))));
    const puce = (v, t, n, k) => '<button type="button" data-f="' + h(v) + '" aria-pressed="' + (choix === v) + '"' + (k ? ' style="--k:' + k + '"' : "") + ">" + h(t) + " " + n + "</button>";
    lq(".arc-lf").innerHTML = puce("", "Toutes", JEUX.length) + (jamais.length && jamais.length < JEUX.length ? puce("jamais", "Jamais jouées", jamais.length) : "") + F.map(f => puce(f.nom, f.nom, f.B.length, f.k)).join("");
    lq(".arc-ln").textContent = L.length ? bornes(L.length) + (L.length > 1 ? " : touchez-en une pour l'amener devant vous." : " : touchez-la pour l'amener devant vous.") : "Aucune borne à ce nom. Essayez un mot plus court, ou « Toutes ».";
    lq("ul").innerHTML = L.map(g => { const n = scores.niveau(g.n), f = de(g.n); return '<li><button type="button" data-n="' + g.n + '"' + (f ? ' style="--k:' + f.k + '"' : "") + '><img src="' + image(g.n) + '" alt="" loading="lazy" width="46" height="46"><span><b>' + g.t + "</b>" + (n ? "Niveau " + n : "Jamais jouée").replace(/ /g, "\u00a0") + "</span></button></li>"; }).join("");
  }
  q(".arc-tr").onclick = () => { champ.value = ""; choix = ""; lister(); LI.showModal(); lq("ul").scrollTop = 0; if (matchMedia("(hover:hover)").matches) champ.focus(); };
  champ.addEventListener("input", () => { if (choix && champ.value.trim()) choix = ""; lister(); lq("ul").scrollTop = 0; }); // on cherche toujours dans toute la salle
  LI.addEventListener("close", () => { lq("ul").textContent = ""; });
  const amener = n => { LI.close(); salle.aller(n); versSalle(); q("#ja-jouer").focus({ preventScroll: true }); };
  champ.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const B = LI.querySelectorAll("li button"); if (B.length === 1) amener(B[0].dataset.n); else champ.blur(); });
  LI.addEventListener("click", e => {
    if (e.target === LI || e.target.closest(".arc-lh button")) return LI.close();
    const f = e.target.closest("[data-f]"), b = e.target.closest("[data-n]"); if (b) return amener(b.dataset.n); if (!f) return;
    choix = f.dataset.f; champ.value = ""; const x = lq(".arc-lf").scrollLeft; lister(); lq(".arc-lf").scrollLeft = x; lq("ul").scrollTop = 0; [...LI.querySelectorAll("[data-f]")].find(y => y.dataset.f === choix).focus({ preventScroll: true });
  });

  /* ---------- Calendrier des libérations : dates et nombre de bornes ; les titres ne sont dits qu'une fois le lot libéré ---------- */
  if (SUITE.length) {
    const CA = document.createElement("dialog"); CA.className = "arc-d arc-tl arc-cl"; CA.setAttribute("aria-labelledby", "arc-ct"); page.append(CA);
    CA.innerHTML = '<div class="arc-lh"><h3 id="arc-ct">Calendrier des libérations</h3><button type="button" class="arc-vv" aria-label="Fermer">✕</button></div><p class="arc-ln">Un nouveau lot tous les deux jours, à 0 h. Une coupe s\'ouvre dès que toutes ses épreuves sont libérées.</p><ol>' + LOTS.map(([d, B], i) => { const oui = d <= JOUR; return '<li class="' + (oui ? "oui" : d === SUITE[0][0] ? "ici" : "") + '"><b>' + clair(d) + "</b><span>" + (oui ? B.map(n => (TOUS.find(g => g.n === n) || {}).t).filter(Boolean).concat(i ? [] : ["la borne rétro"]).map(h).join(", ") : bornes(B.length) + (d === SUITE[0][0] ? " : le prochain lot" : " sous scellés")) + "</span></li>"; }).join("") + "</ol>";
    q(".arc-ca").onclick = () => { CA.showModal(); const li = CA.querySelector(".ici"), ol = CA.querySelector("ol"); ol.scrollTop = li.offsetTop - ol.offsetTop - ol.clientHeight / 2 + li.offsetHeight / 2; }; CA.addEventListener("click", e => { if (e.target === CA || e.target.closest("button")) CA.close(); });
  }

  /* ---------- Onglets ---------- */
  function onglet(k, foyer) {
    const pal = k === 1; O.forEach((b, i) => { const oui = i === (pal ? 1 : 0); b.setAttribute("aria-selected", String(oui)); b.tabIndex = oui ? 0 : -1; });
    pan.hidden = !pal; page.classList.toggle("arc-pal", pal); if (foyer) O[pal ? 1 : 0].focus({ preventScroll: true }); if (pal) palmares();
  }
  O[0].onclick = () => onglet(0); O[1].onclick = () => onglet(1); q("#arc-o-stats").onclick = () => { onglet(0); setTimeout(salle.statistiques, 0); };
  q(".arc-ong").addEventListener("keydown", e => { const i = O.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); O[(i + d + 2) % 2].focus(); });

  /* ---------- Palmarès ---------- */
  const MED = [["Platine", "pl"], ["Or", "or"], ["Argent", "ar"], ["Bronze", "br"]];
  const vide = t => '<p class="arc-v">' + t + "</p>", moi = i => i && i === scores.initiales() ? ' class="moi"' : "";
  const ini = i => (enCL() ? CL.qui(i) : h(i)) + (moi(i) ? '<span class="sr"> (vous)</span>' : "");
  // Les cinq premiers, puis la ligne du joueur s'il est classé plus loin (le serveur envoie dix lignes).
  const barres = (L, val, max, dit) => "<ol>" + L.map((x, k) => [x, k]).filter(([x, k]) => k < 5 || moi(x[0])).map(([x, k]) => "<li" + moi(x[0]) + "><i>" + (k + 1) + "</i><b>" + ini(x[0]) + '</b><span class="ba" aria-hidden="true"><u style="width:' + Math.max(3, Math.round(100 * val(x) / Math.max(1, max))) + '%"></u></span><em>' + dit(x) + "</em></li>").join("") + "</ol>";
  function chelem() {
    const G = scores.grand(); if (!G.length) return vide("Personne au grand chelem pour l'instant : la première place est libre.");
    const m = k => (G[k] ? '<div class="m' + (k + 1) + '"' + (moi(G[k][0]) ? ' data-moi=""' : "") + '><i class="sr">Rang ' + (k + 1) + " : </i><b>" + ini(G[k][0]) + "</b><span>" + fr(G[k][1]) + " points</span><small>" + bornes(G[k][2]) + "</small></div>" : "<div></div>");
    return '<div class="pod">' + m(1) + m(0) + m(2) + "</div>" + (G.length > 3 ? "<ol>" + G.slice(3).map((x, k) => "<li" + moi(x[0]) + "><i>" + (k + 4) + "</i><b>" + ini(x[0]) + '</b><span class="ba" aria-hidden="true"><u style="width:' + Math.max(3, Math.round(100 * x[1] / G[0][1])) + '%"></u></span><em>' + fr(x[1]) + "</em></li>").join("") + "</ol>" : "");
  }
  function semaine() {
    const S = scores.semaine(); if (!S) return ""; const d = new Date(S.d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
    return "<h3>La semaine du " + d + "</h3><p>Même compte que le grand chelem, remis à zéro chaque lundi</p>" + (S.j.length ? barres(S.j, x => x[1], S.j[0][1], x => fr(x[1])) : vide("Aucune partie cette semaine.")) + (S.a && S.a.length ? '<p class="arc-p">Semaine passée : ' + S.a.map((x, k) => (k ? "" : "<b>") + h(enCL() ? CL.nom(x[0]) : x[0]) + (k ? "" : "</b>")).join(", ") + "</p>" : "");
  }
  const records = () => '<div class="gr">' + JEUX.map(g => { const x = scores.table(g.n)[0]; return '<button type="button" data-n="' + g.n + '"' + (x && moi(x[0]) ? ' class="moi"' : "") + '><img src="' + image(g.n) + '" alt="" loading="lazy" width="46" height="46"><span>' + (x ? "<b>" + ini(x[0]) + " " + fr(x[1]) + "</b>" : '<b class="li">À prendre</b>') + g.t + "</span></button>"; }).join("") + "</div>";
  const coupes = () => { const C = scores.championnat(); return "<h3>Championnat des coupes</h3><p>Somme des meilleurs totaux sur les treize coupes</p>" + (C.length ? barres(C, x => x[1], C[0][1], x => fr(x[1])) : vide("Aucune coupe courue pour l'instant.")); };
  // Classements (arcade/classements.js, session statistiques) : facultatif. Sans ce fichier, ou sans joueur connecté (le serveur n'envoie alors pas k), le palmarès ci-dessous reste.
  let CL = null; try { CL = window.PharmacoClassements ? window.PharmacoClassements(pan, scores, { semaine, coupes }) : null; } catch (e) { console.error(e); }
  const enCL = () => Boolean(CL && scores.commun() && scores.classements());
  function dessiner() {
    const ko = t => '<div class="arc-ko" role="status">' + t + '<div class="arc-bt"><button type="button" data-a="relire">Réessayer</button></div></div>', R = (t, p) => '<section class="rec"><h3>' + t + "</h3><p>" + p + "</p>" + records() + "</section></div>";
    // Serveur jamais joint : rien de l'équipe n'est affirmé (aucune place libre annoncée), seuls restent les scores de l'appareil.
    if (!scores.commun()) { pan.innerHTML = ko("Le tableau de l'équipe ne répond pas. Vous pouvez jouer : les scores restent sur cet appareil.") + '<div class="arc-g">' + R("Les scores de cet appareil", "Touchez une borne pour voir le détail"); return; }
    const etat = scores.frais() ? "" : ko("Le tableau de l'équipe ne répond pas : voici le dernier relevé reçu."); if (enCL()) try { CL.dessiner(etat); return; } catch (e) { console.error(e); CL = null; } // un défaut des classements rend le palmarès simple
    pan.innerHTML = etat + (CL && !scores.joueur() ? '<div class="arc-ko arc-cx">Connectez-vous pour voir les disciplines, les médailles et les badges.<div class="arc-bt"><button type="button" data-a="connecter">Me connecter</button></div></div>' : "")
      + '<div class="arc-g"><section class="nuit"><h3>Grand chelem</h3><p>Meilleur niveau sur chaque borne, ' + SUR + " points au plus</p>" + chelem() + "</section>"
      + '<section class="cl">' + coupes() + "</section>"
      + '<section class="cl" style="grid-column:1/-1">' + (semaine() || vide("Le classement de la semaine n'est pas disponible.")) + "</section>"
      + R("Les records, borne par borne", "Touchez une borne pour voir ses vingt meilleurs scores")
      + '<p class="arc-p arc-l">Le concours de Noël garde son propre palmarès, inchangé : <a href="#vote">Palmarès 2026</a>.</p>';
  }
  const redessiner = () => { if (pan.hidden) return; if (enCL()) { dessiner(); return; } // les classements gardent eux-mêmes foyer et lignes dépliées
    const y = scrollY, f = pan.contains(document.activeElement) && document.activeElement.dataset, s = f && (f.n ? '[data-n="' + f.n + '"]' : f.a ? '[data-a="' + f.a + '"]' : ""); dessiner(); if (s && pan.querySelector(s)) pan.querySelector(s).focus({ preventScroll: true }); scrollTo({ top: y, behavior: "instant" }); };
  async function palmares(encore) { if (!encore) dessiner(); await scores.lire().catch(() => {}); redessiner(); }
  const niveaux = () => scores.niveaux().then(() => { salle.rafraichir(); redessiner(); }, () => {}); niveaux(); // parties jouées sur un autre appareil : compteur et brevets de la salle
  addEventListener("pharmaco-joueur", () => { niveaux(); if (!pan.hidden && !page.hidden) palmares(); });

  // Les vingt scores d'une borne, dans une fenêtre du navigateur (Échap la ferme).
  const D = document.createElement("dialog"); D.className = "arc-d"; LI.before(D);
  D.addEventListener("click", e => { if (e.target === D) D.close(); });
  pan.addEventListener("click", e => {
    const re = e.target.closest('[data-a="relire"]'); if (re) { re.textContent = "Lecture…"; re.setAttribute("aria-disabled", "true"); palmares(true).then(niveaux); return; }
    if (e.target.closest('[data-a="connecter"]')) { location.hash = "#pharmacomeeple"; return; }
    const b = e.target.closest("button[data-n]"); if (!b) return; const g = JEUX.find(x => x.n === b.dataset.n), T = scores.table(g.n);
    D.setAttribute("aria-label", "Meilleurs scores : " + g.t);
    D.innerHTML = '<h3>' + g.t + "</h3>" + (T.length ? "<ol>" + T.map((x, k) => { const m = MED[4 - x[3]]; return "<li" + moi(x[0]) + "><i>" + (k + 1) + "</i><b>" + ini(x[0]) + "</b><small>niveau " + Number(x[2]) + (m ? ", " + m[0].toLowerCase() : "") + "</small><em>" + fr(x[1]) + "</em></li>"; }).join("") + "</ol>" : vide("Aucun score : le premier sera le bon.")) + '<div class="arc-bt"><button type="button" data-a="jouer">Jouer à cette borne</button><button type="button" data-a="fermer">Fermer</button></div>';
    D.querySelector('[data-a="fermer"]').onclick = () => D.close(); D.querySelector('[data-a="jouer"]').onclick = () => { D.close(); onglet(0, true); salle.aller(g.n); versSalle(); };
    D.showModal();
  });
  return { onglet };
};
