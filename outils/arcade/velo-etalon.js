// Étalonnage de l'échappée du préparatoire (arcade/jeux/velo.js) par simulation, sans navigateur : des coureurs simulés enchaînent les étapes jusqu'à
// leur première élimination. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/velo-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, étape par étape
// node outils/arcade/velo-etalon.js niveaux [courses] [1,2,3]                        chaque étape seule : réussite, place, temps, points de style, pour régler al, D, but et tq
// node outils/arcade/velo-etalon.js marteleur [courses] [niveaux]                    ce que gagne celui qui martèle ou ne touche à rien
// node outils/arcade/velo-etalon.js fixe [courses] [1,2,3] [geste]                   un doigt qui ne bouge pas, tapoté ou tenu, avec ou sans ATTAQUE : 35 endroits de l'écran
// node outils/arcade/velo-etalon.js preuve [courses] [niveaux]                       rien ne se bloque : gestes au hasard, arrêt le plus long, course toujours finie
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'velo.js'));
const J = PharmacoArcadeNiveaux.velo._coeur;
let g = 20261224; const semer = v => { g = v; }, alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sx (m) : erreur de placement ; su : erreur d'allure ; oubli : part des décisions manquées ; faux : attaques à contretemps, par décision ;
// tard (s) : retard à lancer ou couper l'effort ; prudent : marge de freinage ; panache : part des arrivées bras levés ; lignes : sprints bien choisis au critérium.
const PROFILS = {
  adroit: { rea: .16, sx: .16, su: .03, oubli: .03, faux: 0, tard: .1, prudent: .02, panache: .5, tri: .85 },
  moyen: { rea: .3, sx: .38, su: .075, oubli: .14, faux: .006, tard: .3, prudent: .05, panache: .1, tri: .5 },
  maladroit: { rea: .5, sx: .68, su: .13, oubli: .3, faux: .02, tard: .6, prudent: .1, panache: 0, tri: .25 },
  // Le joueur posé : aussi habile que le moyen, mais il ne bouge le doigt que lorsqu'il le faut vraiment (seuil : 0,5 m ou un dixième d'allure).
  pose: { rea: .3, sx: .38, su: .075, oubli: .14, faux: .006, tard: .3, prudent: .05, panache: .1, tri: .5, seuil: 1 },
};
function course(p, n, graine, forme, mem) {
  const s = J.creer(n, graine, mem), f = forme, o = { prudent: p.prudent * f, panache: alea() < p.panache, relais: 6 + gauss() * 1.4 * f * (p.rea * 2), lignes: [0, 1, 2, 3].map(i => i === 3 || (alea() < p.tri ? i % 2 === 0 : alea() < .6)) };
  let td = 0, att = false, quand = -1, vise = 0, forcee = -1, bx = 0, bu = 0; s.pire = 0;
  while (!s.fini) {
    if (s.t >= td) { td = s.t + p.rea * f * (.7 + .6 * alea()); if (alea() >= p.oubli * f || s.t < .5) { const c = J.conseil(s, o); bx = bx * .5 + gauss() * p.sx * f * .85; bu = bu * .5 + gauss() * p.su * f * .85; const nu = c.u < J.FREIN ? c.u : Math.max(.16, Math.min(1, c.u + bu)); if (!p.seuil || Math.abs(c.x + bx - vise) > .5) vise = c.x + bx; if (!p.seuil || Math.abs(nu - s.u) > .1) s.u = nu; if (c.att !== att && quand < 0) quand = s.t + p.tard * f * (.5 + alea()); if (quand >= 0 && s.t >= quand) { att = c.att; quand = -1; } if (alea() < p.faux * f) forcee = s.t + 1.6; } }
    s.but += Math.max(-9 * J.PAS, Math.min(9 * J.PAS, vise - s.but)); s.veut = att || s.t < forcee; J.unPas(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0;
  }
  return s;
}
// Les marteleurs : aucun ne regarde la route. cad : cadence des appuis ; x et u : là où tombe le doigt.
const MARTEAUX = {
  'rien': null,
  'attaque tenue sans cesse': (s, m) => { s.veut = true; s.u = 1; },
  'attaque à 8 coups par seconde': (s, m) => { s.veut = (s.t * 8 % 1) < .5; },
  'attaque au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .1 + alea() * 1.2; s.veut = alea() < .5; } },
  'doigt partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .16; s.but = (alea() - .5) * 2 * s.p.demi; s.u = alea(); s.veut = alea() < .3; } },
  'doigt immobile à bloc': (s, m) => { s.u = 1; },
  'touches au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .12; m.k = Math.floor(alea() * 5); s.veut = m.k === 4; } if (m.k === 0) s.but -= 5 * J.PAS; if (m.k === 1) s.but += 5 * J.PAS; if (m.k === 2) s.u = Math.min(1, s.u + J.PAS); if (m.k === 3) s.u = Math.max(0, s.u - J.PAS); s.but = Math.max(-s.p.demi, Math.min(s.p.demi, s.but)); },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0, k: 0 }; s.pire = 0; while (!s.fini) { if (f) f(s, m); J.unPas(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0; } return s; }
// Les doigts fixes : ATTAQUE jamais, tenue sans cesse, ou tapotée (un tiers ou la moitié du temps, toutes les 260 ms).
const FIXES = { sans: () => false, tenue: () => true, tapotee: t => (t % .26) < .08, moitie: t => (t % .26) < .13, tremblee: t => (t % .26) < .08 };   // tremblee : tapotée, le doigt retombant à 5 pixels près
const formeDe = () => Math.max(.6, 1 + gauss() * .18), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, med = T => { T.sort((a, b) => a - b); return T[Math.floor(T.length / 2)]; };
module.exports = { course, PROFILS, J };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 60); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) { const p = J.plan(n), L = []; for (const nom of ['maladroit', 'moyen', 'adroit', 'pose']) { let r = 0, st = 0, ch = 0, sc = 0; const T = [], D = []; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 1 + Math.floor(alea() * 1e9), formeDe(), {}); r += s.reussi; T.push(p.tq ? s.t + s.pen : p.type === 'crit' ? s.pts : s.place); D.push(s.t); st += s.style; ch += s.nch || 0; if (s.reussi) sc += J.score(s) / p.coef; } T.sort((a, b) => a - b); const q = u => T[Math.floor(u * (T.length - 1))]; L.push(`${nom} ${Math.round(100 * r / K)}% [${[.1, .25, .5, .75, .9].map(u => p.tq ? q(u).toFixed(1) : q(u)).join(' ')}] ${Math.round(med(D))}s st${Math.round(st / K)}${ch ? ' ch' + (ch / K).toFixed(1) : ''} ${r ? Math.round(sc / r) : '-'}`); } console.log(String(n + 1).padStart(2), p.titre.slice(0, 16).padEnd(16), p.tq || p.but, '|', L.join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 60); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2, 3])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], 1 + Math.floor(alea() * 1e9)), v = J.score(s) / s.p.coef; r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(32), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K), ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'fixe') {
    const K = +(process.argv[3] || 20); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const a in FIXES) { if (process.argv[5] && process.argv[5] !== a) continue; const L = [], m = J.plan(n).demi - .3; let tot = 0; for (const x of [-.75, -.4, 0, .4, .75]) for (const u of [.45, .6, .7, .75, .8, .9, 1]) { let r = 0, v = 0; for (let i = 0; i < K; i++) { const s = J.creer(n, 1 + Math.floor(alea() * 1e9), {}); while (!s.fini) { if (a !== 'tremblee') { s.but = x * m; s.u = u; } else if (s.t % .26 < J.PAS) { s.but = x * m + gauss() * .13; s.u = u + gauss() * .02; } s.veut = FIXES[a](s.t); J.unPas(s); s.evt.length = 0; } r += s.reussi; v += J.score(s) / s.p.coef; } tot += r; L.push([r / K, x, u, Math.round(v / K)]); } L.sort((p, q) => q[0] - p[0]); if (L[0][0] >= .2) mal++;
      console.log('niveau', n + 1, 'ATTAQUE', a.padEnd(8), 'réussite moyenne', (100 * tot / K / L.length).toFixed(1) + ' %, pires endroits (réussite, place, allure, points) :', L.slice(0, 4).map(q => Math.round(100 * q[0]) + ' % ' + q.slice(1).join(' ')).join(' | ')); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 40); let pire = 0, nb = 0, ko = 0; for (const n of nivs(process.argv[4], Array.from({ length: 20 }, (_, i) => i))) { let pn = 0; for (let i = 0; i < K; i++) { const noms = Object.keys(MARTEAUX), s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; pn = Math.max(pn, s.pire); if (!(s.t <= s.p.tmax + .1) || !Number.isFinite(J.score(s))) ko++; } pire = Math.max(pire, pn); console.log('niveau', n + 1, 'arrêt le plus long', pn.toFixed(2), 's'); } console.log(nb, 'courses au hasard, arrêt le plus long', pire.toFixed(2), 's,', ko, 'anomalie(s)'); process.exit(ko || pire > 2 ? 1 : 0);
  } else {
    const K = +(MODE || 100);
    for (const nom of ['maladroit', 'moyen', 'adroit', 'pose']) {
      if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, 1 + Math.floor(alea() * 1e9), f * (.9 + alea() * .2), mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.t; temps += s.t; const v = Math.min(3000 * s.p.coef, J.score(s)); pts += v; if (!s.reussi) break; r.g++; r.sc += v / s.p.coef; r.x = Math.max(r.x, v / s.p.coef); } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | '));
    }
  }
}
