// Étalonnage de la voltige au grappin (arcade/jeux/seringue.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur premier échec.
// Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/seringue-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/seringue-etalon.js niveaux [essais] [1,2,3]     chaque niveau seul : réussite, style, score ramené au niveau 1, médailles, durée
// node outils/arcade/seringue-etalon.js ref [essais] [1,2,3]         style de référence REF, à recopier dans le jeu
// node outils/arcade/seringue-etalon.js marteleur [essais] [1]       ce que gagne celui qui martèle à cadence fixe ou au hasard, tient toujours ou ne touche à rien
// node outils/arcade/seringue-etalon.js preuve [essais]              rien ne se bloque : gestes au hasard, chaque niveau finit, durée la plus longue
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
require(process.env.SERINGUE ? path.resolve(process.env.SERINGUE) : path.join(__dirname, '..', '..', 'arcade', 'jeux', 'seringue.js'));
const J = PharmacoArcadeNiveaux.seringue._coeur, R = J.REGL;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// tl (s) : erreur du moment du lâcher ; ta, sa (s) : retard moyen et dispersion de l'accroche après l'entrée à portée ; oubli : part des accroches franchement en retard ;
// tour : part des vols où l'on attend la fin du salto avant de se raccrocher.
const PROFILS = {
  adroit: { tl: .036, ta: .1, sa: .05, oubli: .006, tour: .62 },
  moyen: { tl: .068, ta: .17, sa: .08, oubli: .03, tour: .22 },
  maladroit: { tl: .115, ta: .25, sa: .12, oubli: .07, tour: .03 },
};
function jouer(p, n, graine, f, mem, elan) {
  const s = J.creer(n, graine, mem || {}, elan); let vol = null, fil = null, k = 0; const noir = s.p.noir ? 1.12 : 1; f *= noir;
  while (!s.fini && k++ < 60000) {
    if (s.ph === 'attente') { if (s.tp > .5) J.poser(s); }
    else if (s.ph === 'jeu') {
      if (s.mode === 'fil') {
        vol = null; const c = s.k; if (!fil || fil.k !== c || fil.w !== c.pris) fil = { k: c, w: c.pris, e: gauss() * p.tl * f + (alea() < .5 ? 0 : p.tl * .2), t0: s.t }; if (s.auto && s.t - fil.t0 > .25) J.poser(s);
        // Lâche quand le corps passera l'angle parfait, à son erreur de temps près.
        const phi = s.a * c.dir, vit = s.w * c.dir; if (vit > .3 && s.doigt) { const reste = (J.ideal(s.p) - phi) / vit; if (reste + fil.e <= 0) { J.lever(s); fil = null; } }
      } else if (s.mode === 'vol') {
        fil = null; if (!vol) vol = { vu: null, d: Math.max(.03, p.ta * f + gauss() * p.sa * f) + (alea() < p.oubli * f ? .45 : 0), tour: alea() < p.tour && s.q !== 'rate' };
        const c = J.cible(s); if (c && vol.vu === null) vol.vu = s.t; if (s.doigt && !s.arme) J.lever(s);
        if (vol.vu !== null && s.t - vol.vu >= vol.d && c && !s.doigt) { const fini = s.tv > R.debutTour + R.tour, d = Math.hypot(c.x - s.x, c.y - s.y); if (!vol.tour || fini || d > s.p.R * .9 && s.vy < 0 && s.t - vol.vu > .15) J.poser(s); }
      } else if (s.mode === 'tapis') { if (!s.doigt) { vol = null; if (!fil || fil.tap !== s.tap) fil = { tap: s.tap, t0: s.t, e: gauss() * p.tl * f }; if (s.t - fil.t0 > p.ta * f) J.poser(s); } else if (s.g >= R.charge * .82 + (fil && fil.e || 0)) { J.lever(s); fil = null; } }
      else if (s.doigt) J.lever(s);
    }
    J.unPas(s); if (s.journal) for (const e of s.evt) s.journal.push(e); s.evt.length = 0;
  } return s;
}
const appui = (s, on) => { if (on && !s.doigt) J.poser(s); if (!on && s.doigt) J.lever(s); };
const cadence = (T, part) => (s, m) => appui(s, (s.t + m.ph) % T < T * part);
const MARTEAUX = { 'rien': null, 'toujours tenu': s => { if (!s.doigt) J.poser(s); } };
for (const T of [.12, .2, .33, .5, .7, .9, 1.1, 1.3, 1.45, 1.6, 1.8, 2.2]) for (const q of [.35, .5, .65]) MARTEAUX['cadence ' + T + ' s, tenu ' + q * 100 + ' %'] = cadence(T, q);
MARTEAUX['au hasard, vif'] = (s, m) => { if (s.t >= m.t) { m.t = s.t + .06 + alea() * .3; appui(s, !s.doigt); } }; MARTEAUX['au hasard, lent'] = (s, m) => { if (s.t >= m.t) { m.t = s.t + .25 + alea() * 1.1; appui(s, !s.doigt); } };
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0, ph: alea() * 3 }; let k = 0; while (!s.fini && k++ < 60000) { if (f) f(s, m); J.unPas(s); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graine = () => 1 + Math.floor(alea() * 1e9), pts = s => J.score(s) / s.p.coef, med = v => v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0, DOUZE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
module.exports = { jouer, marteler, PROFILS, MARTEAUX, J };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 150); for (const n of nivs(process.argv[4], DOUZE)) for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, sc = 0, t = 0; const S = [], MD = [0, 0, 0, 0], st = { parfaits: 0, saltos: 0, flacons: 0, ras: 0, sautes: 0, chutes: 0 }; for (let i = 0; i < K; i++) { const s = jouer(PROFILS[nom], n, graine(), formeDe()); t += s.t; for (const c in st) st[c] += s.st[c]; if (s.reussi) { r++; sc += pts(s); MD[med(pts(s))]++; S.push(s.style); } } S.sort((a, b) => a - b); const u = (A, x) => A.length ? Math.round(A[Math.floor(x * (A.length - 1))]) : '-';
      console.log(String(n + 1).padStart(2), nom.padEnd(9), (Math.round(100 * r / K) + '%').padStart(4), '| style', [.1, .5, .9].map(x => u(S, x)).join(' '), '| score', r ? Math.round(sc / r) : '-', '| méd %', MD.map(x => Math.round(100 * x / (r || 1))).join(' '), '|', Math.round(t / K) + ' s |', Object.entries(st).map(([c, v]) => c.slice(0, 6) + ' ' + (v / K).toFixed(1)).join(', ')); }
  } else if (MODE === 'ref') { // style de référence : l'or (1250 points de voltige sur 1500) à un tiers des réussites de l'adroit
    const K = +(process.argv[3] || 300); console.log(nivs(process.argv[4], DOUZE).map(n => { const S = []; for (let i = 0; i < K; i++) { const s = jouer(PROFILS.adroit, n, graine(), formeDe(), {}, i % 3 === 0); if (s.reussi) S.push(s.style); } S.sort((a, b) => a - b); return Math.round(S[Math.floor(S.length * .67)] / .8333 / 50) * 50; }).join(', '));
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 60); let mal = 0; for (const n of nivs(process.argv[4], [0])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0, du = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graine()), v = pts(s); r += s.reussi; t += v; du += s.t; mx = Math.max(mx, v); } const ko = n === 0 && (r / K > .2 || t / K > 1200); mal += ko; console.log(ko ? 'KO' : '  ', 'niveau', n + 1, nom.padEnd(28), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx) + ',', Math.round(du / K) + ' s'); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 40), noms = Object.keys(MARTEAUX); let nb = 0, ko = 0, long = 0, ou = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = i % 3 ? marteler(n, MARTEAUX[noms[(i * 7 + n) % noms.length]], graine()) : jouer(PROFILS[['maladroit', 'moyen', 'adroit'][i % 9 / 3 | 0]], n, graine(), 1); nb++; if (!s.fini || !Number.isFinite(s.x + s.y + s.style)) { ko++; console.log('anomalie', n + 1, s.ph, s.mode, s.x, s.y); } if (s.t > long) { long = s.t; ou = n + 1; } } console.log(nb, 'niveaux joués, plus long', long.toFixed(0), 's (niveau ' + ou + '),', ko, 'anomalie(s)'); process.exit(ko ? 1 : 0);
  } else {
    const K = +(MODE || 200); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(18).fill(0), MD = [0, 0, 0, 0], D = []; let tot = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; let elan = false, du = 0; for (let n = 0; n < 40; n++) { if (n < 18) att[n]++; const s = jouer(PROFILS[nom], n, graine(), f * (.92 + alea() * .16), mem, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; du += s.t; const v = pts(s); tot += v * s.p.coef; if (!s.reussi) break; MD[med(v)]++; elan = v >= 2250; r.g++; r.sc += v; } D.push(du); }
      D.sort((a, b) => a - b); const t = MD.reduce((a, b) => a + b, 0) || 1;
      console.log(nom.padEnd(10), 'durée de partie, médiane', Math.round(D[K >> 1]), 's, 9 sur 10 sous', Math.round(D[Math.floor(K * .9)]), 's | score', Math.round(tot / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   médailles des niveaux réussis : bronze, argent, or, platine (%) :', MD.map(x => (100 * x / t).toFixed(0)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | ')); }
  }
}
