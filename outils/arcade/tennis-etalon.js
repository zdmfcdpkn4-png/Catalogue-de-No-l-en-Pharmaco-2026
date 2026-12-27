// Étalon du tournoi de paillasse : des joueurs simulés disputent des milliers de niveaux avec les gestes du jeu (glisser, tenir puis lever ; au service, poser, viser,
// lever). Ce sont des simulations, pas des mesures sur de vrais joueurs. Un processus par profil, trois à la fois.
// Usage : node outils/arcade/tennis-etalon.js [profils|tous] [parties par niveau : 100] [niveaux, dès 1 : 1,2,3]
//         node outils/arcade/tennis-etalon.js triche [parties]      marteleurs, immobile et « toujours au centre » au niveau 1
//         node outils/arcade/tennis-etalon.js egalite [parties]     même parcours pour tous ; un joueur moyen qui progresse marque plus
//         node outils/arcade/tennis-etalon.js montee [parties] [niveaux]   manches, durée, joueur sans faute (puis une et deux balles manquées), médailles ; gains faux ou muets
//         node outils/arcade/tennis-etalon.js partie [parties]      la partie entière d'un joueur, du niveau 1 à sa première défaite
//         node outils/arcade/tennis-etalon.js blocage [parties]     gestes au hasard sur vingt-quatre niveaux : tout finit, rien ne se bloque
const path = require('path'), R = path.join(__dirname, '..', '..'); globalThis.window = globalThis; if (!globalThis.PharmacoSocle) require(path.join(R, 'arcade/socle.js')); require(process.env.TENNIS || path.join(R, 'arcade/jeux/tennis.js'));
const C = PharmacoArcadeNiveaux.tennis._coeur, PAS = 1 / 120, H = Math.random, gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += H(); return (a - 3) / 0.707; };
if (process.env.DUR) Object.assign(C.DUR, JSON.parse(process.env.DUR));
// rt : temps de réaction (s) ; mou : fois où il court mal ; rate : fois où il ne joue pas ; st, biais : précision et retard du lever (s réelles) ; vise : dispersion du viseur (m) ;
// choix : part des frappes où il cherche le trou ; var : goût du coup différent ; eff : part des frappes à effet ; sait : part de ces effets choisis d'après l'adversaire et le sol.
// EFFET=0, 1 ou -1 dans l'environnement : toujours à plat, toujours lifté, toujours coupé ; 2 : l'effet que l'adversaire craint, mêlé de coups à plat ; 3 : l'autre effet, de même.
const PROFILS = {
  maladroit: { rt: 0.42, mou: 0.1, rate: 0.05, st: 0.16, biais: 0.06, vise: 1.3, choix: 0.2, var: 0.2, dir: 0.35, eff: 0.1, sait: 0.2 },
  moyen: { rt: 0.32, mou: 0.035, rate: 0.022, st: 0.105, biais: 0.035, vise: 0.8, choix: 0.55, var: 0.4, dir: 0.2, eff: 0.3, sait: 0.5 },
  adroit: { rt: 0.24, mou: 0.005, rate: 0.005, st: 0.055, biais: 0.012, vise: 0.38, choix: 0.9, var: 0.8, dir: 0.1, eff: 0.55, sait: 0.85 },
  expert: { rt: 0.2, mou: 0, rate: 0, st: 0.03, biais: 0.003, vise: 0.2, choix: 1, var: 0.9, dir: 0.06, eff: 0.6, sait: 0.95 },
};
// Le joueur sans faute : il court juste, lève à l'instant juste, vise juste, et choisit bien.
const PILOTE = { rt: 0.18, mou: 0, rate: 0, st: 0.004, biais: 0, vise: 0.02, choix: 1, var: 1, dir: 0, eff: 0.6, sait: 1 };
// RETARD=40 ou 80 dans l'environnement : retard du toucher, en millisecondes, que le joueur simulé ne compense pas ; le jeu en rend 40 au doigt (s.lag).
const RETARD = (+process.env.RETARD || 0) / 1000, LAG = process.env.RETARD === undefined ? 0 : 0.04, FORCE = process.env.EFFET === undefined ? null : +process.env.EFFET;
// L'effet que choisit le joueur simulé : celui de l'épreuve, sinon celui que l'adversaire craint, sinon au hasard ; jamais plus de deux fois de suite s'il sait.
function effet(s, p, q) { const e = s.ep && s.ep.type; if (e === 'casse') return q && q.rang !== undefined && H() < p.sait + 0.35 ? q.rang : 0; if (e && e !== 'survie') return 0; if (FORCE !== null) { const c = s.O[0].qui.craint || 1; return FORCE < 2 ? FORCE : H() < 0.55 && !(s.effN > 1) ? FORCE === 2 ? c : -c : 0; } if (H() > p.eff) return 0; const sait = H() < p.sait, c = s.O[0].qui.craint || (H() < 0.5 ? 1 : -1); return sait ? s.effN > 1 && s.effD === c ? -c : c : H() < 0.5 ? 1 : -1; }
// La cible qu'il vise : la mieux payée s'il cherche le bord, sinon la plus grosse ; q garde son choix pour la balle.
function cible(s, p) { const Z = s.ep && s.ep.zones; if (!Z || !Z.length) return null; const cle = s.balles + '/' + s.ep.tirs + '/' + s.manche; if (s.zC !== cle) { s.zC = cle; s.zK = H() < p.choix ? 0 : Z.length - 1; } return Z[s.zK]; }
// Un joueur simulé : rend une fonction à appeler après chaque pas du jeu (ou à chaque image), qui fait ses gestes. dt : le temps écoulé depuis l'appel précédent.
// voulu(s, balle) : impose l'endroit visé, s'il est donné.
function creerJoueur(s, p, centre, voulu) {
  let N = -1, q = null, avant = s.tr; return () => { const dt = s.tr - avant; avant = s.tr; const T = s.T, vers = (B, v) => { const dx = B[0] - s.mire.x, dz = B[1] - s.mire.z, d = Math.hypot(dx, dz); if (d > 0.03) { const k = Math.min(1, v * dt / d); C.glisser(s, dx * k, dz * k); } };
    if (s.ph === 'sert') { if (!q || q.sert !== s.balles + '/' + s.essai + '/' + (s.ep ? s.ep.tirs : 0) + '/' + s.manche) q = { sert: s.balles + '/' + s.essai + '/' + (s.ep ? s.ep.tirs : 0) + '/' + s.manche, t: s.tr + p.rt + 0.25 * H(), dt: p.biais + RETARD + gauss() * p.st, but: null, lev: null }; if (s.tr < q.t) return; if (!s.tenu) { if (!s.lance) C.poser(s, 0); return; } const c = C.carre(s), zo = cible(s, p); if (!q.but) { q.t1 = s.tr; q.but = zo ? [zo.x + gauss() * p.vise * 0.4, zo.z + gauss() * p.vise * 0.4] : [c * (H() < 0.5 ? 0.6 : 3.4) + gauss() * p.vise * 0.4, 5.6 + gauss() * p.vise * 0.35]; } if (s.tr > q.t1 + 0.1) vers(q.but, 9); const e = C.ecartS(s); if (q.lev === null && e >= 0) q.lev = s.tr + q.dt; if (q.lev !== null && s.tr >= q.lev || q.dt < 0 && e > -0.3 && -e <= -q.dt) C.lever(s, zo ? 0 : effet(s, p, q)); return; }
    if (s.ph !== 'vient' || !s.pr || !s.pr.S) return;
    if (s.v.n !== N) { N = s.v.n; q = { t: s.tr + p.rt * (0.8 + 0.5 * H()), rate: H() < p.rate, mou: H() < p.mou, lev: null, but: null, k: 0 }; if (s.tenu) C.lever(s); } if (q.rate || q.fait || s.tr < q.t) return; if (!s.tenu) C.poser(s, s.part ? (s.pr.S.x < 0 ? -1 : 1) : 0);
    if (!s.vise) { if (!q.mou) { const S = s.pr.S, k = Math.min(1, (s.tr - q.t) / 0.24 + 0.08) - q.k; if (k > 0) { q.k += k; C.glisser(s, (S.x - s.org.x) * k * (1 + gauss() * p.dir), (S.z - s.org.z) * k * (1 + gauss() * p.dir)); } } return; }
    if (!q.but) {
      const c = C.prise(s), zo = cible(s, p); let x, z; if (voulu) [x, z] = voulu(s, c); else if (centre) { x = 0; z = 8.5; } else if (zo) { x = zo.x; z = zo.z; } else if (s.ep && s.ep.type === 'casse') { const L = s.etag.L.filter(f => f.ok), f = H() < p.choix ? L.sort((a, b) => b.or - a.or)[0] : L[Math.floor(H() * L.length)] || { x: 0, y: 1 }; const h = f.y / (s.etag.L[s.etag.L.length - 1].y); z = h > 0.9 ? 8.6 : h > 0.2 ? 8.6 : 9.4; q.rang = h > 0.9 ? 1 : h < 0.2 ? -1 : 0; const k = (C.ZF - z) / (z - c.z); x = (f.x + s.etag.x + c.x * k) / (1 + k); } else { const L = [], k = H() < p.choix ? 12 : 1; for (let i = 0; i < k; i++) { const X = (H() * 2 - 1) * (T.larg - 0.6), Z = H() < 0.22 ? 2.2 + H() : 6.5 + H() * 4.6, g = C.genre(s, c, Z); L.push([Math.min(...s.O.map(o => Math.hypot(o.x - X, (o.z - Z) * (Z < 4 ? 0.5 : 0.35)))) * (g === 'smash' ? 1.4 : 1) + (g === 'lob' ? 1.2 : 0) + (s.dernier && (s.dernier.type !== g || s.dernier.x * X < -1) ? p.var : 0), X, Z]); } L.sort((a, b) => b[0] - a[0]); [, x, z] = L[0]; }
      if (s.ep && s.ep.type === 'lance' && s.finX !== undefined && !centre && H() < p.var) x = (s.finX > 0 ? -1 : 1) * Math.max(1.6, Math.abs(x)); q.but = [x + gauss() * p.vise * 0.5, z + gauss() * p.vise * 0.6]; q.t1 = s.tr; q.dt = p.biais + RETARD + gauss() * p.st;
    }
    if (s.tr > q.t1 + 0.1) vers(q.but, 11); const e = C.ecartS(s); if (q.lev === null && e >= 0) q.lev = s.tr + q.dt; if (q.lev !== null && s.tr >= q.lev || q.dt < 0 && e > -0.3 && -e <= -q.dt) { C.lever(s, effet(s, p, q)); q.fait = 1; }
  };
}
// fautes : rangs des balles (épreuve) ou des points (match) que le joueur laisse passer. Au passage, on vérifie chaque gain : ce qui s'affiche est ce que la barre a pris, et toute réussite se voit.
function jouer(n, p, centre, fautes, elan) {
  const s = C.creer(n, (H() * 1e9) | 0, elan), f = creerJoueur(s, p, centre); let S = 0, P = 0; s.lag = LAG; s.faux = 0; C.lancer(s);
  while (!s.fini && s.tr < 600) { const m = s.mot; C.unPas(s); const g = C.score(s) - S, u = s.stats.points - P; S += g; P += u; if (g || u) { const vu = s.T.eps ? s.evt.filter(e => e.nom === 'vol').reduce((a, e) => a + e.g, 0) : s.mot !== m && s.mot.g || 0; if (vu !== g || !g || !s.reussi && S >= 1000 * (1 + n / 2)) s.faux++; } s.evt.length = 0; if (fautes && fautes.includes(s.joues)) continue; f(); }
  return s;
}
// Les tricheurs : marteler à cadence fixe ou au hasard, avec ou sans glissés ; ne jamais courir mais lever juste ; garder le doigt posé sans jamais lever.
function tricher(n, g) {
  const s = C.creer(n, (H() * 1e9) | 0); C.lancer(s); const per = 0.12 + H() * 0.5, part = 0.2 + H() * 0.75; let t = 0, bas = false, w = 0; while (!s.fini && s.tr < 600) {
    C.unPas(s); s.evt.length = 0; if (g === 'rien') continue; if (g === 'pose') { if (!s.tenu) C.poser(s, 0); if (s.ph === 'vient' && s.pr.S && !s.vise) C.glisser(s, (s.pr.S.x - s.org.x) * 0.02, (s.pr.S.z - s.org.z) * 0.02); continue; } if (g === 'immobile') { if (s.ph === 'vient' && s.pr && s.pr.S) { if (!s.tenu && s.v.t > 0.1 && s.v.t < s.pr.tS - 0.03) C.poser(s, 0); if (s.tenu && C.ecartS(s) >= 0) C.lever(s); } continue; }
    t += PAS; if (t > w) { t = 0; bas = !bas; w = (g === 'marteau' ? per : 0.05 + H() * 0.6) * (bas ? part : 1 - part) * (g === 'marteau' ? 1 : 1.4); if (bas) C.poser(s, H() < 0.5 ? -1 : 1); else C.lever(s); } if (bas && g !== 'marteau') C.glisser(s, gauss() * 0.08, gauss() * 0.08);
  } return s;
}
module.exports = { creerJoueur, jouer, tricher, PROFILS, C };
if (require.main === module) {
  const [, , quoi = 'tous', NB = 100, NV] = process.argv, nb = +NB, k = n => 1 + n / 2, med = (L, u) => { L.sort((a, b) => a - b); return L.length ? Math.round(L[Math.min(L.length - 1, Math.floor(L.length * u))]) : 0; };
  if (quoi === 'triche') { for (const g of ['marteau', 'hasard', 'immobile', 'pose', 'rien']) { let gagne = 0; const L = []; for (let i = 0; i < nb * 2; i++) { const s = tricher(0, g); gagne += s.reussi; L.push(C.score(s)); } console.log(g.padEnd(9), 'niveau 1 réussi', (50 * gagne / nb).toFixed(1) + ' %, score médian', med(L, 0.5) + ', 99e centile', med(L, 0.99) + ', plus haut', Math.max(...L)); }
    for (const c of [0, 1]) { const L = [], P = []; let t = 0; for (let i = 0; i < nb; i++) { const s = jouer(0, PROFILS.adroit, c); t += s.tr / nb; if (s.reussi) L.push(C.score(s)); } console.log(c ? 'adroit qui renvoie toujours au centre' : 'adroit qui varie', ': score médian d\'une victoire', med(L, 0.5), 'en', Math.round(t), 's'); } }
  else if (quoi === 'montee') {
    let faux = 0, ko = 0; const vus = {}, L = NV ? NV.split(',').map(v => v - 1) : [...Array(12).keys()], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
    for (let n = 0; n <= Math.max(...L); n++) {
      const T = C.tour(n), X = [...(T.eps ? T.eps.map(e => e[0]) : ['match']), ...['bouge', 'duo', 'boss', 'service'].filter(q => T[q])], neuf = [...new Set(X)].filter(x => !vus[x]); X.forEach(x => { vus[x] = 1; }); if (!L.includes(n)) continue;
      const jeu = (p, f) => { const S = [], t = [], x = []; let g = 0; for (let i = 0; i < nb; i++) { const s = jouer(n, p, 0, f); faux += s.faux; t.push(s.tr); if (T.eps) x.push(s.fait + 0.35 * s.or); if (s.reussi) { g++; S.push(C.score(s) / k(n)); } } return { m: med(S, 0.5), b: med(S, 0.1), h: med(S, 0.9), g: pc(g, nb), t: med(t, 0.5), x: med(x, 0.5), or: pc(S.filter(v => v >= 2250).length, nb), pl: pc(S.filter(v => v >= 2450).length, nb) }; };
      const a = jeu(PILOTE), b = jeu(PILOTE, [2]), c = jeu(PILOTE, [2, 5]), d = ['maladroit', 'moyen', 'adroit', 'expert'].map(q => jeu(PROFILS[q])); if (a.m < 2500 || c.m < 2250) ko++;
      console.log(String(n + 1).padStart(2), T.titre.padEnd(30), '|', T.eps ? T.eps.map(e => e[1] + ' ' + e[0]).join(', ') + ', but ' + T.but + ' sur ' + a.x : 'match', '| neuf :', neuf.join(', ') || 'mélange', '| sans faute', a.m, '[' + a.b + ' à ' + a.h + '], une manquée', b.m, ', deux', c.m, '| réussite', d.map(q => q.g).join('/'), '| durée', d.map(q => q.t).join('/'), '| médianes', d.map(q => q.m).join('/'), '| or', d.map(q => q.or).join('/'), 'platine', d.map(q => q.pl).join('/'));
    } console.log('gains faux ou muets :', faux); process.exit(faux || ko ? 1 : 0);
  }
  else if (quoi === 'partie') {
    for (const q in PROFILS) { if (NV && !NV.split(",").includes(q)) continue; const N = [], D = [], A = Array(30).fill(0); for (let i = 0; i < nb; i++) { let t = 0, n = 0, e = false; for (; n < 24; n++) { A[n]++; const s = jouer(n, PROFILS[q], 0, null, e); t += s.tr; if (!s.reussi) break; e = C.score(s) >= 2250 * k(n); } N.push(n); D.push(t); } console.log(q.padEnd(9), 'niveaux réussis', med(N, 0.5), '| partie', (med(D, 0.5) / 60).toFixed(1), 'min [' + (med(D, 0.9) / 60).toFixed(1) + '] | atteint', [3, 5, 6, 8, 10, 12, 15].map(v => 'le ' + v + ' : ' + Math.round(100 * A[v - 1] / nb) + ' %').join(', ')); }
  }
  else if (quoi === 'blocage') { let pire = 0, ko = 0; for (let i = 0; i < nb; i++) for (let n = 0; n < 24; n++) { const s = i % 3 ? jouer(n, PROFILS[Object.keys(PROFILS)[i % 3]]) : tricher(n, 'hasard'); if (!s.fini || !Number.isFinite(C.score(s))) { ko++; console.log('KO niveau', n + 1, s.ph); } pire = Math.max(pire, s.tr); } console.log(nb * 24, 'niveaux,', ko, 'bloqués, le plus long', Math.round(pire), 's'); process.exit(ko ? 1 : 0); }
  else if (quoi === 'egalite') {
    // À armes égales : deux parties au hasard différent, mêmes gestes, donnent le même parcours et le même score ; puis un joueur moyen dont la précision progresse d'essai en essai.
    let ko = 0; for (let n = 0; n < 12; n++) { const R = [1, 2].map(g => { const s = C.creer(n, g * 7777); C.lancer(s); let N = -1; const L = []; while (!s.fini && s.tr < 600) { C.unPas(s); for (const e of s.evt.splice(0)) if (e.nom === 'frappeA') L.push(e.x.toFixed(2)); if (s.ph === 'sert') { if (!s.lance) { if (s.tp > 0.3) C.poser(s, 0); } else if (C.ecartS(s) >= 0) C.lever(s); continue; } if (s.ph !== 'vient' || !s.pr.S) continue; if (s.v.n !== N) { N = s.v.n; } if (!s.tenu && s.v.t > 0.2 && s.v.t < s.pr.tS - 0.2) C.poser(s, s.pr.S.x < 0 ? -1 : 1); if (s.tenu && !s.vise) C.glisser(s, s.pr.S.x - s.org.x - s.gl.x, s.pr.S.z - s.org.z - s.gl.z); if (s.vise && s.tenu && C.ecartS(s) >= -0.01) C.lever(s); } return [C.score(s), s.joues, L.join(' ')].join('|'); }); if (R[0] !== R[1]) { ko++; console.log('KO niveau', n + 1, R.map(r => r.slice(0, 90))); } } console.log('égalité :', 12 - ko + '/12 niveaux identiques d\'un essai à l\'autre');
    const a = PROFILS.moyen, z = PROFILS.adroit; for (const n of [0, 1, 2, 3, 5]) console.log('niveau', n + 1, ', précision du moyen vers l\'adroit :', [0, 0.25, 0.5, 0.75, 1].map(u => { const q = {}; for (const k in a) q[k] = a[k] + (z[k] - a[k]) * u; const S = []; for (let i = 0; i < nb; i++) S.push(C.score(jouer(n, q)) / k(n)); return Math.round(100 * u) + ' % : ' + med(S, 0.5); }).join(', ')); process.exit(ko ? 1 : 0);
  }
  else if (quoi === 'tous') { const L = Object.keys(PROFILS); Promise.all(L.map(q => new Promise(r => { let t = ''; const c = require('child_process').spawn(process.execPath, [__filename, q, NB, ...(NV ? [NV] : [])]); c.stdout.on('data', d => { t += d; }); c.stderr.pipe(process.stderr); c.on('exit', () => r(t)); }))).then(T => console.log(T.join(''))); }
  else {
    const p = PROFILS[quoi], L = NV ? NV.split(',').map(v => v - 1) : [...Array(12).keys()]; let reste = 1; const paliers = []; for (const n of L) { let g = 0, t = 0, pts = 0, vif = 0, fr = 0, m = [0, 0, 0], st = {}; const S = [], V = [], D = []; for (let i = 0; i < nb; i++) { const s = jouer(n, p), v = C.score(s) / k(n); g += s.reussi; t += s.tr; vif += s.vif; pts += s.joues; fr += s.balles; (s.reussi ? V : D).push(s.tr); if (s.reussi) S.push(v); [1875, 2250, 2450].forEach((x, j) => { if (s.reussi && v >= x) m[j]++; }); for (const q in s.stats) st[q] = (st[q] || 0) + s.stats[q] / nb; }
      paliers.push(reste); reste *= g / nb; console.log(quoi.padEnd(9), String(n + 1).padStart(2), (100 * g / nb).toFixed(0).padStart(4) + ' %, victoire', med(V, 0.5) + ' s [' + med(V, 0.05) + ' à ' + med(V, 0.95) + '], défaite', med(D, 0.5) + ' s [' + med(D, 0.05) + '], joué', (100 * vif / t).toFixed(0) + ' %, score', med(S, 0.5), '[' + med(S, 0.1) + ' à ' + med(S, 0.95) + '], argent/or/platine', m.map(x => (100 * x / nb).toFixed(0)).join('/') + ' %,', (fr / pts).toFixed(1), 'coups et', (t / pts).toFixed(1), 's par point ;', Object.entries(st).map(([q, v]) => q + ' ' + v.toFixed(1)).join(', ')); } if (!NV) console.log(quoi, 'atteint le niveau 3 :', (100 * paliers[2]).toFixed(0), '%, le 5 :', (100 * paliers[4]).toFixed(0), '%, le 8 :', (100 * paliers[7]).toFixed(0), '%, le 12 :', (100 * paliers[11]).toFixed(0), '%');
  }
}
