// Étalonnage du sprint du couloir (arcade/jeux/haies.js) par simulation, sans navigateur. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/haies-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/haies-etalon.js marteau [parcours]                              appuis à cadence fixe ou au hasard sur le premier niveau
// node outils/arcade/haies-etalon.js temps [parcours par niveau]                     temps d'arrivée au-delà de l'allure de référence, pour régler m
// node outils/arcade/haies-etalon.js preuve [parcours par niveau] [niveaux]          tout obstacle est franchissable : un coureur exact ne tombe jamais, par le bas comme par le haut,
//                                                                                   et la tolérance la plus étroite est mesurée ; rien ne se bloque
// node outils/arcade/haies-etalon.js lisible [tirages]                            jamais deux gestes contraires dans la même seconde, rien sous le passage haut, aucune séquence perdue
// node outils/arcade/haies-etalon.js montee [parties par profil] [niveaux : 1-10]    étapes, fonctions, vitesse, durée, course sans faute, puis avec une et deux petites erreurs (geste hors du vert) ou un choc, et les quatre profils
// node outils/arcade/haies-etalon.js score                                          le score du haut : chaque réussite l'augmente du nombre affiché, sous 1 000 x coefficient avant l'arrivée, et la somme des gains fait le score
// node outils/arcade/haies-etalon.js retard [parties]                               les profils avec un doigt en retard de 0, 40 et 80 ms, juge recentré ou non
const path = require('path'); globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = {};
require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'haies.js'));
const J = PharmacoArcadeNiveaux.haies._coeur, graineNiveau = Function(require('fs').readFileSync(path.join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), GR = n => graineNiveau('haies', n, J.TIRAGES[n] || 0);   // la graine du jeu : même parcours pour tous
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// sig (s) : erreur sur l'instant du geste ; oubli : part des obstacles vus trop tard ; confond : part des gestes pris pour un autre (saut pour glissade, bref pour tenu) ;
// bref : part des petits sauts choisis pour le risque ; ras (s) : décalage cherché pour passer de justesse ; salto : part des grands sauts avec salto ; haut : part des passages hauts tentés ; cueille : part des flacons d'or et bonus tentés.
const PROFILS = {
  exact: { sig: 0, oubli: 0, confond: 0, bref: 0, ras: 0, salto: 0, cueille: 0, canon: 1, haut: 0 },
  haut: { sig: 0, oubli: 0, confond: 0, bref: 0, ras: 0, salto: 0, cueille: 0, canon: 1, haut: 1 },
  adroit: { sig: .036, oubli: .005, confond: .01, bref: .6, ras: .035, salto: .7, cueille: .6, canon: .6, haut: .7 },
  moyen: { sig: .068, oubli: .02, confond: .035, bref: .4, ras: 0, salto: .25, cueille: .35, canon: .3, haut: .4 },
  maladroit: { sig: .11, oubli: .05, confond: .08, bref: .25, ras: 0, salto: .05, cueille: .1, canon: .1, haut: .2 },
};
// q.mou : rangs des obstacles pris hors du vert ; q.rate : obstacles heurtés ; q.retard (s) : le doigt arrive après l'intention ; q.voir(s, évènements) : à chaque pas
function course(p, n, graine, forme, large, elan, q0) {
  const Q = q0 || {}, s = J.creer(n, graine, elan, Q.retards), file = [], J0 = J; let k = 0;
  return courir(Object.assign({}, J0, Q.retard ? { sauter: (s, on) => file.push([s.t + Q.retard, 'sauter', on]), glisser: (s, on) => file.push([s.t + Q.retard, 'glisser', on]), decaler: (s, d) => file.push([s.t + Q.retard, 'decaler', d]) } : null), p, n, forme, large, s, Q, () => { while (file[k] && file[k][0] <= s.t) { J0[file[k][1]](s, file[k][2]); k++; } });
}
function courir(J, p, n, forme, large, s, Q, livrer) {
  const canon = alea() < (p.canon || 0) ? .12 + .2 * alea() : 0; let parti = !canon; if (large) s.p.temps = large; let vu = null, err = 0, plan = null, lacher = -1, lacherG = -1, tour = -1, tient = false, fileA = 1, min = 9, immobile = 0, pire = 0, bonus = null, monte = alea() < p.haut ? 1 : 0; const errH = gauss() * p.sig * forme;
  while (!s.fini) {
    if (!parti && s.attente <= 0 && s.t >= canon) { parti = true; J.sauter(s, true); J.sauter(s, false); }
    const bref = plan ? plan.bref : false, c = J.conseil(s, bref);
    if (c && c.o !== vu) {
      vu = c.o; const dur = 1 + Math.max(0, s.p.v - 195) / 260;                       // plus on file, moins on est précis
      plan = { bref: alea() < p.bref, faux: alea() < p.confond * dur * (vu.aide ? .5 : 1), tard: alea() < p.oubli * dur, fait: false }; err = gauss() * p.sig * forme * dur;
      if (Q.mou && Q.mou.includes(vu.i)) err = .05; if (Q.rate && Q.rate.includes(vu.i)) plan.fait = true;
      bonus = null; if (p.cueille) for (let i = s.f; i < s.F.length && s.F[i].x < vu.x; i++) { const f = s.F[i]; if (f.k !== 'f' && !f.pris && f.x - s.x > .5 * s.v && vu.x - f.x > .62 * s.v && alea() < p.cueille) { bonus = f; break; } }
    }
    if (monte && s.sol && s.arret <= 0) { const q = J.tremplin(s); if (q && q.dans + errH <= 0) { monte = 0; J.sauter(s, true); lacher = s.t + .05; } }
    if (bonus && s.sol && s.arret <= 0 && (bonus.x - s.x) / Math.max(1, s.v) < .2) { bonus = null; J.sauter(s, true); lacher = s.t + .05; }
    // Les gestes neufs : la luge se guide en continu ; la poignée se tient jusqu'au lâcher ; un écart de file manqué se retente.
    if (c && c.t === 'guide' && c.dans < (plan.tard ? .1 : .45)) J.guider(s, c.o.z + err * 230 + (plan.faux ? 30 : 0));
    if (tient && !s.rail && s.sol && s.t - tient > .2) { tient = false; J.sauter(s, false); } if (c && c.t === 'file' && plan.fait && s.file !== fileA) { plan.fait = false; fileA = s.file; }
    if (c && !plan.fait && s.arret <= 0 && c.t !== 'guide') {
      min = Math.min(min, c.marge); let q = err; if (plan.tard) q += .22; if (p.ras) q += (c.o.bas ? .03 : c.o.sol ? 0 : (c.marge - .02) * .55) * (c.o.i % 3 === 1 ? 1 : 0);
      if (c.dans + q <= 0) {
        plan.fait = true; let saut = c.t === 'saut', grand = c.grand; if (plan.faux && !c.o.sq) { if (s.p.glisse && alea() < .5) saut = !saut; else grand = !grand; }
        if (c.t === 'file') { fileA = s.file; J.decaler(s, plan.faux && s.seq && s.seq.nb === 3 ? -c.vers : c.vers); }
        else if (c.t === 'lache') { tient = false; lacher = -1; J.sauter(s, false); }
        else if (c.t === 'tape' || c.t === 'droite' || c.t === 'gauche') { if ((c.t === 'gauche') !== (plan.faux && c.t !== 'tape')) { J.glisser(s, true); lacherG = s.t + .05; } else { J.sauter(s, true); lacher = s.t + .05; } }
        else if (c.o.long) { J.glisser(s, false); J.sauter(s, true); lacher = -1; if (c.o.k === 'rail') tient = s.t; else lacher = s.t + .3; }
        else if (saut) { J.glisser(s, false); J.sauter(s, true); lacher = s.t + (grand ? .4 : .06); if (grand && alea() < p.salto) tour = s.t + .33; }
        else { J.glisser(s, true); lacherG = s.t + .3; }
      }
    }
    if (tour > 0 && s.t >= tour - .03 && s.t < tour && s.tenu) J.sauter(s, false);
    if (tour > 0 && s.t >= tour) { tour = -1; if (!s.sol) { J.sauter(s, true); lacher = s.t + .05; } }
    if (lacher > 0 && s.t >= lacher) { J.sauter(s, false); lacher = -1; }
    if (lacherG > 0 && s.t >= lacherG) { J.glisser(s, false); lacherG = -1; }
    const x = s.x; livrer(); J.pas(s, J.PAS); if (Q.voir) Q.voir(s, s.evt); immobile = s.x > x ? 0 : immobile + J.PAS; pire = Math.max(pire, immobile); for (const e of s.evt) if (e.k === 'choc') s.nch = (s.nch || 0) + 1; s.evt.length = 0;
  }
  s.min = min; s.pire = pire; s.duree = s.t; return s;
}
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { sig: .026, oubli: .003, confond: .006, bref: .65, ras: .035, salto: .8, cueille: .7, canon: .75, haut: .8 };
const equite = { PROFILS: { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = course(p, n, graine, f || Math.max(.6, 1 + gauss() * .2)); return { score: J.score(s), reussi: s.reussi, t: s.t }; } };
module.exports = { course, PROFILS, J, equite };
if (require.main === module) {
  if (process.argv[2] === 'preuve') {
    const K = +(process.argv[3] || 300), NV = +(process.argv[4] || 20); let ko = 0, tot = 0, obs = 0;
    for (let n = 0; n < NV; n++) { let ch = 0, min = 9, per = 0, pire = 0, vises = 0, montes = 0; const T = {}; for (let i = 0; i < K; i++) { const s = course(i % 2 ? PROFILS.haut : PROFILS.exact, n, 17 + i * 7919 + n, 1); tot++; if (i % 2 && s.H) { vises++; montes += s.st.haut; } obs += s.st.franchis; if (s.nch) { ch += s.nch; for (const o of s.L) if (o.touche) T[o.k + (o.duo ? '+' : '')] = (T[o.k + (o.duo ? '+' : '')] || 0) + 1; } if (s.L.some(o => o.sq && o.touche)) ch++; if (!s.reussi) per++; min = Math.min(min, s.min); pire = Math.max(pire, s.pire); } if (ch || per || montes < vises) ko++; console.log('niveau', n + 1, ':', ch, 'chute(s) en', K, 'parcours, non finis', per, '| tolérance la plus étroite : ±' + Math.round(min * 1000), 'ms | arrêt le plus long', pire.toFixed(2), 's | passages hauts', montes + '/' + vises, JSON.stringify(T)); }
    // Rien ne se bloque : appuis au hasard et joueur immobile, la course finit toujours et l'arrêt ne dure jamais deux secondes.
    let pire = 0, long = 0; for (let n = 0; n < NV; n++) for (let i = 0; i < 40; i++) { const s = J.creer(n, 5 + i * 31 + n); let im = 0; while (!s.fini) { if (i && alea() < .03) J.sauter(s, alea() < .5); if (i && alea() < .02) J.glisser(s, alea() < .5); const x = s.x; J.pas(s, J.PAS); im = s.x > x ? 0 : im + J.PAS; pire = Math.max(pire, im); s.evt.length = 0; } long = Math.max(long, s.t - s.p.temps); }
    console.log(tot, 'parcours exacts,', obs, 'obstacles franchis ; au hasard : arrêt le plus long', pire.toFixed(2), 's, dépassement', long.toFixed(2), 's'); process.exit(ko || pire > 2 ? 1 : 0);
  }
  // Lisible : jamais deux gestes contraires dans la même seconde, rien à franchir sous un plafond, aucun vent dans une séquence ; sur le parcours du jeu et sur d'autres tirages.
  if (process.argv[2] === 'lisible') {
    const K = +(process.argv[3] || 200), NV = 22; let ko = 0, paires = 0, min = 9; const dit = m => { if (ko++ < 12) console.log('KO', m); };
    for (let n = 0; n < NV; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, i ? 17 + i * 7919 + n : GR(n)), v = s.p.vref, G = o => ({ lache: 'saut', tape: 'saut', droite: 'saut', gauche: 'saut' }[J.quel(o)] || J.quel(o)); if (s.S.length !== (s.p.q || []).length && !i) dit(`niveau ${n + 1} : ${s.S.length} séquence(s) posée(s) sur ${s.p.q.length}`);
      s.L.forEach((o, j) => { const q = s.L[j + 1]; if (q && G(o) !== G(q)) { paires++; const e = (q.x - o.x - o.w) / v; min = Math.min(min, e); if (e < 1 && !(o.sq && o.sq === q.sq)) dit(`niveau ${n + 1}, tirage ${i} : ${o.k} puis ${q.k} à ${e.toFixed(2)} s`); } if (s.H && o.x + o.w > s.H.xt - .5 * v && o.x < s.H.x1 + .5 * v) dit(`niveau ${n + 1} : ${o.k} sous ou contre le passage haut`); });
      for (const S of s.S) { for (const z of s.Z) if (z.x < S.x1 && z.x + z.w > S.x0) dit(`niveau ${n + 1} : ${z.k} pendant ${S.k}`); for (const o of s.L) if (!o.sq && o.x < S.x1 && o.x + o.w > S.x0) dit(`niveau ${n + 1} : ${o.k} dans ${S.k}`); } }
    console.log(NV, 'niveaux x', K, 'tirages :', paires, 'passages d\'un geste à un autre, le plus serré', min.toFixed(2), 's,', ko, 'défaut(s)'); process.exit(ko ? 1 : 0);
  }
  // Marteler : cadence fixe ou au hasard, une touche ou les deux ; le premier niveau doit résister.
  if (process.argv[2] === 'marteau') {
    const K = +(process.argv[3] || 200); let pire = 0; for (const [nom, c] of [['0,15 s', .15], ['0,25 s', .25], ['0,4 s', .4], ['0,55 s', .55], ['0,7 s', .7], ['1 s', 1], ['au hasard', 0], ['tenu', 9]]) { let g = 0, sc = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, GR(0)); s.attente = .9 + .5 * alea(); let pro = 0, bas = false, T = 0; while (!s.fini) { T += J.PAS; if (T >= pro) { bas = !bas; J.sauter(s, bas); pro = T + (c ? c / 2 : .04 + .5 * alea()); } J.pas(s, J.PAS); s.evt.length = 0; } if (s.reussi) g++; const q = J.score(s); sc += q; mx = Math.max(mx, q); } pire = Math.max(pire, g / K); console.log('marteau', nom, ': réussit', Math.round(100 * g / K), '%, score moyen', Math.round(sc / K), ', au plus', mx); } process.exit(pire > .2 ? 1 : 0);
  }
  if (process.argv[2] === 'temps') {
    const K = +(process.argv[3] || 100); for (let n = 0; n < 12; n++) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit']) { const T = []; let ch = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 1 + Math.floor(alea() * 1e9), Math.max(.6, 1 + gauss() * .2), 999); if (s.cause === 'chariot') ch++; else T.push(s.t - s.p.long / (s.p.v + s.p.e * .7)); } T.sort((a, b) => a - b); L.push(nom + ' ' + [.1, .25, .5, .65, .75, .85, .95].map(u => (T[Math.floor(u * T.length)] || 0).toFixed(1)).join(' ') + (ch ? ' rattrapés ' + Math.round(100 * ch / K) + ' %' : '')); } console.log(n + 1, L.join(' | ')); }
    process.exit(0);
  }
  const med = L => L.sort((a, b) => a - b)[L.length >> 1], co = n => 1 + n / 2, forme = () => Math.max(.6, 1 + gauss() * .2), TOUS = Object.assign({}, { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT });
  if (process.argv[2] === 'montee') {
    const K = +(process.argv[3] || 60), [a, b] = (process.argv[4] || '1-12').split('-').map(Number), FN = [['saut bref ou tenu, salto', 0], ['vide et flaque, café', 1], ['glissade, tremplin, surblouse', 2], ['deux files (doigt de côté)', 3], ['poignée du câble (tenir, lâcher)', 4], ['charge esquivée, trois files', 5], ['tapis en rythme', 6], ['luge guidée du doigt', 7], ['rebonds, bouton gauche puis droit', 8], ['rival suivi puis doublé', 9]]; let ko = 0;
    for (let n = a - 1; n < b; n++) {
      const s = course(PROFILS.exact, n, GR(n), 1), nb = s.L.length, net = x => Math.round(J.score(x) / co(n)), jet = q => net(course(PROFILS.exact, n, GR(n), 1, 0, 0, q)), m = [6, 14].map(i => Math.min(nb - 2, i)), p = s.p;
      const f = FN.filter(x => x[1] === n).map(x => 'NEUF ' + x[0]), u = Object.keys(p.k).concat((p.z || []).map(z => z[0] + (z[1] > 0 ? '+' : '-')), p.ch ? ['chariot'] : [], p.haut ? ['tremplin'] : [], s.S.map(S => S.k + '×' + S.L.length)), pr = Object.keys(TOUS).map(nom => { const L = [], T = [], ET = [0, 0, 0, 0]; let r = 0, CH = 0; for (let i = 0; i < K; i++) { const x = course(TOUS[nom], n, GR(n), forme()); r += x.reussi; L.push(net(x)); T.push(x.t); if (x.reussi) { const q = net(x); ET[q >= 2450 ? 3 : q >= 2000 ? 2 : q >= 1500 ? 1 : 0]++; } CH += x.fautes; } return nom + ' ' + Math.round(100 * r / K) + ' % ' + med(L) + ' (' + (CH / K).toFixed(1) + ' chocs, étoiles ' + ET.map(x => Math.round(100 * x / Math.max(1, r))).join('/') + ')'; });
      if (net(s) < 2500) ko++; console.log(`${n + 1} | ${nb} obstacles, ${Object.keys(p.k).length} sortes | ${f.join(', ') || 'mélange'} | ${u.join(' ')} | ${p.v} à ${p.v + p.e} px/s | ${s.t.toFixed(0)} s | sans faute ${net(s)}, avec tremplin ${net(course(PROFILS.haut, n, GR(n), 1))}, deux gestes hors du vert ${jet({ mou: m })}, chocs 1 à 5 : ${[1, 2, 3, 4, 5].map(k => { const x = course(PROFILS.exact, n, GR(n), 1, 0, 0, { rate: s.L.filter(o => !o.sq).filter((o, i) => i % 4 === 2).slice(0, k).map(o => o.i) }); return (x.fautes === k ? '' : x.fautes + 'ch ') + net(x) + (x.reussi ? '' : ' ' + x.cause); }).join(' ')} | ${pr.join(', ')}`);
    } process.exit(ko ? 1 : 0);
  }
  if (process.argv[2] === 'score') {
    let ko = 0, reussites = 0, muettes = 0; for (let n = 0; n < 14; n++) for (const nom of ['exact', 'haut', ...Object.keys(TOUS)]) for (let i = 0; i < 4; i++) {
      let av = 0, som = 0, avant = 0; const s = course(PROFILS[nom] || TOUS[nom], n, GR(n), 1, 0, i % 2, { voir: (s, E) => { let g = 0; for (const e of E) { if (e.g !== undefined) { g += e.g; if (['franchi', 'parfait', 'justesse', 'salto', 'passage', 'canon'].includes(e.k)) { if (e.k !== 'parfait' || !e.ras) { reussites++; if (!(e.g > 0)) muettes++; } } } if (e.k === 'parfait' && e.ras) g -= e.g; } if (!s.fini) avant = J.score(s); som += g + (s.fini ? s.gains.reduce((a, x) => a + x[1], 0) : 0); if (J.score(s) - av !== (som - (s.som0 || 0))) { ko++; if (ko < 5) console.log('KO niveau', n + 1, nom, 'score', av, '->', J.score(s), 'annoncé', som - (s.som0 || 0), E.map(e => e.k)); } av = J.score(s); s.som0 = som; } });
      if (som !== J.score(s) || avant >= 2000 * co(n) || (s.fautes && J.score(s) >= 2000 * co(n)) || (s.reussi && J.score(s) < 1000 * co(n)) || !Number.isInteger(J.score(s))) { ko++; console.log('KO bilan niveau', n + 1, nom, som, J.score(s), avant); }
    } console.log(reussites, 'réussites,', muettes, 'sans gain,', ko, 'écarts entre points annoncés et score'); process.exit(ko || muettes ? 1 : 0);
  }
  if (process.argv[2] === 'retard') {
    const K = +(process.argv[3] || 80); for (const nom of ['moyen', 'adroit', 'expert']) for (const n of [0, 4]) console.log(nom, 'niveau', n + 1, [0, .04, .08].map(d => [0, 1].map(libre => { const L = []; let r = 0; for (let i = 0; i < K; i++) { const R = []; if (!libre) R.push = () => 0; else course(TOUS[nom], n, GR(n), 1, 0, 0, { retard: d, retards: R }); const s = course(TOUS[nom], n, GR(n), 1, 0, 0, { retard: d, retards: R }); r += s.reussi; L.push(J.score(s) / co(n)); } return (libre ? 'recentré ' : 'sans aide ') + Math.round(100 * r / K) + ' % ' + Math.round(med(L)); }).join(', ')).map((x, i) => [0, 40, 80][i] + ' ms : ' + x).join(' | ')); process.exit(0);
  }
  const K = +(process.argv[2] || 200);
  for (const nom of ['maladroit', 'moyen', 'adroit']) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(20).fill(0); let temps = 0, pts = 0; const md = [0, 0, 0, 0];
    for (let i = 0; i < K; i++) { const f = Math.max(.6, 1 + gauss() * .2); let elan = false; for (let n = 0; n < 40; n++) { if (n < 20) att[n]++; const s = course(PROFILS[nom], n, GR(n), f * (.9 + alea() * .2), 0, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, c: 0, ch: 0, md: [0, 0, 0, 0], pf: 0 }; r.j++; r.t += s.t; r.c += s.nch || 0; temps += s.t; pts += J.score(s); if (s.cause === 'chariot') r.ch++; if (!s.reussi) break; const q = Math.min(3000, J.score(s) / (1 + n / 2)), k = q >= 2450 ? 3 : q >= 2000 ? 2 : q >= 1500 ? 1 : 0; r.g++; r.sc += q; r.pf += s.st.parfaits / s.L.length; r.md[k]++; md[k]++; elan = k > 1; } }
    console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   par niveau (réussite, durée, chutes, score ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${(r.c / r.j).toFixed(1)}ch${r.ch ? ' (' + r.ch + ' rattrapés)' : ''} ${r.g ? Math.round(r.sc / r.g) : '-'} [${r.md.map(x => Math.round(100 * x / Math.max(1, r.g))).join('/')}] vert ${Math.round(100 * r.pf / Math.max(1, r.g))}%`).join(' | '));
    const tot = md.reduce((a, b) => a + b, 0) || 1; console.log('   médailles des niveaux réussis (%) : bronze', ...md.map((x, i) => ['', 'argent ', 'or ', 'platine '][i] + (100 * x / tot).toFixed(1)));
  }
}
