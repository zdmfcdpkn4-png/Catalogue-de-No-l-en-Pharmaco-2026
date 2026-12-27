// Étalonnage du plongeon de haute pureté (arcade/jeux/plongeon.js) par simulation, sans navigateur : des plongeurs simulés jouent au pavé, enchaînent les niveaux
// jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/plongeon-etalon.js [parties par profil] [expert|adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/plongeon-etalon.js montee [parties]    le tableau de la montée : étapes, gestes, fonctions, fenêtre, durée, sans faute, une puis deux petites erreurs
//         node outils/arcade/plongeon-etalon.js profils [parties] [niveaux, dès 0]   le score de chaque profil au même niveau, réussite, égalités, progrès
//         RETARD=80 node outils/arcade/plongeon-etalon.js retard [parties]   part de gestes parfaits et réussite, avec le retard d'un appareil
//         node outils/arcade/plongeon-etalon.js figures [parties] [niveaux, dès 0]   les points moyens de chaque figure, par profil
//         node outils/arcade/plongeon-etalon.js triche [parties]    le marteleur, à cadence fixe ou au hasard, et le joueur qui ne touche à rien
// Toutes les valeurs « ramenées au niveau 1 » sont divisées par le coefficient du niveau, 1 + n / 2 : bronze 1 000, argent 1 600, or 2 250, platine 2 450, plafond 3 000.
globalThis.PharmacoSocle = globalThis.PharmacoSocle || { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
require(process.env.PLONGEON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'plongeon.js'));
const J = PharmacoArcadeNiveaux.plongeon._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur sur chaque geste ; vite : erreur en plus quand deux gestes se suivent de près ; noir : erreur en plus quand l'anneau s'éteint ; oubli : gestes oubliés, plus nombreux dans une
// longue suite ; faux : mauvaise touche du pavé, corrigée un peu plus tard ; neuf : poids d'une commande jamais vue avant ce niveau ; patient : attend l'anneau doré ;
// dur : part de figures choisies tout en bas de la liste ; ose : écart au conseil du jury (part de plus sûr, part de plus osé).
const PROFILS = {
  expert: { sig: 0.024, vite: 0.2, noir: 1.25, oubli: 0.001, faux: 0.002, neuf: 1, ose: [0, 0], patient: 1, dur: 0.9 },
  adroit: { sig: 0.043, vite: 0.35, noir: 1.35, oubli: 0.004, faux: 0.01, neuf: 1.1, ose: [0, 0.75], patient: 0.98, dur: 0.15 },
  moyen: { sig: 0.082, vite: 0.6, noir: 1.4, oubli: 0.018, faux: 0.035, neuf: 1.2, ose: [0.2, 0.25], patient: 0.8 },
  maladroit: { sig: 0.135, vite: 0.9, noir: 1.45, oubli: 0.045, faux: 0.09, neuf: 1.3, ose: [0.45, 0.15], patient: 0.5 },
};
// Le retard d'un vrai appareil (RETARD, en ms) s'ajoute à chaque geste ; le jeu en retire REG.retard. Le joueur simulé ne s'y adapte pas, un vrai joueur en partie : c'est donc le cas défavorable.
const RET = +(process.env.RETARD || 35) / 1000, bilan = { n: 0, pile: 0 }, CMD = 'JOBhdbg';
function partie(p, n, graine, forme, carte) {
  const s = J.creer(n), go = k => { s.av = -J.REG.retard; J.faire(s, k); s.av = 0; }; let cle = '', err = 0, oubli = false, faux = false, att = 0; const neuf = { 1: 'e', 2: 'v', 4: 'r', 5: 'x', 6: 's' }[n];
  while (!s.fini && s.t < 400) {
    const a = J.attendu(s), c = s.i + a.t + (a.i === undefined ? '' : a.i);
    if (c !== cle) { cle = c; const vol = s.phase === 'vol', L = vol ? s.vol.plan : [], i = vol ? s.vol.ip : 0, ec = i && L[i] ? L[i].t - L[i - 1].t : 1, noir = vol && s.vol.coupe ? p.noir : 1; err = gauss() * p.sig * forme * noir * (a.k === neuf ? p.neuf || 1 : 1) * (1 + p.vite * Math.max(0, (0.65 - ec) / 0.25)); oubli = alea() < p.oubli * (vol ? 0.7 + 0.15 * L.length : 1); faux = alea() < p.faux; att = 0.9 + alea() * 1.6; }
    if (a.t === 'choix') { if (s.tp > (s.T.duree ? att * 0.6 : att)) { const u = alea(); J.choisir(s, carte !== undefined ? carte : alea() < (p.dur || 0) ? s.cartes.length - 1 : s.conseil + (u < p.ose[0] ? -1 : u > 1 - p.ose[1] ? 1 : 0)); } }
    else if (a.libre) { if (s.tp > 0.25 + att * 0.15 && !oubli) go(a.cmd); }
    else if (a.t === 'appel' || a.t === 'geste') {
      if (a.dans <= err - RET && !oubli && !(a.t === 'appel' && s.or >= 0 && !a.or && a.i < s.or && (s.pat = s.pat === undefined || s.patI !== s.i ? (s.patI = s.i, alea() < p.patient) : s.pat))) {
        if (faux) { faux = false; err += 0.24; go(a.k === 'x' ? (a.cote ? 'g' : 'd') : CMD.replace(a.cmd, '')[Math.floor(alea() * 6)]); } else go(a.cmd);
      }
    } else if (a.t === 'jury' && s.tp > 1.9) J.passer(s);
    J.pas(s, 1 / 120); for (const e of s.evt.splice(0)) if (e.q !== undefined && e.k !== 'entre') { bilan.n++; if (e.q >= J.REG.pile) bilan.pile++; }
  }
  return s;
}
// Le pilote de la montée : la figure la plus dure, chaque geste à l'instant juste, sauf « fautes » gestes en retard de presque deux fenêtres (une petite erreur : le geste compte, mais de travers).
function pilote(n, fautes) {
  const s = J.creer(n), nb = s.T.duree ? 12 : s.T.nb, ou = [0, 1, 2].slice(0, fautes).map(i => Math.floor(nb * (i + 1) / (fautes + 1))); let cle = '', err = 0, gestes = 0;
  while (!s.fini && s.t < 400) {
    const a = J.attendu(s), c = s.i + a.t + (a.i === undefined ? '' : a.i);
    if (c !== cle) { cle = c; err = 0; if (a.t === 'geste' && !a.libre && a.i === 1 && ou.includes(s.i)) err = Math.min(1.9 * J.REG.fen * s.T.fen, s.vol.plan[a.i].lim * 0.9); }
    if (a.t === 'choix') { if (s.tp > 1.2) J.choisir(s, 9); } else if (a.libre || (a.dans <= err && !(a.t === 'appel' && s.or >= 0 && a.i < s.or))) { J.faire(s, a.cmd); gestes++; } else if (a.t === 'jury' && s.tp > 1.9) J.passer(s);
    J.pas(s, 1 / 120); s.evt.length = 0;
  }
  s.gestes = gestes; return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))], med = (T, u) => pc(T.sort((a, b) => a - b), u);
const niveaux = (x, d) => (process.argv[x] || d).split(',').map(Number);
if (process.argv[2] === 'montee') {
  // Fonctions du joueur, avec le niveau où chacune arrive.
  const K = +(process.argv[3] || 60), FCT = { a: 'saute', g: 'croix (position)', o: 'ouvre', e: 'entrée', v: 'vrille', r: 'resserre', x: 'contre le vent', s: 'dos à l\'eau', 2: 'deux positions' }, vus = new Set();
  console.log('| Niv. | Plongeons | Gestes par plongeon | Gestes en tout | Fonctions actives (neuves en gras) | Fenêtre (ms) | Durée médiane | Sans faute | 1 petite erreur | 2 petites erreurs |\n|---|---|---|---|---|---|---|---|---|---|');
  for (let n = 0; n < 12; n++) {
    const T = J.tour(n), act = new Set(), L = []; { const s = J.creer(n); for (let i = 0; i < Math.min(T.nb, 12); i++) { s.i = i; J.tirer(s); for (const f of s.cartes) { const q = J.suiteDe(s, f); L.push(q.length); for (const c of q) act.add(c === 'c' || c === 't' ? 'g' : c); if (/g.*o.*c|c.*o.*g/.test(q)) act.add('2'); } } }
    const plus = [['à deux', T.jeu === 'synchro'], ['chrono', T.jeu === 'chrono'], ['anneau doré', T.jeu === 'lumiere'], ['adversaires', !!T.k], ['hauteur changeante', T.jeu === 'tournee'], ['règle au sort', T.jeu === 'sort']].filter(x => x[1]).map(x => x[0]), noms = Object.keys(FCT).filter(k => act.has(k)).sort((a, b) => 'agoevrxs2'.indexOf(a) - 'agoevrxs2'.indexOf(b)).map(k => FCT[k]).concat(plus).map(f => vus.has(f) ? f : (vus.add(f), '**' + f + '**'));
    const D = []; for (let i = 0; i < K; i++) D.push(partie(PROFILS.moyen, n, 0, forme()).t); const P = [0, 1, 2].map(k => pilote(n, k)), sc = P.map(s => Math.round(J.score(s) / T.c));
    console.log(`| ${n + 1} | ${T.duree ? P[0].stats.plongeons + ' (sans faute)' : T.nb} | ${Math.min(...L)} à ${Math.max(...L)} | ${P[0].gestes} | ${noms.join(', ')} | ${Math.round(1000 * J.REG.fen * T.fen)} | ${Math.round(med(D, 0.5))} s | ${sc[0]} | ${sc[1]} | ${sc[2]} |`);
  }
} else if (process.argv[2] === 'profils') {
  // Le score du même niveau pour les quatre profils (médiane, quartiles, réussite), la part de paires d'experts à égalité, et un joueur dont la précision progresse d'essai en essai.
  const K = +(process.argv[3] || 200);
  for (const n of niveaux(4, '0,1,2,3,4,5,6,7,8,9,10,11')) { const L = [], X = []; for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { const T = []; let r = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()); T.push(J.score(s) / s.T.c); r += s.reussi; } L.push(nom + ' ' + Math.round(med(T, 0.5)) + ' (' + Math.round(med(T, 0.25)) + ' à ' + Math.round(med(T, 0.75)) + ', ' + Math.round(100 * r / K) + ' %)'); if (nom === 'expert' || nom === 'adroit') { let e = 0, m = 0; for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) { m++; if (Math.abs(T[i] - T[j]) < 1e-6) e++; } X.push(nom + ' à égalité ' + (100 * e / m).toFixed(1) + ' %, or ' + Math.round(100 * T.filter(v => v >= 2250).length / K) + ' %, platine ' + Math.round(100 * T.filter(v => v >= 2450).length / K) + ' %'); } } console.log(String(n + 1).padStart(2), L.join(' | '), '|', X.join(' ; ')); }
  if (!process.argv[4]) { const M = PROFILS.moyen; for (const n of [0, 2, 5]) console.log('niveau', n + 1, ', précision en progrès :', [0.11, 0.095, 0.08, 0.065, 0.05, 0.035].map(sig => { const T = []; for (let i = 0; i < K; i++) T.push(J.score(partie(Object.assign({}, M, { sig }), n, 0, 1)) / (1 + n / 2)); return Math.round(sig * 1000) + ' ms : ' + Math.round(med(T, 0.5)); }).join(', ')); }
} else if (process.argv[2] === 'retard') {
  // Part de gestes « Pile » et réussite de chaque niveau, selon RETARD.
  const K = +(process.argv[3] || 200); for (const nom of ['maladroit', 'moyen', 'adroit']) console.log('retard', RET * 1000, 'ms', nom.padEnd(9), [0, 1, 2, 3, 4, 5, 7].map(n => { bilan.n = bilan.pile = 0; let r = 0; for (let i = 0; i < K; i++) r += partie(PROFILS[nom], n, 0, forme()).reussi; return (n + 1) + ' : pile ' + Math.round(100 * bilan.pile / bilan.n) + ' %, réussi ' + Math.round(100 * r / K) + ' %'; }).join(' | '));
} else if (process.argv[2] === 'figures') {
  // Ce que rapporte chaque figure de la liste, toujours choisie : oser doit payer l'adroit et punir le maladroit.
  const K = +(process.argv[3] || 200);
  for (const n of niveaux(4, '0,1,2,5,6,8,9')) { const L = J.creer(n, 1).cartes.length; console.log(J.tour(n).titre); for (const nom in PROFILS) console.log('  ' + nom.padEnd(10), Array.from({ length: L }, (_, c) => { let p = 0, d = 0, u = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme(), c); p += s.total; d += s.stats.plongeons; u += s.stats.pures; } const f = J.creer(n, 1).cartes[c]; return f.nom.replace(/^(L'|L[ea] )/, '') + ' ' + (p / d).toFixed(0) + ' (' + Math.round(100 * u / d) + '%)'; }).join(' | ')); }
} else if (process.argv[2] === 'triche') {
  // Le marteleur : un bouton, ou bouton et croix au hasard, à cadence fixe ou non, sur chaque figure.
  const K = +(process.argv[3] || 40), M = [['hasard', () => 0.08 + alea() * 1, 0.5], ['rien', () => 1e9, 1]]; for (const per of [0.12, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1, 1.15, 1.3, 1.45, 1.6, 1.9, 2.2]) M.push([per + ' s', () => per, per]);
  const TOU = [['jaune seul', () => 'J'], ['jaune et croix en alternance', i => i % 2 ? 'bdh'[Math.floor(alea() * 3)] : 'J'], ['jaune puis bas puis jaune', i => 'Jb'[i % 2]], ['toutes au hasard', () => 'JJhdbg'[Math.floor(alea() * 6)]]], R = [];
  for (const [nom, ec, per] of M) for (const [tn, tf] of nom === 'rien' ? [TOU[0]] : TOU) for (const carte of [0, 1, 2, 3]) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0); let t = alea() * per, k = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { t = s.t + ec(); if (s.phase === 'choix') { if (s.tp > 0.35) J.choisir(s, carte); } else if (!J.passer(s)) J.faire(s, tf(k++)); } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, 'marteleur ' + nom + ', ' + tn + ', figure ' + (carte + 1) + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); console.log('pire cas sur', R.length, 'façons de marteler :', Math.round(100 * R[0][0]) + ' % ; façons qui passent plus d\'une fois sur cinq :', R.filter(r => r[0] > 0.2).length, ';', R[0][0] <= 0.2 ? 'conforme' : 'TROP');
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 0, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
