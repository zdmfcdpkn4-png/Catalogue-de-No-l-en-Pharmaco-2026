// Étalonnage du saut à ski (arcade/jeux/sautski.js) par simulation, sans navigateur : des sauteurs simulés enchaînent les niveaux jusqu'à leur
// premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/sautski-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/sautski-etalon.js totaux [parties] [premier niveau] [dernier]     la répartition des points, pour régler obj et max
//         node outils/arcade/sautski-etalon.js triche [parties]     le marteleur, à cadence fixe ou au hasard, et le joueur qui ne touche à rien
//         node outils/arcade/sautski-etalon.js bloque [parties]     des gestes au hasard sur tous les niveaux : toute partie doit finir seule, sans valeur aberrante
//         node outils/arcade/sautski-etalon.js medailles [parties]     part de niveaux manqués, bronze, argent, or et platine sur les douze niveaux
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.SAUTSKI || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'sautski.js'));
const J = PharmacoArcadeNiveaux.sautski._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
// sig (s) : erreur sur chaque geste au bon moment ; noir : la même quand le repère s'efface ; oubli : gestes oubliés ; retard (s) : réaction en vol ;
// gain : force de la correction ; bruit : tremblement du doigt ; barre : part de basse, de moyenne (le reste, haute) ; patient : part du meilleur vent attendue.
const PROFILS = {
  adroit: { sig: 0.045, noir: 1.6, oubli: 0.004, retard: 0.17, gain: 2.6, bruit: 0.1, barre: [0.15, 0.85], patient: 0.75 },
  moyen: { sig: 0.085, noir: 1.6, oubli: 0.02, retard: 0.24, gain: 2, bruit: 0.24, barre: [0.2, 0.85], patient: 0.35 },
  maladroit: { sig: 0.13, noir: 1.5, oubli: 0.05, retard: 0.3, gain: 1.7, bruit: 0.34, barre: [0.45, 0.88], patient: 0 },
};
function partie(p, n, graine, forme, espion, egal) {   // egal : un tirage par saut, comme dans la vraie partie
  const s = J.creer(n, graine, false, egal), dt = 1 / 60; let cle = '', err = 0, oubli = false, att = 0, file = [], main = 0;
  while (!s.fini && s.t < 600) {
    const a = J.attendu(s), c = s.i + a.t;
    if (c !== cle) { cle = c; const noir = s.T.jeu === 'brume' ? p.noir : 1; err = gauss() * p.sig * forme * noir; oubli = alea() < p.oubli; att = 0.6 + alea() * 0.9; file = []; main = 0; }
    if (a.t === 'choix') {
      if (s.tp > att) {
        let u = alea(), b = u < p.barre[0] ? 0 : u < p.barre[1] ? 1 : 2;
        // Une cible courte, ou une dose croissante, se jouent d'abord barre basse : les plus adroits le savent mieux.
        if (s.T.jeu === 'cible' && alea() < p.patient + 0.2) b = s.cible < s.col.K * 0.97 ? 0 : 1; if (s.T.jeu === 'monte' && alea() < p.patient + 0.2) b = Math.min(2, Math.floor(s.i / 2)); J.choisir(s, b);
      }
    } else if (a.t === 'vent') { const w = J.ventA(s, s.tp), but = s.v.m + s.v.a * (p.patient * 1.5 - 0.55); if (s.tp > att && w >= but || s.tp > J.REG.vent - 0.5) J.appui(s); }
    else if (a.t === 'leve') { if (a.dans <= err && !oubli) J.relache(s); }
    else if (a.t === 'touche') { if (s.tenu) J.relache(s); if (a.dans <= err && !oubli) J.appui(s); }
    else if (a.t === 'glisse') {
      if (!s.tenu) J.appui(s); let vise = s.vol.cx; if (s.T.jeu === 'cible' && s.vol.prevu > s.cible + 3) vise = -borne((s.vol.prevu - s.cible) / 22, 0, 0.75) * (0.5 + p.patient * 0.6); else if (s.vol.prevu > s.col.hs && s.T.jeu !== 'vapeur') vise = -borne((s.vol.prevu - s.col.hs) / 25, 0, 0.6) * (0.4 + p.patient * 0.8);
      file.push(s.vol.a - vise); const vu = file.length > p.retard * forme * 60 ? file[file.length - 1 - Math.floor(p.retard * forme * 60)] : 0; main = main * 0.96 + gauss() * p.bruit * 0.28 * forme; J.glisser(s, borne(-vu * p.gain + main * p.bruit * 3, -1, 1));
    } else if (a.t === 'jury' && s.tp > 1.6) J.passer(s);
    J.pas(s, dt); if (espion) espion(s); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { sig: 0.032, noir: 1.5, oubli: 0.002, retard: 0.15, gain: 2.8, bruit: 0.07, barre: [0.12, 0.85], patient: 0.85 };
module.exports = { J, PROFILS, partie, forme, equite: { PROFILS: Object.assign({ expert: EXPERT }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = partie(p, n, graine, f || forme(), null, true); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 200), de = +(process.argv[4] || 1) - 1, a = +(process.argv[5] || 20);
  for (let n = de; n < a; n++) {
    const L = []; for (const nom in PROFILS) { const T = [], D = []; let r = 0, d = 0, ch = 0, nb = 0, tl = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.T.jeu === 'duel' ? s.marge : s.total); r += s.reussi; d += s.t; for (const x of s.sauts) { nb++; ch += x.r === 'chute'; tl += x.r === 'telemark'; D.push(x.d / s.col.K); } } T.sort((x, y) => x - y); D.sort((x, y) => x - y); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s, chutes ' + Math.round(100 * ch / nb) + '%, télémarks ' + Math.round(100 * tl / nb) + '%, d/K ' + pc(D, 0.1).toFixed(2) + ' ' + pc(D, 0.5).toFixed(2) + ' ' + pc(D, 0.9).toFixed(2) + ')'); }
    console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'obj', Math.round(J.tour(n).obj), 'max', Math.round(J.tour(n).max), '\n   ' + L.join('\n   '));
  }
} else if (process.argv[2] === 'triche') {
  const K = +(process.argv[3] || 60), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['hasard lent', () => 0.2 + alea() * 1.5, () => 0.3 + alea() * 4], ['rien', () => 1e9, () => 1]]; for (const per of [0.12, 0.2, 0.35, 0.6, 1, 1.6, 2.4, 4, 5]) for (const part of [0.3, 0.6, 0.85]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part]);
  const R = [];
  for (const [nom, haut, bas] of M) for (const carte of [0, 1, 2]) for (const gl of nom === 'rien' ? [0] : [0, 1]) {
    let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 300 + i * 13); let t = alea() * 0.5, d = false; while (!s.fini && s.t < 600) { if (s.t >= t) { d = !d; if (d) { if (s.phase === 'choix' && s.tp > 0.35) J.choisir(s, carte); else if (!J.passer(s)) J.appui(s); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } if (gl && s.phase === 'vol') J.glisser(s, Math.sin(s.t * 7 + i)); J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); }
    R.push([r / K, 'marteleur ' + nom + ', barre ' + (carte + 1) + (gl ? ', doigt agité' : '') + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx, mx]);
  }
  R.sort((a, b) => b[0] - a[0] || b[2] - a[2]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); const rec = Math.max(...R.map(x => x[2])); console.log('sur', R.length, 'façons de marteler, pire réussite :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? '(conforme)' : '(TROP)', '; plus haut score :', rec, rec <= 1200 ? '(conforme)' : '(TROP)');
} else if (process.argv[2] === 'medailles') {
  const K = +(process.argv[3] || 120); for (const nom in PROFILS) { const c = [0, 0, 0, 0, 0]; for (let n = 0; n < 12; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()), r = J.score(s) / (1 + n / 2); c[!s.reussi ? 0 : r >= 2450 ? 4 : r >= 2250 ? 3 : r >= 1875 ? 2 : 1]++; } console.log(nom.padEnd(10), 'manqué, bronze, argent, or, platine :', c.map(x => Math.round(100 * x / K / 12) + ' %').join(', ')); }
} else if (process.argv[2] === 'bloque') {
  const K = +(process.argv[3] || 2000); let max = 0, ko = 0, arret = 0;
  for (let i = 0; i < K; i++) {
    const n = i % 24, s = J.creer(n, 77 + i * 19), r = alea(); let t = 0, av = '', depuis = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { const u = alea(); if (s.phase === 'choix' && u < 0.5) J.choisir(s, Math.floor(alea() * 3)); else if (u < 0.5) { if (!J.passer(s)) J.appui(s); } else J.relache(s); t = s.t + alea() * (0.1 + 4 * r); } if (s.phase === 'vol') J.glisser(s, Math.sin(s.t * (1 + 9 * r))); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.i + s.phase; if (c !== av) { av = c; depuis = s.t; } arret = Math.max(arret, s.t - depuis); if (s.vol && !(isFinite(s.vol.y) && isFinite(s.vol.z))) { ko++; break; } }
    max = Math.max(max, s.t); if (!s.fini || !isFinite(s.total) || J.score(s) % 10 || J.score(s) > 3000 * (1 + n / 2)) ko++;
  }
  console.log(K + ' parties au hasard sur 24 niveaux :', ko, 'bloquée ou aberrante ; la plus longue dure', Math.round(max), 's ; la plus longue phase', arret.toFixed(1), 's', ko ? '(À CORRIGER)' : '(conforme)'); process.exit(ko ? 1 : 0);
} else {
  const K = +(process.argv[2] || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
