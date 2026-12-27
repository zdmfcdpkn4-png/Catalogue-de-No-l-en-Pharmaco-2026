// Étalonnage du tir à l'arc (arcade/jeux/arc.js) par simulation, sans navigateur : des archers simulés enchaînent les niveaux jusqu'à leur premier
// échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/arc-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/arc-etalon.js totaux [parties] [premier niveau] [dernier]     la répartition des points, pour régler obj et max
//         node outils/arcade/arc-etalon.js triche [parties]     le marteleur, à cadence fixe ou au hasard, avec ou sans glissade, et celui qui ne fait rien
//         node outils/arcade/arc-etalon.js bloque [parties]     des gestes au hasard sur tous les niveaux : toute partie doit finir seule, sans valeur aberrante
//         node outils/arcade/arc-etalon.js medailles [parties]     part de niveaux manqués, bronze, argent, or et platine sur tous les niveaux dessinés
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.ARC || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'arc.js'));
const J = PharmacoArcadeNiveaux.arc._coeur, F = J.REG.F;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
// px : erreur du doigt à l'écran (pixels d'un écran de 360), que l'aimantation réduit ; avance : erreur sur l'avance d'une cible mobile (part) ; vent : erreur sur la part
// de vent que le point ne compte pas ; calme : part des tirs où l'on attend le cercle vert ; loin : goût pour les cibles qui rapportent ; vif (s) : temps de réaction ; regard (s) : temps passé à regarder l'impact ;
// main : vitesse du geste ; anneau : attend l'anneau ; faux : se trompe de cible ; or : attend la fenêtre d'or ; demi : décoche à moitié tendu dans l'épreuve au chrono.
const PROFILS = {
  adroit: { px: 4.6, avance: 0.16, vent: 0.22, calme: 0.96, loin: 0.8, vif: 0.32, regard: 0.3, main: 0.55, anneau: 0.92, faux: 0.01, or: 0.97, demi: 0.5 },
  moyen: { px: 9, avance: 0.42, vent: 0.55, calme: 0.75, loin: 0.5, vif: 0.55, regard: 0.5, main: 0.4, anneau: 0.7, faux: 0.05, or: 0.8, demi: 0.3 },
  maladroit: { px: 13.5, avance: 0.75, vent: 0.95, calme: 0.45, loin: 0.35, vif: 0.75, regard: 0.65, main: 0.3, anneau: 0.45, faux: 0.12, or: 0.5, demi: 0.2 },
};
function partie(p, n, graine, forme, espion) {
  const s = J.creer(n, graine), dt = 1 / 60, T = s.T; let cle = -1, but = null, ex = 0, ey = 0, att = 0, av = 0, ve = 0, patient = true, vu = 0, dore = false, demi = false, prise = 0, h = 0; const m = 1 - 0.5 * (T.aim || 0);
  const choisir = () => { let L = s.C.filter(c => alea() < p.faux ? !c.fait && !c.fixe && c.e > 0.5 : J.tirable(c)); const M = L.filter(c => J.attendue(s, c)); if (M.length && alea() > p.faux) L = M; else if (!M.length && T.jeu === 'trois' && alea() > p.faux * 0.3) return null; // la bonne couleur n'est pas encore levée
    else if (T.jeu === 'ballons' && L.some(c => !c.or) === false) return null; if (T.roule) { L = L.filter(c => Math.abs(J.ideal(s, c, 0.9)[0]) < 0.17); } if (!L.length) return null; L.sort((a, b) => alea() < p.loin ? b.val - a.val : alea() - 0.5); return L[0]; };
  while (!s.fini && s.t < 600) {
    if (s.k !== cle) { cle = s.k; but = null; h = 0; dore = T.dore && alea() < p.or; att = p.vif * (0.6 + alea() * 0.9); demi = T.chrono && alea() < p.demi; ex = gauss() * p.px * forme * m / F; ey = gauss() * p.px * forme * m / F; av = gauss() * p.avance; ve = gauss() * p.vent; patient = alea() < p.calme; if (s.sp && alea() < 0.8) J.choisir(s, s.sp.includes('vent') && J.derive(s, 30) ? 'vent' : alea() < 0.5 ? 'double' : 'large'); }
    if (s.phase === 'pret' || s.phase === 'impact') { h += dt; if (h > att + (s.phase === 'impact' ? p.regard * (T.chrono ? 0.4 : 1) : 0) && !s.tenu) { const D = J.dore(s); if ((!dore || (D.on ? D.dans > 1.6 : D.dans < 1.1) || s.reste < 1) && (s.phase === 'impact' && !dore || (s.phase === 'pret' && ((but = choisir()) || s.reste < 2.5)))) { J.appui(s); vu = s.t; } } if (s.tenu) J.tirer(s, 1); }
    if (s.pose && s.tenu && (s.phase === 'pret' || s.phase === 'arme')) {
      if (!but || but.fait || but.fixe || !J.tirable(but) && but.g !== 'perime') { const b = choisir(); if (b !== but) { but = b; vu = s.t; } }
      if (but) {
        const a = J.ideal(s, but), tf = J.duree(but.z), o = but.mv ? J.ou(s, but, s.t + tf) : [0, 0], q = but.mv ? [(o[0] - but.x) * av, (o[1] - but.y) * av] : [0, 0], gx = a[0] + ex + q[0] / but.z - J.derive(s, but.z) / but.z * ve, gy = a[1] + ey + q[1] / but.z, dx = gx - s.ax, dy = gy - s.ay, d = Math.hypot(dx, dy), v = p.main * dt; if (d > 1e-5) J.viser(s, dx / d * Math.min(d, v), dy / d * Math.min(d, v));
        const b = J.souffle(s), pretT = d < 0.007 && s.t - vu > p.vif; let anneauOk = true;
        if (but.A && (s.k * 7 + graine) % 100 < p.anneau * 100 && s.ta < 3) anneauOk = but.A.some(q => { const t2 = J.duree(but.z) * q.q, t0 = s.t; s.t += t2; const an = J.anneau(s, but, q); s.t = t0; const P = J.point(s), f = { ox: s.ox, ax: P[0], ay: P[1], w: 0, comp: 1, zc: but.z, T: J.duree(but.z), h: J.cloche(but.z) }, pp = J.vol(f, but.z * q.q); return Math.hypot(pp[0] - an[0], pp[1] - an[1]) < q.r * 0.8; });
        if (s.phase === 'arme' ? pretT && anneauOk && (patient ? b.x <= b.z : true) && (!dore || J.dore(s).on || s.ta > 4) || s.ta > 4 + alea() * 0.5 : demi && pretT && s.ten > 0.5) J.relache(s);
      } else if (s.ta > 4.5) J.relache(s);
    }
    J.pas(s, dt); if (espion) espion(s); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
const PROFILS_E = Object.assign({ expert: { px: 3, avance: 0.07, vent: 0.1, calme: 0.99, loin: 0.92, vif: 0.25, regard: 0.22, main: 0.65, anneau: 0.98, faux: 0.003, or: 0.99, demi: 0.6 } }, PROFILS);
module.exports = { J, PROFILS, partie, forme, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const s = partie(p, n, graine, f || forme()); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 200), de = +(process.argv[4] || 1) - 1, a = +(process.argv[5] || 20);
  for (let n = de; n < a; n++) {
    const L = [], T0 = J.tour(n), Q = {}; for (const nom in PROFILS) { const T = []; let r = 0, d = 0, nb = 0, co = 0, ra = 0, m = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme(), s => { for (const e of s.evt) { if (e[0] === 'touche') { nb++; co += e[1].zone === 0; } if (e[0] === 'rate' || e[0] === 'tard') { nb++; ra++; } } }); T.push(s.total); if (s.reussi) (Q[nom] = Q[nom] || []).push(s.total); r += s.reussi; d += s.t; m += s.manches; } T.sort((x, y) => x - y); L.push(nom.padEnd(10) + [0.05, 0.15, 0.25, 0.5, 0.65, 0.75, 0.95].map(u => String(Math.round(pc(T, u))).padStart(5)).join('') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s, cœurs ' + Math.round(100 * co / nb) + '%, à côté ' + Math.round(100 * ra / nb) + '%' + (T0.manches ? ', manches ' + (m / K).toFixed(1) : '') + ')'); }
    console.log(String(n + 1).padStart(2), T0.titre.padEnd(34), T0.but.join(' '), 'obj', T0.obj, 'arg', T0.arg, 'or', T0.or, 'max', T0.max, '\n   ' + L.join('\n   ')); for (const k in Q) Q[k].sort((x, y) => x - y); const q = (k, u) => Q[k] && Q[k].length > 9 ? Math.round(pc(Q[k], u) / 10) * 10 : 0; console.log('    seuils conseillés (moyen P10 et P75, adroit P68 et P96 des réussites) :', JSON.stringify([n, q('moyen', 0.1), q('moyen', 0.75), q('adroit', 0.68), q('adroit', 0.96), q('adroit', 0.1), q('adroit', 0.3)]));
  }
} else if (process.argv[2] === 'triche') {
  // Tenir puis lâcher, à toutes les cadences, sans bouger, en tirant toujours du même côté ou en agitant le doigt.
  const K = +(process.argv[3] || 40), M = []; for (const bas of [0.1, 0.3, 0.6, 0.95, 1.3, 1.6, 2, 2.6, 3.4, 7]) for (const haut of [0.05, 0.3, 0.9]) M.push(['tenu ' + bas + ' s, levé ' + haut + ' s', () => bas, () => haut]); M.push(['au hasard', () => 0.05 + alea() * 1.6, () => 0.04 + alea() * 0.5], ['au hasard, lent', () => 0.4 + alea() * 3, () => 0.1 + alea()], ['rien', () => 1, () => 1e9]);
  const G = [['immobile', () => [0, 0]], ['vers le haut', t => [0, 0.09]], ['vers le haut, peu', t => [0, 0.045]], ['agité', (t, i) => [0.35 * Math.sin(t * 9 + i), 0.35 * Math.cos(t * 7 + i)]], ['au hasard', () => [gauss() * 1.2, gauss() * 1.2]]], R = [];
  for (const tire of [0, 1]) for (const [nom, bas, haut] of M) for (const [gl, dv] of nom === 'rien' ? [G[0]] : G) {
    let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 300 + i * 13); let t = nom === 'rien' ? 1e9 : alea() * 0.5, d = false; while (!s.fini && s.t < 600) { if (s.t >= t) { d = !d; if (d) { J.appui(s); if (tire) J.tirer(s, 1); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } { const q = dv(s.t, i); J.viser(s, q[0] / 60, q[1] / 60); } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; const sc = J.score(s); pts += sc; mx = Math.max(mx, sc); }
    R.push([r / K, (tire ? 'tire, ' : 'appui long, ') + nom + ', doigt ' + gl + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx, mx]);
  }
  R.sort((a, b) => b[0] - a[0] || b[2] - a[2]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); const rec = Math.max(...R.map(x => x[2])); console.log('sur', R.length, 'façons de marteler, pire réussite :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? '(conforme)' : '(TROP)', '; plus haut score :', rec, rec <= 1200 ? '(conforme)' : '(TROP)');
} else if (process.argv[2] === 'medailles') {
  const K = +(process.argv[3] || 120); for (const nom in PROFILS) { const c = [0, 0, 0, 0, 0], par = []; for (let n = 0; n < J.NIVEAUX.length; n++) { let o = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()), r = J.score(s) / (1 + n / 2), m = !s.reussi ? 0 : r >= 2450 ? 4 : r >= 2250 ? 3 : r >= 1875 ? 2 : 1; c[m]++; o += m > 2; } par.push(Math.round(100 * o / K)); } console.log(nom.padEnd(10), 'manqué, bronze, argent, or, platine :', c.map(x => (100 * x / K / J.NIVEAUX.length).toFixed(1) + ' %').join(', '), '| or ou mieux par niveau :', par.join(' ')); }
} else if (process.argv[2] === 'bloque') {
  const K = +(process.argv[3] || 2000); let max = 0, ko = 0, arret = 0;
  for (let i = 0; i < K; i++) {
    const n = i % 32, s = J.creer(n, 77 + i * 19, i % 3 === 0), r = alea(); let t = 0, av = '', depuis = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { if (alea() < 0.5) { J.appui(s, alea() < 0.3); if (alea() < 0.6) J.tirer(s, alea() * 1.4); if (alea() < 0.2) J.choisir(s, ['large', 'double', 'vent'][Math.floor(alea() * 3)]); } else J.relache(s); t = s.t + alea() * (0.1 + 5 * r); } J.viser(s, gauss() * 0.02, gauss() * 0.02); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.k + s.phase; if (c !== av) { av = c; depuis = s.t; } arret = Math.max(arret, s.t - depuis); if (s.C.some(c => !isFinite(c.x) || !isFinite(c.y)) || !isFinite(s.ax)) { ko++; break; } }
    max = Math.max(max, s.t); if (!s.fini || !isFinite(s.total) || J.score(s) % 10 || J.score(s) > 3000 * (1 + n / 2) || s.reussi && J.score(s) < 1000 * (1 + n / 2)) ko++;
  }
  console.log(K + ' parties au hasard sur 32 niveaux :', ko, 'bloquée ou aberrante ; la plus longue dure', Math.round(max), 's ; la plus longue phase', arret.toFixed(1), 's', ko ? '(À CORRIGER)' : '(conforme)'); process.exit(ko ? 1 : 0);
} else {
  const K = +(process.argv[2] || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, tmax = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); let tp = 0; for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; tp += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } temps += tp; tmax = Math.max(tmax, tp); }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's (la plus longue', Math.round(tmax) + ') | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
