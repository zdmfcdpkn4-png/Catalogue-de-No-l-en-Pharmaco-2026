// Étalonnage de l'échappée du préparatoire (arcade/jeux/velo.js) par simulation, sans navigateur : des coureurs simulés enchaînent les étapes jusqu'à
// leur première élimination. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/velo-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, étape par étape (un profil par commande : à lancer en parallèle)
// node outils/arcade/velo-etalon.js niveaux [courses] [1,2,3] [profils]              chaque étape seule : réussite, place ou temps, durée, points de style, vitesses bien passées
// node outils/arcade/velo-etalon.js jauge [courses] [niveaux] [profil]               gérer la jauge FORCE paie-t-il ? même adresse, l'un la regarde, l'autre l'ignore ; et ce que vit le maladroit
// node outils/arcade/velo-etalon.js marteleur [courses] [niveaux]                    ce que gagne celui qui martèle, change de vitesse sans arrêt, garde le même braquet ou ne touche à rien
// node outils/arcade/velo-etalon.js preuve [courses] [niveaux]                       rien ne se bloque : gestes au hasard, arrêt le plus long doigt posé, course toujours finie
// node outils/arcade/velo-etalon.js trace <niveau> [profil] [graine]                 une course racontée toutes les deux secondes
// node outils/arcade/velo-etalon.js montee [courses] [niveaux]                       ce qui grandit d'un niveau à l'autre, la course sans faute, avec une puis deux petites erreurs, quatre profils
// node outils/arcade/velo-etalon.js regler [niveaux]                                 gestes, temps, points et passages de la course sans faute, à recopier dans REF, tp, pm et PASSAGES
// node outils/arcade/velo-etalon.js choisir <niveaux> [tirages] [courses]            ce que donne chaque tirage, pour remplir TIRAGES
// node outils/arcade/velo-etalon.js score [courses]                                  le score du haut : il monte à chaque réussite annoncée, d'autant ; sous mille avant l'objectif
// Partout, l'étape est celle du jeu : même tirage à chaque essai (TIRAGES) ; seul le coureur varie. AU_HASARD=1 : un tirage neuf à chaque course.
// REGLE='{"RV":{"force":30},"3":{"D":1.05}}' devant la commande : essaie des réglages sans toucher au jeu.
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'velo.js'));
const J = PharmacoArcadeNiveaux.velo._coeur; module.exports = {};
if (process.env.REGLE) { const q = JSON.parse(process.env.REGLE); Object.assign(J.RV, q.RV || {}); for (const k in q) if (k !== 'RV') Object.assign(J.ETAPES[k - 1], q[k]); }
const graineNiveau = Function(require('fs').readFileSync(path.join(__dirname, '..', '..', 'arcade', 'socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), graineDe = n => process.env.AU_HASARD ? 1 + Math.floor(alea() * 1e9) : graineNiveau('velo', n, J.TIRAGES[n] || 0);
let g = +(process.env.GRAINE || 20261226); const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// rea (s) : temps entre deux décisions ; sx (m) : erreur de placement ; tv (s) : retard à changer de vitesse ; ev (crans) : erreur de braquet ; oubli : part des décisions manquées ;
// (sous .16, l'arrondi au cran ne donnait jamais d'erreur : l'adroit et l'expert se trompent désormais d'un cran 7 et 2 fois sur cent) ; faux : attaques à contretemps, par décision ; tard (s) : retard à poser ou lever le doigt et le bouton ; prudent : marge de freinage ; panache : part des arrivées bras levés ; tri : bons choix au critérium et au keirin.
const PROFILS = {
  adroit: { rea: .15, sx: .16, tv: .25, ev: .28, oubli: .03, faux: 0, tard: .1, prudent: .02, panache: .5, tri: .85 },
  moyen: { rea: .25, sx: .36, tv: .7, ev: .42, oubli: .12, faux: .004, tard: .3, prudent: .05, panache: .1, tri: .5 },
  maladroit: { rea: .45, sx: .62, tv: 1.25, ev: .75, oubli: .28, faux: .015, tard: .55, prudent: .1, panache: 0, tri: .25 },
};
function course(p, n, graine, f, mem, log) {
  const s = J.creer(n, graine, mem || {}), o = { sourd: p.sourd, prudent: p.prudent * f, panache: alea() < p.panache, relais: 5.5 + gauss() * 1.2 * f * p.rea * 3, lignes: [0, 1, 2, 3].map(i => i === 3 || (alea() < p.tri ? i !== 1 : alea() < .6)) };
  let td = 0, tient = true, qt = -1, btn = false, qa = -1, vise = s.but, bx = 0, dv = 0, ev = gauss() * p.ev * f, forcee = -1; s.pire = 0; if (s.p.fixe) { s.vit = alea() < .5 + p.tri * .4 ? 1 : alea() < .5 ? 0 : 2; s.choix = 0; }
  // Une petite erreur : au changement de pente choisi (rang dans la route), deux crans de travers pendant près d'une seconde ; sans changement de pente, une roue lâchée un instant.
  const rate = (p.erreurs || []).map(u => s.T.chg.length ? Math.round(u * (s.T.chg.length - 1)) : u);
  while (!s.fini) {
    if (s.t >= td) {
      td = s.t + p.rea * (.7 + .6 * alea()); if (alea() >= p.oubli * f || s.t < .4) {
        // Qui ignore la jauge décide comme si ses jambes étaient toujours pleines.
        const c = J.conseil(s, o); if (rate.length) { if (s.T.chg.length) { if (s.jg && s.jg.tot < .8 && rate.includes(s.ic) && !s.p.fixe) c.vit += c.vit > 3 ? -2 : 2; } else if (rate.some(u => s.j.z > u * s.p.L && s.j.z < u * s.p.L + 26)) c.tient = c.btn = false; } bx = bx * .5 + gauss() * p.sx * f * .85; vise = c.x + bx; const e = c.vit + Math.round(ev) - s.vit;
        if (e) { if (!dv) dv = s.t + p.tv * f * (.6 + .8 * alea()); if (s.t >= dv) { J.vitesse(s, e); dv = Math.abs(e) > 1 ? s.t + .12 + p.tv * .15 : 0; ev = gauss() * p.ev * f; } } else dv = 0;
        if (c.tient !== tient && qt < 0) qt = s.t + p.tard * f * (.5 + alea()); if (qt >= 0 && s.t >= qt) { tient = c.tient; qt = -1; } if (c.btn !== btn && qa < 0) qa = s.t + p.tard * f * (.5 + alea()); if (qa >= 0 && s.t >= qa) { btn = c.btn; qa = -1; } if (alea() < p.faux * f) forcee = s.t + 1.4;
      }
    }
    if (s.vue === 'dos') s.but += Math.max(-9 * J.PAS, Math.min(9 * J.PAS, vise - s.but)); if (tient) J.appui(s); else J.relache(s); s.veut = btn || s.t < forcee; J.unPas(s); s.pire = Math.max(s.pire, s.immobile); if (log) log(s); s.evt.length = 0;
  }
  return s;
}
// Les marteleurs : aucun ne regarde la route. s.tient : doigt posé ; vitesse : un cran.
const parfois = (s, m, d, f) => { if (s.t >= m.t) { m.t = s.t + d * (.6 + .8 * alea()); f(); } }, MARTEAUX = {
  'rien': null,
  'doigt tenu, jamais de vitesse': s => { J.appui(s); },
  'doigt tapoté, jamais de vitesse': s => { (s.t * 5 % 1) < .5 ? J.appui(s) : J.relache(s); },
  'vitesses sans arrêt, une en haut une en bas': (s, m) => { J.appui(s); parfois(s, m, .12, () => { m.k = !m.k; J.vitesse(s, m.k ? 1 : -1); }); },
  'vitesses au hasard': (s, m) => { J.appui(s); parfois(s, m, .4, () => J.vitesse(s, alea() < .5 ? 1 : -1)); },
  'attaque tenue sans cesse': s => { J.appui(s); s.veut = true; },
  'attaque à 8 coups par seconde': s => { J.appui(s); s.veut = (s.t * 8 % 1) < .5; },
  'doigt partout': (s, m) => { parfois(s, m, .2, () => { alea() < .75 ? J.appui(s) : J.relache(s); if (alea() < .5) J.vitesse(s, alea() < .5 ? 1 : -1); s.but = (alea() - .5) * 2 * s.p.demi; s.veut = alea() < .3; }); },
};
for (const b of [3, 4, 5, 6]) MARTEAUX['doigt tenu, toujours la vitesse ' + (b + 1)] = s => { J.appui(s); if (s.vit !== b && !s.p.fixe) J.vitesse(s, b - s.vit); };
function marteler(n, f, graine) { const s = J.creer(n, graine, {}), m = { t: 0, k: 0 }; s.pire = 0; let arret = 0; while (!s.fini) { if (f) f(s, m); const z = s.j.z; J.unPas(s); arret = s.tient && s.j.z - z < 1e-6 ? arret + J.PAS : 0; s.pire = Math.max(s.pire, arret); s.evt.length = 0; } return s; }
const formeDe = () => Math.max(.6, 1 + gauss() * .18), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, TOUS = Array.from({ length: J.ETAPES.length }, (_, i) => i), ramene = s => Math.min(3000, J.score(s) / s.p.coef);
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { rea: .125, sx: .115, tv: .19, ev: .22, oubli: .02, faux: 0, tard: .075, prudent: .012, panache: .6, tri: .92 };
// La course sans faute : le bon conseil suivi sans retard ni écart. Elle ne dépend d'aucun hasard.
const PARFAIT = { rea: .05, sx: 0, tv: .05, ev: 0, oubli: 0, faux: 0, tard: 0, prudent: 0, panache: 1, tri: 1.25 };   // tri au-delà de 1 : sur la piste, il part toujours sur la vitesse du milieu, la bonne
const equite = { PROFILS: Object.assign({ expert: EXPERT }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = course(p, n, graine, f || formeDe(), {}); return { score: Math.min(J.score(s), Math.floor(3000 * s.p.coef / 10) * 10), reussi: s.reussi, t: s.t }; } };
module.exports = { course, PROFILS, PARFAIT, J, equite };
if (require.main === module) {
  const MODE = process.argv[2];
  const med = L => L.length ? L.slice().sort((a, b) => a - b)[L.length >> 1] : 0, qt = (L, u) => L.slice().sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(u * L.length))], TOUTES = Object.assign({}, { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT });
  if (MODE === 'montee') {
    const K = +(process.argv[3] || 40), DIT = { groupe: 'peloton', col: 'col', clm: 'chrono seul', descente: 'descente', bordure: 'éventails', equipe: 'relais', crit: 'sprints', keirin: 'piste' }; let av = null; console.log('Scores ramenés au niveau 1 (or 2 250, platine 2 450). Profils : réussite, score médian des réussites, part d\'or et de platine.');
    for (const n of nivs(process.argv[4], TOUS)) {
      const p = J.plan(n), S9 = Array.from({ length: 7 }, () => course(PARFAIT, n, graineDe(n), 1, {})).sort((a, b) => J.score(a) - J.score(b)), s = S9[3], e1 = [.2, .4, .6, .8].map(u => ramene(course(Object.assign({}, PARFAIT, { erreurs: [u] }), n, graineDe(n), 1, {}))), e2 = [[.25, .7], [.4, .85]].map(u => ramene(course(Object.assign({}, PARFAIT, { erreurs: u }), n, graineDe(n), 1, {}))), ob = {}; for (const o of s.obs) ob[o.k] = (ob[o.k] || 0) + 1;
      const F = [DIT[p.type], p.vues.length > 1 ? 'deux vues' : p.vue === 'dos' ? 'de derrière' : 'de profil', (p.pav || []).length && p.pav.length + ' secteurs pavés', (p.som || []).length && p.som.length + ' sommets', ob.musette && 'musette', ob.trou && 'trous', ob.flaque && 'flaques', ob.glace && 'verglas', ob.bidon && 'bidons', p.vent && 'vent tournant', p.sprint && 'sprint'].filter(Boolean);
      console.log(String(n + 1).padStart(2), p.titre, '|', p.L + ' m,', s.T.chg.length + s.virs.filter(() => p.vue === 'dos').length, 'pentes et virages,', s.t.toFixed(0) + ' s,', (p.L / s.t).toFixed(1) + ' m/s, vert', p.vert.join('-'), '|', F.join(', '), '|', p.objectif);
      const L = Object.keys(TOUTES).map(q => { const S = Array.from({ length: K }, () => course(TOUTES[q], n, graineDe(n), formeDe(), {})), G = S.filter(s => s.reussi).map(ramene); return q + ' ' + Math.round(100 * G.length / K) + '% ' + Math.round(med(G)) + ' (' + Math.round(100 * G.filter(v => v >= 2250).length / K) + '/' + Math.round(100 * G.filter(v => v >= 2450).length / K) + ')'; });
      console.log('    sans faute', Math.round(ramene(s)), '(' + Math.round(ramene(S9[0])) + ' à ' + Math.round(ramene(S9[6])) + ')', '| une erreur', e1.map(Math.round).join(' '), '| deux', e2.map(Math.round).join(' '), '|', L.join(' | '));
    }
  } else if (MODE === 'regler') {
    for (const n of nivs(process.argv[3], TOUS)) for (let fois = 0; fois < 3; fois++) { const P = []; const s = course(PARFAIT, n, graineDe(n), 1, {}, s => { while (P.length < 10 && s.j.z >= s.p.L * P.length / 10) P.push(s.t); }); P.push(s.t); console.log(n + 1, 'gestes', Math.round(s.style), '| braquet', (s.bonB / Math.max(.1, s.roule)).toFixed(3), '| temps', (s.t + s.pen).toFixed(1), '| écarts', s.ecarts, '| place', s.place, '| points', s.pts, '| réserve', Math.round(s.res), '| score', Math.round(ramene(s)), '|', s.gains.map(q => q.join(' ')).join(', '), s.p.tq ? '| passages ' + P.map(x => +(x / s.t).toFixed(3)).join(', ') : ''); }
  } else if (MODE === 'choisir') {
    const C = +(process.argv[4] || 6), K = +(process.argv[5] || 20); for (const n of nivs(process.argv[3], TOUS)) { console.log('niveau', n + 1, J.plan(n).objectif); for (let k = 0; k < C; k++) { const gr = graineNiveau('velo', n, k), s = course(PARFAIT, n, gr, 1, {}), res = s => s.p.tq ? s.t + s.pen : s.p.type === 'crit' ? s.pts : s.place; console.log('  tirage', k, 'sans faute', (+res(s)).toFixed(s.p.tq ? 1 : 0), 'gestes', Math.round(s.style), '|', ['maladroit', 'moyen', 'adroit'].map(q => { const S = Array.from({ length: K }, () => course(PROFILS[q], n, gr, formeDe(), {})), T = S.map(res); return q + ' ' + Math.round(100 * S.filter(s => s.reussi).length / K) + '% [' + [.1, .25, .5, .75, .9].map(u => (+qt(T, u)).toFixed(s.p.tq ? 1 : 0)).join(' ') + ']'; }).join(' | ')); } }
  } else if (MODE === 'score') {
    let ko = 0, nb = 0; const BON = /^(passe2|musette|corde|secteur|sommet|inter|ligne|eventail|relais|punit|passe|rafale|quart|abri)$/; for (const n of nivs(process.argv[4], TOUS)) for (const q in TOUTES) for (let i = 0; i < +(process.argv[3] || 4); i++) { let der = 0; const s = course(TOUTES[q], n, graineDe(n), formeDe(), {}, s => { let som = 0; for (const e of s.evt) if (BON.test(e.k) && e.g !== undefined) { som += e.g; if (e.g > 0) nb++; else if (e.k !== 'sommet' && e.k !== 'ligne' && e.k !== 'inter') ko++; } const fin = s.fini ? s.gains.reduce((a, x) => a + x[1], 0) : 0; if (J.score(s) !== der + som + fin) { ko++; if (ko < 6) console.log('écart', n + 1, q, s.t.toFixed(1), J.score(s) - der, som, fin, s.evt.map(e => e.k + ':' + e.g).join(' ')); } if (J.score(s) < der) ko++; der = J.score(s); if (!Number.isInteger(der)) ko++; }); if (s.reussi !== s.acquis || s.reussi && der < 1000 * s.p.coef) ko++; }
    console.log(nb, 'gains annoncés suivis,', ko, 'défaut(s)'); process.exitCode = ko ? 1 : 0;
  } else if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 40); for (const n of nivs(process.argv[4], TOUS)) { const p = J.plan(n), L = []; for (const nom of (process.argv[5] || 'maladroit,moyen,adroit').split(',')) { let r = 0, st = 0, ge = 0, pd = 0; const T = [], D = [], S = []; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, graineDe(n), formeDe(), {}); r += s.reussi; T.push(p.tq ? s.t + s.pen : p.type === 'crit' ? s.pts : s.place); D.push(s.t); st += s.style; ge += s.parf; pd += s.pieds || 0; if (s.reussi) S.push(ramene(s)); } T.sort((a, b) => a - b); D.sort((a, b) => a - b); S.sort((a, b) => a - b); const q = u => T[Math.floor(u * (T.length - 1))], part = m => S.length ? Math.round(100 * S.filter(v => v >= m).length / S.length) : 0; L.push(`${nom.slice(0, 5)} ${Math.round(100 * r / K)}% [${[.1, .5, .9].map(u => p.tq ? q(u).toFixed(1) : q(u)).join(' ')}] ${Math.round(D[K >> 1])}s bien passées ${(ge / K).toFixed(1)}${pd ? ' pied ' + (pd / K).toFixed(1) : ''} score ${S.length ? Math.round(S.reduce((a, b) => a + b) / S.length) : '-'} or ${part(2250)}% platine ${part(2450)}%`); } console.log(String(n + 1).padStart(2), p.type.padEnd(8), p.tq || p.but, '|', L.join(' | ')); }
  } else if (MODE === 'jauge') {
    const K = +(process.argv[3] || 40), nom = process.argv[5] || 'moyen'; for (const n of nivs(process.argv[4], TOUS)) { const L = [], p = J.plan(n); for (const [dit, q] of [['regarde', PROFILS[nom]], ['ignore', Object.assign({}, PROFILS[nom], { sourd: 1 })], ['maladroit', PROFILS.maladroit]]) { let r = 0, v = 0, ro = 0, tr = 0, t = 0; const T = []; for (let i = 0; i < K; i++) { let av = false; const s = course(q, n, graineDe(n), formeDe(), {}, s => { if (s.rouge) tr += J.PAS; if (s.rouge && !av) ro++; av = s.rouge; }); r += s.reussi; v += ramene(s); t += s.t; T.push(p.tq ? s.t + s.pen : p.type === 'crit' ? s.pts : s.place); } T.sort((a, b) => a - b); L.push(`${dit} ${Math.round(100 * r / K)}% médiane ${p.tq ? T[K >> 1].toFixed(1) : T[K >> 1]} score ${Math.round(v / K)} cuit ${(ro / K).toFixed(1)} fois, ${Math.round(100 * tr / t)}% du temps`); } console.log(String(n + 1).padStart(2), p.type.padEnd(8), '|', L.join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 30); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graineDe(n)), v = ramene(s); r += s.reussi; t += v; mx = Math.max(mx, v); } const ko = n === 0 && (r / K > .2 || t / K > 1200); if (ko) mal++; console.log(ko ? 'KO' : 'ok', 'niveau', n + 1, nom.padEnd(44), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K), ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 24); let pire = 0, nb = 0, ko = 0; for (const n of nivs(process.argv[4], Array.from({ length: 24 }, (_, i) => i))) { let pn = 0; for (let i = 0; i < K; i++) { const noms = Object.keys(MARTEAUX), k = i % (noms.length - 1) + 1, s = marteler(n, MARTEAUX[noms[k]], 7 + i * 131 + n); nb++; pn = Math.max(pn, s.pire); if (!(s.t <= s.p.tmax + .1) || !Number.isFinite(J.score(s))) ko++; } pire = Math.max(pire, pn); console.log('niveau', n + 1, 'arrêt le plus long', pn.toFixed(2), 's'); } console.log(nb, 'courses au hasard, arrêt le plus long', pire.toFixed(2), 's,', ko, 'anomalie(s)'); process.exit(ko || pire > 2 ? 1 : 0);
  } else if (MODE === 'trace') {
    let q = 0; const s = course(PROFILS[process.argv[4] || 'adroit'], process.argv[3] - 1, +(process.argv[5] || 5), 1, {}, s => { const E = s.evt.filter(e => !/^passe$/.test(e.k)).map(e => e.k + (e.parfait ? '*' : '') + (e.gros !== undefined ? (e.gros ? ' dur' : ' petit') : '')); if (s.t < q && !E.length) return; if (s.t >= q) q += 2; const der = s.R.map(r => s.j.z - r.z).filter(d => d > 0).sort((a, b) => a - b)[0]; console.log(s.t.toFixed(1), 'z' + s.j.z.toFixed(0), 'pente ' + (s.pente * 100).toFixed(1), 'v' + s.j.v.toFixed(1), 'vit ' + (s.vit + 1), 'tr/min ' + s.cad.toFixed(0), 'W ' + s.w.toFixed(1), 'jambes ' + s.res.toFixed(0), 'place ' + s.place, 'suivant à ' + (der === undefined ? '-' : der.toFixed(0)), s.att ? 'ATTAQUE' : '', s.tient ? '' : 'libre', 'x' + s.mult, E.join(' ')); }); console.log(s.reussi, s.t.toFixed(1), s.place, Math.round(ramene(s)));
  } else {
    const K = +(MODE || 60);
    for (const nom of ['maladroit', 'moyen', 'adroit']) {
      if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, reus = 0, or = 0, plat = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(), mem = {}; for (let n = 0; n < 24; n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, graineDe(n), f * (.9 + alea() * .2), mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.t; temps += s.t; const v = ramene(s); pts += v * s.p.coef; if (!s.reussi) break; r.g++; reus++; if (v >= 2250) or++; if (v >= 2450) plat++; r.sc += v; r.x = Math.max(r.x, v); } }
      console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| réussites en or ou mieux', Math.round(100 * or / reus) + ' %, platine', Math.round(100 * plat / reus) + ' % | atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | '));
    }
  }
}
