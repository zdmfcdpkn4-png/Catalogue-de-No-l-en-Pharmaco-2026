/* Habillage de Noël du site, les 24 et 25 décembre (demande du pharmacien, 21 décembre). Simple affichage, aucun appel serveur.
   - Une guirlande d'ampoules de toutes les couleurs en haut de la page d'accueil (.nl-guir).
   - Une banderole de nuit sous le titre, avant la citation du jour (.nl-ban) : « Joyeux Noël » écrit en ampoules colorées qui
     rayonnent, et un meeple en traîneau de père Noël, tiré par un renne, qui la traverse en semant des cadeaux. Le meeple est
     celui du joueur identifié sur l'appareil (PharmacoAcces, lecture seule), sinon un meeple doré.
   - Dates à l'heure de Paris, surveillées sur une page restée ouverte (arrivée le 24 à minuit, retrait le 26 à minuit).
   - Mouvement réduit : ampoules allumées sans battement, traîneau posé, quelques cadeaux au sol.
   - Essais : « ?noel=essai » montre le 25, « ?noel=essai-24 » le 24, quelle que soit la date ; « ?noel=non » coupe tout. */
(() => {
  "use strict";
  const voulu = new URLSearchParams(location.search).get("noel");
  if (voulu === "non") return;
  const essai = voulu === "essai" || voulu === "essai-24";
  const DE = "2026-12-24", A = "2026-12-25";
  const jourParis = () => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(Date.now())); } catch (e) { return new Date(Date.now()).toISOString().slice(0, 10); } };
  const jourFete = () => { if (essai) return voulu === "essai-24" ? 24 : 25; const j = jourParis(); return j >= DE && j <= A ? Number(j.slice(8)) : 0; };
  const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const TEXTES = {
    24: ["Réveillon : le traîneau est chargé, lot libéré ce soir.", "Le père Noël, sous double contrôle"],
    25: ["Posologie du jour : de la joie, à volonté. Aucun effet indésirable connu.", "Le père Noël, tournée validée"],
  };
  const COUL = ["#FF4D5E", "#FFC53D", "#38D67A", "#3DB8FF", "#FF7AD9", "#FF8A3D", "#B48CFF"];
  // Lettres en points, 5 colonnes sur 7 lignes ; le tréma occupe la ligne du dessus.
  const L = {
    J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  };
  // Une ampoule : culot, verre éteint, puis le calque allumé (.l : halo, verre lumineux, reflet) que les séquences font battre.
  // Variables lues par les séquences : --x colonne, --y ligne, --k couleur, --p parité, --r retard tiré.
  let rang = 0;
  const ampoule = (cx, cy, R, x, y) => {
    const i = rang++, k = i % COUL.length;
    return '<g class="nl-a" style="--x:' + x + ";--y:" + y + ";--k:" + k + ";--p:" + (i % 2) + ";--r:" + ((i * 37) % 23) / 10 + 's" data-k="' + k + '"><rect class="q" x="' + (cx - R * 0.42) + '" y="' + (cy - R * 1.42) + '" width="' + R * 0.84 + '" height="' + R * 0.62 + '" rx="' + R * 0.14 + '"/><circle class="o" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#nlO' + k + ')"/><g class="l"><circle cx="' + cx + '" cy="' + cy + '" r="' + R * 2.5 + '" fill="url(#nlH' + k + ')"/><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#nlG' + k + ')"/></g><ellipse class="e" cx="' + (cx - R * 0.34) + '" cy="' + (cy - R * 0.4) + '" rx="' + R * 0.3 + '" ry="' + R * 0.2 + '" transform="rotate(-35 ' + (cx - R * 0.34) + " " + (cy - R * 0.4) + ')"/></g>';
  };
  let colonne = 0;
  function mot(m) {
    const P = 10, R = 3.7, lettres = [...m], larg = lettres.length * 6 - 1, c0 = colonne;
    let s = "";
    lettres.forEach((c, k) => {
      const g = L[c === "Ë" ? "E" : c], x0 = k * 6;
      const pt = (x, y) => { s += ampoule((x0 + x) * P + P / 2, (y + 2) * P + P / 2 + 1, R, c0 + x0 + x, y + 2); };
      if (c === "Ë") { pt(1, -2); pt(3, -2); }
      g.forEach((l, y) => [...l].forEach((v, x) => { if (v === "1") pt(x, y); }));
    });
    colonne += larg + 2;
    return '<svg class="nl-mot" viewBox="0 0 ' + larg * P + " " + 9 * P + '" style="--n:' + larg + '" aria-hidden="true">' + s + "</svg>";
  }
  // Dégradés communs des ampoules (verre allumé, verre éteint, halo), un jeu par couleur.
  const mel = (h, v, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + v * t).toString(16).padStart(2, "0")).join("");
  const DEGRADES = '<svg class="nl-defs" width="0" height="0" aria-hidden="true"><defs>' + COUL.map((c, k) =>
    '<radialGradient id="nlG' + k + '" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="' + mel(c, 255, 0.6) + '"/><stop offset=".6" stop-color="' + c + '"/><stop offset="1" stop-color="' + mel(c, 0, 0.42) + '"/></radialGradient>'
    + '<radialGradient id="nlO' + k + '" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="' + mel(c, 0, 0.35) + '"/><stop offset=".55" stop-color="' + mel(c, 0, 0.68) + '"/><stop offset="1" stop-color="' + mel(c, 0, 0.86) + '"/></radialGradient>'
    + '<radialGradient id="nlH' + k + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".75"/><stop offset=".4" stop-color="' + c + '" stop-opacity=".3"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>').join("") + "</defs></svg>";
  const MEEPLE = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#FFF6DD" stroke="#26076D" stroke-width="2"/><path d="M20 7.5a4.6 4.6 0 0 1 4.5 5.6c4 1 7.6 2.9 7.6 5.2 0 1.9-2.6 2.3-5.2 2.1l2.7 9.6h-6.3L20 24.6 16.7 30h-6.3l2.7-9.6c-2.6.2-5.2-.2-5.2-2.1 0-2.3 3.6-4.2 7.6-5.2A4.6 4.6 0 0 1 20 7.5Z" fill="#ECD567" stroke="#26076D" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const BONNET_IN = '<path d="M4 18C5 8 12 3 19 4c4 .6 7 3 8.500 7.500L22 12c1 2 1.500 4 1.500 6Z" fill="#E5283C" stroke="#26076D" stroke-width="1.5" stroke-linejoin="round"/><rect x="2" y="16" width="23" height="6" rx="3" fill="#fff" stroke="#26076D" stroke-width="1.5"/><circle cx="27.200" cy="11.500" r="2.600" fill="#fff" stroke="#26076D" stroke-width="1.300"/>';
  const bonnet = cls => '<svg class="' + cls + '" viewBox="0 0 30 24" aria-hidden="true">' + BONNET_IN + "</svg>";
  const BONNET = bonnet("nl-bon");
  // Le renne et le traîneau ; le meeple (.nl-av) est posé par-dessus, dans le traîneau.
  const ATTELAGE = '<svg class="nl-att" viewBox="0 0 170 70" aria-hidden="true">'
    + '<path d="M62 44C80 40 96 39 110 40" fill="none" stroke="#ECD567" stroke-width="1.6" stroke-dasharray="4 3"/>'
    + '<g class="nl-ren"><path d="M118 52v12M126 52v12M140 52v12M147 52v12" stroke="#7A4A22" stroke-width="3.400" stroke-linecap="round"/><ellipse cx="132" cy="46" rx="19" ry="9.500" fill="#A9682F" stroke="#26076D" stroke-width="1.600"/><path d="M112 44l-5-4" stroke="#A9682F" stroke-width="3" stroke-linecap="round"/><path d="M146 42l6-13" stroke="#A9682F" stroke-width="7" stroke-linecap="round"/><ellipse cx="156" cy="26" rx="9" ry="6.500" fill="#A9682F" stroke="#26076D" stroke-width="1.600"/><circle cx="165" cy="26.500" r="3.200" fill="#FF3B4E" stroke="#26076D" stroke-width="1.200"/><circle cx="157" cy="24" r="1.300" fill="#26076D"/><path d="M151 20l-3-9m0 4l-4-3m7 8l3-10m0 5l4-3" fill="none" stroke="#7A4A22" stroke-width="1.800" stroke-linecap="round"/><path d="M118 43h28" stroke="#E5283C" stroke-width="2.400"/><circle cx="132" cy="50" r="2.200" fill="#FFC53D" stroke="#26076D" stroke-width=".8"/></g>'
    + '<g class="nl-tra"><path d="M8 62c-5 0-7-5-3-8M10 62h58c6 0 9-4 9-8" fill="none" stroke="#ECD567" stroke-width="3" stroke-linecap="round"/><path d="M22 54v8M56 54v8" stroke="#ECD567" stroke-width="2.400"/><path d="M10 30c0-6 4-9 8-9 2 0 3 2 3 5v6h36c0-7 4-12 10-12 4 0 6 3 6 7 0 15-7 28-20 28H22C14 55 10 46 10 30Z" fill="#E5283C" stroke="#26076D" stroke-width="1.800" stroke-linejoin="round"/><path d="M14 44c8 5 38 5 50-2" fill="none" stroke="#FFC53D" stroke-width="2.200" stroke-linecap="round"/><path d="M12 30c-1-10 5-17 13-15 5 1 6 6 5 11l-1 6H21Z" fill="#8A5A2B" stroke="#26076D" stroke-width="1.600" stroke-linejoin="round"/><path d="M17 17l5-5 4 4" fill="none" stroke="#26076D" stroke-width="1.500" stroke-linecap="round"/><rect x="24" y="23" width="9" height="9" rx="1.500" fill="#38D67A" stroke="#26076D" stroke-width="1.200"/><path d="M28.500 23v9M24 27.500h9" stroke="#FFC53D" stroke-width="1.400"/></g></svg>';
  const cadeau = c => '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="7" width="16" height="12" rx="2" fill="' + c + '" stroke="#26076D" stroke-width="1.500"/><rect x="1" y="5" width="18" height="4.500" rx="1.500" fill="' + c + '" stroke="#26076D" stroke-width="1.500"/><path d="M10 5v14" stroke="#FFF6DD" stroke-width="2.600"/><path d="M10 5C7 1 3 2 5 4.500c1 1 3 .800 5 .500 2 .300 4 .500 5-.500 2-2.500-2-3.500-5 .500Z" fill="#FFF6DD" stroke="#26076D" stroke-width="1.200" stroke-linejoin="round"/></svg>';

  const CSS = `
.nl-guir{position:absolute;top:0;left:0;right:0;height:34px;overflow:hidden;pointer-events:none;z-index:2}
.nl-guir svg{display:block;width:100%;height:34px}
.nl-guir .f{fill:none;stroke:#1B0B4B;stroke-width:1.6;opacity:.75}
.nl-ban{position:relative;overflow:hidden;max-width:600px;margin:14px 0 18px;padding:60px 14px 14px;border:3px solid #26076D;border-radius:22px;background:radial-gradient(120% 90% at 50% 0,#3A1C8C 0,#1B0B4B 55%,#0E0530 100%);box-shadow:5px 5px 0 #26076D,inset 0 0 0 2px rgba(236,213,103,.55);color:#FFF6DD;text-align:center;isolation:isolate;animation:nlEntre .7s cubic-bezier(.2,.9,.3,1.2) both}
.nl-ban::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:radial-gradient(1.4px 1.4px at 12% 22%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 31% 64%,#FFE9A8 99%,transparent),radial-gradient(1.6px 1.6px at 54% 14%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 71% 52%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 88% 28%,#FFE9A8 99%,transparent),radial-gradient(1.2px 1.2px at 94% 78%,#fff 99%,transparent),radial-gradient(1.3px 1.3px at 6% 82%,#fff 99%,transparent);opacity:.8;animation:nlEtoiles 3.4s ease-in-out infinite alternate}
.nl-ban::after{content:"";position:absolute;left:0;right:0;bottom:0;height:16px;z-index:-1;pointer-events:none;background:radial-gradient(60% 130% at 20% 100%,#fff 60%,transparent 61%),radial-gradient(50% 120% at 62% 100%,#F3F0FF 60%,transparent 61%),radial-gradient(40% 110% at 95% 100%,#fff 60%,transparent 61%)}
.nl-mots{position:relative;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 44px;pointer-events:none}
.nl-mot{flex:0 1 auto;width:calc(var(--n)*9.5px);max-width:100%;height:auto;overflow:visible}
.nl-defs{position:absolute}
.nl-a .q{fill:#2B2440;stroke:#6E6A86;stroke-width:.35}
.nl-a .e{fill:#fff;opacity:.8}
.nl-a .l{opacity:1}
[data-seq="0"] .nl-a .l{animation:nlScint 2.3s ease-in-out var(--r) infinite}
[data-seq="1"] .nl-a .l{animation:nlPasse 1.9s linear calc(var(--x)*42ms) infinite both}
[data-seq="2"] .nl-a .l{animation:nlAlt 1.1s steps(1) calc(var(--p)*-.55s) infinite}
[data-seq="3"] .nl-a .l{animation:nlPasse 1.5s linear calc(var(--y)*110ms) infinite both}
[data-seq="4"] .nl-a .l{animation:nlCoul 2.8s steps(1) calc(var(--k)*.4s) infinite both}
[data-seq="5"] .nl-a .l{animation:nlTout 1.25s ease-in-out infinite}
.nl-txt{position:relative;z-index:2;margin:10px auto 0;max-width:34em;font:700 1rem/1.35 var(--display,system-ui);text-shadow:0 2px 0 rgba(8,0,31,.5)}
.nl-sig{position:relative;z-index:2;margin:4px 0 12px;font:600 .8rem/1.2 var(--mono,ui-monospace,monospace);color:#ECD567;letter-spacing:.02em}
.nl-vol{position:absolute;top:4px;left:0;z-index:3;width:150px;height:62px;pointer-events:none;transform:translateX(-170px);animation:nlVol var(--d,15s) linear infinite;will-change:transform}
.nl-vol>div{position:relative;width:100%;height:100%;animation:nlBerce 1.7s ease-in-out infinite alternate}
.nl-att{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.nl-ren{transform-box:fill-box;transform-origin:50% 60%;animation:nlTrot .5s ease-in-out infinite alternate}
.nl-av{position:absolute;left:30px;top:3px;width:31px;height:31px}
.nl-av svg{display:block;width:100%;height:100%}
.nl-bon{position:absolute;left:29px;top:-10px;width:26px;height:21px;transform:rotate(-8deg)}
.nl-kdo{position:absolute;z-index:1;width:20px;height:20px;pointer-events:none;animation:nlTombe 1.15s cubic-bezier(.45,0,.9,.6) both,nlFond .6s ease-in 5.2s both}
.nl-kdo svg{display:block;width:100%;height:100%}
@keyframes nlScint{0%,100%{opacity:1}45%{opacity:.18}60%{opacity:.9}}
@keyframes nlPasse{0%{opacity:.04}8%{opacity:1}34%{opacity:1}52%{opacity:.04}100%{opacity:.04}}
@keyframes nlAlt{0%{opacity:1}50%{opacity:.04}}
@keyframes nlCoul{0%{opacity:1}30%{opacity:.04}}
@keyframes nlTout{0%,100%{opacity:1}50%{opacity:.08}}
@keyframes nlEtoiles{from{opacity:.45}to{opacity:.95}}
@keyframes nlEntre{from{opacity:0;transform:translateY(-10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes nlVol{from{transform:translateX(-170px)}to{transform:translateX(var(--w,110vw))}}
@keyframes nlBerce{from{transform:translateY(-3px) rotate(-2deg)}to{transform:translateY(4px) rotate(1.5deg)}}
@keyframes nlTrot{from{transform:translateY(0) rotate(-2deg)}to{transform:translateY(-2.5px) rotate(2deg)}}
@keyframes nlTombe{0%{transform:translateY(0) rotate(0)}82%{transform:translateY(var(--h)) rotate(var(--a))}91%{transform:translateY(calc(var(--h) - 7px)) rotate(var(--a))}100%{transform:translateY(var(--h)) rotate(var(--a))}}
@keyframes nlFond{to{opacity:0}}
@media (max-width:560px){.nl-ban{padding:58px 10px 12px;border-radius:18px}.nl-mot{width:calc(var(--n)*8.2px)}.nl-txt{font-size:.92rem}.nl-vol{width:128px;height:53px}.nl-av{left:25.500px;top:2.500px;width:26.500px;height:26.500px}.nl-bon{left:24.500px;top:-9px;width:22px;height:18px}}
@media (prefers-reduced-motion:reduce){.nl-ban,.nl-ban::before,.nl-a .l,.nl-vol>div,.nl-ren{animation:none!important}.nl-vol{animation:none;left:50%;transform:translateX(-50%)}.nl-kdo{animation:none;transform:translateY(var(--h)) rotate(var(--a))}}
/* Bonnets du menu et du podium, portes en paquets, sapin illuminé */
.pm .pm-d svg.nl-bm{position:absolute;inset:auto;left:-9%;top:-24%;width:56%;height:auto;z-index:4;transform:rotate(-14deg);filter:drop-shadow(0 2px 0 rgba(38,7,109,.35));pointer-events:none}
.nl-on #plJ .pl-pod svg.gd{overflow:visible}
.nl-rubw{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none}
.nl-rubw::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:17%;transform:translateX(-50%);background:linear-gradient(90deg,#B3122A,#F0364E 35%,#FF7B8C 50%,#F0364E 65%,#B3122A);box-shadow:0 0 0 1px rgba(38,7,109,.55);opacity:.94}
.nl-rubw::after{content:"";position:absolute;left:0;right:0;top:56%;height:13%;background:linear-gradient(#B3122A,#F0364E 35%,#FF7B8C 50%,#F0364E 65%,#B3122A);box-shadow:0 0 0 1px rgba(38,7,109,.55);opacity:.94}
.eg-door .nl-noeud{position:absolute;left:50%;top:-13%;width:58%;height:auto;transform:translateX(-50%);z-index:3;pointer-events:none;filter:drop-shadow(0 2px 0 rgba(38,7,109,.3))}
.nl-on .eg-door b,.nl-on .eg-door small,.nl-on .eg-door .eg-jx{z-index:2}
.eg-door.op .nl-rubw{display:none}
.nl-on #egGrid .eg-cell[data-n="24"] .eg-door.op,.nl-on #egGrid .eg-cell[data-n="25"] .eg-door.op{animation:nlPorte 2.2s ease-in-out infinite}
.nl-eto .hl{transform-box:fill-box;transform-origin:center;animation:nlEto 2.4s ease-in-out infinite}
.nl-eto .et{transform-box:fill-box;transform-origin:center;animation:nlEtoT 2.4s ease-in-out infinite}
/* Tournée du traîneau en plein écran, une fois par jour et par appareil */
.nl-plein{position:fixed;inset:0;z-index:1200;overflow:hidden;pointer-events:none}
.nl-gv{position:absolute;top:15vh;left:0;width:150px;height:62px;animation:nlTraverse 7.5s cubic-bezier(.35,.05,.6,1) both}
.nl-gv>div{position:relative;width:150px;height:62px;transform-origin:0 0;transform:scale(var(--z,1.55))}
.nl-gv>div>div{position:relative;width:100%;height:100%;animation:nlBerce 1.2s ease-in-out infinite alternate}
.nl-gk{position:absolute;width:26px;height:26px;animation:nlChute var(--t,2.4s) cubic-bezier(.4,0,.9,.7) both}
.nl-gk svg{display:block;width:100%;height:100%}
.nl-fl{position:absolute;top:-12px;width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:.9;box-shadow:0 0 6px rgba(255,255,255,.8);animation:nlNeige var(--t) linear var(--r) both}
/* Grelots */
.nl-son{position:relative;z-index:3;display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 6px;padding:5px 13px 5px 9px;border:2px solid #ECD567;border-radius:999px;background:linear-gradient(#34187E,#1B0B4B);color:#FFF6DD;font:700 .82rem/1 var(--display,system-ui);cursor:pointer;box-shadow:0 3px 0 #0E0530,inset 0 1px 0 rgba(255,255,255,.25)}
.nl-son:active{transform:translateY(2px);box-shadow:0 1px 0 #0E0530}
.nl-son svg{width:18px;height:18px}
.nl-son[aria-pressed="true"]{background:linear-gradient(#FFE98A,#F6C83C);color:#26076D;border-color:#FFF6DD}
.nl-son[aria-pressed="true"] svg{animation:nlCloche .5s ease-in-out infinite alternate;transform-origin:50% 10%}
@keyframes nlPorte{0%,100%{filter:drop-shadow(0 0 3px rgba(255,216,74,.9)) drop-shadow(0 0 9px rgba(240,54,78,.55))}50%{filter:drop-shadow(0 0 7px rgba(255,216,74,1)) drop-shadow(0 0 16px rgba(240,54,78,.8))}}
@keyframes nlEto{0%,100%{opacity:.85;transform:scale(1.15)}50%{opacity:.35;transform:scale(.8)}}
@keyframes nlEtoT{0%,100%{transform:scale(1.06) rotate(-4deg)}50%{transform:scale(.94) rotate(4deg)}}
@keyframes nlTraverse{0%{transform:translate(-270px,7vh) rotate(-7deg)}50%{transform:translate(42vw,-5vh) rotate(3deg)}100%{transform:translate(calc(100vw + 60px),4vh) rotate(-3deg)}}
@keyframes nlChute{0%{transform:translateY(0) rotate(0);opacity:1}85%{opacity:1}100%{transform:translateY(105vh) rotate(var(--a));opacity:.9}}
@keyframes nlNeige{0%{transform:translate(0,0)}100%{transform:translate(var(--dx),108vh)}}
@keyframes nlCloche{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
@media (max-width:560px){.nl-gv>div{--z:1.15}}
@media (prefers-reduced-motion:reduce){.nl-eto .hl,.nl-eto .et,.nl-son svg,.nl-on #egGrid .eg-cell .eg-door.op{animation:none!important}}
@media print{.nl-ban,.nl-guir,.nl-plein,.nl-bm,.nl-rubw,.nl-noeud{display:none}}`;

  let ban = null, guir = null, pose = null, style = null, defs = null, tHab = null;
  function guirlande(hero) {
    const W = 1200, pas = 40, n = W / pas;
    let fil = "M0 6", amp = "";
    for (let i = 0; i < n; i++) {
      const x0 = i * pas, xm = x0 + pas / 2;
      fil += " Q" + xm + " 26 " + (x0 + pas) + " 6";
      amp += '<g transform="translate(' + xm + ' 22.500) scale(1 1.25) translate(' + -xm + ' -22.500)">' + ampoule(xm, 22.500, 4.300, i * 2, i % 5) + "</g>";
    }
    const g = document.createElement("div"); g.className = "nl-guir"; g.setAttribute("aria-hidden", "true");
    g.innerHTML = '<svg viewBox="0 0 ' + W + ' 34" preserveAspectRatio="xMidYMin slice"><path class="f" d="' + fil + '"/>' + amp + "</svg>";
    hero.appendChild(g);
    return g;
  }
  function semer(vol) {
    if (!ban || !ban.isConnected || document.hidden) return;
    const B = ban.getBoundingClientRect(), V = vol.getBoundingClientRect(), x = V.left - B.left + V.width * 0.2;
    if (x < 8 || x > B.width - 30 || B.bottom < 0 || B.top > innerHeight) return;
    deposer(x, V.bottom - B.top - 16, B.height);
  }
  function deposer(x, y, haut, fixe) {
    const k = document.createElement("span"); k.className = "nl-kdo"; k.setAttribute("aria-hidden", "true");
    k.style.cssText = "left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;--h:" + Math.max(10, Math.round(haut - y - 30)) + "px;--a:" + Math.round(Math.random() * 50 - 25) + "deg";
    k.innerHTML = cadeau(COUL[Math.floor(Math.random() * COUL.length)]);
    ban.appendChild(k);
    if (!fixe) setTimeout(() => k.remove(), 5900);
  }
  function monter() {
    const j = jourFete();
    if (!j) return retirer();
    if (ban && ban.isConnected) return;
    const hero = document.querySelector(".hero"), ancre = document.querySelector(".hero .pensee") || document.querySelector(".hero .lead");
    if (!hero || !ancre) return;
    if (!style) { style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style); }
    document.documentElement.classList.add("nl-on");
    if (getComputedStyle(hero).position === "static") hero.style.position = "relative";
    rang = 0; colonne = 0;
    const T = TEXTES[j] || TEXTES[25];
    ban = document.createElement("div"); ban.className = "nl-ban"; ban.setAttribute("role", "group"); ban.setAttribute("aria-label", "Joyeux Noël ! " + T[0]);
    ban.innerHTML = '<div class="nl-vol" aria-hidden="true"><div>' + ATTELAGE + '<span class="nl-av">' + MEEPLE + "</span>" + BONNET + '</div></div><div class="nl-mots">' + mot("JOYEUX") + mot("NOËL") + '</div><p class="nl-txt" aria-hidden="true">' + T[0] + '</p><p class="nl-sig" aria-hidden="true">' + T[1] + '</p><button type="button" class="nl-son" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500c-4 0-6.500 3-6.500 7v3.500L3.500 17.500h17L18.500 14v-3.500c0-4-2.500-7-6.500-7Z" fill="currentColor"/><circle cx="12" cy="19.500" r="2.200" fill="currentColor"/><circle cx="12" cy="3" r="1.500" fill="currentColor"/></svg>Grelots</button>';
    if (!defs) { document.body.insertAdjacentHTML("beforeend", DEGRADES); defs = document.body.lastElementChild; }
    ancre.parentNode.insertBefore(ban, ancre);
    guir = guirlande(hero);
    sequence();
    habiller();
    if (!tHab) { let d = 0; tHab = new MutationObserver(() => { if (!d) d = setTimeout(() => { d = 0; habiller(); }, 120); }); tHab.observe(document.body, { childList: true, subtree: true }); }
    brancherSon();
    tournee();
    const vol = ban.querySelector(".nl-vol");
    const regler = () => { const w = ban.clientWidth; ban.style.setProperty("--w", w + 20 + "px"); ban.style.setProperty("--d", Math.max(9, Math.min(22, (w + 190) / 62)).toFixed(1) + "s"); };
    regler(); addEventListener("resize", regler);
    // Le meeple du joueur identifié, s'il a sa fiche (dessin de participants.js, lecture seule).
    try {
      const A = window.PharmacoAcces, qui = A && A.identite && A.identite();
      if (qui && qui.avatar && A.dessin) A.dessin(qui.avatar, qui.brigade).then(svg => { const av = ban && ban.querySelector(".nl-av"); if (av && typeof svg === "string" && svg.indexOf("<svg") >= 0) av.innerHTML = svg; }).catch(() => { /* meeple doré */ });
    } catch (e) { /* meeple doré */ }
    if (calme) { const w = ban.clientWidth, h = ban.clientHeight; [0.14, 0.3, 0.68, 0.86].forEach(p => deposer(w * p, 40, h, true)); }
    else pose = setInterval(() => semer(vol), 1250);
  }
  // Habillages posés dans les autres modules, sans toucher à leurs fichiers ; ces modules réécrivent leur contenu, d'où la
  // repose à chaque changement de la page (observateur, regroupé sur 120 ms). Sélecteurs à garder accordés avec menu.js, palmares.js, enigme.js et index.html.
  const SVGNS = "http://www.w3.org/2000/svg";
  const NOEUD = '<svg class="nl-noeud" viewBox="0 0 40 22" aria-hidden="true"><path d="M20 12C12 2 3 2 3 9c0 6 9 6 17 3Zm0 0C28 2 37 2 37 9c0 6-9 6-17 3Z" fill="#F0364E" stroke="#26076D" stroke-width="1.800" stroke-linejoin="round"/><path d="M20 12l-6 9m6-9l6 9" stroke="#F0364E" stroke-width="3.200" stroke-linecap="round"/><circle cx="20" cy="11.500" r="3.600" fill="#FF7B8C" stroke="#26076D" stroke-width="1.600"/></svg>';
  function habiller() {
    if (!ban) return;
    // Bonnets sur les pièces du menu et la pastille Pharmacomeeple.
    document.querySelectorAll(".pm .pm-d").forEach(d => { if (!d.querySelector(".nl-bm")) d.insertAdjacentHTML("beforeend", bonnet("nl-bm")); });
    // Bonnets sur les meeples du podium des joueurs (dessin posé dans le SVG de l'avatar, 120 de côté).
    document.querySelectorAll("#plJ .pl-pod svg.gd").forEach(g => {
      if (g.querySelector(".nl-bp")) return;
      const b = document.createElementNS(SVGNS, "svg");
      b.setAttribute("class", "nl-bp"); b.setAttribute("viewBox", "0 0 30 24"); b.setAttribute("x", "2"); b.setAttribute("y", "-22"); b.setAttribute("width", "70"); b.setAttribute("height", "56"); b.setAttribute("aria-hidden", "true");
      b.innerHTML = BONNET_IN; g.appendChild(b);
    });
    // Portes 24 et 25 en paquets cadeaux : ruban en croix et nœud.
    document.querySelectorAll('#egGrid .eg-cell[data-n="24"] .eg-door,#egGrid .eg-cell[data-n="25"] .eg-door').forEach(d => { if (!d.querySelector(".nl-rubw")) d.insertAdjacentHTML("afterbegin", '<span class="nl-rubw" aria-hidden="true"></span>' + NOEUD); });
    // Sapin : étoile qui brille au sommet et guirlande d'ampoules le long de chaque rangée.
    const sap = document.querySelector("#avTree svg");
    if (sap && !sap.hasAttribute("data-nl")) {
      sap.setAttribute("data-nl", "1");
      const r0 = rang; rang = 0;
      let i = 0;
      // Une ampoule dans chaque intervalle entre deux gouttes et une à chaque bout, pendue au fil de la rangée
      // (tracé « M x0 y0 Q 320 yc x1 y0 » d'index.html, gouttes tous les 56, la première à x0 + 26).
      sap.querySelectorAll('path[stroke-dasharray="1 6"]').forEach((p, k) => {
        const m = (p.getAttribute("d") || "").match(/-?\d+(?:\.\d+)?/g); if (!m || m.length < 6) return;
        const [x0, y0, , yc, x1] = m.map(Number), X = [x0 + 6];
        for (let x = x0 + 54; x < x1 - 30; x += 56) X.push(x);
        X.push(x1 - 6);
        const amp = X.map(x => { const t = (x - x0) / (x1 - x0), y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * yc + t * t * y0 + 9; return '<g transform="translate(' + x + " " + y + ") scale(1 1.22) translate(" + -x + " " + -y + ')">' + ampoule(x, y, 5.200, i++, k) + "</g>"; }).join("");
        const g = document.createElementNS(SVGNS, "g"); g.setAttribute("class", "nl-sap"); g.setAttribute("aria-hidden", "true"); g.innerHTML = amp;
        sap.appendChild(g);
      });
      rang = r0;
      const e = document.createElementNS(SVGNS, "g"); e.setAttribute("class", "nl-eto"); e.setAttribute("aria-hidden", "true"); e.setAttribute("transform", "translate(320 86)");
      e.innerHTML = '<circle class="hl" r="40" fill="url(#nlH1)"/><path class="et" d="M0-20l5.900 12 13.100 1.900-9.500 9.200 2.300 13.100L0 10l-11.800 6.200 2.300-13.100-9.500-9.200 13.100-1.900Z" fill="#FFD84A" stroke="#26076D" stroke-width="2.500" stroke-linejoin="round"/><path d="M-4-8l2.500 5" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".85"/>';
      sap.appendChild(e);
      poserSeq();
    }
  }
  // Tournée en plein écran : à la première visite du jour sur l'appareil, le traîneau traverse l'écran en lâchant des cadeaux
  // sous la neige. Calque sans prise sur les touchers, retiré à la fin. Rien en mouvement réduit.
  const CLE = "pm-noel";
  function tournee() {
    if (calme || document.querySelector(".nl-plein")) return;
    const j = essai ? "essai" : jourParis();
    try { if (!essai && localStorage.getItem(CLE) === j) return; localStorage.setItem(CLE, j); } catch (e) { /* sans mémoire : jouée */ }
    const o = document.createElement("div"); o.className = "nl-plein"; o.setAttribute("aria-hidden", "true");
    let fl = "";
    for (let i = 0; i < 26; i++) fl += '<i class="nl-fl" style="left:' + Math.round(Math.random() * 100) + "%;--s:" + (4 + Math.round(Math.random() * 5)) + "px;--t:" + (4 + Math.random() * 3.5).toFixed(1) + "s;--r:" + (Math.random() * 4).toFixed(1) + "s;--dx:" + Math.round(Math.random() * 80 - 40) + 'px"></i>';
    o.innerHTML = fl + '<div class="nl-gv"><div><div>' + ATTELAGE + '<span class="nl-av">' + ((ban && ban.querySelector(".nl-av") || {}).innerHTML || MEEPLE) + "</span>" + BONNET + "</div></div></div>";
    document.body.appendChild(o);
    const gv = o.querySelector(".nl-gv");
    const lache = setInterval(() => {
      const r = gv.getBoundingClientRect(), x = r.left + 30;
      if (x < 0 || x > innerWidth - 26) return;
      const k = document.createElement("span"); k.className = "nl-gk";
      k.style.cssText = "left:" + Math.round(x) + "px;top:" + Math.round(r.top + 60) + "px;--a:" + Math.round(Math.random() * 240 - 120) + "deg;--t:" + (2 + Math.random()).toFixed(1) + "s";
      k.innerHTML = cadeau(COUL[Math.floor(Math.random() * COUL.length)]); o.appendChild(k);
    }, 330);
    setTimeout(() => clearInterval(lache), 7500);
    setTimeout(() => o.remove(), 11500);
  }
  // Grelots : petit air de clochettes et grelots de traîneau, synthétisé dans le navigateur, sans fichier. Coupé par défaut,
  // bouton sur la banderole, choix gardé sur l'appareil (pm-noel-son). Il se tait onglet masqué, pendant une question au
  // chrono, un jeu d'adresse, un air du blind test ou une partie en plein écran.
  const CLE_SON = "pm-noel-son", PAS = 0.3;
  const AIR = { 0: 659, 2: 784, 4: 880, 6: 784, 8: 988, 10: 880, 12: 784, 13: 659, 16: 740, 18: 880, 20: 1175, 22: 988, 24: 880, 26: 784, 28: 659 };
  let ac = null, sonOn = false, tSon = null, prochain = 0, pas = 0, bruit = null;
  const muet = () => { const H = document.documentElement.classList; return document.hidden || H.contains("eg-plein") || H.contains("bt-plein-on") || H.contains("pl-cer-on") || Boolean(window.PharmacoJeuxSon) || Boolean(window.PharmacoBlindSon) || Boolean(document.querySelector("#egTime,.eg-ill.jeu")); };
  function sonner(n, t) {
    const sortie = ac.destination;
    if (n % 2 === 0) { // grelots : deux secousses de bruit filtré
      [0, 0.07].forEach((d, i) => { const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = bruit; f.type = "bandpass"; f.frequency.value = 7200; f.Q.value = 5; g.gain.setValueAtTime((n % 4 === 0 ? 0.07 : 0.035) * (i ? 0.6 : 1), t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.09); src.connect(f); f.connect(g); g.connect(sortie); src.start(t + d); src.stop(t + d + 0.1); });
    }
    const f0 = AIR[n % 32];
    if (f0) [[1, 0.06], [2.76, 0.022], [5.4, 0.01]].forEach(([h, v]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f0 * h; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1 / Math.sqrt(h)); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 1.2); });
  }
  function lancerSon() {
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); bruit = ac.createBuffer(1, Math.round(ac.sampleRate * 0.12), ac.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { return false; }
    if (tSon) return true;
    prochain = ac.currentTime + 0.1; pas = 0;
    tSon = setInterval(() => { if (!ac) return; if (prochain < ac.currentTime) prochain = ac.currentTime + 0.05; while (prochain < ac.currentTime + 0.5) { if (!muet()) sonner(pas, prochain); pas++; prochain += PAS; } }, 160);
    return true;
  }
  function couperSon() { if (tSon) { clearInterval(tSon); tSon = null; } if (ac) { try { ac.close(); } catch (e) { /* rien */ } ac = null; } window.PharmacoNoelSon = false; }
  function brancherSon() {
    const bt = ban.querySelector(".nl-son"); if (!bt) return;
    const montrer = () => { bt.setAttribute("aria-pressed", String(sonOn)); bt.setAttribute("aria-label", sonOn ? "Grelots : activés. Les couper" : "Grelots : coupés. Les activer"); };
    const regler = (on, garde) => { sonOn = on && lancerSon(); if (!sonOn) couperSon(); window.PharmacoNoelSon = sonOn; if (garde) try { localStorage.setItem(CLE_SON, sonOn ? "1" : "0"); } catch (e) { /* rien */ } montrer(); };
    bt.addEventListener("click", () => regler(!sonOn, true));
    montrer();
    // Choix gardé : le son repart au premier geste du visiteur (règle des navigateurs).
    let voulu1 = false; try { voulu1 = localStorage.getItem(CLE_SON) === "1"; } catch (e) { /* rien */ }
    if (voulu1) addEventListener("pointerdown", e => { if (ban && !sonOn && !(e.target.closest && e.target.closest(".nl-son"))) regler(true, false); }, { once: true });
  }
  // Séquences de la guirlande : scintillement, chenillard, un sur deux, cascade, couleur par couleur, tout ensemble.
  // Le programme change toutes les sept secondes, sur les lettres, la guirlande du haut et celle du sapin.
  const ORDRE = [0, 1, 2, 3, 4, 1, 5], DUREE_SEQ = 7000;
  let seq = 0, tSeq = null;
  const poserSeq = () => document.querySelectorAll(".nl-mots,.nl-guir,.nl-sap").forEach(e => e.setAttribute("data-seq", String(ORDRE[seq % ORDRE.length])));
  function sequence() {
    poserSeq();
    if (calme || tSeq) return;
    tSeq = setInterval(() => { seq++; poserSeq(); }, DUREE_SEQ);
  }
  function retirer() {
    if (pose) { clearInterval(pose); pose = null; }
    if (tSeq) { clearInterval(tSeq); tSeq = null; }
    if (tHab) { tHab.disconnect(); tHab = null; }
    couperSon();
    document.querySelectorAll(".nl-bm,.nl-bp,.nl-rubw,.nl-noeud,.nl-sap,.nl-eto,.nl-plein").forEach(e => e.remove());
    document.querySelectorAll("#avTree svg[data-nl]").forEach(e => e.removeAttribute("data-nl"));
    if (defs) { defs.remove(); defs = null; }
    if (ban) { ban.remove(); ban = null; }
    if (guir) { guir.remove(); guir = null; }
    document.documentElement.classList.remove("nl-on");
  }
  const lancer = () => { monter(); if (!essai) setInterval(monter, 60000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
