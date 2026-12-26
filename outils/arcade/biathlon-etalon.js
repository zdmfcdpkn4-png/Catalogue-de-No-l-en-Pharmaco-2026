// Étalonnage du biathlon d'arcade (arcade/jeux/biathlon.js) par simulation, sans navigateur : des joueurs simulés enchaînent les courses jusqu'à
// leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/biathlon-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/biathlon-etalon.js temps [courses par niveau]   la répartition des temps, pour régler tq, av et gm
//         node outils/arcade/biathlon-etalon.js triche [parties]             martèlement, au hasard ou à cadence fixe, doigt tenu, rien du tout
//         node outils/arcade/biathlon-etalon.js rythme [courses]             le même joueur, qui dose son effort ou qui fonce : le pouls doit se payer au tir
//         node outils/arcade/biathlon-etalon.js bloque [courses]             commandes au hasard : aucune course ne se fige
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
const F = process.env.BIATHLON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'biathlon.js'); require(F);
const J = PharmacoArcadeNiveaux.biathlon._coeur, REG = J.REG;
let g = 11; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur : cap : erreur de placement sur la piste (m) ; retard : temps de réaction (s) ; gere : sait doser l'effort (0 à 1) ; schuss : part des descentes
// où il se met en boule ; vise : erreur de visée (unités de la plaque) ; tourne : temps pour amener la mire ; bat : part des tirs lâchés entre deux
// battements ; vent : part du vent qu'il oublie de corriger ; attend : attend l'éclaircie ; fiole : va chercher les fioles ; calme : pouls qu'il se fixe au tir ;
// idee : part des pas de tir où il joue l'idée du jour (suivre les numéros, saisir le flacon d'or, laisser le cœur descendre, deux secondes et demie au plus).
const PROFILS = {
  adroit: { cap: 0.25, retard: 0.12, gere: 1, schuss: 0.95, vise: 1.1, tourne: 0.85, bat: 0.85, vent: 0.15, attend: 0.9, fiole: 0.8, calme: 146, idee: 0.95 },
  moyen: { cap: 0.55, retard: 0.22, gere: 0.6, schuss: 0.65, vise: 1.9, tourne: 1.2, bat: 0.5, vent: 0.35, attend: 0.6, fiole: 0.4, calme: 158, idee: 0.7 },
  maladroit: { cap: 1, retard: 0.38, gere: 0.2, schuss: 0.3, vise: 2.9, tourne: 1.7, bat: 0.2, vent: 0.65, attend: 0.3, fiole: 0.15, calme: 176, idee: 0.35 },
};
function course(p, n, graine, forme, elan) {
  const s = J.creer(n, graine, elan), T0 = {}; let joue = null; let capE = 0, tCap = 0, efE = 0, L0 = -1, boule = true, fiole = -1, but = null, prochain = 0, dh = 0; const file = [];
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (s.phase === 'ski' && s.t >= prochain) {
      prochain = s.t + 1 / 30; const T = J.ici(s), d = J.dIci(s), w = d + s.v * (0.32 + 0.1 * p.gere);
      if (s.t > tCap) { tCap = s.t + 0.9 + alea() * 0.6; capE = gauss() * p.cap * forme; efE = gauss() * 0.12 * (1.4 - p.gere); boule = alea() < p.schuss; }
      let x = J.lire(T, T.tr, w) + capE; const pe = J.lire(T, T.p, d + 2), reste = T.L - d;
      for (let i = 0; i < T.fioles.length; i++) { const o = T.fioles[i]; if (T0[s.L + ':' + i] === undefined) T0[s.L + ':' + i] = alea() < p.fiole; if (T0[s.L + ':' + i] && !s.pris[i] && o.z > d && o.z - d < s.v * 0.75) x = o.x + capE * 0.4; }
      if (s.T.suite[s.L][1] === 'r' && reste < 14 && s.pen <= 0) x = 1.2 + capE * 0.6;
      // L'effort : le bon dosage pousse en côte, se met en boule en descente, lève le pied avant le tir ; le mauvais pousse toujours pareil.
      const tir = 'cd'.includes(s.T.suite[s.L][1]) && s.pen <= 0, max = p.fonce ? 1 : tir && reste < 45 ? (s.pouls > p.calme ? 0.4 : 0.62) : s.pouls > 172 ? 0.45 : s.pouls > 160 ? 0.7 : 0.95, serre = s.v * s.v * Math.max(...[2, 5, 8].map(z => Math.abs(J.lire(T, T.k, d + z)))) > REG.adh * (s.T.glace ? 0.62 : 1) * 1.05 && alea() < 0.4 + 0.6 * p.gere, bon = pe < -0.025 ? (serre ? 0.5 : boule ? 0.1 : 0.5) : max, a = p.gere * bon + (1 - p.gere) * (pe < -0.025 && boule ? 0.15 : s.pouls > REG.rouge && !p.fonce ? 0.45 : 0.72) + efE;
      file.push([s.t + p.retard * forme, x / REG.doigt, Math.max(0, Math.min(1, a))]); while (file.length && file[0][0] <= s.t) { const f = file.shift(); s.tenu = true; s.doigt = f[1]; s.allure = f[2]; }
      but = null;
    } else if (s.phase === 'tir') {
      const q = s.st; file.length = 0; if (joue === null || joue.q !== q) { joue = { q, oui: alea() < p.idee }; } const dore = q.or && (q.or.e === 1 || q.or.e === 2) && joue.oui ? q.or.i : -1;
      if (q.vol || q.arme > 0 && !q.apnee || q.clos) { but = null; } else {
        if (!q.apnee && but && dore >= 0 && but.i !== dore) but = null; if (!but) { let i = 0; while (i < 5 && q.res[i]) i++; if (i > 4) i = 4; if (joue.oui && q.ordre && q.suivi) i = J.suivant(q); if (dore >= 0) i = dore; but = { i, t: s.t, ex: gauss() * p.vise * forme, ey: gauss() * p.vise * forme, dur: p.tourne * (0.8 + alea() * 0.5), v: q.vent * (1 - p.vent * (0.6 + 0.8 * alea())), sx: q.A.x, sy: q.A.y, bat: alea() < p.bat, attend: alea() < p.attend, flou: 1 + 2 * q.voile }; if (s.pouls > p.calme + 22) but.dur += 0.9; }
        const patiente = !q.apnee && (but.i === dore && q.or.e === 1 && q.or.t > but.dur * 0.6 || joue.oui && q.idee === 'calme' && s.pouls > REG.vert && s.pouls < REG.vert + 14 && q.tt < 2.6); if (patiente) but.t = s.t;
        if (!q.apnee && s.t - but.t > 0.12) J.presser(s);
        const u = Math.min(1, (s.t - but.t) / but.dur), e = u * u * (3 - 2 * u), v = q.vT_ ? 0 : but.v, vx = q.vT ? q.vent * (1 - p.vent) : v, fl = q.voile > 0.55 ? but.flou : 1, ax = J.BX[but.i] - vx + but.ex * fl, ay = but.ey * fl, A = q.A; J.viser(s, but.sx + (ax - but.sx) * e - A.x, but.sy + (ay - but.sy) * e - A.y);
        const f = q.phh % 1; if (u >= 1 && q.ta > REG.tenir + 0.15 && q.damp > 0.8 && !(but.i === dore && q.or.e === 1) && !(but.attend && q.voile > 0.6 && s.t - but.t < 4) && (!but.bat || f > 0.4 && f < 0.9 || s.t - but.t > but.dur + 1.4)) { J.relacher(s); but = null; }
      }
    }
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), MODE = process.argv[2];
// Ceux qui martèlent : mode 0 : au hasard ; 1 : cadence fixe au même endroit ; 2 : appuis d'une demi-seconde au hasard ; 3 : doigt tenu en haut sans bouger ; 4 : rien.
function triche(mode, n, graine) {
  const s = J.creer(n, graine); let bas = false, quand = 0; const per = [0.09, 0.12, 0.5, 1e9, 1e9][mode], X = alea() * 2 - 1;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (mode < 3 && s.t >= quand) { quand = s.t + per * (mode === 1 ? 1 : 0.5 + alea()); bas = !bas; const x = mode === 1 ? X * 0.2 : alea() * 2 - 1, y = mode === 1 ? 0.7 : alea(); s.tenu = bas && s.phase === 'ski'; s.doigt = x; s.allure = y; if (bas) { J.presser(s); } else { if (mode !== 1) J.viser(s, gauss() * 14, gauss() * 10); J.relacher(s); } }
    if (mode === 3 && s.phase === 'ski') { s.tenu = true; s.doigt = 0; s.allure = 1; } if (mode === 3 && s.phase === 'tir') { if (!s.st.apnee) J.presser(s); else if (s.st.ta > 0.5) J.relacher(s); }
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
if (MODE === 'temps') {
  const K = +(process.argv[3] || 150), q = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))]; REG.barriere = 200;
  for (let n = 0; n < 12; n++) { const L = []; if (J.COURSES[n].genre === 'elimine') J.COURSES[n].tq0 = J.COURSES[n].tq, J.COURSES[n].tq = 999; for (const nom in PROFILS) { const D = [], G = [], M = []; let f = 0, ch = 0, m = 0, t = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 900 + i * 37, forme()); D.push(s.tA); G.push(s.gestes); ch += s.stats.pointe / K; s.tirs.forEach(x => { f += x.faits; t++; m += x.temps; }); } D.sort((a, b) => a - b); G.sort((a, b) => a - b); L.push(nom.slice(0, 3) + ' ' + [0.1, 0.25, 0.5, 0.75, 0.9].map(u => q(D, u).toFixed(0)).join(' ') + ' tir ' + (f / t).toFixed(1) + ' en ' + (m / t).toFixed(0) + 's pointe ' + ch.toFixed(0) + ' gestes ' + q(G, 0.5) + '/' + q(G, 0.9)); } if (J.COURSES[n].tq0) J.COURSES[n].tq = J.COURSES[n].tq0; console.log(String(n + 1).padStart(2), J.COURSES[n].titre.slice(0, 26).padEnd(26), 'tq', J.COURSES[n].tq, '|', L.join(' | ')); }
} else if (MODE === 'rythme') {
  const K = +(process.argv[3] || 150); REG.barriere = 200; for (const nom of ['adroit', 'moyen']) for (const n of [1, 4]) for (const v of ['dose', 'fonce', 'traîne']) { let t = 0, f = 0, c = 0, q = 0, k = 0; const p = Object.assign({}, PROFILS[nom], v === 'fonce' ? { fonce: 1, gere: 1 } : v === 'traîne' ? { calme: 112 } : {}); for (let i = 0; i < K; i++) { const s = course(p, n, 900 + i * 37, 1); t += s.tA; s.tirs.forEach(x => { f += x.faits; q += x.pouls; k++; }); c += s.gestes; } console.log(nom.padEnd(8), 'niveau', n + 1, v.padEnd(7), (t / K).toFixed(1) + ' s,', (f / k).toFixed(2), 'bouchons sur 5, pouls d\'entrée', Math.round(q / k) + ', gestes', Math.round(c / K)); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 300); ['martèle au hasard', 'cadence fixe', 'appuis d\'une demi-seconde', 'doigt tenu en haut', 'ne touche à rien'].forEach((nom, m) => { let r = 0, mx = 0, tot = 0, t = 0; for (let i = 0; i < K; i++) { const s = triche(m, 0, 77 + i * 13), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; t += s.t; } console.log(nom.padEnd(28), 'niveau 1 réussi :', (100 * r / K).toFixed(0) + ' %', '| score moyen', Math.round(tot / K), '| maximum', mx, '| durée', Math.round(t / K) + ' s'); });
} else if (MODE === 'bloque') {
  const K = +(process.argv[3] || 600); let pire = 0, fige = 0, long = 0; for (let i = 0; i < K; i++) { const s = J.creer(i % 20, 5 + i * 7); let av = '', im = 0; while (!s.fini && s.t < 400) { if (s.phase === 'fiche') { s.tp = 1; J.presser(s); } if (alea() < 0.05) { s.tenu = alea() < 0.8; s.doigt = alea() * 3 - 1.5; s.allure = alea() * 1.4 - 0.2; } if (alea() < 0.03) J.presser(s); if (alea() < 0.03) J.relacher(s); J.viser(s, gauss() * 2, gauss() * 2); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.phase === 'feux' ? 'f' + im : s.phase === 'ski' ? s.L + ':' + Math.round(s.d * 20) + ':' + Math.round(s.pen * 20) : 'x' + s.t; if (c === av) im += 1 / 60; else im = 0, av = c; pire = Math.max(pire, im); } if (s.t >= 400) fige++; long = Math.max(long, s.t); if (![s.x, s.v, s.pouls, s.d, s.gestes, J.score(s)].every(Number.isFinite)) fige++; } console.log(K + ' courses au hasard : ' + fige + ' figées, plus longue immobilité sur la piste ' + pire.toFixed(2) + ' s (une chute), plus longue course ' + Math.round(long) + ' s'); process.exit(fige || pire > 2 ? 1 : 0);
} else {
  const K = +(MODE || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0; const med = [0, 0, 0, 0], idees = {};
    for (let i = 0; i < K; i++) { const f = forme(); let elan = false; for (let n = 0; n < 30; n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2), elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); idees.duels = (idees.duels || 0) + (s.duels || 0); if (!s.reussi) break; r.g++; niv++; const b = J.score(s) / (1 + n / 2); r.sc += b; med[b >= 2450 ? 3 : b >= 2250 ? 2 : b >= 1875 ? 1 : 0]++; elan = b >= 2250; } }
    console.log(nom.padEnd(10), 'courses réussies :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           médailles des niveaux réussis : bronze, argent, or, platine :', med.map(x => (100 * x / Math.max(1, niv)).toFixed(1) + ' %').join(' '), idees.duels ? '| duels gagnés par partie : ' + (idees.duels / K).toFixed(1) : '');
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
