// Étalonnage du tir en suspension (handball) par simulation, sans navigateur : des joueurs simulés (adroit, bon, moyen, maladroit,
// débutant, immobile, et plusieurs façons d'appuyer au hasard) jouent des centaines de parties.
// Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/etalon-handball.js ['{"v1":27,"seuils":[...]}'] [durée en s] [parties par profil]   (réglages à essayer, voir RHB dans jeux.js)
const J = require(require('path').join(__dirname, '..', 'jeux.js'))._coeur, R = J.REGL_HANDBALL, PAS = J.HB.PAS;
for (const [k, v] of Object.entries(JSON.parse(process.argv[2] || '{}'))) R[k] = v;
const D = +(process.argv[3] || 90), K = +(process.argv[4] || 300);
let g = 7; const alea = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
// Un joueur :
//  elan : écart type (s) de son appui autour du troisième appui ; reac : temps (s) avant de commencer à viser ;
//  vise : vitesse (m/s) à laquelle il déplace le viseur ; bruit : écart type (m) de l'endroit qu'il vise ;
//  lit : il lit l'ombre du mur et la place du gardien (il choisit, parmi les points de la cage, celui qui rapporte le plus) ;
//        sinon il vise un coin haut, d'un côté choisi d'avance ; marge : distance au cadre qu'il se garde (m) ;
//  tirs : les genres de tir qu'il sait choisir quand il lit le jeu (force, lob, rebond) ; sans lecture, toujours en force ;
//  lache : écart type (s) de son relâchement autour de l'instant visé (sommet du saut en force et à rebond, redescente pour un lob) ;
//  feinte : il montre un côté puis change au dernier moment ; auHasard : il vise un point de la cage pris au hasard à chaque tir ;
//  sept : écart type (s) de son relâchement autour de l'instant visé de la jauge, au jet de sept mètres.
// hasard : il appuie, glisse et relâche sans regarder (durées tirées au sort). marteau : il tapote sans arrêt.
const LOB_P = 0.2;                                                                                  // la puissance qu'il vise pour un lob : au milieu de la zone
// Son plan : le genre et le point visé (x, c) qui rapportent le plus, avec la puissance qu'il compte donner.
const choisir = (s, p) => {
  if (p.auHasard) return { genre: 'force', x: p.rx, c: p.rz };                                     // un point de la cage pris au hasard, sans lire le jeu
  if (!p.lit) return { genre: 'force', x: p.cote * (1.5 - p.marge), c: 2 - p.marge };             // son côté, choisi une fois pour toutes
  let mieux = null, pts = -1;
  const essai = (genre, x, c, pu) => {
    const r = J.issueHB(s, x, c, pu, genre); if (r.type !== 'but') return;
    // il préfère un point entouré de points ouverts : sa main n'est pas parfaite
    let voisins = 0; for (const [a, b] of [[-0.15, 0], [0.15, 0], [0, -0.15], [0, 0.15]]) if (J.issueHB(s, x + a, c + b, pu, genre).type === 'but') voisins++;
    const v = J.gainHB(s, r) * (0.4 + 0.15 * voisins) * (genre === 'force' ? 1 : p.risque || 0.85);
    if (v > pts) { pts = v; mieux = { genre, x, c }; }
  };
  for (let x = -1.5 + p.marge; x <= 1.5 - p.marge + 1e-9; x += 0.1) {
    if (p.tirs.includes('force')) for (let c = 0.3; c <= 2 - p.marge + 1e-9; c += 0.1) essai('force', x, c, 1);
    if (p.tirs.includes('lob')) for (let c = 1.1; c <= 2 - p.marge + 1e-9; c += 0.1) essai('lob', x, c, LOB_P);
    if (p.tirs.includes('rebond') && s.type !== 'sept') for (let c = -0.2; c >= -1.2; c -= 0.1) essai('rebond', x, c, 1);
  }
  return mieux || { genre: 'force', x: (s.gk.x > 0 ? -1 : 1) * (1.5 - p.marge), c: 2 - p.marge };
};
function partie(p, graine) {
  const s = J.creerHandball(graine); let vu = '', appui = 0, plan = null, cible = null, quand = {}, revoir = 0, bx = 0, bz = 0, suivant = 0, lache = 0;
  while (!s.fini) {
    const cle = s.phase + s.n, neuf = cle !== vu; vu = cle;
    if (p.immobile) { }
    else if (s.phase === 'fiche') { if (s.tp >= R.ficheMin + 0.3) J.appuiHB(s); }
    else if (p.hasard || p.marteau) {
      if ((s.phase === 'elan' || s.phase === 'sept') && s.t >= suivant) { if (J.appuiHB(s)) { lache = s.t + (p.marteau ? 0.05 + 0.1 * alea() : p.hasard * (0.2 + 1.6 * alea())); cible = [alea() * 4.2 - 2.1, alea() * 3.5 - 1]; } else suivant = s.t + (p.marteau ? 0.08 : 0.1 + 0.6 * alea()); }
      else if (s.phase === 'air' || s.phase === 'arme') { if (!p.marteau && cible) { s.cx += borne(cible[0] - s.cx, -4 * PAS, 4 * PAS); s.cz += borne(cible[1] - s.cz, -4 * PAS, 4 * PAS); } if (s.t >= lache) J.relacheHB(s); }
    } else if (s.phase === 'elan') {
      if (neuf) appui = Math.max(0.12, 3 * R.pas + gauss() * p.elan);
      if (s.tp >= appui) J.appuiHB(s);
    } else if (s.phase === 'sept') {
      if (neuf) appui = R.siffle + 0.2 + 0.3 * alea();
      if (s.tp >= appui) J.appuiHB(s);
    } else if (s.phase === 'air' || s.phase === 'arme') {
      const air = s.phase === 'air';
      if (neuf) {
        plan = null; cible = null; revoir = 0; p.cote = alea() < 0.5 ? -1 : 1; p.rx = (alea() * 2 - 1) * 1.15; p.rz = 0.5 + alea() * 1.3; bx = gauss() * p.bruit; bz = gauss() * p.bruit * 0.8;
        // les instants visés pour relâcher (temps réel depuis le début de la phase) : en force, le sommet du saut, ou le deuxième sommet de
        // la jauge ; en lob, la redescente, quand la puissance repasse par LOB_P
        const ts = J.sommetHB(s), dl = (1 - LOB_P) * R.fenP * ts, gl = gauss() * p.lache;
        quand = air ? { force: ts / R.ralenti + gauss() * p.lache, lob: (ts + dl) / R.ralenti + gl } : { force: R.per7 * 1.5 + gauss() * p.sept, lob: R.per7 * (1 + 0.5 + 0.5 * (1 - LOB_P)) + gauss() * p.sept };
        quand.rebond = quand.force;
      }
      const tps = air ? s.tp : s.ta, fin = air ? 2 * J.sommetHB(s) / R.ralenti - 0.1 : 9;
      if (tps >= p.reac && tps >= revoir) {
        revoir = tps + 0.18;
        plan = choisir(s, p);
        // la feinte : tant que le tir n'est pas proche, il montre le côté opposé
        cible = p.feinte && plan.genre !== 'rebond' && tps < quand[plan.genre] - 0.3 ? [-Math.sign(plan.x || 1) * 1.2, 1.2] : [plan.x + bx, plan.c + bz * (plan.c < 0 ? 0.5 : 1)];
      }
      if (cible) { const v = p.vise * PAS; s.cx += borne(cible[0] - s.cx, -v, v); s.cz += borne(cible[1] - s.cz, -v, v); }
      const q = plan ? quand[plan.genre] : quand.force;
      if (tps >= q && !s.lache) {
        // celui qui lit le jeu ne tire pas dans le mur ni sur le gardien s'il lui reste du temps : il corrige et retarde (pas pour un lob, qui n'attend pas)
        if (p.lit && (!plan || plan.genre !== 'lob') && tps < Math.min(fin, q + 0.35) && J.issueHB(s, s.ax, s.az, s.p).type !== 'but') { }
        else J.relacheHB(s);
      }
      if (air && tps >= fin && !s.lache) J.relacheHB(s);
    }
    J.pasHandball(s, PAS, D);
  }
  return s;
}
function profil(nom, p) {
  const h = Array(11).fill(0), bruts = []; let m = 0, mm = 0, max = 0, buts = 0, tirs = 0, att = 0, luc = 0, fei = 0, sep = 0, ser = 0, long = 0, lob = 0, reb = 0; const issues = {};
  for (let i = 0; i < K; i++) {
    const a = partie(p, 1000 + i * 2), b = partie(p, 1001 + i * 2), na = J.noteHandball(a), nb = J.noteHandball(b);
    h[na]++; m += na; mm += Math.max(na, nb); bruts.push(J.brutHandball(a)); max = Math.max(max, a.points, b.points); buts += a.buts; tirs += a.tirs; att += a.attaques; luc += a.lucarnes; fei += a.feintes; sep += a.septs; ser += a.serieMax; lob += a.lobs; reb += a.rebonds; long = Math.max(long, a.t, b.t);
    for (const e of a.journal) if (e.res !== 'but') issues[e.res] = (issues[e.res] || 0) + 1;
  }
  bruts.sort((x, y) => x - y); const q = u => bruts[Math.min(K - 1, Math.floor(u * K))], distincts = new Set(bruts).size;
  console.log(nom.padEnd(16), 'une partie :', (m / K).toFixed(1), '| meilleure de deux :', (mm / K).toFixed(1), '| brut p10', String(q(0.1)).padStart(4), 'médiane', String(q(0.5)).padStart(4), 'p90', String(q(0.9)).padStart(4), '(max ' + max + ', ' + distincts + ' valeurs sur ' + K + ')', '| buts', (buts / K).toFixed(1) + '/' + (tirs / K).toFixed(1) + ' tirs/' + (att / K).toFixed(1) + ' attaques', '| lucarnes', (luc / K).toFixed(1), 'feintes', (fei / K).toFixed(1), 'lobs', (lob / K).toFixed(1), 'rebonds', (reb / K).toFixed(1), '7 m', (sep / K).toFixed(1), 'série', (ser / K).toFixed(1), '| durée max', long.toFixed(1), '| notes', h.join(' '), '| manqués', JSON.stringify(Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, +(v / K).toFixed(2)]))));
}
console.log('tir en suspension, ' + D + ' s :', JSON.stringify(R));
profil('adroit', { tirs: ['force', 'lob', 'rebond'], elan: 0.035, reac: 0.12, vise: 8, bruit: 0.06, lit: true, marge: 0.2, lache: 0.06, feinte: true, sept: 0.05 });
profil('bon', { tirs: ['force', 'lob', 'rebond'], elan: 0.05, reac: 0.18, vise: 6, bruit: 0.1, lit: true, marge: 0.25, lache: 0.09, sept: 0.07 });
profil('moyen', { tirs: ['force', 'lob'], elan: 0.075, reac: 0.28, vise: 4.5, bruit: 0.16, lit: true, marge: 0.3, lache: 0.14, sept: 0.1 });
profil('maladroit', { elan: 0.11, reac: 0.38, vise: 3.5, bruit: 0.24, marge: 0.35, lache: 0.22, sept: 0.15 });
profil('débutant', { elan: 0.15, reac: 0.5, vise: 3, bruit: 0.32, marge: 0.4, lache: 0.3, sept: 0.2 });
// Le novice : calé sur une vraie partie du pharmacien (9 décembre, version 3 : 4 buts en 26 attaques, 405 points) : il vise n'importe où
// dans la cage, sans lire le mur ni le gardien, avec un timing approximatif.
profil('novice', { auHasard: true, elan: 0.13, reac: 0.45, vise: 3, bruit: 0.3, marge: 0, lache: 0.25, sept: 0.2 });
profil('immobile', { immobile: true });
// Appuyer sans regarder : en tapotant, par appuis brefs, par appuis longs.
profil('marteau', { marteau: true });
profil('hasard bref', { hasard: 0.25 });
profil('hasard long', { hasard: 1 });
// Le plafond du score brut : un automate sans défaut, ni temps de réaction.
profil('sans défaut', { risque: 1, tirs: ['force', 'lob', 'rebond'], elan: 0, reac: 0, vise: 30, bruit: 0, lit: true, marge: 0.12, lache: 0, feinte: true, sept: 0 });
