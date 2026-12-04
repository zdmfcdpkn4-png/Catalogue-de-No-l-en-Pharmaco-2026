/* Rappel des gouttes et des portes à ouvrir (demande du pharmacien, 4 décembre). Propre au site, sans dépendance.
   Pour le seul joueur identifié sur l'appareil (PharmacoAcces, enigme.js) qui a encore une porte ouverte jamais lancée :
   - une banderole sous la citation du jour (.hero .pensee) : son meeple la traverse en trottinant, et elle liste, jour par
     jour, ce qu'il lui reste à ouvrir, dans l'ordre : la goutte du sapin d'abord, la porte ensuite. Une étiquette mène à
     la page concernée ;
   - un halo doré qui bat sur les gouttes à ouvrir dans le sapin (elles se balancent) et sur les portes à lancer dans le
     calendrier. Les sélecteurs sont posés dans une feuille de styles : rien n'est écrit dans le sapin ni dans le calendrier,
     le halo survit donc à leurs réaffichages.
   Lecture seule de /api/enigme avec le code gardé sur l'appareil (la même demande que la page), relue au retour sur
   l'onglet, au changement de page et quelques secondes après un geste dans le sapin ou les Pharmacogames, jamais pendant
   un chrono ni un jeu d'adresse. Rien pour un visiteur sans joueur identifié, ni en relecture, ni quand tout est ouvert.
   Mouvement réduit : meeple posé, halo fixe. « ?rappel=non » coupe tout. Sans ce fichier, rien ne change. */
(() => {
  if (new URLSearchParams(location.search).get("rappel") === "non") return;
  const API = "/api/enigme";
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const st = document.createElement("style"), halo = document.createElement("style");
  st.textContent = `
.rp{position:relative;max-width:58ch;margin:14px 0 0;padding:10px 14px 34px;overflow:hidden;border:3px solid #26076D;border-radius:14px;background:repeating-linear-gradient(135deg,#FFE9A8 0 14px,#FFDF85 14px 28px);color:#26076D;box-shadow:5px 5px 0 rgba(38,7,109,.35);transform:rotate(.5deg)}
.rp[hidden]{display:none}
.rp-t{margin:0;font:800 1.02rem/1.2 var(--display,inherit)}
.rp-s{margin:3px 0 0;font-size:.84rem;line-height:1.3}
.rp-l{display:flex;flex-direction:column;gap:6px;margin:8px 0 0;padding:0;list-style:none}
.rp-l li{display:flex;flex-wrap:wrap;align-items:center;gap:5px 6px;font-size:.86rem;font-weight:700}
.rp-l li>b{min-width:3.4em;font:600 .7rem/1.2 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase}
.rp-l i{font-style:normal;font-weight:800}
.rp-c{display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:3px 11px 4px;border:2.5px solid #26076D;border-radius:999px;font:800 .86rem/1.1 var(--display,inherit);color:#26076D;background:#FFFBF2;text-decoration:none;cursor:pointer;box-shadow:2px 2px 0 rgba(38,7,109,.35);animation:rpBat 1.6s ease-in-out infinite}
.rp-c.g{background:#BFE3C9}.rp-c.p{background:#D9CCFA}
.rp-c svg{width:12px;height:15px;flex:0 0 auto}
.rp-c:focus-visible{outline:3px solid #EC7739;outline-offset:2px}
.rp-l em{font-style:normal;font:600 .68rem/1.2 var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:#EC7739;color:#fff}
.rp-pi{position:absolute;left:0;right:0;bottom:0;height:30px;border-top:2px dashed rgba(38,7,109,.45);pointer-events:none}
.rp-m{position:absolute;left:0;bottom:1px;display:flex;align-items:flex-end;gap:3px;animation:rpTrot 11s linear infinite}
.rp-m>span:first-child{display:block;width:30px;height:30px;animation:rpSaut .42s ease-in-out infinite alternate}
.rp-m svg,.rp-m img{display:block;width:100%;height:100%}
.rp-m .rp-b{margin:0 0 12px;padding:1px 6px 2px;border:2px solid #26076D;border-radius:9px 9px 9px 2px;background:#FFFBF2;font:800 .68rem/1.2 var(--display,inherit);white-space:nowrap}
@keyframes rpTrot{0%{transform:translateX(-90px)}100%{transform:translateX(calc(58ch + 40px))}}
@keyframes rpSaut{0%{transform:translateY(0) rotate(-5deg)}100%{transform:translateY(-6px) rotate(5deg)}}
@keyframes rpBat{0%,100%{box-shadow:2px 2px 0 rgba(38,7,109,.35),0 0 0 0 rgba(236,119,57,0)}50%{box-shadow:2px 2px 0 rgba(38,7,109,.35),0 0 0 5px rgba(236,119,57,.5)}}
@keyframes rpHaloP{0%,100%{filter:drop-shadow(0 0 2px #FFD84A) drop-shadow(2px 3px 0 rgba(38,7,109,.28))}50%{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 14px #FFC400) drop-shadow(0 0 22px #FF9D2E)}}
@keyframes rpHaloG{0%,100%{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 9px #FFC400)}50%{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 18px #FFC400) drop-shadow(0 0 30px #FF8A1E)}}
@keyframes rpBalance{0%,100%{transform:rotate(-8deg) scale(1)}50%{transform:rotate(8deg) scale(1.14)}}
@keyframes rpCadre{0%,100%{opacity:.45;fill:rgba(255,216,74,.18)}50%{opacity:1;fill:rgba(255,216,74,.6)}}
@media (prefers-reduced-motion:reduce){.rp-c,.rp-m,.rp-m>span:first-child{animation:none}.rp-m{left:auto;right:10px}}
@media print{.rp{display:none}}`;
  document.head.append(st, halo);

  const A = () => window.PharmacoAcces;
  const GOUTTE = '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9 1C8 6 2 10 2 14.5a7 7 0 0 0 14 0C16 10 10 6 9 1Z" fill="#26076D"/></svg>';
  const PORTE = '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M3 21V8a6 6 0 0 1 12 0v13Z" fill="#26076D"/><circle cx="12" cy="13" r="1.4" fill="#FFFBF2"/></svg>';
  const date = iso => { const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(iso || ""); return m ? Number(m[2]) + "/" + m[1] : ""; };
  // Porte ouverte que le joueur n'a jamais lancée : ni note, ni réponse, ni chrono parti, ni question déjà jouée.
  const jamais = p => p.etat === "ouverte" && (
    p.type === "jeu" ? !(p.scores && p.scores.length) && !(p.duo && p.duo.i > 1)
      : p.type === "duo" || p.type === "quiz" ? false
        : p.rep === undefined && !p.hors && p.reste === undefined && !(p.quiz && p.quiz.i > 1));

  let bloc = null, tour = 0, attente = 0, dessinCle = "", dessinSvg = "";
  const cacher = () => { halo.textContent = ""; if (bloc) bloc.hidden = true; };
  const occupe = () => Boolean(document.querySelector("#egTime, .eg-ill.jeu"));

  function montrer(pseudo, L, P) {
    const ancre = document.querySelector(".hero .pensee");
    if (!ancre) return;
    if (!bloc) {
      bloc = document.createElement("aside");
      bloc.className = "rp"; bloc.setAttribute("aria-label", "Rappel : gouttes et portes à ouvrir");
      bloc.addEventListener("click", e => { const a = e.target.closest("a[data-rp]"); if (a) setTimeout(() => { const c = document.querySelector(a.dataset.rp); if (c) c.scrollIntoView({ block: "center" }); }, 450); });
    }
    if (ancre.nextElementSibling !== bloc) ancre.after(bloc);
    const oublis = L.filter(x => x.vieux).length, n = L.length;
    bloc.innerHTML = '<p class="rp-t">Psst, ' + h(pseudo) + " ! " + (n > 1 ? n + " portes vous attendent encore" : "Une porte vous attend encore") + ".</p>"
      + '<p class="rp-s">Posologie : <b>la goutte du sapin d\'abord</b>, <b>la porte ensuite</b>' + (oublis ? ", en commençant par la plus ancienne" : "") + ".</p>"
      + '<ul class="rp-l">' + L.map(x => "<li><b>Le " + x.n + (x.n === 1 ? "er" : "") + "</b>"
        + (x.goutte ? '<a class="rp-c g" href="#sapin" data-rp=\'#avTree [data-d="' + x.n + '"]\'>' + GOUTTE + "Goutte " + x.n + '</a><i aria-hidden="true">puis</i>' : "")
        + '<a class="rp-c p" href="#pharmacogames" data-rp=\'#egGrid [data-n="' + x.n + '"]\'>' + PORTE + "Porte " + x.n + "</a>"
        + (x.vieux ? "<em>oubliée" + (x.ferme ? ", ferme le " + h(x.ferme) + " au soir" : "") + "</em>" : "") + "</li>").join("") + "</ul>"
      + '<div class="rp-pi" aria-hidden="true"><div class="rp-m"><span></span><span class="rp-b">' + (L.some(x => x.goutte) ? "La goutte d'abord !" : "À vos portes !") + "</span></div></div>";
    bloc.hidden = false;
    // Le meeple du joueur ; l'icône du site tant que son dessin n'est pas arrivé (ou s'il n'en a pas).
    const cadre = bloc.querySelector(".rp-m>span"), id = P && Array.isArray(P.a) ? { avatar: P.a, brigade: P.b } : null;
    cadre.innerHTML = dessinSvg || '<img src="img/apple-touch-icon.png" alt="">';
    const cle = id && id.avatar ? pseudo + "|" + id.avatar.join(",") : "";
    if (cle && cle !== dessinCle && A().dessin) {
      Promise.resolve(A().dessin(id.avatar, id.brigade)).then(s => {
        if (typeof s !== "string" || !/^\s*<svg/i.test(s)) return;
        dessinCle = cle; dessinSvg = s; const c = bloc && bloc.querySelector(".rp-m>span"); if (c) c.innerHTML = s;
      }).catch(() => {});
    }
    // Halos : gouttes à ouvrir (elles se balancent), portes à lancer.
    const g = L.filter(x => x.goutte).map(x => x.n), calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const sg = suf => g.map(n => '#avTree .dp[data-d="' + n + '"]' + suf).join(","), sp = suf => L.map(x => '#egGrid .eg-cell[data-n="' + x.n + '"]' + suf).join(",");
    halo.textContent = (g.length ? sg(":not(.pop):not(.shake) .lift") + "{transform-origin:50% 0;animation:" + (calme ? "none" : "rpBalance 1.5s ease-in-out infinite,rpHaloG 1.5s ease-in-out infinite") + ";filter:drop-shadow(0 0 4px #fff) drop-shadow(0 0 14px #FFC400)}"
      + sg(" .fr") + "{opacity:1;stroke:#FFD21F;stroke-width:5;stroke-dasharray:none;fill:rgba(255,216,74,.4);animation:" + (calme ? "none" : "rpCadre 1.5s ease-in-out infinite") + "}" : "")
      + sp(" .eg-door") + "{animation:" + (calme ? "none" : "rpHaloP 1.3s ease-in-out infinite") + ";filter:drop-shadow(0 0 8px #FFC400) drop-shadow(2px 3px 0 rgba(38,7,109,.28))}";
  }

  async function lire() {
    const acces = A(), code = acces && acces.code && acces.code(), id = code && acces.identite && acces.identite();
    if (!id || !id.pseudo) return cacher();
    if (occupe()) return;
    const moi = ++tour;
    let j = null;
    try { const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: id.pseudo }), cache: "no-store" }); j = r.ok ? await r.json() : null; } catch (e) { j = null; }
    if (moi !== tour) return;
    if (!j || j.relecture || !Array.isArray(j.portes)) return cacher();
    const gouttes = new Set(Array.isArray(j.sapin) ? j.sapin.map(Number) : []), ouvertes = j.portes.filter(p => p.etat === "ouverte");
    const auj = ouvertes.reduce((m, p) => Math.max(m, p.n), 0);
    const L = ouvertes.filter(jamais).sort((a, b) => a.n - b.n).map(p => ({ n: p.n, goutte: !gouttes.has(p.n), vieux: p.n < auj, ferme: date(p.ferme) }));
    if (!L.length) return cacher();
    montrer(id.pseudo, L, j.profil);
  }
  const bientot = ms => { clearTimeout(attente); attente = setTimeout(lire, ms); };

  const depart = () => {
    lire();
    window.addEventListener("hashchange", () => bientot(600));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) bientot(300); });
    // Un geste dans le sapin ou les Pharmacogames peut ouvrir une goutte, lancer une porte, connecter ou déconnecter le joueur.
    document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#avent, #pharmacogames, .pm-haut, .modal, dialog")) bientot(3000); }, true);
  };
  // enigme.js pose PharmacoAcces après sa propre demande au serveur : on l'attend un peu, sans insister.
  let essais = 0;
  const guetter = () => { if (A()) return depart(); if (++essais < 40) setTimeout(guetter, 500); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guetter); else guetter();
})();
