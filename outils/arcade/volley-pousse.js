// Un doigt qui vise à fond (fond, coins, lignes, court) et lève dans le vert : part des frappes qui sortent. Attendu : 0 % dans le vert. Le contre d'en face est compté à part.
// Joueurs simulés. Usage : node outils/arcade/volley-pousse.js [parties : 12] [niveaux] (VOLLEY=<fichier> : une autre version)
const { J, equite } = require('./volley-etalon.js'), NB = +process.argv[2] || 12, L = (process.argv[3] || '1,2,4,5,7,8,11,12').split(',').map(v => v - 1); void equite; let ko = 0;
// retard : celui de l'écran (s) ; ecart : lever voulu avant (-) ou après l'instant idéal, en part de la fenêtre verte.
const mesurer = (X, Z, retard, ecart, n) => {
  const r = { vert: 0, horsVert: 0, contre: 0, tout: 0, hors: 0 };
  for (let i = 0; i < NB; i++) {
    const s = J.creer(n, 1 + i * 7919), T = s.T; J.lancer(s); let vol = null, p = 0, k = 0, tir = null; while (!s.fini && s.tr < 300) {
      if (s.vol !== vol) { vol = s.vol; p = 0; k++; } if (s.ph === 'recoit' && vol && vol.type !== 'faute') J.guider(s, vol.b[0], vol.b[2]); else if (s.ph === 'monte' && !s.tenu && s.tp > 0.3) J.appuyer(s, k % s.opt.length);
      else if ((s.ph === 'elan' || s.ph === 'saut') && s.tenu) { if (p < 12) { p++; J.viser(s, s.mire.x + X * (k % 4 < 2 ? 1 : -1) / 12, s.mire.z + Z / 12); } if (s.ph === 'saut' && J.ecartSaut(s) >= retard * J.REG.ral + ecart * J.REG.parfait * T.fen) J.lacher(s); }
      J.pas(s, 1 / 120); if (s.tir && s.tir !== tir) { tir = s.tir; const out = tir.res === 'dehors'; r.tout++; if (out) r.hors++; if (tir.just > 0) { r.vert++; if (out) r.horsVert++; if (tir.res === 'contre') r.contre++; } }
    }
  } return r;
};
for (const [nom, X, Z] of [['fond', 0, 9], ['coin', 9, 9], ['ligne', 9, 0], ['court', 9, -9]]) for (const [retard, ecart] of [[0, 0], [0.04, 0], [0.08, 0], [0, -1.5], [0, 1.5]]) {
  const S = L.map(n => mesurer(X, Z, retard, ecart, n)), tot = k => S.reduce((a, r) => a + r[k], 0), pc = (a, b) => (100 * a / (b || 1)).toFixed(1) + ' %'; if (tot('horsVert')) ko++;
  console.log(nom.padEnd(6), ecart ? (ecart < 0 ? 'un peu tôt   ' : 'un peu tard  ') : 'retard ' + String(retard * 1000).padStart(2) + ' ms ', '| dans le vert', String(tot('vert')).padStart(4), ': dehors', pc(tot('horsVert'), tot('vert')), 'contrées', pc(tot('contre'), tot('vert')), '| toutes', String(tot('tout')).padStart(4), ': dehors', pc(tot('hors'), tot('tout')), '| par niveau', S.map((r, i) => L[i] + 1 + ':' + Math.round(100 * r.hors / (r.tout || 1))).join(' '));
}
process.exit(ko ? 1 : 0);
