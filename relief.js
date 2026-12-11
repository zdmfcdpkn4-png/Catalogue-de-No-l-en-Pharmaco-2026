/* Reliefs des boutons du catalogue (demande du pharmacien, 11 décembre, maquette approuvée) : formes galéniques, vues,
   barre d'ordonnance, « Filtres » et listes en touches à tranche qui s'enfoncent à l'appui, « Prescrire » bombé,
   badges d'indication à face bombée et médaillon en creux, recherche en creux, étiquettes de filtres.
   Propre au site : une feuille de styles, chargée après filtres.js, sans toucher à index.html hors sa ligne de script.
   Sans ce fichier, les boutons gardent leur aplat. */
(() => {
  const st = document.createElement("style");
  st.textContent = `:root{--rl-fonce:color-mix(in srgb,var(--pressed) 62%,#000)}
.tab{background-image:linear-gradient(180deg,#fff 0,rgba(255,255,255,0) 46%,rgba(38,7,109,.07) 100%);box-shadow:0 4px 0 var(--line),0 7px 6px rgba(60,10,40,.2),inset 0 2px 0 rgba(255,255,255,.95),inset 0 -3px 0 rgba(38,7,109,.1);transition:transform .14s,box-shadow .14s}
.tab:active{transform:translateY(3px);box-shadow:0 1px 0 var(--line),0 2px 3px rgba(60,10,40,.2),inset 0 2px 0 rgba(255,255,255,.95),inset 0 -3px 0 rgba(38,7,109,.1)}
.tab[aria-pressed="true"]{transform:translateY(-2px);background-image:linear-gradient(180deg,rgba(255,255,255,.24),rgba(255,255,255,0) 52%,rgba(0,0,0,.2));box-shadow:0 5px 0 var(--rl-fonce),0 10px 9px rgba(38,7,109,.32),inset 0 1.5px 0 rgba(255,255,255,.38),inset 0 -3px 0 rgba(0,0,0,.2)}
.tab[aria-pressed="true"]:active{transform:translateY(2px);box-shadow:0 1px 0 var(--rl-fonce),0 2px 3px rgba(38,7,109,.3),inset 0 1.5px 0 rgba(255,255,255,.38),inset 0 -3px 0 rgba(0,0,0,.2)}
.tab .ic{background-image:radial-gradient(circle at 32% 26%,rgba(255,255,255,.8) 0 9%,rgba(255,255,255,.3) 10% 34%,rgba(255,255,255,0) 58%),radial-gradient(circle at 68% 80%,rgba(38,7,109,.3),rgba(38,7,109,0) 62%);box-shadow:inset 0 -2px 2px rgba(38,7,109,.25),0 2px 2px rgba(38,7,109,.3)}
.tab .ic svg,.vuebtn svg,.fl-btn svg{filter:drop-shadow(0 1px 0 rgba(255,255,255,.6)) drop-shadow(0 1.5px 1px rgba(38,7,109,.28))}
.bd-f::after{content:"";position:absolute;inset:3%;z-index:1;border-radius:50%;pointer-events:none;background:radial-gradient(110% 80% at 30% 10%,rgba(255,255,255,.5),rgba(255,255,255,0) 46%),radial-gradient(100% 90% at 64% 108%,rgba(38,7,109,.2),rgba(38,7,109,0) 58%);box-shadow:inset 2px 3px 0 rgba(255,255,255,.85),inset -2px -3px 3px rgba(38,7,109,.14)}
.bd-f::before{content:"";position:absolute;left:24.5%;top:24.5%;width:51%;height:51%;z-index:1;border-radius:50%;pointer-events:none;box-shadow:inset 0 3px 4px rgba(38,7,109,.22),0 1.5px 0 rgba(255,255,255,.85)}
.chip.bd[aria-pressed="true"] .bd-f::before{box-shadow:inset 0 3px 4px rgba(0,0,0,.4),0 1.5px 0 rgba(255,255,255,.25)}
.chip.bd[aria-pressed="true"] .bd-f::after{background:radial-gradient(110% 80% at 30% 10%,rgba(255,255,255,.26),rgba(255,255,255,0) 46%);box-shadow:inset 2px 3px 0 rgba(255,255,255,.3)}
.chip.bd:not([aria-pressed="true"]) .bd-f>svg{filter:drop-shadow(0 1px 0 rgba(255,255,255,.7))}
.bd-o{box-shadow:3px 8px 10px rgba(60,10,40,.3)}
.rxbtn{background-image:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 50%,rgba(0,0,0,.22));box-shadow:0 4px 0 #14033D,0 8px 8px rgba(38,7,109,.3),inset 0 1.5px 0 rgba(255,255,255,.4);transition:transform .12s,box-shadow .12s}
.rxbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #14033D,0 2px 3px rgba(38,7,109,.3),inset 0 1.5px 0 rgba(255,255,255,.4)}
.rxbtn[aria-pressed="true"]{background-image:linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,0) 50%,rgba(120,40,0,.22));box-shadow:0 4px 0 #26076D,0 8px 8px rgba(38,7,109,.3),inset 0 1.5px 0 rgba(255,255,255,.6)}
.rxbtn .sym{text-shadow:0 1px 0 rgba(0,0,0,.45)}
.vuebtn,.rx button,.fl-btn,.filters select{background-image:linear-gradient(180deg,#fff 0,rgba(255,255,255,0) 46%,rgba(38,7,109,.07) 100%);box-shadow:0 4px 0 var(--line),inset 0 2px 0 rgba(255,255,255,.95),inset 0 -3px 0 rgba(38,7,109,.1)}
.vuebtn,.rx button,.fl-btn{transition:transform .12s,box-shadow .12s}
.vuebtn:active,.rx button:active,.fl-btn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--line),inset 0 2px 0 rgba(255,255,255,.95),inset 0 -3px 0 rgba(38,7,109,.1)}
.rx button.main,.fl-ok,.vuebtn[aria-pressed="true"]{background-image:linear-gradient(180deg,rgba(255,255,255,.24),rgba(255,255,255,0) 52%,rgba(0,0,0,.2));box-shadow:0 4px 0 var(--rl-fonce),inset 0 1.5px 0 rgba(255,255,255,.38),inset 0 -3px 0 rgba(0,0,0,.2)}
.rx button.main:active,.fl-ok:active{transform:translateY(3px);box-shadow:0 1px 0 var(--rl-fonce),inset 0 1.5px 0 rgba(255,255,255,.38),inset 0 -3px 0 rgba(0,0,0,.2)}
.filters input[type=search]{background-image:none;box-shadow:inset 0 3px 5px rgba(38,7,109,.2),inset 0 -1.5px 0 rgba(255,255,255,.95),0 1.5px 0 rgba(255,255,255,.55)}
.fl-et{background-image:linear-gradient(180deg,rgba(255,255,255,.6),rgba(255,255,255,0) 50%,rgba(120,90,0,.14));box-shadow:0 3px 0 var(--line),inset 0 1.5px 0 rgba(255,255,255,.9)}
.fl-et button{background-image:radial-gradient(circle at 32% 26%,rgba(255,255,255,.5) 0 12%,rgba(255,255,255,0) 55%);box-shadow:inset 0 -2px 2px rgba(0,0,0,.35),0 1.5px 1px rgba(38,7,109,.35)}
@media(prefers-reduced-motion:reduce){.tab,.rxbtn,.vuebtn,.rx button,.fl-btn{transition:none}}`;
  document.head.appendChild(st);
})();
