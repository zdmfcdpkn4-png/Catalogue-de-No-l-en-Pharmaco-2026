// Fluidité du tournoi des héros (borne « duel ») : de combien mains, pieds, tête et bassin bougent, et changent de vitesse, d'une image à l'autre (60 par seconde), par rapport au corps. Sans navigateur.
// Un pilote simple joue les dix niveaux avec les quatre héros. Une pose qui saute donne un grand changement de vitesse en une seule image ; un geste vif mais continu, non.
// node outils/arcade/duel-fluide.js [fichier du jeu]    (par défaut arcade/jeux/duel.js)   -> en unités du corps (un combattant en fait 140 de haut)
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {}; require(process.argv[2] ? require('path').resolve(process.argv[2]) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'duel.js'));
const D = PharmacoArcadeNiveaux.duel, J = D._coeur, B = D._corps, V = {}, S = {}, POINTS = ['a', 'b', 'pa', 'pb', 'tete', 'buste']; let images = 0;
for (let n = 0; n < 10; n++) for (let h = 0; h < 4; h++) {
  const s = J.creer(n, 0, h), AFF = {}, avant = {}, file = []; let vu = '', t = 0; const poser = (d, f) => file.push([s.t + d, f]);
  const pilote = () => {
    const A = s.a, cle = [s.manche, s.i, A.etat, A.suite.length, A.k, A.milieu, !!A.att].join('/'); for (let i = 0; i < file.length; i++) if (s.t >= file[i][0]) file.splice(i--, 1)[0][1](); if (s.phase !== 'duel' || cle === vu || A.att) return; vu = cle;
    if (A.etat === 'signe' && A.id === 'mur') poser(0.25, () => J.appui(s, 1)); else if (A.etat === 'etourdi') poser(0.2, () => J.appui(s, 0));
    else if (A.etat === 'signe' && A.id !== 'lance') { const q = s.adv.sig.h, d = s.adv.sig.T - 0.2; if (s.adv.sig.feinte) poser(0.5, () => J.appui(s, 0)); else poser(d, () => { if (q === 'haut' || q === 'bas') { J.croix(s, q === 'haut' ? 2 : 0); poser(q === 'haut' ? 0.3 : 0.1, () => J.croix(s, -1)); } else J.appui(s, q === 'onde' ? 3 : 2); }); }
    else if (A.etat === 'vole') poser(0.15, () => { J.appui(s, s.i % 2 ? 0 : 3); poser(0.06, () => J.lacher(s, 3)); });
    else if (A.etat === 'ouvert') { const c = A.k ? A.choix[0] : s.L.combos[s.fait % s.L.combos.length], g = J.lire[c.g[A.k]]; if (!g) return; const agir = () => { if (A.etat !== 'ouvert') return; if (!A.k && J.ecart(s) > J.portee(s, g.por) - 6) { J.croix(s, 1); return poser(0.05, agir); } J.croix(s, g.d === undefined ? -1 : g.d); poser(0.03, () => { J.appui(s, g.b); poser(g.tenu || g.b === 3 && s.fait % 2 ? 0.6 : 0.07, () => { J.lacher(s, g.b); J.croix(s, -1); }); }); }; poser(A.k ? 0.16 : 0.35, agir); }
  };
  while (!s.fini && s.t < 110) {
    for (let i = 0; i < 2 && !s.fini; i++) { pilote(); J.pas(s, 1 / 120); } s.evt.length = 0; t += 1 / 60; images++;
    for (const [c, f] of [['moi', s.moi], ['adv', s.adv]]) {
      if (!AFF[c] || AFF[c].de !== f.k) { AFF[c] = Object.assign(B.pose0(), { de: f.k }); avant[c] = null; } B.animer(f, AFF[c], 1 / 60, t, f.dir, false); const R = B.reperes(B.CORPS[f.k], AFF[c]), q = avant[c], ech = B.CORPS[f.k].ech, r = { R, v: {} };
      for (const p of POINTS) if (q) { const v = r.v[p] = [(R[p][0] - q.R[p][0]) / ech, (R[p][1] - q.R[p][1]) / ech]; (V[p] = V[p] || []).push(Math.hypot(...v)); if (q.v[p]) (S[p] = S[p] || []).push(Math.hypot(v[0] - q.v[p][0], v[1] - q.v[p][1])); } avant[c] = r;
    }
  }
}
const NOM = { a: 'main avant', b: 'main arrière', pa: 'pied avant', pb: 'pied arrière', tete: 'tête', buste: 'buste' }, q = (T, u) => T.sort((x, y) => x - y)[Math.floor(u * (T.length - 1))].toFixed(1).padStart(6); console.log(images + ' images simulées\npoint          déplacement par image : 99 %  max | changement de vitesse en une image : 99 %  99,9 %  max | images à plus de 12');
for (const p of POINTS) console.log(NOM[p].padEnd(14), q(V[p], 0.99).padStart(29), q(V[p], 1), '|', q(S[p], 0.99).padStart(41), q(S[p], 0.999), q(S[p], 1), '|', S[p].filter(v => v > 12).length);
