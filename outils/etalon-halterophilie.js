// Étalonnage du total du préparatoire (développé strict, squat, soulevé de terre) par simulation, sans navigateur : des joueurs simulés
// (adroit, moyen, maladroit, immobile, et plusieurs façons d'appuyer au hasard) jouent des centaines de concours.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-halterophilie.js ['{"marge":1.42,"seuils":[...]}'] [durée en s] [parties par profil]   (réglages à essayer, voir RHA dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_HALTEROPHILIE, PAS = J.HA.PAS, MV = J.HA.MV;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 120), K = +(process.argv[4] || 300);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur :
//  jauge : écart type (s) de son appui autour de l'instant où la jauge d'élan passe sur la graduation ; presse : il n'attend pas la jauge ;
//  sigma : écart type (s) de ses relâchements et de ses reprises ; garde : la marge (s) qu'il se laisse après le trait doré ;
//  anticipe : il vise l'instant du trait doré (verrouillage, parallèle, contact au sol) ; sinon il réagit à ce qu'il voit, « reaction » s plus tard ;
//  pause : temps qu'il prend debout entre deux squats ;
//  retard : délai (s) entre ce qu'il voit de l'équilibre et sa commande ; kp, kd : vigueur de sa correction ; tremble : bruit de sa main.
// hasard : il appuie et relâche sans regarder (durées tirées au sort), la main au hasard pendant l'équilibre.
function partie(p, graine) {
  const s = J.creerHalterophilie(graine); let appui = null, quand = null, file = [], suivant = 0, vu = '', lache = 0;
  const viser = attendu => s.t + (p.anticipe ? attendu + p.garde : attendu + p.reaction) + gauss() * p.sigma;
  while (!s.fini) {
    const m = MV[s.mv], cle = s.phase + '/' + s.temps + '/' + s.rep, neuf = cle !== vu; vu = cle;
    if (p.immobile) { }
    else if (s.phase === 'fiche') { if (s.tp >= R.ficheMin + 0.3) { J.appuiHalt(s, D); if (s.tient) J.relacheHalt(s); } }   // un appui lance le chrono de la manche
    else if (p.hasard) {
      if ((s.phase === 'prise' || s.phase === 'geste') && !s.tient && s.t >= suivant) { if (J.appuiHalt(s, D)) lache = s.t + p.hasard * (0.3 + 1.4 * alea()); }
      else if (s.phase === 'geste' && s.tient && s.t >= lache) { J.relacheHalt(s); suivant = s.t + 0.1 + 0.5 * alea(); }
      if (s.phase === 'maintien' && Math.floor(s.t * 4) !== Math.floor((s.t - PAS) * 4)) s.cmd = p.main ? alea() * 2 - 1 : 0;
    } else if (s.phase === 'prise') {
      if (neuf) { const T = J.periodeHalt(J.relatifHalt(s)); appui = p.presse ? 0.15 + 0.4 * alea() : Math.max(0.05, R.cible / 2 * T + gauss() * p.jauge); }
      if (s.tp >= appui) J.appuiHalt(s, D);
    } else if (s.phase === 'geste') {
      const tp = s.temps;
      if (neuf && tp !== 'verrou' && tp !== 'fond' && tp !== 'sol') {
        quand = null;
        if (tp === 'montee' && m.id !== 'squat') { const T = J.prevoirHalt(s); quand = T === null ? Infinity : viser(T); }
        else if (tp === 'flexion') quand = viser((s.y - m.par) / (R.descente * J.allureHalt(s)));
        else if (tp === 'pose') quand = s.t + (p.anticipe ? 0.15 : p.reaction + 0.25) + Math.abs(gauss()) * p.sigma;   // la reprise n'a plus de rythme à tenir
        else if (tp === 'debout') quand = s.t + p.pause * (0.7 + 0.6 * alea());
      }
      if (quand !== null && s.t >= quand) {
        if (tp === 'pose' || tp === 'sol' || tp === 'debout') { if (!s.tient) J.appuiHalt(s, D); if (tp !== 'pose') quand = null; }
        else if (s.tient && (tp === 'montee' && m.id !== 'squat' || tp === 'verrou' || tp === 'flexion' || tp === 'fond')) { J.relacheHalt(s); quand = null; }
      }
    } else if (s.phase === 'maintien') {
      if (neuf) file = [];
      file.push([s.x, s.vx]);
      const n = Math.round(p.retard / PAS), o = file.length > n ? file[file.length - 1 - n] : null;
      if (o && Math.floor(s.t * 30) !== Math.floor((s.t - PAS) * 30)) s.cmd = Math.max(-1, Math.min(1, -(p.kp * o[0] + p.kd * o[1]) + gauss() * p.tremble));
    }
    J.pasHalterophilie(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = [], rec = [0, 0, 0]; let m = 0, mm = 0, max = 0, val = 0, ten = 0, pf = 0, tot = 0, long = 0; const motifs = {};
  for (let i = 0; i < K; i++) {
    const a = partie(p, 1000 + i * 2), b = partie(p, 1001 + i * 2), na = J.noteHalterophilie(a), nb = J.noteHalterophilie(b);
    h[na]++; m += na; mm += Math.max(na, nb); bruts.push(J.brutHalterophilie(a)); max = Math.max(max, a.points, b.points); val += a.valides; ten += a.tentes; pf += a.parfaits; tot += J.totalHalt(a); long = Math.max(long, a.t, b.t);
    a.records.forEach((r, k) => { rec[k] += r; });
    for (const e of a.journal) if (!e.bon) { const c = e.mv.slice(0, 1) + ':' + e.motif; motifs[c] = (motifs[c] || 0) + 1; }
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(K - 1, Math.floor(u * K))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(16), 'une partie :', (m / K).toFixed(1), '| meilleure de deux :', (mm / K).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'médiane', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + max + ', ' + distincts + ' valeurs sur ' + K + ')', '| barres', (val / K).toFixed(1) + '/' + (ten / K).toFixed(1), 'parfaites', (pf / K).toFixed(1), '| records', rec.map(r => (r / K).toFixed(0)).join('/'), 'total', (tot / K).toFixed(0), 'kg | durée max', long.toFixed(1), '| notes', h.join(' '), '| manqués', JSON.stringify(Object.fromEntries(Object.entries(motifs).map(([k, v]) => [k, +(v / K).toFixed(2)]))));
}
console.log('total du préparatoire, ' + D + ' s :', JSON.stringify(R));
profil('adroit', { jauge: 0.05, sigma: 0.035, garde: 0.04, anticipe: true, pause: 0.25, retard: 0.16, kp: 3.2, kd: 1.5, tremble: 0.08 });
profil('bon', { jauge: 0.08, sigma: 0.05, garde: 0.06, anticipe: true, pause: 0.35, retard: 0.2, kp: 2.8, kd: 1.2, tremble: 0.12 });
profil('moyen', { jauge: 0.12, sigma: 0.07, garde: 0.08, anticipe: true, pause: 0.45, retard: 0.25, kp: 2.4, kd: 0.9, tremble: 0.2 });
profil('maladroit', { jauge: 0.2, sigma: 0.11, anticipe: false, reaction: 0.22, pause: 0.6, retard: 0.34, kp: 2, kd: 0.5, tremble: 0.35 });
profil('débutant pressé', { presse: true, sigma: 0.13, anticipe: false, reaction: 0.28, pause: 0.7, retard: 0.4, kp: 1.8, kd: 0.3, tremble: 0.45 });
profil('immobile', { immobile: true });
// Appuyer sans regarder : par à-coups brefs, en appuis longs, avec ou sans la main qui s'agite pendant l'équilibre.
profil('hasard bref', { hasard: 0.25, main: true });
profil('hasard long', { hasard: 1, main: true });
profil('hasard sans main', { hasard: 1 });
// Le plafond du score brut : un automate sans défaut, ni temps de réaction.
profil('sans défaut', { jauge: 0, sigma: 0, garde: 0.004, anticipe: true, pause: 0.02, retard: 0, kp: 6, kd: 3, tremble: 0 });
