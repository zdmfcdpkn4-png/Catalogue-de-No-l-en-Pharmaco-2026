// Étalonnage du surf (arcade/jeux/surf.js) par simulation, sans navigateur : des surfeurs simulés enchaînent les niveaux jusqu'à leur premier échec.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/surf-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/surf-etalon.js totaux [parties] [niveau]   la répartition des points de chaque niveau, pour régler obj et max
//         node outils/arcade/surf-etalon.js triche [parties]   le marteleur (doigt immobile ou glissé au hasard, cadence fixe ou non) et le joueur qui ne touche à rien
//         node outils/arcade/surf-etalon.js bloque [parties]   longue simulation : aucune partie ne s'arrête, quel que soit le geste
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.SURF || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'surf.js'));
const J = PharmacoArcadeNiveaux.surf._coeur, borne = (v, a, b) => Math.max(a, Math.min(b, v));
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// dep : erreur au départ (s) ; levre : erreur sur le lâcher (part de la pente) ; retard : temps de réaction (s) ; main : vitesse du doigt ; lit : part des situations bien lues ;
// tube : justesse dans le tube ; nez : justesse de l'équilibre ; patient : attend une meilleure vague ; ose : cherche la vitesse avant la lèvre ; marge : avance gardée sur la mousse avant de monter.
const PROFILS = {
  adroit: { dep: 0.07, levre: 0.05, retard: 0.14, main: 3.2, lit: 0.96, tube: 0.05, nez: 0.1, patient: 0.9, ose: 0.8, marge: 0.46 },
  moyen: { dep: 0.13, levre: 0.09, retard: 0.24, main: 2.4, lit: 0.82, tube: 0.08, nez: 0.24, patient: 0.6, ose: 0.45, marge: 0.36 },
  maladroit: { dep: 0.21, levre: 0.15, retard: 0.36, main: 1.8, lit: 0.6, tube: 0.17, nez: 0.42, patient: 0.25, ose: 0.15, marge: 0.26 },
};
const DT = 1 / 60;
function partie(p, n, graine, forme) {
  const s = J.creer(n, graine), e = () => gauss() * forme; let plan = null, err = 0, prend = null, iv = '', file = [], but = 0.4, lev = 0.95, mode = 'descend', tm = 0, lache = 0, biais = 0, tb = 0, cote = 0, seuil = 1.05;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'serie') {
      const c = s.i + '/' + s.iv; if (c !== iv) { iv = c; const V = s.vagues, k = s.iv, reste = V.length - 1 - k; err = e() * p.dep; prend = !reste || V[k].pot === 3 || alea() > p.patient || V[k].pot === 2 && !V.slice(k + 1).some(x => x.dit === 3) || V[k].pot >= Math.max(...V.slice(k + 1).map(x => x.dit)); if (alea() < 0.02 * forme) prend = false; }
      const d = s.tp - J.arrivee(s, s.iv); if (prend && !s.tenu && d > -1.3 && d < 0) J.appui(s); if (s.tenu && d >= err) { J.relache(s); lache = 0.15 + p.retard; mode = 'descend'; tm = 0; seuil = 1.02; }
    } else if (s.phase === 'glisse') {
      const D = s.ride, vu = { q: D.q, v: D.v, S: D.S, cr: D.cr, vv: D.vv, t: D.t, tube: !!D.tube, bal: D.bal, w: D.w }; file.push(vu); const o = file[Math.max(0, file.length - 1 - Math.round(p.retard / DT))]; if (file.length > 60) file.shift(); tm += DT; tb -= DT; if (tb <= 0) { tb = 0.5 + alea() * 0.5; biais = e() * p.tube; }
      lache -= DT; if (!s.tenu && lache <= 0 && (!D.fig || D.fig.t > D.fig.d - 0.32 + e() * 0.12)) { J.appui(s); mode = D.fig ? 'descend' : mode; }
      if (s.tenu && !D.fig) {
        const av = D.ferme.find(f => f.avis && !f.vu), clap = D.objets.filter(x => !x.pris && x.t > D.t && x.t < D.t + 0.95);
        if (D.tube) { const u = D.tube, sort = u.avis && u.t > 0 || o.q < -0.95 || D.t > D.duree - 0.4; but = sort ? 0.14 : 0.42 + biais + (o.q + 0.55) * 0.12; mode = 'tube'; }
        else if (D.nez) { const f = -(o.bal * 1.5 + o.w * 0.9) + cote; if (tb > 0.45) cote = e() * p.nez; J.bouger(s, 0, borne(f - D.dx, -4 * DT, 4 * DT)); but = null; }
        else {
          if (mode === 'tube') mode = 'descend';
          if (tm > 0.12 && mode !== 'monte') { const lit = alea() < p.lit; tm = 0; seuil = alea() < p.ose ? 1.2 : 1.0;
            if (s.T.jeu === 'nez' && o.q > 0.25 && o.q < 1.1 && s.t - (D.tNez || -9) > 0.6) mode = 'nez'; else if (o.q < 0.12 && !(o.cr > 0.6)) mode = 'descend'; else if (tubeurOk(s, o, p.lit)) mode = 'attend'; else if (o.q > 1.25) mode = 'monte'; else if (o.v < 0.36 && (o.S > seuil || D.t - (D.tm || 0) > 1.2) && (o.q > 0.12 && o.q + (o.S - D.vp) * 1.3 > p.marge) && !(s.regle === 'clapot' && alea() < p.lit && D.objets.some(x => !x.pris && x.t > D.t && x.t < D.t + 0.8 && x.v > 0.3))) mode = 'monte'; else if (mode !== 'monte') mode = 'descend'; if (mode === 'monte') { lev = 0.93 + e() * p.levre; D.tm = D.t; } }
          if (av && alea() < p.lit) { const d = av.t - D.t; if (d < 0.75 && o.S > 0.9 && p.ose > 0.3) { if (mode !== 'monte') { mode = 'monte'; lev = 0.92 + e() * p.levre; } } else if (d < 1.2) mode = 'descend'; }
          but = mode === 'descend' ? 0.2 : mode === 'monte' ? 1.12 : mode === 'nez' ? 0.5 : 0.55 + biais * 0.5;
          if (clap.length && mode !== 'monte' && s.regle === 'clapot') { const c = clap[0]; if (Math.abs(c.v - but) < 0.2 || Math.abs(c.v - o.v) < 0.17) but = c.v > 0.5 ? c.v - 0.24 : c.v + 0.24; }
          if (s.regle === 'plancton' && mode === 'descend') { const c = D.objets.find(x => !x.pris && x.t > D.t && x.t < D.t + 0.6); if (c && o.q > 0.3) but = c.v; }
        }
        if (but !== null) { const dv = borne(but - D.vise, -p.main * DT, p.main * DT); if (Math.abs(but - D.vise) > 0.012) J.bouger(s, dv, 0); }
        if (mode === 'monte' && (D.v >= lev || D.haut > borne((lev - 0.97) * 2, 0, 0.5)) && D.v > 0.72) { J.relache(s); mode = 'descend'; lache = D.fig ? D.fig.d * 0.5 : 0.2; }
        else if (mode === 'monte' && tm > 1.3) mode = 'descend';
      }
    } else if (s.tenu) J.relache(s); else if (s.tp > 1.2) J.passer(s);
    J.pas(s, DT); s.evt.length = 0;
  }
  return s;
}
// Une section creuse est vue, ou manquée, une fois pour toutes.
function tubeurOk(s, o, lit) { const D = s.ride, x = J.section(D, D.t); if (x.lu === undefined) x.lu = alea() < lit; return x.lu && D.cr > 0.45 && J.section(D, D.t + 1.6).cr > 0.6 && o.q < 1.1; }
const forme = () => Math.max(0.6, 1 + gauss() * 0.2), pc = (T, u) => T[Math.min(T.length - 1, Math.floor(u * T.length))];
if (process.argv[2] === 'totaux') {
  const K = +(process.argv[3] || 300), seul = process.argv[4] ? process.argv[4] - 1 : -1;
  for (let n = 0; n < 20; n++) { if (seul >= 0 && n !== seul) continue; const L = []; for (const nom in PROFILS) { const T = []; let r = 0, d = 0, st = {}, fins = {}; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 900 + i * 37, forme()); T.push(J.total(s)); r += s.reussi; d += s.t; for (const k in s.stats) st[k] = (st[k] || 0) + s.stats[k] / K; for (const x of s.notes) x.quoi = x.quoi || "", fins[x.fin + " " + x.quoi] = (fins[x.fin + " " + x.quoi] || 0) + 1; } T.sort((a, b) => a - b); L.push(nom + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(u => Math.round(pc(T, u))).join(' ') + ' (' + Math.round(100 * r / K) + '%, ' + Math.round(d / K) + ' s)'); if (seul >= 0) L.push(JSON.stringify(st, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v) + JSON.stringify(fins)); } console.log(String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), 'obj', J.tour(n).obj, 'max', Math.round(J.tour(n).max), '|', L.join(seul >= 0 ? '\n   ' : ' | ')); }
} else if (process.argv[2] === 'regler') {
  // node … regler <parties> <niveau> [obj] : propose obj et max, obj au quantile voulu du surfeur moyen, max pour que l’adroit médian vaille un peu plus de 2 fois la base.
  const K = +(process.argv[3] || 200), n = process.argv[4] - 1, q = [0.02, 0.05, 0.13, 0.22, 0.25, 0.3, 0.33, 0.45, 0.45, 0.45, 0.5, 0.5][n], T = {}; for (const nom in PROFILS) { T[nom] = []; for (let i = 0; i < K; i++) T[nom].push(J.total(partie(PROFILS[nom], n, 900 + i * 37, forme()))); T[nom].sort((a, b) => a - b); }
  const obj = +process.argv[5] || Math.round(pc(T.moyen, q) / 10) * 10, mx = Math.round((obj + (pc(T.adroit, 0.5) - obj) / 0.53) / 10) * 10, ta = nom => Math.round(100 * T[nom].filter(x => x >= obj).length / K); console.log(String(n + 1).padStart(2), 'obj', obj, 'max', mx, '| réussite adroit', ta('adroit'), 'moyen', ta('moyen'), 'maladroit', ta('maladroit'), '| médianes', Math.round(pc(T.adroit, 0.5)), Math.round(pc(T.moyen, 0.5)), Math.round(pc(T.maladroit, 0.5)));
} else if (process.argv[2] === 'triche') {
  // Le marteleur : appuis à cadence fixe ou au hasard, doigt immobile, glissé au hasard, ou en va-et-vient ; il ne regarde jamais l'écran.
  const K = +(process.argv[3] || 200), M = [['rien', () => 1e9, () => 1, 0]]; for (const gl of [0, 1, 2, 3]) { M.push(['hasard', () => 0.04 + alea() * 0.5, () => 0.04 + alea() * 0.9, gl]); for (const per of [0.12, 0.3, 0.6, 0.9, 1.2, 1.6, 2.2, 3]) for (const part of [0.5, 0.8, 0.95]) M.push([per + ' s, posé ' + part, () => per * (1 - part), () => per * part, gl]); }
  const R = [];
  for (const [nom, haut, bas, gl] of M) { let r = 0, pts = 0, mx = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, 300 + i * 13); let t = alea() * 0.5, d = false, vit = 0, tv = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; if (d) { if (!J.passer(s)) J.appui(s); t = s.t + bas(); vit = gl === 3 ? 1.6 : (alea() - 0.5) * 6; } else { J.relache(s); t = s.t + haut(); } } if (d && gl) { if (gl === 2 && s.t > tv) { tv = s.t + 0.35; vit = vit > 0 ? -2.4 : 2.4; } J.bouger(s, vit / 60, 0); } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; pts += J.score(s); mx = Math.max(mx, J.score(s)); } R.push([r / K, 'marteleur ' + nom + ', ' + ['doigt immobile', 'glissé au hasard', 'va-et-vient', 'toujours vers le haut'][gl] + ' : réussite ' + Math.round(100 * r / K) + ' %, score moyen ' + Math.round(pts / K) + ', record ' + mx]); }
  R.sort((a, b) => b[0] - a[0]); console.log(R.slice(0, 8).map(x => x[1]).join('\n')); console.log('pire cas sur', R.length, 'façons de marteler :', Math.round(100 * R[0][0]) + ' %', R[0][0] <= 0.2 ? 'conforme' : 'TROP');
} else if (process.argv[2] === 'bloque') {
  // Un singe : gestes au hasard sur tous les niveaux. Aucune phase ne doit durer, aucune valeur ne doit sortir de ses bornes.
  const K = +(process.argv[3] || 40); let pire = 0, mal = 0; for (let n = 0; n < 24; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, i * 71 + n); let t = 0, d = false, vit = 0; while (!s.fini && s.t < 400) { if (s.t >= t) { d = !d; t = s.t + 0.05 + alea() * (d ? 1.8 : 0.5); vit = (alea() - 0.5) * 6 * (alea() < 0.6); d ? J.passer(s) || J.appui(s) : J.relache(s); } if (d) J.bouger(s, vit / 60, (alea() - 0.5) * 0.1); J.pas(s, 1 / 60); s.evt.length = 0; const D = s.ride; if (D && !(D.q > -3 && D.q <= 3.21 && D.v >= 0 && D.v <= 1.001 && D.S > 0.3 && D.S < 2 && isFinite(D.pts))) mal++; } pire = Math.max(pire, s.t); if (!s.fini) mal++; }
  console.log(24 * K, 'niveaux joués au hasard, le plus long :', Math.round(pire), 's ;', mal ? mal + ' ANOMALIES' : 'aucun blocage, aucune valeur hors bornes');
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue;
    const par = [], att = Array(20).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 30; n++) { if (n < 20) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
