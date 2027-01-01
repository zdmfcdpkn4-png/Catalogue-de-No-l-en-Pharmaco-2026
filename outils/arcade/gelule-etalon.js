// Étalonnage du voyage de la gélule (arcade/jeux/gelule.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/gelule-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/gelule-etalon.js niveaux [essais] [de-à]    chaque niveau joué seul par chaque profil : réussite, score, objectifs
//         node outils/arcade/gelule-etalon.js triche [parties]    martèlement (doigt, souris, clavier), doigt tenu, rien du tout
//         node outils/arcade/gelule-etalon.js passage [tracés] [de-à]    un pilote parfait passe tous les tracés sans un choc : le passage est toujours ouvert
//         node outils/arcade/gelule-etalon.js profils [de-à] [essais]    scores médians de quatre profils sur le tracé figé, égalités, progression
//         node outils/arcade/gelule-etalon.js parfait    brut et durée du pilote parfait, repères de l'échelle
//         node outils/arcade/gelule-etalon.js graines [de-à] [tracés] [essais]    choix des tracés figés
//         node outils/arcade/gelule-etalon.js causes [parties]    chaque point du score a une cause, chaque perte un motif
//         node outils/arcade/gelule-etalon.js bloque [parties]    commandes au hasard : rien ne se fige, rien ne sort du conduit
//         node outils/arcade/gelule-etalon.js montee [essais] [de-à]    étapes, fonctions, vitesse, durée ; vol sans faute, une puis deux portes prises au bord, une puis deux portes manquées ; quatre profils
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.GELULE || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'gelule.js'));
const J = PharmacoArcadeNiveaux.gelule._coeur, { REG } = J;
let g = 11; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.732;
// Un joueur : ecart : erreur de placement (unités du tunnel) ; retard : temps de réaction (s) ; vue : avance avec laquelle il s'engage (s) ; main : vitesse
// du doigt ; temps : erreur d'instant à l'ouverture (s) ; piege : part des pièges où il tombe ; oubli : part des étapes mal lues ; courant : part du
// courant qu'il oublie de compenser ; bord : sait jouer sur l'allure devant les valves ; turbo : secondes qu'il met à lancer la réserve une fois pleine (TURBO=non : personne ne s'en sert).
const PROFILS = {
  expert: { ecart: 0.08, retard: 0.06, vue: 1.15, main: 11, temps: 0.03, piege: 0.01, oubli: 0.005, courant: 0.06, bord: 0.9, turbo: 0.1 },
  adroit: { ecart: 0.17, retard: 0.1, vue: 1.05, main: 9, temps: 0.06, piege: 0.03, oubli: 0.02, courant: 0.15, bord: 0.7, turbo: 0.8 },
  moyen: { ecart: 0.33, retard: 0.18, vue: 0.85, main: 6.5, temps: 0.13, piege: 0.12, oubli: 0.07, courant: 0.4, bord: 0.2, turbo: 2.5 },
  maladroit: { ecart: 0.47, retard: 0.27, vue: 0.72, main: 5, temps: 0.2, piege: 0.27, oubli: 0.14, courant: 0.7, bord: 0, turbo: 5 },
  // Le pouce réel, durci d'après l'essai du pharmacien du 27 décembre (« beaucoup trop dur dès le premier niveau », là où le moyen simulé réussissait toujours) : il regarde un anneau à la fois,
  // le découvre 0,3 à 0,5 s après avoir passé le précédent (GENE=0.35 de plus quand la gélule le cache, comme avant), vise à un quart du rayon près, se corrige une fois, perd un dixième de seconde,
  // ne voit pas une étape sur six, laisse passer une ouverture sur quatre et touche à 0,2 s près.
  pouce: { ecart: 0.24, rel: 0.25, retard: 0.1, decouvre: [0.3 + +(process.env.GENE || 0), 0.5 + +(process.env.GENE || 0)], vue: 9, main: 3.6, temps: 0.2, piege: 0.25, oubli: 0.17, oubliz: 0.25, courant: 0.7, bord: 0, turbo: 3 },
  parfait: { ecart: 0, retard: 0, vue: 1.3, main: 14, temps: 0, piege: 0, oubli: 0, courant: 0, bord: 0, turbo: 0 },
};
// La place à viser pour un élément, vue par le joueur.
function place(s, e, p, E, tm) {
  if (e.g === 'p') { const t = s.t + Math.max(0, tm), k = p.retard > 0.2 ? 0.5 : 1; return [e.x + k * e.ax * Math.sin(e.w * t + e.f), e.y + k * e.ay * Math.sin(e.w * t + e.f)]; }
  // L'enzyme s'engage 0,6 s avant la rencontre : on l'attire d'un côté, puis on s'écarte de l'endroit où elle s'est engagée.
  if (e.k === 'enzyme') { if (tm > 0.6) return [-e.px * 0.8, -e.py * 0.8]; if (Math.hypot(e.x - e.px, e.y - e.py) > 1.15) return [e.px, e.py]; const l = Math.hypot(e.x, e.y); return l > 0.35 ? [e.x - e.x / l * 1.2, e.y - e.y / l * 1.2] : [e.x + 1.15, e.y]; }
  if (e.g === 'b' || e.g === 'i') return [e.px, e.py];
  if (e.g === 'z') { if (!e.rec) return null; const th = e.rec[E.piege ? (e.bon + 1) % 3 : e.bon].th, r = s.T.R * 0.55; return [r * Math.cos(th), r * Math.sin(th)]; }
  if (e.g === 'f') return E.piege ? [-e.x, -e.y] : [e.x, e.y];
  if (e.g === 'x') return E.piege ? [-e.x * 0.3, -e.y * 0.3] : [e.x, e.y];
  if ('wvmau'.includes(e.g)) return [e.x, e.y];
  return null;
}
// q : fautes voulues d'un pilote ; bord : rangs des portes prises au bord de l'anneau, manque : rangs des portes manquées.
function partie(p, n, graine, forme, q0) {
  const s = J.creer(n, graine), PO = q0 && s.E.filter(e => e.g === 'p'), T = s.T, err = new Map(), file = []; let prochain = 0; J.partir(s);
  const er = e => { const cle = e.G ? e.G : e.px !== undefined ? 'g' + e.px + e.py : e; if (!err.has(cle)) err.set(cle, { x: gauss() * p.ecart * forme, y: gauss() * p.ecart * forme, t: gauss() * p.temps * forme, piege: alea() < p.piege * forme, oubli: alea() < (e.g === 'z' && p.oubliz || p.oubli) * forme }); if (p.rel && !err.get(cle).vu) { const E = err.get(cle), k = p.rel * Math.min(e.r || 0.8, 1.1) * forme; E.x += gauss() * k; E.y += gauss() * k; E.vu = s.t + (e.G ? 0.15 : p.decouvre[0] + (p.decouvre[1] - p.decouvre[0]) * alea()); } if (PO && e.g === 'p') { const i = PO.indexOf(e), k = (q0.bord || []).includes(i) ? 0.62 : (q0.manque || []).includes(i) ? 1.5 : 0; if (k) { const l = Math.hypot(e.x, e.y) || 1; err.set(cle, { x: -e.x / l * e.r * k, y: -e.y / l * e.r * k, t: 0 }); } } return err.get(cle); };
  while (!s.fini && s.t < 400) {
    if (s.t >= prochain) {
      prochain = s.t + 1 / 30; let but = null;
      const porteur = s.E.find(e => e.g === 't' && !e.fait && s.d > e.a - 9 && s.d < e.b);
      if (porteur) { const q = J.porteur(porteur, s.d + s.v * 0.12), E = er(porteur); if (!E.w) E.w = alea() * 6; but = [q[0] + E.x * 1.1 * Math.sin(s.t * 1.7 + E.w), q[1] + E.y * 1.1 * Math.cos(s.t * 1.3 + E.w)]; }
      else for (let i = s.i0; i < s.E.length; i++) { const e = s.E[i]; if (e.fait || e.g === 'c' || e.g === 't' || J.absent(e)) continue; const m = e.g === 'f' ? e.m + J.DEC : e.g === 'z' ? e.c : e.m, tm = (m - s.d) / s.v; if (tm < -0.05) continue; if (tm > p.vue + (e.g === 'f' ? 0.6 : 0.25)) break; const E = er(e); if (E.vu > s.t) break; if (E.vu && !E.revu && tm < 0.45) { E.revu = 1; E.x *= 0.6; E.y *= 0.6; } const q = place(s, e, p, E, tm); if (!q || E.oubli && e.g !== 'b') continue; but = [q[0] + E.x, q[1] + E.y]; break; }
      if (but) { if (T.lieu === 'estomac') but[1] = Math.max(but[1], -0.25 + (p.ecart ? gauss() * 0.1 : 0)); but[0] -= (s.cx || 0) * (1 - p.courant); but[1] -= (s.cy || 0) * (1 - p.courant); file.push([s.t + p.retard * forme, but[0], but[1]]); }
      let vis = null; while (file.length && file[0][0] <= s.t) vis = file.shift(); if (vis) s.vis = vis;
      if (s.vis) { const dx = s.vis[1] - s.tx, dy = s.vis[2] - s.ty, l = Math.hypot(dx, dy), q = Math.min(l, p.main / 30); if (l > 0.01) { s.tx += dx / l * q; s.ty += dy / l * q; } }
    }
    if (s.res >= 1 && process.env.TURBO !== 'non') { if (s.tq === undefined) s.tq = s.t + p.turbo * (0.6 + 0.8 * alea()); if (s.t >= s.tq) { J.turbo(s); s.tq = undefined; } }
    if (s.bul > 0 && s.t - s.ev.t0 > 1 + p.retard * 4) J.ouvrir(s);
    const z = J.zoneIci(s, s.d); if (z) { const E = er(z); if (!E.tape && !(E.oubli && z.ok) && (z.ok || E.piege) && s.d >= z.c + E.t * s.v * (z.gloire ? 0.8 : 1)) { E.tape = 1; J.ouvrir(s); } }
    J.pas(s, 1 / 60); if (s.evt.some(e => e[0] === 'choc')) { const e = s.E.find(e => e.touche && !e.dit); if (e) e.dit = 1; (s.motsChoc = s.motsChoc || []).push(s.msg + ' x ' + s.x.toFixed(2) + ' ' + s.y.toFixed(2) + (e ? ' ' + (e.k || e.g) + ' passage ' + e.px.toFixed(2) + ' ' + e.py.toFixed(2) + ' rencontre ' + (e.m - s.d).toFixed(1) : '')); } for (const e of s.evt) if (e[0] === 'pts') { const B = s.seaux = s.seaux || {}, b = B[e[1]] = (B[e[1]] || 0) + e[2]; if (e[5] && e[1] !== 'arrivee') { s.mots = (s.mots || 0) + 1; if (b < 10 - 1e-6) (s.muets = s.muets || []).push(e[5] + ' ' + b.toFixed(1)); B[e[1]] = b % 10; } } s.evt.length = 0;
  }
  return s;
}
const forme = () => Math.max(0.6, 1 + gauss() * 0.17), MODE = process.argv[2];
// Ceux qui martèlent : 0 : doigt au hasard, touches brèves ; 1 : cadence fixe sans bouger ; 2 : souris au hasard et clics ; 3 : clavier au hasard ; 4 : rien ; 5 : grands ronds.
function triche(m, n, graine) {
  const s = J.creer(n, graine), R = s.T.R; J.partir(s); let q = 0, dx = 0, dy = 0;
  while (!s.fini && s.t < 400) {
    if (s.t >= q) { q = s.t + [0.12, 0.25, 0.15, 0.12, 9e9, 1][m] * (m === 1 ? 1 : 0.5 + alea()); if (m === 0) { s.tx += gauss() * 0.7; s.ty += gauss() * 0.7; if (alea() < 0.5) J.ouvrir(s); if (alea() < 0.05) J.turbo(s); } if (m === 1) J.ouvrir(s); if (m === 2) { s.tx = (alea() * 2 - 1) * R; s.ty = (alea() * 2 - 1) * R; if (alea() < 0.4) J.ouvrir(s); } if (m === 3) { dx = Math.floor(alea() * 3) - 1; dy = Math.floor(alea() * 3) - 1; if (alea() < 0.3) J.ouvrir(s); } }
    if (m === 3) { s.tx += dx * 4.5 / 60; s.ty += dy * 4.5 / 60; } if (m === 5) { s.tx = R * 0.55 * Math.cos(s.t * 3); s.ty = R * 0.55 * Math.sin(s.t * 3); }
    J.pas(s, 1 / 60); s.evt.length = 0;
  }
  return s;
}
const pc = (a, b) => (100 * a / b).toFixed(0) + '%';
if (MODE === 'parfait') {
  // Le vol d'un pilote parfait sur les tracés figés : brut et durée, à recopier dans PARFAIT (gelule.js).
  const L = []; for (let n = 0; n < 24; n++) { const s = partie(PROFILS.parfait, n, 0, 1); L.push('[' + Math.round(s.brut) + ', ' + s.t.toFixed(1) + ']'); if (!s.reussi || s.chocs) console.log('attention, niveau', n + 1); } console.log('PARFAIT = [' + L.join(', ') + ']');
} else if (MODE === 'montee') {
  const K = +(process.argv[3] || 20), [de, a] = (process.argv[4] || '1-12').split('-'), med = L => L.sort((x, y) => x - y)[L.length >> 1], NOM = { p: 'porte', q: 'porte mobile', z: 'ouverture', l: 'zone piégée', o: 'obstacles', w: 'vague', g: 'gouttes', i: 'villosités', c: 'courant', k: 'contre-courant', t: 'porteur', e: 'enzyme', f: 'fourche', v: 'valve', r: 'récepteurs', u: 'objets', E: 'rebondissements', F: 'final' }, vus = new Set(); let ko = 0;
  for (let n = 0; n < a; n++) { const T = J.tour(n), L = [...new Set(T.suite)].filter(c => NOM[c]), neuf = L.filter(c => !vus.has(c)); L.forEach(c => vus.add(c)); if (n < de - 1) continue; const c = 1 + n / 2, r = q => { const s = partie(PROFILS.parfait, n, 0, 1, q); return Math.round(J.score(s) / c); }, s = partie(PROFILS.parfait, n, 0, 1), sf = Math.round(J.score(s) / c), pr = ['maladroit', 'moyen', 'adroit', 'expert'].map(nom => { const L = []; let g = 0, t = 0, pl = 0, or = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()), v = J.score(s) / c; g += s.reussi; t += s.t; L.push(v); or += v >= 2250; pl += v >= 2450; } return nom + ' ' + pc(g, K) + ' ' + Math.round(med(L)) + (nom === 'maladroit' || nom === 'moyen' ? '' : ' (or ' + pc(or, K) + ', platine ' + pc(pl, K) + ')'); });
    if (sf < 2500) ko++; console.log(`${n + 1} | ${T.suite.length} étapes | neuf : ${neuf.map(c => NOM[c]).join(', ') || (n === 8 ? 'nuit' : 'rien, mélange')} | reprises : ${L.filter(c => !neuf.includes(c)).map(c => NOM[c]).join(', ')} | allure ${T.v.toFixed(1)}, ${T.ec} s par étape | ${s.t.toFixed(0)} s | sans faute ${sf}, une porte au bord ${r({ bord: [4] })}, deux ${r({ bord: [4, 8] })}, une manquée ${r({ manque: [4] })}, deux ${r({ manque: [4, 8] })} | ${pr.join(', ')}`); } process.exit(ko ? 1 : 0);
} else if (MODE === 'profils') {
  // Le score sépare-t-il les joueurs ? Médiane de quatre profils sur le même tracé, part des égalités, puis un joueur moyen dont la précision progresse d'essai en essai.
  const [de, a] = (process.argv[3] || '1-10').split('-'), K = +(process.argv[4] || 40), med = L => L.sort((x, y) => x - y)[L.length >> 1]; for (let n = de - 1; n < a; n++) { const D = ['maladroit', 'moyen', 'adroit', 'expert'].map(nom => { const L = []; let r = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()); L.push(J.score(s)); r += s.reussi; } let eg = 0; for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) eg += L[i] === L[j]; return nom + ' ' + med(L) + ' (' + pc(r, K) + ', max ' + L[K - 1] + ', égalités ' + pc(eg, K * (K - 1) / 2) + ')'; }); const pr = [1.3, 1.1, 0.9, 0.7, 0.5].map(f => { const L = []; for (let i = 0; i < K; i++) L.push(J.score(partie(PROFILS.moyen, n, 0, f))); return med(L); }); console.log(String(n + 1).padStart(2), D.join(' | '), '| moyen qui progresse :', pr.join(' > '), '| plafond', 3000 * (1 + n / 2)); }
} else if (MODE === 'graines') {
  // Choix des tracés figés : pour chaque niveau, parmi des tracés candidats, celui dont la réussite et le score sont les plus proches de la moyenne de tous.
  const [de, a] = (process.argv[3] || '1-4').split('-'), NG = +(process.argv[4] || 24), K = +(process.argv[5] || 20);
  for (let n = de - 1; n < a; n++) { const L = []; for (let gr = 1; gr <= NG; gr++) { const q = []; for (const nom of ['maladroit', 'moyen']) { let r = 0, sc = 0, env = 0; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, gr, forme()); r += s.reussi / K; sc += J.score(s) / (1 + n / 2) / K; env += s.env / K; } q.push(r, sc / 1000, env / 100); } L.push({ gr, q, ev: J.creer(n, gr).M.map(m => m.k).join(' ') }); } const m = L[0].q.map((_, j) => L.reduce((s, x) => s + x.q[j], 0) / NG); L.forEach(x => { x.e = x.q.reduce((s, v, j) => s + Math.abs(v - m[j]), 0); }); L.sort((x, y) => x.e - y.e); console.log(JSON.stringify({ n: n + 1, moy: m.map(v => +v.toFixed(2)), choix: L.slice(0, 6).map(x => [x.gr, +x.e.toFixed(2), x.ev]), pire: +L[NG - 1].e.toFixed(2) })); }
} else if (MODE === 'causes') {
  // Chaque point a une cause : à tout instant, la somme des causes est le score ; à la fin, l'enveloppe perdue est la somme des pertes.
  const K = +(process.argv[3] || 240); let mal = 0, pire = 0; const tot = {}, per = {}, mu = {}; let pts = 0, mots = 0, muets = 0; for (let i = 0; i < K; i++) { const n = i % 16, s = partie(PROFILS[['maladroit', 'moyen', 'adroit'][i % 3]], n, 900 + i * 13, forme()), som = Object.values(s.cau).reduce((a, c) => a + c, 0), pe = Object.values(s.per).reduce((a, c) => a + c, 0); const e = Math.max(Math.abs(som - J.valeur(s)), Math.abs(100 - s.env - pe)); pire = Math.max(pire, e); if (e > 1e-6 || Math.abs(som - J.score(s)) > 5.001) mal++; for (const k in s.cau) { tot[k] = (tot[k] || 0) + s.cau[k]; pts += s.cau[k]; } mots += s.mots || 0; for (const x of s.muets || []) { muets++; const k = (n + 1) + ' ' + x.replace(/ [\d.]+$/, ''); mu[k] = (mu[k] || 0) + 1; } for (const k in s.per) per[k] = (per[k] || 0) + s.per[k] / K; } console.log(K + ' parties : ' + mal + ' écarts entre la somme des causes et le score, plus grand écart ' + pire.toExponential(1)); console.log('gains sous 10 points, sans étiquette, reportés sur le suivant :', muets, 'sur', mots, JSON.stringify(Object.entries(mu).sort((a, b) => b[1] - a[1]).slice(0, 8))); console.log('part de chaque cause :', Object.keys(tot).sort((a, b) => tot[b] - tot[a]).map(k => k + ' ' + pc(tot[k], pts)).join(', ')); console.log('enveloppe perdue par partie :', Object.keys(per).map(k => k + ' ' + per[k].toFixed(1)).join(', ')); process.exit(mal ? 1 : 0);
} else if (MODE === 'niveaux') {
  const K = +(process.argv[3] || 200), [de, a] = (process.argv[4] || '1-16').split('-'); for (let n = de - 1; n < a; n++) { const L = []; let but = ''; for (const nom of (process.env.QUI || 'pouce,maladroit,moyen,adroit').split(',')) { let r = 0, sc = 0, t = 0, mort = 0, env = 0, or = 0, pla = 0; const eu = {}; for (let i = 0; i < K; i++) { const s = partie(PROFILS[nom], n, 0, forme()); but = JSON.stringify(s.T.but).replace(/["{}]/g, ''); r += s.reussi; if (s.reussi) { const q = J.score(s) / (1 + n / 2); sc += q; or += q >= 2250; pla += q >= 2450; } t += s.t; mort += s.env <= 0; env += s.env; for (const k in s.T.but) if (k !== 'e') eu[k] = (eu[k] || 0) + s.eu[k] / K; } L.push(nom.slice(0, 3) + ' ' + pc(r, K).padStart(4) + ' ' + (r ? Math.round(sc / r) : '-') + ' or ' + pc(or, K) + ' pla ' + pc(pla, K) + ' ' + Math.round(t / K) + 's vides ' + pc(mort, K) + ' env ' + Math.round(env / K) + ' ' + Object.keys(eu).map(k => k + eu[k].toFixed(1)).join(' ')); } console.log(String(n + 1).padStart(2), but.padEnd(9), '|', L.join(' | ')); }
} else if (MODE === 'triche') {
  const K = +(process.argv[3] || 400); let mal = 0; for (const n of [0, 1]) ['doigt au hasard', 'cadence fixe sans bouger', 'souris au hasard', 'clavier au hasard', 'ne touche à rien', 'grands ronds sans regarder'].forEach((nom, m) => { let r = 0, mx = 0, tot = 0; for (let i = 0; i < K; i++) { const s = triche(m, n, 0), sc = J.score(s); r += s.reussi; mx = Math.max(mx, sc); tot += sc; } if (n === 0 && (r / K > 0.2 || mx > 1200)) mal = 1; console.log('niveau', n + 1, nom.padEnd(28), 'réussi :', pc(r, K).padStart(4), '| score moyen', Math.round(tot / K), '| maximum', mx); }); process.exit(mal);
} else if (MODE === 'passage') {
  const K = +(process.argv[3] || 60); let ch = 0, brule = 0, pire = {}, tot = 0, court = 0, pts = 0; const [de, a] = (process.argv[4] || '1-24').split('-'); for (let n = de - 1; n < a; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 3 + i * 29); const q = partie(PROFILS.parfait, n, 3 + i * 29, 1); tot++; pts += J.score(q) / (1 + n / 2); ch += q.chocs; if (process.env.VOIR && q.chocs) console.log(n + 1, i, q.motsChoc); if (q.chocs) pire[n + 1] = (pire[n + 1] || 0) + q.chocs; if (q.env < 99.9 && !q.chocs) brule++; if (!q.reussi) { court++; pire['r' + (n + 1)] = (pire['r' + (n + 1)] || 0) + 1; } } console.log(tot + ' tracés, pilote parfait : score moyen ramené au niveau 1 ' + Math.round(pts / tot) + ', ' + ch + ' chocs, ' + brule + ' brûlures, ' + court + ' échecs', JSON.stringify(pire)); process.exit(ch + court > 0 ? 1 : 0);
} else if (MODE === 'bloque') {
  const K = +(process.argv[3] || 600); let mal = 0, long = 0, arret = 0; for (let i = 0; i < K; i++) { const s = J.creer(i % 24, 5 + i * 7), R = s.T.R; J.partir(s); while (!s.fini && s.t < 400) { if (alea() < 0.08) { s.tx = (alea() * 4 - 2) * R; s.ty = (alea() * 4 - 2) * R; } if (alea() < 0.02) J.ouvrir(s); if (alea() < 0.02) J.turbo(s); s.env = Math.max(s.env, 40); J.pas(s, 1 / 60); s.evt.length = 0; if (s.d > (s.dm || 0) + 0.01) { s.dm = s.d; s.dt = s.t; } arret = Math.max(arret, s.t - (s.dt || 0)); const ex = s.four ? J.ECART(R, s.d - s.four.e.m) : 0; if (![s.x, s.y, s.d, s.v, J.score(s)].every(Number.isFinite) || Math.hypot(s.x, s.y) > R - REG.RC + 0.01 + ex) mal++; } if (s.t >= 400) mal++; long = Math.max(long, s.t); } console.log(K + ' parties au hasard : ' + mal + ' anomalies, plus longue attente sans avancer (hoquet ou rebond) ' + arret.toFixed(1) + ' s, plus longue partie ' + Math.round(long) + ' s'); process.exit(mal || arret > 3 ? 1 : 0);
} else {
  const K = +(MODE || 200);
  for (const nom of ['maladroit', 'moyen', 'adroit']) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = forme(); for (let n = 0; n < 40; n++) { if (n < 16) att[n]++; const s = partie(PROFILS[nom], n, 0, f * (0.9 + alea() * 0.2)), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc += J.score(s) / (1 + n / 2); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée de partie :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| part des parties qui atteignent le niveau 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('           par niveau (réussite, durée, score d\'une réussite ramené au niveau 1) :', par.slice(0, 15).map((r, i) => `${i + 1}: ${pc(r.g, r.j)} ${Math.round(r.t / r.j)}s ${r.g ? Math.round(r.sc / r.g) : '-'}`).join(' | '));
  }
}
