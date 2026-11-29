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

  let code = "", donnees = null, tri = "joursActifs", source = "", racine = null, avant = null;

  const CSS = `
.tdb{--v:#26076D;--j:#ECD567;--o:#EC7739;--fond:#FBF7EE;--carte:#fff;--doux:#5F5478;--trait:#E7E0F0;--serie:#5B3CC4;
  position:fixed;inset:0;z-index:1000;background:rgba(38,7,109,.55);display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;overscroll-behavior:contain;
  font:15px/1.45 Urbanist,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--v)}
.tdb *{box-sizing:border-box}
.tdb-boite{background:var(--fond);width:min(1180px,100%);min-height:100%;padding:0 0 36px;position:relative;overflow:hidden}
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
.tdb-outils{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px;font-size:13.5px}
.tdb-puces{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.tdb-puces li{border:2px solid var(--v);border-radius:999px;padding:3px 10px;font-size:13px;background:#FFF8DC}
.tdb details summary{cursor:pointer;color:var(--doux);font-size:13px;margin-top:8px}
.tdb-off{background:#FFF4D6;border:2px dashed #C9A24B;border-radius:14px;padding:10px 12px;font-size:13.5px;margin:0}
.tdb-pied{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-top:10px;padding:0 16px}
@media(min-width:760px){.tdb-pied{padding:0 28px}}
.tdb-bulle{position:fixed;z-index:1001;pointer-events:none;background:var(--v);color:#fff;font-size:12.5px;line-height:1.35;padding:7px 10px;border-radius:10px;max-width:250px;box-shadow:0 3px 0 rgba(0,0,0,.25)}
.tdb-vide{color:var(--doux);font-size:13.5px;margin:8px 0}
/* Entrées animées, coupées en mouvement réduit */
@keyframes tdbMonte{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes tdbTrace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes tdbFond{from{opacity:0}to{opacity:1}}
@keyframes tdbPousse{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.tdb-anim .tdb-tuile,.tdb-anim .tdb-sec{animation:tdbMonte .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 60ms)}
.tdb-anim .trace{stroke-dasharray:1;animation:tdbTrace 1.1s ease-out .25s both}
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
      svg += '<path class="trace" pathLength="1" d="' + ligne + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.fin ? 2 : 3) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.tirets ? ' stroke-dasharray="6 5"' : "") + ' vector-effect="non-scaling-stroke"/>';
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
    return '<svg class="tdb-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="aire" d="' + d + ' L100 30 L0 30Z" fill="' + c + '" fill-opacity=".18"/><path class="trace" pathLength="1" d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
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

  /* ---------- Mise en page ---------- */
  const sec = (icone, titre, note, corps, i) => '<section class="tdb-sec" style="--i:' + (i || 0) + '"><h3><i aria-hidden="true">' + icone + "</i>" + h(titre) + "</h3>" + (note ? '<p class="tdb-note">' + note + "</p>" : "") + corps + "</section>";

  function rendu(anim) {
    const D = donnees, R = D.resume, ins = R.inscrits, liste = R.liste || ins;
    const JJ = D.journal && D.journal.allume && D.journal.jours && D.journal.jours.length ? suite(D.journal.jours, { connexions: 0, joueurs: 0, anonymes: 0, modules: {}, appareils: { t: 0, o: 0 }, heures: new Array(24).fill(0) }) : null;
    const derniers = (L, n, cle) => { const M = Object.fromEntries(L.map(x => [x.d, x])); const out = []; for (let k = n - 1; k >= 0; k--) { const d = ajoute(D.auj, -k); out.push(M[d] ? M[d][cle] || 0 : 0); } return out; };
    const jAuj = JJ && JJ.find(x => x.d === D.auj);
    let i = 0, s = "";

    // Tuiles.
    s += '<div class="tdb-tuiles">'
      + '<div class="tdb-tuile t1" style="--i:' + i++ + '">' + anneauProgres(liste ? R.inscritsListe / liste : 0, pc(R.inscritsListe, liste) + " %", "#ECD567")
      + '<div><span class="lab" style="color:#ECD567">Inscriptions</span><br><b>' + R.inscritsListe + '</b><span style="font:800 20px Bricolage Grotesque,sans-serif"> / ' + liste + "</span><br><small>" + (ins > R.inscritsListe ? pl(ins - R.inscritsListe, "fiche hors liste", "fiches hors liste") : "fiches sur la liste") + "</small></div></div>"
      + '<div class="tdb-tuile t2" style="--i:' + i++ + '"><span class="lab">Connexions du jour</span><b>' + (JJ ? (jAuj ? jAuj.connexions : 0) : "–") + "</b>" + (JJ ? etincelle(derniers(JJ, 14, "connexions"), "#26076D") + "<small>14 derniers jours</small>" : "<small>journal éteint</small>") + "</div>"
      + '<div class="tdb-tuile t3" style="--i:' + i++ + '"><span class="lab">Actifs aujourd\'hui</span><b>' + R.actifsAuj + "</b>" + etincelle(derniers(D.jours, 14, "joueurs"), "#0E9F87") + "<small>dans le concours</small></div>"
      + '<div class="tdb-tuile t4" style="--i:' + i++ + '"><span class="lab">Actifs sur 7 jours</span><b>' + R.actifs7 + "</b><small>" + pc(R.actifs7, ins) + " % des " + pl(ins, "inscrit", "inscrits") + "</small></div>"
      + '<div class="tdb-tuile t5" style="--i:' + i++ + '"><span class="lab">Sapin et palmarès</span><div class="tdb-double"><div><b>' + R.gouttes + "</b><br><small>gouttes</small></div><div><b>" + R.votes + "</b><br><small>votes</small></div></div></div>"
      + "</div>";

    // Fréquentation (journal).
    if (JJ) {
      const M = Object.fromEntries(MODULES.map(m => [m[0], 0])), A = { t: 0, o: 0 };
      JJ.forEach(x => { for (const k in x.modules) if (k in M) M[k] += x.modules[k]; A.t += x.appareils.t; A.o += x.appareils.o; });
      const tot = JJ.reduce((a, x) => a + x.connexions, 0);
      const S = [{ l: "Connexions", c: "#5B3CC4", val: x => x.connexions, aire: true }, { l: "Joueurs identifiés", c: "#E8702A", val: x => x.joueurs, fin: true }];
      s += '<div class="tdb-grille g2">'
        + sec("📈", "Connexions par jour", nb(tot) + " connexions depuis l'allumage du journal, en temps réel.", legende(S) + courbe(JJ, S, x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.connexions, "connexion", "connexions") + "<br>" + pl(x.joueurs, "joueur identifié", "joueurs identifiés") + (x.anonymes ? "<br>" + x.anonymes + " sans joueur identifié" : "")), i++)
        + sec("🧭", "Modules ouverts", "Joueurs-jours ayant ouvert chaque module.", anneau(MODULES.map(m => ({ l: m[1], v: M[m[0]], c: m[2] })), Object.values(M).reduce((a, v) => a + v, 0), "ouvertures"), i++)
        + "</div>";
      s += '<div class="tdb-grille g2b">'
        + sec("📱", "Téléphone ou ordinateur", "Joueurs-jours par type d'appareil.", anneau([{ l: "Téléphone", v: A.t, c: "#5B3CC4" }, { l: "Ordinateur", v: A.o, c: "#E8702A" }], A.t + A.o, "joueurs-jours"), i++)
        + podium(i++)
        + "</div>";
    } else {
      s += sec("📈", "Connexions et modules", "", '<p class="tdb-off">' + (D.journal && D.journal.allume ? "Journal allumé, aucune connexion reçue pour l'instant." : "Journal des connexions éteint. Pour l'allumer, ajouter la variable STATS_JOURNAL=1 au projet Vercel, puis redéployer.") + "</p>", i++);
      s += '<div class="tdb-grille g2b">' + podium(i++) + sec("⏰", "Heures d'activité du concours", "Actions datées, sans nom, heure de Paris.", courbe(D.heures.map((v, k) => ({ k, v })), [{ l: "Actions", c: "#5B3CC4", val: x => x.v, aire: true }], x => x.k + "h", x => "<b>" + x.k + " h</b><br>" + pl(x.v, "action", "actions")), i++) + "</div>";
    }

    // Carte de chaleur.
    const GJ = JJ ? Object.fromEntries(JJ.map(x => [x.d, x.heures])) : null;
    if (!source) source = GJ ? "connexions" : "concours";
    if (!GJ) source = "concours";
    s += sec("🔥", "Quand vient-on ?", source === "connexions" ? "Appareils connectés à chaque heure (une fois par heure et par jour), sans nom, heure de Paris." : "Actions du concours (lancements, réponses, tentatives, enquête) par heure, sans nom, heure de Paris.",
      (GJ ? '<div class="tdb-seg" role="group" aria-label="Source"><button type="button" data-src="connexions" aria-pressed="' + (source === "connexions") + '">Connexions</button><button type="button" data-src="concours" aria-pressed="' + (source === "concours") + '">Concours</button></div>' : "")
      + chaleur(source === "connexions" ? GJ : D.grille, source === "connexions" ? "présences" : "actions"), i++);

    // Inscriptions et activité du concours.
    const J = suite(D.jours.filter(x => x.joueurs || x.inscriptions || x.votes || x.actions), { joueurs: 0, actions: 0, inscriptions: 0, votes: 0 });
    let cumul = 0;
    const C = J.map(x => ({ d: x.d, n: (cumul += x.inscriptions), j: x.joueurs, a: x.actions, i: x.inscriptions, v: x.votes }));
    s += '<div class="tdb-grille g2b">'
      + sec("🧪", "Inscriptions", R.inscritsListe + " sur " + liste + " noms de la liste ; " + (liste - R.inscritsListe > 0 ? "encore " + (liste - R.inscritsListe) + " à convaincre." : "lot complet."),
        legende([{ l: "Fiches créées (cumul)", c: "#0E9F87" }, { l: "Objectif : " + liste, c: "#C9A24B" }]) + courbe(C.map(x => Object.assign({ obj: liste }, x)), [{ l: "Fiches", c: "#0E9F87", val: x => x.n, aire: true }, { l: "Objectif", c: "#C9A24B", val: x => x.obj, fin: true, tirets: true }], x => court(x.d), x => "<b>" + date(x.d) + "</b><br>" + pl(x.n, "fiche", "fiches") + " au total" + (x.i ? "<br>+" + x.i + " ce jour-là" : "")), i++)
      + sec("🎯", "Joueurs actifs par jour", "Au moins une action datée dans le concours.",
        legende([{ l: "Joueurs actifs", c: "#5B3CC4" }]) + courbe(C, [{ l: "Joueurs actifs", c: "#5B3CC4", val: x => x.j, aire: true }], x => court(x.d), x => "<b>" + jourSem(x.d) + " " + date(x.d) + "</b><br>" + pl(x.j, "joueur actif", "joueurs actifs") + "<br>" + pl(x.a, "action", "actions") + (x.v ? "<br>" + pl(x.v, "vote", "votes") : ""))
        + "<details><summary>Voir en tableau</summary><div class=\"tdb-table\"><table><thead><tr><th>Jour</th><th class=\"n\">Actifs</th><th class=\"n\">Actions</th><th class=\"n\">Inscriptions</th><th class=\"n\">Votes</th></tr></thead><tbody>"
        + C.slice().reverse().map(x => "<tr><td>" + date(x.d) + '</td><td class="n">' + x.j + '</td><td class="n">' + x.a + '</td><td class="n">' + x.i + '</td><td class="n">' + x.v + "</td></tr>").join("") + "</tbody></table></div></details>", i++)
      + "</div>";

    // Portes et brigades.
    const maxB = Math.max(1, ...D.brigades.map(b => b.membres));
    s += '<div class="tdb-grille g3">'
      + sec("🚪", "Les 25 portes", "Part des " + pl(ins, "inscrit", "inscrits") + " ayant lancé chaque porte ; liseré vert : gouttes du sapin déclarées.",
        '<div class="tdb-cal">' + D.portes.map(p => {
          const f = pc(p.lances, ins), fond = p.lances ? teinte(f, 100) : "", g = pc(D.gouttes[p.n - 1] || 0, ins);
          const info = "<b>Porte " + p.n + (p.type ? " · " + TYPES[p.type] : "") + "</b><br>" + pl(p.lances, "joueur", "joueurs") + " (" + f + " %)" + (p.libres ? "<br>" + pl(p.libres, "essai libre", "essais libres") : "") + "<br>Goutte : " + (D.gouttes[p.n - 1] || 0) + " (" + g + " %)";
          return "<div" + (p.lances || D.gouttes[p.n - 1] ? ' style="background:' + (fond || "#FAF7F0") + ";color:" + encre(fond) + '"' : ' class="vide"') + tip(info, info.replace(/<[^>]+>/g, " ")) + "><b>" + p.n + "</b>" + (p.lances ? "<small>" + f + " %</small>" : "<small>&nbsp;</small>") + '<span class="t">' + (p.type ? TYPES[p.type] : "") + "</span>" + (g ? '<i class="gt" style="width:' + g + '%"></i>' : "") + "</div>";
        }).join("") + "</div>", i++)
      + sec("🛡️", "Brigades", "Membres, actifs sur 7 jours et portes jouées par membre.",
        '<div class="tdb-brig">' + D.brigades.map(b => '<div class="tdb-b"><span class="ec" style="background:' + BRIG[b.b] + '">' + (b.b + 1) + "</span><div><b>Brigade " + (b.b + 1) + '</b> <span class="ch">' + pl(b.membres, "membre", "membres") + " · " + b.actifs + " actifs</span>"
          + '<div class="jauge"' + tip("<b>Brigade " + (b.b + 1) + "</b><br>" + b.actifs + " actifs sur " + b.membres, "Brigade " + (b.b + 1) + " : " + b.actifs + " actifs sur " + b.membres) + '><i style="width:' + pc(b.actifs, maxB) + "%;background:" + BRIG[b.b] + '"></i></div></div><div class="pt"><b>' + (b.membres ? (b.portes / b.membres).toFixed(1).replace(".", ",") : "0") + "</b>portes / membre</div></div>").join("") + "</div>", i++)
      + "</div>";

    // Joueurs (nominatif).
    const avecC = D.joueurs.some(j => j.connexions);
    const cles = { joursActifs: "jours actifs", portes: "portes jouées", derniere: "dernière activité", connexions: "connexions", nom: "nom" };
    if (!avecC && tri === "connexions") tri = "joursActifs";
    const val = (j, k) => (k === "connexions" ? (j.connexions ? j.connexions.connexions : 0) : k === "nom" ? j.nom : j[k] || 0);
    const L = D.joueurs.slice().sort((a, b) => (tri === "nom" ? a.nom.localeCompare(b.nom, "fr") : val(b, tri) - val(a, tri) || a.nom.localeCompare(b.nom, "fr")));
    s += sec("👥", "Joueurs", "Classement par " + cles[tri] + ". Données nominatives : à ne pas diffuser.",
      '<div class="tdb-outils"><label for="tdbTri">Trier par</label><select id="tdbTri">' + Object.keys(cles).filter(k => avecC || k !== "connexions").map(k => '<option value="' + k + '"' + (k === tri ? " selected" : "") + ">" + cles[k] + "</option>").join("") + "</select></div>"
      + '<div class="tdb-table"><table><thead><tr><th>#</th><th>Joueur</th><th>Pseudo</th><th>Brigade</th><th>Inscrit le</th>' + (avecC ? '<th class="n">Connexions</th><th class="n">Jours connectés</th>' : "") + '<th class="n">Jours actifs</th><th class="n">Portes</th><th class="n">Gouttes</th><th class="n">Essais libres</th><th class="n">Enquête</th><th>Dernière activité</th></tr></thead><tbody>'
      + L.map((j, k) => "<tr><td>" + (k + 1) + '</td><td><span class="mini">' + meeple(j) + "</span>" + h(j.nom) + (j.liste ? "" : ' <small title="Fiche hors liste">(hors liste)</small>') + "</td><td>" + h(j.pseudo) + "</td><td>" + (j.b === null ? "?" : "Brigade " + (j.b + 1)) + "</td><td>" + (j.inscrit ? quand(j.inscrit) : "") + "</td>"
        + (avecC ? '<td class="n">' + (j.connexions ? j.connexions.connexions : 0) + '</td><td class="n">' + (j.connexions ? j.connexions.jours : 0) + "</td>" : "")
        + '<td class="n">' + j.joursActifs + '</td><td class="n">' + j.portes + '</td><td class="n">' + j.gouttes + '</td><td class="n">' + j.libres + '</td><td class="n">' + j.enquete + "</td><td>" + quand(j.derniere) + "</td></tr>").join("")
      + "</tbody></table></div>", i++);

    if (D.nonInscrits.length) s += sec("📋", "Pas encore inscrits", pl(D.nonInscrits.length, "nom de la liste", "noms de la liste") + " sans fiche.", '<ul class="tdb-puces">' + D.nonInscrits.map(n => "<li>" + h(n) + "</li>").join("") + "</ul>", i++);

    const c = corps();
    c.classList.toggle("tdb-anim", Boolean(anim));
    c.innerHTML = s;
    const sel = racine.querySelector("#tdbTri");
    if (sel) sel.addEventListener("change", () => { tri = sel.value; garderPlace(() => rendu(false)); });
    racine.querySelectorAll("[data-src]").forEach(b => b.addEventListener("click", () => { source = b.getAttribute("data-src"); garderPlace(() => rendu(false)); }));
    racine.querySelector(".tdb-sous").textContent = "Fréquentation du site · données du " + jourSem(D.auj) + " " + date(D.auj) + ", calculées à l'ouverture";
    dessinerMeeples();
  }
  const garderPlace = f => { const y = racine.scrollTop; f(); racine.scrollTop = y; };

  // Podium : les trois premiers par connexions (journal), sinon par jours actifs dans le concours.
  function podium(i) {
    const D = donnees, parC = D.joueurs.some(j => j.connexions);
    const v = j => (parC ? (j.connexions ? j.connexions.connexions : 0) : j.joursActifs);
    const T = D.joueurs.filter(j => v(j) > 0).sort((a, b) => v(b) - v(a) || (b.derniere || 0) - (a.derniere || 0)).slice(0, 3);
    const unite = parC ? ["connexion", "connexions"] : ["jour actif", "jours actifs"];
    if (!T.length) return sec("🏆", "Podium des plus assidus", "", '<p class="tdb-vide">Personne sur le podium pour l\'instant.</p>', i);
    const place = [T[1], T[0], T[2]], rang = [2, 1, 3];
    return sec("🏆", "Podium des plus assidus", "Classés par " + unite[1] + ". Nominatif : à ne pas diffuser.",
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
