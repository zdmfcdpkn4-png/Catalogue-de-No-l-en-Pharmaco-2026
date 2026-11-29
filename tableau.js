/* Tableau de bord de fréquentation, chargé à la demande par stats.js. Réservé à l'administration : le code d'administration
   est demandé à chaque ouverture de la page et n'est gardé qu'en mémoire, le temps de la page ; le serveur (api/stats.js) le
   vérifie à chaque demande. Une fois le code validé, l'appareil garde seulement un témoin (pm-tdb) qui fait apparaître le bouton.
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
  const TYPES = { jeu: "Jeu", duo: "Finale", quiz: "5 questions", question: "Question" };
  // Modules : couleur attachée au module (jamais au rang), palette validée pour les daltonismes (contrôle dataviz, fond blanc).
  const MODULES = [
    ["catalogue", "Catalogue", "#5B3CC4"], ["sapin", "Sapin", "#0E9F87"], ["pharmacogames", "Pharmacogames", "#E8702A"],
    ["enquete", "Enquête", "#2F7FD0"], ["palmares", "Palmarès", "#B8860B"], ["podcast", "Podcast", "#C0398A"],
  ];
  // Couleurs des cinq brigades (celles de participants.js).
  const BRIG = ["#4FB286", "#5AA9E6", "#F2A0C4", "#ECD567", "#EC7739"];
  const RAMPE = ["#F4F0FA", "#DCD1F4", "#B6A2E8", "#8B6BD9", "#5B3CC4", "#26076D"]; // une teinte, du clair au foncé
  const teinte = (v, max) => (!v ? "#FAF7F0" : RAMPE[Math.min(RAMPE.length - 1, 1 + Math.floor((v / Math.max(1, max)) * (RAMPE.length - 1.01)))]);
  const encre = fond => (["#8B6BD9", "#5B3CC4", "#26076D"].includes(fond) ? "#fff" : "#26076D");
  const MEEPLE = "M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z";
  const meepleSimple = c => '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + MEEPLE + '" fill="' + c + '" stroke="#26076D" stroke-width="6" stroke-linejoin="round"/></svg>';

  let code = "", donnees = null, tri = "presence", source = "", racine = null, avant = null;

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
.tdb-bulle{position:fixed;z-index:1001;pointer-events:none;background:var(--v);color:#fff;font-size:12.5px;line-height:1.35;padding:7px 10px;border-radius:10px;max-width:250px;box-shadow:0 3px 0 rgba(0,0,0,.25)}
.tdb-vide{color:var(--doux);font-size:13.5px;margin:8px 0}
/* Filtres */
.tdb-filtres{position:sticky;top:0;z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:var(--fond);border:2px solid var(--v);border-radius:16px;padding:8px 10px;margin:0 0 14px;box-shadow:0 4px 0 var(--v)}
.tdb-filtres .tdb-seg{margin:0}
@media(max-width:600px){.tdb-filtres{position:static}}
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
  function courbe(L, series, etiq, bulleDe) {
    if (!L.length) return '<p class="tdb-vide">Rien à montrer pour l\'instant.</p>';
    const W = 600, H = 190, n = L.length, max = Math.max(1, ...L.flatMap(x => series.map(s => s.val(x))));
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
    return '<div class="tdb-courbe">' + svg + '<span class="tdb-ymax">' + max + '</span><div class="tdb-hits">'
      + L.map(x => "<div" + tip(bulleDe(x), bulleDe(x).replace(/<[^>]+>/g, " ")) + "></div>").join("") + "</div></div>"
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
      s += '<span class="r">' + jourSem(d).slice(0, 2) + " " + court(d) + "</span>";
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

  /* ---------- Filtres : groupe et période ---------- */
  // Tout se calcule ici, dans la page, à partir des données détaillées par jour : changer de filtre ne redemande rien au serveur.
  let groupeVu = "principal", periode = "tout", du = "", au = "";
  const PERIODES = [["tout", "Depuis le début"], ["auj", "Aujourd'hui"], ["7j", "7 derniers jours"], ["30j", "30 derniers jours"], ["dec", "Décembre"], ["perso", "Période choisie"]];
  const GROUPES = [["principal", "Principal"], ["restreint", "Restreint"], ["tous", "Les deux"]];
  const nbJours = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5) + 1;
  const dans = (d, P) => P && d >= P.a && d <= P.b;
  const accord = (x, un, des) => (Math.abs(x) < 2 ? un : des); // valeurs décimales : singulier en dessous de 2 (« 1,5 joueur »)
  const moyenne = V => (V.length ? V.reduce((a, x) => a + x, 0) / V.length : null);
  const mediane = V => { if (!V.length) return null; const T = V.slice().sort((a, b) => a - b), m = T.length >> 1; return T.length % 2 ? T[m] : (T[m - 1] + T[m]) / 2; };
  const ecartType = V => { const m = moyenne(V); return V.length > 1 ? Math.sqrt(V.reduce((a, x) => a + (x - m) ** 2, 0) / (V.length - 1)) : null; };
  const dec = (x, n) => (x === null || x === undefined ? "–" : (Math.round(x * 10 ** (n || 0)) / 10 ** (n || 0)).toString().replace(".", ","));
  const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

  // Les joueurs du groupe affiché. « Les deux » : une fiche principale qui compte aussi dans le groupe restreint n'apparaît qu'une fois.
  function selection() {
    const G = donnees.groupes, P = G.principal, R = G.restreint;
    if (groupeVu === "restreint" && R) return { joueurs: R.joueurs.map(f => Object.assign({ k: "r:" + f.cle, gr: "Restreint" }, f)), liste: R.liste, nonInscrits: R.nonInscrits, votes: R.votes, anonymes: false, brigades: false };
    if (groupeVu === "tous" && R) {
      const L = P.joueurs.map(f => Object.assign({ k: "p:" + f.cle, gr: R.joueurs.some(x => x.aussi && x.cle === f.cle) ? "Les deux" : "Principal" }, f))
        .concat(R.joueurs.filter(f => !f.aussi).map(f => Object.assign({ k: "r:" + f.cle, gr: "Restreint" }, f)));
      return { joueurs: L, liste: P.liste + R.liste - (R.aussi || 0), nonInscrits: [...new Set(P.nonInscrits.concat(R.nonInscrits))].sort((a, b) => a.localeCompare(b, "fr")), votes: P.votes.concat(R.votes), anonymes: true, brigades: true, tous: true };
    }
    return { joueurs: P.joueurs.map(f => Object.assign({ k: "p:" + f.cle, gr: "Principal" }, f)), liste: P.liste, nonInscrits: P.nonInscrits, votes: P.votes, anonymes: true, brigades: true };
  }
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
    return { a, b, n, avant: periode === "tout" ? null : { a: ajoute(a, -n), b: ajoute(a, -1), n } };
  }
  // Mesures d'une fiche sur une période.
  function mesurer(f, P) {
    const jA = new Set(), jC = new Set(), M = {};
    let actions = 0, cx = 0, app = "";
    for (const [k, v] of Object.entries(f.ah || {})) { const d = k.slice(0, 10); if (dans(d, P)) { actions += v; jA.add(d); } }
    for (const [d, x] of Object.entries(f.cx || {})) if (dans(d, P)) { cx += x[0]; jC.add(d); x[1].forEach(m => { M[m] = (M[m] || 0) + 1; }); app += x[2]; }
    const portes = Object.entries(f.portes || {}).filter(([, x]) => x[0] && dans(jourDe(x[0]), P));
    const presence = new Set([...jA, ...jC]);
    return { actions, joursActifs: jA.size, cx, joursCx: jC.size, presence: presence.size, portes: portes.length, notes: portes.map(([, x]) => x[2]).filter(Number.isFinite), durees: portes.flatMap(([, x]) => x[3]), portesN: portes.map(([n]) => Number(n)), modules: M, app };
  }
  const FJ = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }), jourDe = t => FJ.format(new Date(t));
  const derniereDe = f => [...Object.keys(f.ah || {}).map(k => k.slice(0, 10)), ...Object.keys(f.cx || {})].sort().pop() || (f.inscrit ? jourDe(f.inscrit) : "");

  // Totaux d'une période (pour les évolutions).
  function totaux(S, P, JA) {
    const T = { cx: 0, actifs: 0, actions: 0, portes: 0, votes: 0, inscriptions: 0 };
    S.joueurs.forEach(f => { const m = mesurer(f, P); T.cx += m.cx; T.actions += m.actions; T.portes += m.portes; if (m.presence) T.actifs++; if (f.inscrit && dans(jourDe(f.inscrit), P)) T.inscriptions++; });
    if (S.anonymes) JA.forEach(x => { if (dans(x.d, P)) T.cx += x.an.c; });
    T.votes = S.votes.filter(t => dans(jourDe(t), P)).length;
    return T;
  }
  const evol = (v, w, P) => {
    if (!P.avant) return "";
    if (!w) return '<span class="ev">' + (v ? "nouveau" : "=") + " vs " + pl(P.avant.n, "jour", "jours") + " avant</span>";
    const d = Math.round((100 * (v - w)) / w);
    return '<span class="ev">' + (d > 0 ? "▲ +" : d < 0 ? "▼ " : "= ") + (d || "") + (d ? " %" : "") + " vs " + pl(P.avant.n, "jour", "jours") + " avant</span>";
  };

  /* ---------- Petits graphiques en HTML ---------- */
  const barresH = (L, plafond) => { const max = plafond || Math.max(1, ...L.map(x => x.v)); return '<div class="tdb-hb">' + L.map(x => '<span class="l">' + h(x.l) + '</span><span class="p"' + tip(x.tip || "<b>" + h(x.l) + "</b><br>" + x.txt, x.l + " : " + x.txt) + '><i style="width:' + (100 * x.v / max).toFixed(1) + "%" + (x.c ? ";background:" + x.c : "") + '"></i></span><span class="v">' + h(x.txt) + "</span>").join("") + "</div>"; };
  const colonnes = L => { const max = Math.max(1, ...L.map(x => x.v)); return '<div class="tdb-cols">' + L.map((x, k) => '<div' + tip(x.tip, x.l + " : " + x.v) + '><em>' + (x.v ? h(x.txt || x.v) : "") + '</em><i style="height:' + (100 * x.v / max).toFixed(1) + "%;--k:" + k + '"></i><span>' + h(x.l) + "</span></div>").join("") + "</div>"; };
  const repere = (lab, val, sous, cls) => '<div class="tdb-rep' + (cls ? " " + cls : "") + '"><span class="lab">' + h(lab) + "</span><b>" + val + "</b><small>" + sous + "</small></div>";

  /* ---------- Mise en page ---------- */
  const sec = (icone, titre, note, corps, i) => '<section class="tdb-sec" style="--i:' + (i || 0) + '"><h3><i aria-hidden="true">' + icone + "</i>" + h(titre) + "</h3>" + (note ? '<p class="tdb-note">' + note + "</p>" : "") + corps + "</section>";

  function rendu(anim) {
    const D = donnees, S = selection(), JA = D.journal && D.journal.jours ? D.journal.jours : [];
    if (!D.groupes.restreint) groupeVu = "principal";
    const journal = Boolean(D.journal && D.journal.allume);
    // Début des données : première inscription, première action ou première connexion.
    const debut = [...S.joueurs.flatMap(f => [f.inscrit ? jourDe(f.inscrit) : null, ...Object.keys(f.ah || {}).map(k => k.slice(0, 10)), ...Object.keys(f.cx || {})]), ...JA.map(x => x.d)].filter(Boolean).sort()[0];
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
    if (S.anonymes) JA.forEach(x => { if (!parJour[x.d]) return; parJour[x.d].cx += x.an.c; parJour[x.d].anon += x.an.c; MODULES.forEach((m, i) => { mods[m[0]] += x.an.m[i]; }); app.t += x.an.a[0]; app.o += x.an.a[1]; });
    S.votes.forEach(t => { const d = jourDe(t); if (parJour[d]) parJour[d].votes++; });
    const PJ = jours.map(d => Object.assign(parJour[d], { n: parJour[d].actifs.size }));
    const inscritsFin = F.filter(f => f.inscrit && jourDe(f.inscrit) <= P.b).length, actifs = F.filter(f => f.m.presence);
    const nom = g => (g === "tous" ? "les deux groupes" : "groupe " + g);
    let i = 0, s = "";

    // Barre des filtres.
    s += '<div class="tdb-filtres">'
      + (D.groupes.restreint ? '<div class="tdb-seg" role="group" aria-label="Groupe">' + GROUPES.map(g => '<button type="button" data-gr="' + g[0] + '" aria-pressed="' + (groupeVu === g[0]) + '">' + g[1] + "</button>").join("") + "</div>" : '<span class="tdb-pastille">Groupe principal</span>')
      + '<label class="tdb-per">Période <select id="tdbPer">' + PERIODES.map(x => '<option value="' + x[0] + '"' + (x[0] === periode ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></label>"
      + (periode === "perso" ? '<span class="tdb-dates"><label>du <input type="date" id="tdbDu" value="' + P.a + '" max="' + D.auj + '"></label> <label>au <input type="date" id="tdbAu" value="' + P.b + '" max="' + D.auj + '"></label></span>' : "")
      + '<span class="tdb-cmp">' + (P.a === P.b ? jourSem(P.a) + " " + date(P.a) : "du " + date(P.a) + " au " + date(P.b)) + " · " + pl(P.n, "jour", "jours") + (P.avant ? " · comparé au " + date(P.avant.a) + (P.avant.n > 1 ? "–" + date(P.avant.b) : "") : "") + "</span></div>";

    // Tuiles.
    const sp = cle => etincelle(PJ.map(x => x[cle]), "#26076D");
    s += '<div class="tdb-tuiles">'
      + '<div class="tdb-tuile t1" style="--i:' + i++ + '">' + anneauProgres(S.liste ? inscritsFin / S.liste : 0, pc(inscritsFin, S.liste) + " %", "#ECD567")
      + '<div><span class="lab" style="color:#ECD567">Inscrits</span><br><b>' + inscritsFin + '</b><span style="font:800 20px Bricolage Grotesque,sans-serif"> / ' + S.liste + "</span><br><small>au " + date(P.b) + " · +" + T.inscriptions + " sur la période</small></div></div>"
      + '<div class="tdb-tuile t2" style="--i:' + i++ + '"><span class="lab">Connexions</span><b>' + (journal ? nb(T.cx) : "–") + "</b>" + (journal ? sp("cx") + evol(T.cx, T0 && T0.cx, P) : "<small>journal éteint</small>") + "</div>"
      + '<div class="tdb-tuile t3" style="--i:' + i++ + '"><span class="lab">Joueurs actifs</span><b>' + T.actifs + "</b>" + etincelle(PJ.map(x => x.n), "#0E9F87") + evol(T.actifs, T0 && T0.actifs, P) + "</div>"
      + '<div class="tdb-tuile t4" style="--i:' + i++ + '"><span class="lab">Actions du concours</span><b>' + nb(T.actions) + "</b>" + etincelle(PJ.map(x => x.actions), "#E8702A") + evol(T.actions, T0 && T0.actions, P) + "</div>"
      + '<div class="tdb-tuile t5" style="--i:' + i++ + '"><span class="lab">Portes et votes</span><div class="tdb-double"><div><b>' + T.portes + "</b><br><small>portes lancées</small></div><div><b>" + T.votes + "</b><br><small>votes</small></div></div>" + evol(T.portes, T0 && T0.portes, P) + "</div>"
      + "</div>";

    // Repères statistiques.
    const presences = actifs.map(f => f.m.presence), cxs = actifs.map(f => f.m.cx).filter(x => x > 0);
    const notes = F.flatMap(f => f.m.notes), durees = F.flatMap(f => f.m.durees);
    const heuresC = new Array(24).fill(0); Object.values(grilleC).forEach(L => L.forEach((v, k) => { heuresC[k] += v; }));
    const pointe = heuresC.indexOf(Math.max(...heuresC));
    const parSem = [0, 1, 2, 3, 4, 5, 6].map(w => { const L = PJ.filter(x => new Date(x.d + "T12:00:00Z").getUTCDay() === w); return { w, jours: L.length, moy: L.length ? L.reduce((a, x) => a + x.n, 0) / L.length : 0, cx: L.length ? L.reduce((a, x) => a + x.cx, 0) / L.length : 0 }; });
    const top = parSem.filter(x => x.jours).sort((a, b) => b.moy - a.moy)[0];
    const QP = Object.values(portes), partMoy = moyenne(QP.map(q => q.lances / Math.max(1, inscritsFin)));
    const libresT = F.reduce((a, f) => a + Object.values(f.libres || {}).reduce((x, y) => x + y, 0), 0);
    s += sec("📐", "Repères statistiques", "Sur la période et le groupe choisis. Médiane : la valeur du milieu, moins sensible aux extrêmes que la moyenne.",
      '<div class="tdb-reps">'
      + repere("Taux d'activation", pc(actifs.length, inscritsFin) + " %", pl(actifs.length, "actif", "actifs") + " sur " + pl(inscritsFin, "inscrit", "inscrits"))
      + repere("Fidélité", pc(actifs.filter(f => f.m.presence >= 2).length, actifs.length) + " %", "des actifs venus au moins 2 jours")
      + repere("Jours de présence", dec(moyenne(presences), 1), "par actif en moyenne · médiane " + dec(mediane(presences), 1))
      + (journal ? repere("Connexions par joueur", dec(moyenne(cxs), 1), "moyenne · médiane " + dec(mediane(cxs), 1) + " · max " + (cxs.length ? Math.max(...cxs) : 0)) : "")
      + repere("Heure de pointe", heuresC[pointe] ? pointe + " h" : "–", heuresC[pointe] ? pl(heuresC[pointe], "action", "actions") + " du concours à cette heure" : "aucune action")
      + repere("Jour le plus actif", top && top.moy ? JOURS_LONGS[top.w] : "–", top && top.moy ? dec(top.moy, 1) + " " + accord(top.moy, "joueur actif", "joueurs actifs") + " en moyenne" : "pas assez de données")
      + repere("Temps de réponse", durees.length ? dec(mediane(durees), 1) + " s" : "–", durees.length ? "médiane sur " + pl(durees.length, "réponse", "réponses") + " aux questions" : "aucune réponse sur la période")
      + repere("Note moyenne aux jeux", notes.length ? dec(moyenne(notes), 1) + "<small>/10</small>" : "–", notes.length ? "écart-type " + dec(ecartType(notes), 1) + " · " + pl(notes.length, "partie", "parties") : "aucune partie notée")
      + repere("Participation par porte", QP.length ? Math.round(100 * partMoy) + " %" : "–", QP.length ? "des inscrits, en moyenne sur " + pl(QP.length, "porte", "portes") : "aucune porte sur la période")
      + repere("Essais libres", nb(libresT), "joués en tout (non datés)")
      + "</div>", i++);

    // Fréquentation.
    if (journal) {
      const SER = [{ l: "Connexions", c: "#5B3CC4", val: x => x.cx, aire: true }, { l: "Joueurs identifiés", c: "#E8702A", val: x => x.idf, fin: true }];
      s += '<div class="tdb-grille g2">'
        + sec("📈", "Connexions par jour", nb(T.cx) + " connexions sur la période" + (S.anonymes ? ", appareils sans joueur identifié compris." : ", joueurs identifiés du groupe."), legende(SER) + courbe(PJ, SER, x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.cx, "connexion", "connexions") + "<br>" + pl(x.idf, "joueur identifié", "joueurs identifiés") + (x.anon ? "<br>" + x.anon + " sans joueur identifié" : "")), i++)
        + sec("🧭", "Modules ouverts", "Joueurs-jours ayant ouvert chaque module.", anneau(MODULES.map(m => ({ l: m[1], v: mods[m[0]], c: m[2] })), Object.values(mods).reduce((a, v) => a + v, 0), "ouvertures"), i++)
        + "</div>";
    } else s += sec("📈", "Connexions et modules", "", '<p class="tdb-off">Journal des connexions éteint. Pour l\'allumer, ajouter la variable STATS_JOURNAL=1 au projet Vercel, puis redéployer.</p>', i++);

    // Activité du concours et rythme de la semaine.
    s += '<div class="tdb-grille g2">'
      + sec("🎯", "Activité du concours", "Joueurs actifs (au moins une action ou une connexion) et actions du concours, par jour.",
        legende([{ l: "Joueurs actifs", c: "#0E9F87" }]) + courbe(PJ, [{ l: "Joueurs actifs", c: "#0E9F87", val: x => x.n, aire: true }], x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.n, "joueur actif", "joueurs actifs") + "<br>" + pl(x.actions, "action", "actions") + (x.ins ? "<br>" + pl(x.ins, "inscription", "inscriptions") : "") + (x.votes ? "<br>" + pl(x.votes, "vote", "votes") : ""))
        + "<details><summary>Voir en tableau</summary><div class=\"tdb-table\"><table><thead><tr><th>Jour</th><th class=\"n\">Actifs</th><th class=\"n\">Actions</th>" + (journal ? "<th class=\"n\">Connexions</th>" : "") + "<th class=\"n\">Inscriptions</th><th class=\"n\">Votes</th></tr></thead><tbody>"
        + PJ.slice().reverse().map(x => "<tr><td>" + jourSem(x.d) + " " + date(x.d) + '</td><td class="n">' + x.n + '</td><td class="n">' + x.actions + "</td>" + (journal ? '<td class="n">' + x.cx + "</td>" : "") + '<td class="n">' + x.ins + '</td><td class="n">' + x.votes + "</td></tr>").join("") + "</tbody></table></div></details>", i++)
      + sec("📅", "Rythme de la semaine", "Joueurs actifs en moyenne, par jour de la semaine.",
        colonnes([1, 2, 3, 4, 5, 6, 0].map(w => { const x = parSem[w]; return { l: JOURS[w].replace(".", ""), v: Math.round(x.moy * 10) / 10, txt: dec(x.moy, 1), tip: "<b>" + JOURS_LONGS[w] + "</b><br>" + dec(x.moy, 1) + " " + accord(x.moy, "actif", "actifs") + " en moyenne" + (journal ? "<br>" + dec(x.cx, 1) + " " + accord(x.cx, "connexion", "connexions") + " en moyenne" : "") + "<br>sur " + pl(x.jours, "jour", "jours") }; })), i++)
      + "</div>";

    // Engagement, appareils, podium.
    const tranches = [["0", 0, 0], ["1", 1, 1], ["2", 2, 2], ["3", 3, 3], ["4-5", 4, 5], ["6-9", 6, 9], ["10+", 10, 1e9]];
    const inscrits = F.filter(f => f.inscrit && jourDe(f.inscrit) <= P.b);
    s += '<div class="tdb-grille g3e">'
      + sec("📊", "Assiduité", "Inscrits selon leur nombre de jours de présence sur la période.",
        colonnes(tranches.map(t => { const n = inscrits.filter(f => f.m.presence >= t[1] && f.m.presence <= t[2]).length; return { l: t[0] + " j", v: n, tip: "<b>" + t[0] + " jour" + (t[0] === "0" || t[0] === "1" ? "" : "s") + "</b><br>" + pl(n, "joueur", "joueurs") + " (" + pc(n, inscrits.length) + " %)" }; })), i++)
      + (journal ? sec("📱", "Téléphone ou ordinateur", "Joueurs-jours par type d'appareil.", anneau([{ l: "Téléphone", v: app.t, c: "#5B3CC4" }, { l: "Ordinateur", v: app.o, c: "#E8702A" }], app.t + app.o, "joueurs-jours"), i++) : "")
      + podium(F, journal, i++)
      + "</div>";

    // Carte de chaleur.
    const GJ = journal ? Object.fromEntries(JA.filter(x => dans(x.d, P)).map(x => [x.d, x.hs])) : null;
    if (!source || (source === "connexions" && !GJ)) source = GJ && Object.keys(GJ).length ? "connexions" : "concours";
    const GC = Object.fromEntries(jours.map(d => [d, grilleC[d] || new Array(24).fill(0)]));
    s += sec("🔥", "Quand vient-on ?", source === "connexions" ? "Appareils connectés à chaque heure (une fois par heure et par jour), sans nom, heure de Paris, tous groupes confondus." : "Actions du concours du groupe par heure (lancements, réponses, tentatives, enquête), sans nom, heure de Paris.",
      (GJ ? '<div class="tdb-seg" role="group" aria-label="Source"><button type="button" data-src="connexions" aria-pressed="' + (source === "connexions") + '">Connexions</button><button type="button" data-src="concours" aria-pressed="' + (source === "concours") + '">Concours</button></div>' : "")
      + chaleur(source === "connexions" ? GJ : GC, source === "connexions" ? "présences" : "actions"), i++);

    // Inscriptions cumulées.
    let cumul = F.filter(f => f.inscrit && jourDe(f.inscrit) < P.a).length;
    const C = PJ.map(x => ({ d: x.d, n: (cumul += x.ins), i: x.ins, obj: S.liste }));
    s += '<div class="tdb-grille g2b">'
      + sec("🧪", "Inscriptions", inscritsFin + " sur " + S.liste + " noms de la liste au " + date(P.b) + (S.liste - inscritsFin > 0 ? " ; encore " + (S.liste - inscritsFin) + " à convaincre." : " ; lot complet."),
        legende([{ l: "Fiches créées (cumul)", c: "#0E9F87" }, { l: "Objectif : " + S.liste, c: "#C9A24B" }]) + courbe(C, [{ l: "Fiches", c: "#0E9F87", val: x => x.n, aire: true }, { l: "Objectif", c: "#C9A24B", val: x => x.obj, fin: true, tirets: true }], x => court(x.d), x => "<b>" + date(x.d) + "</b><br>" + pl(x.n, "fiche", "fiches") + " au total" + (x.i ? "<br>+" + x.i + " ce jour-là" : "")), i++)
      + sec("🎮", "Jeux : note moyenne", "Meilleure note de chaque joueur (sur 10), portes de jeu lancées sur la période.",
        (QP.filter(q => q.notes.length).length ? barresH(QP.filter(q => q.notes.length).sort((a, b) => a.n - b.n).map(q => ({ l: "Porte " + q.n + " · " + TYPES[q.type], v: moyenne(q.notes), txt: dec(moyenne(q.notes), 1) + "/10 · " + q.notes.length + " j.", tip: "<b>Porte " + q.n + "</b><br>moyenne " + dec(moyenne(q.notes), 1) + "/10, médiane " + dec(mediane(q.notes), 1) + "<br>" + pl(q.notes.length, "joueur", "joueurs") + (q.libres ? "<br>" + pl(q.libres, "essai libre", "essais libres") : "") })), 10) : '<p class="tdb-vide">Aucune partie notée sur la période.</p>'), i++)
      + "</div>";

    // Portes et brigades.
    s += '<div class="tdb-grille' + (S.brigades ? " g3" : "") + '">'
      + sec("🚪", "Les 25 portes", "Part des " + pl(inscritsFin, "inscrit", "inscrits") + " ayant lancé chaque porte sur la période ; liseré vert : gouttes du sapin déclarées (non datées).",
        '<div class="tdb-cal">' + Array.from({ length: 25 }, (_, k) => {
          const n = k + 1, q = portes[n], f = q ? pc(q.lances, inscritsFin) : 0, fond = q ? teinte(f, 100) : "";
          const g = F.filter(x => (x.gouttes || []).includes(n)).length, gp = pc(g, inscritsFin);
          const info = "<b>Porte " + n + (q ? " · " + TYPES[q.type] : "") + "</b><br>" + (q ? pl(q.lances, "joueur", "joueurs") + " (" + f + " %)" + (q.notes.length ? "<br>note moyenne " + dec(moyenne(q.notes), 1) + "/10" : "") + (q.durees.length ? "<br>réponse médiane " + dec(mediane(q.durees), 1) + " s" : "") + (q.libres ? "<br>" + pl(q.libres, "essai libre", "essais libres") : "") : "pas lancée sur la période") + "<br>Goutte : " + g + " (" + gp + " %)";
          return "<div" + (q || g ? ' style="background:' + (fond || "#FAF7F0") + ";color:" + encre(fond) + '"' : ' class="vide"') + tip(info, info.replace(/<[^>]+>/g, " ")) + "><b>" + n + "</b>" + (q ? "<small>" + f + " %</small>" : "<small>&nbsp;</small>") + '<span class="t">' + (q ? TYPES[q.type] : "") + "</span>" + (gp ? '<i class="gt" style="width:' + gp + '%"></i>' : "") + "</div>";
        }).join("") + "</div>", i++)
      + (S.brigades ? brigades(F, i++) : "")
      + "</div>";

    // Joueurs (nominatif).
    const cles = { presence: "jours de présence", connexions: "connexions", actions: "actions", portes: "portes", note: "note moyenne", derniere: "dernière activité", nom: "nom" };
    if (!journal && tri === "connexions") tri = "presence";
    if (!cles[tri]) tri = "presence";
    const val = (f, k) => (k === "connexions" ? f.m.cx : k === "actions" ? f.m.actions : k === "portes" ? f.m.portes : k === "note" ? (moyenne(f.m.notes) || 0) : k === "presence" ? f.m.presence : k === "derniere" ? f.derniere : f.nom);
    const L = F.slice().sort((a, b) => (tri === "nom" ? a.nom.localeCompare(b.nom, "fr") : tri === "derniere" ? String(b.derniere).localeCompare(String(a.derniere)) : val(b, tri) - val(a, tri)) || a.nom.localeCompare(b.nom, "fr"));
    lignesCsv = L.map(f => [f.nom, f.pseudo, f.gr, f.b === null || f.b === undefined ? "" : "Brigade " + (f.b + 1), f.inscrit ? jourDe(f.inscrit) : "", f.m.cx, f.m.joursCx, f.m.presence, f.m.actions, f.m.portes, dec(moyenne(f.m.notes), 1), dec(mediane(f.m.durees), 1), (f.gouttes || []).length, Object.values(f.libres || {}).reduce((a, x) => a + x, 0), f.derniere]);
    s += sec("👥", "Joueurs", "Sur la période (" + (P.a === P.b ? date(P.a) : date(P.a) + " – " + date(P.b)) + "), classés par " + cles[tri] + ". Gouttes et essais libres : totaux non datés. Données nominatives : à ne pas diffuser.",
      '<div class="tdb-outils"><label for="tdbTri">Trier par</label><select id="tdbTri">' + Object.keys(cles).filter(k => journal || k !== "connexions").map(k => '<option value="' + k + '"' + (k === tri ? " selected" : "") + ">" + cles[k] + "</option>").join("") + '</select><button class="tdb-btn disc petit" type="button" data-a="csv" title="Fichier nominatif : à garder pour vous">Exporter (CSV)</button></div>'
      + '<div class="tdb-table"><table class="tdb-joueurs"><thead><tr><th>#</th><th>Joueur</th>' + (S.tous ? "<th>Groupe</th>" : "") + (S.brigades ? "<th>Brigade</th>" : "") + "<th>Inscrit le</th>" + (journal ? '<th class="n">Connexions</th>' : "") + '<th class="n">Jours de présence</th><th class="n">Actions</th><th class="n">Portes</th><th class="n">Note moy.</th><th class="n">Réponse méd.</th><th class="n">Gouttes</th><th class="n">Essais libres</th><th>Dernière activité</th></tr></thead><tbody>'
      + L.map((f, k) => "<tr" + (f.m.presence ? "" : ' class="inactif"') + "><td>" + (k + 1) + '</td><td><span class="mini">' + meeple(f) + '</span><span class="qui">' + h(f.nom) + (f.liste ? "" : ' <small title="Fiche hors liste">(hors liste)</small>') + (f.pseudo && f.pseudo !== f.nom ? "<small>" + h(f.pseudo) + "</small>" : "") + "</span></td>" + (S.tous ? "<td>" + h(f.gr) + "</td>" : "") + (S.brigades ? "<td>" + (f.b === null || f.b === undefined ? "–" : "Brigade " + (f.b + 1)) + "</td>" : "") + "<td>" + (f.inscrit ? date(jourDe(f.inscrit)) : "") + "</td>"
        + (journal ? '<td class="n">' + f.m.cx + "</td>" : "") + '<td class="n">' + f.m.presence + '</td><td class="n">' + f.m.actions + '</td><td class="n">' + f.m.portes + '</td><td class="n">' + dec(moyenne(f.m.notes), 1) + '</td><td class="n">' + (f.m.durees.length ? dec(mediane(f.m.durees), 1) + " s" : "–") + '</td><td class="n">' + (f.gouttes || []).length + '</td><td class="n">' + Object.values(f.libres || {}).reduce((a, x) => a + x, 0) + "</td><td>" + (f.derniere ? date(f.derniere) : "jamais") + "</td></tr>").join("")
      + "</tbody></table></div>", i++);

    if (S.nonInscrits.length) s += sec("📋", "Pas encore inscrits", pl(S.nonInscrits.length, "nom de la liste", "noms de la liste") + " sans fiche (" + nom(groupeVu) + ").", '<ul class="tdb-puces">' + S.nonInscrits.map(n => "<li>" + h(n) + "</li>").join("") + "</ul>", i++);

    const c = corps();
    c.classList.toggle("tdb-anim", Boolean(anim));
    c.innerHTML = s;
    const sel = racine.querySelector("#tdbTri");
    if (sel) sel.addEventListener("change", () => { tri = sel.value; garderPlace(() => rendu(false)); });
    const per = racine.querySelector("#tdbPer");
    if (per) per.addEventListener("change", () => { periode = per.value; if (periode === "perso" && !du) { du = P.a; au = P.b; } garderPlace(() => rendu(false)); });
    ["tdbDu", "tdbAu"].forEach(id => { const x = racine.querySelector("#" + id); if (x) x.addEventListener("change", () => { if (/^\d{4}-\d{2}-\d{2}$/.test(x.value)) { if (id === "tdbDu") du = x.value; else au = x.value; garderPlace(() => rendu(false)); } }); });
    racine.querySelectorAll("[data-gr]").forEach(b => b.addEventListener("click", () => { groupeVu = b.getAttribute("data-gr"); garderPlace(() => rendu(false)); }));
    racine.querySelectorAll("[data-src]").forEach(b => b.addEventListener("click", () => { source = b.getAttribute("data-src"); garderPlace(() => rendu(false)); }));
    racine.querySelector(".tdb-sous").textContent = "Fréquentation du site · " + nom(groupeVu) + " · " + (P.a === P.b ? date(P.a) : "du " + date(P.a) + " au " + date(P.b));
    csvNom = "tableau-de-bord-" + (groupeVu) + "-" + P.a + "-" + P.b + ".csv";
    dessinerMeeples();
  }
  const garderPlace = f => { const y = racine.scrollTop; f(); racine.scrollTop = y; };
  // Export du tableau des joueurs de la période (fichier nominatif, enregistré sur l'appareil seulement).
  let lignesCsv = [], csvNom = "tableau-de-bord.csv";
  function exporter() {
    const tete = ["Joueur", "Pseudo", "Groupe", "Brigade", "Inscrit le", "Connexions", "Jours connectés", "Jours de présence", "Actions", "Portes", "Note moyenne", "Réponse médiane (s)", "Gouttes", "Essais libres", "Dernière activité"];
    const cel = v => { const t = String(v == null ? "" : v); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const txt = "﻿" + [tete].concat(lignesCsv).map(L => L.map(cel).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = csvNom; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // Brigades (groupe principal) : membres, actifs et portes de la période.
  function brigades(F, i) {
    const B = [0, 1, 2, 3, 4].map(b => { const M = F.filter(f => f.b === b); return { b, membres: M.length, actifs: M.filter(f => f.m.presence).length, portes: M.reduce((a, f) => a + f.m.portes, 0), actions: M.reduce((a, f) => a + f.m.actions, 0) }; });
    const maxB = Math.max(1, ...B.map(b => b.membres));
    return sec("🛡️", "Brigades", "Membres, actifs et portes lancées par membre sur la période.",
      '<div class="tdb-brig">' + B.map(b => '<div class="tdb-b"><span class="ec" style="background:' + BRIG[b.b] + '">' + (b.b + 1) + "</span><div><b>Brigade " + (b.b + 1) + '</b> <span class="ch">' + pl(b.membres, "membre", "membres") + " · " + pl(b.actifs, "actif", "actifs") + "</span>"
        + '<div class="jauge"' + tip("<b>Brigade " + (b.b + 1) + "</b><br>" + pl(b.actifs, "actif", "actifs") + " sur " + b.membres + "<br>" + pl(b.actions, "action", "actions"), "Brigade " + (b.b + 1) + " : " + pl(b.actifs, "actif", "actifs") + " sur " + b.membres) + '><i style="width:' + pc(b.actifs, maxB) + "%;background:" + BRIG[b.b] + '"></i></div></div><div class="pt"><b>' + (b.membres ? dec(b.portes / b.membres, 1) : "0") + "</b>portes / membre</div></div>").join("") + "</div>", i);
  }

  // Podium : les trois premiers de la période par connexions (journal), sinon par jours de présence.
  function podium(F, journal, i) {
    const parC = journal && F.some(f => f.m.cx);
    const v = f => (parC ? f.m.cx : f.m.presence);
    const T = F.filter(f => v(f) > 0).sort((a, b) => v(b) - v(a) || b.m.actions - a.m.actions).slice(0, 3);
    const unite = parC ? ["connexion", "connexions"] : ["jour de présence", "jours de présence"];
    if (!T.length) return sec("🏆", "Podium des plus assidus", "", '<p class="tdb-vide">Personne sur le podium pour cette période.</p>', i);
    const place = [T[1], T[0], T[2]], rang = [2, 1, 3];
    return sec("🏆", "Podium des plus assidus", "Classés par " + unite[1] + " sur la période. Nominatif : à ne pas diffuser.",
      '<div class="tdb-podium">' + place.map((j, k) => (j ? '<div class="tdb-marche p' + rang[k] + '" style="--k:' + (3 - rang[k]) + '"><div class="mp">' + meeple(j) + '</div><div class="nom">' + h(j.pseudo || j.nom) + '</div><div class="val">' + pl(v(j), unite[0], unite[1]) + '</div><div class="bloc">' + rang[k] + "</div></div>" : "<div></div>")).join("") + '</div><div class="tdb-sol"></div>', i);
  }

  const corps = () => racine.querySelector(".tdb-corps");
  function porte(msg, err) {
    corps().classList.remove("tdb-anim");
    corps().innerHTML = '<form class="tdb-porte" autocomplete="off"><label for="tdbCode"><b>Code d\'administration</b></label>'
      + '<input id="tdbCode" type="password" autocomplete="off" required maxlength="64" spellcheck="false">'
      + '<button class="tdb-btn" type="submit">Ouvrir le tableau</button><p class="tdb-msg' + (err ? " err" : "") + '" role="status">' + h(msg || "") + "</p></form>";
    const f = corps().querySelector("form"), inp = f.querySelector("input");
    f.addEventListener("submit", e => { e.preventDefault(); charger(inp.value, true); });
    setTimeout(() => inp.focus(), 30);
  }
  async function charger(c, anim) {
    const m = racine.querySelector(".tdb-msg");
    if (m) { m.textContent = "Ouverture…"; m.className = "tdb-msg"; }
    let r;
    try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ admin: c, action: "stats" }) }); } catch (e) { r = null; }
    if (!racine) return;
    if (r && r.status === 401) { code = ""; return porte("Code inconnu.", true); }
    if (!r || !r.ok) return porte(r && r.status === 503 ? "Le serveur du tableau n'est pas configuré." : "Le serveur ne répond pas. Réessayez dans un instant.", true);
    let j;
    try { j = await r.json(); } catch (e) { return porte("Réponse illisible du serveur.", true); }
    code = c; donnees = j;
    try { localStorage.setItem(TEMOIN, "1"); } catch (e) {}
    window.dispatchEvent(new Event("pm-tdb"));
    rendu(anim);
  }

  function fermer() {
    if (!racine) return;
    racine.remove(); racine = null; bulle = null;
    document.documentElement.style.overflow = avant || "";
    document.removeEventListener("keydown", clavier);
    if (location.hash === "#tableau-de-bord") { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  }
  const clavier = e => { if (e.key === "Escape") fermer(); };

  function ouvrir() {
    if (racine) return;
    if (!document.getElementById("tdbStyle")) { const st = document.createElement("style"); st.id = "tdbStyle"; st.textContent = CSS; document.head.appendChild(st); }
    racine = document.createElement("div");
    racine.className = "tdb"; racine.setAttribute("role", "dialog"); racine.setAttribute("aria-modal", "true"); racine.setAttribute("aria-label", "Tableau de bord de fréquentation");
    racine.innerHTML = '<div class="tdb-boite"><header class="tdb-tete"><div class="tdb-tete-l"><div><p class="tdb-lot">Lot N26 · contrôle de la fréquentation</p><h2>Tableau de bord</h2><p class="tdb-sous">Réservé à l\'administration</p></div><button class="tdb-x" type="button" aria-label="Fermer">×</button></div></header>'
      + '<div class="tdb-corps"></div>'
      + '<div class="tdb-pied"><button class="tdb-btn disc" type="button" data-a="oublier">Retirer le bouton de cet appareil</button><button class="tdb-btn" type="button" data-a="maj">Actualiser</button></div></div>';
    racine.addEventListener("click", e => {
      if (e.target === racine || e.target.closest(".tdb-x")) return fermer();
      const a = e.target.closest("[data-a]");
      if (!a) return;
      if (a.dataset.a === "maj") { if (code) charger(code, false); else porte(); }
      if (a.dataset.a === "csv") exporter();
      if (a.dataset.a === "oublier") { try { localStorage.removeItem(TEMOIN); } catch (x) {} window.dispatchEvent(new Event("pm-tdb")); fermer(); }
    });
    const pointe = e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) montrer(b, e.clientX, e.clientY); else cacher(); };
    racine.addEventListener("pointermove", pointe);
    racine.addEventListener("pointerdown", pointe);
    racine.addEventListener("focusin", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) { const r = b.getBoundingClientRect(); montrer(b, r.left + r.width / 2, r.top); } else cacher(); });
    racine.addEventListener("scroll", cacher, { passive: true });
    document.body.appendChild(racine);
    avant = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", clavier);
    racine.querySelector(".tdb-x").focus();
    if (code) charger(code, true); else porte();
  }

  window.PharmacoTableau = { ouvrir, fermer };
})();
