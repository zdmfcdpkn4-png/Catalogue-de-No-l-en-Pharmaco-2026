// Étalonnage du duel des mascottes (arcade/jeux/duel.js) par simulation, sans navigateur : des joueurs simulés enchaînent les duels jusqu'à leur
// première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/duel-etalon.js [parties par profil] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/duel-etalon.js triche [parties]     les marteleurs (un coup, au hasard, toutes cadences, en avançant ou non) au niveau 1
//         node outils/arcade/duel-etalon.js mascottes [parties]  réussite de chaque mascotte, joueur moyen
//         node outils/arcade/duel-etalon.js bloque [parties]     parties au hasard ou sans rien toucher sur 30 niveaux : tout doit finir, personne coincé
globalThis.PharmacoSocle = globalThis.PharmacoSocle || { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
require(process.env.DUEL || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'duel.js'));
const J = PharmacoArcadeNiveaux.duel._coeur, PAS = 1 / 60; let h = J.alea(977); const gauss = () => Math.sqrt(-2 * Math.log(1 - h())) * Math.cos(6.2832 * h());
// lit : part des attaques lues et contrées par le bon geste ; reac, sd : réaction (s) ; ini : attente entre deux attaques à soi ; varie : change de coup ;
// attend : part des moments où il laisse venir plutôt que d'attaquer un adversaire en garde ; dist : erreur d'appréciation de la distance ; punit : profite d'une ouverture ; juste : part des reculs faits au bon moment (parade parfaite plutôt que simple garde).
const PROFILS = {
  adroit: { lit: 0.86, reac: 0.27, sd: 0.05, ini: 0.42, varie: 0.9, dist: 9, punit: 0.95, juste: 0.78, spe: 0.9, attend: 0.8 },
  moyen: { lit: 0.62, reac: 0.34, sd: 0.08, ini: 0.7, varie: 0.65, dist: 16, punit: 0.75, juste: 0.42, spe: 0.7, attend: 0.6 },
  maladroit: { lit: 0.34, reac: 0.45, sd: 0.13, ini: 1.0, varie: 0.4, dist: 26, punit: 0.45, juste: 0.2, spe: 0.4, attend: 0.4 },
};
function partie(p, n, f, perso, graine) {
  const s = J.creer(n, graine || 1 + Math.floor(h() * 1e9), perso), q = Object.assign({}, p, { lit: Math.min(0.95, p.lit / f), reac: p.reac * f, ini: p.ini * f }); let vu = null, geste = null, prochain = 0.3, tient = 0, fin = 0, suite = 0, vuP = null;
  while (!s.fini && s.t < 400) {
    const m = s.moi, b = s.adv, vers = Math.sign(b.x - m.x) || 1, d = Math.abs(b.x - m.x) - m.r - b.r, t = s.t;
    if (s.phase === 'duel') {
      if (!s.touche) J.bouger(s, vers);
      // Une attaque annoncée : lue ou non, une seule fois.
      if (b.e === 'signe' && vu !== b.sig) { vu = b.sig; const T = b.sig.T, r = Math.max(0.16, q.reac + gauss() * q.sd); if (h() < q.lit && r < T + 0.1) { const id = b.sig.id, gh = b.sig.h; if (id === 'lance' && gh === 'haut') geste = null; else geste = { q: gh === 'bas' ? 'saut' : gh === 'haut' ? (h() < 0.35 ? 'coupe' : 'bas') : 'recul', t: gh === 'mi' ? t + (h() < q.juste ? Math.max(r, T - 0.1 + gauss() * 0.05) : r) : gh === 'bas' ? t + Math.max(r, T - 0.05 + gauss() * q.sd * 0.7) : t + r, d: gh === 'haut' ? T - r + 0.3 : 0.4 }; if (tient) { J.annuler(s); tient = 0; } } }
      const pr = s.proj.find(x => x.de === b); if (pr && vuP !== pr && Math.abs(pr.x - m.x) < 95) { vuP = pr; if (h() < q.lit) geste = { q: pr.h === 'bas' ? 'saut' : h() < 0.5 ? 'tape' : 'bas', t: t + Math.max(0, (Math.abs(pr.x - m.x) - 60) / Math.abs(pr.vx) + gauss() * q.sd * 0.5), d: 0.7 }; }
      if (geste && t >= geste.t) { const g = geste; geste = null; J.bouger(s, 0); J.baisser(s, false); if (g.q === 'recul') { J.bouger(s, -vers); fin = t + g.d; suite = 1; } else if (g.q === 'bas') { J.baisser(s, true); fin = t + g.d; suite = 2; } else if (g.q === 'saut') { J.sauter(s, h() < 0.5 ? 0 : vers); fin = t + 0.5; } else { J.rapide(s); fin = t + 0.15; } prochain = Math.max(prochain, fin + 0.05); }
      else if (fin && t >= fin) { J.bouger(s, 0); J.baisser(s, false); if (suite === 2 && h() < q.punit && d < 60) J.balayer(s); fin = 0; suite = 0; if (h() < q.punit) prochain = t + 0.05; }
      if ((b.e === 'sonne' || b.e === 'ouvert' || m.contre > 0.2) && prochain > t + 0.1 && !fin && h() < q.punit * 0.2) prochain = t + 0.05 + 0.1 * h();
      if (tient) { if (t >= tient) { J.lacher(s); tient = 0; prochain = t + q.ini * (0.5 + h()); } }
      else if (!fin && !geste && t >= prochain) {
        const but = 34 * s.P.por, ouvert = b.e === 'sonne' || b.e === 'ouvert';
        if (m.e === 'saut') { if (d < 40) { J.rapide(s); prochain = t + 0.3; } }
        else if (d + gauss() * q.dist * 0.12 > but + 6 + q.dist * 0.15) J.bouger(s, vers);
        else if (!ouvert && b.e === 'libre' && m.elan < 100 && h() < q.attend) { J.bouger(s, 0); prochain = t + 0.25; }
        else {
          J.bouger(s, 0); const der = s.hist[s.hist.length - 1]; let c = h() < 0.62 ? 'rapide' : h() < 0.5 ? 'fort' : 'bas'; if (h() < q.varie && c === der) c = c === 'rapide' ? (h() < 0.5 ? 'fort' : 'bas') : 'rapide'; if (m.elan >= 100 && h() < q.spe) c = 'fort'; if (ouvert && b.e === 'ouvert') c = h() < 0.6 ? 'fort' : 'rapide';
          if (h() < 0.07 && !ouvert) { J.sauter(s, vers * 0.6); prochain = t + 0.33; } else if (c === 'fort') { J.tenir(s); tient = t + J.REG.charge + 0.04 + 0.1 * h() * f; } else { c === 'bas' ? J.balayer(s) : J.rapide(s); prochain = t + (h() < q.varie * 0.6 ? 0.3 : q.ini * (0.5 + h())); }
        }
      } else if (!fin && !geste && !tient && t < prochain && m.dx * vers > 0 && d < 30) J.bouger(s, 0);
    }
    J.pas(s, PAS / 2); J.pas(s, PAS / 2); s.evt.length = 0;
  }
  return s;
}
// Les marteleurs : aucun regard sur l'adversaire, seulement des gestes à cadence fixe ou au hasard.
function marteleur(n, genre, per, avance) {
  const s = J.creer(n, 1 + Math.floor(h() * 1e9), Math.floor(h() * 4)); let t = 0.2, tient = 0, k = 0;
  while (!s.fini && s.t < 400) {
    const m = s.moi, vers = Math.sign(s.adv.x - m.x) || 1; if (avance && !tient && m.dx !== vers) J.bouger(s, vers);
    if (tient && s.t >= tient) { J.lacher(s); tient = 0; }
    if (s.t >= t && !tient) { t = s.t + per * (genre === 'hasard' ? 0.4 + 1.2 * h() : 1); k++; const g = genre === 'hasard' ? ['rapide', 'fort', 'bas', 'saut', 'avant', 'arriere', 'baisse'][Math.floor(h() * 7)] : genre === 'alterne' ? ['rapide', 'bas'][k % 2] : genre === 'trio' ? ['rapide', 'bas', 'fort'][k % 3] : genre;
      if (g === 'rapide') { J.baisser(s, false); J.rapide(s); } else if (g === 'bas') { J.baisser(s, false); J.balayer(s); } else if (g === 'fort') { J.bouger(s, 0); J.tenir(s); tient = s.t + 0.34; t = Math.max(t, tient + 0.05); } else if (g === 'saut') J.sauter(s, vers); else if (g === 'saute') { J.sauter(s, vers); J.rapide(s); } else if (g === 'avant') J.bouger(s, vers); else if (g === 'arriere') J.bouger(s, -vers); else J.baisser(s, h() < 0.5); }
    J.pas(s, PAS / 2); J.pas(s, PAS / 2); s.evt.length = 0;
  }
  return s;
}
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle le jeu, sel le joueur simulé.
const PROFILS_E = Object.assign({ expert: { lit: 0.93, reac: 0.235, sd: 0.038, ini: 0.34, varie: 0.95, dist: 6, punit: 0.98, juste: 0.87, spe: 0.95, attend: 0.86 } }, PROFILS);
module.exports = { J, PROFILS, partie, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, forme) { h = J.alea(sel); const s = partie(p, n, forme || Math.max(0.65, 1 + gauss() * 0.16), sel % 4, graine); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const mode = process.argv[2], med = (L, u) => { L.sort((a, b) => a - b); return L.length ? Math.round(L[Math.floor(u * (L.length - 1))]) : '-'; };
if (mode === 'triche') {
  const K = +(process.argv[3] || 30); let tot = 0, bat = 0, haut = 0, dep = 0, pire = [0, '']; for (const genre of ['rapide', 'bas', 'fort', 'saute', 'alterne', 'trio', 'hasard']) for (const avance of [true, false]) { let l = ''; for (const per of [0.08, 0.14, 0.2, 0.3, 0.45, 0.65, 0.9, 1.3]) { let g = 0, top = 0; for (let i = 0; i < K; i++) { const s = marteleur(0, genre, per, avance), v = J.score(s); tot++; bat += s.reussi; g += s.reussi; top = Math.max(top, v); if (v > 1200) dep++; haut = Math.max(haut, v); } l += `${per}: ${Math.round(100 * g / K)}% ${top}`.padEnd(17); if (g / K > pire[0]) pire = [g / K, genre + ' ' + per + (avance ? ' en avançant' : '')]; } console.log(genre.padEnd(8), avance ? 'avance' : 'sur place', l); }
  console.log('marteleurs au niveau 1 :', tot, 'parties, réussies', (100 * bat / tot).toFixed(1) + ' %, pire', pire[1], Math.round(100 * pire[0]) + ' %, meilleur score', haut, ', au-dessus de 1200 :', (100 * dep / tot).toFixed(1) + ' %');
} else if (mode === 'mascottes') {
  const K = +(process.argv[3] || 150); J.PERSOS.forEach((P, i) => { let l = ''; for (const n of [0, 2, 4, 6, 8, 9]) { let g = 0, sc = []; for (let k = 0; k < K; k++) { const s = partie(PROFILS.moyen, n, Math.max(0.7, 1 + gauss() * 0.15), i); g += s.reussi; if (s.reussi) sc.push(J.score(s) / s.L.coef); } l += `${n + 1}: ${Math.round(100 * g / K)}% ${med(sc, 0.5)}`.padEnd(15); } console.log(P.nom.padEnd(10), l); });
} else if (mode === 'bloque') {
  const K = +(process.argv[3] || 20); let ko = 0, tot = 0, duree = 0, coin = 0, sans = 0;
  for (let n = 0; n < 30; n++) for (let i = 0; i < K; i++) { const s = J.creer(n, 1 + i * 71 + n * 13, i % 4), passif = i % 5 === 0, fuit = i % 5 === 1; let c = 0, av = -1; while (!s.fini && s.t < 400) { const m = s.moi, b = s.adv; if (fuit) J.bouger(s, -(Math.sign(b.x - m.x) || 1)); else if (!passif && h() < 0.08) [() => J.rapide(s), () => J.balayer(s), () => J.tenir(s), () => J.lacher(s), () => J.sauter(s, h() * 2 - 1), () => J.bouger(s, Math.floor(h() * 3) - 1), () => J.baisser(s, h() < 0.5), () => J.annuler(s)][Math.floor(h() * 8)](); J.pas(s, PAS / 2); J.pas(s, PAS / 2); for (const e of s.evt) if (e.e === 'fini') av++; s.evt.length = 0;
      if (![m.x, m.y, b.x, b.y, m.sou, b.sou].every(isFinite) || Math.abs(m.x) > J.REG.bord + 0.01 || Math.abs(b.x) > J.REG.bord + 0.01) ko++; if (!fuit && s.phase === 'duel' && Math.abs(m.x) > J.REG.bord - 6 && J.pres(m, b) < 12) c += PAS; else c = 0; coin = Math.max(coin, c); } tot++; duree = Math.max(duree, s.t); if (!s.fini) { ko++; sans++; } const v = J.score(s); if (v % 10 || v > 3000 * s.L.coef || s.reussi && v < 1000 * s.L.coef) ko++; if (passif && s.reussi) { ko++; console.log('passif réussi au niveau', n + 1); } }
  console.log(tot + ' parties, ' + ko + ' anomalies, ' + sans + ' sans fin ; plus longue partie ' + Math.round(duree) + ' s ; plus long séjour collé dans un coin ' + coin.toFixed(1) + ' s'); process.exit(ko ? 1 : 0);
} else {
  const K = +(mode || 200);
  for (const nom in PROFILS) {
    if (process.argv[3] && process.argv[3] !== nom) continue; const par = [], att = Array(24).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.65, 1 + gauss() * 0.16), perso = i % 4; for (let n = 0; n < 40; n++) { if (n < 24) att[n]++; const s = partie(PROFILS[nom], n, f, perso), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [], st: {} }; r.j++; r.t += s.t; temps += s.t + 6; pts += J.score(s); for (const k in s.st) r.st[k] = (r.st[k] || 0) + s.st[k]; if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.L.coef); } }
    console.log(nom.padEnd(10), 'duels gagnés :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.slice(0, 16).map(x => Math.round(100 * x / K)).join(' '));
    console.log('   réussite, durée, score médian/95e centile ramenés au niveau 1 :', par.slice(0, 14).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${med(r.sc, 0.5)}/${med(r.sc, 0.95)}`).join(' | '));
    if (process.env.VOIR) console.log('   ', par.slice(0, 10).map(r => Object.entries(r.st).map(([k, v]) => k.slice(0, 4) + ' ' + (v / r.j).toFixed(1)).join(' ')).join('\n    '));
  }
}
