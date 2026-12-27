// Étalonnage du grand prix des chariots (arcade/jeux/chariots.js) par simulation, sans navigateur : des pilotes simulés enchaînent les courses jusqu'à
// leur premier échec. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/chariots-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/chariots-etalon.js niveaux [courses] [1,2,3]     chaque niveau seul : réussite, temps, style, points
// node outils/arcade/chariots-etalon.js marteleur [courses] [1,2]     ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/chariots-etalon.js preuve [courses] [niveaux]    rien ne se bloque : gestes au hasard, arrêt le plus long, course toujours finie
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.CHARIOTS || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'chariots.js'));
const J = PharmacoArcadeNiveaux.chariots._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sd : erreur de guidon ; ret (s) : retard du geste ; oubli : décisions manquées ; der : part des virages pris en dérapage ;
// dose : écart sur la seringue ; aveugle : part des obstacles pas vus à temps ; audace : part des tapis tentés.
const PROFILS = {
  adroit: { rea: .07, sd: .1, ret: .05, oubli: .02, der: .97, dose: .07, aveugle: .04, audace: .95 },
  moyen: { rea: .13, sd: .24, ret: .1, oubli: .1, der: .7, dose: .17, aveugle: .16, audace: .6 },
  maladroit: { rea: .22, sd: .42, ret: .17, oubli: .22, der: .32, dose: .3, aveugle: .34, audace: .3 },
};
function course(p, n, graine, f, mem) {
  const s = J.creer(n, graine, mem); let td = 0, file = [], b = 0, o = {}, vir = -1; s.pire = 0; const tirer = () => { o = { dose: 1 + gauss() * p.dose * f, aveugle: alea() < p.aveugle * f, audace: alea() < p.audace, derape: alea() < p.der }; };
  tirer(); let gard = 0;
  while (!s.fini && gard++ < 40000) {
    if (s.inter) { J.suivante(s); td = 0; file = []; continue; } const k = Math.floor(s.j.z / 45); if (k !== vir) { vir = k; tirer(); }
    if (s.t >= td) { td = s.t + p.rea * f * (.6 + .8 * alea()); if (alea() >= p.oubli * f) { const c = J.conseil(s, o); b = b * .6 + gauss() * p.sd * f * .8; file.push([s.t + p.ret * f, Math.max(-1, Math.min(1, c.dir + b)), c.der]); } }
    while (file.length && file[0][0] <= s.t) { const q = file.shift(); s.dir = q[1]; s.derape = q[2]; }
    J.unPas(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0;
  } return s;
}
const MARTEAUX = {
  'rien': null, 'dérapage tenu sans cesse': s => { s.derape = true; }, 'dérapage à 6 coups par seconde': s => { s.derape = s.t * 6 % 1 < .5; }, 'dérapage à 1 coup par seconde': s => { s.derape = s.t % 1 < .85; },
  'guidon à fond à droite': s => { s.dir = 1; }, 'guidon à droite, dérapage tenu': s => { s.dir = 1; s.derape = true; },
  'touches au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .12 + alea() * .2; s.dir = Math.floor(alea() * 3) - 1; s.derape = alea() < .5; } }, 'doigt agité partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .16; s.dir = alea() * 2 - 1; s.derape = alea() < .3; } },
  'zigzag régulier': s => { s.dir = Math.sign(Math.sin(s.t * 6)); s.derape = Math.sin(s.t * 3) > 0; }, 'petits zigzags sans déraper': s => { s.dir = .6 * Math.sign(Math.sin(s.t * 9)); },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0 }; s.pire = 0; let k = 0; while (!s.fini && k++ < 60000) { if (s.inter) { J.suivante(s); m.t = 0; continue; } if (f) f(s, m); J.unPas(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graine = () => 1 + Math.floor(alea() * 1e9), med = T => T.sort((a, b) => a - b)[Math.floor(T.length / 2)];
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle le jeu, sel le joueur simulé.
const PROFILS_E = Object.assign({ expert: { rea: .06, sd: .07, ret: .04, oubli: .01, der: .99, dose: .05, aveugle: .02, audace: .98 } }, PROFILS);
module.exports = { course, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, gr, sel, forme) { g = sel; const s = course(p, n, gr, forme || formeDe(), {}); return { score: J.score(s), reussi: s.reussi, t: s.tt }; } } };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, st = 0, sc = 0, mx = 0, do_ = 0, ch = 0; const T = [], Q = []; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, graine(), formeDe(), {}); r += s.reussi; T.push(s.tt); Q.push(s.p.type === 'finale' ? s.placeF : s.p.type === 'lift' ? s.im + 1 : s.p.type === 'fragile' ? s.charge : s.place); st += s.style; do_ += s.st.doses; ch += s.nch; if (s.reussi) { const v = J.score(s) / s.p.coef; sc += v; mx = Math.max(mx, v); } } Q.sort((a, b) => a - b); L.push(`${nom} ${Math.round(100 * r / K)}% [${[.1, .25, .5, .75, .9].map(u => Q[Math.floor(u * (K - 1))]).join(' ')}] ${med(T).toFixed(1)}s st${Math.round(st / K)} d${(do_ / K).toFixed(1)} ch${(ch / K).toFixed(1)} ${r ? Math.round(sc / r) + ' (' + Math.round(mx) + ')' : '-'}`); } console.log(String(n + 1).padStart(2), J.plan(n).titre.slice(0, 14).padEnd(14), '|', L.join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 80); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graine()), v = J.score(s) / s.p.coef; r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(32), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 40); let pire = 0, nb = 0, ko = 0; for (const n of nivs(process.argv[4], Array.from({ length: 20 }, (_, i) => i))) { const noms = Object.keys(MARTEAUX); for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; pire = Math.max(pire, s.pire); if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.j.x)) ko++; } } console.log(nb, 'courses au hasard, arrêt le plus long', pire.toFixed(2), 's,', ko, 'anomalie(s)'); process.exit(ko || pire > 2 ? 1 : 0);
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, graine(), f * (.92 + alea() * .16), mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.tt; temps += s.tt; const v = Math.min(3000 * s.p.coef, J.score(s)); pts += v; if (!s.reussi) break; r.g++; r.sc += v / s.p.coef; r.x = Math.max(r.x, v / s.p.coef); } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | ')); }
  }
}
