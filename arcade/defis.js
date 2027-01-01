/* Défis entre deux joueurs et échelle permanente (demandes du pharmacien, 31 décembre), sous les tournois de l'onglet Jouer. Joueurs connectés seulement,
   en meeple et pseudo (arbre.js). Le serveur (api/_defis.js) tient les délais, les essais, les résultats et les rangs ; chacun joue quand il veut. Chargé par tournois.js,
   qui prête son serveur (demander) et son lanceur d'épreuves (jouer) : PharmacoDefis(tete, outils) rend { recevoir }, appelé à chaque lecture. */
window.PharmacoDefis = function (tete, outils) {
  "use strict";
  const { demander, jouer, partager, scores, jeu, image, h, fr, s, DIT, arbre } = outils, nm = i => h(arbre().nom(i));
  const boite = document.createElement("section"), D = document.createElement("dialog"); boite.className = "tn"; boite.hidden = true; boite.setAttribute("aria-label", "Défis et échelle"); tete.append(boite); D.className = "arc-d tn-d"; tete.parentNode.append(D);
  let V = null, vue = "", occupe = false, sur = "", tout = false, plus = false; const LARGE = matchMedia("(min-width:760px)"); // téléphone : un seul défi déplié
  const quand = t => { const d = new Date(t), o = { timeZone: "Europe/Paris" }; return d.toLocaleDateString("fr-FR", { ...o, weekday: "short", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ") + " à " + d.toLocaleTimeString("fr-FR", { ...o, hour: "numeric", minute: "2-digit" }).replace(":", " h ").replace(" h 00", " h"); };
  const MOTS = Object.assign({}, DIT, { close: "Ce défi est terminé.", defi: "Ce défi n'existe plus.", adversaire: "Cette personne ne participe plus aux défis : choisissez quelqu'un d'autre.", volontaire: "Les défis sont réservés aux volontaires : participez d'abord.", complet: "Trop de défis en cours dans la salle : réessayez demain.", borne: "Choisissez une borne déjà libérée.", deja: "Vous avez déjà un défi en cours ensemble.", envois: "Trois défis lancés à la fois au plus : attendez la fin de l'un d'eux.", recus: "Cette personne a déjà cinq défis à relever.", repos: "Pas de nouveau défi à la même personne avant sept jours.", occupe: "L'un de vous deux est déjà dans un défi d'échelle.", rang: "Les rangs ont changé : l'échelle est relue." });
  const bt = (a, id, mot, k) => '<button type="button" class="' + (k || "tn-c") + '" data-d="' + a + '" data-id="' + h(id) + '">' + mot + "</button>";

  const ISSUE = { gagne: d => "Gagné contre <b>" + nm(d.contre) + "</b>", perdu: d => "Perdu contre <b>" + nm(d.contre) + "</b>", egal: d => "Égalité avec <b>" + nm(d.contre) + "</b>", sans: d => "Sans résultat avec <b>" + nm(d.contre) + "</b> : " + (d.echelle ? "personne n'a joué" : "il fallait jouer tous les deux"), refus: d => (d.recu ? "Vous avez décliné le défi de <b>" + nm(d.contre) + "</b>" : "<b>" + nm(d.contre) + "</b> a décliné votre défi"), annule: d => (d.recu ? "<b>" + nm(d.contre) + "</b> a retiré son défi" : "Vous avez retiré votre défi à <b>" + nm(d.contre) + "</b>"), depart: d => "Défi d'échelle avec <b>" + nm(d.contre) + "</b> arrêté : départ de l'échelle" };
  function ligne(d) {
    const g = jeu(d.borne), img = '<span class="df-m"><img src="' + image(g.n) + '" alt="" width="46" height="50" loading="lazy">' + arbre().meeple(d.contre) + "</span>";
    if (d.fini) return "<li class=\"fi\">" + img + "<span>" + ISSUE[d.issue](d) + "<small>" + h(g.t) + ", niveau " + d.niveau + (d.echelle ? ", échelle" : "") + (d.mieux !== null || d.lui !== null ? ". Vous : " + (d.mieux === null ? "pas joué" : fr(d.mieux)) + " ; " + nm(d.contre) + " : " + (d.lui === null ? "pas joué" : fr(d.lui)) : "") + ".</small></span></li>";
    const joue = d.mieux === null ? s(d.reste, "essai") : "votre meilleur : " + fr(d.mieux) + (d.reste ? ", encore " + s(d.reste, "essai") : ", essais joués");
    return "<li>" + img + "<span><b>" + (d.recu ? nm(d.contre) + (d.echelle ? " vise votre place" : " vous défie") : (d.echelle ? "Vous visez la place de " : "Vous défiez ") + nm(d.contre)) + "</b><small>" + h(g.t) + ", niveau " + d.niveau + " : " + joue + ". " + (d.lui ? nm(d.contre) + " a déjà joué. " : "") + "Jusqu'au " + quand(d.fin) + ".</small></span><span class=\"df-a\">" + (d.reste ? bt("jouer", d.id, "Jouer", "tn-j") : "") + (d.retrait ? bt("retirer", d.id, sur === d.id ? "Confirmer" : d.recu ? "Décliner" : "Retirer") : "") + "</span></li>";
  }
  function dessiner(mot) {
    boite.hidden = !V || !scores.joueur(); if (boite.hidden) { boite.innerHTML = ""; if (D.open) D.close(); return; }
    const O = V.L.filter(d => !d.fini).sort((a, b) => !a.reste - !b.reste || a.fin - b.fin), vus = plus || LARGE.matches ? O.length : 1, F = V.L.filter(d => d.fini), r = V.echelle.findIndex(x => x.moi);
    boite.innerHTML = '<article class="df"><div class="df-t"><div><h3>Défis</h3><p>' + (O.length ? s(O.length, "défi") + " en cours." : V.volontaire ? "Un duel sur la borne de votre choix, chacun à son heure." : "Entre volontaires : un duel, chacun à son heure.") + '</p></div><div class="tn-b">' + bt("form", "", V.volontaire ? "Défier un joueur" : "Participer", "tn-j") + bt("echelle", "", "L'échelle" + (r >= 0 ? " : " + (r ? r + 1 + "e" : "1er rang") : "")) + "</div></div>"
      + (O.length ? "<ul>" + O.slice(0, vus).map(ligne).join("") + "</ul>" : "") + (F.length && (tout || !O.length) ? "<h4>Derniers résultats</h4><ul>" + (tout ? F : F.slice(0, 1)).map(ligne).join("") + "</ul>" : "")
      + '<div class="tn-b df-s">' + (O.length > vus ? bt("plus", "", O.length - vus > 1 ? "Mes " + (O.length - vus) + " autres défis" : "Mon autre défi", "arc-vv") : "") + (!tout && F.length > (O.length ? 0 : 1) ? bt("tout", "", s(F.length, "résultat"), "arc-vv") : "") + "</div>" + '<p class="tn-m" role="status">' + (mot || "") + "</p></article>"; arbre().poser(boite);
  }
  function ouvrir(quoi, titre, html) { vue = quoi; D.setAttribute("aria-label", titre); D.innerHTML = '<div class="arc-lh"><h3>' + titre + '</h3><button type="button" class="arc-vv" aria-label="Fermer">✕</button></div><div class="tn-co">' + html + "</div>"; D.querySelector(".arc-vv").onclick = () => D.close(); if (!D.open) D.showModal(); arbre().poser(D); }
  const INI = '<label>Vos trois initiales<br><span class="tn-f"><input name="ini" maxlength="3" autocapitalize="characters" autocomplete="off" spellcheck="false" required></span></label>', lireIni = f => (f.ini ? { initiales: f.ini.value.trim().toUpperCase() } : {});

  // L'action part, la réponse porte tout l'état ; un refus se dit sur place.
  async function agir(corps, ou) {
    if (occupe) return false; occupe = true; const r = await demander(corps); occupe = false; sur = "";
    if (!r.e && r.f) { V = r.f; partager(V); return true; } const m = MOTS[r.e] || DIT.serveur, z = ou && D.open && D.querySelector(".tn-m"); if (z) z.textContent = m; else dessiner(m); return false;
  }

  /* ---------- Lancer un défi ---------- */
  function participer(mot) {
    ouvrir("form", "Participer aux défis", '<p>Les défis se jouent entre volontaires. En participant, vous pouvez défier les autres et recevoir leurs défis ; un défi reçu se décline tant que vous ne l\'avez pas commencé. Vous arrêtez quand vous voulez.</p><form class="df-f">' + (V.moi ? "" : INI) + '<button class="tn-j">Je participe</button></form><p class="tn-m" role="status">' + (mot || "") + "</p>");
    D.querySelector("form").onsubmit = async e => { e.preventDefault(); if (await agir(Object.assign({ action: "participer" }, lireIni(e.target.elements)), true)) { dessiner(); formulaire("Vous participez aux défis."); } };
  }
  function formulaire(mot) {
    if (!V.volontaire) return participer(mot);
    const fin = '<p class="tn-m" role="status">' + (mot || "") + '</p><div class="tn-b">' + bt("cesser", "", sur === "cesser" ? "Confirmer : ne plus participer" : "Ne plus participer aux défis") + "</div>";
    if (!V.joueurs.length) return ouvrir("form", "Défier un joueur", "<p>Personne d'autre ne participe encore aux défis. Revenez bientôt.</p>" + fin);
    const o = (v, t) => '<option value="' + h(v) + '">' + h(t) + "</option>";
    ouvrir("form", "Défier un joueur", '<p>Trois essais chacun, quand vous voulez, en 48 heures. Le meilleur score gagne ; il faut que les deux aient joué. Les scores se découvrent à la fin.</p><form class="df-f"><label>Qui ?<select name="contre">' + V.joueurs.map(i => o(i, arbre().nom(i) === i ? i : arbre().nom(i) + " (" + i + ")")).join("") + '</select></label><label>Sur quelle borne ?<select name="borne">' + V.bornes.map(n => [n, jeu(n).t]).sort((a, b) => a[1].localeCompare(b[1], "fr")).map(x => o(x[0], x[1])).join("") + '</select></label><label>Niveau<select name="niveau">' + Array.from({ length: 10 }, (_, i) => o(i + 1, i + 1)).join("") + '</select></label><button class="tn-j">Envoyer le défi</button></form>' + fin);
    D.querySelector("form").onsubmit = async e => { e.preventDefault(); const f = e.target.elements, c = f.contre.value; if (await agir({ action: "defier", contre: c, borne: f.borne.value, niveau: +f.niveau.value }, true)) { D.close(); dessiner("Défi envoyé : " + nm(c) + " en verra l'avis à l'accueil."); } };
  }

  /* ---------- Échelle ---------- */
  function echelle(mot) {
    const E = V.echelle, r = E.findIndex(x => x.moi);
    ouvrir("echelle", "L'échelle", "<p>Défiez l'une des trois personnes juste au-dessus de vous. Si vous gagnez, vous prenez sa place et les autres descendent d'un rang.</p>" + (E.length ? '<ol class="df-e">' + E.map((x, k) => '<li class="' + (x.moi ? "moi" : "") + '"><span>' + (k + 1) + (k ? "e" : "er") + "</span>" + arbre().meeple(x.i) + "<span><b>" + nm(x.i) + "</b>" + (x.moi ? " (vous)" : "") + (x.occupe ? "<br><small>Défi en cours</small>" : "") + "</span>" + (x.defi ? bt("viser", x.i, "Défier", "tn-j") : "<span></span>") + "</li>").join("") + "</ol>" : "<p>Personne pour l'instant : la première place est à prendre.</p>")
      + '<details><summary>Le règlement</summary><ul class="tn-r"><li>La borne est tirée au sort, niveau 2, trois essais chacun.</li><li>Sept jours pour jouer. Qui ne joue pas perd le défi.</li><li>À égalité, au premier, deuxième et troisième essai, personne ne bouge.</li><li>Un seul défi d\'échelle à la fois par personne, et sept jours avant de redéfier la même.</li><li>On entre par le bas, on sort quand on veut.</li></ul></details>'
      + (r < 0 ? '<form class="df-f">' + (V.moi ? "" : INI) + '<button class="tn-j">Rejoindre l\'échelle</button></form>' : '<div class="tn-b">' + bt("quitter", "", sur === "quitter" ? "Confirmer : perdre ma place" : "Quitter l'échelle") + "</div>") + '<p class="tn-m" role="status">' + (mot || "") + "</p>");
    const co = D.querySelector(".tn-co"), ici = D.querySelector(".df-e .moi"); if (ici && !mot) { const y = ici.offsetTop - co.offsetTop; if (y + ici.offsetHeight > co.clientHeight) co.scrollTop = y - co.clientHeight / 2; } // longue échelle : le joueur se voit d'emblée
    const f = D.querySelector("form"); if (f) f.onsubmit = async e => { e.preventDefault(); if (await agir(Object.assign({ action: "rejoindre" }, lireIni(f.elements)), true)) { dessiner(); echelle("Vous êtes sur l'échelle."); } };
  }

  async function toucher(e) {
    if (e.target === D) return D.close(); const b = e.target.closest("button[data-d]"); if (!b) return; const a = b.dataset.d, id = b.dataset.id, d = V.L.find(x => x.id === id);
    if (a === "form") { sur = ""; formulaire(); } if (a === "echelle") { sur = ""; echelle(); } if (a === "tout") { tout = true; dessiner(); } if (a === "plus") { plus = true; dessiner(); }
    if (a === "jouer" && d) jouer({ nom: d.echelle ? "Défi d'échelle contre " + arbre().nom(d.contre) : "Défi contre " + arbre().nom(d.contre), essais: V.essais, corps: { defi: d.id }, lancer: "essai-defi", rendre: "resultat-defi" }, { cle: "d", borne: d.borne, niveau: d.niveau, reste: d.reste, mieux: d.mieux });
    if (a === "retirer" && d) { if (sur !== id) { sur = id; return dessiner(); } if (await agir({ action: "retirer", defi: id })) dessiner(d.recu ? "Défi décliné." : "Défi retiré."); }
    if (a === "viser" && await agir({ action: "defier", contre: id, echelle: true }, true)) { dessiner(); const n = V.L.find(x => !x.fini && x.echelle); echelle("Défi lancé" + (n ? " sur " + h(jeu(n.borne).t) : "") + ". À vous de jouer, dans l'encadré des défis."); }
    if (a === "cesser") { if (sur !== "cesser") { sur = "cesser"; return formulaire("Vos défis en cours restent à finir."); } if (await agir({ action: "cesser" }, true)) { dessiner(); participer("Vous ne participez plus aux défis."); } }
    if (a === "quitter") { if (sur !== "quitter") { sur = "quitter"; return echelle(); } if (await agir({ action: "quitter" }, true)) { dessiner(); echelle("Vous avez quitté l'échelle."); } }
  }
  boite.addEventListener("click", toucher); D.addEventListener("click", toucher);
  return { recevoir(f) { V = f || null; sur = ""; dessiner(); if (V && D.open && vue === "echelle") echelle(); } };
};
