/* Rappel des gouttes et des portes à ouvrir (demande du pharmacien, 4 décembre). Propre au site, sans dépendance.
   Pour le seul joueur identifié sur l'appareil (PharmacoAcces, enigme.js) qui a encore une porte ouverte jamais lancée :
   - un rouleau de papier sous la citation du jour (.hero .pensee), qui se déroule à l'arrivée : son meeple le traverse en trottinant, et elle liste, jour par
     jour, ce qu'il lui reste à ouvrir (détail replié, déroulé par le bouton « Voir le détail »), dans l'ordre : la goutte du sapin d'abord, la porte ensuite. Une étiquette mène à
     la page concernée ;
   - un halo doré qui bat sur les gouttes à ouvrir dans le sapin (elles se balancent) et sur les portes à lancer dans le
     calendrier. Les sélecteurs sont posés dans une feuille de styles : rien n'est écrit dans le sapin ni dans le calendrier,
     le halo survit donc à leurs réaffichages.
   Lecture seule de /api/enigme avec le code gardé sur l'appareil (la même demande que la page), relue au retour sur
   l'onglet, au changement de page et quelques secondes après un geste dans le sapin ou les Pharmacogames, jamais pendant
   un chrono ni un jeu d'adresse. Rien pour un visiteur sans joueur identifié, ni en relecture, ni quand tout est ouvert (sauf le
   rouleau de la précision sur l'enquête : déroulé à la première connexion, replié ensuite, retiré 24 h après).
   Mouvement réduit : meeple posé, halo fixe. « ?rappel=non » coupe tout. Sans ce fichier, rien ne change. */
(() => {
  if (new URLSearchParams(location.search).get("rappel") === "non") return;
  const API = "/api/enigme";
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const st = document.createElement("style"), halo = document.createElement("style");
  st.textContent = `
.rp{position:relative;max-width:52ch;margin:30px 0 46px;color:#2A0B5E}
.rp[hidden]{display:none}
.rp-toile{position:relative;padding:0 15px;transform-origin:50% -16px;animation:rpVent 6s ease-in-out 1.4s infinite}
.rp-toile::before{content:"";position:absolute;left:9%;right:9%;top:-17px;height:20px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'%3E%3Cpath d='M0 19 L50 2 L100 19' fill='none' stroke='%236b4a14' stroke-width='1.6' vector-effect='non-scaling-stroke'/%3E%3Cpath d='M0 19 L50 2 L100 19' fill='none' stroke='%23e9c98a' stroke-width='.5' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E") center/100% 100% no-repeat;pointer-events:none}
.rp-toile::after{content:"";position:absolute;left:50%;top:-22px;width:11px;height:11px;margin-left:-5.5px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 10%,#d9dde6 24%,#8b93a3 60%,#4b5262);box-shadow:0 2px 3px rgba(20,0,60,.45);pointer-events:none}
.rp-rod,.rp-bas{position:relative;z-index:2;height:9px;margin:0 -15px;border-radius:5px;background:repeating-linear-gradient(90deg,rgba(80,45,5,.13) 0 2px,rgba(255,255,255,0) 2px 9px,rgba(80,45,5,.08) 9px 10px,rgba(255,255,255,0) 10px 23px),linear-gradient(#f3d9a0,#cf9a43 28%,#9c6a1c 62%,#5f3d0c);box-shadow:0 2px 3px rgba(38,7,109,.4)}
.rp-rod::before,.rp-rod::after,.rp-bas::before,.rp-bas::after{content:"";position:absolute;top:-3px;width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff3cf 0 9%,#e0aa4a 30%,#9a6617 66%,#4f3108);box-shadow:0 2px 2px rgba(38,7,109,.35)}
.rp-rod::before,.rp-bas::before{left:-9px}.rp-rod::after,.rp-bas::after{right:-9px}
.rp-bas{height:14px;margin:-3px -6px 0;border-radius:7px;background:repeating-linear-gradient(180deg,rgba(120,90,40,.2) 0 1px,rgba(255,255,255,0) 1px 4px),linear-gradient(#fffdf6,#f4e8cb 28%,#d3bf92 64%,#9a8356);box-shadow:0 6px 8px -2px rgba(38,7,109,.5)}
.rp-bas::before{left:-12px}.rp-bas::after{right:-12px}.rp-bas::before,.rp-bas::after{top:0}
.rp-pap{display:grid;grid-template-rows:0fr;animation:rpDeroule 1.15s cubic-bezier(.3,1.25,.5,1) .25s forwards}
.rp-clip{min-height:0;overflow:hidden}
.rp-in{position:relative;overflow:hidden;padding:8px 12px 44px;border-left:1px solid #cbb37c;border-right:1px solid #cbb37c;
background:repeating-linear-gradient(0deg,rgba(120,90,30,.045) 0 1px,rgba(255,255,255,0) 1px 3px),linear-gradient(90deg,rgba(150,110,40,.2),rgba(255,255,255,0) 4%,rgba(255,255,255,.35) 50%,rgba(255,255,255,0) 96%,rgba(150,110,40,.2)),linear-gradient(180deg,rgba(90,60,10,.34),rgba(120,85,25,.1) 7px,rgba(255,255,255,0) 16px),linear-gradient(0deg,rgba(90,60,10,.3),rgba(120,85,25,.1) 8px,rgba(255,255,255,0) 20px),#FFF8E6}
.rp-in::before{content:"";position:absolute;inset:4px 5px;border:1px solid rgba(190,150,60,.55);pointer-events:none}
.rp-in::after{content:"";position:absolute;top:-20%;bottom:-20%;left:-45%;width:26%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.7),rgba(255,255,255,0));transform:skewX(-18deg);animation:rpReflet 6s ease-in-out 1.6s infinite;pointer-events:none}
.rp-tete{display:flex;align-items:center;gap:9px}
.rp-tamp{flex:0 0 auto;padding:3px 6px 4px;border:1.5px solid #C2321C;border-radius:6px;color:#C2321C;font:800 .54rem/1.05 var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase;text-align:center;transform:rotate(-7deg);opacity:.9}
.rp-t{margin:0;font:800 .95rem/1.2 var(--display,inherit)}
.rp-s{margin:4px 0 0;font-size:.78rem;line-height:1.3}
.rp-br{margin:3px 0 0;font:600 .62rem/1.3 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase;opacity:.85}
.rp-l{position:relative;display:flex;flex-direction:column;gap:6px;margin:8px 0 0;padding:0;list-style:none}
.rp-l li{display:flex;flex-wrap:wrap;align-items:center;gap:5px 6px;font-size:.78rem;font-weight:700}
.rp-l li>b{min-width:3em;font:600 .62rem/1.2 var(--mono,monospace);letter-spacing:.05em;text-transform:uppercase}
.rp-l i{font-style:normal;font-weight:700;opacity:.8}
.rp-c{position:relative;display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:2px 11px 3px;border:1.5px solid #26076D;border-radius:999px;font:800 .8rem/1.1 var(--display,inherit);color:#26076D;text-decoration:none;cursor:pointer;transition:transform .12s;animation:rpBat 1.8s ease-in-out infinite}
.rp-c.g{background:radial-gradient(120% 90% at 30% 0,#fff 0,rgba(255,255,255,0) 46%),linear-gradient(#DDF5E6,#9AD9B2);--o:#3f8f63}
.rp-c.p{background:radial-gradient(120% 90% at 30% 0,#fff 0,rgba(255,255,255,0) 46%),linear-gradient(#F1EAFF,#C9B8F5);--o:#6a4fc0}
.rp-c:active{transform:translateY(2px)}
.rp-c svg{width:10px;height:13px;flex:0 0 auto}
.rp.rp-neuf{animation:rpNeuf 1.7s ease-in-out infinite}
.rp-nv{position:absolute;z-index:3;top:-13px;right:-6px;padding:3px 10px 4px;border:2px solid #26076D;border-radius:999px;background:radial-gradient(120% 90% at 30% 0,#fff 0,rgba(255,255,255,0) 46%),linear-gradient(#FFE98A,#F6C83C);color:#4A2F00;font:800 .7rem/1.1 var(--display,inherit);letter-spacing:.03em;text-transform:uppercase;transform:rotate(7deg);box-shadow:2px 2px 0 #26076D;animation:rpNvB 1.1s ease-in-out infinite;pointer-events:none}
.rp-fl{position:absolute;z-index:2;right:100%;bottom:4px;margin-right:9px;font:800 .78rem/1 var(--display,inherit);color:#26076D;white-space:nowrap;text-shadow:0 1px 0 #fff;animation:rpFl 1s ease-in-out infinite;pointer-events:none}
.rp.ouv .rp-fl{display:none}
@keyframes rpNeuf{0%,100%{filter:drop-shadow(0 0 2px rgba(255,196,0,.5))}50%{filter:drop-shadow(0 0 7px #fff) drop-shadow(0 0 16px #FFC400)}}
@keyframes rpNvB{0%,100%{transform:rotate(7deg) scale(1)}50%{transform:rotate(4deg) scale(1.12)}}
@keyframes rpFl{0%,100%{transform:translateX(0)}50%{transform:translateX(9px)}}
@media (prefers-reduced-motion:reduce){.rp.rp-neuf{animation:none;filter:drop-shadow(0 0 8px #FFC400)}.rp-nv,.rp-fl{animation:none}}
.rp-suite{margin:8px 0 0}.rp-suite>summary{display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:2px 12px 3px;border:1.5px dashed #26076D;border-radius:999px;font:800 .76rem/1.1 var(--display,inherit);color:#26076D;cursor:pointer;list-style:none}
.rp-suite>summary::-webkit-details-marker{display:none}.rp .rp-suite{border:0!important;padding:0!important;background:none!important}
.rp-suite>summary:focus-visible{outline:3px solid #EC7739;outline-offset:3px}
.rp-c:focus-visible{outline:3px solid #EC7739;outline-offset:3px}
.rp-l em{font-style:normal;font:600 .58rem/1.2 var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase;padding:2px 6px;border-radius:5px;border:1px solid #D9571C;color:#B8430F;background:rgba(236,119,57,.12)}
.rp-pi{position:absolute;left:0;right:0;bottom:0;height:44px;pointer-events:none}
.rp-m{position:absolute;left:0;bottom:1px;display:flex;align-items:flex-end;gap:4px;animation:rpTrot 16s linear 1.4s infinite backwards}
.rp-mm{position:relative;display:block;width:34px;height:34px;perspective:200px}
.rp-mm::after{content:"";position:absolute;left:3px;right:-3px;bottom:-5px;height:7px;border-radius:50%;background:rgba(60,30,0,.35);filter:blur(1.5px);animation:rpOmbre .42s ease-in-out infinite alternate}
.rp-mm>span{position:relative;display:block;width:100%;height:100%;border-radius:50%;animation:rpSaut .46s ease-in-out infinite alternate;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55),1px 1px 0 #9a7426,2px 2px 0 #86631f,3px 3px 0 #735319,4px 4px 0 #5f4413,5px 6px 5px rgba(40,20,0,.4)}
.rp-mm>span::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.8),rgba(255,255,255,0) 36%),radial-gradient(circle at 74% 88%,rgba(20,0,60,.32),rgba(20,0,60,0) 55%);pointer-events:none}
.rp-m.retour .rp-mm>span{scale:-1 1}
.rp-m svg,.rp-m img{display:block;width:100%;height:100%}
.rp-b{margin:0 0 12px;padding:1px 7px 2px;border:1.5px solid #26076D;border-radius:9px 9px 9px 2px;background:#fff;font:800 .62rem/1.2 var(--display,inherit);white-space:nowrap;box-shadow:0 2px 0 rgba(38,7,109,.22)}
.rp-m.retour{flex-direction:row-reverse;animation-name:rpTrotR}.rp-m.retour .rp-b{border-radius:9px 9px 2px 9px}

.rp-det{display:grid;grid-template-rows:0fr;transition:grid-template-rows .7s cubic-bezier(.3,1.2,.5,1)}
.rp.ouv .rp-det{grid-template-rows:1fr}
.rp-dc{min-height:0;overflow:hidden}
.rp-tir{position:absolute;right:26px;top:100%;z-index:1;display:flex;flex-direction:column;align-items:center;margin-top:-4px;transform-origin:50% 0;animation:rpPend 2.6s ease-in-out infinite}
.rp-tir.tire{animation:rpTire .55s cubic-bezier(.3,1.6,.5,1)}
.rp-tir i{width:1.5px;height:20px;background:linear-gradient(90deg,#4a2f08,#d8ab5c,#4a2f08);box-shadow:1px 0 1px rgba(38,7,109,.25)}
.rp-tir i::after{content:"";display:block;width:5px;height:5px;margin:17px 0 0 -1.75px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9a8,#9a6617 70%)}
.rp-plus{position:relative;display:inline-flex;align-items:center;gap:5px;margin-top:1px;padding:3px 8px 4px;border:2px solid var(--line,#26076D);border-radius:8px;background:var(--li,#E9A6D8);color:#26076D;font:600 .64rem/1.2 var(--mono,monospace);letter-spacing:.03em;text-transform:uppercase;cursor:pointer;animation:rpAura 1.7s ease-in-out infinite}
@keyframes rpPend{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(3deg)}}
@keyframes rpTire{0%{transform:translateY(0)}35%{transform:translateY(9px)}100%{transform:translateY(0)}}
.rp-plus::before{content:"";position:absolute;inset:-9px -6px}
@keyframes rpAura{0%,100%{box-shadow:2px 2px 0 var(--shadow,#26076D),0 0 5px 1px rgba(255,196,0,.5)}50%{box-shadow:2px 2px 0 var(--shadow,#26076D),0 0 0 3px rgba(255,196,0,.4),0 0 14px 5px rgba(255,170,0,.9)}}
.rp-plus::after{content:"";width:5px;height:5px;border-right:1.5px solid;border-bottom:1.5px solid;transform:translateY(-2px) rotate(45deg);transition:transform .3s}
.rp.ouv .rp-plus::after{transform:translateY(2px) rotate(225deg)}
.rp-plus:active{translate:1px 2px}
.rp-plus:focus-visible{outline:3px solid #EC7739;outline-offset:3px}
.rp-oups{margin:2px 0 8px;padding:7px 10px 8px;border:1.5px solid #E0A21A;border-radius:9px;background:#FFF3C2;color:#3A2500;font-size:.78rem;line-height:1.35;transform:rotate(-.6deg);animation:rpAuraP 1.8s ease-in-out infinite}
.rp-oups[hidden]{display:none}
.rp-info{margin:6px 0 2px;padding:6px 10px 7px;border:1.5px dashed #26076D;border-radius:9px;background:#E9F6EC;color:#12331C;font-size:.78rem;line-height:1.35;transform:rotate(.5deg)}
.rp-info b{display:block;font:800 .84rem/1.2 var(--display,inherit);color:#26076D}
.rp-oups b{display:block;font:800 .86rem/1.2 var(--display,inherit);color:#C2321C}
@keyframes rpAuraP{0%,100%{box-shadow:0 0 5px 1px rgba(255,196,0,.5)}50%{box-shadow:0 0 0 3px rgba(255,196,0,.4),0 0 14px 4px rgba(255,170,0,.85)}}
@keyframes rpDeroule{0%{grid-template-rows:0fr}100%{grid-template-rows:1fr}}
@keyframes rpTrot{0%{left:-150px}100%{left:100%}}
@keyframes rpTrotR{0%{left:100%}100%{left:-150px}}
@keyframes rpSaut{0%{transform:translateY(0) rotateY(-26deg) rotateZ(-7deg)}100%{transform:translateY(-8px) rotateY(26deg) rotateZ(7deg)}}
@keyframes rpOmbre{0%{transform:scale(1);opacity:1}100%{transform:scale(.6);opacity:.5}}
@keyframes rpVent{0%,100%{transform:rotate(-.6deg)}50%{transform:rotate(.6deg)}}
@keyframes rpReflet{0%,55%{left:-45%}85%,100%{left:125%}}
@keyframes rpBat{0%,100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 2px 0 var(--o),0 0 0 0 rgba(236,119,57,0)}50%{box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 2px 0 var(--o),0 0 0 4px rgba(236,119,57,.5)}}
@keyframes rpHaloP{0%,100%{filter:drop-shadow(0 0 2px #FFD84A) drop-shadow(2px 3px 0 rgba(38,7,109,.28))}50%{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 14px #FFC400) drop-shadow(0 0 22px #FF9D2E)}}
@keyframes rpHaloG{0%,100%{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 9px #FFC400)}50%{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 18px #FFC400) drop-shadow(0 0 30px #FF8A1E)}}
@keyframes rpBalance{0%,100%{transform:rotate(-8deg) scale(1)}50%{transform:rotate(8deg) scale(1.14)}}
@keyframes rpCadre{0%,100%{opacity:.45;fill:rgba(255,216,74,.18)}50%{opacity:1;fill:rgba(255,216,74,.6)}}
@media (prefers-reduced-motion:reduce){.rp-toile,.rp-in::after,.rp-m,.rp-mm>span,.rp-mm::after,.rp-pap{animation:none}.rp-det{transition:none}.rp-tir,.rp-tir.tire{animation:none}.rp-plus{animation:none;box-shadow:2px 2px 0 var(--shadow,#26076D),0 0 0 3px rgba(255,196,0,.4),0 0 10px 3px rgba(255,170,0,.7)}.rp-pap{grid-template-rows:1fr}.rp-c{animation-duration:0s}.rp-m{left:auto;right:12px}}
@media print{.rp{display:none}}`;
  document.head.append(st, halo);

  const A = () => window.PharmacoAcces;
  const GOUTTE = '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9 1C8 6 2 10 2 14.5a7 7 0 0 0 14 0C16 10 10 6 9 1Z" fill="#26076D"/></svg>';
  const PORTE = '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M3 21V8a6 6 0 0 1 12 0v13Z" fill="#26076D"/><circle cx="12" cy="13" r="1.4" fill="#FFFBF2"/></svg>';
  const date = iso => { const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(iso || ""); return m ? Number(m[2]) + "/" + m[1] : ""; };
  // Porte ouverte que le joueur n'a jamais lancée : ni note, ni réponse, ni chrono parti, ni question déjà jouée.
  const jamais = p => p.etat === "ouverte" && p.verrou !== "retenue" && (
    p.type === "jeu" ? !(p.scores && p.scores.length) && !(p.duo && p.duo.i > 1)
      : p.type === "duo" || p.type === "quiz" ? false
        : p.rep === undefined && !p.hors && p.reste === undefined && !(p.quiz && p.quiz.i > 1));

  let bloc = null, tour = 0, attente = 0, dessinCle = "", dessinSvg = "", signe = "", bulles = [], tourB = 0;
  const cacher = () => { halo.textContent = ""; if (bloc) { bloc.hidden = true; bloc.innerHTML = ""; } };
  const occupe = () => Boolean(document.querySelector("#egTime, .eg-ill.jeu"));

  // Replié : le titre et le meeple seulement. Le bouton déroule le détail (posologie, gouttes et portes à ouvrir).
  let ouvert = false, enquete = false, seul = false, memPrec = 0; // seul : rouleau montré pour la seule précision (aucune porte en attente)
  // La précision sur l'enquête vit 24 h à partir de sa première ouverture par le joueur sur l'appareil (heure gardée sous la clé ;
  // l'ancienne valeur « 1 » repart de maintenant). Appareil sans mémoire : le temps de la page.
  const JOUR = 864e5;
  const precDebut = () => { let v = ""; try { v = localStorage.getItem(clePrec()) || ""; } catch (e) { return memPrec; } if (v === "1") { precNoter(); return Date.now(); } return Number(v) || 0; };
  const precNoter = () => { memPrec = Date.now(); try { localStorage.setItem(clePrec(), String(memPrec)); } catch (e) {} };
  const precActive = () => { const t = precDebut(); return !t || Date.now() - t < JOUR; };
  const clePrec = () => { try { return A().cle ? A().cle("pm-rappel-precision") : "pm-rappel-precision"; } catch (e) { return "pm-rappel-precision"; } };
  function plier() {
    const b = bloc && bloc.querySelector(".rp-plus"), d = bloc && bloc.querySelector(".rp-dc");
    if (!b || !d) return;
    bloc.classList.toggle("ouv", ouvert); d.inert = !ouvert;
    b.setAttribute("aria-expanded", String(ouvert)); b.textContent = ouvert ? (seul ? "Bien noté, je replie" : "Replier") : "Tirer pour dérouler";
    // La précision sur l'enquête : dès la première ouverture du rouleau, puis à chaque ouverture pendant 24 h.
    const o = bloc.querySelector(".rp-oups");
    if (o && ouvert && enquete && !precDebut()) precNoter();
    if (o) o.hidden = !(enquete && (seul || (precDebut() && precActive())));
  }
  // Rappel des votes (demande du pharmacien, 6 décembre) : du 7 au 10 décembre, jour du serveur, le rouleau rappelle au joueur
  // les voix qui lui manquent : les choix de sa brigade (nom, emblème, devise, jeu emblème ; clos le 10 au soir) et le vote de la
  // Hype du palmarès (lecture de /api/votes, gardée une minute). Chaque ligne disparaît une fois la voix donnée.
  const VOTES = [7, 10], API_VOTES = "/api/votes";
  // Mise en évidence d'un jour (demande du pharmacien, 7 décembre) : le mardi 8 décembre seulement, jour du serveur, le rouleau
  // porte une pastille « Nouveau », un halo doré battant et une flèche vers la tirette, pour signaler qu'il vient d'arriver.
  const NEUF = 8; let neuf = false;
  // Avis des 10 et 11 décembre, jour du serveur (demande du pharmacien, 10 décembre) : trois essais libres et trois tentatives
  // par jeu d'adresse. Le rouleau sort pour tout joueur identifié ces deux jours, même sans porte en attente.
  // Avis datés (jour du serveur) : chacun sort le rouleau pour tout joueur identifié, même sans rien d'autre à rappeler.
  const INFO = [
    { de: 10, a: 11, t: "Suite à des réclamations…", x: "Le service qualité a tranché : 3 tentatives par jeu d'adresse au lieu de 2.", acc: "vos réclamations ont été entendues !", b: ["Trois tentatives !", "Réclamation traitée !", "Dose augmentée !"], tp: "Réclamation<br>traitée" },
    { de: 13, a: 16, t: "Avis aux enquêteurs du sapin", x: "Casse-tête : une grille fausse n'arrête plus la série. Dans les gouttes encore ouvertes, toutes les grilles se déposent, l'une après l'autre. Barème inchangé.", acc: "les casse-tête du sapin sont rouverts !", b: ["Série rouverte !", "Au sapin !", "Même après une erreur !"], tp: "Avis de<br>modification" }
  ]; let info = null;
  let suite = false; // les portes suivantes sont dépliées
  let hypeMem = { qui: "", t: 0, manque: false };
  async function votesManquants(j, code, pseudo) {
    if (!(j.jour >= VOTES[0] && j.jour <= VOTES[1])) return null;
    const P = j.profil, brig = [];
    if (!j.groupe && j.choix && j.choix.etat === "ouvert" && P && P.b !== undefined) [["n", "le nom"], ["e", "l'emblème"], ["d", "la devise"], ["g", "le jeu emblème"]].forEach(([k, t]) => { if (P[k] === undefined || P[k] === null || P[k] === "") brig.push(t); });
    if (hypeMem.qui !== pseudo || Date.now() - hypeMem.t > 60000) {
      let manque = false;
      try { const r = await fetch(API_VOTES, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, joueur: pseudo }), cache: "no-store" }); const v = r.ok ? await r.json() : null; manque = Boolean(v && v.mien === null && !v.clos && !v.ouvre); } catch (e) { manque = false; }
      hypeMem = { qui: pseudo, t: Date.now(), manque };
    }
    return brig.length || hypeMem.manque ? { brig, hype: hypeMem.manque, fin: date(j.choix && j.choix.ferme) } : null;
  }
  function montrer(pseudo, L, P, noms, groupe, V, C) {
    C = C || [];
    const ancre = document.querySelector(".hero .pensee");
    if (!ancre) return;
    if (!bloc) {
      bloc = document.createElement("aside");
      bloc.className = "rp"; bloc.setAttribute("aria-label", "Rappel : gouttes, portes et votes");
      bloc.addEventListener("click", e => { if (e.target.closest("a[data-rpv]")) setTimeout(() => { const b = document.querySelector("#egBrigade"); if (b) b.click(); }, 700);
        if (e.target.closest(".rp-plus")) { ouvert = !ouvert; const t = bloc.querySelector(".rp-tir"); if (t) { t.classList.remove("tire"); void t.offsetWidth; t.classList.add("tire"); setTimeout(() => t.classList.remove("tire"), 600); } return plier(); } const a = e.target.closest("a[data-rp]"); if (a) setTimeout(() => { const c = document.querySelector(a.dataset.rp); if (c) c.scrollIntoView({ block: "center" }); }, 450); });
    }
    if (ancre.nextElementSibling !== bloc) ancre.after(bloc);
    const oublis = L.filter(x => x.vieux), n = L.length, id = P && Array.isArray(P.a) ? { avatar: P.a, brigade: P.b } : null;
    const io = info && !seul && !n && !V && !C.length, ca = !n && !V && C.length > 0; // ca : rien d'autre à rappeler que des casse-tête // rien d'autre à rappeler que l'avis
    const sig = pseudo + "|" + JSON.stringify(L) + "|" + (id ? id.avatar.join(",") : "") + (seul ? "|seul" : "") + "|" + JSON.stringify(V || 0) + "|" + C.join(",") + (info ? "|info" + info.de : "");
    if (sig !== signe || !bloc.firstChild) {
      signe = sig;
      // Accroche tirée au sort parmi celles qui collent à la situation du joueur, la même toute la journée.
      const de = [...(pseudo + new Date().getDate())].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const T = io ? [pseudo + ", " + info.acc] : seul ? [pseudo + ", l'enquêteur a un aveu à vous faire…"] : ca ? [pseudo + ", un casse-tête vous attend dans le sapin !", "Meurtre sous la hotte : l'enquête piétine sans " + pseudo + ".", pseudo + ", une goutte cache encore un casse-tête."] : !n ? [pseudo + ", votre voix manque à l'appel !", "Bulletin en attente de libération : à vous, " + pseudo + ".", pseudo + ", le jury sous hotte attend votre voix."] : oublis.length
        ? [pseudo + ", la porte " + oublis[0].n + " prend la poussière !", "Alerte observance : " + pseudo + " a sauté " + (oublis.length > 1 ? oublis.length + " prises" : "une prise") + " !", pseudo + ", la porte " + oublis[0].n + " vous attend depuis le " + oublis[0].n + (oublis[0].n === 1 ? "er" : "") + ". Elle s'impatiente."]
        : ["Psst, " + pseudo + " ! Votre dose du jour n'est pas administrée.", pseudo + ", la porte " + L[0].n + " est libérée. Il ne manque que vous.", "Ordonnance du jour pour " + pseudo + " : à honorer avant péremption."];
      bulles = io ? info.b.concat(["De rien, " + pseudo + "."]) : ca ? ["Au sapin !", "Psst, " + pseudo + " !", "Qui est le coupable ?", "Je repasse, hein."] : !seul && !n ? ["Aux urnes !", "Psst, " + pseudo + " !", "Votre voix compte.", "Je repasse, hein."] : seul ? ["Erratum !", "Lot rappelé !", "Hors de cause, on a dit.", "Mea culpa, " + pseudo + "."] : (L.some(x => x.goutte) ? ["La goutte d'abord !", "Puis la porte !"] : ["À vos portes !"]).concat(["Psst, " + pseudo + " !", "Observance !", n > 1 ? n + " portes, quand même…" : "Une seule porte, allez !", "Je repasse, hein.", "Ne me faites pas courir !"]);
      tourB = 0;
      const ligne = x => "<li><b>Le " + x.n + (x.n === 1 ? "er" : "") + "</b>"
          + (x.goutte ? '<a class="rp-c g" href="#sapin" data-rp=\'#avTree [data-d="' + x.n + '"]\'>' + GOUTTE + "Goutte " + x.n + '</a><i aria-hidden="true">puis</i>' : "")
          + '<a class="rp-c p" href="#pharmacogames" data-rp=\'#egGrid [data-n="' + x.n + '"]\'>' + PORTE + "Porte " + x.n + "</a>"
          + (x.vieux ? "<em>oubliée" + (x.ferme ? ", ferme le " + h(x.ferme) + " au soir" : "") + "</em>" : "") + "</li>";
      bloc.innerHTML = '<div class="rp-toile"><div class="rp-rod" aria-hidden="true"></div><div class="rp-pap"><div class="rp-clip"><div class="rp-in">'
        + '<div class="rp-tete"><span class="rp-tamp" aria-hidden="true">' + (io ? info.tp : seul ? "Erratum<br>de notice" : !n && V ? "Rappel<br>de vote" : "Rappel<br>de prise") + '</span><p class="rp-t">' + h(T[de % T.length]) + "</p></div>"
        + (info ? '<p class="rp-info"><b>' + h(info.t) + "</b> " + h(info.x) + "</p>" : "")
        + '<div class="rp-det"><div class="rp-dc" id="rpDet">'
        + (io ? '<p class="rp-s">Rien d\'autre à signaler : toutes vos portes sont lancées. Observance exemplaire.</p>' : "")
        + '<p class="rp-oups" hidden><b>Oups, petite précision…</b> Dans l\'enquête, quand la réponse porte le nom d\'une des 18 cartes de l\'album, c\'est que cette carte est <strong>hors de cause</strong> (sauf au dénouement du 25). On avait oublié de le dire : erreur de notice, lot rappelé.</p>'
        + '<p class="rp-br" hidden></p>'
        + (V ? '<p class="rp-s rp-vo"><b>Vos voix manquent à l\'appel.</b></p><ul class="rp-l rp-vl">'
          + (V.brig.length ? '<li><b>Brigade</b><a class="rp-c p" href="#pharmacogames" data-rpv="1">Ma brigade</a><em>à voter : ' + h(V.brig.join(", ")) + (V.fin ? " · jusqu'au " + h(V.fin) + " au soir" : "") + "</em></li>" : "")
          + (V.hype ? '<li><b>Hype</b><a class="rp-c p" href="#vote">Vote de la Hype</a><em>vos jeux préférés du catalogue</em></li>' : "") + "</ul>" : "")
        // Casse-tête pas encore fait (ou série à poursuivre) : la goutte du jour est rappelée, même déjà ouverte (demande du pharmacien, 12 décembre).
        + (C.length ? '<p class="rp-s rp-ca"><b>Casse-tête à résoudre dans le sapin.</b></p><ul class="rp-l rp-cl">' + C.map(c => "<li><b>Le " + c + (c === 1 ? "er" : "") + '</b><a class="rp-c g" href="#sapin" data-rp=\'#avTree [data-d="' + c + '"]\'>' + GOUTTE + "Goutte " + c + "</a><em>casse-tête « Meurtre sous la hotte », en fin de goutte</em></li>").join("") + "</ul>" : "")
        + (seul || !n ? "" : '<p class="rp-s">Posologie : <b>la goutte du sapin d\'abord</b>, <b>la porte ensuite</b>' + (oublis.length ? ", en commençant par la plus ancienne" : "") + ". " + (n > 1 ? "Il vous en reste " + n + "." : "") + "</p>"
        // La plus urgente d'abord (la plus ancienne, qui ferme la première) ; les suivantes se déplient (demande du pharmacien, 6 décembre).
        + '<ul class="rp-l">' + ligne(L[0]) + "</ul>"
        + (n > 1 ? '<details class="rp-suite"' + (suite ? " open" : "") + "><summary>" + (n === 2 ? "Voir la suivante" : "Voir les " + (n - 1) + " suivantes") + '</summary><ul class="rp-l">' + L.slice(1).map(ligne).join("") + "</ul></details>" : "")) + "</div></div>"
        + '<div class="rp-pi" aria-hidden="true"><div class="rp-m"><span class="rp-mm"><span></span></span><span class="rp-b">' + h(bulles[0]) + '</span></div></div></div></div></div><div class="rp-bas" aria-hidden="true"></div><div class="rp-tir"><i aria-hidden="true"></i><button type="button" class="rp-plus" aria-controls="rpDet"></button></div></div>';
      const su = bloc.querySelector(".rp-suite"); if (su) su.addEventListener("toggle", () => { suite = su.open; });
      plier();
      // À chaque traversée, le meeple fait demi-tour et change de réplique.
      const m = bloc.querySelector(".rp-m");
      m.addEventListener("animationiteration", e => { if (e.target !== m) return; tourB++; m.classList.toggle("retour"); m.querySelector(".rp-b").textContent = bulles[tourB % bulles.length]; });
    }
    bloc.hidden = false;
    bloc.classList.toggle("rp-neuf", neuf);
    if (neuf && !bloc.querySelector(".rp-nv")) { bloc.insertAdjacentHTML("beforeend", '<span class="rp-nv" aria-hidden="true">Nouveau</span>'); const t = bloc.querySelector(".rp-tir"); if (t) t.insertAdjacentHTML("beforeend", '<span class="rp-fl" aria-hidden="true">Tirez ici ➜</span>'); }
    if (!neuf) bloc.querySelectorAll(".rp-nv, .rp-fl").forEach(x => x.remove());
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
    const g = [...new Set(L.filter(x => x.goutte).map(x => x.n).concat(C))], calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const sg = suf => g.map(n => '#avTree .dp[data-d="' + n + '"]' + suf).join(","), sp = suf => L.map(x => '#egGrid .eg-cell[data-n="' + x.n + '"]' + suf).join(",");
    halo.textContent = !L.length && !g.length ? "" : (g.length ? sg(":not(.pop):not(.shake) .lift") + "{transform-origin:50% 0;animation:" + (calme ? "none" : "rpBalance 1.5s ease-in-out infinite,rpHaloG 1.5s ease-in-out infinite") + ";filter:drop-shadow(0 0 4px #fff) drop-shadow(0 0 14px #FFC400)}"
      + sg(" .fr") + "{opacity:1;stroke:#FFD21F;stroke-width:5;stroke-dasharray:none;fill:rgba(255,216,74,.4);animation:" + (calme ? "none" : "rpCadre 1.5s ease-in-out infinite") + "}" : "")
      + (!L.length ? "" : sp(" .eg-door") + "{animation:" + (calme ? "none" : "rpHaloP 1.3s ease-in-out infinite") + ";filter:drop-shadow(0 0 8px #FFC400) drop-shadow(2px 3px 0 rgba(38,7,109,.28))}");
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
    enquete = Boolean(j.enquete); neuf = j.jour === NEUF; info = INFO.find(x => j.jour >= x.de && j.jour <= x.a) || null;
    // Aucune porte en attente : le rouleau sort quand même pour la précision sur l'enquête, déroulé à la première connexion du
    // joueur sur l'appareil, replié ensuite (la tirette le rouvre), et il disparaît 24 h après cette première ouverture.
    const V = await votesManquants(j, code, id.pseudo);
    if (moi !== tour) return;
    const C = (Array.isArray(j.casse) ? j.casse : []).map(Number).filter(c => c > 0);
    if (!L.length && (V || C.length)) seul = false;
    else if (!L.length) { if (!enquete || !precActive()) { seul = false; if (!info) return cacher(); } else if (!seul) { seul = true; if (!precDebut()) { precNoter(); ouvert = true; } } }
    else seul = false;
    montrer(id.pseudo, L, j.profil, j.brigades, Boolean(j.groupe), V, C);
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
