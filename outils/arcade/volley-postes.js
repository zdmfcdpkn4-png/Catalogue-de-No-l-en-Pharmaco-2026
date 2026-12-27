// Les postes de la coupe des poches, sans navigateur : même effectif des deux côtés à chaque pas, personne n'apparaît, ne disparaît ni ne saute d'un endroit à l'autre,
// et une distance minimale entre deux joueurs d'un même camp. Usage : node outils/arcade/volley-postes.js [matchs par niveau : 6] [détail] (VOLLEY=<fichier> : une autre version)
const { J, equite } = require('./volley-etalon.js'), NB = +process.argv[2] || 6; let ko = 0; const pas0 = J.pas; let voir = null; J.pas = (s, dt) => { pas0(s, dt); if (voir) voir(s); };
for (let n = 0; n < 19; n++) {
  const T = J.tour(n), att = T.duo ? 2 : 4, eff = new Set(), D = [], C = []; let bond = 0, pire = '', colonne = 0, tot = 0, mini = 9, ou = '', pos = null, ids = '';
  voir = s => {
    if (s.ph === 'fiche' || s.ph === 'pause') return; eff.add(s.nous.length + ' contre ' + s.O.length); const L = s.nous.concat(s.O), i = L.map(p => p.id).join(); if (pos && ids === i) L.forEach((p, k) => { const d = Math.hypot(p.x - pos[k][0], p.z - pos[k][1]); if (d > bond) { bond = d; pire = p.id + ' en ' + s.ph; } }); pos = L.map(p => [p.x, p.z]); ids = i;
    for (const E of [s.nous, s.O]) for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) { const p = E[a], q = E[b], d = Math.hypot(p.x - q.x, p.z - q.z), mur = p.filet && q.filet; tot++; if (!mur) { D.push(d); if (d < mini) { mini = d; ou = p.id + q.id + ' en ' + s.ph; } if (Math.abs(p.x - q.x) < 0.55 && Math.abs(p.z - q.z) < 1.5) { colonne++; const c = p.id + q.id + ' ' + s.ph; C[c] = (C[c] || 0) + 1; } } }
  };
  for (let i = 0; i < NB; i++) { pos = null; equite.jouer(equite.PROFILS[['maladroit', 'moyen', 'adroit'][i % 3]], n, 11 + i * 97, 5 + i); } voir = null; D.sort((a, b) => a - b); const sous = 100 * D.filter(d => d < 0.5).length / Math.max(1, D.length), bon = eff.size === 1 && eff.has(att + ' contre ' + att) && bond < 0.14 && sous < 0.1 && D[Math.floor(D.length * 0.01)] > 0.8; if (!bon) ko++;
  console.log(bon ? 'ok' : 'KO', 'niveau', String(n + 1).padStart(2), [...eff].join(' ; '), '| plus grand pas', (bond * 100).toFixed(1) + ' cm', pire, '| distance : la plus courte', mini.toFixed(2) + ' m (' + ou + '), sous 0,5 m', sous.toFixed(2) + ' % du temps, 1 % du temps sous', (D[Math.floor(D.length * 0.01)] || 9).toFixed(2), '| l\'un derrière l\'autre', (100 * colonne / tot).toFixed(1) + ' %', process.argv[3] ? Object.entries(C).sort((a, b) => b[1] - a[1]).slice(0, 4).map(q => q.join(':')).join(' ') : '');
}
process.exit(ko ? 1 : 0);
