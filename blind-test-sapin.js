/* Blind test au xylophone dans le sapin (demandes du pharmacien, 8 et 9 décembre) : en fin de goutte du 24 décembre,
   après la surprise du jour et le booster de l'enquête ; seconde séance en fin de goutte du 25 (demande du pharmacien,
   13 décembre : séances indépendantes, chacune sa goutte). Airs tirés par le serveur (dix le 24, vingt le 25), joués au xylophone
   (xylophone.js, chargé à ce moment-là seulement, ambiance de soirée), quatre titres proposés, chrono visible.
   Propre au site Vercel, chargé après index.html ; ne touche pas au sapin : il regarde le panneau de la goutte
   (#avPanel) et, quand la goutte d'un jour de SEANCES s'y affiche, glisse le blind test dessous. Le jour se lit dans le titre
   de la goutte (« Dose du 24 décembre ») ; la table SEANCES donne la séance du jour (24 : 1, 25 : 2, 21 : 3, 23 : 4 ; séances du 21 et du 23 ajoutées les 16 et 17 décembre, dix airs, 20 points, jouables jusqu'au 4 janvier). Ce fichier ne
   contient ni titre ni mélodie : tout vient du serveur, à l'instant où le chrono de l'air part.

   Serveur : action « blind » de /api/enigme, avec le code et le pseudo gardés sur l'appareil par enigme.js.
   Chaque appel porte « seance » (1 à 4), lecture comprise.
     { action: "blind" }                 lecture seule ;
     { action: "blind", lancer: true }   lance le chrono de l'air courant (ou rend l'air déjà en cours) ;
     { action: "blind", rep: k }         scelle la réponse (0 à 3 : rang de la proposition ; -1 : temps écoulé).
   Réponse : { blind: vue }, vue = { etat, jour, seance, ferme, nb, max, paliers?, i, fini,
   q?: { k, notes, tempo, timbre, options, duree, reste }, brut?, pts?, bonnes?, detail?: [{ titre, choix, juste, pts, t? }] }.
   Paliers de vitesse (décisions du pharmacien, 13 décembre) : `paliers`, liste de couples (seuil en secondes, ou null
   pour le dernier ; points), soit 3 points jusqu'à 5 s, 2 jusqu'à 10 s, 1 ensuite, lus dans la vue, jamais écrits ici ; `pts` d'une ligne : palier gagné ;
   `t` : temps retenu par le serveur ; `brut` : somme des paliers ; `pts` de la vue : points de la séance, ramenés à `max`
   (20 le 24, 40 le 25). La page affiche le palier en jeu sur le chrono pour information seulement : le serveur tranche.
   Verdict (décision du pharmacien, 9 décembre : verdict immédiat, 2 points par air, 20 au plus) : dès que la vue porte
   `detail`, la page montre après chaque air le bon titre, juste ou faux, et le score (`pts`), puis à la fin le tableau
   au logo. Tant que le serveur ne rend `detail` qu'à la clôture, la page dit seulement « Réponse scellée » et annonce
   les résultats pour le lendemain de la clôture : elle suit ce que le serveur lui donne, elle ne juge rien elle-même.
   Champs facultatifs lus s'ils existent : `max` (points possibles ; sinon 2 par air), `pts` d'une ligne de `detail`.

   Rien sans joueur identifié sur l'appareil (une invitation à se connecter), rien si le serveur ne connaît pas
   l'action ou ne répond pas (la goutte reste telle quelle). Une réponse n'est jamais perdue : elle est gardée sur
   l'appareil jusqu'à l'accusé du serveur et renvoyée tant que le réseau manque ; page rechargée pendant un air, il
   reprend avec le temps restant donné par le serveur.
   Son : PharmacoXylophone.eveil() est appelée dans le geste qui lance chaque air (règle de Safari). Pendant un air,
   le témoin window.PharmacoBlindSon vaut true et l'évènement « pm-blind-son » part sur window (même modèle que
   PharmacoJeuxSon) ; les sons et vidéos du panneau de la goutte sont mis en pause et l'ambiance du sapin arrêtée.
   Apparence (demande du pharmacien, 12 décembre) : chaque air se joue en plein écran, de l'ouverture du rideau au
   verdict (classe bt-plein sur le bloc, bt-plein-on sur la page) ; sur la scène, le « bal des meeples » de
   xylophone.js, où dansent les meeples de six joueurs (celui du joueur d'abord, les autres au hasard ; liste et dessins
   demandés à PharmacoAcces, meeples de bois si elle manque) ; l'air est repris en boucle pendant ECOUTE secondes ; le
   verdict du serveur s'affiche sur le panneau lumineux de la scène (lecteur.reveler), avec le bouton de l'air suivant.
   Sans verdict du serveur, le plein écran se referme à la réponse. Les boutons de lancement se tiennent devant un
   rideau fermé. La page ne juge toujours rien : le bon titre et le score viennent du serveur.
   Clés de l'appareil : la réponse en attente de la séance 1 garde sa clé (…-attente-<pseudo>), celle de la séance 2
   est …-attente-s2-<pseudo>.
   Adresse d'essai : ?blind=12 monte la séance 1 dans la goutte du 12, ?blind=12:2 la séance 2 ; ?blind=non coupe tout. */
(() => {
  let essai = null; try { essai = new URLSearchParams(location.search).get("blind"); } catch (e) {}
  if (essai === "non") return;
  const SEANCES = (m => (m ? { [+m[1]]: +(m[2] || 1) } : { 24: 1, 25: 2, 21: 3, 23: 4 }))(/^(\d{1,2})(?::([1234]))?$/.exec(essai || "")); // jour de la goutte : séance
  let seance = 1, jour = 0;
  const API = "/api/enigme", CLE_ENIGME = "pharmacotechnie-enigme-2026", CLE = "pharmaco-blind-test-2026";
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  let vue = null, zone = null, lecteur = null, tableau = null, raf = 0, echeance = 0, duree = 0, enCours = false;
  let troupe = [];
  const ECOUTE = 20; // secondes de musique par lecture : l'air est repris en boucle jusque-là
  let geste = false, confirme = false, envoi = false, choisi = null, dernier = null, note = "", seconde = -1, module = null;

  const lire = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const memoire = () => lire(CLE_ENIGME) || {};
  const cleAttente = (s = seance) => CLE + "-attente-" + (s > 1 ? "s" + s + "-" : "") + String(memoire().prenom || "").toLowerCase();
  const vibre = n => { try { if (typeof window.PharmacoVibre === "function") window.PharmacoVibre(n); } catch (e) {} };
  // Les dessins de la notice (viewBox 64 x 64, trait de la page) ; chacun reçoit le plafond (ou les paliers) et les points par air.
  const PICTO = (() => {
    const N = "#26076D", S = 'stroke="' + N + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"', T = 'font-family="system-ui,sans-serif" font-weight="800" text-anchor="middle" fill="' + N + '"';
    const sv = (c, l) => '<svg viewBox="0 0 ' + (l || 64) + ' 64" aria-hidden="true" focusable="false">' + c + "</svg>";
    return {
      ecoute: () => sv('<path d="M7 26h9l12-10v32L16 38H7z" fill="#EBD56B" ' + S + '/><path d="M34 25q5 7 0 14M40 20q9 12 0 24" fill="none" ' + S + '/><circle cx="50" cy="47" r="11" fill="#FFFBF2" ' + S + '/><path d="M44.5 44.5a6 6 0 1 1 .4 5.3" fill="none" ' + S + '/><path d="M42.8 40.6l1.8 4.2 4.2-1.6" fill="none" ' + S + '/><text x="50.5" y="50.6" font-size="9" ' + T + '>2</text>'),
      reponse: () => sv([["A", 4, 6], ["B", 32, 6], ["C", 4, 29], ["D", 32, 29]].map(([l, x, y]) => '<rect x="' + x + '" y="' + y + '" width="23" height="18" rx="5" fill="' + (l === "B" ? N : "#FFFBF2") + '" ' + S + '/><text x="' + (x + 11.5) + '" y="' + (y + 13.4) + '" font-size="12" ' + T + (l === "B" ? ' style="fill:#ECD567"' : "") + ">" + l + "</text>").join("") + '<circle cx="54" cy="54" r="7.5" fill="#AE3A2C" ' + S + '/><path d="M50.6 54l2.6 2.6 4.4-5.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
      vite: P => { const n = P.length, w = 76 / n, C = ["#ECD567", "#F0AC45", "#EC7739"];
        return sv('<circle cx="15" cy="15" r="9" fill="#FFFBF2" ' + S + '/><path d="M15 9.5V15l3.5 2.5M12 4h6" fill="none" ' + S + '/><path d="M30 12h36m-6-4l6 4-6 4M36 19h22" fill="none" ' + S + '/>'
          + P.map(([s, p], k) => '<rect x="' + (4 + k * w).toFixed(1) + '" y="29" width="' + w.toFixed(1) + '" height="18" fill="' + C[Math.min(k, 2)] + '"/><text x="' + (4 + (k + .5) * w).toFixed(1) + '" y="42.5" font-size="12" ' + T + ">" + p + "</text>" + (s === null ? "" : '<text x="' + (4 + (k + 1) * w).toFixed(1) + '" y="60" font-size="8.5" ' + T + ">" + s + " s</text>")).join("")
          + '<rect x="4" y="29" width="76" height="18" rx="6" fill="none" ' + S + '/>' + P.slice(0, -1).map((x, k) => '<path d="M' + (4 + (k + 1) * w).toFixed(1) + ' 27v22" ' + S + "/>").join(""), 84); },
      score: m => sv('<path d="M22 36l-7 22 9-4 5 8 5-14M42 36l7 22-9-4-5 8-5-14" fill="#C9B8F0" ' + S + '/><circle cx="32" cy="26" r="20" fill="#EBD56B" ' + S + '/><circle cx="32" cy="26" r="14" fill="#FFFBF2" stroke="' + N + '" stroke-width="1.4"/><text x="32" y="31" font-size="' + (String(m).length > 2 ? 10 : 13) + '" ' + T + ">/" + m + "</text>"),
      points: (m, par) => sv('<path d="M32 5l7 15.4 16.7 1.9-12.4 11.3 3.4 16.5L32 41.8l-14.7 8.3 3.4-16.5L8.3 22.3 25 20.4z" fill="#EBD56B" ' + S + '/><text x="32" y="34" font-size="13" ' + T + ">" + par + "</text>"),
      son: () => sv('<rect x="10" y="5" width="25" height="54" rx="6" fill="#FFFBF2" ' + S + '/><path d="M19 10h7" ' + S + '/><path d="M16 38h4l5-4v16l-5-4h-4z" fill="#EBD56B" stroke="' + N + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M35 17v8M35 30v8" stroke="' + N + '" stroke-width="4" stroke-linecap="round"/><path d="M43 24q6 8 0 16M49 18q11 14 0 28" fill="none" ' + S + '/><text x="47" y="14" font-size="11" ' + T + '>+</text>') };
  })();
  const mk = (t, c, txt) => { const x = document.createElement(t); if (c) x.className = c; if (txt !== undefined) x.textContent = txt; return x; };
  const charger = () => module || (module = new Promise((ok, ko) => {
    if (window.PharmacoXylophone) return ok(window.PharmacoXylophone);
    const sc = document.createElement("script"); sc.src = "xylophone.js";
    sc.onload = () => (window.PharmacoXylophone ? ok(window.PharmacoXylophone) : ko()); sc.onerror = () => { module = null; ko(); };
    document.head.appendChild(sc);
  }));
  const appel = async corps => {
    const mem = memoire();
    if (!mem.code || !mem.prenom) return null;
    const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ code: mem.code, prenom: mem.prenom, action: "blind", seance }, corps)) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j };
  };
  // Lendemain de la clôture, en toutes lettres : « 2026-12-29 » donne « 30 décembre ».
  const lendemain = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return "";
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));
    return (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + MOIS[d.getUTCMonth()];
  };
  const jugee = () => Array.isArray(vue && vue.detail);                 // le serveur rend-il le verdict ?
  const maxi = () => (vue && Number(vue.max)) || (vue ? vue.nb * 2 : 0);
  const bruts = () => (vue && Array.isArray(vue.paliers) && vue.paliers.length ? vue.paliers : null);
  // Handicap (demande du pharmacien, 25 décembre, pour sa propre fiche) : la vue porte `cap`, le palier le plus haut que ce
  // joueur peut gagner. Les paliers affichés (bandeau du chrono, traits, notice) sont bornés à ce plafond, et deux paliers
  // devenus égaux n'en font plus qu'un ; le barème de la série reste compté sur le meilleur palier du serveur (`haut`).
  const cap = () => { const c = vue ? Number(vue.cap) : 0; return c > 0 ? c : 0; };
  const paliers = () => {
    const P = bruts(), c = cap(); if (!P || !c) return P;
    const Q = P.map(([s, p]) => [s, Math.min(Number(p) || 0, c)]);
    return Q.filter((q, k) => k === Q.length - 1 || q[1] !== Q[k + 1][1]);
  };
  const haut = () => (bruts() ? Math.max(1, ...bruts().map(p => Number(p[1]) || 0)) : 2); // points du meilleur palier
  const palierA = t => { for (const [s, p] of paliers() || []) if (s === null || t <= s) return p; return 0; }; // affichage seulement
  const ptsAir = d => (d.juste ? Number(d.pts) || 2 : 0);
  const enLettres = n => ({ 10: "Dix", 20: "Vingt" })[n] || String(n);
  const points = (n, abr) => n + (abr ? " pt" : " point") + (n > 1 ? "s" : "");
  const secondes = t => String(t).replace(".", ",") + " s";

  /* ---------- Le silence autour de l'air ---------- */
  const son = on => {
    if (Boolean(window.PharmacoBlindSon) === on) return;
    window.PharmacoBlindSon = on;
    try { window.dispatchEvent(new Event("pm-blind-son")); } catch (e) {}
    if (!on) return;
    document.querySelectorAll("#avPanel audio, #avPanel video").forEach(m => { try { if (!m.paused && !m.muted) m.pause(); } catch (e) {} });
    try { if (typeof avMusique === "function") avMusique(); } catch (e) {} // l'ambiance du sapin s'arrête en fondu
  };

  /* ---------- Les styles ---------- */
  const CSS = `
.bt-sapin{margin-top:18px;padding-top:14px;border-top:2px dashed var(--line,#26076D);font-family:var(--display,"Bricolage Grotesque","Trebuchet MS",system-ui,sans-serif);color:var(--on-surface,#26076D);text-align:left}
.bt-sapin *{box-sizing:border-box}
.bt-h{margin:0;font:800 1.15rem/1.2 var(--display,"Bricolage Grotesque",system-ui,sans-serif);text-wrap:balance}
.bt-tete{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:8px 0 0;font:600 .72rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#4E3D7C)}
.bt-tete b{font:800 1rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:var(--on-surface,#26076D);font-variant-numeric:tabular-nums;letter-spacing:0}
.bt-p{margin:8px 0 0;font-size:.95rem;line-height:1.4}
.bt-notice{container-type:inline-size;margin:10px 0 0}
.bt-regles{margin:0;padding:0;list-style:none;display:grid;gap:8px}
.bt-regles li{display:flex;align-items:center;gap:10px;margin:0;padding:6px 10px 6px 6px;border:1.5px solid var(--line,#26076D);border-radius:10px;background:#FFFBF2;font-size:.88rem;line-height:1.32}
.bt-regles svg{flex:0 0 auto;width:58px;height:58px;padding:4px;border-radius:9px;background:#EFE9FB}
.bt-regles .rg-v svg{width:76px}.bt-regles .rg-v svg,.bt-regles .rg-o svg{background:#FCE8DC}
.bt-regles span{min-width:0}
.bt-regles b{display:block;margin:0 0 2px;font:800 .74rem/1.2 var(--display,"Bricolage Grotesque",system-ui,sans-serif);letter-spacing:.05em;text-transform:uppercase}
@container (min-width:440px){.bt-regles{grid-template-columns:1fr 1fr}.bt-regles li:last-child:nth-child(odd){grid-column:1/-1}}
.bt-warn{margin:12px 0 0;padding:9px 11px;border:2px solid var(--line,#26076D);border-radius:10px;background:#F7EBB8;font-size:.9rem;line-height:1.35}
.bt-acts{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0 0}
.bt-go,.bt-non{min-height:48px;margin:0;padding:9px 20px;font:800 1rem/1.1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);border:2.5px solid var(--line,#26076D);border-radius:999px;cursor:pointer;touch-action:manipulation}
.bt-go{flex:1 1 200px;color:var(--pressed-on,#ECD567);background:var(--pressed,#26076D);box-shadow:3px 3px 0 var(--shadow,#26076D)}
.bt-non{color:var(--on-surface,#26076D);background:#fff}
.bt-go:active:not(:disabled){transform:translate(2px,2px);box-shadow:1px 1px 0 var(--shadow,#26076D)}
.bt-go:disabled{opacity:.6;cursor:default;box-shadow:none}
.bt-sapin button:focus-visible{outline:3px solid var(--focus,#26076D);outline-offset:3px}
.bt-chrono{position:relative;height:16px;margin:10px 0 0;border:2.5px solid var(--line,#26076D);border-radius:999px;background:#fff;overflow:hidden}
.bt-chrono i{position:absolute;inset:0;transform-origin:0 50%;background:#ECD567}
.bt-chrono.p2 i{background:#F0AC45}.bt-chrono.fin i,.bt-chrono.p1 i{background:#EC7739}
.bt-chrono::after{content:"";position:absolute;z-index:1;inset:0;pointer-events:none;background:var(--traits,none)}
.bt-temps{margin:4px 0 0;font:600 .72rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C);font-variant-numeric:tabular-nums}
.bt-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0 0}
.bt-opt{display:flex;align-items:center;gap:9px;min-width:0;min-height:54px;margin:0;padding:8px 10px;text-align:left;font:700 .92rem/1.2 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:var(--on-surface,#26076D);background:#fff;border:2.5px solid var(--line,#26076D);border-radius:12px;cursor:pointer;touch-action:manipulation}
.bt-opt i{display:grid;place-items:center;flex:0 0 auto;width:28px;height:28px;border-radius:50%;border:2px solid var(--line,#26076D);background:#F4F2F8;font:800 .85rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);font-style:normal}
.bt-opt span{min-width:0;overflow-wrap:break-word;hyphens:auto}
.bt-opt:disabled{cursor:default;opacity:.55}
.bt-opt.pris{opacity:1;background:var(--pressed,#26076D);color:var(--pressed-on,#ECD567)}
.bt-opt.pris i{background:#ECD567;color:#26076D}
.bt-verdict{margin:12px 0 0;padding:12px;border:2.5px solid var(--line,#26076D);border-radius:12px;background:#fff;font-size:.95rem;line-height:1.4}
.bt-verdict b{display:block;font-size:1.05rem;line-height:1.25}
.bt-verdict.bon{background:#DDF3E6;border-color:#1C7454}.bt-verdict.faux{background:#F8DCD6;border-color:#AE3A2C;border-style:dashed}
.bt-note{margin:8px 0 0;min-height:1.2em;font:600 .72rem/1.4 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.bt-detail{margin:12px 0 0;padding:0;list-style:none;display:grid;gap:6px}
.bt-detail li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:9px;align-items:baseline;padding:8px 10px;border:2px solid var(--line,#26076D);border-radius:10px;background:#fff;font-size:.88rem;line-height:1.3}
.bt-detail li.faux{border-style:dashed;background:#FBF1EE}
.bt-detail small{display:block;font:600 .68rem/1.35 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.bt-detail em{font:800 .8rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);font-style:normal;font-variant-numeric:tabular-nums}
@media(max-width:380px){.bt-opt{font-size:.8rem;padding:6px;gap:6px}.bt-opt i{width:24px;height:24px;font-size:.75rem}}
@media(prefers-reduced-motion:reduce){.bt-go:active:not(:disabled){transform:none}}
/* Devant le rideau : les boutons de lancement. */
.bt-rideau{--velours:linear-gradient(180deg,rgba(0,0,0,.4),rgba(0,0,0,0) 24%,rgba(0,0,0,0) 80%,rgba(0,0,0,.45)),repeating-linear-gradient(90deg,#5c0a22 0,#a3173f 8px,#d42a5c 12px,#8c1235 19px,#5c0a22 26px);position:relative;isolation:isolate;min-height:200px;margin:12px 0 0;border-radius:16px;overflow:hidden;border:2.5px solid var(--line,#26076D);background:#12032f;box-shadow:0 5px 12px rgba(38,7,109,.35)}
.bt-rideau .pan{position:absolute;top:0;bottom:0;width:51%;background:var(--velours);animation:bt-rid 5s ease-in-out infinite alternate}
.bt-rideau .pan.g{left:0;transform-origin:0 0}.bt-rideau .pan.d{right:0;transform-origin:100% 0;animation-delay:-2.5s}
.bt-rideau .pan::after,.bt-ouv::after{content:"";position:absolute;left:0;right:0;bottom:0;height:9px;background:repeating-linear-gradient(90deg,#f7e08a 0 2px,#b98d1e 2px 4px);box-shadow:0 -2px 0 #8a6a12}
@keyframes bt-rid{to{transform:skewX(1.3deg)}}
.bt-rideau::before{content:"";position:absolute;z-index:1;inset:0;pointer-events:none;background:radial-gradient(ellipse 48% 62% at 50% 56%,rgba(255,236,170,.55),rgba(255,236,170,0) 70%),linear-gradient(180deg,rgba(0,0,0,.5),rgba(0,0,0,0) 32%,rgba(0,0,0,0) 76%,rgba(0,0,0,.5)),radial-gradient(ellipse 4px 100% at 50% 50%,rgba(0,0,0,.6),rgba(0,0,0,0))}
.bt-rideau .fr{position:absolute;z-index:2;left:0;right:0;top:0;height:34px;background:linear-gradient(180deg,#4d0719 0 5px,rgba(0,0,0,0) 5px),radial-gradient(ellipse 28px 34px at 50% 0,#c9245a 0,#93133a 55%,#5c0a22 90%,#e9c95a 91% 98%,rgba(0,0,0,0) 100%) 50% 0/56px 34px repeat-x;filter:drop-shadow(0 4px 4px rgba(0,0,0,.65))}
.bt-rideau .aff{position:relative;z-index:3;min-height:200px;padding:46px 12px 16px;display:grid;place-content:center;justify-items:center;gap:12px;text-align:center}
.bt-rideau small{font:600 .72rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);letter-spacing:.06em;text-transform:uppercase;color:#FFF3C9;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.8)}
.bt-rideau .bt-acts{margin:0;justify-content:center}
.bt-rideau .bt-go{position:relative;flex:0 1 auto;min-height:58px;padding:12px 28px;font-size:1.15rem;color:#26076D;background:linear-gradient(180deg,#fff8cf,#ECD567 45%,#c49c22);border:2px solid #6e5413;box-shadow:inset 0 2px 0 rgba(255,255,255,.85),inset 0 -3px 0 rgba(110,84,19,.45),0 6px 0 #6e5413,0 14px 20px rgba(0,0,0,.6),0 0 26px 6px rgba(255,236,170,.45)}
.bt-rideau .bt-go::after{content:"";position:absolute;inset:-4px;border-radius:999px;border:3px solid rgba(255,240,180,.9);pointer-events:none;animation:bt-lance 1.5s ease-out infinite}
.bt-rideau .bt-go:active:not(:disabled){transform:translateY(5px);box-shadow:inset 0 2px 0 rgba(255,255,255,.85),0 1px 0 #6e5413,0 4px 6px rgba(0,0,0,.6)}
.bt-rideau .bt-go:disabled::after{animation:none;opacity:0}
@keyframes bt-lance{from{transform:scale(1);opacity:.9}to{transform:scale(1.22,1.5);opacity:0}}
/* Le rideau s'ouvre sur la scène au lancement de l'air. */
.bt-ouv{--velours:linear-gradient(180deg,rgba(0,0,0,.4),rgba(0,0,0,0) 24%,rgba(0,0,0,0) 80%,rgba(0,0,0,.45)),repeating-linear-gradient(90deg,#5c0a22 0,#a3173f 8px,#d42a5c 12px,#8c1235 19px,#5c0a22 26px);position:absolute;z-index:5;top:0;bottom:0;width:51%;background:var(--velours);pointer-events:none}
.bt-ouv.g{left:0;animation:bt-ouv-g 1.1s cubic-bezier(.6,0,.3,1) .1s both}.bt-ouv.d{right:0;animation:bt-ouv-d 1.1s cubic-bezier(.6,0,.3,1) .1s both}
@keyframes bt-ouv-g{to{transform:translateX(-94%) skewX(-2deg)}}@keyframes bt-ouv-d{to{transform:translateX(94%) skewX(2deg)}}
/* Plein écran, de l'ouverture du rideau au verdict : le bloc devient la salle de spectacle. */
html.bt-plein-on,html.bt-plein-on body{overflow:hidden}
.bt-sapin.bt-plein{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;margin:0;border:0;overflow:hidden;padding:max(12px,env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) max(14px,env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px));background:radial-gradient(130% 60% at 50% 0,#3a1a8c,#16043f 55%,#07011c);box-shadow:0 -50vmax 0 50vmax #3a1a8c,0 50vmax 0 50vmax #07011c;color:#FFFBF2;animation:bt-plein-in .4s cubic-bezier(.2,.8,.3,1)}
@keyframes bt-plein-in{from{transform:scale(.88);opacity:0}}
.bt-plein .bt-h{display:none}
.bt-plein .bt-tete{margin:0;color:#cfc6ee;flex:none}.bt-plein .bt-tete b{color:#ECD567}
.bt-plein .bt-chrono{height:20px;border-color:#ECD567;flex:none}
.bt-plein .bt-temps,.bt-plein .bt-note{color:#cfc6ee;flex:none}
.bt-plein .bt-scene{flex:1 1 0;min-height:0;display:flex;margin-top:8px}
.bt-plein .xy{flex:1 1 0;min-height:0;min-width:0;display:flex;flex-direction:column;margin:0}
.bt-plein .xy-sc{flex:1 1 0;min-height:0;width:100%;max-width:none;display:flex;flex-direction:column;justify-content:flex-end;border-color:#0b0222;box-shadow:inset 0 0 44px rgba(0,0,0,.65),0 0 0 1.5px rgba(236,213,103,.45)}
.bt-plein .xy-inst{width:100%}
.bt-plein .xy-btn{color:#26076D}
.bt-plein .xy-aide{color:#cfc6ee}
.bt-plein .bt-opts,.bt-plein .bt-acts{width:100%;max-width:720px;margin-inline:auto;flex:none}
.bt-plein .bt-opts{gap:15px 9px;padding-bottom:7px}
.bt-plein .bt-opt{position:relative;border:1.5px solid #6b3a16;border-radius:10px;transition:transform .08s,box-shadow .08s;background:linear-gradient(90deg,rgba(255,255,255,.55),rgba(255,255,255,0) 22%,rgba(90,50,10,0) 75%,rgba(90,50,10,.16)),repeating-linear-gradient(91deg,rgba(120,70,20,0) 0 4px,rgba(120,70,20,.11) 4px 5px,rgba(120,70,20,0) 5px 11px),linear-gradient(180deg,#fcebc8,#efd09a 55%,#e0b877);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),inset 0 -2px 0 rgba(90,50,10,.25),0 5px 0 #8a5527,0 6px 0 #3d1c0c,0 12px 10px rgba(0,0,0,.35)}
.bt-plein .bt-opt:active:not(:disabled){transform:translateY(4px);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.9),0 1px 0 #8a5527,0 2px 0 #3d1c0c}
.bt-plein .bt-opt i{border:0;background:radial-gradient(circle at 34% 28%,#8f72e0,#3a1a8c 46%,#190448);box-shadow:inset -2px -3px 4px rgba(0,0,0,.4),0 2px 2px rgba(60,30,0,.45);color:#ECD567}
.bt-plein .bt-opt:disabled{opacity:.72;filter:saturate(.75)}
.bt-plein .bt-opt.pris{opacity:1;filter:none;color:#26076D;box-shadow:inset 0 1.5px 0 #fff,0 5px 0 #8a5527,0 6px 0 #3d1c0c,0 0 0 3px #ECD567}
.bt-plein .bt-opt.bon{opacity:1;filter:none;background:linear-gradient(180deg,#eefaf2,#c4e9d3 60%,#a5d9bb);border-color:#1C7454;box-shadow:inset 0 1.5px 0 #fff,0 5px 0 #1C7454,0 6px 0 #0e3f2d,0 0 14px 3px rgba(28,116,84,.45);animation:bt-bon .6s cubic-bezier(.3,1.5,.5,1)}
.bt-plein .bt-opt.bon i{background:radial-gradient(circle at 34% 28%,#5fc79c,#1C7454 50%,#0e3f2d);color:#fff}
.bt-plein .bt-opt.faux{opacity:1;filter:none;background:linear-gradient(180deg,#fdeeea,#f3cfc7);border:2px dashed #AE3A2C;box-shadow:0 2px 0 #7e2a1f;transform:translateY(3px);animation:bt-faux .42s ease-out}
@keyframes bt-bon{0%{transform:scale(.93)}55%{transform:scale(1.06)}}
@keyframes bt-faux{20%{transform:translate(-6px,3px)}40%{transform:translate(6px,3px)}60%{transform:translate(-4px,3px)}80%{transform:translate(3px,3px)}}
.bt-plein .bt-verdict{position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%)}
.bt-plein .bt-acts{margin-top:10px}
.bt-plein .bt-go{flex:1 1 auto;color:#26076D;background:linear-gradient(180deg,#fff8cf,#ECD567 45%,#c49c22);border:2px solid #6e5413;box-shadow:inset 0 2px 0 rgba(255,255,255,.85),0 5px 0 #6e5413}
.bt-plein.bt-vu .xy-aide{display:none}
@media(max-height:620px){.bt-plein.bt-vu .xy-bar{display:none}.bt-plein .xy-rv>div{padding:10px 10px 11px}}
@media(prefers-reduced-motion:reduce){.bt-rideau .pan,.bt-rideau .bt-go::after,.bt-sapin.bt-plein,.bt-plein .bt-opt.bon,.bt-plein .bt-opt.faux{animation:none}.bt-ouv.g{animation:none;transform:translateX(-94%)}.bt-ouv.d{animation:none;transform:translateX(94%)}}
`;
  const styles = () => { if (document.getElementById("bt-css")) return; const s = mk("style"); s.id = "bt-css"; s.textContent = CSS; document.head.appendChild(s); };

  /* ---------- Les écrans ---------- */
  const libere = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (lecteur) { try { lecteur.demonter(); } catch (e) {} lecteur = null; }
    if (tableau) { try { tableau.fermer(); } catch (e) {} tableau = null; }
  };
  // Plein écran de l'air : le bloc passe par-dessus la page ; la scène prend la place libre, l'instrument grandit avec elle.
  const plein = on => {
    if (zone) zone.classList.toggle("bt-plein", on);
    if (zone && !on) zone.classList.remove("bt-vu");
    document.documentElement.classList.toggle("bt-plein-on", on);
  };
  const grandir = () => {
    const x = zone && zone.querySelector(".xy"); if (!x) return;
    x.classList.add("grand"); x.style.setProperty("--u", 1);
    const sc = x.querySelector(".xy-sc"); if (sc) x.style.setProperty("--u", Math.min(1.7, Math.max(1, (sc.clientHeight - 124) * 0.6 / 128)).toFixed(2));
  };
  // Les boutons de lancement devant le rideau fermé.
  const rideau = (acts, haut, bas) => {
    const r = mk("div", "bt-rideau"), a = mk("div", "aff");
    r.append(mk("i", "pan g"), mk("i", "pan d"), mk("b", "fr"));
    if (haut) a.append(mk("small", "", haut));
    a.append(acts);
    if (bas) a.append(mk("small", "", bas));
    r.append(a); return r;
  };
  // Les danseurs : le meeple du joueur d'abord, puis cinq autres joueurs au hasard. Sans liste, meeples de bois.
  const reunir = async () => {
    try {
      const A = window.PharmacoAcces; if (!A || !A.joueurs || !A.dessin) return;
      const r = await A.joueurs(A.code()), moi = String(memoire().prenom || ""), L = ((r && r.joueurs) || []).slice();
      for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = L[i]; L[i] = L[j]; L[j] = t; }
      L.sort((a, b) => (b.pseudo === moi) - (a.pseudo === moi));
      const D = await Promise.all(L.slice(0, 6).map(j => A.dessin(j.avatar, j.brigade)));
      troupe = D.filter(d => typeof d === "string" && /^<svg[\s>]/.test(d));
    } catch (e) {}
  };
  // Pendant la série : la somme des paliers (sur 30 ou 60) ; à la fin, le tableau donne les points ramenés au plafond.
  const scoreTete = () => String(paliers() && vue.brut !== undefined ? vue.brut : vue.pts || 0);
  const tete = (gauche, score) => {
    const t = mk("p", "bt-tete"); t.append(mk("span", "", gauche));
    if (score) { const s = mk("span", "", "Score "); s.append(mk("b", "", scoreTete())); if (paliers() && vue.brut !== undefined) s.append("/" + vue.nb * haut()); t.append(s); }
    return t;
  };
  const bouton = (cls, txt, fn) => { const b = mk("button", cls, txt); b.type = "button"; b.addEventListener("click", fn); return b; };
  const lignes = () => {
    const ul = mk("ul", "bt-detail");
    vue.detail.forEach((d, i) => {
      const li = mk("li", d.juste ? "" : "faux"), c = mk("span");
      c.append(mk("b", "", String(d.titre)), mk("small", "", d.juste ? "Reconnu" + (d.t !== undefined ? " en " + secondes(d.t) : "") : d.choix ? "Votre réponse : " + d.choix : "Sans réponse"));
      li.append(mk("em", "", String(i + 1)), c, mk("em", "", d.juste ? "+" + ptsAir(d) : "0"));
      ul.append(li);
    });
    return ul;
  };
  const bilan = corps => {
    const X = window.PharmacoXylophone; if (!X || !X.bilan) return;
    const D = vue.detail, bonnes = vue.bonnes !== undefined ? vue.bonnes : D.filter(d => d.juste).length, vides = D.filter(d => !d.choix).length;
    const pts = vue.pts !== undefined ? vue.pts : D.reduce((s, d) => s + ptsAir(d), 0), part = maxi() ? pts / maxi() : 0;
    const T = D.filter(d => d.juste && d.t !== undefined).map(d => Number(d.t)), H = haut(), HC = cap() ? Math.min(H, cap()) : H;
    const brut = vue.brut !== undefined ? vue.brut : D.reduce((s, d) => s + ptsAir(d), 0);
    tableau = X.bilan(corps, {
      score: pts, max: maxi(), airs: paliers() ? D.map(ptsAir) : D.map(d => (d.juste ? 1 : 0)), haut: paliers() ? H : 1,
      chiffres: paliers()
        ? [[bonnes + "/" + vue.nb, "airs reconnus"], [D.filter(d => ptsAir(d) >= HC).length, "à " + HC + " points"], T.length ? [secondes((T.reduce((a, b) => a + b, 0) / T.length).toFixed(1)), "temps moyen"] : [vides, "sans réponse"], [brut + "/" + vue.nb * H, "au barème"]]
        : [[bonnes + "/" + vue.nb, "airs reconnus"], [vides, "sans réponse"], [vue.nb, "airs joués"]],
      phrase: part >= 0.8 ? "Oreille validée : lot libéré avec les félicitations du contrôle." : part >= 0.5 ? "Dosage correct : quelques airs sont restés sous scellé." : "Lot à retravailler : un tour de chant s'impose avant le réveillon."
    });
  };

  function peindre() {
    if (!zone || !zone.isConnected || !vue) return;
    libere();
    zone.textContent = "";
    zone.append(mk("h3", "bt-h", "Blind test au xylophone"));
    const fini = vue.fini || vue.i >= vue.nb;
    if (vue.etat === "close") { son(false); return clos(); }
    if (vue.q) return manche();
    plein(false);
    son(false);
    if (fini) return termine();
    if (!vue.i) return accueil();
    entreDeux();
  }
  function accueil() {
    zone.append(mk("p", "bt-p", enLettres(vue.nb) + " airs joués au xylophone, tirés au sort. À vous de retrouver le titre de chacun."));
    // Notice en cartes illustrées (demande du pharmacien, 18 décembre, sur le modèle des règles en schémas du Pharmadoku
    // et des notices des jeux d'adresse) : un dessin, un titre, la phrase. Les paliers et le plafond viennent de la vue.
    const ul = mk("ul", "bt-regles"), P = paliers(), par = Math.round(maxi() / vue.nb) || 2;
    const carte = (cls, dessin, titre, txt) => { const li = mk("li", cls); li.innerHTML = PICTO[dessin](cls === "rg-v" ? P : maxi(), par); const s = mk("span"); s.append(mk("b", "", titre), txt); li.append(s); ul.append(li); };
    carte("rg-e", "ecoute", "Écouter", "Chaque air est joué une fois, avec deux réécoutes au plus.");
    carte("rg-r", "reponse", "Répondre", "Quatre titres proposés, une seule réponse, scellée dès le toucher.");
    if (P) {
      carte("rg-v", "vite", "Aller vite", "Bonne réponse : " + P.map(([s, p], k) => k ? p + (s === null ? " ensuite" : " dans les " + s) : points(p) + (s === null ? "" : " dans les " + s + " premières secondes")).join(", ") + "." + (cap() ? " Handicap : " + points(cap()) + " au plus par air." : "") + " Le chrono part au lancement de l'air.");
      carte("rg-s", "score", "Le score", "Vos points de la série ramenés sur " + maxi() + ", arrondis.");
    } else carte("rg-s", "points", "Les points", points(par) + " par air reconnu, " + maxi() + " au plus. Le chrono court dès le lancement de l'air.");
    carte("rg-o", "son", "Le son", "Montez le son et désactivez le mode silencieux avant de lancer.");
    const notice = mk("div", "bt-notice"); notice.append(ul); zone.append(notice);
    const acts = mk("div", "bt-acts");
    if (confirme) {
      const w = mk("p", "bt-warn"); w.setAttribute("role", "alert");
      w.append("Vous jouez en tant que ", mk("b", "", String(memoire().prenom || "")), ". " + enLettres(vue.nb) + " airs d'affilée, une seule série : dès le lancement, le chrono de chaque air est impossible à arrêter.");
      zone.append(w);
      acts.append(bouton("bt-go", "Je confirme, je lance", lancer), bouton("bt-non", "Pas maintenant", () => { confirme = false; peindre(); }));
    } else acts.append(bouton("bt-go", "Lancer le blind test", () => { confirme = true; peindre(); const b = zone.querySelector(".bt-go"); if (b) b.focus({ preventScroll: true }); }));
    zone.append(rideau(acts, enLettres(vue.nb) + " airs, " + maxi() + " points au plus", confirme ? "" : ECOUTE + " s de musique par air, en plein écran"), mk("p", "bt-note", note));
  }
  function verdict() {
    const D = jugee() ? vue.detail[vue.detail.length - 1] : null;
    if (D) {
      const v = mk("div", "bt-verdict " + (D.juste ? "bon" : "faux")); v.setAttribute("role", "status");
      v.append(mk("b", "", D.juste ? "Bien entendu : +" + points(ptsAir(D)) + (D.t !== undefined ? " (" + secondes(D.t) + ")" : "") : D.choix ? "Raté" : "Temps écoulé"), "C'était « " + D.titre + " »." + (!D.juste && D.choix ? " Vous aviez répondu « " + D.choix + " »." : ""));
      return v;
    }
    const v = mk("div", "bt-verdict"); v.setAttribute("role", "status");
    v.append(mk("b", "", dernier && dernier.vide ? "Temps écoulé" : "Réponse scellée"), dernier && dernier.vide ? "Cet air est scellé sans réponse." : "Le verdict sortira avec les résultats.");
    return v;
  }
  function entreDeux() {
    zone.append(tete("Air " + vue.i + " sur " + vue.nb, jugee()), verdict());
    const acts = mk("div", "bt-acts"); acts.append(bouton("bt-go", "Air suivant", lancer));
    zone.append(rideau(acts, "Air " + (vue.i + 1) + " sur " + vue.nb, ECOUTE + " s de musique, en plein écran"), mk("p", "bt-note", note));
  }
  function termine() {
    zone.append(tete(vue.nb + " airs sur " + vue.nb, false));
    if (jugee()) { const c = mk("div"); zone.append(c); bilan(c); zone.append(lignes()); return; }
    const j = lendemain(vue.ferme);
    zone.append(mk("p", "bt-p", enLettres(vue.nb) + " réponses scellées" + (j ? ", résultats le " + j + "." : ".")));
  }
  function clos() {
    if (!jugee() || !vue.detail.length) { zone.append(mk("p", "bt-p", "Le blind test est clos.")); return; }
    zone.append(tete("Résultats", false));
    const c = mk("div"); zone.append(c); bilan(c); zone.append(lignes());
  }
  function manche() {
    const Q = vue.q, X = window.PharmacoXylophone;
    son(true);
    zone.append(tete("Air " + Q.k + " sur " + vue.nb, jugee()));
    const barre = mk("div", "bt-chrono"), jauge = mk("i"), temps = mk("p", "bt-temps");
    barre.setAttribute("aria-hidden", "true"); barre.append(jauge);
    const scene = mk("div", "bt-scene"), opts = mk("div", "bt-opts"), msg = mk("p", "bt-note", note);
    msg.setAttribute("role", "status");
    (Q.options || []).slice(0, 4).forEach((t, k) => {
      const b = mk("button", "bt-opt" + (choisi === k ? " pris" : "")); b.type = "button"; b.dataset.k = k; b.disabled = envoi;
      b.append(mk("i", "", "ABCD"[k]), mk("span", "", String(t)));
      b.addEventListener("click", () => repondre(k));
      opts.append(b);
    });
    zone.append(barre, temps, scene, opts, msg);
    duree = Number(Q.duree) || 30;
    const P = paliers();
    if (P) barre.style.setProperty("--traits", P.filter(p => p[0] !== null && p[0] < duree).map(p => "linear-gradient(#26076D,#26076D) " + (100 - p[0] / duree * 100).toFixed(2) + "% 0/2.5px 100% no-repeat").join(",") || "none");
    plein(true);
    if (X) {
      lecteur = X.monter(scene, { notes: Q.notes, tempo: Q.tempo, timbre: Q.timbre, relectures: 2, decor: "meeples", duree: ECOUTE, danseurs: troupe, onDebut: grandir });
      const sc = scene.querySelector(".xy-sc"); if (sc) { sc.append(mk("i", "bt-ouv g"), mk("i", "bt-ouv d")); }
      grandir();
      if (geste) { geste = false; lecteur.jouer(); } // lancé dans un geste : l'air part seul ; page rechargée : bouton « Écouter »
    }
    seconde = -1; let enjeu = -1;
    const pas = () => {
      const reste = Math.max(0, (echeance - performance.now()) / 1000), s = Math.ceil(reste), e = P ? palierA(duree - reste) : 0;
      jauge.style.transform = "scaleX(" + Math.min(1, reste / duree).toFixed(4) + ")";
      if (s !== seconde || e !== enjeu) {
        const tic = s !== seconde; seconde = s; enjeu = e; temps.textContent = s + " s pour répondre" + (e ? " · " + points(e) + " en jeu" : ""); barre.classList.toggle("fin", s <= 5);
        barre.classList.toggle("p2", e === 2); barre.classList.toggle("p1", e === 1);
        if (tic && s <= 5 && s > 0 && !envoi) vibre("tic");
      }
      if (reste <= 0) { if (!envoi) repondre(-1); return; }
      raf = requestAnimationFrame(pas);
    };
    pas();
  }

  /* ---------- Les échanges ---------- */
  const recoit = v => { vue = v; if (v && v.q) echeance = performance.now() + Math.max(0, Number(v.q.reste) || 0) * 1000; };
  const REFUS = { sapin: () => "Ouvrez d'abord la goutte du " + jour + " dans le sapin.", avenir: "Le blind test n'est pas encore ouvert.", close: "Le blind test est clos.", fini: "Tous les airs sont joués." };
  const refus = e => { const m = REFUS[e]; return typeof m === "function" ? m() : m || ""; };
  async function lancer() {
    if (enCours) return;
    enCours = true; note = "";
    try { window.PharmacoXylophone && window.PharmacoXylophone.eveil(); } catch (e) {} // dans le geste, avant tout appel au serveur
    zone.querySelectorAll(".bt-go,.bt-non").forEach(b => (b.disabled = true));
    let r = null; try { r = await appel({ lancer: true }); } catch (e) { r = null; }
    enCours = false;
    if (r && r.j && r.j.blind) { recoit(r.j.blind); confirme = false; choisi = null; dernier = null; geste = Boolean(vue.q); if (!vue.q) note = refus(r.j.error); }
    else note = r && r.status === 401 ? "Code inconnu : reconnectez-vous aux Pharmacogames." : (r && refus(r.j && r.j.error)) || "Le serveur ne répond pas : rien n'est lancé. Réessayez dans un moment.";
    peindre();
  }
  // Une réponse n'est jamais perdue : gardée sur l'appareil, renvoyée tant que le serveur n'a pas répondu.
  async function repondre(k) {
    if (envoi || !vue || !vue.q) return;
    envoi = true; choisi = k >= 0 ? k : null;
    const n = vue.q.k, z = zone, s = seance; // la séance du toucher, même si la goutte change pendant un renvoi
    ecrire(cleAttente(s), { k: n, rep: k });
    if (lecteur) try { lecteur.arreter(); } catch (e) {}
    cancelAnimationFrame(raf);
    z.querySelectorAll(".bt-opt").forEach(b => { b.disabled = true; b.classList.toggle("pris", +b.dataset.k === k); });
    const msg = z.querySelector(".bt-note");
    if (k >= 0) vibre("ok");
    for (let essaiN = 0; ; essaiN++) {
      let r = null; try { r = await appel({ rep: k, seance: s }); } catch (e) { r = null; }
      if (r && r.j && r.j.blind) {
        ecrire(cleAttente(s), null); if (z !== zone) return; envoi = false;
        dernier = { vide: k < 0 || r.j.error === "delai" }; note = r.j.error === "delai" ? "Réponse arrivée après le chrono : air scellé sans réponse." : "";
        recoit(r.j.blind); choisi = null;
        if (jugee() && vue.detail.length) vibre(vue.detail[vue.detail.length - 1].juste ? "bravo" : "rate");
        if (z === zone) { if (!reveler(k)) peindre(); }
        return;
      }
      if (r && r.status === 401) { envoi = false; note = "Code inconnu : reconnectez-vous aux Pharmacogames."; if (msg) msg.textContent = note; return; }
      if (msg) msg.textContent = "Connexion perdue : votre réponse est gardée, nouvel envoi…";
      await new Promise(ok => setTimeout(ok, Math.min(6000, 1200 + essaiN * 600)));
      if (z !== zone || !z.isConnected) { envoi = false; return; } // goutte refermée : la réponse reste en attente sur l'appareil
    }
  }

  // Verdict sur la scène, sans quitter le plein écran : le panneau lumineux donne le bon titre (venu du serveur), la
  // bonne proposition s'allume, et le bouton de l'air suivant prend place au-dessus des propositions.
  function reveler(k) {
    const D = jugee() && vue.detail.length ? vue.detail[vue.detail.length - 1] : null, opts = zone.querySelector(".bt-opts");
    if (!D || !lecteur || !lecteur.reveler || !opts || !zone.classList.contains("bt-plein") || vue.etat === "close") return false;
    const fini = vue.fini || vue.i >= vue.nb, pts = ptsAir(D);
    son(false);
    zone.querySelectorAll(".bt-opt").forEach(b => { const t = b.querySelector("span").textContent; b.classList.remove("pris"); if (t === String(D.titre)) b.classList.add("bon"); else if (+b.dataset.k === k) b.classList.add("faux"); });
    const sc = zone.querySelector(".bt-tete b"); if (sc) sc.textContent = scoreTete();
    const tp = zone.querySelector(".bt-temps"); if (tp) tp.textContent = D.juste ? "Air reconnu" + (D.t !== undefined ? " en " + secondes(D.t) : "") : D.choix ? "Air manqué" : "Temps écoulé";
    const acts = mk("div", "bt-acts"); acts.append(bouton("bt-go", fini ? "Voir mon score" : "Air suivant", fini ? peindre : lancer));
    opts.before(verdict(), acts);
    const msg = zone.querySelector(".bt-note"); if (msg) msg.textContent = note;
    zone.classList.add("bt-vu"); grandir();
    try { lecteur.reveler(Boolean(D.juste), String(D.titre), D.juste ? "Bien entendu : +" + points(pts) : D.choix ? "Raté, c'était" : "Temps écoulé, c'était"); } catch (e) { return false; }
    const b = acts.querySelector(".bt-go"); if (b) b.focus({ preventScroll: true });
    return true;
  }

  /* ---------- La pose dans la goutte ---------- */
  const jourDe = panneau => { const t = panneau.querySelector(".ap-h h3"), m = t && /^Dose du (\d+)/.exec(t.textContent.trim()); return m ? +m[1] : 0; };
  const quitter = () => { libere(); plein(false); son(false); zone = null; envoi = false; geste = false; };
  async function poser(panneau) {
    if (enCours || panneau.querySelector(".bt-sapin")) return;
    enCours = true;
    try {
      const mem = memoire(), j = jourDe(panneau);
      if (!SEANCES[j]) return;
      seance = SEANCES[j]; jour = j;
      styles();
      if (!mem.code || !mem.prenom) { // sans joueur identifié : une invitation, rien d'autre
        const z = mk("section", "bt-sapin"); z.setAttribute("aria-label", "Blind test au xylophone");
        z.append(mk("h3", "bt-h", "Blind test au xylophone"), mk("p", "bt-p", "Des airs à reconnaître au xylophone. Connectez-vous aux Pharmacogames avec votre fiche pour jouer."));
        panneau.appendChild(z); zone = z; vue = null; return;
      }
      let r = null; try { r = await appel({}); } catch (e) { r = null; }
      if (!r || r.status !== 200 || !r.j || !r.j.blind || r.j.blind.etat === "avenir") return; // serveur muet : la goutte reste telle quelle
      try { await charger(); } catch (e) { return; }
      reunir(); // sans attendre : la troupe arrive pendant la lecture des règles
      if (!panneau.isConnected || jourDe(panneau) !== j || panneau.querySelector(".bt-sapin")) return;
      const z = mk("section", "bt-sapin"); z.dataset.jour = j; z.dataset.seance = seance; z.setAttribute("aria-label", "Blind test au xylophone du " + j + " décembre");
      panneau.appendChild(z); zone = z; confirme = false; choisi = null; dernier = null; note = ""; geste = false; envoi = false;
      recoit(r.j.blind);
      peindre();
      // Page rechargée pendant un air : une réponse restée en attente sur l'appareil repart aussitôt.
      const att = lire(cleAttente());
      if (att && vue.q && att.k === vue.q.k) repondre(att.rep); else if (att) ecrire(cleAttente(), null);
    } finally { enCours = false; }
  }
  const regarder = () => {
    const panneau = document.getElementById("avPanel"); if (!panneau) return false;
    const voir = () => {
      if (zone && !zone.isConnected) quitter();
      if (SEANCES[jourDe(panneau)] && !panneau.querySelector(".bt-sapin")) poser(panneau);
    };
    new MutationObserver(voir).observe(panneau, { childList: true });
    voir();
    return true;
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && zone && zone.isConnected && vue && vue.q && !envoi) appel({}).then(r => { if (r && r.j && r.j.blind && zone && !envoi) { const k = vue.q && vue.q.k; recoit(r.j.blind); if (!vue.q || vue.q.k !== k) peindre(); } }, () => {}); });
  if (!regarder()) document.addEventListener("DOMContentLoaded", regarder, { once: true });
})();
