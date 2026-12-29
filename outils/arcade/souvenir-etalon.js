// Tableau de suivi de la borne souvenir (tennis et minigolf, niveaux 1 à 10), par simulation, sans navigateur : le cœur du concours (jeux.js) avec les
// adversaires et les parcours de arcade/souvenir-jeux.js. Joueurs inventés (maladroit, moyen, adroit : ceux des étalons du concours), pas de vrais joueurs.
// Usage : node outils/arcade/souvenir-etalon.js tennis|minigolf [parties par profil] [niveaux 1,2..|tous] [sortie.json] ; minigolf-trous : trou par trou.
const path = require('path'), R = path.join(__dirname, '..', '..'); global.window = {}; require(R + '/arcade/souvenir-jeux.js'); global.PharmacoSouvenirJeux = window.PharmacoSouvenirJeux;
const J = require(R + '/jeux.js')._coeur, S = window.PharmacoSouvenirJeux, [, , quoi = 'tennis', kk, nn = 'tous', sortie] = process.argv, NIV = nn === 'tous' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : nn.split(',').map(x => x - 1), PROFILS = ['maladroit', 'moyen', 'adroit'];
let g = 7; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7; Math.random = alea;
const moy = L => L.reduce((a, x) => a + x, 0) / (L.length || 1), pc = x => Math.round(100 * x) + ' %', OUT = {};
const T = { adroit: { retard: 0.16, bruit: 8, main: 520, effet: 0.7, recentre: true }, moyen: { retard: 0.26, bruit: 17, main: 380, effet: 0.2, recentre: true }, maladroit: { retard: 0.36, bruit: 24, main: 300, effet: 0, recentre: false } };
function match(p, n) {
  const C = J.REGL_TENNIS, s = J.creerTennis(1 + Math.floor(alea() * 1e9)); let vu = null, quand = 0, but = 180;
  const A = n ? S.automate(n, C, () => [s.balle.x, s.balle.y], (M, compter) => { M.ax = s.ax; M.px = s.x; if (s.pour + s.contre !== M.pour + M.contre) compter(s.pour, s.contre); if (M.b && (!s.balle || s.balle.vy > 0)) M.b = null; }) : null, V0 = 300;
  while (!s.fini) {
    const b = s.balle;
    if (b && b.vy > 0) { if (vu !== b.vx) { vu = b.vx; quand = s.t + p.retard; but = null; } if (but === null && s.t >= quand) but = J.viseTennis(b, J.T_YJ - 14) + gauss() * p.bruit * Math.sqrt(b.vx * b.vx + b.vy * b.vy) / V0 - (s.ax < 180 ? 1 : -1) * p.effet * C.demi; } else { vu = null; if (p.recentre) but = 180; }
    if (but !== null) s.cible += Math.max(-p.main / 240, Math.min(p.main / 240, but - s.cible)); J.pasTennis(s, 1 / 240, 60);
  }
  if (A) { A.oter(); s.suivi = A.M.suivi; s.forme = A.M.forme; } return s;
}
// Le minigolfeur : il passe en revue directions et forces (et, si quelque chose bouge, le moment), juge chaque coup avec ses voisins, puis le joue avec son erreur de geste et de moment.
const G = { adroit: { reflexion: 2.2, pas: 6, angle: 1.6, dose: 0.06, moment: 0.1 }, moyen: { reflexion: 3.2, pas: 10, angle: 4, dose: 0.13, moment: 0.25 }, maladroit: { reflexion: 4.5, pas: 15, angle: 8, dose: 0.24, moment: 0.45 } }, FORCES = [0.2, 0.3, 0.4, 0.5, 0.62, 0.75, 0.88, 1];
// La carte des distances de l'étalon : celle du jeu, et un portail relie ses deux bouts.
const CARTES = new Map();
function chemin(p) { if (CARTES.has(p)) return CARTES.get(p); const q = p.q || {}, c = 8, nx = 45, ny = 60, D = new Float32Array(nx * ny).fill(1e9), sur = (x, y, e) => { if (x < 19 || x > 341 || y < 57 || y > 463) return 0; for (const [a, b, r] of q.flacons || p.flacons) if (Math.hypot(x - a, y - b) < r + 8) return 0; for (const [a, b, r] of p.bacs) if (Math.hypot(x - a, y - b) < r + 2) return 0; for (const [a, b, l, h] of p.blocs) if (x > a - 8 && x < a + l + 8 && y > b - 8 && y < b + h + 8) return 0; for (const [x1, y1, x2, y2] of q.murs || (p.q ? [] : p.murs)) { const ux = x2 - x1, uy = y2 - y1, k = Math.max(0, Math.min(1, ((x - x1) * ux + (y - y1) * uy) / (ux * ux + uy * uy))); if (Math.hypot(x - x1 - ux * k, y - y1 - uy * k) < 12) return 0; } return 1; };
  const L = Array.from({ length: nx * ny }, (_, k) => sur((k % nx + 0.5) * c, (Math.floor(k / nx) + 0.5) * c)), F = [Math.floor(p.t[1] / c) * nx + Math.floor(p.t[0] / c)]; D[F[0]] = 0; const P = {}; for (const o of q.portails || []) { const a = Math.floor(o[1] / c) * nx + Math.floor(o[0] / c), b = Math.floor(o[3] / c) * nx + Math.floor(o[2] / c); P[a] = b; P[b] = a; }
  for (let i = 0; i < F.length; i++) { const k = F[i], d = D[k], x = k % nx, y = (k - x) / nx, va = (u, v) => { if (v < D[u] - 0.01) { D[u] = v; F.push(u); } }; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) if ((a || e) && x + a >= 0 && x + a < nx && y + e >= 0 && y + e < ny && L[k + a + e * nx]) va(k + a + e * nx, d + c * (a && e ? 1.414 : 1)); if (P[k] !== undefined) va(P[k], d + 4); }
  const f = (x, y) => D[Math.max(0, Math.min(ny - 1, Math.floor(y / c))) * nx + Math.max(0, Math.min(nx - 1, Math.floor(x / c)))]; CARTES.set(p, f); return f; }
const bouge = p => p.barre || p.q && (p.q.glisse || p.q.tours || p.q.portes || p.q.ronde || p.q.souffle), memo = new Map();
function apres(E, s, vx, vy, att) { const c = Object.assign({}, s, { b: Object.assign({}, s.b), carte: s.carte.slice(), acc: 0, fini: false }); c.t += att || 0; if (E) E.s = c; J.tirerMinigolf(c, vx, vy, 1e9); const t0 = c.t; while ((c.b.vx || c.b.vy) && c.t < t0 + 7 && c.n === s.n) J.pasMinigolf(c, 1 / 120 + 1e-9, 1e9); if (E) E.s = s; return { x: c.b.x, y: c.b.y, dedans: c.dedans, bac: c.penalites > s.penalites }; }
// Trou où rien ne bouge : le meilleur coup, gardé en mémoire. Sinon, les douze meilleures lignes du trou à l'arrêt, chacune essayée à six moments.
function choisir(E, s, pas) {
  const d = chemin(s.plan), v0 = J.REGL_MINIGOLF.vmax, n = Math.round(360 / pas), mobile = bouge(s.plan), nf = FORCES.length, vaut = r => (r.dedans ? -80 : r.bac ? Math.min(900, d(s.b.x, s.b.y)) + 80 : Math.min(1200, d(r.x, r.y))), va = (i, j, att) => { const a = i * pas * Math.PI / 180, f = FORCES[j] * v0; return vaut(apres(E, s, Math.sin(a) * f, -Math.cos(a) * f, att)); };
  const cle = [s.plan.nom, pas, Math.round(s.b.x / 3), Math.round(s.b.y / 3)].join('/'); let L = memo.get(cle);
  if (!L) { if (E) E.fixe = true; const B = s.plan.barre; if (B) s.plan.barre = null; const N = []; for (let i = 0; i < n; i++) for (let j = 0; j < nf; j++) N.push(va(i, j, 0)); if (E) E.fixe = false; if (B) s.plan.barre = B; L = N.map((v, k) => [(2 * v + N[(k + nf) % N.length] + N[(k - nf + N.length) % N.length]) / 4, Math.floor(k / nf), k % nf, 0]).sort((a, b) => a[0] - b[0]).slice(0, 12); memo.set(cle, L); }
  let m = L[0]; if (mobile) { m = null; for (const att of [0, 0.6, 1.2, 1.9, 2.6, 3.4]) for (const [, i, j] of L) { const v = (2 * va(i, j, att) + va((i + 1) % n, j, att) + va((i + n - 1) % n, j, att)) / 4; if (!m || v < m[0] - 4) m = [v, i, j, att]; } }
  return { a: m[1] * pas * Math.PI / 180, f: FORCES[m[2]] * v0, att: m[3] };
}
function partie(p, n, E, duree) {
  const s = J.creerMinigolf(); if (E) E.s = s; let pret = null, coup = null; s.temps = []; let t0 = 0, vus = 0;
  while (!s.fini) {
    if (J.pretMinigolf(s, duree)) { if (pret === null) pret = s.t + p.reflexion * (0.8 + 0.4 * alea()); if (!coup && s.t >= pret) { const c = choisir(E, s, p.pas), a = c.a + gauss() * p.angle * Math.PI / 180, f = c.f * (1 + gauss() * p.dose); coup = { t: s.t + (c.att || 0) + (bouge(s.plan) ? Math.abs(gauss()) * p.moment : 0), x: Math.sin(a) * f, y: -Math.cos(a) * f }; } if (coup && s.t >= coup.t) { J.tirerMinigolf(s, coup.x, coup.y, duree); pret = coup = null; } }
    J.pasMinigolf(s, 1 / 120 + 1e-9, duree); if (s.carte.length > vus) { vus = s.carte.length; s.temps.push(s.t - t0); t0 = s.t; } if (!(s.b.x > 18.9 && s.b.x < 341.1 && s.b.y > 56.9 && s.b.y < 463.1)) throw Error('sorti du green : ' + s.plan.nom);
  } return s;
}
if (quoi === 'tennis') {
  console.log('Tennis, 60 s. Points gagnés (médiane) ; et le suivi de l\'automate face au joueur moyen.\nniv  ' + PROFILS.map(x => x.padEnd(10)).join('') + 'balles renvoyées  écart moyen  fautes voulues  échange moyen  forme finale (mal., moy., adr.)');
  for (const n of NIV) { const L = {}; for (const p of PROFILS) L[p] = Array.from({ length: +kk || 200 }, () => match(T[p], n)); OUT[n] = Object.fromEntries(PROFILS.map(p => [p, L[p].map(s => s.pour)])); const med = L => L.slice().sort((a, b) => a - b)[L.length >> 1], m = L.moyen, su = n ? k => moy(m.map(s => s.suivi[k])) : () => 0;
    console.log(String(n + 1).padEnd(5) + PROFILS.map(p => (med(L[p].map(s => s.pour)) + ' / ' + med(L[p].map(s => s.contre))).padEnd(10)).join('') + (n ? pc(su('touches') / su('coups')).padEnd(18) + (su('ecart') / su('coups')).toFixed(0).padEnd(13) + pc(su('fautes') / su('coups')).padEnd(16) : ''.padEnd(47)) + moy(m.map(s => s.renvois / Math.max(1, s.pour + s.contre))).toFixed(1).padEnd(15) + (n ? PROFILS.map(p => moy(L[p].map(s => s.forme)).toFixed(1)).join(', ') : '')); }
} else {
  const K = +kk || 12, C = J.REGL_MINIGOLF; for (const n of NIV) { const M = n ? S.parcours(n, C, J) : null, L = {}; try { for (const p of PROFILS) L[p] = Array.from({ length: K }, () => partie(G[p], n, M && M.E, quoi === 'minigolf-trous' ? 900 : 150)); } finally { if (M) M.oter(); }
    OUT[n] = Object.fromEntries(PROFILS.map(p => [p, L[p].map(s => s.points)])); const q = L.adroit[0]; console.log('niveau ' + (n + 1) + ' : points ' + PROFILS.map(p => p + ' ' + Math.round(moy(L[p].map(s => s.points))) + ' (' + moy(L[p].map(s => s.trous)).toFixed(1) + ' trous, ' + Math.round(moy(L[p].map(s => s.t))) + ' s)').join(', '));
    if (quoi === 'minigolf-trous') for (let i = 0; i < 5; i++) console.log('   ' + ((n ? S.PARCOURS[n - 1].trous : J.MG_PLANS)[i].nom + ' (par ' + (n ? S.PARCOURS[n - 1].trous : J.MG_PLANS)[i].par + ')').padEnd(40) + PROFILS.map(p => { const c = L[p].map(s => s.carte[i]).filter(x => x), t = L[p].map(s => s.temps[i]).filter(x => x); return p + ' ' + moy(c).toFixed(1) + ' coups' + (p === 'adroit' ? ', en un ' + pc(c.filter(x => x === 1).length / K) : '') + ', ' + Math.round(moy(t)) + ' s'; }).join(' | ')); }
}
if (sortie) require('fs').writeFileSync(sortie, JSON.stringify(OUT));
