// Étalonnage du labyrinthe de la salle d'arcade, sans navigateur : contrôle des plans (largeurs, tout relié pour le jeton,
// textes dans les longueurs du contrat), puis des joueurs simulés (adroit, moyen, maladroit, immobile) jouent des parties entières,
// salle après salle, comme dans la salle d'arcade. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/labyrinthe-etalon.js [parties par profil] ['{"allure":4.8}' | maladroit | moyen | adroit | expert | montee [niveau]]
const J = require(require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'labyrinthe.js')), RA = J.RA;
const DIRECT = require.main === module, K = +(process.argv[2] || 200);
if (DIRECT) for (const [k, v] of Object.entries(JSON.parse((process.argv[3] || '')[0] === '{' ? process.argv[3] : '{}'))) RA[k] = v;

// Les plans et les textes.
if (DIRECT) (() => {
  let ko = 0; const dire = m => { ko++; console.log('PLAN INCORRECT :', m); };
  for (const [nom, P] of Object.entries(J.PLANS)) { const NC = P.e[0][0].length; P.e.forEach((rs, e) => { if (rs.length !== P.e[0].length) dire(nom + ' : étages de hauteurs différentes'); rs.forEach((r, i) => { if (r.length !== NC) dire(nom + ' étage ' + e + ' rangée ' + i + ' : largeur ' + r.length); }); }); if (NC > 15 || P.e[0].length > 18) dire(nom + ' : plus grand que 15 x 18'); }
  for (let n = 0; n < 40; n++) {
    const s = J.creer(n, 3), D = s.D; s.badge = true;
    const vu = new Uint8Array(s.NT), f = [J.ind(s, s.j)]; vu[f[0]] = 1;
    for (let q = 0; q < f.length; q++) for (let d = 0; d < 4; d++) { const x = f[q] + s.off[d]; if (x < 0 || x >= s.NT || !J.pOuvert(s, x)) continue; for (const y of [x, s.tp[x]]) if (y >= 0 && !vu[y]) { vu[y] = 1; f.push(y); } }
    let iso = 0; for (let i = 0; i < s.NT; i++) if (s.grille[i] && !vu[i]) iso++;
    for (const q of D.suite || []) for (const x of q.pts) { const k = J.caseDe(s, x); if (!vu[k] || k === J.ind(s, s.j)) dire('niveau ' + (n + 1) + ', suite ' + q.k + ' : case ' + x); }
    for (const x of D.courant || []) if (!vu[J.caseDe(s, x)]) dire('niveau ' + (n + 1) + ' : disjoncteur ' + x);
    if (iso) dire('niveau ' + (n + 1) + ' : ' + iso + ' cases hors d\'atteinte');
    if (!s.germes.length || s.germes.some(g => !g.o)) dire('niveau ' + (n + 1) + ' : germe sans bouche d\'aération');
    if (D.titre.length > 34 || D.objectif.length > 60 || (D.nouveau || '').length > 60) dire('niveau ' + (n + 1) + ' : texte trop long');
    if (n < 10) console.log(('niveau ' + (n + 1)).padEnd(10), D.titre.padEnd(26), s.total + ' étiquettes,', s.etapes + ' étapes de plus,', D.duree + ' s, germes', s.germes.map(g => J.TYPES[g.type].nom).join(' + ') + ', allure ' + D.vg);
  }
  if (ko) process.exit(1);
})();

// Un joueur simulé. Tous les « reaction » secondes environ, il choisit sa direction : vers l'étiquette (ou le badge) la plus proche,
// en contournant les cases à moins de « vue » cases d'un germe ; sans issue sûre, il fuit. Avec une probabilité « erreur »,
// il part au hasard. Dans le noir, il voit une case moins loin. « chasse » : il fonce sur un germe figé assez proche.
function decider(s, p, alea) {
  const j = s.j, enRoute = j.d >= 0 && j.p > 0; let k0 = J.ind(s, j) + (enRoute ? s.off[j.d] : 0);
  const kDevant = k0, ph = s.phase >= 0 && s.D.suite[s.phase], chasse = ph && ph.k === 'elim' ? Math.max(p.chasse || 0, 6) : p.chasse;   // quand il faut éliminer, chacun fonce sur un germe figé
  if (enRoute && s.tp[k0] >= 0) k0 = s.tp[k0];
  const ouv = [0, 1, 2, 3].filter(d => J.pOuvert(s, k0 + s.off[d]));
  if (!ouv.length) return -1;
  if (alea() < p.erreur) return ouv[Math.floor(alea() * ouv.length)];
  const e0 = Math.floor(k0 / s.NK), vue = Math.max(1, p.vue - (s.D.noir ? 1 : 0)), danger = new Int16Array(s.NT).fill(999);
  for (const g of s.germes) {
    if (g.e !== e0 || g.attente > 0.5) continue;
    const dg = J.dist(s, J.ind(s, g));
    if (g.fige > 0.8) { if (chasse && dg[k0] <= Math.min(chasse, (g.fige - 0.4) * RA.allure)) for (const d of ouv) if (dg[k0 + s.off[d]] < dg[k0]) return d; continue; }
    if (g.fige > 0.3) continue;
    const portee = g.type === 3 && g.mode === 1 ? 2 : 0;                   // un sporulé lancé : on s'en tient plus loin
    for (let i = 0; i < dg.length; i++) if (dg[i] - portee < danger[i]) danger[i] = dg[i] - portee;
  }
  if (enRoute && danger[k0] <= Math.min(vue, 2) && danger[J.ind(s, j)] > danger[k0]) return (j.d + 2) % 4;   // un germe droit devant : demi-tour
  if (enRoute && J.vise(s, kDevant) && danger[kDevant] > vue) return j.d;                             // l'étiquette est juste devant : on y va
  // « malin » : il garde la lingette et la lampe pour le moment où un germe est tout près.
  let malin = !!p.malin; const vu = new Int8Array(s.NT).fill(-1), f = []; vu[k0] = 9;
  const suite = (k, d0) => {
    for (let d = 0; d < 4; d++) {
      let n = k + s.off[d];
      if (n < 0 || n >= s.NT || !J.pOuvert(s, n) || danger[n] <= vue || malin && (s.objets[n] === 2 || s.objets[n] === 3) && danger[n] > 6 && !(ph && ph.k === 'elim')) continue;
      const o = s.objets[n], bon = J.vise(s, n) || o === 4 || o === 5; if (s.tp[n] >= 0) n = s.tp[n];
      if (vu[n] >= 0) continue;
      vu[n] = d0 < 0 ? d : d0;
      if (bon || ((o === 2 || o === 3) && danger[malin ? n : k0] < (p.malin ? 7 : 8))) return vu[n];
      f.push(n);
    }
    return -1;
  };
  let r = suite(k0, -1);
  for (let q = 0; r < 0 && q < f.length; q++) r = suite(f[q], vu[f[q]]);
  if (r < 0 && malin) { malin = false; vu.fill(-1); vu[k0] = 9; f.length = 0; r = suite(k0, -1); for (let q = 0; r < 0 && q < f.length; q++) r = suite(f[q], vu[f[q]]); }
  if (r >= 0) return r;
  let m = -1, dir = ouv[0];
  for (const d of ouv) { const v = danger[k0 + s.off[d]]; if (v > m) { m = v; dir = d; } }
  return dir;
}
function salle(p, n, vies, graine, sel, fautes) {
  const s = J.creer(n, vies, graine), F = (fautes || []).slice(); let g = sel === undefined ? graine * 7 + 3 : Math.imul(sel, 1597334677) >>> 1, prochain = 0;
  const alea = () => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return g / 0x7fffffff; };
  while (!s.fini) {
    if (F.length && s.t >= F[0] && s.abri <= 0) { F.shift(); J.contaminer(s); if (s.fini) break; }
    if (p && s.t >= prochain) { prochain = s.t + p.reaction * (0.6 + 0.8 * alea()); s.j.veut = decider(s, p, alea); }
    J.pas(s, 1 / 60); s.evts.length = 0;
  }
  return s;
}
function profil(nom, p) {
  const atteint = Array(13).fill(0), reussi = Array(13).fill(0), duree = Array(13).fill(0), pts = Array(13).fill(0), fins = { temps: 0, tenues: 0 };
  const med = Array.from({ length: 13 }, () => [0, 0, 0]); let niveaux = 0, temps = 0, total = 0, mieux = 0, el = 0, pr = 0;
  for (let i = 0; i < K; i++) {
    let n = 0, vies = RA.vies, t = 0, sc = 0;
    for (; n < 40; n++) {
      const s = salle(p, n, vies, process.env.HASARD ? 5000 + i * 97 + n * 13 : 0, 5000 + i * 97 + n * 13), q = Math.min(J.score(s), 3000 * (1 + n / 2));
      t += s.t; sc += q; el += s.elimines; pr += s.prises;
      if (n < 13) { atteint[n]++; duree[n] += s.t; pts[n] += q / (1000 * (1 + n / 2)); if (s.reussi) { reussi[n]++; [1.875, 2.25, 2.45].forEach((v, i) => { med[n][i] += q / (1000 * (1 + n / 2)) >= v; }); } }
      if (!s.reussi) { fins[s.cause]++; break; }
      vies = J.tenues(s);
    }
    niveaux += n; temps += t; total += sc; if (sc > mieux) mieux = sc;
  }
  console.log('\n' + nom + ' : ' + (niveaux / K).toFixed(1) + ' salles réussies par partie, partie de ' + (temps / K / 60).toFixed(1) + ' min, score moyen ' + Math.round(total / K) + ' (meilleur ' + mieux + '), germes éliminés ' + (el / K).toFixed(1) + ', contaminations ' + (pr / K).toFixed(1) + ', fins : chrono ' + fins.temps + ', tenues ' + fins.tenues);
  console.log('  salle        ' + atteint.map((_, n) => String(n + 1).padStart(5)).join(''));
  console.log('  atteinte %   ' + atteint.map(a => String(Math.round(100 * a / K)).padStart(5)).join(''));
  console.log('  réussie %    ' + atteint.map((a, n) => (a ? String(Math.round(100 * reussi[n] / a)) : '-').padStart(5)).join(''));
  console.log('  durée s      ' + atteint.map((a, n) => (a ? String(Math.round(duree[n] / a)) : '-').padStart(5)).join(''));
  console.log('  score / base ' + atteint.map((a, n) => (a ? (pts[n] / a).toFixed(1) : '-').padStart(5)).join(''));
  console.log('  arg/or/plat ' + atteint.map((a, n) => (reussi[n] ? med[n].map(v => Math.round(100 * v / reussi[n])).join('/') : '-')).join(' '));
}
const PROFILS = { adroit: { reaction: 0.12, erreur: 0.02, vue: 3, chasse: 8 }, moyen: { reaction: 0.36, erreur: 0.14, vue: 2, chasse: 4 }, maladroit: { reaction: 0.6, erreur: 0.25, vue: 1 } };
const EXPERT = { reaction: 0.09, erreur: 0.008, vue: 3, chasse: 10, malin: 1 }, VIRTUOSE = { reaction: 0.07, erreur: 0, vue: 3, chasse: 14, malin: 1 };   // virtuose : va chercher les lingettes, sert à la commande « montee »
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle les germes, sel le joueur simulé ; pas de forme du jour ici.
module.exports = { J, salle, equite: { PROFILS: Object.assign({ expert: EXPERT, virtuose: VIRTUOSE }, PROFILS), jouer(p, n, graine, sel) { const s = salle(p, n, 0, graine, sel); return { score: J.score(s), reussi: s.reussi, t: s.t, s }; } } };
if (!DIRECT) return;
// La montée : ce que chaque salle demande et apporte. Pilote sans faute, puis avec une et deux contaminations provoquées ; médianes ramenées au niveau 1.
if (process.argv[3] === 'montee') {
  const NEUF = ['étiquettes, germe, lingette, flacons témoins', 'sas à badge, lampe UV', 'embusqué, germes à éliminer', 'flux d\'air, flacons dans l\'ordre', 'passe-plats, sporulé', 'noir, disjoncteurs', 'deux étages, biofilm', 'résistant, colis à rapporter', 'grande salle, colis après l\'ordre'], md = L => { const M = L.slice().sort((a, b) => a - b); return M.length ? M[M.length >> 1] : NaN; }, SEUL = +process.argv[4] || 0;
  for (let n = SEUL ? SEUL - 1 : 0; n < (SEUL || 12); n++) {
    const D = J.def(n), c = 1 + n / 2, R = [[], [], []], s0 = J.creer(n, 5); for (let i = 0; i < K; i++) for (const e of [0, 1, 2]) { const s = salle(VIRTUOSE, n, 5, 0, 300 + i * 31, [12, 28].slice(0, e)); if (s.reussi && s.prises === e) R[e].push([J.score(s) / c, s.t, s.elimines, s.serieMax]); }
    const Y = Array.from({ length: K }, (_, i) => salle(PROFILS.moyen, n, 5, 0, 900 + i * 17)).filter(s => s.reussi).map(s => s.t);
    const q = L => L.length ? Math.round(md(L.map(x => x[0]))) + ' (or ' + Math.round(100 * L.filter(x => x[0] >= 2250).length / L.length) + ' %, platine ' + Math.round(100 * L.filter(x => x[0] >= 2450).length / L.length) + ' %)' : '-';
    s0.t = D.tb[0]; s0.elimines = D.eli; s0.serieMax = D.ser; s0.pts = ['etiq', 'etape', 'elim', 'serie'].reduce((x, k) => x + Math.floor(J.BAR[k] * c / 10 + 1e-6) * 10, 0); s0.primes = J.primes(s0);   // toutes les qualités réunies
    console.log(`${n + 1} | ${D.titre} | ${s0.total} étiquettes et ${s0.etapes} étapes (${[s0.courant ? 'disjoncteurs' : '', ...(D.suite || []).map(x => x.k)].filter(Boolean).join(', ')}) | neuf : ${NEUF[n] || 'vitesse ' + D.vg.toFixed(1)} | germes ${D.germes.flat().length}, allure ${D.vg.toFixed(1)} | moyen ${Math.round(md(Y))} s | sans faute ${R[0].length}/${K}, ${Math.round(md(R[0].map(x => x[1])))} s, ${md(R[0].map(x => x[2]))} éliminés, série ${md(R[0].map(x => x[3]))} : ${q(R[0])} | une contamination ${q(R[1])} | deux ${q(R[2])} | toutes les qualités en ${D.tb[0]} s : ${Math.round(J.score(s0) / c)} | plus haut ${Math.round(Math.max(...R[0].map(x => x[0])))}`);
  }
  return;
}
console.log('\n' + K + ' parties par profil (simulations) :', JSON.stringify(RA));
const QUI = process.argv[3] && process.argv[3][0] !== '{' ? process.argv[3] : ''; if (QUI) return profil(QUI, Object.assign({ expert: EXPERT, immobile: null }, PROFILS)[QUI]);
profil('expert', EXPERT);
profil('adroit', PROFILS.adroit);
profil('moyen', PROFILS.moyen);     // à mi-chemin des deux autres
profil('maladroit', PROFILS.maladroit);
profil('immobile', null);
