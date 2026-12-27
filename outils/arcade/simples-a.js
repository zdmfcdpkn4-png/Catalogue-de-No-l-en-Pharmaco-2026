const { ouvrir, des } = require('./simples-outils.js');
// Le vert est celui que l'écran dessine : athlétisme et badminton y visent entre 0,55 et 0,8 de la demi-zone. HORS=1 : l'ancien écart, réussi pour le jeu mais hors du vert dessiné.
const HORS = process.env.HORS === '1';
module.exports = {
  // Attend le cercle vert (le vert de l'arc est un moment, le souffle calme, pas une place sur la cible) et plante au milieu de l'orange, d'un côté ou de l'autre du cœur, arc tendu à fond, sans flèche spéciale ; le raté passe à côté de la cible.
  arc: () => { const o = ouvrir('arc', /^if \(require/, '{ J, partie, PROFILS, semer: x => { g = x; } }'), J = o.J, ideal = J.ideal, lache = J.relache; let E = [], d;
    const ecart = k => E[k] = E[k] || (() => { const q = d() < o.rate ? 1.6 : 0.4 + 0.06 * d(), a = 6.2832 * d(); return [q * Math.cos(a), q * Math.sin(a)]; })();
    J.choisir = () => false; J.relache = s => { if (s.phase === 'arme') lache(s); }; J.ideal = (s, c, dt) => { const q = ideal(s, c, dt), e = dt ? [0, 0] : ecart(s.k); return [q[0] + e[0] * c.R / c.z, q[1] + e[1] * c.R / c.z]; };
    const P = { ...o.PROFILS.sansfaute, loin: 0.5, vif: 0.55, regard: 0.5, main: 0.4 };
    return (rate, n, i, graine) => { o.rate = rate; E = []; d = des(7 + i * 7919); o.semer(11 + i * 104729); let c = 0, v = 0, k = 0; const s = o.partie(P, n, graine, 1, s => { for (const [e, r] of s.evt) if (e === 'touche' || e === 'rate' || e === 'perime' || e === 'tard') { k++; c += r.zone === 0; v += r.zone === 0 || r.zone === 1; } });
      return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: k }; }; },
  // Le pilote du jeu, à qui l'on dicte l'écart de chaque geste : dans le vert dessiné, décentré, une fois avant, une fois après ; l'appel toujours avant la ligne, barre prudente, départ ordinaire. Raté : appui bien trop tard, levé hors du vert, planche manquée.
  // La course se joue à part : le vert du bouton y est la tolérance du niveau (p.tol, en parts de l'intervalle). Les demi-zones de l'écran, ailleurs : 0,3 fenêtre pour un instant, 4,2 degrés à la longueur, 0,095 à la charge, 0,075 au pli, 0,18 rad au suivi. Le cœur compté est le premier quart.
  athletisme: () => { const { J } = ouvrir('athletisme', /^if \(ARG/, '{ J }'); return (rate, n, i, graine) => {
    const d = des(7 + i * 7919), s = J.creer(n, graine + i * 91, {}); let cle = '', k = 0, u = [0, 0], fuite = 0, sg = 1, c = 0, v = 0, g = 0, pied = '', quand = 0;
    const joue = J.pilote({ tps: 1e-6, reac: 0.28, angle: 1, suivi: 1, pli: 1, lent: 1.4, risque: 0, retard: HORS ? 0.14 : 0 }, () => { const x = k++ < 4 ? u[0] : k === 5 ? 3 : k < 10 ? u[1] : fuite; return 0.5 + x / 6.928; });
    while (!s.fini && s.t < 600) { const a = s.a, T = s.m.type, q = s.phase + s.k + '.' + s.m.essais.length + (s.phase === 'essai' ? a.ph + (a.ph === 'course' ? a.bout : a.k || 0) + '/' + (a.leg || 0) + '/' + a.i : ''), p = a && s.phase === 'essai' ? a.ph : '', nq = a ? a.qs.length : 0, foule = p === 'course' && !a.bout;
      if (foule) { const c1 = q + a.k; if (c1 !== pied) { pied = c1; sg = -sg; quand = a.der + a.per * (1 + (d() < rate ? 1.7 : (0.55 + 0.25 * d()) * sg) * s.p.tol); } if (s.t >= quand) { quand = 1e9; const x = a.cote < 0 ? J.BTN.g : J.BTN.d; J.presser(s, x, J.BTN.y, 1); J.lacher(s, x, J.BTN.y, 1); } }
      else { k = 9; u = [0, 0]; if (q !== cle) { cle = q; k = 0; if (p) { const bad = d() < rate, w = a.w, bout = p === 'course'; sg = -sg; const r = 0.55 + 0.25 * d(), [K, KA, KC, KP, KV, KS] = HORS ? [0.42, 0.145, 0.128, 0.26, 0.65, 0.012 * w / 0.16] : [0.3, 0.0857, 0.076, 0.075, 0.4, 0.0164].map(x => x * r); let e = (bad ? 1.35 : K * sg) * w, e2 = 0;
        if (p === 'tir') e = bad ? 0.95 : 0.34; else if (bout) e = (bad ? -1.35 : -K) * w; else if (p === 'appel') e = bad ? 0.45 : KA * sg; else if (p === 'charge') e = bad ? 0.42 : KC * sg; else if (p === 'plie') e2 = bad ? -0.6 : -KP; else if (p === 'glisse') { e -= 0.033; e2 = (bad ? 1.3 : K * sg) * 26 * w / 0.18; }
        fuite = T === 'disque' ? -(bad ? 0.055 : KS) - 0.45 * s.cal : (bad ? 2 : KV) * sg * w / 0.15; u = [e * 1e6, e2]; } } joue(s); }
      J.un(s, J.PAS); s.evt.length = 0;
      // Où est tombé chaque geste, en parts de la demi-zone verte de l'écran, relu dans l'état du jeu ; départ et ligne du javelot n'ont pas de milieu.
      if (a) a.qs.slice(nq).forEach((q, j) => { const w = 0.3 * a.w, u = q < 0.4 ? 9 : foule ? Math.abs(s.sens.e) / (s.p.tol * a.per) : p === 'tir' || p === 'vise' && j ? 0.99 : Math.abs(p === 'plie' ? (a.pli - a.cible) / 0.075 : p === 'vise' ? (a.th - a.but) / (4.4 * a.w / 0.15) : T === 'disque' && !j ? a.ecart / 0.18 : T === 'poids' && j ? (a.th - 42) / (w * 26 / 0.18) : s.sens.e / (p === 'appel' ? 0.042 : p === 'charge' ? 0.0475 : w)); g++; v += HORS || foule ? q === 1 || HORS && q >= 0.4 : u <= 1; c += HORS ? q === 1 : u < 0.25; }); }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: g }; }; },
  // Le rameur de l'étalon, chaque prise et chaque sortie dans le vert, à 0,6 du cran blanc (jamais « Pile ! »), en avance ou en retard ; départ ordinaire, cadence jamais touchée. Un coup raté : une des deux moitiés franchement hors du vert.
  // Ici le jeu nomme « parfait » le coup dont les deux moitiés sont dans le vert : c'est un vert ; le cœur, c'est son « Pile ! » (s.pile au-dessus de 0,7).
  aviron: () => { const o = require('./aviron-etalon.js'), J = PharmacoArcadeNiveaux.aviron._coeur, R = J.REG; return (rate, n, i) => {
    const d = des(7 + i * 7919), s = J.creer(n); let c = 0, v = 0, g = 0, sg = 1, mal = 0; o.semer(11 + i * 104729);
    const P = { ...o.PARFAIT, gere: 0, reac: 0.48, vert: 1e-9, get retard() { const l = s.tire; if (!l) mal = d() < rate ? 1 + (d() < 0.5) : 0; sg = -sg; if (mal === (l ? 1 : 2)) return l ? sg * 1.2 * R.bon * s.D : sg * (R.bonP * s.D * 1.2 + (sg < 0 ? 0.12 : 0)); return sg * (0.55 + 0.1 * d()) * (l ? R.fen : R.fenP) * s.D; } };
    const joue = o.rameur(P, s, 1); while (!s.fini && s.t < 400) { const l = s.tire; joue(); J.unPas(s); if (l && !s.tire && !s.fini && s.coups > 1) g++; for (const e of s.evt) if (e.t === 'parfait') { v++; c += s.pile > 0.7; } s.evt.length = 0; }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: g }; }; },
  // Court juste, vise comme le moyen et lève dans le vert de la jauge (demi-zone 0,05 x fen), décentré, avant ou après l'instant ; pas de feinte. Le tendu dicté se lève plus tard, comme la consigne le veut. Raté : volant laissé, ou levé bien trop tard, une fois sur deux.
  // Le jeu dit « pile » dans tout ce vert ; le cœur compté est son premier quart. Une frappe en plongeon peut rester dans le vert et être molle.
  badminton: () => { const E = require('./badminton-etalon.js'), C = E.C, un = C.unPas; let N, S; C.unPas = s => { S = s; un(s); for (const e of s.evt) if (e.nom === 'frappe') { const u = Math.abs((s.v || s.files[s.files.length - 1]).e) / (C.REG.pile * s.T.fen), dicte = s.ordre && s.ordre.type === 'tendu'; N.g++; N.c += HORS ? e.q > 1 : !dicte && u < 0.25; N.v += HORS || dicte ? e.q > 0 : u <= 1; } else if (e.nom === 'sol' && e.z < 0 && s.pr && s.pr.dedans) N.g++; };
    return (rate, n, i, graine) => { const d = des(7 + i * 7919), T = C.tour(n); let sg = 1, mal = 0; N = { c: 0, v: 0, g: 0 };
      const tard = x => { let t = 0; for (let e = 0; e < x; t += 0.002) e += 0.002 * (1 + (T.ral - 1) * Math.exp(-e * e / 0.0225)); return t; };
      const p = { ...E.PROFILS.moyen, mou: 0, st: 0, vise: 0, feinte: 0, ordre: 0, dir: 0, get rate() { mal = d() < rate ? 1 + (d() < 0.5) : 0; return +(mal === 1); }, get biais() { const e = (HORS ? 0.085 : C.REG.pile * (0.55 + 0.25 * d())) * T.fen; sg = -sg; if (!mal && S.ordre && S.ordre.type === 'tendu') return 0; return mal ? tard(0.187 * T.fen) : sg > 0 ? tard(e) : -2 * e / (T.ral + 1); } };
      const r = E.equite.jouer(p, n, graine, 91 + i * 104729 + n); return { ...r, coeur: N.c, verts: N.v, gestes: N.g }; }; },
  // Lève au milieu du vert, entre le « pile » et le bord, avant ou après le sommet, et vise de même, à gauche ou à droite ; planche bleue et hauteur quand on les demande, pas de claquette. Raté : lever au-delà de l'orange.
  // Le jeu retire au joueur son retard habituel (une médiane) : l'écart voulu en tient compte, sans quoi une alternance avant, après serait décalée.
  basket: () => { const E = require('./basket-etalon.js'), J = E.J, R = J.REG, un = J.unPas, presser = J.presser, viser = J.viser; let S, N, sg = 1;
    J.presser = (s, a) => { S = s; return presser(s, a); }; J.unPas = s => { un(s); for (const e of s.evts) if (e.k === 'lance') { N.g++; N.v += e.b.juste; N.c += e.b.pile; } };
    J.viser = (s, x, y) => { if (s.g && !s.g.dunk) { const q = Math.sign(x) * Math.max(0, Math.abs(x) - R.mort) + sg * (R.coeur + s.p.va) / 2 / R.gain; x = Math.sign(q) * (Math.abs(q) + R.mort); } viser(s, x, y); };
    return (rate, n, i, graine) => { const d = des(7 + i * 7919); N = { c: 0, v: 0, g: 0 };
      const P = { ...E.PROFILS.moyen, sig: 0, px: 0, oubli: 0, ant: 0, lit: 1, claque: 0, get biais() { const p = S.p; sg = d() < 0.5 ? -1 : 1; return J.recentrer(S) + sg * (d() < rate ? 1.2 * p.go : (Math.min(p.gv * R.pile[0], R.pile[1]) + p.gv) / 2); } };
      const r = E.equite.jouer(P, n, graine, 91 + i * 104729 + n, 1); return { ...r, coeur: N.c, verts: N.v, gestes: N.g }; }; },
  // Skie comme le moyen (allure, descentes), à cadence tenue mais pas au métronome, loin du milieu de la trace en virage ; tire à 0,68 rayon du centre, dans l'ordre et au calme quand on le demande, sans guetter l'or.
  // Raté : balle à côté, poussée à contretemps, ou ligne quittée en virage. Le compte porte sur les tirs (cœur : « Plein centre ») : une poussée n'a pas de zone verte, et changer d'allure n'y est pas une faute.
  biathlon: () => { const o = ouvrir('biathlon', /^\/\/ Ceux qui martèlent/, '{ J, course, PROFILS, semer: x => { g = x; } }'), J = o.J, lache = J.relacher, pas = J.pas, BX = [-40, -20, 0, 20, 40]; let S, d, rate, tirs;
    J.pas = (s, dt) => { S = s; pas(s, dt); };
    J.relacher = s => { const q = s.st; if (s.phase === 'tir' && q.apnee && q.ta >= J.REG.tenir && !(q.arme > 0) && !q.vol && !q.clos) { tirs++; const L = [0, 1, 2, 3, 4].filter(i => !q.res[i]), i = q.ordre && q.suivi ? J.suivant(q) : L.sort((a, b) => Math.abs(q.R.x + q.vent - BX[a]) - Math.abs(q.R.x + q.vent - BX[b]))[0], a = 6.2832 * d(), mal = d() < rate, e = mal ? 1.4 * q.r + 0.5 : 0.68 * q.r; q.R.x = BX[i] - q.vent + (mal ? 0 : e * Math.cos(a)); q.R.y = mal ? (a < 3.14 ? e : -e) : e * Math.sin(a); if (mal) q.vert = null; } lache(s); };
    return (r, n, i) => { rate = r; d = des(7 + i * 7919); tirs = 0; o.semer(11 + i * 104729);
      const P = { ...o.PROFILS.moyen, geste: 0, biais: -0.068, oublie: r, cap: 0.35, vise: 0, attend: 1, get idee() { return S.st && S.st.idee === 'or' ? 0 : 1; } };
      const s = o.course(P, n, 0, 1); return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: s.mouches, verts: s.stats.bouchons, gestes: tirs }; }; },
  // Jeu continu : la main du moyen, sans tremblement, toujours sous le comprimé ; il renvoie sans viser, sans courir après les gélules ; les pastilles, seulement quand l'atelier les demande. Raté : un renvoi laissé filer.
  // Ici, pas de zone « pile » : le vert est un renvoi, le cœur une alvéole d'or percée en ligne droite (jamais cherchée, parfois due au hasard).
  blisters: () => { const { niveau, E, semer } = ouvrir('blisters', /^if \(require/, '{ niveau, E: { PROFILS }, semer: x => { tire = J.mulberry(x); } }'), J = require('../../arcade/jeux/blisters.js'), un = J.unPas; let N, S; J.unPas = s => { S = s; un(s); for (const e of s.evts) if (e.k === 'perdu' || e.k === 'tombe' || e.k === 'offert') N.p++; };
    return (rate, n, i, graine) => { const d = des(7 + i * 7919), g = J.plan(n).genre; let vu = -1, fuite = 0; N = { p: 0 }; S = { renvois: 0 };
      const P = { ...E.PROFILS.moyen, sig: 0, base: 0, ecart: 0, soin: 0, tri: +(g === 'ranger' || g === 'machine') };
      const E1 = new Proxy({}, { get: (_, k) => { if (k === 'length') return rate ? 1e9 : 0; if (vu !== N.p) { vu = N.p; fuite = S.renvois; while (d() >= rate) fuite++; } return fuite; } });
      semer(91 + i * 104729 + n); const r = niveau(n, P, 0, { t: 0, souffles: 0, figees: 0 }, null, graine, E1); return { score: r.score, reussi: r.reussi, t: r.t, coeur: S.st.visees, verts: S.renvois, gestes: S.renvois + N.p }; }; },
  // Pousse à 0,08 s du temps (« Bien », jamais « Parfait »), puis tient sa ligne à 38 cm de la ligne dorée, d'un côté puis de l'autre : le virage est doré, ce que l'objectif demande, sans être au milieu. Raté : temps manqué, ou virage pris à 1,3 m de la ligne.
  // Comptés : les poussées et les virages ; vert, la poussée « Bien » et le virage doré ; cœur, la poussée parfaite. (Le jeu fait monter le multiplicateur à chaque virage doré : il n'y a pas de cran au-dessus.)
  bobsleigh: () => { delete require.cache[require.resolve('../../arcade/socle.js')]; const { J } = require('./bobsleigh-etalon.js'); // le vrai socle, qu'un autre étalon a pu remplacer
    return (rate, n, i, graine) => {
    const d = des(7 + i * 7919), s = J.creer(n, graine); let c = 0, v = 0, g = 0, sg = d() < 0.5 ? 1 : -1, ib = -1, quand = 0, P, X, iv = 0; const mal = () => d() < rate; J.partir(s);
    while (!s.fini && s.t < 400) {
      if (P !== s.P) { P = s.P; ib = -1; iv = 0; X = Float64Array.from(P.or); let a = 0; for (const w of [...P.vir, { b: P.m }]) { sg = -sg; const e = sg * (mal() ? 1.3 : 0.38), b = Math.min(P.m, Math.ceil(w.b) + 6); for (let k = a; k < b; k++) X[k] += e * Math.min(1, (k - a + 1) / 12, (b - k) / 12); a = b; } }
      const b = s.bt[s.ib]; if (s.phase === 'pousse' && b) { if (ib !== s.ib) { ib = s.ib; sg = -sg; quand = b.t + sg * (mal() ? 0.23 : 0.08) + s.cal; } if (s.tp >= quand) J.appuyer(s, 0); }
      if (s.phase === 'glisse') { s.cmd = J.piloter(P, s, X, s.guide.av); if (s.tampon === 0 && (P.L - s.d) / s.v < 0.11) J.appuyer(s, 0); }
      J.pas(s, 1 / 120); if (s.iv > iv) { iv = s.iv; g++; } for (const [e] of s.evt) { if (e === 'parfait' || e === 'bon' || e === 'mou') g++; c += e === 'parfait'; v += e === 'parfait' || e === 'bon' || e === 'dore'; } s.evt.length = 0;
    }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: g }; }; },
  // Vise comme le moyen, arrête chaque curseur 0,03 à 0,1 s trop tôt ou trop tard, sans effet, et laisse passer les obstacles : il couche au moins la moitié des flacons debout, sans strike d'entrée. Raté : la boule part dans la rigole.
  // Pas de zone verte ici : le vert est un lancer qui couche la moitié au moins de ce qui reste ; le cœur, un strike.
  bowling: () => { const { J, preparer, rouler, semer } = ouvrir('bowling', /^if \(require/, '{ J, preparer, rouler, semer: x => { g = x; } }'); return (rate, n, i) => {
    const d = des(7 + i * 7919), p = J.plan(n), F = [], w = 2.5 * p.vif, wa = 3.6 * p.vif; let h = 0, score = 0, vise = 0, t = 1, c = 0, v = 0, g = 0; semer(11 + i * 104729);
    const ecart = () => (d() < 0.5 ? -1 : 1) * (0.03 + 0.07 * d());
    for (let m = 0; m < 10 && vise < p.temps; m++) { const f = F[m] = []; let q = Array(10).fill(true); while (!J.mancheFinie(f, m)) {
      if (J.lotNeuf(f)) q = Array(10).fill(true); const reste = q.filter(Boolean).length, mal = d() < rate, b = d() < 0.5 ? -1 : 1, z = 0.6 + 3.14 / w * d(); let s, a, e;
      for (let k = 0; k < 40; k++) { if (!(k % 5)) e = preparer(p, m, q, 0.5); const att = 0.6 + (Math.floor(k / 8) + d()) * 3.14 / wa; a = z + att;
        s = mal ? rouler(p, m, q, 180 + b * 95, b * p.ampA * 0.7, 0, h + a) : rouler(p, m, q, 180 + Math.sin(Math.asin((e.x - 180) / p.ampX) + w * ecart()) * p.ampX, Math.sin(Math.asin(e.a) + wa * ecart()) * p.ampA, 0, h + a);
        const nb = J.tombes(s); if (mal || nb >= reste / 2 && nb < 10) break; }
      vise += a; if (vise > p.temps) break; h = s.ts; t += a + s.t; const nb = J.tombes(s); f.push(nb); g++; v += nb >= reste / 2; c += nb === 10; score = J.scorer(p, score, J.total(F), nb); s.quilles.forEach((x, j) => { if (x.la && x.tombee) q[j] = false; }); } }
    return { score, reussi: J.total(F) >= p.but, t, coeur: c, verts: v, gestes: g, pts: J.total(F) }; }; },
  // Lit juste, esquive un tiers de seconde avant le coup (« Esquivé », ni « Pile ! » ni trop tôt), lève la garde assez tôt, enchaîne au tempo du moyen. Raté : parade trop tardive (le coup porte), mauvais bouton, ou, quand il n'y a qu'un bouton, appui oublié.
  boxe: () => { const { J, pilote, manche, PROFILS, semer } = ouvrir('boxe', /^if \(a1 ===/, '{ J, pilote, manche, PROFILS, semer: x => { g = x; } }'), creer = J.creer, pas = J.pas; let S, N;
    J.creer = (...a) => S = creer(...a); J.pas = (s, dt) => { pas(s, dt); for (const [e, x] of s.evt) if (e === 'gain') { if (!x.fort) { N.g++; N.v++; N.c += x.raison === 'Pile !' || x.raison === 'Parade nette'; } } else if (/^(recu|faux|referme|trompe|toc)$/.test(e)) N.g++; };
    return (rate, n, i) => { const d = des(7 + i * 7919), mal = () => d() < rate; semer(77 + i * 104729); N = { c: 0, v: 0, g: 0 };
      const P = { ...PROFILS.moyen, bruit: 0, lit: 1, feinte: 1, trop: 0, tenue: 0, get avance() { return mal() ? -0.25 : S.a.att.q === 'r' ? 0.5 : 0.32; }, get sur() { return S.L.boutons > 1 && mal() ? 0 : 1; } };
      const s = manche(n, pilote(P, 1, { fautes: { includes: () => S.L.boutons < 2 && mal() } }), {}); return { score: s.score, reussi: s.reussi, t: s.t, coeur: N.c, verts: N.v, gestes: N.g }; }; },
  // Pose chaque lot sans faire de trou tant qu'une telle place existe, au rythme du moyen ; il ne prépare ni puits, ni cascade, ni commande, laisse les départs de trois rayons et plus, et ne se sert pas de la réserve. Raté : lot posé sur un trou.
  // Vert : un lot posé sans trou, sans verre cassé et sans débordement ; cœur : trois rayons d'un coup, ou une cascade.
  caisses: () => { const { J, niveau, PROFILS, semer } = ouvrir('caisses', /^if \(require/, '{ J, niveau, PROFILS, semer: x => { tire = J.mulberry(x); } }'), coups = J.coups, un = J.unPas, vides = s => { let k = 0; for (let c = 0; c < s.C; c++) for (let r = J.surface(s, c); r < s.R; r++) k += !s.g[r * s.C + c]; return k; }; let N, mal, trous = 0;
    J.unPas = s => { un(s); let p = 0, f = 0, c = 0; for (const e of s.evts) { if (e.k === 'pose') p = 1; if (/^(casse|deborde)$/.test(e.k)) f = 1; if (e.k === 'rayon' && (e.v.n > 2 || e.v.k)) c = 1; } const v = p ? vides(s) : 0; N.g += p; N.v += p && !f && v <= trous; N.c += c; if (s.phase === 'jeu') trous = vides(s); };
    J.coups = (s, l) => { const L = coups(s, l); if (mal) return L; const B = L.filter(e => !e.trous && !e.casse && !e.deborde), C = B.filter(e => e.rayons < 3); return C.length ? C : B.length ? B : L; };
    return (rate, n, i, graine) => { const d = des(7 + i * 7919); N = { v: 0, g: 0, c: 0 }; mal = false; trous = 0; semer(91 + i * 104729 + n);
      const r = niveau(n, { ...PROFILS.moyen, flou: 0, rate: 0, regle: 1, vise: 0, reserve: 0 }, null, undefined, graine, { includes: () => mal = d() < rate }); return { score: r.score, reussi: r.reussi, t: r.t, coeur: N.c, verts: N.v, gestes: N.g }; }; },
};
