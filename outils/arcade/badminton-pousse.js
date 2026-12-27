// Un doigt qui vise à fond (fond, coins, lignes, court) et lève dans le vert : part des frappes qui sortent ou restent au filet. Attendu : 0 % dans le vert.
// Mesure aussi une frappe un peu en avance, et le temps entre deux frappes. Joueurs simulés. Usage : node outils/arcade/badminton-pousse.js [parties : 12] [niveaux] (BADMINTON=<fichier> : une autre version)
const path = require('path'), R = path.join(__dirname, '..', '..'); globalThis.window = globalThis; require(path.join(R, 'arcade/socle.js')); require(process.env.BADMINTON ? path.resolve(process.env.BADMINTON) : path.join(R, 'arcade/jeux/badminton.js'));
const C = PharmacoArcadeNiveaux.badminton._coeur, NB = +process.argv[2] || 12, L = (process.argv[3] || '1,3,4,6,7,8,11').split(',').map(v => v - 1), med = T => T.sort((a, b) => a - b)[T.length >> 1] || 0; let ko = 0;
// retard : celui de l'écran (s), que le jeu apprend ; avance : lever voulu avant l'instant idéal, en part de la fenêtre verte.
const mesurer = (X, Z, retard, avance, n) => {
  const r = { vert: 0, horsVert: 0, filetVert: 0, tout: 0, hors: 0, dt: [], ok: 0 };
  for (let i = 0; i < NB; i++) {
    const s = C.creer(n, 1 + i * 7919); s.lag = 0.04; C.lancer(s); let N = -1, q = null, t0 = -1; while (!s.fini && s.tr < 300) {
      const c = s.coups; C.unPas(s); s.evt.length = 0; if (s.ph !== 'vient' || !s.pr || !s.pr.S) { if (s.ph === 'res') t0 = -1; continue; }
      if (s.v.n !== N) { if (s.tenu) C.lever(s); N = s.v.n; q = { t: s.tr + 0.18, k: 0, p: 0 }; } if (s.tr < q.t || q.f) continue; if (!s.tenu) C.poser(s, s.part ? (s.pr.S.x < 0 ? -1 : 1) : 0);
      if (!s.vise) { const S = s.pr.S, k = Math.min(1, (s.tr - q.t) / 0.2 + 0.08) - q.k; if (k > 0) { q.k += k; C.glisser(s, (S.x - s.org.x) * k, (S.z - s.org.z) * k); } continue; }
      if (q.p < 10) { q.p++; C.glisser(s, X * (N % 4 < 2 ? 1 : -1) / 10, Z / 10); }
      const fen = C.REG.pile * s.T.fen, e = C.ecartS(s); if (e >= (0.04 + (retard - 0.04)) * s.T.ral - avance * fen && s.v.t >= s.pr.tA) { q.f = 1; if (!C.lever(s) || s.coups === c) continue; const b = s.balle0 || s.v || s.files[s.files.length - 1], p = s.pr; if (!b || !p) continue; if (t0 >= 0) r.dt.push(s.tr - t0); t0 = s.tr; const vert = Math.abs(b.e) <= fen, dehors = !p.dedans; r.tout++; if (dehors) r.hors++; if (vert) { r.vert++; if (p.filet) r.filetVert++; else if (dehors) r.horsVert++; } }
    } r.ok += s.reussi;
  } return r;
};
for (const [nom, X, Z] of [['fond', 0, 9], ['coin', 9, 9], ['ligne', 9, 0], ['court', 9, -9]]) for (const [retard, avance] of [[0, 0], [0.04, 0], [0.08, 0], [0.04, 0.9], [0.04, 1.6]]) {
  const S = L.map(n => mesurer(X, Z, retard, avance, n)), tot = k => S.reduce((a, r) => a + r[k], 0), pc = (a, b) => (100 * a / (b || 1)).toFixed(1) + ' %'; if (tot('horsVert') + tot('filetVert')) ko++;
  console.log(nom.padEnd(6), avance ? 'avance ' + avance + ' fenêtre' : 'retard ' + String(retard * 1000).padStart(2) + ' ms    ', '| dans le vert', String(tot('vert')).padStart(4), ': dehors', pc(tot('horsVert'), tot('vert')), 'filet', pc(tot('filetVert'), tot('vert')), '| toutes', String(tot('tout')).padStart(4), ': perdues', pc(tot('hors'), tot('tout')), '| par niveau', S.map((r, i) => L[i] + 1 + ':' + Math.round(100 * r.hors / (r.tout || 1))).join(' '), '| entre deux frappes', med(S.flatMap(r => r.dt)).toFixed(2), 's');
}
process.exit(ko ? 1 : 0);
