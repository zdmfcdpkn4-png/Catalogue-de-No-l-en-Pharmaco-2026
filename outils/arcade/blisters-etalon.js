// Étalon du casse-blisters (salle d'arcade) : des joueurs simulés (maladroit, moyen, adroit) et des tricheurs enchaînent les ateliers jusqu'à l'échec.
// Ce sont des simulations, pas des mesures : retard de lecture, erreur sur le point de chute, vitesse de main, distractions, part de renvois visés.
// Chaque profil et chaque niveau seul tournent dans leur propre processus, en parallèle.
// Usage : node outils/arcade/blisters-etalon.js [parties par profil, 100 par défaut] [profil, ou tous, ou montee] [niveau seul]
//         node outils/arcade/blisters-etalon.js 100 table        chaque niveau joué à part, quel que soit le précédent
// La graine de chaque niveau vient de la formule du socle, relue dans arcade/socle.js : les joueurs simulés reçoivent le tirage du vrai jeu.
const socle = globalThis.PharmacoSocle; delete globalThis.PharmacoSocle;       // sans socle, le jeu n'exporte que son cœur
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'blisters.js'));
globalThis.PharmacoSocle = socle || { W: 360, graineNiveau: Function(require('fs').readFileSync(require('path').join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')() };
const K = +(process.argv[2] || 100), QUI = process.argv[3] || 'tous', SEUL = process.argv[4] ? +process.argv[4] - 1 : -1;
let tire = J.mulberry(+(process.env.GRAINE || 11)); const alea = () => tire(), gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig : erreur (px) sur le point de chute, par seconde qu'il reste avant l'arrivée ; base : erreur au contact ; lire : temps entre deux lectures ;
// vu : temps de réaction après un rebond ; l'erreur croît aussi avec la vitesse du comprimé ; main : vitesse de la main ; ecart : part des renvois où l'attention décroche ; soin : part de renvois visés ; tri : attention portée aux pastilles.
const PROFILS = {
  maladroit: { sig: 34, base: 15, lire: 0.24, vu: 0.36, main: 330, ecart: 0.085, soin: 0.1, tri: 0.45 },
  moyen: { sig: 24, base: 10, lire: 0.17, vu: 0.28, main: 480, ecart: 0.04, soin: 0.4, tri: 0.7 },
  adroit: { sig: 13, base: 5.5, lire: 0.1, vu: 0.2, main: 760, ecart: 0.01, soin: 0.85, tri: 0.95 },
  expert: { sig: 10, base: 4.4, lire: 0.085, vu: 0.18, main: 840, ecart: 0.006, soin: 0.92, tri: 0.97 },
  virtuose: { sig: 3, base: 1.5, lire: 0.05, vu: 0.1, main: 1100, ecart: 0, soin: 1, tri: 1 },
};
const TRICHE = ['immobile', 'marteleur', 'hasard', 'navette'];
function chute(s, b, y) {                                                      // où le comprimé coupera la ligne y : murs compris, plaquettes et vent ignorés
  const t = (y - b.y) / b.vy, m = J.RB, L = J.LX - 2 * m; let x = b.x - m + b.vx * t; x = ((x % (2 * L)) + 2 * L) % (2 * L); if (x > L) x = 2 * L - x; return [x + m, t];
}
function visible(s, x) {                                                       // le sans-faute choisit une alvéole en ligne droite depuis l'endroit du renvoi : l'or d'abord, sinon la plus facile
  const A = []; for (const q of s.plaq) for (const a of q.A) if (a.pv > 0) { const [X, Y] = J.monde(q, a); A.push({ q, a, X, Y, ok: !q.piege && J.ouvrable(s, q, a), or: s.or && s.or.a === a }); }
  if (s.machine) for (const t of s.machine.tetes) if (t.pv > 0) A.push({ X: s.machine.x + t.dx, Y: s.machine.bas + 8, ok: true, or: true });
  let m = null; for (const c of A) if (c.ok && Math.abs(Math.atan2(c.X - x, J.YP - J.RB - c.Y)) < 0.9) { const dx = c.X - x, dy = c.Y - J.YP, L = Math.hypot(dx, dy); let libre = true; for (const o of A) if (o !== c) { const u = ((o.X - x) * dx + (o.Y - J.YP) * dy) / L; if (u > 0 && u < L - 6 && Math.abs((o.X - x) * dy - (o.Y - J.YP) * dx) / L < J.RA + J.RB - 2) { libre = false; break; } } if (!libre) continue; const v = (c.or ? 100 : 0) - Math.abs(dx) * 0.05 + (c.a && c.a.bonus ? 4 : 0) + (s.p.genre === 'vider' ? c.Y * 0.2 : 0); if (!m || v > m.v) m = { v, c }; }
  return m ? [m.c.X, m.c.Y] : cible(s);
}
function cible(s) {
  if (s.p.genre === 'vider' && alea() < 0.7) { const q = s.plaq.filter(q => !q.vide).sort((a, b) => b.y - a.y)[0]; if (q) return J.monde(q, q.A.filter(a => a.pv > 0)[0]); }   // la plus basse d'abord
  if (s.or && alea() < 0.8) return J.monde(s.or.q, s.or.a);
  if (s.machine) { const v = s.machine.tetes.filter(t => t.pv > 0), t = v[Math.floor(alea() * v.length)]; if (t) return [s.machine.x + t.dx, s.machine.bas + 8]; }
  const L = []; for (const q of s.plaq) if (!q.piege) for (const a of q.A) if (J.ouvrable(s, q, a)) L.push(J.monde(q, a)); return L.length ? L[Math.floor(alea() * L.length)] : null;
}
// erreurs : numéros des renvois où il laisse exprès filer le comprimé (pour « montee »).
function niveau(n, P, res, bilan, triche, graine, erreurs) {
  const p = J.plan(n), s = J.creer(p, graine || (process.env.HASARD ? 1 + Math.floor(alea() * 1e9) : 0), res); let lu = 0, dec = 0, suivi = null, prevu = 160, vol = -1, dors = false, tirT = 0.4 + alea() * 1.2, phase = alea() * 6;
  while (!s.fini && s.t < 300) {
    if (triche) {
      if (triche === 'marteleur') { const c = Math.floor(s.t * 9); s.dir = c % 2 ? 1 : -1; if (c !== lu) { lu = c; J.lancer(s); } }
      else if (triche === 'hasard') { if (s.t > lu) { lu = s.t + 0.12 + alea() * 0.3; s.cx = alea() * J.LX; J.lancer(s); } }
      else if (triche === 'navette') { s.cx = 160 + 125 * Math.sin(s.t * 2.4 + phase); if (Math.floor(s.t * 4) !== lu) { lu = Math.floor(s.t * 4); J.lancer(s); } }
      else if (Math.floor(s.t) !== lu) { lu = Math.floor(s.t); J.lancer(s); }
      J.unPas(s); s.evts.length = 0; continue;
    }
    const c = s.billes.find(b => b.colle); if (c && c.tc > tirT + 0.3) { J.lancer(s); tirT = 0.4 + alea() * 1.2; }
    if (s.t >= lu) {
      lu = s.t + P.lire * (0.8 + 0.4 * alea());
      const D = s.billes.filter(b => !b.colle && b.vy > 0 && b.y < J.YP).map(b => [b, ...chute(s, b, J.YP - J.RB)]).sort((a, b) => a[2] - b[2])[0];
      let vise = null;
      if (D) {
        const [b, x, t] = D, cap = Math.abs(Math.atan2(b.vx, b.vy)); if (Math.abs(cap - (b.cap === undefined ? 9 : b.cap)) > 0.12) b.vuT = s.t + P.vu * (0.8 + 0.4 * alea()); b.cap = cap; if (vol !== s.volee || suivi !== b) { vol = s.volee; suivi = b; dors = alea() < P.ecart; const z = alea() < P.soin ? cible(s) : null; dec = z ? Math.max(-0.8, Math.min(0.8, Math.atan2(z[0] - x, J.YP - J.RB - z[1]) / J.RG.angle)) * (s.larg / 2 + 5) : (alea() - 0.5) * s.larg * 0.7; }
        if (P.soin === 1 && t < 0.9) { const z = visible(s, x); if (z) dec = Math.max(-0.92, Math.min(0.92, Math.atan2(z[0] - x, J.YP - J.RB - z[1]) / J.RG.angle)) * (s.larg / 2 + 5); }
        const vis = p.nuit ? 1.12 : 1; vise = x - dec * (P.soin === 1 ? 1 : P.soin > 0.8 ? 0.95 : 0.8) + gauss() * (P.base + P.sig * Math.min(1.2, t)) * vis * b.v / 340; if (s.t < b.vuT && !p.vent) vise = b.x + gauss() * P.base; if (dors) vise = null;   // rebond tout frais : la main suit le comprimé, elle n'anticipe pas encore
        // Une pastille ou un rebut avant le comprimé ? Le joueur s'y risque s'il lui reste le temps de revenir.
        const o = s.past.filter(o => o.y < J.YP - 5 && (o.bonus || o.rebut || p.genre === 'ranger' || P.soin > 0.3)).map(o => [o, (J.YP - 5 - o.y) / o.v]).sort((a, b) => a[1] - b[1])[0];
        if (o && o[1] < t - 0.12 && alea() < P.tri) { const k = p.cases > 1 && !o[0].bonus ? ((o[0].coul + 0.5) / p.cases - 0.5) * s.larg : 0, xx = o[0].x - k; if (!o[0].rebut && Math.abs(xx - x) / P.main < t - o[1]) vise = xx + gauss() * P.base * 0.7; else if (o[0].rebut && Math.abs(vise - o[0].x) < s.larg / 2 + 8) vise = o[0].x + (vise > o[0].x ? 1 : -1) * (s.larg / 2 + 14); }
      } else { const o = s.past.filter(o => !o.rebut && o.y < J.YP - 5).sort((a, b) => b.y - a.y)[0]; if (o && alea() < P.tri) vise = o.x - (p.cases > 1 && !o.bonus ? ((o.coul + 0.5) / p.cases - 0.5) * s.larg : 0) + gauss() * P.base * 0.7; }
      if (vise !== null) prevu = vise; if (erreurs && s.perdus < erreurs.length && s.renvois >= erreurs[s.perdus]) { const b = s.billes.filter(b => !b.colle).sort((a, b) => b.y - a.y)[0]; if (b) prevu = b.x > 160 ? 0 : 320; }
    }
    const d = prevu - s.cx; s.cx += Math.abs(d) < P.main / 240 ? d : Math.sign(d) * P.main / 240;
    J.unPas(s); for (const e of s.evts) if (e.k === 'souffle') bilan.souffles++; s.evts.length = 0;
    for (const b of s.billes) if (!isFinite(b.x + b.y + b.vx + b.vy)) throw Error('comprimé perdu dans les calculs');
  }
  bilan.t += s.t; bilan.figees += s.t >= 300;
  return { reussi: s.reussi, score: J.score(s), t: s.t, res: 0, panne: s.panne, av: J.avance(s), perdus: s.perdus, s };
}
function profil(nom) {
  const P = PROFILS[nom], NB = 14, essais = Array(NB).fill(0), reussis = Array(NB).fill(0), sr = Array(NB).fill(0), T = Array(NB).fill(0), arret = Array(NB).fill(0), bilan = { t: 0, souffles: 0, figees: 0 }, pannes = {}; let dur = 0, total = 0;
  for (let i = 0; i < K; i++) { let n = Math.max(0, SEUL), res = 0; for (; n < 40; n++) { const r = niveau(n, P, res, bilan); dur += r.t + 6; total += r.score; res = r.res; if (n < NB) { essais[n]++; reussis[n] += r.reussi; if (r.reussi) sr[n] += r.score / (1 + n / 2); T[n] += r.t; } if (!r.reussi) pannes[(n + 1) + ' ' + r.panne] = (pannes[(n + 1) + ' ' + r.panne] || 0) + 1; if (!r.reussi || SEUL >= 0) break; } arret[Math.min(NB - 1, n)]++; }
  const att = k => Math.round(100 * arret.slice(k - 1).reduce((a, b) => a + b, 0) / K), par = (A, f) => A.map((v, i) => essais[i] ? f(v / essais[i]) : '.').join(' ');
  console.log(nom, SEUL >= 0 ? '' : `| partie ${(dur / K / 60).toFixed(1)} min | score ${Math.round(total / K)} | atteint le 3 : ${att(3)} %, le 5 : ${att(5)} %, le 8 : ${att(8)} %, le 10 : ${att(10)} %`, '\n   réussite (%)   :', par(reussis, v => Math.round(100 * v)), '\n   score si réussi :', sr.map((v, i) => reussis[i] ? Math.round(v / reussis[i]) : '.').join(' '), '\n   secondes        :', par(T, v => Math.round(v)), '\n   bouffées d\'air', (60 * bilan.souffles / bilan.t).toFixed(2), 'par minute | parties figées', bilan.figees, process.env.DETAIL ? JSON.stringify(pannes) : '');
}
function table(nom, a) {                                                      // niveaux joués à part : où sont les murs
  const L = []; for (let n = a; n < 20; n += 3) { const b = { t: 0, souffles: 0, figees: 0 }, R = Array.from({ length: K }, () => niveau(n, PROFILS[nom], 0, b)), G = R.filter(r => r.reussi), q = {}; R.forEach(r => { if (r.panne) q[r.panne.split(' ')[0]] = (q[r.panne.split(' ')[0]] || 0) + 1; }); L.push([n, `${nom.padEnd(9)} niveau ${String(n + 1).padStart(2)} : ${String(Math.round(100 * G.length / K)).padStart(3)} % réussi, score/échelle ${G.length ? Math.round(G.reduce((s, r) => s + r.score, 0) / G.length / (1 + n / 2)) : '.'}, ${Math.round(b.t / K)} s, avancée ${Math.round(100 * R.reduce((s, r) => s + r.av, 0) / K)} %, perdus ${(R.reduce((s, r) => s + r.perdus, 0) / K).toFixed(1)}, or ${Math.round(100 * G.filter(r => r.score / (1 + n / 2) >= 2250).length / Math.max(1, G.length))} platine ${Math.round(100 * G.filter(r => r.score / (1 + n / 2) >= 2450).length / Math.max(1, G.length))} %, échecs ${JSON.stringify(q)}`]); }
  return L;
}
function triche(tr) { const b = { t: 0, souffles: 0, figees: 0 }; const L = [0, 1, 2, 3].map(n => { const R = Array.from({ length: K * 3 }, () => niveau(n, null, 0, b, tr)), T = R.map(r => r.score).sort((x, y) => x - y); return `${(100 * R.filter(r => r.reussi).length / R.length).toFixed(1)} % (max ${T[T.length - 1]}, 98e centile ${T[Math.floor(T.length * 0.98)]}, moyen ${Math.round(T.reduce((a, v) => a + v, 0) / T.length)})`; }); console.log('triche', tr.padEnd(10), '| niveaux 1 à 4 :', L.join(', ')); }
// La montée : ce que chaque niveau demande et apporte. Pilote sans faute (« virtuose »), puis le même qui perd exprès un et deux comprimés ; médianes ramenées au niveau 1.
function montee() {
  const med = L => L.slice().sort((a, b) => a - b)[Math.floor(L.length / 2)], pc = (L, v) => Math.round(100 * L.filter(x => x >= v).length / L.length) + ' %', b = { t: 0, souffles: 0, figees: 0 };
  for (let n = SEUL >= 0 ? SEUL : 0; n < (SEUL >= 0 ? SEUL + 1 : J.NB); n++) {
    const p = J.plan(n), R = [[], [], []]; for (let i = 0; i < K; i++) for (const e of [0, 1, 2]) { const x = niveau(n, PROFILS.virtuose, 0, b, null, 0, [3, 9].slice(0, e)); if (x.reussi) R[e].push(x); }
    const S = R.map(L => L.map(x => x.score / p.coef)), A = R[0], m = f => Math.round(med(A.map(f))), dit = i => S[i].length ? Math.round(med(S[i])) + ' (or ' + pc(S[i], 2250) + ', platine ' + pc(S[i], 2450) + ')' : 'aucun';
    console.log(`${n + 1} | ${p.titre} | ${p.objectif} | ${p.temps} s données | réussi ${A.length}/${K}` + (A.length ? `, ${m(x => x.s.tOk)} s, perdus ${(A.reduce((a, x) => a + x.perdus, 0) / A.length).toFixed(1)}, rouges ${m(x => x.s.rouges)}, beaux tirs ${m(x => x.s.style)}, parts ${m(x => x.s.parts)}, prolongation ${m(x => x.s.apres / p.coef)}` : '') + ` : ${dit(0)} | un perdu ${dit(1)} | deux ${dit(2)} | au mieux ${Math.round(Math.max(0, ...S[0]))}`);
  }
}
// Pour outils/arcade/equite.js : la graine du jeu et celle du joueur (sel) restent séparées. Réserve vide, sans élan.
module.exports = { equite: { PROFILS, tirages: J.TIRAGES, jouer(P, n, graine, sel) { tire = J.mulberry(sel); return niveau(n, P, 0, { t: 0, souffles: 0, figees: 0 }, null, graine); } } };
if (require.main !== module) return;
const { fork } = require('child_process'), lancer = (...a) => new Promise(r => { let t = ''; const c = fork(__filename, [K, ...a], { silent: true }); c.stdout.on('data', d => t += d); c.stderr.on('data', d => t += d); c.on('close', () => r(t)); });
(async () => {
  if (QUI === 'tous') (await Promise.all([...Object.keys(PROFILS), ...TRICHE].map(q => lancer(q)))).forEach(t => process.stdout.write(t));
  else if (QUI === 'table') (await Promise.all(Object.keys(PROFILS).flatMap(q => [0, 1, 2].map(a => lancer('t' + a, q))))).join('').split('\n').filter(Boolean).sort((a, b) => a.slice(0, 20).localeCompare(b.slice(0, 20))).forEach(l => console.log(l));
  else if (/^t\d$/.test(QUI)) table(process.argv[4], +QUI[1]).forEach(l => console.log(l[1]));
  else if (QUI === 'montee') montee(); else if (TRICHE.includes(QUI)) triche(QUI); else profil(QUI);
})();
