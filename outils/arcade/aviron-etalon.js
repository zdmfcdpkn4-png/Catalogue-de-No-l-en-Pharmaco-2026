// Étalonnage du huit des spatules (arcade/jeux/aviron.js) par simulation, sans navigateur. Des rameurs simulés, inventés, pas des mesures sur de vrais joueurs.
// Même course pour tous et à chaque essai (rivaux, événement, retours) : seul le rameur varie.
// Usage : node outils/arcade/aviron-etalon.js [parties par profil] [profil]    des parties complètes, jusqu'à la première défaite
//         … montee [courses] [niveaux : 1-4]   les quatre curseurs de chaque niveau, ce qui change, la durée, la course sans faute, avec une puis deux petites erreurs, et quatre profils
//         … regler                 le temps et les points de geste de la course sans faute (tp, pc) à recopier dans COURSES
//         … retard [parties]       les profils avec un écran ou un doigt en retard de 0, 40 et 80 ms, juge recentré puis non
//         … progres [courses]      un joueur moyen dont la précision progresse, au niveau 5
//         … score                  le score du haut : chaque réussite l'augmente, et la somme des « + points » annoncés est le score ; deux essais du même niveau donnent les mêmes rivaux
//         … marteleur [courses]    celui qui tape sans regarder, à cadence fixe ou au hasard
//         … inerte                 celui qui ne fait rien, ou qui tient sans lâcher : la course finit toujours
globalThis.PharmacoSocle = globalThis.PharmacoSocle || { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
if (!PharmacoArcadeNiveaux.aviron) require(process.env.AVIRON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'aviron.js'));
const J = PharmacoArcadeNiveaux.aviron._coeur, NB = 21, borne = (v, a, b) => Math.max(a, Math.min(b, v));
let gr = 11; const alea = () => { let a = gr = (gr + 0x6D2B79F5) | 0; a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// Un rameur : reac (s) au signal ; sig (s) : dispersion de chaque geste ; bevue : part des gestes franchement ratés ; gere : gestion du souffle (0 : ne touche pas à la cadence) ; retard (s) : écran et doigt.
// PARFAIT, la course sans faute : chaque geste dans le vert et près du cran ; LARGE : dans le vert aussi, mais n'importe où ; petites : rangs des coups où il déborde un peu du vert (geste moyen).
const PARFAIT = { reac: 0.22, vert: 0.25, bevue: 0, gere: 1 }, LARGE = { ...PARFAIT, vert: 0.42 };
const PROFILS = { expert: { reac: 0.24, sig: 0.028, bevue: 0.003, gere: 1 }, adroit: { reac: 0.27, sig: 0.05, bevue: 0.012, gere: 0.95 }, moyen: { reac: 0.38, sig: 0.082, bevue: 0.045, gere: 0.55 }, maladroit: { reac: 0.55, sig: 0.125, bevue: 0.1, gere: 0.15 } };
// Mène une course pas à pas : à appeler avant chaque pas du cœur.
function rameur(p, s, forme) {
  const sig = (p.sig || 0) * forme; let avant = '', err = 0, quand = p.reac * (0.8 + alea() * 0.5);
  return () => {
    const a = J.attendu(s); if (a.t + s.coups !== avant) { avant = a.t + s.coups; const f = (a.t === 'lacher' ? J.REG.fen : J.REG.fenP) * s.D; err = p.vert ? borne(gauss() * p.vert, -0.8, 0.8) * f : gauss() * sig + (alea() < p.bevue * forme ? (alea() < 0.5 ? -1 : 1) * (0.2 + alea() * 0.16) : 0); if (p.petites && a.t === 'lacher' && p.petites.includes(s.coups)) err = 1.5 * f; err += p.retard || 0; }
    if (a.t === 'depart') { if (a.dans <= -quand) J.appui(s); } else if (a.dans <= -err && !s.tampon) { if (a.t === 'lacher') J.relache(s); else J.appui(s); }
    // La cadence : l'adroit garde son souffle, puis donne tout à l'enlevage ; le maladroit n'y touche guère.
    if (s.tire && s.pos > 0.5 && !s.T.tambour) { const reste = (s.L - s.d) / 5.2; let v = 1; if (alea() < 0.5) { if (p.gere > 0.9) v = s.air > reste * 3.7 + 22 ? 2 : s.air < 24 ? 0 : 1; else if (p.gere > 0.4) v = s.sprint && s.air > 30 ? 2 : s.air < 18 ? 0 : 1; if (v !== s.cadV) J.cadence(s, Math.sign(v - s.cadV)); } }
  };
}
function course(p, n, forme, retards) { const s = J.creer(n, false, retards), r = rameur(p, s, forme || 1); while (!s.fini && s.t < 400) { r(); J.unPas(s); s.evt.length = 0; } return s; }
function marteler(n, pas, flou, tenue) { const s = J.creer(n); let pro = 1.5 + alea() * 0.5, lever = -1; while (!s.fini && s.t < 400) { if (lever > 0 && s.t >= lever) { J.relache(s); lever = -1; } if (s.t >= pro) { J.appui(s); const u = flou ? 0.5 + alea() : 1; lever = s.t + pas * u * tenue; pro = s.t + pas * u; } J.unPas(s); s.evt.length = 0; } return s; }
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), coef = n => 1 + n / 2, moy = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), rg = (L, u) => L.slice().sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(u * L.length))], med = L => L.length ? Math.round(rg(L, 0.5)) : '-', pc = (a, b) => Math.round(100 * a / Math.max(1, b));
const lot = (p, n, k) => Array.from({ length: k }, () => course(p, n, p.sig ? forme() : 1));
if (require.main !== module) module.exports = { PARFAIT, LARGE, PROFILS, rameur, semer: x => { gr = x; } };
const MODE = require.main !== module ? 'rien' : process.argv[2], K = +process.argv[3] || 0;
if (MODE === 'rien') { } else if (MODE === 'regler') {
  for (let n = 0; n < 12; n++) { const S = lot(PARFAIT, n, K || 21); console.log(String(n + 1).padStart(2), 'tp', rg(S.map(s => s.tA), 0.5).toFixed(1), 'pc', Math.round(rg(S.map(s => s.unites), 0.5)), '| temps à battre', J.plan(n).tq, '| coups', med(S.map(s => s.coups)), '| souffle à l\'arrivée', med(S.map(s => s.air))); }
} else if (MODE === 'montee') {
  const k = K || 160, [de, a] = (process.argv[4] || '1-12').split('-').map(Number), cle = q => [q.riv, q.k, q.force, q.nerf].join('/'); let mal = 0; console.log('Une course isolée par ligne ; scores ramenés au niveau 1 (or : 2 250). Profils : part de réussite, puis score médian des réussites.');
  for (let n = de - 1; n < a; n++) {
    const T = J.plan(n), av = n ? J.plan(n - 1) : null, ch = av ? [T.L !== av.L && 'distance', T.vert !== av.vert && 'vert', T.vit !== av.vit && 'curseur', cle(T) !== cle(av) && 'rivaux'].filter(Boolean) : []; if (av && (!ch.length || ch.length > 2)) mal++;
    const co = p => { const S = lot(p, n, 30); return [S, S.map(s => J.score(s) / coef(n))]; }, [S0, Q0] = co(PARFAIT), c = Math.round(rg(S0.map(s => s.coups), 0.5)), Q1 = co({ ...PARFAIT, petites: [Math.round(c * 0.5)] })[1], Q2 = co({ ...PARFAIT, petites: [Math.round(c * 0.35), Math.round(c * 0.7)] })[1];
    const pr = Object.keys(PROFILS).reverse().map(q => { const S = lot(PROFILS[q], n, k), G = S.filter(s => s.reussi); return q + ' ' + pc(G.length, k) + ' % ' + med(G.map(s => J.score(s) / coef(n))); });
    console.log(String(n + 1).padStart(2), T.titre.padEnd(31), String(T.L).padStart(3) + ' m | vert ' + T.vert.toFixed(2) + ' | curseur ' + T.vit.toFixed(2) + ' (± ' + Math.round(J.REG.fen * T.D * 1000) + ' ms) | ' + T.riv + ' rivaux, viser ' + T.k + ', force ' + T.force.toFixed(2) + ', caractère ' + T.nerf, '| change :', ch.join(' + ') || '-', '|', T.ev ? T.ev.mot : T.tambour ? 'tambour' : T.sprint ? 'enlevage long' : 'aucun évènement');
    console.log('   durée', Math.round(rg(S0.map(s => s.tA), 0.5)) + ' s, ' + c + ' coups | sans faute', Math.round(Math.min(...Q0)) + ' à ' + Math.round(Math.max(...Q0)) + ' (dans le vert sans viser ' + med(co(LARGE)[1]) + '), une petite erreur', med(Q1) + ' (au plus ' + Math.round(Math.max(...Q1)) + '), deux', med(Q2) + ' (au moins ' + Math.round(Math.min(...Q2)) + ')', '|', pr.join(' | '));
  } console.log(mal ? mal + ' niveau(x) où ne bougent pas un ou deux curseurs' : 'Un ou deux curseurs bougent à chaque niveau.');
} else if (MODE === 'retard') {
  const cal = J.REG.cal.slice(); for (const on of [1, 0]) { J.REG.cal = on ? cal : [24, 6, 0, 0]; for (const q of ['adroit', 'moyen', 'maladroit']) console.log(on ? 'juge recentré' : 'juge fixe   ', q.padEnd(9), [0, 0.04, 0.08].map(ret => { gr = 77; let niv = 0; const m = K || 80; for (let i = 0; i < m; i++) { const f = forme(), R = []; for (let n = 0; n < 30; n++) { if (!course({ ...PROFILS[q], retard: ret }, n, f * (0.9 + alea() * 0.2), R).reussi) break; niv++; } } return ret * 1000 + ' ms : ' + (niv / m).toFixed(1) + ' courses'; }).join(' | ')); }
} else if (MODE === 'progres') {
  for (const u of [1.2, 1, 0.85, 0.7, 0.55, 0.4]) { const p = { ...PROFILS.moyen, sig: PROFILS.moyen.sig * u, bevue: PROFILS.moyen.bevue * u }, S = Array.from({ length: K || 200 }, () => course(p, 4, 1)), Q = S.map(s => J.score(s) / 3); console.log('dispersion', Math.round(p.sig * 1000), 'ms : niveau 5 réussi', pc(S.filter(s => s.reussi).length, S.length) + ' %, score médian', med(Q), ', du 1er au 3e quart', Math.round(rg(Q, 0.25)) + ' à ' + Math.round(rg(Q, 0.75)) + ', scores différents', new Set(S.map(s => s.pts)).size); }
} else if (MODE === 'score') {
  let ko = 0, co = 0; for (let n = 0; n < NB; n++) for (const q in PROFILS) for (let i = 0; i < (K || 6); i++) { const s = J.creer(n), r = rameur(PROFILS[q], s, 1); let som = 0, der = 0; while (!s.fini && s.t < 400) { r(); J.unPas(s); const bien = s.evt.filter(e => e.t === 'parfait' || (e.t === 'correct' && s.coups > 1)).length, p = s.evt.filter(e => e.t === 'points'); for (const e of p) { som += e.p; if (e.p < 10 || e.p % 10) ko++; } co += bien; if (bien && s.pts <= der) ko++; if (s.pts < der || som !== s.pts || (!s.fini && s.pts > 990 * coef(n)) || s.pts > 3000 * coef(n) || (s.reussi && s.pts < 1000 * coef(n))) ko++; der = s.pts; s.evt.length = 0; } }
  const T = n => J.creer(n).riv.map(r => r.nom + r.T.toFixed(4) + r.c).join(), meme = Array.from({ length: NB }, (_, n) => T(n) === T(n)).every(Boolean); console.log(co, 'réussites suivies,', ko, 'défaut(s) ; mêmes rivaux à chaque essai :', meme); process.exit(ko || !meme ? 1 : 0);
} else if (MODE === 'marteleur') {
  for (const n of process.argv[4] ? [process.argv[4] - 1] : [0, 1, 2, 3]) { const L = []; for (const flou of [0, 1]) for (const pas of [0.12, 0.2, 0.3, 0.45, 0.6, 0.8, 1, 1.2, 1.4, 1.53, 1.7]) for (const tenue of [0.25, 0.41, 0.6, 0.8]) { let g = 0, sc = 0; for (let i = 0; i < (K || 40); i++) { const s = marteler(n, pas, flou, tenue); g += s.reussi; sc = Math.max(sc, J.score(s) / coef(n)); } L.push([Math.round(100 * g / (K || 40)), Math.round(sc), (flou ? 'hasard ' : 'fixe ') + pas + ' s, tenue ' + tenue]); } L.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log('niveau', n + 1, L.slice(0, 4).map(x => x[0] + ' % (score au mieux ' + x[1] + ') ' + x[2]).join(' | '), '| meilleur score', Math.max(...L.map(x => x[1]))); }
} else if (MODE === 'inerte') {
  for (let n = 0; n < NB; n++) { const L = []; for (const f of ['rien', 'tenir', 'coller']) { const s = J.creer(n); let pose = false; while (!s.fini && s.t < 400) { if (f !== 'rien' && s.t > s.signal + 0.5 && !pose) { J.appui(s); pose = f === 'tenir' && s.parti; } if (f === 'coller' && s.tire && s.pos > 0.95) J.relache(s); J.unPas(s); s.evt.length = 0; } L.push(f + ' ' + s.t.toFixed(0) + ' s' + (s.reussi ? ' RÉUSSI' : '')); } console.log(n + 1, 'à battre', J.plan(n).tq, L.join(' | ')); }
} else {
  const k = +(MODE || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(22).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < k; i++) { const f = forme(), R = []; for (let n = 0; n < 40; n++) { if (n < 22) att[n]++; const s = course(PROFILS[nom], n, f * (0.9 + alea() * 0.2), R), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [], or: 0, ar: 0, pl: 0, mu: 0 }, q = J.score(s) / coef(n); r.mu += 1 + s.somme / s.L; if (s.reussi) { r.ar += q >= 1875 && q < 2250; r.or += q >= 2250 && q < 2450; r.pl += q >= 2450; r.sc.push(q); } r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; } }
    console.log(nom.padEnd(10), 'courses gagnées :', (niv / k).toFixed(1), '| durée de partie :', Math.round(temps / k), 's | score :', Math.round(pts / k), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / k)).join(' '));
    const tot = c => par.reduce((a, r) => a + r[c], 0), g = tot('g'); console.log('           médailles des niveaux réussis : argent', pc(tot('ar'), g) + ' %, or', pc(tot('or'), g) + ' %, platine', (100 * tot('pl') / Math.max(1, g)).toFixed(1) + ' % | multiplicateur moyen', (tot('mu') / tot('j')).toFixed(2));
    console.log('           par niveau (réussite, durée, score médian ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${pc(r.g, r.j)}% ${Math.round(r.t / r.j)}s ${med(r.sc)}`).join(' | '));
  }
}
