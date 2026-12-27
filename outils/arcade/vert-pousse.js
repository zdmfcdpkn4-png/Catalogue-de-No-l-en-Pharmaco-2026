// Contrôle commun des jeux où l'on vise : un geste levé quand tout ce que le jeu montre est vert peut-il échouer sans raison visible ? Mesure seulement, aucun jeu n'est modifié.
// Deux doigts simulés : « juste » lève quand tous les signaux sont favorables, en visant n'importe où dans la zone permise, bords compris ; « à fond » pousse la visée à sa limite et lève sur
// le même vert de l'instant. Le retard (0, 40, 80 ms) sépare ce que le doigt voit de ce que le jeu reçoit. Les échecs dus au gardien, au contre, au mur ou au fantôme sont comptés à part.
// « averti » : le jeu montrait que la visée ne passerait pas (à fond), ou un vent annoncé par le fanion ou les chevrons. Joueurs simulés, pas de vrais joueurs.
// Usage : node outils/arcade/vert-pousse.js [arc|penalty|hockey|basket|bowling|biathlon|rugby] [parties : 6] [niveaux]   (sans jeu : les sept, chacun dans son processus ; JEU=<fichier> : une autre version)
const path = require('path'), NOMS = ['arc', 'penalty', 'hockey', 'basket', 'bowling', 'biathlon', 'rugby'], [, , jeu, NB = '6', NV] = process.argv;
if (!jeu) { let i = 0; const T = [], suite = () => { if (i >= NOMS.length) return; const k = i++; require('child_process').execFile(process.execPath, [__filename, NOMS[k], NB], { maxBuffer: 1e7 }, (e, o, r) => { T[k] = o + (r || ''); if (T.filter(Boolean).length === NOMS.length) console.log(T.join('')); suite(); }); }; for (let k = 0; k < 3; k++) suite(); return; }
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {}; const M = require(process.env.JEU ? path.resolve(process.env.JEU) : path.join(__dirname, '../../arcade/jeux', jeu + '.js')), J = jeu === 'bowling' ? M : PharmacoArcadeNiveaux[jeu]._coeur;
let g = 5; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, entre = (a, b) => a + (b - a) * alea(), signe = () => alea() < 0.5 ? -1 : 1, N = +NB, borne = (v, a, b) => Math.max(a, Math.min(b, v));
const L = NV ? NV.split(',').map(v => v - 1) : { rugby: [4, 5, 7, 8, 11] }[jeu] || (jeu === 'bowling' ? [...Array(10).keys()] : [0, 2, 4, 6, 8, 10]);
let R, etalon = null; const neuf = () => { R = { n: 0, echec: 0, averti: 0, autres: 0, causes: {}, niv: {} }; }, noter = (n, ok, cause, averti, autre) => { R.n++; const v = R.niv[n] = R.niv[n] || [0, 0]; v[0]++; if (ok) return; if (autre) { R.autres++; return; } R.echec++; v[1]++; if (averti) R.averti++; R.causes[cause] = (R.causes[cause] || 0) + 1; };

const skier = (J, s) => {
  if (J.surPieds && J.surPieds(s) && s.oeuf) J.equilibrer(s, -0.1 * s.eq / J.REG.eq.doigt);
  const a = J.attendu(s); if (a.t === 'virage' || a.t === 'tenirV') { const T = J.ici(s); if (!s.tenu) J.presser(s, 0); s.doigt = J.lire(T, T.tr, s.d + 1) / J.REG.doigt; return; }
  if (!/alt|poser|lacher|entrer|sortir|jeter|passer/.test(a.t) || a.dans > 0 || a.libre && s.c <= 0.05) return;
  if (/lacher|sortir/.test(a.t)) J.relacher(s); else { J.presser(s, a.cote || 0); if (!/entrer|poser/.test(a.t)) J.relacher(s); }
};
// Chaque pilote joue une partie du niveau n ; fond : la visée poussée à fond ; ret : le retard en secondes.
const JEUX = {
  arc(n, i, fond, ret) {
    const s = J.creer(n, 11 + i * 97), dt = 1 / 120; let c = null, off = null, vu = -1, tir = null; while (!s.fini && s.t < 240) {
      if (!s.tenu && (s.phase === 'pret' || s.phase === 'impact')) { J.appui(s); vu = -1; c = null; } if (s.tenu) J.tirer(s, 1);
      if (s.tenu && s.phase === 'arme' && s.pose) {
        if (!c || !J.tirable(c)) { const T = s.C.filter(q => J.tirable(q) && J.attendue(s, q)); c = T[Math.floor(alea() * T.length)] || null; const a = 6.283 * alea(), r = 0.92 * Math.sqrt(alea()); off = [r * Math.cos(a), r * Math.sin(a)]; vu = -1; }
        if (c) {
          const q = J.ideal(s, c), P = J.point(s), X = fond ? 0.25 * Math.sign(off[0]) : q[0] + off[0] * c.R / c.z, Y = fond ? (off[1] > 0 ? 0.3 : -0.1) : q[1] + off[1] * c.R / c.z; s.ax += (X - (fond ? s.ax : P[0])) * 0.3; s.ay += (Y - (fond ? s.ay : P[1])) * 0.3; if (fond) { s.ax = borne(s.ax, -0.25, 0.25); s.ay = borne(s.ay, -0.1, 0.3); }
          const dessus = Math.hypot(P[0] - q[0], P[1] - q[1]) * c.z / c.R <= 0.95; if (vu < 0 && J.souffle(s).bon && (fond || dessus)) vu = s.t; if (vu >= 0 && s.t - vu >= ret) { tir = { c, averti: !dessus, mobile: !!c.mv || !!s.T.roule, vent: !!J.derive(s, c.z) }; J.relache(s); vu = -1; }
        }
      }
      const av = s.phase; J.pas(s, dt); s.evt.length = 0; if (tir && av === 'vol' && s.phase !== 'vol') { const r = s.res, ok = r && r.c && r.zone >= 0; noter(n, ok, r && r.zone === -2 ? 'flacon périmé touché' : tir.vent ? 'vent' : tir.mobile ? 'cible mobile' : r && r.c ? 'au bord' : tir.c.e < 0.5 ? 'cible repliée pendant le vol' : r && r.raison || 'à côté', fond && tir.averti || tir.vent, r && r.zone === -2); tir = null; }
    }
  },
  penalty(n, i, fond, ret) {
    const s = J.creer(n, 20261224 + n * 7 + i * 31, {}, false, 5 + i * 13); let X, Y, vu = -1, cle = -1, tir = null; while (!s.fini && s.t < 300) {
      if (s.phase === 'vise') {
        if (cle !== s.i) { cle = s.i; vu = -1; for (let k = 0; k < 40; k++) { X = fond ? 4.7 * signe() : entre(-3.7, 3.7); Y = fond ? (alea() < 0.5 ? 3.7 : 0.15) : entre(0.15, 3); s.vx = X; s.vy = Y; if (fond || !J.annonce(s).non) break; } } s.vx = X; s.vy = Y; if (s.tenu < 0) J.presser(s);
        if (vu < 0 && J.parfait(s, s.tenu)) { vu = s.t; if (fond || !J.annonce(s).non) tir = { averti: J.annonce(s).non }; } if (vu >= 0 && s.t - vu >= ret) { if (!J.lacher(s)) vu = -1; }
      }
      const av = s.phase; J.pas(s, 1 / 120); s.evt.length = 0; if (av !== 'bilan' && s.phase === 'bilan' && s.tir && !s.adv) { const q = s.tir.issue; if (tir && s.tir.ql !== undefined) noter(n, q === 'but', q, fond && !!tir.averti, q === 'arret' || q === 'mur' || q === 'fantome'); tir = null; }
    }
  },
  hockey(n, i, fond, ret) {
    const s = J.creer(n, 3 + i * 71); let cle = '', X = 0, Y = 0, vu = -1, t0 = 0, tir = null; while (!s.fini && s.tr < 200) {
      if (s.ph === 'course') { const d = s.D.find(d => !d.passe); if (d && !d.fait && d.t < 0.3) { d.fait = 1; J.feinter(s, d.c ? -d.c : s.cote); } }
      if (s.ph === 'vise') {
        const k = s.att + '/' + s.cote; if (k !== cle || s.tr - t0 > 1.2) { cle = k; t0 = s.tr; vu = -1; const m = J.xmax(s); X = fond ? m * signe() : entre(-m, m); Y = fond ? (alea() < 0.5 ? 0.12 : J.REG.YM) : entre(0.12, J.REG.YM); if (!fond && alea() < 0.6) { const T = J.trous(s).filter(q => q.b > 0); if (T.length) { const q = T[Math.floor(alea() * T.length)]; X = q.x + entre(-0.15, 0.15); Y = q.y + entre(-0.15, 0.15); } } J.choisir(s, J.conseillee(s) || 'poignet'); }
        J.viser(s, X, Y); const c = J.couleur(s); if (vu < 0 && s.tr - t0 > 0.15 && (fond ? J.pile(s) || s.T.mode === 'cibles' : c === 2)) vu = s.tr; if (vu >= 0 && s.tr - vu >= ret) { tir = { averti: c !== 2 }; J.tirer(s); vu = -1; cle = ''; }
      }
      const av = s.ph; J.pas(s, 1 / 120); s.evt.length = 0; if (tir && av === 'vol' && s.ph !== 'vol') { const q = s.tir ? s.tir.j.r : s.res; noter(n, q === 'but', q, fond && tir.averti, false); tir = null; }
    }
  },
  basket(n, i, fond, ret) {
    const s = J.creer(n, 1 + i * 53), G = J.REG.gain, px = v => v ? Math.sign(v) * (Math.abs(v / G) + J.REG.mort) : 0, suivis = []; let vu = -1, c = null, arc = 1; while (!s.fini && s.tr < 260) {
      const p = s.p, x = J.tirDe(s); if (!s.g && J.peutTirer(s) && s.vol <= 0) { arc = 1; if (!s.dunk && !x.contre && p.arcs) { const m = J.lieuTir(s), o = J.main(s, m, 0); arc = s.def.length ? 2 : [1, 2, 0].find(a => { const q = x.planche && J.banque(p, m, a) || { a: 0, f: 0 }; return J.heurte(s, m, o, J.tir(s, m, o, q.a, q.f, s.t + s.tA, undefined, a).v) < 0; }); if (arc === undefined) arc = 1; } J.presser(s, arc); vu = -1; const a = 6.283 * alea(), r = 0.95 * Math.sqrt(alea()); c = [r * Math.cos(a), r * Math.sin(a), signe(), signe()]; }
      if (s.g && s.g.lache === null && !s.g.dunk) {
        const att = Math.max(0, s.tA - s.g.t); if (fond) J.viser(s, 160 * c[2], p.prof ? 160 * c[3] : 0); else { J.viser(s, 0, 0); const v = J.visee(s, att), cb = x.planche && v.J ? v.J : { a: -v.pousse, f: 0 }; J.viser(s, px(cb.a + c[0] * p.va - v.a), p.prof ? px(cb.f + c[1] * p.va - v.f) : 0); }
        if (vu < 0 && s.g.t >= Math.max(J.REG.bref + 0.02, s.tA - p.gv + (i % 3) * p.gv * 0.6)) vu = s.tr; if (vu >= 0 && s.tr - vu >= ret) { const v = J.visee(s, 0), ok = Math.abs(v.da) <= p.va && Math.abs(v.df) <= p.va * 1.15, nb = s.lances; J.lever(s, 0); suivis.push({ nb, averti: !ok, vert: Math.abs(s.g && s.g.lache !== null ? s.g.lache : 0) <= p.gv, v: [v.da / p.va, v.df / p.va] }); }
      } else if (s.g && s.g.lache === null && s.g.dunk) { J.viser(s, s.g.offert ? 0 : px((x.cote || 1) * 0.45), 0); if (s.g.t >= s.tA) J.lever(s, 0); }
      J.pas(s, 1 / 120); s.evts.length = 0; for (const b of s.balles) { const q = suivis.find(q => q.nb === b.n - 1); if (!q || q.fait || !(b.ok || b.perdu)) continue; q.fait = 1; if (!q.vert) continue; if (b.dunk) continue; noter(n, !!b.ok, b.mot || 'rebond', fond && q.averti, /Contré/.test(b.mot) || !!b.bloc); }
    }
  },
  bowling(n, i, fond, ret) {   // le second toucher : la place est fixée, l'angle balaie ; le jeu rend au doigt J.RETARD sur l'angle, pas sur l'horloge de la piste
    const p = J.plan(n), PL = Array(10).fill(true), A = u => Math.sin(u * 3.6 * p.vif) * p.ampA; for (let m = 0; m < 10; m++) { const Q = p.manches[m].map((o, k) => [o, k]).filter(q => q[0].t === 'porte'); if (!Q.length) continue; for (let k = 0; k < 40; k++) {
      const h0 = entre(0, 40), t = entre(0, 6), x = fond ? 180 + p.ampX * signe() : 180 + entre(-60, 60), vert = Q.every(([o, j]) => { if (J.feu) return J.feu(p, m, j, [0, 0.05, 0.1].map(d => [x, A(t + d - J.RETARD), h0 + d]), 0); const u = J.xPorte(o, h0 + J.arrive(p, o.y)); return o.leve ? u > 0.62 : u > 62; }); if (!vert) continue;
      const s = J.creerLancer(p, m, PL, x, A(t + ret - J.RETARD), 0, h0 + ret); let c = '', av = 0; while (!s.fini && av++ < 2400) { J.pasLancer(s, 1 / 120); for (const e of s.ev.splice(0)) if (!c && /porte|chariot|seringue|tunnel|plot|chute/.test(e.quoi)) c = e.quoi; }
      noter(n, s.boule.cause !== 'porte', 'porte heurtée au vert', false, false);
    } }
  },
  biathlon(n, i, fond, ret) {
    const s = J.creer(n, 5 + i * 7); let vu = -1, cible = -1, off = null, att = null; while (!s.fini && s.t < 400) {
      if (s.phase === 'fiche') { s.tp = 1; J.presser(s); } if (s.phase !== 'tir' && s.phase !== 'fiche') skier(J, s);   // la course, chaque geste au centre du vert : seul le tir est mesuré ici (la course a son banc : biathlon-etalon.js vert)
      const q = s.st; if (s.phase === 'tir' && q && !q.clos) {
        if (cible < 0 || q.res[cible]) { const T = [0, 1, 2, 3, 4].filter(k => !q.res[k]); cible = T[0]; const a = 6.283 * alea(), r = 0.9 * Math.sqrt(alea()); off = [r * Math.cos(a), r * Math.sin(a), signe(), signe()]; vu = -1; }
        if (!q.apnee && q.arme <= 0 && !q.vol) J.presser(s); if (q.apnee) { const X = J.BX[cible] - (J.anneauVert ? q.vent : 0) + off[0] * q.r, Y = off[1] * q.r; if (fond) { q.A.x = 62 * off[2]; q.A.y = 26 * off[3]; } else { q.A.x += borne(X - q.R.x, -1.2, 1.2) * 0.25; q.A.y += borne(Y - q.R.y, -1.2, 1.2) * 0.25; }
          const w = J.anneauVert && s.T.vent ? 1 : 0, cal = J.anneauVert ? J.anneauVert(s) : q.damp > 0.8 && q.kick < 0.25 && q.ta < (q.tient || 3), d = () => Math.min(...J.BX.map((b, k) => q.res[k] ? 99 : Math.hypot(q.R.x + w * q.vent - b, q.R.y))) / q.r; if (vu < 0 && cal && (fond || d() <= 0.95)) vu = s.t; if (vu >= 0 && s.t - vu >= ret) { att = { nb: q.res.filter(Boolean).length, vent: Math.abs(q.vent) > 0.3, averti: d() > 1, q }; J.relacher(s); if (!q.vol) att = null; vu = -1; } }
      } else cible = -1;
      J.pas(s, 1 / 120); s.evt.length = 0; if (att && !att.q.vol) { noter(n, att.q.res.filter(Boolean).length > att.nb, att.vent && !J.anneauVert ? 'vent' : att.averti ? 'anneau hors de la cible' : 'à côté', fond && att.averti || att.vent && !J.anneauVert, false); att = null; }
    }
  },
  rugby(n, i, fond, ret) {
    if (n !== 4) {   // les transformations des autres niveaux, jouées par l'adroit simulé : il lâche quand il veut, seuls les lâchers au chemin vert sont comptés
      if (fond) return; if (!etalon) { if (process.env.JEU) process.env.RUGBY = path.resolve(process.env.JEU); delete require.cache[require.resolve(process.env.RUGBY || '../../arcade/jeux/rugby.js')]; etalon = require('./rugby-etalon.js'); } const E = etalon, J = E.J, F = J.frapper; let vu = null, T0 = null; J.frapper = (s, x) => { const T = s.tir, r = F(s, x); if (r && T) { vu = J.nette ? J.nette(T, T.a, T.f, T.w) : (c => !!c && Math.abs(c.x) < J.PIED.m - 0.1 && c.y > J.PIED.barre + 0.1)(J.croise(T, T.a, T.f, T.w)); T0 = T; if (vu) lances.push(T0); } return r; }; const lances = []; try { E.jouer(E.PROFILS.adroit, n, 77 + i * 13, 1, {}, false); } finally { J.frapper = F; } for (const T of lances) if (T.b) noter(n, !!T.ok, T.cause || 'poteau', false, false); return;
    }
    const s = J.creer(n, 9 + i * 41, {}); let T = null, but = null, vu = -1, tir = null, k = 0; J.partir(s); while (!s.fini && k++ < 60000) {
      if (s.ph === 'tir') {
        if (T !== s.tir) { T = s.tir; vu = -1; but = [entre(-2.7, 2.7), entre(0, 1), signe()]; } const vert = () => { if (J.nette) return J.nette(T, T.a, T.f, T.w); const c = J.croise(T, T.a, T.f, T.w); return !!c && Math.abs(c.x) < J.PIED.m - 0.1 && c.y > J.PIED.barre + 0.1; };
        T.vise = fond ? 14 * but[2] : J.visee(s, T, but[0]); T.tire = fond ? 1 : 0.32 + 0.6 * but[1]; if (vu < 0 && s.tp > 0.7 && (fond || vert())) vu = s.tp; if (vu >= 0 && s.tp - vu >= ret) { tir = { averti: !vert() }; J.frapper(s); }
      } else if (s.ph === 'melee') { const m = s.mel; if (Math.abs(m.t / m.T - Math.round(m.t / m.T)) < 0.02) J.toucher(s, 1); }
      const av = s.ph; J.unPas(s); if (s.evt) s.evt.length = 0; if (tir && av === 'vol' && s.ph !== 'vol') { const q = s.tir || T; noter(n, !!T.ok, T.cause || (T.b && T.b.tou ? 'poteau' : 'à côté'), fond && tir.averti, false); tir = null; void q; }
    }
  },
};
const pc = (a, b) => (100 * a / (b || 1)).toFixed(1).replace('.', ',') + ' %';
for (const [nom, fond] of [['juste, bords compris', false], ['à fond', true]]) for (const ret of [0, 0.04, 0.08]) {
  neuf(); for (const n of L) for (let i = 0; i < N; i++) JEUX[jeu](n, i, fond, ret);
  console.log(jeu.padEnd(9), nom.padEnd(21), String(Math.round(ret * 1000)).padStart(2) + ' ms | gestes', String(R.n).padStart(5), '| échecs sans gardien ni obstacle', pc(R.echec, R.n).padStart(7), ', dont avertis', pc(R.averti, R.n).padStart(7), '| SANS RAISON VISIBLE', pc(R.echec - R.averti, R.n).padStart(7), '| gardien, contre, mur', pc(R.autres, R.n), '|', Object.entries(R.causes).map(([k, v]) => k + ' ' + v).join(', ') || 'aucun', '| par niveau', L.filter(n => R.niv[n]).map(n => n + 1 + ':' + Math.round(100 * R.niv[n][1] / R.niv[n][0])).join(' '));
}
