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
.rp{position:relative;max-width:60ch;margin:26px 0 6px;color:#2A0B5E}
.rp[hidden]{display:none}
.rp-fil{position:absolute;left:0;right:0;top:-20px;height:26px;pointer-events:none}
.rp-fil i{position:absolute;top:0;width:2px;height:24px;background:linear-gradient(#8a6a2c,#4d3912);box-shadow:1px 0 0 rgba(255,255,255,.35)}
.rp-fil i:first-child{left:26px;transform:rotate(9deg)}.rp-fil i:last-child{right:26px;transform:rotate(-9deg)}
.rp-fil i::before{content:"";position:absolute;left:-6px;top:-7px;width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 12%,#ff8a70 22%,#d6321f 58%,#7c1208 100%);box-shadow:0 3px 4px rgba(0,0,0,.4)}
.rp-toile{position:relative;transform-origin:50% -18px;animation:rpVent 5s ease-in-out infinite}
.rp-toile::before,.rp-toile::after{content:"";position:absolute;top:16px;bottom:-9px;width:26px;background:linear-gradient(#c98a12,#8d5c05);z-index:-1}
.rp-toile::before{left:-13px;clip-path:polygon(100% 0,100% 100%,0 100%,45% 50%,0 9px)}
.rp-toile::after{right:-13px;clip-path:polygon(0 0,0 100%,100% 100%,55% 50%,100% 9px)}
.rp-in{position:relative;overflow:hidden;padding:12px 16px 66px;border-radius:10px 10px 16px 16px;border:2px solid #7a4d00;
background:linear-gradient(90deg,rgba(120,70,0,.2),rgba(255,255,255,0) 7%,rgba(255,255,255,.34) 20%,rgba(255,255,255,0) 33%,rgba(120,70,0,.13) 50%,rgba(255,255,255,0) 64%,rgba(255,255,255,.3) 80%,rgba(255,255,255,0) 92%,rgba(120,70,0,.22)),linear-gradient(180deg,#FFE9A0,#FFD257 58%,#F4B62C);
box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -12px 16px rgba(140,80,0,.24),0 3px 0 #a56a06,0 14px 16px -5px rgba(38,7,109,.5)}
.rp-in::before{content:"";position:absolute;inset:5px;border:2px dashed rgba(122,77,0,.5);border-radius:6px 6px 11px 11px;pointer-events:none}
.rp-in::after{content:"";position:absolute;top:-20%;bottom:-20%;left:-45%;width:30%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.6),rgba(255,255,255,0));transform:skewX(-18deg);animation:rpReflet 5.5s ease-in-out infinite;pointer-events:none}
.rp-tete{display:flex;align-items:center;gap:10px}
.rp-tamp{flex:0 0 auto;padding:4px 8px 5px;border:2.5px solid #C2321C;border-radius:8px;color:#C2321C;font:800 .64rem/1.05 var(--mono,monospace);letter-spacing:.07em;text-transform:uppercase;text-align:center;transform:rotate(-8deg);box-shadow:inset 0 0 0 1.5px rgba(194,50,28,.35);opacity:.92}
.rp-t{margin:0;font:800 1.06rem/1.18 var(--display,inherit);text-shadow:0 1px 0 rgba(255,255,255,.65)}
.rp-s{margin:6px 0 0;font-size:.85rem;line-height:1.3}
.rp-br{margin:4px 0 0;font:600 .7rem/1.3 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase}
.rp-l{position:relative;display:flex;flex-direction:column;gap:9px;margin:10px 0 0;padding:0;list-style:none}
.rp-l li{display:flex;flex-wrap:wrap;align-items:center;gap:7px 7px;font-size:.86rem;font-weight:700}
.rp-l li>b{min-width:3.3em;font:600 .7rem/1.2 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase}
.rp-l i{font-style:normal;font-weight:800}
.rp-c{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:4px 14px 6px;border:2px solid #26076D;border-radius:999px;font:800 .9rem/1.1 var(--display,inherit);color:#26076D;text-decoration:none;cursor:pointer;transition:transform .12s,box-shadow .12s;animation:rpBat 1.6s ease-in-out infinite}
.rp-c.g{background:radial-gradient(120% 90% at 30% 0,#fff 0,rgba(255,255,255,0) 46%),linear-gradient(#D5F3DF,#8FD3A9 62%,#62B886);--o:#2f7d53}
.rp-c.p{background:radial-gradient(120% 90% at 30% 0,#fff 0,rgba(255,255,255,0) 46%),linear-gradient(#EFE6FF,#C2ADF4 62%,#9C82E2);--o:#5a3fb0}
.rp-c:active{transform:translateY(3px)}
.rp-c svg{width:13px;height:16px;flex:0 0 auto;filter:drop-shadow(0 1px 0 rgba(255,255,255,.7))}
.rp-c:focus-visible{outline:3px solid #EC7739;outline-offset:3px}
.rp-l em{font-style:normal;font:600 .66rem/1.2 var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase;padding:3px 7px;border-radius:6px;background:linear-gradient(#F58A4E,#D9571C);color:#fff;box-shadow:0 2px 0 #9c3a0d;transform:rotate(-2deg)}
.rp-pi{position:absolute;left:0;right:0;bottom:0;height:44px;pointer-events:none}
.rp-pi::before{content:"";position:absolute;left:8px;right:8px;bottom:6px;height:7px;border-radius:4px;background:linear-gradient(#b98343,#7d5220 55%,#5c3a12);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 3px 4px rgba(60,30,0,.45)}
.rp-m{position:absolute;left:0;bottom:12px;display:flex;align-items:flex-end;gap:4px;animation:rpTrot 16s linear infinite}
.rp-mm{position:relative;display:block;width:34px;height:34px}
.rp-mm::after{content:"";position:absolute;left:5px;right:5px;bottom:-4px;height:6px;border-radius:50%;background:rgba(60,30,0,.45);filter:blur(1.5px);animation:rpOmbre .42s ease-in-out infinite alternate}
.rp-mm>span{display:block;width:100%;height:100%;animation:rpSaut .42s ease-in-out infinite alternate;filter:drop-shadow(0 2px 1px rgba(60,30,0,.35))}
.rp-m.retour .rp-mm>span{scale:-1 1}
.rp-m svg,.rp-m img{display:block;width:100%;height:100%}
.rp-b{margin:0 0 16px;padding:2px 8px 3px;border:2px solid #26076D;border-radius:10px 10px 10px 2px;background:linear-gradient(#fff,#F3ECFF);font:800 .7rem/1.2 var(--display,inherit);white-space:nowrap;box-shadow:0 3px 0 rgba(38,7,109,.3)}
.rp-m.retour{flex-direction:row-reverse}.rp-m.retour .rp-b{border-radius:10px 10px 2px 10px}
@keyframes rpTrot{0%{left:-150px}100%{left:100%}}
@keyframes rpTrotR{0%{left:100%}100%{left:-150px}}
.rp-m.retour{animation-name:rpTrotR}
@keyframes rpSaut{0%{transform:translateY(0) rotate(-6deg)}100%{transform:translateY(-8px) rotate(6deg)}}
@keyframes rpOmbre{0%{transform:scale(1);opacity:1}100%{transform:scale(.6);opacity:.5}}
@keyframes rpVent{0%,100%{transform:rotate(-.9deg)}50%{transform:rotate(.9deg)}}
@keyframes rpReflet{0%,55%{left:-45%}85%,100%{left:125%}}
@keyframes rpBat{0%,100%{box-shadow:inset 0 2px 0 rgba(255,255,255,.8),inset 0 -3px 0 rgba(0,0,0,.12),0 4px 0 var(--o),0 6px 6px rgba(38,7,109,.35),0 0 0 0 rgba(236,119,57,0)}50%{box-shadow:inset 0 2px 0 rgba(255,255,255,.8),inset 0 -3px 0 rgba(0,0,0,.12),0 4px 0 var(--o),0 6px 6px rgba(38,7,109,.35),0 0 0 6px rgba(236,119,57,.55)}}
@keyframes rpHaloP{0%,100%{filter:drop-shadow(0 0 2px #FFD84A) drop-shadow(2px 3px 0 rgba(38,7,109,.28))}50%{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 14px #FFC400) drop-shadow(0 0 22px #FF9D2E)}}
@keyframes rpHaloG{0%,100%{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 9px #FFC400)}50%{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 18px #FFC400) drop-shadow(0 0 30px #FF8A1E)}}
@keyframes rpBalance{0%,100%{transform:rotate(-8deg) scale(1)}50%{transform:rotate(8deg) scale(1.14)}}
@keyframes rpCadre{0%,100%{opacity:.45;fill:rgba(255,216,74,.18)}50%{opacity:1;fill:rgba(255,216,74,.6)}}
@media (prefers-reduced-motion:reduce){.rp-toile,.rp-in::after,.rp-m,.rp-mm>span,.rp-mm::after{animation:none}.rp-c{animation-duration:0s}.rp-m{left:auto;right:12px}}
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

  let bloc = null, tour = 0, attente = 0, dessinCle = "", dessinSvg = "", signe = "", bulles = [], tourB = 0;
  const cacher = () => { halo.textContent = ""; if (bloc) { bloc.hidden = true; bloc.innerHTML = ""; } };
  const occupe = () => Boolean(document.querySelector("#egTime, .eg-ill.jeu"));

  function montrer(pseudo, L, P, noms, groupe) {
    const ancre = document.querySelector(".hero .pensee");
    if (!ancre) return;
    if (!bloc) {
      bloc = document.createElement("aside");
      bloc.className = "rp"; bloc.setAttribute("aria-label", "Rappel : gouttes et portes à ouvrir");
      bloc.addEventListener("click", e => { const a = e.target.closest("a[data-rp]"); if (a) setTimeout(() => { const c = document.querySelector(a.dataset.rp); if (c) c.scrollIntoView({ block: "center" }); }, 450); });
    }
    if (ancre.nextElementSibling !== bloc) ancre.after(bloc);
    const oublis = L.filter(x => x.vieux), n = L.length, id = P && Array.isArray(P.a) ? { avatar: P.a, brigade: P.b } : null;
    const sig = pseudo + "|" + JSON.stringify(L) + "|" + (id ? id.avatar.join(",") : "");
    if (sig !== signe || !bloc.firstChild) {
      signe = sig;
      // Accroche tirée au sort parmi celles qui collent à la situation du joueur, la même toute la journée.
      const de = [...(pseudo + new Date().getDate())].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const T = oublis.length
        ? [pseudo + ", la porte " + oublis[0].n + " prend la poussière !", "Alerte observance : " + pseudo + " a sauté " + (oublis.length > 1 ? oublis.length + " prises" : "une prise") + " !", pseudo + ", la porte " + oublis[0].n + " vous attend depuis le " + oublis[0].n + (oublis[0].n === 1 ? "er" : "") + ". Elle s'impatiente."]
        : ["Psst, " + pseudo + " ! Votre dose du jour n'est pas administrée.", pseudo + ", la porte " + L[0].n + " est libérée. Il ne manque que vous.", "Ordonnance du jour pour " + pseudo + " : à honorer avant péremption."];
      bulles = (L.some(x => x.goutte) ? ["La goutte d'abord !", "Puis la porte !"] : ["À vos portes !"]).concat(["Psst, " + pseudo + " !", "Observance !", n > 1 ? n + " portes, quand même…" : "Une seule porte, allez !", "Je repasse, hein.", "Ne me faites pas courir !"]);
      tourB = 0;
      bloc.innerHTML = '<div class="rp-fil" aria-hidden="true"><i></i><i></i></div><div class="rp-toile"><div class="rp-in">'
        + '<div class="rp-tete"><span class="rp-tamp" aria-hidden="true">Rappel<br>de prise</span><p class="rp-t">' + h(T[de % T.length]) + "</p></div>"
        + '<p class="rp-br" hidden></p>'
        + '<p class="rp-s">Posologie : <b>la goutte du sapin d\'abord</b>, <b>la porte ensuite</b>' + (oublis.length ? ", en commençant par la plus ancienne" : "") + ". " + (n > 1 ? "Il vous en reste " + n + "." : "") + "</p>"
        + '<ul class="rp-l">' + L.map(x => "<li><b>Le " + x.n + (x.n === 1 ? "er" : "") + "</b>"
          + (x.goutte ? '<a class="rp-c g" href="#sapin" data-rp=\'#avTree [data-d="' + x.n + '"]\'>' + GOUTTE + "Goutte " + x.n + '</a><i aria-hidden="true">puis</i>' : "")
          + '<a class="rp-c p" href="#pharmacogames" data-rp=\'#egGrid [data-n="' + x.n + '"]\'>' + PORTE + "Porte " + x.n + "</a>"
          + (x.vieux ? "<em>oubliée" + (x.ferme ? ", ferme le " + h(x.ferme) + " au soir" : "") + "</em>" : "") + "</li>").join("") + "</ul>"
        + '<div class="rp-pi" aria-hidden="true"><div class="rp-m"><span class="rp-mm"><span></span></span><span class="rp-b">' + h(bulles[0]) + "</span></div></div></div></div>";
      // À chaque traversée, le meeple fait demi-tour et change de réplique.
      const m = bloc.querySelector(".rp-m");
      m.addEventListener("animationiteration", e => { if (e.target !== m) return; tourB++; m.classList.toggle("retour"); m.querySelector(".rp-b").textContent = bulles[tourB % bulles.length]; });
    }
    bloc.hidden = false;
    // Le meeple du joueur ; l'icône du site tant que son dessin n'est pas arrivé (ou s'il n'en a pas).
    const cadre = bloc.querySelector(".rp-mm>span");
    if (!cadre.firstChild) cadre.innerHTML = dessinSvg || '<img src="img/apple-touch-icon.png" alt="">';
    const cle = id ? pseudo + "|" + id.avatar.join(",") : "";
    const brigade = () => { // le nom de sa brigade, une fois participants.js chargé avec le dessin
      try { const W = window.PharmacoParticipants, b = id && id.brigade; if (!W || b === undefined || groupe) return; if (W.maj && Array.isArray(noms)) W.maj(noms); const N = W.BRIGADES && W.BRIGADES[b] && W.BRIGADES[b].nom, e = bloc.querySelector(".rp-br"); if (N && e) { e.textContent = "Patient : " + pseudo + " · " + N + " compte sur vous"; e.hidden = false; } } catch (e) {}
    };
    if (cle && cle === dessinCle) brigade();
    if (cle && cle !== dessinCle && A().dessin) {
      Promise.resolve(A().dessin(id.avatar, id.brigade)).then(s => {
        if (typeof s !== "string" || !/^\s*<svg/i.test(s)) return;
        dessinCle = cle; dessinSvg = s; const c = bloc && bloc.querySelector(".rp-mm>span"); if (c) c.innerHTML = s; brigade();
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
    montrer(id.pseudo, L, j.profil, j.brigades, Boolean(j.groupe));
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
