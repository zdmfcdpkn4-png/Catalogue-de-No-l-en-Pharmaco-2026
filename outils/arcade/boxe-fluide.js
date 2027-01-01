// Fluidité de la boxe d'arcade, sans navigateur : un pilote joue six niveaux, on suit tête, bassin, épaules, mains et coudes des deux corps à 60 images par seconde.
// Usage : node outils/arcade/boxe-fluide.js   (BOXE=<autre fichier> pour comparer ; il doit exposer scene, animer, encaisser et squelette dans _coeur)
// Dit : délai entre l'appui et le départ du bras, puis l'arrivée du gant ; plus grand pas et plus grand à-coup d'une articulation d'une image à l'autre ; glissement d'un pied posé ; part des temps morts.
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {}; require(process.env.BOXE ? require('path').resolve(process.env.BOXE) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'boxe.js'));
const c = PharmacoArcadeNiveaux.boxe._coeur, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), sauts = [], coups = [], depart = [], arrivee = [], etats = {}; let sec = 0, glisse = 0;
for (const n of [0, 2, 4, 6, 8, 9]) {
  const s = c.creer(n, 0, {}), E = c.scene(s.L, { lum: 1 }); for (let i = 0; i < 40; i++) c.animer(s, E, 1 / 60); let vu = '', file = [], av = null, va = null, tap = null, T = 0, pieds = null;
  while (!s.fini && T < 400) {
    T += 1 / 60; sec += 1 / 60; const A = s.a, cle = [s.rep, s.i, A.etat, A.suite.length, A.k, A.milieu, A.rel].join('/'); etats[A.etat] = (etats[A.etat] || 0) + 1 / 60; for (let i = file.length - 1; i >= 0; i--) if (file[i][0] <= T) file.splice(i, 1)[0][1]();
    const appuyer = (g, d) => { if (g < 3 && A.etat === 'ouvert' && E.mS) tap = { t: T, g, p: [E.mS.mL, E.mS.mR] }; c.appui(s, g); file.push([T + d, () => c.lacher(s, g)]); };
    if (cle !== vu) {
      if (A.etat === 'gonfle' && A.ecole) { if (A.tw > 0.3) { vu = cle; appuyer(c.PARADE[A.att.q], 0.09); } } else if (A.etat === 'gonfle' && A.att.feinte) { if (A.te > 0.4) { vu = cle; appuyer(0, 0.08); } } else if (A.etat === 'gonfle') { if (A.te > A.att.tele - 0.2) { vu = cle; appuyer(c.PARADE[A.att.q], 0.11); } }
      else if (A.etat === 'relance') { if (A.te > c.REG.relance[A.rel] - 0.03) { vu = cle; appuyer(c.boutonRel(s), 0.06); } } else if (A.etat === 'ouvert' && (A.te > 0.3 || A.ecole && A.tw > 0.3) && !(A.k && s.t - A.tHit < 0.25)) { const g = c.lire[A.combo.g[A.k]]; vu = cle; appuyer(g.g, g.tenu ? 0.66 : 0.07); }
    }
    for (let i = 0; i < 2; i++) c.pas(s, 1 / 120); for (const [e, v] of s.evt.splice(0)) c.encaisser(E, e, v); c.animer(s, E, 1 / 60);
    const P = [E.mS, E.cS].flatMap(S => [S.tete, S.bas, S.eL, S.eR, S.mL, S.mR, S.cL, S.cR]), F = [E.moi, E.adv].flatMap(k => k.pas.map(f => [f.u >= 1, f.x]));
    if (av) { const v = P.map((p, i) => p.map((x, j) => x - av[i][j])); sauts.push(Math.max(...v.map(q => Math.hypot(...q)))); if (va) coups.push(Math.max(...v.map((q, i) => dist(q, va[i])))); va = v; } av = P; if (pieds) F.forEach((f, i) => { if (f[0] && pieds[i][0]) glisse = Math.max(glisse, Math.abs(f[1] - pieds[i][1])); }); pieds = F;
    if (tap) { const M = [E.mS.mL, E.mS.mR]; if (!tap.b && Math.max(dist(M[0], tap.p[0]), dist(M[1], tap.p[1])) > 0.05) { tap.b = 1; depart.push(T - tap.t + 1 / 60); } if (Math.min(...M.map(m => Math.min(dist(m, E.cS.tete), dist(m, E.cS.mil)))) < 0.34) { arrivee.push([tap.g, T - tap.t + 1 / 60]); tap = null; } else if (T - tap.t > 0.4) tap = null; }
  }
}
const q = (L, p) => L.slice().sort((a, b) => a - b)[Math.floor((L.length - 1) * p)], ms = v => Math.round(1000 * v), mort = (etats.repos || 0) + (etats.recule || 0) + (etats.garde || 0);
console.log('départ du bras : médiane', ms(q(depart, 0.5)), 'ms, pire', ms(q(depart, 1)), 'ms (première image comprise)'); console.log('arrivée du gant, médiane :', [0, 1, 2].map(g => c.NOMS[g] + ' ' + ms(q(arrivee.filter(x => x[0] === g).map(x => x[1]), 0.5)) + ' ms').join(', '), '; pire', ms(q(arrivee.map(x => x[1]), 1)), 'ms');
console.log('pas d’une articulation par image : 99,5e centile', q(sauts, 0.995).toFixed(2), 'm, max', q(sauts, 1).toFixed(2), 'm'); console.log('à-coup (changement de pas d’une image à l’autre) : 99e centile', q(coups, 0.99).toFixed(2), 'm, max', q(coups, 1).toFixed(2), 'm'); console.log('glissement d’un pied posé :', (1000 * glisse).toFixed(1), 'mm'); console.log('temps morts (repos, recul, garde) :', mort.toFixed(0), 's sur', sec.toFixed(0), 's');
if (q(arrivee.map(x => x[1]), 0.5) > 0.1 || q(depart, 1) > 0.05 || glisse > 0.001) { console.log('KO'); process.exit(1); } console.log('OK');
