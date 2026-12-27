// Étalon de la tournée des étagères (arcade/jeux/etageres.js), sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à l'échec.
// Ce sont des profils inventés (dangers non vus, hésitations, lots portés un par un ou par trois), pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/etageres-etalon.js [parties par profil, 60] [tous|maladroit|moyen|adroit|expert|montee] [niveau seul]   (GRAINE=n change les tirages)
//         node outils/arcade/etageres-etalon.js preuve        aucun plan sans issue : de tout point du plan, chaque lot et chaque passe-plat se rejoignent ;
//                                                             puis un singe tape au hasard et le pilote finit la tournée, dangers coupés
// La graine de chaque niveau vient de la formule du socle, relue dans arcade/socle.js : les joueurs simulés reçoivent le tirage du vrai jeu.
const graineNiveau = Function(require('fs').readFileSync(require('path').join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')();
globalThis.PharmacoSocle = { W: 360, graineNiveau }; globalThis.PharmacoArcadeNiveaux = {};
const path = require('path'), J = require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'etageres.js')), Q = require('./etageres-pilote.js');
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; let tire = mulberry(+(process.env.GRAINE || 7)); const alea = () => tire();
function preuve() {
  let ko = 0;
  for (let n = 0; n < 10; n++) {
    if (process.argv[3] && +process.argv[3] !== n + 1) continue; const p = J.plan(n), g = Q.graphe(J, p), nb = g.N.length, but = [...p.lots, ...(p.suite ? p.suite.lots : []), ...p.ors, ...p.trappes].map(l => { const i = p.sols.findIndex(q => q[2] === l[1] && l[0] >= q[0] && l[0] <= q[1]); if (i < 0) { ko++; console.log('KO', p.titre, 'objet hors tablette', l); return 0; } return g.nd(i, l[0]); });
    let mur = 0, pire = 0; for (let u = 0; u < nb; u++) { const d = Q.chemin(g, u).d; for (const b of but) { if (d[b] > 1e8) { mur++; if (mur < 3) console.log('KO', p.titre, 'depuis', g.N[u], 'vers', g.N[b]); } else pire = Math.max(pire, d[b]); } } ko += mur > 0;
    // Le singe : trente secondes de commandes au hasard, puis le pilote reprend la main et doit boucler la tournée. Dangers et chrono coupés.
    let rate = 0, calages = 0, sorties = 0, pireT = 0; for (let k = 0; k < 40; k++) {
      const q = Object.assign({}, J.plan(n), { duree: 900 }); q.bobines = q.chariots = q.drones = q.glacons = q.vapeurs = null; if (q.tout) q.tout = q; const s = J.creer(q, k + 1), a = mulberry(k * 77 + n); s.casques = 99; if (s.patron) { s.patron.t = 1e9; }
      while (s.t < 30 && !s.fini) { if (a() < 0.03) { s.cmd.gx = Math.floor(a() * 3) - 1; s.cmd.gy = Math.floor(a() * 3) - 1; if (a() < 0.4) s.saute = 0.1; } J.unPas(s); if (s.j.y > q.H + 20) sorties++; s.casques = 99; if (s.patron) s.patron.t = Math.max(s.patron.t, 9); }
      const pil = Q.pilote(J, s, Object.assign({}, Q.PROFILS.adroit, { voit: 0 }), a); let ref = s.t, vu = s.faits + s.mains.length; while (!s.fini && s.t < 400) { pil(); J.unPas(s); s.casques = 99; if (s.patron) s.patron.t = Math.max(s.patron.t, 9); const v = s.faits * 10 + s.mains.length; if (v !== vu) { vu = v; ref = s.t; } if (s.t - ref > 45) { calages++; if (calages < 3) console.log('  calé', p.titre, 'graine', k, 't', s.t.toFixed(0), JSON.stringify([s.j.x, s.j.y, s.j.etat, s.j.sol, s.j.pf, s.mains.length, s.faits])); break; } }
      rate += !s.reussi; pireT = Math.max(pireT, s.t - 30); }
    if (rate || sorties) ko++;
    console.log(rate || mur || sorties ? 'KO' : 'ok', String(n + 1).padStart(2), p.titre.padEnd(28), nb, 'points d\'appui, tous reliés :', !mur, '| trajet le plus long', pire.toFixed(1), 's | après un singe, tournée bouclée', 40 - rate + '/40, au pire en', pireT.toFixed(0), 's | sorties du plan', sorties);
  }
  console.log(ko ? 'PREUVE EN ÉCHEC' : 'Aucun plan sans issue.'); process.exit(ko ? 1 : 0);
}
if (process.argv[2] === 'preuve') preuve();
const K = +(process.argv[2] || 60), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
function niveau(n, P, reserve, B, graine, fautes) {
  const s = J.creer(J.plan(n), graine || (process.env.HASARD ? Math.floor(alea() * 1e9) : J.tirage(n)), reserve), pil = Q.pilote(J, s, P, alea); let fixe = 0, x = 0, y = 0, tf = 0; const F = (fautes || []).slice();
  while (!s.fini) { if (F.length && s.t >= F[0]) { F.shift(); s.abri = 0; J.choc(s, 'bobine'); } pil(); J.unPas(s); for (const e of s.evts) { if (e.k === 'choc') { B.causes[e.cause] = (B.causes[e.cause] || 0) + 1; if (process.env.OU) B.ou = (B.ou || []).concat([[n + 1, e.cause, Math.round(e.x), Math.round(e.y), s.t.toFixed(0)]]); } } s.evts.length = 0; if (s.etourdi <= 0 && Math.hypot(s.j.x - x, s.j.y - y) > 2) { x = s.j.x; y = s.j.y; tf = s.t; } fixe = Math.max(fixe, s.t - tf); if (!isFinite(s.j.x + s.j.y)) throw Error('perdu'); }
  B.fixe = Math.max(B.fixe, fixe); return s;
}
// La montée : ce que chaque niveau demande et apporte. Pilote sans faute (« virtuose »), puis le même avec un et deux chocs provoqués ; médianes ramenées au niveau 1.
const med = L => { const M = L.slice().sort((a, b) => a - b); return M.length ? M[M.length >> 1] : NaN; };
function montee() {
  const NEUF = ['lots, échelles, saut, bobines, lot d\'or', 'tapis, chariot', 'glace, lot qui tiédit, glaçons, drone', 'monte-charge, seconde commande', 'nuit, vapeur, échelles qui cassent', 'lots fragiles, tablettes qui cèdent', 'tri par couleur, tapis qui s\'inversent', 'patron, boutons à ordre imposé', 'vent, nacelle', 'marée'];
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 12); n++) {
    const p = J.plan(n), c = J.coef(n), B = () => ({ causes: {}, fixe: 0 }), T = J.tirage(n), R = [[], [], []], D = p.tout || p;
    for (let i = 0; i < K; i++) for (const e of [0, 1, 2]) { const s = niveau(n, Q.PROFILS.virtuose, 0, B(), T, [9, 21].slice(0, e)); if (process.env.DET && !e) (R.d = R.d || []).push([Math.round(J.score(s) / c), s.t.toFixed(1), s.chocs, s.grp.toFixed(2), s.or1, s.faits, s.panne].join(" ")); if (s.reussi && s.chocs === e) R[e].push([J.score(s) / c, s.t, s.grp, s.or1]); }
    const F = Object.entries({ bobines: D.bobines, chariots: D.chariots, drones: D.drones, vapeurs: D.vapeurs, glacons: D.glacons, tapis: p.sols.some(q => q[3] === 'tapis'), glace: p.sols.some(q => q[3] === 'glace'), cede: p.fragile, montecharge: p.plates, vent: p.vent, maree: p.maree, patron: p.patron, nuit: p.nuit, tri: p.trappes.length > 1 }).filter(q => q[1]).map(q => q[0]);
    const q = L => L.length ? Math.round(med(L.map(x => x[0]))) + ' (or ' + Math.round(100 * L.filter(x => x[0] >= 2250).length / L.length) + ' %, platine ' + Math.round(100 * L.filter(x => x[0] >= 2450).length / L.length) + ' %)' : '-';
    const s0 = J.creer(p, 1); s0.t = p.tb[0]; s0.grp = 1; s0.total = p.quota * p.lotV + Math.round(J.BAR.groupe * c / 10) * 10 + Math.round(J.BAR.or * c / 10) * 10; s0.primes = J.primes(s0);   // toutes les qualités réunies
    console.log(`${n + 1} | ${p.titre} | ${p.quota} étapes${p.suite ? ' en 2 commandes' : ''} | neuf : ${NEUF[n] || 'vitesse x' + p.k.toFixed(2)} | actifs : ${F.join(', ')} | sans choc ${R[0].length}/${K}, ${Math.round(med(R[0].map(x => x[1])))} s, groupé ${med(R[0].map(x => x[2])).toFixed(2)}, or ${med(R[0].map(x => x[3]))} : ${q(R[0])} | un choc ${q(R[1])} | deux ${q(R[2])} | toutes les qualités en ${p.tb[0]} s : ${Math.round(J.score(s0) / c)} | plus haut ${Math.round(Math.max(...R[0].map(x => x[0])))}`); if (R.d) console.log(R.d.join(" | "));
  }
}
// Pour outils/arcade/equite.js : l'expert est inventé, à peine au-delà de l'adroit ; la graine règle le jeu, le sel règle le joueur. Réserve vide, sans élan.
module.exports = { equite: { PROFILS: Q.PROFILS, tirages: J.TIRAGES, jouer(P, n, graine, sel) { tire = mulberry(sel); const s = niveau(n, P, 0, { causes: {}, fixe: 0 }, graine); return { score: J.score(s), reussi: s.reussi, t: s.t, s }; } } };
if (require.main !== module) return;
if (QUI === 'montee') return montee();
for (const nom of Object.keys(Q.PROFILS)) if (QUI === 'tous' && nom !== 'virtuose' || QUI === nom) {
  const P = Q.PROFILS[nom], NB = 16, z = () => Array(NB).fill(0), es = z(), re = z(), ar = z(), sr = z(), se = z(), du = z(), ch = z(), me = Array.from({ length: NB }, () => [0, 0, 0]), B = { causes: {}, fixe: 0 }, pan = {}; let tot = 0, niv = 0, tps = 0;
  const note = (n, s) => { if (n < NB) { es[n]++; re[n] += s.reussi; if (s.reussi) [1875, 2250, 2450].forEach((v, i) => { me[n][i] += J.score(s) / J.coef(n) >= v; }); if (s.reussi) sr[n] += J.score(s) / J.coef(n); else se[n] += J.score(s) / J.coef(n); du[n] += s.t; ch[n] += s.chocs; } tot += J.score(s); tps += s.t + 6; if (!s.reussi) pan[s.panne] = (pan[s.panne] || 0) + 1; };
  for (let i = 0; i < K; i++) { if (SEUL >= 0) { note(SEUL, niveau(SEUL, P, 0, B)); continue; } let n = 0, r = 0; for (; n < 30; n++) { const s = niveau(n, P, r, B); note(n, s); r = s.reussi && !s.chocs ? 1 : 0; if (!s.reussi) break; } ar[Math.min(NB - 1, n)]++; niv += n + 1; }
  const att = k => Math.round(100 * ar.slice(k - 1).reduce((a, b) => a + b, 0) / K), li = f => es.map((e, i) => e ? f(i, e) : '.').join(' ');
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (tps / K / 60).toFixed(1) + ' min | total moyen ' + Math.round(tot / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %, le 11 : ' + att(11) + ' %',
    '\n   réussite (%)       :', li((i, e) => Math.round(100 * re[i] / e)), '\n   score si réussi    :', li(i => re[i] ? Math.round(sr[i] / re[i]) : '-'), '\n   argent/or/platine  :', li(i => re[i] ? me[i].map(v => Math.round(100 * v / re[i])).join('/') : '-'), '\n   score si manqué    :', li((i, e) => e > re[i] ? Math.round(se[i] / (e - re[i])) : '-'), '\n   secondes, chocs    :', li((i, e) => Math.round(du[i] / e) + '/' + (ch[i] / e).toFixed(1)), '\n   échecs', JSON.stringify(pan), '| chocs', JSON.stringify(B.causes), '| plus longue immobilité', B.fixe.toFixed(1), 's');
  if (B.ou) { const H = {}; B.ou.forEach(o => { const k = o.slice(0, 2).concat(Math.round(o[2] / 30) * 30, o[3]).join(' '); H[k] = (H[k] || 0) + 1; }); console.log(Object.entries(H).sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => q.join(' x')).join(' | ')); }
}
