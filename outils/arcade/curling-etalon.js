// Étalon du curling d'arcade : des joueurs simulés jouent le cœur du jeu, sans dessin.
// node outils/arcade/curling-etalon.js [parties, 40] [niveaux, 12]   -> réussite et score par niveau, parties enchaînées, marteleurs, longue simulation
// Ce sont des simulations : écarts de visée et de geste choisis pour figurer un maladroit, un moyen, un adroit ; aucun vrai joueur mesuré.
const path = require('path'), fs = require('fs'), F = path.join(__dirname, '../../arcade/jeux/curling.js');
const C = require(process.env.CURLING || F), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), os = require('os');
// vis : écart de visée (m) ; geste : écart du lâcher (s) ; balai : cadence tenue, coups par seconde ; juge : erreur de lecture du trajet (m) ; soin : part des coups réfléchis
const JOUEURS = {
  maladroit: { vis: .26, geste: .085, balai: 2, juge: .5, soin: .45, delai: 5 },
  moyen: { vis: .13, geste: .05, balai: 3, juge: .28, soin: .75, delai: 4 },
  adroit: { vis: .06, geste: .026, balai: 3.6, juge: .12, soin: 1, delai: 3.4 },
};
function jouer(n, graine, J, mem, elan) {
  const s = C.creer(n, graine, mem, elan), r = C.alea(graine * 7 + 3), g = () => C.gauss(r); let c = null, attend = 0, t = 0, prochain = 0;
  while (!(s.phase === 'fin' && s.t > .2) && t < 600) {
    C.avancer(s, C.PAS); t += C.PAS; s.ev.length = 0;
    if (s.phase === 'vise') {
      if (!c) { c = r() < J.soin ? C.choisir(s, 0, null, { dx: J.vis, dd: .35, fin: J.soin === 1 }) : C.resoudre(s, 0, C.T, s.e); attend = J.delai * (.8 + r() * .4); }
      if ((attend -= C.PAS) <= 0) { C.effet(s, c.e); const nuit = s.p.fant ? 1 : 1.3; C.viser(s, c.xv + g() * J.vis * nuit); C.tenir(s);
        // On lâche un peu court pour finir au balai ; sur une sortie, en plein dans la zone.
        const v = c.sortie ? c.v : Math.sqrt(Math.max(19, c.v * c.v - 2 * C.A0 * s.p.mu * .45)); c.lache = C.uDe(v) + g() * J.geste * s.vj; }
    } else if (s.phase === 'tient') { if (s.sens > 0 && s.u >= c.lache && s.tenu > .25) { C.lacher(s); if (s.phase === 'glisse') { c.biais = g() * J.juge; prochain = 0; } } }
    else if (s.phase === 'glisse' && s.q.eq === 0) {
      const but = c && !c.sortie && c.y ? c.y : C.T; if ((prochain -= C.PAS) <= 0) { const p = C.predire(s, s.q, { vrai: J.soin === 1 }), doute = s.p.fant ? 1 : 1.6; prochain = .07;
        if (!s.q.touche && (!c || !c.sortie) && p.y + (c && c.biais || 0) * doute < but - .12 && s.souffle > .05) { C.frotter(s); prochain = (1 / J.balai) * (.85 + r() * .3); } }
    } else if (s.phase !== 'tient') { if (s.phase === 'pose' || s.phase === 'pense') c = null; }
  }
  return { ok: !!s.reussi, score: C.score(s), t, st: s.st, pts: s.pts, sc: s.sc, bloque: t >= 600 };
}
// Marteleurs : ni visée ni lecture. « appui » : durée tenue ; « tout » : touche aussi l'effet et la visée au hasard, frotte sans arrêt. « flane » : joueur au hasard qui prend son temps ; « absent » : ne touche à rien.
function marteler(n, graine, M) {
  const s = C.creer(n, graine, {}), r = C.alea(graine + 99); let t = 0, a = 0, h = 0;
  while (!(s.phase === 'fin' && s.t > .2) && t < 600) {
    C.avancer(s, C.PAS); t += C.PAS; s.ev.length = 0; if (M.absent) continue; if (M.flane) { a += C.PAS; if (s.phase === 'vise') { if (a > 3 + h * 2) { C.viser(s, (r() - .5) * 4); if (r() < .5) C.effet(s, -s.e); C.tenir(s); h = .3 + r() * 1.7; a = 0; } } else if (s.phase === 'tient') { if (a > h) C.lacher(s); } else a = Math.min(a, 0); continue; } if ((a += C.PAS) < (s.phase === 'tient' ? h : 1 / M.cad)) continue; a = 0;
    if (s.phase === 'vise') { if (M.tout) { C.viser(s, (r() - .5) * 4); if (r() < .5) C.effet(s, -s.e); } if (M.centre) C.viser(s, 0); C.tenir(s); h = M.entre ? M.entre[0] + r() * (M.entre[1] - M.entre[0]) : M.hasard ? .25 + r() * 2 : M.appui; } else if (s.phase === 'tient') C.lacher(s); else C.frotter(s);
  }
  return { ok: !!s.reussi, score: C.score(s), t, bloque: t >= 600 };
}
const moy = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), pc = x => (100 * x).toFixed(0).padStart(3) + ' %', med = L => [...L].sort((a, b) => a - b)[L.length >> 1];
if (!isMainThread) { const d = workerData; let r;
  if (d.quoi === 'niveau') { const L = Array.from({ length: d.N }, (_, i) => jouer(d.n, 1000 + i * 17 + d.n * 7919, JOUEURS[d.j], {})), k = L.filter(x => x.ok); r = { ok: k.length / L.length, sc: moy(k.map(x => x.score)) / (1 + d.n / 2), max: Math.max(...L.map(x => x.score)) / (1 + d.n / 2), rate: moy(L.filter(x => !x.ok).map(x => x.score)) / (1 + d.n / 2), t: moy(L.map(x => x.t)), tm: Math.max(...L.map(x => x.t)), b: L.filter(x => x.bloque).length, md: [1875, 2250, 2450].map(v => moy(k.map(x => +(x.score / (1 + d.n / 2) >= v)))) }; }
  if (d.quoi === 'duree') { const h = Array.from({ length: 30 }, (_, i) => marteler(d.n, 900 + i * 13, { flane: true })), z = marteler(d.n, 5, { absent: true }); r = { h: moy(h.map(x => x.t)), hm: Math.max(...h.map(x => x.t)), z: z.t, b: +z.bloque }; }
  if (d.quoi === 'partie') { const L = Array.from({ length: d.N }, (_, i) => { const mem = {}; let n = 0, tot = 0, t = 0, elan = false; for (; n < 25; n++) { const x = jouer(n, 5e5 + i * 131 + n * 17, JOUEURS[d.j], mem, elan); elan = x.score >= 2250 * (1 + n / 2); tot += x.score; t += x.t; if (!x.ok) break; } return { n: n + 1, tot, t }; }); r = { a: [2, 3, 5, 8, 10].map(k => moy(L.map(x => +(x.n >= k)))), tot: med(L.map(x => x.tot)), t: med(L.map(x => x.t)), n: med(L.map(x => x.n)) }; }
  if (d.quoi === 'marteau') { const L = Array.from({ length: d.N }, (_, i) => marteler(0, 77 + i * 31, d.M)); r = { ok: moy(L.map(x => +x.ok)), max: Math.max(...L.map(x => x.score)), b: L.filter(x => x.bloque).length }; }
  parentPort.postMessage(r);
} else (async () => {
  const N = +process.argv[2] || 40, NN = +process.argv[3] || 12, T = [];
  for (let n = 0; n < NN; n++) { for (const j in JOUEURS) T.push({ quoi: 'niveau', n, j, N }); T.push({ quoi: 'duree', n }); } for (const j in JOUEURS) T.push({ quoi: 'partie', j, N: Math.ceil(N * .7) });
  const M = { 'appui 0,3 s': { cad: 3, appui: .3 }, 'appui 0,9 s': { cad: 3, appui: .9 }, 'appui 0,7 s et balai': { cad: 1.2, appui: .7 }, 'appui 0,8 s et balai': { cad: 1.2, appui: .8 }, 'appui 0,8 s, balai lent': { cad: 3, appui: .8 }, 'appui 0,6 à 1,2 s': { cad: 1.2, entre: [.6, 1.2] }, 'appui 0,9 s au centre': { cad: 3, appui: .9, centre: true }, 'appui 1,1 s': { cad: 2, appui: 1.1 }, 'appui 1,5 s': { cad: 6, appui: 1.5 }, 'au hasard': { cad: 5, hasard: true }, 'au hasard partout': { cad: 8, hasard: true, tout: true }, 'coups de 0,08 s': { cad: 12, appui: .08 } }; for (const k in M) T.push({ quoi: 'marteau', k, M: M[k], N: 300 });
  const R = []; let i = 0; await Promise.all(Array.from({ length: Math.max(2, os.cpus().length) }, async () => { while (i < T.length) { const k = i++; R[k] = await new Promise((ok, non) => { const w = new Worker(__filename, { workerData: T[k] }); w.once('message', ok); w.once('error', non); }); } }));
  const de = q => T.map((t, k) => [t, R[k]]).filter(x => x[0].quoi === q);
  console.log('Joueurs simulés, ' + N + ' essais par niveau. Score divisé par le coefficient du niveau.'); let niv = -1, b = 0;
  for (const [t, r] of de('niveau')) { if (t.n !== niv) { niv = t.n; const p = C.plan(niv); console.log((niv + 1) + '. ' + p.titre + ' : ' + p.objectif); } b += r.b; console.log('   ' + t.j.padEnd(10) + pc(r.ok) + '  réussi ' + r.sc.toFixed(0).padStart(4) + '  max ' + r.max.toFixed(0) + '  manqué ' + r.rate.toFixed(0) + '  ' + r.t.toFixed(0) + ' s (max ' + r.tm.toFixed(0) + ')  argent, or, platine' + r.md.map(pc).join('')); }
  console.log('Durée en secondes, joueur au hasard (moyenne, maximum) et joueur absent (120 et 90 s au plus)'); let trop = 0; for (const [t, r] of de('duree')) { const m = r.h > 120 || r.z > 90; if (m) trop++; b += r.b; console.log('   niv. ' + (t.n + 1) + ' : ' + r.h.toFixed(0) + ' (' + r.hm.toFixed(0) + '), ' + r.z.toFixed(0) + (m ? '  KO' : '')); }
  console.log('Parties enchaînées : niveau atteint'); for (const [t, r] of de('partie')) console.log('   ' + t.j.padEnd(10) + [2, 3, 5, 8, 10].map((k, x) => 'niv. ' + k + pc(r.a[x])).join('  ') + '  médiane niv. ' + r.n + ', ' + r.tot + ' points, ' + (r.t / 60).toFixed(1) + ' min');
  console.log('Marteleurs, premier niveau (20 % et 1 200 points au plus)'); let ko = 0; for (const [t, r] of de('marteau')) { const m = r.ok > .2 || r.max > 1200 && r.ok > .2; if (m) ko++; b += r.b; console.log('   ' + t.k.padEnd(24) + pc(r.ok) + '  max ' + r.max + (m ? '  KO' : '')); }
  console.log('Parties bloquées : ' + b); process.exit(ko || b || trop ? 1 : 0);
})();
