// Fabrique de grilles du casse-tête sur plan : pour un plan donné, tire une pose au hasard qui respecte les règles 1 et 4,
// puis cherche un indice vrai par suspect (et parfois pour la victime) jusqu'à obtenir une pose unique, résolue par déduction
// au niveau demandé. Les textes des indices se réécrivent ensuite à la main dans casse-tete.js ; le solveur revérifie tout.
//   node outils/casse-tete-fabrique.js <fichier plan .json> [essais] [graine]
// Le fichier plan : { n, plan, meubles, pieces, persos (sans règles), niveau: 1 | 2 | 3, poids: { type: poids } }.
const fs = require('fs');
const NOYAU = require('../casse-tete.js');
const { enumerer, deduire } = require('./casse-tete-solveur.js');

const def = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const essais = +(process.argv[3] || 3000);
let graine = +(process.argv[4] || 1);
const alea = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
const tirer = l => l[Math.floor(alea() * l.length)];

const P = NOYAU.preparer(Object.assign({}, def, { persos: def.persos.map(p => Object.assign({ regles: [] }, p)) }));
const n = P.n, ids = P.ids;
const BLOQ = new Set(def.meubles.join('').split('').filter(m => m !== '.' && m === m.toUpperCase()));
const SOL = new Set(def.meubles.join('').split('').filter(m => m !== '.' && m !== m.toUpperCase()));

function poseAuHasard() {
  for (let k = 0; k < (def.tirages || 10000); k++) {
    const lignes = [...Array(n).keys()].sort(() => alea() - .5), cols = [...Array(n).keys()].sort(() => alea() - .5);
    const pos = {}; let bon = true;
    ids.forEach((id, i) => { const r = lignes[i], c = cols[i]; if (!P.libre[r][c]) bon = false; pos[id] = [r, c]; });
    if (!bon) continue;
    const g = Object.assign({}, def, { persos: def.persos.map(p => Object.assign({ regles: [] }, p)) });
    if (!NOYAU.coupable(g, pos)) continue;
    // Pas plus de trois personnages dans une même pièce : la scène reste lisible.
    return pos;
  }
  throw new Error('aucune pose');
}

function vivier(pos, id) {
  const [r, c] = pos[id], pc = P.piece[r][c], l = [];
  const W = def.poids || {};
  const ajoute = (R, w) => { if ((w = (W[R.t] !== undefined ? W[R.t] : w)) > 0) l.push({ R, w }); };
  ajoute({ t: 'piece', p: id, v: pc }, 3);
  Object.keys(def.pieces).forEach(v => { if (v !== pc) ajoute({ t: 'pasPiece', p: id, v }, .4); });
  BLOQ.forEach(m => { if (NOYAU.voisinDe(P, r, c, m)) ajoute({ t: 'voisin', p: id, m }, 3); });
  if (SOL.has(P.meuble[r][c])) ajoute({ t: 'sur', p: id, m: P.meuble[r][c] }, 4);
  if (r === 0 || r === n - 1) ajoute({ t: 'ligne', p: id, v: r === 0 ? 0 : -1 }, 1.5);
  if (c === 0 || c === n - 1) ajoute({ t: 'colonne', p: id, v: c === 0 ? 0 : -1 }, 1.5);
  if (r === 0 || c === 0 || r === n - 1 || c === n - 1) ajoute({ t: 'bord', p: id }, .5);
  if (ids.every(o => o === id || P.piece[pos[o][0]][pos[o][1]] !== pc)) ajoute({ t: 'seul', p: id }, 2);
  ids.forEach(q => {
    if (q === id) return;
    const [s, d] = pos[q], pq = P.piece[s][d];
    // « Même pièce que la victime » désignerait le coupable d'emblée : écarté.
    if (!(pc === pq && (id === P.victime || q === P.victime))) ajoute({ t: pc === pq ? 'meme' : 'pasMeme', p: id, q }, pc === pq ? 2 : .6);
    ajoute({ t: r < s ? 'nord' : 'sud', p: id, q }, 1);
    ajoute({ t: c < d ? 'ouest' : 'est', p: id, q }, 1);
    if (Math.abs(r - s) === 1 && Math.abs(c - d) === 1) ajoute({ t: 'diag', p: id, q }, 2.5);
  });
  return l;
}
const pondere = l => { let s = l.reduce((a, x) => a + x.w, 0) * alea(); for (const x of l) if ((s -= x.w) <= 0) return x.R; return l[l.length - 1].R; };

const vus = [], rejets = { multiples: 0, nonDeduite: 0, niveau: {}, binaires: 0 };
for (let e = 0; e < essais; e++) {
  const pos = poseAuHasard();
  const viv = {}; ids.forEach(id => (viv[id] = vivier(pos, id)));
  // Montée de colline : chaque suspect reçoit un indice tiré au sort ; tant que plusieurs poses restent possibles, on retire
  // l'indice d'un personnage au hasard, gardé si le nombre de poses ne monte pas.
  const avecIndice = def.persos.map(p => p.role === 'suspect' || Boolean(def.indiceVictime && alea() < def.indiceVictime));
  // Un témoignage peut porter deux faits (probabilité def.doubles) ; on en essaie quelques-uns et on garde le plus serré.
  const tirage = id => { const a = pondere(viv[id]); if (!(def.doubles && alea() < def.doubles)) return [a]; let b = pondere(viv[id]); for (let k = 0; k < 6 && JSON.stringify(b) === JSON.stringify(a); k++) b = pondere(viv[id]); return JSON.stringify(b) === JSON.stringify(a) ? [a] : [a, b]; };
  let regs = def.persos.map((p, i) => avecIndice[i] ? tirage(p.id) : []);
  const fait = rs => Object.assign({}, def, { persos: def.persos.map((p, i) => Object.assign({}, p, { regles: rs[i] })) });
  let nb = enumerer(fait(regs), 400).length;
  for (let t = 0; t < (def.pas || 40) && nb > 1; t++) {
    const i = Math.floor(alea() * ids.length); if (!avecIndice[i]) continue;
    let mieux = null, mm = nb + 1;
    for (let k = 0; k < (def.choix || 5); k++) {
      const essai = regs.slice(); essai[i] = tirage(ids[i]);
      const m = enumerer(fait(essai), 400).length;
      if (m >= 1 && m < mm) { mm = m; mieux = essai; }
    }
    if (mieux && mm <= nb) { regs = mieux; nb = mm; }
  }
  if (nb !== 1) { rejets.multiples++; continue; }
  const g = fait(regs);
  const d = deduire(g);
  if (!d.resolu) { rejets.nonDeduite++; continue; }
  if (![].concat(def.niveau).includes(d.niveau)) { rejets.niveau[d.niveau] = (rejets.niveau[d.niveau] || 0) + 1; continue; }
  const cle = JSON.stringify(regs);
  if (vus.some(v => v.cle === cle)) continue;
  const types = regs.flat().map(R => R.t);
  const nbBin = types.filter(t => ['meme', 'nord', 'sud', 'ouest', 'est', 'diag', 'seul', 'pasMeme'].includes(t)).length;
  if (def.binaires && (nbBin < def.binaires[0] || nbBin > def.binaires[1])) { rejets.binaires++; continue; }
  const score = new Set(types).size * 3 + d.emplois[2] + d.emplois[3] * 2 + d.etapes.length / 4;
  vus.push({ cle, score, pos, g, d, coupable: NOYAU.coupable(g, pos) });
}
vus.sort((a, b) => b.score - a.score);
console.log(vus.length + ' grilles trouvées, rejets ' + JSON.stringify(rejets));
vus.slice(0, +(process.env.MONTRER || 3)).forEach(v => {
  console.log('\nscore ' + v.score.toFixed(1) + ', coupable ' + v.coupable + ', emplois ' + JSON.stringify(v.d.emplois) + ', étapes ' + v.d.etapes.length);
  const grille = []; for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) { const id = ids.find(i => v.pos[i][0] === r && v.pos[i][1] === c); s += id ? (id === P.victime ? '*' : id[0].toUpperCase()) : (P.libre[r][c] ? P.piece[r][c].toLowerCase() : '#'); } grille.push(s); }
  console.log(grille.join('\n'));
  v.g.persos.forEach(p => console.log('  ' + p.id + ' ' + JSON.stringify(p.regles)));
});
