// Étalonnage du meeting du bain-marie (arcade/jeux/natation.js) par simulation, sans navigateur : des nageurs simulés enchaînent les courses
// jusqu'à leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/natation-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/natation-etalon.js marteleur [courses]   celui qui tape sans regarder : cadence fixe ou au hasard, un côté, l'autre ou les deux
//         node outils/arcade/natation-etalon.js parfait [courses]   la course parfaite de chaque niveau (tp, mm, bn, pr)
//         node outils/arcade/natation-etalon.js montee   ce que chaque niveau ajoute : étapes, fonctions, vitesse, durée, score sans faute puis avec une et deux petites erreurs
//         node outils/arcade/natation-etalon.js retard [parties]   les profils derrière un écran qui répond 40 puis 80 ms en retard
//         node outils/arcade/natation-etalon.js essais [joueurs]   un joueur moyen qui recommence les niveaux 1 et 3 : son meilleur score d'essai en essai
//         node outils/arcade/natation-etalon.js temps [courses par niveau]   la répartition des temps de chaque course, pour régler tq
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'natation.js'));
const J = PharmacoArcadeNiveaux.natation._coeur;
let g = 11, m32 = false; const alea = () => { if (m32) { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return g / 0x7fffffff; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un nageur : reac (s) au bip ; sig (s) : erreur sur chaque anneau ; cote : part de bras confondus ; souffle : réserve à laquelle il pense à respirer ;
// oubli : part des fois où il oublie ; retard (s) et tremble : suivi de la bulle au dos ; cap : erreur de cap en eau libre (m) ; allure : son allure, et s'il sait la gérer.
const PARFAIT = { ras: 0.55, reac: 0.2, sig: 0.004, cote: 0, souffle: 55, oubli: 0, retard: 0, tremble: 0.01, cap: 0, gere: 1, voit: 1 };
const PROFILS = {
  expert: { ras: 0.8, reac: 0.22, sig: 0.026, cote: 0, souffle: 52, oubli: 0.01, retard: 0.03, tremble: 0.05, cap: 0.06, gere: 1, voit: 1 },
  adroit: { reac: 0.26, sig: 0.045, cote: 0.004, souffle: 50, oubli: 0.05, retard: 0.05, tremble: 0.1, cap: 0.15, gere: 1, voit: 1 },
  moyen: { reac: 0.36, sig: 0.085, cote: 0.02, souffle: 42, oubli: 0.2, retard: 0.11, tremble: 0.2, cap: 0.4, gere: 0.6, voit: 0.8 },
  maladroit: { reac: 0.55, sig: 0.14, cote: 0.06, souffle: 34, oubli: 0.4, retard: 0.17, tremble: 0.28, cap: 0.75, gere: 0.2, voit: 0.45 },
};
let RET = 0;   // retard de l'écran (s)
// Le joueur vise juste, l'écran répond RET secondes trop tard ; il en corrige de lui-même la moitié.
function course(p, n, graine, forme, err1) {
  const s = J.creer(n, graine), sig = p.sig * forme; let err = gauss() * sig, avant = '', lever = -1, tr = 0, quand = p.reac * (0.8 + alea() * 0.5), capE = 0, tCap = 0; const hist = [];
  let gestes = 0; const frais = () => { err = gauss() * sig - RET / 2; };
  const faute = () => err1 && err1.includes(gestes) ? 0.15 : err, coup = () => { gestes++; frais(); };   // err1 : les gestes à rater d'un rien
  while (!s.fini && s.t < 400) {
    const a = J.attendu(s), cle = a.t + (a.cote === undefined ? '' : a.cote) + (a.temps === undefined ? '' : a.temps); if (cle !== avant) { avant = cle; frais(); }
    if (lever > 0 && s.t >= lever) { J.relache(s); lever = -1; }
    if (a.t === 'fiche') { if (s.tp > 1) J.appui(s, 0); }
    else if (a.t === 'bip') { if (a.dans <= -quand) J.appui(s, 0); }
    else if (a.t === 'coulee' || a.t === 'mur') { if (s.charge !== null) J.relache(s); if (a.dans <= err * 1.5 && (a.t === 'coulee' || s.LB - s.d <= J.REG.zone)) { J.appui(s, 0); frais(); } }
    else if (a.t === 'relais') { if (a.dans <= -0.1 + err && (s.phase === 'attente' || s.LB - s.d <= J.REG.zone)) { J.appui(s, 0); frais(); } }
    else if (a.t === 'crawl') { if (a.dans <= faute()) { const faux = alea() < p.cote; J.appui(s, faux ? 1 - a.cote : a.cote); lever = s.t + (s.o2 < p.souffle && alea() > p.oubli ? 0.26 : 0.08); coup(); } }
    else if (a.t === 'glisse') { if (a.dans <= err) { J.appui(s, 0); frais(); } }
    else if (a.t === 'tenir') { if (a.dans <= faute()) { J.relache(s); coup(); } }
    else if (a.t === 'papillon') { if (a.dans <= faute() * 0.85) { J.appui(s, 0); if (s.o2 < p.souffle + 12 && alea() > p.oubli) J.monter(s); coup(); } }
    else if (a.t === 'dos') { hist.push(a.bulle); tr += (gauss() * p.tremble * forme - tr) * 0.03; const r = Math.round(p.retard * forme * 120); s.doigt = (hist[Math.max(0, hist.length - 1 - r)] || 0) * 0.98 + tr * 2.2; if (s.evt.includes('coup') || s.dc !== s.cote) { s.dc = s.cote; gestes++; } if (err1 && err1.includes(gestes)) s.doigt -= 0.5; }
    else if (a.t === 'libre') {
      if (s.t > tCap) { tCap = s.t + 1.1; capE = gauss() * p.cap * forme; }
      let but = J.ligneIdeale(s, Math.min(s.LB, s.d + 3.2), p.ras || 0.95) + capE; if (err1) { const b = s.bouees.findIndex(q => q.z > s.d); if (err1.includes(b + 100)) but += s.bouees[b].cote * 0.75; }
      for (const m of s.meduses) if (m.z > s.d && m.z - s.d < 5 && Math.abs(m.x - but) < 0.95 && (m.vu === undefined ? (m.vu = alea() < p.voit) : m.vu)) but = m.x + (but >= m.x ? 1.05 : -1.05);
      const flot = (s.courants.find(c => s.d > c.z0 && s.d < c.z1) || { p: 0 }).p * p.gere; s.doigt = Math.max(-1, Math.min(1, (but - s.x) * 0.9 - flot / 1.35)); s.allure = s.o2 < 22 ? 0.25 : p.gere > 0.9 ? Math.sqrt(Math.max(0, ((s.o2 - 6) / Math.max(1, (s.LB - s.d) / 2) + 5) / 18)) : 0.5 + p.gere * 0.18 + (s.o2 > 70 ? 0.1 : 0) - (1 - p.gere) * 0.1;
    }
    J.pas(s, 1 / 120); s.evt.length = 0;
  }
  return s;
}
// Celui qui martèle : un appui toutes les `pas` secondes (au hasard autour si `flou`), sans regarder l'eau.
function marteler(n, graine, pas, flou, cote, tenue) {
  const s = J.creer(n, graine); let prochain = 1.5 + alea(), lever = -1, i = 0;
  while (!s.fini && s.t < 400) { if (lever > 0 && s.t >= lever) { J.relache(s); lever = -1; } if (s.phase === 'fiche') s.tp = 20; if (s.t >= prochain) { J.appui(s, cote === 2 ? i++ % 2 : cote); lever = s.t + pas * tenue; prochain = s.t + pas * (flou ? 0.5 + alea() : 1); } s.doigt = Math.sin(s.t * 6.28 / Math.max(pas, 0.2)); J.pas(s, 1 / 120); s.evt.length = 0; }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2);
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { reac: 0.23, sig: 0.033, cote: 0.002, souffle: 52, oubli: 0.03, retard: 0.04, tremble: 0.07, cap: 0.1, gere: 1, voit: 1 };
// m32 : pour la mesure commune seulement, un meilleur générateur que celui de l'étalon historique, qui se répète d'une graine voisine à l'autre.
module.exports = { J, PROFILS, course, forme, equite: { PROFILS: Object.assign({ expert: EXPERT }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { m32 = true; g = sel | 0; const s = course(p, n, graine, f || forme()); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
if (process.argv[2] === 'parfait') {
  // La course parfaite de chaque niveau : elle donne tp, mm et bn, qui fixent le haut de l'échelle du score.
  const K = +(process.argv[3] || 40), rg = (L, u) => L.sort((a, b) => a - b)[Math.floor(u * (L.length - 1))], moy = L => L.reduce((a, b) => a + b, 0) / L.length, R = [];
  for (let n = 0; n < 12; n++) { const S = []; for (let i = 0; i < K; i++) S.push(course(PARFAIT, n, 300 + i * 41, 1)); R.push([rg(S.map(s => s.tA), 0.05).toFixed(1), rg(S.map(s => s.somme / s.total), 0.95).toFixed(2), Math.max(...S.map(s => s.bonus)), rg(S.map(s => J.precision(s)), 0.5).toFixed(3), Math.round(moy(S.map(s => J.score(s) / (1 + n / 2))))]); }
  console.log('tp', R.map(r => +r[0]).join(', ')); console.log('mm', R.map(r => +r[1]).join(', ')); console.log('bn', R.map(r => r[2]).join(', ')); console.log('pr', R.map(r => +r[3]).join(', ')); console.log('score', R.map(r => r[4]).join(', '));
} else if (process.argv[2] === 'montee') {
  // Un pilote sans faute, puis le même avec une et deux petites erreurs (un geste orange, à mi-course puis au dernier quart), et le joueur moyen pour la durée.
  const med = L => L.sort((a, b) => a - b)[Math.floor(L.length / 2)], NEUF = ['plongeon, coulée, virage, souffle au crawl', 'brasse : tenir, glisser', 'dos : suivre la bulle', 'papillon : deux temps', 'quatre nages à la suite, eau froide', 'relais', 'eau libre : cap, allure, abri', 'sprint final', 'souffle court', 'courants, méduses', 'six relais, sprint', 'ordre tiré, Gélule turbo']; let der = 0;
  for (let n = 0; n < 12; n++) {
    const T = J.tour(n), et = T.libre ? T.libre.bouees + T.libre.meduses / 2 + T.libre.courants / 2 : (T.nages ? T.nages.length : T.hasard) * 2, L = [], P = [[], [], []], V = [], D = [];
    for (let i = 0; i < 15; i++) { const s = course(PARFAIT, n, 40 + i * 17, 1); P[0].push(J.score(s) / (1 + n / 2)); V.push(s.total / s.tA); const lib = T.libre, g = lib ? 103 : Math.round(s.stats.parfaits * 0.5); for (const k of [1, 2]) P[k].push(J.score(course(PARFAIT, n, 40 + i * 17, 1, k === 1 ? [g] : [g, lib ? 106 : Math.round(g * 1.5)])) / (1 + n / 2)); D.push(course(PROFILS.moyen, n, 90 + i * 31, 1).t); }
    console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(36), '| étapes', String(Math.round(et)).padStart(2), '| fonctions', n + 1, '| neuf :', NEUF[n].padEnd(42), '|', (med(V) * 3.6).toFixed(1), 'km/h |', Math.round(med(D)) + ' s | sans faute', Math.round(med(P[0])), '| une erreur', Math.round(med(P[1])), '| deux', Math.round(med(P[2])));
  }
} else if (process.argv[2] === 'essais') {
  // Le même joueur recommence : sa précision gagne trois pour cent à chaque essai, jusqu'à la moitié de ses erreurs.
  const K = +(process.argv[3] || 200); for (const n of [0, 2]) { const M = Array(30).fill(0); for (let i = 0; i < K; i++) { let best = 0; for (let e = 0; e < 30; e++) { const s = course(PROFILS.moyen, n, 60 + i * 71 + e * 7, forme() * Math.max(0.5, Math.pow(0.97, e))); best = Math.max(best, J.score(s) / (1 + n / 2)); M[e] += best / K; } } console.log('niveau', n + 1, 'meilleur score après 1, 3, 5, 10, 20, 30 essais :', [0, 2, 4, 9, 19, 29].map(e => Math.round(M[e])).join(', ')); }
} else if (process.argv[2] === 'retard') {
  const K = +(process.argv[3] || 150); for (const ms of [0, 40, 80]) { RET = ms / 1000; for (const nom in PROFILS) console.log(ms + ' ms', nom.padEnd(10), 'réussite aux niveaux 1, 2, 4, 5, 8 :', [0, 1, 3, 4, 7].map(n => { let g = 0, sc = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 700 + i * 29, forme()); g += s.reussi; sc += J.score(s) / (1 + n / 2); } return Math.round(100 * g / K) + ' % (' + Math.round(sc / K) + ')'; }).join(', ')); }
} else if (process.argv[2] === 'marteleur') {
  const K = +(process.argv[3] || 60);
  for (let n = 0; n < 4; n++) { const L = []; for (const flou of [0, 1]) for (const cote of [0, 2]) for (const pas of [0.12, 0.2, 0.3, 0.45, 0.6, 0.74, 0.9, 1.2]) for (const tenue of [0.4, 0.8]) { let g = 0, sc = 0; for (let i = 0; i < K; i++) { const s = marteler(n, 70 + i * 13, pas, flou, cote, tenue); g += s.reussi; sc = Math.max(sc, J.score(s) / (1 + n / 2)); } L.push([Math.round(100 * g / K), Math.round(sc), (flou ? 'hasard ' : 'fixe ') + pas + ' s, ' + (cote ? 'deux côtés' : 'un côté') + ', tenue ' + tenue]); } L.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log('niveau', n + 1, L.slice(0, 5).map(x => x[0] + ' % (score au mieux ' + x[1] + ') ' + x[2]).join(' | ')); }
} else if (process.argv[2] === 'temps') {
  const K = +(process.argv[3] || 300), q = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
  J.REG.barriere = 200;
  for (let n = 0; n < 12; n++) { const L = []; for (const nom in PROFILS) { const T = []; let par = 0, sc = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.tA); par += s.stats.parfaits; sc += s.gestes; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.65, 0.75, 0.9].map(u => q(T, u).toFixed(1)).join(' ') + ' (gestes ' + Math.round(sc / K) + ')'); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'tq', J.tour(n).tq, '|', L.join(' | ')); }
} else {
  const K = +(process.argv[2] || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = course(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, or: 0, ar: 0, pl: 0, mu: 0 }, q = J.score(s) / (1 + n / 2); r.mu += s.somme / Math.max(1, s.stats.metres); if (s.reussi) { r.ar += q >= 1875 && q < 2250; r.or += q >= 2250 && q < 2450; r.pl += q >= 2450; } r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'courses gagnées :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    const tot = k => par.reduce((a, r) => a + r[k], 0), rg = tot('g'); console.log('           médailles des niveaux réussis : argent', Math.round(100 * tot('ar') / rg) + ' %, or', Math.round(100 * tot('or') / rg) + ' %, platine', (100 * tot('pl') / rg).toFixed(1) + ' % | multiplicateur moyen', (tot('mu') / tot('j')).toFixed(2));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
