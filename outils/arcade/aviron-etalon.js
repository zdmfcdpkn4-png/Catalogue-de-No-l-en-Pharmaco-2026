// Étalonnage de la régate des spatules (arcade/jeux/aviron.js) par simulation, sans navigateur : des rameurs simulés enchaînent les courses
// jusqu'à leur première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/aviron-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/aviron-etalon.js marteleur [courses]   celui qui tape sans regarder : cadence fixe ou au hasard
//         node outils/arcade/aviron-etalon.js parfait [courses]     la course parfaite de chaque niveau (tp, mm, bn)
//         node outils/arcade/aviron-etalon.js temps [courses]       la répartition des temps de chaque course, pour régler tq
//         node outils/arcade/aviron-etalon.js regler [courses]      déduit les temps à battre des parts de réussite visées (MOY, ADR)
//         node outils/arcade/aviron-etalon.js inerte                celui qui ne fait rien, ou qui tient sans lâcher : la course finit toujours
globalThis.PharmacoSocle = globalThis.PharmacoSocle || { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
if (!PharmacoArcadeNiveaux.aviron) require(process.env.AVIRON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'aviron.js'));
const J = PharmacoArcadeNiveaux.aviron._coeur, NB = 21;
let gr = 11; const alea = () => { let a = gr = (gr + 0x6D2B79F5) | 0; a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// Un rameur : reac (s) au signal ; sig (s) : erreur sur chaque geste ; bevue : part des gestes franchement ratés ; cap (m) : erreur de cap ; retard (s) : lecture du parcours ; gere : gestion du souffle (0 : reste en cadence de course).
const PARFAIT = { reac: 0.2, sig: 0.004, bevue: 0, cap: 0, vif: 1, gere: 1 };
const PROFILS = { adroit: { reac: 0.27, sig: 0.05, bevue: 0.012, cap: 0.35, vif: 0.95, gere: 0.95 }, moyen: { reac: 0.38, sig: 0.082, bevue: 0.045, cap: 0.75, vif: 0.8, gere: 0.55 }, maladroit: { reac: 0.55, sig: 0.125, bevue: 0.1, cap: 1.15, vif: 0.62, gere: 0.15 } };
// Mène une course pas à pas : à appeler avant chaque pas du cœur.
function rameur(p, s, forme) {
  const sig = p.sig * forme; let avant = '', err = 0, capE = 0, tCap = 0, quand = p.reac * (0.8 + alea() * 0.5), but = 0;
  return () => {
    const a = J.attendu(s); if (a.t + s.coups !== avant) { avant = a.t + s.coups; err = gauss() * sig + (alea() < p.bevue * forme ? (alea() < 0.5 ? -1 : 1) * (0.2 + alea() * 0.16) : 0); }
    if (a.t === 'depart') { if (a.dans <= -quand) J.appui(s); } else if (a.dans <= err && !s.tampon) { if (a.t === 'lacher') J.relache(s); else J.appui(s); }
    if (s.tire && s.T.cap) { if (s.t > tCap) { tCap = s.t + 0.9; capE = gauss() * p.cap * forme; } but = J.ideal(s) + capE; s.doigt = Math.max(-1, Math.min(1, (but - s.x) * 0.62)) * p.vif; }
    // La cadence : l'adroit garde son souffle, puis donne tout à l'enlevage ; le maladroit n'y touche guère.
    if (s.tire && s.pos > 0.5 && !s.T.tambour) { const reste = (s.L - s.d) / 5.2; let v = 1; if (alea() < 0.5) { if (p.gere > 0.9) v = s.air > reste * 3.7 + 22 ? 2 : s.air < 24 ? 0 : 1; else if (p.gere > 0.4) v = s.sprint && s.air > 30 ? 2 : s.air < 18 ? 0 : 1; if (v !== s.cadV) J.cadence(s, Math.sign(v - s.cadV)); } }
  };
}
function course(p, n, graine, forme) { const s = J.creer(n, graine), r = rameur(p, s, forme); while (!s.fini && s.t < 400) { r(); J.unPas(s); s.evt.length = 0; } return s; }
function marteler(n, graine, pas, flou, tenue) { const s = J.creer(n, graine); let pro = 1.5 + alea() * 0.5, lever = -1; while (!s.fini && s.t < 400) { if (lever > 0 && s.t >= lever) { J.relache(s); lever = -1; } if (s.t >= pro) { J.appui(s); const u = flou ? 0.5 + alea() : 1; lever = s.t + pas * u * tenue; pro = s.t + pas * u; } J.unPas(s); s.evt.length = 0; } return s; }
const mel2 = (a, b, u) => a + (b - a) * u, forme = () => Math.max(0.6, 1 + gauss() * 0.2), coef = n => 1 + n / 2, moy = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), rg = (L, u) => L.slice().sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(u * L.length))];
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { reac: 0.24, sig: 0.036, bevue: 0.006, cap: 0.25, vif: 0.97, gere: 0.98 };
const equite = { PROFILS: Object.assign({ expert: EXPERT }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { gr = sel | 0; const s = course(p, n, graine, f || forme()); return { score: J.score(s), reussi: s.reussi, t: s.t }; } };
if (require.main !== module) module.exports = { PARFAIT, PROFILS, rameur, semer: x => { gr = x; }, equite };
const MODE = require.main !== module ? 'rien' : process.argv[2], K = +process.argv[3] || 0, [DE, A] = (process.argv[4] || '1-' + NB).split('-').map(Number);   // dernier argument facultatif : niveaux, 1-12 par exemple
if (MODE === 'rien') { } else if (MODE === 'parfait') {
  const Q = []; for (let n = DE - 1; n < Math.min(12, A); n++) { const S = []; for (let i = 0; i < (K || 30); i++) S.push(course(PARFAIT, n, 300 + i * 41, 1)); Q.push([rg(S.map(s => s.tA), 0.1), 1 + rg(S.map(s => s.somme / s.L), 0.9), rg(S.map(s => s.bonus), 0.9), moy(S.map(s => J.score(s) / coef(n)))]); }
  console.log('tp', Q.map(r => r[0].toFixed(1)).join(', ')); console.log('mm', Q.map(r => r[1].toFixed(2)).join(', ')); console.log('bn', Q.map(r => r[2].toFixed(1)).join(', ')); console.log('score', Q.map(r => Math.round(r[3])).join(', '));
} else if (MODE === 'marteleur') {
  for (let n = 0; n < 4; n++) { const L = []; for (const flou of [0, 1]) for (const pas of [0.12, 0.2, 0.3, 0.45, 0.6, 0.8, 1, 1.2, 1.4, 1.53, 1.7]) for (const tenue of [0.25, 0.41, 0.6, 0.8]) { let g = 0, sc = 0; for (let i = 0; i < (K || 40); i++) { const s = marteler(n, 70 + i * 13, pas, flou, tenue); g += s.reussi; sc = Math.max(sc, J.score(s) / coef(n)); } L.push([Math.round(100 * g / (K || 40)), Math.round(sc), (flou ? 'hasard ' : 'fixe ') + pas + ' s, tenue ' + tenue]); } L.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log('niveau', n + 1, L.slice(0, 5).map(x => x[0] + ' % (score au mieux ' + x[1] + ') ' + x[2]).join(' | ')); }
} else if (MODE === 'temps') {
  J.REG.barriere = 200; for (let n = DE - 1; n < A; n++) { const L = []; for (const nom in PROFILS) { const S = []; for (let i = 0; i < (K || 150); i++) S.push(course(PROFILS[nom], n, 900 + i * 37, forme())); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.9].map(u => rg(S.map(s => s.tA), u).toFixed(1)).join(' ') + ' m' + (1 + moy(S.map(s => s.somme / s.L))).toFixed(1) + ' b' + moy(S.map(s => s.bonus)).toFixed(0) + ' f' + moy(S.map(s => s.fautes)).toFixed(1)); } console.log(String(n + 1).padStart(2), J.plan(n).titre.padEnd(32), 'tq', J.plan(n).tq, '|', L.join(' | ')); }
} else if (MODE === 'mesure') {
  // Les temps de K rameurs moyens, adroits et maladroits (la même forme d'un niveau à l'autre), sans barrière horaire ; sert à « regler ».
  J.REG.barriere = 200; const M = {}; for (let n = DE - 1; n < A; n++) { M[n] = {}; for (const nom in PROFILS) { gr = 4242; const F = Array.from({ length: K }, forme); M[n][nom] = F.map((f, i) => Math.round(course(PROFILS[nom], n, 9000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)).tA * 100) / 100); } } console.log(JSON.stringify(M));
} else if (MODE === 'regler') {
  // Déduit les temps à battre des parts de réussite visées parmi ceux qui sont encore en course : maladroit au premier niveau, moyen jusqu'au 7, puis l'adroit peu à peu.
  const MOY = [0, 0.975, 0.85, 0.63, 0.71, 0.65, 0.58, 0.48, 0.45, 0.4], ADR = [1, 1, 1, 1, 1, 1, 1, 0.94, 0.88, 0.82, 0.77, 0.74, 0.73, 0.71, 0.7, 0.69, 0.69, 0.67, 0.65, 0.64, 0.63], POIDS = [0, 0, 0, 0, 0, 0, 0, 0.3, 0.55, 0.8];
  const P = ['1-4', '5-8', '9-12', '13-17', '18-21'].map(r => new Promise(ok => require('child_process').execFile(process.execPath, [__filename, 'mesure', String(K || 200), r], { maxBuffer: 1e8 }, (e, o) => ok(JSON.parse(o)))));
  Promise.all(P).then(L => { const M = Object.assign({}, ...L), res = [], viv = { moyen: null, adroit: null, maladroit: null }; const q = (nom, n, u) => { const T = viv[nom].map(i => M[n][nom][i]); return T.length ? rg(T, Math.min(0.999, u)) : 0; }; for (const k in viv) viv[k] = M[0][k].map((_, i) => i);
    for (let n = 0; n < NB; n++) { let x = n === 0 ? q('maladroit', 0, 0.9) : n < 7 ? q('moyen', n, MOY[n]) : n < 10 ? mel2(q('moyen', n, MOY[n]) || q('adroit', n, ADR[n]), q('adroit', n, ADR[n]), POIDS[n]) : q('adroit', n, ADR[n]); x = Math.round(x * 10) / 10 + 0.1; res.push(x.toFixed(1)); for (const k in viv) viv[k] = viv[k].filter(i => M[n][k][i] <= x); console.log(n + 1, x.toFixed(1), Object.keys(viv).map(k => k + ' ' + Math.round(100 * viv[k].length / M[0][k].length) + ' %').join(', ')); }
    console.log('tq=' + res.slice(0, 12).join(',') + ' CIRCUIT=' + res.slice(12).join(',')); });
} else if (MODE === 'inerte') {
  for (let n = 0; n < NB; n++) { const L = []; for (const f of ['rien', 'tenir', 'coller']) { const s = J.creer(n, 5 + n); let pose = false; while (!s.fini && s.t < 400) { if (f !== 'rien' && s.t > s.signal + 0.5 && !pose) { J.appui(s); pose = f === 'tenir' && s.parti; } if (f === 'coller') { s.doigt = 1; if (s.tire && s.pos > 0.95) J.relache(s); } J.unPas(s); s.evt.length = 0; } L.push(f + ' ' + s.t.toFixed(0) + ' s' + (s.reussi ? ' RÉUSSI' : '')); } console.log(n + 1, 'tq', J.plan(n).tq, L.join(' | ')); }
} else {
  const k = +(MODE || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(22).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < k; i++) { const f = forme(); for (let n = 0; n < 40; n++) { if (n < 22) att[n]++; const s = course(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, or: 0, ar: 0, pl: 0, mu: 0 }, q = J.score(s) / coef(n); r.mu += 1 + s.somme / s.L; r.fa = (r.fa || 0) + s.fautes; if (s.reussi) { r.ar += q >= 1875 && q < 2250; r.or += q >= 2250 && q < 2450; r.pl += q >= 2450; } r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += q; } }
    console.log(nom.padEnd(10), 'courses gagnées :', (niv / k).toFixed(1), '| durée de partie :', Math.round(temps / k), 's | score :', Math.round(pts / k), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / k)).join(' '));
    const tot = c => par.reduce((a, r) => a + r[c], 0), g = tot('g'); console.log('           médailles des niveaux réussis : argent', Math.round(100 * tot('ar') / g) + ' %, or', Math.round(100 * tot('or') / g) + ' %, platine', (100 * tot('pl') / g).toFixed(1) + ' % | multiplicateur moyen', (tot('mu') / tot('j')).toFixed(2));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
