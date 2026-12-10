// Étalonnage du 100 mètres bain-marie par simulation, sans navigateur : des joueurs simulés (sans défaut, adroit, bon, moyen, maladroit,
// débutant, marteleur, un seul bras, sans souffle, immobile, au hasard) nagent des centaines de courses.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-natation.js ['{"elan":0.85,"kT":20}'] [durée en s] [courses par profil]   (réglages à essayer, voir RNA dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_NATATION, NA = J.NA, PAS = NA.PAS;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 90), K = +(process.argv[4] || 300);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur.
//  Au départ : reac, reacFlou : temps de réaction au bip et son écart type ; faux : probabilité de partir avant le bip.
//  En nage : u : moment visé pour le coup de bras (en part du cycle, la fenêtre parfaite va de 0,85 à 1,2) ; flou : écart type de ce
//   moment ; meme : probabilité de se tromper de bras ; respN : il respire tous les respN coups (0 : jamais de lui-même) ; panique :
//   réserve d'air sous laquelle il respire à chaque coup ; oubli : probabilité d'oublier une respiration ; pause : secondes d'inattention
//   par tranche de dix secondes.
//  En coulée : reprise, repriseFlou : vitesse à laquelle il reprend la nage (la fenêtre va de 1,85 à 2,2 m/s) et son écart type.
//  Au mur : vir, virFlou : distance au mur visée pour la culbute (la fenêtre va de 0,7 à 1,3 m), touche pour l'arrivée (0,8 à 1,4 m) ;
//   aveugle : il ne regarde pas le mur et continue à nager en rythme (le coup suivant fait la culbute où il tombe).
//  hasard : il touche à gauche ou à droite sans regarder ; immobile : il ne touche à rien.
function partie(p, graine) {
  const s = J.creerNatation(graine);
  let cibleU = null, reacT = null, repriseV = null, virD = null, bascule = 0, lacher = -1, tenu = -1, repos = 0;
  const toucher = (cote, duree) => { if (tenu >= 0) { J.relacheNatation(s, tenu); tenu = -1; } const r = J.appuiNatation(s, cote); tenu = cote; lacher = s.t + duree; return r; };
  const autre = () => s.bras < 0 ? (alea() < 0.5 ? 0 : 1) : 1 - s.bras;
  while (!s.fini) {
    if (tenu >= 0 && s.t >= lacher) { J.relacheNatation(s, tenu); tenu = -1; }
    if (p.immobile) { }
    else if (s.phase === 'fiche') { if (s.tp >= R.ficheMin + 0.3) toucher(0, 0.08); }
    else if (p.hasard) { if (s.t >= bascule) { toucher(alea() < 0.5 ? 0 : 1, alea() < 0.3 ? 0.4 : 0.08); bascule = s.t + 0.12 + alea() * p.hasard; } }
    else if (s.phase === 'marques') {
      if (reacT === null) reacT = p.faux && alea() < p.faux ? -0.3 : Math.max(0.13, p.reac + gauss() * p.reacFlou);
      if (s.tm - s.signal >= reacT) { toucher(0, 0.08); reacT = null; }
    } else if (s.phase === 'coulee') {
      if (repriseV === null) repriseV = p.reprise + gauss() * p.repriseFlou;
      if (s.sousT >= R.couleeMin && s.v <= repriseV) { toucher(autre(), 0.08); repriseV = null; cibleU = null; }
    } else if (s.phase === 'nage') {
      if (p.pause && Math.floor(s.t / 10) !== Math.floor((s.t - PAS) / 10)) repos = s.t + alea() * 8;
      const distrait = p.pause && s.t >= repos && s.t < repos + p.pause, dm = R.bassin - s.d;
      if (dm < R.zone && !p.aveugle) {
        if (virD === null) virD = (s.L === R.longueurs - 1 ? p.touche : p.vir) + gauss() * p.virFlou;
        if (dm <= virD) { toucher(autre(), 0.08); virD = null; cibleU = null; }
      } else if (!distrait) {
        if (cibleU === null) cibleU = Math.max(0.15, p.u + gauss() * p.flou);
        if (s.c / R.cycle >= cibleU) {
          const cote = p.meme && alea() < p.meme && s.bras >= 0 ? s.bras : p.unBras ? 0 : autre();
          const n = s.depuisResp + 1, veut = (p.respN && n >= p.respN && !(p.oubli && alea() < p.oubli)) || s.o2 < p.panique;
          toucher(cote, veut ? R.respT + 0.1 : 0.08); cibleU = null;
        }
      }
    } else { virD = null; }
    J.pasNatation(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = [], pl = [0, 0, 0, 0]; let m = 0, mm = 0, max = 0, fin = 0, temps = 0, tmin = 999, cbo = 0, cpt = 0, prf = 0, cps = 0, rsp = 0, tro = 0, tas = 0, chc = 0, fx = 0, cuP = 0, cuN = 0, coB = 0, coN = 0, tch = 0, lgn = 0, reac = 0, dist = 0;
  const n = K;
  for (let i = 0; i < n; i++) {
    const a = partie(p, 1000 + i * 7919), b = partie(p, 500000 + i * 104729), c = partie(p, 900000 + i * 1299709), na = J.noteNatation(a);
    h[na]++; m += na; mm += Math.max(na, J.noteNatation(b), J.noteNatation(c)); bruts.push(J.brutNatation(a)); max = Math.max(max, a.pts, b.pts, c.pts);
    if (a.arrivee) { fin++; temps += a.tA; tmin = Math.min(tmin, a.tA); pl[a.place - 1]++; }
    cbo += a.comboMax; cpt += a.comboPts; prf += a.parfaits / Math.max(1, a.coups); cps += a.coups; rsp += a.resp; tro += a.trois; tas += a.tasses; chc += a.chocs; fx += a.faux;
    a.culs.forEach(k => { cuN++; if (k.parfaite) cuP++; }); a.coulees.forEach(k => { coN++; if (k.belle) coB++; }); if (a.touche && a.touche.parfaite) tch++; lgn += a.longueursNettes; reac += a.reac || 0; dist += J.distNa(a);
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(n - 1, Math.floor(u * n))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(16), 'note', (m / n).toFixed(1), '| meilleure de trois', (mm / n).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'méd.', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + Math.round(max) + ', ' + distincts + ' valeurs sur ' + n + ')',
    '| arrivés', Math.round(100 * fin / n) + ' %', 'en', fin ? (temps / fin).toFixed(1) + ' s (min ' + tmin.toFixed(1) + ')' : '-', 'places', pl.join('/'), '| ' + (dist / n).toFixed(0) + ' m', 'réaction', (reac / n).toFixed(2), 'faux', (fx / n).toFixed(2), '| coups', (cps / n).toFixed(0), 'parfaits', Math.round(100 * prf / n) + ' %', 'souffles', (rsp / n).toFixed(1), 'dont trois temps', (tro / n).toFixed(1), 'tasses', (tas / n).toFixed(1),
    '| culbutes parfaites', cuN ? Math.round(100 * cuP / cuN) + ' %' : '-', 'chocs', (chc / n).toFixed(1), 'belles coulées', coN ? Math.round(100 * coB / coN) + ' %' : '-', 'touche', Math.round(100 * tch / n) + ' %', 'longueurs nettes', (lgn / n).toFixed(1), '| combo', (cbo / n).toFixed(1), '(' + (cpt / n).toFixed(0) + ' pts)', '| notes', h.join(' '));
}
console.log('100 mètres bain-marie, barrière ' + D + ' s :', JSON.stringify(R));
const AD = { reac: 0.33, reacFlou: 0.05, faux: 0.03, u: 0.92, flou: 0.05, meme: 0, respN: 3, panique: 20, oubli: 0, pause: 0, reprise: 2.05, repriseFlou: 0.1, vir: 1.05, virFlou: 0.15, touche: 1.15 };
profil('sans défaut', Object.assign({}, AD, { reac: 0.25, reacFlou: 0.02, faux: 0, u: 0.87, flou: 0.01, repriseFlou: 0.03, vir: 1, virFlou: 0.05 }));
profil('adroit', AD);
profil('bon', { reac: 0.4, reacFlou: 0.08, faux: 0.05, u: 0.98, flou: 0.1, meme: 0.01, respN: 3, panique: 25, oubli: 0.1, pause: 0.2, reprise: 2.05, repriseFlou: 0.2, vir: 1.1, virFlou: 0.25, touche: 1.2 });
profil('moyen', { reac: 0.5, reacFlou: 0.12, faux: 0.08, u: 1.02, flou: 0.17, meme: 0.03, respN: 3, panique: 30, oubli: 0.25, pause: 0.6, reprise: 2, repriseFlou: 0.35, vir: 1.2, virFlou: 0.4, touche: 1.3 });
profil('maladroit', { reac: 0.62, reacFlou: 0.18, faux: 0.12, u: 1.05, flou: 0.28, meme: 0.08, respN: 4, panique: 30, oubli: 0.4, pause: 1.2, reprise: 1.9, repriseFlou: 0.5, vir: 1.3, virFlou: 0.6, touche: 1.4 });
profil('débutant', { reac: 0.8, reacFlou: 0.25, faux: 0.15, u: 0.95, flou: 0.4, meme: 0.15, respN: 0, panique: 25, oubli: 0, pause: 2, reprise: 1.7, repriseFlou: 0.6, vir: 1.5, virFlou: 0.8, touche: 1.5, aveugle: true });
profil('marteleur', Object.assign({}, AD, { u: 0.35, flou: 0.08, aveugle: true, reprise: 3.5 }));
profil('un seul bras', Object.assign({}, AD, { unBras: true }));
profil('sans souffle', Object.assign({}, AD, { respN: 0, panique: -1 }));
profil('souffle à chaque', Object.assign({}, AD, { respN: 1 }));
profil('souffle à cinq', Object.assign({}, AD, { respN: 5 }));
profil('mur ignoré', Object.assign({}, AD, { aveugle: true }));
profil('immobile', { immobile: true });
profil('hasard bref', { hasard: 0.4 });
profil('hasard lent', { hasard: 1.5 });
