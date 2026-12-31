// Étalonnage du judo d'arcade (arcade/jeux/judo.js) par simulation, sans navigateur : des joueurs simulés, au pavé, jouent les vraies partitions.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/judo-etalon.js montee [essais]    niveau par niveau : étapes, fonctions, vitesse, durée, score sans faute, avec une puis deux petites erreurs, puis les quatre profils
//         node outils/arcade/judo-etalon.js [parties]          la partie enchaînée : part des joueurs qui atteint chaque niveau, médailles
//         node outils/arcade/judo-etalon.js triche [parties]   marteleurs et gestes au hasard, au premier niveau et ensuite
//         node outils/arcade/judo-etalon.js retard [essais]    les profils avec un écran en retard de 0, 40 et 80 ms
//         node outils/arcade/judo-etalon.js progres [essais]   un joueur moyen dont la précision s'améliore
//         node outils/arcade/judo-etalon.js mort [essais]      temps mort : combien de temps, entre deux échanges, aucun geste n'a d'effet
//         node outils/arcade/judo-etalon.js bloque [essais]    40 niveaux au hasard ou sans rien toucher : tout finit, et le score ne monte que par ses « + points »
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JUDO || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'judo.js'));
const J = PharmacoArcadeNiveaux.judo._coeur, R = J.REG, PAS = R.pas, { lire } = J;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au premier appui (s) ; main : d'un appui au suivant ; bruit : écart sur l'instant du lâcher au vert, de la parade et de l'amorti ; sur : part des boutons et des sens justes ;
// lit : part des feintes et des poussées bien lues ; oubli : gestes qui ne partent pas ; trop : part des gardes fermées où il appuie trop tôt.
const PROFILS = {
  maladroit: { reac: 0.68, main: 0.5, bruit: 0.15, sur: 0.88, lit: 0.72, oubli: 0.05, trop: 0.1, tenue: 0.15 },
  moyen: { reac: 0.5, main: 0.36, bruit: 0.1, sur: 0.945, lit: 0.88, oubli: 0.02, trop: 0.05, tenue: 0.11 },
  adroit: { reac: 0.4, main: 0.27, bruit: 0.07, sur: 0.975, lit: 0.955, oubli: 0.006, trop: 0.02, tenue: 0.08 },
  expert: { reac: 0.33, main: 0.22, bruit: 0.05, sur: 0.99, lit: 0.985, oubli: 0.002, trop: 0.005, tenue: 0.055 },
};
const SANS_FAUTE = { reac: 0.3, main: 0.24, bruit: 0, sur: 1, lit: 1, oubli: 0, trop: 0, tenue: 0 };
// Un joueur simulé : il ne voit que ce qui est à l'écran, avec son délai. fautes : numéros d'échange où il se trompe une fois (projection lâchée trop tôt).
function pilote(p, f, o) {
  o = o || {}; const file = [], ret = o.retard || 0; let vu = '', num = -1, nE = '', erre = {}; const poser = (t, q) => file.push([t + ret, q]);
  const appuyer = (s, b, c, duree) => { if (c !== undefined) J.croix(s, c); J.appui(s, b); poser(s.t + (duree || 0.08) - ret, () => { J.lacher(s, b); J.croix(s, -1); }); };
  return s => {
    const A = s.a, e = s.rep + '/' + s.i, cle = e + '/' + A.etat + '/' + A.k + '/' + A.essai + '/' + A.sol.length + '/' + A.flip; if (e !== nE && s.i >= 0) { nE = e; num++; }
    if (cle !== vu) {
      vu = cle; const r = Math.max(0.17, p.reac * f + gauss() * p.bruit * 0.6), n = gauss() * p.bruit * f, L = s.L, nn = num, juste = alea() < p.sur;
      if (A.etat === 'garde' && alea() < p.trop) poser(s.t + 0.42, s => appuyer(s, 0));
      else if (A.etat === 'attaque') { if (alea() > p.oubli) { const quand = Math.max(s.t + r, s.t + A.dur - 0.13 + n); poser(quand, s => { J.appui(s, juste ? 2 : 0); J.lacher(s, juste ? 2 : 0); }); } }
      else if (A.etat === 'subi') { poser(s.t + A.chute.imp - 0.06 + n * 1.3, s => { J.appui(s, 2); J.lacher(s, 2); }); }
      else if (A.etat === 'sol' && A.sol.length) { const bon = A.sol[0], d = alea() < p.lit + (1 - p.lit) * 0.5 ? bon : 4 - bon; poser(s.t + R.sursaut + r, s => { J.croix(s, d); poser(s.t + 0.12 - ret, s => J.croix(s, -1)); }); }
      else if (A.etat === 'ouvert') {
        const G = lire[A.co.g[A.k]], b = juste ? G.b : L.boutons > 1 ? (G.b ? 0 : 1) : G.b, c = G.c === undefined || juste || alea() < 0.5 ? G.c : (G.c + 2) % 4, retient = Math.max(0, -A.te), erreur = o.fautes && o.fautes.includes(nn) && !erre[nn];
        if (G.t === 'projeter') {
          if (!A.flip) { if (alea() > p.lit) poser(s.t + A.dur * 0.45, s => appuyer(s, G.b, (G.c + 2) % 4)); } // trompé par la feinte
          else { const vise = A.dur * 1.0 + L.fen * 0.12, avant = Math.max(0, A.te); let quand = Math.max(s.t + r * 0.8, s.t + (A.te < 0 ? -A.te : 0) + vise - avant + n); if (erreur) { erre[nn] = 1; quand = s.t + A.dur * 0.35; } if (alea() > p.oubli) poser(quand, s => appuyer(s, b, c)); }
        } else { let att = (A.k ? p.main : Math.min(r, p.reac * 1.3)) * f * (1 + gauss() * 0.12) + (G.c !== undefined ? p.main * 0.4 : 0) + retient, duree = G.tenu ? Math.max(0.1, 0.75 * R.charge + gauss() * p.tenue) : 0; if (erreur && G.t === 'porter') { erre[nn] = 1; duree = 0.15; } if (alea() > p.oubli) poser(s.t + att, s => appuyer(s, b, c, duree)); }
      }
    }
    for (let i = 0; i < file.length; i++) if (s.t >= file[i][0]) { const q = file.splice(i--, 1)[0][1]; q(s); }
  };
}
const fini = s => { J.croix(s, -1); for (const b of [0, 1, 2]) J.lacher(s, b); }, gestes = (s, q) => { q < 4 ? J.croix(s, q) : J.appui(s, q - 4); };
const marteau = (cad, choix) => () => { let t = 0, m = 0; return s => { if (s.t >= t) { t = s.t + cad * (0.7 + alea() * 0.6); fini(s); for (const q of [].concat(choix(m++))) gestes(s, q); } }; }, un = L => () => L[Math.floor(alea() * L.length)];
const TRICHES = {
  'jaune 8 fois/s': marteau(0.125, () => 4), 'jaune 2 fois/s, croix à gauche': marteau(0.5, () => [3, 4]), 'jaune 1,2 fois/s, croix au hasard': marteau(0.8, () => [alea() < 0.5 ? 1 : 3, 4]), 'gauche, droite et jaune 3/s': marteau(0.33, () => [alea() < 0.5 ? 1 : 3, 4]),
  'trois boutons 10/s': marteau(0.1, m => 4 + m % 3), 'tout au hasard 2/s': marteau(0.5, un([0, 1, 2, 3, 4, 5, 6])), 'tout au hasard 5/s': marteau(0.2, un([0, 1, 2, 3, 4, 5, 6])), 'croix et bouton au hasard 4/s': marteau(0.25, () => [Math.floor(alea() * 4), 4 + Math.floor(alea() * 3)]), 'rien': () => () => {},
};
function manche(n, joue, mem) { const s = J.creer(n, 0, mem, mem.elan); let k = 0, somme = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); for (const [e, v] of s.evt) if (e === 'gain') somme += v.v; s.evt.length = 0; } s.somme = somme; mem.ret = s.ret; mem.elan = s.score >= 2250 * s.coef; return s; }
const med = (T, u) => { T = T.slice().sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor((u === undefined ? 0.5 : u) * (T.length - 1))]) : 0; }, col = (v, l) => String(v).padStart(l);
const [, , a1, a2, a3] = process.argv, facteur = () => Math.max(0.75, 1 + gauss() * 0.08);
const serie = (nom, n, K, o) => { const S = [], T = []; let r = 0, h = 0, m = 0; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], facteur(), o), {}); S.push(s.score / s.coef); T.push(s.t); r += s.reussi; h += s.eux; m += s.eux >= s.L.eux; } return { S, T, r: r / K, h: h / K, m: m / K }; };
if (a1 === 'montee') {
  const K = +a2 || 120; console.log('niv  étapes assauts boutons gestes  anneau   attaque  durée   sans faute  1 err.  2 err.   (scores ramenés au niveau 1 : 1 000 objectif, 1 875 argent, 2 250 or)');
  for (let n = 0; n < 14; n++) { const L = J.plan(n), T = serie('moyen', n, 24).T, e = L.etapes, G = L.lignes.reduce((a, l) => a + l.reduce((b, x) => b + x.co.appuis + x.sol.length, 0), 0), v = F => med(Array.from({ length: 9 }, (_, i) => { const s = manche(n, pilote(SANS_FAUTE, 1, { fautes: F.map(x => (x + i * 3) % (e - 1)) }), {}); return s.score / s.coef; })); console.log(col(n + 1, 3), col(e, 6), col(L.lignes.length, 6), col(L.boutons, 6), col(G, 8), col(L.tele.toFixed(2) + '+' + L.fen.toFixed(2), 11), col(L.teleA.toFixed(2), 7), col(med(T) + ' s', 7), col(v([]), 9), col(v([2]), 9), col(v([2, 7]), 7), '  ' + (n < 11 ? 'neuf : ' + (L.nouveau || 'Saisir, puis projeter à gauche ou à droite') + ' ; « ' + J.TECHNIQUES[L.neuf].nom + ' »' : L.titre)); }
  console.log('\nChaque niveau joué d\'office (' + K + ' essais) : réussite, score médian (10e-90e centile), chutes'); const plat = {}; for (const nom in PROFILS) { const P = [], T = []; for (let n = 0; n < 12; n++) { const q = serie(nom, n, K); T.push(...q.S); P.push(`${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)} (${med(q.S, 0.1)}-${med(q.S, 0.9)}) ${q.h.toFixed(1)}`); } plat[nom] = T; console.log(nom.padEnd(10), P.join(' | ')); }
  for (const nom in plat) { const T = plat[nom], pc = v => Math.round(1000 * T.filter(x => x >= v).length / T.length) / 10 + ' %'; console.log(nom.padEnd(10), 'argent', pc(1875) + ', or', pc(2250) + ', platine', pc(2450)); }
} else if (a1 === 'triche') {
  const K = +a2 || 200; for (const nom in TRICHES) { let r = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(0, TRICHES[nom](), {}); r += s.reussi; S.push(s.score); } const T = []; for (let n = 1; n < 7; n++) { let q = 0; for (let i = 0; i < 40; i++) q += manche(n, TRICHES[nom](), {}).reussi; T.push((n + 1) + ':' + Math.round(100 * q / 40) + '%'); } console.log(nom.padEnd(36), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, médiane', med(S), 'meilleur', Math.max(...S), '| ensuite', T.join(' ')); }
} else if (a1 === 'retard') {
  for (const nom in PROFILS) for (const retard of [0, 0.04, 0.08]) console.log(nom.padEnd(10), (retard * 1000 + ' ms').padStart(6), [0, 2, 4, 7, 10].map(n => { const q = serie(nom, n, +a2 || 100, { retard }); return `${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)}`; }).join(' | '));
} else if (a1 === 'progres') {
  for (let k = 0; k <= 5; k++) { const p = {}, a = PROFILS.moyen, b = PROFILS.expert; for (const c in a) p[c] = a[c] + (b[c] - a[c]) * k / 5; PROFILS.essai = p; console.log('précision', k + '/5', [0, 3, 6, 9].map(n => { const q = serie('essai', n, +a2 || 120); return `niveau ${n + 1} : ${med(q.S)}`; }).join(' | ')); }
} else if (a1 === 'mort') { // libre : saisir (dès la fin de l'élan), l'étape en cours, l'attaque, la chute à amortir, le sol
  const libre = s => { const A = s.a; return A.etat === 'garde' ? A.dur - A.te < R.tampon : A.etat === 'ouvert' || A.etat === 'attaque' || A.etat === 'sol' && A.te >= 0 || A.etat === 'subi' && !A.chute.tape || A.etat === 'repos'; };
  const K = +a2 || 20; for (const nom in PROFILS) { const T = []; for (let n = 0; n < 11; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 0, {}), jo = pilote(PROFILS[nom], 1); let seul = 0, k = 0; while (!s.fini && k++ < 60000) { jo(s); J.pas(s, PAS); s.evt.length = 0; if (libre(s) || s.a.etat === 'salut') { if (seul) T.push(seul); seul = 0; } else seul += PAS; } } const q = u => { T.sort((a, b) => a - b); return T[Math.floor(u * (T.length - 1))].toFixed(2); }; console.log(nom.padEnd(10), 'temps sans geste utile entre deux échanges : médian', q(0.5), 's, 95e centile', q(0.95), 's, le plus long', q(1), 's'); }
} else if (a1 === 'bloque') {
  const K = +a2 || 4; let plus = 0, ko = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['tout au hasard 2/s', 'rien', 'jaune 8 fois/s', 'moyen', 'expert']) { const s = manche(n, PROFILS[nom] ? pilote(PROFILS[nom], 1) : TRICHES[nom](), {}); if (!s.fini || s.somme !== s.score || !Number.isInteger(s.score) || s.score > 3000 * s.coef || !isFinite(s.score)) ko++; plus = Math.max(plus, s.t); } console.log('plus longue manche :', plus.toFixed(0), 's | anomalies (manche sans fin, score différent de la somme des « + points ») :', ko);
} else {
  const K = +a1 || 200; for (const nom in PROFILS) { if (a2 && a2 !== nom) continue;
    const tout = [], att = Array(16).fill(0); let temps = 0, pts = 0; for (let i = 0; i < K; i++) { const f = facteur(), mem = {}; for (let n = 0; n < 20; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem); temps += s.t; pts += s.score; if (!s.reussi) break; tout.push(s.score / s.coef); } }
    const pc = v => Math.round(1000 * tout.filter(x => x >= v).length / tout.length) / 10 + ' %'; console.log(nom.padEnd(10), 'durée', Math.round(temps / K) + ' s | score', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' ')); console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450));
  }
}
