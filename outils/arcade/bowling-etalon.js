// Étalon du bowling de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit, lent, marteleurs) jouent de vraies parties de dix manches.
// Ce sont des simulations, pas des mesures : erreur de timing sur les deux curseurs, distraction devant les obstacles, part de préparation du tir.
// Usage : node outils/arcade/bowling-etalon.js [parties par profil, 60 par défaut]             les niveaux s'enchaînent jusqu'à l'échec (un processus par profil)
//         node outils/arcade/bowling-etalon.js isole [parties par niveau, 30 par défaut] [profil]   chaque niveau joué seul : réussite, score sur 300, durée réelle, parties coupées
//         node outils/arcade/bowling-etalon.js marteau [parties, 300 par défaut]    un doigt qui tape à cadence fixe ou au hasard, sur le premier niveau
//         node outils/arcade/bowling-etalon.js montee [parties pour la durée, 12 par défaut]        ce qui grandit de niveau en niveau, score sans faute et avec une ou deux petites erreurs
//         node outils/arcade/bowling-etalon.js medailles [parties par niveau, 60 par défaut]        or et platine par profil
//         node outils/arcade/bowling-etalon.js strike                               chaque piste, à chaque manche, permet le strike : on le cherche et on mesure la marge
//         node outils/arcade/bowling-etalon.js blocage [lancers par niveau, 3000 par défaut]        la boule sort toujours, et vite
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'bowling.js')), { fork } = require('child_process');
const ARG = process.argv.slice(2), MODE = ['isole', 'blocage', 'strike', 'marteau', 'montee', 'medailles'].includes(ARG[0]) ? ARG.shift() : 'parties', QUI = process.env.PROFIL, BUTS = process.env.BUTS ? process.env.BUTS.split(',').map(Number) : null;
const K = +(ARG[0] || { parties: 60, isole: 30, blocage: 3000, marteau: 300, montee: 12, medailles: 60 }[MODE]), PLEIN = Array(10).fill(true), NIV = 14;
// DOIGT=0.08 : retard constant de l'écran et du doigt, en secondes ; le jeu en rend J.RETARD (AIDE=0 : sans cette aide).
const LAT = process.env.DOIGT ? +process.env.DOIGT - (process.env.AIDE === '0' ? 0 : J.RETARD) : 0;
let g = 7; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // mulberry32
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7, but = p => BUTS && BUTS[p.n] || p.but;
const rouler = (p, m, d, x, a, e, t0, pas, obs) => { const s = J.creerLancer(p, m, d, x, a, e, t0), dt = 1 / (pas || 120); if (obs) s.obs = obs; let n = 0; while (!s.fini && n++ < 7000) J.pasLancer(s, dt); return s; };
const MOBILES = { porte: 1, chariot: 1, seringue: 1 }, fixe = o => !MOBILES[o.t] && !o.orb && !o.amp && !o.per;
// Préparation d'un tir : le joueur appliqué essaie de tête quelques positions, angles et effets sur les seuls obstacles fixes ; le distrait vise le couloir libre le plus évident.
const cache = {};
function preparer(p, m, d, soin) {
  const cle = p.n + '/' + m + '/' + d.map(Number).join(''), obs = p.manches[m].filter(fixe);
  let L = cache[cle];
  if (!L) { L = []; const R = J.PLACES.filter((q, i) => d[i]), cx = R.reduce((s, q) => s + q.x, 0) / R.length; for (const e of [0, -1, 1]) for (const a of p.manches[m].length || p.pente ? [0, -.45, .45] : [0]) for (let x = 90; x <= 270; x += 12) { if (Math.abs(x - cx) > 100) continue; const s = rouler(p, m, d, x, a * p.ampA, e, 0, 90, obs); L.push({ x, a, e, n: J.tombes(s), dx: Math.abs(x - cx) }); } cache[cle] = L; }
  const top = Math.max(...L.map(v => v.n)), simple = alea() > soin, B = simple ? L.filter(v => !v.e && v.n >= Math.min(top, 1 + top * .4)) : L.filter(v => v.n >= top - .5), C = B.length ? B : L.filter(v => v.n === top);
  if (!simple) { const s = v => L.filter(w => w.e === v.e && w.a === v.a && Math.abs(w.x - v.x) < 13).reduce((q, w) => q + w.n, 0); return C.sort((a, b) => s(b) - s(a))[0]; }   // le tir le plus tolérant
  return C.sort((a, b) => Math.abs(a.a) - Math.abs(b.a) || a.dx - b.dx)[Math.floor(alea() * Math.min(3, C.length))];
}
function niveau(n, [sig, ignore, reac, soin], jeu) {
  const p = J.plan(n), feuille = [], hj = jeu || alea; let h = 0, score = 0, vise = 0, duree = 0, vis = 0, coupe = false, lancers = 0, perdus = 0;
  for (let m = 0; m < 10 && !coupe; m++) {
    const f = feuille[m] = []; let d = PLEIN.slice();
    while (!J.mancheFinie(f, m)) {
      if (J.lotNeuf(f)) d = PLEIN.slice();
      const v = preparer(p, m, d, soin), w = 2.5 * p.vif, wa = 3.6 * p.vif, u = Math.asin(Math.max(-1, Math.min(1, (v.x - 180) / p.ampX))); let tp = 1e9; const f0 = hj() * 6.2832, fa = hj() * 6.2832;   // les deux curseurs partent d'une phase tirée au sort
      for (let k = 0; k < 9; k++) for (const b of [u - f0, Math.PI - u - f0]) { const z = (b + k * 2 * Math.PI) / w; if (z >= reac && z < tp) tp = z; }
      tp = Math.max(.05, tp + gauss() * sig); const x = 180 + Math.sin((tp + LAT) * w + f0) * p.ampX, regarde = alea() >= ignore, ua = Math.asin(v.a); let ta = 0;
      const essais = []; for (let k = 0; k < 14; k++) for (const b of [ua - fa, Math.PI - ua - fa]) { const z = (b + k * 2 * Math.PI) / wa; if (z >= reac) essais.push(z); } essais.sort((a, b) => a - b);
      ta = essais[0]; if (regarde && p.manches[m].some(o => !fixe(o))) for (const z of essais.slice(0, 16)) { const s = rouler(p, m, d, x, v.a * p.ampA, v.e, h + tp + z + gauss() * sig * .5, 60); if (J.tombes(s)) { ta = z; break; } }   // il attend que la voie se libère
      ta = Math.max(.05, ta + gauss() * sig); vise += tp + ta; duree += tp + ta; h += tp + ta; if (vise > p.temps) { coupe = true; break; }
      const s = rouler(p, m, d, x, Math.sin((ta + LAT) * wa + fa) * p.ampA, v.e, h); h = s.ts; duree += s.t; lancers++; if (!J.tombes(s)) perdus++;
      f.push(J.tombes(s)); vis += (s.vise || 0) * J.tombes(s); score = J.scorer(Object.assign({}, p, { but: but(p) }), score, J.total(feuille), J.tombes(s), vis); s.quilles.forEach((q, j) => { if (q.la && q.tombee) d[j] = false; });
    }
  }
  const pts = J.total(feuille); return { reussi: pts >= but(p), pts, score, duree: duree + 1, coupe, lancers, perdus, strikes: feuille.reduce((s, f, i) => s + J.marques(f, i === 9).filter(v => v === 'X').length, 0) };
}
const PROFILS = { maladroit: [.17, .45, .9, .1], moyen: [.09, .15, .6, .5], adroit: [.035, 0, .4, 1], expert: [.025, 0, .35, 1], lent: [.17, .45, 2.7, .1] };
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
// Ici la graine ne règle que ce que le jeu tire : la phase des deux curseurs et l'heure de départ des obstacles.
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, PROFILS_E = { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: [.025, 0, .35, 1] };
module.exports = { J, niveau, PROFILS, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const k = f || Math.max(.6, 1 + gauss() * .18), r = niveau(n, [p[0] * k, p[1], p[2], p[3]], mulberry(graine)); return { score: r.score, reussi: r.reussi, t: r.duree }; } } };
if (require.main !== module) return;
function parties(nom) {
  const E = Array(NIV).fill(0), R = Array(NIV).fill(0); let dur = 0, score = 0, niv = 0; const at = { 3: 0, 5: 0, 8: 0 };
  for (let i = 0; i < K; i++) { let n = 0; for (; n < 30; n++) { const r = niveau(n, PROFILS[nom]); dur += r.duree + 6; score += r.score; if (n < NIV) { E[n]++; if (r.reussi) R[n]++; } if (!r.reussi) break; } niv += n + 1; for (const k in at) if (n + 1 >= k) at[k]++; }
  console.log(nom.padEnd(10), '| niveaux joués', (niv / K).toFixed(1), '| partie', (dur / K / 60).toFixed(1) + ' min | score moyen', Math.round(score / K), '| atteint le 3, le 5, le 8 (%) :', Object.values(at).map(v => Math.round(100 * v / K)).join(' '), '\n     réussite par niveau (%) :', R.map((v, i) => E[i] ? Math.round(100 * v / E[i]) : '.').join(' '));
}
function isole(nom) {
  for (let n = +(process.env.N0 || 0); n < +(process.env.N1 || NIV); n++) {
    const T = Array.from({ length: K }, () => niveau(n, PROFILS[nom])), moy = f => T.reduce((s, r) => s + f(r), 0) / K, P = T.map(r => r.pts).sort((a, b) => a - b), q = u => P[Math.floor(u * (K - 1))];
    console.log(nom.padEnd(10), 'niveau', String(n + 1).padStart(2), J.plan(n).long + ' m', '| réussite', String(Math.round(100 * moy(r => r.reussi))).padStart(3), '% | sur 300 :', q(.1), q(.25), q(.5), q(.75), q(.9), '| score / coef', (moy(r => Math.min(3, r.score / 1000 / (1 + n / 2)))).toFixed(2), '| strikes', moy(r => r.strikes).toFixed(1), '| lancers perdus', Math.round(100 * moy(r => r.perdus / r.lancers)) + ' % | durée', Math.round(moy(r => r.duree)) + ' s, la plus longue', Math.round(Math.max(...T.map(r => r.duree))), '| coupées', (100 * moy(r => r.coupe)).toFixed(1) + ' %');
  }
}
// Le marteleur : cadence fixe (dix cadences) ou hasard, sans regarder. Un toucher fixe la position, le suivant l'angle.
function marteau() {
  let R = 0, N = 0, pire = 0, haut = 0, plus = 0; const L = [];
  for (const c of [.08, .15, .25, .4, .55, .7, .9, 1.2, 1.7, 2.3, 0, -1]) {
    let r = 0; const D = c > 0 ? Math.ceil(K / 10) : K;
    for (let i = 0; i < D; i++) {
      const p = J.plan(0), F = []; let h = alea() * 9, sc = 0, vis = 0; const tap = () => c > 0 ? c + (alea() - .5) * .03 : c ? .05 + alea() * 1.5 : .05 + alea() * .4;
      for (let m = 0; m < 10; m++) { const f = F[m] = []; let d = PLEIN.slice(); while (!J.mancheFinie(f, m)) { if (J.lotNeuf(f)) d = PLEIN.slice(); const a = tap() * 2.5 + alea() * 6.2832, b = tap() * 3.6 + alea() * 6.2832, s = rouler(p, m, d, 180 + Math.sin(a) * p.ampX, Math.sin(b) * p.ampA, 0, h); h = s.ts; f.push(J.tombes(s)); vis += (s.vise || 0) * J.tombes(s); sc = J.scorer(p, sc, J.total(F), J.tombes(s), vis); s.quilles.forEach((q, j) => { if (q.la && q.tombee) d[j] = false; }); } }
      const pts = J.total(F); if (pts >= but(p)) r++; haut = Math.max(haut, sc); if (sc > 1200) plus++; L.push(pts);
    }
    const t = r / D; pire = Math.max(pire, t); R += r; N += D; console.log('  ', c > 0 ? 'cadence ' + c + ' s' : c ? 'au hasard, lent' : 'au hasard, vite', ':', Math.round(100 * t) + ' % de premiers niveaux réussis');
  }
  L.sort((a, b) => a - b); console.log('Marteleurs :', N, 'parties,', (100 * R / N).toFixed(1), '% réussies, pire cadence', Math.round(100 * pire), '% | points sur 300, médiane', L[N >> 1], '| neuf fois sur dix sous', L[Math.floor(N * .9)], '| meilleur score', haut, '| au-dessus de 1 200 :', (100 * plus / N).toFixed(1) + ' %');
}
// Chaque manche de chaque piste : le strike existe, et avec quelle marge (part des lancers sensés qui le donnent, départ choisi au bon moment).
function strike() {
  let pire = 1, manque = 0;
  for (let n = 0; n < NIV; n++) {
    const p = J.plan(n), M = [];
    for (let m = 0; m < 10; m++) { let ok = 0, tot = 0; for (let t0 = 0; t0 < 12; t0 += 1.03) for (const e of [0, -1, 1]) for (const a of [-.4, 0, .4]) for (let x = 90; x <= 270; x += 9) { tot++; if (J.tombes(rouler(p, m, PLEIN, x, a * p.ampA, e, t0, 120)) === 10) ok++; } M.push(ok / tot); pire = Math.min(pire, ok / tot); if (!ok) manque++; }
    console.log('niveau', String(n + 1).padStart(2), p.long + ' m', '| lancers qui font strike, manche par manche (%) :', M.map(v => (100 * v).toFixed(1)).join(' '));
  }
  console.log('Strike :', manque, 'manche impossible sur', NIV * 10, '| manche la plus serrée', (100 * pire).toFixed(1), '%'); process.exit(manque ? 1 : 0);
}
// La boule ne reste jamais bloquée : lancers au hasard, à toute position, angle, effet, manche et état du lot.
function blocage() {
  let pire = 0, tot = 0, aides = 0, trop = 0, pireB = 0;
  for (let n = +(process.env.N0 || 0); n < +(process.env.N1 || 26); n++) { const p = J.plan(n); for (let k = 0; k < K; k++) {
    const s = J.creerLancer(p, k % 10, PLEIN.map(() => alea() < .75), 80 + alea() * 200, (alea() * 2 - 1) * p.ampA, [-1, 0, 1][k % 3], alea() * 100); let i = 0, tb = 0;
    while (!s.fini && i++ < 4000) { J.pasLancer(s, 1 / 200); if (!s.boule.sortie) tb = i / 200; if (!Number.isFinite(s.boule.x + s.boule.y)) throw new Error('boule perdue au niveau ' + (n + 1)); }
    tot++; if (s.boule.aide) aides++; if (!s.boule.sortie || s.t >= 12) trop++; pire = Math.max(pire, s.t); pireB = Math.max(pireB, tb);
  } }
  console.log('Blocage :', tot, 'lancers au hasard |', trop, 'boule restée sur la piste |', aides, 'reprises par le souffle de la piste | boule sortie en', pireB.toFixed(1), 's au plus | lancer fini en', pire.toFixed(1), 's au plus');
  process.exit(trop ? 1 : 0);
}
// Pour chaque niveau : ce qui grandit, la durée, le score d'un pilote sans faute (strikes cherchés à l'écran, vrais lancers), puis avec une ou deux petites erreurs (neuf flacons puis un).
function montee() {
  const vus = {}; let ko = 0;
  for (let n = +(process.env.N0 || 0); n < +(process.env.N1 || 10); n++) {
    const p = J.plan(n), types = {}, F = []; let nb = 0, h = 0, rate = 0; for (const M of p.manches) for (const o of M) { nb++; types[o.t] = 1; } for (let i = 0; i < n; i++) for (const M of J.plan(i).manches) for (const o of M) vus[o.t] = 1;
    const cherche = m => { for (let att = 0; att < 6; att += .4) for (const e of [0, 1, -1]) for (const a of [0, -.4, .4]) for (let x = 92; x <= 270; x += 4) { const s = rouler(p, m, PLEIN, x, a * p.ampA, e, h + 1 + att, 240); if (J.tombes(s) === 10) { h = s.ts; return true; } } return false; };
    for (let m = 0; m < 10; m++) { F[m] = []; while (!J.mancheFinie(F[m], m)) { if (cherche(m)) F[m].push(10); else { rate++; F[m].push(0); } } }
    const note = G => { let sc = 0; const L = []; for (let m = 0; m < 10; m++) { L[m] = []; for (const v of G[m]) { L[m].push(v); sc = J.scorer(p, sc, J.total(L), v); } } return Math.round(sc / (1 + n / 2)); }, faute = (...I) => F.map((f, i) => I.includes(i) ? [9, 1] : f), S = [note(F), note(faute(4)), note(faute(3, 7)), note(Array.from({ length: 10 }, (_, i) => i < 9 ? [9, 1] : [9, 1, 9]))];
    const D = Array.from({ length: K }, () => niveau(n, PROFILS.moyen).duree).sort((a, b) => a - b); if (S[0] < 2500 || S[2] < 2250 || rate) ko++;
    console.log(String(n + 1).padStart(2), p.titre.padEnd(27), '| manches 10 | obstacles', String(nb).padStart(2), '| piste', p.long + ' m | curseurs x' + p.vif.toFixed(2), '| neuf :', Object.keys(types).filter(t => !vus[t]).join(', ') || 'mélange', '| but', p.but, '| durée du moyen', Math.round(D[K >> 1]) + ' s | sans faute', S[0], '| un spare', S[1], '| deux', S[2], '| que des spares', S[3]);
  }
  process.exit(ko ? 1 : 0);
}
function medailles(nom) {
  for (let n = 0; n < 10; n++) { const L = Array.from({ length: K }, () => niveau(n, PROFILS[nom])), c = 1 + n / 2, S = L.map(r => r.score / c).sort((a, b) => a - b), pc = f => Math.round(100 * L.filter(f).length / K);
    console.log(nom.padEnd(9), 'niveau', String(n + 1).padStart(2), '| réussi', pc(r => r.reussi), '| médiane', Math.round(S[K >> 1]), '| or et plus', pc(r => r.score >= 2000 * c), '| platine', pc(r => r.score >= 2450 * c), '| 3 000', pc(r => r.score >= 3000 * c)); }
}
if (MODE === 'blocage') blocage(); else if (MODE === 'montee') montee(); else if (MODE === 'strike') strike(); else if (MODE === 'marteau') marteau();
else if (QUI) (MODE === 'isole' ? isole : MODE === 'medailles' ? medailles : parties)(QUI);
else { console.log('Bowling d\'arcade,', K, MODE === 'isole' ? 'parties par niveau et par profil (simulations).' : 'parties par profil (simulations).'); for (const q of ARG[1] ? [ARG[1]] : Object.keys(PROFILS)) fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { PROFIL: q }) }); }
