// Étalonnage de la boxe d'arcade (arcade/jeux/boxe.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/boxe-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/boxe-etalon.js triche [parties]     marteleurs (doigt, souris, clavier), garde tenue, esquives en boucle, gestes au hasard : premier niveau et partie
//         node outils/arcade/boxe-etalon.js seuls [parties]      chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/boxe-etalon.js bloque [parties]     40 niveaux joués au hasard ou sans rien toucher : tout finit, aucune attente de plus de 2 s
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.BOXE || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'boxe.js'));
const J = PharmacoArcadeNiveaux.boxe._coeur, PAS = J.REG.pas;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste fait (s), choix du côté compris ; bruit : son écart ; lit : part des signes bien compris ; attend : part des esquives retardées exprès pour le contre parfait ;
// main : intervalle entre deux coups (s) ; upper : part des ouvertures finies par un uppercut ; trop : part des ouvertures où il frappe une fois de trop ; feinte : part des clins d'œil vus ;
// cible : part des coups donnés du bon côté ; forme : apprend la règle du niveau (formes, garde inutile) ; apprend : gain de réaction au fil d'un niveau.
const PROFILS = {
  adroit: { reac: 0.43, bruit: 0.06, lit: 0.965, attend: 0.6, main: 0.23, upper: 0.85, trop: 0.08, feinte: 0.85, cible: 0.95, forme: 0.95, ouvre: 0.2 },
  moyen: { reac: 0.53, bruit: 0.09, lit: 0.9, attend: 0.25, main: 0.29, upper: 0.5, trop: 0.25, feinte: 0.6, cible: 0.86, forme: 0.75, ouvre: 0.28 },
  maladroit: { reac: 0.64, bruit: 0.12, lit: 0.83, attend: 0.05, main: 0.36, upper: 0.25, trop: 0.4, feinte: 0.35, cible: 0.75, forme: 0.5, ouvre: 0.36 },
};
const INV = { g: 'd', d: 'g' }, ESQ = { g: 'ed', d: 'eg', b: 'eb' };
// Un joueur simulé : il ne voit que ce qui est à l'écran (état de la mascotte, côté ouvert), avec son délai.
function pilote(p, f) {
  let vu = null, but = -1, geste = '', coup = -1, main = 'g', nb = 0, finU = false, exces = false, plan = 0;
  return s => {
    const A = s.a, cle = A.etat + s.a.att?.q + A.ouvertures + '/' + s.rang + '/' + (A.att && A.att.tele) + (A.te < 0.02 ? s.t.toFixed(2) : '');
    if (A.te < PAS * 1.5 && vu !== cle) {
      vu = cle; but = -1; const r = Math.max(0.2, p.reac * f + gauss() * p.bruit);
      if (A.etat === 'cible') { but = s.t + r * 0.86; geste = alea() < p.lit + 0.05 ? A.att.q : ['g', 'd', 'u'][Math.floor(alea() * 3)]; if (alea() < p.attend) but = Math.max(but, s.t + A.att.tele * 0.6 + gauss() * 0.06); }
      else if (A.etat === 'gonfle') {
        const q = A.att.q, bon = q === 'v' ? (alea() < 0.5 ? 'eg' : 'ed') : ESQ[q]; geste = alea() < p.lit ? bon : ['eg', 'ed', 'eb', ''][Math.floor(alea() * 4)]; but = s.t + r * (A.att.tele < 0.75 ? 0.92 : 1);
        if (A.att.feinte && alea() < p.feinte) geste = ''; else if (alea() < p.attend) but = Math.max(but, s.t + A.att.tele - 0.13 + gauss() * 0.05); else but = Math.max(but, s.t + A.att.tele - 0.36 + gauss() * p.bruit); // on n'esquive pas dès le premier frémissement
        if (!geste) but = -1;
      } else if (A.etat === 'ouvert') { coup = s.t + p.ouvre * f + Math.abs(gauss()) * 0.04; nb = 0; finU = alea() < p.upper; exces = alea() < p.trop; }
      else if (A.etat === 'feinte') { coup = alea() < p.feinte ? s.t + p.ouvre * f : -1; }
    }
    if (but > 0 && s.t >= but) { but = -1; J.agir(s, geste); }
    if ((A.etat === 'ouvert' || A.etat === 'feinte' || exces && A.etat === 'garde' && A.te < 0.25) && coup > 0 && s.t >= coup && s.court <= 0 && s.souffle > 8) {
      const reste = A.etat === 'ouvert' ? A.dur - A.te : 0; if (A.etat === 'garde') exces = false; let q;
      if (A.etat === 'ouvert' && reste < 0.1 && !exces) return; const haute = A.forme === 0 && alea() < p.forme, L = s.L;
      if (L.valves && A.cible) q = alea() < p.cible ? A.cible : 'g'; else if (haute) q = 'u'; else if (finU && nb >= 2 && reste < p.main + 0.34 && !(A.forme === 1 && alea() < p.forme)) q = 'u'; else if (A.cible) q = alea() < p.cible ? A.cible : INV[A.cible]; else if (L.m === 'duo' && s.corps[0].pv > 0 && s.corps[1].pv > 0 && A.att.q !== 'b') q = alea() < p.cible ? A.att.q : INV[A.att.q]; else { q = main; if (alea() < p.cible) main = INV[main]; }
      J.agir(s, q); nb++; coup = s.t + p.main * f * (1 + gauss() * 0.12) + (q === 'u' ? 0.12 : 0);
    }
  };
}
const TRICHES = {
  'doigt gauche 6 coups/s': () => { let t = 0; return s => { if (s.t >= t) { t = s.t + 1 / 6; J.agir(s, 'g'); } }; },
  'deux pouces 10 coups/s': () => { let t = 0, m = 0; return s => { if (s.t >= t) { t = s.t + 0.1; J.agir(s, (m ^= 1) ? 'g' : 'd'); } }; },
  'touchers au hasard 4/s': () => { let t = 0; return s => { if (s.t >= t) { t = s.t + 0.13 + alea() * 0.24; J.agir(s, alea() < 0.5 ? 'g' : 'd'); } }; },
  'clavier, toutes les touches 8/s': () => { let t = 0; return s => { if (s.t >= t) { t = s.t + 0.06 + alea() * 0.13; J.agir(s, ['g', 'd', 'u', 'eg', 'ed', 'eb'][Math.floor(alea() * 6)]); } }; },
  'gestes au hasard 2/s': () => { let t = 0; return s => { if (s.t >= t) { t = s.t + 0.3 + alea() * 0.4; J.agir(s, ['g', 'd', 'u', 'eg', 'ed', 'eb'][Math.floor(alea() * 6)]); } }; },
  'garde tenue et directs': () => { let t = 0, m = 0; return s => { J.garder(s, true); if (s.t >= t) { t = s.t + 0.5; J.agir(s, (m ^= 1) ? 'g' : 'd'); } }; },
  'esquives en boucle et directs': () => { let t = 0, m = 0; const Q = ['ed', 'g', 'd', 'eg', 'd', 'g']; return s => { if (s.t >= t) { t = s.t + 0.25; J.agir(s, Q[m++ % 6]); } }; },
  'rien': () => () => {},
};
function manche(n, joue, mem, graine, epreuve) { const s = J.creer(n, graine, mem, mem.elan, epreuve); let k = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } mem.pompe = J.reste(s); mem.elan = J.score(s) >= 2250 * s.coef; return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle l'épreuve, sel le joueur simulé et l'adversaire. ADVERSAIRE=1 : graine règle aussi ses réactions, au hasard dans le jeu.
const PROFILS_E = Object.assign({ expert: { reac: 0.37, bruit: 0.045, lit: 0.985, attend: 0.78, main: 0.205, upper: 0.93, trop: 0.04, feinte: 0.93, cible: 0.98, forme: 0.98, ouvre: 0.16 } }, PROFILS);
module.exports = { J, PROFILS, pilote, manche, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, forme) { g = sel; const s = manche(n, pilote(p, forme || Math.max(0.7, 1 + gauss() * 0.1)), {}, process.env.ADVERSAIRE ? graine : 1 + Math.floor(alea() * 1e9), graine); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 400; for (const nom in TRICHES) { let r = 0, m = 0, tot = 0, mt = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 40; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; mt = Math.max(mt, p); } console.log(nom.padEnd(34), 'premier niveau réussi', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie moyenne', Math.round(tot / K), 'meilleure', mt, 'niveaux', (nv / K).toFixed(2)); }
  for (const nom of Object.keys(TRICHES)) { const T = []; for (let n = 1; n < 10; n++) { let r = 0; for (let i = 0; i < K / 4; i++) r += manche(n, TRICHES[nom](), {}, 70 + i * 13 + n).reussi; T.push((n + 1) + ':' + Math.round(400 * r / K) + '%'); } console.log('  niveaux suivants pris à part,', nom.padEnd(34), T.join(' ')); }
} else if (a1 === 'seuls') {
  const K = +a2 || 300; for (const nom in PROFILS) { const T = []; for (let n = 0; n < 16; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.t; if (s.reussi) S.push(J.score(s) / s.coef); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 20; let pire = 0, plus = 0, ko = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['gestes au hasard 2/s', 'rien', 'garde tenue et directs']) { const j = TRICHES[nom](), s = J.creer(n, i * 91 + n, {}); let calme = 0, k = 0; while (!s.fini && k++ < 40000) { j(s); J.pas(s, PAS); calme = !s.geste && s.t < 3 ? 0 : s.a.etat === 'garde' || s.a.etat === 'change' || s.a.etat === 'recule' ? calme + PAS : 0; pire = Math.max(pire, calme); if (!isFinite(J.score(s)) || s.evt.length > 400) ko++; s.evt.length = 0; } if (!s.fini) ko++; plus = Math.max(plus, s.t); } console.log('plus longue attente sans rien à lire :', pire.toFixed(2), 's | plus longue manche :', plus.toFixed(0), 's | anomalies :', ko);
} else {
  const K = +a1 || 1000; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [], air: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.air += s.air; r.sc.push(J.score(s) / s.coef); tout.push(J.score(s) / s.coef); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', '', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => Math.round(100 * tout.filter(x => x >= v).length / tout.length) + ' %'; console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
