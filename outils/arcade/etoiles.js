// Répartition des étoiles, borne par borne : parmi les niveaux réussis, combien finissent à 1, 2, 3 ou 4 étoiles, pour les joueurs simulés de chaque étalon (profils inventés, pas de vrais joueurs).
// Mesure seule : aucun jeu n'est modifié. Les seuils sont relus dans arcade/bilan.js, la graine d'un niveau dans arcade/socle.js.
// Usage : node outils/arcade/etoiles.js                       toutes les bornes, trois processus à la fois, puis le classement des bornes hors repère
//         node outils/arcade/etoiles.js bowling,volley        ces bornes seulement
//         node outils/arcade/etoiles.js classer <fichier>     refait le classement d'après un relevé gardé (une ligne JSON par borne)
// Options : N=30 (parties par case), NIV=1,3,5,8, DUREE=90 (secondes au plus par borne : une borne lente joue moins de parties, le nombre est affiché), SORTIE=<fichier> (garde le relevé), P=3 (processus).
// Repères : aux niveaux 1 et 3, un moyen qui réussit a au moins deux étoiles une fois sur deux, et parfois trois ; l'adroit en a surtout trois ; la quatrième reste sous 20 % pour l'adroit.
const path = require('path'), fs = require('fs'), ICI = __dirname, R = path.join(ICI, '../..'), env = (k, d) => process.env[k] || d;
const NOMS = ['maladroit', 'moyen', 'adroit'], NIV = env('NIV', '1,3,5,8').split(',').map(v => v - 1), N = +env('N', 30), SANS = ['handball', 'pharmadoku', 'tir'];
const SEUILS = JSON.parse(fs.readFileSync(path.join(R, 'arcade/bilan.js'), 'utf8').match(/NIV = (\[\[.*?\]\])/)[1]).map(s => s[0]), coef = n => 1 + n / 2, etoiles = (v, n) => SEUILS.filter(s => v >= Math.ceil(s * coef(n) / 10) * 10).length;

// Les étalons qui n'exportent pas `equite` : appel = ce qu'il faut jouer, écrit avec les noms de l'étalon ; coupe = la première ligne de son programme, qui ne doit pas s'exécuter ici.
const FORME = '(1 + 0.2 * (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7)';
const AUTRES = {
  athletisme: [/^if \(ARG\[0\]/, 'partie(PROFILS[nom], n, graine, forme(), {}, false, false)'], aviron: [/^const MODE/, 'course(PROFILS[nom], n, forme())'], biathlon: [/^\/\/ Ceux qui martèlent/, 'course(PROFILS[nom], n, 0, forme())'],
  boxe: [/^if \(a1 ===/, 'manche(n, pilote(PROFILS[nom], Math.max(0.75, 1 + gauss() * 0.08)), {})'], duel: [/^if \(a1 ===/, 'manche(n, pilote(PROFILS[nom], Math.max(0.75, 1 + gauss() * 0.08)), {})'], judo: [/^if \(a1 ===/, 'manche(n, pilote(PROFILS[nom], facteur()), {})'],
  gelule: [/^\/\/ Ceux qui martèlent/, 'partie(PROFILS[nom], n, 0, forme())'], gym: [/^if \(mode ===/, 'partie(PROFILS[nom], n, forme())'], hockey: [/^if \(A ===/, '(r => r.s)(manche(n, pilote(PROFILS[nom], 0.9 + alea() * 0.2)))'], plongeon: [/^if \(process\.argv\[2\]/, 'partie(PROFILS[nom], n, 0, forme())'],
  surf: [/^if \(process\.argv\[2\]/, 'partie(nom, n, 900 + i * 37, forme())'], kayak: [/^if \(require\.main/, 'descente(PROFILS[nom], n, Math.max(0.6, ' + FORME + '))'], ski: [/^if \(require\.main/, 'descendre(PROFILS[nom], n, graine, Math.max(0.6, ' + FORME + '), {})'],
  rugby: [/^if \(require\.main/, 'jouer(PROFILS[nom], n, 0, Math.max(0.6, ' + FORME + '), {})'], tennis: [/^if \(require\.main/, 'jouer(n, PROFILS[nom])'],
};
function brancher(jeu) {
  const f = path.join(ICI, jeu + '-etalon.js'), graineNiveau = Function(fs.readFileSync(path.join(R, 'arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), hasard = i => 1 + (Math.imul(i + 1, 48271 * 7919) >>> 0) % 1e9;
  globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {}; process.argv.length = 2;
  if (AUTRES[jeu]) {
    const [coupe, appel] = AUTRES[jeu], L = fs.readFileSync(f, 'utf8').split('\n'), k = L.findIndex(l => coupe.test(l)); if (k < 0) throw Error('programme introuvable dans ' + jeu + '-etalon.js');
    const M = require('module'), m = new M(f, module); m.filename = f; m.paths = M._nodeModulePaths(ICI); m._compile(L.slice(0, k).join('\n') + '\n;module.exports.__jouer = (nom, n, i, graine) => { const s = ' + appel + '; return { score: ' + (jeu === 'tennis' ? 'C' : 'J') + '.score ? ' + (jeu === 'tennis' ? 'C' : 'J') + '.score(s) : s.score, reussi: !!s.reussi, t: s.tr || s.temps || s.t }; };', f);
    const T = (globalThis.PharmacoArcadeNiveaux[jeu] || {})._coeur || {}; return (nom, n, i) => m.exports.__jouer(nom, n, i, graineNiveau(jeu, n, (T.TIRAGES || [])[n] || 0));
  }
  const E = require(f).equite; if (!E) throw Error('ni equite ni branchement'); return (nom, n, i) => E.jouer(E.PROFILS[nom], n, E.tirages ? graineNiveau(jeu, n, E.tirages[n] || 0) : hasard(5000 + i), 91 + i * 104729 + n);
}
function mesurer(jeu) {
  const joue = brancher(jeu), t0 = Date.now(), fin = +env('DUREE', 90) * 1000, C = {}; let i = 0; for (; i < N && Date.now() - t0 < fin; i++) for (const n of NIV) for (const nom of NOMS) {
    const c = C[nom + (n + 1)] = C[nom + (n + 1)] || { n: 0, e: [0, 0, 0, 0], S: [] }, r = joue(nom, n, i); if (!Number.isFinite(r.score)) throw Error('score illisible'); c.n++; if (r.reussi) { c.e[Math.max(1, etoiles(r.score, n)) - 1]++; c.S.push(Math.round(r.score / coef(n))); } }
  for (const k in C) { const S = C[k].S.sort((a, b) => a - b), q = u => S.length ? S[Math.floor(u * (S.length - 1))] : null; C[k].q = [q(0), q(0.1), q(0.5), q(0.9), q(1)]; delete C[k].S; } return { jeu, parties: i, s: Math.round((Date.now() - t0) / 1000), C };
}
const pc = (a, b) => b ? Math.round(100 * a / b) : null, case_ = (r, nom, n) => r.C[nom + (n + 1)], reussis = c => c.e.reduce((a, b) => a + b, 0), auMoins = (c, k) => pc(c.e.slice(k - 1).reduce((a, b) => a + b, 0), reussis(c));
// Écart aux repères, en points de pourcentage cumulés ; les cases de moins de cinq réussites ne jugent personne.
function juger(r) {
  const D = []; let g = 0; const note = (v, m) => { if (v > 0) { g += v; D.push([v, m]); } };
  for (const n of NIV) { const m = case_(r, 'moyen', n), a = case_(r, 'adroit', n), L = 'n' + (n + 1); if (n < 3 && reussis(m) >= 5) { note(50 - auMoins(m, 2), 'moyen ' + L + ' : 2 étoiles ou plus ' + auMoins(m, 2) + ' %'); if (auMoins(m, 3) < 4) note(8, 'moyen ' + L + ' : jamais 3 étoiles'); } if (reussis(a) >= 5) { note(50 - auMoins(a, 3), 'adroit ' + L + ' : 3 étoiles ou plus ' + auMoins(a, 3) + ' %'); note(auMoins(a, 4) - 20, 'adroit ' + L + ' : 4 étoiles ' + auMoins(a, 4) + ' %'); } }
  return { g: Math.round(g), D: D.sort((a, b) => b[0] - a[0]).map(d => d[1]) };
}
function dire(r) { console.log('\n' + r.jeu + ' (' + r.parties + ' parties par case, ' + r.s + ' s)'); for (const n of NIV) console.log('  niveau ' + (n + 1) + ' | ' + NOMS.map(nom => { const c = case_(r, nom, n), k = reussis(c); return nom + ' ' + String(pc(k, c.n)).padStart(3) + ' % réussis' + (k ? ' : ' + c.e.map(v => String(pc(v, k)).padStart(3)).join(' /') + ' (médiane ' + c.q[2] + ', ' + c.q[1] + ' à ' + c.q[3] + ')' : ''); }).join(' | ')); }
function classer(L) { const T = L.map(r => [r, juger(r)]).sort((a, b) => b[1].g - a[1].g); console.log('\nHORS REPÈRE, de la plus injuste à la moins (écarts cumulés, en points)'); for (const [r, j] of T) if (j.g > 0) console.log(String(j.g).padStart(4), r.jeu.padEnd(14), j.D.join(' ; ')); console.log('\nDANS LES REPÈRES :', T.filter(x => !x[1].g).map(x => x[0].jeu).join(', ') || 'aucune'); }

const quoi = process.argv[2];
if (quoi === '--un') { try { const r = mesurer(process.argv[3] || ''); fs.writeSync(1, '\n@@' + JSON.stringify(r) + '\n'); process.exit(0); } catch (e) { fs.writeSync(1, '\n@@' + JSON.stringify({ jeu: env('JEU_', ''), erreur: String(e.message).slice(0, 200) }) + '\n'); process.exit(0); } }
else if (quoi === 'classer') { const L = fs.readFileSync(process.argv[3], 'utf8').split('\n').filter(Boolean).map(JSON.parse), V = [...new Map(L.map(r => [r.jeu, r])).values()].filter(r => !r.erreur); V.forEach(dire); classer(V); }
else {
  let L = fs.readFileSync(path.join(R, 'arcade/donnees.js'), 'utf8').match(/"n": "([a-z0-9]+)", "t"/g).map(x => x.split('"')[3]).filter(j => !SANS.includes(j)); L = quoi ? quoi.split(',') : L.filter(j => j !== 'flipper').concat(L.includes('flipper') ? ['flipper'] : []); const T = []; let i = 0;
  const suite = () => new Promise(ok => { const go = () => { if (i >= L.length) return ok(); const jeu = L[i++]; require('child_process').execFile(process.execPath, [__filename, '--un', jeu], { maxBuffer: 1e8, env: Object.assign({}, process.env, { JEU_: jeu }) }, (e, o) => { const l = String(o).split('\n').find(x => x.startsWith('@@')), r = l ? JSON.parse(l.slice(2)) : { jeu, erreur: String(e && e.message).slice(0, 200) }; T.push(r); if (env('SORTIE', '')) fs.appendFileSync(process.env.SORTIE, JSON.stringify(r) + '\n'); r.erreur ? console.log('\n' + jeu + ' : NON BRANCHÉ, ' + r.erreur) : dire(r); go(); }); }; go(); });
  Promise.all(Array.from({ length: +env('P', 3) }, suite)).then(() => { classer(T.filter(r => !r.erreur)); });
}
