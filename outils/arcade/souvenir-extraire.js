// Borne souvenir : fabrique treize copies de jeux (arcade/souvenir-flipper.js, -velo, -biathlon, -tir, -basket, -haies, -tour, -twirling, -seringue, -volley, -penalty,
// -badminton, -handball) à partir de
// jeux.js, qui n'est que lu. Dans ces jeux du concours le terrain est écrit en dur ; la copie le reçoit en paramètre (TERRAIN : arcade/souvenir-terrains.js pour
// les trois premiers, arcade/souvenir-variantes.js pour les six suivants, arcade/souvenir-adversaires.js pour les quatre derniers), le reste du jeu est repris mot pour mot.
// Usage : node outils/arcade/souvenir-extraire.js [verifier]   (verifier : les fichiers du dépôt sont-ils ceux que ce script produirait ?)
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), src = fs.readFileSync(R + '/jeux.js', 'utf8'), lignes = src.split('\n');
const ligne = t => { const L = lignes.map((l, i) => (l.includes(t) ? i : -1)).filter(i => i >= 0); if (!L.length) throw Error('introuvable : ' + t); return L[0]; };
// Une fonction de premier niveau (deux espaces de retrait), jusqu'à son accolade fermante.
const fonction = nom => { const i = lignes.findIndex(l => l.startsWith('  function ' + nom + '(')); let j = i; if (i < 0) throw Error('fonction ' + nom); if (!/}\s*$/.test(lignes[i]) || (lignes[i].match(/{/g) || []).length !== (lignes[i].match(/}/g) || []).length) while (lignes[++j] !== '  }'); return lignes.slice(i, j + 1).join('\n'); };
const entre = (a, b) => lignes.slice(ligne(a), ligne(b) + 1).join('\n');
const changer = (t, L) => { for (const [a, b, n = 1] of L) { const k = t.split(a).length - 1; if (k !== n) throw Error(k + ' fois au lieu de ' + n + ' : ' + a.slice(0, 90)); t = t.split(a).join(b); } return t; };
const AIDES = [lignes[ligne('  const N = "#26076D"')], '  const W = 360, H = 480;', '  const vib = n => { try { if (root.PharmacoVibre) root.PharmacoVibre(n); } catch (e) {} };', lignes[ligne('  const borne = (v, a, b)')], fonction('monter'), lignes[ligne('  const trait = (ctx, w)')], fonction('texte'), fonction('bandeau'), fonction('flacon'), fonction('boucle')];
const ICI = '  const ICI = "";';
const fichier = (nom, titre, aides, corps) => `/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   ${titre} de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.${nom}(TERRAIN) rend un jeu neuf { ${nom}(element, options), _coeur } ; TERRAIN : le terrain (${/flipper|velo|biathlon/.test(nom) ? 'arcade/souvenir-terrains.js' : /volley|penalty|badminton|handball/.test(nom) ? 'arcade/souvenir-adversaires.js' : 'arcade/souvenir-variantes.js'}). */
(root => {
${aides.join('\n')}
  root.PharmacoSouvenirCopies = root.PharmacoSouvenirCopies || {};
  root.PharmacoSouvenir_${nom} = 1;
  root.PharmacoSouvenirCopies.${nom} = TERRAIN => {
    const api = { _logo: "img/logo-p-verre.webp", _coeur: {} };
${corps}
    return api;
  };
})(typeof window !== "undefined" ? window : globalThis);
`;
const bloc = nom => { const a = ligne('Repère [' + nom + ']'), b = ligne('Fin [' + nom + ']'); return lignes.slice(a, b + 1).join('\n'); };
const tableau = (t, nom, val) => { const i = t.indexOf('const ' + nom + ' = ['); if (i < 0) throw Error(nom); const j = t.indexOf('];', i); return t.slice(0, i) + 'const ' + nom + ' = ' + val + ';' + t.slice(j + 2); };

/* --- Le flipper : bouchons, plots, étiquettes et rampes de la table ; TERRAIN.pas(s, b, dt) avant chaque pas de la bille, TERRAIN.fond(g) sur le décor, TERRAIN.dessus(ctx, s) sous les pièces --- */
let f = entre('  const RF = { g: 820', '  const noteFlipper = ') + '\n' + fonction('flipper');
for (const [n, v] of [['F_PLOTS', 'TERRAIN.plots'], ['F_BOUCHONS', 'TERRAIN.bouchons'], ['F_ETIQ', 'TERRAIN.etiquettes']]) f = tableau(f, n, v);
f = changer(f, [
  ['[104, 488, 120, F_H], [256, 488, 240, F_H]];', '[104, 488, 120, F_H], [256, 488, 240, F_H]].concat(TERRAIN.murs || []);'],
  ['    b.vy += RF.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;', '    if (TERRAIN.pas) TERRAIN.pas(s, b, dt);\n    b.vy += RF.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;'],
  ['      [[34, 181, -1], [34, 248, -1], [326, 181, 1], [326, 248, 1]].forEach((f, k) => {\n        const i = k < 2 ? k : k + 1; ', '      TERRAIN.fleches.forEach(f => {\n        const i = f[3]; '],
  ['s.lot[2] ? "rgba(255,251,242,.1)" : bat ? Y : "rgba(236,213,103,.45)"; ctx.beginPath(); ctx.moveTo(180, 66); ctx.lineTo(173, 76); ctx.lineTo(187, 76); ctx.fill();', '"rgba(0,0,0,0)"; if (TERRAIN.dessus) TERRAIN.dessus(ctx, s, calme);'],
  ['g.translate(180, 238);', 'g.translate(180, 238);'],
]);
f = changer(f, [['      // Les halos sous les bouchons, les logements des témoins du lot.\n', '      if (TERRAIN.fond) TERRAIN.fond(g);\n']]);
f += '\n  Object.assign(api, { flipper }); Object.assign(api._coeur, { REGL_FLIPPER: RF, creerFlipper, pasFlipper, noteFlipper, secouerFlipper, F_PIVOTS, boutBatteur, F_MURS, F_BAS, F_H, F_RB });';
/* --- Le vélo : l'étape TERRAIN.etape ; TERRAIN.sol(x) multiplie le frottement (pavés) ; TERRAIN.vent(x) : vent de face en m/s ; TERRAIN.passer(s) à chaque pas ; TERRAIN.route(ctx, ex, ey, s) sur la chaussée --- */
let v = tableau(bloc('velo'), 'VE_ETAPE', 'TERRAIN.etape');
v = changer(v, [
  ['(v > 0.01 ? RVE.crr : 0)) + 0.5 * RVE.rho * cda * v * v;', '(v > 0.01 ? RVE.crr * TERRAIN.sol(x) : 0)) + 0.5 * RVE.rho * cda * (v + TERRAIN.vent(x)) * Math.abs(v + TERRAIN.vent(x));'],
  ['        // Sous la route : le talus dans l\'ombre.', '        if (TERRAIN.route) TERRAIN.route(ctx, ex, ey, s, calme);\n        // Sous la route : le talus dans l\'ombre.'],
]);
// Le talus du lieu, sous la route : posé par souvenir-mondes.js le temps d'une partie habillée, rien sinon.
v = changer(v, [['        ctx.strokeStyle = "rgba(255,251,242,.3)"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = Math.ceil((s.x - 3.4) / 1.7);', '        if (root.PharmacoMondes && root.PharmacoMondes.talus) root.PharmacoMondes.talus(ctx, pts, ex(0), YR + altVelo(s.x) * S * EX, 10, BAS);\n        ctx.strokeStyle = "rgba(255,251,242,.3)"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = Math.ceil((s.x - 3.4) / 1.7);']]);
/* --- Le biathlon : les trois boucles TERRAIN.boucles ; TERRAIN.neige(x) multiplie le frottement ; TERRAIN.souffle(t, k) module le vent du tir ; TERRAIN.piste(ctx, ex, ey, s) sur la piste --- */
let b = tableau(bloc('biathlon'), 'BI_BOUCLES', 'TERRAIN.boucles');
b = changer(b, [
  ['(p + (s.v > 0.05 ? RBI.mu : 0))', '(p + (s.v > 0.05 ? RBI.mu * (s.pen > 0 ? 1 : TERRAIN.neige(s.x)) : 0))'],
  ['q.ventF = cfg.vent * q.vent * (', 'q.ventF = cfg.vent * q.vent * TERRAIN.souffle(q.tt, q.k) * ('],
]);
const i = b.indexOf('        // La piste damée : la neige, ses stries, sa lisière dans l\'ombre.'), k = b.indexOf('\n', b.indexOf('ctx.fillStyle = teinte("piste"', i)); b = b.slice(0, k) + '\n        if (TERRAIN.piste && !anneau()) TERRAIN.piste(ctx, ex, ey, s, calme);' + b.slice(k);
// Le talus passe sous les marques de la piste (poudreuse, avertissement), qui restent lisibles.
b = changer(b, [['        if (TERRAIN.piste && !anneau()) TERRAIN.piste(ctx, ex, ey, s, calme);', '        if (root.PharmacoMondes && root.PharmacoMondes.talus) root.PharmacoMondes.talus(ctx, pts, XR - dv * S, YR + altBi(xv) * S * EX, 22, BAS);\n        if (TERRAIN.piste && !anneau()) TERRAIN.piste(ctx, ex, ey, s, calme);']]);
/* --- La hotte : TERRAIN.pluie(REGL) la file des particules ; TERRAIN.bouger(s, g, dt) à chaque pas ; TERRAIN.eclater(s, g) quand une particule cède ; TERRAIN.germe et .dessus au dessin --- */
let t = entre('  const TOTAL = 40;', '  const noteTir = ') + '\n' + fonction('tir'); { const p = fonction('pluie'); t = changer(t, [['  // Même pluie de particules pour tout le monde : le hasard est tiré d\'une graine fixe.\n' + p + '\n', '']]); }
t = changer(t, [
  ['const TOTAL = 40;', 'const TOTAL = TERRAIN.total;'], ['file: pluie()', 'file: TERRAIN.pluie(REGL)'],
  ['k: g.k, v: REGL.chute + s.t * REGL.acc }); }', 'k: g.k, v: (REGL.chute + s.t * REGL.acc) * (g.lent || 1), sorte: g.sorte, pv: g.pv || 1, pv0: g.pv || 1, prime: g.prime || 0, onde: g.onde || 34, choc: -9 }); }'],
  ['      g.y += g.v * dt;\n', '      g.y += g.v * dt; TERRAIN.bouger(s, g, dt);\n'], ['Math.sin(g.ph + g.y / 34)', 'Math.sin(g.ph + g.y / g.onde)'],
  ['{ t.mort = g.mort = true; s.touches++;', '{ t.mort = true; if (--g.pv > 0) { g.choc = s.t; break; } g.mort = true; TERRAIN.eclater(s, g); s.touches++;'],
  ['const pts = pointsTir(g.y, s.serie);', 'const pts = pointsTir(g.y, s.serie) + g.prime;'],
  ['    const s = creerTir(), calme', '    const s = creerTir(); if (opt.espion) opt.espion(s); const calme'],
  ['      ctx.restore();\n    }\n    // Les séries :', '      ctx.restore(); TERRAIN.germe(ctx, g, s.t);\n    }\n    // Les séries :'],
  ['      for (const g of s.germes) germe(g);\n', '      for (const g of s.germes) germe(g);\n      TERRAIN.dessus(ctx, s, calme);\n'],
]);
t += '\n  Object.assign(api, { tir }); Object.assign(api._coeur, { REGL, creerTir, pasTir, noteTir, pointsTir });';
/* --- Le basket : TERRAIN.allure(t) le pas du pilulier, .course(t, T) ce qu'il parcourt en T secondes ; .vent(t), .derive(t, T) ; .or : un comprimé doré tous les n ; .defendre(s, b) les gants --- */
let k2 = changer(bloc('basket'), [
  ['s.pvx = s.dir * vitesseBasket(s);', 's.pvx = s.dir * vitesseBasket(s) * TERRAIN.allure(s.t);'], ['+ vitesseBasket(s) * T) %', '+ vitesseBasket(s) * TERRAIN.course(s.t, T)) %'],
  ['      return { vx: (x - RBK.x0) / T, T, x };', '      const xv = x - TERRAIN.derive(s.t, T); return { vx: (xv - RBK.x0) / T, T, x: xv };'],
  ['b.age += dt; b.vy += RBK.g * dt;', 'b.age += dt; b.vx += TERRAIN.vent(s.t) * dt; b.vy += RBK.g * dt;'],
  ['touche: false, age: 0, ok: false });', 'touche: false, age: 0, ok: false, or: TERRAIN.dore(s.lances) });'],
  ['pts = (direct ? 3 : 2) + bonus;', 'pts = (direct ? 3 : 2) + bonus + (b.or ? 3 : 0);'],
  ['        // Les parois du pilulier (deux côtés et le fond)', '        TERRAIN.defendre(s, b, RBK);\n        // Les parois du pilulier (deux côtés et le fond)'],
  ['        // La visée : le début de la trajectoire seulement', '        TERRAIN.dessus(ctx, s, calme, pret, echelle);\n        // La visée : le début de la trajectoire seulement'],
]);
/* --- Le sprint : TERRAIN.parcours(RH, longueur) la file des obstacles ; .sol(x) multiplie la vitesse ; .bouger(s, dt) ce qui roule ; .obstacle et .sols au dessin --- */
let h = changer(bloc('haies'), [
  ['file: parcoursHaies(graine, (RH.vmax', 'file: TERRAIN.parcours(RH, (RH.vmax'], ['s.v = RH.v0 + s.elan;', 's.v = (RH.v0 + s.elan) * TERRAIN.sol(s.x);'],
  ['    let o = s.file[s.suivant];\n', '    TERRAIN.bouger(s, HA_PAS);\n    let o = s.file[s.suivant];\n'],
  ['      const renverse = o.touche && !o.tete,', '      if (TERRAIN.obstacle(ctx, o, x, s, calme)) return;\n      const renverse = o.touche && !o.tete,'],
  ['pastille(o.bas ? "SAUT BREF" : "MAINTENIR"', 'pastille(o.mot || (o.bas ? "SAUT BREF" : "MAINTENIR")'], [': HA_MOTS[s.dernier.k], P);', ': s.dernier.aie || HA_MOTS[s.dernier.k], P);'],
  ['      decor(cam);\n', '      decor(cam); TERRAIN.sols(ctx, cam, s, calme);\n'],
  ['    if (opt.essai) opt.essai(s);', '    if (opt.essai || opt.espion) (opt.essai || opt.espion)(s);'],
]);
/* --- La tour : TERRAIN.gabarits [largeur, hauteur, sorte] ; .palan(phase) le va-et-vient ; .vent(t), .derive(t, T) ; .secousse(t, n) ; .boite et .dessus au dessin --- */
let r = changer(bloc('tour'), [
  ['const TR_GAB = [[74, 30], [62, 26], [80, 28], [58, 32], [68, 26], [56, 30], [76, 28], [64, 32]];', 'const TR_GAB = TERRAIN.gabarits;'], ['h: g[1], lot: i + 1 };', 'h: g[1], lot: i + 1, sorte: g[2] || "" };'],
  ['180 + RTR.amp * Math.sin(s.phase + allureTour(s) * (avance || 0));', '180 + RTR.amp * TERRAIN.palan(s.phase + allureTour(s) * (avance || 0));'],
  ['return n ? centresTour(s)[n - 1] + deversTour(s, n, avance) : 180; };', 'return (n ? centresTour(s)[n - 1] + deversTour(s, n, avance) : 180) - (avance ? TERRAIN.derive(s.t, avance) : 0); };'],
  ['        m += b.w * b.h; mx += b.w * b.h * xs[j];', '        const p = b.w * b.h * (b.sorte === "lourd" ? 2.6 : 1); m += p; mx += p * xs[j];'],
  ['      let dx = b.x - cibleTour(s);\n', '      let dx = b.x - cibleTour(s); if (b.sorte === "givre" && Math.abs(dx) > RTR.parfait) dx *= 1.35;   // une boîte givrée glisse encore un peu\n'],
  ['      const pts = parfait ? 100 : RTR.base + Math.round(RTR.prime * Math.max(0, 1 - (Math.abs(dx) - RTR.parfait) / RTR.tol));', '      const pts = (parfait ? 100 : RTR.base + Math.round(RTR.prime * Math.max(0, 1 - (Math.abs(dx) - RTR.parfait) / RTR.tol))) * (b.sorte === "or" ? 2 : 1);'],
  ['lot: b.lot,', 'lot: b.lot, sorte: b.sorte,', 3], ['s.souple += (visee - s.souple)', 's.souple += (visee + TERRAIN.secousse(s.t, n) - s.souple)'],
  ['      if (b) { b.v += RTR.g * dt;', '      if (b) { b.x += TERRAIN.vent(s.t) * dt; b.v += RTR.g * dt;'],
  ['Math.max(8, b.w - 34), 2.5);\n        ctx.restore();', 'Math.max(8, b.w - 34), 2.5);\n        if (b.sorte) TERRAIN.boite(ctx, b);\n        ctx.restore();'],
  ['"+100 · Pose parfaite !"', '"+" + ev.pts + " · Pose parfaite !"'],
  ['        // Le niveau à bulle : il dit', '        TERRAIN.dessus(ctx, s, calme);\n        // Le niveau à bulle : il dit'],
]);
/* --- La parade : TERRAIN.choree(duree, RTW) la chorégraphie [{ t, m, b, f }] ; .figure(b, e) change la courbe du lancer ; .dessus(ctx, s, t) au dessin --- */
let w = changer(bloc('twirling'), [
  ['const choree = choreeTwirling(duree, graine);', 'const choree = TERRAIN.choree(duree, RTW);'], ['b.bombe = b.m === e.m ? (e.m ? 16 : -16) : 0;', 'b.bombe = b.m === e.m ? (e.m ? 16 : -16) : 0; TERRAIN.figure(b, e, T);'],
  ['        // Les annonces : l\'entrée des spatules, les combos.\n', '        if (!clos) TERRAIN.dessus(ctx, s, t);\n        // Les annonces : l\'entrée des spatules, les combos.\n'],
]);
/* --- Le septum : TERRAIN.placer(s, n, RSG) le trajet du flacon ; .pare(s, x, y) ce qui arrête la seringue (un mot, ou rien) ; .deux(serie) deux flacons à piquer tour à tour, .autre(s) la place du second ; .dessus au dessin --- */
let q = changer(bloc('seringue'), [
  ['s.vent = n.vent + n.raf * Math.sin(s.phv);\n', 's.vent = n.vent + n.raf * Math.sin(s.phv); TERRAIN.placer(s, n, RSG);\n'], ['const s = { t: 0, acc: 0, serie: 0,', 'const s = { t: 0, acc: 0, serie: 0, cote: 0,'],
  ['d = Math.hypot(x - s.cx, y - s.cy), pts', 'pare = TERRAIN.pare(s, x, y), d = pare ? 999 : Math.hypot(x - s.cx, y - s.cy), pts'],
  ['zone, serie: s.serie, ser: n.ser });', 'zone, serie: s.serie, ser: n.ser, k: s.cote });'],
  ['cx: s.cx, cy: s.cy, ser: n.ser }; s.evT = s.t; s.vol = null;', 'cx: s.cx, cy: s.cy, ser: n.ser, pare }; s.evT = s.t; s.vol = null;\n          if (TERRAIN.deux(s.serie)) { s.cote = 1 - s.cote; placerSeringue(s); }'],
  ['r: s.r, serie: s.serie };', 'r: s.r, serie: s.serie, k: s.cote };'], ['s.serie++; s.releve', 's.serie++; s.cote = 0; s.releve'],
  ['      return { x: c.ev.cx - (c.ev.x - c.ev.ax), y: c.ev.cy };', '      if (TERRAIN.pare(c, c.ev.cx, c.ev.cy, true)) return null;\n      return { x: c.ev.cx - (c.ev.x - c.ev.ax), y: c.ev.cy };'],
  ['      const flaconCible = (x, y, r, serie, alpha) => {', '      let vuC = 0;                                                                                     // le flacon dessiné : 0 ou 1, quand il y en a deux\n      const flaconCible = (x, y, r, serie, alpha) => {'],
  ['der.serie === serie && der.zone > 0', 'der.serie === serie && der.k === vuC && der.zone > 0'], ['if (p.serie === serie && p.zone >= 1)', 'if (p.serie === serie && p.k === vuC && p.zone >= 1)'],
  ['          const u = 1 - s.releve / RSG.releve, k = u * u * 330;\n', '          const u = 1 - s.releve / RSG.releve, k = u * u * 330; vuC = s.ancien.k;\n'],
  ['          flaconCible(s.cx, s.cy, s.r, s.serie, 1);\n        }\n        // La manche', '          if (TERRAIN.deux(s.serie)) { const a = TERRAIN.autre(s); vuC = 1 - s.cote; flaconCible(a[0], a[1], s.r, s.serie, 0.6); }\n          vuC = s.cote; flaconCible(s.cx, s.cy, s.r, s.serie, 1);\n        }\n        TERRAIN.dessus(ctx, s, calme);\n        // La manche'],
  ['dxF = s.releve > 0 || e.zone < 1 ? 0 : s.cx - e.cx, dyF = s.releve > 0 || e.zone < 1 ? 0 : s.cy - e.cy;', 'lieu = TERRAIN.deux(s.serie) ? TERRAIN.autre(s) : [s.cx, s.cy], dxF = s.releve > 0 || e.zone < 1 ? 0 : lieu[0] - e.cx, dyF = s.releve > 0 || e.zone < 1 ? 0 : lieu[1] - e.cy;'],
  [': "À côté…") + (e.zone >= 2', ': e.pare || "À côté…") + (e.zone >= 2'],
]);
/* --- Le volley : TERRAIN.nom, .teinte ; .place(t) où l'automate attend ; .lenteur(s, base) son temps de lecture ; .but(s, b1, b2, natif) où il vise ; .tendu : son goût des balles rapides ; .gene(s, x) ce qui le rend maladroit, la poche retombant en x --- */
let vo = changer(bloc('volley'), [
  ['if (!b) { s.avise = 268; s.avu = -1; return; }', 'if (!b) { s.avise = TERRAIN.place(s.t); s.avu = -1; return; }'], ['s.aquand = s.t + RVO.reflexe; }', 's.aquand = s.t + TERRAIN.lenteur(s, RVO.reflexe); }'],
  ['if (p.x < VO_FX + VO_FE) { s.avise = 268; return; }', 'if (p.x < VO_FX + VO_FE) { s.avise = TERRAIN.place(s.t); return; }'],
  ['but = s.h() < RVO.malice && Math.abs(b2 - s.x) > Math.abs(b1 - s.x) ? b2 : b1, v', 'but = TERRAIN.but(s, b1, b2, s.h() < RVO.malice && Math.abs(b2 - s.x) > Math.abs(b1 - s.x) ? b2 : b1), v'],
  ['      if (q.x < VO_FX && Math.abs(q.x - but) < ecart) { ecart = Math.abs(q.x - but); mieux = a; }', '      const e = Math.abs(q.x - but) + TERRAIN.tendu * q.t; if (q.x < VO_FX && e < ecart) { ecart = e; mieux = a; }'],
  ['g * RVO.erreur * v / RVO.frappe;', 'g * RVO.erreur * TERRAIN.gene(s, p.x) * v / RVO.frappe;'],
  ['-RVO.robot * dt, RVO.robot * dt);', '-RVO.robot * TERRAIN.elan(s) * dt, RVO.robot * TERRAIN.elan(s) * dt);'], ['"Faute de l\'automate !"', '"Faute de " + TERRAIN.nom + " !"'], ['texte(ctx, "AUTOMATE", 227', 'texte(ctx, TERRAIN.nom.toUpperCase(), 227'], ['" · Automate " + s.contre', '" · " + TERRAIN.nom + " " + s.contre'],
  ['      ctx.fillStyle = vif ? Y : V; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, 0, 6.3); ctx.fill(); ctx.stroke();\n      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x - 3', '      ctx.fillStyle = vif ? Y : TERRAIN.teinte; ctx.beginPath(); ctx.arc(x, cy, VO_RJ, 0, 6.3); ctx.fill(); ctx.stroke();\n      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x - 3'],
  ['ctx.arc(x - 3 + ex, cy - 1 + ey, 4, 0, 6.3); ctx.fill();\n', 'ctx.arc(x - 3 + ex, cy - 1 + ey, 4, 0, 6.3); ctx.fill(); TERRAIN.coiffe(ctx, x, cy, VO_RJ);\n'],
  ['    const s = creerVolley(), media', '    const s = creerVolley(); if (opt.espion) opt.espion(s); const media'],
]);
/* --- Le penalty : TERRAIN.lire(s, v) ce que le gardien comprend du tir ; .taille(s) la pince ; .barre(s, v) les flacons qui font barrage ; .fond et .coiffe au dessin --- */
let pe = changer(bloc('penalty'), [
  ['gz: borne(z, 14, PN.HAUT - 10) };\n    s.phase = "vol";', 'gz: borne(z, 14, PN.HAUT - 10) };\n    TERRAIN.lire(s, s.tir, RP, PN);\n    s.phase = "vol";'],
  ['<= RP.rg + PN.RB) v.issue = "arret";', '<= TERRAIN.taille(s.t, RP.rg) + PN.RB) v.issue = "arret";'],
  ['      v.t += dt;\n', '      v.t += dt; if (TERRAIN.barre(s, v, PN)) { v.issue = "mur"; v.T = v.t; v.portee = TERRAIN.mur.u; }\n'],
  ['s.kx = 180 + RP.amp * Math.sin(s.pat);\n', 's.kx = 180 + RP.amp * Math.sin(s.pat); s.kv = Math.cos(s.pat);\n'],
  ['const x = s.kx, y = PN.SOL - s.kz, rg = RP.rg;', 'const x = s.kx, y = PN.SOL - s.kz, rg = TERRAIN.taille(s.t, RP.rg);'],
  ['ctx.fillStyle = vif ? Y : V; ctx.beginPath(); ctx.arc(x, y, rg,', 'ctx.fillStyle = vif ? Y : TERRAIN.teinte; ctx.beginPath(); ctx.arc(x, y, rg,'],
  ['ctx.arc(x + 5, y - 2, 2.6, 0, 6.3); ctx.fill();\n', 'ctx.arc(x + 5, y - 2, 2.6, 0, 6.3); ctx.fill(); TERRAIN.coiffe(ctx, x, y, rg);\n'],
  ['arret: "Intercepté par l\'automate"', 'arret: "Intercepté par " + TERRAIN.nom, mur: "Dans le barrage…"'], ['r === "arret" || r === "poteau"', 'r === "arret" || r === "mur" || r === "poteau"'],
  ['      automate(issue === "arret");\n', '      automate(issue === "arret"); TERRAIN.fond(ctx, s, PN, issue === "mur");\n'],
  ['    let clos = false, minuterie = 0, prise = null', '    if (opt.espion) opt.espion(s);\n    let clos = false, minuterie = 0, prise = null'],
]);
/* --- Le badminton : TERRAIN.base où l'automate attend ; .coup(s, haut, natif) le coup choisi ; .bruit(s, type, r) ce qui le gêne --- */
let ba = changer(bloc('badminton'), [
  ['BD_A = 268,', 'BD_A = TERRAIN.base,'], ['if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + RBD.reflexe;', 'if (b.n !== s.avu) { s.avu = b.n; s.aquand = s.t + TERRAIN.lenteur(b, RBD.reflexe);'],
  ['        const type = haut && s.h() < RBD.malice ? "smash" : s.h() < (s.x < 70 ? 0.7 : s.x > 115 ? 0.25 : 0.5) ? "amorti" : "degage";', '        const type = haut && s.h() < RBD.malice ? "smash" : TERRAIN.coup(s, s.h() < (s.x < 70 ? 0.7 : s.x > 115 ? 0.25 : 0.5) ? "amorti" : "degage");'],
  ['RBD.course * Math.abs(s.acible - s.ax) / 100, qmax', 'RBD.course * Math.abs(s.acible - s.ax) / 100 + TERRAIN.bruit(s, b, r), qmax'],
  ['"Point pour l\'automate"', '"Point pour " + TERRAIN.nom'], ['texte(ctx, "AUTOMATE", x0 + l - 36', 'texte(ctx, TERRAIN.nom.toUpperCase(), x0 + l - 36'],
  ['trait(ctx, 2.2); ctx.fillStyle = V; ctx.beginPath(); ctx.roundRect(x - 10, BD_SOL - 24, 30, 19, 5); ctx.fill(); ctx.stroke();', 'trait(ctx, 2.2); ctx.fillStyle = TERRAIN.teinte; ctx.beginPath(); ctx.roundRect(x - 10, BD_SOL - 24, 30, 19, 5); ctx.fill(); ctx.stroke();'],
  ['        raquette(rx, ry, ra, e >= 0 && e < 0.5, false);\n', '        raquette(rx, ry, ra, e >= 0 && e < 0.5, false); TERRAIN.coiffe(ctx, x + 12, BD_SOL - 18, 9);\n'],
]);
/* --- Le tir en suspension : TERRAIN.mur(n, natif) combien de défenseurs ; .poste(i, nb, c, ecart) leur place ; .avance(i, nb) jusqu'où ils sortent ; .gardien(s, n) ce que fait le gardien ; .dessus au dessin --- */
let ha = changer(bloc('handball'), [
  ['nb = n < RHB.trois ? 2 : 3, base', 'nb = TERRAIN.mur(n, n < RHB.trois ? 2 : 3), base'], ['y: zoneHB(x0) + 0.35, z: 0,', 'y: zoneHB(x0) + 0.35 + TERRAIN.avance(i, nb), z: 0,'],
  ['amp: RHB.glisseN * n * (0.6 + 0.8 * s.h()),', 'amp: (TERRAIN.glisse + RHB.glisseN * n) * (0.6 + 0.8 * s.h()),'],
  ['const sort = s.h() < RHB.sortie0 + RHB.sortieN * n, gy', 'const sort = TERRAIN.sort(s, s.h() < RHB.sortie0 + RHB.sortieN * n), gy'],
  ['const NUMS = ["3", "5", "8"];', 'const NUMS = ["3", "5", "8", "11"];'], ['const o = { maillot: O, short: "#3B2A7A", num: NUMS[i]', 'const o = { maillot: TERRAIN.teinte, short: "#3B2A7A", num: NUMS[i]'],
  ['        if (ph === "fiche" && !clos) fiche();\n', '        if (ph === "fiche" && !clos) fiche(); else if (!clos) TERRAIN.dessus(ctx, s);\n'],
]);
const F = { flipper: fichier('flipper', 'Le flipper', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre'), fonction('goutte')), f), velo: fichier('velo', 'Le vélo', AIDES.concat(fonction('goutte')), v), biathlon: fichier('biathlon', 'Le biathlon', AIDES, b),
  tir: fichier('tir', 'La hotte', AIDES.concat(ICI, lignes[ligne('  const REGL = { elan')]), t), basket: fichier('basket', 'Le basket', AIDES.concat(ICI, fonction('goutte')), k2), haies: fichier('haies', 'Le sprint', AIDES, h),
  tour: fichier('tour', 'La tour', AIDES, r), twirling: fichier('twirling', 'La parade', AIDES, w), seringue: fichier('seringue', 'Le septum', AIDES, q),
  volley: fichier('volley', 'Le volley', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre')), vo), penalty: fichier('penalty', 'Le penalty', AIDES.concat(ICI), pe),
  badminton: fichier('badminton', 'Le badminton', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre'), fonction('goutte')), ba), handball: fichier('handball', 'Le tir en suspension', AIDES.concat(fonction('goutte')), ha) };
let faux = 0; for (const n in F) { const p = R + '/arcade/souvenir-' + n + '.js'; if (process.argv[2] === 'verifier') { const ok = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === F[n]; if (!ok) faux++; console.log(n, ok ? 'à jour' : 'À REFAIRE'); } else { fs.writeFileSync(p, F[n]); console.log(n, Math.round(F[n].length / 1024) + ' ko'); } } process.exit(faux ? 1 : 0);
