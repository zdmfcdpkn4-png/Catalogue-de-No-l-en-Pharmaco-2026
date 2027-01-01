// Étalonnage du grand prix des chariots (arcade/jeux/chariots.js) par simulation, sans navigateur : des pilotes simulés enchaînent les courses jusqu'à
// leur premier échec. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/chariots-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/chariots-etalon.js niveaux [courses] [1,2,3]     chaque niveau seul : réussite, temps, style, points
// node outils/arcade/chariots-etalon.js marteleur [courses] [1,2]     ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/chariots-etalon.js preuve [courses] [niveaux]    rien ne se bloque : gestes au hasard, arrêt le plus long, course toujours finie
// node outils/arcade/chariots-etalon.js montee [courses] [niveaux]     ce qui grandit d'un niveau à l'autre, la course sans faute, avec une puis deux erreurs, quatre profils
// node outils/arcade/chariots-etalon.js regler [niveaux]               style, temps et avance de la course sans faute, à recopier dans REF
// node outils/arcade/chariots-etalon.js choisir [niveaux] [tirages] [courses]   ce que donne chaque tirage, pour remplir TIRAGES
// node outils/arcade/chariots-etalon.js score [courses]                le score du haut : il monte à chaque réussite annoncée, d'autant ; sous mille avant l'objectif
// Partout, la course est celle du jeu : même tirage à chaque essai (TIRAGES) ; seul le pilote varie. AU_HASARD=1 : un tirage neuf à chaque course.
const path = require('path'), graineNiveau = Function(require('fs').readFileSync(path.join(__dirname, '..', '..', 'arcade', 'socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(); globalThis.PharmacoSocle = { W: 360, graineNiveau }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.CHARIOTS || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'chariots.js'));
const J = PharmacoArcadeNiveaux.chariots._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sd : erreur de guidon ; ret (s) : retard du geste ; oubli : décisions manquées ; der : part des virages pris en dérapage ;
// dose : écart sur la seringue ; aveugle : part des obstacles pas vus à temps ; audace : part des tapis et passages tentés (relevée le 1er janvier : ils sont annoncés 62 m avant) ;
// plaque : part des plaques d'élan visées ; usage : chance, à chaque décision, de déclencher l'effet en réserve quand le moment s'y prête.
const PROFILS = {
  adroit: { rea: .07, sd: .1, ret: .05, oubli: .02, der: .97, dose: .07, aveugle: .04, audace: .97, plaque: .95, usage: .5 },
  moyen: { rea: .13, sd: .24, ret: .1, oubli: .1, der: .7, dose: .17, aveugle: .16, audace: .8, plaque: .7, usage: .2 },
  maladroit: { rea: .22, sd: .42, ret: .17, oubli: .22, der: .32, dose: .3, aveugle: .34, audace: .55, plaque: .4, usage: .06 },
};
function course(p, n, graine, f, mem, opt) {
  const ER = ((opt || {}).erreurs || []).slice(); let rate = -1;   // une erreur : le guidon reste droit et le dérapage lâché pendant quatre dixièmes de seconde, en plein virage
  const s = J.creer(n, graine, mem); let td = 0, file = [], b = 0, o = {}, vir = -1; s.pire = 0; const tirer = () => { o = { loin: p.loin || 1, dose: 1 + gauss() * p.dose * f, aveugle: alea() < p.aveugle * f, audace: alea() < p.audace, derape: alea() < p.der, plaque: alea() < p.plaque }; };
  tirer(); let gard = 0;
  while (!s.fini && gard++ < 40000) {
    if (s.inter) { J.suivante(s); td = 0; file = []; continue; } const k = Math.floor(s.j.z / 45); if (k !== vir) { vir = k; tirer(); }
    if (s.t >= td) { td = s.t + p.rea * f * (.6 + .8 * alea()); if (alea() >= p.oubli * f) { const c = J.conseil(s, o); b = b * .6 + gauss() * p.sd * f * .8; if (c.use && alea() < p.usage) s.use = true; file.push([s.t + p.ret * f, Math.max(-1, Math.min(1, c.dir + b)), c.der]); } }
    while (file.length && file[0][0] <= s.t) { const q = file.shift(); s.dir = q[1]; s.derape = q[2]; }
    if (ER.length && (s.im + s.j.z / s.L) / s.p.ms.length > ER[0] && Math.abs(J.lire(s.T.ku, s.j.z)) > .03) { ER.shift(); rate = s.t + .4; } if (s.t < rate) { s.dir = 0; s.derape = false; }
    J.unPas(s); if (opt && opt.log) opt.log(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0;
  } return s;
}
const MARTEAUX = {
  'rien': null, 'dérapage tenu sans cesse': s => { s.derape = true; }, 'dérapage à 6 coups par seconde': s => { s.derape = s.t * 6 % 1 < .5; }, 'dérapage à 1 coup par seconde': s => { s.derape = s.t % 1 < .85; },
  'guidon à fond à droite': s => { s.dir = 1; }, 'guidon à droite, dérapage tenu': s => { s.dir = 1; s.derape = true; },
  'effet martelé sans conduire': s => { s.use = true; },
  'touches au hasard': (s, m) => { if (s.t >= m.t) { m.t = s.t + .12 + alea() * .2; s.use = alea() < .3; s.dir = Math.floor(alea() * 3) - 1; s.derape = alea() < .5; } }, 'doigt agité partout': (s, m) => { if (s.t >= m.t) { m.t = s.t + .16; s.dir = alea() * 2 - 1; s.derape = alea() < .3; } },
  'zigzag régulier': s => { s.dir = Math.sign(Math.sin(s.t * 6)); s.derape = Math.sin(s.t * 3) > 0; }, 'petits zigzags sans déraper': s => { s.dir = .6 * Math.sign(Math.sin(s.t * 9)); },
};
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0 }; s.pire = 0; let k = 0; while (!s.fini && k++ < 60000) { if (s.inter) { J.suivante(s); m.t = 0; continue; } if (f) f(s, m); J.unPas(s); s.pire = Math.max(s.pire, s.immobile); s.evt.length = 0; } return s; }
// La course sans faute : un pilote qui, cinq fois par seconde, essaie quelques trajectoires sur une copie de la course, une seconde et demie devant lui, et garde la meilleure. Aucun hasard de geste.
function copie(s) { const k = q => Object.assign({}, q), c = Object.assign({}, s, { j: k(s.j), R: s.R.map(k), obs: s.obs.map(k), portes: s.portes.map(k), gates: s.gates.map(k), rc: s.rc.map(k), pl: s.pl.map(k), onde: s.onde && k(s.onde), alerte: s.alerte && k(s.alerte), st: k(s.st), champ: k(s.champ), evt: [], gains: [], mem: {}, h: () => .5, T: Object.assign({}, s.T, { vir: s.T.vir.map(k) }) }); return c; }
const ESSAIS = []; for (const b of [0, -.35, .35, -.8, .8]) for (const der of [1, 0]) ESSAIS.push({ b, der }); ESSAIS.push({ b: 0, der: 1, dose: .92 }, { b: 0, der: 1, loin: 1.7 }, { b: -.35, der: 1, loin: 1.7 }, { b: .35, der: 1, loin: 1.7 });
function mene(s, q, t) { if (Math.round(s.t * 60) % 3 === 0 || !s.cs) s.cs = J.conseil(s, { dose: q.dose || 1, audace: true, derape: !!q.der, loin: q.loin || 1 }); s.dir = Math.max(-1, Math.min(1, s.cs.dir + (t < .45 ? q.b : 0))); s.derape = s.cs.der; if (s.cs.use) { s.use = true; s.cs.use = false; } J.unPas(s); }
const PREVU = {};
function prevoir(n, graine, o) {
  o = o || {}; const cle = n + '/' + graine, plan = PREVU[cle] || [], neuf = !PREVU[cle], s = J.creer(n, graine, {}), ER = (o.erreurs || []).slice(); let q = ESSAIS[0], t0 = -9, k = 0, i = 0, rate = -1, libre = false; s.pire = 0;
  while (!s.fini && k++ < 40000) {
    if (s.inter) { J.suivante(s); s.cs = null; t0 = -9; continue; }
    if (s.dep <= 0 && s.t - t0 >= .2) { t0 = s.t; if (!neuf && !libre && i < plan.length) q = ESSAIS[plan[i++]]; else { let bv = -1e9, bi = 0; ESSAIS.forEach((e, l) => { const c = copie(s), f0 = c.fautes, st0 = c.style, m = c.im, lo = J.score; let t = 0; while (t < 1.5 && !c.fini && !c.inter && !c.finM) { mene(c, e, t); t += J.PAS; } const v = (c.finM ? c.L + 30 * (1.5 - t) : c.j.z) + .22 * (c.style - st0) - 60 * (c.fautes - f0) - (c.cause ? 500 : 0) - (l ? .05 : 0) + (c.surTapis ? 6 : 0) + (s.p.type === 'fragile' ? -6 * Math.max(0, Math.abs(c.bal) - .6) : 0); if (v > bv) { bv = v; bi = l; } }); q = ESSAIS[bi]; if (neuf) plan.push(bi); } }
    if (ER.length && (s.im + s.j.z / s.L) / s.p.ms.length > ER[0] && Math.abs(J.lire(s.T.ku, s.j.z)) > .03) { ER.shift(); rate = s.t + .4; libre = true; } if (s.t < rate) { s.dir = 0; s.derape = false; J.unPas(s); s.cs = null; } else mene(s, q, s.t - t0); if (o.log) o.log(s); s.evt.length = 0;
  } if (neuf) PREVU[cle] = plan; return s;
}
const formeDe = () => Math.max(.6, 1 + gauss() * .16), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, gr = n => process.env.AU_HASARD ? 1 + Math.floor(alea() * 1e9) : graineNiveau('chariots', n, J.TIRAGES[n] || 0), med = T => T.sort((a, b) => a - b)[Math.floor(T.length / 2)];
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle le jeu, sel le joueur simulé.
const PROFILS_E = Object.assign({ expert: { rea: .06, sd: .07, ret: .04, oubli: .01, der: .99, dose: .05, aveugle: .02, audace: .99, plaque: .99, usage: .7 } }, PROFILS);
module.exports = { course, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, gr, sel, forme) { g = sel; const s = course(p, n, gr, forme || formeDe(), {}); return { score: J.score(s), reussi: s.reussi, t: s.tt }; } } };
if (require.main === module) {
  const MODE = process.argv[2];
  const DIX = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], sansFaute = (n, gn, o) => prevoir(n, gn, o), pts = s => J.score(s) / s.p.coef;
  if (MODE === 'montee') {
    const K = +(process.argv[3] || 40); console.log('Scores ramenés au niveau 1 (or 2 250, platine 2 450). Profils : réussite, score médian des réussites, (part d\'or / de platine).');
    for (const n of nivs(process.argv[4], DIX)) {
      const p = J.plan(n), h = {}, s = sansFaute(n, gr(n), { log: s => { for (const q of s.obs) h[q.k] = h[q.k] || {}, h[q.k][s.im + '/' + q.id] = 1; } }), nb = k => h[k] ? Object.keys(h[k]).length : 0, v = L => { const s = sansFaute(n, gr(n), { erreurs: L }); return (s.reussi ? Math.round(pts(s)) : 'perdu') + ' (' + s.fautes + ')'; }, som = f => p.ms.reduce((a, m) => a + f(m), 0), L = som(m => m.tr.reduce((a, q) => a + q[0], 0)), F = [som(m => m.tr.filter(q => q[2]).length) + ' virages', p.ms.length > 1 && p.ms.length + ' manches', p.ms[0].riv && p.ms[0].riv.length + ' rivaux', som(m => (m.rc || []).length) && som(m => (m.rc || []).length) + ' tapis', som(m => (m.portes || []).length) && som(m => (m.portes || []).length) + ' portes', nb('bac') && nb('bac') / 3 + ' bacs', nb('robot') && nb('robot') + ' robots', nb('flaque') && nb('flaque') + ' flaques', nb('glace') && nb('glace') + ' verglas', nb('congere') && nb('congere') + ' congères', nb('dos') && nb('dos') + ' bosses', nb('ampoule') && nb('ampoule') + ' ampoules', nb('cone') + nb('carton') + ' cônes et cartons', p.ms[0].frein && 'frein et équilibre', p.ms[0].gates && p.ms[0].gates.length + ' portiques'].filter(Boolean);
      const PR = PROFILS_E; console.log(String(n + 1).padStart(2), p.titre, '|', L + ' m, ' + s.tt.toFixed(0) + ' s, ' + (L / s.tt * 3.6).toFixed(0) + ' km/h |', F.join(', '), '|', p.objectif);
      console.log('    sans faute', Math.round(pts(s)), '| une erreur (accrocs comptés)', v([.2]), v([.5]), v([.75]), '| deux', v([.2, .6]), v([.4, .75]), '|', ['maladroit', 'moyen', 'adroit', 'expert'].map(q => { const S = Array.from({ length: K }, () => course(PR[q], n, gr(n), formeDe(), {})), G = S.filter(s => s.reussi).map(pts); return q + ' ' + Math.round(100 * G.length / K) + '% ' + (G.length ? Math.round(med(G)) : '-') + ' (' + Math.round(100 * G.filter(v => v >= 2250).length / K) + '/' + Math.round(100 * G.filter(v => v >= 2450).length / K) + ')'; }).join(' | '));
    }
  } else if (MODE === 'regler') {
    for (const n of nivs(process.argv[3], DIX)) { const s = sansFaute(n, gr(n)); console.log(n + 1, 'style', Math.round(s.style), 'temps', s.tt.toFixed(1), 'avance', (s.avance || 0).toFixed(1), 'accrocs', s.fautes, 'place', s.place, 'manches', s.gagne, 'charge', s.charge, s.cause, Math.round(pts(s)), s.gains.map(q => q.join(' ')).join(', ')); }
  } else if (MODE === 'choisir') {
    const C = +(process.argv[4] || 8), K = +(process.argv[5] || 20); for (const n of nivs(process.argv[3], DIX)) for (let k = 0; k < C; k++) { const gn = graineNiveau('chariots', n, k), s = sansFaute(n, gn); console.log(n + 1, 'tirage', k, 'sans faute : style', Math.round(s.style), 'temps', s.tt.toFixed(1), 'avance', (s.avance || 0).toFixed(1), 'accrocs', s.fautes, 'place', s.place, 'manches', s.gagne, 'charge', s.charge, s.reussi ? '' : 'PERDU', '|', ['maladroit', 'moyen', 'adroit'].map(q => { let r = 0; const T = []; for (let i = 0; i < K; i++) { const s = course(PROFILS[q], n, gn, formeDe(), {}); r += s.reussi; T.push(s.p.type === 'fragile' ? s.charge : s.place); } return q + ' ' + Math.round(100 * r / K) + '% p' + med(T); }).join(', ')); }
  } else if (MODE === 'score') {
    let ko = 0, nb = 0; for (let n = 0; n < 14; n++) for (const q in PROFILS_E) for (let i = 0; i < +(process.argv[3] || 3); i++) { let der = 0; const s = course(PROFILS_E[q], n, gr(n), formeDe(), {}, { log: s => { let som = 0; for (const e of s.evt) if (e.g !== undefined && (e.k === 'style' || e.k === 'quart')) { som += e.g; nb++; if (e.g < 1 || !Number.isInteger(e.g)) ko++; } if (s.fini) som += s.gains.reduce((a, x) => a + x[1], 0); if (J.score(s) !== der + som) { ko++; if (ko < 5) console.log('écart', n + 1, q, J.score(s) - der, som, JSON.stringify(s.evt.map(e => e.k))); } if (J.score(s) < der) ko++; der = J.score(s); } }); if (s.reussi && der < 1000 * s.p.coef) ko++; }
    console.log(nb, 'gains annoncés suivis,', ko, 'défaut(s)'); process.exitCode = ko ? 1 : 0;
  } else if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, st = 0, sc = 0, mx = 0, do_ = 0, ch = 0; const T = [], Q = []; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, gr(n), formeDe(), {}); r += s.reussi; T.push(s.tt); Q.push(s.p.type === 'finale' ? s.placeF : s.p.type === 'lift' ? s.im + 1 : s.p.type === 'fragile' ? s.charge : s.place); st += s.style; do_ += s.st.doses; ch += s.nch; if (s.reussi) { const v = J.score(s) / s.p.coef; sc += v; mx = Math.max(mx, v); } } Q.sort((a, b) => a - b); L.push(`${nom} ${Math.round(100 * r / K)}% [${[.1, .25, .5, .75, .9].map(u => Q[Math.floor(u * (K - 1))]).join(' ')}] ${med(T).toFixed(1)}s st${Math.round(st / K)} d${(do_ / K).toFixed(1)} ch${(ch / K).toFixed(1)} ${r ? Math.round(sc / r) + ' (' + Math.round(mx) + ')' : '-'}`); } console.log(String(n + 1).padStart(2), J.plan(n).titre.slice(0, 14).padEnd(14), '|', L.join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 80); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], gr(n)), v = J.score(s) / s.p.coef; r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(32), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 40); let pire = 0, nb = 0, ko = 0; for (const n of nivs(process.argv[4], Array.from({ length: 20 }, (_, i) => i))) { const noms = Object.keys(MARTEAUX); for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n); nb++; pire = Math.max(pire, s.pire); if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.j.x)) ko++; } } console.log(nb, 'courses au hasard, arrêt le plus long', pire.toFixed(2), 's,', ko, 'anomalie(s)'); process.exit(ko || pire > 2 ? 1 : 0);
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, gr(n), f * (.92 + alea() * .16), mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.tt; temps += s.tt; const v = Math.min(3000 * s.p.coef, J.score(s)); pts += v; if (!s.reussi) break; r.g++; r.sc += v / s.p.coef; r.x = Math.max(r.x, v / s.p.coef); } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | ')); }
  }
}
