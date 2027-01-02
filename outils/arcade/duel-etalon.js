// Étalonnage du tournoi des héros (arcade/jeux/duel.js) par simulation, sans navigateur : des joueurs simulés jouent par la croix et les quatre boutons, distance comprise, et choisissent leurs combos.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/duel-etalon.js montee [essais]    niveau par niveau : étapes, fonctions, vitesse, durée, score sans faute, avec une puis deux petites erreurs, puis les quatre profils
//         node outils/arcade/duel-etalon.js [parties]          la partie enchaînée : part des joueurs qui atteint chaque niveau, médailles
//         node outils/arcade/duel-etalon.js calage [essais] [de] [à]   recalcule la table PALIERS du jeu (or, première erreur, sans-faute, sans-faute précis)
//         node outils/arcade/duel-etalon.js triche [parties]   marteleurs et gestes au hasard, au premier niveau et ensuite
//         node outils/arcade/duel-etalon.js retard [essais]    les profils avec un écran en retard de 0, 40 et 80 ms
//         node outils/arcade/duel-etalon.js progres [essais]   un joueur moyen dont la précision s'améliore
//         node outils/arcade/duel-etalon.js bloque [essais]    40 niveaux au hasard ou sans rien toucher : tout finit, et le score ne monte que par ses « + points »
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.DUEL || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'duel.js'));
const J = PharmacoArcadeNiveaux.duel._coeur, PAS = J.REG.pas, { lire } = J;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste fait (s) ; bruit : son écart ; lit : part des coups bien lus ; garde : part des réponses où il se contente de la garde ; avance : esquive visée avant l'arrivée du coup ; ouvre, main : premier appui, puis entre deux appuis ;
// gros : part des pouvoirs tenus pour un gros tir ; tir : part des projectiles auxquels il répond par le pouvoir ; retard : délai de l'écran (s) ; sur : part des appuis justes ; ose : part des combos les plus longs ; feinte : part des feintes contrées ; trop : part des ouvertures où il frappe avant l'heure.
const PROFILS = {
  maladroit: { reac: 0.62, bruit: 0.13, lit: 0.83, garde: 0.6, avance: 0.4, ouvre: 0.55, main: 0.44, sur: 0.88, ose: 0.15, feinte: 0.4, trop: 0.1, gros: 0.25, tir: 0.5, retard: 0 },
  moyen: { reac: 0.5, bruit: 0.095, lit: 0.9, garde: 0.35, avance: 0.32, ouvre: 0.44, main: 0.34, sur: 0.94, ose: 0.45, feinte: 0.65, trop: 0.05, gros: 0.45, tir: 0.55, retard: 0 },
  adroit: { reac: 0.42, bruit: 0.065, lit: 0.96, garde: 0.12, avance: 0.24, ouvre: 0.34, main: 0.26, sur: 0.97, ose: 0.8, feinte: 0.86, trop: 0.02, gros: 0.75, tir: 0.65, retard: 0 },
  expert: { reac: 0.35, bruit: 0.045, lit: 0.985, garde: 0.03, avance: 0.19, ouvre: 0.28, main: 0.21, sur: 0.988, ose: 0.96, feinte: 0.96, trop: 0.005, gros: 0.95, tir: 0.75, retard: 0 },
};
const SANS_FAUTE = { reac: 0.4, bruit: 0, lit: 1, garde: 0, avance: 0.28, ouvre: 0.36, main: 0.26, sur: 1, ose: 1, feinte: 1, trop: 0, gros: 1, tir: 1 };
// Le sans-faute précis : gestes vifs, au bon moment, sans écart. C'est lui qui fixe le haut du barème.
const PRECIS = { reac: 0.3, bruit: 0, lit: 1, garde: 0, avance: 0.165, ouvre: 0.28, main: 0.19, sur: 1, ose: 1, feinte: 1, trop: 0, gros: 1, tir: 1 };
// Un joueur simulé : il ne voit que ce qui est à l'écran, avec son délai. fautes : petites erreurs imposées (numéros d'assaut où un appui se trompe). Le pouce gauche ne tient qu'une direction à la fois.
function pilote(p, f, o) {
  o = o || {}; const file = [], ret = o.retard || p.retard || 0; let vu = '', erre = {}, tenu = -1, marche = 0, cible = null; const poser = (t, q) => file.push([t + ret, q]), dir = (s, d) => { if (d !== tenu) { tenu = d; J.croix(s, d); } }, bref = (s, d, t) => { dir(s, d); poser(s.t + t - ret, s => { if (tenu === d) dir(s, -1); }); };
  const appuyer = (s, b, d, juste, duree) => { if (d !== undefined) bref(s, d, 0.12); J.appui(s, b); poser(s.t + (duree || 0.08) - ret, s => J.lacher(s, b)); };
  return s => {
    const A = s.a, cle = s.manche + '/' + s.i + '/' + A.etat + '/' + A.suite.length + '/' + A.k + '/' + A.erreurs;
    if (cle !== vu) {
      vu = cle; marche = 0; const r = Math.max(0.18, p.reac * f + gauss() * p.bruit), b = s.adv;
      const repondre = (fin, h, t0) => { const lu = alea() < p.lit, h2 = !lu ? ['haut', 'bas', 'mi'][Math.floor(alea() * 3)] : h !== 'mi' && alea() < p.garde ? 'mi' : h, bras = h2 === 'mi' || h2 === 'onde', quand = Math.max(t0, fin - p.avance * (bras ? 0.62 : 1) + gauss() * p.bruit * (bras ? 0.8 : 1)); poser(quand, s => h2 === 'haut' ? bref(s, 2, Math.max(0.16, fin - s.t + 0.14)) : h2 === 'bas' ? bref(s, 0, 0.1) : J.appui(s, h2 === 'onde' ? 3 : 2)); };
      if (A.etat === 'signe') {
        const fin = s.t + b.sig.T; if (b.sig.feinte) { if (alea() < p.feinte) poser(s.t + r * 1.1, s => appuyer(s, 0)); else if (alea() < 0.6) poser(s.t + r * 1.1, s => bref(s, b.sig.h === 'bas' ? 0 : 2, 0.2)); }
        else if (A.id === 'mur') poser(s.t + r, s => appuyer(s, alea() < p.lit ? 1 : 0)); // il se mure : le pied
        else if (A.id !== 'lance') { repondre(fin, b.sig.h, s.t + r); if (alea() < p.trop) poser(fin - 0.5, s => appuyer(s, 0)); }
      } else if (A.etat === 'vole') { const q = s.proj[0]; if (q) { const fin = s.t + (q.x - s.moi.x - s.moi.r - 6) / -q.vx; if (alea() < p.tir) { if (alea() < p.lit) poser(Math.max(s.t + 0.04, fin - 0.3 + gauss() * p.bruit), s => appuyer(s, 3)); } else if (alea() < 0.6) { if (alea() < p.lit) poser(Math.max(s.t + 0.05, fin - 0.1 + gauss() * p.bruit * 0.7), s => appuyer(s, 0)); } else repondre(fin, q.h, s.t + 0.05); } }
      else if (A.etat === 'etourdi') { if (alea() < p.lit) poser(s.t + Math.max(0.16, r * 0.8), s => appuyer(s, 0)); }
      else if (A.etat === 'ouvert') {
        if (!A.k || !A.choix.includes(cible)) { const V = A.choix.slice().sort((a, b) => (a === A.dernier) * 9 - (b === A.dernier) * 9 || b.appuis - a.appuis || J.vautCombo(b) - J.vautCombo(a)); const pl = s.L.plan[s.fait]; cible = p.ose === 1 && A.choix.includes(pl) ? pl : alea() < p.ose ? V[0] : alea() < 0.75 ? A.choix.slice().sort((a, b) => a.appuis - b.appuis)[0] : V[Math.floor(alea() * V.length)]; }
        if (o.seul) { marche = { t: s.t + p.ouvre * f + ret, loin: true, q: s => appuyer(s, 3, undefined, true, 0.5) }; return; } // celui qui ne fait que tirer
        const c = lire[cible.g[A.k]], n = s.fait; let juste = alea() < p.sur, faux = [1, 0, 2, 0][c.b]; if (o.fautes && o.fautes.includes(n) && !erre[n]) { const libre = [0, 1, 3].find(b => (A.k || b !== 3) && !A.choix.some(q => lire[q.g[A.k]].b === b)); if (libre !== undefined) { erre[n] = 1; juste = false; faux = libre; } } // une vraie faute : un bouton qu'aucun combo n'attend
        const attente = Math.max(0.04, (A.k ? p.main - 0.09 : p.ouvre) * f * (1 + gauss() * 0.15)) + (A.erreurs ? 0.25 : 0); marche = { t: s.t + attente + ret, por: c.por, loin: c.b === 3, q: s => appuyer(s, juste ? c.b : faux, undefined, true, c.b === 3 && juste && alea() < p.gros ? 0.45 + alea() * 0.12 : 0) };
      }
    }
    if (marche && s.t >= marche.t && A.etat === 'ouvert') { if (!A.k && !marche.loin && J.ecart(s) > J.portee(s, marche.por) - 6) dir(s, 1); else { if (tenu === 1) dir(s, -1); const q = marche.q; marche = 0; q(s); } }
    for (let i = 0; i < file.length; i++) if (s.t >= file[i][0]) { const q = file.splice(i--, 1)[0][1]; q(s); }
  };
}
const gestes = (s, q) => { q < 4 ? J.croix(s, q) : J.appui(s, q - 4); }, fini = s => { J.croix(s, -1); for (const b of [0, 1, 2, 3]) J.lacher(s, b); };
const marteau = (cad, choix) => () => { let t = 0, m = 0; return s => { if (s.t >= t) { t = s.t + cad * (0.7 + alea() * 0.6); fini(s); gestes(s, choix(m++)); } }; }, un = L => () => L[Math.floor(alea() * L.length)];
const TRICHES = {
  'jaune 8 fois/s': marteau(0.125, () => 4), 'jaune et orange 10/s': marteau(0.1, m => 4 + m % 2), 'garde et jaune 6/s': marteau(0.16, m => m % 2 ? 4 : 6), 'garde, jaune, jaune': marteau(0.2, m => [6, 4, 4][m % 3]), 'violet 6 fois/s': marteau(0.16, () => 7), 'violet 2 fois/s': marteau(0.5, () => 7), 'garde et violet 5/s': marteau(0.2, m => m % 2 ? 7 : 6), 'garde, jaune, violet': marteau(0.2, m => [6, 4, 7][m % 3]), 'garde, orange, orange, jaune': marteau(0.22, m => [6, 5, 5, 4][m % 4]), 'les quatre boutons au hasard 4/s': marteau(0.25, un([4, 5, 6, 7])), 'tout au hasard 2/s': marteau(0.5, un([0, 1, 2, 3, 4, 5, 6, 7])), 'tout au hasard 5/s': marteau(0.2, un([0, 1, 2, 3, 4, 5, 6, 7])),
  'haut, bas et jaune au hasard 3/s': marteau(0.33, un([0, 2, 4])), 'haut, bas et jaune au hasard 6/s': marteau(0.17, un([0, 2, 4])), 'toujours en bas puis jaune': marteau(0.3, m => m % 2 ? 4 : 2), 'saute et frappe': marteau(0.3, m => m % 2 ? 4 : 0), 'fuit en arrière': () => s => J.croix(s, 3), 'pare en boucle et jaune': marteau(0.31, m => m % 2 ? 4 : 6), 'rien': () => () => {},
};
function manche(n, joue, mem) { const s = J.creer(n, 0, mem.perso || 0, mem.elan); let k = 0, somme = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); for (const e of s.evt) if (e.e === 'points') somme += e.v; s.evt.length = 0; } s.somme = somme; s.coef = s.L.coef; mem.elan = s.score >= 2250 * s.coef; return s; }
const med = (T, u) => { T = T.slice().sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor((u === undefined ? 0.5 : u) * (T.length - 1))]) : 0; }, col = (v, l) => String(v).padStart(l);
const [, , a1, a2] = process.argv, nouveaux = n => J.DUELS[n].nouveau || 'Poing, Garde, Pouvoir, se déplacer';
const serie = (nom, n, K, o) => { const S = [], T = []; let r = 0, h = 0; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.75, 1 + gauss() * 0.08), o), {}); S.push(s.score / s.coef); T.push(s.t); r += s.reussi; h += s.st.subis; } return { S, T, r: r / K, h: h / K }; };
if (a1 === 'montee') {
  const K = +a2 || 150; console.log('niv  assauts manch. bout.  signal   durée   sans faute  1 err.  2 err.  précis  1 err.   (scores ramenés au niveau 1 : 1 000 objectif, 1 500, 2 000 et 2 450 : étoiles suivantes)');
  for (let n = 0; n < 14; n++) { const L = J.duel(n), T = serie('adroit', n, 20).T, e = L.etapes, v = (F, p) => med(Array.from({ length: 9 }, (_, i) => { const s = manche(n, pilote(p || SANS_FAUTE, 1, { fautes: F.map(x => (x + i * 3) % (e - 1)) }), {}); return s.score / s.coef; })); console.log(col(n + 1, 3), col(e, 6), col(L.manches, 5), col(L.boutons, 6), col(L.tele.toFixed(2) + '/' + L.tele2.toFixed(2), 13), col(med(T) + ' s', 6), col(v([]), 9), col(v([2]), 9), col(v([2, 5]), 7), col(v([], PRECIS), 8), col(v([2], PRECIS), 7), '  ' + (n < 10 ? 'neuf : ' + nouveaux(n) + ' ; « ' + J.COMBOS[L.neuf].nom + ' »' : L.titre)); }
  console.log('\nLes quatre héros, même joueur moyen, niveaux 3, 6 et 9 :', J.PERSOS.map((p, i) => p.nom + ' ' + [2, 5, 8].map(n => { const S = Array.from({ length: 40 }, () => manche(n, pilote(PROFILS.moyen, 1), { perso: i })); return med(S.map(s => s.score / s.L.coef)) + ' (' + Math.round(100 * S.filter(s => s.reussi).length / 40) + ' %)'; }).join(', ')).join(' | '));
  console.log('\nChaque niveau joué d\'office (' + K + ' essais) : réussite, score médian (10e-90e centile)'); const plat = {}; for (const nom in PROFILS) { const P = [], T = []; for (let n = 0; n < 12; n++) { const q = serie(nom, n, K); T.push(...q.S); P.push(`${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)} (${med(q.S, 0.1)}-${med(q.S, 0.9)}) ${q.h.toFixed(1)} reçus`); } plat[nom] = T; console.log(nom.padEnd(10), P.join(' | ')); }
  for (const nom in plat) { const T = plat[nom], pc = v => Math.round(100 * T.filter(x => x >= v).length / T.length) + ' %'; console.log(nom.padEnd(10), 'deux étoiles', pc(1500) + ', trois', pc(2000) + ', platine', pc(2450)); }
} else if (a1 === 'calage') { // la table PALIERS du jeu : à refaire dès qu'un barème, une partition ou une vitesse change
  const K = +a2 || 160, T = [], de = +(process.argv[4] || 1) - 1, a3 = +(process.argv[5] || 14); for (let n = de; n < a3; n++) {
    const e = J.duel(n).etapes, un = [...Array(e).keys()], brut = (p, F) => { const s = manche(n, pilote(p, 1, { fautes: F }), {}); return F.length && !s.st.faux ? 0 : s.brut / s.coef; }, deux = un.flatMap(i => un.filter(k => k > i).map(k => brut(SANS_FAUTE, [i, k]))), net = []; let N = 0;
    for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS.expert, Math.max(0.75, 1 + gauss() * 0.08)), {}); if (s.nets === s.L.etapes) net.push(s.brut / s.coef); }
    const u = Math.max(...un.map(i => brut(PRECIS, [i]))), z = brut(PRECIS, []), k = Math.max(u + 10, Math.min(z - 15, med(net, 0.72))); const sf = brut(SANS_FAUTE, []), or = Math.min(2250, Math.round(Math.max(0.88 * u, (sf - 0.77 * u) / 0.23))); /* l'or baisse s'il le faut : un sans-faute doit valoir environ 2 357 */ T.push([n < 2 ? Math.min(or, med(deux.filter(x => x), 0.15)) : or, Math.round(u), Math.round(k), Math.round(Math.max(z, k + 15))]); console.log(n + 1, T[n - de].join(' '), '| expert sans faute', net.length + '/' + K);
  } console.log('const PALIERS = ' + JSON.stringify(T).replace(/,/g, ', ') + ';');
} else if (a1 === 'triche') {
  for (const nom of ['moyen', 'adroit']) console.log(nom + ', bonnes réponses, mais le pouvoir seul à chaque ouverture : niveaux réussis', [0, 2, 4, 6, 8].map(n => { const q = serie(nom, n, 60, { seul: true }); return (n + 1) + ' : ' + Math.round(100 * q.r) + ' % (' + med(q.S) + ')'; }).join(' | '));
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(0, TRICHES[nom](), {}); r += s.reussi; S.push(s.score); } const T = []; for (let n = 1; n < 6; n++) { let q = 0; for (let i = 0; i < 40; i++) q += manche(n, TRICHES[nom](), {}).reussi; T.push((n + 1) + ':' + Math.round(100 * q / 40) + '%'); } console.log(nom.padEnd(40), 'niveau 1 réussi', (100 * r / K).toFixed(1) + ' %, médiane', med(S), 'meilleur', Math.max(...S), '| ensuite', T.join(' ')); }
} else if (a1 === 'retard') {
  for (const nom in PROFILS) for (const retard of [0, 0.04, 0.08]) console.log(nom.padEnd(10), (retard * 1000 + ' ms').padStart(6), [0, 2, 4, 7, 9].map(n => { const q = serie(nom, n, +a2 || 150, { retard }); return `${n + 1}: ${Math.round(100 * q.r)}% ${med(q.S)}`; }).join(' | '));
} else if (a1 === 'progres') {
  for (let k = 0; k <= 5; k++) { const p = {}, a = PROFILS.moyen, b = PROFILS.expert; for (const c in a) p[c] = a[c] + (b[c] - a[c]) * k / 5; PROFILS.essai = p; console.log('précision', k + '/5', [0, 3, 6, 9].map(n => { const q = serie('essai', n, +a2 || 200); return `niveau ${n + 1} : ${med(q.S)}`; }).join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let plus = 0, ko = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['tout au hasard 2/s', 'rien', 'garde et jaune 6/s', 'moyen']) { const s = manche(n, nom === 'moyen' ? pilote(PROFILS.moyen, 1) : TRICHES[nom](), {}); if (!s.fini || s.somme !== s.score || !Number.isInteger(s.score) || s.score > 3000 * s.coef) ko++; plus = Math.max(plus, s.t);  } console.log('plus long duel :', plus.toFixed(0), 's | anomalies (duel sans fin, score différent de la somme des « + points ») :', ko);
} else {
  const K = +a1 || 400; for (const nom in PROFILS) {
    const tout = [], att = Array(16).fill(0); let temps = 0, pts = 0; for (let i = 0; i < K; i++) { const f = Math.max(0.75, 1 + gauss() * 0.08), mem = {}; for (let n = 0; n < 25; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem); temps += s.t; pts += s.score; if (!s.reussi) break; tout.push(s.score / s.coef); } }
    const pc = v => Math.round(100 * tout.filter(x => x >= v).length / tout.length) + ' %'; console.log(nom.padEnd(10), 'durée', Math.round(temps / K) + ' s | score', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' ')); console.log('   niveaux réussis : deux étoiles', pc(1500) + ', trois', pc(2000) + ', platine', pc(2450));
  }
}
