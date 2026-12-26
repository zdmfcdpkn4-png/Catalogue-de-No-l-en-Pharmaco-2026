// Étalonnage du kayak en eau vive (arcade/jeux/kayak.js) par simulation, sans navigateur : des kayakistes simulés enchaînent les descentes jusqu'à leur
// premier échec. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/kayak-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/kayak-etalon.js niveaux [descentes] [1,2,3]     chaque niveau seul : réussite, temps, style, points
// node outils/arcade/kayak-etalon.js marteleur [descentes] [1,2]     ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/kayak-etalon.js preuve [descentes] [niveaux]    rien ne se bloque : gestes au hasard, arrêt le plus long, descente toujours finie
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.KAYAK || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'kayak.js'));
const J = PharmacoArcadeNiveaux.kayak._coeur;
let g = 20261225; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sd (rad) : erreur de cap ; ret (s) : retard du geste ; oubli : décisions manquées ; cad (s) : temps entre deux coups de pagaie ;
// aveugle : part des moments où l'obstacle n'est pas vu ; renonce : part des portes rouges et des objets laissés ; audace : cherche les points de style ; canon : part des départs canon réussis.
const PROFILS = {
  adroit: { rea: .1, sd: .1, ret: .08, oubli: .03, cad: .7, aveugle: .03, renonce: .03, audace: 1, canon: .4 },
  moyen: { rea: .17, sd: .24, ret: .16, oubli: .12, cad: .75, aveugle: .14, renonce: .14, audace: 0, canon: .12 },
  maladroit: { rea: .27, sd: .42, ret: .24, oubli: .25, cad: .98, aveugle: .32, renonce: .3, audace: 0, canon: .03 },
  parfait: { rea: .05, sd: 0, ret: .02, oubli: 0, cad: .7, aveugle: 0, renonce: 0, audace: 1, canon: 1 }, // sans une erreur de geste : situe le haut de l'échelle
};
function descente(p, n, graine, f, mem, elan) {
  const s = J.creer(n, graine, mem, elan), canon = alea() < p.canon ? .14 + .2 * alea() : 9; let td = 0, file = [], b = 0, o = {}, bloc = -1, app = 0; const sans = {}; for (const q of s.T.portes) if (q.s < 0 && alea() < p.renonce * f) sans[q.n] = 1; for (const q of s.T.objets) if (alea() < p.renonce * f * .8) sans['o' + q.id] = 1;
  let gard = 0; while (!s.fini && gard++ < 40000) {
    const t = gard * J.PAS, k = Math.floor(t / 1.1); if (k !== bloc) { bloc = k; o = { sans, cad: p.cad * (.85 + .3 * alea()), aveugle: alea() < p.aveugle * f, audace: p.audace && alea() < .8 }; }
    if (t >= td) { td = t + p.rea * f * (.6 + .8 * alea()); if (alea() >= p.oubli * f) { const c = J.conseil(s, o); b = b * .55 + gauss() * p.sd * f * .8; file.push([t + p.ret * f, c.dh + b + s.k.h, c.pag, c.app]); } }
    if (!s.canon && s.dep <= 0 && s.t >= canon && s.t < .37) J.pagayer(s, 1); while (file.length && file[0][0] <= t) { const q = file.shift(); s.vire = J.angle(q[1] - s.k.h) - s.k.dh; if (q[2] && s.k.der > .38 && s.dep <= 0 && s.t > .38) J.pagayer(s, q[2]); app = q[3]; } s.appui = app;
    J.unPas(s); s.evt.length = 0;
  } return s;
}
const MARTEAUX = {
  'rien': null, 'appui tenu sans cesse': s => { s.appui = 1; }, 'droite et gauche, 6 coups par seconde': (s, m) => { if (m.n % 10 === 0) J.pagayer(s, m.n % 20 ? 1 : -1); }, 'droite et gauche, 2 coups par seconde': (s, m) => { if (m.n % 30 === 0) J.pagayer(s, m.n % 60 ? 1 : -1); },
  'toujours à gauche, 3 par seconde': (s, m) => { if (m.n % 20 === 0) J.pagayer(s, -1); }, 'toujours à droite, 1 par seconde': (s, m) => { if (m.n % 60 === 0) J.pagayer(s, 1); },
  'touches au hasard': (s, m) => { if (m.n >= m.t) { m.t = m.n + 6 + alea() * 14; const a = alea(); s.appui = 0; if (a < .6) J.pagayer(s, alea() < .5 ? -1 : 1); else if (a < .75) s.appui = alea() < .5 ? -1 : 1; } },
  'doigt agité partout': (s, m) => { if (m.n % 9 === 0) s.vire = (alea() - .5) * 1.6; }, 'zigzag régulier': s => { s.vire = Math.sin(s.t * 2.4) * .06; }, 'zigzag et coups': (s, m) => { s.vire = Math.sin(s.t * 1.5) * .04; if (m.n % 45 === 0) J.pagayer(s, m.n % 90 ? 1 : -1); },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0, n: 0 }; while (!s.fini && m.n++ < 60000) { if (f) f(s, m); J.unPas(s); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graine = () => 1 + Math.floor(alea() * 1e9), med = (T, u) => T.sort((a, b) => a - b)[Math.floor((T.length - 1) * (u === undefined ? .5 : u))];
// Médailles de la salle, en part du parfait (2 500) : bronze, argent 75 %, or 90 %, platine 98 %.
const MED = v => v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0, medailles = M => { const t = M[0] + M[1] + M[2] + M[3] || 1; return 'bronze ' + M.map(x => Math.round(100 * x / t)).join(' / ') + ' platine'; };
module.exports = { descente, marteler, PROFILS, MARTEAUX, J };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], Array.from({ length: 12 }, (_, i) => i))) { console.log('niveau', n + 1, J.plan(n).titre, '|', J.plan(n).objectif); for (const nom of ['maladroit', 'moyen', 'adroit', 'parfait']) { const M = [0, 0, 0, 0]; let mm = 0, r = 0, sc = 0, mx = 0, to = 0, de = 0; const T = [], S = [], F = [], P = {}; for (let i = 0; i < K; i++) { const s = descente(PROFILS[nom], n, graine(), nom === 'parfait' ? 1 : formeDe(), {}, nom === 'adroit' && alea() < .33), ty = s.p.type; r += s.reussi; T.push(s.t); mm += J.moyenne(s) / K; if (s.reussi) S.push(s.style); F.push(ty === 'course' || ty === 'finale' ? s.place || 9 : ty === 'surf' ? s.surf : ty === 'chrono' ? s.t : ty === 'crue' ? s.k.z - s.front.z : ty === 'grotte' ? s.lampe : s.faits); to += s.touches; de += s.dess || s.chutes || 0; for (const c in s.par) P[c] = (P[c] || 0) + s.par[c] / K; if (s.reussi) { const v = J.score(s) / s.p.coef; sc += v; mx = Math.max(mx, v); M[MED(v)]++; } }
      console.log('  ', nom.padEnd(10), (Math.round(100 * r / K) + '%').padStart(4), 'faits', [.1, .25, .5, .75, .9].map(u => +med(F, u).toFixed(1)).join(' '), '| t', med(T).toFixed(0) + 's | style', [.25, .5, .67, .97].map(u => Math.round(med(S, u))).join(' '), '| touches', (to / K).toFixed(1), 'dess', (de / K).toFixed(1), '| score', r ? Math.round(sc / r) + ' (' + Math.round(mx) + ')' : '-', '|', medailles(M), '| x' + mm.toFixed(1), '|', Object.entries(P).map(([a, b]) => a + ' ' + Math.round(b)).join(', ')); } }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 80); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graine()), v = J.score(s) / s.p.coef; r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(38), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 40); let pire = 0, nb = 0, ko = 0, qui = ''; for (const n of nivs(process.argv[4], Array.from({ length: 23 }, (_, i) => i))) { const noms = Object.keys(MARTEAUX); for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; if (s.pire > pire) { pire = s.pire; qui = 'niveau ' + (n + 1) + ', ' + noms[i % noms.length]; } if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.k.x + s.k.z + s.k.h)) ko++; } } console.log(nb, 'descentes au hasard, immobilité la plus longue', pire.toFixed(2), 's (' + qui + '),', ko, 'anomalie(s)'); process.exit(ko || pire > 2 ? 1 : 0);
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0), M = [0, 0, 0, 0]; let temps = 0, pts = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; let elan = false; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = descente(PROFILS[nom], n, graine(), f * (.92 + alea() * .16), mem, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0, M: [0, 0, 0, 0] }; r.j++; r.t += s.t; temps += s.t; const v = Math.min(3000 * s.p.coef, J.score(s)); pts += v; if (!s.reussi) break; r.g++; r.sc += v / s.p.coef; r.x = Math.max(r.x, v / s.p.coef); const q = MED(v / s.p.coef); M[q]++; r.M[q]++; elan = q > 1; } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   médailles des niveaux réussis (%, bronze / argent / or / platine) :', medailles(M), '| par niveau :', par.slice(0, 12).map((r, i) => (i + 1) + ': ' + medailles(r.M).replace(/[a-z]+ ?/g, '').trim()).join(' | ')); console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | ')); }
  }
}
