// Étalonnage du circuit des costauds (arcade/jeux/seringue.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/seringue-etalon.js [parties par profil] ['{"fen":[1.5,-0.06,0.66]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/seringue-etalon.js niveaux [parties] [profil]   (chaque niveau lancé seul : taux, durée, score médian, causes)
//         node outils/arcade/seringue-etalon.js montee [parties]             (épreuves, fonctions, durée, score sans faute, puis avec une et deux petites erreurs)
//         node outils/arcade/seringue-etalon.js direct [parties]             (le score du haut monte à chaque réussite, ne baisse jamais)
//         node outils/arcade/seringue-etalon.js blocage [parties]            (longue simulation, trente niveaux, joueur absent compris : tout niveau finit)
//         node outils/arcade/seringue-etalon.js marteleur [parties]          (écran martelé : cadence fixe, au hasard, appuis tenus)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.CIRCUIT || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'seringue.js'));
const J = PharmacoArcadeNiveaux.seringue._coeur, MODE = /^[a-z]/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 300;
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[3] || '{}')); if (process.env.REG) Object.assign(J.REG, JSON.parse(process.env.REG));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : rate (s) écart au lever ; biais : tendance à lever tôt (négatif) ou tard ; reac : temps avant de poser le doigt ; bas, haut : souffle sous lequel il coupe sa série, souffle auquel il repart
// (bas 0 : il ne regarde pas l'arc) ; dbl : goût du double passage ; eq : retard sur l'équilibre ; tient : erreur au traîneau ; ordre : sait alterner bras et jambes ; oubli : appuis franchement manqués.
const PROFILS = {
  expert: { rate: 0.024, biais: 0, reac: 0.04, bas: 0.3, haut: 0.62, dbl: 0.85, eq: 0.07, tient: 0.03, ordre: 1, oubli: 0.001, ose: 1, sprint: 1 },
  adroit: { rate: 0.043, biais: 0, reac: 0.07, bas: 0.26, haut: 0.62, dbl: 0.6, eq: 0.1, tient: 0.05, ordre: 0.95, oubli: 0.004, ose: 0.7, sprint: 0.8 },
  moyen: { rate: 0.086, biais: 0.012, reac: 0.2, bas: 0.2, haut: 0.55, dbl: 0.25, eq: 0.19, tient: 0.1, ordre: 0.65, oubli: 0.03, ose: 0.3, sprint: 0.3 },
  maladroit: { rate: 0.11, biais: 0.02, reac: 0.3, bas: 0.08, haut: 0.5, dbl: 0.05, eq: 0.3, tient: 0.17, ordre: 0.5, oubli: 0.05, ose: 0.1, sprint: 0.1 },
};
// Forme du jour : d'une partie à l'autre, le même joueur est plus ou moins précis et rapide.
// RETARD (ms) : le retard constant d'un écran tactile, ajouté à chaque geste.
const RET = +(process.env.RETARD || 0) / 1000, forme = p => { const f = Math.exp(gauss() * 0.24), q = Object.assign({}, p); for (const k of ['rate', 'reac', 'eq', 'tient', 'oubli']) q[k] *= f; q.biais = p.biais + RET; return q; };
// Le score du haut, réussite après réussite : il doit monter à chacune.
const DIRECT = { reussites: 0, figees: 0, baisses: 0, max: 0 }, suivre = s => { if (s.T.fmt !== 'parcours') return; const v = J.score(s); if (v < (s.vd || 0)) DIRECT.baisses++; if (s.st.reps > (s.rd || 0) && !s.reussi) { DIRECT.reussites++; if (v <= (s.vd || 0)) DIRECT.figees++; DIRECT.max = Math.max(DIRECT.max, v / (1 + s.n / 2)); } s.rd = s.st.reps; s.vd = v; };
// fautes : nombre de petites erreurs imposées (levers juste hors du vert), pour la commande « montee ».
function partie(p, n, graine, elan, fautes) {
  const s = J.creer(n, graine, elan); let quand = 0, but = -1, souffle = false, prev = '', H = [], brasse = 0, prevPh = ''; const d = 1 / 120, faux = new Set(); s.causes = {}; s.actes = 0; for (let i = 0; i < (fautes || 0); i++) faux.add(6 + i * 14); let na = 0;
  const viser = () => { const L = J.justes(s), k = L.length > 1 && s.S > 0.3 && s.poste.n - s.fait > 1 && alea() < p.dbl ? 1 : 0, m = J.MV[s.poste.mv]; but = L[k][0] + gauss() * p.rate + p.biais; if (alea() < p.oubli) but += (alea() < 0.5 ? -1 : 1) * 0.3; if (faux.has(++na)) but += J.large(s) * L[k][2] + 0.03; if (m.tenu) but = 0.72 + gauss() * p.tient; H = []; };
  while (!s.fini && s.tr < 500) {
    const mv = s.poste.mv, m = J.MV[mv], e = s.g.e; if (e !== prev) { if (e === 'libre' || prev === 'pompe') quand = s.tr + p.reac * (0.5 + alea()); if (e === 'charge') viser(); if (e === 'acte') { s.actes++; const c = s.g.q < 0 ? (s.g.tot ? 'tôt' : 'tard') : 'q' + s.g.q; s.causes[c] = (s.causes[c] || 0) + 1; } prev = e; }
    if (s.ph !== prevPh) { if (s.ph === 'course' && s.T.f && s.T.f.sprint && alea() < p.sprint) J.appuyer(s); prevPh = s.ph; }
    if (s.ph === 'fourche' && s.tp > 0.3 + p.reac) J.bifurquer(s, alea() < p.ose ? 1 : 0);
    if (s.ph === 'choix' && s.tp > 0.35 + p.reac) { const q = s.choix.map(i => J.MV[s.L[i].mv].gr !== s.groupe); J.choisir(s, alea() < p.ordre ? (q[0] ? 0 : 1) : alea() < 0.5 ? 0 : 1); }
    if (s.ph === 'poste' && J.enBat(s)) { // la nage : une touche par temps ; suivre un rythme est un peu plus facile que lever à l'instant
      if (s.doigt) J.lacher(s); if (brasse < s.tr - 0.4) brasse = s.tr + J.attente(s) + gauss() * p.rate * 0.75 + (p.biais * 0.5 + RET * 0.5) + (alea() < p.oubli ? 0.2 : 0); if (s.tr >= brasse) { J.appuyer(s); J.lacher(s); const Q = m.bat; brasse = s.b0 + (Math.round((s.tr - s.b0) / Q) + 1) * Q + gauss() * p.rate * 0.75 + (p.biais * 0.5 + RET * 0.5) + (alea() < p.oubli ? 0.2 : 0) + (faux.has(++na) ? 0.13 : 0); } J.pas(s, d); suivre(s); continue; }
    if (s.ph === 'poste' && mv === 'courant') { const [a, b] = s.vert && s.E ? s.vert : [0.4, 0.6]; H.push(s.fait || s.E ? (a + b) / 2 - s.E : 1); const v = H[Math.max(0, H.length - 1 - Math.round(p.eq * 0.7 / d))]; if (s.doigt && v < -0.02) J.lacher(s); else if (!s.doigt && v > 0.02 && e !== 'acte') J.appuyer(s); J.pas(s, d); suivre(s); continue; }
    if (s.ph === 'poste' && mv === 'corniche') { const w = J.vent(s); H.push(w); const v = H[Math.max(0, H.length - 1 - Math.round((0.2 + p.reac + p.oubli * 4) / d))]; if (s.doigt && v) J.lacher(s); else if (!s.doigt && !v && !w && e === 'libre') { H = [0]; J.appuyer(s); } J.pas(s, d); suivre(s); continue; }
    if ((s.ph === 'poste' || s.ph === 'cloche') && !s.doigt && e === 'libre') {
      const susp = m.pend && s.fait > 0; if (s.S < (m.pend ? 0.45 + p.bas * 0.5 : mv === 'apnee' ? 0.55 : p.bas) * s.cap && (s.poste.n - s.fait > 1)) souffle = true; if (susp) souffle = false; else if (m.pend && s.S > (0.6 + p.bas) * s.cap) souffle = false; if (souffle && s.S > (mv === 'apnee' ? 0.7 : p.haut) * s.cap) { souffle = false; quand = s.tr; }
      if (!souffle && s.tr >= quand) { J.appuyer(s); if (m.glisse) s.glisse = mv === 'burpee'; }
    }
    if (s.doigt && s.g.e === 'charge') {
      if (but < 0 || prev !== 'charge') { J.pas(s, d); suivre(s); continue; }
      if (mv === 'traineau') { if (s.E > but || s.S < p.bas * 0.6) { J.lacher(s); s.descend = 1; if (s.S < p.bas) souffle = true; quand = s.tr + 0.3 + p.reac + p.tient; } }
      else if (mv === 'mains' || mv === 'rouleau' || mv === 'poutre') { H.push(s.theta + s.vth * 0.12); const v = H[Math.max(0, H.length - 1 - Math.round(p.eq / d))]; s.dx = Math.max(-1, Math.min(1, -v * 1.9 + gauss() * p.eq * 0.3)); if (s.S < p.bas * 0.6) { J.lacher(s); souffle = true; } }
      else if (s.g.t >= but) J.lacher(s);
    } else if (s.doigt && s.g.e !== 'charge' && !s.tampon && s.ph !== 'course') J.lacher(s);
    J.pas(s, d); suivre(s);
  }
  if (!s.fini) throw Error('niveau sans fin : ' + (n + 1) + ', phase ' + s.ph + ' ' + s.poste.mv + ' ' + JSON.stringify(s.g)); return s;
}
const MARTEAUX = { rapide: [() => 0.05, () => 0.09], lent: [() => 0.08, () => 0.32], hasard: [() => 0.03 + alea() * 0.6, () => 0.05 + alea() * 0.4], tenu: [() => 0.6 + alea() * 1.1, () => 0.1 + alea() * 0.3], demi: [() => 0.5, () => 0.3], metronome: [() => 0.55, () => 0.55], seconde: [() => 1, () => 0.3], colle: [() => 99, () => 0.1], espace: [() => 0.07, () => 0.5] };
function marteler(m, n, graine) { const s = J.creer(n, graine); let t = 0.1; while (!s.fini && s.tr < 500) { if (s.tr >= t) { if (s.doigt) { J.lacher(s); t = s.tr + m[1](); } else { J.appuyer(s); if (s.ph === 'choix') J.choisir(s, 0); t = s.tr + m[0](); } } J.pas(s, 1 / 120); } if (!s.fini) throw Error('marteleur sans fin'); return s; }
const MED = [[2450, 'platine'], [2250, 'or'], [1875, 'argent'], [1000, 'bronze']], medaille = v => (MED.find(m => v >= m[0]) || [0, 'rien'])[1], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0, nm = 0; const N = [], att = Array(24).fill(0), M = {};
  for (let i = 0; i < K; i++) { let elan = false; const jour = forme(p); for (let n = 0; n < 20; n++) { const s = partie(jour, n, 5000 + i * 131 + n * 7, elan), S = J.score(s), v = S / (1 + n / 2), q = N[n] = N[n] || { j: 0, g: 0, t: 0, sc: [] }; att[n]++; temps += s.tr; pts += S; q.j++; q.t += s.tr; if (!s.reussi) break; elan = v >= 2250; M[medaille(v)] = (M[medaille(v)] || 0) + 1; nm++; q.g++; q.sc.push(v); niv++; } }
  console.log(nom.padEnd(10), 'niveaux réussis', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le 3 :', pc(att[2], K) + ' %, le 5 :', pc(att[4], K) + ' %, le 8 :', pc(att[7], K) + ' %, le 12 :', pc(att[11], K) + ' % | médailles :', MED.map(m => m[1] + ' ' + pc(M[m[1]] || 0, nm) + ' %').join(', '));
  console.log('   ' + N.slice(0, 14).map((q, i) => { const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${i + 1}: ${pc(q.g, q.j)}% ${Math.round(q.t / q.j)}s [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join('\n   '));
}
if (require.main === module) {
  if (MODE === 'niveaux') for (const k in PROFILS) { if (process.argv[4] && process.argv[4] !== k) continue; console.log(k); for (let n = 0; n < 14; n++) { let r = 0, t = 0; const C = {}, S = [], F = {}; for (let i = 0; i < K; i++) { const s = partie(forme(PROFILS[k]), n, 777 + i * 37 + n * 11); t += s.tr; if (s.reussi) { r++; S.push(J.score(s) / (1 + n / 2)); } else { const f = s.motif.replace(/\d+/, 'n'); F[f] = (F[f] || 0) + 1; } for (const c in s.causes) C[c] = (C[c] || 0) + s.causes[c]; } S.sort((a, b) => a - b); const tot = Object.values(C).reduce((a, b) => a + b, 0); console.log('  ' + String(n + 1).padStart(2), String(pc(r, K)).padStart(3) + ' %', Math.round(t / K) + ' s, médiane', Math.round(S[S.length >> 1] || 0), '|', Object.entries(C).sort((a, b) => b[1] - a[1]).map(([c, v]) => c + ' ' + pc(v, tot)).join(', '), '|', JSON.stringify(F)); } }
  // Ce qui change d'un niveau à l'autre, et ce que vaut un passage sans faute, avec une puis deux petites erreurs.
  else if (MODE === 'montee') { const net = { rate: 0.012, biais: 0, reac: 0.04, bas: 0.3, haut: 0.62, dbl: 1, eq: 0.05, tient: 0.02, ordre: 1, oubli: 0, ose: 1, sprint: 1 }, NOMS = { sprint: 'sprint', ose: 'raccourci', double: 'double prise', turbo: 'turbo' }, vus = new Set(), med = L => L.sort((a, b) => a - b)[L.length >> 1]; let av = {};
    for (let n = 0; n < 12; n++) { const T = J.tour(n), neuf = T.L.filter(e => !vus.has(e.mv)).map(e => e.mv); T.L.forEach(e => vus.add(e.mv)); const f = Object.keys(NOMS).filter(k => T.f[k]).map(k => NOMS[k] + (av[k] ? '' : ' (neuf)')); av = T.f; const V = [0, 1, 2].map(q => med(Array.from({ length: 15 }, (_, i) => J.score(partie(net, n, i, false, q)) / (1 + n / 2)))), t = med(Array.from({ length: K > 100 ? 100 : K }, (_, i) => partie(forme(PROFILS.adroit), n, i)).filter(s => s.reussi).map(s => s.tr)), z = partie(net, n, 1);
      console.log(String(n + 1).padStart(2), '|', T.L.length, 'épreuves,', T.L.reduce((a, e) => a + (J.MV[e.mv].tenu ? 1 : e.n), 0), 'gestes |', T.Z.length - 1, 'zone(s) | dureté', T.d, '| limite', T.limite + ' s, sans faute', Math.round(z.temps) + ' s, adroit', Math.round(t || 0) + ' s |', V.map(v => Math.round(v)).join(' / '), '|', f.join(', ') || 'geste de base', '| neuves :', neuf.join(' ') || '-'); } }
  else if (MODE === 'direct') { for (const k in PROFILS) for (let n = 0; n < 12; n++) for (let i = 0; i < K; i++) partie(forme(PROFILS[k]), n, i); console.log('score en direct :', DIRECT.reussites, 'réussites,', DIRECT.figees, 'sans effet,', DIRECT.baisses, 'baisses ; au plus', Math.round(DIRECT.max), 'avant le bouton'); process.exit(DIRECT.figees || DIRECT.baisses ? 1 : 0); }
  else if (MODE === 'blocage') { let m = 0, tot = 0, nb = 0, ma = 0, rap = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.tr); tot += s.tr; nb++; } for (let n = 0; n < 30; n++) { const s = J.creer(n, n + 3); while (!s.fini && s.tr < 500) J.pas(s, 1 / 60); if (!s.fini) throw Error('absent sans fin'); if (s.reussi) throw Error('un absent réussit'); ma = Math.max(ma, s.tr); rap = Math.max(rap, s.tr / s.T.limite); } console.log('blocage :', nb, 'niveaux joués en', (tot / 3600).toFixed(1), 'h simulées, trente niveaux, aucun sans fin ; le plus long', m.toFixed(0) + ' s ; joueur absent', ma.toFixed(0) + ' s au plus, soit', rap.toFixed(2), 'fois le temps du niveau'); process.exit(m > 330 || rap > 2 ? 1 : 0); }
  else if (MODE === 'marteleur') { let ko = 0; for (const k in MARTEAUX) { let r = 0, mx = 0, so = 0; for (let i = 0; i < K; i++) { const s = marteler(MARTEAUX[k], 0, 300 + i * 37), v = J.score(s); if (s.reussi) r++; mx = Math.max(mx, v); so += v; } console.log('marteleur', k.padEnd(10), 'réussit le niveau 1 :', (100 * r / K).toFixed(1) + ' %, score moyen', Math.round(so / K) + ', maximum', mx); if (r / K > 0.2 || so / K > 1200) ko = 1; } process.exit(ko); }
  else for (const k in PROFILS) if (!process.argv[4] || process.argv[4] === k) profil(k, PROFILS[k]);
}
// Pour equite.js : l'expert, profil inventé, à peine au-delà de l'adroit. sel règle le joueur (et les réactions au hasard du jeu), graine l'épreuve.
const PROFILS_E = Object.assign({ expert: { rate: 0.031, biais: 0, reac: 0.05, bas: 0.28, haut: 0.64, dbl: 0.75, eq: 0.075, tient: 0.035, ordre: 0.98, oubli: 0.002 } }, PROFILS);
module.exports = { partie, forme, marteler, PROFILS, MARTEAUX, J, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, f) { g = sel; const s = partie(f ? p : forme(p), n, graine); return { score: J.score(s), reussi: s.reussi, t: s.tr }; } } };
