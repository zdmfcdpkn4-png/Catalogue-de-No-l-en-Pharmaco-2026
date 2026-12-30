// Borne souvenir : fabrique arcade/souvenir-flipper.js, souvenir-velo.js et souvenir-biathlon.js à partir de jeux.js, qui n'est que lu. Dans ces trois jeux du
// concours le terrain est écrit en dur ; la copie le reçoit en paramètre (TERRAIN, voir arcade/souvenir-terrains.js), le reste du jeu est repris mot pour mot.
// Usage : node outils/arcade/souvenir-extraire.js [verifier]   (verifier : les fichiers du dépôt sont-ils ceux que ce script produirait ?)
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), src = fs.readFileSync(R + '/jeux.js', 'utf8'), lignes = src.split('\n');
const ligne = t => { const L = lignes.map((l, i) => (l.includes(t) ? i : -1)).filter(i => i >= 0); if (!L.length) throw Error('introuvable : ' + t); return L[0]; };
// Une fonction de premier niveau (deux espaces de retrait), jusqu'à son accolade fermante.
const fonction = nom => { const i = lignes.findIndex(l => l.startsWith('  function ' + nom + '(')); let j = i; if (i < 0) throw Error('fonction ' + nom); if (!/}\s*$/.test(lignes[i]) || (lignes[i].match(/{/g) || []).length !== (lignes[i].match(/}/g) || []).length) while (lignes[++j] !== '  }'); return lignes.slice(i, j + 1).join('\n'); };
const entre = (a, b) => lignes.slice(ligne(a), ligne(b) + 1).join('\n');
const changer = (t, L) => { for (const [a, b, n = 1] of L) { const k = t.split(a).length - 1; if (k !== n) throw Error(k + ' fois au lieu de ' + n + ' : ' + a.slice(0, 90)); t = t.split(a).join(b); } return t; };
const AIDES = [lignes[ligne('  const N = "#26076D"')], '  const W = 360, H = 480;', '  const vib = n => { try { if (root.PharmacoVibre) root.PharmacoVibre(n); } catch (e) {} };', lignes[ligne('  const borne = (v, a, b)')], fonction('monter'), lignes[ligne('  const trait = (ctx, w)')], fonction('texte'), fonction('bandeau'), fonction('flacon'), fonction('boucle')];
const fichier = (nom, titre, aides, corps) => `/* Fichier produit par outils/arcade/souvenir-extraire.js à partir de jeux.js : ne pas le modifier à la main.
   ${titre} de la borne souvenir, niveaux 2 à 10 : le jeu du concours, mot pour mot, sauf son terrain, reçu en paramètre.
   PharmacoSouvenirCopies.${nom}(TERRAIN) rend un jeu neuf { ${nom}(element, options), _coeur } ; TERRAIN : le terrain (arcade/souvenir-terrains.js). */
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
/* --- Le biathlon : les trois boucles TERRAIN.boucles ; TERRAIN.neige(x) multiplie le frottement ; TERRAIN.souffle(t, k) module le vent du tir ; TERRAIN.piste(ctx, ex, ey, s) sur la piste --- */
let b = tableau(bloc('biathlon'), 'BI_BOUCLES', 'TERRAIN.boucles');
b = changer(b, [
  ['(p + (s.v > 0.05 ? RBI.mu : 0))', '(p + (s.v > 0.05 ? RBI.mu * (s.pen > 0 ? 1 : TERRAIN.neige(s.x)) : 0))'],
  ['q.ventF = cfg.vent * q.vent * (', 'q.ventF = cfg.vent * q.vent * TERRAIN.souffle(q.tt, q.k) * ('],
]);
const i = b.indexOf('        // La piste damée : la neige, ses stries, sa lisière dans l\'ombre.'), k = b.indexOf('\n', b.indexOf('ctx.fillStyle = teinte("piste"', i)); b = b.slice(0, k) + '\n        if (TERRAIN.piste && !anneau()) TERRAIN.piste(ctx, ex, ey, s, calme);' + b.slice(k);
const F = { flipper: fichier('flipper', 'Le flipper', AIDES.concat(lignes[ligne('  const SEG = ')], fonction('chiffre'), fonction('goutte')), f), velo: fichier('velo', 'Le vélo', AIDES.concat(fonction('goutte')), v), biathlon: fichier('biathlon', 'Le biathlon', AIDES, b) };
let faux = 0; for (const n in F) { const p = R + '/arcade/souvenir-' + n + '.js'; if (process.argv[2] === 'verifier') { const ok = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === F[n]; if (!ok) faux++; console.log(n, ok ? 'à jour' : 'À REFAIRE'); } else { fs.writeFileSync(p, F[n]); console.log(n, Math.round(F[n].length / 1024) + ' ko'); } } process.exit(faux ? 1 : 0);
