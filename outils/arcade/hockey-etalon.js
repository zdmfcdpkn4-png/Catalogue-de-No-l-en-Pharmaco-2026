// Étalonnage du hockey d'arcade (arcade/jeux/hockey.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/hockey-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/hockey-etalon.js seuls [parties]     chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/hockey-etalon.js detail <indice du niveau>   issue des descentes, points par but et ce qu'il reste : de quoi caler un niveau
//         node outils/arcade/hockey-etalon.js triche [parties]    marteleurs (doigt, clavier, gestes au hasard) : premier niveau et partie
//         node outils/arcade/hockey-etalon.js bloque [parties]    40 niveaux au hasard ou sans rien toucher : tout finit, au plus deux fois la durée normale
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.HOCKEY || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'hockey.js'));
const J = PharmacoArcadeNiveaux.hockey._coeur, PAS = J.PAS;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), signe = v => v < 0 ? -1 : 1;
// reac : délai de décision (s) ; angle, long : écarts du doigt à la fronde (degrés, pixels) ; doigt : écart du lâcher (s) ; lit : part des bonnes lectures (trou ouvert, équipier libre) ;
// evite : adresse à contourner un défenseur ; reprise : part des tirs pris sans attendre après une passe ; loin : distance à laquelle il tire (m) ; courbe : part des tirs courbés à propos.
const PROFILS = {
  adroit: { reac: 0.16, angle: 3, long: 7, doigt: 0.05, lit: 0.93, evite: 0.85, reprise: 0.9, loin: 8.6, courbe: 0.6 },
  moyen: { reac: 0.3, angle: 6, long: 13, doigt: 0.11, lit: 0.72, evite: 0.65, reprise: 0.5, loin: 8.6, courbe: 0.15 },
  maladroit: { reac: 0.46, angle: 10, long: 20, doigt: 0.2, lit: 0.5, evite: 0.35, reprise: 0.2, loin: 9.6, courbe: 0 },
};
// Le doigt d'un joueur : l'angle et la longueur qui visent (X déplié, hauteur h), avec l'erreur de sa main.
const angleDe = (T, X) => { const x = Math.abs(X), w = 2 * T.hw, a = x < 0.02 ? 0 : x < 1.2 ? 5 + x / 1.2 * 31 : x < 1.9 ? 36 + (x - 1.2) / 0.7 * 14 : 60 + (x - w + 1.9) / 3.8 * 34; return X < 0 ? -a : a; };
const doigt = (s, p, f, X, h) => { const a = (angleDe(s.T, X) + gauss() * p.angle * f) / 57.3, l = Math.max(24, [44, 81, 116][h] + gauss() * p.long * f); return [-Math.sin(a) * l, Math.cos(a) * l]; };
// Un joueur simulé : il ne regarde l'écran que toutes les « reac » secondes.
const voie = (s, X) => !s.D.some(q => { const u = 1 - q.z / s.b.z; return u > 0.04 && Math.abs(q.x - s.b.x - (X - s.b.x) * u) < 0.55; });
function pilote(p, f) {
  let prochain = 0, cible = null, but = 0, att = -1, zt = 7, tRec = -9, patient = false, vol = null;
  const reac = p.reac * f, choisir = s => {
    const T = s.T, G = s.G, bon = alea() < p.lit, L = J.trous(s); let q;
    if (T.mode === 'cibles') q = L[s.cible]; else {
      const net = L.filter(c => T.mur || voie(s, c.x)), M = (net.length && alea() < p.lit ? net : L).map(c => ({ c, v: (bon ? c.o * 2 : 0) + alea() * 0.9 - (bon && s.mem.k && s.mem.c === Math.sign(c.x) ? 0.5 : 0) })).sort((a, b) => b.v - a.v); q = M[0].c;
      if (T.suite) { const w = J.CIBLES[s.seq[s.rg]], c = L.find(c => Math.sign(c.x) === Math.sign(w[0]) && Math.abs(c.y - w[1]) < 0.2); if (c && c.o > 0.35 && alea() < p.lit) q = c; }
    }
    let X = q.x; if (T.mur) { const d = s.b.x > 0.3 ? 1 : s.b.x < -0.3 ? -1 : alea() < 0.5 ? -1 : 1; X = d * 2 * T.hw - q.x; }
    const h = J.HAUTS.reduce((m, y, i) => Math.abs(y - q.y) < Math.abs(J.HAUTS[m] - q.y) ? i : m, 0); return { d: doigt(s, p, f, X, h), feinte: G && G.E.lit && bon && !T.mur ? doigt(s, p, f, -X, h) : null };
  };
  return s => {
    if (s.ph === 'tir') { if (s.tir !== vol) { vol = s.tir; const G = s.G; if (G && alea() < p.courbe && s.n > 2) { const X = J.plier(s.tir.X, s.T.hw - 0.08)[0], e = X - s.G.x; if (Math.abs(e) < 0.9 && Math.abs(X + Math.sign(e || 1) * J.REG.effet) < J.BL - 0.05) vol.veut = { c: Math.sign(e || 1), t: s.tr + 0.12 + reac * 0.5 }; } } if (vol.veut && s.tr > vol.veut.t) { J.courber(s, vol.veut.c); vol.veut = null; } return; }
    if (s.ph === 'res') { J.patiner(s, 0, 0); cible = null; return; } const a = s.A[s.por], T = s.T;
    if (s.att !== att) { att = s.att; patient = alea() < p.lit; prochain = s.tr + reac * 0.6; zt = p.loin + gauss() * 0.8; if (T.mur) zt = 9.6 + alea(); }
    if (s.arme) {
      if (!cible) { cible = choisir(s); but = gauss() * p.doigt * f; } const u = borne(s.arme.t / 0.32, 0, 1), v = cible.feinte && u < 0.7 ? cible.feinte : cible.d; J.fronde(s, v[0] * (0.4 + 0.6 * u), v[1] * (0.4 + 0.6 * u));
      if (J.tempo(s.arme) >= but && s.arme.t > 0.25) { J.lacher(s); cible = null; prochain = s.tr + reac; } return;
    }
    if (s.tr < prochain) return; prochain = s.tr + reac * (0.7 + alea() * 0.6);
    if (s.ph === 'contre') { if (alea() < p.evite) J.patiner(s, s.b.x - a.x, s.b.z + 1.4 * (0.4 + p.evite) - a.z); else J.patiner(s, 0, 0); return; } if (s.ph !== 'jeu') { J.patiner(s, 0, 0); return; }
    if (s.vol) { J.patiner(s, 0, 0); if (alea() < p.reprise && s.A[s.vol.vers].z < zt + 1 && J.armer(s)) cible = null; return; }
    let d = null; for (const q of s.D) if (q.z < a.z + 0.3 && (!d || Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(d.x - a.x, d.z - a.z))) d = q; const e = d ? Math.hypot(d.x - a.x, d.z - a.z) : 9;
    if (T.mode === 'cibles') { if (J.armer(s)) cible = null; return; }
    // La ligne de tir est-elle fermée par un défenseur ? L'éclaircie s'annonce : celui qui lit le jeu garde le palet pour l'or ; au marché, il passe avant de tirer.
    const mur = !voie(s, -1.1) && !voie(s, 1.1), presse = s.tj > T.passif * (0.35 + 0.4 * (1 - p.lit)), attend = T.eclair && !s.or && s.nuage < 2.6 && s.tj < T.passif - 3 && patient;
    if (T.or && !s.or && !presse && patient && a.z < 15) { const i = J.meilleur(s); if (J.ouvert(s, i) > (alea() < p.lit ? 0 : -1)) { J.passer(s, i); return; } }
    if (!attend && (a.z < zt || presse) && (!mur || presse || alea() > p.lit) || s.tj > T.passif - 2.2) { if (J.armer(s)) { cible = null; return; } }
    if (s.A.length > 1 && (e < 3.1 || a.z < zt + 2 && (mur || alea() < 0.35))) { let i = J.meilleur(s); if (alea() > p.lit) { do i = Math.floor(alea() * s.A.length); while (i === s.por); } if (J.ouvert(s, i) > (alea() < p.lit ? 0 : -1)) { J.passer(s, i); return; } }
    if ((e < 2 && alea() < p.evite * 0.5 || s.A.length < 2 && a.z < 10 && alea() < 0.08 * p.lit) && J.crochet(s)) return;
    let x = -a.x * 0.12; for (const k of s.K) if (k.z < a.z && a.z - k.z < 3 && Math.abs(k.x - a.x) < 1 && alea() < p.evite) x += signe(a.x - k.x);
    if (d && e < 3 && alea() < p.evite) { const c = Math.abs(a.x) > T.hw - 1.8 ? -signe(a.x) : signe(a.x - d.x + 0.3 * signe(-a.x)); x = c * (e < 1.8 ? 0.95 : 0.5); }
    J.patiner(s, x, 0);
  };
}
// Marteleurs : la fronde tirée d'un geste toujours pareil, ou au hasard, sans regarder la cage.
const tirAveugle = (min, max, geste) => () => { let t = 0, fin = 0, g = null; return s => { if (s.arme) { J.fronde(s, g[0], g[1]); if (s.tr >= fin) J.lacher(s); } else if (s.tr >= t && J.armer(s)) { g = geste(); fin = s.tr + min + alea() * (max - min); t = s.tr + 0.1; } }; };
const tire = (deg, l) => [-Math.sin(deg / 57.3) * l, Math.cos(deg / 57.3) * l], fixe = (deg, l) => () => tire(deg, l);
const TRICHES = {
  'touchers 6/s': () => { let t = 0; return s => { if (s.tr >= t) { t = s.tr + 1 / 6; J.passer(s); } }; },
  'tirer droit en bas, au hasard du temps': tirAveugle(0.1, 0.9, fixe(0, 60)),
  'même coin, cadence fixe 0,3 s': tirAveugle(0.3, 0.3, fixe(32, 115)),
  'même coin, cadence fixe 0,5 s': tirAveugle(0.5, 0.5, fixe(32, 115)),
  'même coin en bas, cadence 0,5 s': tirAveugle(0.5, 0.5, fixe(-33, 45)),
  'même coin, bon tempo humain': tirAveugle(0.4, 0.6, () => tire(32 + gauss() * 4, 112 + gauss() * 8)),
  'fronde au hasard': tirAveugle(0.1, 0.9, () => tire((alea() - 0.5) * 180, 30 + alea() * 100)),
  'fronde au hasard, vers le bas': tirAveugle(0.2, 0.8, () => tire((alea() - 0.5) * 90, 30 + alea() * 100)),
  'clavier, tout au hasard': () => { let t = 0; return s => { if (s.tr < t) return; t = s.tr + 0.05 + alea() * 0.12; const k = Math.floor(alea() * 5); if (k < 2) J.patiner(s, alea() * 2 - 1, 0); else if (k === 2) J.passer(s); else if (k === 3) J.armer(s); else if (s.arme) { J.viser(s, (alea() - 0.5) * 3, J.HAUTS[Math.floor(alea() * 3)]); J.lacher(s); } }; },
  'doigt tenu sans fin': () => s => { J.armer(s); J.fronde(s, 0, 60); },
  'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem.elan); let k = 0; while (!s.fini && k++ < 40000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } mem.elan = s.reussi && J.score(s) >= 2250 * J.coef(s); return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0, m = 0, tot = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 20; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; } console.log(nom.padEnd(38), 'premier niveau réussi', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie moyenne', Math.round(tot / K), 'niveaux', (nv / K).toFixed(2)); }
} else if (a1 === 'seuls') {
  const K = +a2 || 200; for (const nom in PROFILS) { if (process.argv[4] && process.argv[4] !== nom) continue; const T = []; for (let n = 0; n < 16; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.tr; if (s.reussi) S.push(J.score(s) / J.coef(s)); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}/${med(S, 0.95)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let plus = 0, ou = '', ko = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of Object.keys(TRICHES)) { const j = TRICHES[nom](), s = J.creer(n, i * 91 + n); let k = 0; while (!s.fini && k++ < 40000) { j(s); J.pas(s, PAS); if (!isFinite(s.b.x + s.b.z + s.mult + J.score(s)) || s.A.some(a => !isFinite(a.x + a.z))) { ko++; break; } s.evt.length = 0; } if (!s.fini) ko++; if (s.tr > plus) { plus = s.tr; ou = nom + ', niveau ' + (n + 1); } } console.log('plus longue manche :', plus.toFixed(0), 's (' + ou + ') | anomalies :', ko);
} else if (a1 === 'detail') {
  const n = +a2 || 0; for (const nom in PROFILS) { const R = {}, Q = [], E = [], V = []; let j = 0, ok = 0, d = 0; for (let i = 0; i < 60; i++) { const s = manche(n, pilote(PROFILS[nom], 1), {}, 50 + i * 7); d += s.tr; if (s.reussi) { ok++; V.push(J.score(s) / J.coef(s)); Q.push(100 * s.pts / (s.T.corde ? Math.max(s.T.but, s.buts) : s.T.but)); E.push(100 * J.economie(s)); } for (const f of s.faits) { R[f] = (R[f] || 0) + 1; j++; } } console.log(nom.padEnd(10), 'réussi', Math.round(100 * ok / 60) + ' %', Math.round(d / 60) + ' s, score', med(V, 0.5) + '/' + med(V, 0.95) + ' |', Object.entries(R).map(([k, v]) => k + ' ' + Math.round(100 * v / j) + '%').join(', '), '| par but', med(Q, 0.2), med(Q, 0.5), med(Q, 0.8), med(Q, 0.97), '| reste', med(E, 0.2), med(E, 0.5), med(E, 0.8)); }
} else {
  const K = +a1 || 500; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }, v = J.score(s) / J.coef(s); r.j++; r.t += s.tr; temps += s.tr; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(v); tout.push(v); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => (100 * tout.filter(x => x >= v).length / tout.length).toFixed(1) + ' %'; console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
