// Étalonnage de l'échappée du préparatoire (le vélo) par simulation, sans navigateur : des joueurs simulés (sans défaut, adroit, bon,
// moyen, maladroit, débutant, sans vitesses, immobile, au hasard) roulent des centaines d'étapes.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-velo.js ['{"pic":400,"reserve":7000}'] [durée en s] [parties par profil]   (réglages à essayer, voir RVE dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_VELO, PAS = J.VE.PAS;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 90), K = +(process.argv[4] || 200);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur :
//  bas, haut : il change de vitesse quand sa cadence sort de cette plage (tr/min) ; reaction : délai (s) entre ce qu'il voit et son geste,
//  flou : écart type de ce délai ; rate : part des changements faits dans le mauvais sens ; aero : pente (en fraction) à partir de laquelle
//  il relâche en descente pour récupérer (0 : il pédale toujours) ; garde : part de réserve sous laquelle il lève le pied dès qu'il roule vite ;
//  pause : secondes de roue libre involontaire par tranche de dix secondes (doigt levé, hésitation) ;
//  fixe : il ne change jamais de vitesse ; hasard : il appuie, relâche et change de vitesse sans regarder.
function partie(p) {
  const s = J.creerVelo(); let geste = null, repos = 0, suivant = 0, bascule = 0;
  while (!s.fini) {
    if (p.immobile) { }
    else if (s.phase === 'fiche') { if (s.tp >= R.ficheMin + 0.3) J.appuiVelo(s); }
    else if (p.hasard) {
      if (s.t >= bascule) { if (s.tient) J.relacheVelo(s); else J.appuiVelo(s); bascule = s.t + (s.tient ? p.hasard * (0.3 + 2 * alea()) : 0.2 + 0.8 * alea()); }
      if (s.t >= suivant) { J.vitesseVelo(s, alea() < 0.5 ? 1 : -1); suivant = s.t + 0.3 + 2 * alea(); }
    } else {
      // Le doigt : il tient, sauf en descente franche (position aérodynamique) et pendant ses moments d'inattention.
      const descente = p.aero && s.pente <= -p.aero && s.v > R.vAero, econome = p.garde && s.res < p.garde * R.reserve && s.pente < -0.01 && s.v > 8;
      if (p.pause && Math.floor(s.t / 10) !== Math.floor((s.t - PAS) / 10)) repos = s.t + alea() * 8;
      const distrait = p.pause && s.t >= repos && s.t < repos + p.pause;
      const veut = !(descente || econome || distrait);
      if (veut && !s.tient) J.appuiVelo(s); else if (!veut && s.tient) J.relacheVelo(s);
      // Les vitesses : il vise la plage verte, avec son temps de réaction.
      if (!p.fixe && s.t >= suivant) {
        const c = s.cad, sens = c > p.haut ? 1 : c < p.bas && s.v > 0.5 ? -1 : 0;
        if (sens && !geste) geste = { t: s.t + Math.max(0.05, p.reaction + gauss() * p.flou), sens: alea() < (p.rate || 0) ? -sens : sens };
        if (geste && s.t >= geste.t) { J.vitesseVelo(s, geste.sens); geste = null; suivant = s.t + 0.25; }
      }
    }
    J.pasVelo(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = []; let m = 0, mm = 0, max = 0, dist = 0, dbl = 0, cols = 0, cbo = 0, cpt = 0, liv = 0, niv = 0, vert = 0, rup = 0, pieds = 0, chg = 0, vmax = 0;
  const n = p.hasard || p.pause || p.flou ? K : 1;                                                  // sans hasard, l'étape se joue toujours pareil
  for (let i = 0; i < n; i++) {
    const a = partie(p), b = partie(p), na = J.noteVelo(a), nb = J.noteVelo(b);
    h[na]++; m += na; mm += Math.max(na, nb); bruts.push(J.brutVelo(a)); max = Math.max(max, a.pts, b.pts); dist += a.x; dbl += a.doubles; cols += a.cols; cbo += a.comboMax; cpt += a.comboPts; liv += a.livraisons; niv += a.niveauMax; vert += a.vertT / D; rup += a.ruptures; pieds += a.pieds; chg += a.changes; vmax = Math.max(vmax, a.vmax);
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(n - 1, Math.floor(u * n))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(18), 'une partie :', (m / n).toFixed(1), '| meilleure de deux :', (mm / n).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'médiane', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + Math.round(max) + ', ' + distincts + ' valeurs sur ' + n + ')',
    '| ' + (dist / n).toFixed(0) + ' m, doublés', (dbl / n).toFixed(1), 'sommets', (cols / n).toFixed(1), 'livraisons', (liv / n).toFixed(1), 'combo max', (cbo / n).toFixed(1), '(' + (cpt / n).toFixed(0) + ' pts)', 'rythme max', (niv / n).toFixed(1), 'dans le vert', Math.round(100 * vert / n) + ' %', 'ruptures', (rup / n).toFixed(1), 'pieds à terre', (pieds / n).toFixed(1), 'changements', (chg / n).toFixed(0), 'pointe', Math.round(vmax * 3.6) + ' km/h', '| notes', h.join(' '));
}
console.log('échappée du préparatoire, ' + D + ' s, étape de ' + J.VE.LONG + ' m :', JSON.stringify(R));
profil('adroit', { bas: 76, haut: 104, reaction: 0.25, flou: 0.08, aero: 0.04, garde: 0.3, pause: 0 });
profil('bon', { bas: 70, haut: 110, reaction: 0.4, flou: 0.12, aero: 0.05, rate: 0.03, pause: 0.4 });
profil('moyen', { bas: 62, haut: 118, reaction: 0.6, flou: 0.2, aero: 0.07, rate: 0.08, pause: 0.8 });
profil('maladroit', { bas: 50, haut: 130, reaction: 0.9, flou: 0.3, rate: 0.15, pause: 1.5 });
profil('débutant', { bas: 40, haut: 140, reaction: 1.4, flou: 0.5, rate: 0.3, pause: 2.5 });
profil('sans vitesses', { fixe: true });
profil('immobile', { immobile: true });
// Appuyer et glisser sans regarder : par à-coups brefs ou en appuis longs.
profil('hasard bref', { hasard: 0.3 });
profil('hasard long', { hasard: 1.5 });
// Le plafond du score brut : un automate sans défaut, ni temps de réaction. Et le même qui ne relâche jamais en descente.
profil('sans défaut', { bas: 78, haut: 102, reaction: 0.02, flou: 0, aero: 0.035, garde: 0.35 });
profil('sans défaut, pédale toujours', { bas: 78, haut: 102, reaction: 0.02, flou: 0 });
