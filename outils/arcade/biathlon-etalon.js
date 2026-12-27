// Étalonnage du biathlon d'arcade (arcade/jeux/biathlon.js) par simulation, sans navigateur : des joueurs simulés enchaînent les courses jusqu'à
// leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
//         node outils/arcade/biathlon-etalon.js montee                       étapes, fonctions, vitesse, durée, et le score sans faute, avec une puis deux cibles ratées
//         node outils/arcade/biathlon-etalon.js regle                        de quoi régler tq, av et gm
// Usage : node outils/arcade/biathlon-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         RETARD=80 devant la commande : un écran qui répond 80 ms trop tard
//         node outils/arcade/biathlon-etalon.js temps [courses par niveau]   la répartition des temps, pour régler tq, av et gm
//         node outils/arcade/biathlon-etalon.js medianes [courses] [1,3,5,8]   temps et scores des quatre profils au même niveau, et progrès du joueur moyen
//         node outils/arcade/biathlon-etalon.js triche [parties]             martèlement, au hasard ou à cadence fixe, doigt tenu, rien du tout
//         node outils/arcade/biathlon-etalon.js rythme [courses]             le même joueur, selon l'endroit où il place son effort
//         node outils/arcade/biathlon-etalon.js bloque [courses]             commandes au hasard : aucune course ne se fige
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
const F = process.env.BIATHLON || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'biathlon.js'); require(F);
const J = PharmacoArcadeNiveaux.biathlon._coeur, REG = J.REG;
let g = 11; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur : pas : dispersion de ses battements, en part de l'intervalle ; cad : écart entre la cadence voulue et la cadence tenue ; cap : erreur de placement en virage (m) ; retard : temps de réaction (s) ; gere : place bien son effort (0 à 1) ;
// schuss : part des descentes où il laisse glisser ; vise : erreur de visée au doigt (unités de la plaque, debout ; couché, le geste est plus fin) ; tourne : temps pour amener la mire ;
// bat : part des tirs lâchés entre deux battements ; vent : part du vent qu'il oublie de corriger ; attend : attend l'éclaircie ; calme : pouls qu'il se fixe au tir ;
// idee : part des pas de tir où il joue l'idée du jour (suivre les numéros, saisir le flacon d'or, laisser le cœur descendre, deux secondes et demie au plus).
const PROFILS = {
  expert: { pas: 0.035, cad: 0.05, cap: 0.15, retard: 0.08, gere: 0.95, schuss: 1, vise: 0.7, tourne: 0.65, bat: 0.97, vent: 0.05, attend: 1, calme: 142, idee: 1 },
  adroit: { pas: 0.06, cad: 0.08, cap: 0.35, retard: 0.12, gere: 0.85, schuss: 0.95, vise: 1.1, tourne: 0.85, bat: 0.85, vent: 0.15, attend: 0.9, calme: 146, idee: 0.95 },
  moyen: { pas: 0.1, cad: 0.12, cap: 0.7, retard: 0.22, gere: 0.6, schuss: 0.7, vise: 1.9, tourne: 1.2, bat: 0.5, vent: 0.35, attend: 0.6, calme: 158, idee: 0.7 },
  maladroit: { pas: 0.18, cad: 0.2, cap: 1.2, retard: 0.38, gere: 0.2, schuss: 0.35, vise: 2.9, tourne: 1.7, bat: 0.2, vent: 0.65, attend: 0.3, calme: 176, idee: 0.35 },
};
// Le pilote sans faute : il sert de mesure, pas de joueur. rate : cibles qu'il manque exprès ; hache : secondes de rythme haché.
const PARFAIT = { pas: 0.012, cad: 0, cap: 0.05, retard: 0.05, gere: 1, schuss: 1, vise: 0.25, tourne: 0.6, bat: 1, vent: 0, attend: 1, calme: 142, idee: 1 };
// La cadence choisie, en battements par seconde : attaquer la côte, relâcher au sommet, tenir au plat, lever le pied avant le tir, finir vide. Celui qui place mal son effort choisit souvent
// au jugé. mode : « fond » attaque sans cesse, « rythme » ne change jamais, « mou » récupère toujours, « fonce » attaque partout sauf avant le tir, « envers » attaque les descentes et récupère en côte.
const CADENCE = [0.98, 1.5, 2.25];
function allure(s, p, sait) {
  const T = J.ici(s), d = J.dIci(s), fin = s.T.suite[s.L][1], z = J.zone(T, d + s.v * 0.25, fin), pe = J.lire(T, T.p, d + s.v * 0.25), reste = T.L - d, tir = 'cd'.includes(fin) && s.pen <= 0;
  if (p.mode === 'fond') return 2; if (p.mode === 'rythme') return 1; if (p.mode === 'mou') return 0; if (p.mode === 'fonce') return tir && reste < 24 ? 0 : 2; if (p.mode === 'envers') return z === 2 ? 0 : z === 0 ? 2 : 1;
  if (!sait) { const u = alea(); return u < 0.34 ? 2 : u < 0.85 ? 1 : 0; }
  if (pe < -0.022) return -1; if (s.coton > 0) return 0; if (s.basc > 0) return 0; if (tir && reste < 24) return s.pouls > p.calme - 12 ? 0 : 1; if (s.sprint || fin === 'r' && reste < 40 || fin === 'a' && reste < 60 * s.jambes) return 2;
  if (z === 2) return s.jambes > 0.12 ? 2 : 1; let cote = 0; for (let q = 0; q < 45 && d + q < T.L; q += 3) if (J.zone(T, d + q, fin) === 2) cote = 1; return s.jambes > (cote ? 0.92 : 0.6) && s.pouls < 165 && !(tir && reste < 45) ? 2 : 1;
}
const RETARD = +(process.env.RETARD || 0) / 1000;   // retard de l'écran, en ms : RETARD=80
const tirage = (p, forme) => ({ e: gauss() * p.pas * forme, boule: alea() < p.schuss });
function course(p, n, graine, forme, elan) {
  const s = J.creer(n, undefined, elan); void graine; let arater = p.rate || 0; const hache = p.hache ? 1.6 : 1e9;   // hache : au bout d'une seconde et demie, trois secondes de rythme haché
  let joue = null, choix = 0, sait = true, niv = 1, justesse = 1, capE = 0, tCap = 0, ecart = null, but = null, prochain = 0; const file = [];
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (s.phase === 'ski') {
      const T = J.ici(s), d = J.dIci(s), pe = J.lire(T, T.p, d + 1); if (!ecart) ecart = tirage(p, forme);
      // En virage : la trace, avec son erreur et son retard.
      if (s.vir) { s.tenu = true; if (s.t > tCap) { tCap = s.t + 0.9 + alea() * 0.6; capE = gauss() * p.cap * forme; } if (s.t >= prochain) { prochain = s.t + 1 / 12; file.push([s.t + p.retard * forme + RETARD, (J.lire(T, T.tr, d + s.v * 0.35) + capE) / REG.doigt]); } while (file.length && file[0][0] <= s.t) s.doigt = file.shift()[1]; } else { s.tenu = false; file.length = 0; }
      // L'allure choisie de temps en temps, puis le battement, à sa cadence et à sa régularité.
      if (s.t >= choix) { choix = s.t + (0.35 + 0.3 * alea()) * (1 + p.retard * 3); sait = alea() < 0.12 + 0.88 * p.gere; const v = allure(s, p, sait); if (v !== niv) justesse = 1 + gauss() * p.cad * forme; niv = v; if (v < 0 && !ecart.boule) niv = 1; }
      const f = p.f || CADENCE[Math.max(0, niv)] * justesse * (s.t > hache && s.t < hache + 3 ? (s.coup % 2 ? 1.4 : 0.7) : 1); if (!s.vir && niv >= 0 && s.tPush >= (1 / f) * (1 + ecart.e)) { J.pousser(s, -s.bras, 0); ecart = tirage(p, forme); }
      but = null;
    } else if (s.phase === 'tir') {
      const q = s.st; file.length = 0; if (joue === null || joue.q !== q) { joue = { q, oui: alea() < p.idee }; } const dore = q.or && (q.or.e === 1 || q.or.e === 2) && joue.oui ? q.or.i : -1;
      if (q.vol || q.arme > 0 && !q.apnee || q.clos) { but = null; } else {
        if (!q.apnee && but && dore >= 0 && but.i !== dore) but = null; if (!but) { let i = 0; while (i < 5 && q.res[i]) i++; if (i > 4) i = 4; if (joue.oui && q.ordre && q.suivi) i = J.suivant(q); if (dore >= 0) i = dore; but = { i, t: s.t, ex: gauss() * p.vise * forme * q.cfg.gain / 0.31, ey: gauss() * p.vise * forme * q.cfg.gain / 0.31, dur: p.tourne * (0.8 + alea() * 0.5), v: q.vent * (1 - p.vent * (0.6 + 0.8 * alea())), sx: q.A.x, sy: q.A.y, dy: arater > 0 && q.tirs === 2 ? (arater--, 16) : 0, bat: alea() < p.bat, attend: alea() < p.attend, flou: 1 + 2 * q.voile }; if (s.pouls > p.calme + 22) but.dur += 0.9; }
        const patiente = !q.apnee && (but.i === dore && q.or.e === 1 && q.or.t > but.dur * 0.6 || joue.oui && q.idee === 'calme' && s.pouls > REG.vert && s.pouls < REG.vert + 14 && q.tt < 2.6); if (patiente) but.t = s.t;
        if (!q.apnee && s.t - but.t > 0.12) J.presser(s);
        const u = Math.min(1, (s.t - but.t) / but.dur), e = u * u * (3 - 2 * u), v = q.vT_ ? 0 : but.v, vx = q.vT ? q.vent * (1 - p.vent) : v, fl = q.voile > 0.55 ? but.flou : 1, ax = J.BX[but.i] - vx + but.ex * fl, ay = but.ey * fl + but.dy, A = q.A; J.viser(s, but.sx + (ax - but.sx) * e - A.x, but.sy + (ay - but.sy) * e - A.y);
        const f = q.phh % 1; if (u >= 1 && q.ta > REG.tenir + 0.15 && q.damp > 0.8 && !(but.i === dore && q.or.e === 1) && !(but.attend && q.voile > 0.6 && s.t - but.t < 4) && (!but.bat || f > 0.4 && f < 0.9 || s.t - but.t > but.dur + 1.4)) { J.relacher(s); but = null; }
      }
    }
    s.evt.length = 0; J.pas(s, 1 / 60);
  }
  return s;
}
const parfait = (n, plus) => course(Object.assign({}, PARFAIT, plus), n, 0, 1);
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), MODE = process.argv[2];
// Ceux qui martèlent : mode 0 : au hasard ; 1 : cadence fixe au même endroit ; 2 : appuis d'une demi-seconde au hasard ; 3 : doigt tenu sans bouger ; 4 : rien ;
// 5 à 8 : un balancier réglé, sans rien regarder ni viser.
function triche(mode, n, graine) {
  const s = J.creer(n, graine); let bas = false, quand = 0; const per = [0.09, 0.12, 0.5, 1e9, 1e9][mode] || 1e9, X = alea() * 2 - 1;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (mode < 3 && s.t >= quand) { quand = s.t + per * (mode === 1 ? 1 : 0.5 + alea()); bas = !bas; const x = mode === 1 ? X * 0.2 : alea() * 2 - 1, y = mode === 1 ? 0.7 : alea(); s.tenu = bas && s.phase === 'ski'; s.doigt = x; if (s.phase === 'ski') { if (bas || mode === 1) J.pousser(s, mode === 1 ? -s.bras : x > 0 ? 1 : -1, 0); } if (bas) { J.presser(s); } else { if (mode !== 1) J.viser(s, gauss() * 14, gauss() * 10); J.relacher(s); } }
    if (mode > 4 && s.phase === 'ski') { s.tenu = true; s.doigt = 0; if (s.t >= quand) { quand = s.t + [0, 0, 0, 0, 0, 0.25, 0.5, 0.75, 0.95][mode]; J.pousser(s, -s.bras, 0); } } if (mode > 4 && s.phase === 'tir' && s.t >= quand) { quand = s.t + 0.5; if (!s.st.apnee) J.presser(s); else J.relacher(s); } if (mode === 3 && s.phase === 'ski') { s.tenu = true; s.doigt = 0; } if (mode === 3 && s.phase === 'tir') { if (!s.st.apnee) J.presser(s); else if (s.st.ta > 0.5) J.relacher(s); }
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
if (MODE === 'montee') {
  // La montée en complexité, niveau par niveau : ce qu'on a à faire, ce qu'on sait faire, à quelle vitesse, en combien de temps, et ce que valent une puis deux petites erreurs.
  const NEUF = ['rythme, effort, tir couché', 'tir debout', 'virages en descente', 'vent au tir', 'aspiration', 'relais, balles de secours', 'élimination', 'éclaircies', 'glace, chute', 'vent tournant', '', ''], K = +(process.argv[3] || 40), md = L => L.slice().sort((a, b) => a - b)[L.length >> 1], S = v => String(Math.round(v)).padStart(5); let nb = 0; REG.barriere = 200;
  console.log('niveau | étapes (boucles + tirs + relais + virages) | fonctions actives (+ la neuve) | km/h | durée adroit, moyen | sans faute | rythme cassé 3 s | une cible ratée | les deux | deux cibles ratées | ramené au niveau 1, étoiles');
  for (let n = 0; n < 12; n++) { const G = J.COURSES[n], b = G.suite.length, ti = G.suite.filter(x => 'cd'.includes(x[1])).length, re = G.suite.filter(x => x[1] === 'r').length, vi = n >= REG.virages ? G.suite.reduce((a, x) => a + J.piste(x[0]).vir.length, 0) : 0; if (NEUF[n]) nb++;
    const m = e => { const L = [], D = [], V = []; for (let i = 0; i < 9; i++) { const s = parfait(n, e); L.push(J.score(s)); D.push(s.tA); V.push(s.stats.pointe); } return [md(L), md(D), md(V)]; }, P = [{}, { hache: 1 }, { rate: 1 }, { rate: 1, hache: 1 }, { rate: 2 }].map(m), d = nom => md(Array.from({ length: K }, () => course(PROFILS[nom], n, 0, forme()).t)), c = 1 + n / 2, et = v => v / c >= 2250 ? '***' : v / c >= 1875 ? '**' : v / c >= 1000 ? '*' : '-';
    console.log(String(n + 1).padStart(6), '|', String(b + ti + re + vi).padStart(2), `(${b} + ${ti} + ${re} + ${vi})`, '|', nb, NEUF[n] ? '+ ' + NEUF[n] : '', '|', Math.round(P[0][2]), '|', Math.round(d('adroit')) + ' s,', Math.round(d('moyen')) + ' s', '|', ...P.map(x => S(x[0]) + ' |'), P.map(x => Math.round(x[0] / c) + ' ' + et(x[0])).join(', ')); }
} else if (MODE === 'regle') {
  // De quoi régler tq, av et gm : le temps et les gestes du pilote sans faute, et la répartition des temps du maladroit et du moyen.
  const K = +(process.argv[3] || 200), q = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))], O = []; REG.barriere = 200;
  for (let n = 0; n < 12; n++) { const G = J.COURSES[n]; G.tq0 = G.tq; if (G.genre === 'elimine') G.tq = 999; const pf = Array.from({ length: 15 }, () => parfait(n)), md = f => pf.map(f).sort((a, b) => a - b)[7], D = nom => { const L = []; for (let i = 0; i < K; i++) L.push(course(PROFILS[nom], n, 0, forme()).tA); return L.sort((a, b) => a - b); }, A = D('maladroit'), B = D('moyen'); O.push({ n: n + 1, tf: md(s => s.tA), gf: md(s => s.gestes), mal: [.15, .25, .3, .4, .5, .6, .65, .7, .75, .8, .85, .9].map(u => [u, +q(A, u).toFixed(1)]), moy: [.4, .5, .6, .65, .7, .75, .8, .85, .9, .95, .98].map(u => [u, +q(B, u).toFixed(1)]) }); G.tq = G.tq0; }
  console.log(JSON.stringify(O));
} else if (MODE === 'medianes') {
  // Quatre profils au même niveau, même course : temps et score médians (sans barrière horaire), part d'égalités de score, part d'or et de platine.
  const K = +(process.argv[3] || 60), md = L => L.slice().sort((a, b) => a - b)[L.length >> 1]; REG.barriere = 200; for (const n of (process.argv[4] || '1,3,5,8').split(',').map(x => x - 1)) { const G = J.COURSES[n]; console.log('niveau ' + (n + 1) + ' : ' + ['maladroit', 'moyen', 'adroit', 'expert'].map(nom => { const D = [], P = []; let ok = 0, pl = 0, or = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 0, forme()), sc = J.score(s) / (1 + n / 2); D.push(s.tA); P.push(sc); ok += s.reussi; pl += sc >= 2450; or += sc >= 2250; } return nom + ' ' + md(D).toFixed(2) + ' s, ' + Math.round(md(P) * (1 + n / 2) / 10) * 10 + ' pts (' + Math.round(md(P)) + ' ramené au 1), réussite ' + Math.round(100 * ok / K) + ' %, or ' + Math.round(100 * or / K) + ' %, platine ' + Math.round(100 * pl / K) + ' %, scores distincts ' + new Set(P).size + '/' + K; }).join(' | ')); void G; }
  // Le même joueur moyen dont le geste se resserre d'essai en essai.
  console.log('progrès d\'un joueur moyen, niveau 3, écart de ses gestes ×1 puis ×0,85, ×0,7, ×0,55 : ' + [1, 0.85, 0.7, 0.55].map(f => { const D = [], P = []; for (let i = 0; i < K; i++) { const s = course(PROFILS.moyen, 2, 0, f); D.push(s.tA); P.push(J.score(s)); } return md(D).toFixed(1) + ' s, ' + md(P) + ' pts'; }).join(' ; '));
} else if (MODE === 'temps') {
  const K = +(process.argv[3] || 150), q = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))]; REG.barriere = 200;
  for (let n = 0; n < 12; n++) { const L = []; if (J.COURSES[n].genre === 'elimine') J.COURSES[n].tq0 = J.COURSES[n].tq, J.COURSES[n].tq = 999; for (const nom in PROFILS) { const D = [], G = [], M = []; let f = 0, ch = 0, m = 0, t = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 900 + i * 37, forme()); D.push(s.tA); G.push(s.gestes); ch += s.stats.pointe / K; s.tirs.forEach(x => { f += x.faits; t++; m += x.temps; }); } D.sort((a, b) => a - b); G.sort((a, b) => a - b); L.push(nom.slice(0, 3) + ' ' + [0.1, 0.25, 0.5, 0.75, 0.9].map(u => q(D, u).toFixed(0)).join(' ') + ' tir ' + (f / t).toFixed(1) + ' en ' + (m / t).toFixed(0) + 's pointe ' + ch.toFixed(0) + ' gestes ' + q(G, 0.5) + '/' + q(G, 0.9)); } if (J.COURSES[n].tq0) J.COURSES[n].tq = J.COURSES[n].tq0; console.log(String(n + 1).padStart(2), J.COURSES[n].titre.slice(0, 26).padEnd(26), 'tq', J.COURSES[n].tq, '|', L.join(' | ')); }
} else if (MODE === 'rythme') {
  const K = +(process.argv[3] || 150); REG.barriere = 200; for (const nom of ['adroit', 'moyen']) for (const n of (process.argv[4] || '1,3,5,8').split(',').map(x => x - 1)) for (const [v, o] of [['effort bien placé', { gere: 1 }], ['toujours au rythme', { mode: 'rythme' }], ['récupère toujours', { mode: 'mou' }], ['à fond, souffle avant le tir', { mode: 'fonce' }], ['tout à fond', { mode: 'fond' }], ['à l\'envers (descentes)', { mode: 'envers' }]]) { let t = 0, f = 0, c = 0, q = 0, k = 0, r = 0, lo = 0, ba = 0, ski = 0; const p = Object.assign({}, PROFILS[nom], o); for (let i = 0; i < K; i++) { const s = course(p, n, 900 + i * 37, 1); t += s.tA; r += s.arrivee && s.tA <= s.cible; let ti = 0; s.tirs.forEach(x => { f += x.faits; q += x.pouls; ti += x.temps; k++; }); ski += s.tA - ti; c += s.gestes; lo += s.lourdes || 0; ba += s.bascules; } console.log(nom.padEnd(7), 'niveau', n + 1, v.padEnd(29), 'réussite', String(Math.round(100 * r / K)).padStart(3) + ' %,', (t / K).toFixed(1) + ' s dont', (ski / K).toFixed(1), 'à ski,', (f / k).toFixed(2), 'cibles sur 5, pouls au tir', Math.round(q / k) + ', jambes lourdes', (lo / K).toFixed(1) + ', bascules', (ba / K).toFixed(1) + ', gestes', Math.round(c / K)); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 300); ['martèle au hasard', 'cadence fixe', 'appuis d\'une demi-seconde', 'doigt tenu sans bouger', 'ne touche à rien', 'balancier aveugle, 0,25 s', 'balancier aveugle, 0,5 s', 'balancier aveugle, 0,75 s', 'balancier aveugle, 0,95 s'].forEach((nom, m) => { let r = 0, mx = 0, tot = 0, t = 0; for (let i = 0; i < K; i++) { const s = triche(m, 0, 77 + i * 13), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; t += s.t; } console.log(nom.padEnd(28), 'niveau 1 réussi :', (100 * r / K).toFixed(0) + ' %', '| score moyen', Math.round(tot / K), '| maximum', mx, '| durée', Math.round(t / K) + ' s'); });
} else if (MODE === 'bloque') {
  const K = +(process.argv[3] || 600); let pire = 0, fige = 0, long = 0; for (let i = 0; i < K; i++) { const s = J.creer(i % 20, 5 + i * 7); let av = '', im = 0; while (!s.fini && s.t < 400) { if (s.phase === 'fiche') { s.tp = 1; J.presser(s); } if (alea() < 0.05) { s.tenu = alea() < 0.8; s.doigt = alea() * 3 - 1.5; J.pousser(s, alea() < 0.5 ? 1 : -1, 0); } if (alea() < 0.03) J.presser(s); if (alea() < 0.03) J.relacher(s); J.viser(s, gauss() * 2, gauss() * 2); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.phase === 'feux' ? 'f' + im : s.phase === 'ski' ? s.L + ':' + Math.round(s.d * 20) + ':' + Math.round(s.pen * 20) : 'x' + s.t; if (c === av) im += 1 / 60; else im = 0, av = c; pire = Math.max(pire, im); } if (s.t >= 400) fige++; long = Math.max(long, s.t); if (![s.x, s.v, s.pouls, s.d, s.gestes, J.score(s)].every(Number.isFinite)) fige++; } console.log(K + ' courses au hasard : ' + fige + ' figées, plus longue immobilité sur la piste ' + pire.toFixed(2) + ' s (une chute), plus longue course ' + Math.round(long) + ' s'); process.exit(fige || pire > 2 ? 1 : 0);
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
