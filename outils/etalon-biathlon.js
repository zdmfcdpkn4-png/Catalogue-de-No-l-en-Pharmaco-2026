// Étalonnage du biathlon du préparatoire par simulation, sans navigateur : des joueurs simulés (sans défaut, adroit, bon, moyen,
// maladroit, débutant, tireur pressé, skieur sans rythme, immobile, au hasard) courent des centaines de courses.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-biathlon.js ['{"elan":1.9,"tau":9}'] [durée en s] [courses par profil]   (réglages à essayer, voir RBI dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_BIATHLON, BI = J.BI, PAS = BI.PAS;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 150), K = +(process.argv[4] || 200);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur.
//  Au ski : u : moment visé pour pousser (en part du cycle, la fenêtre parfaite va de 0,85 à 1,15) ; flou : écart type de ce moment ;
//   aero : pente (en fraction) à partir de laquelle il se laisse glisser en descente (0 : il pousse toujours) ; plafond : pouls au-dessus
//   duquel il espace ses poussées (de « freine » en part du cycle) ; approche : mètres avant le pas de tir où il relâche l'effort ;
//   pause : secondes d'inattention par tranche de dix secondes.
//  Au tir : attente : pouls sous lequel il pose le doigt (au plus « patience » secondes d'attente) ; reaction : retard (s) entre la mire et
//   ce qu'il en voit ; guide : vitesse de correction de la mire (part de l'écart par seconde) ; tremble : imprécision de son doigt ;
//   juge : part du rayon où il décide de tirer ; delai : temps de la décision au coup ; apneeMax : il tire de toute façon au bout de ce temps.
//  hasard : il touche, relâche et glisse sans regarder ; immobile : il ne touche à rien.
function partie(p) {
  const s = J.creerBiathlon(); let viseT = 0, tire = null, repos = 0, bascule = 0, attenteT = 0;
  let hist = [], vise = -1;  // ce que le joueur voit de la mire, avec son retard (effacé quand la carabine passe à la cible suivante : il le sait)
  while (!s.fini) {
    if (p.immobile) { }
    else if (s.phase === 'fiche') { if (s.tp >= R.ficheMin + 0.3) J.appuiBiathlon(s); }
    else if (p.hasard) {
      if (s.phase === 'course' && s.t >= bascule) { J.appuiBiathlon(s); bascule = s.t + 0.15 + alea() * p.hasard; }
      if (s.phase === 'tir' && s.t >= bascule) { if (s.st.apnee) J.relacheBiathlon(s); else J.appuiBiathlon(s); J.viserBiathlon(s, gauss() * 3, gauss() * 3); bascule = s.t + 0.2 + alea() * 1.5; }
    } else if (s.phase === 'course') {
      if (p.pause && Math.floor(s.t / 10) !== Math.floor((s.t - PAS) / 10)) repos = s.t + alea() * 8;
      const distrait = p.pause && s.t >= repos && s.t < repos + p.pause;
      const pente = s.pen > 0 ? 0 : J.penteBi(s.x), descente = p.aero && pente <= -p.aero && s.v > 4;
      const versStand = s.etape < 4 && s.pen <= 0 && p.approche && BI.STANDS[s.etape >> 1] - s.x < p.approche;
      let cible = p.u + (s.pouls > p.plafond ? p.freine : 0) + (versStand ? 0.5 : 0);
      if (!tire) tire = cible + gauss() * p.flou;
      const u = s.c / J.cycleBi(s);
      if (!distrait && !descente && u >= tire) { J.appuiBiathlon(s); tire = null; }
    } else if (s.phase === 'tir') {
      const q = s.st, cfg = R.seances[q.k];
      if (vise !== q.cible + 10 * q.k) { vise = q.cible + 10 * q.k; hist = []; }
      hist.push({ x: q.R.x, y: q.R.y }); if (hist.length > 400) hist.shift();
      const vu = hist[Math.max(0, hist.length - 1 - Math.round(p.reaction / PAS))];
      const ex = vu.x - BI.X[q.cible], ey = vu.y;
      J.viserBiathlon(s, -ex * p.guide * PAS + gauss() * p.tremble * Math.sqrt(PAS), -ey * p.guide * PAS + gauss() * p.tremble * Math.sqrt(PAS));
      if (!q.apnee && q.arme <= 0) {
        if (attenteT === 0) attenteT = s.t;
        if (s.pouls < p.attente || s.t - attenteT > p.patience || q.reste < 5 - q.cible) { J.appuiBiathlon(s); viseT = null; attenteT = 0; }
      } else if (q.apnee) {
        if (viseT === null && q.damp > 0.6 && Math.hypot(ex, ey) < p.juge * cfg.r) viseT = s.t + p.delai * (0.7 + 0.6 * alea());
        if ((viseT !== null && s.t >= viseT) || q.ta > p.apneeMax || q.reste < 0.3) { J.relacheBiathlon(s); viseT = null; }
      }
    }
    J.pasBiathlon(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = []; let m = 0, mm = 0, max = 0, fin = 0, temps = 0, tch = [0, 0], an = 0, rg = 0, cbo = 0, cpt = 0, prf = 0, psh = 0, pent = [0, 0], tirT = [0, 0], err = [[], []], pst = [[], []];
  const n = K;
  for (let i = 0; i < n; i++) {
    const a = partie(p), b = partie(p), na = J.noteBiathlon(a), nb = J.noteBiathlon(b);
    h[na]++; m += na; mm += Math.max(na, nb); bruts.push(J.brutBiathlon(a)); max = Math.max(max, a.pts, b.pts);
    if (a.arrivee) { fin++; temps += a.tA; }
    a.seancesFaites.forEach(x => { tch[x.k] += x.touches; tirT[x.k] += x.temps; });
    a.journal.forEach(e => { if (e.type === 'tir') err[e.k].push(Math.min(3, e.e)); if (e.type === 'stand') pst[e.k].push(e.pouls); });
    an += a.anneaux; rg += a.rouges; cbo += a.comboMax; cpt += a.comboPts; prf += a.parfaites / Math.max(1, a.poussees); psh += a.poussees; pent[0] += a.inter[0] || 0; pent[1] += a.poulsMax;
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(n - 1, Math.floor(u * n))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(16), 'note', (m / n).toFixed(1), '| meilleure de deux', (mm / n).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'méd.', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + Math.round(max) + ', ' + distincts + ' valeurs sur ' + n + ')',
    '| arrivés', Math.round(100 * fin / n) + ' %', 'en', fin ? (temps / fin).toFixed(1) + ' s' : '-', '| couché', (tch[0] / n).toFixed(1) + '/5', (tirT[0] / n).toFixed(1) + ' s', 'debout', (tch[1] / n).toFixed(1) + '/5', (tirT[1] / n).toFixed(1) + ' s', '| anneaux', (an / n).toFixed(1), 'rouge', (rg / n).toFixed(1), 'combo', (cbo / n).toFixed(1), '(' + (cpt / n).toFixed(0) + ' pts)', 'parfaites', Math.round(100 * prf / n) + ' %', 'poussées', (psh / n).toFixed(0), '1er tir à', (pent[0] / n).toFixed(1) + ' s', 'pouls max', (pent[1] / n).toFixed(0), '| écart moyen', err.map(L => (L.reduce((x, y) => x + y, 0) / Math.max(1, L.length)).toFixed(2)).join(' / '), 'pouls au stand', pst.map(L => (L.reduce((x, y) => x + y, 0) / Math.max(1, L.length)).toFixed(0)).join(' / '), '| notes', h.join(' '));
}
console.log('biathlon du préparatoire, barrière ' + D + ' s, ' + BI.LONG + ' m :', JSON.stringify(R));
const AD = { u: 0.9, flou: 0.06, aero: 0.04, plafond: 172, freine: 0.25, approche: 30, pause: 0, attente: 140, patience: 3, reaction: 0.15, guide: 6, tremble: 1, juge: 0.5, delai: 0.12, apneeMax: 3.5 };
profil('sans défaut', Object.assign({}, AD, { flou: 0.01, reaction: 0.05, guide: 10, tremble: 0.2, juge: 0.35, delai: 0.05 }));
profil('adroit', AD);
profil('bon', { u: 0.95, flou: 0.12, aero: 0.05, plafond: 176, freine: 0.2, approche: 20, pause: 0.3, attente: 150, patience: 2.5, reaction: 0.22, guide: 4.5, tremble: 1.6, juge: 0.6, delai: 0.18, apneeMax: 4 });
profil('moyen', { u: 1, flou: 0.2, aero: 0.07, plafond: 182, freine: 0.15, approche: 10, pause: 0.8, attente: 160, patience: 2, reaction: 0.3, guide: 3.5, tremble: 2.2, juge: 0.75, delai: 0.25, apneeMax: 4.5 });
profil('maladroit', { u: 1, flou: 0.32, aero: 0.1, plafond: 195, freine: 0.1, approche: 0, pause: 1.5, attente: 175, patience: 1.5, reaction: 0.4, guide: 2.5, tremble: 3, juge: 0.9, delai: 0.32, apneeMax: 5 });
profil('débutant', { u: 0.9, flou: 0.45, aero: 0, plafond: 999, freine: 0, approche: 0, pause: 2.5, attente: 999, patience: 0.5, reaction: 0.5, guide: 1.8, tremble: 4, juge: 1, delai: 0.4, apneeMax: 6 });
profil('tireur pressé', Object.assign({}, AD, { attente: 999, patience: 0, juge: 0.9, delai: 0.1 }));
profil('martèle au ski', Object.assign({}, AD, { u: 0.5, flou: 0.1, aero: 0, plafond: 999, approche: 0 }));
profil('immobile', { immobile: true });
profil('hasard bref', { hasard: 0.4 });
profil('hasard lent', { hasard: 1.5 });
