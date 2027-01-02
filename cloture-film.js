/* Film de clôture « Le plateau de décembre » (demande du pharmacien, 2 janvier) : le moteur, chargé à la demande par cloture.js.
   - Vraie 3D (lib/three-cloture.min.js, sous-ensemble de three.js 0.170, licence MIT, recette dans outils/cloture-three.js) : meeples
     découpés dans du bois d'après l'avatar de chaque joueur (contour relevé sur le dessin, extrudé, imprimé), plateau de 25 cases,
     sapin de gouttes, flacons, écran de cinéma (vidéos du site), tours des brigades, podium.
   - Tout se calcule à partir de l'instant : poser(t) dessine l'image de la seconde t, sans mémoire. On peut donc avancer, reculer, figer.
   - Données (preparer) : la réponse de /api/enigme avec `detail: true`. L'évolution jour par jour est RECONSTRUITE : points définitifs
     cumulés au jour de chaque épreuve ; les points d'enquête, qui ne sont pas datés pour tous, tombent en une fois, après le 25 (rang 26).
   - Groupe restreint : pas de brigade, plan des brigades retiré, enquête individuelle. Un film ne lit que le classement reçu.
   - Rien de l'enquête au-delà des points ; aucun texte de l'enquête ici.
   window.PharmacoClotureFilm = { preparer, monter }. monter(zone, { D, W, calme, essai, auChapitre, aLaFin }) rend une promesse de
   { lire, pause, aller, suivant, duree, chapitres, temps, fin }. */
(() => {
  "use strict";
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const h = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (t, a, b) => lim((t - a) / (b - a), 0, 1);
  const doux = t => t * t * (3 - 2 * t), sort = t => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
  const rebond = t => { const c = 1.6; return t <= 0 ? 0 : t >= 1 ? 1 : 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  const chute = t => { if (t >= 1) return 0; const n = 7.5625, d = 2.75; let v; t = lim(t, 0, 1); if (t < 1 / d) v = n * t * t; else if (t < 2 / d) v = n * (t -= 1.5 / d) * t + .75; else if (t < 2.5 / d) v = n * (t -= 2.25 / d) * t + .9375; else v = n * (t -= 2.625 / d) * t + .984375; return 1 - v; };
  const has = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const pts = n => { const v = Math.round(n * 10) / 10; return String(v).replace(".", ",") + (Math.abs(v) >= 2 ? " points" : " point"); };
  const num = n => String(Math.round(n * 10) / 10).replace(".", ",");
  const ord = n => n + (n === 1 ? "er" : "e");

  /* ---------- Données ---------- */
  const J_ENQ = 26; // dernier cran : les points d'enquête
  function rangs(V) { const S = V.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]), R = []; let r = 0; S.forEach(([v, i], k) => { if (!k || v < S[k - 1][0] - 1e-6) r = k + 1; R[i] = r; }); return R; }
  // Série d'une liste (joueurs ou brigades) : valeur, rang affiché et place sans ex aequo à chaque cran, de 0 à 26.
  function suivre(L, val) {
    const V = L.map(x => Array.from({ length: J_ENQ + 1 }, (_, d) => val(x, d))), rg = [], pl = [];
    for (let d = 0; d <= J_ENQ; d++) {
      rg[d] = rangs(V.map(v => v[d]));
      const S = V.map((v, i) => i).sort((a, b) => V[b][d] - V[a][d] || a - b); pl[d] = []; S.forEach((i, k) => { pl[d][i] = k; });
    }
    return { V, rg, pl };
  }
  function preparer(D, W) {
    const EP = (D.epreuves || []).filter(e => e.jour >= 1 && e.jour <= 25), jourDe = Object.fromEntries(EP.map(e => [e.id, e.jour]));
    const moi = D.prenom ? norm(D.prenom) : "";
    const J = (D.classement || []).slice().sort((a, b) => a.rang - b.rang || String(a.p).localeCompare(String(b.p), "fr")).map(x => {
      const j = Array(26).fill(0), vus = new Set(); let s = 0;
      for (const [id, e] of Object.entries(x.ev || {})) { const d = jourDe[id]; if (!d) continue; vus.add(d); j[d] += e.p || 0; s += e.p || 0; }
      const hors = Math.round(((x.pts || 0) - (x.pe || 0) - s) * 10) / 10; if (Math.abs(hors) > .05) j[25] += hors; // sans détail du serveur : tout au 25
      const c = []; let t = 0; for (let d = 0; d <= 25; d++) { t += j[d]; c[d] = t; } c[J_ENQ] = x.pts || 0;
      return { p: x.p, a: x.a, b: x.b, pts: x.pts || 0, pe: x.pe || 0, rang: x.rang, c, vus, ev: x.ev || {}, cl: x.cl || 0, moi: Boolean(moi) && norm(x.p) === moi };
    });
    const groupe = Boolean(D.groupe), B = groupe ? [] : (D.brigades || []).filter(b => b.n > 0).map(b => {
      const M = J.filter(x => x.b === b.b), n = b.actifs || M.filter(x => x.cl).length || 1, tot = b.tot !== undefined ? b.tot : b.moy || 0;
      const c = Array.from({ length: 26 }, (_, d) => M.reduce((s, x) => s + x.c[d], 0) / n); c[J_ENQ] = tot;
      const T = W && W.BRIGADES[b.b];
      return { b: b.b, nom: T ? T.nom : "Brigade " + (b.b + 1), court: T ? T.court || T.nom : "Brigade " + (b.b + 1), img: T ? T.img : "jeton-" + (b.b + 1), coul: T ? T.c : ["#4FB286", "#5AA9E6", "#F2A0C4", "#ECD567", "#EC7739"][b.b], tot, enq: b.enq || 0, M, c, moi: J.some(x => x.moi && x.b === b.b) };
    }).sort((x, y) => y.tot - x.tot);
    B.forEach((b, i) => { b.rang = i && Math.abs(B[i - 1].tot - b.tot) < .001 ? B[i - 1].rang : i + 1; });
    // Présence : joueurs qui ont joué au moins une épreuve du jour ; remplacée par les connexions si le serveur les sert un jour.
    const F = D.frequentation, pres = Array.from({ length: 26 }, (_, d) => (d ? J.filter(x => x.vus.has(d)).length : 0)), freq = F && Array.isArray(F.joueurs) && F.debut === "2026-12-01" ? [0].concat(F.joueurs.slice(0, 25).map(v => v || 0)) : null;
    const me = J.findIndex(x => x.moi);
    const pod = n => J.filter(x => x.rang === n && x.pts > 0);
    let bilan = null;
    if (me >= 0) {
      const x = J[me], seuil = (pod(3)[0] || pod(2)[0] || pod(1)[0] || x).pts;
      let best = null;
      for (const e of EP) { const r = x.ev[e.id]; if (!r || !(r.p > 0) || !e.max) continue; const n = r.p / (r.m || e.max); if (!best || n > best.n + 1e-6 || (Math.abs(n - best.n) < 1e-6 && e.max > best.e.max)) best = { n, e, r }; }
      bilan = { best, seuil: Math.max(0, seuil - x.pts), jours: x.vus.size };
    }
    return { J, B, EP, groupe, me, pod, pres, freq, bilan, sJ: suivre(J, (x, d) => x.c[d]), sB: suivre(B, (x, d) => x.c[d]), max: Math.max(1, ...J.map(x => x.pts)) };
  }

  /* ---------- Habillage ---------- */
  const CSS = `@font-face{font-family:"Lilita One";font-weight:400;font-display:swap;src:url(${BASE}fonts/lilita-one-latin-400-normal.woff2) format("woff2")}
.cf{position:absolute;inset:0;overflow:hidden;color:#FFF6DC;font:600 16px/1.35 "Bricolage Grotesque",system-ui,sans-serif;background:radial-gradient(90% 70% at 50% 8%,#5A2BC8 0,#35138F 38%,#1B0758 68%,#0D0232 100%)}
.cf>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cf-v{position:absolute;inset:0;background:#0D0232;pointer-events:none;opacity:0}
.cf-vg{position:absolute;inset:0;pointer-events:none;background:radial-gradient(75% 70% at 50% 46%,rgba(8,0,31,0) 62%,rgba(8,0,31,.62) 100%)}
.cf-t{position:absolute;left:0;right:0;top:max(18px,env(safe-area-inset-top));text-align:center;padding:0 64px;pointer-events:none;text-shadow:0 2px 12px rgba(8,0,31,.7)}
.cf-t span{display:block;font:600 clamp(11px,1.5vmin,14px) "IBM Plex Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#ECD567}
.cf-t b{display:block;font:400 clamp(25px,5vmin,50px)/1.05 "Lilita One","Bricolage Grotesque",sans-serif;text-wrap:balance}
.cf-g{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;pointer-events:none;padding:0 20px;background:radial-gradient(70% 60% at 50% 50%,rgba(13,2,50,.72),rgba(13,2,50,0));text-shadow:0 4px 0 #26076D,0 10px 34px rgba(8,0,31,.8)}
.cf-g b{font:400 clamp(44px,11vmin,118px)/.95 "Lilita One",sans-serif;text-wrap:balance}.cf-g i{font:600 clamp(13px,2.2vmin,20px) "IBM Plex Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#ECD567;margin-bottom:12px;font-style:normal;text-shadow:0 2px 8px #08001F}
.cf-g p{margin:14px 0 0;font-size:clamp(16px,2.7vmin,25px);font-weight:600;text-shadow:0 2px 10px #08001F}
.cf-p{position:absolute;box-sizing:border-box;right:3.2%;top:17%;width:34%;height:66%;padding:clamp(12px,1.5vw,22px);border:3px solid #08001F;border-radius:22px;background:linear-gradient(180deg,rgba(75,35,178,.93),rgba(27,7,88,.95));box-shadow:6px 6px 0 rgba(8,0,31,.85),inset 0 2px 0 rgba(255,255,255,.2);display:flex;flex-direction:column;opacity:0}
.cf-p h3{margin:0 0 8px;font:800 clamp(16px,1.6vw,22px)/1.15 "Bricolage Grotesque",sans-serif;color:#FFF6DC;display:flex;justify-content:space-between;gap:10px;align-items:baseline}.cf-p h3 em{font:600 clamp(12px,1vw,15px) "IBM Plex Mono",monospace;color:#ECD567;font-style:normal;white-space:nowrap}
.cf-z{position:relative;flex:1;min-height:0}.cf-z svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cf-n{margin:8px 0 0;font-size:clamp(11.5px,.95vw,14px);line-height:1.25;color:#CFC2F5}
.cf-r{position:absolute;left:0;right:0;top:0;display:grid;grid-template-columns:1.9em 2.1em minmax(0,1fr) auto;gap:0 .5em;align-items:center;padding:0 .55em;border-radius:11px;will-change:transform}
.cf-r>i{font:800 1.25em "Bricolage Grotesque",sans-serif;font-style:normal;text-align:right}.cf-r>svg,.cf-r>img{position:static;width:2.1em;height:2.1em}.cf-r div{min-width:0}.cf-r b{display:block;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-r u{display:block;height:.42em;margin-top:.22em;border-radius:9px;background:rgba(8,0,31,.5);overflow:hidden;text-decoration:none}.cf-r u s{display:block;height:100%;border-radius:9px;transform-origin:0 50%;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0) 60%),var(--c)}
.cf-r>em{font:800 1.05em "Bricolage Grotesque",sans-serif;font-style:normal;font-variant-numeric:tabular-nums}
.cf-r.me{background:#ECD567;color:#26076D;box-shadow:0 0 0 2px #08001F,0 0 22px rgba(255,216,74,.5)}.cf-r.me u{background:rgba(38,7,109,.28)}.cf-r.me u s{background:#5330B4}
.cf-e{position:absolute;left:0;top:0;padding:.18em .7em .22em;border:2.5px solid #12033A;border-radius:99px;background:#FFFBF2;color:#26076D;font:800 clamp(12px,1.75vmin,18px)/1.15 "Bricolage Grotesque",sans-serif;white-space:nowrap;pointer-events:none;will-change:transform;box-shadow:0 3px 0 rgba(8,0,31,.5)}
.cf-e.n{white-space:pre-line;max-width:8.4em;text-align:center;font-size:clamp(11px,1.5vmin,15px);border-radius:12px;line-height:1.1}.cf-e.o{background:linear-gradient(180deg,#FFF0A8,#F6C83C)}.cf-e.a{background:linear-gradient(180deg,#fff,#CBD2E2)}.cf-e.z{background:linear-gradient(180deg,#FFD9BC,#E09A60)}.cf-e.v{background:#ECD567;box-shadow:0 0 0 3px rgba(255,216,74,.45),0 3px 0 rgba(8,0,31,.5);font-size:clamp(14px,2.1vmin,22px)}
.cf-c{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-content:center;height:100%}.cf-c div{padding:10px 12px;border-radius:14px;background:rgba(8,0,31,.38);border:2px solid rgba(236,213,103,.35)}.cf-c .l{grid-column:1/-1}.cf-c b{display:block;font:400 clamp(24px,3.1vw,44px)/1 "Lilita One",sans-serif;color:#FFD84A;overflow-wrap:anywhere}.cf-c .l b{font-size:clamp(20px,2.1vw,31px)}.cf-c span{font-size:clamp(12.5px,1.05vw,16px);line-height:1.2;display:block;margin-top:3px}
.cf-gen{position:absolute;left:0;right:0;top:0;text-align:center;padding:0 16px;will-change:transform;text-shadow:0 2px 10px #08001F}
.cf-gen h4{margin:2.3em 0 .5em;font:400 clamp(24px,4.4vmin,42px)/1.1 "Lilita One",sans-serif;color:#ECD567}.cf-gen p{margin:.12em auto;max-width:34em;font-size:clamp(17px,2.7vmin,26px);font-weight:600}.cf-gen .me{color:#FFD84A;font-size:clamp(24px,4.2vmin,40px);font-weight:800}.cf-gen img{border-radius:50%;box-shadow:0 0 0 5px #E3A92B;width:clamp(110px,20vmin,190px);display:block;margin:2em auto 0}
.cf-gw{position:absolute;inset:0;overflow:hidden;background:radial-gradient(60% 90% at 50% 50%,rgba(13,2,50,.74),rgba(13,2,50,.35));-webkit-mask:linear-gradient(180deg,transparent 3%,#000 18%,#000 84%,transparent);mask:linear-gradient(180deg,transparent 3%,#000 18%,#000 84%,transparent)}
.cf.haut .cf-p{left:12px;right:12px;width:auto;top:calc(max(18px,env(safe-area-inset-top)) + 68px);height:36%;padding:11px 13px;border-radius:18px}.cf.haut .cf-t{padding:0 54px}.cf.haut .cf-c{gap:7px}.cf.haut .cf-c div{padding:7px 10px}.cf.haut .cf-c b{font-size:24px}.cf.haut .cf-c .l b{font-size:20px}.cf.haut .cf-n{margin-top:5px}
.cf.bas .cf-p{top:13%;height:76%}
`;

  const VIDS = { "sapin-1er-decembre": [4, 3], "sapin-25-decembre": [4, 3], "porte-ouverture": [1, 1], "tirage-brigade": [1, 1], "cloture-jeux": [3, 3.63], "enquete-ouverture": [3, 4], "enquete-25-banc": [3, 4] };
  const image = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; };

  async function monter(zone, O) {
    const d = O.D, W = O.W, calme = Boolean(O.calme), Q = { n: 2 }; // Q.n : qualité (2 pleine, 1 réduite, 0 allégée)
    if (!document.getElementById("cf-css")) { const s = document.createElement("style"); s.id = "cf-css"; s.textContent = CSS; document.head.appendChild(s); }
    const T = await import(BASE + "lib/three-cloture.min.js");
    try { await Promise.all(["400 20px 'Lilita One'", "800 20px 'Bricolage Grotesque'"].map(f => document.fonts.load(f))); } catch (e) { /* police absente : repli */ }
    const el = document.createElement("div"); el.className = "cf"; zone.appendChild(el);
    const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: Boolean(O.capture) });
    R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    el.appendChild(R.domElement); R.domElement.setAttribute("aria-hidden", "true");
    const div = (c, t) => { const e = document.createElement(t || "div"); e.className = c; el.appendChild(e); return e; };
    div("cf-vg"); const dV = div("cf-v"), dG = div("cf-g"), dT = div("cf-t"), dP = div("cf-p"), dGen = div("cf-gw"); dGen.hidden = true;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 400);
    const tous = []; // à libérer à la fin
    const garde = x => { tous.push(x); return x; };
    const tex = c => { const x = garde(new T.CanvasTexture(c)); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x; };

    // Reflets : un ciel peint (violet, deux grandes lampes chaudes), pour le verre et l'or.
    { const c = toile(512, 256), g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, "#FFF0CE"); f.addColorStop(.26, "#D9B8F2"); f.addColorStop(.48, "#6A45C8"); f.addColorStop(.55, "#4A2A5A"); f.addColorStop(1, "#1A0838"); g.fillStyle = f; g.fillRect(0, 0, 512, 256);
      for (const [x, y, w, e, k] of [[70, 34, 92, 46, "#FFF3D2"], [300, 26, 120, 40, "#FFE2B0"], [430, 92, 40, 62, "#E5B4FF"], [200, 96, 26, 50, "#FFFFFF"]]) { g.shadowColor = k; g.shadowBlur = 26; g.fillStyle = k; g.fillRect(x, y, w, e); }
      const t = tex(c); t.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(R); S.environment = garde(pm.fromEquirectangular(t)).texture; S.environmentIntensity = .45; pm.dispose(); }

    // Lumières : une lampe principale chaude qui porte les ombres, un contre-jour violet, un appoint.
    const hemi = new T.HemisphereLight("#E6DCFF", "#6A3A2A", 1.05), cle = new T.DirectionalLight("#FFE9C4", 2.5), contre = new T.DirectionalLight("#9A7BFF", 1.5);
    cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -.0006; cle.shadow.normalBias = .03; cle.shadow.radius = 5;
    Object.assign(cle.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
    S.add(hemi, cle, cle.target, contre, contre.target);
    const gyro = new T.SpotLight("#FF2A3C", 0, 60, .5, .7, .6), gyro2 = new T.SpotLight("#FF2A3C", 0, 60, .5, .7, .6), poursuite = new T.SpotLight("#FFE6A8", 0, 60, .2, .6, .3); S.add(gyro, gyro.target, gyro2, gyro2.target, poursuite, poursuite.target);

    const std = (c, o) => garde(new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5 }, o)));
    const OR = std("#F2B632", { metalness: .95, roughness: .24 }), ARG = std("#D5DBEA", { metalness: .95, roughness: .26 }), BRZ = std("#C77A3E", { metalness: .9, roughness: .32 });
    for (const m of [OR, ARG, BRZ]) { m.envMap = S.environment; m.envMapIntensity = 1.5; }
    const geo = g => garde(g), ombre = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
    const arrondi = (w, e, r) => { const s = new T.Shape(), x = -w / 2, y = -e / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + e - r); s.quadraticCurveTo(x + w, y + e, x + w - r, y + e); s.lineTo(x + r, y + e); s.quadraticCurveTo(x, y + e, x, y + e - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
    // Pavé à coins et arêtes arrondis, posé à plat, dessus à y = 0.
    const pave = (w, e, ht, r, b = .06) => { const g = new T.ExtrudeGeometry(arrondi(w - 2 * b, e - 2 * b, r), { depth: ht - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); g.rotateX(-Math.PI / 2); g.translate(0, -ht + b, 0); return geo(g); };
    const plat = (w, e) => { const g = new T.PlaneGeometry(w, e); g.rotateX(-Math.PI / 2); return geo(g); };
    const bois = (a, b, n = 46) => { const c = toile(512), g = c.getContext("2d"); g.fillStyle = a; g.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) { const y = has(i) * 512; g.strokeStyle = b; g.globalAlpha = .1 + has(i + 90) * .28; g.lineWidth = 1 + has(i + 7) * 5; g.beginPath(); g.moveTo(-10, y); g.bezierCurveTo(150, y + 26 * (has(i + 3) - .5), 330, y + 34 * (has(i + 5) - .5), 522, y + 12 * (has(i + 9) - .5)); g.stroke(); } const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

    /* ---------- Décor du plateau ---------- */
    const PL = new T.Group(); S.add(PL);
    { const c = toile(1024), g = c.getContext("2d"), f = g.createRadialGradient(512, 512, 60, 512, 512, 512); f.addColorStop(0, "#4A22A8"); f.addColorStop(.4, "#2E1180"); f.addColorStop(.78, "#170550"); f.addColorStop(1, "rgba(13,2,50,0)"); g.fillStyle = f; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = "rgba(236,213,103,.32)"; for (const [r, l] of [[318, 3], [330, 1.5], [420, 1.5]]) { g.lineWidth = l; g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
      for (let i = 0; i < 24; i++) { g.save(); g.translate(512, 512); g.rotate(i * Math.PI / 12); g.fillStyle = ["#EC7739", "#ECD567", "#E5B4D9", "#8E72E0"][i % 4]; g.globalAlpha = .2; g.beginPath(); g.moveTo(0, -410); g.bezierCurveTo(24, -378, 20, -345, 0, -340); g.bezierCurveTo(-20, -345, -24, -378, 0, -410); g.fill(); g.restore(); }
      const m = garde(new T.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: .62, metalness: 0 })); var SOL = new T.Mesh(plat(62, 62), m); SOL.receiveShadow = true; S.add(SOL); }
    const planche = ombre(new T.Mesh(pave(12.1, 12.1, .7, .7, .14), std("#FFFFFF", { map: (() => { const t = bois("#A65A26", "#4A1E08"); t.repeat.set(.12, .12); return t; })(), roughness: .42 }))); planche.position.y = .7; PL.add(planche);
    { const c = toile(1024), g = c.getContext("2d"); g.fillStyle = "#F7E3B8"; g.fillRect(0, 0, 1024, 1024); g.globalAlpha = .2; for (let i = 0; i < 500; i++) { g.fillStyle = has(i) > .5 ? "#D9B878" : "#FFF6DC"; g.beginPath(); g.arc(has(i + .1) * 1024, has(i + .2) * 1024, 3 + has(i + .3) * 20, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = "#8A4B1F"; g.lineWidth = 6; g.strokeRect(22, 22, 980, 980); g.lineWidth = 2; g.strokeRect(36, 36, 952, 952);
      const tapis = new T.Mesh(plat(11.3, 11.3), std("#FFFFFF", { map: tex(c), roughness: .8 })); tapis.position.y = .712; tapis.receiveShadow = true; PL.add(tapis); }
    const PAS = 2.1, caseXZ = n => { const r = Math.floor(n / 5), c = n % 5; return [((r % 2 ? 4 - c : c) - 2) * PAS, (r - 2) * PAS]; }, Y0 = .94;
    const FAM = { q: "questions", j: "adresse", c: "casse-tete", b: "blind-test" }, ico = {};
    await Promise.all(Object.entries(FAM).map(async ([k, f]) => { ico[k] = await image(BASE + "img/palmares/famille-" + f + ".svg"); }));
    const cases = [], COULC = ["#EC7739", "#8E72E0", "#E9A6D8", "#ECD567", "#59B98B"], gCase = pave(1.94, 1.94, .24, .3, .05), gDessus = plat(1.8, 1.8);
    for (let n = 0; n < 25; n++) {
      const g = new T.Group(), [x, z] = caseXZ(n), coul = n === 24 ? "#F6C83C" : COULC[n % 5], sombre = n !== 24 && n % 5 < 2;
      const c = toile(256), q = c.getContext("2d"); q.fillStyle = coul; q.beginPath(); q.roundRect(0, 0, 256, 256, 38); q.fill(); const f = q.createLinearGradient(0, 0, 256, 256); f.addColorStop(0, "rgba(255,255,255,.34)"); f.addColorStop(.5, "rgba(255,255,255,0)"); q.fillStyle = f; q.fill(); q.strokeStyle = "rgba(255,251,242,.85)"; q.lineWidth = 5; q.beginPath(); q.roundRect(15, 15, 226, 226, 26); q.stroke();
      q.font = "400 104px 'Lilita One',sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.lineJoin = "round"; q.strokeStyle = sombre ? "#26076D" : "#FFFBF2"; q.lineWidth = 12; q.strokeText(n + 1, 128, 104); q.fillStyle = sombre ? "#FFFBF2" : "#26076D"; q.fillText(n + 1, 128, 104);
      const fs = [...new Set(d.EP.filter(e => e.jour === n + 1).map(e => e.f))].slice(0, 4); fs.forEach((k, i) => { if (ico[k]) q.drawImage(ico[k], 128 + (i - fs.length / 2) * 60, 164, 60, 60); });
      g.add(ombre(new T.Mesh(gCase, std(coul, { roughness: .45 }))));
      const t = new T.Mesh(gDessus, garde(new T.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: .42 }))); t.position.y = .004; t.receiveShadow = true; g.add(t); g.position.set(x, Y0, z); PL.add(g); cases.push(g);
    }

    // Flacons gradués posés sur les cases : le niveau dit la présence du jour.
    const tour = P => geo(new T.LatheGeometry(P.map(p => new T.Vector2(p[0], p[1])), 28));
    const verre = garde(new T.MeshPhysicalMaterial({ color: "#F1ECFF", transparent: true, opacity: .26, roughness: .06, metalness: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false }));
    const gFl = tour([[0, 0], [.5, 0], [.56, .06], [.56, 1.3], [.5, 1.46], [.26, 1.6], [.24, 1.84], [.3, 1.86], [.3, 1.94], [.22, 1.94]]), gLi = geo(new T.CylinderGeometry(.5, .5, 1, 28)); gLi.translate(0, .5, 0);
    const gCa = tour([[0, 0], [.33, 0], [.33, .2], [.28, .25], [0, .25]]);
    const inst = (g, m, n, o = true) => { const i = new T.InstancedMesh(g, m, n); i.instanceMatrix.setUsage(T.DynamicDrawUsage); i.frustumCulled = false; i.castShadow = o; S.add(i); return i; };
    const iLi = inst(gLi, std("#FFFFFF", { roughness: .18, metalness: .05, emissive: "#FFFFFF", emissiveIntensity: .05 }), 25), iFl = inst(gFl, verre, 25, false), iCa = inst(gCa, OR, 25); iFl.renderOrder = 3;
    const co = new T.Color(); const moiJ = d.me >= 0 ? d.J[d.me] : null;
    for (let n = 0; n < 25; n++) iLi.setColorAt(n, co.set(moiJ && moiJ.vus.has(n + 1) ? "#FFC21F" : ["#8E72E0", "#5AA9E6", "#F27CA8"][n % 3]));
    const O3 = new T.Object3D(), mat = (i, n, x, y, z, s, ry = 0, rx = 0, rz = 0) => { O3.position.set(x, y, z); O3.rotation.set(rx, ry, rz); if (Array.isArray(s)) O3.scale.set(...s); else O3.scale.setScalar(Math.max(1e-4, s)); O3.updateMatrix(); i.setMatrixAt(n, O3.matrix); };

    // Le sapin du site en volume : quatre barres, 24 gouttes de verre (3, 5, 7, 9), une étoile.
    const AR = new T.Group(); PL.add(AR); AR.position.set(-8.3, 0, -2);
    const gGo = tour([[0, -.62], [.2, -.58], [.38, -.4], [.43, -.18], [.36, .06], [.2, .32], [.08, .52], [0, .6]]), gouttes = []; let kg = 0;
    const mBois = std("#8A4B1F", { roughness: .6 }); AR.add(ombre(new T.Mesh(geo(new T.CylinderGeometry(.16, .26, 7.8, 14)), mBois)).translateY(3.9), ombre(new T.Mesh(pave(2.6, 2.6, .5, .4, .1), mBois)).translateY(.5));
    [[3, 6.7], [5, 5.2], [7, 3.7], [9, 2.2]].forEach(([n, y]) => { const b = ombre(new T.Mesh(geo(new T.CylinderGeometry(.07, .07, (n - 1) * .98 + .7, 10)), OR)); b.rotation.z = Math.PI / 2; b.position.y = y; AR.add(b);
      for (let i = 0; i < n; i++) { const m = ombre(new T.Mesh(gGo, garde(new T.MeshPhysicalMaterial({ color: ["#FFC21F", "#EC7739", "#E98BC8", "#8E72E0", "#59CF8B"][kg % 5], roughness: .12, clearcoat: 1, transparent: true, opacity: .95, emissive: ["#FF9A00", "#E0480A", "#D04C9F", "#6A3FD0", "#1FA35C"][kg % 5], emissiveIntensity: 0 })))); m.position.set((i - (n - 1) / 2) * .98, y - .78, 0); AR.add(m); gouttes.push(m); kg++; } });
    const etoileS = (r, q) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, v = i % 2 ? r * q : r; s[i ? "lineTo" : "moveTo"](Math.cos(a) * v, Math.sin(a) * v); } s.closePath(); return s; };
    const etoile = ombre(new T.Mesh(geo(new T.ExtrudeGeometry(etoileS(.85, .46), { depth: .16, bevelEnabled: true, bevelSize: .07, bevelThickness: .09, bevelSegments: 3 })), garde(new T.MeshStandardMaterial({ color: "#FFD23C", metalness: .7, roughness: .22, emissive: "#FFB000", emissiveIntensity: .2 })))); etoile.position.y = 8.35; AR.add(etoile);

    // Lueurs : un dégradé rond, ajouté à l'image (étoile, ampoules, projecteurs).
    const cLu = toile(128); { const g = cLu.getContext("2d"), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, "rgba(255,255,255,1)"); f.addColorStop(.25, "rgba(255,255,255,.45)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
    const tLu = tex(cLu), lueur = (c, s, o = 1) => { const m = new T.Sprite(garde(new T.SpriteMaterial({ map: tLu, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false }))); m.scale.setScalar(s); return m; };
    const luE = lueur("#FFC84A", 5); luE.position.copy(etoile.position); AR.add(luE);

    // Écran de cinéma : cadre de bois, liseré d'or, ampoules ; une vidéo du site dedans, son affiche tant qu'elle n'est pas prête.
    const EC = new T.Group(); S.add(EC); const vid = {}, ecrans = {};
    const gAmp = geo(new T.SphereGeometry(.1, 10, 8));
    for (const [nom, [w0, h0]] of Object.entries(VIDS)) {
      const k = 5.4 / Math.sqrt(w0 * h0), w = w0 * k, e = h0 * k, g = new T.Group(); g.visible = false; EC.add(g);
      const cadre = ombre(new T.Mesh(pave(w + .9, e + .9, .42, .35, .1), std("#3B1A9C", { roughness: .35 }))); cadre.rotation.x = Math.PI / 2; cadre.position.set(0, e / 2 + 1.25, 0);
      const lis = new T.Mesh(pave(w + .32, e + .32, .1, .16, .04), OR); lis.rotation.x = Math.PI / 2; lis.position.set(0, e / 2 + 1.25, .05);
      const m = garde(new T.MeshBasicMaterial({ color: "#FFFFFF", toneMapped: false })), p = new T.Mesh(geo(new T.PlaneGeometry(w, e)), m); p.position.set(0, e / 2 + 1.25, .07); g.add(cadre, lis, p);
      for (const s of [-1, 1]) { const j = ombre(new T.Mesh(geo(new T.CylinderGeometry(.13, .2, 1.3, 12)), mBois)); j.position.set(s * w * .34, .6, -.25); g.add(j); }
      const A = [], px = .62; for (let x = -w / 2; x <= w / 2 + .01; x += w / Math.round(w / px)) A.push([x, e + .31], [x, -.31]); for (let y = 0; y <= e + .01; y += e / Math.round(e / px)) A.push([-w / 2 - .31, y], [w / 2 + .31, y]);
      const mA = [0, 1].map(() => garde(new T.MeshBasicMaterial({ color: "#FFE9A0", toneMapped: false }))), iA = mA.map((mm, q) => { const L = A.filter((_, i) => i % 2 === q), ii = new T.InstancedMesh(gAmp, mm, L.length); L.forEach(([x, y], n) => mat(ii, n, x, y + 1.25, .1, 1)); g.add(ii); return ii; });
      image(BASE + "img/cloture/" + nom + ".webp").then(i => { if (i && !m.map) { const t = garde(new T.Texture(i)); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; m.map = t; m.needsUpdate = true; sale = true; } });
      ecrans[nom] = { g, m, mA, e };
    }
    let sale = true;
    const video = nom => { if (vid[nom] || O.sansVideo) return vid[nom]; const v = document.createElement("video"); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.loop = false; v.src = BASE + "video/" + nom + ".mp4"; vid[nom] = v;
      v.addEventListener("playing", () => { const e = ecrans[nom]; if (!e.v) { e.v = garde(new T.VideoTexture(v)); e.v.colorSpace = T.SRGBColorSpace; e.m.map = e.v; e.m.needsUpdate = true; } }); return v; };

    /* ---------- Meeples ---------- */
    // L'avatar sans son jeton, sur un liseré de bois clair ; le contour de l'ensemble est découpé puis extrudé.
    const TM = 224, BOISC = "#EBC88E";
    const contours = (px, n) => { // suit les bords des pixels pleins ; rend des boucles de points [x, y]
      const A = new Uint8Array((n + 2) * (n + 2)), w = n + 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) A[(y + 1) * w + x + 1] = px[(y * n + x) * 4 + 3] > 110 ? 1 : 0;
      const E = new Map(), aj = (a, b) => { const l = E.get(a); if (l) l.push(b); else E.set(a, [b]); };
      for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) if (A[y * w + x]) { const i = y * w + x, a = i, b = i + 1, c = i + w + 1, e = i + w; if (!A[i - w]) aj(a, b); if (!A[i + 1]) aj(b, c); if (!A[i + w]) aj(c, e); if (!A[i - 1]) aj(e, a); }
      const L = []; while (E.size) { const s = E.keys().next().value, B = []; let c = s; do { const l = E.get(c); if (!l) break; B.push([c % w - 1, Math.floor(c / w) - 1]); const nx = l.pop(); if (!l.length) E.delete(c); c = nx; } while (c !== s && B.length < 9000); L.push(B); }
      return L.map(B => { let s = 0; B.forEach((p, i) => { const q = B[(i + 1) % B.length]; s += p[0] * q[1] - q[0] * p[1]; }); return { B, s: s / 2 }; }); };
    async function decouper(a, b) {
      const svg = W ? W.avatar([a && a[0], a && a[1], a && a[2], 0, a && a[4]], {}) : ""; if (!svg) return null;
      const s = svg.replace(/<circle cx="60" cy="60" r="56"[^>]*>/, "").replace(/<path d="[^"]*" fill="none" stroke="#fff" stroke-width="17"[^>]*>/, "").replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="' + TM + '" height="' + TM + '" ').replace('viewBox="0 0 120 120"', 'viewBox="-4 -2 128 128"');
      const im = await image("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s)); if (!im) return null;
      const c = toile(TM), g = c.getContext("2d"), o = toile(TM), q = o.getContext("2d"); q.drawImage(im, 0, 0, TM, TM); q.globalCompositeOperation = "source-in"; q.fillStyle = BOISC; q.fillRect(0, 0, TM, TM);
      for (let i = 0; i < 20; i++) g.drawImage(o, Math.cos(i * Math.PI / 10) * 4.6, Math.sin(i * Math.PI / 10) * 4.6);
      // Petit modèle pour le contour, avant d'imprimer le dessin
      const N = 112, p = toile(N), pg = p.getContext("2d", { willReadFrequently: true }); pg.drawImage(c, 0, 0, N, N); g.drawImage(im, 0, 0, TM, TM);
      const B = contours(pg.getImageData(0, 0, N, N).data, N).filter(l => l.s > 60), lisse = P => { let L = P; for (let k = 0; k < 2; k++) L = L.map((p, i) => { const m = L.length, a = L[(i + m - 1) % m], b = L[(i + 1) % m], a2 = L[(i + m - 2) % m], b2 = L[(i + 2) % m]; return [(p[0] * 2 + a[0] + b[0] + a2[0] + b2[0]) / 6, (p[1] * 2 + a[1] + b[1] + a2[1] + b2[1]) / 6]; }); return L.filter((_, i) => i % 3 === 0); };
      const bas = Math.max(...B.flatMap(l => l.B.map(x => x[1]))), E = 2.15 / N, sh = B.map(l => { const s = new T.Shape(); lisse(l.B).forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"]((x - N / 2) * E, (bas - y) * E)); s.closePath(); return s; });
      const uv = { generateTopUV: (G, v, a, b, c) => [a, b, c].map(i => new T.Vector2(v[i * 3] / E / N + .5, 1 - (bas - v[i * 3 + 1] / E) / N)), generateSideWallUV: () => [0, 1, 2, 3].map(() => new T.Vector2(.5, .5)) };
      const ge = geo(new T.ExtrudeGeometry(sh, { depth: .24, bevelEnabled: true, bevelSize: .025, bevelThickness: .04, bevelSegments: 2, curveSegments: 1, UVGenerator: uv })); ge.translate(0, .02, -.12);
      // L'arrondi de l'arête déborde du dessin : le fond de la planche d'impression est du bois, pas du vide.
      g.globalCompositeOperation = "destination-over"; g.fillStyle = BOISC; g.fillRect(0, 0, TM, TM);
      const m = new T.Mesh(ge, [garde(new T.MeshStandardMaterial({ map: tex(c), roughness: .44 })), std(b === undefined ? "#B97C3C" : "#C08A4A", { roughness: .55 })]); return ombre(m);
    }
    const MEE = [], NB = d.J.length, petit = NB > 34 ? .8 : NB > 20 ? .9 : 1;
    for (let i = 0; i < NB; i++) { const g = new T.Group(), c = new T.Group(); let m = null; try { m = await decouper(d.J[i].a, d.J[i].b); } catch (e) { /* dessin illisible : pion simple */ }
      if (!m) { m = ombre(new T.Mesh(geo(new T.ConeGeometry(.5, 1.4, 16)), std("#ECD567"))); m.position.y = .7; }
      c.add(m); g.add(c); S.add(g); MEE.push({ g, c }); if (i % 6 === 5) await new Promise(r => setTimeout(r, 0)); }
    // Le repère du joueur : anneau d'or au sol et lueur.
    const ANN = new T.Group(); { const a = new T.Mesh(geo(new T.TorusGeometry(.92, .075, 10, 48)), garde(new T.MeshStandardMaterial({ color: "#FFD23C", emissive: "#FFB000", emissiveIntensity: .9, metalness: .5, roughness: .25 }))); a.rotation.x = Math.PI / 2; const l = lueur("#FFC84A", 3.6, .55); l.position.y = .3; ANN.add(a, l); S.add(ANN); }
    const meeple = (i, x, y, z, o = {}) => { const m = MEE[i], s = o.s === undefined ? 1 : o.s, sq = o.ecrase || 0; m.g.visible = s > .01; m.g.position.set(x, y, z); m.g.rotation.y = o.ry === undefined ? Math.PI / 4 : o.ry; m.c.rotation.set(o.tang || 0, o.tour || 0, o.pen || 0); m.c.scale.set(s * (1 + sq * .5), s * (1 - sq), s * (1 + sq * .5)); if (i === d.me) { ANN.visible = !o.sansAnneau && s > .01; ANN.position.set(x, (o.sol === undefined ? y : o.sol) + .07, z); ANN.scale.setScalar(s); } };

    /* ---------- Scène du podium, tours des brigades, tournette ---------- */
    const SX = 100, BX = 200, TX = 300, SC = new T.Group(), BR = new T.Group(), TO = new T.Group(); SC.position.x = SX; BR.position.x = BX; TO.position.x = TX; S.add(SC, BR, TO);
    const mVio = std("#5A2FC4", { roughness: .32 }), mScene = std("#FFFFFF", { map: (() => { const t = bois("#D0632B", "#7A2C0A", 60); t.repeat.set(.1, .1); return t; })(), roughness: .35 });
    const disque = (r, e, m, y) => { const o = ombre(new T.Mesh(geo(new T.CylinderGeometry(r, r + .1, e, 72)), m)); o.position.y = y; return o; };
    SC.add(disque(9.4, .5, OR, .1), disque(9.3, .5, mScene, .22)); BR.add(disque(9.4, .5, OR, .1), disque(9.3, .5, mScene, .22)); TO.add(disque(2.9, .36, OR, .12), disque(2.75, .4, mVio, .22));
    const YS = .47, pastille = (txt, a, b, enc) => { const c = toile(192), g = c.getContext("2d"), f = g.createRadialGradient(70, 56, 10, 96, 96, 100); f.addColorStop(0, "#fff"); f.addColorStop(.35, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.arc(96, 96, 92, 0, 7); g.fill(); g.strokeStyle = enc; g.lineWidth = 6; g.beginPath(); g.arc(96, 96, 78, 0, 7); g.stroke(); g.fillStyle = enc; g.font = "400 112px 'Lilita One',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 96, 102); return tex(c); };
    const medaille = (n, r = .62) => { const g = new T.Group(), c = ombre(new T.Mesh(geo(new T.CylinderGeometry(r, r, .14, 40)), [OR, ARG, BRZ][n - 1])); c.rotation.x = Math.PI / 2; const f = new T.Mesh(geo(new T.CircleGeometry(r * .93, 40)), garde(new T.MeshStandardMaterial({ map: pastille(n, ["#F6C83C", "#D3D9E6", "#E09A60"][n - 1], ["#B97D0C", "#7F8AA3", "#96501F"][n - 1], ["#4A2F00", "#252C3D", "#3D1C05"][n - 1]), transparent: true, roughness: .3, metalness: .35 }))); f.position.z = .075; g.add(c, f); return g; };
    const MAR = [null, { x: 0, e: 2.3 }, { x: -3.15, e: 1.55 }, { x: 3.15, e: 1 }], marches = [null];
    for (const n of [1, 2, 3]) { const g = new T.Group(), { x, e } = MAR[n], b = ombre(new T.Mesh(pave(3, 2.7, e, .22, .07), mVio)), f = ombre(new T.Mesh(pave(3.12, 2.82, .16, .24, .05), OR)); b.position.y = e; f.position.y = e + .03; const med = medaille(n); med.position.set(0, e * .5, 1.42); g.add(b, f, med); g.position.set(x, YS, -.6); SC.add(g); marches.push({ g, med }); }
    // Coupe : le ballon de verre du laboratoire, en or.
    const coupe = new T.Group(); { const c = ombre(new T.Mesh(tour([[0, 0], [.52, 0], [.52, .12], [.3, .2], [.13, .36], [.13, .5], [.34, .62], [.58, .86], [.62, 1.12], [.5, 1.36], [.24, 1.54], [.2, 1.8], [.3, 1.86], [.3, 1.94], [.17, 1.94], [.15, 1.6]]), OR)); coupe.add(c); for (const s of [-1, 1]) { const a = ombre(new T.Mesh(geo(new T.TorusGeometry(.32, .065, 10, 28, Math.PI * 1.25)), OR)); a.position.set(s * .66, 1.16, 0); a.rotation.z = s > 0 ? -Math.PI * .62 : Math.PI * .37; coupe.add(a); } const l = lueur("#FFD060", 3.4, .6); l.position.y = 1.1; coupe.add(l); SC.add(coupe); }
    // Rideau : deux pans plissés.
    const pans = [-1, 1].map(s => { const g = new T.PlaneGeometry(11, 11, 80, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4.6) * .26 + Math.sin(p.getX(i) * 1.7) * .14); g.computeVertexNormals(); g.translate(s * 5.5, 5.5, 0); const m = ombre(new T.Mesh(geo(g), std("#7A35E0", { roughness: .62, side: T.DoubleSide }))); m.position.set(0, 0, -5); SC.add(m); return m; });
    const faisceau = c => { const g = new T.ConeGeometry(2.4, 15, 40, 1, true); g.translate(0, -7.5, 0); const a = g.attributes.position, k = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) k.fill(Math.max(0, 1 + a.getY(i) / 15) ** 1.6, i * 3, i * 3 + 3); g.setAttribute("color", new T.BufferAttribute(k, 3)); return new T.Mesh(geo(g), garde(new T.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }))); };
    const fx = [faisceau("#FFE08C"), faisceau("#FFE08C"), faisceau("#C9A8FF")]; fx.forEach(f => S.add(f));
    const viser = (f, x0, y0, z0, x1, y1, z1, o) => { f.position.set(x0, y0, z0); f.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize()); f.material.opacity = o; f.visible = o > .005; };
    // Tours des brigades
    const TB = d.B.map((b, i) => { const g = new T.Group(), e = mix(1.5, 4.6, d.B[0].tot > 0 ? lim(b.tot / d.B[0].tot, 0, 1) ** 1.6 : .5), t = ombre(new T.Mesh(pave(2.1, 2.1, e, .28, .08), std(b.coul, { roughness: .36 }))), f = ombre(new T.Mesh(pave(2.24, 2.24, .16, .3, .05), b.rang === 1 ? OR : std("#FFFBF2"))); t.position.y = e; f.position.y = e + .03;
      const em = new T.Group(), di = ombre(new T.Mesh(geo(new T.CylinderGeometry(1, 1, .16, 48)), std("#FFFBF2"))), m = garde(new T.MeshStandardMaterial({ transparent: true, roughness: .4 })), fa = new T.Mesh(geo(new T.CircleGeometry(.9, 48)), m); di.rotation.x = Math.PI / 2; fa.position.z = .085; em.add(di, fa); em.position.y = e + 1.15; fa.visible = false;
      image(BASE + "img/emblemes/" + b.img + ".webp").then(im => { if (!im) return; const c = toile(256); c.getContext("2d").drawImage(im, 14, 14, 228, 228); m.map = tex(c); m.needsUpdate = true; fa.visible = true; sale = true; });
      g.add(t, f, em); BR.add(g); return { g, em, e, b }; });
    // Ordre de scène : la première au centre, puis en alternance.
    const PLB = [0, -1, 1, -2, 2], xB = i => PLB[i] * 3.05, zB = i => -1.9 + Math.abs(PLB[i]) * .55;

    // Guirlandes au fond des scènes et derrière le plateau.
    const gAm = geo(new T.SphereGeometry(.13, 10, 8)), GU = [0, 1].map(() => { const i = new T.InstancedMesh(gAm, garde(new T.MeshBasicMaterial({ color: "#FFE9A0", toneMapped: false })), 66); i.frustumCulled = false; S.add(i); return i; });
    const guirlande = (X, az, r, y, t) => GU.forEach((g, q) => { for (let i = 0; i < 66; i++) { const n = i * 2 + q, rg = n % 3, f = Math.floor(n / 3) / 43, a = az + Math.PI + (f - .5) * 2.5, ar = Math.abs(((f * 5) % 1) - .5) * 2; mat(g, i, X + Math.sin(a) * (r + rg * 1.4), y + rg * 2.1 + ar * ar * 1.5, Math.cos(a) * (r + rg * 1.4), 1); } g.instanceMatrix.needsUpdate = true; g.material.color.set((Math.floor(t * 1.6) % 2) === q ? "#FFF0B4" : "#C98A2A"); });

    /* ---------- Particules ---------- */
    const nCo = 190, iCo = inst(geo(new T.BoxGeometry(.2, .012, .13)), garde(new T.MeshStandardMaterial({ color: "#fff", roughness: .5, side: T.DoubleSide })), nCo, false); for (let i = 0; i < nCo; i++) iCo.setColorAt(i, co.set(["#F6C83C", "#EC7739", "#E9A6D8", "#FFFBF2", "#8E72E0", "#7BE3A0"][i % 6]));
    const nPi = 44, iPi = inst(geo(new T.CylinderGeometry(.3, .3, .08, 24)), OR, nPi);
    const neige = (() => { const n = 320, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(has(i) - .5) * 44, has(i + .5) * 24, (has(i + .25) - .5) * 44], i * 3); const g = geo(new T.BufferGeometry()); g.setAttribute("position", new T.BufferAttribute(p, 3)); const m = new T.Points(g, garde(new T.PointsMaterial({ map: tLu, size: .34, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending, color: "#FFEFD0" }))); m.frustumCulled = false; S.add(m); return m; })();
    const confettis = (t, x, y, z, actif) => { iCo.visible = actif && t > 0; if (!iCo.visible) return; for (let i = 0; i < nCo; i++) { const a = has(i) * 6.28, v = 2 + has(i + .3) * 6.5, tt = Math.max(0, t - has(i + .7) * .5), fr = 1 - Math.exp(-tt * 1.5), yy = y + (6 + has(i + .4) * 6) * fr - .95 * tt * (1.1 + has(i + .6)); mat(iCo, i, x + Math.cos(a) * v * fr + Math.sin(tt * 2 + i) * .3, Math.max(.5, yy), z + Math.sin(a) * v * fr, 1, tt * 2 + i, tt * (2 + has(i) * 4), tt * 3); } iCo.instanceMatrix.needsUpdate = true; };

    /* ---------- Étiquettes et panneau ---------- */
    const etq = {}, v3 = new T.Vector3(); let L = 0, H = 0, haut = false, vues = [];
    const etiquette = (cle, txt, cl, x, y, z, o = 1) => { let e = etq[cle]; if (!e) { e = etq[cle] = div("cf-e " + (cl || "")); e.textContent = txt; e.w = 0; } if (e.textContent !== txt) { e.textContent = txt; e.w = 0; } if (e.dataset.c !== cl) { e.dataset.c = cl; e.className = "cf-e " + (cl || ""); e.w = 0; } vues.push([e, x, y, z, o]); };
    const poserEtiquettes = () => { const P = []; for (const k in etq) etq[k].vu = false;
      for (const [e, x, y, z, o] of vues) { v3.set(x, y, z).project(cam); e.vu = o > .02 && v3.z < 1; if (!e.vu) continue; if (!e.w) { e.hidden = false; e.w = e.offsetWidth; e.hh = e.offsetHeight; } P.push({ e, o, x: lim((v3.x + 1) / 2 * L, e.w / 2 + 6, L - e.w / 2 - 6), y: (1 - v3.y) / 2 * H - e.hh }); }
      P.sort((a, b) => b.y - a.y); P.forEach((p, i) => { for (let j = 0; j < i; j++) { const q = P[j]; if (Math.abs(p.x - q.x) < (p.e.w + q.e.w) / 2 + 4 && p.y > q.y - q.e.hh - 3 && p.y < q.y + q.e.hh) p.y = q.y - q.e.hh - 4; } p.e.style.transform = "translate(" + (p.x - p.e.w / 2).toFixed(1) + "px," + p.y.toFixed(1) + "px)"; p.e.style.opacity = p.o; });
      for (const k in etq) if (etq[k].hidden === etq[k].vu) etq[k].hidden = !etq[k].vu; };
    let pCle = "", zP = null;
    const panneau = (cle, titre, droite, note, o) => { dP.style.opacity = o; dP.style.visibility = o > .01 ? "" : "hidden"; if (pCle !== cle) { pCle = cle; dP.innerHTML = "<h3><span></span><em></em></h3><div class='cf-z'></div>" + (note ? "<p class='cf-n'></p>" : ""); dP.querySelector("h3 span").textContent = titre; if (note) dP.querySelector(".cf-n").textContent = note; zP = dP.querySelector(".cf-z"); zP.m = null; } const e = dP.querySelector("em"); if (e.textContent !== droite) e.textContent = droite; return zP; };
    const jeton = x => (W ? W.avatar(x.a, { brigade: x.b }).replace(/ppc(\d+)/g, "cfc$1") : "");
    const coulJ = x => (x.b !== undefined && W ? W.BRIGADES[x.b].c : ["#EC7739", "#8E72E0", "#E9A6D8", "#59B98B", "#5AA9E6", "#ECD567"][d.J.indexOf(x) % 6]);
    // Classement qui se double : le trio de tête, puis le joueur et ses voisins. dd : cran décimal (jour).
    const classement = (z, A, Sr, me, dd, nb, vis, coul) => {
      if (!z.m) { z.m = A.map((x, i) => { const e = document.createElement("div"); e.className = "cf-r" + (i === me ? " me" : ""); e.innerHTML = "<i></i>" + vis(x) + "<div><b></b><u><s></s></u></div><em></em>"; e.querySelector("b").textContent = (i === me && x.p ? "Vous, " : "") + (x.p || x.nom); e.style.setProperty("--c", coul(x)); z.appendChild(e); return { e, i: e.firstChild, s: e.querySelector("s"), v: e.lastChild }; }); }
      const zh = z.clientHeight; if (!zh) return; const k = Math.floor(lim(dd, 0, J_ENQ)), q = Math.min(J_ENQ, k + 1), f = doux(k01(dd - k, .15, .85)), n = Math.min(nb, A.length), eh = zh / (n + (A.length > n ? .35 : 0)), fs = lim(eh * .33, 9, 19), val = i => mix(Sr.V[i][k], Sr.V[i][q], f), pl = i => mix(Sr.pl[k][i], Sr.pl[q][i], f), mx = Math.max(1, ...A.map((_, i) => val(i))), ma = me >= 0 ? pl(me) : 0, dec = Math.max(0, ma - (n - 2)), cap = me >= 0 && A.length > n ? k01(ma, n - 3, n - 1.5) : 0;
      if (z.fs !== fs) { z.fs = fs; z.style.fontSize = fs + "px"; }
      A.forEach((x, i) => { const p = pl(i), m = z.m[i]; let y = p, o = 1; if (p > 2.5 && dec > 0) { y = p - dec; o = k01(y, 2.35, 2.9); } if (p > 2.5) y += .35 * cap; if (y > n - .4 + .35 * cap) o = Math.min(o, 1 - k01(y, n - .6 + .35 * cap, n - .2 + .35 * cap)); if (i === me) o = 1;
        m.e.style.opacity = o; m.e.style.visibility = o < .02 ? "hidden" : ""; if (o < .02) return; m.e.style.height = (eh * .88).toFixed(1) + "px"; m.e.style.transform = "translateY(" + (y * eh).toFixed(1) + "px)"; m.e.style.zIndex = i === me ? 3 : 1; const r = String(Sr.rg[f > .5 ? q : k][i]); if (m.i.textContent !== r) m.i.textContent = r; const t = dd >= J_ENQ ? num(Sr.V[i][J_ENQ]) : String(Math.round(val(i))); if (m.v.textContent !== t) m.v.textContent = t; m.s.style.transform = "scaleX(" + Math.max(.01, val(i) / mx).toFixed(3) + ")"; }); };
    // Courbes des places : le trio, le joueur, les autres en filigrane. part(i) : avancement de la ligne i, de 0 à 1.
    const KS = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, J_ENQ];
    const courbes = (z, A, Sr, me, vis, part, nom, coul) => {
      const w = z.clientWidth, e = z.clientHeight; if (!w || !e) return; const g = lim(w * (A[0] && A[0].nom ? .4 : .25), 66, 170), N = A.length, X = k => 24 + (w - g - 24) * (k - 1) / (J_ENQ - 1), Y = p => 8 + (e - 34) * (N > 1 ? p / (N - 1) : 0);
      if (!z.m || z.m.w !== w || z.m.e !== e) { let s = ""; for (const k of [1, 5, 10, 15, 20, 25]) s += '<line x1="' + X(k) + '" x2="' + X(k) + '" y1="2" y2="' + (e - 22) + '" stroke="#CFC2F5" stroke-opacity=".18"/><text x="' + X(k) + '" y="' + (e - 5) + '" text-anchor="middle" font-size="12" fill="#CFC2F5">' + k + "</text>"; s += '<text x="' + (X(26) + 3) + '" y="' + (e - 5) + '" font-size="12" fill="#ECD567">enquête</text><text x="2" y="' + (Y(0) + 4) + '" font-size="12" fill="#CFC2F5">1er</text>' + (N > 3 ? '<text x="2" y="' + (Y(N - 1) + 4) + '" font-size="12" fill="#CFC2F5">' + ord(N) + "</text>" : "");
        const fort = A.map((_, i) => i === me || vis.includes(i)), ord2 = A.map((_, i) => i).sort((a, b) => (a === me) - (b === me) || fort[a] - fort[b]); let yy = [];
        for (const i of ord2) { let p = ""; let k0 = 0; for (const k of KS) { const x = X(k), y = Y(Sr.pl[k][i]); if (!k0) p = "M" + x.toFixed(1) + " " + y.toFixed(1); else { const x0 = X(k0), y0 = Y(Sr.pl[k0][i]), m = (x - x0) / 2; p += "C" + (x0 + m).toFixed(1) + " " + y0.toFixed(1) + " " + (x - m).toFixed(1) + " " + y.toFixed(1) + " " + x.toFixed(1) + " " + y.toFixed(1); } k0 = k; }
          const c = i === me ? "#FFD84A" : coul(A[i]); if (fort[i]) s += '<path d="' + p + '" fill="none" stroke="#12033A" stroke-width="' + (i === me ? 11 : 8) + '" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1.01" data-i="' + i + '"/>'; s += '<path d="' + p + '" fill="none" stroke="' + c + '" stroke-width="' + (i === me ? 7 : fort[i] ? 4.5 : 1.6) + '"' + (fort[i] ? "" : ' stroke-opacity=".28"') + ' stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1.01" data-i="' + i + '"/>'; }
        const LB = A.map((_, i) => i).filter(i => fort[i]).map(i => ({ i, y: Y(Sr.pl[J_ENQ][i]) })).sort((a, b) => a.y - b.y); LB.forEach((l, k) => { if (k && l.y < LB[k - 1].y + 17) l.y = LB[k - 1].y + 17; });
        for (const l of LB) s += '<g data-n="' + l.i + '"><circle cx="' + X(26) + '" cy="' + Y(Sr.pl[J_ENQ][l.i]) + '" r="6" fill="' + (l.i === me ? "#FFD84A" : coul(A[l.i])) + '" stroke="#12033A" stroke-width="2"/><text x="' + (X(26) + 12) + '" y="' + (l.y + 5) + '" font-size="13" font-weight="800" fill="' + (l.i === me ? "#FFD84A" : "#FFF6DC") + '">' + h((t => (t.length > Math.floor(g / 7.6) ? t.slice(0, Math.floor(g / 7.6) - 1) + "…" : t))(l.i === me && !A[l.i].nom ? "Vous" : nom(A[l.i]))) + "</text></g>";
        z.innerHTML = '<svg viewBox="0 0 ' + w + " " + e + '">' + s + "</svg>"; z.m = { w, e, p: [...z.querySelectorAll("path")], n: [...z.querySelectorAll("g[data-n]")] }; }
      z.m.p.forEach(p => { const v = part(+p.dataset.i); p.style.strokeDashoffset = (1 - v).toFixed(4); p.style.visibility = v > .002 ? "" : "hidden"; }); z.m.n.forEach(p => { p.style.opacity = k01(part(+p.dataset.n), .95, 1); });
    };
    // Bâtons de présence, les jours du joueur en or.
    const batons = (z, t) => { const P = d.freq || d.pres, mx = Math.max(1, ...P); if (!z.m) { z.innerHTML = '<div style="position:absolute;inset:0 0 20px;display:flex;align-items:flex-end;gap:2.5px">' + P.slice(1).map((v, i) => '<i style="flex:1;height:' + (v / mx * 88 + 1) + "%;border-radius:5px 5px 2px 2px;transform-origin:50% 100%;background:linear-gradient(90deg,rgba(255,255,255,.4),rgba(255,255,255,0) 55%)," + (moiJ && moiJ.vus.has(i + 1) ? "#FFC21F" : "#8E72E0") + '"></i>').join("") + '</div><div style="position:absolute;left:0;right:0;bottom:0;display:flex;font-size:12px;color:#CFC2F5">' + P.slice(1).map((_, i) => '<span style="flex:1;text-align:center;overflow:visible;white-space:nowrap">' + (i % 5 === 4 || !i ? i + 1 : "") + "</span>").join("") + "</div>"; z.m = [...z.firstChild.children]; } z.m.forEach((e, i) => { e.style.transform = "scaleY(" + rebond(k01(t, i * .34, i * .34 + .7)).toFixed(3) + ")"; }); };
    const cartes = (z, C, t) => { if (!z.m) { z.innerHTML = '<div class="cf-c">' + C.map(c => "<div" + (c[2] ? ' class="l"' : "") + "><b>" + h(c[0]) + "</b><span>" + h(c[1]) + "</span></div>").join("") + "</div>"; z.m = [...z.firstChild.children]; } z.m.forEach((e, i) => { const k = rebond(k01(t, i * .7, i * .7 + .55)); e.style.transform = "scale(" + k.toFixed(3) + ")"; e.style.opacity = k01(t, i * .7, i * .7 + .25); }); };

    /* ---------- Chemins des meeples ---------- */
    const chemin = v => { v = lim(v, 0, 24); const a = caseXZ(Math.floor(v)), b = caseXZ(Math.min(24, Math.ceil(v))), f = v % 1; return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };
    const caseDe = (i, k) => d.sJ.V[i][k] / d.max * 24, dec = i => [((i * 7) % 5 - 2) * .27, ((i * 3) % 4 - 1.5) * .3];
    // Attente : chaque brigade sur son tapis rond, devant et à droite du plateau ; groupe restreint : en arc devant le plateau.
    const TAP = d.groupe || !d.B.length ? null : [0, 1, 2, 3, 4].map(k => { const a = mix(-.34, 1.91, k / 4); return [Math.cos(a) * 9.6 + 0.2, Math.sin(a) * 9.6 + .2]; });
    if (TAP) d.B.forEach(b => { const [x, z] = TAP[b.b], m = disque(1.95, .12, std(b.coul, { roughness: .55 }), .06), a = disque(2.08, .1, std("#FFFBF2"), .045); m.position.x = a.position.x = x; m.position.z = a.position.z = z; PL.add(m, a); });
    const attente = i => { const x = d.J[i]; if (TAP && x.b !== undefined) { const M = d.B.find(b => b.b === x.b).M, k = M.indexOf(x), n = M.length, [cx, cz] = TAP[x.b]; if (n === 1) return [cx, cz]; const r = k ? (k % 2 ? 1.25 : .8) : 0, a = k * 2.4; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; } const a = mix(-.3, 1.87, NB > 1 ? i / (NB - 1) : .5), r = 8.6 + (i % 2) * 1.1; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const YA = TAP ? .13 : .02;
    // Course : du cran k au suivant, chaque meeple saute à son tour dans la première moitié du jour.
    const course = (dd, t) => { const k = Math.floor(lim(dd, 0, J_ENQ)), q = Math.min(J_ENQ, k + 1); MEE.forEach((_, i) => { const r = has(i + .11) * .35, f = k01(dd - k, r, r + .5), e = doux(f), o = dec(i), depart = k === 0, va = caseDe(i, k), vb = caseDe(i, q); let x, z, y = Y0, n = Math.abs(vb - va); if (depart) { const A = attente(i), B = chemin(vb); x = mix(A[0], B[0] + o[0], e); z = mix(A[1], B[1] + o[1], e); y = mix(YA, Y0, e); n = 5; } else { const P = chemin(mix(va, vb, e)); x = P[0] + o[0]; z = P[1] + o[1]; }
      const s = (i === d.me ? 1.18 : 1) * petit, sa = n > .02 ? Math.sin(Math.PI * f) * Math.min(2.4, .55 + n * .5) : 0, ec = n > .02 ? Math.max(0, Math.sin(k01(dd - k, r + .5, r + .68) * Math.PI)) * .16 : 0; meeple(i, x, y + sa, z, { s, sol: y, ecrase: ec, pen: n > .02 && f > 0 && f < 1 ? Math.sin(f * Math.PI * 2) * -.14 : Math.sin(t * 1.7 + i) * .018 }); if (i === d.me || i < 3 && !haut || i < 1) etiquette("j" + i, i === d.me ? "Vous" : d.J[i].p, i === d.me ? "v" : "", x, y + sa + 1.98 * s, z); }); };

    /* ---------- Chapitres ---------- */
    const nbE = d.EP.length, nbJ = d.J.length, mienneB = d.B.findIndex(b => b.moi), cBase = { c: [0, .6, 0], h: [9.4, 7.2], az: Math.PI / 4, el: .62 };
    const aCote = { panneau: true };
    const CH = [
      { id: "ouverture", nom: "Le plateau se déplie", d: 12, lieu: "P", zic: 0, sur: "Noël en Pharmaco 2026", titre: "Le plateau de décembre",
        cam: u => ({ c: [0, .8, 0], h: [mix(7.4, 9, doux(u / 12)), mix(5.4, 7, doux(u / 12))], az: Math.PI / 4 + mix(-.9, 0, sort(k01(u, 0, 8))), el: mix(.95, .62, sort(k01(u, 0, 8))) }),
        pose: (u, t) => { etatCases(u - .6); MEE.forEach((_, i) => meeple(i, 0, 0, 0, { s: 0 })); if (d.me >= 0) { const f = k01(u, 6.4, 7.7), [x, z] = chemin(0); meeple(d.me, x, Y0 + chute(f) * 11, z, { s: u > 6.3 ? 1.5 : 0, sol: Y0, ecrase: Math.sin(k01(u, 7.05, 7.35) * Math.PI) * .2, tour: (1 - sort(f)) * 7 }); if (u > 7.8) etiquette("j" + d.me, "Vous", "v", x, Y0 + 3.5, z, k01(u, 7.8, 8.2)); } sapin(0, t); flacons(-1); },
        gros: u => [k01(u, .5, 1.3) * (1 - k01(u, 4.9, 5.7)), "Générique de fin", "Le plateau de décembre", "25 portes, 25 gouttes, un seul lot"] },
      { id: "depart", nom: "La ligne de départ", d: 14, lieu: "P", zic: 0, sur: "Personnel habilité", titre: d.groupe ? nbJ + " joueurs sur la ligne de départ" : nbJ + " joueurs, " + d.B.length + " brigades",
        cam: u => ({ c: [.6, 2.4, .6], h: [haut ? 10 : 11.6, 9.2], az: Math.PI / 4 + mix(.12, -.1, u / 14), el: .6 }),
        pose: (u, t) => { etatCases(9); sapin(0, t); flacons(-1); MEE.forEach((_, i) => { const b = d.J[i].b, g = TAP ? b : i / nbJ * 5, t0 = 1.2 + g * 1.15 + has(i) * .8, f = k01(u, t0, t0 + 1.05), [x, z] = attente(i), s = (i === d.me ? 1.25 : 1) * petit; meeple(i, x, YA + chute(f) * 12, z, { s: u > t0 ? s : 0, sol: YA, tour: (1 - sort(f)) * 5, ecrase: Math.sin(k01(u, t0 + .38, t0 + .62) * Math.PI) * .18, pen: f >= 1 ? Math.sin(u * 5 + i) * .05 : 0 }); if (i === d.me) etiquette("j" + i, "Vous", "v", x, YA + 2 * s, z, k01(u, t0 + 1, t0 + 1.4)); });
          if (TAP) d.B.forEach(b => { const [x, z] = TAP[b.b]; etiquette("b" + b.b, b.nom, "", x * 1.16, .1, z * 1.16, k01(u, 2.2 + b.b * 1.15, 2.7 + b.b * 1.15)); }); if (!d.groupe) ecran("tirage-brigade", u - 2, -1.7, -8.6, -.06); } },
      { id: "sapin", nom: "Le sapin", d: 22, lieu: "P", zic: 0, sur: "Chapitre 1", titre: "Un sapin, 25 gouttes", ...aCote,
        cam: u => ({ c: [-.6, 3.4, -.6], h: [9.6, 8.4], az: Math.PI / 4 + mix(-.16, .1, u / 22), el: .46 }),
        pose: (u, t) => { etatCases(9); sapin(1 + (u - 2) / .62, t); flacons(u - 2); aQuai(t); if (u < 9) ecran("sapin-1er-decembre", u, -1.7, -8.6, -.06); else ecran("sapin-25-decembre", u - 14, -1.7, -8.6, -.06); },
        pan: (u, o) => batons(panneau("pres", d.freq ? "Joueurs connectés par jour" : "Joueurs par jour d'épreuve", "pic : " + Math.max(...(d.freq || d.pres)), (d.freq ? "" : "Joueurs ayant joué au moins une épreuve du jour. ") + (moiJ ? "En or, vos jours à vous." : ""), o), u - 2) },
      { id: "course", nom: "La course des Pharmacogames", d: 40, lieu: "P", zic: 0, sur: u => { const k = Math.round(lim((u - 1.5) / 1.42, 0, 25)); return k < 1 ? "Chapitre 2" : "Le " + (k === 1 ? "1er" : k) + " décembre"; }, titre: "La course des Pharmacogames", ...aCote,
        cam: u => ({ c: [0, 3.5, 0], h: [mix(9.6, 8.9, u / 40), mix(8, 7.6, u / 40)], az: Math.PI / 4 + Math.sin(u / 40 * 6.28) * .2, el: mix(.52, .64, doux(u / 40)) }),
        pose: (u, t) => { etatCases(9); sapin(25, t); flacons(-1); const dd = lim((u - 1.5) / 1.42, 0, 25); course(dd, t); cases.forEach((c, n) => { c.position.y = Y0 + (Math.abs(dd - n - .5) < .5 ? Math.sin((dd - n) * Math.PI) * .12 : 0); }); if (u < 6.4) ecran("porte-ouverture", u - 1, -1.7, -8.6, -.06); else ecran("cloture-jeux", (u - 6.4) % 17.6, -1.7, -8.6, -.06); },
        pan: (u, o) => classement(panneau("course", "Le classement", ecart(lim((u - 1.5) / 1.42, 0, 25)), "Reconstitué : points définitifs, au jour de chaque épreuve. L'enquête vient après.", o), d.J, d.sJ, d.me, lim((u - 1.5) / 1.42, 0, 25), haut ? 5 : 7, jeton, coulJ) },
      { id: "enquete", nom: "L'enquête", d: 24, lieu: "P", zic: 1, sur: "Chapitre 3", titre: d.groupe ? "L'enquête" : "L'enquête des brigades", ...aCote,
        cam: u => ({ c: [mix(-.6, 0, doux(k01(u, 9, 14))), 3.5, mix(-3.6, 0, doux(k01(u, 9, 14)))], h: [mix(5.6, 9, doux(k01(u, 9, 14))), mix(5.2, 7.7, doux(k01(u, 9, 14)))], az: Math.PI / 4 + mix(.14, -.12, u / 24), el: mix(.44, .62, doux(k01(u, 9, 14))) }),
        pose: (u, t) => { etatCases(9); sapin(25, t, .25); flacons(-1); nuit = k01(u, 0, 1.2) * (1 - k01(u, 20.5, 23)); const s = u > 17 ? k01(u, 17, 21.5) : 0; course(25 + s * .9999, t); if (u < 8) ecran("enquete-ouverture", u, -1.7, -8.6, -.06); else ecran("enquete-25-banc", u - 8, -1.7, -8.6, -.06); pieces(u - 12.5); const a = u * 3.4; gyro.intensity = gyro2.intensity = 200 * nuit; gyro.position.set(-1.7, 9.5, -8.6); gyro2.position.copy(gyro.position); gyro.target.position.set(-1.7 + Math.cos(a) * 11, 0, -6 + Math.sin(a) * 11); gyro2.target.position.set(-1.7 - Math.cos(a) * 11, 0, -6 - Math.sin(a) * 11); },
        pan: (u, o) => { if (u < 12 && !d.groupe) { const z = panneau("enq", "Points d'enquête", "par brigade", "", o * (1 - k01(u, 11.4, 12))), X = enqB(); classement(z, d.B, X, mienneB, mix(0, 26, doux(k01(u, 1.5, 8))), 5, b => '<img src="' + BASE + "img/emblemes/" + b.img + '.webp" alt="">', b => b.coul); } else classement(panneau("enq2", "L'enquête rebat les cartes", u > 21 ? "classement final" : "+ enquête", d.groupe ? "Chacun ajoute les points de sa propre enquête." : "Chaque enquêteur ajoute les points de sa brigade.", o * (d.groupe ? 1 : k01(u, 12, 12.6))), d.J, d.sJ, d.me, 25 + k01(u, 17, 21.5), haut ? 5 : 7, jeton, coulJ); } },
      { id: "brigades", nom: "Les brigades", d: 18, lieu: "B", zic: 2, sans: d.groupe || d.B.length < 2, sur: "Chapitre 4", titre: u => (u > 8.6 ? d.B.filter(b => b.rang === 1).map(b => b.nom).join(" et ") : "Les brigades"), ...aCote,
        cam: u => ({ c: [BX, 3.1, .6], h: [mix(9.6, 8.7, doux(u / 18)), mix(5.9, 5.2, doux(u / 18))], az: Math.PI / 2 - Math.PI / 2 + mix(-.34, .3, u / 18), el: .27 }),
        pose: (u, t) => { TB.forEach((b, i) => { const r = d.B.length - 1 - i, t0 = .8 + r * 1.35, k = rebond(k01(u, t0, t0 + 1.3)); b.g.position.set(xB(i), YS - (b.e + 2.6) * (1 - k), zB(i)); b.em.rotation.y = Math.sin(t * 1.3 + i) * .35 + (1 - sort(k01(u, t0 + .6, t0 + 2))) * 6; etiquette("t" + b.b.b, (haut ? "" : b.b.court + "\n") + num(b.b.tot), i === 0 ? "o n" : "n", BX + xB(i), YS + b.e * .55, zB(i) + 1.3, k01(u, t0 + 1.2, t0 + 1.6)); });
          MEE.forEach((_, i) => { const x = d.J[i], k = d.B.findIndex(b => b.b === x.b); if (k < 0) return meeple(i, 0, 0, 0, { s: 0 }); const n = d.B[k].M.indexOf(x), T0 = .8 + (d.B.length - 1 - k) * 1.35 + 1 + n * .12, f = k01(u, T0, T0 + .6), rg = Math.floor(n / 3), px = xB(k) + (n % 3 - 1) * .92 + (rg % 2) * .3, pz = zB(k) + 2 + rg * .85, g = k === 0 && u > 8.6 ? Math.abs(Math.sin(u * 4.4 + n * .9)) * .7 : 0, s = (i === d.me ? .95 : .78); meeple(i, BX + px, YS + chute(f) * 8 + g, pz, { s: f > 0 ? s : 0, sol: YS, ry: 0, tour: k === 0 && u > 8.6 && n % 2 ? Math.sin(u * 2.2 + n) * .5 : 0 }); if (i === d.me) etiquette("j" + i, "Vous", "v", BX + px, YS + g + 1.95, pz, k01(u, T0 + .6, T0 + 1)); });
          confettis(u - 8.6, BX, 3.4, 0, u > 8.6); const a = k01(u, 7.6, 8.8); viser(fx[0], BX - 7, 15, 3, BX, 2, 0, .24 * a); viser(fx[1], BX + 7, 15, 3, BX, 2, 0, .24 * a); },
        pan: (u, o) => courbes(panneau("brig", "La place des brigades", "jour après jour", "Moyenne par membre actif, puis points d'enquête.", o), d.B, d.sB, mienneB, d.B.map((_, i) => i), () => doux(k01(u, 1.5, 8)), b => b.court, b => b.coul) },
      { id: "podium", nom: "La cérémonie", d: 38, lieu: "S", zic: 2, sur: "Cérémonie de clôture", titre: u => (u < 5 ? "Et maintenant, les joueurs" : u < 11.5 ? (POD[3].length ? "Troisième marche" : "Et maintenant, les joueurs") : u < 18 ? (POD[2].length ? "Deuxième marche" : "Le suspens est à son comble") : u < 20.4 ? "Et la coupe revient à…" : P1.map(i => d.J[i].p).slice(0, 3).join(" et ")), ...aCote,
        cam: u => { const z = doux(k01(u, 17, 19.5)) * (1 - doux(k01(u, 25, 28))); return { c: [SX + mix(0, 0, z), mix(3.3, 4.7, z), 0], h: [mix(mix(8.6, 8, k01(u, 0, 8)), 4.8, z), mix(5.8, 4.3, z)], az: mix(-.36, .3, u / 38), el: mix(.3, .2, z) }; },
        pose: (u, t) => { const ou = doux(k01(u, .8, 3.6)); pans.forEach((p, i) => { p.scale.x = mix(1, .3, ou); p.position.x = (i ? 1 : -1) * mix(0, 7.2, ou); });
          const vu = new Set(); [[3, 5.4], [2, 11.9], [1, 18.9]].forEach(([n, t0]) => { const M = POD[n], a = marches[n], k = rebond(k01(u, 2.6 + (3 - n) * .35, 3.9 + (3 - n) * .35)); a.g.visible = M.length > 0; a.g.position.y = YS - (MAR[n].e + .3) * (1 - k); a.med.rotation.y = (1 - sort(k01(u, t0 + 1.2, t0 + 2.6))) * 9.4; a.med.scale.setScalar(Math.max(.001, rebond(k01(u, t0 + 1.2, t0 + 1.9)))); a.med.visible = M.length > 0;
            M.slice(0, 4).forEach((i, j) => { vu.add(i); const m = Math.min(4, M.length), larg = m > 1 ? 2.3 : 0, xx = MAR[n].x + (m > 1 ? (j / (m - 1) - .5) * larg : 0), s = (m > 2 ? 1 : m > 1 ? 1.2 : n === 1 ? 1.65 : 1.45), f = k01(u, t0, t0 + 1.25), A = place(i), e = doux(f), x = mix(A[0], xx, e), z = mix(A[1], -.5 + (m > 1 ? j % 2 * .4 : 0), e), y = mix(YS, YS + MAR[n].e + .05, e), dz = f >= 1 ? Math.abs(Math.sin((u - t0) * 3.6 + j)) * .32 * (1 - k01(u, t0 + 7, t0 + 10)) : 0; meeple(i, SX + x, y + Math.sin(Math.PI * f) * 3.4 + dz, z, { s: mix(.9, s, e), sol: y, ry: 0, tour: f < 1 ? e * 6.283 : 0, ecrase: Math.sin(k01(u, t0 + 1.25, t0 + 1.55) * Math.PI) * .2 }); etiquette("p" + i, (i === d.me ? "Vous, " : "") + d.J[i].p, ["", "o", "a", "z"][n], SX + x, y + dz + 2 * s, z, f >= 1 ? 1 : 0); }); });
          foule(u, vu); const c = k01(u, 20.2, 21.6); coupe.visible = c > 0 && P1.length > 0; coupe.position.set(MAR[1].x, YS + MAR[1].e + 4.5 + chute(c) * 5 + Math.sin(u * 1.8) * .1, -.5); coupe.rotation.y = u * 1.3; coupe.scale.setScalar(.82); confettis(u - 20.4, SX, 4.6, 0, u > 20.4);
          const so = k01(u, 1, 3), fq = u < 5.4 ? 0 : u < 11.9 ? 3 : u < 17.5 ? 2 : 1, fo = fq && POD[fq].length ? fq : 0, x = fo ? MAR[fo].x : Math.sin(u * 1.4) * 4; viser(fx[0], SX - 8, 15, 4, SX + x, 1.5, 0, .26 * so); viser(fx[1], SX + 8, 15, 4, SX + x, 1.5, 0, .26 * so); viser(fx[2], SX, 16, -3, SX + Math.sin(u) * 5, 0, 2, .12 * so); nuit = .45 * (1 - k01(u, 19.6, 20.6)); poursuite.intensity = 20 * so; poursuite.position.set(SX, 16, 9); poursuite.target.position.set(SX + x, 2, 0); },
        pan: (u, o) => courbes(panneau("pod", "Leur mois, place par place", d.me >= 0 && d.J[d.me].rang > 3 ? "en or, vous" : "", "Reconstitué d'après les points définitifs de chaque jour.", o), d.J, d.sJ, d.me, [].concat(POD[1], POD[2], POD[3]).slice(0, 7), i => { const r = d.J[i].rang; return doux(r === 3 ? k01(u, 6, 10.5) : r === 2 ? k01(u, 12.5, 17) : r === 1 ? k01(u, 21, 26) : i === d.me ? k01(u, 26.5, 31) : k01(u, 26.5, 31)); }, x => x.p, coulJ) },
      { id: "vous", nom: "Votre mois", d: 12, lieu: "T", zic: 2, sans: d.me < 0, sur: "Votre lot de décembre", titre: d.me >= 0 ? d.J[d.me].p : "", ...aCote,
        cam: u => ({ c: [TX, 1.95, 0], h: [3.3, 2.9], az: mix(-.3, .25, u / 12), el: .2 }),
        pose: u => { MEE.forEach((_, i) => { if (i !== d.me) meeple(i, 0, 0, 0, { s: 0 }); }); const f = k01(u, .3, 1.2); meeple(d.me, TX, .44 + chute(f) * 7 + (f >= 1 ? Math.abs(Math.sin(u * 2.6)) * .12 : 0), 0, { s: 1.75, sol: .42, ry: 0, tour: (1 - sort(k01(u, .3, 2.2))) * 9 + Math.sin(u * .9) * .5 }); viser(fx[0], TX - 5, 13, 3, TX, 1, 0, .24); viser(fx[1], TX + 5, 13, 3, TX, 1, 0, .24); confettis(u - 1.6, TX, 1, -1.5, u > 1.6 && moiJ.rang <= 3); },
        pan: (u, o) => { const b = d.bilan; cartes(panneau("vous", "Certificat d'analyse", "lot conforme", "", o), [[ord(moiJ.rang), "sur " + nbJ + " joueurs"], [num(moiJ.pts), "points au total"], [moiJ.rang <= 3 ? "Podium" : num(b.seuil), moiJ.rang <= 3 ? "vous y êtes" : b.seuil >= 2 ? "points du podium" : "point du podium"], [b.jours + "/25", "jours d'épreuves joués"]].concat(b.best ? [[b.best.e.titre, "votre meilleure épreuve : " + num(b.best.r.p) + " sur " + num(b.best.r.m || b.best.e.max), 1]] : []), u - 1.2); } },
      { id: "merci", nom: "Les remerciements", d: 30, lieu: "P", zic: 2, sur: "", titre: "",
        cam: u => ({ c: [0, 1, 0], h: [mix(8.6, 11.5, doux(u / 30)), mix(6.6, 8.6, doux(u / 30))], az: Math.PI / 4 + mix(-.5, .35, u / 30), el: mix(.5, .72, doux(u / 30)) }),
        pose: (u, t) => { etatCases(9); sapin(25, t); flacons(-1); MEE.forEach((_, i) => { const P = chemin(caseDe(i, J_ENQ)), o = dec(i), g = Math.abs(Math.sin(u * 3.1 + has(i) * 6)) * .55; meeple(i, P[0] + o[0], Y0 + g, P[1] + o[1], { s: (i === d.me ? 1.2 : 1) * petit, sol: Y0, tour: Math.sin(u * 1.4 + i) * .35 }); }); confettis((u % 9) + .2, 0, 3, 0, true); } },
    ].filter(c => !c.sans);
    let t00 = 0; CH.forEach(c => { c.t0 = t00; t00 += c.d; }); const DUREE = t00;
    const POD = [null, 1, 2, 3].map(n => (n ? d.J.map((x, i) => i).filter(i => d.J[i].rang === n && d.J[i].pts > 0) : [])), P1 = POD[1];
    let nuit = 0, _enq = null; const enqB = () => _enq || (_enq = suivre(d.B, (b, k) => b.enq * k / J_ENQ));
    const ecart = dd => { if (d.me < 0) return ""; const k = Math.round(dd), r = d.sJ.rg[k], m = d.sJ.V[d.me][k]; if (!k) return ""; if (r[d.me] <= 3) return m > 0 ? "vous êtes sur le podium" : ""; const s = Math.min(...d.J.map((_, i) => i).filter(i => r[i] <= 3).map(i => d.sJ.V[i][k])); return "podium à " + pts(s - m); };
    const etatCases = u => cases.forEach((c, n) => { const k = rebond(k01(u, n * .11, n * .11 + .8)); c.visible = k > 0; c.scale.setScalar(Math.max(.001, k)); const [, z] = caseXZ(n); c.position.y = Y0 + (1 - k) * 2.2; c.position.z = z; c.rotation.x = (1 - sort(k01(u, n * .11, n * .11 + .8))) * 2.6; });
    const flacons = u => { const P = d.freq || d.pres, mx = Math.max(1, ...P), on = u > 0; iLi.visible = iFl.visible = iCa.visible = on; if (!on) return; for (let n = 0; n < 25; n++) { const [x, z] = caseXZ(n), a = rebond(k01(u, n * .34, n * .34 + .6)), q = P[n + 1] / mx * 1.3 * sort(k01(u, n * .34 + .2, n * .34 + 1.4)), s = Math.max(.001, a); mat(iFl, n, x, Y0, z, [s, s * .9, s]); mat(iCa, n, x, Y0 + 1.94 * .9 * s, z, s); mat(iLi, n, x, Y0 + .05, z, [s, Math.max(.001, q * .9 * s), s]); } for (const i of [iLi, iFl, iCa]) i.instanceMatrix.needsUpdate = true; };
    const sapin = (n, t, f = 1) => { gouttes.forEach((g, i) => { const a = k01(n, i, i + 1); g.material.emissiveIntensity = a * (.42 + .16 * Math.sin(t * 2.4 + i * 1.3)) * f; g.scale.setScalar(.9 + .12 * a + Math.sin(k01(n, i, i + 1) * Math.PI) * .35); g.rotation.y = t * .5 + i; }); const e = k01(n, 24, 25) * f; etoile.material.emissiveIntensity = .15 + e; luE.material.opacity = e * (.7 + .2 * Math.sin(t * 3)); luE.scale.setScalar(4 + e * 2.4); etoile.rotation.y = Math.sin(t * .8) * .5; AR.rotation.y = Math.PI / 4 + Math.sin(t * .3) * .08; };
    const aQuai = t => MEE.forEach((_, i) => { const [x, z] = attente(i); meeple(i, x, YA, z, { s: (i === d.me ? 1.25 : 1) * petit, sol: YA, pen: Math.sin(t * 1.9 + i) * .04 }); if (i === d.me) etiquette("j" + i, "Vous", "v", x, YA + 2.5 * petit, z); });
    const pieces = u => { iPi.visible = u > 0 && u < 6.5; if (!iPi.visible) return; for (let i = 0; i < nPi; i++) { const m = i % NB, a = has(i + .9) * 3, f = k01(u, a, a + 1.1), P = chemin(caseDe(m, 25)), o = dec(m); mat(iPi, i, P[0] + o[0] + (has(i) - .5) * .7, Y0 + 1.6 + (1 - f * f) * 13, P[1] + o[1] + (has(i + .2) - .5) * .7, f > 0 && f < 1 && d.J[m].pe > 0 ? 1 : 0, u * 5 + i, 1.2 + u * 6); } iPi.instanceMatrix.needsUpdate = true; };
    // Public de la cérémonie : en éventail des deux côtés, tourné vers nous.
    const place = i => { const k = d.J.length - 1 - i, s = k % 2 ? 1 : -1, r = Math.floor(k / 2), rg = Math.floor(r / 4), c = r % 4; return NB > 34 ? [s * (1.7 + c * 1.15 + (rg % 2) * .5), 3 + rg * .78 - c * .6] : [s * (2 + c * 1.45 + rg * .5), 3.3 + rg * 1.05 - c * .62]; };
    const foule = (u, vu) => MEE.forEach((_, i) => { if (vu.has(i)) return; const [x, z] = place(i), j = Math.abs(Math.sin(u * 3.2 + has(i) * 6.28)) * (u > 20.4 ? .5 : u > 6.4 ? .16 : .05), s = i === d.me ? 1.1 : NB > 34 ? .72 : .88; meeple(i, SX + x, YS + j, z, { s, sol: YS, ry: -x * .05 }); if (i === d.me) etiquette("j" + i, "Vous, " + ord(moiJ.rang), "v", SX + x, YS + j + 2 * s, z); });
    let ecN = "", lecture = false;
    const ecran = (nom, tt, x, z, ry) => { const e = ecrans[nom]; e.vu = true; e.g.visible = true; EC.position.set(x, 0, z); EC.rotation.y = Math.PI / 4 + ry; const b = Math.floor(temps * 3) % 2; e.mA[0].color.set(b ? "#FFF1B8" : "#9A6A1C"); e.mA[1].color.set(b ? "#9A6A1C" : "#FFF1B8");
      const v = video(nom); if (!v) return; tt = Math.max(0, tt); if (ecN !== nom) { ecN = nom; try { v.currentTime = Math.min(tt, (v.duration || 99) - .05); } catch (er) { /* pas prêt */ } }
      if (lecture) { if (v.paused && !v.ended && v.readyState > 1) v.play().catch(() => {}); if (v.duration && v.ended && tt < v.duration - .5) v.currentTime = tt; } else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - tt) > .2 && v.duration) try { v.currentTime = Math.min(tt, v.duration - .05); } catch (er) { /* rien */ } } };

    // Générique déroulant
    { const e = document.createElement("div"); e.className = "cf-gen"; const li = x => "<p" + (x.moi ? ' class="me"' : "") + ">" + h(x.p) + (x.moi ? ", vous !" : "") + "</p>";
      e.innerHTML = "<h4>Merci à toutes et à tous</h4><p>Ce lot a été préparé, contrôlé et libéré par :</p>" + (d.B.length ? d.B.map(b => "<h4>" + h(b.nom) + "</h4>" + b.M.map(li).join("")).join("") : "<h4>Les joueurs</h4>" + d.J.map(li).join("")) + "<h4>Avec le concours</h4><p>du père Noël, pour la logistique de nuit</p><p>de la hotte, pour son flux sans faille</p><p>des flacons du bowling, tombés avec dignité</p><p>et du préposé à la machine à café</p><h4>Conservation</h4><p>À garder dans un coin de la mémoire, à l'abri de la morosité.</p><p>À renouveler en décembre prochain.</p><img src='" + BASE + "img/logo-p.webp' alt=''><h4>Lot 2026 libéré</h4><p>Bonne année à l'équipe de pharmacotechnie</p>"; dGen.appendChild(e); dGen.e = e; }

    /* ---------- Image de la seconde t ---------- */
    const region = pan => (haut ? (pan ? [0, .49, 1, .47] : [0, .15, 1, .78]) : pan ? [.015, .15, .6, .8] : [.04, .13, .92, .82]);
    const fix = (c, u) => { const s = c.cam(u), r = region(Boolean(c.panneau)); return [...s.c, ...s.h, s.az, s.el, ...r]; };
    const cadrer = v => { const [x, y, z, hw, hh, az, el, rx, ry, rw, rh] = v, wp = Math.max(2 * hw / (rw * L), 2 * hh / (rh * H)), di = wp * H / (2 * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(x + di * Math.cos(el) * Math.sin(az), y + di * Math.sin(el), z + di * Math.cos(el) * Math.cos(az)); cam.near = Math.max(1, di - 60); cam.far = di + 90; cam.aspect = L / H; cam.lookAt(x, y, z); cam.setViewOffset(L, H, L / 2 - (rx + rw / 2) * L, H / 2 - (ry + rh / 2) * H, L, H); };
    let temps = 0, chap = -1;
    function poser(t) {
      temps = t = lim(t, 0, DUREE - .001); const n = CH.findIndex(c => t < c.t0 + c.d), c = CH[n], u = t - c.t0, av = CH[n - 1], ap = CH[n + 1];
      if (n !== chap) { chap = n; if (O.auChapitre) O.auChapitre(c, n, CH); }
      vues = []; nuit = 0; gyro.intensity = gyro2.intensity = poursuite.intensity = 0; fx.forEach(f => { f.visible = false; }); iCo.visible = iPi.visible = false; for (const k in ecrans) ecrans[k].vu = false; iLi.visible = iFl.visible = iCa.visible = false; ANN.visible = false;
      const P = c.lieu === "P"; PL.visible = P; SC.visible = c.lieu === "S"; BR.visible = c.lieu === "B"; TO.visible = c.lieu === "T"; const X = { P: 0, S: SX, B: BX, T: TX }[c.lieu]; SOL.position.x = X;
      c.pose(u, t);
      for (const k in ecrans) { const e = ecrans[k]; if (!e.vu) { e.g.visible = false; if (vid[k] && !vid[k].paused) vid[k].pause(); } }
      let v = fix(c, u); if (av && av.lieu === c.lieu && u < 1.8 && !calme) { const a = fix(av, av.d), k = doux(u / 1.8); v = v.map((x, i) => mix(a[i], x, k)); } cadrer(v);
      // Lumière de la scène, baissée pour l'enquête et le suspens
      hemi.intensity = mix(1.05, .34, nuit); cle.intensity = mix(2.5, .7, nuit); contre.intensity = mix(1.5, .9, nuit); S.environmentIntensity = mix(.45, .2, nuit); const face = P ? [7, 14, 12] : [-7, 15, 13]; cle.position.set(X + face[0], face[1], face[2]); cle.target.position.set(X, 0, 0); contre.position.set(X - 12, 9, -14); contre.target.position.set(X, 0, 0);
      GU.forEach(g => { g.visible = true; }); guirlande(X, P ? Math.PI / 4 : 0, P ? 17 : 12.5, P ? 6 : 5.4, t); neige.visible = Q.n > 0; neige.position.set(X, -(t * .55) % 6, 0); neige.rotation.y = t * .02;
      // Voile : au début, à la fin et au changement de lieu
      const coupe1 = !av || av.lieu !== c.lieu ? 1 - k01(u, 0, .55) : 0, coupe2 = !ap ? k01(u, c.d - 1.6, c.d) : ap.lieu !== c.lieu ? k01(u, c.d - .45, c.d) : 0; dV.style.opacity = Math.max(coupe1, coupe2);
      const su = typeof c.sur === "function" ? c.sur(u) : c.sur, ti = typeof c.titre === "function" ? c.titre(u) : c.titre, cleT = c.id + ti; if (dT.cle !== cleT) { dT.cle = cleT; dT.innerHTML = "<span></span><b></b>"; dT.lastChild.textContent = ti; } if (dT.firstChild.textContent !== su) dT.firstChild.textContent = su;
      const g = c.gros ? c.gros(u) : null; dT.style.opacity = (c.gros ? k01(u, 5.8, 6.5) : k01(u, .2, .8)) * (1 - k01(u, c.d - .5, c.d)); dG.style.opacity = g ? g[0] : 0; if (g && dG.cle !== g[2]) { dG.cle = g[2]; dG.innerHTML = "<i></i><b></b><p></p>"; dG.children[0].textContent = g[1]; dG.children[1].textContent = g[2]; dG.children[2].textContent = g[3]; }
      if (c.pan) c.pan(u, k01(u, .5, 1.1) * (1 - k01(u, c.d - .5, c.d))); else { dP.style.opacity = 0; dP.style.visibility = "hidden"; }
      const fin = c.id === "merci"; dGen.hidden = !fin; if (fin && calme) { dGen.style.overflowY = "auto"; dGen.e.style.cssText = "position:static;padding:14vh 16px 24vh"; } else if (fin) { const e = dGen.e, hh = e.offsetHeight, a = H * .9, b = -hh + H * .74; e.style.transform = "translateY(" + mix(a, b, k01(u, .4, c.d - 4.2)).toFixed(1) + "px)"; }
      cam.updateMatrixWorld(); cam.updateProjectionMatrix(); poserEtiquettes(); R.render(S, cam); sale = false;
    }
    const taille = () => { L = el.clientWidth || 1; H = el.clientHeight || 1; haut = H > L * 1.05; el.classList.toggle("haut", haut); el.classList.toggle("bas", !haut && H < 480); R.setPixelRatio(O.ratio || Math.min(devicePixelRatio || 1, [1, 1.35, 2][Q.n])); R.setSize(L, H, false); if (zP) zP.m = null, pCle = ""; for (const k in etq) etq[k].w = 0; sale = true; };
    const qualite = n => { Q.n = n; const s = [0, 1024, 2048][n]; cle.castShadow = n > 0; if (n && cle.shadow.mapSize.x !== s) { cle.shadow.mapSize.set(s, s); if (cle.shadow.map) { cle.shadow.map.dispose(); cle.shadow.map = null; } } taille(); };
    const ro = new ResizeObserver(() => { taille(); if (!lecture) poser(temps); }); taille(); if (O.qualite !== undefined) qualite(O.qualite); ro.observe(el);
    ["sapin-1er-decembre", "tirage-brigade"].forEach(video);

    let raf = 0, avant = 0, vu = 0, vt = 0, ferme = false;
    const tourner = n => { if (!lecture) return; raf = requestAnimationFrame(tourner); const dt = (n - avant) / 1000; avant = n; if (document.hidden) return; // onglet caché : le film attend
      poser(temps + Math.min(.25, Math.max(0, dt)));
      // Mesure : sous 26 images par seconde sur deux secondes, la qualité baisse d'un cran (netteté, puis ombres).
      vu++; vt += dt; if (vt > 2) { if (vu / vt < 26 && Q.n > 0 && O.qualite === undefined) qualite(Q.n - 1); vu = vt = 0; }
      const c = CH[chap + 1]; if (c && !c.pret && temps > c.t0 - 9) { c.pret = true; ({ sapin: ["sapin-25-decembre"], course: ["porte-ouverture", "cloture-jeux"], enquete: ["enquete-ouverture", "enquete-25-banc"] }[c.id] || []).forEach(video); }
      if (temps >= DUREE - .05) { api.pause(); if (O.aLaFin) O.aLaFin(); } };
    const api = { duree: DUREE, chapitres: CH.map(c => ({ id: c.id, nom: c.nom, t0: c.t0, d: c.d, zic: c.zic })), get temps() { return temps; }, get qualite() { return Q.n; }, get lecture() { return lecture; },
      lire() { if (lecture || ferme) return; lecture = true; avant = performance.now(); vu = vt = 0; raf = requestAnimationFrame(tourner); },
      pause() { lecture = false; cancelAnimationFrame(raf); for (const k in vid) try { vid[k].pause(); } catch (e) { /* rien */ } },
      aller(t) { ecN = ""; poser(t); },
      fin() { if (ferme) return; api.pause(); ferme = true; ro.disconnect(); for (const k in vid) { vid[k].removeAttribute("src"); try { vid[k].load(); } catch (e) { /* rien */ } } tous.forEach(x => { try { x.dispose(); } catch (e) { /* rien */ } }); R.dispose(); try { R.forceContextLoss(); } catch (e) { /* rien */ } el.remove(); } };
    poser(0);
    return api;
  }

  window.PharmacoClotureFilm = { preparer, monter };
})();
