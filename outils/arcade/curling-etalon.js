// Étalon du curling d'arcade : des joueurs simulés jouent le cœur du jeu, sans dessin.
// node outils/arcade/curling-etalon.js [essais, 40] [niveaux, 14] [tout|niveaux|parties|marteaux|montee]   (montee : pierres, règles, durée, score du pilote quand il ne rate rien (attendu : 2 480 à 2 540), puis avec une pierre manquée (attendu : sous 2 450) et deux)
// Ce sont des simulations : écarts de doigt, de lecture et de réaction choisis pour figurer un maladroit, un moyen, un adroit ; aucun vrai joueur mesuré.
const path = require('path'), C = require(process.env.CURLING || path.join(__dirname, '../../arcade/jeux/curling.js')), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), os = require('os');
// doigt : écart du tirage (px de l'écran de 360) ; tient : durée du tirage (s) ; tempo : écart de l'appui à la fermeture de l'anneau (s) ; oubli : appuis oubliés ou du mauvais côté ; retard : réaction pendant la glisse (s) ; juge : erreur de lecture (m) ; soin : part des coups réfléchis ; crochet : sait donner l'effet
const JOUEURS = {
  maladroit: { doigt: 7, tient: 2.1, tempo: .075, oubli: .1, retard: .85, juge: .42, soin: .5, pense: 1.4 },
  moyen: { doigt: 3.8, tient: 1.6, tempo: .05, oubli: .05, retard: .45, juge: .24, soin: .8, pense: 1 },
  adroit: { doigt: 1.9, tient: 1.2, tempo: .032, oubli: .02, retard: .22, juge: .1, soin: 1, pense: .8, crochet: true },
  expert: { doigt: 1.35, tient: 1.05, tempo: .024, oubli: .01, retard: .17, juge: .07, soin: 1, pense: .7, crochet: true },
};
const PILOTE = { doigt: 0, tient: 1, tempo: 0, oubli: 0, retard: .1, juge: 0, soin: 1, pense: .6, crochet: true, pile: 1 };   // sans erreur de main ni de lecture : un plafond, pas un joueur
const PX = .036, LEN = 112;
function jouer(n, graine, J, mem, elan, sel) {
  const s = C.creer(n, graine, mem, elan, sel && sel * 31 + 7), r = C.alea((sel || graine) * 7 + 3), rS = sel && C.alea(sel * 13 + 5), g = () => C.gauss(r); let c = null, att = 0, t = 0, pro = 0, kb = 0, qd = 0, dc = 1;
  while (!(s.phase === 'fin' && s.t > .2) && t < 400) {
    const av = C.score(s); C.avancer(s, C.PAS); t += C.PAS; let gain = 0; for (const e of s.ev) { if (e.t === 'mot' && e.k === 'rate') s.ratees = (s.ratees || 0) + 1; gain += e.gain || (e.t === 'compte' ? e.c.gain || 0 : 0); if (e.t === 'mot' && e.k !== 'rate' && e.k !== 'adv' && s.phase === 'pose' && !e.gain && av < 3000 * s.p.coef) s.muet = (s.muet || 0) + 1; } if (gain !== C.score(s) - av || !s.objectif && C.score(s) >= 1000 * s.p.coef) s.faux = (s.faux || 0) + 1; s.ev.length = 0;   // le « + » annoncé est le gain du score, et une pierre utile le fait toujours monter
    if (s.phase === 'vise') {
      if (!c) { c = r() < J.soin ? C.choisir(s, 0, null, { r: rS,  dx: .25, dd: .4, fin: !!J.crochet, effets: J.crochet && s.P.length ? [-1, 0, 1] : [0] }) : C.resoudre(s, 0, C.T, 0); if (s.p.genre === 'garde') { const cd = Math.sign(s.x0), G = J.pile ? s.P.reduce((a, b) => b.x * cd > a.x * cd ? b : a) : s.P[0]; c = { ...C.resoudre(s, 0, C.T, 0), g: { y: G.y, x: G.x + cd * (.72 + (J.soin < 1 ? .08 : 0)) } }; c.xv = s.x0 + (c.g.x - s.x0) * C.T / c.g.y; } att = J.pense * (.7 + r() * .6); if (s.stock && !s.arme && (s.stock === 'gel' ? !c.sortie : c.sortie || s.P.some(q => q.y < 13.5))) C.armer(s); }
      if ((att -= C.PAS) <= 0) { c.u = C.uDe(c.v) + g() * J.doigt / LEN - (c.sortie ? 0 : .012); if (J.pile) { const w = c.sortie ? C.UC : C.uPour(s, C.T); if (c.sortie || c.g || !c.y || c.y > C.T - 1.6) c.u = w; } c.vx = c.xv + g() * J.doigt * PX; if (J.fautes && J.fautes.includes(s.lance)) { c.vx += c.vx > s.x0 ? 1.25 : -1.25; c.u += .01; c.rate = 1; } c.fin = J.tient * (.75 + r() * .5); C.tirer(s, .05, s.x0); }
    } else if (s.phase === 'tire') {
      const k = Math.min(1, s.tenu / (c.fin * .7)); C.tirer(s, Math.max(.03, c.u * k), s.x0 + (c.vx - s.x0) * k); if (c.e && s.e !== c.e && k > .6) C.crochet(s, c.e);
      if (s.tenu > c.fin) { let ok = true; if (s.robot && r() < J.soin && s.reste > .3) { const R = s.robot, v = C.vDe(s.u), tr = 2 * (C.DEP + C.REC * s.u) / v + temps(s, v, R.y) / .92, x = s.x0 + (s.xv - s.x0) * R.y / C.T, rx = Math.sin((R.t + tr) * R.w) * R.amp; ok = Math.abs(rx - x) > R.r + C.RS + .25; } if (ok) { C.lacher(s); pro = J.retard * (.7 + r() * .6); kb = 0; qd = 0; c.bx = g() * J.juge; c.by = g() * J.juge; } }
    } else if (s.phase === 'glisse' && s.q.eq === 0 && !s.q.touche) {
      // À chaque battement, un choix fait un peu avant la fermeture de l'anneau, d'après ce qu'il voyait : à gauche, à droite, ou rien.
      const B = s.p.bat; if (!s.tb || s.tb < C.PAS * 1.5) { kb = 0; qd = 0; pro = J.retard * (.7 + r() * .6); }
      if (qd && s.tb >= qd) { C.frotter(s, dc); qd = 0; }
      if (!qd && s.tb > (kb + 1) * B - Math.min(.3, .1 + J.retard * .25)) { const k = kb++;
        if (!(c && c.rate) && s.tb > pro && (k > 0 || s.tb < B)) {
          if (!c) c = { x: 0, y: C.T, bx: g() * J.juge, by: g() * J.juge }; const G = c.g && s.q.y < c.g.y + .1, X = G ? c.g.x : (c.x || 0) + (c.dv || 0), by = c.y || C.T, f = s.p.fant ? 1 : 1.7, p = C.predire(s, s.q, G ? { y: c.g.y } : c.sortie ? { y: by - 2 * C.RS } : {}), ex = X - p.x + c.bx * f, ey = by - p.y + c.by * f; let v = 0;
          if (Math.abs(ex) > .24) v = Math.sign(ex); else if (!c.sortie && ey > .3 && !G || c.sortie && s.chaleur < 1 && !s.use) v = s.der ? -s.der.c : dc > 0 ? -1 : 1;
          if (J.pile) {   // le pilote parfait essaie les trois choix de ce battement et garde celui qui finit le plus près du but
            const d = s.der, b = k => !k ? null : !d ? { f: .6, c: .5 * k, k: 1 } : d.c === k ? { f: .4, c: k, k: 1 } : { f: 1, c: 0, k: 1 }, cout = k => { const o = { b: b(k), bt: B * 1.15, dt: 1 / 60 }; if (G) o.y = c.g.y; else if (c.sortie) o.y = by - 2 * C.RS; const z = C.predire(s, s.q, o); return (G || c.sortie ? Math.abs(z.x - X) : Math.hypot(z.x - X, z.y - by)) + (k ? .015 : 0); }; let m = cout(0); v = 0; for (const k of [-1, 1]) { const x = cout(k); if (x < m) { m = x; v = k; } }
          }
          if (v && r() > J.oubli) { dc = r() < J.oubli ? -v : v; qd = Math.max(s.tb + .01, (k + 1) * B + g() * J.tempo); }
        }
      }
    } else if (s.phase === 'pose' || s.phase === 'pense') c = null;
  }
  return { ok: !!s.reussi, score: C.score(s), t: s.temps, st: s.st, pts: s.pts, r: s.brut / C.parfait(s), bonus: s.bonus, ratees: s.ratees || 0, faux: (s.faux || 0) + (s.muet || 0), bloque: t >= 400 };
}
const temps = (s, v, y) => { const q = C.partir(s, s.xv, 0, v); let t = 0; const o = { ...q }; const S = { ...s, bosses: [], gel: [] }; void S; let yy = 0, vv = v; while (yy < y && t < 4) { vv -= (1.25 + .36 * vv) * s.p.mu / 60; yy += vv / 60; t += 1 / 60; if (vv < .3) break; } void o; return t; };
// Marteleurs : même geste ou gestes au hasard, sans lire l'écran. u : force tirée (nombre fixe, ou intervalle) ; droit : tire toujours tout droit ; frotte : coups par seconde ; clavier : la force monte seule pendant l'appui.
function marteler(n, graine, M) {
  const s = C.creer(n, graine, {}), r = C.alea(graine + 99); let t = 0, a = 0, h = 0, u = 0, x = 0;
  while (!(s.phase === 'fin' && s.t > .2) && t < 400) {
    C.avancer(s, C.PAS); t += C.PAS; s.ev.length = 0; if (M.absent) continue; a += C.PAS;
    if (s.phase === 'vise') { if (a > (M.pause || .15)) { u = Array.isArray(M.u) ? M.u[0] + r() * (M.u[1] - M.u[0]) : M.u; x = M.droit ? s.x0 : (r() - .5) * 4; h = M.appui ? M.appui : M.tient || .3; C.tirer(s, .05, x); a = 0; } }
    else if (s.phase === 'tire') { C.tirer(s, M.appui ? Math.min(1, .05 + .55 * s.alk * s.tenu) : u, x); if (s.tenu > h) { C.lacher(s); a = 0; } }
    else if (s.phase === 'glisse' && s.q.eq === 0 && M.frotte && a > 1 / M.frotte * (M.jeu ? .6 + r() * .8 : 1)) { C.frotter(s, M.cote == null ? r() - .5 : M.cote); a = 0; } else if (s.phase !== 'glisse') a = 0;
  }
  return { ok: !!s.reussi, score: C.score(s), t: s.temps, bloque: t >= 400 };
}
const moy = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), pc = x => (100 * x).toFixed(0).padStart(3) + ' %', med = L => [...L].sort((a, b) => a - b)[L.length >> 1];
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const JOUEURS_E = JOUEURS;
module.exports = { jouer, JOUEURS, equite: { PROFILS: JOUEURS_E, tirages: C.TIRAGES, jouer(p, n, graine, sel, f) { const h = C.alea(sel * 5 + 1), k = f || Math.max(.6, 1 + C.gauss(h) * .18), x = jouer(n, graine, Object.assign({}, p, { doigt: p.doigt * k, retard: p.retard * k, juge: p.juge * k }), {}, false, sel); return { score: x.score, reussi: x.ok, t: x.t }; } } };
if (isMainThread && require.main !== module) return;
if (!isMainThread) { const d = workerData, co = 1 + d.n / 2; let r;
  if (d.quoi === 'niveau') { const L = Array.from({ length: d.N }, (_, i) => jouer(d.n, 1000 + i * 17 + d.n * 7919, JOUEURS[d.j], {})), k = L.filter(x => x.ok); r = { ok: k.length / L.length, sc: moy(k.map(x => x.score)) / co, max: Math.max(...L.map(x => x.score)) / co, t: moy(L.map(x => x.t)), tm: Math.max(...L.map(x => x.t)), b: L.filter(x => x.bloque).length, pts: moy(L.map(x => x.pts)), md: [1875, 2250, 2450].map(v => moy(k.map(x => +(x.score / co >= v)))) }; }
  if (d.quoi === 'montee') { const G = Function(require('fs').readFileSync(path.join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')()('curling', d.n, C.TIRAGES[d.n] || 0), q = J => { const M = C.plan(d.n).pierres * C.plan(d.n).bouts, L = Array.from({ length: d.N }, (_, i) => jouer(d.n, G, J.rate ? { ...J, fautes: [i % M, (i + (M >> 1)) % M].slice(0, J.rate) } : J, {}, false, 1 + i * 37)), k = L.filter(x => x.ok), z = J.pile && !J.rate ? k.filter(x => !x.ratees) : k; return { ok: k.length / L.length, nz: z.length / L.length, m: med((z.length ? z : k).map(x => x.score)) / co, lo: Math.min(...(z.length ? z : k).map(x => x.score)) / co, t: med(L.map(x => x.t)), faux: L.reduce((a, x) => a + x.faux, 0) }; }; r = [q(PILOTE), q({ ...PILOTE, rate: 1 }), q({ ...PILOTE, rate: 2 }), q(JOUEURS.moyen)]; }
  if (d.quoi === 'duree') { const h = Array.from({ length: 30 }, (_, i) => marteler(d.n, 900 + i * 13, { u: [.1, 1], tient: 2, pause: 1.5, frotte: 3 })), z = marteler(d.n, 5, { absent: true }); r = { h: moy(h.map(x => x.t)), hm: Math.max(...h.map(x => x.t)), z: z.t, b: +z.bloque }; }
  if (d.quoi === 'partie') { const L = Array.from({ length: d.N }, (_, i) => { const mem = {}; let n = 0, tot = 0, t = 0, elan = false; for (; n < 25; n++) { const x = jouer(n, 5e5 + d.g * 9973 + i * 131 + n * 17, JOUEURS[d.j], mem, elan); elan = x.score >= 2250 * (1 + n / 2); tot += x.score; t += x.t; if (!x.ok) break; } return { n: n + 1, tot, t }; }); r = L; }
  if (d.quoi === 'marteau') { const L = Array.from({ length: d.N }, (_, i) => marteler(d.n, 77 + i * 31, d.M)); r = { ok: moy(L.map(x => +x.ok)), max: Math.max(...L.map(x => x.score)), b: L.filter(x => x.bloque).length }; }
  parentPort.postMessage(r);
} else (async () => {
  const MN = (process.env.MN || '1,2,3').split(',').map(v => v - 1), N = +process.argv[2] || 40, NN = +process.argv[3] || 14, Q = process.argv[4] || 'tout', T = [], DE = +(process.env.DE || 1) - 1;   // DE=5 : commencer au niveau 5 ; QUI=adroit,expert : ces profils seulement
  if (Q === 'tout' || Q === 'niveaux') for (let n = DE; n < NN; n++) { for (const j in JOUEURS) if (!process.env.QUI || process.env.QUI.split(',').includes(j)) T.push({ quoi: 'niveau', n, j, N }); T.push({ quoi: 'duree', n }); }
  if (Q === 'tout' || Q === 'parties') for (const j in JOUEURS) for (let g = 0; g < 4; g++) T.push({ quoi: 'partie', j, g, N: Math.ceil(N * .4) });
  if (Q === 'montee') for (let n = DE; n < NN; n++) T.push({ quoi: 'montee', n, N });
  const M = { 'même tirage droit, .48': { u: .48, droit: 1 }, 'même tirage droit, .5, balai': { u: .5, droit: 1, frotte: 3.5, cote: 0 }, 'tirage droit au hasard': { u: [.35, .6], droit: 1, frotte: 4 }, 'tirages au hasard': { u: [.05, 1] }, 'au hasard, balai affolé': { u: [.05, 1], frotte: 11 }, 'au hasard, balai au rythme': { u: [.3, .7], frotte: 1.8, jeu: 1 }, 'droit, balai affolé': { u: .45, droit: 1, frotte: 9, jeu: 1 }, 'droit, balai au hasard': { u: .45, droit: 1, frotte: 3, jeu: 1 }, 'clavier 0,8 s': { appui: .8, droit: 1, frotte: 4, cote: 0 }, 'clavier 0,9 s': { appui: .9, droit: 1 }, 'clavier 1 s, balai affolé': { appui: 1, droit: 1, frotte: 12 }, 'petits coups': { u: .04, droit: 1 } };
  if (Q === 'tout' || Q === 'marteaux') for (const n of MN) for (const k in M) T.push({ quoi: 'marteau', k, M: M[k], N: 100, n });
  const R = []; let i = 0; await Promise.all(Array.from({ length: Math.max(2, os.cpus().length) }, async () => { while (i < T.length) { const k = i++; R[k] = await new Promise((ok, non) => { const w = new Worker(__filename, { workerData: T[k] }); w.once('message', ok); w.once('error', non); }); } }));
  const de = q => T.map((t, k) => [t, R[k]]).filter(x => x[0].quoi === q); let niv = -1, b = 0, ko = 0;
  if (de('niveau').length) console.log('Joueurs simulés, ' + N + ' essais par niveau. Score divisé par le coefficient du niveau.');
  for (const [t, r] of de('niveau')) { if (t.n !== niv) { niv = t.n; const p = C.plan(niv), d = de('duree').find(x => x[0].n === niv)[1], m = d.h > 120 || d.z > 90; if (m) ko++; b += d.b; console.log((niv + 1) + '. ' + p.titre + ' : ' + p.objectif + ' | au hasard ' + d.h.toFixed(0) + ' s (max ' + d.hm.toFixed(0) + '), absent ' + d.z.toFixed(0) + ' s' + (m ? ' KO' : '')); } b += r.b; console.log('   ' + t.j.padEnd(10) + pc(r.ok) + '  réussi ' + r.sc.toFixed(0).padStart(4) + '  max ' + r.max.toFixed(0) + '  ' + r.t.toFixed(0) + ' s (max ' + r.tm.toFixed(0) + ')  argent, or, platine' + r.md.map(pc).join('') + (C.plan(niv).but ? '  points ' + r.pts.toFixed(1) : '')); }
  if (Q === 'montee') { const vus = {}; for (const [t, r] of de('montee')) { const p = C.plan(t.n), X = [p.genre, p.special, ...['neige', 'bosses', 'robot', 'mixte', 'vol', 'avance', 'or', 'portes', 'bon', 'double'].filter(k => p[k]), p.mu !== 1 && 'glace vive', !p.fant && 'sans repère'].filter(Boolean), neuf = X.filter(x => !vus[x]); X.forEach(x => { vus[x] = 1; }); const faux = r.reduce((a, x) => a + x.faux, 0); if (r[0].m < 2480 || r[0].m > 2545 || r[1].m >= 2450 || faux) ko++; console.log(String(t.n + 1).padStart(2), p.titre.padEnd(30), '| pierres', String(p.pierres * p.bouts).padStart(2), p.bouts > 1 ? 'en ' + p.bouts + ' bouts' : '          ', '| règles', X.join(', '), '| neuf :', neuf.join(', ') || 'mélange', '| durée du moyen', Math.round(r[3].t) + ' s | sans faute', Math.round(r[0].m), '(au moins ' + Math.round(r[0].lo) + ', ' + pc(r[0].nz) + ' des parties, gagne' + pc(r[0].ok) + ') | une pierre manquée', Math.round(r[1].m), '| deux', Math.round(r[2].m), '| gains faux ou muets', faux); } process.exit(ko ? 1 : 0); }
  if (de('partie').length) { console.log('Parties enchaînées : niveau atteint'); for (const j in JOUEURS) { const L = de('partie').filter(x => x[0].j === j).flatMap(x => x[1]); console.log('   ' + j.padEnd(10) + [2, 3, 5, 8, 12].map(k => 'niv. ' + k + pc(moy(L.map(x => +(x.n >= k))))).join('  ') + '  médiane niv. ' + med(L.map(x => x.n)) + ', ' + med(L.map(x => x.tot)) + ' points, ' + (med(L.map(x => x.t)) / 60).toFixed(1) + ' min (' + L.length + ' parties)'); } }
  if (de('marteau').length) { console.log('Marteleurs, niveaux 1 à 3 (20 % au premier, 15 % ensuite)'); for (const [t, r] of de('marteau')) { const m = r.ok > (t.n ? .15 : .2); if (m) ko++; b += r.b; console.log('   ' + (t.n + 1) + ' ' + t.k.padEnd(30) + pc(r.ok) + '  max ' + r.max + (m ? '  KO' : '')); } }
  console.log('Parties bloquées : ' + b); process.exit(ko || b ? 1 : 0);
})();
