/* Page « Arcade » (demande du pharmacien, 30 décembre, d'après la maquette) : le module de la salle, chargé par jeux-carrousel.js à la première
   visite, à partir du 6 janvier 2027. Trois onglets : Jouer (deux entrées, les bornes classées et la borne rétro, puis la salle, salle.js),
   Palmarès (grand chelem, semaine, coupes, brigades, records des bornes) et Mes statistiques (stats.js, ouvert par-dessus la salle).
   Le palmarès du concours (page Palmarès) n'est ni lu ni changé. Lecture seule : aucune écriture d'ici.

   PharmacoArcadeModule(page, scores) : page, la section #arcade posée par jeux-carrousel.js ; scores, son lecteur (grand, championnat, brigades,
   semaine, table, initiales, commun, joueur, lire). La classe arc-pal sur la page masque la salle et la met au repos (absent, salle.js). */
window.PharmacoArcadeModule = function (page, scores) {
  "use strict";
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), fr = n => Number(n).toLocaleString("fr-FR"), dec = n => String(n).replace(".", ",");
  const JEUX = window.PharmacoArcadeJeux, SUR = 10 * JEUX.length, bornes = n => n + (n > 1 ? " bornes" : " borne"), image = n => "arcade/ecrans/" + n + ".webp";
  page.innerHTML = '<div class="arc-tete"><h2 class="sr">La salle d\'arcade</h2><div class="arc-ong"><div role="tablist" aria-label="La salle d\'arcade" style="display:contents"><button type="button" role="tab" id="arc-o-jouer" aria-controls="ja-salle" aria-selected="true">Jouer</button><button type="button" role="tab" id="arc-o-pal" aria-controls="arc-palmares" aria-selected="false" tabindex="-1">Palmarès</button></div><button type="button" id="arc-o-stats" aria-haspopup="dialog">Mes statistiques</button></div>'
    + '<div class="arc-deux"><button type="button" class="arc-a" aria-pressed="false"><img src="' + image("ski") + '" alt="" width="74" height="74"><span><b>Les bornes classées</b><small>' + JEUX.length + ' jeux, 13 coupes, un tableau pour toute l\'équipe</small></span></button><button type="button" class="arc-b" aria-pressed="false"><img src="' + image("noel2026") + '" alt="" width="74" height="74"><span><b>La borne rétro</b><small>Les 21 jeux du concours, dix niveaux chacun, hors classement</small></span></button></div></div>'
    + '<div id="arc-palmares" class="arc-pan" role="tabpanel" aria-labelledby="arc-o-pal" hidden></div>';
  const q = s => page.querySelector(s), tete = q(".arc-tete"), pan = q("#arc-palmares"), salle = window.PharmacoSalle(tete, scores), O = [...page.querySelectorAll(".arc-ong [role=tab]")];
  const S = q("#ja-salle"); S.setAttribute("role", "tabpanel"); S.setAttribute("aria-labelledby", "arc-o-jouer"); S.removeAttribute("aria-label");

  /* ---------- Les deux entrées ---------- */
  let derniere = "ski"; const A = q(".arc-a"), R = q(".arc-b");
  if (!salle.retro) q(".arc-deux").hidden = true;
  salle.suivre((n, retro) => { if (!retro) derniere = n; A.setAttribute("aria-pressed", String(!retro)); R.setAttribute("aria-pressed", String(retro)); });
  const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, versSalle = () => q("#ja-salle").scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" });
  A.onclick = () => { salle.aller(derniere, true); versSalle(); }; R.onclick = () => { salle.aller("noel2026", true); versSalle(); };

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
  const ini = i => h(i) + (moi(i) ? '<span class="sr"> (vous)</span>' : "");
  // Les cinq premiers, puis la ligne du joueur s'il est classé plus loin (le serveur envoie dix lignes).
  const barres = (L, val, max, dit) => "<ol>" + L.map((x, k) => [x, k]).filter(([x, k]) => k < 5 || moi(x[0])).map(([x, k]) => "<li" + moi(x[0]) + "><i>" + (k + 1) + "</i><b>" + ini(x[0]) + '</b><span class="ba" aria-hidden="true"><u style="width:' + Math.max(3, Math.round(100 * val(x) / Math.max(1, max))) + '%"></u></span><em>' + dit(x) + "</em></li>").join("") + "</ol>";
  function chelem() {
    const G = scores.grand(); if (!G.length) return vide("Personne au grand chelem pour l'instant : la première place est libre.");
    const m = k => (G[k] ? '<div class="m' + (k + 1) + '"' + (moi(G[k][0]) ? ' data-moi=""' : "") + '><i class="sr">Rang ' + (k + 1) + " : </i><b>" + ini(G[k][0]) + "</b><span>" + fr(G[k][1]) + " points</span><small>" + bornes(G[k][2]) + "</small></div>" : "<div></div>");
    return '<div class="pod">' + m(1) + m(0) + m(2) + "</div>" + (G.length > 3 ? "<ol>" + G.slice(3).map((x, k) => "<li" + moi(x[0]) + "><i>" + (k + 4) + "</i><b>" + ini(x[0]) + '</b><span class="ba" aria-hidden="true"><u style="width:' + Math.max(3, Math.round(100 * x[1] / G[0][1])) + '%"></u></span><em>' + fr(x[1]) + "</em></li>").join("") + "</ol>" : "");
  }
  function semaine() {
    const S = scores.semaine(); if (!S) return ""; const d = new Date(S.d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
    return "<h3>La semaine du " + d + "</h3><p>Même compte que le grand chelem, remis à zéro chaque lundi</p>" + (S.j.length ? barres(S.j, x => x[1], S.j[0][1], x => fr(x[1])) : vide("Aucune partie cette semaine.")) + (S.a && S.a.length ? '<p class="arc-p">Semaine passée : ' + S.a.map((x, k) => (k ? "" : "<b>") + h(x[0]) + (k ? "" : "</b>")).join(", ") + "</p>" : "");
  }
  const nomB = b => { const W = window.PharmacoParticipants, x = W && W.BRIGADES[b]; return x ? x.nom : "Brigade " + (b + 1); }, dessinB = b => { const W = window.PharmacoParticipants; try { return W && W.embleme(b, "arc-e") || ""; } catch (e) { return ""; } };
  function brigades() {
    const B = scores.brigades(), J = scores.joueur(), la = J && Number.isInteger(J.brigade) ? J.brigade : -1; if (!B.length) return "";
    return "<h3>Brigades à l'arcade</h3><p>Moyenne au grand chelem, par membre qui a joué</p>" + '<ol class="br">' + B.map((x, k) => "<li" + (x[0] === la ? ' class="moi"' : "") + "><i>" + (k + 1) + "</i>" + dessinB(x[0]) + "<b>" + h(nomB(x[0])) + (x[0] === la ? '<span class="sr"> (la vôtre)</span>' : "") + "<small>" + x[2] + (x[2] > 1 ? " joueurs" : " joueur") + "</small></b><em>" + dec(x[1]) + "</em></li>").join("") + "</ol>";
  }
  const records = () => '<div class="gr">' + JEUX.map(g => { const x = scores.table(g.n)[0]; return '<button type="button" data-n="' + g.n + '"' + (x && moi(x[0]) ? ' class="moi"' : "") + '><img src="' + image(g.n) + '" alt="" loading="lazy" width="46" height="46"><span>' + (x ? "<b>" + ini(x[0]) + " " + fr(x[1]) + "</b>" : '<b class="li">À prendre</b>') + g.t + "</span></button>"; }).join("") + "</div>";
  const coupes = () => { const C = scores.championnat(); return "<h3>Championnat des coupes</h3><p>Somme des meilleurs totaux sur les treize coupes</p>" + (C.length ? barres(C, x => x[1], C[0][1], x => fr(x[1])) : vide("Aucune coupe courue pour l'instant.")); };
  // Classements (arcade/classements.js, session statistiques) : facultatif. Sans ce fichier, ou si le serveur n'envoie pas k, le palmarès ci-dessous reste.
  let CL = null; try { CL = window.PharmacoClassements ? window.PharmacoClassements(pan, scores, { nomB, dessinB, semaine, coupes }) : null; } catch (e) { console.error(e); }
  const enCL = () => Boolean(CL && scores.commun() && scores.classements());
  function dessiner() {
    const ko = t => '<div class="arc-ko" role="status">' + t + '<div class="arc-bt"><button type="button" data-a="relire">Réessayer</button></div></div>', R = (t, p) => '<section class="rec"><h3>' + t + "</h3><p>" + p + "</p>" + records() + "</section></div>";
    // Serveur jamais joint : rien de l'équipe n'est affirmé (ni place libre, ni brigade absente), seuls restent les scores de l'appareil.
    if (!scores.commun()) { pan.innerHTML = ko("Le tableau de l'équipe ne répond pas. Vous pouvez jouer : les scores restent sur cet appareil.") + '<div class="arc-g">' + R("Les scores de cet appareil", "Touchez une borne pour voir le détail"); return; }
    const etat = scores.frais() ? "" : ko("Le tableau de l'équipe ne répond pas : voici le dernier relevé reçu."); if (enCL()) try { CL.dessiner(etat); return; } catch (e) { console.error(e); CL = null; } // un défaut des classements rend le palmarès simple
    pan.innerHTML = etat
      + '<div class="arc-g"><section class="nuit"><h3>Grand chelem</h3><p>Meilleur niveau sur chaque borne, ' + SUR + " points au plus</p>" + chelem() + "</section>"
      + '<section class="cl">' + coupes() + "</section>"
      + '<section class="cl">' + (semaine() || vide("Le classement de la semaine n'est pas disponible.")) + "</section>" + '<section class="cl">' + (brigades() || "<h3>Brigades à l'arcade</h3>" + vide("Aucune brigade n'a encore joué.")) + "</section>"
      + R("Les records, borne par borne", "Touchez une borne pour voir ses vingt meilleurs scores")
      + '<p class="arc-p arc-l">Le concours de Noël garde son propre palmarès, inchangé : <a href="#vote">Palmarès 2026</a>.</p>';
  }
  // Noms et emblèmes des brigades : ceux que le concours leur a donnés, lus une fois, avec le code du joueur connecté.
  let noms = null;
  const lireNoms = () => noms || (noms = (async () => {
    const A = window.PharmacoAcces, code = A && A.code && A.code(); if (!window.PharmacoParticipants) await new Promise((ok, ko) => { const e = document.createElement("script"); e.src = "participants.js"; e.onload = ok; e.onerror = ko; document.head.append(e); });
    if (!code) { noms = null; return; } const r = await fetch("/api/enigme", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) }), j = r.ok ? await r.json() : null; if (j && Array.isArray(j.brigades)) window.PharmacoParticipants.maj(j.brigades);
  })().catch(() => { noms = null; }));
  const redessiner = () => { if (pan.hidden) return; if (enCL()) { dessiner(); return; } // les classements gardent eux-mêmes foyer et lignes dépliées
    const y = scrollY, f = pan.contains(document.activeElement) && document.activeElement.dataset, s = f && (f.n ? '[data-n="' + f.n + '"]' : f.a ? '[data-a="' + f.a + '"]' : ""); dessiner(); if (s && pan.querySelector(s)) pan.querySelector(s).focus({ preventScroll: true }); scrollTo({ top: y, behavior: "instant" }); };
  async function palmares(encore) { if (!encore) dessiner(); await scores.lire().catch(() => {}); redessiner(); if (scores.brigades().length) { await lireNoms(); redessiner(); } }
  const niveaux = () => scores.niveaux().then(() => { salle.rafraichir(); redessiner(); }, () => {}); niveaux(); // parties jouées sur un autre appareil : compteur et brevets de la salle
  addEventListener("pharmaco-joueur", () => { noms = null; niveaux(); if (!pan.hidden && !page.hidden) palmares(); });

  // Les vingt scores d'une borne, dans une fenêtre du navigateur (Échap la ferme).
  const D = document.createElement("dialog"); D.className = "arc-d"; page.append(D);
  D.addEventListener("click", e => { if (e.target === D) D.close(); });
  pan.addEventListener("click", e => {
    const re = e.target.closest('[data-a="relire"]'); if (re) { re.textContent = "Lecture…"; re.setAttribute("aria-disabled", "true"); palmares(true).then(niveaux); return; }
    const b = e.target.closest("button[data-n]"); if (!b) return; const g = JEUX.find(x => x.n === b.dataset.n), T = scores.table(g.n);
    D.setAttribute("aria-label", "Meilleurs scores : " + g.t);
    D.innerHTML = '<h3>' + g.t + "</h3>" + (T.length ? "<ol>" + T.map((x, k) => { const m = MED[4 - x[3]]; return "<li" + moi(x[0]) + "><i>" + (k + 1) + "</i><b>" + ini(x[0]) + "</b><small>niveau " + Number(x[2]) + (m ? ", " + m[0].toLowerCase() : "") + "</small><em>" + fr(x[1]) + "</em></li>"; }).join("") + "</ol>" : vide("Aucun score : le premier sera le bon.")) + '<div class="arc-bt"><button type="button" data-a="jouer">Jouer à cette borne</button><button type="button" data-a="fermer">Fermer</button></div>';
    D.querySelector('[data-a="fermer"]').onclick = () => D.close(); D.querySelector('[data-a="jouer"]').onclick = () => { D.close(); onglet(0, true); salle.aller(g.n); versSalle(); };
    D.showModal();
  });
  return { onglet };
};
