// Étalon du serpent d'Hygie (salle d'arcade) : des joueurs simulés (maladroit, moyen, adroit) et des tricheurs enchaînent les niveaux jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : temps de réaction, rythme des décisions, erreur de direction, distractions, vue à l'avance.
// Le « virtuose » (sans erreur) prouve qu'un passage existe toujours. Chaque profil tourne dans son propre processus, en parallèle.
// Usage : node outils/arcade/serpent-etalon.js [parties, 100 par défaut] [profil, ou tous, ou table, ou montee] [niveau seul]
const socle = globalThis.PharmacoSocle; delete globalThis.PharmacoSocle;       // equite.js en pose un : sans socle, le jeu n'exporte que son cœur
const path = require('path'), J = require(process.env.COEUR || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'serpent.js')); 
// La graine de chaque niveau vient de la formule du socle, relue dans arcade/socle.js : les joueurs simulés reçoivent le tirage du vrai jeu.
globalThis.PharmacoSocle = socle || { W: 360, graineNiveau: Function(require('fs').readFileSync(path.join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')() };
const K = +(process.argv[2] || 100), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
let alea = J.mulberry(+(process.env.GRAINE || 11)); const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73, hyp = Math.hypot;
// lire : temps entre deux gestes ; vu : retard ; err : erreur de cap (radians) ; ecart : distractions par seconde ; vue : secondes regardées en avant ; large : marge prise autour d'une cible à encercler ; filet : part des occasions tentées.
const PROFILS = {
  maladroit: { lire: 0.33, vu: 0.2, err: 0.28, ecart: 0.12, vue: 0.5, large: 17, filet: 0, bond: 0, or: 0.3, n: 7 },
  moyen: { lire: 0.28, vu: 0.17, err: 0.23, ecart: 0.1, vue: 0.58, large: 12, filet: 0.25, bond: 0.4, or: 0.6, n: 9 },
  adroit: { lire: 0.15, vu: 0.09, err: 0.1, ecart: 0.025, vue: 0.85, large: 6, filet: 0.7, bond: 0.8, or: 1, n: 11 },
  virtuose: { lire: 0.08, vu: 0.02, err: 0.02, ecart: 0, vue: 1.1, large: 5, filet: 0.7, bond: 1, or: 1, n: 13 },
};
PROFILS.expert = { lire: 0.13, vu: 0.075, err: 0.08, ecart: 0.018, vue: 0.9, large: 6, filet: 0.7, bond: 0.85, or: 1, n: 11 };
const TRICHE = ['immobile', 'marteleur', 'hasard', 'toupie'];
// Autour de (X, Y), à R unités : le point suivant de la ronde, dans le sens g (1 : aiguilles d'une montre à l'écran).
function ronde(q, X, Y, R, g) { const a = Math.atan2(q.y - Y, q.x - X) + g * Math.min(1.1, 34 / R + 0.28); return [X + Math.cos(a) * R, Y + Math.sin(a) * R]; }
const sensDe = (q, X, Y) => { const e = J.enlace(q, X, Y); if (Math.abs(e) > 0.9) return Math.sign(e); return Math.cos(q.m) * (Y - q.y) - Math.sin(q.m) * (X - q.x) < 0 ? 1 : -1; };
function but(s, m, P) {                                                       // où va-t-on maintenant ?
  const q = s.q, p = s.p; if (q.n) { const b = q.pont, c = Math.cos(q.m) > 0 ? 1 : -1; return [b.x + c * (b.l / 2 + 34), b.y]; }
  const vers = (x, y, tour) => { if (p.salles && (y < p.salles) !== (q.y < p.salles)) { let t = null, d = 1e9; for (const o of p.trous) if ((o[1] < p.salles) === (q.y < p.salles) && o !== q.trou) { const e = hyp(o[0] - q.x, o[1] - q.y); if (e < d) { d = e; t = o; } } return t ? [t[0], t[1]] : [165, q.y < p.salles ? 110 : 480]; } return [x, y]; };
  const autour = (o, g) => { if (m.o !== o || s.t - m.vuA > 1) m.depuis = s.t; m.vuA = s.t; const R = o.r + 12 + P.large * Math.max(0, 1 - (s.t - m.depuis) / 9), d = hyp(q.x - o.x, q.y - o.y), S = g || (m.g && m.o === o ? m.g : sensDe(q, o.x, o.y)); m.o = o; m.g = S; const v = vers(o.x, o.y); if (v[0] !== o.x || v[1] !== o.y) return v; if (d > R + 70) return ronde(q, o.x, o.y, R, S); return ronde(q, o.x, o.y, R, S); };
  if (p.genre === 'enseigne') {
    const A = s.A; let lg = 0; for (let i = 1; i < A.length; i++) lg += hyp(A[i].x - A[i - 1].x, A[i].y - A[i - 1].y); if (q.L < lg * 0.92 && s.F.length) { const f = s.F.slice().sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0]; return [f.x, f.y]; }
    if (m.fig !== s.fig) { m.fig = s.fig; const d0 = hyp(q.x - A[0].x, q.y - A[0].y), d1 = hyp(q.x - A[A.length - 1].x, q.y - A[A.length - 1].y); m.dir = d0 <= d1 ? 1 : -1; m.i = m.dir > 0 ? 0 : A.length - 1; }
    for (let k = 0; k < A.length && (A[m.i].on || hyp(q.x - A[m.i].x, q.y - A[m.i].y) < 16); k++) { m.i += m.dir; if (m.i < 0 || m.i >= A.length) { m.dir = p.figures[s.fig] === 'anneau' ? m.dir : -m.dir; m.i = m.dir > 0 ? 0 : A.length - 1; } }
    const a = A[m.i]; return [a.x, a.y];
  }
  const F = s.F.filter(f => f.t > P.vu), assez = q.L * 0.97 >= J.FERME * (s.coupe.r + 13 + 0.7 * P.large);
  if (J.eveille(s) && assez) return autour(s.coupe, p.genre === 'finale' ? s.sens : 0);
  if (p.genre === 'encercler') { let o = null, d = 1e9; for (const f of s.plantes) if (!f.fait) { const e = hyp(f.x - q.x, f.y - q.y) - (m.o === f ? 150 : 0); if (e < d) { d = e; o = f; } } if (o && q.L > J.FERME * (26 + 0.5 * P.large)) return autour(o); }
  if (p.genre === 'ordre' && !s.quota) { const f = F.find(f => f.num === s.suivant); if (f) return vers(f.x, f.y); }
  if (P.filet && !p.cavale && p.genre !== 'ordre' && q.L > 230 && F.length > 1) { if (m.filet && F.includes(m.filet[0]) && F.includes(m.filet[1]) && s.t < m.filetT) return autour(m.filet[2]); if (!(m.essai > s.t)) { m.essai = s.t + 1.5; for (const f of F) for (const g of F) if (f !== g && !f.n && !g.n && hyp(f.x - g.x, f.y - g.y) < 82 && alea() < P.filet) { const o = { x: (f.x + g.x) / 2, y: (f.y + g.y) / 2, r: hyp(f.x - g.x, f.y - g.y) / 2 + 6 }; if (o.x > o.r + 36 && o.x < J.LX - o.r - 36 && o.y > o.r + 36 && o.y < J.LY - o.r - 36) { m.filet = [f, g, o]; m.filetT = s.t + 6; return autour(o); } } } }
  let f = null, d = 1e9; for (const g of F) { if (g.or && !(P.or > (g.h || (g.h = alea())))) continue; const autre = p.salles && (g.y < p.salles) !== (q.y < p.salles), e = hyp(g.x - q.x, g.y - q.y) + (autre ? 260 : 0) + 30 * Math.abs(J.angle(Math.atan2(g.y - q.y, g.x - q.x) - q.m)) - (g === m.f ? 40 : 0) - (g.or ? 60 : 0); if (e < d) { d = e; f = g; } } m.f = f;
  if (!f) return [165 + 70 * Math.cos(s.t), 380]; if (f.n) { const b = p.ponts.find(b => Math.abs(b.y - f.y) < 9), c = q.x < b.x ? -1 : 1, X = b.x + c * (b.l / 2 + 26); return Math.abs(q.y - b.y) < 17 && Math.abs(q.x - X) < 30 && Math.cos(q.m) * -c > -0.2 ? [b.x, b.y] : [X, b.y]; }
  return vers(f.x, f.y);
}
// fautes : à ces nombres de réussites, il file tout droit dans un mur (une erreur provoquée, pour « montee »).
function niveau(n, P, mem, triche, bilan, graine, fautes) {
  const s = J.creer(J.plan(n), graine || (process.env.HASARD ? Math.floor(alea() * 1e9) : undefined), mem), q = s.q, m = {}; let lu = 0.2 + alea() * 0.4, file = []; s.parti = true;
  let av = 0; while (!s.fini && s.t < 400) { av = s.reussi ? av : s.pts;
    if (triche) { if (triche === 'marteleur') { if (s.t > lu) { lu += 0.11; J.orienter(s, Math.floor(s.t / 0.44) % 4 * Math.PI / 2 - Math.PI / 2); J.bondir(s); } } else if (triche === 'hasard') { if (s.t > lu) { lu += 0.15 + 0.5 * alea(); J.orienter(s, alea() * 6.283 - Math.PI); if (alea() < 0.15) J.bondir(s); } } else if (triche === 'toupie') J.orienter(s, J.angle(s.t * (m.w = m.w || (alea() < 0.5 ? -1 : 1) * (0.6 + 2.4 * alea())))); J.unPas(s); s.evts.length = 0; continue; }
    if (fautes && s.chocs < fautes.length && s.st.flacons + (s.plantes ? s.fait : 0) + (s.fig || 0) >= fautes[s.chocs] && q.repit <= 0 && !q.n) { J.orienter(s, q.m); J.unPas(s); s.evts.length = 0; file = []; continue; }
    if (s.t >= lu) {
      lu = s.t + P.lire * (0.7 + 0.6 * alea()); if (alea() < P.ecart * P.lire) lu += 0.5 + 0.6 * alea();
      let b = but(s, m, P); if (m.cible && hyp(b[0] - m.cible[0], b[1] - m.cible[1]) < 12) { if (s.t - m.cibleT > 3.5) { m.ailleurs = s.t + 0.9; m.cibleT = s.t + 0.9; m.la = [60 + 210 * alea(), 80 + 430 * alea()]; } } else { m.cible = b; m.cibleT = s.t; } if (m.ailleurs > s.t) b = m.la;   // tourner autour d'une cible sans l'attraper lasse : on prend du champ
      const a = J.flairer(s, q, b[0], b[1], { vue: P.vue, n: P.n }), sur = 1 + 0.6 * (s.p.nuit ? 0.5 : 0); file.push([s.t + P.vu * (0.7 + 0.6 * alea()), J.angle(a + gauss() * P.err * sur), q.piege && alea() < P.bond]);
    }
    while (file.length && s.t >= file[0][0]) { const f = file.shift(); J.orienter(s, f[1]); if (f[2] && !q.n) J.bondir(s); }
    J.unPas(s); for (const e of s.evts) if (bilan && e.k === 'choc') { bilan.chocs++; const c = (n + 1) + ' ' + e.v; bilan.par[c] = (bilan.par[c] || 0) + 1; } s.evts.length = 0; if (!isFinite(q.x + q.y + q.m)) throw Error('serpent perdu dans les calculs');
  }
  return { reussi: s.reussi, score: J.score(s), t: s.t, panne: s.panne, av: J.avance(s), chocs: s.chocs, st: s.st, reste: s.reste, L: q.L / 8, style: s.style, pts: s.pts, avant: av / s.p.coef, primes: s.primes };
}
const moyenne = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0;
function profil(nom) {
  const P = PROFILS[nom], NB = 16, E = Array.from({ length: NB }, () => []), arret = Array(NB).fill(0), pannes = {}, bilan = { chocs: 0, par: {} }; let dur = 0, total = 0;
  for (let i = 0; i < K; i++) { let n = Math.max(0, SEUL); const mem = {}; for (; n < 40; n++) { const r = niveau(n, P, mem, null, bilan); dur += r.t + 5; total += r.score; if (n < NB) E[n].push(r); if (!r.reussi) { const c = (n + 1) + ' ' + r.panne; pannes[c] = (pannes[c] || 0) + 1; } if (!r.reussi || SEUL >= 0) break; } arret[Math.min(NB - 1, n)]++; }
  const att = k => Math.round(100 * moyenne(arret.map((v, i) => i >= k - 1 ? v : 0)) * NB / K), l = f => E.map((r, i) => r.length ? f(r, i) : '.').join(' ');
  console.log(nom, `| partie ${(dur / K / 60).toFixed(1)} min | score ${Math.round(total / K)} | atteint le 3 : ${att(3)} %, le 5 : ${att(5)} %, le 8 : ${att(8)} %, le 10 : ${att(10)} %`, '\n   réussite (%)    :', l(r => Math.round(100 * moyenne(r.map(x => +x.reussi)))), '\n   score / échelle :', l((r, i) => Math.round(moyenne(r.filter(x => x.reussi).map(x => x.score)) / (1 + i / 2))), '\n   secondes        :', l(r => Math.round(moyenne(r.map(x => x.t)))), process.env.DETAIL ? '\n' + JSON.stringify(pannes) + '\n' + JSON.stringify(bilan.par) : '');
}
const pc = (G, v, n) => G.length ? Math.round(100 * G.filter(r => r.score / (1 + n / 2) >= v).length / G.length) : 0;
function table(nom) { // chaque niveau joué à part, quel que soit le précédent
  const L = []; for (let n = 0; n < +(process.env.JUSQU || 22); n++) { const b = { chocs: 0, par: {} }, R = Array.from({ length: K }, () => niveau(n, PROFILS[nom], {}, null, b)), G = R.filter(r => r.reussi), q = {}; R.forEach(r => { if (r.panne) q[r.panne] = (q[r.panne] || 0) + 1; }); L.push(`${String(n + 1).padStart(2)} ${nom.padEnd(9)} ${String(Math.round(100 * G.length / K)).padStart(3)} %, score ${G.length ? Math.round(moyenne(G.map(r => r.score)) / (1 + n / 2)) : '.'}, ${Math.round(moyenne(R.map(r => r.t)))} s, avancée ${Math.round(100 * moyenne(R.map(r => r.av)))} %, chocs ${(b.chocs / K).toFixed(1)} ${JSON.stringify(Object.fromEntries(Object.entries(b.par).map(([k, v]) => [k.replace(/^\d+ /, ''), +(v / K).toFixed(1)])))}, reste ${Math.round(moyenne(G.map(r => r.reste)))} s, filets ${moyenne(R.map(r => r.st.filets)).toFixed(1)}, frôlés ${moyenne(R.map(r => r.st.froles)).toFixed(1)}, or ${pc(G, 2250, n)} platine ${pc(G, 2450, n)} %, échecs ${JSON.stringify(q)}`); } return L;
}
function triche(tr) { const L = [0, 1, 2, 3].map(n => { const R = Array.from({ length: K * 3 }, () => niveau(n, null, {}, tr)), T = R.map(r => r.score).sort((x, y) => x - y); return `${(100 * R.filter(r => r.reussi).length / R.length).toFixed(1)} % (max ${T[T.length - 1]}, moyen ${Math.round(moyenne(T))})`; }); console.log('triche', tr.padEnd(10), '| niveaux 1 à 4 :', L.join(', ')); }
// Pour outils/arcade/equite.js : cet expert-ci est inventé (l'expert de la table, lui, ne se trompe jamais), à peine au-delà de l'adroit ; la graine du jeu et celle du joueur (sel) restent séparées. Réserve vide, sans élan.
// La montée : ce que chaque niveau demande et apporte. Pilote sans faute (« virtuose »), puis le même avec un et deux chocs provoqués ; médianes ramenées au niveau 1.
function montee() {
  const med = L => L.slice().sort((a, b) => a - b)[Math.floor(L.length / 2)], pc = (L, v) => Math.round(100 * L.filter(x => x >= v).length / L.length) + ' %';
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : J.DESSINES.length); n++) {
    const p = J.plan(n), R = [[], [], []]; for (let i = 0; i < K; i++) for (const e of [0, 1, 2]) { const x = niveau(n, PROFILS.virtuose, {}, null, null, 0, (p.but < 11 ? [2, 4] : [3, 6]).slice(0, e)); if (x.reussi && (e || !x.chocs || process.env.TOUT)) R[e].push(x); }
    const S = R.map(L => L.map(x => x.score / p.coef)), A = R[0], dit = i => S[i].length ? Math.round(med(S[i])) + ' (or ' + pc(S[i], 2250) + ', platine ' + pc(S[i], 2450) + ')' : 'aucun';
    console.log(`${n + 1} | ${p.titre} | ${p.but} ${{ enseigne: 'dessins', encercler: 'plantes', finale: 'tours de ' + p.parTour + ' flacons' }[p.genre] || 'flacons'}, ${p.genre === 'finale' ? p.but : p.genre === 'enseigne' ? 0 : p.actes} coupe(s) | ${p.temps} s données | sans choc ${A.length}/${K}` + (A.length ? `, ${Math.round(med(A.map(x => x.t)))} s, reste ${Math.round(med(A.map(x => x.reste)))} s, gestes ${Math.round(med(A.map(x => x.style)))}, avant l'objectif ${Math.round(med(A.map(x => x.avant || 0)))}` : '') + ` : ${dit(0)} | un choc ${dit(1)} | deux ${dit(2)} | au mieux ${Math.round(Math.max(0, ...S[0]))}`);
  }
}
const PROFILS_E = PROFILS;
module.exports = { niveau, PROFILS, but, ronde, sensDe, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(P, n, graine, sel) { alea = J.mulberry(sel); return niveau(n, P, {}, null, null, graine); } } };
if (require.main === module) {
  const { fork } = require('child_process'), lancer = (...a) => new Promise(r => { let t = ''; const c = fork(__filename, [K, ...a], { silent: true }); c.stdout.on('data', d => t += d); c.stderr.on('data', d => t += d); c.on('close', () => r(t)); });
  (async () => {
    if (QUI === 'tous') (await Promise.all([...['maladroit', 'moyen', 'adroit'], ...TRICHE].map(q => lancer(q)))).forEach(t => process.stdout.write(t));
    else if (QUI === 'table') (await Promise.all(Object.keys(PROFILS).map(q => lancer('t-' + q)))).join('').split('\n').filter(Boolean).sort((a, b) => parseInt(a) - parseInt(b)).forEach(l => console.log(l));
    else if (QUI === 'montee') montee(); else if (/^t-/.test(QUI)) table(QUI.slice(2)).forEach(l => console.log(l)); else if (TRICHE.includes(QUI)) triche(QUI); else profil(QUI);
  })();
}
