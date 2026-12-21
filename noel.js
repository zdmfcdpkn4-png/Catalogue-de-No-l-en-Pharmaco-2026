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
  let rang = 0;
  function mot(m) {
    const P = 10, R = 4.1, lettres = [...m], larg = lettres.length * 6 - 1;
    let s = "";
    lettres.forEach((c, k) => {
      const g = L[c === "Ë" ? "E" : c], x0 = k * 6;
      const pt = (x, y) => { const i = rang++, cx = (x0 + x) * P + P / 2, cy = (y + 2) * P + P / 2; s += '<g class="nl-a" style="--c:' + COUL[i % COUL.length] + ";--r:" + ((i * 37) % 23) / 10 + 's"><circle class="h" cx="' + cx + '" cy="' + cy + '" r="' + R * 1.75 + '"/><circle class="b" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/><circle class="e" cx="' + (cx - 1.1) + '" cy="' + (cy - 1.2) + '" r="1"/></g>'; };
      if (c === "Ë") { pt(1, -2); pt(3, -2); }
      g.forEach((l, y) => [...l].forEach((v, x) => { if (v === "1") pt(x, y); }));
    });
    return '<svg class="nl-mot" viewBox="0 0 ' + larg * P + " " + 9 * P + '" style="--n:' + larg + '" aria-hidden="true">' + s + "</svg>";
  }
  const MEEPLE = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#FFF6DD" stroke="#26076D" stroke-width="2"/><path d="M20 7.5a4.6 4.6 0 0 1 4.5 5.6c4 1 7.6 2.9 7.6 5.2 0 1.9-2.6 2.3-5.2 2.1l2.7 9.6h-6.3L20 24.6 16.7 30h-6.3l2.7-9.6c-2.6.2-5.2-.2-5.2-2.1 0-2.3 3.6-4.2 7.6-5.2A4.6 4.6 0 0 1 20 7.5Z" fill="#ECD567" stroke="#26076D" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const BONNET = '<svg class="nl-bon" viewBox="0 0 30 24" aria-hidden="true"><path d="M4 18C5 8 12 3 19 4c4 .6 7 3 8.500 7.500L22 12c1 2 1.500 4 1.500 6Z" fill="#E5283C" stroke="#26076D" stroke-width="1.5" stroke-linejoin="round"/><rect x="2" y="16" width="23" height="6" rx="3" fill="#fff" stroke="#26076D" stroke-width="1.5"/><circle cx="27.200" cy="11.500" r="2.600" fill="#fff" stroke="#26076D" stroke-width="1.300"/></svg>';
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
.nl-guir .c{fill:#3B2A1A}
.nl-guir .b{fill:var(--c);filter:drop-shadow(0 0 4px var(--c));animation:nlLum 2.6s ease-in-out var(--r) infinite}
.nl-ban{position:relative;overflow:hidden;max-width:600px;margin:14px 0 18px;padding:60px 14px 14px;border:3px solid #26076D;border-radius:22px;background:radial-gradient(120% 90% at 50% 0,#3A1C8C 0,#1B0B4B 55%,#0E0530 100%);box-shadow:5px 5px 0 #26076D,inset 0 0 0 2px rgba(236,213,103,.55);color:#FFF6DD;text-align:center;isolation:isolate;animation:nlEntre .7s cubic-bezier(.2,.9,.3,1.2) both}
.nl-ban::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:radial-gradient(1.4px 1.4px at 12% 22%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 31% 64%,#FFE9A8 99%,transparent),radial-gradient(1.6px 1.6px at 54% 14%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 71% 52%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 88% 28%,#FFE9A8 99%,transparent),radial-gradient(1.2px 1.2px at 94% 78%,#fff 99%,transparent),radial-gradient(1.3px 1.3px at 6% 82%,#fff 99%,transparent);opacity:.8;animation:nlEtoiles 3.4s ease-in-out infinite alternate}
.nl-ban::after{content:"";position:absolute;left:0;right:0;bottom:0;height:16px;z-index:-1;pointer-events:none;background:radial-gradient(60% 130% at 20% 100%,#fff 60%,transparent 61%),radial-gradient(50% 120% at 62% 100%,#F3F0FF 60%,transparent 61%),radial-gradient(40% 110% at 95% 100%,#fff 60%,transparent 61%)}
.nl-mots{position:relative;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 44px;pointer-events:none}
.nl-mot{flex:0 1 auto;width:calc(var(--n)*9.5px);max-width:100%;height:auto;overflow:visible}
.nl-a .b{fill:var(--c)}
.nl-a .e{fill:#fff;opacity:.85}
.nl-a .h{fill:var(--c);opacity:.2;transform-box:fill-box;transform-origin:center;animation:nlHalo 2.3s ease-in-out var(--r) infinite}
.nl-a .b{animation:nlLum 2.3s ease-in-out var(--r) infinite}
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
@keyframes nlLum{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes nlHalo{0%,100%{opacity:.3;transform:scale(1.2)}50%{opacity:.06;transform:scale(.8)}}
@keyframes nlEtoiles{from{opacity:.45}to{opacity:.95}}
@keyframes nlEntre{from{opacity:0;transform:translateY(-10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes nlVol{from{transform:translateX(-170px)}to{transform:translateX(var(--w,110vw))}}
@keyframes nlBerce{from{transform:translateY(-3px) rotate(-2deg)}to{transform:translateY(4px) rotate(1.5deg)}}
@keyframes nlTrot{from{transform:translateY(0) rotate(-2deg)}to{transform:translateY(-2.5px) rotate(2deg)}}
@keyframes nlTombe{0%{transform:translateY(0) rotate(0)}82%{transform:translateY(var(--h)) rotate(var(--a))}91%{transform:translateY(calc(var(--h) - 7px)) rotate(var(--a))}100%{transform:translateY(var(--h)) rotate(var(--a))}}
@keyframes nlFond{to{opacity:0}}
@media (max-width:560px){.nl-ban{padding:58px 10px 12px;border-radius:18px}.nl-mot{width:calc(var(--n)*8.2px)}.nl-txt{font-size:.92rem}.nl-vol{width:128px;height:53px}.nl-av{left:25.500px;top:2.500px;width:26.500px;height:26.500px}.nl-bon{left:24.500px;top:-9px;width:22px;height:18px}}
@media (prefers-reduced-motion:reduce){.nl-ban,.nl-ban::before,.nl-guir .b,.nl-a .h,.nl-a .b,.nl-vol>div,.nl-ren{animation:none}.nl-vol{animation:none;left:50%;transform:translateX(-50%)}.nl-kdo{animation:none;transform:translateY(var(--h)) rotate(var(--a))}}
@media print{.nl-ban,.nl-guir{display:none}}`;

  let ban = null, guir = null, pose = null, style = null;
  function guirlande(hero) {
    const W = 1200, pas = 40, n = W / pas;
    let fil = "M0 6", amp = "";
    for (let i = 0; i < n; i++) {
      const x0 = i * pas, xm = x0 + pas / 2;
      fil += " Q" + xm + " 26 " + (x0 + pas) + " 6";
      amp += '<rect class="c" x="' + (xm - 2.200) + '" y="14.500" width="4.400" height="4" rx="1"/><ellipse class="b" cx="' + xm + '" cy="23.500" rx="4.200" ry="5.600" style="--c:' + COUL[i % COUL.length] + ";--r:" + ((i * 29) % 26) / 10 + 's"/>';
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
    guir = guirlande(hero);
    rang = 0;
    const T = TEXTES[j] || TEXTES[25];
    ban = document.createElement("div"); ban.className = "nl-ban"; ban.setAttribute("role", "img"); ban.setAttribute("aria-label", "Joyeux Noël ! " + T[0]);
    ban.innerHTML = '<div class="nl-vol" aria-hidden="true"><div>' + ATTELAGE + '<span class="nl-av">' + MEEPLE + "</span>" + BONNET + '</div></div><div class="nl-mots">' + mot("JOYEUX") + mot("NOËL") + '</div><p class="nl-txt" aria-hidden="true">' + T[0] + '</p><p class="nl-sig" aria-hidden="true">' + T[1] + "</p>";
    ancre.parentNode.insertBefore(ban, ancre);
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
  function retirer() {
    if (pose) { clearInterval(pose); pose = null; }
    if (ban) { ban.remove(); ban = null; }
    if (guir) { guir.remove(); guir = null; }
    document.documentElement.classList.remove("nl-on");
  }
  const lancer = () => { monter(); if (!essai) setInterval(monter, 60000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
