// Étalonnage du plongeon de haute pureté (arcade/jeux/plongeon.js) par simulation, sans navigateur : des plongeurs simulés enchaînent les niveaux
// jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/plongeon-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/plongeon-etalon.js totaux [parties]    la répartition des points de chaque niveau, pour régler obj et max
//         node outils/arcade/plongeon-etalon.js profils [parties] [niveaux, dès 0]   le score de chaque profil au même niveau, égalités, progrès
//         RETARD=80 node outils/arcade/plongeon-etalon.js retard [parties]   part de gestes parfaits et réussite, avec le retard d'un appareil
//         node outils/arcade/plongeon-etalon.js figures [parties] [niveaux, dès 0]   les points moyens de chaque figure, par profil
//         node outils/arcade/plongeon-etalon.js triche [parties]    le marteleur, à cadence fixe ou au hasard, et le joueur qui ne touche à rien
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.PLONGEON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'plongeon.js'));
const J = PharmacoArcadeNiveaux.plongeon._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur sur chaque geste ; vite : erreur en plus quand deux gestes se suivent de près ; noir : erreur en plus quand l'anneau s'éteint ; oubli : gestes oubliés ou
// confondus, plus nombreux dans une longue suite ; cote : part de côtés confondus ; garde : garde le doigt posé après l'appel ; patient : attend l'anneau doré ;
// dur : part de figures choisies tout en bas de la liste ; ose : écart au conseil du jury (part de plus sûr, part de plus osé).
const PROFILS = {
  expert: { sig: 0.024, vite: 0.2, noir: 1.25, oubli: 0.001, cote: 0.002, garde: 0.97, ose: [0, 0], patient: 1, dur: 0.9 },
  adroit: { sig: 0.043, vite: 0.35, noir: 1.35, oubli: 0.004, cote: 0.01, garde: 0.9, ose: [0, 0.75], patient: 0.98, dur: 0.15 },
  moyen: { sig: 0.082, vite: 0.6, noir: 1.4, oubli: 0.02, cote: 0.05, garde: 0.7, ose: [0.2, 0.25], patient: 0.8 },
  maladroit: { sig: 0.135, vite: 0.9, noir: 1.45, oubli: 0.05, cote: 0.14, garde: 0.5, ose: [0.45, 0.15], patient: 0.5 },
};
// Le retard d'un vrai appareil (RETARD, en ms) s'ajoute à chaque geste, et 35 ms de plus pour reconnaître un glissé ; le jeu en retire REG.retard, et date le glissé de son début.
// Le joueur simulé ne s'y adapte pas, un vrai joueur en partie : c'est donc le cas défavorable. RETARD=35 : retard exactement compensé, valeur par défaut.
const RET = +(process.env.RETARD || 35) / 1000, RECO = 0.035, bilan = { n: 0, pile: 0 };
function partie(p, n, graine, forme, carte) {
  const s = J.creer(n), g0 = (f, r) => { s.av = -J.REG.retard - (r || 0); f(); s.av = 0; }; let cle = '', err = 0, oubli = false, faux = false, att = 0, leve = 0;
  while (!s.fini && s.t < 400) {
    const a = J.attendu(s), c = s.i + a.t + (a.i === undefined ? '' : a.i);
    if (c !== cle) { cle = c; const vol = s.phase === 'vol', L = vol ? s.vol.plan : [], i = vol ? s.vol.ip : 0, ec = i && L[i] ? L[i].t - L[i - 1].t : 1, noir = vol && s.vol.coupe ? p.noir : 1; err = gauss() * p.sig * forme * noir * (1 + p.vite * Math.max(0, (0.65 - ec) / 0.25)); oubli = alea() < p.oubli * (vol ? 0.7 + 0.15 * L.length : 1); faux = alea() < p.cote; att = 0.9 + alea() * 1.6; leve = 0.16 + alea() * 0.08; }
    if (a.t === 'choix') { if (s.tp > (s.T.duree ? att * 0.6 : att)) { const u = alea(); J.choisir(s, carte !== undefined ? carte : alea() < (p.dur || 0) ? s.cartes.length - 1 : s.conseil + (u < p.ose[0] ? -1 : u > 1 - p.ose[1] ? 1 : 0)); } }
    else if (a.t === 'appel') { if (a.dans <= err - RET && !oubli && !(s.or >= 0 && !a.or && a.i < s.or && (s.pat = s.pat === undefined || s.patI !== s.i ? (s.patI = s.i, alea() < p.patient) : s.pat))) { g0(() => J.appui(s)); if (alea() > p.garde) J.relache(s); } }
    else if (a.t === 'lache') { if (a.dans <= err - RET && s.tenu && !oubli) g0(() => J.relache(s)); }
    else if (a.t === 'tenir') { if (a.k === 'r' && s.tenu && a.dans < leve) J.relache(s); if (a.dans <= err - RET && !oubli && !s.tenu) g0(() => J.appui(s)); }
    else if (a.t === 'touche') { if (s.tenu) J.relache(s); if (a.dans <= err - RET && !oubli) g0(() => J.appui(s)); }
    else if (a.t === 'glisse') { if (a.dans <= err - RET - RECO && !oubli) g0(() => J.glisse(s, a.k === 'x' && faux ? (a.dir === 'd' ? 'g' : 'd') : a.dir, a.k === 'c'), RECO); }
    else if (a.t === 'jury' && s.tp > 1.9) J.passer(s);
    J.pas(s, 1 / 120); for (const e of s.evt.splice(0)) if (e.q !== undefined && e.k !== 'entre') { bilan.n++; if (e.q >= J.REG.pile) bilan.pile++; }
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 300);
  for (let n = 0; n < 20; n++) { const L = []; for (const nom in PROFILS) { const T = []; let r = 0, d = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.total); r += s.reussi; d += s.t; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s)'); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(36), 'obj', J.tour(n).obj, 'max', Math.round(J.tour(n).max), '|', L.join(' | ')); }
} else if (process.argv[2] === 'profils') {
  // Le score du même niveau pour les quatre profils (médiane, quartiles), la part de paires d'experts à égalité, et un joueur dont la précision progresse d'essai en essai.
  const K = +(process.argv[3] || 200), med = (T, u) => pc(T.sort((a, b) => a - b), u);
  for (const n of (process.argv[4] || '0,1,2,3,4,5,6,7,8,9,10,11').split(',').map(Number)) { const L = [], X = []; for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { const T = []; for (let i = 0; i < K; i++) T.push(J.score(partie(PROFILS[nom], n, 0, forme())) / (1 + n / 2)); L.push(nom + ' ' + Math.round(med(T, 0.5)) + ' (' + Math.round(med(T, 0.25)) + ' à ' + Math.round(med(T, 0.75)) + ')'); if (nom === 'expert' || nom === 'adroit') { let e = 0, m = 0; for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) { m++; if (Math.abs(T[i] - T[j]) < 1e-6) e++; } X.push(nom + ' à égalité ' + (100 * e / m).toFixed(1) + ' %, platine ' + Math.round(100 * T.filter(v => v >= 2450).length / K) + ' %, plafond ' + Math.round(100 * T.filter(v => v >= 2995).length / K) + ' %'); } } console.log(String(n + 1).padStart(2), L.join(' | '), '|', X.join(' ; ')); }
  const M = PROFILS.moyen; for (const n of [0, 2, 5]) console.log('niveau', n + 1, ', précision en progrès :', [0.11, 0.095, 0.08, 0.065, 0.05, 0.035].map(sig => { const T = []; for (let i = 0; i < K; i++) T.push(J.score(partie(Object.assign({}, M, { sig }), n, 0, 1)) / (1 + n / 2)); return Math.round(sig * 1000) + ' ms : ' + Math.round(med(T, 0.5)); }).join(', '));
} else if (process.argv[2] === 'retard') {
  // Part de gestes « Pile » et réussite de chaque niveau, selon RETARD.
  const K = +(process.argv[3] || 200); for (const nom of ['maladroit', 'moyen', 'adroit']) console.log('retard', RET * 1000, 'ms', nom.padEnd(9), [0, 1, 2, 3, 4, 5, 7].map(n => { bilan.n = bilan.pile = 0; let r = 0; for (let i = 0; i < K; i++) r += partie(PROFILS[nom], n, 0, forme()).reussi; return (n + 1) + ' : pile ' + Math.round(100 * bilan.pile / bilan.n) + ' %, réussi ' + Math.round(100 * r / K) + ' %'; }).join(' | '));
} else if (process.argv[2] === 'figures') {
  // Ce que rapporte chaque figure de la liste, toujours choisie : oser doit payer l'adroit et punir le maladroit.
  const K = +(process.argv[3] || 200);
  for (const n of (process.argv[4] || '0,1,2,5,6,8,9').split(',').map(Number)) { const L = J.creer(n, 1).cartes.length; console.log(J.tour(n).titre); for (const nom in PROFILS) console.log('  ' + nom.padEnd(10), Array.from({ length: L }, (_, c) => { let p = 0, d = 0, u = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 700 + i * 41, forme(), c); p += s.total; d += s.stats.plongeons; u += s.stats.pures; } const f = J.creer(n, 1).cartes[c]; return f.nom.replace(/^(L'|L[ea] )/, '') + ' ' + (p / d).toFixed(0) + ' (' + Math.round(100 * u / d) + '%)'; }).join(' | ')); }
} else if (process.argv[2] === 'regler') {
  // Propose obj et max : obj au quantile voulu du joueur moyen, max d'après l'adroit qui ose toujours la plus dure.
  const K = +(process.argv[3] || 200), Q = [0, 0.09, 0.2, 0.27, 0.3, 0.33, 0.35, 0.36, 0.38, 0.4, 0.42, 0.45], M = J.NIVEAUX; for (let tour = 0; tour < 2; tour++) for (let n = 0; n < 12; n++) { const L = [], A = []; for (let i = 0; i < K; i++) { L.push(partie(PROFILS.moyen, n, 900 + i * 37, forme()).total); A.push(partie(PROFILS.adroit, n, 900 + i * 37, forme(), J.creer(n, 1).cartes.length - 1).total); } L.sort((a, b) => a - b); A.sort((a, b) => a - b); if (n) M[n].obj = Math.round(pc(L, Q[n]) / 5) * 5; else M[0].obj = 200; M[n].max = Math.round((M[n].obj + (pc(A, 0.8) - M[n].obj) / 0.72) / 5) * 5; if (tour) console.log(n + 1, 'obj', M[n].obj, 'max', M[n].max, '| moyen', pc(L, 0.1), pc(L, 0.5), '| adroit qui ose', pc(A, 0.1), pc(A, 0.5), pc(A, 0.9)); }
} else if (process.argv[2] === 'triche') {
  const K = +(process.argv[3] || 40), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['rien', () => 1e9, () => 1]]; for (const per of [0.12, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1, 1.15, 1.3, 1.45, 1.6, 1.9, 2.2]) for (const part of [0.3, 0.6, 0.85]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part, per]);
  const R = [];
  for (const [nom, haut, bas, per0] of M) for (const carte of [0, 1, 2, 3, 4]) for (const gl of nom[0] === 'r' ? [0] : [0, 1]) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0); let t = alea() * (per0 || 0.5), d = false; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; if (d) { if (s.phase === 'choix' && s.tp > 0.35) J.choisir(s, carte); else if (!J.passer(s)) { J.appui(s); if (gl) J.glisse(s, 'hbd'[Math.floor(alea() * 3)]); } t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, 'marteleur ' + nom + (gl ? ' en glissant' : '') + ', figure ' + (carte + 1) + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); console.log('pire cas sur', R.length, 'façons de marteler :', Math.round(100 * R[0][0]) + ' % ; façons qui passent plus d\'une fois sur cinq :', R.filter(r => r[0] > 0.2).length, ';', R[0][0] <= 0.2 ? 'conforme' : 'TROP');
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
