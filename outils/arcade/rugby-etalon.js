// Étalonnage du rugby (arcade/jeux/rugby.js) par simulation, sans navigateur : des joueurs simulés enchaînent les rencontres jusqu'à leur premier échec.
// Profils inventés, pas des mesures sur de vrais joueurs. RETARD=0.08 devant la commande rejoue tout avec 80 ms de retard d'écran.
// node outils/arcade/rugby-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/rugby-etalon.js niveaux [rencontres] [1,2,3]    chaque niveau seul (avec RETARD, après un niveau 1 joué, comme dans une partie) : réussite, points de rugby, score ramené au niveau 1, médailles, durée
// node outils/arcade/rugby-etalon.js profils [rencontres] [1,2,3]    scores médians des quatre profils au même niveau, égalités, progrès du joueur moyen
// node outils/arcade/rugby-etalon.js montee [1,2,3]                  étapes, fonctions, vitesse, durée, score sans faute puis avec une et deux petites erreurs
// node outils/arcade/rugby-etalon.js ref                            style de référence REF, d'après le pilote sans faute, à recopier dans le jeu
// node outils/arcade/rugby-etalon.js plat [rencontres]              seuil de style du platine PLAT, à recopier dans le jeu
// node outils/arcade/rugby-etalon.js marteleur [rencontres] [1]      ce que gagne celui qui martèle, se colle au bord ou ne touche à rien
// node outils/arcade/rugby-etalon.js preuve [rencontres]             rien ne se bloque : gestes au hasard, chaque rencontre finit, durée la plus longue
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.RUGBY || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'rugby.js'));
const J = PharmacoArcadeNiveaux.rugby._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps pour voir et bouger ; sd (m) : erreur de placement ; ts (s) : erreur du moment d'un toucher ou d'un crochet ; oubli : part des rideaux mal lus ;
// (le tir : même erreur en hauteur qu'en largeur, la mire suivant le doigt)
// dr : part des premiers contacts redressés à temps ; vent : part du vent corrigée (la mire le montre) ; sa (m) : erreur de visée ; tm (s) : erreur en mêlée.
const PROFILS = {
  expert: { rea: .2, sd: .14, ts: .022, oubli: .008, dr: .97, vent: 1, sa: .2, tm: .022 },
  adroit: { rea: .27, sd: .3, ts: .05, oubli: .04, dr: .9, vent: .97, sa: .45, tm: .05 },
  moyen: { rea: .4, sd: .55, ts: .1, oubli: .13, dr: .6, vent: .9, sa: .95, tm: .09 },
  maladroit: { rea: .55, sd: .8, ts: .16, oubli: .24, dr: .3, vent: .75, sa: 1.5, tm: .13 },
};
// RETARD=0.04 (s) : le retard d'un écran. Tout geste part d'autant plus tard, sans que le joueur le sache.
const RET = +(process.env.RETARD || 0);
function jouer(p, n, graine, f, mem, elan, voir) {
  p = Object.assign({}, p, { rea: p.rea + RET / f });
  const s = J.creer(n, graine, mem || {}, elan), L = J.REGL; let k = 0, R = null, q = null, T = null, tk = null, M = 0, dec = null, pl = null, ti = null, ch = 0; J.partir(s);
  while (!s.fini && k++ < 60000) {
    if (s.ph === 'tir') { // Voir, tirer en visant, lâcher : une demi-seconde de geste.
      if (T !== s.tir) { T = s.tir; tk = { ea: gauss() * p.sa * f, ef: gauss() * p.sa * .85 * f * J.TIRE.metre / J.TIRE.course, t0: .3 + p.rea * f, t1: .85 + p.rea * f + Math.abs(gauss()) * .2 }; } if (s.tp > tk.t0) { const u = Math.min(1, (s.tp - tk.t0) / .4), w = T.w; T.w = w * p.vent; T.vise = J.visee(s, T, T.cx) + tk.ea; T.w = w; T.tire = Math.min(1, Math.max(.08, (J.TIRE.coeur + tk.ef) * u)); } if (s.tp > tk.t1) J.frapper(s); }
    else if (s.ph === 'melee') { const m = s.mel, b = Math.floor(m.t / m.T + .5); if (m !== M) { M = m; dec = {}; } for (const i of [b, b + 1]) if (i >= 1 && !dec[i]) dec[i] = { t: i * m.T + RET + gauss() * p.tm * f, o: alea() < p.oubli * .4 * f }; for (const i in dec) { const d = dec[i]; if (!d.f && !d.o && m.t >= d.t) { d.f = 1; J.toucher(s, 1); } } }
    else if (s.ph === 'course' && s.tit) { if (ti !== s.tit) { ti = s.tit; ch = alea() < p.dr / f ? p.rea * f * .8 + Math.abs(gauss()) * .08 : 9; } if (s.tit.t > ch) s.vise = s.x - s.tit.c * 2; }
    else if (s.ph === 'course') {
      const r = s.p.L - s.z, N = s.rid.find(a => !a.passe);
      if (r < 5) { if (!pl || pl.a !== s.action) pl = { a: s.action, d: 2.3 - RET * s.v + gauss() * p.ts * f * s.v, o: alea() < p.oubli * .5 * f }; if (!pl.o && r < pl.d && r < L.plonge[0]) J.toucher(s, 1); }
      else if (N) { if (N !== R) { R = N; q = { cx: null, err: gauss() * p.sd * f, o: alea() < p.oubli * f, dz: 2.35 - RET * 9 + gauss() * p.ts * f * 9, dp: 2.5 - RET * 9 + gauss() * p.ts * f * 9, raf: s.p.raf && s.souffle >= 1 && alea() < .7, t: 1e9, fait: false }; }
        if (N.type === 'm' || N.type === 'l') { if ((N.vu || N.type === 'm') && N.cx !== q.cx) { q.cx = N.cx; q.t = s.t + p.rea * f; } if (s.t >= q.t && !q.o) { s.vise = q.cx + q.err; } else if (!N.vu) s.vise = s.x * .8; if (q.o && s.t >= q.t + .3) s.vise = N.cx * .3 + q.err; }
        else { const d = s.D.filter(a => a.R === N && a.role !== 'soutien')[0], dz = d ? d.z - s.z : 9; if (!q.fait && !q.o) { if (N.type === 's') { if (N.vu && dz < q.dp) { q.fait = true; if (alea() < .06 * f) J.toucher(s, -N.libre); else J.toucher(s, N.libre); } } else if (dz < q.dz) { q.fait = true; if (q.raf) J.toucher(s, 0); else s.vise = s.x + (s.x > 0 ? -1 : 1) * 3.6; } } else if (q.fait && N.type === 's') { s.vise = s.x; } } }
    }
    J.unPas(s); s.evt.length = 0; if (voir && k % 12 === 0) voir(s);
  } return s;
}
const MARTEAUX = {
  'rien': null, 'touches à droite, 6 par seconde': (s, m) => { if (s.t >= m.t) { m.t = s.t + .165; J.toucher(s, 1); } }, 'touches alternées, 3 par seconde': (s, m) => { if (s.t >= m.t) { m.t = s.t + .33; m.c = -(m.c || 1); J.toucher(s, m.c); } },
  'collé au bord droit': (s, m) => { s.vise = 99; if (s.t >= m.t) { m.t = s.t + .2; J.toucher(s, 1); } }, 'collé au bord gauche': (s, m) => { s.vise = -99; if (s.t >= m.t) { m.t = s.t + .7; J.toucher(s, 1); } },
  'zigzag rapide': (s, m) => { s.vise = s.x + 3 * Math.sign(Math.sin(s.t * 7)); if (s.t >= m.t) { m.t = s.t + .3; J.toucher(s, 1); } }, 'zigzag, une seconde par côté': (s, m) => { s.vise = 4 * Math.sign(Math.sin(s.t * 3.14)); if (s.t >= m.t) { m.t = s.t + .25; J.toucher(s, 1); } }, 'zigzag lent': (s, m) => { s.vise = 4 * Math.sin(s.t * 1.3); if (s.t >= m.t) { m.t = s.t + .4; J.toucher(s, 1); } },
  'tout au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .1 + alea() * .4; if (alea() < .5) s.vise = (alea() * 2 - 1) * 6; else J.toucher(s, alea() < .5 ? -1 : 1); if (s.tir && s.ph === 'tir') { s.tir.vise = alea() * 8 - 4; s.tir.tire = alea(); if (alea() < .4) J.frapper(s); } } }, 'courir droit, botter au hasard': (s, m) => { if (s.ph === 'tir' && s.tp > .5) { s.tir.tire = alea(); s.tir.vise = alea() * 6 - 3; J.unPas(s); J.unPas(s); J.frapper(s); } if (s.t >= m.t) { m.t = s.t + .3; J.toucher(s, 0); } },
  'zigzag, touches et coups au hasard': (s, m) => { s.vise = s.x + 3 * Math.sign(Math.sin(s.t * 5)); if (s.t >= m.t) { m.t = s.t + .25; J.toucher(s, alea() < .5 ? 0 : 1); if (s.ph === 'tir') J.frapper(s); } },
  'doigt agité partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .25; s.vise = (alea() * 2 - 1) * 6; } if (s.t >= (m.u || 0)) { m.u = s.t + .5; J.toucher(s, 1); } },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0 }; let k = 0; while (!s.fini && k++ < 60000) { if (f) f(s, m); J.unPas(s); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graine = () => 1 + Math.floor(alea() * 1e9), pts = s => J.score(s) / s.p.coef, med = v => v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0;
// Le pilote sans faute : il fait ce que le jeu demande, au meilleur instant. fautes : 1, un tir manqué, à côté des perches ; 2, un plaquage en plus.
// Il joue plusieurs fois, en agissant plus ou moins près du défenseur : son meilleur passage est retenu.
function parfait(n, fautes) { let m = null; for (let c = 0; c < 4; c++) for (let q = 0; q < 6; q++) { const s = sansFaute(n, fautes, c, q % 3, q > 2); if (!m || J.score(s) > J.score(m) || J.score(s) === J.score(m) && s.style > m.style) m = s; } return m; }
function sansFaute(n, fautes, c0, q0, bras) { // bras : avec ou sans raffut
  const s = J.creer(n, 0, {}), L = J.REGL; let k = 0, der = -9, rate = 0, heurt = 0; J.partir(s);
  while (!s.fini && k++ < 90000) { const c = J.conseil(s), p = s.p, r = p.L - s.z;
    if (s.ph === 'course') { const R = s.rid.find(q => !q.passe), d = R && s.D.filter(q => q.R === R && q.role !== 'soutien' && q.fige <= 0).sort((a, b) => a.z - b.z)[0], dz = d ? d.z - s.z : 9;
      if (s.tit) s.vise = s.x - s.tit.c * 2.4; else if (fautes > 1 && !heurt && s.action === 2 && R && R.i === 0) { if (s.st.plaques || s.temps) heurt = 1; else if (R.type === 'l' || R.type === 'm') { const q = s.D.filter(a => a.R === R).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]; s.vise = q ? q.x : s.x; } }
      else if (p.plg && r < 2.3 && r > 0) J.toucher(s, 1); else if (R && R.type === 's') { s.vise = s.x; if (R.vu && dz < 1.05 + .1 * q0 && s.t - der > .2) { der = s.t; J.toucher(s, R.libre); } } else if (R && R.type === 'a') { if (R.vu && dz < (bras && p.raf && s.souffle >= 1 ? 1.05 + .06 * q0 : 1.25 / p.gen + .25 + .13 * c0) && s.t - der > .5) { der = s.t; if (bras && p.raf && s.souffle >= 1) J.toucher(s, 0); else s.vise = s.x + (s.x > 0 ? -1 : 1) * 3.6; } } else if (R) s.vise = c.x; else s.vise = s.x * .5; }
    else if (s.ph === 'tir' && s.tp > .75) { const loin = fautes && !rate && s.nTir === 1; s.tir.vise = J.visee(s, s.tir, s.tir.cx + (loin ? 4.2 : 0)); s.tir.tire = J.TIRE.coeur; if (s.tp > .8) { J.unPas(s); if (loin) rate = 1; J.frapper(s); } }
    else if (s.ph === 'melee' && c.temps >= 1 && Math.abs(c.e) < .006 && s.mel.der < c.temps) J.toucher(s, 1);
    J.unPas(s); s.evt.length = 0; } return s; }
module.exports = { parfait, jouer, marteler, PROFILS, MARTEAUX, J };
if (require.main === module) {
  const MODE = process.argv[2];
  if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 150); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { let r = 0, sc = 0, t = 0, pq = 0, rt = 0; const S = [], P = [], MD = [0, 0, 0, 0], st = { crochets: 0, passes: 0, intervalles: 0, transfo: 0, essais: 0 }; for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; if (RET && n) jouer(PROFILS[nom], 0, 0, f, mem); const s = jouer(PROFILS[nom], n, 0, f, mem); rt += s.ret; t += s.t; pq += s.st.plaques || 0; for (const c in st) st[c] += s.st[c]; P.push(s.pts); if (s.reussi) { r++; sc += pts(s); MD[med(pts(s))]++; S.push(s.style); } } S.sort((a, b) => a - b); P.sort((a, b) => a - b); const u = (A, x) => A.length ? Math.round(A[Math.floor(x * (A.length - 1))]) : '-';
      console.log(String(n + 1).padStart(2), nom.padEnd(9), (Math.round(100 * r / K) + '%').padStart(4), 'pts', [.1, .25, .5, .75, .9].map(x => u(P, x)).join(' '), '/', J.plan(n).obj, '| style', [.1, .5, .9].map(x => u(S, x)).join(' '), '| score', r ? Math.round(sc / r) : '-', '| méd %', MD.map(x => Math.round(100 * x / (r || 1))).join(' '), '|', Math.round(t / K) + ' s | retard compensé ' + Math.round(1000 * rt / K) + ' ms | plaqué', (pq / K).toFixed(1), Object.entries(st).map(([c, v]) => c.slice(0, 5) + ' ' + (v / K).toFixed(1)).join(', ')); }
  } else if (MODE === 'profils') { // les quatre profils au même niveau : scores séparés, égalités rares ; puis un moyen qui gagne en précision d'essai en essai
    const K = +(process.argv[3] || 200); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7])) { const L = ['maladroit', 'moyen', 'adroit', 'expert'].map(nom => { const S = [], T = []; for (let i = 0; i < K; i++) { const s = jouer(PROFILS[nom], n, 0, formeDe()); S.push(J.score(s)); for (const t of s.TA) if (t) T.push(t); } S.sort((a, b) => a - b); T.sort((a, b) => a - b); let eg = 0, nb = 0; for (let i = 0; i < K; i++) for (let j = i + 1; j < K; j++) { nb++; if (S[i] === S[j]) eg++; } return `${nom} ${S[K >> 1]} (${S[K >> 2]} à ${S[Math.floor(K * .75)]}, égalités ${(100 * eg / nb).toFixed(1)} %, essai ${T.length ? T[T.length >> 1].toFixed(2) : '-'} s)`; }); console.log('niveau ' + (n + 1) + ' : ' + L.join(' | ')); }
    console.log('progrès du moyen, précision de 1 à 0,4 de son erreur : ' + [0, 2, 4].map(n => 'niveau ' + (n + 1) + ' ' + [1, .85, .7, .55, .4].map(f => { const S = []; for (let i = 0; i < K; i++) S.push(J.score(jouer(PROFILS.moyen, n, 0, f))); S.sort((a, b) => a - b); return S[K >> 1]; }).join(' ')).join(' | '));
  } else if (MODE === 'montee') { // la montée en complexité : étapes, fonctions, vitesse, durée, pilote sans faute puis avec une et deux petites erreurs
    const F = [['plg', 'plongeon'], ['aa', 'crochet'], ['sou', 'passe'], ['vent', 'vent'], ['raf', 'raffut'], ['melee', 'mêlée'], ['or', 'ballon d\'or'], ['eq', 'rester debout'], ['caps', 'capsules'], ['glisse', 'glissade'], ['cible', 'cible mobile'], ['leurre', 'leurre'], ['mort', 'mort subite'], ['maree', 'marée'], ['drop', 'drop'], ['pours', 'poursuivant'], ['tourne', 'vent tournant'], ['boue', 'boue']], vu = {}; let mal = 0;
    for (const n of nivs(process.argv[3], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { const p = J.plan(n), et = p.tirs ? p.tirs.length : p.sr * (p.rid.length + 1 + (p.plg ? 1 : 0) + (p.melee ? 1 : 0)), L = F.filter(([c]) => c === 'aa' ? p.rid.includes('a') : p[c]).map(([c, nom]) => { const neuf = !vu[c]; vu[c] = 1; return (neuf ? '+' : '') + nom; }), D = []; for (let i = 0; i < 60; i++) D.push(jouer(PROFILS.moyen, n, 0, formeDe()).t); D.sort((a, b) => a - b); const P = [0, 1, 2].map(q => { const s = parfait(n, q); return [Math.round(J.score(s) / p.coef), s.pts, Math.round(s.t), s.style]; }); if (P[0][0] < 2500 || P[1][0] < 2250) mal++;
      console.log(String(n + 1).padStart(2), '| étapes', et, '|', p.sr ? p.sr + ' courses et tirs' : p.tirs.length + ' tirs', '| course, tir' + L.map(x => ', ' + x).join(''), '| vitesse', p.v, 'm/s, défense', p.vd || 0, '| durée du moyen', Math.round(D[30]) + ' s | sans faute', P[0][0], '(' + P[0][1] + ' à ' + p.obj + ', ' + P[0][2] + ' s), un tir manqué', P[1][0] + ', un plaquage en plus', P[2][0], process.env.STYLE ? '| style ' + Math.round(P[0][3]) : ''); } if (mal) process.exitCode = 1;
  } else if (MODE === 'ref') { console.log(nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).map(n => Math.floor(parfait(n, 0).style / 1.13 / 50) * 50).join(', ')); // le style du pilote sans faute, un peu au-dessus de la référence
  } else if (MODE === 'plat') { // style qui ouvre le platine : un expert sur huit, l'adroit sous 6 %
    const K = +(process.argv[3] || 200); console.log(nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).map(n => { const Q = ['expert', 'adroit'].map(nom => { const L = []; for (let i = 0; i < K; i++) { const s = jouer(PROFILS[nom], n, 0, formeDe()); L.push(s.reussi && s.pur ? s.style / s.p.ref : 0); } return L.sort((a, b) => b - a); }); return Math.min(1.12, Math.max(.95, Q[0][Math.floor(K * .125)], Q[1][Math.floor(K * .06)])).toFixed(3); }).join(', '));
  } else if (MODE === 'ref0') { // style de référence : l'or (0,833 du sans-faute) à un tiers des réussites de l'adroit
    const K = +(process.argv[3] || 300); console.log(nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).map(n => { const S = []; for (let i = 0; i < K; i++) { const s = jouer(PROFILS.adroit, n, 0, formeDe(), {}, i % 3 === 0); if (s.reussi) S.push(s.style); } S.sort((a, b) => a - b); return Math.round(S[Math.floor(S.length * .67)] / .833 / 50) * 50; }).join(', '));
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 100); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0, du = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], 0), v = J.score(s) / s.p.coef; r += s.reussi; t += v; du += s.t; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(32), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx) + ',', Math.round(du / K) + ' s'); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    // À armes égales : un maladroit et un expert voient, à chaque action et à chaque coup de pied, le même tracé et le même vent.
    let dif = 0, vus = 0; for (let n = 0; n < 24; n++) { const R = ['maladroit', 'expert'].map(nom => { const T = {}; for (let i = 0; i < 4; i++) { const d = {}, _ = jouer(PROFILS[nom], n, 0, formeDe(), {}, false, s => { d['a' + s.action] = JSON.stringify(s.plan); if (s.tir) d['v' + s.nTir + (s.ph === 'tir' ? '' : 'x')] = s.ph === 'tir' ? s.tir.w0.toFixed(6) : 0; }); for (const c in d) if (c.endsWith('x')) continue; else if (T[c] === undefined) T[c] = d[c]; else if (T[c] !== d[c]) dif++; } return T; }); for (const c in R[0]) if (R[1][c] !== undefined) { vus++; if (R[0][c] !== R[1][c]) dif++; } } console.log(vus, 'actions et coups de pied comparés entre deux joueurs,', dif, 'différence(s)'); if (dif) process.exitCode = 1;
    const K = +(process.argv[3] || 40), noms = Object.keys(MARTEAUX); let nb = 0, ko = 0, long = 0, ou = 0, fixe = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, graine(), {}), m = { t: 0 }, f = MARTEAUX[noms[i % noms.length]]; let k = 0, z = 0, im = 0; while (!s.fini && k++ < 60000) { if (f) f(s, m); J.unPas(s); s.evt.length = 0; if (s.ph === 'course') { if (Math.abs(s.z - z) < .001) im += J.PAS; else im = 0; fixe = Math.max(fixe, im); z = s.z; } if (!Number.isFinite(s.x + s.z + s.style)) { ko++; break; } } nb++; if (!s.fini) ko++; if (s.t > long) { long = s.t; ou = n + 1; } } console.log(nb, 'rencontres au hasard, plus longue', long.toFixed(0), 's (niveau ' + ou + '), plus long arrêt en course', fixe.toFixed(2), 's,', ko, 'anomalie(s)'); process.exit(ko || dif ? 1 : 0);
  } else {
    const K = +(MODE || 200); for (const nom of ['maladroit', 'moyen', 'adroit', 'expert']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(18).fill(0), MD = [0, 0, 0, 0], D = []; let tot = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; let elan = false, du = 0; for (let n = 0; n < 40; n++) { if (n < 18) att[n]++; const s = jouer(PROFILS[nom], n, 0, f * (.92 + alea() * .16), mem, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; du += s.t; const v = pts(s); tot += v * s.p.coef; if (!s.reussi) break; MD[med(v)]++; elan = v >= 2250; r.g++; r.sc += v; } D.push(du); }
      D.sort((a, b) => a - b); const t = MD.reduce((a, b) => a + b, 0) || 1;
      console.log(nom.padEnd(10), 'durée de partie, médiane', Math.round(D[K >> 1]), 's, 9 sur 10 sous', Math.round(D[Math.floor(K * .9)]), 's | score', Math.round(tot / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   médailles des niveaux réussis : bronze, argent, or, platine (%) :', MD.map(x => (100 * x / t).toFixed(0)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | ')); }
  }
}
