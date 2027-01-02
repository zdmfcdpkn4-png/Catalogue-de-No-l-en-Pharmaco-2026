// Borne souvenir : fabrique quinze copies de jeux (arcade/souvenir-flipper.js, -velo, -biathlon, -tir, -basket, -haies, -tour, -twirling, -seringue, -volley, -penalty,
// -badminton, -handball, -natation, -halterophilie) à partir de
// jeux.js, qui n'est que lu. Dans ces jeux du concours le terrain est écrit en dur ; la copie le reçoit en paramètre (TERRAIN : arcade/souvenir-terrains.js pour
// les trois premiers, arcade/souvenir-variantes.js pour les six suivants, arcade/souvenir-adversaires.js pour les quatre suivants,
// arcade/souvenir-epreuves.js pour les deux derniers), le reste du jeu est repris mot pour mot.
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
   PharmacoSouvenirCopies.${nom}(TERRAIN) rend un jeu neuf { ${nom}(element, options), _coeur } ; TERRAIN : le terrain (${/flipper|velo|biathlon/.test(nom) ? 'arcade/souvenir-terrains.js' : /natation|halterophilie/.test(nom) ? 'arcade/souvenir-epreuves.js' : /volley|penalty|badminton|handball/.test(nom) ? 'arcade/souvenir-adversaires.js' : 'arcade/souvenir-variantes.js'}). */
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
/* --- La natation : TERRAIN.longueurs, .temps (part de la durée en plus) ; .rival(i, tc, bassin) la distance d'un concurrent ; .courant(s) m/s ; .air(s), .couvert(s), .souffle(s) la réserve d'air ;
   .jet(s, parfait) l'élan d'un coup ; .relais(L) un équipier attend au bout de la longueur L ; .passer, .arriver aux murs ; .eau, .noms, .haut, .consigne au dessin --- */
let na = changer(bloc('natation'), [
  ['bassin: 25, longueurs: 4,', 'bassin: 25, longueurs: TERRAIN.longueurs,'],
  ['const NA_RIVAUX = [{ nom: "Gélule", t: 55.5 }, { nom: "Comprimé", t: 60 }, { nom: "Sirop", t: 67 }];', 'const NA_RIVAUX = TERRAIN.rivaux;'],
  ['const lap = NA_RIVAUX[i].t / RNA.longueurs, k = Math.floor(Math.max(0, tc) / lap); return k >= RNA.longueurs ? { L: RNA.longueurs - 1, d: RNA.bassin, fini: true } : { L: k, d: RNA.bassin * (Math.max(0, tc) - k * lap) / lap, fini: false }; };',
    'const D = TERRAIN.rival(i, Math.max(0, tc), RNA.bassin * RNA.longueurs), k = Math.floor(D / RNA.bassin + 1e-9); return k >= RNA.longueurs ? { L: RNA.longueurs - 1, d: RNA.bassin, fini: true } : { L: k, d: D - k * RNA.bassin, fini: false }; };'],
  ['const creerNatation = graine => ({ t: 0,', 'const creerNatation = graine => ({ equipier: 0, passages: [], relais: false, vus: {}, t: 0,'],
  ['s.v += q * s.eff * RNA.elan * Math.max(0, 1 - s.v / RNA.vlim);', 's.v += q * s.eff * RNA.elan * TERRAIN.jet(s, parfait && !premier, gesteNa) * Math.max(0, 1 - s.v / RNA.vlim);'],
  ['      if (s.L < RNA.longueurs - 1) {\n        const parfaite', '      if (s.L < RNA.longueurs - 1 && !TERRAIN.relais(s.L)) {\n        const parfaite'],
  ['s.touche = { dm, parfaite }; s.phase = "allonge";', 's.touche = { dm, parfaite }; s.relais = s.L < RNA.longueurs - 1; s.phase = "allonge";'],
  ['    const arriveeNa = (s, reste) => {\n', `    // Le relais : la main touche la plaque, l'équipier plonge, réserve pleine. Bonne touche, bon plongeon ; sans touche, il part à froid.
    const relayerNa = s => {
      const ok = !!(s.relais && s.touche), nette = ok && s.touche.parfaite; s.passages.push(nette ? 2 : ok ? 1 : 0); if (!ok) fauteNa(s, "relais oublié"); s.d = RNA.bassin; finLongueurNa(s); if (!ok) s.lg.faute = false;
      s.L++; s.d = 0; s.v = 0; s.o2 = 100; s.equipier++; s.relais = false; s.touche = null; s.tenu = null; s.tete = false; s.depuisResp = 0; s.nets = 0; s.c = 9; s.bras = -1; s.serie = 0;
      s.vEntree = nette ? RNA.vPlongeon : ok ? (RNA.vPlongeon + RNA.vPlongeonMin) / 2 : RNA.vPlongeonMin; s.phase = "vol"; s.minuteur = RNA.vol * (ok ? 1 : 1.8);
      if (nette) gesteNa(s, "Relais parfait", RNA.gCulbute); s.journal.push({ t: s.t, type: "mur", L: s.L, tc: s.tc, relais: true }); TERRAIN.passer(s, gesteNa);
    };
    const arriveeNa = (s, reste) => {
` ],
  ['      s.ptsTemps = RNA.kT * Math.max(0, RNA.ref - s.tA);\n', '      TERRAIN.arriver(s, gesteNa); s.ptsTemps = RNA.kT * Math.max(0, RNA.ref - s.tA);\n'],
  ['s.d = RNA.volDist * (1 - Math.max(0, s.minuteur) / RNA.vol);', 's.d = RNA.volDist * (1 - Math.min(1, Math.max(0, s.minuteur) / RNA.vol));'],
  ['s.tenu.fait = true; s.tete = true; s.resp++; s.o2 = Math.min(100, s.o2 + RNA.respGain); s.v *= 1 - RNA.respCout;', 's.tenu.fait = true; s.tete = true; s.resp++; const couvert = TERRAIN.couvert(s); if (couvert) { s.journal.push({ t: s.t, type: "couvert" }); fauteNa(s, couvert); } else s.o2 = Math.min(100, s.o2 + RNA.respGain * TERRAIN.souffle(s, gesteNa)); s.v *= 1 - RNA.respCout;'],
  ['const trois = s.depuisResp === 3 && s.nets >= 3;', 'const trois = !couvert && s.depuisResp === 3 && s.nets >= 3;'],
  ['s.o2 -= RNA.o2Nage * dt;', 's.o2 -= RNA.o2Nage * TERRAIN.air(s) * dt;'],
  ['        const avant = s.d; s.d += s.v * dt;\n        if (s.o2', '        const avant = s.d; s.d += Math.max(0.1, s.v + TERRAIN.courant(s)) * dt;\n        if (s.o2'],
  ['          if (s.d >= RNA.bassin - RNA.mur) { s.chocs++;', '          if (s.d >= RNA.bassin - RNA.mur) if (TERRAIN.relais(s.L)) { s.chocs++; relayerNa(s); } else { s.chocs++;'],
  ['s.journal.push({ t: s.t, type: "mur", L: s.L, tc: s.tc });', 's.journal.push({ t: s.t, type: "mur", L: s.L, tc: s.tc }); TERRAIN.passer(s, gesteNa);'],
  ['        if (s.d >= RNA.bassin - RNA.allonge) arriveeNa(', '        if (s.d >= RNA.bassin - RNA.allonge) if (s.relais) relayerNa(s); else arriveeNa('],
  ['{ s.D = duree; s.acc', '{ s.D = duree * TERRAIN.temps; s.acc'],
  ['const duree = opt.duree || 90, {', 'const base = opt.duree || 90, duree = Math.round(base * TERRAIN.temps), {'], ['pasNatation(s, dt, duree);', 'pasNatation(s, dt, base);'],
  ['BONNETS = [R, G, P];', 'BONNETS = TERRAIN.rivaux.map(q => q.c), vire = () => s.L < RNA.longueurs - 1 && !TERRAIN.relais(s.L);'],
  ['s.L < DER ?', 'vire() ?', 7],
  ['const BONNET = Y, MAILLOT', 'const EQUIPE = [Y, P, O], MAILLOT'], ['ctx.fillStyle = BONNET; ctx.beginPath(); ctx.arc(0, 0, 6.6, haute', 'ctx.fillStyle = EQUIPE[(s.equipier + (attend ? 1 : 0)) % 3]; ctx.beginPath(); ctx.arc(0, 0, 6.6, haute'],
  ['      function nageur() {\n', `      // Au bout d'une longueur de relais, l'équipier suivant attend sur le plot.
      let attend = false;
      const equipier = () => { if (!TERRAIN.relais(s.L) || LB - s.d > 11 || s.phase === "vol" || clos) return; attend = true; ctx.save(); ctx.translate(ex(-0.55), YS - 27); ctx.scale(KN, KN); posePlot(LB - s.d < 4); ctx.restore(); attend = false; };
      function nageur() {
        equipier();
` ],
  ['const u = 1 - Math.max(0, s.minuteur) / RNA.vol, h =', 'const u = 1 - Math.min(1, Math.max(0, s.minuteur) / RNA.vol), h ='],
  ['        for (let i = 2; i >= 0; i--) rival(i);\n', '        for (let i = 2; i >= 0; i--) rival(i);\n        if (!clos) for (let i = 2; i >= 0; i--) { const f = COULOIRS[2 - i], q = rivalNa(i, s.parti ? s.tc : -1), X = s.parti ? fx(wxDe(q.L, Math.max(q.d, 1.2)), f) : fx(-0.18, f); if (X > -20 && X < W + 20) TERRAIN.nom(ctx, i, X, fy(f) - (s.parti ? 0 : 24 * f), f * 0.82, q, s.parti); }\n'],
  ['if (x > -70 && x < W + 70) { trait(ctx, 1.4); ctx.fillStyle = Y;', 'if (TERRAIN.plaque && x > -70 && x < W + 70) { trait(ctx, 1.4); ctx.fillStyle = Y;'],
  ['pastille(m + " m", x, YF + 17,', 'pastille(m + " m", x, YF + 25,'],
  ['        tranche(0, -1); tranche(LB, 1);\n', '        TERRAIN.eau(ctx, { ex, s, tv, calme, YS, YF, W, LB, xv, pastille, clos });\n        tranche(0, -1); tranche(LB, 1);\n'],
  ['"LONGUEURS", 180, 8', '"LONGUEURS", 140 - (DER - 3) * 10.5 + (DER * 21 + 17) / 2, 8'],
  ['140 + i * 21, 15.5', '140 - (DER - 3) * 10.5 + i * 21, 15.5'], ['148.5 + i * 21, 20.5', '148.5 - (DER - 3) * 10.5 + i * 21, 20.5'],
  ['"100 m crawl · 4 longueurs de 25 m"', 'NA_TOTAL + " m crawl · " + RNA.longueurs + " longueurs de 25 m"'],
  ['"/4 · " + (vire() ? "virage" : "arrivée")', '"/" + RNA.longueurs + " · " + (vire() ? "virage" : s.L < DER ? "relais" : "arrivée")'],
  ['if (s.parti) texte(ctx, rang(place) + " sur 4",', 'if (s.parti) texte(ctx, rang(place) + " sur 4" + TERRAIN.ecart(s, dj, i => { const q = rivalNa(i, s.tc); return q.L * LB + q.d; }),'],
  ['        for (let i = 2; i >= 0; i--) { const q = rivalNa(i, s.parti ? s.tc : 0)', '        TERRAIN.haut(ctx, s, px, y0, hc * 4);\n        for (let i = 2; i >= 0; i--) { const q = rivalNa(i, s.parti ? s.tc : 0)'],
  ['"4 LONGUEURS · 3 VIRAGES · BARRIÈRE À " + Math.round(duree) + " S"', 'RNA.longueurs + " LONGUEURS · " + TERRAIN.entete + " · BARRIÈRE À " + Math.round(duree) + " S"'],
  ['"Le 100 mètres bain-marie", 196, 141', '"Le " + NA_TOTAL + " mètres bain-marie", 196, 141'],
  ['Trois concurrents à battre !"', '" + TERRAIN.rivaux[0].nom + " est à battre !"'],
  ['        else t = "Un bras après l\'autre, dans le vert";\n', '        else t = "Un bras après l\'autre, dans le vert";\n        if (!clos && s.phase === "nage" && !mur) { const q = TERRAIN.consigne(s); if (q) { t = q[0]; coul = q[1] ? "#8FF0C4" : ROSE; } }\n'],
  ['"Dernier mur : préparez la touche"', '(s.L < DER ? "Le relais approche : préparez la touche" : "Dernier mur : préparez la touche")'],
  ['t = "Réaction : " + virgule(s.reac, 2) + " s"; coul = s.reac <= RNA.reacBonne ? "#8FF0C4" : C;', 'if (s.equipier) { const k = s.passages[s.passages.length - 1]; t = k === 2 ? "Relais parfait : votre équipier file" : k ? "Relais passé : air plein, on repart" : "Relais sans touche : départ à froid"; coul = k === 2 ? "#8FF0C4" : k ? C : ROSE; } else { t = "Réaction : " + virgule(s.reac, 2) + " s"; coul = s.reac <= RNA.reacBonne ? "#8FF0C4" : C; }'],
  ['          else if (e.type === "souffle")', '          else if (e.type === "couvert") vib("rate");\n          else if (e.type === "souffle")'],
]);
/* --- L'haltérophilie : TERRAIN.mv les mouvements (une manche chacun) ; .temps (part de la durée en plus) ; .suivre(s) la partie en cours ; .pousse(s) ce qui bouscule la barre au maintien ;
   .juger(s, dernier) le duel avec le rival en fin de manche ; .ligne, .verbe, .consigne, .dessus au dessin --- */
let hl = bloc('halterophilie'); { const i = hl.indexOf('    const HA_MV = ['), j = hl.indexOf('}];', i); if (i < 0 || j < 0) throw Error('HA_MV'); hl = hl.slice(0, i) + '    const HA_MV = TERRAIN.mv;' + hl.slice(j + 3); }
hl = changer(hl, [
  ['      return { t: 0, acc: 0, h, phase: "fiche",', '      return TERRAIN.suivre({ duels: 0, primeDuel: 0, t: 0, acc: 0, h, phase: "fiche",'], ['parfaits: 0, journal: [], fini: false };\n    };', 'parfaits: 0, journal: [], fini: false });\n    };'],
  ['manques: [0, 0, 0], records: [0, 0, 0],', 'manques: HA_MV.map(() => 0), records: HA_MV.map(() => 0),'], ['s => s.records[0] + s.records[1] + s.records[2];', 's => s.records.reduce((a, b) => a + b, 0);'],
  ['const mancheHalt = duree => duree / HA_MV.length;', 'const mancheHalt = duree => duree * TERRAIN.temps / HA_MV.length;'],
  ['    const finManche = s => {\n', '    const finManche = s => {\n      TERRAIN.juger(s, s.mv >= HA_MV.length - 1);\n'],
  ['- RHA.frein * s.vx + houleHalt(s)) * dt;', '- RHA.frein * s.vx + houleHalt(s) + TERRAIN.pousse(s)) * dt;'],
  ['            s.y = m.bas; s.chocs++;\n', '            s.y = m.bas; if (m.bas < 0.5) s.chocs++;\n'],
  ['const duree = opt.duree || 120, {', 'const duree = opt.duree || 120, TOT = duree * TERRAIN.temps, {'], ['s.t / duree * 10', 's.t / TOT * 10'], ['duree - s.t, duree);', 'TOT - s.t, TOT);'],
  ['ligne(m.nom + " : " + m.reps', 'ligne(m.nom + (m.etages ? " à " + String(s.charge).replace(".", ",") + " kg : épaulez, puis jetez" : " : " + m.reps'],
  ['String(s.charge).replace(".", ",") + " kg" + (rec ? " · record "', 'String(s.charge).replace(".", ",") + " kg") + (rec ? " · record "'],
  ['"Répétition " + n + " : rappuyez et tenez, sans vous presser"', '(m.etages ? "Barre aux épaules : rappuyez et tenez pour jeter" : "Répétition " + n + " : rappuyez et tenez, sans vous presser")'],
  ['(m.id === "terre" ? "Tirez" : "Poussez")', '(m.etages && s.rep ? "Jetez" : m.id === "terre" ? "Tirez" : "Poussez")'],
  ['" s de chrono", 180, 203, 11, N);', '" s" + TERRAIN.ligne(s), 180, 203, 10.4, N);'],
  ['texte(ctx, m.reps + " fois de suite",', 'texte(ctx, m.etages ? "épaulé, puis jeté" : m.pyramide ? "une de plus à chaque barre" : m.reps + " fois de suite",'],
  ['ctx.roundRect((xa + xb) / 2 - 34, y - 9, 68, 17, 8.5);', '{ const l = m.pyramide ? 124 : m.etages ? 88 : 68; ctx.roundRect((xa + xb) / 2 - l / 2, y - 9, l, 17, 8.5); }'],
  ['m.nom + (m.reps > 1 ? " ×" + m.reps : "")', 'm.nom + (m.reps > 1 && !m.etages ? " ×" + m.reps : "")'], ['m.court + " ×" + m.reps + " · barre "', 'm.court + (m.etages ? "" : " ×" + m.reps) + " · barre "'],
  ['pastille("Répétition " + s.rep + " sur " + m.reps,', 'pastille(m.etages ? "Épaulé ! Maintenant, le jeté" : "Répétition " + s.rep + " sur " + m.reps,'],
  ['texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · total " + kg + " kg", 180, 272, 16, C); }', 'texte(ctx, s.points + (s.points > 1 ? " points" : " point") + " · total " + kg + " kg", 180, 272, 16, C); TERRAIN.final(ctx, s); }'],
  ['"Tenez la barre immobile : "', 'TERRAIN.consigne + " : "'],
  ['        ctx.restore();\n        if (ph === "fiche" && !clos) fiche();\n', '        if (!clos && ph !== "fiche") TERRAIN.dessus(ctx, s, tv, calme, s.charge);\n        ctx.restore();\n        if (ph === "fiche" && !clos) fiche();\n'],
  ['", squat " + kg(s.records[1]) + ", soulevé de terre " + kg(s.records[2]) + ")', '")'], ['" (développé " + kg(s.records[0])', '" (" + HA_MV.map((m, i) => m.nom.toLowerCase() + " " + kg(s.records[i])).join(", ")'],
  ['"total des 3 records"', '"total des records"'],
  // Jambes de longueur constante (demande du pharmacien, 2 janvier : elles s'allongeaient pendant le soulevé) : le genou s'ouvre de côté au lieu de raccourcir la cuisse ; au soulevé de terre, hanches plus hautes et buste penché.
  ['          // Vu de face, un genou qui plie avance vers nous : la cuisse raccourcit à l\'écran, le genou s\'écarte un peu et reste à hauteur de tibia.\n', '          // Cuisse et mollet gardent leur longueur : le genou qui plie s\'ouvre vers l\'extérieur.\n'],
  ['flex = borne(1 - (SOL - 5 - hy) / 118, 0, 1), g = [px + k * (1 + 25 * flex), SOL - 5 - lerp(61, 50, flex)], sp = SOL - saut;', 'flex = borne(1 - (SOL - 5 - hy) / 118, 0, 1), l1 = 58 * (1 - 0.1 * flex), l2 = 61 * (1 - 0.06 * flex), dx = px - ax, dy = SOL - 5 - hy, dd = Math.max(1, Math.hypot(dx, dy)), aa = borne((l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), -l1, l1), hg = Math.sqrt(Math.max(0, l1 * l1 - aa * aa)), g = [ax + dx / dd * aa + k * dy / dd * hg, hy + dy / dd * aa - k * dx / dd * hg], sp = SOL - saut;'],
  ['const hh = borne(sh - 0.52, 0.4, 0.99),', 'const hh = id === "terre" ? borne(0.6 + (sh - 0.865) * 0.557, 0.55, 0.99) : borne(sh - 0.52, 0.4, 0.99),'],
]);
const F = { flipper: fichier('flipper', 'Le flipper', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre'), fonction('goutte')), f), velo: fichier('velo', 'Le vélo', AIDES.concat(fonction('goutte')), v), biathlon: fichier('biathlon', 'Le biathlon', AIDES, b),
  tir: fichier('tir', 'La hotte', AIDES.concat(ICI, lignes[ligne('  const REGL = { elan')]), t), basket: fichier('basket', 'Le basket', AIDES.concat(ICI, fonction('goutte')), k2), haies: fichier('haies', 'Le sprint', AIDES, h),
  tour: fichier('tour', 'La tour', AIDES, r), twirling: fichier('twirling', 'La parade', AIDES, w), seringue: fichier('seringue', 'Le septum', AIDES, q),
  volley: fichier('volley', 'Le volley', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre')), vo), penalty: fichier('penalty', 'Le penalty', AIDES.concat(ICI), pe),
  badminton: fichier('badminton', 'Le badminton', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre'), fonction('goutte')), ba), handball: fichier('handball', 'Le tir en suspension', AIDES.concat(fonction('goutte')), ha),
  natation: fichier('natation', 'La natation', AIDES, na), halterophilie: fichier('halterophilie', "L'haltérophilie", AIDES.concat(fonction('goutte')), hl) };
let faux = 0; for (const n in F) { const p = R + '/arcade/souvenir-' + n + '.js'; if (process.argv[2] === 'verifier') { const ok = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === F[n]; if (!ok) faux++; console.log(n, ok ? 'à jour' : 'À REFAIRE'); } else { fs.writeFileSync(p, F[n]); console.log(n, Math.round(F[n].length / 1024) + ' ko'); } } process.exit(faux ? 1 : 0);
