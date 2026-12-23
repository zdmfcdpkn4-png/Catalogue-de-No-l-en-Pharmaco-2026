/* Tirage des Pharmadoku hors du fil de la page : elle ne se fige jamais. */
self.window = self; self.document = {};
importScripts("../casse-tete.js", "themes.js", "generateur.js");
const G = PharmadokuGenerateur.creer(PharmacoCasseTete.NOYAU, PharmacoCasseTete.GRILLES.filter(g => !/25$/.test(g.id)), PharmadokuThemes);
onmessage = e => { const N = G.niveau(e.data.k, Math.random, e.data.decor); postMessage({ k: e.data.k, opt: N.opt, regles: N.regles, plans: N.plans }); };
