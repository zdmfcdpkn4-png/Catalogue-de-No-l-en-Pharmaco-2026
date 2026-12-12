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
@media(prefers-reduced-motion:reduce){.gt-t{transition:none}.gt-t:hover{transform:none}.gt-cible{animation:none}}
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
  let casse = null, casseT = 0, casseQui = "", signe = "", attente = 0;

  // Jour de la goutte affichée, lu dans son titre (« Dose du 11 décembre »).
  const jourDe = p => { const t = p.querySelector(".ap-h"), m = t && t.textContent.match(/Dose du (\d+)/); return m ? Number(m[1]) : 0; };
  // Casse-tête restant à faire : champ « casse » de l'état (jours), relu au plus toutes les 20 s.
  async function lireCasse() {
    const A = window.PharmacoAcces, code = A && A.code && A.code(), id = code && A.identite && A.identite();
    if (!id || !id.pseudo) { casse = null; return; }
    if (casseQui === id.pseudo && Date.now() - casseT < 20000) return;
    casseQui = id.pseudo; casseT = Date.now();
    try { const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: id.pseudo }), cache: "no-store" }); const j = r.ok ? await r.json() : null; casse = j && Array.isArray(j.casse) ? j.casse.map(Number) : null; } catch (e) { casse = null; }
    poser();
  }
  function poser() {
    const p = document.getElementById("avPanel"), tete = p && p.querySelector(":scope > .ap-h");
    const vieux = p && p.querySelector(":scope > .gt");
    const d = tete ? jourDe(p) : 0;
    if (!d) { if (vieux) vieux.remove(); signe = ""; return; }
    const bo = p.querySelector(":scope > .ap-bo"), ct = p.querySelector(":scope > .ct-sapin"), bt = p.querySelector(":scope > .bt-sapin");
    const sous = tete.querySelector(".ap-m"), quoi = ((sous ? sous.textContent : "").split("·")[0] || "").trim();
    const L = [{ k: "s", t: "La surprise du jour", d: quoi || "Dose du jour", e: ["ok", "Ouverte"], fait: true }];
    if (bo) { const ferme = Boolean(bo.querySelector("[data-bo]")); L.push({ k: "b", t: "Booster de l'enquête", d: "Les cartes du jour", e: ferme ? ["af", "À ouvrir"] : ["ok", "Ouvert"], fait: !ferme }); }
    if (ct) { const reste = casse ? casse.includes(d) : null; L.push({ k: "c", t: "Meurtre sous la hotte", d: "Casse-tête, trois grilles", e: reste === null ? null : reste ? ["af", "À résoudre"] : ["ok", "Série finie"], fait: reste === false }); }
    if (bt) L.push({ k: "x", t: "Blind test au xylophone", d: "Dix airs à reconnaître", e: null, fait: false });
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
    if (ct) lireCasse();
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
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", depart); else depart();
})();
