// Étalon du basket de la salle d'arcade : quatre joueurs simulés (maladroit, moyen, adroit, expert) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : imprécision de l'instant du lâcher et de la visée (côté et profondeur), temps mort, lecture des situations.
// Usage : node outils/arcade/basket-etalon.js [parties par profil, 200 par défaut] [tous|maladroit|moyen|adroit|expert] [niveau n : celui-là seul]
//         node outils/arcade/basket-etalon.js montee : ce que chaque niveau ajoute (tirs, étapes, fonctions, tolérance, durée) et le score d'un pilote sans faute, avec une puis deux petites erreurs, puis un raté
//         node outils/arcade/basket-etalon.js 100 separe [niveau] : scores des quatre profils au même niveau, et un joueur moyen dont la précision progresse
//         node outils/arcade/basket-etalon.js 40 marteleur [niveau] : ce que gagne celui qui martèle sans regarder
//         node outils/arcade/basket-etalon.js 100 points [profil] : la répartition des points en part du parcours parfait, pour régler q
// RETARD=0.08 : ajoute un retard constant de l'écran, en secondes. GRAINE=5 : autre tirage.
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'basket.js'));
const J = PharmacoArcadeNiveaux.basket._coeur, MODE = process.argv[2] === 'montee' ? 'montee' : process.argv[3] || 'tous', K = +process.argv[2] || 200, SEUL = process.argv[4] ? +process.argv[4] - 1 : -1, RET = +(process.env.RETARD || 0);
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let alea = mulberry(+(process.env.GRAINE || 11)); const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// sig : écart type de l'instant du lâcher (s) ; biais : retard moyen (s) ; px : écart type de la visée (pixels du jeu, sur chaque axe) ; entre : temps mort avant d'appuyer (s) ; oubli : part des tirs sans viser ;
// ant : erreur en plus sur le vent, l'élan et le panier qui roule ; lit : part des situations comprises (hauteur, planche, esquive, reprise, feinte), 85 % au moins quand le jeu montre la touche ; claque : part des rebonds repris.
const PROFILS = {
  maladroit: { sig: 0.105, biais: 0.03, px: 8.5, entre: 0.7, oubli: 0.12, ant: 0.35, lit: 0.55, claque: 0.08 },
  moyen: { sig: 0.072, biais: 0.015, px: 6, entre: 0.45, oubli: 0.03, ant: 0.22, lit: 0.8, claque: 0.3 },
  adroit: { sig: 0.046, biais: 0, px: 4, entre: 0.3, oubli: 0, ant: 0.1, lit: 0.96, claque: 0.6 },
  expert: { sig: 0.03, biais: 0, px: 2.6, entre: 0.2, oubli: 0, ant: 0.05, lit: 0.995, claque: 0.8 },
};
const GAIN = J.REG.gain, MORT = J.REG.mort, px = v => { const q = v / GAIN; return q ? Math.sign(q) * (Math.abs(q) + MORT) : 0; };
// La hauteur qui passe : la première, normale puis cloche puis tendue, qui ne heurte rien.
function hauteurJuste(s, attente) { const m = J.lieuTir(s), o = J.main(s, m, 0), t0 = s.t + attente; if (s.def.length) return 2; for (const a of [1, 2, 0]) { const q = J.tirDe(s).planche && J.banque(s.p, m, a) || { a: 0, f: 0 }, r = J.tir(s, m, o, q.a, q.f, t0, undefined, a); if (J.heurte(s, m, o, r.v) < 0) return a; } return 2; }
// ordres : { tirs où glisser une erreur : sa sorte } pour le pilote.
function partie(n, P, memoire, B, elan, ordres, forme) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), memoire, elan), f = forme || (P.pilote) ? forme || 1 : Math.max(0.7, 1 + 0.15 * gauss()), vues = new Set(); let etat = 'attend', quand = P.pilote ? 0.1 : 0.5 + alea() * 0.5, err = 0, compris = n < 4 || alea() < P.lit, feint = false;
  while (!s.fini && s.tr < 300) {
    const x = J.tirDe(s);
    if (!s.g && etat === 'saute') { etat = 'attend'; quand = s.tr + P.entre * (0.6 + 0.8 * alea()); compris = alea() < (s.p.conseil ? Math.max(P.lit, 0.85) : P.lit); feint = false; }
    if (etat === 'attend' && s.tr >= quand && !s.g && J.peutTirer(s) && (s.vol <= 0 || compris && s.vol < 0.36)) {
      const garde = s.def.length && !x.contre && !s.dunk;
      if (garde && compris && !feint && alea() < 0.5 && !P.pilote) { J.presser(s, 1); etat = 'feinte'; quand = s.tr + 0.1; feint = true; }
      else { const arc = s.p.arcs && !s.dunk && compris && !(feint && garde) ? hauteurJuste(s, s.tA) : 1; J.presser(s, arc); etat = 'saute'; err = P.biais + gauss() * P.sig * f + RET; if (ordres && ordres[s.lances] === 'petite') err = s.p.gv + 0.3 * (s.p.go - s.p.gv); if (ordres && ordres[s.lances] === 'rate') err = s.p.go + 0.1; }
    } else if (etat === 'feinte' && s.tr >= quand) { J.lever(s); etat = 'attend'; quand = s.tr + 0.12 + 0.12 * alea(); }
    else if (etat === 'saute' && s.g && s.g.lache === null && s.g.t >= Math.max(0.24, s.tA + err)) {
      if (!(alea() < P.oubli)) {
        if (s.g.dunk) J.viser(s, s.g.offert ? 0 : compris || alea() < 0.5 ? px(x.cote * 0.45) : 0, 0);
        else { const v = J.visee(s, 0), bleu = v.J && compris, flou = P.ant * gauss() * (Math.abs(v.pousse) + (x.roule ? 0.3 : 0) + (x.course ? 0.35 : 0)), D = J.deviation(s); J.viser(s, px((bleu ? v.J.a : -v.pousse + flou) - D[0]) + gauss() * P.px * f, px((bleu ? v.J.f : 0) - D[1]) + gauss() * P.px * f); }
      }
      J.lever(s); B.tirs++;
    }
    for (const b of s.balles) if (!vues.has(b) && J.claquable(b) && b.vy < 0.6 && b.y > 2.5) { vues.add(b); if (!s.g && alea() < P.claque) J.claquer(s, b, Math.min(1, Math.abs(gauss()) * P.px / 9)); }
    J.unPas(s); for (const e of s.evts) { if (e.k === 'contre') B.contres++; if (e.k === 'pousse') B.pousses++; if (e.k === 'garde') B.gardes++; if (e.k === 'rate') B.mots[e.mot || '?'] = (B.mots[e.mot || '?'] || 0) + 1; } s.evts.length = 0;
  }
  B.figees += !s.fini; if (memoire) memoire.retards = s.retards; return s;
}
const vide = () => ({ tirs: 0, contres: 0, pousses: 0, gardes: 0, figees: 0, mots: {} }), PILOTE = { pilote: 1, sig: 0, biais: 0, px: 0, entre: 0.25, oubli: 0, ant: 0, lit: 1, claque: 0 };
const medaille = v => v >= 2450 ? 4 : v >= 2250 ? 3 : v >= 1875 ? 2 : 1, med = L => L.slice().sort((a, b) => a - b)[Math.floor((L.length - 1) / 2)];
// Pour equite.js : le parcours est écrit, donc sans tirage ; sel règle le joueur et les rebonds.
module.exports = { J, partie, PROFILS, equite: { PROFILS, jouer(P, n, graine, sel, forme) { alea = mulberry(sel); const s = partie(n, P, {}, vide(), false, null, forme); return { score: J.score(s), reussi: s.reussi, t: s.tr }; } } };
if (require.main !== module) return;
function profil(nom) {
  const P = PROFILS[nom], NB = 18, T = Array.from({ length: NB }, () => ({ j: 0, g: 0, sc: 0, pts: 0, pan: 0, dir: 0, t: 0, tirs: 0, ctr: 0, dk: 0, med: [0, 0, 0, 0, 0] })), arret = Array(NB).fill(0), B = vide(), M = [0, 0, 0, 0, 0]; let dur = 0, total = 0, niv = 0;
  for (let i = 0; i < K; i++) {
    const mem = {}; let n = SEUL >= 0 ? SEUL : 0, elan = false;
    for (; n < 40; n++) { const t0 = B.tirs, c0 = B.contres, s = partie(n, P, mem, B, elan), sc = J.score(s), v = sc / s.p.coef, m = s.reussi ? medaille(v) : 0; elan = m >= 3; M[m]++; dur += s.tr + 6; total += sc; if (n < NB) { const r = T[n]; r.j++; r.g += s.reussi; r.med[m]++; r.sc += s.reussi ? v : 0; r.pts += s.pts / s.p.max; r.pan += s.st.paniers; r.dir += s.st.directs + s.st.planches; r.t += s.tr; r.dk += s.dunks; r.tirs += B.tirs - t0; r.ctr += B.contres - c0; } if (!s.reussi || SEUL >= 0) break; }
    arret[Math.min(NB - 1, n)]++; niv += n + 1;
  }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = f => T.map(r => r.j > 4 ? String(f(r)).padStart(5) : '    .').join(''), G = M.reduce((a, b) => a + b, 0), pc = x => Math.round(100 * x / G) + ' %';
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %');
  console.log('   médailles : manqué', pc(M[0]), '| bronze', pc(M[1]), '| argent', pc(M[2]), '| or', pc(M[3]), '| platine', pc(M[4]));
  console.log('   réussite (%)        ', par(r => Math.round(100 * r.g / r.j))); console.log('   score d\'une réussite', par(r => r.g ? Math.round(r.sc / r.g) : '-')); console.log('   or ou platine (%)   ', par(r => Math.round(100 * (r.med[3] + r.med[4]) / r.j)));
  console.log('   part du parfait (%) ', par(r => Math.round(100 * r.pts / r.j))); console.log('   paniers (% des tirs)', par(r => Math.round(100 * r.pan / Math.max(1, r.tirs)))); console.log('   sans arceau (%)     ', par(r => Math.round(100 * r.dir / Math.max(1, r.tirs)))); console.log('   dunks               ', par(r => (r.dk / r.j).toFixed(1))); console.log('   arrêtés en route    ', par(r => (r.ctr / r.j).toFixed(1))); console.log('   durée (s)           ', par(r => Math.round(r.t / r.j)));
  console.log('   ballons débloqués', B.pousses, 'sur', B.tirs, '| sauts retombés ballon en main', B.gardes, '| parties figées', B.figees, '| mots :', Object.entries(B.mots).sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x.join(' ')).join(', '));
}
// Le marteleur : il ne regarde rien. Doigt, souris ou touche : appuyer puis lever, à cadence fixe ou au hasard, avec ou sans glisser, à une hauteur fixe ; il tape aussi le ballon au rebond sans le viser.
const MARTEAUX = {
  'touches brèves, 0,13 s': { tenu: () => 0.13, trou: () => 0.13 }, 'tenu 0,8 s, cadence fixe': { tenu: () => 0.8, trou: () => 0.25 }, 'tenu 1 s, cadence lente': { tenu: () => 1, trou: () => 1 }, 'tenu 1,1 s, cadence lente': { tenu: () => 1.1, trou: () => 0.9 }, 'tenu 1,2 s, cadence lente': { tenu: () => 1.2, trou: () => 0.9 },
  'tenu 1,2 s, en cloche': { tenu: () => 1.2, trou: () => 0.9, arc: 2 }, 'au hasard, sans glisser': { tenu: () => 0.4 + alea(), trou: () => 0.05 + alea() * 0.3 }, 'au hasard, en glissant': { tenu: () => 0.4 + alea(), trou: () => 0.05 + alea() * 0.3, px: 22 }, 'automate, 1,1 s et 15 px à droite': { tenu: () => 1.1, trou: () => 0.3, fixe: 15 },
};
function marteler(n, M) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), {}); let bas = false, quand = 0.3, essai = 0; const vues = new Set();
  while (!s.fini && s.tr < 300) {
    if (s.tr >= quand) { if (!bas) { bas = true; quand = s.tr + M.tenu(); J.presser(s, M.arc === undefined ? 1 : M.arc); } else { bas = false; quand = s.tr + M.trou(); if (s.g) J.viser(s, M.fixe || (M.px ? gauss() * M.px : 0), M.px ? gauss() * M.px : 0); J.lever(s); } }
    if (s.tr >= essai) { essai = s.tr + 0.26; for (const b of s.balles) if (!vues.has(b) && J.claquable(b)) { vues.add(b); if (alea() < 0.25) J.claquer(s, b, alea()); } }
    J.unPas(s); s.evts.length = 0;
  }
  return s;
}
if (MODE === 'montee') {
  const cumul = []; console.log('niv | tirs | étapes | distances    | fonctions (neuve entre crochets)                                   | vert ±ms | durée s | sans faute | 1 petite | 2 petites | 1 raté (x coef)');
  for (let n = 0; n < 16; n++) { const p = J.plan(n), sc = o => { const s = partie(n, PILOTE, {}, vide(), false, o); return [J.score(s) / p.coef, s.tr, s.pts, s.reussi]; }, a = sc({}), mil = Math.floor(p.nb / 2), D = p.E.map(e => e[1]), S = new Set(p.E.map(e => e[3] || '').join('')), noms = { b: 'planche', r: 'rail', o: 'or', m: 'pile', l: 'gaine', a: 'monte-charge', c: 'contreur', k: 'course', p: 'passe', v: 'vent', d: 'contre-attaque' }; const L = [...S].map(c => noms[c]); if (p.g) L.push('gravité'); if (p.corde) L.push('corde'); else if (p.rival) L.push('rival'); const m = []; for (let i = 0; i < 60; i++) m.push(partie(n, PROFILS.moyen, {}, vide(), false).tr);
    console.log([String(n + 1).padStart(3), String(p.nb).padStart(4), String(p.E.length).padStart(6), (Math.min(...D) + ' à ' + Math.max(...D) + ' m').padEnd(12), ((p.neuf ? '[' + p.neuf + '] ' : '') + L.join(', ')).padEnd(66), String(Math.round(p.gv * 1000)).padStart(8), String(Math.round(med(m))).padStart(7), String(Math.round(a[0])).padStart(10), String(Math.round(sc({ [mil]: 'petite' })[0])).padStart(8), String(Math.round(sc({ [mil]: 'petite', [mil + 3]: 'petite' })[0])).padStart(9), String(Math.round(sc({ [mil]: 'rate' })[0])).padStart(6)].join(' | ') + (a[2] === p.max && a[3] ? '' : '   PILOTE : ' + a[2] + ' points sur ' + p.max)); }
  process.exit(0);
}
if (MODE === 'separe') {
  for (const n of SEUL >= 0 ? [SEUL] : [0, 3, 7, 11]) { const L = []; for (const nom in PROFILS) { const q = Array.from({ length: K }, () => J.score(partie(n, PROFILS[nom], {}, vide(), false)) / J.plan(n).coef).sort((a, b) => a - b), Q = x => Math.round(q[Math.floor(x * (K - 1))]); L.push(nom + ' ' + Q(0.25) + ' / ' + Q(0.5) + ' / ' + Q(0.75) + (nom === 'expert' ? ', égalités ' + Math.round(100 * (1 - new Set(q).size / K)) + ' %' : '')); } console.log('niveau ' + (n + 1) + ' (quartiles) : ' + L.join(' | ')); }
  const A = PROFILS.moyen, Z = PROFILS.adroit; console.log('un moyen qui progresse, niveau 4 : ' + [0, 0.25, 0.5, 0.75, 1].map(u => { const P = {}; for (const k in A) P[k] = A[k] + (Z[k] - A[k]) * u; return Math.round(med(Array.from({ length: K }, () => J.score(partie(3, P, {}, vide(), false)) / J.plan(3).coef))); }).join(' -> ')); process.exit(0);
}
if (MODE === 'marteleur') {
  for (const nom in MARTEAUX) { const L = []; for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 12); n++) { let g = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom]), v = J.score(s) / s.p.coef; g += s.reussi; t += v; mx = Math.max(mx, v); } L.push(Math.round(100 * g / K) + ' % ' + Math.round(t / K) + '/' + Math.round(mx)); } console.log(nom.padEnd(34), L.join(' | ')); }
  console.log('par niveau : réussite, score moyen / score le plus haut, ramenés à l\'échelle du niveau 1'); process.exit(0);
}
if (MODE === 'points') { for (const nom of Object.keys(PROFILS)) if (!process.argv[4] || process.argv[4] === nom) { console.log(nom); for (let n = 0; n < 16; n++) { const p = J.plan(n), q = Array.from({ length: K }, () => { const s = partie(n, PROFILS[nom], {}, vide(), false); return 100 * s.pts / p.max; }).sort((a, b) => a - b), Q = x => String(Math.round(q[Math.floor(x * (K - 1))])).padStart(3); console.log('  ' + String(n + 1).padStart(2), 'q', p.q.toFixed(2), '| 5 % ' + Q(0.05), '15 % ' + Q(0.15), '30 % ' + Q(0.3), '50 % ' + Q(0.5), '70 % ' + Q(0.7), '85 % ' + Q(0.85), '96 % ' + Q(0.96)); } } process.exit(0); }
for (const nom of Object.keys(PROFILS)) if (MODE === 'tous' || MODE === nom) profil(nom);
