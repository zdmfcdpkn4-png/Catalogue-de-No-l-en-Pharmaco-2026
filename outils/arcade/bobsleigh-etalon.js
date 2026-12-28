// Étalonnage du bobsleigh (arcade/jeux/bobsleigh.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/bobsleigh-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/bobsleigh-etalon.js niveaux [essais]    chaque niveau joué seul par chaque profil : réussite, score, temps, frottements
//         node outils/arcade/bobsleigh-etalon.js triche [parties]    martèlement, cadence fixe, doigt au hasard, doigt tenu, rien du tout
//         node outils/arcade/bobsleigh-etalon.js montee [essais] [niveaux : 1,2,3]   ce qui grandit d'un niveau à l'autre, la descente sans faute, avec une puis deux erreurs, quatre profils
//         node outils/arcade/bobsleigh-etalon.js reel [descentes] [niveaux : 1,2]   pouce réel, débutant réel, petites touches : réussite, médiane des réussites et des descentes manquées, quatrième étoile
//         node outils/arcade/bobsleigh-etalon.js score [parties]     chaque « + points » annoncé est exactement ce que gagne le score du haut
//         node outils/arcade/bobsleigh-etalon.js retard [ms]         un doigt toujours en retard : avec et sans recentrage de la poussée
//         node outils/arcade/bobsleigh-etalon.js passage             un pilote parfait réussit chaque niveau sans frotter (30 niveaux)
//         node outils/arcade/bobsleigh-etalon.js bloque [parties]    commandes au hasard : rien ne se fige, rien ne sort du couloir
require(require('path').join(__dirname, '..', '..', 'arcade', 'socle.js'));
require(process.env.BOB || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'bobsleigh.js'));
const J = PharmacoArcadeNiveaux.bobsleigh._coeur, { lire, DEMI } = J, borne = (v, a, b) => Math.max(a, Math.min(b, v));
let g = 11; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur. temps : erreur d'instant à la poussée (s) ; ecart : erreur de placement (m), qui dérive lentement ; retard : temps de réaction (s) ;
// vue : avance du regard (s) ; force : part de la force du virage qu'il compense ; main : vitesse du doigt (braquages complets par seconde) ; oubli : poussées manquées.
const PROFILS = {
  adroit: { temps: 0.045, ecart: 0.25, retard: 0.1, vue: 0.3, force: 0.82, main: 9, oubli: 0.01 },
  moyen: { temps: 0.075, ecart: 0.38, retard: 0.16, vue: 0.29, force: 0.66, main: 6.5, oubli: 0.04 },
  maladroit: { temps: 0.11, ecart: 0.46, retard: 0.21, vue: 0.27, force: 0.5, main: 5, oubli: 0.1 },
  // Débutant réel : une demi-seconde de réaction, un virage sur trois mal pris (il vise à 1,3 m de la ligne), un appui sur six oublié.
  debutant: { temps: 0.15, ecart: 0.5, retard: 0.5, vue: 0.27, force: 0.5, main: 5, oubli: 0.17, travers: 1 / 3 },
  // Pouce réel : celui d'etoiles.js (le maladroit, main une fois et quart moins sûre, 80 ms de plus).
  pouce: { temps: 0.1375, ecart: 0.575, retard: 0.29, vue: 0.27, force: 0.5, main: 5, oubli: 0.125 },
  // Petites touches : il braque franchement du bon côté du virage 0,35 s, relâche 0,35 s, et recommence. Il ne doit jamais rester sans virage doré au niveau 1.
  touches: { temps: 0.075, ecart: 0.38, retard: 0.16, vue: 0.29, force: 0.66, main: 30, oubli: 0.04, touche: 0.35 },
  parfait: { temps: 0, ecart: 0, retard: 0, vue: 0.24, force: 1, main: 60, oubli: 0 },
};
function partie(p, n, graine, forme, suivi, elan, piste) {   // piste : graine du jeu quand elle diffère de celle du joueur
  const s = J.creer(n, piste || J.graine(n), elan, p.memoire), file = []; let ivT = -1, mal = 0, prochain = 0, e1 = 0, e2 = 0, ib = -1, visee = 0, i = -1, k = 0; J.partir(s);
  while (!s.fini && s.t < 400) {
    if (s.i !== i) { i = s.i; ib = -1; file.length = 0; }
    if (s.phase === 'pousse' && s.bt[s.ib]) { if (ib !== s.ib) { ib = s.ib; visee = alea() < p.oubli * forme ? 1e9 : s.bt[ib].t + (p.decale || 0) + gauss() * p.temps * forme; } if (s.tp >= visee) { visee = 1e9; J.appuyer(s, 0); } }
    if (s.phase === 'glisse' && s.tampon === 0 && (s.P.L - s.d) / s.v < 0.02 + p.temps * 0.8 * (graine % 3 - 1)) J.appuyer(s, 0);
    if (s.t >= prochain) {
      prochain = s.t + 1 / 60; const dt = 1 / 60; e1 += (-e1 * 1.5) * dt + gauss() * p.ecart * forme * Math.sqrt(2 * 1.5 * dt); if (p.travers && s.iv !== ivT) { ivT = s.iv; mal = alea() < p.travers ? (alea() < 0.5 ? -1.3 : 1.3) : 0; } e2 = e1 + mal;
      file.push([s.t + p.retard * forme, s.q, s.vq, s.d]); let o = null; while (file.length && file[0][0] <= s.t) o = file.shift(); if (o) k = o;
      if (k) { const P = s.P, d = s.d + s.v * p.vue, but = lire(P.or, d) + e2, pas = (lire(P.or, d + 2) - lire(P.or, d - 2)) / 4 * s.v, a = J.angle(k[1]), f = -s.v * s.v * lire(P.k, s.d + s.v * 0.1) * Math.cos(a) - 9.81 * Math.sin(a);
        const cmd = borne((6 * (but - k[1] - k[2] * p.vue * 0.5) + 3.2 * (pas - k[2]) - f * 0.92 * p.force) / P.E.A, -1, 1), l = p.main * dt; s.cmd += borne((p.touche && s.t % (2 * p.touche) >= p.touche ? 0 : cmd) - s.cmd, -l, l); }
    }
    J.pas(s, 1 / 120); if (suivi) suivi(s); s.evt.length = 0;
  }
  return s;
}
// Une descente menée par le pilote soigneux du jeu. erreurs : parts du parcours où il braque à contresens un tiers de seconde ; manque : numéro d'une poussée oubliée.
function juste(n, erreurs, manque) {
  const s = J.creer(n, J.graine(n)), E = (erreurs || []).slice(), L = s.T.ms.reduce((a, M) => a + J.piste(M).L, 0); let fait = 0, i = 0, faux = 0, cote = 1; J.partir(s);
  while (!s.fini && s.t < 400) { const b = s.bt[s.ib]; if (s.i !== i) { fait += J.piste(s.T.ms[i]).L; i = s.i; }
    if (s.phase === 'pousse' && b && s.tp >= b.t && !(manque === s.ib && s.i === 0)) J.appuyer(s, 0);
    if (s.phase === 'glisse') { if (E.length && (fait + s.d) / L > E[0]) { E.shift(); faux = 0.33; cote = Math.sign(s.q) || 1; } s.cmd = faux > 0 ? cote : J.piloter(s.P, s, s.P.or, s.guide.av); faux -= 1 / 120; if (s.tampon === 0 && (s.P.L - s.d) / s.v < 0.02) J.appuyer(s, 0); }
    J.pas(s, 1 / 120); s.evt.length = 0; } return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.16), MODE = process.argv[2], pc = (a, b) => (100 * a / b).toFixed(0) + '%';
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { temps: 0.032, ecart: 0.18, retard: 0.085, vue: 0.3, force: 0.88, main: 10, oubli: 0.005 };
module.exports = { J, PROFILS, partie, juste, forme, equite: { PROFILS: { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = partie(p, n, sel, f || forme(), null, false, graine); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const TRICHES = ['doigt au hasard et appuis serrés', 'cadence fixe rapide, sans piloter', 'cadence fixe d\'une demi-seconde', 'clavier au hasard', 'ne touche à rien', 'poussée juste, sans piloter', 'marteler et tenir à droite', 'clavier, coups brefs au hasard', 'doigt, glissades brèves au hasard'];
function triche(m, n, graine) {
  const s = J.creer(n, graine); J.partir(s); let q = 0, r = 0, but = 0, ph = alea() * 0.5;
  while (!s.fini && s.t < 400) {
    if (s.t >= q && m !== 4 && m !== 5) { q = s.t + (m === 0 ? 0.1 + alea() * 0.12 : m === 1 ? 0.125 : m === 2 ? 0.5 : m === 3 ? 0.08 + alea() * 0.3 : m === 7 ? 0.11 * (1 + Math.floor(alea() * 5)) : m === 8 ? 0.11 : 0.1) + (q ? 0 : ph); J.appuyer(s, 0); }
    if (m === 5 && s.phase === 'pousse' && s.bt[s.ib] && s.tp >= s.bt[s.ib].t) J.appuyer(s, 0);
    if (s.t >= r) { r = s.t + (m === 7 ? 0.11 : m === 8 ? (s.pose ? 0.03 : 0.08) : 0.12 + alea() * 0.3); but = m === 0 ? alea() * 2 - 1 : m === 3 ? Math.floor(alea() * 3) - 1 : m === 7 ? (Math.floor(alea() * 3) - 1) * 0.4 : m === 8 ? (s.pose = !s.pose) ? borne((alea() * 2 - 1) * 1.36, -1, 1) : 0 : m === 6 ? 1 : 0; } s.cmd = but;
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
if (MODE === 'montee') {
  const K = +(process.argv[3] || 24), N = (process.argv[4] || '1,2,3,4,5,6,7,8,9,10').split(',').map(x => x - 1), q = s => J.score(s) / s.coef, f0 = x => String(Math.round(x)), tous = Object.assign({}, PROFILS, { expert: EXPERT });
  for (const n of N) { const T = J.tour(n), P = T.ms.map(M => J.piste(M)), som = f => P.reduce((a, x) => a + f(x), 0), u = juste(n), M = T.ms;
    console.log(String(n + 1).padStart(2), T.titre, '|', f0(som(x => x.L)) + ' m,', f0(u.tot) + ' s,', u.stats.pointe + ' km/h |', som(x => x.vir.length) + ' virages' + (M.length > 1 ? ', ' + M.length + ' descentes' : '') + (som(x => x.fl.length) ? ', ' + som(x => x.fl.length) + ' flaques' : '') + (som(x => x.ra.length) ? ', ' + som(x => x.ra.length) + ' radars' : '') + (M.some(m => m.se) ? ', 6 secteurs' : '') + (M.some(m => m.tampon) ? ', tampon' : '') + (T.riv ? ', 4 rivaux' : ''), '|', T.objectif);
    const une = [juste(n, [0.3]), juste(n, [0.62]), juste(n, [], 3)], deux = [juste(n, [0.3, 0.7]), juste(n, [0.5], 2)], d = L => L.map(s => (s.reussi ? '' : 'manqué ') + f0(q(s))).join(' '), R = [];
    for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { const X = []; for (let i = 0; i < K; i++) { const s = partie(tous[nom], n, 40 + i * 17, forme()); X.push(s.reussi ? q(s) : 0); } const o = X.filter(x => x > 0); R.push(nom + ' ' + pc(o.length, K) + ' ' + (o.length ? f0(o.reduce((a, b) => a + b, 0) / o.length) : '-') + ' (' + f0(100 * o.filter(x => x >= 2250).length / K) + '/' + f0(100 * o.filter(x => x >= 2450).length / K) + ')'); }
    console.log('    sans faute', f0(q(u)) + (u.reussi && !J.fautes(u) ? '' : ' KO'), '| une erreur', d(une), '| deux', d(deux), '|', R.join(' | ')); }
} else if (MODE === 'reel') {
  const K = +(process.argv[3] || 100), N = (process.argv[4] || '1,2,3,4,5,6,7,8,9,10').split(',').map(x => x - 1), md = L => L.length ? Math.round(L.sort((a, b) => a - b)[L.length >> 1]) : '-';
  for (const n of N) { const R = []; for (const nom of ['pouce', 'debutant', 'touches', 'moyen', 'adroit', 'expert']) { const O = [], M = []; let l = 0, ch = 0; for (let i = 0; i < K; i++) { const s = partie(nom === 'expert' ? EXPERT : PROFILS[nom], n, 40 + i * 17, forme()); (s.reussi ? O : M).push(J.score(s) / s.coef); l += s.eu.l / K; ch += s.chutes / K; } R.push(nom + ' ' + pc(O.length, K) + ' ' + md(O) + (M.length ? ' manqué ' + md(M) : '') + ' (4e ' + pc(O.filter(x => x >= 2450).length, K) + ') dorés ' + l.toFixed(1) + ' ch ' + ch.toFixed(1)); } const u = juste(n); console.log(String(n + 1).padStart(2), J.tour(n).objectif, '\n    sans faute', Math.round(J.score(u) / u.coef), u.reussi ? '' : 'KO', '|', R.join(' | ')); }
} else if (MODE === 'score') {
  const K = +(process.argv[3] || 60); let gains = 0, ko = 0, apres = 0; for (let i = 0; i < K; i++) { const n = i % 14, p = [PROFILS.adroit, PROFILS.moyen, PROFILS.maladroit][i % 3], h = [0]; let vu = 0; const s = partie(p, n, 300 + i, 1, s => { const g = s.evt.filter(e => e[0] === 'points').reduce((a, e) => a + (gains++, e[1]), 0), fin = s.fini ? s.gains.reduce((a, x) => a + x[1], 0) : 0; if (J.score(s) - vu !== g + fin) ko++; if (!s.fini && !s.acquis && J.score(s) >= 1000 * s.coef) ko++; vu = J.score(s); }); if (s.reussi ? J.score(s) < 1000 * s.coef : J.score(s) >= 1000 * s.coef) ko++; if (J.score(s) > 3000 * s.coef || J.score(s) % 10) ko++; } console.log(K + ' descentes, ' + gains + ' gains annoncés, ' + ko + ' écart(s)'); process.exit(ko ? 1 : 0);
} else if (MODE === 'retard') {
  const ms = +(process.argv[3] || 80) / 1000; for (const nom of ['maladroit', 'moyen', 'adroit']) for (const avec of [false, true]) { let q = 0, r = 0, sc = 0; const K = 40; for (let i = 0; i < K; i++) { const mem = []; for (let n = 0; n < 3; n++) { const s = partie(Object.assign({}, PROFILS[nom], { decale: ms, memoire: avec ? mem : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }), n, 40 + i * 17 + n, 1); if (n === 2) { q += s.qp.reduce((a, b) => a + b, 0) / s.qp.length / K; r += s.reussi / K; sc += J.score(s) / s.coef / K; } } } console.log(nom, avec ? 'mémoire des appuis' : 'mémoire vierge   ', 'poussée', q.toFixed(2), 'réussite', pc(r, 1), 'score', Math.round(sc)); }
} else if (MODE === 'niveaux') {
  const K = +(process.argv[3] || 150), D = +(process.argv[4] || 0), F = +(process.argv[5] || 16); for (let n = D; n < F; n++) { const L = []; let but = ''; for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, sc = 0, t = 0, fr = 0, ch = 0, li = 0; const eu = {}, pp = {}; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 40 + i * 17, forme()); but = JSON.stringify(s.T.but).replace(/["{}]/g, ''); r += s.reussi; if (s.reussi) sc += J.score(s) / (1 + n / 2); t += s.tot; fr += s.frot; ch += s.chutes; li += s.onl / s.onT; for (const k in s.eu) if (s.T.but[k]) eu[k] = (eu[k] || 0) + s.eu[k] / K; if (s.T.but.p) eu.p = (eu.p || 0) + s.place / K; } L.push(nom.slice(0, 3) + ' ' + pc(r, K).padStart(4) + ' ' + (r ? Math.round(sc / r) : '-') + ' ' + (t / K).toFixed(1) + 's fr ' + (fr / K).toFixed(1) + ' ch ' + (ch / K).toFixed(1) + ' li ' + pc(li, K) + ' ' + Object.keys(eu).map(k => k + eu[k].toFixed(1)).join(' ')); } console.log(String(n + 1).padStart(2), but.padEnd(10), L.join(' | ')); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 300); let mal = 0; for (const n of [0, 1]) TRICHES.forEach((nom, m) => { let r = 0, mx = 0, tot = 0, tt = 0; for (let i = 0; i < K; i++) { const s = triche(m, n, 77 + i * 13), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; tt += s.tot; } if (n === 0 && r / K > 0.2) mal = 1; console.log('niveau', n + 1, nom.padEnd(34), 'réussi :', pc(r, K).padStart(4), '| score moyen', Math.round(tot / K), '| maximum', mx, '| temps', (tt / K).toFixed(1)); }); process.exit(mal);
} else if (MODE === 'passage') {
  let mal = 0; for (let n = 0; n < 30; n++) { const s = partie(PROFILS.parfait, n, 3, 1); if (!s.reussi || J.fautes(s) || s.guide.fautes || process.env.VOIR) console.log(n + 1, s.reussi ? 'réussi' : 'MANQUÉ', s.tot.toFixed(1), 's, objectif', s.obj.toFixed(1), 'pilote du jeu', s.guide.t.toFixed(1), 'frottements', s.frot, 'chutes', s.chutes, JSON.stringify(s.eu), J.score(s) / (1 + n / 2)); if (!s.reussi) mal++; } console.log('30 niveaux, pilote parfait :', mal, 'échec(s)'); process.exit(mal ? 1 : 0);
} else if (MODE === 'bloque') {
  const K = +(process.argv[3] || 400); let mal = 0, long = 0, vmin = 99; for (let i = 0; i < K; i++) { const s = J.creer(i % 24, 5 + i * 7); J.partir(s); while (!s.fini && s.t < 400) { if (alea() < 0.08) s.cmd = alea() * 2.4 - 1.2; if (alea() < 0.05) J.appuyer(s, 0); const d = s.d, ph = s.phase; J.pas(s, 1 / 60); s.evt.length = 0; if (ph === s.phase && (ph === 'glisse' || ph === 'chute')) vmin = Math.min(vmin, (s.d - d) * 60); const b = s.q > 0 ? lire(s.P.ld, s.d) : lire(s.P.lg, s.d); if (![s.q, s.vq, s.d, s.v, s.tot, J.score(s)].every(Number.isFinite) || Math.abs(s.q) > b - DEMI + 0.25 && s.phase !== 'entre') mal++; } if (s.t >= 400) mal++; long = Math.max(long, s.tot); } console.log(K + ' descentes au hasard : ' + mal + ' anomalie(s), la plus longue ' + long.toFixed(0) + ' s, la plus lente ' + vmin.toFixed(1) + ' m/s'); process.exit(mal ? 1 : 0);
} else {
  const K = +(MODE || 200);
  for (const nom of ['maladroit', 'moyen', 'adroit']) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0; const med = [0, 0, 0, 0]; let elan = false;
    for (let i = 0; i < K; i++) { const f = forme(); elan = false; for (let n = 0; n < 40; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2), null, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; { const q = J.score(s) / (1 + n / 2), k = q >= 2450 ? 3 : q >= 2250 ? 2 : q >= 1875 ? 1 : 0; med[k]++; elan = k > 1; } r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           médailles (bronze, argent, or, platine) :', med.map(x => pc(x, niv || 1)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${pc(r.g, r.j)} ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
