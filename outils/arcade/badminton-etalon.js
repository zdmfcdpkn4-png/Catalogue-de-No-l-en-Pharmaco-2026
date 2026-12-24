// Étalonnage du badminton des bouchons (arcade/jeux/badminton.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux
// jusqu'au premier manqué. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/badminton-etalon.js [parties par profil] ['{"tv":[0.7,0.03,1.1]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/badminton-etalon.js blocage [parties]   (longue simulation : aucun échange sans fin, aucun volant ni joueur coincé)
//         node outils/arcade/badminton-etalon.js marteau [parties]   (marteleurs : cadence fixe ou au hasard, un geste ou plusieurs)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'badminton.js'));
const J = PharmacoArcadeNiveaux.badminton._coeur, MODE = /^(blocage|marteau)$/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 150, SEUL = MODE ? '' : process.argv[4];
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[3] || '{}'));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7, borne = (v, a, b) => Math.max(a, Math.min(b, v));
// Un joueur : rate (s) : écart sur l'instant de frappe ; retard (s) : temps de lecture, sous lequel il frappe trop tard ; oubli : chance de ne pas réagir ; vue : lit le terrain et le vent,
// sinon joue au hasard ; bevue : chance d'exécuter un autre geste que le geste voulu ; ligne : ce qu'il ose vers les bords ; smash : goût du smash ; feinte : goût de la feinte.
function choisir(p, s) {
  const r = s.pr, T = s.T; let type, u; const haut = r.or && alea() < (p.vue + 1) / 2;
  if (T.mode === 'bacs' && s.cible) { const c = s.cible; type = c.z > 5 ? 'degage' : c.z < 2 ? 'amorti' : haut && alea() < p.smash ? 'smash' : 'tendu'; u = c.x / (T.largeA - 0.24); if (type === 'tendu') u = Math.sign(u); }
  else if (T.mode === 'dictee' && s.ordre) { type = s.ordre.type; u = s.ordre.cote * 0.8; }
  else if (T.mode === 'patron') { type = haut && alea() < 0.4 + p.smash * 0.6 ? 'smash' : alea() < p.vue ? 'tendu' : 'degage'; const vise = s.robot.x + s.robot.sens * 0.5 * p.vue; u = borne(vise / (T.largeA - 0.24), -1, 1); if (type === 'tendu') u = Math.sign(u) || 1; }
  else {
    const o = s.O.slice().sort((a, b) => a.z - b.z)[0], fond = Math.max(...s.O.map(q => q.z)); if (haut && r.haut.z > -5.2 && alea() < p.smash) type = 'smash'; else if (alea() < p.vue) type = o.z > 3.9 ? 'amorti' : fond < 3 ? 'degage' : alea() < 0.45 ? 'degage' : alea() < 0.5 ? 'amorti' : 'tendu'; else type = alea() < 0.6 ? 'degage' : alea() < 0.6 ? 'amorti' : 'tendu';
    if (alea() < p.vue) { if (s.O.length > 1) u = alea() < 0.6 ? 0 : (alea() < 0.5 ? -1 : 1) * p.ligne; else u = (s.O[0].x > 0.15 ? -1 : s.O[0].x < -0.15 ? 1 : alea() < 0.5 ? -1 : 1) * p.ligne; } else u = (alea() * 2 - 1) * p.ligne;
    if (T.vent) u -= s.vent * p.vue * ({ degage: 0.62, amorti: 0.3, tendu: 0.2, smash: 0.1 })[type] / 1.1; if (type === 'tendu') u = Math.sign(u) || 1;
  }
  if (alea() < p.bevue * (T.mode === 'dictee' ? 2.5 : 1)) type = ['degage', 'amorti', 'tendu', 'smash'][Math.floor(alea() * 4)];
  return { type, u: borne(u + gauss() * p.angle, -1, 1), k: type === 'smash' ? 'haut' : haut ? 'haut' : 'bas' };
}
function jouer(p, n, graine, tMax) {
  const s = J.creer(n, graine), T = s.T; J.lancer(s); let vu = null, plan = null, quand = 9e9, tap = 0; const phases = {}; s.fins = []; let ph = '';
  while (!s.fini && s.t < (tMax || 600)) {
    if (p.marteau) { if (s.t >= tap) { tap = s.t + (p.hasard ? 0.12 + alea() * p.marteau * 2 : p.marteau); const L = p.gestes, k = L[Math.floor(alea() * L.length)]; J.frapper(s, k, p.cote ? alea() * 2 - 1 : 0, false); } }
    else if (s.ph === 'servN') { if (s.tp > 0.7) J.frapper(s, alea() < 0.8 ? 'degage' : 'amorti', (alea() * 2 - 1) * p.ligne * 0.7); }
    else if (J.enVol(s) && s.pr && s.pr.bas) {
      if (vu !== s.v) { vu = s.v; plan = null; if (alea() >= p.oubli && !(p.vue > 0.4 && !s.pr.dedans && alea() < p.vue)) { plan = choisir(p, s); if (plan.k === 'haut' && !s.pr.haut) plan.k = 'bas'; quand = s.t + Math.max(p.retard + Math.abs(gauss()) * 0.05, s.pr[plan.k].t / T.tv + gauss() * p.rate); } }
      if (plan && s.t >= quand) { J.frapper(s, plan.type, plan.u, alea() < p.feinte); plan = null; }
    }
    s.evt.length = 0; J.pas(s, 1 / 120); if (s.ph !== ph) { ph = s.ph; if (ph === 'point') s.fins.push([s.msg, s.ech]); } phases[s.ph] = Math.max(phases[s.ph] || 0, s.tp); if (!isFinite(s.moi.x + (s.v ? s.v.x + s.v.y : 0))) throw new Error('valeur perdue, niveau ' + n + ', graine ' + graine);
  }
  s.phases = phases; return s;
}
const PROFILS = {
  adroit: { rate: 0.042, retard: 0.24, oubli: 0.004, vue: 0.85, bevue: 0.01, ligne: 0.86, smash: 0.8, angle: 0.06, feinte: 0.3 },
  moyen: { rate: 0.078, retard: 0.31, oubli: 0.025, vue: 0.4, bevue: 0.06, ligne: 0.65, smash: 0.55, angle: 0.15, feinte: 0.08 },
  maladroit: { rate: 0.105, retard: 0.38, oubli: 0.05, vue: 0.15, bevue: 0.12, ligne: 0.5, smash: 0.35, angle: 0.22, feinte: 0 },
};
if (MODE === 'blocage') {
  const M = {}; let pire = 0; for (let i = 0; i < K; i++) for (let n = 0; n < 20; n++) for (const p of [PROFILS.adroit, PROFILS.maladroit, { marteau: 1e9, gestes: ['degage'] }]) { const s = jouer(p, n, 900 + i * 37 + n, 900); if (!s.fini) { console.log('KO niveau', n + 1, 'pas fini en 900 s, phase', s.ph); process.exitCode = 1; } pire = Math.max(pire, s.t); for (const k in s.phases) M[k] = Math.max(M[k] || 0, s.phases[k]); }
  console.log(K * 60, 'niveaux joués, le plus long :', Math.round(pire) + ' s ; durée la plus longue de chaque phase (s) :', JSON.stringify(M, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v));
} else if (MODE === 'marteau') {
  let pire = [0, 0, '']; const G = { toucher: ['amorti'], haut: ['degage'], bas: ['smash'], plat: ['tendu'], mele: ['amorti', 'degage', 'smash', 'tendu'] };
  for (const q in G) for (const h of [0, 1]) for (const c of [0.08, 0.15, 0.25, 0.4, 0.6, 0.8, 1, 1.2, 1.5, 1.8, 2.2, 2.7]) { let v = 0, m = 0; for (let i = 0; i < K; i++) { const s = jouer({ marteau: c, hasard: h, gestes: G[q], cote: h }, 0, 300 + i * 17); if (s.reussi) v++; m = Math.max(m, J.score(s)); } const r = Math.round(100 * v / K); if (r > pire[0]) pire = [r, m, q + (h ? ' au hasard' : ' fixe') + ' ' + c]; if (r > 8 || m > 1200) console.log(q, h ? 'au hasard' : 'fixe', c + ' s :', r + ' % de réussite, score au plus', m); }
  console.log('pire marteleur :', pire[2], pire[0] + ' %, score au plus', pire[1]);
} else if (!SEUL) { for (const nom in PROFILS) require('child_process').spawn(process.execPath, [__filename, K, process.argv[3] || '{}', nom], { stdio: 'inherit' });   // un processus par profil
} else for (const nom in PROFILS) {
  if (SEUL !== nom) continue; const p = PROFILS[nom], DETAIL = process.env.DETAIL, L = [], fins = [], temps = [], tot = [];
  for (let n = 0; n < 13; n++) { let v = 0, t = 0; const S = [], F = {}; let e = 0, ne = 0; for (let i = 0; i < K; i++) { const s = jouer(p, n, 5000 + i * 131 + n * 7); t += s.t; for (const [m, q] of s.fins) { F[m] = (F[m] || 0) + 1; e += q; ne++; } if (s.reussi) { v++; S.push(J.score(s) / (1 + n / 2)); } } if (DETAIL) console.log(nom, n + 1, 'frappes par échange', (e / ne).toFixed(1), JSON.stringify(F)); S.sort((a, b) => a - b); L.push([v / K, t / K, S]); }
  // La partie complète se déduit des taux : chaque niveau est joué à neuf, seul le résultat ouvre le suivant.
  let reste = 1; const att = L.map(l => { const a = reste; reste *= l[0]; return a; });
  console.log(nom.padEnd(10), 'par niveau (réussite %, durée s, score d\'une réussite ramené au niveau 1 : médiane, 9e décile) :\n  ', L.map((l, i) => `${i + 1}: ${Math.round(100 * l[0])}% ${Math.round(l[1])}s ${l[2].length ? Math.round(l[2][l[2].length >> 1]) + '/' + Math.round(l[2][Math.floor(l[2].length * 0.9)]) : '-'}`).join(' | '));
  console.log('   atteint le niveau 3 :', Math.round(100 * att[2]) + ' %, le 5 :', Math.round(100 * att[4]) + ' %, le 8 :', Math.round(100 * att[7]) + ' %, le 11 :', Math.round(100 * att[10]) + ' % ; durée moyenne d\'une partie :', Math.round(L.reduce((x, l, i) => x + att[i] * l[1], 0)) + ' s');
}
