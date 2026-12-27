// Étalonnage du sprint du couloir (arcade/jeux/haies.js) par simulation, sans navigateur. Profils inventés, pas des mesures sur de vrais joueurs.
// node outils/arcade/haies-etalon.js [parties par profil] [adroit|moyen|maladroit]   parties complètes, niveau par niveau
// node outils/arcade/haies-etalon.js marteau [parcours]                              appuis à cadence fixe ou au hasard sur le premier niveau
// node outils/arcade/haies-etalon.js temps [parcours par niveau]                     temps d'arrivée au-delà de l'allure de référence, pour régler m
// node outils/arcade/haies-etalon.js preuve [parcours par niveau] [niveaux]          tout obstacle est franchissable : un coureur exact ne tombe jamais, par le bas comme par le haut,
//                                                                                   et la tolérance la plus étroite est mesurée ; rien ne se bloque
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'haies.js'));
const J = PharmacoArcadeNiveaux.haies._coeur;
let g = 20261224; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(6.2832 * alea());
// sig (s) : erreur sur l'instant du geste ; oubli : part des obstacles vus trop tard ; confond : part des gestes pris pour un autre (saut pour glissade, bref pour tenu) ;
// bref : part des petits sauts choisis pour le risque ; ras (s) : décalage cherché pour passer de justesse ; salto : part des grands sauts avec salto ; haut : part des passages hauts tentés ; cueille : part des flacons d'or et bonus tentés.
const PROFILS = {
  exact: { sig: 0, oubli: 0, confond: 0, bref: 0, ras: 0, salto: 0, cueille: 0, canon: 1, haut: 0 },
  haut: { sig: 0, oubli: 0, confond: 0, bref: 0, ras: 0, salto: 0, cueille: 0, canon: 1, haut: 1 },
  adroit: { sig: .036, oubli: .005, confond: .01, bref: .6, ras: .035, salto: .7, cueille: .6, canon: .6, haut: .7 },
  moyen: { sig: .068, oubli: .02, confond: .035, bref: .4, ras: 0, salto: .25, cueille: .35, canon: .3, haut: .4 },
  maladroit: { sig: .11, oubli: .05, confond: .08, bref: .25, ras: 0, salto: .05, cueille: .1, canon: .1, haut: .2 },
};
function course(p, n, graine, forme, large, elan) {
  const s = J.creer(n, graine, elan), canon = alea() < (p.canon || 0) ? .12 + .2 * alea() : 0; let parti = !canon; if (large) s.p.temps = large; let vu = null, err = 0, plan = null, lacher = -1, lacherG = -1, tour = -1, min = 9, immobile = 0, pire = 0, bonus = null, monte = alea() < p.haut ? 1 : 0; const errH = gauss() * p.sig * forme;
  while (!s.fini) {
    if (!parti && s.attente <= 0 && s.t >= canon) { parti = true; J.sauter(s, true); J.sauter(s, false); }
    const bref = plan ? plan.bref : false, c = J.conseil(s, bref);
    if (c && c.o !== vu) {
      vu = c.o; const dur = 1 + Math.max(0, s.p.v - 195) / 260;                       // plus on file, moins on est précis
      plan = { bref: alea() < p.bref, faux: alea() < p.confond * dur * (vu.aide ? .5 : 1), tard: alea() < p.oubli * dur, fait: false }; err = gauss() * p.sig * forme * dur;
      bonus = null; if (p.cueille) for (let i = s.f; i < s.F.length && s.F[i].x < vu.x; i++) { const f = s.F[i]; if (f.k !== 'f' && !f.pris && f.x - s.x > .5 * s.v && vu.x - f.x > .62 * s.v && alea() < p.cueille) { bonus = f; break; } }
    }
    if (monte && s.sol && s.arret <= 0) { const q = J.tremplin(s); if (q && q.dans + errH <= 0) { monte = 0; J.sauter(s, true); lacher = s.t + .05; } }
    if (bonus && s.sol && s.arret <= 0 && (bonus.x - s.x) / Math.max(1, s.v) < .2) { bonus = null; J.sauter(s, true); lacher = s.t + .05; }
    if (c && !plan.fait && s.arret <= 0) {
      min = Math.min(min, c.marge); let q = err; if (plan.tard) q += .22; if (p.ras) q += (c.o.bas ? .03 : c.o.sol ? 0 : (c.marge - .02) * .55) * (c.o.i % 3 === 1 ? 1 : 0);
      if (c.dans + q <= 0) {
        plan.fait = true; let saut = c.t === 'saut', grand = c.grand; if (plan.faux) { if (s.p.glisse && alea() < .5) saut = !saut; else grand = !grand; }
        if (saut) { J.glisser(s, false); J.sauter(s, true); lacher = s.t + (grand ? .4 : .06); if (grand && alea() < p.salto) tour = s.t + .33; }
        else { J.glisser(s, true); lacherG = s.t + .3; }
      }
    }
    if (tour > 0 && s.t >= tour - .03 && s.t < tour && s.tenu) J.sauter(s, false);
    if (tour > 0 && s.t >= tour) { tour = -1; if (!s.sol) { J.sauter(s, true); lacher = s.t + .05; } }
    if (lacher > 0 && s.t >= lacher) { J.sauter(s, false); lacher = -1; }
    if (lacherG > 0 && s.t >= lacherG) { J.glisser(s, false); lacherG = -1; }
    const x = s.x; J.pas(s, J.PAS); immobile = s.x > x ? 0 : immobile + J.PAS; pire = Math.max(pire, immobile); for (const e of s.evt) if (e.k === 'choc') s.nch = (s.nch || 0) + 1; s.evt.length = 0;
  }
  s.min = min; s.pire = pire; s.duree = s.t; return s;
}
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { sig: .026, oubli: .003, confond: .006, bref: .65, ras: .035, salto: .8, cueille: .7, canon: .75, haut: .8 };
const equite = { PROFILS: { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel | 0; const s = course(p, n, graine, f || Math.max(.6, 1 + gauss() * .2)); return { score: J.score(s), reussi: s.reussi, t: s.t }; } };
module.exports = { course, PROFILS, J, equite };
if (require.main === module) {
  if (process.argv[2] === 'preuve') {
    const K = +(process.argv[3] || 300), NV = +(process.argv[4] || 20); let ko = 0, tot = 0, obs = 0;
    for (let n = 0; n < NV; n++) { let ch = 0, min = 9, per = 0, pire = 0, vises = 0, montes = 0; const T = {}; for (let i = 0; i < K; i++) { const s = course(i % 2 ? PROFILS.haut : PROFILS.exact, n, 17 + i * 7919 + n, 1); tot++; if (i % 2 && s.H) { vises++; montes += s.st.haut; } obs += s.st.franchis; if (s.nch) { ch += s.nch; for (const o of s.L) if (o.touche) T[o.k + (o.duo ? '+' : '')] = (T[o.k + (o.duo ? '+' : '')] || 0) + 1; } if (!s.reussi) per++; min = Math.min(min, s.min); pire = Math.max(pire, s.pire); } if (ch || per || montes < vises) ko++; console.log('niveau', n + 1, ':', ch, 'chute(s) en', K, 'parcours, non finis', per, '| tolérance la plus étroite : ±' + Math.round(min * 1000), 'ms | arrêt le plus long', pire.toFixed(2), 's | passages hauts', montes + '/' + vises, JSON.stringify(T)); }
    // Rien ne se bloque : appuis au hasard et joueur immobile, la course finit toujours et l'arrêt ne dure jamais deux secondes.
    let pire = 0, long = 0; for (let n = 0; n < NV; n++) for (let i = 0; i < 40; i++) { const s = J.creer(n, 5 + i * 31 + n); let im = 0; while (!s.fini) { if (i && alea() < .03) J.sauter(s, alea() < .5); if (i && alea() < .02) J.glisser(s, alea() < .5); const x = s.x; J.pas(s, J.PAS); im = s.x > x ? 0 : im + J.PAS; pire = Math.max(pire, im); s.evt.length = 0; } long = Math.max(long, s.t - s.p.temps); }
    console.log(tot, 'parcours exacts,', obs, 'obstacles franchis ; au hasard : arrêt le plus long', pire.toFixed(2), 's, dépassement', long.toFixed(2), 's'); process.exit(ko || pire > 2 ? 1 : 0);
  }
  // Marteler : cadence fixe ou au hasard, une touche ou les deux ; le premier niveau doit résister.
  if (process.argv[2] === 'marteau') {
    const K = +(process.argv[3] || 200); let pire = 0; for (const [nom, c] of [['0,15 s', .15], ['0,25 s', .25], ['0,4 s', .4], ['0,55 s', .55], ['0,7 s', .7], ['1 s', 1], ['au hasard', 0], ['tenu', 9]]) { let g = 0, sc = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 11 + i * 37); let pro = 0, bas = false, T = 0; while (!s.fini) { T += J.PAS; if (T >= pro) { bas = !bas; J.sauter(s, bas); pro = T + (c ? c / 2 : .04 + .5 * alea()); } J.pas(s, J.PAS); s.evt.length = 0; } if (s.reussi) g++; const q = J.score(s); sc += q; mx = Math.max(mx, q); } pire = Math.max(pire, g / K); console.log('marteau', nom, ': réussit', Math.round(100 * g / K), '%, score moyen', Math.round(sc / K), ', au plus', mx); } process.exit(pire > .2 ? 1 : 0);
  }
  if (process.argv[2] === 'temps') {
    const K = +(process.argv[3] || 100); for (let n = 0; n < 12; n++) { const L = []; for (const nom of ['maladroit', 'moyen', 'adroit']) { const T = []; let ch = 0; for (let i = 0; i < K; i++) { const s = course(PROFILS[nom], n, 1 + Math.floor(alea() * 1e9), Math.max(.6, 1 + gauss() * .2), 999); if (s.cause === 'chariot') ch++; else T.push(s.t - s.p.long / (s.p.v + s.p.e * .7)); } T.sort((a, b) => a - b); L.push(nom + ' ' + [.1, .25, .5, .65, .75, .85, .95].map(u => (T[Math.floor(u * T.length)] || 0).toFixed(1)).join(' ') + (ch ? ' rattrapés ' + Math.round(100 * ch / K) + ' %' : '')); } console.log(n + 1, L.join(' | ')); }
    process.exit(0);
  }
  const K = +(process.argv[2] || 200);
  for (const nom of ['maladroit', 'moyen', 'adroit']) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(20).fill(0); let temps = 0, pts = 0; const md = [0, 0, 0, 0];
    for (let i = 0; i < K; i++) { const f = Math.max(.6, 1 + gauss() * .2); let elan = false; for (let n = 0; n < 40; n++) { if (n < 20) att[n]++; const s = course(PROFILS[nom], n, 1 + Math.floor(alea() * 1e9), f * (.9 + alea() * .2), 0, elan), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0, c: 0, ch: 0, md: [0, 0, 0, 0], pf: 0 }; r.j++; r.t += s.t; r.c += s.nch || 0; temps += s.t; pts += J.score(s); if (s.cause === 'chariot') r.ch++; if (!s.reussi) break; const q = Math.min(3000, J.score(s) / (1 + n / 2)), k = q >= 2450 ? 3 : q >= 2250 ? 2 : q >= 1875 ? 1 : 0; r.g++; r.sc += q; r.pf += s.st.parfaits / s.L.length; r.md[k]++; md[k]++; elan = k > 1; } }
    console.log(nom.padEnd(10), 'durée de partie', Math.round(temps / K), 's | score', Math.round(pts / K), '| atteignent le niveau 1, 2, … (%) :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   par niveau (réussite, durée, chutes, score ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${(r.c / r.j).toFixed(1)}ch${r.ch ? ' (' + r.ch + ' rattrapés)' : ''} ${r.g ? Math.round(r.sc / r.g) : '-'} [${r.md.map(x => Math.round(100 * x / Math.max(1, r.g))).join('/')}] vert ${Math.round(100 * r.pf / Math.max(1, r.g))}%`).join(' | '));
    const tot = md.reduce((a, b) => a + b, 0) || 1; console.log('   médailles des niveaux réussis (%) : bronze', ...md.map((x, i) => ['', 'argent ', 'or ', 'platine '][i] + (100 * x / tot).toFixed(1)));
  }
}
