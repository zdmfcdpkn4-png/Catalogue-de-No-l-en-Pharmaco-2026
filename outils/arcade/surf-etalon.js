// Étalonnage du surf (arcade/jeux/surf.js) par simulation, sans navigateur : des surfeurs simulés enchaînent les niveaux jusqu'à leur premier échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/surf-etalon.js [parties par profil] [expert|adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/surf-etalon.js totaux [parties] [niveau]   la répartition des points de chaque niveau, pour régler le champ prix
//         node outils/arcade/surf-etalon.js profils [parties] | progres [parties] [niveau]   le score sépare quatre profils ; il monte quand la précision progresse
//         node outils/arcade/surf-etalon.js triche [parties]   jouer sans regarder : au hasard, en boucle, en cadence, doigt tenu ou rien
//         node outils/arcade/surf-etalon.js bloque [parties]   longue simulation : aucune partie ne s'arrête, quel que soit le geste
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.SURF || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'surf.js'));
const J = PharmacoArcadeNiveaux.surf._coeur, { joueur, PROFILS } = require('./surf-joueurs.js');
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
function partie(nom, n, graine, forme, elan) { const s = J.creer(n, elan), pas = joueur(J, s, nom, graine, forme); while (!s.fini && s.t < 400) { pas(1 / 60); J.pas(s, 1 / 60); s.evt.length = 0; } return s; }
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 300), seul = process.argv[4] ? process.argv[4] - 1 : -1;
  for (let n = 0; n < 20; n++) { if (seul >= 0 && n !== seul) continue; const L = []; for (const nom in PROFILS) { const T = []; let r = 0, d = 0, st = {}, fins = {}; for (let i = 0; i < K; i++) { const s = partie(nom, n, 900 + i * 37, forme()); T.push(J.total(s)); r += s.reussi; d += s.t; for (const k in s.stats) st[k] = (st[k] || 0) + s.stats[k] / K; for (const x of s.notes) x.quoi = x.quoi || "", fins[x.fin + " " + x.quoi] = (fins[x.fin + " " + x.quoi] || 0) + 1; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s)'); if (seul >= 0) L.push(JSON.stringify(st, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v) + JSON.stringify(fins)); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'objectif', J.tour(n).but, '|', L.join(seul >= 0 ? '\n   ' : ' | ')); }
} else if (process.argv[2] === 'profils') {
  // Le score sépare-t-il ? Médiane de chaque profil, au même niveau et sur le même parcours ; part d'égalités entre deux parties d'experts.
  const K = +(process.argv[3] || 100), Q = ['maladroit', 'moyen', 'adroit', 'expert']; console.log('médianes', Q.join(', '), '; part des paires d\'experts à égalité');
  for (let n = 0; n < 12; n++) { const M = {}; for (const q of Q) { M[q] = []; for (let i = 0; i < K; i++) M[q].push(J.score(partie(q, n, 900 + i * 37, forme()))); M[q].sort((a, b) => a - b); } let eg = 0, pa = 0; for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) { pa++; eg += M.expert[i] === M.expert[j]; } console.log(String(n + 1).padStart(2), Q.map(q => String(pc(M[q], 0.5)).padStart(6)).join(' '), '| objectif', J.tour(n).but, '| égalités', (100 * eg / pa).toFixed(1) + ' %', '| meilleur expert', M.expert[K - 1], 'sur', 3 * J.tour(n).but); }
} else if (process.argv[2] === 'progres') {
  // Le même joueur, de plus en plus précis : son score doit monter à chaque marche.
  const K = +(process.argv[3] || 80), P = PROFILS.moyen, n = (process.argv[4] || 3) - 1; for (const u of [0, 0.2, 0.4, 0.6, 0.8, 1]) { PROFILS.eleve = Object.fromEntries(Object.keys(P).map(k => [k, P[k] + (PROFILS.expert[k] - P[k]) * u])); const L = []; for (let i = 0; i < K; i++) L.push(J.score(partie('eleve', n, 900 + i * 37, 1))); L.sort((a, b) => a - b); console.log('niveau', n + 1, '| erreur sur le temps', Math.round(1000 * PROFILS.eleve.ecart) + ' ms | score médian', pc(L, 0.5), '| réussite', Math.round(100 * L.filter(x => x >= J.tour(n).but).length / K) + ' %'); }
} else if (process.argv[2] === 'triche') {
  // Celui qui ne regarde pas l'écran : va-et-vient, glissades au hasard, toucher en cadence, doigt tenu, ou un mélange, à toutes les cadences.
  const K = +(process.argv[3] || 60), V = { B: [0, 1], H: [0, -1], G: [-1, 0], D: [1, 0] }, M = [['rien', 9, () => []], ['doigt tenu', 9, () => ['+']]], R = [];
  for (const per of [0.12, 0.2, 0.3, 0.45, 0.6, 0.8, 1.1, 1.5]) { let k = 0; M.push(['bas, haut en boucle', per, () => ['+', 'BH'[k++ % 2]]]); let m = 0; M.push(['bas, haut, lever en boucle', per, () => [['+', 'B'], ['H'], ['-']][m++ % 3]]); let q = 0; M.push(['bas, haut, lever, toucher en boucle', per, () => [['+', 'B'], ['H'], ['-'], ['+', '-']][q++ % 4]]); M.push(['glissade au hasard', per, () => ['+', 'BHGD'[Math.floor(alea() * 4)]]]); M.push(['toucher en cadence', per, () => ['+', '-']]); M.push(['tout au hasard', per, () => [['+', 'B'], ['+', 'H'], ['+', 'G'], ['+', 'D'], ['-'], ['+', '-']][Math.floor(alea() * 6)]]); }
  for (const [nom, per, geste] of M) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0); let t = alea() * per; while (!s.fini && s.t < 400) { if (s.t >= t) { t += per * (0.94 + 0.12 * alea()); for (const c of geste()) { if (c === '+') J.appui(s); else if (c === '-') J.relache(s); else for (let z = 0; z < 4; z++) J.bouger(s, V[c][0] * 12, V[c][1] * 12); } } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, mx, nom + ', toutes les ' + per + ' s : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log(R.slice(0, 6).map(x => x[2]).join('\n')); console.log('pire cas sur', R.length, 'façons de jouer sans regarder :', Math.round(100 * R[0][0]) + ' %, record', Math.max(...R.map(x => x[1])), R[0][0] <= 0.2 ? 'conforme' : 'TROP');
} else if (process.argv[2] === 'bloque') {
  // Un singe : gestes au hasard sur tous les niveaux. Aucune phase ne doit durer, aucune valeur ne doit sortir de ses bornes.
  const K = +(process.argv[3] || 40); let pire = 0, mal = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = J.creer(n); let t = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { t = s.t + 0.05 + alea() * 0.7; const c = Math.floor(alea() * 6); if (c === 4) J.relache(s); else if (c === 5) J.passer(s) || J.appui(s); else { J.appui(s); for (let z = 0; z < 4; z++) J.bouger(s, [0, 0, -12, 12][c], [12, -12, 0, 0][c]); } } J.pas(s, 1 / 60); s.evt.length = 0; const D = s.ride; if (D && !(D.q > -3 && D.q < 2 && D.v >= 0 && D.v <= 1.001 && D.S > 0.3 && D.S < 2 && isFinite(s.pts))) mal++; } pire = Math.max(pire, s.t); if (!s.fini) mal++; }
  console.log(24 * K, 'niveaux joués au hasard, le plus long :', Math.round(pire), 's ;', mal ? mal + ' ANOMALIES' : 'aucun blocage, aucune valeur hors bornes');
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], med = [0, 0, 0, 0, 0], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(nom, n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); { const q = J.score(s) / (1 + n / 2); med[!s.reussi ? 0 : q < 1875 ? 1 : q < 2250 ? 2 : q < 2450 ? 3 : 4]++; } if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           médailles, en % des niveaux joués : manqué, bronze, argent, or, platine :', med.map(x => Math.round(1000 * x / med.reduce((a, b) => a + b, 0)) / 10).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
