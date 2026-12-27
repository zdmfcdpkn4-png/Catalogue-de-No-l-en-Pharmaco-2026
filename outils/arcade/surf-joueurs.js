// Les surfeurs simulés du surf, partagés par l'étalon et les bancs : profils inventés, pas des mesures sur de vrais joueurs.
// Ils parlent au jeu par le doigt : appui, relache, bouger(dx, dy) en unités d'un écran de 360 de large.
// ecart : erreur sur le temps (s, écart type) ; oubli : part des gestes manqués ; sens : part des mauvais sens ; ose : part des choix risqués pris ; surprise : oublis en plus quand le signe est vu tard.
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
const PROFILS = {
  pilote: { ecart: 0.012, oubli: 0, sens: 0, ose: 0.7, surprise: 0 },
  expert: { ecart: 0.022, oubli: 0.002, sens: 0.001, ose: 1, surprise: 0.002 },
  adroit: { ecart: 0.042, oubli: 0.008, sens: 0.004, ose: 0.8, surprise: 0.01 },
  moyen: { ecart: 0.07, oubli: 0.025, sens: 0.015, ose: 0.45, surprise: 0.03 },
  maladroit: { ecart: 0.105, oubli: 0.045, sens: 0.025, ose: 0.2, surprise: 0.06 },
};
const VERS = { B: [0, 1], H: [0, -1], G: [-1, 0], D: [1, 0] }, AUTRE = { B: 'H', H: 'B', G: 'D', D: 'G' };
// retard : retard constant de l'écran et du doigt (s), en plus de l'erreur ; variable RETARD, en ms, pour tous les bancs.
const RETARD = +(typeof process === 'object' && process.env.RETARD || 0) / 1000;
// voulu : fautes choisies d'un pilote ; demi : écart constant en part de la fenêtre « Pile » ; mou, manque : rangs des gestes moyens ou manqués.
function joueur(J, s, nom, graine, forme, retard, voulu) {
  let rang = 0; g = (graine || 1) * 7919 + 13; const P = nom === 'pilote' ? Object.assign({}, PROFILS.pilote, { ecart: Math.min(PROFILS.pilote.ecart, 0.25 * s.T.pile) }) : PROFILS[nom], fo = forme || 1; let vu = null, but = 0, geste = '', fini = true;
  return () => {
    const A = s.phase === 'serie' || s.phase === 'glisse' ? s.file[s.ix] : null; if (!A) { if (s.tenu && s.phase === 'chute') J.relache(s); vu = null; return; } let p = A.pas[A.p];
    if (vu !== p) { vu = p; fini = false; if (A.alt && !A.p && alea() < P.ose) p = A.alt.pas[0]; geste = p.g; const o = (P.oubli + (s.T.vue < 1.3 || A.f === 'suspension' || /^dess/.test(A.f) ? P.surprise : 0)) * fo, r = alea(); if (r < o) fini = true; else if (r < o + P.sens * fo && AUTRE[geste]) geste = AUTRE[geste]; but = p.t + gauss() * P.ecart * fo + (AUTRE[geste] ? 0.02 : 0); if (nom !== 'pilote') but = Math.max(but, vu.t - 0.4); but += retard === undefined ? RETARD : retard; if (voulu) { rang++; if (voulu.demi) but = p.t + (AUTRE[geste] ? 0.03 : 0) + (rang % 2 ? 1 : -1) * voulu.demi * s.T.pile; if ((voulu.mou || []).includes(rang)) but = p.t + s.T.pile + 0.03 + (AUTRE[geste] ? 0.03 : 0); if ((voulu.manque || []).includes(rang)) fini = true; } }
    if (fini) return; if (AUTRE[geste] && !s.tenu && s.t > but - 0.09) J.appui(s); if (geste === 'T' && s.tenu && s.t > but - 0.09) J.relache(s); if (s.t < but) return; fini = true;
    if (AUTRE[geste]) { const v = VERS[geste]; for (let i = 0; i < 4 && vu === (s.file[s.ix] || { pas: [] }).pas[(s.file[s.ix] || {}).p]; i++) J.bouger(s, v[0] * 12, v[1] * 12); } else if (geste === 'L') { if (s.tenu) J.relache(s); else J.appui(s); } else if (!s.tenu) J.appui(s);
  };
}
module.exports = { joueur, PROFILS, alea, gauss };
