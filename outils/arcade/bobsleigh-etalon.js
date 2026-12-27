// Étalonnage du bobsleigh (arcade/jeux/bobsleigh.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/bobsleigh-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/bobsleigh-etalon.js niveaux [essais]    chaque niveau joué seul par chaque profil : réussite, score, temps, frottements
//         node outils/arcade/bobsleigh-etalon.js triche [parties]    martèlement, cadence fixe, doigt au hasard, doigt tenu, rien du tout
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
  parfait: { temps: 0, ecart: 0, retard: 0, vue: 0.24, force: 1, main: 60, oubli: 0 },
};
function partie(p, n, graine, forme, suivi, elan, piste) {   // piste : graine du jeu quand elle diffère de celle du joueur
  const s = J.creer(n, piste || graine, elan), file = []; let prochain = 0, e1 = 0, e2 = 0, ib = -1, visee = 0, i = -1, k = 0; J.partir(s);
  while (!s.fini && s.t < 400) {
    if (s.i !== i) { i = s.i; ib = -1; file.length = 0; }
    if (s.phase === 'pousse' && s.bt[s.ib]) { if (ib !== s.ib) { ib = s.ib; visee = alea() < p.oubli * forme ? 1e9 : s.bt[ib].t + gauss() * p.temps * forme; } if (s.tp >= visee) { visee = 1e9; J.appuyer(s, 0); } }
    if (s.phase === 'glisse' && s.tampon === 0 && (s.P.L - s.d) / s.v < 0.02 + p.temps * 0.8 * (graine % 3 - 1)) J.appuyer(s, 0);
    if (s.t >= prochain) {
      prochain = s.t + 1 / 60; const dt = 1 / 60; e1 += (-e1 * 1.5) * dt + gauss() * p.ecart * forme * Math.sqrt(2 * 1.5 * dt); e2 = e1;
      file.push([s.t + p.retard * forme, s.q, s.vq, s.d]); let o = null; while (file.length && file[0][0] <= s.t) o = file.shift(); if (o) k = o;
      if (k) { const P = s.P, d = s.d + s.v * p.vue, but = lire(P.or, d) + e2, pas = (lire(P.or, d + 2) - lire(P.or, d - 2)) / 4 * s.v, a = J.angle(k[1]), f = -s.v * s.v * lire(P.k, s.d + s.v * 0.1) * Math.cos(a) - 9.81 * Math.sin(a);
        const cmd = borne((6 * (but - k[1] - k[2] * p.vue * 0.5) + 3.2 * (pas - k[2]) - f * 0.92 * p.force) / P.E.A, -1, 1), l = p.main * dt; s.cmd += borne(cmd - s.cmd, -l, l); }
    }
    J.pas(s, 1 / 120); if (suivi) suivi(s); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.16), MODE = process.argv[2], pc = (a, b) => (100 * a / b).toFixed(0) + '%';
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { temps: 0.032, ecart: 0.18, retard: 0.085, vue: 0.3, force: 0.88, main: 10, oubli: 0.005 };
module.exports = { J, PROFILS, partie, forme, equite: { PROFILS: { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = partie(p, n, sel, f || forme(), null, false, graine); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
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
if (MODE === 'niveaux') {
  const K = +(process.argv[3] || 150), D = +(process.argv[4] || 0), F = +(process.argv[5] || 16); for (let n = D; n < F; n++) { const L = []; let but = ''; for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, sc = 0, t = 0, fr = 0, ch = 0, li = 0; const eu = {}, pp = {}; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 40 + i * 17, forme()); but = JSON.stringify(s.T.but).replace(/["{}]/g, ''); r += s.reussi; if (s.reussi) sc += J.score(s) / (1 + n / 2); t += s.tot; fr += s.frot; ch += s.chutes; li += s.onl / s.onT; for (const k in s.eu) if (s.T.but[k]) eu[k] = (eu[k] || 0) + s.eu[k] / K; if (s.T.but.p) eu.p = (eu.p || 0) + s.place / K; } L.push(nom.slice(0, 3) + ' ' + pc(r, K).padStart(4) + ' ' + (r ? Math.round(sc / r) : '-') + ' ' + (t / K).toFixed(1) + 's fr ' + (fr / K).toFixed(1) + ' ch ' + (ch / K).toFixed(1) + ' li ' + pc(li, K) + ' ' + Object.keys(eu).map(k => k + eu[k].toFixed(1)).join(' ')); } console.log(String(n + 1).padStart(2), but.padEnd(10), L.join(' | ')); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 300); let mal = 0; for (const n of [0, 1]) TRICHES.forEach((nom, m) => { let r = 0, mx = 0, tot = 0, tt = 0; for (let i = 0; i < K; i++) { const s = triche(m, n, 77 + i * 13), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; tt += s.tot; } if (n === 0 && (r / K > 0.2 || mx > 1200)) mal = 1; console.log('niveau', n + 1, nom.padEnd(34), 'réussi :', pc(r, K).padStart(4), '| score moyen', Math.round(tot / K), '| maximum', mx, '| temps', (tt / K).toFixed(1)); }); process.exit(mal);
} else if (MODE === 'passage') {
  let mal = 0; for (let n = 0; n < 30; n++) { const s = partie(PROFILS.parfait, n, 3, 1); if (!s.reussi || s.frot || s.chutes || process.env.VOIR) console.log(n + 1, s.reussi ? 'réussi' : 'MANQUÉ', s.tot.toFixed(1), 's, objectif', s.obj.toFixed(1), 'exc', s.exc.toFixed(1), 'frottements', s.frot, 'chutes', s.chutes, JSON.stringify(s.eu), J.score(s) / (1 + n / 2)); if (!s.reussi) mal++; } console.log('30 niveaux, pilote parfait :', mal, 'échec(s)'); process.exit(mal ? 1 : 0);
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
