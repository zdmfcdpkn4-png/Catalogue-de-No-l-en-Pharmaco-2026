// Répartition des étoiles, borne par borne : parmi les niveaux réussis, combien finissent à 1, 2, 3 ou 4 étoiles, pour les joueurs simulés de chaque étalon (profils inventés, pas de vrais joueurs).
// Mesure seule : aucun jeu n'est modifié. Les seuils sont relus dans arcade/bilan.js, la graine d'un niveau dans arcade/socle.js.
// Usage : node outils/arcade/etoiles.js                       toutes les bornes, trois processus à la fois, puis le classement des bornes hors repère
//         node outils/arcade/etoiles.js bowling,volley        ces bornes seulement
//         node outils/arcade/etoiles.js classer <fichier>     refait le classement d'après un relevé gardé (une ligne JSON par borne)
//         node outils/arcade/etoiles.js simple [bornes]       le joueur « simple » (simples-*.js) : tous ses gestes dans le vert affiché, jamais au cœur, sans coup spécial ; niveaux 1 à 5, sans raté (A), un raté franc sur dix (B), un sur deux (C) ; puis les bornes qui le paient mal
//                                                             attendu : A médiane 1 900 au moins ; B aucun échec et deux étoiles dans neuf parties sur dix ; C, aux niveaux 1 et 2, l'objectif trois fois sur quatre
//         node outils/arcade/etoiles.js pouce [bornes]        le « pouce réel » aux niveaux 1 et 2 (NIV=1,2) : le maladroit de l'étalon, en plus lent et moins sûr ; attendu : niveau 1 réussi neuf fois sur dix, niveau 2 huit sur dix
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
// Le pouce réel, tiré du maladroit : réaction de 0,4 s au moins, un appui sur huit oublié ou manqué, main une fois et quart moins sûre, 80 ms de retard (RETARD quand l'étalon le lit, sinon ajoutés à son retard ou à son biais). Dans un jeu de pilotage (rea et ret), le doigt corrige sans cesse : 0,25 s entre deux corrections.
const REACTION = /^(reac|rea|rt|reaction|vif)$/, OUBLI = /^(oubli|rate|etourdi|bevue|erreur|err|faute)$/, MAIN = /^(sig|sd|st|tps|temps|px|bruit|ts|tm|sa|sv|doigt|ecart|vise|geste|ang|lon|cap|flou|tempo|si|sx|angle|cote)$/, TARD = /^(biais|retard|ret)$/;
function pouce(P) {
  if (!P || !P.maladroit) return; const m = P.maladroit, q = P.pouce = Array.isArray(m) ? m.slice() : Object.assign({}, m); if (Array.isArray(m)) { q[0] *= 1.25; return; } let tard = !process.env.RETARD || !LIT.v;
  for (const k in m) if (typeof m[k] === 'number') { if (REACTION.test(k)) q[k] = Math.max('rea' in m && 'ret' in m ? 0.25 : 0.4, m[k]); else if (OUBLI.test(k)) q[k] = Math.max(0.125, m[k]); else if (MAIN.test(k)) q[k] = m[k] * 1.25; else if (tard && TARD.test(k)) { q[k] = m[k] + 0.08; tard = false; } }
  LIT.sans = tard;
}
const LIT = { v: false, sans: false };
function brancher(jeu) { LIT.v = /process\.env\.RETARD/.test(fs.readFileSync(path.join(ICI, jeu + '-etalon.js'), 'utf8'));
  const f = path.join(ICI, jeu + '-etalon.js'), graineNiveau = Function(fs.readFileSync(path.join(R, 'arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), hasard = i => 1 + (Math.imul(i + 1, 48271 * 7919) >>> 0) % 1e9;
  globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {}; process.argv.length = 2;
  if (AUTRES[jeu]) {
    const [coupe, appel] = AUTRES[jeu], L = fs.readFileSync(f, 'utf8').split('\n'), k = L.findIndex(l => coupe.test(l)); if (k < 0) throw Error('programme introuvable dans ' + jeu + '-etalon.js');
    const M = require('module'), m = new M(f, module); m.filename = f; m.paths = M._nodeModulePaths(ICI); m._compile(L.slice(0, k).join('\n') + '\n;module.exports.__P = typeof PROFILS === "undefined" ? null : PROFILS;module.exports.__jouer = (nom, n, i, graine) => { const s = ' + appel + '; return { score: ' + (jeu === 'tennis' ? 'C' : 'J') + '.score ? ' + (jeu === 'tennis' ? 'C' : 'J') + '.score(s) : s.score, reussi: !!s.reussi, t: s.tr || s.temps || s.t }; };', f);
    const T = (globalThis.PharmacoArcadeNiveaux[jeu] || {})._coeur || {}; pouce(m.exports.__P); return (nom, n, i) => m.exports.__jouer(nom, n, i, graineNiveau(jeu, n, (T.TIRAGES || [])[n] || 0));
  }
  const E = require(f).equite; if (!E) throw Error('ni equite ni branchement'); pouce(E.PROFILS); return (nom, n, i) => E.jouer(E.PROFILS[nom], n, E.tirages ? graineNiveau(jeu, n, E.tirages[n] || 0) : hasard(5000 + i), 91 + i * 104729 + n);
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

// Le joueur simple. Un cas : r (part de ratés), parties réussies, part à deux étoiles ou plus, médiane.
const LOTS = () => Object.assign({}, ...fs.readdirSync(ICI).filter(f => /^simples-[0-9a-z]\.js$/.test(f)).map(f => require(path.join(ICI, f))));
// Les tirages servis par la salle : le cœur publié par le jeu, ou son module quand il se charge par require.
const tirages = jeu => { const m = require.cache[path.join(R, 'arcade/jeux', jeu + '.js')]; return ((globalThis.PharmacoArcadeNiveaux[jeu] || {})._coeur || {}).TIRAGES || m && m.exports && m.exports.TIRAGES || []; };
function mesurerSimple(jeu) {
  const joue = LOTS()[jeu](), gn = Function(fs.readFileSync(path.join(R, 'arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), D = +env('DUREE', 90) * 1000, K = +env('N', 20), t0 = Date.now(), C = {}; let i = 0;
  for (; i < K && (Date.now() - t0 < D || i < 5); i++) for (const r of [0, 0.1, 0.5]) for (let n = 0; n < (r > 0.3 ? 2 : 5); n++) { const T = tirages(jeu), x = joue(r, n, i, gn(jeu, n, T[n] || 0)), c = C[r + '/' + (n + 1)] = C[r + '/' + (n + 1)] || { n: 0, ok: 0, deux: 0, S: [] }; c.n++; c.ok += !!x.reussi; c.deux += !!x.reussi && etoiles(x.score, n) > 1; c.S.push(Math.round(x.score / coef(n))); }
  for (const k in C) { const S = C[k].S.sort((a, b) => a - b); C[k].med = S[S.length >> 1]; C[k].min = S[0]; delete C[k].S; } return { jeu, simple: 1, parties: i, C };
}
function jugerSimple(r) { const D = []; let g = 0; const note = (v, m) => { if (v > 0) { g += v; D.push([v, m]); } }; for (let n = 1; n < 6; n++) { const a = r.C['0/' + n], b = r.C['0.1/' + n]; note((1900 - a.med) / 10, 'A' + n + ' ' + a.med); note(Math.max(100 - pc(b.ok, b.n), 90 - pc(b.deux, b.n)) / 2, 'B' + n + ' ' + pc(b.ok, b.n) + ' % réussis, ' + pc(b.deux, b.n) + ' % à deux étoiles'); if (n < 3) { const c = r.C['0.5/' + n]; note((75 - pc(c.ok, c.n)) / 2, 'C' + n + ' ' + pc(c.ok, c.n) + ' % réussis'); } } return { g: Math.round(g), D: D.sort((x, y) => y[0] - x[0]).map(d => d[1]) }; }
function direSimple(r) { const L = (k, m, f) => Array.from({ length: m }, (_, i) => f(r.C[k + '/' + (i + 1)])).join(' '); console.log(r.jeu.padEnd(14) + ' A ' + L('0', 5, c => c.med) + ' | B ' + L('0.1', 5, c => c.med + ' (' + pc(c.ok, c.n) + '/' + pc(c.deux, c.n) + ')') + ' | C ' + L('0.5', 2, c => c.med + ' (' + pc(c.ok, c.n) + ')')); }
function classerSimple(L) { const T = L.map(r => [r, jugerSimple(r)]).sort((a, b) => b[1].g - a[1].g); console.log('\nPAIENT MAL LE JOUEUR SIMPLE, de la plus sévère à la moins (indice)'); for (const [r, j] of T) if (j.g > 0) console.log(String(j.g).padStart(4), r.jeu.padEnd(14), j.D.join(' ; ')); console.log('\nCONFORMES :', T.filter(x => !x[1].g).map(x => x[0].jeu).join(', ') || 'aucune'); }

function mesurerPouce(jeu) { const joue = brancher(jeu), t0 = Date.now(), C = {}, K = +env('N', 40), D = +env('DUREE', 60) * 1000; let i = 0; for (; i < K && (Date.now() - t0 < D || i < 8); i++) for (const n of NIV) { const x = joue('pouce', n, i), c = C[n + 1] = C[n + 1] || { n: 0, ok: 0, S: [] }; c.n++; c.ok += !!x.reussi; c.S.push(Math.round(x.score / coef(n))); } for (const k in C) { const S = C[k].S.sort((a, b) => a - b); C[k].med = S[S.length >> 1]; delete C[k].S; } return { jeu, parties: i, C, sans: LIT.sans }; }
const but1 = n => n === '1' ? 90 : 80, direPouce = r => console.log(r.jeu.padEnd(14) + Object.entries(r.C).map(([n, c]) => ' n' + n + ' ' + String(pc(c.ok, c.n)).padStart(3) + ' % réussis, médiane ' + c.med).join(' |') + (r.sans ? ' | sans retard ajouté' : '') + (Object.entries(r.C).some(([n, c]) => pc(c.ok, c.n) < but1(n)) ? '  <- ÉCHOUE' : ''));
function classerPouce(L) { const e = r => Math.max(...Object.entries(r.C).map(([n, c]) => but1(n) - pc(c.ok, c.n))); console.log('\nÉCHOUENT AU POUCE RÉEL : ' + (L.filter(r => e(r) > 0).sort((a, b) => e(b) - e(a)).map(r => r.jeu + ' (' + Object.values(r.C).map(c => pc(c.ok, c.n)).join(' et ') + ' %)').join(', ') || 'aucune')); }
const SIMPLE = process.argv[2] === 'simple', POUCE = process.argv[2] === 'pouce', quoi = SIMPLE || POUCE ? process.argv[3] : process.argv[2];
if (quoi === '--un') { try { const r = env('POUCE_', '') ? mesurerPouce(process.argv[3]) : env('SIMPLE_', '') ? mesurerSimple(process.argv[3]) : mesurer(process.argv[3] || ''); fs.writeSync(1, '\n@@' + JSON.stringify(r) + '\n'); process.exit(0); } catch (e) { fs.writeSync(1, '\n@@' + JSON.stringify({ jeu: env('JEU_', ''), erreur: String(e.message).slice(0, 200) }) + '\n'); process.exit(0); } }
else if (quoi === 'classer') { const L = fs.readFileSync(process.argv[3], 'utf8').split('\n').filter(Boolean).map(JSON.parse), V = [...new Map(L.map(r => [r.jeu, r])).values()].filter(r => !r.erreur); V.forEach(dire); classer(V); }
else {
  let L = fs.readFileSync(path.join(R, 'arcade/donnees.js'), 'utf8').match(/"n": "([a-z0-9]+)", "t"/g).map(x => x.split('"')[3]).filter(j => !SANS.includes(j)); L = quoi ? quoi.split(',') : SIMPLE ? Object.keys(LOTS()) : L.filter(j => j !== 'flipper').concat(L.includes('flipper') ? ['flipper'] : []); const T = []; let i = 0;
  const suite = () => new Promise(ok => { const go = () => { if (i >= L.length) return ok(); const jeu = L[i++]; require('child_process').execFile(process.execPath, [__filename, '--un', jeu], { maxBuffer: 1e8, env: Object.assign({}, process.env, { JEU_: jeu }, SIMPLE ? { SIMPLE_: 1 } : {}, POUCE ? { POUCE_: 1, RETARD: /^(basket|rugby)$/.test(jeu) ? '0.08' : '80', NIV: env('NIV', '1,2') } : {}) }, (e, o) => { const l = String(o).split('\n').find(x => x.startsWith('@@')), r = l ? JSON.parse(l.slice(2)) : { jeu, erreur: String(e && e.message).slice(0, 200) }; T.push(r); if (env('SORTIE', '')) fs.appendFileSync(process.env.SORTIE, JSON.stringify(r) + '\n'); r.erreur ? console.log('\n' + jeu + ' : NON BRANCHÉ, ' + r.erreur) : POUCE ? direPouce(r) : SIMPLE ? direSimple(r) : dire(r); go(); }); }; go(); });
  Promise.all(Array.from({ length: +env('P', 3) }, suite)).then(() => { (POUCE ? classerPouce : SIMPLE ? classerSimple : classer)(T.filter(r => !r.erreur)); });
}
