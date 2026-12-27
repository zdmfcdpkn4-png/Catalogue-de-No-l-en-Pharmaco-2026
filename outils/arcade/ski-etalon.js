// Étalonnage du ski alpin (arcade/jeux/ski.js) par simulation, sans navigateur : des skieurs simulés enchaînent les pistes jusqu'à leur premier échec.
// Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/ski-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/ski-etalon.js niveaux [descentes] [1,2,3]     chaque niveau seul : réussite, temps rapporté à l'objectif, portes, chutes, points
// node outils/arcade/ski-etalon.js profils [descentes] [niveaux]   même piste pour les quatre profils : temps et score médians, étendue, égalités de score, et le moyen qui progresse
// node outils/arcade/ski-etalon.js marteleur [descentes] [1,2]     ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/ski-etalon.js zigzags [1,2,3]               1 088 zigzags réguliers par niveau (amplitude, période, départ, forme) : y en a-t-il un qui passe ?
// node outils/arcade/ski-etalon.js preuve [descentes] [niveaux]    rien ne se bloque : gestes au hasard, vitesse la plus basse, descente toujours finie
// node outils/arcade/ski-etalon.js strategies [descentes]          ce que rapportent le ras, l'amorti et la recherche de vitesse
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.SKI || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'ski.js'));
const J = PharmacoArcadeNiveaux.ski._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sd : erreur de direction, qui traîne ; ret (s) : retard du geste ; oubli : décisions manquées ;
// ras : marge visée au piquet, en part de la bande dorée, et son écart ; leve : part des bosses et des sauts amortis ; tl (s) : écart du lever de doigt ; droit : part du temps passé debout sans raison ;
// rel : part des portes où il lâche exprès la carre pour la relance.
const PROFILS = {
  expert: { rea: .035, sd: .045, ret: .03, oubli: .005, ras: .57, dras: .05, leve: .985, tl: .028, droit: .003, rel: .98 },
  adroit: { rea: .06, sd: .1, ret: .05, oubli: .02, ras: .68, dras: .17, leve: .93, tl: .05, droit: .02, rel: .9 },
  moyen: { rea: .11, sd: .24, ret: .1, oubli: .08, ras: 1.1, dras: .34, leve: .68, tl: .1, droit: .14, rel: .5 },
  maladroit: { rea: .17, sd: .36, ret: .15, oubli: .15, ras: 1.6, dras: .5, leve: .36, tl: .16, droit: .3, rel: .2 },
};
// RET=40 (ou 80) : l'écran ajoute ce retard, en millisecondes, à tous les gestes : direction, bâtons, lever du doigt.
const ECRAN = (+process.env.RET || 0) / 1000;
function descendre(p, n, graine, f, mem, o) {
  o = o || {}; const s = J.creer(n, graine, mem || {}, false, o.elan); let td = 0, file = [], b = 0, porte = -1, m = p.ras, debout = false, tdb = 0, k = 0, leve = {}, rel = false, cApp = true, bat = {}, dernierApp = false; const retard = []; s.vmin = 99;
  while (!s.fini && k++ < 40000) {
    if (s.inter) { J.suivante(s); td = 0; file = []; porte = -1; continue; }
    const cle = s.p.doses ? Math.floor(s.j.z / 25) : s.gv; if (cle !== porte) { porte = cle; rel = alea() < (o.rel !== undefined ? o.rel : p.rel); m = Math.max(.1, p.ras + (f - 1) * .6 + gauss() * p.dras * f) * s.p.ras; }
    if (s.t >= tdb) { tdb = s.t + .8; debout = alea() < (o.debout !== undefined ? o.debout : p.droit * f); }
    if (s.t >= td) { td = s.t + p.rea * f * (.6 + .8 * alea()); if (alea() >= p.oubli * f) { const c = J.conseil(s, { ras: s.p.doses ? .5 : m, relance: rel }); cApp = c.app || alea() < .4 * p.droit; b = b * .72 + gauss() * p.sd * f * .7 * Math.sqrt(p.rea / .11); file.push([s.t + p.ret * f + ECRAN, Math.max(-1.6, Math.min(1.6, c.dir + b))]); } }
    while (file.length && file[0][0] <= s.t) s.dir = file.shift()[1];
    // Le lever de doigt se décide événement par événement : bien, à contretemps, ou pas du tout.
    const v = Math.max(4, s.j.v), q = s.S.find(a => !a.fait) || null, c = s.B.find(a => !a.fait) || null, e = q && c ? (q.z < c.z ? q : c) : q || c; let app = !debout && cApp;
    if (e) { const te = (e.z - s.j.z) / v; if (te < .5 && !leve[e.z + '/' + s.manche]) leve[e.z + '/' + s.manche] = { bon: alea() < (o.leve !== undefined ? o.leve : p.leve), d: .12 + gauss() * p.tl * f }; const l = leve[e.z + '/' + s.manche]; if (l && l.bon && te < l.d) app = false; if (l && l.bon && te < l.d + .3 && te >= l.d) app = true; }
    for (const a of s.B) if (a.fait && s.j.z - a.z < v * .06 && leve[a.z + '/' + s.manche] && leve[a.z + '/' + s.manche].bon) app = false;
    if (s.j.air > 0) { const tf = (s.j.vy + Math.sqrt(s.j.vy * s.j.vy + 11.2 * Math.max(0, s.j.h))) / 5.6; if (!s.sol || s.sol.z !== s.gv) s.sol = { z: s.gv, bon: alea() < p.leve, d: .13 + gauss() * p.tl * f }; app = !(s.sol.bon && tf < s.sol.d) && !debout; if (s.j.air < .06) app = s.app; }
    if (s.depart > 0 || s.tt < J.COUPS[2] + .3) { const t = s.depart > 0 ? -s.depart : s.tt; app = false; J.COUPS.forEach((c, i) => { const cle = s.manche + '/' + i, b = bat[cle] = bat[cle] || { ok: alea() > .06 + p.droit * .4, d: .02 + gauss() * p.tl * .85 * f }; if (b.ok && t >= c + b.d && t < c + b.d + .2) app = true; }); }
    if (ECRAN) { retard.push([s.t + ECRAN, app]); while (retard.length && retard[0][0] <= s.t) dernierApp = retard.shift()[1]; app = dernierApp; } s.app = app; J.unPas(s); if (s.depart <= 0 && !s.fin && s.j.ch <= 0) s.vmin = Math.min(s.vmin, s.tt > 1.5 ? s.j.v : 99); s.evt.length = 0;
  } return s;
}
const MARTEAUX = {
  'rien': null, 'doigt posé au milieu': s => { s.app = true; }, 'appuis, 6 par seconde': s => { s.app = s.t * 6 % 1 < .5; }, 'appuis, 1 par seconde': s => { s.app = s.t % 1 < .7; },
  'tout à droite': s => { s.dir = 1; s.app = true; }, 'touches au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .12 + alea() * .3; s.dir = Math.floor(alea() * 3) - 1; s.app = alea() < .5; } },
  'doigt agité partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .16; s.dir = alea() * 2 - 1; s.app = true; } }, 'zigzag rapide': s => { s.dir = Math.sign(Math.sin(s.t * 6)); s.app = true; },
  'zigzag, une seconde par côté': s => { s.dir = Math.sign(Math.sin(s.t * 3.14)); s.app = true; }, 'zigzag lent et doux': s => { s.dir = .5 * Math.sin(s.t * 2); s.app = true; }, 'zigzag, 1,8 s par côté': s => { s.dir = .55 * Math.sign(Math.sin(s.t * 1.75)); s.app = true; },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0 }; s.vmin = 99; let k = 0; while (!s.fini && k++ < 60000) { if (s.inter) { J.suivante(s); m.t = 0; continue; } if (f) f(s, m); J.unPas(s); if (s.tt > 1.5 && !s.fin && s.j.ch <= 0) s.vmin = Math.min(s.vmin, s.j.v); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.65, 1 + gauss() * .15), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graine = () => 1 + Math.floor(alea() * 1e9), pts = s => Math.min(3000, J.score(s) / s.p.coef);
module.exports = { descendre, marteler, PROFILS, MARTEAUX, J };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { let r = 0, sc = 0, mx = 0, or = 0, pl = 0, ar = 0, gg = 0, mm = 0, pp = 0, bb = 0, ch = 0, mq = 0, ra = 0, am = 0; const Q = []; for (let i = 0; i < K; i++) { const s = descendre(PROFILS[nom], n, graine(), formeDe()); r += s.reussi; Q.push(s.p.doses ? s.pris || 0 : s.p.manches ? s.avance : s.total / s.obj); ch += s.st.chutes; mq += s.manq; ra += s.st.ras; am += s.st.amortis; if (s.reussi) { const v = pts(s); sc += v; mx = Math.max(mx, v); ar += v >= 1875; or += v >= 2250; pl += v >= 2450; const q = J.bilanPoints(s); gg += q.g; mm += q.mult; pp += q.prec; bb += q.b; } } Q.sort((a, b) => a - b); L.push(`${nom} ${Math.round(100 * r / K)}% [${[.1, .25, .5, .75, .9].map(u => Q[Math.floor(u * (K - 1))].toFixed(2)).join(' ')}] mq${(mq / K).toFixed(1)} ch${(ch / K).toFixed(1)} ras${(ra / K).toFixed(0)} am${(am / K).toFixed(0)} ${r ? Math.round(sc / r) + ' (' + Math.round(mx) + `) a${Math.round(100 * ar / r)} o${Math.round(100 * or / r)} p${Math.round(100 * pl / r)} [g${(gg / r).toFixed(2)} m${(mm / r).toFixed(2)} p${(pp / r).toFixed(2)} b${(bb / r).toFixed(2)}]` : '-'}`); } console.log(String(n + 1).padStart(2), J.plan(n).type.padEnd(9), '|', L.join(' | ')); }
  } else if (MODE === 'profils') {
    const K = +(process.argv[3] || 60), md = L => L.slice().sort((a, b) => a - b)[Math.floor(L.length / 2)], q = (L, u) => L.slice().sort((a, b) => a - b)[Math.floor(u * (L.length - 1))];
    for (const n of nivs(process.argv[4], [0, 3, 7])) { const serie = (p, f) => { const T = [], P = []; for (let i = 0; i < K; i++) { const s = descendre(p, n, 1, f * (1 + gauss() * .08), {}); T.push(s.p.manches ? s.chronos.reduce((a, c) => a + c[0], 0) : s.total); P.push(J.score(s)); } return { T, P }; };
      for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { const { T, P } = serie(PROFILS[nom], 1); let eg = 0, nb = 0; for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) { nb++; eg += P[a] === P[b]; } console.log('niveau', String(n + 1).padStart(2), nom.padEnd(9), 'temps', md(T).toFixed(2), 's | score médian', md(P), '| du 10e au 90e centile', q(P, .1) + ' à ' + q(P, .9), '| maximum', Math.max(...P), 'sur', 3000 * J.plan(n).coef, '| égalités', (100 * eg / nb).toFixed(1) + ' %'); }
      console.log('niveau', String(n + 1).padStart(2), 'le moyen progresse, erreurs réduites de 0, 15, 30, 45, 60 % :', [1, .85, .7, .55, .4].map(f => { const { T, P } = serie(PROFILS.moyen, f); return md(T).toFixed(2) + ' s ' + md(P); }).join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 60); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graine()), v = pts(s); r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(30), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'zigzags') {
    let mal = 0; for (const n of nivs(process.argv[3], [0])) { let t = 0, ok = 0, mx = 0, pire = 0; for (const a of [.3, .5, .7, 1]) for (let q = 2; q < 5.3; q += .2) for (const c of [0, 1]) { let r = 0; for (let g = 0; g < 8; g++) { const s = marteler(n, s => { const x = Math.sin(6.2832 * s.t / q + g * .785); s.dir = a * (c ? Math.sign(x) : x); s.app = true; }, g + 1); r += s.reussi; mx = Math.max(mx, pts(s)); } t += 8; ok += r; pire = Math.max(pire, r / 8); } if (ok / t > .05) mal++; console.log('niveau', n + 1, ':', ok, 'réussites sur', t + ', le meilleur réglage passe', Math.round(100 * pire) + ' %, maximum', Math.round(mx), 'points'); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 33); let vmin = 99, nb = 0, ko = 0, long = 0; for (const n of nivs(process.argv[4], Array.from({ length: 20 }, (_, i) => i))) { const noms = Object.keys(MARTEAUX); for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; vmin = Math.min(vmin, s.vmin); long = Math.max(long, s.t); if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.j.x)) ko++; } } console.log(nb, 'descentes au hasard, vitesse la plus basse hors chute', vmin.toFixed(1), 'm/s, plus longue', long.toFixed(0), 's,', ko, 'anomalie(s)'); process.exit(ko || vmin < 1 ? 1 : 0);
  } else if (MODE === 'strategies') {
    const K = +(process.argv[3] || 60), A = PROFILS.adroit, essai = (nom, n, p, o) => { let sc = 0, r = 0, t = 0; for (let i = 0; i < K; i++) { const s = descendre(Object.assign({}, A, p), n, graine(), 1, {}, o); sc += pts(s); r += s.reussi; t += s.total; } console.log('niveau', n + 1, nom.padEnd(38), Math.round(sc / K), 'points,', Math.round(100 * r / K) + ' %,', (t / K).toFixed(1), 's'); };
    for (const n of [0, 1, 4]) { essai('au ras des piquets', n, {}); essai('large, sans risque', n, { ras: 2, dras: .2 }); essai('trop près', n, { ras: .2, dras: .2 }); essai('toujours debout', n, {}, { debout: 1 }); } for (const n of [2, 4]) { essai('tout amorti', n, {}, { leve: 1 }); essai('jamais amorti', n, {}, { leve: 0 }); }
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0), MD = [0, 0, 0, 0]; let temps = 0, tot = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; let elan = false; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = descendre(PROFILS[nom], n, graine(), f * (.92 + alea() * .16), mem, { elan }), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.t; temps += s.t; const v = pts(s); tot += v * s.p.coef; if (!s.reussi) break; MD[v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0]++; elan = v >= 2250; r.g++; r.sc += v; r.x = Math.max(r.x, v); } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(tot / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      { const t = MD.reduce((a, b) => a + b, 0) || 1; console.log('   médailles des niveaux réussis : bronze, argent, or, platine (%) :', MD.map(x => (100 * x / t).toFixed(0)).join(' ')); }
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | ')); }
  }
}
