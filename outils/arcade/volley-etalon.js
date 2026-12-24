// Étalonnage de la coupe des poches (arcade/jeux/volley.js) par simulation, sans navigateur : des joueurs simulés enchaînent les matchs
// jusqu'à leur première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/volley-etalon.js [parties par profil] [niveau de départ] ['{"vd":[3.1,0.17,5.4]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/volley-etalon.js blocage [parties]   (longue simulation : aucun point sans fin, aucune poche ni joueur coincé)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.VOLLEY || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'volley.js'));
const J = PharmacoArcadeNiveaux.volley._coeur, BLOC = process.argv[2] === 'blocage', K = +(BLOC ? process.argv[3] : process.argv[2]) || 200, DEP = BLOC ? 0 : +(process.argv[3] || 0);
if (!BLOC) Object.assign(J.DUR, JSON.parse(process.argv[4] || '{}'));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : reac (s) avant de courir, bruit (m) sur le point de chute, rate (s) d'écart sur une touche, oubli : chance de ne pas toucher,
// vue (0 à 1) : lit le contre et les trous, sinon vise au hasard ; contre : chance de tenter le contre ; or : goût pour la cible dorée ; bevue : chance de mal juger une chute.
function match(p, n, graine, borneT) {
  const s = J.creer(n, graine), T = s.T; J.lancer(s); let ph = '', vol = null, quand = 0, but = null, fait = true, garde = 0, tPoint = 0, max = 0, bev = 1;
  while (!s.fini && s.t < (borneT || 600)) {
    if (s.ph !== ph || s.vol !== vol) {
      ph = s.ph; vol = s.vol; fait = false; but = null; bev = alea() < p.bevue ? 3 : 1;
      if (ph === 'recoit') quand = s.t + p.reac + T.voile * vol.T * 0.35 + alea() * 0.08; else if (vol && /passe|smash|servN/.test(ph)) { quand = alea() < p.oubli ? 1e9 : s.t + vol.T + gauss() * p.rate; }
      else if (ph === 'passA' && T.contre) { const oui = alea() < p.contre && (!s.tipA || alea() > p.vue); quand = oui ? s.t + vol.T + gauss() * p.rate * 1.1 : 1e9; } else quand = 1e9;
      if (ph === 'servA' || ph === 'prepN') tPoint = s.t; if (ph === 'point') max = Math.max(max, s.t - tPoint);
    }
    if (ph === 'recoit' && s.t >= quand) { if (!but || s.t > garde) { but = [gauss() * p.bruit * bev, gauss() * p.bruit * bev]; garde = s.t + 0.35; } const c = J.chuteVue(vol), hors = Math.abs(vol.b[0]) > 4.3 || vol.b[2] < -8.3; if (!(hors && p.vue > 0.5)) J.guider(s, c.x + but[0], c.z + but[1]); }
    else if (!fait && s.t >= quand) {
      fait = true;
      if (ph === 'passe') { let z = Math.floor(alea() * 3) - 1; if (alea() < p.vue && T.bloc) z = s.O[0].cx > 0 ? -1 : 1; J.toucher(s, { zone: z }); }
      else if (ph === 'passA') J.toucher(s, { haut: true });
      else {
        // Il note quelques cibles : loin des défenseurs, hors de l'ombre du contre, dorée si elle le tente ; le maladroit en prend une au hasard.
        let m = -99, x = 0, z = 6; const nb = 1 + Math.round(p.vue * 14), L = []; for (let i = 0; i < nb; i++) L.push([(alea() - 0.5) * 6.6, alea() < 0.25 ? 1.8 : 3.6 + alea() * 3.7]); if (alea() < p.or) L.push([s.or.x, s.or.z]);
        for (const [a, b] of L) { const xn = s.b[0] + (a - s.b[0]) * 1.9 / (b + 1.9), tip = b < 2.9; let v = Math.min(...s.O.filter(o => o.z > 1.2 || ph === 'servN').map(o => Math.hypot(o.x - a, o.z - b))) - (tip ? 1.6 : 0); if (ph === 'smash' && !tip && J.couvert(s, xn)) v -= 5; if (Math.abs(a) > 3.5 || b > 7.4) v -= 0.6; if (Math.hypot(a - s.or.x, b - s.or.z) < 0.5) v += p.or; if (v > m) { m = v; x = a; z = b; } }
        J.toucher(s, { x: x + gauss() * p.vise, z: z + gauss() * p.vise });
      }
    }
    J.pas(s, 1 / 120);
    if ([s.R.x, s.R.z, ...(s.b || [])].some(v => !Number.isFinite(v) || Math.abs(v) > 15)) throw Error('position folle, niveau ' + (n + 1) + ', phase ' + s.ph);
  }
  s.max = max; if (!s.fini) throw Error('match sans fin, niveau ' + (n + 1) + ', phase ' + s.ph); return s;
}
const PROFILS = {
  adroit: { reac: 0.32, bruit: 0.3, rate: 0.065, oubli: 0.01, vue: 0.8, vise: 0.2, contre: 0.85, or: 0.9, bevue: 0.05 },
  moyen: { reac: 0.4, bruit: 0.45, rate: 0.095, oubli: 0.03, vue: 0.5, vise: 0.35, contre: 0.55, or: 0.35, bevue: 0.07 },
  maladroit: { reac: 0.46, bruit: 0.55, rate: 0.13, oubli: 0.07, vue: 0.25, vise: 0.5, contre: 0.35, or: 0.15, bevue: 0.1 },
  immobile: { reac: 99, bruit: 0, rate: 0, oubli: 1, vue: 0, vise: 0, contre: 0, or: 0, bevue: 0 },
};
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0; const h = Array(13).fill(0), parNiv = [], att = Array(20).fill(0);
  for (let i = 0; i < K; i++) {
    let n = DEP, t = 0, sc = 0;
    for (; n < DEP + 20; n++) {
      const s = match(p, n, 5000 + i * 131 + n * 7), S = J.score(s); att[Math.min(19, n)]++; t += s.t; sc += S; const q = parNiv[n] = parNiv[n] || { j: 0, g: 0, t: 0, sc: [], st: {}, c: 0 }; q.j++; q.t += s.t; q.c += s.contre; q.p = (q.p || 0) + s.pour;
      if (s.reussi) { q.g++; q.sc.push(S / (1 + n / 2)); } for (const k in s.stats) q.st[k] = (q.st[k] || 0) + s.stats[k]; if (!s.reussi) break;
    }
    niv += n - DEP; temps += t; pts += sc; h[Math.min(12, n - DEP)]++;
  }
  console.log(nom.padEnd(10), 'matchs gagnés', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le niveau 3 :', Math.round(100 * att[2] / K) + ' %, le 5 :', Math.round(100 * att[4] / K) + ' %, le 8 :', Math.round(100 * att[7] / K) + ' %, le 12 :', Math.round(100 * att[11] / K) + ' %');
  console.log('   ' + parNiv.slice(DEP, DEP + 14).map((q, i) => { if (!q) return ''; const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${DEP + i + 1}: ${Math.round(100 * q.g / q.j)}% ${Math.round(q.t / q.j)}s p${Math.round(100 * q.p / (q.p + q.c))} [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join(' | '));
  return parNiv;
}
if (BLOC) {
  let m = 0, tot = 0, points = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = match(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.max); tot += s.t; points += s.pour + s.contre; }
  console.log('blocage :', points, 'points joués en', Math.round(tot / 3600), 'h simulées, 30 niveaux, aucun match sans fin ; point le plus long', m.toFixed(1) + ' s'); process.exit(m > 50 ? 1 : 0);
}
if (require.main === module) for (const k in PROFILS) if (!process.argv[5] || process.argv[5] === k) profil(k, PROFILS[k]);
module.exports = { match, PROFILS, J };
