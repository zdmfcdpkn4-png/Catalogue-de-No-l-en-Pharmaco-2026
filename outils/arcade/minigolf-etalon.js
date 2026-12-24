// Étalon du minigolf de la salle d'arcade. Trois usages, tous des simulations (aucune mesure sur de vrais joueurs) :
//   node outils/arcade/minigolf-etalon.js [parties par profil, 60]   : maladroit, moyen, adroit enchaînent les niveaux (quatorze au plus, quatre fois moins de parties pour l'adroit, lent à simuler) ; puis les marteleurs
//   node outils/arcade/minigolf-etalon.js totaux [parties, 40]       : coups dépensés par niveau, sans plafond (sert à fixer la marge)
//   node outils/arcade/minigolf-etalon.js preuve                     : chaque trou est faisable dans le par, suite de coups à l'appui, et depuis n'importe où
// Le joueur simulé essaie de tête quelques coups au hasard, juge chacun avec un flou, en choisit un, puis le joue avec une erreur d'angle et de force.
const path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), J = require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'minigolf.js'));
const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// sa : erreur d'angle (radians), sv : erreur de force (part), essais : coups imaginés, flou : erreur de jugement (en coups), repete : prudence, pense : secondes de réflexion.
const PROFILS = { maladroit: { sa: 0.085, sv: 0.19, essais: 14, repete: 0, flou: 0.7, retard: 0.16, pense: 4.2, ose: 0 }, moyen: { sa: 0.046, sv: 0.115, essais: 24, repete: 1, flou: 0.42, retard: 0.09, pense: 3.6, ose: 0.18 }, adroit: { sa: 0.02, sv: 0.055, essais: 60, repete: 3, flou: 0.16, retard: 0.05, pense: 3.2, ose: 0.3 } };
const des = g => { const al = hasard(g); return [al, () => (al() + al() + al() + al() - 2) * 1.732]; };
const valeur = (r, C, ose) => { if (!r) return 9; const g = r.pris.length * ose; if (r.b.etat === 'dans') return -g; if (r.b.etat === 'perdu') return 2.6; const d = C(r.b.x, r.b.y); return 1 + (d > 1e8 ? 3 : Math.min(2.6, d < 30 ? 0.05 + d * 0.004 : 0.17 + (d - 30) / 210)) - g; };
function choisir(s, P, al, gauss) {
  const C = J.chemin(s.T), b = s.b, p = s.T.p; let L = [], ang = 0, m = 1e9; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, d = C(b.x + 34 * Math.cos(a), b.y + 34 * Math.sin(a)); if (d < m) { m = d; ang = a; } } const droit = Math.atan2(p.t[1] - b.y, p.t[0] - b.x);
  for (let i = 0; i < P.essais; i++) { const u = al(), a = u < 0.4 ? droit + gauss() * 0.16 : u < 0.8 ? ang + gauss() * 0.4 : al() * 6.283, v = 70 + 570 * Math.pow(al(), 1.2); L.push([valeur(J.essayer(s.T, b, s.t, v * Math.cos(a), v * Math.sin(a), s.gel), C, P.ose) + Math.abs(gauss()) * P.flou, a, v]); }
  L.sort((x, y) => x[0] - y[0]); L = L.slice(0, P.repete ? P.repete * 2 : 1);
  if (P.repete) { for (const c of L) { let t = c[0]; for (let k = 0; k < P.repete; k++) { const a = c[1] + gauss() * P.sa, v = c[2] * (1 + gauss() * P.sv); t += valeur(J.essayer(s.T, b, s.t, v * Math.cos(a), v * Math.sin(a), s.gel), C, P.ose); } c[0] = t / (P.repete + 1); } L.sort((x, y) => x[0] - y[0]); }
  return L[0];
}
let attenteMax = 0;
function finir(s) { let k = 0; while (!s.fini && !J.pret(s)) { J.unPas(s); if (++k > 240 * 40) throw Error('balle jamais rendue au joueur, niveau ' + (s.n + 1) + ', trou ' + (s.i + 1) + ' ' + JSON.stringify([s.b, s.reste, s.pause, s.sur])); } attenteMax = Math.max(attenteMax, k / 240); s.evts.length = 0; }
function coup(s, P, al, gauss) {
  for (let t = P.pense * (0.6 + 0.8 * al()) * 240; t > 0 && !s.fini; t--) J.unPas(s); if (!J.pret(s)) return finir(s);
  const c = choisir(s, P, al, gauss); for (let t = Math.abs(gauss()) * P.retard * 240; t > 0; t--) J.unPas(s); if (!J.pret(s)) return finir(s);
  const a = c[1] + gauss() * P.sa, v = c[2] * (1 + gauss() * P.sv); J.tirer(s, v * Math.cos(a), v * Math.sin(a)); finir(s);
}
// Les marteleurs : barre d'espace seule, flèches et espace au hasard, doigt qui glisse toujours pareil ou au hasard, dès que la balle s'arrête.
const MARTEAUX = { espace: (al, m) => [m.a, 300], fleches: (al, m) => { m.a += (al() - 0.5) * 0.9; m.v = Math.max(60, Math.min(640, (m.v || 300) + (al() - 0.5) * 160)); return [m.a, m.v]; }, 'doigt fixe': (al, m) => [m.b, m.w], 'doigt au hasard': al => [al() * 6.283, 60 + 580 * al()], 'vers le haut': al => [1.5708 + (al() - 0.5) * 0.5, 200 + 440 * al()] };
function jouerNiveau(n, mem, f) { const s = J.creer(n, mem); while (!s.fini && s.t < 900) f(s); mem.secours = s.secours; return s; }
function travail(W) {
  const R = { nom: W.nom, parties: [], pire: 0 };
  if (W.marteau) for (let i = 0; i < W.K; i++) { const [al] = des(W.g + i * 7919), m = {}; let t = 0, n = 0, ok = 0; const M = MARTEAUX[W.nom]; m.b = al() * 6.283; m.w = 60 + 580 * al(); let trou = -1; const s = jouerNiveau(0, {}, s => { if (s.i !== trou) { trou = s.i; if (W.nom !== 'fleches' || trou === 0) m.a = 1.5708 + (al() < 0.5 ? -1 : 1) * (0.32 + al() * 0.4); } if (J.pret(s)) { const [a, v] = M(al, m); J.tirer(s, v * Math.cos(a), v * Math.sin(a)); } finir(s); }); R.parties.push([s.reussi, J.score(s)]); }
  else if (W.totaux) for (const n of W.niveaux) for (let i = 0; i < W.K; i++) { const [al, g] = des(W.g + n * 101 + i * 7919), s = J.creer(n, {}); s.reste = 60; s.p = Object.assign({}, s.p); while (!s.fini && s.t < 1500) coup(s, PROFILS[W.nom], al, g); R.parties.push([n, 60 - s.reste, s.temps, s.or, s.uns, s.plouf]); }
  else for (let i = 0; i < W.K; i++) { const [al, g] = des(W.g + i * 7919), mem = {}, L = []; for (let n = 0; n < 14; n++) { const s = jouerNiveau(n, mem, s => coup(s, PROFILS[W.nom], al, g)); L.push([s.reussi, J.score(s) / s.p.coef, s.temps, s.reste, s.or, s.uns, s.plouf]); if (!s.reussi) break; } R.parties.push(L); }
  R.pire = attenteMax; return R;
}
// Preuve : recherche large, sans erreur de main. Les coups trouvés sont rejoués avec un tremblement léger pour mesurer leur solidité.
function preuve(n, i) {
  const T = J.terrainDe(n, i), C = J.chemin(T), p = T.p, al = hasard(n * 31 + i + 5); let F = [{ b: J.balle(T), t: 0, c: [] }], trouve = null, un = 0;
  for (let k = 1; k <= p.par && !trouve; k++) { const S = []; for (const f of F) for (let e = 0; e < (k === 1 ? 2400 : 900); e++) { const a = al() * 6.2832, v = 50 + 590 * al(), t = f.t + (k > 1 ? 1 : 0) + al() * 8, r = J.essayer(T, f.b, t, v * Math.cos(a), v * Math.sin(a)); if (!r || r.b.etat === 'perdu') continue; const c = f.c.concat([[a, v, t]]); if (r.b.etat === 'dans') { if (k === 1) un++; trouve = trouve || c; if (k > 1) break; } else S.push({ b: r.b, t: t + r.t, c, d: C(r.b.x, r.b.y) }); } S.sort((x, y) => x.d - y.d); F = []; for (const q of S) { if (F.length < 14 && F.every(f => Math.hypot(f.b.x - q.b.x, f.b.y - q.b.y) > 14)) F.push(q); } }
  // De n'importe où : soixante points de repos tirés sur le parcours, un joueur moyen doit rentrer la balle.
  let bloque = 0, pire = 0, essais = 0; const [a2, g2] = des(n * 17 + i + 3); while (essais < 24) { const x = -140 + 280 * a2(), y = 8 + 440 * a2(); if (J.lire(T.D, x, y) > -8 || J.mouille(T, x, y, 0) || (p.ronds || []).some(q => Math.hypot(x - q[0], y - q[1]) < q[2] + 8) || (p.boites || []).some(q => x > q[0] - 8 && x < q[2] + 8 && y > q[1] - 8 && y < q[3] + 8) || C(x, y) > 1e8) continue; essais++; const s = J.creer(n, {}); J.installer(s, i); s.reste = 99; s.b.x = x; s.b.y = y; s.b.z = J.lire(T.H, x, y); s.t = a2() * 20; let k = 0; while (s.trous === 0 && k++ < 60) coup(s, PROFILS.moyen, a2, g2); if (!s.trous) bloque++; pire = Math.max(pire, k); }
  return { n, i, nom: p.nom, par: p.par, en: trouve ? trouve.length : 0, un: un / 24, coups: trouve, bloque, pire, attente: attenteMax };
}
if (!isMainThread) { parentPort.postMessage(workerData.preuve ? workerData.preuve.map(x => preuve(...x)) : travail(workerData)); }
else if (require.main === module) (async () => {
  const lancer = async L => { const F = L.map((w, i) => [i, w]), R = []; await Promise.all(Array.from({ length: Math.min(4, require('os').cpus().length) }, async () => { while (F.length) { const [i, w] = F.shift(); R[i] = await new Promise((ok, non) => { const k = new Worker(__filename, { workerData: w }); k.on('message', ok); k.on('error', non); }); } })); return R; };
  const A = process.argv.slice(2), G = +(process.env.GRAINE || 7), moy = L => L.reduce((a, b) => a + b, 0) / (L.length || 1), pc = v => Math.round(100 * v);
  if (A[0] === 'preuve') {
    const L = []; for (let n = 0; n < 10; n++) for (let i = 0; i < 3; i++) L.push([n, i]); const R = (await lancer(Array.from({ length: 10 }, (_, k) => ({ preuve: L.filter((_, i) => i % 10 === k) })))).flat().sort((a, b) => a.n - b.n || a.i - b.i); let ko = 0;
    for (const r of R) { if (!r.en || r.bloque) ko++; console.log(`${r.en ? 'ok' : 'KO'} ${r.n + 1}.${r.i + 1} ${r.nom.padEnd(28)} par ${r.par}, trouvé en ${r.en || 'non trouvé'} : ${(r.coups || []).map(c => Math.round(c[0] * 57.3) + '° à ' + Math.round(c[1])).join(', puis ')} | coups au hasard qui rentrent en un : ${r.un.toFixed(2)} % | depuis 24 points tirés au sort : ${r.bloque} sans issue, ${r.pire} coups au pire`); }
    console.log(ko ? ko + ' trou(s) à revoir' : 'Les trente trous sont faisables dans le par, et de partout.', '| attente la plus longue entre un coup et le suivant', Math.max(...R.map(r => r.attente)).toFixed(1), 's'); process.exit(ko ? 1 : 0);
  }
  if (A[0] === 'totaux') { const K = +(A[1] || 40), L = []; for (const nom of Object.keys(PROFILS)) for (const niveaux of [[0, 9], [1, 8], [2, 7], [3, 6], [4, 5]]) L.push({ nom, totaux: 1, niveaux, K, g: G }); const R = await lancer(L); for (const nom of Object.keys(PROFILS)) for (let n = 0; n < 10; n++) { const Q = R.filter(r => r.nom === nom).flatMap(r => r.parties).filter(q => q[0] === n), t = Q.map(q => q[1]).sort((a, b) => a - b), p = J.plan(n); console.log(nom.padEnd(10), 'niveau', String(n + 1).padStart(2), 'par', p.par, 'budget', p.coups, '| tient', pc(moy(t.map(v => +(v <= p.coups)))), '% | un de moins', pc(moy(t.map(v => +(v < p.coups)))), '% | un de plus', pc(moy(t.map(v => +(v <= p.coups + 1)))), '% | moyenne', moy(t).toFixed(1), '| temps', moy(Q.map(q => q[2])).toFixed(0), 's | or', moy(Q.map(q => q[3])).toFixed(1), '| en un', moy(Q.map(q => q[4])).toFixed(1), '| eau', moy(Q.map(q => q[5])).toFixed(1)); } return; }
  const K = +(A[0] || 60), P = 4, L = []; for (const nom of Object.keys(PROFILS)) for (let k = 0; k < P; k++) L.push({ nom, K: Math.ceil(K / P / (nom === 'adroit' ? 4 : 1)), g: G + 100003 * k }); for (const nom of Object.keys(MARTEAUX)) L.push({ nom, marteau: 1, K: 400, g: G }); const R = await lancer(L);
  for (const nom of Object.keys(PROFILS)) { const Q = R.filter(r => r.nom === nom).flatMap(r => r.parties), at = k => pc(moy(Q.map(q => +(q.length >= k)))), col = f => Array.from({ length: 14 }, (_, n) => { const X = Q.filter(q => q[n]).map(q => q[n]), v = f(X); return X.length > 2 && isFinite(v) ? Math.round(v) : '.'; }).join(' ');
    console.log(`${nom.padEnd(10)} | niveaux joués ${moy(Q.map(q => q.length)).toFixed(1)} | partie ${(moy(Q.map(q => q.reduce((a, r) => a + r[2] + 8, 0))) / 60).toFixed(1)} min | score moyen ${Math.round(moy(Q.map(q => q.reduce((a, r, n) => a + r[1] * (1 + n / 2), 0))))} | atteint le 3 : ${at(3)} %, le 5 : ${at(5)} %, le 8 : ${at(8)} %\n   réussite (%)    : ${col(X => 100 * moy(X.map(r => +r[0])))}\n   score si réussi : ${col(X => { const Z = X.filter(r => r[0]); return Z.length ? moy(Z.map(r => r[1])) : NaN; })}\n   secondes de jeu : ${col(X => moy(X.map(r => r[2])))}`); }
  for (const nom of Object.keys(MARTEAUX)) { const Q = R.find(r => r.nom === nom).parties; console.log(`marteleur, ${nom} : premier niveau réussi ${(100 * moy(Q.map(q => +q[0]))).toFixed(1)} %, score moyen ${Math.round(moy(Q.map(q => q[1])))}, au plus ${Math.max(...Q.map(q => q[1]))}, au-dessus de 1 200 points ${(100 * moy(Q.map(q => +(q[1] > 1200)))).toFixed(1)} %`); }
  console.log('attente la plus longue entre un coup et le suivant :', Math.max(...R.map(r => r.pire)).toFixed(1), 's');
})();
module.exports = { PROFILS, choisir, des };
