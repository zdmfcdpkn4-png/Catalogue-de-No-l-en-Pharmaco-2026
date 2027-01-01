/* Tournois de la salle d'arcade, côté joueur (demande du pharmacien, 31 décembre) : poules puis élimination directe, chacun à son heure.
   L'administration les construit depuis le tableau de bord (arcade/tournois-admin.js) ; le serveur (api/_tournois.js) tient les dates, le
   tirage, les essais et les résultats. Ici : un encadré en tête de l'onglet Jouer (rien tant qu'aucun tournoi n'est annoncé), l'inscription,
   le lancement d'une épreuve, les poules et le tableau dans une fenêtre. Un essai de tournoi ne compte ni aux records ni aux statistiques.
   PharmacoTournois(tete, salle, scores) : tete, l'en-tête de la page (module.js) ; salle.epreuves(f), l'écran et le lanceur des bornes (salle.js). */
window.PharmacoTournois = function (tete, salle, scores) {
  "use strict";
  const API = "/api/arcade", JEUX = window.PharmacoArcadeTous || window.PharmacoArcadeJeux, h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), fr = n => Number(n).toLocaleString("fr-FR");
  const jeu = n => JEUX.find(g => g.n === n) || { n, t: n }, image = n => "arcade/ecrans/" + n + ".webp", s = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const jour = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(/ 1 /, " 1er "), veille = d => new Date(Date.parse(d + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  const boite = document.createElement("section"), D = document.createElement("dialog"); boite.className = "tn"; boite.hidden = true; boite.setAttribute("aria-label", "Tournoi"); tete.append(boite); D.className = "arc-d tn-d"; tete.parentNode.append(D);
  const direct = t => Boolean(t.mode && t.mode.md === "direct");
  let L = [], retrait = "", occupe = false, vu = "", defis = null, recu = null, gens0 = {};

  /* ---------- Serveur ---------- */
  const moi = () => scores.joueur(), code = () => window.PharmacoAcces && PharmacoAcces.code && PharmacoAcces.code();
  async function demander(corps) {
    const m = moi(), c = code(); if (!m || !c) return { e: "joueur" };
    try { const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined, body: JSON.stringify(Object.assign({ code: c, prenom: m.pseudo }, corps)) }), j = await r.json().catch(() => ({})); Ar.recevoir(j.gens); if (j.gens) gens0 = j.gens; return r.ok ? j : { e: r.status >= 500 ? "serveur" : r.status === 401 ? "joueur" : j.error || "serveur" }; } catch (e) { return { e: "serveur" }; }
  }
  let Ar = { nom: i => i, meeple: () => "", poser() {}, recevoir() {}, actif: () => false }; // le dessin du tournoi (arbre.js) ; sans lui, les initiales
  const DIT = { cloture: "Les inscriptions sont closes.", joueur: "Connectez-vous avec votre fiche pour jouer un tournoi.", serveur: "Le serveur ne répond pas : réessayez dans un instant.", close: "Cette phase est close.", essais: "Vos trois essais sont joués.", complet: "Le tournoi est complet.", initiales: "Ces initiales ne conviennent pas.", prises: "Ces initiales sont déjà prises.", tournoi: "Ce tournoi n'est plus à l'affiche." };
  // Résultats pas encore reçus par le serveur : gardés sur l'appareil, au nom du joueur, et renvoyés à la visite suivante.
  const cle = () => (window.PharmacoAcces && PharmacoAcces.cle ? PharmacoAcces.cle("pm-arcade-tournois") : "pm-arcade-tournois"), file = () => { try { const x = JSON.parse(localStorage.getItem(cle())); return Array.isArray(x) ? x : []; } catch (e) { return []; } }, ranger = x => { try { x.length ? localStorage.setItem(cle(), JSON.stringify(x.slice(-12))) : localStorage.removeItem(cle()); } catch (e) {} };
  async function vider() { let der = {}; for (const x of file()) { const r = await demander(Object.assign({ action: "resultat" }, x)); if (r.e === "serveur" || r.e === "joueur") return r; ranger(file().filter(y => y.jeton !== x.jeton)); der = r; } return der; }
  const partager = f => { recu = f; window.PharmacoCompetitions = { tournois: L, defis: f || null }; dispatchEvent(new Event("pm-competitions")); }; // lu par l'onglet des scores (classements.js)
  async function lire() {
    let r; if (moi() && code()) { await vider(); r = await demander({ action: "tournois" }); } else r = await fetch(API, { cache: "no-store" }).then(x => (x.ok ? x.json() : { e: "serveur" })).catch(() => ({ e: "serveur" }));
    if (r.e && (L.length || recu)) return false; L = Array.isArray(r.o) ? r.o : []; dessiner(); if (defis) defis.recevoir(r.f); partager(r.f); return !r.e;
  }

  /* ---------- Encadré ---------- */
  const enCours = () => L.filter(t => t.phase !== "fini" && t.phase !== "annule").sort((a, b) => (a.d < b.d ? -1 : 1)), finis = () => L.filter(t => t.phase === "fini" || t.phase === "annule");
  const bt = (a, id, mot, k) => '<button type="button" class="' + (k || "tn-j") + '" data-t="' + a + '" data-id="' + h(id) + '">' + mot + "</button>";
  function epreuve(t, e) {
    const g = jeu(e.borne); return '<li><img src="' + image(g.n) + '" alt="" width="46" height="50" loading="lazy"><span><b>' + h(g.t) + "</b><small>Niveau " + e.niveau + ". " + (e.mieux === null ? s(e.reste, "essai") : "Votre meilleur : " + fr(e.mieux) + (e.reste ? ", encore " + s(e.reste, "essai") : ", essais joués")) + "</small></span>" + (e.reste ? '<button type="button" class="tn-j" data-t="jouer" data-id="' + h(t.id) + '" data-e="' + h(e.cle) + '" aria-label="Jouer : ' + h(g.t) + '">Jouer</button>' : '<i class="tn-ok" aria-hidden="true">✓</i>') + "</li>";
  }
  function carte(t) {
    let p = "", b = "", ph = "";
    if (t.phase === "inscriptions") {
      ph = "Inscriptions ouvertes"; p = (retrait === t.id ? "<b>Le tirage est fait : partir libère votre place, sans retour possible." + (t.n === 4 ? " Il ne resterait que trois joueurs : le tournoi serait annulé." : "") + "</b> " : "") + (t.invite === 1 ? "<b>Vous êtes invité à ce tournoi.</b> " : "") + (t.poule ? "Vous êtes en <b>poule " + t.poule.n + "</b> avec " + t.poule.avec.map(i => h(Ar.nom(i))).join(", ") + ". " : "") + (direct(t) ? "Une élimination directe à partir du " + jour(t.d) + "." : "Des poules à partir du " + jour(t.d) + ", puis une élimination directe.") + " Trois essais par épreuve, quand vous voulez. " + (t.ferme ? "Les inscriptions sont closes : " + s(t.n, "volontaire") + "." : Ar.actif() ? "Inscriptions jusqu'au " + jour(t.clot) + " au soir, pour les volontaires." : t.n ? "Déjà " + s(t.n, "inscrit") + "." : "Soyez la première inscription.");
      b = !moi() ? '<a class="tn-j" href="#pharmacomeeple">Me connecter pour m\'inscrire</a>' : t.moi ? '<span class="tn-in">Vous participez au tournoi</span>' + bt("desister", t.id, retrait === t.id ? "Confirmer mon départ" : "Me retirer", "tn-c") : t.ferme ? "" : bt("inscrire", t.id, "Je m'inscris") + (t.invite === 1 ? bt("decliner", t.id, "Pas cette fois", "tn-c") : "");
    } else if (t.phase === "poules") { ph = "Phase de poules"; p = t.moi ? "Jouez " + (t.bornes.length > 1 ? "les " + t.bornes.length + " bornes" : "la borne") + " jusqu'au " + jour(t.finP) + " au soir." : "Poules jusqu'au " + jour(t.finP) + "."; }
    else if (t.phase === "tour") {
      const T = t.tours ? t.tours[t.t] : t.tour, P3 = T.pf && T.pf.moi ? T.pf : null, d = P3 || T.m && T.m.find(x => x.moi); ph = P3 ? "Petite finale" : T.nom;
      if (d && d.b) { const c = d.moi === "a", adv = c ? d.b : d.a, vu = c ? d.jb : d.ja; p = "Votre adversaire : <b>" + h(Ar.nom(adv)) + "</b>, qui " + (vu ? "a déjà joué" : "n'a pas encore joué") + ". Son score reste caché jusqu'au " + jour(T.au) + " au soir."; }
      else p = d ? "Vous êtes exempt de ce tour : rendez-vous au suivant." : (t.moi ? "Votre parcours s'arrête là. " : "") + "Tour en cours jusqu'au " + jour(T.au) + ".";
    } else if (t.phase === "fini") { ph = "Terminé"; p = "<b>" + h(Ar.nom(t.podium[0][0])) + "</b> remporte le tournoi devant " + h(Ar.nom(t.podium[1][0])) + "."; }
    else { ph = "Annulé"; p = "Il fallait au moins quatre joueurs."; }
    return '<article><p class="tn-p">' + ph + "</p><h3>" + h(t.nom) + "</h3><p>" + p + "</p>" + visages(t) + (t.phase === "inscriptions" && Ar.actif() && moi() ? '<div class="tn-b">' + bt("salle", t.id, t.tirage && !t.tirage.main && t.tirage.P.length > 1 ? "Voir le tirage au sort" : t.tirage ? "Voir la répartition" : "Entrer dans la salle d'inscription") + "</div>" : "") + (t.jouer && t.jouer.length ? "<ul>" + t.jouer.map(e => epreuve(t, e)).join("") + "</ul>" : "") + '<div class="tn-b">' + b + (t.poules || t.phase === "inscriptions" ? bt("voir", t.id, t.phase === "inscriptions" ? Ar.actif() ? "Inscrits et règlement" : "Le règlement" : t.tours ? "Le tableau" : "Les poules", "tn-c") : "") + '</div><p class="tn-m" role="status"></p></article>';
  }
  function dessiner() {
    const C = enCours(), F = finis(), M = C.concat(C.length ? [] : F.slice(0, 1)), R = F.filter(t => !M.includes(t) && t.phase === "fini"); boite.hidden = !M.length; if (!M.length) { boite.innerHTML = ""; return; }
    boite.innerHTML = M.map(carte).join("") + (R.length ? '<details><summary>Tournois passés</summary><ul class="tn-h">' + R.map(t => "<li>" + bt("voir", t.id, "<b>" + h(t.nom) + "</b>, " + h(jour(t.fin)) + " : " + h(Ar.nom(t.podium[0][0])), "tn-l") + "</li>").join("") + "</ul></details>" : "");
    Ar.poser(boite); if (D.open && vu) { const t = L.find(x => x.id === vu); t ? fenetre(t) : D.close(); }
  }
  const dire = (id, m) => { const a = boite.querySelector('[data-id="' + id + '"]'), e = a && a.closest("article"); if (e) e.querySelector(".tn-m").textContent = m; };

  // Les volontaires, ou le duel du moment, en meeples.
  function visages(t) {
    if (!Ar.actif()) return "";
    const d = duelDe(t); if (d) return '<div class="tn-vs">' + [d.moi, d.moi === "a" ? "b" : "a"].map(c => "<span>" + Ar.meeple(d[c]) + "<b>" + h(Ar.nom(d[c])) + "</b></span>").join("<i>vs</i>") + "</div>";
    return t.phase === "inscriptions" && t.inscrits && t.inscrits.length ? '<div class="tn-vi" aria-hidden="true">' + t.inscrits.slice(0, 12).map(Ar.meeple).join("") + (t.inscrits.length > 12 ? "<b>+" + (t.inscrits.length - 12) + "</b>" : "") + "</div>" : "";
  }
  const duelDe = t => { const T = t.phase === "tour" && t.tours && t.tours[t.t], d = T && (T.pf && T.pf.moi ? T.pf : T.m.find(x => x.moi)); return d && d.b ? d : null; };
  const volontaires = t => "<p>" + (t.n ? s(t.n, "volontaire") + " pour l'instant" + (t.n < 4 ? ", il en faut quatre au moins" : "") + "." : "Personne ne s'est encore inscrit : il faut quatre volontaires au moins.") + " Les inscriptions ferment le " + jour(t.clot) + " au soir, puis les poules sont faites.</p>" + (t.inscrits && t.inscrits.length ? '<ul class="tn-vl">' + t.inscrits.map(i => "<li>" + Ar.meeple(i) + "<b>" + h(Ar.nom(i)) + "</b></li>").join("") + "</ul>" : "");

  /* ---------- Poules et tableau ---------- */
  function fenetre(t) {
    const REG = '<details' + (t.phase === "inscriptions" ? " open" : "") + '><summary>Le règlement</summary><ul class="tn-r"><li>Trois essais par épreuve, le meilleur compte. Un essai lancé compte, même interrompu.</li><li>Même borne, même niveau, même parcours pour tous. L\'entraînement sur la borne est libre.</li>' + (direct(t) ? "" : "<li>Poules (" + t.bornes.map(n => h(jeu(n).t)).join(", ") + ", niveau " + t.nb + ") : une victoire par adversaire battu sur chaque borne. À égalité, le total des scores départage.</li>") + "<li>Élimination, niveau " + t.nf + " : le meilleur score passe. À égalité, le deuxième essai, puis le troisième, puis " + (direct(t) ? "l'ordre du tirage" : "la meilleure place en poule") + ".</li><li>Qui ne joue pas laisse passer l'autre.</li>" + (Ar.actif() ? "<li>Le tirage est fait par le serveur à la clôture et ne change plus. Un départ ensuite laisse la place vide.</li>" : "") + (t.pf ? "<li>Petite finale : les deux perdants des demi-finales se disputent la troisième place, aux dates et sur la borne de la finale.</li>" : "") + "</ul></details>";
    if (!Ar.actif()) return avant(t, REG);
    D.setAttribute("aria-label", t.nom); D.classList.toggle("gr", t.phase !== "inscriptions" || Boolean(t.tirage)); const y = D.open && vu === t.id && D.querySelector(".tn-co") ? D.querySelector(".tn-co").scrollTop : 0;
    D.innerHTML = '<div class="arc-lh"><h3>' + h(t.nom) + '</h3><button type="button" class="arc-vv" aria-label="Fermer">✕</button></div><div class="tn-co">' + (t.phase === "inscriptions" && !t.tirage ? volontaires(t) : (t.tirage && moi() ? '<div class="tn-b" style="margin:0 0 14px">' + bt("salle", t.id, t.tirage.main || t.tirage.P.length < 2 ? "Revoir la répartition" : "Revoir le tirage au sort") + "</div>" : "") + (Ar.html && (t.poules || t.tours) ? Ar.html(t) : "")) + REG + "</div>";
    D.querySelector(".arc-vv").onclick = () => D.close(); vu = t.id; if (!D.open) D.showModal(); Ar.poser(D); D.querySelector(".tn-co").scrollTop = y;
  }
  // Premier affichage, en initiales, jusqu'au 25 janvier (date tenue par le serveur) : à retirer ensuite.
  function avant(t, REG) {
    const dem = v => String(v).replace(".5", "½").replace(/^0½/, "½");
    const P = (t.poules || []).map((p, i) => '<section class="tn-po"><h4>Poule ' + (i + 1) + "</h4><table><thead><tr><th></th><th>Joueur</th><th>Victoires</th><th>Total</th></tr></thead><tbody>" + p.l.map((x, k) => '<tr class="' + (k < p.q ? "q" : "") + (x[4] ? " moi" : "") + '"><td>' + (k + 1) + "</td><td>" + h(x[0]) + (x[4] ? '<span class="sr"> (vous)</span>' : "") + "</td><td>" + dem(x[1]) + "</td><td>" + fr(x[2]) + "</td></tr>").join("") + "</tbody></table></section>").join("");
    const camp = (d, c, clos) => { const i = d[c], v = d[c === "a" ? "x" : "y"], a = d[c === "a" ? "ja" : "jb"]; return '<div class="' + (d.g === c ? "g" : d.g ? "p" : "") + (d.moi === c ? " moi" : "") + '"><b>' + (i ? h(i) : "exempt") + "</b><span>" + (!i ? "" : v !== null ? fr(v) : !d.b ? "" : clos ? "absent" : a ? "a joué" : "à jouer") + "</span></div>"; };
    const T = (t.tours || []).map(r => '<section><h4>' + r.nom + "<small>" + h(jeu(r.borne).t) + "<br>jusqu'au " + jour(r.au) + "</small></h4><div>" + r.m.map(d => '<div class="tn-ce"><div class="tn-du">' + camp(d, "a", r.clos) + camp(d, "b", r.clos) + "</div></div>").join("") + (r.pf ? '<div class="tn-pf"><h4>Petite finale</h4><div class="tn-du">' + camp(r.pf, "a", r.clos) + camp(r.pf, "b", r.clos) + "</div></div>" : "") + "</div></section>").join("");
    const pod = t.podium ? '<ol class="tn-pd"><li><b>' + h(t.podium[0][0]) + "</b>Vainqueur</li><li><b>" + h(t.podium[1][0]) + "</b>Finaliste</li>" + (t.podium[2].length ? "<li><b>" + t.podium[2].map(h).join(", ") + "</b>" + (t.podium[3] ? "Troisième" : "Demi-finalistes") + "</li>" : "") + "</ol>" : "";
    D.setAttribute("aria-label", t.nom); D.innerHTML = '<div class="arc-lh"><h3>' + h(t.nom) + '</h3><button type="button" class="arc-vv" aria-label="Fermer">✕</button></div><div class="tn-co">' + pod + (T ? '<div class="tn-ta" tabindex="0" role="group" aria-label="Tableau de l\'élimination directe">' + T + "</div>" : "") + (P ? '<div class="tn-pos">' + P + '</div><p class="tn-n">Lignes dorées : places qualificatives.</p>' : t.inscrits && t.inscrits.length ? "<p>Inscrits : " + t.inscrits.map(h).join(", ") + ".</p>" : "") + REG + "</div>";
    D.querySelector(".arc-vv").onclick = () => D.close(); vu = t.id; if (!D.open) D.showModal();
    const ta = D.querySelector(".tn-ta"); if (ta && t.phase === "tour") ta.scrollLeft = ta.children[t.t].offsetLeft - 12;
  }
  D.addEventListener("click", e => { if (e.target === D) D.close(); const b = e.target.closest('[data-t="salle"]'), t = b && L.find(x => x.id === b.dataset.id); if (t) { D.close(); ouvrirSalle(t, true); } });
  // La fenêtre animée des inscriptions et du tirage (inscriptions.js), chargée au premier toucher.
  function ouvrirSalle(t, rejouer) {
    const agir = async (action, plus) => { const r = await demander({ action, tournoi: t.id, ...plus }); if (r.e) return r; L = r.o || L; partager(r.f || recu); dessiner(); return { t: L.find(x => x.id === t.id), gens: r.gens }; };
    const ouvrir = () => window.PharmacoInscriptions.ouvrir({ t, gens: gens0, agir, rejouer }); window.PharmacoInscriptions ? ouvrir() : document.head.append(Object.assign(document.createElement("script"), { src: "arcade/inscriptions.js", onload: ouvrir, onerror() { this.remove(); dire(t.id, DIT.serveur); } }));
  }

  /* ---------- Inscription ---------- */
  function initiales(t, mot) {
    vu = ""; D.setAttribute("aria-label", "Vos initiales"); D.innerHTML = '<h3>Vos trois initiales</h3><p>Elles vous représentent dans les poules et le tableau.</p><form class="tn-f"><input id="tn-ini" maxlength="3" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Trois lettres ou chiffres"><button class="tn-j">Je m\'inscris</button></form><p class="tn-m" role="status">' + (mot || "") + "</p>"; if (!D.open) D.showModal(); const c = D.querySelector("input"); c.focus();
    D.querySelector("form").onsubmit = e => { e.preventDefault(); const v = c.value.trim().toUpperCase(); if (!/^[A-Z0-9]{3}$/.test(v)) { D.querySelector(".tn-m").textContent = "Trois lettres ou chiffres."; return; } inscrire(t, v); };
  }
  async function inscrire(t, ini) {
    if (occupe) return; occupe = true; const i = ini || scores.initiales(), r = await demander(Object.assign({ action: "inscrire", tournoi: t.id }, i ? { initiales: i } : {})); occupe = false;
    if (r.e === "initiales" || r.e === "prises") return initiales(t, ini ? DIT[r.e] : ""); if (D.open) D.close(); if (!r.e) { L = r.o || L; dessiner(); } dire(t.id, r.e ? DIT[r.e] || DIT.serveur : "C'est noté : premier essai à partir du " + jour(t.d) + ".");
  }

  /* ---------- Jouer une épreuve ---------- */
  const alea = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), v => v.toString(36).padStart(2, "0")).join("");
  // t : { nom, essais, corps: { tournoi } ou { defi }, lancer, rendre : actions du serveur } ; sert aussi aux défis (defis.js).
  function jouer(t, e) {
    salle.epreuves(async H => {
      const g = jeu(e.borne), n = e.niveau - 1, z = H.z, $ = q => z.querySelector(q), jeton = alea(); let reste = e.reste, mieux = e.mieux;
      const ecran = html => { z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.innerHTML = '<div class="tn-e">' + html + "</div>"; z.scrollTop = 0; }, sortir = () => { H.clavier(null); H.fermer(); lire(); }, echap = () => H.clavier(x => { if (x.key === "Escape") sortir(); });
      ecran("<h2>" + h(g.t) + "</h2><p>Mise sous tension…</p>"); echap(); const page = z.firstChild;
      try { await H.charger(g); } catch (x) { if (z.firstChild === page) { ecran("<h2>" + h(g.t) + '</h2><p>La borne n\'a pas pu se charger. Aucun essai n\'est décompté.</p><div class="jgo"><button type="button">Retour à la salle</button></div>'); $("button").onclick = sortir; } return; }
      if (z.firstChild !== page) return;
      const A = H.moteur(g), V = A.niveau(n, { court: true }), R = A.regles ? A.regles(n, { court: true }) : null;
      const avant = (jet, note) => {
        const no = t.essais - reste + 1; ecran('<p class="tn-s">' + h(t.nom) + "</p><h2>" + h(g.t) + "</h2><p><b>" + h(V.titre) + ".</b> " + h(V.objectif) + "</p>" + (R && window.PharmacoRegles ? PharmacoRegles.html(R) : "") + "<p>Essai " + no + " sur " + t.essais + (mieux !== null ? ". Votre meilleur : " + fr(mieux) : "") + '. Une fois lancé, il compte.</p><p class="tn-m" role="status">' + (note || "") + '</p><div class="jgo"><button type="button" id="tn-go">Lancer l\'essai ' + no + '</button><button type="button" class="ha" id="tn-re">Pas maintenant</button></div>');
        if (R && window.PharmacoRegles) PharmacoRegles.animer(z, R, H.calme); echap(); $("#tn-re").onclick = sortir; $("#tn-go").focus({ preventScroll: true });
        H.prudent($("#tn-go"), async () => {
          const b = $("#tn-go"), pg = z.firstChild; if (b.disabled) return; b.disabled = true; b.textContent = "Un instant…"; const r = await demander(Object.assign({ action: t.lancer, epreuve: e.cle, jeton: jet }, t.corps)); if (z.firstChild !== pg) return;
          if (r.e) return r.e === "serveur" ? avant(jet, DIT.serveur) : fin(DIT[r.e] || DIT.serveur);
          reste = r.reste; H.clavier(null); z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = "";
          H.lancer(g, n, { elan: false, titre: "Essai " + no + " sur " + t.essais, dire: v => (mieux === null ? "Premier score à poser" : v > mieux ? "Votre meilleur essai" : "Encore " + fr(mieux - v + 1) + " pour faire mieux") }, async x => {
            ranger(file().concat(Object.assign({ action: t.rendre, epreuve: e.cle, jeton: jet, score: x.pts }, t.corps))); const top = mieux === null || x.pts > mieux; if (top) mieux = x.pts;
            const bilan = m => { ecran('<p class="tn-s">Essai ' + no + " sur " + t.essais + "</p><h2>" + h(g.t) + '</h2><p class="gr">' + fr(x.pts) + "</p><p>" + (x.detail || "") + "</p><p><b>" + (top ? "C'est votre meilleur essai." : "Votre meilleur reste " + fr(mieux) + ".") + "</b></p>" + '<p class="tn-m" role="status">' + m + '</p><div class="jgo">' + (reste ? '<button type="button" id="tn-go">Essai ' + (no + 1) + "</button>" : "") + '<button type="button" class="ha" id="tn-re">Retour à la salle</button></div>'); echap(); H.prudent($("#tn-re"), sortir); if ($("#tn-go")) H.prudent($("#tn-go"), () => avant(alea())); };
            bilan("Envoi du score…"); const pg2 = z.firstChild, r2 = await vider(); if (z.firstChild === pg2) z.querySelector(".tn-m").textContent = r2.e === "serveur" || r2.e === "joueur" ? "Le serveur ne répond pas : votre score est gardé sur cet appareil et repartira à votre prochaine visite, avant la fin de la phase." : r2.e ? DIT[r2.e] || "Score refusé." : "Score enregistré.";
          });
        });
      };
      const fin = m => { ecran("<h2>" + h(g.t) + "</h2><p>" + m + '</p><div class="jgo"><button type="button">Retour à la salle</button></div>'); echap(); $("button").onclick = sortir; };
      avant(jeton);
    });
  }

  boite.addEventListener("click", async e => {
    const b = e.target.closest("button[data-t]"), t = b && L.find(x => x.id === b.dataset.id); if (!t) return; const a = b.dataset.t;
    if (a === "voir") fenetre(t); if (a === "inscrire") inscrire(t); if (a === "jouer") jouer({ nom: t.nom, essais: t.essais, corps: { tournoi: t.id }, lancer: "essai", rendre: "resultat" }, t.jouer.find(x => x.cle === b.dataset.e));
    if (a === "decliner" && !occupe) { occupe = true; const r = await demander({ action: "decliner", tournoi: t.id }); occupe = false; if (!r.e) { L = r.o || L; dessiner(); } dire(t.id, r.e ? DIT[r.e] || DIT.serveur : "C'est noté. Vous pouvez encore changer d'avis jusqu'à la clôture."); }
    if (a !== "desister") retrait = ""; if (a === "salle") return ouvrirSalle(t);
    if (a === "desister" && t.ferme && Ar.actif() && retrait !== t.id) { retrait = t.id; dessiner(); const x = boite.querySelector('[data-t="desister"]'); if (x) x.focus(); return; }
    if (a === "desister" && !occupe) { retrait = ""; occupe = true; const r = await demander({ action: "desister", tournoi: t.id }); occupe = false; if (!r.e) { L = r.o || L; dessiner(); } dire(t.id, r.e ? DIT[r.e] || DIT.serveur : "Vous n'êtes plus inscrit."); }
  });
  addEventListener("pharmaco-joueur", () => { L = []; recu = null; dessiner(); lire(); }); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - der > 60000) { der = Date.now(); lire(); } }); let der = Date.now();
  // Défis et échelle (defis.js) : même serveur, même lanceur d'épreuves ; rien si le fichier manque.
  document.head.append(Object.assign(document.createElement("script"), { src: "arcade/defis.js", onload: () => { defis = window.PharmacoDefis(tete, { demander, jouer, partager, scores, jeu, image, h, fr, s, DIT, arbre: () => Ar }); defis.recevoir(recu); } }));
  const partir = () => { if (window.PharmacoArbre) Ar = window.PharmacoArbre; lire(); }; window.PharmacoArbre ? partir() : document.head.append(Object.assign(document.createElement("script"), { src: "arcade/arbre.js", onload: partir, onerror: partir }));
  return { lire };
};
