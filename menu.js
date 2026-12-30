/* Menu des pages : catalogue, sapin de l'Avent, Pharmacogames, palmarès, salle d'arcade (montrée quand sa page existe, à partir du 6 janvier), et pastille « Pharmacomeeple »
   (la fiche du joueur) posée à part, en haut à droite de l'en-tête.
   Propre au site Vercel. Quatre boutons ronds remplacent les boutons d'accès de l'en-tête : chacun reprend le logo
   de la pharmacotechnie (le P et sa fleur de gouttes), recoloré selon la page et coiffé d'un accessoire.
   Les images img/menu-*.webp sont tirées de img/logo-p-verre.png : seul le P garde sa couleur.
   Une cinquième pièce, « Enquête » (sarcelle, laiton, parchemin, une loupe), mène au bloc de l'enquête des brigades,
   dans la page des Pharmacogames.
   Chaque bouton est un jeton épais qui se retourne en trois dimensions ; sa tranche et son dos sont en verre,
   le dos porte l'accessoire en grand.
   Les boutons du concours et du palmarès n'apparaissent que si leur page existe, c'est-à-dire si le serveur répond.
   Sans ce fichier, les boutons d'origine restent en place. */
(() => {
  const q = s => document.querySelector(s);
  const ancre = q(".hero .pensee") || q(".hero .lead");
  if (!ancre) return;
  // Accessoire dessiné par-dessus le logo, dans un repère de 100 sur 100.
  const PLUS = {
    // un pion au pied du P
    catalogue: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(60 55) scale(.38)"><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="none" stroke="#FFFBF2" stroke-width="22" stroke-linejoin="round"/><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="#EC7739" stroke="#26076D" stroke-width="8" stroke-linejoin="round"/></g></svg>',
    // la fleur devient couronne de Noël, étoile au sommet
    sapin: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M38.0 -2.0L42.1 7.4L52.3 8.4L44.6 15.1L46.8 25.1L38.0 19.9L29.2 25.1L31.4 15.1L23.7 8.4L33.9 7.4Z" fill="none" stroke="#FFFBF2" stroke-width="7" stroke-linejoin="round"/><path d="M38.0 -2.0L42.1 7.4L52.3 8.4L44.6 15.1L46.8 25.1L38.0 19.9L29.2 25.1L31.4 15.1L23.7 8.4L33.9 7.4Z" fill="#ECD567" stroke="#26076D" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    // un dé roule au pied du P
    pharmacogames: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="rotate(12 76 74)"><rect x="60" y="58" width="32" height="32" rx="8" fill="none" stroke="#FFFBF2" stroke-width="7"/><rect x="60" y="58" width="32" height="32" rx="8" fill="#ECD567" stroke="#26076D" stroke-width="2.8"/><circle cx="68" cy="66" r="3.1" fill="#26076D"/><circle cx="84" cy="66" r="3.1" fill="#26076D"/><circle cx="76" cy="74" r="3.1" fill="#26076D"/><circle cx="68" cy="82" r="3.1" fill="#26076D"/><circle cx="84" cy="82" r="3.1" fill="#26076D"/></g></svg>',
    // une loupe de laiton au pied du P : l'enquête
    enquete: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="rotate(-8 74 72)"><path d="M82 80L93 91" fill="none" stroke="#FFFBF2" stroke-width="14" stroke-linecap="round"/><circle cx="72" cy="70" r="14" fill="none" stroke="#FFFBF2" stroke-width="7"/><path d="M82 80L93 91" fill="none" stroke="#26076D" stroke-width="9" stroke-linecap="round"/><path d="M83.5 81.5L92 90" fill="none" stroke="#C9A24B" stroke-width="4" stroke-linecap="round"/><circle cx="72" cy="70" r="14" fill="#C9A24B" stroke="#26076D" stroke-width="2.8"/><circle cx="72" cy="70" r="9" fill="#DDF1EE" stroke="#26076D" stroke-width="2.2"/><path d="M66.5 67a6.5 6.5 0 0 1 5-3.6" fill="none" stroke="#FFFBF2" stroke-width="2.2" stroke-linecap="round"/></g></svg>',
    // un meeple coiffé d'une charlotte : le joueur
    pharmacomeeple: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(58 56) scale(.4)"><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="none" stroke="#FFFBF2" stroke-width="22" stroke-linejoin="round"/><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="#ECD567" stroke="#26076D" stroke-width="8" stroke-linejoin="round"/><path d="M29 21C23 3 37-9 50-9s27 12 21 30c-13-6-29-6-42 0z" fill="#BFE3F2" stroke="#26076D" stroke-width="7" stroke-linejoin="round"/></g></svg>',
    // un manche de borne au pied du P : la salle d'arcade
    arcade: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M74 80V60" fill="none" stroke="#FFFBF2" stroke-width="12" stroke-linecap="round"/><circle cx="74" cy="57" r="8.500" fill="none" stroke="#FFFBF2" stroke-width="7"/><rect x="56" y="77" width="40" height="16" rx="5" fill="#ECD567" stroke="#FFFBF2" stroke-width="8"/><path d="M74 80V60" fill="none" stroke="#26076D" stroke-width="5" stroke-linecap="round"/><circle cx="74" cy="57" r="8" fill="#EC7739" stroke="#26076D" stroke-width="2.800"/><rect x="56" y="77" width="40" height="16" rx="5" fill="#ECD567" stroke="#26076D" stroke-width="2.800"/><circle cx="88" cy="85" r="3" fill="#E5B4D9" stroke="#26076D" stroke-width="1.800"/></svg>',
    // le P couronné
    vote: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(39 11) rotate(-10) scale(1.08)"><path d="M-17 9V-7l8.5 8L0-11l8.5 12L17-7V9z" fill="none" stroke="#FFFBF2" stroke-width="7" stroke-linejoin="round"/><path d="M-17 9V-7l8.5 8L0-11l8.5 12L17-7V9z" fill="#ECD567" stroke="#26076D" stroke-width="2.6" stroke-linejoin="round"/><circle cx="-17" cy="-8" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.6"/><circle cx="0" cy="-12" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.6"/><circle cx="17" cy="-8" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.6"/></g></svg>',
  };
  // Le dos de chaque jeton, visible quand il se retourne : l'accessoire de la page, en grand.
  const DOS = {
    arcade: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M46 64V34" fill="none" stroke="#26076D" stroke-width="9" stroke-linecap="round"/><circle cx="46" cy="29" r="13" fill="#EC7739" stroke="#26076D" stroke-width="4.500"/><rect x="18" y="58" width="64" height="24" rx="8" fill="#ECD567" stroke="#26076D" stroke-width="4.500"/><circle cx="69" cy="70" r="5" fill="#E5B4D9" stroke="#26076D" stroke-width="3"/></svg>',
    catalogue: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(21 20) scale(.58)"><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="#EC7739" stroke="#26076D" stroke-width="7" stroke-linejoin="round"/></g></svg>',
    sapin: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect x="44" y="76" width="12" height="11" rx="2" fill="#A9440F" stroke="#26076D" stroke-width="4"/><path d="M50 20L65 42H58L71 60H62L76 79H24L38 60H29L42 42H35Z" fill="#3E9B76" stroke="#26076D" stroke-width="4" stroke-linejoin="round"/><path d="M50 8L53.2 15.3L61 16.1L55.1 21.3L56.8 29L50 25L43.2 29L44.9 21.3L39 16.1L46.8 15.3Z" fill="#ECD567" stroke="#26076D" stroke-width="3" stroke-linejoin="round"/></svg>',
    pharmacogames: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="rotate(12 50 50)"><rect x="26" y="26" width="48" height="48" rx="11" fill="#ECD567" stroke="#26076D" stroke-width="4.5"/><circle cx="38" cy="38" r="4.6" fill="#26076D"/><circle cx="62" cy="38" r="4.6" fill="#26076D"/><circle cx="50" cy="50" r="4.6" fill="#26076D"/><circle cx="38" cy="62" r="4.6" fill="#26076D"/><circle cx="62" cy="62" r="4.6" fill="#26076D"/></g></svg>',
    enquete: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="rotate(-8 50 50)"><path d="M62 62L82 82" fill="none" stroke="#26076D" stroke-width="13" stroke-linecap="round"/><path d="M64 64L81 81" fill="none" stroke="#C9A24B" stroke-width="6.5" stroke-linecap="round"/><circle cx="44" cy="44" r="27" fill="#C9A24B" stroke="#26076D" stroke-width="4"/><circle cx="44" cy="44" r="19" fill="#DDF1EE" stroke="#26076D" stroke-width="3.2"/><path d="M44 31c5 8 8.5 12 8.5 17a8.5 8.5 0 0 1-17 0c0-5 3.5-9 8.5-17z" fill="#EC7739" stroke="#26076D" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 38a13 13 0 0 1 7-7.5" fill="none" stroke="#FFFBF2" stroke-width="3.4" stroke-linecap="round"/></g></svg>',
    pharmacomeeple: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(22 26) scale(.56)"><path d="M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z" fill="#ECD567" stroke="#26076D" stroke-width="8" stroke-linejoin="round"/><path d="M29 21C23 3 37-9 50-9s27 12 21 30c-13-6-29-6-42 0z" fill="#BFE3F2" stroke="#26076D" stroke-width="7" stroke-linejoin="round"/></g></svg>',
    vote: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(50 54) scale(2)"><path d="M-17 9V-7l8.5 8L0-11l8.5 12L17-7V9z" fill="#ECD567" stroke="#26076D" stroke-width="2.3" stroke-linejoin="round"/><circle cx="-17" cy="-8" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.5"/><circle cx="0" cy="-12" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.5"/><circle cx="17" cy="-8" r="2.6" fill="#EC7739" stroke="#26076D" stroke-width="1.5"/></g></svg>',
  };
  // La tranche du jeton : onze disques empilés entre la face et le dos.
  const TRANCHE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(z => '<span class="pm-t" style="--z:' + z + 'px"></span>').join("");
  const n = typeof G !== "undefined" && Array.isArray(G) ? G.length : 0;
  // pancarte : la page n'est pas encore ouverte ; une étiquette de travers le dit sous le bouton, jusqu'au jour « ouvre » (sans date : jusqu'à son retrait).
  // bientot : motif en petit sous l'étiquette ; seul, l'étiquette dit « Bientôt disponible ».
  // sel : la section qui doit exister pour que le bouton s'affiche ; img : la déclinaison du logo ; fond : la teinte du disque.
  const PAGES = [
    { id: "catalogue", href: "#", t: "Catalogue", s: n ? n + " jeux à prescrire" : "Les jeux à prescrire", img: "menu-catalogue.webp", fond: "#F59A62" },
    { id: "sapin", href: "#sapin", t: "Sapin de l'Avent", s: "Une dose par jour", sel: "#avent", img: "menu-sapin.webp", fond: "#BFE3C9", pancarte: "En quarantaine", ouvre: "2026-12-01" },
    { id: "pharmacogames", href: "#pharmacogames", t: "Pharmaco\u00ADgames", s: "Le concours à points", sel: "#pharmacogames", img: "menu-pharmacogames.webp", fond: "#B9A6F0", pancarte: "En attente de libération", ouvre: "2026-12-01" },
    // ruban : tant que la page n'est pas ouverte, une rubalise barre le jeton et le clic ne mène nulle part (le jeton fait son tour, c'est tout).
    // vers : zone de la page à rejoindre une fois arrivé (le bloc de l'enquête, dessiné plus tard par enquete.js) ; sans elle, on reste en haut des Pharmacogames.
    { id: "enquete", href: "#enquete", vers: "#egEnquete", t: "Enquête", s: "Par brigade", sel: "#pharmacogames", img: "menu-enquete.webp", fond: "#9CCFCB", pancarte: "Dossier sous scellé", ouvre: "2026-12-03", ruban: true },
    // tard : bouton absent, sans place réservée, tant que sa page n'existe pas (jeux-carrousel.js la pose le 6 janvier 2027, à l'heure du serveur).
    { id: "arcade", href: "#arcade", t: "Arcade", s: "48 bornes à jouer", sel: "#arcade", img: "menu-pharmacogames.webp", fond: "#7FC8E8", tard: true },
    { id: "vote", href: "#vote", t: "Palmarès", s: "Votez pour votre jeu", sel: "#vote", img: "menu-palmares.webp", fond: "#F2E39A", pancarte: "Jury sous hotte", ouvre: "2026-12-08T06:00" },
    // plein : la face est une image entière (autocollant détouré, avec son propre contour), sans logo ni accessoire.
    // haut : pastille à part, en haut à droite de l'en-tête (dans le coin libre sur ordinateur ; sous le titre quand l'écran est trop étroit pour l'aligner avec lui). Elle mène à la fiche d'identification du joueur.
    { id: "pharmacomeeple", href: "#pharmacomeeple", t: "Pharmacomeeple", s: "Votre fiche et votre brigade", sel: "#pharmacogames", img: "emblemes/pharmacomeeple.webp", plein: true, fond: "#BFE3F2", bientot: "lot en quarantaine", ouvre: "2026-11-26T07:00", signal: ["2026-11-26T07:00"], appel: "Créez votre profil", appelPuis: ["2026-12-02", "Connexion"], haut: true },
  ];
  // ouvre : jour d'ouverture de la page, à l'heure de Paris. L'étiquette « Bientôt disponible » tombe d'elle-même ce jour-là ;
  // ce n'est qu'un affichage, la vraie barrière reste le serveur.
  let auj = "";
  try { auj = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(" ", "T"); } catch (e) { auj = new Date().toISOString().slice(0, 16); }
  // signal : à partir de cet instant (et jusqu'au second, s'il y en a un), une flèche clignotante et un halo guident vers la pastille,
  // retirés dès que le joueur est connecté avec sa fiche. appelPuis : le texte de la flèche change à cette date (« Connexion » le 2 décembre).
  const signale = p => !!p.signal && auj >= p.signal[0] && (!p.signal[1] || auj < p.signal[1]);
  const appel = p => (p.appelPuis && auj >= p.appelPuis[0] ? p.appelPuis[1] : p.appel);
  const attendu = p => !!(p.bientot || p.pancarte) && (!p.ouvre || auj < p.ouvre);

  const st = document.createElement("style");
  st.textContent = `
/* Garde-fou de largeur (14 décembre) : rien de ce qui sortirait à droite de la page ne doit élargir la zone visible, sinon Safari sur iPhone dézoome toute la page. */
html{overflow-x:hidden}body{overflow-x:clip}
.hero .avgo{display:none!important}
.pm{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px 10px;max-width:740px;margin:24px 0 0}
.pm a{display:grid;justify-items:center;align-content:start;gap:7px;min-width:0;text-align:center;color:var(--on-bg);text-decoration:none;-webkit-tap-highlight-color:transparent}
.pm-d{position:relative;display:block;width:86px;height:86px;border-radius:50%;perspective:520px;transition:transform .12s}
.pm-o{position:absolute;inset:0;display:block;border-radius:50%;background:var(--shadow);transform:translate(4px,4px);transition:transform .12s}
.pm-j{position:absolute;inset:0;display:block;transform-style:preserve-3d}
.pm-f,.pm-v,.pm-t{position:absolute;inset:0;display:block;border-radius:50%;border:3px solid var(--line)}
.pm-f,.pm-v{-webkit-backface-visibility:hidden;backface-visibility:hidden}
.pm-f{background:radial-gradient(120% 120% at 30% 18%,#fff,#FFFBF2 46%,var(--fond) 100%);transform:translateZ(6px)}
.pm-v{border-color:rgba(255,255,255,.85);background:radial-gradient(70% 55% at 30% 20%,rgba(255,255,255,.9),rgba(255,255,255,0) 70%),linear-gradient(135deg,rgba(255,255,255,.72),color-mix(in srgb,var(--fond) 55%,transparent) 60%,rgba(255,255,255,.5));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.45),inset -5px -7px 12px rgba(38,7,109,.14),inset 4px 5px 10px rgba(255,255,255,.7);transform:rotateY(180deg) translateZ(6px)}
.pm-t{border-color:rgba(255,255,255,.5);background:rgba(255,255,255,.07);box-shadow:inset 0 0 6px rgba(255,255,255,.35);transform:translateZ(var(--z))}
.pm-t:nth-child(odd){border-color:color-mix(in srgb,var(--fond) 60%,rgba(255,255,255,.55))}
.pm-d img{position:absolute;left:8%;top:8%;width:84%;height:84%}
.pm-f.plein{border:0;background:none}
.pm-f.plein img{left:-4%;top:-4%;width:108%;height:108%}
.pm-d svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pm-f.moi{border:0;background:none}.pm-f.moi>img,.pm-f.moi>svg{display:none}.pm-moi{position:absolute;inset:0;display:block}.pm-moi svg{inset:-3%;width:106%;height:106%;max-width:none}
.pm a.tourne .pm-j{animation:pmTour 1.6s linear both}
.pm a.tourne .pm-o{animation:pmOmbre 1.6s linear both}
@keyframes pmTour{0%{transform:rotateX(0) rotateY(0)}12%{transform:rotateX(14deg) rotateY(-24deg)}30%{transform:translateY(-5px) rotateX(10deg) rotateY(60deg)}40%{transform:translateY(-7px) rotateX(8deg) rotateY(90deg)}55%{transform:translateY(-7px) rotateX(8deg) rotateY(180deg)}68%{transform:translateY(-5px) rotateX(6deg) rotateY(270deg)}80%{transform:rotateX(2deg) rotateY(345deg)}90%{transform:rotateX(0) rotateY(367deg)}100%{transform:rotateX(0) rotateY(360deg)}}
@keyframes pmOmbre{0%{transform:translate(4px,4px) scaleX(1)}12%{transform:translate(4px,5px) scaleX(.91)}30%{transform:translate(6px,8px) scaleX(.5)}40%{transform:translate(7px,9px) scaleX(.12)}55%{transform:translate(7px,9px) scaleX(1)}68%{transform:translate(6px,8px) scaleX(.12)}80%{transform:translate(4px,5px) scaleX(.97)}90%,100%{transform:translate(4px,4px) scaleX(1)}}
.pm b{display:block;padding:2px 8px;border-radius:999px;font-weight:800;font-size:1rem;line-height:1.15;white-space:nowrap}
.pm small{display:block;font:600 .64rem/1.2 var(--mono);letter-spacing:.03em;text-transform:uppercase}
@media(hover:hover){.pm a:hover .pm-d{transform:translate(-1px,-2px)}.pm a:hover .pm-o{transform:translate(7px,9px)}}
.pm a:active .pm-d{transform:translate(2px,2px)}
.pm a:active .pm-o{transform:translate(-1px,-1px)}
.pm a:focus-visible{outline:0}
.pm a:focus-visible .pm-d{outline:3px solid var(--focus);outline-offset:4px}
.pm-s{display:block;box-sizing:border-box;max-width:calc(100% - 14px);margin-top:3px;padding:3px 8px 4px;background:var(--li);color:#26076D;border:2px solid var(--line);border-radius:8px;box-shadow:2px 2px 0 var(--shadow);font:600 .64rem/1.2 var(--mono);font-style:normal;letter-spacing:.03em;text-transform:uppercase;transform:rotate(-4deg);transform-origin:50% 0;animation:pmPend 2.6s ease-in-out infinite}
.pm a:nth-child(odd) .pm-s{transform:rotate(3deg);animation-delay:-1.3s}
.pm-s i{display:block;font-style:normal;font-weight:500;font-size:.9em;text-transform:none;letter-spacing:0}
@keyframes pmPend{0%,100%{rotate:-2deg}50%{rotate:2deg}}
.pm a[aria-current="page"] .pm-d::before{content:"";position:absolute;inset:-8px;border-radius:50%;background:conic-gradient(#C8900E,#F6CB45 9%,#FFF8D6 17%,#FFD95A 26%,#B9820A 41%,#F2C232 54%,#FFFBE3 65%,#FFD95A 74%,#B9820A 89%,#C8900E);box-shadow:0 0 0 2.5px var(--line),inset 0 0 0 1px rgba(255,255,255,.55);animation:pmOrTour 7s linear infinite}
.pm a[aria-current="page"] .pm-d::after{content:"";position:absolute;inset:-11px;z-index:-1;border-radius:50%;box-shadow:0 0 12px 4px rgba(255,214,90,.85),0 0 24px 9px rgba(255,190,40,.38);animation:pmOrHalo 2.8s ease-in-out infinite;pointer-events:none}
@keyframes pmOrTour{to{transform:rotate(1turn)}}
@keyframes pmOrHalo{0%,100%{opacity:.55}50%{opacity:1}}
@media(prefers-reduced-motion:reduce){.pm a[aria-current="page"] .pm-d::before,.pm a[aria-current="page"] .pm-d::after{animation:none}}
.pm a[aria-current="page"] .pm-o{opacity:0}
.pm a[aria-current="page"] b{position:relative;z-index:1;background:var(--pressed);color:var(--pressed-on)}
/* Rubalise : un ruban de chantier en travers du jeton d'une page pas encore ouverte. Il reste en place quand le jeton tourne. */
.pm-r{position:absolute;z-index:1;left:-11%;right:-11%;top:50%;height:22%;margin-top:-11%;border:2px solid #26076D;border-radius:2px;background:repeating-linear-gradient(-55deg,#ECD567 0 7px,#26076D 7px 13px);box-shadow:2px 3px 0 rgba(38,7,109,.35);transform:rotate(-17deg);pointer-events:none}
.pm a[data-ferme]{cursor:not-allowed}
.pm a.att{visibility:hidden}
.pm.pm-haut{display:block;max-width:none;margin:14px 0 0;text-align:right}
.pm.pm-haut[hidden]{display:none}
.pm-haut .pm-go{grid-column:1;margin-top:4px;padding:3px 9px 4px;border:2px solid #26076D;border-radius:999px;background:#ECD567;color:#26076D;font-style:normal;font-weight:800;font-size:.74rem;white-space:nowrap;animation:pmGo 1.1s ease-in-out infinite}
.pm-haut .pm-go i{display:inline-block;font-style:normal;animation:pmFl .55s ease-in-out infinite alternate}
.pm-haut a.pm-flash .pm-d{border-radius:50%;animation:pmHalo 1.1s ease-in-out infinite}
@keyframes pmGo{50%{background:#FFFBF2;box-shadow:0 0 0 4px rgba(236,213,103,.75)}}
@keyframes pmFl{to{transform:translateX(6px)}}
@keyframes pmHalo{0%,100%{box-shadow:0 0 0 0 rgba(236,213,103,0)}50%{box-shadow:0 0 0 7px rgba(236,213,103,.95),0 0 22px 10px rgba(236,119,57,.55)}}
@media(prefers-reduced-motion:reduce){.pm-haut .pm-go,.pm-haut .pm-go i,.pm-haut a.pm-flash .pm-d{animation:none}.pm-haut a.pm-flash .pm-d{box-shadow:0 0 0 5px rgba(236,213,103,.95)}}
.pm-haut a{display:inline-grid;grid-template-columns:auto auto;column-gap:12px;row-gap:3px;justify-items:end;align-content:center;text-align:right}
.pm-haut .pm-d{grid-column:2;grid-row:1/4;align-self:center;width:58px;height:58px}
.pm-haut b,.pm-haut small,.pm-haut .pm-s{grid-column:1}
.pm-haut b{padding-right:0}
.pm-haut a[aria-current="page"] b{padding-right:8px}
.pm-haut .pm-s{margin-top:2px}
.pm-nom{display:none}
.pm-qui{display:block;margin:4px 0 0 auto;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:right;cursor:pointer}
.pm-qui[hidden]{display:none}
.pm-qn{display:block;font-weight:800;font-size:.86rem;line-height:1.2}
.pm-qd{display:inline-flex;align-items:center;gap:5px;margin-top:4px;padding:3px 8px 4px;background:var(--li);color:#26076D;border:2px solid var(--line);border-radius:8px;box-shadow:2px 2px 0 var(--shadow);font:600 .64rem/1.2 var(--mono,monospace);letter-spacing:.03em;text-transform:uppercase;transform:rotate(-3deg)}
.pm-qd svg{width:13px;height:13px;flex:none;animation:pmFleches 2.4s linear infinite}
.pm-qui:hover .pm-qd{background:#ECD567}.pm-qui:active .pm-qd{transform:rotate(-3deg) translate(1px,1px);box-shadow:1px 1px 0 var(--shadow)}
.pm-qui:focus-visible{outline:0}.pm-qui:focus-visible .pm-qd{outline:3px solid var(--focus);outline-offset:3px}
/* « Ma brigade » et « Ma fiche » : deux étiquettes sous le pseudo, qui ouvrent le carnet de brigade et la fiche des Pharmacogames.
   Quand elles sont montrées, les deux liens du même nom sous le calendrier s'effacent (classes pm-o-b et pm-o-f sur la page), comme leur « Déconnexion », en double avec celle d'ici. */
.pm-out{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px 8px;margin-top:8px}
.pm-out[hidden]{display:none}
.pm-out button{display:inline-flex;align-items:center;gap:5px;padding:3px 8px 4px;color:#26076D;border:2px solid var(--line);border-radius:8px;box-shadow:2px 2px 0 var(--shadow);font:600 .64rem/1.2 var(--mono,monospace);letter-spacing:.03em;text-transform:uppercase;cursor:pointer}
.pm-out button[hidden]{display:none}
.pm-out svg{width:17px;height:17px;flex:none;margin:-2px 0}
.pm-out .pm-ob{background:#BFE0EE;transform:rotate(-1.5deg)}.pm-out .pm-of{background:#C9E3B5;transform:rotate(1.5deg)}
.pm-out button:hover{background:#ECD567}.pm-out button:active{translate:1px 1px;box-shadow:1px 1px 0 var(--shadow)}
.pm-out button:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.pm-o-b #egBrigade,.pm-o-f #egAvatar,.pm-o-f #egChange{display:none}
@keyframes pmFleches{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.pm-qd svg{animation:none}}
@media(min-width:861px){.pm.pm-haut{position:absolute;z-index:2;top:30px;right:22px;margin:0}}
/* Ordinateur, joueur avec sa fiche (.pm-avec) : les deux étiquettes tiennent à gauche de « Déconnexion », sans allonger le bloc. */
@media(min-width:861px){.pm.pm-haut.pm-avec{display:grid;grid-template-columns:1fr auto;justify-items:end;align-items:end;column-gap:8px}.pm-haut.pm-avec>a{grid-column:1/-1}.pm-haut.pm-avec .pm-qui{grid-column:2;grid-row:2;margin:4px 0 0}.pm-haut.pm-avec .pm-out{grid-column:1;grid-row:2;flex-wrap:nowrap;margin:0 0 1px}.pm-haut.pm-avec .pm-tdb-l{grid-column:1/-1}}
/* La poche surprise, centrée dans l'en-tête, ne remonte jamais sous le pseudo et ses étiquettes quand la citation du jour est courte (9 décembre). */
@media(min-width:861px){.hero:has(.pm-haut.pm-avec) .bagzone{margin-top:112px}}
/* Même garde sans joueur connecté (23 décembre, iPad du pharmacien : l'étiquette « Connexion » passait sous le panneau de la poche). */
@media(min-width:861px){.hero:has(.pm-haut:not([hidden]):not(.pm-avec)) .bagzone{margin-top:76px}}
@media(min-width:861px) and (max-width:1100px){.pm:not(.pm-haut) .pm-d{width:68px;height:68px}.pm:not(.pm-haut) b{padding:2px 3px;font-size:.62rem;white-space:normal;hyphens:manual}.pm:not(.pm-haut) small,.pm:not(.pm-haut) .pm-s i{display:none}.pm:not(.pm-haut) .pm-s{max-width:70px;padding:2px 4px 3px;font-size:.54rem}}
@media(min-width:1101px) and (max-width:1279px){.pm:not(.pm-haut) b{padding:2px 4px;font-size:.84rem}.pm:not(.pm-haut) small{font-size:.58rem}}
.pm a[hidden]{display:none}
/* Six pièces quand la salle d'arcade est ouverte : plus serrées sur ordinateur, deux rangées de trois au-dessous. */
@media(min-width:721px){.pm:has(a[data-page="arcade"]:not([hidden])){grid-template-columns:repeat(6,minmax(0,1fr));gap:14px 4px}.pm:has(a[data-page="arcade"]:not([hidden])) .pm-d{width:76px;height:76px}.pm:has(a[data-page="arcade"]:not([hidden])) b{font-size:.84rem;padding:2px 5px}.pm:has(a[data-page="arcade"]:not([hidden])) small{font-size:.56rem}}
@media(max-width:720px){.pm{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 10px;max-width:480px}}
@media(max-width:360px){.pm b{font-size:.86rem;padding:2px 6px}}
/* Téléphone : haut de page resserré, les quatre jetons sur une ligne, sans sous-titre ni motif sous « Bientôt disponible » ;
   encadrés d'introduction et de citation (index.html) en texte plus petit et marges réduites. */
@media(max-width:560px){.hero .hero-in{padding-top:18px;padding-bottom:18px;gap:10px 34px}.hero .lead{margin-top:12px;padding:8px 11px;border-width:2.5px;box-shadow:4px 4px 0 var(--shadow);font-size:.84rem;line-height:1.4}.hero .pensee{margin-top:10px;padding:7px 11px 8px;border-width:2.5px;box-shadow:4px 4px 0 var(--shadow)}.hero .pensee figcaption{font-size:.68rem}.hero .pensee blockquote{margin-top:3px;font-size:.9rem;line-height:1.25}.hero .pensee .src{margin-top:3px;font-size:.74rem}.hero .pensee .src a{font-size:.68rem}.pm{grid-template-columns:repeat(5,minmax(0,1fr));gap:8px 3px;max-width:none;margin-top:18px}.pm a{gap:5px}.pm-d{width:56px;height:56px}.pm:not(.pm-haut) b{padding:1px 2px;font-size:.69rem;letter-spacing:-.01em;line-height:1.15;white-space:normal;hyphens:manual}.pm small{display:none}.pm-s{max-width:62px;margin-top:1px;padding:2px 3px 3px;font-size:.5rem;letter-spacing:0;border-width:1.5px;border-radius:6px}.pm-s i{display:none}.ind{padding-top:14px}.pm.pm-haut{margin:12px 0 0}.pm-haut a{column-gap:10px}.pm-haut .pm-d{width:50px;height:50px}.pm-haut b{font-size:.84rem}.pm-haut .pm-s{max-width:none}}
@media(max-width:560px){.pm:has(a[data-page="arcade"]:not([hidden])){grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 3px}}
@media(max-width:350px){.pm{gap:8px 2px}.pm-d{width:50px;height:50px}.pm:not(.pm-haut) b{font-size:.6rem;padding:1px}.pm-s{max-width:54px;font-size:.46rem}.pm-haut .pm-d{width:50px;height:50px}.pm-haut b{font-size:.84rem;padding:1px 0 1px 4px}}
/* Téléphone et tablette : la pastille Pharmacomeeple monte sur la ligne du titre, à droite de « ludique ! » ; dessous, une seule
   rangée alignée à droite (libellé et appel pour un visiteur ; pseudo, « Déconnexion » et « Tableau de bord » pour un joueur).
   Visiteur : le lien reste dans la rangée et son jeton se cale sur le coin (rebours.js pose .pm a en relatif, d'où le « static »).
   Joueur connecté (.pm-co) : le lien se réduit au jeton et monte avec lui ; dessous, son pseudo (.pm-nom, un bouton). « Déconnexion »
   et « Tableau de bord » restent repliés et se déplient sous le pseudo quand on le touche (.pm-ouv). */
@media(max-width:860px){.pm.pm-haut{position:relative;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px;margin:14px 0 0}.pm.pm-haut[hidden]{display:none}.pm.pm-haut a{position:static;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 8px}.pm.pm-haut .pm-d{position:absolute;right:0;top:-48px;width:46px;height:46px}.pm.pm-haut small{display:none}.pm.pm-haut b{padding:0;font-size:.84rem}.pm.pm-haut a[aria-current="page"] b{padding:1px 8px}.pm.pm-haut .pm-go,.pm.pm-haut .pm-s{margin-top:0}.pm.pm-haut.pm-co a{position:absolute;right:0;top:-48px;display:block;width:46px;height:46px}.pm.pm-haut.pm-co .pm-d{position:relative;right:auto;top:auto}.pm.pm-haut.pm-co a b{display:none}.pm-haut .pm-qui:not([hidden]){display:flex;align-items:center;gap:6px;margin:0}.pm-haut .pm-qd{margin-top:0;padding:3px 6px 4px}.pm-haut .pm-tdb-l{margin-top:0}
.pm.pm-haut.pm-co{display:grid;grid-template-columns:minmax(0,1fr) auto auto;justify-items:end;align-items:center;gap:6px 0}
.pm-haut.pm-co .pm-nom:not([hidden]){position:relative;grid-column:1/-1;display:inline-flex;align-items:center;gap:4px;max-width:100%;margin:0;padding:4px 0 4px 8px;border:0;border-radius:6px;background:none;color:var(--on-bg);font:inherit;font-weight:800;font-size:.86rem;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pm-haut:not(.pm-ouv) .pm-nom::before{content:"";position:absolute;inset:-7px -10px -12px}
.pm-nom span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-nom svg{flex:none;width:12px;height:12px;transition:transform .15s}
.pm-ouv .pm-nom svg{transform:rotate(180deg)}
.pm-nom:focus-visible{outline:3px solid var(--focus);outline-offset:1px}
.pm-haut.pm-co .pm-qn,.pm-haut.pm-co .pm-qui:not([hidden]),.pm-haut.pm-co .pm-tdb-l,.pm-haut.pm-co .pm-out{display:none}
.pm-haut .pm-out:not([hidden]){margin-top:0}
.pm-haut.pm-co.pm-ouv .pm-out:not([hidden]){display:flex;grid-column:1/-1;grid-row:2}
.pm-haut.pm-co.pm-ouv .pm-qui:not([hidden]){display:flex;grid-column:2;grid-row:3}
.pm-haut.pm-co.pm-ouv .pm-tdb-l{display:flex;grid-column:3;grid-row:3;margin-left:6px}}
@media(prefers-reduced-motion:reduce){.pm-nom svg{transition:none}}
/* Téléphone et tablette en portrait : le menu en petit, fixé en bas de l'écran dès que celui de l'en-tête est passé au-dessus
   (demande du pharmacien, 23 décembre, audit). Il s'efface pendant un jeu, une question au chrono, un plein écran ou une saisie au clavier ; les
   fenêtres de la page passent par-dessus. La barre d'ordonnance et le générique de l'enquête se posent au-dessus de lui. */
.pmb{display:none}
@media(max-width:860px){.pmb{position:fixed;left:0;right:0;bottom:0;z-index:9;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);max-width:none;padding:5px 4px calc(5px + env(safe-area-inset-bottom,0px));background:var(--surface);border-top:3px solid var(--line);visibility:hidden;transform:translateY(100%);transition:transform .22s,visibility 0s .22s}
.pmb a{display:grid;justify-items:center;align-content:center;gap:2px;min-width:0;min-height:50px;color:var(--on-surface);font-weight:800;font-size:.69rem;line-height:1.15;text-decoration:none;-webkit-tap-highlight-color:transparent}
.pmb a[hidden]{display:none}
.pmb-d{position:relative;width:32px;height:32px;border-radius:50%}.pmb-d img,.pmb-d svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pmb a[aria-current="page"] .pmb-d{box-shadow:0 0 0 2px var(--line),0 0 0 5px #F2C232}
.pmb a[aria-current="page"] span+span{padding:0 6px;border-radius:999px;background:var(--pressed);color:var(--pressed-on)}
.pmb a:focus-visible{outline:3px solid var(--focus);outline-offset:-3px;border-radius:8px}
html.pmb-on:not(.eg-plein,.pmb-saisie):not(:has(.eg-ill.jeu,#egTime,.ct-plein,.bt-plein)) .pmb{visibility:visible;transform:none;transition:transform .22s}
body{padding-bottom:68px}body.has-rx{padding-bottom:168px}
html.pmb-on .rx{bottom:calc(63px + env(safe-area-inset-bottom,0px))}html.pmb-on .enq-gen{bottom:calc(73px + env(safe-area-inset-bottom,0px))}}
@media(prefers-reduced-motion:reduce){.pmb{transition:none!important}}
@media print{.pmb{display:none!important}}
/* Lucioles derrière le sapin de l'Avent : calque posé dans .adv-body, sur la case du sapin, au-dessus de l'image de décor
   et sous le dessin du sapin. Ajout pur : rien n'est retiré, rien ne capte les clics. */
.adv-body{position:relative}
.pm-luc{position:absolute;grid-column:1/2;grid-row:1/2;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.pm-luc i{position:absolute;top:0;left:var(--l);width:0;height:100%;animation:pmLucChute var(--t) linear var(--dl) infinite}
.pm-luc i::before{content:"";position:absolute;left:calc(var(--s)*-1.5);top:calc(var(--s)*-1.5);width:calc(var(--s)*3);height:calc(var(--s)*3);border-radius:50%;background:radial-gradient(circle,#FFFEF0 0 15%,#FFF39A 27%,rgba(255,232,120,.7) 42%,rgba(255,232,120,.22) 58%,rgba(255,232,120,0) 71%);animation:pmLucEclat var(--c) ease-in-out var(--dl) infinite}
@keyframes pmLucChute{0%{opacity:0;transform:translate3d(0,-2%,0)}9%,90%{opacity:1}25%{transform:translate3d(var(--x),21%,0)}50%{transform:translate3d(0,49%,0)}75%{transform:translate3d(calc(var(--x)*-1),77%,0)}100%{opacity:0;transform:translate3d(0,102%,0)}}
@keyframes pmLucEclat{0%,100%{opacity:.3;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}
@media(max-width:560px){.pm-luc i:nth-child(n+13){display:none}}
@media(prefers-reduced-motion:reduce){.pm-luc{display:none}}
/* Vinyle des chansons du sapin, en relief (surcharge d'index.html, qui n'est pas modifié) : le disque (i) tourne avec son
   étiquette au logo, la lumière et l'ombre restent fixes sur le porteur (.disc). Décor seul : ni le son ni la lecture ne changent. */
.ap-song .disc::before{content:"";position:absolute;inset:0;border-radius:50%;background:#07011C;transform:translate(1.5px,2.5px);box-shadow:3px 5px 8px rgba(20,2,63,.42)}
.ap-song .disc i{border:0;box-shadow:inset 0 0 0 1.5px #07011C,inset 0 0 0 3px rgba(255,255,255,.13),inset 0 0 12px rgba(0,0,0,.5);background:
radial-gradient(circle closest-side,#14023F 0 2%,rgba(20,2,63,.35) 2.2% 2.9%,transparent 3.1%),
url(img/menu-catalogue.webp) center/29% 29% no-repeat,
radial-gradient(circle closest-side,#FFFDF6 0 29%,#F6EFD9 31.6%,#26076D 32% 32.8%,#F1E7CC 33.2% 34.4%,#B9AD8C 34.8%,transparent 35.2%),
radial-gradient(circle closest-side,transparent 35%,#0A0126 35.4% 36.4%,#25115F 37% 40.4%,#0C022C 41%,transparent 41.4%),
radial-gradient(circle closest-side,transparent 55.2%,rgba(86,66,160,.55) 55.7% 56.5%,transparent 57%,transparent 69.2%,rgba(86,66,160,.5) 69.7% 70.4%,transparent 70.9%,transparent 83%,rgba(86,66,160,.5) 83.5% 84.2%,transparent 84.7%),
radial-gradient(circle closest-side,transparent 94.6%,#231160 95.2% 97.6%,#0A0126 98.6%),
repeating-radial-gradient(circle closest-side,#0D0232 0 1px,#1E0C55 1px 2px)}
.ap-song .disc i::after{display:none}
.ap-song .disc::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;background:
radial-gradient(circle closest-side,rgba(255,255,255,0) 96.4%,rgba(255,255,255,.5) 97.6%,rgba(255,255,255,0) 99%),
conic-gradient(from 0deg,rgba(255,255,255,0) 22deg,rgba(255,255,255,.1) 34deg,rgba(255,255,255,.34) 47deg,rgba(214,198,255,.16) 56deg,rgba(255,255,255,0) 74deg,rgba(255,255,255,0) 104deg,rgba(255,255,255,.07) 114deg,rgba(255,255,255,.5) 127deg,rgba(214,198,255,.22) 136deg,rgba(255,255,255,0) 152deg,rgba(255,255,255,0) 215deg,rgba(255,255,255,.3) 232deg,rgba(255,255,255,0) 250deg,rgba(255,255,255,0) 296deg,rgba(255,255,255,.36) 310deg,rgba(255,255,255,0) 326deg);
-webkit-mask:conic-gradient(from 0deg,#000 20deg 76deg,rgba(0,0,0,.45) 92deg,#000 104deg 154deg,transparent 172deg 205deg,#000 215deg 250deg,transparent 262deg 286deg,#000 296deg 326deg,transparent 340deg 8deg,#000 20deg),radial-gradient(circle closest-side,transparent 35.4%,#000 36.4% 99.2%,transparent 100%);-webkit-mask-composite:source-in;
mask:conic-gradient(from 0deg,#000 20deg 76deg,rgba(0,0,0,.45) 92deg,#000 104deg 154deg,transparent 172deg 205deg,#000 215deg 250deg,transparent 262deg 286deg,#000 296deg 326deg,transparent 340deg 8deg,#000 20deg),radial-gradient(circle closest-side,transparent 35.4%,#000 36.4% 99.2%,transparent 100%);mask-composite:intersect}
@media(prefers-reduced-motion:reduce){.ap-song.playing .disc i{animation:none}}
@media(prefers-reduced-motion:reduce){.pm-d,.pm-o{transition:none}.pm a.tourne .pm-j,.pm a.tourne .pm-o,.pm-s{animation:none}}`;
  document.head.appendChild(st);

  const nav = document.createElement("nav");
  nav.className = "pm";
  nav.setAttribute("aria-label", "Les pages du site");
  const bouton = p => '<a href="' + p.href + '" data-page="' + p.id + '"' + (p.tard && !q(p.sel) ? " hidden" : p.sel && !q(p.sel) ? ' class="att"' : "") + (p.ruban && attendu(p) ? ' data-ferme="1" aria-disabled="true"' : "") + '><span class="pm-d" style="--fond:' + p.fond + '">'
    + '<span class="pm-o"></span><span class="pm-j"><span class="pm-f' + (p.plein ? " plein" : "") + '"><img src="img/' + p.img + '" alt="" width="224" height="224" decoding="async">' + (p.plein ? "" : PLUS[p.id]) + "</span>" + TRANCHE
    + '<span class="pm-v" style="--fond:' + p.fond + '">' + DOS[p.id] + "</span></span>" + (p.ruban && attendu(p) ? '<span class="pm-r"></span>' : "") + "</span><b>" + p.t + "</b><small>" + p.s + "</small>" + (attendu(p) ? '<em class="pm-s">' + (p.pancarte || "Bientôt disponible") + (p.bientot ? "<i>" + p.bientot + "</i>" : "") + "</em>" : "") + (signale(p) ? '<em class="pm-go">' + appel(p) + ' <i aria-hidden="true">➜</i></em>' : "") + "</a>";
  nav.innerHTML = PAGES.filter(p => !p.haut).map(bouton).join("");
  ancre.insertAdjacentElement("afterend", nav);
  const haut = document.createElement("nav");
  haut.className = "pm pm-haut";
  haut.setAttribute("aria-label", "Votre fiche de joueur");
  haut.innerHTML = PAGES.filter(p => p.haut).map(bouton).join("");
  const titre = q(".hero h1");
  if (titre) titre.insertAdjacentElement("afterend", haut);
  haut.querySelectorAll("a").forEach(a => { if (a.querySelector(".pm-go")) a.classList.add("pm-flash"); });
  // Fiche déjà créée (avatar mémorisé par enigme.js) : plus besoin de guider.
  const eteindre = () => { try { const i = window.PharmacoAcces && window.PharmacoAcces.identite(); if (i && i.avatar) haut.querySelectorAll(".pm-flash").forEach(a => { a.classList.remove("pm-flash"); const g = a.querySelector(".pm-go"); if (g) g.remove(); }); } catch (e) {} };
  [800, 3000].forEach(t => setTimeout(eteindre, t)); window.addEventListener("hashchange", () => setTimeout(eteindre, 300)); window.addEventListener("pharmaco-joueur", eteindre);
  // Poste partagé : sous la pastille, le joueur mémorisé et un raccourci pour le faire oublier. La page se recharge, chaque
  // module repart alors sans joueur (les Pharmacogames redemandent le nom, le sapin son avatar).
  const qui = document.createElement("button");
  qui.type = "button"; qui.className = "pm-qui"; qui.hidden = true;
  qui.innerHTML = '<span class="pm-qn"></span><span class="pm-qd"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 0-13.7-5.6L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 12a8 8 0 0 0 13.7 5.6L20 15.5"/><path d="M20 20v-4.5h-4.5"/></svg>Déconnexion</span>';
  haut.appendChild(qui);
  // Téléphone et tablette : le pseudo s'affiche sous le jeton, dans un bouton qui déplie « Déconnexion » (et « Tableau de bord »,
  // posé par stats.js juste après .pm-qui). Sur ordinateur ce bouton n'est pas affiché, le pseudo reste dans .pm-qui.
  const nom = document.createElement("button");
  nom.type = "button"; nom.className = "pm-nom"; nom.hidden = true; nom.setAttribute("aria-expanded", "false");
  nom.innerHTML = '<span></span><svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>';
  haut.insertBefore(nom, qui);
  // « Ma brigade » et « Ma fiche » : les deux boutons des Pharmacogames (#egBrigade, #egAvatar) restent dans la page, ces
  // étiquettes les actionnent ; elles ne se montrent qu'au joueur qui a sa fiche (et une brigade pour la première).
  const out = document.createElement("div");
  out.className = "pm-out"; out.hidden = true;
  out.innerHTML = '<button type="button" class="pm-ob" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pmOb1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9B7BE8"/><stop offset=".55" stop-color="#5B2FC4"/><stop offset="1" stop-color="#2E0F86"/></linearGradient><linearGradient id="pmOb2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3A6"/><stop offset="1" stop-color="#E0A92B"/></linearGradient></defs><path d="M12 1.6l8.6 2.2v7.6c0 5.300-3.700 8.900-8.600 11-4.900-2.100-8.600-5.700-8.600-11V3.800z" fill="url(#pmOb2)" stroke="#26076D" stroke-width="1.300" stroke-linejoin="round"/><path d="M12 4.300l6 1.600v5.600c0 3.900-2.600 6.600-6 8.300-3.400-1.700-6-4.400-6-8.300V5.900z" fill="url(#pmOb1)"/><path d="M12 4.300l6 1.600v5.600c0 3.900-2.600 6.600-6 8.300z" fill="#1B0660" opacity=".28"/><path d="M7.300 6.600L12 5.400v2.200L7.300 8.900z" fill="#fff" opacity=".35"/><path d="M12 7.600l1.300 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z" fill="url(#pmOb2)" stroke="#26076D" stroke-width=".7" stroke-linejoin="round"/></svg>Ma brigade</button>'
    + '<button type="button" class="pm-of" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pmOf1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE98A"/><stop offset=".5" stop-color="#F2B92E"/><stop offset="1" stop-color="#C77F12"/></linearGradient></defs><g transform="rotate(45 12 12)" stroke="#26076D" stroke-width="1.200" stroke-linejoin="round"><rect x="8.700" y="-.5" width="6.600" height="3.600" rx="1.300" fill="#F08BA9"/><rect x="8.700" y="3.100" width="6.600" height="2.400" fill="#C9CED8"/><rect x="8.700" y="5.500" width="6.600" height="11.500" fill="url(#pmOf1)"/><path d="M8.700 17h6.600L12 24z" fill="#F6DDB5"/><path d="M10.800 21.400h2.400L12 24z" fill="#26076D"/><path d="M10.900 5.500v11.500" stroke="#fff" stroke-width=".9" opacity=".6"/><path d="M13.300 5.500v11.500" stroke="#8A5206" stroke-width=".7" opacity=".5"/></g></svg>Ma fiche</button>';
  haut.appendChild(out);
  const [oBrig, oFiche] = out.children;
  const outil = id => {
    plier(false);
    if (location.hash !== "#pharmacogames") location.hash = "#pharmacogames";
    let n = 0; const t = setInterval(() => { const b = document.querySelector(id); if (b && !b.hidden) { clearInterval(t); b.click(); } else if (++n > 40) clearInterval(t); }, 150);
  };
  oBrig.addEventListener("click", () => outil("#egBrigade")); oFiche.addEventListener("click", () => outil("#egAvatar"));
  // La brigade se lit dans l'identité mémorisée tant que les Pharmacogames n'ont pas chargé le joueur (leurs deux boutons
  // existent alors, encore masqués) ; ensuite leur bouton « Ma brigade » fait foi, et ses changements sont suivis (suivi).
  let suivi = null;
  const outils = i => {
    const a = document.querySelector("#egAvatar"), b = document.querySelector("#egBrigade"), fiche = !!(i && i.avatar);
    let restreint = document.documentElement.classList.contains("pg-groupe"); // groupe restreint (classe posée par enigme.js) : pas de brigade
    try { if (window.PharmacoGroupe && window.PharmacoGroupe.affiche && window.PharmacoGroupe.affiche() === "restreint") restreint = true; } catch (e) {} // fiche des deux groupes
    const brig = fiche && (a && b && !a.hidden ? !b.hidden : i.brigade !== undefined && !restreint);
    if (!suivi && a && b) { suivi = new MutationObserver(() => { let j = null; try { j = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) {} outils(j); }); [a, b].forEach(x => suivi.observe(x, { attributes: true, attributeFilter: ["hidden"] })); }
    oFiche.hidden = !fiche; oBrig.hidden = !brig; out.hidden = !fiche; haut.classList.toggle("pm-avec", fiche);
    document.documentElement.classList.toggle("pm-o-f", fiche); document.documentElement.classList.toggle("pm-o-b", brig);
  };
  const plier = o => { haut.classList.toggle("pm-ouv", o); nom.setAttribute("aria-expanded", String(o)); };
  nom.addEventListener("click", () => plier(!haut.classList.contains("pm-ouv")));
  document.addEventListener("click", e => { if (haut.classList.contains("pm-ouv") && !haut.contains(e.target)) plier(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && haut.classList.contains("pm-ouv")) { plier(false); if (haut.contains(document.activeElement)) nom.focus(); } });
  // Joueur connecté : son meeple remplace le dessin de la pastille (l'image d'origine revient à la déconnexion).
  let vu = "";
  const portrait = i => {
    const f = haut.querySelector(".pm-f"), cle = i && i.avatar ? JSON.stringify([i.avatar, i.brigade]) : "";
    if (!f || cle === vu) return;
    vu = cle;
    const retirer = () => { const m = f.querySelector(".pm-moi"); if (m) m.remove(); f.classList.remove("moi"); };
    if (!cle) return retirer();
    try { window.PharmacoAcces.dessin(i.avatar, i.brigade).then(svg => { if (vu !== cle) return; retirer(); f.insertAdjacentHTML("beforeend", '<span class="pm-moi">' + svg + "</span>"); f.classList.add("moi"); }).catch(() => { vu = ""; }); } catch (e) { vu = ""; }
  };
  // Disposition serrée (.pm-co, téléphone et tablette) : seulement pour un joueur dont l'appel « Créez votre profil » est éteint.
  // Tant que l'appel reste dans le lien (joueur connecté sans fiche), la rangée ordinaire le garde lisible avec le pseudo.
  const joueur = () => {
    let i = null; try { i = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) {}
    eteindre();
    const serre = !!i && !haut.querySelector(".pm-go"), lien = haut.querySelector("a");
    qui.hidden = !i; nom.hidden = !serre; haut.classList.toggle("pm-co", serre);
    if (!serre) plier(false); else { nom.firstChild.textContent = i.pseudo; nom.setAttribute("aria-label", i.pseudo + " : afficher ou masquer votre brigade, votre fiche et la déconnexion"); }
    if (lien) { if (serre) lien.setAttribute("aria-label", "Pharmacomeeple : votre fiche et votre brigade"); else lien.removeAttribute("aria-label"); }
    if (i) { qui.querySelector(".pm-qn").textContent = i.pseudo; qui.setAttribute("aria-label", "Vous jouez en tant que " + i.pseudo + " : déconnexion"); }
    portrait(i); outils(i);
  };
  qui.addEventListener("click", () => { try { window.PharmacoAcces.oublier(); } catch (e) {} location.reload(); });
  window.addEventListener("pharmaco-joueur", () => { joueur(); repere(); }); [800, 3000].forEach(t => setTimeout(() => { joueur(); repere(); }, t));
  // Lucioles derrière le sapin : vingt points lumineux qui tombent en clignotant (douze sur téléphone, aucun en mouvement réduit).
  const arbre = q("#avent .adv-body > #avTree");
  if (arbre) {
    const al = (a, b) => a + Math.random() * (b - a);
    let h = "";
    for (let i = 0; i < 20; i++) h += '<i style="--l:' + (2 + (i * 37 % 20) * 4.8 + al(0, 3)).toFixed(1) + "%;--s:" + al(5, 9.5).toFixed(1) + "px;--t:" + al(11, 20).toFixed(1) + "s;--c:" + al(1.6, 3.4).toFixed(1) + "s;--dl:-" + al(0, 20).toFixed(1) + "s;--x:" + al(-22, 22).toFixed(0) + 'px"></i>';
    arbre.insertAdjacentHTML("afterend", '<div class="pm-luc" aria-hidden="true">' + h + "</div>");
  }
  const liens = [...nav.querySelectorAll("a"), ...haut.querySelectorAll("a")];
  // Barre du bas : chaque pièce actionne celle de l'en-tête, qui garde seule les règles de navigation (recalage, enquête, catalogue).
  const COURT = { catalogue: "Catalogue", sapin: "Sapin", pharmacogames: "Games", enquete: "Enquête", arcade: "Arcade", vote: "Palmarès" };
  const bas = document.createElement("nav");
  bas.className = "pmb";
  bas.setAttribute("aria-label", "Les pages du site, en bas de l'écran");
  bas.innerHTML = PAGES.filter(p => !p.haut).map(p => '<a href="' + p.href + '" data-page="' + p.id + '" aria-label="' + p.t.replace(/\u00AD/g, "") + '"><span class="pmb-d"><img src="img/' + p.img + '" alt="" width="32" height="32" decoding="async">' + PLUS[p.id] + "</span><span>" + COURT[p.id] + "</span></a>").join("");
  document.body.appendChild(bas);
  const liensB = [...bas.querySelectorAll("a")], jumeau = a => nav.querySelector('a[data-page="' + a.dataset.page + '"]');
  bas.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); jumeau(a).click();
  });
  const accorder = () => liensB.forEach(a => { const j = jumeau(a); a.hidden = j.hidden || j.classList.contains("att") || Boolean(j.dataset.ferme); });
  new MutationObserver(accorder).observe(nav, { subtree: true, attributes: true, attributeFilter: ["hidden", "class", "data-ferme"] });
  accorder();
  // Pendant et après une saisie, la barre reste effacée : le champ perd le focus au toucher du bouton de validation, qu'elle couvrirait.
  // Elle ne revient qu'au changement de page, ou quand la page défile de nouveau, 600 ms au moins après la saisie (fermeture du clavier comprise).
  const SAISIE = "input:not([type=radio],[type=checkbox],[type=range]),textarea", doc = document.documentElement;
  let repos = 0, y0 = null;
  document.addEventListener("focusin", e => { if (!e.target.matches(SAISIE)) return; clearTimeout(repos); y0 = null; doc.classList.add("pmb-saisie"); });
  document.addEventListener("focusout", e => { if (!e.target.matches(SAISIE)) return; clearTimeout(repos); repos = setTimeout(() => { y0 = scrollY; }, 600); });
  const rendre = () => { clearTimeout(repos); y0 = null; doc.classList.remove("pmb-saisie"); };
  window.addEventListener("scroll", () => { if (y0 !== null && Math.abs(scrollY - y0) > 40) rendre(); }, { passive: true });
  window.addEventListener("hashchange", rendre);
  if (window.IntersectionObserver) new IntersectionObserver(L => { const x = L[L.length - 1]; document.documentElement.classList.toggle("pmb-on", !x.isIntersecting && x.boundingClientRect.bottom <= 0); }).observe(nav);

  const page = () => (location.hash === "#sapin" ? "sapin" : location.hash === "#vote" ? "vote" : location.hash === "#arcade" && q("#arcade") ? "arcade" : location.hash === "#pharmacomeeple" ? "pharmacomeeple" : location.hash === "#enquete" ? "enquete" : location.hash === "#pharmacogames" || location.hash === "#enigme" ? "pharmacogames" : "catalogue");
  const TITRE = document.title;
  function repere() {
    let ici = page();
    // Sans joueur connecté, à l'arrivée sur l'accueil, aucune pièce n'est entourée (demande du pharmacien, 10 décembre).
    if (ici === "catalogue") { let i = null; try { i = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) {} if (!i) ici = ""; }
    liens.concat(liensB).forEach(a => { if (a.dataset.page === ici) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    // Lecteurs d'écran : titre d'onglet propre à la page, et zone principale posée sur la section affichée (le catalogue a son « main »).
    const P = PAGES.find(p => p.id === page());
    document.title = (P.id === "catalogue" ? "" : P.t.replace(/\u00AD/g, "") + " · ") + TITRE;
    ["#avent", "#pharmacogames", "#arcade", "#vote"].forEach(s => { const e = q(s); if (e) { if (s === P.sel) e.setAttribute("role", "main"); else e.removeAttribute("role"); } });
  }
  // Le bouton du catalogue ramène aux fiches, pas seulement en haut de page.
  nav.addEventListener("click", e => {
    const a = e.target.closest('a[data-page="catalogue"]');
    if (!a || e.defaultPrevented) return;
    setTimeout(() => { const c = q(".bar") || q("main"); if (c && !c.hidden) c.scrollIntoView({ block: "start" }); }, 0);
  });
  // Le jeton fait un tour sur lui-même au survol de la souris et au clic. Rien ne bouge si l'animation est réduite.
  const calme = window.matchMedia("(prefers-reduced-motion:reduce)");
  const tourner = a => { if (a && !calme.matches && !a.hidden && !a.classList.contains("att")) a.classList.add("tourne"); };
  [nav, haut].forEach(n => n.addEventListener("animationend", e => { if (e.animationName === "pmTour") e.target.closest("a").classList.remove("tourne"); }));
  let attente = 0;
  liens.forEach(a => {
    a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") tourner(a); });
    a.addEventListener("click", e => {
      tourner(a);
      if (a.dataset.ferme) return e.preventDefault(); // page sous rubalise : le jeton tourne, rien d'autre
      // Déjà sur cette page (adresse inchangée) : aucun « hashchange » ne partirait, on le donne pour que la page se recale sur sa zone.
      if ((calme.matches || e.detail === 0) && !e.defaultPrevented && a.getAttribute("href") === location.hash) setTimeout(() => window.dispatchEvent(new Event("hashchange")), 0);
      // Clic ou toucher simple : la page attend que le jeton montre son dos, sinon elle défile et l'emporte hors de l'écran.
      // Pas d'attente au clavier (detail à 0), avec une touche de modification (nouvel onglet), ni en animation réduite.
      if (calme.matches || e.detail === 0 || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      clearTimeout(attente);
      attente = setTimeout(() => a.click(), 800);
    });
  });
  // Pièce « Enquête » : une fois la page des Pharmacogames affichée, on descend jusqu'au bloc de l'enquête dès qu'il est dessiné
  // (il n'existe que pour un joueur identifié, à partir de l'amorce). Sans lui, on reste en haut de la page. Le joueur qui
  // touche l'écran, la molette ou le clavier entre-temps garde la main : on n'insiste pas.
  let visee = 0;
  const lacher = () => { clearInterval(visee); visee = 0; };
  ["wheel", "touchstart", "keydown"].forEach(t => window.addEventListener(t, e => { if (visee && e.isTrusted) lacher(); }, { passive: true }));
  PAGES.filter(p => p.vers).forEach(p => {
    const a = liens.find(l => l.dataset.page === p.id);
    if (a) a.addEventListener("click", e => {
      if (e.defaultPrevented) return; // premier temps du clic : le jeton tourne, la navigation suit
      lacher();
      let n = 0;
      visee = setInterval(() => {
        const c = q(p.vers);
        if (location.hash !== p.href || ++n > 30) return lacher();
        if (c && !c.hidden && c.offsetHeight > 40) { lacher(); c.scrollIntoView({ block: "start", behavior: calme.matches ? "auto" : "smooth" }); }
      }, 200);
    });
  });
  // Les pages du vote et du concours arrivent après la réponse du serveur : leur bouton se montre à ce moment-là.
  const montrer = () => PAGES.forEach(p => { if (p.sel && q(p.sel)) { const a = liens.find(l => l.dataset.page === p.id); if (a) { a.classList.remove("att"); a.hidden = false; if (p.haut) haut.hidden = false; } } });
  const arrivee = () => { montrer(); repere(); };
  const obs = new MutationObserver(arrivee);
  obs.observe(document.body, { childList: true });
  // Serveur muet : on retire les boutons restés en attente plutôt que de laisser deux places vides.
  setTimeout(() => { liens.forEach(a => { if (a.classList.contains("att")) { a.hidden = true; if (haut.contains(a)) haut.hidden = true; } }); }, 6000);
  window.addEventListener("hashchange", repere);
  repere();
  // Arrivée au sapin : ce qui se pose ou s'en va au-dessus (rappel, bandeau de vote) décale la page. Pendant quatre secondes elle est
  // recalée sur le haut du sapin, tant que rien d'autre ne l'a fait défiler : ni le joueur, ni un lien vers une goutte.
  let calage = 0;
  const lacherC = () => { clearInterval(calage); calage = 0; };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(t => window.addEventListener(t, e => { if (e.isTrusted) lacherC(); }, { passive: true }));
  const caler = () => {
    lacherC();
    const s = q("#avent"); if (location.hash !== "#sapin" || !s) return;
    let y = null, avant = -1, pose = 0, n = 0;
    calage = setInterval(() => {
      if (location.hash !== "#sapin" || ++n > 40) return lacherC();
      if (scrollY !== avant) { avant = scrollY; pose = 0; return; } if (++pose < 2) return; // défilement en cours (il est progressif) : on attend qu'il se pose
      const h = Math.round(s.getBoundingClientRect().top);
      if (Math.abs(h) <= 2) { y = scrollY; return; }
      if (y === null) { if (Math.abs(h) > 240) return; } // pas encore partie, ou menée exprès vers une goutte
      else if (Math.abs(scrollY - y) > 2) return lacherC();
      s.scrollIntoView({ block: "start", behavior: "instant" });
    }, 100);
  };
  window.addEventListener("hashchange", caler); caler();
})();

/* Veille des animations (demande du pharmacien, 24 décembre : site qui rame). Mesuré : les animations en boucle de
   l'en-tête, de la bannière de Noël, du sapin et du calendrier occupaient le navigateur même sorties de l'écran. Un bloc
   de la liste qui n'est plus à l'écran reçoit la classe pm-veille, qui met ses animations en pause ; elles reprennent où
   elles en étaient dès qu'il revient. Rien n'est arrêté à l'écran. Un bloc qui porte un jeu ou un plein écran ne va pas
   dans cette liste. ?veille=non coupe tout. */
(() => {
  if (/[?&]veille=non\b/.test(location.search) || !("IntersectionObserver" in window)) return;
  const BLOCS = ".hero,.nl-guir,#avTree,.pm-luc,.eg-neige,#egGrid,.pc,#vkBloc,.vk-une,.rp";
  const st = document.createElement("style");
  st.textContent = ".pm-veille,.pm-veille *,.pm-veille *::before,.pm-veille *::after{animation-play-state:paused!important}";
  document.head.appendChild(st);
  const vus = new WeakSet();
  const io = new IntersectionObserver(L => L.forEach(e => e.target.classList.toggle("pm-veille", !e.isIntersecting)), { rootMargin: "120px 0px" });
  const guetter = () => document.querySelectorAll(BLOCS).forEach(el => { if (!vus.has(el)) { vus.add(el); io.observe(el); } });
  guetter(); setInterval(guetter, 2500);
})();
