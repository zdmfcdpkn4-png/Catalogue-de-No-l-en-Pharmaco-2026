// Étalonnage de la parade des seringues (arcade/jeux/twirling.js) par simulation, sans navigateur : des artistes simulés enchaînent les scènes
// jusqu'à leur premier numéro manqué. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/twirling-etalon.js [parties par profil]
//         … montee [parties] [de-à]   étapes, fonctions, durée ; numéro sans faute (sans puis avec les tours ajoutés), un puis deux gestes seulement « Justes », une puis deux figures perdues ; quatre profils
//         … score                     chaque figure réussie augmente le score de ce qui est annoncé ; sous 1 000 avant l'objectif ; la somme des gains est le score
//         … retard [parties]          les profils avec un écran ou un doigt en retard de 0, 40 et 80 ms
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'twirling.js')), K = +process.argv[2] || 400;
let h = J.alea(4177); const gauss = () => Math.sqrt(-2 * Math.log(1 - h())) * Math.cos(6.2832 * h());
// sig : écart type du geste (s). biais : retard moyen. main : part de mauvaises mains. oubli : figures sautées. geste : gestes glissés manqués.
// memoire : erreurs quand il faut répéter sans anneau. noir : gêne dans le noir. dense : gêne quand les figures se serrent. tours : part des tours libres tentés.
const PROFILS = {
  adroit: { sig: 0.037, biais: 0.004, main: 0.006, oubli: 0.008, geste: 0.02, memoire: 0.03, noir: 0.15, dense: 0.35, tours: 0.85 },
  moyen: { sig: 0.064, biais: 0.012, main: 0.024, oubli: 0.028, geste: 0.07, memoire: 0.09, noir: 0.3, dense: 0.75, tours: 0.3 },
  maladroit: { sig: 0.094, biais: 0.02, main: 0.06, oubli: 0.06, geste: 0.13, memoire: 0.17, noir: 0.5, dense: 1.1, tours: 0.12 },
};
// q0 : fautes voulues ; juste, perdue : rangs des figures ; retard (s) ; voir(s, évènements) à chaque pas
function numero(n, p, forme, mem, q0) {
  const Q = q0 || {}, RE = Q.retard || 0;
  const s = J.creer(n, mem); let vu = -1, acte = null, lache = 0, sauts = 0;
  while (!s.fini) {
    const e = J.courant(s);
    if (acte && !s.tenu && s.t >= acte.quand) {                                    // un geste décidé part même si la figure vient d'être perdue
      const a = acte.a, x = acte.e; acte = null;
      if (a === 'rien') ; else if (a === 'tape') { J.bas(s, x.m, s.t); J.haut(s, x.m, s.t, true); }
      else if (x.g === 'L') J.glisse(s, a === 'bon' ? 'h' : 0, s.t); else if (x.g === 'P') J.glisse(s, a === 'bon' ? 1 - x.m : x.m, s.t);
      else if (x.g === 'X') { if (a === 'bon') J.bas(s, 0, s.t); J.bas(s, 1, s.t); }
      else { J.bas(s, a === 'bon' ? x.m : 1 - x.m, s.t); if (s.tenu) lache = x.t + x.dur + RE + p.biais + gauss() * p.sig * forme * 1.3; }
    } else if (e && s.i !== vu && !s.tenu && !acte) {
      vu = s.i; const pr = s.ev[s.i - 1], gap = pr ? e.t - pr.t - pr.dur : 1, serre = Math.max(0, 0.62 - gap) / 0.3 * p.dense, noir = s.p.noirs.some(x => e.t > x[0] && e.t < x[1]) ? p.noir : 0;
      const sig = p.sig * forme * (1 + serre * 0.55 + noir + (e.g === 'X' ? 0.15 : 0)), rate = forme * (1 + serre + noir);
      acte = { e, quand: e.t + RE + p.biais + gauss() * sig + ((Q.juste || []).includes(s.i) ? 0.11 * s.p.fen : 0), a: (Q.perdue || []).includes(s.i) ? 'rien' : h() < p.oubli * rate ? 'rien' : h() < p.main * rate + (s.p.echo ? p.memoire * forme : 0) ? 'faux' : (e.g === 'L' || e.g === 'P') && h() < p.geste * forme ? 'tape' : 'bon' };
      sauts = s.air && s.air.i === s.i ? 6 : 0;
    } else if (sauts && s.air && s.t > s.air.t0 + 0.35 && J.toursLibres(s)) { sauts--; if (h() < p.tours) J.bas(s, 2, s.t); else sauts = 0; }
    else if (s.tenu && lache && s.t >= lache) { J.haut(s, s.tenu.m, s.t); lache = 0; }
    J.avancer(s, 1 / 120); if (Q.voir) Q.voir(s, s.evts); s.evts.length = 0;
  }
  return s;
}
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
// Aucun hasard dans le cœur de la parade : la partition d'une scène est toujours la même, l'étendue due à la graine est nulle.
const PROFILS_E = Object.assign({ expert: { sig: 0.027, biais: 0.002, main: 0.003, oubli: 0.004, geste: 0.01, memoire: 0.015, noir: 0.1, dense: 0.25, tours: 0.95 } }, PROFILS);
module.exports = { J, numero, PROFILS, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { h = J.alea(sel); const s = numero(n, p, f || Math.max(0.65, 1 + gauss() * 0.16), {}); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const MODE = process.argv[2], PARFAIT = { sig: 0, biais: 0, main: 0, oubli: 0, geste: 0, memoire: 0, noir: 0, dense: 0, tours: 0 }, med = L => L.sort((a, b) => a - b)[L.length >> 1], fo = () => Math.max(0.65, 1 + gauss() * 0.16), net = s => Math.round(J.score(s) / s.p.coef);
if (MODE === 'montee') {
  const NB = +(process.argv[3] || 60), [de, a] = (process.argv[4] || '1-12').split('-'), vus = new Set(), NOM = { T: 'rattrapage', H: 'moulinet', L: 'grand lancer et tours', P: 'passe dans le dos', X: 'deux mains' }; let ko = 0;
  for (let n = 0; n < a; n++) { const p = J.plan(n), F = [...new Set(p.ev.map(e => NOM[e.g]))].concat(p.echo ? ['répéter de mémoire'] : [], p.trois ? ['trois temps'] : [], Array.isArray(p.bpm) ? ['tempo qui change'] : [], p.objets === 2 ? ['deux seringues'] : [], p.noir ? ['noir'] : [], p.ph.some(x => /\s\.[a-z]|^\.[a-z]/i.test(x)) ? ['contretemps'] : [], p.trio ? ['trois seringues'] : []), neuf = F.filter(x => !vus.has(x)); F.forEach(x => vus.add(x)); if (n < de - 1) continue;
    const r = q => net(numero(n, PARFAIT, 1, {}, q)), s = numero(n, PARFAIT, 1, {}), sf = net(s), b = Array.isArray(p.bpm) ? Math.min(...p.bpm) + ' à ' + Math.max(...p.bpm).toFixed(0) : p.bpm.toFixed(0), m = [Math.round(p.M * 0.3), Math.round(p.M * 0.7)]; if (sf < 2500) ko++;
    const pr = Object.keys(PROFILS_E).sort((x, y) => PROFILS_E[y].sig - PROFILS_E[x].sig).map(nom => { const V = []; let g = 0, or = 0, pl = 0; for (let i = 0; i < NB; i++) { const s = numero(n, PROFILS_E[nom], fo(), {}), v = net(s); V.push(v); g += s.reussi; or += v >= 2250; pl += v >= 2450; } return `${nom} ${Math.round(100 * g / NB)} % ${med(V)}` + (/adroit$|expert/.test(nom) && nom !== 'maladroit' ? ` (or ${Math.round(100 * or / NB)}, platine ${Math.round(100 * pl / NB)})` : ''); });
    console.log(`${n + 1} | ${p.M} figures, ${p.cible} à réussir | neuf : ${neuf.join(', ') || 'mélange'} | ${b} battements par minute, parfait à ±${Math.round(50 * p.fen)} ms | ${s.t.toFixed(0)} s | sans faute ${sf}, avec les tours ${net(numero(n, Object.assign({}, PARFAIT, { tours: 1 }), 1, {}))}, un juste ${r({ juste: m.slice(0, 1) })}, deux ${r({ juste: m })}, une perdue ${r({ perdue: m.slice(0, 1) })}, deux ${r({ perdue: m })} | ${pr.join(', ')}`); } process.exit(ko ? 1 : 0);
}
if (MODE === 'score') {
  let ko = 0, nb = 0, muet = 0; for (let n = 0; n < 14; n++) for (const nom in PROFILS_E) for (let i = 0; i < 6; i++) { let av = 0; const s = numero(n, PROFILS_E[nom], 1, {}, { voir(s, E) { let g = 0; for (const e of E) if (e.gain !== undefined) { g += e.gain; if (e.k === 'pris' || e.k === 'sauve') { nb++; if (!(e.gain >= 10)) muet++; } } if (s.fini) g += s.gains.filter(x => x[0] !== 'Objectif').reduce((a, x) => a + x[1], 0); if (J.score(s) - av !== g) ko++; av = J.score(s); if (!s.reussi && s.pris < s.p.cible && av >= 1000 * s.p.coef) ko++; } }); if (s.reussi !== J.score(s) >= 1000 * s.p.coef) ko++; } console.log(nb, 'figures réussies,', muet, 'sans gain,', ko, 'écarts entre points annoncés et score'); process.exit(ko || muet ? 1 : 0);
}
if (MODE === 'retard') { const NB = +(process.argv[3] || 40); for (const nom of ['maladroit', 'moyen', 'adroit']) for (const n of [0, 5]) console.log(nom, 'niveau', n + 1, [0, 0.04, 0.08].map(d => { const V = []; let g = 0; for (let i = 0; i < NB; i++) { const s = numero(n, PROFILS_E[nom], fo(), {}, { retard: d }); g += s.reussi; V.push(net(s)); } return `${1000 * d} ms : ${Math.round(100 * g / NB)} % ${med(V)}`; }).join(' | ')); process.exit(0); }
// Les tricheurs : un seul doigt, deux doigts en alternance ou ensemble, au hasard, gestes glissés compris, à toutes les cadences, calés ou non sur la pulsation.
function marteleur(n, genre, per, phase, triche) {
  const s = J.creer(n, {}); let t = phase, k = 0;
  while (!s.fini) {
    if (s.t >= t) {
      t += genre === 'hasard' ? per * (0.4 + 1.2 * h()) : per; k++; const m = genre === 'un' ? 1 : genre === 'hasard' ? +(h() < 0.5) : k % 2;
      if (genre === 'deux') { J.bas(s, 0, s.t); J.bas(s, 1, s.t); J.haut(s, 0, s.t, true); J.haut(s, 1, s.t, true); }
      else if (genre === 'tout') { const g = Math.floor(h() * 5); if (g < 2) { J.bas(s, g, s.t); J.haut(s, g, s.t + 0.02, true); } else J.glisse(s, g === 2 ? 'h' : g === 3 ? 'dos' : 1, s.t); }
      else { J.bas(s, m, s.t); J.haut(s, m, s.t + 0.02, true); }
    }
    J.avancer(s, 1 / 120); s.evts.length = 0;
  }
  return s;
}
if (process.argv[3] !== 'triche') for (const nom in PROFILS) {
  const p = PROFILS[nom], par = [], att = Array(20).fill(0); let temps = 0, pts = 0;
  for (let i = 0; i < K; i++) { const f = Math.max(0.65, 1 + gauss() * 0.16), mem = {}; for (let n = 0; n < 40; n++) { if (n < 20) att[n]++; const s = numero(n, p, f * (0.93 + h() * 0.14), mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, L: [], c: 0 }; r.j++; r.t += s.t; temps += s.t + 4; pts += J.score(s); r.c += s.pris / (s.i || 1); if (!s.reussi) break; mem.jokers = J.jokersApres(s); r.g++; r.L.push(J.score(s) / s.p.coef); } }
  console.log(nom.padEnd(10), '| durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| parties qui atteignent le niveau 1, 2, … (%) :', att.slice(0, 16).map(x => Math.round(100 * x / K)).join(' '));
  console.log('   ' + par.slice(0, 14).map((r, i) => { r.L.sort((a, b) => a - b); return `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.L.length ? Math.round(r.L[r.L.length >> 1]) + '/' + Math.round(r.L[Math.floor(r.L.length * 0.95)]) : '-'}`; }).join(' | '));
}
let pire = [0, ''], bat = 0, tot = 0, haut = [0, ''];
for (const genre of ['un', 'alterne', 'deux', 'hasard', 'tout']) { let g0 = 0, t0 = 0; for (let c = 0; c < 60; c++) { const beat = 60 / 84, per = c < 12 ? beat * [0.25, 0.5, 1, 2][c % 4] : 0.06 + (c - 12) * 0.022; for (let r = 0; r < 5; r++) { const s = marteleur(0, genre, per, c < 12 ? beat * 4 + (r - 2) * 0.04 : h() * per), v = J.score(s); tot++; t0++; if (s.reussi) { bat++; g0++; } if (v > haut[0]) haut = [v, genre + ' ' + per.toFixed(2) + ' s']; } } if (g0 / t0 > pire[0]) pire = [g0 / t0, genre]; }
console.log('marteleurs sur le premier niveau :', tot, 'parties, réussies', bat, '(' + (100 * bat / tot).toFixed(1) + ' %), pire genre', pire[1] || 'aucun', (100 * pire[0]).toFixed(1) + ' %, meilleur score', haut[0], '(' + haut[1] + ')');
{ const s = J.creer(0, {}); while (!s.fini) J.avancer(s, 0.01); console.log('sans rien toucher : fini à', s.t.toFixed(1), 's, score', J.score(s)); }
