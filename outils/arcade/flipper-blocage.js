// Banc du flipper d'arcade, sans navigateur : aucune bille figée, sortie du plateau ni passée à travers une paroi, multibilles comprises.
// Usage : node outils/arcade/flipper-blocage.js [parties par table, 300 par défaut] [niveau ou premier-dernier, 1-20 par défaut]
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'flipper.js'));
// Six façons de jouer : au hasard, en tapotant sans cesse, sans rien toucher, un ou deux batteurs tenus levés, et un vrai joueur qui frappe quand
// la bille est sur le batteur. Sans progrès : la bille reste dans un disque de 30 px.
const FACONS = { hasard: s => { if (Math.floor(s.t * 240) % 24 === 0) { s.g = s.h() < 0.45; s.d = s.h() < 0.45; } }, tapote: s => { s.g = s.d = Math.floor(s.t * 5) % 2 === 0; }, rien: s => { s.g = s.d = false; }, gauche: s => { s.g = true; s.d = false; }, leves: s => { s.g = s.d = true; },
  joue: s => { const z = c => s.bat.some(q => !!q.d === c && s.billes.some(b => { const u = (b.x - q.x) * q.sens; return !b.lane && !b.rampe && u > 16 + 24 * Math.abs(Math.sin(s.t)) && u < q.long + 5 && Math.abs(b.y - q.y) < 30 && b.vy > -60; })); s.g = z(false); s.d = z(true); } };
function eprouver(k, n) {
  const r = { parties: 0, sorties: 0, figees: 0, traverse: 0, decroit: 0, multi: 0, max: 0, pousses: 0, t: 0, ou: {} }, noms = Object.keys(FACONS);
  for (let i = 0; i < n; i++) {
    const f = noms[i % noms.length], s = J.creer(J.plan(k), i * 131 + k + 1), der = new Map(), force = (i % 9 + 1) / 10; let av = 0;
    while (!s.fini && s.t < 300) {
      if (s.billes.length === 1 && s.billes[0].pret && f !== 'rien') { s.g = s.arme && s.charge < force; s.d = false; } else FACONS[f](s);
      if (i % 2 && s.T.multi && !s.multi && s.t > 8 && !s.st.multibilles) { s.servir = 0; J.multibille(s, s.T.trappe[0], s.T.trappe[1], 3); }          // une partie sur deux : multibille à quatre billes, d'office
      J.unPas(s); s.evts.length = 0;
      for (const b of s.billes) {
        if (!isFinite(b.x + b.y)) r.sorties++; if (!b.lane && !b.rampe && b.y < 470 && b.y > 115 - s.M.E && (b.x < 10 || b.x > 328)) r.sorties++; if (!b.lane && b.y > 115 - s.M.E && b.x > 330) r.traverse++;
        const d = der.get(b); if (b.pret || b.bloquee || b.puits || !d || Math.hypot(b.x - d[0], b.y - d[1]) > 30) der.set(b, [b.x, b.y, s.t]); else if (s.t - d[2] > r.max) { r.max = s.t - d[2]; r.ou = { f, x: Math.round(b.x), y: Math.round(b.y), i }; }
      }
      const v = J.score(s); if (v < av || v % 10) r.decroit++; av = v;
    }
    r.parties++; r.figees += !s.fini; r.sorties += s.echappees; r.pousses += s.debloques; r.t += s.joue; r.multi += s.st.multibilles;
  }
  const cadence = 60 * r.pousses / r.t; r.ok = cadence < 30 && !r.sorties && !r.traverse && !r.figees && !r.decroit && r.max <= 2.05;
  r.dit = `niveau ${k + 1} : ${r.parties} parties, ${(r.t / 60).toFixed(0)} min de jeu, ${r.multi} multibilles, plus long arrêt ${r.max.toFixed(1)} s, déblocages ${cadence.toFixed(1)} par minute, sorties ${r.sorties}, parois traversées ${r.traverse}, parties sans fin ${r.figees}${r.ok ? '' : ' ' + JSON.stringify(r.ou)}`;
  return r;
}
module.exports = { eprouver };
if (require.main === module) { const [a, b] = (process.argv[3] || '1-20').split('-').map(Number); let ko = 0; for (let k = a; k <= (b || a); k++) { const r = eprouver(k - 1, +(process.argv[2] || 300)); ko += !r.ok; console.log(r.ok ? 'ok' : 'KO', r.dit); } process.exit(ko ? 1 : 0); }
