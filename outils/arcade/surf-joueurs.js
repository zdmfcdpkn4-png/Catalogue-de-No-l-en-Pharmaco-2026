// Les surfeurs simulés du surf, partagés par l'étalon et les bancs : profils inventés, pas des mesures sur de vrais joueurs.
// Ils parlent au jeu par ses touches : appuyer(s, touche), et composent leur vague par lancer(s, part de risque).
// ecart : erreur sur le temps (s, écart type) ; oubli : part des touches manquées ; sens : part des mauvaises touches ; ose : part du risque dans la composition ; lent : temps pour voir la jauge verte et lancer (s) ; vite : part des départs avant le vert ; pompe : part des reprises de vitesse d'une touche vers le bas.
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
const PROFILS = {
  pilote: { ecart: 0.004, oubli: 0, sens: 0, ose: 1, lent: 0, vite: 0, pompe: 0 },
  expert: { ecart: 0.022, oubli: 0.002, sens: 0.001, ose: 1, lent: 0.2, vite: 0, pompe: 0.8 },
  adroit: { ecart: 0.042, oubli: 0.008, sens: 0.004, ose: 0.7, lent: 0.24, vite: 0.02, pompe: 0.5 },
  moyen: { ecart: 0.07, oubli: 0.025, sens: 0.015, ose: 0.45, lent: 0.32, vite: 0.05, pompe: 0.2 },
  maladroit: { ecart: 0.105, oubli: 0.045, sens: 0.025, ose: 0.2, lent: 0.45, vite: 0.1, pompe: 0 },
};
const FAUX = { b: 'h', h: 'b', g: 'd', d: 'g', L: 'A', A: 'L', V: 'L' };
// retard : retard constant de l'écran et du doigt (s), en plus de l'erreur ; variable RETARD, en ms, pour tous les bancs.
const RETARD = +(typeof process === 'object' && process.env.RETARD || 0) / 1000;
// voulu : fautes choisies d'un pilote ; demi : écart constant en part de la fenêtre verte ; mou, manque : rangs des touches moyennes ou manquées ; compose(s) : une composition à soi.
function joueur(J, s, nom, graine, forme, retard, voulu) {
  let rang = 0; g = (graine || 1) * 7919 + 13; const P = PROFILS[nom], fo = forme || 1, re = retard === undefined ? RETARD : retard, tard = P.retard || 0; let vu = null, but = 0, touche = '', fini = true, vert = 0;
  const faire = k => { fini = true; J.appuyer(s, k); };
  return () => {
    if (s.phase === 'choix') { if (s.tp > (nom === 'pilote' ? 0.3 : 3.5)) { if (voulu && voulu.compose) voulu.compose(s); J.lancer(s, P.ose); } return; }
    const A = s.phase === 'glisse' ? s.file[s.ix] : null; if (!A) { vu = null; return; } const p = A.pas[A.p], D = s.ride;
    if (vu !== p) { vu = p; fini = false; rang++; touche = p.g; vert = 0; const r = alea(), o = P.oubli * fo; if (A.p) { if (r < o || voulu && (voulu.manque || []).includes(rang)) fini = true; else if (r < o + P.sens * fo) touche = FAUX[p.g]; but = p.t + gauss() * P.ecart * fo + re + tard; if (voulu && voulu.demi) but = p.t + s.cal + (rang % 2 ? 1 : -1) * voulu.demi * s.T.pile; if (voulu && (voulu.mou || []).includes(rang)) but = p.t + s.T.pile + 0.03 + s.cal; } else { but = 0; if (alea() < P.vite * fo) vert = -1; else if (r < o) vert = s.t + 1.1; } }
    if (fini) return; if (A.p) { if (s.t >= but) faire(touche); return; }
    // La première touche : il attend le vert, le voit, et appuie ; un impatient part trop tôt ; un distrait laisse passer un tour.
    if (!D.pret || D.fig && D.fig.t < D.fig.d * 0.95) return; if (vert === -1) { if (D.attente > 0.12) faire(touche); return; } if (vert > 0 && s.t < vert) return; const z = J.zone(s);
    if (z < 2) { but = 0; if (P.pompe && D.pompe <= 0 && D.attente > 0.15 && alea() < P.pompe * 0.06) J.appuyer(s, 'b'); return; } if (!but) but = s.t + (nom === 'pilote' ? (1 - D.flux) * s.T.elan * s.vif * 0.9 : Math.max(0.1, P.lent * fo + gauss() * P.ecart * fo)) + re + tard; if (s.t >= but) faire(touche);
  };
}
module.exports = { joueur, PROFILS, alea, gauss };
