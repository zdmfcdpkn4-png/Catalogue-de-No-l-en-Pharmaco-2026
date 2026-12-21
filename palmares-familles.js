/* Fenêtre « Détail par famille » du palmarès (demande du pharmacien, 13 décembre ; maquette A en relief validée le 13 décembre).
   Chargée à la demande par palmares.js au premier toucher du bouton « Détail par famille », sans rien changer au palmarès :
   PharmacoFamilles.ouvrir({ lire, av, emb, nomB, brigade, retour }). Lecture seule : `lire()` rend l'état de /api/enigme lu
   avec `detail: true` (contrat arrêté avec l'orchestration : `epreuves`, `ev`, `pqq`, `pct`, `pbt` par joueur, `fam` par brigade).
   Six familles : Général, Questions, Pharmadoku (casse-tête du sapin), Blind test, Jeux d'adresse, Enquête. Par famille : les épreuves parues en
   carrousel, de la plus récente à la plus ancienne (podium, ligne du joueur identifié), puis le classement des joueurs ou des
   brigades ; chaque ligne s'ouvre sur son relevé (épreuve par épreuve pour un joueur, apport de chaque membre pour une brigade).
   Blind test : paliers de vitesse pour les deux séances (décision du pharmacien, 13 décembre). Une épreuve encore rejouable est
   marquée « provisoire ». Plein écran sur téléphone, au centre sur ordinateur ; « Fermer », Échap, un toucher à côté ou un
   changement de page la referment. Jetons des familles : img/palmares/famille-*.svg. Mouvement réduit : rien ne bouge.
   Rien de l'enquête au-delà des points.
   Onglet « Profils » (demande du pharmacien, 18 décembre, proposition A) : répartition anonyme des trois profils du test de la
   goutte du 18 (« Bilan de conformité »), hors points : trois récipients qui se remplissent, composition par brigade façon notice ;
   présent seulement si l'état porte `bilan` ({ n: [n0, n1, n2], moi?, brigades?: [{ b, n }] }, servi par l'orchestration) ;
   ouvert d'office à la première ouverture qui le montre (clé pm-profils-vu). */
(() => {
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase();
  const fr = (v, d) => Number(v || 0).toLocaleString("fr-FR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const pts = (v, d) => fr(v, d) + (Math.abs(v || 0) < 2 ? " pt" : " pts");
  const pl = (n, s, p) => n + " " + (n > 1 ? p : s), ord = n => n + (n === 1 ? "er" : "e");
  const calme = () => Boolean(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const classer = (A, val) => { const S = A.map(x => ({ x, v: val(x) })).sort((a, b) => b.v - a.v); let r = 0; S.forEach((o, i) => { if (!i || o.v !== S[i - 1].v) r = i + 1; o.r = r; }); return S; };
  const pc = (v, m) => (m > 0 ? Math.max(0, Math.min(100, v / m * 100)) : 0);
  // Parts entières qui font 100 % (plus forts restes).
  const parts = V => { const t = V.reduce((s, v) => s + v, 0); if (!t) return V.map(() => 0); const R = V.map(v => v / t * 100), P = R.map(Math.floor); let reste = 100 - P.reduce((s, v) => s + v, 0); R.map((v, i) => [v - P[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (reste > 0) { P[i]++; reste--; } }); return P; };
  const FAM = [
    { k: "g", n: "Général", c: "#ECD567", f: "general" },
    { k: "q", n: "Questions", c: "#E5B4D9", f: "questions", det: "cases de cinq questions et questions des portes à deux épreuves" },
    { k: "c", n: "Pharmadoku", c: "#7FC8F2", f: "casse-tete", det: "grilles justes, séance par séance" },
    { k: "b", n: "Blind test", c: "#F49AC1", f: "blind-test", det: "par air reconnu, 3, 2 ou 1 point selon la vitesse, total ramené au plafond de la séance" },
    { k: "j", n: "Jeux d'adresse", c: "#EC7739", f: "adresse", det: "rang, meilleur score brut, tentatives" },
    { k: "e", n: "Enquête", c: "#8E72E0", f: "enquete", det: "points de l'enquête de la brigade, 40 au plus" },
    { k: "p", n: "Profils", c: "#59CF8B", f: "profils" }
  ];
  const F = Object.fromEntries(FAM.map(f => [f.k, f]));
  const COUL = ["#EC7739", "#8E72E0", "#ECD567", "#E5B4D9", "#59CF8B", "#4FB3E8", "#F27C6B", "#B9A6FF"];
  const jt = (k, cls) => '<img class="pf-jt' + (cls ? " " + cls : "") + '" src="img/palmares/famille-' + F[k].f + '.svg" alt="" width="64" height="64" decoding="async">';
  // Profils du test de la goutte du 18 (noms repris d'index.html), récipient de chacun : flacon contrôlé, poche, erlenmeyer.
  const PROF = [["Le Double Contrôle", "#8E72E0", "L'assurance qualité de la tablée."], ["La Perfusion continue", "#4FB3E8", "Le débit ne s'arrête jamais."], ["Le Lot expérimental", "#EC7739", "Une règle maison à chaque tour."]];
  const EXC = ["Conservateur : rigueur.", "Excipient à effet notoire : revanche.", "Peut contenir des traces de règles maison."];
  const profVu = () => { try { return localStorage.getItem("pm-profils-vu") === "1"; } catch (e) { return true; } };
  function recipient(k, niveau, dl) {
    const liq = (bas, haut, x, w, extra) => '<g class="pf-liq" style="animation-delay:' + dl + 's"><rect x="' + x + '" y="' + (bas - haut + 4) + '" width="' + w + '" height="' + (haut + 8) + '" fill="url(#pfl' + k + ')"/><path class="pf-vague" d="M' + (x - 6) + " " + (bas - haut + 4) + "q12-5 24 0t24 0 24 0 24 0 24 0v8H" + (x - 6) + 'Z" fill="#fff" opacity=".45"/>' + (extra || "") + "</g>";
    const grad = (a, b, c) => '<linearGradient id="pfl' + k + '" x1="0" x2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>';
    const ombre = rx => '<ellipse cx="60" cy="152" rx="' + rx + '" ry="5" fill="#26076D" opacity=".18"/>';
    if (k === 0) {
      const forme = "M38 46h44c8 0 12 4 12 12v72c0 8-4 12-12 12H38c-8 0-12-4-12-12V58c0-8 4-12 12-12Z", h = 92 * niveau;
      return '<svg viewBox="0 0 120 160" aria-hidden="true"><defs><clipPath id="pfc0"><path d="' + forme + '"/></clipPath>' + grad("#6E4BD8", "#9A80EC", "#5A3BC0") + "</defs>" + ombre(40)
        + '<g clip-path="url(#pfc0)">' + liq(138, h, 20, 80) + '</g><path d="' + forme + '" fill="none" stroke="#26076D" stroke-width="3.5"/>'
        + '<rect x="44" y="26" width="32" height="20" rx="3" fill="#FFFBF2" stroke="#26076D" stroke-width="3"/><rect x="40" y="14" width="40" height="14" rx="4" fill="#26076D"/><rect x="44" y="17" width="10" height="3" rx="1.5" fill="#fff" opacity=".5"/>'
        + '<rect x="30" y="78" width="60" height="30" rx="4" fill="#FFFBF2" stroke="#26076D" stroke-width="2.5"/><text x="60" y="92" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-weight="600" font-size="9" fill="#26076D">QC</text><path d="M44 99l4 4 8-9M62 99l4 4 8-9" fill="none" stroke="#1F7A4A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M34 62c0-6 2-9 6-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>';
    }
    if (k === 1) {
      const forme = "M32 22h56c6 0 9 3 9 9v62c0 10-8 18-18 18H41c-10 0-18-8-18-18V31c0-6 3-9 9-9Z", h = 80 * niveau;
      return '<svg viewBox="0 0 120 160" aria-hidden="true"><defs><clipPath id="pfc1"><path d="' + forme + '"/></clipPath>' + grad("#2D8FD0", "#7FC8F2", "#2A7FB8") + "</defs>" + ombre(30)
        + '<path d="M60 4v10" stroke="#26076D" stroke-width="3"/><circle cx="60" cy="16" r="5" fill="none" stroke="#26076D" stroke-width="3"/>'
        + '<g clip-path="url(#pfc1)">' + liq(110, h, 20, 80) + '</g><path d="' + forme + '" fill="none" stroke="#26076D" stroke-width="3.5"/>'
        + '<path d="M38 40h18M38 52h12M38 64h18M38 76h12" stroke="#26076D" stroke-width="2" opacity=".55"/>'
        + '<rect x="55" y="111" width="10" height="8" rx="2" fill="#26076D"/><rect x="52" y="119" width="16" height="20" rx="5" fill="#E8F6FE" stroke="#26076D" stroke-width="2.5"/>'
        + '<circle class="pf-goutte" cx="60" cy="123" r="2.6" fill="#2D8FD0"/><path d="M60 139v14" stroke="#26076D" stroke-width="3"/>'
        + '<path d="M30 36c0-5 2-8 6-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>';
    }
    const forme = "M48 20h24v40l28 70c3 8-1 14-10 14H30c-9 0-13-6-10-14l28-70Z", h = 82 * niveau;
    const bulles = [[44, 0], [62, .7], [76, 1.4], [54, 2]].map(([x, d]) => '<circle class="pf-bulle" cx="' + x + '" cy="138" r="3.2" fill="#FFF3E6" style="animation-delay:' + d + 's"/>').join("");
    return '<svg viewBox="0 0 120 160" aria-hidden="true"><defs><clipPath id="pfc2"><path d="' + forme + '"/></clipPath>' + grad("#C9541A", "#FFB07A", "#B94A14") + "</defs>" + ombre(44)
      + '<g clip-path="url(#pfc2)">' + liq(144, h, 10, 100, bulles) + '</g><path d="' + forme + '" fill="none" stroke="#26076D" stroke-width="3.5" stroke-linejoin="round"/><rect x="44" y="12" width="32" height="9" rx="3" fill="#26076D"/>'
      + '<path d="M50 70 36 106" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/><path d="M82 8l4-6M90 12l6-3M86 18l7 1" stroke="#EC7739" stroke-width="2.5" stroke-linecap="round"/></svg>';
  }
  const marque = g => (g === 1 ? '<i class="pf-g ok" title="juste">✓<span class="sr"> juste</span></i>' : g === 0 ? '<i class="pf-g ko" title="fausse">✗<span class="sr"> fausse</span></i>' : '<i class="pf-g na" title="pas déposée">–<span class="sr"> pas déposée</span></i>');

  const CSS = `
html.pf-on,html.pf-on body{overflow:hidden}
.pf{position:fixed;inset:0;z-index:1150;font:600 16px/1.45 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:#FFFBF2}
.pf[hidden]{display:none}
.pf *{box-sizing:border-box;min-width:0}
.pf .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.pf button:focus-visible{outline:3px solid #ECD567;outline-offset:2px}
.pf-voile{position:absolute;inset:0;background:rgba(8,0,31,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .3s}
.pf.on .pf-voile{opacity:1}
.pf-fen{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;overflow:clip;background:radial-gradient(90% 30% at 50% 0,rgba(255,228,150,.18),rgba(255,228,150,0) 70%),radial-gradient(1.5px 1.5px at 12% 18%,rgba(255,251,242,.7),transparent),radial-gradient(1.5px 1.5px at 78% 9%,rgba(255,251,242,.6),transparent),radial-gradient(1.5px 1.5px at 64% 32%,rgba(255,251,242,.45),transparent),radial-gradient(1.5px 1.5px at 30% 46%,rgba(255,251,242,.4),transparent),linear-gradient(180deg,#2A0D80,#12033F);transform:translateY(102%);transition:transform .45s cubic-bezier(.2,.9,.3,1)}
.pf.on .pf-fen{transform:none}
@media(min-width:760px){.pf-fen{inset:4vh auto 4vh 50%;width:min(880px,94vw);border:3px solid #08001F;border-radius:22px;box-shadow:8px 8px 0 #08001F;opacity:0;transform-origin:50% 100%;transform:perspective(1400px) translate(-50%,7%) rotateX(12deg) scale(.95);transition:transform .6s cubic-bezier(.2,1,.3,1),opacity .35s}.pf.on .pf-fen{opacity:1;transform:perspective(1400px) translate(-50%,0) rotateX(0) scale(1)}}
.pf-h{display:flex;align-items:center;gap:12px;padding:max(12px,env(safe-area-inset-top)) 12px 10px;border-bottom:2px solid rgba(236,213,103,.28);box-shadow:0 6px 14px -10px rgba(236,213,103,.6)}
.pf-h>div{flex:1}
.pf-h h2{margin:0;font:800 1.4rem/1.1 var(--display,system-ui);text-shadow:2px 2px 0 #08001F}
.pf-h small{display:block;font:600 .78rem var(--mono,monospace);color:#D9CCFF}
.pf-x{min-height:44px;padding:4px 16px;border:2.5px solid #08001F;border-radius:999px;background:#FFFBF2;color:#26076D;font:800 .9rem var(--display,system-ui);cursor:pointer;box-shadow:0 4px 0 #08001F;transition:transform .12s,box-shadow .12s}
.pf-x:active{transform:translateY(3px);box-shadow:0 1px 0 #08001F}
.pf-c{flex:1;overflow:auto;overscroll-behavior:contain;padding:0 12px max(18px,env(safe-area-inset-bottom));outline:none}
.pf-jt{display:block;flex:0 0 auto;width:30px;height:30px;filter:drop-shadow(0 2px 0 rgba(8,0,31,.35))}
.pf-h .pf-jt{width:46px;height:46px;animation:pfBalance 5s ease-in-out infinite}
@media(max-width:520px){.pf-h h2{font-size:1.2rem}.pf-h .pf-jt{width:40px;height:40px}}
.pf-msg{margin:24px 4px;text-align:center;color:#EDE6FF}
.pf-re{min-height:44px;padding:4px 18px;border:2.5px solid #08001F;border-radius:999px;background:#ECD567;color:#26076D;font:800 .95rem var(--display,system-ui);cursor:pointer;box-shadow:0 4px 0 #08001F}
.pf-fams{position:sticky;top:0;z-index:3;display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x proximity;margin:0 -12px;padding:10px 12px 12px;background:linear-gradient(180deg,rgba(38,9,112,.97),rgba(34,8,104,.94));scrollbar-width:thin}
.pf-fams button{scroll-snap-align:center;flex:0 0 auto;display:flex;align-items:center;gap:8px;min-height:46px;padding:4px 14px 4px 5px;border:2.5px solid #08001F;border-radius:999px;background:linear-gradient(180deg,#FFFFFF,#F1EAFF);color:#26076D;font:800 .9rem var(--display,system-ui);cursor:pointer;box-shadow:0 4px 0 #08001F,0 8px 14px rgba(8,0,31,.35);transition:transform .15s,box-shadow .15s}
.pf-fams button:hover{transform:translateY(-2px);box-shadow:0 6px 0 #08001F,0 12px 18px rgba(8,0,31,.4)}
.pf-fams button:active{transform:translateY(3px);box-shadow:0 1px 0 #08001F,0 3px 6px rgba(8,0,31,.3)}
.pf-fams button[aria-pressed=true]{background:linear-gradient(180deg,#FFF6C4,#ECD567 55%,#D8B83E);box-shadow:0 4px 0 #08001F,0 0 0 3px rgba(236,213,103,.35),0 10px 20px rgba(236,213,103,.3)}
.pf-fams button[aria-pressed=true] .pf-jt{animation:pfPile .8s cubic-bezier(.3,1.4,.5,1) backwards}
.pf-fams .pf-jt{width:34px;height:34px}
.pf-pan{margin-top:4px;padding:12px;color:#26076D;border:2.5px solid #08001F;border-radius:18px;background:linear-gradient(180deg,#FFFDF7,#F6F0E6);box-shadow:0 5px 0 #08001F,0 18px 30px rgba(8,0,31,.45),inset 0 2px 0 #fff}
.pf-pan.bascule{animation:pfPivote .5s cubic-bezier(.2,1,.3,1)}
.pf-tete{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 14px;align-items:center}
.pf-tete .pf-jt{grid-row:1/3;width:68px;height:68px;animation:pfArrive .7s cubic-bezier(.3,1.5,.5,1) backwards,pfBalance 5s 1s ease-in-out infinite}
.pf-tete b{font:800 1.45rem/1.1 var(--display,system-ui);text-shadow:2px 2px 0 color-mix(in srgb,var(--c) 55%,#fff)}
.pf-tete small{font-size:.88rem;color:#4E3D7C;line-height:1.35}
.pf-prov{margin:8px 0 0;padding:6px 10px;border-radius:10px;background:#FFF1CF;color:#6B4200;font-size:.82rem}
.pf-seg{position:relative;isolation:isolate;display:inline-flex;margin:12px 0 4px;border:2.5px solid #26076D;border-radius:999px;overflow:hidden;background:#EFE9FB;box-shadow:inset 0 2px 4px rgba(38,7,109,.25),0 3px 0 #08001F}
.pf-seg button{position:relative;z-index:1;min-width:7.2em;min-height:40px;padding:3px 14px;border:0;background:transparent;color:#26076D;font:800 .9rem var(--display,system-ui);cursor:pointer;transition:color .25s}
.pf-seg button[aria-pressed=true]{color:#ECD567}
.pf-seg .pf-pouce{position:absolute;z-index:0;top:0;bottom:0;left:0;width:50%;border-radius:999px;background:linear-gradient(180deg,#4B2BA6,#26076D 60%,#14023F);box-shadow:inset 0 2px 0 rgba(255,255,255,.25)}
.pf-seg[data-on=b] .pf-pouce{left:50%}
.pf-seg.glisse[data-on=b] .pf-pouce{animation:pfVersD .35s cubic-bezier(.3,1.2,.5,1)}.pf-seg.glisse[data-on=j] .pf-pouce{animation:pfVersG .35s cubic-bezier(.3,1.2,.5,1)}
.pf-car{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(220px,1fr);gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin:8px -12px 0;padding:8px 12px 30px;scroll-padding-inline:12px;perspective:900px}
@media(min-width:760px){.pf-car{grid-auto-columns:minmax(220px,250px)}}
.pf-ep{position:relative;scroll-snap-align:start;display:grid;gap:6px;align-content:start;padding:10px;border:2.5px solid #26076D;border-radius:16px;background:linear-gradient(180deg,#fff,#F8F4FF);box-shadow:0 5px 0 #26076D,0 12px 14px rgba(38,7,109,.18);transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d;transition:transform .25s ease-out,box-shadow .25s;animation:pfMonte .6s cubic-bezier(.2,1,.3,1) backwards;animation-delay:calc(var(--i,0) * 90ms)}
.pf-ep{cursor:pointer}.pf-ep.sel{background:linear-gradient(180deg,#FFFCEB,#FFF1B8);box-shadow:0 5px 0 #26076D,0 0 0 4px #ECD567,0 14px 18px rgba(38,7,109,.28)}
.pf-epb,.pf-epr{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;padding:6px 10px;border:2px solid #26076D;border-radius:999px;background:linear-gradient(180deg,#fff,#EDE6FB);box-shadow:0 3px 0 #26076D;font:700 .8rem/1.2 var(--display,system-ui);color:#26076D}.pf-epb:active,.pf-epr:active{transform:translateY(2px);box-shadow:0 1px 0 #26076D}.pf-epb:focus-visible,.pf-epr:focus-visible{outline:3px solid #8E72E0;outline-offset:2px}.pf-epb[aria-pressed=true]{background:linear-gradient(180deg,#3A1A8C,#26076D);color:#ECD567}
.pf-ept{display:grid;gap:2px;margin:6px 0 0;padding:10px 12px;border:2.5px solid #26076D;border-radius:14px;background:linear-gradient(180deg,#fff,#F4EEFF);box-shadow:inset 0 6px 0 var(--c),0 4px 0 #26076D}.pf-ept b{padding-top:6px;font:800 1.02rem/1.2 var(--display,system-ui)}.pf-ept small{font:600 .74rem var(--mono,monospace);color:#4E3D7C}.pf-ept .pf-epr{justify-self:start;margin-top:6px}
.pf-lb.pf-fixe{cursor:default}.pf-ed{font:600 .74rem/1.3 var(--mono,monospace);color:#4E3D7C}.pf-ed .pf-g{margin-right:3px}
.pf-ep::before{content:"";position:absolute;inset:0 0 auto;height:7px;border-radius:13px 13px 0 0;background:var(--c)}
.pf-ep:hover{box-shadow:0 7px 0 #26076D,0 16px 16px rgba(38,7,109,.26)}
.pf-ep h4{margin:0;padding-top:4px;display:flex;justify-content:space-between;gap:6px;align-items:center;font:800 .95rem/1.2 var(--display,system-ui)}
.pf-ep h4>span:first-child{display:flex;align-items:center;gap:6px}.pf-ep h4 .pf-jt{width:24px;height:24px}
.pf-tags{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}
.pf-pa{display:inline-block;padding:1px 8px;border-radius:999px;font:600 .74rem var(--mono,monospace);background:#F4F2F8;color:#26076D;white-space:nowrap}
.pf-pa.prov{background:#FFE7B8;color:#7A4A00}
.pf-mini{display:flex;align-items:flex-end;justify-content:center;gap:5px;min-height:118px;padding-top:6px}
.pf-m{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;min-width:0}
.pf-ms{display:flex;justify-content:center}.pf-ms .pf-av{width:32px;height:32px;margin:0 -5px;filter:drop-shadow(0 3px 2px rgba(8,0,31,.35));animation:pfTombe .55s cubic-bezier(.3,1.5,.5,1) backwards}
.pf-plus{align-self:center;margin-left:6px;font:800 .72rem var(--mono,monospace)}
.pf-m small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 .7rem/1.15 var(--mono,monospace);text-align:center}
.pf-m .pf-mv{font-weight:700}
.pf-m i{position:relative;display:block;width:100%;margin-top:7px;padding-top:4px;border-radius:0 0 5px 5px;font:800 .78rem var(--display,system-ui);font-style:normal;text-align:center;color:#ECD567;text-shadow:0 1px 0 #14023F;background:linear-gradient(90deg,#3B1A9C,#7458DE 38%,#5A3BC0 62%,#2A0D80);box-shadow:0 3px 0 #14023F;transform-origin:50% 100%;animation:pfLeve .55s cubic-bezier(.2,1.3,.4,1) backwards}
.pf-m i::before{content:"";position:absolute;left:0;right:0;top:-6px;height:6px;background:linear-gradient(180deg,#D9CCFF,#9A80EC);clip-path:polygon(9% 0,91% 0,100% 100%,0 100%)}
.pf-m.s1 i{height:40px;color:#3A2500;text-shadow:0 1px 0 #FFF3B0;background:linear-gradient(90deg,#B8861A,#F6D45A 38%,#E8BF3A 62%,#9A6E0E)}.pf-m.s1 i::before{background:linear-gradient(180deg,#FFF6C4,#F2D35C)}
.pf-m.s2 i{height:28px}.pf-m.s3 i{height:19px}
.pf-m.s3 i,.pf-m.s3 .pf-av{animation-delay:calc(var(--i,0) * 90ms + .25s)}.pf-m.s2 i,.pf-m.s2 .pf-av{animation-delay:calc(var(--i,0) * 90ms + .38s)}.pf-m.s1 i,.pf-m.s1 .pf-av{animation-delay:calc(var(--i,0) * 90ms + .5s)}
.pf-vide{margin:auto 0;text-align:center;font-size:.82rem;color:#4E3D7C}
.pf-vous{padding:4px 8px;border:2px solid #26076D;border-radius:8px;font:600 .8rem/1.35 var(--mono,monospace);background:linear-gradient(180deg,#FFF8D6,#FFEDA0);box-shadow:0 2px 0 #26076D}
.pf-vous .pf-g{margin-left:3px}
.pf-barres{display:grid;gap:3px}.pf-barres span{display:grid;grid-template-columns:5.6em minmax(0,1fr) auto;gap:6px;align-items:center;font:600 .76rem var(--mono,monospace)}
.pf-barres u,.pf-rel u{display:block;height:8px;border-radius:9px;text-decoration:none;background:linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,0) 60%),var(--c);box-shadow:inset 0 -1px 0 rgba(38,7,109,.25);transform-origin:0 50%;animation:pfRemplit .8s cubic-bezier(.2,1,.3,1) backwards;animation-delay:calc(var(--i,0) * 90ms + .4s)}
.pf-barres em{display:block;height:8px;border-radius:9px;background:#EEE8F8}
.pf-g{display:inline-grid;place-items:center;width:20px;height:20px;margin-right:2px;border:2px solid #26076D;border-radius:6px;font:800 .72rem/1 var(--display,system-ui);font-style:normal;vertical-align:middle}
.pf-g.ok{background:#59CF8B}.pf-g.ko{background:#F27C6B;color:#fff}.pf-g.na{background:#EEE8F8;color:#6E5FA0}
.pf-list{display:grid;gap:9px;margin:12px 0 0;padding:0;list-style:none;perspective:900px}
.pf-ln{border:2.5px solid #26076D;border-radius:14px;background:linear-gradient(180deg,#fff,#FAF7FF);box-shadow:0 4px 0 #26076D,0 10px 14px rgba(38,7,109,.14);transition:transform .25s cubic-bezier(.2,1,.3,1),box-shadow .25s;animation:pfEntre .5s cubic-bezier(.2,1,.3,1) backwards;animation-delay:calc(.15s + var(--i,0) * 45ms);transform-origin:50% 0}
.pf-ln.moi{background:linear-gradient(180deg,#FFF9DA,#FFEFA8)}
.pf-ln:hover{transform:translateY(-2px);box-shadow:0 6px 0 #26076D,0 14px 20px rgba(38,7,109,.2)}
.pf-ln.ouvert{transform:translateY(-3px);box-shadow:0 7px 0 #26076D,0 18px 26px rgba(38,7,109,.26)}
.pf-lb{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border-radius:12px;cursor:pointer}
.pf-lb:focus-visible{outline:3px solid #8E72E0;outline-offset:2px}
.pf-rk{display:grid;place-items:center;flex:0 0 auto;width:34px;height:34px;border:2.5px solid #26076D;border-radius:50%;color:#26076D;font:800 .82rem/1 var(--display,system-ui);font-variant-numeric:tabular-nums;background:radial-gradient(circle at 35% 28%,#fff,#EDE8F8 45%,#C9C0E0);box-shadow:0 3px 0 #14023F,inset 0 -2px 0 rgba(38,7,109,.18)}
.pf-rk.r1{background:radial-gradient(circle at 35% 28%,#FFFBE0,#F6D45A 45%,#C99714);color:#3A2500}
.pf-rk.r2{background:radial-gradient(circle at 35% 28%,#fff,#E3E1EE 45%,#A9A4BE)}
.pf-rk.r3{background:radial-gradient(circle at 35% 28%,#FFE9D6,#E7A36B 45%,#A9612A)}
.pf-ln .pf-av,.pf-ln .pf-emb{flex:0 0 auto;width:36px;height:36px;filter:drop-shadow(0 2px 1px rgba(8,0,31,.3))}
.pf-nom{flex:1 1 auto;display:grid;gap:4px}
.pf-nom>span:first-child{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.pf-nom b{font-weight:800;overflow-wrap:anywhere}
.pf-nom em{padding:1px 6px;border-radius:6px;background:#26076D;color:#ECD567;font:600 .64rem var(--mono,monospace);font-style:normal;text-transform:uppercase}
.pf-ja{display:block;height:11px;border-radius:9px;background:#EEE8F8;box-shadow:inset 0 2px 3px rgba(38,7,109,.22);overflow:hidden}
.pf-ja u{display:block;height:100%;border-radius:9px;background:linear-gradient(180deg,rgba(255,255,255,.6),rgba(255,255,255,0) 55%),var(--c);box-shadow:inset 0 -2px 0 rgba(38,7,109,.2);transform-origin:0 50%;animation:pfRemplit .9s cubic-bezier(.2,1,.3,1) backwards;animation-delay:calc(.3s + var(--i,0) * 45ms)}
.pf-v{flex:0 0 auto;font:600 .86rem var(--mono,monospace);white-space:nowrap;font-variant-numeric:tabular-nums}
.pf-tir{display:grid;grid-template-rows:0fr;transition:grid-template-rows .4s cubic-bezier(.2,.9,.3,1)}.pf-ln.ouvert .pf-tir{grid-template-rows:1fr}
.pf-tir>div{overflow:hidden;visibility:hidden;transition:visibility 0s .4s}.pf-ln.ouvert .pf-tir>div{visibility:visible;transition-delay:0s}
.pf-tir-in{margin:0 10px 10px;padding-top:8px;border-top:2px dashed var(--c)}
.pf-ln.ouvert .pf-tir-in{animation:pfFondu .45s ease-out backwards .08s}
.pf-p{margin:0;font-size:.86rem}.pf-p+.pf-p{margin-top:4px}
.pf-note{margin:6px 0 0;font:600 .72rem var(--mono,monospace);color:#4E3D7C}
.pf-tab{overflow-x:auto}
.pf-tab table{width:100%;border-collapse:collapse;font:600 .8rem var(--mono,monospace);color:#26076D}
.pf-tab th{text-align:left;font:800 .76rem var(--display,system-ui);color:#4E3D7C;padding:3px 4px;border-bottom:1.5px solid #D8D3E3;white-space:nowrap}
.pf-tab td{padding:4px;border-bottom:1px solid #EEE9F7;white-space:nowrap;font-variant-numeric:tabular-nums}
.pf-tab td:first-child{white-space:normal;font-family:var(--display,system-ui);font-weight:700}
.pf-tab td small{display:block;font:600 .68rem var(--mono,monospace);color:#6E5FA0}
.pf-tab .pf-pj{color:#6E5FA0;font-style:italic}
.pf-rel{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 8px;align-items:center;font-size:.86rem}
.pf-rel>span:first-child,.pf-rel>span:nth-child(3n+1){display:flex;align-items:center;gap:6px}.pf-rel .pf-jt{width:22px;height:22px}
.pf-rel .pf-jb{display:block;height:10px;border-radius:9px;background:#EEE8F8;box-shadow:inset 0 2px 3px rgba(38,7,109,.2);overflow:hidden}
.pf-rel .pf-jb u{height:100%;animation-delay:.12s}
.pf-num{font:600 .8rem var(--mono,monospace);white-space:nowrap}
.pf-pile{display:flex;height:18px;margin:6px 0 4px;border:2px solid #26076D;border-radius:7px;overflow:hidden;box-shadow:0 2px 0 #26076D}
.pf-pile u{display:block;height:100%;background-image:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 60%);transform-origin:0 50%}
.pf-ln.ouvert .pf-pile u{animation:pfRemplit .8s cubic-bezier(.2,1,.3,1) backwards .15s}
.pf-lg{display:flex;flex-wrap:wrap;gap:2px 10px;font:600 .74rem var(--mono,monospace)}.pf-lg i{display:inline-block;width:9px;height:9px;margin-right:4px;border-radius:3px;background:var(--c)}
.pf-tamp{display:inline-block;margin-left:6px;padding:0 7px;border:2.5px solid #1F7A4A;border-radius:6px;color:#1F7A4A;font:800 .68rem var(--mono,monospace);text-transform:uppercase;transform:rotate(-6deg);vertical-align:4px;text-shadow:none}
.pf-verres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:18px 0 4px}
.pf-verre{position:relative;display:grid;justify-items:center;align-content:start;gap:4px;padding:10px 4px;border-radius:16px;text-align:center}
.pf-verre.moi{background:linear-gradient(180deg,rgba(236,213,103,.35),rgba(236,213,103,.08));box-shadow:inset 0 0 0 2.5px #D8B83E}
.pf-ruban{position:absolute;top:-10px;left:50%;transform:translateX(-50%);padding:1px 9px;border:2px solid #26076D;border-radius:999px;background:#ECD567;font:800 .72rem var(--display,system-ui);white-space:nowrap;box-shadow:0 2px 0 #26076D}
.pf-verre svg{width:100%;max-width:130px;height:auto;overflow:visible}
.pf-verre b{font:800 .95rem/1.15 var(--display,system-ui)}.pf-vn{font:600 .8rem var(--mono,monospace)}
.pf-verre p{margin:0;font-size:.8rem;line-height:1.3;color:#4E3D7C}
.pf-liq{transform-box:fill-box;transform-origin:50% 100%;animation:pfLiq 1.4s cubic-bezier(.2,.9,.3,1) backwards}
.pf-vague{animation:pfVague 3.2s ease-in-out infinite}.pf-goutte{animation:pfGoutte 1.6s cubic-bezier(.5,0,.9,.5) infinite}.pf-bulle{animation:pfBulle 2.6s ease-in infinite}
.pf-pas{margin:6px 0 0;padding:6px 10px;border:2px dashed #8E72E0;border-radius:10px;background:#F4F0FF}
.pf-compo{margin:14px 0 0;padding:10px 12px;border:2px solid #26076D;border-radius:12px;background:#fff}
.pf-compo h3{margin:0 0 2px;font:800 1rem var(--display,system-ui)}.pf-compo>small{display:block;margin-bottom:8px;font:600 .74rem var(--mono,monospace);color:#4E3D7C}
.pf-cb{display:grid;grid-template-columns:30px minmax(0,1fr);gap:2px 8px;align-items:center;padding:7px 0;border-top:1px dashed #D8D3E3}
.pf-cb .pf-emb{grid-row:1/3;width:30px;height:30px}
.pf-cb b{display:flex;justify-content:space-between;gap:6px;font:800 .88rem var(--display,system-ui)}.pf-cb b span{font:600 .74rem var(--mono,monospace);white-space:nowrap}
.pf-cpile{display:flex;height:14px;border:2px solid #26076D;border-radius:7px;overflow:hidden}.pf-cpile u{display:block;height:100%;transform-origin:0 50%;animation:pfRemplit .9s cubic-bezier(.2,.9,.3,1) backwards .4s}
.pf-cb i{grid-column:2;font:600 .72rem/1.3 var(--mono,monospace);font-style:normal;color:#4E3D7C}
.pf-cleg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font:600 .74rem var(--mono,monospace)}.pf-cleg span::before{content:"";display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:3px;background:var(--c);border:1.5px solid #26076D;vertical-align:-1px}
@media(max-width:430px){.pf-verres{gap:4px}.pf-verre b{font-size:.84rem}.pf-verre p{display:none}}
@keyframes pfLiq{from{transform:scaleY(0)}}
@keyframes pfVague{0%,100%{transform:translateX(0)}50%{transform:translateX(-10px)}}
@keyframes pfGoutte{0%{transform:translateY(0);opacity:0}15%{opacity:1}80%{opacity:1}100%{transform:translateY(22px);opacity:0}}
@keyframes pfBulle{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:.9}100%{transform:translateY(-46px) scale(1.1);opacity:0}}
@keyframes pfPile{from{transform:perspective(300px) rotateY(-360deg) scale(.7)}}
@keyframes pfBalance{0%,100%{transform:perspective(300px) rotateY(-16deg) translateY(0)}50%{transform:perspective(300px) rotateY(16deg) translateY(-3px)}}
@keyframes pfArrive{from{opacity:0;transform:perspective(300px) translateY(-26px) rotateX(70deg) scale(.6)}}
@keyframes pfVersD{from{left:0}}@keyframes pfVersG{from{left:50%}}
@keyframes pfMonte{from{opacity:0;transform:translateY(26px) rotateX(-38deg)}}
@keyframes pfLeve{from{transform:scaleY(0)}}
@keyframes pfTombe{from{opacity:0;transform:translateY(-22px) scale(.8)}}
@keyframes pfRemplit{from{transform:scaleX(0)}}
@keyframes pfEntre{from{opacity:0;transform:translateY(14px) rotateX(-28deg)}}
@keyframes pfFondu{from{opacity:0;transform:translateY(-6px)}}
@keyframes pfPivote{from{opacity:.4;transform:perspective(1200px) rotateY(-7deg) translateX(-10px)}}
@media(prefers-reduced-motion:reduce){.pf *,.pf *::before{animation:none!important}.pf-fen,.pf-voile,.pf-tir,.pf-tir>div,.pf-ln,.pf-ep,.pf-fams button{transition:none!important}.pf-ep{transform:none}}`;

  let el = null, D = null, o = null, fam = "g", vue = "j", epr = "", charge = 0, dernier = null, penche = null;
  const corps = () => el.querySelector(".pf-c");
  const ouverte = () => Boolean(el && el.classList.contains("on"));

  function construire() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement("div"); el.className = "pf"; el.hidden = true;
    el.innerHTML = '<div class="pf-voile" data-pf="fermer"></div><section class="pf-fen" role="dialog" aria-modal="true" aria-labelledby="pfT"><header class="pf-h"><img class="pf-jt" src="img/tdb/podium.svg" alt="" width="64" height="64"><div><h2 id="pfT">Détail par famille</h2><small class="pf-sous">joueurs et brigades</small></div><button type="button" class="pf-x" data-pf="fermer">Fermer</button></header><div class="pf-c" tabindex="-1"></div></section>';
    document.body.appendChild(el);
    el.addEventListener("click", clic);
    el.addEventListener("pointermove", pencher);
    el.addEventListener("pointerleave", redresser);
    addEventListener("keydown", touche, true); // avant la cérémonie de palmares.js, qui écoute aussi Échap
    addEventListener("hashchange", () => { if (ouverte()) fermer(true); });
  }

  async function ouvrir(opts) {
    o = opts; if (!el) construire();
    if (!ouverte()) dernier = document.activeElement;
    el.hidden = false; document.documentElement.classList.add("pf-on");
    corps().innerHTML = '<p class="pf-msg" role="status">Lecture du détail…</p>';
    void el.offsetWidth; el.classList.add("on");
    try { el.querySelector(".pf-x").focus({ preventScroll: true }); } catch (e) { /* rien */ }
    const n = ++charge; let j = null;
    try { j = await o.lire(); } catch (e) { j = null; }
    if (n !== charge || !ouverte()) return;
    if (!j || !Array.isArray(j.epreuves) || !Array.isArray(j.classement)) {
      D = null;
      corps().innerHTML = '<p class="pf-msg" role="status">Le détail par famille n\'est pas disponible pour l\'instant.</p><p class="pf-msg"><button type="button" class="pf-re" data-pf="re">Réessayer</button></p>';
      return;
    }
    D = j;
    if (D.bilan && !profVu()) fam = "p"; // première ouverture qui montre les profils
    rendre();
  }

  function fermer(vite) {
    if (!ouverte()) return;
    charge++; redresser();
    el.classList.remove("on"); document.documentElement.classList.remove("pf-on");
    const fin = () => { if (!el.classList.contains("on")) el.hidden = true; };
    if (vite || calme()) fin(); else setTimeout(fin, 620);
    if (vite) return;
    const r = (dernier && dernier.isConnected && dernier) || (o && o.retour && o.retour());
    if (r) try { r.focus({ preventScroll: true }); } catch (e) { /* rien */ }
  }

  function touche(e) {
    if (!ouverte()) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fermer(); return; }
    if (e.key !== "Tab") return;
    const B = [...el.querySelectorAll(".pf-fen button")].filter(b => b.offsetParent !== null);
    if (!B.length) return;
    const i = B.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === B.length - 1)) { e.preventDefault(); B[e.shiftKey ? (i <= 0 ? B.length - 1 : i - 1) : (i < 0 || i === B.length - 1 ? 0 : i + 1)].focus(); }
  }

  function clic(e) {
    // Carte d'une épreuve (demande du pharmacien, 21 décembre) : un toucher montre son classement à la place de celui de la
    // famille, un second toucher ou « Revenir » le rend ; la rangée des cartes garde sa place.
    const c = e.target.closest("[data-ep]");
    if (c && D) {
      const car = el.querySelector(".pf-car"), x = car ? car.scrollLeft : 0, y = corps().scrollTop;
      epr = c.dataset.ep === epr ? "" : c.dataset.ep; rendre("ep");
      const car2 = el.querySelector(".pf-car"); if (car2) car2.scrollLeft = x;
      corps().scrollTop = y;
      const t = el.querySelector(".pf-ept");
      if (epr && t) { const r = t.getBoundingClientRect(), R = corps().getBoundingClientRect(); if (r.top > R.top + R.height * 0.6) corps().scrollTo({ top: corps().scrollTop + r.top - R.top - R.height * 0.45, behavior: calme() ? "auto" : "smooth" }); }
      return reprendre(epr ? '.pf-epb[data-ep="' + epr + '"]' : ".pf-epb");
    }
    const b = e.target.closest("[data-pf],[data-fam],[data-vue],.pf-lb");
    if (!b || b.classList.contains("pf-fixe")) return;
    if (b.dataset.pf === "fermer") return fermer();
    if (b.dataset.pf === "re") return ouvrir(o);
    if (b.dataset.fam) { if (b.dataset.fam === fam || !D) return; fam = b.dataset.fam; epr = ""; rendre("fam"); corps().scrollTop = 0; return reprendre('[data-fam="' + fam + '"]'); }
    if (b.dataset.vue) { if (b.dataset.vue === vue || !D) return; vue = b.dataset.vue; epr = ""; rendre("seg"); return reprendre('[data-vue="' + vue + '"]'); }
    const li = b.closest(".pf-ln");
    if (li) { const on = !li.classList.contains("ouvert"); li.classList.toggle("ouvert", on); b.setAttribute("aria-expanded", String(on)); }
  }
  const reprendre = sel => { const n = el.querySelector(sel); if (n) try { n.focus({ preventScroll: true }); } catch (e) { /* rien */ } };

  // Inclinaison des cartes d'épreuve sous la souris (rien au toucher ni en mouvement réduit).
  function pencher(e) {
    if (e.pointerType !== "mouse" || calme()) return;
    const c = e.target.closest && e.target.closest(".pf-ep");
    if (c !== penche) redresser();
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    penche = c; c.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg"); c.style.setProperty("--ry", (x * 12).toFixed(2) + "deg");
  }
  function redresser() { if (penche) { penche.style.removeProperty("--rx"); penche.style.removeProperty("--ry"); penche = null; } }

  function rendre(effet) {
    const L = D.classement, E = D.epreuves, groupe = Boolean(D.groupe);
    const T = groupe ? [] : (D.brigades || []).filter(t => t.n > 0 && o.brigade(t.b));
    if (!T.length) vue = "j";
    const moi = D.prenom ? norm(D.prenom) : "", me = moi ? L.find(x => norm(x.p) === moi) : null;
    const mienne = me && me.b !== undefined ? me.b : D.profil ? D.profil.b : undefined;
    const EP = k => E.filter(e => e.f === k);
    const MX = { e: 40 };
    ["q", "c", "b", "j"].forEach(k => { MX[k] = EP(k).reduce((s, e) => s + (e.max || 0), 0); });
    const VJ = { g: x => x.pts || 0, q: x => (x.pqq !== undefined ? x.pqq : x.pq) || 0, c: x => x.pct || 0, b: x => x.pbt || 0, j: x => x.pj || 0, e: x => x.pe || 0 };
    const VB = { g: t => (t.tot !== undefined ? t.tot : t.moy) || 0, q: t => (t.fam ? t.fam.q : t.mq) || 0, c: t => (t.fam && t.fam.c) || 0, b: t => (t.fam && t.fam.b) || 0, j: t => (t.fam ? t.fam.j : t.mj) || 0, e: t => t.enq || 0 };
    if (fam === "p" && !D.bilan) fam = "g";
    const f = F[fam], k = fam, brig = vue === "b";
    el.querySelector(".pf-sous").textContent = T.length ? "joueurs et brigades" : "joueurs";
    const fams = '<div class="pf-fams" role="group" aria-label="Familles d\'épreuves">' + FAM.filter(x => x.k !== "p" || D.bilan).map(x => '<button type="button" data-fam="' + x.k + '" aria-pressed="' + (x.k === k) + '">' + jt(x.k) + x.n + "</button>").join("") + "</div>";
    if (k === "p") { corps().innerHTML = fams + profils(effet, groupe); try { localStorage.setItem("pm-profils-vu", "1"); } catch (e) { /* rien */ } return centrer(); }

    // Relevés d'un joueur : famille par famille, ou toutes les familles pour le général.
    const releveG = (v, d) => '<div class="pf-rel">' + ["q", "c", "b", "j", "e"].map(x => "<span>" + jt(x) + F[x].n + '</span><span class="pf-jb"><u style="--c:' + F[x].c + ";width:" + pc(v[x], MX[x]) + '%"></u></span><span class="pf-num">' + pts(v[x], d) + "</span>").join("") + '</div><p class="pf-note">Jauge : part du maximum de la famille à ce jour (enquête : 40).</p>';
    const releve = x => {
      if (k === "g") return releveG({ q: VJ.q(x), c: VJ.c(x), b: VJ.b(x), j: VJ.j(x), e: VJ.e(x) }, 0);
      if (k === "e") return '<p class="pf-p">' + (groupe ? "Points de son enquête : <b>" : "Points d'enquête : <b>") + pts(VJ.e(x)) + "</b>" + (groupe ? " sur 40." : ", ceux de sa brigade s'il a déposé au moins une réponse.") + "</p>";
      const R = EP(k);
      if (!R.length) return '<p class="pf-p">Aucune épreuve parue pour l\'instant.</p>';
      const cols = { q: ["Justes"], c: ["Grilles"], b: ["Airs", "Paliers 3/2/1"], j: ["Rang", "Brut", "Note", "Tent."] }[k];
      let prov = false;
      const lignes = R.map(e => {
        const v = x.ev ? x.ev[e.id] : undefined, p = e.statut === "provisoire";
        if (p) prov = true;
        const tit = "<td>" + h(e.titre) + (p ? " *" : "") + (e.porte && (k === "q" || k === "j") ? "<small>porte " + e.porte + "</small>" : "") + "</td>";
        if (!v) return "<tr>" + tit + '<td colspan="' + cols.length + '" class="pf-pj">pas joué</td><td>0</td></tr>';
        const c = k === "q" ? "<td>" + v.ok + "/" + v.sur + "</td>"
          : k === "c" ? "<td>" + (v.g || []).map(marque).join("") + "</td>"
          : k === "b" ? "<td>" + v.ok + "/" + v.sur + "</td><td>" + (Array.isArray(v.v) ? v.v.join("/") : "") + "</td>"
          : "<td>" + (v.r ? ord(v.r) + "<small>sur " + v.sur + "</small>" : "non classé") + "</td><td>" + fr(v.b) + "</td><td>" + (v.n !== undefined && v.n !== null ? v.n + "/10" : "") + "</td><td>" + (v.t || 0) + "</td>";
        return "<tr>" + tit + c + "<td>" + fr(v.p) + "</td></tr>";
      }).join("");
      return '<div class="pf-tab"><table><thead><tr><th>' + (k === "c" || k === "b" ? "Séance" : "Épreuve") + "</th>" + cols.map(c => "<th>" + c + "</th>").join("") + "<th>Pts</th></tr></thead><tbody>" + lignes + "</tbody></table></div>"
        + (prov ? '<p class="pf-note">* provisoire : l\'épreuve reste ouverte, le relevé peut encore bouger.</p>' : "");
    };
    // Tiroir d'une brigade : apport de chaque membre, moyenne par membre actif.
    const tirB = t => {
      if (k === "g") return releveG({ q: VB.q(t), c: VB.c(t), b: VB.b(t), j: VB.j(t), e: VB.e(t) }, 1);
      if (k === "e") return '<p class="pf-p">Points d\'enquête de la brigade : <b>' + pts(VB.e(t), 1) + "</b> sur 40.</p>";
      const M = L.filter(x => x.b === t.b), V = M.map(VJ[k]), P = parts(V), tot = V.reduce((s, v) => s + v, 0);
      const actifs = t.actifs !== undefined ? t.actifs : M.filter(x => x.cl > 0).length;
      return '<p class="pf-p">Moyenne par membre actif : <b>' + pts(VB[k](t), 1) + "</b> · " + pl(actifs, "membre actif", "membres actifs") + " sur " + M.length + "</p>"
        + (tot > 0 ? '<span class="pf-pile" aria-hidden="true">' + M.map((x, i) => (V[i] > 0 ? '<u style="flex-grow:' + V[i] + ";background-color:" + COUL[i % COUL.length] + '"></u>' : "")).join("") + '</span><div class="pf-lg">' + M.map((x, i) => '<span><i style="--c:' + COUL[i % COUL.length] + '"></i>' + h(x.p) + " " + pts(V[i]) + " (" + P[i] + " %)</span>").join("") + "</div>"
          : '<p class="pf-p">Aucun point de la brigade dans cette famille pour l\'instant.</p>');
    };

    // Carte d'une épreuve : podium des trois premiers rangs (ex aequo sur la même marche), réussite par grille, ligne du joueur.
    const carte = (e, i) => {
      const val = x => x.ev[e.id], P = L.filter(x => x.ev && x.ev[e.id]);
      const S = e.f === "j" ? P.filter(x => val(x).r).map(x => ({ x, r: val(x).r, v: val(x).b })) : classer(P.filter(x => val(x).p > 0), x => val(x).p);
      const marche = n => {
        const M = S.filter(s => s.r === n);
        if (!M.length) return "";
        const vis = M.slice(0, 3).map(s => o.av(s.x, "pf-av")).join("") + (M.length > 3 ? '<span class="pf-plus">+' + (M.length - 3) + "</span>" : "");
        return '<div class="pf-m s' + n + '" title="' + h(M.map(s => s.x.p).join(", ")) + '"><div class="pf-ms" aria-hidden="true">' + vis + "</div><small>" + (M.length > 1 ? M.length + " ex aequo" : h(M[0].x.p)) + '</small><small class="pf-mv">' + (e.f === "j" ? fr(M[0].v) : pts(M[0].v)) + '</small><i><span class="sr">Rang </span>' + n + '<span class="sr"> : ' + h(M.map(s => s.x.p).join(", ")) + "</span></i></div>";
      };
      const pod = S.length ? '<div class="pf-mini">' + [2, 1, 3].map(marche).join("") + "</div>" : '<div class="pf-mini"><p class="pf-vide">Personne n\'a encore marqué.</p></div>';
      let extra = "";
      if (e.f === "c") {
        const nb = Math.max(0, ...P.map(x => (val(x).g || []).length));
        extra = '<div class="pf-barres" style="--c:' + F.c.c + '">' + Array.from({ length: nb }, (_, g) => {
          const dep = P.filter(x => (val(x).g || [])[g] === 0 || (val(x).g || [])[g] === 1).length, ok = P.filter(x => (val(x).g || [])[g] === 1).length;
          return "<span>Grille " + (g + 1) + (dep ? '<u style="width:' + pc(ok, dep) + '%"></u>' : "<em></em>") + ok + "/" + dep + "</span>";
        }).join("") + "</div>";
      }
      const v = me && me.ev ? me.ev[e.id] : undefined;
      if (e.f === "b" && v && Array.isArray(v.v)) extra = '<div class="pf-barres" style="--c:' + F.b.c + '">' + [["3 pts", v.v[0]], ["2 pts", v.v[1]], ["1 pt", v.v[2]]].map(([l, n]) => "<span>" + l + (n ? '<u style="width:' + pc(n, v.sur) + '%"></u>' : "<em></em>") + n + "</span>").join("") + "</div>";
      let vous = "";
      if (me) {
        if (!v) vous = "Vous : pas joué";
        else if (e.f === "j") vous = "Vous : " + (v.r ? ord(v.r) + " sur " + v.sur : "non classé") + " · brut " + fr(v.b) + " · " + pts(v.p) + " · " + pl(v.t || 0, "tentative", "tentatives");
        else {
          const r = (S.find(s => s.x === me) || {}).r;
          vous = "Vous : " + (e.f === "c" ? pl(v.ok, "grille juste", "grilles justes") + " sur " + v.sur + " " + (v.g || []).map(marque).join("") : e.f === "b" ? v.ok + "/" + v.sur + " airs" : v.ok + "/" + v.sur + " justes") + " · " + pts(v.p) + (r ? " · " + ord(r) : "");
        }
        vous = '<div class="pf-vous">' + vous + "</div>";
      }
      const tags = (e.porte && (e.f === "q" || e.f === "j") ? '<span class="pf-pa">porte ' + e.porte + "</span>" : "") + (e.statut === "provisoire" ? '<span class="pf-pa prov" title="L\'épreuve reste ouverte : rang et points peuvent encore bouger.">provisoire</span>' : "");
      const sel = e.id === epr;
      return '<div class="pf-ep' + (sel ? " sel" : "") + '" data-ep="' + h(e.id) + '" style="--i:' + Math.min(i, 6) + ";--c:" + F[e.f].c + '"><h4><span>' + jt(e.f) + h(e.titre) + "</span>" + (tags ? '<span class="pf-tags">' + tags + "</span>" : "") + "</h4>" + pod + extra + vous
        + '<button type="button" class="pf-epb" data-ep="' + h(e.id) + '" aria-pressed="' + sel + '">' + (sel ? "Classement affiché ✓" : "Voir le classement") + "</button></div>";
    };

    const nb = k === "g" ? E.length : k === "e" ? 0 : EP(k).length;
    const sous = k === "g" ? pl(E.length, "épreuve parue", "épreuves parues") + ", plus l'enquête · toutes les familles"
      : k === "e" ? (groupe ? "points de votre enquête, 40 au plus" : f.det)
      : (nb ? pl(nb, "épreuve parue", "épreuves parues") + " · " + fr(MX[k]) + " pts au plus · " : "Aucune épreuve parue pour l'instant · ") + f.det;
    const prov = k !== "e" && E.some(e => (k === "g" || e.f === k) && e.statut === "provisoire");
    const tete = '<div class="pf-tete" style="--c:' + f.c + '">' + jt(k) + "<b>" + f.n + "</b><small>" + sous + "</small></div>"
      + (prov ? '<p class="pf-prov">Provisoire : une épreuve encore ouverte peut changer rangs et points jusqu\'à sa clôture.</p>' : "");
    const seg = T.length ? '<div class="pf-seg' + (effet === "seg" ? " glisse" : "") + '" data-on="' + (brig ? "b" : "j") + '" role="group" aria-label="Classer"><span class="pf-pouce" aria-hidden="true"></span><button type="button" data-vue="j" aria-pressed="' + !brig + '">Joueurs</button><button type="button" data-vue="b" aria-pressed="' + brig + '">Brigades</button></div>' : "";
    const car = !brig && "qcbj".includes(k) && EP(k).length ? '<div class="pf-car" role="group" aria-label="Épreuves parues, de la plus récente à la plus ancienne">' + EP(k).slice().reverse().map(carte).join("") + "</div>" : "";
    const S = brig ? classer(T, VB[k]) : classer(L, VJ[k]), max = Math.max(0, ...S.map(s => s.v));
    // Classement d'une épreuve choisie sur sa carte : tous ceux qui l'ont jouée, avec leur relevé ; jeu d'adresse : au rang du serveur.
    const ep = !brig && epr ? EP(k).find(e => e.id === epr) : null;
    if (!ep) epr = "";
    const listeEp = () => {
      const P = L.filter(x => x.ev && x.ev[ep.id]), val = x => x.ev[ep.id];
      const R = ep.f === "j" ? P.map(x => ({ x, r: val(x).r || 0, v: val(x).p || 0 })).sort((a, b) => (a.r || 1e9) - (b.r || 1e9) || a.x.p.localeCompare(b.x.p, "fr")) : classer(P, x => val(x).p || 0).sort((a, b) => a.r - b.r || a.x.p.localeCompare(b.x.p, "fr"));
      const det = v => (ep.f === "c" ? (v.g || []).map(marque).join("") : ep.f === "b" ? v.ok + "/" + v.sur + " airs" + (Array.isArray(v.v) ? " · paliers 3/2/1 : " + v.v.join("/") : "") : ep.f === "q" ? v.ok + "/" + v.sur + " justes" : "brut " + fr(v.b) + (v.n !== undefined && v.n !== null ? " · note " + v.n + "/10" : "") + " · " + pl(v.t || 0, "tentative", "tentatives"));
      const absents = L.length - P.length;
      return '<div class="pf-ept" style="--c:' + f.c + '"><b>Classement : ' + h(ep.titre) + "</b><small>" + pl(P.length, "joueur", "joueurs") + " · " + fr(ep.max) + " pts au plus" + (ep.statut === "provisoire" ? " · provisoire" : "") + '</small><button type="button" class="pf-epr" data-ep="' + h(ep.id) + '">Revenir au classement ' + h(f.n) + "</button></div>"
        + (R.length ? '<ol class="pf-list" aria-label="Classement de l\'épreuve : ' + h(ep.titre) + '">' + R.map((s, i) => { const x = s.x; return '<li class="pf-ln' + (x === me ? " moi" : "") + '" style="--i:' + Math.min(i, 14) + ";--c:" + f.c + '"><div class="pf-lb pf-fixe"><span class="pf-rk' + (s.r && s.r <= 3 && s.v > 0 ? " r" + s.r : "") + '"><span class="sr">Rang </span>' + (s.r || "–") + "</span>" + o.av(x, "pf-av") + '<span class="pf-nom"><span><b>' + h(x.p) + "</b>" + (x === me ? "<em>vous</em>" : "") + '</span><span class="pf-ed">' + det(val(x)) + (s.r ? "" : " · non classé") + '</span></span><span class="pf-v">' + pts(s.v) + "</span></div></li>"; }).join("") + "</ol>" : '<p class="pf-p">Personne n\'a encore joué cette épreuve.</p>')
        + (absents > 0 ? '<p class="pf-note">' + pl(absents, "joueur n'a pas joué", "joueurs n'ont pas joué") + " cette épreuve.</p>" : "");
    };
    const liste = '<ol class="pf-list" aria-label="Classement ' + (brig ? "des brigades" : "des joueurs") + " : " + h(f.n) + '">' + S.map((s, i) => {
      const x = s.x, estMoi = brig ? x.b === mienne : x === me, id = "pfL" + i;
      const vis = brig ? o.emb(x.b, "pf-emb") : o.av(x, "pf-av"), nom = brig ? o.nomB(x.b) : x.p;
      return '<li class="pf-ln' + (estMoi ? " moi" : "") + '" style="--i:' + Math.min(i, 14) + ";--c:" + f.c + '"><button type="button" class="pf-lb" aria-expanded="false" aria-controls="' + id + '"><span class="pf-rk' + (s.r <= 3 && s.v > 0 ? " r" + s.r : "") + '"><span class="sr">Rang </span>' + s.r + "</span>" + vis + '<span class="pf-nom"><span><b>' + h(nom) + "</b>" + (estMoi ? "<em>" + (brig ? "la vôtre" : "vous") + "</em>" : "") + '</span><span class="pf-ja" aria-hidden="true"><u style="width:' + pc(s.v, max) + '%"></u></span></span><span class="pf-v">' + pts(s.v, brig ? 1 : 0) + '</span></button><div class="pf-tir" id="' + id + '"><div><div class="pf-tir-in">' + (brig ? tirB(x) : releve(x)) + "</div></div></div></li>";
    }).join("") + "</ol>";
    corps().innerHTML = fams + '<div class="pf-pan' + (effet === "fam" ? " bascule" : "") + '">' + tete + seg + car + (ep ? listeEp() : S.length ? liste : '<p class="pf-p">Personne au classement pour l\'instant.</p>') + "</div>";
    centrer();
  }
  // La famille choisie reste en vue dans la barre (téléphone).
  function centrer() {
    const bar = el.querySelector(".pf-fams"), bt = bar && bar.querySelector('[aria-pressed="true"]');
    if (bt) bar.scrollLeft = Math.max(0, bt.offsetLeft - (bar.clientWidth - bt.offsetWidth) / 2);
  }
  // Onglet « Profils » : totaux anonymes, profil du joueur identifié, composition des brigades d'au moins 3 bilans (filtrées par le serveur).
  function profils(effet, groupe) {
    const B = D.bilan, n = [0, 1, 2].map(i => Math.max(0, Math.round(+(B.n && B.n[i]) || 0))), tot = n[0] + n[1] + n[2], mx = Math.max(1, ...n), P = n.map(v => (tot ? Math.round(v / tot * 100) : 0)); // même compte, même part (la somme peut faire 99 ou 101)
    const moi = [0, 1, 2].includes(B.moi) ? B.moi : undefined;
    const verres = PROF.map(([nom, , court], i) => '<div class="pf-verre' + (moi === i ? " moi" : "") + '">' + (moi === i ? '<span class="pf-ruban">Votre profil</span>' : "") + recipient(i, n[i] / mx * 0.85, i * 0.18) + "<b>" + nom + '</b><span class="pf-vn">' + pl(n[i], "joueur", "joueurs") + " · " + P[i] + " %</span><p>" + court + "</p></div>").join("");
    const BR = groupe ? [] : (B.brigades || []).filter(t => t && Array.isArray(t.n) && o.brigade(t.b));
    const SIG = ["DC", "PC", "LE"];
    const compo = BR.length ? '<div class="pf-compo"><h3>Composition qualitative et quantitative</h3><small>par brigade, nombre de joueurs de chaque profil</small>' + BR.map(t => {
      const c = [0, 1, 2].map(i => Math.max(0, +t.n[i] || 0)), s = c[0] + c[1] + c[2], dom = c.indexOf(Math.max(...c));
      return '<div class="pf-cb">' + o.emb(t.b, "pf-emb") + "<b>" + h(o.nomB(t.b)) + "<span>" + pl(s, "bilan", "bilans") + '</span></b><span class="pf-cpile" role="img" aria-label="' + c.map((v, i) => PROF[i][0] + " : " + v).join(", ") + '">' + c.map((v, i) => (v ? '<u style="flex-grow:' + v + ";background:" + PROF[i][1] + '"></u>' : "")).join("") + "</span><i>" + c.map((v, i) => v + " " + SIG[i]).join(" · ") + " · " + EXC[dom] + "</i></div>";
    }).join("") + '<div class="pf-cleg">' + PROF.map((p, i) => '<span style="--c:' + p[1] + '">' + SIG[i] + " : " + p[0] + "</span>").join("") + "</div></div>" : "";
    const absent = D.prenom && moi === undefined ? '<p class="pf-p pf-pas">Vous n\'y figurez pas encore : passez (ou repassez) le test de la goutte du 18 dans le sapin.</p>' : "";
    return '<div class="pf-pan' + (effet === "fam" ? " bascule" : "") + '"><div class="pf-tete" style="--c:' + F.p.c + '">' + jt("p") + '<b>Bilan de conformité<span class="pf-tamp">Lot libéré</span></b><small>Test de la goutte du 18 · ' + pl(tot, "bilan enregistré", "bilans enregistrés") + " · hors points</small></div>"
      + (tot ? '<div class="pf-verres">' + verres + "</div>" + absent + compo + '<p class="pf-note">Anonyme : seuls les totaux sont publiés' + (groupe ? "." : " ; une brigade n\'apparaît qu\'à partir de 3 bilans.") + "</p>" : '<p class="pf-p">Aucun bilan enregistré pour l\'instant.</p>' + absent) + "</div>";
  }

  window.PharmacoFamilles = { ouvrir, fermer: () => fermer() };
})();
