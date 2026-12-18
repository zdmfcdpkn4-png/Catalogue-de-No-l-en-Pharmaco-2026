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

/* Objets en volume (demande du pharmacien, 11 décembre, proposition 2 d'une maquette) : les dessins au trait des formes
   galéniques (#tabs .tab .ic) et des huit badges d'indication (badges.js) sont redessinés avec dégradés, verre, reflets
   et ombre au sol ; touches des formes en pilule à cerclage violet brillant, badges à cerclage brillant et face bombée.
   Les dessins d'origine restent dans index.html et badges.js : ce bloc les remplace à l'affichage. */
(() => {
  const N = "#26076D";
  // Teintes : [clair, moyen, sombre]
  const T = { Or: ["#FFF6BF", "#ECD567", "#A98A22"], Og: ["#FFC9A3", "#EC7739", "#A8440F"], Ro: ["#FBE6F5", "#E5B4D9", "#A9719A"], Vi: ["#E6DCFD", "#B9A6F0", "#6F58B8"], Ve: ["#EDF9F0", "#BFE3C9", "#6FA784"], Ma: ["#6A4BC4", "#26076D", "#12023A"], Ac: ["#FFFFFF", "#CBD2DE", "#7F8899"], Cr: ["#FFFFFF", "#FFFBF2", "#D8CDB6"] };
  let defs = "";
  for (const k in T) {
    const [a, b, c] = T[k];
    defs += '<linearGradient id="o' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".45" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>'
      + '<linearGradient id="o' + k + 'H" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + b + '"/><stop offset=".28" stop-color="' + a + '"/><stop offset=".6" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>'
      + '<radialGradient id="o' + k + 'R" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="' + a + '"/><stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>';
  }
  // Verre : presque transparent, bords plus denses
  defs += '<linearGradient id="oGl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9FB4D6" stop-opacity=".75"/><stop offset=".22" stop-color="#fff" stop-opacity=".9"/><stop offset=".6" stop-color="#EAF1FB" stop-opacity=".55"/><stop offset="1" stop-color="#8FA3C6" stop-opacity=".8"/></linearGradient>'
    + '<linearGradient id="oGlV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FB4D6" stop-opacity=".75"/><stop offset=".22" stop-color="#fff" stop-opacity=".9"/><stop offset=".6" stop-color="#EAF1FB" stop-opacity=".55"/><stop offset="1" stop-color="#8FA3C6" stop-opacity=".8"/></linearGradient>'
    + '<radialGradient id="oOm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#12023A" stop-opacity=".45"/><stop offset="1" stop-color="#12023A" stop-opacity="0"/></radialGradient>';
  defs += '<linearGradient id="oRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9A6F0"/><stop offset=".18" stop-color="#6A4BC4"/><stop offset=".5" stop-color="#2B0B7A"/><stop offset=".82" stop-color="#1A0450"/><stop offset="1" stop-color="#7E5BE0"/></linearGradient>'
    + '<radialGradient id="oFace" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#FFFBF2"/><stop offset="1" stop-color="#E9DDF3"/></radialGradient>'
    + '<radialGradient id="oFaceP" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#5A3BB0"/><stop offset=".6" stop-color="#26076D"/><stop offset="1" stop-color="#14033F"/></radialGradient>';
  const boite = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  boite.setAttribute("width", "0"); boite.setAttribute("height", "0"); boite.setAttribute("aria-hidden", "true");
  boite.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  boite.innerHTML = "<defs>" + defs + "</defs>";
  document.body.appendChild(boite);

  const u = k => "url(#o" + k + ")";
  const sol = (cx, cy, rx) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + (rx * .22).toFixed(2) + '" fill="url(#oOm)" stroke="none"/>';
  const ecl = (d, w, o) => '<path d="' + d + '" stroke="#fff" stroke-opacity="' + (o || .85) + '" stroke-width="' + (w || 1) + '" fill="none"/>';
  const pion = (x, y, k) => '<path d="M' + (x - 4.5) + " " + (y + 11) + "L" + (x - 2) + " " + (y + 3) + "h4L" + (x + 4.5) + " " + (y + 11) + 'Z" fill="' + u(k + "H") + '"/><circle cx="' + x + '" cy="' + y + '" r="3.2" fill="' + u(k + "R") + '"/><circle cx="' + (x - 1.1) + '" cy="' + (y - 1.2) + '" r=".8" fill="#fff" fill-opacity=".9" stroke="none"/>';
  const pt = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + N + '" stroke="none"/><circle cx="' + (x - r * .3) + '" cy="' + (y - r * .3) + '" r="' + r * .35 + '" fill="#fff" fill-opacity=".5" stroke="none"/>';
  const svg = (c, sw) => '<svg viewBox="0 0 32 32" fill="none" stroke="' + N + '" stroke-width="' + (sw || 1.3) + '" stroke-linejoin="round" stroke-linecap="round">' + c + "</svg>";
  const MEEPLE = "M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z";

  // Formes galéniques (onglets)
  const FORMES = {
    E: '<g transform="rotate(-40 16 16)">' + sol(16, 22.5, 11)
      + '<rect x="1.2" y="12.2" width="2" height="7.6" rx="1" fill="' + u("AcH") + '"/><rect x="3" y="15.1" width="9" height="1.8" fill="' + u("Ac") + '"/>'
      + '<rect x="8.6" y="10.2" width="2" height="11.6" rx="1" fill="' + u("Ac") + '"/>'
      + '<rect x="10.4" y="11.8" width="14" height="8.4" rx="1.8" fill="url(#oGlV)"/>'
      + '<rect x="14.6" y="12.5" width="9.1" height="7" rx="1.1" fill="' + u("Or") + '" fill-opacity=".9" stroke="none"/>'
      + '<rect x="12.6" y="12.3" width="2.2" height="7.4" rx=".5" fill="' + u("Ma") + '" stroke="none"/>'
      + '<path d="M17 11.8v2.6M19.5 11.8v1.8M22 11.8v2.6" stroke-width=".8"/>' + ecl("M11.6 13.5h11.4", 1.1)
      + '<path d="M24.4 14.3h2.6l1 .8v1.8l-1 .8h-2.6z" fill="' + u("Ac") + '"/><path d="M28 16h3.4" stroke="#7F8899" stroke-width="1"/></g>',
    F: sol(16, 30, 11)
      + '<path d="M9.2 18v2c0 2.6 6.8 2.4 6.8 5.4M22.8 18v2c0 2.6-6.8 2.4-6.8 5.4V30" stroke="#9FB4D6" stroke-width="2.4"/><path d="M9.2 18v2c0 2.6 6.8 2.4 6.8 5.4M22.8 18v2c0 2.6-6.8 2.4-6.8 5.4V30" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>'
      + '<path d="M9.2 1.6V4M22.8 1.6V4" stroke-width="1.6"/>'
      + '<rect x="4" y="4" width="10.4" height="14" rx="3" fill="url(#oGl)"/><path d="M4.7 9.5h9v5.4a2.4 2.4 0 0 1-2.4 2.4H7.1a2.4 2.4 0 0 1-2.4-2.4z" fill="' + u("Or") + '" fill-opacity=".92" stroke="none"/>'
      + '<rect x="17.6" y="4" width="10.4" height="14" rx="3" fill="url(#oGl)"/><path d="M18.3 7.5h9v7.4a2.4 2.4 0 0 1-2.4 2.4h-4.2a2.4 2.4 0 0 1-2.4-2.4z" fill="' + u("Og") + '" fill-opacity=".92" stroke="none"/>'
      + ecl("M6.4 6.6v8", 1.2) + ecl("M20 6.6v8", 1.2),
    I: sol(16, 30.4, 9)
      + '<path d="M16 24.5v5.6" stroke="#9FB4D6" stroke-width="2.6"/><rect x="14.3" y="24.2" width="3.4" height="2.6" rx=".6" fill="' + u("AcH") + '"/>'
      + '<path d="M11.5 3h9a4 4 0 0 1 4 4v11.5a5.5 5.5 0 0 1-5.5 5.5h-6A5.5 5.5 0 0 1 7.5 18.500V7a4 4 0 0 1 4-4z" fill="url(#oGl)"/>'
      + '<path d="M8.3 11.5c2.5-1.2 5 1.2 7.700 0s5.2-1.200 7.700 0v7a4.800 4.800 0 0 1-4.800 4.800h-5.800a4.800 4.800 0 0 1-4.800-4.800z" fill="' + u("Vi") + '" fill-opacity=".95" stroke="none"/>'
      + '<circle cx="16" cy="6.300" r="1.300" fill="#fff" stroke-width="1"/><rect x="13" y="14.500" width="8.500" height="5.500" rx=".8" fill="#fff" fill-opacity=".92" stroke-width=".7"/><path d="M14.400 16.400h5.600M14.400 18.200h3.600" stroke-width=".7"/>'
      + ecl("M10.200 6.500v13", 1.400),
    X: sol(13, 26, 9)
      + '<path d="M12.500 23v2.200c0 2.200 1.600 3.300 4 3.300h8.500" stroke="#9FB4D6" stroke-width="2.200"/><path d="M12.500 23v2.200c0 2.200 1.600 3.300 4 3.300h8.500" stroke="#fff" stroke-opacity=".8" stroke-width=".7"/>'
      + '<rect x="25" y="25.800" width="4" height="5.400" rx="1" fill="' + u("AcH") + '"/>'
      + '<rect x="5" y="2.500" width="15" height="20.500" rx="7.500" fill="url(#oGl)"/>'
      + '<ellipse cx="12.500" cy="12.800" rx="4.300" ry="6.600" fill="' + u("OgR") + '" stroke-width="1"/><ellipse cx="11" cy="10" rx="1.200" ry="2.200" fill="#fff" fill-opacity=".75" stroke="none"/>'
      + '<rect x="10.300" y="1.200" width="4.400" height="2.400" rx=".8" fill="' + u("Ma") + '" stroke="none"/>' + ecl("M7.600 7.500v10.500", 1.300),
  };

  // Indications (badges)
  const BADGES = {
    petits: sol(16, 28.300, 10) + '<g transform="translate(2.500 3.500) scale(.27)"><path d="' + MEEPLE + '" fill="' + u("OgR") + '" stroke-width="5"/><path d="M40 12c2-4 8-6 13-4" stroke="#fff" stroke-opacity=".85" stroke-width="4" fill="none"/><path d="M14 56c6-6 16-10 24-12" stroke="#fff" stroke-opacity=".6" stroke-width="3.500" fill="none"/></g>'
      + '<ellipse cx="16" cy="10.600" rx="3.600" ry="2.300" fill="' + u("RoR") + '" stroke-width="1.100"/><circle cx="16" cy="13.800" r="1.700" stroke-width="1.100" fill="' + u("OrR") + '"/><ellipse cx="14.900" cy="10" rx="1" ry=".5" fill="#fff" fill-opacity=".8" stroke="none"/>',
    apero: sol(16, 28.500, 7) + '<path d="M16 21v7" stroke="#9FB4D6" stroke-width="2.200"/><path d="M15.600 21v7" stroke="#fff" stroke-opacity=".8" stroke-width=".6"/><ellipse cx="16" cy="28" rx="5.500" ry="1.300" fill="url(#oGl)"/>'
      + '<path d="M5 9h22L16 21Z" fill="url(#oGl)"/><path d="M8.200 11.500h15.600L16 20Z" fill="' + u("Vi") + '" fill-opacity=".95" stroke="none"/><ellipse cx="16" cy="11.500" rx="7.800" ry=".9" fill="#E6DCFD" stroke="none"/>' + ecl("M8.500 10.500l5 6", .9)
      + '<g transform="rotate(14 21 7)"><rect x="16.500" y="2.500" width="9" height="9" rx="2.200" fill="' + u("OrR") + '"/><path d="M18 3.600h5.500" stroke="#fff" stroke-opacity=".9" stroke-width=".8"/>' + pt(19.200, 5.400, .9) + pt(22.800, 9, .9) + pt(21, 7.200, .9) + "</g>",
    deux: sol(16, 28.300, 13) + '<path d="M3 28V15a13 13 0 0 1 26 0v13Z" fill="' + u("VeR") + '" fill-opacity=".8"/><path d="M6.500 26V15.500a9.500 9.500 0 0 1 5-8.300" stroke="#fff" stroke-opacity=".9" stroke-width="1.500"/>'
      + pion(11, 13.500, "Og") + pion(21, 13.500, "Or") + '<rect x="2" y="26.800" width="28" height="2.600" rx="1.200" fill="' + u("Ac") + '"/>',
    coop: sol(16, 25, 13) + '<rect x="3" y="9" width="13" height="14" rx="2" fill="' + u("Og") + '"/><rect x="16" y="9" width="13" height="14" rx="2" fill="' + u("Or") + '"/><circle cx="17" cy="16" r="3.300" fill="' + u("OgR") + '"/><path d="M16 9v3.600M16 19.400V23"/>'
      + ecl("M4.800 10.600h9", .9) + ecl("M18 10.600h9", .9) + '<path d="M4.500 21.800h10M17.500 21.800h10" stroke="#12023A" stroke-opacity=".25" stroke-width="1"/><circle cx="16" cy="14.900" r=".9" fill="#fff" fill-opacity=".8" stroke="none"/>',
    solo: '<path d="M19 3A13 13 0 1 0 29 21A10.500 10.500 0 0 1 19 3Z" fill="' + u("OrR") + '"/><circle cx="11" cy="14" r="1.700" fill="#A98A22" fill-opacity=".45" stroke="none"/><circle cx="14.500" cy="21.500" r="1.200" fill="#A98A22" fill-opacity=".45" stroke="none"/><circle cx="9.500" cy="20" r=".8" fill="#A98A22" fill-opacity=".45" stroke="none"/>'
      + ecl("M8 11.500a11 11 0 0 1 6.500-5.500", 1.100) + pion(24.500, 5.500, "Og"),
    prix: sol(16, 29.300, 11) + '<ellipse cx="16" cy="17.800" rx="12.500" ry="12.500" fill="' + u("Or") + '" /><circle cx="16" cy="15.500" r="12.500" fill="' + u("OrR") + '"/><circle cx="16" cy="15.500" r="9.400" stroke="#A98A22" stroke-width="1" fill="none"/><circle cx="16" cy="15.500" r="9.400" stroke="#fff" stroke-opacity=".6" stroke-width=".5" fill="none" transform="translate(.4 .4)"/>'
      + '<path d="M20.500 11.500a5.600 5.600 0 1 0 0 8.400M9.500 14.300h7M9.500 17.300h7" stroke="#fff" stroke-opacity=".7" stroke-width="2.200" transform="translate(.5 .6)"/><path d="M20.500 11.500a5.600 5.600 0 1 0 0 8.400M9.500 14.300h7M9.500 17.300h7" stroke-width="2"/>' + ecl("M6.500 11a10.500 10.500 0 0 1 6-5.500", 1.200),
    prime: '<path d="M9 2h6l3 9h-6Z" fill="' + u("OgH") + '"/><path d="M23 2h-6l-3 9h6Z" fill="' + u("RoH") + '"/>' + sol(16, 29.800, 8)
      + '<circle cx="16" cy="20.800" r="9" fill="' + u("Or") + '"/><circle cx="16" cy="20" r="9" fill="' + u("OrR") + '"/><circle cx="16" cy="20" r="6.900" stroke="#A98A22" stroke-width=".8" fill="none"/>'
      + '<path d="M16 14.600l1.600 3.400 3.700.4-2.800 2.500.8 3.700L16 22.700l-3.300 1.900.8-3.700-2.800-2.500 3.700-.4Z" fill="' + u("Ma") + '" stroke="none"/>' + ecl("M9.500 16.500a7.500 7.500 0 0 1 4.500-4", 1.100),
    cerveau: sol(16, 29.300, 11) + '<path d="M13 3v8L5.300 25.600A2.300 2.300 0 0 0 7.300 29h17.400a2.300 2.300 0 0 0 2-3.400L19 11V3" fill="url(#oGl)"/>'
      + '<path d="M9.600 18.200h12.800l3.600 7.200a1.800 1.800 0 0 1-1.600 2.800H7.600a1.800 1.800 0 0 1-1.600-2.800Z" fill="' + u("Og") + '" fill-opacity=".95" stroke="none"/><ellipse cx="16" cy="18.200" rx="6.400" ry=".9" fill="#FFC9A3" stroke="none"/>'
      + '<rect x="11" y="2" width="10" height="2" rx="1" fill="url(#oGlV)"/>' + ecl("M14.300 5.500v5.800L9 22", 1.100)
      + '<circle cx="12.500" cy="24.800" r="1.200" fill="#fff" fill-opacity=".55" stroke="none"/><circle cx="16.500" cy="21.800" r="1" fill="#fff" fill-opacity=".55" stroke="none"/><circle cx="20" cy="25" r="1.300" fill="#fff" fill-opacity=".55" stroke="none"/>',
  };

  const st = document.createElement("style");
  st.textContent = `
#tabs .tab{border:5px solid transparent;border-radius:999px;padding:5px 20px 5px 6px;gap:11px;background:radial-gradient(120% 90% at 30% 0,#fff,rgba(255,255,255,0) 60%) padding-box,linear-gradient(180deg,#FFFDF8,#F3E8F4) padding-box,linear-gradient(180deg,#B9A6F0 0,#6A4BC4 16%,#2B0B7A 48%,#1A0450 80%,#7E5BE0 100%) border-box;box-shadow:0 5px 0 #17034A,0 12px 14px rgba(120,40,0,.38),inset 0 2px 1px #fff,inset 0 -4px 6px rgba(38,7,109,.16);transform:none}
#tabs .tab:active{transform:translateY(4px);box-shadow:0 1px 0 #17034A,0 3px 5px rgba(120,40,0,.35),inset 0 2px 1px #fff,inset 0 -4px 6px rgba(38,7,109,.16)}
#tabs .tab[aria-pressed="true"]{transform:translateY(-2px);background:radial-gradient(120% 90% at 30% 0,rgba(255,255,255,.3),rgba(255,255,255,0) 60%) padding-box,linear-gradient(180deg,#4A2AA6,#1E0558) padding-box,linear-gradient(180deg,#FFF6BF 0,#ECD567 30%,#A98A22 75%,#FFE98A 100%) border-box;box-shadow:0 6px 0 #17034A,0 15px 16px rgba(60,10,60,.45),inset 0 2px 1px rgba(255,255,255,.4),inset 0 -4px 6px rgba(0,0,0,.3)}
#tabs .tab .ic.ob{width:46px;height:46px;border:0;background:radial-gradient(circle at 34% 24%,color-mix(in srgb,var(--c) 40%,#fff) 0,var(--c) 52%,color-mix(in srgb,var(--c) 62%,#000) 100%);box-shadow:0 0 0 2.5px color-mix(in srgb,var(--c) 70%,#000),0 0 0 4px color-mix(in srgb,var(--c) 55%,#fff),0 3px 4px 3px rgba(38,7,109,.35),inset 0 -5px 7px rgba(18,2,58,.3),inset 0 3px 4px rgba(255,255,255,.7);margin:2px 2px 2px 3px}
#tabs .tab .ic.ob::after{content:"";position:absolute;left:18%;top:8%;width:46%;height:26%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,0));pointer-events:none}
#tabs .tab .ic.ob{position:relative}
#tabs .tab .ic.ob svg{width:34px;height:34px;filter:drop-shadow(0 2px 1.5px rgba(18,2,58,.4))}
@media(max-width:560px){#tabs .tab{border-width:4px;padding:3px 16px 3px 4px;gap:9px}#tabs .tab .ic.ob{width:38px;height:38px}#tabs .tab .ic.ob svg{width:28px;height:28px}}
.bd-f .bd-fond.ob{fill:url(#oFace);stroke:url(#oRim)}
.chip.bd[aria-pressed="true"] .bd-fond.ob{fill:url(#oFaceP)}
.bd-f::after,.bd-f::before{display:none}
.bd-f .bd-n{font-size:9.6px}.bd-f .bd-p{font-size:6.6px}.bd-f .bd-p.long{font-size:5.6px}
@media(max-width:560px){.bd-f .bd-n{font-size:11.6px}}
.bd-f svg svg.ob{filter:drop-shadow(0 2.5px 2px rgba(18,2,58,.35))}
#presets .chip.bd .bd-o{background:#17034A;box-shadow:4px 10px 12px rgba(120,40,0,.4)}
`;
  document.head.appendChild(st);
  const poser = () => {
    document.querySelectorAll("#tabs .tab .ic:not(.ob)").forEach(s => { const k = s.closest(".tab").dataset.c; if (FORMES[k]) { s.innerHTML = svg(FORMES[k], 1.1); s.classList.add("ob"); } });
    document.querySelectorAll("#presets .chip.bd").forEach(b => { const k = b.dataset.p; if (!BADGES[k]) return; const f = b.querySelector(".bd-fond:not(.ob)"); if (f) { f.setAttribute("r", "45.5"); f.setAttribute("stroke-width", "7"); f.classList.add("ob");
        f.insertAdjacentHTML("afterend", '<circle cx="50" cy="50" r="48.4" fill="none" stroke="#17034A" stroke-width="1.2"/><circle cx="50" cy="50" r="41.6" fill="none" stroke="#17034A" stroke-opacity=".55" stroke-width="1"/><path d="M14 30a41 41 0 0 1 44-25" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/><path d="M82 74a41 41 0 0 1-30 21" fill="none" stroke="#C9B8FF" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>');
        const fs = b.querySelector(".bd-f svg svg"); if (fs) { fs.setAttribute("x", "27"); fs.setAttribute("y", "28.5"); fs.setAttribute("width", "46"); fs.setAttribute("height", "46"); }
        b.querySelectorAll('path[id$="-h"]').forEach(p => p.setAttribute("d", "M17.5 50a32.5 32.5 0 0 1 65 0")); b.querySelectorAll('path[id$="-b"]').forEach(p => p.setAttribute("d", "M11.5 50a38.5 38.5 0 0 0 77 0"));
        const c = b.querySelector(".bd-c"); if (c) c.setAttribute("r", "24"); }
      b.querySelectorAll("svg svg:not(.ob)").forEach(s => { s.setAttribute("stroke-width", "1.300"); s.innerHTML = BADGES[k]; s.classList.add("ob"); }); });
  };
  poser();
  ["#tabs", "#presets"].forEach(q => { const e = document.querySelector(q); if (e) new MutationObserver(poser).observe(e, { childList: true, subtree: true }); });
})();
