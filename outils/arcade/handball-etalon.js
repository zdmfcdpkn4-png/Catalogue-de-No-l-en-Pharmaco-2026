// Étalonnage du tir en suspension (arcade/jeux/handball.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/handball-etalon.js [parties par profil] [niveau de départ] ['{"vd":[1,0.15,3.4]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/handball-etalon.js niveaux [parties] [profil] (chaque niveau lancé seul, sans avoir joué les précédents : taux, médailles, causes des ratés)
//         node outils/arcade/handball-etalon.js blocage [parties]     (longue simulation : aucune attaque sans fin, aucun ballon ni joueur coincé, joueur absent compris)
//         node outils/arcade/handball-etalon.js marteleur [parties]   (écran martelé : cadence fixe, au hasard, appuis tenus, doigt qui traîne)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.HANDBALL || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'handball.js'));
const J = PharmacoArcadeNiveaux.handball._coeur, MODE = /^[a-z]/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 200, DEP = MODE ? 0 : +(process.argv[3] || 0);
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[4] || '{}'));
// Le jeu propose les mêmes attaques à tout le monde ; LIBRE=1 les tire au sort, pour éprouver les règles au-delà de ces parcours.
const LIBRE = !!process.env.LIBRE; let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : reac (s) avant de décider ; lit : erreur sur la part de cage ouverte ; seuil : ouverture à partir de laquelle il tire ; rate, tot (s réelles) :
// écart au lâcher, et tendance à lever trop tôt ; vise (m) : tremblement ; vue (0 à 1) : lit la garde du gardien et l'ombre du mur, sinon vise où il peut ;
// passe (0 à 1) : pense à servir un partenaire ; construit : passes qu'il cherche avant de tirer ; fonce : part seul depuis le milieu ; risque (m) : distance d'un défenseur sous laquelle il renonce à une passe ; feinte, vrille : goût pour ces gestes.
// RETARD (ms) : retard constant de l'écran et du doigt ; le doigt se lève d'autant plus tard que l'œil ne l'a décidé.
const RETARD = +(process.env.RETARD || 0) / 1000;
function partie(p, n, graine, borneT, elan, retards) {
  const s = J.creer(n, LIBRE ? graine : 0, elan, retards), T = s.T; J.lancer(s); let quand = 0, por = -1, ph = '', but = null, lache = 0, max = 0, debut = 0, att = -1; s.causes = {};
  while (!s.fini && s.tr < (borneT || 900)) {
    if (s.att !== att) { max = Math.max(max, s.tr - debut); debut = s.tr; att = s.att; }
    if (s.ph !== ph || s.por !== por) { if (s.ph === 'jeu') quand = s.tr + p.reac * (0.8 + 0.5 * alea()); if (s.ph === 'sept') quand = s.tr + 0.4 + p.reac; if (s.ph === 'saut') but = null; if (s.ph === 'res') { const r = s.tir ? s.tir.res : s.mot.t; s.causes[r] = (s.causes[r] || 0) + 1; } ph = s.ph; por = s.por; }
    if (ph === 'jeu' && !s.vol && s.tr >= quand && J.main(s)) {
      quand = s.tr + 0.12 + 0.12 * alea(); const a = s.A[s.por], moi = J.trous(s, a).o + gauss() * p.lit, reste = s.limite - s.duree, loin = a.z > 11.4; let m = -9, qui = -1;
      if (alea() < p.passe) s.A.forEach((c, i) => { if (i === s.por || c.z > (loin ? 13 : 11.6)) return; let v = J.trous(s, c).o + gauss() * p.lit * 1.3 + 0.05 * alea(); if (J.risque(s, i) + gauss() * 0.15 < p.risque) v -= 1.5; if (c.colle) v -= 0.8; if (c.vole) v += 0.25 * p.vue; if (v > m) { m = v; qui = i; } });
      // Bien lancé vers un trou qui se referme, le bon joueur relève le doigt et cherche une passe.
      if (s.tenu) { if (reste > 1.5 && !loin && moi < p.seuil - 0.2 && alea() < p.vue && qui >= 0) J.lacher(s); }
      else if (reste < 1.8 || !loin && moi > p.seuil && (s.passes >= p.construit || alea() < p.vite || m < 0.3 && s.garde > 0.9) || qui < 0 && s.garde > 0.6 && alea() < p.fonce) J.appuyer(s);
      else if (alea() < p.feinte && s.garde > 0.3 && !loin && !s.D.some(d => d.berne)) { J.appuyer(s); for (let q = 0; q < 60 && s.ph === 'jeu'; q++) J.pas(s, 1 / 120); J.pas(s, 0.05); J.lacher(s); quand = s.tr + 0.4; }
      else if (qui >= 0 && (m > 0.45 && (m > moi + 0.05 || loin || s.passes < p.construit) || s.garde > 1.2 && m > 0)) J.passer(s, qui, m > p.seuil + 0.1 && alea() < p.vue * 0.5);
    } else if (ph === 'sept' && s.tr >= quand) J.appuyer(s);
    else if (ph === 'saut') {
      if (!but) {
        // Il choisit un point du but, clair et loin du gardien s'il sait le lire, et l'instant du lâcher.
        const a = s.A[s.por], E = s.G.E, o = J.sommet(s), vu = alea() < p.vue, Z = J.voulue(s); let m = -9; but = { x: 0, y: 1 };
        for (let i = 0; i < 2 + p.vue * 22; i++) { const x = (alea() - 0.5) * 2.6, y = 0.22 + alea() * 1.5, v = Math.hypot(x - s.G.x, vu ? (y - E.yc) * 0.9 : 0) - (!J.aile(a) && !s.spe && J.coupeur(s, o, x, y) ? (vu ? 2 : 0.4) : 0) + (vu && s.G.z > 1.4 && y > 1.25 ? 1.2 : 0) - (T.fantome && Math.abs(x - J.fantome(s)) < 0.6 ? (vu ? 1.5 : 0.3) : 0) + (Z && vu && x > Z[0] + 0.1 && x < Z[1] - 0.1 && y > Z[2] && y < Z[3] ? 0.35 : 0); if (v > m) { m = v; but.x = x; but.y = y; } }
        const I = J.justes(s), vr = I.length > 1 && alea() < p.vrille ? 1 : 0; lache = I[vr][0] + (gauss() * p.rate - p.tot) * J.REG.ral * (T.vrille ? 1.3 : 1); but.bx = gauss() * p.vise; but.by = gauss() * p.vise * 0.8; but.pied = vu && E.lit > 0.4 && alea() < 0.6;
      }
      const d = lache - s.tp; if (d < 0.1 && !but.revu) { but.revu = 1; if (alea() < p.vue * 0.8 && !but.pied && Math.abs(but.x - s.G.x) < 0.8) { const o = J.sommet(s); let m = 0; for (let x = -1.25; x <= 1.26; x += 0.25) { const e = Math.abs(x - s.G.x - s.G.vx * 0.08); if (e > m && (J.aile(s.A[s.por]) || s.spe || !J.coupeur(s, o, x, but.y))) { m = e; but.x = x; } } } }
      const x = but.pied && d > 0.07 ? -but.x : but.x, k = 0.1; J.viser(s, s.mire.x + (x + but.bx - s.mire.x) * k, s.mire.y + (but.y + but.by - s.mire.y) * k); if (d <= 0) { but.t = but.t || s.tr; if (s.tr >= but.t + RETARD) J.lacher(s); }
    }
    J.pas(s, 1 / 120); if ([s.b.x, s.b.y, s.b.z, s.G.x].concat(...s.A.map(a => [a.x, a.z]), ...s.D.map(a => [a.x, a.z])).some(v => !Number.isFinite(v) || Math.abs(v) > 18)) throw Error('position folle, niveau ' + (n + 1) + ', phase ' + s.ph);
  }
  s.max = Math.max(max, s.tr - debut); if (!s.fini) throw Error('niveau sans fin : ' + (n + 1) + ', phase ' + s.ph); return s;
}
const PROFILS = {
  expert: { vite: 0.02, construit: 2, fonce: 0, reac: 0.17, lit: 0.03, seuil: 0.66, rate: 0.035, tot: 0, vise: 0.05, vue: 1, passe: 1, risque: 0.62, feinte: 0.1, vrille: 1 },
  adroit: { vite: 0.03, construit: 2, fonce: 0.02, reac: 0.24, lit: 0.07, seuil: 0.62, rate: 0.075, tot: 0, vise: 0.11, vue: 0.85, passe: 0.95, risque: 0.6, feinte: 0.12, vrille: 0.75 },
  moyen: { vite: 0.08, construit: 1, fonce: 0.06, reac: 0.4, lit: 0.14, seuil: 0.52, rate: 0.13, tot: 0.02, vise: 0.2, vue: 0.5, passe: 0.75, risque: 0.5, feinte: 0.05, vrille: 0.4 },
  maladroit: { vite: 0.3, construit: 0, fonce: 0.2, reac: 0.6, lit: 0.22, seuil: 0.4, rate: 0.22, tot: 0.06, vise: 0.3, vue: 0.2, passe: 0.4, risque: 0.4, feinte: 0.03, vrille: 0.15 },
};
// Les marteleurs : ils tapent sans regarder. tenu : durée d'un appui ; pause : entre deux ; ou : part des touches qui tombent sur un partenaire ; glisse : le doigt traîne.
const MARTEAUX = {
  rapide: { tenu: () => 0.05, pause: () => 0.09, ou: 0.5, glisse: 0 }, lent: { tenu: () => 0.08, pause: () => 0.32, ou: 0.5, glisse: 0 }, hasard: { tenu: () => 0.03 + alea() * 0.5, pause: () => 0.05 + alea() * 0.4, ou: 0.5, glisse: 1 },
  espace: { tenu: () => 0.05, pause: () => 0.07, ou: 0, glisse: 0 }, tenu: { tenu: () => 0.6 + alea() * 1.1, pause: () => 0.1 + alea() * 0.3, ou: 0, glisse: 0 }, traine: { tenu: () => 0.5 + alea() * 1.2, pause: () => 0.1 + alea() * 0.4, ou: 0.4, glisse: 1 },
  seconde: { tenu: () => 1, pause: () => 0.3, ou: 0, glisse: 0 }, metronome: { tenu: () => 1.15, pause: () => 0.3, ou: 0, glisse: 0 }, metrobis: { tenu: () => 1.15, pause: () => 0.3, ou: 0, glisse: 1 }, colle: { tenu: () => 60, pause: () => 0.1, ou: 0, glisse: 1 },
};
function marteler(m, n, graine) {
  const s = J.creer(n, LIBRE ? graine : 0); J.lancer(s); let bas = false, t = 0, v = [0, 1]; while (!s.fini && s.tr < 900) {
    if (s.tr >= t || bas && m.tenu() > 50 && s.ph === 'res') { if (bas) { J.lacher(s); bas = false; t = s.tr + m.pause(); } else if (alea() < m.ou) { if (s.A.length) J.passer(s, Math.floor(alea() * s.A.length)); t = s.tr + m.tenu() * 0.2 + m.pause(); } else { J.appuyer(s); bas = true; v = [(alea() - 0.5) * 3.4, -0.4 + alea() * 3]; t = s.tr + m.tenu(); } }
    if (bas && m.glisse && s.ph === 'saut') J.viser(s, s.mire.x + (v[0] - s.mire.x) * 0.05, s.mire.y + (v[1] - s.mire.y) * 0.05); J.pas(s, 1 / 120);
  } if (!s.fini) throw Error('marteleur sans fin'); return s;
}
const MED = [[2450, 'platine'], [2250, 'or'], [1875, 'argent'], [1000, 'bronze']], medaille = v => (MED.find(m => v >= m[0]) || [0, 'rien'])[1], pc = (a, b) => Math.round(100 * a / Math.max(1, b));
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0; const parNiv = [], att = Array(24).fill(0), M = {}; let nm = 0;
  for (let i = 0; i < K; i++) { let elan = false; const retards = []; for (let n = DEP; n < DEP + 20; n++) {
    const s = partie(p, n, 5000 + i * 131 + n * 7, 0, elan, retards), S = J.score(s), v = S / (1 + n / 2); att[Math.min(23, n)]++; temps += s.tr; pts += S; const q = parNiv[n] = parNiv[n] || { j: 0, g: 0, t: 0, sc: [], b: 0 }; q.j++; q.t += s.tr; q.b += s.buts; q.a = (q.a || 0) + s.faits.length;
    if (!s.reussi) break; elan = v >= 2250; M[medaille(v)] = (M[medaille(v)] || 0) + 1; nm++; q.g++; q.sc.push(v); niv++;
  } }
  console.log(nom.padEnd(10), 'niveaux réussis', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le niveau 3 :', pc(att[2], K) + ' %, le 5 :', pc(att[4], K) + ' %, le 8 :', pc(att[7], K) + ' %, le 12 :', pc(att[11], K) + ' % | médailles :', MED.map(m => m[1] + ' ' + pc(M[m[1]] || 0, nm) + ' %').join(', '));
  console.log('   ' + parNiv.slice(DEP, DEP + 14).map((q, i) => { if (!q) return ''; const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${DEP + i + 1}: ${pc(q.g, q.j)}% ${Math.round(q.t / q.j)}s b${(q.b / q.j).toFixed(1)}/${(q.a / q.j).toFixed(1)} [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join('\n   ')); return parNiv;
}
if (require.main === module) {
  if (MODE === 'niveaux') { for (const k in PROFILS) { if (process.argv[4] && process.argv[4] !== k) continue; console.log(k); for (let n = 0; n < 14; n++) { let r = 0, t = 0; const C = {}, S = []; for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 777 + i * 37 + n * 11); t += s.tr; if (s.reussi) { r++; S.push(J.score(s) / (1 + n / 2)); } for (const c in s.causes) C[c] = (C[c] || 0) + s.causes[c]; } S.sort((a, b) => a - b); const tot = Object.values(C).reduce((a, b) => a + b, 0); console.log('  ' + String(n + 1).padStart(2), String(pc(r, K)).padStart(3) + ' %', Math.round(t / K) + ' s, médiane', Math.round(S[S.length >> 1] || 0), '|', Object.entries(C).sort((a, b) => b[1] - a[1]).map(([c, v]) => c + ' ' + pc(v, tot)).join(', ')); } } process.exit(0); }
  if (MODE === 'blocage') { let m = 0, tot = 0, na = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.max); tot += s.tr; na += s.faits.length; } const abs = { vite: 0, construit: 0, fonce: 0, reac: 1e9, lit: 0, seuil: 9, rate: 0, tot: 0, vise: 0, vue: 0, passe: 0, risque: 0, feinte: 0, vrille: 0 }; let ma = 0; for (let n = 0; n < 30; n++) { const s = partie(abs, n, n + 3); m = Math.max(m, s.max); ma = Math.max(ma, s.tr); if (s.reussi) throw Error('un absent réussit'); } console.log('blocage :', na, 'attaques jouées en', (tot / 3600).toFixed(1), 'h simulées, 30 niveaux, aucun niveau sans fin ; attaque la plus longue', m.toFixed(1) + ' s ; niveau le plus long d\'un joueur absent', ma.toFixed(0) + ' s'); process.exit(m > 25 || ma > 100 ? 1 : 0); }
  if (MODE === 'marteleur') { let ko = 0; for (const k in MARTEAUX) { let r = 0, mx = 0, so = 0; for (let i = 0; i < K; i++) { const s = marteler(MARTEAUX[k], 0, 300 + i * 37), v = J.score(s); if (s.reussi) r++; mx = Math.max(mx, v); so += v; } console.log('marteleur', k.padEnd(10), 'réussit le niveau 1 :', (100 * r / K).toFixed(1) + ' %, score moyen', Math.round(so / K) + ', maximum', mx); if (r / K > 0.2 || so / K > 1200) ko = 1; } process.exit(ko); }
  // Brevet : maladroit au premier niveau, moyen aux niveaux 3, 5 et 8.
  for (const k in PROFILS) if (!process.argv[5] || process.argv[5] === k) profil(k, PROFILS[k]);
}
module.exports = { partie, marteler, PROFILS, MARTEAUX, J };
