/* Le quai des caisses, jeu de la salle d'arcade : dix quais, une grue, une armoire à garnir, des commandes à faire partir. Contrat : outils/arcade/CONTRAT.md.
   Principe, propre au site : les commandes sont des zones de forme libre, marquées dans l'armoire, posées sur ce qui s'y trouve déjà. Un lot est un vrai colis,
   jamais coupé : quand une commande est pleine, tous les lots qui la touchent partent ensemble, entiers, et le reste descend.
   Cœur du jeu (lots, commandes, règles, points) séparé du dessin : outils/arcade/caisses-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const DT = 1 / 120;
  const RG = { chute: 34, chuteV: 20, contact: 0.45, souffle: 0.16, glisse: 0.034, casse: 4, refus: 3, serieCalage: 5, hors: 4, trou: 2, lien: 6 };
  // Le barème, en points à multiplier par le coefficient du niveau. avant : ce que rapporte un quai mené sans faute jusqu'à la dernière commande ; prime : la prime d'objectif (elle complète toujours à 1 000) ;
  // puis les primes de fin : rapidité, aucun lot égaré, cordeau et commandes liées. Sans faute : 2 500.
  const BAR = { avant: 640, prime: 830, temps: 480, propre: [300, 280, 255, 200, 150, 100, 60, 20, 0], style: 250, plafond: 960 };
  // Ce que vaut chaque réussite, en parts (converties en vrais points par payer).
  const PT = { lot: 1, serie: 0.25, commande: 10, double: 16, silhouette: 36, perime: 2, cordeau: 5, lien: 4, urgence: 4, tasse: 3 };
  // Les lots : une à six cases. Le fût est rond ; aucun autre lot ne fait quatre cases.
  const FORMES = {
    boite: [[0, 0]], etui: [[0, 0], [1, 0]], tube: [[0, 0], [1, 0], [2, 0]], equerre: [[0, 0], [0, 1], [1, 1]], fut: [[0, 0], [1, 0], [0, 1], [1, 1]],
    colis: [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2]], portoir: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], cornier: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], caisse: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  };
  const tourner = c => { const h = Math.max(...c.map(q => q[1])) + 1; return c.map(([x, y]) => [h - 1 - y, x]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const POSES = {}; for (const f in FORMES) { const L = [FORMES[f]]; for (let i = 1; i < 4; i++) L.push(tourner(L[i - 1])); const vu = new Set(); POSES[f] = L.filter(c => { const k = JSON.stringify([...c].sort((a, b) => a[1] - b[1] || a[0] - b[0])); if (vu.has(k)) return false; vu.add(k); return true; }); }
  const larg = c => Math.max(...c.map(q => q[0])) + 1, haut = c => Math.max(...c.map(q => q[1])) + 1;
  const PETITS = { boite: 2, etui: 5, tube: 3, equerre: 4 }, MOYENS = { boite: 2, etui: 4, tube: 3, equerre: 4, fut: 3, colis: 2 }, GROS = { boite: 2, etui: 3, tube: 3, equerre: 3, fut: 3, colis: 3, portoir: 1, cornier: 1, caisse: 2 };

  const VRAC = { boite: 3, etui: 5, tube: 4, equerre: 4, fut: 2, colis: 2, caisse: 1 };
  // C colonnes, R rayons ; nz commandes à la fois, E cases libres par commande, w colonnes par commande ; v descente du câble (rayons par seconde).
  const DESSINES = [
    { titre: "Le quai du matin", theme: 0, genre: "livrer", but: 4, C: 7, R: 9, v: 0.55, nz: 2, E: [5, 7], w: [2, 4], vies: 3, sac: PETITS },
    { titre: "Le froid à part", nouveau: "Lots glacés en zone givrée, cartons en zone sèche", theme: 1, genre: "livrer", but: 6, C: 8, R: 9, v: 0.6, nz: 2, E: [5, 7], w: [3, 4], vies: 3, sac: MOYENS, froid: 1 },
    { titre: "L'armoire tournante", nouveau: "L'armoire avance d'une colonne, commandes comprises", theme: 2, genre: "livrer", but: 6, C: 8, R: 9, v: 0.7, nz: 2, E: [6, 8], w: [3, 4], vies: 4, sac: MOYENS, tourne: 5 },
    { titre: "La verrerie", nouveau: "Jamais rien sur le verre : gardez-le pour la fin", theme: 3, genre: "livrer", but: 6, C: 8, R: 10, v: 0.75, nz: 2, E: [6, 9], w: [3, 4], vies: 3, sac: MOYENS, verre: 0.3 },
    { titre: "Les commandes urgentes", nouveau: "Chaque commande a sa mèche : trois perdues, c'est fini", theme: 4, genre: "livrer", but: 9, C: 8, R: 10, v: 0.85, nz: 2, E: [6, 8], w: [3, 4], vies: 3, sac: GROS, delai: 26 },
    { titre: "Le double quai", nouveau: "Une commande, deux armoires : garnissez les deux moitiés", theme: 5, genre: "livrer", but: 5, C: 9, R: 10, v: 0.8, nz: 1, E: [4, 6], w: [3, 4], vies: 3, sac: MOYENS, poteau: 4 },
    { titre: "La panne de courant", nouveau: "Plus de lumière, et les mèches reviennent", theme: 6, genre: "livrer", but: 10, C: 8, R: 10, v: 0.9, nz: 2, E: [6, 9], w: [3, 4], vies: 3, sac: GROS, nuit: 1, delai: 40 },
    { titre: "Le grand rangement", nouveau: "Des périmés à couvrir, et l'armoire tourne", theme: 7, genre: "perimes", but: 11, tourne: 9, C: 8, R: 11, v: 0.9, nz: 2, E: [5, 7], w: [3, 4], vies: 3, sac: GROS, garni: 5 },
    { titre: "Les poids lourds", nouveau: "Le coffre écrase tout dessous et bouche les trous", theme: 8, genre: "livrer", but: 10, C: 8, R: 11, v: 0.95, nz: 2, E: [6, 8], w: [3, 4], vies: 3, sac: GROS, garni: 4, lourd: 4 },
    { titre: "Le chargement géant", nouveau: "Un camion entier à garnir, à la silhouette", theme: 9, genre: "silhouette", but: 4, C: 8, R: 10, v: 0.85, nz: 1, vies: 3, sac: VRAC, lourd: 6 },
  ];
  // Par niveau : secondes données, durée d'un quai mené sans faute, retard qui fait perdre toute la prime de rapidité, parts de cordeau et de liens du même quai, toutes ses parts (mesurés par l'étalon, commande « montee »).
  const MESURES = [[70, 14, 16, 26, 60], [95, 21, 26, 36, 89], [116, 28, 34, 33, 106], [118, 33, 38, 30, 92], [122, 31, 34, 95, 172], [104, 32, 42, 10, 91], [106, 42, 44, 98, 202], [106, 45, 40, 72, 214], [106, 47, 46, 50, 175], [126, 59, 54, 6, 201]]; DESSINES.forEach((p, i) => { [p.temps, p.tv, p.tw, p.st0, p.U] = MESURES[i]; p.bon = [0, 0, 35, 0, 35, 0, 50, 80, 100, 0][i]; });   // bon : points de prime en plus, pour qu'un quai sans faute vaille 2 500 partout
  // Les silhouettes de la finale : x à garnir, # caisse fixe. Tout repose sur le plancher ou sur une caisse fixe.
  const SILHOUETTES = [["..xxx...", "..xxx...", ".xxxxxx.", ".xxxxxx.", ".xxxxxx."], ["..xxx...", "..xxx...", "xxxxxxx.", "xxxxxxx.", "##xxx##.", "##xxx##."], ["xxxxx...", "xxxxxxx.", "xxxxxxxx", "xxxxxxxx"], ["...xx...", "...xx...", "..xxxx..", ".xxxxxx.", "xxxxxxxx"]];
  const NOMS_SIL = ["le flacon", "la croix", "le camion", "la fiole"];
  // Au-delà : les quais reviennent en équipe de nuit, avec une règle empruntée à un autre.
  const TOURNEES = [["Le quai de nuit, à la mèche", 0, { temps: 48, but: 6, delai: 24, sac: GROS, C: 8, E: [6, 9], w: [3, 4] }], ["Le froid qui tourne", 1, { temps: 48, but: 6, tourne: 6 }], ["La verrerie tournante", 2, { temps: 48, but: 6, verre: 0.25, tourne: 5 }], ["La verrerie dans le noir", 3, { temps: 54, but: 6, nuit: 1 }], ["Urgences et périmés", 7, { temps: 59, but: 10, delai: 30 }],
    ["Double quai à la mèche", 5, { temps: 58, but: 5, delai: 34 }], ["La panne du froid", 6, { temps: 48, but: 6, froid: 1, sac: MOYENS }], ["Les coffres tournants", 8, { temps: 48, but: 6, tourne: 6 }], ["Le verre sous la mèche", 4, { temps: 50, but: 7, verre: 0.22 }], ["Le chargement de nuit", 9, { temps: 68, but: 3, nuit: 1 }]];
  const OBJ = { livrer: (k, p) => p.poteau ? "Livrer " + k + " commandes doubles" : "Livrer " + k + " commandes complètes", perimes: k => "Faire partir " + k + " lots périmés", silhouette: k => "Garnir " + k + " silhouettes entières" };
  const arr10 = v => Math.round(v / 10) * 10, bornes = (v, a, b) => v < a ? a : v > b ? b : v;
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else { const k = n - DESSINES.length, [titre, base, plus] = TOURNEES[k % TOURNEES.length], t = Math.floor(k / TOURNEES.length); p = Object.assign({}, DESSINES[base], plus, { titre: titre + (t ? " " + "I".repeat(Math.min(3, t + 1)) : ""), nouveau: k < TOURNEES.length && k % 2 === 0 ? "Équipe de nuit : les règles se mélangent" : undefined }); p.v = Math.min(2.2, 0.95 + 0.04 * k); p.temps = Math.max(38, Math.round(p.temps * Math.pow(0.86, t))); if (p.delai) p.delai = Math.max(16, p.delai - 0.3 * k); }
    if (n >= DESSINES.length) { const k = p.but / DESSINES[TOURNEES[(n - DESSINES.length) % TOURNEES.length][1]].but; p.tv *= k; p.tw *= k; p.st0 *= k; p.U *= k; }
    p.n = n; p.coef = 1 + n / 2; p.k0 = -BAR.plafond * Math.log(1 - BAR.avant / BAR.plafond) / p.U; p.objectif = OBJ[p.genre](p.but, p); return p;
  }
  const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ----- l'état : grille des numéros de lot (0 vide, -1 fixe), lots entiers, commandes ----- */
  const dire = (s, k, v) => s.evts.push({ k, v });
  // Le seul compteur de points. Chaque réussite rapporte, un peu moins à mesure qu'on approche de 1 000, jamais atteint avant l'objectif. Rend ce qui est gagné.
  function payer(s, u) {
    const c = s.p.coef; s.parts += u; if (s.reussi) return 0;
    const g = Math.min(Math.max(10, Math.round(u * s.p.k0 * c * (1 - s.pre / BAR.plafond) / 10) * 10), Math.max(0, Math.ceil(1000 * c / 10) * 10 - 10 - s.pts)); s.pts += g; s.pre = s.pts / c; return g;
  }
  const colonne = (s, x) => ((x % s.C) + s.C) % s.C;
  const cases = (s, l) => l.cel.map(([x, y]) => [colonne(s, l.x + x), l.y + y]);
  function regriller(s) { s.g.fill(0); for (const i of s.fixes) s.g[i] = -1; for (const l of s.lots) for (const [c, r] of cases(s, l)) if (r >= 0) s.g[r * s.C + c] = l.id; }
  // Mêmes lots, mêmes commandes et même tas de départ pour tous, à chaque essai. Trois flux de hasard, pour que ce que fait le joueur ne décale rien.
  const TIRAGES = [0, 6, 7, 6, 0, 0, 3, 4, 1, 5];
  const tirage = n => typeof PharmacoSocle !== "undefined" && PharmacoSocle.graineNiveau ? PharmacoSocle.graineNiveau("caisses", n, TIRAGES[n]) : 1 + n;
  function creer(p, graine) {
    const g0 = graine || tirage(p.n);
    const s = { p, C: p.C, R: p.R, g0, h: mulberry(g0), hg: mulberry(g0 + 7919), t: 0, acc: 0, reste: p.temps, vies: p.vies, g: new Int32Array(p.C * p.R), fixes: [], lots: [], par: new Map(), zones: [], num: 1, zn: 1, main: null, file: [], pause: 0.35, evts: [],
      fait: 0, pts: 0, pre: 0, parts: 0, style: 0, fautes: 0, primes: null, serie: 0, sac: [], poses: 0, calages: 0, tours: p.tourne || 0, tourneT: 0, perdues: 0, sil: -1, fini: false, reussi: false, panne: "", utiles: 0, sauves: 0, echanges: 0, lien: 0, lienT: -99,
      st: { commandes: 0, cordeau: 0, liens: 0, lots: 0, serie: 0 } };
    if (p.poteau) for (let r = 0; r < p.R; r++) s.fixes.push(r * p.C + p.poteau);
    if (p.garni) garnir(s, p.garni);
    regriller(s); completer(s); for (let i = 0; i < 2; i++) s.file.push(tirer(s)); prendre(s);
    return s;
  }
  const lotNeuf = (s, forme, genre, rot) => ({ id: 0, forme, genre: genre || "sec", rot: rot || 0, cel: POSES[forme][rot || 0], x: 0, y: 0, dec: 0, vd: 0, ne: s.t });
  function ajouter(s, l) { l.id = s.num++; s.lots.push(l); s.par.set(l.id, l); return l; }
  function oter(s, l) { const i = s.lots.indexOf(l); if (i >= 0) s.lots.splice(i, 1); s.par.delete(l.id); }
  const surface = (s, c) => { for (let r = 0; r < s.R; r++) if (s.g[r * s.C + c]) return r; return s.R; };
  // Armoire déjà garnie : des lots tombés un peu au hasard, la moitié périmés au grand rangement.
  function garnir(s, h) {
    for (let k = 0; k < 60; k++) {
      regriller(s); let bas = 0; for (let c = 0; c < s.C; c++) bas = Math.max(bas, s.R - surface(s, c)); if (bas >= h) break;
      const F = ["etui", "tube", "equerre", "fut", "colis"], l = lotNeuf(s, F[Math.floor(s.hg() * F.length)], "sec"); l.rot = Math.floor(s.hg() * POSES[l.forme].length); l.cel = POSES[l.forme][l.rot];
      let m = null; for (let x = 0; x <= s.C - larg(l.cel); x++) { const y = tombe(s, l.cel, x, -4), v = y * 2 + s.hg() * 3; if (!m || v > m.v) m = { x, y, v }; }
      if (m.y < s.R - h) break; l.x = m.x; l.y = m.y; if (s.p.genre === "perimes" && k % 2 === 0) l.genre = "perime"; ajouter(s, l);
    }
    regriller(s);
  }
  // Les colis descendent en bloc, par pas entiers ; dec garde pour le dessin la hauteur encore à parcourir.
  function tasserTout(s) {
    let bouge = false;
    for (let k = 0; k < 40; k++) {
      let un = false; const L = [...s.lots].sort((a, b) => b.y + haut(b.cel) - a.y - haut(a.cel));
      for (const l of L) { const Q = cases(s, l), libre = Q.every(([c, r]) => r + 1 < s.R && (r + 1 < 0 || !s.g[(r + 1) * s.C + c] || s.g[(r + 1) * s.C + c] === l.id)); if (!libre) continue; for (const [c, r] of Q) if (r >= 0) s.g[r * s.C + c] = 0; l.y++; l.dec++; for (const [c, r] of cases(s, l)) if (r >= 0) s.g[r * s.C + c] = l.id; un = bouge = true; }
      if (!un) break;
    }
    return bouge;
  }
  const cogne = (s, cel, x, y) => { const a = Math.floor(y + 1e-6), b = Math.ceil(y - 1e-6); for (const [dx, dy] of cel) { const c = x + dx; if (c < 0 || c >= s.C) return true; for (let r = a + dy; r <= b + dy; r++) { if (r >= s.R) return true; if (r >= 0 && s.g[r * s.C + c]) return true; } } return false; };
  function tombe(s, cel, x, y) { let r = Math.floor(y); while (!cogne(s, cel, x, r + 1)) r++; return r; }

  /* ----- les commandes ----- */
  // Une commande suit le relief : par colonne, les lots déjà empilés sans trou, puis des cases libres jusqu'à une ligne de crête qui dessine la forme.
  const CRETES = [() => 0, (i, w) => i, (i, w) => w - 1 - i, (i, w) => i === 0 ? -2 : 0, (i, w) => i === w - 1 ? -2 : 0, (i, w) => i > 0 && i < w - 1 ? 1 : 0, (i, w) => i > 0 && i < w - 1 ? -1 : 0, i => i % 2];
  function nouvelle(s, bandes, genre, groupe) {
    const p = s.p, h = mulberry(s.g0 + s.zn * 104729), pris = new Set(); for (const z of s.zones) for (const i of z.cel) pris.add(i % s.C); if (p.poteau) pris.add(p.poteau);
    const S = Array.from({ length: s.C }, (_, c) => surface(s, c)), verre = c => S[c] < s.R && (s.par.get(s.g[S[c] * s.C + c]) || {}).genre === "verre"; let best = null;
    const but = p.E[0] + Math.floor(h() * (p.E[1] - p.E[0] + 1));
    for (let k = 0; k < 140; k++) {
      const w = p.w[0] + Math.floor(h() * (p.w[1] - p.w[0] + 1)), c0 = Math.floor(h() * s.C); if (!p.tourne && c0 + w > s.C) continue; const cols = Array.from({ length: w }, (_, i) => (c0 + i) % s.C);
      if (cols.some(c => pris.has(c) || (bandes && !bandes.includes(c)))) continue;
      const cr = CRETES[Math.floor(h() * CRETES.length)], tasse = p.lourd && h() < 0.5; let L = null, vide = 0, sommet = 0;
      for (let base = s.R - 1; base >= 1; base--) { const T = cols.map((c, i) => Math.min(S[c], verre(c) ? S[c] : bornes(base + cr(i, w), 1, s.R))), v = T.reduce((a, t, i) => a + S[cols[i]] - t, 0); L = T; vide = v; if (v >= but) break; }
      if (!L || vide < 3) continue;
      const cel = [], bords = []; let bas = 0, perim = 0, trous = 0, ok = true;
      cols.forEach((c, i) => { let r = L[i], fond = S[c]; for (; r < S[c]; r++) cel.push(r * s.C + c); while (fond < s.R && (s.g[fond * s.C + c] > 0 || (tasse && !s.g[fond * s.C + c]))) { cel.push(fond * s.C + c); if (!s.g[fond * s.C + c]) trous++; fond++; } bords.push([L[i], fond]); bas += fond - S[c]; if (L[i] >= fond) ok = false; });
      for (let i = 1; i < w; i++) if (Math.max(bords[i][0], bords[i - 1][0]) >= Math.min(bords[i][1], bords[i - 1][1])) ok = false; if (!ok) continue;
      if (p.genre === "perimes") { const V = new Set(); for (const i of cel) { const l = s.par.get(s.g[i]); if (l && l.genre === "perime") V.add(l.id); } perim = V.size; }
      sommet = Math.min(...L); const note = Math.abs(vide - but) * 1.6 + Math.max(0, 4 - sommet) * 3 - bas * 0.35 - perim * 3 - (tasse && trous ? 4 : 0) + h() * 2.5;
      if (!best || note < best.note) best = { note, cel, trous };
    }
    if (!best) return null;
    const z = { id: s.zn++, cel: new Set(best.cel), genre: genre || "sec", groupe: groupe || 0, ne: s.t, delai: p.delai || 0, tasse: best.trous > 0, net: true, allonge: 0, taille: best.cel.length }; s.zones.push(z); dire(s, "zone", z); return z;
  }
  function silhouette(s) {
    s.sil = s.sil < 0 ? (s.p.n > 9 ? Math.floor(s.h() * SILHOUETTES.length) : 0) : (s.sil + 1) % SILHOUETTES.length; const D = SILHOUETTES[s.sil], cel = []; s.fixes = [];
    D.forEach((l, j) => [...l].forEach((c, i) => { const k = (s.R - D.length + j) * s.C + i; if (c === "x") cel.push(k); else if (c === "#") s.fixes.push(k); })); regriller(s);
    const z = { id: s.zn++, cel: new Set(cel), genre: "sec", groupe: 0, ne: s.t, delai: 0, tasse: true, net: true, allonge: 0, taille: cel.length, grande: true, nom: NOMS_SIL[s.sil] }; s.zones.push(z); dire(s, "zone", z);
  }
  function completer(s) {
    const p = s.p; if (s.reussi) return;
    if (p.genre === "silhouette") { if (!s.zones.length) silhouette(s); return; }
    if (p.poteau) { if (!s.zones.length) { const g = s.zn, A = []; for (let c = 0; c < s.C; c++) if (c !== p.poteau) A.push(c); nouvelle(s, A.filter(c => c < p.poteau), "sec", g); nouvelle(s, A.filter(c => c > p.poteau), "sec", g); } return; }
    for (let k = 0; k < 3 && s.zones.length < p.nz; k++) { const g = p.froid ? s.zones.some(z => z.genre === "froid") ? "sec" : "froid" : "sec"; if (!nouvelle(s, null, g)) break; }
  }
  const vides = (s, z) => { let n = 0; for (const i of z.cel) if (!s.g[i]) n++; return n; };
  const libre = (s, i) => { if (s.g[i]) return false; for (let r = i - s.C; r >= 0; r -= s.C) if (s.g[r]) return false; return true; };
  // Une case enfouie ne condamne jamais une commande : elle en sort, et la commande gagne une case sur le dessus. De même, quand le tas descend, elle descend avec lui.
  function ajuster(s, z) {
    if (z.tasse && s.p.lourd) return;
    const parCol = new Map(); for (const i of z.cel) { const c = i % s.C; if (!parCol.has(c)) parCol.set(c, []); parCol.get(c).push(i); }
    for (const [c, L] of parCol) {
      const S = surface(s, c); let ouvertes = 0, enfouies = 0; for (const i of L) if (!s.g[i]) { if (Math.floor(i / s.C) < S) ouvertes++; else enfouies++; z.cel.delete(i); }
      if (enfouies) { z.net = false; z.allonge += enfouies; if (s.main === null && !s.fini) { s.reste = Math.max(0.5, s.reste - RG.trou * enfouies); s.fautes++; } dire(s, "trou", { c, z, n: enfouies }); }
      for (let k = 1; k <= ouvertes + enfouies && S - k >= 1; k++) z.cel.add((S - k) * s.C + c);
    }
  }

  /* ----- la grue ----- */
  const lourdDu = s => s.p.lourd && s.poses % s.p.lourd === s.p.lourd - 1;
  function tirer(s) {
    if (!s.sac.length) { for (const f in s.p.sac) for (let i = 0; i < s.p.sac[f]; i++) s.sac.push(f); for (let i = s.sac.length - 1; i > 0; i--) { const j = Math.floor(s.h() * (i + 1)); [s.sac[i], s.sac[j]] = [s.sac[j], s.sac[i]]; } }
    let genre = "sec"; s.poses++;
    if (lourdDu(s)) genre = "lourd"; else if (s.p.froid) { s.dernier = s.dernier === undefined ? 0 : s.dernier; const f = s.h() < 0.5 + 0.18 * s.dernier; s.dernier = f ? Math.min(-1, s.dernier - 1) : Math.max(1, s.dernier + 1); genre = f ? "froid" : "sec"; }
    else if (s.p.verre && s.h() < s.p.verre && [...s.lots, ...s.file, s.main || {}].filter(b => b.genre === "verre").length < 2) genre = "verre"; else if (s.p.genre === "perimes" && s.poses % 5 === 0) genre = "perime";
    if (genre === "lourd") return lotNeuf(s, "fut", genre, 0);
    let k = s.sac.length - 1; if (s.zones.length) for (let i = k; i >= 0 && i > k - 9; i--) if (utile(s, lotNeuf(s, s.sac[i], genre, 0))) { k = i; break; }
    const forme = s.sac.splice(k, 1)[0], l = lotNeuf(s, forme, genre, 0); l.rot = Math.floor(s.h() * POSES[forme].length); l.cel = POSES[forme][l.rot]; return l;
  }
  // Tous les emplacements d'un lot, et ce qu'ils donneraient. Sert à la garde ci-dessous, aux joueurs simulés et au pilote du banc.
  function coups(s, l) {
    const L = [], Z = new Map(); for (const z of s.zones) for (const i of z.cel) Z.set(i, z); const V = new Map(s.zones.map(z => [z, vides(s, z)]));
    POSES[l.forme].forEach((cel, rot) => { for (let x = 0; x <= s.C - larg(cel); x++) {
      const y = tombe(s, cel, x, -4), e = { rot, x, y, dans: 0, hors: 0, trous: 0, enfouis: 0, refus: false, casse: 0, deborde: y < 0, finit: 0, haut: s.R - y, gagne: 0 }, M = new Map(), dessous = new Set();
      for (const [dx, dy] of cel) { const c = x + dx, r = y + dy, i = r * s.C + c, z = r >= 0 ? Z.get(i) : null; if (z) { e.dans++; M.set(z, (M.get(z) || 0) + 1); if (s.p.froid && z.genre !== l.genre) e.refus = true; } else e.hors++; if (cel.some(q => q[0] === dx && q[1] === dy + 1)) continue; let v = r + 1; for (; v < s.R && !s.g[Math.max(0, v) * s.C + c]; v++) if (v >= 0) { e.trous++; if (Z.has(v * s.C + c)) e.enfouis++; } if (v === r + 1 && v >= 0 && v < s.R) { const b = s.par.get(s.g[v * s.C + c]); if (b && b.genre === "verre") dessous.add(b.id); } if (l.genre === "lourd") for (; v < s.R; v++) if (v >= 0 && !s.g[v * s.C + c]) e.gagne++; }
      e.casse = dessous.size; if (l.genre === "lourd") { e.gagne += e.trous; e.trous = e.enfouis = 0; } if (!e.refus) for (const [z, k] of M) if (k === V.get(z)) e.finit++; L.push(e);
    } });
    return L;
  }
  const utile = (s, l) => l.genre === "calage" || coups(s, l).some(e => !e.deborde && !e.refus && !e.casse && ((e.dans > 0 && !e.enfouis) || e.gagne > 0));
  // Jamais de lot impossible : s'il n'a aucune bonne place, la grue l'échange avant de le montrer, au pire contre une petite boîte (ou un coffre, si tout est enfoui).
  function garder(s) {
    const l = s.file[0]; if (!l || s.fini || utile(s, l)) return; s.echanges++;
    const E = []; for (const g of [l.genre, "sec", "froid"]) if (g !== "lourd" && g !== "verre" && (s.p.froid || g !== "froid")) for (const f of ["equerre", "etui", "boite"]) E.push([f, g]); if (s.p.lourd) E.push(["fut", "lourd"]);
    const L = E.map(([f, g]) => lotNeuf(s, f, g, 0)), m = L.find(q => utile(s, q)); s.file[0] = m || L[1]; dire(s, "echange", s.file[0]);
    // Plus aucune bonne place, même pour une petite boîte : la benne enlève le haut du tas (cas rare), jusqu'à en rendre une.
    for (let h = 4; !m && h <= s.R + 4 && !utile(s, s.file[0]); h += 3) { s.sauves++; for (const b of [...s.lots]) if (b.y < h || h > s.R) { oter(s, b); dire(s, "part", { l: b, benne: true }); } regriller(s); tasserTout(s); s.zones.forEach(z => ajuster(s, z)); if (s.p.genre !== "silhouette") { s.zones = s.zones.filter(z => vides(s, z)); completer(s); } dire(s, "benne"); }
  }
  function prendre(s) { const p = s.p;
    garder(s); let l = s.file.shift(); s.file.push(tirer(s));
    if (s.calages > 0 && l.genre !== "lourd") { s.calages--; s.file.unshift(l); s.file.length = 2; l = lotNeuf(s, "tube", "calage", 0); }
    if (utile(s, l)) s.utiles++; s.main = l; l.x = Math.floor((s.C - larg(l.cel)) / 2); if (p.poteau) l.x = s.cote = s.cote ? 0 : p.poteau + 1 + Math.floor((s.C - p.poteau - 1 - larg(l.cel)) / 2); l.y = -haut(l.cel) - (p.poteau ? 0.4 : 0.25); l.phase = "tenu"; l.contact = 0; l.vx = l.x; l.ne = s.t; s.cx = l.x; s.glisse = 0; l.pile = s.R; dire(s, "prend", l);
  }
  // Au double quai, le poteau ne porte rien : un lot à cheval reste pendu à la grue.
  const perche = (s, l) => !!s.p.poteau && cases(s, l).some(([c]) => c === s.p.poteau);
  function pivoter(s, sens) {
    const l = s.main; if (!l || l.phase !== "tenu" || s.fini) return false; const P = POSES[l.forme]; if (P.length < 2) { dire(s, "tourne", l); return true; }
    const rot = (l.rot + (sens || 1) + P.length) % P.length, cel = P[rot], dx = Math.round((larg(l.cel) - larg(cel)) / 2 + (l.rot % 2 ? 0.01 : -0.01)), x0 = bornes(l.x + dx, 0, s.C - larg(cel)), y0 = Math.min(l.y, l.y < 0 ? -haut(cel) - 0.05 + Math.max(0, l.y + haut(l.cel)) : l.y);
    for (const y of [y0, y0 - 1, y0 - 2]) for (const d of [0, -1, 1, -2, 2]) { const x = x0 + d; if (x < 0 || x > s.C - larg(cel) || cogne(s, cel, x, y)) continue; l.rot = rot; l.cel = cel; l.x = x; l.y = y; s.cx = x; l.contact = 0; dire(s, "tourne", l); return true; }
    return false;
  }
  const viser = (s, x) => { if (s.main) s.cx = bornes(Math.round(x), 0, s.C - larg(s.main.cel)); };
  function lacher(s) { const l = s.main; if (!l || l.phase !== "tenu" || s.fini || s.t - l.ne < 0.08) return false; while (l.x !== s.cx) { const d = Math.sign(s.cx - l.x); if (cogne(s, l.cel, l.x + d, l.y)) break; l.x += d; } if (perche(s, l)) { dire(s, "bute", l); return false; } l.phase = "chute"; l.vc = RG.chuteV; dire(s, "lache", l); return true; }

  /* ----- un lot se pose : tout ce qui s'ensuit ----- */
  const milieu = (s, L) => { let x = 0, y = 0; for (const i of L) { x += i % s.C + 0.5; y += Math.floor(i / s.C) + 0.5; } return [x / L.length, y / L.length]; };
  function poser(s) {
    const l = s.main, p = s.p; s.main = null; s.pause = RG.souffle; l.y = Math.floor(l.y + 1e-6); s.st.lots++;
    if (l.genre === "calage") {                                                  // le sac se vide : trois cales qui vont chacune au plus bas
      for (let k = 0; k < 3; k++) { let m = null; for (let c = 0; c < s.C; c++) { const S = surface(s, c), z = s.zones.find(z => z.cel.has((S - 1) * s.C + c)); if (S < 1 || (S < s.R && (s.par.get(s.g[S * s.C + c]) || {}).genre === "verre")) continue; const v = (z ? 100 - vides(s, z) * 4 : 0) + S * 0.5 - Math.abs(c - l.x - 1); if (!m || v > m.v) m = { c, y: S - 1, v, z }; } if (!m) break; const u = lotNeuf(s, "boite", m.z ? m.z.genre : "sec", 0); u.cale = true; u.x = m.c; u.y = m.y; u.dec = m.y - l.y + k * 0.5; ajouter(s, u); regriller(s); }
      dire(s, "cale", l); return resoudre(s, null);
    }
    ajouter(s, l); for (const [c, r] of cases(s, l)) if (r >= 0) s.g[r * s.C + c] = l.id; dire(s, "pose", l); resoudre(s, l);
  }
  function refuser(s, l, k, sec) { oter(s, l); s.reste = Math.max(0.5, s.reste - sec); s.serie = 0; s.fautes++; dire(s, k, l); }
  function resoudre(s, l) {
    const p = s.p;
    if (l && l.genre === "lourd") {                                              // le coffre écrase tout ce qui se trouve sous lui : les colis deviennent des galettes, une par case, qui se tassent
      const V = new Set(); for (const [c, r] of cases(s, l)) for (let v = r + 1; v < s.R; v++) { const b = s.par.get(s.g[v * s.C + c]); if (b && b !== l) V.add(b); }
      if (V.size) { for (const b of V) { const Q = cases(s, b); oter(s, b); for (const [c, r] of Q) { const u = lotNeuf(s, "boite", b.genre === "perime" ? "perime" : "sec", 0); u.plat = true; u.x = c; u.y = r; ajouter(s, u); } } regriller(s); tasserTout(s); dire(s, "tasse", { l, n: V.size, g: payer(s, PT.tasse) }); }
    }
    if (l) { const Q = cases(s, l), touche = Q.some(([c, r]) => r >= 0 && s.zones.some(z => z.cel.has(r * s.C + c))); s.couvre = 0; if (!touche && l.genre !== "lourd" && Q.every(([, r]) => r >= 0)) { s.fautes++; s.reste = Math.max(0.5, s.reste - RG.hors); dire(s, "hors", l); } }
    let dedans = l && cases(s, l).every(([c, r]) => r >= 0 && s.zones.some(z => z.cel.has(r * s.C + c)));
    if (l && p.froid && s.zones.some(z => z.genre !== l.genre && cases(s, l).some(([c, r]) => z.cel.has(r * s.C + c)))) { refuser(s, l, "refus", RG.refus); l = null; dedans = false; regriller(s); tasserTout(s); }
    if (l) { if (dedans) { s.serie++; s.st.serie = Math.max(s.st.serie, s.serie); dire(s, "serie", { l, n: s.serie, g: payer(s, PT.lot + PT.serie * Math.min(6, s.serie - 1)) }); if (s.serie % RG.serieCalage === 0) { s.calages++; dire(s, "bonus", l); } } else s.serie = 0; }
    let groupe = 0;
    for (let k = 0; k < 12; k++) {
      let refait = false;
      if (p.verre || p.verre === 0) for (const b of [...s.lots]) if (b.genre === "verre" && cases(s, b).some(([c, r]) => r > 0 && s.g[(r - 1) * s.C + c] > 0 && s.g[(r - 1) * s.C + c] !== b.id)) { refuser(s, b, "casse", RG.casse); refait = true; }
      if (refait) { regriller(s); tasserTout(s); }
      for (const z of s.zones) ajuster(s, z);
      const P = s.zones.filter(z => !vides(s, z)), G = P.filter(z => !z.groupe || s.zones.every(y => y.groupe !== z.groupe || P.includes(y))); if (!G.length) { if (!refait) break; continue; }
      const faits = new Set(); for (const z of G) { if (!z.groupe || !faits.has(z.groupe)) { faits.add(z.groupe || z.id + 0.5); groupe++; livrer(s, z.groupe ? G.filter(y => y.groupe === z.groupe) : [z], groupe); } }
      s.zones = s.zones.filter(z => !G.includes(z)); if (p.genre === "silhouette") { for (const b of [...s.lots]) { oter(s, b); dire(s, "part", { l: b, z: G[0] }); } s.fixes = []; }
      regriller(s); tasserTout(s);
    }
    if (s.reussi) return;
    const D = s.lots.filter(b => b.y < 0);
    if (D.length) { s.vies--; s.serie = 0; s.fautes++; for (const b of [...s.lots]) if (b.y < 3) { oter(s, b); dire(s, "part", { l: b, benne: true }); } regriller(s); tasserTout(s); s.zones.forEach(z => ajuster(s, z)); dire(s, "deborde", s.vies); if (s.vies <= 0) return fin(s, false, "armoire débordée trois fois"); }
    // Une commande devenue trop haute ou vide de sens est remplacée.
    if (p.genre !== "silhouette") s.zones = s.zones.filter(z => z.groupe ? true : z.cel.size > 1);
    // Une commande dont toutes les cases libres sont au-dessus du verre ne peut plus se finir : elle est reprise, une autre la remplace.
    const ferme = z => { let n = 0; for (const i of z.cel) if (!s.g[i]) { const b = s.par.get(s.g[surface(s, i % s.C) * s.C + i % s.C]); if (!b || b.genre !== "verre") return false; n++; } return n > 0; };
    if (p.verre) for (const z of [...s.zones]) if (ferme(z)) { s.zones = s.zones.filter(y => y !== z); s.serie = 0; dire(s, "bloquee", z); }
    completer(s); if (p.verre && !s.zones.length) { for (const b of [...s.lots]) if (b.genre === "verre") { oter(s, b); dire(s, "part", { l: b, benne: true }); } regriller(s); tasserTout(s); completer(s); }
    garder(s);
  }
  const prime = s => Math.max(Math.round((BAR.prime + s.p.bon) * s.p.coef / 10) * 10, 1000 * s.p.coef - s.pts);
  function primes(s) {
    const p = s.p, h = v => Math.ceil(v * p.coef / 10 - 1e-6) * 10;
    return [["Rapidité, " + Math.round(s.t) + " s", h(BAR.temps * bornes(1 - (s.t - p.tv) / p.tw, 0, 1.1))], [s.fautes ? s.fautes + (s.fautes > 1 ? " erreurs" : " erreur") : "Aucune erreur", h(BAR.propre[Math.min(s.fautes, BAR.propre.length - 1)])], ["Au cordeau, à la chaîne", h(BAR.style * Math.min(1, s.style / p.st0))]].filter(q => q[1] > 0);
  }
  // Ce que montrent les étoiles pendant la partie : les points acquis, plus la part déjà gagnée des primes attendues au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, les points acquis.
  function enVue(s) {
    if (s.fini || s.reussi) return score(s); const p = s.p, x = avance(s), e = { p, pts: s.pts, t: s.t + (1 - x) * (p.tv + 0.3 * p.tw), fautes: s.fautes, style: s.style / Math.max(x, 0.1) };
    return s.pts + x * primes(e).reduce((a, q) => a + q[1], prime(e));
  }
  function livrer(s, Z, groupe) {
    const p = s.p, V = new Set(), T = new Set(); for (const z of Z) for (const i of z.cel) { T.add(i); const b = s.par.get(s.g[i]); if (b) V.add(b); }
    let depasse = 0; for (const b of V) if (b.ne >= Z[0].ne) for (const [c, r] of cases(s, b)) if (!T.has(r * s.C + c)) depasse++;
    const net = !depasse && Z.every(z => z.net), m = milieu(s, [...T]); let n = 0;
    s.st.commandes++; let u = p.genre === "silhouette" ? PT.silhouette : p.poteau ? PT.double : PT.commande, q = 0; if (net) { s.st.cordeau++; q += PT.cordeau; } s.lien = s.t - s.lienT < RG.lien ? s.lien + 1 : 1; s.lienT = s.t; if (s.lien > 1) { s.st.liens++; q += PT.lien * Math.min(2, s.lien - 1); }
    if (p.delai) q += PT.urgence * Math.max(0, 1 - (s.t - Z[0].ne) / p.delai);
    for (const b of V) { oter(s, b); if (b.genre === "perime") { n++; u += PT.perime; } dire(s, "part", { l: b, z: Z[0] }); } s.fait += p.genre === "perimes" ? n : 1; s.style += q; const but = s.fait >= p.but && !s.reussi;
    dire(s, "livre", { g: but ? 0 : payer(s, u + q), z: Z[0], x: m[0], y: m[1], net, lien: s.lien, n, T: [...T], froid: Z[0].genre === "froid" });
    if (but) {
      s.reussi = true; const g = prime(s); s.pts += g; dire(s, "prime", g); s.primes = primes(s); fin(s, true);
    }
  }
  function tournerArmoire(s) {
    for (const l of s.lots) l.x = colonne(s, l.x + 1); for (const z of s.zones) z.cel = new Set([...z.cel].map(i => Math.floor(i / s.C) * s.C + (i % s.C + 1) % s.C)); regriller(s); s.tourneT = 0.45; dire(s, "tapis");
    const l = s.main; if (l) while (l.y > -6 && cogne(s, l.cel, l.x, l.y)) l.y = Math.ceil(l.y - 1);
  }
  const avance = s => { const p = s.p; if (s.reussi) return 1; let m = 0; const G = new Map(); for (const z of s.zones) { const k = z.groupe || z.id + 0.5, q = G.get(k) || [0, 0], v = vides(s, z); q[0] += z.cel.size - v; q[1] += z.cel.size; G.set(k, q); } if (p.genre !== "perimes") for (const q of G.values()) m = Math.max(m, q[0] / q[1]); return Math.min(0.99, (Math.min(p.but, s.fait) + (p.genre === "silhouette" ? 0.9 * m : 0)) / p.but); };
  const score = s => Math.min(3000 * s.p.coef, s.pts + (s.primes || []).reduce((a, q) => a + q[1], 0));
  function fin(s, reussi, panne) { if (s.fini) return; s.fini = true; s.panne = panne || ""; dire(s, "fin", reussi); }

  function unPas(s) {
    if (s.fini) { for (const l of s.lots) descendre(l); return; } const p = s.p, dt = DT; s.t += dt; s.reste -= dt; s.tourneT = Math.max(0, s.tourneT - dt);
    for (const l of s.lots) descendre(l, s);
    if (p.tourne) { s.tours -= dt; if (s.tours <= 0 && (!s.main || s.main.phase === "tenu")) { s.tours = p.tourne; tournerArmoire(s); } }
    if (p.delai) for (const z of [...s.zones]) if (s.t - z.ne > z.delai && s.zones.includes(z)) { s.zones = s.zones.filter(y => y !== z && (!z.groupe || y.groupe !== z.groupe)); s.perdues++; s.serie = 0; s.fautes++; dire(s, "perdue", { z, n: s.perdues }); if (s.perdues >= 3) return fin(s, false, "trois commandes perdues"); completer(s); }
    const l = s.main;
    if (!l) { s.pause -= dt; if (s.pause <= 0) prendre(s); }
    else if (l.phase === "tenu") {
      s.glisse -= dt; if (l.x !== s.cx && s.glisse <= 0) { const d = Math.sign(s.cx - l.x); if (!cogne(s, l.cel, l.x + d, l.y)) { l.x += d; s.glisse = RG.glisse; l.contact = 0; dire(s, "glisse"); } else if (p.poteau && l.y > -haut(l.cel) - 0.1 && (l.x < p.poteau ? s.cx + larg(l.cel) > p.poteau : s.cx <= p.poteau)) { l.y = -haut(l.cel) - 0.15; s.glisse = 0.12; dire(s, "leve", l); } else s.cx = l.x; }
      const ny = l.y + p.v * dt; if (cogne(s, l.cel, l.x, ny)) { l.y = Math.min(l.y, Math.floor(ny + 1e-6)); l.contact += perche(s, l) ? 0 : dt; if (l.contact > RG.contact) { l.y = tombe(s, l.cel, l.x, l.y); poser(s); } } else { l.y = ny; l.contact = 0; }
    } else { l.vc += RG.chute * 2 * dt; const but = tombe(s, l.cel, l.x, l.y); l.y += l.vc * dt; if (l.y >= but) { l.y = but; poser(s); } }
    if (s.main) s.main.vx += (s.main.x - s.main.vx) * Math.min(1, dt * 26);
    if (!s.fini && s.reste <= 0 && !(s.main && s.main.phase === "chute")) fin(s, false, "le quai ferme");
  }
  function descendre(l) { if (l.dec > 0) { l.vd += 46 * DT; l.dec -= l.vd * DT; if (l.dec <= 0) { l.dec = 0; l.vd = 0; l.choc = 1; } } if (l.choc) l.choc = Math.max(0, l.choc - DT * 6); }
  // Temps réel, petits pas fixes : le jeu va à la même allure sur tous les appareils.
  function pas(s, dt) { s.acc = Math.min(s.acc + dt, 0.5); while (s.acc >= DT) { s.acc -= DT; unPas(s); } }
  const coeur = { TIRAGES, tirage, BAR, plan, creer, unPas, pas, viser, pivoter, lacher, coups, utile, score, enVue, avance, vides, cases, larg, haut, surface, libre, tombe, mulberry, POSES, FORMES, SILHOUETTES, RG, PT, NB: DESSINES.length };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }
  /* ================= Le dessin ================= */
  const { N, Y, O, P, G, W, monter, boucle, texte, vib } = PharmacoSocle, CR = "#FFFBF2", H = 640, HAUT = 44, BAS = 526, PRO = 0.87;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, ""), LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";
  const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hexa = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), teinte = (c, u) => { const v = hexa(c).map(x => Math.round(u < 0 ? x * (1 + u) : x + (255 - x) * u)); return "rgb(" + v + ")"; }, voile = (c, a) => "rgba(" + hexa(c) + "," + a + ")";
  const poly = (g, L) => { g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
  const deg = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return q; };
  const rond = (g, x, y, r, L) => { const q = g.createRadialGradient(x, y, 0, x, y, r); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const boite = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const lueur = (g, x, y, r, c, a) => { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = rond(g, x, y, r, [voile(c, a), voile(c, a * 0.35), voile(c, 0)]); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  const faisceau = (g, L, c, a, y0, y1) => { g.save(); g.fillStyle = deg(g, 0, y0, 0, y1, [voile(c, 0), voile(c, a * 0.8), voile(c, a * 0.55), voile(c, 0)]); poly(g, L); g.fill(); g.restore(); };
  const FETE = [Y, O, P, "#7BE0B0", "#B9A6F0"];

  /* ----- contours : une forme de cases devient un tracé, coins ronds, avec un retrait ----- */
  function contours(cel) {
    const K = new Set(cel.map(q => q[0] + "," + q[1])), D = new Map(), a = (x, y) => K.has(x + "," + y), met = (x, y, u, v) => { const k = x + "," + y; if (!D.has(k)) D.set(k, []); D.get(k).push([x, y, u, v]); }, B = [];
    for (const [x, y] of cel) { if (!a(x, y - 1)) met(x, y, 1, 0); if (!a(x + 1, y)) met(x + 1, y, 0, 1); if (!a(x, y + 1)) met(x + 1, y + 1, -1, 0); if (!a(x - 1, y)) met(x, y + 1, 0, -1); }
    for (;;) { let e = null; for (const L of D.values()) if (L.length) { e = L.pop(); break; } if (!e) break; const V = [e]; for (let k = 0; k < 400; k++) { const [x, y, u, v] = V[V.length - 1], X = x + u, Z = y + v; if (X === V[0][0] && Z === V[0][1]) break; const L = D.get(X + "," + Z); if (!L || !L.length) break; let i = L.findIndex(q => q[2] === -v && q[3] === u); if (i < 0) i = 0; V.push(L.splice(i, 1)[0]); }
      const S = V.filter((q, i) => { const r = V[(i + V.length - 1) % V.length]; return r[2] !== q[2] || r[3] !== q[3]; }); B.push(S); }
    return B;
  }
  const coins = (B, S, m) => B.map(V => V.map((q, i) => { const r = V[(i + V.length - 1) % V.length]; return [q[0] * S + m * (-q[3] - r[3]), q[1] * S + m * (q[2] + r[2])]; }));
  function tracer(g, Q, r) { g.beginPath(); for (const V of Q) { const n = V.length; if (n < 3) continue; const a = V[n - 1], b = V[0]; g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let i = 0; i < n; i++) { const c = V[i], d = V[(i + 1) % n]; g.arcTo(c[0], c[1], d[0], d[1], Math.min(r, Math.hypot(d[0] - c[0], d[1] - c[1]) / 2)); } g.closePath(); } }

  /* ----- les lots : cartons, tubes, fûts, polystyrène, verre, acier ----- */
  const TON = { boite: "#D9A25C", etui: "#F1E9FA", tube: "#E8743B", equerre: "#E58DB6", fut: "#2F9A78", colis: "#EBC24A", portoir: "#4AA9A6", cornier: "#7A58D8", caisse: "#C48646" };
  const ton = l => l.plat ? "#A98052" : l.cale ? "#DDF3DC" : l.genre === "froid" ? "#A9DCF6" : l.genre === "verre" ? "#8FE0D8" : l.genre === "perime" ? "#8D8798" : l.genre === "lourd" ? "#6E7A90" : l.genre === "calage" ? "#DDF3DC" : TON[l.forme];
  const flocon = (g, x, y, r, c) => { g.save(); g.translate(x, y); g.strokeStyle = c || "#FFF"; g.lineCap = "round"; g.lineWidth = Math.max(1.2, r * 0.2); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, u = Math.cos(a), v = Math.sin(a); g.moveTo(0, 0); g.lineTo(u * r, v * r); for (const d of [-1, 1]) { g.moveTo(u * r * 0.58, v * r * 0.58); g.lineTo(u * r * 0.58 + Math.cos(a + d * 0.9) * r * 0.32, v * r * 0.58 + Math.sin(a + d * 0.9) * r * 0.32); } } g.stroke(); g.restore(); };
  const soleil = (g, x, y, r, c) => { g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = c || "#FFF"; g.lineCap = "round"; g.lineWidth = Math.max(1.2, r * 0.2); g.beginPath(); g.arc(0, 0, r * 0.46, 0, 6.3); g.fill(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.restore(); };
  const verreS = (g, x, y, r, c) => { g.save(); g.translate(x, y); g.fillStyle = c; g.beginPath(); g.moveTo(-r * 0.6, -r); g.lineTo(r * 0.6, -r); g.quadraticCurveTo(r * 0.5, r * 0.1, r * 0.12, r * 0.2); g.lineTo(r * 0.12, r * 0.72); g.lineTo(r * 0.5, r); g.lineTo(-r * 0.5, r); g.lineTo(-r * 0.12, r * 0.72); g.lineTo(-r * 0.12, r * 0.2); g.quadraticCurveTo(-r * 0.5, r * 0.1, -r * 0.6, -r); g.fill(); g.restore(); };
  const croix = (g, x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w || r * 0.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); };
  const pion = (g, x, y, r) => { g.fillStyle = "rgba(20,4,62,.25)"; g.beginPath(); g.arc(x + r * 0.08, y + r * 0.12, r, 0, 6.3); g.fill(); g.fillStyle = CR; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); if (logoOk()) g.drawImage(LOGO, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else texte(g, "P", x, y + r * 0.08, r * 1.3, N); };
  function peindreLot(g, l, S) {
    const cel = l.cel, B = contours(cel), c = ton(l), w = larg(cel) * S, h = haut(cel) * S, tube = l.forme === "tube" && l.genre !== "calage", rayon = l.forme === "fut" && l.genre !== "lourd" ? S * 0.85 : tube ? S * 0.3 : S * 0.13, Q = coins(B, S, 0.9), chemin = () => tracer(g, Q, rayon), aplomb = w >= h, un = cel[Math.floor(cel.length / 2)], mx = (un[0] + 0.5) * S, my = (un[1] + 0.5) * S;
    g.save(); chemin(); g.fillStyle = tube ? (aplomb ? deg(g, 0, 0, 0, h, [teinte(c, 0.15), teinte(c, 0.6), c, teinte(c, -0.42)]) : deg(g, 0, 0, w, 0, [teinte(c, 0.15), teinte(c, 0.6), c, teinte(c, -0.42)])) : deg(g, 0, 0, w * 0.5 + 4, h, [teinte(c, 0.3), c, teinte(c, -0.2)]); g.fill(); g.save(); g.clip();
    const bande = (x, y, a, b, t) => { g.fillStyle = t; g.fillRect(x, y, a, b); };
    if (l.genre === "calage") { bande(0, 0, w, h, "#7FBF8E"); for (let i = 0; i < 30; i++) { const x = (i * 37 % 100) / 100 * w, y = (i * 61 % 100) / 100 * h; g.fillStyle = i % 3 ? "#F4FFF2" : "#CDECCB"; g.beginPath(); g.ellipse(x, y, S * 0.17, S * 0.1, i, 0, 6.3); g.fill(); g.strokeStyle = "rgba(40,110,70,.35)"; g.lineWidth = 0.7; g.stroke(); } }
    else if (l.cale) for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#FFFFFF" : "#B9E2BA"; g.beginPath(); g.ellipse((i * 37 % 100) / 100 * S, (i * 61 % 100) / 100 * S, S * 0.19, S * 0.11, i * 1.3, 0, 6.3); g.fill(); g.strokeStyle = "rgba(40,110,70,.4)"; g.lineWidth = 0.7; g.stroke(); }
    else if (l.plat) { for (let i = 0; i < 5; i++) { bande(0, i * S / 5, S, S / 5 - 1.4, i % 2 ? "#B98E5C" : "#94703F"); bande(0, i * S / 5, S, 1, "rgba(255,240,210,.5)"); } if (l.genre === "perime") croix(g, S / 2, S / 2, S * 0.2, "#E04A34", 3); }
    else if (l.genre === "lourd") { g.fillStyle = deg(g, 0, 0, w, h, ["#C3CEE0", "#74829A", "#8E9BB3", "#48536A"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(20,26,44,.6)"; g.lineWidth = 2; boite(g, S * 0.22, S * 0.22, w - S * 0.44, h - S * 0.44, 4); g.stroke(); for (const [a, b] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]]) { g.fillStyle = "#2C3448"; g.beginPath(); g.arc(a * w, b * h, S * 0.075, 0, 6.3); g.fill(); g.fillStyle = "#EEF3FB"; g.beginPath(); g.arc(a * w - 0.8, b * h - 0.8, S * 0.035, 0, 6.3); g.fill(); } g.strokeStyle = "#ECD567"; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, S * 0.48, 0, 6.3); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * S * 0.4, h / 2 + Math.sin(a) * S * 0.4); g.lineTo(w / 2 + Math.cos(a) * S * 0.62, h / 2 + Math.sin(a) * S * 0.62); g.stroke(); } pion(g, w / 2, h / 2, S * 0.36); }
    else if (l.genre === "froid") { for (const [x, y] of cel) { g.fillStyle = deg(g, 0, y * S, 0, (y + 1) * S, ["rgba(255,255,255,.75)", "rgba(255,255,255,.08)"]); g.fillRect(x * S, y * S, S, S * 0.5); } g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 5; chemin(); g.stroke(); g.fillStyle = "rgba(38,110,180,.85)"; g.beginPath(); g.arc(mx, my, S * 0.38, 0, 6.3); g.fill(); flocon(g, mx, my, S * 0.28); }
    else if (l.genre === "verre") { g.fillStyle = "rgba(20,90,110,.45)"; g.fillRect(0, 0, w, h); for (const [x, y] of cel) for (const d of [0.28, 0.72]) { const X = (x + d) * S, Z = (y + 0.94) * S, k = ["#FF9A6B", "#C9A6FF", "#FFD866"][(x * 2 + y + (d > 0.5 ? 1 : 0)) % 3]; boite(g, X - S * 0.16, Z - S * 0.62, S * 0.32, S * 0.62, 3, "rgba(235,255,255,.55)"); boite(g, X - S * 0.16, Z - S * 0.34, S * 0.32, S * 0.34, 3, k); bande(X - S * 0.1, Z - S * 0.78, S * 0.2, S * 0.18, "#F4F0FF"); bande(X - S * 0.1, Z - S * 0.55, S * 0.05, S * 0.45, "rgba(255,255,255,.85)"); } g.strokeStyle = "rgba(230,255,252,.9)"; g.lineWidth = 3.5; chemin(); g.stroke(); g.fillStyle = "rgba(255,255,255,.28)"; for (let i = -2; i < 4; i++) { poly(g, [[i * S * 1.5, h], [i * S * 1.5 + S * 0.4, h], [i * S * 1.5 + S * 0.4 + h, 0], [i * S * 1.5 + h, 0]]); g.fill(); } }
    else if (tube) { for (const u of [0.05, 0.3, 0.62, 0.87]) { const a = u === 0.05 || u === 0.87; aplomb ? bande(u * w, 0, a ? w * 0.08 : w * 0.05, h, a ? "rgba(38,7,109,.55)" : "rgba(255,251,242,.75)") : bande(0, u * h, w, a ? h * 0.08 : h * 0.05, a ? "rgba(38,7,109,.55)" : "rgba(255,251,242,.75)"); } pion(g, w / 2, h / 2, S * 0.27); }
    else if (l.forme === "fut") { g.fillStyle = rond(g, w * 0.4, h * 0.35, w * 0.7, [teinte(c, 0.5), c, teinte(c, -0.45)]); g.fillRect(0, 0, w, h); for (const k of [0.86, 0.68]) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2, S * k, 0, 6.3); g.stroke(); g.strokeStyle = "rgba(10,50,40,.5)"; g.beginPath(); g.arc(w / 2 + 1, h / 2 + 1.4, S * k, 0, 6.3); g.stroke(); } pion(g, w / 2, h / 2, S * 0.5); g.fillStyle = "#123F33"; g.beginPath(); g.arc(w / 2, h * 0.12, S * 0.1, 0, 6.3); g.fill(); }
    else if (l.forme === "portoir") { for (const [x, y] of cel) { g.fillStyle = "rgba(10,60,64,.55)"; g.beginPath(); g.arc((x + 0.5) * S, (y + 0.5) * S, S * 0.3, 0, 6.3); g.fill(); g.fillStyle = rond(g, (x + 0.42) * S, (y + 0.4) * S, S * 0.32, ["#FFFFFF", ["#FFD27A", "#F7B4D6", "#C7B4FF"][(x + y) % 3], teinte("#4AA9A6", -0.3)]); g.beginPath(); g.arc((x + 0.5) * S, (y + 0.5) * S, S * 0.23, 0, 6.3); g.fill(); } }
    else if (l.forme === "caisse") { const n = aplomb ? 4 : 6; for (let i = 0; i < n; i++) { bande(0, i * h / n, w, h / n - 1.2, i % 2 ? "rgba(255,226,170,.22)" : "rgba(90,48,14,.12)"); bande(0, (i + 1) * h / n - 1.2, w, 1.2, "rgba(70,34,8,.55)"); } g.strokeStyle = "#8B5520"; g.lineWidth = S * 0.2; g.strokeRect(S * 0.08, S * 0.08, w - S * 0.16, h - S * 0.16); g.strokeStyle = "rgba(255,226,170,.5)"; g.lineWidth = 1; g.strokeRect(S * 0.02, S * 0.02, w, h); pion(g, w / 2, h / 2, S * 0.5); }
    else {                                                                       // carton : ruban adhésif, étiquette, logo
      const r = l.forme === "etui" ? "#7B57D6" : l.forme === "boite" ? "#F2DFA8" : "rgba(255,251,242,.6)"; for (const [x, y] of cel) { if (!cel.some(q => q[0] === x && q[1] === y - 1)) bande(x * S, y * S + S * 0.12, S, S * 0.1, r); g.fillStyle = "rgba(70,30,10,.1)"; if ((x + y) % 2) g.fillRect(x * S, y * S, S, S); }
      if (l.forme === "etui") { aplomb ? bande(0, h * 0.62, w, h * 0.2, "#EC7739") : bande(w * 0.62, 0, w * 0.2, h, "#EC7739"); }
      if (l.forme === "boite") pion(g, S / 2, S * 0.56, S * 0.27); else { const m = l.forme === "etui" ? [w / 2, h / 2] : [mx, my]; pion(g, m[0], m[1], S * 0.31); }
    }
    if (l.genre === "perime" && !l.plat) { g.fillStyle = "rgba(60,54,74,.35)"; g.fillRect(0, 0, w, h); g.strokeStyle = "#E04A34"; g.lineWidth = S * 0.2; g.beginPath(); for (let i = -1; i < 4; i++) { g.moveTo(i * S * 1.4, h); g.lineTo(i * S * 1.4 + h, 0); } g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1; g.fillStyle = CR; g.beginPath(); g.arc(mx, my, S * 0.36, 0, 6.3); g.fill(); croix(g, mx, my, S * 0.16, "#D8402B", S * 0.12); }
    g.lineWidth = 3; g.save(); g.translate(1.6, 1.8); chemin(); g.strokeStyle = "rgba(255,255,255,.55)"; g.stroke(); g.restore(); g.save(); g.translate(-1.6, -1.8); chemin(); g.strokeStyle = "rgba(20,4,50,.3)"; g.stroke(); g.restore();
    g.restore(); chemin(); g.strokeStyle = l.genre === "verre" ? "#0F5A66" : l.genre === "froid" ? "#235B9A" : "rgba(30,8,70,.85)"; g.lineWidth = 1.5; g.stroke(); g.restore();
  }

  /* ----- les dix quais : le lieu, sa lumière, la matière de l'armoire ----- */
  const camion = (g, x, y, k, c) => { g.save(); g.translate(x, y); g.scale(k, k); boite(g, 0, -46, 74, 42, 4, c); boite(g, 76, -34, 26, 30, [3, 8, 2, 2], teinte(c, -0.25)); boite(g, 84, -30, 14, 12, 2, "#BFE3F5"); pion(g, 36, -26, 13); g.fillStyle = "#1B1330"; for (const a of [16, 58, 90]) { g.beginPath(); g.arc(a, -3, 8, 0, 6.3); g.fill(); g.fillStyle = "#8D86A8"; g.beginPath(); g.arc(a, -3, 3, 0, 6.3); g.fill(); g.fillStyle = "#1B1330"; } g.restore(); };
  const mur = (g, L) => { g.fillStyle = deg(g, 0, HAUT, 0, 470, L); g.fillRect(0, HAUT, W, 440); };
  const porte = (g, x, y, w, h, fond) => { boite(g, x - 6, y - 8, w + 12, h + 8, 3, "#4C3F6A"); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fond(); g.restore(); g.fillStyle = deg(g, 0, y - 8, 0, y + 9, ["#E7E3F0", "#8E86A6", "#D8D2E6"]); g.fillRect(x - 3, y - 8, w + 6, 16); g.fillStyle = "rgba(30,20,60,.35)"; g.fillRect(x - 3, y - 1, w + 6, 1.4); g.fillRect(x - 3, y + 4, w + 6, 1.4); };
  const etagere = (g, x, y, w, L) => { L.forEach(([d, l, h, c]) => { boite(g, x + d, y - h, l, h, 2, deg(g, x + d, 0, x + d + l, 0, [teinte(c, 0.25), c, teinte(c, -0.3)])); boite(g, x + d + l * 0.2, y - h * 0.62, l * 0.6, h * 0.3, 1, "rgba(255,251,242,.8)"); }); g.fillStyle = "rgba(20,10,40,.45)"; g.fillRect(x, y + 3, w, 3); g.fillStyle = "#B8A9D8"; g.fillRect(x, y, w, 3.5); };
  const nuages = (g, L, a) => { g.fillStyle = "rgba(255,255,255," + a + ")"; for (const [x, y, r] of L) { g.beginPath(); g.ellipse(x, y, r * 1.9, r * 0.6, 0, 0, 6.3); g.ellipse(x - r * 0.4, y - r * 0.45, r * 0.8, r * 0.6, 0, 0, 6.3); g.ellipse(x + r * 0.5, y - r * 0.3, r * 0.7, r * 0.5, 0, 0, 6.3); g.fill(); } };
  const LIEUX = [
    { cadre: "#E0913E", fond: "#4A2C5E", sol: ["#8A5A4C", "#3E2440"], vif: "#FFD27A", mur(g) { mur(g, ["#F2B58A", "#C87F6E", "#7B4B66"]); porte(g, 18, 66, 324, 330, () => { g.fillStyle = deg(g, 0, 60, 0, 260, ["#5C8FD0", "#F7C9A0", "#FFB15E"]); g.fillRect(0, 60, W, 340); lueur(g, 262, 176, 120, "#FFE0A0", 0.6); g.fillStyle = "#FFFBE0"; g.beginPath(); g.arc(262, 176, 20, 0, 6.3); g.fill(); nuages(g, [[70, 98, 14], [180, 82, 10], [316, 112, 11]], 0.55); g.fillStyle = "#A8748C"; g.beginPath(); g.moveTo(0, 220); g.quadraticCurveTo(90, 176, 190, 208); g.quadraticCurveTo(280, 184, 360, 214); g.lineTo(360, 420); g.lineTo(0, 420); g.fill(); camion(g, 4, 176, 0.62, "#FFFBF2"); }); faisceau(g, [[230, 80], [330, 80], [250, 526], [40, 526]], "#FFD890", 0.42, 80, 520); } },
    { cadre: "#BFE6F8", fond: "#123F6E", sol: ["#5E9CC4", "#1C4A78"], vif: "#BFEBFF", mur(g) { mur(g, ["#D6F1FF", "#7DBBE0", "#2A6AA0"]); for (let i = 0; i < 5; i++) { g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 2; g.strokeRect(-4 + i * 74, 40, 74, 200); } boite(g, 126, 60, 108, 44, 8, "#EAF7FD"); g.fillStyle = "#1C5A8C"; for (const x of [150, 210]) { g.beginPath(); g.arc(x, 82, 17, 0, 6.3); g.fill(); g.fillStyle = "#9FD6F2"; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.571 + 0.4) * 8, 82 + Math.sin(i * 1.571 + 0.4) * 8, 8, 4, i * 1.571 + 0.4, 0, 6.3); g.fill(); } g.fillStyle = "#1C5A8C"; } g.fillStyle = "#F4FCFF"; for (let i = 0; i < 19; i++) { const l = 9 + i * 7 % 17; poly(g, [[i * 20 - 6, HAUT], [i * 20 + 12, HAUT], [i * 20 + 3, HAUT + l]]); g.fill(); } etagere(g, 2, 160, 60, [[2, 16, 26, "#8FC7E8"], [22, 14, 20, "#FFFFFF"], [40, 16, 30, "#B9A6F0"]]); etagere(g, 298, 160, 62, [[4, 18, 28, "#FFFFFF"], [26, 14, 22, "#8FC7E8"], [44, 14, 30, "#E5B4D9"]]); for (let i = 0; i < 26; i++) flocon(g, (i * 97) % 360, 118 + (i * 53) % 330, 2.5 + i % 3, "rgba(255,255,255,.55)"); faisceau(g, [[120, 100], [240, 100], [320, 526], [40, 526]], "#E8FAFF", 0.3, 100, 500); } },
    { cadre: "#C97B45", fond: "#123C40", sol: ["#4E7A78", "#173638"], vif: "#7FF0D8", mur(g) { mur(g, ["#20585A", "#2F7A78", "#123B40"]); const roue = (x, y, r, n, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, d = i % 2 ? r : r * 0.84; g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)); g.lineTo(x + d * Math.cos(a + Math.PI / n * 0.7), y + d * Math.sin(a + Math.PI / n * 0.7)); } g.closePath(); g.fill(); g.fillStyle = teinte(c.length === 7 ? c : "#888888", -0.35); g.beginPath(); g.arc(x, y, r * 0.6, 0, 6.3); g.fill(); g.fillStyle = c; for (let i = 0; i < 3; i++) { g.save(); g.translate(x, y); g.rotate(i * 1.047); g.fillRect(-r * 0.62, -r * 0.08, r * 1.24, r * 0.16); g.restore(); } g.beginPath(); g.arc(x, y, r * 0.18, 0, 6.3); g.fill(); }; roue(52, 128, 56, 14, "#B8703F"); roue(142, 92, 32, 9, "#D69A5C"); roue(318, 140, 66, 16, "#A8623A"); roue(238, 84, 26, 8, "#E0B070"); for (const [x, y] of [[20, 260], [342, 300], [14, 380], [348, 420]]) roue(x, y, 24, 8, "#8A5434"); for (const x of [90, 270]) lueur(g, x, 60, 90, "#8FFFE8", 0.45); faisceau(g, [[120, 44], [240, 44], [340, 526], [20, 526]], "#8FFFE8", 0.24, 44, 480); } },
    { cadre: "#D8C7F2", fond: "#3B2466", sol: ["#8C6BB0", "#33205A"], vif: "#FFC4EC", mur(g) { mur(g, ["#FBE3F2", "#D3AEE0", "#7E5CB0"]); const V = ["#FF9DB8", "#FFD36B", "#8FE0D8", "#B9A6F0", "#FFA76B", "#9FD4F5"]; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { g.fillStyle = V[(i * 2 + j * 3) % 6]; g.globalAlpha = 0.8; g.fillRect(96 + i * 28, 52 + j * 28, 26, 26); g.globalAlpha = 1; } lueur(g, 180, 96, 130, "#FFFFFF", 0.35); for (const y of [92, 148, 214, 280, 346, 412]) for (const x of [0, 292]) etagere(g, x, y, 68, [[4, 13, 26 + y % 9, V[y % 6]], [21, 16, 20, V[(y + 2) % 6]], [41, 12, 30, V[(y + 4) % 6]], [55, 11, 19, V[(y + 1) % 6]]]); [["#FF9DB8", 60], ["#8FE0D8", 150], ["#FFD36B", 240]].forEach(([c, x]) => faisceau(g, [[x + 30, 60], [x + 74, 60], [x + 40, 526], [x - 50, 526]], c, 0.34, 60, 526)); } },
    { cadre: "#E0503A", fond: "#2B1440", sol: ["#6A3C50", "#230F30"], vif: "#FF8A5C", mur(g) { mur(g, ["#2A1450", "#4B2060", "#2A1038"]); for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255," + (0.3 + i % 4 * 0.15) + ")"; g.fillRect(i * 83 % 360, 50 + i * 37 % 70, 1.6, 1.6); } g.fillStyle = "#1A0A30"; for (const [x, w, h] of [[0, 54, 92], [54, 40, 66], [262, 46, 78], [308, 52, 104]]) { g.fillRect(x, 214 - h, w, h); g.fillStyle = "#FFD27A"; for (let i = 0; i < 12; i++) if ((i * 7 + x) % 3) g.fillRect(x + 6 + i % 3 * 14, 222 - h + (i / 3 | 0) * 17, 7, 9); g.fillStyle = "#1A0A30"; } boite(g, 128, 60, 104, 34, 6, "#D8402B"); g.strokeStyle = CR; g.lineWidth = 2; g.stroke(); texte(g, "URGENCES", 180, 78, 18, CR); for (const x of [40, 320]) { boite(g, x - 9, 98, 18, 8, 2, "#3A3050"); g.fillStyle = "#FF6A3C"; g.beginPath(); g.arc(x, 98, 9, 3.14, 6.3); g.fill(); lueur(g, x, 94, 70, "#FF6A3C", 0.8); } camion(g, 6, 268, 0.5, "#FFFBF2"); for (let i = -1; i < 10; i++) { g.fillStyle = i % 2 ? "#ECD567" : "#26163C"; poly(g, [[i * 44, 526], [i * 44 + 44, 526], [i * 44 + 64, 512], [i * 44 + 20, 512]]); g.fill(); } } },
    { cadre: "#3F8FC4", fond: "#1E3A66", sol: ["#8FA6B8", "#33506E"], vif: "#FFF3B0", mur(g) { mur(g, ["#E9EEF4", "#B7C6D6", "#6E88A4"]); for (const x of [12, 194]) porte(g, x, 64, 154, 330, () => { g.fillStyle = deg(g, 0, 60, 0, 230, ["#3FA0E8", "#BFE6FA"]); g.fillRect(x, 60, 160, 340); nuages(g, [[x + 40, 96, 13], [x + 112, 122, 15]], 0.95); g.fillStyle = "#6FB87A"; g.fillRect(x, 196, 160, 210); g.fillStyle = "#8C97A6"; g.fillRect(x, 216, 160, 190); camion(g, x + 14, 222, 1.2, x < 100 ? "#EC7739" : "#7B57D6"); }); texte(g, "1", 26, 56, 15, N); texte(g, "2", 334, 56, 15, N); faisceau(g, [[40, 70], [150, 70], [110, 526], [-20, 526]], "#FFFFFF", 0.32, 70, 526); faisceau(g, [[220, 70], [330, 70], [380, 526], [250, 526]], "#FFFFFF", 0.32, 70, 526); } },
    { cadre: "#5C6AA0", fond: "#131A3E", sol: ["#26305C", "#0B1030"], vif: "#9FC0FF", mur(g) { mur(g, ["#121A40", "#1D2756", "#0C1230"]); poly(g, [[206, 52], [326, 52], [342, 116], [190, 116]]); g.fillStyle = deg(g, 0, 52, 0, 116, ["#23407E", "#5478B8"]); g.fill(); g.strokeStyle = "#0A0F28"; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(266, 52); g.lineTo(266, 116); g.stroke(); g.fillStyle = "#F4F6FF"; g.beginPath(); g.arc(296, 80, 13, 0, 6.3); g.fill(); lueur(g, 296, 80, 60, "#CFE0FF", 0.8); faisceau(g, [[200, 116], [330, 116], [230, 526], [10, 526]], "#9FC0FF", 0.24, 116, 520); boite(g, 30, 66, 70, 26, 4, "#1F9A5E"); texte(g, "SORTIE", 65, 80, 14, CR); lueur(g, 65, 80, 70, "#3EE08E", 0.65); for (const x of [120, 160]) { g.strokeStyle = "#39406A"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 44); g.lineTo(x, 66); g.stroke(); boite(g, x - 14, 66, 28, 7, 3, "#2C3560"); } } },
    { cadre: "#9A6A3C", fond: "#3E2A24", sol: ["#8A6038", "#38241C"], vif: "#FFC46B", mur(g) { mur(g, ["#7A5234", "#A8794A", "#5A3A26"]); g.fillStyle = "rgba(50,24,10,.4)"; for (let i = 0; i < 12; i++) g.fillRect(i * 32, 44, 2, 420); poly(g, [[0, 44], [360, 44], [360, 60], [190, 52], [170, 52], [0, 60]]); g.fillStyle = "#4A2C18"; g.fill(); const T = ["#B98B58", "#9A7248", "#C9A070", "#8D8798", "#A67C52"]; for (const x of [2, 300]) for (let j = 0; j < 9; j++) { const w = 46 + j * 13 % 12, d = j * 17 % 9; boite(g, x + d, 470 - j * 40, w, 38, 2, deg(g, 0, 470 - j * 40, 0, 508 - j * 40, [teinte(T[j % 5], 0.15), teinte(T[j % 5], -0.25)])); g.fillStyle = "rgba(255,240,210,.5)"; g.fillRect(x + d, 484 - j * 40, w, 4); if (j % 3 === 0) croix(g, x + d + w / 2, 494 - j * 40, 5, "#D8402B", 3); } g.strokeStyle = "#2A170C"; g.lineWidth = 2; g.beginPath(); g.moveTo(96, 44); g.lineTo(96, 84); g.stroke(); g.fillStyle = "#FFF3C0"; g.beginPath(); g.arc(96, 92, 9, 0, 6.3); g.fill(); lueur(g, 96, 92, 170, "#FFC46B", 0.8); faisceau(g, [[80, 90], [112, 90], [340, 526], [-40, 526]], "#FFC46B", 0.4, 90, 526); } },
    { cadre: "#ECB23C", fond: "#34214E", sol: ["#8C5A48", "#33203A"], vif: "#FFB45A", mur(g) { g.fillStyle = deg(g, 0, 44, 0, 330, ["#4A2E7A", "#D8587A", "#FF9A4E", "#FFD27A"]); g.fillRect(0, 44, W, 440); lueur(g, 96, 232, 150, "#FFD27A", 0.6); g.fillStyle = "#FFF3C0"; g.beginPath(); g.arc(96, 232, 32, 0, 6.3); g.fill(); g.strokeStyle = "#3A1E4C"; g.lineWidth = 7; g.beginPath(); g.moveTo(310, 480); g.lineTo(310, 76); g.lineTo(70, 76); g.moveTo(310, 76); g.lineTo(346, 100); g.stroke(); g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(80 + i * 19, 76); g.lineTo(90 + i * 19, 90); g.lineTo(99 + i * 19, 76); } g.moveTo(80, 90); g.lineTo(310, 90); g.moveTo(130, 90); g.lineTo(130, 150); g.stroke(); boite(g, 112, 150, 36, 24, 2, "#3A1E4C"); g.fillStyle = "#5A2C58"; g.fillRect(0, 300, W, 190); ["#7B3A5C", "#A84C54", "#5E3468", "#C4603F"].forEach((c, i) => { for (const x of [0, 296]) { boite(g, x + i % 2 * 8, 300 + i * 48, 58, 44, 2, c); g.fillStyle = "rgba(20,6,40,.3)"; for (let k = 0; k < 6; k++) g.fillRect(x + i % 2 * 8 + 6 + k * 9, 304 + i * 48, 2, 36); } }); } },
    { cadre: "#EC7739", fond: "#2A1C5E", sol: ["#C9D3EE", "#5C6AA8"], vif: "#FFE08A", mur(g) { g.fillStyle = deg(g, 0, 44, 0, 420, ["#0E1248", "#2B2F80", "#6A6AC0"]); g.fillRect(0, 44, W, 440); for (let i = 0; i < 50; i++) { g.fillStyle = "rgba(255,255,255," + (0.35 + i % 5 * 0.13) + ")"; g.beginPath(); g.arc(i * 71 % 360, 50 + i * 43 % 150, 0.8 + i % 3 * 0.5, 0, 6.3); g.fill(); } g.fillStyle = "#8E96D8"; g.beginPath(); g.moveTo(0, 230); g.quadraticCurveTo(80, 170, 170, 214); g.quadraticCurveTo(270, 160, 360, 220); g.lineTo(360, 500); g.lineTo(0, 500); g.fill(); g.fillStyle = "#2A3A6A"; for (const [x, h] of [[14, 60], [40, 44], [322, 56], [348, 70]]) for (let k = 0; k < 3; k++) { poly(g, [[x, 250 - h + k * h * 0.25], [x - 9 - k * 5, 250 - h * 0.5 + k * h * 0.27], [x + 9 + k * 5, 250 - h * 0.5 + k * h * 0.27]]); g.fill(); } g.fillStyle = "#E8EDFC"; g.fillRect(0, 262, W, 270); boite(g, 6, 122, 348, 410, [16, 16, 0, 0], deg(g, 0, 122, 0, 520, ["#FF9A5E", "#EC7739", "#A8481E"])); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2.5; g.stroke(); for (const x of [22, 338]) for (let k = 0; k < 3; k++) { boite(g, x - 8, 150 + k * 26, 16, 18, 5, k === 1 ? "#FFE08A" : "#FF5A3C"); lueur(g, x, 159 + k * 26, 30, k === 1 ? "#FFE08A" : "#FF5A3C", 0.6); } } },
  ];

  /* ----- images gardées des lots, puis une armoire dessinée en relief (la partie et les cartes de règles s'en servent) ----- */
  const RESERVE = new Map();
  function image(l, S, q) {
    const k = [l.forme, l.rot, l.genre, l.plat ? 1 : 0, l.cale ? 1 : 0, S, Math.round(q * 10), logoOk() ? 1 : 0].join("|"); let c = RESERVE.get(k); if (c) return c;
    if (RESERVE.size > 260) RESERVE.clear(); const w = larg(l.cel) * S + 6, h = haut(l.cel) * S + 6; c = toile(w * q, h * q); c.w = w; c.h = h; const g = c.getContext("2d"); g.scale(q, q); g.translate(3, 3); peindreLot(g, l, S); RESERVE.set(k, c); return c;
  }
  const BORDS = new Map(); const bordsDe = cel => { let B = BORDS.get(cel); if (!B) { B = contours(cel); BORDS.set(cel, B); } return B; };
  // geo : { X0, Y0, S, C, R, vx, vy }. Le fond est plus petit que l'ouverture : tout ce qui est devant montre son côté tourné vers le point de fuite.
  const geometrie = (C, R, S, X0, Y0) => ({ C, R, S, X0, Y0, vx: X0 + C * S / 2, vy: Y0 + R * S * 0.3 }), fuite = (o, x, y) => [o.vx + (x - o.vx) * PRO, o.vy + (y - o.vy) * PRO];
  function cotes(g, o, l, x, y) {
    const c = ton(l), S = o.S, froid = l.genre === "verre" ? 0.55 : 1; g.globalAlpha = froid;
    for (const V of coins(bordsDe(l.cel), S, 1.6)) for (let i = 0; i < V.length; i++) {
      const a = [x + V[i][0], y + V[i][1]], b = [x + V[(i + 1) % V.length][0], y + V[(i + 1) % V.length][1]], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]), nx = dy, ny = -dx;
      if (nx * (o.vx - a[0]) + ny * (o.vy - a[1]) <= 0) continue; const p = fuite(o, a[0], a[1]), q = fuite(o, b[0], b[1]); g.fillStyle = teinte(c.length === 7 ? c : "#999999", ny < 0 ? 0.12 : ny > 0 ? -0.62 : -0.42); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.fill();
    } g.globalAlpha = 1;
  }
  function ombre(g, o, l, x, y) { const [a, b] = fuite(o, x, y); g.fillStyle = "rgba(8,0,24,.3)"; for (const [i, j] of l.cel) g.fillRect(a + i * o.S * PRO + 7, b + j * o.S * PRO + 9, o.S * PRO, o.S * PRO); }
  const face = (g, o, l, x, y, q) => { const c = image(l, o.S, q); g.drawImage(c, x - 3, y - 3, c.w, c.h); };
  function coffrage(g, o, t) {
    const { X0, Y0, S, C, R } = o, X1 = X0 + C * S, Y1 = Y0 + R * S, A = fuite(o, X0, Y0), B = fuite(o, X1, Y1), c = t.cadre, f = t.fond;
    g.fillStyle = "rgba(8,0,30,.4)"; g.fillRect(X0 - 8, Y0 + 14, C * S + 28, R * S + 8); g.fillStyle = teinte(f, -0.4); g.fillRect(X0, Y0, C * S, R * S);
    g.fillStyle = deg(g, X0, 0, A[0], 0, [teinte(f, 0.32), teinte(f, 0.02)]); poly(g, [[X0, Y0], A, [A[0], B[1]], [X0, Y1]]); g.fill(); g.fillStyle = deg(g, B[0], 0, X1, 0, [teinte(f, -0.25), teinte(f, 0.1)]); poly(g, [[X1, Y0], [B[0], A[1]], B, [X1, Y1]]); g.fill(); g.fillStyle = deg(g, 0, B[1], 0, Y1, [teinte(f, -0.1), teinte(f, 0.4)]); poly(g, [[X0, Y1], [A[0], B[1]], B, [X1, Y1]]); g.fill();
    g.fillStyle = deg(g, 0, A[1], 0, B[1], [teinte(f, 0.24), teinte(f, 0.06), teinte(f, -0.22)]); g.fillRect(A[0], A[1], B[0] - A[0], B[1] - A[1]); g.fillStyle = rond(g, o.vx, A[1] + 20, C * S * 0.7, ["rgba(255,245,215,.3)", "rgba(255,245,215,.08)", "rgba(255,245,215,0)"]); g.fillRect(A[0], A[1], B[0] - A[0], B[1] - A[1]);
    g.strokeStyle = "rgba(255,255,255,.09)"; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < C; i++) { const a = fuite(o, X0 + i * S, Y0), b = fuite(o, X0 + i * S, Y1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(X0 + i * S, Y1); } for (let j = 1; j < R; j++) { const a = fuite(o, X0, Y0 + j * S), b = fuite(o, X1, Y0 + j * S); g.moveTo(X0, Y0 + j * S); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(X1, Y0 + j * S); } g.stroke(); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(A[0], A[1] - 1.5, B[0] - A[0], 2.5);
  }
  function montants(g, o, t, k) {
    const { X0, Y0, S, C, R } = o, X1 = X0 + C * S, Y1 = Y0 + R * S, c = t.cadre, e = 11 * k; for (const x of [X0 - e, X1]) { g.fillStyle = deg(g, x, 0, x + e, 0, [teinte(c, 0.5), c, teinte(c, -0.45)]); g.beginPath(); g.roundRect(x, Y0 - 9 * k, e, R * S + 12 * k, [4 * k, 4 * k, 0, 0]); g.fill(); g.strokeStyle = N; g.lineWidth = 1.4 * k; g.stroke(); g.save(); g.beginPath(); g.rect(x, Y0 - 3 * k, e, 26 * k); g.clip(); g.fillStyle = "#26163C"; for (let i = 0; i < 4; i++) { poly(g, [[x, Y0 + (i * 9 + 3) * k], [x + e, Y0 + (i * 9 - 4) * k], [x + e, Y0 + i * 9 * k], [x, Y0 + (i * 9 + 7) * k]]); g.fill(); } g.restore(); g.fillStyle = "rgba(255,255,255,.6)"; for (let r = 1; r < R; r++) { g.beginPath(); g.arc(x + e / 2, Y0 + r * S, 1.5 * k, 0, 6.3); g.fill(); } }
    g.fillStyle = deg(g, 0, Y1, 0, Y1 + 13 * k, [teinte(c, 0.45), c, teinte(c, -0.5)]); g.beginPath(); g.roundRect(X0 - e - 4 * k, Y1, C * S + 2 * e + 8 * k, 13 * k, 3 * k); g.fill(); g.strokeStyle = N; g.lineWidth = 1.4 * k; g.stroke();
  }
  // Une commande : lumière au fond, ruban lumineux au premier plan, étiquette. COM : teinte de chacune.
  const COM = ["#FFD84D", "#5FE8B8", "#FF9FD0"], comTon = (z, i) => z.genre === "froid" ? "#7FD6FF" : z.froidOn ? "#FFB45A" : COM[i % 3];
  function depliee(z, C) { const L = [...z.cel].map(i => [i % C, Math.floor(i / C)]); if (L.some(q => q[0] === 0) && L.some(q => q[0] === C - 1) && L.some((q, i, A) => !A.some(r => r[0] === Math.floor(C / 2)))) for (const q of L) if (q[0] < C / 2) q[0] += C; return L; }
  function lumiere(g, o, L, c, a, vide) { for (const [x, y] of L) { const X = o.X0 + x * o.S, Yy = o.Y0 + y * o.S; if (!vide(x, y)) continue; const q = fuite(o, X, Yy), S = o.S; g.fillStyle = voile(c, 0.2 * a); g.fillRect(q[0], q[1], S * PRO + 0.6, S * PRO + 0.6); g.fillStyle = voile(c, 0.34 * a); g.fillRect(X, Yy, S, S); } }
  function ruban(g, o, L, c, a, phase, k) { const B = contours(L), Q = coins(B, o.S, 1.5 * k).map(V => V.map(q => [q[0] + o.X0, q[1] + o.Y0])); tracer(g, Q, o.S * 0.16); g.lineJoin = "round"; g.strokeStyle = "rgba(18,2,48," + 0.65 * a + ")"; g.lineWidth = 5.4 * k; g.stroke(); g.strokeStyle = voile(c, a); g.lineWidth = 3 * k; g.stroke(); g.setLineDash([7 * k, 9 * k]); g.lineDashOffset = -phase; g.strokeStyle = "rgba(255,255,255," + 0.85 * a + ")"; g.lineWidth = 1.5 * k; g.stroke(); g.setLineDash([]); }

  /* ----- les règles illustrées ----- */
  const regles = (() => {
    const tr = (s, d) => ((s % d) + d) % d / d, u = (t, a, b) => { const v = bornes((t - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, q = 3;
    const L = (forme, rot, x, y, genre) => ({ forme, rot, genre: genre || "sec", cel: POSES[forme][rot], x, y });
    const doigt = (g, x, y, bas, tx, ty) => { if (tx !== undefined) { g.strokeStyle = "rgba(255,251,242,.6)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke(); } g.fillStyle = "rgba(255,251,242,.95)"; g.strokeStyle = "#5B2FC0"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, bas ? 8 : 11, 0, 6.3); g.fill(); g.stroke(); };
    const signe = (g, x, y, ok) => { g.fillStyle = ok ? "#2F8F5B" : "#C8324B"; g.beginPath(); g.arc(x, y, 11, 0, 6.3); g.fill(); g.strokeStyle = CR; g.lineWidth = 3; g.lineCap = "round"; if (ok) { g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 1, y + 4.5); g.lineTo(x + 5.5, y - 4.5); g.stroke(); } else croix(g, x, y, 4.2, CR, 3); };
    const FONDS = new Map(), scene = (g, W0, H0, th, C, R, S, X0, Y0, f) => { const t = LIEUX[th], o = geometrie(C, R, S, X0, Y0), cle = [th, C, R, S, X0, Y0].join(); let F = FONDS.get(cle); if (!F) { F = toile(W0 * q, H0 * q); const k = F.getContext("2d"); k.scale(q, q); k.fillStyle = deg(k, 0, 0, 0, H0, [teinte(t.vif, 0.35), teinte(t.cadre, 0.1), teinte(t.fond, 0.1)]); k.fillRect(0, 0, W0, H0); coffrage(k, o, t); FONDS.set(cle, F); } g.drawImage(F, 0, 0, W0, H0); const P = (l, dy) => { const x = X0 + l.x * S, y = Y0 + (l.y + (dy || 0)) * S; cotes(g, o, l, x, y); face(g, o, l, x, y, q); }; f(o, P, (cel, c, pris) => lumiere(g, o, cel, c, 1, (x, y) => !pris || !pris.some(l => l.cel.some(k => k[0] + l.x === x && k[1] + l.y === y))), (cel, c, s) => ruban(g, o, cel, c, 1, s * 14, 0.8)); montants(g, o, t, 0.55); return o; };
    const cable = (g, x, y) => { g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - 5); g.stroke(); boite(g, x - 9, y - 6, 18, 5, 2, "#ECD567"); g.lineWidth = 1.2; g.stroke(); };
    const rect = (x, y, w, h) => { const A = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) A.push([x + i, y + j]); return A; };
    const depart = (g, P, L0, t, s) => { const v = u(t, 0, 1); g.save(); g.translate(v * 60, -v * v * 74); g.globalAlpha = 1 - v; L0.forEach(l => P(l)); g.restore(); };
    const K = {
      glisser: { titre: "Glissez, touchez", texte: "Glissez pour déplacer le lot, touchez pour le tourner.", dessin(g, a, b, s) { const t = tr(s, 3), x = u(t, 0.05, 0.4) * 2, tourne = t > 0.62; scene(g, a, b, 0, 6, 4, 20, 20, 32, (o, P) => { const l = tourne ? L("equerre", 1, x, -1.2) : L("equerre", 0, x, -1.2); P(L("caisse", 0, 3, 2)); P(L("etui", 0, 0, 3)); cable(g, 40 + x * 20, 8); P(l); }); doigt(g, t < 0.5 ? 40 + x * 20 : 92, t < 0.5 ? 74 : 74, t < 0.45 || (t > 0.55 && t < 0.7), t < 0.45 ? 40 : undefined, 74); } },
      poser: { titre: "Tirez pour poser", texte: "Glissez vers le bas : le lot tombe à sa place.", dessin(g, a, b, s) { const t = tr(s, 2.6), v = Math.pow(bornes((t - 0.3) / 0.2, 0, 1), 2), y = -1.3 + v * 3.3; scene(g, a, b, 0, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(1, 2, 3, 2), l = L("equerre", 0, 1, y), f = [L("boite", 0, 3, 3), L("boite", 0, 2, 2)]; lum(z, COM[0], []); P(f[0]); P(L("fut", 0, 4, 2)); if (t < 0.3) cable(g, 60, 6); P(l); rub(z, COM[0], s); }); doigt(g, 138, 34 + u(t, 0.12, 0.34) * 48, t > 0.08 && t < 0.4, 138, 34); if (t > 0.56) signe(g, 144, 18, true); } },
      remplir: { titre: "Remplissez la zone", texte: "Commande pleine : tous ses lots partent d'un coup.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = Math.pow(bornes((t - 0.12) / 0.18, 0, 1), 2), parti = t > 0.46; scene(g, a, b, 0, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = [...rect(1, 2, 3, 2), [1, 1]], F = [L("caisse", 0, 1, 2)], l = L("boite", 0, 1, -1.2 + v * 2.2); if (!parti) { lum(z, COM[0], []); F.forEach(f => P(f)); P(l); rub(z, COM[0], s); } else depart(g, P, [...F, L("boite", 0, 1, 1)], (t - 0.46) / 0.4, s); P(L("etui", 0, 4, 3)); }); if (parti && t < 0.95) { texte(g, "+100", 92, 84 - u(t, 0.46, 0.8) * 30, 20, "#FFF3B0"); signe(g, 144, 18, true); } } },
      haut: { titre: "Restez sous le bord", texte: "Trop de lots à côté : ça déborde. Au troisième, c'est fini.", dessin(g, a, b, s) { const t = tr(s, 3), v = Math.pow(bornes((t - 0.2) / 0.25, 0, 1), 2); scene(g, a, b, 0, 6, 4, 20, 20, 32, (o, P, lum, rub) => { lum(rect(3, 2, 3, 2), COM[0], []); rub(rect(3, 2, 3, 2), COM[0], s); P(L("fut", 0, 0, 2)); P(L("equerre", 0, 1, 0)); P(L("boite", 0, 0, 1)); P(L("colis", 0, 0, -2.6 + v * 0.7)); }); if (t > 0.48) signe(g, 34, 12, false); } },
      froid: { titre: "Triez le froid", texte: "Flocon dans la zone bleue, soleil dans l'autre.", dessin(g, a, b, s) { const t = tr(s, 3.4), bon = t < 0.5, w = bon ? t * 2 : t * 2 - 1, v = Math.pow(bornes((w - 0.15) / 0.3, 0, 1), 2), x = bon ? 0 : 4; scene(g, a, b, 1, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(0, 2, 2, 2), y = rect(4, 2, 2, 2); lum(z, "#7FD6FF", []); lum(y, "#FFB45A", []); if (bon || w < 0.45) P(L("etui", 0, x, -1.2 + v * 4.2, "froid")); else { g.save(); g.translate((w - 0.45) * 90, -(w - 0.45) * 60); P(L("etui", 0, 4, 3, "froid")); g.restore(); } rub(z, "#7FD6FF", s); rub(y, "#FFB45A", s); flocon(g, 40, 66, 7, "#FFF"); soleil(g, 120, 66, 7, "#FFF"); }); if (w > 0.5) signe(g, bon ? 40 : 120, 20, bon); } },
      tourne: { titre: "Suivez le tour", texte: "À chaque tour, tout avance d'une colonne à droite.", dessin(g, a, b, s) { const t = tr(s, 2.8), v = u(t, 0.35, 0.6); scene(g, a, b, 2, 6, 4, 20, 20, 32, (o, P, lum, rub) => { g.save(); g.beginPath(); g.rect(20, 0, 120, 112); g.clip(); g.translate(v * 20, 0); const z = [...rect(1, 2, 2, 2), [1, 1]]; lum(z, COM[1], []); P(L("etui", 0, 1, 3)); P(L("fut", 0, 3, 2)); P(L("boite", 0, -1, 3)); rub(z, COM[1], s); g.restore(); }); g.strokeStyle = CR; g.fillStyle = CR; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(52, 18); g.lineTo(98, 18); g.stroke(); poly(g, [[96, 8], [114, 18], [96, 28]]); g.fill(); } },
      verre: { titre: "Rien sur le verre", texte: "Posez-le en dernier : un lot dessus, et il casse.", dessin(g, a, b, s) { const t = tr(s, 3.6), bon = t >= 0.5, w = (t * 2) % 1, v = Math.pow(bornes((w - 0.15) / 0.28, 0, 1), 2); scene(g, a, b, 3, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(2, 2, 2, 2), des = bon ? L("etui", 0, 2, 3) : L("etui", 0, 2, 3, "verre"), h = L("etui", 0, 2, -1.2 + v * 3.2, bon ? "verre" : "sec"); lum(z, COM[2], []); if (bon || w < 0.44) P(des); else for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#BFFFF5" : "#FFD866"; const d = (w - 0.44) * 60; poly(g, [[80 + Math.cos(i * 0.8) * d, 98 + Math.sin(i * 0.8) * d * 0.6], [86 + Math.cos(i * 0.8) * d, 101 + Math.sin(i * 0.8) * d * 0.6], [80 + Math.cos(i * 0.8) * d, 106 + Math.sin(i * 0.8) * d * 0.6]]); g.fill(); } P(h); rub(z, COM[2], s); }); if (w > 0.48) signe(g, 144, 20, bon); } },
      meche: { titre: "Battez la mèche", texte: "La plus courte d'abord : trois perdues, c'est fini.", dessin(g, a, b, s) { const t = tr(s, 3); scene(g, a, b, 4, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(0, 2, 2, 2), y = rect(3, 1, 3, 3); lum(z, "#FF7A50", []); lum(y, COM[1], []); P(L("etui", 0, 0, 3)); P(L("tube", 0, 3, 3)); rub(z, "#FF7A50", s); rub(y, COM[1], s); const jauge = (x, y0, r, k, c) => { g.fillStyle = "rgba(20,4,62,.9)"; g.beginPath(); g.arc(x, y0, r, 0, 6.3); g.fill(); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(x, y0, r - 4, -1.57, -1.57 + 6.283 * k); g.stroke(); }; jauge(40, 40, 15, Math.max(0.03, 0.4 - t * 0.36), "#FF7A50"); jauge(110, 26, 15, 0.95 - t * 0.3, COM[1]); }); doigt(g, 40, 88 - 3 * Math.sin(t * 6.28), true); } },
      double: { titre: "Deux moitiés", texte: "Garnissez les deux armoires : elles partent ensemble.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = Math.pow(bornes((t - 0.12) / 0.2, 0, 1), 2), parti = t > 0.5; scene(g, a, b, 5, 7, 4, 18, 17, 40, (o, P, lum, rub) => { const z = rect(0, 2, 2, 2), y = rect(5, 2, 2, 2), F = [L("fut", 0, 0, 2), L("etui", 0, 5, 3)], l = L("etui", 0, 5, -1.2 + v * 3.2); g.fillStyle = deg(g, 71, 0, 89, 0, ["#BFE3F5", "#3F8FC4", "#1E4A70"]); g.fillRect(71, 38, 18, 74); if (!parti) { lum(z, COM[0], []); lum(y, COM[0], []); F.forEach(f => P(f)); P(l); rub(z, COM[0], s); rub(y, COM[0], s); } else depart(g, P, [...F, L("etui", 0, 5, 2)], (t - 0.5) / 0.4, s); }); if (parti) signe(g, 80, 20, true); } },
      nuit: { titre: "Suivez la lampe", texte: "Seul votre lot est éclairé ; les rubans brillent encore.", dessin(g, a, b, s) { const t = tr(s, 3.4), x = 0.5 + 3.5 * (0.5 - 0.5 * Math.cos(t * 6.283)); scene(g, a, b, 6, 6, 4, 20, 20, 32, (o, P, lum, rub) => { P(L("fut", 0, 0, 2)); P(L("equerre", 0, 4, 2)); g.fillStyle = "rgba(4,4,26,.72)"; g.fillRect(0, 0, a, b); faisceau(g, [[34 + x * 20, 0], [46 + x * 20, 0], [66 + x * 20, 120], [14 + x * 20, 120]], "#FFF0B8", 0.75, 0, 124); P(L("fut", 0, x, -1.1)); const z = rect(2, 2, 2, 2); rub(z, COM[0], s); }); } },
      perimes: { titre: "Couvrez les périmés", texte: "Croix rouge : couvert par une commande pleine, il part.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = Math.pow(bornes((t - 0.12) / 0.2, 0, 1), 2), parti = t > 0.48; scene(g, a, b, 7, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(1, 1, 3, 3), F = [L("caisse", 0, 1, 2, "perime")], l = L("tube", 0, 1, -1.2 + v * 2.2); P(L("boite", 0, 0, 3)); P(L("etui", 0, 4, 3)); if (!parti) { lum(z, COM[1], []); F.forEach(f => P(f)); P(l); rub(z, COM[1], s); } else depart(g, P, [...F, L("tube", 0, 1, 1)], (t - 0.48) / 0.4, s); }); if (parti) signe(g, 144, 18, true); } },
      lourd: { titre: "Lâchez le coffre", texte: "Il écrase la pile sous lui et bouche les trous.", dessin(g, a, b, s) { const t = tr(s, 3), v = Math.pow(bornes((t - 0.15) / 0.22, 0, 1), 2), k = t > 0.37; scene(g, a, b, 8, 6, 4, 20, 20, 32, (o, P) => { P(L("fut", 0, 0, 2)); if (!k) { P(L("portoir", 2, 2, 2)); P(L("boite", 0, 5, 3)); P(L("fut", 0, 2, -2 + v * 2, "lourd")); } else { for (const [x, y] of [[2, 3], [3, 3], [2, 2], [4, 3], [4, 2]]) { const c = L("boite", 0, x, y); c.plat = true; P(c); } P(L("boite", 0, 5, 3)); P(L("fut", 0, 2, y0(t), "lourd")); } }); if (t > 0.5) signe(g, 144, 18, true); } },
      silhouette: { titre: "Garnissez la forme", texte: "Toute la silhouette, sans oublier une seule case.", dessin(g, a, b, s) { const t = tr(s, 3.6), n = Math.floor(t * 7); scene(g, a, b, 9, 8, 5, 15, 20, 36, (o, P, lum, rub) => { const z = [...rect(0, 0, 5, 4), ...rect(5, 1, 2, 3)].map(c => [c[0], c[1] + 1]), F = [L("caisse", 0, 0, 3), L("fut", 0, 3, 3), L("fut", 0, 5, 3), L("caisse", 0, 0, 1), L("fut", 0, 3, 1), L("etui", 0, 5, 2)]; lum(z, "#FFE08A", []); F.slice(0, n).forEach(f => P(f)); rub(z, "#FFE08A", s); }); if (n > 5) signe(g, 144, 18, true); } },
      cordeau: { titre: "Livrez au cordeau", texte: "Aucun lot qui dépasse du ruban : prime de précision.", dessin(g, a, b, s) { const t = tr(s, 3.4), bon = t > 0.5; scene(g, a, b, 0, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(1, 2, 3, 2); lum(z, COM[0], []); P(L("tube", 0, 1, 3)); P(L("tube", 0, bon ? 1 : 2, 2)); if (!bon) { P(L("boite", 0, 1, 2)); } rub(z, COM[0], s); }); signe(g, 144, 18, bon); if (bon) texte(g, "+", 118, 20, 26, "#FFF3B0"); } },
      serie: { titre: "Tenez la série", texte: "Cinq lots de suite dans le ruban : un sac de calage offert.", dessin(g, a, b, s) { const t = tr(s, 3.2), n = Math.min(5, Math.floor(t * 9)), v = Math.pow(bornes((t - 0.66) / 0.15, 0, 1), 2); scene(g, a, b, 3, 6, 4, 20, 20, 32, (o, P, lum, rub) => { const z = rect(0, 2, 6, 2), F = [L("etui", 0, 0, 3), L("etui", 0, 3, 3), L("boite", 0, 5, 3), L("etui", 0, 0, 2), L("etui", 0, 3, 2)]; lum(z, COM[1], []); F.slice(0, n).forEach(f => P(f)); if (n > 4) for (const [x, y] of [[2, 3], [2, 2], [5, 2]]) { const c = L("boite", 0, x, -2 + (y + 2) * v); c.cale = true; P(c); } rub(z, COM[1], s); }); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? "#7BE0B0" : "rgba(38,7,109,.35)"; g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.arc(48 + i * 16, 14, 5.5, 0, 6.3); g.fill(); g.stroke(); } } },
    };
    const y0 = t => bornes(0.2 + (t - 0.37) * 4, 0, 1) * 1 - 0;
    const N0 = [["glisser", "poser", "remplir", "haut"], ["froid"], ["tourne"], ["verre"], ["meche", "cordeau"], ["double"], ["nuit", "serie"], ["perimes"], ["lourd"], ["silhouette"]];
    const DE = [["meche"], ["froid", "tourne"], ["verre", "tourne"], ["verre", "nuit"], ["perimes", "meche"], ["double", "meche"], ["nuit", "froid"], ["lourd", "tourne"], ["meche", "verre"], ["silhouette", "nuit"]];
    return n => { n = Math.max(0, Math.floor(n) || 0); return (n < N0.length ? N0[n] : DE[(n - N0.length) % DE.length]).map(k => K[k]); };
  })();

  /* ================= La partie ================= */
  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), n = opt.niveau || 0, p = plan(n), s = creer(p, opt.graine || tirage(n)), th = LIEUX[p.theme], S = Math.min(Math.floor(300 / p.C), Math.floor(330 / p.R)), geo = geometrie(p.C, p.R, S, (W - p.C * S) / 2, BAS - 13 - p.R * S), { X0, Y0 } = geo;
    const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches), tactile = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window, soir = n >= DESSINES.length && !p.nuit;
    const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.6, 1.1], PAD = { x: 262, y: 548, w: 88, h: 80 };
    let horl = 0, lance = false, clos = false, tFin = 0, minuterie = 0, dit = 0, plus = 0, vuP = 0, secousse = 0, msg = "", msgC = Y, msgT = -9, decor = null, rDecor = 0, logoVu = false, compteEclats = 0, pince = 0, chariot = 180, bande = 0, pad = 0, penche = 0, alerte = 0;
    const vols = [], bulles = [], bouts = [], feux = [], ondes = [], poudre = [], eclairs = [], teintes = new Map(); let rang = 0;
    cv.setAttribute("aria-label", "Le quai des caisses. " + p.titre + " : " + p.objectif + ". Flèches gauche et droite pour déplacer le lot, flèche haut pour le tourner, flèche bas ou espace pour le poser.");
    const tz = z => { const k = z.groupe ? "g" + z.groupe : z.id; if (!teintes.has(k)) { const pris = new Set(s.zones.map(y => teintes.get(y.groupe ? "g" + y.groupe : y.id)).filter(v => v !== undefined).map(v => v % 3)); while (pris.has(rang % 3)) rang++; teintes.set(k, rang++); } return p.froid ? z.genre === "froid" ? "#7FD6FF" : "#FFB45A" : p.genre === "silhouette" ? "#FFE08A" : COM[teintes.get(k) % 3]; };
    const cx = c => X0 + c * S, cy = r => Y0 + r * S;

    /* ----- décor peint une fois à la définition de l'écran ----- */
    function peindre(r) {
      const c = toile(W * r, H * r), g = c.getContext("2d"); g.scale(r, r); g.fillStyle = th.sol[1]; g.fillRect(0, 0, W, H); th.mur(g);
      g.fillStyle = deg(g, 0, BAS - 22, 0, H, [th.sol[0], teinte(th.sol[0], -0.2), th.sol[1]]); g.fillRect(0, BAS - 22, W, H - BAS + 22); g.strokeStyle = "rgba(20,4,50,.22)"; g.lineWidth = 1.2; g.beginPath(); for (let i = -9; i < 10; i++) { g.moveTo(180 + i * 34, BAS - 22); g.lineTo(180 + i * 74, H); } for (const y of [BAS - 8, BAS + 18, BAS + 60]) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); lueur(g, 180, BAS + 40, 190, th.vif, 0.3);
      g.fillStyle = rond(g, 180, BAS + 4, p.C * S * 0.66, ["rgba(8,0,30,.6)", "rgba(8,0,30,.3)", "rgba(8,0,30,0)"]); g.save(); g.translate(0, BAS * 0.86); g.scale(1, 0.14); g.beginPath(); g.arc(180, BAS + 4, p.C * S * 0.66, 0, 6.3); g.fill(); g.restore();
      if (soir) { g.fillStyle = "rgba(16,6,60,.42)"; g.fillRect(0, HAUT, W, H); lueur(g, 180, 70, 200, "#FFE0A0", 0.3); }
      coffrage(g, geo, th); montants(g, geo, th, 1);
      /* le rail de la grue */ g.fillStyle = "rgba(10,0,40,.3)"; g.fillRect(0, 63, W, 7); g.fillStyle = deg(g, 0, 48, 0, 63, ["#FFF0A8", "#ECB23C", "#8C5A14"]); g.fillRect(0, 48, W, 15); g.fillStyle = "#26163C"; for (let i = 0; i < 19; i++) { poly(g, [[i * 20, 60], [i * 20 + 8, 60], [i * 20 + 14, 51], [i * 20 + 6, 51]]); g.fill(); } g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(0, 48, W, 1.4);
      /* le tapis d'arrivée */ boite(g, 10, 610, 164, 20, 8, "rgba(10,0,40,.45)"); for (const x of [26, 150]) { g.fillStyle = "#4A3A7A"; g.fillRect(x, 604, 8, 30); } boite(g, 8, 596, 166, 15, 7, deg(g, 0, 596, 0, 611, ["#6A7690", "#2E3650"])); g.strokeStyle = N; g.lineWidth = 1.5; g.stroke(); texte(g, "À SUIVRE", 14, 561, 10.5, CR, "left");
      return c;
    }

    /* ----- messages, éclats, évènements du cœur ----- */
    const annoncer = (t, c) => { msg = t; msgC = c || Y; msgT = horl; }, bulle = (x, y, t, c, k) => { bulles.push({ x, y, t: 0, m: t, c: c || Y, k: k || 15 }); if (bulles.length > 6) bulles.shift(); };
    // Trois éclats par seconde au plus, toutes causes confondues ; aucun en mouvement réduit.
    const flash = (x, y, c, k, d) => { if (calme) return; while (eclairs.length && horl - eclairs[0] > 1) eclairs.shift(); if (eclairs.length >= 3) return; eclairs.push(horl); compteEclats++; feux.push({ x, y, c, r: k || 80, d: d || 0.6, t: 0 }); };
    const gerbe = (x, y, k, v, C) => { if (calme) return; if (ALLEGE.cran) k = Math.ceil(k / 2); for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); bouts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * 0.55, t: 0, m: 0.6 + Math.random() * 0.5, r: Math.random() * 6, w: Math.random() * 16 - 8, l: 2 + Math.random() * 3.6, c: C[i % C.length] }); } if (bouts.length > 120) bouts.splice(0, bouts.length - 120); };
    const poussiere = (l, k) => { if (calme) return; for (const [x, y] of l.cel) if (!l.cel.some(q => q[0] === x && q[1] === y + 1)) for (let i = 0; i < k; i++) poudre.push({ x: cx(l.x + x + Math.random()), y: cy(l.y + y + 1), vx: (Math.random() - 0.5) * 70, r: 2 + Math.random() * 4, t: 0, m: 0.35 + Math.random() * 0.2 }); if (poudre.length > 60) poudre.splice(0, poudre.length - 60); };
    const centre = l => [cx(l.x + larg(l.cel) / 2), cy(l.y - (l.dec || 0) + haut(l.cel) / 2)]; let tic = -9; const petit = q => { if (horl - tic > 0.08) { tic = horl; vib(q); } }, tremble = v => { if (!calme) secousse = Math.max(secousse, v); };
    const gain = v => { plus += v; return v ? " + " + v : ""; };                    // ce qui s'affiche est exactement ce qui est gagné en haut
    const JOUE = {
      glisse: () => petit("tic"), tourne: () => petit("tic"), leve: () => {}, prend: () => { pince = 1; bande = 1; if (souris !== null) viser(s, colDe(souris)); }, lache: () => { pince = -1; }, bute: l => { bulle(centre(l)[0], centre(l)[1] + 30, "Pas sur le poteau", "#FF9A80"); vib("rate"); },
      pose: l => { l.choc = 1; poussiere(l, 3); vib("coup"); if (l.genre === "lourd") tremble(0.25); }, serie: e => { const [x, y] = centre(e.l); bulle(x, y, gain(e.g).trim() + (e.n >= 3 ? "  série × " + e.n : ""), e.n >= 3 ? FETE[e.n % 5] : CR, e.n >= 3 ? 15 : 14); }, bonus: () => { annoncer("Série de 5 : sac de calage offert", "#7BE0B0"); vib("ok"); },
      hors: l => { const [x, y] = centre(l); bulle(x, y, "Hors commande : -" + RG.hors + " s", "#FF9A80"); vib("rate"); }, trou: e => { bulle(cx(e.c + 0.5), cy(surface(s, e.c)) - 6, "Trou : la commande s'allonge", "#FFB08A", 13); vib("rate"); },
      cale: l => { gerbe(centre(l)[0], centre(l)[1], 16, 130, ["#F4FFF2", "#B9E2BA"]); vib("ok"); }, refus: l => { const [x, y] = centre(l); renvoi(l, 1); bulle(x, y, "Mauvaise zone : -" + RG.refus + " s", "#FF9A80"); vib("rate"); }, casse: l => { const [x, y] = centre(l); gerbe(x, y, 22, 190, ["#BFFFF5", "#8FE0D8", "#FFFFFF", "#FFD866"]); bulle(x, y, "Verre cassé : -" + RG.casse + " s", "#FF9A80"); vib("rate"); tremble(0.14); },
      bloquee: z => { const m = milieu(s, [...z.cel]); bulle(cx(m[0]), cy(m[1]), "Fermée par le verre", "#FF9A80"); }, tasse: e => { const [x, y] = centre(e.l); poussiere(e.l, 9); gerbe(x, y + S, 18, 170, ["#D9A25C", "#A98052", "#F2DFA8"]); bulle(x, y - 10, "Tassé" + gain(e.g), Y, 18); vib("boum"); tremble(0.34); },
      part: e => { const l = e.l, [x, y] = centre(l); vols.push({ l, x, y, t: e.benne ? 0 : -Math.random() * 0.1, d: x > 180 ? 1 : -1, b: !!e.benne, c: Math.random() - 0.5 }); if (vols.length > 40) vols.shift(); },
      livre: e => { const x = cx(e.x), y = cy(e.y), v = e.froid ? "#7FD6FF" : tz(e.z); for (const i of e.T) ondes.push({ x: cx(i % s.C), y: cy(Math.floor(i / s.C)), t: 0, c: v }); flash(x, y, v, 150, 0.7); gerbe(x, y, 26, 250, [v, CR, Y, "#7BE0B0"]); bulle(x, y, e.z.grande ? "Silhouette garnie" : e.n ? e.n + (e.n > 1 ? " périmés évacués" : " périmé évacué") : "Commande partie", CR, 17); if (e.g) bulle(x, y - 24, gain(e.g).trim(), Y, 20); if (e.net) bulle(x, y + 22, "Au cordeau !", "#7BE0B0", 16); if (e.lien > 1) annoncer("Livraisons enchaînées × " + e.lien, FETE[e.lien % 5]); vib(e.net || e.lien > 1 ? "bravo" : "ok"); tremble(0.1); },
      deborde: v => { annoncer(v > 0 ? "Ça déborde ! Reste " + v + (v > 1 ? " essais" : " essai") : "Armoire débordée", "#FF8A70"); vib("rate"); tremble(0.3); }, benne: () => annoncer("La benne dégage le dessus", "#FF9A80"), perdue: e => { const m = milieu(s, [...e.z.cel]); bulle(cx(m[0]), cy(m[1]), "Trop tard !", "#FF8A70", 17); annoncer("Commande perdue : " + e.n + " sur 3", "#FF8A70"); vib("rate"); }, zone: () => {}, prime: g => annoncer("Prime d'objectif" + gain(g), "#7BE0B0"), tapis: () => petit("tic"), echange: () => { bande = 1; },
      fin: ok => { if (ok) { flash(180, 300, "#7BE0B0", 300, 1); gerbe(180, 280, 40, 330, FETE); } },
    };
    const renvoi = (l, d) => { const [x, y] = centre(l); vols.push({ l, x, y, t: 0, d: x > 180 ? 1 : -1, b: true, c: 0.4 * d }); };

    /* ----- ce qui bouge ----- */
    const q0 = () => Math.min(2.6, rDecor), libreCase = (x, y) => { const c = colonne(s, x); return !s.g[y * s.C + c] || s.g[y * s.C + c] < 0; };
    function contenu() {
      const o = p.tourne && s.tourneT > 0 && !calme ? -(s.tourneT / 0.45) * S : 0, Z = s.zones.map(z => ({ z, c: tz(z), L: depliee(z, s.C), a: lance ? Math.min(1, (s.t - z.ne) * 3 + (z.ne ? 0.15 : 1)) : 1 })), T = p.tourne ? [0, -s.C, s.C] : [0], X1 = X0 + s.C * S;
      ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0 - 3 * S, s.C * S, (s.R + 3) * S); ctx.clip();
      const vu = (x, w) => x < X1 && x + w > X0;
      for (const k of T) { ctx.save(); ctx.translate(k * S + o, 0); for (const q of Z) lumiere(ctx, Object.assign({}, geo, { vx: geo.vx - k * S - o }), q.L.filter(c => vu(cx(c[0] + k) + o, S)), q.c, q.a, libreCase); ctx.restore(); }
      const V = []; for (const l of s.lots) for (const k of T) { const x = cx(l.x + k) + o; if (vu(x, larg(l.cel) * S)) V.push([l, x, cy(l.y - l.dec)]); }
      if (ALLEGE.cran < 2) for (const [l, x, y] of V) ombre(ctx, geo, l, x, y); for (const i of s.fixes) if (!p.poteau) bloc(i);
      for (const [l, x, y] of V) cotes(ctx, geo, l, x, y); if (p.poteau) poteau(); for (const i of s.fixes) if (!p.poteau) blocF(i);
      for (const [l, x, y] of V) { const c = image(l, S, q0()), k = calme || !l.choc ? 0 : Math.sin(l.choc * 3.14) * 0.05; if (k) ctx.drawImage(c, x - 3 - c.w * k / 2, y - 3 + c.h * k, c.w * (1 + k), c.h * (1 - k)); else ctx.drawImage(c, x - 3, y - 3, c.w, c.h); }
      if (!p.nuit) rubans(Z, T, o, 1); if (p.tourne) { ctx.fillStyle = deg(ctx, X0, 0, X1, 0, ["rgba(6,0,24,.62)", "rgba(6,0,24,.12)", "rgba(255,255,255,.05)", "rgba(255,255,255,.08)", "rgba(255,255,255,.05)", "rgba(6,0,24,.12)", "rgba(6,0,24,.62)"]); ctx.fillRect(X0, Y0, s.C * S, s.R * S); }
      ctx.restore(); return { Z, T, o };
    }
    function rubans(Z, T, o, a) { for (const k of T) { ctx.save(); ctx.translate(k * S + o, 0); for (const q of Z) if (k === 0 || q.L.some(c => c[0] >= s.C || o)) { let c = q.c, u = 1; if (q.z.delai) { u = 1 - (s.t - q.z.ne) / q.z.delai; if (u < 0.35) c = "#FF6A48"; } ruban(ctx, geo, q.L, c, q.a * a, calme ? 0 : horl * 16, 1); } ctx.restore(); } }
    function etiquettes(Z, T, o) {
      for (const q of Z) { const z = q.z, haut0 = Math.min(...q.L.map(c => c[1])), L = q.L.filter(c => c[1] === haut0), m = (Math.min(...L.map(c => c[0])) + Math.max(...L.map(c => c[0])) + 1) / 2; let x = cx(m) + o; if (x > X0 + s.C * S) x -= s.C * S; const v = vides(s, z), y = cy(haut0) - 1; x = bornes(x, X0 + 24, X0 + s.C * S - 24);
        const w = z.delai ? 54 : p.froid ? 50 : 34; boite(ctx, x - w / 2, y - 9, w, 18, 9, "rgba(20,4,62,.94)"); ctx.strokeStyle = q.c; ctx.lineWidth = 1.6; ctx.stroke(); let X = x; if (z.delai) { const u = bornes(1 - (s.t - z.ne) / z.delai, 0, 1), c = u < 0.35 ? "#FF6A48" : u < 0.6 ? "#FFB45A" : "#7BE0B0"; ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x - 16, y, 5.4, 0, 6.3); ctx.stroke(); ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(x - 16, y, 5.4, -1.57, -1.57 + 6.283 * u); ctx.stroke(); X = x + 7; } if (p.froid) { (z.genre === "froid" ? flocon : soleil)(ctx, x - 14, y, 6.5, q.c); X = x + 7; } texte(ctx, v ? "-" + v : "OK", X, y + 0.8, 12.5, CR); }
    }
    function bloc(i) { const x = cx(i % s.C), y = cy(Math.floor(i / s.C)), l = { cel: [[0, 0]], genre: "lourd", forme: "boite" }; ombre(ctx, geo, l, x, y); cotes(ctx, geo, l, x, y); }
    function blocF(i) { const x = cx(i % s.C), y = cy(Math.floor(i / s.C)); ctx.fillStyle = deg(ctx, x, y, x + S, y + S, ["#A5AEC6", "#6A7490", "#454E68"]); ctx.fillRect(x + 0.6, y + 0.6, S - 1.2, S - 1.2); ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, S - 8, S - 8); ctx.clip(); ctx.strokeStyle = "rgba(236,213,103,.75)"; ctx.lineWidth = 4; ctx.beginPath(); for (let k = -1; k < 4; k++) { ctx.moveTo(x + k * 12, y + S); ctx.lineTo(x + k * 12 + S, y); } ctx.stroke(); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.strokeRect(x + 0.6, y + 0.6, S - 1.2, S - 1.2); }
    function poteau() { const x = cx(p.poteau), y = Y0, h = s.R * S; ctx.fillStyle = deg(ctx, x, 0, x + S, 0, [teinte(th.cadre, 0.55), th.cadre, teinte(th.cadre, -0.5)]); ctx.fillRect(x, y, S, h); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, S, h); ctx.fillStyle = "rgba(255,255,255,.55)"; for (let r = 0; r < s.R; r++) for (const d of [0.2, 0.8]) { ctx.beginPath(); ctx.arc(x + S * d, cy(r + 0.5), 1.8, 0, 6.3); ctx.fill(); } pion(ctx, x + S / 2, cy(1.1), S * 0.4); ctx.fillStyle = "#ECD567"; ctx.fillRect(x, y, S, 5); }
    function fantome() {
      const l = s.main; if (!l || l.phase !== "tenu" || clos) return; const y = tombe(s, l.cel, l.x, l.y), Q = l.cel.map(([a, b]) => [colonne(s, l.x + a), y + b, l.x + a]); let mal = perche(s, l); if (p.froid && s.zones.some(z => z.genre !== l.genre && Q.some(([c, r]) => z.cel.has(r * s.C + c)))) mal = true; if (p.verre && Q.some(([c, r]) => { const b = s.par.get(s.g[(r + 1) * s.C + c]); return b && b.genre === "verre"; })) mal = true;
      const B = coins(bordsDe(l.cel), S, 2.5).map(V => V.map(q => [q[0] + cx(l.x), q[1] + cy(y)])); for (const [, r, a] of Q) { if (r < 0) continue; const z = s.zones.some(z => z.cel.has(r * s.C + colonne(s, a))); ctx.fillStyle = mal ? "rgba(255,90,60,.34)" : z ? "rgba(255,255,255,.42)" : "rgba(255,255,255,.14)"; ctx.fillRect(cx(a) + 2, cy(r) + 2, S - 4, S - 4); } tracer(ctx, B, S * 0.13); ctx.strokeStyle = mal ? "#FF7A5C" : "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      if (mal && y >= 0) croix(ctx, cx(l.x + larg(l.cel) / 2), cy(y + haut(l.cel) / 2), S * 0.26, "#FFFBF2", 5);
    }
    function grue() {
      const l = s.main, w = l ? larg(l.cel) * S : 40, gx = l ? cx(l.vx) + w / 2 : chariot, ly = l ? cy(l.y) : 104; if (l && l.phase === "tenu") chariot = gx; const x = chariot, tenu = l && l.phase === "tenu", yb = tenu ? ly - 7 : 92, inc = calme ? 0 : penche;
      ctx.strokeStyle = "#1B1330"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x - 7, 68); ctx.lineTo(x - 7, yb - 4); ctx.moveTo(x + 7, 68); ctx.lineTo(x + 7, yb - 4); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 7.8, 68); ctx.lineTo(x - 7.8, yb - 4); ctx.moveTo(x + 6.2, 68); ctx.lineTo(x + 6.2, yb - 4); ctx.stroke();
      boite(ctx, x - 24, 50, 48, 22, 6, deg(ctx, 0, 50, 0, 72, ["#7E5BE0", "#3A1A94", "#1C0552"])); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); for (const d of [-15, 15]) { ctx.fillStyle = "#D8D2E6"; ctx.beginPath(); ctx.arc(x + d, 50, 4.6, 0, 6.3); ctx.fill(); ctx.stroke(); } pion(ctx, x, 61, 9);
      if (l) { const y = ly; if (l.phase === "chute" && !calme) { ctx.fillStyle = deg(ctx, 0, y - 90, 0, y, ["rgba(255,255,255,0)", "rgba(255,255,255,.4)"]); for (let i = 0; i < larg(l.cel); i++) ctx.fillRect(cx(l.x + i) + 5, y - 90, S - 10, 90); } ctx.save(); if (inc && tenu) { ctx.translate(gx, ly); ctx.rotate(inc); ctx.translate(-gx, -ly); } cotes(ctx, geo, l, cx(l.vx), y); face(ctx, geo, l, cx(l.vx), y, q0()); ctx.restore(); }
      const m = tenu ? Math.min(w * 0.5 + 3, 52) : 20 + 10 * Math.max(0, pince < 0 ? 1 : 0), Yb = yb; boite(ctx, x - m, Yb - 5, m * 2, 7, 3, deg(ctx, 0, Yb - 5, 0, Yb + 2, ["#FFF0A8", "#D89A2C"])); ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.stroke(); for (const d of [-1, 1]) { const o = tenu ? 0 : 5; ctx.fillStyle = "#D89A2C"; poly(ctx, [[x + d * m, Yb - 3], [x + d * (m + 4), Yb - 3], [x + d * (m + 4 + o), Yb + 13], [x + d * (m - 3 + o), Yb + 13], [x + d * (m + o), Yb + 9]]); ctx.fill(); ctx.stroke(); }
    }
    const nuitT = p.nuit ? toile(W / 3, H / 3) : null;
    function obscurite(etat) {
      const g = nuitT.getContext("2d"), l = s.main; g.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = clos && s.reussi ? "rgba(3,3,24,.25)" : "rgba(3,3,24,.86)"; g.fillRect(0, HAUT, W, BAS - HAUT); g.globalCompositeOperation = "destination-out"; const trou = (x, y, r, a) => { g.fillStyle = rond(g, x, y, r, ["rgba(0,0,0," + a + ")", "rgba(0,0,0," + a * 0.7 + ")", "rgba(0,0,0,0)"]); g.fillRect(x - r, y - r, 2 * r, 2 * r); };
      trou(chariot, 62, 60, 0.8); if (l) { const x = cx(l.vx + larg(l.cel) / 2), y = cy(l.y + haut(l.cel) / 2), b = cy(tombe(s, l.cel, l.x, l.y) + haut(l.cel) / 2), w = larg(l.cel) * S * 0.5; trou(x, y, 82, 1); g.fillStyle = deg(g, 0, y, 0, b + 40, ["rgba(0,0,0,.6)", "rgba(0,0,0,.5)", "rgba(0,0,0,0)"]); poly(g, [[x - w, y], [x + w, y], [x + w + 26, b + 40], [x - w - 26, b + 40]]); g.fill(); trou(x, b, 74, 0.9); } for (const f of feux) trou(f.x, f.y, f.r * 1.4, 1 - f.t / f.d); ctx.drawImage(nuitT, 0, 0, W, H);
      const a = calme ? 0.75 : 0.62 + 0.3 * Math.sin(horl * 1.6); ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0 - S, s.C * S, (s.R + 1) * S); ctx.clip(); rubans(etat.Z, etat.T, etat.o, a); ctx.restore();
    }
    function quai() {
      /* les deux lots suivants, sur le tapis */ const Sm = 15; ctx.save(); ctx.beginPath(); ctx.rect(8, 552, 168, 80); ctx.clip(); const d = calme ? 0 : bande * 74; for (let i = 0; i < 2; i++) { const l = s.file[i], w = larg(l.cel) * Sm, h = haut(l.cel) * Sm, x = 48 + i * 76 + d - w / 2, y = 596 - h, k = i ? 0.8 : 1; ctx.fillStyle = "rgba(10,0,40,.35)"; ctx.fillRect(x + 4, 594, w, 4); ctx.globalAlpha = i ? 0.8 : 1; const c = image(l, 30, 2); ctx.drawImage(c, x - 1.5, y - 1.5, c.w / 2, c.h / 2); ctx.globalAlpha = 1; } ctx.fillStyle = "rgba(255,255,255,.4)"; for (let i = 0; i < 9; i++) { const x = 14 + ((i * 19 + (calme ? 0 : d)) % 160); ctx.fillRect(x, 600, 8, 2.4); } ctx.restore();
      /* la série */ texte(ctx, "SÉRIE", 218, 562, 10.5, CR); const k = s.serie % RG.serieCalage; for (let i = 0; i < 5; i++) { const x = 196 + i * 11, on = i < k || (k === 0 && s.serie > 0 && s.calages > 0); ctx.fillStyle = on ? "#7BE0B0" : "rgba(20,4,62,.55)"; ctx.beginPath(); ctx.arc(x, 577, 4, 0, 6.3); ctx.fill(); ctx.strokeStyle = CR; ctx.lineWidth = 1; ctx.stroke(); } ctx.save(); ctx.globalAlpha = s.calages ? 1 : 0.35; const c = image({ forme: "tube", rot: 0, genre: "calage", cel: POSES.tube[0] }, 30, 2); ctx.drawImage(c, 218 - c.w * 0.27, 592, c.w * 0.54, c.h * 0.54); ctx.restore(); if (s.calages) texte(ctx, "× " + s.calages, 218, 622, 12, Y);
      /* le bouton de pose */ const e = pad > 0 ? 4 : 0; boite(ctx, PAD.x, PAD.y + 6, PAD.w, PAD.h - 6, 18, "#8E3A12"); boite(ctx, PAD.x, PAD.y + e, PAD.w, PAD.h - 8, 18, deg(ctx, 0, PAD.y, 0, PAD.y + PAD.h, ["#FFB070", "#EC7739", "#C9551E"])); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.roundRect(PAD.x + 8, PAD.y + 5 + e, PAD.w - 16, 8, 4); ctx.fill(); ctx.fillStyle = CR; const x = PAD.x + PAD.w / 2, y = PAD.y + e; poly(ctx, [[x - 8, y + 16], [x + 8, y + 16], [x + 8, y + 30], [x + 18, y + 30], [x, y + 48], [x - 18, y + 30], [x - 8, y + 30]]); ctx.fill(); texte(ctx, "POSER", x, y + 60, 13, CR);
    }
    const NOMS = { livrer: "COMMANDES", perimes: "PÉRIMÉS PARTIS", silhouette: "SILHOUETTES" };
    function bandeau() {
      ctx.fillStyle = deg(ctx, 0, 0, 0, HAUT, ["#3A1A94", "#1C0552"]); ctx.fillRect(0, 0, W, HAUT); ctx.fillStyle = "#ECD567"; ctx.fillRect(0, HAUT - 2, W, 2); for (const [x, w] of [[5, 62], [71, 180], [255, 100]]) boite(ctx, x, 4, w, HAUT - 10, 8, "rgba(255,255,255,.1)");
      const sec = Math.max(0, Math.ceil(s.reste)), al = sec <= 10 && !clos; ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(20, 21, 9, 0, 6.3); ctx.stroke(); ctx.strokeStyle = al ? O : Y; ctx.beginPath(); ctx.arc(20, 21, 9, -1.57, -1.57 + 6.283 * bornes(s.reste / p.temps, 0, 1)); ctx.stroke(); texte(ctx, sec, 48, 22, 19, al ? "#FF9A70" : CR);
      const f = Math.min(p.but, s.fait); texte(ctx, NOMS[p.genre], 79, 13.5, 10, "#CFC0F5", "left"); texte(ctx, f + " / " + p.but, 244, 13.5, 13, Y, "right"); const l = 164 / p.but; for (let i = 0; i < p.but; i++) { const plein = i < f, part = i === f ? avance(s) * p.but - f : 0; boite(ctx, 79 + i * l, 23, l - 2.5, 10, 4, "rgba(10,2,40,.7)"); if (plein || part > 0.08) boite(ctx, 79 + i * l, 23, (l - 2.5) * (plein ? 1 : part), 10, 4, plein ? "#5FD3A0" : "#E8B23C"); }
      texte(ctx, "ESSAIS", 348, 13.5, 10, "#CFC0F5", "right"); for (let i = 0; i < p.vies; i++) { const x = 344 - i * 15, on = i < s.vies; ctx.fillStyle = on ? "#ECB23C" : "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(x, 31, 5.4, 3.14, 6.3); ctx.lineTo(x + 7, 32.5); ctx.lineTo(x - 7, 32.5); ctx.fill(); }
    }
    function conseil() { if (lance || clos) return; boite(ctx, 22, 206, 316, 58, 16, "rgba(20,4,62,.9)"); ctx.strokeStyle = "rgba(236,213,103,.7)"; ctx.lineWidth = 1.5; ctx.stroke(); texte(ctx, n ? p.nouveau ? p.nouveau.split(" : ")[0].slice(0, 44) : p.objectif : "Remplissez les zones entourées", 180, 224, 13, CR); texte(ctx, tactile ? "Glissez, touchez pour tourner, tirez vers le bas" : "Souris ou flèches, clic pour tourner, espace pour poser", 180, 246, tactile ? 13 : 11.5, Y); }

    let pleine = 0, posee = -1;
    function dessiner() {
      if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * DEFINITION[ALLEGE.cran])); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = th.sol[1]; ctx.fillRect(0, 0, W, H); return; } if (logoOk() !== logoVu) { logoVu = logoOk(); rDecor = 0; } if (r !== rDecor) { rDecor = r; decor = peindre(r); avant = 0; }
      ctx.fillStyle = th.sol[1]; ctx.fillRect(0, 0, W, H); ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 60) * secousse * 12, Math.cos(horl * 53) * secousse * 10); ctx.drawImage(decor, 0, 0, W, H);
      if (p.theme === 9 && !calme && !ALLEGE.cran) { ctx.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 26; i++) { const y = 70 + (i * 61 + horl * (18 + i % 5 * 5)) % 450, x = (i * 83 + Math.sin(horl + i) * 12) % 360; if (x > X0 - 12 && x < X0 + s.C * S + 12 && y > Y0 - 10) continue; ctx.beginPath(); ctx.arc(x, y, 1.4 + i % 3 * 0.6, 0, 6.3); ctx.fill(); } }
      const etat = contenu(); ctx.save(); fantome(); ctx.restore();
      for (const o of ondes) { const u = o.t / 0.5; ctx.fillStyle = voile(o.c, 0.55 * (1 - u)); ctx.fillRect(o.x, o.y, S, S); }
      if (alerte > 0.02) { const a = alerte * (calme ? 0.4 : 0.3 + 0.15 * Math.sin(horl * 5)); ctx.fillStyle = deg(ctx, 0, Y0 - 8, 0, Y0 + S * 2, ["rgba(255,70,40," + a + ")", "rgba(255,70,40,0)"]); ctx.fillRect(X0, Y0 - 8, s.C * S, S * 2); }
      if (p.nuit) { obscurite(etat); fantome(); } etiquettes(etat.Z, etat.T, etat.o); grue();
      for (const e of poudre) { ctx.globalAlpha = 0.5 * (1 - e.t / e.m); ctx.fillStyle = "#F4E6D0"; ctx.beginPath(); ctx.arc(e.x, e.y - e.t * 16, e.r * (1 + e.t * 3), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      quai();
      for (const v of vols) { if (v.t < 0) continue; const u = v.t / 0.75, k = v.b ? 1 - u * 0.3 : 1 + 0.35 * Math.sin(Math.min(1, u * 1.3) * 3.14) * (calme ? 0 : 1), c = image(v.l, S, q0()), x = v.x + (calme ? 0 : v.d * (v.b ? 150 : 60) * u + v.c * 60 * u), y = v.y + (calme ? 0 : v.b ? -70 * u + 260 * u * u : -150 * u + 40 * u * u); ctx.save(); ctx.globalAlpha = bornes((1 - u) * 1.8, 0, 1); ctx.translate(x, y); if (!calme) ctx.rotate((v.d * 0.25 + v.c * 0.5) * u * (v.b ? 2.4 : 1)); ctx.scale(k, k); ctx.drawImage(c, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); }
      for (const f of feux) lueur(ctx, f.x, f.y, f.r * (1 + 0.4 * f.t / f.d), f.c, 0.75 * (1 - f.t / f.d));
      for (const e of bouts) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.t / e.m); ctx.translate(e.x, e.y); ctx.rotate(e.r); ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(e.r * 1.7))); ctx.fillStyle = e.c; ctx.fillRect(-e.l, -e.l * 0.6, e.l * 2, e.l * 1.2); ctx.restore(); }
      for (const b of bulles) { const u = b.t / 1.15; ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; const z = b.k * (calme ? 1 : 1 + 0.35 * Math.max(0, 1 - b.t * 7)); ctx.font = "800 " + z + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 8, x = bornes(b.x, m, W - m), y = Math.max(HAUT + 44, b.y - (calme ? 0 : u * 30)); ctx.lineJoin = "round"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); } ctx.globalAlpha = 1;
      if (horl - msgT < 1.7 && !clos) { ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(msg).width + 34; ctx.globalAlpha = Math.min(1, (1.7 - horl + msgT) * 4); boite(ctx, 180 - w / 2, 527, w, 25, 12.5, "rgba(20,4,62,.96)"); ctx.strokeStyle = msgC; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, msg, 180, 540.5, 15, msgC); ctx.globalAlpha = 1; }
      conseil(); if (clos) { ctx.globalAlpha = calme ? 1 : Math.min(1, tFin / 0.25); boite(ctx, 46, 284, 268, 78, 20, "rgba(18,3,58,.94)"); const c = s.reussi ? "#7BE0B0" : O; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); const t = s.reussi ? "Quai libéré !" : s.panne.charAt(0).toUpperCase() + s.panne.slice(1); texte(ctx, t, 180, 311, t.length > 22 ? 17 : 21, c); texte(ctx, s.reussi ? s.reste >= 1 ? Math.floor(s.reste) + " s d'avance au camion" : "Juste avant la fermeture" : "Objectif à " + Math.floor(100 * avance(s)) + " %", 180, 339, 13.5, CR); const LP = s.primes || []; if (LP.length) { boite(ctx, 46, 368, 268, 14 + LP.length * 23, 16, "rgba(18,3,58,.94)"); ctx.lineWidth = 2; ctx.stroke(); LP.forEach((q, i) => { if (i >= vuP) return; texte(ctx, q[0], 60, 387 + i * 23, 13, CR, "left"); texte(ctx, "+ " + q[1], 300, 387 + i * 23, 14, Y, "right"); }); } ctx.globalAlpha = 1; }
      ctx.restore(); bandeau();
    }

    /* ----- commandes : doigt (glisser, toucher, tirer vers le bas), souris (suivre, cliquer), clavier ----- */
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }, geste = () => { if (!lance && decor) lance = true; };
    let doigt = null, souris = null, touches = new Map(); const surPad = (x, y) => x > PAD.x - 8 && y > PAD.y - 10, larguer = () => { pad = 0.18; geste(); lacher(s); };
    const colDe = x => { const l = s.main; return l ? (x - X0) / S - larg(l.cel) / 2 : 0; };
    const bas = e => { if (e.button) return; e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} if (clos || doigt) return; const [x, y] = pos(e); if (surPad(x, y)) { larguer(); return; } doigt = { id: e.pointerId, x, y, x0: x, y0: y, t: horl, l: s.main, c: s.cx, bouge: false, pose: false, souris: e.pointerType === "mouse", x1: x, y1: y }; };
    const bouge = e => {
      const [x, y] = pos(e); if (clos) return; if (e.pointerType === "mouse" && !(doigt && doigt.bouge) && y < BAS) { souris = x; if (s.main) { geste(); viser(s, colDe(x)); } }
      const d = doigt; if (!d || d.id !== e.pointerId || d.pose) return; if (d.l !== s.main) { d.l = s.main; d.x0 = d.x1 = x; d.y1 = y; d.c = s.cx; } const dx = x - d.x0, c0 = s.cx; if (Math.hypot(x - d.x, y - d.y) > 10) d.bouge = true;
      // Tirer vers le bas : un trait franc depuis le dernier changement de colonne, sans condition de vitesse (un appareil lent espace ses évènements).
      if (y < d.y1) d.y1 = y; if (y - d.y1 > 42 && y - d.y1 > 1.5 * Math.abs(x - d.x1)) { d.pose = true; larguer(); return; }
      if (!d.souris && Math.abs(dx) > 7) { geste(); const v = d.c + dx / (S * 0.92); viser(s, v); if (s.main) { const m = s.C - larg(s.main.cel); if (v < -0.5 || v > m + 0.5) { d.x0 = x; d.c = bornes(v, 0, m); } } if (s.cx !== c0) { d.x1 = x; d.y1 = y; } }
    };
    const leve = e => { const d = doigt; if (!d || d.id !== e.pointerId) return; doigt = null; if (!d.bouge && !d.pose && horl - d.t < 0.45 && !clos) { geste(); pivoter(s, 1); } }, perdu = e => { if (doigt && doigt.id === e.pointerId) doigt = null; };
    const SENS = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
    const appui = e => { if (clos) return; if (e.code in SENS) { e.preventDefault(); souris = null; if (!touches.has(e.code)) { touches.set(e.code, 0.19); geste(); if (s.main) viser(s, s.cx + SENS[e.code]); } } else if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "KeyR") { e.preventDefault(); if (!e.repeat) { geste(); pivoter(s, 1); } } else if (e.code === "ArrowDown" || e.code === "Space" || e.code === "Enter" || e.code === "KeyS") { e.preventDefault(); if (!e.repeat) larguer(); } }, relache = e => touches.delete(e.code), oubli = () => { touches.clear(); doigt = null; };
    cv.addEventListener("pointerdown", bas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", perdu); window.addEventListener("keydown", appui); window.addEventListener("keyup", relache); window.addEventListener("blur", oubli);
    const retirer = () => { window.removeEventListener("keydown", appui); window.removeEventListener("keyup", relache); window.removeEventListener("blur", oubli); };

    let vue = -1; const annonceScore = (v, e) => { v = Math.min(v, 3000 * p.coef); e = Math.round((e || v) / 10) * 10; if (v === dit && e === vue) return; dit = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (e) {} };
    function finir() {
      clos = true; oubli(); vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = [], pl = (k, a, b) => k + " " + (k > 1 ? b : a);
      if (!s.reussi) d.push(s.panne, "objectif à " + Math.floor(100 * avance(s)) + " %"); d.push(pl(st.commandes, "commande partie", "commandes parties")); if (st.cordeau) d.push(st.cordeau + " au cordeau"); if (st.liens) d.push(pl(st.liens, "enchaînée", "enchaînées")); if (st.serie > 2) d.push("série de " + st.serie + " lots"); if (s.reussi) d.push(Math.floor(Math.max(0, s.reste)) + " s gagnées", "pour gagner plus : " + (s.fautes > 1 ? "aucun lot égaré" : s.style < 0.6 * p.st0 ? "remplissez sans dépasser et enchaînez" : "allez plus vite"));
      const t = d.join(", "); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, s.reussi ? 2600 : 1500);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins ; rendu si l'image n'y gagne rien (téléphone bridé à 30).
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul; imgs = cumul = 0; if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const vieillir = (L, dt, m) => { for (const e of L) e.t += dt; for (let i = L.length - 1; i >= 0; i--) if (L[i].t > (m || L[i].d || L[i].m)) L.splice(i, 1); };
    const arret = boucle(borne => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : borne, dt = d > 0.5 ? borne : d; avant = ici; cadence(d); horl += dt; secousse -= dt; pad -= dt; bande = Math.max(0, bande - dt * 5);
      if (!lance && horl > 9) lance = true; for (const [k, v] of touches) { let r = v - dt; if (r <= 0) { if (s.main) viser(s, s.cx + SENS[k]); r = 0.05; } touches.set(k, r); }
      const l0 = s.main, v0 = l0 ? l0.vx : 0; if (decor && (lance || clos)) pas(s, dt); if (!clos && decor) { for (const e of s.evts) { if (JOUE[e.k]) JOUE[e.k](e.v); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.k === "livre" && e.v.net ? "nette" : e.k, { combo: s.serie }); } s.evts.length = 0; if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ chrono: s.fini || s.reussi || !(s.reste > 0) ? 99 : s.reste }); annonceScore(s.pts, coeur.enVue(s)); if (s.fini) finir(); } if (clos) { tFin += dt; s.evts.length = 0; while (vuP < (s.primes || []).length && (calme || tFin > 0.5 + vuP * 0.4)) { const v = s.primes[vuP++][1]; plus += v; vib("tic"); annonceScore(dit + v, coeur.enVue(s)); } }
      const vit = s.main && s.main === l0 && dt ? (s.main.vx - v0) / dt : 0; penche += (bornes(vit * 0.012, -0.13, 0.13) - penche) * Math.min(1, dt * 14); let hm = 0; for (let c = 0; c < s.C; c++) if (c !== p.poteau) hm = Math.max(hm, s.R - surface(s, c)); alerte += ((hm >= s.R - 1 ? 1 : 0) - alerte) * Math.min(1, dt * 5);
      for (const e of bouts) { e.vy += 520 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.r += e.w * dt; } for (const e of poudre) e.x += e.vx * dt; vieillir(bouts, dt); vieillir(poudre, dt); vieillir(bulles, dt, 1.15); vieillir(ondes, dt, 0.5); vieillir(feux, dt); vieillir(vols, dt, 0.75);
      dessiner();
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.allege = ALLEGE; stop.geo = geo; stop.vue = () => ({ plus, score: dit }); Object.defineProperty(stop, "eclats", { get: () => compteEclats }); Object.defineProperty(stop, "lance", { get: () => lance, set: v => { lance = v; } });   // pour le banc d'essai seulement
    return stop;
  }

  PharmacoArcadeNiveaux.caisses = {
    stats: [{ cle: "commandes", nom: "Commandes parties" }, { cle: "cordeau", nom: "Livrées au cordeau" }, { cle: "liens", nom: "Livraisons enchaînées" }, { cle: "lots", nom: "Lots posés" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer, _coeur: coeur,
  };
})();
