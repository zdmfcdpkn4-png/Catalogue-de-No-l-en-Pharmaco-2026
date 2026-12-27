// Étalonnage du hockey d'arcade (arcade/jeux/hockey.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/hockey-etalon.js [parties] [expert|adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/hockey-etalon.js seuls [parties]     chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/hockey-etalon.js buts [parties]      buts marqués (5e, 15e, 30e, 50e et 75e centiles) : de quoi poser les objectifs
//         node outils/arcade/hockey-etalon.js echelle [parties]   l'échelle des points par niveau (ECH) qui met l'expert médian à 2 360
//         node outils/arcade/hockey-etalon.js ecarts [parties]    scores médians des quatre profils au même niveau, égalités entre experts
//         node outils/arcade/hockey-etalon.js progres [parties]   un joueur moyen qui gagne en précision d'essai en essai
//         node outils/arcade/hockey-etalon.js triche [parties]    marteleurs (même coin, doigt au hasard, cadence fixe) : premier niveau et partie
//         node outils/arcade/hockey-etalon.js bloque [parties]    30 niveaux au hasard ou sans rien toucher : tout finit
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.HOCKEY || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'hockey.js'));
const J = PharmacoArcadeNiveaux.hockey._coeur, PAS = J.PAS, GAIN = J.GAIN;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : temps de décision (s) ; geste : durée du glissé ; doigt : écart du doigt (pixels, écart type) ; tempo : écart du lever (s) ; lit : part des bonnes lectures ; attend : part des tirs où il attend l'anneau ;
// feinte : feintes réussies à temps ; bord : part de risque prise vers le poteau ; passe : part des passes utiles.
const RETARD = +(process.env.RETARD || 0) / 1000;   // retard de l'écran et du doigt, en ms : RETARD=80 node outils/arcade/hockey-etalon.js ecarts
const PROFILS = {
  expert: { reac: 0.14, geste: 0.14, doigt: 1.6, tempo: 0.022, lit: 0.99, attend: 0.98, feinte: 0.99, passe: 1, bord: 1 },
  adroit: { reac: 0.2, geste: 0.2, doigt: 3, tempo: 0.045, lit: 0.95, attend: 0.92, feinte: 0.95, passe: 0.95 },
  moyen: { reac: 0.36, geste: 0.35, doigt: 7.5, tempo: 0.1, lit: 0.72, attend: 0.6, feinte: 0.77, passe: 0.62 },
  maladroit: { reac: 0.5, geste: 0.48, doigt: 11, tempo: 0.15, lit: 0.55, attend: 0.35, feinte: 0.62, passe: 0.4 },
};
// Le doigt part du milieu et glisse vers le trou choisi, avec l'erreur de sa main ; le viseur suit, aide comprise. Il lit la couleur avant de lever, plus ou moins bien.
function pilote(p, f) {
  let att = -1, cote = 0, t0 = 0, but = null, veut = false, err = 0, passe = false, vus = 0, defs = null, cible = -2; const reac = () => p.reac * f * (0.7 + 0.6 * alea());
  const choisir = s => { const L = J.trous(s); let q; if (alea() < p.lit) q = L.map(c => ({ c, v: Math.min(c.a, 0.35) * 1.2 + Math.min(c.b, 0.35) + alea() * 0.25 })).sort((a, b) => b.v - a.v)[0].c; else q = L[Math.floor(alea() * L.length)]; if (s.T.bande && alea() < p.lit) q = L.find(c => c.pan === s.pp) || q; const e = p.doigt * f * GAIN, b = s.T.mode === 'cibles' || q.pan || Math.abs(q.x) < 1 ? 0 : p.bord || 0; return { x: q.x + Math.sign(q.x) * 0.11 * b + gauss() * e, y: q.y + (q.y > 1 ? 0.09 : q.y < 0.4 ? -0.05 : 0) * b + gauss() * e, pan: q.pan, ex: gauss() * e, ey: gauss() * e, leurre: s.G && s.G.E.suit && alea() < p.lit ? -Math.sign(q.x) * 0.9 : 0 }; };
  return s => {
    if (s.ph === 'course') { if (defs !== s.D) { defs = s.D; for (const d of s.D) { d.ok = alea() < p.feinte; d.quand = 0.3 + gauss() * 0.06 * f; } } const d = s.D.find(d => !d.passe); if (d && d.ok && !d.fait && d.t < d.quand) { d.fait = 1; J.feinter(s, d.c ? -d.c : alea() < 0.5 ? -1 : 1); } return; }
    if (s.ph === 'vol' || s.ph === 'res') { return; }
    if (s.att !== att || s.cote !== cote || s.T.mode === 'cibles' && s.cible !== cible) { att = s.att; cote = s.cote; cible = s.cible; t0 = s.tr + reac(); but = null; passe = s.T.passe && !s.recu && alea() < p.passe; veut = alea() < p.attend; err = gauss() * p.tempo * f - RETARD; vus = 0; }
    if (s.tr < t0) return; if (passe) { if (s.ph === 'vise' || s.ph === 'donne') { passe = false; J.passer(s); } return; }
    if (!but) { but = choisir(s); but.t = s.tr; J.centrer(s); } if (but.leurre) { J.viser(s, but.leurre, 0.72); if (s.ph !== 'vise' || s.bt > p.geste * f + 0.03 || s.bt < -0.1) return; but.leurre = 0; but.t = s.tr; } const u = Math.min(1, (s.tr - but.t) / (p.geste * f)), y = but.pan ? J.panneauY(s, but.pan) + but.ey : but.y; J.viser(s, but.x * u, 0.72 + (y - 0.72) * u); if (u < 1 || s.ph !== 'vise') return;
    const pret = s.T.mode === 'cibles' || !veut || s.T.sort ? s.tr - but.t > p.geste * f + 0.06 : s.bt <= err && s.bt > -0.3; if (!pret) return;
    if (J.couleur(s) === 0 && vus < 3 && alea() < p.lit) { vus++; t0 = s.tr + reac() * 0.5; but = null; return; } J.tirer(s); att = s.att; but = null; t0 = 1e9;
  };
}
// Marteleurs : un geste toujours pareil, ou au hasard, sans regarder la cage.
const aveugle = (periode, geste) => () => { let t = 0, a = null, fin = 0; return s => { if (a) { J.viser(s, a[0], a[1]); if (s.tr >= fin) { J.tirer(s); a = null; } return; } if (s.tr >= t) { t = s.tr + periode; a = geste(); fin = s.tr + Math.min(0.1, periode * 0.5); if (s.ph === 'course') J.feinter(s, alea() < 0.5 ? -1 : 1); J.centrer(s); } }; };
const TRICHES = {
  'toucher sans viser, 4/s': aveugle(0.25, () => [0, 0.72]), 'même coin haut, 0,5 s': aveugle(0.5, () => [1.3, 1.3]), 'même coin haut, 1 s': aveugle(1, () => [1.3, 1.3]), 'même coin bas, 0,8 s': aveugle(0.8, () => [-1.3, 0.12]),
  'un coin puis l\'autre, 0,8 s': () => { let k = 0; return aveugle(0.8, () => k++ % 2 ? [1.3, 1.3] : [-1.3, 1.3])(); }, 'doigt au hasard, 0,4 s': aveugle(0.4, () => [(alea() - 0.5) * 2.7, 0.12 + alea() * 1.2]), 'doigt au hasard, 1 s': aveugle(1, () => [(alea() - 0.5) * 2.7, 0.12 + alea() * 1.2]), 'rien': () => () => {},
};
function manche(n, jou, elan) { const s = J.creer(n, undefined, elan); s.geste = true; let k = 0; while (!s.fini && k++ < 200 / PAS) { jou(s); J.pas(s, PAS); s.evt.length = 0; } return { ok: s.reussi, v: J.score(s) / J.coef(s), brut: s.pts / J.coef(s), t: s.tr, s }; }
const med = L => { L = L.slice().sort((a, b) => a - b); return L.length ? L[L.length >> 1] : 0; }, pc = (a, b) => (b ? Math.round(a / b * 100) : 0) + ' %', [A = '400', B] = process.argv.slice(2);
if (A === 'echelle') { const N = +(B || 60), M = J.NIVEAUX.length; for (let tour = 0; tour < 5; tour++) for (let n = 0; n < M; n++) { const L = []; for (let i = 0; i < N; i++) { const r = manche(n, pilote(PROFILS.expert, 0.85 + alea() * 0.3), i % 2 > 0); if (r.ok) L.push(r.brut); } L.sort((a, b) => a - b); const p = L[Math.floor(L.length * 0.5)] || 2360; J.ECH[n] = Math.max(0.02, J.ECH[n] * (1 + ((2360 / p) - 1) * 1.05)); } console.log('[' + J.ECH.map(v => +v.toFixed(3)).join(', ') + ']'); }
else if (A === 'ecarts') { // le score sépare-t-il ? même niveau, même épreuve
  const N = +(B || 60), Q = ['maladroit', 'moyen', 'adroit', 'expert']; console.log('score médian (x coefficient ôté), partiels compris : ' + Q.join(', ') + ' ; paires d\'experts à égalité'); for (let n = 0; n < 12; n++) { let ega = ''; const M = Q.map(k => { const L = []; for (let i = 0; i < N; i++) { const r = manche(n, pilote(PROFILS[k], 0.9 + alea() * 0.2)); L.push(J.score(r.s)); } if (k === 'expert') { let e = 0, c = 0; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { c++; if (L[i] === L[j]) e++; } ega = (e / c * 100).toFixed(1) + ' %'; } return Math.round(med(L) / (1 + n / 2)); }); console.log(String(n + 1).padStart(2), M.map(v => String(v).padStart(5)).join(' '), '  ', ega); }
} else if (A === 'progres') { // un joueur moyen dont la main se rapproche de celle de l'expert, d'essai en essai
  const N = +(B || 60), P = PROFILS.moyen; for (const n of [0, 3, 8]) console.log('niveau ' + (n + 1), [0, 0.2, 0.4, 0.6, 0.8, 1].map(u => { const Z = Object.fromEntries(Object.keys(PROFILS.expert).map(k => [k, (P[k] || 0) + (PROFILS.expert[k] - (P[k] || 0)) * u])), L = []; for (let i = 0; i < N; i++) L.push(J.score(manche(n, pilote(Z, 0.95 + alea() * 0.1)).s)); return Math.round(med(L) / (1 + n / 2)); }).join(' > ')); }
else if (A === 'buts') { const N = +(B || 100), q = (L, p) => L[Math.floor(L.length * p)]; for (let n = 0; n < 12; n++) console.log(String(n + 1).padStart(2), 'objectif', J.tour(n).but, Object.keys(PROFILS).concat('coin', 'hasard').map(k => { const L = []; for (let i = 0; i < N; i++) L.push(manche(n, k === 'coin' ? TRICHES['un coin puis l\'autre, 0,8 s']() : k === 'hasard' ? TRICHES['doigt au hasard, 0,4 s']() : pilote(PROFILS[k], 0.85 + alea() * 0.3)).s.total); L.sort((a, b) => a - b); return k.slice(0, 5) + ' ' + [0.05, 0.15, 0.3, 0.5, 0.75].map(p => q(L, p)).join('/'); }).join('  ')); }
else if (A === 'seuls') {
  const N = +(B || 200); for (const k in PROFILS) { console.log(k); for (let n = 0; n < 16; n++) { const R = []; for (let i = 0; i < N; i++) R.push(manche(n, pilote(PROFILS[k], 0.85 + alea() * 0.3))); const G = R.filter(r => r.ok), m = v => G.filter(r => r.v >= v).length; console.log('  ' + String(n + 1).padStart(2), pc(G.length, N).padStart(6), 'buts', med(R.map(r => r.s.total)), 'score', Math.round(med(G.map(r => r.v))), 'brut', Math.round(med(G.map(r => r.brut))), 'argent', pc(m(1875), G.length), 'or', pc(m(2250), G.length), 'platine', pc(m(2450), G.length), Math.round(med(R.map(r => r.t))) + ' s'); } }
} else if (A === 'triche') {
  const N = +(B || 200); for (const k in TRICHES) { const R = []; let pts = []; for (let i = 0; i < N; i++) { let n = 0, tot = 0; const j = TRICHES[k](); for (;;) { const r = manche(n, j); tot += J.score(r.s); if (!n) R.push(r); if (!r.ok || n > 20) break; n++; } pts.push(tot); } console.log(k.padEnd(34), 'niveau 1', pc(R.filter(r => r.ok).length, N), 'score médian', Math.round(med(pts)), 'max', Math.max(...pts), 'buts', med(R.map(r => r.s.buts))); }
} else if (A === 'bloque') {
  const N = +(B || 5); let pire = 0, ko = 0; for (let i = 0; i < N; i++) for (let n = 0; n < 30; n++) for (const j of [TRICHES['doigt au hasard, 0,4 s'](), TRICHES['rien'](), pilote(PROFILS.moyen, 1)]) { const r = manche(n, j); pire = Math.max(pire, r.t); if (!r.s.fini) { ko++; console.log('bloqué au niveau', n + 1); } } console.log(ko ? 'KO' : 'ok', 'durée la plus longue', Math.round(pire), 's');
} else {
  const N = +A; for (const k of B ? [B] : Object.keys(PROFILS)) { const at = [], tent = [], pass = []; let D = [], M = { a: 0, o: 0, p: 0, n: 0 }, tot = []; for (let i = 0; i < N; i++) { const f = 0.85 + alea() * 0.3; let n = 0, t = 0, el = false, pts = 0; for (; n < 40; n++) { const r = manche(n, pilote(PROFILS[k], f), el); t += r.t; at[n] = (at[n] || 0) + 1; pts += J.score(r.s); if (!r.ok) break; pass[n] = (pass[n] || 0) + 1; M.n++; if (r.v >= 1875) M.a++; if (r.v >= 2250) M.o++; if (r.v >= 2450) M.p++; el = r.v >= 2250; } D.push(t / 60); tot.push(pts); }
    console.log(k.padEnd(10), 'atteint', at.slice(0, 16).map((v, i) => (i + 1) + ':' + pc(v, N)).join(' ')); console.log('           réussi', at.slice(0, 14).map((v, i) => (i + 1) + ':' + pc(pass[i] || 0, v)).join(' ')); console.log('           partie', med(D).toFixed(1), 'min, total médian', Math.round(med(tot)), '; argent et plus', pc(M.a, M.n), 'or', pc(M.o, M.n), 'platine', pc(M.p, M.n)); }
}
