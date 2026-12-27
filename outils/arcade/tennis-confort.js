// Banc de confort du tennis (retour du pharmacien, 27 décembre : enchaînement trop rapide, long de ligne difficile, coups longs qui sortent). Joueurs simulés, pas de vrais joueurs.
// Usage : node outils/arcade/tennis-confort.js rythme [parties : 20] [niveaux] [profils]   temps médian entre deux frappes du joueur, part de ses frappes qui sortent ou finissent au filet, longueur des échanges
//         node outils/arcade/tennis-confort.js ligne [parties : 12]                        long de ligne et croisés voulus : part qui tombe dans le couloir visé (RETARD=40 ou 80)
//         TENNIS=<fichier> mesure une autre version du jeu
const { creerJoueur, PROFILS, C } = require('./tennis-etalon.js'), [, , quoi = 'rythme', NB = quoi === 'ligne' ? 12 : 20, NV, PR] = process.argv, L = NV ? NV.split(',').map(v => v - 1) : [...Array(12).keys()], med = (T, u = 0.5) => { T.sort((a, b) => a - b); return T.length ? T[Math.min(T.length - 1, Math.floor(T.length * u))] : 0; };
const LAG = process.env.RETARD === undefined ? 0 : 0.04, partie = (n, p, vu, vise) => { const s = C.creer(n, 1 + Math.floor(Math.random() * 1e9)), f = creerJoueur(s, p, 0, vise); s.lag = LAG; C.lancer(s); while (!s.fini && s.tr < 600) { C.unPas(s); for (const e of s.evt.splice(0)) vu(e, s); f(); } return s; };
if (quoi === 'rythme') for (const q of (PR || 'maladroit,moyen,adroit').split(',')) for (const n of L) {
  const dt = [], ech = []; let nb = 0, hors = 0, filet = 0, t0 = -1, k = 0, vol = null, duree = [], g = 0; for (let i = 0; i < +NB; i++) {
    t0 = -1; k = 0; const s = partie(n, PROFILS[q], (e, s) => {
      if (e.nom === 'frappe' || e.nom === 'service' && s.v && !s.v.de && !s.v.auto) { nb++; if (t0 >= 0) dt.push(s.tr - t0); t0 = s.tr; k++; vol = s.v; }
      if (e.nom === 'frappe' || e.nom === 'service') { const b = s.v; if (b && !b.de && !b.auto && e.nom !== 'x') { if (b.bas) filet++; else if (!s.pr.dedans) hors++; } }
      if (/^(pour|perdu)$/.test(e.nom) || e.nom === 'bien' && s.T.eps && s.ep && s.ep.type !== 'survie') { if (k) ech.push(k); k = 0; if (!s.T.eps) t0 = -1; }
    }); duree.push(s.tr); g += s.reussi; }
  console.log(q.padEnd(9), String(n + 1).padStart(2), '| entre deux frappes', med(dt).toFixed(2), 's [' + med(dt, 0.1).toFixed(2) + ' à ' + med(dt, 0.9).toFixed(2) + '] | dehors', (100 * hors / nb).toFixed(1), '%, filet', (100 * filet / nb).toFixed(1), '% | échange', med(ech), 'frappes [90e ' + med(ech, 0.9) + '] | réussite', Math.round(100 * g / NB), '%, durée', Math.round(med(duree)), 's');
}
else for (const q of (PR || 'maladroit,moyen,adroit').split(',')) for (const [nom, sg] of [['long de ligne', 1], ['croisé', -1]]) {
  let n = 0, ok = 0, dehors = 0; for (const niv of [6, 7, 11]) for (let i = 0; i < +NB; i++) partie(niv, PROFILS[q], (e, s) => { if (e.nom !== 'frappe') return; const b = s.v; if (!s.visee || b.mou || b.type === 'amorti') return; n++; const bon = s.pr.dedans && b.x1 * s.visee > C.HW * 0.5; ok += bon; dehors += !s.pr.dedans; s.visee = 0; }, (s, c) => { const cote = c.x > 0 ? 1 : -1; s.visee = cote * sg; return [s.visee * (C.HW - 0.75), 9]; });
  console.log(q.padEnd(9), nom.padEnd(14), 'voulus', n, ': réussis', (100 * ok / n).toFixed(0), '%, dehors', (100 * dehors / n).toFixed(0), '%', process.env.RETARD ? '| retard ' + process.env.RETARD + ' ms' : '');
}
