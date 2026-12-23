// Étalon du bowling de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : erreur de timing sur les deux curseurs, distraction devant la seringue, part de préparation du tir.
// Usage : node outils/arcade/bowling-etalon.js [parties par profil, 200 par défaut] [niveau de départ, 0 par défaut]
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'bowling.js'));
const K = +(process.argv[2] || 200), DEPART_N = +(process.argv[3] || 0);
let g = 7; const alea = () => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const rouler = (p, fl, x, a, e, t0) => { const s = J.creerLancer(p, fl, x, a, e, t0); let n = 0; while (!s.fini && n++ < 7000) J.pasLancer(s, 1 / 240); return s; };
// Le groupe de flacons le plus fourni (les lots en deux paquets se prennent un paquet à la fois).
function cible(fl) {
  const R = fl.filter(q => !q.tombe).sort((a, b) => a.x - b.x), G = []; let c = [];
  for (const q of R) { if (c.length && q.x - c[c.length - 1].x > 46) { G.push(c); c = []; } c.push(q); }
  if (c.length) G.push(c);
  G.sort((a, b) => b.length - a.length);
  return G[0].reduce((s, q) => s + q.x, 0) / G[0].length;
}
// Préparation d'un tir : le joueur appliqué essaie quelques positions et effets « de tête » (sans seringue) et garde le meilleur.
function preparer(p, fl, soin) {
  const cx = cible(fl); let best = { x: cx, e: 0, n: -1 };
  if (alea() > soin) return best;
  for (const e of [0, -1, 1]) for (const dx of [0, -14, 14, -28, 28, -42, 42]) {
    const x = Math.max(82, Math.min(278, cx + dx)), s = rouler(Object.assign({}, p, { seringue: 0 }), fl, x, 0, e, 0), n = s.quilles.filter(q => q.la && q.tombee).reduce((a, q) => a + (q.or ? 3 : q.lest ? 2 : 1), 0);
    if (n > best.n) best = { x, e, n };
  }
  return best;
}
function niveau(n, sig, ignore, reac, soin) {
  const p = J.plan(n); let horloge = alea() * 10, reste = p.temps, pts = 0, strikes = 0, duree = 0;
  const passer = dt => { reste -= dt; duree += dt; };
  for (let i = 0; i < p.lots.length && reste > 0; i++) {
    const fl = p.lots[i].map(q => Object.assign({ tombe: false }, q)); let tir = 0;
    while (tir < 2 && reste > 0 && fl.some(q => !q.tombe)) {
      const v = preparer(p, fl, soin), w = 2.5 * p.vif, u = Math.asin(Math.max(-1, Math.min(1, (v.x - 180) / 100))); let tp = 1e9;
      for (let k = 0; k < 4; k++) for (const b of [u / w, (Math.PI - u) / w]) { const z = b + k * 2 * Math.PI / w; if (z >= reac && z < tp) tp = z; }
      tp += gauss() * sig; const x = 180 + Math.sin(tp * w) * 100; horloge += tp * (p.seringue || 0); passer(tp);
      const regarde = alea() >= ignore, wa = 3.6 * p.vif; let ta = 0;
      for (let k = 1; k < 14; k++) {
        ta = k * Math.PI / wa; if (ta < reac) continue; if (!p.seringue || !regarde) break;
        if (Math.abs(x - J.xSeringue(p, horloge + (ta + (J.DEPART - J.SY) / 540) * p.seringue)) > p.sl + 36) break;
      }
      ta += gauss() * sig; horloge += ta * (p.seringue || 0); passer(ta);
      if (reste <= 0) break;
      const s = rouler(p, fl, x, Math.sin(ta * wa) * 12, v.e, horloge); passer(p.seringue ? (s.ts - horloge) / p.seringue : 2.2); horloge = s.ts; tir++;
      s.quilles.forEach((q, j) => { if (q.la && q.tombee) fl[j].tombe = true; });
    }
    if (tir) { pts += J.pointsSerie(fl, tir); if (tir === 1 && fl.every(q => q.tombe)) { strikes++; reste = Math.min(p.temps + 12, reste + 3); } }
  }
  return { reussi: pts >= p.but, score: J.scoreNiveau(p, pts), pts, strikes, duree: duree + 1 };
}
function profil(nom, sig, ignore, reac, soin) {
  const atteint = Array(16).fill(0), essais = Array(16).fill(0), reussis = Array(16).fill(0); let dur = 0, score = 0, niv = 0, parNiv = 0, nNiv = 0;
  for (let i = 0; i < K; i++) {
    let n = DEPART_N, d = 0, sc = 0;
    for (; n < 40; n++) { const r = niveau(n, sig, ignore, reac, soin); d += r.duree + 6; sc += Math.min(r.score, 3000 * (1 + n / 2)); parNiv += r.duree; nNiv++; if (n < 16) { essais[n]++; if (r.reussi) reussis[n]++; } if (!r.reussi) break; }
    atteint[Math.min(15, n)]++; dur += d; score += sc; niv += n + 1;
  }
  console.log(nom.padEnd(11), '| niveaux joués', (niv / K).toFixed(1), '| partie', (dur / K / 60).toFixed(1) + ' min', '| niveau', (parNiv / nNiv).toFixed(0) + ' s', '| score moyen', Math.round(score / K),
    '\n   réussite par niveau (%) :', reussis.slice(0, 14).map((v, i) => essais[i] ? Math.round(100 * v / essais[i]) : '.').join(' '),
    '\n   partie arrêtée au niveau (%) :', atteint.map(v => Math.round(100 * v / K)).join(' '));
}
console.log('Bowling d\'arcade,', K, 'parties par profil (simulations). Entre deux niveaux : 6 s comptées.');
profil('maladroit', 0.18, 0.4, 0.9, 0.1); profil('moyen', 0.09, 0.15, 0.6, 0.5); profil('adroit', 0.035, 0, 0.4, 1);
