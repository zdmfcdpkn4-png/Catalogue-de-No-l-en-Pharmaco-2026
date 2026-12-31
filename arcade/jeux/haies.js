/* Le sprint du couloir, version salle d'arcade : une livraison par niveau, dix lieux, puis des tournées sans fin. Contrat : outils/arcade/CONTRAT.md.
   Le préparateur court tout seul, trois boîtes dans les bras. Sauter (bref ou tenu), glisser sous ce qui pend, second appui en l'air : salto.
   On gagne en arrivant avant l'heure. Un choc ne coupe pas l'élan : il fait trébucher, tomber une boîte et baisser le multiplicateur (× 1 à × 4). Seul le vide arrête.
   Quatre actes par parcours (mise en route, montée, pic, sprint final) ; aux niveaux 3, 5 et 9, un tremplin mène à un passage haut facultatif, dessous toujours libre.
   Du niveau 4 au 10, chaque niveau apporte un geste neuf, joué en séquences (SEQ) : files, poignée, charge, cadence, luge, murs, rival. Un seul geste demandé à la fois ; une couleur par geste :
   orange, bouton de droite ; violet, bouton de gauche ; bleu, le doigt qui file de côté. À l'arrivée, la part d'obstacles heurtés donne l'étoile (bande).
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Le cœur (parcours, physique, points) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/haies-etalon.js).
   L'image est une vraie perspective tournée : la course fuit vers le fond, à droite ; ce qui arrive grandit en approchant. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const PAS = 1 / 120, M = 25, DEMI = 7, DEBOUT = 78, ACCROUPI = 36;      // M : px pour un mètre ; le coureur mesure 78, 36 en glissade
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, pl = (k, un, des) => k + " " + (k > 1 ? des : un), fois = m => "× " + String(m).replace(".", ",");

  /* ================= Le cœur ================= */
  // Saut : impulsion, puis gravité allégée tant que le bouton reste tenu entre seuil et tenue. salto : durée d'un tour. trebuche : durée d'un choc, à demi-allure ; vide : arrêt au fond d'un trou.
  // grace : saut encore accepté après le bord d'un vide ; pris : portée pour ramasser ; rampe : impulsion du tremplin ; haut : hauteur du passage ; recul : ce que le chariot fou gagne à chaque choc (rc d'un niveau l'emporte).
  const RH = { g: 1800, saut: 420, seuil: 0.14, tenue: 0.34, gTenu: 150, trebuche: 0.36, vide: 0.95, tampon: 0.11, grace: 0.07, salto: 0.26, glisse: 0.5, glisseMax: 1, ras: 8, bord: 16, gainSalto: 12, sur: 34, cafe: 60, dCafe: 3.5, chariot: 570, recul: 235, pris: 25, rampe: 700, haut: 108, sprint: .07 };
  // Les points, avant le coefficient du niveau : 1 000 à l'arrivée, puis ce que vaut un parcours parfait (2 500 en tout), et les risques en plus.
  // net : obstacles franchis ; vert : impulsions parfaites ; mult : multiplicateur ; chrono : avance (elle-même multipliée) ; pile : les trois boîtes livrées ; defi : mini-défi ; sprint : dernier acte sans choc.
  // haut : passage haut ; ras, salto, or : par obstacle, pour 22 obstacles.
  const PTS = { net: 30, vert: 450, mult: 340, chrono: 380, pile: 150, canon: 40, flacons: 50, defi: 60, sprint: 30, haut: 70, ras: 10, salto: 3, or: 6 };
  // En course, chaque réussite verse PART de sa valeur, plus COURSE partagés entre les obstacles : un parcours parfait reste sous 1 000. L'arrivée à l'heure complète jusqu'à 1 000 (prime d'objectif), puis paie l'avance, les gestes, les boîtes et le défi.
  const COURSE = 480, PART = .45, CAL = [12, 2, -.1, .03];                           // CAL : gestes retenus pour le recentrage du juge, amortissement, bornes (s)
  const JUSTE = .034, CANON = [.1, .35];                                             // JUSTE (s) : écart toléré pour une impulsion parfaite ; CANON (s) : fenêtre après le signal
  // À l'arrivée, la part des obstacles heurtés donne l'étoile, en continu : aucun, 2 000 et plus ; jusqu'à un sur six, 1 500 et plus ; un sur deux, 1 000. Les gestes, l'avance et le défi remplissent la largeur ; un choc garde toujours sous 2 000. Rend [départ, largeur].
  const bande = (f, nb) => { if (f < 1) return f <= 0 ? [2000, 500] : bande(1, nb).map((v, i) => mel([2000, 500][i], v, f)); const r = Math.min(1, f / nb), b = r < 1 / 6 ? 1840 - 2040 * r : Math.max(1000, 1500 - 1500 * (r - 1 / 6)); return [b, r < 1 / 6 ? Math.min(370, 1990 - b) : Math.max(250, 370 - 360 * (r - 1 / 6))]; };
  const JAUGE = 8, ACTES = [.15, .5, .8];                                            // JAUGE (s) : la jauge du multiplicateur se vide en ce temps ; ACTES : début de la montée, du pic, du sprint
  // w : longueur, h : hauteur à franchir (un peu moins que le dessin) ; bas : hauteur libre dessous (à passer en glissant) ; sol : ne gêne que les pieds posés ; vr : roule vers le joueur.
  const TYPES = { petit: { w: 26, h: 24 }, fut: { w: 24, h: 30 }, haie: { w: 14, h: 38, grand: 1 }, large: { w: 60, h: 36, grand: 1 }, flaque: { w: 112, h: 1, sol: 1, grand: 1 }, trou: { w: 128, h: 1, sol: 1, trou: 1, grand: 1 },
    bas: { w: 50, bas: 46 }, long: { w: 138, bas: 46 }, roule: { w: 30, h: 30, vr: 92 }, chute: { w: 28, h: 26 }, brasb: { w: 32, h: 30, bras: 1 }, brash: { w: 32, bas: 46, bras: 1 },
    // Les gestes neufs, un par niveau du 4 au 10. t : le geste demandé ; long : vide trop large pour un saut (il faut tenir une poignée, ou rebondir).
    mur: { w: 34, t: "file" }, charge: { w: 0, t: "file" }, suit: { w: 0, t: "file" }, double: { w: 0, t: "file" }, rail: { sol: 1, trou: 1, long: 1, grand: 1 }, gouffre: { sol: 1, trou: 1, long: 1, grand: 1 }, lache: { w: 0, t: "lache" }, latte: { w: 0, t: "tape" }, porte: { w: 0, t: "guide" }, gauche: { w: 0, t: "gauche" }, droite: { w: 0, t: "droite" } };
  const FILES = { 2: [34, -34], 3: [60, 0, -60] };                                    // profondeur de chaque file, de la gauche du coureur (vers le mur) à sa droite
  // AVANT (s) : instant idéal du geste avant l'obstacle ; MARGE (s) : ce qui est accepté autour.
  const AVANT = { file: .28, lache: 0, tape: 0, guide: .3, gauche: 0, droite: 0 }, MARGE = { file: .16, lache: .17, tape: .16, guide: .2, gauche: .17, droite: .17 };
  // Une séquence remplace les obstacles ordinaires pendant quelques secondes : un seul geste à la fois. x0, x1 : son étendue ; nb : files ouvertes ; f : allure ; L : ses étapes.
  const SEQ = {
    files(X, v, q, h) { const nb = q.nb || 2, S = { nb, L: [] }; let c = 1, x = X + 1.3 * v; for (let i = 0; i < q.c; i++) { c = nb === 2 ? 1 - c : c === 1 ? (h() < .5 ? 0 : 2) : 1; S.L.push({ k: "mur", x, f: c }); x += (q.pas || .95) * v; } S.x1 = x - (q.pas || .95) * v + .55 * v; return S; },
    rail(X, v, q) { const w = Math.round((q.w || 1.7) * v); return { f: 1.1, L: [{ k: "rail", x: X, w }, { k: "lache", x: X + w - 30 }], x1: X + w + .45 * v }; },
    charge(X, v, q) { const S = { nb: 3, L: [] }; for (let i = 0; i < q.c; i++) S.L.push({ k: "charge", x: X + (1.5 + i * (q.pas || 1.6)) * v }); S.x1 = S.L[q.c - 1].x + .6 * v; return S; },
    cadence(X, v, q) { const S = { f: .95, L: [] }; for (let i = 0; i < q.c; i++) S.L.push({ k: "latte", x: X + (1.25 + i * (q.pas || .56)) * v }); S.x1 = S.L[q.c - 1].x + .4 * v; return S; },
    luge(X, v, q, h) { const S = { f: 1.12, L: [] }; let c = h() < .5 ? 1 : -1; for (let i = 0; i < q.c; i++) { S.L.push({ k: "porte", x: X + (1.35 + i * (q.pas || 1)) * v, z: c * (24 + 34 * h()) }); c = -c; } S.x1 = S.L[q.c - 1].x + .5 * v; return S; },
    murs(X, v, q) { const pas = q.pas || .58, w = Math.round((.5 + (q.c - 1) * pas + .5) * v), S = { L: [{ k: "gouffre", x: X, w }], x1: X + w + .4 * v }; for (let i = 0; i < q.c; i++) S.L.push({ k: i % 2 ? "droite" : "gauche", x: X + (.5 + i * pas) * v }); return S; },
    rival(X, v, q, h) { const S = { nb: 3, L: [] }; let c = 1, x = X + 1.7 * v; for (let i = 0; i < q.c; i++) { c = c === 1 ? (h() < .5 ? 0 : 2) : 1; S.L.push({ k: "suit", x, f: c }); x += (q.pas || 1.3) * v; } S.L.push({ k: "double", x, f: c }); S.x1 = x + .8 * v; return S; },
  };
  // v : vitesse de départ (px/s), e : élan à gagner en courant sans tomber, L : mètres, t : secondes au moins entre deux obstacles, f : part de hasard,
  // m : secondes accordées au-delà d'une allure de référence, k : tirage des obstacles, z : zones du sol ou de l'air, ch : un chariot fou suit.
  // a : ce qui fait monter le multiplicateur (r : régularité, u : audace, s : sang-froid) ; vite : niveau défouloir, il monte deux fois plus vite ; d : mini-défi.
  const DESSINES = [
    { titre: "Le couloir de la ZAC", lieu: "couloir", v: 259, e: 73, L: 520, t: 1.36, f: .5, m: 6.8, a: "r", d: ["parfaits", 6], k: { petit: 5, fut: 3, large: 1 } },
    { titre: "Le quai, au lever du soleil", nouveau: "Flaques et bords de quai : bouton tenu, saut plus long", lieu: "quai", v: 270, e: 77, L: 567, t: 1.2, f: .5, m: 6.4, a: "r", d: ["saltos", 1], k: { petit: 3, fut: 2, flaque: 2, trou: 2, large: 1 } },
    { titre: "La réserve", nouveau: "Glissez sous les rayonnages. Un tremplin mène en haut", lieu: "reserve", v: 278, e: 80, L: 615, t: 1.15, f: .45, m: 4, a: "u", haut: 1, d: ["haut", 1], k: { petit: 3, fut: 1, bas: 4, large: 1, duo: 1 } },
    { titre: "La chambre froide négative", forme: "slalom", nouveau: "Deux files : filez le doigt à gauche ou à droite", lieu: "froid", v: 285, e: 82, L: 690, t: 1.12, f: .4, m: 0.4, a: "u", d: ["neuf", 6, "virages verts"], k: { petit: 2, chute: 3, haie: 2, bas: 1 }, z: [["glace", 50]], q: [["files", .1, { c: 4 }], ["files", .42, { c: 5 }], ["files", .74, { c: 6, pas: .85 }]] },
    { titre: "Les toits, la nuit", forme: "sprint court", nouveau: "La poignée du câble : tenez, puis lâchez au vert", lieu: "toit", v: 300, e: 88, L: 590, t: 1.06, f: .34, m: -0.3, a: "u", vite: 1, haut: 1, d: ["neuf", 2, "lâchers verts"], k: { trou: 4, petit: 1, haie: 2, bas: 1 }, z: [["vent", 45], ["vent", -45]], q: [["rail", .1, {}], ["rail", .48, { w: 1.9 }], ["files", .62, { c: 3 }], ["rail", .84, { w: 2.1 }]] },
    { titre: "Le chariot fou du sous-sol", forme: "poursuite", nouveau: "Le chariot charge : quittez sa file, trois files ouvertes", lieu: "sous", v: 300, e: 88, L: 780, t: 1.08, f: .4, m: 2, ch: 1, rc: 62, a: "u", d: ["neuf", 4, "esquives vertes"], k: { flaque: 2, bas: 3, fut: 2, haie: 2, petit: 1, duo: 1 }, q: [["charge", .1, { c: 2 }], ["charge", .38, { c: 3 }], ["files", .58, { nb: 3, c: 4 }], ["charge", .78, { c: 3, pas: 1.4 }]] },
    { titre: "Le tri des colis", forme: "course en cadence", nouveau: "Tapis à contresens : un appui sur chaque latte, en rythme", lieu: "tri", v: 306, e: 90, L: 840, t: 1.07, f: .36, m: 2, a: "s", vite: 1, d: ["neuf", 8, "pas verts"], k: { brasb: 3, brash: 3, petit: 2, large: 2, duo: 1 }, q: [["cadence", .1, { c: 5 }], ["cadence", .36, { c: 7 }], ["rail", .58, {}], ["cadence", .76, { c: 8, pas: .5 }]] },
    { titre: "Le parvis sous la neige", forme: "descente longue", nouveau: "La luge : guidez du doigt entre les portes", lieu: "neige", v: 314, e: 93, L: 980, t: 1.02, f: .34, m: -0.8, a: "s", d: ["neuf", 9, "portes au centre"], k: { roule: 4, haie: 2, flaque: 1, bas: 2, petit: 1, duo: 1 }, z: [["glace", 48], ["vent", -42], ["vent", 42]], q: [["luge", .08, { c: 5 }], ["luge", .34, { c: 7 }], ["files", .58, { nb: 3, c: 4 }], ["luge", .74, { c: 8, pas: .92 }]] },
    { titre: "L'héliport dans la tempête", forme: "funambule", nouveau: "De mur en mur : bouton gauche, bouton droit", lieu: "heli", v: 318, e: 94, L: 900, t: 1.04, f: .32, m: 0.5, a: "s", vite: 1, haut: 1, d: ["neuf", 6, "rebonds verts"], k: { trou: 2, roule: 2, bas: 2, haie: 2, large: 1 }, z: [["vent", 62], ["vent", -58]], q: [["murs", .08, { c: 3 }], ["rail", .26, {}], ["murs", .5, { c: 4 }], ["files", .64, { nb: 3, c: 4, pas: .9 }], ["murs", .84, { c: 5 }]] },
    { titre: "La grande tournée", forme: "duel, tout réuni", nouveau: "Un coursier rival : suivez ses files, puis doublez-le", lieu: "couloir", lieux: ["couloir", "froid", "sous", "toit"], v: 322, e: 96, L: 1240, t: 1, f: .3, m: 1.5, ch: 1, rc: 120, a: "s", d: ["neuf", 7, "relais verts"], k: { petit: 1, large: 2, haie: 2, bas: 3, trou: 1, chute: 2, duo: 1 }, z: [["glace", 45]], q: [["rival", .05, { c: 2 }], ["cadence", .17, { c: 6 }], ["luge", .29, { c: 5 }], ["rival", .43, { c: 3 }], ["charge", .56, { c: 2 }], ["files", .65, { nb: 3, c: 3 }], ["murs", .77, { c: 4 }], ["rival", .84, { c: 3, pas: 1.2 }]] },
  ];
  const TOURNEES = [["les toits", 4], ["le tri", 6], ["le sous-sol", 5], ["la tempête", 8], ["le froid", 3], ["quatre lieux", 9]];
  const DEFIS = { parfaits: q => q + " gestes verts", saltos: () => "un salto", haut: () => "le passage haut", neuf: (q, m) => q + " " + m };
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      const k = n - DESSINES.length + 1, [nom, i] = TOURNEES[(k - 1) % TOURNEES.length], D = DESSINES[i];                  // tournées sans fin : les lieux reviennent, un peu plus durs à chaque fois
      p = Object.assign({}, D, { titre: "Tournée " + (2 + Math.floor((k - 1) / TOURNEES.length)) + " : " + nom, nouveau: undefined, vite: 0, a: "s", v: Math.min(386, 330 + 4 * k), e: Math.min(112, 98 + 1.4 * k), L: Math.max(D.L, 990 + Math.min(110, 7 * k)), t: Math.max(.88, .98 - .01 * k), f: .3, m: D.m - Math.min(5, .6 + .4 * k), k: Object.assign({ duo: 1, haie: 2, bas: 2 }, D.k), haut: D.lieux ? 0 : 1 });
      if (k % 2 && !p.ch) p.ch = 1; p.rc = Math.min(200, 120 + 7 * k);
    }
    p.n = n; p.coef = 1 + n / 2; p.vref = p.v + p.e; p.long = p.L * M; 
    p.temps = Math.round(p.long / (p.v + p.e * .7) + p.m); p.mot = DEFIS[p.d[0]](p.d[1], p.d[2]); p.neuf = { 3: "files", 4: "rail", 5: "charge", 6: "cadence", 7: "luge", 8: "murs", 9: "rival" }[n < DESSINES.length ? n : TOURNEES[(n - DESSINES.length) % TOURNEES.length][1]] || "";
    p.glisse = !!(p.k.bas || p.k.long || p.k.brash); p.objectif = "En " + p.temps + " s. Défi : " + p.mot;
    return p;
  }
  const alea = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // La trajectoire d'un saut depuis le sol : hauteurs pas à pas, calculées par la physique même du jeu.
  const ARCS = [];
  function arc(grand) {
    const cle = grand ? 1 : 0; if (ARCS[cle]) return ARCS[cle]; const L = [0]; let y = 0, vy = RH.saut, t = 0;
    do { t += PAS; vy -= (grand && t >= RH.seuil && t < RH.tenue ? RH.gTenu : RH.g) * PAS; y += vy * PAS; L.push(Math.max(0, y)); } while (y > 0); return ARCS[cle] = L;
  }
  const fenetre = (h, grand) => { const A = arc(grand); let a = 0, b = A.length - 1; if (h > 1) { while (a < A.length && A[a] < h) a++; while (b > a && A[b] < h) b--; } return [a * PAS, b * PAS]; };   // de quand à quand les pieds sont au-dessus de h
  const vol = grand => (arc(grand).length - 1) * PAS;

  function sequence(k, X, v, o, h, i) { const q = SEQ[k](X, v, o, h); q.k = k; q.i = i; q.x0 = X - (k === "rail" || k === "murs" ? 20 : 0); q.L.forEach(e => Object.assign(e, TYPES[e.k], { w: e.w || TYPES[e.k].w, x0: e.x, sq: q, graine: h() })); return q; }
  function parcours(p, graine) {
    const h = alea(graine), L = [], F = [], Z = [], S = [], QS = (p.q || []).slice(), vus = {}, sac = [], v = p.vref; let der = "", gd = "", x = 2.6 * v, H = null, suite = 0;
    for (const k in p.k) for (let i = 0; i < p.k[k]; i++) sac.push(k);
    const poser = (k, x, q) => { const o = Object.assign({ k, x, x0: x }, TYPES[k], q); if (k === "trou") o.w = Math.round(p.v * (.36 + .09 * h())); vus[k] = (vus[k] || 0) + 1; o.aide = vus[k] <= 2 && (o.grand || o.bas) && p.n < 9; o.graine = h(); L.push(o); return x + o.w; };
    const ecarter = g => { const de = L[L.length - 1]; if (gd && gd !== g && de && !de.sq) x = Math.max(x, de.x + de.w + 1.15 * v); gd = g; };       // deux gestes contraires : plus d'une seconde entre eux
    const flacon = (x, y, k) => F.push({ x, y, k: k || "f" });
    if (p.z) for (let a = 3.5 * v, i = 0; a < p.long - 3 * v; i++) { const [k, dv] = p.z[i % p.z.length], w = v * (2.4 + 1.6 * h()); Z.push({ k, dv, x: a, w }); a += w + v * (1.6 + 1.6 * h()); }
    // Le début montre d'abord ce qui est nouveau : chaque sorte d'obstacle passe une fois avant que le hasard prenne la main. Le tout premier est toujours clair.
    const debut = Object.keys(p.k).filter(k => k !== "duo").sort((a, b) => p.k[b] - p.k[a]), acte = x => { const u = x / p.long; return u < ACTES[0] ? 0 : u < ACTES[1] ? 1 : u < ACTES[2] ? 2 : 3; };
    while (x < p.long - 1.3 * v) {
      const A = acte(x);
      if (p.haut && !H && x > .4 * p.long) {                                         // le choix : un tremplin, puis le passage haut ; dessous, rien : ni saut sous un plafond, ni piège
        const de = L[L.length - 1]; if (de) x = Math.max(x, de.x + de.w + 1.6 * v); const X0 = x + 24 + .37 * v; H = { xt: x, wt: 48, x0: X0, x1: X0 + 2 * v, h: RH.haut }; gd = "";
        for (const [d, y] of [[.42, 40], [.95, 122], [1.6, 40]]) flacon(X0 + d * v + 13, RH.haut + y, "or"); x = H.x1 + 1.45 * v; continue;
      }
      if (QS.length && x > QS[0][1] * p.long) {                                        // une séquence : les obstacles ordinaires s'effacent
        const [k, , o] = QS.shift(), q = sequence(k, x + .35 * v, v, o, h, S.length); if (q.x1 > p.long - v) continue; const neuve = !S.some(a => a.k === k); S.push(q); q.L.forEach((e, j) => { e.aide = neuve && p.n < 10 && (j < 2 || e.k === "double"); L.push(e); }); gd = ""; x = q.x1 + 1.05 * v; continue;
      }
      let k = debut.shift() || sac[Math.floor(h() * sac.length)]; if (k === der && !debut.length) k = sac[Math.floor(h() * sac.length)]; if (A === 0 && k === "duo") k = "petit"; der = k;
      if (k === "roule") x += .45 * v;                                                // il vient à la rencontre du joueur : place laissée devant lui
      if (k === "duo") {                                                              // deux obstacles rapprochés : deux sauts brefs, jamais deux gestes contraires
        ecarter("saut"); x = poser("petit", x); x += (Z.some(z => z.dv > 0 && x > z.x - v && x < z.x + z.w) ? .82 : .67) * v; x = poser("petit", x); L[L.length - 2].duo = 1;
      } else { ecarter(TYPES[k].bas ? "glisse" : "saut"); x = poser(k, x); }
      // L'écart suit l'acte : large au début ; par deux ou trois puis une respiration ; serré au pic ; franc au sprint, pour finir lancé.
      let e; if (A === 0) e = p.t * 1.25 + p.f * h(); else if (A === 1) { if (suite-- > 0) e = Math.max(.9, p.t * .94) + p.f * .3 * h(); else { suite = 1 + Math.floor(1.99 * h()); e = p.t * 1.35 + p.f * .6 * h(); } } else if (A === 2) e = Math.max(.88, p.t * .95) + p.f * .6 * h(); else e = p.t * 1.16 + p.f * .5 * h();
      x += v * e;
    }
    L.sort((a, b) => a.x - b.x); L.forEach((o, i) => { o.i = i; });
    // Les flacons suivent la bonne trajectoire de chaque saut ; ceux d'or demandent un grand saut là où un petit suffit.
    for (let i = Z.length; i--;) if (S.some(q => Z[i].x < q.x1 + 40 && Z[i].x + Z[i].w > q.x0 - .6 * v)) { const q = S.find(q => Z[i].x < q.x1 + 40 && Z[i].x + Z[i].w > q.x0 - .6 * v), w = q.x0 - .6 * v - Z[i].x; if (w > v) { Z[i].w = w; } else Z.splice(i, 1); }     // ni vent ni givre pendant une séquence
    const libre = x => (!H || x < H.xt - .7 * v || x > H.x1 + 40) && !S.some(q => x > q.x0 - .75 * v && x < q.x1 + 30);
    L.forEach((o, i) => {
      const c = o.x + o.w / 2, r = h(), suiv = L[i + 1];
      if (o.vr || o.duo || o.sq) return;
      if (o.bas) { if (r < .55) for (const d of [-14, 14]) flacon(c + d, 16); }
      else if (r < .5) { const A = arc(!!o.grand), [a, b] = fenetre(o.h, !!o.grand); for (const d of [-.13, 0, .13]) { const j = Math.round(((a + b) / 2 + d) / PAS); flacon(c + d * v, (A[j] || 0) + 42); } }
      else if (r < .72 && !o.grand) flacon(c, 146, "or");
      if (suiv && suiv.x - o.x - o.w > 1.35 * v && h() < .45) { const m = (o.x + o.w + suiv.x) / 2 - .1 * v; if (libre(m) && libre(suiv.x)) for (const d of [-34, 0, 34]) flacon(m + d, h() < .3 ? 34 : 40); }
    });
    // Le café (élan) et la surblouse (un choc épargné) : au-dessus d'un espace libre, à prendre en sautant.
    const bonus = (k, part) => { let m = null; const vise = p.long * part; for (let i = 0; i < L.length - 1; i++) { const a = L[i].x + L[i].w, e = L[i + 1].x - a, X = a + .42 * v; if (e > 1.15 * v && !L[i + 1].vr && libre(X) && libre(L[i + 1].x) && (!m || Math.abs(a - vise) < Math.abs(m - vise))) m = X; } if (m) { for (let j = F.length; j--;) if (Math.abs(F[j].x - m) < 60) F.splice(j, 1); flacon(m, 60, k); } };
    if (p.n > 0) bonus("cafe", .3 + .2 * h()); if (p.n > 1) bonus("robe", .6 + .25 * h());
    F.sort((a, b) => a.x - b.x); return { L, F, Z, H, S };
  }
  // Le temps d'un parcours sans faute, et le multiplicateur moyen quand tout est parfait : ils fixent l'échelle des points. T : l'heure de passage tous les 50 px, pour dire l'avance ou le retard.
  function reference(p, q) {
    let x = 0, t = 0; const T = [0]; while (x < p.long) { const z = q.Z.find(z => x >= z.x && x < z.x + z.w); x += (p.v + Math.min(p.e, p.e / 11 * t) + (z && z.k !== "vent" ? z.dv : 0)) * ((q.S.find(S => x >= S.x0 && x < S.x1) || {}).f || 1) * (1 + (x > ACTES[2] * p.long ? RH.sprint : 0)) * .05; t += .05; while (T.length * 50 <= x) T.push(t); }
    let m = 0; const nb = Math.max(1, q.L.filter(o => !o.haut).length); for (let i = 0; i < nb; i++) m += Math.min(4, 1 + (p.vite ? 1 : .5) * (i + 1)); return { nb, avance: Math.max(1, p.temps - t), moy: m / nb, T, t };
  }
  // Même épreuve pour tous : numéro du tirage retenu par niveau, médian en difficulté (node outils/arcade/equite.js haies choisir) ; 0 au-delà.
  const TIRAGES = [7, 7, 5, 2, 7, 3, 8, 10, 1, 13, 0, 2];
  function creer(n, graine, elan, retards) {                                       // retards : les derniers écarts du joueur, gardés d'un niveau à l'autre
    const p = plan(n), q = parcours(p, graine || 1), ref = reference(p, q);
    return { ref, pts: 0, reste: 0, nf: 0, gains: [], retards: retards || [], m: elan ? 1.5 : 1, jauge: 1, suite: 0, cumul: 0, fautes: 0, pile: 3, attente: .9 + .5 * alea((graine || 1) + 77)(), canon: 0, impact: null, p, L: q.L, F: q.F, Z: q.Z, H: q.H, S: q.S, seq: null, file: 1, z: 0, cible: 0, rail: null, mur: null, hop: -9, neuf: 0, vus: 0, haut: false, t: 0, acc: 0, x: 0, y: 0, vy: 0, v: p.v, elan: 0, sol: true, tenu: false, lache: true, demande: -9, tSaut: -9, xSaut: 0, tPose: -9, salto: null, saltoFait: 0, glisse: false, tGlisse: -9, bas: false, demG: -9,
      arret: 0, tre: 0, las: 0, tChute: -9, der: null, i: 0, f: 0, acte: 0, mi: 0, serie: 0, style: 0, cafe: 0, robe: 0, ch: p.ch ? RH.chariot : 0, unite: 22 / Math.max(20, ref.nb), fini: false, reussi: false, cause: "", evt: [],
      st: { franchis: 0, parfaits: 0, justesse: 0, saltos: 0, flacons: 0, serie: 0, haut: 0, metres: 0 } };
  }
  const dire = (s, k, q) => { if (s.evt.length < 40) s.evt.push(Object.assign({ k, x: s.x, y: s.y }, q)); };
  const mult = s => s.m;
  // Le score se gagne à vue, à l'unité près (s.pts : le barème ; s.vu : le score du haut) : ce que rend marquer est exactement ce que le score du haut vient de prendre. v : valeur à l'échelle du niveau 1 ; base : part fixe, en course seulement.
  const marquer = (s, v, base) => { const c = s.p.coef; s.style += v; s.reste = Math.max(-25 * c, s.reste + (v * PART + (base || 0)) * c); const g = Math.max(0, Math.min(Math.max(1, Math.round(s.reste)), Math.floor(990 * c - s.pts))); s.reste -= g; s.pts += g; return crediter(s, 1); };
  // Le compte du haut (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : à chaque réussite, un point au moins, il rejoint les neuf dixièmes de ce que vaut déjà la
  // livraison, chocs, gestes et avance compris ; l'arrivée paie le reste. Il ne redescend jamais, même livraison perdue, et reste sous 2 000 (x coefficient) avant la ligne : un choc peut encore venir.
  const VERSE = .9; function crediter(s, mini) { const d = Math.max(mini, Math.floor(s.fini ? s.pts : Math.min(1980 * s.p.coef, VERSE * prevoir(s))) - (s.vu || 0)); if (d > 0) s.vu = (s.vu || 0) + d; return Math.max(0, d); }
  const chrono = s => PTS.chrono * borne((s.p.temps - s.t) / s.ref.avance, 0, 1.1) * Math.min(1.1, s.cumul / Math.max(1, s.st.franchis + s.fautes) / s.ref.moy);
  const score = s => s.vu || 0;
  // La part des gestes, de 0 à .75 : au carré du style ; un parcours sans choc mais sans style part de plus bas, pour rejoindre celui qui n'a qu'un choc.
  const gestes = (style, f) => { const q = .6 * Math.min(1.25, Math.pow(style / 860, 2)); return f || style >= 720 ? q : Math.max(0, Math.min(q, .42 - .0018 * (720 - style))); };
  // Un écran ou un doigt ont un retard constant : le juge se recentre sur l'écart moyen des derniers gestes, dans des bornes étroites. La dispersion, elle, reste entière.
  const biais = s => borne(s.retards.reduce((a, b) => a + b, 0) / (s.retards.length + CAL[1]), CAL[2], CAL[3]);
  const ecart = s => s.p.temps * (s.ref.T[Math.min(s.ref.T.length - 1, Math.floor(s.x / 50))] || 0) / s.ref.t - s.t;                    // secondes d'avance (+) ou de retard (-) sur l'horaire
  const defi = s => { const [k, q] = s.p.d; return [Math.min(q, k === "neuf" ? s.neuf : s.st[k]), q]; };
  // Le multiplicateur monte par réussite ; sa jauge se remplit alors et se vide lentement. Vide, elle coûte un demi-point.
  const monterM = (s, d) => { const a = s.m; s.jauge = 1; s.m = Math.min(4, s.m + d); if (s.m > a) dire(s, "palier", { m: s.m }); };
  // Sauter : enfoncé (true), relâché (false). Un appui juste avant l'atterrissage est gardé ; un second appui en l'air lance un salto s'il reste le temps de le boucler.
  function sauter(s, on) {
    s.tenu = !!on; if (!on || s.fini) return;
    if (s.attente > 0) { if (!s.canon) { s.canon = -1; dire(s, "faux"); } return; }                // parti avant le signal : plus de départ canon
    if (s.t < CANON[1] && s.x < 500) { if (!s.canon) { s.canon = s.t >= CANON[0] ? 1 : -1; if (s.canon > 0) dire(s, "canon", { g: marquer(s, PTS.canon) }); else dire(s, "faux"); } return; }
    if (s.mur) return rebond(s, "droite"); if (s.rail) return; if (s.seq && s.seq.k === "cadence") return taper(s); if (s.seq && s.seq.k === "luge") return;
    s.demande = s.t;
    if (!s.sol && !s.salto && s.arret <= 0 && s.t - s.tSaut > .08) { const y = s.y - (s.haut ? RH.haut : 0), reste = (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * RH.g * y))) / RH.g; if (reste >= RH.salto) { s.salto = { t0: s.t }; s.demande = -9; dire(s, "tour"); } }
  }
  // Glisser : un appui bref dure une demi-seconde, tenu une seconde ; en l'air, il fait redescendre plus vite.
  function glisser(s, on) { s.bas = !!on; if (!on || s.fini) return; if (s.mur) return rebond(s, "gauche"); if (s.rail || s.seq && (s.seq.k === "luge" || s.seq.k === "cadence")) return; s.demG = s.t; }
  // Le doigt posé lance un saut ; s'il file aussitôt vers le bas, ce saut à peine né est repris et devient une glissade.
  function annuler(s) { if (!s.sol && s.t - s.tSaut < .16 && !s.salto && !s.rampe && !s.rail && !s.mur && !(s.H && s.haut)) { s.y = 0; s.vy = 0; s.sol = true; s.tPose = s.t; } s.tenu = false; s.demande = -9; }
  function rattraper(s) { annuler(s); glisser(s, true); }
  // Changer de file : d = -1 vers la gauche du coureur, 1 vers sa droite. Sans file ouverte, rien.
  function decaler(s, d) {
    annuler(s); const S = s.seq; if (!S || !S.nb || s.fini || s.arret > 0) return false; const f = borne(s.file + d, 0, S.nb - 1); if (f === s.file) return false;
    noter(s, "file"); s.file = f; s.cible = FILES[S.nb][f]; dire(s, "file", { d }); return true;
  }
  // La luge suit le doigt : z voulu, de -75 (à droite) à 75.
  function guider(s, z) { if (s.seq && s.seq.k === "luge") s.cible = borne(z, -75, 75); }
  // Rebondir de mur en mur : le bouton du côté du mur, au contact.
  function rebond(s, c) {
    const P = s.mur.L[s.mur.i]; if (!P || P.fait) return; const e = (P.x - s.x) / Math.max(1, s.v); if (Math.abs(e) > .22) return;
    if (P.k !== c) { dire(s, "contre"); return; } juger(s, P, e, MARGE[c]); P.fait = 1; franchir(s, P);
  }
  // Un appui sur chaque latte du tapis.
  function taper(s) {
    let o = null; for (const e of s.seq.L) if (!e.fait && !e.touche && (!o || Math.abs(e.x - s.x) < Math.abs(o.x - s.x))) o = e; if (!o) return; const e = (o.x - s.x) / Math.max(1, s.v); if (e > .5) return;
    if (Math.abs(e) > .2) { s.serie = 0; s.m = Math.max(1, s.m - .5); dire(s, "contre"); return; } juger(s, o, e, MARGE.tape); o.fait = 1; s.hop = s.t; dire(s, "foulee"); franchir(s, o);
  }
  const zone = s => { for (const z of s.Z) if (s.x >= z.x && s.x < z.x + z.w) return z; return null; };
  const allure = (s, z, air) => (s.p.v + s.elan + (s.cafe > 0 ? RH.cafe : 0) + (z ? (z.k === "vent" ? (air ? z.dv * 1.3 : 0) : z.dv) : 0)) * (1 + .02 * Math.max(0, s.m - 2) + (s.acte === 3 ? RH.sprint : 0)) * (s.tre > 0 ? .5 : 1) * (s.seq && s.seq.f || 1);
  function choquer(s, o) {
    o.touche = true; o.quand = s.t; s.der = o;
    if (s.robe && !o.trou) { s.robe = 0; s.cumul += s.m; dire(s, "robe", { o }); return; }                     // la surblouse encaisse : on passe à travers, la série continue
    s.serie = s.suite = 0; s.fautes++; s.cumul++; s.avant = s.m; const perte = s.p.a === "s" && s.jauge > .6 ? 1 : 1.5; const second = s.t - s.tChute < 4; s.m = second ? 1 : Math.max(1, s.m - perte); if (second) s.las = 2.5; s.jauge = 1; s.tChute = s.t; if (s.acte === 3) s.accroc = 1; if (s.haut) s.rate = 1;
    s.cafe = 0; s.salto = null; s.glisse = false; s.demG = -9; dire(s, "choc", { o }); if (s.pile > 0) { s.pile--; dire(s, "boite", { reste: s.pile }); }
    if (!o.trou) { s.tre = RH.trebuche; s.elan *= second ? .1 : .5; return; }
    if (o.sq) { for (const e of o.sq.L) if (e !== o && !e.fait) e.touche = e.muet = true; s.rail = s.mur = null; s.z = s.cible = 0; }
    s.elan *= .25; s.arret = RH.vide; s.y = 0; s.vy = 0; s.sol = true; s.demande = -9; s.xTrou = s.x; s.x = o.x + o.w + 4;       // tombé dans le vide : remonté de l'autre côté
  }
  // Une étape de séquence manquée : la première coûte un peu d'élan et de multiplicateur, la deuxième est un vrai choc, les suivantes ne s'ajoutent pas.
  function rater(s, o) { const S = o.sq; S.r = (S.r || 0) + 1; if (S.r === 2) return choquer(s, o); o.touche = true; o.quand = s.t; s.serie = s.suite = 0; s.m = Math.max(1, s.m - .5); s.elan *= .85; dire(s, "manque", { o }); }
  const quel = o => o.t || (o.bas ? "glisse" : "saut");
  // Déjà fait, ou déjà dans la bonne file : plus rien à demander pour cet obstacle.
  const regle = (s, o) => o.fait || (o.t === "file" && o.sq === s.seq && (o.k === "charge" ? o.file !== undefined && s.file !== o.file : o.k !== "double" && s.file === o.f));
  const concerne = (s, o) => o.haut ? s.haut : !(s.haut && s.H && o.x < s.H.x1);                         // en haut, seuls comptent les obstacles du haut, et inversement
  // L'écart entre le geste et l'instant idéal, noté au moment du geste : + trop tôt, - trop tard. Un petit obstacle accepte le saut bref comme le grand.
  function juger(s, o, g, m) { const b = biais(s), e = g - b; if (Math.abs(e) < .16) { s.retards.push(g); if (s.retards.length > CAL[0]) s.retards.shift(); } o.ec = e; s.impact = { t: s.t, e, q: Math.abs(e) <= JUSTE ? 2 : Math.abs(e) <= m ? 1 : 0 }; }
  function noter(s, type) {
    let i = s.i; while (s.L[i] && (s.L[i].touche || regle(s, s.L[i]) || !concerne(s, s.L[i]) || s.L[i].x + s.L[i].w < s.x)) i++; const o = s.L[i]; if (!o || quel(o) !== type) return;
    const g = geste(s, o, !!o.grand), b = biais(s); if (g.dans > .5) return; let e = g.dans, m = g.marge; if (type === "saut" && !o.grand) { const q = geste(s, o, true); if (Math.abs(q.dans - b) < Math.abs(e - b)) { e = q.dans; m = q.marge; } }
    if (o.k === "double" && Math.abs(e - b) < .3) o.fait = 1; juger(s, o, e, m);
  }
  function franchir(s, o) {
    if (o.touche || o.paye || (!o.haut && s.haut)) return; o.paye = 1; s.serie++; s.st.franchis++; if (s.serie > s.st.serie) s.st.serie = s.serie; let ras = false; const p = s.p, parfait = o.ec !== undefined && Math.abs(o.ec) <= JUSTE;
    if (o.t || o.long) ras = false; else if (o.bas) ras = o.entree !== undefined && o.entree < .11; else ras = o.sol ? Math.min(o.appel === undefined ? 99 : o.appel, o.pose === undefined ? 99 : o.pose) < RH.bord : o.jeu < RH.ras;
    if (parfait) { s.st.parfaits++; if (o.sq && o.sq.k === p.neuf) s.neuf++; } if (ras) s.st.justesse++;
    if (parfait || ras) monterM(s, (p.vite ? 1 : .5) + (ras && p.a === "u" ? .5 : 0)); else s.jauge = Math.min(1, s.jauge + (p.a === "r" ? .4 : .2));
    if (p.a === "r" && !parfait && !ras && ++s.suite >= 3) { s.suite = 0; monterM(s, .5); }                   // aux premiers niveaux, trois passages propres de suite suffisent
    s.cumul += s.m; const g = marquer(s, (PTS.net + (parfait ? PTS.vert : 0) + PTS.mult * (s.m - 1) / (s.ref.moy - 1)) / s.ref.nb + (ras ? PTS.ras * s.unite * (p.a === "u" ? 1.5 : 1) : 0), COURSE / s.ref.nb);
    if (parfait) dire(s, "parfait", { o, g, ras }); if (ras) dire(s, "justesse", { o, g }); if (!parfait && !ras) dire(s, "franchi", { o, g });
  }
  function poserPied(s, y) {
    s.y = y; s.vy = 0; s.sol = true; s.tPose = s.t; s.rampe = 0;
    if (s.salto) { s.salto = null; const o = s.L.slice(Math.max(0, s.i - 3), s.i + 3).find(o => !o.touche && !o.bas && concerne(s, o) && o.x >= s.xSaut - DEMI && o.x + o.w <= s.x + DEMI + 4 && !o.fete); if (o) { o.fete = 1; s.st.saltos++; s.elan = Math.min(s.p.e + RH.sur, s.elan + RH.gainSalto); dire(s, "salto", { g: marquer(s, PTS.salto * s.unite) }); } else dire(s, "vide"); }
    // Un saut pour rien (ni obstacle, ni bonus, ni tremplin) coûte un peu d'élan : marteler ne paie pas.
    if (s.cueilli !== s.xSaut && !s.L.slice(Math.max(0, s.i - 3), s.i + 3).some(o => o.x < s.x + 40 && o.x + o.w > s.xSaut - 4)) s.elan *= .7;
    dire(s, "pose");
  }
  function unPas(s) {
    if (s.attente > 0) { s.attente -= PAS; if (s.attente <= 0) dire(s, "partez"); return; }
    s.t += PAS; s.vus = Math.min(s.fautes, s.vus + 1.1 * PAS); const p = s.p, H = s.H;
    if (s.t >= p.temps) return finir(s, false, "temps");
    if (s.ch) { const vc = p.v + p.e * .5; s.ch = Math.min(RH.chariot, s.ch + (s.arret > 0 ? -.8 * vc : s.tre > 0 ? -(p.rc || RH.recul) / RH.trebuche : s.v - vc) * PAS); if (s.ch <= 0) return finir(s, false, "chariot"); }
    s.jauge -= PAS / JAUGE; if (s.jauge <= 0) { s.jauge = s.m > 1 ? .7 : 0; if (s.m > 1) { s.m = Math.max(1, s.m - .5); dire(s, "baisse"); } }
    if (s.arret > 0) { s.arret -= PAS; s.v = 0; if (s.t - s.demande > RH.tampon) s.demande = -9; return; }
    s.tre = Math.max(0, s.tre - PAS); const u = s.x / p.long, a = u < ACTES[0] ? 0 : u < ACTES[1] ? 1 : u < ACTES[2] ? 2 : 3; if (a !== s.acte) { s.acte = a; dire(s, "acte", { a }); } if (!s.mi && u >= .5) { s.mi = 1; dire(s, "mi", { e: ecart(s) }); }
    const z = zone(s); s.las = Math.max(0, s.las - PAS); if (!s.las) s.elan = Math.max(s.elan, Math.min(p.e, s.elan + p.e / 11 * PAS)); s.cafe = Math.max(0, s.cafe - PAS); s.v = allure(s, z, !s.sol); s.x += s.v * PAS;
    const S = s.S.find(q => s.x >= q.x0 && s.x < q.x1) || null; if (S !== s.seq) { s.seq = S; s.file = 1; s.cible = S && S.nb ? FILES[S.nb][1] : 0; if (S) dire(s, "seq", { S }); }
    if (S && S.k === "luge" && s.tenu !== s.bas) s.cible = borne(s.cible + (s.bas ? 190 : -190) * PAS, -75, 75);
    const vz = (S && S.k === "luge" ? 300 : S && S.nb ? 420 : 170) * PAS; if (!s.mur) s.z += borne(s.cible - s.z, -vz, vz);
    if (s.rail) suspendu(s); else if (s.mur) entreMurs(s); else {
    if (s.sol && s.t - s.demande <= RH.tampon + (s.tre > 0 ? .2 : 0) && s.tre < .14 && !(s.glisse && dessous(s))) {
      noter(s, "saut"); s.sol = false; s.glisse = false; s.rampe = H && !s.haut && s.x > H.xt - 14 && s.x < H.xt + H.wt + 14 ? 1 : 0; s.vy = s.rampe ? RH.rampe : RH.saut; s.tSaut = s.t; s.xSaut = s.x; s.demande = -9; s.lache = !!s.rampe; dire(s, s.rampe ? "tremplin" : "saut");
    }
    if (!s.sol) {
      const ts = s.t - s.tSaut, av = s.y; if (!s.tenu) s.lache = true; const pique = s.t - s.demG <= .25 && s.bas && !s.salto && !s.rampe;
      s.vy -= (!s.lache && !pique && ts >= RH.seuil && ts < RH.tenue ? RH.gTenu : pique ? RH.g * 2.6 : RH.g) * PAS; s.y += s.vy * PAS; if (pique) s.demG = s.t;
      if (H && s.vy <= 0 && av >= H.h && s.y <= H.h && s.x >= H.x0 && s.x <= H.x1 + 8) { if (!s.haut) dire(s, "enhaut"); s.haut = true; poserPied(s, H.h); }
      else if (s.y <= 0) { s.haut = false; poserPied(s, 0); }
    } else if (s.haut && s.x > H.x1 + RH.grace * s.v) { s.haut = false; s.sol = false; s.vy = 0; s.tSaut = s.t - 1; s.xSaut = s.x; s.lache = true; if (!s.rate) { s.st.haut++; dire(s, "passage", { g: marquer(s, PTS.haut) }); } }
    if (H && s.haut && !s.sol && s.x > H.x1 + 8) { s.haut = false; if (!s.rate) { s.st.haut++; dire(s, "passage", { g: marquer(s, PTS.haut) }); } }
    if (s.sol && !s.glisse && s.tre < .14 && s.t - s.demG <= RH.tampon) { noter(s, "glisse"); s.glisse = true; s.tGlisse = s.t; s.demG = -9; dire(s, "glisse"); }
    if (s.glisse) { const d = s.t - s.tGlisse; if (d > RH.glisse && (!s.bas || d > RH.glisseMax) && !dessous(s)) s.glisse = false; } }
    // Obstacles
    const taille = s.glisse ? ACCROUPI : DEBOUT;
    for (let i = s.i; i < s.L.length && s.L[i].x < s.x + 1000; i++) {
      const o = s.L[i], loin = o.x - s.x;
      if (o.t || o.long) { if (!o.touche) etape(s, o, loin); if (s.arret > 0) break; continue; }
      if (o.vr && loin < 1.75 * p.vref && !o.touche) { o.x -= o.vr * PAS; o.roul = (o.roul || 0) + o.vr * PAS / 15; }
      if (o.k === "chute" && o.tb === undefined && loin < 1.35 * p.vref) { o.tb = s.t; dire(s, "tombe", { o }); }
      if (loin > 60 || o.touche) continue; const y = s.y - (o.y0 || 0); if (o.haut) { if (y < -20) continue; o.vu = 1; }
      const d = o.trou ? -6 : o.sol ? 0 : DEMI, dans = o.x < s.x + d && o.x + o.w > s.x - d;
      if (o.sol) { if (!s.sol && o.appel === undefined && s.xSaut <= o.x + 30 && s.xSaut > o.x - 260) o.appel = o.x - s.xSaut; if (s.sol && s.t === s.tPose && s.x >= o.x + o.w - 7) o.pose = s.x - o.x - o.w; }
      if (!dans) continue; if (o.tIn === undefined) o.tIn = s.t;
      if (o.bas) { if (o.entree === undefined) o.entree = s.t - s.tGlisse; if (s.y + taille > o.bas) choquer(s, o); }
      else { o.jeu = Math.min(o.jeu === undefined ? 99 : o.jeu, y - o.h); if (o.trou ? s.sol && (s.tPose >= o.tIn || s.t - o.tIn > RH.grace) : o.sol ? s.sol : y < o.h) choquer(s, o); }
      if (s.arret > 0) break;
    }
    let o = s.L[s.i]; while (o && o.x + o.w < s.x - DEMI && (s.sol || !o.sol || o.touche)) { franchir(s, o); o = s.L[++s.i]; }
    // Flacons et bonus
    while (s.f < s.F.length && s.F[s.f].x < s.x - 50) s.f++;
    for (let i = s.f; i < s.F.length && s.F[i].x < s.x + 28; i++) {
      const f = s.F[i]; if (f.pris || Math.abs(f.x - s.x) > RH.pris || f.y < s.y - 14 || f.y > s.y + taille + 14) continue; f.pris = s.t; s.cueilli = s.xSaut;
      if (f.k === "cafe") { s.cafe = RH.dCafe; dire(s, "cafe", { f }); } else if (f.k === "robe") { s.robe = 1; dire(s, "enfile", { f }); } else { s.st.flacons += 1; const or = f.k === "or", lot = !or && ++s.nf % 3 === 0; dire(s, "flacon", { f, lot, g: or ? marquer(s, PTS.or * s.unite) : lot ? marquer(s, 3 * PTS.flacons / Math.max(12, s.F.length)) : 0 }); }   // les flacons ordinaires se paient par trois
    }
    if (s.x >= p.long) finir(s, true, "");
  }
  // Les étapes des séquences : ce qui arrive quand le coureur les atteint.
  function etape(s, o, loin) {
    const S = o.sq, v = Math.max(1, s.v), dans = f => Math.abs(s.z - FILES[S.nb][f]) < 28;
    if (o.k === "mur") { if (loin < DEMI && loin + o.w > -DEMI) for (let f = 0; f < S.nb; f++) if (f !== o.f && dans(f)) { choquer(s, o); s.file = o.f; s.cible = FILES[S.nb][o.f]; return; } }
    else if (o.k === "charge") { if (o.file === undefined && s.seq === S && loin < 1.35 * v) { o.file = s.file; o.t0 = s.t; dire(s, "charge", { o }); } if (loin <= 0 && !o.vu) { o.vu = 1; if (o.file !== undefined && dans(o.file)) choquer(s, o); else { s.ch = s.ch && RH.chariot; dire(s, "esquive", { o }); franchir(s, o); } } }
    else if (o.k === "suit") { if (loin <= 0 && !o.vu) { o.vu = 1; if (!dans(o.f)) { rater(s, o); s.file = o.f; s.cible = FILES[S.nb][o.f]; } } }
    else if (o.k === "double") { if (loin <= 0 && !o.vu) { o.vu = 1; if (!o.fait || dans(o.f)) rater(s, o); else { s.cafe = Math.max(s.cafe, 1.4); S.double = 1; dire(s, "double"); franchir(s, o); } } }
    else if (o.k === "latte") { if (loin < -.2 * v && !o.fait) rater(s, o); }
    else if (o.k === "porte") { if (loin <= 0 && !o.vu) { o.vu = 1; const e = Math.abs(s.z - o.z); if (e > 30) rater(s, o); else { o.fait = 1; o.ec = e < 12 ? 0 : .1; s.impact = { t: s.t, e: 0, q: e < 12 ? 2 : 1 }; franchir(s, o); } } }
    else if (o.long && !o.ok && loin < 0) {
      if (s.sol) { if (loin < -RH.grace * v) choquer(s, o); }
      else if (!s.rail && !s.mur && loin < -10) { s.salto = null; if (o.k === "rail") s.rail = { o, B: S.L[1], t0: s.t, g: 0 }; else s.mur = { o, L: S.L.slice(1), i: 0, x: s.x, y: s.y, z: s.z }; dire(s, "accroche", { o }); }
    }
  }
  // Pendu à la poignée tant que le bouton reste tenu. Lâché trop tôt, il se balance un instant d'une main : le bouton repris le sauve.
  function suspendu(s) {
    const R = s.rail, A = R.o, B = R.B, u = borne((s.x - A.x) / A.w, 0, 1), e = (B.x - s.x) / Math.max(1, s.v); s.sol = false; s.vy = 0; s.y += (54 - 30 * Math.sin(3.14 * u) - s.y) * Math.min(1, 12 * PAS);
    if (!s.tenu && e < .22) { juger(s, B, e, MARGE.lache); B.fait = A.ok = 1; s.rail = null; s.vy = 90; s.lache = true; s.rampe = 0; s.tSaut = s.t - 1; dire(s, "lache"); franchir(s, B); }
    else if (!s.tenu) { R.g += PAS; if (R.g > (s.t - R.t0 < .6 ? .5 : .3)) choquer(s, A); }
    else { R.g = 0; if (e < -.24) { A.ok = 1; s.rail = null; s.lache = true; s.tSaut = s.t - 1; choquer(s, B); } }
  }
  // Au-dessus du gouffre : un arc d'un mur à l'autre, puis la terrasse d'en face.
  function entreMurs(s) {
    const Q = s.mur, P = Q.L[Q.i], X = P ? P.x : Q.o.x + Q.o.w + 12, u = borne((s.x - Q.x) / Math.max(1, X - Q.x), 0, 1); s.sol = false; s.vy = 0; s.y = mel(Q.y, P ? 46 : 0, u) + 30 * Math.sin(3.14 * u); s.z = s.cible = mel(Q.z, P ? (P.k === "gauche" ? 46 : -40) : 0, u);
    if (P && P.fait && u >= 1) { dire(s, "rebond", { c: P.k }); Q.i++; Q.x = s.x; Q.y = s.y; Q.z = s.z; }
    else if (P && !P.fait && s.x > P.x + .21 * s.v) choquer(s, Q.o);
    else if (!P && u >= 1) { Q.o.ok = 1; s.mur = null; s.tSaut = s.t - 1; s.xSaut = Q.o.x; poserPied(s, 0); }
  }
  const dessous = s => { for (let i = s.i; i < s.L.length && s.L[i].x < s.x + 20; i++) { const o = s.L[i]; if (o.bas && !o.touche && o.x < s.x + DEMI + 3 && o.x + o.w > s.x - DEMI - 3) return true; } return false; };
  function finir(s, ok, cause) {
    s.fini = true; s.reussi = ok; s.cause = cause; const [a, b] = defi(s);
    if (ok) {                                                                       // chaque prime de l'arrivée a son nom et ses points, dont la somme est exactement ce que gagne le score
      if (!s.fautes) s.net = 1; if (a >= b) s.defi = 1; const c = s.p.coef; let cible = s.pts;
      const prime = (nom, v) => { cible = Math.min((s.fautes ? 1990 : 3000) * c, cible + v * c); const g = Math.floor(cible + 1e-6) - s.pts; if (g > 0) { s.pts += g; s.gains.push([nom, g]); } };
      const [base, large] = bande(s.fautes, s.ref.nb); prime("Objectif", 1000 - s.pts / c); prime(s.fautes ? pl(s.fautes, "choc", "chocs") : "Sans choc", base - 1000); prime("Gestes", large * gestes(s.style, s.fautes)); prime("Avance", large * .2 * chrono(s) / PTS.chrono); if (s.defi) prime("Défi", large * .2);
      const tot = s.gains.reduce((u, g) => u + g[1], 0), du = crediter(s, 0); let r = du; s.gains.forEach((g, i) => { const v = i === s.gains.length - 1 ? r : Math.min(r, Math.round(du * g[1] / (tot || 1))); g[1] = v; r -= v; }); s.gains = s.gains.filter(g => g[1] > 0); // chaque prime garde sa part de ce qui restait à verser
    }
    s.st.metres = Math.floor(Math.min(s.x, s.p.long) / M); dire(s, ok ? "arrivee" : "perdu");
  }
  // Où en est la partie pour les étoiles du bandeau : ce que vaudrait l'arrivée au rythme tenu, versé au fil du parcours. Le score, lui, ne change pas. Un choc fait descendre l'aiguille en douceur (s.vus).
  // Ce que vaut la livraison pour le compte du haut : le bilan de l'arrivée, chocs et gestes au rythme tenu, moins le retard sur l'heure ; heurter plus d'un obstacle sur deux ne rapporte presque plus.
  function prevoir(s) {
    const u = borne(s.x / s.p.long, 0, 1); if (u < .01) return s.pts; const c = s.p.coef, part = Math.max(.12, u), f = Math.min(s.ref.nb, s.fautes + (1 - u) * s.fautes / Math.max(.25, u)), T = s.ref.T[Math.min(s.ref.T.length - 1, Math.floor(s.x / 50))] || .1, t = s.t * s.ref.t / Math.max(1, T), [base, large] = bande(f, s.ref.nb), [a, b] = defi(s);
    const avance = borne((s.p.temps - t) / s.ref.avance, 0, 1.1) * Math.min(1.1, s.cumul / Math.max(1, s.st.franchis + s.fautes) / s.ref.moy), q = gestes(Math.min(960, s.style / part), s.fautes) + .2 * avance + (a >= b ? .2 : 0);
    return s.pts + u * ((base + large * q) * c * mel(.3, 1, borne((.75 - f / s.ref.nb) / .33, 0, 1)) * mel(1, Math.exp(-4 * Math.max(0, t / s.p.temps - 1)), u) - s.pts);
  }
  function enVue(s) {
    const v = score(s); if (s.fini) return v; const u = borne(s.x / s.p.long, 0, 1); if (u < .01) return v;
    const [base, large] = bande(s.vus, s.ref.nb), T = s.ref.T[Math.min(s.ref.T.length - 1, Math.floor(s.x / 50))] || .1, [a, b] = defi(s);
    const avance = borne((s.p.temps - s.t * s.ref.t / Math.max(1, T)) / s.ref.avance, 0, 1.1) * Math.min(1.1, s.cumul / Math.max(1, s.st.franchis + s.fautes) / s.ref.moy), q = .6 * Math.min(1.25, Math.pow(s.style / 860 / Math.max(.15, u), 2)) + .2 * avance + (a >= b ? .2 : 0);
    return Math.max(v, u * Math.min(s.vus >= 1 ? 1990 : 3000, base + large * q) * s.p.coef);
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS - 1e-9 && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le geste juste pour l'obstacle à venir (étalon et banc d'essai) : saut ou glissade, dans combien de secondes, avec quelle tolérance de part et d'autre.
  function geste(s, o, grand) {
    if (o.t) { const g = { t: o.t, dans: (o.x - s.x - (o.k === "mur" ? DEMI : 0)) / Math.max(1, allure(s, null, false)) - AVANT[o.t], marge: MARGE[o.t], o }; if (o.t === "file") { const nb = o.sq.nb, vise = o.k === "charge" || o.k === "double" ? (s.file === 0 ? 1 : s.file === nb - 1 ? nb - 2 : o.graine < .5 ? 0 : 2) : o.f; g.vers = Math.sign(vise - s.file); } return g; }
    if (o.long) return { t: "saut", grand: true, dans: (o.x - s.x) / Math.max(1, s.v) - .13, marge: .17, o };
    const z = zone(s), v = allure(s, z, false), zo = s.Z.find(z => o.x >= z.x && o.x < z.x + z.w) || null, va = allure(s, zo, true), vr = o.vr && !o.touche ? o.vr : 0;
    if (o.bas) return { t: "glisse", dans: (o.x - DEMI - s.x) / v - .16, marge: .15, o };
    const [a, b] = fenetre(o.sol ? 0 : o.h + 1, grand), d = o.trou ? -6 : o.sol ? 0 : DEMI;
    return { t: "saut", grand, dans: (o.x + o.w / 2 - s.x - (va + vr) * (a + b) / 2) / (v + vr), marge: (b - a) / 2 - (o.w / 2 + d) / (va + vr), o };
  }
  function conseil(s, bref) {
    const suivant = i => { while (s.L[i] && (s.L[i].touche || regle(s, s.L[i]) || (s.L[i].long && (s.rail || s.mur || s.L[i].ok)) || !concerne(s, s.L[i]) || s.L[i].x + s.L[i].w < s.x + (s.L[i].bas ? 0 : s.L[i].t ? -.2 * s.v : 4))) i++; return i; }, i = suivant(s.i), o = s.L[i]; if (!o) return null; if (o.bas || o.t || o.long) return geste(s, o);
    const q = s.L[suivant(i + 1)], pt = geste(s, o, false), gd = geste(s, o, true), g2 = q && geste(s, q, !q.bas && !!q.grand), serre = q && g2.dans < gd.dans + vol(true) + .06;
    return !o.grand && (serre || o.duo || (bref && pt.marge > .03)) ? pt : gd;
  }
  // Un pilote qui fait le geste juste, pour les cartes de règles et les bancs. M : les mains (saut, glisse, file, guide) ; refuse(o) : l'obstacle qu'il laisse passer.
  function pilote(s, mains, refuse) {
    const M = mains || { saut: on => sauter(s, on), glisse: on => glisser(s, on), file: d => decaler(s, d), guide: z => guider(s, z) }; let vu = null, file = -1, leve = null, tient = 0;
    const lever = () => { if (leve) M[leve[1]](false); leve = null; }, tenir = (g, d) => { lever(); M[g](true); leve = [s.t + d, g]; };
    return () => {
      if (leve && s.t >= leve[0]) lever(); if (tient && !s.rail && s.sol && s.t - tient > .2) { tient = 0; M.saut(false); }
      const c = conseil(s, true); if (!c || s.fini || s.arret > 0 || s.attente > 0 || refuse && refuse(c.o)) return; if (c.t === "guide") { if (c.dans < .45) M.guide(c.o.z); return; }
      if (c.dans > .012 || c.o === vu && !(c.t === "file" && s.file !== file)) return; vu = c.o; file = s.file;
      if (c.t === "file") { lever(); M.file(c.vers); } else if (c.t === "lache") { tient = 0; M.saut(false); } else if (c.t === "tape" || c.t === "droite") tenir("saut", .05); else if (c.t === "gauche") tenir("glisse", .05); else if (c.t === "glisse") tenir("glisse", .3); else if (c.o.k === "rail") { lever(); M.saut(true); tient = s.t; } else tenir("saut", c.grand ? .4 : .06);
    };
  }
  // Le tremplin : dans combien de secondes sauter pour monter (null s'il est passé).
  const tremplin = s => s.H && !s.haut && s.x < s.H.xt + s.H.wt ? { dans: (s.H.xt + s.H.wt / 2 - s.x) / Math.max(1, s.v), marge: (s.H.wt / 2 + 14) / Math.max(1, s.v) } : null;

  /* ================= Les décors peints d'avance ================= */
  // Chaque lieu a ses pans de mur, peints une fois dans des toiles (300 de large, sol en bas), puis projetés colonne par colonne : un décor riche coûte le prix d'une image.
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const teintes = {}, teinte = (c, f) => { const k = c + f; if (teintes[k]) return teintes[k]; const n = parseInt(c.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return teintes[k] = "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; };
  const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  const tir = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };                      // hasard fixe d'un élément de décor
  const ENC = "rgba(24,4,70,.9)", TW = 300, TH = 330;
  // sol (loin, près), joints, lumière (couleur, côté, force), ombre, voile des lointains ; mur, plafond : lieu fermé ; ciel : lieu ouvert.
  const LIEUX = {
    couloir: { sol: ["#B9ADD6", "#E3DACB"], plafond: ["#A89DCB", "#D8D0EC"], joint: "rgba(38,7,109,.16)", lum: ["#FFFFFF", 1, .28], ombre: .28, clair: 1, brille: .2, voute: "#6A56A8" },
    quai: { sol: ["#7E4E50", "#5C3C50"], ciel: 1, joint: "rgba(20,5,40,.3)", lum: ["#FFC27A", 1, .5], ombre: .45, brille: .1, voute: "#3A1F4E" },
    reserve: { sol: ["#5E4436", "#8E6C4C"], plafond: ["#1A1122", "#33243A"], joint: "rgba(20,5,20,.3)", lum: ["#FFD28A", -1, .4], ombre: .42, voute: "#46579A" },
    froid: { sol: ["#7FB2CE", "#C6E4F0"], plafond: ["#5F8FB2", "#9CC6DC"], joint: "rgba(20,70,120,.18)", lum: ["#BFEBFF", -1, .5], ombre: .24, clair: 1, brille: .34, voute: "#7FA8C4" },
    toit: { sol: ["#1F1E44", "#343160"], ciel: 1, joint: "rgba(170,180,255,.12)", lum: ["#AFC4FF", 1, .5], ombre: .5, voute: "#2C2A5C" },
    sous: { sol: ["#262230", "#474048"], plafond: ["#0E0B16", "#241D2A"], joint: "rgba(0,0,0,.35)", lum: ["#FF9B4A", -1, .5], ombre: .5, brille: .16, voute: "#5A4038" },
    tri: { sol: ["#4A586C", "#84909E"], plafond: ["#0E1828", "#22324A"], joint: "rgba(10,25,50,.28)", lum: ["#BFFFE0", 1, .32], ombre: .38, brille: .12, voute: "#2C4260" },
    neige: { sol: ["#A3B1DE", "#E6ECFA"], ciel: 1, joint: "rgba(80,100,180,.14)", lum: ["#FFE2B0", -1, .4], ombre: .24, clair: 1, voute: "#4A5090" },
    heli: { sol: ["#1A2533", "#2E3F52"], ciel: 1, joint: "rgba(160,200,230,.12)", lum: ["#D6F0FF", 1, .55], ombre: .5, brille: .22, voute: "#22303F" },
  };
  const AFFICHES = [[O, "ON NE JOUE PAS", "LES DOSES AUX DÉS"], [B, "CHARLOTTE EXIGÉE", "MEEPLES COMPRIS"], [G, "ÉCHEC ET MAT", "AUX GERMES"], [V, "DOUBLE SIX ?", "DOUBLE CONTRÔLE !"]];
  const feuille = (l, h, e, f) => { const t = document.createElement("canvas"); t.width = Math.ceil(l * e); t.height = Math.ceil(h * e); const g = t.getContext("2d"); g.scale(e, e); f(g); return t; };
  const halos = {}, halo = c => halos[c] || (halos[c] = feuille(64, 64, 1, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, rgba(c, 1)); q.addColorStop(.35, rgba(c, .4)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }));
  // Le pinceau des décors : aides courtes liées à une toile.
  const pinceau = g => {
    const deg = (x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return q; };
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, v = (x, y, w, h, L) => r(x, y, w, h, deg(0, y, 0, y + h, L)), l = (x, y, w, h, L) => r(x, y, w, h, deg(x, 0, x + w, 0, L));
    const b = (x, y, w, h, q, c, t, e) => { g.beginPath(); g.roundRect(x, y, w, h, q); if (c) { g.fillStyle = c; g.fill(); } if (t) { g.strokeStyle = t; g.lineWidth = e || 1.5; g.stroke(); } };
    const o = (x, y, q, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.fill(); }, p = (L, c) => { g.fillStyle = c; g.beginPath(); L.forEach(q => g.lineTo(q[0], q[1])); g.closePath(); g.fill(); };
    const lu = (x, y, w, h, c, a) => { g.save(); g.globalAlpha = a; g.globalCompositeOperation = "lighter"; g.drawImage(halo(c), x - w, y - h, 2 * w, 2 * h); g.restore(); }, t = (m, x, y, q, c) => texte(g, m, x, y, q, c);
    const li = (L, c, e) => { g.strokeStyle = c; g.lineWidth = e; g.lineCap = g.lineJoin = "round"; g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); };
    // Une silhouette en tenue, au loin : charlotte, blouse, sans visage.
    const gens = (x, y, q, c, c2) => { g.fillStyle = c; g.beginPath(); g.roundRect(x - 9 * q, y - 44 * q, 18 * q, 44 * q, [8 * q, 8 * q, 2, 2]); g.fill(); o(x, y - 51 * q, 7 * q, "#E8BE98"); g.fillStyle = c2; g.beginPath(); g.ellipse(x, y - 54 * q, 8.6 * q, 6 * q, 0, 3.1, 6.3); g.fill(); r(x - 6 * q, y - 50 * q, 12 * q, 5 * q, "#A9D6EE"); };
    return { g, deg, r, v, l, b, o, p, lu, t, li, gens };
  };
  const affiche = (q, i, x, y, e) => { const a = AFFICHES[i % 4]; q.r(x + 4, y + 5, 104 * e, 76 * e, "rgba(24,4,70,.22)"); q.b(x, y, 104 * e, 76 * e, 3, C, ENC, 1.6); q.r(x + 4 * e, y + 4 * e, 96 * e, 30 * e, a[0]); q.o(x + 52 * e, y + 14 * e, 5 * e, C); q.p([[x + 40 * e, y + 31 * e], [x + 52 * e, y + 17 * e], [x + 64 * e, y + 31 * e]], C); q.t(a[1], x + 52 * e, y + 47 * e, 9.6 * e, N); q.t(a[2], x + 52 * e, y + 62 * e, 9.6 * e, N); };
  // Une porte ouverte sur une pièce peinte en profondeur : f dessine ce qu'on y voit.
  const piece = (q, x, w, h, cad, mur, sol, f) => { const y = TH - h; q.r(x - 8, y - 8, w + 16, h + 8, cad); q.v(x, y, w, h, [teinte(mur, .1), teinte(mur, -.18)]); q.p([[x, TH], [x + w, TH], [x + w - 16, TH - h * .2], [x + 16, TH - h * .2]], sol); q.p([[x, y], [x + 16, y + h * .1], [x + 16, TH - h * .2], [x, TH]], teinte(mur, -.3)); q.p([[x + w, y], [x + w - 16, y + h * .1], [x + w - 16, TH - h * .2], [x + w, TH]], teinte(mur, -.12)); f(x, y); q.g.strokeStyle = ENC; q.g.lineWidth = 1.6; q.g.strokeRect(x, y, w, h); };
  const vitre = (q, x, y, w, h, a) => { q.g.save(); q.g.beginPath(); q.g.rect(x, y, w, h); q.g.clip(); for (const [d, e] of [[.1, .12], [.3, .05], [.7, .16]]) q.p([[x + w * d + h * .5, y], [x + w * (d + e) + h * .5, y], [x + w * (d + e), y + h], [x + w * d, y + h]], "rgba(255,255,255," + a + ")"); q.g.restore(); };
  const PORTES = ["ONCO", "HÉMATO", "GASTRO", "PNEUMO", "URO"];

  const PANS = {
    couloir: [5, (q, i) => {
      q.v(0, 0, TW, TH, ["#D9D1EE", "#C9BFE6", "#B7ACD9"]); q.r(0, 236, TW, 94, "#9C8CCB"); q.v(0, 236, TW, 20, ["rgba(255,255,255,.3)", "rgba(255,255,255,0)"]); q.r(0, 0, TW, 9, "#8F82BE"); q.r(0, 9, TW, 3, "#EDE8F8");
      for (const x of [4, 296]) q.r(x, 12, 1.5, TH, "rgba(38,7,109,.2)");
      if (i === 0) {                                                                  // portes battantes éclairées de l'intérieur
        q.r(66, 100, 130, 230, "#7D6FB2"); for (const x of [74, 133]) { q.l(x, 108, 57, 222, ["#EBC4E0", "#D49CC6"]); q.b(x + 14, 130, 30, 66, 6, "#FFF3C8", ENC, 2); q.lu(x + 29, 163, 34, 48, "#FFE9A0", .55); q.r(x + 4, 292, 49, 26, "#B8B0CC"); q.b(x + (x < 100 ? 45 : 6), 214, 5, 30, 2, N); } q.b(80, 72, 104, 23, 5, N); q.t(PORTES[3], 132, 84, 14, Y); affiche(q, 0, 210, 118, .78);
        q.b(20, 170, 22, 44, 3, "#D8402B", ENC); q.r(26, 164, 10, 8, N); q.t("!", 31, 192, 20, C);
      } else if (i === 1) {                                                           // porte ouverte sur le préparatoire
        piece(q, 40, 150, 214, "#7D6FB2", "#CFE6EE", "#8FA9BC", (x, y) => { q.b(x + 40, y + 22, 82, 60, 3, "#EAF8FF", "#7FA0B8"); q.v(x + 44, y + 26, 74, 40, ["#FFFFFF", "#9FD4EC"]); q.lu(x + 81, y + 46, 60, 46, "#D8F6FF", .6); q.r(x + 36, y + 96, 92, 8, "#7E95AA"); q.r(x + 42, y + 104, 80, 44, "#A9BDCD"); for (let j = 0; j < 5; j++) q.b(x + 46 + j * 15, y + 82, 9, 14, 2, [O, V, G, Y, B][j]); q.gens(x + 60, y + 172, 1.35, "#F4F0FB", "#B9A6F0"); q.gens(x + 112, y + 164, 1.1, "#DCEBF6", "#8FC7E8"); });
        q.p([[40, 330], [190, 330], [190, 116], [214, 128], [214, 330]], "#C9A7D8"); q.b(196, 186, 4, 20, 2, N); q.b(62, 84, 108, 22, 5, N); q.t("PRÉPARATOIRE", 116, 95.5, 11.5, Y); affiche(q, 1, 222, 124, .66);
      } else if (i === 2) {                                                           // la grande vitre de la ZAC, isolateur et opérateurs
        q.r(20, 76, 262, 172, "#75669F"); q.v(28, 84, 246, 156, ["#BFE9F2", "#8CC4D6", "#6FA6C0"]); for (const x of [80, 210]) { q.b(x - 26, 90, 52, 7, 2, "#FFFFFF"); q.lu(x, 96, 74, 40, "#FFFFFF", .6); }
        q.b(92, 146, 104, 52, 8, "#E9F6FA", "#48708C"); q.v(100, 152, 88, 28, ["#D9F7FF", "#7DB9D0"]); for (const x of [118, 144, 170]) { q.o(x, 184, 8, "#48708C"); q.o(x, 184, 5.4, "#F0A860"); } q.r(100, 198, 8, 42, "#7896AA"); q.r(180, 198, 8, 42, "#7896AA"); q.gens(64, 240, 1.7, "#F2FBFF", "#8FC7E8"); q.gens(232, 240, 1.6, "#F2FBFF", "#B9A6F0"); vitre(q, 28, 84, 246, 156, .22); q.r(148, 84, 5, 156, "#75669F"); q.g.strokeStyle = ENC; q.g.strokeRect(28, 84, 246, 156); q.b(98, 48, 106, 22, 5, N); q.t("ZAC · CLASSE A", 151, 59.5, 11, Y);
      } else if (i === 3) {                                                           // l'ascenseur, l'horloge, la plante
        q.r(38, 96, 132, 234, "#6A5C98"); for (const x of [46, 105]) q.l(x, 104, 57, 226, ["#C9CEDC", "#F2F4FA", "#9AA2B8"]); q.r(102.5, 104, 3, 226, "#3A2E68"); q.b(70, 66, 68, 24, 4, "#120833"); q.t("▲ 2", 104, 78.5, 15, "#FF9A50"); q.b(180, 196, 14, 26, 3, "#F2F4FA", ENC); q.o(187, 204, 3, O); q.o(187, 214, 3, "#8E86B8");
        q.o(236, 96, 25, N); q.o(236, 96, 21, C); q.li([[236, 82], [236, 96], [246, 102]], N, 3); q.p([[214, 330], [262, 330], [256, 290], [220, 290]], "#D86A3A"); for (let j = 0; j < 9; j++) { q.g.strokeStyle = j % 2 ? "#3E9B76" : "#26735A"; q.g.lineWidth = 8; q.g.lineCap = "round"; q.g.beginPath(); q.g.moveTo(238, 292); q.g.quadraticCurveTo(238 + (j - 4) * 7, 240, 238 + (j - 4) * 12, 226 + Math.abs(j - 4) * 9); q.g.stroke(); }
      } else {                                                                        // passe-plat, vestiaire, affiches
        affiche(q, 2, 14, 106, .86); affiche(q, 3, 196, 112, .86); q.b(112, 128, 76, 84, 5, "#7E95AA", ENC); q.v(119, 135, 62, 70, ["#BFEFFF", "#5F93AE"]); q.r(119, 184, 62, 4, "#DDE8F0"); q.b(130, 164, 18, 20, 2, "#E0A04C"); q.b(152, 170, 14, 14, 2, G); vitre(q, 119, 135, 62, 70, .25); q.lu(150, 150, 50, 40, "#D8F6FF", .5); q.t("PASSE-PLAT", 150, 118, 10, N); for (let j = 0; j < 4; j++) { q.b(30 + j * 16, 262, 12, 58, 4, ["#F2EDFB", "#8FC7E8", "#F2EDFB", "#E5B4D9"][j], "rgba(38,7,109,.4)"); }
      }
      q.v(0, 240, TW, 7, ["#D9B083", "#8A6240"]); q.r(0, 262, TW, 4, "rgba(236,119,57,.85)"); q.r(0, 270, TW, 4, "rgba(236,213,103,.85)"); if (i === 1 || i === 0 || i === 3) { const [a, w] = [[66, 130], [40, 150], [38, 132]][[0, 1, 9, 2][i]]; q.g.save(); q.g.beginPath(); q.g.rect(a, 236, w, 94); q.g.clip(); if (i === 0) { for (const x of [74, 133]) { q.l(x, 236, 57, 94, ["#EBC4E0", "#D49CC6"]); q.r(x + 4, 292, 49, 26, "#B8B0CC"); } q.r(66, 236, 8, 94, "#7D6FB2"); q.r(190, 236, 6, 94, "#7D6FB2"); } else if (i === 3) { for (const x of [46, 105]) q.l(x, 236, 57, 94, ["#C9CEDC", "#F2F4FA", "#9AA2B8"]); q.r(102.5, 236, 3, 94, "#3A2E68"); } else { q.v(40, 236, 150, 60, ["#BCD3DE", "#A8C0CE"]); q.p([[40, 330], [190, 330], [174, 287], [56, 287]], "#8FA9BC"); q.r(82, 236, 80, 28, "#A9BDCD"); q.gens(100, 288, 1.35, "#F4F0FB", "#B9A6F0"); q.gens(152, 280, 1.1, "#DCEBF6", "#8FC7E8"); q.b(158, 296, 20, 18, 2, "#E0A04C", ENC); } q.g.restore(); }
      q.r(0, 322, TW, 8, "#5B4C92"); q.v(0, 180, TW, 150, ["rgba(38,7,109,0)", "rgba(38,7,109,.16)"]);
    }],
    reserve: [3, (q, i) => {
      q.v(0, 0, TW, TH, ["#1C1226", "#33222E"]); if (i === 2) {                       // porte coulissante ouverte sur le jour du quai
        q.r(60, 80, 190, 250, "#5C6FB0"); piece(q, 70, 170, 240, "#2B2140", "#E8A868", "#A8704A", (x, y) => { q.v(x + 16, y + 24, 138, 120, ["#FFD9A0", "#F0905C"]); q.o(x + 112, y + 92, 18, "#FFF3C8"); q.lu(x + 112, y + 92, 80, 70, "#FFD890", .8); q.b(x + 26, y + 70, 66, 74, 4, "#4B3C7C", ENC); q.r(x + 34, y + 80, 50, 40, "#6A56A8"); q.gens(x + 120, y + 204, 1.5, "#3E9B76", "#ECD567"); }); q.b(96, 50, 118, 22, 5, N); q.t("QUAI DE RÉCEPTION", 155, 61.5, 10, Y); for (let j = 0; j < 8; j++) q.r(60 + j * 24, 80, 12, 10, "#F2C744"); return;
      }
      for (let e = 0; e < 5; e++) { const y = 60 + e * 64; q.r(0, y - 58, TW, 58, "rgba(10,4,20,.45)"); for (let j = 0; j < 7; j++) { const r = tir(i * 17 + e * 5 + j * 3), w = 34 + 6 * r, h = 26 + 26 * r, x = 8 + j * 42; if (r < .12) continue; const c = ["#A8713C", "#95602E", "#B58848", "#6F87A8", "#A35A48"][Math.floor(r * 4.99)]; q.l(x, y - h, w, h, [teinte(c, .12), teinte(c, -.25)]); q.r(x, y - h, w, 3, teinte(c, .35)); if (r > .5) { q.r(x + w * .24, y - h * .62, w * .46, h * .3, "#E9E0D0"); q.r(x + w * .3, y - h * .54, w * .3, 2, N); } else q.r(x + w * .42, y - h, w * .16, h, "rgba(255,240,210,.25)"); } q.v(0, y, TW, 7, ["#7F92D4", "#3C4C8C"]); q.r(0, y + 7, TW, 5, "rgba(0,0,0,.45)"); if (e > 0) q.b(60 + 80 * tir(i + e), y + .5, 34, 6, 1, Y); }
      for (const x of [0, 146, 290]) { q.l(x, 0, 11, TH, ["#7F92D4", "#46579A", "#2C3870"]); for (let y = 14; y < TH; y += 22) q.o(x + 5.5, y, 1.8, "#1A1430"); } if (i) { q.li([[214, 330], [236, 40]], "#C9A45C", 5); q.li([[250, 330], [262, 40]], "#C9A45C", 5); for (let j = 0; j < 9; j++) q.li([[216 + j * 2.6, 310 - j * 32], [251 + j * 1.3, 310 - j * 32]], "#E2C27C", 4); } q.lu(150, 60, 180, 120, "#FFC878", .18);
    }],
    froid: [3, (q, i) => {
      q.v(0, 0, TW, TH, ["#C9E4F0", "#9DC6DC", "#7DAECB"]); for (let x = 0; x <= TW; x += 75) { q.r(x, 0, 2, TH, "rgba(40,90,140,.35)"); q.r(x + 2, 0, 1.5, TH, "rgba(255,255,255,.6)"); }
      const glacon = (x, y, w, h) => q.p([[x - w, y], [x + w, y], [x, y + h]], "rgba(232,248,255,.95)");
      if (i === 0) for (let e = 0; e < 3; e++) { const y = 150 + e * 64; q.r(14, y - 52, 272, 52, "rgba(20,60,100,.28)"); for (let j = 0; j < 8; j++) { const r = tir(e * 4 + j + 3), c = ["#5F86B4", "#B8785C", "#7C6EB0", "#4C8C78"][Math.floor(r * 3.99)], x = 20 + j * 33, h = 28 + 14 * r; q.b(x, y - h, 24, h, 3, q.deg(x, 0, x + 24, 0, [teinte(c, .4), c, teinte(c, -.2)])); q.r(x + 5, y - h * .7, 14, h * .32, "#F4FBFF"); q.r(x - 1, y - h - 3, 26, 5, "#FFFFFF"); } q.r(10, y, 280, 6, "#6F90A8"); q.r(10, y - 1.5, 280, 3, "#FFFFFF"); for (let j = 0; j < 14; j++) glacon(20 + j * 20, y + 5, 3, 7 + 16 * tir(e + j * 3)); }
      if (i === 1) { q.r(60, 92, 160, 238, "#5F88A4"); piece(q, 70, 140, 228, "#8FB4CA", "#2E5C80", "#5F93B4", (x, y) => { q.v(x + 16, y + 22, 108, 150, ["#1C4468", "#4A88AC"]); for (let j = 0; j < 3; j++) { q.r(x + 22, y + 60 + j * 38, 96, 4, "#BFE4F4"); for (let k = 0; k < 5; k++) q.b(x + 26 + k * 18, y + 40 + j * 38, 12, 20, 2, ["#8FC7E8", "#E5B4D9", "#FFFFFF"][(j + k) % 3]); } q.gens(x + 96, y + 210, 1.6, "#EC9A50", "#F4F0FB"); q.lu(x + 70, y + 200, 90, 40, "#E8FAFF", .8); }); for (let j = 0; j < 10; j++) glacon(76 + j * 15, 98, 4, 14 + 20 * tir(j)); q.b(232, 150, 54, 70, 5, "#10243C", "#BFE4F4"); q.t("-20", 259, 176, 20, "#7FE8FF"); q.t("°C", 259, 198, 13, "#7FE8FF"); }
      if (i === 2) { q.b(40, 40, 220, 96, 7, q.deg(0, 40, 0, 136, ["#E6F6FC", "#86AEC6"]), ENC, 2); for (const x of [98, 202]) { q.o(x, 88, 38, "#24425C"); for (let a = 0; a < 5; a++) { q.g.save(); q.g.translate(x, 88); q.g.rotate(a * 1.257); q.g.fillStyle = "#8CB8D2"; q.g.beginPath(); q.g.ellipse(17, 0, 17, 7, .4, 0, 6.3); q.g.fill(); q.g.restore(); } q.o(x, 88, 7, "#F2FBFF"); } for (let j = 0; j < 13; j++) glacon(50 + j * 17, 135, 5, 16 + 34 * tir(j * 3)); affiche(q, 1, 34, 206, .8); q.b(176, 214, 88, 34, 5, "#10243C"); q.t("FERMEZ LA PORTE", 220, 231, 9.4, "#7FE8FF"); }
      q.v(0, 300, TW, 30, ["rgba(244,252,255,0)", "#F4FCFF"]); for (let j = 0; j < 9; j++) { q.g.fillStyle = "#FFFFFF"; q.g.beginPath(); q.g.ellipse(j * 38, 330, 30, 8 + 6 * tir(j + i), 0, 0, 6.3); q.g.fill(); }
    }],
    sous: [3, (q, i) => {
      q.v(0, 0, TW, TH, ["#241A22", "#4A3630"]); for (let r = 0; r < 16; r++) { q.r(0, r * 21, TW, 1.6, "rgba(0,0,0,.35)"); for (let j = 0; j < 7; j++) { q.r(j * 44 + (r % 2) * 22, r * 21, 1.6, 21, "rgba(0,0,0,.35)"); if (tir(r * 9 + j + i) > .78) q.r(j * 44 + (r % 2) * 22 + 2, r * 21 + 2, 41, 18, "rgba(255,150,90,.07)"); } }
      const arche = (x, w, h, f) => { q.g.save(); q.g.beginPath(); q.g.moveTo(x, TH); q.g.lineTo(x, TH - h); q.g.quadraticCurveTo(x + w / 2, TH - h - 74, x + w, TH - h); q.g.lineTo(x + w, TH); q.g.closePath(); q.g.save(); q.g.clip(); q.v(x, TH - h - 74, w, h + 74, ["#07040C", "#1E141E"]); f(x, TH - h); q.g.restore(); q.g.strokeStyle = "#8A6450"; q.g.lineWidth = 11; q.g.stroke(); q.g.strokeStyle = "rgba(0,0,0,.45)"; q.g.lineWidth = 2; q.g.setLineDash([2, 20]); q.g.lineWidth = 11; q.g.stroke(); q.g.restore(); };
      if (i === 0) arche(56, 190, 170, (x, y) => { q.b(x + 40, y + 40, 112, 150, [40, 40, 4, 4], "#4A2E2A", "#120808", 3); q.o(x + 96, y + 104, 30, "#1A0A08"); q.o(x + 96, y + 104, 24, "#FF8A2A"); q.o(x + 96, y + 108, 14, "#FFE08A"); q.lu(x + 96, y + 104, 120, 110, "#FF8A2A", .8); for (const k of [-14, 0, 14]) q.r(x + 94 + k, y + 80, 4, 48, "#1A0A08"); q.o(x + 66, y + 56, 8, C); q.li([[x + 66, y + 56], [x + 70, y + 51]], R, 2); });
      if (i === 1) arche(70, 160, 160, (x, y) => { q.p([[x, 330], [x + 160, 330], [x + 104, 230], [x + 56, 230]], "#3A2C30"); q.r(x + 56, y + 20, 48, 70, "#100A14"); q.b(x + 66, y + 34, 28, 54, 3, "#5A7A84"); q.lu(x + 80, y + 30, 60, 60, "#7BE0B0", .5); q.b(x + 64, y + 14, 32, 14, 2, "#1E9A62"); q.t("SORTIE", x + 80, y + 21.5, 7.4, C); q.gens(x + 40, 318, 1.2, "#6A5A78", "#B9A6F0"); });
      if (i === 2) { q.b(30, 150, 110, 180, 5, "#3E5058", "#120E16", 3); for (let j = 0; j < 6; j++) q.r(44, 170 + j * 12, 82, 5, "#1C282E"); q.b(56, 258, 58, 34, 3, Y, ENC); q.p([[85, 262], [72, 288], [98, 288]], N); q.t("!", 85, 280, 14, Y); affiche(q, 2, 172, 132, 1); q.o(190, 262, 22, "#8A3A2A"); q.o(190, 262, 9, "#2A1010"); for (let a = 0; a < 5; a++) q.li([[190, 262], [190 + 20 * Math.cos(a * 1.257), 262 + 20 * Math.sin(a * 1.257)]], "#8A3A2A", 5); }
      for (const [y, e, c] of [[28, 20, "#8A5A48"], [56, 14, "#4F6E78"], [78, 10, "#8C7A3E"]]) { q.v(0, y - e / 2, TW, e, [teinte(c, .45), c, teinte(c, -.65)]); for (const x of [60 + y, 250]) q.r(x, y - e / 2 - 3, 12, e + 6, teinte(c, -.35)); q.r(0, y + e / 2, TW, 6, "rgba(0,0,0,.3)"); } q.v(0, 250, TW, 80, ["rgba(0,0,0,0)", "rgba(0,0,0,.4)"]);
    }],
    tri: [3, (q, i) => {
      q.v(0, 0, TW, TH, ["#1C2B42", "#33475F", "#3E5470"]); for (const x of [0, 148]) { q.l(x, 0, 18, TH, ["#7A93B4", "#46607F", "#24364E"]); for (let y = 10; y < TH; y += 26) { q.o(x + 5, y, 1.8, "#14202F"); q.o(x + 13, y, 1.8, "#14202F"); } }
      q.b(30, 34, 106, 42, 4, "#0A1422", "#6F8AAE", 2); q.t(["DÉPART 14 H", "LOT CONFORME", "PLACE AU TRI"][i], 83, 56, 12.5, "#7BF0B8"); q.lu(83, 55, 70, 40, "#3EE09A", .25);
      if (i === 0) { q.b(178, 96, 110, 92, 6, "#22344C", "#6F8AAE", 2); for (let j = 0; j < 4; j++) for (let k = 0; k < 5; k++) q.o(194 + k * 19, 114 + j * 19, 5, tir(j * 5 + k) > .5 ? "#7BF0B8" : tir(j + k * 3) > .5 ? "#FFB040" : "#3A506C"); }
      if (i === 1) piece(q, 178, 104, 220, "#5E7694", "#6F87A2", "#3E5066", (x, y) => { q.v(x + 16, y + 22, 72, 120, ["#D8ECF4", "#8FB2C8"]); q.b(x + 28, y + 92, 34, 50, 2, "#B58848"); q.b(x + 46, y + 116, 30, 26, 2, "#A35A48"); q.gens(x + 70, y + 196, 1.4, "#EC9A50", "#ECD567"); });
      if (i === 2) { q.p([[170, 92], [300, 92], [300, 130], [230, 190], [190, 190]], "#5E7694"); q.p([[190, 190], [230, 190], [226, 210], [194, 210]], "#24364E"); affiche(q, 3, 186, 226, .76); }
      const bande = (y, k) => { for (let j = 0; j < 5; j++) { const r = tir(i * 5 + j + k), w = 36 + 18 * r, h = 24 + 20 * tir(j + k * 3); q.b(8 + j * 60, y - h, w, h, 2, ["#A8713C", "#B58848", "#95602E", "#7C6EB0"][Math.floor(r * 3.99)], "rgba(10,20,40,.5)"); q.r(8 + j * 60 + w * .42, y - h, w * .16, h, "rgba(255,240,210,.35)"); } q.v(0, y, TW, 13, ["#A9BBD0", "#33455C"]); for (let x = 6; x < TW; x += 20) q.o(x, y + 17, 5, "#14202F"); q.r(0, y + 22, TW, 3, "#6F8AAE"); }; bande(150 + (i ? 0 : 60), i); bande(272, i + 4); for (const x of [40, 190]) q.r(x, 297, 9, 33, "#24364E");
    }],
    // Lieux ouverts : pans découpés sur le ciel.
    quai: [3, (q, i) => {                                                            // les camions à quai, à contre-jour, et la grue
      const c = ["#4B3C7C", "#A8503A", "#3C6E70"][i]; q.g.fillStyle = "rgba(30,6,50,.45)"; q.g.beginPath(); q.g.ellipse(150, 324, 146, 9, 0, 0, 6.3); q.g.fill(); q.b(8, 134, 196, 158, 4, q.deg(0, 134, 0, 292, [teinte(c, .15), teinte(c, -.3)]), ENC, 2); q.r(8, 134, 196, 6, "#FFB878"); for (let x = 24; x < 200; x += 18) q.r(x, 144, 1.5, 142, "rgba(0,0,0,.2)"); q.t(["URGENT", "2 À 8 °C", "LOTS LIBÉRÉS"][i], 106, 206, 23, "#FFE8C8"); q.r(60, 226, 92, 4, O);
      q.p([[212, 292], [212, 176], [250, 176], [276, 226], [286, 232], [286, 292]], teinte(c, .1)); q.p([[222, 226], [222, 188], [246, 188], [264, 226]], "#FFD9A0"); q.li([[212, 176], [250, 176], [276, 226], [286, 232]], "#FFB878", 3); q.r(0, 292, 292, 8, "#22102E"); for (const x of [42, 84, 252]) { q.o(x, 304, 23, "#170A26"); q.o(x, 304, 10, "#9A8AA8"); } q.o(282, 262, 5, "#FFE9A0"); q.lu(282, 262, 30, 22, "#FFD070", .8);
    }],
    toit: [4, (q, i) => {
      q.v(0, 296, TW, 34, ["#4C4A86", "#2A2858"]); q.r(0, 292, TW, 6, "#6F6DB4");
      if (i === 0) { q.b(40, 196, 124, 102, 5, q.deg(40, 0, 164, 0, ["#3A3F70", "#6C7AB0"]), ENC, 2); for (const x of [72, 132]) { q.o(x, 246, 26, "#161A3C"); for (let a = 0; a < 4; a++) { q.g.save(); q.g.translate(x, 246); q.g.rotate(a * 1.571 + .4); q.g.fillStyle = "#7C8CC8"; q.g.beginPath(); q.g.ellipse(11, 0, 11, 5, .4, 0, 6.3); q.g.fill(); q.g.restore(); } } q.b(196, 232, 80, 64, 4, "#2A2D5C", ENC, 2); q.v(203, 239, 66, 26, ["#FFE6A0", "#E8A850"]); q.r(234, 239, 3, 26, "#2A2D5C"); q.lu(236, 250, 80, 60, "#FFD070", .5); }
      if (i === 1) { for (const x of [78, 156]) q.r(x, 220, 7, 78, "#2A2858"); q.li([[82, 230], [158, 290]], "#2A2858", 4); q.b(58, 112, 124, 116, 7, q.deg(58, 0, 182, 0, ["#26244E", "#4C4A88", "#8C9AD8"]), ENC, 2); for (const y of [140, 170, 200]) q.r(58, y, 124, 3, "rgba(10,8,40,.5)"); q.p([[50, 114], [120, 70], [190, 114]], "#3A3870"); q.li([[120, 70], [190, 114]], "#8C9AD8", 2.5); }
      if (i === 2) { q.li([[150, 296], [150, 60]], "#5E5CA0", 5); for (let j = 0; j < 5; j++) q.li([[126 + j * 4, 76 + j * 18], [174 - j * 4, 76 + j * 18]], "#5E5CA0", 3); q.li([[150, 80], [80, 296]], "#3A3870", 2); q.li([[150, 80], [224, 296]], "#3A3870", 2); q.o(150, 58, 5, "#FF8080"); q.lu(150, 58, 40, 40, "#FF4A4A", .8); q.b(206, 246, 60, 50, 4, "#2A2D5C", ENC, 2); }
      if (i === 3) { q.r(40, 150, 190, 146, "#26244E"); q.v(40, 150, 190, 7, ["#8C9AD8", "#4C4A88"]); q.r(64, 196, 50, 100, "#120F30"); q.v(68, 200, 42, 96, ["#FFE6A0", "#D8904A"]); q.gens(90, 294, 1.35, "#3A2C60", "#6A56A8"); q.lu(90, 250, 90, 80, "#FFD070", .55); q.b(136, 190, 80, 44, 4, "#0C0A26", "#ECD567", 2); q.t("ACCÈS TOIT", 176, 212, 11, Y); }
    }],
    neige: [3, (q, i) => {                                                           // l'hôpital sous la neige
      const h = [230, 292, 230][i], y = TH - h; q.v(0, y, TW, h, ["#5B5590", "#46407A"]); q.r(0, y - 9, TW, 14, "#F4F7FF"); for (let a = 0; a < 6; a++) for (let e = 0; e < (h > 260 ? 5 : 4); e++) { if (i === 1 && a > 0 && a < 5 && (e < 1 || e > 3)) continue; const on = tir(i * 5 + a * 3 + e * 11) < .56, x = 14 + a * 48, w = y + 20 + e * 50; q.r(x, w, 32, 32, on ? "#FFD98A" : "#322F62"); q.r(x + 15, w, 2, 32, "#46407A"); q.r(x - 2, w + 32, 36, 5, "#E6ECFA"); if (on && tir(a + e * 7 + i) > .7) q.gens(x + 16, w + 32, .55, "#8E7AD0", "#F4F0FB"); }
      if (i === 1) { q.o(150, y + 34, 25, "#FFFBF2"); q.r(144, y + 18, 12, 32, "#D8402B"); q.r(134, y + 28, 32, 12, "#D8402B"); q.lu(150, y + 34, 60, 60, "#FFE9C0", .5); q.r(62, 230, 176, 100, "#322F62"); q.v(74, 244, 152, 86, ["#FFF0C0", "#F0B060"]); for (const x of [111, 148, 186]) q.r(x, 244, 4, 86, "#5B5590"); q.gens(96, 330, 1.2, "#6A56A8", "#F4F0FB"); q.gens(204, 330, 1.2, "#3E9B76", "#F4F0FB"); q.b(92, 214, 116, 22, 4, N); q.t("RÉCEPTION", 150, 225.5, 13, Y); q.r(54, 206, 192, 9, "#F4F7FF"); q.lu(150, 300, 130, 60, "#FFD070", .5); }
    }],
    heli: [3, (q, i) => {
      q.r(0, 318, TW, 12, "#7C2C2C"); for (let x = 0; x < TW; x += 40) q.r(x, 318, 20, 12, "#D8D8D0"); for (const y of [240, 266, 292]) q.r(0, y, TW, 3, "#54687E"); for (const x of [2, 102, 202]) q.r(x, 236, 5, 84, "#6F8498"); for (const x of [52, 152, 252]) { q.o(x, 312, 6, "#FFE9A0"); q.lu(x, 312, 34, 26, x === 152 ? "#60D0FF" : "#FFD060", .9); }
      if (i === 0) { q.b(150, 110, 130, 210, 4, q.deg(150, 0, 280, 0, ["#1A2634", "#33475C"]), ENC, 2); q.v(162, 124, 106, 40, ["#D6F0FF", "#5F88A8"]); vitre(q, 162, 124, 106, 40, .3); q.gens(196, 164, .72, "#EC9A50", "#ECD567"); q.gens(236, 164, .72, "#F2FBFF", "#8FC7E8"); q.t("PCP HÉLIPORT", 215, 186, 11, "#D6F0FF"); q.lu(215, 144, 100, 50, "#BFEBFF", .5); q.r(180, 210, 44, 110, "#101924"); }
      if (i === 1) { q.r(60, 96, 6, 224, "#7C8CA0"); for (let j = 0; j < 4; j++) q.p([[66 + j * 22, 98 + j * 4], [88 + j * 22, 102 + j * 4], [88 + j * 22, 124 - j], [66 + j * 22, 126 - j]], j % 2 ? C : O); q.b(190, 262, 70, 58, 4, "#8C2F2F", ENC, 2); q.t("MOUSSE", 225, 292, 12, C); }
      if (i === 2) { q.r(210, 70, 9, 250, "#4C6076"); q.b(186, 56, 58, 24, 4, "#22303F", ENC, 2); for (const x of [200, 216, 232]) { q.o(x, 68, 7, "#F4FCFF"); q.lu(x, 70, 50, 44, "#D6F0FF", .6); } }
    }],
  };
  // Les ciels et les lignes d'immeubles, peints une fois eux aussi. Hauteur 420, horizon à 340.
  const etoiles = (q, n, h) => { for (let i = 0; i < n; i++) q.r(tir(i) * W, tir(i * 7) * h, 1.5, 1.5, "rgba(235,240,255," + (.3 + .6 * tir(i * 3)) + ")"); };
  const ville = (q, pas, hm, hv, c, f, part, k) => { for (let i = 0; i * pas < 720; i++) { const h = hm + hv * tir(i * 3 + k), w = pas * (.74 + .26 * tir(i + k)), x = i * pas, y = 200 - h; q.r(x, y, w, 220, c); if (tir(i * 7 + k) > .6) q.r(x + w * .4, y - 16, 2, 16, c); for (let a = 0; a < 5; a++) for (let e = 0; e < 9; e++) if (tir(i * 31 + a * 7 + e * 13 + k) < part) q.r(x + w * (a + .3) / 5, y + 8 + e * 13, w * .11, 6, f); } };
  const CIELS = {
    quai: [q => { q.v(0, 0, W, 420, ["#3E3A7C", "#8A4A80", "#D8687A", "#FFB45E", "#FFD890"]); for (let i = 0; i < 6; i++) { q.g.fillStyle = "rgba(255,190,150,.35)"; q.g.beginPath(); q.g.ellipse(tir(i * 3) * W, 120 + i * 30, 90, 6, 0, 0, 6.3); q.g.ellipse(tir(i * 3) * W + 30, 114 + i * 30, 46, 6, 0, 0, 6.3); q.g.fill(); } q.lu(300, 300, 190, 170, "#FFB060", .9); q.o(300, 300, 34, "#FFF3C8"); }, [[.05, q => { ville(q, 130, 40, 70, "#8A4A70", "#FFD98A", .12, 3); }], [.12, q => ville(q, 100, 16, 60, "#5A2F62", "#FFD98A", .2, 9)]]],
    toit: [q => { q.v(0, 0, W, 420, ["#05041C", "#141241", "#3A2E74", "#6A4A90"]); etoiles(q, 90, 260); q.lu(292, 130, 110, 110, "#9FB4FF", .6); q.o(292, 130, 30, "#F4F1DE"); q.o(283, 124, 6, "rgba(170,170,190,.45)"); q.o(302, 139, 8, "rgba(170,170,190,.35)"); q.lu(200, 340, 260, 80, "#8C5AC8", .6); }, [[.05, q => ville(q, 76, 60, 110, "#211E58", "#8E86D8", .28, 1)], [.13, q => ville(q, 98, 20, 90, "#141040", "#FFD98A", .3, 5)]]],
    neige: [q => { q.v(0, 0, W, 420, ["#2B3B78", "#5A6AB0", "#A48CC0", "#E9B9C8"]); etoiles(q, 26, 120); }, [[.05, q => { for (let x = 0; x < 720; x += 6) { const h = 60 + 34 * Math.sin(x / 57.3) + 16 * Math.sin(x / 28.65 + 1); q.r(x, 200 - h, 6.5, 220, "#7480BE"); q.r(x, 200 - h, 6.5, 12, "#C8D0F0"); } }], [.12, q => { for (let i = 0; i < 24; i++) { const x = i * 30 + 10 * tir(i), h = 40 + 34 * tir(i * 3); q.p([[x - 16, 206], [x, 200 - h], [x + 16, 206]], "#3C5A80"); q.p([[x - 7, 200 - h * .5], [x, 200 - h], [x + 7, 200 - h * .5]], "#D8E0F8"); } q.r(0, 200, 720, 220, "#A3B1DE"); }]]],
    heli: [q => { q.v(0, 0, W, 420, ["#060A14", "#14202F", "#2C4052", "#4A6272"]); for (let i = 0; i < 9; i++) { q.g.globalAlpha = .5; q.g.drawImage(halo(i % 2 ? "#3E566C" : "#101A26"), tir(i) * W - 130, tir(i * 5) * 220 - 40, 260, 110); } q.g.globalAlpha = 1; }, [[.05, q => ville(q, 88, 20, 80, "#101B29", "#C8A860", .14, 2)], [.13, q => ville(q, 110, 4, 50, "#0A111C", "#FFC76A", .12, 7)]]],
  };
  const PROF = { quai: 330, neige: 380 };                                              // profondeur des pans quand ce n'est pas le mur du couloir
  const cuits = {}, cuire = l => cuits[l] || (cuits[l] = (() => { const [nb, f] = PANS[l], pans = [], loin = []; for (let i = 0; i < nb; i++) { const t = feuille(TW, TH, 1.7, g => f(pinceau(g), i)); pans.push(t); loin.push(feuille(TW, TH, .7, g => g.drawImage(t, 0, 0, TW, TH))); } const c = CIELS[l]; return { pans, loin, ciel: c && feuille(W, 420, 1.2, g => c[0](pinceau(g))), bandes: c && c[1].map(([v, f]) => [v, feuille(720, 420, 1.2, g => f(pinceau(g)))]) }; })());

  /* ================= La partie à l'écran ================= */
  // La caméra suit le coureur de trois quarts arrière, au ras du sol. Un point de l'espace : X le long de la course, Y la hauteur, z la profondeur (0 : le coureur ; + : vers le mur). Tout fuit vers la droite.
  // ANGLE s'ouvre avec l'allure pour garder toujours la même avance visible (AVANCE, en secondes) ; DIST : distance de l'objectif ; MUR : le mur du fond.
  const DIST = 300, MUR = 175, AVANCE = 1.56, HAUT = 40, TAILLE = .182;
  const SAUTE = "#FF8A2A", GLISSE = "#D79BFF", BOUGE = "#39D0F0";                      // une couleur par geste, partout la même : orange, bouton de droite (sauter) ; violet, bouton de gauche (glisser) ; bleu, le doigt qui file de côté
  const MOTS = { petit: "Carton écrasé", fut: "Bidon parti", haie: "Barrière fauchée", large: "Chariot lancé", flaque: "Ça glisse", trou: "Repêché !", bas: "Aïe, la tête", long: "Aïe, la tête", roule: "Percuté", chute: "Percuté", brasb: "Bras en bas !", brash: "Bras en haut !", mur: "Mauvaise file", charge: "Percuté", rail: "Lâché trop tôt", lache: "Fin du câble !", gouffre: "Repêché !", suit: "Semé !", double: "Trop près !", latte: "À contretemps", porte: "Porte manquée" };

  function jouer(el, opt) {
    const demo = opt.demo, haute = () => { const b = el.previousElementSibling, w = innerWidth - 12, h = innerHeight - (b && b.classList.contains("eg-jbar") ? b.offsetHeight : 56) - 14; return borne(Math.round(W * h / w), 600, 720); }, H = demo ? 600 : haute(), LX = demo ? 560 : W;   // un téléphone haut reçoit une image plus haute, sans bandes vides
    const s = demo ? demo.s : creer(opt.niveau, opt.graine || PharmacoSocle.graineNiveau("haies", opt.niveau || 0, TIRAGES[opt.niveau || 0]), opt.elan, (opt.memoire = opt.memoire || {}).haiesRetards = opt.memoire.haiesRetards || []), p = s.p, { cv, xDe, liberer, ctx: ctx0 } = demo ? { cv: { width: 1.2 * W, style: {}, setAttribute() {} } } : monter(el, H); let ctx = ctx0;   // demo : une carte de règles emprunte la scène, sans commandes ni toile à elle
    if (!demo && !opt.graine) s.attente = .9 + .5 * Math.random();                  // même parcours pour tous ; seul le signal du départ reste au hasard, pour qu'il se guette
    const media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = !demo && media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "Le sprint du couloir. Le préparateur court tout seul. Sauter : Espace, flèche haut ou toucher l'écran, tenir pour un grand saut, second appui en l'air pour un salto." + (p.glisse ? " Glisser : flèche bas, bouton de gauche ou doigt qui file vers le bas." : "") + (p.n > 2 ? " Changer de file ou guider la luge : flèches gauche et droite, ou doigt qui file de côté." : ""));
    let fiche = !!opt.fiche, ficheT = 0, clos = false, minuterie = 0, horl = 0, tFin = 0, dit = -1, ditE = -1, secousse = 0, eclat = -9, trainee = -9, montee = -9, eclatC = Y, gagne = 0, chaud = 0, ici = p.lieu;
    const grains = [], bulles = [], blocs = [], zoneVue = { z: null, p: 0 }, etat = { hip: 34, dos: .15, a: .3, pa: .3, b: -.3, pb: .3, tour: 0 }, pile = { a: 0, v: 0 }, logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp"; (p.lieux || [p.lieu]).forEach(cuire);

    /* ----- finesse de l'image : un appareil lent reçoit moins de points, jamais moins de jeu ----- */
    let palier = 0, pile33 = 0, base = [cv.width, cv.height], nbI = 0, duree = 0, avantI = 0; const FIN = [1, .8, .62, .5, .46], fin = () => { const f = Math.min(1, Math.max(FIN[palier] * (palier > 1 ? Math.min(1, Math.sqrt(1.15e6 / (base[0] * base[1]))) : 1), 330 / base[0])); cv.width = Math.round(base[0] * f); cv.height = Math.round(base[1] * f); ctx0.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); }, retaille = () => { base = [cv.width, cv.height]; if (palier) fin(); };
    // Un appareil bridé par lui-même à 30 images/s (économie d'énergie) les donne toutes à 33 ms pile : le dessin n'y est pour rien, on ne l'allège pas.
    const cadence = () => { const n = performance.now(), d = n - avantI; avantI = n; if (d > 250) return .1; if (horl < .6) return Math.min(d, 100) / 1000; nbI++; duree += d; if (d > 31 && d < 36) pile33++; if (nbI >= 10) { const m = duree / nbI; if (m > (palier > 2 ? 34 : 27) && pile33 < 9 && palier < FIN.length - 1) { palier = Math.min(palier > 2 ? 4 : 3, palier + (m > 45 ? 2 : 1)); fin(); } nbI = duree = pile33 = 0; } return Math.min(d, 100) / 1000; };

    /* ----- commandes : toucher n'importe où saute, le bouton de gauche ou un doigt qui file vers le bas fait glisser ----- */
    const luge = () => s.seq && s.seq.k === "luge", doigts = new Map(), depart = new Map(), clefs = { saut: false, glisse: false }; let jSaut = false, jGlisse = false; const BH = H > 640 ? 58 : 46;
    const maj = () => { let a = clefs.saut, b = clefs.glisse; doigts.forEach(k => { if (k === "saut") a = true; else if (k === "glisse") b = true; }); if (fiche || clos) { a = b = false; } if (a !== jSaut) { jSaut = a; sauter(s, a); } if (b !== jGlisse) { jGlisse = b; glisser(s, b); } };
    // Un nouvel appui pendant qu'un autre dure encore (deux pouces) relance quand même le geste.
    const encore = k => { if (fiche || clos) return; if (k === "saut" && jSaut) { sauter(s, false); jSaut = false; } if (k === "glisse" && jGlisse) { glisser(s, false); jGlisse = false; } };
    const partir = () => { if (fiche && ficheT > .6) { fiche = false; doigts.clear(); vib("tic"); return true; } return fiche; };
    const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (partir()) return; const bas = yDe(e) > H - BH - 74, gauche = xDe(e) < W / 2, k = luge() && !bas ? "guide" : s.mur ? (gauche ? "glisse" : "saut") : p.glisse && (e.button === 2 || gauche && bas) ? "glisse" : "saut"; if (k === "guide") { doigts.set(e.pointerId, k); depart.set(e.pointerId, [e.clientX, e.clientY, s.cible]); return; } encore(k); doigts.set(e.pointerId, k); depart.set(e.pointerId, [e.clientX, e.clientY, s.t]); maj(); };
    const file = e => { const d = depart.get(e.pointerId), g = doigts.get(e.pointerId); if (!d || fiche || clos) return; const dx = e.clientX - d[0], lat = Math.abs(dx) > 1.2 * Math.abs(e.clientY - d[1]);
      if (g === "guide") { guider(s, d[2] - dx / cv.getBoundingClientRect().width * W * .85); return; }
      if (s.seq && s.seq.nb && lat && Math.abs(dx) > 22 && (g === "file" || g === "saut" && s.t - d[2] < .5)) { doigts.set(e.pointerId, "file"); jSaut = false; doigts.forEach(k => { if (k === "saut") jSaut = true; }); decaler(s, Math.sign(dx)); depart.set(e.pointerId, [e.clientX, e.clientY, s.t]); return; }   // un doigt resté posé peut filer encore
      if (!p.glisse || doigts.get(e.pointerId) !== "saut" || s.t - d[2] > .4 || fiche || clos) return; const dy = e.clientY - d[1]; if (dy < 22 || dy < 1.2 * Math.abs(e.clientX - d[0])) return; doigts.set(e.pointerId, "glisse"); jSaut = false; doigts.forEach(k => { if (k === "saut") jSaut = true; }); jGlisse = true; rattraper(s); };
    const relache = e => { depart.delete(e.pointerId); if (doigts.delete(e.pointerId)) maj(); }, tout = () => { doigts.clear(); depart.clear(); clefs.saut = clefs.glisse = false; maj(); };
    const cle = e => { const k = e.key; return k === " " || k === "Spacebar" || k === "ArrowUp" ? "saut" : k === "ArrowDown" ? "glisse" : k === "ArrowLeft" ? "gauche" : k === "ArrowRight" ? "droite" : null; };
    const enfonce = e => { if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "") || e.ctrlKey || e.metaKey || e.altKey) return; let k = cle(e); if (!k && !(fiche && e.key === "Enter")) return; e.preventDefault(); if (e.repeat || partir() || !k) return; if (k === "gauche" || k === "droite") { if (clos) return; if (!s.mur && !luge()) { decaler(s, k === "gauche" ? -1 : 1); return; } k = k === "gauche" ? "glisse" : "saut"; } encore(k); clefs[k] = true; maj(); };
    const leve = e => { const k = cle(e); if (k) { clefs[k === "gauche" ? "glisse" : k === "droite" ? "saut" : k] = false; maj(); } }, cache = () => { if (document.hidden) tout(); }, non = e => { if (e.cancelable) e.preventDefault(); };
    const ECOUTES = [[cv, "pointerdown", appui], [window, "pointermove", file], [window, "pointerup", relache], [window, "pointercancel", relache], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", tout], [window, "resize", retaille], [document, "visibilitychange", cache], [cv, "touchstart", non, { passive: false }], [cv, "touchend", non, { passive: false }]];
    if (!demo) ECOUTES.forEach(([c, n, f, o]) => c.addEventListener(n, f, o)); const retirer = () => ECOUTES.forEach(([c, n, f, o]) => c.removeEventListener(n, f, o));

    /* ----- la caméra ----- */
    let sX = s.x, k0 = 1.4, OEIL = 118, HZ = 250, XJ = 92, sn = .7, cs = .71, vVif = p.v, vLent = p.v, leveC = 0;
    const kGrand = H * TAILLE / DEBOUT, yPied = H * (H > 640 ? .685 : .7), XJ0 = p.ch ? 110 : 102;
    function cadrer(dt) {
      if (calme) vVif = vLent = p.vref * 1.12; else if (s.arret <= 0) { const v = s.attente > 0 ? p.v : s.v / (s.tre > 0 ? .5 : 1), va = s.sol || s.haut ? v : vVif; vVif += (va - vVif) * Math.min(1, dt * 5); vLent += (va - vLent) * Math.min(1, dt * 1.1); } leveC += ((s.haut ? 1 : 0) - leveC) * Math.min(1, dt * 5);
      const o = borne((vVif - 250) / 320, 0, 1), d = AVANCE * Math.max(vVif, vLent) + 70; k0 = kGrand * (1 - .1 * o); OEIL = 122 - 12 * o; XJ = XJ0 - (calme ? 0 : borne((vVif - vLent) * .22, -10, 16)) + .6 * s.z * sn * k0; HZ = yPied + 44 * leveC - OEIL * k0;
      let a = .35, b = 1; const but = W - 10 - XJ; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (k0 * d * Math.cos(m) / (1 + d * Math.sin(m) / DIST) > but) a = m; else b = m; } sn = Math.sin(b); cs = Math.cos(b);
    }
    const Q = (X, z) => Math.max(.2, 1 + ((X - sX) * sn + z * cs) / DIST), K = (X, z) => k0 / Q(X, z), pt = (X, Y, z) => { const k = k0 / Q(X, z); return [XJ + ((X - sX) * cs - z * sn) * k, HZ + (OEIL - Y) * k]; };
    const XS = (x, z) => { const a = x - XJ; return sX + (a * (1 + z * cs / DIST) + k0 * z * sn) / Math.max(.02, k0 * cs - a * sn / DIST); };            // quel point de la ligne de profondeur z tombe à l'abscisse x de l'écran
    const yL = (x, Y, z) => HZ + (OEIL - Y) * K(XS(x, z), z);                             // hauteur à l'écran d'une ligne filante

    /* ----- formes ----- */
    const degr = (x0, y0, x1, y1, L) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => g.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return g; };
    const poly = (L, c, t, e) => { ctx.beginPath(); for (const q of L) ctx.lineTo(q[0], q[1]); ctx.closePath(); if (c) { ctx.fillStyle = c; ctx.fill(); } if (t) { ctx.strokeStyle = t; ctx.lineWidth = e || 1.4; ctx.lineJoin = "round"; ctx.stroke(); } };
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }, rond = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 6.3); ctx.fill(); };
    const bord = (x, y, w, h, r, c, t, e) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (c) { ctx.fillStyle = c; ctx.fill(); } if (t) { ctx.strokeStyle = t; ctx.lineWidth = e || 1.4; ctx.stroke(); } };
    const lueur = (x, y, r, c, a, ry) => { if (a <= .01 || palier > 2 || x + r < 0 || x - r > LX) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(halo(c), x - r, y - (ry || r), 2 * r, 2 * (ry || r)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; };
    const dalle = (X0, X1, z0, z1, c, t, e, Y0) => poly([pt(X0, Y0 || 0, z0), pt(X1, Y0 || 0, z0), pt(X1, Y0 || 0, z1), pt(X0, Y0 || 0, z1)], c, t, e);            // un rectangle posé à plat
    // Un pavé : le flanc tourné vers le coureur dans la lumière, la face proche dans l'ombre, le dessus (ou le dessous) selon la hauteur de l'œil.
    function pave(X0, X1, Y0, Y1, z0, z1, c, sans) {
      const e = Math.max(.7, 1.15 * K(X0, z0)), t = sans ? null : ENC, a = pt(X0, Y0, z0), b = pt(X1, Y0, z0), d = pt(X1, Y1, z0), f = pt(X0, Y1, z0), g = pt(X0, Y0, z1), h = pt(X0, Y1, z1); if (b[0] < -60 || g[0] > LX + 40) return;
      if (Y1 < OEIL) poly([f, d, pt(X1, Y1, z1), h], teinte(c, .42), t, e); else if (Y0 > OEIL) poly([a, b, pt(X1, Y0, z1), g], teinte(c, -.5), t, e);
      if (g[0] < a[0]) poly([g, a, f, h], teinte(c, .1), t, e); poly([a, b, d, f], teinte(c, -.24), t, e);
    }
    // Dessiner à plat sur le flanc (face au coureur, de z1 à z0), sur la face proche ou au sol : f reçoit une toile locale en unités du jeu.
    const local = (o, u, v, f) => { ctx.save(); ctx.transform(u[0], u[1], v[0], v[1], o[0], o[1]); f(ctx); ctx.restore(); };
    const surFlanc = (X, Y1, z1, z0, f) => { const a = pt(X, Y1, z1), b = pt(X, Y1, z0), w = z1 - z0; local(a, [(b[0] - a[0]) / w, (b[1] - a[1]) / w], [0, K(X, (z0 + z1) / 2)], f); };
    const surFace = (X0, X1, Y1, z, f) => { const a = pt(X0, Y1, z), b = pt(X1, Y1, z), w = X1 - X0; local(a, [(b[0] - a[0]) / w, (b[1] - a[1]) / w], [0, K((X0 + X1) / 2, z)], f); };
    const auSol = (X, z, f) => { const a = pt(X, 0, z), b = pt(X + 10, 0, z), d = pt(X, 0, z - 10); local(a, [(b[0] - a[0]) / 10, (b[1] - a[1]) / 10], [(d[0] - a[0]) / 10, (d[1] - a[1]) / 10], f); };
    const ombre = (X, w, z, a) => { const L = LIEUX[ici], k = K(X, z), q = pt(X, 0, z); ctx.fillStyle = "rgba(12,3,40," + L.ombre * 1.3 * (a === undefined ? 1 : a) + ")"; ctx.beginPath(); ctx.ellipse(q[0] + 3 * k, q[1] + 2, w / 2 * k, w * .2 * k, -.12, 0, 6.3); ctx.fill(); };
    const autourDe = (pas, dec, de, a, f) => { for (let i = Math.ceil((sX + a - dec) / pas); i * pas + dec > sX + de; i--) f(i * pas + dec, i); };                         // du plus loin au plus proche

    /* ----- le fond : ciel ou plafond, murs, sol ----- */
    const lieuA = X => p.lieux ? p.lieux[borne(Math.floor(X / p.long * p.lieux.length), 0, p.lieux.length - 1)] : p.lieu;
    const UNE = [[TH, 0]], DEUX = [[TH, 175], [175, 0]];
    function murs(l, z) {
      const T = cuire(l), r = cv.width / W, st = Math.ceil((demo ? 18 : palier > 3 ? 4 : palier > 1 ? 10 : 7) * r) / r, n = T.pans.length, fixe = calme ? sX - 1000 : 0; bz = ctx.getTransform(); const plat = palier > 3; let X0 = XS(0, z); ctx.save(); if (plat) ctx.imageSmoothingEnabled = false;       // dernier recours : colonnes fines et droites, sans lissage
      for (let x = 0; x < LX; x += st) {                                            // chaque colonne est inclinée selon la fuite à mi-hauteur : pas de marches d'escalier
        const X1 = XS(x + st, z), Xm = (X0 + X1) / 2, k = K(Xm, z), i = Math.floor((Xm - fixe) / TW), j = ((i * (n === 4 ? 1 : n > 4 ? 2 : 1) % n) + n) % n, t = (k * r < 1.1 ? T.loin : T.pans)[j], e = t.width / TW, u = borne((X0 - fixe - i * TW) * e, 0, t.width - 1), w = Math.max(.5, Math.min(t.width - u, (X1 - X0) * e)), dk = (K(X1, z) - K(X0, z)) / st;
        for (const [Ya, Yb] of plat ? UNE : DEUX) { const pente = plat ? 0 : (OEIL - (Ya + Yb) / 2) * dk; let y = HZ + (OEIL - Ya) * k, h = (Ya - Yb) * k, v = (TH - Ya) / TH * t.height, hv = (Ya - Yb) / TH * t.height; if (y + h < HAUT - 14) continue; if (y < HAUT - 14) { const c = (HAUT - 14 - y) / h; v += c * hv; hv *= 1 - c; h -= HAUT - 14 - y; y = HAUT - 14; } ctx.setTransform(bz.a, bz.b + pente * bz.d, 0, bz.d, bz.e, bz.f - pente * (x + st / 2) * bz.d); ctx.drawImage(t, u, v, w, hv, x, y, st, h); } X0 = X1;
      } ctx.restore();
      if (!LIEUX[l].ciel) for (const [Y0, Y1, c] of [[322, TH + 3, LIEUX[l].voute], [-2, 7, teinte(LIEUX[l].voute, -.35)]]) poly([[0, yL(0, Y0, z)], [LX, yL(LX, Y0, z)], [LX, yL(LX, Y1, z)], [0, yL(0, Y1, z)]], c);
    }
    function decor(l) {
      ici = l; const L = LIEUX[l], T = cuire(l), z1 = L.ciel ? 1500 : MUR;
      if (L.ciel) {
        ctx.drawImage(T.ciel, 0, HZ - 340, W, 420); if (LX > W) ctx.drawImage(T.ciel, 0, 0, 20, 504, W - 1, HZ - 340, LX - W + 1, 420); for (const [v, b] of T.bandes) { const d = calme ? 0 : ((sX * v) % 720 + 720) % 720, y = HZ - 196; ctx.drawImage(b, -d, y, 720, 420); if (720 - d < LX) ctx.drawImage(b, 720 - d, y, 720, 420); }
      } else {
        rect(0, 0, LX, HZ, degr(0, HAUT, 0, HZ, L.plafond)); ctx.strokeStyle = L.joint; ctx.lineWidth = 1.2; ctx.beginPath(); autourDe(150, 0, -120, 1500, X => { const a = pt(X, TH, MUR), b = pt(X, TH, -160); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }); ctx.stroke();
      }
      if (l === "heli") helico(); const g = degr(0, HZ, 0, H, [L.sol[0], L.sol[1], teinte(L.sol[1], -.12)]), zp = PROF[l];
      if (l === "toit" || l === "heli") { rect(0, HZ + 30, LX, H - HZ, l === "toit" ? "#0D0A2E" : "#0A101A"); poly([[0, yL(0, 0, MUR)], [LX, yL(LX, 0, MUR)], [LX, H + 40], [0, H + 40]], g); murs(l, MUR); }
      else { poly([[0, yL(0, 0, z1)], [LX, yL(LX, 0, z1)], [LX, H + 40], [0, H + 40]], g); murs(l, zp || MUR); }
      joints(L, zp || MUR); lumieres(l, L);
    }
    // En mouvement réduit, le lieu reste immobile : seuls la piste et ses obstacles avancent.
    function joints(L, z1) {
      if (calme) return;
      ctx.strokeStyle = L.joint; ctx.lineWidth = 1.5; ctx.beginPath(); autourDe(100, 0, -130, 1500, X => { const a = pt(X, 0, z1), b = pt(X, 0, -190); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }); for (const z of [118, -108, -170]) { ctx.moveTo(0, yL(0, 0, z)); ctx.lineTo(LX, yL(LX, 0, z)); } ctx.stroke();
    }
    // Néons, lampes et leurs reflets au sol : ils défilent en cadence, un tous les 260.
    function lumieres(l, L) {
      if (calme) return; const c = { couloir: "#FFFFFF", reserve: "#FFD28A", froid: "#CFF2FF", sous: "#FF9A3A", tri: "#DFFFF0" }[l]; if (!c) return;
      autourDe(260, 0, -60, 1700, X => { const a = pt(X, 324, 30), k = K(X, 0); if (l === "reserve" || l === "sous") { const q = pt(X, 268, 20); ctx.strokeStyle = "#120A1C"; ctx.lineWidth = 1.6 * k; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], a[1]); ctx.stroke(); poly([[q[0] - 20 * k, q[1] + 12 * k], [q[0] - 7 * k, q[1] - 10 * k], [q[0] + 7 * k, q[1] - 10 * k], [q[0] + 20 * k, q[1] + 12 * k]], l === "sous" ? "#5A3A2A" : "#3C6E70"); lueur(q[0], q[1] + 14 * k, 46 * k, c, .85); } else { dalle(X, X + 120, -26, 26, c, "rgba(24,4,70,.35)", 1, 324); lueur((a[0] + pt(X + 120, 324, 0)[0]) / 2, a[1], 70 * k, c, .3, 30 * k); }
        const q = pt(X + 60, 0, -20); lueur(q[0], q[1], 110 * k, c, l === "couloir" ? .3 : .26, 22 * k); });
    }
    function helico() {
      const hx = 250 + (calme ? 0 : 26 * Math.sin(horl * .5)), hy = HZ - 176 + (calme ? 0 : 7 * Math.sin(horl * 1.3)), cible = 210 + (calme ? 0 : 80 * Math.sin(horl * .6)); ctx.globalCompositeOperation = "lighter"; poly([[hx - 5, hy + 20], [hx + 5, hy + 20], [cible + 70, HZ + 130], [cible - 70, HZ + 130]], degr(0, hy, 0, HZ + 130, ["rgba(214,240,255,.45)", "rgba(214,240,255,.04)"])); ctx.globalCompositeOperation = "source-over";
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-.06); ctx.fillStyle = "#C23B2A"; ctx.beginPath(); ctx.ellipse(0, 0, 40, 18, 0, 0, 6.3); ctx.fill(); poly([[28, -8], [92, -12], [94, -4], [26, 8]], "#A93020"); poly([[86, -12], [98, -28], [102, -26], [96, -4]], "#C23B2A"); ctx.fillStyle = "#A8D0E8"; ctx.beginPath(); ctx.ellipse(-20, -3, 19, 12, .1, 0, 6.3); ctx.fill(); rect(8, -7, 5, 15, C); rect(3, -2, 15, 5, C); ctx.strokeStyle = "#0C1420"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-26, 26); ctx.lineTo(24, 26); ctx.moveTo(-12, 16); ctx.lineTo(-14, 26); ctx.moveTo(12, 16); ctx.lineTo(14, 26); ctx.moveTo(0, -18); ctx.lineTo(0, -25); ctx.stroke(); ctx.fillStyle = "rgba(200,225,240,.3)"; ctx.beginPath(); ctx.ellipse(0, -26, 78, 4.5, 0, 0, 6.3); ctx.fill(); ctx.restore(); lueur(hx, hy + 20, 22, "#E8F8FF", .9);
    }
    // Le bord de la course : poteaux et objets garés tout près du coureur, juste derrière lui ; ils filent vite sans jamais cacher la piste.
    function cotes() {
      if (calme) return;
      autourDe(410, 60, -190, 1500, (X, i) => {
        const l = lieuA(X), r = ((i % 3) + 3) % 3, z = 104; if (p.lieux && l !== ici) return; ombre(X + 20, 60, z, .8);
        if (l === "couloir") { if (r === 0) { for (const d of [4, 46]) pave(X + d, X + d + 4, 0, 62, z, z + 4, "#B8B0CC"); pave(X, X + 54, 60, 70, z - 4, z + 30, "#F2EDFB"); pave(X + 4, X + 26, 70, 88, z, z + 22, "#8FC7E8"); pave(X, X + 54, 20, 25, z - 4, z + 30, "#8E86B8"); } else if (r === 1) { pave(X, X + 20, 0, 250, z + 30, MUR - 6, "#8F82BE"); pave(X - 2, X + 22, 70, 82, z + 28, MUR - 6, O); } else { pave(X, X + 90, 26, 34, z, z + 34, "#7D6FB2"); for (const d of [2, 32, 62]) pave(X + d, X + d + 26, 34, 74, z + 28, z + 34, "#B9A6F0"); } }
        else if (l === "quai") { if (r < 2) { pave(X, X + 9, 0, 260, z + 10, z + 19, "#2A143E"); const q = pt(X + 4, 258, z - 20); pave(X, X + 9, 256, 264, z - 40, z + 19, "#2A143E"); lueur(q[0], q[1], 44 * K(X, z), "#FFE3A0", .8); } else { pave(X, X + 60, 0, 9, z, z + 40, "#8A6240"); pave(X + 4, X + 32, 9, 40, z + 4, z + 34, "#C98B4E"); pave(X + 32, X + 56, 9, 30, z + 4, z + 34, "#A8713C"); } }
        else if (l === "reserve") { if (r) { pave(X, X + 12, 0, 330, z + 30, z + 44, "#5C6FB0"); pave(X - 2, X + 14, 0, 34, z + 28, z + 46, Y); } else { pave(X, X + 60, 0, 8, z, z + 40, "#7A5230"); for (const [a, h] of [[2, 30], [30, 44]]) pave(X + a, X + a + 26, 8, 8 + h, z + 4, z + 34, a ? "#B58848" : "#A8713C"); } }
        else if (l === "froid") { if (r) { pave(X, X + 13, 0, 330, z + 30, z + 42, "#9CC6DC"); pave(X - 2, X + 15, 0, 10, z + 26, z + 46, "#F4FCFF"); } else { pave(X, X + 50, 0, 46, z, z + 36, "#5F88A4"); pave(X - 2, X + 52, 46, 54, z - 2, z + 38, "#F4FCFF"); } }
        else if (l === "toit") { if (r === 0) { pave(X, X + 40, 0, 34, z, z + 36, "#5C6A9C"); pave(X + 8, X + 32, 34, 44, z + 6, z + 28, "#3A3F70"); } else if (r === 1) { pave(X, X + 5, 0, 130, z + 20, z + 25, "#5E5CA0"); const q = pt(X + 2, 132, z + 20); rond(q[0], q[1], 4 * K(X, z), "#FF8080"); lueur(q[0], q[1], 20 * K(X, z), "#FF4A4A", .7); } else for (const d of [0, 24]) pave(X, X + 130, 10, 17, z + d, z + d + 7, "#7C86B8"); }
        else if (l === "sous") { if (r) { pave(X, X + 20, 0, 330, z + 36, z + 58, "#6A4A3E"); pave(X - 3, X + 23, 0, 30, z + 34, z + 60, "#3A2820"); } else { pave(X, X + 14, 0, 240, z + 30, z + 44, "#4F6E78"); pave(X - 4, X + 18, 86, 96, z + 26, z + 48, "#D8402B"); const q = pt(X + 7, 160, z + 28), u = calme ? .6 : .6 + .3 * Math.sin(horl * 2.6 + i); lueur(q[0], q[1], 60 * K(X, z), "#FF8A2A", u); } }
        else if (l === "tri") { if (r) { pave(X, X + 13, 0, 330, z + 30, z + 44, "#D8A83A"); pave(X - 3, X + 16, 0, 16, z + 27, z + 47, "#24364E"); } else for (let j = 0; j < 3; j++) pave(X, X + 44, j * 22, j * 22 + 20, z, z + 32, [G, "#7C6EB0", "#D8705C"][j]); }
        else if (l === "neige") { if (r === 0) { pave(X, X + 7, 0, 210, z + 20, z + 27, "#3A3870"); pave(X - 10, X + 17, 210, 236, z + 10, z + 37, "#FFE6A8"); pave(X - 13, X + 20, 236, 243, z + 7, z + 40, "#F4F7FF"); const q = pt(X + 3, 222, z + 20), k = K(X, z), b = pt(X, 0, 30); lueur(q[0], q[1], 90 * k, "#FFD88A", .6); lueur(b[0], b[1], 110 * k, "#FFD88A", .3, 24 * k); } else { const k = K(X, z + 20), q = pt(X, 0, z + 20); rect(q[0] - 5 * k, q[1] - 24 * k, 10 * k, 26 * k, "#4A3046"); for (let j = 0; j < 4; j++) { const y = q[1] - (20 + j * 38) * k, w = (62 - j * 13) * k; poly([[q[0] - w, y], [q[0] + w, y], [q[0], y - 66 * k]], j % 2 ? "#245A54" : "#2F6A62"); poly([[q[0] - w * .55, y - 28 * k], [q[0] + w * .2, y - 40 * k], [q[0], y - 66 * k]], "#EEF3FF"); } } }
        else { pave(X, X + 8, 0, 26, z + 20, z + 28, "#D8A83A"); const q = pt(X + 4, 28, z + 20), c = i % 2 ? "#FFD060" : "#60D0FF"; rond(q[0], q[1], 5 * K(X, z), c); lueur(q[0], q[1], 40 * K(X, z), c, .8); if (r === 0) { pave(X + 60, X + 110, 0, 30, z, z + 34, "#8C2F2F"); pave(X + 66, X + 100, 30, 38, z + 4, z + 28, "#E8E2D0"); } }
      });
    }
    // Les portiques : une poutre au-dessus de la course, que l'on traverse à chaque instant ; au premier plan, seulement des plots bas et des chiffres peints.
    function portiques() {
      if (calme) return;
      autourDe(820, 300, 10, 1900, X => { const l = lieuA(X), c = LIEUX[l].voute; if (LIEUX[l].ciel) { if (l === "neige") return; const a = pt(X, 262, 160), b = pt(X, 262, -190); ctx.strokeStyle = teinte(c, -.2); ctx.lineWidth = 3 * K(X, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 30 * K(X, 0), b[0], b[1]); ctx.stroke(); for (let j = 1; j < 6; j++) { const u = j / 6, q = pt(X, 262 - 60 * u * (1 - u), 160 - 350 * u), k = K(X, 160 - 350 * u); rond(q[0], q[1] + 4 * k, 5 * k, "#FFE6A8"); lueur(q[0], q[1] + 4 * k, 20 * k, "#FFD060", .7); } return; }
        pave(X, X + 22, 0, TH, 138, MUR, c); pave(X, X + 22, 262, TH, -210, 138, c); surFlanc(X, 292, 60, -60, g => { bordL(g, 10, 4, 100, 20, 4, "#120833"); const m = Math.round((p.long - X) / M / 10) * 10; texte(g, m > 0 && m < 190 ? "ARRIVÉE " + m + " M" : ["TOUT DROIT", "PLUS VITE", "PRÉPAREZ-VOUS"][Math.floor(tir(X) * 3)], 60, 14.5, 10.5, Y); }); });
    }
    const bordL = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    function marques() {
      const L = LIEUX[ici], t = L.clair ? "rgba(58,20,130,.34)" : "rgba(255,255,255,.3)"; autourDe(250, 0, -40, 900, (X, i) => { if (i < 1 || X > p.long) return; auSol(X, -84, g => texte(g, String(i * 10), 0, 16, 26, t)); });
      if (calme) return; autourDe(100, 0, -90, 1100, X => dalle(X, X + 52, -128, -118, L.clair ? "rgba(236,119,57,.75)" : "rgba(236,213,103,.6)"));                 // ligne pointillée du bord : elle file sous le regard
      autourDe(820, 300, -60, 1400, X => dalle(X + 30, X + 78, -260, 150, "rgba(12,3,40,.2)"));                                                     // l'ombre des portiques balaie le sol
    }

    /* ----- le sol de la course ----- */
    function couloirSol() {
      const L = LIEUX[ici], a = 58, b = -58, clair = L.clair, trait = clair ? "rgba(58,20,130,.7)" : "rgba(255,255,255,.75)"; poly([[0, yL(0, 0, a)], [LX, yL(LX, 0, a)], [LX, yL(LX, 0, b)], [0, yL(0, 0, b)]], clair ? "rgba(74,36,150,.15)" : "rgba(255,255,255,.12)"); ctx.lineCap = "butt";
      autourDe(50, 0, -90, 1200, (X, i) => { const g = i % 5 === 0; dalle(X, X + (g ? 6 : 4), g ? b : b + 30, g ? a : b, g ? (clair ? "rgba(58,20,130,.3)" : "rgba(255,255,255,.3)") : trait); if (!g) dalle(X, X + 4, a - 26, a, trait); });
      for (const z of [a, b]) poly([[0, yL(0, 0, z + 2)], [LX, yL(LX, 0, z + 2)], [LX, yL(LX, 0, z - 2)], [0, yL(0, 0, z - 2)]], trait);
    }
    // Files, tapis à lattes, piste de luge : ce qui se lit au sol avant d'y entrer.
    function solSeq() {
      for (const S of s.S) {
        const a = Math.max(S.x0, sX - 185), b = Math.min(S.x1, sX + 1500); if (a >= b) continue;
        if (S.nb) {
          const F = FILES[S.nb], e = S.nb === 2 ? 34 : 30, z0 = F[0] + e; dalle(a, b, -z0, z0, LIEUX[ici].clair ? "rgba(20,70,130,.3)" : "rgba(57,208,240,.16)"); for (let i = 0; i <= S.nb; i++) { const z = z0 - i * 2 * e, plein = !i || i === S.nb; if (plein) dalle(a, b, z - 2.5, z + 2.5, BOUGE); else for (let X = Math.ceil(a / 70) * 70; X < b - 40; X += 70) dalle(X, X + 40, z - 2, z + 2, "#FFFFFF"); }
          for (const o of S.L) if ((o.k === "mur" || o.k === "suit" && o.x - 1.1 * p.vref < s.x) && o.x > sX + 20 && o.x < sX + 1100) { const z = F[o.f], X = o.x - 120; for (const d of [0, 34, 68]) if (X + d > sX - 60) poly([pt(X + d, 0, z + 17), pt(X + d + 16, 0, z), pt(X + d, 0, z - 17), pt(X + d + 10, 0, z - 17), pt(X + d + 26, 0, z), pt(X + d + 10, 0, z + 17)], "#7BF0B8"); }   // la file libre, fléchée en vert
          for (const o of S.L) if (o.k === "charge" && o.file !== undefined && !o.vu) { const z = F[o.file], u = 1 - borne((o.x - s.x) / (1.35 * p.vref), 0, 1); dalle(sX - 180, sX + 620, z - 28, z + 28, "rgba(255,70,50," + (.3 + .35 * u) + ")"); for (let i = 0; i < 6; i++) { const X = sX - 120 + ((i * 120 + (calme ? 0 : horl * 420)) % 720); poly([pt(X, 0, z + 18), pt(X + 22, 0, z), pt(X, 0, z - 18), pt(X + 12, 0, z - 18), pt(X + 34, 0, z), pt(X + 12, 0, z + 18)], "rgba(255,236,220,.75)"); } }
        } else if (S.k === "cadence") {
          dalle(a, b, -66, 66, "#1C2838", "#0C1626"); for (let X = Math.ceil(a / 40) * 40 - (calme ? 0 : horl * 70 % 40); X < Math.min(b, sX + 900); X += 40) if (X > a) dalle(X, X + 3, -62, 62, "rgba(190,205,225,.28)"); for (const z of [70, -66]) dalle(a, b, z - 4, z, "#D8A83A");
          for (const o of S.L) if (o.x > sX - 150 && o.x < sX + 1300) { const c = o.fait ? "#52E09A" : o.touche ? "#6A5A6A" : SAUTE; dalle(o.x - 13, o.x + 13, -54, 54, c, ENC, 1.6); dalle(o.x - 4, o.x + 4, -40, 40, o.fait ? "#E8FFF2" : "#FFE6C8"); }
        } else if (S.k === "luge") {
          dalle(a, b, -100, 100, "rgba(236,244,255,.85)"); for (const z of [100, -100]) dalle(a, b, z - 5, z + 5, "#9CB6E8"); let px = S.x0, pz = 0; for (const o of S.L) { if (o.x > sX - 80 && px < sX + 1100) for (let i = 0; i < 5; i++) { const u0 = i / 5, u1 = u0 + .12, l = u => { const q = u * u * (3 - 2 * u); return [mel(px, o.x, u), mel(pz, o.z, q)]; }, A = l(u0), B = l(u1); if (A[0] < sX - 90) continue; poly([pt(A[0], 0, A[1] + 5), pt(B[0], 0, B[1] + 5), pt(B[0], 0, B[1] - 5), pt(A[0], 0, A[1] - 5)], BOUGE); } px = o.x; pz = o.z; }
        }
      }
    }
    // Les objets des séquences, rangés du plus loin au plus proche avec le reste. [abscisse, dessin, devant le coureur ?]
    function objetsSeq(file) {
      const fin = sX + 1500, c = LIEUX[ici].voute;
      for (const S of s.S) {
        if (S.x1 < sX - 1200 || S.x0 > fin + 900) continue;
        for (const o of S.L) {
          if (o.x > fin || o.x + o.w < sX - 160) continue; const X = o.x;
          if (o.k === "mur") FILES[S.nb].forEach((z, f) => { if (f === o.f) return; const passe = X < sX + 24 && z < s.z - 10; file.push([X - z * .01, () => { if (X + o.w < sX - 4) ctx.globalAlpha = .16; else if (passe) ctx.globalAlpha = .4; bloc(o, z); ctx.globalAlpha = 1; }, passe || X + o.w < sX - 4]); });
          else if (o.k === "porte") for (const e of [36, -36]) file.push([X + (e > 0 ? .5 : -.5), () => { const z = o.z + e, q = o.fait ? "#52E09A" : o.touche ? "#8A7A9A" : BOUGE; pave(X, X + 7, 0, 86, z - 3, z + 4, q); if (e > 0) { const u = calme ? 0 : 4 * Math.sin(horl * 6); poly([pt(X + 3, 86, z), pt(X + 3, 86, o.z - 33), pt(X + 3, 66 + u, o.z), ], q, ENC, 1.4); } }, X < sX - 4]);
          else if (o.k === "gauche" || o.k === "droite") { const g = o.k === "gauche", z = g ? 64 : -58, q = o.fait ? "#52E09A" : g ? GLISSE : SAUTE; file.push([X - 34, () => { if (!g && X - 60 < sX + 40) ctx.globalAlpha = .55; pave(X - 34, X + 40, g ? 10 : -40, g ? 150 : 34, z, z + (g ? 12 : -10) * (g ? 1 : 1), q); if (g) { const m = pt(X + 3, 84, z - 1), k = K(X, z); rond(m[0], m[1], 17 * k, N); poly([[m[0] + 7 * k, m[1] - 9 * k], [m[0] + 7 * k, m[1] + 9 * k], [m[0] - 10 * k, m[1]]], q); } else { const m = pt(X + 3, 8, z - 11), k = K(X, z); rond(m[0], m[1], 15 * k, N); poly([[m[0] - 6 * k, m[1] - 8 * k], [m[0] - 6 * k, m[1] + 8 * k], [m[0] + 9 * k, m[1]]], q); } ctx.globalAlpha = 1; }, !g && X - 40 < sX]); }
          else if (o.k === "rail") { const a = X - 30, b = X + o.w + 60, Yc = q => 146 - 30 * Math.sin(3.14 * borne((q - X) / o.w, 0, 1)); file.push([b, () => { pave(b, b + 8, 0, 162, 62, 70, "#D8A83A"); pave(b, b + 8, 154, 162, -6, 62, "#D8A83A"); }, sX > b]); file.push([Math.max(a, sX - 1), () => { if (a > sX - 120) { pave(a, a + 8, 0, 160, 62, 70, "#D8A83A"); pave(a, a + 8, 152, 160, -6, 62, "#D8A83A"); } ctx.strokeStyle = "#12033A"; for (const [q, w, x0, x1] of [["#12033A", 6, a, b], ["#E8EEF8", 3, a, b], [FEU[2], 7, X + o.w - 30 - .1 * p.vref, X + o.w - 30 + .1 * p.vref]]) { ctx.strokeStyle = q; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const u = mel(Math.max(x0, sX - 120), Math.max(x1, sX - 120), i / 14), m = pt(u, Yc(u) + 6, 0); i ? ctx.lineTo(m[0], m[1]) : ctx.moveTo(m[0], m[1]); } ctx.stroke(); } const h = s.rail && s.rail.o === o ? sX + 6 : o.ok ? X + o.w : X + 16, m = pt(h, Yc(h) + 4, 0), n = pt(h, s.rail && s.rail.o === o ? s.y + 80 : Yc(h) - 26, 0), k = K(h, 0); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(n[0], n[1]); ctx.stroke(); rond(m[0], m[1], 7 * k, "#12033A"); ctx.lineCap = "round"; for (const [q, w] of [["#12033A", 12], [SAUTE, 8]]) { ctx.strokeStyle = q; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(n[0] - 13 * k, n[1] + 3 * k); ctx.lineTo(n[0] + 13 * k, n[1] - 3 * k); ctx.stroke(); } if (!s.rail && !o.ok) lueur(n[0], n[1], 40 * k, "#FFB040", .6); }, false]); const L = X + o.w; if (L < fin) file.push([L + 90, () => { dalle(L + 10, L + 120, -50, 50, "rgba(82,224,154,.6)", "#E8FFF2", 2); }, false]); }
          else if (o.k === "charge" && o.file !== undefined) { const d = o.x - s.x, Xc = d > 0 ? sX - .9 * d : sX - 1.7 * d; if (Xc < sX + 1300) file.push([Xc - 40, () => chariotA(Xc, FILES[S.nb][o.file]), d > 0 && FILES[S.nb][o.file] < s.z || Xc < sX - 60]); }
        }
        if (S.k === "rival" && s.x > S.x0 - 2.2 * p.vref) { const v = p.vref, D = S.L[S.L.length - 1], u = borne((s.x - S.x0) / (1.1 * v), 0, 1), fin2 = borne((s.x - D.x + .55 * v) / (.6 * v), 0, 1), apres = Math.max(0, s.x - D.x - .05 * v) / v; let d = mel(1.9, .8, u) * v; if (fin2 > 0) d = D.touche ? mel(.8, .5, fin2) * v + 2 * apres * v : mel(.8, .02, fin2) * v - 1.1 * apres * v; const Xr = sX + d; let z = 0; for (const o of S.L) if (o.k === "suit") z = mel(z, FILES[3][o.f], borne((Xr - o.x + .32 * v) / (.2 * v), 0, 1)); if (Xr > sX - 200 && Xr < fin) file.push([Xr, () => coursier(Xr, z, S), Xr < sX - 6]); }
      }
    }
    // Un bloc plus haut que le coureur, cerclé de bleu : ni par-dessus, ni par-dessous.
    function bloc(o, z) {
      const e = o.sq.nb === 2 ? 30 : 26, u = o.touche ? doux(Math.min(1, (s.t - o.quand) / .4)) : 0, X = o.x + 30 * u, h = 98 - 20 * u, c = ici === "froid" ? "#9FD6F0" : ici === "neige" ? "#C4D4F4" : ici === "sous" ? "#7A5A4A" : ici === "tri" ? "#6F87A8" : "#6A64A8"; pave(X, X + o.w, 0, h, z - e, z + e, c); for (const [a, b] of [[6, 14], [h - 14, h - 6]]) pave(X - 2, X + o.w + 2, a, b, z - e - 1, z + e + 1, BOUGE);
      if (K(X, z) > .42) surFlanc(X - 2, h, z + e, z - e, g => { const n = o.sq.nb, f = FILES[n].indexOf(z), d = o.f > f ? 1 : -1; g.fillStyle = "#12033A"; g.beginPath(); g.arc(e, h / 2, 19, 0, 6.3); g.fill(); g.fillStyle = BOUGE; g.beginPath(); g.moveTo(e + 13 * d, h / 2); g.lineTo(e - 2 * d, h / 2 - 12); g.lineTo(e - 2 * d, h / 2 - 5); g.lineTo(e - 12 * d, h / 2 - 5); g.lineTo(e - 12 * d, h / 2 + 5); g.lineTo(e - 2 * d, h / 2 + 5); g.lineTo(e - 2 * d, h / 2 + 12); g.fill(); });
    }
    // Le coursier d'en face : même métier, tenue verte. Il tend le bras du côté où il va passer.
    function coursier(X, z, S) {
      const q = pt(X, 0, z), k = K(X, z), ph = X / 21; ctx.fillStyle = "rgba(12,3,40,.4)"; ctx.beginPath(); ctx.ellipse(q[0] + 4 * k, q[1] + 2, 25 * k, 8 * k, -.1, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#7BF0B8"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(q[0], q[1], 29 * k, 10 * k, -.1, 0, 6.3); ctx.stroke();
      const o = S.L.find(o => o.k === "suit" && X < o.x - .1 * p.vref && X > o.x - .75 * p.vref), cote = o ? Math.sign(z - FILES[3][o.f]) : 0; ctx.save(); ctx.translate(q[0], q[1] - (33 + (calme ? 0 : 2.5 * Math.abs(Math.cos(ph)))) * k); ctx.scale(k, k);
      const f = i => { const a = calme ? .4 - .8 * i : ph + i * Math.PI; return calme ? [a, .3] : [.95 * Math.sin(a) + .08, .2 + 1.5 * Math.max(0, Math.cos(a))]; }, A = f(0), B = f(1); membre(ctx, -1, 0, B[0], 17, B[1], 17, "#256B52", 7.5, "#E8E2F4"); membre(ctx, 1, 0, A[0], 17, A[1], 17, "#3E9B76", 7.8, C); ctx.rotate(.3);
      membre(ctx, 0, -20, cote > 0 ? 1.5 : -.7 * Math.sin(ph), 11, cote > 0 ? 0 : -1.2, 11, "#2C7A5C", 5.5); ctx.fillStyle = "#4FC08E"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-10, -27, 21, 34, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.fillRect(-6, -18, 13, 9); texte(ctx, "2", .5, -13, 9, N); ctx.fillStyle = "#F0C8A4"; ctx.beginPath(); ctx.arc(3, -35, 8.6, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ECD567"; ctx.beginPath(); ctx.ellipse(1, -38, 11, 8, -.12, 2.92, 6.5); ctx.closePath(); ctx.fill(); ctx.stroke(); membre(ctx, 0, -20, cote < 0 ? -1.5 : .7 * Math.sin(ph), 11, cote < 0 ? 0 : -1.2, 11, "#4FC08E", 6); ctx.restore();
      if (cote) { const m = pt(X, 112, z); rond(m[0], m[1], 12 * k + 3, N); const r = 9 * k + 1; poly([[m[0] - r * .6 * cote, m[1] - r * .8], [m[0] - r * .6 * cote, m[1] + r * .8], [m[0] + r * .9 * cote, m[1]]], BOUGE); }
    }
    function zones() {
      couloirSol(); solSeq(); marques(); annonce(); const loin = sX + 1500, pres = sX - 185;
      for (const z of s.Z) { const a = Math.max(z.x, pres), b = Math.min(z.x + z.w, loin); if (a >= b) continue;
        if (z.k === "glace") { dalle(a, b, -96, 96, "rgba(200,238,255,.6)", "rgba(255,255,255,.9)"); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.8; ctx.beginPath(); for (let X = Math.ceil(a / 70) * 70; X < b - 40; X += 70) { const d = tir(X) * 120 - 60, q = pt(X, 0, d), r = pt(X + 46, 0, d + 14); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); } ctx.stroke(); }
        else if (z.k === "tapis") { dalle(a, b, -70, 66, "#22303F", "#0C1626"); const d = calme ? 0 : horl * z.dv * 1.6 % 60, c = z.dv > 0 ? "rgba(123,240,184,.85)" : "rgba(255,150,90,.9)"; ctx.strokeStyle = c; for (let X = Math.ceil(a / 60) * 60 + d; X < Math.min(b - 26, sX + 900); X += 60) { if (X < a + 20) continue; const e = z.dv > 0 ? 16 : -16, q = pt(X - e, 0, 46), r = pt(X + e, 0, -2), t = pt(X - e, 0, -50); ctx.lineWidth = 4 * K(X, 0); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); } for (const q of [66, -70]) dalle(a, b, q - 4, q + 4, "#B9C6D8"); } }
      for (let i = s.L.length - 1; i >= Math.max(0, s.i - 3); i--) {
        const o = s.L[i], X1 = o.x + o.w; if (o.x > loin || X1 < pres || !o.sol) continue;
        if (o.k === "flaque") { const q = pt(o.x + o.w / 2, 0, 0), k = K(o.x + o.w / 2, 0), L = LIEUX[ici]; ctx.beginPath(); for (let j = 0; j <= 20; j++) { const a = j / 20 * 6.283, r = 1 + .1 * Math.sin(a * 3 + o.graine * 6), e = pt(o.x + o.w / 2 + Math.cos(a) * o.w * .54 * r, 0, Math.sin(a) * 50 * r); j ? ctx.lineTo(e[0], e[1]) : ctx.moveTo(e[0], e[1]); } ctx.fillStyle = degr(0, q[1] - 26 * k, 0, q[1] + 26 * k, L.ciel ? ["#FFB878", "#7FB4E8", "#E8F6FF"] : ["#4C8CC8", "#8ACBEF", "#EAF9FF"]); ctx.fill(); ctx.strokeStyle = "rgba(20,40,110,.75)"; ctx.lineWidth = 2 * k; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2.4 * k; ctx.beginPath(); ctx.ellipse(q[0] - 10 * k, q[1] - 3 * k, 24 * k, 5 * k, -.2, 3.4, 5.4); ctx.stroke(); }
        else { const zA = LIEUX[ici].ciel ? MUR : MUR - 4, zB = -200, pr = 190, L = LIEUX[ici], c = L.sol[0], T = [pt(o.x, 0, zA), pt(X1, 0, zA), pt(X1, 0, zB), pt(o.x, 0, zB)]; ctx.save(); poly(T, "#0B0826"); ctx.clip(); poly([pt(X1, 0, zA), pt(X1, 0, zB), pt(X1, -pr, zB), pt(X1, -pr, zA)], teinte(c, -.5)); poly([pt(o.x, 0, zA), pt(X1, 0, zA), pt(X1, -pr, zA), pt(o.x, -pr, zA)], teinte(c, -.72)); poly([pt(X1, -26, zA), pt(X1, -26, zB), pt(X1, -34, zB), pt(X1, -34, zA)], "rgba(0,0,0,.4)"); for (let j = 0; j < 6; j++) { const q = pt(o.x + o.w * tir(j + i * 3), -130 - 60 * tir(j), 80 - 150 * tir(j * 3 + i)); lueur(q[0], q[1], 14, j % 2 ? "#FFD060" : "#FF9A60", .6); } ctx.restore();
          for (const [X, e] of [[o.x, -9], [X1, 9]]) { dalle(Math.min(X, X + e), Math.max(X, X + e), zB, zA, "#F2C744"); for (let z = zB; z < zA; z += 40) dalle(Math.min(X, X + e), Math.max(X, X + e), z, z + 20, "#26123E"); } }
      }
    }
    // Où l'obstacle se pose, et quel geste il demande : barres pleines et flèche en l'air (sauter), tirets et flèche en bas (glisser).
    const famille = o => o.t === "file" || o.t === "guide" ? 2 : o.bas || o.t === "gauche" ? 1 : 0, FAM = [SAUTE, GLISSE, BOUGE];
    function trace(o) {
      if (o.touche || o.t || o.long) return; const f = famille(o), c = FAM[f], a = o.x - 14, b = o.x + o.w + 10, k = K(o.x, 0); if (!o.sol) dalle(o.x - 2, b + 8, -44, 46, "rgba(12,3,40," + LIEUX[ici].ombre * (o.bas ? .8 : 1.3) + ")");
      if (f === 1) { for (let z = -56; z < 56; z += 28) dalle(a - 6, a + 4, z, z + 16, c); } else if (!o.sol || o.k === "flaque") dalle(a - 6, a + 4, -56, 56, c, "rgba(18,3,58,.7)", 1);
      if (K(o.x, 0) < .45) return; const q = d => pt(a - 26 + d[0], 0, d[1]); ctx.lineWidth = 5 * k; ctx.strokeStyle = c; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); const F = f === 1 ? [[0, 22], [16, 0], [0, -22]] : f === 0 ? [[12, 22], [-4, 0], [12, -22]] : [[10, 20], [-4, 0], [10, -20]]; const E = f === 2 ? [0, -16] : [0]; for (const d of E) F.forEach(([X, z], j) => { const r = q([X + d, z]); j ? ctx.lineTo(r[0], r[1]) : ctx.moveTo(r[0], r[1]); }); ctx.stroke();
    }
    // Une demi-seconde avant le bon instant, un cadre se resserre au sol sur le point d'appel.
    function repere() {
      if (s.attente > 0 || clos || s.arret > 0 || !s.sol || s.glisse) return; let c = conseil(s, true); if (c && (c.o.t || s.seq)) c = null; const t = tremplin(s); let coul = c && FAM[famille(c.o)]; if (t && (!c || t.dans < c.dans)) { c = t; coul = Y; } if (!c || c.dans > .5 || c.dans < -.06) return;
      const Yr = s.haut ? RH.haut + 1 : 0, u = borne(c.dans / .5, 0, 1), X = s.x + s.v * c.dans, a = 16 + 74 * u, b = 34 + 22 * u; for (const [col, e] of [["rgba(18,3,58,.8)", 6], [coul, 3]]) { ctx.strokeStyle = col; ctx.lineWidth = e; ctx.lineCap = "round"; ctx.beginPath(); for (const d of [-1, 1]) for (const z of [-1, 1]) { const q = pt(X + d * a, Yr, z * (b - 14)), r = pt(X + d * a, Yr, z * b), t = pt(X + d * (a - 14), Yr, z * b); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(t[0], t[1]); } ctx.stroke(); }
    }

    /* ----- les obstacles : dessinés un peu plus grands que ce qui touche, contour net, et chacun réagit au choc ----- */
    const roue = (X, z, r) => { const k = K(X, z), q = pt(X, r, z); rond(q[0], q[1], r * k, "#160A2C"); rond(q[0], q[1], r * k * .45, "#D8D0E8"); };
    const doux = u => 1 - (1 - u) * (1 - u);
    function carton(X, w, h, z0, z1, c, Y0) {
      pave(X, X + w, Y0, Y0 + h, z0, z1, c); if (K(X, 0) < .5) return; const l = z1 - z0; surFlanc(X, Y0 + h, z1, z0, g => { g.fillStyle = "rgba(255,251,242,.85)"; g.fillRect(l * .42, 0, l * .16, h); g.fillStyle = N; g.beginPath(); g.moveTo(l * .2, h * .3); g.lineTo(l * .3, h * .55); g.lineTo(l * .1, h * .55); g.fill(); g.fillRect(l * .17, h * .55, l * .06, h * .2); g.fillStyle = C; g.fillRect(l * .66, h * .5, l * .26, h * .34); g.fillStyle = R; g.fillRect(l * .7, h * .58, l * .18, h * .08); }); const a = pt(X, Y0 + h, z0 + l * .42), b = pt(X + w, Y0 + h, z0 + l * .42), d = pt(X + w, Y0 + h, z0 + l * .58), e = pt(X, Y0 + h, z0 + l * .58); poly([a, b, d, e], "rgba(255,251,242,.9)");
    }
    function objet(o) {
      const w = o.w, dt = o.touche ? s.t - o.quand : 0, u = o.touche ? Math.min(1, dt / .45) : 0, e = doux(u), Yb = o.y0 || 0; let X = o.x; if (o.sol || o.t) return; const kk = K(X, 0);
      if (o.k === "petit" || o.k === "chute") {
        const froid = ici === "froid" || ici === "neige", c = froid && o.k === "chute" ? "#7FD0F0" : "#F2A03C"; let h = Yb; if (o.k === "chute") { const q = o.tb === undefined ? 0 : Math.min(1, (s.t - o.tb) / .42); h = 260 * (1 - q * q); ctx.strokeStyle = SAUTE; ctx.lineWidth = 2.4 * kk; const a = pt(X + w / 2, 0, 0), r = (20 + 40 * (1 - q)) * kk; if (h > 2) { ctx.beginPath(); ctx.ellipse(a[0], a[1], r, r * .4, -.15, 0, 6.3); ctx.stroke(); } }
        if (froid && o.k === "chute" && !o.touche) { const q = pt(X + w / 2, h, 0); if (h > 1) poly([[q[0] - 15 * kk, q[1] - 66 * kk], [q[0] + 15 * kk, q[1] - 66 * kk], [q[0], q[1]]], degr(q[0] - 14, 0, q[0] + 14, 0, ["#F4FCFF", "#7FD0F0", "#2F8CC8"]), "#0C3A6A", 1.8 * kk); else for (const [d, hh, l] of [[-15, 26, 11], [15, 24, 11], [0, 35, 15]]) poly([[q[0] + (d - l) * kk, q[1] + 3 * kk], [q[0] + (d + l) * kk, q[1] + 3 * kk], [q[0] + (d + l * .4) * kk, q[1] - hh * kk], [q[0] + (d - l * .3) * kk, q[1] - (hh - 6) * kk]], degr(q[0] + (d - l) * kk, 0, q[0] + (d + l) * kk, 0, ["#F4FCFF", "#7FD0F0", "#2F8CC8"]), "#0C3A6A", 1.6 * kk); return; }
        const H1 = (o.h + 6) * (1 - .68 * e), W1 = (w + 8) * (1 + .3 * e); X += 46 * e; carton(X - 4, W1, H1, -36 - 6 * e, 32 + 6 * e, c, h); if (o.touche) { const q = pt(X + W1 / 2, H1, -10); poly([[q[0] - 16 * kk, q[1] - 4 * kk], [q[0], q[1] - 16 * kk * u], [q[0] + 18 * kk, q[1]]], teinte(c, .3), ENC, 1); }
      } else if (o.k === "fut") {
        const c = "#2F9BE8"; if (o.touche) { const d = Math.min(1, dt / 1.1), Xr = X + 300 * doux(d), z = -30 * d, r = 17, q = pt(Xr, r, z - 18), q2 = pt(Xr, r, z + 26), k = K(Xr, z); ctx.lineCap = "round"; ctx.strokeStyle = N; ctx.lineWidth = 2 * r * k + 3; ctx.beginPath(); ctx.moveTo(q2[0], q2[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 2 * r * k; ctx.stroke(); rond(q[0], q[1], r * k, teinte(c, .45)); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.beginPath(); const a = dt * 14 * (1 - d * .7); ctx.moveTo(q[0] - Math.cos(a) * r * k * .8, q[1] - Math.sin(a) * r * k * .8); ctx.lineTo(q[0] + Math.cos(a) * r * k * .8, q[1] + Math.sin(a) * r * k * .8); ctx.stroke(); return; }
        for (const z of [18, -20]) { const q = pt(X + w / 2, 0, z), k = K(X, z), r = 17 * k, y = q[1], t = y - (o.h + 6) * k, x = q[0]; ctx.beginPath(); ctx.moveTo(x - r, t); ctx.lineTo(x - r, y); ctx.ellipse(x, y, r, r * .4, 0, 3.14, 0, true); ctx.lineTo(x + r, t); ctx.closePath(); ctx.fillStyle = degr(x - r, 0, x + r, 0, [teinte(c, .1), teinte(c, .5), c, teinte(c, -.5)]); ctx.fill(); ctx.strokeStyle = ENC; ctx.lineWidth = 1.5 * k; ctx.stroke(); rect(x - r, t + (y - t) * .42, 2 * r, (y - t) * .3, SAUTE); poly([[x, t + (y - t) * .44], [x + 6 * k, t + (y - t) * .7], [x - 6 * k, t + (y - t) * .7]], N); ctx.fillStyle = teinte(c, .55); ctx.beginPath(); ctx.ellipse(x, t, r, r * .4, 0, 0, 6.3); ctx.fill(); ctx.stroke(); rond(x + r * .3, t, r * .2, N); }
      } else if (o.k === "haie") {                                                       // la barrière de chantier : deux montants, une lisse rayée en travers de la piste
        const a = 1.35 * e, h = o.h + 5, Yh = q => q * Math.cos(a), Xh = q => X + 6 + q * Math.sin(a); for (const z of [50, -58]) { pave(X - 8, X + 24, 0, 5, z, z + 8, "#5E5A80"); if (!o.touche) pave(X + 2, X + 11, 5, h, z, z + 8, "#C8C0DC"); }
        for (const [q0, q1] of [[h - 17, h + 1], [h - 34, h - 24]]) { poly([pt(Xh(q0), Yh(q0), 60), pt(Xh(q0), Yh(q0), -60), pt(Xh(q1), Yh(q1), -60), pt(Xh(q1), Yh(q1), 60)], C, ENC, 1.6 * kk); if (q0 === h - 17) for (let z = 60; z > -50; z -= 34) poly([pt(Xh(q0), Yh(q0), z), pt(Xh(q0), Yh(q0), z - 17), pt(Xh(q1), Yh(q1), z - 24), pt(Xh(q1), Yh(q1), z - 7)], R); } if (!o.touche) for (const z of [54, -54]) { const q = pt(X + 6, h + 5, z); rond(q[0], q[1], 4.5 * kk, "#FFC860"); lueur(q[0], q[1], 16 * kk, "#FFB040", .8); }
      } else if (o.k === "large") {                                                      // le chariot à bacs
        X += o.touche ? 330 * doux(Math.min(1, dt / 1.2)) : 0; roue(X + 10, 24, 6); roue(X + w - 8, 24, 6); pave(X - 2, X + w + 4, 9, 15, -36, 30, "#8E86B8"); if (!o.touche) { pave(X + 30, X + w, 15, 40, -30, 24, "#2EB87E"); pave(X + 2, X + 28, 15, 28, -30, 24, "#F08AC8"); pave(X + 4, X + 26, 28, 41, -26, 20, SAUTE); } else pave(X + 30, X + w, 15, 24, -30, 24, "#2EB87E"); for (const z of [28, -34]) pave(X - 8, X - 4, 15, 52, z, z + 4, "#C8C0DC"); pave(X - 8, X - 4, 50, 55, -34, 32, "#C8C0DC"); roue(X + 10, -36, 6); roue(X + w - 8, -36, 6);
      } else if (o.k === "roule") {
        if (o.touche) return; const q = pt(X + w / 2, 18, 0), x = q[0], y = q[1], r = 20 * kk, neige = ici === "neige", c = neige ? "#CFE6FF" : "#C98B4E", g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, "#FFFFFF"); g.addColorStop(.5, c); g.addColorStop(1, neige ? "#3F70D0" : "#6E421E"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#0C2A6A"; ctx.lineWidth = 2 * kk; ctx.stroke(); ctx.save(); ctx.translate(x, y); ctx.rotate(-(o.roul || 0)); ctx.strokeStyle = neige ? "rgba(50,90,190,.7)" : "rgba(60,30,10,.8)"; ctx.lineWidth = 2.4 * kk; ctx.beginPath(); ctx.arc(0, 0, r * .62, .3, 1.6); ctx.moveTo(-r * .2, -r * .5); ctx.arc(0, 0, r * .55, 4.1, 5.1); ctx.stroke(); ctx.restore();
        if (!calme && o.roul) for (let j = 0; j < 3; j++) { const v = (horl * 3 + j / 3) % 1, a = pt(X + w + 6 + v * 40, 4 + 14 * v, 0); ctx.globalAlpha = .6 * (1 - v); rond(a[0], a[1], (4 + 5 * v) * kk, neige ? "#FFFFFF" : "#D8C0A0"); } ctx.globalAlpha = 1;
      } else if (o.bras) {                                                               // le bras de l'automate : il hésite, puis se fige en haut ou en bas
        const q = borne((1.62 - (o.x - s.x) / p.vref) / .22, 0, 1), but = o.bas ? 46 : 0, osc = 30 + (calme ? 0 : 26 * Math.sin(s.t * 5 + o.graine * 6)), Y0 = mel(osc, but, q) + (o.touche ? (o.bas ? 26 : 34) * e : 0), Y1 = Y0 + 32, c = q >= 1 ? (o.bas ? GLISSE : SAUTE) : "#A8B4C6"; pave(X + 8, X + 22, Y1, 330, -8, 8, "#8C9CB2"); pave(X - 2, X + w + 2, Y0, Y1, -56, 54, c); surFlanc(X - 2, Y1, 54, -56, g => { g.fillStyle = N; g.beginPath(); g.arc(55, 16, 12, 0, 6.3); g.fill(); g.fillStyle = Y; g.beginPath(); const d = q < 1 ? 0 : o.bas ? 1 : -1; if (d) { g.moveTo(47, 16 - 4 * d); g.lineTo(63, 16 - 4 * d); g.lineTo(55, 16 + 7 * d); } else g.arc(55, 16, 4, 0, 6.3); g.fill(); g.fillStyle = "rgba(18,3,58,.8)"; for (const x of [6, 22, 78, 94]) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 8, 32); g.lineTo(x + 14, 0); g.lineTo(x + 6, 0); g.fill(); } });
      } else {                                                                           // ce qui pend : à passer en glissant. L'habit dépend du lieu, la frange violette jamais.
        const b = o.bas, bal = o.touche && !calme ? Math.sin(dt * 16) * Math.exp(-dt * 3) * 12 : 0, c = ici === "sous" ? "#B0603C" : ici === "froid" ? "#5F9AC0" : ici === "toit" || ici === "heli" ? "#6F7EC0" : ici === "tri" ? "#D8A83A" : ici === "neige" ? "#5E6AB0" : "#5C6FB0"; for (const z of [54, -60]) for (const d of [0, w - 6]) pave(X + d, X + d + 6, 0, b + 40, z, z + 6, c); X += bal;
        if (ici === "sous" || ici === "toit" || ici === "heli") { for (const [y, r] of [[b + 14, 13], [b + 36, 9]]) pave(X, X + w, y - r + 2, y + r, -58, 58, c); if (!calme) { const q = pt(X + w * .4, b + 40, 10); for (let j = 0; j < 3; j++) { const v = (horl * .9 + j / 3) % 1; ctx.globalAlpha = .45 * (1 - v); ctx.drawImage(halo("#FFFFFF"), q[0] - (14 + 14 * v) * kk, q[1] - (20 + 60 * v) * kk, (28 + 28 * v) * kk, (28 + 24 * v) * kk); } ctx.globalAlpha = 1; } }
        else { pave(X, X + w, b, b + 10, -58, 58, c); const nb = Math.max(1, Math.round(w / 46)), pas = w / nb; for (let j = nb - 1; j >= 0; j--) for (const [z0, z1, i] of [[4, 50, 0], [-50, -4, 1]]) { const h = 22 + 16 * tir(j + i * 3 + o.graine * 90); pave(X + j * pas + 3, X + (j + 1) * pas - 3, b + 10, b + 10 + h, z0, z1, ici === "froid" ? "#BFE4F6" : ["#D9A25C", "#C98B4E", "#C8705C", "#7FA8D8"][Math.floor(tir(j * 3 + i + o.graine * 50) * 3.99)]); } }
        const D = 9; for (let j = 0; j < D; j++) { const z = 58 - j * 13, y1 = b + 9, y0 = b - 5 - (calme ? 0 : 1.5 * Math.sin(horl * 9 + j)); poly([pt(X - 1, y1, z), pt(X - 1, y1, z - 13), pt(X - 1, y0, z - 6.5)], j % 2 ? GLISSE : N); } const F = Math.floor(w / 13); if (kk > .5) for (let j = 0; j < F; j++) poly([pt(X + j * 13, b + 9, -59), pt(X + j * 13 + 13, b + 9, -59), pt(X + j * 13 + 6.5, b - 5, -59)], j % 2 ? N : GLISSE);
      }
    }
    function etiquette(o) {
      if (!o.aide || o.touche || o.fait || o.sq && o.sq !== s.seq && !o.long || o.x < s.x + (o.k === "lache" ? .5 : o.t ? .1 : .46) * s.v || o.x > s.x + (o.t ? 1.05 : 1.5) * s.v || o.t === "file" && (o.k === "charge" ? s.file !== o.file : s.file === o.f && o.k !== "double")) return;
      const q = pt(o.x, (o.t || o.long ? 96 : (o.bas || o.h) + 70), o.t === "file" || o.t === "guide" ? 0 : 0), t = o.bas ? "GLISSER" : { rail: "SAUTEZ ET TENEZ", lache: "LÂCHEZ AU VERT", latte: "TOUCHEZ", porte: "GUIDEZ", gauche: "GAUCHE", droite: "DROITE", mur: "FILEZ", charge: "QUITTEZ LA FILE", suit: "SUIVEZ-LE", double: "DOUBLEZ", gouffre: "SAUTEZ" }[o.k] || "TENIR", c = FAM[famille(o)]; ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(t).width + 26, x = Math.min(q[0], W - w / 2 - 6), y = q[1]; bord(x - w / 2, y - 11, w, 22, 11, N, c, 1.6); texte(ctx, t, x + 7, y + .5, 11, c); const d = o.bas ? 1 : -1, a = x - w / 2 + 12; if (famille(o) === 2 || o.k === "gauche" || o.k === "droite") { const g = o.t === "guide" ? Math.sign(s.z - o.z) : o.t === "file" ? geste(s, o).vers : o.k === "gauche" ? -1 : 1; poly([[a - 3 * g, y - 5], [a - 3 * g, y + 5], [a + 5 * g, y]], c); } else poly([[a - 4.5, y - 3 * d], [a + 4.5, y - 3 * d], [a, y + 4 * d]], c);
    }
    function flacon(f) {
      if (f.pris || f.x < s.x - 60) return; const q = pt(f.x, f.y + (calme ? 0 : 3 * Math.sin(horl * 3 + f.x)), 0), x = q[0], y = q[1], k = K(f.x, 0) * .95; if (x > LX + 20 || k < .3) return;
      if (f.k === "cafe" || f.k === "robe") { ctx.save(); ctx.translate(x, y); ctx.scale(k * 1.25, k * 1.25); lueur(0, 0, 34, f.k === "cafe" ? "#FFB060" : "#7BE0F0", .75); rond(0, 0, 16, N); rond(0, 0, 14, f.k === "cafe" ? "#FFE2B8" : "#D6F6FF"); if (f.k === "cafe") { bord(-6, -4, 10, 9, 2, "#7A4424"); ctx.strokeStyle = "#7A4424"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(5, 0, 3, -1.3, 1.3); ctx.moveTo(-3, -7); ctx.lineTo(-2, -9.5); ctx.moveTo(1, -7); ctx.lineTo(2, -9.5); ctx.stroke(); } else poly([[-4, -7], [4, -7], [9, -1], [5.5, 1.5], [5, 8], [-5, 8], [-5.5, 1.5], [-9, -1]], "#3C8EC0"); ctx.restore(); return; }
      const or = f.k === "or", r = (or ? 9 : 6) * k; lueur(x, y, (or ? 30 : 16) * k, or ? "#FFD84A" : "#8FE8FF", or ? .85 : .55); bord(x - r, y - r * .9, 2 * r, r * 2.3, 2.4, degr(x - r, 0, x + r, 0, or ? ["#FFF6C8", "#F0C22E", "#A87A10"] : ["#F4FFFF", "#7FD0EE", "#3A86B8"]), ENC, 1.2); rect(x - r * .5, y - r * 1.6, r, r * .75, or ? "#A87A10" : N); rect(x - r * .7, y - r * .1, r * 1.4, r * .85, C);
    }
    // Le tremplin et le passage haut : en bas, on passe dessous sans rien risquer.
    function rampe() {
      const P = s.H; if (!P || P.xt > sX + 1700 || P.xt + P.wt < sX - 90) return; const k = K(P.xt, 0), h = 26, coin = (X, z, u) => pt(X, h * u, z);
      poly([coin(P.xt, 44, 0), coin(P.xt + P.wt, 44, 1), coin(P.xt + P.wt, -44, 1), coin(P.xt, -44, 0)], Y, ENC, 1.6); poly([coin(P.xt, -44, 0), coin(P.xt + P.wt, -44, 1), pt(P.xt + P.wt, 0, -44)], "#B98A1E", ENC, 1.4);
      ctx.strokeStyle = N; ctx.lineWidth = 5 * k; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); for (const d of [8, 26]) [[d, 26], [d + 13, 0], [d, -26]].forEach(([X, z], j) => { const q = coin(P.xt + X, z, X / P.wt); j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke();
    }
    // Annoncé bien avant l'entrée : des chevrons jaunes au sol, puis un panneau. Rien n'oblige à monter ; dessous, la voie est libre.
    function annonce() {
      const P = s.H; if (!P || P.xt > sX + 1700 || P.xt < sX - 20) return; for (let i = 1; i < 5; i++) { const X = P.xt - i * 62; if (X > sX - 90) poly([pt(X, 0, 40), pt(X + 26, 0, 0), pt(X, 0, -40), pt(X + 14, 0, -40), pt(X + 40, 0, 0), pt(X + 14, 0, 40)], "rgba(236,213,103,.9)"); }
      const X = P.xt - 20; for (const z of [150, 66]) pave(X, X + 6, 0, 150, z - 5, z, "#5E5A80"); pave(X - 2, X + 6, 104, 166, 60, 156, N); surFlanc(X - 3, 166, 156, 60, g => { g.strokeStyle = Y; g.lineWidth = 3; g.strokeRect(3, 3, 90, 56); g.fillStyle = Y; g.beginPath(); g.moveTo(72, 30); g.lineTo(88, 30); g.lineTo(80, 12); g.fill(); texte(g, "EN HAUT", 38, 21, 15, Y); texte(g, "BONUS", 48, 45, 18, C); });
    }
    function passerelle(pres) {
      const P = s.H; if (!P || P.x0 > sX + 1700 || P.x1 < sX - 60) return; const a = Math.max(P.x0, sX - 70), b = P.x1, Y1 = P.h, c = LIEUX[ici].voute; if (a >= b) return;
      if (!pres) { for (let X = P.x1 - 8; X > a; X -= 190) pave(X, X + 7, 0, Y1 - 12, 46, 53, c); return; }
      pave(a, b, Y1 - 13, Y1, -50, 52, c); for (let X = Math.ceil(a / 30) * 30; X < b - 14; X += 30) dalle(X, X + 14, -50, -42, "#F2C744", null, 0, Y1 + .5); if (a === P.x0) for (let z = -50; z < 50; z += 25) poly([pt(a, Y1, z + 25), pt(a, Y1, z + 12), pt(a, Y1 - 13, z + 12), pt(a, Y1 - 13, z + 25)], "#F2C744");
      ctx.strokeStyle = teinte(c, .5); ctx.lineWidth = 2.4 * K(sX + 100, 50); ctx.beginPath(); for (const y of [22, 42]) { const q = pt(a, Y1 + y, 52), r = pt(b, Y1 + y, 52); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); } for (let X = Math.ceil(a / 80) * 80; X < b; X += 80) { const q = pt(X, Y1, 52), r = pt(X, Y1 + 42, 52); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); } ctx.stroke(); for (let X = P.x1 - 8; X > Math.max(a, sX + 20); X -= 190) pave(X, X + 7, 0, Y1 - 13, -50, -43, c);
    }
    // Une arche en travers de la course : la mi-parcours, puis la réception, que l'on voit venir de loin.
    function arche(X, mot, c, c2, large) { const k = K(X, 0); if (X > sX + 3000 || X < sX - 30) return; if (large) { const q = pt(X, 90, 0); lueur(q[0], q[1], 150 * k, "#FFE9A8", .4, 130 * k); } pave(X, X + 18, 0, 200, 74, 90, c); pave(X, X + 18, 166, 214, -90, 74, c2); surFlanc(X, 214, 74, -90, g => { bordL(g, 8, 8, 148, 32, 6, "#120833"); texte(g, mot, 82, 24.5, mot.length > 10 ? 19 : 23, Y); }); pave(X, X + 18, 0, 166, -90, -76, c); }
function damier() {
      const X = p.long; if (X > sX + 2200 || demo && !p.tapis) return; const a = Math.max(X - 700, sX - 185); if (a < X) dalle(a, X, -56, 56, "rgba(236,213,103,.42)"); for (let x = Math.ceil(a / 90) * 90; x < X - 20; x += 90) poly([pt(x, 0, 40), pt(x + 26, 0, 0), pt(x, 0, -40), pt(x + 12, 0, -40), pt(x + 38, 0, 0), pt(x + 12, 0, 40)], "rgba(255,251,242,.75)");      // le tapis d'arrivée : on le voit venir
      for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) dalle(X + i * 14, X + i * 14 + 14, -56 + j * 14, -42 + j * 14, (i + j) % 2 ? "#FFFBF2" : N);
    }
    // À la réception, deux collègues en charlotte lèvent les bras derrière le comptoir.
    function accueil() {
      const X = p.long + 400; if (X > sX + 1800) return; const saute = k => calme || !s.reussi ? 0 : 9 * Math.abs(Math.sin(horl * 7 + k)); for (const [d, z, c, c2, k] of [[70, 96, "#3E9B76", "#ECD567", 0], [22, 92, "#F4F0FB", "#B9A6F0", 1.3]]) { const q = pt(X + d, 34 + saute(k), z), e = K(X + d, z) * 1.25; ctx.strokeStyle = N; ctx.lineCap = "round"; for (const [col, w] of [[N, 9], [c, 6]]) { ctx.strokeStyle = col; ctx.lineWidth = w * e; ctx.beginPath(); ctx.moveTo(q[0] - 11 * e, q[1] - 26 * e); ctx.lineTo(q[0] - 19 * e, q[1] - 50 * e); ctx.moveTo(q[0] + 11 * e, q[1] - 26 * e); ctx.lineTo(q[0] + 19 * e, q[1] - 50 * e); ctx.stroke(); } bord(q[0] - 13 * e, q[1] - 32 * e, 26 * e, 44 * e, 9 * e, c, N, 2 * e); rond(q[0], q[1] - 42 * e, 11.5 * e, N); rond(q[0], q[1] - 42 * e, 10 * e, "#F0C8A4"); ctx.fillStyle = c2; ctx.strokeStyle = N; ctx.lineWidth = 1.8 * e; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 46 * e, 12 * e, 9 * e, 0, 3.1, 6.33); ctx.closePath(); ctx.fill(); ctx.stroke(); rect(q[0] - 7 * e, q[1] - 40 * e, 14 * e, 6 * e, "#8FC7E8"); }
      pave(X, X + 110, 0, 40, 62, 84, "#7C68BC"); pave(X - 4, X + 114, 40, 46, 58, 88, Y); surFace(X, X + 110, 36, 62, g => texte(g, "RÉCEPTION", 55, 16, 16, Y));
    }
    // La grande tournée : une cloison, une ouverture, et l'autre lieu déjà visible au travers.
    function sas(X, suite) {
      const c = "#6A56A8", O2 = [pt(X, 0, 84), pt(X, 210, 84), pt(X, 210, -190), pt(X, 0, -190)]; if (X > sX + 2600 || X < sX - 25) { if (X < sX) { decor(suite); } return; }
      poly([pt(X, 0, MUR), pt(X, 0, 84), pt(X, 210, 84), pt(X, 210, -230), pt(X, TH, -230), pt(X, TH, MUR)], c, ENC, 1.6); ctx.save(); ctx.beginPath(); O2.slice(0, 3).forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(LX + 200, O2[2][1]); ctx.lineTo(LX + 200, H + 80); ctx.lineTo(O2[3][0], O2[3][1] + 200); ctx.lineTo(O2[3][0], O2[3][1]); ctx.closePath(); ctx.clip(); decor(suite); ctx.restore(); poly([O2[0], O2[1], O2[2]].concat([pt(X, 222, -190), pt(X, 222, 96), pt(X, 0, 96)]), "#ECD567", ENC, 1.4); surFlanc(X, 280, 70, -50, g => { bordL(g, 20, 4, 80, 36, 6, "#120833"); texte(g, "SAS", 60, 23, 26, Y); });
    }
    function fond() {
      if (!p.lieux) return decor(p.lieu); const pas = p.long / p.lieux.length, i = Math.min(p.lieux.length - 1, Math.floor((sX + 25) / pas)); decor(p.lieux[i]); if (i + 1 < p.lieux.length) { sas((i + 1) * pas, p.lieux[i + 1]); ici = p.lieux[i]; }
    }

    /* ----- le coureur : un squelette dont les angles vont d'une pose à l'autre, dessiné à part, éclairé par le lieu, puis posé avec son ombre ----- */
    const TX = 134, TY = 150, toile = document.createElement("canvas"), tg = toile.getContext("2d"); let rT = 0, pair = true;
    function membre(g, x0, y0, a, l1, pli, l2, c, e, pied) {
      const kx = x0 + Math.sin(a) * l1, ky = y0 + Math.cos(a) * l1, fx = kx + Math.sin(a - pli) * l2, fy = ky + Math.cos(a - pli) * l2; g.lineCap = g.lineJoin = "round";
      for (const [q, w, d] of [[N, e + 3, 0], [c, e, 0], [teinte(c, .45), e * .3, -e * .22]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x0 + d, y0 + d); g.lineTo(kx + d, ky + d); g.lineTo(fx + d, fy + d); g.stroke(); }
      if (pied) { g.save(); g.translate(fx, fy); g.rotate(-(a - pli) * .65); g.strokeStyle = N; g.lineWidth = 1.8; g.fillStyle = pied; g.beginPath(); g.roundRect(-4.5, -3.5, 14, 7.5, [3, 5, 2, 3]); g.fill(); g.stroke(); g.fillStyle = O; g.fillRect(-3.5, 2, 12, 1.8); g.restore(); } return [fx, fy];
    }
    const vite = () => borne((vVif - 230) / 220, 0, 1);
    function poser(dt) {
      const e = etat, ph = s.x / 21, m = borne(s.vy / RH.saut, -1, 1), v = vite(); let q, k = 18;
      if (s.attente > 0) q = { hip: 25, dos: .62, a: .95, pa: 1.35, b: -.55, pb: .35 };
      else if (s.arret > 0) q = { hip: 40, dos: -.1, a: .5, pa: 1, b: -.2, pb: .9 };
      else if (s.tre > 0 && s.sol) { const u = s.tre / RH.trebuche, f = Math.sin(s.x / 13); q = { hip: 27 + 3 * (1 - u), dos: .42 + .4 * u, a: .85 + .35 * f, pa: 1 - .4 * f, b: -.75 + .35 * f, pb: .4 + .3 * f }; k = 28; }   // il trébuche sans tomber
      else if (s.rail) q = { hip: 36, dos: .12, a: .55 + .2 * Math.sin(horl * 7), pa: .5, b: .1 - .2 * Math.sin(horl * 7), pb: .7 };
      else if (luge() && s.sol) q = { hip: 15, dos: -.28, a: 1.42, pa: .1, b: 1.2, pb: .35 };
      else if (s.salto && !calme) q = { hip: 34, dos: .75, a: 1.5, pa: 2, b: 1.25, pb: 2 };
      else if (!s.sol) q = { hip: 34, dos: .26 - .14 * m, a: 1.22 + .25 * m, pa: .75 + .7 * m, b: -.85 - .25 * m, pb: .7 - .35 * m };
      else if (s.glisse) q = { hip: 12, dos: -.86, a: 1.5, pa: .06, b: 1.15, pb: 2.05 };
      else if (calme) q = { hip: 33, dos: .2, a: .45, pa: .25, b: -.4, pb: .35 };
      else { const f = i => { const a = ph + i * Math.PI; return [(.78 + .22 * v) * Math.sin(a) + .08, .2 + (1.25 + .45 * v) * Math.max(0, Math.cos(a))]; }, A = f(0), b = f(1), pose = Math.max(0, 1 - (s.t - s.tPose) / .14); q = { a: A[0], pa: A[1] + .5 * pose, b: b[0], pb: b[1] + .4 * pose, dos: .19 + .2 * v + .16 * pose }; const bas = (a, pl) => Math.cos(a) * 17.5 + Math.cos(a - pl) * 17.5; q.hip = Math.max(bas(q.a, q.pa), bas(q.b, q.pb)) + 3.5 + (1.5 + 1.5 * v) * Math.abs(Math.cos(ph)); k = s.t - s.tPose < .12 ? 26 : 60; }
      const f = Math.min(1, dt * k); for (const c in q) e[c] += (q[c] - e[c]) * f; e.tour = s.salto && !calme ? 6.283 * Math.min(1, (s.t - s.salto.t0) / RH.salto) : 0;
      // La pile de boîtes : un ressort, que sauts, réceptions, frôlements et chocs font tanguer.
      const but = calme ? 0 : (s.sol ? .05 + .06 * v : -.12 * m) + (s.sol && !s.glisse ? .03 * Math.sin(ph * 2) : 0), pasT = Math.min(dt, .05); for (let i = 0; i < 4; i++) { pile.v += ((but - pile.a) * 170 - pile.v * 7) * pasT / 4; pile.a = borne(pile.a + pile.v * pasT / 4, -.34, .34); }
    }
    function peindrePile(g) {
      const n = s.pile; if (!n) return; g.translate(10, 3); for (let i = 0; i < n; i++) { g.rotate(pile.a * (i ? .55 : .35)); g.translate(pile.a * 5 * i, 0); const c = ["#E8A24A", "#F0B45C", "#DE9440"][i]; g.strokeStyle = N; g.lineJoin = "round"; g.lineWidth = 1.6; g.fillStyle = teinte(c, .4); g.beginPath(); g.moveTo(0, -15); g.lineTo(5, -19); g.lineTo(31, -19); g.lineTo(26, -15); g.closePath(); g.fill(); g.stroke(); g.fillStyle = teinte(c, -.35); g.beginPath(); g.moveTo(26, -15); g.lineTo(31, -19); g.lineTo(31, -4); g.lineTo(26, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = c; g.beginPath(); g.rect(0, -15, 26, 15); g.fill(); g.stroke(); g.fillStyle = C; g.beginPath(); g.arc(13, -7.5, 6.8, 0, 6.3); g.fill(); if (logo.complete && logo.naturalWidth) g.drawImage(logo, 6.4, -14.1, 13.2, 13.2); else { g.fillStyle = O; g.fillRect(11.6, -12, 2.8, 9); g.fillRect(8.5, -8.9, 9, 2.8); } g.translate(0, -15.5); }
    }
    function peindreCoureur(g) {
      const e = etat, ph = s.x / 21, court = s.sol && !s.glisse && !luge() && s.arret <= 0 && s.attente <= 0 && !calme, v = vite(), hop = court ? Math.sin(ph * 2) * 1.3 : 0, bal = s.pile ? 0 : court ? Math.sin(ph) * .7 : .4;
      g.save(); g.translate(0, -e.hip); if (e.tour) { g.translate(0, -10); g.rotate(e.tour); g.translate(0, 10); }
      membre(g, -1, 0, e.b, 17.5, e.pb, 17.5, "#8E7AD0", 7.5, "#E8E2F4"); membre(g, 1, 0, e.a, 17.5, e.pa, 17.5, "#6FB4E0", 7.8, C); g.rotate(e.dos);
      const pan = court ? 6 + 5 * v + (3.5 + 3 * v) * Math.sin(ph * 2.6) : !s.sol ? 13 : s.glisse ? 2 : 3, tr = (w, c) => { g.strokeStyle = c || N; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; };
      if (s.pile) membre(g, 1, -20, .75, 11, -.95, 11, "#D8D0EA", 5.5); else membre(g, 1, -20, -bal, 11, -1.2, 11, "#D8D0EA", 5.5);                              // le bras du fond
      const gb = g.createLinearGradient(-13, 0, 13, 0); gb.addColorStop(0, "#C9C0E2"); gb.addColorStop(.45, "#FFFDF8"); gb.addColorStop(1, "#E9E4F4"); g.fillStyle = gb; tr(2); g.beginPath(); g.moveTo(-9.5, -18); g.quadraticCurveTo(-10, -26, -2, -26); g.lineTo(5, -26); g.quadraticCurveTo(11.5, -26, 11.5, -18); g.lineTo(11, 7); g.lineTo(-5, 9); g.quadraticCurveTo(-9 - pan, 12, -15 - pan * 1.25, 6 - pan * .1); g.quadraticCurveTo(-12, -2, -9.5, -18); g.closePath(); g.fill(); g.stroke();
      tr(1.2, "rgba(38,7,109,.55)"); g.beginPath(); g.moveTo(7, -25); g.lineTo(3.5, -15); g.lineTo(4.5, 7); g.moveTo(-6, -5); g.lineTo(0, -5); g.lineTo(0, 1); g.stroke(); g.fillStyle = O; g.fillRect(-4.5, -9, 2, 5);
      if (s.robe) { g.globalAlpha = .55; g.fillStyle = "#6FD0F0"; g.beginPath(); g.roundRect(-11, -27, 24, 38, 7); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = "#F0C8A4"; tr(1.8); g.beginPath(); g.roundRect(-1, -31, 7, 7, 2); g.fill(); g.stroke();
      g.save(); g.translate(3, -34); g.rotate(-e.dos * .7); const gt = g.createRadialGradient(-2, -3, 1, 0, 0, 10); gt.addColorStop(0, "#FFE4C8"); gt.addColorStop(1, "#E2AF86"); g.fillStyle = gt; tr(2); g.beginPath(); g.arc(0, 0, 8.6, 0, 6.3); g.fill(); g.stroke(); tr(1.2); g.beginPath(); g.moveTo(-7, 2); g.lineTo(3, 1); g.stroke(); g.fillStyle = "#8FC7E8"; tr(1.5); g.beginPath(); g.roundRect(2.5, -1.5, 7.6, 8, 2.6); g.fill(); g.stroke();
      const gh = g.createLinearGradient(0, -13, 0, -1); gh.addColorStop(0, "#DCD0FF"); gh.addColorStop(1, "#9C86E0"); g.fillStyle = gh; tr(2); g.beginPath(); g.ellipse(-2, -3.6, 11.2, 8, -.12, Math.PI * .93, Math.PI * 2.07); g.closePath(); g.fill(); g.stroke(); g.fillStyle = N; g.beginPath(); g.arc(4.4, -3.2, 1.4, 0, 6.3); g.fill(); tr(1.3); g.beginPath(); if (s.arret > 0 || s.tre > 0) { g.moveTo(2, -6.4); g.lineTo(6.6, -5); } else { g.moveTo(2, -5.2); g.lineTo(6.6, -6.4); } g.stroke(); g.restore();
      g.save(); g.translate(2, -5 + hop); g.rotate(-e.dos * .8 + (s.glisse ? .3 : 0)); peindrePile(g); g.restore();
      const main = s.rail ? membre(g, 1, -21, 3.05, 12, -.15, 13, "#F6F2FC", 6) : s.pile ? membre(g, 1, -21, .5, 11, -.85, 12, "#F6F2FC", 6) : membre(g, 1, -21, bal, 11, -1.2, 11, "#F6F2FC", 6); g.fillStyle = "#6FB4E0"; tr(1.6); g.beginPath(); g.arc(main[0], main[1], 3.8, 0, 6.3); g.fill(); g.stroke(); g.restore();
    }
    function coureur() {
      const r = cv.width / W * kGrand, neuf = rT !== r; pair = !pair; if (neuf) { rT = r; toile.width = Math.ceil(TX * r); toile.height = Math.ceil(TY * r); } const L = LIEUX[ici], [c, cote, a] = L.lum; if (palier < 4 || neuf || pair) { tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, toile.width, toile.height); tg.setTransform(r, 0, 0, r, TX / 2 * r, 124 * r); peindreCoureur(tg); }
      if (palier < 2) { tg.setTransform(r, 0, 0, r, 0, 0); tg.globalCompositeOperation = "source-atop"; const g = tg.createLinearGradient(TX / 2 + 40 * cote, 40, TX / 2 - 40 * cote, 114); g.addColorStop(0, rgba(c, a)); g.addColorStop(.45, rgba(c, 0)); g.addColorStop(1, "rgba(20,6,60," + (L.ombre * .75) + ")"); tg.fillStyle = g; tg.fillRect(0, 20, TX, TY); }
      const vide = s.arret > 0 && s.der && s.der.trou, u = vide ? 1 - s.arret / RH.vide : 0, X = vide ? mel(s.xTrou + 14, s.x, borne((u - .45) / .3, 0, 1)) : sX, Yv = vide ? (u < .4 ? -260 * u * u * 6.2 : mel(-250, 0, borne((u - .4) / .5, 0, 1))) : s.y, k = K(X, s.z), w = TX * k, ht = TY * k, saute = calme || !s.sol ? 0 : 15 * Math.sin(3.14 * borne((s.t - s.hop) / .24, 0, 1)), pose = (X, Y, al) => { const q = pt(X, Y + saute, s.z); ctx.globalAlpha = al; ctx.drawImage(toile, q[0] - w / 2, q[1] - 124 * k, w, ht); ctx.globalAlpha = 1; };
      if (vide) { if (u > .4) pave(X - 26, X + 26, Yv - 8, Yv, -24, 24, Y); if (u < .4) { const a = pt(s.der.x, 0, 60); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, pt(X, 0, -40)[1]); ctx.clip(); } pose(X, Yv, 1); if (u < .4) ctx.restore(); return; }
      const surVide = !s.haut && s.L.slice(Math.max(0, s.i - 1), s.i + 2).some(o => o.trou && !(o.long && s.x > o.x + o.w) && o.x < s.x && o.x + o.w > s.x), solY = s.H && s.x > s.H.x0 && s.x < s.H.x1 && s.y >= s.H.h - 1 ? s.H.h : 0, dy = s.y - solY;
      if (!surVide) { const q = pt(X, solY, s.z), e = Math.max(.35, 1 - dy / 150); ctx.fillStyle = "rgba(12,3,40," + L.ombre * 1.5 * e + ")"; ctx.beginPath(); ctx.ellipse(q[0] + 6, q[1] + 2, (s.glisse ? 40 : 26) * k * e, 9 * k * e, -.1, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.ellipse(q[0], q[1] + 1, 31 * k, 11 * k, -.1, 0, 6.3); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = Y; ctx.lineWidth = 2.6; ctx.stroke(); }   // l'ombre et le repère du joueur, au sol
      const fort = s.m >= 3 ? s.m - 2 : 0; if (!calme && palier < 3 && (s.cafe > 0 || fort || horl - trainee < .35)) { const n = s.cafe > 0 || fort > 1 ? 3 : 2; for (let i = n; i; i--) pose(X - i * (12 + 3 * fort), s.y, .08 * (n + 1 - i)); }
      if (luge() && s.sol) { const z = s.z; pave(X - 30, X + 36, 3, 9, z - 17, z - 12, "#7A4424"); pave(X - 30, X + 36, 3, 9, z + 12, z + 17, "#7A4424"); pave(X - 30, X + 30, 9, 15, z - 19, z + 19, "#D8503A"); }
      if (s.robe) { const q = pt(X, s.y + 40, s.z); lueur(q[0], q[1], 80, "#7BE0F0", .35); } pose(X, s.y, 1);
      if (s.tre > 0 && !calme) for (let i = 0; i < 3; i++) { const a2 = horl * 6 + i * 2.1, q = pt(X, s.y + 84, s.z); texte(ctx, "✦", q[0] + 12 + Math.cos(a2) * 22, q[1] + Math.sin(a2) * 7, 15, Y); }
      if ((ici === "froid" || ici === "neige") && !calme && s.arret <= 0) for (let i = 0; i < 3; i++) { const v = (horl * .8 + i / 3) % 1, q = pt(X, s.y + 66 + 8 * v, 0); ctx.globalAlpha = .45 * (1 - v); ctx.drawImage(halo("#FFFFFF"), q[0] + 14 - v * 60, q[1] - 8, 14 + 24 * v, 14 + 18 * v); } ctx.globalAlpha = 1;
    }
    function chariotA(X, z) {
      const tr = calme ? 0 : 1.5 * Math.sin(horl * 40); ombre(X - 40, 100, z); for (const x of [-78, -14]) roue(X + x, z + 26, 8); pave(X - 92, X, 13, 20, z - 30, z + 28, "#8E86B8"); pave(X - 88, X - 50, 20 + tr, 58 + tr, z - 26, z + 22, "#D8504A"); pave(X - 48, X - 6, 20 + tr, 52 + tr, z - 26, z + 22, "#F2A03C"); pave(X - 80, X - 30, 58 + tr, 84 + tr, z - 22, z + 18, "#A98CF0"); const q = pt(X - 24, 40 + tr, z - 28), k = K(X, z - 28); for (const e of [-9, 7]) { rond(q[0] + e * k, q[1], 5.4 * k, C); rond(q[0] + (e + 2) * k, q[1] + k, 2.5 * k, N); } ctx.strokeStyle = N; ctx.lineWidth = 2.4 * k; ctx.beginPath(); ctx.moveTo(q[0] - 15 * k, q[1] - 10 * k); ctx.lineTo(q[0] - 4 * k, q[1] - 5 * k); ctx.moveTo(q[0] + 14 * k, q[1] - 10 * k); ctx.lineTo(q[0] + 3 * k, q[1] - 5 * k); ctx.stroke(); for (const x of [-78, -14]) roue(X + x, z - 30, 8);
    }
    function chariotFou() {
      if (!p.ch) return; const d = s.ch / RH.chariot, X = sX - 44 - s.ch * .4, c = d < .3 ? "#FF6A4A" : d < .6 ? "#FFB040" : "#7BE0B0"; if (X > sX - 150 && !(s.seq && s.seq.k === "charge") && !s.rail && !s.mur) chariotA(X, s.z);
      if (!demo) { const cx = 21, cy = yPied - 6; rond(cx, cy, 15, "rgba(18,3,58,.88)"); ctx.strokeStyle = c; ctx.lineWidth = 3.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx, cy, 12.6, -1.57, -1.57 + 6.28 * Math.max(.05, 1 - d)); ctx.stroke(); rect(cx - 6, cy - 5, 12, 7, c); rond(cx - 4, cy + 4.5, 2, c); rond(cx + 4, cy + 4.5, 2, c); }                       // sa distance en anneau, au bord, derrière le coureur
      if (d < .3 && !calme) { ctx.fillStyle = degr(0, 0, 56, 0, ["rgba(255,70,40," + (.45 * (1 - d / .3)) + ")", "rgba(255,70,40,0)"]); ctx.fillRect(0, HAUT, 56, H - HAUT); }
    }

    /* ----- le temps qu'il fait, la vitesse, la lumière ----- */
    const tombe = (n, vx, vy, r, c, long) => { if (calme) return; for (let i = 0; i < n; i++) { const pr = .5 + tir(i) * 1.1, x = ((tir(i * 3) * 500 - horl * vx * pr - sX * .4 * pr) % 420 + 420) % 420 - 30, y = HAUT + ((tir(i * 5) * 600 + horl * vy * pr) % (H - HAUT)); if (long) { ctx.strokeStyle = c; ctx.lineWidth = pr; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * .03 * pr, y + long * pr); ctx.stroke(); } else rond(x, y, r * pr, c); } };
    function temps() {
      const pl = palier > 1 ? .5 : 1; if (ici === "neige") tombe(46 * pl, 60, 90, 2.2, "rgba(255,255,255,.9)"); if (ici === "heli") tombe(60 * pl, 190, 700, 1, "rgba(190,220,240,.42)", 20); if (ici === "froid") tombe(16, 20, 24, 1.4, "rgba(255,255,255,.85)");
      const z = zone(s); if (z && z.k === "vent" && s.arret <= 0 && !calme) { const d = Math.sign(z.dv); ctx.strokeStyle = "rgba(220,235,255,.6)"; ctx.lineWidth = 2.2; for (let i = 0; i < 7; i++) { const u = (horl * (1.1 + tir(i)) + tir(i * 3)) % 1, x = d > 0 ? -60 + u * 480 : 420 - u * 480, y = HAUT + 60 + (yPied - 180) * tir(i * 7); ctx.globalAlpha = Math.sin(u * 3.14) * .8; ctx.beginPath(); ctx.moveTo(x - 40 * d, y + 6 * d); ctx.quadraticCurveTo(x, y - 5, x + 30 * d, y - 4 * d); ctx.stroke(); } ctx.globalAlpha = 1; }
    }
    // Des traits qui filent depuis le point de fuite, sur les bords seulement : jamais sur la piste, ni sur les boutons.
    function filets() {
      const f = borne((vVif - 280) / 200, 0, 1) + (s.m >= 3 ? .25 : 0) + (s.acte === 3 ? .15 : 0); if (calme || clos || f <= .05 || s.arret > 0) return; const vx = XJ + k0 * cs * DIST / sn, vy = HZ; ctx.strokeStyle = s.m >= 3 ? "#FFE2A8" : "#FFFFFF"; ctx.lineCap = "round";
      for (let i = 0; i < 9; i++) { const haut = i < 5, cy = haut ? HAUT + 14 + i * (HZ - HAUT - 90) / 5 : yPied + 46 + (i - 5) * 16, u = (horl * (1.5 + tir(i)) * (.7 + f) + tir(i * 5)) % 1, a = Math.atan2(cy - vy, -40 - vx), r1 = Math.hypot(vx + 40, cy - vy) * (.42 + .62 * u), l = 26 + 70 * u * f; ctx.globalAlpha = .5 * Math.min(1, f) * Math.sin(u * 3.14); ctx.lineWidth = 1 + 2 * u; ctx.beginPath(); ctx.moveTo(vx + Math.cos(a) * r1, vy + Math.sin(a) * r1); ctx.lineTo(vx + Math.cos(a) * (r1 + l), vy + Math.sin(a) * (r1 + l)); ctx.stroke(); } ctx.globalAlpha = 1;
    }
    let vig = null; function voile() {
      if (palier > 2) return; if (!vig || vig.l !== ici) { const f = ici === "sous" || ici === "reserve" ? .5 : .3; vig = feuille(90, H / 4, 1, g => { g.scale(.25, .25); const q = g.createRadialGradient(170, H * .6, 170, 170, H * .6, 430); q.addColorStop(0, "rgba(10,2,40,0)"); q.addColorStop(1, "rgba(10,2,40," + f + ")"); g.fillStyle = q; g.fillRect(0, 0, W, H); }); vig.l = ici; } ctx.drawImage(vig, 0, HAUT, W, H - HAUT);
      if (chaud > .02) { ctx.globalAlpha = .16 * chaud; rect(0, HAUT, W, H - HAUT, "#FF9A30"); ctx.globalAlpha = 1; }
    }
    // En entrant dans une zone, un mot bref ; plus aucune phrase posée en permanence.
    const mot = () => { const z = zone(s); if (z === zoneVue.z) return; zoneVue.z = z; if (z) bulle(z.k === "vent" ? (z.dv > 0 ? "Vent dans le dos" : "Vent de face") : z.k === "tapis" ? (z.dv > 0 ? "Tapis rapide" : "Tapis à contresens") : "Ça file !", z.dv > 0 ? "#BFF5DA" : "#FFD0B0"); };

    /* ----- autour du coureur : l'arc d'impulsion, le multiplicateur et sa jauge ----- */
    const FEU = ["#FF5A46", "#FFB040", "#52E09A"];                                    // rouge : faute ; orange : moyen ; vert : parfait. Partout doublées d'une forme.
    const signe = (x, y, q, r) => { rond(x, y, r + 1.6, "#12033A"); rond(x, y, r, FEU[q]); ctx.strokeStyle = "#12033A"; ctx.lineWidth = r * .32; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (q === 2) { ctx.moveTo(x - r * .48, y); ctx.lineTo(x - r * .1, y + r * .4); ctx.lineTo(x + r * .5, y - r * .38); } else if (q === 1) { ctx.moveTo(x - r * .45, y); ctx.lineTo(x + r * .45, y); } else { ctx.moveTo(x - r * .38, y - r * .38); ctx.lineTo(x + r * .38, y + r * .38); ctx.moveTo(x + r * .38, y - r * .38); ctx.lineTo(x - r * .38, y + r * .38); } ctx.stroke(); };
    function autour() {
      if (clos || s.arret > 0) return; const o = pt(sX, s.haut ? RH.haut : s.rail || s.mur ? s.y : 0, s.z), x = o[0] + 6, y = o[1] - 42 * k0, r = 62 * k0, ang = d => -1.1 - borne(d, -.22, .5) * 2.1, tr = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, ang(a), ang(b)); ctx.stroke(); };
      const I = s.impact, frais = I && s.t - I.t < .42; ctx.lineCap = "butt";
      if (s.attente > 0 || s.t < .5 && s.x < 500) { const go = s.attente <= 0; for (let i = 0; i < 3; i++) { const a = -2 + i * .4, X = x + r * Math.cos(a), Yy = y + r * Math.sin(a); if (go) signe(X, Yy, 2, 10); else { rond(X, Yy, 11, "#12033A"); rond(X, Yy, 8.6, s.attente < 1.1 - i * .38 ? FEU[0] : "#5A2A4A"); } } }
      else {
        const c0 = !frais && (s.sol && !s.glisse || s.rail || s.mur) ? conseil(s, true) : null, c = c0 && c0.t !== "guide" ? c0 : null, d = frais ? I.e : c ? c.dans : 9;
        if (d < .5 && d > -.24) { const m = frais ? .1 : Math.max(JUSTE + .02, Math.min(.16, c.marge)); ctx.globalAlpha = frais ? 1 - (s.t - I.t) / .42 : Math.min(1, (.5 - d) / .1); tr(.51, -.23, "rgba(18,3,58,.85)", 11); tr(.5, m, FEU[0], 4); tr(m, JUSTE, FEU[1], 5); tr(JUSTE, -JUSTE, FEU[2], 9); tr(-JUSTE, -m, FEU[1], 5); tr(-m, -.22, FEU[0], 4);
          const v = ang(0), q = (rr, a) => [x + rr * Math.cos(a), y + rr * Math.sin(a)]; poly([q(r + 6, v), q(r + 15, v - .07), q(r + 15, v + .07)], FEU[2]);   // un cran marque le vert
          const [cx, cy] = q(r, ang(d)); if (frais) signe(cx, cy, I.q, 10); else { rond(cx, cy, 8, "#12033A"); rond(cx, cy, 5.8, "#FFFFFF"); } ctx.globalAlpha = 1; }
      }
      const u = calme ? 1 : 1 + .4 * Math.max(0, 1 - (horl - montee) / .3), mx = 27, my = o[1] - 62 * k0, c = s.m >= 4 ? Y : s.m >= 3 ? "#FFB040" : s.m > 1 ? P : "#8C78CC"; ctx.save(); ctx.translate(mx, my); ctx.scale(u, u); rond(0, 0, 21, "rgba(18,3,58,.92)"); ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, 0, 18.4, 0, 6.3); ctx.stroke(); if (s.m > 1) { ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 0, 18.4, -1.57, -1.57 + 6.28 * borne(s.jauge, .02, 1)); ctx.stroke(); } texte(ctx, "×" + String(s.m).replace(".", ","), 0, .8, s.m % 1 ? 13 : 16, s.m > 1 ? c : "#CFC2F6"); ctx.restore();
    }

    /* ----- évènements : saut, tremplin, parfait, justesse, choc, boite, palier, arrivee… un nom clair chacun ----- */
    const gerbe = (X, Y0, n, v, L) => { if (calme) return; const q = pt(X, Y0, 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = v * (.3 + Math.random() * .8); grains.push({ x: q[0], y: q[1], vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * .5, t: 0, c: L[i % L.length], r: 1.8 + Math.random() * 2.4 }); } if (grains.length > 110) grains.splice(0, grains.length - 110); };
    const lancer = (X, Y0, z, vx, vy, vz, c, t) => { if (blocs.length < 14) blocs.push({ X, Y: Y0, z, vx, vy, vz, c, t: 0, a: 0, va: 4 + Math.random() * 6, r: t || 11 }); };
    const bulle = (t, c, gros) => { for (const b of bulles) if (b.t < .25 && b.m === t) return; bulles.unshift({ t: 0, m: t, c, gros }); if (bulles.length > 3) bulles.pop(); };                                     // à gauche, au-dessus du coureur : trois au plus, jamais sur la piste
    const eclairer = c => { if (horl - eclat > .5) { eclat = horl; eclatC = c; } };                  // deux éclats par seconde au plus
    const secouer = v => { if (!calme) secousse = v; }, FETE = [Y, O, P, V, "#7BE0B0"], pousse = v => { pile.v += v; };
    const JOUE = {
      saut: () => { vib("tic"); pousse(-2.6); gerbe(s.x, 2, 6, 60, ["rgba(255,255,255,.8)"]); }, tremplin: () => { vib("ok"); pousse(-3.5); bulle("En haut !", Y, 1); gerbe(s.x, 4, 12, 120, [Y, "#FFFFFF"]); }, pose: () => { pousse(3); gerbe(s.x + 4, 2, 5, 55, ["rgba(255,255,255,.7)"]); }, glisse: () => { vib("tic"); pousse(2); gerbe(s.x - 10, 3, 8, 80, ["rgba(255,255,255,.8)"]); },
      partez: () => { vib("ok"); bulle("Partez !", "#7BF0B8", 1); }, faux: () => bulle("Trop tôt", "#FFB0A0"), canon: e => { bulle("Départ canon +" + e.g, Y, 1); trainee = horl; secouer(.1); eclairer("#ECD567"); gerbe(s.x - 8, 4, 14, 150, [Y, "#FFFFFF"]); vib("bravo"); },
      acte: e => { if (e.a === 2) bulle("Ça se corse !", "#FFC890", 1); if (e.a === 3) { bulle("Sprint final !", Y, 1); trainee = horl; } }, mi: () => { bulle("Mi-parcours", "#BFF5DA", 1); vib("tic"); },
      parfait: e => { trainee = horl; gerbe(s.x, Math.max(4, s.y), 9, 120, ["#7BF0B8", "#FFFFFF"]); vib("ok"); if (!e.ras) bulle("Parfait +" + e.g, "#7BF0B8"); }, franchi: e => bulle("+" + e.g, "#E8E0FF"), justesse: e => { pousse(4); bulle("Justesse +" + e.g, Y, 1); gerbe(s.x, Math.max(6, s.y), 14, 140, [Y, "#FFFFFF"]); vib("ok"); },
      palier: e => { montee = horl; eclairer(e.m >= 3 ? "#FFB040" : "#7BE0B0"); if (e.m >= 4) { bulle("À fond, × 4 !", Y, 1); secouer(.07); } }, baisse: () => {},
      salto: e => { bulle("Salto +" + e.g, O, 1); gerbe(s.x, 10, 18, 170, FETE); vib("bravo"); eclairer("#EC7739"); }, vide: () => bulle("Salto à vide", V), passage: e => { bulle("Passage haut +" + e.g, Y, 1); vib("bravo"); eclairer("#ECD567"); },
      flacon: e => { if (e.f.k === "or") bulle("Flacon d'or +" + e.g, Y); else if (e.lot) bulle("3 flacons +" + e.g, "#A8ECFF"); gerbe(e.f.x, e.f.y, e.f.k === "or" ? 14 : 6, 120, e.f.k === "or" ? [Y, "#FFFFFF"] : ["#A8ECFF"]); if (e.f.k === "or") { vib("ok"); eclairer("#ECD567"); } },
      cafe: () => { bulle("Café, plein élan", "#FFC890", 1); vib("ok"); eclairer("#FFB060"); }, enfile: () => { bulle("Un choc épargné", "#A8F0FF", 1); vib("ok"); eclairer("#7BE0F0"); }, robe: () => { bulle("La surblouse encaisse", "#A8F0FF", 1); gerbe(s.x, 40, 20, 170, ["#A8F0FF", "#FFFFFF"]); vib("coup"); },
      seq: e => { const k = e.S.k; bulle({ files: e.S.nb + " files", rail: "Au câble !", charge: "Il charge !", cadence: "En rythme !", luge: "En luge !", murs: "De mur en mur !", rival: "Le rival !" }[k], "#A8F0FF", 1); vib("tic"); },
      file: () => { vib("tic"); pousse(2.4); gerbe(s.x - 6, 2, 7, 90, ["rgba(168,240,255,.9)"]); }, charge: () => { vib("tic"); }, esquive: () => { secouer(.08); gerbe(s.x, 20, 14, 200, ["#FFC890", "#FFFFFF"]); }, accroche: () => { vib("ok"); pousse(-3); }, lache: () => { vib("tic"); trainee = horl; },
      foulee: () => { vib("tic"); gerbe(s.x + 4, 2, 6, 90, ["#FFC890", "#FFFFFF"]); }, contre: () => { bulle("Pas ce moment", "#FFB0A0"); }, rebond: e => { vib("ok"); gerbe(s.x, s.y + 30, 10, 150, [e.c === "gauche" ? GLISSE : SAUTE, "#FFFFFF"]); secouer(.05); }, double: () => { bulle("Doublé !", Y, 1); vib("bravo"); trainee = horl; eclairer("#7BE0B0"); gerbe(s.x, 10, 18, 190, FETE); },
      manque: e => { bulle(MOTS[e.o.k] || "Manqué", "#FFB0A0"); vib("coup"); pousse(4); },
      choc: e => { bulle(MOTS[e.o.k], "#FFB0A0", 1); vib("rate"); secouer(.2); pousse(9); gerbe(s.x + 16, 24, 16, 190, ["#F2A03C", "#8FC7E8", C, O]); if (e.o.k === "large") for (let i = 0; i < 3; i++) lancer(e.o.x + 14 + 12 * i, 40, -10 + 12 * i, s.v * (.7 + .2 * i), 190 + 40 * i, -30 + 40 * i, [SAUTE, "#F08AC8", "#2EB87E"][i], 12); if (e.o.k === "roule") for (let i = 0; i < 5; i++) lancer(e.o.x, 20, 0, s.v * (.3 + .25 * i), 120 + 40 * i, -60 + 30 * i, "#E8F2FF", 7); },
      boite: () => { const g = s.x + 22; lancer(g, 58, 0, s.v * .45, 170, -70, "#F0B45C", 13); }, arrivee: () => { if (s.net) bulle("Sans faute !", "#7BF0B8", 1); vib("bravo"); eclairer("#7BE0B0"); gerbe(s.x + 20, 80, 46, 280, FETE); }, perdu: () => vib("fin"),
    };
    // Les sons de la salle : chaque évènement part avec son nom, la série en cours, sa force (0 à 1) et son côté (-1 à 1). Sans moteur de sons, rien ne se passe.
    const FORCE = { tour: .5, enhaut: .4, vide: .4, saut: .4, glisse: .4, pose: .3, tremplin: .8, parfait: .7, justesse: .9, franchi: .3, choc: .8, boite: .6, salto: .8, flacon: .4, cafe: .7, enfile: .7, robe: .7, passage: 1, depart: .7, canon: 1, faux: .4, acte: .6, mi: .5, baisse: .4, tombe: .5, arrivee: 1, perdu: .8 };
    const SON = { partez: "depart", file: "glisse", charge: "tombe", esquive: "enhaut", accroche: "tremplin", lache: "saut", foulee: "saut", rebond: "tour", contre: "baisse", manque: "baisse", double: "passage", seq: "acte" };   // les gestes neufs empruntent les sons déjà réglés pour cette borne
    const sonner = e => { const k = SON[e.k] || e.k, f = k === "palier" ? e.m / 4 : k === "choc" && e.o.trou ? 1 : k === "flacon" && e.f.k === "or" ? .8 : FORCE[k]; if (f === undefined || !window.PharmacoArcadeSon) return; try { PharmacoArcadeSon.evt(k, { combo: s.serie, force: f, cote: e.k === "tombe" ? .6 : e.k === "file" ? e.d * .6 : e.k === "rebond" ? (e.c === "gauche" ? -.7 : .7) : -.3 }); if (k === "arrivee") PharmacoArcadeSon.evt("primes", { combo: s.serie }); } catch (_) {} };
    function volants() { for (const b of blocs) { const q = pt(b.X, b.Y + b.r * .7, b.z), k = K(b.X, b.z) * b.r; if (q[0] < -60) continue; ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(b.a); ctx.fillStyle = b.c; ctx.strokeStyle = ENC; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.rect(-k, -k * .75, 2 * k, 1.5 * k); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,251,242,.8)"; ctx.fillRect(-k * .18, -k * .75, k * .36, 1.5 * k); ctx.restore(); } }

    /* ----- bandeau, boutons, fiche ----- */
    function bandeau() {
      rect(0, 0, W, HAUT, degr(0, 0, 0, HAUT, ["#1A0452", N])); const r = Math.max(0, p.temps - s.t), urg = r < 8 && !s.reussi; texte(ctx, r.toFixed(1).replace(".", ",") + " s", 14, 21, 22, urg ? "#FF9A80" : Y, "left"); texte(ctx, Math.max(0, p.L - Math.floor(s.x / M)) + " m", W - 14, 21, 19, C, "right");
      const e = ecart(s), bon = e >= 0, c = bon ? "#7BE0B0" : "#FF9A60"; if (s.t > 1.5) { bord(136, 8, 88, 25, 12.5, "rgba(255,255,255,.1)", c, 1.6); const d = bon ? -1 : 1; poly([[147, 20.5 - 4 * d], [161, 20.5 - 4 * d], [154, 20.5 + 6 * d]], c); texte(ctx, (bon ? "+" : "-") + Math.abs(e).toFixed(1).replace(".", ",") + " s", 192, 21, 14.5, c); }   // l'allure : devant ou derrière l'horaire
      const [a, b] = defi(s), ok = a >= b && true, t = a + "/" + b; if (ok && !gagne) { gagne = horl; if (!s.fini) { bulle("Défi réussi !", Y, 1); vib("bravo"); eclairer("#ECD567"); } } const u = gagne && !calme ? 1 + .3 * Math.max(0, 1 - (horl - gagne) / .4) : 1;
      ctx.save(); ctx.translate(38, HAUT + 18); ctx.scale(u, u); bord(-30, -11, 60, 22, 11, "rgba(18,3,58,.82)", ok ? Y : "rgba(255,255,255,.35)", 1.4); const L = []; for (let i = 0; i < 10; i++) { const g = -1.571 + i * .6283, q = i % 2 ? 3 : 6.6; L.push([-17 + q * Math.cos(g), q * Math.sin(g)]); } poly(L, ok ? Y : "#8C78CC"); texte(ctx, t, 8, .8, 12.5, ok ? Y : C); ctx.restore();   // l'étoile du mini-défi
    }
    function boutons() {
      if (clos) return; const h = BH, b = (x, w, t, on, c, bas, cote) => { const y = H - h - 12 + (on ? 3 : 0), m = y + h / 2; if (!on) bord(x, y + 5, w, h, h / 2, "rgba(10,2,40,.55)"); bord(x, y, w, h, h / 2, on ? c : "rgba(38,7,109,.86)", c, 2); texte(ctx, t, x + w / 2 + 10, m + .5, 15, on ? N : c); const X = x + w / 2 - 38, d = bas ? 1 : -1; poly(cote ? [[X - 4 * cote, m - 7], [X - 4 * cote, m + 7], [X + 7 * cote, m]] : [[X - 7, m - 5 * d], [X + 7, m - 5 * d], [X, m + 6 * d]], on ? N : c); };
      const S = s.seq, L = luge(), M = s.mur, G = M || L ? "GAUCHE" : "GLISSER", D = M || L ? "DROITE" : s.rail ? "LÂCHER" : S && S.k === "cadence" ? "TAPER" : "SAUTER", lat = M ? [GLISSE, SAUTE] : L ? [BOUGE, BOUGE] : null;
      if (p.glisse) { b(12, 162, G, jGlisse, lat ? lat[0] : GLISSE, 1, lat && -1); b(186, 162, D, jSaut, lat ? lat[1] : SAUTE, s.rail ? 1 : 0, lat && 1); } else b(70, 220, "SAUTER", jSaut, SAUTE, 0);
      // Files ouvertes, ou luge : un doigt qui va et vient rappelle le geste, juste au-dessus des boutons.
      if (S && (S.nb || L)) { const y = H - h - 38, u = calme ? .5 : .5 + .5 * Math.sin(horl * 4), nb = S.nb || 0; bord(110, y - 14, 140, 28, 14, "rgba(18,3,58,.82)", BOUGE, 1.6); for (const d of [-1, 1]) poly([[180 + d * 50, y - 7], [180 + d * 50, y + 7], [180 + d * 62, y]], BOUGE); if (nb) for (let i = 0; i < nb; i++) { const x = 180 + (i - (nb - 1) / 2) * 24; bord(x - 9, y - 6, 18, 12, 4, i === s.file ? BOUGE : "rgba(255,255,255,.18)"); } else { rond(180 - s.z * .45, y, 8, "#FFFBF2"); rond(180 - s.z * .45, y, 5, "#7B4FE0"); } }
    }
    function dFiche() {
      ctx.fillStyle = "rgba(12,3,48,.72)"; ctx.fillRect(0, 0, W, H); bord(20, 66, 320, 472, 20, C, N, 3); texte(ctx, "Trois boîtes à livrer, vite", 180, 94, 19, N);
      const L = [["Saut bref, grand saut", tactile ? "Touchez. Tenez : le saut s'allonge" : "Espace. Tenu : le saut s'allonge"], ["Glisser, au niveau 3", tactile ? "Bouton de gauche, ou doigt vers le bas" : "Flèche bas, sous ce qui pend"], ["De justesse", "Frôler l'obstacle rapporte bien plus"], ["Salto", "Second appui en l'air, sur un grand saut"], ["Dans le vert", "Geste parfait : jusqu'à × 4"], ["La pile", "Chaque choc fait tomber une boîte"]];
      L.forEach(([a, b], i) => { const y = 134 + i * 58; rond(56, y, 22, [Y, P, O, V, G, B][i]); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(56, y, 22, 0, 6.3); ctx.stroke(); ctx.save(); ctx.translate(56, y); ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = "round"; const bo = (x, yy, w, h) => { ctx.fillStyle = "#D9A25C"; ctx.fillRect(x, yy, w, h); ctx.lineWidth = 1.6; ctx.strokeRect(x, yy, w, h); ctx.lineWidth = 2.6; };
        if (i === 0) { bo(-4, 3, 8, 9); ctx.beginPath(); ctx.arc(0, 11, 14, 3.3, 6.1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(8.5, 3); ctx.lineTo(14, 8); ctx.lineTo(15, 1); ctx.stroke(); } else if (i === 1) { bo(-12, -12, 24, 8); ctx.beginPath(); ctx.moveTo(-13, 7); ctx.lineTo(10, 7); ctx.moveTo(5, 2); ctx.lineTo(11, 7); ctx.lineTo(5, 12); ctx.stroke(); } else if (i === 2) { bo(-5, 2, 10, 10); ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(14, -2); ctx.stroke(); texte(ctx, "!", 0, -10, 12, N); } else if (i === 3) { ctx.beginPath(); ctx.arc(0, 0, 11, -.6, 4.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(0, -11); ctx.lineTo(-4, -5); ctx.stroke(); } else if (i === 4) texte(ctx, "×2", 0, 1, 17, C); else { bo(-9, 4, 18, 8); bo(-7, -4, 18, 8); bo(-9, -12, 18, 8); } ctx.restore();
        texte(ctx, a, 90, y - 9, 15, N, "left"); texte(ctx, b, 90, y + 10, 12, "#4A3A86", "left"); });
      bord(70, 486, 220, 38, 19, N); texte(ctx, ficheT < .6 ? "…" : tactile ? "Touchez pour courir" : "Espace ou clic pour courir", 180, 505.5, 15, Y);
    }

    /* ----- l'image ----- */
    function scene() {
      fond(); cotes(); portiques(); zones(); damier(); if (!demo) accueil();
      // Du plus loin au plus proche ; ce que le coureur a dépassé, et ce qui passe au-dessus de lui, vient après lui.
      const T = [], apres = [], fin = sX + 1500; for (let i = Math.max(0, s.i - 3); i < s.L.length; i++) { const o = s.L[i]; if (o.x > fin) break; if (o.t || o.long) continue; if (o.x + o.w < sX - 100 && !(o.touche && (o.k === "large" || o.k === "fut"))) continue; T.push([o.x, o]); }
      T.sort((a, b) => b[0] - a[0]); T.forEach(([, o]) => trace(o)); const file = T.map(([x, o]) => [x, () => { if (o.bas && o.x < sX - 16) ctx.globalAlpha = .5; objet(o); ctx.globalAlpha = 1; }, o.haut ? false : (o.bas ? o.x < sX + 8 : o.x + o.w < sX - 4) && !(o.touche && (o.k === "large" || o.k === "fut"))]);
      if (p.long > s.x - 100) file.push([p.long + 44, () => arche(p.long + 44, "RÉCEPTION", "#6A56A8", O, 1), sX > p.long + 40]); const mi = p.long / 2; if (mi > sX - 60 && !p.lieux) file.push([mi, () => arche(mi, "MI-PARCOURS", LIEUX[ici].voute, "#3E9B76"), sX > mi]);
      if (s.H) { file.push([s.H.xt, rampe, false]); passerelle(false); if (s.y >= s.H.h - 30 || sX < s.H.x0 - 20) file.push([s.H.x0 + 1, () => passerelle(true), false]); else file.push([s.H.x0, () => passerelle(true), true]); }
      objetsSeq(file); file.sort((a, b) => b[0] - a[0]); const haut = []; for (const f of file) if (f[2]) apres.push(f); else f[1](); for (const [, o] of T) if (o.haut) haut.push(o); haut.forEach(objet);
      for (let i = Math.min(s.F.length, s.f + 40) - 1; i >= Math.max(0, s.f - 4); i--) if (s.F[i].x < fin) flacon(s.F[i]); chariotFou(); repere(); coureur(); apres.forEach(f => f[1]()); volants();
    }
    function dessiner() {
      ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 68) * secousse * 16, Math.cos(horl * 57) * secousse * 11);
      scene(); if (demo) { autour(); ctx.restore(); return; } temps(); for (let i = T0(); i < s.L.length && s.L[i].x < s.x + 700; i++) etiquette(s.L[i]);
      for (const e of grains) { ctx.globalAlpha = Math.max(0, 1 - e.t / .7); rond(e.x, e.y, e.r, e.c); } ctx.globalAlpha = 1;
      const f = 1 - (horl - eclat) / .45; if (f > 0 && !calme) { const q = pt(sX, 50, 0); lueur(q[0], q[1], 200, eclatC, .4 * f); }
      ctx.restore(); voile(); filets(); autour();
      const y0 = pt(sX, s.haut ? RH.haut : s.rail || s.mur ? 50 : 0, 0)[1] - 128 * k0 - 6; ctx.lineJoin = "round"; bulles.forEach((b, i) => { const u = b.t / 1.1, t = b.gros ? 17 : 14, y = Math.max(HAUT + 46, y0 - i * 23 - (calme ? 0 : u * 10)); ctx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; ctx.font = "800 " + t + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5; ctx.strokeText(b.m, 14, y); ctx.fillStyle = b.c; ctx.fillText(b.m, 14, y); }); ctx.globalAlpha = 1;
      bandeau(); boutons();
      if (clos) { const u = calme ? 1 : Math.min(1, tFin / .25), c = s.reussi ? "#7BE0B0" : "#FFB080", y = HAUT + 40, nl = Math.ceil(s.gains.length / 2); ctx.globalAlpha = u; bord(46, y, 268, 78 + (nl ? 8 + 19 * nl : 0), 20, "rgba(18,3,58,.92)", c, 3); s.gains.forEach(([m, g], i) => { const x = 62 + 124 * (i % 2), Y0 = y + 82 + 19 * (i >> 1); texte(ctx, m, x, Y0, 12.5, C, "left"); texte(ctx, "+" + g, x + 112, Y0, 13, Y, "right"); }); texte(ctx, s.reussi ? (!s.fautes ? "Livré sans un choc !" : "Livré, " + pl(s.fautes, "choc", "chocs")) : s.cause === "chariot" ? "Rattrapé !" : "Trop tard…", 180, y + 28, 21, c); texte(ctx, s.reussi ? "avec " + (p.temps - s.t).toFixed(1).replace(".", ",") + " s d'avance" + (s.defi ? ", défi réussi" : "") : s.cause === "chariot" ? "Le chariot fou a gagné" : "Il restait " + Math.ceil((p.long - s.x) / M) + " m", 180, y + 55, 13.5, C); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }
    const T0 = () => Math.max(0, s.i);
    function finir() {
      clos = true; doigts.clear(); clefs.saut = clefs.glisse = false; const st = s.st, d = []; if (s.reussi) d.push("livré avec " + (p.temps - s.t).toFixed(1).replace(".", ",") + " s d'avance"); else d.push(s.cause === "chariot" ? "rattrapé à " + st.metres + " m" : "horaire dépassé à " + st.metres + " m");
      if (s.reussi) d.push(s.pile === 3 ? "pile complète" : s.pile ? pl(s.pile, "boîte intacte", "boîtes intactes") : "pile perdue en route"); d.push(pl(st.franchis, "obstacle franchi", "obstacles franchis")); if (s.net) d.push("sans faute"); if (s.defi) d.push("défi réussi"); if (st.haut) d.push("passage haut"); if (s.canon > 0) d.push("départ canon"); if (st.parfaits) d.push(pl(st.parfaits, "impulsion parfaite", "impulsions parfaites")); if (st.justesse) d.push(st.justesse + " de justesse"); if (st.saltos) d.push(pl(st.saltos, "salto", "saltos")); if (st.flacons) d.push(pl(st.flacons, "flacon", "flacons")); const t = d.join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, s.reussi ? 2200 : 1700);
    }
    const suite = dt => { s.x += s.v * dt * (demo ? 1 : Math.max(0, 1 - tFin / 1.3)); s.y = Math.max(0, s.y - 260 * dt); s.sol = !s.y; s.haut = false; s.glisse = false; s.salto = null; s.rail = s.mur = s.seq = null; s.z += (0 - s.z) * Math.min(1, dt * 6); };                       // la ligne passée, il finit sur sa lancée
    const cliche = s => { const L = s.L.map(o => Object.assign({}, o)), S = s.S.map(q => Object.assign({}, q, { L: q.L.map(o => L[o.i]) })), l = o => L[o.i]; L.forEach(o => { if (o.sq) o.sq = S[o.sq.i]; }); return Object.assign({}, s, { L, S, F: s.F.map(o => Object.assign({}, o)), seq: s.seq && S[s.seq.i], rail: s.rail && Object.assign({}, s.rail, { o: l(s.rail.o), B: l(s.rail.B) }), mur: s.mur && Object.assign({}, s.mur, { o: l(s.mur.o), L: s.mur.L.map(l) }), salto: s.salto && Object.assign({}, s.salto) }); };
    if (demo) {                                                                     // les images sont calculées d'avance par le vrai cœur, puis montrées selon l'heure demandée
      const I = [], dt = 1 / 60; for (let i = 0; i <= demo.duree * 60; i++) {
        demo.jouer(s, dt); if (s.fini) suite(dt); const bond = s.x - sX > 60 && i; sX += (s.x - sX) * (bond ? Math.min(1, dt * 7) : 1); cadrer(i ? dt : 1); poser(i ? dt : 1);
        I.push({ s: cliche(s), e: Object.assign({}, etat), sX, a: pile.a, v: [vVif, vLent, leveC], h: i * dt });
      }
      return (g, t) => { const q = I[Math.min(I.length - 1, Math.floor(t * 60))]; ctx = g; Object.assign(s, q.s); Object.assign(etat, q.e); sX = q.sX; horl = q.h; pile.a = q.a; [vVif, vLent, leveC] = q.v; cadrer(0); dessiner(); const o = pt(sX, s.y, 0); return { s, x: o[0], y: o[1], k: k0 }; };
    }
    cadrer(1); avantI = performance.now();
    const arret = boucle(() => {
      const dt = cadence(); horl += dt; secousse -= dt; if (fiche) ficheT += dt; else if (!clos) {
        pas(s, dt); mot(); if (!calme && s.sol && !s.arret && s.attente <= 0 && horl - zoneVue.p > .1) { zoneVue.p = horl; gerbe(s.x - 14, s.y + 2, 1 + (vite() > .5 ? 1 : 0), 60, [LIEUX[ici].clair ? "rgba(90,70,150,.45)" : "rgba(255,255,255,.5)"]); } for (const e of s.evt) { if (JOUE[e.k]) JOUE[e.k](e); sonner(e); } s.evt.length = 0; const v = score(s), e = s.fini ? v : Math.round(enVue(s)); if (v !== dit || e !== ditE) { dit = v; ditE = e; if (opt.onScore) try { opt.onScore(v, e); } catch (_) {} } if (s.fini) finir();
      } else { tFin += dt; if (s.reussi) suite(dt); }
      const bond = s.x - sX > 60; sX += (s.x - sX) * (bond && s.arret > 0 ? Math.min(1, dt * 5) : bond ? Math.min(1, dt * 12) : 1); chaud += ((s.m >= 3 && !clos ? s.m - 2 : 0) / 2 - chaud) * Math.min(1, dt * 3);
      for (const e of grains) { e.t += dt; e.vy += 460 * dt; e.x += (e.vx - s.v * k0 * cs * .6) * dt; e.y += (e.vy + s.v * .2) * dt; } while (grains.length && grains[0].t > .7) grains.shift();
      for (const b of blocs) { b.t += dt; b.vy -= 900 * dt; b.X += b.vx * dt; b.Y += b.vy * dt; b.z += b.vz * dt; b.a += b.va * dt; if (b.Y < 0) { b.Y = 0; b.vy *= -.4; b.vx *= .6; b.va *= .5; } } while (blocs.length && blocs[0].t > 1.6) blocs.shift(); for (const b of bulles) b.t += dt; while (bulles.length && bulles[bulles.length - 1].t > 1.1) bulles.pop();
      cadrer(dt); poser(dt); dessiner();
    });
    try { cv.focus({ preventScroll: true }); } catch (_) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); }; stop.partie = s;                     // partie et mesure : pour les bancs d'essai seulement
    stop.mesure = () => ({ taille: DEBOUT * k0 / H, vue: (XS(W, 0) - sX - 60) / Math.max(1, vVif), v: vVif, palier }); return stop;
  }

  /* ================= Les règles illustrées ================= */
  // Une carte : la vraie scène du jeu, au ralenti, jouée par le cœur ; dessous, les boutons du jeu et le doigt. Le moment clé tombe à 1,2 s.
  // ob : [sorte, seconde du passage, réglages] ; fl : [sorte, seconde, hauteur] ; g : appuis imposés [seconde, geste, durée], sinon le geste juste du cœur.
  const LENT = .7, CLE = 1.2 * LENT;
  function carte(titre, texteC, c) {
    const T = c.T || 3, deux = c.deux; let scene = null, vue = null; const appuis = [];
    const preparer = () => {
      const p = Object.assign({}, plan(0), { n: 0, lieu: c.lieu, v: 215, e: 60, vref: 215, temps: 99, long: (c.fin || 40) * 215, ch: c.ch ? 1 : 0, glisse: !!deux }), s = creer(0, 1), v = 215, x0 = c.feu ? 0 : 1000; if (c.lieux) { p.lieux = c.lieux; p.long = 2 * (x0 + v * c.sas); } if (c.fin) p.tapis = p.long = x0 + v * c.fin;
      s.p = p; s.attente = c.feu || 0; s.m = c.m || 1; s.x = x0; s.v = v; s.f = s.i = 0; s.ch = c.ch || 0; s.serie = c.serie || 0; s.L = (c.ob || []).map(([k, t, q], i) => { const o = Object.assign({ k, i, graine: .4 }, TYPES[k], k === "trou" ? { w: 104 } : null, q); o.x = o.x0 = x0 + (v + (o.vr || 0) + (c.zone ? c.dvs || 0 : 0)) * t - o.w / 2; return o; });
      s.F = (c.fl || []).map(([k, t, y]) => ({ k, x: x0 + v * t, y })); s.H = c.rampe ? { xt: x0 + v * c.rampe - 24, wt: 48, x0: x0 + v * (c.rampe + .37), x1: x0 + v * (c.rampe + 2.4), h: RH.haut } : null; if (c.sq) { const q = sequence(c.sq[0], x0 + v * c.sq[1], v, c.sq[2] || {}, () => .4, 0); s.S = [q]; q.L.forEach(o => { o.i = s.L.length; s.L.push(o); }); } else s.S = []; s.Z = c.zone ? [{ k: c.zone[0], dv: c.zone[1], x: x0 + v * c.zone[2], w: v * c.zone[3] }] : [];
      const G = (c.g || []).slice(), fait = {}; let fin = null, h = 0;
      const note = (k, on) => { if (on) appuis.push([h, 99, k, false]); else { const a = appuis[appuis.length - 1]; if (a && a[1] === 99) { a[1] = h; a[3] = h - a[0] > .2; } } }, auto = c.sq && pilote(s, { saut: on => { note("saut", on); sauter(s, on); }, glisse: on => { note("glisse", on); glisser(s, on); }, file: d => { appuis.push([h - .06, h + .16, "file", false, d]); decaler(s, d); }, guide: z => { if (!appuis.length) appuis.push([0, 99, "guide", false]); guider(s, z); } }, o => o.rate);
      const jouerC = (s, dt) => {
        if (auto) { auto(); h += dt; pas(s, dt); s.evt.length = 0; return; }
        if (fin && h >= fin[0]) { fin[1] === "saut" ? sauter(s, false) : glisser(s, false); fin = null; }
        let a = null; if (G.length && h >= G[0][0]) a = G.shift(); else if (!c.g && !s.fini && s.sol) { const q = conseil(s, true); if (q && !fait[q.o.i] && !q.o.rate && q.dans <= .01) { fait[q.o.i] = 1; a = [0, q.t, q.t === "glisse" ? .45 : q.grand ? .42 : .1]; } }
        if (a) { if (fin) { fin[1] === "saut" ? sauter(s, false) : glisser(s, false); } a[1] === "saut" ? sauter(s, true) : glisser(s, true); fin = [h + a[2], a[1]]; appuis.push([h, h + a[2], a[1], a[2] > .2]); }
        h += dt; if (s.fini) s.t += dt; else pas(s, dt); s.evt.length = 0;
      };
      scene = jouer(null, { demo: { s, duree: T * LENT + .02, jouer: jouerC } });
    };
    const marque = (g, x, y, oui, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = oui ? "#1E9A62" : "#D2402A"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); g.lineWidth = 2.8; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (oui) { g.moveTo(x - r * .45, y); g.lineTo(x - r * .1, y + r * .4); g.lineTo(x + r * .5, y - r * .4); } else { g.moveTo(x - r * .38, y - r * .38); g.lineTo(x + r * .38, y + r * .38); g.moveTo(x + r * .38, y - r * .38); g.lineTo(x - r * .38, y + r * .38); } g.stroke(); };
    const doigt = (g, t, z) => {
      const xs = k => !deux ? 92 : k === "glisse" ? 50 : 130, on = appuis.find(a => t >= a[0] && t < a[1]), av = appuis.filter(a => a[0] <= t).pop(), ap = appuis.find(a => a[0] > t);
      g.fillStyle = "#1A0452"; g.fillRect(0, 92, 160, 28);
      const bouton = (x, w, k, coul) => { const e = on && on[2] === k; g.beginPath(); g.roundRect(x, 95, w, 22, 11); g.fillStyle = e ? coul : N; g.fill(); g.strokeStyle = coul; g.lineWidth = 1.6; g.stroke(); const X = x + (deux ? 18 : 48), d = k === "glisse" ? 1 : -1; g.fillStyle = e ? N : coul; g.beginPath(); g.moveTo(X - 6, 106 - 4 * d); g.lineTo(X + 6, 106 - 4 * d); g.lineTo(X, 106 + 5 * d); g.fill(); };
      if (deux) { bouton(6, 71, "glisse", GLISSE); bouton(83, 71, "saut", SAUTE); } else bouton(16, 128, "saut", SAUTE);
      if (!av && !ap) return; const vif = on || av, lat = vif && vif[2] === "file" && t < vif[1] + .25 ? vif : null;
      if (lat || vif && vif[2] === "guide") {                                        // le doigt file de côté, sa trace derrière lui
        const d = lat ? lat[4] : 0, u = lat ? borne((t - lat[0]) / (lat[1] - lat[0]), 0, 1) : 0, x = lat ? 80 - 26 * d + 52 * d * u : 80 - z * .55; g.fillStyle = "rgba(18,3,58,.75)"; g.fillRect(34, 93, 92, 26); g.strokeStyle = BOUGE; g.lineWidth = 5; g.lineCap = "round"; g.globalAlpha = .7; g.beginPath(); g.moveTo(lat ? 80 - 26 * d : 44, 106); g.lineTo(lat ? x : 116, 106); g.stroke(); g.globalAlpha = 1;
        for (const e of lat ? [d] : [-1, 1]) { const X = lat ? 80 + 40 * d : 80 + 44 * e; g.fillStyle = BOUGE; g.beginPath(); g.moveTo(X - 4 * e, 100); g.lineTo(X - 4 * e, 112); g.lineTo(X + 5 * e, 106); g.fill(); } g.beginPath(); g.arc(x, 106, 6.5, 0, 6.3); g.fillStyle = "#FFFBF2"; g.fill(); g.strokeStyle = "#7B4FE0"; g.lineWidth = 2.4; g.stroke(); return;
      }
      let x = xs((av || ap)[2]); if (!on && av && ap) x = mel(xs(av[2]), xs(ap[2]), borne((t - av[1]) / Math.max(.05, ap[0] - av[1]), 0, 1)); const haut = on ? 0 : borne(Math.min(av ? t - av[1] : 9, ap ? ap[0] - t : 9) / .14, 0, 1), y = 106 - 5 * haut, r = on ? 6.5 : 6.5 + 2.5 * haut;
      if (av && t - av[0] < .4) { const u = (t - av[0]) / .4; g.globalAlpha = 1 - u; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(xs(av[2]), 106, 7 + 9 * u, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
      g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = "#FFFBF2"; g.fill(); g.strokeStyle = "#7B4FE0"; g.lineWidth = 2.4; g.stroke();
      if (on && on[3]) { g.strokeStyle = N; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.arc(x, 106, 10, -1.57, -1.57 + 6.28 * borne((t - on[0]) / (on[1] - on[0]), .05, 1)); g.stroke(); }   // l'anneau se remplit tant que le doigt reste posé
    };
    return { titre, texte: texteC, dessin(g, L, HC, sec) {
      if (!scene) preparer(); const t = (sec % T) * LENT, [x0, y0, z] = c.vue || [0, 226, .425];
      g.save(); g.beginPath(); g.rect(0, 0, 160, 92); g.clip(); const e = g.getTransform().a, img = Math.floor(t * 34); if (!vue || vue.img !== img || vue.e !== e) { if (!vue || vue.e !== e) vue = { e, t: feuille(160, 92, e, () => {}) }; vue.img = img; const h = vue.t.getContext("2d"); h.setTransform(e * z, 0, 0, e * z, -x0 * z * e, -y0 * z * e); vue.q = scene(h, img / 34); }                    // vingt-quatre images par seconde suffisent à une carte
      const q = vue.q; g.drawImage(vue.t, 0, 0, 160, 92); const x = (q.x - x0) * z, y = (q.y - y0) * z;
      if (c.plus) c.plus(g, t, x, y, q.s); if (c.signe && t >= c.signe[1]) marque(g, 146, 14, c.signe[0], 9);
      const u = Math.min(sec % T, T - sec % T); if (u < .12) { g.globalAlpha = .7 * (1 - u / .12); g.fillStyle = N; g.fillRect(0, 0, 160, 92); g.globalAlpha = 1; } g.restore(); doigt(g, t, q.s.z);
    } };
  }
  const pastille = (g, m, x, y, c) => { g.beginPath(); g.roundRect(x - 21, y - 9, 42, 18, 9); g.fillStyle = N; g.fill(); g.strokeStyle = c; g.lineWidth = 1.6; g.stroke(); texte(g, m, x, y + .5, 12, c); };
  const horloge = (g, t) => { const u = borne(t / 2.6, 0, 1); g.beginPath(); g.arc(20, 20, 14, 0, 6.3); g.fillStyle = "#FFFBF2"; g.fill(); g.fillStyle = "#7BE0B0"; g.beginPath(); g.moveTo(20, 20); g.arc(20, 20, 12, -1.57 + 6.28 * (.35 + .6 * u), 4.71); g.fill(); g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.arc(20, 20, 14, 0, 6.3); g.stroke(); g.lineCap = "round"; const a = 6.28 * (.35 + .6 * u); g.beginPath(); g.moveTo(20, 20); g.lineTo(20 + 10 * Math.sin(a), 20 - 10 * Math.cos(a)); g.stroke(); };
  const HAUTE = [0, 156, .325], TRES = [0, 128, .3];
  const oui = [true, CLE + .1];
  const CARTES = [
    () => [carte("Touchez pour sauter", "Un appui bref, quand le point blanc entre dans le vert.", { lieu: "couloir", ob: [["petit", CLE]], signe: oui }),
      carte("Tenez pour aller loin", "Doigt posé plus longtemps : le saut s'allonge.", { lieu: "couloir", vue: HAUTE, ob: [["large", CLE]], signe: oui }),
      carte("Gardez vos 3 boîtes", "Un choc en fait tomber une, et une étoile s'éloigne.", { lieu: "couloir", ob: [["petit", .72, { rate: 1 }]], signe: [false, .74] }),
      carte("Arrivez avant l'heure", "Livrez les boîtes avant que l'horloge se vide.", { lieu: "couloir", fin: .95, vue: HAUTE, ob: [["petit", .5]], plus: horloge, signe: [true, 1] })],
    () => [carte("Sautez avant le vide", "Trou ou flaque : tenez, il faut un grand saut.", { lieu: "quai", vue: HAUTE, ob: [["trou", CLE]], signe: oui }),
      carte("Retouchez en l'air", "Un second appui fait un salto : plus de points.", { lieu: "quai", vue: HAUTE, ob: [["petit", CLE]], g: [[.5, "saut", .18], [.72, "saut", .1]], plus: (g, t) => { if (t > 1.02) pastille(g, "✦✦✦", 130, 14, O); } })],
    () => [carte("Glissez dessous", "Bouton de gauche, ou doigt qui file vers le bas.", { lieu: "reserve", deux: 1, ob: [["bas", CLE]], signe: oui }),
      carte("Montez au tremplin", "Rampe jaune : sautez dessus. En bas, la voie est libre.", { lieu: "reserve", deux: 1, T: 3.4, vue: TRES, rampe: .45, fl: [["or", 1.1, 160], ["or", 1.6, 160]], g: [[.44, "saut", .1]], signe: [true, 1.05] })],
    () => [carte("Changez de file", "Le doigt file à gauche ou à droite : évitez les blocs.", { lieu: "froid", deux: 1, T: 3.6, vue: HAUTE, sq: ["files", -.35, { c: 2, pas: 1 }], signe: [true, 1.05] }),
      carte("Guettez les glaçons", "Un cercle au sol : il tombe là. Sautez par-dessus.", { lieu: "froid", deux: 1, T: 3.4, vue: HAUTE, ob: [["chute", 1.3]], signe: [true, 1.45] })],
    () => [carte("Tenez la poignée", "Sautez, gardez le doigt posé, lâchez au vert.", { lieu: "toit", deux: 1, T: 3.6, vue: TRES, sq: ["rail", .3, { w: 1.35 }], signe: [true, 1.75] }),
      carte("Méfiez-vous du vent", "De face, il raccourcit le saut : partez au bord.", { lieu: "toit", deux: 1, vue: HAUTE, zone: ["vent", -46, -.5, 4], ob: [["trou", CLE]], signe: oui })],
    () => [carte("Quittez sa file", "File rouge : le chariot arrive. Filez à côté.", { lieu: "sous", deux: 1, ch: 330, T: 3.4, vue: HAUTE, sq: ["charge", -.4, { c: 1 }], signe: [true, 1.2] }),
      carte("Fuyez le chariot", "Chaque choc le rapproche. Il vous touche : perdu.", { lieu: "sous", deux: 1, ch: 330, T: 3.2, ob: [["fut", .62, { rate: 1 }]], signe: [false, .62] })],
    () => [carte("Tapez chaque latte", "Un appui par latte orange, bien en rythme.", { lieu: "tri", deux: 1, T: 3.4, vue: HAUTE, sq: ["cadence", -.75, { c: 4 }], signe: [true, 1.7] }),
      carte("Lisez le bras", "Orange, en bas : sautez. Violet, en haut : glissez.", { lieu: "tri", deux: 1, T: 3.6, ob: [["brasb", .75], ["brash", 1.7]] })],
    () => [carte("Guidez la luge", "Elle suit votre doigt : passez entre les portes.", { lieu: "neige", deux: 1, T: 3.6, vue: HAUTE, sq: ["luge", -.55, { c: 3, pas: .85 }], signe: [true, 1.75] }),
      carte("Sautez la boule", "Elle roule vers vous : partez plus tôt.", { lieu: "neige", deux: 1, ob: [["roule", CLE]], signe: oui })],
    () => [carte("Rebondissez", "Mur violet : bouton gauche. Mur orange : bouton droit.", { lieu: "heli", deux: 1, T: 3.8, vue: TRES, sq: ["murs", .2, { c: 3 }], signe: [true, 2.3] }),
      carte("Profitez de la rafale", "Dans le dos, elle vous porte : sautez plus tôt.", { lieu: "heli", deux: 1, vue: HAUTE, zone: ["vent", 50, -.5, 4], ob: [["trou", CLE]], signe: oui })],
    () => [carte("Suivez le rival", "Il change de file : faites comme lui.", { lieu: "couloir", deux: 1, T: 3.4, vue: HAUTE, sq: ["rival", -.8, { c: 1 }], signe: [true, 1] }),
      carte("Doublez-le", "Tout près de lui, au vert, écartez-vous.", { lieu: "sous", deux: 1, T: 3.2, vue: HAUTE, sq: ["rival", -.7, { c: 0 }], signe: [true, 1.1] })],
  ];
  const REPRISES = [
    c => carte("Gardez l'élan", "Des toits plus vite, un obstacle après chaque vide.", { lieu: "toit", vue: HAUTE, deux: 1, T: 3.6, ch: c, ob: [["trou", CLE], ["bas", 1.85]] }),
    c => carte("Lisez le bras à temps", "En bas : sautez. En haut : glissez. Et plus vite.", { lieu: "tri", deux: 1, T: 3.6, ch: c, ob: [["brasb", .75], ["brash", 1.6]] }),
    c => carte("Semez le chariot", "Il ne lâche plus : pas un choc.", { lieu: "sous", deux: 1, T: 3.4, vue: HAUTE, ch: c || 260, ob: [["flaque", CLE], ["bas", 1.75]] }),
    c => carte("Sautez contre le vent", "Vent de face et boules : partez au bon moment.", { lieu: "heli", deux: 1, T: 3.4, ch: c, zone: ["vent", -46, -.5, 4], ob: [["roule", CLE]] }),
    c => carte("Filez dans le froid", "Le givre accélère, les glaçons tombent plus serrés.", { lieu: "froid", deux: 1, T: 3.6, vue: HAUTE, ch: c, zone: ["glace", 38, -.5, 4], dvs: 38, ob: [["petit", .7], ["chute", 1.6]] }),
    c => carte("Partez au signal", "Quatre lieux encore. Touchez dès le vert : départ canon.", { lieu: "sous", lieux: ["sous", "toit"], sas: 1.9, vue: HAUTE, deux: 1, T: 3.4, ch: c, feu: .6, g: [[.75, "saut", .1]], signe: [true, .95] }),
  ];
  const regles = n => { n = Math.max(0, Math.floor(n) || 0); if (n < CARTES.length) return CARTES[n](); return [REPRISES[(n - CARTES.length) % REPRISES.length](plan(n).ch ? 260 : 0)]; };

  PharmacoArcadeNiveaux.haies = {
    regles,
    stats: [{ cle: "franchis", nom: "Obstacles franchis" }, { cle: "parfaits", nom: "Impulsions parfaites" }, { cle: "justesse", nom: "Passages de justesse" }, { cle: "saltos", nom: "Saltos réussis" }, { cle: "flacons", nom: "Flacons ramassés" }, { cle: "metres", nom: "Mètres parcourus" }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    jouer,
    _coeur: { enVue, TIRAGES, PART, biais, RH, FILES, bande, SEQ, quel, decaler, guider, pilote, TYPES, M, DEMI, plan, PTS, JUSTE, CANON, creer, pas, sauter, glisser, score, mult, conseil, geste, tremplin, rattraper, defi, ecart, fenetre, vol, arc, PAS },
  };
})();
