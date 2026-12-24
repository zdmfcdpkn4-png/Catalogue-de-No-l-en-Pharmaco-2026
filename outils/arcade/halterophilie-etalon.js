// Étalon de l'haltérophilie de la salle d'arcade : des joueurs simulés enchaînent les niveaux jusqu'à l'échec, sans navigateur.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/halterophilie-etalon.js [parties par profil] [tous|maladroit|moyen|adroit]     la partie complète
//         node outils/arcade/halterophilie-etalon.js niveaux [parties] [profil]    chaque niveau joué d'office : réussite, durée, score, motifs d'échec
//         node outils/arcade/halterophilie-etalon.js charges [parties]             part de barres validées selon la charge (part du record), niveaux 1, 5 et 10
//         node outils/arcade/halterophilie-etalon.js strategie [parties]           ce que rapporte de toujours choisir la charge sûre, moyenne ou lourde
//         node outils/arcade/halterophilie-etalon.js marteleur [parties] [un]      celui qui martèle à cadence fixe ou au hasard (un : niveau 1 seulement)
//         node outils/arcade/halterophilie-etalon.js bloque [parties]              au hasard ou sans rien toucher, 30 niveaux : tout doit finir
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'halterophilie.js'));
const J = PharmacoArcadeNiveaux.halterophilie._coeur, ARG = process.argv.slice(2), PASIM = 1 / 120;
let g = +(process.env.GRAINE || 77); const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// tps : écart type sur l'instant d'un geste (s) ; biais : retard moyen (s) ; reac : retard de perception dans l'équilibre et la poussée (s) ; main : tremblement de la commande ;
// amorti : part de la vitesse qu'il lit (anticipation) ; vise : charge qu'il accepte de tenter, en part du record ; lent : temps pour choisir (s) ; etourdi : part de gestes ratés net.
const PROFILS = {
  maladroit: { tps: 0.105, biais: 0.03, reac: 0.27, main: 0.36, amorti: 0.55, vise: 0.8, lent: 2.4, etourdi: 0.07 },
  moyen: { tps: 0.068, biais: 0.015, reac: 0.21, main: 0.25, amorti: 0.8, vise: 0.88, lent: 1.8, etourdi: 0.025 },
  adroit: { tps: 0.042, biais: 0.005, reac: 0.165, main: 0.15, amorti: 1, vise: 0.98, lent: 1.3, etourdi: 0.008 },
};
function partie(P, n, graine, f, memoire, strat) {
  const s = J.creer(n, graine, memoire); let ph = '', but = 0, hist = [], cmd = 0, tc = 0, quand = 0;
  while (!s.fini && s.t < 600) {
    const l = s.l, cle = s.phase + (l ? l.phase + l.fait : '') + s.levees;
    if (cle !== ph) { ph = cle; hist = []; tc = 0; cmd = 0; quand = s.t + P.lent * (0.6 + 0.8 * alea()); but = gauss() * P.tps * f + P.biais + (alea() < P.etourdi ? (alea() < 0.5 ? -1 : 1) * 0.35 : 0); }
    if (s.phase === 'choix') { if (s.t > quand) { const F = J.forceDe(s.p, J.mvDe(s)); let i = 0; if (strat !== undefined) i = strat; else {
      let v = P.vise + 0.03 * gauss() + (s.serie > 1 ? 0.03 : 0) - (s.echecs && s.p.mode === 'duel' ? 0.04 : 0); if (s.p.mode === 'concours') { const dernier = s.essai === s.p.e - 1; if (!s.essai) v -= 0.1; else if (dernier && J.rang(s) > s.p.place) v += 0.1; } else if (s.p.mode === 'barres') { const reste = s.p.e - s.essai, manque = s.p.n - s.valides; if (manque > 0 && reste <= manque + 1) v -= 0.1; if (manque <= 0) v += 0.07; } else if (s.p.mode === 'chrono') v -= 0.04;
      for (let k = 1; k < 3; k++) if (s.options[k] / F <= v) i = k; } J.choisir(s, i); } }
    else if (s.phase === 'tableau' || s.phase === 'rival') { if (s.tp > 2.6) J.passer(s); }
    else if (s.phase === 'leve') {
      if (l.phase === 'attente') { if (l.tp > 0.5 + 0.4 * P.lent / 2) J.presser(s); }
      else if (l.phase === 'tire') { if ((l.y - l.m.yz) / J.vitTire(l) >= but) J.lacher(s); }
      else if (l.phase === 'vol') { if (l.tp - l.T >= but) J.presser(s); }
      else if (l.phase === 'debout') { if (l.tp > 0.7) J.presser(s); }
      else if (l.phase === 'appel') { if (l.tp - l.appel >= but) J.lacher(s); }
      else { hist.push([l.t, l.x, l.vx, l.phase === 'pousse' ? J.centre(l) - l.eff : 0]); while (hist.length > 1 && hist[1][0] <= l.t - P.reac * f) hist.shift(); tc -= PASIM; if (tc <= 0) { tc = 0.07; const q = hist[0]; cmd = l.phase === 'pousse' ? q[3] : -(q[1] * 2.7 + q[2] * P.amorti * 1.15 + (s.p.travers ? l.o.travers * l.r / 3.5 * P.amorti * 0.9 : 0)) + gauss() * P.main * f; if (l.phase === 'pousse') cmd += gauss() * P.main * 0.3 * f; }
        if (l.phase === 'pousse') l.eff = Math.max(0, Math.min(1, l.eff + Math.max(-1.6, Math.min(1.6, cmd * 4.5)) * PASIM)); else l.cmd = Math.max(-1, Math.min(1, cmd)); }
    }
    if (l && l.phase === 'rate' && s.phase === 'leve') (s.motifs = s.motifs || {})[l.motif + s.levees] = l.motif;
    if (s.phase === 'verdict' && l.motif === 'juges') (s.motifs = s.motifs || {})['j' + s.levees] = 'juges';
    J.pas(s, PASIM); s.evt.length = 0;
  }
  if (memoire) { memoire.secours = s.secours; memoire.eclat = s.eclat; } return s;
}
const med = (L, u) => { if (!L.length) return '-'; L.sort((a, b) => a - b); return Math.round(L[Math.floor(u * (L.length - 1))]); }, forme = () => Math.max(0.6, 1 + gauss() * 0.18);
function tableau(par, K) { console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => r ? `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${med(r.sc, 0.5)}/${med(r.sc, 0.95)}` : '').join(' | ')); }
if (ARG[0] === 'niveaux') {
  const K = +(ARG[1] || 80); for (const nom in PROFILS) { if (ARG[2] && ARG[2] !== nom) continue; for (let n = 0; n < 16; n++) { const c = {}, sc = []; let r = 0, t = 0, ess = 0, val = 0, parf = 0, rr = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 300 + i * 91 + n, forme(), {}); r += s.reussi; t += s.t; if (s.reussi) sc.push(J.score(s) / s.p.coef); ess += s.levees; val += s.valides; parf += s.parfaits; for (const q of s.essais) rr += q.kg / J.forceDe(s.p, q.mv); for (const k in s.motifs || {}) c[s.motifs[k]] = (c[s.motifs[k]] || 0) + 1; }
    console.log(nom.padEnd(10), String(n + 1).padStart(2), J.plan(n).titre.padEnd(30), (100 * r / K).toFixed(0).padStart(4) + '%', (t / K).toFixed(0).padStart(4) + ' s', 'score', med(sc, 0.5) + '/' + med(sc, 0.95), 'barres', Math.round(100 * val / ess) + '%', 'charge', (rr / ess).toFixed(2), 'parfaites', Math.round(100 * parf / Math.max(1, val)) + '% ', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(100 * v / ess)).join(' ')); } }
} else if (ARG[0] === 'charges') {
  const K = +(ARG[1] || 60); for (const nom in PROFILS) for (const n of [0, 4, 9]) { const T = {}; for (let i = 0; i < K; i++) for (const st of [0, 1, 2]) { const s = partie(PROFILS[nom], n, 100 + i * 17 + st, forme(), {}, st); for (const q of s.essais) { const k = (Math.round(q.kg / J.forceDe(s.p, q.mv) * 20) / 20).toFixed(2), t = T[k] = T[k] || [0, 0]; t[0] += q.bon; t[1]++; } } console.log(nom.padEnd(10), 'niveau', n + 1, Object.keys(T).sort().filter(k => T[k][1] > 9).map(k => k + ' : ' + Math.round(100 * T[k][0] / T[k][1]) + '%').join('  ')); }
} else if (ARG[0] === 'strategie') {
  const K = +(ARG[1] || 100); for (const nom in PROFILS) for (const n of [0, 2, 3, 6, 8]) console.log(nom.padEnd(10), 'niveau', n + 1, ['sûre', 'moyenne', 'lourde', 'réfléchie'].map((m, st) => { let r = 0; const sc = []; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 100 + i * 17, forme(), {}, st < 3 ? st : undefined); r += s.reussi; sc.push(J.score(s) / s.p.coef); } return m + ' ' + Math.round(100 * r / K) + '% ' + med(sc, 0.5) + '/' + med(sc, 0.9); }).join('  |  '));
} else if (ARG[0] === 'marteleur') {
  const K = +(ARG[1] || 60), SEUL = ARG[2] === 'un'; let pire = 0, haut = 0; for (const [nom, tenir, lever] of [['4 Hz', 0.12, 0.13], ['8 Hz', 0.06, 0.065], ['2 Hz', 0.25, 0.25], ['1 Hz', 0.5, 0.5], ['tenu long', 1.2, 0.3], ['tenu 1,3 / 0,5', 1.3, 0.5], ['tenu 1,15 / 0,45', 1.15, 0.45], ['tenu 1,45 / 0,5', 1.45, 0.5], ['hasard vif', 0, 0], ['hasard lent', -1, 0]]) for (const gl of [0, 1]) { const l = []; for (let n = 0; n < 3; n++) { if (SEUL && n) break; let r = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(n, 7 + i * 31, {}); let bas = false, t1 = alea() * 0.3; while (!s.fini && s.t < 600) { if (s.t >= t1) { bas = !bas; if (bas) { if (s.phase === 'choix') J.choisir(s, Math.floor(alea() * 3)); else if (!J.passer(s)) J.presser(s); } else J.lacher(s); t1 = s.t + (tenir > 0 ? (bas ? tenir : lever) * (0.95 + 0.1 * alea()) : tenir ? alea() * 1.8 : alea() * 0.4); if (gl && s.l) { s.l.cmd = alea() * 2 - 1; s.l.eff = alea(); } } J.pas(s, PASIM); s.evt.length = 0; } r += s.reussi; mx = Math.max(mx, J.score(s)); } if (!n) { pire = Math.max(pire, r / K); haut = Math.max(haut, mx); } l.push(Math.round(100 * r / K) + '% (max ' + mx + ')'); } console.log(nom.padEnd(16), gl ? 'doigt qui glisse' : 'doigt fixe      ', 'niveaux 1 à 3 :', l.join('  ')); }
  console.log('niveau 1, au pire : réussi', Math.round(100 * pire) + ' %, score', haut); process.exit(pire > 0.2 || haut > 1200 ? 1 : 0);
} else if (ARG[0] === 'bloque') {
  const K = +(ARG[1] || 20); let ko = 0, tot = 0, duree = 0, max = 0, ou = ''; for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 1 + i * 71 + n, i % 3 ? {} : { secours: 1 }), passif = i % 5 === 0, P = i % 5 === 1 ? PROFILS.adroit : null; if (P) { Object.assign(s, partie(P, n, 1 + i * 71 + n, 1, {})); } let ph = '', t0 = 0, vu = 0; while (!s.fini && s.t < 1200) { if (!passif && alea() < 0.05) { if (s.phase === 'choix') J.choisir(s, Math.floor(alea() * 3)); else alea() < 0.5 ? J.presser(s) : J.lacher(s); if (alea() < 0.1) J.passer(s); if (s.l) { s.l.cmd = alea() * 2 - 1; s.l.eff = alea(); } } J.pas(s, 1 / 60); s.evt.length = 0; if (s.l && ![s.l.x, s.l.y, s.l.u].every(isFinite)) ko++; const v = J.score(s); if (v % 10) ko++; const c = s.phase + s.levees + (s.l ? s.l.phase : ''); if (c !== ph) { ph = c; t0 = s.t; } else if (s.t - t0 > max) { max = s.t - t0; ou = c; } } tot++; duree = Math.max(duree, s.t); if (!s.fini) { ko++; console.log('jamais fini', n, i, s.phase); } const v = J.score(s); if (v > 3000 * s.p.coef || s.reussi && v < 1000 * s.p.coef || /undefined|NaN/.test(J.detail(s))) { ko++; console.log('score', n, v, J.detail(s)); } }
  console.log(tot + ' parties, ' + ko + ' anomalies ; plus longue phase : ' + max.toFixed(1) + ' s (' + ou + ') ; plus longue partie : ' + Math.round(duree) + ' s'); process.exit(ko ? 1 : 0);
} else {
  const K = +(ARG[0] || 300); for (const nom in PROFILS) { if (ARG[1] && ARG[1] !== 'tous' && ARG[1] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0; for (let i = 0; i < K; i++) { const f = forme(), mem = {}; for (let n = 0; n < 40; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f, mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.p.coef); } }
    console.log(nom.padEnd(10), 'niveaux gagnés :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' ')); tableau(par, K); }
}
