// Étalon du basket de la salle d'arcade : des joueurs simulés (maladroit, moyen, adroit) enchaînent les niveaux jusqu'à l'échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs : imprécision de l'instant du lâcher et de la visée, temps mort entre deux tirs,
// lecture du vent, du cercle jaune et de la cible bleue, usage de la feinte et de la claquette.
// Usage : node outils/arcade/basket-etalon.js [parties par profil, 200 par défaut] [tous|maladroit|moyen|adroit] [niveau n : celui-là seul]
//         node outils/arcade/basket-etalon.js 60 marteleur [niveau] : ce que gagne celui qui martèle sans regarder, niveaux 1 à 12
//         node outils/arcade/basket-etalon.js 200 points [profil] : la répartition des points marqués à chaque niveau lancé seul, pour régler but et exc
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'basket.js'));
const J = PharmacoArcadeNiveaux.basket._coeur, K = +(process.argv[2] || 200), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let alea = mulberry(+(process.env.GRAINE || 11)); const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// sig : écart type de l'instant du lâcher (s) ; biais : retard moyen (s) ; px : écart type de la visée (pixels du jeu) ; entre : temps mort avant d'appuyer (s) ; oubli : part des tirs sans viser ;
// ant : erreur en plus sur le vent et le panier mobile (part du déplacement) ; feinte : part des défenseurs trompés ou attendus ; claque : part des rebonds repris ;
// lit : part des tirs où il suit la règle du lieu (zone allumée, code, ballon d'or attendu, compte du 21).
const PROFILS = {
  maladroit: { sig: 0.105, biais: 0.03, px: 9, entre: 0.7, oubli: 0.15, ant: 0.35, feinte: 0.3, claque: 0.08, lit: 0.35 },
  moyen: { sig: 0.072, biais: 0.015, px: 6.5, entre: 0.45, oubli: 0.04, ant: 0.22, feinte: 0.65, claque: 0.3, lit: 0.7 },
  adroit: { sig: 0.046, biais: 0, px: 4.4, entre: 0.3, oubli: 0, ant: 0.1, feinte: 0.93, claque: 0.6, lit: 0.95 },
};
const GAIN = J.REG.gain, MORT = J.REG.mort;
// Vaut-il mieux attendre un peu ? Le ballon d'or quand il reste du temps ; au 21, un panier qui ne fasse pas dépasser, et de préférence loin.
function patienter(s) {
  if (s.p.or) return s.or <= 0 && s.reste - J.restants(s) * 2.6 > 4;
  if (s.p.vingt) { const z = J.posP(s.p, s.t + 0.95)[1] / s.p.rail.az, v = z < -0.6 ? 5 : z < 0 ? 3 : z < 0.6 ? 2 : 1, r = 21 - s.cur; return v > r || r > 6 && v < 3; }
  return false;
}
function partie(n, P, memoire, bilan, elan, graine, reac, forme) {
  const s = J.creer(n, graine || 1 + Math.floor(alea() * 1e9), memoire, elan, reac), f = forme || Math.max(0.7, 1 + 0.15 * gauss()); let etat = 'attend', quand = 0.5 + alea() * 0.5, err = 0, vues = new Set();
  while (!s.fini && s.tr < 200) {
    if (!s.g && etat === 'saute') { etat = 'attend'; quand = s.tr + P.entre * (0.6 + 0.8 * alea()); }
    if (etat === 'attend' && s.tr >= quand && J.peutTirer(s) && !s.g && !(patienter(s) && alea() < P.lit && (quand = s.tr + 0.15))) {
      // Face à un défenseur : la feinte d'abord (il saute, on tire pendant qu'il retombe), ou un tir tout de suite.
      const garde = s.def.some(d => d.rep <= 0 && d.y <= 0 && d.feinte <= 0);
      J.presser(s); if (garde && !s.dunk && alea() < P.feinte) { etat = 'feinte'; quand = s.tr + 0.1; }
      else { etat = 'saute'; err = P.biais + gauss() * P.sig * f; s.vise0 = alea() < P.oubli; }
    } else if (etat === 'feinte' && s.tr >= quand) { J.lever(s); etat = 'attend'; quand = s.tr + 0.18 + 0.2 * alea(); }
    else if (etat === 'saute' && s.g && s.g.lache === null && s.g.t >= Math.max(0.24, s.tA + J.centre(s) + err)) {
      // La visée : ce qu'il faut glisser pour passer au centre (ou sur la cible bleue), à l'imprécision du doigt près.
      if (!s.vise0) { const v = J.visee(s, 0), suit = alea() < P.lit, bleu = !!v.J && !s.dunk && (suit ? s.code ? s.code[s.ico] : !!(s.zone && s.zone.bleu) : alea() < 0.5); const veut = bleu ? v.J.a : v.ah - v.pousse, rate = P.ant * gauss() * (Math.abs(v.pousse) + (s.p.rail ? 0.3 : 0)), px = (veut + rate - s.off) / GAIN; s.lx = Math.sign(px) * (Math.abs(px) + MORT) + gauss() * P.px * f; }
      J.lever(s); bilan.tirs++;
    }
    for (const b of s.balles) if (!vues.has(b) && J.claquable(b) && b.vy < 0.6 && b.y > 2.5) { vues.add(b); if (!s.g && alea() < P.claque) J.claquer(s, b, Math.min(1, Math.abs(gauss()) * P.px / 9)); }
    J.unPas(s); for (const e of s.evts) { if (e.k === 'contre') bilan.contres++; if (e.k === 'pousse') bilan.pousses++; if (e.k === 'garde') bilan.gardes++; } s.evts.length = 0;
  }
  bilan.figees += !s.fini; bilan.dunks += s.dunks; bilan.t += s.tr; if (memoire) memoire.serie = s.serie; return s;
}
const vide = () => ({ tirs: 0, contres: 0, pousses: 0, gardes: 0, dunks: 0, t: 0, figees: 0 });
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const PROFILS_E = Object.assign({ expert: { sig: 0.033, biais: 0, px: 3.2, entre: 0.24, oubli: 0, ant: 0.06, feinte: 0.97, claque: 0.72, lit: 0.98 } }, PROFILS);
module.exports = { J, partie, PROFILS, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(P, n, graine, sel, forme) { alea = mulberry(sel); const s = partie(n, P, {}, vide(), false, graine, sel * 31 + 7, forme); return { score: J.score(s), reussi: s.reussi, t: s.tr }; } } };
if (require.main !== module) return;
const medaille = v => v >= 2450 ? 4 : v >= 2250 ? 3 : v >= 1875 ? 2 : 1;                // sur l'échelle du niveau 1 ; niveau réussi seulement
function profil(nom) {
  const P = PROFILS[nom], NB = 18, T = Array.from({ length: NB }, () => ({ j: 0, g: 0, sc: 0, pts: 0, pan: 0, dir: 0, t: 0, tirs: 0, ctr: 0, dk: 0, med: [0, 0, 0, 0, 0] })), arret = Array(NB).fill(0), B = vide(), M = [0, 0, 0, 0, 0]; let dur = 0, total = 0, niv = 0;
  for (let i = 0; i < K; i++) {
    const mem = {}; let n = SEUL >= 0 ? SEUL : 0, elan = false;
    for (; n < 40; n++) { const t0 = B.tirs, c0 = B.contres, s = partie(n, P, mem, B, elan), sc = J.score(s), v = sc / s.p.coef, m = s.reussi ? medaille(v) : 0; elan = m >= 3; M[m]++; dur += s.tr + 6; total += sc; if (n < NB) { const r = T[n]; r.j++; r.g += s.reussi; r.med[m]++; r.sc += s.reussi ? v : 0; r.pts += s.pts; r.pan += s.st.paniers; r.dir += s.st.directs + s.st.planches; r.t += s.tr; r.dk += s.dunks; r.tirs += B.tirs - t0; r.ctr += B.contres - c0; } if (!s.reussi || SEUL >= 0) break; }
    arret[Math.min(NB - 1, n)]++; niv += n + 1;
  }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = f => T.map(r => r.j > 4 ? String(f(r)).padStart(5) : '    .').join(''), G = M.reduce((a, b) => a + b, 0), pc = x => Math.round(100 * x / G) + ' %';
  console.log(nom.padEnd(10), SEUL >= 0 ? '' : '| niveaux joués ' + (niv / K).toFixed(1) + ' | partie ' + (dur / K / 60).toFixed(1) + ' min | score moyen ' + Math.round(total / K) + ' | atteint le 3 : ' + att(3) + ' %, le 5 : ' + att(5) + ' %, le 8 : ' + att(8) + ' %');
  console.log('   médailles : manqué', pc(M[0]), '| bronze', pc(M[1]), '| argent', pc(M[2]), '| or', pc(M[3]), '| platine', pc(M[4]));
  console.log('   réussite (%)        ', par(r => Math.round(100 * r.g / r.j))); console.log('   score d\'une réussite', par(r => r.g ? Math.round(r.sc / r.g) : '-')); console.log('   or ou platine (%)   ', par(r => Math.round(100 * (r.med[3] + r.med[4]) / r.j)));
  console.log('   points              ', par(r => (r.pts / r.j).toFixed(0))); console.log('   paniers (% des tirs)', par(r => Math.round(100 * r.pan / Math.max(1, r.tirs)))); console.log('   parfaits (% des tirs)', par(r => Math.round(100 * r.dir / Math.max(1, r.tirs))).slice(1)); console.log('   tirs                ', par(r => (r.tirs / r.j).toFixed(0))); console.log('   dunks               ', par(r => (r.dk / r.j).toFixed(1))); console.log('   contres             ', par(r => (r.ctr / r.j).toFixed(1))); console.log('   durée (s)           ', par(r => Math.round(r.t / r.j)));
  console.log('   ballons débloqués', B.pousses, 'sur', B.tirs, '| sauts retombés ballon en main', B.gardes, '| parties figées', B.figees);
}
// Le marteleur : il ne regarde rien. Doigt, souris ou Espace : la même commande, appuyer puis lever, à cadence fixe ou au hasard, sans glisser, en glissant au hasard, ou au pixel près comme un automate ; il tape aussi le ballon au rebond sans le viser.
const MARTEAUX = {
  'touches brèves, 0,13 s': { tenu: () => 0.13, trou: () => 0.13 },
  'tenu 0,5 s, cadence fixe': { tenu: () => 0.5, trou: () => 0.3 },
  'tenu 0,8 s, cadence fixe': { tenu: () => 0.8, trou: () => 0.25 },
  'tenu 1 s, cadence fixe': { tenu: () => 1, trou: () => 0.2 },
  'tenu 1 s, cadence lente': { tenu: () => 1, trou: () => 1 },
  'tenu 1,1 s, cadence fixe': { tenu: () => 1.1, trou: () => 0.2 },
  'au hasard, sans glisser': { tenu: () => 0.2 + alea(), trou: () => 0.05 + alea() * 0.3 },
  'au hasard, en glissant': { tenu: () => 0.2 + alea(), trou: () => 0.05 + alea() * 0.3, px: 25 },
  'automate, 1 s et 15 px à droite': { tenu: () => 1, trou: () => 0.1, fixe: 15 },
};
function marteler(n, M) {
  const s = J.creer(n, 1 + Math.floor(alea() * 1e9), {}); let bas = false, quand = 0.3, essai = 0; const vues = new Set();
  while (!s.fini && s.tr < 200) {
    if (s.tr >= quand) { if (!bas) { bas = true; quand = s.tr + M.tenu(); J.presser(s); } else { bas = false; quand = s.tr + M.trou(); J.viser(s, M.fixe || (M.px ? gauss() * M.px : 0)); J.lever(s); } }
    if (s.tr >= essai) { essai = s.tr + 0.26; for (const b of s.balles) if (!vues.has(b) && J.claquable(b)) { vues.add(b); if (alea() < 0.25) J.claquer(s, b, alea()); } }
    J.unPas(s); s.evts.length = 0;
  }
  return s;
}
if (QUI === 'marteleur') {
  for (const nom in MARTEAUX) { const L = []; for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : 12); n++) { let g = 0, t = 0, mx = 0; for (let i = 0; i < K; i++) { const s = marteler(n, MARTEAUX[nom]), v = J.score(s) / s.p.coef; g += s.reussi; t += v; mx = Math.max(mx, v); } L.push(Math.round(100 * g / K) + ' % ' + Math.round(t / K) + '/' + Math.round(mx)); } console.log(nom.padEnd(32), L.join(' | ')); }
  console.log('par niveau : réussite, score moyen / score le plus haut, ramenés à l\'échelle du niveau 1'); process.exit(0);
}
if (QUI === 'points') { for (const nom of Object.keys(PROFILS)) if (!process.argv[4] || process.argv[4] === nom) { console.log(nom); for (let n = 0; n < 16; n++) { const B = vide(), q = Array.from({ length: K }, () => { const s = partie(n, PROFILS[nom], {}, B, false); return s.p.adv ? s.pts - s.adv + s.p.adv : s.pts; }).sort((a, b) => a - b), Q = x => q[Math.floor(x * (K - 1))], p = J.plan(n); console.log('  ' + String(n + 1).padStart(2), 'but', String(p.adv ? p.adv + 1 : p.but).padStart(3), 'exc', String(p.exc).padStart(3), '| 5 % ' + Q(0.05), '15 % ' + Q(0.15), '25 % ' + Q(0.25), '50 % ' + Q(0.5), '67 % ' + Q(0.67), '75 % ' + Q(0.75), '96 % ' + Q(0.96)); } } process.exit(0); }
for (const nom of Object.keys(PROFILS)) if (QUI === 'tous' || QUI === nom) profil(nom);
