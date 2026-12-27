// Virages manqués avec un pouce simulé imprécis : appui décalé, trop tôt ou trop tard, glissé en biais. Mêmes gestes pour les deux versions.
// Usage : node outils/arcade/pastilles-pouce.js [virages, 1500 par défaut] [ancienne version du fichier, à croix fixe]
const path = require('path'), ICI = path.join(__dirname, '..', '..', 'arcade', 'jeux', 'pastilles.js'), [, , NB = '1500', VIEUX = ''] = process.argv;
const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
require(path.join(__dirname, '..', '..', 'arcade', 'socle.js')); const PAVE = globalThis.PharmacoSocle.pave;      // la manette vit dans le socle commun
const PAD = { x: 92, y: 545 }, POUCES = { sûr: { retard: 0.05, lieu: 7, derive: 6 }, moyen: { retard: 0.085, lieu: 13, derive: 12 }, imprécis: { retard: 0.12, lieu: 19, derive: 20 } };
function essai(J, nom, neuf) {
  const h = hasard(77), g = () => (h() + h() + h() + h() - 2) * 1.73, P = POUCES[nom]; let manques = 0, faux = 0;
  // L'ancienne croix : centre fixe, déplacé de moitié seulement quand le doigt se pose à plus de 80 pixels.
  const fixe = { d: -1, c: null, poser(x, y) { const l = Math.hypot(x - PAD.x, y - PAD.y); this.c = l > 80 ? [Math.max(70, Math.min(110, PAD.x + (x - PAD.x) * 0.5)), Math.max(530, Math.min(556, PAD.y + (y - PAD.y) * 0.5))] : [PAD.x, PAD.y]; this.d = -1; return this.bouger(x, y); }, bouger(x, y) { const dx = x - this.c[0], dy = y - this.c[1], ax = Math.abs(dx), ay = Math.abs(dy); if (Math.max(ax, ay) < 10) return this.d; const f = this.d < 0 ? [1, 1] : this.d % 2 ? [1.25, 1] : [1, 1.25]; return this.d = ax * f[0] > ay * f[1] ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; } };
  const s = J.creer(J.plan(0), 3); s.renfortT = 1e9; s.germes.length = 0; for (let k = 0; k < J.NK; k++) if (s.sol[k] === J.CARTON) s.sol[k] = 0;
  // Virages possibles : une case de couloir, une direction d'arrivée, une sortie de côté ouverte.
  const V = []; for (let c = 0; c < J.NC; c++) for (let r = 0; r < J.NR; r++) if (J.libre(s, c, r)) for (let d = 0; d < 4; d++) { const [x, y] = J.DIRS[d]; if (!J.libre(s, c - x, r - y) || !J.libre(s, c - 2 * x, r - 2 * y)) continue; for (const e of [(d + 1) % 4, (d + 3) % 4]) if (J.libre(s, c + J.DIRS[e][0], r + J.DIRS[e][1]) && !J.libre(s, c - x + J.DIRS[e][0], r - y + J.DIRS[e][1])) V.push([c, r, d, e]); }
  for (let i = 0; i < +NB; i++) {
    const [c, r, d, e] = V[Math.floor(h() * V.length)], [x, y] = J.DIRS[d]; Object.assign(s.j, { c: c - 2 * x, r: r - 2 * y, d: -1, p: 0, veut: -1, coup: -1, avant: -1, memo: -1 }); s.reste = 60; s.abri = 0; s.reussi = false;
    const cx = PAD.x + g() * P.derive, cy = PAD.y + g() * P.derive, a = [cx + J.DIRS[d][0] * 42 + g() * P.lieu, cy + J.DIRS[d][1] * 42 + g() * P.lieu], b = [cx + J.DIRS[e][0] * 42 + g() * P.lieu, cy + J.DIRS[e][1] * 42 + g() * P.lieu], tv = 2 / J.RE.allure - 0.06 + g() * P.retard; let m = null, t = 0, bon = false, mauvais = false;
    // Il se pose au milieu puis glisse vers la première direction, et vers la seconde à l'approche du virage (90 ms de trajet).
    const doigt = u => u < 0.07 ? [cx + (a[0] - cx) * u / 0.07, cy + (a[1] - cy) * u / 0.07] : u < tv ? a : u < tv + 0.09 ? [a[0] + (b[0] - a[0]) * (u - tv) / 0.09, a[1] + (b[1] - a[1]) * (u - tv) / 0.09] : b;
    while (t < 1.1 && !bon) { const q = doigt(t); if (!m) { m = neuf ? PAVE.manette(q[0], q[1], 0) : fixe; if (!neuf) s.j.veut = fixe.poser(q[0], q[1]); } else { const v = neuf ? PAVE.guider(m, q[0], q[1]) : fixe.bouger(q[0], q[1]); if (v >= 0 && v !== s.j.veut) { if (s.j.veut < 0) s.j.coup = v; s.j.veut = v; } } J.unPas(s); s.evts.length = 0; t += J.PAS; const k = J.kDe(s.j); if (k === c + J.DIRS[e][0] + (r + J.DIRS[e][1]) * NC_(J)) bon = true; }
    if (!bon) manques++;
  }
  return manques / +NB;
}
const NC_ = J => J.NC, ici = require(ICI), vieux = VIEUX ? require(path.resolve(VIEUX)) : null;
for (const nom in POUCES) console.log('pouce', nom.padEnd(9), vieux ? '| avant : ' + (100 * essai(vieux, nom, false)).toFixed(1) + ' % de virages manqués' : '', '| maintenant : ' + (100 * essai(ici, nom, true)).toFixed(1) + ' %');
