// Étalonnage du tournoi de paillasse (arcade/jeux/tennis.js) par simulation, sans navigateur : des joueurs simulés enchaînent les matchs
// jusqu'à leur première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/tennis-etalon.js [parties par profil] [niveau de départ] ['{"usure":0.3}']   (réglages DUR à essayer)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'tennis.js'));
const J = PharmacoArcadeNiveaux.tennis._coeur, K = +(process.argv[2] || 200), DEP = +(process.argv[3] || 0);
Object.assign(J.DUR, JSON.parse(process.argv[4] || '{}'));
let g = 7; const alea = () => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return g / 0x7fffffff; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : reac (s) avant de bouger, bruit (px) sur son placement, vise (0 à 1) : part de la spatule qu'il utilise pour croiser,
// amorti et lob : chances de sortir le bon coup au bon moment, tot : il avance dans le court pour amortir et sur les balles liftées, service : écart visé à la ligne (px) et erreur de rythme (s).
function match(p, n, graine) {
  const s = J.creer(n, graine), pj = s.pj; let vue = null, quand = 0, fait = true, tService = 0;
  while (!s.fini && s.t < 400) {
    const b = s.balle;
    if (s.phase === 'curseur') {
      if (!tService) tService = s.t + 0.7 + alea() * 0.6;
      if (s.t >= tService) { const c = alea() < 0.5 ? -1 : 1, e = s.essai === 1 ? p.service[0] : p.service[0] + 30; s.curseur.x = J.XC + c * (130 - e) + gauss() * p.service[1] * (s.essai === 1 ? 300 : 190); s.tap = true; tService = 0; }
    } else if (b && b.par === 1) {
      if (vue !== b) {
        vue = b; quand = s.t + p.reac; fait = false; s.arme = null;
        if (s.T.lob && s.ad.maison > 170 && alea() < p.lob) s.arme = 'lob'; else if (s.T.amorti && s.ad.maison < 95 && alea() < p.amorti) s.arme = 'amorti';
      }
      if (!fait && s.t >= quand) {
        fait = true;
        const plan = J.planifier(s, b, 0, pj, J.VJ, 1, 1, 0, (b.type === 'lift' && p.tot) || (s.arme === 'amorti' && p.tot) ? 410 : 456);
        if (plan) { const loin = s.ad.x < J.XC ? 1 : -1; pj.cx = plan.x - loin * p.vise * J.REACH + gauss() * p.bruit; pj.cy = plan.y; }
      }
    } else if (b && p.recentre) { pj.cx = J.XC; pj.cy = 456; }
    J.pas(s, 1 / 240);
  }
  return s;
}
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0; const h = Array(13).fill(0), parNiv = [];
  for (let i = 0; i < K; i++) {
    let n = DEP, t = 0, sc = 0;
    for (; n < 40; n++) {
      const s = match(p, n, 5000 + i * 131 + n * 7); t += s.t; sc += J.score(s);
      const q = parNiv[n] = parNiv[n] || { j: 0, g: 0, t: 0, sc: 0, st: {} }; q.j++; q.t += s.t; if (s.gagne) { q.g++; q.sc += J.score(s) / (1 + n / 2); } for (const k in s.stats) q.st[k] = (q.st[k] || 0) + s.stats[k];
      if (!s.gagne) break;
    }
    niv += n - DEP; temps += t; pts += sc; h[Math.min(12, n - DEP)]++;
  }
  console.log(nom.padEnd(10), 'matchs gagnés :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K) + ' s', '| score :', Math.round(pts / K), '| défaite au niveau (1, 2, …, 13+) :', h.map(x => Math.round(100 * x / K)).join(' '));
  console.log('           par niveau (victoires %, durée s, score d\'une victoire ramené au niveau 1, beaux points) :', parNiv.slice(DEP, DEP + 10).map((q, i) => q ? `${DEP + i + 1}: ${Math.round(100 * q.g / q.j)}% ${Math.round(q.t / q.j)}s ${q.g ? Math.round(q.sc / q.g) : '-'} ${((q.st.aces + q.st.amortis + q.st.lobs + q.st.volees) / q.j).toFixed(1)}` : '').join(' | '));
}
profil('adroit', { reac: 0.16, bruit: 5, vise: 0.55, amorti: 0.6, lob: 0.85, tot: 1, recentre: 1, service: [18, 0.045] });
profil('moyen', { reac: 0.26, bruit: 10, vise: 0.3, amorti: 0.25, lob: 0.5, tot: 0, recentre: 1, service: [45, 0.09] });
profil('maladroit', { reac: 0.38, bruit: 17, vise: 0, amorti: 0, lob: 0.15, tot: 0, recentre: 0, service: [80, 0.16] });
profil('immobile', { reac: 99, bruit: 0, vise: 0, amorti: 0, lob: 0, tot: 0, recentre: 0, service: [130, 0.03] });
