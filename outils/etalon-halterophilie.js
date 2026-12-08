// Étalonnage de l'arraché du préparatoire par simulation, sans navigateur : des joueurs simulés (adroit, moyen, maladroit, immobile,
// et plusieurs façons d'appuyer au hasard) jouent des centaines de concours. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-halterophilie.js ['{"force":3700,"seuils":[...]}'] [durée en s] [parties par profil]   (réglages à essayer, voir RHA dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_HALTEROPHILIE, PAS = J.HA.PAS;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 70), K = +(process.argv[4] || 300);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur :
//  jauge : écart type (s) de son appui autour de l'instant où la jauge d'élan passe sur la graduation ; presse : il n'attend pas la jauge ;
//  sigma : écart type (s) de son relâchement ; anticipe : il vise l'instant de l'extension (ramené dans la fenêtre valable s'il la connaît,
//  avec la probabilité « lit ») ; sinon il réagit à l'extension qu'il voit, « reaction » secondes plus tard ;
//  retard : délai (s) entre ce qu'il voit de l'équilibre et sa commande ; kp, kd : vigueur de sa correction ; tremble : bruit de sa main ;
//  repos : il attend que la jauge repasse plutôt que d'appuyer tout de suite (toujours un passage de jauge au moins).
// hasard : il appuie et relâche sans regarder (durées tirées au sort), la main au hasard pendant l'équilibre.
function partie(p, graine) {
  const s = J.creerHalterophilie(graine); let appui = null, lache = null, file = [], suivant = 0, vuPhase = '';
  while (!s.fini) {
    const ph = s.phase, neuf = ph !== vuPhase; vuPhase = ph;
    if (p.immobile) { }
    else if (p.hasard) {
      if (ph === 'prise' && s.t >= suivant) { J.appuiHalt(s, D); lache = s.t + p.hasard * (0.3 + 1.4 * alea()); }
      else if (ph === 'tirage' && s.t >= lache) { J.relacheHalt(s); suivant = s.t + 0.4 + alea(); }
      if ((ph === 'releve' || ph === 'maintien') && Math.floor(s.t * 4) !== Math.floor((s.t - PAS) * 4)) s.cmd = p.main ? alea() * 2 - 1 : 0;
    } else {
      if (ph === 'prise') {
        if (neuf) { const T = J.periodeHalt(s.charge); appui = p.presse ? 0.15 + 0.4 * alea() : Math.max(0.05, R.cible / 2 * T + gauss() * p.jauge); }
        if (s.tp >= appui) {
          J.appuiHalt(s, D);
          const L = J.lireHalt(s, s.elan), ext = L.ext === null ? (L.a === null ? 9 : L.a) : L.ext;
          let vise = ext;
          if (p.anticipe) { if (L.de !== null && alea() < p.lit) vise = Math.max(L.de + Math.min(0.04, (L.a - L.de) / 2), Math.min(L.a - Math.min(0.04, (L.a - L.de) / 2), ext)); }
          else vise = ext + p.reaction;
          lache = vise + gauss() * p.sigma;
        }
      } else if (ph === 'tirage') { if (s.tp >= lache) J.relacheHalt(s); }
      else if (ph === 'releve' || ph === 'maintien') {
        if (neuf && ph === 'releve') file = [];
        file.push([s.x, s.vx]);
        const n = Math.round(p.retard / PAS), o = file.length > n ? file[file.length - 1 - n] : null;
        if (o && Math.floor(s.t * 30) !== Math.floor((s.t - PAS) * 30)) s.cmd = Math.max(-1, Math.min(1, -(p.kp * o[0] + p.kd * o[1]) + gauss() * p.tremble));
      }
    }
    J.pasHalterophilie(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = []; let m = 0, mm = 0, max = 0, val = 0, ten = 0, pf = 0, rec = 0, long = 0; const motifs = {};
  for (let i = 0; i < K; i++) {
    const a = partie(p, 1000 + i * 2), b = partie(p, 1001 + i * 2), na = J.noteHalterophilie(a), nb = J.noteHalterophilie(b);
    h[na]++; m += na; mm += Math.max(na, nb); bruts.push(J.brutHalterophilie(a)); max = Math.max(max, a.points, b.points); val += a.valides; ten += a.tentes; pf += a.parfaits; rec += a.record; long = Math.max(long, a.t, b.t);
    for (const e of a.journal) if (!e.bon) motifs[e.motif] = (motifs[e.motif] || 0) + 1;
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(K - 1, Math.floor(u * K))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(16), 'une partie :', (m / K).toFixed(1), '| meilleure de deux :', (mm / K).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'médiane', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + max + ', ' + distincts + ' valeurs sur ' + K + ')', '| barres', (val / K).toFixed(1) + '/' + (ten / K).toFixed(1), 'parfaites', (pf / K).toFixed(1), 'record', (rec / K).toFixed(0), 'kg | durée max', long.toFixed(1), '| manqués', JSON.stringify(Object.fromEntries(Object.entries(motifs).map(([k, v]) => [k, +(v / K).toFixed(2)]))), '| notes', h.join(' '));
}
console.log('haltérophilie, ' + D + ' s :', JSON.stringify(R));
profil('adroit', { jauge: 0.05, sigma: 0.035, anticipe: true, lit: 0.9, retard: 0.16, kp: 3.2, kd: 1.5, tremble: 0.08 });
profil('bon', { jauge: 0.08, sigma: 0.05, anticipe: true, lit: 0.6, retard: 0.2, kp: 2.8, kd: 1.2, tremble: 0.12 });
profil('moyen', { jauge: 0.12, sigma: 0.07, anticipe: true, lit: 0.3, retard: 0.25, kp: 2.4, kd: 0.9, tremble: 0.2 });
profil('maladroit', { jauge: 0.2, sigma: 0.11, anticipe: false, reaction: 0.2, retard: 0.34, kp: 2, kd: 0.5, tremble: 0.35 });
profil('débutant pressé', { presse: true, sigma: 0.13, anticipe: false, reaction: 0.26, retard: 0.4, kp: 1.8, kd: 0.3, tremble: 0.45 });
profil('immobile', { immobile: true });
// Appuyer sans regarder : par à-coups brefs, en appuis longs, avec ou sans la main qui s'agite pendant l'équilibre.
profil('hasard bref', { hasard: 0.25, main: true });
profil('hasard long', { hasard: 1, main: true });
profil('hasard sans main', { hasard: 1 });
// Le plafond du score brut : un automate sans défaut, ni temps de réaction.
profil('sans défaut', { jauge: 0, sigma: 0, anticipe: true, lit: 1, retard: 0, kp: 6, kd: 3, tremble: 0 });
