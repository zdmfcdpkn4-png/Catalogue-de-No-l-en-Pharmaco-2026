// Les étoiles du bandeau vivent-elles pendant la partie ? (demande du pharmacien, 27 décembre : elles restaient éteintes jusqu'au bilan.)
// Pour un joueur moyen simulé qui réussit : la valeur envoyée aux étoiles à 25, 50, 75 et 97 % de la partie, puis le score final, ramenés au niveau 1.
// Le jeu expose _coeur.enVue(s) quand une part du score n'est versée qu'à l'arrivée ; sans elle, c'est le score en cours qui est lu.
// Usage : node outils/arcade/etoiles-vives.js labyrinthe,ski     (sans argument : toutes les bornes sauf handball, pharmadoku et tir) ; NIV=1,3,5 N=12 PROFIL=moyen
// OK si, sur la médiane : à mi-partie 20 à 85 % du score final, à 97 % au moins 80 %, et si l'aiguille ne recule jamais de plus de 250 points d'un coup dans plus d'une partie sur quatre.
const fs = require('fs'), path = require('path'), cp = require('child_process'), env = (k, d) => process.env[k] || d, SANS = ['handball', 'pharmadoku', 'tir'];
if (process.argv[2] !== '--un') {
  const L = process.argv[2] ? process.argv[2].split(',') : fs.readdirSync(path.join(__dirname, '../../arcade/jeux')).map(f => f.slice(0, -3)).filter(j => !SANS.includes(j)); let i = 0, ko = 0;
  const go = () => i < L.length ? new Promise(f => cp.execFile(process.execPath, [__filename, '--un', L[i++]], { timeout: 60000 }, (e, o) => { const l = (o || '').split('\n').find(x => x.startsWith('@@')); console.log(l ? l.slice(2) : 'KO  illisible'); if (!l || l.startsWith('@@KO')) ko++; f(); })).then(go) : null;
  Promise.all([go(), go(), go()]).then(() => console.log(L.length - ko + '/' + L.length + ' bornes')); return;
}
const jeu = process.argv[3], NIV = env('NIV', '1,3,5').split(',').map(v => v - 1), N = +env('N', 12), vus = new Set(); let suite = [], fils = new Map(), cles = '', voie = '';
// Le cœur du jeu est enveloppé dès sa naissance : après chaque pas, la valeur montrée aux étoiles est notée, partie par partie. Certains joueurs simulés essaient leurs gestes sur des copies : seule la partie la plus longue, la vraie, est lue.
function envelopper(c) {
  if (!c || typeof c !== 'object' || vus.has(c)) return; vus.add(c); const k = ['enVue', 'enCours', 'direct', 'score', 'points'].find(q => typeof c[q] === 'function'); cles = Object.keys(c).filter(q => typeof c[q] === 'function').join(' '); if (!k && c.scorer) { voie = 'scorer'; const f = c.scorer; c.scorer = function (p) { const v = f.apply(this, arguments); if (!fils.has(c)) fils.set(c, []); fils.get(c).push(v, v, v, v); return v; }; return; }   // bowling : le score se calcule après chaque lancer
  if (!k) return; voie = k;
  for (const q of ['pas', 'unPas', 'avancer', 'un', 'etape']) if (typeof c[q] === 'function') { const f = c[q]; c[q] = function (s) { const r = f.apply(this, arguments); if (s && s.essai === true) return r; let v; try { v = c[k](s); if (k === 'enVue' && typeof c.score === 'function') v = Math.max(v, 0); } catch (e) {} if (v && typeof v === 'object') v = v.score; if (Number.isFinite(v)) { if (!fils.has(s)) fils.set(s, []); fils.get(s).push(v); } return r; }; }
}
const PX = new Proxy({}, { set(o, k, v) { if (v && v._coeur) envelopper(v._coeur); o[k] = v; return true; } }); Object.defineProperty(globalThis, 'PharmacoArcadeNiveaux', { get: () => PX, set: () => {} });
const M = require('module'), charge = M._load; M._load = function () { const r = charge.apply(this, arguments); if (/arcade.jeux/.test(String(arguments[0]))) envelopper(r); return r; };
const f = path.join(__dirname, 'etoiles.js'), m = new M(f, module); m.filename = f; m.paths = M._nodeModulePaths(__dirname); m._compile(fs.readFileSync(f, 'utf8').split('const quoi = process.argv[2];')[0] + '\nmodule.exports = { brancher, coef };', f);
const dire = t => { fs.writeSync(1, '\n@@' + t + '\n'); process.exit(0); };
try {
  const joue = m.exports.brancher(jeu), t0 = Date.now(), O = []; let bien = true;
  for (const n of NIV) {
    const A = []; let chutes = 0; for (let i = 0; i < N * 2 && A.length < N && Date.now() - t0 < 40000; i++) {
      fils.clear(); const r = joue(env('PROFIL', 'moyen'), n, i); suite = [...fils.values()].reduce((a, b) => b.length > a.length ? b : a, []); if (!r.reussi || suite.length < 20) continue; const c = m.exports.coef(n), T = suite.map(v => v / c), a = q => T[Math.floor(q * (T.length - 1))]; let haut = 0, pire = 0; for (let j = 0; j < T.length; j++) { haut = Math.max(haut, T[j]); if (j > 60) pire = Math.max(pire, T[j - 60] - T[j]); } if (pire > 250) chutes++; A.push([a(0.25), a(0.5), a(0.75), a(0.97), r.score / c]); }
    if (!A.length) { bien = false; O.push('n' + (n + 1) + ' illisible'); continue; } const d = [0, 1, 2, 3, 4].map(k => { const z = A.map(x => x[k]).sort((x, y) => x - y); return Math.round(z[z.length >> 1]); }), ok = d[1] >= 0.2 * d[4] && d[1] <= 0.85 * d[4] && d[3] >= 0.8 * d[4] && chutes <= A.length / 4; bien = bien && ok; O.push('n' + (n + 1) + (ok ? ' ' : ' ! ') + d.join(' ') + (chutes ? ' (reculs ' + chutes + '/' + A.length + ')' : '')); }
  dire((bien ? 'ok  ' : 'KO  ') + jeu.padEnd(14) + voie.padEnd(8) + O.join(' | ') + (O.every(x => /illisible/.test(x)) ? ' : ' + cles : ''));
} catch (e) { dire('KO  ' + jeu + ' ' + String(e.message).slice(0, 160)); }
