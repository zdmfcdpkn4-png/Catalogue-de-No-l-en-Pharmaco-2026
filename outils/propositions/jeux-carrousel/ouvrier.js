/* Tirage des Pharmadoku hors du fil de la page : elle ne se fige jamais. */
self.window = self; self.document = {};
importScripts("casse-tete.js", "generateur.js");
const G = PharmadokuGenerateur.creer(PharmacoCasseTete.NOYAU, PharmacoCasseTete.GRILLES);
onmessage = e => { const N = G.niveau(e.data, Math.random); postMessage({ k: e.data, opt: N.opt, regles: N.regles, plans: N.plans }); };
