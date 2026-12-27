// Étalonnage du circuit des costauds (arcade/jeux/seringue.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/seringue-etalon.js [parties par profil] ['{"fen":[1.5,-0.06,0.66]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/seringue-etalon.js niveaux [parties] [profil]   (chaque niveau lancé seul : taux, durée, score médian, causes)
//         node outils/arcade/seringue-etalon.js blocage [parties]            (longue simulation, trente niveaux, joueur absent compris : tout niveau finit)
//         node outils/arcade/seringue-etalon.js marteleur [parties]          (écran martelé : cadence fixe, au hasard, appuis tenus)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.CIRCUIT || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'seringue.js'));
const J = PharmacoArcadeNiveaux.seringue._coeur, MODE = /^[a-z]/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 300;
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[3] || '{}')); if (process.env.REG) Object.assign(J.REG, JSON.parse(process.env.REG));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : rate (s) écart au lever ; biais : tendance à lever tôt (négatif) ou tard ; reac : temps avant de poser le doigt ; bas, haut : souffle sous lequel il coupe sa série, souffle auquel il repart
// (bas 0 : il ne regarde pas l'arc) ; dbl : goût du double passage ; eq : retard sur l'équilibre ; tient : erreur au traîneau ; ordre : sait alterner bras et jambes ; oubli : appuis franchement manqués.
const PROFILS = {
  adroit: { rate: 0.043, biais: 0, reac: 0.07, bas: 0.26, haut: 0.62, dbl: 0.6, eq: 0.1, tient: 0.05, ordre: 0.95, oubli: 0.004 },
  moyen: { rate: 0.086, biais: 0.012, reac: 0.2, bas: 0.2, haut: 0.55, dbl: 0.25, eq: 0.19, tient: 0.1, ordre: 0.65, oubli: 0.03 },
  maladroit: { rate: 0.11, biais: 0.02, reac: 0.3, bas: 0.08, haut: 0.5, dbl: 0.05, eq: 0.3, tient: 0.17, ordre: 0.5, oubli: 0.05 },
};
// Forme du jour : d'une partie à l'autre, le même joueur est plus ou moins précis et rapide.
const forme = p => { const f = Math.exp(gauss() * 0.24), q = Object.assign({}, p); for (const k of ['rate', 'reac', 'eq', 'tient', 'oubli']) q[k] *= f; return q; };
function partie(p, n, graine, elan) {
  const s = J.creer(n, graine, elan); let quand = 0, but = -1, souffle = false, prev = '', H = []; const d = 1 / 120; s.causes = {}; s.actes = 0;
  while (!s.fini && s.tr < 400) {
    const m = J.MV[s.poste.mv], e = s.g.e; if (e !== prev) { if (e === 'libre' || prev === 'pompe') quand = s.tr + p.reac * (0.5 + alea()); if (e === 'acte') { s.actes++; const c = s.g.q < 0 ? (s.g.tot ? 'tôt' : 'tard') : 'q' + s.g.q; s.causes[c] = (s.causes[c] || 0) + 1; } prev = e; }
    if (s.ph === 'choix' && s.tp > 0.35 + p.reac) { const q = s.choix.map(i => J.MV[s.L[i].mv].gr !== s.groupe); J.choisir(s, alea() < p.ordre ? (q[0] ? 0 : 1) : alea() < 0.5 ? 0 : 1); }
    if ((s.ph === 'poste' || s.ph === 'cloche') && !s.doigt && e === 'libre') {
      const susp = m.pend && s.fait > 0; if (s.S < (m.pend ? 0.45 + p.bas * 0.5 : p.bas) * s.cap && (s.poste.n - s.fait > 1)) souffle = true; if (susp) souffle = false; else if (m.pend && s.S > (0.6 + p.bas) * s.cap) souffle = false; if (souffle && s.S > p.haut * s.cap) { souffle = false; quand = s.tr; }
      if (!souffle && s.tr >= quand) { J.appuyer(s); const L = J.justes(s), k = L.length > 1 && s.S > 0.3 && s.poste.n - s.fait > 1 && alea() < p.dbl ? 1 : 0; but = L[k][0] + gauss() * p.rate + p.biais; if (alea() < p.oubli) but += (alea() < 0.5 ? -1 : 1) * 0.3; if (m.glisse) s.glisse = s.poste.mv === 'burpee'; if (m.tenu) but = 0.72 + gauss() * p.tient; H = []; }
    }
    if (s.doigt && s.g.e === 'charge') {
      if (s.poste.mv === 'traineau') { if (s.E > but || s.S < p.bas * 0.6) { J.lacher(s); s.descend = 1; if (s.S < p.bas) souffle = true; quand = s.tr + 0.3 + p.reac + p.tient; } }
      else if (s.poste.mv === 'mains' || s.poste.mv === 'rouleau') { H.push(s.theta + s.vth * 0.12); const v = H[Math.max(0, H.length - 1 - Math.round(p.eq / d))]; s.dx = Math.max(-1, Math.min(1, -v * 1.9 + gauss() * p.eq * 0.3)); if (s.S < p.bas * 0.6) { J.lacher(s); souffle = true; } }
      else if (s.g.t >= but) J.lacher(s);
    } else if (s.doigt && s.g.e !== 'charge' && !s.tampon) J.lacher(s);
    J.pas(s, d);
  }
  if (!s.fini) throw Error('niveau sans fin : ' + (n + 1) + ', phase ' + s.ph + ' ' + JSON.stringify(s.g)); return s;
}
const MARTEAUX = { rapide: [() => 0.05, () => 0.09], lent: [() => 0.08, () => 0.32], hasard: [() => 0.03 + alea() * 0.6, () => 0.05 + alea() * 0.4], tenu: [() => 0.6 + alea() * 1.1, () => 0.1 + alea() * 0.3], demi: [() => 0.5, () => 0.3], metronome: [() => 0.55, () => 0.55], seconde: [() => 1, () => 0.3], colle: [() => 99, () => 0.1], espace: [() => 0.07, () => 0.5] };
function marteler(m, n, graine) { const s = J.creer(n, graine); let t = 0.1; while (!s.fini && s.tr < 400) { if (s.tr >= t) { if (s.doigt) { J.lacher(s); t = s.tr + m[1](); } else { J.appuyer(s); if (s.ph === 'choix') J.choisir(s, 0); t = s.tr + m[0](); } } J.pas(s, 1 / 120); } if (!s.fini) throw Error('marteleur sans fin'); return s; }
const MED = [[2450, 'platine'], [2250, 'or'], [1875, 'argent'], [1000, 'bronze']], medaille = v => (MED.find(m => v >= m[0]) || [0, 'rien'])[1], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0, nm = 0; const N = [], att = Array(24).fill(0), M = {};
  for (let i = 0; i < K; i++) { let elan = false; const jour = forme(p); for (let n = 0; n < 20; n++) { const s = partie(jour, n, 5000 + i * 131 + n * 7, elan), S = J.score(s), v = S / (1 + n / 2), q = N[n] = N[n] || { j: 0, g: 0, t: 0, sc: [] }; att[n]++; temps += s.tr; pts += S; q.j++; q.t += s.tr; if (!s.reussi) break; elan = v >= 2250; M[medaille(v)] = (M[medaille(v)] || 0) + 1; nm++; q.g++; q.sc.push(v); niv++; } }
  console.log(nom.padEnd(10), 'niveaux réussis', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le 3 :', pc(att[2], K) + ' %, le 5 :', pc(att[4], K) + ' %, le 8 :', pc(att[7], K) + ' %, le 12 :', pc(att[11], K) + ' % | médailles :', MED.map(m => m[1] + ' ' + pc(M[m[1]] || 0, nm) + ' %').join(', '));
  console.log('   ' + N.slice(0, 14).map((q, i) => { const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${i + 1}: ${pc(q.g, q.j)}% ${Math.round(q.t / q.j)}s [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join('\n   '));
}
if (require.main === module) {
  if (MODE === 'niveaux') for (const k in PROFILS) { if (process.argv[4] && process.argv[4] !== k) continue; console.log(k); for (let n = 0; n < 14; n++) { let r = 0, t = 0; const C = {}, S = [], F = {}; for (let i = 0; i < K; i++) { const s = partie(forme(PROFILS[k]), n, 777 + i * 37 + n * 11); t += s.tr; if (s.reussi) { r++; S.push(J.score(s) / (1 + n / 2)); } else { const f = s.motif.replace(/\d+/, 'n'); F[f] = (F[f] || 0) + 1; } for (const c in s.causes) C[c] = (C[c] || 0) + s.causes[c]; } S.sort((a, b) => a - b); const tot = Object.values(C).reduce((a, b) => a + b, 0); console.log('  ' + String(n + 1).padStart(2), String(pc(r, K)).padStart(3) + ' %', Math.round(t / K) + ' s, médiane', Math.round(S[S.length >> 1] || 0), '|', Object.entries(C).sort((a, b) => b[1] - a[1]).map(([c, v]) => c + ' ' + pc(v, tot)).join(', '), '|', JSON.stringify(F)); } }
  else if (MODE === 'blocage') { let m = 0, tot = 0, nb = 0, ma = 0, rap = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.tr); tot += s.tr; nb++; } for (let n = 0; n < 30; n++) { const s = J.creer(n, n + 3); while (!s.fini && s.tr < 400) J.pas(s, 1 / 60); if (!s.fini) throw Error('absent sans fin'); if (s.reussi) throw Error('un absent réussit'); ma = Math.max(ma, s.tr); rap = Math.max(rap, s.tr / s.T.limite); } console.log('blocage :', nb, 'niveaux joués en', (tot / 3600).toFixed(1), 'h simulées, trente niveaux, aucun sans fin ; le plus long', m.toFixed(0) + ' s ; joueur absent', ma.toFixed(0) + ' s au plus, soit', rap.toFixed(2), 'fois le temps du niveau'); process.exit(m > 150 || rap > 2 ? 1 : 0); }
  else if (MODE === 'marteleur') { let ko = 0; for (const k in MARTEAUX) { let r = 0, mx = 0, so = 0; for (let i = 0; i < K; i++) { const s = marteler(MARTEAUX[k], 0, 300 + i * 37), v = J.score(s); if (s.reussi) r++; mx = Math.max(mx, v); so += v; } console.log('marteleur', k.padEnd(10), 'réussit le niveau 1 :', (100 * r / K).toFixed(1) + ' %, score moyen', Math.round(so / K) + ', maximum', mx); if (r / K > 0.2 || so / K > 1200) ko = 1; } process.exit(ko); }
  else for (const k in PROFILS) if (!process.argv[4] || process.argv[4] === k) profil(k, PROFILS[k]);
}
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const PROFILS_E = Object.assign({ expert: { rate: 0.031, biais: 0, reac: 0.05, bas: 0.28, haut: 0.64, dbl: 0.75, eq: 0.075, tient: 0.035, ordre: 0.98, oubli: 0.002 } }, PROFILS);
module.exports = { partie, forme, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const s = partie(f ? p : forme(p), n, graine); return { score: J.score(s), reussi: s.reussi, t: s.tr }; } } };
