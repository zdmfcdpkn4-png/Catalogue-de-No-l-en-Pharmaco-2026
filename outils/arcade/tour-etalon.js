// Étalon de la tour de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec, et des marteleurs essaient de tricher.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : erreur de moment (s), erreur de placement (unités du jeu), patience, lecture des poids et du vent.
// Usage : node outils/arcade/tour-etalon.js [parties par profil, 40 par défaut : compter une à trois minutes] [tous|maladroit|moyen|adroit|marteleur] [niveau n : celui-là seul]
//         node outils/arcade/tour-etalon.js 200 points n : la répartition des points au niveau n, pour régler bas et exc
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'tour.js'));
const J = PharmacoArcadeNiveaux.tour._coeur, K = +(process.argv[2] || 40), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let tire = mulberry(+(process.env.GRAINE || 11)); const alea = () => tire(), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// st : erreur sur le moment du lâcher (s) ; reac : temps avant de viser ; sx : erreur de placement au palan piloté ; ras : jour laissé au lâcher ; doigt : vitesse du doigt ;
// calme : patience devant une charge qui balance ; ant : erreur sur ce qui bouge (vent, chariot, glissade) ; poids : erreurs de côté à la balance.
const PROFILS = {
  maladroit: { st: 0.07, reac: 0.6, sx: 9.5, ras: 26, doigt: 190, calme: 0.7, ant: 0.6, poids: 0.22, passe: 0.35 },
  moyen: { st: 0.045, reac: 0.45, sx: 6.2, ras: 13, doigt: 260, calme: 1.2, ant: 0.35, poids: 0.08, passe: 0.2 },
  adroit: { st: 0.026, reac: 0.3, sx: 3.4, ras: 3, doigt: 340, calme: 1.8, ant: 0.15, poids: 0.02, passe: 0.08 },
};
// Où le joueur veut poser : la pile la plus basse, ou, à la balance, le côté qui rétablit l'équilibre.
function choisir(s, P) {
  const L = J.cibles(s); if (L.length < 2) return 0; if (!s.fleau) return Math.abs(L[0][1] - L[1][1]) < 6 ? (s.charge.x, s.g.x < 180 ? 0 : 1) : L[0][1] < L[1][1] ? 0 : 1;
  let M = 0; for (const b of J.tour(s)) M += b.m * (b.x - 180); let i = Math.abs(M) < 20 ? (alea() < 0.5 ? 0 : 1) : M > 0 ? 0 : 1; if (alea() < P.poids) i = 1 - i; return i;
}
function joueur(s, P, f) {
  let vue = null, quand = 0, k = 0, err = 0, av = 0, libre = 0, vis = 0, tour = 0;
  return () => {
    if (!J.pretALacher(s)) { vue = null; return; }
    const b = s.charge; if (vue !== b) { vue = b; k = choisir(s, P); quand = s.t + P.reac * (0.7 + 0.6 * alea()) * f; err = gauss(); vis = 0; av = NaN; libre = 0; tour = alea() < P.passe ? 1 : 0; }
    if (s.t < quand) return; const L = J.cibles(s), c = L[Math.min(k, L.length - 1)];
    if (s.p.palan) {
      const w = s.g.vx, h = J.chargeY(s) - c[1], t = Math.sqrt(2 * Math.max(4, h) / J.MOT.g); let but = c[0]; if (s.p.roule) but += s.bases[0].vx * t * (1 + P.ant * err * 0.6);
      if (s.p.lieu === 'froid') but -= Math.sign(w) * Math.min(26, (w * s.p.palan.lat) ** 2 / (2 * J.MOT.g * 0.18)) * (1 - P.ant * Math.abs(err)); const vr = Math.abs(w - (s.p.roule ? s.bases[0].vx : 0)), d = J.arrivee(s) - (but + err * P.st * f * vr);
      if (d === 0 || av * d < 0 && Math.abs(d) < 30) { if (tour) { tour = 0; } else J.lacher(s); } av = d; return;
    }
    const but = c[0] + err * P.sx * f, x = J.chargeX(s), e = but - (libre ? x + (J.arrivee(s) - x) * (1 - 0.5 * P.ant) : x), pasD = P.doigt * J.PAS; if (!libre) { J.guider(s, Math.max(-pasD, Math.min(pasD, but - s.g.tx)), 0); if (Math.abs(but - s.g.tx) < 3) { libre = s.t; } return; }
    // Il corrige la dérive (vent, houle) par petites touches, descend, et lâche au ras quand la charge s'est calmée.
    const vx = J.chargeV(s) - (s.p.roule ? s.bases[0].vx : 0), j = J.jour(s, x, J.chargeY(s)), passe = s.t - libre; J.guider(s, Math.max(-0.5 * pasD, Math.min(0.5 * pasD, e * 0.05 * (1 - P.ant * 0.5))), 0);
    const pres = Math.abs(e) < 5 + P.sx && Math.abs(vx) < 40 + 40 * P.ant || passe > P.calme + 1; if (pres || j > 45) J.guider(s, 0, j > P.ras ? Math.min(0.6 * pasD, Math.max(0.1, j * 0.05)) : 0);
    if (j <= P.ras + 1 && pres) J.lacher(s);
  };
}
// Les marteleurs : à cadence fixe ou au hasard ; aux niveaux pilotés, ils glissent et lâchent n'importe où.
// Les cadences proches du rythme du palan (1,5 à 2,2 s, et son aller-retour) sont les plus dangereuses : elles sont toutes passées en revue.
const MARTEAUX = Object.fromEntries([0.1, 0.33, 0.7, 1.1, 1.5, 1.6, 1.7, 1.75, 1.8, 1.85, 1.9, 1.95, 2, 2.1, 2.2, 2.6, 3.3, 3.4, 3.6].map(v => ['toutes les ' + String(v).replace('.', ',') + ' s', v]).concat([['au hasard', 0]]));
function marteau(s, d) { let q = 0.1 + alea() * 0.3; return () => { if (s.t < q) return; q = s.t + (d || 0.15 + 1.2 * alea()); if (s.p.pilote) J.guider(s, (alea() - 0.5) * 220, alea() * 90); J.lacher(s); }; }
function partie(n, fait, B, graine) {
  const s = J.creer(n, graine || 1 + Math.floor(alea() * 1e9)), a = fait(s); while (!s.fini && s.t < 220) { a(); J.unPas(s); for (const e of s.evts) if (e.k === 'incident') B[e.quoi] = (B[e.quoi] || 0) + 1; s.evts.length = 0; }
  B.figees += !s.fini; B.balais += s.balais; B.t += s.t; return s;
}
function profil(nom, faire) {
  const NB = 16, T = Array.from({ length: NB }, () => ({ j: 0, g: 0, sc: 0, pts: 0, col: 0, axe: 0, t: 0, inc: 0, h: 0 })), arret = Array(NB).fill(0), B = { figees: 0, balais: 0, t: 0 }, P = PROFILS[nom]; let dur = 0, total = 0, niv = 0, max = 0;
  for (let i = 0; i < K; i++) {
    const f = Math.max(0.65, 1 + 0.18 * gauss()); let n = SEUL >= 0 ? SEUL : 0, tot = 0;
    for (; n < 40; n++) { const s = partie(n, faire || (s => joueur(s, P, f)), B), sc = J.score(s); dur += s.t + 6; tot += sc; if (n < NB) { const r = T[n]; r.j++; r.g += s.reussi; r.sc += s.reussi ? sc / s.p.coef : 0; r.pts += s.pts; r.col += s.st.colis; r.axe += s.st.axe; r.t += s.t; r.inc += s.incidents; r.h += s.st.hauteur; } if (!s.reussi || SEUL >= 0) break; }
    arret[Math.min(NB - 1, n)]++; niv += n + 1; total += tot; max = Math.max(max, tot);
  }
  if (faire) return { reussi: T[0].g / K, moyen: total / K, max };
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = f => T.map(r => r.j > 3 ? String(f(r)).padStart(5) : '    .').join('');
  console.log(nom.padEnd(10) + (SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %'));
  console.log('   réussite (%)        ', par(r => Math.round(100 * r.g / r.j))); console.log('   score d\'une réussite', par(r => r.g ? Math.round(r.sc / r.g) : '-')); console.log('   points              ', par(r => Math.round(r.pts / r.j)));
  console.log('   colis posés         ', par(r => (r.col / r.j).toFixed(1))); console.log('   dans l\'axe (%)      ', par(r => Math.round(100 * r.axe / Math.max(1, r.col)))); console.log('   incidents           ', par(r => (r.inc / r.j).toFixed(1))); console.log('   hauteur             ', par(r => Math.round(r.h / r.j))); console.log('   durée (s)           ', par(r => Math.round(r.t / r.j)));
  console.log('   ', JSON.stringify(B));
}
// Pour outils/arcade/equite.js : l'expert est inventé, à peine au-delà de l'adroit ; la graine du jeu et celle du joueur (sel) restent séparées. Réserve vide, sans élan.
const PROFILS_E = Object.assign({}, PROFILS, { expert: { st: 0.022, reac: 0.26, sx: 2.9, ras: 3, doigt: 370, calme: 1.8, ant: 0.12, poids: 0.012, passe: 0.05 } });
module.exports = { equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(P, n, graine, sel, forme) { tire = mulberry(sel); const f = forme || Math.max(0.65, 1 + 0.18 * gauss()), s = partie(n, s => joueur(s, P, f), { figees: 0, balais: 0, t: 0 }, graine); return { score: J.score(s), reussi: s.reussi, t: s.t, s }; } } };
if (require.main !== module) return;
if (QUI === 'points') { const p = J.plan(SEUL); for (const nom in PROFILS) { const B = { figees: 0, balais: 0, t: 0 }, L = [], q = (T, v) => { T = T.slice().sort((a, b) => a - b); return T.length ? T[Math.min(T.length - 1, Math.floor(v * T.length))] : '-'; }; for (let i = 0; i < K; i++) { const f = Math.max(0.65, 1 + 0.18 * gauss()), s = partie(SEUL, s => joueur(s, PROFILS[nom], f), B); L.push(s); }
  const R = L.filter(s => s.reussi), M = R.map(s => J.score(s) / p.coef), moy = f => (L.reduce((a, s) => a + f(s), 0) / K).toFixed(1); console.log(`niv ${SEUL + 1} ${nom.padEnd(9)} réussi ${String(Math.round(100 * R.length / K)).padStart(3)} % | points 5, 50, 95 % : ${[0.05, 0.5, 0.95].map(v => q(R.map(s => s.pts), v)).join(' ').padEnd(12)} | score ${[0.05, 0.5, 0.95].map(v => Math.round(q(M, v))).join(' ').padEnd(15)} | colis ${moy(s => s.st.colis)} axe ${moy(s => s.st.axe)} incidents ${moy(s => s.incidents)} hauteur ${moy(s => s.st.hauteur)} durée ${moy(s => s.t)} balais ${moy(s => s.balais)}`); } }
else if (QUI === 'marteleur' || QUI === 'tous') { const n = SEUL < 0 ? 0 : SEUL; for (const m in MARTEAUX) { const r = profil(m, s => marteau(s, MARTEAUX[m])); console.log('marteleur ' + m.padEnd(18), '| niveau ' + (n + 1) + ' réussi ' + (100 * r.reussi).toFixed(0) + ' % | score moyen ' + Math.round(r.moyen) + ', au plus ' + r.max); } }
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
