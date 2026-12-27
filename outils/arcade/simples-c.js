const { ouvrir, des } = require('./simples-outils.js');
// refait : la fonction de l'étalon, dont quelques morceaux (l'erreur de main au hasard) sont remplacés par l'écart voulu ; un morceau introuvable arrête tout.
const refait = (fn, L) => `eval("(" + ${JSON.stringify(L)}.reduce((t, [a, b]) => { if (!t.includes(a)) throw Error("introuvable : " + a); return t.split(a).join(b); }, String(${fn})) + ")")`;
const outils = (i, rate) => { const d = des(7 + i * 7919); return { d, raté: () => d() < rate, signe: () => d() < .5 ? -1 : 1 }; }, compte = () => ({ coeur: 0, verts: 0, gestes: 0 }), borne = (x, a, b) => Math.max(a, Math.min(b, x));
const note = (C, vert, coeur) => { C.gestes++; if (vert) C.verts++; if (coeur) C.coeur++; };
module.exports = {
  // Tirage, passage dessous et jeté lâchés entre le geste parfait et le bord accepté, barre de la charge d'un joueur moyen. Raté : l'un de ces trois gestes part un quart au-delà de la fenêtre.
  // L'équilibre et la poussée des jambes, continus, sont tenus comme le joueur moyen et ne sont pas ratés exprès.
  halterophilie: () => { const o = ouvrir('halterophilie', /^if \(require\.main !== module/, '{ J, suivre, PROFILS, graine: v => { g = v; } }'), J = o.J; return (rate, n, i, graine) => {
    const { raté, signe } = outils(i, rate), C = compte(), s = J.creer(n, graine, {}), K = { tire: 'w1', vol: 'w2', appel: 'w3' }; let vu = null; o.graine(7 + i * 7919);
    const P = Object.assign({}, o.PROFILS.moyen, { tps: 0, biais: 0, etourdi: 0 }); Object.defineProperty(P, 'plus', { get() { const l = s.l, k = l && s.phase === 'leve' && K[l.phase]; if (!k) return 0; const b = J.bonne(l, k), c = Math.min(b, .3 * J.fen(l, k)); return (l.o.cal || 0) + signe() * (raté() ? 1.25 * (b + .07) : (b + c) / 2); } });
    o.suivre(s, P, s => { const q = s.l && s.l.dit; if (q && q !== vu) { vu = q; note(C, !/^Trop/.test(q.mot), q.mot === 'Parfait'); } }, 1, {});
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Chaque geste au milieu du vert : anneau un dixième de seconde avant ou après le bord, parade et saisie ni vives ni tardives. Raté : projection lâchée trop tôt, mauvais bouton (oubli s'il n'y en a qu'un), parade oubliée, mauvais côté au sol.
  judo: () => { const { J, R } = ouvrir('judo', /^if \(a1 ===/, '{ J, R }'); return (rate, n, i) => {
    const { d, raté, signe } = outils(i, rate), C = compte(), s = J.creer(n), file = []; let vu = '';
    const pose = (t, q) => file.push([t, q]), appuyer = (b, c, duree) => { if (c !== undefined) J.croix(s, c); J.appui(s, b); pose(s.t + (duree || .08), () => { J.lacher(s, b); J.croix(s, -1); }); };
    while (!s.fini && s.t < 600) {
      const A = s.a, cle = [s.rep, s.i, A.etat, A.k, A.essai, A.sol.length, A.flip].join('/');
      if (cle !== vu) { vu = cle; const r = raté(), a = t => s.t + t - A.te;
        if (A.etat === 'attaque') { if (!r) pose(a(A.dur - (.1 + s.L.pare) / 2), () => appuyer(2)); }
        else if (A.etat === 'subi') pose(a(A.chute.imp - .08), () => appuyer(2));
        else if (A.etat === 'sol' && A.sol.length) { const c = r ? 4 - A.sol[0] : A.sol[0]; pose(a(.5 + .06 * d()), () => { J.croix(s, c); pose(s.t + .12, () => J.croix(s, -1)); }); }
        else if (A.etat === 'ouvert') { const g = J.geste(s);
          if (g.t === 'projeter') { if (A.flip) pose(a(r ? .35 * A.dur : A.dur + .02 + s.ret + signe() * Math.min(.1, s.L.fen * .5)), () => appuyer(g.b, g.c)); }
          else if (!r || s.L.boutons > 1) pose(a(.5 + .06 * d()), () => appuyer(r ? (g.b ? 0 : 1) : g.b, g.c, g.tenu && !r ? R.charge * (.75 + signe() * .15) : 0)); }
      }
      for (let k = 0; k < file.length; k++) if (s.t >= file[k][0]) file.splice(k--, 1)[0][1]();
      J.pas(s, R.pas); for (const [e, q] of s.evt.splice(0)) { if (e === 'gain' && /saisir|balayer|parer|projeter|porter|tenir/.test(q.cle)) note(C, q.raison !== 'Waza-ari', /^(Pile au vert|Parade nette|Plein élan)$/.test(q.raison)); else if (/^(faux|referme|subi|fuite)$/.test(e)) note(C); }
    }
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Coups de pagaie dans le vert (le jeu dit « Pile » pour tout le vert, « Parfait » pour son coeur : c'est lui qu'on évite), portes franches prises au large, jamais au ras. Raté : coup franchement tôt ou tard, porte manquée.
  // Les flacons au fil de l'eau sont sur la ligne du pilote de l'étalon : il les prend comme le joueur moyen.
  kayak: () => { const { J, PROFILS } = ouvrir('kayak', /^if \(require\.main === module/, '{ J, PROFILS }'), RK = J.RK; return (rate, n, i, graine) => {
    const { d, raté, signe } = outils(i, rate), C = compte(), s = J.creer(n, graine, {}), k = s.k, p = PROFILS.moyen, portes = new Map(); let cmd = 0, but = null, saut = null, nc = -1, libre = 0;
    const m = J.main(Object.assign({}, p, { sig: 0, cap: .2, oubli: 0, faux: 0, saute: 0 }), d, { coup: (s, c) => { if (k.bain > 0) J.coup(s, c); }, virer: (s, c) => { cmd = c; } }), ecart = f => raté() ? signe() * .29 : signe() * .62 * f;
    while (!s.fini) {
      m(s); s.cmd = cmd; const q = s.T.portes.find(q => !q.etat && q.z > k.z); if (q && q.z - k.z < 1.1 * k.V) { if (!portes.has(q)) portes.set(q, raté() ? Math.sign(-q.u || 1) : 0); const c = portes.get(q); if (c) s.cmd = borne((q.u + c * (q.w / 2 + .55) - k.u) / .24 / RK.vire, -1, 1); }
      const a = J.attendu(s);
      if (a.t === 'saut') { if (saut !== a.q) { saut = a.q; but = ecart(RK.fen * 1.25 * s.p.D) + s.cal; } if (!a.q.appel && -a.dans >= but) J.coup(s, -k.cote); }
      else if (a.t === 'coup') { if (a.libre) { if (!libre) libre = s.t + p.reac + .05 * d(); if (s.t >= libre) { J.coup(s, a.cote); libre = 0; nc = -1; } } else { if (nc !== s.nc) { nc = s.nc; but = ecart(RK.fen * s.p.D) + s.cal; } if (-a.dans >= but) { J.coup(s, a.cote); nc = -1; } } }
      J.pas(s); for (const e of s.evt.splice(0)) { if (e.k === 'coup' && !e.premier || e.k === 'appel') note(C, e.q >= 1, e.k === 'coup' && Math.abs(e.ec) < .02); else if (e.k === 'porte') note(C, e.net); else if (e.k === 'gain' && e.cle === 'ras') C.coeur++; }
    }
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Pas de zone verte : le joueur moyen, toujours vers l'étiquette sûre la plus proche, sans chasser les germes ; il en élimine seulement quand la salle le demande. Raté : une décision sur dix (ou deux) part au hasard ; deux sur cent sinon, l'errance du joueur adroit, sans quoi le pilote peut tourner en rond.
  // Le jeu ne juge pas un pas : verts compte les étiquettes et les étapes, gestes y ajoute les contaminations ; coeur, les germes éliminés sans que la salle le demande (une lampe ramassée en route).
  labyrinthe: () => { const { J, salle, PROFILS } = ouvrir('labyrinthe', /^if \(!DIRECT\)/, '{ J, salle, PROFILS }'); return (rate, n, i, graine) => {
    const s = salle(Object.assign({}, PROFILS.moyen, { erreur: Math.max(rate, .02), chasse: 0 }), n, 0, graine, 7 + i * 7919), v = s.etiq + s.faites, du = (s.D.suite || []).reduce((a, q) => a + (q.k === 'elim' ? q.nb || q.pts.length : 0), 0);
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur: Math.max(0, s.elimines - du), verts: v, gestes: v + s.prises };
  }; },
  // Pas de zone verte : le coup que choisit le joueur adroit, au tempo du moyen, sans viser les étiquettes d'or, joué à un degré et cinq centièmes de force près ; un premier coup qui entrerait est joué un peu plus fort ou plus mou, pour finir dans le par. Raté : le coup part à cinquante degrés, trop fort ou trop mou.
  // vert : la balle est au fond, ou un quart plus près du trou par le chemin du jeu ; coeur : les trous en un.
  minigolf: () => { const o = ouvrir('minigolf', /^if \(!isMainThread/, '{ J, des, PROFILS, coup: ' + refait('coup', [['const a = c[1] + gauss() * P.sa, v = c[2] * (1 + gauss() * P.sv)', 'const [a, v] = P.main(c)']]) + ' }'), J = o.J; return (rate, n, i) => {
    const { raté, signe } = outils(i, rate), C = compte(), [al, ga] = o.des(7 + i * 7919), s = J.creer(n, {}), reste = () => J.chemin(s.T, s.b.clefs)(s.b.x, s.b.y);
    const P = Object.assign({}, o.PROFILS.moyen, { ose: 0, essais: 60, repete: 3, flou: .16, main: c => { if (raté()) return [c[1] + signe() * .9, c[2] * (signe() > 0 ? 1.4 : .6)]; const a = c[1] + signe() * .018, k = signe(), bout = v => { const q = J.essayer(s.T, s.b, s.t, v * Math.cos(a), v * Math.sin(a), s.gel); return !q ? 'perdu' : q.b.etat === 'pose' && J.chemin(s.T, q.b.clefs)(q.b.x, q.b.y) > 90 ? 'loin' : q.b.etat; };
      let v = c[2] * (1 + k * .05); if (!s.coupsT && bout(v) === 'dans') for (const e of [.08, -.08, .13, -.13, .18, -.18, .25, -.25]) if (bout(c[2] * (1 + k * e)) === 'pose') { v = c[2] * (1 + k * e); break; } return [a, v]; } });
    while (!s.fini && s.t < 900) { const c = s.coups, t = s.trous, r = reste(); o.coup(s, P, al, ga); if (s.coups > c) note(C, s.trous > t || reste() < .75 * r); }
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C, coeur: s.uns };
  }; },
  // Chaque appui dans l'anneau vert, jamais « pile » (son coeur) ; au dos, le doigt suit la bulle avec un décalage constant. Départ sans éclat. Raté : appui franchement tôt ou tard, bulle perdue pendant un balancement, virage pris de loin.
  // Au mur, le jeu n'a qu'une zone, qu'il appelle « Virage pile » ou « Touche parfaite » : la bonne zone y est comptée comme un vert.
  natation: () => { const o = ouvrir('natation', /^if \(require\.main !== module/, '{ J, PROFILS, graine: v => { m32 = true; g = v; }, course: ' + refait('course', [['const s = J.creer(n, graine), sig', 'const s = p.s, sig'], ['err = gauss() * sig, avant', 'err = 0, avant'], ['err = gauss() * sig - RET / 2', 'err = p.err()'], ['err * 1.5', 'p.mur(a)'], ['-0.1 + err', 'p.relais()'], ['faute() * 0.85', 'faute()'], ['s.doigt = (hist[Math.max(0, hist.length - 1 - r)] || 0) * 0.98 + tr * 2.2', 's.doigt = p.dos(a)'], ['s.evt.length = 0', 'p.voir()']]) + ' }'), J = o.J, G = J.REG; return (rate, n, i, graine) => {
    const { raté, signe } = outils(i, rate), C = compte(), s = J.creer(n, graine); let cle = '', m = 0, dc = -1, dec = 0; o.graine(7 + i * 7919);
    const une = (k, f) => { if (cle !== k) { cle = k; m = f(); } return m; };
    o.course(Object.assign({}, o.PROFILS.moyen, { s, reac: .46, cote: 0, oubli: 0, cap: .1, ras: 1.3,
      err: () => raté() ? signe() * .33 : -s.biais - signe() * .78 * G.fen * s.D,
      mur: a => a.t === 'mur' ? une('m' + s.L, () => raté() ? .9 / Math.max(1, s.v) : signe() * .3 / Math.max(1, s.v)) : une('c' + s.L + s.gestes, () => raté() ? (1 / G.vRep - 1 / (G.vRep + .35)) / G.kSous : (1 / G.vRep - 1 / (G.vRep + .12)) / G.kSous),
      relais: () => une('r' + s.L, () => raté() ? -.7 : -.18), dos: a => { if (dc !== s.cote + s.L * 2) { dc = s.cote + s.L * 2; dec = raté() ? 1 : .2 * s.D; } return a.bulle + (a.bulle > 0 ? -dec : dec); },
      voir: () => { for (const e of s.evt.splice(0)) if ((e === 'coup' || e === 'petit') && (s.q !== .9 || s.ecart)) note(C, s.q >= 1, s.q >= 1 && s.pile); else if (e === 'virage' || e === 'arrivee' && s.cul && !s.lib) note(C, s.cul.parfait); else if (e === 'faux') note(C); else if (e === 'ok') note(C, 1, s.lib && s.serie); } }), n, graine, 1);
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Pas de zone verte : le joueur moyen, sans envie de réaction en chaîne, qui sort par la porte dès l'objectif. Raté : la décision prise sans voir le danger (la « faute » de l'étalon ; le joueur moyen en fait 8 sur 100).
  // Les comptes sont ceux de la salle : pastilles utiles, sur les pastilles posées et les surblouses perdues ; un germe qui s'écarte rend aussi une pastille vaine. coeur : les crans de multiplicateur (il en arrive sans les chercher).
  pastilles: () => { const o = ouvrir('pastilles', /^if \(require\.main !== module/, '{ PROFILS, graine: v => { tire = hasard(v); }, niveau: ' + refait('niveau', [['s.j.veut = m.dir;', 's.j.veut = m.dir; P.s = s;']]) + ' }'); return (rate, n, i, graine) => {
    const P = Object.assign({}, o.PROFILS.moyen, { faute: rate, chaine: 0, reste: 0 }); o.graine(7 + i * 7919); const r = o.niveau(n, P, 0, { debloques: 0, t: 0, causes: [] }, false, null, graine), s = P.s, u = s.posees || 0;
    return { score: r.score, reussi: r.reussi, t: r.t, coeur: 2 * ((s.haut || 1) - 1), verts: u - (s.vains || 0), gestes: u + s.touches };
  }; },
  // Poussées dans le vert mais à deux tiers de son bord, virages tenus dans la bande verte sans la caler, sortie de corde un peu tôt ; ni départ canon, ni tremplin, ni poussée pleine. Raté : poussée bien trop tôt ou trop tard, genou relevé près d'une seconde dans le virage, sortie, lame ou relais lâchés trop tôt.
  // Le jeu dit « Parfait » pour tout le vert : coeur compte les poussées au quart central, d'après les écarts qu'il relève.
  patinage: () => { const J = ouvrir('patinage', /^if \(require\.main === module/, 'J'); return (rate, n, i, graine) => {
    const { d, raté, signe } = outils(i, rate), s = J.creer(n, graine), j = s.j, p = s.p, tirs = {}, une = (k, f) => k in tirs ? tirs[k] : tirs[k] = f(), part = .4 + .1 * d(), toucher = c => { J.lacher(s); J.appuyer(s, c); }; let coeur = 0, ec = 0, pas = 0;
    while (!s.fini && pas++ < 60000) { const c = J.conseil(s);
      if (c.mode === 'depart') { if (s.tt >= part && !s.tient) J.appuyer(s, 1); }
      else if (c.mode === 'pousse') { if (s.tient && s.tTenu > .14) J.lacher(s); const e = une('p' + s.gestes + '/' + j.pied, () => raté() ? (signe() < 0 ? -p.o - .16 : p.o + .12) : signe() * .65 * p.g + s.cal); if (!c.attends && !s.tient && c.e >= e) J.appuyer(s, c.cote); }
      else if (c.mode === 'virage') { const sortie = une('s' + s.iv, () => raté() ? .48 : .7 * p.s), mou = j.u > c.v.a && c.sortir > .9 && une('v' + s.iv + '/' + Math.floor(s.t / .9), raté);
        if (c.sortir < sortie) { if (s.tient) J.lacher(s); } else if (mou) { if (s.tient) J.lacher(s); } else if (c.tenir && !s.tient) J.appuyer(s, 1); if (s.tient) J.glisser(s, borne(c.gl + une('g' + s.iv, signe) * .25, -1, 1)); }
      else if (c.mode === 'lame') { if (s.lame === undefined && c.t < une('lame', () => raté() ? .6 : .24)) toucher(1); }
      else if (c.mode === 'relais') { if (c.t < une('r' + s.ie, () => raté() ? .45 : .09)) toucher(1); }
      else if (s.tient && s.tTenu > .14) J.lacher(s);
      J.unPas(s); if (s.ecN > ec) { ec = s.ecN; if (Math.abs(s.retards[s.retards.length - 1] - s.cal) < .25 * p.g) coeur++; } s.evt.length = 0; }
    return { score: J.score(s), reussi: s.reussi, t: s.t, coeur, verts: s.verts, gestes: s.gestes };
  }; },
  // Le premier tir qui trompe le gardien parmi ses idées, hors des lucarnes sauf si le niveau les demande, lâché dans le vert avant son coeur doré, ou après, en changeant de coin, si le gardien couvre le premier ; aux gants, il suit le ballon. Ni feinte, ni étiquette d'or. Raté : lâcher bien trop tôt, gants qui ne bougent pas.
  penalty: () => { const o = ouvrir('penalty', /^if \(require\.main !== module/, '{ J, idee, graine: v => { g = v; }, PROFILS, partie: ' + refait('partie', [['tir.fin = J.REG.t1 + J.fen(s) * 0.35 + (gauss() * p.tps + (p.retard || 0)) * f', 'tir.fin = p.fin(s)'], ['tir.fin + (alea() < p.patience ? 0.5 : 0)', 'p.max(s, tir.fin)'], ['++tir.n % 10 === 1 && ', '++tir.n % 5 === 1 && p.hors(s) && '], ['choisir(p, s)', 'p.choix(s)'], ['s.evt.length = 0', 'p.voir(s)']]) + ' }'), J = o.J; return (rate, n, i, graine) => {
    let c; const { raté } = outils(i, rate), C = compte(), p = Object.assign({}, o.PROFILS.moyen, { lit: 1, vise: 0, main: 0, regarde: 0, ruse: 0, vent: 1 }); o.graine(7 + i * 7919);
    Object.defineProperty(p, 'reac', { get: () => raté() ? 9 : .48 });
    p.fin = s => raté() ? .42 : (J.REG.t1 * .93 + J.coeurVert(s)[0]) / 2; p.max = (s, fin) => fin < .5 ? fin : (J.coeurVert(s)[1] + J.REG.t1 + J.fen(s)) / 2; p.hors = s => { const [a, b] = J.coeurVert(s); if (s.tenu > b + .02 || s.tenu < a - .02) return true; if (J.essayer(s, c.x - s.vent, c.y, c.ty) !== 'but') { const ty = c.ty, v = c; Object.assign(v, p.choix(s, ty)); c = v; } return false; };
    p.choix = (s, ty) => { const idees = s.zones || s.fant || s.seq; p.coin = idees ? 1 : .7; for (let k = 0; k < 40; k++) { c = o.idee(p, s); if (ty) c.ty = ty; if (s.or && c.x === s.or.x) continue; const q = J.coin(s, c.x > 0 ? 1 : 0), y = c.y + (c.y > .6 ? s.L.lourd : 0); if (!idees && !s.cible && Math.abs(c.x) > q.x && c.y > q.y) continue; if (J.essayer(s, c.x - s.vent, y, c.ty) === 'but') break; } return c; };
    p.voir = s => { for (const e of s.evt.splice(0)) if (e === 'frappe' && !s.tir.adv) note(C, s.tir.ql === 2, s.tir.pile); else if (e === 'sauve' || e === 'encaisse') note(C, e === 'sauve'); };
    const s = o.partie(p, n, 7 + i * 7919, 1, {}, graine); return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Chaque geste jugé « Bien » (vert), jamais « Pile » (or) : décalé de douze centièmes au plus, le vert des cartes de règles (au premier niveau, le verdict reste « Bien » jusqu'à près d'une demi-seconde). La figure que conseille le jury. Raté : geste oublié en vol, impulsion franchement trop tôt.
  plongeon: () => { const o = ouvrir('plongeon', /^if \(process\.argv\[2\] ===/, '{ J, PROFILS, graine: v => { g = v; }, partie: ' + refait('partie', [['err = gauss() * p.sig * forme * noir * (a.k === neuf ? p.neuf || 1 : 1) * (1 + p.vite * Math.max(0, (0.65 - ec) / 0.25)); oubli = alea() < p.oubli * (vol ? 0.7 + 0.15 * L.length : 1)', '[err, oubli] = p.geste(s, a)'], ['for (const e of s.evt.splice(0))', 'for (const e of p.voir(s))']]) + ' }'), J = o.J, G = J.REG; return (rate, n, i) => {
    const { raté, signe } = outils(i, rate), C = compte(), p = Object.assign({}, o.PROFILS.moyen, { faux: 0, ose: [0, 0], patient: 0 }); o.graine(7 + i * 7919);
    p.geste = (s, a) => { if (!s.fig || !/appel|geste/.test(a.t) || a.libre) return [0, false]; const df = G.df[s.fig.df - 1], f = G.fen * s.T.fen * df, b = G.bon * s.T.tol * df, r = raté(), e = Math.min(.12, f + .19 * (b - f)); return a.t === 'appel' ? [r ? .92 * b : signe() * e, false] : [signe() * e, r]; };
    p.voir = s => { const L = s.evt.splice(0); for (const e of L) if (e.k === 'rate' || e.k === 'siffle') note(C); else if (e.q !== undefined && e.k !== 'entre' && e.k !== 'dos') note(C, e.q > .5, e.q >= G.pile); return []; };
    const s = o.partie(p, n, 0, 1); return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
  // Il passe dans l'intervalle sans en chercher le milieu, crochète, passe et plonge dans le vert sans être au ras, botte entre les perches hors du coeur de la cible, sans raffut. Raté : rideau mal lu, plongeon ou poussée oubliés, tir à côté des perches.
  rugby: () => { const o = ouvrir('rugby', /^if \(require\.main === module/, '{ J, PROFILS, graine: v => { g = v; }, jouer: ' + refait('jouer', [['gauss() * p.sa * f, ef: gauss() * p.sa * .85 * f', 'p.tir(s)[0], ef: p.tir(s)[1]'], ['i * m.T + RET + gauss() * p.tm * f', 'i * m.T + s.ret + p.melee()'], ['p.oubli * .4 * f', 'p.oubli'], ['p.oubli * .5 * f', 'p.oubli'], ['d: 2.3 - RET * s.v + gauss() * p.ts * f * s.v', 'd: 2.25 + p.plonge() - s.ret * s.v'], ['err: gauss() * p.sd * f', 'err: p.place(N)'], ['gauss() * p.ts * f * 9', '0'], ['alea() < .7', 'false'], ['alea() < .06 * f', 'false']]) + ' }'), J = o.J; return (rate, n, i, graine) => {
    const { d, raté, signe } = outils(i, rate), C = compte(), p = Object.assign({}, o.PROFILS.moyen, { oubli: rate, dr: 1 - rate, vent: 1 }); let T = null, e = null; o.graine(7 + i * 7919);
    p.tir = s => { if (T !== s.tir) { T = s.tir; const a = d() * 6.2832; e = raté() ? [signe() * 4.5, 0] : [1.6 * Math.cos(a), 1.6 * Math.sin(a)]; } return e; };
    p.melee = () => signe() * .05; p.plonge = () => signe() * .5; p.place = N => signe() * .3 * (N.lib || 1);
    const s = o.jouer(p, n, graine, 1, {}, false, null, s => { for (const q of s.evt) if (/^(trou|croc|passe|plonge|plein|transfo|rentrant|centre|pousse|redresse)$/.test(q.nom)) note(C, 1, q.nom === 'centre' || q.pile && /trou|croc|passe|plonge|pousse/.test(q.nom)); else if (/^(bord|crocm|poussem|passetot|plongem|rate|plaque|frole|contretemps|vide)$/.test(q.nom) || q.nom === 'franchi' && /[ml]/.test(q.R.type)) note(C); });
    return { score: J.score(s), reussi: s.reussi, t: s.t, ...C };
  }; },
};
