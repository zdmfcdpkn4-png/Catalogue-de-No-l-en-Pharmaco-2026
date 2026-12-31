// Quatre joueurs simulés (débutant, moyen, bon, très bon) pour les étalons de la borne souvenir. Joueurs inventés, pas de vrais joueurs.
// Les profils viennent des étalons du concours (outils/etalon-<jeu>.js, seulement lus) : débutant = « maladroit », moyen = « moyen », bon = « bon » et très bon
// = « adroit » quand l'étalon a les deux ; sinon bon = « adroit », et très bon prolonge d'un demi-pas le chemin de moyen à adroit.
// Chargé par « node -r » avant un étalon du concours (JEU, SVT posés par souvenir-terrains-etalon.js) : relève les scores bruts, écrit une ligne JSON et s'arrête.
const NOMS = ['débutant', 'moyen', 'bon', 'très bon'];
const plus = (a, m) => typeof a === 'number' && typeof m === 'number' && a > 0 && m > 0 ? a * Math.sqrt(a / m) : Array.isArray(a) && Array.isArray(m) && a.length === m.length ? a.map((x, i) => plus(x, m[i])) : a;
const prolonger = (a, m) => Array.isArray(a) ? plus(a, m) : Object.fromEntries(Object.keys(a).map(k => [k, m && k in m ? plus(a[k], m[k]) : a[k]]));
// P : { adroit, bon?, moyen, maladroit } de l'étalon ; rend les quatre profils.
const quatre = P => ({ 'débutant': P.maladroit, moyen: P.moyen, bon: P.bon || P.adroit, 'très bon': P.bon ? P.adroit : prolonger(P.adroit, P.moyen) });
module.exports = { NOMS, quatre };
if (process.env.SVJ) {
  const M = require('module'), avant = M.prototype._compile, F = process.env.JEU, coeur = require('path').join(__dirname, '..', '..', 'jeux.js');
  global.SV_JOUEURS = () => {
    const c = require(coeur)._coeur, V = [], vus = new Set(), P = {}, OUT = {};
    for (const k of Object.keys(c)) {
      if (F === 'bowling' ? k === 'brutBowling' : F === 'flipper' ? k === 'noteFlipper' : /^note/.test(k) && !/Bowling|Flipper/.test(k)) { const o = c[k], b = c['brut' + k.slice(4)]; c[k] = function (s) {
        const r = o.apply(this, arguments); if (F === 'bowling') V.push(r); else if (!vus.has(s)) { vus.add(s); V.push(/Tennis|Volley/.test(k) ? s.pour : b ? b(s) : s.brut !== undefined ? s.brut : s.points !== undefined ? s.points : s.score !== undefined ? s.score : s.compte); } return r; }; }
    }
    return (jouer, nom, args) => { const m = /^(adroit|bon|moyen|maladroit)( \(|$)/.exec(nom); if (!m) return; P[m[1]] = args; if (m[1] !== 'maladroit') return;
      const dire = console.log, Q = quatre(Object.fromEntries(Object.entries(P).map(([k, a]) => [k, F === 'bowling' ? a : a[0]]))); console.log = () => {};
      for (const n of NOMS) { V.length = 0; vus.clear(); if (F === 'bowling') jouer(n, ...Q[n]); else jouer(n, Q[n], ...args.slice(1)); OUT[n] = V.map(x => Math.max(0, Math.round(x))); }
      console.log = dire; console.log(JSON.stringify(OUT)); process.exit(0); };
  };
  M.prototype._compile = function (t, f) {
    if (/outils.etalon(-\w+)?\.js$/.test(f)) { const nom = F === 'flipper' ? 'profilFlipper' : 'profil'; if (!t.includes('\n' + nom + "('")) throw Error('étalon changé : ' + f);
      if (/haies/.test(f)) t = t.replace('? 1 : 300;', '? 1 : +process.env.K || 300;');
      t = t.replace(/; profil\('/g, ";\nprofil('").replace(new RegExp('^' + nom + "\\('", 'gm'), "SV_J(" + nom + ", '").replace(new RegExp('^SV_J\\((' + nom + "), ('[^']*'), (.*)\\);", 'gm'), 'SV_J($1, $2, [$3]);').replace(/^function (partie|profil)\(/m, x => 'const SV_J = SV_JOUEURS();\n' + x); }
    return avant.call(this, t, f); };
}
