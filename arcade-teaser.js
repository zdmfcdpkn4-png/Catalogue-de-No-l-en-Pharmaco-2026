/* Teaser de la salle d'arcade (demande du pharmacien, 26 décembre) : habille l'affiche d'annonce que jeux-carrousel.js pose à
   l'accueil du 1er au 5 janvier (div.jc-une[data-etat="annonce"]) en enseigne animée : néon qui s'allume, trois bornes à l'écran
   brouillé, chiffres de la salle, compte à rebours jusqu'au 6 janvier à minuit, heure de Paris. Mystère chiffré : aucun jeu n'est
   montré ni nommé. Simple affichage, aucun appel serveur ; l'horloge de l'appareil ne sert qu'au décompte, l'ouverture reste
   décidée par le serveur. L'affiche « ouverte » du 6 (a.jc-une) n'est pas touchée. Mouvement réduit : tout est fixe.
   ?teaser=essai la montre tout de suite à l'accueil, ?teaser=non ou ?arcade=non coupent tout. Sans ce fichier, l'affiche d'origine reste. */
(() => {
  "use strict";
  const P = location.search; if (/[?&](teaser|arcade)=non\b/.test(P)) return;
  const ESSAI = /[?&]teaser=essai\b/.test(P), OUVRE = Date.UTC(2027, 0, 5, 23), CALME = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = (s, r) => (r || document).querySelector(s);
  const BORNE = (k, d) => '<svg viewBox="0 0 40 66" aria-hidden="true" style="--d:' + d + 's"><path d="M5 3h30v14l3 5v41H2V22l3-5z" fill="#12032F" stroke="' + k + '" stroke-width="1.4"/><rect class="fr" x="5.500" y="3.500" width="29" height="8" rx="2" fill="' + k + '"/><rect x="8" y="15" width="24" height="18" rx="2" fill="#05010F"/><g class="ec"><rect x="8" y="15" width="24" height="18" rx="2" fill="' + k + '" opacity=".22"/><path class="nz" d="M9 18h9M21 20h10M10 23h6M19 25h12M9 28h11M23 30h8" stroke="' + k + '" stroke-width="1" opacity=".5"/><text x="20" y="29.500" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="14" fill="#FFF8D6">?</text></g><path d="M4 38h32l-3 6H7z" fill="#24095E"/><circle cx="13" cy="40" r="2.400" fill="' + k + '"/><circle cx="23" cy="41" r="1.700" fill="#FFF8D6" opacity=".7"/><circle cx="29" cy="41" r="1.700" fill="#FFF8D6" opacity=".4"/><rect x="15" y="50" width="10" height="5" rx="1" fill="#05010F" stroke="' + k + '" stroke-width=".8"/></svg>';
  const CSS = `@font-face{font-family:"Lilita One";src:url(fonts/lilita-one-latin-400-normal.woff2);font-display:swap}
.jc-une.at:not([hidden]){display:grid;grid-template-columns:auto 1fr;grid-template-areas:"b t" "b c" "r r";gap:8px 16px;align-items:center;position:relative;max-width:60ch;margin:18px 0 0;padding:16px 18px 14px;border:0;border-radius:20px;overflow:hidden;isolation:isolate;color:#F4EEFF;text-align:left;font:600 .9rem/1.3 var(--display,sans-serif);
 background:radial-gradient(120% 90% at 50% 120%,#5B1FB8 0,transparent 60%),linear-gradient(#150338,#0A0120);box-shadow:inset 0 0 0 3px #E3A92B,inset 0 0 0 5px #5A2E04,inset 0 0 34px #7B3BFF55,6px 6px 0 2px var(--shadow,#0003)}
.at::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(#fff1 50%,transparent 50%) 0 0/100% 4px;opacity:.35;pointer-events:none}
.at-b{grid-area:b;display:flex;align-items:flex-end;filter:drop-shadow(0 6px 5px #0008)}.at-b svg{width:44px;margin-right:-9px}.at-b svg:nth-child(2){width:54px;z-index:1}.at-b svg:last-child{margin-right:0}
.at-b .ec{animation:atEc 5.2s var(--d) infinite both}.at-b .nz{animation:atNz .5s steps(2) infinite}.at-b .fr{animation:atFr 5.2s var(--d) infinite both}
@keyframes atEc{0%,8%{opacity:0}10%{opacity:1}12%{opacity:.2}15%,82%{opacity:1}86%{opacity:.3}88%{opacity:1}100%{opacity:1}}
@keyframes atFr{0%,8%{opacity:.25}15%,100%{opacity:1}}@keyframes atNz{to{transform:translateY(1.5px)}}
.at-t{grid-area:t;min-width:0}.at-t small{display:block;margin-bottom:2px;font:700 .68rem/1 var(--display,sans-serif);letter-spacing:.22em;text-transform:uppercase;color:#7FE8FF;text-shadow:0 0 8px #37C8FF}
.at-t b{display:block;font:400 clamp(1.5rem,6.4vw,2.15rem)/1 "Lilita One",var(--display,sans-serif);letter-spacing:.02em;color:#FFE9F6;text-wrap:balance;text-shadow:0 0 4px #fff,0 0 12px #FF4FB4,0 0 26px #FF2A9D,0 0 44px #C2187A;animation:atNeon 6s infinite}
@keyframes atNeon{0%,3%{opacity:.25;text-shadow:none}4%{opacity:1}5%{opacity:.3}7%,61%{opacity:1}62%{opacity:.55}63%,100%{opacity:1}}
.at-t span{display:block;margin-top:5px;color:#D9CCFF}
.at-c{grid-area:c;display:flex;flex-wrap:wrap;gap:6px}.at-c span{display:inline-flex;align-items:baseline;gap:5px;padding:4px 10px 5px;border-radius:999px;background:#ffffff14;box-shadow:inset 0 0 0 1.5px #FFE27A88;color:#FFF3C4;font-size:.8rem}.at-c b{font:400 1.12rem/1 "Lilita One",var(--display,sans-serif);color:#FFE27A;font-variant-numeric:tabular-nums}
.at-r{grid-area:r;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;margin-top:4px;padding-top:10px;border-top:1.5px dashed #ffffff33}
.at-r p{margin:0;font:700 .7rem/1.2 var(--display,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#B9A6F0}
.at-h{display:flex;gap:6px}.at-h span{display:grid;justify-items:center;min-width:46px;padding:5px 6px 4px;border-radius:9px;background:#05010F;box-shadow:inset 0 0 0 1.5px #37C8FF66,0 0 10px #37C8FF33}
.at-h b{font:400 1.4rem/1 "Lilita One",var(--display,sans-serif);color:#9BF3FF;text-shadow:0 0 8px #37C8FF;font-variant-numeric:tabular-nums}.at-h i{font:700 .56rem/1.3 var(--display,sans-serif);font-style:normal;letter-spacing:.1em;text-transform:uppercase;color:#7FB7D6}
.at-p{flex:1 1 100%;margin:0;text-align:center;font:400 .95rem/1 "Lilita One",var(--display,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#FFE27A;animation:atPi 1.6s steps(1) infinite}
@keyframes atPi{50%{opacity:.25}}
.at.at-veille,.at.at-veille *{animation-play-state:paused!important}
@media(max-width:520px){.jc-une.at:not([hidden]){grid-template-columns:1fr;grid-template-areas:"t" "b" "c" "r";justify-items:center;text-align:center;padding:18px 16px 14px}.at-c{justify-content:center}.at-r{justify-content:center;width:100%}.at-r p{flex:1 1 100%;text-align:center}}
@media(prefers-reduced-motion:reduce){.at-b .ec,.at-b .nz,.at-b .fr,.at-t b,.at-p{animation:none}}`;
  let style = false, tic = 0, vu = null;
  const deux = n => String(n).padStart(2, "0");
  function habiller(e) {
    if (!e || e.dataset.at || e.tagName === "A" || e.dataset.etat !== "annonce") return; e.dataset.at = "1";
    if (!style) { const s = document.createElement("style"); s.textContent = CSS; document.head.append(s); style = true; }
    e.classList.add("at"); e.setAttribute("role", "group"); e.setAttribute("aria-label", "Annonce : une salle d'arcade ouvre le 6 janvier, 5 bornes d'abord, puis 5 de plus tous les deux jours jusqu'au 24 janvier");
    e.innerHTML = '<div class="at-b">' + BORNE("#FF4FB4", 0) + BORNE("#FFE27A", .5) + BORNE("#37C8FF", 1) + '</div>'
      + '<div class="at-t"><small>Prochainement</small><b>Salle d\'arcade</b><span>Le concours se termine, pas la partie. Libération par lots : 5 bornes le 6 janvier, puis 5 de plus tous les deux jours, jusqu\'au 24.</span></div>'
      + '<div class="at-c"><span><b data-n="48">48</b> bornes</span><span><b data-n="13">13</b> coupes à gagner</span><span><b data-n="0">0</b> ordonnance</span></div>'
      + '<div class="at-r"><p>Libération du lot dans</p><div class="at-h" aria-hidden="true"><span><b data-u="j">00</b><i>jours</i></span><span><b data-u="h">00</b><i>heures</i></span><span><b data-u="m">00</b><i>min</i></span><span><b data-u="s">00</b><i>sec</i></span></div><p class="at-p">Préparez vos pièces</p></div>';
    const U = {}; e.querySelectorAll("[data-u]").forEach(b => { U[b.dataset.u] = b; });
    const battre = () => {
      if (!e.isConnected) { clearInterval(tic); tic = 0; if (vu) vu.disconnect(); return; }
      const r = Math.max(0, Math.floor((OUVRE - Date.now()) / 1000));
      U.j.textContent = deux(Math.floor(r / 86400)); U.h.textContent = deux(Math.floor(r / 3600) % 24); U.m.textContent = deux(Math.floor(r / 60) % 60); U.s.textContent = deux(r % 60);
      if (!r) { const p = q(".at-p", e); if (p) p.textContent = "Ouverture imminente"; }
    };
    battre(); clearInterval(tic); tic = setInterval(() => { if (!document.hidden && !e.classList.contains("at-veille")) battre(); }, 1000);
    // Chiffres qui montent une fois, à la première vue ; animations en pause hors de l'écran.
    let monte = CALME;
    const monter = () => { if (monte) return; monte = true; e.querySelectorAll("[data-n]").forEach(b => { const n = +b.dataset.n, t0 = performance.now(); if (!n) return; const pas = t => { const k = Math.min(1, (t - t0) / 900); b.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); }; b.textContent = "0"; requestAnimationFrame(pas); }); };
    if ("IntersectionObserver" in window) { vu = new IntersectionObserver(l => { const la = l[l.length - 1].isIntersecting; e.classList.toggle("at-veille", !la); if (la) { monter(); battre(); } }); vu.observe(e); } else monter();
  }
  const voir = () => habiller(q(".jc-une"));
  function partir() {
    const h = q(".hero"); if (!h) return;
    new MutationObserver(voir).observe(h, { childList: true, subtree: true }); voir();
    if (ESSAI && !q(".jc-une")) { const p = q(".hero .pensee"); if (!p) return; const e = document.createElement("div"); e.className = "jc-une"; e.dataset.etat = "annonce"; p.insertAdjacentElement("afterend", e); const cache = () => { e.hidden = !!location.hash && location.hash !== "#"; }; addEventListener("hashchange", cache); cache(); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", partir); else partir();
})();
