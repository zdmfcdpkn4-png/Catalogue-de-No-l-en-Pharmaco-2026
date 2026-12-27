// Étalon du quai des caisses (salle d'arcade) : des joueurs simulés (maladroit, moyen, adroit) et des tricheurs enchaînent les quais jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : temps de réflexion, erreur de colonne, lecture imparfaite des emplacements, coup d'oeil sur le lot suivant.
// Usage : node outils/arcade/caisses-etalon.js [parties par profil, 100 par défaut] [profil, ou tous, ou montee] [niveau seul]
//         node outils/arcade/caisses-etalon.js 100 table        chaque niveau joué à part
//         node outils/arcade/caisses-etalon.js 100 preuve       jamais de lot impossible, jamais de blocage : longues parties sans chrono, à chaque lot une bonne place
// La graine de chaque niveau vient de la formule du socle, relue dans arcade/socle.js : les joueurs simulés reçoivent le tirage du vrai jeu.
const socle = globalThis.PharmacoSocle; delete globalThis.PharmacoSocle;       // sans socle, le jeu n'exporte que son cœur
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'caisses.js'));
globalThis.PharmacoSocle = socle || { W: 360, graineNiveau: Function(require('fs').readFileSync(require('path').join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')() };
const K = +(process.argv[2] || 100), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
let tire = J.mulberry(+(process.env.GRAINE || 11)); const alea = () => tire(), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// pense : secondes entre l'arrivée du lot et la décision ; geste : par colonne à parcourir et par quart de tour ; flou : bruit sur la valeur d'un emplacement ;
// rate : part des lots posés une colonne à côté ; regle : part des lots où la règle du quai (froid, verre) est vue.
const PROFILS = {
  maladroit: { pense: 2.3, geste: 0.2, flou: 2.6, rate: 0.1, regle: 0.86 },
  moyen: { pense: 1.6, geste: 0.14, flou: 1.5, rate: 0.045, regle: 0.95 },
  adroit: { pense: 0.95, geste: 0.09, flou: 0.6, rate: 0.012, regle: 0.995 },
  expert: { pense: 0.8, geste: 0.08, flou: 0.45, rate: 0.008, regle: 0.998 },
  virtuose: { pense: 0.62, geste: 0.07, flou: 0.15, rate: 0, regle: 1 },
};
const TRICHE = ['marteleur', 'lent', 'hasard', 'navette', 'pilon'];
const valeur = e => e.dans * 1.4 - e.hors * 1.1 - e.trous * 1.5 - e.enfouis * 2.2 + e.finit * 5 - (e.refus ? 9 : 0) - e.casse * 8 - (e.deborde ? 14 : 0) - (e.dans || e.gagne ? 0 : 4) - Math.max(0, e.haut - 6) * 0.5 + e.gagne * 1.2;
function choisir(s, P) {
  const vu = alea() < P.regle, L = J.coups(s, s.main); let m = null;
  for (const e of L) { const v = valeur(vu ? e : Object.assign({}, e, { refus: false, casse: 0 })) + gauss() * P.flou * (s.p.nuit ? 1.25 : 1) + (s.p.tourne ? gauss() * 0.4 : 0); if (!m || v > m.v) m = { v, e }; }
  return m && m.e;
}
// erreurs : numéros des lots posés exprès au pire endroit (pour « montee »).
function niveau(n, P, triche, opt, graine, erreurs) {
  const p = Object.assign(J.plan(n), opt), s = J.creer(p, graine || (process.env.HASARD ? 1 + Math.floor(alea() * 1e9) : 0)); let l = null, quand = 0, e = null, k = 0, lots = 0, impossibles = 0, haut = 0, sens = 1; const max = opt ? opt.fin : 300;
  while (!s.fini && s.t < max) {
    if (s.main && s.main !== l) { l = s.main; e = null; lots++; if (!J.utile(s, l)) impossibles++; if (!triche) quand = s.t + P.pense * (0.6 + 0.8 * alea()) * (s.p.nuit ? 1.15 : 1); }
    if (triche) {
      const c = triche === 'marteleur' ? 8 : triche === 'lent' ? 1.1 : triche === 'pilon' ? 3 : triche === 'hasard' ? 1.6 : 1.3;
      if (Math.floor(s.t * c) !== k && s.main) { k = Math.floor(s.t * c); if (triche === 'hasard') { J.viser(s, alea() * s.C); if (alea() < 0.5) J.pivoter(s, 1); } else if (triche === 'navette') { s.nav = ((s.nav || 0) + 2 * sens); if (s.nav >= s.C || s.nav <= 0) sens = -sens; J.viser(s, s.nav); } else if (triche === 'marteleur' && alea() < 0.6) { J.viser(s, alea() * s.C); J.pivoter(s, 1); } J.lacher(s); }
    } else if (l && s.main === l && l.phase === 'tenu' && s.t >= quand) {
      if (!e) { e = (erreurs || []).includes(lots) ? J.coups(s, l).filter(e => !e.dans && !e.deborde && !e.casse).sort((a, b) => a.haut - b.haut)[0] || choisir(s, P) : choisir(s, P); if (!e) { quand = s.t + 0.2; continue; } const d = Math.abs(e.x - l.x), q = Math.abs(e.rot - l.rot) % 4; quand = s.t + (d + Math.min(q, 4 - q) * 1.4) * P.geste * (0.7 + 0.6 * alea()); if (alea() < P.rate) e.x += alea() < 0.5 ? -1 : 1; let i = 0; while (l.rot !== e.rot && i++ < 5) J.pivoter(s, 1); J.viser(s, e.x); }
      else if (!J.lacher(s)) { e = null; quand = s.t + 0.3; }
    }
    J.unPas(s); s.evts.length = 0;
  }
  let cel = 0; for (const v of s.g) if (v > 0) cel++;
  return { reussi: s.reussi, score: J.score(s), t: s.t, panne: s.panne, av: J.avance(s), lots, impossibles, echanges: s.echanges, sauves: s.sauves, s };
}
function profil(nom) {
  const P = PROFILS[nom], NB = 14, essais = Array(NB).fill(0), reussis = Array(NB).fill(0), sr = Array(NB).fill(0), T = Array(NB).fill(0), arret = Array(NB).fill(0), pannes = {}; let dur = 0, total = 0;
  for (let i = 0; i < K; i++) { let n = Math.max(0, SEUL); for (; n < 40; n++) { const r = niveau(n, P); dur += r.t + 6; total += r.score; if (n < NB) { essais[n]++; reussis[n] += r.reussi; if (r.reussi) sr[n] += r.score / (1 + n / 2); T[n] += r.t; } if (!r.reussi) { pannes[(n + 1) + ' ' + r.panne] = (pannes[(n + 1) + ' ' + r.panne] || 0) + 1; break; } if (SEUL >= 0) break; } arret[Math.min(NB - 1, n)]++; }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = (A, f) => A.map((v, i) => essais[i] ? f(v / essais[i]) : '.').join(' ');
  console.log(nom, `| partie ${(dur / K / 60).toFixed(1)} min | score ${Math.round(total / K)} | atteint le 3 : ${att(3)} %, le 5 : ${att(5)} %, le 8 : ${att(8)} %, le 10 : ${att(10)} %`, '\n   réussite (%)   :', par(reussis, v => Math.round(100 * v)), '\n   score si réussi :', sr.map((v, i) => reussis[i] ? Math.round(v / reussis[i]) : '.').join(' '), '\n   secondes        :', par(T, v => Math.round(v)), process.env.DETAIL ? JSON.stringify(pannes) : '');
}
function table(nom, a) {
  const L = []; for (let n = a; n < 20; n += 3) { const R = Array.from({ length: K }, () => niveau(n, PROFILS[nom])), G = R.filter(r => r.reussi), q = {}, m = f => R.reduce((s, r) => s + f(r), 0) / K; R.forEach(r => { if (r.panne) q[r.panne.split(' ')[0]] = (q[r.panne.split(' ')[0]] || 0) + 1; }); L.push([n, `${nom.padEnd(9)} niveau ${String(n + 1).padStart(2)} : ${String(Math.round(100 * G.length / K)).padStart(3)} % réussi, score/échelle ${G.length ? Math.round(G.reduce((s, r) => s + r.score, 0) / G.length / (1 + n / 2)) : '.'}, max ${Math.max(...R.map(r => r.score)) / (1 + n / 2) | 0}, ${Math.round(m(r => r.t))} s, avancée ${Math.round(100 * m(r => r.av))} %, lots ${m(r => r.lots).toFixed(0)}, au cordeau ${m(r => r.s.st.cordeau).toFixed(1)}/${m(r => r.s.st.commandes).toFixed(1)}, liées ${m(r => r.s.st.liens).toFixed(1)}, erreurs ${m(r => r.s.fautes).toFixed(1)}, or ${Math.round(100 * G.filter(r => r.score / (1 + n / 2) >= 2250).length / Math.max(1, G.length))} platine ${Math.round(100 * G.filter(r => r.score / (1 + n / 2) >= 2450).length / Math.max(1, G.length))} %, échanges ${m(r => r.echanges).toFixed(1)}, échecs ${JSON.stringify(q)}`]); }
  return L;
}
function triche(tr) { const L = [0, 1, 2, 3].map(n => { const R = Array.from({ length: K * 3 }, () => niveau(n, null, tr)), T = R.map(r => r.score).sort((x, y) => x - y); return `${(100 * R.filter(r => r.reussi).length / R.length).toFixed(1)} % (max ${T[T.length - 1]}, 98e centile ${T[Math.floor(T.length * 0.98)]}, moyen ${Math.round(T.reduce((a, v) => a + v, 0) / T.length)})`; }); console.log('triche', tr.padEnd(10), '| niveaux 1 à 4 :', L.join(' | ')); }
function preuve(n) {                                                             // sans chrono ni limite : 20 min par partie, joueur adroit puis joueur au hasard ; à chaque lot, au moins une bonne place
  let lots = 0, imp = 0, ech = 0, sau = 0, com = 0, pire = 0, deb = 0; for (let i = 0; i < 6; i++) { const adr = i < 4, r = niveau(n, PROFILS[i % 2 ? 'maladroit' : 'adroit'], adr ? null : 'hasard', { but: 1e6, temps: 1e6, vies: 1e6, delai: 0, fin: 1200 }); lots += r.lots; imp += r.impossibles; ech += r.echanges; sau += r.sauves; if (adr) { com += r.s.st.commandes; pire = Math.max(pire, 1200 / Math.max(1, r.s.st.commandes)); deb += 1e6 - r.s.vies; } }
  console.log(`niveau ${String(n + 1).padStart(2)} : ${lots} lots, ${imp} sans bonne place, ${ech} échangés par la grue (${(100 * ech / lots).toFixed(1)} %), dont ${sau} sans recours ; ${com} commandes livrées, une toutes les ${pire.toFixed(0)} s au pire, ${deb} débordements`); process.exitCode = imp || pire > 90 ? 1 : 0;
}
// Pour outils/arcade/equite.js : la graine règle le tas, les lots et les commandes ; le sel règle le joueur.
module.exports = { equite: { PROFILS, tirages: J.TIRAGES, jouer(P, n, graine, sel) { tire = J.mulberry(sel); return niveau(n, P, null, undefined, graine); } } };
if (require.main !== module) return;
// La montée : ce que chaque niveau demande et apporte. Pilote sans faute (« virtuose »), puis le même avec un et deux lots posés exprès hors commande ; médianes ramenées au niveau 1.
if (QUI === 'montee') {
  const med = L => L.slice().sort((a, b) => a - b)[Math.floor(L.length / 2)], pc = (L, v) => Math.round(100 * L.filter(x => x >= v).length / L.length) + ' %';
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : J.NB); n++) {
    const p = J.plan(n), R = [[], [], []]; for (let i = 0; i < K; i++) for (const e of [0, 1, 2]) { const x = niveau(n, PROFILS.virtuose, null, undefined, 0, [3, 8].slice(0, e)); if (x.reussi) R[e].push(x); }
    const S = R.map(L => L.map(x => x.score / p.coef)), A = R[0], m = f => Math.round(med(A.map(f))), dit = i => S[i].length ? Math.round(med(S[i])) + ' (or ' + pc(S[i], 2250) + ', platine ' + pc(S[i], 2450) + ')' : 'aucun';
    console.log(`${n + 1} | ${p.titre} | ${p.objectif} | ${p.temps} s données | réussi ${A.length}/${K}` + (A.length ? `, ${m(x => x.t)} s, ${m(x => x.lots)} lots, erreurs ${(A.reduce((a, x) => a + x.s.fautes, 0) / A.length).toFixed(1)}, cordeau et liens ${m(x => x.s.style)}, parts ${m(x => x.s.parts)}` : '') + ` : ${dit(0)} | une erreur ${dit(1)} | deux ${dit(2)} | au mieux ${Math.round(Math.max(0, ...S[0]))}`);
  }
  return;
}
if (process.env.PART) { const [q, a] = process.env.PART.split(':'); if (q === 'table') console.log(table(a.split(',')[0], +a.split(',')[1]).map(x => x[1]).join('\n')); else if (q === 'triche') triche(a); else if (q === 'preuve') preuve(+a); else profil(a); }
else {
  const { execFile } = require('child_process'), L = QUI === 'table' ? Object.keys(PROFILS).flatMap(q => [0, 1, 2].map(i => 'table:' + q + ',' + i)) : QUI === 'preuve' ? Array.from({ length: 20 }, (_, i) => 'preuve:' + i) : [...(QUI === 'tous' ? Object.keys(PROFILS) : [QUI].filter(q => q in PROFILS)).map(q => 'profil:' + q), ...(QUI === 'tous' || QUI === 'triche' ? TRICHE.map(t => 'triche:' + t) : [])];
  let ko = 0; Promise.all(L.map(q => new Promise(r => execFile(process.execPath, [__filename, ...process.argv.slice(2)], { env: Object.assign({}, process.env, { PART: q }), maxBuffer: 1e7 }, (e, o, x) => { if (e) ko++; r(o + (x || '').slice(0, 800)); })))).then(R => { let t = R.join('').trim().split('\n'); if (QUI === 'table') t.sort((a, b) => a.slice(0, 9).localeCompare(b.slice(0, 9)) || +a.match(/niveau +(\d+)/)[1] - +b.match(/niveau +(\d+)/)[1]); console.log(t.join('\n')); if (QUI === 'preuve') console.log(ko ? 'KO ' + ko : 'ok : jamais de lot impossible, jamais de blocage'); process.exit(ko ? 1 : 0); });
}
