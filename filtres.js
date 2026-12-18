/* Filtres du catalogue en une ligne, et reliefs de la zone des indications (demande du pharmacien, 11 décembre,
   proposition A de la maquette). Propre au site Vercel : index.html n'est pas touché hors sa ligne de script, la page
   continue de piloter ses champs (mêmes éléments, mêmes identifiants, mêmes évènements « input »).
   Sous 780 px : la recherche et un bouton « Filtres » sur une seule ligne, collée sous la barre des formes galéniques et
   voilée de verre dépoli quand la liste défile dessous ; les cinq listes (budget, effectif, profil, disponibilité, tri)
   passent dans un panneau qui monte du bas ; les filtres posés restent visibles en étiquettes à croix sous la barre.
   Écran de moins de 500 px de haut (téléphone tenu en paysage) : la ligne ne se colle pas, pour laisser la place à la liste.
   À partir de 780 px, les listes tiennent déjà sur une ligne : rien ne change.
   Reliefs, à toute largeur : ombre portée et liseré de lumière des badges, arrivée en cascade, lecteur du podcast en
   dégradé, forme galénique choisie soulevée. Rien de tout cela ne bouge en mouvement réduit.
   Sans ce fichier, la page garde ses cinq listes sous la recherche. */
(() => {
  const zone = document.querySelector(".filters"), q = document.querySelector("#q");
  if (!zone || !q) return;
  const IDS = ["budget", "players", "profil", "dispo", "sort"], NOMS = { budget: "Budget", players: "Effectif", profil: "Profil de joueur", dispo: "Disponibilité", sort: "Tri" };
  const listes = IDS.map(id => document.getElementById(id)).filter(Boolean);
  if (listes.length !== IDS.length) return;

  const st = document.createElement("style");
  st.textContent = `
.bd-o{box-shadow:3px 8px 10px rgba(60,10,40,.3)}
.bd-f::after{content:"";position:absolute;inset:3%;border-radius:50%;box-shadow:inset 2px 3px 0 rgba(255,255,255,.85);pointer-events:none}
.pc{background:linear-gradient(180deg,#3A1A8C,#26076D 55%,#1B0450);box-shadow:6px 6px 0 var(--shadow,rgba(38,7,109,.35)),0 14px 20px rgba(38,7,109,.28),inset 0 1.5px 0 rgba(255,255,255,.3)}
.pc:not(.joue){box-shadow:4px 4px 0 var(--shadow,rgba(38,7,109,.35)),0 12px 16px rgba(38,7,109,.28),inset 0 1.5px 0 rgba(255,255,255,.3)}
#tabs{padding-top:6px}
.bar{padding-top:6px}
.tab{transition:transform .16s,box-shadow .16s}
.tab[aria-pressed="true"]{transform:translateY(-3px);background:linear-gradient(180deg,rgba(255,255,255,.18),rgba(255,255,255,0) 62%),var(--pressed);box-shadow:3px 3px 0 var(--shadow),0 11px 12px rgba(38,7,109,.3),inset 0 1.5px 0 rgba(255,255,255,.3)}
@media(prefers-reduced-motion:no-preference){#presets .chip.bd{animation:flArr .34s both}
${[1, 2, 3, 4, 5, 6, 7, 8].map(i => "#presets .chip.bd:nth-child(" + i + "){animation-delay:" + (i - 1) * 45 + "ms}").join("")}}
@keyframes flArr{from{opacity:0;translate:0 10px}}
.fl-pan,.fl-pan label{display:contents}
.fl-pan h3,.fl-pan label span,.fl-ok,.fl-btn,.fl-act,.fl-voile{display:none}
@media(max-width:779px){
.filters{position:sticky;top:var(--fl-haut,0px);z-index:4;display:flex;gap:8px;margin:12px calc(var(--fl-g,16px)*-1) 0;padding:8px var(--fl-g,16px)}
.filters::before{content:"";position:absolute;inset:0;z-index:-1;opacity:0;transition:opacity .2s;background:color-mix(in srgb,var(--bg) 60%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);box-shadow:0 8px 14px rgba(80,20,20,.2),inset 0 -1px 0 rgba(255,255,255,.25);pointer-events:none}
.filters.fl-colle::before{opacity:1}
.filters input[type=search]{flex:1;min-width:0;background:color-mix(in srgb,var(--surface) 90%,transparent);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),0 6px 12px rgba(80,20,20,.2)}
.fl-btn{position:relative;flex:none;display:flex;align-items:center;gap:7px;min-height:44px;padding:0 13px;font:800 .88rem var(--display);color:var(--on-surface);border:2.5px solid var(--line);border-radius:12px;background:color-mix(in srgb,var(--surface) 90%,transparent);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),0 6px 12px rgba(80,20,20,.2);cursor:pointer}
.fl-btn svg{width:18px;height:18px}
.fl-btn b{min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;display:grid;place-items:center;font:600 .7rem var(--mono);background:var(--pressed);color:var(--pressed-on)}
.fl-btn b[hidden]{display:none}
.fl-btn:focus-visible,.fl-pan button:focus-visible,.fl-act button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.fl-act{display:flex;flex-wrap:wrap;gap:7px;margin:4px 0 0}
.fl-act:empty{display:none}
.fl-et{display:flex;align-items:center;gap:6px;padding:4px 5px 4px 11px;border:2px solid var(--line);border-radius:999px;background:var(--mu);color:var(--on-surface);font:800 .8rem var(--display);box-shadow:0 3px 6px rgba(80,20,20,.2)}
.fl-et button{width:26px;height:26px;padding:0;border:0;border-radius:50%;background:var(--line);color:var(--surface);font:800 1rem/1 var(--display);cursor:pointer}
.fl-voile{display:block;position:fixed;inset:0;z-index:900;background:rgba(38,7,109,.38);opacity:0;pointer-events:none;transition:opacity .25s}
.fl-pan{display:block;position:fixed;left:0;right:0;bottom:0;z-index:901;max-height:88vh;overflow-y:auto;box-sizing:border-box;padding:10px 16px calc(18px + env(safe-area-inset-bottom,0px));border-top:3px solid var(--line);border-radius:22px 22px 0 0;color:var(--on-surface);background:color-mix(in srgb,var(--surface) 86%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2);box-shadow:inset 0 2px 0 rgba(255,255,255,.9),0 -14px 30px rgba(38,7,109,.3);transform:translateY(105%);visibility:hidden;transition:transform .3s cubic-bezier(.2,.8,.2,1),visibility 0s .3s}
.fl-pan::before{content:"";display:block;width:44px;height:5px;margin:0 auto 8px;border-radius:3px;background:color-mix(in srgb,var(--line) 30%,transparent)}
.fl-ouvert .fl-voile{opacity:1;pointer-events:auto}
.fl-ouvert .fl-pan{transform:none;visibility:visible;transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.fl-pan h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 4px;font:800 1.15rem var(--display)}
.fl-pan h3 button{min-height:44px;padding:0 4px;border:0;background:none;color:var(--muted);font:600 .74rem var(--mono);text-decoration:underline;cursor:pointer}
.fl-pan label{display:block;margin-top:10px}
.fl-pan label span{display:block;margin-bottom:4px;font:600 .68rem var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.fl-pan select{box-shadow:none}
.fl-ok{display:block;width:100%;min-height:48px;margin-top:16px;border:3px solid var(--line);border-radius:14px;background:var(--pressed);color:var(--pressed-on);font:800 .95rem var(--display);cursor:pointer;box-shadow:0 6px 12px rgba(38,7,109,.3)}
html.fl-ouvert{overflow:hidden}
html.fl-ouvert .filters{z-index:900}
@media(max-height:500px){.filters{position:relative;top:auto}}
}
@media(prefers-reduced-motion:reduce){.tab,.fl-pan,.fl-voile,.filters::before{transition:none}}`;
  document.head.appendChild(st);

  // Le panneau : les cinq listes de la page y sont rangées telles quelles (à partir de 780 px il ne se voit pas, les
  // listes restent dans la grille d'origine).
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pan = document.createElement("div");
  pan.className = "fl-pan"; pan.id = "flPan"; pan.setAttribute("role", "group"); pan.setAttribute("aria-label", "Filtres et tri");
  pan.innerHTML = '<h3>Filtres<button type="button" data-fl="raz">Tout effacer</button></h3>';
  listes.forEach(s => { const l = document.createElement("label"), t = document.createElement("span"); t.textContent = NOMS[s.id]; t.setAttribute("aria-hidden", "true"); l.appendChild(t); l.appendChild(s); pan.appendChild(l); });
  const ok = document.createElement("button"); ok.type = "button"; ok.className = "fl-ok"; ok.textContent = "Voir les jeux"; pan.appendChild(ok);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "fl-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "flPan");
  btn.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 5h14M6 10h8M8.5 15h3"/></svg>Filtres<b hidden></b>';
  const voile = document.createElement("div"); voile.className = "fl-voile";
  const act = document.createElement("div"); act.className = "fl-act"; act.setAttribute("aria-live", "polite");
  // Le voile vit dans la zone, sous le panneau : la zone, collante, forme son propre plan d'empilement.
  zone.appendChild(btn); zone.appendChild(voile); zone.appendChild(pan); zone.insertAdjacentElement("afterend", act);

  const etroit = window.matchMedia("(max-width:779px)"), racine = document.documentElement, compte = document.querySelector("#count");
  const pose = s => s.selectedIndex > 0, nom = s => s.options[s.selectedIndex].textContent.replace(/^€+\s·\s/, "");
  const maj = () => {
    const P = listes.filter(pose), n = btn.querySelector("b");
    n.hidden = !P.length; n.textContent = P.length;
    btn.setAttribute("aria-label", "Filtres" + (P.length ? " : " + P.length + (P.length > 1 ? " posés" : " posé") : ""));
    const h = P.map(s => '<span class="fl-et">' + esc(nom(s)) + '<button type="button" data-fl-x="' + s.id + '" aria-label="Retirer : ' + esc(nom(s)) + '">×</button></span>').join("");
    if (act.innerHTML !== h) act.innerHTML = h;
    const m = compte && /\d+/.exec(compte.textContent);
    ok.textContent = m ? "Voir " + m[0] + (Number(m[0]) > 1 ? " jeux" : " jeu") : "Voir les jeux";
  };
  // La page n'écoute que l'évènement « input » de ses champs.
  const vider = s => { s.selectedIndex = 0; s.dispatchEvent(new Event("input", { bubbles: true })); };
  const ouvrir = o => {
    if (o === racine.classList.contains("fl-ouvert")) return;
    racine.classList.toggle("fl-ouvert", o); btn.setAttribute("aria-expanded", String(o));
    if (o) listes[0].focus({ preventScroll: true }); else if (pan.contains(document.activeElement)) btn.focus({ preventScroll: true });
  };
  btn.addEventListener("click", () => ouvrir(!racine.classList.contains("fl-ouvert")));
  voile.addEventListener("click", () => ouvrir(false));
  ok.addEventListener("click", () => ouvrir(false));
  pan.addEventListener("click", e => { if (e.target.closest('[data-fl="raz"]')) { listes.filter(pose).forEach(vider); maj(); } });
  act.addEventListener("click", e => { const b = e.target.closest("[data-fl-x]"); if (b) { vider(document.getElementById(b.dataset.flX)); maj(); btn.focus({ preventScroll: true }); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && racine.classList.contains("fl-ouvert")) { e.stopPropagation(); ouvrir(false); } }, true);
  listes.forEach(s => s.addEventListener("input", maj));
  // La page remet parfois ses champs d'elle-même (« Tout réafficher », une indication, une forme galénique) : elle
  // redessine alors sa liste, ou son compteur.
  const liste = document.querySelector("#list");
  if (liste) new MutationObserver(maj).observe(liste, { childList: true });
  if (compte) new MutationObserver(maj).observe(compte, { childList: true, characterData: true, subtree: true });

  // La ligne se colle sous la barre des formes galéniques ; elle se voile dès que la liste passe dessous.
  const barre = document.querySelector(".bar"), marge = zone.closest(".wrap");
  const mesurer = () => {
    const h = barre ? barre.offsetHeight : 0;
    racine.style.setProperty("--fl-haut", h + "px");
    if (marge) racine.style.setProperty("--fl-g", getComputedStyle(marge).paddingLeft);
    zone.classList.toggle("fl-colle", etroit.matches && getComputedStyle(zone).position === "sticky" && zone.getBoundingClientRect().top <= h + 1 && window.scrollY > 0);
  };
  window.addEventListener("scroll", mesurer, { passive: true });
  window.addEventListener("resize", mesurer);
  const large = () => { if (!etroit.matches) ouvrir(false); mesurer(); };
  if (etroit.addEventListener) etroit.addEventListener("change", large); else if (etroit.addListener) etroit.addListener(large);
  mesurer(); maj();
  setTimeout(() => { mesurer(); maj(); }, 800);
})();
