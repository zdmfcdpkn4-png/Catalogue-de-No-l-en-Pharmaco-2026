// Étalon des pastilles de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les salles jusqu'à l'échec, et des marteleurs
// (touches au hasard ou à cadence fixe) tentent la première. Ce sont des simulations, pas des mesures : temps de réaction, fautes d'attention, choix plus ou moins bons.
// Usage : node outils/arcade/pastilles-etalon.js [parties par profil, 60 par défaut] [tous, maladroit, moyen, adroit, expert, virtuose, marteleurs, montee] [salle n : ce niveau seul]
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'pastilles.js'));
const K = +(process.argv[2] || 60), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1, { NC, NK, DIRS } = J;
const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let tire = hasard(+(process.env.GRAINE || 7)); const alea = () => tire();
// Le tirage de chaque salle est fixe, comme dans le jeu ; HASARD=1 : un tirage par partie ; TIRAGE=n : celui-là.
// QUAL=1 : une ligne par salle réussie (profil, salle, surblouses perdues, pastilles pour rien, multiplicateur le plus haut, ce qui manque au sans-faute, pastilles posées, réaction, score). virtuose : cherche les chaînes.
// reac : délai entre deux décisions ; faute : part des décisions où le danger n'est pas vu ; soin : qualité du choix de la case ; chaine : envie d'enchaîner ;
// marge : cases gardées avec les germes ; reste : secondes pendant lesquelles il continue après l'objectif (risque) au lieu de sortir.
const PROFILS = { maladroit: { reac: 0.42, faute: 0.2, soin: 0.35, chaine: 0, marge: 1, reste: 12 }, moyen: { reac: 0.27, faute: 0.085, soin: 0.7, chaine: 0.3, marge: 2, reste: 25 }, adroit: { reac: 0.15, faute: 0.022, soin: 1, chaine: 0.8, marge: 2, reste: 60 }, expert: { reac: 0.1, faute: 0, soin: 1, chaine: 1, marge: 2, reste: 90 }, virtuose: { reac: 0.08, faute: 0, soin: 1, chaine: 4, marge: 2, reste: 40 } };
function valeurs(s) {                                                          // ce que vaut la mousse sur chaque case
  const V = new Float32Array(NK), q = s.p.quoi, fini = s.reussi;
  for (let k = 0; k < NK; k++) { const o = s.sol[k]; if (o === J.CARTON) V[k] = q === 'cartons' || q === 'flacons' ? 10 : 2.5; else if (o === J.BIDON) V[k] = 14; else if (o === J.GLACE) V[k] = 13; else if (o === J.LAMPE && !s.pv[k]) V[k] = 22; else if (o === J.NID) V[k] = 20; if (s.sale[k]) V[k] += 4; if (fini) V[k] *= 0.7; }
  for (const g of s.germes) { const k = J.kDe(g), f = q === 'germes' ? 9 : 3; V[k] += f; for (const [x, y] of DIRS) { const c = k % NC + x, r = Math.floor(k / NC) + y; if (J.libre(s, c, r)) V[c + r * NC] += f * 0.5; } }
  if (s.lignes) for (const o of s.colis) { const L = s.lignes[o.l], k = L[Math.round(o.u + (J.RE.delai + 0.2) * 1.05 * s.p.vit)]; if (k !== undefined) V[k] += o.bon ? -14 : 14; }
  if (s.patron && !s.patron.mort) { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const c = Math.round(s.patron.x) + x, r = Math.round(s.patron.y) + y; if (c >= 0 && r >= 0 && c < NC && r < NC) V[c + r * NC] = Math.max(V[c + r * NC], 8); } }
  return V;
}
// Le chemin choisi est retenu case par case : le joueur le suit sans y repenser à chaque pas.
function decider(s, P, m) {
  const j = s.j, k0 = J.kDe(j), v = s.allure(); m.pose = false;
  const aveugle = alea() < P.faute, Q = aveugle ? new Float32Array(NK).fill(1e9) : J.prevoir(s);
  const peur = new Float32Array(NK); if (!aveugle || alea() < 0.5) { for (const g of s.germes) { const q = J.posDe(g), R = P.marge; for (let k = 0; k < NK; k++) { const d = Math.abs(k % NC - q[0]) + Math.abs(Math.floor(k / NC) - q[1]); if (d < 0.9 + R * 0.6) peur[k] += d < 1.2 ? 12 : 4; } } for (const g of s.germes) { const d = g.guet > 0 ? g.vise : g.fonce; if (g.guet > 0 || g.fonce >= 0) for (let c = g.c, r = g.r, i = 0; i < 9 && J.libre(s, c, r); i++) { peur[c + r * NC] += 9; c += DIRS[d][0]; r += DIRS[d][1]; } } if (s.patron && !s.patron.mort) for (let k = 0; k < NK; k++) { const d = Math.hypot(k % NC - s.patron.x, Math.floor(k / NC) - s.patron.y); if (d < 2.2) peur[k] += 20; else if (d < 3) peur[k] += 5; } for (const o of s.crachats) peur[o.k] += 15; }
  // Chemins pondérés depuis la case courante ; une case qui mousse au moment du passage est interdite.
  const D = new Float32Array(NK).fill(1e9), N = new Int16Array(NK).fill(-1), pas = new Int16Array(NK), av = new Int16Array(NK).fill(-1), F = [k0]; D[k0] = 0;
  while (F.length) { let b = 0; for (let i = 1; i < F.length; i++) if (D[F[i]] < D[F[b]]) b = i; const k = F.splice(b, 1)[0], x = k % NC, y = (k - x) / NC;
    for (let d = 0; d < 4; d++) { const c = x + DIRS[d][0], r = y + DIRS[d][1]; if (!J.libre(s, c, r)) continue; let q = c + r * NC; if (s.trappe[q] >= 0) q = s.trappe[q]; const T = (pas[k] + 1) / v; if (T + 0.3 > Q[q] && T - 0.35 < Q[q] + 0.55) continue; const w = D[k] + 1 + peur[q]; if (w < D[q] - 1e-3) { D[q] = w; pas[q] = pas[k] + 1; N[q] = N[k] < 0 ? d : N[k]; av[q] = k; F.push(q); } } }
  const tracer = k => { m.voie = {}; let g = 0; while (k !== k0 && av[k] >= 0 && g++ < 60) { const a = av[k]; for (let d = 0; d < 4; d++) { const c = a % NC + DIRS[d][0], r = Math.floor(a / NC) + DIRS[d][1]; if (!J.libre(s, c, r)) continue; const q = c + r * NC; if (q === k || s.trappe[q] === k) { m.voie[a] = d; break; } } k = a; } m.but = but; m.dir = m.voie[k0] === undefined ? -1 : m.voie[k0]; };
  let but = -1, bv = -1e9; const danger = Q[k0] < 1e8 || peur[k0] >= 4;
  if (danger) { for (let k = 0; k < NK; k++) if (D[k] < 1e8 && Q[k] > 1e8 && k !== k0) { const u = -D[k] - peur[k] * 2 - alea() * (1 - P.soin) * 2; if (u > bv) { bv = u; but = k; } } if (but >= 0) tracer(but); else m.dir = -1; return; }
  if (s.reussi && (s.t - m.fini > P.reste || s.reste < 7)) { if (k0 === s.porte) m.dir = 0; else if (D[s.porte] < 1e8) tracer(s.porte); else m.dir = -1; return; }
  const V = valeurs(s), plein = s.pastilles.length >= s.tube, deja = new Uint8Array(NK); for (const q of s.liens) if (q.t < 1e8) for (const k of q.K) deja[k] = 1;
  if (!s.fautif) for (let k = 0; k < NK; k++) if (deja[k]) V[k] *= 0.1;
  let pose = false;
  for (let k = 0; k < NK; k++) { if (D[k] > 1e8 || Q[k] < 1e8 && k !== k0) continue;
    if (s.objets[k]) { const u = (s.objets[k] === 1 ? s.p.quoi === 'flacons' ? 16 : 6 : 11) / (D[k] + 1.5) * 1.5 * (k === m.but ? 1.6 : 1); if (u > bv && k !== k0) { bv = u; but = k; pose = false; } }
    if (plein || s.trappe[k] >= 0 || s.t - (m.refus[k] === undefined ? -9 : m.refus[k]) < 1.2) continue; let g = 0; const K = J.croix(s, k, s.portee).K; for (const q of K) g += V[q]; if (g < 2) continue; g *= 1 + (1 - P.soin) * (alea() - 0.5) * 1.6; if (P.chaine && s.pastilles.length && K.some(q => s.pastilles.some(o => J.kDe(o) === q))) g += 10 * P.chaine;
    const u = g / (D[k] + 3.2) * (k === m.but ? 1.6 : 1); if (u > bv) { bv = u; but = k; pose = true; } }
  m.dir = -1; m.but = but; m.voie = null;
  if (but === k0 && pose) { if (J.refuge(s, k0, k0, P.soin > 0.5 ? 0.25 : 0.12)) m.pose = true; else m.refus[k0] = s.t; }
  else if (but >= 0) tracer(but);
}
function niveau(n, P, reserve, bilan, elan, erreurs, graine) {
  const s = J.creer(J.plan(n), graine ? graine : process.env.TIRAGE ? +process.env.TIRAGE : J.tirage && !process.env.HASARD ? J.tirage(n) : Math.floor(alea() * 1e9), reserve, elan), m = { dir: -1, pose: false, t: 0, fini: 1e9, refus: {} }; let kv = -1, pd = 0, poses = 0, tBut = 0; const E = (erreurs || []).slice();
  while (!s.fini) {
    if (s.reussi && m.fini > 1e8) m.fini = s.t; const k = J.kDe(s.j); if (k !== kv) { kv = k; if (m.voie) m.dir = m.voie[k] === undefined ? -1 : m.voie[k]; }
    if (s.t >= m.t || m.dir < 0 && s.t > pd + P.reac * 0.5) { decider(s, P, m); m.t = s.t + (m.refus[k] === s.t ? 0.05 : P.reac * (0.7 + 0.6 * alea())); pd = s.t; if (m.pose) s.j.pose = true; }
    if (E.length && s.t >= E[0] && s.abri <= 0) { E.shift(); J.blesser(s, 'germe'); }
    s.j.veut = m.dir; J.unPas(s); if (s.reussi && !tBut) tBut = s.t; for (const e of s.evts) poses += e.k === 'pose' && !tBut; s.multMax = Math.max(s.multMax || 1, s.mult || 1); if (s.evts.length) { for (const e of s.evts) if (e.k === 'touche') bilan.causes[n < 12 ? n : 12] = Object.assign(bilan.causes[n < 12 ? n : 12] || {}, { [e.cause]: ((bilan.causes[n < 12 ? n : 12] || {})[e.cause] || 0) + 1 }); s.evts.length = 0; }
  }
  J.conclure(s); if (process.env.QUAL && s.reussi) console.log('Q', P === PROFILS.moyen ? 'moyen' : P === PROFILS.adroit ? 'adroit' : P === PROFILS.expert ? 'expert' : 'maladroit', n, s.touches, s.vains || 0, s.haut || 1, J.manques(s).join('+') || 'PARFAIT', s.posees, s.st.reaction, Math.round(J.score(s) / (1 + n / 2))); bilan.debloques += s.debloques; bilan.t += s.t; return { reussi: s.reussi, score: J.score(s), t: s.t, reserve: J.reserveApres(s), panne: s.panne, st: s.st, av: J.avance(s), mult: s.multMax || 1, touches: s.touches, parfait: s.parfait, poses, tBut };
}
function profil(nom) {
  const P = PROFILS[nom], NB = 14, Z = () => Array(NB).fill(0), essais = Z(), reussis = Z(), arret = Z(), sc = Z(), tps = Z(), av = Z(), hauts = Z(), bilan = { debloques: 0, t: 0, causes: [], mult: 0 }, med = Array.from({ length: NB }, () => [0, 0, 0]), pannes = {}; let dur = 0, tot = 0, niv = 0;
  for (let i = 0; i < K; i++) { let n = SEUL >= 0 ? SEUL : 0, res = 0, el = false; for (; n < 60; n++) { const r = niveau(n, P, res, bilan, el); el = r.reussi && r.score >= 2250 * (1 + n / 2); bilan.mult += r.mult; dur += r.t + 6; tot += r.score; res = r.reserve; if (n < NB) { essais[n]++; reussis[n] += r.reussi; av[n] += r.av; tps[n] += r.t; if (r.reussi) { const e = r.score / (1 + n / 2); sc[n] += e; hauts[n] += e >= 2900; [1875, 2250, 2450].forEach((v, i) => { med[n][i] += e >= v; }); } } if (!r.reussi) { pannes[r.panne] = (pannes[r.panne] || 0) + 1; break; } if (SEUL >= 0) break; } arret[Math.min(NB - 1, n)]++; niv += n + 1; }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = (T, D, f) => T.map((v, i) => D[i] ? f(v / D[i]) : '.').join(' ');
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : `| niveaux joués ${(niv / K).toFixed(1)} | partie ${(dur / K / 60).toFixed(1)} min | score moyen ${Math.round(tot / K)} | atteint le 3 : ${att(3)} %, le 5 : ${att(5)} %, le 8 : ${att(8)} %`, '\n   réussite (%)       :', par(reussis, essais, v => Math.round(100 * v)), '\n   avancement (%)     :', par(av, essais, v => Math.round(100 * v)), '\n   score si réussi    :', par(sc, reussis, v => Math.round(v)), '\n   argent/or/platine %:', med.map((m, i) => reussis[i] ? m.map(v => Math.round(100 * v / reussis[i])).join('/') : '.').join(' '), '| en tout', [0, 1, 2].map(i => (100 * med.reduce((a, m) => a + m[i], 0) / Math.max(1, reussis.reduce((a, b) => a + b, 0))).toFixed(1)).join(' / '), '| à 2 900 et + :', par(hauts, reussis, v => Math.round(100 * v)), '| multiplicateur le plus haut, moyenne', (bilan.mult / essais.reduce((a, b) => a + b, 0)).toFixed(1), '\n   secondes           :', par(tps, essais, v => Math.round(v)), '\n   échecs', JSON.stringify(pannes), '| déblocages', (60 * bilan.debloques / bilan.t).toFixed(3), 'par minute');
  if (process.env.CAUSES) console.log('   touches', JSON.stringify(bilan.causes));
}
// Marteleurs : ils ne regardent pas l'écran. Pastille à cadence fixe ou au hasard, avec directions au hasard, tournantes, tenues ou absentes.
function marteleurs() {
  const F = { 'pastille seule': () => -1, 'direction au hasard': (s, i) => i % 3 ? null : Math.floor(alea() * 5) - 1, 'croix tournante': (s, i) => Math.floor(i / 2) % 4, 'va-et-vient': (s, i) => Math.floor(i / 5) % 2 ? 1 : 3, 'tenue au hasard': (s, i) => i % 12 ? null : Math.floor(alea() * 4) };
  for (const f in F) for (const cad of [0.12, 0.35, 0.9, 2, 3.5, 0]) { let r = 0, somme = 0, max = 0; const L = Math.max(100, K); for (let i = 0; i < L; i++) { const s = J.creer(J.plan(0), Math.floor(alea() * 1e9)); let nx = 0, u = 0, np = 0; while (!s.fini) { if (s.t >= nx) { const d = F[f](s, u++); if (d !== null) s.j.veut = d; nx = s.t + 0.12; } if (s.t >= np) { s.j.pose = true; np = s.t + (cad || 0.1 + alea() * 3); } J.unPas(s); s.evts.length = 0; } J.conclure(s); r += s.reussi; const v = J.score(s); somme += v; max = Math.max(max, v); } if (r / L > 0.02 || max > 950 || cad === 0) console.log('marteleur', f.padEnd(20), cad ? 'toutes les ' + cad + ' s' : 'au hasard', '| réussite', Math.round(100 * r / L), '% | score moyen', Math.round(somme / L), '| max', max); }
}
// La montée : ce que chaque salle demande et apporte. Pilote sans faute, puis une et deux petites erreurs provoquées (une surblouse perdue à 14 s, une autre à 34 s).
function montee() {
  const vide = () => ({ debloques: 0, t: 0, causes: [], mult: 0 }), med = L => { const M = L.slice().sort((a, b) => a - b); return M.length ? M[Math.floor(M.length / 2)] : NaN; };
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 10); n++) { const p = J.plan(n), c = 1 + n / 2, R = [[], [], []]; for (let i = 0; i < K; i++) for (const e of process.env.SANS ? [0] : [0, 1, 2]) { const r = niveau(n, PROFILS.expert, 0, vide(), false, [14, 34].slice(0, e)); if (r.reussi && r.touches === e) R[e].push(r); }
    const Y = Array.from({ length: K }, () => niveau(n, PROFILS.moyen, 0, vide())).filter(r => r.reussi), s = J.creer(p, 5), q = k => [...s.sol].filter(v => v === k).length, F = [[J.BIDON, 'bidons'], [J.GLACE, 'glace'], [J.CONVOYEUR, 'convoyeurs'], [J.LAMPE, 'veilleuses'], [J.NID, 'nids']].filter(f => q(f[0])).map(f => q(f[0]) + ' ' + f[1]); if (s.trappe.some(v => v >= 0)) F.push('passe-plats'); if (s.gel.some(Boolean)) F.push('gel'); if (s.canal.some(Boolean)) F.push('caniveaux'); if (p.T.nuit) F.push('nuit'); if (n > 3) F.push('choix'); if (n) F.push('gélules');
    console.log(`${n + 1} | but ${p.but} ${p.quoi} | ${F.join(', ') || 'pastille'} | vitesse ${p.vit.toFixed(2)} | moyen : objectif en ${Math.round(med(Y.map(r => r.tBut)))} s et ${med(Y.map(r => r.poses))} pastilles, partie ${Math.round(med(Y.map(r => r.t)))} s | tenue intacte ${R[0].length}/${K}, dont sans faute ${R[0].filter(r => r.parfait).length} : ${R.map(L => { const S = L.map(r => r.score / c); return Math.round(med(S)) + ' (or ' + Math.round(100 * S.filter(v => v >= 2250).length / S.length) + ' %)'; }).join(', une erreur ')} | plus haut ${Math.round(Math.max(...R[0].map(r => r.score / c)))}`); }
}
// Pour outils/arcade/equite.js : l'expert est inventé, à peine au-delà de l'adroit ; la graine du jeu et celle du joueur (sel) restent séparées. Réserve vide, sans élan.
const PROFILS_E = Object.assign({}, PROFILS, { expert: { reac: 0.13, faute: 0.014, soin: 1, chaine: 0.9, marge: 2, reste: 70 } });
module.exports = { equite: { PROFILS: PROFILS_E, jouer(P, n, graine, sel) { tire = hasard(sel); return niveau(n, P, 0, { debloques: 0, t: 0, causes: [] }, false, null, graine); } } };
if (require.main !== module) return;
if (QUI === 'montee') return montee();
if (QUI === 'marteleurs' || QUI === 'tous') marteleurs();
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
