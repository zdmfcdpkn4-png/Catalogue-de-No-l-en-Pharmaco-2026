// Étalonnage de la voile (arcade/jeux/voile.js) par simulation, sans navigateur : des barreurs simulés enchaînent les régates jusqu'à leur premier échec.
// Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/voile-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/voile-etalon.js niveaux [régates] [1,2,3]     chaque niveau seul : réussite, marque, durée, médailles
// node outils/arcade/voile-etalon.js marteleur [régates] [1,2]     ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/voile-etalon.js preuve [régates] [niveaux]    rien ne se bloque : gestes au hasard, régate toujours finie, durée au plus double
// node outils/arcade/voile-etalon.js montee [régates] [niveaux]    ce qui grandit d'un niveau à l'autre, la régate sans faute, avec une puis deux erreurs, quatre profils
// node outils/arcade/voile-etalon.js choisir [niveaux] [tirages] [régates]   ce que donne chaque tirage, pour remplir TIRAGES
// node outils/arcade/voile-etalon.js score [régates]               le score du haut : il monte à chaque réussite annoncée, d'autant ; sous mille avant l'objectif
// node outils/arcade/voile-etalon.js retard [régates]              les profils avec un écran en retard de 0, 40 et 80 ms, juge recentré puis non
// Partout, la régate est celle du jeu : même tirage à chaque essai (TIRAGES) ; seul le barreur varie. AU_HASARD=1 : un tirage neuf à chaque régate.
const path = require('path'), graineNiveau = Function(require('fs').readFileSync(path.join(__dirname, '..', '..', 'arcade', 'socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(); globalThis.PharmacoSocle = { W: 360, graineNiveau }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.VOILE || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'voile.js'));
const J = PharmacoArcadeNiveaux.voile._coeur;
let g = 20261226; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sd (rad) : erreur de cap, qui traîne ; ret (s) : retard du geste ; oubli : décisions manquées ; aveugle : part des objets pas vus ;
// app : part des risées où l'équipage sort au rappel, ta et dta : décalage du geste et son écart (s) ; marge et dm (m) : marge visée à la bouée ; bande, db : part de la largeur où il vire.
const PROFILS = {
  adroit: { rea: .1, sd: .07, ret: .07, oubli: .03, aveugle: .03, app: .97, ta: .0, dta: .15, marge: 1.05, dm: .5, bande: .77, db: .09, canon: .45 },
  moyen: { rea: .17, sd: .17, ret: .14, oubli: .1, aveugle: .13, app: .84, ta: .08, dta: .25, marge: 1.9, dm: .95, bande: .7, db: .17, canon: .12 },
  maladroit: { rea: .27, sd: .32, ret: .22, oubli: .22, aveugle: .3, app: .6, ta: .18, dta: .4, marge: 2.4, dm: 1.6, bande: .62, db: .26, canon: .03 },
  parfait: { rea: .05, sd: 0, ret: .02, oubli: 0, aveugle: 0, app: 1, ta: 0, dta: .03, marge: .95, dm: 0, bande: .8, db: 0, canon: 1 }, // sans une erreur de geste : situe le haut de l'échelle
};
function regate(p, n, graine, f, mem, elan, o) {
  o = o || {}; const ER = (o.erreurs || []).slice(); let rate = -1;   // une erreur : un rappel manqué et le cap de travers pendant une demi-seconde
  const s = J.creer(n, graine, mem || {}, elan), b = s.j, sans = {}, plan = {}; let td = 0, file = [], e = 0, app = false, marge = p.marge, bande = p.bande, gb = -9, gard = 0, t1 = alea() < p.canon ? .12 + .22 * alea() : 9, lache = 9;
  for (const q of s.B) if (alea() < p.aveugle * f * .6) sans['b' + q.i + q.z] = 1; for (const q of s.D) if (alea() < p.aveugle * f * .6) sans['d' + q.i] = 1; for (const q of s.K) if (alea() < p.aveugle * f * .5) sans['k' + q.i] = 1; for (const q of s.R) if (alea() < p.aveugle * f * .5) sans['r' + q.i] = 1;
  while (!s.fini && gard++ < 40000) {
    if (Math.floor(b.z / 20) !== gb) { gb = Math.floor(b.z / 20); marge = Math.max(-.6, p.marge + gauss() * p.dm * f); bande = Math.min(1.1, Math.max(.2, p.bande + gauss() * p.db * f)); }
    if (s.t >= td) { td = s.t + p.rea * f * (.6 + .8 * alea()); if (alea() >= p.oubli * f) { const c = J.conseil(s, b, { sans, marge, bande }); e = e * .75 + gauss() * p.sd * f * .66; if (Math.abs(c.cap - b.cap) > .05 || p.sd > .1) file.push([s.t + p.ret * f, c.cap + e]);
      const q = c.risee; if (q && !plan[q.i] && c.te < .9) plan[q.i] = { oui: alea() < p.app / Math.sqrt(f), t: s.t + c.te + (p.ta + gauss() * p.dta) * f + (o.ecran || 0) }; if (q && plan[q.i] && ER.length && b.z > ER[0] * s.L) { ER.shift(); plan[q.i].oui = false; plan[q.i].t = 1e9; rate = s.t + .5; J.barrer(s, b.x > 0 ? -.45 : .45); } if (s.t < rate) file = []; } }
    while (file.length && file[0][0] <= s.t) J.barrer(s, file.shift()[1] - b.cap);
    /* Le rappel, risée par risée ; entre deux, on souffle. Une gîte dans le rouge se voit : on finit par réagir. */
    let on = false; for (const q of s.R) { const a = plan[q.i]; if (a && a.oui && !q.clos && s.t >= a.t && s.t < a.t + 2.6) on = true; } if (Math.abs(b.gi) > .8) { lache += J.PAS; if (lache > .35 * f + p.ret) on = on || p.app > .5; } else if (Math.abs(b.gi) < .35) lache = 0;
    if (t1 < 9 && s.tt >= t1 && s.tt < t1 + .4 && s.dep <= 0) on = true; J.presser(s, b, on); J.unPas(s); if (o.log) o.log(s); s.evt.length = 0;
  } return s;
}
const MARTEAUX = {
  'rien': null, 'doigt posé sans bouger': s => J.presser(s, s.j, true), 'appuis, 6 par seconde': s => J.presser(s, s.j, s.t * 6 % 1 < .5), 'appuis, 1 par seconde': s => J.presser(s, s.j, s.t % 1 < .6), 'appuis longs, toutes les 2 s': s => J.presser(s, s.j, s.t % 2 < 1.4),
  'tout à droite': s => { J.presser(s, s.j, true); J.barrer(s, .02); }, 'touches au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .12 + alea() * .4; m.d = Math.floor(alea() * 3) - 1; J.presser(s, s.j, alea() < .5); } J.barrer(s, m.d * .012); },
  'doigt agité partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .15; J.barrer(s, (alea() - .5) * 1.8); J.presser(s, s.j, alea() < .8); } }, 'zigzag rapide': s => { J.presser(s, s.j, true); s.j.cap = .7 * Math.sin(s.t * 5); s.j.mv = 0; }, 'zigzag, 3 s par côté': s => { J.presser(s, s.j, s.t % 1.3 < .9); s.j.cap = .5 * Math.sign(Math.sin(s.t * 1.05)); s.j.mv = 0; }, 'zigzag, 1,8 s par côté': s => { J.presser(s, s.j, s.t % 1.8 < 1.2); s.j.cap = .55 * Math.sign(Math.sin(s.t * 1.75)); s.j.mv = 0; },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0, d: 0 }; let k = 0; s.vmin = 99; while (!s.fini && k++ < 60000) { if (f) f(s, m); J.unPas(s); if (s.tt > 1) s.vmin = Math.min(s.vmin, s.j.v); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, gr = n => process.env.AU_HASARD ? 1 + Math.floor(alea() * 1e6) : J.graineDe(n), med = (T, u) => T.sort((a, b) => a - b)[Math.floor((T.length - 1) * u)];
const MED = v => v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0, medailles = M => { const t = M[0] + M[1] + M[2] + M[3] || 1; return M.map(x => Math.round(100 * x / t)).join('/'); }, pts = s => J.score(s) / s.p.coef;
const marque = s => { const y = s.p.type; return s.p.f ? s.tt : y === 'recifs' ? s.chocs : y === 'vol' ? s.volT : y === 'duel' ? s.ecart || -9 : y === 'regate' ? s.place || 7 : s.faits; };
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const PROFILS_E = { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: { rea: .08, sd: .048, ret: .05, oubli: .015, aveugle: .012, app: .985, ta: 0, dta: .1, marge: 1, dm: .32, bande: .78, db: .06, canon: .65 } };
module.exports = { regate, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const s = regate(p, n, graine, f || formeDe(), {}); return { score: J.score(s), reussi: s.reussi, t: s.tt }; } } };
if (require.main === module) {
  const MODE = process.argv[2];
  const DOUZE = Array.from({ length: 11 }, (_, i) => i), sansFaute = (n, gn, o) => { g = 5; return regate(Object.assign({}, PROFILS.parfait, { dta: .015 }), n, gn, 1, {}, false, o); };
  if (MODE === 'montee') {
    const K = +(process.argv[3] || 40); console.log('Scores ramenés au niveau 1 (or 2 250, platine 2 450). Profils : réussite, score médian des réussites, (part d\'or / de platine).');
    for (const n of nivs(process.argv[4], DOUZE)) {
      const p = J.plan(n), s = sansFaute(n, gr(n)), v = L => { const s = sansFaute(n, gr(n), { erreurs: L }); return s.reussi ? Math.round(pts(s)) : 'perdu'; }, bu = s.B.filter(b => !b.grande).length, F = [s.R.length + (p.raf ? ' rafales' : ' risées'), p.legs.length > 1 && p.legs.length + ' bras', bu && bu + ' bouées', s.D.length && s.D.length + ' balises', p.rec && s.K.length + ' récifs', p.cai && s.K.length + ' caisses', p.ile && s.K.length + ' îlots', p.riv && (p.riv > 1 ? p.riv + ' rivaux' : 'un rival'), p.cata && 'vol', p.spi && 'spi'].filter(Boolean);
      console.log(String(n + 1).padStart(2), p.titre, '|', p.L + ' m, ' + s.gestes + ' gestes, ' + s.tt.toFixed(0) + ' s, ' + (p.L / s.tt).toFixed(1) + ' m/s |', F.join(', '), '|', p.objectif);
      const PR = PROFILS_E; console.log('    sans faute', Math.round(pts(s)), '| une erreur', v([.2]), v([.5]), v([.75]), '| deux', v([.2, .6]), v([.4, .75]), '|', Object.keys(PR).map(q => { const S = Array.from({ length: K }, () => regate(PR[q], n, gr(n), formeDe(), {})), G = S.filter(s => s.reussi).map(pts); return q + ' ' + Math.round(100 * G.length / K) + '% ' + (G.length ? Math.round(med(G, .5)) : '-') + ' (' + Math.round(100 * G.filter(v => v >= 2250).length / K) + '/' + Math.round(100 * G.filter(v => v >= 2450).length / K) + ')'; }).join(' | '));
    }
  } else if (MODE === 'choisir') {
    const C = +(process.argv[4] || 8), K = +(process.argv[5] || 24); for (const n of nivs(process.argv[3], DOUZE)) for (let k = 0; k < C; k++) { J.TIRAGES[n] = k; J.oublier(); const gn = J.graineDe(n), s = sansFaute(n, gn); console.log(n + 1, 'tirage', k, 'sans faute', Math.round(pts(s)), 'fautes', s.fautes, 'gestes', (s.pts / s.gu.pts).toFixed(2), 'temps', (s.tt / s.gu.t).toFixed(2), 'marge', J.marge(s).toFixed(2), 'ms', Math.round(1000 * s.ecS / Math.max(1, s.ecN)), '|', ['maladroit', 'moyen', 'adroit'].map(q => { let r = 0; for (let i = 0; i < K; i++) r += regate(PROFILS[q], n, gn, formeDe(), {}).reussi; return q + ' ' + Math.round(100 * r / K) + ' %'; }).join(', '), J.plan(n).objectif); }
  } else if (MODE === 'score') {
    let ko = 0, nb = 0; for (let n = 0; n < 16; n++) for (const q in PROFILS_E) for (let i = 0; i < +(process.argv[3] || 3); i++) { let der = 0; const s = regate(PROFILS_E[q], n, gr(n), formeDe(), {}, false, { log: s => { let som = 0; for (const [k, v] of s.evt) if (k === 'points') { som += v[0]; nb++; if (v[0] < 10 || v[0] % 10) ko++; } if (s.evt.some(e => /^(rappel|prise|tenue|balise|ras|frole|double|canon)$/.test(e[0]) || e[0] === 'vire' && e[1]) && !som && !s.fini) ko++; if (s.fini) som += s.gains.reduce((a, x) => a + x[1], 0); if (J.score(s) !== der + som) { ko++; if (ko < 5) console.log('écart', n + 1, q, J.score(s) - der, som, JSON.stringify(s.evt.map(e => e[0]))); } der = J.score(s); if (!s.fini && der >= 1000 * s.p.coef) ko++; } }); if (s.reussi ? der < 1000 * s.p.coef : der >= 1000 * s.p.coef) ko++; }
    console.log(nb, 'gains annoncés suivis,', ko, 'défaut(s)'); process.exitCode = ko ? 1 : 0;
  } else if (MODE === 'retard') {
    const K = +(process.argv[3] || 20), cal = J.BAR.cal.slice(); for (const on of [1, 0]) { J.BAR.cal = on ? cal : [12, 5, 0, 0]; for (const q of ['adroit', 'moyen', 'maladroit']) console.log(on ? 'juge recentré' : 'juge fixe   ', q.padEnd(9), [0, .04, .08].map(ecran => { g = 77; let S = []; for (let i = 0; i < K; i++) { const mem = {}; for (const n of [0, 1, 0, 1]) { const s = regate(PROFILS[q], n, gr(n), 1, mem, false, { ecran }); S.push(s.reussi ? pts(s) : 0); } } return ecran * 1000 + ' ms : ' + Math.round(S.reduce((a, b) => a + b, 0) / S.length); }).join(' | '), 'points moyens aux niveaux 1 et 2'); }
  } else if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], Array.from({ length: 11 }, (_, i) => i))) { console.log('niveau', n + 1, J.plan(n).titre, '|', J.plan(n).objectif); for (const nom of ['maladroit', 'moyen', 'adroit', 'parfait']) { const M = [0, 0, 0, 0], F = [], S = [], Q = []; let r = 0, sc = 0, mx = 0, t = 0, ch = 0, de = 0, ma = 0, fa = 0; for (let i = 0; i < K; i++) { const s = regate(PROFILS[nom], n, gr(n), nom === 'parfait' ? 1 : formeDe(), {}, nom === 'adroit' && alea() < .33); r += s.reussi; t += s.tt; F.push(marque(s)); S.push(1000 * s.pts / s.gu.pts); ch += s.chocs; de += s.dess; fa += s.fautes; if (s.reussi) { const v = pts(s); sc += v; Q.push(v); mx = Math.max(mx, v); ma += J.marge(s); M[MED(v)]++; } }
      console.log('  ', nom.padEnd(10), (Math.round(100 * r / K) + '%').padStart(4), 'marque', [.1, .25, .5, .75, .9].map(u => +med(F, u).toFixed(1)).join(' '), '| t', (t / K).toFixed(0) + 's | style', [.25, .5, .75].map(u => Math.round(med(S, u))).join(' '), '| marge', r ? (ma / r).toFixed(2) : '-', '| fautes', (fa / K).toFixed(1), 'chocs', (ch / K).toFixed(1), 'dessale', (de / K).toFixed(1), '| score', r ? Math.round(sc / r) + ' (' + Math.round(mx) + ')' : '-', '| b/a/o/p', medailles(M)); } }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 60); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], gr(n)), v = pts(s); r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(30), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 33); let vmin = 99, nb = 0, ko = 0, long = 0, rap = 0; for (const n of nivs(process.argv[4], Array.from({ length: 20 }, (_, i) => i))) { const noms = Object.keys(MARTEAUX); for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; vmin = Math.min(vmin, s.vmin); long = Math.max(long, s.tt); rap = Math.max(rap, s.tt / s.gu.t); if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.j.x + s.j.z + s.j.h)) ko++; } } console.log(nb, 'régates au hasard, vitesse la plus basse', vmin.toFixed(1), 'm/s, plus longue', long.toFixed(0), 's, soit', rap.toFixed(2), 'fois le guide,', ko, 'anomalie(s)'); process.exit(ko || vmin < 1 || rap > 2.05 ? 1 : 0);
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(14).fill(0), M = [0, 0, 0, 0]; let temps = 0, tot = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; let elan = false; for (let n = 0; n < 30; n++) { if (n < 14) att[n]++; const s = regate(PROFILS[nom], n, gr(n), f * (.92 + alea() * .16), mem, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }, v = pts(s); r.j++; r.t += s.tt; temps += s.tt; tot += v * s.p.coef; if (!s.reussi) break; r.g++; r.sc += v; M[MED(v)]++; elan = v >= 2250; } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(tot / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '), '| médailles bronze/argent/or/platine (%)', medailles(M));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | ')); }
  }
}
