// Difficulté de la borne souvenir : les 210 couples jeu et niveau joués par quatre joueurs simulés (souvenir-joueurs.js), mesures gardées dans
// outils/arcade/souvenir-mesures.json (vingt et un quantiles par joueur, de 0 à 100 % par pas de 5). Joueurs inventés, pas de vrais joueurs.
// Usage : node outils/arcade/souvenir-difficulte.js mesurer <jeu,jeu|tous> [niveaux 1,2..|tous]   mesure (trois calculs à la fois, FILES pour changer) ;
//         node outils/arcade/souvenir-difficulte.js bilan <jeu,jeu|tous>                          réussite de chaque joueur aux objectifs en place ;
//         node outils/arcade/souvenir-difficulte.js proposer <jeu,jeu|tous>                       objectifs calculés d'après les mesures (rien n'est écrit).
const path = require('path'), fs = require('fs'), os = require('os'), { execFile } = require('child_process'), R = path.join(__dirname, '..', '..'), F = path.join(__dirname, 'souvenir-mesures.json');
const [, , quoi = 'bilan', jj = 'tous', nn = 'tous'] = process.argv; global.window = global.window || {}; require(R + '/arcade/souvenir.js'); const S = window.PharmacoSouvenir, { NOMS } = require('./souvenir-joueurs.js');
const JEUX = jj === 'tous' ? Object.keys(S.JEUX) : jj.split(','), NIV = nn === 'tous' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : nn.split(',').map(Number), lire = () => { try { return JSON.parse(fs.readFileSync(F)); } catch (e) { return {}; } };
// Parties demandées à l'étalon (les étalons du concours jouent par paires : le double de parties mesurées).
const PARTIES = { minigolf: 24, bowling: 100, tennis: 200, haies: 100, basket: 60, labyrinthe: 60, flipper: 100, tir: 150 };
const quantiles = v => { v = v.slice().sort((a, b) => a - b); return Array.from({ length: 21 }, (_, i) => Math.round(v[Math.round(i / 20 * (v.length - 1))])); };
// Part des parties à v ou plus, d'après les quantiles.
const part = (q, v) => { if (v <= q[0]) return 1; if (v > q[20]) return 0; let i = 0; while (q[i + 1] < v) i++; return 1 - (i + (q[i + 1] === q[i] ? 0 : (v - q[i]) / (q[i + 1] - q[i]))) / 20; };
function mesurer() {
  const file = JEUX.flatMap(j => NIV.map(n => [j, n])), M = lire(), t0 = Date.now(); let act = 0, faits = 0;
  const suite = () => { while (act < (+process.env.FILES || 3) && file.length) { const [j, n] = file.shift(), propre = /tennis|minigolf/.test(j) || (j === 'bowling' && n > 1), s = path.join(os.tmpdir(), 'svm-' + process.pid + '-' + j + n + '.json'); act++;
    execFile('node', [__dirname + (propre ? '/souvenir-etalon.js' : '/souvenir-terrains-etalon.js'), j, String(PARTIES[j] || 100), String(n), s], { env: Object.assign({}, process.env, { FILES: '1' }), timeout: 900000, maxBuffer: 1e7 }, (e, so, se) => { act--; try { const r = JSON.parse(fs.readFileSync(s)), v = r[propre ? n - 1 : n]; fs.unlinkSync(s); (M[j] = M[j] || [])[n - 1] = Object.fromEntries(NOMS.map(p => [p, quantiles(v[p])])); faits++; } catch (x) { console.log('KO', j, n, String(so || '').slice(-300), String(se || e || x).slice(0, 300)); process.exitCode = 1; }
      if (!file.length && !act) { const L = lire(); for (const k of JEUX) { L[k] = L[k] || []; for (const m of NIV) if (M[k] && M[k][m - 1]) L[k][m - 1] = M[k][m - 1]; } const O = {}; for (const k of Object.keys(S.JEUX)) if (L[k]) O[k] = L[k]; fs.writeFileSync(F, '{\n' + Object.entries(O).map(([k, v]) => JSON.stringify(k) + ': [\n' + Array.from(v, x => JSON.stringify(x || null)).join(',\n') + ']').join(',\n') + '\n}\n'); console.log(faits + ' mesures, ' + Math.round((Date.now() - t0) / 1000) + ' s'); } suite(); }); } }; suite();
}
function bilan() {
  const M = lire(), pc = x => String(Math.round(100 * x)).padStart(3);
  for (const j of JEUX) { if (!M[j]) { console.log(j, ': pas de mesure'); continue; } console.log('\n' + j); for (const n of NIV) { const m = M[j][n - 1]; if (!m) continue; const c = S.CIBLES[j][n - 1], h = S.HAUTS[j][n - 1];
    console.log(String(n).padStart(3) + '  objectif ' + String(c).padStart(5) + '  réussite ' + NOMS.map(p => pc(part(m[p], c))).join(' ') + ' %   excellence ' + String(h).padStart(5) + '  ' + NOMS.map(p => pc(part(m[p], h))).join(' ') + ' %   médianes ' + NOMS.map(p => String(m[p][10]).padStart(5)).join(' ')); } }
}
// Objectif d'un niveau : le score médian d'un joueur dont l'adresse monte d'un pas égal d'un niveau à l'autre, de FORCE[0] au premier niveau à FORCE[1] au dixième
// (0 débutant, 1 moyen, 2 bon, 3 très bon). Quatrième étoile : une partie sur dix du très bon, une fois et demie l'objectif au moins, sous le plafond du jeu.
const FORCE = (process.env.FORCE || '0.75,2.6').split(',').map(Number), ECART = 1.5, FIN = { tennis: 1, volley: 1, bowling: 1, basket: 1, twirling: 1, labyrinthe: 1, etageres: 5, seringue: 10, tir: 10, flipper: 10, pastilles: 10, minigolf: 10, tour: 10, badminton: 10, penalty: 10 };
const MAXI = { bowling: 300, tir: 1145, labyrinthe: 1000, penalty: 1500, seringue: 1800 };
function viser(j, m, n) {
  const med = NOMS.map(p => Math.max(1, m[p][10])); for (let i = 1; i < 4; i++) med[i] = Math.max(med[i], med[i - 1]); const f = FORCE[0] + (FORCE[1] - FORCE[0]) * n / 9, i = Math.min(2, Math.floor(f)), u = f - i, pas = FIN[j] || 50, rond = x => Math.round(x / pas) * pas;
  const c = Math.max(pas, rond(med[i] * Math.pow(med[i + 1] / med[i], u))), h = Math.max(rond(Math.max(m['très bon'][18], m.bon[18])), rond(c * ECART), c + pas); return [c, Math.min(h, MAXI[j] || 1e9)];
}
function proposer() { const M = lire(), C = {}, H = {}; for (const j of JEUX) { if (!M[j]) continue; const L = M[j].map((m, n) => viser(j, m, n)); C[j] = L.map(x => x[0]); H[j] = L.map(x => x[1]); console.log(j.padEnd(14) + 'avant ' + S.CIBLES[j].join(' ') + '\n' + ''.padEnd(14) + 'après ' + C[j].join(' ') + '\n' + ''.padEnd(14) + 'excel. ' + H[j].join(' ') + '   (avant ' + S.HAUTS[j].join(' ') + ')\n' + ''.padEnd(14) + 'réussite au 1er, 4e, 7e, 10e : ' + [0, 3, 6, 9].map(n => NOMS.map(p => Math.round(100 * part(M[j][n][p], C[j][n]))).join('/')).join('   ')); } return { C, H }; }
module.exports = { part, lire, S, NOMS };
if (require.main === module) ({ mesurer, bilan, proposer })[quoi]();
