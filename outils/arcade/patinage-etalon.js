// Étalonnage du patinage de vitesse (arcade/jeux/patinage.js) par simulation, sans navigateur : des patineurs simulés enchaînent les courses jusqu'à leur premier échec.
// Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/patinage-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/patinage-etalon.js niveaux [courses] [1,2,3]   chaque niveau seul : réussite, points, médailles, durée
// node outils/arcade/patinage-etalon.js marteleur [courses] [1,2]   ce que gagne celui qui martèle, tient ou ne touche à rien
// node outils/arcade/patinage-etalon.js cadences [niveau]           198 cadences fixes, deux côtés alternés : combien passent ?
// node outils/arcade/patinage-etalon.js preuve [courses]            rien ne se bloque : gestes au hasard, course toujours finie, durée au plus double
// node outils/arcade/patinage-etalon.js strategies [courses]        ce que rapportent la corde, l'attaque et la régularité
// node outils/arcade/patinage-etalon.js montee [courses] [niveaux]  ce qui grandit d'un niveau à l'autre, la course sans faute, avec une puis deux erreurs, quatre profils
// node outils/arcade/patinage-etalon.js choisir [niveaux] [tirages] [courses]   ce que donne chaque tirage, pour remplir TIRAGES
// node outils/arcade/patinage-etalon.js score [courses]             le score du haut : il monte à chaque réussite annoncée, d'autant ; sous mille avant l'objectif
// node outils/arcade/patinage-etalon.js retard [courses]            les profils avec un écran en retard de 0, 40 et 80 ms, juge recentré puis non
// Partout, la course est celle du jeu : même tirage à chaque essai (TIRAGES) ; seul le patineur varie. AU_HASARD=1 : un tirage neuf à chaque course.
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.PATINAGE || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'patinage.js'));
const J = PharmacoArcadeNiveaux.patinage._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// sd (s) : écart d'une poussée au bon moment ; biais (s) : retard habituel ; pied : part de mauvais pied ; rea (s) : temps entre deux décisions dans le virage ; ret (s) : retard du geste ;
// gli : part des virages menés au glissé du doigt (les autres par brefs levers) ; ose : part des tremplins tentés ; si : erreur sur l'inclinaison visée ; vu : part des fissures, flaques et entrées de virage bien lues ; att : part des aspirations pleines employées ; tl (s) : écart des gestes uniques (lame, relais, départ).
const PROFILS = {
  adroit: { sd: .042, biais: .005, pied: .004, rea: .05, ret: .04, si: .045, vu: .96, att: .95, tl: .055, gli: 1, ose: .95 },
  moyen: { sd: .085, biais: .025, pied: .02, rea: .1, ret: .09, si: .1, vu: .82, att: .6, tl: .12, gli: .75, ose: .6 },
  maladroit: { sd: .135, biais: .05, pied: .05, rea: .16, ret: .14, si: .17, vu: .58, att: .3, tl: .2, gli: .35, ose: .3 },
};
function courir(p, n, graine, f, o) {
  o = o || {}; const s = J.creer(n, graine, false, o.elan, o.retards); let k = 0, td = 0, file = [], but = null, cle = '', b = 0, attD = -1, lu = {}, depart = .22 + gauss() * p.tl * f; s.vmin = 99;
  const lire = c => lu[c] === undefined ? lu[c] = alea() < 1 - (1 - (o.vu !== undefined ? o.vu : p.vu)) * f : lu[c], fais = (dt, q) => file.push([s.t + dt, q]);
  while (!s.fini && k++ < 40000) {
    const c = J.conseil(s), j = s.j;
    if (c.mode === 'depart') { if (s.tt >= Math.max(.02, depart) && !s.tient) J.appuyer(s, 1); }
    else if (c.mode === 'pousse') {
      if (s.tient && s.tTenu > .14 && !file.length) J.lacher(s); const id = 'p' + s.gestes + j.pied; if (id !== cle) { cle = id; but = gauss() * p.sd * f + p.biais * f + (o.ecran || 0) + (s.p.noir && J.eclaire(s) < .5 ? gauss() * p.sd * .6 : 0); } const v = !c.attends || !lire('f' + Math.floor(j.u / 12));
      if (v && c.e >= but && !s.tient) { J.appuyer(s, alea() < p.pied * f ? -c.cote : c.cote); }
      else if (s.asp >= 1 && j.att <= 0) { if (attD < 0) attD = alea() < (o.att !== undefined ? o.att : p.att) ? s.t + .25 + alea() * .8 : s.t + 6; if (s.t >= attD) { J.attaquer(s); attD = -1; } }
    } else if (c.mode === 'virage') {
      if (c.v !== but) { but = c.v; td = 0; b = gauss() * p.si * f; lu.v = (alea() - .5) * 2 * p.tl * f; lu.s = .01 + gauss() * p.tl * .85 * f; lu.g = alea() < (o.gli !== undefined ? o.gli : p.gli); } if (s.t >= td) { td = s.t + p.rea * (.6 + .8 * alea()) * f; b = b * .8 + gauss() * p.si * f * .6; const n = J.need(s), q = s.P.find(q => q.v === s.iv && j.u > q.a - j.v * 1.05 && j.u < q.b), evite = !q || lire('q' + s.iv);
        let tenir = true, gl = lu.g && evite ? c.gl + b / .3 + (o.large ? -.5 : 0) : 0; if (j.u < c.v.a) tenir = (c.v.a - j.u) / Math.max(2, j.v) < .24 + lu.v; else if (!lu.g) { const x = n - (q && evite ? .24 : 0) + b; tenir = s.tient ? j.inc < x + .2 : j.inc < x; } if (gl) gl = Math.max(-1, Math.min(1, gl)); file.push([s.t + p.ret * f, tenir, gl]); } if (c.sortir < lu.s && s.tient && s.tTenu > .3) { file = []; J.lacher(s); td = s.t + 9; }
    } else if (c.mode === 'saut') { const q = 't' + Math.round(s.j.u / 40); if (lu[q] === undefined) lu[q] = alea() < (o.ose !== undefined ? o.ose : p.ose) ? gauss() * p.tl * .8 * f : 9; if (lu[q] < 9 && c.t < .01 + lu[q]) { J.lacher(s); J.appuyer(s, -j.pied || 1); } else if (s.tient && s.tTenu > .14) J.lacher(s);
    } else if (c.mode === 'lame') { if (s.lame === undefined && c.t < .18 + (lu.l === undefined ? lu.l = gauss() * p.tl * f : lu.l)) { J.lacher(s); J.appuyer(s, 1); } }
    else if (c.mode === 'relais') { const q = 'r' + s.ie; if (lu[q] === undefined) lu[q] = gauss() * p.tl * .9 * f; if (c.t < .02 + lu[q]) { J.lacher(s); J.appuyer(s, 1); } }
    if (c.mode !== 'virage') file = []; while (file.length && file[0][0] <= s.t) { const [, t, gl] = file.shift(); if (t && !s.tient) J.appuyer(s, 1); else if (!t && s.tient) J.lacher(s); if (gl !== undefined && s.tient) J.glisser(s, gl); }
    J.unPas(s); if (o.log) o.log(s); if (s.parti && !s.fin && s.tt > 3) s.vmin = Math.min(s.vmin, j.v); s.evt.length = 0;
  } return s;
}
const alterne = (hz, d) => (s, m) => { const q = Math.floor(s.t * hz); if (q !== m.q) { m.q = q; J.lacher(s); J.appuyer(s, q & 1 ? 1 : -1); } else if (s.tient && s.t * hz % 1 > d) J.lacher(s); };
const MARTEAUX = {
  'rien': null, 'doigt tenu': s => { if (!s.tient) J.appuyer(s, 1); }, 'même côté, 6 par seconde': (s, m) => { const q = Math.floor(s.t * 12); if (q !== m.q) { m.q = q; if (q & 1) J.lacher(s); else J.appuyer(s, 1); } },
  'deux côtés, 8 par seconde': alterne(8, .5), 'deux côtés, 4 par seconde': alterne(4, .5), 'deux côtés, 2,5 par seconde': alterne(2.5, .5), 'deux côtés, 2 par seconde': alterne(2, .5), 'deux côtés, 1,6 par seconde': alterne(1.6, .5), 'deux côtés, 1,3 par seconde': alterne(1.3, .6), 'deux côtés, 1,1 par seconde': alterne(1.1, .6),
  'au hasard': (s, m) => { if (s.t >= (m.t || 0)) { m.t = s.t + .1 + alea() * .5; if (s.tient) J.lacher(s); else J.appuyer(s, alea() < .5 ? 1 : -1); } }, 'attaques sans fin': (s, m) => { J.attaquer(s); alterne(5, .5)(s, m); },
};
function marteler(n, f, graine) { const s = J.creer(n, graine), m = {}; let k = 0; s.vmin = 99; while (!s.fini && k++ < 60000) { if (f) f(s, m); J.unPas(s); s.evt.length = 0; } s.pas = k; return s; }
const formeDe = () => Math.max(.65, 1 + gauss() * .15), nivs = (a, d) => a ? a.split(',').map(x => x - 1) : d, graineNiveau = Function(require('fs').readFileSync(path.join(__dirname, '..', '..', 'arcade', 'socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), graineDe = n => process.env.AU_HASARD ? 1 + Math.floor(alea() * 1e9) : graineNiveau('patinage', n, J.TIRAGES[n] || 0), pts = s => J.score(s) / s.p.coef;
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { sd: .03, biais: .003, pied: .002, rea: .042, ret: .034, si: .033, vu: .98, att: .97, tl: .04, gli: 1, ose: .98 };
// La course sans faute : le bon conseil suivi au pas près, chaque poussée pleine aussitôt lancée. fautes : poussées parties beaucoup trop tôt ; moyens : poussées un peu tardives (rang de la poussée, en part de la course).
const EVITE = +(process.env.EVITE || 2);   // secondes d'avance prises pour s'écarter d'une flaque
function parfaite(n, graine, o) {
  o = o || {}; const s = J.creer(n, graine), F = (o.fautes || []).slice(), M = (o.moyens || []).slice(); let k = 0; while (!s.fini && k++ < 60000) {
    const c = J.conseil(s), u = s.j.u / s.L; if (c.mode === 'pousse' && !s.tient && s.j.pied && F.length && u > F[0] && !c.attends && c.e > -s.p.o - .16 && c.e < -s.p.o - .125) { F.shift(); J.appuyer(s, c.cote); }
    else if (c.mode === 'pousse' && M.length && u > M[0] && s.j.pied && !c.attends && c.e >= -.01 && c.e < s.p.g + .06) { if (s.tient && s.tTenu > .12) J.lacher(s); if (c.e > s.p.g + .04) { M.shift(); J.appuyer(s, c.cote); } }
    else { if (c.mode === 'virage') { const q = s.P.find(q => q.v === s.iv && s.j.u < q.b && s.j.u > q.a - s.j.v * EVITE); if (q && s.j.r < q.d + .5) c.gl = -1; } J.jouerJuste(s, c); if (s.asp >= 1 && s.j.att <= 0 && c.mode === 'pousse') J.attaquer(s); } J.unPas(s); if (o.log) o.log(s); s.evt.length = 0; } return s;
}
const equite = { PROFILS: Object.assign({ expert: EXPERT }, PROFILS), tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = courir(p, n, graine, f || formeDe()); return { score: J.score(s), reussi: s.reussi, t: s.t }; } };
module.exports = { parfaite, courir, marteler, PROFILS, MARTEAUX, J, equite };
if (require.main === module) {
  const MODE = process.argv[2];
  const TOUTES = { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, DOUZE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], med = L => L.length ? L.slice().sort((a, b) => a - b)[L.length >> 1] : 0;
  if (MODE === 'montee') {
    const K = +(process.argv[3] || 60); console.log('Scores ramenés au niveau 1 (or 2 250, platine 2 450). Profils : réussite, score médian des réussites, (part d\'or / de platine).');
    for (const n of nivs(process.argv[4], DOUZE)) {
      const p = J.plan(n), gr = graineDe(n), s = parfaite(n, gr), v = o => Math.round(pts(parfaite(n, gr, o))), F = [p.couloirs && 'couloirs croisés', p.riv > 1 && p.riv + ' rivaux', p.riv === 1 && 'un rival', n >= 2 && 'poussée', p.relais && 'relais', p.equipe && 'équipe', p.sprints && p.tours + ' sprints', s.F.length && s.F.length + (p.flaques ? ' flaques en ligne' : ' fissures'), s.P.length && s.P.length + ' flaques en virage', s.rampes && s.rampes + ' tremplins', p.noir && 'nuit', p.derive && 'glace qui se dérobe', p.vent && 'vent', p.elim && 'éliminations'].filter(Boolean);
      console.log(String(n + 1).padStart(2), p.titre, '|', Math.round(s.L) + ' m, ' + s.V.length + ' virages, ' + s.gestes + ' gestes, ' + s.total.toFixed(0) + ' s, ' + (s.L / s.total * 3.6).toFixed(0) + ' km/h, parfait à ' + Math.round(p.g * 1000) + ' ms, sortie ' + Math.round(p.s * 1000) + ' ms |', F.join(', ') || 'le geste seul', '|', p.but ? 'place ' + p.but : 'temps ' + s.obj);
      console.log('    sans faute', Math.round(pts(s)), '| un geste moyen', v({ moyens: [.4] }), '| une faute', v({ fautes: [.3] }), v({ fautes: [.7] }), '| deux fautes', v({ fautes: [.25, .6] }), '|', Object.keys(TOUTES).map(q => { const S = Array.from({ length: K }, () => courir(TOUTES[q], n, graineDe(n), formeDe())), G = S.filter(s => s.reussi).map(pts); return q + ' ' + Math.round(100 * G.length / K) + '% ' + Math.round(med(G)) + ' (' + Math.round(100 * G.filter(v => v >= 2250).length / K) + '/' + Math.round(100 * G.filter(v => v >= 2450).length / K) + ')'; }).join(' | '));
    }
  } else if (MODE === 'choisir') {
    const C = +(process.argv[4] || 10), K = +(process.argv[5] || 30); for (const n of nivs(process.argv[3], DOUZE)) for (let k = 0; k < C; k++) { const gr = graineNiveau('patinage', n, k), s = parfaite(n, gr); console.log(n + 1, 'tirage', k, 'sans faute', Math.round(pts(s)), 'fautes', s.rouges, 'place', s.place, '|', ['maladroit', 'moyen', 'adroit'].map(q => { let r = 0; for (let i = 0; i < K; i++) r += courir(PROFILS[q], n, gr, formeDe()).reussi; return q + ' ' + Math.round(100 * r / K) + ' %'; }).join(', ')); }
  } else if (MODE === 'score') {
    let ko = 0, nb = 0; for (let n = 0; n < 20; n++) for (const q in TOUTES) for (let i = 0; i < +(process.argv[3] || 4); i++) { let der = 0; const s = courir(TOUTES[q], n, graineDe(n), formeDe(), { log: s => { let som = 0; for (const [k, v] of s.evt) if (k === 'points') { som += v[0]; nb++; if (v[0] < 10 || v[0] % 10) ko++; } const bien = s.evt.some(e => /^(croise|canon|sprint|elim|franchie|evitee)$/.test(e[0]) || e[0] === 'poussee' && e[1] > 0); if (bien && !som && !s.fin) ko++; if (s.evt.some(e => e[0] === 'arrivee')) som += s.gains.reduce((a, x) => a + x[1], 0); if (J.score(s) !== der + som) { ko++; if (ko < 5) console.log('écart', n + 1, q, J.score(s) - der, som, JSON.stringify(s.evt)); } der = J.score(s); if (!s.fin && der >= 1000 * s.p.coef) ko++; } }); if (s.reussi ? der < 1000 * s.p.coef : der >= 1000 * s.p.coef) ko++; }
    console.log(nb, 'gains annoncés suivis,', ko, 'défaut(s)'); process.exitCode = ko ? 1 : 0;
  } else if (MODE === 'retard') {
    const K = +(process.argv[3] || 40), cal = J.BAR.cal.slice(); for (const on of [1, 0]) { J.BAR.cal = on ? cal : [16, 5, 0, 0]; for (const q of ['adroit', 'moyen', 'maladroit']) console.log(on ? 'juge recentré' : 'juge fixe   ', q.padEnd(9), [0, .04, .08].map(ecran => { g = 77; let niv = 0; for (let i = 0; i < K; i++) { const f = formeDe(), retards = []; for (let n = 0; n < 20; n++) { if (!courir(PROFILS[q], n, graineDe(n), f, { ecran, retards }).reussi) break; niv++; } } return ecran * 1000 + ' ms : ' + (niv / K).toFixed(1) + ' courses'; }).join(' | ')); }
  } else if (MODE === 'niveaux') {
    const K = +(process.argv[3] || 80); for (const n of nivs(process.argv[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit']) { let r = 0, sc = 0, ar = 0, or = 0, pl = 0, mm = 0, bb = 0, gg = 0, de = 0, t = 0, pl2 = 0, ro = 0; const Q = []; for (let i = 0; i < K; i++) { const s = courir(PROFILS[nom], n, graineDe(n), formeDe()), v = pts(s); r += s.reussi; Q.push(s.total / s.obj); de += s.st.decroches; ro += s.rouges; t += s.t; pl2 += s.place; if (s.reussi) { sc += v; ar += v >= 1875; or += v >= 2250; pl += v >= 2450; mm += 1000 * s.ecS / Math.max(1, s.ecN); bb += s.brut / s.ref[0]; gg += s.total / s.ref[1]; } } Q.sort((a, b) => a - b); L.push(`${nom} ${Math.round(100 * r / K)}% [${[.1, .5, .9].map(u => Q[Math.floor(u * (K - 1))].toFixed(2)).join(' ')}] ${Math.round(t / K)}s pl${(pl2 / K).toFixed(1)} dé${(de / K).toFixed(1)} ro${(ro / K).toFixed(1)} ${r ? Math.round(sc / r) + ` a${Math.round(100 * ar / r)} o${Math.round(100 * or / r)} p${Math.round(100 * pl / r)} [juste ${Math.round(mm / r)} ms, gestes ${(bb / r).toFixed(2)}, temps ${(gg / r).toFixed(3)}]` : '-'}`); } console.log(String(n + 1).padStart(2), J.plan(n).type.padEnd(9), '|', L.join(' | ')); }
  } else if (MODE === 'marteleur') {
    const K = +(process.argv[3] || 40); let mal = 0; for (const n of nivs(process.argv[4], [0, 1, 2])) for (const nom in MARTEAUX) { let r = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom], graineDe(n)), v = pts(s); r += s.reussi; t += v; mx = Math.max(mx, v); } if (n === 0 && (r / K > .2 || t / K > 1200)) mal++; console.log('niveau', n + 1, nom.padEnd(30), Math.round(100 * r / K) + ' % réussis, points moyens', Math.round(t / K) + ', maximum', Math.round(mx)); } process.exit(mal ? 1 : 0);
  } else if (MODE === 'cadences') {
    const n = (+process.argv[3] || 1) - 1; let r = 0, t = 0, mx = 0; for (let hz = .8; hz < 2.4; hz += .05) for (const d of [.4, .6, .8]) for (const ph of [0, .3]) { const s = marteler(n, (s, m) => { const x = (s.t + ph) * hz, q = Math.floor(x); if (q !== m.q) { m.q = q; J.lacher(s); J.appuyer(s, q & 1 ? 1 : -1); } else if (s.tient && x % 1 > d) J.lacher(s); }, graineDe(n)); t++; r += s.reussi; mx = Math.max(mx, pts(s)); } console.log('niveau', n + 1, ':', r, 'cadences sur', t, 'passent (' + Math.round(100 * r / t) + ' %), maximum', Math.round(mx), 'points'); process.exit(r / t > .2 ? 1 : 0);
  } else if (MODE === 'preuve') {
    const K = +(process.argv[3] || 24), noms = Object.keys(MARTEAUX); let nb = 0, ko = 0, long = 0, mx = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[noms[i % noms.length]], 7 + i * 131 + n), d = s.t / s.obj; nb++; long = Math.max(long, s.t); mx = Math.max(mx, d); if (!s.fini || !Number.isFinite(J.score(s)) || !Number.isFinite(s.j.d) || d > 2.05) ko++; } console.log(nb, 'courses au hasard, la plus longue', long.toFixed(0), 's, soit', mx.toFixed(2), 'fois le temps visé,', ko, 'anomalie(s)'); process.exit(ko ? 1 : 0);
  } else if (MODE === 'strategies') {
    const K = +(process.argv[3] || 60), essai = (nom, n, p, o) => { let sc = 0, r = 0, t = 0; for (let i = 0; i < K; i++) { const s = courir(Object.assign({}, PROFILS.adroit, p), n, graineDe(n), 1, o); sc += pts(s); r += s.reussi; t += s.total; } console.log('niveau', n + 1, nom.padEnd(34), Math.round(sc / K), 'points,', Math.round(100 * r / K) + ' %,', (t / K).toFixed(1), 's'); };
    for (const n of [0, 2, 9]) { essai('à la corde', n, {}); essai('virages larges', n, {}, { large: 1 }); essai('sorties de corde au hasard', n, { tl: .3 }); essai('virages sans glisser le doigt', n, { gli: 0 }); if (n) { essai('toutes les attaques', n, {}, { att: 1 }); essai('jamais d\'attaque', n, {}, { att: 0 }); } essai('poussées approximatives', n, { sd: .1 }); } essai('ose les tremplins', 3, {}, { ose: 1 }); essai('laisse les tremplins', 3, {}, { ose: 0 }); for (const n of [3, 8]) { essai('lit les pièges', n, {}, { vu: 1 }); essai('ne les lit pas', n, {}, { vu: 0 }); }
  } else {
    const K = +(MODE || 150); for (const nom of ['maladroit', 'moyen', 'adroit']) { if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(18).fill(0), MD = [0, 0, 0, 0], D = []; let tot = 0;
      for (let i = 0; i < K; i++) { const f = formeDe(); let elan = false, temps = 0; for (let n = 0; n < 40; n++) { if (n < 18) att[n]++; const s = courir(PROFILS[nom], n, graineDe(n), f * (.92 + alea() * .16), { elan }), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, x: 0 }; r.j++; r.t += s.t; temps += s.t; const v = pts(s); tot += v * s.p.coef; if (!s.reussi) break; MD[v >= 2450 ? 3 : v >= 2250 ? 2 : v >= 1875 ? 1 : 0]++; elan = v >= 2250; r.g++; r.sc += v; r.x = Math.max(r.x, v); } D.push(temps); }
      D.sort((a, b) => a - b); console.log(nom.padEnd(10), 'durée de partie', Math.round(D.reduce((a, b) => a + b, 0) / K), 's (neuf sur dix sous', Math.round(D[Math.floor(.9 * (K - 1))]) + ' s) | score', Math.round(tot / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
      { const t = MD.reduce((a, b) => a + b, 0) || 1; console.log('   médailles des niveaux réussis : bronze, argent, or, platine (%) :', MD.map(x => (100 * x / t).toFixed(0)).join(' ')); }
      console.log('   par niveau (réussite, durée, score d\'une réussite ramené au niveau 1, maximum) :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) + ' (' + Math.round(r.x) + ')' : '-'}`).join(' | ')); }
  }
}
