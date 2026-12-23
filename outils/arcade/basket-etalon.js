// Étalon du basket de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : imprécision du doigt en px, temps de visée, anticipation du panier mobile,
// lecture du vent, usage de la feinte, de la planche et de la claquette.
// Usage : node outils/arcade/basket-etalon.js [parties par profil, 300 par défaut] [tous|maladroit|moyen|adroit] [niveau n : celui-là seul]
//         node outils/arcade/basket-etalon.js 1000 points n : la répartition des points marqués au niveau n, pour régler but et exc
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'basket.js'));
const J = PharmacoArcadeNiveaux.basket._coeur, K = +(process.argv[2] || 300), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const alea = mulberry(+(process.env.GRAINE || 11)), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// sig : écart type du lâcher (px) ; vise : durée d'une visée (s) ; entre : temps mort entre deux tirs ; ant : erreur d'anticipation (part du déplacement du panier et du vent) ;
// muet : imprécision en plus quand la jauge est muette ; feinte : part des défenseurs trompés ou attendus ; claque : part des rebonds repris ; planche : part des tirs par la planche là où elle rapporte.
const PROFILS = {
  maladroit: { sig: 10, vise: 1.4, entre: 0.6, ant: 0.4, muet: 1.35, feinte: 0.25, claque: 0.08, planche: 0.3 },
  moyen: { sig: 7.8, vise: 1.2, entre: 0.45, ant: 0.28, muet: 1.25, feinte: 0.6, claque: 0.3, planche: 0.6 },
  adroit: { sig: 5.8, vise: 1, entre: 0.32, ant: 0.13, muet: 1.12, feinte: 0.92, claque: 0.65, planche: 0.95 },
};
function partie(n, P, memoire, bilan) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), memoire), f = Math.max(0.7, 1 + 0.15 * gauss()); let etat = 'pause', quand = 0.6 + alea() * 0.6, plan = '', vues = new Set();
  while (!s.fini && s.t < 200) {
    if (s.t >= quand) {
      if (etat === 'pause') { if (J.peutTirer(s)) {
        // Face à un défenseur : la feinte d'abord (il saute, on tire pendant qu'il retombe), ou un tir tout de suite.
        plan = s.def.length && alea() < P.feinte ? 'feinte' : 'tir'; if (plan === 'feinte') { J.feinter(s); quand = s.t + 0.12; etat = 'arme'; } else { etat = 'vise'; quand = s.t + P.vise * (0.8 + 0.4 * alea()) * f; } } }
      else if (etat === 'arme') { etat = 'vise'; quand = s.t + Math.max(0.6, P.vise * (0.7 + 0.3 * alea()) * f); }
      else if (etat === 'vise') {
        // Il retient son tir tant qu'un défenseur monte devant lui, s'il sait le lire.
        const gene = s.def.some(d => (d.y > 0 && (d.v > -1.2 || d.y > 0.45) || d.feinte > 0) && Math.abs(d.q) < 0.45);
        if (gene && alea() < P.feinte && s.reste > 0.4 && (!s.p.poss || s.poss > 0.6)) quand = s.t + 0.05;
        else {
          const m = J.lieuTir(s), g = s.p.planche && alea() < P.planche ? J.jauge(s.p, m).pl : null, i = g ? { lx: g.lx, ly: g.ly } : J.ideal(s, m), T = i.T || 1.1; let ex = 0, ey = 0;
          if (s.p.rail && !g) { const a = J.posP(s.p, s.t), b = J.posP(s.p, s.t + T), r = P.ant * gauss(); ex += r * (b[0] - a[0]) * i.ly / m.k / m.D; ey += r * ((b[1] - a[1]) * 62); }
          if (s.vent) ex += P.ant * gauss() * 0.5 * s.vent * T * T * i.ly / m.k / m.D;
          const sig = P.sig * f; if (J.peutTirer(s)) { J.lancer(s, i.lx + ex + gauss() * sig, i.ly + ey + gauss() * sig * (s.p.muette ? P.muet : 1)); bilan.tirs++; }
          s.vise = 0; etat = 'pause'; quand = s.t + P.entre * (0.6 + 0.8 * alea()) + 0.15;
        }
      }
    }
    s.vise = etat === 'vise' ? 100 : 0;
    for (const b of s.balles) if (!vues.has(b) && J.claquable(b) && b.vy < 0.6 && b.y > 2.5) { vues.add(b); if (alea() < P.claque) J.claquer(s, b, Math.min(1, Math.abs(gauss()) * P.sig / 12)); }
    J.unPas(s); for (const e of s.evts) { if (e.k === 'contre') bilan.contres++; if (e.k === 'pousse') bilan.pousses++; } s.evts.length = 0;
  }
  bilan.figees += !s.fini; bilan.t += s.t; if (memoire) memoire.serie = s.serie; return s;
}
function profil(nom) {
  const P = PROFILS[nom], NB = 18, T = Array.from({ length: NB }, () => ({ j: 0, g: 0, sc: 0, pts: 0, pan: 0, t: 0, tirs: 0, ctr: 0 })), arret = Array(NB).fill(0), B = { tirs: 0, contres: 0, pousses: 0, t: 0, figees: 0 }; let dur = 0, total = 0, niv = 0;
  for (let i = 0; i < K; i++) {
    const mem = {}; let n = SEUL >= 0 ? SEUL : 0;
    for (; n < 40; n++) { const t0 = B.tirs, c0 = B.contres, s = partie(n, P, mem, B), sc = J.score(s); dur += s.t + 6; total += sc; if (n < NB) { const r = T[n]; r.j++; r.g += s.reussi; r.sc += s.reussi ? sc / s.p.coef : 0; r.pts += s.pts; r.pan += s.st.paniers; r.t += s.t; r.tirs += B.tirs - t0; r.ctr += B.contres - c0; } if (!s.reussi || SEUL >= 0) break; }
    arret[Math.min(NB - 1, n)]++; niv += n + 1;
  }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = f => T.map(r => r.j > 4 ? String(f(r)).padStart(5) : '    .').join('');
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %');
  console.log('   réussite (%)        ', par(r => Math.round(100 * r.g / r.j))); console.log('   score d\'une réussite', par(r => r.g ? Math.round(r.sc / r.g) : '-'));
  console.log('   points              ', par(r => (r.pts / r.j).toFixed(0))); console.log('   paniers (% des tirs)', par(r => Math.round(100 * r.pan / Math.max(1, r.tirs)))); console.log('   tirs                ', par(r => (r.tirs / r.j).toFixed(0))); console.log('   contres             ', par(r => (r.ctr / r.j).toFixed(1))); console.log('   durée (s)           ', par(r => Math.round(r.t / r.j)));
  console.log('   ballons débloqués', B.pousses, 'sur', B.tirs, '| parties figées', B.figees);
}
if (QUI === 'points') { const n = SEUL, Q = {}; for (const nom in PROFILS) { const B = { tirs: 0, contres: 0, pousses: 0, t: 0, figees: 0 }; Q[nom] = Array.from({ length: K }, () => partie(n, PROFILS[nom], {}, B).pts).sort((a, b) => a - b); } console.log(JSON.stringify(Q)); }
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
