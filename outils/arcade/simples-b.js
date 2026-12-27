const { ouvrir, des } = require('./simples-outils.js');
// avec : remplace des fonctions du cœur (vues par le pilote seulement), joue, puis les remet. rater : un tirage par geste, retenu sous sa clé. publier : range le cœur là où le banc cherche les tirages figés.
const avec = (J, W, f) => { const A = {}; for (const k in W) { A[k] = J[k]; J[k] = W[k]; } try { return f(); } finally { Object.assign(J, A); } };
const rater = (d, r) => { const M = new Map(); return k => { if (!M.has(k)) M.set(k, d() < r); return M.get(k); }; }, signe = d => d() < .5 ? -1 : 1;
const publier = (jeu, J) => { const N = globalThis.PharmacoArcadeNiveaux; if (!N[jeu]) N[jeu] = { _coeur: J }; };
// Duel et escrime : même pilote, mêmes ratés. Défense ratée : aucune réponse au coup. Attaque ratée : l'autre bouton ; s'il n'y en a qu'un, la mauvaise croix, ou l'appui oublié.
const NET = { bruit: 0, lit: 1, sur: 1, feinte: 1, trop: 0, tenue: 0 };
const lame = (J, est, arme, compter, W, f) => {
  const { croix, appui, pas } = J, cle = s => [s.manche, s.rep, s.i, s.a.suite.length, s.a.k, s.a.milieu, s.a.reprise, s.a.etat === 'ouvert'].join('/'), geste = s => J.lire[(s.a.combo || s.a.choix[0]).g[s.a.k]];
  return avec(J, Object.assign({
    croix(s, d) { if (d >= 0 && arme.includes(s.a.etat) && est(cle(s))) return; croix(s, d >= 0 && s.a.etat === 'ouvert' && d === geste(s).d && est(cle(s)) ? s.L.boutons > 1 ? d : 3 : d); },
    appui(s, b) { if (s.a.etat !== 'ouvert' && !arme.includes(s.a.etat) || !est(cle(s))) return appui(s, b); if (s.a.etat === 'ouvert') { if (s.L.boutons > 1) appui(s, b > 1 ? 0 : 1 - b); else if (geste(s).d !== undefined) appui(s, b); } },
    pas(s, dt) { pas(s, dt); s.evt.forEach(compter); },
  }, W), f);
};
module.exports = {
  // Chaque virage en dérapage, relâché dans le vert avant le trait (« Bonne dose », vers 0,78), sans tapis (raccourci facultatif) ; il évite ce qu'il voit. Raté, tiré virage par virage : le guidon lâché en plein virage (l'erreur de l'étalon, en plus long), ou la dose gardée jusqu'au surdosage.
  // Réaction de l'adroit et non du moyen : le conseil n'anticipe pas son propre retard, et le moyen, même sans erreur de main, frotterait deux murs par course.
  // Livraison fragile (niveau 5, sans dérapage) : il freine avant les virages et les bosses.
  chariots: () => { const o = ouvrir('chariots', /^if \(require\.main/, '{ J, course, P: PROFILS.moyen, seme: x => { g = x; } }'), J = o.J, p = Object.assign({}, o.P, { rea: .07, ret: .05, sd: 0, oubli: 0, der: 1, dose: 0, aveugle: 0, audace: 0 }); return (rate, n, i, graine) => {
    const d = des(11 + i * 7919), conseil = J.conseil; let mal = 0, vir = null, t0 = 9e9, c = 0, v = 0, k = 0; o.seme(101 + i * 7919);
    const s = avec(J, { conseil(s, q) { const V = s.T.vir.find(q => s.j.z < q.z1), f = s.m.frein; if (V !== vir) { vir = V; t0 = 9e9; mal = d() < rate ? 1 + (!f && d() < .5) : 0; } if (mal === 1 && V && s.j.z > V.z0 + 5) { t0 = Math.min(t0, s.t); if (s.t < t0 + .7) return { dir: 0, der: false }; }
      const r = conseil(s, Object.assign({}, q, { audace: false, derape: mal !== 1, aveugle: false, dose: f ? 1 : .7 })); if (mal === 2 && s.j.der) r.der = true; return r; } },
      () => o.course(p, n, graine, 1, {}, { log: s => { for (const e of s.evt) { if (e.k === 'elan' && e.cle === 'parfait') c++; else if (e.k === 'elan' && e.cle === 'bon' || e.k === 'style' && e.cle === 'doux') v++; else if (['sous', 'surdose', 'choc', 'cone', 'poche'].includes(e.k)) k++; } } }));
    return { score: J.score(s), reussi: !!s.reussi, t: s.tt, coeur: c, verts: v, gestes: c + v + k };
  }; },
  // coupe : pas de joueur, ce n'est pas une borne (arcade/coupe.js enchaîne cinq bornes ; son étalon ne vérifie que le classement).
  // Pierre visée entre 0,45 et 0,8 m du centre (anneau à 3 marques), force dans la bonne zone sans être pile (un peu court, le balai fait le reste), jamais le coup spécial ; devant deux gardes, il passe à l'extérieur (le pilote de l'étalon n'en regarde qu'une). Raté : tirée bien trop fort, ou à côté d'un mètre s'il fallait sortir une pierre.
  curling: () => { const o = ouvrir('curling', /^if \(isMainThread && require/, '{ J: C, jouer, P: JOUEURS.moyen }'), J = o.J, p = Object.assign({}, o.P, { doigt: 0, juge: 0, soin: 1, crochet: false }); publier('curling', J); return (rate, n, i, graine) => {
    const d = des(13 + i * 7919), { resoudre, choisir, avancer } = J; let c = 0, v = 0, k = 0, pile = false;
    const placer = (s, q) => { const mal = d() < rate; if (q.sortie) return Object.assign({}, q, mal ? { xv: q.xv + signe(d), rate: 1 } : { v: J.vDe(J.UC + .06 * signe(d)) }); if (mal) return Object.assign({}, q, { v: J.vDe(.7), rate: 1 }); if (Math.hypot(q.x, q.y - J.T) > .55) return q; const x = q.x || .45 * (s.p.genre === 'garde' ? Math.sign(s.x0 - s.P[0].x) || 1 : signe(d)), y = J.T - .3; return Object.assign({}, q, resoudre(s, x, y, 0), { x, y, v: J.vPour((J.T - .4) * s.p.mu) }); };
    const s = avec(J, { armer: () => {}, choisir: (s, ...a) => placer(s, choisir(s, ...a)), resoudre: (s, x, y, e, w) => placer(s, Object.assign(resoudre(s, x, y, e, w), { x, y })),
      avancer(s, dt) { avancer(s, dt); if (s.p.genre === 'garde' && s.phase === 'vise') s.P.sort((a, b) => (b.x - a.x) * Math.sign(s.x0)); for (const e of s.ev) { if (e.t === 'part') pile = false; if (e.t === 'pile') pile = true; if (e.t === 'mot' && e.x !== undefined) { k++; if (e.k !== 'rate') { if (s.q.pile || J.anneau(s.q) === 5) c++; else v++; } } } } }, () => o.jouer(n, graine, p, {}, false, 1 + i * 37));
    return { score: s.score, reussi: s.ok, t: s.t, coeur: c, verts: v, gestes: k };
  }; },
  // Il esquive, saute ou pare dès le milieu de l'anneau (ni « Pile ! » ni « Trop tôt »), puis suit l'enchaînement affiché, au rythme du moyen. Ratés : voir lame.
  duel: () => { const o = ouvrir('duel', /^const \[, , a1/, '{ J, manche, pilote, P: PROFILS.moyen, seme: x => { g = x; } }'), p = Object.assign({}, o.P, NET, { avance: .38 }); return (rate, n, i) => {
    let c = 0, v = 0, k = 0; o.seme(17 + i * 7919); const J = o.J, compter = e => { if (e.e === 'points' && !e.fort) { if (e.mot === 'Pile !') c++; else v++; } else if (['touche', 'faux', 'lu', 'trompe', 'loin', 'referme'].includes(e.e) && !(e.e === 'touche' && !e.b.joueur)) k++; };
    const s = lame(J, rater(des(19 + i * 7919), rate), ['signe', 'vole', 'feinte'], compter, {}, () => o.manche(n, o.pilote(p, 1), {}));
    return { score: s.score, reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: c + v + k };
  }; },
  // Il lâche la jauge dans le vert, à mi-chemin entre le doré et le bord, un coup tôt, un coup tard ; il prend la voie conseillée, sans gélule d'or ni saut inutile, et se repose sur les vires. Raté : lâché hors du vert, trop tôt ou trop tard.
  escalade: () => { const o = ouvrir('escalade', /^if \(require\.main/, '{ J, partie, P: PROFILS.moyen, seme: x => { g = x; } }'), J = o.J, p = Object.assign({}, o.P, { sig: 0, voit: 1, ang: 0, lon: 0, lire: 0, or: 0, attend: 1, oubli: 0, bal: 1, saute: 0 }); return (rate, n, i, graine) => {
    const d = des(23 + i * 7919), { zone, angle, elanBal } = J, E = new WeakMap(); o.seme(29 + i * 7919);
    const { s } = avec(J, { zone(s, c) { const z = zone(s, c); if (!E.has(c)) E.set(c, [d() < rate, signe(d)]); const D = s.T.jg[0], [mal, g0] = E.get(c), g = mal && z.p + z.v + .08 / D > .97 ? -1 : g0; return Object.assign({}, z, { p: z.p + g * (mal ? z.v + (g < 0 ? J.REG.tampon + .04 : .08) / D : (z.v + z.d) / 2) }); },
      angle: h => { const b = Math.abs(Math.sin(angle(h))); return b > .36 && b < .56 ? 0 : Math.PI / 2; }, elanBal: (s, h) => { const v = elanBal(s, h); return v > .25 && v < J.seuilBal(s) - .04 ? 1 : 0; } }, () => o.partie(p, n, graine));
    return { score: J.score(s), reussi: s.reussi, t: s.tout, coeur: s.purs, verts: s.bons - s.purs, gestes: s.gestes };
  }; },
  // Il rompt ou pare un peu tôt (0,4 s avant le coup, le pile est sous 0,21 s), touche au rythme du moyen, et lâche la fente dans le vert à côté du cœur. Ratés : voir lame.
  escrime: () => { const o = ouvrir('escrime', /^if \(require\.main/, '{ J, manche, pilote, P: PROFILS.moyen, seme: x => { g = x; } }'), J = o.J, p = Object.assign({}, o.P, NET, { avance: .4 }); return (rate, n, i) => {
    let c = 0, v = 0, k = 0; const d = des(31 + i * 7919), zoneDe = J.zoneDe; o.seme(37 + i * 7919); const compter = ([e, q]) => { if (e === 'gain' && !q.fort) { if (/pile|Pile/.test(q.raison)) c++; else v++; } else if (['recu', 'faute', 'toc', 'referme', 'effleure'].includes(e)) k++; };
    const s = lame(J, rater(des(41 + i * 7919), rate), ['arme'], compter, { zoneDe: s => { const z = zoneDe(s), e = signe(d) * .35 * (z[1] - z[0]); return [z[0] + e, z[1] + e]; } }, () => o.manche(n, o.pilote(p, 1), {}));
    return { score: s.score, reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: c + v + k };
  }; },
  // Parcours : deux lots par voyage (jamais trois, le lot groupé au mieux tient lieu de cœur), pas de lot d'or, les dangers vus sont évités. Raté, tiré voyage par voyage (un geste : une livraison) : il ne regarde pas, et un danger le touche en chemin (le choc du jeu).
  etageres: () => { const o = ouvrir('etageres', /^if \(require\.main/, '{ J, Q }'), { J, Q } = o; publier('etageres', J); return (rate, n, i, graine) => {
    const d = des(43 + i * 7919), s = J.creer(J.plan(n), graine, 0), pil = Q.pilote(J, s, Object.assign({}, Q.PROFILS.moyen, { voit: 1, or: 0 }), des(47 + i * 7919)); let choc = null, neuf = true, c = 0, v = 0;
    while (!s.fini) { if (neuf && s.etourdi <= 0) { neuf = false; choc = d() < rate ? s.t + 2 + 2 * d() : 1e9; } if (s.t > choc && s.abri <= 0) { choc = 1e9; J.choc(s, 'bobine'); } pil(); J.unPas(s); for (const e of s.evts) { if (e.k === 'livre') { if (e.nb > 2) c++; else v++; } if (e.k === 'livre' || e.k === 'choc') neuf = true; } s.evts.length = 0; }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: c + v + s.chocs };
  }; },
  // Il relève la bille quand elle roule sur le batteur, sans choisir son tir ni secouer la table. Pas de zone verte ni de cœur ici : gestes, les billes arrivées sur un batteur ; verts, celles qu'il renvoie. Raté : le batteur oublié.
  flipper: () => { const o = ouvrir('flipper', /^if \(require\.main/, '{ J, niveau, dansZone, P: PROFILS.moyen, seme: x => { tire = hasard(x); } }'), J = o.J; publier('flipper', J); return (rate, n, i, graine) => {
    let v = 0, k = 0, mal = false; const d = des(59 + i * 7919), M = new Map(); o.seme(53 + i * 7919); const p = Object.assign({}, o.P, { sig: 0, soin: 0, tilt: 0 }); Object.defineProperty(p, 'oubli', { get: () => mal ? 2 : -1 });
    const r = o.niveau(n, p, 0, { debloques: 0, echappees: 0, t: 0, figees: 0, max: [], rang: [] }, graine, s => { for (const b of s.billes) { const q = M.get(b); const z = s.bat.some(z => o.dansZone(z, b)); if (z && (!q || q.ok || s.t - q.t > .5)) { M.set(b, { t: s.t }); k++; mal = d() < rate; } else if (z) q.t = s.t; else if (q && !q.ok && s.t - q.t < .25 && b.vy < -60 && (s.g || s.d)) { q.ok = 1; v++; } } });
    return { score: r.score, reussi: r.reussi, t: r.joue, coeur: 0, verts: v, gestes: k };
  }; },
  // Portes prises à mi-anneau, hors du plein centre ; doses ouvertes dans le vert, loin du trait ; vagues, valves et pistes de côté, obstacles évités ; ni objet ni passage secret (les pistes jumelles, facultatives, ne comptent pas). Raté : à côté de la porte, sur l'obstacle, dose oubliée, mauvaise branche.
  gelule: () => { const o = ouvrir('gelule', /^if \(MODE ===/, "{ J, partie, P: PROFILS.moyen, seme: x => { g = x; }, poser: f => { const q = place; place = (...a) => f(q, ...a); return () => { place = q; }; } }"), J = o.J, p = Object.assign({}, o.P, { ecart: 0, temps: 0, piege: 0, oubli: 0, courant: 0, bord: 0 }); return (rate, n, i) => {
    const d = des(59 + i * 7919), est = rater(d, rate), A = new Map(), Z = new Map(), { zoneIci, porteur } = J, cle = e => e.G || ('bi'.includes(e.g) ? e.px + '/' + e.py : e), ang = e => { const k = cle(e); if (!A.has(k)) A.set(k, Math.atan2(-e.y || 0, -e.x || 0) + (d() - .5) * 2); return A.get(k); }; o.seme(61 + i * 7919);
    const fin = o.poser((place, s, e, p, E, tm) => { if ('ux'.includes(e.g)) return null; const mal = est(cle(e)); if ('zf'.includes(e.g)) return place(s, e, p, { piege: mal }, tm); if (mal && e.g === 'b') return [e.x, e.y]; if (mal && e.g === 'i') { const q = s.T.R - e.l * .7; return [q * Math.cos(e.th), q * Math.sin(e.th)]; }
      const q = place(s, e, p, E, tm); if (!q) return q; const l = { p: mal ? 1.5 * e.r : .68 * e.r, w: mal ? 1.4 * e.r : .5 * (e.r - .12), v: mal ? 1.4 : .25, a: (mal ? 1.7 : .5) * e.r, m: mal ? 1.2 : .2 }[e.g] || 0, a = ang(e); return [q[0] + l * Math.cos(a), q[1] + l * Math.sin(a)]; });
    let s; try { s = avec(J, { zoneIci(s, x) { const z = zoneIci(s, x); if (!z || !z.ok) return z; if (!Z.has(z)) Z.set(z, Object.create(z, { c: { value: est(z) && !z.rec ? 1e9 : z.c + signe(d) * .65 * (z.b - z.a) / 2 } })); return Z.get(z); }, porteur(e, x) { const q = porteur(e, x), l = est(e) ? 1.6 : .4, a = ang(e); return [q[0] + l * Math.cos(a), q[1] + l * Math.sin(a)]; } }, () => o.partie(p, n, 0, 1)); } finally { fin(); }
    let c = 0, v = 0, k = 0; const G = new Map(); for (const e of s.E) if (e.fait && !e.absent) { if (e.k === 'duo') continue; if ('bi'.includes(e.g)) G.set(cle(e), G.get(cle(e)) || e.touche); else if ('pwvfta'.includes(e.g) || e.g === 'z' && e.ok) { k++; if (e.g === 'z' ? e.q === undefined : !e.ok) continue; if (e.pc || e.q < .3) c++; else v++; } } for (const t of G.values()) { k++; if (!t) v++; }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: k };
  }; },
  // Chaque signe joué dans l'anneau vert (« Bien », qualité vers 0,7), un coup tôt, un coup tard ; figures du moyen ; la liaison, facultative, est laissée. Raté : le geste oublié (à la poutre, la croix laissée pendant l'équilibre).
  gym: () => { const o = ouvrir('gym', /^if \(mode ===/, '{ J, partie, P: PROFILS.moyen, graine }'), J = o.J, p = Object.assign({}, o.P, { sig: 0, oubli: 0, faute: 0 }); return (rate, n, i) => {
    let c = 0, v = 0, k = 0; const d = des(67 + i * 7919), est = rater(d, rate), S = {}, { attendu, pas } = J; o.graine(71 + i * 7919);
    const s = avec(J, { attendu(s) { const a = attendu(s); if (!a) return a; if (a.p.opt || est(a.id.replace('L', ''))) return null; if (a.dans === null) return a; const q = a.p, T = a.lacher, f = q.f * (T ? 1.5 : q.s === '*' ? 1.2 : 1), b = T ? Math.max(q.b, q.s === 'T' ? s.n < 9 ? .38 : .3 : .24) : q.b, bi = T && q.s === 'T' ? 0 : s.biais['hdbg'.includes(a.g) ? 1 : 0]; const x = f + .2 * (b - f), g = S[a.id] = S[a.id] || (a.dans + bi - x < -.02 ? 1 : signe(d)); return Object.assign({}, a, { dans: a.dans + bi + g * x }); },
      pas(s, dt) { const M = s.m, R = M.R; if (s.a === 'poutre' && M.ph === 'marche' && R && R.st[0] && R.st[0].q === null && !est(attendu(s) && attendu(s).id) && R.t < 1.5) { const u = M.phi + .42 * M.om - .27 * Math.sign(M.phi); s.cx = u > .05 ? -1 : u < -.05 ? 1 : 0; } pas(s, dt); } },   // il tangue une seconde avant de se stabiliser : l'équilibre immédiat est pile
      () => o.partie(p, n, 1, { voir: s => { for (const e of s.evt) if (e.k === 'geste' && !e.opt) { k++; if (e.q >= .93) c++; else if (e.q >= .5) v++; } } }));
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: c, verts: v, gestes: k };
  }; },
  // Chaque obstacle franchi à mi-chemin entre le geste parfait et le bord de la tolérance, un coup tôt, un coup tard (toujours tôt sous ce qui pend : tard, c'est la justesse, un risque) ; ni salto, ni tremplin, ni flacon, ni départ canon. Raté : pas de geste, il heurte.
  haies: () => { const o = ouvrir('haies', /^if \(require\.main/, '{ J, course, P: PROFILS.exact }'), J = o.J, p = Object.assign({}, o.P, { canon: 0 }); return (rate, n, i, graine) => {
    const d = des(73 + i * 7919), est = rater(d, rate), E = new Map(), conseil = J.conseil;
    const vise = (s, c) => { const g = signe(d), D = c.o.bas || c.o.grand ? 0 : J.geste(s, c.o, !c.grand).dans - c.dans, bon = e => Math.min(Math.abs(e), D ? Math.abs(e + D) : 9) > .045, m = Math.max(.05, (.034 + c.marge) / 2); return c.o.bas ? m : [g * m, -g * m, g * .8 * c.marge, -g * .8 * c.marge].find(bon) || g * m; };   // un petit obstacle accepte deux sauts : ne tomber au parfait d'aucun
    const s = avec(J, { conseil(s, b) { const c = conseil(s, b); if (!c) return c; if (est(c.o)) return Object.assign({}, c, { dans: 9 }); if (!E.has(c.o)) E.set(c.o, vise(s, c)); return Object.assign({}, c, { dans: c.dans - J.biais(s) - E.get(c.o) }); } }, () => o.course(p, n, graine, 1));
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: s.st.parfaits, verts: s.st.franchis - s.st.parfaits, gestes: s.st.franchis + s.fautes };
  }; },
};
