// Outils du joueur « simple » (etoiles.js simple) : il fait les bons gestes dans la zone verte, jamais au cœur (ni pile ni parfait), sans coup spécial ni bonus, et rate franchement une part donnée de ses gestes.
// ouvrir(jeu, coupe, expose) : charge <jeu>-etalon.js sans lancer son programme (coupe : motif de la première ligne à ne pas exécuter) et rend l'objet écrit dans expose, avec les noms internes de l'étalon.
const path = require('path'), fs = require('fs'), M = require('module'), ICI = __dirname;
globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
function ouvrir(jeu, coupe, expose) {
  const f = path.join(ICI, jeu + '-etalon.js'), L = fs.readFileSync(f, 'utf8').split('\n'), k = L.findIndex(l => coupe.test(l)); if (k < 0) throw Error('programme introuvable dans ' + jeu + '-etalon.js');
  const a = process.argv; process.argv = a.slice(0, 2); const m = new M(f, module); m.filename = f; m.paths = M._nodeModulePaths(ICI); try { m._compile(L.slice(0, k).join('\n') + '\n;module.exports.__o = ' + expose + ';', f); } finally { process.argv = a; } return m.exports.__o;
}
// Un tirage à graine, et les ratés : une fonction qui dit, geste après geste, si celui-ci est manqué (part r).
const des = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
module.exports = { ouvrir, des };
