// Étalonnage du penalty d'arcade (arcade/jeux/penalty.js) par simulation, sans navigateur : des tireurs simulés enchaînent les rencontres
// jusqu'à leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/penalty-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/penalty-etalon.js gardiens [tirs]   part de buts de chaque frappe contre chaque gardien, tirs parfaits au hasard des coins (ce qui le trompe)
//         node outils/arcade/penalty-etalon.js issues [parties]  ce que deviennent les tirs, niveau par niveau, joueurs mis d'office à chaque niveau (réussite comprise)
//         node outils/arcade/penalty-etalon.js bloque [parties]  parties au hasard ou sans rien toucher sur 30 niveaux : tout doit finir, aucune phase trop longue
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'penalty.js'));
const J = PharmacoArcadeNiveaux.penalty._coeur;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// lit : part des tirs où il a compris le gardien (il choisit parmi `idees` tirs essayés de tête) ; vise : erreur du viseur (m) ; tps : erreur sur le moment de lâcher (s) ;
// patience : attend le bon moment du gardien ; coin : goût des coins ; reac, main : réaction (s) et erreur (m) en défense ; regarde : suit le regard du tireur ; vent : part du vent corrigée.
const PROFILS = {
  adroit: { lit: 0.9, idees: 14, vise: 0.13, tps: 0.07, patience: 0.9, coin: 1, reac: 0.38, main: 0.24, regarde: 0.8, vent: 0.92, prepa: 0.5 },
  moyen: { lit: 0.6, idees: 7, vise: 0.24, tps: 0.17, patience: 0.5, coin: 0.7, reac: 0.48, main: 0.36, regarde: 0.5, vent: 0.7, prepa: 0.9 },
  maladroit: { lit: 0.3, idees: 4, vise: 0.4, tps: 0.32, patience: 0.15, coin: 0.4, reac: 0.6, main: 0.55, regarde: 0.25, vent: 0.35, prepa: 1.3 },
};
const pick = L => L[Math.floor(alea() * L.length)];
function idee(p, s) {
  if (s.cible) return { x: s.cible.x, y: s.cible.y, ty: pick(s.L.types) };
  if (s.or && alea() < p.coin * 0.55) return { x: s.or.x, y: s.or.y, ty: pick(s.L.types) };
  const m = p.coin, marge = 0.3 + p.vise * 1.3; return { x: (alea() < 0.5 ? -1 : 1) * (alea() < 0.12 ? 0.2 : (J.LG - marge) * (0.55 + 0.45 * (m + (1 - m) * alea()))), y: alea() < 0.5 ? 0.35 + 0.3 * alea() : J.HG - marge - 0.5 * alea(), ty: pick(s.L.types) };
}
function choisir(p, s) {
  if (alea() > p.lit) return idee(p, s); let bon = null, note = -1;
  for (let i = 0; i < p.idees; i++) { const c = idee(p, s), r = J.essayer(s, c.x - s.vent * 1, c.y + (c.y > .6 ? s.L.lourd : 0), c.ty), q = r === 'but' ? 1 + p.coin * (Math.abs(c.x) > 2.65 && c.y > 2.05 ? 1 : Math.abs(c.x) > 2.9 ? 0.4 : 0) + 0.3 * alea() + (s.or && c.x === s.or.x ? 0.8 * p.coin : 0) : 0; if (q > note) { note = q; bon = c; } }
  return bon;
}
function partie(p, n, graine, forme, memoire) {
  const s = J.creer(n, graine, memoire), f = forme; let tir = null, def = null;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'vise') {
      if (!tir) tir = { quand: s.tp + p.prepa * (0.6 + 0.8 * alea()) * (s.cible ? 0.6 : 1), n: 0 };
      if (s.tenu < 0 && s.tp > tir.quand) {
        J.presser(s); const c = choisir(p, s); tir.c = c; tir.ex = gauss() * p.vise * f; tir.ey = gauss() * p.vise * f * 0.7; tir.fin = J.REG.t1 + s.L.fen * 0.35 + gauss() * p.tps * f; tir.max = tir.fin + (alea() < p.patience ? 0.5 : 0); s.type = c.ty; if (s.L.glisse) { tir.ex *= 1.2; }
      } else if (s.tenu >= 0) {
        const c = tir.c, vis = s.g.q.style === 'miroir' && s.tenu < tir.fin - 0.2 && p.lit > 0.5 ? -c.x : c.x, k = Math.min(1, J.PAS_SIM * 9); s.vx += (vis + tir.ex - s.vent * p.vent - s.vx) * k; s.vy += (Math.max(0.2, c.y + tir.ey + (c.y > .6 ? s.L.lourd * p.vent : 0)) - s.vy) * k;
        if (s.tenu >= tir.fin) { const ok = s.tenu >= tir.max || s.cible || (++tir.n % 10 === 1 && J.essayer(s, c.x - s.vent, c.y, c.ty) === 'but'); if (ok) { J.lacher(s); tir = null; } }
      }
    } else tir = null;
    if (s.phase === 'elan') { if (!def) def = { ex: gauss() * p.main * f, ey: gauss() * p.main * f, voit: alea() < p.regarde, r: p.reac * f * (0.85 + 0.3 * alea()) }; if (def.voit) s.gants.cx = J.regard(s) * 0.9; }
    else if (s.phase === 'vol' && s.tir.adv) { if (s.tir.t > def.r) { s.gants.cx = s.tir.XA + def.ex; s.gants.cy = s.tir.YA + def.ey; } } else def = null;
    J.pas(s, J.PAS_SIM); s.evt.length = 0;
  }
  if (memoire) { memoire.secours = s.secours; memoire.prime = s.prime; } return s;
}
J.PAS_SIM = 1 / 60;
if (process.argv[2] === 'gardiens') {
  const K = +(process.argv[3] || 400), noms = Object.keys(J.GARDIENS); console.log('part de buts (%), tirs sans dispersion, moment au hasard ; bas : 0,35 m, haut : 2,5 m, coins à 3,1 m\n' + ''.padEnd(12) + Object.keys(J.TIRS).map(t => (t + ' bas/haut').padStart(17)).join('') + '  piquée au centre');
  for (const nom of noms) { const n = J.DESSINES.findIndex(d => d.g === nom); let l = ''; const taux = (ty, y, x) => { let b = 0; for (let i = 0; i < K; i++) { const s = J.creer(n < 0 ? 1 : n, 100 + i * 17); s.vent = 0; s.mur = null; for (let k = 0; k < 60 + (i * 7) % 120; k++) J.pas(s, 1 / 60); if (J.essayer(s, x === undefined ? (i % 2 ? 1 : -1) * 3.1 : x, y, ty) === 'but') b++; } return Math.round(100 * b / K); }; for (const ty in J.TIRS) l += (taux(ty, 0.35) + ' / ' + taux(ty, 2.5)).padStart(17); console.log(nom.padEnd(12) + l + '  ' + taux('piquee', 1.8, 0)); }
} else if (process.argv[2] === 'issues') {
  const K = +(process.argv[3] || 100), qui = process.argv[4]; for (const nom in PROFILS) { if (qui && qui !== nom) continue; for (let n = 0; n < 16; n++) { const c = {}, sc = []; let r = 0, tot = 0, arr = 0, eux = 0, t = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 300 + i * 91 + n, Math.max(0.6, 1 + gauss() * 0.2), {}); r += s.reussi; t += s.t; if (s.reussi) sc.push(J.score(s) / s.L.coef); arr += s.arrets; eux += s.eux.length; for (const x of s.issues) { c[x] = (c[x] || 0) + 1; tot++; } } sc.sort((a, b) => a - b); console.log(nom.padEnd(10), String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), (100 * r / K).toFixed(0).padStart(4) + '%', (t / K).toFixed(0) + ' s', 'score', sc.length ? Math.round(sc[sc.length >> 1]) : '-', eux ? 'arrêts ' + Math.round(100 * arr / eux) + '%' : '', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(100 * v / tot)).join(' ')); } }
} else if (process.argv[2] === 'bloque') {
  const K = +(process.argv[3] || 20); let ko = 0, max = 0, tot = 0, duree = 0;
  for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 1 + i * 71 + n), passif = i % 5 === 0; let ph = '', t0 = 0; while (!s.fini && s.t < 900) { if (!passif && alea() < 0.06) { s.vx = alea() * 9 - 4.5; s.vy = alea() * 3.8; s.type = pick(s.L.types); alea() < 0.5 ? J.presser(s) : J.lacher(s); if (s.gants) { s.gants.cx = alea() * 8 - 4; s.gants.cy = alea() * 3; } } J.pas(s, 1 / 60); s.evt.length = 0; if (![s.b.x, s.b.y, s.b.z].every(isFinite)) ko++; const c = s.phase + s.issues.length + '-' + s.eux.length; if (c !== ph) { ph = c; t0 = s.t; } else if (s.phase !== 'vise') max = Math.max(max, s.t - t0); } tot++; duree = Math.max(duree, s.t); if (!s.fini) ko++; if (J.score(s) % 10 || J.score(s) > 3000 * s.L.coef || s.reussi && J.score(s) < 1000 * s.L.coef) ko++; }
  console.log(tot + ' parties, ' + ko + ' anomalies ; plus longue phase hors visée : ' + max.toFixed(1) + ' s (visée limitée à ' + J.REG.delai + ' s) ; plus longue partie : ' + Math.round(duree) + ' s'); process.exit(ko ? 1 : 0);
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.6, 1 + gauss() * 0.2), mem = {}; for (let n = 0; n < 40; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f, mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.L.coef); } }
    console.log(nom.padEnd(10), 'rencontres gagnées :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    const m = (L, u) => { L.sort((a, b) => a - b); return Math.round(L[Math.floor(u * (L.length - 1))]); }; console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? m(r.sc, 0.5) + '/' + m(r.sc, 0.95) : '-'}`).join(' | '));
  }
}
