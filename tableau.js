/* Tableau de bord de fréquentation, chargé à la demande par stats.js. Réservé à l'administration (décision du 30 novembre) :
   il ne s'ouvre qu'avec le profil Pharmacomeeple de l'administrateur connecté sur l'appareil, puis le code d'administration,
   demandé à chaque ouverture de la page et gardé en mémoire seulement, le temps de la page ; le serveur (api/stats.js) vérifie
   les deux à chaque demande. Une fois le tableau ouvert, l'appareil garde un témoin (pm-tdb : le pseudo du profil, jamais le
   code) qui fait apparaître l'étiquette sous ce profil, et ses réglages d'affichage (pm-tdb-prefs : filtres, tris, sections
   repliées, case « Compter mon profil », sans aucun nom). Le profil de l'administrateur (fiche marquée admin par le serveur,
   avec son vote et sa place dans la liste) est sorti des statistiques par défaut ; la case le remet. Fiches détaillées d'un joueur et d'une porte, sommaire, comparaison de périodes, corrélations.
   Fenêtre posée par-dessus le site, styles préfixés .tdb-, rien d'autre n'est touché. Graphiques dessinés ici en SVG et en
   HTML, sans bibliothèque ; animations d'entrée coupées en mouvement réduit. Les meeples viennent de PharmacoAcces.dessin
   (enigme.js) quand il est là, sinon un meeple simple aux couleurs de la brigade. */
(() => {
  if (window.PharmacoTableau) return;
  const API = "/api/stats", TEMOIN = "pm-tdb";
  const h = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const date = d => { const [, m, j] = d.split("-").map(Number); return j + " " + MOIS[m - 1]; };
  const jourSem = d => JOURS[new Date(d + "T12:00:00Z").getUTCDay()];
  const court = d => { const [, m, j] = d.split("-").map(Number); return j + "/" + m; };
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const quand = t => (t ? fmt.format(new Date(t)) : "jamais");
  const pc = (a, b) => (b ? Math.round(100 * a / b) : 0);
  const pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  const nb = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const ajoute = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  // Jours continus du premier au dernier (jours sans activité compris), pour une échelle du temps fidèle.
  const suite = (L, vide) => { if (!L.length) return []; const M = Object.fromEntries(L.map(x => [x.d, x])), out = []; for (let d = L[0].d; d <= L[L.length - 1].d; d = ajoute(d, 1)) out.push(M[d] || Object.assign({ d }, vide)); return out; };
  const TYPES = { jeu: "Jeu", duo: "Finale", mixte: "5 questions et un jeu", quiz: "5 questions", question: "Question" };
  // Modules : couleur attachée au module (jamais au rang), palette validée pour les daltonismes (contrôle dataviz, fond blanc).
  const MODULES = [
    ["catalogue", "Catalogue", "#5B3CC4"], ["sapin", "Sapin", "#0E9F87"], ["pharmacogames", "Pharmacogames", "#E8702A"],
    ["enquete", "Enquête", "#2F7FD0"], ["palmares", "Palmarès", "#B8860B"], ["podcast", "Podcast", "#C0398A"],
    ["pharmadoku", "Pharmadoku", "#6B8E23"], ["blind", "Blind test", "#C8402F"], // demande du pharmacien, 21 décembre : comptés à partir de ce jour-là
    ["arcade", "Arcade", "#7A5230"], // salle d'arcade, ouverte le 6 janvier 2027 (demande du pharmacien, 30 décembre)
  ];
  // Couleurs des cinq brigades (celles de participants.js).
  const BRIG = ["#4FB286", "#5AA9E6", "#F2A0C4", "#ECD567", "#EC7739"];
  const RAMPE = ["#F4F0FA", "#DCD1F4", "#B6A2E8", "#8B6BD9", "#5B3CC4", "#26076D"]; // une teinte, du clair au foncé
  const teinte = (v, max) => (!v ? "#FAF7F0" : RAMPE[Math.min(RAMPE.length - 1, 1 + Math.floor((v / Math.max(1, max)) * (RAMPE.length - 1.01)))]);
  const encre = fond => (["#8B6BD9", "#5B3CC4", "#26076D"].includes(fond) ? "#fff" : "#26076D");
  const MEEPLE = "M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z";
  const meepleSimple = c => '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + MEEPLE + '" fill="' + c + '" stroke="#26076D" stroke-width="6" stroke-linejoin="round"/></svg>';

  let code = "", donnees = null, arcade = null, arcB = "", tri = "presence", source = "", racine = null, avant = null, profilVu = "";
  const KEY_JOUEUR = "pharmacotechnie-enigme-2026"; // mémoire d'enigme.js : le joueur connecté sur l'appareil (lue, jamais écrite)
  const profil = () => { let m = {}; try { m = JSON.parse(localStorage.getItem(KEY_JOUEUR) || "{}") || {}; } catch (e) {} return m && typeof m.code === "string" && m.code && typeof m.prenom === "string" && m.prenom ? { code: m.code, prenom: m.prenom } : null; };

  const CSS = `
.tdb{--v:#26076D;--j:#ECD567;--o:#EC7739;--fond:#FBF7EE;--carte:#fff;--doux:#5F5478;--trait:#E7E0F0;--serie:#5B3CC4;
  position:fixed;inset:0;z-index:1000;background:rgba(38,7,109,.55);display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;overscroll-behavior:contain;
  font:15px/1.45 Urbanist,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--v)}
.tdb *{box-sizing:border-box}
.tdb-boite{background:var(--fond);width:min(1180px,100%);min-height:100%;padding:0 0 36px;position:relative;overflow:hidden;overflow:clip}
@media(min-width:760px){.tdb{padding:22px}.tdb-boite{min-height:0;border-radius:24px;border:3px solid var(--v);box-shadow:0 8px 0 var(--v)}}
.tdb-tete{position:relative;background:var(--v);color:#fff;padding:22px 18px 34px;overflow:hidden}
.tdb-tete::before{content:"";position:absolute;inset:0;background:
  radial-gradient(circle at 12% 30%,rgba(236,213,103,.18) 0 2px,transparent 3px) 0 0/46px 46px,
  radial-gradient(circle at 70% 60%,rgba(255,255,255,.14) 0 1.5px,transparent 2.5px) 0 0/34px 34px;pointer-events:none}
.tdb-tete::after{content:"";position:absolute;left:0;right:0;bottom:8px;height:14px;background:
  radial-gradient(circle at 50% 30%,#ECD567 0 4px,transparent 4.6px) 0 0/48px 14px,
  radial-gradient(circle at 50% 30%,#EC7739 0 4px,transparent 4.6px) 16px 0/48px 14px,
  radial-gradient(circle at 50% 30%,#4FB286 0 4px,transparent 4.6px) 32px 0/48px 14px;opacity:.95}
.tdb-tete-l{position:relative;display:flex;align-items:flex-start;gap:12px}
.tdb-lot{font:600 11px/1 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--j);margin:0 0 6px}
.tdb-tete h2{font:800 clamp(26px,5vw,38px)/1.05 "Bricolage Grotesque",Urbanist,sans-serif;margin:0}
.tdb-sous{margin:8px 0 0;color:#E4DCF7;font-size:14px}
.tdb-x{margin-left:auto;flex:none;border:2px solid #fff;background:transparent;color:#fff;border-radius:999px;width:40px;height:40px;font-size:22px;line-height:1;cursor:pointer}
.tdb-corps{padding:0 16px;margin-top:-18px;position:relative}
@media(min-width:760px){.tdb-tete{padding:26px 28px 40px}.tdb-corps{padding:0 28px}}
.tdb-btn{border:2px solid var(--v);background:var(--j);color:var(--v);border-radius:999px;padding:8px 16px;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 3px 0 var(--v)}
.tdb-btn.disc{background:var(--carte)}
.tdb-x:focus-visible,.tdb-btn:focus-visible,.tdb input:focus-visible,.tdb select:focus-visible,.tdb [tabindex]:focus-visible,.tdb-seg button:focus-visible{outline:3px solid var(--o);outline-offset:2px}
.tdb-porte{max-width:420px;margin:40px auto 10px;display:grid;gap:10px;background:var(--carte);border:2px solid var(--v);border-radius:18px;padding:20px;box-shadow:0 4px 0 var(--v)}
.tdb input,.tdb select{font:inherit;border:2px solid var(--v);border-radius:12px;padding:8px 10px;background:var(--carte);color:var(--v)}
.tdb-msg{min-height:1.4em;margin:0;font-size:14px}.tdb-msg.err{color:#A3260B}
/* Tuiles */
.tdb-tuiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 16px}
@media(min-width:900px){.tdb-tuiles{grid-template-columns:1.25fr 1fr 1fr 1fr 1fr}}
.tdb-tuile{border:2px solid var(--v);border-radius:18px;padding:12px 14px;background:var(--carte);box-shadow:0 4px 0 var(--v);position:relative;overflow:hidden;min-height:118px;display:flex;flex-direction:column;justify-content:space-between}
.tdb-tuile .lab{font:600 11px/1.2 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase}
.tdb-tuile b{font:800 34px/1 "Bricolage Grotesque",Urbanist,sans-serif;font-variant-numeric:tabular-nums}
.tdb-tuile small{font-size:12.5px;opacity:.85}
.tdb-tuile.t1{background:var(--v);color:#fff;grid-column:span 2;flex-direction:row;align-items:center;gap:14px}
@media(min-width:900px){.tdb-tuile.t1{grid-column:auto}}
.tdb-tuile.t2{background:var(--j)}.tdb-tuile.t3{background:#DDF1EA}.tdb-tuile.t4{background:#FDE3D2}.tdb-tuile.t5{background:#E9E2FA}
.tdb-anneau{width:84px;height:84px;flex:none;position:relative}
.tdb-anneau svg{width:100%;height:100%;transform:rotate(-90deg)}
.tdb-anneau span{position:absolute;inset:0;display:grid;place-items:center;font:800 19px/1 "Bricolage Grotesque",sans-serif}
.tdb-spark{width:100%;height:30px;display:block;margin-top:4px}
.tdb-double{display:flex;gap:14px;align-items:flex-end}
/* Sections */
.tdb-grille{display:grid;gap:14px;margin:0 0 14px}
@media(min-width:900px){.tdb-grille.g2{grid-template-columns:1.6fr 1fr}.tdb-grille.g2b{grid-template-columns:1fr 1fr}.tdb-grille.g3{grid-template-columns:1fr 1.3fr}}
.tdb-sec{background:var(--carte);border:2px solid var(--v);border-radius:18px;padding:14px 14px 12px;min-width:0;box-shadow:0 4px 0 var(--v);margin:0 0 14px}
.tdb-grille>.tdb-sec{margin:0}
.tdb-sec h3{margin:0;font:800 18px/1.2 "Bricolage Grotesque",Urbanist,sans-serif;display:flex;align-items:center;gap:8px}
.tdb-sec h3 i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--j);border:2px solid var(--v);font-style:normal;font-size:13px;flex:none}
.tdb-note{color:var(--doux);font-size:13px;margin:2px 0 10px}
.tdb-legende{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;margin:0 0 6px}
.tdb-legende span{display:inline-flex;align-items:center;gap:6px}
.tdb-legende i{width:14px;height:4px;border-radius:2px;display:inline-block}
.tdb-legende i.aire{height:10px;opacity:.35}
/* Courbe */
.tdb-courbe{position:relative;height:190px;margin-top:4px}
.tdb-courbe svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.tdb-courbe .grid{stroke:var(--trait);stroke-width:1}
.tdb-hits{position:absolute;inset:0;display:flex}
.tdb-hits div{flex:1;min-width:0;border-radius:6px}
.tdb-hits div:hover,.tdb-hits div:focus{background:rgba(91,60,196,.09);outline:none}
.tdb-ymax{position:absolute;left:0;top:-2px;font-size:11px;color:var(--doux);background:var(--carte);padding-right:4px}
.tdb-axe{display:flex;font-size:10.5px;color:var(--doux);margin-top:4px}
.tdb-axe span{flex:1;min-width:0;text-align:center;white-space:nowrap;overflow:visible}
/* Anneaux */
.tdb-donut{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.tdb-donut .rond{width:150px;height:150px;position:relative;flex:none;margin:auto}
.tdb-donut svg{width:100%;height:100%;transform:rotate(-90deg)}
.tdb-donut .centre{position:absolute;inset:0;display:grid;place-content:center;text-align:center}
.tdb-donut .centre b{font:800 28px/1 "Bricolage Grotesque",sans-serif}.tdb-donut .centre small{font-size:11.5px;color:var(--doux)}
.tdb-donut ul{list-style:none;margin:0;padding:0;flex:1;min-width:170px;display:grid;gap:5px;font-size:13.5px}
.tdb-donut li{display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center}
.tdb-donut li i{width:12px;height:12px;border-radius:4px}
.tdb-donut li em{font-style:normal;color:var(--doux);font-variant-numeric:tabular-nums}
.tdb-donut circle.seg{cursor:default;transition:stroke-width .15s}
.tdb-donut circle.seg:hover{stroke-width:20}
/* Carte de chaleur */
.tdb-seg{display:inline-flex;border:2px solid var(--v);border-radius:999px;overflow:hidden;margin:0 0 10px}
.tdb-seg button{border:0;background:var(--carte);color:var(--v);font:inherit;font-size:13px;font-weight:700;padding:5px 12px;cursor:pointer}
.tdb-seg button[aria-pressed=true]{background:var(--v);color:#fff}
.tdb-chaleur{overflow-x:auto;-webkit-overflow-scrolling:touch}
.tdb-ch{display:grid;grid-template-columns:50px repeat(24,minmax(0,1fr));gap:2px;font-size:10px}
@media(min-width:600px){.tdb-ch{grid-template-columns:66px repeat(24,minmax(0,1fr));font-size:10.5px}}
.tdb-ch .c{aspect-ratio:1;border-radius:3px;min-width:0}
@media(min-width:600px){.tdb-ch .c{border-radius:4px}}
.tdb-ch .c:hover,.tdb-ch .c:focus{outline:2px solid var(--o);outline-offset:0}
.tdb-ch .r{color:var(--doux);white-space:nowrap;align-self:center;padding-right:4px}
.tdb-ch .hh{color:var(--doux);text-align:center}
.tdb-echelle{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--doux);margin-top:8px}
.tdb-echelle i{width:18px;height:10px;border-radius:3px;display:inline-block}
/* Podium */
.tdb-podium{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:end;gap:8px;margin-top:6px}
.tdb-marche{text-align:center;min-width:0}
.tdb-marche .mp{width:70px;height:70px;margin:0 auto 4px}
.tdb-marche .mp svg{width:100%;height:100%}
.tdb-marche .nom{font-weight:800;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdb-marche .val{font-size:12px;color:var(--doux)}
.tdb-marche .bloc{margin-top:6px;border:2px solid var(--v);border-bottom:0;border-radius:12px 12px 0 0;display:grid;place-items:center;font:800 26px/1 "Bricolage Grotesque",sans-serif}
.tdb-marche.p1 .bloc{height:96px;background:var(--j)}.tdb-marche.p2 .bloc{height:70px;background:#E9E2FA}.tdb-marche.p3 .bloc{height:52px;background:#FDE3D2}
.tdb-sol{height:6px;background:var(--v);border-radius:3px}
/* Portes */
.tdb-cal{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.tdb-cal div{border-radius:12px;border:2px solid var(--v);padding:6px 6px 8px;position:relative;min-height:62px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
.tdb-cal div.vide{border-style:dashed;border-color:#C9BEDF;color:#A79CC0;background:repeating-linear-gradient(135deg,#FAF7F0 0 6px,#F3EEE4 6px 8px)}
.tdb-cal b{font:800 20px/1 "Bricolage Grotesque",sans-serif}
.tdb-cal small{font-size:11px;font-weight:700}
.tdb-cal .t{font-size:9.5px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdb-cal .gt{position:absolute;left:0;bottom:0;height:4px;background:#0E9F87}
/* Brigades */
.tdb-brig{display:grid;gap:8px}
.tdb-b{display:grid;grid-template-columns:42px 1fr auto;gap:10px;align-items:center;border:2px solid var(--v);border-radius:14px;padding:8px 10px;background:var(--carte)}
.tdb-b .ec{width:42px;height:42px;border-radius:50%;border:2px solid var(--v);display:grid;place-items:center;font:800 18px/1 "Bricolage Grotesque",sans-serif}
.tdb-b .jauge{height:10px;background:#F1ECFA;border-radius:5px;overflow:hidden;margin-top:4px}
.tdb-b .jauge i{display:block;height:100%;border-radius:5px;background:var(--serie)}
.tdb-b .ch{font-size:12.5px;color:var(--doux)}
.tdb-b .pt{text-align:right;font-size:12px;color:var(--doux)}.tdb-b .pt b{display:block;font:800 20px/1 "Bricolage Grotesque",sans-serif;color:var(--v)}
/* Tables et listes */
.tdb-table{overflow-x:auto;-webkit-overflow-scrolling:touch}
.tdb table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}
.tdb th,.tdb td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--trait);white-space:nowrap;vertical-align:middle}
.tdb th{font:600 11px/1.2 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:var(--doux)}
.tdb td.n,.tdb th.n{text-align:right}
.tdb td .mini{width:26px;height:26px;display:inline-block;vertical-align:middle;margin-right:6px}
.tdb td .mini svg{width:100%;height:100%}
.tdb .tdb-joueurs th{white-space:normal;vertical-align:bottom;max-width:84px}
.tdb .tdb-joueurs td,.tdb .tdb-joueurs th{padding:6px 6px}
.tdb .tdb-joueurs .qui{display:inline-flex;flex-direction:column;vertical-align:middle;line-height:1.2}
.tdb .tdb-joueurs .qui small{color:var(--doux);font-size:11.5px}
.tdb-outils{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px;font-size:13.5px}
.tdb-puces{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.tdb-puces li{border:2px solid var(--v);border-radius:999px;padding:3px 10px;font-size:13px;background:#FFF8DC}
.tdb details summary{cursor:pointer;color:var(--doux);font-size:13px;margin-top:8px}
.tdb-off{background:#FFF4D6;border:2px dashed #C9A24B;border-radius:14px;padding:10px 12px;font-size:13.5px;margin:0}
.tdb-pied{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-top:10px;padding:0 16px}
@media(min-width:760px){.tdb-pied{padding:0 28px}}
.tdb-bulle{position:fixed;z-index:1003;pointer-events:none;background:var(--v);color:#fff;font-size:12.5px;line-height:1.35;padding:7px 10px;border-radius:10px;max-width:250px;box-shadow:0 3px 0 rgba(0,0,0,.25)}
.tdb-vide{color:var(--doux);font-size:13.5px;margin:8px 0}
/* Filtres */
.tdb-filtres{position:sticky;top:0;z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:var(--fond);border:2px solid var(--v);border-radius:16px;padding:8px 10px;margin:0 0 14px;box-shadow:0 4px 0 var(--v)}
.tdb-filtres .tdb-seg{margin:0}
.tdb-per{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:13.5px}
.tdb-per select,.tdb-dates input{padding:5px 8px;font-size:13.5px}
.tdb-dates{display:inline-flex;flex-wrap:wrap;gap:6px;font-size:13.5px}
.tdb-cmp{font:600 11px/1.3 "IBM Plex Mono",ui-monospace,monospace;color:var(--doux);letter-spacing:.02em}
.tdb-pastille{border:2px solid var(--v);border-radius:999px;padding:4px 12px;font-weight:700;font-size:13px;background:var(--j)}
.tdb-tuile .ev{font:600 10.5px/1.2 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.02em;margin-top:2px}
/* Repères statistiques */
.tdb-reps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(min-width:700px){.tdb-reps{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:1000px){.tdb-reps{grid-template-columns:repeat(5,minmax(0,1fr))}}
.tdb-rep{border:2px solid var(--trait);border-radius:14px;padding:9px 11px;background:#FDFBF6;display:flex;flex-direction:column;gap:2px;min-width:0}
.tdb-rep .lab{font:600 10.5px/1.2 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:var(--doux)}
.tdb-rep b{font:800 24px/1.1 "Bricolage Grotesque",Urbanist,sans-serif}.tdb-rep b small{font-size:14px}
.tdb-rep small{font-size:12px;color:var(--doux);line-height:1.3}
/* Barres horizontales et colonnes */
.tdb-hb{display:grid;grid-template-columns:minmax(90px,auto) 1fr auto;gap:5px 10px;align-items:center;font-size:13px}
.tdb-hb .l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdb-hb .p{height:14px;background:#F1ECFA;border-radius:0 4px 4px 0;overflow:hidden}
.tdb-hb .p i{display:block;height:100%;background:var(--serie);border-radius:0 4px 4px 0}
.tdb-hb .v{font-variant-numeric:tabular-nums;color:var(--doux);white-space:nowrap;font-size:12px}
.tdb-cols{display:flex;align-items:flex-end;gap:6px;height:170px;padding-top:6px}
.tdb-cols>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;border-radius:8px}
.tdb-cols>div:hover,.tdb-cols>div:focus{background:rgba(91,60,196,.08);outline:none}
.tdb-cols i{display:block;width:72%;max-width:44px;background:var(--serie);border-radius:6px 6px 0 0;min-height:2px;transform-origin:bottom}
.tdb-cols em{font-style:normal;font-size:11.5px;color:var(--doux);font-variant-numeric:tabular-nums}
.tdb-cols span{font-size:11.5px;color:var(--doux);white-space:nowrap;border-top:1px solid #C9BEDF;width:100%;text-align:center;padding-top:3px}
.tdb-ini{margin-bottom:10px}.tdb-hb+.tdb-note{margin-top:10px}
.tdb-btn.petit{padding:5px 12px;font-size:13px;box-shadow:0 2px 0 var(--v);margin-left:auto}
.tdb tr.inactif td{color:#9A90B3}
@media(min-width:900px){.tdb-grille.g3e{grid-template-columns:1.1fr 1fr 1fr}}
.tdb-anim .tdb-cols i{animation:tdbPousse .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(.25s + var(--k,0) * 50ms)}
/* Entrées animées, coupées en mouvement réduit */
@keyframes tdbMonte{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes tdbRevele{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes tdbFond{from{opacity:0}to{opacity:1}}
@keyframes tdbPousse{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.tdb-anim .tdb-tuile,.tdb-anim .tdb-sec{animation:tdbMonte .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 60ms)}
.tdb-anim .tdb-courbe svg,.tdb-anim .tdb-spark{animation:tdbRevele 1.1s ease-out .2s both}
.tdb-anim .aire{animation:tdbFond .9s ease-out .35s both}
.tdb-anim .seg{animation:tdbFond .6s ease-out both;animation-delay:calc(.2s + var(--k,0) * 90ms)}
.tdb-anim .tdb-marche .bloc{transform-origin:bottom;animation:tdbPousse .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(.3s + var(--k,0) * 120ms)}
@media (prefers-reduced-motion:reduce){.tdb-anim *{animation:none!important}.tdb-donut circle.seg{transition:none}}
/* Sommaire, sections repliables, liens */
.tdb-f1{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;flex:0 1 auto}
.tdb-filtres .tdb-cmp{margin:0;flex:0 1 auto}
.tdb-somm{display:flex;align-items:center;gap:6px;flex-basis:100%;overflow-x:auto;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);padding-right:24px!important;scrollbar-width:thin;padding:6px 0 2px;border-top:1px dashed #C9BEDF;-webkit-overflow-scrolling:touch}
.tdb-somm a{flex:none;display:inline-flex;align-items:center;gap:5px;border:2px solid var(--v);border-radius:999px;padding:2px 10px 2px 5px;font-size:12.5px;font-weight:700;color:var(--v);text-decoration:none;background:var(--carte);transition:background .15s,transform .15s}
.tdb-somm a i{font-style:normal;width:20px;height:20px;border-radius:50%;background:#F4F0FA;display:grid;place-items:center;font-size:11px}
.tdb-somm a:hover{background:var(--j);transform:translateY(-1px)}
.tdb-somm a:focus-visible,.tdb-somm button:focus-visible,.tdb-lien:focus-visible,.tdb-nom:focus-visible,.tdb-b:focus-visible,.tdb-haut:focus-visible,.tdb .clic:focus-visible,.tdb-ch button.r:focus-visible,a.tdb-tuile:focus-visible,.tdb-marche .mp:focus-visible{outline:3px solid var(--o);outline-offset:2px}
.tdb-somm-a{flex:none;display:inline-flex;gap:4px;margin-left:auto;padding-left:6px}
.tdb-somm-a button{border:0;background:none;color:var(--doux);font:600 11px/1.2 "IBM Plex Mono",ui-monospace,monospace;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:3px 4px;white-space:nowrap}
.tdb-sec h3{display:block}
.tdb-pli{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;padding:0;margin:0;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:12px}
.tdb-pli>i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--j);border:2px solid var(--v);font-style:normal;font-size:13px;flex:none}
.tdb-pli:focus-visible{outline:3px solid var(--o);outline-offset:3px}
.tdb-pli .lotn{margin-left:auto;font:600 10.5px/1 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.06em;color:#A79CC0;border:1.5px dashed #C9BEDF;border-radius:6px;padding:3px 6px;white-space:nowrap}
.tdb-pli .chev{width:26px;height:26px;flex:none;border-radius:50%;border:2px solid var(--trait);display:grid;place-items:center;transition:transform .2s,border-color .15s}
.tdb-pli .chev::before{content:"";width:7px;height:7px;border-right:2.5px solid var(--v);border-bottom:2.5px solid var(--v);transform:translateY(-2px) rotate(45deg)}
.tdb-pli:hover .chev{border-color:var(--v)}
.tdb-sec.ferme .chev{transform:rotate(-90deg)}
.tdb-sec.ferme .tdb-sc{display:none}
.tdb-sc{margin-top:8px}
.tdb-sec.eclat{animation:tdbEclat 1.4s ease-out}
@keyframes tdbEclat{0%,30%{box-shadow:0 0 0 4px var(--o),0 4px 0 var(--v)}100%{box-shadow:0 4px 0 var(--v)}}
a.tdb-tuile{color:inherit;text-decoration:none;transition:transform .15s,box-shadow .15s}
a.tdb-tuile:hover{transform:translateY(-3px);box-shadow:0 7px 0 var(--v)}
a.tdb-tuile .tdb-go{position:absolute;top:9px;right:11px;font-size:13px;opacity:.45;transition:opacity .15s,transform .15s}
a.tdb-tuile:hover .tdb-go{opacity:1;transform:translate(2px,2px)}
.tdb-lien{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:#C9BEDF;text-decoration-thickness:2px;text-underline-offset:3px}
.tdb-lien:hover,.tdb-nom:hover{text-decoration-color:var(--o)}
.tdb-nom{border:0;background:none;padding:0;font:inherit;font-weight:700;color:var(--v);cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:#C9BEDF;text-decoration-thickness:2px;text-underline-offset:3px}
.tdb tr.lien{cursor:pointer}
.tdb tr.lien:hover td{background:#F6F1FD}
.tdb tr.lien:hover td:first-child{box-shadow:inset 3px 0 0 var(--o)}
.tdb-hits div.clic,.tdb .clic{cursor:pointer}
.tdb-cal div.clic:hover{transform:translateY(-2px);box-shadow:0 3px 0 var(--v)}
.tdb-cal div{transition:transform .12s,box-shadow .12s}
.tdb-ch button.r{border:0;background:none;font:inherit;color:var(--doux);text-align:left;cursor:pointer;padding:0 4px 0 0;white-space:nowrap;align-self:center}
.tdb-ch button.r:hover{color:var(--v);text-decoration:underline}
.tdb a.tdb-btn{text-decoration:none;text-align:center;display:inline-block}
.tdb-btn:disabled{opacity:.4;cursor:default;box-shadow:none}
/* Bulletin du lot */
.tdb-bref{position:relative;display:flex;gap:12px;align-items:flex-start;background:#FFF8DC;border:2px dashed #C9A24B;border-radius:16px;padding:12px 14px 12px;margin:0 0 14px;font-size:14px}
.tdb-bref p{margin:0;line-height:1.5}
.tdb-bref .tag{flex:none;font:600 10.5px/1.25 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;background:var(--v);color:var(--j);border-radius:8px;padding:5px 8px;transform:rotate(-2deg);margin-top:1px}
@media(max-width:520px){.tdb-bref{flex-direction:column;gap:8px}}
/* Porte d'entrée */
.tdb-porte{text-align:left}
.tdb-sceau{width:54px;height:54px;border-radius:50%;background:var(--j);border:3px solid var(--v);display:grid;place-items:center;font-size:24px;margin:-48px auto 0;box-shadow:0 3px 0 var(--v)}
.tdb-porte p{margin:0}
.tdb-prof{font-size:14px}
.tdb-porte .tdb-note a{color:var(--v);font-weight:700}
/* Tableau des joueurs : outils */
.tdb-cherche{min-width:0;flex:1 1 170px;max-width:240px;padding:6px 10px;font-size:13.5px}
.tdb-outils select{padding:5px 8px;font-size:13.5px}
.tdb-case{display:inline-flex;align-items:center;gap:5px;cursor:pointer}
.tdb-case input{width:17px;height:17px;accent-color:var(--v);padding:0}
.tdb-moi{font-weight:700;font-size:13.5px}
.tdb-compte{font:600 11px/1.2 "IBM Plex Mono",ui-monospace,monospace;color:var(--doux)}
.tdb-bp{display:inline-block;width:10px;height:10px;border-radius:50%;border:1.5px solid var(--v);margin-right:5px;vertical-align:-1px}
/* Brigades et podium cliquables */
.tdb-b{width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;transition:transform .15s,box-shadow .15s}
.tdb-b:hover{transform:translateY(-2px);box-shadow:0 3px 0 var(--v)}
.tdb-b>span{min-width:0}
.tdb-b .jauge{display:block}
.tdb-b .pt b{display:block}
.tdb-marche .mp{display:block;border:0;background:none;padding:0;cursor:pointer;transition:transform .15s}
.tdb-marche .mp:hover{transform:translateY(-4px) rotate(-3deg)}
.tdb-marche .nom{display:block;width:100%;text-align:center}
/* Modules croisés */
.tdb-gb{display:grid;grid-template-columns:minmax(96px,auto) 1fr;gap:8px 12px;align-items:center;font-size:13px}
.tdb-gb .l{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.tdb-gb .l i{width:11px;height:11px;border-radius:3px;flex:none}
.tdb-gb .bs{display:grid;gap:3px}
.tdb-gb .b{display:grid;grid-template-columns:1fr 30px;gap:6px;align-items:center;height:11px}
.tdb-gb .b i{display:block;height:100%;border-radius:0 4px 4px 0;min-width:2px}
.tdb-gb .b em{font-style:normal;font-size:11px;color:var(--doux);font-variant-numeric:tabular-nums;line-height:1}
/* Cohortes et comparaison */
.tdb-coh td.c{text-align:center;font-weight:700;border:2px solid var(--carte);border-radius:8px}
.tdb-coh td.nul{background:repeating-linear-gradient(135deg,#FAF7F0 0 5px,#F3EEE4 5px 7px);border:2px solid var(--carte)}
.tdb-cmpt td .mb{display:block;height:6px;background:#F1ECFA;border-radius:3px;margin-top:3px;overflow:hidden;min-width:70px}
.tdb-cmpt td .mb i{display:block;height:100%;border-radius:3px}
.tdb-cmpt .pt{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.tdb-cmpt .pt.a{background:#5B3CC4}.tdb-cmpt .pt.b{background:#E8702A}
.tdb-h4{font:800 15px/1.2 "Bricolage Grotesque",Urbanist,sans-serif;margin:16px 0 6px}
/* Nuage de points */
.tdb-nuage-b{border:2px solid var(--trait);border-radius:14px;padding:6px;background:#FDFBF6;margin:4px 0 10px}
.tdb-nuage{width:100%;max-width:720px;height:auto;display:block;margin:0 auto}
.tdb-nuage text{font:13px Urbanist,system-ui,sans-serif;fill:#5F5478}
.tdb-nuage text.ax{font-weight:700;fill:#26076D}
.tdb-nuage .grid{stroke:var(--trait);stroke-width:1}
.tdb-nuage .pt{fill:#5B3CC4;fill-opacity:.72;stroke:#26076D;stroke-width:1.5;cursor:pointer;transition:fill-opacity .15s}
.tdb-nuage .pt:hover,.tdb-nuage .pt:focus{fill:#E8702A;fill-opacity:1;outline:none}
.tdb-reps.r3{grid-template-columns:repeat(3,minmax(0,1fr))}
@media(max-width:520px){.tdb-reps.r3{grid-template-columns:1fr}}
.tdb-btn.petit.inv{margin-left:0;padding:4px 10px}
@media(min-width:1000px){.tdb-reps{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tdb-reps.r4{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:700px){.tdb-reps.r4{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tdb-cols.h24{gap:2px;height:120px}.tdb-cols.h24 em{display:none}.tdb-cols.h24 span{font-size:10px}.tdb-cols.h24 i{width:100%}
/* Fiche détaillée */
.tdb-pan{position:fixed;inset:0;z-index:1002;background:rgba(38,7,109,.5);display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;overscroll-behavior:contain;padding:12px}
@media(min-width:760px){.tdb-pan{padding:28px}}
.tdb-pan-b{background:var(--fond);border:3px solid var(--v);border-radius:22px;box-shadow:0 8px 0 var(--v);width:min(860px,100%);overflow:hidden;animation:tdbMonte .3s cubic-bezier(.2,.8,.2,1) both}
.tdb-pan-t{position:relative;display:flex;align-items:center;gap:14px;padding:16px 16px 18px;background:var(--v);color:#fff;border-bottom:6px solid var(--bc,#ECD567)}
.tdb-pan-t::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 90% 20%,rgba(255,255,255,.12) 0 2px,transparent 3px) 0 0/38px 38px;pointer-events:none}
.tdb-pan-t h2{font:800 clamp(22px,4.5vw,30px)/1.05 "Bricolage Grotesque",Urbanist,sans-serif;margin:0}
.tdb-pan-t p{margin:4px 0 0;color:#E4DCF7;font-size:13.5px}
.tdb-pan-t .tdb-lot{margin:0 0 4px}
.tdb-pan-t .id{min-width:0;flex:1}
.mp-g{width:76px;height:76px;flex:none;border-radius:50%;background:var(--bc,#ECD567);border:3px solid #fff;display:grid;place-items:center;overflow:hidden}
.mp-g svg{width:86%;height:86%}
.mp-g.porte-n{font:800 34px/1 "Bricolage Grotesque",sans-serif;color:var(--v)}
.tdb-pan-x{flex:none;align-self:flex-start;border:2px solid #fff;background:transparent;color:#fff;border-radius:999px;width:38px;height:38px;font-size:22px;line-height:1;cursor:pointer;position:relative;z-index:1}
.tdb-pan-x:focus-visible{outline:3px solid var(--o);outline-offset:2px}
.tdb-pan-c{padding:14px 16px 8px}
.tdb-pan-p{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px 16px;font:600 12px/1 "IBM Plex Mono",ui-monospace,monospace;color:var(--doux)}
.tdb-pan-p .tdb-btn.petit{margin-left:0}
.tdb-jcal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;max-width:430px}
.tdb-jcal .hd{font:600 10.5px/1 "IBM Plex Mono",ui-monospace,monospace;color:var(--doux);text-align:center;padding-bottom:2px}
.tdb-jcal .j{aspect-ratio:1.25;border-radius:8px;display:grid;place-items:center;font-size:12px;font-weight:700;border:2px solid transparent;font-variant-numeric:tabular-nums}
.tdb-jcal .j.per{border-color:var(--o)}
.tdb-jcal .j.fut{background:repeating-linear-gradient(135deg,#FAF7F0 0 5px,#F3EEE4 5px 7px)}
.tdb-jcal .j:hover,.tdb-jcal .j:focus{outline:2px solid var(--v);outline-offset:1px}
/* Retour en haut */
.tdb-haut{position:fixed;right:18px;bottom:18px;z-index:1001;width:46px;height:46px;border-radius:50%;border:3px solid var(--v);background:var(--j);color:var(--v);font:800 20px/1 Urbanist,sans-serif;box-shadow:0 3px 0 var(--v);cursor:pointer}
.tdb-haut[hidden]{display:none}
/* Icônes en relief */
.tdb .img>.tdb-emo{display:none}
.tdb-img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;user-select:none}
.tdb-pli>i.img{background:none;border:0;width:32px;height:32px;filter:drop-shadow(0 2px 0 rgba(38,7,109,.18))}
@media(min-width:760px){.tdb-pli>i.img{width:36px;height:36px}}
.tdb-somm a i.img{background:none;width:20px;height:20px}
.tdb-tic{position:absolute;top:8px;right:8px;width:40px;height:40px;transition:transform .2s}
a.tdb-tuile:hover .tdb-tic{transform:translateY(-2px) rotate(-6deg) scale(1.06)}
.tdb-tuile.a-ic .lab{padding-right:42px;display:inline-block}
.mp-g.img,.tdb-sceau.img{background:none;border:0;box-shadow:none;border-radius:0;overflow:visible}
.tdb-sceau.img{width:58px;height:58px}
/* Sections : bouton flottant et liste de toutes les sections ; section en cours marquée dans le sommaire */
.tdb-sect{position:fixed;right:74px;bottom:18px;z-index:1001;height:46px;display:inline-flex;align-items:center;gap:7px;padding:0 16px 0 13px;border-radius:999px;border:3px solid var(--v);background:var(--v);color:#fff;font:800 14.5px/1 Urbanist,sans-serif;box-shadow:0 3px 0 rgba(0,0,0,.3);cursor:pointer}
.tdb-sect[hidden]{display:none}
.tdb-sect svg{width:18px;height:18px;flex:none}
.tdb-sect[aria-expanded="true"]{background:var(--j);color:var(--v)}
.tdb-sect:focus-visible,.tdb-feuille a:focus-visible,.tdb-feuille button:focus-visible{outline:3px solid var(--o);outline-offset:2px}
.tdb-feuille{position:fixed;right:18px;bottom:76px;z-index:1002;width:min(420px,calc(100vw - 32px));max-height:min(70vh,560px);overflow:auto;overscroll-behavior:contain;background:var(--fond);border:3px solid var(--v);border-radius:18px;box-shadow:0 6px 0 var(--v),0 18px 40px rgba(20,0,60,.35);padding:12px 12px 14px}
.tdb-feuille[hidden]{display:none}
.tdb-feuille-t{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 2px 10px}
.tdb-feuille-t b{font:800 16px/1.2 "Bricolage Grotesque",Urbanist,sans-serif;color:var(--v)}
.tdb-feuille-t button{border:2px solid var(--v);background:var(--carte);color:var(--v);border-radius:999px;width:34px;height:34px;font-size:20px;line-height:1;cursor:pointer;flex:none}
.tdb-feuille nav{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:7px}
.tdb-feuille nav a{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 10px 4px 6px;border:2px solid var(--v);border-radius:12px;background:var(--carte);color:var(--v);font-weight:700;font-size:14px;line-height:1.15;text-decoration:none}
.tdb-feuille nav a i{flex:none;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#F4F0FA;font-style:normal;font-size:15px}
.tdb-feuille nav a i.img{background:none}
.tdb-feuille nav a:hover,.tdb-feuille nav a[aria-current="true"]{background:var(--j)}
.tdb-feuille-a{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}
.tdb-feuille-a button{border:0;background:none;color:var(--doux);font:600 12px/1.2 "IBM Plex Mono",ui-monospace,monospace;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:6px 4px}
.tdb-somm a[aria-current="true"]{background:var(--v);color:#fff}
.tdb-somm a[aria-current="true"] i:not(.img){background:#fff}
@media(max-width:600px){.tdb-sect{right:auto;left:16px;bottom:16px}.tdb-haut{right:16px;bottom:16px}.tdb-feuille{left:16px;right:16px;width:auto;bottom:74px;max-height:68vh}.tdb-feuille nav{grid-template-columns:1fr 1fr}.tdb-feuille nav a{font-size:13.5px}}
/* Téléphone : barre des filtres réduite à une ligne collée en haut (résumé des filtres actifs), dépliée d'un toucher ; le
   bouton « Sections » remplace le sommaire défilant. */
.tdb-fbtn{display:none}
@media(max-width:600px){
.tdb-filtres{margin:0 -4px 14px;padding:6px 8px;border-radius:14px;gap:8px}
.tdb-fbtn{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;border:0;background:none;color:var(--v);font:inherit;text-align:left;cursor:pointer;padding:2px 2px}
.tdb-fbtn svg{width:20px;height:20px;flex:none}
.tdb-fbtn b{font:800 15px/1.1 Urbanist,sans-serif;flex:none}
.tdb-fres{flex:1;min-width:0;font:600 12px/1.3 "IBM Plex Mono",ui-monospace,monospace;color:var(--doux);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdb-fbtn .chev{flex:none;width:30px;height:30px;border-radius:50%;border:2px solid var(--v);display:grid;place-items:center;transition:transform .2s}
.tdb-fbtn .chev::before{content:"";width:8px;height:8px;border:solid var(--v);border-width:0 2.5px 2.5px 0;transform:translateY(-2px) rotate(45deg)}
.tdb-fbtn[aria-expanded="true"] .chev{transform:rotate(180deg)}
.tdb-filtres.replie .tdb-f1,.tdb-filtres.replie .tdb-cmp{display:none}
.tdb-filtres .tdb-f1{display:grid;grid-template-columns:1fr;gap:10px;width:100%;padding:4px 2px 2px;border-top:1px dashed #C9BEDF}
.tdb-filtres .tdb-seg{display:flex}.tdb-filtres .tdb-seg button{flex:1}.tdb-seg button{min-height:40px}
.tdb-per{display:grid;grid-template-columns:96px 1fr;align-items:center}.tdb-per select{width:100%;min-height:42px}
.tdb-dates{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tdb-dates label{display:grid;gap:2px}.tdb-dates input{width:100%;min-height:42px}
.tdb-moi{min-height:40px}.tdb-moi input{width:22px;height:22px}
.tdb-filtres .tdb-cmp{width:100%}
.tdb-filtres .tdb-somm{display:none}
}
/* Écran tactile : 16 px au moins dans les champs, sinon Safari (iPhone) zoome la page au toucher et la laisse agrandie */
@media(pointer:coarse){.tdb input:not([type=checkbox]):not([type=radio]),.tdb select,.tdb textarea{font-size:16px}}
@media (prefers-reduced-motion:reduce){.tdb-sec.eclat,.tdb-pan-b{animation:none}.tdb *{transition:none!important}}
`;

  // Bulle commune : survol à la souris ou au doigt, focus au clavier.
  let bulle = null;
  const montrer = (el, x, y) => {
    if (!bulle) { bulle = document.createElement("div"); bulle.className = "tdb-bulle"; bulle.setAttribute("role", "status"); racine.appendChild(bulle); }
    bulle.innerHTML = el.getAttribute("data-tip"); bulle.hidden = false;
    const r = bulle.getBoundingClientRect();
    bulle.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + "px";
    bulle.style.top = Math.max(8, y - r.height - 14) + "px";
  };
  const cacher = () => { if (bulle) bulle.hidden = true; };
  const tip = (html, lisible) => ' tabindex="0" data-tip="' + h(html) + '" aria-label="' + h(lisible) + '"';

  /* ---------- Graphiques ---------- */
  // Courbe à aires : une ou deux séries de même unité (un seul axe), libellés en HTML pour rester lisibles sur téléphone.
  // Options : max (échelle imposée), suffixe (unité du maximum affiché), clic (un jour se choisit d'un clic).
  function courbe(L, series, etiq, bulleDe, o) {
    o = o || {};
    if (!L.length) return '<p class="tdb-vide">Rien à montrer pour l\'instant.</p>';
    const W = 600, H = 190, n = L.length, max = o.max || Math.max(1, ...L.flatMap(x => series.map(s => s.val(x))));
    const X = i => (n === 1 ? W / 2 : (i / (n - 1)) * W), Y = v => H - 6 - (v / max) * (H - 18);
    let svg = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true">';
    [0.25, 0.5, 0.75, 1].forEach(f => { svg += '<line class="grid" x1="0" x2="' + W + '" y1="' + Y(max * f) + '" y2="' + Y(max * f) + '" vector-effect="non-scaling-stroke"/>'; });
    svg += '<line class="grid" x1="0" x2="' + W + '" y1="' + (H - 6) + '" y2="' + (H - 6) + '" style="stroke:#C9BEDF" vector-effect="non-scaling-stroke"/>';
    series.forEach(s => {
      const P = L.map((x, i) => [X(i), Y(s.val(x))]);
      const ligne = P.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ") + (n === 1 ? " l1 0" : "");
      if (s.aire) svg += '<path class="aire" d="' + ligne + " L" + P[n - 1][0].toFixed(1) + " " + (H - 6) + " L" + P[0][0].toFixed(1) + " " + (H - 6) + ' Z" fill="' + s.c + '" fill-opacity=".16"/>';
      svg += '<path class="trace" d="' + ligne + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.fin ? 2 : 3) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.tirets ? ' stroke-dasharray="6 5"' : "") + ' vector-effect="non-scaling-stroke"/>';
    });
    svg += "</svg>";
    const pas = Math.ceil(n / 10);
    return '<div class="tdb-courbe">' + svg + '<span class="tdb-ymax">' + (Number.isInteger(max) ? max : dec(max, 1)) + (o.suffixe || "") + '</span><div class="tdb-hits">'
      + L.map(x => "<div" + (o.clic ? ' class="clic" data-jour="' + x.d + '"' : "") + tip(bulleDe(x) + (o.clic ? "<br><i>Cliquer : voir ce jour</i>" : ""), bulleDe(x).replace(/<[^>]+>/g, " ")) + "></div>").join("") + "</div></div>"
      + '<div class="tdb-axe" aria-hidden="true">' + L.map((x, i) => "<span>" + (i % pas === 0 || i === n - 1 ? h(etiq(x)) : "") + "</span>").join("") + "</div>";
  }
  const legende = S => '<div class="tdb-legende">' + S.map(s => '<span><i style="background:' + s.c + '"></i>' + h(s.l) + "</span>").join("") + "</div>";
  // Anneau : segments séparés d'un liseré, total au centre, légende chiffrée à côté (jamais la couleur seule).
  function anneau(parts, centre, sous) {
    const tot = parts.reduce((a, p) => a + p.v, 0), R = 46, C = 2 * Math.PI * R;
    let acc = 0, segs = "";
    if (tot) parts.forEach((p, k) => {
      if (!p.v) return;
      const long = (p.v / tot) * C, ecart = parts.filter(x => x.v).length > 1 ? 2 : 0;
      segs += '<circle class="seg" style="--k:' + k + '" cx="60" cy="60" r="' + R + '" fill="none" stroke="' + p.c + '" stroke-width="16" stroke-dasharray="' + Math.max(0.5, long - ecart).toFixed(2) + " " + (C - Math.max(0.5, long - ecart)).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '"' + tip("<b>" + h(p.l) + "</b><br>" + p.v + " (" + pc(p.v, tot) + " %)", p.l + " : " + p.v) + "/>";
      acc += long;
    });
    return '<div class="tdb-donut"><div class="rond"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="' + R + '" fill="none" stroke="#F1ECFA" stroke-width="16"/>' + segs + '</svg><div class="centre"><b>' + nb(centre) + "</b><small>" + h(sous) + "</small></div></div>"
      + "<ul>" + parts.slice().sort((a, b) => b.v - a.v).map(p => '<li><i style="background:' + p.c + '"></i><span>' + h(p.l) + "</span><em>" + p.v + " · " + pc(p.v, tot) + " %</em></li>").join("") + "</ul></div>";
  }
  const anneauProgres = (f, txt, c) => { const R = 34, C = 2 * Math.PI * R; return '<div class="tdb-anneau"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="' + R + '" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="10"/><circle class="seg" cx="42" cy="42" r="' + R + '" fill="none" stroke="' + c + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (Math.min(1, f) * C).toFixed(2) + " " + C.toFixed(2) + '"/></svg><span>' + h(txt) + "</span></div>"; };
  const etincelle = (V, c) => {
    if (V.length < 2) return "";
    const max = Math.max(1, ...V), W = 100, H = 30, P = V.map((v, i) => [(i / (V.length - 1)) * W, H - 2 - (v / max) * (H - 4)]);
    const d = P.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    return '<svg class="tdb-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="aire" d="' + d + ' L100 30 L0 30Z" fill="' + c + '" fill-opacity=".18"/><path class="trace" d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
  };
  // Carte de chaleur jour × heure : une teinte, du clair au foncé.
  function chaleur(G, unite) {
    const jours = Object.keys(G).sort().slice(-21);
    if (!jours.length) return '<p class="tdb-vide">Rien à montrer pour l\'instant.</p>';
    const max = Math.max(1, ...jours.flatMap(d => G[d]));
    let s = '<div class="tdb-chaleur"><div class="tdb-ch" role="img" aria-label="Carte de chaleur ' + h(unite) + ' par jour et par heure"><span></span>';
    for (let k = 0; k < 24; k++) s += '<span class="hh">' + (k % 3 === 0 ? k + "h" : "") + "</span>";
    jours.forEach(d => {
      s += '<button type="button" class="r" data-jour="' + d + '" title="Voir ce jour">' + jourSem(d).slice(0, 2) + " " + court(d) + "</button>";
      G[d].forEach((v, k) => { s += '<span class="c" style="background:' + teinte(v, max) + '"' + tip("<b>" + jourSem(d) + " " + date(d) + ", " + k + " h</b><br>" + pl(v, unite.replace(/s$/, ""), unite), date(d) + " " + k + " heures : " + v) + "></span>"; });
    });
    s += "</div></div><div class=\"tdb-echelle\" aria-hidden=\"true\">0 <i style=\"background:#FAF7F0;border:1px solid #E7E0F0\"></i>" + RAMPE.slice(1).map(c => '<i style="background:' + c + '"></i>').join("") + " " + max + "</div>";
    return s;
  }
  // Meeples : dessinés après coup par participants.js (via enigme.js) ; meeple simple en attendant ou à défaut.
  const meeple = j => '<span class="mp-av" data-av="' + h(JSON.stringify(j.a || null)) + '" data-b="' + (j.b === null ? "" : j.b) + '">' + meepleSimple(BRIG[j.b] || "#B6A2E8") + "</span>";
  function dessinerMeeples() {
    const A = window.PharmacoAcces;
    if (!A || typeof A.dessin !== "function" || !racine) return;
    racine.querySelectorAll(".mp-av[data-av]").forEach(el => {
      let a = null; try { a = JSON.parse(el.getAttribute("data-av")); } catch (e) {}
      el.removeAttribute("data-av");
      if (!Array.isArray(a)) return;
      const b = el.getAttribute("data-b");
      A.dessin(a, b === "" ? undefined : Number(b)).then(svg => { if (typeof svg === "string" && svg.indexOf("<svg") >= 0) el.innerHTML = svg; }, () => {});
    });
  }

  /* ---------- Vote de la Hype : usage de la centrifugeuse et voie des votes (demande du pharmacien, 22 décembre) ---------- */
  // Par joueur et par jour (cinquième case du journal), relevé par stats.js : affiche de l'accueil vue, fenêtre ouverte,
  // flacons manipulés, bulletin détaillé déplié ; et la voie de chaque vote enregistré.
  const VC_USAGE = [["affiche", "Affiche de l'accueil vue", "#C9A24B"], ["fenetre", "Fenêtre ouverte depuis l'accueil", "#5B3CC4"], ["vu", "Centrifugeuse vue à l'écran", "#8A6FD8"], ["tourne", "Centrifugeuse manipulée", "#0E9F87"], ["detail", "Bulletin détaillé déplié", "#2F7FD0"]];
  const VC_VOIES = [["v-fen", "Centrifugeuse, fenêtre de l'accueil", "#5B3CC4"], ["v-cen", "Centrifugeuse, page Palmarès", "#0E9F87"], ["v-bul", "Bulletin détaillé", "#2F7FD0"], ["v-fic", "Fiche du catalogue", "#E8702A"]];
  function centrifugeuse(F, P, PJ, i) {
    const J = Object.fromEntries(PJ.map(x => [x.d, { d: x.d, usage: 0, votes: 0 }])), G = {};
    let jj = 0, jv = 0;
    const usagers = new Set(), votants = new Set(), parC = new Set(), vus = new Set();
    F.forEach(f => {
      for (const [d, x] of Object.entries(f.cx || {})) {
        const vc = (x && x[4]) || [];
        if (!dans(d, P) || !vc.length) continue;
        jj++;
        vc.forEach(g => { G[g] = (G[g] || 0) + 1; });
        const us = vc.includes("fenetre") || vc.includes("tourne"), vo = VC_VOIES.some(v => vc.includes(v[0]));
        if (us) usagers.add(f.k);
        if (us || vc.includes("vu") || VC_VOIES.slice(0, 2).some(v => vc.includes(v[0]))) vus.add(f.k);
        if (vo) { jv++; votants.add(f.k); }
        if (vc.includes("v-fen") || vc.includes("v-cen")) parC.add(f.k);
        if (J[d]) { if (us) J[d].usage++; if (vo) J[d].votes++; }
      }
    });
    const g = k => G[k] || 0, tv = VC_VOIES.reduce((t, v) => t + g(v[0]), 0), vcen = g("v-fen") + g("v-cen");
    const note = "Joueurs identifiés du groupe, sur la période, une fois par jour et par geste, relevé à partir du 22 décembre au soir (journal allumé) : les votes antérieurs et ceux d'un appareil sans joueur identifié n'y sont pas. Un vote compte quand le serveur l'a enregistré.";
    // Bulletins du serveur (demande du pharmacien, 23 décembre : une mesure plus fiable que le journal des appareils) : tous les
    // votants, sans période. Un bulletin ne garde que l'heure de son dernier dépôt ; l'origine n'est notée que depuis le 23 au soir.
    const BU = selectionBrute().bul || [], LANCE = "2026-12-22", dep = BU.filter(x => jourDe(x[0]) >= LANCE), anc = BU.filter(x => jourDe(x[0]) < LANCE);
    const comp = T => T.filter(x => x[1] >= 4).length, ori = BU.filter(x => x[3]), oc = ori.filter(x => x[3] === "fen" || x[3] === "cen");
    const serveur = "<h4>Bulletins enregistrés par le serveur</h4>" + (BU.length ? '<div class="tdb-reps">'
      + repere("Bulletins", BU.length, "tous votants, identifiés ou non")
      + repere("Déposés ou modifiés depuis le 22", dep.length, pc(dep.length, BU.length) + " % des bulletins (dernier dépôt)")
      + repere("Complets, 4 médailles", pc(comp(dep), dep.length) + " %", comp(dep) + " sur " + dep.length + " depuis le 22 ; avant : " + comp(anc) + " sur " + anc.length + " (" + pc(comp(anc), anc.length) + " %)")
      + repere("Avec plus grande Hype", pc(BU.filter(x => x[2]).length, BU.length) + " %", BU.filter(x => x[2]).length + " sur " + BU.length)
      + repere("Par la centrifugeuse", ori.length ? pc(oc.length, ori.length) + " %" : "à venir", ori.length ? oc.length + " sur " + pl(ori.length, "bulletin à origine connue", "bulletins à origine connue") + " (fenêtre " + ori.filter(x => x[3] === "fen").length + ", palmarès " + ori.filter(x => x[3] === "cen").length + ")" : "origine notée par le serveur depuis le 23 décembre au soir")
      + '</div><p class="tdb-note">Compté sur les bulletins eux-mêmes, hors période et hors filtre de joueurs. Un bulletin ne garde que son dernier dépôt : un vote ancien retouché depuis le 22 compte « depuis le 22 ».</p>' : '<p class="tdb-vide">Aucun bulletin.</p>');
    if (!jj) return sec("🧪", "Vote : centrifugeuse", note, serveur + '<h4>Journal des appareils</h4><p class="tdb-vide">Aucun geste de vote relevé sur la période.</p>', i, "centrifugeuse");
    const SER = [{ l: "Centrifugeuse utilisée", c: "#0E9F87", val: x => x.usage, aire: true }, { l: "Votes enregistrés", c: "#E8702A", val: x => x.votes, fin: true }];
    const L = Object.values(J);
    return sec("🧪", "Vote : centrifugeuse", note,
      serveur + "<h4>Journal des appareils</h4>" + '<div class="tdb-reps">' + repere("Ont vu", vus.size, pl(vus.size, "joueur a eu", "joueurs ont eu") + " la centrifugeuse à l'écran")
      + repere("Ont cliqué", usagers.size, pl(usagers.size, "joueur a ouvert ou manipulé", "joueurs ont ouvert ou manipulé") + " la centrifugeuse")
      + repere("Votants relevés", votants.size, pl(jv, "joueur-jour avec un vote", "joueurs-jours avec un vote"))
      + repere("Votes par la centrifugeuse", pc(vcen, tv) + " %", vcen + " sur " + pl(tv, "vote relevé", "votes relevés") + " (" + pl(parC.size, "joueur", "joueurs") + ")")
      + repere("Affiche suivie", pc(g("fenetre"), g("affiche")) + " %", g("fenetre") + " " + (g("fenetre") > 1 ? "fenêtres ouvertes" : "fenêtre ouverte") + " pour " + pl(g("affiche"), "affiche vue", "affiches vues"))
      + repere("Retraits", g("retrait"), "bulletin ou choix retiré, joueurs-jours") + "</div>"
      + "<h4>Type de vote réalisé</h4>" + barresH(VC_VOIES.map(v => ({ l: v[1], v: g(v[0]), c: v[2], txt: g(v[0]) + " (" + pc(g(v[0]), tv) + " %)" })), Math.max(1, tv))
      + "<h4>Utilisation</h4>" + barresH(VC_USAGE.map(v => ({ l: v[1], v: g(v[0]), c: v[2], txt: String(g(v[0])) })))
      + (L.length > 1 ? legende(SER) + courbe(L, SER, x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.usage, "joueur sur la centrifugeuse", "joueurs sur la centrifugeuse") + "<br>" + pl(x.votes, "votant", "votants"), { clic: true }) : ""), i, "centrifugeuse");
  }

  /* ---------- Banderole de rappel (rappel.js), relevée par stats.js dans le journal (demande du pharmacien, 7 décembre) ---------- */
  // Par joueur et par jour (quatrième case du journal) : vue à l'écran, déroulée, étiquette suivie. Joueurs-jours du groupe et
  // de la période ; une journée compte comme « banderole vue » dès qu'un de ces gestes y est relevé.
  const GESTES = [["ouvert", "Déroulée", "#5B3CC4"], ["goutte", "Goutte suivie (sapin)", "#0E9F87"], ["porte", "Porte suivie (Pharmacogames)", "#E8702A"], ["brigade", "Carnet de brigade", "#2F7FD0"], ["hype", "Vote de la Hype", "#B8860B"]];
  function rappel(F, P, PJ, i) {
    const J = Object.fromEntries(PJ.map(x => [x.d, { d: x.d, vu: 0, ouvert: 0 }])), G = Object.fromEntries(GESTES.map(g => [g[0], 0]));
    let jj = 0, suite = 0;
    const touches = new Set();
    F.forEach(f => {
      const lances = new Set(Object.values(f.portes || {}).map(x => (x[0] ? jourDe(x[0]) : "")));
      for (const [d, x] of Object.entries(f.cx || {})) {
        const rp = (x && x[3]) || [];
        if (!dans(d, P) || !rp.length) continue;
        jj++; touches.add(f.k);
        if (J[d]) { J[d].vu++; if (rp.includes("ouvert")) J[d].ouvert++; }
        GESTES.forEach(g => { if (rp.includes(g[0])) G[g[0]]++; });
        if (lances.has(d)) suite++;
      }
    });
    const note = "Joueurs identifiés du groupe, sur la période, une fois par jour et par geste, relevé depuis sa mise en ligne (journal allumé). La banderole ne sort qu'aux joueurs qui ont une porte en attente, des voix à donner ou l'erratum de l'enquête.";
    if (!jj) return sec("📜", "Banderole de rappel", note, '<p class="tdb-vide">Aucune banderole relevée sur la période.</p>', i, "rappel");
    const SER = [{ l: "Vue", c: "#C9A24B", val: x => x.vu, aire: true }, { l: "Déroulée", c: "#5B3CC4", val: x => x.ouvert, fin: true }];
    const L = Object.values(J);
    return sec("📜", "Banderole de rappel", note,
      '<div class="tdb-reps">' + repere("Joueurs touchés", touches.size, pl(touches.size, "joueur a vu", "joueurs ont vu") + " la banderole")
      + repere("Banderoles vues", jj, "joueurs-jours")
      + repere("Déroulées", pc(G.ouvert, jj) + " %", G.ouvert + " sur " + pl(jj, "vue", "vues"))
      + repere("Porte lancée le jour même", pc(suite, jj) + " %", suite + " sur " + jj + " (avant ou après la banderole : l'ordre n'est pas relevé)") + "</div>"
      + barresH(GESTES.map(g => ({ l: g[1], v: G[g[0]], c: g[2], txt: G[g[0]] + " (" + pc(G[g[0]], jj) + " %)" })), jj)
      + (L.length > 1 ? legende(SER) + courbe(L, SER, x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.vu, "banderole vue", "banderoles vues") + "<br>" + pl(x.ouvert, "déroulée", "déroulées"), { clic: true }) : ""), i, "rappel");
  }

  /* ---------- Filtres : groupe, période, comparaison ; préférences gardées sur l'appareil ---------- */
  // Tout se calcule ici, dans la page, à partir des données détaillées par jour : changer de filtre ne redemande rien au serveur.
  let groupeVu = "principal", periode = "tout", du = "", au = "", cmp = "prec", cdu = "", cau = "", axeX = "presence", axeY = "note", modVue = "app", plis = [];
  let cherche = "", brigF = "", actifsSeul = false, prefsLues = false, avecMoi = false, filtresOuverts = false; // filtresOuverts : barre dépliée sur téléphone, le temps de la page
  const PERIODES = [["tout", "Depuis le début"], ["auj", "Aujourd'hui"], ["7j", "7 derniers jours"], ["30j", "30 derniers jours"], ["dec", "Décembre"], ["perso", "Période choisie"]];
  const GROUPES = [["principal", "Principal"], ["restreint", "Restreint"], ["tous", "Les deux"]];
  const COMPARER = [["prec", "la période précédente"], ["sem", "la même, 7 jours plus tôt"], ["perso", "une période choisie"], ["aucune", "rien"]];
  // Mesures croisées dans le nuage de points (une valeur par joueur sur la période ; null : pas de mesure pour ce joueur).
  const somme = O => Object.values(O || {}).reduce((a, x) => a + x, 0);
  const AXES = {
    presence: ["Jours de présence", f => f.m.presence], cx: ["Connexions", f => f.m.cx], actions: ["Actions du concours", f => f.m.actions],
    portes: ["Portes lancées", f => f.m.portes], note: ["Note moyenne aux jeux (/10)", f => (f.m.notes.length ? moyenne(f.m.notes) : null)],
    reponse: ["Temps de réponse médian (s)", f => (f.m.durees.length ? mediane(f.m.durees) : null)],
    gouttes: ["Gouttes du sapin (non datées)", f => (f.gouttes || []).length], libres: ["Essais libres (non datés)", f => somme(f.libres)],
    pharmadoku: ["Grilles de Pharmadoku justes", f => f.m.ctJ], blind: ["Airs reconnus au blind test", f => f.m.btJ],
  };
  const ISO = /^\d{4}-\d{2}-\d{2}$/, PREFS = "pm-tdb-prefs"; // filtres, tris et sections repliées : confort de l'appareil, sans aucun nom
  const garderPrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ groupeVu, periode, du, au, cmp, cdu, cau, tri, source, axeX, axeY, modVue, plis, avecMoi })); } catch (e) {} };
  function reprendre() {
    if (prefsLues) return;
    prefsLues = true;
    let o = null;
    try { o = JSON.parse(localStorage.getItem(PREFS) || "null"); } catch (e) {}
    if (!o || typeof o !== "object") return;
    const parmi = (v, L) => L.some(x => x[0] === v);
    if (parmi(o.groupeVu, GROUPES)) groupeVu = o.groupeVu;
    if (parmi(o.periode, PERIODES)) periode = o.periode;
    if (parmi(o.cmp, COMPARER)) cmp = o.cmp;
    if (ISO.test(o.du || "")) du = o.du;
    if (ISO.test(o.au || "")) au = o.au;
    if (ISO.test(o.cdu || "")) cdu = o.cdu;
    if (ISO.test(o.cau || "")) cau = o.cau;
    if (typeof o.tri === "string") tri = o.tri;
    if (o.source === "connexions" || o.source === "concours") source = o.source;
    if (AXES[o.axeX]) axeX = o.axeX;
    if (AXES[o.axeY]) axeY = o.axeY;
    if (o.modVue === "app" || o.modVue === "groupe") modVue = o.modVue;
    if (Array.isArray(o.plis)) plis = o.plis.filter(x => typeof x === "string").slice(0, 40);
    avecMoi = o.avecMoi === true;
  }
  const nbJours = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5) + 1;
  const dans = (d, P) => P && d >= P.a && d <= P.b;
  const accord = (x, un, des) => (Math.abs(x) < 2 ? un : des); // valeurs décimales : singulier en dessous de 2 (« 1,5 joueur »)
  const moyenne = V => (V.length ? V.reduce((a, x) => a + x, 0) / V.length : null);
  const mediane = V => { if (!V.length) return null; const T = V.slice().sort((a, b) => a - b), m = T.length >> 1; return T.length % 2 ? T[m] : (T[m - 1] + T[m]) / 2; };
  const ecartType = V => { const m = moyenne(V); return V.length > 1 ? Math.sqrt(V.reduce((a, x) => a + (x - m) ** 2, 0) / (V.length - 1)) : null; };
  const dec = (x, n) => (x === null || x === undefined ? "–" : (Math.round(x * 10 ** (n || 0)) / 10 ** (n || 0)).toString().replace(".", ",").replace("-", "−"));
  const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const plage = Q => (Q.a === Q.b ? date(Q.a) : date(Q.a) + "–" + date(Q.b));
  const lundi = d => ajoute(d, -((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7));
  const simple = x => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  /* ---------- Statistiques : corrélations ---------- */
  const pearson = (X, Y) => {
    const n = X.length;
    if (n < 3) return null;
    const mx = moyenne(X), my = moyenne(Y);
    let sxy = 0, sxx = 0, syy = 0;
    for (let k = 0; k < n; k++) { sxy += (X[k] - mx) * (Y[k] - my); sxx += (X[k] - mx) ** 2; syy += (Y[k] - my) ** 2; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
  };
  // Rangs moyens (ex aequo à égalité), pour le coefficient de Spearman.
  const rangs = V => { const I = V.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]), R = new Array(V.length); for (let a = 0; a < I.length;) { let b = a; while (b + 1 < I.length && I[b + 1][0] === I[a][0]) b++; for (let k = a; k <= b; k++) R[I[k][1]] = (a + b) / 2 + 1; a = b + 1; } return R; };
  // p bilatérale du test t de nullité du coefficient (ddl n − 2) : t² = r²(n − 2)/(1 − r²), p = I_{ddl/(ddl+t²)}(ddl/2, 1/2),
  // bêta incomplète régularisée par fraction continue (Press et al., Numerical Recipes, 3e éd., 2007, § 6.4), log-gamma de Lanczos.
  function lgamma(z) {
    const C = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
    z -= 1;
    let x = C[0];
    for (let k = 1; k < 9; k++) x += C[k] / (z + k);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  function betacf(a, b, x) {
    const MIN = 1e-300;
    let c = 1, d = 1 - (a + b) * x / (a + 1);
    if (Math.abs(d) < MIN) d = MIN;
    d = 1 / d;
    let r = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((a - 1 + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < MIN) d = MIN; c = 1 + aa / c; if (Math.abs(c) < MIN) c = MIN; d = 1 / d; r *= d * c;
      aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + 1 + m2));
      d = 1 + aa * d; if (Math.abs(d) < MIN) d = MIN; c = 1 + aa / c; if (Math.abs(c) < MIN) c = MIN; d = 1 / d;
      const del = d * c;
      r *= del;
      if (Math.abs(del - 1) < 3e-12) break;
    }
    return r;
  }
  const ibeta = (x, a, b) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  };
  const pDeR = (r, n) => { if (r === null || n < 4) return null; if (Math.abs(r) >= 1) return 0; const df = n - 2, t2 = r * r * df / (1 - r * r); return ibeta(df / (df + t2), df / 2, 0.5); };
  const force = r => { const a = Math.abs(r); return a < 0.1 ? "négligeable" : a < 0.3 ? "faible" : a < 0.5 ? "modérée" : "forte"; }; // repères de Cohen (1988)
  const fp = p => (p === null ? "" : p < 0.001 ? "p < 0,001" : "p = " + dec(p, 3));

  // Les joueurs du groupe affiché. « Les deux » : une fiche principale qui compte aussi dans le groupe restreint n'apparaît qu'une fois.
  // Profil de l'administrateur : hors des statistiques sauf case cochée (sa fiche, son vote, son nom dans la liste). Les compteurs
  // sans nom du journal (appareils non identifiés, heures de connexion) ne peuvent pas lui être retirés.
  const aMoi = () => Object.values(donnees.groupes).some(g => g && g.joueurs.some(f => f.admin));
  function selection() {
    const S = selectionBrute();
    if (avecMoi) return S;
    const G = donnees.groupes, Gs = groupeVu === "restreint" && G.restreint ? [G.restreint] : groupeVu === "tous" && G.restreint ? [G.principal, G.restreint] : [G.principal];
    const V = S.votes.slice();
    Gs.forEach(g => { const i = g.va ? V.indexOf(g.va) : -1; if (i >= 0) V.splice(i, 1); });
    return Object.assign(S, { joueurs: S.joueurs.filter(f => !f.admin), votes: V, liste: Math.max(0, S.liste - (Gs.some(g => g.la) ? 1 : 0)) });
  }
  function selectionBrute() {
    const G = donnees.groupes, P = G.principal, R = G.restreint;
    if (groupeVu === "restreint" && R) return { joueurs: R.joueurs.map(f => Object.assign({ k: "r:" + f.cle, gr: "Restreint" }, f)), liste: R.liste, nonInscrits: R.nonInscrits, votes: R.votes, bul: R.bul || [], arc: [["r", R.arc || {}]], anonymes: false, brigades: false };
    if (groupeVu === "tous" && R) {
      const L = P.joueurs.map(f => Object.assign({ k: "p:" + f.cle, gr: R.joueurs.some(x => x.aussi && x.cle === f.cle) ? "Les deux" : "Principal" }, f))
        .concat(R.joueurs.filter(f => !f.aussi).map(f => Object.assign({ k: "r:" + f.cle, gr: "Restreint" }, f)));
      return { joueurs: L, liste: P.liste + R.liste - (R.aussi || 0), nonInscrits: [...new Set(P.nonInscrits.concat(R.nonInscrits))].sort((a, b) => a.localeCompare(b, "fr")), votes: P.votes.concat(R.votes), bul: (P.bul || []).concat(R.bul || []), arc: [["p", P.arc || {}], ["r", R.arc || {}]], anonymes: true, brigades: true, tous: true };
    }
    return { joueurs: P.joueurs.map(f => Object.assign({ k: "p:" + f.cle, gr: "Principal" }, f)), liste: P.liste, nonInscrits: P.nonInscrits, votes: P.votes, bul: P.bul || [], arc: [["p", P.arc || {}]], anonymes: true, brigades: true };
  }
  // Période choisie et période de comparaison (précédente de même durée, même période 7 jours plus tôt, ou choisie).
  function bornes(debut) {
    const A = donnees.auj;
    let a = A, b = A;
    if (periode === "tout") a = debut && debut < A ? debut : A;
    else if (periode === "7j") a = ajoute(A, -6);
    else if (periode === "30j") a = ajoute(A, -29);
    else if (periode === "dec") { a = "2026-12-01"; b = A < "2026-12-31" ? A : "2026-12-31"; }
    else if (periode === "perso") { a = du || A; b = au || A; if (a > b) [a, b] = [b, a]; }
    if (b < a) b = a;
    const n = nbJours(a, b);
    let avant = null;
    if (cmp === "prec" && periode !== "tout") avant = { a: ajoute(a, -n), b: ajoute(a, -1), n };
    else if (cmp === "sem" && periode !== "tout") avant = { a: ajoute(a, -7), b: ajoute(b, -7), n };
    else if (cmp === "perso" && cdu && cau) { let x = cdu, y = cau; if (x > y) [x, y] = [y, x]; avant = { a: x, b: y, n: nbJours(x, y) }; }
    return { a, b, n, avant };
  }
  // Mesures d'une fiche sur une période.
  function mesurer(f, P) {
    const jA = new Set(), jC = new Set(), M = {};
    let actions = 0, cx = 0, app = "";
    for (const [k, v] of Object.entries(f.ah || {})) { const d = k.slice(0, 10); if (dans(d, P)) { actions += v; jA.add(d); } }
    for (const [d, x] of Object.entries(f.cx || {})) if (dans(d, P)) { cx += x[0]; jC.add(d); x[1].forEach(m => { M[m] = (M[m] || 0) + 1; }); app += x[2]; }
    const portes = Object.entries(f.portes || {}).filter(([, x]) => x[0] && dans(jourDe(x[0]), P));
    const presence = new Set([...jA, ...jC]);
    // Pharmadoku : grilles déposées sur la période ; blind test : séances lancées sur la période (airs scellés, reconnus).
    const CT = Object.values(f.ct || {}).filter(x => x && x[0] && dans(jourDe(x[0]), P)), BT = Object.values(f.bt || {}).filter(x => x && x[0] && dans(jourDe(x[0]), P));
    return { ctD: CT.length, ctJ: CT.filter(x => x[1]).length, btA: BT.reduce((t, x) => t + x[1], 0), btJ: BT.reduce((t, x) => t + x[3], 0), actions, joursActifs: jA.size, cx, joursCx: jC.size, presence: presence.size, portes: portes.length, notes: portes.map(([, x]) => x[2]).filter(Number.isFinite), durees: portes.flatMap(([, x]) => x[3]), portesN: portes.map(([n]) => Number(n)), modules: M, app };
  }
  const FJ = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }), jourDe = t => FJ.format(new Date(t));
  const derniereDe = f => [...Object.keys(f.ah || {}).map(k => k.slice(0, 10)), ...Object.keys(f.cx || {})].sort().pop() || (f.inscrit ? jourDe(f.inscrit) : "");
  // Jours de présence d'une fiche, toutes dates (au moins une action ou une connexion), gardés le temps des données chargées.
  let cacheJ = new Map();
  const joursDe = f => { let S = cacheJ.get(f.k); if (!S) { S = new Set([...Object.keys(f.ah || {}).map(k => k.slice(0, 10)), ...Object.keys(f.cx || {})]); cacheJ.set(f.k, S); } return S; };
  // Retour le lendemain : parmi les présents d'un jour, la part revenue le jour suivant. Le lendemain doit être une journée
  // terminée (aujourd'hui, en cours, est exclu), pour ne pas sous-estimer.
  function retour(joueurs, Q) {
    let n = 0, r = 0;
    const L = [];
    for (let d = Q.a; d <= Q.b; d = ajoute(d, 1)) {
      const e = ajoute(d, 1);
      if (e >= donnees.auj) break;
      let a = 0, b = 0;
      joueurs.forEach(f => { const S = joursDe(f); if (S.has(d)) { a++; if (S.has(e)) b++; } });
      n += a; r += b; L.push({ d, n: a, r: b });
    }
    return { taux: n ? r / n : null, n, r, L };
  }

  // Totaux d'une période (pour les évolutions et la comparaison).
  function totaux(S, P, JA) {
    const T = { cx: 0, actifs: 0, actions: 0, portes: 0, votes: 0, inscriptions: 0, notes: [], durees: [], parJour: {} };
    S.joueurs.forEach(f => {
      const m = mesurer(f, P);
      T.cx += m.cx; T.actions += m.actions; T.portes += m.portes; T.notes.push(...m.notes); T.durees.push(...m.durees);
      if (m.presence) T.actifs++;
      if (f.inscrit && dans(jourDe(f.inscrit), P)) T.inscriptions++;
      joursDe(f).forEach(d => { if (dans(d, P)) T.parJour[d] = (T.parJour[d] || 0) + 1; });
    });
    if (S.anonymes) JA.forEach(x => { if (dans(x.d, P)) T.cx += x.an.c; });
    T.votes = S.votes.filter(t => dans(jourDe(t), P)).length;
    T.retour = retour(S.joueurs, P).taux;
    return T;
  }
  const contre = Q => (cmp === "prec" ? pl(Q.n, "jour", "jours") + " avant" : plage(Q));
  const evol = (v, w, P) => {
    if (!P.avant) return "";
    if (!w) return '<span class="ev">' + (v ? "nouveau" : "=") + " vs " + contre(P.avant) + "</span>";
    const d = Math.round((100 * (v - w)) / w);
    return '<span class="ev">' + (d > 0 ? "▲ +" : d < 0 ? "▼ " : "= ") + (d || "") + (d ? " %" : "") + " vs " + contre(P.avant) + "</span>";
  };
  const ecartTxt = (v, w) => (v === null || w === null || v === undefined || w === undefined ? "–" : !w ? (v ? "nouveau" : "=") : (d => (d > 0 ? "▲ +" + d + " %" : d < 0 ? "▼ " + d + " %" : "="))(Math.round((100 * (v - w)) / w)));

  /* ---------- Petits graphiques en HTML ---------- */
  const barresH = (L, plafond) => { const max = plafond || Math.max(1, ...L.map(x => x.v)); return '<div class="tdb-hb">' + L.map(x => '<span class="l">' + (x.porte ? '<button type="button" class="tdb-lien" data-porte="' + x.porte + '">' + h(x.l) + "</button>" : h(x.l)) + '</span><span class="p"' + tip(x.tip || "<b>" + h(x.l) + "</b><br>" + x.txt, x.l + " : " + x.txt) + '><i style="width:' + (100 * x.v / max).toFixed(1) + "%" + (x.c ? ";background:" + x.c : "") + '"></i></span><span class="v">' + h(x.txt) + "</span>").join("") + "</div>"; };
  // « arc » (salle d'arcade) : la hauteur est prise sur la place restante, étiquettes déduites ; en simple pourcentage, les plus hautes colonnes s'écrasent à la même taille.
  const colonnes = (L, cls) => { const max = Math.max(1, ...L.map(x => x.v)); return '<div class="tdb-cols' + (cls ? " " + cls : "") + '">' + L.map((x, k) => '<div' + tip(x.tip, x.l + " : " + x.v) + '><em>' + (x.v ? h(x.txt || x.v) : "") + '</em><i style="height:' + (cls === "arc" ? "calc((100% - 42px) * " + (x.v / max).toFixed(3) + ");flex:none" + (x.v ? "" : ";min-height:0") : (100 * x.v / max).toFixed(1) + "%") + ";--k:" + k + '"></i><span>' + h(x.l) + "</span></div>").join("") + "</div>"; };
  const repere = (lab, val, sous, cls) => '<div class="tdb-rep' + (cls ? " " + cls : "") + '"><span class="lab">' + h(lab) + "</span><b>" + val + "</b><small>" + sous + "</small></div>";
  const seg = (attr, L, actif, label) => '<div class="tdb-seg" role="group" aria-label="' + h(label) + '">' + L.map(x => '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (actif === x[0]) + '">' + h(x[1]) + "</button>").join("") + "</div>";

  /* Salle d'arcade (demande du pharmacien, 30 décembre) : chiffres d'équipe seulement, servis par /api/arcade au code
     d'administration ({ tableau: true }), sans nom ni temps de jeu d'une personne. Parties par jour et bornes jouées suivent la
     période ; joueurs venus et niveaux atteints sont comptés depuis l'ouverture. Modération : effacer des initiales du tableau, ou
     les effacer et les refuser à l'avenir ; second appui pour confirmer. */
  const heures = s => (s < 3600 ? Math.round(s / 60) + " min" : nb(Math.round(s / 3600)) + " h");
  const titreArc = n => { const g = (window.PharmacoArcadeJeux || []).find(x => x.n === n); return g ? g.t : n; };
  function sectionArcade(P, i) {
    const A = arcade, note = "Toutes les fiches ensemble, administrateur compris. Chiffres d'équipe : aucun nom, aucun temps de jeu par personne.";
    const J = Object.keys(A.jours).filter(d => dans(d, P)).sort();
    if (!A.joueurs) return sec("🕹️", "Salle d'arcade", note, '<p class="tdb-vide">Aucune partie pour l\'instant.</p>', i, "arcade");
    const T = J.reduce((t, d) => { const x = A.jours[d], su = x.t !== null; return { p: t.p + x.p, t: t.t + (su ? x.t : 0), q: t.q + (su ? x.p : 0), tu: t.tu + (su ? 0 : 1) }; }, { p: 0, t: 0, q: 0, tu: 0 }), B = {};
    J.forEach(d => Object.entries(A.jours[d].b || {}).forEach(([n, v]) => { B[n] = (B[n] || 0) + v; }));
    const toutes = (window.PharmacoArcadeJeux || []).map(g => g.n), L = (toutes.length ? toutes : Object.keys(A.jeux)).map(n => ({ n, l: titreArc(n), v: B[n] || 0 })).sort((a, b) => b.v - a.v || a.l.localeCompare(b.l, "fr"));
    const ligne = x => ({ l: x.l, v: x.v, txt: pl(x.v, "partie", "parties") }), haut = L.filter(x => x.v).slice(0, 8), jamais = L.filter(x => !x.v), bas = L.filter(x => x.v && !haut.includes(x)).slice(-5).reverse(), max = haut.length ? haut[0].v : 1;
    const S = suite(J.map(d => Object.assign({ d }, A.jours[d])), { p: 0, t: 0, j: 0 }), pas = Math.ceil(S.length / 12);
    const choisi = arcB && A.jeux[arcB] ? [A.jeux[arcB]] : Object.values(A.jeux), N = Array.from({ length: 10 }, (_, k) => choisi.reduce((t, x) => t + x.n[k], 0)), tous = choisi.reduce((t, x) => t + x.j, 0), FN = N.map((_, k) => choisi.reduce((t, x) => t + ((x.e || [])[k] || 0), 0)), finies = FN.reduce((a, b) => a + b, 0);
    return sec("🕹️", "Salle d'arcade", note,
      '<div class="tdb-reps">' + repere("Joueurs venus", nb(A.joueurs), "depuis l'ouverture") + repere("Parties", nb(T.p), "sur la période") + repere("Temps de jeu", T.q ? heures(T.t) : "–", (T.q ? "soit " + Math.round(T.t / T.q) + " s par partie" : "sur la période") + (T.tu ? ", hors " + pl(T.tu, "jour", "jours") + " à moins de trois joueurs" : "")) + repere("Bornes jouées", L.filter(x => x.v).length, "sur " + (A.bornes || L.length) + ", sur la période") + "</div>"
      + '<h4 class="tdb-h4">Parties par jour</h4>' + (S.length ? colonnes(S.map((x, k) => ({ l: k % pas ? "" : court(x.d), v: x.p, txt: S.length > 16 ? "" : String(x.p), tip: "<b>" + date(x.d) + "</b><br>" + pl(x.p, "partie", "parties") + "<br>" + pl(x.j, "joueur", "joueurs") + (x.t ? "<br>" + heures(x.t) : x.t === null ? "<br>Temps masqué : moins de trois joueurs" : "") })), "arc") : '<p class="tdb-vide">Aucune partie sur la période.</p>')
      + '<div class="tdb-grille g2b"><div><h4 class="tdb-h4">Bornes les plus jouées</h4>' + (haut.length ? barresH(haut.map(ligne), max) : '<p class="tdb-vide">Aucune.</p>') + '</div><div><h4 class="tdb-h4">Bornes délaissées</h4>' + (bas.length ? barresH(bas.map(ligne), max) : "") + (jamais.length ? '<p class="tdb-note">Jamais jouées sur la période (' + jamais.length + ") : " + h(jamais.map(x => x.l).join(", ")) + ".</p>" : bas.length ? "" : '<p class="tdb-vide">Aucune.</p>') + "</div></div>"
      + '<h4 class="tdb-h4">Où s\'arrête-t-on ?</h4><p class="tdb-note">Part des joueurs qui ont atteint chaque niveau, depuis l\'ouverture (un joueur compte une fois par borne).</p><div class="tdb-outils"><label for="tdbArc">Borne</label><select id="tdbArc"><option value="">Toutes les bornes</option>' + Object.keys(A.jeux).sort((a, b) => titreArc(a).localeCompare(titreArc(b), "fr")).map(n => '<option value="' + h(n) + '"' + (n === arcB ? " selected" : "") + ">" + h(titreArc(n)) + "</option>").join("") + "</select></div>"
      + colonnes(N.map((v, k) => ({ l: String(k + 1), v: pc(v, tous), txt: pc(v, tous) + " %", tip: "<b>Niveau " + (k + 1) + "</b><br>" + v + " sur " + tous })), "arc")
      + (finies ? '<p class="tdb-note" style="margin-top:14px">Niveau où finissent les parties, arrêts choisis compris (' + pl(finies, "partie", "parties") + ", depuis l'ouverture ; 10 : dixième niveau et au-delà).</p>" + colonnes(FN.map((v, k) => ({ l: String(k + 1), v, txt: String(v), tip: "<b>Niveau " + (k + 1) + "</b><br>" + pl(v, "partie", "parties") + ", " + pc(v, finies) + " %" })), "arc") : "")
      + '<h4 class="tdb-h4">Modération des initiales</h4><p class="tdb-note">« Effacer » retire ces initiales et leurs scores du tableau ; « Refuser » les interdit aussi pour la suite. Sans retour possible.</p>'
      + (A.initiales.length ? '<ul class="tdb-puces tdb-ini">' + A.initiales.map(x => '<li><button type="button" class="tdb-lien" data-ini="' + h(x[0]) + '">' + h(x[0]) + " (" + x[1] + ")</button></li>").join("") + "</ul>" : '<p class="tdb-vide">Aucune initiale au tableau.</p>')
      + '<div class="tdb-outils"><input id="tdbIni" class="tdb-cherche" maxlength="3" size="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC" aria-label="Trois initiales"><button class="tdb-btn disc" type="button" data-a="arc-effacer">Effacer</button><button class="tdb-btn disc" type="button" data-a="arc-refuser">Refuser</button><span id="tdbIniM" role="status"></span></div>'
      + (A.refus.length ? '<p class="tdb-note">Déjà refusées : ' + h(A.refus.join(", ")) + ".</p>" : ""), i, "arcade");
  }
  // Lecture de la salle : facultative, une panne ou une salle sans aucune partie avant son ouverture ne montre rien.
  async function lireArcade(c) {
    try {
      const r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c, tableau: true }) }), j = r.ok ? await r.json() : null;
      if (!j || !j.jours || !j.jeux || (!j.joueurs && donnees && donnees.auj < "2027-01-06")) return null;
      if (!window.PharmacoArcadeJeux) await new Promise(ok => { const e = document.createElement("script"); e.src = "arcade/donnees.js"; e.onload = e.onerror = ok; document.head.appendChild(e); });
      return j;
    } catch (e) { return null; }
  }
  async function moderer(quoi, b) {
    const x = racine.querySelector("#tdbIni"), m = racine.querySelector("#tdbIniM"), ini = x.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}$/.test(ini)) { m.textContent = "Trois lettres ou chiffres."; x.focus(); return; }
    if (b.dataset.sur !== ini) { racine.querySelectorAll('[data-a^="arc-"]').forEach(y => { delete y.dataset.sur; y.textContent = y.dataset.a === "arc-refuser" ? "Refuser" : "Effacer"; }); b.dataset.sur = ini; b.textContent = "Confirmer : " + (quoi === "refuser" ? "refuser " : "effacer ") + ini; m.textContent = ""; return; }
    b.disabled = true; let ok = false;
    try { const r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ code }, quoi === "refuser" ? { refuser: [ini] } : { effacer: { initiales: ini } })) }); ok = r.ok; } catch (e) {}
    if (!racine) return; if (!ok) { b.disabled = false; m.textContent = "Le serveur n'a pas répondu : rien n'est changé, réessayez."; return; }
    arcade = await lireArcade(code) || arcade; if (!racine) return; garderPlace(() => rendu(false)); const n = racine.querySelector("#tdbIniM"); if (n) n.textContent = ini + quoit(quoi);
  }
  const quoit = q => (q === "refuser" ? " : effacées et refusées." : " : effacées du tableau.");

  // Nuage de points : un point par joueur (points confondus regroupés, taille selon leur nombre), droite des moindres carrés.
  function nuage(pts, lx, ly) {
    if (pts.length < 2) return '<p class="tdb-vide">Pas assez de joueurs avec ces deux mesures sur la période.</p>';
    const W = 600, H = 300, g = 52, d = 16, b = 46, t = 14, X = pts.map(p => p.x), Y = pts.map(p => p.y);
    // Graduations « rondes » (1, 2, 2,5 ou 5 × 10^k ; entières pour des comptages), quatre intervalles environ.
    const pas = (a, z, entier) => { const r = (z - a) / 4 || 1, m = 10 ** Math.floor(Math.log10(r)), q = r / m, st = (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * m; return entier ? Math.max(1, Math.ceil(st)) : st; };
    const entX = X.every(Number.isInteger), entY = Y.every(Number.isInteger);
    let x0 = Math.min(0, ...X), x1 = Math.max(...X), y0 = Math.min(0, ...Y), y1 = Math.max(...Y);
    const px = pas(x0, x1, entX), py = pas(y0, y1, entY);
    x1 = Math.max(x0 + px, Math.ceil(x1 / px - 1e-9) * px); y1 = Math.max(y0 + py, Math.ceil(y1 / py - 1e-9) * py);
    const sx = v => g + ((v - x0) / (x1 - x0)) * (W - g - d), sy = v => H - b - ((v - y0) / (y1 - y0)) * (H - b - t);
    const ent = v => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : dec(v, 1));
    let s = '<svg class="tdb-nuage" viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="' + h("Nuage de points : " + lx + " et " + ly) + '"><defs><clipPath id="tdbClip"><rect x="' + g + '" y="' + t + '" width="' + (W - g - d) + '" height="' + (H - b - t) + '"/></clipPath></defs>';
    for (let vy = y0; vy <= y1 + 1e-9; vy += py) s += '<line class="grid" x1="' + g + '" x2="' + (W - d) + '" y1="' + sy(vy) + '" y2="' + sy(vy) + '"/><text x="' + (g - 8) + '" y="' + (sy(vy) + 5) + '" text-anchor="end">' + ent(vy) + "</text>";
    for (let vx = x0; vx <= x1 + 1e-9; vx += px) s += '<text x="' + sx(vx) + '" y="' + (H - b + 20) + '" text-anchor="middle">' + ent(vx) + "</text>";
    s += '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + (H - b) + '" y2="' + (H - b) + '" stroke="#C9BEDF"/><line x1="' + g + '" x2="' + g + '" y1="' + t + '" y2="' + (H - b) + '" stroke="#C9BEDF"/>';
    const mx = moyenne(X), my = moyenne(Y), vx = X.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (pts.length >= 3 && vx) {
      const pente = X.reduce((a, x, k) => a + (x - mx) * (Y[k] - my), 0) / vx, f = x => my + pente * (x - mx);
      s += '<line clip-path="url(#tdbClip)" x1="' + sx(x0) + '" y1="' + sy(f(x0)) + '" x2="' + sx(x1) + '" y2="' + sy(f(x1)) + '" stroke="#E8702A" stroke-width="2.5" stroke-dasharray="7 6"/>';
    }
    const G = {};
    pts.forEach(p => { const k = p.x + "|" + p.y; (G[k] || (G[k] = { x: p.x, y: p.y, L: [] })).L.push(p); });
    Object.values(G).forEach(q => {
      const noms = q.L.map(p => h(p.nom)).slice(0, 8).join("<br>") + (q.L.length > 8 ? "<br>…" : "");
      const info = "<b>" + h(lx) + " : " + ent(q.x) + "<br>" + h(ly) + " : " + ent(q.y) + "</b><br>" + noms + "<br><i>Cliquer : " + (q.L.length > 1 ? "voir ces joueurs" : "ouvrir la fiche") + "</i>";
      s += '<circle class="pt" cx="' + sx(q.x).toFixed(1) + '" cy="' + sy(q.y).toFixed(1) + '" r="' + (6 + 2.4 * Math.sqrt(q.L.length - 1)).toFixed(1) + '"' + (q.L.length === 1 ? ' data-fiche="' + h(q.L[0].k) + '"' : ' data-groupe="' + h(q.L.map(p => p.k).join(",")) + '"') + tip(info, q.L.map(p => p.nom).join(", ") + " : " + ent(q.x) + ", " + ent(q.y)) + "/>";
    });
    s += '<text class="ax" x="' + (g + (W - g - d) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + h(lx) + '</text><text class="ax" transform="translate(14 ' + (t + (H - b - t) / 2) + ') rotate(-90)" text-anchor="middle">' + h(ly) + "</text></svg>";
    return s;
  }

  /* ---------- Mise en page ---------- */
  // Sections : repliables (choix gardé sur l'appareil), numérotées comme des lots, reprises dans le sommaire.
  const COURT = { reperes: "Repères", freq: "Connexions", modules: "Modules", modapp: "Modules croisés", appareils: "Appareils", concours: "Concours", rythme: "Semaine", retour: "Retour", cohortes: "Cohortes", assiduite: "Assiduité", podium: "Podium", comparaison: "Comparaison", correlation: "Corrélations", chaleur: "Horaires", inscriptions: "Inscriptions", jeux: "Jeux", portes: "Portes", brigades: "Brigades", joueurs: "Joueurs", attente: "Non inscrits", rappel: "Banderole", centrifugeuse: "Vote", pharmadoku: "Pharmadoku", blind: "Blind test" };
  let SOMM = [], vue = null;
  // Icônes en relief (img/tdb/<identifiant>.svg, dessinées par la session Design) : décoratives, chargées à l'ouverture
  // du tableau seulement ; ICONES ne liste que les fichiers livrés. Sans fichier, ou s'il ne se charge pas, l'emoji reste.
  const ICONES = new Set(["reperes", "freq", "modules", "modapp", "appareils", "concours", "rythme", "retour", "cohortes", "assiduite", "podium", "comparaison", "correlation", "chaleur", "inscriptions", "jeux", "portes", "brigades", "joueurs", "attente", "t-inscrits", "t-connexions", "t-actifs", "t-actions", "t-portes", "fiche-joueur", "fiche-porte", "cadenas"]);
  const icone = (cle, emoji) => (ICONES.has(cle) ? '<img class="tdb-img" src="img/tdb/' + cle + '.svg" alt="" decoding="async" draggable="false"><span class="tdb-emo">' + emoji + "</span>" : emoji);
  const avecIcone = cle => (ICONES.has(cle) ? ' class="img"' : "");
  const sec = (emoji, titre, note, corps, i, cle) => {
    const icone_ = icone(cle, emoji);
    SOMM.push([cle, icone_, COURT[cle] || titre]);
    const ferme = plis.includes(cle), lot = "N26-" + String(SOMM.length).padStart(2, "0");
    return '<section class="tdb-sec' + (ferme ? " ferme" : "") + '" id="tdb-s-' + cle + '" style="--i:' + (i || 0) + '"><h3><button type="button" class="tdb-pli" data-pli="' + cle + '" aria-expanded="' + !ferme + '" aria-controls="tdb-c-' + cle + '"><i aria-hidden="true"' + avecIcone(cle) + ">" + icone_ + "</i><span>" + h(titre) + '</span><span class="lotn" aria-hidden="true">' + lot + '</span><span class="chev" aria-hidden="true"></span></button></h3><div class="tdb-sc" id="tdb-c-' + cle + '">' + (note ? '<p class="tdb-note">' + note + "</p>" : "") + corps + "</div></section>";
  };

  function rendu(anim) {
    const D = donnees;
    if (!D.groupes.restreint) groupeVu = "principal";
    const S = selection(), JA = D.journal && D.journal.jours ? D.journal.jours : [];
    const journal = Boolean(D.journal && D.journal.allume);
    if (!journal) { if (axeX === "cx") axeX = "presence"; if (axeY === "cx") axeY = "note"; }
    if (!S.brigades) brigF = "";
    // Début des données : première inscription, première action ou première connexion.
    const debut = [...S.joueurs.flatMap(f => [f.inscrit ? jourDe(f.inscrit) : null, ...Object.keys(f.ah || {}).map(k => k.slice(0, 10)), ...Object.keys(f.cx || {})]), ...JA.map(x => x.d)].filter(Boolean).sort()[0] || D.auj;
    const P = bornes(debut), jours = []; for (let d = P.a; d <= P.b; d = ajoute(d, 1)) jours.push(d);
    const T = totaux(S, P, JA), T0 = P.avant ? totaux(S, P.avant, JA) : null;
    // Mesures par joueur et agrégats de la période.
    const F = S.joueurs.map(f => Object.assign({ m: mesurer(f, P), derniere: derniereDe(f) }, f));
    const parJour = Object.fromEntries(jours.map(d => [d, { d, actifs: new Set(), actions: 0, cx: 0, idf: 0, anon: 0, ins: 0, votes: 0 }]));
    const grilleC = {}, mods = Object.fromEntries(MODULES.map(m => [m[0], 0])), app = { t: 0, o: 0 }, portes = {};
    F.forEach(f => {
      for (const [k, v] of Object.entries(f.ah || {})) { const d = k.slice(0, 10), hh = Number(k.slice(11)); if (!parJour[d]) continue; parJour[d].actions += v; parJour[d].actifs.add(f.k); (grilleC[d] || (grilleC[d] = new Array(24).fill(0)))[hh] += v; }
      for (const [d, x] of Object.entries(f.cx || {})) { if (!parJour[d]) continue; parJour[d].cx += x[0]; parJour[d].idf++; parJour[d].actifs.add(f.k); x[1].forEach(m => { if (m in mods) mods[m]++; }); if (x[2].includes("t")) app.t++; if (x[2].includes("o")) app.o++; }
      if (f.inscrit && parJour[jourDe(f.inscrit)]) parJour[jourDe(f.inscrit)].ins++;
      for (const [n, x] of Object.entries(f.portes || {})) {
        if (!x[0] || !dans(jourDe(x[0]), P)) continue;
        const q = portes[n] || (portes[n] = { n: Number(n), type: x[1], lances: 0, notes: [], durees: [], libres: 0 });
        q.lances++; if (Number.isFinite(x[2])) q.notes.push(x[2]); q.durees.push(...x[3]); q.libres += (f.libres || {})[n] || 0;
      }
    });
    const ARC = S.arc.flatMap(([g, T]) => Object.entries(T).filter(([d]) => parJour[d]).map(([, x]) => ({ g, n: x[0], t: x[1], o: x[2] }))); ARC.forEach(x => { mods.arcade += x.n; }); // salle d'arcade : totaux du serveur, jamais par joueur
    if (S.anonymes) JA.forEach(x => { if (!parJour[x.d]) return; parJour[x.d].cx += x.an.c; parJour[x.d].anon += x.an.c; MODULES.forEach((m, i) => { mods[m[0]] += x.an.m[i]; }); app.t += x.an.a[0]; app.o += x.an.a[1]; });
    S.votes.forEach(t => { const d = jourDe(t); if (parJour[d]) parJour[d].votes++; });
    const PJ = jours.map(d => Object.assign(parJour[d], { n: parJour[d].actifs.size }));
    const inscritsFin = F.filter(f => f.inscrit && jourDe(f.inscrit) <= P.b).length, actifs = F.filter(f => f.m.presence);
    const inscrits = F.filter(f => f.inscrit && jourDe(f.inscrit) <= P.b);
    const RT = retour(S.joueurs, P);
    const nom = g => (g === "tous" ? "les deux groupes" : "groupe " + g);
    SOMM = [];
    let i = 0, s = "";

    // Barre des filtres, puis le sommaire (placé à la fin, quand on connaît les sections).
    const resume = [D.groupes.restreint ? (GROUPES.find(x => x[0] === groupeVu) || [, ""])[1] : "Principal", periode === "perso" ? plage(P) : (PERIODES.find(x => x[0] === periode) || [, ""])[1], P.avant ? "vs " + plage(P.avant) : "", aMoi() ? (avecMoi ? "avec mon profil" : "sans mon profil") : ""].filter(Boolean).join(" · ");
    s += '<div class="tdb-filtres' + (filtresOuverts ? "" : " replie") + '"><button type="button" class="tdb-fbtn" data-a="filtres" aria-expanded="' + filtresOuverts + '" aria-controls="tdbF1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5h17l-6.5 7.5v5.5l-4 2v-7.5z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg><b>Filtres</b><span class="tdb-fres">' + h(resume) + '</span><span class="chev" aria-hidden="true"></span></button><div class="tdb-f1" id="tdbF1">'
      + (D.groupes.restreint ? seg("data-gr", GROUPES, groupeVu, "Groupe") : '<span class="tdb-pastille">Groupe principal</span>')
      + '<label class="tdb-per">Période <select id="tdbPer">' + PERIODES.map(x => '<option value="' + x[0] + '"' + (x[0] === periode ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></label>"
      + (periode === "perso" ? '<span class="tdb-dates"><label>du <input type="date" id="tdbDu" value="' + P.a + '" max="' + D.auj + '"></label> <label>au <input type="date" id="tdbAu" value="' + P.b + '" max="' + D.auj + '"></label></span>' : "")
      + '<label class="tdb-per">Comparer à <select id="tdbCmp">' + COMPARER.map(x => '<option value="' + x[0] + '"' + (x[0] === cmp ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></label>"
      + (cmp === "perso" ? '<span class="tdb-dates"><label>du <input type="date" id="tdbCdu" value="' + (cdu || "") + '" max="' + D.auj + '"></label> <label>au <input type="date" id="tdbCau" value="' + (cau || "") + '" max="' + D.auj + '"></label></span>' : "")
      + (aMoi() ? '<label class="tdb-case tdb-moi" title="Décochée : votre fiche, votre vote et votre nom dans la liste sont sortis des statistiques. Les compteurs sans nom du journal (appareils non identifiés, heures de connexion) gardent vos visites."><input type="checkbox" id="tdbMoi"' + (avecMoi ? " checked" : "") + "> Compter mon profil</label>" : "")
      + "</div>"
      + '<p class="tdb-cmp">' + (P.a === P.b ? jourSem(P.a) + " " + date(P.a) : "du " + date(P.a) + " au " + date(P.b)) + " · " + pl(P.n, "jour", "jours") + (P.avant ? " · comparé au " + plage(P.avant) : cmp !== "aucune" && periode === "tout" && cmp !== "perso" ? " · pas de comparaison « depuis le début »" : cmp === "perso" ? " · choisissez les dates de comparaison" : "") + (aMoi() ? (avecMoi ? " · votre profil compté" : " · sans votre profil") : "") + "</p>"
      + "%%SOMMAIRE%%</div>";

    // Bulletin du lot : la période en une phrase.
    const pic = PJ.reduce((a, x) => (x.n > (a ? a.n : 0) ? x : a), null);
    const tendance = T0 && T0.actifs ? (d => " Joueurs actifs " + (d > 0 ? "en hausse de " + d + " %" : d < 0 ? "en baisse de " + -d + " %" : "stables") + " par rapport " + (cmp === "prec" ? "aux " + pl(P.avant.n, "jour", "jours") + " d'avant" : "au " + plage(P.avant)) + ".")(Math.round((100 * (T.actifs - T0.actifs)) / T0.actifs)) : "";
    s += '<div class="tdb-bref"><span class="tag">Bulletin du lot</span><p>' + (P.a === P.b ? "Le " + date(P.a) : "Du " + date(P.a) + " au " + date(P.b)) + ", " + nom(groupeVu) + " : <b>" + pl(T.actifs, "joueur actif", "joueurs actifs") + "</b>" + (journal ? ", <b>" + nb(T.cx) + (T.cx > 1 ? " connexions" : " connexion") + "</b>" : "") + ", <b>" + pl(T.actions, "action", "actions") + "</b> du concours" + (T.inscriptions ? ", <b>" + pl(T.inscriptions, "nouvelle fiche", "nouvelles fiches") + "</b>" : "") + "."
      + (pic && pic.n && P.n > 1 ? " Jour le plus fréquenté : <b>" + jourSem(pic.d) + " " + date(pic.d) + "</b> (" + pl(pic.n, "actif", "actifs") + ")." : "") + tendance + "</p></div>";

    // Tuiles : chacune mène à sa section.
    const sp = cle => etincelle(PJ.map(x => x[cle]), "#26076D");
    const TUI = { t1: "t-inscrits", t2: "t-connexions", t3: "t-actifs", t4: "t-actions", t5: "t-portes" };
    const tuile = (cls, go, html) => '<a class="tdb-tuile ' + cls + (ICONES.has(TUI[cls]) ? " a-ic" : "") + '" href="#tdb-s-' + go + '" data-go="' + go + '" style="--i:' + i++ + '" title="Voir le détail">' + html + (ICONES.has(TUI[cls]) ? '<span class="tdb-tic img" aria-hidden="true">' + icone(TUI[cls], "↘") + "</span>" : '<span class="tdb-go" aria-hidden="true">↘</span>') + "</a>";
    s += '<div class="tdb-tuiles">'
      + tuile("t1", "inscriptions", anneauProgres(S.liste ? inscritsFin / S.liste : 0, pc(inscritsFin, S.liste) + " %", "#ECD567") + '<div><span class="lab" style="color:#ECD567">Inscrits</span><br><b>' + inscritsFin + '</b><span style="font:800 20px Bricolage Grotesque,sans-serif"> / ' + S.liste + "</span><br><small>au " + date(P.b) + " · +" + T.inscriptions + " sur la période</small></div>")
      + tuile("t2", "freq", '<span class="lab">Connexions</span><b>' + (journal ? nb(T.cx) : "–") + "</b>" + (journal ? sp("cx") + evol(T.cx, T0 && T0.cx, P) : "<small>journal éteint</small>"))
      + tuile("t3", "concours", '<span class="lab">Joueurs actifs</span><b>' + T.actifs + "</b>" + etincelle(PJ.map(x => x.n), "#0E9F87") + evol(T.actifs, T0 && T0.actifs, P))
      + tuile("t4", "chaleur", '<span class="lab">Actions du concours</span><b>' + nb(T.actions) + "</b>" + etincelle(PJ.map(x => x.actions), "#E8702A") + evol(T.actions, T0 && T0.actions, P))
      + tuile("t5", "portes", '<span class="lab">Portes et votes</span><div class="tdb-double"><div><b>' + T.portes + "</b><br><small>portes lancées</small></div><div><b>" + T.votes + "</b><br><small>votes</small></div></div>" + evol(T.portes, T0 && T0.portes, P))
      + "</div>";

    // Repères statistiques.
    const presences = actifs.map(f => f.m.presence), cxs = actifs.map(f => f.m.cx).filter(x => x > 0);
    const notes = F.flatMap(f => f.m.notes), durees = F.flatMap(f => f.m.durees);
    const heuresC = new Array(24).fill(0); Object.values(grilleC).forEach(L => L.forEach((v, k) => { heuresC[k] += v; }));
    const pointe = heuresC.indexOf(Math.max(...heuresC));
    const parSem = [0, 1, 2, 3, 4, 5, 6].map(w => { const L = PJ.filter(x => new Date(x.d + "T12:00:00Z").getUTCDay() === w); return { w, jours: L.length, moy: L.length ? L.reduce((a, x) => a + x.n, 0) / L.length : 0, cx: L.length ? L.reduce((a, x) => a + x.cx, 0) / L.length : 0 }; });
    const top = parSem.filter(x => x.jours).sort((a, b) => b.moy - a.moy)[0];
    const QP = Object.values(portes), partMoy = moyenne(QP.map(q => q.lances / Math.max(1, inscritsFin)));
    const libresT = F.reduce((a, f) => a + somme(f.libres), 0);
    const votesFin = S.votes.filter(t => jourDe(t) <= P.b).length;
    s += sec("📐", "Repères statistiques", "Sur la période et le groupe choisis. Médiane : la valeur du milieu, moins sensible aux extrêmes que la moyenne.",
      '<div class="tdb-reps">'
      + repere("Taux d'activation", pc(actifs.length, inscritsFin) + " %", pl(actifs.length, "actif", "actifs") + " sur " + pl(inscritsFin, "inscrit", "inscrits"))
      + repere("Fidélité", pc(actifs.filter(f => f.m.presence >= 2).length, actifs.length) + " %", "des actifs venus au moins 2 jours")
      + repere("Retour le lendemain", RT.taux === null ? "–" : pc(RT.r, RT.n) + " %", RT.n ? RT.r + " sur " + pl(RT.n, "présence", "présences") + " (journée en cours exclue)" : "pas encore de lendemain terminé")
      + repere("Jours de présence", dec(moyenne(presences), 1), "par actif en moyenne · médiane " + dec(mediane(presences), 1))
      + (journal ? repere("Connexions par joueur", dec(moyenne(cxs), 1), "moyenne · médiane " + dec(mediane(cxs), 1) + " · max " + (cxs.length ? Math.max(...cxs) : 0)) : "")
      + repere("Heure de pointe", heuresC[pointe] ? pointe + " h" : "–", heuresC[pointe] ? pl(heuresC[pointe], "action", "actions") + " du concours à cette heure" : "aucune action")
      + repere("Jour le plus actif", top && top.moy ? JOURS_LONGS[top.w] : "–", top && top.moy ? dec(top.moy, 1) + " " + accord(top.moy, "joueur actif", "joueurs actifs") + " en moyenne" : "pas assez de données")
      + repere("Temps de réponse", durees.length ? dec(mediane(durees), 1) + " s" : "–", durees.length ? "médiane sur " + pl(durees.length, "réponse", "réponses") + " aux questions" : "aucune réponse sur la période")
      + repere("Note moyenne aux jeux", notes.length ? dec(moyenne(notes), 1) + "<small>/10</small>" : "–", notes.length ? "écart-type " + dec(ecartType(notes), 1) + " · " + pl(notes.length, "partie", "parties") : "aucune partie notée")
      + repere("Participation par porte", QP.length ? Math.round(100 * partMoy) + " %" : "–", QP.length ? "des inscrits, en moyenne sur " + pl(QP.length, "porte", "portes") : "aucune porte sur la période")
      + repere("Votants au palmarès", pc(votesFin, S.liste) + " %", pl(votesFin, "vote", "votes") + " sur " + pl(S.liste, "nom", "noms") + " de la liste, au " + date(P.b))
      + repere("Essais libres", nb(libresT), "joués en tout (non datés)")
      + "</div>", i++, "reperes");

    // Fréquentation.
    if (journal) {
      const SER = [{ l: "Connexions", c: "#5B3CC4", val: x => x.cx, aire: true }, { l: "Joueurs identifiés", c: "#E8702A", val: x => x.idf, fin: true }];
      s += '<div class="tdb-grille g2">'
        + sec("📈", "Connexions par jour", nb(T.cx) + " connexions sur la période" + (S.anonymes ? ", appareils sans joueur identifié compris." : ", joueurs identifiés du groupe.") + " Un jour se choisit d'un clic.", legende(SER) + courbe(PJ, SER, x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.cx, "connexion", "connexions") + "<br>" + pl(x.idf, "joueur identifié", "joueurs identifiés") + (x.anon ? "<br>" + x.anon + " sans joueur identifié" : ""), { clic: true }), i++, "freq")
        + sec("🧭", "Modules ouverts", "Joueurs-jours ayant ouvert chaque module.", anneau(MODULES.map(m => ({ l: m[1], v: mods[m[0]], c: m[2] })), Object.values(mods).reduce((a, v) => a + v, 0), "ouvertures"), i++, "modules")
        + "</div>";
      // Modules croisés avec l'appareil ou le groupe (joueurs identifiés seulement : les appareils anonymes ne disent pas quel module va avec quel appareil).
      const MA = MODULES.map(m => ({ m, t: 0, o: 0, p: 0, r: 0 }));
      F.forEach(f => Object.entries(f.cx || {}).forEach(([d, x]) => { if (!dans(d, P)) return; x[1].forEach(c => { const e = MA.find(z => z.m[0] === c); if (!e) return; if (x[2].includes("t")) e.t++; if (x[2].includes("o")) e.o++; if (f.gr === "Restreint") e.r++; else e.p++; }); }));
      ARC.forEach(x => { const e = MA.find(z => z.m[0] === "arcade"); e.t += x.t; e.o += x.o; e[x.g] += x.n; });
      if (!S.tous) modVue = modVue === "groupe" ? "app" : modVue;
      const parGr = S.tous && modVue === "groupe";
      const SR = parGr ? [["p", "Groupe principal", "#5B3CC4"], ["r", "Groupe restreint", "#0E9F87"]] : [["t", "Téléphone", "#5B3CC4"], ["o", "Ordinateur", "#E8702A"]];
      const maxMA = Math.max(1, ...MA.flatMap(e => SR.map(x => e[x[0]])));
      s += '<div class="tdb-grille g2">'
        + sec("🔀", "Modules par " + (parGr ? "groupe" : "appareil"), "Joueurs-jours (joueurs identifiés) ayant ouvert chaque module" + (parGr ? ", par groupe ; la fiche commune aux deux groupes compte au principal." : ", selon l'appareil du jour (un joueur venu sur les deux compte des deux côtés)."),
          (S.tous ? seg("data-mv", [["app", "Par appareil"], ["groupe", "Par groupe"]], modVue, "Croiser les modules") : "") + legende(SR.map(x => ({ l: x[1], c: x[2] })))
          + '<div class="tdb-gb">' + MA.map(e => '<span class="l"><i style="background:' + e.m[2] + '"></i>' + h(e.m[1]) + '</span><span class="bs">' + SR.map(x => '<span class="b"' + tip("<b>" + h(e.m[1]) + "</b><br>" + h(x[1]) + " : " + pl(e[x[0]], "joueur-jour", "joueurs-jours"), e.m[1] + ", " + x[1] + " : " + e[x[0]]) + '><i style="width:' + ((100 * e[x[0]]) / maxMA).toFixed(1) + "%;background:" + x[2] + '"></i><em>' + e[x[0]] + "</em></span>").join("") + "</span>").join("") + "</div>", i++, "modapp")
        + sec("📱", "Téléphone ou ordinateur", "Joueurs-jours par type d'appareil.", anneau([{ l: "Téléphone", v: app.t, c: "#5B3CC4" }, { l: "Ordinateur", v: app.o, c: "#E8702A" }], app.t + app.o, "joueurs-jours"), i++, "appareils")
        + "</div>";
      s += rappel(F, P, PJ, i++);
      s += centrifugeuse(F, P, PJ, i++);
    } else s += sec("📈", "Connexions et modules", "", '<p class="tdb-off">Journal des connexions éteint. Pour l\'allumer, ajouter la variable STATS_JOURNAL=1 au projet Vercel, puis redéployer.</p>', i++, "freq");

    // Activité du concours et rythme de la semaine.
    s += '<div class="tdb-grille g2">'
      + sec("🎯", "Activité du concours", "Joueurs actifs (au moins une action ou une connexion) et actions du concours, par jour. Un jour se choisit d'un clic.",
        legende([{ l: "Joueurs actifs", c: "#0E9F87" }]) + courbe(PJ, [{ l: "Joueurs actifs", c: "#0E9F87", val: x => x.n, aire: true }], x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.n, "joueur actif", "joueurs actifs") + "<br>" + pl(x.actions, "action", "actions") + (x.ins ? "<br>" + pl(x.ins, "inscription", "inscriptions") : "") + (x.votes ? "<br>" + pl(x.votes, "vote", "votes") : ""), { clic: true })
        + "<details><summary>Voir en tableau</summary><div class=\"tdb-table\"><table><thead><tr><th>Jour</th><th class=\"n\">Actifs</th><th class=\"n\">Actions</th>" + (journal ? "<th class=\"n\">Connexions</th>" : "") + "<th class=\"n\">Inscriptions</th><th class=\"n\">Votes</th></tr></thead><tbody>"
        + PJ.slice().reverse().map(x => '<tr><td><button type="button" class="tdb-lien" data-jour="' + x.d + '">' + jourSem(x.d) + " " + date(x.d) + '</button></td><td class="n">' + x.n + '</td><td class="n">' + x.actions + "</td>" + (journal ? '<td class="n">' + x.cx + "</td>" : "") + '<td class="n">' + x.ins + '</td><td class="n">' + x.votes + "</td></tr>").join("") + "</tbody></table></div></details>", i++, "concours")
      + sec("📅", "Rythme de la semaine", "Joueurs actifs en moyenne, par jour de la semaine.",
        colonnes([1, 2, 3, 4, 5, 6, 0].map(w => { const x = parSem[w]; return { l: JOURS[w].replace(".", ""), v: Math.round(x.moy * 10) / 10, txt: dec(x.moy, 1), tip: "<b>" + JOURS_LONGS[w] + "</b><br>" + dec(x.moy, 1) + " " + accord(x.moy, "actif", "actifs") + " en moyenne" + (journal ? "<br>" + dec(x.cx, 1) + " " + accord(x.cx, "connexion", "connexions") + " en moyenne" : "") + "<br>sur " + pl(x.jours, "jour", "jours") }; })), i++, "rythme")
      + "</div>";

    // Fidélité : retour le lendemain et cohortes d'inscription.
    const CO = {};
    F.forEach(f => { if (f.inscrit) { const w = lundi(jourDe(f.inscrit)); (CO[w] || (CO[w] = [])).push(f); } });
    const SEM = Object.keys(CO).sort(), NS = 5;
    const cohortes = SEM.length ? '<div class="tdb-table"><table class="tdb-coh"><thead><tr><th>Inscrits la semaine du</th><th class="n">Fiches</th>' + Array.from({ length: NS }, (_, k) => '<th class="n">S' + k + "</th>").join("") + "</tr></thead><tbody>"
      + SEM.map(w => '<tr><td>' + date(w) + '</td><td class="n">' + CO[w].length + "</td>" + Array.from({ length: NS }, (_, k) => {
        const a = ajoute(w, 7 * k), b = ajoute(a, 6);
        if (a > D.auj) return '<td class="nul" aria-label="semaine à venir"></td>';
        const n = CO[w].filter(f => [...joursDe(f)].some(d => d >= a && d <= b)).length, p = pc(n, CO[w].length), fond = teinte(p, 100);
        return '<td class="n c" style="background:' + fond + ";color:" + encre(fond) + '"' + tip("<b>Fiches de la semaine du " + date(w) + "</b><br>semaine " + k + " (" + date(a) + "–" + date(b) + ")" + (b >= D.auj ? ", en cours" : "") + "<br>" + n + " sur " + CO[w].length + " présentes (" + p + " %)", "Semaine du " + date(w) + ", S" + k + " : " + p + " %") + ">" + p + " %" + (b >= D.auj ? "*" : "") + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table></div>" : '<p class="tdb-vide">Aucune fiche pour l\'instant.</p>';
    s += '<div class="tdb-grille g2b">'
      + sec("🔁", "Retour le lendemain", (RT.taux === null ? "Pas encore de lendemain terminé sur la période." : pc(RT.r, RT.n) + " % des présences d'un jour suivies d'une présence le lendemain (" + RT.r + " sur " + RT.n + ").") + " La journée en cours ne compte pas comme lendemain.",
        RT.L.length ? legende([{ l: "Part des présents revenus le lendemain", c: "#2F7FD0" }]) + courbe(RT.L, [{ l: "Retour", c: "#2F7FD0", val: x => (x.n ? (100 * x.r) / x.n : 0), aire: true }], x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + (x.n ? x.r + " sur " + pl(x.n, "présent", "présents") + " revenus le " + date(ajoute(x.d, 1)) + " (" + pc(x.r, x.n) + " %)" : "personne ce jour-là"), { max: 100, suffixe: " %", clic: true }) : '<p class="tdb-vide">Rien à montrer pour l\'instant.</p>', i++, "retour")
      + sec("🧫", "Cohortes d'inscription", "Part des fiches de chaque semaine d'inscription présentes au moins un jour, semaine après semaine (S0 : semaine de l'inscription, du lundi au dimanche ; * semaine en cours). Toutes dates, groupe choisi.", cohortes, i++, "cohortes")
      + "</div>";

    // Engagement et podium.
    const tranches = [["0", 0, 0], ["1", 1, 1], ["2", 2, 2], ["3", 3, 3], ["4-5", 4, 5], ["6-9", 6, 9], ["10+", 10, 1e9]];
    s += '<div class="tdb-grille g2b">'
      + sec("📊", "Assiduité", "Inscrits selon leur nombre de jours de présence sur la période.",
        colonnes(tranches.map(t => { const n = inscrits.filter(f => f.m.presence >= t[1] && f.m.presence <= t[2]).length; return { l: t[0] + " j", v: n, tip: "<b>" + t[0] + " jour" + (t[0] === "0" || t[0] === "1" ? "" : "s") + "</b><br>" + pl(n, "joueur", "joueurs") + " (" + pc(n, inscrits.length) + " %)" }; })), i++, "assiduite")
      + podium(F, journal, i++)
      + "</div>";

    // Comparaison de deux périodes.
    let compar;
    if (!P.avant) compar = '<p class="tdb-vide">' + (periode === "tout" && cmp !== "perso" ? "Choisissez une période (7 derniers jours, décembre, période choisie…) ou « Comparer à : une période choisie » dans la barre des filtres." : cmp === "aucune" ? "Comparaison désactivée : choisissez un point de comparaison dans « Comparer à »." : "Choisissez les deux dates de comparaison dans la barre des filtres.") + "</p>";
    else {
      const parJ = Q => somme(Q === P ? T.parJour : T0.parJour) / Q.n;
      const M = [["Joueurs actifs", T.actifs, T0.actifs, 0], ["Actifs par jour, en moyenne", parJ(P), parJ(P.avant), 1], journal && ["Connexions", T.cx, T0.cx, 0], ["Actions du concours", T.actions, T0.actions, 0], ["Portes lancées", T.portes, T0.portes, 0], ["Nouvelles fiches", T.inscriptions, T0.inscriptions, 0], ["Votes", T.votes, T0.votes, 0],
        ["Retour le lendemain (%)", T.retour === null ? null : 100 * T.retour, T0.retour === null ? null : 100 * T0.retour, 0], ["Note moyenne aux jeux (/10)", moyenne(T.notes), moyenne(T0.notes), 1], ["Temps de réponse médian (s)", mediane(T.durees), mediane(T0.durees), 1]].filter(Boolean);
      const barre = (v, max, c) => '<span class="mb"><i style="width:' + (v === null ? 0 : ((100 * v) / Math.max(max, 1e-9)).toFixed(1)) + "%;background:" + c + '"></i></span>';
      const nC = Math.min(P.n, P.avant.n), LC = Array.from({ length: nC }, (_, k) => { const da = ajoute(P.a, k), db = ajoute(P.avant.a, k); return { d: da, k, da, db, a: T.parJour[da] || 0, b: T0.parJour[db] || 0 }; });
      compar = '<div class="tdb-table"><table class="tdb-cmpt"><thead><tr><th>Mesure</th><th class="n"><span class="pt a"></span>' + plage(P) + '</th><th class="n"><span class="pt b"></span>' + plage(P.avant) + '</th><th class="n">Écart</th></tr></thead><tbody>'
        + M.map(x => { const max = Math.max(x[1] || 0, x[2] || 0); return "<tr><td>" + h(x[0]) + '</td><td class="n">' + dec(x[1], x[3]) + barre(x[1], max, "#5B3CC4") + '</td><td class="n">' + dec(x[2], x[3]) + barre(x[2], max, "#E8702A") + '</td><td class="n">' + ecartTxt(x[1], x[2]) + "</td></tr>"; }).join("") + "</tbody></table></div>"
        + (nC > 1 ? '<h4 class="tdb-h4">Joueurs actifs, jour après jour</h4>' + legende([{ l: plage(P), c: "#5B3CC4" }, { l: plage(P.avant), c: "#E8702A" }]) + courbe(LC, [{ l: "A", c: "#5B3CC4", val: x => x.a, aire: true }, { l: "B", c: "#E8702A", val: x => x.b, fin: true, tirets: true }], x => "J" + (x.k + 1), x => "<b>Jour " + (x.k + 1) + "</b><br>" + jourSem(x.da) + " " + date(x.da) + " : " + pl(x.a, "actif", "actifs") + "<br>" + jourSem(x.db) + " " + date(x.db) + " : " + pl(x.b, "actif", "actifs")) + (P.n !== P.avant.n ? '<p class="tdb-note">Durées différentes : les ' + pl(nC, "premier jour", "premiers jours") + " sont superposés.</p>" : "") : "");
    }
    s += sec("⚖️", "Comparaison de deux périodes", P.avant ? "Période choisie (violet) et période de comparaison (orange), même groupe. Les deux périodes se règlent dans la barre des filtres." : "", compar, i++, "comparaison");

    // Corrélations : deux mesures au choix, un point par joueur inscrit.
    const choix = Object.keys(AXES).filter(k => journal || k !== "cx");
    const pts = inscrits.map(f => ({ k: f.k, nom: f.nom, x: AXES[axeX][1](f), y: AXES[axeY][1](f) })).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    const X = pts.map(p => p.x), Y = pts.map(p => p.y), r = pearson(X, Y), rs = pts.length >= 3 ? pearson(rangs(X), rangs(Y)) : null;
    const sel = (id, v, lab) => '<label class="tdb-per">' + lab + ' <select id="' + id + '">' + choix.map(k => '<option value="' + k + '"' + (k === v ? " selected" : "") + ">" + AXES[k][0] + "</option>").join("") + "</select></label>";
    s += sec("🔬", "Corrélations", "Deux mesures au choix, sur la période ; un point par joueur inscrit (cliquable). Tirets : droite des moindres carrés.",
      '<div class="tdb-outils">' + sel("tdbAx", axeX, "Horizontal") + '<button type="button" class="tdb-btn disc petit inv" data-a="inverser" title="Inverser les axes" aria-label="Inverser les axes">⇄</button>' + sel("tdbAy", axeY, "Vertical") + "</div>"
      + (axeX === axeY ? '<p class="tdb-vide">Choisissez deux mesures différentes.</p>' : '<div class="tdb-nuage-b">' + nuage(pts, AXES[axeX][0], AXES[axeY][0]) + "</div>"
        + '<div class="tdb-reps r3">' + repere("Joueurs", pts.length, "avec les deux mesures")
        + repere("Pearson r", r === null ? "–" : dec(r, 2), r === null ? "pas calculable (moins de 3 joueurs ou valeurs constantes)" : "liaison linéaire " + force(r) + (pDeR(r, pts.length) !== null ? " · " + fp(pDeR(r, pts.length)) : ""))
        + repere("Spearman ρ", rs === null ? "–" : dec(rs, 2), rs === null ? "pas calculable" : "liaison de rang " + force(rs) + (pDeR(rs, pts.length) !== null ? " · " + fp(pDeR(rs, pts.length)) : "")) + "</div>"
        + '<p class="tdb-note">Une corrélation ne dit rien de la cause. En dessous d\'une dizaine de joueurs, ne rien conclure. Force : |r| < 0,1 négligeable, < 0,3 faible, < 0,5 modérée, au-delà forte (repères de Cohen, 1988). p : test t de nullité du coefficient (ddl n − 2) ; approximatif pour Spearman, les comptages et les petits effectifs.</p>'), i++, "correlation");

    // Carte de chaleur.
    const GJ = journal ? Object.fromEntries(JA.filter(x => dans(x.d, P)).map(x => [x.d, x.hs])) : null;
    if (!source || (source === "connexions" && !GJ)) source = GJ && Object.keys(GJ).length ? "connexions" : "concours";
    const GC = Object.fromEntries(jours.map(d => [d, grilleC[d] || new Array(24).fill(0)]));
    s += sec("🔥", "Quand vient-on ?", (source === "connexions" ? "Appareils connectés à chaque heure (une fois par heure et par jour), sans nom, heure de Paris, tous groupes confondus" + (avecMoi || !aMoi() ? "." : " ; vos propres connexions y restent (compteur sans nom).") : "Actions du concours du groupe par heure (lancements, réponses, tentatives, enquête), sans nom, heure de Paris.") + " Un jour se choisit d'un clic sur sa date.",
      (GJ ? seg("data-src", [["connexions", "Connexions"], ["concours", "Concours"]], source, "Source") : "")
      + chaleur(source === "connexions" ? GJ : GC, source === "connexions" ? "présences" : "actions"), i++, "chaleur");

    // Inscriptions cumulées et jeux.
    let cumul = F.filter(f => f.inscrit && jourDe(f.inscrit) < P.a).length;
    const C = PJ.map(x => ({ d: x.d, n: (cumul += x.ins), i: x.ins, obj: S.liste }));
    s += '<div class="tdb-grille g2b">'
      + sec("🧪", "Inscriptions", inscritsFin + " sur " + S.liste + " noms de la liste au " + date(P.b) + (S.liste - inscritsFin > 0 ? " ; encore " + (S.liste - inscritsFin) + ' à convaincre (<button type="button" class="tdb-lien" data-go="attente">voir les noms</button>).' : " ; lot complet."),
        legende([{ l: "Fiches créées (cumul)", c: "#0E9F87" }, { l: "Objectif : " + S.liste, c: "#C9A24B" }]) + courbe(C, [{ l: "Fiches", c: "#0E9F87", val: x => x.n, aire: true }, { l: "Objectif", c: "#C9A24B", val: x => x.obj, fin: true, tirets: true }], x => court(x.d), x => "<b>" + date(x.d) + "</b><br>" + pl(x.n, "fiche", "fiches") + " au total" + (x.i ? "<br>+" + x.i + " ce jour-là" : "")), i++, "inscriptions")
      + sec("🎮", "Jeux : note moyenne", "Meilleure note de chaque joueur (sur 10), portes de jeu lancées sur la période. Une porte s'ouvre d'un clic.",
        (QP.filter(q => q.notes.length).length ? barresH(QP.filter(q => q.notes.length).sort((a, b) => a.n - b.n).map(q => ({ porte: q.n, l: "Porte " + q.n + " · " + TYPES[q.type], v: moyenne(q.notes), txt: dec(moyenne(q.notes), 1) + "/10 · " + q.notes.length + " j.", tip: "<b>Porte " + q.n + "</b><br>moyenne " + dec(moyenne(q.notes), 1) + "/10, médiane " + dec(mediane(q.notes), 1) + "<br>" + pl(q.notes.length, "joueur", "joueurs") + (q.libres ? "<br>" + pl(q.libres, "essai libre", "essais libres") : "") })), 10) : '<p class="tdb-vide">Aucune partie notée sur la période.</p>'), i++, "jeux")
      + "</div>";

    // Portes et brigades.
    s += '<div class="tdb-grille' + (S.brigades ? " g3" : "") + '">'
      + sec("🚪", "Les 25 portes", "Part des " + pl(inscritsFin, "inscrit", "inscrits") + " ayant lancé chaque porte sur la période ; liseré vert : gouttes du sapin déclarées (non datées). Une porte s'ouvre d'un clic.",
        '<div class="tdb-cal">' + Array.from({ length: 25 }, (_, k) => {
          const n = k + 1, q = portes[n], f = q ? pc(q.lances, inscritsFin) : 0, fond = q ? teinte(f, 100) : "";
          const g = F.filter(x => (x.gouttes || []).includes(n)).length, gp = pc(g, inscritsFin);
          const info = "<b>Porte " + n + (q ? " · " + TYPES[q.type] : "") + "</b><br>" + (q ? pl(q.lances, "joueur", "joueurs") + " (" + f + " %)" + (q.notes.length ? "<br>note moyenne " + dec(moyenne(q.notes), 1) + "/10" : "") + (q.durees.length ? "<br>réponse médiane " + dec(mediane(q.durees), 1) + " s" : "") + (q.libres ? "<br>" + pl(q.libres, "essai libre", "essais libres") : "") : "pas lancée sur la période") + "<br>Goutte : " + g + " (" + gp + " %)" + "<br><i>Cliquer : détail de la porte</i>";
          return '<div data-porte="' + n + '" class="clic' + (q || g ? "" : " vide") + '"' + (q || g ? ' style="background:' + (fond || "#FAF7F0") + ";color:" + encre(fond) + '"' : "") + tip(info, info.replace(/<[^>]+>/g, " ")) + "><b>" + n + "</b>" + (q ? "<small>" + f + " %</small>" : "<small>&nbsp;</small>") + '<span class="t">' + (q ? TYPES[q.type] : "") + "</span>" + (gp ? '<i class="gt" style="width:' + gp + '%"></i>' : "") + "</div>";
        }).join("") + "</div>", i++, "portes")
      + (S.brigades ? brigades(F, i++) : "")
      + "</div>";

    // Pharmadoku et blind test (demande du pharmacien, 21 décembre).
    s += pharmadoku(F, P, inscritsFin, i++) + blind(F, P, inscritsFin, i++);
    if (arcade) s += sectionArcade(P, i++);

    // Joueurs (nominatif) : recherche, brigade, actifs seulement, tri ; une ligne ouvre la fiche du joueur.
    const cles = { presence: "jours de présence", connexions: "connexions", actions: "actions", portes: "portes", note: "note moyenne", pharmadoku: "grilles de Pharmadoku justes", blind: "airs reconnus au blind test", derniere: "dernière activité", nom: "nom" };
    if (!journal && tri === "connexions") tri = "presence";
    if (!cles[tri]) tri = "presence";
    const val = (f, k) => (k === "connexions" ? f.m.cx : k === "actions" ? f.m.actions : k === "portes" ? f.m.portes : k === "pharmadoku" ? f.m.ctJ : k === "blind" ? f.m.btJ : k === "note" ? (moyenne(f.m.notes) || 0) : k === "presence" ? f.m.presence : k === "derniere" ? f.derniere : f.nom);
    const L = F.slice().sort((a, b) => (tri === "nom" ? a.nom.localeCompare(b.nom, "fr") : tri === "derniere" ? String(b.derniere).localeCompare(String(a.derniere)) : val(b, tri) - val(a, tri)) || a.nom.localeCompare(b.nom, "fr"));
    lignesCsv = new Map(L.map(f => [f.k, [f.nom, f.pseudo, f.gr, f.b === null || f.b === undefined ? "" : "Brigade " + (f.b + 1), f.inscrit ? jourDe(f.inscrit) : "", f.m.cx, f.m.joursCx, f.m.presence, f.m.actions, f.m.portes, dec(moyenne(f.m.notes), 1), dec(mediane(f.m.durees), 1), (f.gouttes || []).length, somme(f.libres), f.m.ctD, f.m.ctJ, f.m.btA, f.m.btJ, f.derniere]]));
    s += sec("👥", "Joueurs", "Sur la période (" + plage(P) + "), classés par " + cles[tri] + ". Un clic sur une ligne ouvre la fiche du joueur. Gouttes et essais libres : totaux non datés. Données nominatives : à ne pas diffuser.",
      '<div class="tdb-outils"><input type="search" id="tdbCherche" class="tdb-cherche" placeholder="Nom ou pseudo" value="' + h(cherche) + '" aria-label="Chercher un joueur par nom ou pseudo">'
      + (S.brigades ? '<select id="tdbBrig" aria-label="Brigade"><option value="">Toutes les brigades</option>' + [0, 1, 2, 3, 4].map(b => '<option value="' + b + '"' + (String(b) === brigF ? " selected" : "") + ">Brigade " + (b + 1) + "</option>").join("") + "</select>" : "")
      + '<label class="tdb-case"><input type="checkbox" id="tdbActifs"' + (actifsSeul ? " checked" : "") + "> actifs seulement</label>"
      + '<label for="tdbTri">Trier par</label><select id="tdbTri">' + Object.keys(cles).filter(k => journal || k !== "connexions").map(k => '<option value="' + k + '"' + (k === tri ? " selected" : "") + ">" + cles[k] + "</option>").join("") + "</select>"
      + '<span class="tdb-compte" aria-live="polite"></span><button class="tdb-btn disc petit" type="button" data-a="csv" title="Fichier nominatif des lignes affichées : à garder pour vous">Exporter (CSV)</button></div>'
      + '<div class="tdb-table"><table class="tdb-joueurs"><thead><tr><th>#</th><th>Joueur</th>' + (S.tous ? "<th>Groupe</th>" : "") + (S.brigades ? "<th>Brigade</th>" : "") + "<th>Inscrit le</th>" + (journal ? '<th class="n">Connexions</th>' : "") + '<th class="n">Jours de présence</th><th class="n">Actions</th><th class="n">Portes</th><th class="n">Note moy.</th><th class="n">Réponse méd.</th><th class="n">Gouttes</th><th class="n">Essais libres</th><th class="n" title="Grilles justes sur déposées">Pharmadoku</th><th class="n" title="Airs reconnus sur joués">Blind test</th><th>Dernière activité</th></tr></thead><tbody>'
      + L.map((f, k) => '<tr class="lien' + (f.m.presence ? "" : " inactif") + '" data-k="' + h(f.k) + '" data-q="' + h(simple(f.nom + " " + f.pseudo)) + '" data-b="' + (Number.isInteger(f.b) ? f.b : "") + '" data-act="' + (f.m.presence ? 1 : 0) + '"><td>' + (k + 1) + '</td><td><span class="mini">' + meeple(f) + '</span><span class="qui"><button type="button" class="tdb-nom" data-fiche="' + h(f.k) + '">' + h(f.nom) + "</button>" + (f.liste ? "" : ' <small title="Fiche hors liste">(hors liste)</small>') + (f.pseudo && f.pseudo !== f.nom ? "<small>" + h(f.pseudo) + "</small>" : "") + "</span></td>" + (S.tous ? "<td>" + h(f.gr) + "</td>" : "") + (S.brigades ? "<td>" + (Number.isInteger(f.b) ? '<span class="tdb-bp" style="background:' + BRIG[f.b] + '"></span>Brigade ' + (f.b + 1) : "–") + "</td>" : "") + "<td>" + (f.inscrit ? date(jourDe(f.inscrit)) : "") + "</td>"
        + (journal ? '<td class="n">' + f.m.cx + "</td>" : "") + '<td class="n">' + f.m.presence + '</td><td class="n">' + f.m.actions + '</td><td class="n">' + f.m.portes + '</td><td class="n">' + dec(moyenne(f.m.notes), 1) + '</td><td class="n">' + (f.m.durees.length ? dec(mediane(f.m.durees), 1) + " s" : "–") + '</td><td class="n">' + (f.gouttes || []).length + '</td><td class="n">' + somme(f.libres) + '</td><td class="n">' + (f.m.ctD ? f.m.ctJ + "/" + f.m.ctD : "–") + '</td><td class="n">' + (f.m.btA ? f.m.btJ + "/" + f.m.btA : "–") + "</td><td>" + (f.derniere ? date(f.derniere) : "jamais") + "</td></tr>").join("")
      + "</tbody></table></div>", i++, "joueurs");

    if (S.nonInscrits.length) s += sec("📋", "Pas encore inscrits", pl(S.nonInscrits.length, "nom de la liste", "noms de la liste") + " sans fiche (" + nom(groupeVu) + ").", '<ul class="tdb-puces">' + S.nonInscrits.map(n => "<li>" + h(n) + "</li>").join("") + "</ul>", i++, "attente");

    // Sommaire : une pastille par section, puis tout replier ou tout déplier.
    s = s.replace("%%SOMMAIRE%%", '<nav class="tdb-somm" aria-label="Sommaire du tableau">' + SOMM.map(x => '<a href="#tdb-s-' + x[0] + '" data-go="' + x[0] + '"><i aria-hidden="true"' + avecIcone(x[0]) + ">" + x[1] + "</i>" + h(x[2]) + "</a>").join("")
      + '<span class="tdb-somm-a"><button type="button" data-a="replier">Tout replier</button><button type="button" data-a="deplier">Tout déplier</button></span></nav>');

    vue = { F, P, D, journal, S, debut };
    const c = corps();
    c.classList.toggle("tdb-anim", Boolean(anim));
    c.innerHTML = s;
    const brancher = (id, ev, f) => { const x = racine.querySelector("#" + id); if (x) x.addEventListener(ev, () => f(x)); };
    const refaire = () => { garderPrefs(); garderPlace(() => rendu(false)); };
    brancher("tdbArc", "change", x => { arcB = x.value; refaire(); });
    brancher("tdbTri", "change", x => { tri = x.value; refaire(); });
    brancher("tdbPer", "change", x => { periode = x.value; if (periode === "perso" && !du) { du = P.a; au = P.b; } refaire(); });
    brancher("tdbCmp", "change", x => { cmp = x.value; if (cmp === "perso" && !cdu) { const Q = P.avant || { a: ajoute(P.a, -P.n), b: ajoute(P.a, -1) }; cdu = Q.a; cau = Q.b; } refaire(); });
    [["tdbDu", v => { du = v; }], ["tdbAu", v => { au = v; }], ["tdbCdu", v => { cdu = v; }], ["tdbCau", v => { cau = v; }]].forEach(([id, f]) => brancher(id, "change", x => { if (ISO.test(x.value)) { f(x.value); refaire(); } }));
    brancher("tdbAx", "change", x => { axeX = x.value; refaire(); });
    brancher("tdbAy", "change", x => { axeY = x.value; refaire(); });
    brancher("tdbCherche", "input", x => { cherche = x.value; filtrerTable(); });
    brancher("tdbBrig", "change", x => { brigF = x.value; filtrerTable(); });
    brancher("tdbActifs", "change", x => { actifsSeul = x.checked; filtrerTable(); });
    brancher("tdbMoi", "change", x => { avecMoi = x.checked; refaire(); });
    racine.querySelectorAll("[data-gr]").forEach(b => b.addEventListener("click", () => { groupeVu = b.getAttribute("data-gr"); refaire(); }));
    racine.querySelectorAll("[data-src]").forEach(b => b.addEventListener("click", () => { source = b.getAttribute("data-src"); refaire(); }));
    racine.querySelectorAll("[data-mv]").forEach(b => b.addEventListener("click", () => { modVue = b.getAttribute("data-mv"); refaire(); }));
    racine.querySelector(".tdb-sous").textContent = "Fréquentation du site · " + nom(groupeVu) + " · " + (P.a === P.b ? date(P.a) : "du " + date(P.a) + " au " + date(P.b));
    csvNom = "tableau-de-bord-" + groupeVu + "-" + P.a + "-" + P.b + ".csv";
    filtrerTable();
    dessinerMeeples();
    remplirSections();
  }
  const garderPlace = f => { const y = racine.scrollTop; f(); racine.scrollTop = y; };
  function filtrerTable() {
    if (!racine) return;
    const q = simple(cherche).trim();
    let n = 0;
    racine.querySelectorAll(".tdb-joueurs tbody tr").forEach(tr => {
      const ok = (!q || tr.dataset.q.includes(q)) && (brigF === "" || tr.dataset.b === brigF) && (!actifsSeul || tr.dataset.act === "1");
      tr.hidden = !ok;
      if (ok) n++;
    });
    const c = racine.querySelector(".tdb-compte");
    if (c) c.textContent = pl(n, "joueur affiché", "joueurs affichés");
  }
  // Export des lignes affichées du tableau des joueurs (fichier nominatif, enregistré sur l'appareil seulement).
  let lignesCsv = new Map(), csvNom = "tableau-de-bord.csv";
  function exporter() {
    const tete = ["Joueur", "Pseudo", "Groupe", "Brigade", "Inscrit le", "Connexions", "Jours connectés", "Jours de présence", "Actions", "Portes", "Note moyenne", "Réponse médiane (s)", "Gouttes", "Essais libres", "Pharmadoku : grilles déposées", "Pharmadoku : grilles justes", "Blind test : airs joués", "Blind test : airs reconnus", "Dernière activité"];
    const L = [...racine.querySelectorAll(".tdb-joueurs tbody tr")].filter(tr => !tr.hidden).map(tr => lignesCsv.get(tr.dataset.k)).filter(Boolean);
    const cel = v => { const t = String(v == null ? "" : v); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const txt = "﻿" + [tete].concat(L).map(R => R.map(cel).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = csvNom; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // Pharmadoku : par séance, les joueurs qui ont déposé au moins une grille sur la période, et par grille les justes sur les déposées.
  const seance = n => n + (n === 1 ? "er" : "") + " déc.";
  const enP = (x, P) => Boolean(x && x[0] && dans(jourDe(x[0]), P));
  function pharmadoku(F, P, ins, i) {
    const E = (donnees.epreuves || {}).casse || [], J = [...new Set(E.map(x => x[1]))].sort((a, b) => a - b);
    if (!J.length) return "";
    const L = J.map(n => {
      const ids = E.filter(x => x[1] === n).map(x => x[0]), Q = F.filter(f => ids.some(id => enP((f.ct || {})[id], P)));
      return { n, nj: Q.length, finies: Q.filter(f => ids.every(id => (f.ct || {})[id])).length, sans: Q.filter(f => ids.every(id => (f.ct || {})[id] && f.ct[id][1])).length,
        G: ids.map(id => { const D = F.map(f => (f.ct || {})[id]).filter(x => enP(x, P)); return [D.filter(x => x[1]).length, D.length]; }) };
    });
    const tot = L.reduce((t, x) => t + x.G.reduce((a, g) => a + g[1], 0), 0), justes = L.reduce((t, x) => t + x.G.reduce((a, g) => a + g[0], 0), 0), nG = Math.max(...L.map(x => x.G.length));
    if (!tot) return sec("🔍", "Pharmadoku", "", '<p class="tdb-vide">Aucune grille déposée sur la période.</p>', i, "pharmadoku");
    return sec("🔍", "Pharmadoku", pl(tot, "grille déposée", "grilles déposées") + " sur la période, dont " + justes + " justes (" + pc(justes, tot) + " %). Joueurs : au moins une grille déposée sur la période, part des " + pl(ins, "inscrit", "inscrits") + ". Séries finies et sans faute : parmi ces joueurs, toutes dates. Par grille : justes sur déposées.",
      barresH(L.map(x => ({ l: "Séance du " + seance(x.n), v: pc(x.nj, ins), txt: x.nj + " j. · " + pc(x.nj, ins) + " %", c: "#6B8E23" })), 100)
      + '<div class="tdb-table"><table><thead><tr><th>Séance</th><th class="n">Joueurs</th><th class="n">Séries finies</th><th class="n">Sans faute</th>' + Array.from({ length: nG }, (_, k) => '<th class="n">Grille ' + (k + 1) + "</th>").join("") + "</tr></thead><tbody>"
      + L.map(x => "<tr" + (x.nj ? "" : ' class="inactif"') + "><td>" + seance(x.n) + '</td><td class="n">' + x.nj + '</td><td class="n">' + x.finies + '</td><td class="n">' + x.sans + "</td>" + Array.from({ length: nG }, (_, k) => '<td class="n">' + (x.G[k] ? (x.G[k][1] ? x.G[k][0] + "/" + x.G[k][1] + " · " + pc(x.G[k][0], x.G[k][1]) + " %" : "–") : "") + "</td>").join("") + "</tr>").join("")
      + "</tbody></table></div>", i, "pharmadoku");
  }
  // Blind test : par séance, les joueurs qui l'ont lancée sur la période ; airs scellés, reconnus, paliers de vitesse, temps de réponse.
  function blind(F, P, ins, i) {
    const E = (donnees.epreuves || {}).blind || [];
    if (!E.length) return "";
    const L = E.map(([n, nb, max]) => {
      const Q = F.map(f => (f.bt || {})[n]).filter(x => enP(x, P)), fin = Q.filter(x => x[1] >= x[2]), som = k => Q.reduce((t, x) => t + k(x), 0);
      return { n, nb, max, nj: Q.length, fin: fin.length, airs: som(x => x[1]), ok: som(x => x[3]), pal: [0, 1, 2].map(k => som(x => x[4][k])), vide: som(x => x[8]), T: Q.flatMap(x => x[7]), moy: fin.length ? moyenne(fin.map(x => x[3])) : null, pts: fin.length ? moyenne(fin.map(x => x[5])) : null };
    });
    const airs = L.reduce((t, x) => t + x.airs, 0), ok = L.reduce((t, x) => t + x.ok, 0);
    if (!L.some(x => x.nj)) return sec("🎵", "Blind test", "", '<p class="tdb-vide">Aucune séance lancée sur la période.</p>', i, "blind");
    return sec("🎵", "Blind test", pl(airs, "air joué", "airs joués") + " dans les séances lancées sur la période, dont " + ok + " reconnus (" + pc(ok, airs) + " %). Joueurs : séance lancée sur la période, part des " + pl(ins, "inscrit", "inscrits") + ". Paliers : bonnes réponses à 3, 2 et 1 point selon la vitesse. Moyennes : séries finies seulement.",
      barresH(L.map(x => ({ l: "Séance du " + seance(x.n), v: pc(x.nj, ins), txt: x.nj + " j. · " + pc(x.nj, ins) + " %", c: "#C8402F" })), 100)
      + '<div class="tdb-table"><table><thead><tr><th>Séance</th><th class="n">Joueurs</th><th class="n">Séries finies</th><th class="n">Airs reconnus</th><th class="n">Moyenne par série</th><th class="n">3 pts</th><th class="n">2 pts</th><th class="n">1 pt</th><th class="n">Faux</th><th class="n">Sans réponse</th><th class="n">Réponse méd.</th><th class="n">Points moyens</th></tr></thead><tbody>'
      + L.map(x => "<tr" + (x.nj ? "" : ' class="inactif"') + "><td>" + seance(x.n) + '</td><td class="n">' + x.nj + '</td><td class="n">' + x.fin + '</td><td class="n">' + (x.airs ? x.ok + "/" + x.airs + " · " + pc(x.ok, x.airs) + " %" : "–") + '</td><td class="n">' + (x.moy === null ? "–" : dec(x.moy, 1) + "/" + x.nb) + '</td><td class="n">' + x.pal[0] + '</td><td class="n">' + x.pal[1] + '</td><td class="n">' + x.pal[2] + '</td><td class="n">' + (x.airs - x.ok - x.vide) + '</td><td class="n">' + x.vide + '</td><td class="n">' + (x.T.length ? dec(mediane(x.T), 1) + " s" : "–") + '</td><td class="n">' + (x.pts === null ? "–" : dec(x.pts, 1) + "/" + x.max) + "</td></tr>").join("")
      + "</tbody></table></div>", i, "blind");
  }

  // Brigades (groupe principal) : membres, actifs et portes de la période ; un clic filtre le tableau des joueurs.
  function brigades(F, i) {
    const B = [0, 1, 2, 3, 4].map(b => { const M = F.filter(f => f.b === b); return { b, membres: M.length, actifs: M.filter(f => f.m.presence).length, portes: M.reduce((a, f) => a + f.m.portes, 0), actions: M.reduce((a, f) => a + f.m.actions, 0) }; });
    const maxB = Math.max(1, ...B.map(b => b.membres));
    return sec("🛡️", "Brigades", "Membres, actifs et portes lancées par membre sur la période. Un clic montre ses joueurs.",
      '<div class="tdb-brig">' + B.map(b => '<button type="button" class="tdb-b" data-brig="' + b.b + '" title="Voir les joueurs de la brigade ' + (b.b + 1) + '"><span class="ec" style="background:' + BRIG[b.b] + '">' + (b.b + 1) + "</span><span><b>Brigade " + (b.b + 1) + '</b> <span class="ch">' + pl(b.membres, "membre", "membres") + " · " + pl(b.actifs, "actif", "actifs") + "</span>"
        + '<span class="jauge" title="' + pl(b.actifs, "actif", "actifs") + " sur " + b.membres + ", " + pl(b.actions, "action", "actions") + '"><i style="width:' + pc(b.actifs, maxB) + "%;background:" + BRIG[b.b] + '"></i></span></span><span class="pt"><b>' + (b.membres ? dec(b.portes / b.membres, 1) : "0") + "</b>portes / membre</span></button>").join("") + "</div>", i, "brigades");
  }

  // Podium : les trois premiers de la période par connexions (journal), sinon par jours de présence.
  function podium(F, journal, i) {
    const parC = journal && F.some(f => f.m.cx);
    const v = f => (parC ? f.m.cx : f.m.presence);
    const T = F.filter(f => v(f) > 0).sort((a, b) => v(b) - v(a) || b.m.actions - a.m.actions).slice(0, 3);
    const unite = parC ? ["connexion", "connexions"] : ["jour de présence", "jours de présence"];
    if (!T.length) return sec("🏆", "Podium des plus assidus", "", '<p class="tdb-vide">Personne sur le podium pour cette période.</p>', i, "podium");
    const place = [T[1], T[0], T[2]], rang = [2, 1, 3];
    return sec("🏆", "Podium des plus assidus", "Classés par " + unite[1] + " sur la période. Nominatif : à ne pas diffuser.",
      '<div class="tdb-podium">' + place.map((j, k) => (j ? '<div class="tdb-marche p' + rang[k] + '" style="--k:' + (3 - rang[k]) + '"><button type="button" class="mp" data-fiche="' + h(j.k) + '" aria-label="Fiche de ' + h(j.nom) + '">' + meeple(j) + '</button><button type="button" class="nom tdb-lien" data-fiche="' + h(j.k) + '">' + h(j.pseudo || j.nom) + '</button><div class="val">' + pl(v(j), unite[0], unite[1]) + '</div><div class="bloc">' + rang[k] + "</div></div>" : "<div></div>")).join("") + '</div><div class="tdb-sol"></div>', i, "podium");
  }

  /* ---------- Fiches détaillées (joueur, porte), par-dessus le tableau ---------- */
  let pan = null, retourFocus = null;
  function panneau(html, label) {
    if (!pan) retourFocus = document.activeElement;
    if (pan) pan.remove();
    pan = document.createElement("div");
    pan.className = "tdb-pan"; pan.setAttribute("role", "dialog"); pan.setAttribute("aria-modal", "true"); pan.setAttribute("aria-label", label);
    pan.innerHTML = '<div class="tdb-pan-b">' + html + "</div>";
    pan.addEventListener("scroll", cacher, { passive: true });
    racine.appendChild(pan);
    cacher();
    dessinerMeeples();
    const x = pan.querySelector(".tdb-pan-x");
    if (x) x.focus();
  }
  function fermerPanneau() {
    if (!pan) return;
    pan.remove(); pan = null; cacher();
    if (retourFocus && retourFocus.isConnected) { try { retourFocus.focus({ preventScroll: true }); } catch (e) {} }
    retourFocus = null;
  }
  const lignesVisibles = () => [...racine.querySelectorAll(".tdb-joueurs tbody tr")].filter(tr => !tr.hidden).map(tr => tr.dataset.k);
  function ouvrirFiche(k) {
    if (!vue) return;
    const f = vue.F.find(x => x.k === k);
    if (!f) return;
    const { P, D, journal } = vue, m = f.m, ordre = lignesVisibles(), idx = ordre.indexOf(k);
    const prec = idx > 0 ? ordre[idx - 1] : null, suiv = idx >= 0 && idx < ordre.length - 1 ? ordre[idx + 1] : null;
    const ins = vue.F.filter(x => x.inscrit), rang = 1 + ins.filter(x => x.m.presence > m.presence).length;
    // Calendrier de présence : une case par jour, du lundi de la première semaine à aujourd'hui ; intensité : actions + connexions.
    const A = {};
    for (const [kk, v] of Object.entries(f.ah || {})) { const d = kk.slice(0, 10); A[d] = (A[d] || 0) + v; }
    const intens = d => (A[d] || 0) + ((f.cx || {})[d] ? f.cx[d][0] : 0), d0 = lundi(vue.debut < P.a ? vue.debut : P.a);
    let maxI = 1;
    for (let d = d0; d <= D.auj; d = ajoute(d, 1)) maxI = Math.max(maxI, intens(d));
    let cal = '<div class="tdb-jcal" role="group" aria-label="Calendrier de présence">' + ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map(x => '<span class="hd">' + x + "</span>").join("");
    for (let d = d0; d <= ajoute(lundi(D.auj), 6); d = ajoute(d, 1)) {
      if (d > D.auj) { cal += '<span class="j fut"></span>'; continue; }
      const v = intens(d), x = (f.cx || {})[d], fond = v ? teinte(v, maxI) : "#FAF7F0";
      const info = "<b>" + jourSem(d) + " " + date(d) + "</b><br>" + (v ? (A[d] ? pl(A[d], "action", "actions") + " du concours" : "aucune action") + (x ? "<br>" + pl(x[0], "connexion", "connexions") + (x[1].length ? "<br>" + x[1].map(c => (MODULES.find(z => z[0] === c) || [, c])[1]).join(", ") : "") + (x[2] ? "<br>" + [x[2].includes("t") && "téléphone", x[2].includes("o") && "ordinateur"].filter(Boolean).join(" et ") : "") : "") : "absent");
      cal += '<span class="j' + (dans(d, P) ? " per" : "") + '" style="background:' + fond + ";color:" + encre(fond) + '"' + tip(info, info.replace(/<[^>]+>/g, " ")) + ">" + Number(d.slice(8)) + "</span>";
    }
    cal += "</div>";
    const H = new Array(24).fill(0);
    for (const [kk, v] of Object.entries(f.ah || {})) if (dans(kk.slice(0, 10), P)) H[Number(kk.slice(11))] += v;
    const MO = MODULES.filter(c => c[0] !== "arcade").map(c => [c, Object.entries(f.cx || {}).filter(([d, x]) => dans(d, P) && x[1].includes(c[0])).length]);
    const jT = Object.entries(f.cx || {}).filter(([d, x]) => dans(d, P) && x[2].includes("t")).length, jO = Object.entries(f.cx || {}).filter(([d, x]) => dans(d, P) && x[2].includes("o")).length;
    const PO = Object.entries(f.portes || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
    const ECT = (D.epreuves || {}).casse || [];
    const CTF = ECT.filter(e => (f.ct || {})[e[0]]).map(e => [e[1], ECT.filter(z => z[1] === e[1]).findIndex(z => z[0] === e[0]) + 1, f.ct[e[0]]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const BTF = Object.entries(f.bt || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
    const html = '<header class="tdb-pan-t" style="--bc:' + (Number.isInteger(f.b) ? BRIG[f.b] : "#B6A2E8") + '"><span class="mp-g">' + meeple(f) + '</span><div class="id"><p class="tdb-lot">Fiche joueur · ' + h(f.gr) + (Number.isInteger(f.b) ? " · Brigade " + (f.b + 1) : "") + "</p><h2>" + h(f.nom) + "</h2><p>" + (f.pseudo && f.pseudo !== f.nom ? "Pseudo « " + h(f.pseudo) + " » · " : "") + (f.inscrit ? "inscrit le " + date(jourDe(f.inscrit)) : "pas de date d'inscription") + " · dernière activité " + (f.derniere ? date(f.derniere) : "jamais") + '</p></div><button type="button" class="tdb-pan-x" aria-label="Fermer la fiche">×</button></header>'
      + '<div class="tdb-pan-c"><p class="tdb-note">Sur la période : ' + plage(P) + " · " + rang + "<sup>" + (rang === 1 ? "er" : "e") + "</sup> sur " + pl(ins.length, "inscrit", "inscrits") + " en jours de présence. Données nominatives : à ne pas diffuser.</p>"
      + '<div class="tdb-reps r4">' + repere("Jours de présence", m.presence, pl(m.joursActifs, "jour", "jours") + " avec une action")
      + (journal ? repere("Connexions", m.cx, "sur " + pl(m.joursCx, "jour", "jours")) : "")
      + repere("Actions du concours", m.actions, pl(m.portes, "porte lancée", "portes lancées"))
      + repere("Note moyenne aux jeux", m.notes.length ? dec(moyenne(m.notes), 1) + "<small>/10</small>" : "–", m.notes.length ? pl(m.notes.length, "jeu", "jeux") : "aucun jeu noté")
      + repere("Temps de réponse", m.durees.length ? dec(mediane(m.durees), 1) + " s" : "–", m.durees.length ? "médiane sur " + pl(m.durees.length, "réponse", "réponses") : "aucune réponse")
      + repere("Gouttes du sapin", (f.gouttes || []).length, "déclarées (non datées)")
      + repere("Essais libres", somme(f.libres), "joués (non datés)")
      + repere("Pharmadoku", m.ctD ? m.ctJ + "<small>/" + m.ctD + "</small>" : "–", m.ctD ? "grilles justes sur déposées" : "aucune grille déposée")
      + repere("Blind test", m.btA ? m.btJ + "<small>/" + m.btA + "</small>" : "–", m.btA ? "airs reconnus sur joués" : "aucune séance lancée")
      + (journal ? repere("Appareils", jT && jO ? "les deux" : jT ? "téléphone" : jO ? "ordinateur" : "–", jT + jO ? pl(jT, "jour", "jours") + " téléphone · " + pl(jO, "jour", "jours") + " ordinateur" : "aucune connexion") : "") + "</div>"
      + '<h4 class="tdb-h4">Calendrier de présence</h4><p class="tdb-note">Couleur : actions et connexions du jour ; cadre orange : jours de la période choisie.</p>' + cal
      + '<div class="tdb-grille g2b"><div><h4 class="tdb-h4">Heures d\'activité</h4>' + (H.some(Boolean) ? colonnes(H.map((v, k) => ({ l: k % 3 === 0 ? String(k) : "", v, txt: "", tip: "<b>" + k + " h</b><br>" + pl(v, "action", "actions") })), "h24") : '<p class="tdb-vide">Aucune action sur la période.</p>') + "</div>"
      + '<div><h4 class="tdb-h4">Modules ouverts</h4>' + (journal ? barresH(MO.map(([c, n]) => ({ l: c[1], v: n, txt: pl(n, "jour", "jours"), c: c[2] }))) : '<p class="tdb-vide">Journal des connexions éteint.</p>') + "</div></div>"
      + '<h4 class="tdb-h4">Portes</h4>' + (PO.length ? '<div class="tdb-table"><table><thead><tr><th>Porte</th><th>Type</th><th>Lancée le</th><th class="n">Note</th><th class="n">Réponses</th><th class="n">Essais libres</th><th>Goutte</th></tr></thead><tbody>'
        + PO.map(([n, x]) => "<tr" + (x[0] && dans(jourDe(x[0]), P) ? "" : ' class="inactif" title="Hors de la période"') + '><td><button type="button" class="tdb-lien" data-porte="' + n + '">Porte ' + n + "</button></td><td>" + (TYPES[x[1]] || "") + "</td><td>" + (x[0] ? quand(x[0]) : "–") + '</td><td class="n">' + (Number.isFinite(x[2]) ? dec(x[2], 1) + "/10" : "–") + '</td><td class="n">' + (x[3].length ? x[3].map(v => dec(v, 1) + " s").join(" · ") : "–") + '</td><td class="n">' + ((f.libres || {})[n] || 0) + "</td><td>" + ((f.gouttes || []).includes(Number(n)) ? "oui" : "–") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="tdb-vide">Aucune porte lancée.</p>')
      + '<h4 class="tdb-h4">Pharmadoku</h4>' + (CTF.length ? '<div class="tdb-table"><table><thead><tr><th>Séance</th><th>Grille</th><th>Déposée le</th><th>Verdict</th></tr></thead><tbody>'
        + CTF.map(([n, k, x]) => "<tr" + (enP(x, P) ? "" : ' class="inactif" title="Hors de la période"') + "><td>" + seance(n) + "</td><td>Grille " + k + "</td><td>" + (x[0] ? quand(x[0]) : "–") + "</td><td>" + (x[1] ? "juste" : "fausse") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="tdb-vide">Aucune grille déposée.</p>')
      + '<h4 class="tdb-h4">Blind test</h4>' + (BTF.length ? '<div class="tdb-table"><table><thead><tr><th>Séance</th><th>Lancée le</th><th class="n">Airs joués</th><th class="n">Reconnus</th><th class="n">3 / 2 / 1 pts</th><th class="n">Sans réponse</th><th class="n">Réponse méd.</th><th class="n">Points</th></tr></thead><tbody>'
        + BTF.map(([n, x]) => "<tr" + (enP(x, P) ? "" : ' class="inactif" title="Hors de la période"') + "><td>" + seance(Number(n)) + "</td><td>" + (x[0] ? quand(x[0]) : "–") + '</td><td class="n">' + x[1] + "/" + x[2] + '</td><td class="n">' + x[3] + '</td><td class="n">' + x[4].join(" / ") + '</td><td class="n">' + x[8] + '</td><td class="n">' + (x[7].length ? dec(mediane(x[7]), 1) + " s" : "–") + '</td><td class="n">' + (x[1] >= x[2] ? x[5] + "/" + x[6] : "en cours") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="tdb-vide">Aucune séance lancée.</p>')
      + "</div>"
      + '<footer class="tdb-pan-p"><button type="button" class="tdb-btn disc petit" ' + (prec ? 'data-fiche="' + h(prec) + '"' : "disabled") + '>← Précédent</button><span>' + (idx >= 0 ? idx + 1 + " / " + ordre.length : "") + '</span><button type="button" class="tdb-btn disc petit" ' + (suiv ? 'data-fiche="' + h(suiv) + '"' : "disabled") + ">Suivant →</button></footer>";
    panneau(html, "Fiche de " + f.nom);
  }
  function ouvrirPorte(n) {
    if (!vue) return;
    n = Number(n);
    const L = vue.F.filter(f => f.portes && f.portes[n] && f.portes[n][0]).map(f => ({ f, x: f.portes[n] }))
      .sort((a, b) => (Number.isFinite(b.x[2]) ? b.x[2] : -1) - (Number.isFinite(a.x[2]) ? a.x[2] : -1) || a.x[0] - b.x[0]);
    const ins = vue.F.filter(f => f.inscrit).length, type = L.length ? L[0].x[1] : "";
    const notes = L.map(z => z.x[2]).filter(Number.isFinite), durees = L.flatMap(z => z.x[3]);
    const g = vue.F.filter(f => (f.gouttes || []).includes(n)).length, lib = vue.F.reduce((a, f) => a + ((f.libres || {})[n] || 0), 0);
    const html = '<header class="tdb-pan-t" style="--bc:#ECD567"><span class="mp-g porte-n' + (ICONES.has("fiche-porte") ? " img" : "") + '" aria-hidden="true">' + icone("fiche-porte", String(n)) + '</span><div class="id"><p class="tdb-lot">Porte du ' + n + " décembre" + (type ? " · " + TYPES[type] : "") + "</p><h2>Porte " + n + "</h2><p>Toutes dates, " + (vue.S.tous ? "les deux groupes" : groupeVu === "restreint" ? "groupe restreint" : "groupe principal") + '.</p></div><button type="button" class="tdb-pan-x" aria-label="Fermer la fiche">×</button></header>'
      + '<div class="tdb-pan-c"><div class="tdb-reps r4">' + repere("Lancée par", pc(L.length, ins) + " %", L.length + " sur " + pl(ins, "inscrit", "inscrits"))
      + repere("Note moyenne", notes.length ? dec(moyenne(notes), 1) + "<small>/10</small>" : "–", notes.length ? "médiane " + dec(mediane(notes), 1) + " · écart-type " + dec(ecartType(notes), 1) : "pas de jeu noté")
      + repere("Temps de réponse", durees.length ? dec(mediane(durees), 1) + " s" : "–", durees.length ? "médiane sur " + pl(durees.length, "réponse", "réponses") : "pas de question")
      + repere("Gouttes et essais", g + " · " + lib, pl(g, "goutte déclarée", "gouttes déclarées") + " · " + pl(lib, "essai libre", "essais libres")) + "</div>"
      + (L.length ? '<div class="tdb-table"><table><thead><tr><th>#</th><th>Joueur</th><th>Lancée le</th><th class="n">Note</th><th class="n">Réponses</th><th class="n">Essais libres</th><th>Goutte</th></tr></thead><tbody>'
        + L.map((z, k) => "<tr><td>" + (k + 1) + '</td><td><button type="button" class="tdb-nom" data-fiche="' + h(z.f.k) + '">' + h(z.f.nom) + "</button></td><td>" + quand(z.x[0]) + '</td><td class="n">' + (Number.isFinite(z.x[2]) ? dec(z.x[2], 1) + "/10" : "–") + '</td><td class="n">' + (z.x[3].length ? z.x[3].map(v => dec(v, 1) + " s").join(" · ") : "–") + '</td><td class="n">' + ((z.f.libres || {})[n] || 0) + "</td><td>" + ((z.f.gouttes || []).includes(n) ? "oui" : "–") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="tdb-vide">Personne n\'a encore lancé cette porte.</p>')
      + '</div><footer class="tdb-pan-p"><button type="button" class="tdb-btn disc petit" ' + (n > 1 ? 'data-porte="' + (n - 1) + '"' : "disabled") + '>← Porte ' + (n > 1 ? n - 1 : "") + "</button><span>" + n + ' / 25</span><button type="button" class="tdb-btn disc petit" ' + (n < 25 ? 'data-porte="' + (n + 1) + '"' : "disabled") + ">Porte " + (n < 25 ? n + 1 : "") + " →</button></footer>";
    panneau(html, "Porte " + n);
  }
  function ouvrirGroupe(cles) {
    const L = cles.split(",").map(k => vue.F.find(f => f.k === k)).filter(Boolean);
    panneau('<header class="tdb-pan-t" style="--bc:#B6A2E8">' + (ICONES.has("fiche-joueur") ? '<span class="mp-g img" aria-hidden="true">' + icone("fiche-joueur", "") + "</span>" : "") + '<div class="id"><p class="tdb-lot">Points confondus</p><h2>' + pl(L.length, "joueur", "joueurs") + '</h2></div><button type="button" class="tdb-pan-x" aria-label="Fermer">×</button></header><div class="tdb-pan-c"><ul class="tdb-puces">'
      + L.map(f => '<li><button type="button" class="tdb-nom" data-fiche="' + h(f.k) + '">' + h(f.nom) + "</button></li>").join("") + "</ul></div>", "Joueurs du point");
  }

  /* ---------- Navigation : sommaire, sections repliables ---------- */
  /* ---------- Sections : bouton flottant, liste de toutes les sections, section en cours ---------- */
  // Le sommaire de la barre des filtres reste ; le bouton « Sections » mène partout, même sur téléphone où la barre ne suit pas.
  let feuille = null, enCours = "", lecture = 0;
  function remplirSections() {
    feuille = racine && racine.querySelector(".tdb-feuille");
    const b = racine && racine.querySelector(".tdb-sect");
    if (!feuille || !b) return;
    b.hidden = !SOMM.length;
    feuille.innerHTML = '<div class="tdb-feuille-t"><b>Aller à une section</b><button type="button" data-a="sections-x" aria-label="Fermer la liste des sections">×</button></div><nav aria-label="Toutes les sections">'
      + SOMM.map(x => '<a href="#tdb-s-' + x[0] + '" data-go="' + x[0] + '"' + (x[0] === enCours ? ' aria-current="true"' : "") + '><i aria-hidden="true"' + avecIcone(x[0]) + ">" + x[1] + "</i><span>" + h(x[2]) + "</span></a>").join("")
      + '</nav><div class="tdb-feuille-a"><button type="button" data-a="replier">Tout replier</button><button type="button" data-a="deplier">Tout déplier</button></div>';
    enCours = ""; suivreLecture(true);
  }
  function ouvrirSections() {
    if (!feuille) return;
    feuille.hidden = false;
    racine.querySelector(".tdb-sect").setAttribute("aria-expanded", "true");
    const a = feuille.querySelector('a[aria-current="true"]') || feuille.querySelector("a");
    if (a) { try { a.focus({ preventScroll: true }); a.scrollIntoView({ block: "nearest" }); } catch (e) {} }
  }
  function fermerSections(rendre) {
    if (!feuille || feuille.hidden) return;
    feuille.hidden = true;
    const b = racine.querySelector(".tdb-sect");
    b.setAttribute("aria-expanded", "false");
    if (rendre) b.focus();
  }
  // Section en cours de lecture : la dernière dont le titre est passé sous la barre collée, ou dans le tiers haut de l'écran.
  function suivreLecture(tout) {
    if (lecture && !tout) return;
    lecture = requestAnimationFrame(() => {
      lecture = 0;
      if (!racine) return;
      const haut = racine.getBoundingClientRect().top, barre = racine.querySelector(".tdb-filtres");
      const seuil = haut + Math.max((barre && getComputedStyle(barre).position === "sticky" ? barre.getBoundingClientRect().bottom - haut : 0) + 60, racine.clientHeight * 0.3);
      let cle = "";
      racine.querySelectorAll(".tdb-corps .tdb-sec").forEach(el => { if (el.getBoundingClientRect().top <= seuil) cle = el.id.slice(6); });
      if (racine.scrollTop + racine.clientHeight >= racine.scrollHeight - 4) { const L = racine.querySelectorAll(".tdb-corps .tdb-sec"); if (L.length) cle = L[L.length - 1].id.slice(6); }
      if (cle === enCours && !tout) return;
      enCours = cle;
      racine.querySelectorAll(".tdb-somm a[data-go],.tdb-feuille a[data-go]").forEach(a => { if (a.getAttribute("data-go") === cle) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      const somm = racine.querySelector(".tdb-somm"), a = somm && cle && somm.querySelector('a[data-go="' + cle + '"]');
      if (a && somm.getBoundingClientRect().bottom > haut) somm.scrollTo({ left: Math.max(0, a.offsetLeft - somm.clientWidth / 2 + a.offsetWidth / 2), behavior: doux() ? "smooth" : "auto" });
    });
  }
  function basculer(cle, ferme) {
    const el = racine && racine.querySelector("#tdb-s-" + cle);
    if (!el) return;
    if (ferme === undefined) ferme = !el.classList.contains("ferme");
    el.classList.toggle("ferme", ferme);
    const b = el.querySelector(".tdb-pli");
    if (b) b.setAttribute("aria-expanded", String(!ferme));
    plis = plis.filter(x => x !== cle).concat(ferme ? [cle] : []);
    garderPrefs();
  }
  const doux = () => { try { return !matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return true; } };
  function aller(cle) {
    const el = racine && racine.querySelector("#tdb-s-" + cle);
    if (!el) return;
    if (el.classList.contains("ferme")) basculer(cle, false);
    // La barre collée s'arrête sous le rembourrage du conteneur qui défile (22 px sur grand écran).
    const barre = racine.querySelector(".tdb-filtres"), colle = (parseFloat(getComputedStyle(racine).paddingTop) || 0) + (barre && getComputedStyle(barre).position === "sticky" ? barre.offsetHeight : 0) + 12;
    const y = el.getBoundingClientRect().top - racine.getBoundingClientRect().top + racine.scrollTop - colle;
    racine.scrollTo({ top: Math.max(0, y), behavior: doux() ? "smooth" : "auto" });
    el.classList.remove("eclat"); void el.offsetWidth; el.classList.add("eclat");
    const b = el.querySelector(".tdb-pli");
    if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
  }
  function voirJour(d) {
    if (!ISO.test(d || "")) return;
    periode = "perso"; du = d; au = d;
    garderPrefs(); fermerPanneau(); rendu(false);
    racine.scrollTo({ top: 0, behavior: doux() ? "smooth" : "auto" });
  }

  /* ---------- Accès : profil de l'administrateur connecté, puis code d'administration ---------- */
  const corps = () => racine.querySelector(".tdb-corps");
  function porte(msg, err) {
    corps().classList.remove("tdb-anim");
    fermerSections(false); SOMM = []; remplirSections(); // pas de sections derrière la porte
    const P = profil();
    const message = msg ? '<p class="tdb-msg' + (err ? " err" : "") + '" role="status">' + h(msg) + "</p>" : '<p class="tdb-msg" role="status"></p>';
    if (!P) {
      corps().innerHTML = '<div class="tdb-porte"><span class="tdb-sceau' + (ICONES.has("cadenas") ? " img" : "") + '" aria-hidden="true">' + icone("cadenas", "🔒") + '</span><p><b>Connexion au profil requise</b></p><p class="tdb-note">Le tableau ne s\'ouvre qu\'après la connexion au profil Pharmacomeeple de l\'administrateur sur cet appareil, puis avec le code d\'administration.</p>'
        + '<a class="tdb-btn" href="#pharmacomeeple" data-a="profil">Se connecter à mon profil</a>' + message + "</div>";
      return;
    }
    corps().innerHTML = '<form class="tdb-porte" autocomplete="off"><span class="tdb-sceau' + (ICONES.has("cadenas") ? " img" : "") + '" aria-hidden="true">' + icone("cadenas", "🔑") + '</span><p class="tdb-prof">Profil connecté : <b>' + h(P.prenom) + '</b></p><label for="tdbCode"><b>Code d\'administration</b></label>'
      + '<input id="tdbCode" type="password" autocomplete="off" required maxlength="64" spellcheck="false">'
      + '<button class="tdb-btn" type="submit">Ouvrir le tableau</button>' + message + '<p class="tdb-note">Pas votre profil ? <a href="#pharmacomeeple" data-a="profil">Changer de profil</a></p></form>';
    const f = corps().querySelector("form"), inp = f.querySelector("input");
    f.addEventListener("submit", e => { e.preventDefault(); charger(inp.value, true); });
    setTimeout(() => inp.focus(), 30);
  }
  async function charger(c, anim) {
    const P = profil();
    if (!P) { code = ""; return porte(); }
    const m = racine.querySelector(".tdb-msg");
    if (m) { m.textContent = "Ouverture…"; m.className = "tdb-msg"; }
    let r;
    try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ admin: c, action: "stats", profil: P }) }); } catch (e) { r = null; }
    if (!racine) return;
    let j = null;
    if (r) { try { j = await r.json(); } catch (e) { j = null; } }
    if (!racine) return;
    if (r && r.status === 401) { code = ""; return porte("Code inconnu.", true); }
    if (r && r.status === 403) { code = ""; return porte("Ce profil n'ouvre pas le tableau : connectez-vous avec le profil de l'administrateur.", true); }
    if (!r || !r.ok || !j) return porte(r && r.status === 503 ? (j && j.error === "profil-config" ? "Profil de l'administrateur pas encore déclaré sur le serveur (variable ADMIN_JOUEUR)." : "Le serveur du tableau n'est pas configuré.") : "Le serveur ne répond pas. Réessayez dans un instant.", true);
    code = c; donnees = j; profilVu = simple(P.prenom); cacheJ = new Map(); arcade = await lireArcade(c); if (!racine) return;
    try { localStorage.setItem(TEMOIN, profilVu); } catch (e) {}
    window.dispatchEvent(new Event("pm-tdb"));
    rendu(anim);
  }
  // Le profil change ou se déconnecte (cet onglet ou un autre) : le tableau se referme sur la porte d'entrée.
  function suivreProfil() {
    if (!racine) return;
    const P = profil();
    if (donnees && (!P || simple(P.prenom) !== profilVu)) {
      code = ""; donnees = null; arcade = null; vue = null; fermerPanneau();
      porte(P ? "Profil changé : le code est redemandé." : "Profil déconnecté : connectez-vous de nouveau pour revoir le tableau.", true);
    } else if (!donnees && Boolean(corps().querySelector("#tdbCode")) !== Boolean(P)) porte();
  }
  const surStockage = e => { if (!e || e.key === KEY_JOUEUR) suivreProfil(); };

  function fermer() {
    if (!racine) return;
    fermerPanneau();
    racine.remove(); racine = null; bulle = null; feuille = null; enCours = "";
    document.documentElement.style.overflow = avant || "";
    document.removeEventListener("keydown", clavier);
    window.removeEventListener("pharmaco-joueur", suivreProfil);
    window.removeEventListener("storage", surStockage);
    if (location.hash === "#tableau-de-bord") { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  }
  const clavier = e => { if (e.key === "Escape") { if (feuille && !feuille.hidden) fermerSections(true); else if (pan) fermerPanneau(); else fermer(); } };

  function ouvrir() {
    if (racine) return;
    reprendre();
    if (!document.getElementById("tdbStyle")) { const st = document.createElement("style"); st.id = "tdbStyle"; st.textContent = CSS; document.head.appendChild(st); }
    racine = document.createElement("div");
    racine.className = "tdb"; racine.setAttribute("role", "dialog"); racine.setAttribute("aria-modal", "true"); racine.setAttribute("aria-label", "Tableau de bord de fréquentation");
    racine.innerHTML = '<div class="tdb-boite"><header class="tdb-tete"><div class="tdb-tete-l"><div><p class="tdb-lot">Lot N26 · contrôle de la fréquentation</p><h2>Tableau de bord</h2><p class="tdb-sous">Réservé à l\'administration</p></div><button class="tdb-x" type="button" aria-label="Fermer">×</button></div></header>'
      + '<div class="tdb-corps"></div>'
      + '<div class="tdb-pied"><button class="tdb-btn disc" type="button" data-a="oublier">Retirer le bouton de cet appareil</button><button class="tdb-btn" type="button" data-a="maj">Actualiser</button></div></div>'
      + '<button class="tdb-haut" type="button" data-a="haut" aria-label="Revenir en haut du tableau" hidden>↑</button>'
      + '<button class="tdb-sect" type="button" data-a="sections" aria-expanded="false" aria-controls="tdbSect" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>Sections</button>'
      + '<div class="tdb-feuille" id="tdbSect" role="dialog" aria-label="Sections du tableau" hidden></div>';
    racine.addEventListener("click", e => {
      const t = e.target;
      if (pan && (t === pan || t.closest(".tdb-pan-x"))) return fermerPanneau();
      if (t === racine || t.closest(".tdb-x")) return fermer();
      const go = t.closest("[data-go]");
      if (go) { e.preventDefault(); fermerSections(false); aller(go.getAttribute("data-go")); return; }
      if (feuille && !feuille.hidden && !t.closest(".tdb-feuille,.tdb-sect")) fermerSections(false);
      if (filtresOuverts && !t.closest(".tdb-filtres")) { const f = racine.querySelector(".tdb-filtres"), fb = f && f.querySelector(".tdb-fbtn"); if (fb && getComputedStyle(fb).display !== "none") { filtresOuverts = false; f.classList.add("replie"); fb.setAttribute("aria-expanded", "false"); } }
      const ab = t.closest("[data-ini]"); if (ab) { const x = racine.querySelector("#tdbIni"); x.value = ab.dataset.ini; x.focus(); return; }
      const pli = t.closest("[data-pli]");
      if (pli) return basculer(pli.getAttribute("data-pli"));
      const fi = t.closest("[data-fiche]");
      if (fi) return ouvrirFiche(fi.getAttribute("data-fiche"));
      const gp = t.closest("[data-groupe]");
      if (gp) return ouvrirGroupe(gp.getAttribute("data-groupe"));
      const po = t.closest("[data-porte]");
      if (po) return ouvrirPorte(po.getAttribute("data-porte"));
      const jr = t.closest("[data-jour]");
      if (jr) return voirJour(jr.getAttribute("data-jour"));
      const br = t.closest("[data-brig]");
      if (br) { brigF = br.getAttribute("data-brig"); actifsSeul = false; cherche = ""; const s = racine.querySelector("#tdbBrig"); if (s) s.value = brigF; const c = racine.querySelector("#tdbCherche"); if (c) c.value = ""; const a = racine.querySelector("#tdbActifs"); if (a) a.checked = false; filtrerTable(); return aller("joueurs"); }
      const tr = t.closest(".tdb-joueurs tbody tr");
      if (tr && !t.closest("a,button,input,select")) return ouvrirFiche(tr.dataset.k);
      const a = t.closest("[data-a]");
      if (!a) return;
      const q = a.dataset.a;
      if (q === "arc-effacer" || q === "arc-refuser") return moderer(q.slice(4), a);
      if (q === "maj") { if (code) charger(code, false); else porte(); }
      if (q === "csv") exporter();
      if (q === "haut") racine.scrollTo({ top: 0, behavior: doux() ? "smooth" : "auto" });
      if (q === "sections") { if (feuille.hidden) ouvrirSections(); else fermerSections(true); }
      if (q === "sections-x") fermerSections(true);
      if (q === "filtres") { filtresOuverts = !filtresOuverts; const f = a.closest(".tdb-filtres"); f.classList.toggle("replie", !filtresOuverts); a.setAttribute("aria-expanded", String(filtresOuverts)); }
      if (q === "inverser") { [axeX, axeY] = [axeY, axeX]; garderPrefs(); garderPlace(() => rendu(false)); }
      if (q === "replier" || q === "deplier") SOMM.forEach(x => basculer(x[0], q === "replier"));
      if (q === "profil") { e.preventDefault(); fermer(); location.hash = "#pharmacomeeple"; }
      if (q === "oublier") { try { localStorage.removeItem(TEMOIN); } catch (x) {} window.dispatchEvent(new Event("pm-tdb")); fermer(); }
    });
    // Au clavier, les cases cliquables (portes du calendrier, jours de la carte) s'ouvrent avec Entrée ou Espace.
    racine.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-porte]:not(button),[data-fiche]:not(button),[data-groupe],[data-jour]:not(button)")) { e.preventDefault(); e.target.click(); }
    });
    const pointe = e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) montrer(b, e.clientX, e.clientY); else cacher(); };
    // Icône qui ne se charge pas : retirée, l'emoji reprend sa place.
    racine.addEventListener("error", e => { const im = e.target; if (im && im.classList && im.classList.contains("tdb-img")) { const p = im.parentElement; im.remove(); if (p) p.classList.remove("img"); } }, true);
    racine.addEventListener("pointermove", pointe);
    racine.addEventListener("pointerdown", pointe);
    racine.addEventListener("focusin", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) { const r = b.getBoundingClientRect(); montrer(b, r.left + r.width / 2, r.top); } else cacher(); });
    const haut = racine.querySelector(".tdb-haut"), R = racine; // R : un défilement doux peut finir après la fermeture
    R.addEventListener("scroll", () => { cacher(); haut.hidden = R.scrollTop < 700; suivreLecture(); }, { passive: true });
    document.body.appendChild(racine);
    avant = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", clavier);
    window.addEventListener("pharmaco-joueur", suivreProfil);
    window.addEventListener("storage", surStockage);
    racine.querySelector(".tdb-x").focus();
    if (code && profil() && simple(profil().prenom) === profilVu) charger(code, true); else { code = ""; donnees = null; porte(); }
  }

  window.PharmacoTableau = { ouvrir, fermer };
})();
