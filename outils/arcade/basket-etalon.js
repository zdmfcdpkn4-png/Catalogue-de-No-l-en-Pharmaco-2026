// Étalon du basket de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : imprécision du doigt en px, temps de visée, anticipation du panier mobile,
// lecture du vent, usage de la feinte, de la planche et de la claquette.
// Usage : node outils/arcade/basket-etalon.js [parties par profil, 300 par défaut] [tous|maladroit|moyen|adroit] [niveau n : celui-là seul]
//         node outils/arcade/basket-etalon.js 40 marteleur : ce que gagne celui qui martèle sans viser, niveaux 1 à 12
//         node outils/arcade/basket-etalon.js 1000 points n : la répartition des points marqués au niveau n, pour régler but et exc
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'basket.js'));
const J = PharmacoArcadeNiveaux.basket._coeur, K = +(process.argv[2] || 300), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const alea = mulberry(+(process.env.GRAINE || 11)), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// sig : écart type du lâcher (px) ; vise : durée d'une visée (s) ; entre : temps mort entre deux tirs ; ant : erreur d'anticipation (part du déplacement du panier et du vent) ;
// muet : imprécision en plus quand la jauge est muette ; feinte : part des défenseurs trompés ou attendus ; claque : part des rebonds repris ; planche : part des tirs par la planche là où elle rapporte.
// CLAVIER=1 : les mêmes joueurs au clavier ; main : écart type du relâchement d'Espace (s).
const CLAV = process.env.CLAVIER === '1';
const PROFILS = {
  maladroit: { main: 0.06, sig: 10, vise: 1.4, entre: 0.6, ant: 0.4, muet: 1.35, feinte: 0.25, claque: 0.08, planche: 0.3 },
  moyen: { main: 0.042, sig: 7.8, vise: 1.2, entre: 0.45, ant: 0.28, muet: 1.25, feinte: 0.6, claque: 0.3, planche: 0.6 },
  adroit: { main: 0.03, sig: 5.8, vise: 1, entre: 0.32, ant: 0.13, muet: 1.12, feinte: 0.92, claque: 0.65, planche: 0.95 },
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
          const m = J.lieuTir(s), g = s.p.planche && alea() < P.planche ? J.parPlanche(s, m) : null, i = g ? { lx: g.lx, ly: g.ly } : J.ideal(s, m), T = i.T || 1.1; let ex = 0, ey = 0;
          if (s.p.rail && !g) { const a = J.posP(s.p, s.t), b = J.posP(s.p, s.t + T), r = P.ant * gauss(); ex += r * (b[0] - a[0]) * i.ly / m.k / m.D; ey += r * ((b[1] - a[1]) * 62); }
          if (s.vent) ex += P.ant * gauss() * 0.5 * s.vent * T * T * i.ly / m.k / m.D;
          const sig = P.sig * f; if (J.peutTirer(s)) { let cx = i.lx + ex + gauss() * sig, cy = i.ly + ey + gauss() * sig * (s.p.muette ? P.muet : 1); if (CLAV) { cx = i.lx + ex + gauss() * sig * 0.8; cy = i.ly + ey + gauss() * P.main * f * s.clav.v; } J.lancer(s, cx, cy); bilan.tirs++; }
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
// Le marteleur : il ne regarde rien. Au clavier, Espace (et R) à cadence fixe ou au hasard, flèches au hasard ; au doigt, le même geste répété, vif ou posé,
// des glissés au hasard, ou un geste rejoué au pixel près par un automate ; il tape aussi le ballon au rebond sans le viser.
const MARTEAUX = {
  'Espace toutes les 260 ms': { clav: 1, tenu: () => 0.13, trou: () => 0.13 },
  'Espace tenu 0,5 s, cadence fixe': { clav: 1, tenu: () => 0.5, trou: () => 0.3 },
  'Espace tenu 0,7 s, cadence fixe': { clav: 1, tenu: () => 0.7, trou: () => 0.2 },
  'Espace et flèches au hasard': { clav: 1, tenu: () => 0.2 + alea() * 0.9, trou: () => 0.05 + alea() * 0.3, lx: 25 },
  'doigt, glissé vif répété': { tenu: () => 0.12, trou: () => 0.14, sig: 8 },
  'doigt, glissé posé répété': { tenu: () => 0.45, trou: () => 0.2, sig: 8 },
  'doigt, glissé posé, cadence lente': { tenu: () => 0.6, trou: () => 1.2, sig: 8 },
  'doigt, glissés au hasard': { tenu: () => 0.1 + alea() * 0.5, trou: () => 0.1 + alea() * 0.3, hasard: 1 },
  'automate, même geste au pixel': { tenu: () => 0.45, trou: () => 0.1, sig: 0 },
};
function marteler(n, M) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), {}); let bas = false, quand = 0.3, t0 = 0, essai = 0; const vues = new Set();
  while (!s.fini && s.t < 200) {
    if (s.t >= quand) {
      if (!bas) { bas = true; t0 = s.t; quand = s.t + M.tenu(); if (M.clav) { if (M.lx) s.clav.lx = (alea() - 0.5) * 2 * M.lx; J.armer(s); } }
      else { bas = false; quand = s.t + M.trou(); if (M.clav) J.relacher(s); else { const m = J.lieuTir(s), v = s.dec, o = s.off; s.dec = 0; s.off = 0; const i = J.ideal(s, m); i.ly += (J.REG.dec[0] + Math.min(J.REG.dec[1], J.REG.doseMax - i.ly)) / 2; s.dec = v; s.off = o; if (M.hasard) J.lancer(s, (alea() - 0.5) * 60, 50 + alea() * 190, s.t - t0); else J.lancer(s, gauss() * M.sig, i.ly + gauss() * M.sig, s.t - t0); } }
    }
    s.vise = bas && !M.clav ? 100 : 0; if (s.t >= essai) { essai = s.t + 0.26; if (M.clav) J.claquerTouche(s); else for (const b of s.balles) if (!vues.has(b) && J.claquable(b)) { vues.add(b); if (alea() < 0.25) J.claquer(s, b, alea()); } }
    J.unPas(s); s.evts.length = 0;
  }
  return s;
}
if (QUI === 'marteleur') {
  for (const nom in MARTEAUX) { const L = []; for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 12); n++) { let g = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom]), v = J.score(s) / s.p.coef; g += s.reussi; t += v; mx = Math.max(mx, v); } L.push(Math.round(100 * g / K) + ' % ' + Math.round(t / K) + '/' + Math.round(mx)); } console.log(nom.padEnd(34), L.join(' | ')); }
  console.log('par niveau : réussite, score moyen / score le plus haut, ramenés à l\'échelle du niveau 1'); process.exit(0);
}
if (QUI === 'points') { const n = SEUL, Q = {}; for (const nom in PROFILS) { const B = { tirs: 0, contres: 0, pousses: 0, t: 0, figees: 0 }; Q[nom] = Array.from({ length: K }, () => partie(n, PROFILS[nom], {}, B).pts).sort((a, b) => a - b); } console.log(JSON.stringify(Q)); }
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
