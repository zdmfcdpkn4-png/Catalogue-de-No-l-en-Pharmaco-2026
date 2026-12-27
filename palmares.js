/* Palmarès regroupé : les brigades puis les joueurs, en tête de la page Palmarès (#vote), avant les jeux (vote.js).
   Chargé à la demande par vote.js, qui lui donne la zone, le code employé par la page et le dessin de la médaille :
   PharmacoPalmares.monter(el, { code, medaille }) rend { charger() }.
   Tout vient de /api/enigme, avec le code d'équipe : classement individuel (pts, pq questions, pj jeux d'adresse, pe enquête)
   et brigades (moy, mq, mj, enq, tot), déjà calculés par le serveur sur les seules portes closes. Rien n'est écrit, rien
   n'est demandé sans code. Groupe restreint : pas de brigade, le classement de ses joueurs seulement.
   Statistiques par épreuve : quatre tuiles par section (général, questions, jeux d'adresse, enquête) nomment le premier
   de chaque épreuve ; un toucher reclasse la liste sur cette épreuve. Avatars et emblèmes : participants.js.
   Cérémonie de remise des médailles (demande du pharmacien, 4 décembre) : à chaque nouveau classement (nombre de portes
   closes), une fois par joueur et par appareil, les trois premières brigades puis les trois premiers joueurs montent sur
   les marches (3e, 2e, 1er) et reçoivent leur médaille au logo, chacun avec sa pastille d'évolution, puis la suite du
   classement monte et défile d'elle-même (demande du pharmacien, 4 décembre : tous les rangs, 30 s au plus en tout), en
   plein écran ; fanfare de 30 s coupée par défaut, bouton « Son » ; « Passer » l'arrête, « Revoir la cérémonie » la rejoue. Trace sur l'appareil seulement (clé pm-ceremonie,
   rangée par joueur avec PharmacoAcces.cle), aucun appel serveur de plus. Mouvement réduit : podiums et listes posés, sans animation ni défilement.
   Remise des prix (décisions du pharmacien, 5 décembre), dans la même scène plein écran : le 25 dès minuit (jour du serveur, vote
   clos), les jeux du vote de la Hype (une médaille par catégorie, puis la Hype d'or) ; quand les 25 portes sont closes (le 31 dès
   minuit), l'enquête (brigades sur leurs seuls points d'enquête ; joueurs dans le groupe restreint), les brigades, puis les joueurs
   (3e et 2e, puis certificat de libération et coupe pour le 1er, puis toute la promotion). Une fois par joueur et par appareil
   chacune (clé pm-prix), boutons « Remise des prix » pour la rejouer ; elle passe avant la cérémonie du jour. Morceau de 2 min
   (audio/remise-des-prix.mp3), coupé par défaut ; le 31, il est calé pour finir sur son accord final. Rien de l'enquête au-delà
   des points.
   Détail par famille (demande du pharmacien, 13 décembre) : bouton « Détail par famille » dans la barre du haut, dès la première
   clôture ; il charge palmares-familles.js, qui ouvre sa fenêtre et lit /api/enigme avec `detail: true`. Le palmarès n'en change pas. */
(() => {
  const API = "/api/enigme";
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase();
  const un = n => Math.round(n * 10) / 10, dec = n => String(un(n)).replace(".", ",");
  const pts = n => dec(n) + " pts", pl = (n, s, p) => n + " " + (n > 1 ? p : s), ord = n => n + (n === 1 ? "er" : "e");
  const classer = (A, val) => { const S = A.map(x => ({ x, v: val(x) })).sort((a, b) => b.v - a.v); let r = 0; S.forEach((o, i) => { if (!i || o.v !== S[i - 1].v) r = i + 1; o.r = r; }); return S; };
  const EPREUVES = [["gen", "Général"], ["q", "Réflexion"], ["j", "Jeux d'adresse"], ["e", "Enquête"]];
  // « Réflexion » (demande du pharmacien, 21 décembre : « Questions » couvrait aussi le Pharmadoku et le blind test) : l'épreuve garde
  // ses points (pq) et se détaille dans les tiroirs en questions, Pharmadoku, blind test (pqq, pct, pbt du serveur, lus avec `detail`).
  // Enquête hors du classement individuel à l'affichage (demande du pharmacien, 21 décembre : elle est collective) : ni tuile, ni
  // légende, ni jauge dans la section des joueurs ; ses points restent dans leur total (règle inchangée) et une ligne du tiroir le
  // dit. Le groupe restreint, où l'enquête se joue chacun pour soi, la range dans la réflexion comme les brigades (24 décembre).
  // Trophées de la section des joueurs : [épreuve, libellé, champ du joueur, jour du serveur à partir duquel il paraît]. Le blind test
  // attend le 26 décembre, J+5 de sa première séance (demande du pharmacien, 21 décembre).
  // Rangée repliée par défaut (demande du pharmacien, 21 décembre : l'apparence de base ne change pas) : un toucher sur la tuile
  // « Réflexion » des joueurs la déplie dessous, une tuile par sous-épreuve, qui nomme son premier et reclasse la liste.
  const TROPHEES = [["qq", "Quiz", "pqq", 0], ["c", "Pharmadoku", "pct", 0], ["b", "Blind test", "pbt", 21]];
  const trophees = (L, jour) => TROPHEES.filter(t => (jour || 0) >= t[3] && L.some(x => x[t[2]] !== undefined));
  const legende = (enq, brig) => '<p class="pl-leg" aria-hidden="true"><span style="--c:var(--li)">réflexion : quiz, Pharmadoku, blind test' + (brig ? ", enquête" : "") + '</span><span style="--c:var(--or)">jeux d\'adresse</span>' + (enq ? '<span style="--c:var(--pressed)">enquête</span>' : "") + "</p>";

  const chargerW = () => new Promise((ok, ko) => {
    if (window.PharmacoParticipants) return ok();
    const sc = document.createElement("script");
    sc.src = "participants.js"; sc.onload = () => (window.PharmacoParticipants ? ok() : ko()); sc.onerror = ko;
    document.head.appendChild(sc);
  });

  const CSS = `
.pl [hidden]{display:none!important}
.pl-nav{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0 0}
.pl-nav a{display:flex;align-items:center;gap:8px;padding:6px 16px 6px 8px;border:2.5px solid var(--line);border-radius:999px;background:var(--surface);color:var(--on-surface);font:800 1rem var(--display);text-decoration:none;box-shadow:3px 3px 0 var(--shadow)}
.pl-nav .vt-med{width:30px;height:auto}
.pl-nav .pl-famb{position:relative;display:flex;align-items:center;gap:8px;padding:6px 16px 6px 6px;border:2.5px solid var(--line);border-radius:999px;background:#ECD567;color:#26076D;font:800 1rem var(--display);cursor:pointer;box-shadow:3px 3px 0 var(--shadow)}
.pl-nav .pl-famb img{width:32px;height:32px;filter:drop-shadow(0 2px 0 rgba(8,0,31,.3))}
.pl-nav .pl-famb em{position:absolute;top:-9px;right:-6px;padding:0 6px;border-radius:6px;background:#EC7739;color:#26076D;font:700 .68rem var(--mono);font-style:normal}
.pl-nav .pl-famb.neuf{animation:plHalo 2.4s ease-in-out infinite}
@keyframes plHalo{50%{box-shadow:3px 3px 0 var(--shadow),0 0 0 6px rgba(236,213,103,.35)}}
@media(prefers-reduced-motion:reduce){.pl-nav .pl-famb.neuf{animation:none}}
.pl-nav .pl-revoir,.pl-nav .pl-prixb{display:flex;align-items:center;gap:8px;padding:6px 16px 6px 8px;border:2.5px solid var(--line);border-radius:999px;background:#ECD567;color:#26076D;font:800 1rem var(--display);cursor:pointer;box-shadow:3px 3px 0 var(--shadow)}
@media(max-width:560px){.pl-nav .pl-revoir,.pl-nav .pl-famb{gap:5px;padding:5px 10px 5px 5px;font-size:clamp(.72rem,3.35vw,.95rem);white-space:nowrap}.pl-nav .pl-revoir .vt-med{width:24px}.pl-nav .pl-famb img{width:24px;height:24px}}
@media(max-width:430px){.pl-nav{gap:8px}.pl-nav a{padding:5px 11px 5px 6px;font-size:.94rem}}
/* Cérémonie : scène de gala (projecteurs, reflet au sol), podium en volume repris de vote.js, entrées et médailles animées. */
.pl-cer{position:relative;isolation:isolate;overflow:hidden;margin:18px 0 0;padding:16px 10px 14px;border:3px solid #08001F;border-radius:22px;color:#FFF6DC;background:radial-gradient(55% 45% at 50% -5%,rgba(255,228,150,.42),rgba(255,228,150,0) 72%),radial-gradient(70% 34% at 50% 104%,rgba(246,200,60,.32),rgba(246,200,60,0) 72%),linear-gradient(180deg,#3B169C 0,#1B0758 58%,#0D0232 100%);box-shadow:6px 6px 0 #08001F;transition:opacity .45s}
.pl-cer.fin{opacity:0}
.pl-cer-fx{position:absolute;inset:0;z-index:-1;pointer-events:none;background:conic-gradient(from 148deg at 4% -6%,rgba(255,224,140,0) 0deg,rgba(255,224,140,.24) 7deg,rgba(255,224,140,0) 17deg),conic-gradient(from 195deg at 96% -6%,rgba(255,224,140,0) 0deg,rgba(255,224,140,.24) 10deg,rgba(255,224,140,0) 17deg);filter:blur(4px)}
.pl-cer-sc{transition:opacity .3s}.pl-cer-sc.sort{opacity:0}
.pl-cer-t{margin:0;text-align:center}
.pl-cer-t span{display:block;font:600 .72rem var(--mono);letter-spacing:.14em;text-transform:uppercase;color:#ECD567}
.pl-cer-t b{display:block;margin-top:2px;font:800 1.55rem/1.1 var(--display);color:#FFF6DC;text-shadow:0 0 18px rgba(246,200,60,.55),3px 3px 0 #08001F}
.pl .pl-cer .vt-pod{margin-top:4px;background:radial-gradient(60% 55% at 50% 40%,rgba(255,236,170,.28),rgba(255,236,170,0) 72%)}
.pl-cer .vt-step{position:relative}.pl-cer .vt-step ul{position:relative;z-index:2}
.pl-cer .vt-step li b{color:#FFF6DC;text-shadow:0 1px 2px #000,0 0 8px rgba(0,0,0,.6)}
.pl-cer .vt-step li em{order:-1;font:800 .8rem var(--display);font-style:normal;color:#ECD567}
.pl-cer .vt-step.recu.s1 ul{filter:drop-shadow(0 0 16px rgba(255,226,140,.85))}
.pl-cer-b{display:flex;justify-content:center;gap:10px;margin:8px 0 0}
.pl-cer-b .pl-son{display:inline-flex;align-items:center;gap:6px}.pl-son svg{width:20px;height:20px;flex:0 0 auto}.pl-son .on,.pl-son[aria-pressed="true"] .off{display:none}.pl-son[aria-pressed="true"] .on{display:inline}
.pl-cer.anime .vt-step{opacity:0;transform:translateY(46px);transition:opacity .45s,transform .6s cubic-bezier(.2,1.4,.4,1)}
.pl-cer.anime .vt-step.on{opacity:1;transform:none}
.pl-cer.anime .vt-step ul li{opacity:0}
.pl-cer.anime .vt-step ul li.monte{animation:plMonte .7s cubic-bezier(.3,1.5,.5,1) both}
.pl-cer.anime .vt-step .pl-exq,.pl-cer.anime .vt-step .pl-exa .gd{opacity:0}
.pl-cer.anime .vt-step .pl-exq.monte,.pl-cer.anime .vt-step .pl-exa .gd.monte{animation:plMonte .7s cubic-bezier(.3,1.5,.5,1) both}
.pl-cer.anime .vt-step .pl-exa .gd:nth-child(2){animation-delay:.12s}.pl-cer.anime .vt-step .pl-exa .gd:nth-child(n+3){animation-delay:.24s}
.pl-cer .vt-step.ex ul{position:static}.pl-cer .vt-step .pl-exq{position:relative;z-index:2;border-color:#08001F;box-shadow:0 2px 0 #08001F}
.pl-cer.anime .vt-socle .vt-med{opacity:0}
.pl-cer.anime .vt-socle .vt-med.pose{animation:plMedaille .85s cubic-bezier(.3,1.6,.5,1) both}
.pl-cer.anime .vt-socle>span:last-child{opacity:0;transition:opacity .4s}
.pl-cer.anime .vt-step.recu .vt-socle>span:last-child{opacity:1}
@keyframes plMonte{0%{opacity:0;transform:translateY(-130px) scale(.5)}60%{opacity:1;transform:translateY(6px) scale(1.07)}100%{opacity:1;transform:none}}
@keyframes plMedaille{0%{opacity:0;transform:translateY(-60px) rotate(-35deg) scale(.4)}55%{opacity:1;transform:translateY(4px) rotate(12deg) scale(1.18)}80%{transform:rotate(-6deg) scale(.96)}100%{opacity:1;transform:none}}
.pl-cer-cf{position:absolute;inset:0;z-index:3;pointer-events:none}
.pl-cer-cf i{position:absolute;top:34%;left:50%;width:12px;height:6px;border-radius:1px;background:var(--c);opacity:0}
.pl-cer-cf.vole i{animation:plConf 1.7s cubic-bezier(.15,.7,.4,1) forwards}
@keyframes plConf{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}
.pl-cer.fixe .pl-cer-sc+.pl-cer-sc{margin-top:14px}
/* Suite du classement dans la cérémonie : le podium se replie en un rappel, la liste monte puis défile d'elle-même. */
.pl-cer-rec,.pl-cer-suite{display:none}
.pl-cer-sc .pl-pod{transition:opacity .4s,transform .4s}.pl-cer-sc.replie .pl-pod{opacity:0;transform:scale(.92) translateY(-12px)}.pl-cer-sc.suite .pl-pod{display:none}
.pl-cer-sc.suite .pl-cer-rec{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;margin:8px 0 10px;font:800 .95rem var(--display);color:#FFF6DC}
.pl-cer-rec span{display:inline-flex;align-items:center;gap:6px}.pl-cer-rec .vt-med{width:26px;height:auto}
.pl-cer-sc.suite .pl-cer-suite,.pl-cer.fixe .pl-cer-suite{display:grid}
.pl-cer-suite{gap:6px;max-width:580px;max-height:min(56vh,520px);margin:0 auto;padding:2px 4px 6px;list-style:none;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.pl-cer.fixe .pl-cer-suite{max-height:none;margin-top:12px}
.pl-cer-suite>li{display:flex;align-items:center;gap:9px;padding:6px 10px;border:1.5px solid rgba(236,213,103,.28);border-radius:12px;background:rgba(255,251,242,.09);color:#FFF6DC}
.pl-cer-suite>li.me{border-color:#ECD567;background:rgba(236,213,103,.3)}
.pl-cer-suite>li>i{flex:0 0 2.3em;font:800 .9rem var(--display);font-style:normal;color:#ECD567;font-variant-numeric:tabular-nums}
.pl .pl-cer-suite .pl-av,.pl .pl-cer-suite .pl-emb{width:32px;height:32px;flex:0 0 auto}
.pl-cs-n{flex:1 1 0;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:3px 6px}.pl-cs-n b{min-width:0;font-weight:800;overflow-wrap:anywhere}
.pl-cs-n em{font:600 .64rem var(--mono);font-style:normal;text-transform:uppercase;padding:1px 6px;border-radius:6px;background:#ECD567;color:#26076D}
.pl-cer-suite>li>span:last-child{flex:0 0 auto;font:600 .8rem var(--mono);white-space:nowrap}
@keyframes plSuite{from{opacity:0;transform:translateY(18px)}}
/* Remise des prix : rideau, certificat de libération tamponné, coupe, tableau d'honneur. */
.pl-cer.plein>.pl-px{width:100%;max-width:680px;margin:auto auto 0;transition:opacity .32s}.pl-px.sort{opacity:0}
.pl-rideau{position:absolute;inset:0;z-index:4;display:flex;pointer-events:none}
.pl-rideau i{flex:1;background:repeating-linear-gradient(90deg,#7A0F24 0 14px,#B5223D 22px,#7A0F24 36px);box-shadow:inset 0 -30px 40px rgba(0,0,0,.4);transition:transform 1.4s cubic-bezier(.6,0,.2,1)}
.pl-rideau.ouvert i:first-child{transform:translateX(-102%)}.pl-rideau.ouvert i:last-child{transform:translateX(102%)}.pl-cer.fixe .pl-rideau{display:none}
.pl-px-p{max-width:32ch;margin:10px auto 0;text-align:center;color:#EDE6FF}
.pl-cer .pl-cov{display:block;width:auto;max-width:96px;height:74px;margin:0 auto;object-fit:contain;filter:drop-shadow(0 6px 6px rgba(0,0,0,.45))}
.pl-certif{position:relative;width:min(320px,88%);margin:14px auto 0;padding:16px 14px 46px;border:3px double #26076D;border-radius:10px;background:#FFFBF2;color:#26076D;text-align:left;font:600 .86rem/1.5 var(--mono);box-shadow:6px 6px 0 #08001F;opacity:0;transform:translateY(40px) rotate(-2deg);transition:transform .7s cubic-bezier(.3,1.4,.5,1),opacity .4s}
.pl-certif.vu{opacity:1;transform:rotate(-2deg)}.pl-certif.part{opacity:0;transform:translateY(-140%) rotate(-8deg);transition:transform .6s ease-in,opacity .6s}
.pl-certif h4{margin:0 0 6px;padding-bottom:4px;border-bottom:2px solid #26076D;font:800 1.05rem var(--display);text-align:center}
.pl-tampon{position:absolute;right:10px;bottom:10px;padding:2px 10px;border:3px solid #AE3A2C;border-radius:8px;color:#AE3A2C;font:800 1.1rem var(--display);opacity:0;transform:rotate(-14deg) scale(2.4);transition:transform .35s cubic-bezier(.5,0,.6,1.6),opacity .2s}
.pl-tampon.pose{opacity:1;transform:rotate(-14deg) scale(1)}
.pl-laur{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:10px;text-align:center;opacity:0;transform:scale(.6);transition:opacity .5s,transform .8s cubic-bezier(.3,1.6,.5,1)}
.pl-laur.vu,.pl-cer.fixe .pl-laur{opacity:1;transform:none}.pl-cer.fixe .pl-certif{display:none}
.pl-laur>span{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.pl-cer .pl-laur .pl-cov{max-width:150px;height:128px}.pl .pl-laur .pl-av{width:104px;height:104px}
.pl-laur b{font:800 clamp(1.5rem,6vw,1.9rem)/1.1 var(--display);color:#FFF6DC;text-shadow:0 0 18px rgba(246,200,60,.6),3px 3px 0 #08001F}
.pl-laur small{font-size:.95rem;color:#EDE6FF}.pl-coupe{width:84px;height:auto;filter:drop-shadow(0 0 18px rgba(246,200,60,.6))}
.pl-recap{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;max-width:420px;margin:12px auto 0}
.pl-recap>div{padding:8px;border:1.5px solid rgba(236,213,103,.4);border-radius:12px;background:rgba(255,251,242,.08);color:#FFF6DC;font:700 .9rem/1.25 var(--display);text-align:center;overflow-wrap:anywhere}
.pl-cer .pl-recap .pl-cov{height:48px;margin-bottom:4px}.pl .pl-recap .pl-av,.pl .pl-recap .pl-emb{display:block;width:46px;height:46px;margin:0 auto 4px}
.pl-recap small{display:block;font:600 .74rem var(--mono);color:#ECD567}.pl-recap .grand{grid-column:1/-1;background:rgba(236,213,103,.22)}
.pl-cer.anime .pl-recap>div{animation:plSuite .45s cubic-bezier(.2,1.2,.4,1) backwards;animation-delay:calc(var(--k,0)*90ms)}
.pl-cer.fixe .pl-px-b+.pl-px-b{margin-top:18px;padding-top:14px;border-top:1px dashed rgba(236,213,103,.35)}
.pl-cer.anime .pl-cer-sc.suite .pl-cer-suite>li{animation:plSuite .45s cubic-bezier(.2,1.2,.4,1) backwards;animation-delay:calc(var(--k,0)*60ms)}
@media (prefers-reduced-motion:reduce){.pl-cer,.pl-cer *{animation:none!important;transition:none!important}}
/* Plein écran (demande du pharmacien, 4 décembre) : la scène couvre l'écran, au-dessus du menu, sur la seule page Palmarès. */
.pl-cer.plein{position:fixed;inset:0;z-index:1100;display:flex;flex-direction:column;margin:0;padding:max(18px,env(safe-area-inset-top)) 12px max(18px,env(safe-area-inset-bottom));border:0;border-radius:0;box-shadow:none;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain}
.pl-cer.plein>.pl-cer-sc,.pl-cer.plein>.pl-cer-b{width:100%;max-width:680px;margin-left:auto;margin-right:auto}
.pl-cer.plein>.pl-cer-sc:nth-child(2){margin-top:auto}.pl-cer.plein>.pl-cer-b{margin-bottom:auto;padding-top:6px}
.pl-cer.plein .pl-cer-t span{font-size:.8rem}.pl-cer.plein .pl-cer-t b{font-size:clamp(1.7rem,7vw,2.6rem)}
html:not(.vt-on) .pl-cer.plein{display:none}html.vt-on.pl-cer-on,html.vt-on.pl-cer-on body{overflow:hidden}
.pl-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 28px;align-items:start;margin-top:18px}
.pl-duo.solo{grid-template-columns:minmax(0,640px)}
.pl-h{display:flex;align-items:center;gap:12px}.pl-h>.vt-med{width:46px;height:auto;flex:0 0 auto}
.pl-h3{margin:30px 0 -6px;scroll-margin-top:12px}.pl-h3 h3{margin:0;font:800 1.5rem/1.1 var(--display);color:#fff;text-shadow:3px 3px 0 var(--shadow)}
.pl-sec{scroll-margin-top:12px}
.pl-d{margin:12px 0 0}
.pl-mb summary{display:inline-flex;align-items:center;gap:6px;min-height:24px;margin-top:4px;cursor:pointer;font:600 .68rem var(--mono);color:var(--muted);text-decoration:underline;text-underline-offset:3px}
.pl-mb summary::-webkit-details-marker{display:none}
.pl-mb ul{list-style:none;display:grid;gap:4px;margin:6px 0 2px;padding:0}
.pl-mb li{display:flex;align-items:center;gap:8px;padding:3px 8px;border-radius:10px;background:var(--foil-a);min-width:0}.pl-mb li.me{background:var(--mu)}
.pl-mb li i{flex:0 0 2.6em;font:800 .8rem var(--display);font-style:normal;font-variant-numeric:tabular-nums}.pl-mb li b{flex:1 1 auto;min-width:0;font-weight:800;font-size:.86rem;overflow-wrap:anywhere}
.pl-mb li span{flex:0 0 auto;font:600 .74rem var(--mono);white-space:nowrap}.pl .pl-mb .pl-av{width:28px;height:28px}
.pl-dep{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px 8px;margin:14px 0 0;padding:0}
.pl-dep li{display:grid;justify-items:center;gap:4px;padding:8px 4px;border:2.5px solid var(--line);border-radius:14px;background:#fff;text-align:center;min-width:0}
.pl-dep li.me{background:var(--mu)}.pl-dep b{max-width:100%;font-weight:800;font-size:.82rem;line-height:1.15;overflow-wrap:anywhere}
.pl .pl-av{display:block;width:44px;height:44px;flex:0 0 auto}.pl-av0{border-radius:50%;border:2.5px dashed var(--line);background:var(--foil-a)}
.pl .pl-emb{display:block;width:40px;height:40px;flex:0 0 auto;object-fit:contain}
.pl .pl-pod .gd{position:relative;z-index:2;width:84px;height:84px;filter:drop-shadow(0 9px 5px rgba(38,7,109,.5))}.pl .pl-pod .s1 .gd{width:104px;height:104px}
.pl-pod li:last-child .gd{top:11px}
.pl-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:6px}
.pl-tuile{--ep:#ECD567;--ept:#26076D;display:grid;grid-template-rows:auto auto 1fr auto;justify-items:center;align-content:start;gap:4px;min-width:0;padding:0 4px 9px;overflow:hidden;border:2.5px solid var(--line);border-radius:14px;background:linear-gradient(#fff,#FBF6FF);color:var(--on-surface);font:inherit;cursor:pointer;box-shadow:0 6px 10px -6px rgba(38,7,109,.35);transition:transform .12s}
.pl-tuile.t-q{--ep:#E5B4D9}.pl-tuile.t-j{--ep:#EC7739}.pl-tuile.t-e{--ep:#26076D;--ept:#fff}.pl-tuile.t-qq{--ep:#F0CBE6}.pl-tuile.t-c{--ep:#8FCDF2}.pl-tuile.t-b{--ep:#9EDDB5}
@media(hover:hover){.pl-tuile:hover{transform:translateY(-2px)}}
.pl-tuile[aria-pressed="true"]{background:linear-gradient(#FFF6C9,var(--mu));box-shadow:3px 3px 0 var(--shadow)}
.pl-tuile small{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:calc(100% + 8px);min-height:30px;margin:0 -4px 3px;padding:4px 4px;border-bottom:2.5px solid var(--line);background:var(--ep);color:var(--ept);font:700 .64rem/1.15 var(--mono);letter-spacing:.04em;text-transform:uppercase;text-align:center}
.pl-tuile b{align-self:center;max-width:100%;font-weight:800;font-size:.84rem;line-height:1.1;overflow-wrap:anywhere;text-align:center}
.pl-tuile i{padding:2px 9px;border-radius:999px;background:var(--line);color:#fff;font:700 .7rem var(--mono);font-style:normal;white-space:nowrap}
.pl-tuile.vide i{background:none;color:var(--muted)}
.pl-tv{position:relative;display:flex;justify-content:center;align-items:center;min-height:50px}
.pl .pl-tuile .pl-av,.pl .pl-tuile .pl-emb{width:48px;height:48px;filter:drop-shadow(0 4px 3px rgba(38,7,109,.3))}
.pl .pl-tuile .pl-tv.ex .pl-av,.pl .pl-tuile .pl-tv.ex .pl-emb{width:38px;height:38px;margin:0 -5px}
.pl-tv em{font:700 .7rem var(--mono);font-style:normal;margin-left:8px}
.pl-tv .pl-t1{position:absolute;right:-9px;bottom:-2px;display:grid;place-items:center;width:19px;height:19px;margin:0;border:2px solid var(--line);border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFF6C2,#F2C232 60%,#C8900E);color:#26076D;font-size:.62rem}
.pl-tn{max-width:100%;font-size:.66rem;line-height:1.15;color:var(--muted);text-align:center;overflow-wrap:anywhere}
@media(prefers-reduced-motion:reduce){.pl-tuile{transition:none}}
/* Téléphone large (401 à 639 px ; demande du pharmacien, 15 décembre) : quatre tuiles côte à côte rognaient la quatrième ;
   elles gardent une largeur lisible et la rangée coulisse au doigt. Jusqu'à 400 px, la grille de deux sur deux reste. */
@media(min-width:401px) and (max-width:639px){.pl-stats{display:flex;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding-inline:2px;padding:3px 2px 8px;scrollbar-width:thin}.pl-stats>.pl-tuile{flex:0 0 136px;scroll-snap-align:start}}
.pl-soust{margin:10px 0 0;font:600 .68rem var(--mono);text-transform:uppercase;color:var(--muted)}.pl-stats.pl-sous{grid-template-columns:repeat(auto-fit,minmax(88px,1fr));margin-top:4px;padding-left:10px;border-left:4px solid var(--li)}@media(min-width:401px) and (max-width:639px){.pl-stats.pl-sous>.pl-tuile{flex:1 1 0;min-width:0}}@media(max-width:400px){.pl-stats.pl-sous{grid-template-columns:repeat(auto-fit,minmax(88px,1fr))}}
.pl-stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.pl-stats.n5{grid-template-columns:repeat(5,minmax(0,1fr))}.pl-stats.n6{grid-template-columns:repeat(6,minmax(0,1fr))}@media(max-width:400px){.pl-stats.n6{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:400px){.pl-stats.n5{grid-template-columns:repeat(2,minmax(0,1fr))}.pl-stats.n5>.pl-tuile:first-child{grid-column:1/-1}}@media(min-width:401px) and (max-width:639px){.pl-stats.n3>.pl-tuile{flex:1 1 0;min-width:0}}@media(max-width:400px){.pl-stats.n3{grid-template-columns:repeat(2,minmax(0,1fr))}.pl-stats.n3>.pl-tuile:first-child{grid-column:1/-1}}
.pl-leg{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0 0;font:600 .68rem var(--mono);text-transform:uppercase;color:var(--muted)}
.pl-leg span::before{content:"";display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:50%;background:var(--c);border:1.5px solid var(--line)}
.pl-list{display:grid;gap:8px;margin:8px 0 0;padding:0;list-style:none}
.pl-ln{display:flex;align-items:center;gap:10px;padding:7px 10px;background:#fff;border:2.5px solid var(--line);border-radius:14px;box-shadow:0 6px 10px -6px rgba(38,7,109,.35)}
.pl-ln.me{background:var(--mu)}.pl-ln>div{flex:1 1 auto;min-width:0}.pl-ln>.vt-med{width:34px;height:auto}
.pl-ln p{display:flex;align-items:baseline;gap:8px;margin:0;line-height:1.15}.pl-ln p b{min-width:0;font-weight:800;overflow-wrap:anywhere}.pl-ln p span{margin-left:auto;font:600 .8rem var(--mono);white-space:nowrap}
.pl-ln em{flex:0 0 auto;font:600 .64rem var(--mono);font-style:normal;text-transform:uppercase;padding:1px 6px;border-radius:6px;background:var(--pressed);color:var(--pressed-on)}
.pl-ln small{font:600 .68rem var(--mono);color:var(--muted)}.pl .pl-emb.pt{width:28px;height:28px}
.pl-rk{display:grid;place-items:center;flex:0 0 auto;width:34px;height:34px;border-radius:50%;border:2.5px solid var(--line);background:var(--foil-a);font:800 .95rem/1 var(--display);font-variant-numeric:tabular-nums}
.pl-bar{display:flex;height:9px;margin-top:5px;border-radius:999px;background:var(--foil-a);overflow:hidden;box-shadow:inset 0 2px 2px rgba(38,7,109,.25)}
.pl-bar u{display:block;height:100%}.pl-bar .q{background:var(--li)}.pl-bar .j{background:var(--or)}.pl-bar .e{background:var(--pressed)}.pl-bar .qq{background:#F0CBE6}.pl-bar .c{background:#8FCDF2}.pl-bar .b{background:#9EDDB5}
.pl-gap{text-align:center;font-weight:800;color:var(--muted)}
.pl-moi{display:flex;align-items:center;gap:12px;margin:12px 0;padding:10px 12px;border:2.5px solid var(--line);border-radius:14px;background:var(--mu);box-shadow:3px 3px 0 var(--shadow)}
.pl-moi b{display:block;font-weight:800}.pl-moi small{font-size:.84rem}
.pl-evo{display:flex;align-items:center;gap:8px;margin:5px 0 0;font-size:.84rem;font-weight:800}
.pl-ln p .vt-evo{margin-left:2px}.pl-mb li .vt-evo{flex:0 0 auto}
.pl-ln p{flex-wrap:wrap;row-gap:3px}
/* Tiroirs (proposition A retenue par le pharmacien, 4 décembre) : un toucher sur la ligne déplie ses détails. */
.pl-ln[data-t]{position:relative;flex-wrap:wrap;padding-bottom:15px;cursor:pointer;transition:box-shadow .3s,transform .3s}.pl-ln>div{flex:1 1 0}
.pl-ln.ouvert{box-shadow:0 14px 22px -10px rgba(38,7,109,.55);transform:translateY(-2px)}
.pl-tg{all:unset;cursor:pointer;overflow-wrap:anywhere}.pl-tg:focus-visible{outline:3px solid var(--or);outline-offset:2px;border-radius:4px}
.pl-poi{position:absolute;left:50%;bottom:3px;display:grid;place-items:center;width:30px;height:12px;margin-left:-15px;border-radius:999px;background:var(--foil-a);color:var(--on-surface);transition:transform .35s,background .35s}
.pl-poi svg{width:11px;height:8px}.pl-ln.ouvert .pl-poi{transform:rotate(180deg);background:var(--mu)}
.pl-ln>.pl-tir{flex:0 0 100%;display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.9,.3,1)}.pl-ln.ouvert .pl-tir{grid-template-rows:1fr}
.pl-tir>div{overflow:hidden;visibility:hidden;transition:visibility 0s .45s}.pl-ln.ouvert .pl-tir>div{visibility:visible;transition-delay:0s}
.pl-tir-in{margin-top:8px;padding:8px 2px 2px;border-top:2px dashed var(--li);cursor:default}
.pl-jg{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 10px;align-items:center;font-size:.86rem}
.pl-jg .pl-js{font-size:.76rem;color:var(--muted)}.pl-jg span.pl-js:not(.pl-jb):not(.pl-jv){padding-left:14px}.pl-jg .pl-jb.pl-js{height:6px;opacity:.75}
.pl-jg small{display:block;font:600 .7rem var(--mono);color:var(--muted);white-space:nowrap}
.pl-jb{position:relative;height:10px;border-radius:999px;background:var(--foil-a);box-shadow:inset 0 2px 2px rgba(38,7,109,.25);overflow:hidden}
.pl-jb u{position:absolute;inset:0 auto 0 0;border-radius:999px;transform-origin:left;transition:transform .7s cubic-bezier(.2,.9,.3,1)}
.pl-tir.ferme .pl-jb u{transform:scaleX(0)}
.pl-jv{font:600 .78rem var(--mono);white-space:nowrap;font-variant-numeric:tabular-nums}
.pl-pc{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 0}.pl-pc span{padding:2px 9px;border-radius:999px;background:var(--foil-a);font:600 .74rem var(--mono)}
.pl-st{margin:0;font:600 .72rem var(--mono);color:var(--muted)}
.pl-pile{display:flex;height:18px;margin:4px 0 3px;border:2px solid var(--line);border-radius:7px;overflow:hidden}.pl-pile u{display:block;height:100%;transition:flex-grow .7s cubic-bezier(.2,.9,.3,1)}
.pl-tir.ferme .pl-pile u{flex-grow:0!important}
.pl-lg{display:flex;flex-wrap:wrap;gap:2px 10px;margin:0 0 8px;font:600 .72rem var(--mono)}.pl-lg i{display:inline-block;width:9px;height:9px;margin-right:4px;border-radius:3px;background:var(--c)}
@keyframes plEntre{from{opacity:0;transform:translateY(14px)}}
.pl-list.attend .pl-ln{opacity:0}.pl-list.entre .pl-ln{animation:plEntre .5s cubic-bezier(.2,.9,.3,1.2) backwards;animation-delay:calc(var(--i,0)*45ms)}
@media (prefers-reduced-motion:reduce){.pl-list.attend .pl-ln{opacity:1}.pl-list .pl-ln,.pl-tir,.pl-tir *,.pl-poi{animation:none!important;transition:none!important}}
@media (max-width:560px){.pl-mb li:has(.vt-evo){display:grid;grid-template-columns:1.7rem 28px minmax(0,1fr);column-gap:6px;row-gap:2px}.pl-mb li:has(.vt-evo)>i,.pl-mb li:has(.vt-evo)>.pl-av{grid-row:1/3}.pl-mb li:has(.vt-evo)>b{grid-column:3}.pl-mb li:has(.vt-evo)>.vt-evo{grid-column:3;grid-row:2;justify-self:start}.pl-mb li:has(.vt-evo)>span:not(.vt-evo){grid-column:3;grid-row:2;justify-self:end}}
.pl-pod .vt-step li .vt-evo{order:-1}
.pl-pod .vt-step.ex{flex-grow:1.35;max-width:44%}
.pl-exq{margin:0 0 6px;padding:2px 9px;border:2px solid var(--line);border-radius:999px;background:#ECD567;color:var(--line);font:800 .66rem var(--display);letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;box-shadow:0 2px 0 var(--line)}
.pl-pod .vt-step.ex ul{gap:3px}.pl-pod .vt-step.ex li{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 5px}
.pl-pod .vt-step.ex li b{order:0;font-size:.8rem}.pl-pod .vt-step.ex li .vt-evo{order:0}
.pl-exa{position:relative;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;width:100%;margin-top:8px;padding:0 2px}
.pl .pl-pod .pl-exa .gd{top:11px;width:66px;height:66px;margin:0 -7px}.pl .pl-pod .ex3 .pl-exa .gd{width:52px;height:52px;margin:0 -8px}
.pl .pl-pod .pl-exa .gd:nth-child(n+4){margin-top:-14px}.pl .pl-pod .pl-exa .gd:nth-child(even){z-index:3}
.pl-more{margin:10px 0 0;text-align:center}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media(max-width:860px){.pl-duo{grid-template-columns:minmax(0,1fr)}}
@media(max-width:400px){.pl-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.pl .pl-pod .gd{width:62px;height:62px}.pl .pl-pod .s1 .gd{width:78px;height:78px}.pl .pl-pod .pl-exa .gd{width:52px;height:52px;margin:0 -6px}.pl .pl-pod .ex3 .pl-exa .gd{width:42px;height:42px;margin:0 -7px}.pl-pod .vt-step.ex li b{font-size:.74rem}}`;

  function monter(zone, o) {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    zone.classList.add("pl");
    zone.innerHTML = '<div class="pl-cerz"></div><div class="pl-cont"></div>';
    const sceneZ = zone.firstChild, cont = zone.lastChild; // la cérémonie survit aux réaffichages du classement
    const med = o.medaille, evo = o.evolution || (() => "");
    let D = null, W = null, vue = { b: "gen", j: "gen" }, tout = false, tour = 0; const ouvertes = new Set(), tiroirs = new Set(), entrees = new Set(); let io = null;

    const barre = (P, max) => (max > 0 ? '<span class="pl-bar" aria-hidden="true">' + P.map(p => '<u class="' + p[0] + '" style="width:' + Math.max(0, p[1]) / max * 100 + '%"></u>').join("") + "</span>" : "");
    const insigne = (r, etabli) => (!etabli ? "" : r <= 3 ? med(r) : '<span class="pl-rk"><span class="sr">Rang </span>' + r + "</span>");
    const av = (x, c) => (x.a ? W.avatar(x.a, { brigade: x.b, cls: c || "pl-av" }) : '<span class="' + (c || "pl-av") + ' pl-av0" aria-hidden="true"></span>');
    const emb = (b, c) => (W.BRIGADES[b] ? W.embleme(b, c || "pl-emb") : "");
    const nomB = t => W.BRIGADES[t.b].nom;
    // Podium : les trois premiers rangs une fois des points distribués, les ex aequo sur la même marche.
    const podium = (S, sujet, nom, titre, ev) => {
      const tete = S.filter(s => s.r <= 3 && s.v > 0);
      if (!tete.length || tete.length > 6) return "";
      return '<ol class="vt-pod pl-pod" aria-label="' + titre + '">' + [1, 2, 3].map(n => {
        const T = tete.filter(s => s.r === n);
        // Ex aequo : les noms en liste serrée, les jetons côte à côte sur la marche (et non empilés en colonne).
        if (T.length > 1) return '<li class="vt-step s' + n + " ex ex" + Math.min(T.length, 3) + '"><p class="pl-exq">' + T.length + ' ex aequo</p><ul>' + T.map(s => "<li><b>" + h(nom(s.x)) + "</b>" + (ev ? ev(s.x) : "") + "</li>").join("")
          + '</ul><div class="pl-exa" aria-hidden="true">' + T.map(s => sujet(s.x)).join("") + '</div><div class="vt-socle">' + med(n) + "<span>" + pts(T[0].v) + '<span class="sr"> chacun</span></span></div></li>';
        return !T.length ? "" : '<li class="vt-step s' + n + '"><ul>' + T.map(s => "<li><b>" + h(nom(s.x)) + "</b>" + sujet(s.x) + (ev ? ev(s.x) : "") + "</li>").join("")
          + '</ul><div class="vt-socle">' + med(n) + "<span>" + pts(T[0].v) + (T.length > 1 ? '<span class="sr"> chacun, ex aequo</span>' : "") + "</span></div></li>";
      }).join("") + "</ol>";
    };
    // Cérémonie : phases (brigades puis joueurs), chacune les trois premiers rangs une fois des points distribués, ex aequo
    // sur la même marche (trois au plus, puis « +n »). Le même moteur servira à la scène du 25 (jouer(phases, options)).
    let cer = null;
    const POI = '<span class="pl-poi" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M2 2l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span>';
    const PAL = ["#EC7739", "#8E72E0", "#ECD567", "#E5B4D9", "#59CF8B", "#4FB3E8", "#F27C6B", "#B9A6F0"];
    const CONF = ["#F6C83C", "#EC7739", "#E9A6D8", "#FFFBF2", "#8E72E0", "#7BE3A0"];
    const SON = "audio/ceremonie-medailles.mp3", CLE_SON = "pm-ceremonie-son", SON_PRIX = "audio/remise-des-prix.mp3", FIN_PRIX = 117; // fin naturelle du morceau des prix (s)
    const ICONE_SON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/><path class="on" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></g></svg>';
    const phases = () => {
      if (!D || !W) return [];
      const L = D.classement || [], T = D.groupe ? [] : (D.brigades || []).filter(t => t.n > 0 && W.BRIGADES[t.b]);
      const marches = S => { const tete = S.filter(s => s.r <= 3 && s.v > 0); return tete.length ? [1, 2, 3].map(n => tete.filter(s => s.r === n)) : null; };
      // La suite : tous ceux qui ne sont pas sur le podium ; pastilles d'évolution aux mêmes conditions que dans la page.
      const clos = (D.portes || []).filter(p => p.etat === "close").length, hors = S => S.filter(s => !(s.r <= 3 && s.v > 0));
      const ev = A => { const suivi = clos > 0 && A.some(x => x.av !== undefined); return x => (!suivi ? "" : x.av === undefined ? evo(0, true) : evo(x.av - x.rang)); };
      const moi = D.prenom ? norm(D.prenom) : "", mienne = D.profil ? D.profil.b : undefined;
      const SB = classer(T, t => (t.tot !== undefined ? t.tot : t.moy) || 0), SJ = classer(L, x => x.pts || 0);
      const P = [], mb = marches(SB), mj = marches(SJ);
      if (mb) P.push({ titre: "Les brigades", marches: mb, suite: hors(SB), vis: t => emb(t.b, "pl-emb gd"), pt: t => emb(t.b), nom: nomB, evo: ev(T), moi: t => t.b === mienne, ici: "la vôtre" });
      if (mj) P.push({ titre: D.groupe ? "Les joueurs du groupe" : "Les joueurs", marches: mj, suite: hors(SJ), vis: x => av(x, "pl-av gd"), pt: x => av(x), nom: x => x.p, evo: ev(L), moi: x => Boolean(moi) && norm(x.p) === moi, ici: "vous" });
      return P;
    };
    const scene = (ph, i) => '<div class="pl-cer-sc" data-i="' + i + '"><p class="pl-cer-t"><span>Remise des médailles</span><b>' + h(ph.titre) + "</b></p>"
      + '<ol class="vt-pod pl-pod" aria-hidden="true">' + [1, 2, 3].map(n => {
        const M = ph.marches[n - 1], vus = M.slice(0, 3);
        if (!M.length) return ""; // marche sans personne (ex aequo au-dessus) : retirée, comme sur le podium de la page
        // Ex aequo : même rendu que le podium de la page (pastille, noms serrés, jetons côte à côte), six au plus.
        if (M.length > 1) { const V = M.slice(0, 6); return '<li class="vt-step s' + n + " ex ex" + Math.min(V.length, 3) + '"><p class="pl-exq">' + M.length + ' ex aequo</p><ul>' + V.map(s => "<li><b>" + h(ph.nom(s.x)) + "</b>" + ph.evo(s.x) + "</li>").join("") + (M.length > 6 ? "<li><em>+" + (M.length - 6) + "</em></li>" : "")
          + '</ul><div class="pl-exa">' + V.map(s => ph.vis(s.x)).join("") + '</div><div class="vt-socle">' + med(n) + "<span>" + pts(M[0].v) + "</span></div></li>"; }
        return '<li class="vt-step s' + n + '"><ul>' + vus.map(s => "<li><b>" + h(ph.nom(s.x)) + "</b>" + ph.evo(s.x) + ph.vis(s.x) + "</li>").join("") + (M.length > 3 ? "<li><em>+" + (M.length - 3) + "</em></li>" : "")
          + '</ul><div class="vt-socle">' + (M.length ? med(n) + "<span>" + pts(M[0].v) + "</span>" : "") + "</div></li>";
      }).join("") + "</ol>"
      + (!ph.suite.length ? "" : '<div class="pl-cer-rec" aria-hidden="true">' + ph.marches.map((M, k) => (M.length ? "<span>" + med(k + 1) + h(M.map(s => ph.nom(s.x)).join(" et ")) + "</span>" : "")).join("") + "</div>"
        + '<ol class="pl-cer-suite" aria-label="' + h(ph.titre + " : la suite du classement") + '">' + ph.suite.map((s, k) => '<li' + (ph.moi(s.x) ? ' class="me"' : "") + ' style="--k:' + Math.min(k, 12) + '"><i><span class="sr">Rang </span>' + ord(s.r) + "</i>" + ph.pt(s.x)
          + '<span class="pl-cs-n"><b>' + h(ph.nom(s.x)) + "</b>" + ph.evo(s.x) + (ph.moi(s.x) ? "<em>" + ph.ici + "</em>" : "") + "</span><span>" + pts(s.v) + "</span></li>").join("") + "</ol>")
      + '<p class="sr">' + h(ph.titre) + " : " + ph.marches.map((M, k) => (M.length ? ord(k + 1) + ", " + M.map(s => ph.nom(s.x)).join(" et ") + ", " + pts(M[0].v) : "")).filter(Boolean).join(" ; ") + ".</p></div>";
    const confettis = () => '<div class="pl-cer-cf" aria-hidden="true">' + Array.from({ length: 34 }, (_, k) => { const a = (k / 34) * Math.PI * 2, d = 90 + (k * 37) % 110; return '<i style="--c:' + CONF[k % CONF.length] + ";--x:" + Math.round(Math.cos(a) * d * 1.6) + "px;--y:" + Math.round(Math.sin(a) * d - 40) + "px;--r:" + (k * 67 % 360) + 'deg"></i>'; }).join("") + "</div>";
    // Fanfare de la cérémonie (demande du pharmacien, 4 décembre) : coupée par défaut, bouton « Son » dans la scène, choix gardé sur
    // l'appareil. Le fichier n'est chargé qu'au premier « Son ». Mise en route tardive : la musique reprend où en est la scène.
    const sonVoulu = v => { try { if (v === undefined) return localStorage.getItem(CLE_SON) === "1"; localStorage.setItem(CLE_SON, v ? "1" : "0"); } catch (e) { /* choix du seul chargement */ } return false; };
    const taire = () => { const a = sceneZ.querySelector(".pl-son-a"); if (a) try { a.pause(); } catch (e) { /* rien */ } };
    function son(marche) {
      const a = sceneZ.querySelector(".pl-son-a"), b = sceneZ.querySelector('[data-cer="son"]');
      if (!a || !b) return;
      const etat = on => b.setAttribute("aria-pressed", String(on));
      if (!marche) { taire(); etat(false); return; }
      const debut = cer && cer.debut, decal = (cer && cer.decal) || 0, caler = () => { const t = (debut ? (Date.now() - debut) / 1000 : 0) + decal; if (t > 0.4 && t < (a.duration || 600)) try { a.currentTime = t; } catch (e) { /* rien */ } };
      etat(true);
      let p; try { p = a.play(); } catch (e) { etat(false); return; }
      if (a.readyState >= 1) caler(); else a.addEventListener("loadedmetadata", caler, { once: true });
      if (p && p.catch) p.catch(() => etat(false)); // lecture refusée par le navigateur (aucun geste encore) : le bouton reste à toucher
    }
    function defiler(ol, d) {
      if (!ol || !cer || ol.scrollHeight <= ol.clientHeight + 2) return;
      let main = false; const stop = () => { main = true; };
      ["pointerdown", "wheel", "touchstart", "keydown"].forEach(ev => ol.addEventListener(ev, stop, { once: true, passive: true }));
      const max = ol.scrollHeight - ol.clientHeight, t0 = performance.now();
      const pas = n => { if (main || !cer || !ol.isConnected) return; const k = Math.min(1, (n - t0) / d); ol.scrollTop = max * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2); if (k < 1) cer.raf = requestAnimationFrame(pas); };
      cer.raf = requestAnimationFrame(pas);
    }
    function liberer(c) {
      document.documentElement.classList.remove("pl-cer-on");
      // Focus rendu à l'élément d'avant ; « Revoir la cérémonie », redessiné entre-temps, est retrouvé dans la page.
      let a = c && c.avant; if (a && !a.isConnected && a.matches && a.matches('[data-cer="revoir"]')) a = zone.querySelector('[data-cer="revoir"]');
      if (a && a.isConnected && a !== document.body && a.focus) try { a.focus({ preventScroll: true }); } catch (e) { /* rien */ }
    }
    function arreter() { if (!cer) return; const c = cer; cer.t.forEach(clearTimeout); cancelAnimationFrame(cer.raf); cer = null; taire(); sceneZ.innerHTML = ""; liberer(c); }
    function finir() {
      if (!cer) return;
      const el = sceneZ.firstChild; cer.t.forEach(clearTimeout); cer.t = []; cancelAnimationFrame(cer.raf);
      if (el) el.classList.add("fin");
      const a = sceneZ.querySelector(".pl-son-a");
      if (a && !a.paused) { const v0 = a.volume, t0 = performance.now(); const pas = n => { const k = Math.min(1, (n - t0) / 420); try { a.volume = v0 * (1 - k); } catch (e) { /* volume imposé (iPhone) */ } if (k < 1 && a.isConnected) requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
      const c = cer; cer.t.push(setTimeout(() => { cer = null; taire(); sceneZ.innerHTML = ""; rendre(); liberer(c); }, calme() ? 0 : 450));
    }
    const calme = () => Boolean(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    const coque = (contenu, fixe, src, titre) => '<section class="pl-cer plein' + (fixe ? " fixe" : " anime") + '" role="dialog" aria-modal="true" aria-label="' + titre + '"><div class="pl-cer-fx" aria-hidden="true"></div>'
      + contenu + (fixe ? "" : confettis())
      + '<p class="pl-cer-b"><button class="go" type="button" data-cer="passer">' + (fixe ? "Fermer" : "Passer") + '</button><button class="go pl-son" type="button" data-cer="son" aria-pressed="false">' + ICONE_SON + "Son</button></p>"
      + '<audio class="pl-son-a" src="' + src + '" preload="none"></audio></section>';
    function jouer(P) {
      arreter();
      if (!P.length) return;
      cer = { t: [] };
      const fixe = calme();
      cer.avant = document.activeElement;
      sceneZ.innerHTML = coque(fixe ? P.map(scene).join("") : scene(P[0], 0), fixe, SON, "Cérémonie de remise des médailles");
      rendre(); // retire « Revoir la cérémonie » le temps de la scène
      document.documentElement.classList.add("pl-cer-on");
      const bt = sceneZ.querySelector('[data-cer="passer"]'); if (bt) try { bt.focus({ preventScroll: true }); } catch (e) { /* navigateur ancien */ }
      if (!fixe) cer.debut = Date.now();
      if (sonVoulu()) son(true);
      if (fixe) return;
      const el = sceneZ.firstChild, at = (ms, f) => cer.t.push(setTimeout(f, ms));
      let t = 0;
      P.forEach((ph, i) => {
        if (i) { at(t, () => { const sc = el.querySelector(".pl-cer-sc"); if (sc) sc.classList.add("sort"); }); t += 320; at(t, () => { const sc = el.querySelector(".pl-cer-sc"), cf = el.querySelector(".pl-cer-cf"); if (sc) sc.outerHTML = scene(ph, i); if (cf) cf.outerHTML = confettis(); }); t += 60; }
        at(t, () => el.querySelectorAll(".vt-step").forEach(s => s.classList.add("on"))); t += 650;
        [3, 2, 1].forEach(n => {
          if (!ph.marches[n - 1].length) return;
          at(t, () => { const s = el.querySelector(".vt-step.s" + n); if (s) s.querySelectorAll("ul li,.pl-exq,.pl-exa .gd").forEach(li => li.classList.add("monte")); });
          at(t + 380, () => { const s = el.querySelector(".vt-step.s" + n); if (!s) return; s.classList.add("recu"); const m = s.querySelector(".vt-socle .vt-med"); if (m) m.classList.add("pose"); if (n === 1) { const cf = el.querySelector(".pl-cer-cf"); if (cf) cf.classList.add("vole"); } });
          t += n === 1 ? 900 : 780;
        });
        if (!ph.suite.length) { t += 1500; return; } // le podium complet reste un instant
        // Suite du classement : le podium se replie, la liste monte, puis défile si elle dépasse l'écran (durée bornée : 30 s en tout).
        t += 1100; at(t, () => { const sc = el.querySelector(".pl-cer-sc"); if (sc) sc.classList.add("replie"); });
        t += 400; at(t, () => { const sc = el.querySelector(".pl-cer-sc"); if (sc) sc.classList.add("suite"); });
        t += 450 + Math.min(ph.suite.length, 12) * 60;
        const visibles = Math.max(4, Math.floor(Math.min(innerHeight * 0.56, 520) / 48)), d = Math.min(9000, Math.max(0, (ph.suite.length - visibles) * 600));
        if (d) at(t, () => defiler(el.querySelector(".pl-cer-suite"), d));
        t += d + 1500;
      });
      at(t, finir);
    }
    // Une fois par joueur et par appareil chaque jour, à la première ouverture du palmarès (demande du pharmacien, 10 décembre),
    // et à chaque nouveau classement : la trace retient le nombre de portes closes et le jour du serveur.
    const sigCer = () => (D.groupe ? "g" : "p") + (D.portes || []).filter(p => p.etat === "close").length + "j" + (D.jour || 0);
    const cleCer = () => { try { return window.PharmacoAcces && window.PharmacoAcces.cle ? window.PharmacoAcces.cle("pm-ceremonie") : "pm-ceremonie"; } catch (e) { return "pm-ceremonie"; } };
    function auto() {
      if (!D || !W || cer) return;
      if (autoPrix()) return; // la remise des prix passe avant la cérémonie du jour
      const clos = (D.portes || []).filter(p => p.etat === "close").length, P = phases(), sig = sigCer();
      if (!clos || !P.length) return;
      try { if (localStorage.getItem(cleCer()) === sig) return; localStorage.setItem(cleCer(), sig); } catch (e) { /* appareil sans mémoire : on joue quand même */ }
      jouer(P);
    }

    // Remise des prix
    const CLE_PRIX = () => { try { return window.PharmacoAcces && window.PharmacoAcces.cle ? window.PharmacoAcces.cle("pm-prix") : "pm-prix"; } catch (e) { return "pm-prix"; } };
    const voix = n => n + " voix";
    const COUPE = '<svg class="pl-coupe" viewBox="0 0 120 140" aria-hidden="true"><defs><linearGradient id="plgo" x1="0" x2="1"><stop offset="0" stop-color="#C9921A"/><stop offset=".45" stop-color="#FFE89A"/><stop offset="1" stop-color="#E0A92A"/></linearGradient></defs><path d="M28 22C8 22 6 54 34 60M92 22c20 0 22 32-6 38" fill="none" stroke="#26076D" stroke-width="7"/><path d="M28 22C8 22 6 54 34 60M92 22c20 0 22 32-6 38" fill="none" stroke="url(#plgo)" stroke-width="3"/><path d="M26 12h68v22c0 24-14 40-34 40S26 58 26 34Z" fill="url(#plgo)" stroke="#26076D" stroke-width="5" stroke-linejoin="round"/><path d="M50 74h20l4 22H46Z" fill="url(#plgo)" stroke="#26076D" stroke-width="5" stroke-linejoin="round"/><rect x="34" y="96" width="52" height="14" rx="3" fill="url(#plgo)" stroke="#26076D" stroke-width="5"/><rect x="26" y="110" width="68" height="16" rx="3" fill="#26076D"/><path d="M60 24l4.4 9 9.9 1.4-7.2 7 1.7 9.8L60 46.6l-8.8 4.6 1.7-9.8-7.2-7 9.9-1.4Z" fill="#FFFBF2" stroke="#26076D" stroke-width="2.5" stroke-linejoin="round"/><path d="M36 18h8v20c0 8 3 14 7 18" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/></svg>';
    const QUI = '<svg class="pl-av gd" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="#3B1A9C" stroke="#ECD567" stroke-width="5" stroke-dasharray="10 8"/><text x="60" y="78" text-anchor="middle" font-size="54" font-weight="800" fill="#ECD567">?</text></svg>';
    const cov = (j, c) => (j && j.img ? '<img class="pl-cov' + (c ? " " + c : "") + '" src="' + h(j.img) + '" alt="">' : "");
    const jeuxPrix = () => { try { return o.jeux ? o.jeux() : null; } catch (e) { return null; } };
    const prixDispo = () => {
      const r = { 25: false, 31: false };
      if (!D || !W || D.relecture) return r;
      const P = D.portes || [], J = jeuxPrix();
      r[31] = P.length >= 25 && P.every(p => p.etat === "close") && (D.classement || []).length > 0;
      r[25] = (D.jour || 0) >= 25 && Boolean(J && J.cats.length) && (!o.voteClos || o.voteClos());
      return r;
    };
    const rideau = (sur, titre, p) => ({ ms: 3600, html: '<div class="pl-rideau" aria-hidden="true"><i></i><i></i></div><div class="pl-cer-sc"><p class="pl-cer-t"><span>' + sur + "</span><b>" + titre + '</b></p><p class="pl-px-p">' + p + "</p></div>", pas: [[400, z => { const r = z.querySelector(".pl-rideau"); if (r) r.classList.add("ouvert"); }]] });
    // Podium d'un prix : M, trois marches d'entrées { x, v } ; une entrée « q » garde la plus haute marche en suspens.
    const podPrix = (sur, titre, M, vis, nom, val) => {
      const html = '<div class="pl-cer-sc"><p class="pl-cer-t"><span>' + sur + "</span><b>" + titre + '</b></p><ol class="vt-pod pl-pod" aria-hidden="true">' + [1, 2, 3].map(n => {
        const S = M[n - 1], q = S.length && S[0].q;
        if (!S.length) return "";
        return '<li class="vt-step s' + n + '"><ul>' + S.slice(0, 2).map(s => "<li><b>" + h(nom(s)) + "</b>" + vis(s) + "</li>").join("") + (S.length > 2 ? "<li><em>+" + (S.length - 2) + "</em></li>" : "")
          + '</ul><div class="vt-socle">' + (S.length && !q ? med(n) + "<span>" + val(S[0]) + "</span>" : "") + "</div></li>";
      }).join("") + '</ol><p class="sr">' + M.map((S, k) => (S.length && !S[0].q ? ord(k + 1) + ", " + S.map(s => nom(s)).join(" et ") + ", " + val(S[0]) : "")).filter(Boolean).join(" ; ") + ".</p></div>";
      const pas = [[0, z => z.querySelectorAll(".vt-step").forEach(e => e.classList.add("on"))]];
      let t = 650;
      [3, 2, 1].forEach(n => {
        const S = M[n - 1];
        if (!S.length) return;
        pas.push([t, z => z.querySelectorAll(".vt-step.s" + n + " ul li").forEach(li => li.classList.add("monte"))]);
        if (!S[0].q) pas.push([t + 380, z => { const e = z.querySelector(".vt-step.s" + n); if (!e) return; e.classList.add("recu"); const m = e.querySelector(".vt-socle .vt-med"); if (m) m.classList.add("pose"); if (n === 1) { const cf = sceneZ.querySelector(".pl-cer-cf"); if (cf) cf.classList.add("vole"); } }]);
        t += n === 1 ? 900 : 780;
      });
      return { ms: t + 1700, html, pas };
    };
    const suitePrix = (sur, titre, S, vis, nom, val, evoF, moiF, ici) => {
      const d = Math.max(0, Math.min(9000, (S.length - 8) * 600));
      return { ms: Math.min(14000, 2200 + S.length * 420), pas: d ? [[900, z => defiler(z.querySelector(".pl-cer-suite"), d)]] : [],
        html: '<div class="pl-cer-sc suite"><p class="pl-cer-t"><span>' + sur + "</span><b>" + titre + '</b></p><ol class="pl-cer-suite" aria-label="' + h(sur + " : " + titre) + '">' + S.map((s, k) => "<li" + (moiF(s.x) ? ' class="me"' : "") + ' style="--k:' + Math.min(k, 12) + '"><i><span class="sr">Rang </span>' + ord(s.r) + "</i>" + vis(s)
          + '<span class="pl-cs-n"><b>' + h(nom(s)) + "</b>" + evoF(s.x) + (moiF(s.x) ? "<em>" + ici + "</em>" : "") + "</span><span>" + val(s) + "</span></li>").join("") + "</ol></div>" };
    };
    const certif = (sur, titre, lot, par, vis, noms, sous) => ({ ms: 7600,
      html: '<div class="pl-cer-sc"><p class="pl-cer-t"><span>' + sur + "</span><b>" + titre + '</b></p><div class="pl-certif" aria-hidden="true"><h4>Certificat de libération</h4>Lot : ' + lot + "<br>Contrôle : conforme<br>Libéré par : " + par + '<span class="pl-tampon">Libéré</span></div><div class="pl-laur">' + COUPE + "<span>" + vis + "</span><b>" + noms + "</b><small>" + sous + "</small></div></div>",
      pas: [[300, z => z.querySelector(".pl-certif").classList.add("vu")], [1700, z => z.querySelector(".pl-tampon").classList.add("pose")], [2900, z => z.querySelector(".pl-certif").classList.add("part")],
        [3500, z => { z.querySelector(".pl-certif").hidden = true; z.querySelector(".pl-laur").classList.add("vu"); const cf = sceneZ.querySelector(".pl-cer-cf"); if (cf) cf.classList.add("vole"); }]] });
    const recap = (sur, titre, C) => ({ ms: 5200, pas: [], html: '<div class="pl-cer-sc"><p class="pl-cer-t"><span>' + sur + "</span><b>" + titre + '</b></p><div class="pl-recap">' + C.map((c, k) => "<div" + (c.grand ? ' class="grand"' : "") + ' style="--k:' + k + '">' + c.vis + h(c.nom) + "<small>" + c.prix + "</small></div>").join("") + "</div></div>" });
    const plansPrix = k => {
      if (!D || !W) return [];
      if (k === "25") {
        const J = jeuxPrix();
        if (!J || !J.cats.length) return [];
        const P = [rideau("Remise des prix", "Les jeux de Noël", "Le vote est scellé : " + pl(J.bulletins, "bulletin", "bulletins") + ", " + pl(J.cats.length, "catégorie", "catégories") + ". Les jurés ont médaillé, la Hype a parlé.")];
        J.cats.forEach((c, i) => P.push(podPrix("Catégorie " + (i + 1) + " sur " + J.cats.length, h(c.titre), c.marches.map(S => S.map(j => ({ x: j, v: j.v }))), s => cov(s.x), s => s.x.nom, s => voix(s.v))));
        const hn = J.hype.jeux.map(j => j.nom).join(" et ");
        if (J.hype.n) P.push(certif("La plus grande Hype", "Et la Hype d'or revient à…", "HYPE-2026", "le jury de la Hype", J.hype.jeux.slice(0, 2).map(j => cov(j)).join(""), h(hn), pl(J.hype.n, "plus grande Hype", "plus grandes Hype")));
        P.push(recap("Tableau d'honneur", "Les lauréats 2026", J.cats.map(c => ({ vis: cov(c.marches[0][0]), nom: c.marches[0].map(j => j.nom).join(" et "), prix: h(c.nom) })).concat(J.hype.n ? [{ grand: true, vis: "", nom: hn, prix: "Hype d'or 2026" }] : [])));
        return P;
      }
      const L = D.classement || [], T = D.groupe ? [] : (D.brigades || []).filter(t => t.n > 0 && W.BRIGADES[t.b]);
      const moi = D.prenom ? norm(D.prenom) : "", mienne = D.profil ? D.profil.b : undefined, estMoi = x => Boolean(moi) && norm(x.p) === moi;
      const ev = A => { const suivi = A.some(x => x.av !== undefined); return x => (!suivi ? "" : x.av === undefined ? evo(0, true) : evo(x.av - x.rang)); };
      const marches = S => [1, 2, 3].map(n => S.filter(s => s.r === n && s.v > 0)), hors = S => S.filter(s => !(s.r <= 3 && s.v > 0));
      const P = [rideau("Remise des prix", "La grande finale", "25 portes closes, l'enquête résolue : le lot est prêt à être libéré.")];
      // L'enquête : les brigades sur leurs seuls points d'enquête (le groupe restreint, chacun pour soi).
      const SE = D.groupe ? classer(L, x => x.pe || 0) : classer(T, t => t.enq || 0), solo = Boolean(D.groupe);
      const visE = s => (solo ? av(s.x, "pl-av gd") : emb(s.x.b, "pl-emb gd")), ptE = s => (solo ? av(s.x) : emb(s.x.b)), nomE = s => (solo ? s.x.p : nomB(s.x));
      if (SE.some(s => s.v > 0)) {
        P.push(podPrix("Prix de l'enquête", "Les fins limiers", marches(SE), visE, nomE, s => pts(s.v)));
        const R = hors(SE);
        if (R.length) P.push(suitePrix("Prix de l'enquête", "La suite", R, ptE, nomE, s => pts(s.v), () => "", solo ? estMoi : t => t.b === mienne, solo ? "vous" : "la vôtre"));
      }
      // Trophée Pharmadoku (demande du pharmacien, 21 décembre) : les joueurs sur leurs seuls points de Pharmadoku.
      const SC = classer(L, x => x.pct || 0), c1 = marches(SC)[0];
      if (c1.length) {
        P.push(podPrix("Trophée Pharmadoku", "Les fins limiers du plan", marches(SC), s => av(s.x, "pl-av gd"), s => s.x.p, s => pts(s.v)));
        const R = hors(SC).filter(s => s.v > 0);
        if (R.length) P.push(suitePrix("Trophée Pharmadoku", "La suite", R, s => av(s.x), s => s.x.p, s => pts(s.v), () => "", estMoi, "vous"));
      }
      // Trophée Blind test (même demande) : les joueurs sur leurs seuls points de blind test.
      const SBT = classer(L, x => x.pbt || 0), bt1 = marches(SBT)[0];
      if (bt1.length) {
        P.push(podPrix("Trophée Blind test", "Les oreilles d'or", marches(SBT), s => av(s.x, "pl-av gd"), s => s.x.p, s => pts(s.v)));
        const R = hors(SBT).filter(s => s.v > 0);
        if (R.length) P.push(suitePrix("Trophée Blind test", "La suite", R, s => av(s.x), s => s.x.p, s => pts(s.v), () => "", estMoi, "vous"));
      }
      const SB = classer(T, t => (t.tot !== undefined ? t.tot : t.moy) || 0);
      if (T.length) {
        P.push(podPrix("Classement des brigades", "Les brigades", marches(SB), s => emb(s.x.b, "pl-emb gd"), s => nomB(s.x), s => pts(s.v)));
        const R = hors(SB);
        if (R.length) P.push(suitePrix("Classement des brigades", "La suite", R, s => emb(s.x.b), s => nomB(s.x), s => pts(s.v), ev(T), t => t.b === mienne, "la vôtre"));
      }
      // Les joueurs : 3e et 2e, la plus haute marche en suspens, puis le certificat et la coupe, puis toute la promotion.
      const SJ = classer(L, x => x.pts || 0), MJ = marches(SJ);
      if (MJ[0].length) {
        P.push(podPrix("Classement individuel", D.groupe ? "Les joueurs du groupe" : "Les joueurs", [[{ q: true, x: null, v: 0 }], MJ[1], MJ[2]], s => (s.q ? QUI : av(s.x, "pl-av gd")), s => (s.q ? "À suivre…" : s.x.p), s => pts(s.v)));
        P.push(certif("Et la coupe revient à…", "La coupe de Noël en Pharmaco", "COUPE-2026", "le jury des Pharmacogames", MJ[0].slice(0, 3).map(s => av(s.x, "pl-av")).join(""), h(MJ[0].map(s => s.x.p).join(" et ")), "1re place, " + pl(MJ[0][0].v, "point", "points") + (MJ[0].length > 1 ? ", ex aequo" : "")));
        const R = hors(SJ);
        if (R.length) P.push(suitePrix("Classement individuel", "Toute la promotion", R, s => av(s.x), s => s.x.p, s => pts(s.v), ev(L), estMoi, "vous"));
      }
      const C = [], b1 = marches(SB)[0], e1 = marches(SE)[0];
      if (MJ[0].length) C.push({ grand: true, vis: av(MJ[0][0].x), nom: MJ[0].map(s => s.x.p).join(" et "), prix: "Coupe des Pharmacogames" });
      if (T.length && b1.length) C.push({ vis: emb(b1[0].x.b), nom: b1.map(s => nomB(s.x)).join(" et "), prix: "1re brigade" });
      if (e1.length) C.push({ vis: ptE(e1[0]), nom: e1.map(nomE).join(" et "), prix: "Prix de l'enquête" });
      if (c1.length) C.push({ vis: av(c1[0].x), nom: c1.length > 3 ? c1.length + " ex aequo" : c1.map(s => s.x.p).join(" et "), prix: "Trophée Pharmadoku" });
      if (bt1.length) C.push({ vis: av(bt1[0].x), nom: bt1.length > 3 ? bt1.length + " ex aequo" : bt1.map(s => s.x.p).join(" et "), prix: "Trophée Blind test" });
      P.push(recap("Tableau d'honneur 2026", "Merci à toutes et à tous", C));
      return P;
    };
    function jouerPrix(k) {
      const L = plansPrix(k);
      if (!L.length) return;
      arreter();
      cer = { t: [], prix: k };
      const fixe = calme(), total = L.reduce((t, p) => t + p.ms, 0) + (L.length - 1) * 380;
      cer.avant = document.activeElement;
      cer.decal = k === "31" ? Math.max(0, FIN_PRIX - total / 1000) : 0; // le 31, la musique finit sur son accord final
      sceneZ.innerHTML = coque(fixe ? L.map(p => '<div class="pl-px-b">' + p.html + "</div>").join("") : '<div class="pl-px">' + L[0].html + "</div>", fixe, SON_PRIX, "Remise des prix");
      rendre();
      document.documentElement.classList.add("pl-cer-on");
      const bt = sceneZ.querySelector('[data-cer="passer"]'); if (bt) try { bt.focus({ preventScroll: true }); } catch (e) { /* navigateur ancien */ }
      if (!fixe) cer.debut = Date.now();
      if (sonVoulu()) son(true);
      if (fixe) return;
      const el = sceneZ.firstChild, z = el.querySelector(".pl-px"), at = (ms, f) => cer.t.push(setTimeout(f, ms));
      let t = 0;
      L.forEach((p, i) => {
        if (i) { at(t, () => z.classList.add("sort")); t += 320; at(t, () => { z.innerHTML = p.html; z.classList.remove("sort"); const cf = el.querySelector(".pl-cer-cf"); if (cf) cf.outerHTML = confettis(); }); t += 60; }
        p.pas.forEach(([ms, f]) => at(t + ms, () => f(z)));
        t += p.ms;
      });
      at(t, finir);
    }
    // Une fois par joueur et par appareil chaque soirée ; le 31, la grande finale d'abord. La cérémonie du jour ne s'y ajoute pas.
    function autoPrix() {
      const d = prixDispo(), k = d[31] ? "31" : d[25] ? "25" : "";
      if (!k) return false;
      let vus = "";
      try { vus = localStorage.getItem(CLE_PRIX()) || ""; } catch (e) { /* appareil sans mémoire */ }
      if (vus.split(",").includes(k)) return false;
      try { localStorage.setItem(CLE_PRIX(), (vus ? vus + "," : "") + k); localStorage.setItem(cleCer(), sigCer()); } catch (e) { /* on joue quand même */ }
      jouerPrix(k);
      return true;
    }

    // Tuiles d'une section : `E`, ses épreuves. Joueurs : sans l'enquête hors du groupe restreint, et avec le trophée Pharmadoku
    // (demande du pharmacien, 21 décembre : premiers aux grilles du sapin, champ `pct` lu avec `detail`) dès que le serveur le détaille.
    // Rangée dépliée sous « Réflexion » : la tuile elle-même ou une de ses sous-épreuves est choisie (brigades : l'enquête en fait partie).
    const SOUS = TROPHEES.map(t => t[0]), deplie = k => vue[k] === "q" || SOUS.includes(vue[k]) || (vue[k] === "e" && (k === "b" || Boolean(D && D.groupe)));
    const tuiles = (k, V, sujet, nom, E, sous) => '<div class="pl-stats' + (sous ? " pl-sous" : " n" + (E || EPREUVES).length) + '" role="group" aria-label="' + (sous ? "Trophées de la réflexion" : "Statistiques par épreuve") + '">' + (E || EPREUVES).map(([e, t]) => {
      const S = classer(V.liste, V[e]), p = S.length && S[0].v > 0 ? S[0] : null, pairs = p ? S.filter(s => s.r === 1).length : 0;
      // À égalité, les visuels de tous les premiers sont montrés côte à côte (quatre au plus, « +n » au-delà), leurs noms dessous.
      const T = pairs > 1 ? S.filter(s => s.r === 1) : [];
      return '<button type="button" class="pl-tuile t-' + e + (p ? "" : " vide") + '" data-sec="' + k + '" data-e="' + e + '" aria-pressed="' + (vue[k] === e || (!sous && e === "q" && deplie(k) && vue[k] !== "q")) + '"' + (!sous && e === "q" ? ' aria-expanded="' + deplie(k) + '"' : "") + "><small>" + t + "</small>"
        + (p ? (pairs > 1
          ? '<span class="pl-tv ex">' + T.slice(0, pairs > 4 ? 3 : 4).map(s => sujet(s.x)).join("") + (pairs > 4 ? '<em>+' + (pairs - 3) + "</em>" : "") + "</span><b>" + pairs + ' à égalité</b><span class="pl-tn">' + T.slice(0, 4).map(s => h(nom(s.x))).join(" · ") + (pairs > 4 ? " …" : "") + "</span>"
          : '<span class="pl-tv">' + sujet(p.x) + '<em class="pl-t1" aria-hidden="true">1</em></span><b>' + h(nom(p.x)) + "</b>") + "<i>" + pts(p.v) + "</i>" : '<span class="pl-tv"></span><b>·</b><i>à venir</i>') + "</button>";
    }).join("") + "</div>";

    function rendre() {
      if (!D || !W) { cont.innerHTML = ""; arreter(); return; }
      const L = D.classement || [], clos = (D.portes || []).filter(p => p.etat === "close").length;
      if (!clos && cer) arreter(); // plus de classement (relecture, changement de groupe) : la cérémonie s'arrête
      const moi = D.prenom ? norm(D.prenom) : "", me = moi ? L.find(x => norm(x.p) === moi) : null;
      const T = D.groupe ? [] : (D.brigades || []).filter(t => t.n > 0 && W.BRIGADES[t.b]), mienne = D.profil ? D.profil.b : undefined;
      const attente = !L.length ? "Personne n'a encore scellé de réponse. La première place est à prendre." : !clos ? "Les premiers points tomberont à la clôture de la porte 1." : "";
      const comptees = clos ? pl(clos, "porte comptée", "portes comptées") : "classement à venir";
      // Avant la première clôture : les joueurs sur la ligne de départ, par ordre alphabétique, sans rang ni point.
      const depart = () => '<ul class="pl-dep" aria-label="Sur la ligne de départ">' + L.slice().sort((a, b) => a.p.localeCompare(b.p, "fr")).map(x => '<li' + (x === me ? ' class="me"' : "") + ">" + av(x) + '<b title="' + h(x.p) + '">' + h(x.p) + "</b></li>").join("") + "</ul>";

      // Brigades : le total du serveur (moyenne des portes par membre actif, plus l'enquête) et ses parts par épreuve.
      const actifs = b => L.filter(x => x.b === b && x.cl > 0).length;
      const moy = (t, k, cle) => (t[cle] !== undefined ? t[cle] : actifs(t.b) ? un(L.filter(x => x.b === t.b).reduce((s, x) => s + (x[k] || 0), 0) / actifs(t.b)) : 0);
      const VB = { liste: T, gen: t => (t.tot !== undefined ? t.tot : t.moy) || 0, q: t => moy(t, "pq", "mq") + (t.enq || 0), j: t => moy(t, "pj", "mj"), e: t => t.enq || 0,
        qq: t => (t.fam ? t.fam.q || 0 : moy(t, "pq", "mq")), c: t => (t.fam && t.fam.c) || 0, b: t => (t.fam && t.fam.b) || 0, bar: t => [["q", moy(t, "pq", "mq") + (t.enq || 0)], ["j", moy(t, "pj", "mj")]] };
      // Brigades (demande du pharmacien, 21 décembre) : même disposition que les joueurs, l'enquête rangée dans la réflexion. La tuile
      // « Réflexion » compte donc aussi les points d'enquête (réflexion + jeux d'adresse = total), et se déplie en questions, Pharmadoku,
      // blind test (à sa date) et enquête. Sans détail du serveur : questions et enquête seulement.
      const TRB = (T.some(t => t.fam) ? TROPHEES.filter(t => (D.jour || 0) >= t[3]) : [TROPHEES[0]]).concat([EPREUVES[3]]);
      if ((SOUS.includes(vue.b) || vue.b === "e") && !TRB.some(t => t[0] === vue.b)) vue.b = "gen";
      // Groupe restreint (demande du pharmacien, 24 décembre) : comme pour les brigades du groupe principal, l'enquête, que chacun
      // y joue pour soi, est rangée dans la réflexion : la tuile « Réflexion » compte aussi ses points et se déplie jusqu'à « Enquête ».
      const grp = Boolean(D.groupe);
      const VJ = { liste: L, gen: x => x.pts || 0, q: x => (x.pq || 0) + (grp ? x.pe || 0 : 0), j: x => x.pj || 0, e: x => x.pe || 0, qq: x => (x.pqq !== undefined ? x.pqq || 0 : x.pq || 0), c: x => x.pct || 0, b: x => x.pbt || 0 };
      if (grp) VJ.bar = x => [["q", VJ.q(x)], ["j", VJ.j(x)]];
      const TR = grp ? (L.some(x => x.pqq !== undefined) ? trophees(L, D.jour) : [TROPHEES[0]]).concat([EPREUVES[3]]) : trophees(L, D.jour);
      if ((SOUS.includes(vue.j) || vue.j === "e") && !TR.some(t => t[0] === vue.j)) vue.j = "gen";
      if (vue.j === "e" && !D.groupe) vue.j = "gen";
      // Évolution depuis la veille (demande du pharmacien, 1er décembre) : le serveur rend `av`, le rang d'avant la dernière
      // clôture, le jour où une porte close. Sans `av` nulle part, pas de pastille ; sans `av` pour un seul, il est nouveau.
      // Quand une tuile reclasse la liste par épreuve (demande du pharmacien, 16 décembre) : rang de minuit dans cette épreuve (`avs` :
      // questions, jeux d'adresse, enquête), comparé au rang affiché.
      const suiviJ = clos > 0 && L.some(x => x.av !== undefined), suiviB = clos > 0 && T.some(t => t.av !== undefined);
      const IDX = { q: 0, j: 1, e: 2 }, evoS = (A, x, e, r) => (!clos || IDX[e] === undefined || !A.some(y => y.avs) ? "" : !x.avs ? evo(0, true) : evo(x.avs[IDX[e]] - r));
      const evoJ = x => (!suiviJ ? "" : x.av === undefined ? evo(0, true) : evo(x.av - x.rang));
      const evoB = t => (!suiviB ? "" : t.av === undefined ? evo(0, true) : evo(t.av - t.rang));
      // Contenu des tiroirs : tout se calcule à partir du classement déjà reçu (rangs par épreuve, écarts, assiduité, parts).
      const rangsPar = (A, f) => new Map(classer(A, f).map(o => [o.x, o.r])), maxi = (A, f) => Math.max(0, ...A.map(f));
      const voisins = (A, f, x) => { const v = f(x), au = A.filter(y => f(y) > v), sous = A.filter(y => f(y) < v); return [au.length ? au.reduce((m, y) => (f(y) < f(m) ? y : m)) : null, sous.length ? sous.reduce((m, y) => (f(y) > f(m) ? y : m)) : null]; };
      // Sous-jauges de la réflexion (demande du pharmacien, 25 décembre) : leur longueur dit la part du possible de la sous-section,
      // c'est-à-dire des points déjà distribuables (somme des plafonds des épreuves parues, `epreuves` du détail), et non plus une
      // part du meilleur total de réflexion ; les points restent en bout de ligne. Blind test d'un joueur à handicap : son propre
      // plafond (`m` de son relevé). Sans détail du serveur, ou pour l'enquête : la jauge garde l'ancienne échelle.
      const POSS = (D.epreuves || []).reduce((o, e) => { o[e.f] = (o[e.f] || 0) + (e.max || 0); return o; }, {});
      const possB = x => (D.epreuves || []).filter(e => e.f === "b").reduce((t, e) => t + (x.ev && x.ev[e.id] && x.ev[e.id].m !== undefined ? x.ev[e.id].m : e.max || 0), 0);
      const jauges = (G, n) => '<div class="pl-jg">' + G.map(([lib, v, max, r, c, S], k) => "<span>" + lib + (r ? "<small>" + ord(r) + " sur " + n + "</small>" : "") + '</span><span class="pl-jb" aria-hidden="true"><u style="width:' + (max > 0 ? Math.max(0, v) / max * 100 : 0) + "%;background:" + c + ";transition-delay:" + k * 0.12 + 's"></u></span><span class="pl-jv" data-n="' + un(v) + '">' + pts(v) + "</span>"
        + (S || []).map(([l2, v2, m2]) => '<span class="pl-js">' + l2 + '</span><span class="pl-jb pl-js" aria-hidden="true"' + (m2 > 0 ? ' data-poss="' + un(m2) + '"' : "") + '><u style="width:' + (m2 > 0 ? Math.min(100, Math.max(0, v2) / m2 * 100) : max > 0 ? Math.max(0, v2) / max * 100 : 0) + "%;background:" + c + ";transition-delay:" + k * 0.12 + 's"></u></span><span class="pl-jv pl-js" data-n="' + un(v2) + '">' + pts(v2) + "</span>").join("")).join("") + "</div>";
      const puces = P => '<div class="pl-pc">' + P.filter(Boolean).map(x => "<span>" + x + "</span>").join("") + "</div>";
      const RJ = { q: rangsPar(L, VJ.q), j: rangsPar(L, VJ.j), e: rangsPar(L, VJ.e) }, MJ = { q: maxi(L, VJ.q), j: maxi(L, VJ.j), e: maxi(L, VJ.e) };
      const tirJ = x => {
        const v = VJ.gen(x), [dessus, dessous] = voisins(L, VJ.gen, x), egaux = L.filter(y => y !== x && VJ.gen(y) === v).length;
        const G = [["Réflexion", VJ.q(x), MJ.q, RJ.q.get(x), "var(--li)", x.pqq === undefined ? (grp ? [["Questions", x.pq || 0], ["Enquête", VJ.e(x)]] : null) : [["Quiz", x.pqq || 0, POSS.q], ["Pharmadoku", x.pct || 0, POSS.c], ["Blind test", x.pbt || 0, possB(x)]].concat(grp ? [["Enquête", VJ.e(x)]] : [])], ["Jeux d'adresse", VJ.j(x), MJ.j, RJ.j.get(x), "var(--or)"]];
        return jauges(G, L.length) + puces([
          dessus ? "À " + pts(VJ.gen(dessus) - v) + " de " + h(dessus.p) : v > 0 ? (egaux ? "En tête, à égalité" : "En tête") : "",
          dessus && egaux ? "À égalité avec " + pl(egaux, "joueur", "joueurs") : "",
          dessous ? pts(v - VJ.gen(dessous)) + " d'avance sur " + h(dessous.p) : "",
          pl(x.cl || 0, "porte jouée", "portes jouées") + " sur " + clos,
          D.groupe ? (MJ.e > 0 ? "" : "Enquête : pas encore de points") : VJ.e(x) > 0 ? "Total avec " + pts(VJ.e(x)) + " d'enquête de sa brigade" : "",
          !suiviJ ? "" : x.av === undefined ? "Nouveau au classement" : x.av > x.rang ? "Monte de " + pl(x.av - x.rang, "place", "places") + " depuis hier" : x.av < x.rang ? "Recule de " + pl(x.rang - x.av, "place", "places") + " depuis hier" : "Même place qu'hier"]);
      };
      const RB = { q: rangsPar(T, VB.q), j: rangsPar(T, VB.j), e: rangsPar(T, VB.e) }, MB = { q: maxi(T, VB.q), j: maxi(T, VB.j), e: maxi(T, VB.e) };
      const tirB = t => {
        const M = L.filter(x => x.b === t.b).map(x => [x, (x.pq || 0) + (x.pj || 0)]).filter(m => m[1] > 0).sort((a, b) => b[1] - a[1] || a[0].p.localeCompare(b[0].p, "fr")), tot = M.reduce((s, m) => s + m[1], 0);
        const v = VB.gen(t), [dessus, dessous] = voisins(T, VB.gen, t), act = t.actifs !== undefined ? t.actifs : actifs(t.b);
        const G = [["Réflexion", VB.q(t), MB.q, RB.q.get(t), "var(--li)", (t.fam ? [["Quiz", t.fam.q || 0, POSS.q], ["Pharmadoku", t.fam.c || 0, POSS.c], ["Blind test", t.fam.b || 0, POSS.b]] : [["Questions", VB.qq(t)]]).concat([["Enquête", VB.e(t)]])], ["Jeux d'adresse", VB.j(t), MB.j, RB.j.get(t), "var(--or)"]];
        return (tot > 0 ? '<div class="pl-st">Part de chaque membre dans les points de la brigade</div><span class="pl-pile" aria-hidden="true">' + M.map((m, k) => '<u style="flex-grow:' + m[1] + ";background:" + PAL[k % PAL.length] + '"></u>').join("") + '</span><div class="pl-lg">' + M.map((m, k) => '<span><i style="--c:' + PAL[k % PAL.length] + '"></i>' + h(m[0].p) + " " + Math.round(m[1] / tot * 100) + " %</span>").join("") + "</div>" : "")
          + jauges(G, T.length) + puces([
            dessus ? "À " + pts(VB.gen(dessus) - v) + " de " + h(nomB(dessus)) : v > 0 ? "En tête" : "",
            dessous ? pts(v - VB.gen(dessous)) + " d'avance sur " + h(nomB(dessous)) : "",
            pl(act, "membre actif", "membres actifs") + " sur " + t.n,
            tot > 0 ? "Meilleur apport : " + h(M[0][0].p) : "",
            MB.e > 0 ? "" : "Enquête : pas encore de points"]);
      };
      // Chaque ligne s'ouvre en tiroir (après la première clôture) : le nom est le bouton, toute la ligne répond au toucher.
      const liste = (k, V, ligne, plier, estMoi, cle, tiroir) => {
        const e = vue[k], S = classer(V.liste, V[e]), max = S.length ? S[0].v : 0, iMoi = S.findIndex(s => estMoi(s.x)), long = plier && S.length > 8;
        let trou = false;
        return '<ol class="pl-list" data-k="' + k + '">' + S.map((s, i) => {
          const cache = long && !tout && i >= 5 && Math.abs(i - iMoi) > 1, saut = cache && !trou;
          trou = cache;
          if (cache) return saut ? '<li class="pl-gap" aria-hidden="true">…</li>' : "";
          const t = tiroir ? k + ":" + cle(s.x) : "", id = "plt-" + k + "-" + i, ouv = Boolean(t) && tiroirs.has(t);
          const tg = nom => (!t ? nom : '<button type="button" class="pl-tg" aria-expanded="' + ouv + '" aria-controls="' + id + '">' + nom + "</button>");
          return (saut ? '<li class="pl-gap" aria-hidden="true">…</li>' : "") + '<li class="pl-ln' + (estMoi(s.x) ? " me" : "") + (ouv ? " ouvert" : "") + '"' + (t ? ' data-t="' + h(t) + '" style="--i:' + Math.min(i, 14) + '"' : "") + ">" + insigne(s.r, max > 0)
            + ligne(s.x, max > 0 ? pts(s.v) : "", barre(e === "gen" ? (V.bar ? V.bar(s.x) : [["q", V.q(s.x)], ["j", V.j(s.x)], ["e", V.e(s.x)]]) : [[e, s.v]], max), tg, s.r)
            + (t ? POI + '<div class="pl-tir" id="' + id + '"><div><div class="pl-tir-in">' + tiroir(s.x) + "</div></div></div>" : "") + "</li>";
        }).join("") + "</ol>" + (long ? '<p class="pl-more"><button class="linkbtn" type="button" data-tout aria-expanded="' + tout + '">' + (tout ? "Replier le classement" : "Afficher les " + S.length + " joueurs") + "</button></p>" : "");
      };

      // Sous chaque brigade, ses membres avec leur rang au classement individuel (demande du pharmacien, 30 novembre) ; avant la première clôture, sans rang ni point.
      const membres = t => {
        const M = L.filter(x => x.b === t.b).sort((a, b) => (clos ? (a.rang || 999) - (b.rang || 999) : 0) || a.p.localeCompare(b.p, "fr"));
        if (!M.length) return "<small>" + pl(t.n, "membre", "membres") + "</small>";
        return '<details class="pl-mb" data-b="' + t.b + '"' + (ouvertes.has(t.b) ? " open" : "") + "><summary>" + pl(t.n, "membre", "membres") + "</summary><ul>" + M.map(x => '<li' + (x === me ? ' class="me"' : "") + ">"
          + (clos ? '<i><span class="sr">Rang </span>' + ord(x.rang) + "</i>" : "") + av(x) + '<b title="' + h(x.p) + '">' + h(x.p) + "</b>" + evoJ(x) + (clos ? "<span>" + pts(x.pts || 0) + "</span>" : "") + "</li>").join("") + "</ul></details>";
      };
      const brigs = !T.length ? "" : '<section class="vt-panel pl-sec" id="plB" aria-labelledby="plBT"><div class="pl-h">' + med(1) + '<div><h3 id="plBT">Les brigades</h3><p class="vt-sum">' + pl(T.length, "brigade", "brigades") + " · " + comptees + "</p></div></div>"
        + (attente ? '<p class="pl-d">' + attente + "</p>" : '<p class="vt-hint">Moyenne des portes par membre actif, plus les points de l\'enquête.</p>')
        + podium(classer(T, VB.gen), t => emb(t.b, "pl-emb gd"), nomB, "Podium des brigades", evoB)
        + (clos ? tuiles("b", VB, t => emb(t.b), nomB, EPREUVES.slice(0, 3)) + (deplie("b") ? '<p class="pl-soust">Trophées de la réflexion</p>' + tuiles("b", VB, t => emb(t.b), nomB, TRB, true) : "") + legende(false, true) : "")
        + liste("b", VB, (t, v, bar, tg, r) => emb(t.b) + "<div><p><b>" + tg(h(nomB(t))) + "</b>" + (vue.b === "gen" ? evoB(t) : vue.b === "q" ? "" : evoS(T, t, vue.b, r)) + (t.b === mienne ? "<em>la vôtre</em>" : "") + "<span>" + v + "</span></p>" + bar + membres(t) + "</div>", false, t => t.b === mienne, t => t.b, clos ? tirB : null)
        + "</section>";

      let fiche = "";
      if (me && clos) {
        const dessus = L.filter(x => x.pts > me.pts).pop(), pairs = L.filter(x => x.rang === me.rang).length - 1;
        fiche = '<div class="pl-moi">' + av(me) + "<div><b>" + h(me.p) + ", " + ord(me.rang) + " sur " + L.length + " · " + pl(me.pts, "point", "points") + "</b><small>"
          + (dessus ? "À " + pl(dessus.pts - me.pts, "point", "points") + " du " + ord(dessus.rang) + " rang." : !me.pts ? "Tout reste à jouer." : pairs ? "En tête, à égalité avec " + pl(pairs, "joueur", "joueurs") + "." : "En tête du classement.") + "</small>"
          + (suiviJ ? '<p class="pl-evo">' + evoJ(me) + "<span>" + (me.av === undefined ? "Nouveau au classement" : me.av > me.rang ? "Vous montez de " + pl(me.av - me.rang, "place", "places") + " depuis hier" : me.av < me.rang ? "Vous reculez de " + pl(me.rang - me.av, "place", "places") + " depuis hier" : "Même place qu'hier") + "</span></p>" : "") + "</div></div>";
      }
      const joueurs = '<section class="vt-panel pl-sec" id="plJ" aria-labelledby="plJT"><div class="pl-h">' + med(1) + '<div><h3 id="plJT">Les joueurs</h3><p class="vt-sum">' + pl(L.length, "joueur", "joueurs") + " · " + comptees + "</p></div></div>"
        + (attente ? '<p class="pl-d">' + attente + "</p>" : "")
        + podium(classer(L, VJ.gen), x => av(x, "pl-av gd"), x => x.p, "Podium des joueurs", evoJ) + fiche
        + (clos && L.length ? tuiles("j", VJ, x => av(x), x => x.p, EPREUVES.slice(0, 3))
          + (TR.length && deplie("j") ? '<p class="pl-soust">Trophées de la réflexion</p>' + tuiles("j", VJ, x => av(x), x => x.p, TR, true) : "") + legende(false, grp) : "")
        + (clos ? liste("j", VJ, (x, v, bar, tg, r) => av(x) + '<div><p><b title="' + h(x.p) + '">' + tg(h(x.p)) + "</b>" + (vue.j === "gen" ? evoJ(x) : grp && vue.j === "q" ? "" : evoS(L, x, vue.j, r)) + (x === me ? "<em>vous</em>" : "") + "<span>" + v + "</span></p>" + bar + "</div>" + (T.length && x.b !== undefined ? emb(x.b, "pl-emb pt") : ""), true, x => x === me, x => norm(x.p), tirJ) : L.length ? depart() : "")
        + "</section>";

      cont.innerHTML = '<nav class="pl-nav" aria-label="Sections du palmarès">' + (brigs ? '<a href="#plB" data-vers="plB">' + med(1) + "Brigades</a>" : "") + '<a href="#plJ" data-vers="plJ">' + med(brigs ? 2 : 1) + 'Joueurs</a><a href="#plG" data-vers="plG">' + med(brigs ? 3 : 2) + "Jeux</a>" + (clos && phases().length && !cer ? '<button type="button" class="pl-revoir" data-cer="revoir">' + med(1) + "Revoir la cérémonie</button>" : "")
        + (clos ? '<button type="button" class="pl-famb' + (famVu() ? "" : " neuf") + '" data-familles aria-haspopup="dialog"><img src="img/palmares/famille-general.svg" alt="" width="64" height="64">Détail par famille' + (famVu() ? "" : "<em>nouveau</em>") + "</button>" : "")
        + (cer ? "" : (() => { const d = prixDispo(); return (d[25] ? '<button type="button" class="pl-prixb" data-prix="25">' + med(1) + "Remise des prix : les jeux</button>" : "") + (d[31] ? '<button type="button" class="pl-prixb" data-prix="31">' + med(1) + "Remise des prix : la finale</button>" : ""); })()) + "</nav>"
        + '<div class="pl-duo' + (brigs ? "" : " solo") + '">' + brigs + joueurs + "</div>"
        + '<div class="pl-h pl-h3" id="plG">' + med(1) + "<div><h3>Les jeux : le vote de la Hype</h3></div></div>";
      entree();
    }
    // Les lignes d'une liste montent en cascade la première fois qu'elle paraît à l'écran (une fois par chargement de la page).
    function entree() {
      if (io) io.disconnect();
      if (calme() || !("IntersectionObserver" in window)) return;
      const L = [...cont.querySelectorAll(".pl-list[data-k]")].filter(ol => !entrees.has(ol.dataset.k) && ol.querySelector(".pl-ln[data-t]"));
      if (!L.length) return;
      io = new IntersectionObserver(E => E.forEach(en => { if (!en.isIntersecting) return; const ol = en.target; entrees.add(ol.dataset.k); ol.classList.remove("attend"); ol.classList.add("entre"); io.unobserve(ol); }), { rootMargin: "0px 0px -8% 0px" });
      L.forEach(ol => { ol.classList.add("attend"); io.observe(ol); });
    }
    // Ouvrir ou fermer un tiroir : jauges qui se remplissent en cascade, nombres qui défilent ; l'état survit aux réaffichages.
    function basculer(ln) {
      const t = ln.dataset.t, on = !ln.classList.contains("ouvert"), tir = ln.querySelector(".pl-tir"), bt = ln.querySelector(".pl-tg");
      ln.classList.toggle("ouvert", on); if (bt) bt.setAttribute("aria-expanded", String(on));
      tiroirs[on ? "add" : "delete"](t);
      if (!on || !tir || calme()) return;
      tir.classList.add("ferme"); void tir.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => tir.classList.remove("ferme")));
      tir.querySelectorAll("[data-n]").forEach(el => { const to = +el.dataset.n, t0 = performance.now(); const pas = n => { const k = Math.min(1, (n - t0) / 700); el.textContent = pts(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas); });
    }

    zone.addEventListener("toggle", e => { const d = e.target; if (d.matches && d.matches(".pl-mb")) ouvertes[d.open ? "add" : "delete"](+d.dataset.b); }, true);
    // Plein écran : Échap referme la scène, Tab reste sur son bouton (dialogue modal).
    document.addEventListener("keydown", e => {
      if (!cer || !document.documentElement.classList.contains("vt-on")) return;
      const B = [...sceneZ.querySelectorAll(".pl-cer-b button")];
      if (e.key === "Escape") { e.preventDefault(); finir(); }
      else if (e.key === "Tab" && B.length) { e.preventDefault(); const i = B.indexOf(document.activeElement); B[i < 0 ? 0 : (i + (e.shiftKey ? B.length - 1 : 1)) % B.length].focus(); }
    });
    // Une autre page ouverte pendant la scène : la fanfare se tait.
    addEventListener("hashchange", () => setTimeout(() => { if (cer && !document.documentElement.classList.contains("vt-on")) son(false); }, 0));
    zone.addEventListener("click", e => {
      const t = e.target.closest(".pl-tuile"), a = e.target.closest("a[data-vers]");
      if (t) { vue[t.dataset.sec] = t.dataset.e; rendre(); const n = zone.querySelector('.pl-tuile[data-sec="' + t.dataset.sec + '"][data-e="' + t.dataset.e + '"]'); if (n) n.focus(); }
      else if (e.target.closest("[data-tout]")) { tout = !tout; rendre(); }
      else if (e.target.closest('[data-cer="passer"]')) finir();
      else if (e.target.closest('[data-cer="son"]')) { const a = sceneZ.querySelector(".pl-son-a"), on = Boolean(a && !a.paused); sonVoulu(!on); son(!on); }
      else if (e.target.closest("[data-familles]")) familles();
      else if (e.target.closest("[data-prix]")) { jouerPrix(e.target.closest("[data-prix]").dataset.prix); sceneZ.scrollIntoView({ block: "start", behavior: "auto" }); }
      else if (e.target.closest('[data-cer="revoir"]')) { jouer(phases()); sceneZ.scrollIntoView({ block: "start", behavior: calme() ? "auto" : "smooth" }); }
      else if (a) { e.preventDefault(); const c = document.getElementById(a.dataset.vers); if (c) c.scrollIntoView({ block: "start" }); } // l'adresse reste #vote
      else { const ln = e.target.closest(".pl-ln[data-t]"); if (ln && !e.target.closest(".pl-tir,.pl-mb")) basculer(ln); }
    });

    // Détail par famille : palmares-familles.js, chargé au premier toucher du bouton ; « nouveau » jusqu'à la première ouverture
    // sur l'appareil (clé pm-familles-vu). Même identification que le classement, avec `detail: true`.
    // « nouveau » revient quand l'état porte les profils du test du 18 (`bilan`) tant que leur onglet n'a pas été vu (pm-profils-vu).
    const famVu = () => { try { return localStorage.getItem("pm-familles-vu") === "1" && !(D && D.bilan && localStorage.getItem("pm-profils-vu") !== "1"); } catch (e) { return true; } };
    let famAttente = null;
    function familles() {
      try { localStorage.setItem("pm-familles-vu", "1"); } catch (e) { /* rien */ }
      const bt = cont.querySelector("[data-familles]");
      if (bt) { bt.classList.remove("neuf"); const em = bt.querySelector("em"); if (em) em.remove(); }
      if (!famAttente) famAttente = new Promise((ok, ko) => { if (window.PharmacoFamilles) return ok(); const sc = document.createElement("script"); sc.src = "palmares-familles.js"; sc.onload = () => (window.PharmacoFamilles ? ok() : ko()); sc.onerror = () => { sc.remove(); ko(); }; document.head.appendChild(sc); }).catch(e => { famAttente = null; throw e; });
      famAttente.then(() => window.PharmacoFamilles.ouvrir({
        lire: async () => {
          const code = o.code(); if (!code) return null;
          let qui = null;
          try { qui = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) { /* rien */ }
          let j = qui && qui.pseudo ? await lire({ code, prenom: qui.pseudo, detail: true }) : null;
          if (!j) j = await lire({ code, detail: true });
          return j && !j.relecture ? j : null;
        },
        av, emb, nomB: b => (W && W.BRIGADES[b] ? W.BRIGADES[b].nom : ""), brigade: b => Boolean(W && W.BRIGADES[b]),
        retour: () => cont.querySelector("[data-familles]")
      })).catch(() => { /* fichier absent : rien */ });
    }

    // Joueur identifié sur l'appareil : son rang et sa brigade sont surlignés. Sans lui, ou s'il est inconnu de ce groupe,
    // le classement se lit avec le seul code.
    let relu = 0;
    const lire = async corps => { try { const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); return r.status === 200 ? await r.json() : null; } catch (e) { return null; } };
    async function charger() {
      const code = o.code(), n = ++tour;
      relu = Date.now(); // une lecture complète vaut relecture
      if (!code) { D = null; return rendre(); }
      let qui = null;
      try { qui = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) {}
      let j = qui && qui.pseudo ? await lire({ code, prenom: qui.pseudo, detail: true }) : null;
      if (!j) j = await lire({ code, detail: true });
      try { await chargerW(); } catch (e) { return; }
      if (n !== tour) return;
      if (!j || j.relecture || !Array.isArray(j.classement)) { D = null; return rendre(); }
      W = window.PharmacoParticipants;
      try { W.maj(j.brigades); } catch (e) {}
      D = j;
      rendre();
      auto();
    }
    // Relecture discrète (demande du pharmacien, 20 décembre : la page gardait le classement lu à son ouverture, le détail par
    // famille montrait le plus récent) : à la fermeture du détail et au retour sur l'onglet, le classement est relu, et la page
    // n'est réécrite que s'il a changé. Jamais pendant une cérémonie, ni page du palmarès masquée ; une lecture par 15 s au plus.
    const HT = document.documentElement, empreinte = j => JSON.stringify([j.classement, j.brigades, j.jour]);
    async function relire() {
      if (!D || !HT.classList.contains("vt-on") || HT.classList.contains("pl-cer-on") || HT.classList.contains("pf-on") || document.hidden || Date.now() - relu < 15000) return;
      relu = Date.now();
      const code = o.code(), n = tour; if (!code) return;
      let qui = null;
      try { qui = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) { /* rien */ }
      let j = qui && qui.pseudo ? await lire({ code, prenom: qui.pseudo, detail: true }) : null;
      if (!j) j = await lire({ code, detail: true });
      if (n !== tour || !D || !j || j.relecture || !Array.isArray(j.classement) || empreinte(j) === empreinte(D)) return;
      if (HT.classList.contains("pl-cer-on") || HT.classList.contains("pf-on")) return;
      const surFam = document.activeElement && document.activeElement.matches && document.activeElement.matches("[data-familles]");
      try { W.maj(j.brigades); } catch (e) { /* rien */ }
      D = j; rendre();
      if (surFam) { const bt = cont.querySelector("[data-familles]"); if (bt) try { bt.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
    }
    let pfAvant = HT.classList.contains("pf-on");
    try { new MutationObserver(() => { const on = HT.classList.contains("pf-on"); if (pfAvant && !on) setTimeout(relire, 700); pfAvant = on; }).observe(HT, { attributes: true, attributeFilter: ["class"] }); } catch (e) { /* rien */ }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) relire(); });
    return { charger, vider() { tour++; D = null; rendre(); } };
  }

  window.PharmacoPalmares = { monter };
})();
