// Étalonnage du surf (arcade/jeux/surf.js) par simulation, sans navigateur : des surfeurs simulés enchaînent les niveaux jusqu'à leur premier échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/surf-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/surf-etalon.js totaux [parties] [niveau]   la répartition des points de chaque niveau, pour régler obj et max
//         node outils/arcade/surf-etalon.js triche [parties]   le marteleur (doigt immobile ou glissé au hasard, cadence fixe ou non) et le joueur qui ne touche à rien
//         node outils/arcade/surf-etalon.js bloque [parties]   longue simulation : aucune partie ne s'arrête, quel que soit le geste
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.SURF || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'surf.js'));
const J = PharmacoArcadeNiveaux.surf._coeur, { joueur, PROFILS } = require('./surf-joueurs.js');
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
function partie(nom, n, graine, forme, elan) { const s = J.creer(n, graine, elan), pas = joueur(J, s, nom, graine, forme); while (!s.fini && s.t < 400) { pas(1 / 60); J.pas(s, 1 / 60); s.evt.length = 0; } return s; }
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 300), seul = process.argv[4] ? process.argv[4] - 1 : -1;
  for (let n = 0; n < 20; n++) { if (seul >= 0 && n !== seul) continue; const L = []; for (const nom in PROFILS) { const T = []; let r = 0, d = 0, st = {}, fins = {}; for (let i = 0; i < K; i++) { const s = partie(nom, n, 900 + i * 37, forme()); T.push(J.total(s)); r += s.reussi; d += s.t; for (const k in s.stats) st[k] = (st[k] || 0) + s.stats[k] / K; for (const x of s.notes) x.quoi = x.quoi || "", fins[x.fin + " " + x.quoi] = (fins[x.fin + " " + x.quoi] || 0) + 1; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s)'); if (seul >= 0) L.push(JSON.stringify(st, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v) + JSON.stringify(fins)); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'obj', J.tour(n).obj, 'max', Math.round(J.tour(n).max), '|', L.join(seul >= 0 ? '\n   ' : ' | ')); }
} else if (process.argv[2] === 'regler') {
  // node … regler <parties> <niveau> [obj] : propose obj et max, obj au quantile voulu du surfeur moyen, max pour que l’adroit médian vaille un peu plus de 2 fois la base.
  const K = +(process.argv[3] || 200), n = process.argv[4] - 1, q = [0.01, 0.04, 0.13, 0.27, 0.16, 0.33, 0.35, 0.46, 0.48, 0.5, 0.55, 0.55][n], T = {}; for (const nom in PROFILS) { T[nom] = []; for (let i = 0; i < K; i++) T[nom].push(J.total(partie(nom, n, 900 + i * 37, forme()))); T[nom].sort((a, b) => a - b); }
  const obj = +process.argv[5] || Math.round(pc(T.moyen, q) / 10) * 10, mx = Math.round((obj + (pc(T.adroit, 0.5) - obj) / 0.53) / 10) * 10, ta = nom => Math.round(100 * T[nom].filter(x => x >= obj).length / K); console.log(String(n + 1).padStart(2), 'obj', obj, 'max', mx, '| réussite adroit', ta('adroit'), 'moyen', ta('moyen'), 'maladroit', ta('maladroit'), '| médianes', Math.round(pc(T.adroit, 0.5)), Math.round(pc(T.moyen, 0.5)), Math.round(pc(T.maladroit, 0.5)));
} else if (process.argv[2] === 'triche') {
  // Le marteleur : appuis à cadence fixe ou au hasard, doigt immobile, glissé au hasard, ou en va-et-vient ; il ne regarde jamais l'écran.
  const K = +(process.argv[3] || 200), M = [['rien', () => 1e9, () => 1, 0]]; for (const gl of [0, 1, 2, 3]) { M.push(['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.9, gl]); for (const per of [0.12, 0.3, 0.6, 0.9, 1.2, 1.6, 2.2, 3]) for (const part of [0.5, 0.8, 0.95]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part, gl]); }
  const R = [];
  for (const [nom, haut, bas, gl] of M) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 300 + i * 13); let t = alea() * 0.5, d = false, vit = 0, tv = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; if (d) { if (!J.passer(s)) J.appui(s); t = s.t + bas(); vit = gl === 3 ? 1.6 : (alea() - 0.5) * 6; } else { J.relache(s); t = s.t + haut(); } } if (d && gl) { if (gl === 2 && s.t > tv) { tv = s.t + 0.35; vit = vit > 0 ? -2.4 : 2.4; } J.bouger(s, vit / 60, 0); } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, 'marteleur ' + nom + ', ' + ['doigt immobile', 'glissé au hasard', 'va-et-vient', 'toujours vers le haut'][gl] + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); console.log('pire cas sur', R.length, 'façons de marteler :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? 'conforme' : 'TROP');
} else if (process.argv[2] === 'bloque') {
  // Un singe : gestes au hasard sur tous les niveaux. Aucune phase ne doit durer, aucune valeur ne doit sortir de ses bornes.
  const K = +(process.argv[3] || 40); let pire = 0, mal = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, i * 71 + n); let t = 0, d = false, vit = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; t = s.t + 0.05 + alea() * (d ? 1.8 : 0.5); vit = (alea() - 0.5) * 6 * (alea() < 0.6); d ? J.passer(s) || J.appui(s) : J.relache(s); } if (d) J.bouger(s, vit / 60, (alea() - 0.5) * 0.1); J.pas(s, 1 / 60); s.evt.length = 0; const D = s.ride; if (D && !(D.q > -3 && D.q <= 3.21 && D.v >= 0 && D.v <= 1.001 && D.S > 0.3 && D.S < 2 && isFinite(D.pts))) mal++; } pire = Math.max(pire, s.t); if (!s.fini) mal++; }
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
