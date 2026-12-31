// Étalonnage de l'escrime d'arcade (arcade/jeux/escrime.js) par simulation, sans navigateur : des joueurs simulés jouent par la croix et les boutons.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/escrime-etalon.js montee [essais]    niveau par niveau : étapes, appuis, fonctions, vitesse, durée, score sans faute, avec une puis deux petites erreurs, puis les quatre profils
//         node outils/arcade/escrime-etalon.js [parties]          la partie enchaînée : part des joueurs qui atteint chaque niveau, médailles
//         node outils/arcade/escrime-etalon.js triche [parties]   marteleurs et gestes au hasard, au premier niveau et ensuite
//         node outils/arcade/escrime-etalon.js retard [essais]    les profils avec un écran en retard de 0, 40 et 80 ms
//         node outils/arcade/escrime-etalon.js progres [essais]   un joueur moyen dont la précision s'améliore
//         node outils/arcade/escrime-etalon.js bloque [essais]    40 niveaux au hasard ou sans rien toucher : tout finit, et le score ne monte que par ses « + points »
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.ESCRIME ? require('path').resolve(process.env.ESCRIME) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'escrime.js'));
const J = PharmacoArcadeNiveaux.escrime._coeur, PAS = J.REG.pas, { lire } = J, NB = J.DESSINES.length;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste fait (s) ; bruit : son écart ; lit : part des attaques bien lues ; avance : défense visée avant l'arrivée du coup ; ouvre, main : premier appui, puis entre deux appuis ;
// ose : part des choix osés ; bouge : part des attentes où il marche sans raison ; sur : part des appuis justes ; feinte : part des feintes attendues ; trop : part des ouvertures où il touche avant l'heure ; tenue : écart sur le lâcher de la fente.
const PROFILS = {
  maladroit: { reac: 0.62, bruit: 0.13, lit: 0.85, avance: 0.4, ouvre: 0.5, main: 0.42, sur: 0.87, feinte: 0.45, trop: 0.1, tenue: 0.16, ose: 0.15, bouge: 0.25 },
  moyen: { reac: 0.5, bruit: 0.095, lit: 0.915, avance: 0.32, ouvre: 0.42, main: 0.33, sur: 0.935, feinte: 0.7, trop: 0.05, tenue: 0.12, ose: 0.35, bouge: 0.2 },
  adroit: { reac: 0.42, bruit: 0.065, lit: 0.965, avance: 0.24, ouvre: 0.34, main: 0.26, sur: 0.968, feinte: 0.88, trop: 0.02, tenue: 0.085, ose: 0.6, bouge: 0.15 },
  expert: { reac: 0.35, bruit: 0.045, lit: 0.987, avance: 0.19, ouvre: 0.28, main: 0.21, sur: 0.987, feinte: 0.97, trop: 0.005, tenue: 0.06, ose: 0.85, bouge: 0.1 },
};
const SANS_FAUTE = { reac: 0.4, bruit: 0, lit: 1, avance: 0.2, ouvre: 0.36, main: 0.28, sur: 1, feinte: 1, trop: 0, tenue: 0, ose: 1, bouge: 0 };
// Un joueur simulé : il ne voit que ce qui est à l'écran, avec son délai, et n'agit que par la croix et les boutons. fautes : petites erreurs imposées (numéros de phrase où un appui se trompe).
function pilote(p, f, o) {
  o = o || {}; const file = [], ret = o.retard || 0; let vu = '', erre = {}; const poser = (t, q) => file.push([t + ret, q]), lever = (s, t) => poser(t, s => J.croix(s, -1));
  const appuyer = (s, c, juste) => { const d = juste === 'croix' ? undefined : c.d, tenue = c.tenu ? Math.max(0.1, milieu(s) + gauss() * p.tenue) : 0.08; if (d !== undefined) J.croix(s, d); J.appui(s, juste === 'bouton' ? (c.b + 1) % s.L.boutons : c.b); poser(s.t + tenue - ret, s => J.lacher(s, c.b)); lever(s, s.t + 0.12 - ret); };
  const milieu = s => { const z = J.zoneDe(s); return (z[0] + z[1]) / 2 * J.REG.charge / J.vitesse(s); };
  const defendre = (s, q, quand, fin) => { // la bonne défense pour ce qu'il a cru lire
    if (q === 'v') { poser(Math.max(s.t + 0.1, quand - 0.12), s => J.croix(s, 1)); lever(s, fin + 0.15); } else if (q === 'r' || q === 'e' || s.L.boutons < 3) { poser(quand, s => J.croix(s, q === 'e' ? 2 : 3)); lever(s, quand + 0.12); } else { const d = q === 'h' ? 0 : 2; poser(quand - 0.07, s => J.croix(s, d)); poser(quand, s => { J.appui(s, 2); J.lacher(s, 2); }); lever(s, quand + 0.12); } };
  return s => {
    const A = s.a, cle = s.rep + '/' + s.i + '/' + A.etat + '/' + A.k + '/' + (A.reprise ? 1 : 0);
    if (cle !== vu) {
      vu = cle; const r = Math.max(0.18, p.reac * f + gauss() * p.bruit);
      if (A.etat === 'cherche') poser(s.t + r, s => { if (s.a.etat === 'cherche') J.croix(s, 1); });
      else if (A.etat === 'arme' && A.att.vrai === 'c') { if (alea() < p.lit) { const fin = s.t + A.att.tele; poser(Math.max(s.t + r, fin - p.avance * 0.5 + gauss() * p.bruit), s => { J.appui(s, 0); J.lacher(s, 0); }); } if (alea() < p.trop) poser(s.t + A.att.tele * 0.4, s => { J.appui(s, 0); J.lacher(s, 0); }); }
      else if (A.etat === 'fer') { for (let k = 1; k < 9; k++) if (alea() < 0.5 + p.sur / 2) poser(s.t + k * A.fer.per + gauss() * p.bruit * 0.6 - ret * (p.main < 0.3 ? 0.5 : 0), s => { if (s.a.etat === 'fer') { J.appui(s, 0); J.lacher(s, 0); } }); }
      else if (A.etat === 'arme') {
        if (s.moi.cran >= 0) lever(s, s.t + 0.15); const T = A.att, fin = s.t + T.tele, attend = !T.feinte || alea() < p.feinte, base = T.feinte && attend ? s.t + T.change : s.t, vrai = attend ? T.vrai : T.q, autres = { h: 'br', b: 'he', r: 'hb', e: 'bh', v: 'rh' }[vrai], q = alea() < p.lit ? vrai : autres[Math.floor(alea() * autres.length)];
        defendre(s, q, Math.max(base + r * (A.k ? 0.9 : 1), fin - p.avance + gauss() * p.bruit), fin); if (alea() < p.trop) poser(fin - 0.5, s => { J.appui(s, 0); J.lacher(s, 0); });
      } else if (A.etat === 'ouvert') {
        if (s.moi.cran >= 0) lever(s, s.t + 0.1); const O = A.jeton.o, c = O[O.length > 1 && alea() < p.ose ? 1 : 0], n = s.fait; let juste = alea() < p.sur || (alea() < 0.5 && c.d === undefined && s.L.boutons < 2) ? true : c.d !== undefined && alea() < 0.6 ? 'croix' : s.L.boutons > 1 ? 'bouton' : true; if (o.fautes && o.fautes.includes(n) && !erre[n]) { erre[n] = 1; juste = s.L.boutons > 1 ? 'bouton' : c.d !== undefined ? 'croix' : 'rate'; }
        const attente = (A.k && A.ph.j[A.k - 1].type === 'att' ? p.main : p.ouvre) * f * (1 + gauss() * 0.15) + (c.d !== undefined ? p.main * 0.45 * f : 0); if (juste !== 'rate') poser(s.t + attente, s => appuyer(s, c, juste)); else poser(s.t + s.a.dur, () => {});
      } else if (A.etat === 'place' && alea() < p.bouge) { const d = alea() < 0.5 ? 1 : 3; poser(s.t + 0.1, s => J.croix(s, d)); lever(s, s.t + 0.1 + 0.4 * alea()); }
    }
    for (let i = 0; i < file.length; i++) if (s.t >= file[i][0]) { const q = file.splice(i--, 1)[0][1]; q(s); }
  };
}
const gestes = (s, q) => { q < 4 ? J.croix(s, q) : J.appui(s, q - 4); }, fini = s => { J.croix(s, -1); for (const b of [0, 1, 2]) J.lacher(s, b); };
const marteau = (cad, choix) => () => { let t = 0, m = 0; return s => { if (s.t >= t) { t = s.t + cad * (0.7 + alea() * 0.6); fini(s); gestes(s, choix(m++)); } }; }, un = L => () => L[Math.floor(alea() * L.length)];
const TRICHES = {
  'jaune 8 fois/s': marteau(0.125, () => 4), 'jaune 1 fois/s': marteau(1, () => 4), 'jaune et orange 10/s': marteau(0.1, m => 4 + m % 2), 'arrière, jaune en boucle, 3/s': marteau(0.33, m => m % 2 ? 4 : 3), 'arrière, jaune en boucle, 1,2/s': marteau(0.8, m => m % 2 ? 4 : 3), 'arrière, avant, jaune en boucle': marteau(0.3, m => [3, 1, 4][m % 3]),
  'tout au hasard 2/s': marteau(0.5, un([0, 1, 2, 3, 4, 5, 6])), 'tout au hasard 5/s': marteau(0.2, un([0, 1, 2, 3, 4, 5, 6])), 'arrière, avant et jaune au hasard 3/s': marteau(0.33, un([1, 3, 4])), 'haut, bleu, bas, bleu en boucle': marteau(0.25, m => [0, 6, 2, 6][m % 4]), 'rien': () => () => {},
};
function manche(n, joue, mem) { const s = J.creer(n, 0, mem, mem.elan); let k = 0, somme = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); for (const [e, v] of s.evt) if (e === 'gain') somme += v.v; s.evt.length = 0; } s.somme = somme; mem.elan = s.score >= 2250 * s.coef; return s; }
const med = (T, u) => { T = T.slice().sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor((u === undefined ? 0.5 : u) * (T.length - 1))]) : 0; }, col = (v, l) => String(v).padStart(l);
// Pour equite.js : même épreuve pour tous, seul le joueur simulé (sel) change.
module.exports = { J, PROFILS, pilote, manche, equite: { PROFILS, tirages: Array(NB).fill(0), jouer(p, n, graine, sel, forme) { g = sel; const s = manche(n, pilote(p, forme || Math.max(0.75, 1 + gauss() * 0.08)), {}); return { score: s.score, reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const [, , a1, a2] = process.argv, serie = (nom, n, K, o) => { const S = [], T = []; let r = 0, h = 0; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.75, 1 + gauss() * 0.08), o), {}); S.push(s.score / s.coef); T.push(s.t); r += s.reussi; h += s.subis; } return { S, T, r: r / K, h: h / K }; };
if (a1 === 'montee') {
  const K = +a2 || 150; console.log('niv  phrases appuis assauts boutons  signal   durée  phrase   sans faute  1 err.  2 err.   (scores ramenés au niveau 1 : étoiles à 1 000, 1 500, 2 000 et 2 450)');
  for (let n = 0; n < NB + 3; n++) { const L = J.tour(n), T = serie('moyen', n, 40).T, e = L.etapes, v = F => med(Array.from({ length: 9 }, (_, i) => { const s = manche(n, pilote(SANS_FAUTE, 1, { fautes: F.map(x => (x + i * 3) % (e - 1)) }), {}); return s.score / s.coef; })); console.log(col(n + 1, 3), col(e, 6), col(L.appuis, 6), col(L.lignes.length, 6), col(L.boutons, 7), col(L.tele.toFixed(2) + '/' + L.tele2.toFixed(2), 13), col(med(T) + ' s', 6), col((med(T) / e).toFixed(1) + ' s', 7), col(v([]), 9), col(v([2]), 9), col(v([2, 5]), 7), '  ' + (n < NB ? (L.nouveau || 'Rompre, avancer, toucher') + ' ; « ' + L.neuf + ' »' : L.titre)); }
  console.log('\nChaque niveau joué d\'office (' + K + ' essais) : réussite, score médian (10e-90e centile), touches reçues'); const plat = {}; for (const nom in PROFILS) { const P = [], T = []; for (let n = 0; n < NB; n++) { const q = serie(nom, n, K); T.push(...q.S); P.push(`${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)} (${med(q.S, 0.1)}-${med(q.S, 0.9)}) ${q.h.toFixed(1)}`); } plat[nom] = T; console.log(nom.padEnd(10), P.join(' | ')); }
  for (const nom in plat) { const T = plat[nom], pc = v => Math.round(100 * T.filter(x => x >= v).length / T.length) + ' %'; console.log(nom.padEnd(10), '2 étoiles', pc(1500) + ', 3 étoiles', pc(2000) + ', 4 étoiles', pc(2450)); }
} else if (a1 === 'triche') {
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(0, TRICHES[nom](), {}); r += s.reussi; S.push(s.score); } const T = []; for (let n = 1; n < 6; n++) { let q = 0; for (let i = 0; i < 40; i++) q += manche(n, TRICHES[nom](), {}).reussi; T.push((n + 1) + ':' + Math.round(100 * q / 40) + '%'); } console.log(nom.padEnd(40), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, médiane', med(S), 'meilleur', Math.max(...S), '| ensuite', T.join(' ')); }
} else if (a1 === 'retard') {
  for (const nom in PROFILS) for (const retard of [0, 0.04, 0.08]) console.log(nom.padEnd(10), (retard * 1000 + ' ms').padStart(6), [0, 2, 4, 7, 9].map(n => { const q = serie(nom, n, +a2 || 150, { retard }); return `${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)}`; }).join(' | '));
} else if (a1 === 'progres') {
  for (let k = 0; k <= 5; k++) { const p = {}, a = PROFILS.moyen, b = PROFILS.expert; for (const c in a) p[c] = a[c] + (b[c] - a[c]) * k / 5; PROFILS.essai = p; console.log('précision', k + '/5', [0, 3, 6, 9].map(n => { const q = serie('essai', n, +a2 || 200); return `niveau ${n + 1} : ${med(q.S)}`; }).join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let plus = 0, ko = 0, calme = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['tout au hasard 2/s', 'rien', 'haut, bleu, bas, bleu en boucle', 'moyen']) { const s = manche(n, nom === 'moyen' ? pilote(PROFILS.moyen, 1) : TRICHES[nom](), {}); if (!s.fini || s.somme !== s.score || !Number.isInteger(s.score) || s.score > 3000 * s.coef) ko++; plus = Math.max(plus, s.t); calme = Math.max(calme, s.L.pause); } console.log('plus longue manche :', plus.toFixed(0), 's | plus longue pause de garde :', calme.toFixed(2), 's | anomalies (manche sans fin, score différent de la somme des « + points ») :', ko);
} else {
  const K = +a1 || 400; for (const nom in PROFILS) {
    const tout = [], att = Array(16).fill(0); let temps = 0, pts = 0; const St = {}; for (let i = 0; i < K; i++) { const f = Math.max(0.75, 1 + gauss() * 0.08), mem = {}; for (let n = 0; n < 25; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem); temps += s.t; pts += s.score; const q = J.stats(s); for (const k in q) St[k] = (St[k] || 0) + q[k]; if (!s.reussi) break; tout.push(s.score / s.coef); } }
    const pc = v => Math.round(100 * tout.filter(x => x >= v).length / tout.length) + ' %'; console.log(nom.padEnd(10), 'durée', Math.round(temps / K) + ' s | score', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' ')); console.log('   niveaux réussis : 2 étoiles ou plus', pc(1500) + ', 3 ou plus', pc(2000) + ', 4', pc(2450), '|', Object.entries(St).map(([k, v]) => k + ' ' + (v / K).toFixed(1)).join(', '));
  }
}
