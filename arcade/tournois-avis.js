/* Avis à l'accueil (demandes du pharmacien, 31 décembre) : tour d'élimination à jouer, défi à relever (api/_defis.js), et avis de poule : un joueur connecté placé dans la poule d'un tournoi publié en est informé
   au-dessus de l'affiche de la salle d'arcade, avec un lien vers son tournoi. Un brouillon ne prévient personne. L'avis part quand ses essais
   de poule sont joués, à la fin des poules, ou s'il se retire. Chargé par jeux-carrousel.js, seulement si un tournoi est annoncé ou en cours, ou si un défi est ouvert.
   Une fenêtre animée (arcade/inscriptions.js, chargée au toucher) montre les volontaires, puis le tirage au sort dès la clôture.
   Le serveur décide de tout (action « tournois », lecture seule) : rien n'est gardé sur l'appareil. */
window.PharmacoTournoisAvis = (() => {
  "use strict";
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), q = s => document.querySelector(s), accueil = () => !location.hash || location.hash === "#";
  const jour = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(/ 1 /, " 1er "), suite = L => (L.length > 1 ? L.slice(0, -1).join(", ") + " et " : "") + L[L.length - 1];
  const CSS = `.tn-av{display:grid;gap:10px;width:100%;max-width:58ch;margin:18px 0 0;font:600 .92rem/1.3 var(--display,sans-serif)}.tn-av[hidden]{display:none}
.tn-av a{display:flex;align-items:center;gap:12px;min-height:44px;padding:12px 14px;border:4px solid #26076D;border-radius:18px;color:#26076D;background:#FFF3B8;box-shadow:6px 6px 0 var(--shadow,#0003);text-decoration:none}
.tn-av b{display:block;margin-bottom:3px;font:400 1.25rem/1.05 "Lilita One",var(--display,sans-serif);text-wrap:balance}.tn-av .tn-to{margin:0 0 2px;font:800 1em/1.3 var(--display,sans-serif)}.tn-av span{flex:1;min-width:0;overflow-wrap:anywhere}.tn-av svg{flex:none;width:34px}
.tn-av em{flex:none;padding:10px 14px 11px;border-radius:13px;font:400 1.08rem/1 "Lilita One",var(--display,sans-serif);color:#fff;background:#26076D}.tn-av a:focus-visible{outline:3px solid #EC7739;outline-offset:4px}.tn-av i{display:block;font-style:normal}.tn-av i+i{margin-top:4px;padding-top:4px;border-top:1px solid rgba(38,7,109,.25)}.tn-av i strong{font-weight:800}.tn-ap{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:10px 12px;padding:12px 14px;border:4px solid #26076D;border-radius:18px;color:#26076D;background:#FFF3B8;box-shadow:6px 6px 0 var(--shadow,#0003)}.tn-ap p{grid-column:1/-1;display:flex;gap:10px;margin:0}.tn-ap button{flex:1;min-height:44px;padding:6px 10px;border:0;border-radius:13px;font:400 1.08rem/1 "Lilita One",var(--display,sans-serif);color:#fff;background:#26076D;cursor:pointer}.tn-ap button+button{color:#26076D;background:#fff;box-shadow:inset 0 0 0 2px #26076D}.tn-ap button:focus-visible{outline:3px solid #EC7739;outline-offset:3px}.tn-ap .tn-sa{grid-column:1/-1}.tn-sa{min-height:46px;padding:8px 14px 10px;border:4px solid #26076D;border-radius:18px;font:400 1.12rem/1.1 "Lilita One",var(--display,sans-serif);color:#26076D;background:#FFFBF2;box-shadow:6px 6px 0 var(--shadow,#0003);cursor:pointer}.tn-ap .tn-sa{color:#2B1400;background:#F2BC38;box-shadow:inset 0 -3px 0 #B8750F}.tn-sa:focus-visible{outline:3px solid #EC7739;outline-offset:3px}@media(max-width:380px){.tn-av svg{display:none}}`;
  const COUPE = '<svg viewBox="0 0 34 38" aria-hidden="true"><path d="M8 7H3c0 8 3 11 8 12M26 7h5c0 8-3 11-8 12" fill="none" stroke="#7A4306" stroke-width="3"/><path d="M7 3h20v10c0 7-4 11-10 11S7 20 7 13z" fill="#E3A92B" stroke="#7A4306" stroke-width="2"/><path d="M15 24h4v6h-4z" fill="#7A4306"/><path d="M9 30h16v5H9z" fill="#26076D"/></svg>';
  let el = null, L0 = [], numero = 0, der = 0, G = {}; const nm = i => h(G[i] ? G[i][0] : i);
  const quand = t => { const d = new Date(t), o = { timeZone: "Europe/Paris" }; return d.toLocaleDateString("fr-FR", { ...o, weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ") + " à " + d.toLocaleTimeString("fr-FR", { ...o, hour: "numeric", minute: "2-digit" }).replace(":", " h "); }, reste = t => t.jouer.reduce((a, e) => a + e.reste, 0), encore = n => "Encore " + n + " essai" + (n > 1 ? "s" : "") + " à jouer, jusqu'au ";
  // Élimination : le duel du joueur au tour en cours (petite finale comprise), s'il lui reste des essais, ou s'il passe le tour sans jouer.
  const duel = t => { const T = t.phase === "tour" && t.tours && t.tours[t.t]; if (!T) return null; const pf = T.pf && T.pf.moi, d = pf ? T.pf : T.m.find(x => x.moi); return d && (!d.b || reste(t)) ? { nom: pf ? "Petite finale" : T.nom, au: T.au, contre: d.b && (d.moi === "a" ? d.b : d.a) } : null; };
  // Élimination directe : le premier duel est connu dès la clôture.
  const premier = t => { const d = t.tours && t.tours[0].m.find(x => x.moi), a = d && (d.moi === "a" ? d.b : d.a); return !d ? "" : a ? "Votre premier adversaire : " + (a === "???" ? "anonyme" : nm(a)) + ". " : "Vous passez le premier tour sans jouer. "; };
  function texte(t) {
    const d = duel(t); if (d) return "<b class=\"tn-to\">" + h(d.nom) + "</b>" + (d.contre ? (d.contre === "???" ? "" : "Contre " + nm(d.contre) + ". ") + encore(reste(t)) + jour(d.au) + " au soir." : "Vous passez ce tour sans jouer. Le suivant commence après le " + jour(d.au) + ".");
    const P = t.poule, A = P ? P.avec.filter(i => i !== "???") : [], ou = P ? "Vous êtes en poule " + P.n + (A.length ? " avec " + suite(A.map(nm)) : "") + ". " : "";
    if (t.phase === "inscriptions") return (ou || premier(t) || "Vous participez : " + (Object.keys(G).length ? t.ferme ? "" : "le tirage aura lieu à la clôture. " : "votre poule sera fixée au premier jour. ")) + "Premier essai le " + jour(t.d) + ".";
    return ou + encore(reste(t)) + jour(t.finP) + " au soir.";
  }
  // Plusieurs rendez-vous le même jour : un seul avis, une ligne chacun, trois au plus.
  const bref = d => new Date(typeof d === "string" ? d + "T12:00:00Z" : d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: typeof d === "string" ? "UTC" : "Europe/Paris" }).replace(/ 1 /, " 1er ");
  const court = t => { const d = duel(t), n = reste(t); return d ? h(d.nom) + (d.contre && d.contre !== "???" ? " contre " + nm(d.contre) : "") + (n ? ", " + n + " essai" + (n > 1 ? "s" : "") + " jusqu'au " + bref(d.au) : ", tour passé sans jouer") : t.phase === "inscriptions" ? "premier essai le " + bref(t.d) : n + " essai" + (n > 1 ? "s" : "") + " jusqu'au " + bref(t.finP); };
  function reunir(L, F) {
    const X = F.map(d => "<strong>" + (d.contre === "???" ? "Un défi" : nm(d.contre) + (d.echelle ? " vise votre place" : " vous défie")) + "</strong> : " + d.reste + " essai" + (d.reste > 1 ? "s" : "") + " jusqu'au " + bref(d.fin)).concat(L.map(t => "<strong>" + h(t.nom) + "</strong> : " + court(t)));
    return '<a href="#arcade">' + COUPE + "<span><b>On vous attend à l'arcade</b>" + X.slice(0, 3).map(x => "<i>" + x + (/\.$/.test(x) ? "" : ".") + "</i>").join("") + (X.length > 3 ? "<i>Et " + (X.length - 3) + " de plus.</i>" : "") + "</span><em>" + (F.length || L.some(reste) ? "Jouer" : "Voir") + "</em></a>";
  }
  async function lire() {
    const no = ++numero, A = window.PharmacoAcces, m = A && A.identite && A.identite(), code = m && A.code && A.code(); der = Date.now(); let L = [], F = [], O = [];
    if (code) try {
      const r = await fetch("/api/arcade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "tournois", code, prenom: m.pseudo }) }); if (r.status >= 500) return;
      const j = r.ok ? await r.json() : {}; G = j.gens || {}; L0 = j.gens && j.o || []; O = (j.gens && j.o || []).filter(t => t.phase === "inscriptions" && !t.moi && !t.ferme && t.invite !== 0).sort((a, b) => b.invite - a.invite || (a.d < b.d ? -1 : 1)).slice(0, 1); L = (j.o || []).filter(t => t.moi && (t.phase === "inscriptions" || t.phase === "poules" && reste(t) || duel(t))).sort((a, b) => (a.d < b.d ? -1 : 1));
      F = (j.f && j.f.L || []).filter(d => !d.fini && d.reste && d.recu); // défis à relever
    } catch (e) { return; } // panne passagère : l'avis déjà affiché reste
    if (no !== numero) return; const p = q(".hero .jc-une") || q(".hero .pensee"); if (!p || !L.length && !F.length && !O.length && !el) return;
    if (!el) { const s = document.createElement("style"); s.textContent = CSS; document.head.append(s); el = document.createElement("div"); el.className = "tn-av"; el.setAttribute("role", "status"); el.onclick = e => { const b = e.target.closest("button[data-r]"); if (b) repondre(b); const s = e.target.closest("button[data-s]"); if (s) salle(s); }; }
    if (!el.isConnected) p.insertAdjacentElement(p.matches(".jc-une") ? "beforebegin" : "afterend", el);
    el.innerHTML = O.map(appel).join("") + (L.length + F.length > 1 ? reunir(L, F) : L.map(t => '<a href="#arcade">' + COUPE + "<span><b>" + h(t.nom) + "</b>" + texte(t) + "</span><em>" + (reste(t) ? "Jouer" : "Voir") + "</em></a>").concat(F.map(d => '<a href="#arcade">' + COUPE + "<span><b>" + (d.contre === "???" ? "Un défi vous attend" : nm(d.contre) + (d.echelle ? " vise votre place" : " vous défie")) + "</b>" + (d.echelle ? "Défi d'échelle. " : "") + encore(d.reste) + quand(d.fin) + ".</span><em>Jouer</em></a>")).join("")) + L.filter(t => t.phase === "inscriptions" && L0.includes(t)).slice(0, 1).map(entree).join(""); voir();
  }
  // Appel à volontaires : à tout joueur connecté qui n'a pas encore répondu, invité ou non. « Pas cette fois » est gardé par le serveur : plus d'avis ensuite.
  const appel = t => '<div class="tn-ap" data-id="' + h(t.id) + '">' + COUPE + "<span><b>" + h(t.nom) + "</b>" + (t.invite === 1 ? "Vous êtes invité. " : "On cherche des volontaires. ") + (t.n ? t.n + " inscrit" + (t.n > 1 ? "s" : "") + ", " : "I") + (t.n ? "i" : "") + "nscriptions jusqu'au " + jour(t.clot) + ' au soir.</span><p><button type="button" data-r="inscrire">Je participe</button><button type="button" data-r="decliner">Pas cette fois</button></p>' + entree(t) + "</div>";
  // La fenêtre des inscriptions et du tirage.
  const entree = t => '<button type="button" class="tn-sa" data-s="' + h(t.id) + '">' + (t.tirage && !t.tirage.main && t.tirage.P.length > 1 ? "Voir le tirage au sort" : t.tirage ? "Voir la répartition" : "Entrer dans la salle d'inscription") + "</button>";
  function salle(b) {
    const A = window.PharmacoAcces, t = L0.find(x => x.id === b.dataset.s), m = A && A.identite && A.identite(); if (!t || !m) return;
    const agir = async (action, plus) => { try { const r = await fetch("/api/arcade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, tournoi: t.id, code: A.code(), prenom: m.pseudo, ...plus }) }), j = await r.json().catch(() => ({})); return r.ok ? { t: (j.o || []).find(x => x.id === t.id), gens: j.gens } : { e: r.status < 500 && j.error || "serveur" }; } catch (e) { return { e: "serveur" }; } };
    const ouvrir = () => window.PharmacoInscriptions.ouvrir({ t, gens: G, agir, fin: lire }); if (window.PharmacoInscriptions) return ouvrir(); b.disabled = true;
    document.head.append(Object.assign(document.createElement("script"), { src: "arcade/inscriptions.js", onload: () => { b.disabled = false; ouvrir(); }, onerror() { b.disabled = false; this.remove(); } }));
  }
  async function repondre(b) {
    const A = window.PharmacoAcces, m = A && A.identite && A.identite(), z = b.closest(".tn-ap"); if (!m || b.disabled) return; z.querySelectorAll("button").forEach(x => { x.disabled = true; }); let r = null, j = {};
    try { r = await fetch("/api/arcade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: b.dataset.r, tournoi: z.dataset.id, code: A.code(), prenom: m.pseudo }) }); j = await r.json(); } catch (e) { /* dit dessous */ }
    if (r && r.ok) return lire(); if (j.error === "initiales") { location.hash = "#arcade"; return; } // pas encore d'initiales : la page Arcade les demande
    z.querySelectorAll("button").forEach(x => { x.disabled = false; }); z.querySelector("span").lastChild.textContent = j.error === "cloture" || j.error === "close" ? "Les inscriptions viennent de fermer." : "Le serveur ne répond pas : réessayez dans un instant.";
  }
  const voir = () => { if (el) el.hidden = !accueil() || !el.firstChild; };
  addEventListener("pharmaco-joueur", () => { if (el) el.innerHTML = ""; voir(); lire(); });
  addEventListener("hashchange", () => { voir(); if (accueil()) lire(); }); // de retour de la salle : essais restants relus
  document.addEventListener("visibilitychange", () => { if (!document.hidden && accueil() && Date.now() - der > 60000) lire(); });
  return lire;
})();
