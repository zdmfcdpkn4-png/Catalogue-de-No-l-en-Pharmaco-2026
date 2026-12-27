// Étalonnage du saut à ski (arcade/jeux/sautski.js) par simulation, sans navigateur : des sauteurs simulés enchaînent les niveaux jusqu'à leur
// premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/sautski-etalon.js [parties par profil] [adroit|moyen|maladroit|pouce]   la partie complète, niveau par niveau
//         node outils/arcade/sautski-etalon.js totaux [parties] [premier niveau] [dernier]     la répartition des points, pour régler obj et max
//         node outils/arcade/sautski-etalon.js triche [parties]     le marteleur, à cadence fixe ou au hasard, et le joueur qui ne touche à rien
//         node outils/arcade/sautski-etalon.js bloque [parties]     des gestes au hasard sur tous les niveaux : toute partie doit finir seule, sans valeur aberrante
//         node outils/arcade/sautski-etalon.js montee [essais] [niveaux : 1,2,3]   ce qui grandit d'un niveau à l'autre, le parcours sans faute, avec une puis deux erreurs, quatre profils
//         node outils/arcade/sautski-etalon.js regler [niveaux]     points de jury du parcours sans faute, à recopier dans REF
//         node outils/arcade/sautski-etalon.js choisir [niveaux] [tirages]   compare les tirages d'un niveau, pour TIRAGES
//         node outils/arcade/sautski-etalon.js score [parties]      chaque « + points » annoncé est exactement ce que gagne le score du haut
//         node outils/arcade/sautski-etalon.js retard [ms]          un doigt toujours en retard, avec et sans mémoire des gestes
//         node outils/arcade/sautski-etalon.js medailles [parties]     part de niveaux manqués, bronze, argent, or et platine sur les douze niveaux
require(require('path').join(__dirname, '..', '..', 'arcade', 'socle.js'));
require(process.env.SAUTSKI || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'sautski.js'));
const J = PharmacoArcadeNiveaux.sautski._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
// ose : part des vols où il prend le style le plus osé qu'il connaît (sinon le précédent, ou le V serré) ; ras : part des poses tentées exprès au ras de la neige ;
// lent (s) : retard constant de l'appareil et du doigt ; rate : part des gestes francs qui tombent hors du vert, tôt ou tard.
// sig (s) : erreur sur chaque geste au bon moment ; noir : la même quand le repère s'efface ; oubli : gestes oubliés ; retard (s) : réaction en vol ;
// gain : force de la correction ; bruit : tremblement du doigt ; barre : part de basse, de moyenne (le reste, haute) ; patient : part du meilleur vent attendue.
const PROFILS = {
  adroit: { ose: 0.6, ras: 0.3, sig: 0.045, noir: 1.6, oubli: 0.004, retard: 0.17, gain: 2.6, bruit: 0.1, barre: [0.15, 0.85], patient: 0.75 },
  moyen: { ose: 0.35, ras: 0.12, sig: 0.085, noir: 1.6, oubli: 0.02, retard: 0.24, gain: 2, bruit: 0.24, barre: [0.2, 0.85], patient: 0.35 },
  maladroit: { ose: 0.15, ras: 0.05, sig: 0.13, noir: 1.5, oubli: 0.05, retard: 0.3, gain: 1.7, bruit: 0.34, barre: [0.45, 0.88], patient: 0 },
};
// Le pouce réel : réaction de 0,3 à 0,5 s, un dixième de seconde de retard, visée imprécise, un geste sur trois raté.
const POUCE = { ose: 0.25, ras: 0.05, sig: 0.05, noir: 1.5, oubli: 0, rate: 1 / 3, lent: 0.1, retard: 0.4, gain: 0.8, bruit: 0.4, barre: [0.35, 0.9], patient: 0.1 };
function partie(p, n, graine, forme, espion) {   // graine : le parcours ; sans elle, celui du jeu
  const s = J.creer(n, graine || J.graine(n), false, p.memoire), dt = 1 / 60; let cle = '', err = 0, oubli = false, att = 0, file = [], main = 0, but = 0, style = 0;
  while (!s.fini && s.t < 600) {
    const a = J.attendu(s), c = s.i + a.t;
    if (c !== cle) { cle = c; const noir = J.regle(s.T, 'brume') ? p.noir : 1; err = (p.decale || 0) - (p.lent || 0) + gauss() * p.sig * forme * noir; if (p.rate && alea() < p.rate) { const z = (a.t === 'touche' ? J.REG.pose : J.REG.fen) * J.facteur(s); err = alea() < 0.5 ? z + 0.04 + alea() * 0.12 : -z - J.REG.tard - 0.04 - alea() * 0.12; } if (a.t === 'touche' && alea() < p.ras) err -= J.zoneP(s) + 0.1; oubli = alea() < p.oubli; att = 0.6 + alea() * 0.9; file = []; main = 0; but = 0; if (a.t === 'glisse') { const m = s.T.styles - 1, u = alea(); style = u < p.ose ? m : u < p.ose + 0.4 ? Math.max(0, m - 1) : 0; } }
    if (a.t === 'choix') {
      if (s.tp > att) {
        let u = alea(), b = u < p.barre[0] ? 0 : u < p.barre[1] ? 1 : 2;
        // Une cible courte, ou une dose croissante, se jouent d'abord barre basse : les plus adroits le savent mieux.
        if (s.T.jeu === 'cible' && alea() < p.patient + 0.2) b = s.cible < s.col.K * 0.97 ? 0 : 1; if (s.T.jeu === 'monte' && alea() < p.patient + 0.2) b = Math.min(2, Math.floor(s.i / 2)); J.choisir(s, b);
      }
    } else if (a.t === 'vent') { const w = J.ventA(s, s.tp), vise = s.v.m + s.v.a * (p.patient * 1.5 - 0.55); if (s.tp > att && w >= vise || s.tp > J.delai(s, 1) - 0.5) J.appui(s); }
    else if (a.t === 'leve') { if (a.dans <= err && !oubli) J.relache(s); }
    else if (a.t === 'touche') { if (a.dans <= err && !oubli) { if (s.tenu) J.relache(s); if (!s.vol.touche) J.appui(s); } }
    else if (a.t === 'glisse' || a.t === 'tient') {
      if (!s.tenu) { if (s.vol.lim && s.vol.lim.t < p.retard * 0.6 * forme) { J.pas(s, dt); if (espion) espion(s); s.evt.length = 0; continue; } J.appui(s); } if (a.t === 'glisse' && style && s.vol.t > 0.5 + p.retard) { J.styler(s, style); style = 0; } let vise = s.vol.cx; if (s.T.jeu === 'cible' && s.vol.prevu > s.cible + 3) vise = -borne((s.vol.prevu - s.cible) / 22, 0, 0.75) * (0.5 + p.patient * 0.6); else if (s.vol.prevu > s.col.hs && !J.regle(s.T, 'vapeur')) vise = -borne((s.vol.prevu - s.col.hs) / 25, 0, 0.6) * (0.4 + p.patient * 0.8);
      // Il voit le corps pencher avec son temps de réaction, et déplace le pouce d'autant, à la vitesse d'une main ; le pouce tremble autour de sa visée.
      if (s.vol.lim) vise = 0; file.push(s.vol.a - vise - J.REG.bras * but); const r = Math.floor(p.retard * forme * 60), vu = file.length > r ? file[file.length - 1 - r] : 0; main = main * 0.96 + gauss() * p.bruit * 0.28 * forme; but += borne(borne(-vu * borne(p.gain / 2.2, 0.6, 1.05) / J.REG.bras, -1, 1) - but, -4 * dt, 4 * dt); J.glisser(s, borne(but + main * p.bruit * 1.4, -1, 1));
    } else if (a.t === 'jury' && s.tp > 1.6) J.passer(s);
    J.pas(s, dt); if (espion) espion(s); s.evt.length = 0;
  }
  return s;
}
// Le sauteur sans faute : gestes à l'heure, meilleur vent des cinq secondes, bulle au repère. barres : une par saut ;
// fautes : { numéro du saut : 'nez' (impulsion oubliée), 'sol' (réception oubliée), 'vent' (départ au mauvais vent), 'mou' (geste à côté du vert) }.
const FREIN = { 2: [-1, 4, 0.8, 0], 6: [0.985, 8, 0.5, 1.4] }; // comment il se freine au-dessus du but : [but en mètres (cible) ou en part de la taille du tremplin, dureté, plafond, début (s)], là où le réglage commun laisse des points
function juste(n, barres, fautes, graine) {
  const s = J.creer(n, graine || J.graine(n)), F = fautes || {}, dt = 1 / 120, R = FREIN[n] || (s.T.jeu === 'cible' ? [0, 6, 0.8, 0.8] : [0.995, 22, 0.6, 0]); let quand = -1, cle = '';
  while (!s.fini && s.t < 600) {
    const a = J.attendu(s), f = F[s.i], e = f === 'mou' ? 0.18 : 0; if (s.i + a.t !== cle) { cle = s.i + a.t; quand = -1; }
    if (a.t === 'choix') { if (s.tp > 0.3) J.choisir(s, barres[s.i] === undefined ? 1 : barres[s.i]); }
    else if (a.t === 'vent') { if (quand < 0) { let m = f === 'vent' ? 99 : -99; for (let u = 0.35; u < 4.9; u += 0.02) { const w = J.ventA(s, u); if (f === 'vent' ? w < m : w > m) { m = w; quand = u; } } } if (s.tp >= quand) J.appui(s); }
    else if (a.t === 'leve') { if (a.dans <= -e && f !== 'nez') J.relache(s); }
    else if (a.t === 'touche') { if (a.dans <= 0 && f !== 'sol') J.relache(s); }
    else if (a.t === 'tient') { J.appui(s); J.glisser(s, borne(-s.vol.lim.b / J.REG.bras, -1, 1)); }
    else if (a.t === 'glisse') { if (!s.tenu) J.appui(s); if (s.vol.t > 0.5) J.styler(s, s.T.styles - 1); const v = s.vol; let vise = v.cx; const but = s.cible ? s.cible + R[0] : s.col.hs * R[0]; if (v.t >= R[3] && v.prevu > but && !J.regle(s.T, 'vapeur')) vise = -borne((v.prevu - but) / R[1], 0, R[2]); J.glisser(s, borne((vise - v.b) / J.REG.bras, -1, 1)); }
    else if (a.t === 'jury' && s.tp > 1.6) J.passer(s);
    J.pas(s, dt); s.evt.length = 0;
  }
  return s;
}
// Ses barres : le meilleur choix, saut par saut, puis repris une fois.
const BARRES = {}; function barres(n, graine) { const c = n + '|' + (graine || 0); if (BARRES[c]) return BARRES[c]; const nb = J.tour(n).nb, val = B => { const s = juste(n, B, null, graine); return s.brut - 3000 * s.fautes; }; let m = -1e9, R = null; for (const D of [Array(nb).fill(1), Array.from({ length: nb }, (_, i) => Math.min(2, Math.floor(i * 3 / nb)))]) { let B = D, v = val(B); for (let tour = 0; tour < 2; tour++) for (let i = 0; i < nb; i++) for (const b of [0, 1, 2]) if (b !== B[i]) { const C = B.slice(); C[i] = b; const x = val(C); if (x > v) { v = x; B = C; } } if (v > m) { m = v; R = B; } } return BARRES[c] = R; }
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { ose: 0.85, ras: 0.3, sig: 0.032, noir: 1.5, oubli: 0.002, retard: 0.15, gain: 2.8, bruit: 0.07, barre: [0.12, 0.85], patient: 0.85 };
module.exports = { J, PROFILS, partie, juste, barres, FREIN, forme, POUCE, equite: { PROFILS: Object.assign({ expert: EXPERT, pouce: POUCE }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = partie(p, n, graine, f || forme(), null); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const liste = (x, d) => (x || d).split(',').map(y => y - 1), TOUS = '1,2,3,4,5,6,7,8,9,10,11,12';
if (process.argv[2] === 'buts') {   // points de saut (ramenés au niveau 1) atteints par 10, 25, 50, 75 et 90 % des parties : pour placer les objectifs
  const K = +(process.argv[4] || 60); for (const n of liste(process.argv[3], TOUS)) console.log(n + 1, Object.entries(Object.assign({ pouce: POUCE }, PROFILS)).map(([nom, p]) => { const L = []; for (let i = 0; i < K; i++) { const s = partie(p, n, 0, forme()); L.push(Math.round((s.T.jeu === 'duel' ? s.gagnes * 100 : s.total / s.coef))); } L.sort((a, b) => a - b); return nom + ' ' + [0.1, 0.25, 0.5, 0.75, 0.9].map(u => pc(L, u)).join(' '); }).join(' | '), '| but', Math.round(J.tour(n).obj / (1 + n / 2)));
} else if (process.argv[2] === 'montee') {
  const K = +(process.argv[3] || 24), q = s => J.score(s) / s.coef, f0 = x => String(Math.round(x)), tous = Object.assign({}, PROFILS, { expert: EXPERT, pouce: POUCE });
  for (const n of liste(process.argv[4], TOUS)) { const T = J.tour(n), B = barres(n), u = juste(n, B), d = L => L.map(F => { const s = juste(n, B, F); return (s.reussi ? '' : 'manqué ') + f0(q(s)); }).join(' '), R = [];
    console.log(String(n + 1).padStart(2), T.titre, '|', T.nb + ' sauts,', f0(u.t) + ' s, plus long', u.stats.record + ' m |', [T.jeu || ''].concat(T.plus || []).filter(Boolean).join(' et ') || 'saut libre', '| vent', T.vent[1] + ', rafales', T.raf.join('/'), '|', T.objectif);
    for (const nom of ['pouce', 'maladroit', 'moyen', 'adroit', 'expert']) { const X = []; for (let i = 0; i < K; i++) { const s = partie(tous[nom], n, 0, forme()); X.push(s.reussi ? q(s) : 0); } const o = X.filter(x => x > 0); R.push(nom + ' ' + Math.round(100 * o.length / K) + '% ' + (o.length ? f0(o.reduce((a, b) => a + b, 0) / o.length) : '-') + ' (' + f0(100 * o.filter(x => x >= 2250).length / K) + '/' + f0(100 * o.filter(x => x >= 2450).length / K) + ')'); }
    console.log('    sans faute', f0(q(u)) + (u.reussi && !u.fautes ? '' : ' KO') + ' (jury ' + f0(u.brut) + ', réf. ' + f0(T.ref) + ', verts ' + u.verts + ', barres ' + B.map(x => x + 1).join('') + ')', '| une erreur', d([{ 1: 'mou' }, { 0: 'vent' }, { 1: 'nez' }, { 1: 'sol' }]), '| deux', d([{ 0: 'mou', 2: 'vent' }, { 0: 'sol', 1: 'mou' }]), '|', R.join(' | ')); }
} else if (process.argv[2] === 'regler') { for (const n of liste(process.argv[3], TOUS)) { const u = juste(n, barres(n)); console.log(n + 1, Math.round(u.brut), 'fautes', u.fautes, 'verts', u.verts, 'coeurs', u.coeurs); }
} else if (process.argv[2] === 'choisir') {
  const N = +(process.argv[4] || 8), K = 14; for (const n of liste(process.argv[3], TOUS)) for (let k = 0; k < N; k++) { const gr = J.graine(n, k), u = juste(n, barres(n, gr), null, gr), o = ['maladroit', 'moyen', 'adroit'].map(nom => { let r = 0, b = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, gr, forme()); r += s.reussi; b += s.brut / K; } return nom + ' ' + Math.round(100 * r / K) + '% ' + (b / u.brut).toFixed(2); }); console.log(n + 1, 'tirage', k, 'sans faute', Math.round(u.brut), 'fautes', u.fautes, 'verts', u.verts + '/' + 3 * u.sauts.length, o.join(' | ')); }
} else if (process.argv[2] === 'score') {
  const K = +(process.argv[3] || 60); let gains = 0, ko = 0; for (let i = 0; i < K; i++) { let vu = 0; const p = [PROFILS.adroit, PROFILS.moyen, PROFILS.maladroit][i % 3], s = partie(p, i % 14, 0, 1, s => { let g = 0; for (const e of s.evt) { const x = e.k === 'pose' ? e.pts : e.k === 'tic' || e.k === 'mult' ? e.g || 0 : 0; if (x) gains++; g += x; } const f = s.fini ? s.gains.reduce((a, x) => a + x[1], 0) : 0; if (J.score(s) - vu !== g + f) ko++; if (!s.fini && J.score(s) >= 1000 * s.coef) ko++; vu = J.score(s); }), q = J.score(s) / s.coef; if (s.reussi ? q < 1000 : q >= 1000) ko++; if (q > 3000 || J.score(s) % 10) ko++; } console.log(K + ' parties, ' + gains + ' gains annoncés, ' + ko + ' écart(s)'); process.exit(ko ? 1 : 0);
} else if (process.argv[2] === 'retard') {
  const ms = +(process.argv[3] || 80) / 1000; for (const nom of ['maladroit', 'moyen', 'adroit']) for (const avec of [false, true]) { let v = 0, r = 0; const K = 30; for (let i = 0; i < K; i++) { const mem = []; for (let n = 0; n < 3; n++) { const s = partie(Object.assign({}, PROFILS[nom], { decale: -ms, memoire: avec ? mem : [] }), n, 0, 1); if (n === 2) { v += s.verts / K; r += s.reussi / K; } } } console.log(nom, avec ? 'mémoire des gestes' : 'mémoire vierge    ', 'gestes au vert', v.toFixed(1), 'réussite', Math.round(100 * r) + '%'); }
} else if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 200), de = +(process.argv[4] || 1) - 1, a = +(process.argv[5] || 20);
  for (let n = de; n < a; n++) {
    const L = []; for (const nom in PROFILS) { const T = [], D = []; let r = 0, d = 0, ch = 0, nb = 0, tl = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()); T.push(s.T.jeu === 'duel' ? s.marge : s.total); r += s.reussi; d += s.t; for (const x of s.sauts) { nb++; ch += x.r === 'chute'; tl += x.r === 'telemark'; D.push(x.d / s.col.K); } } T.sort((x, y) => x - y); D.sort((x, y) => x - y); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s, chutes ' + Math.round(100 * ch / nb) + '%, télémarks ' + Math.round(100 * tl / nb) + '%, d/K ' + pc(D, 0.1).toFixed(2) + ' ' + pc(D, 0.5).toFixed(2) + ' ' + pc(D, 0.9).toFixed(2) + ')'); }
    console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'obj', Math.round(J.tour(n).obj), 'max', Math.round(J.tour(n).max), '\n   ' + L.join('\n   '));
  }
} else if (process.argv[2] === 'triche') {
  const K = +(process.argv[3] || 60), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['hasard lent', () => 0.2 + alea() * 1.5, () => 0.3 + alea() * 4], ['rien', () => 1e9, () => 1]]; for (const per of [0.12, 0.2, 0.35, 0.6, 1, 1.6, 2.4, 4, 5]) for (const part of [0.3, 0.6, 0.85]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part]);
  const R = [];
  for (const [nom, haut, bas] of M) for (const carte of [0, 1, 2]) for (const gl of nom === 'rien' ? [0] : [0, 1]) {
    let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, J.graine(0)); let t = alea() * 0.5, d = false; while (!s.fini && s.t < 600) { if (s.t >= t) { d = !d; if (d) { if (s.phase === 'choix' && s.tp > 0.35) J.choisir(s, carte); else if (!J.passer(s)) J.appui(s); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } if (gl && s.phase === 'vol') J.glisser(s, Math.sin(s.t * 7 + i)); J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); }
    R.push([r / K, 'marteleur ' + nom + ', barre ' + (carte + 1) + (gl ? ', doigt agité' : '') + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx, mx]);
  }
  R.sort((a, b) => b[0] - a[0] || b[2] - a[2]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); const rec = Math.max(...R.map(x => x[2])); console.log('sur', R.length, 'façons de marteler, pire réussite :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? '(conforme)' : '(TROP)', '; plus haut score :', rec, rec <= 1300 ? '(conforme)' : '(TROP)');
} else if (process.argv[2] === 'medailles') {
  const K = +(process.argv[3] || 120); for (const nom in PROFILS) { const c = [0, 0, 0, 0, 0]; for (let n = 0; n < 12; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()), r = J.score(s) / (1 + n / 2); c[!s.reussi ? 0 : r >= 2450 ? 4 : r >= 2250 ? 3 : r >= 1875 ? 2 : 1]++; } console.log(nom.padEnd(10), 'manqué, bronze, argent, or, platine :', c.map(x => Math.round(100 * x / K / 12) + ' %').join(', ')); }
} else if (process.argv[2] === 'bloque') {
  const K = +(process.argv[3] || 2000); let max = 0, ko = 0, arret = 0;
  for (let i = 0; i < K; i++) {
    const n = i % 24, s = J.creer(n, 77 + i * 19), r = alea(); let t = 0, av = '', depuis = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { const u = alea(); if (s.phase === 'choix' && u < 0.5) J.choisir(s, Math.floor(alea() * 3)); else if (u < 0.5) { if (!J.passer(s)) J.appui(s); } else J.relache(s); t = s.t + alea() * (0.1 + 4 * r); } if (s.phase === 'vol') J.glisser(s, Math.sin(s.t * (1 + 9 * r))); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.i + s.phase; if (c !== av) { av = c; depuis = s.t; } arret = Math.max(arret, s.t - depuis); if (s.vol && !(isFinite(s.vol.y) && isFinite(s.vol.z))) { ko++; break; } }
    max = Math.max(max, s.t); if (!s.fini || !isFinite(s.total) || J.score(s) % 10 || J.score(s) > 3000 * (1 + n / 2)) ko++;
  }
  console.log(K + ' parties au hasard sur 24 niveaux :', ko, 'bloquée ou aberrante ; la plus longue dure', Math.round(max), 's ; la plus longue phase', arret.toFixed(1), 's', ko ? '(À CORRIGER)' : '(conforme)'); process.exit(ko ? 1 : 0);
} else {
  const K = +(process.argv[2] || 200); if (process.argv[3] === 'pouce') PROFILS.pouce = POUCE;
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 0, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
