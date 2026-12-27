// Étalon du badminton des bouchons : des joueurs simulés disputent des milliers de niveaux avec les deux gestes du jeu (glisser, tenir puis lever). Ce sont des
// simulations, pas des mesures sur de vrais joueurs. Un processus par profil, trois à la fois.
// Usage : node outils/arcade/badminton-etalon.js [profils|tous] [parties par niveau : 100] [niveaux, dès 1 : 1,2,3]
//         node outils/arcade/badminton-etalon.js triche [parties]      marteleur, immobile et métronome au niveau 1
//         node outils/arcade/badminton-etalon.js montee [parties] [niveaux]   étapes, durée, joueur sans faute (puis un et deux volants manqués), médailles ; gains faux ou muets
//         node outils/arcade/badminton-etalon.js partie [parties] [profil]     la partie entière d'un joueur, du niveau 1 à sa première défaite
// GRAINE=1 dans l'environnement : un parcours au hasard à chaque partie, pour régler un niveau sans dépendre de son tirage.
//         node outils/arcade/badminton-etalon.js egalite                       mêmes gestes, même parcours et même score d'un essai à l'autre
//         node outils/arcade/badminton-etalon.js blocage [parties]     gestes au hasard sur vingt niveaux : tout finit, rien ne se bloque
const path = require('path'), R = path.join(__dirname, '..', '..'); globalThis.window = globalThis; require(path.join(R, 'arcade/socle.js')); require(path.join(R, 'arcade/jeux/badminton.js'));
const C = PharmacoArcadeNiveaux.badminton._coeur, PAS = 1 / 120; let H = Math.random; const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += H(); return (a - 3) / 0.707; };
// rt : temps de réaction (s) ; mou : fois où il court mal ; rate : fois où il ne joue pas ; st, biais : précision et retard du lever (s réelles) ; vise : dispersion du viseur (m) ;
// choix : part des frappes où il cherche le trou ; var : goût du coup différent ; feinte : part des feintes tentées ; ordre : erreurs de lecture de la dictée.
const PROFILS = {
  maladroit: { rt: 0.42, mou: 0.12, rate: 0.07, st: 0.16, biais: 0.06, vise: 1, choix: 0.2, var: 0.2, feinte: 0, ordre: 0.16, dir: 0.35 },
  moyen: { rt: 0.32, mou: 0.04, rate: 0.03, st: 0.105, biais: 0.035, vise: 0.6, choix: 0.55, var: 0.4, feinte: 0.15, ordre: 0.07, dir: 0.2 },
  adroit: { rt: 0.24, mou: 0.005, rate: 0.006, st: 0.055, biais: 0.012, vise: 0.28, choix: 0.9, var: 0.8, feinte: 0.45, ordre: 0.01, dir: 0.1 },
};
// Le joueur sans faute : il court juste, lève à l'instant juste, vise juste, et choisit bien. Le parcours est celui du jeu, sauf graine donnée.
const PILOTE = { rt: 0.18, mou: 0, rate: 0, st: 0.006, biais: 0, vise: 0.03, choix: 1, var: 1.2, feinte: 0.6, ordre: 0, dir: 0 }, RETARD = (+process.env.RETARD || 0) / 1000, LAG = process.env.RETARD === undefined ? 0 : 0.04;
const grainN = n => process.env.GRAINE ? 1 + (H() * 1e9 | 0) : PharmacoSocle.graineNiveau('badminton', n, C.TIRAGES[n]);
// fautes : rangs des volants (épreuve) ou des points (match) que le joueur laisse passer. Au passage, chaque gain est vérifié : ce qui s'affiche est ce que la barre a pris, et toute réussite se voit.
function jouer(n, p, graine, fautes, elan) {
  const s = C.creer(n, graine || grainN(n), elan); s.lag = LAG; s.faux = 0; let S = 0, P = 0; C.lancer(s); let N = -1, q = null; while (!s.fini && s.tr < 600) {
    C.unPas(s); { const g = C.score(s) - S, u = s.stats.points - P; S += g; P += u; if ((g || u) && (g <= 0 || !u || s.mot.g !== g && u < 2 || !s.reussi && S >= 1000 * (1 + n / 2))) s.faux++; } s.evt.length = 0; if (fautes && fautes.includes(s.T.duel ? s.pour + s.contre : s.T.mode === 'survie' ? s.pour + 3 * (s.T.vies - s.vies) : s.servis)) { if (s.tenu) C.lever(s); continue; } if (s.ph !== 'vient' || !s.pr || !s.pr.S) continue; const T = s.T;
    if (s.v.n !== N) { N = s.v.n; q = { t: s.tr + p.rt * (0.8 + 0.5 * H()), rate: H() < p.rate, mou: H() < p.mou, lev: null, but: null, k: 0 }; if (s.tenu) C.lever(s); } if (q.rate || q.fait || s.tr < q.t) continue; if (!s.tenu) C.poser(s, s.part ? (s.pr.S.x < 0 ? -1 : 1) : 0);
    if (!s.vise) { if (!q.mou) { const S = s.pr.S, k = Math.min(1, (s.tr - q.t) / 0.24 + 0.08) - q.k; if (k > 0) { q.k += k; C.glisser(s, (S.x - s.org.x) * k * (1 + gauss() * p.dir), (S.z - s.org.z) * k * (1 + gauss() * p.dir)); } } continue; }
    if (!q.but) {
      const c = C.prise(s); let x, z, tard = false; if (T.mode === 'bacs') { x = s.bac.x; z = s.bac.z; } else if (T.mode === 'dictee') { const o = s.ordre; if (H() < p.ordre) { x = 0; z = 4; } else { x = o.cote ? o.cote * 1.3 : gauss(); z = o.type === 'degage' ? 5.7 : o.type === 'amorti' ? 1.2 : o.type === 'tendu' ? 4.6 : 3.7; tard = o.type === 'tendu'; } } else if (T.mode === 'patron') { x = s.robot.x + s.robot.sens * 0.3; z = 4.2; }
      else { const L = [], k = H() < p.choix ? 12 : 1; for (let i = 0; i < k; i++) { const X = (H() * 2 - 1) * (T.largeA - 0.4), b = H(), Z = T.mode === 'filet' ? 1.1 : b < 0.3 ? 1.2 + H() * 0.5 : b < 0.62 ? 3 + H() * 1.5 : 5.2 + H(), g = C.genre(s, c.y, c.z, Z); L.push([Math.min(...s.O.map(o => Math.hypot(o.x - X, o.z - Z))) * (g === 'smash' ? 1.5 : 1) + (g === 'smash' ? 0.6 : 0) + (s.dernier && s.dernier.type !== g ? p.var * 0.8 : 0), X, Z]); } L.sort((a, b) => b[0] - a[0]); [, x, z] = L[0]; if (T.feinte && s.O.length === 1 && H() < p.feinte && Math.abs(x) > 0.6) q.leurre = [-x, z]; }
      q.but = [x + gauss() * p.vise * 0.5, z + gauss() * p.vise * 0.5]; q.t1 = s.tr; q.dt = (tard ? 0.2 : 0) + p.biais + RETARD + gauss() * p.st;
    }
    if (q.leurre && (s.pench || C.ecartS(s) > -0.06)) q.leurre = null; const B = q.leurre || q.but, dx = B[0] - s.mire.x, dz = B[1] - s.mire.z, d = Math.hypot(dx, dz); if (d > 0.02 && s.tr > q.t1 + 0.1) { const k = Math.min(1, 7 * PAS / d); C.glisser(s, dx * k, dz * k); }
    const e = C.ecartS(s); if (q.lev === null && e >= 0) q.lev = s.tr + q.dt; if (q.lev !== null && s.tr >= q.lev || q.dt < 0 && e > -0.3 && -e / ((T.ral + 1) / 2) <= -q.dt) { C.lever(s); q.fait = 1; }
  } return s;
}
// Les tricheurs : marteler à cadence fixe ou au hasard, avec ou sans glissés ; ne jamais courir mais lever juste ; taper une fois par volant, sans bouger.
function tricher(n, g) {
  const s = C.creer(n, grainN(n)); C.lancer(s); const per = 0.12 + H() * 0.5, part = 0.2 + H() * 0.75; let t = 0, bas = false, w = 0; while (!s.fini && s.tr < 600) {
    C.unPas(s); s.evt.length = 0; if (g === 'immobile') { if (s.ph === 'vient' && s.pr && s.pr.S) { if (!s.tenu && s.v.t > 0.1 && s.v.t < s.pr.tS - 0.03) C.poser(s, 0); if (s.tenu && C.ecartS(s) >= 0) C.lever(s); } continue; }
    t += PAS; if (t > w) { t = 0; bas = !bas; w = (g === 'marteau' ? per : 0.05 + H() * 0.6) * (bas ? part : 1 - part) * (g === 'marteau' ? 1 : 1.4); if (bas) C.poser(s, H() < 0.5 ? -1 : 1); else C.lever(s); } if (bas && g !== 'marteau') C.glisser(s, gauss() * 0.05, gauss() * 0.05);
  } return s;
}
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle l'épreuve, sel le joueur simulé.
const melange = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PROFILS_E = Object.assign({ expert: { rt: 0.2, mou: 0.002, rate: 0.003, st: 0.04, biais: 0.006, vise: 0.2, choix: 0.95, var: 0.9, feinte: 0.55, ordre: 0.005, dir: 0.07 } }, PROFILS);
module.exports = { jouer, tricher, PROFILS, C, equite: { PROFILS: PROFILS_E, tirages: C.TIRAGES, jouer(p, n, graine, sel) { H = melange(sel); const s = jouer(n, p, graine); return { score: C.score(s), reussi: s.reussi, t: s.tr }; } } };
if (require.main === module) {
  const [, , quoi = 'tous', NB = 100, NV] = process.argv, nb = +NB, k = n => 1 + n / 2, med = (L, u) => { L.sort((a, b) => a - b); return L.length ? Math.round(L[Math.min(L.length - 1, Math.floor(L.length * u))]) : 0; };
  if (quoi === 'triche') for (const g of ['marteau', 'hasard', 'immobile']) { let gagne = 0; const L = []; for (let i = 0; i < nb * 4; i++) { const s = tricher(0, g); gagne += s.reussi; L.push(C.score(s)); } console.log(g.padEnd(9), 'niveau 1 réussi', (25 * gagne / nb).toFixed(1) + ' %, score médian', med(L, 0.5) + ', 99e centile', med(L, 0.99) + ', plus haut', Math.max(...L)); }
  else if (quoi === 'montee') {
    let faux = 0, ko = 0; const vus = {}, L = NV ? NV.split(',').map(v => v - 1) : [...Array(12).keys()], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
    for (let n = 0; n <= Math.max(...L); n++) {
      const T = C.tour(n), X = [T.mode, ...['vent', 'feinte', 'duo', 'seul', 'or'].filter(q => T[q])], neuf = X.filter(x => !vus[x]); X.forEach(x => { vus[x] = 1; }); if (!L.includes(n)) continue;
      const jeu = (p, f) => { const S = [], t = [], x = []; let g = 0; for (let i = 0; i < nb; i++) { const s = jouer(n, p, 0, f); faux += s.faux; t.push(s.tr); x.push(C.libre(s)); if (s.reussi) { g++; S.push(C.score(s) / k(n)); } } return { x: med(x, 0.5), m: med(S, 0.5), b: med(S, 0.1), h: med(S, 0.9), g: pc(g, nb), t: med(t, 0.5), or: pc(S.filter(v => v >= 2250).length, nb), pl: pc(S.filter(v => v >= 2450).length, nb) }; };
      const a = jeu(PILOTE), b = jeu(PILOTE, [2]), c = jeu(PILOTE, [2, 5]), d = Object.values(PROFILS_E).sort((u, v) => v.rt - u.rt).map(q => jeu(q)); if (a.m < 2500 || c.m < 2250) ko++;
      console.log(String(n + 1).padStart(2), T.titre.padEnd(32), '| but', T.but + (T.duel ? ' avant ' + T.eux : T.sur ? ' sur ' + T.sur : ''), '| neuf :', neuf.join(', ') || 'mélange', '| sans faute', a.m, '[' + a.b + ' à ' + a.h + '] ' + a.g + ' % (part libre ' + a.x + '), un manqué', b.m, ', deux', c.m, '| réussite', d.map(q => q.g).join('/'), '| durée', d.map(q => q.t).join('/'), '| médianes', d.map(q => q.m).join('/'), '| or', d.map(q => q.or).join('/'), 'platine', d.map(q => q.pl).join('/'));
    } console.log('gains faux ou muets :', faux); process.exit(faux || ko ? 1 : 0);
  }
  else if (quoi === 'partie') {
    for (const q in PROFILS_E) { if (NV && !NV.split(',').includes(q)) continue; const N = [], D = [], A = Array(30).fill(0); for (let i = 0; i < nb; i++) { let t = 0, n = 0, e = false; for (; n < 24; n++) { A[n]++; const s = jouer(n, PROFILS_E[q], 0, null, e); t += s.tr; if (!s.reussi) break; e = C.score(s) >= 2250 * k(n); } N.push(n); D.push(t); } console.log(q.padEnd(9), 'niveaux réussis', med(N, 0.5), '| partie', (med(D, 0.5) / 60).toFixed(1), 'min [' + (med(D, 0.9) / 60).toFixed(1) + '] | atteint', [3, 5, 6, 8, 10, 12, 15].map(v => 'le ' + v + ' : ' + Math.round(100 * A[v - 1] / nb) + ' %').join(', ')); }
  }
  else if (quoi === 'egalite') { let ko = 0; const M = Math.random; for (let n = 0; n < 24; n++) { const [a, b] = [1, 2].map(g => { Math.random = melange(g); H = melange(77 + n); const s = jouer(n, PROFILS.adroit); return s.tr.toFixed(3) + ' ' + C.score(s) + ' ' + s.pour + ' ' + s.balles; }); if (a !== b) { ko++; console.log('KO niveau', n + 1, a, '|', b); } } Math.random = M; console.log('égalité :', 24 - ko + '/24 niveaux identiques d\'un essai à l\'autre'); process.exit(ko ? 1 : 0); }
  else if (quoi === 'blocage') { let pire = 0, ko = 0; for (let i = 0; i < nb; i++) for (let n = 0; n < 20; n++) { const s = i % 3 ? jouer(n, PROFILS[Object.keys(PROFILS)[i % 3]]) : tricher(n, 'hasard'); if (!s.fini) { ko++; console.log('KO niveau', n + 1, s.ph); } pire = Math.max(pire, s.tr); } console.log(nb * 20, 'niveaux,', ko, 'bloqués, le plus long', Math.round(pire), 's'); process.exit(ko ? 1 : 0); }
  else if (quoi === 'tous') { const L = Object.keys(PROFILS); Promise.all(L.map(q => new Promise(r => { let t = ''; const c = require('child_process').spawn(process.execPath, [__filename, q, NB, ...(NV ? [NV] : [])]); c.stdout.on('data', d => { t += d; }); c.stderr.pipe(process.stderr); c.on('exit', () => r(t)); }))).then(T => console.log(T.join(''))); }
  else {
    const p = PROFILS[quoi], L = NV ? NV.split(',').map(v => v - 1) : [...Array(12).keys()]; let reste = 1; const paliers = []; for (const n of L) { let g = 0, t = 0, b = 0, pts = 0, m = [0, 0, 0], st = {}; const S = []; for (let i = 0; i < nb; i++) { const s = jouer(n, p), v = C.score(s) / k(n); g += s.reussi; t += s.tr; b += s.balles; pts += s.pour + s.contre; if (s.reussi) S.push(v); [1875, 2250, 2450].forEach((x, j) => { if (s.reussi && v >= x) m[j]++; }); for (const q in s.stats) st[q] = (st[q] || 0) + s.stats[q] / nb; }
      paliers.push(reste); reste *= g / nb; console.log(quoi.padEnd(9), String(n + 1).padStart(2), (100 * g / nb).toFixed(0).padStart(4) + ' %', (t / nb).toFixed(0).padStart(3) + ' s, score/coef', med(S, 0.5), '[' + med(S, 0.1) + ' à ' + med(S, 0.95) + '], argent/or/platine', m.map(x => (100 * x / nb).toFixed(0)).join('/') + ' %,', (b / Math.max(1, pts)).toFixed(1), 'coups et', (t / Math.max(1, pts)).toFixed(1), 's par point ;', Object.entries(st).map(([q, v]) => q + ' ' + v.toFixed(1)).join(', ')); } if (!NV) console.log(quoi, 'atteint le niveau 3 :', (100 * paliers[2]).toFixed(0), '%, le 5 :', (100 * paliers[4]).toFixed(0), '%, le 8 :', (100 * paliers[7]).toFixed(0), '%, le 12 :', (100 * paliers[11]).toFixed(0), '%');
  }
}
