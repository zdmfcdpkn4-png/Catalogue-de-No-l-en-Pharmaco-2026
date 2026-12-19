/* L'enquête des brigades, dans la page des Pharmacogames. Chargé à la demande par enigme.js.
   Le serveur (api/enigme.js) décide de tout et envoie tout : titre, étapes d'amorce, fiches, énoncés, propositions,
   révélations, points. Ce fichier ne contient ni titre, ni nom de fiche, ni énigme, ni réponse : le dépôt est public
   et la surprise doit tenir. Il dessine le champ `enquete` de l'état reçu et renvoie la réponse du joueur par la
   fonction `envoyer` que lui donne enigme.js.
   Règle : chaque membre dépose une seule réponse par énigme, définitive (la page avertit et demande une validation).
   Rien ne dit si elle est juste. À la clôture de l'énigme, la réponse majoritaire de la brigade est retenue : si elle
   est juste, l'énigme est acquise (`resolue`) ; fausse, pas de point ; à égalité, la réponse déposée la première l'emporte. La révélation sort dans tous les cas.
   Amorce : le champ `amorces` ne porte que les étapes acquises au joueur ([{n, titre, texte, fiche}]). Tant qu'il est
   vide, le bloc ne montre rien. Étape 1 seule : le message seul. Le titre attend une étape n >= 2 ; la fiche de suivi
   et les énigmes attendent une étape marquée `fiche`. Sans champ `amorces`, tout s'affiche.
   Fiche de suivi : `fiches` ([{id, cat, nom}], cat étant le libellé de la colonne), cochée d'après le champ `elimine`
   des énigmes closes. Quand les fiches portent `vue` (jour de décembre où la carte paraît dans le sapin), la fiche de
   suivi devient l'album de la brigade : une vignette par fiche, de face (img/enquete/vignettes/<id>.webp) dès que le
   jour courant atteint `vue`, de dos (img/enquete/vignettes/dos.webp) avant ; sans image, un pavé de repli. Une carte
   parue s'ouvre en grand au toucher (img/enquete/<id>.webp), un second toucher la double. Carte éliminée : tampon
   « Hors de cause » sur la vignette et en grand, nom lisible avec la mention en dessous. Cartes révélation : chaque
   révélation acquise à la brigade (énigme close avec `revelation`) se range dans l'album, section « Cartes révélation »,
   sur le modèle img/enquete/carte-revelation.webp (vignette dans vignettes/), et s'ouvre en grand comme les autres, son
   texte repris lisiblement sous la carte. En grand, deux flèches (ou les flèches du clavier) feuillettent toutes les
   cartes reçues, fiches puis révélations. Carte de l'affaire : une carte unique en tête de l'album, dessinée en CSS,
   qui rappelle ce que la brigade cherche. Elle ne montre que ce que le serveur a déjà livré au joueur : le titre et le
   champ `affaire` (texte court) s'il existe, sinon le texte de la première étape d'amorce qui dévoile l'affaire (n >= 2).
   Elle s'ouvre en grand et se feuillette comme les autres, en premier. Animations, une fois par
   appareil (localStorage) : arrivée des cartes reçues à la première vue du classeur, coup de tampon sur une carte
   nouvellement éliminée ; aucune avec prefers-reduced-motion. Le jour courant vient de
   `enquete.jour`, sinon de l'option `jour()`, sinon du jour de la dernière énigme ouverte ou close.
   Mode individuel (`enquete.solo`, groupe restreint) : chaque joueur est sa propre équipe. La page ne parle alors ni de
   brigade, ni de majorité, ni de concertation : formules à la deuxième personne, primes « au premier joueur juste », pas de
   classement des brigades, pas de décompte des tampons (ce sont les siens). La notice en BD reste montrée telle quelle,
   avec ses mots de brigade (décision du pharmacien, 30 novembre). Rien ne change hors de ce mode.
   Dé d'aide : `de` (1 à 6) sur une énigme, le même pour toute la brigade ; à 3 ou plus, `aide: {forme, texte, cle}`.
   Formes : clair, miroir (retourné ici par CSS), envers, morse (table repliable), decalage (`cle` rangs) ; toute autre
   forme s'affiche telle quelle.
   Énigme `libre` : sa révélation est un texte d'ambiance, sans étiquette « Indice » et hors du carnet d'indices.
   Notice : une BD en six cases (img/notice-enquete-1.svg à 6) en tête du bloc, dès que la fiche de suivi est acquise,
   dans un volet aux classes de la notice des Pharmacogames (`.eg-notice`, `.eg-bd`, stylées par enigme.js). Le volet est
   déplié à chaque ouverture du bloc et aucun script ne le replie : seul le joueur le fait, et son choix tient tant que
   le bloc reste affiché. Ses textes disent la règle du jeu, jamais le contenu de l'enquête.
   Générique (audio/generique-enquete.mp3) : à la dernière image du film d'ouverture ou du film de clôture, un mini-lecteur
   flottant en bas de l'écran lance la chanson (lecture, pause, fermer). Le fichier n'est demandé qu'à ce moment-là. Si le
   navigateur refuse la lecture, le lecteur s'affiche quand même, son bouton de lecture mis en avant. À cette dernière
   image le film quitte le plein écran, pour que le lecteur se voie ; la chanson finie, le lecteur se ferme seul. Il reste en place
   quand le joueur ferme le film ou change de page ; il se met en pause et s'efface pendant une partie ou une question au
   chrono (repérées dans la page : `#egTime`, `.eg-ill.jeu`), puis revient, en pause. La musique d'ambiance se tait tant
   qu'il joue. Un film interrompu avant la fin ne déclenche rien ; sans la chanson, rien ne change. Un seul lecteur par page.
   Révélation décalée : à la clôture, sans `revelation` mais avec `attente` (date), la page annonce « Révélation le … ».

   window.PharmacoEnquete.monter(element, {
     envoyer(k, reponse) : promesse de { status, j } (la réponse du serveur à l'action "enquete"),
     peutRepondre()      : vrai si le joueur a sa fiche et sa brigade,
     identifier()        : appelée quand un joueur sans fiche veut répondre (facultatif),
     brigade(b)          : nom affiché de la brigade b (facultatif),
     mienne()            : numéro de la brigade du joueur (facultatif),
     jour()              : jour courant de décembre, pour l'album (facultatif),
   }) rend { maj(enquete) } : à appeler à chaque nouvel état reçu du serveur. */
(() => {
  const h = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fr = s => h(s).replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");
  const nl = s => fr(s).replace(/\r?\n/g, "<br>");
  const pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  // Points du dé (cases d'une grille 3 x 3, de 0 à 8) et alphabet Morse : rien ici ne vient de l'enquête.
  const POINTS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const NIVEAU = ["", "pas d'aide cette fois", "pas d'aide cette fois", "aide légère", "aide légère", "aide forte", "aide forte"];
  const MORSE = "A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.".split(" ");

  const REFUS = {
    scellee: "Cette énigme est encore sous scellé.",
    close: "Cette énigme est close : les réponses ne sont plus reçues.",
    profil: "Il faut une fiche d'identification et une brigade pour répondre.",
    deja: "Votre réponse est déjà déposée : une seule par membre et par énigme.",
    reponse: "Réponse illisible : choisissez une proposition ou écrivez votre réponse.",
    code: "Code d'équipe refusé.",
  };

  const CASES = [
    "Case 1, Le mystère. Trois cartes, un personnage, un lieu et un objet, sous une loupe : « Six personnages, six lieux, six objets… et un seul trio coupable. À la brigade de le démasquer ! »",
    "Case 2, L'album. Des cartes vont du sapin à l'album orange de la brigade : « Les cartes tombent du sapin et se rangent dans l'album de la brigade. Ouvrez l'œil. »",
    "Case 3, L'énigme du jour. Le flacon glisse son bulletin dans une urne, à côté d'une carte énigme : « Du 4 au 24, une énigme par jour. Je réponds dans le classeur : une seule fois, c'est définitif. »",
    "Case 4, La majorité. Trois jours au calendrier, trois membres de la brigade dont deux d'accord : « Trois jours pour répondre. À la clôture, la réponse majoritaire de la brigade l'emporte. »",
    "Case 5, Révélation. Une carte tamponnée « Hors de cause » et une horloge marquée « +1 jour » : « Juste : une carte hors de cause ou un indice, dès la clôture. Faux : la révélation arrive un jour après. »",
    "Case 6, Le 25, on accuse. Le flacon désigne trois cartes face cachée : « On désigne le coupable, le lieu et l'objet. Et qui sait bien observer trouvera plus encore… »",
  ];
  const NOTICE = '<summary>Notice de l\'enquête : à lire avant d\'ouvrir l\'album</summary><p class="eg-bd-aide" id="enqBdAide">Mode d\'emploi en six cases : faites glisser.</p>'
    + '<div class="eg-bd" role="region" aria-labelledby="enqBdAide" tabindex="0">' + CASES.map((a, i) => '<img src="img/notice-enquete-' + (i + 1) + '.svg" alt="' + h(a) + '" width="400" height="300" loading="lazy">').join("") + "</div>";

  // Icônes des sections (refonte du 9 décembre) : traits sombres, posés sur une pastille à la couleur de la section.
  const ico = d => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230A2B2E' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E${d}%3C/svg%3E")`;
  const ICO = {
    loupe: ico("%3Ccircle cx='10.5' cy='10.5' r='6'/%3E%3Cpath d='M15 15l5.5 5.5'/%3E"),
    cadenas: ico("%3Crect x='5' y='10.5' width='14' height='10' rx='2'/%3E%3Cpath d='M8 10.5V8a4 4 0 0 1 8 0v2.5'/%3E"),
    cartes: ico("%3Crect x='4' y='6' width='10' height='14' rx='2'/%3E%3Cpath d='M9 3.5h9a2 2 0 0 1 2 2V17'/%3E"),
    ampoule: ico("%3Cpath d='M9.5 17h5M10.5 20.5h3M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3.5z'/%3E"),
    archive: ico("%3Crect x='3.5' y='4.5' width='17' height='5' rx='1'/%3E%3Cpath d='M5 9.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M10 13.5h4'/%3E"),
    coupe: ico("%3Cpath d='M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7'/%3E"),
    dossier: ico("%3Cpath d='M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z'/%3E"),
    etoile: ico("%3Cpath d='M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z'/%3E"),
    medaille: ico("%3Ccircle cx='12' cy='15' r='5'/%3E%3Cpath d='M7.5 3.5l4.5 6.5 4.5-6.5'/%3E"),
  };
  const CSS = `
.enq{--eq-fond:#0F3D40;--eq-fonce:#0A2B2E;--eq-laiton:#C9A24B;--eq-clair:#F4E9CF;--eq-encre:#16302F;--eq-ok:#2E7D5B;--eq-ko:#A8472F;
  position:relative;margin-top:58px;padding:22px 16px 16px;border:3px solid var(--eq-laiton);border-radius:4px 16px 16px 16px;color:var(--eq-clair);text-align:left;
  background:linear-gradient(180deg,rgba(0,0,0,.26) 0,rgba(0,0,0,.1) 22px,rgba(0,0,0,0) 46px),radial-gradient(120% 60% at 50% 0,rgba(255,255,255,.09),rgba(255,255,255,0) 60%),linear-gradient(100deg,rgba(255,255,255,.05),rgba(255,255,255,0) 30%,rgba(0,0,0,.12)),var(--eq-fond);box-shadow:inset 0 0 0 5px var(--eq-fond),inset 0 0 0 6.5px rgba(201,162,75,.5),inset 0 2px 0 5px rgba(255,255,255,.05),2px 2px 0 #E9DCB8,3px 3px 0 #B9A77C,5px 5px 0 #F1E6C8,6px 6px 0 #B9A77C,10px 10px 0 #082022,14px 20px 24px rgba(0,0,0,.42)}
/* Le classeur de l'enquête (demande du pharmacien, 9 décembre) : onglet d'intercalaire au-dessus du bord, anneaux en haut à droite. */
.enq::before{content:"Classeur d'enquête";position:absolute;left:-3px;bottom:100%;padding:7px 16px 5px;border:3px solid var(--eq-laiton);border-bottom:0;border-radius:12px 12px 0 0;background:linear-gradient(180deg,#EBD79B 0,#D2AE58 34%,#C09A45 78%,#9C7A30 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.55),inset 0 -5px 6px -3px rgba(0,0,0,.35),3px -1px 0 #8A6A2A,6px 2px 8px rgba(0,0,0,.28);text-shadow:0 1px 0 rgba(255,255,255,.4);color:var(--eq-fonce);font:800 .86rem/1.1 var(--display,inherit);letter-spacing:.05em;text-transform:uppercase}
/* Reliure (demande du pharmacien, 19 décembre) : trois anneaux de métal dessinés en volume, chacun sortant de son œillet de laiton et passant par-dessus le bord. */
.enq::after{content:"";position:absolute;top:-25px;right:20px;width:108px;height:48px;pointer-events:none;filter:drop-shadow(2px 3px 2px rgba(0,0,0,.35));background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 46'%3E%3Cdefs%3E%3ClinearGradient id='m' x1='0' x2='1'%3E%3Cstop offset='0' stop-color='%236F7888'/%3E%3Cstop offset='.22' stop-color='%23F7F9FC'/%3E%3Cstop offset='.5' stop-color='%23AEB6C4'/%3E%3Cstop offset='.78' stop-color='%23E9EDF3'/%3E%3Cstop offset='1' stop-color='%2359616F'/%3E%3C/linearGradient%3E%3CradialGradient id='t' cx='.5' cy='.35' r='.7'%3E%3Cstop offset='0' stop-color='%23010808'/%3E%3Cstop offset='1' stop-color='%230B2A2C'/%3E%3C/radialGradient%3E%3CclipPath id='c'%3E%3Cpath d='M0 0h34v36.5H0z'/%3E%3C/clipPath%3E%3C/defs%3E%3Cellipse cx='17' cy='37' rx='7.6' ry='4.6' fill='%23C9A24B'/%3E%3Cellipse cx='17' cy='37' rx='6.2' ry='3.5' fill='url(%23t)'/%3E%3Cg clip-path='url(%23c)' fill='none'%3E%3Cellipse cx='19.5' cy='23' rx='6.6' ry='15.5' stroke='%23041617' stroke-opacity='.4' stroke-width='5'/%3E%3Cellipse cx='17' cy='21' rx='6.6' ry='15.5' stroke='%231B2530' stroke-width='6.4'/%3E%3Cellipse cx='17' cy='21' rx='6.6' ry='15.5' stroke='url(%23m)' stroke-width='4.8'/%3E%3Cpath d='M12.2 9.5c1-2.6 2.6-4.1 4.4-4.3' stroke='%23fff' stroke-width='1.3' stroke-linecap='round' stroke-opacity='.9'/%3E%3Cpath d='M9.6 17v9' stroke='%23fff' stroke-width='1' stroke-linecap='round' stroke-opacity='.75'/%3E%3C/g%3E%3C/svg%3E") 0 0/36px 48px repeat-x}
.enq *{box-sizing:border-box}
.enq>.eg-notice{margin:0 0 14px}
.enq-film,.enq-ouv,.enq-mus{margin-top:12px}.enq-film video,.enq-ouv video{display:block;width:100%;max-width:420px;margin:0 auto;border-radius:12px;background:#000}
.enq h3{margin:0;font-weight:800;font-size:1.3rem;line-height:1.15;color:var(--eq-laiton)}
.enq h4{margin:0 0 8px;font-weight:800;font-size:1rem;color:var(--eq-laiton)}
.enq-fic{display:inline-block;margin:6px 0 0;padding:2px 8px;border:1.5px solid var(--eq-laiton);border-radius:99px;font-size:.72rem;letter-spacing:.06em;text-transform:uppercase}
.enq-crime{margin:10px 0 0;line-height:1.45}
.enq-pts{margin:10px 0 0;font-weight:700}
.enq-sec{margin-top:16px;padding:12px;border-radius:12px;background:var(--eq-fonce)}
.enq-l{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.enq-e{padding:12px;border-radius:10px;background:var(--eq-clair);color:var(--eq-encre)}
.enq-e h5{margin:0;font-size:.95rem;font-weight:800}
.enq-e h5 small{display:block;font-weight:600;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase;opacity:.75}
.enq-e p{margin:8px 0 0;line-height:1.45}
.enq-o{display:grid;gap:6px;margin:10px 0 0;padding:0;border:0}
.enq-o legend{padding:0;font-weight:700;font-size:.85rem}
.enq-o label{display:flex;gap:8px;align-items:center;min-height:40px;padding:4px 10px;border:2px solid var(--eq-encre);border-radius:8px;background:#fff;cursor:pointer}
.enq-o label:has(input:checked){background:#FBE9B7}
.enq-t{display:block;width:100%;min-height:44px;margin:10px 0 0;padding:8px 10px;border:2px solid var(--eq-encre);border-radius:8px;font:inherit;background:#fff;color:var(--eq-encre)}
.enq-b{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.enq-b button{min-height:44px;padding:8px 14px;border:2px solid var(--eq-encre);border-radius:8px;font:inherit;font-weight:800;background:var(--eq-laiton);color:var(--eq-encre);cursor:pointer}
.enq-b button.sec{background:transparent}
.enq-b button:disabled{opacity:.5;cursor:default}
.enq button:focus-visible,.enq input:focus-visible,.enq summary:focus-visible{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 5px var(--eq-encre)}
.enq-warn{padding:8px 10px;border-left:5px solid var(--eq-ko);background:#fff;font-weight:700}
.enq-err{color:var(--eq-ko);font-weight:700}
.enq-etat{font-weight:800}
.enq-etat.ok{color:var(--eq-ok)}
.enq-etat.ko{color:var(--eq-ko)}
.enq-rev{padding:8px 10px;border:2px dashed var(--eq-encre);border-radius:8px;background:#fff}
.enq-rev b{display:block;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase}
.enq-next{margin:10px 0 0;font-size:.9rem;opacity:.9}
.enq-pur{margin:8px 0 0;color:#C2321C;font-weight:800;line-height:1.35}
.enq-prec{margin:12px 0 0;padding:8px 11px 9px;border:2px solid #E0A21A;border-radius:10px;background:#FFF3C2;color:#3A2500;font-size:.92rem;font-weight:700;line-height:1.35;animation:enqPrec 1.8s ease-in-out infinite}
.enq-prec b{display:inline-block;margin-right:7px;padding:1px 7px 2px;border-radius:6px;background:#C2321C;color:#fff;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase;vertical-align:1px}
@keyframes enqPrec{0%,100%{box-shadow:0 0 0 0 rgba(255,196,0,0),0 0 6px 1px rgba(255,196,0,.5)}50%{box-shadow:0 0 0 4px rgba(255,196,0,.4),0 0 16px 5px rgba(255,170,0,.85)}}
@media (prefers-reduced-motion:reduce){.enq-prec{animation:none;box-shadow:0 0 0 3px rgba(255,196,0,.45)}}
.enq-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
.enq-cols h5{margin:0 0 6px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--eq-laiton)}
.enq-cols ul{display:grid;gap:4px;margin:0;padding:0;list-style:none}
.enq-cols li{display:flex;gap:8px;align-items:flex-start;line-height:1.3}
.enq-cols li i{flex:none;width:18px;height:18px;margin-top:1px;border:2px solid var(--eq-laiton);border-radius:4px;font-style:normal;font-weight:800;font-size:.8rem;line-height:14px;text-align:center}
.enq-cols li.x span{text-decoration:line-through;opacity:.6}
.enq-cols li small{display:block;font-size:.7rem;letter-spacing:.04em;text-transform:uppercase;opacity:.8}
.enq-ind{display:grid;gap:6px;margin:0;padding:0 0 0 18px}
.enq-cl{display:grid;gap:4px;margin:0;padding:0;list-style:none;font-variant-numeric:tabular-nums}
.enq-cl li{display:flex;justify-content:space-between;gap:10px;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.08)}
.enq-cl li.me{outline:2px solid var(--eq-laiton)}
.enq details summary{cursor:pointer;font-weight:700}
.enq-de{display:flex;gap:10px;align-items:center;margin:10px 0 0;font-weight:700;font-size:.9rem}
.enq-de i{flex:none;display:grid;grid-template-columns:repeat(3,1fr);gap:2px;width:40px;height:40px;padding:6px;border:2px solid var(--eq-encre);border-radius:9px;background:#fff;box-shadow:2px 2px 0 var(--eq-laiton);transform:rotate(-6deg)}
.enq-de i u{border-radius:50%}
.enq-de i u.p{background:var(--eq-encre)}
.enq-de small{display:block;font-weight:600;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase;opacity:.75}
.enq-aide{margin:10px 0 0;padding:8px 10px;border-left:5px solid var(--eq-laiton);border-radius:0 8px 8px 0;background:#fff}
.enq-aide b{display:block;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase}
.enq-aide p{margin:4px 0 0;overflow-wrap:anywhere}
.enq-aide .miroir{display:inline-block;transform:scaleX(-1)}
.enq-aide .code{font-family:ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em}
.enq-aide small{display:block;margin-top:6px;font-size:.8rem;opacity:.85}
.enq-aide details{margin-top:6px;font-size:.85rem}
.enq-morse{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:2px 8px;margin:6px 0 0;padding:0;list-style:none;font-family:ui-monospace,Menlo,Consolas,monospace}
.enq-alb{margin:0 0 10px;font-size:.9rem}
.enq-cols.alb{grid-template-columns:1fr}
.enq-cols.alb ul{grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px 8px}
.enq-cols.alb li{display:block;text-align:center;font-size:.8rem;line-height:1.25}
.enq-v{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:680/1024;margin:0 0 4px;padding:4px;font-family:inherit;border:2px solid var(--eq-laiton);border-radius:8px;overflow:hidden;background:var(--eq-clair);color:var(--eq-encre);font-weight:800;font-size:.72rem;overflow-wrap:anywhere}
.enq-v.dos{background:repeating-linear-gradient(45deg,var(--eq-fond) 0 8px,var(--eq-fonce) 8px 16px);color:var(--eq-laiton);font-size:1.6rem}
.enq-v img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
button.enq-v{cursor:zoom-in}
.enq-cols.alb li.x span{text-decoration:none;opacity:1}
.enq-cols.alb li.x .enq-v img,.enq-zi.x img{filter:grayscale(.7) brightness(.8)}
.enq-zoom{position:fixed;inset:0;z-index:1000;overflow:auto;padding:64px 10px 24px;background:rgba(10,43,46,.96);color:#F4E9CF;text-align:center;-webkit-overflow-scrolling:touch}
.enq-zoom>[data-fin]{position:fixed;top:10px;right:10px;z-index:1;min-height:44px;padding:8px 14px;border:2px solid #16302F;border-radius:8px;font:inherit;font-weight:800;background:#C9A24B;color:#16302F;cursor:pointer}
.enq-zi{display:block;width:min(100%,440px);margin:0 auto;padding:0;border:0;background:none;cursor:zoom-in}
.enq-zi.zz{width:200%;max-width:1200px;cursor:zoom-out}
.enq-zi img{display:block;width:100%;height:auto;aspect-ratio:680/1024;border:3px solid #C9A24B;border-radius:12px;background:#F4E9CF}
.enq-zoom button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.enq-zoom p{margin:10px 0 0;font-size:.9rem}
.enq-zn{position:fixed;top:10px;left:10px;z-index:1;display:flex;align-items:center;gap:8px;font-weight:800}
.enq-zn button{min-width:44px;min-height:44px;padding:0 10px;border:2px solid #16302F;border-radius:8px;font:inherit;font-weight:800;font-size:1.3rem;line-height:1;background:#C9A24B;color:#16302F;cursor:pointer}
.enq-zn button:disabled{opacity:.4;cursor:default}
.enq-zi.rv{container-type:inline-size}
.enq-zi.rv img{aspect-ratio:768/1376;border-radius:5.5% / 3.2%}
.enq-rt{position:absolute;left:24.5%;top:33%;width:51%;height:42.5%;display:flex;flex-direction:column;justify-content:center;gap:.5em;overflow:hidden;text-align:center;font-family:Georgia,"Times New Roman",serif;font-size:4.2cqw;line-height:1.2;color:#3A2410;overflow-wrap:anywhere}
.enq-rt b{font-size:1.05em;letter-spacing:.04em;text-transform:uppercase}
.enq-zi.rv.sf{aspect-ratio:768/1376;border:3px solid #C9A24B;border-radius:12px;background:#F3E3BE}
.enq-zi.rv.sf .enq-rt{left:9%;top:8%;width:82%;height:84%}
.enq-zt{box-sizing:border-box;width:min(100%,440px);margin:12px auto 0;padding:10px 12px;border-radius:10px;background:#F4E9CF;color:#16302F;text-align:left;font-size:1rem;line-height:1.5}
.enq-zt b{display:block;font-size:.72rem;letter-spacing:.05em;text-transform:uppercase}
.enq-rvl{margin-top:14px}
.enq-rvl h5{margin:0 0 6px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--eq-laiton)}
.enq-rvl ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px 8px;margin:0;padding:0;list-style:none}
.enq-rvl li{text-align:center;font-size:.8rem;line-height:1.25}
.enq-rvl li small{display:block;opacity:.85}
.enq-rv{position:relative;display:block;width:100%;aspect-ratio:768/1376;margin:0 0 4px;padding:0;font-family:inherit;border:2px solid var(--eq-laiton);border-radius:8px;overflow:hidden;background:#F3E3BE;color:#3A2410;cursor:zoom-in;container-type:inline-size}
.enq-rv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.enq-rv span{position:absolute;left:24.5%;top:33%;width:51%;height:42.5%;display:grid;place-items:center;font-family:Georgia,"Times New Roman",serif;font-weight:800;font-size:.8rem;font-size:13cqw;line-height:1.15;overflow-wrap:anywhere}
.enq-rv:focus-visible{outline:3px solid var(--eq-encre);outline-offset:2px}
.enq-rvl.aff{margin:0 0 14px}
.enq-af{position:relative;display:block;width:100%;aspect-ratio:768/1376;margin:0 0 4px;padding:0;font-family:inherit;border:2px solid var(--eq-laiton);border-radius:8px;overflow:hidden;background:linear-gradient(160deg,#1B5A5E,#0A2B2E);box-shadow:inset 0 0 0 2px #0A2B2E,inset 0 0 0 3px rgba(201,162,75,.6);cursor:zoom-in;container-type:inline-size}
.enq-af span{position:absolute;left:12%;top:27%;width:76%;height:46%;display:grid;place-items:center;border:1px solid #C9A24B;border-radius:4px;background:#F3E3BE;color:#3A2410;font-family:Georgia,"Times New Roman",serif;font-weight:800;font-size:.8rem;font-size:13cqw;line-height:1.15}
.enq-af:focus-visible{outline:3px solid #fff;outline-offset:2px}
.enq-zi.af{aspect-ratio:768/1376;border:3px solid #C9A24B;border-radius:12px;background:linear-gradient(160deg,#1B5A5E,#0A2B2E);box-shadow:inset 0 0 0 5px #0A2B2E,inset 0 0 0 7px rgba(201,162,75,.6)}
.enq-ab{position:absolute;left:8%;top:5%;width:84%;height:12%;display:grid;place-items:center;font-family:Georgia,"Times New Roman",serif;font-weight:800;font-size:1.6rem;font-size:9cqw;letter-spacing:.06em;text-transform:uppercase;color:#E6CD8B}
.enq-zi.af .enq-rt{box-sizing:border-box;left:9%;top:19%;width:82%;height:74%;padding:5% 5%;border:2px solid #C9A24B;border-radius:8px;background:#F3E3BE}
.enq-v{container-type:inline-size}
.enq-cols.alb li.x .enq-v::after,.enq-zi.x::after{content:"HORS\\A DE CAUSE";white-space:pre;position:absolute;left:50%;top:50%;width:84%;transform:translate(-50%,-50%) rotate(-18deg);padding:.2em 0;border:3px solid #A8472F;border-radius:5px;background:rgba(244,233,207,.3);text-shadow:0 0 4px #F4E9CF,0 0 2px #F4E9CF;color:#A8472F;font-size:.72rem;font-size:min(.72rem,10.5cqw);font-weight:900;letter-spacing:.05em;text-align:center;line-height:1.15;pointer-events:none}
.enq-zi{position:relative}
.enq-cols.alb li.mh .enq-v::after,.enq-zi.mh::after,.enq-cols.alb li.mc .enq-v::after,.enq-zi.mc::after{content:"HORS DE\\A CAUSE ?";white-space:pre;position:absolute;left:50%;top:58%;width:84%;transform:translate(-50%,-50%) rotate(9deg);padding:.2em 0;border:3px dashed #2E7D5B;border-radius:14px;background:rgba(244,233,207,.3);text-shadow:0 0 4px #F4E9CF,0 0 2px #F4E9CF;color:#2E7D5B;font-size:.66rem;font-size:min(.66rem,9.6cqw);font-weight:900;letter-spacing:.04em;text-align:center;line-height:1.15;pointer-events:none}
.enq-cols.alb li.mc .enq-v::after,.enq-zi.mc::after{content:"COUPABLE ?";border-color:#7B3FA0;color:#7B3FA0;transform:translate(-50%,-50%) rotate(-9deg);padding:.45em 0}
.enq-zi.mh::after,.enq-zi.mc::after{font-size:1.8rem;font-size:9.6cqw;border-width:6px;border-radius:24px}
.enq-cols li small.enq-cpt,.enq-cpt{display:block;margin-top:2px;font-size:.72rem;letter-spacing:0;text-transform:none;opacity:.9}
.enq-cols li small.enq-vd,.enq-vd{display:block;margin-top:3px;font-weight:800;font-size:.74rem;letter-spacing:0;text-transform:none;opacity:1}
.enq-vd.ok{color:#8FD3A9}
.enq-vd.ko{color:#F0A58F}
.enq-act{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 5px;min-height:44px;padding:4px 10px;border:2px solid var(--eq-laiton);border-radius:8px;font:inherit;font-weight:800;font-size:.85rem;line-height:1.1;background:transparent;color:var(--eq-clair);cursor:pointer}
.enq-tpb{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:6px 0 0}
.enq-act.th[aria-pressed="true"]{background:#2E7D5B;border-color:#8FD3A9;color:#fff}
.enq-act.tc[aria-pressed="true"]{background:#7B3FA0;border-color:#D4B0E8;color:#fff}
.enq-tpz{width:min(100%,440px);margin:10px auto 0}
.enq-tpz p{margin:8px 0 0}
.enq-tpt{font-weight:800}
.enq-tpc{margin:14px 0 0;padding:12px 12px 14px;border:2px solid #C9A24B;border-radius:14px;background:rgba(201,162,75,.14)}
.enq-tpc .enq-tpt{margin:0;font-size:1.1rem;color:#F6D98A}
.enq-tpc .enq-tpb{gap:10px;margin:10px 0 0}
.enq-tpc .enq-act{flex:1 1 140px;min-height:54px;padding:8px 12px;border-width:3px;border-radius:12px;font-size:1.05rem;box-shadow:0 4px 0 rgba(0,0,0,.45)}
.enq-tpc .enq-act.th{background:rgba(46,125,91,.3);border-color:#8FD3A9;color:#DFF5E7}
.enq-tpc .enq-act.tc{background:rgba(123,63,160,.32);border-color:#D4B0E8;color:#F1E3FA}
.enq-tpc .enq-act.th[aria-pressed="true"]{background:#2E7D5B;color:#fff;box-shadow:0 0 0 3px #fff,0 4px 0 rgba(0,0,0,.45)}
.enq-tpc .enq-act.tc[aria-pressed="true"]{background:#7B3FA0;color:#fff;box-shadow:0 0 0 3px #fff,0 4px 0 rgba(0,0,0,.45)}
.enq-tpc .enq-act:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.45)}
.enq-tpc .enq-tpa{margin:10px 0 0;font-size:.85rem;opacity:.92}
.enq-tpz .enq-err{color:#F0A58F}
.enq-tpz .enq-vd.ok{color:#8FD3A9}
.enq-tpi{margin:10px 0 0;padding:8px 10px;border:2px dashed var(--eq-encre);border-radius:8px}
.enq-tpi p{margin:0;font-weight:700;font-size:.88rem}
.enq-tpi .enq-tpb{justify-content:flex-start}
.enq-tpi .enq-act{color:var(--eq-encre);border-color:var(--eq-encre)}
.enq-trio{display:grid;gap:4px;min-width:0}
.enq-trio label{min-height:0;padding:0;border:0;background:none;font-weight:700;font-size:.85rem;margin-top:6px}
.enq-trio select{width:100%;max-width:100%;min-height:44px;padding:6px 8px;border:2px solid var(--eq-encre);border-radius:8px;font:inherit;background:#fff;color:var(--eq-encre)}
.enq-bar{margin:6px 0 0;font-size:.85rem;font-weight:700}
.enq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.enq-zi.x::after{font-size:2rem;font-size:10.5cqw;border-width:6px;border-radius:10px;background:rgba(244,233,207,.3);text-shadow:0 0 6px #F4E9CF,0 0 2px #F4E9CF}
.enq-zi{container-type:inline-size}
@media (prefers-reduced-motion:no-preference){button.enq-v,.enq-rv,.enq-af{transition:transform .18s ease,box-shadow .18s ease}
button.enq-v.lv,.enq-rv.lv{transform:translateY(-4px) scale(1.05);box-shadow:0 6px 10px rgba(0,0,0,.4);z-index:1}
.enq-af.lv{transform:translateY(-4px) scale(1.05);box-shadow:inset 0 0 0 2px #0A2B2E,inset 0 0 0 3px rgba(201,162,75,.6),0 6px 10px rgba(0,0,0,.4);z-index:1}}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
button.enq-v:hover,.enq-rv:hover,button.enq-v:focus-visible,.enq-rv:focus-visible{transform:translateY(-6px) scale(1.05);box-shadow:0 14px 22px rgba(0,0,0,.4);z-index:1}
.enq-af:hover,.enq-af:focus-visible{transform:translateY(-6px) scale(1.05);box-shadow:inset 0 0 0 2px #0A2B2E,inset 0 0 0 3px rgba(201,162,75,.6),0 14px 22px rgba(0,0,0,.4);z-index:1}}
.enq-zi.tl{transform-style:preserve-3d;transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) scale(var(--sc,1));will-change:transform;backface-visibility:hidden;touch-action:pan-y}
.enq-zi.tl img,.enq-zi.tl.af,.enq-zi.tl.sf{box-shadow:calc(var(--ox,0)*-18px) calc(14px + var(--oy,0)*16px) 34px rgba(0,0,0,.5)}
.enq-zi.tl.af{box-shadow:inset 0 0 0 5px #0A2B2E,inset 0 0 0 7px rgba(201,162,75,.6),calc(var(--ox,0)*-18px) calc(14px + var(--oy,0)*16px) 34px rgba(0,0,0,.5)}
.enq-zi.tl::after{translate:calc(var(--ox,0)*5px) calc(var(--oy,0)*-5px) 46px}
.enq-zi.tl .enq-rt{translate:0 0 16px}
.enq-zi.tl .enq-ab{translate:0 0 30px}
.enq-gl{position:absolute;inset:0;border-radius:12px;pointer-events:none;translate:0 0 2px;opacity:var(--go,0);transition:opacity .45s;mix-blend-mode:screen;background:radial-gradient(circle at var(--gx,50%) var(--gy,30%),rgba(255,255,255,.5),rgba(255,255,255,0) 42%),linear-gradient(115deg,rgba(255,255,255,0) 32%,rgba(255,214,120,.3) 44%,rgba(150,225,255,.26) 54%,rgba(255,255,255,0) 66%) var(--gx,50%) var(--gy,50%)/240% 240% no-repeat}
.enq-zi.rv .enq-gl{border-radius:5.5% / 3.2%}
.enq-zi.zz .enq-gl{display:none}
.enq-gy{display:block;min-height:44px;margin:10px auto 0;padding:8px 14px;border:2px solid #C9A24B;border-radius:8px;font:inherit;font-weight:800;background:none;color:#F4E9CF;cursor:pointer}
.enq-gen{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:50;transform:translateX(-50%);box-sizing:border-box;display:flex;align-items:center;gap:8px;width:min(372px,calc(100vw - 20px));padding:7px;border:2px solid #C9A24B;border-radius:12px;background:linear-gradient(160deg,#1B5A5E,#0A2B2E);color:#F4E9CF;box-shadow:inset 0 0 0 2px #0A2B2E,inset 0 0 0 3px rgba(201,162,75,.6),0 6px 18px rgba(0,0,0,.45);font:600 .85rem/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left}
.enq-gen[hidden]{display:none}
.enq-gen button{flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0;border:2px solid #0A2B2E;border-radius:50%;background:radial-gradient(circle at 35% 30%,#EBD79B,#C9A24B 55%,#A9853A);box-shadow:0 0 0 1px #C9A24B;color:#16302F;cursor:pointer}
.enq-gen button svg{display:block;width:18px;height:18px;fill:currentColor}
.enq-gen .enq-gen-x{background:transparent;border:1.5px solid #C9A24B;box-shadow:none;color:#F4E9CF}
.enq-gen button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.enq-gen-c{flex:1;min-width:0;display:grid;gap:2px;padding:3px 8px;border:1px solid #C9A24B;border-radius:4px;background:#F3E3BE;color:#3A2410}
.enq-gen-c b{font:800 clamp(.84rem,4.1vw,.94rem)/1.15 Georgia,"Times New Roman",serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.enq-gen-b{display:block;height:5px;border-radius:3px;background:rgba(58,36,16,.2);overflow:hidden}
.enq-gen-b i{display:block;height:100%;width:0;background:repeating-linear-gradient(-45deg,#C9A24B 0 4px,#16302F 4px 8px)}
.enq-gen small{font-size:clamp(.66rem,3.3vw,.72rem);line-height:1.15;font-variant-numeric:tabular-nums}
.enq-gen.att .enq-gen-j{outline:3px solid #F4E9CF;outline-offset:3px}
.enq-gen-cale{height:calc(80px + env(safe-area-inset-bottom,0px))}
@keyframes enqGen{from{opacity:0;transform:translate(-50%,16px)}}
@keyframes enqGenP{50%{box-shadow:0 0 0 9px rgba(201,162,75,.4)}}
@media (prefers-reduced-motion:no-preference){.enq-gen{animation:enqGen .35s ease-out}.enq-gen.att .enq-gen-j{animation:enqGenP 1.4s ease-in-out infinite}}
@media (prefers-reduced-motion:no-preference){.enq-e{transition:background .2s}
.enq-cols.alb li.arr{animation:enqArr .6s cubic-bezier(.2,.8,.3,1.08) var(--d,0s) backwards}
.enq-cols.alb li.x.tam .enq-v::after{animation:enqTam .5s cubic-bezier(.3,1.3,.5,1) var(--dt,0s) backwards}
.enq-cols.alb li.x.tam .enq-v img{animation:enqTer .35s ease-out calc(var(--dt,0s) + .3s) backwards}
.enq-cols.alb li.x.tam>small{animation:enqMen .3s ease-out calc(var(--dt,0s) + .3s) backwards}}
@keyframes enqArr{from{opacity:0;transform:translate(var(--dx,0px),-70px) rotate(var(--r,0deg)) scale(.8)}}
@keyframes enqTam{from{opacity:0;transform:translate(-50%,-50%) rotate(-32deg) scale(2.6)}60%{opacity:1;transform:translate(-50%,-50%) rotate(-16deg) scale(.9)}}
@keyframes enqTer{from{filter:none}}
@keyframes enqMen{from{opacity:0}}
/* Refonte de la zone (demande du pharmacien, 9 décembre) : sections individualisées (pastille à icône, liseré de couleur, bandeau de titre),
   sommaire collant, plaque des points, cartes d'énigme en deux colonnes sur grand écran, cibles tactiles de 44 px au moins. */
.enq{padding:24px 18px 20px}
.enq h3{font-size:1.5rem}.enq-fic{display:table}
.enq-ouv,.enq-mus,.enq-f25,.enq-film,.enq-chn{display:inline-block;vertical-align:top;margin:12px 8px 0 0}
.enq-ouv:has(video),.enq-f25:has(video),.enq-film:has(video){display:block;margin-right:0}
.enq-f25 video{display:block;width:100%;max-width:420px;margin:0 auto;border-radius:12px;background:#000}
.enq-ouv .enq-b,.enq-mus .enq-b,.enq-f25 .enq-b,.enq-film .enq-b,.enq-chn .enq-b{margin:0}
.enq-film:empty{display:none}
.enq-ouv,.enq-mus,.enq-f25,.enq-film,.enq-chn{margin:10px 6px 0 0}
.enq-ouv button,.enq-f25 button,.enq-film button,.enq-mus button,.enq-chn button{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:5px 13px 6px 9px;border:1.5px solid #6E5420;border-radius:999px;font-size:.86rem;line-height:1.1;letter-spacing:.01em;color:#16302F;background:linear-gradient(180deg,#F1DFA6 0%,#D9B55E 46%,#B8903C 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -2px 0 rgba(0,0,0,.14),0 4px 0 #6E5420,0 7px 10px rgba(0,0,0,.35);text-shadow:0 1px 0 rgba(255,255,255,.35);transition:transform .08s,box-shadow .08s}
.enq-ouv button::before,.enq-f25 button::before,.enq-film button::before,.enq-mus button::before,.enq-chn button::before{content:"";flex:none;width:24px;height:24px;border-radius:50%;background:#16302F center/11px no-repeat;box-shadow:inset 0 2px 3px rgba(0,0,0,.55),0 1px 0 rgba(255,255,255,.4);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='%23F1DFA6' d='M3 1.5l7.5 4.5L3 10.5z'/%3E%3C/svg%3E")}
.enq-mus button::before,.enq-chn button::before{background-size:13px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='%23F1DFA6' d='M4.5 1.8l6-1.3v7a1.9 1.6 0 1 1-1-1.4V3L5.5 3.8v5.4a1.9 1.6 0 1 1-1-1.4z'/%3E%3C/svg%3E")}
.enq-mus button.sec,.enq-chn button.sec{border-color:#C9A24B;color:#F4E9CF;text-shadow:none;background:linear-gradient(180deg,#2C5A5C 0%,#1B4244 50%,#12302F 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -2px 0 rgba(0,0,0,.25),0 4px 0 #071F20,0 7px 10px rgba(0,0,0,.35)}
.enq-mus button.sec::before,.enq-chn button.sec::before{background-color:#C9A24B;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 1px 2px rgba(0,0,0,.4);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='%2316302F' d='M4.5 1.8l6-1.3v7a1.9 1.6 0 1 1-1-1.4V3L5.5 3.8v5.4a1.9 1.6 0 1 1-1-1.4z'/%3E%3C/svg%3E")}
/* Musique : un seul symbole (demande du pharmacien, 19 décembre), haut-parleur sonore ou barré ; le libellé reste lu par les lecteurs d'écran. */
.enq-mus button{font-size:0;gap:0;padding:5px 9px 6px}
.enq-mus button.sec::before{width:26px;height:26px;background-size:15px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 12'%3E%3Cpath fill='%2316302F' d='M1 4h2.5L7 1v10L3.5 8H1z'/%3E%3Cpath fill='none' stroke='%2316302F' stroke-width='1.4' stroke-linecap='round' d='M9 3.6a3.4 3.4 0 0 1 0 4.8M10.9 1.8a6 6 0 0 1 0 8.4'/%3E%3C/svg%3E")}
.enq-mus button.sec[aria-pressed="false"]::before{background-color:#8FA3A1;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 12'%3E%3Cpath fill='%2316302F' d='M1 4h2.5L7 1v10L3.5 8H1z'/%3E%3Cpath fill='none' stroke='%2316302F' stroke-width='1.5' stroke-linecap='round' d='M9.2 4l3.6 4M12.8 4L9.2 8'/%3E%3C/svg%3E")}
.enq-film .enq-next:empty{display:none}
.enq-ouv button:active,.enq-f25 button:active,.enq-film button:active,.enq-mus button:active,.enq-chn button:active{transform:translateY(3px);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 1px 0 #6E5420,0 2px 4px rgba(0,0,0,.35)}
.enq-mus button.sec:active,.enq-chn button.sec:active{box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 1px 0 #071F20,0 2px 4px rgba(0,0,0,.35)}
@media (prefers-reduced-motion:reduce){.enq-ouv button,.enq-f25 button,.enq-film button,.enq-mus button,.enq-chn button{transition:none}}
.enq-am>details>summary{cursor:pointer}
.enq-b button.sec{color:inherit;border-color:currentColor}
.enq-pts{display:flex;align-items:center;gap:12px;margin:18px 0 0;padding:10px 14px;border:2px solid var(--eq-laiton);border-radius:12px;background:linear-gradient(180deg,rgba(201,162,75,.24),rgba(201,162,75,.08));font-weight:800;line-height:1.35}
.enq-pts::before{content:"";flex:none;width:34px;height:34px;border-radius:50%;background:var(--eq-laiton) ${ICO.medaille} center/20px no-repeat}
.enq-som{position:sticky;top:0;z-index:3;display:flex;gap:8px;margin:14px -8px 0;padding:8px;overflow-x:auto;scrollbar-width:none;background:var(--eq-fond);border-bottom:2px solid rgba(201,162,75,.5);box-shadow:0 10px 10px -10px rgba(0,0,0,.7)}
.enq-som::-webkit-scrollbar{display:none}
.enq-som button{flex:none;min-height:44px;padding:6px 14px;border:2px solid var(--eq-laiton);border-radius:999px;background:var(--eq-fonce);color:var(--eq-clair);font:inherit;font-weight:800;font-size:.9rem;white-space:nowrap;cursor:pointer}
.enq-som button b{display:inline-block;min-width:22px;margin-left:8px;padding:1px 6px;border-radius:999px;background:var(--eq-laiton);color:var(--eq-fonce);font-size:.8rem;text-align:center}
@media (hover:hover){.enq-som button:hover{background:var(--eq-laiton);color:var(--eq-fonce)}.enq-som button:hover b{background:var(--eq-fonce);color:var(--eq-clair)}}
.enq-sec{--acc:var(--eq-laiton);--ico:${ICO.dossier};margin-top:24px;padding:0 14px 14px;border:2px solid rgba(201,162,75,.38);border-top:5px solid var(--acc);border-radius:14px;box-shadow:0 6px 0 rgba(0,0,0,.28);scroll-margin-top:74px}
.enq-sec>h4,.enq-sec>details>summary{display:flex;align-items:center;gap:11px;min-height:54px;margin:0 -14px;padding:9px 14px;font-size:1.08rem;font-weight:800;line-height:1.2;color:var(--eq-clair)}
.enq-sec>h4{margin-bottom:12px;border-bottom:1px solid rgba(255,255,255,.13);border-radius:9px 9px 0 0;background:rgba(255,255,255,.055)}
.enq-sec>h4::before,.enq-sec>details>summary::before{content:"";flex:none;display:block;width:34px;height:34px;border:0;border-radius:50%;background:var(--acc) var(--ico) center/20px no-repeat;box-shadow:0 0 0 2px var(--eq-fonce),0 0 0 4px var(--acc)}
.enq-sec>details>summary{list-style:none}.enq-sec>details>summary::-webkit-details-marker{display:none}
.enq-sec>details>summary::after{content:"+";margin-left:auto;display:grid;place-items:center;width:30px;height:30px;border:2px solid var(--acc);border-radius:50%;color:var(--acc);font-weight:800;line-height:1}
.enq-sec>details[open]>summary::after{content:"\\2212"}
.enq-sec>details[open]>summary{margin-bottom:4px;border-bottom:1px solid rgba(255,255,255,.13)}
.enq-sec:has(>details){padding-bottom:0}.enq-sec>details[open]{padding-bottom:14px}
.enq-sec.s-faire{--acc:#F2A541;--ico:${ICO.loupe}}
.enq-sec.s-scel{--acc:#77C79A;--ico:${ICO.cadenas}}
.enq-sec.s-alb{--acc:var(--eq-laiton);--ico:${ICO.cartes}}
.enq-sec.s-ind{--acc:#8CBFEA;--ico:${ICO.ampoule}}
.enq-sec.s-clos,.enq-sec.s-msg{--acc:#B4BFC0;--ico:${ICO.archive}}
.enq-sec.s-msg{--ico:${ICO.dossier}}
.enq-sec.s-den{--acc:#EC7F6B;--ico:${ICO.etoile}}
.enq-sec.s-brig{--acc:#C3B2F5;--ico:${ICO.coupe}}
.enq-sec.s-faire{background:linear-gradient(180deg,rgba(242,165,65,.16),rgba(242,165,65,0) 150px),var(--eq-fonce)}
.enq-am p,.s-msg p,.s-den p,.enq-ind{max-width:78ch}
.enq-e{padding:14px;border-left:6px solid var(--eq-laiton);box-shadow:0 4px 0 rgba(0,0,0,.3)}
.enq-e h5{font-size:1.08rem;line-height:1.25}
.enq-e h5 small{display:table;margin-bottom:7px;padding:3px 10px;border-radius:999px;background:var(--eq-encre);color:var(--eq-clair);font-size:.75rem;font-weight:700;opacity:1}
.enq-e.qt{border-left-color:#7C5CD6;background:#EFE7F6}.enq-e.qt h5 small{background:#4A2FA0;color:#fff}
.enq-o{gap:8px}.enq-o legend{margin-bottom:2px;font-size:.9rem}
.enq-o label{min-height:46px;padding:6px 12px;font-weight:700}
.enq-o label:has(input:checked){border-color:#9A6B00;box-shadow:inset 0 0 0 2px #E0A21A}
.enq-o input{flex:none;width:20px;height:20px;accent-color:#16302F}
.enq-l{gap:14px}
.enq-cols h5,.enq-rvl h5{font-size:.84rem}
.enq-cl{gap:6px}.enq-cl li{align-items:center;min-height:44px;padding:8px 12px}.enq-cl li.me{background:rgba(201,162,75,.22)}
.enq-ind{gap:10px}.enq-ind li{line-height:1.45}
.enq-pg{display:flex;align-items:center;justify-content:center;gap:14px;margin:6px 0 0;font-weight:800;font-size:.9rem;color:var(--on-surface,#26076D)}
.enq-pg[hidden]{display:none}
.enq-pg button{width:44px;height:44px;border:2.5px solid var(--line,#26076D);border-radius:50%;background:var(--mu,#ECD567);color:#26076D;font-family:inherit;font-size:1.8rem;font-weight:800;line-height:1;padding:0 0 4px;cursor:pointer}
.enq-pg button:disabled{opacity:.35;cursor:default}
.enq-pg span{min-width:11ch;text-align:center}
.enq-fic{font-size:.8rem}.enq-e h5 small,.enq-prec b{font-size:.8rem}
.enq-cols.alb li,.enq-rvl li{font-size:.85rem}
.enq-cols li small,.enq-rvl li small,.enq-cols li small.enq-cpt,.enq-cols li small.enq-vd,.enq-de small{font-size:.8rem;letter-spacing:.02em}
.enq-cols.alb{grid-template-columns:minmax(0,1fr)}.enq-cols.alb>div{min-width:0}
@media (max-width:699px){.enq-cols.alb ul,.enq-rvl:not(.aff) ul{display:flex;gap:10px;margin:-8px -14px 0;padding:10px 14px 12px;overflow-x:auto;scroll-snap-type:x proximity;overscroll-behavior-x:contain;scrollbar-width:thin;scrollbar-color:var(--eq-laiton) transparent}
.enq-cols.alb li,.enq-rvl:not(.aff) li{flex:0 0 30%;min-width:96px;scroll-snap-align:start;scroll-margin-left:14px}}
@media (min-width:900px){.enq{padding:30px 28px 26px}.enq-l{grid-template-columns:repeat(auto-fit,minmax(400px,1fr));align-items:start}.enq-l>li:only-child{max-width:720px}.enq-cl{max-width:720px}}
`;
  const style = () => {
    if (document.getElementById("enqCss")) return;
    const s = document.createElement("style");
    s.id = "enqCss"; s.textContent = CSS; document.head.appendChild(s);
  };

  // `jour` d'une énigme : un jour de décembre (4 à 25) ou une date AAAA-MM-JJ.
  const dateDe = j => {
    if (typeof j === "string" && /^\d{4}-\d{2}-\d{2}$/.test(j)) { const d = Number(j.slice(8)); return (d === 1 ? "1er" : d) + " " + ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][Number(j.slice(5, 7)) - 1]; }
    return Number.isInteger(j) ? (j === 1 ? "1er" : j) + " décembre" : "";
  };

  // Générique de l'enquête : un seul mini-lecteur par page, posé dans le corps du document pour survivre aux rendus du
  // bloc et aux changements de page. Rien n'existe (ni élément audio, ni requête) tant qu'aucun film n'est allé à son terme.
  const generique = (() => {
    const SRC = "audio/generique-enquete.mp3", ICO = { lire: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z"/></svg>', pause: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>', fin: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.2 2.8L9 7.6l4.8-4.8 1.4 1.4L10.4 9l4.8 4.8-1.4 1.4L9 10.4l-4.8 4.8-1.4-1.4L7.6 9 2.8 4.2z"/></svg>' };
    const abonnes = new Set();
    let a = null, boite = null, cale = null, guet = 0, enPartie = false;
    const mn = t => (Number.isFinite(t) && t > 0 ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") : "0:00");
    const joue = () => Boolean(a && !a.paused && !a.ended);
    const partie = () => Boolean(window.PharmacoBlindSon || document.querySelector("#egTime,.eg-ill.jeu")); // un air du blind test compte comme une partie
    const prevenir = () => abonnes.forEach(f => { try { f(); } catch (e) {} });
    function peindre() {
      if (!boite) return;
      const b = boite.querySelector("[data-gen=jeu]"), j = joue(), att = boite.classList.contains("att");
      b.innerHTML = j ? ICO.pause : ICO.lire;
      b.setAttribute("aria-label", j ? "Mettre le générique en pause" : "Lire le générique");
      boite.querySelector(".enq-gen-b i").style.width = (a.duration > 0 ? Math.min(100, (a.currentTime / a.duration) * 100) : 0).toFixed(1) + "%";
      boite.querySelector("small").textContent = att && !j ? "Touchez lecture pour l'écouter" : mn(a.currentTime) + (a.duration > 0 ? " / " + mn(a.duration) : "") + (j ? "" : a.currentTime > 0 ? " · en pause" : "");
    }
    function fermer() {
      if (!boite) return;
      clearInterval(guet); guet = 0; enPartie = false;
      try { a.pause(); a.removeAttribute("src"); a.load(); } catch (e) {}
      boite.remove(); cale.remove(); a = null; boite = null; cale = null;
      prevenir();
    }
    const lire = () => {
      const p = a.play();
      if (p && p.then) p.then(() => { if (boite) { boite.classList.remove("att"); peindre(); } }).catch(() => { if (boite) { boite.classList.add("att"); peindre(); } });
    };
    // Tant que le lecteur existe : il s'efface et se tait pendant une partie ou une question au chrono, puis revient en
    // pause ; il se range au-dessus de la barre fixe du catalogue quand elle est là.
    function veiller() {
      if (!boite) return;
      const p = partie();
      if (p && !enPartie) { enPartie = true; a.pause(); boite.hidden = true; }
      else if (!p && enPartie) { enPartie = false; boite.hidden = false; peindre(); }
      const rx = document.querySelector(".rx"), h = rx && rx.offsetParent !== null ? rx.offsetHeight : 0;
      boite.style.bottom = h ? "calc(" + (h + 10) + "px + env(safe-area-inset-bottom,0px))" : "";
    }
    function construire() {
      a = new Audio(); a.preload = "auto"; a.src = SRC;
      boite = document.createElement("div"); boite.className = "enq-gen"; boite.setAttribute("role", "region"); boite.setAttribute("aria-label", "Générique de l'enquête");
      boite.innerHTML = '<button type="button" class="enq-gen-j" data-gen="jeu"></button><div class="enq-gen-c"><b>Enquête en Pharmaco</b><span class="enq-gen-b" aria-hidden="true"><i></i></span><small></small></div><button type="button" class="enq-gen-x" data-gen="fin" aria-label="Fermer le lecteur">' + ICO.fin + "</button>";
      cale = document.createElement("div"); cale.className = "enq-gen-cale"; cale.setAttribute("aria-hidden", "true"); // de quoi faire défiler la page au-dessus du lecteur
      boite.addEventListener("click", ev => {
        const b = ev.target.closest("[data-gen]"); if (!b) return;
        if (b.dataset.gen === "fin") return fermer();
        if (joue()) a.pause(); else lire();
      });
      const son = a;
      ["play", "pause", "ended", "timeupdate", "loadedmetadata"].forEach(k => son.addEventListener(k, () => {
        if (son !== a) return;
        if (k === "ended") return fermer(); // la chanson finie, le lecteur se retire comme un générique
        peindre(); if (k !== "timeupdate" && k !== "loadedmetadata") prevenir();
      }));
      son.addEventListener("error", () => { if (son === a) fermer(); }); // la chanson ne se charge pas : le lecteur disparaît, tout reste comme avant
      document.body.append(boite, cale);
      guet = setInterval(veiller, 400);
      peindre();
    }
    // Un autre son de la page démarre (film remis en route avec le son, chanson du sapin, podcast) : le générique s'efface.
    ["play", "volumechange"].forEach(k => document.addEventListener(k, ev => { const m = ev.target; if (a && m !== a && m && (m.tagName === "VIDEO" || m.tagName === "AUDIO") && !m.paused && !m.muted && m.volume > 0) a.pause(); }, true));
    // Poste partagé : le joueur mémorisé est oublié (déconnexion), le lecteur se ferme.
    window.addEventListener("pharmaco-joueur", () => { const A = window.PharmacoAcces; if (boite && A && A.identite && !A.identite()) fermer(); });
    return {
      joue, fermer, ouvert: () => Boolean(boite), abonner: f => abonnes.add(f),
      // Fin d'un film : le lecteur paraît et la chanson part du début, sauf si elle joue déjà.
      lancer() {
        if (partie()) return;
        if (!boite) construire();
        if (joue()) return;
        try { a.currentTime = 0; } catch (e) {}
        lire();
      },
    };
  })();

  function monter(el, options) {
    // Un seul bloc par élément : un second appel ne fait que remplacer les options (pas de double écoute des clics).
    if (el.pharmacoEnquete) { el.pharmacoEnquete.options(options); return el.pharmacoEnquete.bloc; }
    let opts = options || {};
    style();
    let Q = null, occupe = false, aLance = false; // aLance : ce bloc a lancé le générique (il le ferme quand il se vide)
    // La notice et le corps du bloc sont deux nœuds durables : le corps est redessiné à chaque état reçu, la notice jamais,
    // pour que le volet reste comme le joueur l'a laissé. Bloc caché : les deux sont retirés ; bloc rouvert : volet replié (demande du pharmacien, 9 décembre).
    const notice = document.createElement("details"), corps = document.createElement("div");
    notice.className = "eg-panel eg-notice"; notice.id = "enqNotice"; notice.innerHTML = NOTICE;
    // Repère de la notice illustrée : « Cases 1 à 3 sur 6 » et deux flèches, quand toutes les cases ne tiennent pas à l'écran.
    notice.insertAdjacentHTML("beforeend", '<p class="enq-pg" hidden><button type="button" data-pg="-1" aria-label="Cases précédentes">\u2039</button><span aria-live="polite"></span><button type="button" data-pg="1" aria-label="Cases suivantes">\u203A</button></p>');
    const bd = notice.querySelector(".eg-bd"), pgEl = notice.querySelector(".enq-pg");
    const mesurePg = () => { const c = bd.children, n = c.length, pas = n > 1 ? c[1].offsetLeft - c[0].offsetLeft : 0; if (!pas) return null; const vis = Math.max(1, Math.floor((bd.clientWidth + 12) / pas)), a = Math.min(n, Math.round(bd.scrollLeft / pas) + 1); return { n, pas, vis, a, b: Math.min(n, a + vis - 1) }; };
    const majPg = () => {
      const m = notice.open ? mesurePg() : null;
      if (!m || bd.scrollWidth <= bd.clientWidth + 4) { pgEl.hidden = true; return; }
      pgEl.hidden = false;
      pgEl.querySelector("span").textContent = (m.a === m.b ? "Case " + m.a : "Cases " + m.a + " à " + m.b) + " sur " + m.n;
      pgEl.querySelector('[data-pg="-1"]').disabled = m.a <= 1; pgEl.querySelector('[data-pg="1"]').disabled = m.b >= m.n;
    };
    bd.addEventListener("scroll", majPg, { passive: true }); notice.addEventListener("toggle", majPg); window.addEventListener("resize", majPg);
    pgEl.addEventListener("click", ev => { const b = ev.target.closest("[data-pg]"); if (!b) return; ev.stopPropagation(); const m = mesurePg(); if (m) bd.scrollBy({ left: Number(b.dataset.pg) * m.pas * m.vis, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); });
    const cacher = () => { el.hidden = true; el.replaceChildren(); if (el._muet) el._muet(); if (aLance) { aLance = false; generique.fermer(); } };
    const saisie = {}, confirme = {}, erreur = {};
    const peut = () => (opts.peutRepondre ? Boolean(opts.peutRepondre()) : true);
    const solo = () => Boolean(Q && Q.solo);
    const nomBloc = el.getAttribute("aria-label");
    // Refus du serveur : en mode individuel, les mêmes messages sans brigade ni membre.
    const REFUS_SOLO = { profil: "Il faut une fiche d'identification pour répondre.", deja: "Votre réponse est déjà déposée : une seule par énigme.", code: "Code refusé." };
    const refus = c => (solo() && REFUS_SOLO[c]) || REFUS[c];

    const genre = e => (e.quete ? "Quête secondaire" : e.elimine ? "Carte éliminée" : e.libre ? "Rien de neuf au dossier" : e.k > 21 ? "Pièce à conviction" : "Indice");
    const revelation = e => (e.revelation
      ? '<p class="enq-rev"><b>' + genre(e) + "</b>" + nl(e.revelation) + "</p>"
      : e.attente && dateDe(e.attente) ? '<p class="enq-rev"><b>Révélation</b>Révélation le ' + dateDe(e.attente) + ".</p>" : "");

    // Le dé de la brigade pour cette énigme, dessiné face visible, et l'aide qu'il donne à partir de 3.
    const de = e => {
      if (!Number.isInteger(e.de) || e.de < 1 || e.de > 6) return "";
      let s = '<p class="enq-de"><i role="img" aria-label="Dé : ' + e.de + '">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => "<u" + (POINTS[e.de].includes(i) ? ' class="p"' : "") + "></u>").join("")
        + "</i><span><small>" + (solo() ? "Votre dé" : "Le dé de la brigade") + "</small>" + e.de + " : " + NIVEAU[e.de] + ".</span></p>";
      const a = e.aide;
      if (!a || typeof a.texte !== "string" || !a.texte) return s;
      const cle = Number.isInteger(a.cle) && a.cle > 0 ? a.cle : 1;
      s += '<div class="enq-aide"><b>Aide du dé</b>';
      if (a.forme === "miroir") s += '<p><span class="miroir">' + nl(a.texte) + "</span></p><small>Aide écrite en miroir.</small>";
      else if (a.forme === "envers") s += "<p>" + nl(a.texte) + "</p><small>Aide écrite à l'envers.</small>";
      else if (a.forme === "morse") s += '<p class="code">' + nl(a.texte) + "</p><small>Aide en Morse. Une barre oblique sépare les mots.</small><details><summary>Table Morse</summary><ul class=\"enq-morse\">"
        + MORSE.map(m => "<li>" + m[0] + " " + m.slice(1) + "</li>").join("") + "</ul></details>";
      else if (a.forme === "decalage") s += '<p class="code">' + nl(a.texte) + "</p><small>Chaque lettre a été avancée de " + pl(cle, "rang", "rangs") + " dans l'alphabet : reculez-la d'autant.</small>";
      else s += "<p>" + nl(a.texte) + "</p>";
      return s + "</div>";
    };

    const formulaire = e => {
      const id = "enq" + e.k, v = saisie[e.k];
      let s = "";
      if (e.saisie === "trio") {
        // Hypothèse finale : une fiche par catégorie, dans l'ordre des catégories de `fiches`.
        const F = Array.isArray(Q.fiches) ? Q.fiches : [], cats = [...new Set(F.map(f => f.cat))], hs = horsDeCause(), V = Array.isArray(v) ? v : [];
        s += '<fieldset class="enq-o enq-trio"><legend>Votre hypothèse</legend>' + cats.map((c, i) => '<label for="' + id + "-" + i + '">' + h(c) + "</label>"
          + '<select id="' + id + "-" + i + '" data-trio="' + e.k + "-" + i + '"' + (confirme[e.k] ? " disabled" : "") + '><option value="">Choisir…</option>'
          + F.filter(f => f.cat === c).map(f => '<option value="' + h(f.id) + '"' + (V[i] === f.id ? " selected" : "") + ">" + h(f.nom) + (hs.has(f.id) ? " (hors de cause)" : "") + "</option>").join("") + "</select>").join("") + "</fieldset>";
        const choisis = V.filter(x => hs.has(x));
        if (choisis.length) s += '<p class="enq-warn">Attention : ' + (choisis.length > 1 ? "des cartes choisies sont" : "une carte choisie est") + " déjà hors de cause.</p>";
      } else if (e.saisie === "choix" && Array.isArray(e.options)) {
        s += '<fieldset class="enq-o"><legend>Votre réponse</legend>' + e.options.map((o, i) =>
          '<label><input type="radio" name="' + id + '" value="' + i + '"' + (v === i ? " checked" : "") + (confirme[e.k] ? " disabled" : "") + "> <span>" + fr(o) + "</span></label>").join("") + "</fieldset>";
      } else {
        s += '<label for="' + id + '" style="display:block;margin-top:10px;font-weight:700;font-size:.85rem">' + (e.quete ? "Votre hypothèse" : "Votre réponse") + "</label>"
          + '<input class="enq-t" id="' + id + '" type="text" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + h(typeof v === "string" ? v : "") + '"' + (confirme[e.k] ? " readonly" : "") + ">";
      }
      if (erreur[e.k]) s += '<p class="enq-err" role="alert">' + fr(erreur[e.k]) + "</p>";
      if (confirme[e.k]) {
        s += (solo()
          ? '<p class="enq-warn" role="alert">' + (e.quete ? "Une seule hypothèse, définitive." : "Une seule réponse, définitive.") + "</p>"
          : e.quete
          ? '<p class="enq-warn" role="alert">Une seule hypothèse, définitive. L\'hypothèse majoritaire de la brigade compte : concertez-vous d\'abord.</p>'
          : '<p class="enq-warn" role="alert">Une seule réponse, définitive. La réponse majoritaire de la brigade compte : concertez-vous d\'abord.</p>')
          + '<div class="enq-b"><button type="button" data-envoi="' + e.k + '"' + (occupe ? " disabled" : "") + ">" + (e.quete ? "Je confirme, je verrouille" : "Je confirme, je dépose") + '</button><button type="button" class="sec" data-non="' + e.k + '">Pas maintenant</button></div>';
      } else s += '<div class="enq-b"><button type="button" data-rep="' + e.k + '">' + (e.quete ? "Verrouiller mon hypothèse" : "Répondre") + "</button></div>";
      return s;
    };

    // Lendemain du dernier jour d'ouverture (J+2) : `resultat` si le serveur le donne, sinon calculé pour un jour de décembre.
    const cloture = e => (e.resultat !== undefined ? dateDe(e.resultat) : Number.isInteger(e.jour) && e.jour + 3 <= 31 ? dateDe(e.jour + 3) : "");
    const carte = e => {
      const finale = e.k > 21 && !e.quete;
      let s = '<li class="enq-e' + (e.quete ? " qt" : "") + '" data-k="' + e.k + '"><h5><small>' + (e.quete ? (e.saisie === "trio" ? "Hypothèse finale" : "Quête secondaire") + (e.etat !== "close" && dateDe(e.ferme) ? " · jusqu'au " + dateDe(e.ferme) : "") : (finale ? "Dénouement" : "Énigme " + e.k) + (dateDe(e.jour) ? " · " + dateDe(e.jour) : "")) + "</small>" + fr(e.titre || "") + "</h5>";
      if (e.enonce) s += "<p>" + nl(e.enonce) + "</p>";
      if (e.precision) s += '<p class="enq-pur" role="note">' + fr(e.precision) + "</p>"; // précision ajoutée après parution (demande du pharmacien, 15 décembre)
      // Règle rappelée sur les énigmes dont les propositions sont des cartes de l'album, hors dénouement (demande du
      // pharmacien, 4 décembre) : la bonne réponse y désigne la carte mise hors de cause. Le 25, c'est l'inverse : on accuse.
      if (e.etat !== "close" && !e.quete && !finale && Array.isArray(e.options) && e.options.length && e.options.every(o => (Q.fiches || []).some(f => f.nom === String(o).trim())))
        s += '<p class="enq-prec"><b>Précision</b> Les propositions sont des cartes de l\'album : la bonne réponse désigne une carte hors de cause.</p>';
      if (e.quete && e.etat !== "close" && (e.pts || e.prime)) s += '<p class="enq-bar">' + (e.pts ? pl(e.pts, "point", "points") + " pour une hypothèse juste" + (e.prime ? ", plus " + e.prime + (solo() ? " au premier joueur juste" : " à la première brigade juste") : "") : e.prime + (solo() ? " points au premier joueur juste" : " points à la première brigade juste")) + ".</p>";
      if (e.etat !== "close") s += de(e);
      if (e.etat === "close") {
        s += solo()
          ? (e.resolue
            ? '<p class="enq-etat ok">' + (e.quete ? "Hypothèse juste." : "Énigme résolue.") + (e.quete && e.prime ? (e.premiere ? " Premier joueur juste : +" + pl(e.prime, "point", "points") + "." : " Un autre joueur a été plus rapide : pas de prime.") : "") + "</p>"
            : '<p class="enq-etat ko">' + (e.quete ? (e.repondu ? "Hypothèse fausse" : "Aucune hypothèse") : (e.repondu ? "Réponse fausse" : "Aucune réponse")) + " : pas de point.</p>")
          : e.quete && !e.resolue
          ? '<p class="enq-etat ko">Hypothèse non retenue : hypothèse majoritaire fausse ou aucune hypothèse. Pas de point.</p>'
          : e.resolue
          ? '<p class="enq-etat ok">' + (e.quete ? "Hypothèse juste." : "Énigme acquise par la brigade.") + (e.quete && e.prime ? (e.premiere ? " Première brigade : +" + pl(e.prime, "point", "points") + "." : " Une autre brigade a été plus rapide : pas de prime.") : "") + (e.repondu ? (e.quete ? (e.juste ? " La vôtre aussi." : " La vôtre ne l'était pas.") : (e.juste ? " Votre réponse était juste." : " Votre réponse ne l'était pas.")) : "") + "</p>"
          : '<p class="enq-etat ko">Énigme non acquise : 0 point.</p>';
        s += revelation(e);
      } else if (e.repondu) {
        const nomDe = x => { const f = (Q.fiches || []).find(y => y.id === x); return f ? f.nom : String(x); };
        const lu = Array.isArray(e.reponse) ? e.reponse.map(nomDe).join(" · ") : Array.isArray(e.options) && Number.isInteger(e.reponse) ? e.options[e.reponse] : e.reponse;
        s += '<p class="enq-etat">' + (e.quete ? "Votre hypothèse est verrouillée" : "Votre réponse est déposée et scellée") + (e.reponse !== undefined && e.reponse !== null ? " : «\u00A0" + fr(lu) + "\u00A0»" : "") + ". "
          + (Number.isInteger(e.deposes) && !solo() ? (e.quete ? pl(e.deposes, "hypothèse verrouillée", "hypothèses verrouillées") : pl(e.deposes, "réponse déposée", "réponses déposées")) + " dans la brigade. " : "") + "Résultat à la clôture" + (cloture(e) ? ", le " + cloture(e) : "") + ".</p>";
        // « Lors de la réponse » : inviter à reporter la déduction dans l'album, sans nommer de carte (demande du pharmacien,
        // 4 décembre : le cadre qui reprenait la carte choisie se lisait comme une confirmation).
        if (!e.quete && peutTamponner()) s += '<p class="enq-next">Reportez votre déduction dans l\'album : touchez une carte pour la tamponner.</p>';
      } else if (!peut()) {
        s += '<p class="enq-etat">Pour répondre, il faut votre fiche d\'identification' + (solo() ? "" : " et votre brigade") + ".</p>"
          + (opts.identifier ? '<div class="enq-b"><button type="button" data-fiche="1">Créer ma fiche</button></div>' : "");
      } else s += formulaire(e);
      return s + "</li>";
    };

    // Jour courant de décembre : donné par le serveur ou par enigme.js, sinon celui de la dernière énigme sortie.
    const aujourdhui = () => {
      if (Number.isInteger(Q.jour)) return Q.jour;
      const j = opts.jour ? opts.jour() : undefined;
      if (Number.isInteger(j)) return j;
      return Math.max(0, ...(Q.enigmes || []).filter(e => e.etat !== "avenir" && Number.isInteger(e.jour)).map(e => e.jour));
    };
    const album = () => Array.isArray(Q.fiches) && Q.fiches.some(f => Number.isInteger(f.vue));
    // Tampons des joueurs (sans point) : chacun marque une carte « hors de cause » (h) ou « coupable » (c), la brigade voit
    // le décompte. Le tampon officiel reste automatique à la révélation ; il confirme ou dément le tampon du joueur, et le
    // trio, connu à la clôture de l'hypothèse finale, juge les tampons restants.
    let erreurTp = "", occupeTp = false;
    const horsDeCause = () => new Set((Q.enigmes || []).filter(e => e.elimine).map(e => e.elimine));
    const trioConnu = () => { const e = (Q.enigmes || []).find(x => x.saisie === "trio" && x.etat === "close" && Array.isArray(x.trio)); return e ? e.trio : null; };
    const peutTamponner = () => Boolean(opts.tamponner) && peut() && !Q.denouement;
    const tampon = id => (Q.tampons && Q.tampons[id]) || {};
    const decompte = id => { const t = tampon(id), L = []; if (solo()) return ""; /* en individuel, ce ne serait que son propre tampon */ if (t.h) L.push(t.h + " hors de cause"); if (t.c) L.push(pl(t.c, "coupable", "coupables")); return L.join(" · "); };
    const verdict = (id, hors, trio) => {
      const m = tampon(id).moi;
      if (m !== "h" && m !== "c") return null;
      const innocente = hors.has(id) ? true : trio ? !trio.includes(id) : null;
      if (innocente === null) return null;
      const ok = (m === "h") === innocente;
      return { ok, court: (ok ? "✓ Votre tampon confirmé" : "✗ Votre tampon démenti"), texte: (ok ? "✓ " : "✗ ") + "Votre tampon « " + (m === "h" ? "hors de cause" : "coupable") + " » : " + (ok ? "confirmé" : "démenti") };
    };
    const boutonsTp = (id, nom) => {
      const m = tampon(id).moi;
      return '<div class="enq-tpb" role="group" aria-label="Votre tampon : ' + h(nom) + '">'
        + '<button type="button" class="enq-act th" data-tp="' + h(id) + '" data-t="h" aria-pressed="' + (m === "h") + '">' + (m === "h" ? "✓ " : "") + "Hors de cause ?</button>"
        + '<button type="button" class="enq-act tc" data-tp="' + h(id) + '" data-t="c" aria-pressed="' + (m === "c") + '">' + (m === "c" ? "✓ " : "") + "Coupable ?</button></div>";
    };
    const REFUS_TP = {
      fiche: "Carte inconnue du dossier.",
      profil: "Il faut une fiche d'identification et une brigade pour tamponner.",
      scellee: "L'album n'est pas encore ouvert à votre brigade.",
      close: "Le dossier est clos : les tampons sont figés.",
    };
    const REFUS_TP_SOLO = { profil: "Il faut une fiche d'identification pour tamponner.", scellee: "L'album n'est pas encore ouvert." };
    let majZoom = null;
    const poser = async (id, t) => {
      if (occupeTp || !opts.tamponner) return;
      occupeTp = true;
      let r;
      try { r = await opts.tamponner(id, tampon(id).moi === t ? null : t); } catch (e) { r = { status: 0, j: {} }; }
      occupeTp = false;
      const j = (r && r.j) || {};
      erreurTp = r && r.status === 200 ? "" : (solo() && REFUS_TP_SOLO[j.error]) || REFUS_TP[j.error] || "Le serveur ne répond pas : rien n'a changé, réessayez.";
      if (j.enquete) Q = j.enquete;
      rendre();
      if (majZoom) majZoom();
    };

    // Les cartes révélation acquises à la brigade, rangées dans l'album après les fiches, dans l'ordre des énigmes.
    const revs = () => (Q.enigmes || []).filter(e => e.etat === "close" && e.revelation).sort((a, b) => a.k - b.k);
    const nomRev = e => (e.quete ? "Quête" : Number.isInteger(e.jour) ? "Jour " + e.jour : "Énigme " + e.k);
    const cartesRev = () => {
      const R = revs();
      if (!R.length) return "";
      return '<div class="enq-rvl"><h5 id="enqT7">Cartes révélation</h5><p class="enq-alb">' + pl(R.length, "carte révélation acquise", "cartes révélation acquises") + '.</p><ul aria-labelledby="enqT7">' + R.map(e =>
        '<li><button type="button" class="enq-rv" data-rev="' + e.k + '" aria-label="Voir en grand : révélation, ' + h(nomRev(e)) + ", " + h(genre(e)) + '"><img src="img/enquete/vignettes/carte-revelation.webp" alt=""><span aria-hidden="true">' + h(nomRev(e)) + "</span></button><span>" + h(nomRev(e)) + "</span><small>" + h(genre(e)) + "</small></li>").join("") + "</ul></div>";
    };
    // La carte de l'affaire, en tête de l'album : le titre et le rappel de ce que la brigade cherche, tels que le serveur
    // les a déjà livrés au joueur (champ `affaire`, sinon la première étape d'amorce qui dévoile l'affaire).
    const affaire = () => {
      const A = Array.isArray(Q.amorces) ? Q.amorces.filter(a => a && a.n >= 2 && a.texte).sort((a, b) => a.n - b.n) : [];
      const texte = typeof Q.affaire === "string" && Q.affaire.trim() ? Q.affaire.trim() : A.length ? String(A[0].texte) : "", titre = Q.titre ? String(Q.titre) : "";
      return album() && (texte || titre) ? { titre, texte } : null;
    };
    const carteAffaire = () => {
      const a = affaire();
      if (!a) return "";
      return '<div class="enq-rvl aff"><h5 id="enqT8">L\'affaire</h5><ul aria-labelledby="enqT8"><li><button type="button" class="enq-af" data-aff="1" aria-label="Voir en grand : l\'affaire' + (a.titre ? ", " + h(a.titre) : "") + '"><span aria-hidden="true">L\'affaire</span></button><span>' + (a.titre ? fr(a.titre) : "L'affaire") + "</span></li></ul></div>";
    };
    // L'ordre de feuilletage des cartes en grand : l'affaire, les fiches reçues, colonne par colonne, puis les révélations.
    const ordre = () => {
      const F = Array.isArray(Q.fiches) ? Q.fiches : [], j = aujourdhui(), cats = [...new Set(F.map(f => f.cat))];
      return (affaire() ? ["affaire"] : []).concat(cats.flatMap(c => F.filter(f => f.cat === c && (!Number.isInteger(f.vue) || j >= f.vue)).map(f => String(f.id)))).concat(revs().map(e => "rev:" + e.k));
    };

    const suivi = () => {
      const F = Array.isArray(Q.fiches) ? Q.fiches : [], cats = [...new Set(F.map(f => f.cat))];
      const hors = new Set((Q.enigmes || []).filter(e => e.elimine).map(e => e.elimine));
      if (album()) {
        const j = aujourdhui(), recue = f => !Number.isInteger(f.vue) || j >= f.vue, id = f => encodeURIComponent(String(f.id));
        const trio = trioConnu(), actif = peutTamponner();
        const li = f => {
          const x = hors.has(f.id), m = !x && recue(f) ? tampon(f.id).moi : undefined, v = verdict(f.id, hors, trio), cpt = !x && recue(f) ? decompte(f.id) : "";
          const cl = (x ? "x" : m === "h" ? "mh" : m === "c" ? "mc" : "");
          const etiq = x ? ", hors de cause" : (m === "h" ? ", votre tampon : hors de cause ?" : m === "c" ? ", votre tampon : coupable ?" : "") + (cpt ? ", brigade : " + cpt : "");
          return '<li data-f="' + h(f.id) + '"' + (recue(f) ? " data-recue" : "") + (cl ? ' class="' + cl + '"' : "") + ">" + (recue(f)
            ? '<button type="button" class="enq-v" data-carte="' + h(f.id) + '" aria-label="' + (actif && !x ? "Voir en grand et tamponner : " : "Voir en grand : ") + h(f.nom) + etiq + '"><span aria-hidden="true">' + h(f.nom) + '</span><img src="img/enquete/vignettes/' + id(f) + '.webp" alt=""></button>'
            : '<div class="enq-v dos" data-id="' + h(f.id) + '"><span aria-hidden="true">?</span><img src="img/enquete/vignettes/dos.webp" alt="" loading="lazy"></div>')
            + "<span>" + h(f.nom) + "</span>" + (x ? "<small>Hors de cause</small>" : recue(f) ? "" : "<small>Carte à venir</small>")
            + (cpt ? '<small class="enq-cpt">' + h(cpt) + "</small>" : "")
            + (v ? '<small class="enq-vd ' + (v.ok ? "ok" : "ko") + '" title="' + h(v.texte) + '">' + h(v.court) + '<span class="enq-sr"> (' + h(v.texte.slice(2)) + ")</span></small>" : "") + "</li>";
        };
        return carteAffaire() + '<p class="enq-alb">' + pl(F.filter(recue).length, "carte reçue", "cartes reçues") + " sur " + F.length + "." + (F.every(recue) ? "" : " Les autres paraîtront dans le sapin.") + (F.some(recue) ? " Touchez une carte pour la voir en grand, puis feuilletez l'album avec les flèches." : "") + "</p>"
          + (actif && F.some(recue) ? '<p class="enq-next">Touchez une carte pour la tamponner « Hors de cause ? » ou « Coupable ? ». Sans effet sur les points.</p>' : "")
          + (erreurTp ? '<p class="enq-err" role="alert">' + h(erreurTp) + "</p>" : "")
          + '<div class="enq-cols alb">' + cats.map(c => "<div><h5>" + h(c) + "</h5><ul>" + F.filter(f => f.cat === c).map(li).join("") + "</ul></div>").join("") + "</div>"
          + cartesRev();
      }
      return '<div class="enq-cols">' + cats.map(c => "<div><h5>" + h(c) + "</h5><ul>" + F.filter(f => f.cat === c).map(f =>
        '<li' + (hors.has(f.id) ? ' class="x"' : "") + '><i aria-hidden="true">' + (hors.has(f.id) ? "×" : "") + "</i><div><span>" + h(f.nom) + "</span>" + (hors.has(f.id) ? "<small>Hors de cause</small>" : "") + "</div></li>").join("") + "</ul></div>").join("") + "</div>";
    };

    // Animations de l'album, une fois par appareil : les cartes reçues viennent se ranger à la première vue du classeur,
    // le tampon s'abat sur une carte nouvellement hors de cause. Simple habillage : l'état final est celui des styles de
    // base, l'animation ne fait que partir d'ailleurs ; sans mouvement demandé (prefers-reduced-motion), rien ne bouge.
    const CLE = "pharmacoEnqueteAlbum";
    let vu = null, guets = [];
    const memoire = () => {
      if (vu) return vu;
      let o = null;
      try { o = JSON.parse(localStorage.getItem(CLE) || "null"); } catch (e) { o = null; }
      vu = { v: new Set(o && Array.isArray(o.v) ? o.v : []), x: new Set(o && Array.isArray(o.x) ? o.x : []) };
      return vu;
    };
    const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ v: [...vu.v], x: [...vu.x] })); } catch (e) { /* mémoire du seul chargement */ } };
    const guetter = (cible, f, marge) => {
      if (!("IntersectionObserver" in window)) return f();
      const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: marge || "0px 0px -15% 0px" });
      o.observe(cible); guets.push(o);
    };
    const animer = () => {
      guets.forEach(o => o.disconnect()); guets = [];
      const alb = el.querySelector(".enq-cols.alb");
      if (!alb) return;
      const V = memoire(), L = [...alb.querySelectorAll("li[data-f]")];
      const neuves = L.filter(li => li.hasAttribute("data-recue") && !V.v.has(li.dataset.f));
      const tampon = (li, retard) => { li.style.setProperty("--dt", retard + "s"); li.classList.add("tam"); V.x.add(li.dataset.f); };
      if (neuves.length) guetter(alb, () => {
        const b = alb.getBoundingClientRect(), mi = b.left + b.width / 2;
        neuves.forEach((li, i) => {
          const r = li.getBoundingClientRect(), dx = Math.round((mi - (r.left + r.width / 2)) * 0.6);
          li.style.setProperty("--dx", dx + "px"); li.style.setProperty("--r", (-dx / 12).toFixed(1) + "deg"); li.style.setProperty("--d", (i * 0.05).toFixed(2) + "s");
          li.classList.add("arr"); V.v.add(li.dataset.f);
          if (li.classList.contains("x") && !V.x.has(li.dataset.f)) tampon(li, i * 0.05 + 0.55);
        });
        garder();
      });
      L.filter(li => li.classList.contains("x") && !V.x.has(li.dataset.f) && !neuves.includes(li))
        .forEach(li => guetter(li, () => { tampon(li, 0.1); garder(); }, "0px 0px -25% 0px"));
    };

    // Film de clôture : un nœud durable, rattaché au dénouement à chaque rendu. Le serveur ne le sert qu'après le
    // dénouement (option `film(tete)` : true pour savoir s'il existe, sinon le film en base64). Rien n'est dans le dépôt.
    const film = document.createElement("div"); film.className = "enq-film"; let filmEtat = "";
    function poserFilm() {
      const t = corps.querySelector("#enqT4"), z = corps.querySelector(".enq-fic") || corps.querySelector("h3");
      if (!t || !z || !opts.film) return;
      (corps.querySelector(".enq-f25") || corps.querySelector(".enq-ouv") || z).after(film); // zone du haut, après les autres films
      if (filmEtat) return;
      filmEtat = "cherche";
      Promise.resolve(opts.film(true)).then(r => {
        if (!r || r.status !== 200 || !r.j || !r.j.film) { filmEtat = r && r.status === 404 ? "absent" : ""; return; }
        filmEtat = "dispo";
        film.innerHTML = '<div class="enq-b"><button type="button" data-film="1" aria-label="Voir le film de clôture">Film de clôture</button></div><p class="enq-next" role="status"></p>';
      }).catch(() => { filmEtat = ""; });
    }
    film.addEventListener("click", ev => {
      const b = ev.target.closest("[data-film]"); if (!b || filmEtat !== "dispo") return;
      const m = film.querySelector("[role=status]"); b.disabled = true; m.textContent = "Mise en place de la bobine…"; filmEtat = "charge";
      Promise.resolve(opts.film(false)).then(r => {
        if (!r || r.status !== 200 || !r.j || typeof r.j.film !== "string") throw new Error("film");
        const o = atob(r.j.film), u = new Uint8Array(o.length); for (let i = 0; i < o.length; i++) u[i] = o.charCodeAt(i);
        const v = document.createElement("video"); v.src = URL.createObjectURL(new Blob([u], { type: r.j.type || "video/mp4" }));
        v.controls = true; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", ""); v.setAttribute("aria-label", "Film de clôture de l'enquête");
        film.replaceChildren(v); filmEtat = "pret"; v.addEventListener("play", () => plein(v), { once: true });
        if (!matchMedia("(prefers-reduced-motion:reduce)").matches) v.play().catch(() => {});
      }).catch(() => { filmEtat = "dispo"; b.disabled = false; m.textContent = "Le film n'a pas pu être chargé. Réessayez."; });
    });
    // Film d'ouverture : fichier du dépôt (il ne dévoile rien : l'armoire vide et les six personnages), proposé dès que
    // l'album est acquis au joueur (étape d'amorce marquée `fiche`, le 3 décembre). Nœud durable, rattaché à chaque rendu.
    // Plein écran à la lecture (demande faite sur le geste du joueur ; un refus du navigateur est ignoré).
    const plein = v => { try { const f = v.requestFullscreen || v.webkitRequestFullscreen; if (f) { const r = f.call(v); if (r && r.catch) r.catch(() => {}); } else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); } catch (e) {} };
    // À la dernière image, le film quitte le plein écran pour laisser voir le lecteur du générique (un refus est ignoré).
    const horsPlein = v => { try {
      const d = document, f = d.fullscreenElement || d.webkitFullscreenElement;
      if (f && (f === v || f.contains(v))) { const r = (d.exitFullscreen || d.webkitExitFullscreen).call(d); if (r && r.catch) r.catch(() => {}); }
      else if (v.webkitDisplayingFullscreen && v.webkitExitFullscreen) v.webkitExitFullscreen();
    } catch (e) {} };
    const ouv = document.createElement("div"); ouv.className = "enq-ouv";
    ouv.innerHTML = '<div class="enq-b"><button type="button" data-ouv="1" aria-label="Voir le film d\'ouverture">Film d\'ouverture</button></div>';
    // Musique de l'enquête : coupée par défaut, choix gardé sur l'appareil. Un extrait par phase (audio/ambiance-enquete-1 à 3 :
    // amorce, énigmes, dénouement), en boucle, avec fondu. Elle se tait quand le bloc n'est plus à l'écran ou qu'un film parle.
    const CLE_MUS = "pharmaco-enquete-musique";
    const musOn = v => { try { if (v === undefined) return localStorage.getItem(CLE_MUS) === "1"; localStorage.setItem(CLE_MUS, v ? "1" : "0"); } catch (e) {} return false; };
    const mus = document.createElement("div"); mus.className = "enq-mus";
    mus.innerHTML = '<div class="enq-b"><button type="button" class="sec" data-mus="1" aria-pressed="false">Musique : coupée</button></div>';
    let piste = null, pisteN = 0, fondu = 0;
    const phase = () => (Q && Q.denouement ? 3 : Q && (Q.enigmes || []).some(e => !e.quete && e.etat !== "avenir") ? 2 : 1);
    const vers = (c, ms, fin) => { clearInterval(fondu); const d = piste.volume, t0 = Date.now(); fondu = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms); try { piste.volume = d + (c - d) * k; } catch (e) {} if (k >= 1) { clearInterval(fondu); if (fin) fin(); } }, 40); };
    function musique() {
      const b = mus.querySelector("[data-mus]"), on = musOn();
      b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "Musique : activée" : "Musique : coupée";
      const film = [...el.querySelectorAll("video")].some(v => !v.paused && !v.ended && !v.muted);
      if (!on || el.hidden || el.offsetParent === null || document.hidden || film || generique.joue() || window.PharmacoJeuxSon || window.PharmacoBlindSon) { if (piste && !piste.paused) vers(0, 600, () => piste.pause()); return; }
      if (!piste) { piste = new Audio(); piste.loop = true; }
      const n = phase();
      if (pisteN !== n) { pisteN = n; piste.src = "audio/ambiance-enquete-" + n + ".mp3"; }
      if (piste.paused) { try { piste.volume = 0; } catch (e) {} piste.play().catch(() => {}); }
      vers(0.5, 500);
    }
    mus.addEventListener("click", ev => { if (!ev.target.closest("[data-mus]")) return; musOn(!musOn()); musique(); });
    ["hashchange", "visibilitychange"].forEach(k => (k === "hashchange" ? window : document).addEventListener(k, () => setTimeout(musique, 60)));
    ["play", "pause", "ended", "volumechange"].forEach(k => el.addEventListener(k, ev => {
      if (ev.target.tagName !== "VIDEO") return;
      musique();
      if (k === "ended" && (ouv.contains(ev.target) || f25.contains(ev.target) || film.contains(ev.target))) { // dernière image d'un film de l'enquête
        horsPlein(ev.target); aLance = true; generique.lancer();
      }
    }, true));
    generique.abonner(() => { if (Q && !el.hidden) musique(); }); // l'ambiance se tait pendant le générique et reprend après
    window.addEventListener("pm-blind-son", () => { if (Q && !el.hidden) musique(); }); // de même pendant un air du blind test (témoin window.PharmacoBlindSon posé par blind-test-sapin.js)
    window.addEventListener("pm-jeux-son", () => { if (Q && !el.hidden) musique(); }); // l'ambiance se tait aussi pendant la musique d'un jeu d'adresse (témoin window.PharmacoJeuxSon posé par enigme.js)
    document.addEventListener("pointerdown", () => { if (musOn() && piste && piste.paused) musique(); }); // lecture refusée sans geste : on réessaie au premier toucher
    el._muet = () => { if (piste) piste.pause(); };
    // Film du 25 décembre (« Le banc des accusés », fichier du dépôt, le même que dans la goutte du 25 du sapin) : proposé
    // dans la même zone à partir du 25. Chanson de l'enquête : le générique, à la demande, dès que l'album est acquis.
    const f25 = document.createElement("div"); f25.className = "enq-f25";
    f25.innerHTML = '<div class="enq-b"><button type="button" data-f25="1" aria-label="Voir le film du 25 décembre">Film du 25</button></div>';
    f25.addEventListener("click", ev => {
      if (!ev.target.closest("[data-f25]")) return;
      const v = document.createElement("video"); v.src = "video/enquete-25-banc.mp4";
      v.controls = true; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", ""); v.setAttribute("aria-label", "Film du 25 décembre de l'enquête");
      f25.replaceChildren(v); plein(v); v.play().catch(() => {});
    });
    const chn = document.createElement("div"); chn.className = "enq-chn";
    chn.innerHTML = '<div class="enq-b"><button type="button" class="sec" data-chn="1">Chanson de l\'enquête</button></div>';
    chn.addEventListener("click", ev => { if (!ev.target.closest("[data-chn]")) return; aLance = true; generique.lancer(); });
    function poserSuite() {
      if (!corps.contains(ouv)) return; // même condition que le film d'ouverture : album acquis
      const v = f25.querySelector("video"), joue = v && !v.paused && !v.ended;
      if (aujourdhui() >= 25) { ouv.after(f25); if (joue) v.play().catch(() => {}); }
      (corps.contains(mus) ? mus : ouv).after(chn);
    }
    // Dernier message de l'amorce : repliable (demande du pharmacien, 19 décembre). Le message replié est retenu sur l'appareil
    // par son numéro : un message plus récent arrive déplié.
    const CLE_AM = "pharmaco-enquete-amorce";
    const amPlie = v => { try { if (v === undefined) return Number(localStorage.getItem(CLE_AM)) || 0; localStorage.setItem(CLE_AM, String(v)); } catch (e) {} return 0; };
    corps.addEventListener("click", ev => { const m = ev.target.closest("summary"), d = m && m.parentNode; if (d && d.dataset && d.dataset.am) amPlie(d.open ? Number(d.dataset.am) : 0); }); // au clic, `open` vaut encore l'état d'avant
    function poserMusique() { const t = corps.querySelector(".enq-fic") || corps.querySelector("h3"); if (!Q) return; if (t) t.after(mus); else corps.append(mus); musique(); }
    function poserOuverture() {
      const t = corps.querySelector(".enq-fic") || corps.querySelector("h3");
      if (!t || !Q || (Array.isArray(Q.amorces) && !Q.amorces.some(a => a.fiche))) return;
      const v = ouv.querySelector("video"), joue = v && !v.paused && !v.ended;
      t.after(ouv);
      if (joue) v.play().catch(() => {});
    }
    ouv.addEventListener("click", ev => {
      if (!ev.target.closest("[data-ouv]")) return;
      const v = document.createElement("video"); v.src = "video/enquete-ouverture.mp4";
      v.controls = true; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", ""); v.setAttribute("aria-label", "Film d'ouverture de l'enquête");
      ouv.replaceChildren(v); plein(v); v.play().catch(() => {});
    });
    function rendre() {
      if (!Q) return cacher();
      const actif = document.activeElement && el.contains(document.activeElement) ? document.activeElement : null;
      const repere = actif ? (actif.id ? "#" + actif.id : actif.dataset.rep ? '[data-rep="' + actif.dataset.rep + '"]' : actif.dataset.envoi ? '[data-envoi="' + actif.dataset.envoi + '"]' : actif.dataset.carte ? '[data-carte="' + actif.dataset.carte + '"]' : actif.dataset.aff ? "[data-aff]" : actif.dataset.rev ? '[data-rev="' + actif.dataset.rev + '"]' : actif.dataset.tp ? '[data-tp="' + actif.dataset.tp + '"][data-t="' + actif.dataset.t + '"]' : actif.dataset.trio ? '[data-trio="' + actif.dataset.trio + '"]' : "") : "";
      const L = Q.enigmes || [], aVenir = L.filter(e => e.etat === "avenir");
      // Amorce : sans le champ, tout s'affiche ; avec, on ne montre que ce que les étapes reçues autorisent.
      const amorce = Array.isArray(Q.amorces), A = amorce ? Q.amorces.slice().sort((a, b) => b.n - a.n) : [];
      if (amorce && !A.length) return cacher();
      const devoile = !amorce || A.some(a => a.n >= 2), enJeu = !amorce || A.some(a => a.fiche);
      const vues = enJeu ? L.filter(e => e.etat !== "avenir") : [];
      const aFaire = vues.filter(e => e.etat === "ouverte" && !e.repondu), scellees = vues.filter(e => e.etat === "ouverte" && e.repondu), closes = vues.filter(e => e.etat === "close");
      const indices = closes.filter(e => e.revelation && !e.elimine && !e.libre && !e.quete && e.k <= 21);
      const max = Q.max || 30, moi = opts.mienne ? opts.mienne() : undefined, commence = vues.length > 0;
      let s = "";
      if (devoile && Q.titre) s += "<h3>" + fr(Q.titre) + "</h3>" + (Q.fiction !== false ? '<p class="enq-fic">Fiction</p>' : "");
      if (A.length) {
        const une = a => "<h4>" + fr(a.titre || "") + '</h4><p style="margin:0;line-height:1.5">' + nl(a.texte || "") + "</p>";
        s += '<section class="enq-sec enq-am" aria-live="polite"><details data-am="' + A[0].n + '"' + (amPlie() === A[0].n ? "" : " open") + "><summary>" + fr(A[0].titre || "Message") + '</summary><p style="margin:10px 0 0;line-height:1.5">' + nl(A[0].texte || "") + "</p></details></section>";
        if (A.length > 1) s += '<section class="enq-sec s-msg"><details><summary>' + pl(A.length - 1, "message précédent", "messages précédents") + "</summary>" + A.slice(1).map(a => '<div style="margin-top:10px">' + une(a) + "</div>").join("") + "</details></section>";
      }
      if (commence) s += '<p class="enq-pts" role="status">' + (solo() ? "Vos points d'enquête : " : "Votre brigade : ") + pl(Q.points || 0, "point", "points") + " sur " + max + "." + (solo() ? "" : " La réponse majoritaire compte.") + "</p>";
      // Sommaire collant : un bouton par section présente (au moins deux), qui y fait défiler la page.
      const avecBrig = commence && !solo() && Array.isArray(Q.classement) && Q.classement.length > 0;
      const som = enJeu ? [["enqT1", aFaire.length ? "À résoudre" : "Énigmes", aFaire.length], scellees.length && ["enqT6", "Scellées", scellees.length], Array.isArray(Q.fiches) && Q.fiches.length && ["enqT2", "Album"], indices.length && ["enqT3", "Indices", indices.length], closes.length && ["enqT9", "Closes", closes.length], Q.denouement && ["enqT4", "Dénouement"], avecBrig && ["enqT5", "Brigades"]].filter(Boolean) : [];
      if (som.length > 1) s += '<nav class="enq-som" aria-label="Sections du classeur">' + som.map(x => '<button type="button" data-som="' + x[0] + '">' + x[1] + (x[2] ? "<b>" + x[2] + "</b>" : "") + "</button>").join("") + "</nav>";
      if (enJeu) s += '<section class="enq-sec s-faire" aria-labelledby="enqT1"><h4 id="enqT1">' + (aFaire.length ? pl(aFaire.length, "énigme à résoudre", "énigmes à résoudre") : "Aucune énigme à résoudre pour l'instant") + "</h4>"
        + (aFaire.length ? '<ol class="enq-l">' + aFaire.map(carte).join("") + "</ol>" : "")
        + (aVenir.length ? '<p class="enq-next">Prochaine énigme' + (dateDe(aVenir[0].jour) ? " le " + dateDe(aVenir[0].jour) : " bientôt") + ", ouverte trois jours.</p>" : "") + "</section>";
      if (scellees.length) s += '<section class="enq-sec s-scel" aria-labelledby="enqT6"><h4 id="enqT6">' + pl(scellees.length, "réponse scellée", "réponses scellées") + '</h4><ol class="enq-l">' + scellees.map(carte).join("") + "</ol></section>";
      if (enJeu && Array.isArray(Q.fiches) && Q.fiches.length) s += '<section class="enq-sec s-alb" aria-labelledby="enqT2"><h4 id="enqT2">' + (solo() ? (album() ? "Votre album" : "Votre fiche de suivi") : album() ? "Album de la brigade" : "Fiche de suivi de la brigade") + "</h4>" + suivi() + "</section>";
      if (indices.length) s += '<section class="enq-sec s-ind" aria-labelledby="enqT3"><h4 id="enqT3">Carnet d\'indices</h4><ol class="enq-ind">' + indices.map(e => "<li>" + nl(e.revelation) + "</li>").join("") + "</ol></section>";
      if (closes.length) s += '<section class="enq-sec s-clos"><details><summary id="enqT9">' + pl(closes.length, "énigme close", "énigmes closes") + '</summary><ol class="enq-l" style="margin-top:10px">' + closes.map(carte).join("") + "</ol></details></section>";
      if (enJeu && Q.denouement) s += '<section class="enq-sec s-den" aria-labelledby="enqT4"><h4 id="enqT4">Dénouement</h4><p style="margin:0;line-height:1.5">' + nl(Q.denouement) + "</p></section>";
      if (commence && !solo() && Array.isArray(Q.classement) && Q.classement.length) {
        const C = Q.classement.slice().sort((a, b) => b.points - a.points || a.b - b.b);
        s += '<section class="enq-sec s-brig" aria-labelledby="enqT5"><h4 id="enqT5">Les brigades à l\'enquête</h4><ol class="enq-cl">' + C.map(x =>
          "<li" + (x.b === moi ? ' class="me"' : "") + "><span>" + h(opts.brigade ? opts.brigade(x.b) : "Brigade " + (x.b + 1)) + "</span><b>" + pl(x.points, "point", "points") + "</b></li>").join("")
          + '</ol><p class="enq-next">Seules les énigmes closes comptent ici.</p></section>';
      }
      el.className = "enq"; el.hidden = false; corps.innerHTML = s;
      if (nomBloc !== null) el.setAttribute("aria-label", solo() ? "L'enquête" : nomBloc); // la section de enigme.js s'appelle « L'enquête des brigades »
      poserMusique(); poserOuverture(); poserSuite(); poserFilm();
      if (!corps.isConnected) { el.replaceChildren(notice, corps); majPg(); }
      notice.hidden = !enJeu;
      animer();
      if (repere) { const f = el.querySelector(repere); if (f) f.focus({ preventScroll: true }); }
    }

    // Une carte de l'album en grand, par-dessus la page : un toucher la double, « Fermer » ou Échap la referme, les flèches
    // (boutons ou clavier) passent à la carte voisine. `cle` : identifiant de fiche, « rev:<k> » pour une révélation, ou
    // « affaire » pour la carte de tête.
    // Carte en grand : elle s'incline sous la souris ou le doigt (et, sur téléphone, avec l'appareil), un reflet la balaie, et ce
    // qui est posé dessus (tampons, texte, titre) flotte au-dessus de l'image : relief et parallaxe (demande du pharmacien,
    // 11 décembre). Rien en mouvement réduit ni carte doublée. Rend la fonction qui retire les écoutes.
    let gyroOk = false;
    const incliner = (z, d) => {
      if (!z || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches)) return () => {};
      const MAX = 13, borne = v => Math.max(-1, Math.min(1, v)), gl = document.createElement("span");
      gl.className = "enq-gl"; gl.setAttribute("aria-hidden", "true"); z.appendChild(gl); z.classList.add("tl");
      let doigt = null, glisse = 0, base = null, recu = false, bouton = null;
      // Mouvement lissé (demande du pharmacien, 19 décembre : la carte saccadait) : les gestes ne donnent qu'une cible, et une
      // boucle d'images en rapproche la carte d'une fraction à chaque image, sans transition CSS relancée à chaque évènement.
      let cx = 0, cy = 0, cs = 0, tx = 0, ty = 0, boucle = 0, t0 = 0, cadre = null;
      const ecrire = () => {
        const S = z.style; S.setProperty("--ry", (cx * MAX).toFixed(2) + "deg"); S.setProperty("--rx", (-cy * MAX).toFixed(2) + "deg"); S.setProperty("--ox", cx.toFixed(3)); S.setProperty("--oy", cy.toFixed(3));
        S.setProperty("--gx", ((cx + 1) * 50).toFixed(1) + "%"); S.setProperty("--gy", ((cy + 1) * 50).toFixed(1) + "%"); S.setProperty("--go", tx || ty ? "1" : "0"); S.setProperty("--sc", (1 + .03 * cs).toFixed(4));
      };
      const image = t => {
        const dt = Math.min(64, t0 ? t - t0 : 16); t0 = t;
        const k = 1 - Math.exp(-dt / (tx || ty ? 70 : 150)), ts = tx || ty ? 1 : 0; // suit vite le geste, revient plus doucement à plat
        cx += (tx - cx) * k; cy += (ty - cy) * k; cs += (ts - cs) * k;
        if (Math.abs(tx - cx) < .002 && Math.abs(ty - cy) < .002 && Math.abs(ts - cs) < .004) { cx = tx; cy = ty; cs = ts; boucle = 0; t0 = 0; ecrire(); return; }
        ecrire(); boucle = requestAnimationFrame(image);
      };
      const poser = (px, py) => { tx = px; ty = py; if (!boucle) boucle = requestAnimationFrame(image); };
      const repos = () => { doigt = null; cadre = null; poser(0, 0); };
      const suivre = ev => {
        if (z.classList.contains("zz")) return repos();
        if (ev.pointerType !== "mouse" && doigt === null) return;
        const r = cadre || (cadre = z.getBoundingClientRect()); // mesuré une fois par geste, remesuré après un défilement
        if (doigt && Math.hypot(ev.clientX - doigt.x, ev.clientY - doigt.y) > 10) glisse = Date.now();
        poser(borne((ev.clientX - r.left) / r.width * 2 - 1), borne((ev.clientY - r.top) / r.height * 2 - 1));
      };
      z.addEventListener("pointerdown", ev => { if (ev.pointerType !== "mouse") { doigt = { x: ev.clientX, y: ev.clientY }; suivre(ev); } });
      z.addEventListener("pointermove", suivre);
      ["pointerleave", "pointerup", "pointercancel"].forEach(t => z.addEventListener(t, repos));
      if (d && d.addEventListener) d.addEventListener("scroll", () => { cadre = null; }, { passive: true });
      // Un doigt qui a fait pencher la carte ne la double pas en se relevant.
      z.addEventListener("click", ev => { if (Date.now() - glisse < 400) { ev.stopPropagation(); ev.preventDefault(); } }, true);
      // L'appareil qu'on penche : écart avec sa position à l'ouverture de la carte.
      const penche = ev => {
        if (ev.beta === null || ev.gamma === null) return;
        recu = true; if (bouton) { bouton.remove(); bouton = null; }
        if (doigt || z.classList.contains("zz")) return;
        if (!base) base = { b: ev.beta, g: ev.gamma };
        poser(borne((ev.gamma - base.g) / 22), borne((ev.beta - base.b) / 22));
      };
      const DO = window.DeviceOrientationEvent, tactile = typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches;
      let minuterie = 0;
      if (DO && tactile) {
        window.addEventListener("deviceorientation", penche);
        // iPhone et iPad : rien n'arrive sans l'accord du joueur, demandé dans son geste, par un bouton sous la carte.
        if (typeof DO.requestPermission === "function" && !gyroOk) minuterie = setTimeout(() => {
          if (recu || !z.isConnected) return;
          bouton = document.createElement("button"); bouton.type = "button"; bouton.className = "enq-gy"; bouton.textContent = "Incliner la carte en penchant l'appareil";
          bouton.addEventListener("click", ev => { ev.stopPropagation(); const b = bouton; bouton = null; DO.requestPermission().then(r => { gyroOk = r === "granted"; }).catch(() => {}).then(() => b.remove()); });
          z.insertAdjacentElement("afterend", bouton);
        }, 700);
      }
      return () => { clearTimeout(minuterie); cancelAnimationFrame(boucle); window.removeEventListener("deviceorientation", penche); };
    };
    const grand = (cle, sens) => {
      const af = cle === "affaire" ? affaire() : null;
      const rv = !af && cle.startsWith("rev:") ? revs().find(e => "rev:" + e.k === cle) : null;
      const f = rv || af ? null : (Q.fiches || []).find(x => String(x.id) === cle);
      if ((!f && !rv && !af) || document.querySelector(".enq-zoom")) return;
      const d = document.createElement("div"), x = Boolean(f) && (Q.enigmes || []).some(e => e.elimine === f.id);
      const L = ordre(), i = L.indexOf(cle), nom = af ? "L'affaire" + (af.titre ? ", " + af.titre : "") : rv ? "Révélation, " + nomRev(rv) : f.nom;
      d.className = "enq-zoom"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", nom + (x ? ", hors de cause" : ""));
      d.innerHTML = '<button type="button" data-fin="1">Fermer</button>'
        + (L.length > 1 && i >= 0 ? '<div class="enq-zn"><button type="button" data-va="-1" aria-label="Carte précédente"' + (i ? "" : " disabled") + '>‹</button><span aria-live="polite">' + (i + 1) + "/" + L.length + '</span><button type="button" data-va="1" aria-label="Carte suivante"' + (i < L.length - 1 ? "" : " disabled") + ">›</button></div>" : "")
        + (af
          ? '<button type="button" class="enq-zi af" aria-pressed="false" aria-label="Doubler la taille de la carte"><span class="enq-ab" aria-hidden="true">L\'affaire</span><span class="enq-rt" aria-hidden="true">' + (af.titre ? "<b>" + h(af.titre) + "</b>" : "") + (af.texte ? "<span>" + h(af.texte) + "</span>" : "") + '</span></button><p>Touchez la carte pour la doubler.</p><div class="enq-zt"><b>L\'affaire' + (af.titre ? " · " + h(af.titre) : "") + "</b>" + nl(af.texte) + "</div>"
          : rv
          ? '<button type="button" class="enq-zi rv" aria-pressed="false" aria-label="Doubler la taille de la carte"><img src="img/enquete/carte-revelation.webp" alt=""><span class="enq-rt" aria-hidden="true"><b>' + h(nomRev(rv)) + "</b><span>" + h(rv.revelation) + '</span></span></button><p>Touchez la carte pour la doubler.</p><div class="enq-zt"><b>' + h(nomRev(rv)) + " · " + h(genre(rv)) + "</b>" + nl(rv.revelation) + "</div>"
          : '<button type="button" class="enq-zi' + (x ? " x" : "") + '" aria-pressed="false" aria-label="Doubler la taille de la carte"><img src="img/enquete/' + encodeURIComponent(cle) + '.webp" alt="' + h(f.nom) + '"></button><p>' + (x ? "Hors de cause. " : "") + "Touchez la carte pour la doubler.</p>")
        + '<div class="enq-tpz"></div>';
      // Panneau des tampons du joueur sous la carte, redessiné à chaque état reçu tant que la carte est ouverte.
      majZoom = rv || af ? null : () => {
        const hs = horsDeCause(), xx = hs.has(f.id), m = xx ? undefined : tampon(f.id).moi, v = verdict(f.id, hs, trioConnu()), cpt = xx ? "" : decompte(f.id), z = d.querySelector(".enq-zi");
        if (z) { z.classList.toggle("mh", m === "h"); z.classList.toggle("mc", m === "c"); }
        const actif = d.contains(document.activeElement) ? document.activeElement : null, t = actif && actif.dataset.t;
        d.querySelector(".enq-tpz").innerHTML = (!xx && peutTamponner() ? '<div class="enq-tpc"><p class="enq-tpt">' + (m ? "Votre tampon est posé" : "À vous : tamponnez cette carte") + '</p>' + boutonsTp(f.id, f.nom) + '<p class="enq-tpa">' + (m ? "Touchez l'autre tampon pour changer d'avis, le même pour le retirer." : "Votre avis du moment, sans point, modifiable à tout instant.") + (Q && Q.solo ? "" : " Seule votre brigade le voit.") + "</p></div>" : "")
          + (cpt ? "<p>Brigade : " + h(cpt) + "</p>" : "") + (v ? '<p class="enq-vd ' + (v.ok ? "ok" : "ko") + '">' + h(v.texte) + "</p>" : "")
          + (erreurTp ? '<p class="enq-err" role="alert">' + h(erreurTp) + "</p>" : "");
        if (t) { const b = d.querySelector('[data-t="' + t + '"]'); if (b) b.focus({ preventScroll: true }); }
      };
      if (majZoom) majZoom();
      // Le texte d'une révélation tient dans le parchemin de la carte : on réduit le corps jusqu'à ce qu'il rentre.
      const ajuster = () => { const c = d.querySelector(".enq-rt"); if (!c) return; for (let v = 5.6; v >= 2.6; v -= 0.2) { c.style.fontSize = v.toFixed(1) + "cqw"; if (c.scrollHeight <= c.clientHeight + 1) break; } };
      let finTilt = () => {};
      const fermer = suite => { majZoom = null; finTilt(); d.remove(); document.removeEventListener("keydown", touche, true); if (suite) return; const v = af ? el.querySelector("[data-aff]") : rv ? el.querySelector('[data-rev="' + rv.k + '"]') : [...el.querySelectorAll("[data-carte]")].find(x => x.dataset.carte === cle); if (v) v.focus({ preventScroll: true }); };
      const aller = pas => { const c = L[i + pas]; if (i < 0 || !c) return; fermer(true); grand(c, pas); };
      const touche = ev => {
        if (ev.key === "Escape") { ev.stopPropagation(); fermer(); }
        else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); aller(ev.key === "ArrowLeft" ? -1 : 1); }
        else if (ev.key === "Tab" && !d.contains(ev.target)) { ev.preventDefault(); d.querySelector("button").focus(); }
      };
      d.addEventListener("click", ev => {
        const tp = ev.target.closest("[data-tp]");
        if (tp) return poser(tp.dataset.tp, tp.dataset.t);
        const va = ev.target.closest("[data-va]");
        if (va) return aller(Number(va.dataset.va));
        const z = ev.target.closest(".enq-zi");
        if (z) { z.setAttribute("aria-pressed", String(z.classList.toggle("zz"))); ajuster(); return; }
        if (ev.target === d || ev.target.closest("[data-fin]")) fermer();
      });
      if (!af) d.querySelector("img").addEventListener("error", ev => {
        if (rv) { ev.target.remove(); d.querySelector(".enq-zi").classList.add("sf"); return ajuster(); }
        d.querySelector(".enq-zi").remove(); d.querySelector("p").textContent = (x ? "Hors de cause. " : "") + "Cette carte n'a pas encore son image en grand.";
      });
      document.addEventListener("keydown", touche, true);
      document.body.appendChild(d);
      ajuster();
      finTilt = incliner(d.querySelector(".enq-zi"), d);
      const va = sens && d.querySelector('[data-va="' + sens + '"]:not(:disabled)');
      (va || d.querySelector("button")).focus();
    };

    const lire = k => {
      const e = (Q.enigmes || []).find(x => x.k === k);
      if (!e) return undefined;
      if (e.saisie === "choix") { const c = el.querySelector('input[name="enq' + k + '"]:checked'); return c ? Number(c.value) : undefined; }
      if (e.saisie === "trio") { const L = [...el.querySelectorAll('[data-trio^="' + k + '-"]')].map(x => x.value); return L.length && L.every(Boolean) ? L : undefined; }
      const t = el.querySelector("#enq" + k);
      return t && t.value.trim() ? t.value.trim() : undefined;
    };

    el.addEventListener("error", ev => { const t = ev.target; if (!t || t.tagName !== "IMG" || !t.closest(".enq-v,.enq-rv")) return; const n = +(t.dataset.re || 0); if (n < 3) { t.dataset.re = n + 1; setTimeout(() => { if (t.isConnected) t.src = t.src.replace(/\?.*$/, "") + "?r=" + (n + 1); }, 1500 * (n + 1)); } else t.remove(); }, true); // vignette qui ne se charge pas (réseau du téléphone) : trois nouveaux essais avant le pavé de repli
    // Les listes du trio : « change » en plus de « input », pour les navigateurs qui ne signalent que le premier.
    el.addEventListener("change", ev => { const t = ev.target; if (t.matches("[data-trio]")) { const k = Number(t.dataset.trio.split("-")[0]), L = [...el.querySelectorAll('[data-trio^="' + k + '-"]')].map(x => x.value); if (JSON.stringify(L) !== JSON.stringify(saisie[k])) { saisie[k] = L; erreur[k] = ""; rendre(); } } });
    el.addEventListener("input", ev => {
      const t = ev.target;
      if (t.matches('.enq-o input[type="radio"]')) saisie[Number(t.name.slice(3))] = Number(t.value);
      else if (t.matches(".enq-t")) saisie[Number(t.id.slice(3))] = t.value;
      else if (t.matches("[data-trio]")) { const k = Number(t.dataset.trio.split("-")[0]); saisie[k] = [...el.querySelectorAll('[data-trio^="' + k + '-"]')].map(x => x.value); erreur[k] = ""; rendre(); }
    });
    // Vignette de l'album soulevée tant que le doigt (ou le bouton de la souris) appuie dessus : classe « lv », plus sûre que
    // :active sur téléphone.
    const VIG = "button.enq-v,.enq-rv,.enq-af", poserLv = () => el.querySelectorAll(".lv").forEach(x => x.classList.remove("lv"));
    el.addEventListener("pointerdown", ev => { const v = ev.target.closest(VIG); poserLv(); if (v) v.classList.add("lv"); });
    ["pointerup", "pointercancel", "pointerout"].forEach(t => el.addEventListener(t, poserLv));
    el.addEventListener("click", async ev => {
      const b = ev.target.closest("button");
      if (!b || !Q) return;
      if (b.dataset.som) { const c = corps.querySelector("#" + b.dataset.som), z = c && c.closest("section"); if (z) z.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); return; }
      if (b.dataset.fiche) return opts.identifier && opts.identifier();
      if (b.dataset.carte) return grand(b.dataset.carte);
      if (b.dataset.rev) return grand("rev:" + b.dataset.rev);
      if (b.dataset.aff) return grand("affaire");
      if (b.dataset.tp) return poser(b.dataset.tp, b.dataset.t);
      if (b.dataset.rep) {
        const k = Number(b.dataset.rep), v = lire(k);
        erreur[k] = v === undefined ? "Choisissez ou écrivez d'abord votre réponse." : "";
        if (v !== undefined) { saisie[k] = v; confirme[k] = true; }
        rendre();
        const f = el.querySelector('[data-envoi="' + k + '"]'); if (f) f.focus({ preventScroll: true });
        return;
      }
      if (b.dataset.non) { delete confirme[Number(b.dataset.non)]; return rendre(); }
      if (b.dataset.envoi && !occupe) {
        const k = Number(b.dataset.envoi), v = saisie[k];
        if (v === undefined || !opts.envoyer) return;
        occupe = true; b.disabled = true;
        let r;
        try { r = await opts.envoyer(k, v); } catch (e) { r = { status: 0, j: {} }; }
        occupe = false; delete confirme[k];
        const j = (r && r.j) || {};
        if (r && r.status === 200) { delete saisie[k]; erreur[k] = ""; }
        else erreur[k] = refus(j.error) || "Le serveur ne répond pas : votre essai n'est pas compté, réessayez.";
        if (j.enquete) Q = j.enquete;
        rendre();
      }
    });

    const bloc = { maj(enquete) { Q = enquete || null; rendre(); } };
    el.pharmacoEnquete = { bloc, options(o) { opts = o || {}; } };
    return bloc;
  }

  window.PharmacoEnquete = { monter };
})();
