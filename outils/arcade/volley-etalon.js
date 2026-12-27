// Étalonnage de la coupe des poches (arcade/jeux/volley.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/volley-etalon.js [parties par profil] [niveau de départ] ['{"vd":[2,0.16,4.4]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/volley-etalon.js niveaux [parties] [profil]   (chaque niveau lancé seul, sans avoir joué les précédents : taux, durée, issues, coups gagnants)
//         DE=6 A=6 devant « niveaux » : du sixième au sixième seulement
//         node outils/arcade/volley-etalon.js blocage [parties]            (longue simulation : aucun point sans fin, aucune poche ni joueur coincé, joueur absent compris)
//         node outils/arcade/volley-etalon.js marteleur [parties]          (écran martelé : cadence fixe, au hasard, appuis tenus, doigt qui traîne)
//         node outils/arcade/volley-etalon.js repete [parties]             (un bon joueur qui ne donne qu'un seul coup, comparé à celui qui varie)
//         node outils/arcade/volley-etalon.js montee [parties]              (échanges, fonctions, durée ; score du pilote sans faute, puis avec une et deux petites erreurs)
//         DOIGT=0.08 devant une commande : retard constant de l'écran et du doigt, en secondes ; AIDE=0 : sans le recentrage du jeu
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.VOLLEY || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'volley.js'));
const J = PharmacoArcadeNiveaux.volley._coeur, MODE = /^[a-z]/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 200, DEP = MODE ? 0 : +(process.argv[3] || 0);
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[4] || '{}'));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : reac (s) avant de courir ; bruit (m) sur le point de chute ; bevue : chance de mal juger une chute ; choix (s) pour désigner un attaquant ;
// rate, tot (s réelles) : écart au lever, et tendance à lever trop tôt ; vise (m) : tremblement ; vue (0 à 1) : lit le contre, les trous et l'idée du niveau,
// sinon vise au hasard ; oubli : chance de ne rien toucher ; contre : chance de tenter le contre.
const DOIGT = +(process.env.DOIGT || 0), SANS = process.env.AIDE === '0';
const PILOTE = { reac: 0.2, bruit: 0.05, bevue: 0, choix: 0.25, rate: 0, tot: 0, vise: 0, vue: 1, oubli: 0, contre: 1 };   // sans erreur de main ni de lecture : un plafond, pas un joueur
const PROFILS = {
  expert: { reac: 0.27, bruit: 0.21, bevue: 0.015, choix: 0.33, rate: 0.055, tot: 0, vise: 0.09, vue: 0.95, oubli: 0.002, contre: 0.92 },
  adroit: { reac: 0.32, bruit: 0.28, bevue: 0.03, choix: 0.4, rate: 0.075, tot: 0, vise: 0.13, vue: 0.88, oubli: 0.005, contre: 0.85 },
  moyen: { reac: 0.45, bruit: 0.42, bevue: 0.06, choix: 0.55, rate: 0.13, tot: 0.02, vise: 0.24, vue: 0.55, oubli: 0.02, contre: 0.55 },
  maladroit: { reac: 0.6, bruit: 0.6, bevue: 0.1, choix: 0.7, rate: 0.22, tot: 0.05, vise: 0.36, vue: 0.25, oubli: 0.05, contre: 0.3 },
};
function partie(p, n, graine, o) {
  o = o || {}; const s = J.creer(n, graine, o.elan, o.retards), T = s.T; let der = 0, fautes = (o.fautes || []).slice(); J.lancer(s); let ph = '', vol = null, quand = 0, but = null, leve = 0, garde = 0, bev = 1, max = 0, debut = 0, nb = 0, sait = false; s.causes = {}; s.R3 = [[0, 0], [0, 0], [0, 0]];
  while (!s.fini && s.tr < 900) {
    if (s.faits.length !== nb) { nb = s.faits.length; max = Math.max(max, s.tr - debut); debut = s.tr; const c = s.gagnant < 0 ? '-' + s.quoi : s.tir && s.quoi !== 'contre' && s.quoi !== 'faute' ? s.tir.coup + (s.tir.sup ? '*' : '') : s.quoi; s.causes[c] = (s.causes[c] || 0) + 1; }
    if (s.ph !== ph || s.vol !== vol) {
      if (s.ph === 'vol') { s.R3[s.tir.q][0]++; if (/point|blockout/.test(s.tir.res)) s.R3[s.tir.q][1]++; } ph = s.ph; vol = s.vol; bev = alea() < p.bevue ? 3 : 1; if (ph === 'recoit') { quand = s.tr + p.reac + T.voile * vol.T * 0.6 + alea() * 0.08; but = null; } else if (ph === 'monte') { quand = alea() < p.oubli ? 1e9 : s.tr + p.choix * (0.8 + 0.4 * alea()); sait = false; } else if (ph === 'elan') { but = null; if (quand < 1e8 && !s.tenu) quand = Math.max(quand, s.tr); }
      else if (ph === 'passA') { const oui = T.contre && alea() < p.contre && !(s.tipA && alea() < p.vue * 0.8); quand = oui ? vol.T + gauss() * p.rate * 0.75 : 1e9; if (oui) J.appuyer(s, -1); }
    }
    if (ph === 'recoit' && s.tr >= quand && vol.type !== 'faute') { if (!but || s.tr > garde) { but = [gauss() * p.bruit * bev, gauss() * p.bruit * bev]; garde = s.tr + 0.35; } J.guider(s, vol.b[0] + but[0], vol.b[2] + but[1]); }
    else if ((ph === 'monte' || ph === 'elan' || ph === 'saut') && !s.tenu && s.tr >= quand) { let i = Math.floor(alea() * s.opt.length); if (alea() < p.vue) { let m = -9; s.opt.forEach((q, k) => { const v = Math.min(3, ...s.CO.map(c => Math.abs(c.x - q.x))) + (T.double === q.id ? 1.2 : 0) + (q.id === 'ce' ? 0.4 : 0) + (T.seq && s.si < 2 && q.id === 'ag' ? 0.8 : 0) - (s.hO.slice(-2).filter(h => h === q.id).length > 1 ? 0.8 : 0) + 0.3 * alea(); if (v > m) { m = v; i = k; } }); } J.appuyer(s, i); }
    if ((ph === 'elan' || ph === 'saut') && s.tenu) {
      if (!but) {
        // Il choisit une place sur le terrain d'en face, libre et hors de l'ombre s'il sait la lire, et l'instant du lever.
        const vu = alea() < p.vue, dem = J.demande(s), sg = s.elan.B[0] < 0 ? -1 : 1; let m = -9; but = { x: 0, z: 4, dx: gauss() * p.vise, dz: gauss() * p.vise }; for (let i = 0; i < 1 + p.vue * 26; i++) {
          let x = (alea() - 0.5) * 5.2, z = T.coups > 1 && alea() < 0.22 ? 1.3 : 2.5 + alea() * 3; if (o.seul === 'feinte') z = 1.3; else if (o.seul === 'lob') z = 5; else if (o.seul && z < 2) z = 4; const c = J.coupDe(s, x, z); let v = Math.min(3, ...s.DE.map(q => Math.hypot(q.x - x, q.z - z) - J.portee(s, q, c === 'feinte' ? 0.75 : c === 'lob' ? 0.95 : 0.42))); v = Math.min(v, 1.1) - (c === 'barre' ? (vu ? 4 : 1) : 0) + (c === 'blockout' ? 0.5 : 0);
          if (vu) { if (T.double === c) v += 0.9; if (T.zones) for (const q of s.zone) if (x > q[0] + 0.25 && x < q[1] - 0.25 && z > q[2] + 0.2 && z < q[3] - 0.25) v += 0.35 * q[4]; if (dem && (dem === c || dem === 'ligne' && x * sg > 2 && z > 2.3 || dem === 'diagonale' && x * sg < -0.9 && z > 2.3)) v += 1; if (!o.seul && s.hC.slice(-2).filter(h => h === (c === 'smash' ? (x * sg > 1.8 ? 'ligne' : 'diagonale') : c)).length > 1) v -= 0.5; }
          if (Math.abs(x) > 2.6 || z > 5.6) v -= 0.4 * p.vue; if (v > m) { m = v; but.x = x; but.z = z; } }
        leve = J.REG.saut / 2 + (gauss() * p.rate - p.tot) * J.REG.ral; if (alea() < p.oubli) leve = 9; if (fautes.length && s.faits.length >= fautes[0]) { fautes.shift(); leve = J.REG.saut / 2 + 0.035; }   // petite erreur : un lever en retard d'un dixième de seconde environ
      }
      const k = but.revu ? 0.2 : 0.09; J.viser(s, s.mire.x + (but.x + but.dx - s.mire.x) * k, s.mire.z + (but.z + but.dz - s.mire.z) * k); if (ph === 'saut' && !but.revu && s.tp >= leve - 0.09) { but.revu = 1; if (alea() < p.vue * 0.8 && J.coupDe(s, s.cible.x, s.cible.z) === 'barre') { let m = 9; for (let x = -2.5; x <= 2.5; x += 0.35) for (const z of [1.4, 3, 4.2, 5.2]) { const e = Math.hypot(x - but.x, z - but.z); if (e < m && !/barre/.test(J.coupDe(s, x, z)) && (z > 2 || T.coups > 1)) { m = e; but.nx = x; but.nz = z; } } if (m < 9) { but.x = but.nx; but.z = but.nz; } } }
      if (SANS) { s.retards.length = 0; s.cal = 0; } if (ph === 'saut' && s.tp >= Math.max(leve, 0.21)) { if (!der) der = s.tr + DOIGT; if (s.tr >= der) { J.lacher(s); der = 0; } } else der = 0;
    }
    if (ph === 'passA' && s.tenu && vol.t >= quand + DOIGT * 0.6) J.lacher(s);
    const av = J.score(s), nf = s.faits.length; J.pas(s, 1 / 120); if (s.faits.length !== nf) { const g = J.score(s) - av; if ((s.mot.g || 0) !== g || s.gagnant > 0 && !g && av < 3000 * (1 + n / 2) || !s.reussi && J.score(s) >= 1000 * (1 + n / 2)) s.faux = (s.faux || 0) + 1; }   // le « + » annoncé est le gain du score, et un point gagné le fait toujours monter
    if ([...(s.b || []), ...s.nous.concat(s.O).flatMap(q => [q.x, q.z, q.y])].some(v => !Number.isFinite(v) || Math.abs(v) > 16)) throw Error('position folle, niveau ' + (n + 1) + ', phase ' + s.ph);
  }
  s.max = Math.max(max, s.tr - debut); if (!s.fini) throw Error('match sans fin, niveau ' + (n + 1) + ', phase ' + s.ph); return s;
}
// Les marteleurs : ils tapent sans regarder. tenu : durée d'un appui ; pause : entre deux ; glisse : le doigt traîne ; suit : le doigt posé guide aussi la réception, au hasard.
const MARTEAUX = {
  rapide: { tenu: () => 0.05, pause: () => 0.09 }, lent: { tenu: () => 0.08, pause: () => 0.32 }, hasard: { tenu: () => 0.03 + alea() * 0.5, pause: () => 0.05 + alea() * 0.4, glisse: 1 }, espace: { tenu: () => 0.05, pause: () => 0.07 }, tenu: { tenu: () => 0.6 + alea() * 1.1, pause: () => 0.1 + alea() * 0.3 },
  traine: { tenu: () => 0.5 + alea() * 1.2, pause: () => 0.1 + alea() * 0.4, glisse: 1, suit: 1 }, seconde: { tenu: () => 1, pause: () => 0.3 }, metronome: { tenu: () => 1.5, pause: () => 0.2, glisse: 1 }, colle: { tenu: () => 60, pause: () => 0.1, glisse: 1 }, absent: { tenu: () => 0, pause: () => 1e9 },
};
function marteler(m, n, graine) {
  const s = J.creer(n, graine); J.lancer(s); let bas = false, t = 0.3 + (m.pause() > 1e6 ? 1e9 : 0), v = [0, 4]; while (!s.fini && s.tr < 900) {
    if (s.tr >= t) { if (bas) { J.lacher(s); bas = false; t = s.tr + m.pause(); } else { J.appuyer(s, Math.floor(alea() * s.opt.length)); bas = true; v = [(alea() - 0.5) * 6.4, 1 + alea() * 5]; t = s.tr + m.tenu(); if (m.suit) J.guider(s, (alea() - 0.5) * 6, -1 - alea() * 5); } }
    if (bas && m.glisse && (s.ph === 'saut' || s.ph === 'elan')) J.viser(s, s.mire.x + (v[0] - s.mire.x) * 0.05, s.mire.z + (v[1] - s.mire.z) * 0.05); J.pas(s, 1 / 120);
  } if (!s.fini) throw Error('marteleur sans fin'); return s;
}
const MED = [[2450, 'platine'], [2250, 'or'], [1875, 'argent'], [1000, 'bronze']], medaille = v => (MED.find(m => v >= m[0]) || [0, 'rien'])[1], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0, nm = 0; const parNiv = [], att = Array(24).fill(0), M = {};
  for (let i = 0; i < K; i++) { let elan = false; for (let n = DEP; n < DEP + 20; n++) {
    const s = partie(p, n, 5000 + i * 131 + n * 7, { elan }), S = J.score(s), v = S / (1 + n / 2); att[Math.min(23, n)]++; temps += s.tr; pts += S; const q = parNiv[n] = parNiv[n] || { j: 0, g: 0, t: 0, sc: [], e: 0 }; q.j++; q.t += s.tr; q.e += s.faits.length;
    if (!s.reussi) break; elan = v >= 2250; M[medaille(v)] = (M[medaille(v)] || 0) + 1; nm++; q.g++; q.sc.push(v); niv++;
  } }
  console.log(nom.padEnd(10), 'niveaux réussis', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le niveau 3 :', pc(att[2], K) + ' %, le 5 :', pc(att[4], K) + ' %, le 8 :', pc(att[7], K) + ' %, le 12 :', pc(att[11], K) + ' % | médailles :', MED.map(m => m[1] + ' ' + pc(M[m[1]] || 0, nm) + ' %').join(', '));
  console.log('   ' + parNiv.slice(DEP, DEP + 14).map((q, i) => { if (!q) return ''; const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${DEP + i + 1}: ${pc(q.g, q.j)}% ${Math.round(q.t / q.j)}s ${(q.e / q.j).toFixed(1)} éch. [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join('\n   ')); return parNiv;
}
if (require.main === module) {
  if (MODE === 'niveaux') { for (const k in PROFILS) { if (process.argv[4] && process.argv[4] !== k) continue; console.log(k); for (let n = +(process.env.DE || 1) - 1; n < +(process.env.A || 14); n++) { let r = 0, t = 0; const Q = {}, S = [], F = [[0, 0], [0, 0], [0, 0]]; let gp = 0, np = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 777 + i * 37 + n * 11); t += s.tr; if (s.reussi) { r++; S.push(J.score(s) / (1 + n / 2)); } for (const c in s.causes) Q[c] = (Q[c] || 0) + s.causes[c]; s.R3.forEach((q, j) => { F[j][0] += q[0]; F[j][1] += q[1]; }); gp += s.stats.points; np += s.faits.length; } S.sort((a, b) => a - b); const tot = Object.values(Q).reduce((a, b) => a + b, 0); console.log('  ' + String(n + 1).padStart(2), String(pc(r, K)).padStart(3) + ' %', Math.round(t / K) + ' s, médiane', Math.round(S[S.length >> 1] || 0), '| échanges gagnés', pc(gp, np) + ' %', '| frappes molles, bonnes, pile :', F.map(q => pc(q[0], F[0][0] + F[1][0] + F[2][0]) + ' % dont ' + pc(q[1], q[0]) + ' gagnantes').join(', '), '|', Object.entries(Q).sort((a, b) => b[1] - a[1]).map(([c, v]) => c + ' ' + pc(v, tot)).join(', ')); } } process.exit(0); }
  if (MODE === 'montee') {
    let faux = 0; const vus = {}, N = process.argv[4] ? +process.argv[4] : 12, D0 = +(process.env.DE || 1) - 1; let ko = 0; const med = L => L.sort((a, b) => a - b)[L.length >> 1] || 0;
    for (let n = 0; n < N; n++) {
      const T = J.tour(n), X = [...T.opt, ...['smash', 'feinte', 'lob', 'block-out'].slice(0, T.coups), ...['duo', 'contre', 'zones', 'voile', 'vent', 'appel', 'seq', 'or', 'corde'].filter(k => T[k]), T.bloc && 'contreurs ' + T.bloc].filter(Boolean), neuf = X.filter(x => !vus[x]); X.forEach(x => { vus[x] = 1; }); if (n < D0) continue;
      const jeu = (p, fautes) => { const S = [], t = [], e = [], l = []; let g = 0; for (let i = 0; i < K; i++) { const s = partie(p, n, 777 + i * 37 + n * 11, { fautes }); t.push(s.tr); faux += s.faux || 0; e.push(s.faits.length); if (s.reussi) { g++; S.push(J.score(s) / (1 + n / 2)); l.push(J.libre(s)); } } return { l: Math.round(med(l)), m: Math.round(med(S)), g: pc(g, K), t: med(t), e: med(e), or: pc(S.filter(v => v >= 2250).length, K), pl: pc(S.filter(v => v >= 2450).length, K) }; };
      const a = jeu(PILOTE), b = jeu(PILOTE, [2]), c = jeu(PILOTE, [2, 5]), m = jeu(PROFILS.moyen), d = jeu(PROFILS.adroit), x = jeu(PROFILS.expert); if (a.m < 2500 || c.m < 2250) ko++;
      console.log(String(n + 1).padStart(2), T.titre.padEnd(34), '| échanges (moyen)', String(m.e).padStart(2), '| but', T.but - (T.depart || 0), 'eux', T.eux - (T.depart || 0), '| neuf :', neuf.join(', ') || 'mélange', '| durée du moyen', Math.round(m.t) + ' s | sans faute', a.m, '(gagne ' + a.g + ' %, part libre ' + a.l + ') | une erreur', b.m, '| deux', c.m, '| or, platine : adroit', d.or, d.pl, 'expert', x.or, x.pl, '| médianes', m.m, d.m, x.m, '| réussite', m.g, d.g, x.g);
    } console.log('gains faux ou muets :', faux); process.exit(ko || faux ? 1 : 0);
  }
  if (MODE === 'blocage') { let m = 0, tot = 0, na = 0, ma = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.max); tot += s.tr; na += s.faits.length; } for (let n = 0; n < 30; n++) { const s = marteler(MARTEAUX.absent, n, n + 3); ma = Math.max(ma, s.tr); if (s.reussi) throw Error('un absent réussit le niveau ' + (n + 1)); } console.log('blocage :', na, 'points joués en', (tot / 3600).toFixed(1), 'h simulées, 30 niveaux, aucun match sans fin ; point le plus long', m.toFixed(1) + ' s ; match le plus long d\'un joueur absent', ma.toFixed(0) + ' s'); process.exit(m > 45 || ma > 150 ? 1 : 0); }
  if (MODE === 'marteleur') { let ko = 0; for (const k in MARTEAUX) { let r = 0, mx = 0, so = 0; for (let i = 0; i < K; i++) { const s = marteler(MARTEAUX[k], 0, 300 + i * 37), v = J.score(s); if (s.reussi) r++; mx = Math.max(mx, v); so += v; } console.log('marteleur', k.padEnd(10), 'réussit le niveau 1 :', (100 * r / K).toFixed(1) + ' %, score moyen', Math.round(so / K) + ', maximum', mx); if (r / K > 0.2 || so / K > 1200) ko = 1; } process.exit(ko); }
  if (MODE === 'repete') { for (const n of [3, 7, 9]) console.log('niveau', n + 1, ':', ['', 'feinte', 'smash', 'lob'].map(seul => { let r = 0, sc = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS.adroit, n, 40 + i * 31, { seul }); if (s.reussi) r++; sc += J.score(s) / (1 + n / 2); } return (seul ? seul + ' seul' : 'varie') + ' ' + pc(r, K) + ' %, score ' + Math.round(sc / K); }).join(' | ')); process.exit(0); }
  for (const k in PROFILS) if (!process.argv[5] || process.argv[5] === k) profil(k, PROFILS[k]);
}
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle le jeu, sel le joueur simulé.
const PROFILS_E = PROFILS;
module.exports = { partie, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel) { g = sel; const s = partie(p, n, graine); return { score: J.score(s), reussi: s.reussi, t: s.tr }; } } };
