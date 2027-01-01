// Étalonnage de la boxe d'arcade (arcade/jeux/boxe.js) par simulation, sans navigateur : des joueurs simulés jouent par les six boutons, un bouton par geste.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/boxe-etalon.js montee [essais]    niveau par niveau : étapes, fonctions, vitesse, durée, score sans faute, avec une puis deux petites erreurs, puis les quatre profils
//         node outils/arcade/boxe-etalon.js [parties]          la partie enchaînée : part des joueurs qui atteint chaque niveau, médailles
//         node outils/arcade/boxe-etalon.js calage [essais]   recalcule la table PALIERS du jeu (or, première erreur, sans-faute, sans-faute précis)
//         node outils/arcade/boxe-etalon.js seuil [essais]    recalcule la table SEUIL (le brut de l'objectif) pour que le « pouce réel » réussisse chaque niveau à la fréquence visée
//         node outils/arcade/boxe-etalon.js triche [parties]   marteleurs et gestes au hasard, au premier niveau et ensuite
//         node outils/arcade/boxe-etalon.js retard [essais]    les profils avec un écran en retard de 0, 40 et 80 ms
//         node outils/arcade/boxe-etalon.js progres [essais]   un joueur moyen dont la précision s'améliore
//         node outils/arcade/boxe-etalon.js bloque [essais]    40 niveaux au hasard ou sans rien toucher : tout finit, et le score ne monte que par ses « + points »
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.BOXE || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'boxe.js'));
const J = PharmacoArcadeNiveaux.boxe._coeur, PAS = J.REG.pas, { lire, PARADE, REG, boutonRel } = J;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste fait (s) ; bruit : son écart ; lit : part des coups bien lus ; avance : esquive visée avant l'arrivée du coup ; ouvre, main : premier appui, puis entre deux appuis ;
// sur : part des appuis justes ; feinte : part des clins d'œil contrés ; trop : part des ouvertures où il frappe avant l'heure ; relance : part des relances tentées ; rythme : son écart sur l'anneau (s).
const PROFILS = {
  maladroit: { retard: 0, oubli: 0, reac: 0.62, bruit: 0.13, lit: 0.83, avance: 0.4, ouvre: 0.5, main: 0.42, sur: 0.86, feinte: 0.4, relance: 0.6, rythme: 0.13, trop: 0.1, tenue: 0.16 },
  moyen: { retard: 0, oubli: 0, reac: 0.5, bruit: 0.095, lit: 0.9, avance: 0.32, ouvre: 0.42, main: 0.33, sur: 0.93, feinte: 0.65, relance: 0.85, rythme: 0.09, trop: 0.05, tenue: 0.12 },
  adroit: { retard: 0, oubli: 0, reac: 0.42, bruit: 0.065, lit: 0.96, avance: 0.24, ouvre: 0.34, main: 0.26, sur: 0.965, feinte: 0.86, relance: 0.96, rythme: 0.06, trop: 0.02, tenue: 0.085 },
  expert: { retard: 0, oubli: 0, reac: 0.35, bruit: 0.045, lit: 0.985, avance: 0.19, ouvre: 0.28, main: 0.21, sur: 0.985, feinte: 0.96, relance: 1, rythme: 0.038, trop: 0.005, tenue: 0.06 },
};
const SANS_FAUTE = { reac: 0.4, bruit: 0, lit: 1, avance: 0.28, ouvre: 0.36, main: 0.26, sur: 1, feinte: 1, trop: 0, tenue: 0, relance: 1, rythme: 0, decale: 0.08 };
// Le sans-faute précis : gestes vifs, au bon moment, sans écart. C'est lui qui fixe le haut du barème.
const PRECIS = { reac: 0.3, bruit: 0, lit: 1, avance: 0.165, ouvre: 0.28, main: 0.19, sur: 1, feinte: 1, trop: 0, tenue: 0, relance: 1, rythme: 0 };
// Un joueur simulé : il ne voit que ce qui est à l'écran, avec son délai. fautes : petites erreurs imposées (numéros d'échange où un appui se trompe).
function pilote(p, f, o) {
  o = o || {}; const file = [], ret = o.retard || p.retard || 0; let vu = '', erre = {}; const poser = (t, q) => file.push([t + ret, q]), autre = (s, g) => { const L = s.bt.filter(x => x !== g); return L.length ? L[Math.floor(alea() * L.length)] : g; };
  const appuyer = (s, g, duree) => { J.appui(s, g); poser(s.t + (duree || 0.08) - ret, () => J.lacher(s, g)); };
  return s => {
    const A = s.a, cle = s.rep + '/' + s.i + '/' + A.etat + '/' + A.suite.length + '/' + A.k + '/' + (A.coup || 0) + '/' + A.milieu + '/' + A.rel + '/' + (A.ecole ? Math.floor(A.tw / 1.4) : '');
    if (cle !== vu) {
      vu = cle; const r = Math.max(0.18, p.reac * f + gauss() * p.bruit), oubli = p.oubli && alea() < p.oubli;
      if (A.etat === 'gonfle') {
        const q = A.att.q, fin = s.t + Math.max(0, A.att.tele - A.te), bon = PARADE[q];
        if (A.att.feinte) { if (alea() < p.feinte) poser(s.t + r * 1.1, s => appuyer(s, 0)); else if (alea() < 0.6) poser(s.t + r * 1.1, s => appuyer(s, bon)); }
        else if (!oubli) { const g = alea() < p.lit ? bon : autre(s, bon); poser(Math.max(s.t + r * (A.milieu ? 0.85 : 1), fin - p.avance + gauss() * p.bruit), s => appuyer(s, g, g === 5 ? 0.3 : 0.12)); if (!A.ecole && alea() < p.trop) poser(fin - 0.5, s => appuyer(s, 0)); }
      } else if (A.etat === 'relance') { if (alea() < p.relance) poser(s.t + Math.max(0.2, REG.relance[A.rel] + (p.decale || 0) + gauss() * p.rythme), s => { if (s.a.etat === 'relance') appuyer(s, boutonRel(s)); });
      } else if (A.etat === 'ouvert') {
        const c = lire[A.combo.g[A.k]], n = s.fait; let g = alea() < p.sur ? c.g : autre(s, c.g), rate = oubli; if (o.fautes && o.fautes.includes(n) && !erre[n]) { erre[n] = 1; g = [0, 1, 2].filter(x => x !== c.g && s.bt.includes(x)).pop(); if (g === undefined) rate = true; }
        if (!rate) poser(s.t + (A.k ? p.main : p.ouvre) * f * (1 + gauss() * 0.15), s => appuyer(s, g, c.tenu ? Math.max(0.1, 0.66 + gauss() * p.tenue) : 0));
      }
    }
    for (let i = 0; i < file.length; i++) if (s.t >= file[i][0]) { const q = file.splice(i--, 1)[0][1]; q(s); }
  };
}
const gestes = (s, g) => J.appui(s, g), fini = s => { for (let g = 0; g < 6; g++) J.lacher(s, g); };
const marteau = (cad, choix) => () => { let t = 0, m = 0; return s => { if (s.t >= t) { t = s.t + cad * (0.7 + alea() * 0.6); fini(s); gestes(s, choix(m++)); } }; }, un = L => () => L[Math.floor(alea() * L.length)];
const TRICHES = {
  'Direct 8 fois/s': marteau(0.125, () => 0), 'Direct et Crochet 10/s': marteau(0.1, m => m % 2), 'Direct, Crochet, Uppercut 8/s': marteau(0.125, m => m % 3), 'Reculer et Direct, 3/s': marteau(0.17, m => [3, 0][m % 2]), 'Reculer, Direct, Crochet, 4/s': marteau(0.25, m => [3, 0, 1][m % 3]),
  'tous les boutons, 2/s': marteau(0.5, un([0, 1, 2, 3, 4, 5])), 'tous les boutons, 5/s': marteau(0.2, un([0, 1, 2, 3, 4, 5])), 'tous les boutons, 10/s': marteau(0.1, un([0, 1, 2, 3, 4, 5])), 'les trois défenses et Direct, 5/s': marteau(0.2, m => [3, 0, 4, 0, 5, 0][m % 6]), 'garde tenue et Direct': () => { let t = 0; return s => { if (s.t >= t) { t = s.t + 0.6; J.appui(s, 0); J.lacher(s, 0); J.appui(s, 5); } }; }, 'rien': () => () => {},
};
function manche(n, joue, mem) { const s = J.creer(n, 0, mem, mem.elan); let k = 0, somme = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); for (const [e, v] of s.evt) if (e === 'gain') somme += v.v; s.evt.length = 0; } s.somme = somme; mem.elan = s.score >= 2250 * s.coef; return s; }
const med = (T, u) => { T = T.slice().sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor((u === undefined ? 0.5 : u) * (T.length - 1))]) : 0; }, col = (v, l) => String(v).padStart(l);
const [, , a1, a2] = process.argv, nouveaux = n => J.DESSINES[n].nouveau || 'Direct, Crochet, Reculer';
const serie = (nom, n, K, o) => { const S = [], T = []; let r = 0, h = 0; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.75, 1 + gauss() * 0.08), o), {}); S.push(s.score / s.coef); T.push(s.t); r += s.reussi; h += s.subis; } return { S, T, r: r / K, h: h / K }; };
if (a1 === 'montee') {
  const K = +a2 || 150; console.log('niv  étapes repr. boutons  signal   durée   sans faute  1 err.  2 err.  précis  1 err.   (scores ramenés au niveau 1 : 1 000 objectif, 1 875 argent, 2 250 or)');
  for (let n = 0; n < 14; n++) { const L = J.tour(n), T = serie('moyen', n, 40).T, H1 = [...L.lignes.flat().keys()].filter(i => !L.lignes.flat()[i].ecole), e = L.etapes, v = (F, p) => med(Array.from({ length: 9 }, (_, i) => { const s = manche(n, pilote(p || SANS_FAUTE, 1, { fautes: F.map(x => H1[(x + i * 3) % (H1.length - 1)]) }), {}); return s.score / s.coef; })); console.log(col(n + 1, 3), col(e, 6), col(L.lignes.length, 5), col(L.bt.length, 6), col(L.tele.toFixed(2) + '/' + L.tele2.toFixed(2), 13), col(med(T) + ' s', 6), col(v([]), 9), col(v([2]), 9), col(v([2, 5]), 7), col(v([], PRECIS), 8), col(v([2], PRECIS), 7), '  ' + (n < 10 ? 'neuf : ' + nouveaux(n) + ' ; « ' + J.COMBOS[L.neuf].nom + ' »' : L.titre)); }
  console.log('\nChaque niveau joué d\'office (' + K + ' essais) : réussite, score médian (10e-90e centile)'); const plat = {}; for (const nom in PROFILS) { const P = [], T = []; for (let n = 0; n < 12; n++) { const q = serie(nom, n, K); T.push(...q.S); P.push(`${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)} (${med(q.S, 0.1)}-${med(q.S, 0.9)}) ${q.h.toFixed(1)} reçus`); } plat[nom] = T; console.log(nom.padEnd(10), P.join(' | ')); }
  for (const nom in plat) { const T = plat[nom], pc = v => Math.round(100 * T.filter(x => x >= v).length / T.length) + ' %'; console.log(nom.padEnd(10), 'argent', pc(1875) + ', or', pc(2250) + ', platine', pc(2450)); }
} else if (a1 === 'calage') { // la table PALIERS du jeu : à refaire dès qu'un barème, une partition ou une vitesse change
  const K = +a2 || 160, T = []; for (let n = 0; n < 13; n++) {
    const L1 = J.tour(n).lignes.flat(), un = [...L1.keys()].filter(i => !L1[i].ecole), brut = (p, F) => { const s = manche(n, pilote(p, 1, { fautes: F }), {}); return s.brut / s.coef; }, deux = un.flatMap(i => un.filter(k => k > i).map(k => brut(SANS_FAUTE, [i, k]))), net = []; let N = 0;
    for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS.expert, Math.max(0.75, 1 + gauss() * 0.08)), {}); if (s.nets === s.L.etapes) net.push(s.brut / s.coef); }
    const u = Math.max(...un.map(i => brut(PRECIS, [i]))), z = brut(PRECIS, []); T.push([n < 2 ? Math.min(2250, med(deux, 0.15)) : 2250, Math.round(u), Math.round(Math.max(u + 10, Math.min(z - 15, med(net, 0.72)))), Math.round(z)]); console.log(n + 1, T[n].join(' '), '| expert sans faute', net.length + '/' + K);
  } console.log('const PALIERS = ' + JSON.stringify(T).replace(/,/g, ', ') + ';');
} else if (a1 === 'seuil') { // le brut que dépasse, à la fréquence visée, le « pouce réel » (même recette que outils/arcade/etoiles.js : maladroit, plus lent, un appui sur huit oublié, 80 ms de retard)
  const VISE = [97, 93, 82, 70, 57, 46, 38, 30, 23, 17, 14, 12, 10], m = PROFILS.maladroit; PROFILS.pouce = Object.assign({}, m, { bruit: m.bruit * 1.25, retard: 0.08, oubli: 0.125 }); const T = [];
  for (let n = 0; n < 13; n++) { const B = Array.from({ length: +a2 || 600 }, () => { const s = manche(n, pilote(PROFILS.pouce, Math.max(0.75, 1 + gauss() * 0.08)), {}); return s.brut / s.coef; }); T.push(Math.min(1900, Math.max(500, med(B, 1 - VISE[n] / 100)))); console.log(n + 1, 'visé', VISE[n] + ' %, brut', med(B, 1 - VISE[n] / 100), 'médian', med(B), 'expert', med(serie('expert', n, 60).S)); } console.log('const SEUIL = ' + JSON.stringify(T).replace(/,/g, ', ') + ';');
} else if (a1 === 'triche') {
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(0, TRICHES[nom](), {}); r += s.reussi; S.push(s.score); } const T = []; for (let n = 1; n < 6; n++) { let q = 0; for (let i = 0; i < 40; i++) q += manche(n, TRICHES[nom](), {}).reussi; T.push((n + 1) + ':' + Math.round(100 * q / 40) + '%'); } console.log(nom.padEnd(40), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, médiane', med(S), 'meilleur', Math.max(...S), '| ensuite', T.join(' ')); }
} else if (a1 === 'retard') {
  for (const nom in PROFILS) for (const retard of [0, 0.04, 0.08]) console.log(nom.padEnd(10), (retard * 1000 + ' ms').padStart(6), [0, 2, 4, 7, 9].map(n => { const q = serie(nom, n, +a2 || 150, { retard }); return `${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)}`; }).join(' | '));
} else if (a1 === 'progres') {
  for (let k = 0; k <= 5; k++) { const p = {}, a = PROFILS.moyen, b = PROFILS.expert; for (const c in a) p[c] = a[c] + (b[c] - a[c]) * k / 5; PROFILS.essai = p; console.log('précision', k + '/5', [0, 3, 6, 9].map(n => { const q = serie('essai', n, +a2 || 200); return `niveau ${n + 1} : ${med(q.S)}`; }).join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let plus = 0, ko = 0, calme = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['tous les boutons, 2/s', 'rien', 'garde tenue et Direct', 'moyen']) { const s = manche(n, nom === 'moyen' ? pilote(PROFILS.moyen, 1) : TRICHES[nom](), {}); if (!s.fini || s.somme !== s.score || !Number.isInteger(s.score) || s.score > 3000 * s.coef) ko++; plus = Math.max(plus, s.t); calme = Math.max(calme, s.L.pause); } console.log('plus longue manche :', plus.toFixed(0), 's | plus longue pause de garde :', calme.toFixed(2), 's | anomalies (manche sans fin, score différent de la somme des « + points ») :', ko);
} else {
  const K = +a1 || 400; for (const nom in PROFILS) {
    const tout = [], att = Array(16).fill(0); let temps = 0, pts = 0; for (let i = 0; i < K; i++) { const f = Math.max(0.75, 1 + gauss() * 0.08), mem = {}; for (let n = 0; n < 25; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem); temps += s.t; pts += s.score; if (!s.reussi) break; tout.push(s.score / s.coef); } }
    const pc = v => Math.round(100 * tout.filter(x => x >= v).length / tout.length) + ' %'; console.log(nom.padEnd(10), 'durée', Math.round(temps / K) + ' s | score', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' ')); console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450));
  }
}
