// Étalon de la seringue de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec, plus des marteleurs.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : imprécision du doigt en px, temps d'aller à un flacon, anticipation, erreur de lâcher.
// Usage : node outils/arcade/seringue-etalon.js [parties par profil, 200 par défaut] [tous|maladroit|moyen|adroit|marteleur] [niveau n : celui-là seul]
//         node outils/arcade/seringue-etalon.js 300 points n : la répartition des points marqués au niveau n, pour régler but et exc
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'seringue.js'));
const J = PharmacoArcadeNiveaux.seringue._coeur, K = +(process.argv[2] || 200), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const alea = mulberry(+(process.env.GRAINE || 11)), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// sig : écart type de la visée (px) ; va : temps pour passer d'un flacon à l'autre (s) ; ant : erreur d'anticipation (part du déplacement, du vent) ; corr : part de l'erreur de visée
// corrigée chaque demi-seconde en voyant tomber le jet ; dos : erreur au lâcher (s) ; lit : part de la quantité en vol qu'il prend en compte ; regle : chance de suivre la règle du niveau.
const PROFILS = {
  maladroit: { sig: 12, va: 1, ant: 0.45, corr: 0.45, dos: 0.17, lit: 0.62, regle: 0.88 },
  moyen: { sig: 8, va: 0.7, ant: 0.28, corr: 0.6, dos: 0.11, lit: 0.82, regle: 0.95 },
  adroit: { sig: 4.5, va: 0.42, ant: 0.12, corr: 0.8, dos: 0.055, lit: 0.96, regle: 0.99 },
};
function partie(n, P, memoire, B) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), memoire), forme = Math.max(0.7, 1 + 0.15 * gauss()), p = s.p; let f = null, quand = 0.5 + alea() * 0.6, ex = 0, ey = 0, ea = 0, revoir = 0, seuil = 0, arret = 0, bord = 0;
  while (!s.fini && s.t < 200) {
    if (f && (f.fin || !s.fl.includes(f))) { f = null; J.appuyer(s, false); quand = s.t + P.va * forme * (0.6 + 0.8 * alea()) * (p.nuit ? 1.15 : 1); }
    if (!f && s.t > quand && !s.sonne) {
      let L = J.vifs(s).filter(q => q.a > 0.7 && (!p.tapis || Math.abs(q.x) < 2.2 && q.x * p.tapis[q.l].v < 1)); const suit = alea() < P.regle; if (p.coul && suit) { const M = L.filter(q => q.prod === s.prod); if (!M.length && L.length) { J.changer(s); quand = s.t + 0.35 + P.va * 0.5; continue; } L = M; } if (p.ordre && suit) L = L.filter(q => J.permis(s, q));
      if (L.length) { L.sort((a, b) => p.delai ? a.r - b.r : b.or - a.or || a.z - b.z); f = p.delai ? L.find(q => q.r > 3) || L[0] : L[Math.floor(alea() * alea() * L.length)]; ex = gauss() * P.sig * forme; ey = gauss() * P.sig * forme * 0.75; ea = gauss() * P.ant; revoir = s.t + 0.9; seuil = P.dos * gauss() * J.REG.q / f.F.v; bord = p.mousse && alea() < P.regle ? 0.55 : 0; arret = 0; }
      else quand = s.t + 0.1;
    }
    if (f) {
      const i = J.ideal(s, f, bord), c = J.proj(f.x, f.F.h, f.z);
      if (i) { const ax = p.plaque ? 0 : (i[0] - c[0] - bord * J.colDe(f) * c[2]) * ea, ay = p.plaque ? 0 : (i[1] - c[1]) * ea; J.viser(s, i[0] + ax + ex, i[1] + ay + ey); }
      if (s.t > revoir) { revoir = s.t + 0.5; const k = 1 - P.corr; ex = ex * k + gauss() * P.sig * 0.25; ey = ey * k + gauss() * P.sig * 0.2; ea *= k; }
      const prevu = f.niv + J.enVol(s, f) * P.lit + (1 - P.lit) * (s.veut ? 0.12 : 0); let coupe = false;
      if (p.baches && i) { const u = s.A[0] * p.baches.z / Math.max(1, s.A[2]); coupe = J.bachesDe(s).some(x => { const y = x + p.baches.v * 0.22; return u > y - 0.08 && u < y + p.baches.l + 0.08; }) && alea() < 0.2 + P.regle * 0.8; }
      if (s.t < arret || coupe) J.appuyer(s, false); else if (s.veut ? prevu >= f.c + seuil : f.niv + J.enVol(s, f) >= f.c - f.tol * 0.9) { J.appuyer(s, false); arret = s.t + 0.75; } else if (p.mousse && f.niv + f.mo > 0.9) { J.appuyer(s, false); arret = s.t + 0.5; } else J.appuyer(s, true);
    }
    J.unPas(s); for (const e of s.evts) { if (e.k === 'perdu') { B.perdus[e.pourquoi] = (B.perdus[e.pourquoi] || 0) + 1; } } s.evts.length = 0;
  }
  B.figees += !s.fini; if (memoire) memoire.serie = s.serie; return s;
}
function profil(nom) {
  const P = PROFILS[nom], NB = 18, T = Array.from({ length: NB }, () => ({ j: 0, g: 0, sc: 0, pts: 0, fl: 0, tr: 0, t: 0, de: 0 })), arret = Array(NB).fill(0), B = { perdus: {}, figees: 0 }; let dur = 0, total = 0, niv = 0;
  for (let i = 0; i < K; i++) {
    const mem = {}; let n = SEUL >= 0 ? SEUL : 0;
    for (; n < 40; n++) { const s = partie(n, P, mem, B), sc = J.score(s); dur += s.t + 6; total += sc; if (n < NB) { const r = T[n]; r.j++; r.g += s.reussi; r.sc += s.reussi ? sc / s.p.coef : 0; r.pts += s.pts; r.fl += s.st.flacons; r.tr += s.st.trait; r.t += s.t; r.de += s.sorti / Math.max(0.01, s.sorti + s.recu); } if (!s.reussi || SEUL >= 0) break; }
    arret[Math.min(NB - 1, n)]++; niv += n + 1;
  }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = f => T.map(r => r.j > 4 ? String(f(r)).padStart(5) : '    .').join('');
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %');
  console.log('   réussite (%)        ', par(r => Math.round(100 * r.g / r.j))); console.log('   score d\'une réussite', par(r => r.g ? Math.round(r.sc / r.g) : '-')); console.log('   points              ', par(r => (r.pts / r.j).toFixed(0)));
  console.log('   flacons             ', par(r => (r.fl / r.j).toFixed(1))); console.log('   dont au trait (%)   ', par(r => Math.round(100 * r.tr / Math.max(1, r.fl)))); console.log('   produit perdu (%)   ', par(r => Math.round(100 * r.de / r.j))); console.log('   durée (s)           ', par(r => Math.round(r.t / r.j)));
  console.log('   flacons perdus', JSON.stringify(B.perdus), '| parties figées', B.figees);
}
// Les marteleurs du niveau 1 : visée fixe sur un flacon, au hasard partout, d'un flacon à l'autre au rythme fixe, appui permanent, barre d'espace seule. Même exigence au doigt et au clavier : le cœur est le même.
function marteleurs() {
  const COL = J.NIV[0].M.map(m => J.proj(m[0], 1.05, m[1]).slice(0, 2)), NC = COL.length;
  for (const [nom, geste] of [['visée fixe', k => COL[k.c]], ['au hasard partout', k => [alea() * 360, 200 + alea() * 230]], ['de flacon en flacon, sans regarder', k => COL[k.i++ % NC]], ['balayage continu', (k, t) => [180 + 130 * Math.sin(t * k.w), 310 + 30 * Math.sin(t * k.w * 1.7)]]]) for (const [cad, app] of [[0.12, 0.06], [0.3, 0.15], [0.7, 0.2], [1.2, 0.7], [2.2, 1.6], [1e9, 1e9]]) {
    let g = 0, m = 0, max = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, i + 1), k = { c: i % NC, i: 0, w: 0.5 + alea() * 3 }; let q = 0.3, r = 0; while (!s.fini && s.t < 200) { if (s.t >= q) { J.viser(s, ...geste(k, s.t)); J.appuyer(s, true); r = s.t + app; q = s.t + cad * (nom === 'au hasard partout' ? 0.6 + 0.8 * alea() : 1); } if (s.t >= r) J.appuyer(s, false); if (nom[0] === 'b') J.viser(s, ...geste(k, s.t)); J.unPas(s); s.evts.length = 0; } const v = J.score(s); g += s.reussi; m += v; max = Math.max(max, v); }
    console.log(`marteleur ${nom.padEnd(36)} toutes les ${cad > 99 ? 'appui tenu' : cad + ' s'} : réussite ${Math.round(100 * g / K)} %, score moyen ${Math.round(m / K)}, au plus ${max}`);
  }
}
if (QUI === 'points') { for (const nom in PROFILS) { const Q = Array.from({ length: K }, () => partie(SEUL, PROFILS[nom], {}, { perdus: {}, figees: 0 }).pts).sort((a, b) => a - b); console.log(SEUL + 1, nom.padEnd(10), [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97].map(u => String(Q[Math.floor(u * K)]).padStart(4)).join(' ')); } }
else { for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom); if (QUI === 'tous' || QUI === 'marteleur') marteleurs(); }
