// Mouvement du gardien au penalty d'arcade, mesuré image par image (60 images par seconde) sur ce que le jeu dessine : bassin et mains.
// Usage : node outils/arcade/penalty-gardien.js [parties : 4]        par niveau : vitesse et accélération sur la ligne, départ du plongeon, plus longue immobilité en visée, plus grand saut d'une image à l'autre
//         node outils/arcade/penalty-gardien.js buts [tirs : 40]     part de buts selon la place visée et la frappe, niveau par niveau
//         JEU=<fichier> : mesurer une autre version du jeu
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU ? path.resolve(process.env.JEU) : path.join(__dirname, '../../arcade/jeux/penalty.js')); const J = PharmacoArcadeNiveaux.penalty._coeur;
let g0 = 9; const alea = () => { g0 = g0 + 0x6D2B79F5 | 0; let t = Math.imul(g0 ^ g0 >>> 15, 1 | g0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DT = 1 / 60, points = g => { if (J.squelette) { const q = J.squelette(g); return [q.b, q.mg, q.md, q.gg, q.gd]; } return [[g.x0 + (g.hx - g.x0) * 0.42, 1], [g.hx, g.hy], [g.hx, g.hy]]; };
if (process.argv[2] === 'buts') {
  const K = +(process.argv[3] || 40), X = [1.2, 2.2, 2.9, 3.25], Y = [0.4, 1.3, 2.5];
  for (const n of (process.argv[4] || '1,2,3,4,5,6,7,8,9,11,13,15').split(',').map(v => v - 1)) { const L = J.tour(n); let l = String(n + 1).padStart(2) + ' ' + L.g.padEnd(8); for (const ty of L.types) { const c = []; for (const y of Y) for (const x of X) { let b = 0; for (let i = 0; i < K; i++) { const s = J.creer(n, 20261224, {}, false, 3 + i * 17); s.vent = 0; s.mur = null; for (let k = 0; k < 50 + (i * 11) % 110; k++) J.pas(s, DT); const cote = i % 2 ? 1 : -1; if (s.phase !== 'vise') continue; if (J.essayer(s, x * cote, y, ty, true) === 'but') b++; } c.push(Math.round(100 * b / K)); } l += ' | ' + ty.slice(0, 6) + ' ' + [0, 1, 2].map(j => c.slice(j * 4, j * 4 + 4).join(' ')).join(' / '); } console.log(l); }
  console.log('par frappe : bas / mi-hauteur / haut, à 1,2 2,2 2,9 et 3,25 m du centre ; tirs au vert, moment au hasard'); process.exit(0);
}
const N = +(process.argv[2] || 4); console.log('niv gardien   sur la ligne : vmax  amax | plongeon : vmax du bassin | immobilité en visée | saut max d\'une image à l\'autre (bassin, mains)');
for (let n = 0; n < 16; n++) {
  let v1 = 0, a1 = 0, v2 = 0, im = 0, sb = 0, sm = 0; for (let i = 0; i < N; i++) {
    const s = J.creer(n, 20261224, {}, false, 5 + i * 31); let av = null, vb = null, fige = 0, gd = null, neuf = 9, attente = 1; while (!s.fini && s.t < 200) {
      const ph = s.phase; if (ph === 'vise' && s.tenu < 0 && s.tp > 0.3) { J.presser(s); attente = 0.8 + alea() * 1.6; } if (ph === 'vise' && s.tenu > 0) { s.vx = (s.i % 2 ? 1 : -1) * 2.7 * Math.min(1, s.tenu * 2); s.vy = s.i % 3 ? 2.2 : 0.5; if (s.tenu > attente) J.lacher(s); } if (s.gants && s.phase === 'vol') { s.gants.cx = s.tir.XA; s.gants.cy = s.tir.YA; }
      J.pas(s, DT); s.evt.length = 0; if (s.fini) break; const g = s.g; if (!g) { av = vb = null; neuf = 0; continue; } const p = points(g); neuf++;
      if (av && neuf > 2) { const d = p.map((q, k) => Math.hypot(q[0] - av[k][0], q[1] - av[k][1])), V = (p[0][0] - av[0][0]) / DT, ligne = J.squelette ? /garde|marche/.test(g.mode) && g.te > 0.05 : /place|vise/.test(s.phase); sb = Math.max(sb, d[0]); sm = Math.max(sm, d[1], d[2]);
        if (ligne) { v1 = Math.max(v1, Math.abs(V)); if (vb !== null) a1 = Math.max(a1, Math.abs(V - vb) / DT); } else if (s.phase === 'vol') v2 = Math.max(v2, Math.abs(V)); vb = ligne ? V : null;
        if (s.phase === 'vise') { fige = Math.max(...d) / DT < 0.03 ? fige + DT : 0; im = Math.max(im, fige); } else if (/bilan|vol/.test(s.phase) && !J.squelette) { fige = Math.max(...d) < 1e-6 ? fige + DT : 0; if (s.phase === 'bilan') gd = Math.max(gd || 0, fige); if (s.phase !== 'vise') fige = s.phase === 'bilan' ? fige : 0; } }
      av = p; } if (gd) s.gd = gd; if (gd) im = Math.max(im, 0), globalThis.sol = Math.max(globalThis.sol || 0, gd);
  }
  console.log(String(n + 1).padStart(2), J.tour(n).g.padEnd(9), (v1.toFixed(1) + ' m/s').padStart(18), (a1.toFixed(1) + ' m/s²').padStart(10), (v2.toFixed(1) + ' m/s').padStart(18), (im.toFixed(2) + ' s').padStart(22), (sb.toFixed(2) + ' m, ' + sm.toFixed(2) + ' m').padStart(26));
}
if (globalThis.sol) console.log('plus longue immobilité totale après un tir : ' + globalThis.sol.toFixed(2) + ' s');
