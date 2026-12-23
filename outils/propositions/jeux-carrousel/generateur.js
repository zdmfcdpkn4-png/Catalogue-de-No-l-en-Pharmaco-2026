/* Générateur de Pharmadoku : une grille neuve à chaque partie. Il reprend un plan existant (casse-tete.js), le tourne ou le retourne,
   tire une pose au hasard, puis cherche des témoignages vrais jusqu'à ce qu'une seule pose reste possible (énumération exhaustive),
   et contrôle qu'on la trouve par déduction. Même noyau que les grilles du concours. Variantes, règles et textes propres au site :
   decor (themes.js), forme (« creux » : contour irrégulier ; « rect » : plus de colonnes que de lignes), assis (sièges et tapis occupables), zones (cases condamnées), consignes (cases à pictogramme qui imposent une condition à qui
   s'y tient), anonymes (deux témoignages non signés : à qui est lequel ?), double (la même équipe, matin puis soir). */
(function (root) {
  const MEUBLES = { F: "d'un frigo", T: "d'une table", K: "de casiers", S: "d'un sapin", E: "d'une étagère", D: "d'un bureau", A: "d'une armoire", H: "d'une chaise", R: "d'un tapis", M: "d'un portant de surblouses", I: "d'un isolateur", V: "d'un poste de validation", O: "d'une hotte à flux laminaire", G: "d'un chariot", N: "d'une cheminée", J: "d'une pile de jeux", X: "de cartons de cadeaux", W: "d'un établi", Q: "d'un coffre à jouets", U: "d'un igloo", Y: "d'un traîneau", Z: "d'un bloc de glace", P: "d'un fauteuil", B: "d'un buffet", C: "d'une table de jeu", L: "d'un comptoir" };
  const POIDS = { piece: 2.2, pasPiece: .4, voisin: 3, sur: 4, consigne: 2.5, ligne: 1.5, colonne: 1.5, bord: .5, seul: 1.6, meme: 2, pasMeme: .5, nord: 1, sud: 1, ouest: 1, est: 1, diag: 2.5, mLigne: 3, mColonne: 3, mPiece: 2.5, aPiece: 1.5 };
  const SUR = { c: "sur une chaise", t: "sur un tapis" };
  // Les consignes : k, pictogramme ; la condition vaut pour quiconque se tient sur la case, victime comprise.
  const CONSIGNES = {
    silence: { nom: "Silence", regle: "qui s'y tient est seul dans sa pièce" },
    binome: { nom: "Double contrôle", regle: "qui s'y tient n'est pas seul dans sa pièce" },
    nord: { nom: "Flux descendant", regle: "qui s'y tient est plus au nord que la victime" },
  };
  // L'échelle : taille et variantes de chaque niveau, et temps accordé (s). Après le dernier, on reste au dernier.
  const ECHELLE = [
    { n: 6, s: 240 }, { n: 6, consignes: 1, s: 240 }, { n: 7, assis: 1, s: 300 }, { n: 7, forme: "creux", s: 300 }, { n: 7, anonymes: 1, s: 330 }, { n: 8, h: 6, forme: "rect", consignes: 1, s: 330 },
    { n: 8, s: 420 }, { n: 6, forme: "creux", double: 1, s: 420 }, { n: 8, forme: "creux", zones: 2, consignes: 2, s: 420 }, { n: 8, anonymes: 1, assis: 1, consignes: 1, s: 480 }, { n: 9, h: 7, forme: "rect", zones: 3, assis: 1, s: 480 }, { n: 9, forme: "creux", consignes: 2, s: 600 },
  ];
  function creer(NOYAU, GRILLES, THEMES) {
    const NOMS = {}; GRILLES.forEach(g => g.persos.forEach(p => { if (p.role === "suspect") NOMS[p.id] = p.nom; }));
    // Une des huit symétries du carré, appliquée au plan et aux meubles ensemble.
    const tourner = (L, k) => { let T = L.map(x => [...x]); if (k & 4) T = T.map(x => x.slice().reverse()); for (let i = 0; i < (k & 3); i++) T = T[0].map((_, c) => T.map(l => l[c]).reverse()); return T.map(l => l.join("")); };
    const UN = { piece: 1, pasPiece: 1, voisin: 1, sur: 1, consigne: 1, ligne: 1, colonne: 1, bord: 1, mLigne: 1, mColonne: 1, mPiece: 1, aPiece: 1 };
    const unaire = (P, R, r, c) => { const g = P.g, m = g.matin && g.matin[R.p]; switch (R.t) {
      case "consigne": return (g.cons[r + "," + c] || "") === R.v; case "mLigne": return r === m[0]; case "mColonne": return c === m[1]; case "mPiece": return P.piece[r][c] === P.piece[m[0]][m[1]]; case "aPiece": return P.piece[r][c] !== P.piece[m[0]][m[1]];
      default: return NOYAU.vraie(R, { [R.p]: [r, c] }, P); } };
    // Un plan neuf dans un décor : pièces découpées au hasard, deux d'entre elles réunies en équerre, puis le contour entaillé.
    function batir(opt, D, tirer, melanger, alea) {
      const n = opt.n, h = opt.h || n, vide = (r, c) => r >= h || trou.has(r + "," + c), trou = new Set();
      if (opt.forme === "creux") {
        const coins = melanger([[0, 0], [0, 1], [1, 0], [1, 1]]).slice(0, 2 + (alea() < .5)); coins.forEach(([b, d]) => { const a = 1 + Math.floor(alea() * (n > 6 ? 3 : 2)), l = a > 1 ? 1 + (alea() < .5) : 2 + (alea() < .4); for (let r = 0; r < a; r++) for (let c = 0; c < l; c++) trou.add((b ? n - 1 - r : r) + "," + (d ? n - 1 - c : c)); });
        if (n > 6 && alea() < .6) { const r = 2 + Math.floor(alea() * (n - 5)), c = 2 + Math.floor(alea() * (n - 5)); trou.add(r + "," + c); trou.add(r + "," + (c + 1)); } // une cour intérieure
      }
      let R = [[0, 0, h, n]]; const but = Math.min(8, Math.round(h * n / 8.5) + 1);
      while (R.length < but) { R.sort((a, b) => b[2] * b[3] - a[2] * a[3]); const [r, c, a, l] = R[0]; if (Math.max(a, l) < 4) break; R.shift(); if (l > a || (l === a && alea() < .5)) { const k = 2 + Math.floor(alea() * (l - 3)); R.push([r, c, a, k], [r, c + k, a, l - k]); } else { const k = 2 + Math.floor(alea() * (a - 3)); R.push([r, c, k, l], [r + k, c, a - k, l]); } }
      const G = Array.from({ length: n }, () => Array(n).fill(-1)); R.forEach(([r, c, a, l], i) => { for (let y = r; y < r + a; y++) for (let x = c; x < c + l; x++) G[y][x] = i; });
      const paires = []; for (let r = 0; r < h; r++) for (let c = 0; c < n; c++) for (const [a, b] of [[r + 1, c], [r, c + 1]]) if (a < h && b < n && G[a][b] !== G[r][c]) paires.push([G[r][c], G[a][b]]);
      if (R.length > 4) { const [a, b] = tirer(paires); G.forEach(l => l.forEach((x, c) => { if (x === b) l[c] = a; })); }
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (vide(r, c)) G[r][c] = -1;
      // Chaque pièce d'un seul tenant, trois cases au moins ; les miettes rejoignent une voisine.
      const morceaux = () => { const vu = new Set(), L = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { if (G[r][c] < 0 || vu.has(r * n + c)) continue; const m = [[r, c]]; vu.add(r * n + c); for (let k = 0; k < m.length; k++) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const y = m[k][0] + a, x = m[k][1] + b; if (y >= 0 && x >= 0 && y < n && x < n && G[y][x] === G[r][c] && !vu.has(y * n + x)) { vu.add(y * n + x); m.push([y, x]); } } L.push(m); } return L; };
      let L = morceaux(); for (let t = 0; t < 12 && L.some(m => m.length < 3); t++) { const m = L.find(x => x.length < 3), id = G[m[0][0]][m[0][1]], v = []; m.forEach(([r, c]) => [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b]) => { const y = r + a, x = c + b; if (y >= 0 && x >= 0 && y < n && x < n && G[y][x] >= 0 && !m.some(q => q[0] === y && q[1] === x)) v.push(G[y][x]); })); if (!v.length) return null; const z = tirer(v); m.forEach(([r, c]) => (G[r][c] = z)); L = morceaux(); }
      if (L.length < 4 || L.length > 8 || L.some(m => m.length < 3)) return null;
      const large = m => { const [r, c] = m[0]; let l = 1; while (G[r][c + l] === G[r][c]) l++; return l; }; // les noms courts aux pièces étroites
      const noms = melanger(D.pieces).slice(0, L.length).sort((a, b) => a.length - b.length), pieces = {}, cle = "ABCDEFGH"; L.map(m => [large(m), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]).forEach((m, i) => { pieces[cle[i]] = noms[i]; m.forEach(([r, c]) => (G[r][c] = cle[i])); });
      const plan = G.map(l => l.map(x => (x === -1 ? "_" : x)).join("")), meub = G.map(l => l.map(x => (x === -1 ? "Ø" : "."))), noms1 = new Set(L.map(m => m[0].join()));
      const dispo = melanger(L.flat()).filter(q => !noms1.has(q.join())); dispo.slice(0, Math.round((opt.forme === "rect" ? .2 : .22) * L.flat().length)).forEach(([r, c], i) => (meub[r][c] = i % 5 === 4 ? (i % 2 ? "c" : "t") : THEMES.LETTRES[i % 6]));
      if (!opt.assis) meub.forEach(l => l.forEach((m, c) => { if (m === "c" || m === "t") l[c] = THEMES.LETTRES[c % 6]; }));
      return { n, h, plan, meubles: meub.map(l => l.join("")), pieces };
    }
    // Tables de compatibilité entre deux cases, une par relation, calculées une fois par plan.
    const relation = (P, t) => { const T = (P.T = P.T || {}); if (T[t]) return T[t]; const n = P.n, q = n * n, M = new Uint8Array(q * q); for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) { const r = a / n | 0, c = a % n, s = b / n | 0, d = b % n; if (r === s || c === d) continue; const m = P.piece[r][c] === P.piece[s][d]; M[a * q + b] = t === "libre" ? 1 : t === "nord" ? r < s : t === "sud" ? r > s : t === "ouest" ? c < d : t === "est" ? c > d : t === "diag" ? Math.abs(r - s) === 1 && Math.abs(c - d) === 1 : t === "meme" ? m : !m; } return (T[t] = M); };
    // Domaines de départ et liens entre personnages, consignes comprises.
    function poserRegles(P, regs) {
      const n = P.n, q = n * n, ids = P.ids, I = {}; ids.forEach((id, i) => (I[id] = i)); const R = regs.flat(), cons = [];
      for (let k = 0; k < q; k++) cons.push(P.g.cons[(k / n | 0) + "," + k % n] || "");
      const v = I[P.victime], D = ids.map((id, i) => { const u = R.filter(x => x.p === id && UN[x.t]), l = []; for (let k = 0; k < q; k++) { const r = k / n | 0, c = k % n; if (P.libre[r][c] && !(cons[k] === "nord" && i === v) && u.every(x => unaire(P, x, r, c))) l.push(k); } return l; });
      const B = []; for (const x of R) { if (x.t === "seul") ids.forEach((o, j) => { if (o !== x.p) B.push([I[x.p], j, relation(P, "pasMeme")]); }); else if (x.q) B.push([I[x.p], I[x.q], relation(P, x.t)]); }
      const L = ids.map(() => []); B.forEach(([a, b, M]) => { L[a].push([b, M, 0]); L[b].push([a, M, 1]); });
      return { n, q, ids, v, D, L, cons, lib: relation(P, "libre"), pas: relation(P, "pasMeme"), nord: relation(P, "nord"), meme: relation(P, "meme") };
    }
    // Deux occupants a (case x) et b (case y) sont-ils compatibles avec les consignes de leurs cases ?
    const consOk = (S, a, x, b, y) => !(S.cons[x] === "silence" || S.cons[y] === "silence") || S.pas[x * S.q + y];
    // Compte les poses possibles jusqu'à `limite` : le personnage le plus contraint d'abord.
    function compter(P, regs, limite, sols, budget) {
      const S = poserRegles(P, regs), m = S.ids.length, pos = Array(m).fill(-1); let nb = 0, visites = 0; const max = budget || 60000;
      const pas = (k, D) => { if (nb >= limite || visites > max) return; if (k === m) { for (let i = 0; i < m; i++) if (S.cons[pos[i]] === "binome" && !pos.some((y, j) => j !== i && S.meme[pos[i] * S.q + y])) return; nb++; if (sols) sols.push(Object.fromEntries(S.ids.map((id, i) => [id, [pos[i] / S.n | 0, pos[i] % S.n]]))); return; }
        let i = -1; for (let j = 0; j < m; j++) if (pos[j] < 0 && (i < 0 || D[j].length < D[i].length)) i = j;
        for (const x of D[i]) { visites++; pos[i] = x; const E = D.slice(); let vide = false; for (let j = 0; j < m && !vide; j++) { if (pos[j] >= 0) continue; let l = D[j].filter(y => S.lib[x * S.q + y] && consOk(S, i, x, j, y)); if (i === S.v) l = l.filter(y => S.cons[y] !== "nord" || S.nord[y * S.q + x]); if (j === S.v && S.cons[x] === "nord") l = l.filter(y => S.nord[x * S.q + y]); for (const [o, M, inv] of S.L[i]) if (o === j) l = l.filter(y => (inv ? M[y * S.q + x] : M[x * S.q + y])); E[j] = l; vide = !l.length; } if (!vide) pas(k + 1, E); pos[i] = -1; if (nb >= limite || visites > max) return; } };
      pas(0, S.D); return visites > max ? limite : nb;
    }
    // Résolution par déduction, sans jamais essayer au hasard : niveau 1, 2 ou 3 du solveur du dépôt ; 0 si elle n'aboutit pas.
    function deduire(P, regs) {
      const S = poserRegles(P, regs), { n, q } = S, m = S.ids.length, D = S.D.map(l => l.slice()); let max = 1, x;
      const garder = (i, f) => { const l = D[i].filter(f); if (l.length < D[i].length) { x = true; D[i] = l; } };
      const N = [() => { for (let i = 0; i < m; i++) if (D[i].length === 1) for (let j = 0; j < m; j++) if (j !== i) garder(j, y => S.lib[D[i][0] * q + y]); for (const f of [k => k / n | 0, k => k % n]) for (let v = 0; v < n; v++) { if (m < n) break; // plan rectangulaire : des colonnes restent vides
          const ok = []; for (let i = 0; i < m; i++) if (D[i].some(k => f(k) === v)) ok.push(i); if (ok.length === 1) garder(ok[0], k => f(k) === v); } },
        () => { for (let i = 0; i < m; i++) { for (const [j, M, inv] of S.L[i]) garder(i, a => D[j].some(b => (inv ? M[b * q + a] : M[a * q + b]))); garder(i, a => { for (let j = 0; j < m; j++) if (j !== i && !D[j].some(b => S.lib[a * q + b] && consOk(S, i, a, j, b))) return false; if (S.cons[a] === "nord") return D[S.v].some(b => S.nord[a * q + b]); if (S.cons[a] === "binome") return D.some((l, j) => j !== i && l.some(b => S.meme[a * q + b])); return i !== S.v || D.every((l, j) => j === i || l.some(b => S.lib[a * q + b] && (S.cons[b] !== "nord" || S.nord[b * q + a]))); }); } },
        () => { for (const f of [k => k / n | 0, k => k % n]) { const z = D.map(l => l.reduce((a, k) => a | 1 << f(k), 0)); for (let g = 1; g < 1 << m; g++) { let u = 0, t = 0; for (let i = 0; i < m; i++) if (g >> i & 1) { u |= z[i]; t++; } if (t < 2 || t >= m) continue; let b = 0; for (let v = u; v; v &= v - 1) b++; if (b === t) for (let i = 0; i < m; i++) if (!(g >> i & 1)) garder(i, k => !(u >> f(k) & 1)); } } }];
      for (;;) { if (D.some(l => !l.length)) return 0; if (D.every(l => l.length === 1)) return max; let f = false; for (let i = 0; i < 3 && !f; i++) { x = false; N[i](); if (x) { f = true; max = Math.max(max, i + 1); } } if (!f) return 0; }
    }
    const texte = (R, g) => { const v = g.persos.find(p => p.role === "victime").id, q = R.q === v ? "la victime" : "{" + R.q + "}"; switch (R.t) {
      case "piece": return "ici : " + g.pieces[R.v]; case "pasPiece": return "ailleurs qu'ici : " + g.pieces[R.v]; case "voisin": return "à côté " + ((g.noms || {})[R.m] || MEUBLES[R.m]); case "sur": return (g.noms || {})[R.m] || SUR[R.m]; case "consigne": return "sur une case « " + CONSIGNES[R.v].nom + " »";
      case "ligne": return R.v ? "sur la dernière ligne" : "sur la première ligne"; case "colonne": return R.v ? "sur la dernière colonne" : "sur la première colonne"; case "bord": return "au bord du plan";
      case "seul": return "sans personne d'autre dans la pièce"; case "meme": return "dans la même pièce que " + q; case "pasMeme": return "dans une autre pièce que " + q;
      case "nord": return "plus au nord que " + q; case "sud": return "plus au sud que " + q; case "ouest": return "plus à l'ouest que " + q; case "est": return "plus à l'est que " + q; case "diag": return "juste à côté de " + q + ", en diagonale";
      case "mLigne": return "sur la même ligne que ce matin"; case "mColonne": return "sur la même colonne que ce matin"; case "mPiece": return "dans la même pièce que ce matin"; default: return "dans une autre pièce que ce matin"; } };
    // « ici : » se lit mal après un autre fait : la pièce passe toujours en premier.
    const phrase = (l, g) => { const s = l.slice().sort((a, b) => (/iece$/.test(a.t) ? 0 : 1) - (/iece$/.test(b.t) ? 0 : 1)); return s.map(R => texte(R, g)).join(s.some(R => /^(piece|pasPiece)$/.test(R.t)) ? " ; " : ", et "); };

    // Une tentative : un plan, ou null. opt : une marche de l'échelle ; suite : { g, pos } du matin, pour le plan du soir.
    function essayer(opt, alea, suite) {
      const n = opt.n, tirer = l => l[Math.floor(alea() * l.length)], melanger = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
      let g; if (suite) g = Object.assign({}, suite.g, { matin: suite.pos, cons: {} }); else {
        const D = opt.decor && THEMES.T[opt.decor], neuf = D && batir(opt, D, tirer, melanger, alea); if (D && !neuf) return null;
        const base = D ? Object.assign({ persos: THEMES.IDS.map((id, i) => ({ id, nom: D.equipe[i], role: "suspect" })) }, neuf) : tirer(GRILLES.filter(x => x.n === Math.min(8, n))), sy = D ? 0 : Math.floor(alea() * 8); let plan = tourner(base.plan, sy), meub = tourner(base.meubles, sy), persos = base.persos; const nbP = opt.h || n, noms = {};
        if (D) { persos = melanger(persos).slice(0, nbP - 1).concat({ id: "victime", nom: D.victime[0], role: "victime" }); D.meubles.forEach((m, i) => (noms[THEMES.LETTRES[i]] = m[1] + (/'$/.test(m[1]) ? "" : " ") + m[0])); D.sieges.forEach((m, i) => (noms["ct"[i]] = m[1] + " " + m[0])); }
        if (n === 9 && !D) { const i = 1 + Math.floor(alea() * 6), j = 1 + Math.floor(alea() * 6); plan = plan.map(l => l.slice(0, j + 1) + l[j] + l.slice(j + 1)); meub = meub.map(l => l.slice(0, j + 1) + "." + l.slice(j + 1)); plan.splice(i, 0, plan[i]); meub.splice(i, 0, ".".repeat(9)); const id = tirer(Object.keys(NOMS).filter(k => !persos.some(p => p.id === k))); persos = [{ id, nom: NOMS[id], role: "suspect" }].concat(persos); }
        const M = meub.map(l => [...l]), vides = () => { const l = []; M.forEach((x, r) => x.forEach((m, c) => { if (m === ".") l.push([r, c]); })); return melanger(l); };
        if (opt.assis && !D) { M.forEach(l => l.forEach((m, c) => { if (m === "H") l[c] = "c"; if (m === "R") l[c] = "t"; })); vides().slice(0, 3).forEach(([r, c], i) => (M[r][c] = i % 2 ? "t" : "c")); }
        const nom = new Set(); Object.keys(base.pieces).forEach(k => { const r = plan.findIndex(l => l.includes(k)), c = plan[r].indexOf(k); nom.add(r + "," + c).add(r + "," + (c + 1)); }); // cases où s'écrit le nom des pièces : jamais condamnées
        if (opt.zones) vides().filter(q => !nom.has(q.join())).slice(0, opt.zones).forEach(([r, c]) => (M[r][c] = "É"));
        const cons = {}; if (opt.consignes) { const K = melanger(Object.keys(CONSIGNES)).slice(0, opt.consignes); vides().slice(0, K.length * Math.ceil(n * .6)).forEach(([r, c], i) => (cons[r + "," + c] = K[i % K.length])); }
        g = { n, plan, meubles: M.map(l => l.join("")), pieces: base.pieces, h: opt.h || n, decor: opt.decor || "", noms, cons, titre: base.titre, persos: persos.map(p => ({ id: p.id, nom: p.nom, role: p.role, regles: [], indice: "" })) }; }
      g.persos = g.persos.map(p => Object.assign({}, p, { regles: [], indice: "" }));
      const P = NOYAU.preparer(g), ids = P.ids, v = P.victime; let pos = null; const pc = q => P.piece[q[0]][q[1]];
      const consignesOk = x => ids.every(id => { const c = g.cons[x[id].join()]; if (!c) return true; const avec = ids.some(o => o !== id && pc(x[o]) === pc(x[id])); return c === "silence" ? !avec : c === "binome" ? avec : x[id][0] < x[v][0]; });
      for (let k = 0; k < 1500 && !pos; k++) { const L = melanger([...Array(g.h).keys()]), C = melanger([...Array(n).keys()]); if (ids.some((_, i) => !P.libre[L[i]][C[i]])) continue; const x = {}; ids.forEach((id, i) => (x[id] = [L[i], C[i]])); if (opt.consignes && ids.filter(id => g.cons[x[id].join()]).length < 2) continue; if (NOYAU.coupable(g, x) && consignesOk(x)) pos = x; }
      if (!pos) return null;
      const vivier = ids.map(id => { const [r, c] = pos[id], ma = pc(pos[id]), l = [], a = R => l.push([Object.assign({ p: id }, R), POIDS[R.t]]);
        a({ t: "piece", v: ma }); Object.keys(g.pieces).forEach(x => { if (x !== ma) a({ t: "pasPiece", v: x }); }); new Set(g.meubles.join("").replace(/[.ctÉØ]/g, "")).forEach(m => { if (NOYAU.voisinDe(P, r, c, m)) a({ t: "voisin", m }); });
        if (SUR[P.meuble[r][c]]) a({ t: "sur", m: P.meuble[r][c] }); if (g.cons[r + "," + c]) a({ t: "consigne", v: g.cons[r + "," + c] });
        if (g.matin) { const [s, d] = g.matin[id]; if (s === r) a({ t: "mLigne" }); if (d === c) a({ t: "mColonne" }); a({ t: pc([s, d]) === ma ? "mPiece" : "aPiece" }); }
        if (r === 0 || r === g.h - 1) a({ t: "ligne", v: r }); if (c === 0 || c === n - 1) a({ t: "colonne", v: c }); if (!opt.forme) if (!r || !c || r === n - 1 || c === n - 1) a({ t: "bord" });
        if (ids.every(o => o === id || pc(pos[o]) !== ma)) a({ t: "seul" });
        ids.forEach(q => { if (q === id) return; const [s, d] = pos[q], m = ma === pc(pos[q]); if (!(m && (id === v || q === v))) a({ t: m ? "meme" : "pasMeme", q }); a({ t: r < s ? "nord" : "sud", q }); a({ t: c < d ? "ouest" : "est", q }); if (Math.abs(r - s) === 1 && Math.abs(c - d) === 1) a({ t: "diag", q }); }); return l; });
      // Deux suspects dont les témoignages ne sont pas signés : chacun ne parle que de lui ou d'un tiers.
      const suspects = ids.map((_, i) => i).filter(i => ids[i] !== v), anon = opt.anonymes ? melanger(suspects).slice(0, 2) : [], nomsA = anon.map(i => ids[i]);
      anon.forEach(i => (vivier[i] = vivier[i].filter(([R]) => !nomsA.includes(R.q) && R.t !== "pasPiece" && R.t !== "bord")));
      const echange = regs => { const e = regs.slice(), [a, b] = anon; e[a] = regs[b].map(R => Object.assign({}, R, { p: ids[a] })); e[b] = regs[a].map(R => Object.assign({}, R, { p: ids[b] })); return e; };
      const nbPoses = (regs, lim) => { const k = compter(P, regs, lim); return anon.length && k < lim ? k + compter(P, echange(regs), lim - k) : k; };
      const pondere = l => { let s = l.reduce((a, x) => a + x[1], 0) * alea(); for (const x of l) if ((s -= x[1]) <= 0) return x[0]; return l[l.length - 1][0]; };
      const doubles = { 6: .12, 7: .3, 8: .45, 9: .6 }[n], tirage = i => { const a = pondere(vivier[i]); if (alea() > doubles && !anon.includes(i)) return [a]; for (let k = 0; k < 6; k++) { const b = pondere(vivier[i]); if (b.t !== a.t && !(a.q && a.q === b.q) && !(/iece$/.test(a.t) && /iece$/.test(b.t))) return [a, b]; } return [a]; };
      const parle = ids.map((id, i) => id !== v || alea() < .35); let regs = ids.map((_, i) => (parle[i] ? tirage(i) : [])), nb = nbPoses(regs, 120);
      for (let t = 0; t < 60 && nb > 1; t++) { const i = Math.floor(alea() * ids.length); if (!parle[i]) continue; for (let k = 0; k < 4 && nb > 1; k++) { const e = regs.slice(); e[i] = tirage(i); const m = nbPoses(e, nb + 1); if (m && m <= nb) { regs = e; nb = m; } } }
      if (nb !== 1) return null; const niv = deduire(P, regs); if (!niv || (n > 6 && niv < 2)) return null;
      g.persos.forEach((p, i) => { if (!regs[i].length || anon.includes(i)) return; const x = phrase(regs[i], g); p.indice = p.role === "victime" ? "Sur les lieux, " + x + "." : "« J'étais " + x + ". »"; });
      if (anon.length) { const [a, b] = anon, T = melanger([regs[a], regs[b]]).map(r => "« J'étais " + phrase(r, g) + ". »"); g.persos[a].indice = "Témoignage A ou B, non signé. A : " + T[0]; g.persos[b].indice = "Témoignage A ou B, non signé. B : " + T[1]; }
      return { g, pos, niv, regs, anon: anon.length ? echange(regs) : null, P, coupable: NOYAU.coupable(g, pos) };
    }
    // Un niveau entier : un plan, ou deux qui se répondent. Rend de quoi monter la grille et la juger.
    let dernier = null;
    function niveau(k, alea, voulu) {
      const pas0 = ECHELLE[Math.min(k, ECHELLE.length - 1)], choix = THEMES ? Object.keys(THEMES.T).concat(pas0.forme ? [] : [""]).filter(d => d !== dernier) : [""], opt = Object.assign({}, pas0, { decor: voulu || choix[Math.floor(alea() * choix.length)] }); dernier = opt.decor; let a = null, b = null; while (!a) a = essayer(opt, alea);
      if (opt.double) while (!b) { b = essayer(opt, alea, a); if (b && !b.regs.flat().some(R => /^m[LCP]/.test(R.t))) b = null; }
      const R = [], c = new Set(Object.values(a.g.cons)); if (opt.forme === "rect") R.push("Plan en longueur : une personne par ligne, une au plus par colonne. Des colonnes restent vides."); if (opt.forme === "creux") R.push("Contour irrégulier : on compte les lignes et les colonnes par-dessus les vides."); if (opt.assis) R.push("On peut se tenir " + (opt.decor ? a.g.noms.c + " ou " + a.g.noms.t : "sur une chaise ou un tapis") + "."); if (opt.zones) R.push("Cases grises : zone condamnée, personne ne s'y tient."); c.forEach(x => R.push("Case « " + CONSIGNES[x].nom + " » : " + CONSIGNES[x].regle + ".")); if (opt.anonymes) R.push("Deux témoignages ne sont pas signés : trouvez aussi qui a dit quoi."); if (opt.double) R.push("La même équipe, matin puis soir : les témoignages du soir renvoient au matin.");
      return { opt, regles: R, plans: [a, b].filter(Boolean).map((x, i) => ({ grille: Object.assign({}, x.g, { matin: undefined, id: "arcade-" + (i ? "soir" : "matin"), niveauNom: b ? (i ? "Le soir" : "Le matin") : n9(opt), titre: b ? (i ? "Le soir" : "Le matin") : "Affaire neuve", recit: "" }), pose: x.pos, coupable: x.coupable, niveau: x.niv })), brut: [a, b].filter(Boolean) };
    }
    const n9 = o => (o.h || o.n) + " x " + o.n;
    return { essayer, niveau, compter };
  }
  const A = { creer, CONSIGNES, ECHELLE };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else root.PharmadokuGenerateur = A;
})(typeof window !== "undefined" ? window : globalThis);
