// Étalonnage de la gymnastique du préparatoire (arcade/jeux/gym.js) par simulation, sans navigateur : des gymnastes simulés enchaînent les niveaux
// jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/gym-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/gym-etalon.js totaux [parties] [niveaux : 1,2]   la répartition des points de chaque niveau (en milliers ramenés au niveau 1)
//         node outils/arcade/gym-etalon.js agres [parties]    ce que rapporte chaque agrès dans un concours, pour régler POIDS
//         node outils/arcade/gym-etalon.js triche [parties] [niveaux : 1,2]   le marteleur (cadence fixe ou hasard, doigt fixe ou qui saute, clavier) et le joueur qui ne touche à rien
//         node outils/arcade/gym-etalon.js bloque [parties]   gestes au hasard sur tous les niveaux : aucune partie ne se fige, aucun nombre ne déraille
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.GYM || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'gym.js'));
const J = PharmacoArcadeNiveaux.gym._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// glis : glissés ratés (la figure reste celle en cours) ; sig (s) : erreur sur chaque geste au bon moment ; ret (s) : retard de réaction ; main : imprécision du doigt qui glisse ; oubli : gestes oubliés ; ose : parts de sûr puis de tenté.
const PROFILS = {
  adroit: { sig: 0.042, ret: 0.13, main: 0.5, oubli: 0.004, glis: 0.01, ose: [0.03, 0.3] },
  moyen: { sig: 0.078, ret: 0.19, main: 0.9, oubli: 0.018, glis: 0.06, ose: [0.3, 0.82] },
  maladroit: { sig: 0.12, ret: 0.26, main: 1.4, oubli: 0.05, glis: 0.18, ose: [0.72, 0.96] },
};
function partie(p, n, graine, f, fin) {
  const s = J.creer(n, graine); let id = '', err = 0, oubli = false, veut = 1, lot = '', bruit = 0, vus = [], tick = 0;
  while (!s.fini && s.t < 300) {
    const lt = s.a + s.stats.figures + '.' + s.chutes + '.' + s.i; if (lt !== lot) { lot = lt; const u = alea(); veut = u < p.ose[0] ? 1 : u < p.ose[0] + (p.ose[1] - p.ose[0]) ? 2 : 3; }
    const M = s.m, a = J.attendu(s, veut); bruit += -bruit * 1.8 / 120 + gauss() * Math.sqrt(1 / 120) * 1.9;
    if (a) { if (a.id !== id) { id = a.id; err = gauss() * p.sig * f; oubli = alea() < p.oubli; } const lim = a.tard ? Math.abs(err) + 0.12 : err; if (a.ouvert) { if (s.att === undefined || s.attId !== a.id) { s.attId = a.id; s.att = Math.max(0, 0.05 + err); } s.att -= 1 / 120; if (s.att <= 0) J.relache(s); } else if (a.g === 'glisse') { if (a.dans <= -lim) { if (oubli || alea() < p.glis) M.plan = J.figure(M.plan.n, M.f.f, M.f.v); else { const D = { haut: [0, -36], bas: [0, 36], cote: [36, 0] }[a.d], k = n || a.d === 'haut' ? 1 : 1.6; s.ax = s.fx; s.ay = s.fy; s.gl = null; J.bouge(s, s.fx + D[0] * k, s.fy + D[1] * k); s.fx = 180; s.fy = 430; } } } else if (a.g === 'relache') { if (a.dans <= (a.tard ? -lim : -err)) J.relache(s); } else if (!oubli && a.dans <= -(a.tard ? lim : err)) { if (s.tenu) J.relache(s); J.appui(s, 180, 430); if (s.a === 'sol' && !(M.long >= 0)) { J.relache(s); } } }
    else if (s.a === 'poutre') {
      vus.push([M.phi, M.om]); const v = vus[Math.max(0, vus.length - 1 - Math.round(p.ret * f * 120))]; if (M.ph === 'marche' && M.t > p.ret * f + 0.05) { const u = -(2.3 * v[0] + 1.05 * v[1]) + bruit * 0.16 * p.main * f; const x = 180 + 120 * Math.max(-1, Math.min(1, u)); if (!s.tenu) J.appui(s, x, 520); else J.bouge(s, x, 520); const calme = Math.abs(v[0]) + 0.22 * Math.abs(v[1]); if (M.j >= veut + 0.08 && (calme < 0.05 + 0.05 * p.main || M.j >= 3.35 && calme < 0.2)) J.relache(s); } else if (M.ph !== 'marche') { vus = []; if (s.tenu) J.relache(s); }
    } else if (s.a === 'anneaux') {
      const A = J.AGRES.anneaux; vus.push(M.h); if (M.ph === 'force') { if (s.vise === undefined || s.vf !== s.stats.figures + '.' + s.chutes) { s.vf = s.stats.figures + '.' + s.chutes; s.vise = veut === M.scelle ? (veut % 3) + 1 : veut; s.repos = M.F < A.COUT[s.vise] * 2.4 + 0.14 + 0.06 * p.main; } const h0 = vus[Math.max(0, vus.length - 1 - Math.round(p.ret * f * 120))]; if (s.repos && M.F > 0.7) s.repos = false; if (M.F < 0.1) s.repos = true; const b = A.BANDES[s.vise], c = s.repos ? 0 : b + Math.max(-0.1, Math.min(0.1, 0.85 * (b - h0))) + bruit * 0.02 * p.main * f, y = A.Y0 - c * (A.Y0 - A.Y1); s.dy = s.dy === undefined ? 540 : s.dy + Math.max(-7, Math.min(7, y - s.dy)); if (!s.tenu) J.appui(s, 180, s.dy); else J.bouge(s, 180, s.dy); } else { if (s.tenu) J.relache(s); s.dy = 540; }
    } else if (s.a === 'arcons') {
      const A = J.AGRES.arcons; if (M.ph === 'tourne') { vus.push([M.com, M.vit]); const v = vus[Math.max(0, vus.length - 1 - Math.round(p.ret * f * 120))], q = v[0] + v[1] * p.ret * f * 0.93 + bruit * 0.3 * p.main * f, x = A.CX + 110 * Math.cos(q), y = A.CY + 110 * Math.sin(q); if (!s.tenu) J.appui(s, x, y); else J.bouge(s, x, y); } else { vus = []; if (s.tenu) J.relache(s); }
    }
    if (vus.length > 400) vus = vus.slice(-120); J.pas(s, 1 / 120 + 1e-9); s.evt.length = 0; if (fin) fin(s);
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.18), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))], mode = process.argv[2];
if (mode === 'totaux') {
  const K = +(process.argv[3] || 200), L0 = process.argv[4] ? process.argv[4].split(',').map(x => x - 1) : [...Array(16).keys()];
  for (const n of L0) { const L = []; for (const nom in PROFILS) { const T = [], X = { figures: 0, piles: 0, osees: 0, serie: 0 }; let r = 0, d = 0, ch = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.pts / s.T.c); r += s.reussi; d += s.t; ch += s.chutes; for (const k in X) X[k] += s.stats[k]; } T.sort((a, b) => a - b); L.push(nom.slice(0, 4) + ' ' + [0.05, 0.15, 0.5, 0.85, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + 's, ' + Object.values(X).map(v => (v / K).toFixed(1)).join('/') + ', ch ' + (ch / K).toFixed(1) + ')'); } console.log(String(n + 1).padStart(2), J.tour(n).court.padEnd(21), L.join(' | ')); }
} else if (mode === 'agres') {
  const K = +(process.argv[3] || 200); for (const n of [9, 10]) for (const nom in PROFILS) { const S = J.tour(n).segs.map(() => 0); for (let i = 0; i < K; i++) partie(PROFILS[nom], n, 70 + i * 31, forme()).parts.forEach((v, j) => { S[j] += v / J.tour(n).c / K; }); console.log(n + 1, nom, J.tour(n).segs.map((q, j) => q.a + ' ' + Math.round(S[j])).join(', ')); }
} else if (mode === 'regle') {
  // Propose u pour chaque niveau : la part voulue des joueurs moyens (et, au début, des maladroits) atteint l'objectif.
  const K = +(process.argv[3] || 200), VM = [0.99, 0.94, 0.85, 0.79, 0.73, 0.68, 0.64, 0.62, 0.62, 0.6, 0.55], VL = [0.89, 0.44, 0.36, 0.28];
  J.NIVEAUX.forEach((N, n) => { if (process.argv[4] && !process.argv[4].split(',').includes(String(n + 1))) return; const q = (nom, p) => { const T = []; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(s.pts / s.T.c / N.u); } T.sort((a, b) => a - b); return [pc(T, 1 - p), pc(T, 0.5)]; }; const a = q('moyen', VM[n]), b = VL[n] ? q('maladroit', VL[n]) : [9e9], c = q('adroit', 0.5), m = Math.min(a[0], b[0]), u = 1000 / m; console.log(n + 1, N.court.padEnd(21), 'u', u.toFixed(3), '| médianes : moyen', Math.round(a[1] * u), 'adroit', Math.round(c[1] * u), '|', b[0] < a[0] ? 'fixé par le maladroit' : ''); });
} else if (mode === 'triche') {
  const K = +(process.argv[3] || 100), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['hasard long', () => 0.04 + alea() * 1, () => 0.1 + alea() * 1.2], ['rien', () => 1e9, () => 1]]; for (const per of [0.1, 0.16, 0.25, 0.4, 0.52, 0.7, 1, 1.4, 1.8, 2.3]) for (const part of [0.25, 0.5, 0.75, 0.92]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part]);
  for (const n of process.argv[4] ? process.argv[4].split(',').map(x => x - 1) : [0, 1, 2, 3, 4, 5, 6, 7, 8]) { const Q = []; for (const [nom, haut, bas] of M) for (const ou of ['fixe', 'saute']) { let r = 0, pts = 0, mx = 0; const nb = n ? Math.ceil(K / 4) : K; for (let i = 0; i < nb; i++) { const s = J.creer(n, 300 + i * 13); let t = alea() * 0.5, d = false; const x0 = 60 + alea() * 240, y0 = 160 + alea() * 380; while (!s.fini && s.t < 200) { if (s.t >= t) { d = !d; if (d) { J.appui(s, ou === 'fixe' ? x0 : 40 + alea() * 280, ou === 'fixe' ? y0 : 120 + alea() * 420); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } Q.push([r / nb, pts / nb / J.tour(n).c, nom + ', doigt ' + ou + ' : réussite ' + Math.round(100 * r / nb) + ' %, moyenne ' + Math.round(pts / nb / J.tour(n).c) + ', record ' + Math.round(mx / J.tour(n).c)]); } Q.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log('niveau', n + 1, '|', Q.slice(0, 3).map(x => x[2]).join(' || '), '|', Q[0][0] <= 0.2 ? 'conforme' : 'TROP'); }
} else if (mode === 'bloque') {
  const K = +(process.argv[3] || 20); let pb = 0, parties = 0, tmax = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { parties++; const s = J.creer(n, 40 + i * 17); let t = 0, d = false, imm = 0, cle = ''; const clav = i % 3 === 0; while (!s.fini && s.t < 200) { if (s.t >= t) { d = !d; t = s.t + 0.05 + alea() * (i % 2 ? 0.4 : 1.6); if (clav && ['poutre', 'anneaux', 'arcons'].includes(s.a)) J.fleches(s, [-1, 0, 1][Math.floor(alea() * 3)], [-1, 0, 1][Math.floor(alea() * 3)]); else if (d) J.appui(s, alea() * 360, alea() * 640); else J.relache(s); } if (s.tenu && !clav) J.bouge(s, alea() * 360, alea() * 640); J.pas(s, 1 / 40); s.evt.length = 0; if (!Number.isFinite(s.pts) || Object.values(s.m).some(v => typeof v === 'number' && !Number.isFinite(v))) { pb++; console.log('nombre perdu', n + 1, s.a, JSON.stringify(s.m).slice(0, 300)); break; } if (s.m.ph !== cle) { cle = s.m.ph; imm = s.t; } } tmax = Math.max(tmax, s.t); if (!s.fini) { pb++; console.log('partie pas finie', n + 1, s.a, s.m.ph); } } console.log(parties, 'parties au hasard, la plus longue', Math.round(tmax), 's :', pb ? pb + ' PROBLÈMES' : 'aucun blocage');
} else {
  const K = +(mode || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
