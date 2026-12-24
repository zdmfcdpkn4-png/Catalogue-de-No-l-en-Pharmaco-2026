// Étalonnage de l'attaque placée (arcade/jeux/handball.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à
// leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/handball-etalon.js [parties par profil] [niveau de départ] ['{"vd":[0.95,0.17,3.6]}'] [profil]   (réglages DUR à essayer ; un seul profil)
//         node outils/arcade/handball-etalon.js blocage [parties]     (longue simulation : aucune attaque sans fin, aucun ballon ni joueur coincé)
//         node outils/arcade/handball-etalon.js marteleur [parties]   (écran martelé : cadence fixe, au hasard, appuis tenus, clavier)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.HANDBALL || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'handball.js'));
const J = PharmacoArcadeNiveaux.handball._coeur, MODE = /^[a-z]/.test(process.argv[2] || '') ? process.argv[2] : '', K = +(MODE ? process.argv[3] : process.argv[2]) || 200, DEP = MODE ? 0 : +(process.argv[3] || 0);
if (!MODE) Object.assign(J.DUR, JSON.parse(process.argv[4] || '{}'));
let g = 7; const alea = () => { let t = g = g + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// Un joueur : reac (s) entre deux décisions ; lit : erreur sur la part de but ouverte ; seuil : ouverture à partir de laquelle il tire ; rate (s réelles) :
// écart au lâcher ; vise (m) : tremblement ; vue (0 à 1) : lit la garde du gardien et les trous, sinon tire où il peut ; appel : saisit les appels de
// balle ; risque (m) : distance d'un défenseur sous laquelle il renonce à une passe ; feinte, vrille : goût pour ces gestes.
function partie(p, n, graine, borneT) {
  const s = J.creer(n, graine), T = s.T; J.lancer(s); let quand = 0, por = -1, ph = '', but = null, lache = 0, max = 0, debut = 0, att = -1, maj = 0;
  while (!s.fini && s.tr < (borneT || 900)) {
    if (s.att !== att) { max = Math.max(max, s.tr - debut); debut = s.tr; att = s.att; }
    if (s.ph !== ph || s.por !== por) { if (s.ph === 'jeu' && (ph !== 'jeu' || s.por !== por)) quand = s.tr + p.reac * (0.8 + 0.5 * alea()); if (s.ph === 'sept') quand = s.tr + 0.4 + p.reac; if (s.ph === 'saut' || s.ph === 'elan') { if (!but || ph !== 'elan') but = null; } ph = s.ph; por = s.por; }
    if (ph === 'jeu' && !s.vol && s.tr >= quand && J.main(s)) {
      quand = s.tr + 0.12 + 0.1 * alea(); const a = s.A[s.por], moi = J.trous(s, a).o + gauss() * p.lit, reste = T.passif - s.duree; let m = -9, qui = -1;
      s.A.forEach((c, i) => { if (i === s.por) return; const r = J.risque(s, i) + gauss() * 0.15; let v = J.trous(s, c).o + gauss() * p.lit * 1.3 + 0.25 * alea() * (1 - p.vue); if (r < p.risque) v -= 1.5; if (J.aile(c)) v -= 0.12; if (c.ap && alea() < p.appel) v += 0.25; if (v > m) { m = v; qui = i; } });
      if (moi > p.seuil || reste < 1.3 && moi > 0.1) { J.appuyer(s); but = null; }
      else if (alea() < p.feinte && s.garde > 0.3 && !s.D.some(d => d.berne)) { J.appuyer(s); J.pas(s, 0.12); J.lacher(s); quand = s.tr + 0.4; }
      else if (qui >= 0 && (m > moi + 0.05 || s.garde > 0.9)) { const c = s.A[qui]; if (c.ap && alea() < p.appel) { const w = c.ap.d - c.ap.t + gauss() * p.rate; if (w > 0) { J.pas(s, Math.min(w, 1)); } if (s.ph === 'jeu' && !s.vol) J.passer(s, qui); } else J.passer(s, qui); }
    } else if (ph === 'sept' && s.tr >= quand) { J.appuyer(s); but = null; }
    else if (ph === 'saut') {
      if (!but) {
        // Il choisit un point clair du but, loin du gardien, et l'instant du lâcher.
        const a = s.A[s.por], E = s.G.E, L = J.trous(s, a, s.elan.p).L; let m = -9, x = 0, y = 1; const vu = alea() < p.vue;
        for (let i = 0; i < 3 + p.vue * 20; i++) { const q = L.length ? L[Math.floor(alea() * L.length)] : [-1.3, 1.3], b = q[0] + 0.12 + alea() * Math.max(0.01, q[1] - q[0] - 0.24), h = 0.25 + alea() * 1.5; if (Math.abs(b) > 1.32) continue; const v = Math.abs(b - s.G.x) + (vu ? Math.abs(h - E.yc) * 0.8 : 0) - (Math.abs(b) > 1.2 ? 0.15 : 0); if (v > m) { m = v; x = b; y = h; } }
        if (vu && s.G.z > 1.4 && alea() < 0.85) y = 2.45; else if (vu && E.yc > 1.4 && alea() < 0.3) y = -0.4;
        const I = J.justes(s), vr = I.length > 1 && alea() < p.vrille ? 1 : 0; lache = I[vr][0] + gauss() * p.rate * J.REG.ral; but = { x, y, bx: gauss() * p.vise, by: gauss() * p.vise * 0.8, pied: vu && E.lit > 0.4 && alea() < 0.7, tard: y > 2.2 && alea() < p.vue }; maj = 0;
      }
      const d = lache - s.tp; if (d < 0.13 && !but.revu) { but.revu = 1; const gx = s.G.x + s.G.vx * 0.08; if (alea() < p.vue && !but.pied && (but.x - gx) * gx > 0 | Math.abs(but.x - gx) < 0.9) { const L = J.trous(s, s.A[s.por], s.elan.p).L; let m = 0; for (const q of L.length ? L : [[-1.3, 1.3]]) for (const b of [q[0] + 0.15, q[1] - 0.15]) if (Math.abs(b) < 1.34 && Math.abs(b - gx) > m) { m = Math.abs(b - gx); but.x = b; } } } const x = but.pied && d > 0.09 ? -but.x : but.x; if (s.tr > maj) { maj = s.tr + 0.016; const vx = x + but.bx, vy = (but.tard && d > 0.1 ? 1.2 : but.y) + but.by, k = 0.22; J.viser(s, s.mire.x + (vx - s.mire.x) * k, s.mire.y + (vy - s.mire.y) * k); }
      if (d <= 0) { J.lacher(s); but = null; }
    }
    J.pas(s, 1 / 120); if ([s.b.x, s.b.y, s.b.z, s.G.x].concat(...s.A.map(a => [a.x, a.z]), ...s.D.map(a => [a.x, a.z])).some(v => !Number.isFinite(v) || Math.abs(v) > 18)) throw Error('position folle, niveau ' + (n + 1) + ', phase ' + s.ph);
  }
  s.max = Math.max(max, s.tr - debut); if (!s.fini) throw Error('niveau sans fin : ' + (n + 1) + ', phase ' + s.ph); return s;
}
const PROFILS = {
  adroit: { reac: 0.26, lit: 0.08, seuil: 0.5, rate: 0.07, vise: 0.11, vue: 0.85, appel: 0.6, risque: 0.75, feinte: 0.12, vrille: 0.75 },
  moyen: { reac: 0.38, lit: 0.15, seuil: 0.45, rate: 0.11, vise: 0.18, vue: 0.55, appel: 0.3, risque: 0.6, feinte: 0.05, vrille: 0.4 },
  maladroit: { reac: 0.5, lit: 0.22, seuil: 0.4, rate: 0.17, vise: 0.26, vue: 0.25, appel: 0.1, risque: 0.45, feinte: 0.03, vrille: 0.15 },
};
// Les marteleurs : ils tapent sans regarder. tenu : durée d'un appui ; pause : entre deux ; ou : part des touches qui tombent sur un partenaire ; glisse : le doigt traîne.
const MARTEAUX = {
  rapide: { tenu: () => 0.05, pause: () => 0.09, ou: 0.5, glisse: 0 }, lent: { tenu: () => 0.08, pause: () => 0.32, ou: 0.5, glisse: 0 }, hasard: { tenu: () => 0.03 + alea() * 0.5, pause: () => 0.05 + alea() * 0.4, ou: 0.5, glisse: 1 },
  espace: { tenu: () => 0.05, pause: () => 0.07, ou: 0, glisse: 0 }, tenu: { tenu: () => 0.6 + alea() * 1.1, pause: () => 0.1 + alea() * 0.3, ou: 0, glisse: 0 }, traine: { tenu: () => 0.5 + alea() * 1.2, pause: () => 0.1 + alea() * 0.4, ou: 0.4, glisse: 1 }, metronome: { tenu: () => 1.28, pause: () => 0.3, ou: 0, glisse: 0 }, metrobis: { tenu: () => 1.28, pause: () => 0.3, ou: 0, glisse: 1 },
};
function marteler(m, n, graine) {
  const s = J.creer(n, graine); J.lancer(s); let bas = false, t = 0, v = [0, 1]; while (!s.fini && s.tr < 900) {
    if (s.tr >= t) { if (bas) { J.lacher(s); bas = false; t = s.tr + m.pause(); } else if (alea() < m.ou) { if (s.A.length) J.passer(s, Math.floor(alea() * s.A.length)); t = s.tr + m.tenu() * 0.2 + m.pause(); } else { J.appuyer(s); bas = true; v = [(alea() - 0.5) * 3.4, -0.4 + alea() * 3]; t = s.tr + m.tenu(); } }
    if (bas && m.glisse && s.ph === 'saut') J.viser(s, s.mire.x + (v[0] - s.mire.x) * 0.05, s.mire.y + (v[1] - s.mire.y) * 0.05); J.pas(s, 1 / 120);
  } if (!s.fini) throw Error('marteleur sans fin'); return s;
}
function profil(nom, p) {
  let niv = 0, temps = 0, pts = 0; const parNiv = [], att = Array(24).fill(0);
  for (let i = 0; i < K; i++) for (let n = DEP; n < DEP + 20; n++) {
    const s = partie(p, n, 5000 + i * 131 + n * 7), S = J.score(s); att[Math.min(23, n)]++; temps += s.tr; pts += S; const q = parNiv[n] = parNiv[n] || { j: 0, g: 0, t: 0, sc: [], b: 0, r: {} }; q.j++; q.t += s.tr; q.b += s.buts; q.a = (q.a || 0) + s.faits.length;
    for (const k in s.fins || {}) q.r[k] = (q.r[k] || 0) + s.fins[k]; if (!s.reussi) break; q.g++; q.sc.push(S / (1 + n / 2)); niv++;
  }
  console.log(nom.padEnd(10), 'niveaux réussis', (niv / K).toFixed(1), '| partie', Math.round(temps / K) + ' s', '| score', Math.round(pts / K), '| atteint le niveau 3 :', Math.round(100 * att[2] / K) + ' %, le 5 :', Math.round(100 * att[4] / K) + ' %, le 8 :', Math.round(100 * att[7] / K) + ' %, le 12 :', Math.round(100 * att[11] / K) + ' %');
  console.log('   ' + parNiv.slice(DEP, DEP + 14).map((q, i) => { if (!q) return ''; const o = q.sc.sort((a, b) => a - b), d = u => o.length ? Math.round(o[Math.floor((o.length - 1) * u)] / 10) * 10 : '-'; return `${DEP + i + 1}: ${Math.round(100 * q.g / q.j)}% ${Math.round(q.t / q.j)}s b${(q.b / q.j).toFixed(1)}/${(q.a / q.j).toFixed(1)} [${d(0.1)} ${d(0.5)} ${d(0.9)}]`; }).join('\n   ')); return parNiv;
}
if (require.main === module) {
  if (MODE === 'blocage') { let m = 0, tot = 0, na = 0; for (const k in PROFILS) for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = partie(PROFILS[k], n, 90000 + i * 17 + n); m = Math.max(m, s.max); tot += s.tr; na += s.faits.length; } const abs = { reac: 1e9, lit: 0, seuil: 9, rate: 0, vise: 0, vue: 0, appel: 0, risque: 0, feinte: 0, vrille: 0 }; for (let n = 0; n < 30; n++) { const s = partie(abs, n, n + 3); m = Math.max(m, s.max); if (s.reussi) throw Error('un absent réussit'); } console.log('blocage :', na, 'attaques jouées en', (tot / 3600).toFixed(1), 'h simulées, 30 niveaux, aucun niveau sans fin ; attaque la plus longue', m.toFixed(1) + ' s'); process.exit(m > 25 ? 1 : 0); }
  if (MODE === 'marteleur') { let ko = 0; for (const k in MARTEAUX) { let r = 0, mx = 0, so = 0; for (let i = 0; i < K; i++) { const s = marteler(MARTEAUX[k], 0, 300 + i * 37), v = J.score(s); if (s.reussi) r++; mx = Math.max(mx, v); so += v; } console.log('marteleur', k.padEnd(10), 'réussit le niveau 1 :', (100 * r / K).toFixed(1) + ' %, score moyen', Math.round(so / K) + ', maximum', mx); if (r / K > 0.2) ko = 1; } process.exit(ko); }
  // Brevet : maladroit au premier niveau, moyen aux niveaux 3, 5 et 8.
  for (const k in PROFILS) if (!process.argv[5] || process.argv[5] === k) profil(k, PROFILS[k]);
}
module.exports = { partie, marteler, PROFILS, MARTEAUX, J };
