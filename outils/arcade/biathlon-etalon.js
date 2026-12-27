// Étalonnage du biathlon d'arcade (arcade/jeux/biathlon.js) par simulation, sans navigateur : des joueurs simulés enchaînent les courses jusqu'à
// leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/biathlon-etalon.js [parties par profil] [adroit|moyen|maladroit|expert]   la partie complète, niveau par niveau
//         RETARD=80 devant la commande : un écran qui répond 80 ms trop tard ; BIATHLON=<fichier> : une autre version du jeu
//         node outils/arcade/biathlon-etalon.js montee                       étapes, fonctions, vitesse, durée, puis le score selon la part de gestes réussis
//         node outils/arcade/biathlon-etalon.js regle [courses] [niveaux]    de quoi régler tq, av et gm
//         node outils/arcade/biathlon-etalon.js medianes [courses] [1,3,5,8] temps et scores des quatre profils au même niveau, et progrès du joueur moyen
//         node outils/arcade/biathlon-etalon.js triche [parties]             martèlement, au hasard ou à cadence fixe, doigt tenu, rien du tout
//         node outils/arcade/biathlon-etalon.js effort [courses]             le même joueur, selon qu'il ménage son cœur ou non
//         node outils/arcade/biathlon-etalon.js vert [courses]               l'anneau vert tient parole : gestes faits dans le vert affiché, avec 0, 40 et 80 ms de retard
//         node outils/arcade/biathlon-etalon.js bloque [courses]             commandes au hasard : aucune course ne se fige
globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
const F = process.env.BIATHLON ? require('path').resolve(process.env.BIATHLON) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'biathlon.js'); require(F);
const J = PharmacoArcadeNiveaux.biathlon._coeur, REG = J.REG;
let g = 11; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur, sur la piste : geste : dispersion de ses touches (s) ; oublie : part de gestes franchement ratés ; cap : erreur de placement en virage (m) ; retard : temps de réaction (s) ; gere : ménage son cœur (0 à 1).
// Au tir : vise : erreur de visée au doigt (unités de la plaque, debout ; couché, le geste est plus fin) ; tourne : temps pour amener la mire ; bat : part des tirs lâchés entre deux battements ;
// vent : part du vent qu'il oublie de corriger ; attend : attend l'éclaircie ; calme : pouls qu'il se fixe au tir ; idee : part des pas de tir où il joue l'idée du jour.
const PROFILS = {
  expert: { geste: 0.03, oublie: 0.01, cap: 0.15, retard: 0.08, gere: 0.95, vise: 0.7, tourne: 0.65, bat: 0.97, vent: 0.05, attend: 1, calme: 142, idee: 1, voit: 0.12, suit: 4.2, exige: 0.42, devance: 0.95 },
  adroit: { geste: 0.045, oublie: 0.03, cap: 0.35, retard: 0.12, gere: 0.85, vise: 1.1, tourne: 0.85, bat: 0.85, vent: 0.15, attend: 0.9, calme: 146, idee: 0.95, voit: 0.16, suit: 3.6, exige: 0.55, devance: 0.8 },
  moyen: { geste: 0.07, oublie: 0.08, cap: 0.65, retard: 0.2, gere: 0.55, vise: 1.9, tourne: 1.2, bat: 0.5, vent: 0.35, attend: 0.6, calme: 156, idee: 0.7, voit: 0.21, suit: 3, exige: 0.7, devance: 0.5 },
  maladroit: { geste: 0.11, oublie: 0.17, cap: 1.1, retard: 0.32, gere: 0.2, vise: 2.9, tourne: 1.7, bat: 0.2, vent: 0.65, attend: 0.3, calme: 176, idee: 0.35, voit: 0.25, suit: 2.5, exige: 0.85, devance: 0.25 },
  // Un vrai pouce sur un vrai téléphone (demande du pharmacien : les autres visent mieux que lui) : retard constant de 40 à 120 ms, cadence qui dérive, un appui oublié sur huit, le même côté deux fois de temps en temps,
  // 0,3 à 0,5 s pour réagir à ce qui n'est pas un rythme, visée imprécise ; il ne lit ni le cœur, ni les battements, ni l'idée du pas de tir.
  pouce: { geste: 0.06, derive: 0.05, oublie: 0.125, meme: 0.04, cap: 1.1, retard: 0.4, gere: 0.15, vise: 3, tourne: 1.7, bat: 0.15, vent: 0.7, attend: 0.3, calme: 176, idee: 0.2, pouce: 1, voit: 0.26, suit: 2.5, exige: 0.85, devance: 0.25 },
};
// Le pilote sans faute : il sert de mesure, pas de joueur. rate : cibles qu'il manque exprès ; part : la part de gestes, à ski et au tir, qu'il réussit.
const PARFAIT = { geste: 0.008, oublie: 0, cap: 0.05, retard: 0.04, gere: 1, vise: 0.25, tourne: 0.6, bat: 1, vent: 0, attend: 1, calme: 142, idee: 1, voit: 0, suit: 8, exige: 0.22, devance: 1 };
const RETARD = +(process.env.RETARD || 0) / 1000;   // retard de l'écran, en ms : RETARD=80
function course(p, n, graine, forme, elan) {
  const s = J.creer(n, undefined, elan); void graine; const lat = p.pouce ? 0.04 + 0.08 * alea() : p.lat === undefined ? RETARD : p.lat, reac = p.pouce ? 0.3 + 0.2 * alea() : 0, sienne = p.pouce ? 0.72 + 0.3 * alea() : 0, part = p.part === undefined ? 1 : p.part, oublie = p.part === undefined ? p.oublie : 1 - part; let arater = p.rate || 0;
  let joue = null, but = null, capE = 0, tCap = 0, prochain = 0, plan = null, cleP = ''; let glisse = 0; const regard = {}, file = [], actes = []; const dans = (dt, f) => actes.push([s.t + (s.phase === 'feux' ? -s.minuteur : 0) + dt, f]), H0 = () => s.t + (s.phase === 'feux' ? -s.minuteur : 0);
  // Le geste prévu : son écart, ou un raté franc (trop tôt, trop tard, du mauvais côté, ou rien).
  const prevoir = cle => { if (cle === cleP) return plan; cleP = cle; const r = alea() < oublie; if (p.pouce) { glisse = 0.75 * glisse + gauss() * p.derive * forme; return plan = { e: r ? 0.45 : gauss() * p.geste * forme + glisse, rien: r, faux: alea() < p.meme, saut: 0, fait: false }; } return plan = { e: r ? (alea() < 0.7 ? -0.3 - 0.08 * alea() : 0.23 + 0.03 * alea()) : gauss() * p.geste * forme + (p.biais || 0), faux: r && alea() < 0.3, saut: 0, fait: false }; };
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (s.phase === 'ski' || s.phase === 'feux') {
      const a = J.attendu(s), T = J.ici(s);
      if (a.t === 'virage' || a.t === 'tenirV') { if (!s.tenu) J.presser(s, 0); if (s.t > tCap) { tCap = s.t + 0.9 + alea() * 0.6; capE = gauss() * p.cap * forme + (alea() < oublie * 0.8 ? (alea() < 0.5 ? -1 : 1) * 1.6 : 0); } if (s.t >= prochain) { prochain = s.t + 1 / 20; file.push([s.t + p.retard * 0.5 * forme + lat, (J.lire(T, T.tr, s.d + s.v * 0.18) + capE) / REG.doigt]); } while (file.length && file[0][0] <= s.t) s.doigt = file.shift()[1]; cleP = ''; }
      else { file.length = 0;
        if (a.t === 'depart') { const q = prevoir('depart'); if (!q.fait && s.phase === 'ski' && -a.dans >= Math.max(0.05, p.retard * 0.9 + q.e * 0.6)) { q.fait = true; dans(lat, () => { J.presser(s, 0); J.relacher(s); }); } }
        else if (a.t === 'alt') { const q = prevoir('a' + s.coup + s.L + (s.pen > 0) + (p.pouce ? '/' + (a.saut || 0) : '')); const las = s.pouls > (J.approche(s) ? p.calme - 14 : s.rouge ? 150 : 172) && s.tech !== 'x'; if (q.las === undefined) q.las = las && alea() < p.gere; const passe = q.las && las;
          if (!q.fait && !passe && -a.dans >= (a.libre ? p.pouce ? reac + (q.rien ? 0.4 : 0) : 0.08 + p.retard * 0.5 : q.rien ? 9 : q.e + (sienne && s.tech !== 'x' && !a.saut ? Math.max(-0.12, Math.min(0.2, 0.4 * (sienne - a.sur))) : 0))) { q.fait = true; const c = q.faux ? 1 - a.cote : a.cote; dans(lat, () => { J.presser(s, c); J.relacher(s); }); } }
        else if (a.t === 'poser') { const q = prevoir('p' + s.coup + s.L); const las = s.pouls > (J.approche(s) ? p.calme - 14 : 172) && alea() < p.gere; if (!q.fait && !las && -a.dans >= Math.abs(q.e) * 0.6 + 0.02) { q.fait = true; dans(lat, () => J.presser(s, 0)); } }
        else if (a.t === 'lacher') { const q = prevoir('l' + s.coup + s.L); if (!q.fait && -a.dans >= q.e) { q.fait = true; dans(lat, () => J.relacher(s)); } }
        else if (a.t === 'entrer') { const q = prevoir('e' + s.L + s.sec); if (!s.oeuf && !q.fait && -a.dans >= q.e * 1.2) { q.fait = true; dans(lat, () => J.presser(s, 0)); } if (q.fait && !s.oeuf && !s.tenu && s.tech === 'd' && s.t > (q.t = q.t || s.t + 0.5)) { J.presser(s, 0); } }
        else if (a.t === 'sortir') { const q = prevoir('s' + s.L + s.sec); if (!q.fait && -a.dans >= q.e * 1.2) { q.fait = true; dans(lat, () => J.relacher(s)); } }
        else if (a.t === 'jeter' || a.t === 'passer') { const q = prevoir('j' + s.L); if (!q.fait && -a.dans >= q.e * 1.2) { q.fait = true; dans(lat, () => { J.presser(s, 0); J.relacher(s); }); } } else if (s.tenu && s.tech !== 'd' && s.tech !== 'v' && s.charge === null) J.relacher(s); }
      but = null;
    } else if (s.phase === 'tir') {
      const q = s.st; file.length = 0; if (joue === null || joue.q !== q) { joue = { q, oui: alea() < p.idee }; } const dore = q.or && (q.or.e === 1 || q.or.e === 2) && joue.oui ? q.or.i : -1;
      if (q.vol || q.arme > 0 && !q.apnee || q.clos) { if (!q.lache) but = null; } else {
        if (!q.apnee && but && dore >= 0 && but.i !== dore) but = null; if (!but) { let i = 0; while (i < 5 && q.res[i]) i++; if (i > 4) i = 4; if (joue.oui && q.ordre && q.suivi) i = J.suivant(q); if (dore >= 0) i = dore; const mal = p.part !== undefined && alea() > part; but = { i, t: s.t, ex: gauss() * p.vise * forme * q.cfg.gain / 0.31, ey: gauss() * p.vise * forme * q.cfg.gain / 0.31, dur: p.tourne * (0.8 + alea() * 0.5), v: q.vent * (1 - p.vent * (0.6 + 0.8 * alea())), sx: q.A.x, sy: q.A.y, dy: mal || arater > 0 && q.tirs === 2 ? (arater--, 16) : 0, bat: alea() < p.bat, attend: alea() < p.attend, flou: 1 + 2 * q.voile }; if (s.pouls > p.calme + 22) but.dur += 0.9; }
        const patiente = !q.apnee && (but.i === dore && q.or.e === 1 && q.or.t > but.dur * 0.6 || joue.oui && q.idee === 'calme' && s.pouls > REG.vert && s.pouls < REG.vert + 14 && q.tt < 2.6); if (patiente) but.t = s.t;
        if (!q.apnee && !(but.attend && (q.voile > 0.55 || s.t - (regard.clair || 0) > 1.7) && s.T.brume && s.t - but.t < 6) && s.t - but.t > 0.12 && (Math.hypot(J.BX[but.i] - q.vent - q.R.x, q.R.y - but.dy) < 1.2 * q.r + 6 || s.t - but.t > 3)) J.presser(s);
        // Le tireur : il amène la mire près de la cible, bloque son souffle, puis voit l'écart avec un retard et le corrige, d'une main qui flotte ; il lâche quand ce qu'il voit lui paraît assez bon, ou quand le souffle lui manque.
        const A = q.A, vu = regard.vu || (regard.vu = []), g = q.cfg.gain / 0.31, vx = q.vent * (1 - p.vent * (but.flair === undefined ? but.flair = 0.6 + 0.8 * alea() : but.flair)), cx = J.BX[but.i] - vx, cy = but.dy, du = 1 / 60;
        vu.push([s.t, q.R.x, q.R.y, (J.calmeTir || J.anneauVert)(s)]); while (vu.length > 1 && vu[1][0] <= s.t - p.voit) vu.shift(); const [, X, Yy, calme1] = vu[0], fl = q.voile > 0.55 ? but.flou : 1;
        but.fx = (but.fx === undefined ? gauss() * p.vise * 0.55 * g * forme : but.fx + (-but.fx * du / 0.5 + p.vise * 0.55 * g * forme * Math.sqrt(2 * du / 0.5) * gauss())); but.fy = (but.fy === undefined ? gauss() * p.vise * 0.55 * g * forme : but.fy + (-but.fy * du / 0.5 + p.vise * 0.55 * g * forme * Math.sqrt(2 * du / 0.5) * gauss()));
        const ex = cx + but.fx * fl - X, ey = cy + but.fy * fl - Yy, loin = Math.abs(cx - X) > 14, ma = loin ? 60 : 26, k = p.suit * du * (loin ? 1.6 : 1); J.viser(s, Math.max(-ma * du, Math.min(ma * du, ex * k)), Math.max(-ma * du, Math.min(ma * du, ey * k)));
        const [, X0, Y0] = regard.av || [0, X, Yy], vX = (X - X0) / du, vY = (Yy - Y0) / du; regard.av = [s.t, X, Yy]; regard.v = regard.v ? [regard.v[0] * 0.8 + vX * 0.2, regard.v[1] * 0.8 + vY * 0.2] : [0, 0]; const t2 = (p.voit + lat) * p.devance, d = Math.hypot(X + regard.v[0] * t2 - cx, Yy + regard.v[1] * t2 - cy), reste = Math.max(0, Math.min(1, (q.ta - 0.6) / Math.max(0.3, (q.tient || 2) - 0.5))), exige = p.exige + (0.9 - p.exige) * reste * reste, presse = q.ta > (q.tient || 2) + 0.5 && (!but.bat || q.phh % 1 > 0.4 || q.ta > (q.tient || 2) + 0.9);   // plus le souffle manque, moins on attend le tir parfait
        if (q.apnee && !q.lache && q.ta > REG.tenir + 0.08 && !(but.i === dore && q.or.e === 1) && !(but.attend && q.voile > 0.6 && s.t - but.t < 4) && (d < exige * q.r && (calme1 || !but.bat) || presse)) { const q0 = q; q.lache = 1; dans(lat, () => { if (but && but.dy) q0.vert = null; J.relacher(s); q0.lache = 0; but = null; }); }
      }
    }
    for (let i = 0; i < actes.length; i++) if (actes[i][0] <= H0()) { actes[i][1](); actes.splice(i--, 1); }
    if (s.st) { if (s.st.voile > 0.55) regard.clair = s.t; } if (p.oeil) p.oeil(s); s.evt.length = 0; J.pas(s, 1 / 60);
  }
  return s;
}
const parfait = (n, plus) => course(Object.assign({}, PARFAIT, plus), n, 0, 1);
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), MODE = process.argv[2], NIVX = v => (process.argv[v] || '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(x => x - 1), md = L => L.slice().sort((a, b) => a - b)[L.length >> 1], quant = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
// Ceux qui martèlent : mode 0 : au hasard ; 1 : cadence fixe au même endroit ; 2 : appuis d'une demi-seconde au hasard ; 3 : doigt tenu sans bouger ; 4 : rien ; 5 à 8 : gauche, droite à cadence fixe, sans rien regarder ni viser.
function triche(mode, n, graine) {
  const s = J.creer(n, graine); let bas = false, quand = 0, c = 0; const per = [0.09, 0.12, 0.5, 1e9, 1e9, 0.2, 0.56, 0.76, 1][mode], X = alea() * 2 - 1;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'fiche') { s.tp = 1; J.presser(s); }
    if (mode !== 4 && s.phase !== 'feux' && s.t >= quand) { quand = s.t + (mode === 3 ? 0.8 : mode > 4 ? s.phase === 'tir' ? 0.4 : per / 2 : per * (mode === 1 ? 1 : 0.5 + alea())); if (mode === 3 && s.phase === 'ski') bas = true; else bas = !bas; if (bas) { c = mode === 1 ? 0 : mode > 4 ? 1 - c : alea() < 0.5 ? 0 : 1; s.doigt = X; if (!s.tenu || s.phase === 'tir') J.presser(s, c); } else { if (mode === 0 || mode === 2) J.viser(s, gauss() * 14, gauss() * 10); J.relacher(s); } }
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
// Ceux qui lancent le programme : la suite ne s'exécute pas quand un autre outil charge ce fichier (etoiles.js).
if (MODE === 'montee') {
  // La montée en complexité, niveau par niveau ; puis le score, ramené au niveau 1, d'un joueur qui réussit la moitié, les trois quarts, puis tous ses gestes, au vert sans jamais être au centre, puis au centre.
  const K = +(process.argv[3] || 30); REG.barriere = 200; let nb = 0; const et = v => ['-', '*', '**', '***', '****'][[1000, 1500, 2000, 2450].filter(x => v >= x).length];
  console.log('niveau | étapes (sections + tirs + relais) | fonctions | km/h | durée adroit, moyen | moitié | trois quarts | tout au vert, jamais au centre | sans défaut | une cible ratée | deux');
  for (const n of NIVX(4)) { const G = J.COURSES[n], se = G.suite.reduce((a, x) => a + J.piste(x[0]).sec.length, 0), ti = G.suite.filter(x => 'cd'.includes(x[1])).length, re = G.suite.filter(x => x[1] === 'r').length, c = 1 + n / 2; nb++;
    const m = (e, k) => { const L = []; let ok = 0, v = 0; for (let i = 0; i < (k || 11); i++) { const s = parfait(n, e); L.push(J.score(s) / c); ok += s.reussi; v = Math.max(v, s.stats.pointe); } return [md(L), ok / (k || 11), v]; }, P = [{ part: 0.5, geste: 0.04, vise: 0.8 }, { part: 0.75, geste: 0.04, vise: 0.8 }, { geste: 0.004, biais: 0.075, vise: 1.9, bat: 0.9 }, {}, { rate: 1 }, { rate: 2 }].map((e, i) => m(e, i < 2 ? 31 : 11)), d = nom => md(Array.from({ length: K }, () => course(PROFILS[nom], n, 0, forme()).t));
    console.log(String(n + 1).padStart(6), '|', String(se + ti + re).padStart(2), `(${se} + ${ti} + ${re})`, '|', nb, '+ ' + J.NEUF[n], '|', Math.round(P[3][2]), '|', Math.round(d('adroit')) + ' s,', Math.round(d('moyen')) + ' s |', P.map(x => Math.round(x[0]) + ' ' + et(x[0]) + (x[1] < 1 ? ' (' + Math.round(100 * x[1]) + ' %)' : '')).join(' | ')); }
} else if (MODE === 'regle') {
  // De quoi régler tq, av et gm : le temps et les gestes du pilote sans faute, et la répartition des temps du maladroit et du moyen.
  const K = +(process.argv[3] || 200), O = []; REG.barriere = 200;
  for (const n of NIVX(4)) { const G = J.COURSES[n]; if (G.genre === 'elimine') G.tq = 999; const pf = Array.from({ length: 15 }, () => parfait(n)), m = f => md(pf.map(f)), D = (p, k) => { const L = []; for (let i = 0; i < k; i++) L.push(course(p, n, 0, forme()).tA); return L.sort((a, b) => a - b); }, A = D(PROFILS.maladroit, K), M = D(PROFILS.moyen, K), Z = D(Object.assign({}, PARFAIT, { part: 0.5, geste: 0.04, vise: 0.8 }), 60); O.push({ n: n + 1, tf: +m(s => s.tA).toFixed(1), gf: Math.round(m(s => s.total)), mal: [.25, .4, .5, .6, .7, .8, .85, .9, .95].map(u => [u, +quant(A, u).toFixed(1)]), moy: [.4, .5, .6, .7, .8, .9, .95].map(u => [u, +quant(M, u).toFixed(1)]), dem: +quant(Z, 0.8).toFixed(1) }); }
  console.log(JSON.stringify(O));
} else if (MODE === 'medianes') {
  // Quatre profils au même niveau, même course : temps et score médians (sans barrière horaire), part d'or et de platine, scores distincts.
  const K = +(process.argv[3] || 60); REG.barriere = 200; for (const n of NIVX(4)) console.log('niveau ' + (n + 1) + ' : ' + ['maladroit', 'moyen', 'adroit', 'expert'].map(nom => { const D = [], P1 = []; let ok = 0; const e = [0, 0, 0, 0]; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 0, forme()), sc = J.score(s) / (1 + n / 2); D.push(s.tA); P1.push(sc); ok += s.reussi; [1000, 1500, 2000, 2450].forEach((v, k) => { if (sc >= v) e[k]++; }); } return nom + ' ' + md(D).toFixed(1) + ' s, ' + Math.round(md(P1)) + ', réussite ' + Math.round(100 * ok / K) + ' %, étoiles 1 à 4 : ' + e.map(x => Math.round(100 * x / K)).join(' ') + ', distincts ' + new Set(P1).size + '/' + K; }).join(' | '));
  console.log('progrès d\'un joueur moyen, niveau 3, écart de ses gestes ×1 puis ×0,85, ×0,7, ×0,55 : ' + [1, 0.85, 0.7, 0.55].map(f => { const D = [], P1 = []; for (let i = 0; i < K; i++) { const s = course(PROFILS.moyen, 2, 0, f); D.push(s.tA); P1.push(J.score(s)); } return md(D).toFixed(1) + ' s, ' + md(P1) + ' pts'; }).join(' ; '));
} else if (MODE === 'effort') {
  const K = +(process.argv[3] || 100); REG.barriere = 200; for (const nom of ['adroit', 'moyen']) for (const n of NIVX(4).filter(n => process.argv[4] || [0, 2, 4, 7].includes(n))) for (const [v, o] of [['ménage son cœur', { gere: 1 }], ['pousse à chaque anneau', { gere: 0 }], ['lève trop le pied', { gere: 1, calme: 112 }]]) { let t = 0, f = 0, q = 0, k = 0, r = 0, ro = 0, sc = 0; for (let i = 0; i < K; i++) { const s = course(Object.assign({}, PROFILS[nom], o), n, 0, 1); t += s.tA; r += s.reussi; ro += s.tRouge; sc += J.score(s) / (1 + n / 2); s.tirs.forEach(x => { f += x.faits; q += x.pouls; k++; }); } console.log(nom.padEnd(7), 'niveau', n + 1, v.padEnd(24), 'réussite', String(Math.round(100 * r / K)).padStart(3) + ' %,', (t / K).toFixed(1) + ' s,', (f / k).toFixed(2), 'cibles sur 5, pouls au tir', Math.round(q / k) + ', dans le rouge', (ro / K).toFixed(1) + ' s, score', Math.round(sc / K)); }
} else if (MODE === 'vert') {
  // Le doigt touche à un instant au hasard du vert affiché, avec un retard : le geste doit compter vert.
  const K = +(process.argv[3] || 40); for (const lat of [0, 0.04, 0.08]) { let ok = 0, tot = 0; const mal = {}; for (let i = 0; i < K; i++) for (const n of [0, 1, 2, 3, 5, 6, 8, 11]) { const s = J.creer(n); let vu = -1, att = null, cle = ''; while (!s.fini && s.t < 200) { if (s.phase === 'fiche') { s.tp = 1; J.presser(s); } const a = J.attendu(s), k2 = s.coup + a.t + s.sec + s.L; if (k2 !== cle) { cle = k2; vu = -1; }
          if (s.phase === 'tir') { if (!s.st.apnee) J.presser(s); else if (s.st.ta > 0.5) J.relacher(s); } else if (a.t === 'virage' || a.t === 'tenirV') { const T = J.ici(s); if (!s.tenu) J.presser(s, 0); s.doigt = J.lire(T, T.tr, s.d + 1) / REG.doigt; } else if (/alt|poser|lacher|entrer|sortir|jeter|passer/.test(a.t)) { const f0 = /alt|poser|lacher/.test(a.t) ? 0 : REG.fenO; if (a.libre || a.t === 'poser') { if (s.c > 0.05 && -a.dans > 0.02 && !att) { J.presser(s, a.cote || 0); if (a.t !== 'poser') J.relacher(s); } } else if (vu < 0 && J.estVert(s, a.dans, f0)) { const f = (f0 || REG.fen) * s.D; vu = s.t + alea() * (f + Math.max(REG.vu, f * 0.35)); } if (vu >= 0 && s.t >= vu && !att) { if (J.estVert(s, a.dans, f0)) att = { t: s.t + lat, a, v: s.verts, g: s.gestesN }; vu = 1e9; } }
          if (att && s.t >= att.t) { const a1 = att.a; att = null; const v = s.verts, n0 = s.gestesN; if (/lacher|sortir/.test(a1.t)) J.relacher(s); else { J.presser(s, a1.cote || 0); if (a1.t !== 'entrer') J.relacher(s); } if (s.gestesN > n0) { tot++; if (s.verts > v) ok++; else mal[a1.t] = (mal[a1.t] || 0) + 1; } } s.evt.length = 0; J.pas(s, 1 / 120); } } console.log('retard ' + Math.round(lat * 1000) + ' ms : ' + (100 * ok / tot).toFixed(1) + ' % des gestes faits dans le vert comptent vert (' + tot + ' gestes)', JSON.stringify(mal)); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 200); ['martèle au hasard', 'cadence fixe', 'appuis d\'une demi-seconde', 'doigt tenu sans bouger', 'ne touche à rien', 'gauche, droite toutes les 0,2 s', 'toutes les 0,56 s', 'toutes les 0,76 s', 'toutes les secondes'].forEach((nom, m) => { let r = 0, mx = 0, tot = 0, t = 0; for (let i = 0; i < K; i++) { const s = triche(m, 0, 77 + i * 13), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; t += s.t; } console.log(nom.padEnd(32), 'niveau 1 réussi :', (100 * r / K).toFixed(0) + ' %', '| score moyen', Math.round(tot / K), '| maximum', mx, '| durée', Math.round(t / K) + ' s'); });
} else if (MODE === 'bloque') {
  const K = +(process.argv[3] || 600); let pire = 0, fige = 0, long = 0; for (let i = 0; i < K; i++) { const s = J.creer(i % 20, 5 + i * 7); let av = '', im = 0; while (!s.fini && s.t < 400) { if (s.phase === 'fiche') { s.tp = 1; J.presser(s); } if (alea() < 0.05) { s.doigt = alea() * 3 - 1.5; J.presser(s, alea() < 0.5 ? 1 : 0); } if (alea() < 0.04) J.relacher(s); J.viser(s, gauss() * 2, gauss() * 2); J.pas(s, 1 / 60); s.evt.length = 0; const c = s.phase === 'feux' ? 'f' + im : s.phase === 'ski' ? s.L + ':' + Math.round(s.d * 20) + ':' + Math.round(s.pen * 20) : 'x' + s.t; if (c === av) im += 1 / 60; else im = 0, av = c; pire = Math.max(pire, im); } if (s.t >= 400) fige++; long = Math.max(long, s.t); if (![s.x, s.v, s.pouls, s.d, J.score(s), J.enVue(s)].every(Number.isFinite)) fige++; } console.log(K + ' courses au hasard : ' + fige + ' figées, plus longue immobilité sur la piste ' + pire.toFixed(2) + ' s (une chute), plus longue course ' + Math.round(long) + ' s'); process.exit(fige || pire > 2 ? 1 : 0);
} else {
  const K = +(MODE || 100);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0; const med = [0, 0, 0, 0];
    for (let i = 0; i < K; i++) { const f = forme(); let elan = false; for (let n = 0; n < (nom === "expert" || nom === "adroit" ? 13 : 20); n++) { if (n < 16) att[n]++; const s = course(PROFILS[nom], n, 0, f * (0.9 + alea() * 0.2), elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; const b = J.score(s) / (1 + n / 2); r.sc += b; med[b >= 2450 ? 3 : b >= 2000 ? 2 : b >= 1500 ? 1 : 0]++; elan = b >= 2000; } }
    console.log(nom.padEnd(10), 'courses réussies :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           étoiles des niveaux réussis, une à quatre :', med.map(x => (100 * x / Math.max(1, niv)).toFixed(1) + ' %').join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
