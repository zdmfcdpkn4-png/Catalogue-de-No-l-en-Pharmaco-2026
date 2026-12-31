// Étalonnage du penalty d'arcade (arcade/jeux/penalty.js) par simulation, sans navigateur : des tireurs simulés enchaînent les rencontres
// jusqu'à leur première élimination. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Tirage de chaque niveau (table TIRAGES du jeu) : node outils/arcade/equite.js penalty choisir
// Usage : node outils/arcade/penalty-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/penalty-etalon.js gardiens [tirs]   part de buts de chaque frappe contre chaque gardien, tirs parfaits au hasard des coins (ce qui le trompe)
//         node outils/arcade/penalty-etalon.js issues [parties]  ce que deviennent les tirs, niveau par niveau, joueurs mis d'office à chaque niveau (réussite comprise)
//         node outils/arcade/penalty-etalon.js bloque [parties]  parties au hasard ou sans rien toucher sur 30 niveaux : tout doit finir, aucune phase trop longue
//         node outils/arcade/penalty-etalon.js etoiles            points et étoiles pour 1 but sur 2, 2 sur 3, 3 sur 4, tous sans lucarne ni vert, tous bien placés au vert : résultats imposés, aucun joueur simulé
//         node outils/arcade/penalty-etalon.js montee            par niveau : étapes, fonctions (les neuves marquées), durée, score sans faute, avec une puis deux petites erreurs, avec les finesses
//         node outils/arcade/penalty-etalon.js progres [parties] un joueur moyen dont la précision progresse ; et les profils avec 40 puis 80 ms de retard d'écran
//         node outils/arcade/penalty-etalon.js marteau [parties] niveau 1 joué en martelant, sans viser : ne doit pas réussir plus d'une fois sur cinq
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.JEU ? require('path').resolve(process.env.JEU) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'penalty.js')); // JEU=<fichier> : une autre version du jeu
const J = PharmacoArcadeNiveaux.penalty._coeur;
// L'épreuve du niveau, la même pour tous : la formule de PharmacoSocle.graineNiveau, relue dans arcade/socle.js. Seuls le gardien et l'adversaire changent d'une partie à l'autre.
const graineNiveau = Function(require('fs').readFileSync(require('path').join(__dirname, '../../arcade/socle.js'), 'utf8').match(/function graineNiveau[^\n]*/)[0] + '\nreturn graineNiveau;')(), EPREUVE = n => graineNiveau('penalty', n, J.TIRAGES[n]);
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// lit : part des tirs où il a compris le gardien (il choisit parmi `idees` tirs essayés de tête) ; vise : erreur du viseur (m) ; tps : erreur sur le moment de lâcher (s) ;
// patience : attend le bon moment du gardien ; coin : goût des coins ; reac, main : réaction (s) et erreur (m) en défense ; regarde : suit le regard du tireur ; vent : part du vent corrigée.
const PROFILS = {
  expert: { lit: 0.97, idees: 26, vise: 0.075, tps: 0.04, patience: 1, coin: 1, reac: 0.33, main: 0.16, regarde: 0.9, vent: 0.97, prepa: 0.4, ruse: 0.6 },
  adroit: { ruse: 0.3, lit: 0.9, idees: 14, vise: 0.13, tps: 0.07, patience: 0.9, coin: 1, reac: 0.38, main: 0.24, regarde: 0.8, vent: 0.92, prepa: 0.5 },
  moyen: { ruse: 0.08, lit: 0.6, idees: 7, vise: 0.24, tps: 0.17, patience: 0.5, coin: 0.7, reac: 0.48, main: 0.36, regarde: 0.5, vent: 0.7, prepa: 0.9 },
  maladroit: { lit: 0.3, idees: 4, vise: 0.4, tps: 0.32, patience: 0.15, coin: 0.4, reac: 0.6, main: 0.55, regarde: 0.25, vent: 0.35, prepa: 1.3 },
};
const pick = L => L[Math.floor(alea() * L.length)];
// Où sera la cible à l'arrivée du ballon.
const devant = (s, ty) => s.cible.cx + s.cible.amp * Math.sin(s.cible.p + s.cible.w * (J.REG.frappe + J.TIRS[ty].T * 0.95));
function idee(p, s) {
  if (s.cible) { const ty = pick(s.L.types); return { x: s.cible.x + (devant(s, ty) - s.cible.x) * p.lit, y: s.cible.y, ty }; }
  // L'idée du niveau : la zone la mieux payée, le vert libre, le numéro suivant ; plus ou moins souvent selon l'adresse.
  const Z = k => { const z = J.ZONES[k]; return { x: z[0], y: z[1], ty: pick(s.L.types), z: k }; }; if (alea() < p.coin * 0.85) { if (s.zones) return Z(s.zones.k[alea() < 0.5 ? 0 : 1]); if (s.fant) return Z(s.fant.vert); if (s.seq) return Z(s.seq[s.si]); }
  if (s.or && alea() < p.coin * 0.55) return { x: s.or.x, y: s.or.y, ty: pick(s.L.types) };
  const m = p.coin, marge = 0.3 + p.vise * 1.3; return { x: (alea() < 0.5 ? -1 : 1) * (alea() < 0.12 ? 0.2 : (J.LG - marge) * (0.55 + 0.45 * (m + (1 - m) * alea()))), y: alea() < 0.5 ? 0.35 + 0.3 * alea() : J.HG - marge - 0.5 * alea(), ty: pick(s.L.types) };
}
function choisir(p, s) {
  if (alea() > p.lit) return idee(p, s); let bon = null, note = -1;
  for (let i = 0; i < p.idees; i++) { const c = idee(p, s), y = c.y + (c.y > .6 ? s.L.lourd : 0), r = J.essayer(s, c.x - s.vent, y, c.ty), q = r === 'but' ? 1 + p.coin * J.compter(s, { XA: c.x, YA: c.y, type: c.ty, parf: 1, dore: s.dor && s.dor.on }).k / 130 + 0.3 * alea() : 0; if (q > note) { note = q; bon = c; } }
  return bon;
}
function partie(p, n, graine, forme, memoire, epreuve) {
  const s = J.creer(n, epreuve || EPREUVE(n), memoire, false, graine), f = forme; let tir = null, def = null;
  while (!s.fini && s.t < 400) {
    if (s.phase === 'vise') {
      if (!tir) tir = { quand: s.tp + p.prepa * (0.6 + 0.8 * alea()) * (s.cible ? 0.6 : 1), n: 0 };
      if (s.dor && tir.or === undefined) tir.or = alea() < p.lit; if (s.tenu < 0 && s.tp > tir.quand && !(tir.or && s.tp < s.dor.debut - 0.5)) {
        J.presser(s); const c = choisir(p, s); tir.c = c; s.type = c.ty; tir.ex = gauss() * p.vise * f; tir.ey = gauss() * p.vise * f * 0.7; tir.fin = J.REG.t1 + J.fen(s) * 0.35 + (gauss() * p.tps + (p.retard || 0)) * f; tir.ruse = s.n > 0 && !s.mefie && !s.cible && Math.abs(c.x) > 1.5 && alea() < (p.ruse || 0); tir.max = tir.fin + (alea() < p.patience ? 0.5 : 0); s.type = c.ty; if (s.L.glisse) { tir.ex *= 1.2; }
      } else if (s.tenu >= 0) {
        const c = tir.c, vis = s.g.q.style === 'miroir' && s.tenu < tir.fin - 0.2 && p.lit > 0.5 ? -c.x : tir.ruse && s.tenu < 0.38 ? -Math.sign(c.x) * 2.2 : c.x, k = Math.min(1, J.PAS_SIM * 9); s.vx += (vis + tir.ex - s.vent * p.vent - s.vx) * k; s.vy += (Math.max(0.2, c.y + tir.ey + (c.y > .6 ? s.L.lourd * p.vent : 0)) - s.vy) * k;
        // Zone éteinte en cours de visée : on recommence sur une autre ; fantôme devant : on attend un peu ; ballon d'or annoncé : on l'attend avant d'armer.
        if (c.z && s.zones && !s.zones.k.includes(c.z) && alea() < p.lit * 0.1) { tir.c = choisir(p, s); tir.fin = Math.max(tir.fin, s.tenu + 0.25); }
        const gene = s.fant && Math.abs(c.x - s.fant.x) < J.FANT.l + 0.15 && c.y < J.FANT.h && s.tenu < tir.fin + 1.2 && p.lit > 0.45;
        if (s.tenu >= tir.fin && !gene) { const ok = s.tenu >= tir.max || s.cible || (++tir.n % 10 === 1 && J.essayer(s, c.x - s.vent, c.y, c.ty) === 'but'); if (ok) { J.lacher(s); tir = null; } }
      }
    } else tir = null;
    if (s.phase === 'elan') { if (!def) def = { ex: gauss() * p.main * f, ey: gauss() * p.main * f, voit: alea() < p.regarde, r: p.reac * f * (0.85 + 0.3 * alea()) }; if (def.voit) s.gants.cx = J.regard(s) * 0.9; }
    else if (s.phase === 'vol' && s.tir.adv) { if (s.tir.t > def.r) { s.gants.cx = s.tir.XA + def.ex; s.gants.cy = s.tir.YA + def.ey; } } else def = null;
    J.pas(s, J.PAS_SIM); s.evt.length = 0;
  }
  if (memoire) { memoire.secours = s.secours; memoire.prime = s.prime; } return s;
}
J.PAS_SIM = 1 / 60;
// Pour equite.js : sel règle le joueur et les réactions au hasard du jeu, graine l'épreuve.
module.exports = { J, partie, PROFILS, equite: { PROFILS, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const s = partie(p, n, sel * 31 + 7, f || Math.max(0.6, 1 + gauss() * 0.2), {}, graine); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
// Les commandes longues se partagent les cœurs de la machine : un niveau (ou un profil) par processus, résultats rendus dans l'ordre.
const LOTS = { montee: 17, issues: 16, partie: 4 }, mode = LOTS[process.argv[2]] ? process.argv[2] : /^\d*$/.test(process.argv[2] || '') ? 'partie' : '', LOT = process.env.LOT === undefined ? -1 : +process.env.LOT;
if (mode && LOT < 0) { const { spawn } = require('child_process'), nb = LOTS[mode], out = Array(nb).fill(''); let i = 0, finis = 0; if (mode === 'montee') console.log('scores ramenés au niveau 1 ; * : fonction neuve\nniv étapes        durée  sans faute  1 orange  2 oranges  finesses  buts manqués'); const va = () => { const k = i++; if (k >= nb) return; const p = spawn(process.execPath, process.argv.slice(1), { env: Object.assign({}, process.env, { LOT: k }) }); p.stdout.on('data', d => out[k] += d); p.stderr.on('data', d => process.stderr.write(d)); p.on('close', () => { va(); if (++finis === nb) console.log(out.join('').trimEnd()); }); }; for (let c = 0; c < require('os').cpus().length; c++) va(); return; }
// Le pilote sans faute : à chaque tir, l'endroit le mieux payé qui passe, lâché au vert ; tous les arrêts. oranges : rangs des tirs lâchés un peu trop tôt ; fin : pile au cœur, frappes variées et feintes.
function pilote(n, { oranges = [], fin = false, graine = 5, tendu = false } = {}) {
  const s = J.creer(n, EPREUVE(n), null, false, graine), L = s.L;
  const coins = () => { const k = []; for (const c of [0, 1]) { const q = J.coin(s, c), g = c ? 1 : -1; k.push([g * Math.min(3.45, q.x + 0.38), Math.min(2.8, q.y + 0.4)], [g * 3.3, 0.35], [g * 2.9, 1.5]); } if (s.zones) for (const z of s.zones.k) k.push([J.ZONES[z][0], J.ZONES[z][1]], [J.ZONES[z][0] * 1.08, J.ZONES[z][1]]); if (s.fant) { const z = J.ZONES[s.fant.vert]; k.push([z[0], z[1]]); } if (s.seq && s.si < 3) { const z = J.ZONES[s.seq[s.si]]; k.push([z[0], z[1]], [z[0] * 1.08, z[1]], [z[0] + 0.9, z[1]], [z[0] - 0.9, z[1]], [z[0], 0.4], [z[0], 2.6]); } if (s.or) k.push([s.or.x, s.or.y]); if (s.cible) return [[devant(s, 'tendu'), s.cible.y]]; return k; };
  while (!s.fini && s.t < 400) {
    if (s.phase === 'vise') {
      if (s.tenu < 0) { if (!(s.dor && s.tp < s.dor.debut - 0.6)) { J.presser(s); if (fin && s.eq) { const m = s.eq.r.indexOf(Math.max(...s.eq.r)); s.tenu = -1; J.choisirTireur(s, m); J.presser(s); } } }
      else {
        const orange = oranges.includes(s.i), co = J.coeurVert(s), pret = orange ? s.tenu > 0.62 : fin ? s.tenu >= (co[0] + co[1]) / 2 - 0.01 : n < 1 ? s.tenu > 0.78 : s.tenu > co[0] + 0.01;
        if (fin && n && s.tenu < 0.3) s.vx = -2 * (s.cotes.length % 2 ? -1 : 1); else if (s.g.q.style === 'miroir') { const c = coins()[0]; s.vx = -Math.sign(c[0]) * 2.5; } else if (fin && n) s.vx = 2 * (s.cotes.length % 2 ? -1 : 1);
        if (pret && (s.tenu > J.REG.t1 + J.fen(s) - 0.03 || Math.round(s.tenu * 60) % 2 === 0)) { let bon = null, m = -1, pot = 0; for (const c of coins()) for (const ty of tendu ? ['tendu'] : L.types) { if (!fin && ty === 'boulet') continue; const y = c[1] + (c[1] > .6 ? L.lourd : 0), v = { XA: c[0], YA: c[1], type: ty, parf: 1, dore: s.dor && s.dor.on }, q = J.compter(s.cible ? Object.assign({}, s, { cible: Object.assign({}, s.cible, { x: c[0] }) }) : s, v); pot = Math.max(pot, q.k); if (J.essayer(s, c[0] - s.vent, y, ty, !orange) !== 'but') continue; let k = q.k; if (!fin) for (const e of q.lot) if (e[1] === 'Frappe inédite') k -= e[0] - 1; if (ty === 'tendu') k += 1; if (Math.sign(c[0]) === s.cotes[s.cotes.length - 1]) k -= n < 1 ? 90 : 25; if (k > m) { m = k; bon = [c[0] - s.vent, y, ty]; } }
          const tard = s.tenu > J.REG.t1 + J.fen(s) - 0.03; if (bon && (m > 0.75 * pot || tard || !orange && s.tenu > co[1] - 0.04 && s.tenu < co[1] && m > 0.4 * pot)) { [s.vx, s.vy, s.type] = bon; if (tard || s.tenu <= J.REG.t1 + J.fen(s)) J.lacher(s); } else if (tard) { J.annuler(s); if (s.tp > 6) { s.vx = 3; s.vy = 2.4; } } }
      }
    }
    if (s.gants && s.phase === 'vol') { s.gants.cx = s.tir.XA; s.gants.cy = s.tir.YA; }
    J.pas(s, 1 / 60); s.evt.length = 0;
  } return s;
}
const med = L => L.slice().sort((a, b) => a - b)[L.length >> 1];
if (process.argv[2] === 'gardiens') {
  const K = +(process.argv[3] || 400), noms = Object.keys(J.GARDIENS); console.log('part de buts (%), tirs sans dispersion, moment au hasard ; bas : 0,35 m, haut : 2,5 m, coins à 3,1 m\n' + ''.padEnd(12) + Object.keys(J.TIRS).map(t => (t + ' bas/haut').padStart(17)).join('') + '  piquée au centre');
  for (const nom of noms) { const n = J.DESSINES.findIndex(d => d.g === nom); let l = ''; const taux = (ty, y, x) => { let b = 0; for (let i = 0; i < K; i++) { const s = J.creer(n < 0 ? 1 : n, 1, null, false, 100 + i * 17); s.vent = 0; s.mur = null; for (let k = 0; k < 60 + (i * 7) % 120; k++) J.pas(s, 1 / 60); if (J.essayer(s, x === undefined ? (i % 2 ? 1 : -1) * 3.1 : x, y, ty) === 'but') b++; } return Math.round(100 * b / K); }; for (const ty in J.TIRS) l += (taux(ty, 0.35) + ' / ' + taux(ty, 2.5)).padStart(17); console.log(nom.padEnd(12) + l + '  ' + taux('piquee', 1.8, 0)); }
} else if (process.argv[2] === 'issues') {
  const K = +(process.argv[3] || 100), qui = process.argv[4]; for (const nom in PROFILS) { if (qui && qui !== nom) continue; { const n = LOT; const c = {}, sc = []; let r = 0, tot = 0, arr = 0, eux = 0, t = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 300 + i * 91 + n, Math.max(0.6, 1 + gauss() * 0.2), {}); r += s.reussi; t += s.t; if (s.reussi) sc.push(J.score(s) / s.L.coef); arr += s.arrets; eux += s.eux.length; for (const x of s.issues) { c[x] = (c[x] || 0) + 1; tot++; } } sc.sort((a, b) => a - b); const part = u => sc.length ? Math.round(100 * sc.filter(x => x >= u).length / sc.length) : 0; console.log(nom.padEnd(10), String(n + 1).padStart(2), J.tour(n).titre.padEnd(34), (100 * r / K).toFixed(0).padStart(4) + '%', (t / K).toFixed(0) + ' s', 'score', sc.length ? Math.round(sc[sc.length >> 1]) : '-', 'argent ' + part(1500) + ' or ' + part(2000) + ' platine ' + part(2450), eux ? 'arrêts ' + Math.round(100 * arr / eux) + '%' : '', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(100 * v / tot)).join(' ')); } }
} else if (process.argv[2] === 'etoiles') {
  const ET = v => '*'.repeat([1000, 1500, 2000, 2450].filter(u => v >= u).length).padEnd(4, '.'), joue = (n, p, bien) => {
    const s = J.creer(n, EPREUVE(n), {}, false, 7), L = s.L; let k = 0, e = 0; const oui = i => Math.floor((i + 1) * p + 1e-9) > Math.floor(i * p + 1e-9); while (!s.fini && s.t < 500) {
      if (s.phase === 'vise') { const c = k % 2 ? 1 : -1, but = L.mode === 'chrono' && k >= 34 ? 0 : oui(k), q = J.coin(s, c > 0 ? 1 : 0); k++; s.fant = s.fant && Object.assign(s.fant, { x: 0 }); let x = c * 2, y = 1.2; if (bien) { x = c * (q.x + 0.3); y = q.y + 0.35; if (s.zones) { const z = J.ZONES[s.zones.k[0]]; x = z[0]; y = z[1]; } if (s.fant) { const z = J.ZONES[s.fant.vert]; x = z[0]; y = z[1]; } if (s.seq) { const z = J.ZONES[s.seq[Math.min(2, s.si)]]; x = z[0]; y = z[1]; } } else if (s.fant && Math.abs(x) < 1) x = 2; if (s.cible) { x = s.cible.x; y = s.cible.y; }
        J.lancer(s, x, y, 'tendu', !!bien); s.tir.XA = x; s.tir.YA = y; s.tir.ql = bien ? 2 : 1; if (bien && s.L.idee === 'or') s.tir.dore = s.i % 2 === 1; s.b.x = x; s.b.y = y; J.conclure(s, but ? 'but' : 'cote'); }
      else if (s.phase === 'vol' && s.tir.adv) { const but = oui(e); e++; s.gants.hx = s.b.x = s.tir.XA; s.gants.hy = s.b.y = s.tir.YA; J.finDefense(s, but ? 'arret' : 'but'); }
      J.pas(s, 1 / 60); s.evt.length = 0; } return Math.round(J.score(s) / L.coef / 10) * 10; };
  console.log('niv étapes      objectif |     1 sur 2 |     2 sur 3 |     3 sur 4 | tous, sans lucarne ni vert | tous bien placés, au vert   (points ramenés au niveau 1 ; en séance, même part de buts et d\'arrêts)');
  for (let n = 0; n < 16; n++) { const L = J.tour(n), et = L.mode === 'seance' ? 2 * L.manche + ' gestes' : L.mode === 'chrono' ? L.temps + ' s' : L.tirs + ' tirs', o = L.mode === 'seance' ? 'gagner' : L.but + (L.mode === 'chrono' ? ' cibles' : L.idee ? ' doses' : ' buts'); console.log(String(n + 1).padStart(2), et.padEnd(10), o.padStart(10), ...[[1 / 2], [2 / 3], [3 / 4], [1], [1, 1]].map(a => { const v = joue(n, ...a); return '| ' + String(v).padStart(5) + ' ' + ET(v); })); }
} else if (process.argv[2] === 'montee') {
  const n = LOT; if (n < 16) { const L = J.tour(n), G = [31, 62, 93, 124, 155], sc = o => G.map(g => pilote(n, Object.assign({ graine: g }, o))), c = Q => Math.round(med(Q.map(s => J.score(s))) / L.coef), a = sc({}), t = Math.round(med(a.map(s => s.t))); const et = L.mode === 'chrono' ? med(a.map(s => s.issues.length)) + ' tirs' : L.mode === 'seance' ? 2 * L.manche + ' gestes' : L.tirs + ' tirs';
    console.log(String(n + 1).padStart(2), ' ' + et.padEnd(12), (t + ' s').padStart(6), String(c(a)).padStart(11), String(c(sc({ oranges: [2] }))).padStart(10), String(c(sc({ oranges: [1, 4] }))).padStart(10), String(c(sc({ fin: true }))).padStart(10), '      ', Math.max(...a.map(s => s.fautes)), '     ', (L.neuf ? '* ' + L.neuf : '(combinaison)') + ' ; vert ' + L.fen.toFixed(2) + ' s, gardien x' + L.kv.toFixed(2)); }
  else { const six = [0, 1, 2].map(k => { const o = [[], [2], [1, 3]][k]; return med([31, 62, 93].map(g => J.score(pilote(0, { tendu: true, graine: g, oranges: o })))); }); console.log('niveau 1, six tirs tendus en lucarne : tous au vert ' + six[0] + ', un orange ' + six[1] + ', deux oranges ' + six[2]); }
} else if (process.argv[2] === 'progres') {
  const K = +(process.argv[3] || 60), moy = (p, n) => { const S = [], T = []; let r = 0; for (let i = 0; i < K; i++) { const s = partie(p, n, 700 + i * 37, 1, {}); r += s.reussi; S.push(J.score(s) / s.L.coef); } return Math.round(100 * r / K) + ' % / ' + Math.round(med(S)); };
  for (const n of [0, 3, 7]) { const m = PROFILS.moyen, e = PROFILS.expert; console.log('niveau ' + (n + 1) + ', le moyen qui progresse vers l\'expert (réussite / score médian) : ' + [0, 0.25, 0.5, 0.75, 1].map(u => { const p = {}; for (const k in e) p[k] = (m[k] || 0) * (1 - u) + e[k] * u; p.idees = Math.round(p.idees); return moy(p, n); }).join('  ->  ')); }
  for (const nom in PROFILS) console.log(nom.padEnd(10), [0, 0.04, 0.08].map(d => 'retard ' + d * 1000 + ' ms : ' + [0, 3, 7].map(n => moy(Object.assign({}, PROFILS[nom], { retard: d }), n)).join(', ')).join(' | '));
} else if (process.argv[2] === 'marteau') {
  const K = +(process.argv[3] || 300); for (const T of [0.15, 0.3, 0.6, 1, 0]) { let r = 0, m = 0; for (let i = 0; i < K; i++) { const s = J.creer(0, EPREUVE(0), null, false, 50 + i * 37); let c = 0; while (!s.fini && s.t < 400) { c += 1 / 60; if (c > (T || 0.1 + 1.2 * alea())) { c = 0; s.tenu >= 0 ? J.lacher(s) : J.presser(s); } J.pas(s, 1 / 60); s.evt.length = 0; } r += s.reussi; m = Math.max(m, J.score(s)); } console.log('appui toutes les', T || 'au hasard', 's : réussit', Math.round(100 * r / K) + ' %, meilleur score', m); }
} else if (process.argv[2] === 'bloque') {
  const K = +(process.argv[3] || 20); let ko = 0, max = 0, tot = 0, duree = 0;
  for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, EPREUVE(n), null, false, 1 + i * 71 + n), passif = i % 5 === 0; let ph = '', t0 = 0; while (!s.fini && s.t < 900) { if (!passif && alea() < 0.06) { s.vx = alea() * 9 - 4.5; s.vy = alea() * 3.8; s.type = pick(s.L.types); alea() < 0.5 ? J.presser(s) : J.lacher(s); if (s.gants) { s.gants.cx = alea() * 8 - 4; s.gants.cy = alea() * 3; } } J.pas(s, 1 / 60); s.evt.length = 0; if (![s.b.x, s.b.y, s.b.z].every(isFinite)) ko++; const c = s.phase + s.issues.length + '-' + s.eux.length; if (c !== ph) { ph = c; t0 = s.t; } else if (s.phase !== 'vise') max = Math.max(max, s.t - t0); } tot++; duree = Math.max(duree, s.t); if (!s.fini) ko++; if (!Number.isInteger(J.score(s)) || J.score(s) > 3000 * s.L.coef || s.reussi && J.score(s) < 1000 * s.L.coef) ko++; }
  console.log(tot + ' parties, ' + ko + ' anomalies ; plus longue phase hors visée : ' + max.toFixed(1) + ' s (visée limitée à ' + J.REG.delai + ' s) ; plus longue partie : ' + Math.round(duree) + ' s'); process.exit(ko ? 1 : 0);
} else {
  const K = +(process.argv[2] || 300);
  for (const nom in PROFILS) {
    if (process.argv[3] ? process.argv[3] !== nom || LOT : Object.keys(PROFILS)[LOT] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.6, 1 + gauss() * 0.2), mem = {}; for (let n = 0; n < 16; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 5000 + i * 131 + n * 7, f, mem), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.L.coef); } }
    console.log(nom.padEnd(10), 'rencontres gagnées :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    const m = (L, u) => { L.sort((a, b) => a - b); return Math.round(L[Math.floor(u * (L.length - 1))]); }; console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? m(r.sc, 0.5) + '/' + m(r.sc, 0.95) : '-'}`).join(' | '));
  }
}
