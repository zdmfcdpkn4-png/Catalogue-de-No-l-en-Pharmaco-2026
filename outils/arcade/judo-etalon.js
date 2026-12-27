// Étalonnage du judo d'arcade (arcade/jeux/judo.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur première
// défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/judo-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/judo-etalon.js triche [parties]     tirer et lâcher à cadence fixe ou au hasard, marteler, secouer, ne rien faire : premier niveau et partie
//         node outils/arcade/judo-etalon.js seuls [parties]      chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/judo-etalon.js mort [parties]       temps mort : combien de temps, entre deux échanges, aucun geste n'a d'effet
//         node outils/arcade/judo-etalon.js bloque [parties]     40 niveaux joués au hasard ou sans rien toucher : tout finit, aucun score hors bornes
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JUDO || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'judo.js'));
const J = PharmacoArcadeNiveaux.judo._coeur, R = J.REG, PAS = R.pas;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : de son mouvement à la traction reconnue ; lit : part des sens bien lus ; vise : où il lâche dans le vert (0 au début, 1 au bout) ; bruit : écart (s) sur ce
// lâcher ; piege : part des feintes suivies trop tard ; ruse : part des échanges commencés par une feinte à lui ; main, mainB : amortit-il, et l'écart (s) ;
// suit, tremble : retard (s) et écart au sol ; oubli : signes manqués ; noir, tourne : gêne des niveaux sombres et tournants.
const PROFILS = {
  adroit: { reac: 0.34, lit: 0.97, vise: 0.62, bruit: 0.055, piege: 0.08, ruse: 0.4, main: 0.9, mainB: 0.09, suit: 0.14, tremble: 0.08, oubli: 0.01, noir: 0.02, tourne: 0.01 },
  moyen: { reac: 0.46, lit: 0.92, vise: 0.45, bruit: 0.095, piege: 0.22, ruse: 0.22, main: 0.6, mainB: 0.14, suit: 0.21, tremble: 0.13, oubli: 0.04, noir: 0.05, tourne: 0.03 },
  maladroit: { reac: 0.62, lit: 0.85, vise: 0.35, bruit: 0.15, piege: 0.42, ruse: 0.08, main: 0.3, mainB: 0.2, suit: 0.29, tremble: 0.19, oubli: 0.09, noir: 0.08, tourne: 0.05 },
};
function pilote(p, f) {
  let vuE = null, vuM = null, quand = -1, veut = -1, lache = -1, ruse = 0, m = 0, tm = 0, hist = [], cadre = 0, tape = -1;
  const lire = (s, d) => alea() > p.lit - (s.L.tourne ? p.tourne : 0) ? s.L.dirs[Math.floor(alea() * s.L.dirs.length)] : d, reac = s => Math.max(0.2, (p.reac + (s.L.or ? p.noir : 0)) * f + gauss() * 0.06);
  return s => {
    const e = s.e;
    if (vuE !== e) { vuE = e; if (e.etat !== 'debout') lache = -1; if (e.etat === 'attaque') { quand = alea() < p.oubli ? 99 : s.t + reac(s); veut = lire(s, e.dir); ruse = 0; } else if (e.etat === 'chute' && e.qui === 'lui') tape = alea() < p.main ? e.imp - 0.08 + gauss() * p.mainB * f : -1; else if (e.etat === 'sol') { m = 0; hist = []; J.lacher(s); } }
    if (e.etat === 'chute') { if (e.qui === 'lui' && tape > 0 && e.t >= tape && !e.tape) J.taper(s); return; }
    if (e.etat === 'sol') { hist.push(e.q); const k = Math.round(p.suit * f / PAS); if (++cadre % 12 === 0) tm = gauss() * p.tremble * f; const c = (hist.length > k ? hist[hist.length - 1 - k] : 0) + tm; m += (c - m) * 0.12; J.suivre(s, m); return; }
    if ((e.etat === 'debout' || e.etat === 'releve') && vuM !== s.mv) { // il part d'un côté : on le lit, puis on tire
      const suiteDeRuse = ruse === 2; vuM = s.mv; lache = -1; if (s.mv.d >= 0) { quand = s.t + reac(s) * (suiteDeRuse ? 0.45 : 1) + (s.mv.vire && alea() < p.piege ? 0.35 : 0) + (alea() < p.oubli ? 0.6 : 0); veut = lire(s, s.mv.d); ruse = suiteDeRuse ? 3 : s.L.suite && s.tenu < 0 && alea() < (s.S.malin ? Math.min(0.95, p.ruse * 2.2) : p.ruse) ? 1 : 0; }
    }
    if (quand > 0 && s.t >= quand && veut >= 0 && s.tenu !== veut) { J.tirer(s, veut); quand = veut === (e.etat === 'attaque' ? e.dir : s.mv.d) ? -1 : s.t + p.reac * 1.4; if (quand > 0) veut = e.etat === 'attaque' ? e.dir : s.mv.d; }
    if (e.etat === 'attaque') { if (s.tenu === e.dir && lache < 0) lache = e.d * (R.vertA + (1.04 - R.vertA) * p.vise) + gauss() * p.bruit * f; if (lache >= 0 && s.tenu >= 0 && e.t >= lache) { lache = -1; J.lacher(s); } return; }
    if (e.etat !== 'debout' || s.tenu < 0) return;
    if (ruse === 1 && s.c > 0.3) { ruse = 2; J.lacher(s); return; }
    if (s.c >= 0.42 && lache < 0 && s.r > 0) { const dv = (1 - R.vert) / Math.max(0.2, s.r) + s.S.fen; lache = s.t + Math.max(0, (R.vert - s.c) / s.r) + dv * p.vise + gauss() * p.bruit * f; if (s.S.malin && !s.suite) lache = s.t + 0.35 + gauss() * p.bruit; }
    if (lache >= 0 && s.t >= lache) { lache = -1; J.lacher(s); }
  };
}
const cad = (dt, fais) => () => { let t = 0, i = 0; return s => { if (s.t >= t) { t = s.t + dt(i); fais(s, i++); } }; }, dirs = s => s.L.dirs, auHasard = s => dirs(s)[Math.floor(alea() * dirs(s).length)];
// Tirer et lâcher sans regarder : à cadence fixe ou au hasard, d'un côté, des deux, ou de tous.
const TRICHES = {
  'toucher 8/s': cad(() => 0.125, s => J.taper(s)),
  'à gauche, tenir 0,9 s': cad(i => i % 2 ? 0.1 : 0.9, (s, i) => i % 2 ? J.lacher(s) : J.tirer(s, 0)),
  'à gauche, tenir 1,2 s': cad(i => i % 2 ? 0.1 : 1.2, (s, i) => i % 2 ? J.lacher(s) : J.tirer(s, 0)),
  'un côté puis l\'autre, 1 s': cad(i => i % 2 ? 0.1 : 1, (s, i) => i % 2 ? J.lacher(s) : J.tirer(s, i >> 1 & 1)),
  'au hasard, 0,4 à 1,6 s': cad(i => i % 2 ? 0.1 : 0.4 + 1.2 * alea(), (s, i) => i % 2 ? J.lacher(s) : J.tirer(s, auHasard(s))),
  'au hasard, vite, 5/s': cad(() => 0.1, (s, i) => { i % 2 ? J.lacher(s) : J.tirer(s, auHasard(s)); J.taper(s); }),
  'secouer sans lever': cad(() => 0.35, s => { J.tirer(s, auHasard(s)); J.taper(s); J.suivre(s, alea() * 2 - 1); if (alea() < 0.3) J.lacher(s); }),
  'tenir sans jamais lâcher': cad(() => 0.2, s => J.tirer(s, 0)),
  'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem, mem.elan); let k = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } s.pasFini = !s.fini; mem.elan = J.score(s) >= 2250 * s.coef; return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle l'épreuve, sel le joueur simulé et l'adversaire. ADVERSAIRE=1 : graine règle aussi ses réactions, au hasard dans le jeu.
const PROFILS_E = Object.assign({ expert: { reac: 0.29, lit: 0.985, vise: 0.66, bruit: 0.038, piege: 0.04, ruse: 0.5, main: 0.96, mainB: 0.06, suit: 0.11, tremble: 0.055, oubli: 0.005, noir: 0.01, tourne: 0.005 } }, PROFILS);
module.exports = { J, PROFILS, pilote, manche, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, forme) { g = sel; const s = manche(n, pilote(p, forme || Math.max(0.7, 1 + gauss() * 0.1)), {}, J.plan(n).mode === 'sol' || process.env.ADVERSAIRE ? graine : 1 + Math.floor(alea() * 1e9)); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 400; for (const nom in TRICHES) { let r = 0, m = 0, mt = 0, tot = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 40; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; mt = Math.max(mt, p); } const T = []; for (let n = 1; n < 11; n++) { let q = 0; for (let i = 0; i < K / 4; i++) q += manche(n, TRICHES[nom](), {}, 70 + i * 13 + n).reussi; T.push((n + 1) + ':' + Math.round(400 * q / K) + '%'); } console.log(nom.padEnd(32), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie', Math.round(tot / K), 'au mieux', mt, '| pris à part', T.join(' ')); }
} else if (a1 === 'seuls') {
  const K = +a2 || 300; for (const nom in PROFILS) { const T = []; for (let n = 0; n < 17; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.t; if (s.reussi) S.push(J.score(s) / s.coef); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'mort') {
  const K = +a2 || 60; for (const nom in PROFILS) { const T = [], D = [], B = []; for (let n = 0; n < 12; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 40 + i * 17 + n, {}), jo = pilote(PROFILS[nom], 1); let k = 0, seul = 0, tot = 0, der = -1; while (!s.fini && k++ < 60000) { const av = s.e.etat; jo(s); J.pas(s, PAS); s.evt.length = 0; if (av !== 'chute' && s.e.etat === 'chute') { if (der >= 0) B.push(s.t - der); der = s.t; } if (['salut', 'change'].includes(s.e.etat)) { seul = 0; continue; } if (J.libre(s)) { if (seul) T.push(seul); seul = 0; } else { seul += PAS; tot += PAS; } } D.push(tot / s.t); } T.sort((a, b) => a - b); B.sort((a, b) => a - b); const q = (L, u) => L[Math.floor(u * (L.length - 1))].toFixed(2); console.log(nom.padEnd(10), 'temps mort entre deux échanges : médian', q(T, 0.5), 's, 95e centile', q(T, 0.95), 's, le plus long', q(T, 1), 's |', Math.round(100 * D.reduce((a, b) => a + b) / D.length), '% du combat | d\'une projection à la suivante : médian', q(B, 0.5), 's'); }
} else if (a1 === 'bloque') {
  const K = +a2 || 20; let plus = 0, ko = 0, rap = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of Object.keys(TRICHES)) { const s = manche(n, TRICHES[nom](), {}, i * 91 + n), v = J.score(s); if (s.pasFini || !isFinite(v) || v < 0 || v > 3000 * s.coef || v % 10) ko++; plus = Math.max(plus, s.t); rap = Math.max(rap, s.t / (s.L.temps || 60)); } console.log('plus longue manche :', plus.toFixed(0), 's, soit au plus', rap.toFixed(2), 'fois la durée prévue | anomalies :', ko);
} else {
  const K = +a1 || 1000; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [], air: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.coef); tout.push(J.score(s) / s.coef); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => Math.round(1000 * tout.filter(x => x >= v).length / tout.length) / 10 + ' %'; console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
