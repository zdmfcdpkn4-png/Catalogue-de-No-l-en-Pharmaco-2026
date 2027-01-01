// Difficulté de la borne souvenir : les 210 couples jeu et niveau joués par quatre joueurs simulés (souvenir-joueurs.js), mesures gardées dans
// outils/arcade/souvenir-mesures.json (vingt et un quantiles par joueur, de 0 à 100 % par pas de 5). Joueurs inventés, pas de vrais joueurs.
// Usage : node outils/arcade/souvenir-difficulte.js mesurer <jeu,jeu|tous> [niveaux 1,2..|tous]   mesure (trois calculs à la fois, FILES pour changer) ;
//         node outils/arcade/souvenir-difficulte.js bilan <jeu,jeu|tous>                          réussite de chaque joueur aux objectifs en place ;
//         node outils/arcade/souvenir-difficulte.js proposer <jeu,jeu|tous>                       objectifs calculés d'après les mesures (rien n'est écrit) ;
//         node outils/arcade/souvenir-difficulte.js appliquer <jeu,jeu|tous>                      les mêmes, écrits dans CIBLES et HAUTS de arcade/souvenir.js.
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
// (0 débutant, 1 moyen, 2 bon, 3 très bon). Quatrième étoile : une partie sur dix du très bon, l'objectif et un seizième au moins, sous le plafond du jeu.
const FORCE = (process.env.FORCE || '0.5,2.5').split(',').map(Number), ECART = 1.06, FIN = { tennis: 1, volley: 1, bowling: 5, basket: 1, twirling: 1, labyrinthe: 1, etageres: 5, seringue: 10, tir: 10, flipper: 10, pastilles: 10, minigolf: 10, tour: 10, badminton: 10, penalty: 10 };
// Volley, niveau 1 : trois points gagnés plutôt que deux (choix du pharmacien, 31 décembre, avec le bowling à 80 points).
// Tennis : quatre points du troisième au dixième niveau, l'automate se chargeant de la montée (l'échelle, de 0 à 9 points, est trop courte pour plus fin).
// Natation, niveaux 4 à 10 : échelonnés pour le joueur moyen (demande du pharmacien, 31 décembre), qui passe de deux parties réussies sur trois au niveau 3 à une
// sur deux au 4, puis descend par marches égales jusqu'à une sur vingt au 10 (il tombait à une sur cinq dès le 4, à rien au 7).
const FIXE = { volley: { 0: 3 }, tennis: [3, 3, 4, 4, 4, 4, 4, 4, 4, 4], natation: { 3: 1340, 4: 1630, 5: 1650, 6: 1460, 7: 1600, 8: 1690, 9: 1720 } };
// Jeux au terrain comparable d'un niveau à l'autre : l'objectif ne redescend jamais (moyenne des niveaux qui se croisent, le jeu durcissant de lui-même).
const MONTE = ['bowling', 'tennis', 'minigolf'];
function monter(L, pas) { const B = []; for (const v of L) { B.push([v, 1]); while (B.length > 1 && B[B.length - 2][0] > B[B.length - 1][0]) { const [a, n] = B.pop(), [b, m] = B.pop(); B.push([(a * n + b * m) / (n + m), n + m]); } } return B.flatMap(([v, n]) => Array(n).fill(Math.round(v / pas) * pas)); }
const MAXI = { bowling: 300, tir: 1145, labyrinthe: 1000, penalty: 1500, seringue: 1800 };
function viser(j, m, n) {
  const med = NOMS.map(p => Math.max(1, m[p][10])); for (let i = 1; i < 4; i++) med[i] = Math.max(med[i], med[i - 1]); const f = FORCE[0] + (FORCE[1] - FORCE[0]) * n / 9, i = Math.min(2, Math.floor(f)), u = f - i, pas = FIN[j] || 50, rond = x => Math.round(x / pas) * pas;
  const c = (FIXE[j] || {})[n] || Math.max(pas, rond(med[i] * Math.pow(med[i + 1] / med[i], u))), h = Math.max(rond(Math.max(m['très bon'][18], m.bon[18])), Math.floor(c * ECART / pas) * pas, c + pas); return [c, Math.min(h, MAXI[j] || 1e9)];
}
function proposer() { const M = lire(), C = {}, H = {}; for (const j of JEUX) { if (!M[j]) continue; const L = M[j].map((m, n) => viser(j, m, n)), pas = FIN[j] || 50; C[j] = L.map(x => x[0]); if (MONTE.includes(j)) C[j] = monter(C[j], pas); H[j] = L.map((x, n) => Math.max(x[1], Math.floor(C[j][n] * ECART / pas) * pas, C[j][n] + pas)); console.log(j.padEnd(14) + 'avant ' + S.CIBLES[j].join(' ') + '\n' + ''.padEnd(14) + 'après ' + C[j].join(' ') + '\n' + ''.padEnd(14) + 'excel. ' + H[j].join(' ') + '   (avant ' + S.HAUTS[j].join(' ') + ')\n' + ''.padEnd(14) + 'réussite au 1er, 4e, 7e, 10e : ' + [0, 3, 6, 9].map(n => NOMS.map(p => Math.round(100 * part(M[j][n][p], C[j][n]))).join('/')).join('   ')); } return { C, H }; }
function appliquer() {
  const { C, H } = proposer(), f = R + '/arcade/souvenir.js'; let t = fs.readFileSync(f, 'utf8'); for (const [nom, N] of [['CIBLES', C], ['HAUTS', H]]) for (const j in N) { const re = new RegExp('(const ' + nom + ' = \\{[^\\n]*?\\b' + j + ': )\\[[^\\]]*\\]'); if (!re.test(t)) throw Error(nom + ' ' + j); t = t.replace(re, (_, a) => a + '[' + N[j].join(', ') + ']'); } fs.writeFileSync(f, t);
}
module.exports = { part, lire, S, NOMS };
if (require.main === module) ({ mesurer, bilan, proposer, appliquer })[quoi]();
