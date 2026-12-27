// Étalon du curling d'arcade : des joueurs simulés jouent le cœur du jeu, sans dessin.
// node outils/arcade/curling-etalon.js [essais, 40] [niveaux, 14] [tout|niveaux|parties|marteaux]
// Ce sont des simulations : écarts de doigt, de lecture et de réaction choisis pour figurer un maladroit, un moyen, un adroit ; aucun vrai joueur mesuré.
const path = require('path'), C = require(process.env.CURLING || path.join(__dirname, '../../arcade/jeux/curling.js')), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), os = require('os');
// doigt : écart du tirage (px de l'écran de 360) ; tient : durée du tirage (s) ; balai : cadence ; retard : réaction pendant la glisse (s) ; juge : erreur de lecture (m) ; soin : part des coups réfléchis ; crochet : sait donner l'effet
const JOUEURS = {
  maladroit: { doigt: 7, tient: 2.1, balai: 2.6, retard: .85, juge: .42, soin: .5, pense: 1.4 },
  moyen: { doigt: 3.8, tient: 1.6, balai: 3.4, retard: .45, juge: .24, soin: .8, pense: 1 },
  adroit: { doigt: 1.9, tient: 1.2, balai: 3.9, retard: .22, juge: .1, soin: 1, pense: .8, crochet: true },
};
const PX = .036, LEN = 112;
function jouer(n, graine, J, mem, elan, sel) {
  const s = C.creer(n, graine, mem, elan, sel && sel * 31 + 7), r = C.alea((sel || graine) * 7 + 3), rS = sel && C.alea(sel * 13 + 5), g = () => C.gauss(r); let c = null, att = 0, t = 0, pro = 0, cote = 0;
  while (!(s.phase === 'fin' && s.t > .2) && t < 400) {
    C.avancer(s, C.PAS); t += C.PAS; s.ev.length = 0;
    if (s.phase === 'vise') {
      if (!c) { c = r() < J.soin ? C.choisir(s, 0, null, { r: rS,  dx: .25, dd: .4, fin: !!J.crochet, effets: J.crochet && s.P.length ? [-1, 0, 1] : [0] }) : C.resoudre(s, 0, C.T, 0); if (s.p.genre === 'garde') { const G = s.P[0], cd = Math.sign(s.x0 - G.x) || 1; c = { ...C.resoudre(s, 0, C.T, 0), g: { y: G.y, x: G.x + cd * (.72 + (J.soin < 1 ? .08 : 0)) } }; c.xv = s.x0 + (c.g.x - s.x0) * C.T / c.g.y; } att = J.pense * (.7 + r() * .6); if (s.stock && !s.arme && (s.stock === 'gel' ? !c.sortie : c.sortie || s.P.some(q => q.y < 13.5))) C.armer(s); }
      if ((att -= C.PAS) <= 0) { c.u = C.uDe(c.v) + g() * J.doigt / LEN - (c.sortie ? 0 : .012); c.vx = c.xv + g() * J.doigt * PX; c.fin = J.tient * (.75 + r() * .5); C.tirer(s, .05, s.x0); }
    } else if (s.phase === 'tire') {
      const k = Math.min(1, s.tenu / (c.fin * .7)); C.tirer(s, Math.max(.03, c.u * k), s.x0 + (c.vx - s.x0) * k); if (c.e && s.e !== c.e && k > .6) C.crochet(s, c.e);
      if (s.tenu > c.fin) { let ok = true; if (s.robot && r() < J.soin && s.reste > .3) { const R = s.robot, v = C.vDe(s.u), tr = temps(s, v, R.y), x = s.x0 + (s.xv - s.x0) * R.y / C.T, rx = Math.sin((R.t + tr) * R.w) * R.amp; ok = Math.abs(rx - x) > R.r + C.RS + .25; } if (ok) { C.lacher(s); pro = J.retard * (.7 + r() * .6); c.bx = g() * J.juge; c.by = g() * J.juge; } }
    } else if (s.phase === 'glisse' && s.q.eq === 0 && !s.q.touche) {
      if ((pro -= C.PAS) <= 0) {
        if (!c) c = { x: 0, y: C.T, bx: g() * J.juge, by: g() * J.juge }; const X = c.g && s.q.y < c.g.y + .1 ? c.g.x : (c.x || 0) + (c.dv || 0), by = c.y || C.T, f = s.p.fant ? 1 : 1.7, p = C.predire(s, s.q, c.g && s.q.y < c.g.y + .1 ? { y: c.g.y } : c.sortie ? { y: by - 2 * C.RS } : {}), ex = X - p.x + c.bx * f, ey = by - p.y + c.by * f; pro = .1; cote = 0; let fr = false;
        if (Math.abs(ex) > .28) { fr = true; cote = Math.sign(ex) * Math.min(1, .5 + Math.abs(ex)); } else if (!c.sortie && ey > .3 && !(c.g && s.q.y < c.g.y + .1) || c.sortie && s.chaleur < 1 && !s.use) fr = true;
        if (fr) { C.frotter(s, cote + g() * .15); pro = 1 / J.balai * (.82 + r() * .36); }
      }
    } else if (s.phase === 'pose' || s.phase === 'pense') c = null;
  }
  return { ok: !!s.reussi, score: C.score(s), t: s.temps, st: s.st, pts: s.pts, bloque: t >= 400 };
}
const temps = (s, v, y) => { const q = C.partir(s, s.xv, 0, v); let t = 0; const o = { ...q }; const S = { ...s, bosses: [], gel: [] }; void S; let yy = 0, vv = v; while (yy < y && t < 4) { vv -= (1.25 + .36 * vv) * s.p.mu / 60; yy += vv / 60; t += 1 / 60; if (vv < .3) break; } void o; return t; };
// Marteleurs : même geste ou gestes au hasard, sans lire l'écran. u : force tirée (nombre fixe, ou intervalle) ; droit : tire toujours tout droit ; frotte : coups par seconde ; clavier : la force monte seule pendant l'appui.
function marteler(n, graine, M) {
  const s = C.creer(n, graine, {}), r = C.alea(graine + 99); let t = 0, a = 0, h = 0, u = 0, x = 0;
  while (!(s.phase === 'fin' && s.t > .2) && t < 400) {
    C.avancer(s, C.PAS); t += C.PAS; s.ev.length = 0; if (M.absent) continue; a += C.PAS;
    if (s.phase === 'vise') { if (a > (M.pause || .15)) { u = Array.isArray(M.u) ? M.u[0] + r() * (M.u[1] - M.u[0]) : M.u; x = M.droit ? s.x0 : (r() - .5) * 4; h = M.appui ? M.appui : M.tient || .3; C.tirer(s, .05, x); a = 0; } }
    else if (s.phase === 'tire') { C.tirer(s, M.appui ? Math.min(1, .05 + .55 * s.alk * s.tenu) : u, x); if (s.tenu > h) { C.lacher(s); a = 0; } }
    else if (s.phase === 'glisse' && s.q.eq === 0 && M.frotte && a > 1 / M.frotte) { C.frotter(s, M.cote == null ? (r() - .5) * 2 : M.cote); a = 0; } else if (s.phase !== 'glisse') a = 0;
  }
  return { ok: !!s.reussi, score: C.score(s), t: s.temps, bloque: t >= 400 };
}
const moy = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), pc = x => (100 * x).toFixed(0).padStart(3) + ' %', med = L => [...L].sort((a, b) => a - b)[L.length >> 1];
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const JOUEURS_E = Object.assign({ expert: { doigt: 1.35, tient: 1.05, balai: 4.1, retard: .17, juge: .07, soin: 1, pense: .7, crochet: true } }, JOUEURS);
module.exports = { jouer, JOUEURS, equite: { PROFILS: JOUEURS_E, tirages: C.TIRAGES, jouer(p, n, graine, sel, f) { const h = C.alea(sel * 5 + 1), k = f || Math.max(.6, 1 + C.gauss(h) * .18), x = jouer(n, graine, Object.assign({}, p, { doigt: p.doigt * k, retard: p.retard * k, juge: p.juge * k }), {}, false, sel); return { score: x.score, reussi: x.ok, t: x.t }; } } };
if (isMainThread && require.main !== module) return;
if (!isMainThread) { const d = workerData, co = 1 + d.n / 2; let r;
  if (d.quoi === 'niveau') { const L = Array.from({ length: d.N }, (_, i) => jouer(d.n, 1000 + i * 17 + d.n * 7919, JOUEURS[d.j], {})), k = L.filter(x => x.ok); r = { ok: k.length / L.length, sc: moy(k.map(x => x.score)) / co, max: Math.max(...L.map(x => x.score)) / co, t: moy(L.map(x => x.t)), tm: Math.max(...L.map(x => x.t)), b: L.filter(x => x.bloque).length, pts: moy(L.map(x => x.pts)), md: [1875, 2250, 2450].map(v => moy(k.map(x => +(x.score / co >= v)))) }; }
  if (d.quoi === 'duree') { const h = Array.from({ length: 30 }, (_, i) => marteler(d.n, 900 + i * 13, { u: [.1, 1], tient: 2, pause: 1.5, frotte: 3 })), z = marteler(d.n, 5, { absent: true }); r = { h: moy(h.map(x => x.t)), hm: Math.max(...h.map(x => x.t)), z: z.t, b: +z.bloque }; }
  if (d.quoi === 'partie') { const L = Array.from({ length: d.N }, (_, i) => { const mem = {}; let n = 0, tot = 0, t = 0, elan = false; for (; n < 25; n++) { const x = jouer(n, 5e5 + d.g * 9973 + i * 131 + n * 17, JOUEURS[d.j], mem, elan); elan = x.score >= 2250 * (1 + n / 2); tot += x.score; t += x.t; if (!x.ok) break; } return { n: n + 1, tot, t }; }); r = L; }
  if (d.quoi === 'marteau') { const L = Array.from({ length: d.N }, (_, i) => marteler(0, 77 + i * 31, d.M)); r = { ok: moy(L.map(x => +x.ok)), max: Math.max(...L.map(x => x.score)), b: L.filter(x => x.bloque).length }; }
  parentPort.postMessage(r);
} else (async () => {
  const N = +process.argv[2] || 40, NN = +process.argv[3] || 14, Q = process.argv[4] || 'tout', T = [];
  if (Q === 'tout' || Q === 'niveaux') for (let n = 0; n < NN; n++) { for (const j in JOUEURS) T.push({ quoi: 'niveau', n, j, N }); T.push({ quoi: 'duree', n }); }
  if (Q === 'tout' || Q === 'parties') for (const j in JOUEURS) for (let g = 0; g < 4; g++) T.push({ quoi: 'partie', j, g, N: Math.ceil(N * .4) });
  const M = { 'même tirage droit, .48': { u: .48, droit: 1 }, 'même tirage droit, .5, balai': { u: .5, droit: 1, frotte: 3.5, cote: 0 }, 'tirage droit au hasard': { u: [.35, .6], droit: 1, frotte: 4 }, 'tirages au hasard': { u: [.05, 1] }, 'au hasard, balai affolé': { u: [.05, 1], frotte: 11 }, 'au hasard, balai en rythme': { u: [.3, .7], frotte: 4 }, 'clavier 0,8 s': { appui: .8, droit: 1, frotte: 4, cote: 0 }, 'clavier 0,9 s': { appui: .9, droit: 1 }, 'clavier 1 s, balai affolé': { appui: 1, droit: 1, frotte: 12 }, 'petits coups': { u: .04, droit: 1 } };
  if (Q === 'tout' || Q === 'marteaux') for (const k in M) T.push({ quoi: 'marteau', k, M: M[k], N: 400, n: 0 });
  const R = []; let i = 0; await Promise.all(Array.from({ length: Math.max(2, os.cpus().length) }, async () => { while (i < T.length) { const k = i++; R[k] = await new Promise((ok, non) => { const w = new Worker(__filename, { workerData: T[k] }); w.once('message', ok); w.once('error', non); }); } }));
  const de = q => T.map((t, k) => [t, R[k]]).filter(x => x[0].quoi === q); let niv = -1, b = 0, ko = 0;
  if (de('niveau').length) console.log('Joueurs simulés, ' + N + ' essais par niveau. Score divisé par le coefficient du niveau.');
  for (const [t, r] of de('niveau')) { if (t.n !== niv) { niv = t.n; const p = C.plan(niv), d = de('duree').find(x => x[0].n === niv)[1], m = d.h > 120 || d.z > 90; if (m) ko++; b += d.b; console.log((niv + 1) + '. ' + p.titre + ' : ' + p.objectif + ' | au hasard ' + d.h.toFixed(0) + ' s (max ' + d.hm.toFixed(0) + '), absent ' + d.z.toFixed(0) + ' s' + (m ? ' KO' : '')); } b += r.b; console.log('   ' + t.j.padEnd(10) + pc(r.ok) + '  réussi ' + r.sc.toFixed(0).padStart(4) + '  max ' + r.max.toFixed(0) + '  ' + r.t.toFixed(0) + ' s (max ' + r.tm.toFixed(0) + ')  argent, or, platine' + r.md.map(pc).join('') + (C.plan(niv).but ? '  points ' + r.pts.toFixed(1) : '')); }
  if (de('partie').length) { console.log('Parties enchaînées : niveau atteint'); for (const j in JOUEURS) { const L = de('partie').filter(x => x[0].j === j).flatMap(x => x[1]); console.log('   ' + j.padEnd(10) + [2, 3, 5, 8, 12].map(k => 'niv. ' + k + pc(moy(L.map(x => +(x.n >= k))))).join('  ') + '  médiane niv. ' + med(L.map(x => x.n)) + ', ' + med(L.map(x => x.tot)) + ' points, ' + (med(L.map(x => x.t)) / 60).toFixed(1) + ' min (' + L.length + ' parties)'); } }
  if (de('marteau').length) { console.log('Marteleurs, premier niveau (20 % et 1 200 points au plus)'); for (const [t, r] of de('marteau')) { const m = r.ok > .2; if (m) ko++; b += r.b; console.log('   ' + t.k.padEnd(30) + pc(r.ok) + '  max ' + r.max + (m ? '  KO' : '')); } }
  console.log('Parties bloquées : ' + b); process.exit(ko || b ? 1 : 0);
})();
