const { ouvrir, des } = require('./simples-outils.js');
module.exports = {
  // Au poignet, dans le vert, jamais au contact de l'anneau ; le raté part droit sur le gardien.
  hockey: () => { const o = ouvrir('hockey', /^if \(A ===/, '{ J, parfait, manche }'); return (rate, n, i) => {
    const d = des(7 + i * 7919), T = {}, est = a => a in T ? T[a] : T[a] = d() < rate, J = o.J, choisir = J.choisir, f = o.parfait({ bord: 0, petites: { includes: a => !est(a) }, rates: { includes: est } }); let pause = {};
    const r = o.manche(n, s => { if (s.ph === 'vise') { const k = s.att + '/' + s.cote; if (!(k in pause)) pause[k] = s.tr + 0.45 + 0.3 * d(); if (s.tr < pause[k]) return; } f(s); });
    return { score: J.score(r.s), reussi: !!r.s.reussi, t: r.t, coeur: r.s.stats.parfaits, verts: r.s.stats.buts, gestes: r.s.tirs };
  }; },
};
