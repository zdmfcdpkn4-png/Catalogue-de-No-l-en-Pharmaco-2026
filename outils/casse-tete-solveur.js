// Solveur du casse-tête sur plan (casse-tete.js) : preuve d'unicité et résolution par déduction pas à pas.
//   node outils/casse-tete-solveur.js            contrôle toutes les grilles du module
//   node outils/casse-tete-solveur.js --detail   avec le pas à pas de chaque déduction
// Pour chaque grille :
//   1. énumération exhaustive (retour arrière) de toutes les poses qui respectent les règles 1 à 3 : il doit y en avoir une seule ;
//   2. règle 4 sur cette pose : un seul suspect dans la pièce de la victime, le coupable ;
//   3. résolution sans essai au hasard, par niveaux de raisonnement, du plus simple au plus fin :
//      niveau 1 : indices sur un seul personnage, case pleine qui bloque sa ligne et sa colonne, personnage réduit à une case,
//                 ligne ou colonne que seul un personnage peut encore occuper ;
//      niveau 2 : indices entre deux personnages (au nord de, même pièce, en diagonale, seul dans sa pièce…) ;
//      niveau 3 : groupes enfermés (k personnages qui ne peuvent occuper que k lignes, ou k colonnes, les prennent toutes).
//   La règle 4 n'est pas utilisée pour déduire : la pose est unique sans elle.
const NOYAU = require('../casse-tete.js');

const SAUF = { seul: true };
const unaire = R => !R.q && !SAUF[R.t];
// Les règles à deux personnages ; « seul » devient « pas dans la même pièce » avec chacun des autres.
const binaires = (P) => {
  const l = [];
  NOYAU.regles(P).forEach(R => {
    if (R.t === 'seul') P.ids.forEach(id => { if (id !== R.p) l.push({ t: 'pasMeme', p: R.p, q: id, de: R }); });
    else if (R.q) l.push(Object.assign({ de: R }, R));
  });
  return l;
};

// Toutes les solutions (jusqu'à `limite`) par retour arrière.
function enumerer(g, limite = 1e9) {
  const P = NOYAU.preparer(g), n = P.n, sols = [];
  const cases = P.ids.map(id => {
    const l = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (P.libre[r][c]) {
      const pos = { [id]: [r, c] };
      if (NOYAU.regles(P).every(R => !(R.p === id && unaire(R)) || NOYAU.vraie(R, pos, P))) l.push([r, c]);
    }
    return l;
  });
  const ordre = P.ids.map((id, i) => i).sort((a, b) => cases[a].length - cases[b].length);
  const lig = new Array(n).fill(false), col = new Array(n).fill(false), pos = {}, toutes = NOYAU.regles(P);
  const pas = k => {
    if (sols.length >= limite) return;
    if (k === ordre.length) { sols.push(JSON.parse(JSON.stringify(pos))); return; }
    const i = ordre[k], id = P.ids[i];
    for (const [r, c] of cases[i]) {
      if (lig[r] || col[c]) continue;
      pos[id] = [r, c]; lig[r] = col[c] = true;
      if (toutes.every(R => NOYAU.vraie(R, pos, P) !== false)) pas(k + 1);
      delete pos[id]; lig[r] = col[c] = false;
    }
  };
  pas(0);
  return sols;
}

// Résolution par déduction. Rend { resolu, niveau, emplois: {1,2,3}, etapes, pos }.
function deduire(g, plafond = 3) {
  const P = NOYAU.preparer(g), n = P.n, ids = P.ids;
  const nom = id => g.persos.find(p => p.id === id).nom;
  const cand = {};
  ids.forEach(id => { cand[id] = new Set(); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (P.libre[r][c]) cand[id].add(r * n + c); });
  const etapes = [], emplois = { 1: 0, 2: 0, 3: 0 };
  let niveau = 0, contradiction = false;
  const rc = k => [Math.floor(k / n), k % n];
  const ote = (id, pred, pourquoi, niv) => {
    let x = 0;
    for (const k of [...cand[id]]) if (pred(k)) { cand[id].delete(k); x++; }
    if (x) { etapes.push('N' + niv + ' ' + nom(id) + ' : ' + x + ' case(s) écartée(s), ' + pourquoi); if (!cand[id].size) contradiction = true; }
    return x;
  };
  const bin = binaires(P);
  const N1 = () => {
    let x = 0;
    NOYAU.regles(P).forEach(R => { if (unaire(R)) x += ote(R.p, k => NOYAU.vraie(R, { [R.p]: rc(k) }, P) === false, 'indice ' + R.t, 1); });
    ids.forEach(id => {
      if (cand[id].size !== 1) return;
      const [r, c] = rc([...cand[id]][0]);
      ids.forEach(o => { if (o !== id) x += ote(o, k => { const [a, b] = rc(k); return a === r || b === c; }, nom(id) + ' bloque sa ligne et sa colonne', 1); });
    });
    for (let axe = 0; axe < 2; axe++) for (let v = 0; v < n; v++) {
      const ok = ids.filter(id => [...cand[id]].some(k => rc(k)[axe] === v));
      if (ok.length === 0) contradiction = true;
      if (ok.length === 1) x += ote(ok[0], k => rc(k)[axe] !== v, 'seul à pouvoir occuper la ' + (axe ? 'colonne ' : 'ligne ') + (v + 1), 1);
    }
    return x;
  };
  const N2 = () => {
    let x = 0;
    bin.forEach(R => {
      const soutien = (a, b, k, l) => { const [r, c] = rc(k), [s, d] = rc(l); return r !== s && c !== d && NOYAU.vraie(R, { [a]: rc(k), [b]: rc(l) }, P) !== false; };
      x += ote(R.p, k => ![...cand[R.q]].some(l => soutien(R.p, R.q, k, l)), 'indice ' + R.de.t + ' avec ' + nom(R.q), 2);
      x += ote(R.q, l => ![...cand[R.p]].some(k => soutien(R.p, R.q, k, l)), 'indice ' + R.de.t + ' avec ' + nom(R.p), 2);
    });
    return x;
  };
  const N3 = () => {
    let x = 0;
    for (let axe = 0; axe < 2; axe++) {
      const zone = id => new Set([...cand[id]].map(k => rc(k)[axe]));
      for (let m = 1; m < (1 << ids.length); m++) {
        const grp = ids.filter((id, i) => m & (1 << i));
        if (grp.length < 2 || grp.length >= ids.length) continue;
        const u = new Set(); grp.forEach(id => zone(id).forEach(v => u.add(v)));
        if (u.size < grp.length) contradiction = true;
        if (u.size !== grp.length) continue;
        ids.forEach(o => { if (!grp.includes(o)) x += ote(o, k => u.has(rc(k)[axe]), grp.map(nom).join(', ') + ' se partagent les ' + (axe ? 'colonnes ' : 'lignes ') + [...u].map(v => v + 1).join(', '), 3); });
      }
    }
    return x;
  };
  const NIV = [N1, N2, N3];
  for (;;) {
    if (contradiction) break;
    if (ids.every(id => cand[id].size === 1)) break;
    let fait = false;
    for (let i = 0; i < Math.min(plafond, 3); i++) {
      if (NIV[i]()) { emplois[i + 1]++; niveau = Math.max(niveau, i + 1); fait = true; break; }
    }
    if (!fait) break;
  }
  const resolu = !contradiction && ids.every(id => cand[id].size === 1);
  const pos = {}; if (resolu) ids.forEach(id => (pos[id] = rc([...cand[id]][0])));
  return { resolu, contradiction, niveau, emplois, etapes, pos, restants: ids.reduce((s, id) => s + cand[id].size, 0) };
}

function bilan(g) {
  const sols = enumerer(g, 50);
  const d = deduire(g);
  const P = NOYAU.preparer(g);
  const sol = sols[0];
  const coup = sols.length === 1 ? NOYAU.coupable(g, sol) : null;
  const memeQueDed = d.resolu && sols.length === 1 && P.ids.every(id => d.pos[id][0] === sol[id][0] && d.pos[id][1] === sol[id][1]);
  return { solutions: sols.length, coupable: coup, deduction: d, accord: memeQueDed, controle: sol ? NOYAU.controler(g, sol).ok : false };
}

module.exports = { enumerer, deduire, bilan };

if (require.main === module) {
  const detail = process.argv.includes('--detail');
  const grilles = (NOYAU.GRILLES || []).concat(NOYAU.RESERVE || []);
  let echecs = 0;
  const ok = (c, t) => { console.log((c ? 'OK   ' : 'ECHEC ') + t); if (!c) echecs++; };
  grilles.forEach(g => {
    const b = bilan(g), d = b.deduction;
    console.log('\n' + g.id + ' (' + g.n + ' x ' + g.n + ', ' + g.persos.length + ' personnages) : ' + g.titre);
    ok(b.solutions === 1, 'pose unique (' + b.solutions + ' solution' + (b.solutions > 1 ? 's' : '') + ' en énumération exhaustive)');
    ok(b.coupable !== null, 'règle 4 : un seul suspect avec la victime, coupable : ' + (b.coupable ? g.persos.find(p => p.id === b.coupable).nom : 'aucun ou plusieurs'));
    ok(b.controle, 'la pose unique passe le contrôle de la page (NOYAU.controler)');
    ok(d.resolu && b.accord, 'résolue par déduction pas à pas, sans essai, et identique à l\'énumération');
    ok(!g.niveau || d.niveau === g.niveau, 'niveau de raisonnement requis : ' + d.niveau + (g.niveau ? ' (attendu ' + g.niveau + ')' : '') + ', emplois ' + JSON.stringify(d.emplois) + ', ' + d.etapes.length + ' étapes');
    ok(g.persos.filter(p => p.role === 'suspect').every(p => (p.regles || []).length), 'chaque suspect a son indice');
    ok(!/[a-z]/.test(g.meubles.join('')), 'règle du 30 novembre : tout objet occupe sa case, un personnage est toujours sur une case libre');
    if (detail) d.etapes.forEach(e => console.log('     ' + e));
  });
  console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est bon.');
  process.exit(echecs ? 1 : 0);
}
