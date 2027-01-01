/* Construction des tournois de l'arcade, dans le tableau de bord (demande du pharmacien, 31 décembre) : poules puis élimination directe.
   Chargé par tableau.js, donc sous le profil de l'administrateur et après le code d'administration ; le serveur (api/_tournois.js) revérifie
   le code et chaque réglage. Rien n'est visible des joueurs avant « Publier l'annonce » ; un tournoi commencé ne se modifie plus.
   PharmacoTournoisAdmin(el, code) : el, la boîte de la section, reconstruite à chaque rendu du tableau ; l'état (formulaire en cours compris) reste ici. */
window.PharmacoTournoisAdmin = (() => {
  "use strict";
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), plus = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10), pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  const jour = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).replace(/ 1 /, " 1er "), titre = n => ((window.PharmacoArcadeTous || window.PharmacoArcadeJeux || []).find(g => g.n === n) || { t: n }).t;
  const CSS = `.tna{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}.tna-c{padding:14px;border:2px solid var(--trait,#B6A2E8);border-radius:14px;background:#fff}.tna h4{margin:0;font-size:19px}.tna h5{margin:16px 0 6px;font-size:15px}.tna p{margin:6px 0}.tna-e{display:inline-block;padding:3px 10px;border-radius:99px;background:#26076D;color:#fff;font-size:13px;font-weight:700}.tna-e.b{background:#ECD567;color:#26076D}
.tna-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:12px;align-items:end}.tna label{display:block;font-weight:700;font-size:14px}.tna input:not([type=range]),.tna select{width:100%;min-height:44px;margin-top:4px;padding:6px 10px;border:2px solid #26076D;border-radius:10px;background:#fff;color:#26076D;font:inherit;font-size:16px}.tna input[type=range]{width:100%;min-height:44px;accent-color:#5B3CC4}
.tna input[type=checkbox]{width:24px;min-height:24px;height:24px;margin:0;accent-color:#26076D}.tna .tna-x{display:flex;align-items:center;gap:10px;min-height:44px;margin-top:12px;font-size:16px;cursor:pointer}
.tna-p{display:flex;flex-wrap:wrap;gap:8px}.tna-p button{min-height:44px;padding:6px 12px;border:2px solid #26076D;border-radius:99px;background:#fff;color:#26076D;font:inherit;font-size:14px;cursor:pointer}.tna-p button[aria-pressed=true]{background:#26076D;color:#fff}.tna-p button:disabled{opacity:.45}
.tna-b{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:center}.tna .tdb-btn{min-height:44px}.tna-m{font-weight:700}.tna-m:empty{display:none}.tna-m.ko{color:#9B1C12}.tna-v{padding:12px 14px;border-radius:12px;background:#F4F0FA}.tna-v ol{margin:6px 0;padding-left:1.3em}
.tna-q{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px}.tna-q>div{padding:10px;border:2px solid #B6A2E8;border-radius:12px}.tna-q>div.ko{border-color:#9B1C12}.tna-q li{display:grid;grid-template-columns:3.4em 1fr;gap:8px;align-items:center;margin-top:6px}.tna-q ul{list-style:none;margin:0;padding:0}.tna-q b{font-variant-numeric:tabular-nums}
.tna-t{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px}.tna-t>div{flex:1 0 170px}.tna-t p{margin:0 0 8px;padding:7px 9px;border:1.500px solid #26076D;border-radius:9px;font-size:14px}.tna :focus-visible{outline:3px solid #EC7739;outline-offset:2px}
@media(max-width:600px){.tna-g.k{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}.tna-p{display:grid;grid-template-columns:1fr 1fr}.tna-p button{border-radius:16px;line-height:1.2}}`;
  const MOTIF = { nom: "Donnez un nom au tournoi, quarante caractères au plus.", date: "Le premier jour doit être à venir, à partir du 6 janvier 2027 et dans l'année.", duree: "Durées hors limites.", poules: "Poules impossibles : trois joueurs au moins dans chacune, et seize qualifiés au plus au total.", bornes: "Choisissez une à cinq bornes de poule.", fermee: "Une borne choisie n'est pas encore libérée quand elle doit se jouer : l'aperçu dit laquelle.", niveau: "Niveau hors limites.", stock: "Douze tournois au plus sont gardés : supprimez-en un.", commence: "Ce tournoi a commencé : il ne se modifie plus.", tournoi: "Ce tournoi n'existe plus.", inscrits: "Un joueur choisi n'a plus d'initiales : liste relue." };
  const PHASE = { brouillon: "Brouillon, invisible des joueurs", inscriptions: "Annoncé, inscriptions ouvertes", poules: "Poules en cours", tour: "Élimination en cours", fini: "Terminé", annule: "Annulé : moins de quatre joueurs" };
  let el = null, code = () => "", E = null, F = null, mot = null, poules = {}, prevu = 12, sur = "", occupe = false, lecture = null;

  async function envoyer(t) {
    let r, j; try { r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code(), tournoi: t }) }); j = await r.json().catch(() => ({})); } catch (e) { return { e: "Le serveur n'a pas répondu : rien n'est changé, réessayez." }; }
    if (!r.ok) return { e: MOTIF[j.error] || "Le serveur a refusé : rien n'est changé." }; E = j; return j;
  }
  async function lire() { if (!lecture) lecture = envoyer({ faire: "lire" }).then(r => { lecture = null; if (r.e && !E) mot = { t: r.e, ko: true }; dessiner(); }); return lecture; }
  const lundi = d => { for (let k = 7; ; k++) { const x = plus(d, k); if (new Date(x + "T12:00:00Z").getUTCDay() === 1) return x; } };
  const neuf = () => ({ id: "", nom: "", d: lundi(E.jour < "2027-01-06" ? "2027-01-06" : E.jour), dp: 7, dt: 7, np: 3, q: 2, b: ["arc", "curling", "badminton"], f: ["sautski", "bobsleigh", "velo", "chariots"], nb: 2, nf: 3, pf: false });

  // Ce que donnera le tournoi pour n joueurs : même calcul que le serveur (api/_tournois.js, poules et nbQualifies), le banc le vérifie.
  function apercu(f, n) {
    if (n < 4) return { n: 0 }; const k = Math.max(1, Math.min(f.np, Math.floor(n / 3))), T = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)), q = k === 1 ? Math.max(2, f.q) : f.q, N = T.reduce((a, x) => a + Math.min(q, x), 0), nt = Math.ceil(Math.log2(N));
    return { n, k, T, N, nt, ex: 2 ** nt - N, fin: plus(f.d, f.dp - 1 + nt * f.dt) };
  }
  // Bornes choisies mais pas encore libérées le jour où elles se jouent (même règle que le serveur).
  const fermees = f => { const L = window.PharmacoArcadeDate || (() => ""), fp = plus(f.d, f.dp), N = [...new Set([...f.b.filter(n => L(n) > f.d), ...f.f.filter(n => L(n) > fp)])]; return N.length ? '<p class="tna-m ko">Pas encore libérée' + (N.length > 1 ? "s" : "") + " : " + N.map(n => h(titre(n)) + " (le " + jour(L(n)) + ")").join(", ") + ". Changez de borne ou reculez le premier jour.</p>" : ""; };
  function resume(f) {
    const a = apercu(f, prevu), fp = plus(f.d, f.dp - 1), T = [...new Set(a.T)], out = ["Inscriptions jusqu'au " + jour(plus(f.d, -1)) + " au soir.", "<b>Poules</b>, du " + jour(f.d) + " au " + jour(fp) + " : " + pl(a.k, "poule", "poules") + " de " + T.sort().join(" ou ") + (a.k < f.np ? " (trois joueurs au moins par poule, donc moins que les " + f.np + " voulues)" : "") + "."];
    for (let t = 0; t < a.nt; t++) out.push("<b>" + E.tours[a.nt - 1 - t] + "</b>, du " + jour(plus(fp, 1 + t * f.dt)) + " au " + jour(plus(fp, (t + 1) * f.dt)) + " : " + h(titre(f.f[a.nt - 1 - t])) + "." + (!t && a.ex ? " " + pl(a.ex, "tête de série exempte", "têtes de série exemptes") + "." : ""));
    return "<ol>" + out.map(x => "<li>" + x + "</li>").join("") + "</ol><p>" + a.N + " qualifiés, fin le <b>" + jour(a.fin) + "</b>." + (f.pf ? (f.d < "2027-01-25" ? " Pas de petite finale avant le 25 janvier." : a.N > 3 ? " Petite finale aux dates de la finale." : " Pas de petite finale : il faut quatre qualifiés au moins.") : "") + " Chaque joueur a " + 3 * f.b.length + " essais en poules, puis 3 par tour.</p>" + fermees(f);
  }
  const choix = (id, mot, L, v) => '<label for="' + id + '">' + mot + '<select id="' + id + '">' + L.map(([k, t]) => '<option value="' + k + '"' + (String(k) === String(v) ? " selected" : "") + ">" + h(t) + "</option>").join("") + "</select></label>", suite = (a, b, un, des) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, un ? pl(a + i, un, des) : a + i]);
  function formulaire() {
    const f = F, B = E.bornes.map(n => [n, titre(n)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
    return '<form class="tna-c" id="tnaF"><h4>' + (f.id ? "Modifier le tournoi" : "Nouveau tournoi") + '</h4><div class="tna-g" style="margin-top:10px"><label for="tnaNom">Nom<input id="tnaNom" maxlength="40" autocomplete="off" value="' + h(f.nom) + '" placeholder="Le tournoi d\'hiver"></label><label for="tnaD">Premier jour des poules<input id="tnaD" type="date" min="' + plus(E.jour, 1) + '" value="' + f.d + '"></label></div>'
      + '<h5>Poules</h5><div class="tna-g k">' + choix("tnaNp", "Nombre", suite(1, 8, "poule", "poules"), f.np) + choix("tnaQ", "Qualifiés par poule", suite(1, 4), f.q) + choix("tnaDp", "Durée", [3, 4, 5, 7, 10, 14, 21].map(x => [x, x + " jours"]), f.dp) + choix("tnaNb", "Niveau", suite(1, 10), f.nb) + '</div><p>Bornes de poule, une à cinq, chacun les joue toutes :</p><div class="tna-p" role="group" aria-label="Bornes de poule">' + B.map(([n, t]) => '<button type="button" data-b="' + n + '" aria-pressed="' + f.b.includes(n) + '">' + h(t) + "</button>").join("") + "</div>"
      + '<h5>Élimination directe, une borne par tour</h5><div class="tna-g">' + [3, 2, 1, 0].map(i => choix("tnaF" + i, E.tours[i], B, f.f[i])).join("") + '</div><div class="tna-g k" style="margin-top:12px">' + choix("tnaDt", "Durée de chaque tour", [2, 3, 4, 5, 7, 10, 14].map(x => [x, x + " jours"]), f.dt) + choix("tnaNf", "Niveau", suite(1, 10), f.nf) + '</div><label class="tna-x" for="tnaPf"><input type="checkbox" id="tnaPf"' + (f.pf ? " checked" : "") + ">Petite finale pour la troisième place</label>"
      + '<h5>Aperçu</h5><div class="tna-v"><label for="tnaN">Si <output id="tnaNo">' + prevu + '</output> joueurs s\'inscrivent<input id="tnaN" type="range" min="4" max="40" value="' + prevu + '"></label><div id="tnaA">' + resume(f) + "</div></div>"
      + '<div class="tna-b"><button class="tdb-btn">' + (f.id ? "Enregistrer" : "Créer le brouillon") + '</button><button type="button" class="tdb-btn disc" data-t="fermer">Annuler</button><span class="tna-m ko" id="tnaM" role="status"></span></div></form>';
  }
  const lirePoules = t => poules[t.id] || (poules[t.id] = { l: (t.poules || []).map(p => p.l.map(x => x[0]).sort()), touche: false });
  function carte(t) {
    const b = (a, m, k) => '<button type="button" class="tdb-btn' + (k === undefined ? " disc" : k) + '" data-t="' + a + '" data-id="' + h(t.id) + '">' + m + "</button>", confirme = (a, m, c) => b(a, sur === a + t.id ? c : m); let s = '<article class="tna-c" data-id="' + h(t.id) + '"><h4>' + h(t.nom) + '</h4><p><span class="tna-e' + (t.phase === "brouillon" ? " b" : "") + '">' + PHASE[t.phase] + "</span></p>";
    s += "<p>Poules du " + jour(t.d) + " au " + jour(t.finP) + (t.n >= 4 ? ", fin le " + jour(t.fin) + (t.modifiable ? " avec les inscrits actuels" : "") : "") + ". Bornes : " + t.bornes.map(n => h(titre(n))).join(", ") + ", niveau " + t.nb + ".</p>";
    if (t.modifiable) {
      s += "<h5>" + pl(t.n, "inscrit", "inscrits") + '</h5><p>Touchez des initiales pour inscrire ou retirer. ' + (t.phase === "brouillon" ? "Une fois l'annonce publiée, chacun peut aussi s'inscrire." : "Chacun peut aussi s'inscrire depuis la page Arcade.") + "</p>" + (E.candidats.length ? '<div class="tna-p" role="group" aria-label="Joueurs">' + E.candidats.map(i => '<button type="button" data-i="' + h(i) + '" aria-pressed="' + t.inscrits.includes(i) + '">' + h(i) + "</button>").join("") + "</div>" : "<p>Aucun joueur n'a encore d'initiales : les inscriptions se feront depuis la page Arcade.</p>");
      if (t.n >= 4) {
        const P = lirePoules(t); s += "<h5>Poules</h5><p>" + (P.touche ? "Composition modifiée, pas encore enregistrée." : t.main ? "Composées à la main. Un inscrit de plus rejoint la poule la moins remplie." : (t.repris ? "Votre composition ne tenait plus après un départ (moins de trois joueurs) : le tirage au sort a repris. " : "") + "Tirage au sort provisoire : il change à chaque inscription, jusqu'au premier jour.") + '</p><div class="tna-q">' + P.l.map((L, p) => '<div class="' + (L.length < 3 ? "ko" : "") + '"><b>Poule ' + (p + 1) + "</b> (" + L.length + ')<ul>' + L.map(i => "<li><b>" + h(i) + '</b><select data-j="' + h(i) + '" aria-label="Poule de ' + h(i) + '">' + P.l.map((_, k) => '<option value="' + k + '"' + (k === p ? " selected" : "") + ">Poule " + (k + 1) + "</option>").join("") + "</select></li>").join("") + "</ul></div>").join("") + '</div><div class="tna-b">' + b("tirer", "Nouveau tirage au sort") + (P.touche ? b("poules", "Enregistrer ces poules", "") + b("defaire", "Défaire") : "") + "</div>";
      }
      s += '<div class="tna-b">' + (t.phase === "brouillon" ? b("publier", "Publier l'annonce", "") : b("retirer-annonce", "Retirer l'annonce")) + b("modifier", "Modifier les réglages") + confirme("supprimer", "Supprimer", "Confirmer la suppression") + "</div>";
    } else {
      if (t.podium) s += "<p>Vainqueur : <b>" + h(t.podium[0][0]) + "</b>, devant <b>" + h(t.podium[1][0]) + "</b>.</p>";
      if (t.tours) s += '<div class="tna-t" tabindex="0" role="group" aria-label="Tableau">' + t.tours.map(r => "<div><h5>" + r.nom + "</h5>" + r.m.concat(r.pf ? [Object.assign({ pf: 1 }, r.pf)] : []).map(d => "<p>" + (d.pf ? "Petite finale<br>" : "") + [["a", "x"], ["b", "y"]].map(([c, v]) => (d.g === c ? "<b>" : "") + (d[c] ? h(d[c]) + (d[v] !== null ? " : " + d[v] : d.b ? " : pas joué" : "") : "exempt") + (d.g === c ? "</b>" : "")).join("<br>") + "</p>").join("") + "</div>").join("") + "</div>";
      if (t.poules) s += '<h5>Poules</h5><div class="tna-q">' + t.poules.map((p, k) => "<div><b>Poule " + (k + 1) + "</b><ul>" + p.l.map((x, i) => "<li><b>" + h(x[0]) + "</b><span>" + String(x[1]).replace(".", ",") + (x[1] > 1 ? " victoires, " : " victoire, ") + x[3] + " / " + t.bornes.length + " jouées" + (i >= p.q ? "" : t.phase !== "poules" ? ", qualifié" : x[3] ? ", en place qualificative" : "") + "</span></li>").join("") + "</ul></div>").join("") + "</div>";
      s += '<div class="tna-b">' + confirme("supprimer", "Supprimer", "Confirmer : tout sera perdu") + "</div>";
    }
    return s + "</article>";
  }
  function dessiner() {
    if (!el || !el.isConnected) return; const foc = document.activeElement, id = el.contains(foc) ? foc.id || "" : null, dat = id === "" && foc.dataset ? Object.entries(foc.dataset).map(([k, v]) => "[data-" + k + '="' + CSS_(v) + '"]').join("") : "", art = id === "" && foc.closest("article");
    if (!E) { el.innerHTML = mot ? '<p class="tna-m ko">' + mot.t + '</p><button type="button" class="tdb-btn" data-t="relire">Réessayer</button>' : "<p>Lecture…</p>"; return; }
    el.innerHTML = '<div class="tna">' + (mot ? '<p class="tna-m' + (mot.ko ? " ko" : "") + '" role="status">' + mot.t + "</p>" : "") + (F ? formulaire() : '<div><button type="button" class="tdb-btn" data-t="neuf">Nouveau tournoi</button></div>') + E.tournois.filter(t => !F || t.id !== F.id).map(carte).join("") + (E.tournois.length || F ? "" : '<p class="tdb-vide">Aucun tournoi pour l\'instant.</p>') + "</div>";
    if (id) { const x = document.getElementById(id); if (x) x.focus({ preventScroll: true }); } else if (dat) { const o = art && el.querySelector('article[data-id="' + CSS_(art.dataset.id) + '"]') || el, x = o.querySelector(dat); if (x) x.focus({ preventScroll: true }); }
  }
  const CSS_ = v => window.CSS.escape(v);
  async function faire(t, bien) { if (occupe) return; occupe = true; const r = await envoyer(t); occupe = false; sur = ""; mot = r.e ? { t: r.e, ko: true } : bien ? { t: bien } : null; if (!r.e && t.id) delete poules[t.id]; dessiner(); return !r.e; }

  function toucher(e) {
    const p = e.target.closest("button"); if (!p) return;
    if (p.dataset.b) { const i = F.b.indexOf(p.dataset.b); if (i >= 0) F.b.splice(i, 1); else if (F.b.length < 5) F.b.push(p.dataset.b); else { document.getElementById("tnaM").textContent = "Cinq bornes au plus."; return; } p.setAttribute("aria-pressed", String(i < 0)); revoir(); return; }
    const a = p.closest("article"), t = a && E.tournois.find(x => x.id === a.dataset.id);
    if (p.dataset.i) { const i = p.dataset.i; return faire({ faire: "inscrits", id: t.id, liste: t.inscrits.includes(i) ? t.inscrits.filter(x => x !== i) : t.inscrits.filter(x => x !== "???").concat(i) }); }
    const q = p.dataset.t; if (!q) return; if (q !== "supprimer") sur = "";
    if (q === "relire") { mot = null; dessiner(); return lire(); } if (q === "neuf") { F = neuf(); mot = null; dessiner(); return document.getElementById("tnaNom").focus(); } if (q === "fermer") { F = null; mot = null; return dessiner(); }
    if (q === "modifier") { F = { id: t.id, nom: t.nom, d: t.d, dp: t.dp, dt: t.dt, np: t.np, q: t.q, b: [...t.bornes], f: [...t.finales], nb: t.nb, nf: t.nf, pf: t.pf }; prevu = Math.max(4, Math.min(40, t.n || prevu)); mot = null; dessiner(); return document.getElementById("tnaNom").focus(); }
    if (q === "defaire") { delete poules[t.id]; return dessiner(); }
    if (q === "poules") return faire({ faire: "poules", id: t.id, poules: poules[t.id].l }, "Poules enregistrées. " + (t.phase === "brouillon" ? "Chaque joueur sera prévenu à l'accueil à la publication." : "Chaque joueur en est prévenu à l'accueil."));
    if (q === "supprimer" && sur !== q + t.id) { sur = q + t.id; return dessiner(); }
    faire({ faire: q, id: t.id }, { publier: "Annonce publiée : le tournoi est visible sur la page Arcade, et chaque joueur inscrit est prévenu à l'accueil.", "retirer-annonce": "Annonce retirée : le tournoi redevient un brouillon.", tirer: "Nouveau tirage fait.", supprimer: "Tournoi supprimé." }[q]);
  }
  function revoir() { document.getElementById("tnaA").innerHTML = /^\d{4}-\d\d-\d\d$/.test(F.d) && F.b.length ? resume(F) : "<p>Choisissez une date et au moins une borne.</p>"; document.getElementById("tnaNo").textContent = prevu; document.getElementById("tnaM").textContent = ""; }
  function saisir(e) {
    const x = e.target; if (x.dataset.j) { const a = x.closest("article").dataset.id, P = poules[a]; P.l = P.l.map((L, k) => (k === +x.value ? [...new Set(L.concat(x.dataset.j))].sort() : L.filter(i => i !== x.dataset.j))); P.touche = true; return dessiner(); }
    if (!F || !x.id) return; const v = x.value; if (x.id === "tnaNom") F.nom = v; if (x.id === "tnaD") F.d = v; if (x.id === "tnaPf") F.pf = x.checked; if (x.id === "tnaN") prevu = +v; const k = { tnaNp: "np", tnaQ: "q", tnaDp: "dp", tnaDt: "dt", tnaNb: "nb", tnaNf: "nf" }[x.id]; if (k) F[k] = +v; const m = /^tnaF(\d)$/.exec(x.id); if (m) F.f[+m[1]] = v; if (x.id !== "tnaNom") revoir();
  }
  async function valider(e) {
    e.preventDefault(); const { id, ...conf } = F, M = document.getElementById("tnaM"); if (occupe) return; occupe = true; const r = await envoyer(id ? { faire: "modifier", id, conf } : { faire: "creer", conf }); occupe = false;
    if (r.e) { M.textContent = r.e; return; } F = null; if (id) delete poules[id]; mot = { t: id ? "Réglages enregistrés." : "Brouillon créé. Rien n'est visible des joueurs avant la publication." }; dessiner();
  }
  return (boite, c) => {
    if (!document.getElementById("tna-css")) { const s = document.createElement("style"); s.id = "tna-css"; s.textContent = CSS; document.head.append(s); }
    el = boite; code = c; el.onclick = toucher; el.oninput = saisir; el.onsubmit = valider; el.onkeydown = e => e.stopPropagation(); dessiner(); lire();
  };
})();
