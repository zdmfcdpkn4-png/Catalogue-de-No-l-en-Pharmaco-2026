// Étalonnage du plongeon de haute pureté (arcade/jeux/plongeon.js) par simulation, sans navigateur : des plongeurs simulés enchaînent les niveaux
// jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/plongeon-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/plongeon-etalon.js totaux [parties]    la répartition des points de chaque niveau, pour régler obj et max
//         node outils/arcade/plongeon-etalon.js triche [parties]    le marteleur, à cadence fixe ou au hasard, et le joueur qui ne touche à rien
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.PLONGEON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'plongeon.js'));
const J = PharmacoArcadeNiveaux.plongeon._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur sur chaque anneau ; noir : erreur en plus quand l'anneau s'éteint ; oubli : gestes oubliés ; cote : part de côtés confondus ;
// ose : difficulté choisie (part de sûr, tenté, risqué) ; patient : attend l'anneau doré.
const PROFILS = {
  adroit: { sig: 0.045, noir: 1.35, oubli: 0.004, cote: 0.01, ose: [0.02, 0.2], patient: 0.98 },
  moyen: { sig: 0.085, noir: 1.4, oubli: 0.02, cote: 0.05, ose: [0.25, 0.8], patient: 0.8 },
  maladroit: { sig: 0.14, noir: 1.45, oubli: 0.06, cote: 0.14, ose: [0.55, 0.88], patient: 0.5 },
};
function partie(p, n, graine, forme) {
  const s = J.creer(n, graine); let cle = '', err = 0, oubli = false, faux = false, att = 0;
  while (!s.fini && s.t < 400) {
    const a = J.attendu(s), c = s.i + a.t + (a.i === undefined ? '' : a.i);
    if (c !== cle) { cle = c; const noir = s.vol && s.phase === 'vol' && s.vol.coupe < 1 ? p.noir : 1; err = gauss() * p.sig * forme * noir; oubli = alea() < p.oubli; faux = alea() < p.cote; att = 0.7 + alea() * 1.1; }
    if (a.t === 'choix') { if (s.tp > (s.T.duree ? att * 0.6 : att)) { const u = alea(); J.choisir(s, u < p.ose[0] ? 0 : u < p.ose[1] ? 1 : 2); } }
    else if (a.t === 'appel') { if (a.dans <= err && !oubli && !(s.or >= 0 && !a.or && a.i < s.or && (s.pat = s.pat === undefined || s.patI !== s.i ? (s.patI = s.i, alea() < p.patient) : s.pat))) J.appui(s, 0); }
    else if (a.t === 'lache') { if (a.dans <= err && s.tenu) J.relache(s); }
    else if (a.t === 'tape' || a.t === 'tient') { if (a.dans <= err && !oubli) J.appui(s, 0); }
    else if (a.t === 'cote') { if (a.dans <= err * 1.2 && !oubli) J.appui(s, faux ? 1 - a.cote : a.cote); }
    else if (a.t === 'jury' && s.tp > 1.9) J.passer(s);
    J.pas(s, 1 / 120); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 300);
  for (let n = 0; n < 20; n++) { const L = []; for (const nom in PROFILS) { const T = []; let r = 0, d = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.total); r += s.reussi; d += s.t; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s)'); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(36), 'obj', J.tour(n).obj, 'max', Math.round(J.tour(n).max), '|', L.join(' | ')); }
} else if (process.argv[2] === 'triche') {
  const K = +(process.argv[3] || 200), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['rien', () => 1e9, () => 1]]; for (const per of [0.12, 0.2, 0.3, 0.5, 0.8, 1.15, 1.6, 2.2]) for (const part of [0.3, 0.6, 0.85]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part]);
  const R = [];
  for (const [nom, haut, bas] of M) for (const carte of [0, 1, 2]) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 300 + i * 13); let t = alea() * 0.5, d = false; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; if (d) { if (s.phase === 'choix' && s.tp > 0.35) J.choisir(s, carte); else if (!J.passer(s)) J.appui(s, 0); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, 'marteleur ' + nom + ', carte ' + (carte + 1) + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); console.log('pire cas sur', R.length, 'façons de marteler :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? 'conforme' : 'TROP');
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
