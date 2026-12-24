// Étalonnage du judo d'arcade (arcade/jeux/judo.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur première
// défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/judo-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/judo-etalon.js triche [parties]     marteleurs (doigt, souris, clavier), glissés à cadence fixe ou au hasard : premier niveau et partie
//         node outils/arcade/judo-etalon.js seuls [parties]      chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/judo-etalon.js bloque [parties]     40 niveaux joués au hasard ou sans rien toucher : tout finit, aucun score hors bornes
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JUDO || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'judo.js'));
const J = PharmacoArcadeNiveaux.judo._coeur, R = J.REG, PAS = R.pas, PI = Math.PI;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// prise : écart (s) sur la saisie ; bruit : écart sur le glissé ; reac : du signe au glissé reconnu, choix du côté et trajet du doigt compris ; vise : où il vise dans le déséquilibre (0 au
// début de l'orange, 1 au milieu du vert) ; lit : part des directions bien lues ; piege : part des feintes où il part trop tôt ; lourd : part des faux
// déséquilibres laissés passer ; suit, tremble : retard (s) et écart au sol ; nerfs : glissés dans le vide ; oubli : signes manqués.
const PROFILS = {
  adroit: { prise: 0.065, bruit: 0.07, reac: 0.46, vise: 0.95, lit: 0.965, piege: 0.08, lourd: 0.95, suit: 0.15, tremble: 0.08, nerfs: 0.004, oubli: 0.012, noir: 0.03, tourne: 0.02 },
  moyen: { prise: 0.1, bruit: 0.12, reac: 0.6, vise: 0.78, lit: 0.91, piege: 0.22, lourd: 0.83, suit: 0.22, tremble: 0.13, nerfs: 0.02, oubli: 0.05, noir: 0.06, tourne: 0.05 },
  maladroit: { prise: 0.15, bruit: 0.145, reac: 0.74, vise: 0.6, lit: 0.85, piege: 0.4, lourd: 0.68, suit: 0.3, tremble: 0.19, nerfs: 0.05, oubli: 0.09, noir: 0.09, tourne: 0.1 },
};
const quand = (e, p) => e.d * Math.pow(p, 1 / R.courbe); // l'instant où le déséquilibre vaut p
function pilote(p, f) {
  let vu = null, but = -1, ang = 0, m = 0, tm = 0, hist = [], cadre = 0;
  return s => {
    const e = s.e, L = s.S;
    if (vu !== e) {
      vu = e; but = -1; const r = Math.max(0.24, (p.reac + (L.or ? p.noir : 0)) * f + gauss() * 0.05), n = gauss() * p.bruit * f;
      if (e.etat === 'garde') but = e.d + gauss() * p.prise * f;
      else if (e.etat === 'penche' && alea() > p.oubli) {
        const deb = quand(e, R.orange) + 0.03, mil = quand(e, R.vert) + (e.d + e.fen - quand(e, R.vert)) * 0.5; but = Math.max(r * (e.suite ? 1.05 : 1), deb + (mil - deb) * p.vise + n); ang = e.dir;
        if (alea() > p.lit - (L.tourne ? p.tourne : 0)) ang += (alea() < 0.5 ? 1 : -1) * PI / 2 * (alea() < 0.6 ? 1 : 2); if (!e.valide && alea() < p.lourd) but = -1;
        if (e.feint && alea() < p.piege) { but = Math.max(0.12, r * 0.4); ang = e.dir + PI; } // il était déjà parti de l'autre côté
      } else if (e.etat === 'attaque' && alea() > p.oubli) { but = Math.max(r, quand(e, R.orangeA) + 0.04 + (quand(e, 0.92) - quand(e, R.orangeA)) * p.vise + n * 0.8); ang = e.dir; if (alea() > p.lit - (L.tourne ? p.tourne : 0)) ang += (alea() < 0.5 ? 1 : -1) * PI / 2; }
      else if (e.etat === 'corps' && alea() < p.nerfs) { but = 0.2 + alea() * 0.3; ang = alea() * 6; }
      if (e.etat === 'sol') { m = 0; hist = []; }
    }
    if (e.etat === 'sol') { hist.push(e.q); const k = Math.round(p.suit * f / PAS); if (++cadre % 12 === 0) tm = gauss() * p.tremble * f; const c = (hist.length > k ? hist[hist.length - 1 - k] : 0) + tm; m += (c - m) * 0.12; J.tirer(s, m); return; }
    if (but > 0 && e.t >= but) { but = -1; if (e.etat === 'garde') J.toucher(s); else J.glisser(s, ang + s.phi); }
  };
}
const D4 = [0, PI / 2, PI, -PI / 2], cad = (dt, fais) => () => { let t = 0, i = 0; return s => { if (s.t >= t) { t = s.t + dt(); fais(s, i++); } }; };
const TRICHES = {
  'toucher 8/s': cad(() => 0.125, s => J.toucher(s)),
  'glisser à gauche 5/s': cad(() => 0.2, s => J.glisser(s, PI)),
  'gauche puis droite 6/s': cad(() => 0.166, (s, i) => J.glisser(s, i % 2 ? 0 : PI)),
  'gauche puis droite 1/s': cad(() => 1, (s, i) => J.glisser(s, i % 2 ? 0 : PI)),
  'au hasard 2/s': cad(() => 0.3 + alea() * 0.4, s => J.glisser(s, D4[Math.floor(alea() * 4)])),
  'au hasard 0,7/s': cad(() => 1 + alea() * 0.9, s => J.glisser(s, D4[Math.floor(alea() * 2) * 2])),
  'clavier, toutes les touches 8/s': cad(() => 0.06 + alea() * 0.13, s => { const k = Math.floor(alea() * 5); k > 3 ? J.toucher(s) : J.glisser(s, D4[k], 1); J.tirer(s, alea() * 2 - 1); }),
  'tourner le doigt': cad(() => 0.09, (s, i) => { J.glisser(s, i * 0.8); J.tirer(s, Math.sin(s.t * 5)); }),
  'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem, mem.elan); let k = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } s.pasFini = !s.fini; mem.elan = J.score(s) >= 2250 * s.coef; return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 400; for (const nom in TRICHES) { let r = 0, m = 0, mt = 0, tot = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 40; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; mt = Math.max(mt, p); } const T = []; for (let n = 1; n < 11; n++) { let q = 0; for (let i = 0; i < K / 4; i++) q += manche(n, TRICHES[nom](), {}, 70 + i * 13 + n).reussi; T.push((n + 1) + ':' + Math.round(400 * q / K) + '%'); } console.log(nom.padEnd(32), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie', Math.round(tot / K), 'au mieux', mt, '| pris à part', T.join(' ')); }
} else if (a1 === 'seuls') {
  const K = +a2 || 300; for (const nom in PROFILS) { const T = []; for (let n = 0; n < 17; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.t; if (s.reussi) S.push(J.score(s) / s.coef); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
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
