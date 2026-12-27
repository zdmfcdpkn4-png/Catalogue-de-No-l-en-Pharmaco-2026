// Étalon de la hotte de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec, plus ceux qui martèlent.
// Ce sont des simulations, pas des mesures : le joueur voit avec retard, vise avec une erreur, anticipe plus ou moins, oublie parfois d'esquiver.
// Usage : node outils/arcade/tir-etalon.js [parties par profil, 60 par défaut] [tous, maladroit, moyen, adroit, marteleur] [niveau seul]
const path = require('path'), f = process.env.JEU || path.join(__dirname, '..', '..', 'arcade', 'jeux', 'tir.js');
globalThis.PharmacoArcadeNiveaux = {}; require(f); const J = globalThis.PharmacoArcadeNiveaux.tir._coeur;
const K = +(process.argv[2] || 60), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let tire = hasard(+(process.env.GRAINE || 5)); const alea = () => tire(), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : secondes entre deux décisions ; retard : retard de perception ; sig : erreur de visée ; lead : part d'anticipation ; esq : esquives réussies ;
// tri : choix de la cible (0 : la plus proche du rail, 1 : la mieux choisie) ; flux : sens du bon moment ; vit : vitesse du doigt.
const PROFILS = {
  maladroit: { reac: 0.42, retard: 0.2, sig: 19, lead: 0.35, esq: 0.35, tri: 0.1, flux: 0.35, fiole: 0.45, vit: 300 },
  moyen: { reac: 0.27, retard: 0.12, sig: 11, lead: 0.75, esq: 0.65, tri: 0.55, flux: 0.7, fiole: 0.75, vit: 420 },
  adroit: { reac: 0.14, retard: 0.05, sig: 4, lead: 1, esq: 0.93, tri: 1, flux: 0.95, fiole: 0.95, vit: 560 },
};
function choisir(s, P) {
  let best = null, bv = -1e9;
  for (const e of s.E) {
    if (e.e === 'glace') continue; if (e.e === 'or' && alea() > P.tri * 0.6) continue; if (e.faux && alea() < P.tri * 0.97 + 0.03) continue; if (e.e === 'furt' && s.p.lieu === 'nuit' && alea() < 0.3 * (1 - P.tri)) continue; if (e.e === 'nodule' && !e.ouvert) continue;
    const zv = e.z + 0, t = zv / J.REG.vg, vx = Math.max(-160, Math.min(160, e.dx || 0)); let x = e.x + (e.patron ? 0 : vx * (t * P.lead - P.retard));
    x -= (s.vent || 0) * 0.8 * t * P.lead; if (e.e === 'peluche') x = e.x + (alea() < P.tri ? e.bx : 0); const dep = Math.abs(x - s.x) / P.vit;
    let v; if (P.tri < alea()) v = -e.z - dep * 60; else { v = -e.z * 0.8 - dep * 260; if (e.e === 'spore' && !J.ouverte(e)) v -= 120; if (e.e === 'mito') v += 90; if (e.e === 'crach') v += 60; if (e.e === 'bulle') v += 50; if (e.patron) v += s.E.some(o => !o.patron && o.z < 330) ? 0 : 260; if (e.z / 100 < dep) v -= 500; }
    if (v > bv) { bv = v; best = x; }
  }
  return best;
}
function niveau(n, P, reserve, bilan, graine) {
  const s = J.creer(J.plan(n), Math.floor(alea() * 1e9), reserve, graine); let tp = 0, vise = 0, esq = new Map(), dits = 0;
  while (!s.fini && s.t < 400) {
    if (P.marteau) { if (s.t >= tp) { tp = s.t + P.marteau * (0.5 + alea()); s.cible = P.balaie ? (s.cible > 0 ? -150 : 150) : (alea() * 2 - 1) * 150; J.flux(s); } }
    else {
      if (s.t >= tp) { tp = s.t + P.reac * (0.7 + 0.6 * alea()); const f = s.fioles.find(f => f.z < 190); if (f) { if (!f.vu) { f.vu = alea() < P.fiole ? 1 : 2; } } const c = f && f.vu === 1 ? f.x : choisir(s, P); if (c !== null) vise = c + gauss() * P.sig;
        const pres = s.E.filter(e => !e.patron && e.e !== 'or' && e.e !== 'glace' && e.z < 210).length; if (s.jauge >= J.REG.plein && alea() < P.flux * (pres >= 3 ? 1 : pres === 2 ? 0.25 : 0.02)) J.flux(s); }
      let x = vise;
      for (const c of s.crachats) { if (c.z > 170 || c.vz >= 0) continue; if (!esq.has(c)) esq.set(c, alea() < P.esq); if (!esq.get(c)) continue; const xi = c.x + c.vx * (c.z / -c.vz); if (Math.abs(xi - x) < 26) x = xi + (x >= xi ? 27 : -27); if (Math.abs(x) > 150) x = xi - Math.sign(x) * 28; }
      for (const c of s.coulees) { if (c.fait || c.t < 0.3) continue; if (!esq.has(c)) esq.set(c, alea() < P.esq); if (!esq.get(c)) continue; if (Math.abs(x - c.x) < c.l + 14) { x = c.x + (x >= c.x ? 1 : -1) * (c.l + 16); if (Math.abs(x) > 150) x = c.x - Math.sign(x) * (c.l + 16); } }
      const pe = s.E.find(e => e.e === 'peluche' && e.roule && e.tr > 0.3 && e.tr < 2); if (pe) { if (!pe.dec) pe.dec = alea() < P.esq ? 1 : 2; if (pe.dec === 1 && Math.abs(x - pe.vers) < pe.r + 14) x = pe.vers + (pe.vers > 0 ? -1 : 1) * (pe.r + 16); } else for (const e of s.E) if (e.dec) e.dec = 0;
      const vm = P.vit * J.PAS; s.cible += Math.max(-vm, Math.min(vm, x - s.cible)); s.cible = Math.max(-150, Math.min(150, s.cible));
    }
    J.pas(s); if (process.env.CAUSES) for (const v of s.evts) if (v.k === 'fuite' || v.k === 'eclabousse') { const c = (bilan.c = bilan.c || {}), q = (n + 1) + ' ' + (v.q || v.k); c[q] = (c[q] || 0) + 1; } s.evts.length = 0; const v = J.score(s); if (v < dits) bilan.baisse++; dits = v;
    for (const e of s.E) if (!isFinite(e.x + e.z)) throw Error('contaminant perdu dans les calculs');
  }
  for (const k of ['lots', 'vies', 'fuites']) (bilan[k + n] = (bilan[k + n] || 0) + s[k]); (bilan.pr = bilan.pr || {})[n] = [...((bilan.pr || {})[n] || []), J.precision(s)]; (bilan.se = bilan.se || {})[n] = [...((bilan.se || {})[n] || []), s.record]; bilan.t += s.t; bilan.figees += s.t >= 400; bilan.secours += s.secours; bilan.fuites += s.fuites;
  return { reussi: s.reussi, score: J.score(s), t: s.t, reserve: J.reserveApres(s), st: J.stats(s) };
}
function profil(nom, P) {
  const NB = 16, V = () => Array(NB).fill(0), es = V(), re = V(), ar = V(), sr = V(), jo = V(), bilan = { t: 0, figees: 0, secours: 0, fuites: 0, baisse: 0 }; let dur = 0, total = 0, niv = 0, max1 = 0;
  for (let i = 0; i < K; i++) { let n = Math.max(0, SEUL), res = 0; for (; n < 40; n++) { const r = niveau(n, P, res, bilan); dur += r.t + 6; total += r.score; res = r.reserve; if (!n) max1 = Math.max(max1, r.score); if (n < NB) { es[n]++; re[n] += r.reussi; if (r.reussi) sr[n] += r.score / (1 + n / 2); jo[n] += r.t; } if (!r.reussi || SEUL >= 0 || n > 14) break; } ar[Math.min(NB - 1, n)]++; niv += n + 1; }
  const att = k => Math.round(100 * ar.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = (T, f, D = es) => T.map((v, i) => D[i] ? f(v / D[i]) : '.').join(' ');
  console.log(nom.padEnd(12) + (SEUL >= 0 ? '' : '| niveaux ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %, le 11 : ' + att(11) + ' %'),
    '\n   réussite (%)   :', par(re, v => Math.round(100 * v)), '\n   si réussi/coef :', par(sr, v => Math.round(v), re), process.env.DETAIL ? '\n   précision ' + Object.values(bilan.pr).map(L => (L.reduce((a, b) => a + b, 0) / L.length).toFixed(2)).join(' ') + '\n   série ' + Object.values(bilan.se).map(L => Math.round(L.reduce((a, b) => a + b, 0) / L.length)).join(' ') : '', '\n   secondes       :', par(jo, v => Math.round(v)), '\n   score maximal au niveau 1 :', max1, '| parties figées', bilan.figees, '| retirés par le garde-fou', bilan.secours, '| score qui redescend', bilan.baisse, process.env.CAUSES ? '\n' + JSON.stringify(bilan.c) : '');
}
// Pour outils/arcade/equite.js : l'expert est inventé, à peine au-delà de l'adroit ; la graine ne règle que les arrivées, le sel règle le joueur et les réactions. Réserve vide, sans élan.
const PROFILS_E = Object.assign({}, PROFILS, { expert: { reac: 0.12, retard: 0.04, sig: 3.4, lead: 1, esq: 0.95, tri: 1, flux: 0.97, fiole: 0.97, vit: 600 } });
module.exports = { equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(P, n, graine, sel) { tire = hasard(sel); return niveau(n, P, 0, { t: 0, figees: 0, secours: 0, fuites: 0, baisse: 0 }, graine); } } };
if (require.main !== module) return;
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom, PROFILS[nom]);
if (QUI === 'tous' || QUI === 'marteleur') { profil('hasard vif', { marteau: 0.12 }); profil('hasard lent', { marteau: 0.5 }); profil('va-et-vient', { marteau: 0.55, balaie: 1 }); profil('immobile', { marteau: 1e9 }); }
