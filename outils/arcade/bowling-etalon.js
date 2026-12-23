// Étalon du bowling de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : erreur de timing sur les deux curseurs, distraction devant la seringue, part de préparation du tir.
// Usage : node outils/arcade/bowling-etalon.js [parties par profil, 200 par défaut] [niveau de départ, 0 par défaut]   (un processus par profil)
//         node outils/arcade/bowling-etalon.js isole [essais, 150 par défaut]   réussite de chaque niveau joué seul, sans l'effet de sélection des parties
//         node outils/arcade/bowling-etalon.js blocage [lancers par niveau, 4000 par défaut]   la boule sort toujours, et vite
// BOWLING=<fichier> compare une autre version du cœur.
const J = require(process.env.BOWLING || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'bowling.js')), { fork } = require('child_process');
const ARG = process.argv.slice(2), MODE = ['isole', 'blocage'].includes(ARG[0]) ? ARG.shift() : 'parties', QUI = process.env.PROFIL;
const K = +(ARG[0] || { parties: 200, isole: 150, blocage: 4000 }[MODE]), DEPART_N = +(ARG[1] || 0);
let g = 7; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // mulberry32
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const rouler = (p, fl, x, a, e, t0, pas) => { const s = J.creerLancer(p, fl, x, a, e, t0), dt = 1 / (pas || 240); let n = 0; while (!s.fini && n++ < 7000) J.pasLancer(s, dt); s.duree = n * dt; return s; };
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
    const x = Math.max(82, Math.min(278, cx + dx)), s = rouler(Object.assign({}, p, { seringue: 0 }), fl, x, 0, e, 0, 120), n = s.quilles.filter(q => q.la && q.tombee).reduce((a, q) => a + (q.or ? 3 : q.lest ? 2 : 1), 0);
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
      const s = rouler(p, fl, x, Math.sin(ta * wa) * 12, v.e, horloge); passer(s.duree); horloge = s.ts; tir++;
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
// Chaque niveau joué seul, K fois : la vraie courbe de dureté, sans le tri des joueurs qui y arrivent.
function isole(nom, sig, ignore, reac, soin) {
  const T = [], E = [];
  for (let n = 0; n < 18; n++) { let r = 0, e = 0; for (let i = 0; i < K; i++) { const x = niveau(n, sig, ignore, reac, soin); if (x.reussi) r++; e += Math.min(3, x.score / 1000 / (1 + n / 2)); } T.push(Math.round(100 * r / K)); E.push((e / K).toFixed(1)); }
  console.log(nom.padEnd(11), '| réussite (%) :', T.join(' '), '\n            | score / (1 000 x coef) :', E.join(' '));
}
// La boule ne reste jamais bloquée : lancers au hasard, à toute position, angle, effet et état du lot.
function blocage() {
  let pire = 0, tot = 0, aides = 0, trop = 0, pireB = 0;
  for (let n = 0; n < 26; n++) for (let k = 0; k < K; k++) {
    const p = J.plan(n), L = p.lots[k % p.lots.length].map(q => Object.assign({}, q, { tombe: alea() < 0.3 }));
    const s = J.creerLancer(p, L, 80 + alea() * 200, alea() * 24 - 12, [-1, 0, 1][k % 3], alea() * 50); let i = 0, tb = 0;
    while (!s.fini && i++ < 4000) { J.pasLancer(s, 1 / 200); if (!s.boule.sortie) tb = i / 200; if (!Number.isFinite(s.boule.x + s.boule.y)) throw new Error('boule perdue au niveau ' + (n + 1)); }
    tot++; if (s.boule.aide) aides++; if (!s.boule.sortie || s.t >= 9) trop++; pire = Math.max(pire, s.t); pireB = Math.max(pireB, tb);
  }
  console.log('Blocage :', tot, 'lancers au hasard sur 26 niveaux |', trop, 'boule restée sur la piste |', aides, 'reprises par le souffle de la piste | boule sortie en', pireB.toFixed(1), 's au plus | lancer fini en', pire.toFixed(1), 's au plus');
  process.exit(trop ? 1 : 0);
}
const PROFILS = { maladroit: [0.18, 0.4, 0.9, 0.1], moyen: [0.09, 0.15, 0.6, 0.5], adroit: [0.035, 0, 0.4, 1] };
if (MODE === 'blocage') blocage();
else if (QUI) (MODE === 'isole' ? isole : profil)(QUI, ...PROFILS[QUI]);
else { console.log('Bowling d\'arcade,', K, MODE === 'isole' ? 'essais par niveau et par profil (simulations).' : 'parties par profil (simulations). Entre deux niveaux : 6 s comptées.'); for (const q of Object.keys(PROFILS)) fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { PROFIL: q }) }); }
