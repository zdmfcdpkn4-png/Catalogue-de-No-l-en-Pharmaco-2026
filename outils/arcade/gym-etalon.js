// Étalonnage de la gymnastique du préparatoire (arcade/jeux/gym.js) par simulation, sans navigateur : des gymnastes simulés composent leur carte, jouent la partition
// et enchaînent les niveaux jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Quatre profils. Mode progres [parties] [niveaux] : un joueur moyen qui gagne en précision, et les égalités entre experts.
// Usage : node outils/arcade/gym-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/gym-etalon.js medailles [parties] [niveaux : 1,2]   réussite, points, médailles de chaque niveau, et u proposé
//         node outils/arcade/gym-etalon.js figures [parties]  ce que rapporte chaque figure de chaque agrès, par profil (soin moyen, chutes)
//         node outils/arcade/gym-etalon.js agres [parties]    ce que rapporte chaque agrès dans un concours, pour régler POIDS
//         node outils/arcade/gym-etalon.js triche [parties] [niveaux : 1,2]   le marteleur (cadence fixe ou hasard, doigt fixe ou qui saute) et le joueur qui ne touche à rien
//         node outils/arcade/gym-etalon.js bloque [parties]   gestes au hasard sur tous les niveaux : aucune partie ne se fige, aucun nombre ne déraille
//         node outils/arcade/gym-etalon.js liste              la carte de chaque agrès : figure, difficulté, suite de gestes
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.GYM || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'gym.js'));
const J = PharmacoArcadeNiveaux.gym._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur sur chaque geste au bon moment ; glis : glissés ratés ; ret (s) : retard de réaction ; main : imprécision du doigt qui glisse ; oubli : gestes oubliés ;
// carte (s) : temps de lecture par figure ; vise : difficulté recherchée ; suit : part des choix laissés au conseil du jeu.
const PROFILS = {
  expert: { sig: 0.022, glis: 0.002, ret: 0.1, main: 0.28, oubli: 0.001, carte: 0.4, vise: 5, suit: 0 },
  adroit: { sig: 0.042, glis: 0.01, ret: 0.13, main: 0.5, oubli: 0.004, carte: 0.7, vise: 4.6, suit: 0.15 },
  moyen: { sig: 0.078, glis: 0.05, ret: 0.19, main: 0.9, oubli: 0.018, carte: 1.1, vise: 3, suit: 0.5 },
  maladroit: { sig: 0.12, glis: 0.14, ret: 0.26, main: 1.4, oubli: 0.05, carte: 1.6, vise: 1.4, suit: 0.7 },
};
const RET = +(process.env.RETARD || 0) / 1000;   // RETARD=40 ou 80 : retard du toucher, en millièmes de seconde
const PARFAIT = { sig: 0.004, glis: 0, ret: 0.05, main: 0.1, oubli: 0, carte: 0.4, vise: 5, suit: 0 };   // une partie presque sans défaut : l'échelle des médailles s'y mesure
const choix = (s, p) => { if (alea() < p.suit) return J.conseil(s); let m = null, mieux = -1e9; for (const F of s.menu) { const n = s.prog.filter(x => x === F).length, v = p.vise > 4 ? J.valeur(s, F, n) / 10 + alea() * 0.5 : -Math.abs(F.d - p.vise) - 1.2 * n - 0.6 * (s.vues[F.id] || 0) + alea() * 1.2; if (v > mieux) { mieux = v; m = F; } } return m; };
function partie(p, n, graine, f, fin) {
  void graine; const s = J.creer(n, 1 + 97 * n); let id = '', err = 0, oubli = false, bruit = 0, vus = [], tc = 0, dy = 470; const D = { h: [0, -36], b: [0, 36], c: [36, 0] };
  while (!s.fini && s.t < 400) {
    const M = s.m; bruit += -bruit * 1.8 / 120 + gauss() * Math.sqrt(1 / 120) * 1.9;
    if (s.phase === 'carte') { if (s.tp < 0.05) tc = 0.5 + alea() * 0.5; vus = []; dy = 470; if (!s.plein && s.tp > tc) { J.choisir(s, choix(s, p)); tc = s.tp + p.carte * f * (0.6 + alea() * 0.8); } }
    else if (s.phase === 'jeu') {
      const a = J.attendu(s); if (a && a.id !== id) { id = a.id; err = gauss() * p.sig * f; oubli = 'hbc'.includes(a.g) ? alea() < p.glis : alea() < p.oubli; }
      const timing = a && !(a.libre && a.dans === null && 'EBti'.includes(a.g)), cont = s.a === 'poutre' ? M.ph === 'marche' : s.a === 'anneaux' ? M.ph === 'force' : s.a === 'arcons' ? M.ph === 'tourne' && !(a && 'LT'.includes(a.g)) : false;
      if (cont && s.a === 'poutre') { vus.push([M.phi, M.om]); const v = vus[Math.max(0, vus.length - 1 - Math.round((p.ret * f + RET) * 120))]; const u = -(2.3 * v[0] + 1.05 * v[1]) + bruit * 0.16 * p.main * f, x = 180 + 110 * Math.max(-1, Math.min(1, u)); if (!s.tenu) { if (M.t > (p.ret * f + RET) * 0.7) J.appui(s, x, 560); } else { s.fx = x; } }
      else if (cont && s.a === 'anneaux') { const A = J.AGRES.anneaux; vus.push(M.h); const h0 = vus[Math.max(0, vus.length - 1 - Math.round((p.ret * f + RET) * 120))]; let k = 0; if (!M.bas && a) k = a.g === 'h' ? M.b + 1 : a.g === 'b' ? M.b - 1 : M.b; const b = A.BANDES[k], c = !k ? 0 : b + Math.max(-0.1, Math.min(0.1, 0.85 * (b - h0))) + bruit * 0.02 * p.main * f, y = A.Y0 - c * (A.Y0 - A.Y1); dy += Math.max(-6, Math.min(6, y - dy)); if (!s.tenu) J.appui(s, 180, dy); else J.bouge(s, 180, dy); }
      else if (cont && s.a === 'arcons') { const A = J.AGRES.arcons; vus.push([M.com, M.vit]); const v = vus[Math.max(0, vus.length - 1 - Math.round((p.ret * f + RET) * 120))], q = v[0] + v[1] * (p.ret * f + RET) * 0.93 + bruit * 0.3 * p.main * f, x = A.CX + 110 * Math.cos(q), y = A.CY + 110 * Math.sin(q); if (!s.tenu) J.appui(s, x, y); else J.bouge(s, x, y); }
      if (!cont && s.a !== 'barre' && s.a !== 'portoirs' && s.a !== 'saut') { if (!a && s.tenu && !(s.a === 'tramp' || s.a === 'sol')) J.relache(s); }
      if (timing && s.phase === 'jeu') {
        if (a.g === 'H') { if (a.dans === null && !s.tenu && M.t > 0.25 + RET + Math.abs(err)) J.appui(s, 180, 470); }
        else if (a.dans !== null && !oubli && a.dans <= -err - RET) { if (a.g === 'T') { if (s.tenu) J.relache(s); J.appui(s, 180, 470); if (s.a === 'sol' && 'rf'.includes(M.fg.id)) J.relache(s); } else if (a.g === 'L') J.relache(s); else { s.ax = s.fx; s.ay = s.fy; s.gl = null; if (!s.tenu && s.a !== 'poutre') J.appui(s, 180, 470); J.glisse(s, { h: 'haut', b: 'bas', c: 'cote' }[a.g]); } }
      }
      if (vus.length > 400) vus = vus.slice(-120);
    } else if (s.tenu) J.relache(s);
    J.pas(s, 1 / 120 + 1e-9); if (fin) fin(s); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.18), pc = (T, u) => T.length ? T[Math.min(T.length - 1, Math.floor(u * T.length))] : 0, mode = process.argv[2], NIV = () => process.argv[4] ? process.argv[4].split(',').map(x => x - 1) : J.NIVEAUX.map((_, n) => n), tri = L => L.sort((a, b) => a - b);
if (mode === 'liste') {
  const S = { T: 'toucher', H: 'tenir', L: 'lâcher', h: 'glisser haut', b: 'glisser bas', c: 'glisser côté', E: 'équilibre', t: 'tourner', i: 'tourner, autre sens' }; for (const a in J.FIG) { console.log(a); for (const F of Object.values(J.FIG[a]).sort((x, y) => x.d - y.d)) console.log('  ' + F.nom.padEnd(28), 'difficulté', F.d, 'valeur', J.VAL[F.d], ':', F.sq.split('').map(q => S[q]).join(', ')); }
} else if (mode === 'medailles') {
  // Les médailles de la salle (1 000, 1 875, 2 250 et 2 450 x coefficient), en part des niveaux réussis.
  const K = +(process.argv[3] || 200), VM = [0.99, 0.95, 0.86, 0.72, 0.6, 0.58, 0.55, 0.53, 0.55, 0.5, 0.48], VL = [0.9, 0.36, 0.3]; for (const n of NIV()) { const c = 1 + n / 2, L = []; let u = 0; for (const nom in PROFILS) { const T = [], B = []; let ch = 0, d = 0, pi = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); B.push(s.pts / c); if (s.reussi) T.push(s.pts / c); ch += s.chutes; d += s.t; pi += s.stats.piles; } const m = [0, 1875, 2250, 2450].map((a, i, S) => Math.round(100 * T.filter(v => v >= a && v < (S[i + 1] || 9e9)).length / Math.max(1, T.length))); tri(T); tri(B); if (nom === 'moyen') u = J.NIVEAUX[n].u * 1000 / pc(B, 1 - VM[n]); if (nom === 'maladroit' && VL[n]) u = Math.max(u, J.NIVEAUX[n].u * 1000 / pc(B, 1 - VL[n])); L.push(nom.padEnd(9) + ' réussit ' + String(Math.round(100 * T.length / K)).padStart(3) + ' %, médiane de tous ' + Math.round(pc(B, 0.5)) + ', des réussites ' + Math.round(pc(T, 0.5)) + ', bronze ' + m.join(' / ') + ', ' + Math.round(d / K) + ' s, chutes ' + (ch / K).toFixed(1) + ', piles ' + (pi / K).toFixed(0)); }
    const F = []; for (let i = 0; i < 20; i++) F.push(partie(PARFAIT, n, 900 + i * 37, 1).pts / c); tri(F); console.log(String(n + 1).padStart(2), J.tour(n).court + ', parfait ' + Math.round(pc(F, 0.5)) + ', u ' + J.NIVEAUX[n].u + ', proposé ' + u.toFixed(3) + '\n     ' + L.join('\n     ')); }
} else if (mode === 'progres') {
  // Le même joueur moyen, dont la précision progresse d'un essai à l'autre ; puis les égalités entre experts, au dernier bilan.
  const K = +(process.argv[3] || 40), med = f => { const B = []; for (let i = 0; i < K; i++) B.push(f()); return tri(B); }; for (const n of NIV()) { const c = J.tour(n).c, q = [1.3, 1, 0.8, 0.65, 0.5, 0.35].map(k => Math.round(pc(med(() => partie(PROFILS.moyen, n, 0, k).pts / c), 0.5))), E = med(() => partie(PROFILS.expert, n, 0, forme()).pts); console.log(String(n + 1).padStart(2), J.tour(n).court + ', moyen de moins en moins imprécis : ' + q.join(', ') + ' ; experts : ' + new Set(E).size + ' scores différents sur ' + K); }
} else if (mode === 'figures') {
  const K = +(process.argv[3] || 40), S = {}; for (const nom in PROFILS) for (let n = 0; n < 9; n++) for (let i = 0; i < K; i++) partie(Object.assign({}, PROFILS[nom], { vise: 1 + i % 5, suit: 0 }), n, 70 + i * 31, forme(), s => { for (const e of s.evt) if (e.k === 'juge') { const k = s.a + ' ' + e.X.d + ' ' + e.X.nom, q = S[k] || (S[k] = {}), z = q[nom] || (q[nom] = [0, 0, 0]); z[0]++; z[1] += e.q; z[2] += e.chute; } }); for (const k of Object.keys(S).sort()) console.log(k.padEnd(42), Object.entries(S[k]).map(([n, z]) => n + ' soin ' + Math.round(100 * z[1] / z[0]) + ' % chutes ' + Math.round(100 * z[2] / z[0]) + ' %').join(' | '));
} else if (mode === 'agres') {
  const K = +(process.argv[3] || 200); for (const n of [9, 10]) for (const nom in PROFILS) { const S = J.tour(n).segs.map(() => 0); for (let i = 0; i < K; i++) partie(PROFILS[nom], n, 70 + i * 31, forme()).parts.forEach((v, j) => { S[j] += v / J.tour(n).c / K; }); console.log(n + 1, nom, J.tour(n).segs.map((q, j) => q.a + ' ' + Math.round(S[j])).join(', ')); }
} else if (mode === 'triche') {
  const K = +(process.argv[3] || 60), M = [['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.5], ['hasard long', () => 0.04 + alea(), () => 0.1 + alea() * 1.2], ['rien', () => 1e9, () => 1]]; for (const per of [0.1, 0.16, 0.25, 0.4, 0.55, 0.8, 1.1, 1.6, 2.2]) for (const part of [0.25, 0.5, 0.75, 0.92]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part]);
  for (const n of NIV().filter(n => n < 9)) { const Q = []; for (const [nom, haut, bas] of M) for (const ou of ['fixe', 'glisse']) { let r = 0, pts = 0, mx = 0; const nb = n ? Math.ceil(K / 3) : K; for (let i = 0; i < nb; i++) { const s = J.creer(n, 300 + i * 13); let t = alea() * 0.5, d = false; const x0 = 60 + alea() * 240, y0 = 160 + alea() * 380; while (!s.fini && s.t < 300) { if (s.phase === 'carte' && !s.plein && s.tp > 0.3) J.choisir(s, Math.floor(alea() * s.menu.length)); if (s.t >= t) { d = !d; if (d) { J.appui(s, x0, y0); t = s.t + bas(); } else { J.relache(s); t = s.t + haut(); } } if (d && ou === 'glisse') J.bouge(s, 40 + alea() * 280, 120 + alea() * 420); J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } const c = J.tour(n).c; Q.push([r / nb, pts / nb / c, nom + ', doigt ' + ou + ' : réussite ' + Math.round(100 * r / nb) + ' %, moyenne ' + Math.round(pts / nb / c) + ', record ' + Math.round(mx / c)]); } Q.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log('niveau', n + 1, '|', Q.slice(0, 2).map(x => x[2]).join(' || '), '|', Q[0][0] <= 0.2 ? 'conforme' : 'TROP'); }
} else if (mode === 'bloque') {
  const K = +(process.argv[3] || 10); let pb = 0, parties = 0, tmax = 0; for (let n = 0; n < 22; n++) for (let i = 0; i < K; i++) { parties++; const s = J.creer(n, 40 + i * 17); let t = 0, d = false; const clav = i % 3 === 0; while (!s.fini && s.t < 400) { if (s.phase === 'carte' && i % 2 && alea() < 0.02) J.choisir(s, Math.floor(alea() * 7)); if (s.phase === 'carte' && alea() < 0.003) J.oter(s, 0); if (s.t >= t) { d = !d; t = s.t + 0.05 + alea() * (i % 2 ? 0.4 : 1.6); if (clav) J.fleches(s, [-1, 0, 1][Math.floor(alea() * 3)], [-1, 0, 1][Math.floor(alea() * 3)]); if (d) J.appui(s, alea() * 360, alea() * 640); else J.relache(s); } if (s.tenu && !clav) J.bouge(s, alea() * 360, alea() * 640); J.pas(s, 1 / 40); s.evt.length = 0; if (!Number.isFinite(s.pts) || Object.values(s.m).some(v => typeof v === 'number' && !Number.isFinite(v))) { pb++; console.log('nombre perdu', n + 1, s.a, JSON.stringify(s.m).slice(0, 400)); break; } } tmax = Math.max(tmax, s.t); if (!s.fini) { pb++; console.log('partie pas finie', n + 1, s.a, s.phase, s.m.ph, s.t.toFixed(0)); } } console.log(parties, 'parties au hasard, la plus longue', Math.round(tmax), 's :', pb ? pb + ' PROBLÈMES' : 'aucun blocage');
} else {
  const K = +(mode || 200); for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 24; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 13).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
