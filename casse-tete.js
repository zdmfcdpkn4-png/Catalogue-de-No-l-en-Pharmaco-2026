/* Meurtre sous la hotte (d'abord appelé Sudosage) : casse-tête de logique et d'enquête sur plan, dans l'esprit de la pharmacotechnie (création maison).
   Mécanique : l'élimination d'une grille de logique (un seul personnage par ligne et par colonne) et des indices spatiaux
   sur le plan des locaux. Quatre règles, rappelées au joueur :
     1. un seul personnage par ligne et par colonne ; un personnage posé bloque sa ligne et sa colonne ;
     2. tous les indices sont vrais ;
     3. le plan fait partie de l'enquête ; un gros meuble occupe sa case, personne ne peut s'y tenir ;
     4. le coupable est le seul suspect qui se trouve dans la même pièce que la victime.
   Module autonome, sans dépendance, chargé à la demande :
     PharmacoCasseTete.monter(element, { grilles, verifier, onFin, cle }) rend une fonction d'arrêt.
   - regles : false pour des règles repliées tant que le joueur ne les a pas ouvertes (dépliées par défaut) ;
   - grilles : liste de grilles (par défaut GRILLES ci-dessous) ;
   - verifier(grille, pose) : facultatif, peut être asynchrone ; rend { ok, coupable, faux, complet }. Par défaut la page
     contrôle elle-même (NOYAU.controler). Pour une épreuve classée, le serveur prendra cette place : la page lui envoie la
     pose, il répond, et rien d'autre ne change ici.
   - onFin(grille, coupable) : appelé quand un dossier est clos juste ;
   - depot.chaine (vrai) : les grilles de depot.grilles s'enchaînent, chacune ouverte dès que la précédente est déposée, juste ou fausse (demande du pharmacien, 13 décembre ; d'abord : si elle est juste) ;
     depot.points peut être { id: points } ;
   - depot : épreuve à points (décision du 30 novembre : 5 points, un seul dépôt, scellé), { points, deposer(grille, pose),
     lire(grille) }, fonctions asynchrones du serveur. lire rend { pose, verdict } : pose déposée ou null ; verdict null
     jusqu'à la clôture, puis { juste, coupable, solution }. deposer rend { ok } ou { erreur }. Avec depot, la page ne juge
     rien elle-même : elle montre la pose scellée, puis le verdict quand le serveur le donne ;
   - cle : clé du navigateur pour garder l'avancement (simple confort, sur l'appareil).
   La solution n'est écrite nulle part : la pose juste est la seule qui respecte toutes les règles (unicité prouvée par
   outils/casse-tete-solveur.js), donc la page vérifie la pose du joueur contre les indices. Les indices sont publics par
   nature (il faut les lire pour jouer) ; un solveur les résout en un instant, comme tout casse-tête de logique.
   Le même fichier se charge sous Node (module.exports) : les outils y lisent NOYAU et GRILLES. */
(function () {
  // ==== Noyau : règles et contrôle, sans DOM (partagé avec outils/casse-tete-solveur.js et outils/casse-tete-fabrique.js) ====
  // Grille : { n, plan: [n chaînes de codes de pièce], meubles: [n chaînes], pieces: { code: nom },
  //   persos: [{ id, nom, role: "suspect" | "victime", indice: texte, regles: [règle, …] }] }.
  // Meubles : "." case libre ; majuscule = gros meuble, case interdite ; minuscule = objet au sol, case praticable.
  // Règles : piece, pasPiece, meme, pasMeme, seul, voisin (case voisine par un côté), sur, ligne, colonne,
  //   nord, sud, ouest, est (strictement, pas forcément juste à côté), diag (case voisine en diagonale), bord.
  // Pose : { id: [ligne, colonne] }, lignes du nord (0) au sud, colonnes de l'ouest (0) à l'est.
  const NOYAU = (() => {
    const preparer = g => {
      const n = g.n, piece = [], meuble = [], libre = [];
      for (let r = 0; r < n; r++) {
        piece.push([...g.plan[r]]); meuble.push([...g.meubles[r]]);
        // Case hors plan (code de pièce "-", plan au contour irrégulier, 23 décembre) : interdite comme un gros meuble.
        libre.push(meuble[r].map((m, c) => piece[r][c] !== "-" && (m === "." || m === m.toLowerCase())));
      }
      const ids = g.persos.map(p => p.id);
      const victime = g.persos.find(p => p.role === "victime").id;
      return { n, piece, meuble, libre, ids, victime, g };
    };
    const voisinDe = (P, r, c, m) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([a, b]) => a >= 0 && b >= 0 && a < P.n && b < P.n && P.meuble[a][b] === m);
    // Vrai, faux, ou null si un personnage concerné n'est pas encore posé.
    const vraie = (R, pos, P) => {
      const a = pos[R.p]; if (!a) return null;
      const [r, c] = a, pc = P.piece[r][c];
      switch (R.t) {
        case "piece": return pc === R.v;
        case "pasPiece": return pc !== R.v;
        case "voisin": return voisinDe(P, r, c, R.m);
        case "sur": return P.meuble[r][c] === R.m;
        case "ligne": return r === (R.v < 0 ? P.n + R.v : R.v);
        case "colonne": return c === (R.v < 0 ? P.n + R.v : R.v);
        case "bord": return r === 0 || c === 0 || r === P.n - 1 || c === P.n - 1;
        case "seul": {
          let inconnu = false;
          for (const id of P.ids) { if (id === R.p) continue; const b = pos[id]; if (!b) { inconnu = true; continue; } if (P.piece[b[0]][b[1]] === pc) return false; }
          return inconnu ? null : true;
        }
      }
      const b = pos[R.q]; if (!b) return null;
      const [s, d] = b;
      switch (R.t) {
        case "meme": return pc === P.piece[s][d];
        case "pasMeme": return pc !== P.piece[s][d];
        case "nord": return r < s;
        case "sud": return r > s;
        case "ouest": return c < d;
        case "est": return c > d;
        case "diag": return Math.abs(r - s) === 1 && Math.abs(c - d) === 1;
      }
      throw new Error("règle inconnue : " + R.t);
    };
    const regles = P => P.g.persos.flatMap(p => p.regles || []);
    // Contrôle d'une pose : cases interdites, lignes et colonnes partagées, indices faux.
    const controler = (g, pos) => {
      const P = preparer(g), conflits = [], interdits = [], faux = [];
      const posees = P.ids.filter(id => pos[id]);
      posees.forEach(id => { const [r, c] = pos[id]; if (!(r >= 0 && c >= 0 && r < P.n && c < P.n) || !P.libre[r][c]) interdits.push(id); });
      for (let i = 0; i < posees.length; i++) for (let j = i + 1; j < posees.length; j++) {
        const a = pos[posees[i]], b = pos[posees[j]];
        if (a[0] === b[0] || a[1] === b[1]) conflits.push([posees[i], posees[j]]);
      }
      regles(P).forEach((R, k) => { if (vraie(R, pos, P) === false) faux.push(k); });
      const complet = posees.length === P.ids.length;
      return { complet, conflits, interdits, faux, ok: complet && !conflits.length && !interdits.length && !faux.length };
    };
    // Règle 4 : le seul suspect dans la pièce de la victime ; null s'il n'y en a pas exactement un.
    const coupable = (g, pos) => {
      const P = preparer(g), v = pos[P.victime]; if (!v) return null;
      const pv = P.piece[v[0]][v[1]];
      const avec = P.ids.filter(id => id !== P.victime && pos[id] && P.piece[pos[id][0]][pos[id][1]] === pv);
      return avec.length === 1 ? avec[0] : null;
    };
    return { preparer, vraie, regles, controler, coupable, voisinDe };
  })();
  // ==== Fin du noyau ====

  // ==== Grilles ====
  const GRILLES = [
    {
      id: "pion6", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "Le pion jaune a pris la tangente",
      recit: "Le pion jaune a quitté sa boîte. Qui était seul avec lui ?",
      pieces: { L: "Ludothèque", S: "Stockage", C: "Couloir", P: "Salle de pause", B: "Bureau pharma" },
      plan: ["LLLSSS", "LLLSSS", "LLCCSS", "PPCCBB", "PPCCBB", "PPPCBB"],
      meubles: ["E....A", "ER...A", "......", "...S.V", ".T....", "F....."],
      persos: [
        { id: "pipette", nom: "Mme Pipette", role: "suspect", indice: "« J'étais plus à l'est que {ampoule}. »", regles: [{ t: "est", p: "pipette", q: "ampoule" }] },
        { id: "spatule", nom: "M. Spatule", role: "suspect", indice: "« J'étais plus à l'ouest que {ampoule}. »", regles: [{ t: "ouest", p: "spatule", q: "ampoule" }] },
        { id: "ampoule", nom: "Mlle Ampoule", role: "suspect", indice: "« J'étais à côté de l'armoire. »", regles: [{ t: "voisin", p: "ampoule", m: "A" }] },
        { id: "bouchon", nom: "M. Bouchon", role: "suspect", indice: "« J'étais sur la dernière ligne. »", regles: [{ t: "ligne", p: "bouchon", v: -1 }] },
        { id: "compresse", nom: "Mme Compresse", role: "suspect", indice: "« J'étais juste à côté du pion, en diagonale. »", regles: [{ t: "diag", p: "compresse", q: "pion" }] },
        { id: "pion", nom: "Le pion jaune", role: "victime", indice: "Retrouvé dans le stockage.", regles: [{ t: "piece", p: "pion", v: "S" }] }
      ]
    },
    {
      id: "ballotin", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "Le ballotin de la salle de pause",
      recit: "Le ballotin de chocolats a été entamé. Qui était seul avec lui ?",
      pieces: { P: "Salle de pause", V: "Sas", C: "Préparatoire", B: "Bureau pharma", L: "Ludothèque" },
      plan: ["PPPPVV", "PPPPVV", "PPCCVV", "BBCCLL", "BBCCLL", "BBCCLL"],
      meubles: [".F..MM", ".TTH..", "......", "..I..E", "V...R.", "VH...E"],
      persos: [
        { id: "pipette", nom: "Mme Pipette", role: "suspect", indice: "« J'étais sur la dernière ligne. »", regles: [{ t: "ligne", p: "pipette", v: -1 }] },
        { id: "spatule", nom: "M. Spatule", role: "suspect", indice: "« J'étais plus à l'ouest que le ballotin. »", regles: [{ t: "ouest", p: "spatule", q: "ballotin" }] },
        { id: "ampoule", nom: "Mlle Ampoule", role: "suspect", indice: "« J'étais à côté du portant de surblouses. »", regles: [{ t: "voisin", p: "ampoule", m: "M" }] },
        { id: "bouchon", nom: "M. Bouchon", role: "suspect", indice: "« J'étais dans la ludothèque. »", regles: [{ t: "piece", p: "bouchon", v: "L" }] },
        { id: "compresse", nom: "Mme Compresse", role: "suspect", indice: "« J'étais à côté d'une chaise. »", regles: [{ t: "voisin", p: "compresse", m: "H" }] },
        { id: "ballotin", nom: "Le ballotin", role: "victime", indice: "Posé à côté du frigo.", regles: [{ t: "voisin", p: "ballotin", m: "F" }] }
      ]
    },
    {
      id: "guirlande", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "La guirlande envolée",
      recit: "La guirlande du sapin a disparu. Qui était seul avec elle ?",
      pieces: { S: "Stockage", C: "Couloir", R: "Salle de réunion", L: "Ludothèque", P: "Salle de pause" },
      plan: ["SSSCRRR", "SSSCRRR", "SSSCRRR", "CCCCCCC", "LLLCPPP", "LLLCPPP", "LLLCPPP"],
      meubles: ["EE...T.", "....HT.", "E..S.T.", ".......", "....F..", "ER...TH", "E......"],
      persos: [
        { id: "pipette", nom: "Mme Pipette", role: "suspect", indice: "« J'étais sur la première ligne, dans la même pièce que {bouchon}. »", regles: [{ t: "meme", p: "pipette", q: "bouchon" }, { t: "ligne", p: "pipette", v: 0 }] },
        { id: "spatule", nom: "M. Spatule", role: "suspect", indice: "« J'étais plus à l'est que {godet}. »", regles: [{ t: "est", p: "spatule", q: "godet" }] },
        { id: "ampoule", nom: "Mlle Ampoule", role: "suspect", indice: "« J'étais à côté du sapin, et personne d'autre dans ma pièce. »", regles: [{ t: "voisin", p: "ampoule", m: "S" }, { t: "seul", p: "ampoule" }] },
        { id: "bouchon", nom: "M. Bouchon", role: "suspect", indice: "« {compresse} était juste à côté de moi, en diagonale. »", regles: [{ t: "diag", p: "bouchon", q: "compresse" }] },
        { id: "compresse", nom: "Mme Compresse", role: "suspect", indice: "« J'étais à côté d'un tapis, plus à l'est que {bouchon}. »", regles: [{ t: "voisin", p: "compresse", m: "R" }, { t: "est", p: "compresse", q: "bouchon" }] },
        { id: "godet", nom: "M. Godet", role: "suspect", indice: "« J'étais plus à l'ouest que la guirlande. »", regles: [{ t: "ouest", p: "godet", q: "guirlande" }] },
        { id: "guirlande", nom: "La guirlande", role: "victime", indice: "Retrouvée juste à côté de {godet}, en diagonale.", regles: [{ t: "diag", p: "guirlande", q: "godet" }] }
      ]
    },
    {
      id: "buche", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "La bûche entamée",
      recit: "La bûche de Noël a été entamée. Qui était seul avec elle ?",
      pieces: { V: "Vestiaire", B: "Bureau", A: "Sas", C: "Couloir", P: "Salle de pause", S: "Stockage", L: "Ludothèque" },
      plan: ["VVVBBBBB", "VVVBBBBB", "AACCCCPP", "AACCCCPP", "SSSCCPPP", "SSSCCPPP", "SSSLLLLL", "SSSLLLLL"],
      meubles: ["KK..D..A", "...HD.H.", ".......F", "...S..HT", "E.....TT", "E....H..", "E...RR.E", ".......E"],
      persos: [
        { id: "pipette", nom: "Mme Pipette", role: "suspect", indice: "« J'étais plus au nord que {compresse}. »", regles: [{ t: "nord", p: "pipette", q: "compresse" }] },
        { id: "spatule", nom: "M. Spatule", role: "suspect", indice: "« J'étais dans la première colonne. »", regles: [{ t: "colonne", p: "spatule", v: 0 }] },
        { id: "ampoule", nom: "Mlle Ampoule", role: "suspect", indice: "« Personne d'autre dans ma pièce. »", regles: [{ t: "seul", p: "ampoule" }] },
        { id: "bouchon", nom: "M. Bouchon", role: "suspect", indice: "« J'étais à côté d'une étagère. »", regles: [{ t: "voisin", p: "bouchon", m: "E" }] },
        { id: "compresse", nom: "Mme Compresse", role: "suspect", indice: "« J'étais à côté des casiers ; {eprouvette}, juste à côté de moi en diagonale. »", regles: [{ t: "voisin", p: "compresse", m: "K" }, { t: "diag", p: "compresse", q: "eprouvette" }] },
        { id: "godet", nom: "M. Godet", role: "suspect", indice: "« J'étais plus à l'est que la bûche. »", regles: [{ t: "est", p: "godet", q: "buche" }] },
        { id: "eprouvette", nom: "Dr Éprouvette", role: "suspect", indice: "« {ampoule} était plus au sud et plus à l'est que moi. »", regles: [{ t: "ouest", p: "eprouvette", q: "ampoule" }, { t: "nord", p: "eprouvette", q: "ampoule" }] },
        { id: "buche", nom: "La bûche", role: "victime", indice: "Dans la ludothèque, plus au nord que {bouchon}.", regles: [{ t: "piece", p: "buche", v: "L" }, { t: "nord", p: "buche", q: "bouchon" }] }
      ]
    },
    // Séances du 11 et du 20 décembre (demande du pharmacien) : mêmes règles et même barème, nouveaux méfaits et nouveaux plans.
    {
      id: "sablier", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "Le sablier arrêté",
      recit: "Le sablier du jeu a quitté la ludothèque. Qui était seul avec lui ?",
      pieces: { R: "Atelier des lutins", C: "Couloir", L: "Ludothèque", V: "Vestiaire", P: "Salle de pause" },
      plan: ["RRRCLL", "RRRCLL", "CCCCLL", "VVCCPP", "VVCPPP", "VVCPPP"],
      meubles: ["X.H..E", "X....E", "......", "K....F", "K...H.", "...N.."],
      persos: [
        { id: "seringue", nom: "Mme Seringue", role: "suspect", indice: "« J'étais juste à côté de {gelule}, en diagonale. »", regles: [{ t: "diag", p: "seringue", q: "gelule" }] },
        { id: "gelule", nom: "M. Gélule", role: "suspect", indice: "« J'étais à côté des cartons de cadeaux. »", regles: [{ t: "voisin", p: "gelule", m: "X" }] },
        { id: "mortier", nom: "M. Mortier", role: "suspect", indice: "« J'étais plus au sud que {etiquette}. »", regles: [{ t: "sud", p: "mortier", q: "etiquette" }] },
        { id: "etiquette", nom: "Mlle Étiquette", role: "suspect", indice: "« J'étais plus au sud que le sablier. »", regles: [{ t: "sud", p: "etiquette", q: "sablier" }] },
        { id: "poche", nom: "Mme Poche", role: "suspect", indice: "« J'étais dans le couloir. »", regles: [{ t: "piece", p: "poche", v: "C" }] },
        { id: "sablier", nom: "Le sablier", role: "victime", indice: "Retrouvé plus à l'ouest que {gelule}.", regles: [{ t: "ouest", p: "sablier", q: "gelule" }] }
      ]
    },
    {
      id: "tampon", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "Le tampon « Libéré » envolé",
      recit: "Le tampon « Libéré » a quitté le poste de validation. Qui était seul avec lui ?",
      pieces: { S: "Stockage", A: "Sas", B: "Bureau pharma", C: "Préparatoire", O: "Couloir", P: "Salle de pause" },
      plan: ["SSAABB", "SSAABB", "SSCCBB", "OOCCBB", "OOCCPP", "OOOOPP"],
      meubles: ["E..M.D", "E....V", "...O..", "......", "..O.F.", "H....T"],
      persos: [
        { id: "seringue", nom: "Mme Seringue", role: "suspect", indice: "« J'étais plus à l'est que {etiquette}. »", regles: [{ t: "est", p: "seringue", q: "etiquette" }] },
        { id: "gelule", nom: "M. Gélule", role: "suspect", indice: "« J'étais dans le sas. »", regles: [{ t: "piece", p: "gelule", v: "A" }] },
        { id: "mortier", nom: "M. Mortier", role: "suspect", indice: "« J'étais dans le bureau pharma. »", regles: [{ t: "piece", p: "mortier", v: "B" }] },
        { id: "etiquette", nom: "Mlle Étiquette", role: "suspect", indice: "« {gelule} était juste à côté de moi, en diagonale. »", regles: [{ t: "diag", p: "etiquette", q: "gelule" }] },
        { id: "poche", nom: "Mme Poche", role: "suspect", indice: "« J'étais à côté du bureau. »", regles: [{ t: "voisin", p: "poche", m: "D" }] },
        { id: "tampon", nom: "Le tampon « Libéré »", role: "victime", indice: "Retrouvé plus au nord que {seringue}.", regles: [{ t: "nord", p: "tampon", q: "seringue" }] }
      ]
    },
    {
      id: "clementines", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "Les clémentines entamées",
      recit: "Le filet de clémentines a été entamé. Qui était seul avec lui ?",
      pieces: { P: "Salle de pause", C: "Couloir", B: "Bureau", L: "Ludothèque", V: "Vestiaire", S: "Stockage" },
      plan: ["PPPCBBB", "PPPCBBB", "PPPCBBB", "CCCCCCC", "LLLCVVV", "LLLCSSS", "LLLCSSS"],
      meubles: ["F.T..D.", "..T.H.D", "H......", ".......", "E...K.K", "E.N..E.", "....E.."],
      persos: [
        { id: "seringue", nom: "Mme Seringue", role: "suspect", indice: "« J'étais à côté d'une étagère. »", regles: [{ t: "voisin", p: "seringue", m: "E" }] },
        { id: "gelule", nom: "M. Gélule", role: "suspect", indice: "« {mortier} était plus au nord et plus à l'est que moi. »", regles: [{ t: "ouest", p: "gelule", q: "mortier" }, { t: "sud", p: "gelule", q: "mortier" }] },
        { id: "mortier", nom: "M. Mortier", role: "suspect", indice: "« Je n'étais pas dans la même pièce que {etiquette}, et j'étais plus à l'ouest que les clémentines. »", regles: [{ t: "pasMeme", p: "mortier", q: "etiquette" }, { t: "ouest", p: "mortier", q: "clementines" }] },
        { id: "etiquette", nom: "Mlle Étiquette", role: "suspect", indice: "« J'étais à côté des casiers ; {gelule}, juste à côté de moi en diagonale. »", regles: [{ t: "voisin", p: "etiquette", m: "K" }, { t: "diag", p: "etiquette", q: "gelule" }] },
        { id: "poche", nom: "Mme Poche", role: "suspect", indice: "« J'étais dans la même pièce que {gelule}, juste à côté de {thermometre} en diagonale. »", regles: [{ t: "diag", p: "poche", q: "thermometre" }, { t: "meme", p: "poche", q: "gelule" }] },
        { id: "thermometre", nom: "Dr Thermomètre", role: "suspect", indice: "« J'étais à côté d'une table. »", regles: [{ t: "voisin", p: "thermometre", m: "T" }] },
        { id: "clementines", nom: "Le filet de clémentines", role: "victime", indice: "Retrouvé dans le bureau, plus à l'est que {thermometre}.", regles: [{ t: "est", p: "clementines", q: "thermometre" }, { t: "piece", p: "clementines", v: "B" }] }
      ]
    },
    {
      id: "calendrier", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "Le calendrier ouvert en avance",
      recit: "Une case du calendrier de l'Avent a été ouverte en avance. Qui était seul avec lui ?",
      pieces: { R: "Atelier des lutins", A: "Sas", C: "Préparatoire", O: "Couloir", L: "Ludothèque", P: "Salle de pause", S: "Stockage" },
      plan: ["RRRRAACC", "RRRRAACC", "RRRROOCC", "OOOOOOCC", "LLLOOPPP", "LLLOOPPP", "SSSSOPPP", "SSSSOPPP"],
      meubles: ["TT..M..O", "...H....", "T.......", "...S....", "E......F", "..N..TH.", "EE......", "....E..T"],
      persos: [
        { id: "seringue", nom: "Mme Seringue", role: "suspect", indice: "« J'étais sur la première ligne, plus au nord que {poche}. »", regles: [{ t: "nord", p: "seringue", q: "poche" }, { t: "ligne", p: "seringue", v: 0 }] },
        { id: "gelule", nom: "M. Gélule", role: "suspect", indice: "« J'étais juste à côté du calendrier, en diagonale. »", regles: [{ t: "diag", p: "gelule", q: "calendrier" }] },
        { id: "mortier", nom: "M. Mortier", role: "suspect", indice: "« J'étais dans la première colonne. »", regles: [{ t: "colonne", p: "mortier", v: 0 }] },
        { id: "etiquette", nom: "Mlle Étiquette", role: "suspect", indice: "« J'étais à côté d'une table, dans la même pièce que {thermometre}. »", regles: [{ t: "voisin", p: "etiquette", m: "T" }, { t: "meme", p: "etiquette", q: "thermometre" }] },
        { id: "poche", nom: "Mme Poche", role: "suspect", indice: "« J'étais dans la même pièce que {mortier}. »", regles: [{ t: "meme", p: "poche", q: "mortier" }] },
        { id: "thermometre", nom: "Dr Thermomètre", role: "suspect", indice: "« J'étais dans l'atelier des lutins, à côté d'une chaise. »", regles: [{ t: "voisin", p: "thermometre", m: "H" }, { t: "piece", p: "thermometre", v: "R" }] },
        { id: "mitaine", nom: "Mlle Mitaine", role: "suspect", indice: "« J'étais dans la ludothèque, pas dans la salle de pause. »", regles: [{ t: "piece", p: "mitaine", v: "L" }, { t: "pasPiece", p: "mitaine", v: "P" }] },
        { id: "calendrier", nom: "Le calendrier de l'Avent", role: "victime", indice: "Retrouvé plus au nord que {gelule}, pas dans la même pièce que {mitaine}.", regles: [{ t: "pasMeme", p: "calendrier", q: "mitaine" }, { t: "nord", p: "calendrier", q: "gelule" }] }
      ]
    },
    {
      id: "bonnet", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "Le bonnet en goguette",
      recit: "Le bonnet de Noël a quitté sa patère. Qui était seul avec lui ?",
      pieces: { V: "Vestiaire des joueurs", C: "Couloir", B: "Coin des enfants", L: "Salle de jeux", P: "Bar à jeux" },
      plan: ["VVCBBB", "VVCBBB", "VVCCCC", "LLLCPP", "LLLCPP", "LLLCPP"],
      meubles: ["K....L", "K..H..", "......", "E....F", ".J..T.", "E....."],
      persos: [
        { id: "clochette", nom: "Mlle Clochette", role: "suspect", indice: "« J'étais à côté d'une étagère. »", regles: [{ t: "voisin", p: "clochette", m: "E" }] },
        { id: "sucredorge", nom: "M. Sucre d'orge", role: "suspect", indice: "« J'étais juste à côté de {clochette}, en diagonale. »", regles: [{ t: "diag", p: "sucredorge", q: "clochette" }] },
        { id: "chaussette", nom: "Mme Chaussette", role: "suspect", indice: "« J'étais dans le bar à jeux. »", regles: [{ t: "piece", p: "chaussette", v: "P" }] },
        { id: "de", nom: "M. Dé", role: "suspect", indice: "« J'étais sur la dernière ligne. »", regles: [{ t: "ligne", p: "de", v: -1 }] },
        { id: "toupie", nom: "Mme Toupie", role: "suspect", indice: "« J'étais dans la dernière colonne. »", regles: [{ t: "colonne", p: "toupie", v: -1 }] },
        { id: "bonnet", nom: "Le bonnet de Noël", role: "victime", indice: "Retrouvé juste à côté de {sucredorge}, en diagonale.", regles: [{ t: "diag", p: "bonnet", q: "sucredorge" }] }
      ]
    },
    {
      id: "boule", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "La boule à neige secouée",
      recit: "La boule à neige a été secouée puis abandonnée. Qui était seul avec elle ?",
      pieces: { L: "Salle de jeux", S: "Réserve des boîtes", C: "Couloir", R: "Salle des tournois", A: "Entrée" },
      plan: ["LLLSSS", "LLLSSS", "LCCCSS", "RRCCAA", "RRRCAA", "RRRCAA"],
      meubles: ["E.S..E", "..J..A", "......", "T....G", "TH....", "......"],
      persos: [
        { id: "clochette", nom: "Mlle Clochette", role: "suspect", indice: "« J'étais plus au sud que la boule à neige. »", regles: [{ t: "sud", p: "clochette", q: "boule" }] },
        { id: "sucredorge", nom: "M. Sucre d'orge", role: "suspect", indice: "« J'étais plus à l'ouest que {toupie}. »", regles: [{ t: "ouest", p: "sucredorge", q: "toupie" }] },
        { id: "chaussette", nom: "Mme Chaussette", role: "suspect", indice: "« J'étais juste à côté de la boule à neige, en diagonale. »", regles: [{ t: "diag", p: "chaussette", q: "boule" }] },
        { id: "de", nom: "M. Dé", role: "suspect", indice: "« {toupie} était juste à côté de moi, en diagonale. »", regles: [{ t: "diag", p: "de", q: "toupie" }] },
        { id: "toupie", nom: "Mme Toupie", role: "suspect", indice: "« J'étais à côté d'une chaise. »", regles: [{ t: "voisin", p: "toupie", m: "H" }] },
        { id: "boule", nom: "La boule à neige", role: "victime", indice: "Retrouvée dans la dernière colonne.", regles: [{ t: "colonne", p: "boule", v: -1 }] }
      ]
    },
    {
      id: "cadeau", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "Le paquet déballé trop tôt",
      recit: "Le paquet du Père Noël secret a été déballé avant l'heure. Qui était seul avec lui ?",
      pieces: { B: "Coin lecture", C: "Couloir", L: "Salle de jeux", A: "Entrée", P: "Salon des énigmes", S: "Bar à jeux" },
      plan: ["BBBCLLL", "BBBCLLL", "CCCCLLL", "AACCCCC", "AAPPCSS", "AAPPCSS", "AAPPCSS"],
      meubles: ["L.L..SE", "H......", "......N", ".......", "G..C..F", "...C.T.", "G.....H"],
      persos: [
        { id: "clochette", nom: "Mlle Clochette", role: "suspect", indice: "« J'étais dans la même pièce que {chaussette}, juste à côté du paquet en diagonale. »", regles: [{ t: "meme", p: "clochette", q: "chaussette" }, { t: "diag", p: "clochette", q: "cadeau" }] },
        { id: "sucredorge", nom: "M. Sucre d'orge", role: "suspect", indice: "« J'étais dans l'entrée, plus à l'ouest que {clochette}. »", regles: [{ t: "ouest", p: "sucredorge", q: "clochette" }, { t: "piece", p: "sucredorge", v: "A" }] },
        { id: "chaussette", nom: "Mme Chaussette", role: "suspect", indice: "« J'étais à côté d'une étagère. »", regles: [{ t: "voisin", p: "chaussette", m: "E" }] },
        { id: "de", nom: "M. Dé", role: "suspect", indice: "« J'étais sur la dernière ligne, pas dans le coin lecture. »", regles: [{ t: "pasPiece", p: "de", v: "B" }, { t: "ligne", p: "de", v: -1 }] },
        { id: "toupie", nom: "Mme Toupie", role: "suspect", indice: "« J'étais dans le salon des énigmes, plus à l'ouest que le paquet. »", regles: [{ t: "ouest", p: "toupie", q: "cadeau" }, { t: "piece", p: "toupie", v: "P" }] },
        { id: "flocon", nom: "Dr Flocon", role: "suspect", indice: "« J'étais plus à l'est que {toupie} et plus au nord que {clochette}. »", regles: [{ t: "est", p: "flocon", q: "toupie" }, { t: "nord", p: "flocon", q: "clochette" }] },
        { id: "cadeau", nom: "Le paquet du Père Noël secret", role: "victime", indice: "Retrouvé plus à l'ouest que {clochette}, hors du salon des énigmes.", regles: [{ t: "ouest", p: "cadeau", q: "clochette" }, { t: "pasPiece", p: "cadeau", v: "P" }] }
      ]
    },
    {
      id: "epices", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "Le pain d'épices grignoté",
      recit: "Le bonhomme en pain d'épices a été grignoté. Qui était seul avec lui ?",
      pieces: { P: "Bar à jeux", C: "Couloir", B: "Coin des enfants", V: "Vestiaire des joueurs", L: "Salle de jeux", A: "Salle des tournois", S: "Réserve des boîtes" },
      plan: ["PPPPCBBB", "PPPPCBBB", "PPPPCCCC", "VVCCCLLL", "VVCAALLL", "VVCAALLL", "SSSSSSLL", "SSSSSSLL"],
      meubles: ["F..T...L", "...TH..P", ".......S", "K.......", "K.....E.", ".......J", "E....X..", "E..X...E"],
      persos: [
        { id: "clochette", nom: "Mlle Clochette", role: "suspect", indice: "« J'étais dans la même pièce que {sucredorge}. »", regles: [{ t: "meme", p: "clochette", q: "sucredorge" }] },
        { id: "sucredorge", nom: "M. Sucre d'orge", role: "suspect", indice: "« J'étais plus au sud que {clochette} et plus à l'est que {toupie}. »", regles: [{ t: "sud", p: "sucredorge", q: "clochette" }, { t: "est", p: "sucredorge", q: "toupie" }] },
        { id: "chaussette", nom: "Mme Chaussette", role: "suspect", indice: "« J'étais dans la même pièce que {flocon}, plus au sud que {toupie}. »", regles: [{ t: "meme", p: "chaussette", q: "flocon" }, { t: "sud", p: "chaussette", q: "toupie" }] },
        { id: "de", nom: "M. Dé", role: "suspect", indice: "« J'étais plus au nord que {sucredorge}. »", regles: [{ t: "nord", p: "de", q: "sucredorge" }] },
        { id: "toupie", nom: "Mme Toupie", role: "suspect", indice: "« J'étais dans la même pièce que {de}, plus à l'ouest que {cassenoisette}. »", regles: [{ t: "meme", p: "toupie", q: "de" }, { t: "ouest", p: "toupie", q: "cassenoisette" }] },
        { id: "flocon", nom: "Dr Flocon", role: "suspect", indice: "« J'étais dans la réserve des boîtes, à côté d'une étagère. »", regles: [{ t: "piece", p: "flocon", v: "S" }, { t: "voisin", p: "flocon", m: "E" }] },
        { id: "cassenoisette", nom: "M. Casse-noisette", role: "suspect", indice: "« Je n'étais pas dans le coin des enfants. »", regles: [{ t: "pasPiece", p: "cassenoisette", v: "B" }] },
        { id: "epices", nom: "Le pain d'épices", role: "victime", indice: "Retrouvé juste à côté de {flocon} en diagonale, plus à l'est que {toupie}.", regles: [{ t: "diag", p: "epices", q: "flocon" }, { t: "est", p: "epices", q: "toupie" }] }
      ]
    },
    // Séances du 6 et du 15 décembre (demande du pharmacien, 1er décembre) : mêmes règles et même barème ; le 6 l'atelier des lutins, le 15 le pôle Nord.
    {
      id: "liste", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "La liste des enfants sages égarée",
      recit: "La liste des enfants sages a quitté son pupitre. Qui était seul avec elle ?",
      pieces: { A: "Atelier de montage", P: "Atelier de peinture", C: "Couloir", D: "Dortoir des lutins", R: "Réfectoire" },
      plan: ["AAAPPP", "AAAPPP", "CCCCCC", "DDCRRR", "DDCRRR", "DDCRRR"],
      meubles: ["W....E", "W..H..", "......", "X.....", "...TT.", "H....S"],
      persos: [
        { id: "marteau", nom: "M. Marteau", role: "suspect", indice: "« Personne d'autre n'était dans ma pièce. »", regles: [{ t: "seul", p: "marteau" }] },
        { id: "peluche", nom: "Mlle Peluche", role: "suspect", indice: "« J'étais dans l'atelier de montage. »", regles: [{ t: "piece", p: "peluche", v: "A" }] },
        { id: "robot", nom: "Dr Robot", role: "suspect", indice: "« J'étais à côté de l'étagère. »", regles: [{ t: "voisin", p: "robot", m: "E" }] },
        { id: "colle", nom: "Mme Colle", role: "suspect", indice: "« J'étais sur la dernière ligne. »", regles: [{ t: "ligne", p: "colle", v: -1 }] },
        { id: "ruban", nom: "Mlle Ruban", role: "suspect", indice: "« J'étais dans le réfectoire. »", regles: [{ t: "piece", p: "ruban", v: "R" }] },
        { id: "liste", nom: "La liste des sages", role: "victime", indice: "Retrouvée juste à côté de {robot}, en diagonale.", regles: [{ t: "diag", p: "liste", q: "robot" }] }
      ]
    },
    {
      id: "bascule", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "Le cheval à bascule dérobé",
      recit: "Le cheval à bascule a quitté la vitrine des jouets finis. Qui était seul avec lui ?",
      pieces: { E: "Entrepôt des jouets", B: "Bureau du chef lutin", C: "Couloir", M: "Atelier de montage", K: "Salle d'emballage" },
      plan: ["EEEBBB", "EECCBB", "EECCCC", "MMCCKK", "MMMCKK", "MMMCKK"],
      meubles: ["X....D", "X.....", "......", "W....X", "W..H..", ".Q...R"],
      persos: [
        { id: "marteau", nom: "M. Marteau", role: "suspect", indice: "« J'étais sur la première ligne. »", regles: [{ t: "ligne", p: "marteau", v: 0 }] },
        { id: "peluche", nom: "Mlle Peluche", role: "suspect", indice: "« J'étais dans la dernière colonne. »", regles: [{ t: "colonne", p: "peluche", v: -1 }] },
        { id: "robot", nom: "Dr Robot", role: "suspect", indice: "« J'étais dans la même pièce que {marteau}. »", regles: [{ t: "meme", p: "robot", q: "marteau" }] },
        { id: "colle", nom: "Mme Colle", role: "suspect", indice: "« J'étais dans la salle d'emballage. »", regles: [{ t: "piece", p: "colle", v: "K" }] },
        { id: "ruban", nom: "Mlle Ruban", role: "suspect", indice: "« J'étais dans le couloir. »", regles: [{ t: "piece", p: "ruban", v: "C" }] },
        { id: "bascule", nom: "Le cheval à bascule", role: "victime", indice: "Retrouvé juste à côté de {colle}, en diagonale.", regles: [{ t: "diag", p: "bascule", q: "colle" }] }
      ]
    },
    {
      id: "musique", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "La boîte à musique muette",
      recit: "La boîte à musique a cessé de jouer sa ritournelle. Qui était seul avec elle ?",
      pieces: { M: "Atelier de montage", C: "Couloir", P: "Atelier de peinture", R: "Réfectoire", D: "Dortoir des lutins", K: "Salle d'emballage" },
      plan: ["MMMMCPP", "MMMMCPP", "MMMMCCC", "CCCCCRR", "DDDCRRR", "DDDCRRR", "DDDCKKK"],
      meubles: ["W..W..E", ".H.....", ".......", ".......", "Q.....T", "...H..T", "H...X.."],
      persos: [
        { id: "marteau", nom: "M. Marteau", role: "suspect", indice: "« Je n'étais pas dans la même pièce que {colle}, et j'étais plus au nord que la boîte à musique. »", regles: [{ t: "pasMeme", p: "marteau", q: "colle" }, { t: "nord", p: "marteau", q: "musique" }] },
        { id: "peluche", nom: "Mlle Peluche", role: "suspect", indice: "« J'étais juste à côté de la boîte à musique en diagonale et au bord du plan. »", regles: [{ t: "diag", p: "peluche", q: "musique" }, { t: "bord", p: "peluche" }] },
        { id: "robot", nom: "Dr Robot", role: "suspect", indice: "« J'étais à côté d'un établi. »", regles: [{ t: "voisin", p: "robot", m: "W" }] },
        { id: "colle", nom: "Mme Colle", role: "suspect", indice: "« J'étais dans le couloir et à côté d'une chaise. »", regles: [{ t: "piece", p: "colle", v: "C" }, { t: "voisin", p: "colle", m: "H" }] },
        { id: "ruban", nom: "Mlle Ruban", role: "suspect", indice: "« J'étais plus à l'est que {robot}. »", regles: [{ t: "est", p: "ruban", q: "robot" }] },
        { id: "pinceau", nom: "M. Pinceau", role: "suspect", indice: "« J'étais juste à côté de {robot} en diagonale, sans personne d'autre dans ma pièce. »", regles: [{ t: "diag", p: "pinceau", q: "robot" }, { t: "seul", p: "pinceau" }] },
        { id: "musique", nom: "La boîte à musique", role: "victime", indice: "Retrouvée dans la première colonne.", regles: [{ t: "colonne", p: "musique", v: 0 }] }
      ]
    },
    {
      id: "marionnette", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "La marionnette emmêlée",
      recit: "Les fils de la marionnette ont été emmêlés. Qui était seul avec elle ?",
      pieces: { P: "Atelier de peinture", C: "Couloir", M: "Atelier de montage", E: "Entrepôt des jouets", D: "Dortoir des lutins", R: "Réfectoire", S: "Bureau du chef lutin" },
      plan: ["PPPPCMMM", "PPPPCMMM", "PPPPCMMM", "CCCCCCCC", "EEEECDDD", "EEEECDDD", "RRRRCSSS", "RRRRCSSS"],
      meubles: ["E..H.W.W", "........", "T......Q", "........", "X.......", "X....H.R", "...T...D", "H...S..."],
      persos: [
        { id: "marteau", nom: "M. Marteau", role: "suspect", indice: "« J'étais plus à l'ouest que {colle} et juste à côté de {train} en diagonale. »", regles: [{ t: "ouest", p: "marteau", q: "colle" }, { t: "diag", p: "marteau", q: "train" }] },
        { id: "peluche", nom: "Mlle Peluche", role: "suspect", indice: "« Je n'étais pas dans l'atelier de montage. »", regles: [{ t: "pasPiece", p: "peluche", v: "M" }] },
        { id: "robot", nom: "Dr Robot", role: "suspect", indice: "« J'étais dans la première colonne. »", regles: [{ t: "colonne", p: "robot", v: 0 }] },
        { id: "colle", nom: "Mme Colle", role: "suspect", indice: "« J'étais à côté d'un établi et dans la même pièce que {train}. »", regles: [{ t: "voisin", p: "colle", m: "W" }, { t: "meme", p: "colle", q: "train" }] },
        { id: "ruban", nom: "Mlle Ruban", role: "suspect", indice: "« J'étais à côté des cartons de cadeaux. »", regles: [{ t: "voisin", p: "ruban", m: "X" }] },
        { id: "pinceau", nom: "M. Pinceau", role: "suspect", indice: "« J'étais dans le réfectoire. »", regles: [{ t: "piece", p: "pinceau", v: "R" }] },
        { id: "train", nom: "M. Petit-Train", role: "suspect", indice: "« J'étais à côté d'un établi, mais pas dans la même pièce que la marionnette. »", regles: [{ t: "voisin", p: "train", m: "W" }, { t: "pasMeme", p: "train", q: "marionnette" }] },
        { id: "marionnette", nom: "La marionnette", role: "victime", indice: "Retrouvée plus au nord que {peluche} et juste à côté de {marteau} en diagonale.", regles: [{ t: "nord", p: "marionnette", q: "peluche" }, { t: "diag", p: "marionnette", q: "marteau" }] }
      ]
    },
    {
      id: "grelot", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "Le grelot qui ne sonne plus",
      recit: "Le grelot du traîneau a quitté son harnais. Qui était seul avec lui ?",
      pieces: { B: "Bureau du Père Noël", I: "Village d'igloos", S: "Sentier enneigé", E: "Écurie des rennes", O: "Observatoire" },
      plan: ["BBBBII", "BBBBII", "SSSSII", "EESSOO", "EESSOO", "EESSOO"],
      meubles: ["Z...U.", "..Z...", "......", "Y....E", "......", "H..S.R"],
      persos: [
        { id: "pingouin", nom: "M. Pingouin", role: "suspect", indice: "« J'étais dans l'observatoire. »", regles: [{ t: "piece", p: "pingouin", v: "O" }] },
        { id: "ourse", nom: "Mme Ourse", role: "suspect", indice: "« J'étais à côté du sapin. »", regles: [{ t: "voisin", p: "ourse", m: "S" }] },
        { id: "renne", nom: "Dr Renne", role: "suspect", indice: "« J'étais dans la même pièce que {bonhomme}. »", regles: [{ t: "meme", p: "renne", q: "bonhomme" }] },
        { id: "phoque", nom: "Mlle Phoque", role: "suspect", indice: "« J'étais à côté d'un bloc de glace. »", regles: [{ t: "voisin", p: "phoque", m: "Z" }] },
        { id: "bonhomme", nom: "M. Bonhomme de neige", role: "suspect", indice: "« J'étais juste à côté du grelot, en diagonale. »", regles: [{ t: "diag", p: "bonhomme", q: "grelot" }] },
        { id: "grelot", nom: "Le grelot", role: "victime", indice: "Retrouvé dans la première colonne.", regles: [{ t: "colonne", p: "grelot", v: 0 }] }
      ]
    },
    {
      id: "carte", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "La carte des étoiles égarée",
      recit: "La carte des étoiles a disparu juste avant la tournée. Qui était seul avec elle ?",
      pieces: { O: "Observatoire", B: "Bureau du Père Noël", S: "Sentier enneigé", P: "Patinoire", G: "Grotte de glace" },
      plan: ["OOBBBB", "OOBBBB", "OOSSSS", "PPSGGG", "PPSGGG", "PPSSSS"],
      meubles: ["E....N", "..H...", "Z.....", ".Y....", "....Z.", "...S.."],
      persos: [
        { id: "pingouin", nom: "M. Pingouin", role: "suspect", indice: "« J'étais plus au nord que {bonhomme}. »", regles: [{ t: "nord", p: "pingouin", q: "bonhomme" }] },
        { id: "ourse", nom: "Mme Ourse", role: "suspect", indice: "« J'étais sur la première ligne. »", regles: [{ t: "ligne", p: "ourse", v: 0 }] },
        { id: "renne", nom: "Dr Renne", role: "suspect", indice: "« J'étais dans la même pièce que {bonhomme}. »", regles: [{ t: "meme", p: "renne", q: "bonhomme" }] },
        { id: "phoque", nom: "Mlle Phoque", role: "suspect", indice: "« J'étais dans la dernière colonne. »", regles: [{ t: "colonne", p: "phoque", v: -1 }] },
        { id: "bonhomme", nom: "M. Bonhomme de neige", role: "suspect", indice: "« J'étais juste à côté de la carte des étoiles, en diagonale. »", regles: [{ t: "diag", p: "bonhomme", q: "carte" }] },
        { id: "carte", nom: "La carte des étoiles", role: "victime", indice: "Retrouvée juste à côté de {phoque}, en diagonale.", regles: [{ t: "diag", p: "carte", q: "phoque" }] }
      ]
    },
    {
      id: "lanterne", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "La lanterne polaire éteinte",
      recit: "La lanterne polaire a été soufflée. Qui était seul avec elle ?",
      pieces: { E: "Écurie des rennes", S: "Sentier enneigé", B: "Bureau du Père Noël", I: "Village d'igloos", P: "Patinoire", O: "Observatoire" },
      plan: ["EEESBBB", "EEESBBB", "EEESSSS", "SSSSIII", "PPPSIII", "PPPSIII", "PPPSOOO"],
      meubles: ["Y.....N", ".......", "H......", ".....U.", "Z......", "..Z...U", "...S.T."],
      persos: [
        { id: "pingouin", nom: "M. Pingouin", role: "suspect", indice: "« J'étais dans le bureau du Père Noël, sans personne d'autre. »", regles: [{ t: "seul", p: "pingouin" }, { t: "piece", p: "pingouin", v: "B" }] },
        { id: "ourse", nom: "Mme Ourse", role: "suspect", indice: "« J'étais dans la même pièce que {bonhomme}. »", regles: [{ t: "meme", p: "ourse", q: "bonhomme" }] },
        { id: "renne", nom: "Dr Renne", role: "suspect", indice: "« J'étais à côté du sapin. »", regles: [{ t: "voisin", p: "renne", m: "S" }] },
        { id: "phoque", nom: "Mlle Phoque", role: "suspect", indice: "« J'étais plus à l'ouest que la lanterne polaire et que {ourse}. »", regles: [{ t: "ouest", p: "phoque", q: "lanterne" }, { t: "ouest", p: "phoque", q: "ourse" }] },
        { id: "bonhomme", nom: "M. Bonhomme de neige", role: "suspect", indice: "« J'étais plus au nord que {ourse}. »", regles: [{ t: "nord", p: "bonhomme", q: "ourse" }] },
        { id: "morse", nom: "M. Morse", role: "suspect", indice: "« J'étais à côté de la table. »", regles: [{ t: "voisin", p: "morse", m: "T" }] },
        { id: "lanterne", nom: "La lanterne polaire", role: "victime", indice: "Retrouvée juste à côté de {morse} en diagonale et dans la dernière colonne.", regles: [{ t: "diag", p: "lanterne", q: "morse" }, { t: "colonne", p: "lanterne", v: -1 }] }
      ]
    },
    {
      id: "boussole", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "La boussole déboussolée",
      recit: "La boussole du Père Noël indique le sud. Qui était seul avec elle ?",
      pieces: { B: "Bureau du Père Noël", S: "Sentier enneigé", I: "Village d'igloos", E: "Écurie des rennes", O: "Observatoire", G: "Grotte de glace", P: "Patinoire" },
      plan: ["BBBBSIII", "BBBBSIII", "BBBBSIII", "SSSSSSSS", "EEESOOOO", "EEESOOOO", "GGGSPPPP", "GGGSPPPP"],
      meubles: ["N..D..U.", ".H......", "E......U", "........", "Y.......", ".....T..", "Z.Z.....", ".......Y"],
      persos: [
        { id: "pingouin", nom: "M. Pingouin", role: "suspect", indice: "« J'étais plus au nord que {harfang}, sans personne d'autre dans ma pièce. »", regles: [{ t: "seul", p: "pingouin" }, { t: "nord", p: "pingouin", q: "harfang" }] },
        { id: "ourse", nom: "Mme Ourse", role: "suspect", indice: "« J'étais dans la dernière colonne et à côté d'un traîneau. »", regles: [{ t: "colonne", p: "ourse", v: -1 }, { t: "voisin", p: "ourse", m: "Y" }] },
        { id: "renne", nom: "Dr Renne", role: "suspect", indice: "« J'étais plus au sud que la boussole du Père Noël. »", regles: [{ t: "sud", p: "renne", q: "boussole" }] },
        { id: "phoque", nom: "Mlle Phoque", role: "suspect", indice: "« J'étais au bord du plan et plus à l'ouest que {renne}. »", regles: [{ t: "bord", p: "phoque" }, { t: "ouest", p: "phoque", q: "renne" }] },
        { id: "bonhomme", nom: "M. Bonhomme de neige", role: "suspect", indice: "« J'étais juste à côté de {ourse} en diagonale et plus à l'est que {renne}. »", regles: [{ t: "diag", p: "bonhomme", q: "ourse" }, { t: "est", p: "bonhomme", q: "renne" }] },
        { id: "morse", nom: "M. Morse", role: "suspect", indice: "« J'étais à côté de la chaise. »", regles: [{ t: "voisin", p: "morse", m: "H" }] },
        { id: "harfang", nom: "Mme Harfang", role: "suspect", indice: "« J'étais à côté de l'étagère. »", regles: [{ t: "voisin", p: "harfang", m: "E" }] },
        { id: "boussole", nom: "La boussole", role: "victime", indice: "Retrouvée à côté d'un traîneau.", regles: [{ t: "voisin", p: "boussole", m: "Y" }] }
      ]
    },
    // Séance du 25 décembre (demande du pharmacien, 13 décembre) : la hotte du père Noël, quatre grilles de série (barème 5, 2, 2, 3).
    {
      id: "noel25", niveauNom: "Essai", niveau: 2, n: 6,
      titre: "La lettre décachetée",
      recit: "La lettre au père Noël a été décachetée avant minuit. Qui était seul avec elle ?",
      pieces: { L: "Salon", K: "Cuisine", C: "Couloir", M: "Salle à manger", E: "Chambre des enfants" },
      plan: ["LLLLKK", "LLLLKK", "CCLLKK", "MMCCCC", "MMCEEE", "MMCEEE"],
      meubles: ["N...B.", "..P...", ".....H", "T.....", "..S..R", "...H.."],
      persos: [
        { id: "bougie", nom: "Mlle Bougie", role: "suspect", indice: "« J'étais plus au sud que {chocolat}. »", regles: [{ t: "sud", p: "bougie", q: "chocolat" }] },
        { id: "marron", nom: "M. Marron", role: "suspect", indice: "« J'étais plus à l'est que {bougie}. »", regles: [{ t: "est", p: "marron", q: "bougie" }] },
        { id: "chocolat", nom: "Dr Chocolat", role: "suspect", indice: "« J'étais juste à côté de {papillote}, en diagonale. »", regles: [{ t: "diag", p: "chocolat", q: "papillote" }] },
        { id: "houx", nom: "M. Houx", role: "suspect", indice: "« J'étais dans le couloir. »", regles: [{ t: "piece", p: "houx", v: "C" }] },
        { id: "papillote", nom: "Mme Papillote", role: "suspect", indice: "« J'étais juste à côté de la lettre au père Noël, en diagonale. »", regles: [{ t: "diag", p: "papillote", q: "noel25" }] },
        { id: "noel25", nom: "La lettre au père Noël", role: "victime", indice: "Retrouvée à côté du tapis.", regles: [{ t: "voisin", p: "noel25", m: "R" }] }
      ]
    },
    {
      id: "lait25", niveauNom: "Tentative 6 x 6", niveau: 2, n: 6,
      titre: "Le verre de lait bu",
      recit: "Le verre de lait laissé au père Noël a été bu avant son passage. Qui était seul avec lui ?",
      pieces: { A: "Entrée", L: "Salon", C: "Couloir", M: "Salle à manger", E: "Chambre des enfants" },
      plan: ["AALLLL", "AALLLL", "CCCCLL", "MMMCLL", "MMMCEE", "MMMCEE"],
      meubles: [".X.S..", "....P.", "......", "T.....", "..H..R", "B...X."],
      persos: [
        { id: "bougie", nom: "Mlle Bougie", role: "suspect", indice: "« J'étais sur la première ligne. »", regles: [{ t: "ligne", p: "bougie", v: 0 }] },
        { id: "marron", nom: "M. Marron", role: "suspect", indice: "« J'étais plus à l'ouest que {bougie}. »", regles: [{ t: "ouest", p: "marron", q: "bougie" }] },
        { id: "chocolat", nom: "Dr Chocolat", role: "suspect", indice: "« J'étais juste à côté de {papillote}, en diagonale. »", regles: [{ t: "diag", p: "chocolat", q: "papillote" }] },
        { id: "houx", nom: "M. Houx", role: "suspect", indice: "« J'étais à côté du buffet. »", regles: [{ t: "voisin", p: "houx", m: "B" }] },
        { id: "papillote", nom: "Mme Papillote", role: "suspect", indice: "« J'étais dans la chambre des enfants. »", regles: [{ t: "piece", p: "papillote", v: "E" }] },
        { id: "lait25", nom: "Le verre de lait", role: "victime", indice: "Retrouvé à côté de la table.", regles: [{ t: "voisin", p: "lait25", m: "T" }] }
      ]
    },
    {
      id: "biscuits25", niveauNom: "Tentative 7 x 7", niveau: 2, n: 7,
      titre: "L'assiette de biscuits vidée",
      recit: "L'assiette de biscuits du père Noël a été vidée. Qui était seul avec elle ?",
      pieces: { L: "Salon", C: "Couloir", M: "Salle à manger", K: "Cuisine", E: "Chambre des enfants", V: "Véranda", G: "Grenier" },
      plan: ["LLLLCMM", "LLLLCMM", "LLLLCMM", "CCCCCCC", "KKKCEEE", "KKKCEEE", "VVVCGGG"],
      meubles: ["N..S..T", ".P.....", "......B", ".......", "B......", "..H..R.", "Y.....X"],
      persos: [
        { id: "bougie", nom: "Mlle Bougie", role: "suspect", indice: "« J'étais plus au sud que {chocolat} et à côté du traîneau. »", regles: [{ t: "sud", p: "bougie", q: "chocolat" }, { t: "voisin", p: "bougie", m: "Y" }] },
        { id: "marron", nom: "M. Marron", role: "suspect", indice: "« J'étais à côté des cartons de cadeaux et dans le grenier. »", regles: [{ t: "voisin", p: "marron", m: "X" }, { t: "piece", p: "marron", v: "G" }] },
        { id: "chocolat", nom: "Dr Chocolat", role: "suspect", indice: "« J'étais dans la même pièce que {bougie} et juste à côté de {bougie} en diagonale. »", regles: [{ t: "meme", p: "chocolat", q: "bougie" }, { t: "diag", p: "chocolat", q: "bougie" }] },
        { id: "houx", nom: "M. Houx", role: "suspect", indice: "« J'étais dans le salon, sans personne d'autre. »", regles: [{ t: "seul", p: "houx" }, { t: "piece", p: "houx", v: "L" }] },
        { id: "papillote", nom: "Mme Papillote", role: "suspect", indice: "« Je n'étais pas dans la même pièce que {nougat}, et j'étais plus à l'est que {houx}. »", regles: [{ t: "pasMeme", p: "papillote", q: "nougat" }, { t: "est", p: "papillote", q: "houx" }] },
        { id: "nougat", nom: "M. Nougat", role: "suspect", indice: "« J'étais sur la première ligne. »", regles: [{ t: "ligne", p: "nougat", v: 0 }] },
        { id: "biscuits25", nom: "L'assiette de biscuits", role: "victime", indice: "Retrouvée plus à l'est que {houx} et hors de la pièce de {bougie}.", regles: [{ t: "est", p: "biscuits25", q: "houx" }, { t: "pasMeme", p: "biscuits25", q: "bougie" }] }
      ]
    },
    {
      id: "carotte25", niveauNom: "Tentative 8 x 8", niveau: 3, n: 8,
      titre: "La carotte du renne croquée",
      recit: "La carotte laissée pour le renne a été croquée. Qui était seul avec elle ?",
      pieces: { L: "Salon", C: "Couloir", M: "Salle à manger", K: "Cuisine", E: "Chambre des enfants", V: "Véranda", G: "Grenier" },
      plan: ["LLLCCMMM", "LLLCCMMM", "LLLCCMMM", "LLLCCKKK", "EEECCKKK", "EEECCVVV", "GGGCCVVV", "GGGCCVVV"],
      meubles: ["N..T..B.", ".S.....P", "......H.", "P....E..", ".Q...X..", "X......E", "...Y...T", ".R..H..Y"],
      persos: [
        { id: "bougie", nom: "Mlle Bougie", role: "suspect", indice: "« J'étais à côté d'une chaise. »", regles: [{ t: "voisin", p: "bougie", m: "H" }] },
        { id: "marron", nom: "M. Marron", role: "suspect", indice: "« J'étais plus au nord que {bougie} et juste à côté de {chocolat} en diagonale. »", regles: [{ t: "nord", p: "marron", q: "bougie" }, { t: "diag", p: "marron", q: "chocolat" }] },
        { id: "chocolat", nom: "Dr Chocolat", role: "suspect", indice: "« J'étais dans le salon. »", regles: [{ t: "piece", p: "chocolat", v: "L" }] },
        { id: "houx", nom: "M. Houx", role: "suspect", indice: "« J'étais à côté des cartons de cadeaux. »", regles: [{ t: "voisin", p: "houx", m: "X" }] },
        { id: "papillote", nom: "Mme Papillote", role: "suspect", indice: "« J'étais sur la première ligne. »", regles: [{ t: "ligne", p: "papillote", v: 0 }] },
        { id: "nougat", nom: "M. Nougat", role: "suspect", indice: "« J'étais juste à côté de la carotte du renne, en diagonale. »", regles: [{ t: "diag", p: "nougat", q: "carotte25" }] },
        { id: "couronne", nom: "Mme Couronne", role: "suspect", indice: "« J'étais plus à l'est que la carotte du renne. »", regles: [{ t: "est", p: "couronne", q: "carotte25" }] },
        { id: "carotte25", nom: "La carotte du renne", role: "victime", indice: "Retrouvée plus au sud que {nougat} et dans la salle à manger.", regles: [{ t: "sud", p: "carotte25", q: "nougat" }, { t: "piece", p: "carotte25", v: "M" }] }
      ]
    },
    {
      id: "hotte25", niveauNom: "Tentative 8 x 8 experte", niveau: 3, n: 8,
      titre: "La hotte vidée",
      recit: "La hotte du père Noël a été retrouvée vide, la veille de la tournée. Qui était seul avec elle ?",
      pieces: { M: "Salle à manger", L: "Salon", C: "Couloir", K: "Cuisine", E: "Chambre des enfants", V: "Véranda", G: "Grenier" },
      plan: ["MMMMMLLL", "MMMMMLLL", "CCCCCLLL", "KKKCCCCC", "KKKCEEEE", "VVVCEEEE", "VVVCGGGG", "VVVCGGGG"],
      meubles: ["T...B..N", ".H.....S", "........", "B.......", ".....P..", "Y......R", ".......X", ".X..H..."],
      persos: [
        { id: "bougie", nom: "Mlle Bougie", role: "suspect", indice: "« J'étais dans la dernière colonne et dans la même pièce que {papillote}. »", regles: [{ t: "colonne", p: "bougie", v: -1 }, { t: "meme", p: "bougie", q: "papillote" }] },
        { id: "marron", nom: "M. Marron", role: "suspect", indice: "« Je n'étais pas dans la chambre des enfants, et j'étais sur la dernière ligne. »", regles: [{ t: "pasPiece", p: "marron", v: "E" }, { t: "ligne", p: "marron", v: -1 }] },
        { id: "chocolat", nom: "Dr Chocolat", role: "suspect", indice: "« J'étais dans le salon. »", regles: [{ t: "piece", p: "chocolat", v: "L" }] },
        { id: "houx", nom: "M. Houx", role: "suspect", indice: "« J'étais juste à côté de {bougie} en diagonale et dans la chambre des enfants. »", regles: [{ t: "diag", p: "houx", q: "bougie" }, { t: "piece", p: "houx", v: "E" }] },
        { id: "papillote", nom: "Mme Papillote", role: "suspect", indice: "« J'étais à côté d'une chaise, mais pas dans la même pièce que la hotte du père Noël. »", regles: [{ t: "voisin", p: "papillote", m: "H" }, { t: "pasMeme", p: "papillote", q: "hotte25" }] },
        { id: "nougat", nom: "M. Nougat", role: "suspect", indice: "« J'étais plus au sud que {chocolat} et plus au nord que {papillote}. »", regles: [{ t: "sud", p: "nougat", q: "chocolat" }, { t: "nord", p: "nougat", q: "papillote" }] },
        { id: "couronne", nom: "Mme Couronne", role: "suspect", indice: "« J'étais plus à l'ouest que {marron}. »", regles: [{ t: "ouest", p: "couronne", q: "marron" }] },
        { id: "hotte25", nom: "La hotte du père Noël", role: "victime", indice: "Retrouvée à côté du traîneau.", regles: [{ t: "voisin", p: "hotte25", m: "Y" }] }
      ]
    }
  ];
  // Chaîne (décision du 30 novembre) : tentative 6 x 6 obligatoire d'abord, puis 7 x 7 et 8 x 8, chacune ouverte dès que la précédente est déposée (depuis le 13 décembre, même fausse).
  const RESERVE = [];
  // Séances (une par goutte du sapin) : grille d'essai, jamais déposée, puis la série dans l'ordre (5 points, +2, +2).
  const SEANCES = {
    1: { essai: "pion6", serie: ["ballotin", "guirlande", "buche"] },
    6: { essai: "liste", serie: ["bascule", "musique", "marionnette"] },
    11: { essai: "sablier", serie: ["tampon", "clementines", "calendrier"] },
    15: { essai: "grelot", serie: ["carte", "lanterne", "boussole"] },
    20: { essai: "bonnet", serie: ["boule", "cadeau", "epices"] },
    25: { essai: "noel25", serie: ["lait25", "biscuits25", "carotte25", "hotte25"] }
  };
  const seance = j => [SEANCES[j].essai].concat(SEANCES[j].serie).map(id => GRILLES.find(g => g.id === id));
  // ==== Fin des grilles ====

  if (typeof module === "object" && module.exports) { module.exports = Object.assign({ GRILLES, RESERVE, SEANCES }, NOYAU); return; }

  // ==== Page ====
  const NOM = "Meurtre sous la hotte";
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fr = s => h(s).replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");
  const reduit = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  // Personnages : objets du préparatoire personnifiés, dessinés en SVG (viewBox 40 x 40). Couleur propre à chacun.
  const L = "#26076D";
  const visage = (x, y, e) => '<g class="ct-yeux"><circle cx="' + (x - e) + '" cy="' + y + '" r="1.3" fill="' + L + '"/><circle cx="' + (x + e) + '" cy="' + y + '" r="1.3" fill="' + L + '"/></g><path d="M' + (x - 2.4) + " " + (y + 3) + "q2.4 2.2 4.8 0" + '" fill="none" stroke="' + L + '" stroke-width="1.3" stroke-linecap="round"/>';
  const T = 'stroke="' + L + '" stroke-width="2" stroke-linejoin="round"';
  const DESSINS = {
    pipette: '<circle cx="20" cy="9" r="6.5" fill="#E5B4D9" ' + T + '/><rect x="14.5" y="14.5" width="11" height="3.5" rx="1" fill="' + L + '"/><path d="M15.5 18h9v13l-4.5 6-4.5-6z" fill="#FFFBF2" ' + T + '/><path d="M16.5 29h7l-3.5 5z" fill="#E5B4D9"/>' + visage(20, 22, 2.3),
    spatule: '<rect x="17.5" y="21" width="5" height="16" rx="2.5" fill="#ECD567" ' + T + '/><ellipse cx="20" cy="13" rx="9" ry="10" fill="#ECD567" ' + T + '/>' + visage(20, 12, 3),
    ampoule: '<path d="M18 4.5h4v3l-1 1.5v4.5c4 1 8 3.5 8 9v8a6.5 6.5 0 0 1-6.5 6.5h-5A6.5 6.5 0 0 1 11 30.5v-8c0-5.5 4-8 8-9V9l-1-1.5z" fill="#FFFBF2" ' + T + '/><path d="M12 27h16v3.5a5.5 5.5 0 0 1-5.5 5.5h-5a5.5 5.5 0 0 1-5.5-5.5z" fill="#EC7739"/>' + visage(20, 19.5, 2.8),
    bouchon: '<path d="M10 10h20l-3 25H13z" fill="#C98A5A" ' + T + '/><ellipse cx="20" cy="10" rx="10" ry="3" fill="#DDA77C" ' + T + '/><circle cx="15" cy="29" r="1" fill="#8B5A35"/><circle cx="25" cy="27" r=".9" fill="#8B5A35"/><circle cx="22" cy="32" r=".8" fill="#8B5A35"/>' + visage(20, 19, 3),
    compresse: '<path d="M6 8h22l6 6v20H6z" fill="#FFFBF2" ' + T + '/><path d="M6 13.5h28M6 19h28M6 24.5h28M6 30h28M11.5 8v26M17 8v26M22.5 8v26M28 8v26" stroke="#C9B8F0" stroke-width="1"/><path d="M28 8v6h6z" fill="#E5B4D9" ' + T + '/>' + visage(19, 20, 3.2),
    godet: '<path d="M10 11h20l-2.5 24h-15z" fill="#C9B8F0" ' + T + '/><path d="M25 16h3M25.5 21h2.5M26 26h2" stroke="' + L + '" stroke-width="1.4" stroke-linecap="round"/><path d="M9 11h22" stroke="' + L + '" stroke-width="3" stroke-linecap="round"/>' + visage(19, 20, 2.8),
    eprouvette: '<rect x="14.5" y="6" width="11" height="31" rx="5.5" fill="#FFFBF2" ' + T + '/><path d="M15.5 21h9v10.5a4.5 4.5 0 0 1-9 0z" fill="#7FC8A9"/><rect x="12.5" y="4" width="15" height="4" rx="2" fill="#FFFBF2" ' + T + '/>' + visage(20, 15, 2.3),
    ballotin: '<rect x="7" y="15" width="26" height="20" rx="2" fill="#EC7739" ' + T + '/><rect x="5.5" y="11.5" width="29" height="6.5" rx="1.5" fill="#E5B4D9" ' + T + '/><rect x="18" y="11.5" width="4" height="23.5" fill="#ECD567" stroke="' + L + '" stroke-width="1.2"/><path d="M20 11c-3-5-9-5-8-1s6 2 8 1c2 1 7 3 8-1s-5-4-8 1z" fill="#ECD567" ' + T + '/>',
    guirlande: '<path d="M3 13c6 9 11 9 17 0s11-9 17 0" fill="none" stroke="#1C7454" stroke-width="3.2" stroke-linecap="round"/><path d="M3 13c6 9 11 9 17 0s11-9 17 0" fill="none" stroke="#ECD567" stroke-width="1" stroke-dasharray="1.5 3" stroke-linecap="round"/><circle cx="8" cy="22" r="3.4" fill="#EC7739" ' + T + '/><circle cx="20" cy="14" r="3.4" fill="#E5B4D9" ' + T + '/><circle cx="31" cy="22" r="3.4" fill="#ECD567" ' + T + '/><path d="M6 30c5 6 9 6 14 0s9-6 14 0" fill="none" stroke="#1C7454" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="31" r="2.6" fill="#AE3A2C" stroke="#26076D" stroke-width="1.4"/>',
    pion: '<path d="M13 34c0-8 3.5-12 7-14 3.5 2 7 6 7 14z" fill="#ECD567" ' + T + '/><circle cx="20" cy="12.5" r="6.5" fill="#ECD567" ' + T + '/><rect x="10" y="32" width="20" height="5" rx="2.5" fill="#ECD567" ' + T + '/>',
    buche: '<rect x="4" y="15" width="30" height="16" rx="8" fill="#A0673F" ' + T + '/><path d="M8 15.5c2 3 4 0 6 2.5s3-1 5 1.5 3-1.5 5 .5 3-2 5 0" fill="none" stroke="#FFFBF2" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="30" cy="23" rx="4.5" ry="7.5" fill="#E8C9A0" ' + T + '/><path d="M30 20.5a2.2 2.2 0 1 1-1.6 3.8a3.4 3.4 0 1 1 4.7-4" fill="none" stroke="#A0673F" stroke-width="1.1"/><path d="M14 13c-2-3-5-2-6 0 3 0 4 1 6 0zm0 0c1-3 4-4 6-2-2 1-3 2-6 2z" fill="#1C7454" stroke="' + L + '" stroke-width="1"/><circle cx="14" cy="12.5" r="1.6" fill="#AE3A2C"/>',
    sablier: '<rect x="9" y="4" width="22" height="4" rx="1.5" fill="#A0673F" ' + T + '/><rect x="9" y="32" width="22" height="4" rx="1.5" fill="#A0673F" ' + T + '/><path d="M12 8h16c0 7-6 9-6 12s6 5 6 12H12c0-7 6-9 6-12s-6-5-6-12z" fill="#FFFBF2" ' + T + '/><path d="M15 12h10c-1 3-4 4-5 6-1-2-4-3-5-6z" fill="#ECD567"/><path d="M14.5 31c1-4 5-5 5.5-8 .5 3 4.5 4 5.5 8z" fill="#ECD567"/>',
    tampon: '<ellipse cx="20" cy="8" rx="6" ry="4.5" fill="#AE3A2C" ' + T + '/><rect x="17" y="11.5" width="6" height="9.5" fill="#A0673F" ' + T + '/><rect x="8" y="21" width="24" height="7" rx="2" fill="#26076D" ' + T + '/><rect x="6" y="28" width="28" height="6" rx="1.5" fill="#E5B4D9" ' + T + '/><path d="M11 31h18" stroke="#AE3A2C" stroke-width="1.4" stroke-linecap="round"/>',
    clementines: '<circle cx="13.5" cy="25" r="8" fill="#EC7739" ' + T + '/><circle cx="26.5" cy="25" r="8" fill="#EC7739" ' + T + '/><circle cx="20" cy="15" r="8" fill="#F39A5C" ' + T + '/><path d="M20 7c1-3 4-4 6-3-1 2-3 3-6 3z" fill="#1C7454" stroke="' + L + '" stroke-width="1"/><path d="M7 18l26 14M7 31l26-14M13 9l11 26M27 9l-11 26" stroke="#AE3A2C" stroke-width=".9" opacity=".6"/>',
    calendrier: '<rect x="5" y="6" width="30" height="29" rx="2" fill="#1C7454" ' + T + '/><path d="M5 12.5h30" stroke="' + L + '" stroke-width="2"/><circle cx="12" cy="9.3" r="1.2" fill="#ECD567"/><circle cx="28" cy="9.3" r="1.2" fill="#ECD567"/><rect x="8.0" y="15.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="16.5" y="15.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="25.0" y="15.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="8.0" y="21.5" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="16.5" y="21.5" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="25.0" y="21.5" width="6" height="4.6" rx=".8" fill="#FFFBF2" stroke="' + L + '" stroke-width="1"/><rect x="8.0" y="28.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="16.5" y="28.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="25.0" y="28.0" width="6" height="4.6" rx=".8" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><path d="M25 21.5l3.5-2.5v4.6z" fill="#ECD567" stroke="' + L + '" stroke-width="1"/>',
    bonnet: '<path d="M9 30c2-12 8-22 20-22 2 6 0 10-3 12l-1 10z" fill="#AE3A2C" ' + T + '/><rect x="7" y="28" width="23" height="7" rx="3.5" fill="#FFFBF2" ' + T + '/><circle cx="31" cy="20" r="4" fill="#FFFBF2" ' + T + '/>',
    boule: '<circle cx="20" cy="17" r="12" fill="#CFE3F0" ' + T + '/><path d="M20 9l5 8h-3l4 6H14l4-6h-3z" fill="#1C7454"/><circle cx="14" cy="13" r=".9" fill="#FFFBF2"/><circle cx="25" cy="11" r=".9" fill="#FFFBF2"/><circle cx="27" cy="19" r=".8" fill="#FFFBF2"/><circle cx="12" cy="20" r=".8" fill="#FFFBF2"/><path d="M10 28h20l2 8H8z" fill="#A0673F" ' + T + '/>',
    cadeau: '<rect x="8" y="17" width="24" height="18" rx="1.5" fill="#E5B4D9" ' + T + '/><rect x="18" y="17" width="4" height="18" fill="#ECD567" stroke="' + L + '" stroke-width="1.2"/><path d="M6 12.5l26-5.5 1.3 6-26 5.5z" fill="#EC7739" ' + T + '/><path d="M18.6 9.6l1.3 6" stroke="#ECD567" stroke-width="3"/>',
    seringue: '<rect x="13" y="2" width="14" height="3" rx="1.5" fill="#E5B4D9" ' + T + '/><rect x="18.5" y="5" width="3" height="4" fill="' + L + '"/><rect x="14.5" y="9" width="11" height="24" rx="2" fill="#FFFBF2" ' + T + '/><rect x="16" y="23" width="8" height="8.5" fill="#CFE3F0"/><path d="M20 33v5" stroke="' + L + '" stroke-width="2" stroke-linecap="round"/>' + visage(20, 15, 2.4) + '',
    gelule: '<g transform="rotate(-30 20 20)"><rect x="6" y="12" width="28" height="16" rx="8" fill="#FFFBF2" ' + T + '/><path d="M20 12h6a8 8 0 0 1 0 16h-6z" fill="#AE3A2C" ' + T + '/></g>' + visage(14.5, 21, 2.4) + '',
    mortier: '<path d="M21 3l3 16" stroke="#A0673F" stroke-width="4.5" stroke-linecap="round"/><path d="M6 18h28c0 9-6 15-14 15S6 27 6 18z" fill="#C9B8F0" ' + T + '/><rect x="13" y="32.5" width="14" height="4" rx="1.5" fill="#C9B8F0" ' + T + '/>' + visage(20, 23.5, 3) + '',
    etiquette: '<path d="M6 10h20l8 10-8 10H6z" fill="#ECD567" ' + T + '/><circle cx="27" cy="20" r="2" fill="#FFFBF2" ' + T + '/><path d="M9 26h10" stroke="' + L + '" stroke-width="1.4" stroke-linecap="round"/>' + visage(15, 17, 2.6) + '',
    poche: '<rect x="17" y="2.5" width="6" height="4.5" fill="#FFFBF2" ' + T + '/><path d="M10 7h20v22a4 4 0 0 1-4 4h-4v4.5h-4V33h-4a4 4 0 0 1-4-4z" fill="#FFFBF2" ' + T + '/><path d="M12 22h16v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 12 29z" fill="#DDEFE5"/><path d="M13 10.5h7" stroke="#AE3A2C" stroke-width="1.4" stroke-linecap="round"/>' + visage(20, 16, 3) + '',
    thermometre: '<rect x="15.5" y="3" width="9" height="27" rx="4.5" fill="#FFFBF2" ' + T + '/><rect x="18.5" y="18" width="3" height="12" fill="#AE3A2C"/><circle cx="20" cy="31.5" r="5.5" fill="#AE3A2C" ' + T + '/>' + visage(20, 10, 2.1) + '',
    mitaine: '<path d="M12 21c-5-2-7 4-3 7l3 2" fill="#AE3A2C" ' + T + '/><path d="M11 30V15a9 9 0 0 1 18 0v15z" fill="#AE3A2C" ' + T + '/><rect x="9.5" y="29" width="21" height="7" rx="2.5" fill="#FFFBF2" ' + T + '/>' + visage(20, 18, 3) + '',
    clochette: '<path d="M17 4.5h6" stroke="#AE3A2C" stroke-width="3" stroke-linecap="round"/><path d="M20 6c-7 0-10 6-10 13v6l-3 4h26l-3-4v-6c0-7-3-13-10-13z" fill="#ECD567" ' + T + '/><circle cx="20" cy="32.5" r="3" fill="#A0673F" ' + T + '/>' + visage(20, 18, 3) + '',
    sucredorge: '<path d="M15 37V14a6 6 0 0 1 12 0v4" fill="none" stroke="' + L + '" stroke-width="9" stroke-linecap="round"/><path d="M15 37V14a6 6 0 0 1 12 0v4" fill="none" stroke="#FFFBF2" stroke-width="5.5" stroke-linecap="round"/><path d="M15 37V14a6 6 0 0 1 12 0v4" fill="none" stroke="#AE3A2C" stroke-width="5.5" stroke-dasharray="2.6 3.2"/><rect x="10.5" y="20" width="9" height="9" rx="3" fill="#FFFBF2" ' + T + '/>' + visage(15, 23.5, 1.9) + '',
    chaussette: '<path d="M12 6h12v15l7 7a4.5 4.5 0 0 1-6 6.5l-11-9a6 6 0 0 1-2-5z" fill="#AE3A2C" ' + T + '/><rect x="10.5" y="3" width="15" height="7" rx="2" fill="#FFFBF2" ' + T + '/>' + visage(18, 16, 2.5) + '',
    de: '<rect x="7" y="7" width="26" height="26" rx="5" fill="#FFFBF2" ' + T + '/><circle cx="13" cy="13" r="2" fill="' + L + '"/><circle cx="27" cy="27" r="2" fill="' + L + '"/><circle cx="27" cy="13" r="2" fill="#AE3A2C"/><circle cx="13" cy="27" r="2" fill="#AE3A2C"/>' + visage(20, 19, 3) + '',
    toupie: '<path d="M20 3v7" stroke="' + L + '" stroke-width="3" stroke-linecap="round"/><path d="M6 19c0-5 6-9 14-9s14 4 14 9L20 37z" fill="#E5B4D9" ' + T + '/><path d="M8 22h24" stroke="#ECD567" stroke-width="2.5"/>' + visage(20, 16, 3) + '',
    flocon: '<path d="M20 3v34M5.3 11.5l29.4 17M5.3 28.5l29.4-17" stroke="#7FB4E0" stroke-width="3.2" stroke-linecap="round"/><circle cx="20" cy="20" r="8.5" fill="#FFFBF2" ' + T + '/>' + visage(20, 19, 2.6) + '',
    cassenoisette: '<rect x="12" y="3.5" width="16" height="9" rx="2" fill="#26076D" ' + T + '/><rect x="12" y="12.5" width="16" height="12" fill="#F6D2B5" ' + T + '/><rect x="11" y="24.5" width="18" height="12" rx="2" fill="#AE3A2C" ' + T + '/><path d="M14.5 23h11" stroke="#FFFBF2" stroke-width="2"/><path d="M20 24.5v12" stroke="#ECD567" stroke-width="1.6"/>' + visage(20, 16.5, 3) + '',
    epices: '<circle cx="20" cy="10" r="6" fill="#C98A5A" ' + T + '/><path d="M14 17h12l7 4-2 4-5-2v5l4 8-4 2-6-7-6 7-4-2 4-8v-5l-5 2-2-4z" fill="#C98A5A" ' + T + '/><path d="M17.6 9h.1M22.4 9h.1" stroke="' + L + '" stroke-width="2" stroke-linecap="round"/><path d="M17.5 12.4q2.5 2 5 0" fill="none" stroke="#FFFBF2" stroke-width="1.2" stroke-linecap="round"/><circle cx="20" cy="22" r="1" fill="#FFFBF2"/><circle cx="20" cy="26" r="1" fill="#FFFBF2"/>',
    // Séances du 6 (atelier des lutins) et du 15 décembre (pôle Nord)
    marteau: '<rect x="17.5" y="15" width="5" height="22" rx="2" fill="#A0673F" ' + T + '/><rect x="6" y="4" width="28" height="13" rx="2.5" fill="#B8C4D0" ' + T + '/>' + visage(20, 9.5, 3.2) + '',
    peluche: '<circle cx="11" cy="8.5" r="4.5" fill="#C98A5A" ' + T + '/><circle cx="29" cy="8.5" r="4.5" fill="#C98A5A" ' + T + '/><ellipse cx="20" cy="31" rx="10.5" ry="6.5" fill="#C98A5A" ' + T + '/><circle cx="20" cy="17" r="11" fill="#C98A5A" ' + T + '/><ellipse cx="20" cy="21" rx="5" ry="3.6" fill="#F6D2B5"/>' + visage(20, 15.5, 3.6) + '',
    robot: '<path d="M20 3v4" stroke="' + L + '" stroke-width="2"/><circle cx="20" cy="3" r="2" fill="#AE3A2C" ' + T + '/><rect x="9" y="7" width="22" height="15" rx="3" fill="#B8C4D0" ' + T + '/><rect x="11" y="23" width="18" height="13" rx="2" fill="#7FB4E0" ' + T + '/><circle cx="20" cy="29.5" r="2.5" fill="#ECD567" ' + T + '/>' + visage(20, 12.5, 4) + '',
    colle: '<rect x="12" y="4" width="16" height="6" rx="1.5" fill="#EC7739" ' + T + '/><path d="M10 10h20v22a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z" fill="#FFFBF2" ' + T + '/><path d="M11 27h18v5a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill="#ECD567"/>' + visage(20, 17, 3) + '',
    ruban: '<path d="M17 22l-4 14M23 22l4 14" stroke="#AE3A2C" stroke-width="4" stroke-linecap="round"/><path d="M20 20L5 10v20z" fill="#AE3A2C" ' + T + '/><path d="M20 20l15-10v20z" fill="#AE3A2C" ' + T + '/><circle cx="20" cy="20" r="7" fill="#E5B4D9" ' + T + '/>' + visage(20, 18.5, 2.4) + '',
    pinceau: '<path d="M14.5 14c0-6 2.5-11 5.5-12 3 1 5.5 6 5.5 12z" fill="#7FC8A9" ' + T + '/><rect x="14" y="13.5" width="12" height="5" fill="#B8C4D0" ' + T + '/><rect x="15.5" y="18.5" width="9" height="18" rx="3" fill="#EC7739" ' + T + '/>' + visage(20, 24, 2.1) + '',
    train: '<rect x="5" y="15" width="18" height="14" rx="2" fill="#AE3A2C" ' + T + '/><rect x="8" y="8" width="5" height="7" fill="' + L + '"/><rect x="20" y="8" width="14" height="21" rx="2" fill="#1C7454" ' + T + '/><circle cx="11" cy="31.5" r="4" fill="#ECD567" ' + T + '/><circle cx="27" cy="31.5" r="4" fill="#ECD567" ' + T + '/>' + visage(27, 15.5, 2.8) + '',
    liste: '<rect x="10" y="7" width="20" height="26" fill="#FFF1CF" ' + T + '/><rect x="7" y="4" width="26" height="5" rx="2.5" fill="#E8C98A" ' + T + '/><rect x="7" y="31" width="26" height="5" rx="2.5" fill="#E8C98A" ' + T + '/><path d="M14 14h12M14 18h12M14 22h8M14 26h6" stroke="' + L + '" stroke-width="1.4" stroke-linecap="round"/><path d="M23 26l2 2 4-5" fill="none" stroke="#1C7454" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    bascule: '<path d="M4 29q16 11 32 0" fill="none" stroke="#A0673F" stroke-width="3.5" stroke-linecap="round"/><path d="M13 32v-7M27 32v-7" stroke="' + L + '" stroke-width="2.4"/><path d="M10 20l-4 5" stroke="#AE3A2C" stroke-width="2.6" stroke-linecap="round"/><rect x="9" y="17" width="21" height="9" rx="4" fill="#E5B4D9" ' + T + '/><path d="M25 19l2-11 7 3-2 5h-3" fill="#E5B4D9" ' + T + '/><path d="M27 8.5l-3 7" stroke="#AE3A2C" stroke-width="2.4" stroke-linecap="round"/>',
    musique: '<path d="M9 21L12 8h16l3 13" fill="#ECD567" ' + T + '/><path d="M21 10v8" stroke="' + L + '" stroke-width="1.8"/><ellipse cx="19" cy="18.5" rx="2.4" ry="1.8" fill="' + L + '"/><path d="M21 10l4 1.6" stroke="' + L + '" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="21" width="26" height="14" rx="1.5" fill="#7FC8A9" ' + T + '/><path d="M33 27h3v-4" fill="none" stroke="' + L + '" stroke-width="2" stroke-linecap="round"/><path d="M11 28h18" stroke="#FFFBF2" stroke-width="1.6"/>',
    marionnette: '<path d="M7 4h26M20 4v3" stroke="#A0673F" stroke-width="2.6" stroke-linecap="round"/><path d="M9 4v19M31 4v19M20 6v2" stroke="' + L + '" stroke-width=".8"/><path d="M14 18l-5 5M26 18l5 5M17 27l-2 9M23 27l2 9" stroke="' + L + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="20" cy="12" r="5" fill="#F6D2B5" ' + T + '/><path d="M14 17h12l-2 10h-8z" fill="#AE3A2C" ' + T + '/>',
    pingouin: '<path d="M14 37h5M21 37h5" stroke="#EC7739" stroke-width="2.8" stroke-linecap="round"/><ellipse cx="20" cy="21" rx="12" ry="15" fill="' + L + '" ' + T + '/><ellipse cx="20" cy="23" rx="8" ry="12" fill="#FFFBF2"/><g class="ct-yeux"><circle cx="17" cy="15" r="1.3" fill="' + L + '"/><circle cx="23" cy="15" r="1.3" fill="' + L + '"/></g><path d="M17.5 17.5h5l-2.5 3z" fill="#EC7739"/>',
    ourse: '<circle cx="11" cy="9" r="4.5" fill="#FFFBF2" ' + T + '/><circle cx="29" cy="9" r="4.5" fill="#FFFBF2" ' + T + '/><ellipse cx="20" cy="31" rx="11" ry="6" fill="#FFFBF2" ' + T + '/><path d="M11 26h18" stroke="#AE3A2C" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="16.5" r="10.5" fill="#FFFBF2" ' + T + '/><ellipse cx="20" cy="20.5" rx="4.5" ry="3.2" fill="#E9E3FA"/>' + visage(20, 15, 3.6) + '',
    renne: '<path d="M14 11L9 3M9 3L5.5 4M11 6.5L7 8M26 11l5-8M31 3l3.5 1M29 6.5l4 1.5" stroke="#A0673F" stroke-width="2.4" stroke-linecap="round" fill="none"/><ellipse cx="20" cy="22" rx="10" ry="13" fill="#C98A5A" ' + T + '/><ellipse cx="20" cy="30" rx="6" ry="4.5" fill="#F6D2B5"/><circle cx="20" cy="28" r="2" fill="' + L + '"/>' + visage(20, 17.5, 3.6) + '',
    phoque: '<path d="M6 30c0-12 6-22 14-22s12 8 12 16c0 5-3 9-8 10H10c-2 0-4-2-4-4z" fill="#B8C4D0" ' + T + '/><path d="M25 33l8 4-2-7" fill="#B8C4D0" ' + T + '/><path d="M12 22l-4-1M12 24H8M30 22l4-1M30 24h4" stroke="' + L + '" stroke-width="1" stroke-linecap="round"/>' + visage(21, 17, 3) + '',
    bonhomme: '<circle cx="20" cy="28.5" r="8.5" fill="#FFFBF2" ' + T + '/><circle cx="20" cy="13.5" r="7" fill="#FFFBF2" ' + T + '/><rect x="14" y="1.5" width="12" height="6" rx="1" fill="' + L + '"/><path d="M11 7.5h18" stroke="' + L + '" stroke-width="2.4" stroke-linecap="round"/><path d="M13 20.5h14" stroke="#AE3A2C" stroke-width="3" stroke-linecap="round"/><g class="ct-yeux"><circle cx="17.5" cy="12" r="1.3" fill="' + L + '"/><circle cx="22.5" cy="12" r="1.3" fill="' + L + '"/></g><path d="M20 14.5l5 1.5-5 1z" fill="#EC7739"/><circle cx="20" cy="27" r="1.2" fill="' + L + '"/><circle cx="20" cy="31" r="1.2" fill="' + L + '"/>',
    morse: '<path d="M7 36c-2-14 4-28 13-28s15 14 13 28z" fill="#A0673F" ' + T + '/><ellipse cx="20" cy="22" rx="7.5" ry="5" fill="#C98A5A"/><path d="M17 25v8M23 25v8" stroke="#FFFBF2" stroke-width="2.6" stroke-linecap="round"/><path d="M13 21h-4M13 23.5H9M27 21h4M27 23.5h4" stroke="' + L + '" stroke-width="1" stroke-linecap="round"/><g class="ct-yeux"><circle cx="16.5" cy="15" r="1.3" fill="' + L + '"/><circle cx="23.5" cy="15" r="1.3" fill="' + L + '"/></g>',
    harfang: '<path d="M9 14l3-8 5 5h6l5-5 3 8v14c0 6-5 9-11 9S9 34 9 28z" fill="#FFFBF2" ' + T + '/><circle cx="15.5" cy="16" r="4" fill="#ECD567" ' + T + '/><circle cx="24.5" cy="16" r="4" fill="#ECD567" ' + T + '/><g class="ct-yeux"><circle cx="15.5" cy="16" r="1.6" fill="' + L + '"/><circle cx="24.5" cy="16" r="1.6" fill="' + L + '"/></g><path d="M18.5 20.5l1.5 3 1.5-3z" fill="' + L + '"/><path d="M14 28h2M19 31h2M24 27h2" stroke="' + L + '" stroke-width="1.2" stroke-linecap="round"/>',
    grelot: '<rect x="16.5" y="3" width="7" height="6" rx="2" fill="#AE3A2C" ' + T + '/><circle cx="20" cy="22" r="13" fill="#ECD567" ' + T + '/><path d="M7.5 19.5h25" stroke="' + L + '" stroke-width="1.6"/><circle cx="20" cy="27" r="2.5" fill="' + L + '"/><path d="M20 29v4" stroke="' + L + '" stroke-width="2" stroke-linecap="round"/>',
    carte: '<path d="M5 9l10-3 10 3 10-3v25l-10 3-10-3-10 3z" fill="#2E3E8C" ' + T + '/><path d="M15 6v25M25 9v25" stroke="#FFFBF2" stroke-width="1"/><path d="M10 14l1 2.2 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3L6.7 16.5 9 16.2z" fill="#ECD567"/><path d="M20 21l9-6M20 21l9 6" stroke="#ECD567" stroke-width=".9"/><circle cx="20" cy="21" r="1.5" fill="#ECD567"/><circle cx="29" cy="15" r="1.5" fill="#ECD567"/><circle cx="29" cy="27" r="1.2" fill="#FFFBF2"/>',
    lanterne: '<path d="M15 6.5q5-6 10 0" fill="none" stroke="' + L + '" stroke-width="2"/><rect x="13" y="6" width="14" height="4" rx="1" fill="#1C7454" ' + T + '/><rect x="12" y="10" width="16" height="20" rx="2" fill="#FFF1CF" ' + T + '/><path d="M20 26.5c-3.5-2-3.5-6.5 0-11 3.5 4.5 3.5 9 0 11z" fill="#EC7739"/><rect x="11" y="30" width="18" height="5" rx="1" fill="#1C7454" ' + T + '/>',
    boussole: '<rect x="17.5" y="1.5" width="5" height="4" rx="1" fill="#A0673F" ' + T + '/><circle cx="20" cy="21" r="15" fill="#ECD567" ' + T + '/><circle cx="20" cy="21" r="11" fill="#FFFBF2" ' + T + '/><path d="M20 11l3.2 10h-6.4z" fill="#AE3A2C"/><path d="M20 31l3.2-10h-6.4z" fill="' + L + '"/><circle cx="20" cy="21" r="1.6" fill="#ECD567"/>',
    // Séance du 25 décembre : la hotte du père Noël
    bougie: '<path d="M20 2c-3 4-3 7 0 9 3-2 3-5 0-9z" fill="#EC7739" ' + T + '/><path d="M20 11v3" stroke="' + L + '" stroke-width="1.6"/><rect x="12" y="14" width="16" height="21" rx="2" fill="#FFFBF2" ' + T + '/><path d="M14 14c0 4 3 4 3 7" fill="none" stroke="#E5B4D9" stroke-width="2.4" stroke-linecap="round"/><rect x="9" y="34" width="22" height="4" rx="2" fill="#ECD567" ' + T + '/>' + visage(21, 23, 2.6) + '',
    marron: '<path d="M20 4c9 0 15 8 15 17 0 9-7 15-15 15S5 30 5 21C5 12 11 4 20 4z" fill="#C98A5A" ' + T + '/><path d="M12 9c4-3 12-3 16 0" fill="none" stroke="#FFFBF2" stroke-width="2" stroke-linecap="round"/><path d="M9 29c6 4 16 4 22 0" fill="none" stroke="#7A4A2A" stroke-width="2.4"/>' + visage(20, 19, 3.2) + '',
    chocolat: '<rect x="7" y="7" width="26" height="28" rx="3" fill="#7A4A2A" ' + T + '/><path d="M7 16h26M7 25h26M20 7v28" stroke="#5A3420" stroke-width="1.6"/><path d="M7 7h26v6H7z" fill="#ECD567" ' + T + '/><rect x="11.5" y="15" width="17" height="13" rx="3" fill="#FFFBF2" stroke="' + L + '" stroke-width="1.2"/>' + visage(20, 20.5, 3.4) + '',
    houx: '<path d="M5 22c4-1 5-6 3-9 4 1 7-1 8-4 2 3 5 4 8 3-2 3-1 7 2 9-3 1-4 5-2 8-4-1-7 1-8 4-2-3-5-4-8-3 2-3 1-6-3-8z" fill="#1C7454" ' + T + '/><circle cx="28" cy="29" r="4" fill="#AE3A2C" ' + T + '/><circle cx="33" cy="23" r="3.4" fill="#AE3A2C" ' + T + '/>' + visage(16, 19, 2.6) + '',
    papillote: '<path d="M3 13l8 4v6l-8 4z" fill="#E5B4D9" ' + T + '/><path d="M37 13l-8 4v6l8 4z" fill="#E5B4D9" ' + T + '/><rect x="10" y="11" width="20" height="18" rx="7" fill="#ECD567" ' + T + '/><path d="M14 12v16M26 12v16" stroke="#EC7739" stroke-width="1.4"/>' + visage(20, 18.5, 2.8) + '',
    nougat: '<path d="M5 15l15-8 15 8v14l-15 8-15-8z" fill="#FFFBF2" ' + T + '/><path d="M5 15l15 8 15-8M20 23v14" fill="none" stroke="' + L + '" stroke-width="1.4"/><circle cx="11" cy="24" r="1.6" fill="#1C7454"/><circle cx="14" cy="29" r="1.4" fill="#A0673F"/><circle cx="27" cy="27" r="1.6" fill="#1C7454"/>' + visage(20, 14, 3.2) + '',
    couronne: '<circle cx="20" cy="21" r="14" fill="none" stroke="#1C7454" stroke-width="7"/><circle cx="20" cy="21" r="14" fill="none" stroke="' + L + '" stroke-width="1.4"/><circle cx="20" cy="21" r="7" fill="none" stroke="' + L + '" stroke-width="1.4"/><path d="M14 6l6 4 6-4-2 7h-8z" fill="#AE3A2C" ' + T + '/><circle cx="9" cy="28" r="2" fill="#AE3A2C"/><circle cx="31" cy="28" r="2" fill="#AE3A2C"/>' + visage(20, 21, 2.4) + '',
    sabot: '<path d="M6 30c0-6 3-9 8-10l3-10h12l2 10c4 1 6 4 6 10v4H6z" fill="#A0673F" ' + T + '/><path d="M17 10h12" stroke="#ECD567" stroke-width="2.6"/><path d="M6 34h29" stroke="' + L + '" stroke-width="2"/>' + visage(23, 22, 3) + '',
    noel25: '<rect x="5" y="9" width="30" height="22" rx="2" fill="#FFFBF2" ' + T + '/><path d="M5 11l15 11 15-11" fill="none" stroke="' + L + '" stroke-width="2" stroke-linejoin="round"/><rect x="26" y="12" width="6" height="7" fill="#AE3A2C" stroke="' + L + '" stroke-width="1"/><path d="M9 27h9" stroke="#C9B8F0" stroke-width="1.6" stroke-linecap="round"/>',
    hotte25: '<path d="M8 13h24l-3 22a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill="#A0673F" ' + T + '/><path d="M9 20h22M10 27h20" stroke="#7A4A2A" stroke-width="1.6"/><path d="M8 13c2-6 6-9 12-9s10 3 12 9" fill="#AE3A2C" ' + T + '/><rect x="14" y="6" width="5" height="7" fill="#ECD567" stroke="' + L + '" stroke-width="1"/><rect x="21" y="5" width="6" height="8" fill="#E5B4D9" stroke="' + L + '" stroke-width="1"/>',
    lait25: '<path d="M11 6h18l-2 29a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="#E6EEF6" ' + T + '/><path d="M12.2 14h15.6l-1.5 21a2 2 0 0 1-2 2h-8.6a2 2 0 0 1-2-2z" fill="#FFFBF2"/><path d="M15 10v24" stroke="#FFFBF2" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    biscuits25: '<circle cx="16" cy="25" r="11" fill="#E0A96D" ' + T + '/><circle cx="25" cy="15" r="10" fill="#C98A5A" ' + T + '/><circle cx="22" cy="12" r="1.5" fill="#5A3420"/><circle cx="28" cy="16" r="1.5" fill="#5A3420"/><circle cx="24" cy="19" r="1.2" fill="#5A3420"/><circle cx="12" cy="23" r="1.5" fill="#7A4A2A"/><circle cx="18" cy="29" r="1.5" fill="#7A4A2A"/><circle cx="19" cy="22" r="1.2" fill="#7A4A2A"/>',
    carotte25: '<path d="M8 33L27 10c3-2 6 1 4 4L12 35c-2 2-5 0-4-2z" fill="#EC7739" ' + T + '/><path d="M14 27l3 2M18 22l3 2M22 17l3 2" stroke="' + L + '" stroke-width="1.2" stroke-linecap="round"/><path d="M29 11c-1-5 1-8 4-8-1 3-1 5 0 7M30 12c4-3 7-2 8 1-3 0-5 0-7 1" fill="#1C7454" ' + T + '/>'
  };
  let PROPRES = {}; // dessins fournis par la distribution de la grille affichée (id -> SVG)
  const dessin = (id, cls) => PROPRES[id] ? '<span class="' + (cls || "ct-av") + ' ct-av-m" aria-hidden="true">' + PROPRES[id] + "</span>"
    : '<svg class="' + (cls || "ct-av") + '" viewBox="0 0 40 40" aria-hidden="true" focusable="false">' + (DESSINS[id] || '<circle cx="20" cy="20" r="14" fill="#ECD567" ' + T + '/>') + "</svg>";
  // Distribution des rôles : { id: { nom, dessin } } remplace le nom et le dessin d'un personnage ; les renvois {id} des
  // indices prennent le nom affiché. Les règles et les identifiants ne changent pas : la logique reste celle prouvée.
  const habiller = (g, dist) => {
    const D = dist || {}, nom = id => (D[id] && D[id].nom) || (g.persos.find(p => p.id === id) || {}).nom || id;
    return Object.assign({}, g, { persos: g.persos.map(p => Object.assign({}, p, { nom: nom(p.id), dessin: D[p.id] && D[p.id].dessin, indice: p.indice && p.indice.replace(/\{([a-z]+)\}/g, (m, k) => nom(k)) })) });
  };

  // Meubles du plan : nom (pour les indices et la légende) et dessin dans une case de 10 x 10.
  const MEUBLES = {
    F: { nom: "frigo", fond: "#E6EEF6" }, T: { nom: "table", fond: "#D9A57A" }, K: { nom: "casiers", fond: "#C9B8F0" },
    S: { nom: "sapin", fond: "#DDF0E6" }, E: { nom: "étagère", fond: "#ECD567" }, D: { nom: "bureau", fond: "#D9A57A" },
    A: { nom: "armoire", fond: "#E5B4D9" }, H: { nom: "chaise", fond: "#FBE3D2" }, R: { nom: "tapis", fond: "#E5B4D9" }, M: { nom: "portant de surblouses", fond: "#F6DDEF" },
    I: { nom: "isolateur", fond: "#E6EEF6" }, V: { nom: "poste de validation", fond: "#D9A57A" }, c: { nom: "chaise" }, t: { nom: "tapis" },
    O: { nom: "hotte à flux laminaire", fond: "#E6EEF6" }, G: { nom: "chariot", fond: "#DDE3EA" }, N: { nom: "cheminée", fond: "#F3C9AE" },
    J: { nom: "pile de jeux", fond: "#FFF1CF" }, X: { nom: "cartons de cadeaux", fond: "#FBE3D2" },
    W: { nom: "établi", fond: "#F3D9BF" }, Q: { nom: "coffre à jouets", fond: "#DDEFE5" }, U: { nom: "igloo", fond: "#E6EEF6" },
    Y: { nom: "traîneau", fond: "#FBE3D2" }, Z: { nom: "bloc de glace", fond: "#DCEBF5" },
    P: { nom: "fauteuil", fond: "#F6DDEF" }, B: { nom: "buffet du réveillon", fond: "#E8C9A8" },
    C: { nom: "table de jeu", fond: "#CFE8D6" }, L: { nom: "comptoir du bar", fond: "#D9A57A" }
  };
  const TEINTES = ["#FFF1CF", "#F6DDEF", "#FBE3D2", "#E9E3FA", "#F3EEC2", "#DDEFE5", "#FFE6DA", "#EDE7DD"];

  const CHAISE = '<path d="M2.4 1.4h1.5v4.1h4v1.4h-.8v2.3H5.9V6.9H3.7v2.3H2.4z" fill="#F6B48C" stroke="' + L + '" stroke-width=".45" stroke-linejoin="round"/>';
  const TAPIS = '<rect x=".9" y=".9" width="8.2" height="8.2" fill="#E5B4D9"/><path d="M.9 3.6h8.2M.9 6.4h8.2" stroke="#FFFBF2" stroke-width=".8"/>';
  // Dessin d'un meuble dans une case de 10 x 10 (plan et légende).
  const iconeMeuble = m => {
    if (m === "F") return '<rect x="2.3" y=".9" width="5.4" height="8.2" rx=".7" fill="#E6EEF6"/><path d="M2.3 3.9h5.4M6.6 1.9v1.2M6.6 5v2.2"/>';
    if (m === "T") return '<circle cx="3.4" cy="4.6" r="1.6" fill="#FFFBF2"/><circle cx="3.4" cy="4.6" r=".8" fill="#E5B4D9" stroke="none"/><circle cx="6.9" cy="5.6" r=".9" fill="#FFFBF2"/><path d="M7.8 5.6h.6"/>';
    if (m === "K") return '<path d="M3.3 1.3v7.4M6.6 1.3v7.4M1.7 3h1M4.9 3h1M8.1 3h.6"/>';
    if (m === "S") return '<path d="M5 1.2l2.6 3.2H6.3l2.3 3H1.4l2.3-3H2.4z" fill="#1C7454"/><path d="M4.4 7.4h1.2v1.6H4.4z" fill="#A0673F"/><circle cx="5" cy="1.3" r=".8" fill="#ECD567" stroke-width=".35"/><circle cx="3.6" cy="6.2" r=".45" fill="#AE3A2C" stroke="none"/><circle cx="6.2" cy="4.9" r=".45" fill="#E5B4D9" stroke="none"/>';
    if (m === "E") return '<path d="M1.4 3.6h7.2M1.4 6.6h7.2"/><rect x="2" y="1.5" width="1.3" height="2.1" fill="#FFFBF2"/><rect x="4" y="2" width="1.8" height="1.6" fill="#EC7739"/><rect x="2.6" y="4.6" width="2" height="2" fill="#E5B4D9"/><rect x="5.6" y="4.4" width="1.2" height="2.2" fill="#FFFBF2"/>';
    if (m === "D") return '<rect x="3" y="2.2" width="4" height="2.8" rx=".3" fill="#26076D"/><path d="M5 5v1M3.6 6.9h2.8"/>';
    if (m === "M") return '<path d="M1.2 1.6h7.6M1.6 1.6v7.4M8.4 1.6v7.4M.9 9h1.4M7.7 9h1.4"/><path d="M2.9 2.9l-1.5 1 .6 1.1.6-.3v3.6h2.6V4.7l.6.3.6-1.1-1.5-1q-.7.6-1.4 0z" fill="#FFFBF2"/><path d="M2.9 2.9l.7-.9.7.9"/><path d="M5.7 2.9l-1.5 1 .6 1.1.6-.3v3.6h2.6V4.7l.6.3.6-1.1-1.5-1q-.7.6-1.4 0z" fill="#E5B4D9"/><path d="M5.7 2.9l.7-.9.7.9"/>';
    if (m === "I") return '<rect x="1.2" y="2" width="7.6" height="6" rx="1.2" fill="#FFFBF2"/><rect x="2.2" y="2.8" width="5.6" height="2.4" rx=".5" fill="#CFE3F0"/><circle cx="3.6" cy="6.6" r=".9" fill="#E5B4D9"/><circle cx="6.4" cy="6.6" r=".9" fill="#E5B4D9"/><path d="M1.8 8.6h6.4"/>';
    if (m === "V") return '<rect x="2.4" y="1.8" width="5.2" height="3.4" rx=".3" fill="#26076D"/><path d="M3.3 4.3l1 .8 1.7-2" stroke="#ECD567" stroke-width=".6"/><path d="M5 5.2v1M3.4 7h3.2"/>';
    if (m === "A") return '<path d="M5 1.6v6.8M4.2 4.6v1M5.8 4.6v1"/>';
    if (m === "H") return CHAISE.replace(' stroke="' + L + '" stroke-width=".45" stroke-linejoin="round"', "");
    if (m === "O") return '<rect x="1.4" y="1.6" width="7.2" height="6.8" rx=".6" fill="#FFFBF2"/><path d="M1.4 3.4h7.2"/><path d="M2.6 5h4.8M2.6 6.7h4.8" stroke="#7FB4E0" stroke-width=".5"/>';
    if (m === "G") return '<rect x="1.6" y="2" width="6.8" height="4.6" rx=".4" fill="#FFFBF2"/><path d="M1.6 4.3h6.8"/><circle cx="3" cy="8" r=".9" fill="#26076D"/><circle cx="7" cy="8" r=".9" fill="#26076D"/>';
    if (m === "N") return '<path d="M1.2 1.8h7.6v1.6H1.2zM2 3.4h6v5.4H2z" fill="#E8A77E"/><path d="M3.4 8.8V5.6a1.6 1.6 0 0 1 3.2 0v3.2z" fill="#26076D"/><path d="M5 8.2c-.9-.6-.6-1.6 0-2.2.6.6.9 1.6 0 2.2z" fill="#EC7739" stroke="none"/>';
    if (m === "J") return '<rect x="1.6" y="6" width="6.8" height="2.4" fill="#E5B4D9"/><rect x="2.2" y="3.8" width="5.8" height="2.2" fill="#ECD567"/><rect x="2.8" y="1.6" width="4.8" height="2.2" fill="#7FC8A9"/>';
    if (m === "X") return '<rect x="1.4" y="3.4" width="4.4" height="5" fill="#EC7739"/><rect x="5.2" y="1.8" width="3.4" height="6.6" fill="#E5B4D9"/><path d="M3.6 3.4v5M6.9 1.8v6.6" stroke="#ECD567" stroke-width=".7"/>';
    if (m === "R") return '<path d="M1.4 3.6h7.2M1.4 6.4h7.2" stroke="#FFFBF2" stroke-width=".8"/><path d="M1.4 1.6v6.8M8.6 1.6v6.8" stroke-dasharray=".4 .5"/>';
    if (m === "W") return '<rect x="1" y="2.8" width="8" height="2" fill="#D9A57A"/><path d="M2 4.8v4.2M8 4.8v4.2M2 7.4h6"/><rect x="5.4" y="1.2" width="2.6" height="1.6" fill="#B8C4D0"/>';
    if (m === "Q") return '<rect x="1.4" y="4" width="7.2" height="4.8" rx=".5" fill="#7FC8A9"/><path d="M1.4 4c0-2 1.6-2.8 3.6-2.8S8.6 2 8.6 4z" fill="#ECD567"/><path d="M5 4v1.6"/>';
    if (m === "U") return '<path d="M1 8.6a4 4 0 0 1 8 0z" fill="#FFFBF2"/><path d="M3.8 8.6V7.2a1.2 1.2 0 0 1 2.4 0v1.4z" fill="#26076D"/><path d="M1.6 6.6h1.8M6.6 6.6h1.8M3 5h4"/>';
    if (m === "Y") return '<path d="M1.2 7.6h7q1.6 0 1.6-1.6" fill="none"/><path d="M2.2 3.2h5.4v2.8H2.2z" fill="#AE3A2C"/><path d="M3 6v1.6M7 6v1.6"/>';
    if (m === "Z") return '<path d="M1.6 3.4l3.4-2 3.4 2v4.4l-3.4 1.8-3.4-1.8z" fill="#CFE3F0"/><path d="M1.6 3.4L5 5.2l3.4-1.8M5 5.2v4.4"/>';
    if (m === "P") return '<path d="M2 4.6a3 3 0 0 1 6 0V7H2z" fill="#AE3A2C"/><rect x="1.2" y="5.6" width="7.6" height="2.6" rx=".8" fill="#E5B4D9"/><path d="M2.2 8.2v1.2M7.8 8.2v1.2"/>';
    if (m === "B") return '<rect x="1.2" y="3" width="7.6" height="5.6" rx=".4" fill="#D9A57A"/><path d="M5 3v5.6M3.6 5.8h.1M6.4 5.8h.1"/><path d="M2.8 3V1.6h1.6V3M6 3V1.2" stroke-width=".7"/><circle cx="6" cy="1.2" r=".6" fill="#EC7739" stroke="none"/>';
    if (m === "C") return '<rect x="1" y="2" width="8" height="6" rx="1.4" fill="#2F8A5B"/><rect x="2" y="3" width="6" height="4" rx=".8" fill="none" stroke="#ECD567" stroke-width=".5"/><rect x="3.2" y="3.8" width="1.6" height="2.2" fill="#FFFBF2" stroke-width=".4"/><circle cx="6.4" cy="5" r=".8" fill="#AE3A2C" stroke-width=".4"/>';
    if (m === "L") return '<rect x="1" y="3.6" width="8" height="5" rx=".4" fill="#A0673F"/><path d="M1 5.2h8"/><path d="M2.6 1.4h1.2v2.2H2.6zM6 1v2.6" stroke-width=".6"/><circle cx="6" cy="1" r=".6" fill="#ECD567" stroke="none"/>';
    return "";
  };
  // Teinte de la face avant d'un meuble : sa couleur assombrie vers le violet du site.
  const sombre = hex => { const v = parseInt(hex.slice(1), 16), m = (a, b) => Math.round(a * .62 + b * .38); return "rgb(" + m(v >> 16, 38) + "," + m((v >> 8) & 255, 7) + "," + m(v & 255, 109) + ")"; };
  const planSVG = (g, P) => {
    const n = g.n, codes = Object.keys(g.pieces), teinte = {};
    codes.forEach((k, i) => (teinte[k] = TEINTES[i % TEINTES.length]));
    let s = '<svg class="ct-plan" viewBox="-.8 -.8 ' + (n * 10 + 1.6) + " " + (n * 10 + 1.6) + '" aria-hidden="true" focusable="false">';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (P.piece[r][c] !== "-") s += '<rect x="' + c * 10 + '" y="' + r * 10 + '" width="10" height="10" fill="' + teinte[P.piece[r][c]] + '"/>';
    // Rendu en relief (décision du 30 novembre) : carrelage, lumière du nord-ouest, meubles en volume, murs et objets ombrés.
    s += '<rect width="' + n * 10 + '" height="' + n * 10 + '" fill="url(#ct-carreau)"/><rect width="' + n * 10 + '" height="' + n * 10 + '" fill="url(#ct-lum)"/>';
    for (let i = 1; i < n; i++) s += '<path d="M' + i * 10 + " 0V" + n * 10 + "M0 " + i * 10 + "H" + n * 10 + '" stroke="' + L + '" stroke-opacity=".2" stroke-width=".3"/>';
    s += '<g filter="url(#ct-om)">';
    const meme = (r, c, m) => r >= 0 && c >= 0 && r < n && c < n && P.meuble[r][c] === m;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const m = P.meuble[r][c]; if (m === ".") continue;
      const x = c * 10, y = r * 10, M = MEUBLES[m] || { fond: "#ddd" };
      if (m === "c") { s += '<g transform="translate(' + x + " " + y + ')">' + CHAISE + "</g>"; continue; }
      if (m === "t") {
        const g0 = meme(r, c - 1, "t") ? 0 : .9, d0 = meme(r, c + 1, "t") ? 0 : .9, h0 = meme(r - 1, c, "t") ? 0 : .9, b0 = meme(r + 1, c, "t") ? 0 : .9;
        s += '<rect x="' + (x + g0) + '" y="' + (y + h0) + '" width="' + (10 - g0 - d0) + '" height="' + (10 - h0 - b0) + '" fill="#E5B4D9" fill-opacity=".75"/><path d="M' + (x + g0) + " " + (y + 3.3) + "H" + (x + 10 - d0) + "M" + (x + g0) + " " + (y + 6.6) + "H" + (x + 10 - d0) + '" stroke="#FFFBF2" stroke-width=".8"/>';
        continue;
      }
      // Gros meuble : bloc plein, soudé à ses voisins du même type, hachures « case interdite ».
      const e = .7, g1 = meme(r, c - 1, m) ? 0 : e, d1 = meme(r, c + 1, m) ? 0 : e, h1 = meme(r - 1, c, m) ? 0 : e, b1 = meme(r + 1, c, m) ? 0 : e;
      const H = b1 ? 1.7 : 0, lg = 10 - g1 - d1;
      if (H) s += '<rect x="' + (x + g1) + '" y="' + (y + 10 - b1 - H - .6) + '" width="' + lg + '" height="' + (H + .6) + '" rx=".5" fill="' + sombre(M.fond) + '"/>';
      s += '<rect x="' + (x + g1) + '" y="' + (y + h1 - (h1 ? .6 : 0)) + '" width="' + lg + '" height="' + (10 - h1 - b1 - H + (h1 ? .6 : 0)) + '" rx="' + (g1 && h1 ? .8 : 0) + '" fill="' + M.fond + '"/>';
      s += '<rect x="' + (x + g1) + '" y="' + (y + h1 - (h1 ? .6 : 0)) + '" width="' + lg + '" height="' + (10 - h1 - b1 - H + (h1 ? .6 : 0)) + '" fill="url(#ct-dessus)"/>';
      s += '<g transform="translate(' + x + " " + (y - .9) + ') scale(1 .92)" fill="none" stroke="' + L + '" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round">';
      s += iconeMeuble(m);
      s += "</g>";
      if (!(m === "T" || m === "D")) {} // les hachures viennent par-dessus, communes à tous les gros meubles
      s += '<rect x="' + (x + g1) + '" y="' + (y + h1 - (h1 ? .6 : 0)) + '" width="' + lg + '" height="' + (10 - h1 - b1 + (h1 ? .6 : 0)) + '" fill="url(#ct-hach)"/>';
    }
    s += "</g>";
    // Plan au contour irrégulier (23 décembre) : les cases hors plan (code "-") sont effacées, et le pourtour suit le contour.
    let hors = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (P.piece[r][c] === "-") hors += "M" + (c * 10 - .1) + " " + (r * 10 - .1) + "h10.2v10.2h-10.2z";
    if (hors) s += '<path d="' + hors + '" fill="#FFFBF2"/>';
    // Murs : trait épais là où deux cases voisines sont de pièces différentes, et tout autour.
    let murs = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (c < n - 1 && P.piece[r][c] !== P.piece[r][c + 1]) murs += "M" + (c + 1) * 10 + " " + r * 10 + "v10";
      if (r < n - 1 && P.piece[r][c] !== P.piece[r + 1][c]) murs += "M" + c * 10 + " " + (r + 1) * 10 + "h10";
    }
    let tour = "";
    if (hors) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (P.piece[r][c] === "-") continue;
      if (r === 0) tour += "M" + c * 10 + " 0h10"; if (r === n - 1) tour += "M" + c * 10 + " " + n * 10 + "h10";
      if (c === 0) tour += "M0 " + r * 10 + "v10"; if (c === n - 1) tour += "M" + n * 10 + " " + r * 10 + "v10";
    }
    s += '<g filter="url(#ct-om2)"><path d="' + murs + '" stroke="' + L + '" stroke-width="1.5" stroke-linecap="square"/>' + (hors ? '<path d="' + tour + '" fill="none" stroke="' + L + '" stroke-width="1.6" stroke-linecap="square"/>' : '<rect x="0" y="0" width="' + n * 10 + '" height="' + n * 10 + '" fill="none" stroke="' + L + '" stroke-width="1.6"/>') + "</g>"
      + '<path d="' + murs + '" stroke="#6B4FB8" stroke-width=".35" stroke-linecap="square" transform="translate(-.25 -.25)"/>';
    // Nom de chaque pièce, dans sa première case libre (en lisant ligne par ligne) pour ne pas couvrir un meuble.
    codes.forEach(k => {
      let o = null;
      for (let r = 0; r < n && !o; r++) for (let c = 0; c < n && !o; c++) if (P.piece[r][c] === k) o = [r, c];
      if (!o) return;
      s += '<text class="ct-pn" x="' + (o[1] * 10 + .9) + '" y="' + (o[0] * 10 + 2.5) + '">' + h(g.pieces[k]) + "</text>";
    });
    s += '<defs><filter id="ct-om" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".55" dy=".85" stdDeviation=".45" flood-color="#26076D" flood-opacity=".42"/></filter>'
      + '<filter id="ct-om2" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx=".35" dy=".6" stdDeviation=".4" flood-color="#26076D" flood-opacity=".5"/></filter>'
      + '<linearGradient id="ct-dessus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<radialGradient id="ct-lum" cx="0" cy="0" r="1.45"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#26076D" stop-opacity=".14"/></radialGradient>'
      + '<pattern id="ct-carreau" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".3"/><path d="M5 0V5H0" fill="none" stroke="#26076D" stroke-opacity=".06" stroke-width=".3"/></pattern>'
      + '<pattern id="ct-hach" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v2.2" stroke="' + L + '" stroke-opacity=".28" stroke-width=".55"/></pattern></defs></svg>';
    return s;
  };

  const STYLE = `
.ct{container-type:inline-size;--ct-l:var(--line,#26076D);--ct-s:var(--surface,#FFFBF2);--ct-o:var(--on-surface,#26076D);color:var(--ct-o);font-family:var(--display,"Bricolage Grotesque",system-ui,sans-serif)}
.ct *{box-sizing:border-box}
.ct-carte{background:var(--ct-s);border:3px solid var(--ct-l);border-radius:18px;box-shadow:5px 5px 0 var(--shadow,#26076D);padding:14px 14px 16px}
.ct h2{margin:0;font:800 1.5rem/1.1 var(--display,inherit);color:var(--ct-o);letter-spacing:-.01em;word-spacing:normal;text-transform:none;text-shadow:none;-webkit-text-stroke:0;background:none;paint-order:normal}
.ct-tete{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.ct-plein-b{min-height:44px;padding:6px 14px;border:2.5px solid var(--ct-l);border-radius:999px;background:#26076D;color:#ECD567;font:800 .9rem var(--display,inherit);cursor:pointer;box-shadow:3px 3px 0 #EC7739}
.ct.ct-plein{position:fixed;inset:0;z-index:2147483000;margin:0;overflow:auto;-webkit-overflow-scrolling:touch;background:#FFFBF2;box-shadow:0 0 0 100vmax #FFFBF2;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.ct.ct-plein .ct-carte{border:0;border-radius:0;box-shadow:none;min-height:100%;padding:10px 8px 16px}
.ct.ct-plein .ct-recit,.ct.ct-plein .ct-regles,.ct.ct-plein .ct-cases{display:none}
.ct.ct-plein .ct-leg{margin:4px 0 2px}
.ct.ct-plein .ct-leg-l{gap:2px 9px;margin:0 0 3px;font-size:.76rem}
.ct.ct-plein .ct-leg-l svg{width:22px;height:22px}
.ct.ct-plein .ct-zone{max-width:min(100%,calc(100dvh - 310px),calc(var(--n) * 96px));width:100%;margin-left:auto;margin-right:auto}
.ct.ct-plein .ct-outils{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}
.ct.ct-plein .ct-perso{flex:none}
.ct.ct-plein .ct-etat{margin:6px 0}
.ct-plein-doc,.ct-plein-doc body{overflow:hidden}
.ct.ct-plein:fullscreen{background:#FFFBF2}
.ct-sur{margin:0 0 4px;font:600 .7rem/1.2 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#4E3D7C)}
.ct-onglets{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin:12px 0 10px}
.ct-onglets button{flex:1 1 0;min-width:88px;min-height:44px;padding:5px 8px;border:2.5px solid var(--ct-l);border-radius:12px;background:var(--ct-s);color:var(--ct-o);font:800 .9rem/1.1 var(--display,inherit);cursor:pointer}
.ct-onglets button small{display:block;font:600 .62rem/1.2 var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase}
.ct-onglets button[aria-selected="true"]{background:var(--ct-l);color:var(--pressed-on,#ECD567)}
.ct-onglets button.ct-fini::after{content:" \\2713"}
.ct-recit{margin:8px 0 10px;font-weight:700;font-size:1.05rem;line-height:1.35}
.ct details{margin:0 0 12px;border:2px solid var(--ct-l);border-radius:12px;background:#FFF6E4}
.ct summary{min-height:44px;display:flex;align-items:center;padding:6px 12px;font:800 .95rem var(--display,inherit);cursor:pointer}
.ct summary:focus-visible,.ct button:focus-visible{outline:3px solid var(--focus,#26076D);outline-offset:2px}
.ct details ol{margin:0;padding:0 14px 12px 32px;font-weight:600;line-height:1.4}
.ct details li{margin:5px 0}
.ct .ct-regles{container-type:inline-size}
.ct .ct-sch{list-style:none;margin:0;padding:0 10px 12px;display:grid;gap:8px}
.ct .ct-sch li{margin:0;display:flex;align-items:center;gap:10px;padding:6px 10px 6px 6px;border:1.5px solid var(--ct-l);border-radius:10px;background:#FFFBF2;font-size:.86rem;line-height:1.32}
.ct .ct-sch svg{flex:0 0 auto;width:88px;height:auto}
.ct .ct-sch b{display:block;font:800 .92rem/1.2 var(--display,inherit);margin-bottom:2px}
@container (min-width:900px){.ct .ct-sch{grid-template-columns:repeat(5,1fr)}.ct .ct-sch li{flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;padding:8px}.ct .ct-sch svg{width:100%;max-width:110px;height:auto}}
@container (min-width:440px) and (max-width:899.98px){.ct .ct-sch{grid-template-columns:1fr 1fr}.ct .ct-sch li:last-child{grid-column:1/-1}}
.ct-outils{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}
.ct-perso{display:flex;align-items:center;gap:5px;min-height:44px;min-width:44px;padding:2px 10px 2px 3px;border:2.5px solid var(--ct-l);border-radius:999px;background:var(--ct-s);color:var(--ct-o);font:800 .8rem/1.05 var(--display,inherit);cursor:pointer;text-align:left}
.ct-perso .ct-av{width:32px;height:32px;flex:none}
.ct-perso[aria-pressed="true"]{background:var(--ct-l);color:var(--pressed-on,#ECD567);box-shadow:0 0 0 3px #ECD567}
.ct-perso.ct-pose{border-style:dashed;background:#F4F2F8}
.ct-perso.ct-pose .ct-nm::after{content:" \\2713"}
.ct-perso .ct-nm{max-width:10em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ct-perso.ct-x{padding:3px 12px}
.ct-perso.ct-x b{display:grid;place-items:center;width:26px;height:26px;font:800 1.2rem/1 var(--mono,monospace)}
.ct-zone{position:relative;width:100%;max-width:min(100%,calc(var(--n) * 64px));margin:0 auto;aspect-ratio:1}
.ct-plan{position:absolute;inset:0;width:100%;height:100%;display:block}
.ct-pn{font:700 2.05px var(--mono,monospace);letter-spacing:.02em;text-transform:uppercase;fill:#26076D;paint-order:stroke;stroke:#FFFBF2;stroke-width:.7px}
.ct-grille{position:absolute;inset:calc(100% * .8 / (var(--n) * 10 + 1.6));display:grid;grid-template-columns:repeat(var(--n),1fr);grid-template-rows:repeat(var(--n),1fr)}
.ct-c{position:relative;display:grid;place-items:center;min-width:0;min-height:0;padding:0;margin:0;border:0;background:none;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ct-c:focus-visible{outline:3px solid #EC7739;outline-offset:-3px;z-index:2}
.ct-c.ct-mur{cursor:not-allowed}
.ct-c.ct-hors{cursor:default}
.ct-c.ct-bl::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(-45deg,rgba(38,7,109,.2) 0 2px,transparent 2px 6px)}
.ct-c.ct-croix::after{content:"";position:absolute;inset:22%;background:linear-gradient(45deg,transparent 43%,#AE3A2C 43% 57%,transparent 57%),linear-gradient(-45deg,transparent 43%,#AE3A2C 43% 57%,transparent 57%)}
.ct-c .ct-av{position:relative;z-index:1;width:86%;height:86%;margin-top:-10%;filter:drop-shadow(1px 1.5px 0 rgba(38,7,109,.45)) drop-shadow(0 3px 3px rgba(38,7,109,.25))}
.ct-c .ct-sol{position:absolute;left:20%;right:20%;bottom:7%;height:14%;border-radius:50%;background:radial-gradient(closest-side,rgba(38,7,109,.45),rgba(38,7,109,0));pointer-events:none}
.ct-c.ct-faux .ct-av{animation:ctSecoue .4s}
.ct-av-m{display:block}.ct-av-m svg{display:block;width:100%;height:100%}
.ct-c .ct-av{animation:ctVie 3.4s ease-in-out infinite;animation-delay:calc(var(--i,0) * -.7s);transform-origin:50% 90%}
.ct-yeux{transform-box:fill-box;transform-origin:center;animation:ctCligne 5s infinite;animation-delay:calc(var(--i,0) * -1.3s)}
.ct-zone.ct-fin::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:radial-gradient(circle at var(--sx) var(--sy),transparent 0 var(--sr),rgba(38,7,109,.5) calc(var(--sr) + 10px));animation:ctNuit .9s ease-out both}
.ct-zone.ct-fin .ct-c.ct-coup{z-index:4}
.ct-zone.ct-fin .ct-c.ct-coup .ct-av{animation:ctVedette 1.1s ease-in-out infinite}
.ct-zone.ct-fin .ct-c:not(.ct-coup):not(.ct-vic) .ct-av{animation:ctEcart .7s ease-out both}
.ct-zone.ct-ok .ct-c.ct-vic .ct-av{animation:ctHalo 1.2s ease-in-out 2}
.ct-zone.ct-ok .ct-c.ct-coup::before{content:"";position:absolute;inset:4%;border-radius:50%;background:#ECD567;box-shadow:0 0 0 2px #26076D}
.ct-etat{min-height:2.8em;margin:10px 0 6px;padding:8px 12px;border-radius:12px;background:#F4F2F8;font-weight:700;line-height:1.35}
.ct-etat.ct-bon{background:#DDEFE5;color:#13513A}.ct-etat.ct-mal{background:#F9DCD6;color:#7E2418}
.ct-actions{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 12px}
.ct-actions button{min-height:44px;padding:6px 14px;border:2.5px solid var(--ct-l);border-radius:999px;background:var(--ct-s);color:var(--ct-o);font:800 .9rem var(--display,inherit);cursor:pointer}
.ct-actions button.ct-main{background:#26076D;color:#ECD567;box-shadow:3px 3px 0 #EC7739}
.ct-cases{display:flex;align-items:center;gap:8px;min-height:44px;font:600 .8rem var(--display,inherit)}
.ct-cases input{width:22px;height:22px;accent-color:#26076D}
.ct-indices{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ct-indices li{display:flex;gap:8px;align-items:flex-start;padding:6px 10px 6px 6px;border:2px solid var(--ct-l);border-radius:14px;background:#FFFDF8}
.ct-indices li.ct-v{background:#FFF1CF}
.ct-indices li .ct-av{width:42px;height:42px;flex:none}
.ct-indices b{display:block;font:800 .95rem/1.15 var(--display,inherit)}
.ct-indices span{display:block;font-weight:600;line-height:1.35}
.ct-indices em{display:block;font:600 .66rem/1.3 var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase;font-style:normal;color:var(--muted,#4E3D7C)}
.ct-leg{margin:8px 0 12px}
.ct-leg-l{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:0 0 6px;font:700 .85rem/1.2 var(--display,inherit)}
.ct-leg-l b{font-weight:800}
.ct-leg-l span{display:inline-flex;align-items:center;gap:5px}
.ct-leg-l svg{width:30px;height:30px;flex:none;filter:drop-shadow(1px 1px 0 rgba(38,7,109,.35))}
.ct-h3{margin:14px 0 8px;font:800 1.1rem var(--display,inherit)}
.ct-vu{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes ctSecoue{0%,100%{transform:none}25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes ctVie{0%,100%{transform:none}30%{transform:rotate(-4deg) scaleY(1.03)}70%{transform:rotate(4deg) scaleY(.98)}}
@keyframes ctCligne{0%,92%,100%{transform:none}95%{transform:scaleY(.1)}}
@keyframes ctNuit{from{opacity:0}to{opacity:1}}
@keyframes ctVedette{0%,100%{transform:scale(1.08)}50%{transform:scale(1.2) translateY(-6%)}}
@keyframes ctEcart{to{transform:scale(.8);opacity:.45}}
@keyframes ctHalo{50%{transform:scale(1.12)}}
@media (max-width:520px){.ct-zone.ct-z8{width:calc(100vw - 8px);max-width:none;margin-left:calc(50% - 50vw + 4px)}}
@media (prefers-reduced-motion:reduce){.ct *,.ct *::before,.ct *::after{animation:none!important;transition:none!important}}
@container (min-width:720px){.ct-corps{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px;align-items:start}}
`;

  // Texte d'un indice : écrit à la main dans la grille (champ indice) ; à défaut, rédigé depuis les règles.
  const NOMS_LIGNE = ["la première ligne", "la deuxième ligne", "la troisième ligne", "la quatrième ligne", "la cinquième ligne", "la sixième ligne", "la septième ligne", "la huitième ligne"];

  const monter = (el, opts = {}) => {
    const grilles = (opts.grilles || seance(1)).map(g => habiller(g, opts.distribution)), cle = opts.cle || "pharmaco-casse-tete-2026";
    const vif = () => !reduit();
    if (!document.getElementById("ct-style")) { const st = document.createElement("style"); st.id = "ct-style"; st.textContent = STYLE; document.head.appendChild(st); }
    let memo = {};
    try { memo = JSON.parse(localStorage.getItem(cle) || "{}") || {}; } catch (e) { memo = {}; }
    const garder = () => { try { localStorage.setItem(cle, JSON.stringify(memo)); } catch (e) {} };
    let gi = Math.min(Math.max(0, memo.g | 0), grilles.length - 1);
    let outil = null, focus = [0, 0], montrerBl = memo.bl !== false, enCours = false, arrete = false;
    const etat = () => (memo[grilles[gi].id] = memo[grilles[gi].id] || { pos: {}, x: [], fini: null });

    const D0 = opts.depot || null, depots = {}; // id de grille -> { pose, verdict } lus au serveur
    const dep = g => (D0 && (!D0.grilles || D0.grilles.includes(g.id)) ? D0 : null);
    // Points d'une grille (nombre, ou { id: points }) ; chaîne : chaque grille de depot.grilles s'ouvre dès que la précédente est déposée, juste ou fausse.
    const pts = (D, g) => { const v = D && (typeof D.points === "object" ? (D.points || {})[g.id] : D.points); return v > 0 ? v + " point" + (v > 1 ? "s" : "") : ""; };
    const precedente = g => { const l = D0 && D0.chaine ? D0.grilles || [] : [], i = l.indexOf(g.id); return i > 0 ? l[i - 1] : null; };
    const verrou = g => { const k = precedente(g); if (!k) return null; return depots[k] ? null : "attente"; };
    const suivante = g => { const l = D0 && D0.chaine ? D0.grilles || [] : [], i = l.indexOf(g.id); return i >= 0 && i < l.length - 1 ? l[i + 1] : null; };
    const nomGrille = id => (grilles.find(x => x.id === id) || {}).niveauNom || id;
    let confirmer = false, vider = false, plein = false, repere = null;
    const fs = () => document.fullscreenElement || document.webkitFullscreenElement;
    const pleinEcran = on => {
      if (on === plein) return;
      plein = on;
      if (on) {
        repere = document.createComment("casse-tete"); el.parentNode.insertBefore(repere, el); document.body.appendChild(el);
        el.classList.add("ct-plein"); document.documentElement.classList.add("ct-plein-doc");
        try { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { const x = f.call(el); if (x && x.catch) x.catch(() => {}); } } catch (e) {}
      } else {
        el.classList.remove("ct-plein"); document.documentElement.classList.remove("ct-plein-doc");
        try { if (fs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
        if (repere && repere.parentNode) repere.parentNode.replaceChild(el, repere);
        repere = null;
      }
      rendre(); const b = el.querySelector('[data-a="plein"]'); if (b) b.focus({ preventScroll: true });
      if (on) el.scrollTop = 0;
    };
    const surFs = () => { if (plein && !fs()) pleinEcran(false); };
    let fsVu = false; // le navigateur a vraiment passé en plein écran : sa sortie (Échap) ferme aussi le mode
    const surFs2 = () => { if (fs()) fsVu = true; else if (fsVu) { fsVu = false; surFs(); } };
    document.addEventListener("fullscreenchange", surFs2); document.addEventListener("webkitfullscreenchange", surFs2);
    el.classList.add("ct");
    // Garder l'affichage en place : le bouton touché reste au même endroit de l'écran après le nouveau rendu
    // (sans quoi le remplacement du contenu peut faire remonter la page, surtout sur iPhone).
    let ancre = null;
    // Rendu en place : on ne remplace que ce qui change (le bouton touché reste le même élément, avec son focus).
    const accorder = (a, b) => {
      const na = [...a.childNodes], nb = [...b.childNodes];
      nb.forEach((y, i) => {
        const x = na[i];
        if (!x) { a.appendChild(y); return; }
        if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || (x.nodeType === 1 && x.getAttribute("data-o") !== y.getAttribute("data-o"))) { a.replaceChild(y, x); return; }
        if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
        [...x.attributes].forEach(t => { if (!y.hasAttribute(t.name)) x.removeAttribute(t.name); });
        [...y.attributes].forEach(t => { if (x.getAttribute(t.name) !== t.value) x.setAttribute(t.name, t.value); });
        if (x.tagName === "INPUT") x.checked = y.hasAttribute("checked");
        accorder(x, y);
      });
      for (let i = na.length - 1; i >= nb.length; i--) a.removeChild(na[i]);
    };
    const vue = { set innerHTML(html) { const t = document.createElement("template"); t.innerHTML = html; if (!el.firstChild) el.appendChild(t.content); else accorder(el, t.content); } };
    const cleDe = b => !b || !b.dataset ? null : b.dataset.o !== undefined ? '[data-o="' + b.dataset.o + '"]' : b.dataset.r !== undefined ? '.ct-c[data-r="' + b.dataset.r + '"][data-c="' + b.dataset.c + '"]' : b.dataset.g !== undefined ? '[data-g="' + b.dataset.g + '"]' : b.dataset.a ? '[data-a="' + b.dataset.a + '"]' : null;
    const rendre = () => {
      if (arrete) return;
      const sel = ancre || (el.contains(document.activeElement) ? cleDe(document.activeElement) : null) || ".ct-outils";
      const a0 = el.querySelector(sel), y0 = a0 ? a0.getBoundingClientRect().top : null;
      rendre0();
      const a1 = el.querySelector(sel); if (y0 === null || !a1) return;
      const d = a1.getBoundingClientRect().top - y0;
      if (Math.abs(d) > 1) { if (plein) el.scrollTop += d; else window.scrollBy(0, d); }
    };
    // Règles en schémas (demande du pharmacien, 13 décembre) : chaque règle a son petit plan dessiné et sa phrase ;
    // une ligne par règle sur téléphone, des cartes côte à côte dès que le bloc a la place (requête de conteneur).
    const REGLES = (() => {
      const C = 12, O = 8, L2 = "#26076D";
      const k = (r, c, f, x) => '<rect x="' + (O + c * C) + '" y="' + (O + r * C) + '" width="' + C + '" height="' + C + '" fill="' + f + '"' + (x || "") + "/>";
      const fond = (n, f) => { let t = ""; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) t += k(r, c, f || "#FFFBF2"); return t; };
      const grille = n => { let t = ""; for (let i = 0; i <= n; i++) t += '<path d="M' + O + " " + (O + i * C) + "h" + n * C + "M" + (O + i * C) + " " + O + "v" + n * C + '" stroke="#C9B8F0" stroke-width=".6"/>'; return t + '<rect x="' + O + '" y="' + O + '" width="' + n * C + '" height="' + n * C + '" fill="none" stroke="' + L2 + '" stroke-width="1.6"/>'; };
      const pion = (r, c, f) => { const x = O + c * C + C / 2, y = O + r * C + C / 2; return '<circle cx="' + x + '" cy="' + (y - 2.4) + '" r="2.7" fill="' + f + '" stroke="' + L2 + '" stroke-width=".8"/><path d="M' + (x - 4.3) + " " + (y + 5) + "q4.3-8 8.6 0z" + '" fill="' + f + '" stroke="' + L2 + '" stroke-width=".8" stroke-linejoin="round"/>'; };
      const croix = (r, c) => { const x = O + c * C + C / 2, y = O + r * C + C / 2; return '<path d="M' + (x - 3) + " " + (y - 3) + "l6 6m0-6l-6 6" + '" stroke="#AE3A2C" stroke-width="1.6" stroke-linecap="round"/>'; };
      const ok = (r, c) => { const x = O + c * C + C / 2, y = O + r * C + C / 2; return '<path d="M' + (x - 3) + " " + y + "l2 2.2 4-4.6" + '" fill="none" stroke="#1C7454" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'; };
      const svg = (corps, titre) => '<svg viewBox="0 0 78 76" role="img" aria-label="' + titre + '" focusable="false">' + corps + "</svg>";
      const n = 5;
      // 1. Une ligne, une colonne
      let a = fond(n); for (let i = 0; i < n; i++) { a += k(2, i, "#F6DDEF") + k(i, 2, "#F6DDEF"); }
      a += grille(n) + pion(2, 2, "#ECD567") + croix(2, 4) + croix(0, 2);
      // 2. Une case libre
      let b = fond(n) + k(1, 1, "#D9A57A") + k(1, 2, "#D9A57A") + k(3, 3, "#E5B4D9") + grille(n)
        + croix(1, 1) + croix(1, 2) + croix(3, 3) + pion(2, 4, "#ECD567");
      // 3. Repères : nord en haut, première ligne et première colonne du plan
      let c = fond(n); for (let i = 0; i < n; i++) c += k(0, i, "#FFF1CF") + k(i, 0, "#DDEFE5");
      c += grille(n) + '<text x="' + (O + 1.5 * C) + '" y="' + (O + C * .72) + '" font-size="7" font-weight="800" fill="' + L2 + '" font-family="sans-serif">1re ligne</text>'
        + '<text transform="translate(' + (O + C * .7) + " " + (O + 4.6 * C) + ') rotate(-90)" font-size="7" font-weight="800" fill="' + L2 + '" font-family="sans-serif">1re col.</text>'
        + '<text x="71.5" y="16" font-size="8" font-weight="800" fill="' + L2 + '" font-family="sans-serif" text-anchor="middle">N</text><path d="M71.5 40V20m-3 3.5l3-4 3 4" fill="none" stroke="' + L2 + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
      // 4. À côté (par un côté) ou en diagonale
      let d = fond(n);
      [[1, 2], [3, 2], [2, 1], [2, 3]].forEach(([r, q]) => { d += k(r, q, "#DDEFE5"); });
      [[1, 1], [1, 3], [3, 1], [3, 3]].forEach(([r, q]) => { d += k(r, q, "#F6DDEF"); });
      d += grille(n) + pion(2, 2, "#ECD567");
      [[1, 2], [3, 2], [2, 1], [2, 3]].forEach(([r, q]) => { d += ok(r, q); });
      [[1, 1], [1, 3], [3, 1], [3, 3]].forEach(([r, q]) => { const x = O + q * C + C / 2, y = O + r * C + C / 2; d += '<path d="M' + (x - 3) + " " + (y + 3) + "l6-6" + '" stroke="#AE3A2C" stroke-width="1.4" stroke-dasharray="1.6 1.4"/>'; });
      // 5. Le coupable, seul avec la victime ; la victime compte
      let e = fond(n); for (let r = 0; r < n; r++) for (let q = 0; q < 3; q++) e += k(r, q, "#FFF1CF");
      e += grille(n) + '<path d="M' + (O + 3 * C) + " " + O + "v" + n * C + '" stroke="' + L2 + '" stroke-width="2.4"/>'
        + '<path d="M' + (O + 1.5 * C) + " " + (O + 3.5 * C - 4.5) + "l4.5 4.5-4.5 4.5-4.5-4.5z" + '" fill="#E5B4D9" stroke="' + L2 + '" stroke-width=".8"/>'
        + pion(1, 0, "#AE3A2C") + pion(0, 3, "#C9B8F0") + pion(4, 4, "#C9B8F0");
      const regle = (sch, titre, texte) => '<li>' + svg(sch, titre) + "<span><b>" + titre + "</b>" + texte + "</span></li>";
      return '<ol class="ct-sch">'
        + regle(a, "Une ligne, une colonne", "Un seul personnage par ligne et par colonne.")
        + regle(b, "Sur une case libre", "Jamais sur un meuble (brun) ni sur un objet comme une chaise ou un tapis (rose).")
        + regle(c, "Nord en haut", "Lignes et colonnes se comptent sur tout le plan\u00a0: la première ligne au nord, la dernière au sud\u00a0; la première colonne à l'ouest, la dernière à l'est.")
        + regle(d, "À côté ou en diagonale", "« À côté » : voisin par un côté (vert). La diagonale (rose) est toujours dite « en diagonale ».")
        + regle(e, "Le coupable", "Seul avec la victime (losange) dans sa pièce. La victime compte comme un personnage\u00a0: un suspect « seul dans sa pièce » n'y est pas avec elle.")
        + "</ol>";
    })();
    const rendre0 = () => {
      if (arrete) return;
      const g = grilles[gi], P = NOYAU.preparer(g), E0 = etat(), D = dep(g), S = D && depots[g.id];
      // En épreuve : après le dépôt, le plan montre la pose scellée, puis au verdict la solution ; rien ne se modifie plus.
      // Verdict juste sans coupable fourni : la pose déposée est la bonne, le coupable s'en déduit (règle 4).
      const E = S && S.pose ? { pos: (S.verdict && S.verdict.solution) || S.pose, x: [], fini: S.verdict && S.verdict.juste ? S.verdict.coupable || NOYAU.coupable(g, S.pose) : S.verdict && S.verdict.coupable } : E0;
      const scelle = Boolean(S && S.pose);
      const nomDe = id => g.persos.find(p => p.id === id).nom;
      const piece = (r, c) => g.pieces[P.piece[r][c]];
      PROPRES = {}; g.persos.forEach(p => { if (p.dessin) PROPRES[p.id] = p.dessin; });
      el.style.setProperty("--n", g.n);
      const onglets = grilles.map((x, i) => '<button type="button" role="tab" id="ct-tab-' + i + '" aria-selected="' + (i === gi) + '" aria-controls="ct-panneau" data-g="' + i + '"' + (memo[x.id] && memo[x.id].fini ? ' class="ct-fini"' : "") + ">" + h(x.niveauNom || "Grille " + (i + 1)) + "<small>" + (verrou(x) ? "verrouillée" : dep(x) ? (pts(dep(x), x) ? pts(dep(x), x) + ", " : "") + "1 tentative" : "à volonté") + "</small></button>").join("");
      const persos = g.persos.map((p, i) => '<button type="button" class="ct-perso' + (E.pos[p.id] ? " ct-pose" : "") + '" data-o="' + h(p.id) + '" aria-pressed="' + (outil === p.id) + '" aria-label="' + h(p.nom) + (p.role === "victime" ? ", victime" : "") + (E.pos[p.id] ? ", posé" : ", à poser") + ", touche " + (i + 1) + '">' + dessin(p.id) + '<span class="ct-nm">' + h(p.nom) + "</span></button>").join("")
        + '<button type="button" class="ct-perso ct-x" data-o="x" aria-pressed="' + (outil === "x") + '" aria-label="Marquer une case impossible, touche X"><b aria-hidden="true">✕</b><span class="ct-nm">Case impossible</span></button>';
      const occupe = {}; Object.entries(E.pos).forEach(([id, [r, c]]) => (occupe[r + "," + c] = id));
      const bl = {}; Object.entries(E.pos).forEach(([id, [r, c]]) => { for (let k = 0; k < g.n; k++) { bl[r + "," + k] = bl[r + "," + k] || id; bl[k + "," + c] = bl[k + "," + c] || id; } });
      const croix = new Set(E.x);
      const coup = E.fini, vic = P.victime;
      let cases = "";
      for (let r = 0; r < g.n; r++) {
        cases += '<div role="row" style="display:contents">';
        for (let c = 0; c < g.n; c++) {
          const k = r + "," + c, id = occupe[k], m = P.meuble[r][c], mur = !P.libre[r][c], dehors = P.piece[r][c] === "-";
          const bloque = !id && bl[k] && montrerBl;
          const cls = ["ct-c", mur ? "ct-mur" : "", dehors ? "ct-hors" : "", bloque && !mur ? "ct-bl" : "", !id && croix.has(k) ? "ct-croix" : "", id === vic ? "ct-vic" : "", coup && id === coup ? "ct-coup" : ""].filter(Boolean).join(" ");
          let lab = "Ligne " + (r + 1) + ", colonne " + (c + 1) + ", " + (dehors ? "hors du plan, case interdite" : piece(r, c));
          if (m !== "." && !dehors) lab += ", " + (MEUBLES[m] ? MEUBLES[m].nom : "meuble") + (mur ? ", gros meuble, case interdite" : "");
          if (id) lab += " : " + nomDe(id);
          else if (!mur && bl[k]) lab += ", bloquée par " + nomDe(bl[k]);
          if (!id && croix.has(k)) lab += ", marquée impossible";
          cases += '<button type="button" role="gridcell" class="' + cls + '" data-r="' + r + '" data-c="' + c + '" tabindex="' + (focus[0] === r && focus[1] === c ? 0 : -1) + '" aria-label="' + h(lab) + '"' + (id ? ' style="--i:' + P.ids.indexOf(id) + '"' : "") + ">" + (id ? '<i class="ct-sol" aria-hidden="true"></i>' + dessin(id) : "") + "</button>";
        }
        cases += "</div>";
      }
      const indices = g.persos.map(p => '<li' + (p.role === "victime" ? ' class="ct-v"' : "") + ">" + dessin(p.id) + "<div><em>" + (p.role === "victime" ? "Victime" : "Suspect") + "</em><b>" + h(p.nom) + "</b><span>" + fr(p.indice || (p.role === "victime" ? "Pas d'indice : sa place se déduit des autres." : "")) + "</span></div></li>").join("");
      const types = new Set(g.meubles.join("").split("").filter(m => m !== "."));
      const mini = m => '<svg viewBox="-.5 -.5 11 11" aria-hidden="true" focusable="false">' + (m === "c" ? '<rect width="10" height="10" rx="1.5" fill="#FFF1CF"/>' + CHAISE : m === "t" ? '<rect width="10" height="10" rx="1.5" fill="#FFF1CF"/>' + TAPIS : '<rect width="10" height="10" rx="1.5" fill="' + (MEUBLES[m] || {}).fond + '"/><g fill="none" stroke="' + L + '" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round">' + iconeMeuble(m) + "</g>") + "</svg>";
      const legT = l => l.map(m => "<span>" + mini(m) + h((MEUBLES[m] || {}).nom || m) + "</span>").join("");
      const gros = [...types].filter(m => m !== m.toLowerCase()), sol = [...types].filter(m => m === m.toLowerCase());
      const leg = '<p class="ct-leg-l"><b>Cases interdites :</b>' + legT(gros) + (g.plan.join("").includes("-") ? '<span><svg viewBox="-.5 -.5 11 11" aria-hidden="true" focusable="false"><rect width="10" height="10" rx="1.5" fill="#FFFBF2" stroke="' + L + '" stroke-width=".6" stroke-dasharray="1.4 1"/></svg>hors du plan (case vide)</span>' : "") + "</p>" + (sol.length ? '<p class="ct-leg-l"><b>On peut s\'y tenir :</b>' + legT(sol) + "</p>" : "");
      const ferme = verrou(g);
      if (ferme) {
        vue.innerHTML = '<div class="ct-carte"><div class="ct-tete"><h2>' + h(NOM) + "</h2></div>"
          + '<div class="ct-onglets" role="tablist" aria-label="Grilles">' + onglets + "</div>"
          + '<div id="ct-panneau" role="tabpanel" aria-labelledby="ct-tab-' + gi + '"><p class="ct-recit">' + fr(g.titre) + "</p>"
          + '<p class="ct-etat ct-' + (ferme === "faux" ? "mal" : "bon") + '" role="status">' + fr("Dossier sous scellé : déposez d'abord « " + nomGrille(precedente(g)) + " » pour l'ouvrir" + (pts(D, g) ? " (+" + pts(D, g) + ")" : "") + ".") + "</p></div></div>";
        return;
      }
      vue.innerHTML = '<div class="ct-carte"><div class="ct-tete"><h2>' + h(NOM) + '</h2><button type="button" class="ct-plein-b" data-a="plein" aria-pressed="' + plein + '">' + (plein ? "Quitter le plein écran" : "Jouer en plein écran") + "</button></div>"
        + (grilles.length > 1 ? '<div class="ct-onglets" role="tablist" aria-label="Grilles">' + onglets + "</div>" : "")
        + '<div id="ct-panneau"' + (grilles.length > 1 ? ' role="tabpanel" aria-labelledby="ct-tab-' + gi + '"' : "") + ">"
        + '<p class="ct-recit">' + fr(g.recit || "") + "</p>"
        + '<details' + (memo.regles === false || (memo.regles === undefined && opts.regles === false) ? "" : " open") + ' class="ct-regles"><summary>Règles</summary>' + REGLES + "</details>"
        + '<div class="ct-corps"><div>'
        + '<div class="ct-outils" role="group" aria-label="Personnage à poser ou marque">' + persos + "</div>"
        + '<div class="ct-zone ct-z' + g.n + (E.fini ? " ct-ok" : "") + '">' + planSVG(g, P) + '<div class="ct-grille" role="grid" aria-label="Plan de ' + h(g.titre) + ", " + g.n + " lignes et " + g.n + ' colonnes">' + cases + "</div></div>"
        + '<div class="ct-leg">' + leg + "</div>"
        + '<p class="ct-etat" role="status" aria-live="polite"></p>'
        + (scelle ? "" : '<div class="ct-actions"><button type="button" class="ct-main" data-a="clore">' + (confirmer ? "Confirmer le dépôt définitif" : D ? "Déposer le dossier" + (pts(D, g) ? " (" + pts(D, g) + ")" : " (définitif)") : "Clore le dossier") + '</button>' + (confirmer ? '<button type="button" data-a="annuler">Annuler</button>' : '<button type="button" data-a="croix">Effacer les croix</button><button type="button" data-a="tout">' + (vider ? "Confirmer l'effacement" : "Tout effacer") + '</button>') + "</div>")
        + '<label class="ct-cases"><input type="checkbox" data-a="bl"' + (montrerBl ? " checked" : "") + "> Montrer les cases bloquées</label>"
        + "</div><div><h3 class=\"ct-h3\">Témoignages (tous vrais)</h3><ul class=\"ct-indices\">" + indices + "</ul>"
        + '<p class="ct-vu">Au clavier : flèches pour se déplacer, 1 à ' + g.persos.length + " pour choisir un personnage, X pour une croix, Entrée pour poser, Suppr pour retirer, Échap pour quitter le plein écran.</p></div></div></div></div>";
      if (scelle && !S.verdict) dire("Dossier scellé : un seul dépôt, définitif. Verdict" + (pts(D, g) ? " et " + pts(D, g) : "") + " à la clôture de la porte.");
      else if (scelle && !S.verdict.juste) { dire("Dossier faux" + (pts(D, g) ? " : 0 point." : ".") + (S.verdict.solution ? " Voici la bonne pose" + (S.verdict.coupable ? " : le coupable était " + nomDe(S.verdict.coupable) : "") + "." : " La bonne pose sera montrée à la clôture.") + (suivante(g) ? " Dossier suivant ouvert : « " + nomGrille(suivante(g)) + " »." : ""), "mal"); if (S.verdict.coupable) projecteur(E.pos[S.verdict.coupable], g.n); }
      else if (E.fini) { dire((scelle && pts(D, g) ? "+" + pts(D, g) + " ! " : "") + "Dossier libéré : dans " + articlePiece(g, P, E.pos[vic]) + ", il n'y avait que " + nomDe(E.fini) + " avec " + nomDe(vic).replace(/^L(?:[ea] |')/, m => m.toLowerCase()) + ". Coupable !" + (scelle && suivante(g) ? " Dossier suivant ouvert : « " + nomGrille(suivante(g)) + " »." : ""), "bon"); projecteur(E.pos[E.fini], g.n); }
      else if (outil) { const p = g.persos.find(x => x.id === outil); dire(outil === "x" ? "Touchez une case libre pour la marquer impossible, ou la démarquer." : p.nom + (p.indice ? " : " + p.indice : "") + " Touchez une case."); }
      else dire("Choisissez un personnage, puis touchez une case du plan.");
    };
    // Fin d'enquête : la pièce s'assombrit, un projecteur reste sur le coupable ; les innocents s'écartent (CSS ct-fin).
    const projecteur = (rc, n) => {
      const z = el.querySelector(".ct-zone"); if (!z || !rc) return;
      const u = 100 / (n * 10 + 1.6), x = (.8 + rc[1] * 10 + 5) * u, y = (.8 + rc[0] * 10 + 5) * u;
      z.style.setProperty("--sx", x + "%"); z.style.setProperty("--sy", y + "%"); z.style.setProperty("--sr", (7 * u) + "%");
      z.classList.add("ct-fin");
    };
    const articlePiece = (g, P, rc) => { const n = g.pieces[P.piece[rc[0]][rc[1]]], b = n.charAt(0).toLowerCase() + n.slice(1); return /^[AEIOUYÉH]/i.test(n) ? "l'" + b : /^(Stockage|Sas|Couloir|Bureau|Préparatoire|Vestiaire|Coin|Bar|Salon|Dortoir|Réfectoire|Village|Sentier|Grenier)\b/.test(n) ? "le " + b : "la " + b; };
    const dire = (t, ton) => { const p = el.querySelector(".ct-etat"); if (!p) return; p.textContent = t; p.className = "ct-etat" + (ton ? " ct-" + ton : ""); };
    const focaliser = () => { const b = el.querySelector('.ct-c[data-r="' + focus[0] + '"][data-c="' + focus[1] + '"]'); if (b) b.focus({ preventScroll: false }); };

    const agir = (r, c, retirer) => {
      const g = grilles[gi], P = NOYAU.preparer(g), E = etat(), k = r + "," + c;
      if (verrou(g)) return;
      if (dep(g) && depots[g.id] && depots[g.id].pose) { dire("Dossier scellé : plus rien ne bouge."); return; }
      if (E.fini) { dire("Ce dossier est clos. « Tout effacer » permet de le rejouer."); return; }
      const ici = Object.keys(E.pos).find(id => E.pos[id][0] === r && E.pos[id][1] === c);
      const nomDe = id => g.persos.find(p => p.id === id).nom;
      if (retirer) { if (ici) { delete E.pos[ici]; garder(); rendre(); focaliser(); dire(nomDe(ici) + " quitte le plan."); } return; }
      if (!P.libre[r][c]) { secouer(r, c); dire(P.piece[r][c] === "-" ? "Hors du plan : personne ne peut se tenir sur cette case." : "Gros meuble : personne ne peut se tenir sur cette case."); return; }
      // Toucher un personnage posé le retire du plan, sans mettre un autre à sa place (demande du pharmacien, 13 décembre) ;
      // il reste en main pour être reposé ailleurs.
      if (ici) {
        delete E.pos[ici]; outil = ici; garder(); rendre(); focaliser();
        dire(nomDe(ici) + " quitte le plan. Touchez une case pour le reposer, ou choisissez un autre personnage.");
        return;
      }
      if (!outil) { dire("Choisissez d'abord un personnage ou la croix."); return; }
      if (outil === "x") {
        const i = E.x.indexOf(k); if (i >= 0) E.x.splice(i, 1); else E.x.push(k);
        garder(); rendre(); focaliser(); return;
      }
      const gene = Object.keys(E.pos).find(id => id !== outil && id !== ici && (E.pos[id][0] === r || E.pos[id][1] === c));
      if (gene) { secouer(r, c); dire("Règle 1 : " + nomDe(gene) + " occupe déjà cette " + (E.pos[gene][0] === r ? "ligne" : "colonne") + "."); return; }
      E.pos[outil] = [r, c];
      const xi = E.x.indexOf(k); if (xi >= 0) E.x.splice(xi, 1);
      const pose = outil, suivant = g.persos.find(p => !E.pos[p.id]);
      const src = el.querySelector('.ct-perso[data-o="' + pose + '"] .ct-av'), depart = src && src.getBoundingClientRect();
      outil = suivant ? suivant.id : null;
      garder(); rendre();
      const b = el.querySelector('.ct-c[data-r="' + r + '"][data-c="' + c + '"] .ct-av');
      if (b && depart && vif() && b.animate) {
        const a = b.getBoundingClientRect(), dx = depart.left + depart.width / 2 - (a.left + a.width / 2), dy = depart.top + depart.height / 2 - (a.top + a.height / 2);
        b.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(.8)" }, { transform: "translate(" + dx * .45 + "px," + (dy * .45 - 60) + "px) scale(1.15)", offset: .55 }, { transform: "translateY(-6%) scale(1.1,.9)", offset: .85 }, { transform: "none" }], { duration: 650, easing: "ease-in-out" });
      }
      focaliser();
      dire(nomDe(pose) + " entre en scène (ligne " + (r + 1) + ", colonne " + (c + 1) + ")." + (outil ? " Suivant : " + nomDe(outil) + "." : " Tout le monde est placé : vous pouvez clore le dossier."));
    };
    const secouer = (r, c) => { const b = el.querySelector('.ct-c[data-r="' + r + '"][data-c="' + c + '"]'); if (!b || reduit()) return; b.classList.remove("ct-faux"); void b.offsetWidth; b.classList.add("ct-faux"); };

    const clore = async () => {
      const g = grilles[gi], E = etat();
      if (enCours || E.fini) return;
      const manque = g.persos.filter(p => !E.pos[p.id]).length;
      if (manque) { confirmer = false; dire("Il manque " + manque + " personnage" + (manque > 1 ? "s" : "") + " sur le plan.", "mal"); return; }
      const D = dep(g);
      if (verrou(g)) return;
      if (D) {
        if (depots[g.id] && depots[g.id].pose) return;
        if (!confirmer) { confirmer = true; rendre(); dire("Un seul dépôt, définitif : vérifiez chaque témoignage, puis confirmez.", "mal"); const b = el.querySelector('[data-a="clore"]'); if (b) b.focus({ preventScroll: true }); return; }
        confirmer = false; enCours = true;
        let r = null;
        try { r = await D.deposer(g, JSON.parse(JSON.stringify(E.pos))); } catch (e) { r = null; }
        let lu = null;
        if (r && r.ok) { try { lu = await D.lire(g); } catch (e) { lu = null; } }
        enCours = false;
        if (arrete) return;
        if (!r || !r.ok) { rendre(); dire(r && r.erreur ? r.erreur : "Dépôt impossible pour l'instant : rien n'est enregistré. Réessayez dans un moment.", "mal"); return; }
        depots[g.id] = lu && lu.pose ? lu : { pose: JSON.parse(JSON.stringify(E.pos)), verdict: null };
        outil = null; rendre();
        if (depots[g.id].verdict && depots[g.id].verdict.juste && typeof opts.onFin === "function") try { opts.onFin(g, depots[g.id].verdict.coupable); } catch (e) {}
        return;
      }
      enCours = true;
      let rep;
      try {
        rep = opts.verifier ? await opts.verifier(g, JSON.parse(JSON.stringify(E.pos))) : (() => { const c = NOYAU.controler(g, E.pos); return Object.assign(c, { coupable: c.ok ? NOYAU.coupable(g, E.pos) : null }); })();
      } catch (e) { rep = null; }
      enCours = false;
      if (arrete) return;
      if (!rep) { dire("Vérification impossible pour l'instant. Réessayez dans un moment.", "mal"); return; }
      if (rep.ok && rep.coupable) {
        E.fini = rep.coupable; outil = null; garder(); rendre();
        if (typeof opts.onFin === "function") try { opts.onFin(g, rep.coupable); } catch (e) {}
        return;
      }
      const nf = (rep.faux || []).length;
      dire(nf ? "Non conforme : " + nf + " indice" + (nf > 1 ? "s ne sont pas respectés" : " n'est pas respecté") + ". Relisez les témoignages." : "Non conforme : la pose ne respecte pas les règles.", "mal");
    };

    const surClic = e => {
      const t = e.target.closest("button,input"); if (!t || !el.contains(t)) return;
      ancre = cleDe(t); setTimeout(() => (ancre = null), 0);
      if (t.dataset.a !== "tout") vider = false;
      if (t.dataset.g !== undefined) { gi = +t.dataset.g; memo.g = gi; outil = null; focus = [0, 0]; garder(); rendre(); const o = el.querySelector('[role="tab"][aria-selected="true"]'); if (o) o.focus({ preventScroll: true }); return; }
      if (t.dataset.o !== undefined) { outil = t.dataset.o; rendre(); const b = el.querySelector('.ct-perso[data-o="' + t.dataset.o + '"]'); if (b) b.focus({ preventScroll: true }); return; }
      if (t.dataset.r !== undefined) { focus = [+t.dataset.r, +t.dataset.c]; agir(+t.dataset.r, +t.dataset.c); return; }
      const a = t.dataset.a;
      if (a === "plein") { pleinEcran(!plein); return; }
      if (a === "clore") clore();
      else if (a === "annuler") { confirmer = false; rendre(); }
      else if (a === "croix") { etat().x = []; garder(); rendre(); dire("Croix effacées."); }
      else if (a === "tout") { if (Object.keys(etat().pos).length && !vider) { vider = true; rendre(); dire("Touchez « Confirmer l'effacement » pour vider le plan."); const b = el.querySelector('[data-a="tout"]'); if (b) b.focus({ preventScroll: true }); return; } vider = false; memo[grilles[gi].id] = { pos: {}, x: [], fini: null }; outil = null; garder(); rendre(); dire("Plan vidé."); }
      else if (a === "bl") { montrerBl = t.checked; memo.bl = montrerBl; garder(); rendre(); const c = el.querySelector('[data-a="bl"]'); if (c) c.focus({ preventScroll: true }); }
    };
    const surTouche = e => {
      const t = e.target;
      if (e.key === "Escape" && plein) { e.preventDefault(); pleinEcran(false); return; }
      if (t.getAttribute && t.getAttribute("role") === "tab" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault(); gi = (gi + (e.key === "ArrowRight" ? 1 : grilles.length - 1)) % grilles.length; memo.g = gi; outil = null; garder(); rendre();
        const o = el.querySelector('[role="tab"][aria-selected="true"]'); if (o) o.focus(); return;
      }
      if (!t.classList || !t.classList.contains("ct-c")) return;
      const g = grilles[gi], n = g.n;
      const dep = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (dep) { e.preventDefault(); focus = [Math.min(n - 1, Math.max(0, focus[0] + dep[0])), Math.min(n - 1, Math.max(0, focus[1] + dep[1]))]; el.querySelectorAll(".ct-c").forEach(b => (b.tabIndex = -1)); const b = el.querySelector('.ct-c[data-r="' + focus[0] + '"][data-c="' + focus[1] + '"]'); b.tabIndex = 0; b.focus(); return; }
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); focus = [focus[0], e.key === "Home" ? 0 : n - 1]; rendre(); focaliser(); return; }
      if (/^[1-9]$/.test(e.key) && +e.key <= g.persos.length) { e.preventDefault(); outil = g.persos[+e.key - 1].id; rendre(); focaliser(); return; }
      if (e.key === "x" || e.key === "X") { e.preventDefault(); const avant = outil; outil = "x"; agir(focus[0], focus[1]); outil = avant === "x" ? "x" : avant; rendre(); focaliser(); return; }
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); agir(focus[0], focus[1], true); return; }
    };
    const surRegles = e => { if (e.target.classList && e.target.classList.contains("ct-regles")) { memo.regles = e.target.open; garder(); } };
    el.addEventListener("click", surClic);
    el.addEventListener("keydown", surTouche);
    el.addEventListener("toggle", surRegles, true);
    rendre();
    grilles.forEach(g => dep(g) && dep(g).lire && Promise.resolve().then(() => dep(g).lire(g)).then(r => { if (r && r.pose) { depots[g.id] = r; if (!arrete) rendre(); } }).catch(() => {}));
    return () => { if (plein) pleinEcran(false); document.removeEventListener("fullscreenchange", surFs2); document.removeEventListener("webkitfullscreenchange", surFs2); arrete = true; el.removeEventListener("click", surClic); el.removeEventListener("keydown", surTouche); el.removeEventListener("toggle", surRegles, true); el.innerHTML = ""; el.classList.remove("ct"); };
  };

  window.PharmacoCasseTete = { monter, NOYAU, GRILLES, RESERVE, SEANCES, NOM };
})();
