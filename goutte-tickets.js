/* Goutte du sapin à plusieurs éléments : un ticket en relief par élément, en tête de la goutte (demande du pharmacien, 12 décembre,
   même disposition que les portes à plusieurs épreuves, maquette approuvée). Propre au site, sans dépendance ; ne touche pas à
   index.html hors sa ligne de script : il regarde le panneau de la goutte (#avPanel) et, quand elle contient au moins deux
   éléments (la surprise du jour, le booster de l'enquête, le casse-tête, le blind test), glisse sous son titre un sommaire de
   tickets avec l'état de chacun. Tout reste empilé dessous comme avant (décision du pharmacien) : un ticket mène à son élément.
   États : la surprise est ouverte ; le booster se lit dans la page (bouton « Ouvrir le booster » encore là ou non) ; le casse-tête
   vient du champ « casse » de l'état du serveur (lecture seule, avec le code gardé sur l'appareil ; sans réponse, pas d'état).
   Balisage lu : .ap-h, .ap-bo, [data-bo], .ct-sapin, .bt-sapin, à garder accordés avec index.html, casse-tete-sapin.js et
   blind-test-sapin.js. Sans ce fichier, la goutte reste comme avant. */
(function () {
  "use strict";
  if (window.PharmacoGoutteTickets) return;
  window.PharmacoGoutteTickets = true;
  const st = document.createElement("style");
  st.textContent = `
.gt{margin:14px 0 20px}
.gt-l{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 10px;align-items:center;margin:0 0 14px;font-weight:800;font-size:.86rem;color:#26076D}
.gt-l span:first-child{padding:5px 10px;background:#E9E1FB;border-radius:9px;box-shadow:inset 0 2px 3px rgba(38,7,109,.18),0 1px 0 #fff}
.gt-g{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))}
.gt-t{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0;min-height:44px;margin:0;padding:11px 12px 12px 60px;font:inherit;color:#26076D;text-align:left;cursor:pointer;border:2px solid #26076D;border-radius:16px;background:linear-gradient(180deg,#fff 0,#FCF7EC 58%,#EFE5CE 100%);box-shadow:inset 0 2px 0 #fff,inset 0 -3px 0 rgba(38,7,109,.07),0 6px 0 #4A2EA0,0 6px 0 2px #26076D,0 16px 18px -6px rgba(38,7,109,.5);transition:transform .16s,box-shadow .16s}
.gt-t::before{content:"";position:absolute;left:49px;top:9px;bottom:9px;border-left:2px dashed #b9add9}
.gt-t::after{content:"";position:absolute;left:8px;right:8px;top:4px;height:38%;border-radius:12px 12px 40% 40%;background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,0));pointer-events:none}
.gt-t>*{position:relative;z-index:1}
.gt-t .i{position:absolute;left:8px;top:11px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;border:2px solid #26076D;background:radial-gradient(circle at 34% 28%,#fff 0,#FFD9C2 42%,#EE9C70 100%);box-shadow:inset -2px -3px 4px rgba(0,0,0,.18),0 3px 0 #26076D,0 6px 7px rgba(38,7,109,.35)}
.gt-t.b .i{background:radial-gradient(circle at 34% 28%,#fff 0,#E6DBFF 42%,#A98CE8 100%)}
.gt-t.c .i,.gt-t.x .i{background:radial-gradient(circle at 34% 28%,#fff 0,#CFF0DD 42%,#7CCBA2 100%)}
.gt-t b{font-size:1rem;line-height:1.2}
.gt-t small{color:#6B6485;font-size:.82rem}
.gt-t .s{font-weight:800;font-size:.7rem;letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:2px 8px;border:2px solid currentColor;box-shadow:inset 0 2px 2px rgba(255,255,255,.7),0 2px 0 rgba(38,7,109,.12)}
.gt-t .s.af{color:#C8452C;background:#FDEDE7}.gt-t .s.ec{color:#8a5a00;background:#FFF3C9}.gt-t .s.ok{color:#1F8A5B;background:#DDF3E6}
.gt-t .v{font-weight:800;font-size:.82rem;text-decoration:underline;text-underline-offset:3px}
.gt-t:hover{transform:translateY(-2px)}
.gt-t:active{transform:translateY(4px);box-shadow:inset 0 2px 0 #fff,0 2px 0 #4A2EA0,0 2px 0 2px #26076D}
.gt-t.fait{transform:translateY(4px);border-color:#1F8A5B;background:linear-gradient(180deg,#EAF6EF,#F6FBF7 70%);box-shadow:inset 0 4px 7px rgba(31,138,91,.28),0 2px 0 #14633F,0 2px 0 2px #1F8A5B,0 6px 8px -4px rgba(38,7,109,.3)}
.gt-t.fait::after{display:none}
.gt-t:focus-visible{outline:3px solid #EE7B3C;outline-offset:3px}
.gt-cible{animation:gtCible 1.200s ease-out}
@keyframes gtCible{0%{box-shadow:0 0 0 0 rgba(236,213,103,.95)}100%{box-shadow:0 0 0 18px rgba(236,213,103,0)}}
/* Cartouche du joueur sur le sapin : retiré de l'affichage (demande du pharmacien, 13 décembre), le haut de page le nomme déjà. */
#avTree .av-moi{display:none!important}
/* Haut de page du sapin à la disposition des Pharmacogames (demande du pharmacien, 19 décembre) : le titre seul, puis la notice en
   panneau blanc à pastille « + », la phrase de posologie descendue en pied de section (déplacée par \`tete\`). */
#avent #avNotice{margin:18px 0 0;padding:8px 16px;background:var(--surface);color:var(--on-surface);border:3px solid var(--line);border-radius:18px;box-shadow:6px 6px 0 var(--shadow)}
#avent #avNotice[open]{padding-bottom:16px}
#avent #avNotice>summary{display:flex;align-items:center;gap:10px;min-height:40px;padding:0;border:0;border-radius:0;background:none;font-weight:800;font-size:1.08rem;line-height:1.15;cursor:pointer;list-style:none}
#avent #avNotice>summary::-webkit-details-marker{display:none}
#avent #avNotice>summary::before{content:"+";display:inline-grid;place-items:center;flex:0 0 auto;width:26px;height:26px;border-radius:50%;background:var(--mu);color:#26076D;border:2px solid var(--line);font-weight:800;line-height:1}
#avent #avNotice[open]>summary::before{content:"\\2212"}
#avent>.adv-intro{max-width:58ch;margin:24px 0 0;font-size:1rem}
@media(max-width:480px){#avent #avNotice{padding:6px 12px}#avent #avNotice[open]{padding-bottom:14px}}
.gt-rep{pointer-events:none}
/* Numéro discret sous l'icône d'une goutte ouverte (demande du pharmacien, 19 décembre) : l'icône remplace le numéro, on perdait le jour. */
.gt-num{pointer-events:none;font:700 9.5px var(--mono,monospace);fill:#26076D;opacity:.62}
.gt-rep circle{fill:#26076D;stroke:#fff;stroke-width:2.5}
.gt-rep path{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.gt-rep.bt path{stroke-width:2.2}.gt-rep.bt circle.n{fill:#fff;stroke:none}
.gt-rep.af circle{fill:#D8341C}.gt-rep.ok circle{fill:#1F8A5B}
.gt-rep.af .h{fill:none;stroke:#D8341C;stroke-width:3;transform-box:fill-box;transform-origin:center;animation:gtRep 1.6s ease-out infinite}
@keyframes gtRep{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.9);opacity:0}}
.gt-leg{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;margin:8px 0 0;font-weight:800;font-size:.82rem;color:#26076D}
.gt-leg span{display:inline-flex;align-items:center;gap:6px}
.gt-leg svg{flex:none}
@media(prefers-reduced-motion:reduce){.gt-rep.af .h{animation:none;opacity:0}.gt-t{transition:none}.gt-t:hover{transform:none}.gt-cible{animation:none}}
`;
  document.head.appendChild(st);
  const svg = d => '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#26076D" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICO = {
    s: svg("M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"),
    b: svg("M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6"),
    c: svg("M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7M4 13v7h7"),
    x: svg("M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-2.500-2.500M19 16a2.500 2.500 0 1 1-2.500-2.500"),
  };
  const h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const API = "/api/enigme";
  let casse = null, blind = null, casseT = 0, casseQui = "", signe = "", attente = 0, jourS = 0;

  // Jour de la goutte affichée, lu dans son titre (« Dose du 11 décembre »).
  const jourDe = p => { const t = p.querySelector(".ap-h"), m = t && t.textContent.match(/Dose du (\d+)/); return m ? Number(m[1]) : 0; };
  // Casse-tête restant à faire : champ « casse » de l'état (jours), relu au plus toutes les 20 s.
  async function lireCasse() {
    const A = window.PharmacoAcces, code = A && A.code && A.code(), id = code && A.identite && A.identite();
    if (!id || !id.pseudo) { if (casse || blind) { casse = blind = null; reperer(); } return; }
    if (casseQui === id.pseudo && Date.now() - casseT < 20000) return;
    casseQui = id.pseudo; casseT = Date.now();
    try { const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: id.pseudo }), cache: "no-store" }); const j = r.ok ? await r.json() : null; casse = j && Array.isArray(j.casse) ? j.casse.map(Number) : null; blind = j && Array.isArray(j.blind) ? j.blind.map(Number) : null; jourS = j ? Number(j.jour) || 0 : 0; } catch (e) { casse = blind = null; }
    poser(); reperer();
  }
  // Boosters déjà ouverts : la page remet son bouton « Ouvrir le booster » à chaque réouverture de la goutte, le ticket retient
  // donc lui-même les jours ouverts, par joueur, sur l'appareil (signalé par le pharmacien, 13 décembre).
  const boCle = () => { const A = window.PharmacoAcces; try { return A && A.cle ? A.cle("pm-goutte-booster") : "pm-goutte-booster"; } catch (e) { return "pm-goutte-booster"; } };
  const boVus = () => { try { const v = JSON.parse(localStorage.getItem(boCle()) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const boNoter = d => { const v = boVus(); if (!d || v.includes(d)) return; v.push(d); try { localStorage.setItem(boCle(), JSON.stringify(v)); } catch (e) {} };
  function poser() {
    const p = document.getElementById("avPanel"), tete = p && p.querySelector(":scope > .ap-h");
    const vieux = p && p.querySelector(":scope > .gt");
    const d = tete ? jourDe(p) : 0;
    if (!d) { if (vieux) vieux.remove(); signe = ""; return; }
    const bo = p.querySelector(":scope > .ap-bo"), ct = p.querySelector(":scope > .ct-sapin"), bt = p.querySelector(":scope > .bt-sapin");
    const sous = tete.querySelector(".ap-m"), quoi = ((sous ? sous.textContent : "").split("·")[0] || "").trim();
    const L = [{ k: "s", t: "La surprise du jour", d: quoi || "Dose du jour", e: ["ok", "Ouverte"], fait: true }];
    if (bo) { let ferme = Boolean(bo.querySelector("[data-bo]")); if (!ferme) boNoter(d); else if (boVus().includes(d)) ferme = false; L.push({ k: "b", t: "Booster de l'enquête", d: "Les cartes du jour", e: ferme ? ["af", "À ouvrir"] : ["ok", "Ouvert"], fait: !ferme }); }
    if (ct) { const reste = casse ? casse.includes(d) : null; L.push({ k: "c", t: "Meurtre sous la hotte", d: "Pharmadoku, trois grilles", e: reste === null ? null : reste ? ["af", "À résoudre"] : ["ok", "Série finie"], fait: reste === false }); }
    if (bt) { const reste = blind ? blind.includes(d) : null; L.push({ k: "x", t: "Blind test au xylophone", d: (d === 25 ? "Vingt" : "Dix") + " airs à reconnaître", e: reste === null ? null : reste ? ["af", "À jouer"] : ["ok", "Série finie"], fait: reste === false }); }
    if (L.length < 2) { if (vieux) vieux.remove(); signe = ""; return; }
    const s = d + "|" + L.map(x => x.k + (x.e ? x.e[1] : "") + x.d).join("|");
    if (vieux && s === signe && tete.nextElementSibling === vieux) return;
    signe = s;
    const faits = L.filter(x => x.fait).length;
    const html = '<p class="gt-l"><span>Dans l\'ordre que vous voulez.</span><span>' + L.length + " éléments dans cette goutte" + (faits ? " · " + faits + (faits > 1 ? " faits" : " fait") : "") + '</span></p><div class="gt-g">'
      + L.map(x => '<button type="button" class="gt-t ' + x.k + (x.fait ? " fait" : "") + '" data-gt="' + x.k + '"><span class="i">' + ICO[x.k] + "</span><b>" + h(x.t) + "</b><small>" + h(x.d) + "</small>"
        + (x.e ? '<span class="s ' + x.e[0] + '">' + x.e[1] + "</span>" : "") + '<span class="v">Y aller</span></button>').join("") + "</div>";
    if (vieux) { vieux.innerHTML = html; if (tete.nextElementSibling !== vieux) tete.after(vieux); }
    else { const g = document.createElement("div"); g.className = "gt"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "Contenu de la goutte"); g.innerHTML = html; tete.after(g); }
    if (ct || bt) lireCasse();
  }
  // Repères des casse-tête sur le sapin (demande du pharmacien, 13 décembre) : une pastille sur chaque goutte déjà arrivée qui
  // porte un casse-tête (jours de SEANCES dans casse-tete-sapin.js, à garder accordés) : rouge battante « à résoudre » (jour
  // dans le champ « casse » de l'état), verte cochée « fini », violette à loupe sans état (pas de joueur, serveur muet, dépôts
  // clos après le 30). Légende sous le sapin. Les pastilles sont reposées à chaque réécriture du sapin.
  const CT = [1, 6, 11, 15, 20, 25], FIN_CT = n => n === 25 ? 35 : 30; // le 25 reste ouvert jusqu'au 4 janvier (jour 35)
  const LOUPE = '<path d="M-1.500 -1.500m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M1.600 1.600L5.500 5.500"/>', COCHE = '<path d="M-5 0.500L-1.500 4L5 -3.500"/>';
  // Blind test (demande du pharmacien, 17 décembre) : même repère sur les gouttes arrivées qui en portent un (jours de SEANCES dans
  // blind-test-sapin.js, à garder accordés ; les quatre séances restent ouvertes jusqu'au 4 janvier, jour 35), toujours à la note de
  // musique : rouge battante « à jouer » (jour dans le champ « blind » de l'état), verte « fini », violette sans état. La pastille du
  // blind test se pose en haut à droite de la goutte, comme celle du Pharmadoku ; la goutte du 25 porte les deux : le blind test passe à gauche.
  const BT = [21, 23, 24, 25], FIN_BT = 35;
  const NOTE = '<path d="M-2.500 5.200V-5.200L4.800 -6.800V3.600"/><circle class="n" cx="-4.300" cy="5.200" r="2.300"/><circle class="n" cx="3" cy="3.600" r="2.300"/>';
  const pastille = (e, x, y, bt) => '<g class="gt-rep ' + e + (bt ? " bt" : "") + '" data-e="' + e + '" transform="translate(' + x + " " + y + ') scale(1.25)">' + (e === "af" ? '<circle class="h" r="11"/>' : "") + '<circle r="11"/>' + (bt ? NOTE : e === "ok" ? COCHE : LOUPE) + "</g>";
  const LIB = { af: "Pharmadoku à résoudre", ok: "Pharmadoku fini", "": "Goutte avec Pharmadoku" }, LIB_BT = { af: "Blind test à jouer", ok: "Blind test fini", "": "Goutte avec blind test" };
  function reperer() {
    const t = document.getElementById("avTree");
    if (!t || !t.offsetParent) return; // sapin masqué : rien à poser, aucune lecture du serveur
    // Gouttes ouvertes (1 à 24) : leur icône a pris la place du numéro, on le repose en petit dessous.
    t.querySelectorAll(".dp.open[data-d]").forEach(g => {
      const lift = g.querySelector(".lift"), r = lift && lift.querySelector("rect"), d = Number(g.dataset.d);
      if (!r || d === 25 || lift.querySelector(".gt-num") || lift.querySelector("text.n1,text.n2")) return;
      lift.insertAdjacentHTML("beforeend", '<text class="gt-num" text-anchor="middle" x="' + (Number(r.getAttribute("x")) + 28) + '" y="' + (Number(r.getAttribute("y")) + 78) + '" aria-hidden="true">' + d + "</text>");
    });
    const etats = new Set(), etatsB = new Set();
    [...new Set(CT.concat(BT))].forEach(n => {
      const g = t.querySelector('.dp[data-d="' + n + '"]'), lift = g && g.querySelector(".lift"), r = lift && lift.querySelector("rect");
      if (!r || g.classList.contains("lock") || (typeof avNow === "function" && avNow() < n)) return; // la goutte du 25 ne porte pas la classe « lock » : la date du sapin tranche
      const dits = [];
      [[CT, casse, FIN_CT(n), etats, LIB, false, 46], [BT, blind, FIN_BT, etatsB, LIB_BT, true, CT.includes(n) ? 2 : 46]].forEach(([jours, reste, fin, vus, lib, bt, dx]) => {
        if (!jours.includes(n)) return;
        const e = reste && jourS && jourS <= fin ? (reste.includes(n) ? "af" : "ok") : "";
        vus.add(e); dits.push(lib[e].toLowerCase());
        const vieux = lift.querySelector(bt ? ".gt-rep.bt" : ".gt-rep:not(.bt)");
        if (vieux && vieux.dataset.e === e) return;
        if (vieux) vieux.remove();
        lift.insertAdjacentHTML("beforeend", pastille(e, Number(r.getAttribute("x")) + dx, Number(r.getAttribute("y")) + 16, bt));
      });
      const a = (g.getAttribute("aria-label") || "").replace(/ · (?:pharmadoku|goutte avec pharmadoku|blind test|goutte avec blind test).*$/i, ""), neuf = a + " · " + dits.join(" · ");
      if (g.getAttribute("aria-label") !== neuf) g.setAttribute("aria-label", neuf);
    });
    let leg = t.parentNode.querySelector(":scope > .gt-leg");
    if (!etats.size && !etatsB.size) { if (leg) leg.remove(); return; }
    const ligne = (vus, lib, bt) => ["af", "ok", ""].filter(e => vus.has(e)).map(e => '<span><svg width="22" height="22" viewBox="-13 -13 26 26" aria-hidden="true">' + pastille(e, 0, 0, bt).replace(' scale(1.25)', "").replace('<circle class="h" r="11"/>', "") + "</svg>" + lib[e] + "</span>").join("");
    const html = ligne(etats, LIB, false) + ligne(etatsB, LIB_BT, true);
    if (!leg) { leg = document.createElement("p"); leg.className = "gt-leg"; t.after(leg); }
    if (leg.innerHTML !== html) leg.innerHTML = html;
    lireCasse();
  }
  // Un ticket mène à son élément : défilement, puis un halo bref pour le repérer.
  document.addEventListener("click", e => {
    const b = e.target.closest(".gt-t[data-gt]"), p = b && document.getElementById("avPanel");
    if (!b || !p) return;
    const k = b.dataset.gt, g = p.querySelector(":scope > .gt");
    let c = k === "b" ? p.querySelector(":scope > .ap-bo") : k === "c" ? p.querySelector(":scope > .ct-sapin") : k === "x" ? p.querySelector(":scope > .bt-sapin") : g && g.nextElementSibling;
    while (c && k === "s" && c.tagName === "VIDEO") c = c.nextElementSibling;
    if (!c) return;
    c.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
    c.classList.remove("gt-cible"); void c.offsetWidth; c.classList.add("gt-cible"); setTimeout(() => c.classList.remove("gt-cible"), 1300);
  });
  const bientot = () => { clearTimeout(attente); attente = setTimeout(poser, 120); };
  const depart = () => {
    const p = document.getElementById("avPanel");
    if (!p) return;
    new MutationObserver(m => { if (m.some(x => !(x.target.closest && x.target.closest(".gt")))) bientot(); }).observe(p, { childList: true, subtree: true });
    poser();
    const t = document.getElementById("avTree");
    if (t) { new MutationObserver(reperer).observe(t, { childList: true }); reperer(); }
  };
  // Haut de page du sapin : la phrase de posologie quitte l'en-tête pour le pied de la section, la notice prend le libellé
  // des autres notices. Le balisage d'index.html n'est pas modifié dans le fichier.
  function tete() {
    const sec = document.getElementById("avent"); if (!sec) return;
    const intro = sec.querySelector(".adv-head .adv-intro"); if (intro) sec.appendChild(intro);
    const sm = sec.querySelector("#avNotice > summary"); if (sm) sm.textContent = "Notice du sapin : mode d'emploi en cinq prises";
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tete); else tete();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", depart); else depart();
})();
