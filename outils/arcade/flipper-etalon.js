// Étalon du flipper de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les tables jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : retard et imprécision du doigt, coups oubliés, part de tirs réfléchis (le joueur essaie
// « de tête » quelques instants de frappe et garde le meilleur).
// Usage : node outils/arcade/flipper-etalon.js [parties par profil, 60 par défaut] [profil : tous, maladroit, moyen, adroit, marteleur] [table n : ce niveau seul]
//         … [parties] montee [n]    ce qui grandit d'un niveau à l'autre, scores et étoiles de chaque profil ; le meilleur score vaut « presque sans faute » (la physique décide : pas de pilote parfait)
//         … [parties] score [n]     chaque réussite monte le score, du nombre affiché
//         … [parties] regler n      l'unité et l'exposant du butin (ETALON) : médiane de l'adroit à 2 230, neuvième dixième vers 2 440
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'flipper.js'));
const K = +(process.argv[2] || 60), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
// Générateur mulberry32 (le générateur congruentiel d'abord employé dépassait la précision des nombres et tournait en rond).
const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let tire = hasard(+(process.env.GRAINE || 7)); const alea = () => tire();
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const PROFILS = { maladroit: { sig: 0.07, oubli: 0.2, retard: 0.06, soin: 0, tilt: 0 }, moyen: { sig: 0.035, oubli: 0.07, retard: 0.02, soin: 0.4, tilt: 0.3 }, adroit: { sig: 0.014, oubli: 0.01, retard: 0, soin: 0.95, tilt: 0.7 } };
// Copie d'une partie en cours, pour essayer un coup de tête (la table montée est partagée, elle ne change pas) ; « essai » : les bancs qui suivent la vraie partie l'ignorent.
function copie(s) {
  const c = Object.assign({}, s); c.h = hasard(Math.floor(alea() * 1e9));
  for (const k of ['bat', 'billes', 'tourn', 'patrons', 'battants', 'bascules']) c[k] = s[k].map(o => Object.assign({}, o));
  for (const k of ['clapets', 'voies', 'etiq', 'etiqT', 'rangT', 'tapeT', 'frondeT', 'glace', 'faits', 'portes']) c[k] = s[k].slice(); for (const k of ['vides2', 'coups']) c[k] = { g: s[k].g.slice(), d: s[k].d.slice() }; c.leveeT = Object.assign({}, s.leveeT); c.combo = Object.assign({}, s.combo); c.qui = null;
  c.rangs = s.rangs.map(R => R.slice()); c.st = Object.assign({}, s.st); c.evts = []; c.essai = true; return c;
}
const dansZone = (q, b) => { const u = (b.x - q.x) * q.sens; return !b.lane && !b.rampe && !b.puits && !b.bloquee && u > 4 && u < q.long + 6 && b.y > q.y - 24 && b.y < q.y + 34 && b.vy > -60; };
function choisir(s, q) {                                                       // le meilleur instant de frappe, d'après un essai de tête
  let best = 0, bv = -1e9; const cote = q.d ? 'd' : 'g', av0 = J.avance(s);
  for (let d = 0; d <= 0.24; d += 0.03) {
    const c = copie(s), t0 = c.t; while (c.t < t0 + 0.85 && !c.fini) { const u = c.t - t0; c[cote] = u >= d && u < d + 0.16; J.unPas(c); }
    const bas = c.billes.reduce((a, b) => a + (!b.rampe && b.y > 470 ? 1 : 0), 0);
    const v = (c.pts - s.pts) + 1500 * (J.avance(c) - av0) - (c.billes.length < s.billes.length ? 900 : 0) - bas * 150;
    if (v > bv) { bv = v; best = d; }
  }
  return best;
}
function niveau(n, P, reserve, bilan, graine, voir) {
  const p = J.plan(n), s = J.creer(p, graine || Math.floor(alea() * 1e9), reserve), plans = [null, null, null, null]; let attenteCafe = 0;
  const force = 0.2 + 0.6 * alea(); let vieux = 0;
  while (!s.fini && s.t < 400) {
    const attend = s.billes.length === 1 && s.billes[0].lane && s.billes[0].pret;
    if (attend) { s.g = s.arme && s.charge < force; s.d = false; if (!s.arme) s.g = false; J.unPas(s); continue; }
    s.g = s.d = false;
    s.bat.forEach((q, i) => {
      let z = plans[i];
      if (z && s.t > z.t1 + 0.12) z = plans[i] = null;
      if (!z) { const b = s.billes.find(b => dansZone(q, b)); if (b) {
        if (alea() < P.oubli) plans[i] = { t0: 1e9, t1: s.t + 0.25 };
        else { const d = alea() < P.soin ? choisir(s, q) : 0.05 + 0.1 * alea(), t0 = s.t + Math.max(0, d + P.retard + gauss() * P.sig); plans[i] = { t0, t1: t0 + 0.16 }; } } }
      z = plans[i]; if (z && s.t >= z.t0 && s.t < z.t1) s[q.d ? 'd' : 'g'] = true;
    });
    if (P.tilt && s.tilts < 3 && Math.floor(s.t * 20) !== vieux) { vieux = Math.floor(s.t * 20); const b = s.billes.find(b => !b.lane && !b.rampe && b.y > 440 && b.y < 480 && Math.abs(b.x - 169) < 12 && b.vy > 150); if (b && alea() < P.tilt * 0.3) J.secouer(s); }
    const av = voir && { sc: J.score(s), pts: s.pts, reussi: s.reussi }; J.unPas(s); if (voir) voir(s, av); for (const e of s.evts) if (e.k === 'choc') bilan.rang[e.v] = (bilan.rang[e.v] || 0) + 1; s.evts.length = 0;
    for (const b of s.billes) if (!isFinite(b.x + b.y + b.vx + b.vy)) throw Error('bille perdue dans les calculs');
  }
  bilan.max.push(s.st.serie); bilan.debloques += s.debloques; bilan.echappees += s.echappees; bilan.t += s.joue; bilan.figees += s.t >= 400;
  return { reussi: s.reussi, score: J.score(s), joue: s.joue, duree: s.t, reserve: J.reserveApres(s), panne: s.panne, av: J.avance(s), sur: s.surplus, avanceP: s.avanceP };
}
function profil(nom) {
  const P = PROFILS[nom], NB = 26, essais = Array(NB).fill(0), reussis = Array(NB).fill(0), arret = Array(NB).fill(0), sc = Array(NB).fill(0), sr = Array(NB).fill(0), joue = Array(NB).fill(0), bilan = { debloques: 0, echappees: 0, t: 0, figees: 0, max: [], rang: [] }; let dur = 0, total = 0, niv = 0; const pannes = {}, butins = [], notes = [];
  for (let i = 0; i < K; i++) {
    if (SEUL >= 0) { const r = niveau(SEUL, P, 0, bilan); essais[SEUL]++; reussis[SEUL] += r.reussi; sc[SEUL] += r.score; if (r.reussi) sr[SEUL] += r.score / (1 + SEUL / 2); joue[SEUL] += r.joue; if (r.reussi) { butins.push(r.sur); notes.push(r.score / (1 + SEUL / 2)); } dur += r.duree; if (r.panne) pannes[r.panne] = (pannes[r.panne] || 0) + 1; continue; }
    let n = 0, res = 0;
    for (; n < 40; n++) { const r = niveau(n, P, res, bilan); dur += r.duree + 6; total += r.score; res = r.reserve; if (n < NB) { essais[n]++; reussis[n] += r.reussi; sc[n] += r.score / (1 + n / 2); if (r.reussi) sr[n] += r.score / (1 + n / 2); joue[n] += r.joue; } if (!r.reussi) { pannes[r.panne] = (pannes[r.panne] || 0) + 1; break; } }
    arret[Math.min(NB - 1, n)]++; niv += n + 1;
  }
  if (SEUL >= 0 && butins.length) { butins.sort((a, b) => a - b); const part = v => Math.round(100 * notes.filter(n => n >= v).length / notes.length) + ' %', q = u => Math.round(butins[Math.min(butins.length - 1, Math.floor(u * butins.length))]); console.log('butin après réussite, quartiles :', q(0.25), q(0.5), q(0.75), '| 95 % :', q(0.95), '| unité :', J.unite(J.plan(SEUL)).join(' exposant '), '| médailles, parts des réussites : argent', part(1875), 'or', part(2250), 'platine', part(2450)); }
  bilan.max.sort((a, b) => a - b); const qm = u => bilan.max[Math.min(bilan.max.length - 1, Math.floor(u * bilan.max.length))], pm = r => (60 * (bilan.rang[r] || 0) / bilan.t).toFixed(1);
  console.log('plus longue série du niveau, quartiles :', qm(0.25), qm(0.5), qm(0.75), '| 95 % :', qm(0.95), '| séries par minute atteignant 3, 6, 9, 12, 20 :', [3, 6, 9, 12, 20].map(pm).join(' '));
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = (T, f) => T.map((v, i) => essais[i] ? f(v / essais[i]) : '.').join(' ');
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %',
    '\n   réussite (%)      :', par(reussis, v => Math.round(100 * v)), '\n   score / échelle   :', par(sc, v => Math.round(v)), '\n   score si réussi    :', sr.map((v, i) => reussis[i] ? Math.round(v / reussis[i]) : '.').join(' '), '\n   secondes de jeu   :', par(joue, v => Math.round(v)),
    '\n   échecs', JSON.stringify(pannes), '| déblocages', (60 * bilan.debloques / bilan.t).toFixed(2), 'par minute | sorties de plateau', bilan.echappees, '| parties figées', bilan.figees);
}
// Les marteleurs : aucun regard sur la bille, les deux batteurs battus à cadence fixe, en alternance, au hasard, ou jamais touchés.
function marteleurs() {
  const cad = c => s => { s.g = s.d = Math.floor(s.t * 2 * c) % 2 === 0; }, M = { 'sans toucher': s => { s.g = s.d = false; }, '0,7/s': cad(0.7), '1/s': cad(1), '2/s': cad(2), '3/s': cad(3), '5/s': cad(5), '8/s': cad(8), 'alterné': s => { s.g = Math.floor(s.t * 8) % 2 === 0; s.d = !s.g; }, 'au hasard': (s, o) => { if (s.t > (o.t || 0)) { o.t = s.t + 0.05 + alea() * 0.2; o.v = !o.v; } s.g = s.d = !!o.v; } };
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 10); n++) console.log('niveau', String(n + 1).padEnd(2), Object.entries(M).map(([nom, f]) => { let ok = 0, sc = 0, max = 0; for (let i = 0; i < K; i++) { const s = J.creer(J.plan(n), Math.floor(alea() * 1e9)), o = {}; while (!s.fini && s.t < 300) { f(s, o); J.unPas(s); s.evts.length = 0; } ok += s.reussi; const v = J.score(s); sc += v; max = Math.max(max, v); } return `${nom} ${Math.round(100 * ok / K)} % (${Math.round(sc / K)}, max ${max})`; }).join(' | '));
}
// Pour outils/arcade/equite.js : l'expert est inventé, à peine au-delà de l'adroit ; la graine du jeu et celle du joueur (sel) restent séparées. Réserve vide, sans élan.
const PROFILS_E = Object.assign({}, PROFILS, { expert: { sig: 0.011, oubli: 0.006, retard: 0, soin: 0.98, tilt: 0.75 } });
module.exports = { equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(P, n, graine, sel) { tire = hasard(sel); const r = niveau(n, P, 0, { debloques: 0, echappees: 0, t: 0, figees: 0, max: [], rang: [] }, graine); r.t = r.joue; return r; } } };
if (require.main !== module) return;
const VIDE_B = () => ({ debloques: 0, echappees: 0, t: 0, figees: 0, max: [], rang: [] }), EXP = module.exports.equite.PROFILS, quant = (L, u) => L.length ? L[Math.min(L.length - 1, Math.floor(u * L.length))] : 0;
if (QUI === 'montee' || QUI === 'regler') for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 12); n++) {
  const p = J.plan(n), c = p.coef, R = {}; for (const nom of QUI === 'regler' ? ['adroit'] : ['maladroit', 'moyen', 'adroit', 'expert']) R[nom] = Array.from({ length: K }, (_, i) => { tire = hasard(1000 * n + i + 1); return niveau(n, EXP[nom], 0, VIDE_B()); });
  if (QUI === 'regler') {
    const L = R.adroit.filter(r => r.reussi), but = (U, E) => L.map(r => Math.min(3000, 1000 + r.avanceP + J.palier(Math.pow(r.sur / U, E)))).sort((a, b) => a - b); let mieux = null;
    for (const E of [1, 0.8, 0.65, 0.5]) for (let U = 100; U < 60000; U *= 1.04) { const B = but(U, E), e = Math.abs(quant(B, 0.5) - 2230) + 0.8 * Math.abs(quant(B, 0.9) - 2440); if (!mieux || e < mieux[0] - 1) mieux = [e, Math.round(U / 10) * 10, E, quant(B, 0.5), quant(B, 0.9), quant(B, 0.1)]; }
    console.log(JSON.stringify([n, mieux[1], mieux[2]]), 'médiane', Math.round(mieux[3]), 'neuvième dixième', Math.round(mieux[4]), 'premier dixième', Math.round(mieux[5]));
  } else { const T = nom => R[nom].filter(r => r.reussi).map(r => r.score / c).sort((a, b) => a - b), pc = (nom, v) => Math.round(100 * T(nom).filter(x => x >= v).length / K), A = T('adroit').concat(T('expert')).sort((a, b) => a - b);
    console.log(String(n + 1).padStart(2), p.titre, '|', p.missions.map(m => m.join(' ')).join(', '), '| temps', p.temps, '+', p.sup, 's | durée adroit', Math.round(R.adroit.reduce((a, r) => a + r.joue, 0) / K), 's | réussite', ['maladroit', 'moyen', 'adroit'].map(m => Math.round(100 * T(m).length / K)).join(', '), '| médianes', ['maladroit', 'moyen', 'adroit', 'expert'].map(m => Math.round(quant(T(m), 0.5))).join(', '), '| or', ['moyen', 'adroit', 'expert'].map(m => pc(m, 2250)).join(', '), '| platine', ['adroit', 'expert'].map(m => pc(m, 2450)).join(', '), '| meilleur', Math.round(A[A.length - 1] || 0)); }
}
else if (QUI === 'score') { const QU = {}; let ev = 0, faux = 0, sans = 0, haut = 0, prime = 0, seul = 0; const F = { portes: e => e.v, serie: e => e.v[1], tresor: e => e.v, charge: e => e.v[2], rampe: e => e.v, ronde: e => e.v, etiq: e => e.v, lot: e => e.v, rang: e => e.v, jackpot: e => e.v[0], combo: e => e.v[1], super: e => e.v, adresse: e => e.v, brise: e => e.v, abattu: e => e.v, coup: e => e.v };
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 20); n++) for (const nom of ['moyen', 'adroit']) for (let i = 0; i < K; i++) { tire = hasard(77 * n + i + 1); niveau(n, EXP[nom], 0, VIDE_B(), 0, (s, av) => { const d = J.score(s) - av.sc; let dit = 0; for (const e of s.evts) { if (F[e.k]) { const v = F[e.k](e); ev++; dit += v; if (!(v >= 10)) { sans++; QU[e.k] = (QU[e.k] || 0) + 1; } } if (e.k === 'reussi') { dit += e.v[0] + e.v[1]; if (av.sc + e.v[0] < 1000 * s.p.coef - 400 || e.v[0] < 10) prime++; } } if (dit > d) faux++; if (d > 0 && s.pts === av.pts && s.reussi && av.reussi) seul++; if (J.score(s) > 3000 * s.p.coef || !s.reussi && J.score(s) > 2700 * J.avance(s) * s.p.coef + 400 * s.p.coef) haut++; }); }
  console.log(ev, 'réussites affichées,', sans, 'sans gain', sans ? JSON.stringify(QU) + ',' : ',', faux, 'pas où l\'affiché dépasse le gagné,', seul, 'gains sans cause,', prime, 'primes douteuses,', haut, 'scores trop hauts pour la mission avancée'); process.exit(sans + faux + haut + seul ? 1 : 0); }
else if (QUI === 'marteleur') marteleurs();
else for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
