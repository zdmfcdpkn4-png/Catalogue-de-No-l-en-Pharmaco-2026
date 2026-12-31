/* Le casse-blisters, jeu de la salle d'arcade : dix ateliers, un comprimé qui rebondit, des plaquettes à percer. Contrat : outils/arcade/CONTRAT.md.
   Cœur du jeu (plaquettes, rebonds, règles, points) séparé du dessin : outils/arcade/blisters-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  // Le plan de travail à plat : x de 0 à 320, y de 12 (butée du fond) à 566 (bord où le comprimé se perd) ; le plateau glisse sur y = 522.
  const LX = 320, YT = 12, YP = 522, YF = 566, RB = 8, RA = 11.5, PITCH = 29, DT = 1 / 240, LIGNE = 392;
  const RG = { vMax: 1.3, gain: 0.016, angle: 0.98, calme: 2.4, vPlateau: 950, prolonge: 10, invite: 4, or: 8, orVie: 9, sauvetage: 3.2 };
  // Le barème, en points à multiplier par le coefficient du niveau. avant : ce que rapporte un atelier mené sans faute jusqu'à l'objectif ; prime : la prime d'objectif (elle complète toujours à 1 000) ; apres : au plus, pendant la prolongation ;
  // puis les primes de fin : rapidité, aucun comprimé perdu, beaux tirs. Sans faute : 2 500.
  const BAR = { avant: 640, prime: 840, apres: 100, temps: 380, propre: [280, 265, 250, 140, 50, 0], style: 340, plafond: 960 };
  // Ce que vaut chaque réussite, en parts (converties en vrais points par payer).
  const PT = { alveole: 10, pli: 2, serie: 1, or: 18, orRebond: 3, trait: 10, pastille: 1, rangee: 12, cinq: 8, gelule: 1, plaquette: 14, jour: 12, coup: 8, direct: 4, vise: 3, bord: 3, tenue: 8, tete: 14, net: 14 };
  // Une plaquette : centre (x, y), grille de c alvéoles sur r rangs (ou un patron de lignes, x pour une alvéole), puis ses particularités.
  const pq = (x, y, grille, o) => Object.assign({ x, y, grille }, o);
  const DESSINES = [
    { titre: "La paillasse du matin", theme: 0, genre: "percer", but: 20, v: 284, larg: 86, vies: 4, sauve: 1,
      plaq: [pq(82, 128, [5, 3], { coul: 0 }), pq(238, 128, [5, 3], { coul: 3 })] },
    { titre: "Le pilulier à deux cases", nouveau: "Les pastilles tombent : chacune dans sa case", theme: 1, genre: "ranger", but: 14, v: 320, larg: 90, vies: 5, cases: 2, chute: 1, sauve: 1,
      plaq: [pq(82, 96, [5, 2], { coul: 0 }), pq(238, 96, [5, 2], { coul: 1 }), pq(82, 172, [5, 2], { coul: 1 }), pq(238, 172, [5, 2], { coul: 0 })] },
    { titre: "Le tapis de conditionnement", nouveau: "Les plaquettes avancent : quatre échappées, c'est fini", theme: 2, genre: "vider", but: 6, v: 325, larg: 78, vies: 4, tapis: { v: 7.8, tous: 9.6, grille: [2, 2] },
      plaq: [pq(54, 130, [2, 2], { coul: 0 }), pq(160, 80, [2, 2], { coul: 3 }), pq(266, 30, [2, 2], { coul: 1 })] },
    { titre: "La chambre froide", nouveau: "Aluminium épais : il plie, puis il cède", theme: 3, genre: "percer", but: 23, v: 400, larg: 62, vies: 5, bonus: 8,
      plaq: [pq(160, 76, [9, 1], { coul: 4, pv: 1 }), pq(82, 140, [5, 2], { coul: 2, pv: 2 }), pq(238, 140, [5, 2], { coul: 4, pv: 2 })] },
    { titre: "Le semainier", nouveau: "Seul le jour allumé s'ouvre : percez dans l'ordre", theme: 4, genre: "jours", but: 4, v: 340, larg: 88, vies: 5,
      plaq: [pq(160, 130, [7, 3], { coul: 0, pas: 40, jours: 1 })] },
    { titre: "Sous le vent de la hotte", nouveau: "Le vent dévie le comprimé ; une seconde fournée arrive", theme: 5, genre: "percer", but: 36, fournees: 2, v: 460, larg: 62, vies: 4, bonus: 9, vent: { a: 300, per: 6.5, y0: 215, y1: 440 },
      plaq: [pq(160, 72, [6, 1], { coul: 2, amp: 60, per: 9 }), pq(160, 122, [7, 2], { coul: 4, pv: 2, amp: 50, per: 7, ph: 2 }), pq(160, 190, [5, 2], { coul: 1, amp: 78, per: 8, ph: 4 })] },
    { titre: "Le lot rappelé", nouveau: "Deux comprimés, et une plaquette rouge à épargner", theme: 6, genre: "percer", but: 43, fournees: 2, v: 415, larg: 66, vies: 4, bonus: 9, depart: 2,
      plaq: [pq(82, 90, [5, 3], { coul: 3 }), pq(238, 90, [5, 3], { coul: 0 }), pq(160, 196, [4, 1], { piege: 1, amp: 92, per: 8 }), pq(160, 238, [3, 1], { piege: 1, amp: 100, per: 6.4, ph: 3 })] },
    { titre: "La panne de courant", nouveau: "Plus de lumière : le comprimé éclaire votre route", theme: 7, genre: "percer", but: 42, fournees: 2, v: 470, larg: 60, vies: 4, bonus: 9, nuit: 1,
      plaq: [pq(160, 82, ["..xxxxx..", ".xxxxxxx.", "xxx...xxx", "xx.....xx"], { coul: 3, pas: 29, y: 110 }), pq(160, 178, [3, 2], { coul: 0, pv: 2 }), pq(160, 246, [7, 1], { coul: 4, pv: 2, amp: 50, per: 9 })] },
    { titre: "L'électroaimant", nouveau: "La bobine attire le comprimé, la roue tourne", theme: 8, genre: "percer", but: 50, fournees: 3, v: 465, larg: 60, vies: 4, bonus: 9, depart: 2, aimant: { x: 160, y: 166, f: 620, per: 5.5, on: 1.7 },
      plaq: [pq(160, 166, ["xxxxxxx", "xxx.xxx"], { coul: 2, w: 0.42 }), pq(42, 66, [2, 2], { coul: 0, pv: 2 }), pq(278, 66, [2, 2], { coul: 0, pv: 2 }), pq(42, 268, [2, 1], { coul: 1, pv: 2 }), pq(278, 268, [2, 1], { coul: 1, pv: 2 }), pq(160, 38, [5, 1], { coul: 3 })] },
    { titre: "La conditionneuse géante", nouveau: "Trois têtes de scellage à arrêter. Gare aux rebuts !", theme: 9, genre: "machine", but: 3, v: 405, larg: 70, vies: 4, bonus: 8, depart: 1, machine: { pv: 4, amp: 44, per: 9, pond: 6, rebut: 5.2 }, plaq: [] },
  ];
  // Par niveau : secondes données, durée d'un atelier mené sans faute, retard qui fait perdre toute la prime de rapidité, parts de beaux tirs du même atelier, toutes ses parts (mesurés par l'étalon, commande « montee »).
  const MESURES = [[75, 36, 34, 126, 300], [90, 30, 32, 84, 500], [115, 48, 40, 98, 495], [95, 43, 36, 122, 375], [135, 42, 44, 112, 295], [115, 42, 36, 122, 525], [112, 33, 32, 158, 610], [115, 28, 30, 106, 705], [115, 32, 32, 152, 890], [110, 44, 40, 80, 440]]; DESSINES.forEach((p, i) => { [p.temps, p.tv, p.tw, p.st0, p.U] = MESURES[i]; });
  // Au-delà : les ateliers reviennent en équipe de nuit, avec une règle empruntée à un autre.
  const TOURNEES = [["Le matin, à contre-vent", 0, { vent: { a: 300, per: 6, y0: 230, y1: 440 }, pv: 2, but: 24 }], ["Le tri à trois cases", 1, { cases: 3, but: 18 }], ["Le tapis en surrégime", 2, { tapis: { v: 10.5, tous: 8, grille: [3, 2] }, but: 7 }], ["La chambre froide dans le noir", 3, { nuit: 1, but: 24 }],
    ["Le semainier venté", 4, { but: 5, vent: { a: 240, per: 7, y0: 240, y1: 440 } }], ["La hotte à double comprimé", 5, { depart: 2, but: 28, fournees: 1 }], ["Le lot rappelé, seconde vague", 6, { pv: 2, but: 24, fournees: 1 }], ["La panne, suite et fin", 7, { but: 33, depart: 2, fournees: 1 }], ["L'électroaimant emballé", 8, { but: 29, fournees: 1 }], ["La conditionneuse contre-attaque", 9, { machine: { pv: 5, amp: 52, per: 7, pond: 5, rebut: 4.4 } }]];
  const OBJ = { percer: k => "Percer " + k + " alvéoles", ranger: k => "Ranger " + k + " pastilles dans la bonne case", vider: k => "Vider " + k + " plaquettes avant la trappe", jours: k => "Finir " + k + " jours, dans l'ordre", machine: k => "Arrêter les " + k + " têtes de scellage" };
  const bornes = (v, a, b) => v < a ? a : v > b ? b : v;
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      const k = n - DESSINES.length, [titre, base, plus] = TOURNEES[k % TOURNEES.length], t = Math.floor(k / TOURNEES.length), B = DESSINES[base];
      p = Object.assign({}, B, plus, { titre: titre + (t ? " " + "I".repeat(Math.min(3, t + 1)) : ""), nouveau: k < TOURNEES.length && k % 2 === 0 ? "Équipe de nuit : les règles se mélangent" : undefined });
      if (p.cases > 2) p.plaq = B.plaq.map((q, i) => Object.assign({}, q, { coul: i % p.cases }));
      p.v = Math.min(580, 455 + 9 * k); p.larg = Math.max(46, (base === 1 ? 76 : 62) - 0.8 * k); p.vies = 2; p.temps = Math.max(60, B.temps - k * 0.6); p.bonus = 9; p.sauve = 0;
      if (plus.pv) p.plaq = B.plaq.map(q => Object.assign({}, q, q.piege ? {} : { pv: 2 }));
    }
    if (n >= DESSINES.length) { const k = p.but / DESSINES[TOURNEES[(n - DESSINES.length) % TOURNEES.length][1]].but; p.tv *= k; p.tw *= k; p.st0 *= k; p.U *= k; p.temps = Math.round(p.temps * k); }
    p.n = n; p.coef = 1 + n / 2; p.k0 = -BAR.plafond * Math.log(1 - BAR.avant / BAR.plafond) / p.U * (n ? 1.03 : 1.22); p.cases = p.cases || 1; p.chute = p.chute || 0.4; p.objectif = OBJ[p.genre](p.but);
    return p;
  }
  const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  function plaquette(d) {
    const G = typeof d.grille[0] === "string" ? d.grille : Array.from({ length: d.grille[1] }, () => "x".repeat(d.grille[0])), px = d.pas || PITCH, C = G[0].length, R = G.length, A = [];
    G.forEach((l, j) => [...l].forEach((c, i) => { if (c === "x") A.push({ lx: (i - (C - 1) / 2) * px, ly: (j - (R - 1) / 2) * PITCH, c: i, r: j, pv: d.pv || 1, max: d.pv || 1, choc: -9 }); }));
    return { x0: d.x, x: d.x, y: d.y, ang: 0, w: d.w || 0, amp: d.amp || 0, per: d.per || 1, ph: d.ph || 0, v: d.v || 0, vers: d.vers, coul: d.coul || 0, piege: !!d.piege, jours: !!d.jours, A, n: A.length, larg: (C - 1) * px + 34, haut: (R - 1) * PITCH + 34, ray: Math.hypot((C - 1) * px, (R - 1) * PITCH) / 2 + RA + RB + 2, volee: 0, voleeId: -1, version: 0, C, R, pas: px };
  }
  // Même épreuve pour tous à un niveau donné. Un flux par sorte de hasard (rebonds, gélules, pastilles, or, tapis), pour que ce que fait le joueur ne décale pas le reste.
  const TIRAGES = [3, 0, 5, 4, 5, 4, 4, 4, 3, 0];
  const tirage = n => typeof PharmacoSocle !== "undefined" && PharmacoSocle.graineNiveau ? PharmacoSocle.graineNiveau("blisters", n, TIRAGES[n]) : 1 + n;
  function creer(p, graine) {
    const g0 = graine || tirage(p.n), flux = k => mulberry(g0 + k * 7919), s = { p, h: flux(0), hb: flux(1), hp: flux(2), ho: flux(3), ht: flux(4), t: 0, reste: p.temps, x: LX / 2, cx: LX / 2, dir: 0, vk: 0, larg: p.larg, vies: p.vies, billes: [], plaq: [], past: [], evts: [],
      fait: 0, pts: 0, vu: 0, pre: 0, apres: 0, parts: 0, style: 0, primes: null, fournee: 1, suite: 0, directs: 0, serie: 0, volee: 0, vides: 0, touches: 0, cinq: 0, fini: false, reussi: false, panne: "", perdus: 0, echap: 0, jour: 0, rouges: 0, largeT: 0, collantT: 0, perceT: 0, filet: 0, orT: 2, or: null, spawn: 3, gel: 0, nbGel: 0, venta: 0, aimantOn: 0, acc: 0, renvois: 0,
      st: { alveoles: 0, plaquettes: 0, traits: 0, visees: 0, rangees: 0, serie: 0 } };
    for (const d of p.plaq) s.plaq.push(garnir(s, plaquette(d)));
    if (p.machine) s.machine = { x: LX / 2, y: 58, dw: 112, bas: 86, t: 0, pondT: 2.2, rebutT: 4, lane: 0, tetes: [-74, 0, 74].map(dx => ({ dx, pv: p.machine.pv, max: p.machine.pv, choc: -9 })) };
    s.total = s.plaq.reduce((a, q) => a + (q.piege ? 0 : q.n), 0); servir(s);
    return s;
  }
  // Les gélules sont cachées dans des alvéoles fixes, marquées d'un point : une toutes les p.bonus alvéoles, chacune son tour.
  const GELULES = ["large", "double", "filet", "perce"];
  function garnir(s, q) { if (s.p.bonus && !q.piege) for (const a of q.A) if ((s.gel++ + 3) % s.p.bonus === 0) a.bonus = GELULES[s.nbGel++ % 4]; return q; }
  function servir(s) { s.billes.push({ x: s.x, y: YP - RB, vx: 0, vy: 0, v: s.p.v, touches: 0, colle: true, tc: 0, calme: 0, chocs: 0, saut: 0, rot: 0, sansPlateau: 0, direct: false }); s.volee++; s.serie = 0; }
  const dire = (s, k, x, y, v) => s.evts.push({ k, x, y, v });
  const monde = (q, a) => { if (!q.ang) return [q.x + a.lx, q.y + a.ly]; const c = Math.cos(q.ang), i = Math.sin(q.ang); return [q.x + a.lx * c - a.ly * i, q.y + a.lx * i + a.ly * c]; };
  const ouvrable = (s, q, a) => a.pv > 0 && (!q.jours || a.c === s.jour);
  const vivantes = s => s.plaq.reduce((n, q) => n + (q.piege ? 0 : q.A.reduce((k, a) => k + (a.pv > 0), 0)), 0);
  const avance = s => { const m = s.machine; if (m) { const T = m.tetes.reduce((a, t) => a + t.max, 0); return m.tetes.reduce((a, t) => a + t.max - t.pv, 0) / T; } return Math.min(1, (s.p.genre === "jours" ? s.sousJour || 0 : s.fait) / s.p.but); };
  // Le barème (s.pts, sans arrondi). Chaque réussite rapporte, un peu moins à mesure qu'on approche de 1 000 ; pendant la prolongation, un peu encore. Rend ce que gagne le score affiché.
  function payer(s, u, style) {
    const c = s.p.coef; if (style) s.style += u;
    if (s.reussi) { const g = Math.min(u * s.p.k0 * c * 0.5, BAR.apres * c - s.apres); s.apres += g; s.pts += g; return verser(s); }
    s.parts += u; const g = u * s.p.k0 * c * Math.max(0, 1 - s.pre / BAR.plafond); s.pts += g; s.pre = s.pts / c; return verser(s);
  }
  // Le score affiché et rendu (s.vu), à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : à chaque réussite, il rejoint les neuf dixièmes de ce que vaut
  // déjà l'atelier, objectif, rapidité et propreté comprises ; la fin paie le reste. Il ne redescend jamais, même niveau manqué.
  // La part promise de l'objectif et des primes s'ouvre avec les renvois du joueur (`adresse`) : un plateau immobile, ou agité au hasard, n'en touche presque rien.
  const PART = 0.9, adresse = (s, k) => Math.pow(Math.min(1, s.renvois / ((s.p.n ? 8 : 11) * (k || 1))), 2);
  function verser(s) { const d = Math.floor(s.fini ? total(s) : PART * (s.pts + (enVue(s) - s.pts) * adresse(s, 0.75))) - s.vu; if (d <= 0) return 0; s.vu += d; return d; }
  const BOUT = [1, 0.96, 1, 0.95, 1, 0.91, 0.91]; // passé la troisième étoile (2 000), la part des points qui compte encore, par niveau : la quatrième se mérite
  const haute = (n, y) => y > 2000 ? 2000 + (y - 2000) * (BOUT[n] || 1) : y;
  // Les primes de fin, l'une après l'autre : au-delà de 2 000, chacune ne verse plus que sa part `BOUT`. 
  const doser = (s, L) => { const c = s.p.coef; let t = s.pts; return L.map(([mot, g]) => { const libre = Math.max(0, 2000 * c - t), v = g > libre ? libre + (g - libre) * (BOUT[s.p.n] || 1) : g; t += v; return [mot, v]; }).filter(q => q[1] > 0); };
  const total = s => Math.min(3000 * s.p.coef, s.pts + (s.primes || []).reduce((a, q) => a + q[1], 0)), score = s => s.vu;
  // Ce que la fin paie vraiment : chaque prime garde sa part de ce qui restait à verser. Le score d'avant les primes, leurs lignes et le score rendu font une seule somme.
  function solder(s) { const L = s.primes, tot = L.reduce((a, q) => a + q[1], 0), du = verser(s); let r = du; L.forEach(q => { q[1] = Math.min(r, Math.floor(du * q[1] / Math.max(tot, du, 1))); r -= q[1]; }); if (r > L.length || !L.length) L.unshift(["Objectif atteint", r]); else L[0][1] += r; s.primes = L.filter(q => q[1] > 0); }   // jamais plus que sa prime : le surplus revient à l'objectif
  const avantPrimes = s => s.vu - (s.primes || []).reduce((a, q) => a + q[1], 0);
  // Les primes de fin sont entières à partir de huit renvois (onze au premier niveau) : un plateau posé là ou agité au hasard, qu'un seul comprimé chanceux ferait gagner, n'en tire presque rien.
  const prime = s => Math.max((BAR.prime + (s.p.genre === "percer" ? 0 : 60)) * s.p.coef, 1000 * s.p.coef - s.pts);
  function primes(s) {
    const p = s.p, k = adresse(s), h = v => v * k * p.coef, f = s.perdus + (s.rouges >> 2), fp = Math.min(s.perdus + s.rouges / 4, BAR.propre.length - 1), i = Math.floor(fp), pr = BAR.propre;
    return [["Rapidité, " + Math.round(s.tOk) + " s", h(BAR.temps * bornes(1 - (s.tOk - p.tv) / p.tw, 0, 1.1))], [f ? f + (f > 1 ? " maladresses" : " maladresse") : "Aucun comprimé perdu", h(pr[i] + (fp - i) * ((pr[i + 1] || 0) - pr[i]))], ["Beaux tirs", h(BAR.style * Math.min(1, s.style / p.st0))]].filter(q => q[1] > 0);
  }
  // Ce que montrent les étoiles pendant la partie : les points acquis, plus la part déjà gagnée des primes attendues au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, les points acquis.
  function enVue(s) {
    if (s.fini) return score(s); const p = s.p, x = s.reussi ? 1 : Math.min(0.99, avance(s)), y = Math.max(x, 0.1);
    return Math.min(3000 * p.coef, p.coef * haute(p.n, 1 / p.coef * (s.pts + x * primes({ p, renvois: s.renvois / y, perdus: s.perdus, rouges: s.rouges, tOk: s.reussi ? s.tOk : s.t + (1 - x) * (p.tv + 0.3 * p.tw), style: s.style / y }).reduce((a, q) => a + q[1], s.reussi ? 0 : prime(s)))));
  }

  function filer(b, min) {                                                       // jamais à l'horizontale, jamais tout à fait à la verticale
    const n = Math.hypot(b.vx, b.vy) || 1; let ux = b.vx / n, uy = b.vy / n; const sy = uy < 0 ? -1 : 1, sx = ux < 0 ? -1 : 1;
    if (Math.abs(uy) < min) { uy = sy * min; ux = sx * Math.sqrt(1 - min * min); }
    if (Math.abs(ux) < 0.05) { ux = sx * 0.05; uy = sy * Math.sqrt(1 - 0.0025); }
    b.vx = ux * b.v; b.vy = uy * b.v;
  }
  function renvoi(b, nx, ny) { const d = b.vx * nx + b.vy * ny; if (d >= 0) return false; b.vx -= 2 * d * nx; b.vy -= 2 * d * ny; filer(b, 0.34); return true; }
  function gagner(s, q, a, x, y, b) {                                            // une alvéole cède
    s.st.alveoles++; s.serie++; s.st.serie = Math.max(s.st.serie, s.serie); q.version++;
    if (q.voleeId !== s.volee) { q.voleeId = s.volee; q.volee = 0; } q.volee++;
    { const e = PT.serie * Math.min(6, s.serie - 1); dire(s, "perce", x, y, { serie: s.serie, coul: q.coul, g: payer(s, PT.alveole + e) }); }
    if (s.serie % 5 === 0) dire(s, "serie", x, y, s.serie);
    if (s.or && s.or.a === a) { const d = b && b.direct; if (d) s.st.visees++; dire(s, "or", x, y, { d, g: payer(s, d ? PT.or : PT.orRebond, d) }); s.or = null; s.orT = 3; }
    else if (b && b.direct && b.touches && ++s.directs) dire(s, "vise", x, y, payer(s, PT.vise, true));
    if (b) b.direct = false;
    s.touches = 0;
    if (s.p.genre === "percer") s.fait++;
    if (a.bonus) s.past.push({ x, y, v: 118, bonus: a.bonus, coul: 0, r: 0 });
    else if ((a.c * 3 + a.r * 5) % 10 < s.p.chute * 10 && s.past.length < 6) s.past.push({ x, y, v: 116, coul: q.coul, r: a.c });
    if (q.A.every(z => z.pv <= 0)) {
      q.vide = true; s.st.plaquettes++; s.vides++; if (s.p.genre === "vider") s.fait++;
      const trait = q.volee >= Math.min(3, q.n); if (trait) s.st.traits++; const u = s.p.genre === "vider" ? PT.plaquette : 0; dire(s, trait ? "trait" : "vide", q.x, q.y, { q, g: u || trait ? payer(s, u + (trait ? PT.trait : 0)) : 0 });
    }
    if (q.jours && q.A.every(z => z.c !== s.jour || z.pv <= 0)) { s.fait++; s.jour++; dire(s, "jour", x, y, { k: s.jour, g: payer(s, PT.jour) }); if (s.jour >= q.C && s.fait < s.p.but) s.jour = 0; }
    if (q.jours) s.sousJour = s.fait + q.A.filter(z => z.c === s.jour && z.pv <= 0).length / q.R;
  }
  function toucher(s, b, q, a, x, y, nx, ny) {
    const perce = s.perceT > 0;
    if (q.piege) { renvoi(b, nx, ny); a.pv = 0; q.version++; s.rouges++; s.reste = Math.max(0.5, s.reste - 4); s.serie = 0; b.calme = 0; dire(s, "rouge", x, y); if (q.A.every(z => z.pv <= 0)) q.vide = true; return; }
    if (!ouvrable(s, q, a)) { if (b.saut > 0) return; renvoi(b, nx, ny); b.chocs++; if (s.t - a.choc > 0.2) { a.choc = s.t; dire(s, "refus", x, y); } return; }
    if (!perce) renvoi(b, nx, ny); b.calme = 0; b.saut = 0; a.choc = s.t; a.pv -= perce ? a.pv : 1;
    if (a.pv > 0) { q.version++; dire(s, "plie", x, y, payer(s, PT.pli)); s.touches = 0; } else gagner(s, q, a, x, y, b);
  }
  function viser(s, b) {                                                         // l'alvéole utile la plus proche de la route du comprimé
    let best = null, bd = 9; const a0 = Math.atan2(b.vx, -b.vy);
    for (const q of s.plaq) if (!q.piege && !q.vide) for (const a of q.A) if (ouvrable(s, q, a)) { const [x, y] = monde(q, a); if (y > YP - 80) continue; const an = Math.atan2(x - b.x, b.y - y), d = Math.abs(an - a0); if (d < bd) { bd = d; best = an; } }
    if (s.machine) for (const t of s.machine.tetes) if (t.pv > 0) { const an = Math.atan2(s.machine.x + t.dx - b.x, b.y - s.machine.bas - 8), d = Math.abs(an - a0); if (d < bd) { bd = d; best = an; } }
    return best;
  }
  // L'angle du départ ne dépend que de l'endroit touché, du milieu (tout droit, ou presque) au bord (très de côté) : le même geste donne toujours le même tir.
  const angleDe = u => { const a = u * RG.angle; return Math.abs(a) < 0.05 ? (a < 0 ? -0.05 : 0.05) : a; };
  function plateau(s, b) {
    const demi = s.larg / 2 + 5, u = bornes((b.x - s.x) / demi, -1, 1); b.touches++; s.renvois++; b.v = s.p.v * Math.min(RG.vMax, 1 + RG.gain * b.touches);
    const an0 = angleDe(u); let an = an0;
    b.vx = Math.sin(an) * b.v; b.vy = -Math.cos(an) * b.v; b.y = YP - RB; s.touches++;
    // Rien percé depuis trois renvois : le guide optique corrige un peu la route, pour que la dernière alvéole reste à portée.
    if (s.touches > 3) { const c = viser(s, b), m = Math.min(0.2, 0.05 * (s.touches - 2)); if (c !== null) { const d = bornes(c - an, -m, m); an += d; b.vx = Math.sin(an) * b.v; b.vy = -Math.cos(an) * b.v; b.guide = 0.6; } }
    filer(b, 0.4); b.calme = 0; b.saut = 0; b.direct = true; b.sansPlateau = 0; s.volee++; s.serie = 0; dire(s, "plateau", b.x, YP, u);
    s.suite++; if (Math.abs(u) > 0.6 && s.suite > 1) dire(s, "rattrape", b.x, YP, payer(s, PT.bord, true)); if (s.suite % 8 === 0) dire(s, "tenue", b.x, YP, { k: s.suite, g: payer(s, PT.tenue, true) });
  }
  function lancer(s) { const b = s.billes.find(b => b.colle); if (!b || b.tc < 0.25) return; s.attend = false; const a = visee(b); b.colle = false; b.vx = Math.sin(a) * b.v; b.vy = -Math.cos(a) * b.v; b.t0 = s.t; b.direct = true; filer(b, 0.4); dire(s, "lance", b.x, b.y); if (s.p.depart > 1 && !s.double) { s.double = true; dedoubler(s, b); } }
  const visee = b => Math.sin(b.tc * 2.1) * 0.75;
  function dedoubler(s, b) { if (s.billes.length >= 3) return; const n = Object.assign({}, b, { rot: 0 }), a = Math.atan2(b.vx, -b.vy) + (b.vx > 0 ? -0.5 : 0.5); n.vx = Math.sin(a) * n.v; n.vy = -Math.cos(a) * n.v * (b.vy > 0 ? -1 : 1); filer(n, 0.4); s.billes.push(n); }

  function attraper(s, o) {
    const demi = s.larg / 2 + 4, u = (o.x - s.x + demi) / (2 * demi);
    if (o.rebut) { s.largeT = 0; s.petitT = 5; s.serie = 0; dire(s, "rebut", o.x, YP); return; }
    if (o.bonus) {
      const k = o.bonus; dire(s, "bonus", o.x, YP, { k, g: payer(s, PT.gelule) });
      if (k === "large") s.largeT = 12; else if (k === "perce") s.perceT = 4.5; else if (k === "filet") s.filet = Math.min(2, s.filet + 1); else { const b = s.billes.find(b => !b.colle); if (b) dedoubler(s, b); }
      return;
    }
    if (s.p.cases === 1) { s.st.rangees++; dire(s, "range", o.x, YP, { ok: 1, coul: o.coul, g: payer(s, PT.pastille) }); return; }
    const c = bornes(Math.floor(u * s.p.cases), 0, s.p.cases - 1);
    if (c === o.coul) { s.st.rangees++; s.cinq++; const g = payer(s, PT.rangee); if (s.cinq % 5 === 0) dire(s, "cinq", o.x, YP, { k: s.cinq, g: payer(s, PT.cinq, true) }); if (s.p.genre === "ranger") s.fait++; dire(s, "range", o.x, YP, { ok: 1, coul: o.coul, c, g }); }
    else { s.cinq = 0; dire(s, "range", o.x, YP, { ok: 0, coul: o.coul, c }); }
  }
  function entrer(s, d) { const q = garnir(s, plaquette(d)); q.y = -40; q.vers = d.y; s.plaq.push(q); return q; }
  function fin(s, reussi, panne) { if (s.fini) return; s.fini = true; s.panne = panne || ""; if (reussi) { s.primes = doser(s, primes(s)); solder(s); } dire(s, "fin", s.x, YP, reussi); }

  function unPas(s) {
    if (s.fini) return; const p = s.p, dt = DT; if (!s.attend) { s.t += dt; s.reste -= dt; }
    /* le plateau */
    if (s.dir) { s.vk = Math.min(640, s.vk + 2600 * dt); s.cx += s.dir * s.vk * dt; } else s.vk = 190;
    const but = p.larg * (s.largeT > 0 ? 1.4 : s.petitT > 0 ? 0.68 : 1); s.larg += bornes(but - s.larg, -90 * dt, 90 * dt); s.largeT -= dt; s.petitT -= dt; s.perceT -= dt;
    const m = s.larg / 2 - 2; s.cx = bornes(s.cx, m, LX - m); s.x = bornes(s.x + bornes(s.cx - s.x, -RG.vPlateau * dt, RG.vPlateau * dt), m, LX - m);
    if (s.attend) { const b = s.billes[0]; b.x = s.x; b.tc += dt; return; }       // la page attend le premier geste : ni chrono, ni tapis, ni lancer d'office
    /* les plaquettes */
    for (const q of s.plaq) {
      if (q.amp) q.x = q.x0 + q.amp * Math.sin((s.t / q.per) * 6.2832 + q.ph); if (q.w) q.ang += q.w * dt;
      if (q.vers !== undefined && q.y < q.vers) q.y = Math.min(q.vers, q.y + 95 * dt); else if (q.v) q.y += q.v * dt;
      if (q.v && !q.vide && q.y + q.haut / 2 - 6 > LIGNE) { q.vide = q.perdue = true; s.echap++; s.serie = 0; if (s.machine) s.reste -= 3; dire(s, "echappe", q.x, q.y, s.echap); if (!s.machine && s.echap >= 4) return fin(s, false, "quatre plaquettes échappées"); }
    }
    if (s.plaq.some(q => q.vide)) s.plaq = s.plaq.filter(q => !q.vide);
    if (p.tapis) for (const q of s.plaq) if (!q.v) q.v = p.tapis.v;
    if (p.tapis && !s.reussi) {
      s.spawn -= dt; if (s.spawn <= 0 || !s.plaq.length) { const L = [54, 160, 266].filter(x => s.plaq.every(q => Math.abs(q.x - x) > 40 || q.y > 74)); if (L.length) { const x = L[Math.floor(s.ht() * L.length)]; const q = entrer(s, pq(x, 40, p.tapis.grille, { coul: [0, 3, 1, 4][Math.floor(s.ht() * 4)], v: p.tapis.v })); q.y = -20; s.spawn = p.tapis.tous; } else s.spawn = 0.5; }
    }
    if (p.genre === "ranger" && !s.reussi && s.plaq.length < 3 && vivantes(s) < 12) { const c = Math.floor(s.ht() * p.cases), y = s.plaq.some(q => (q.vers || q.y) < 130) ? 172 : 96; entrer(s, pq(82, y, [5, 2], { coul: c })); entrer(s, pq(238, y, [5, 2], { coul: (c + 1) % p.cases })); }
    // La seconde fournée : quand il ne reste presque rien, les plaquettes sont remplacées par les mêmes, pleines.
    if (p.fournees > s.fournee && !s.reussi && vivantes(s) <= 8) { s.fournee++; s.plaq = s.plaq.filter(q => q.piege); s.or = null; p.plaq.forEach(d => { if (!d.piege) entrer(s, d); }); dire(s, "fournee", LX / 2, 100); }
    if (p.vent) { const c = Math.sin(s.t / p.vent.per * 6.2832); s.venta = bornes(c * 2.2, -1, 1); }
    if (p.aimant) { const u = s.t % p.aimant.per, on = u > p.aimant.per - p.aimant.on; if (on && !s.aimantOn) dire(s, "aimant", p.aimant.x, p.aimant.y); s.aimantOn = on ? 1 : 0; s.aimantU = u / (p.aimant.per - p.aimant.on); }
    const M = s.machine;
    if (M && !s.reussi) {
      const morts = M.tetes.filter(t => t.pv <= 0).length, vit = 1 + 0.25 * morts; M.t += dt * vit; M.x = LX / 2 + p.machine.amp * Math.sin(M.t / p.machine.per * 6.2832);
      M.pondT -= dt * vit; if (M.pondT <= 0) { M.pondT = p.machine.pond; if (s.plaq.length < 5) { const x = [58, 160, 262][M.lane++ % 3], q = plaquette(pq(x, 104, [3, 1], { coul: [0, 1, 4][M.lane % 3], pv: 1, v: 13 })); garnir(s, q); s.plaq.push(q); dire(s, "pond", x, 104); } }
      M.rebutT -= dt * vit; if (M.rebutT <= 0) { M.rebutT = p.machine.rebut; const v = M.tetes.filter(t => t.pv > 0), t = v[Math.floor(s.ht() * v.length)]; s.past.push({ x: bornes(M.x + t.dx, 16, LX - 16), y: M.bas + 16, v: 150, rebut: 1, r: 0, coul: 0 }); }
    }
    /* l'alvéole d'or : une à la fois, quelques secondes */
    s.orT -= dt; if (s.or && (s.or.q.vide || s.or.a.pv <= 0)) s.or = null;
    if (s.orT <= 0 && !p.machine) { if (s.or) { s.or = null; s.orT = 3; } else { const L = []; for (const q of s.plaq) if (!q.piege) for (const a of q.A) if (ouvrable(s, q, a) && monde(q, a)[1] > YT + 10 && !q.A.some(z => z.pv > 0 && z.c === a.c && z.r > a.r)) L.push({ q, a }); if (L.length) { s.or = L[Math.floor(s.ho() * L.length)]; dire(s, "dore", 0, 0); } s.orT = RG.orVie; } }
    /* les pastilles */
    for (const o of s.past) { const y0 = o.y; o.y += o.v * dt; if (y0 < YP - 5 && o.y >= YP - 5 && Math.abs(o.x - s.x) < s.larg / 2 + 4) { o.fin = 1; attraper(s, o); } else if (o.y > YF) { o.fin = 1; if (o.rebut) dire(s, "esquive", o.x, YF); } }
    if (s.past.some(o => o.fin)) s.past = s.past.filter(o => !o.fin);
    /* les comprimés */
    for (const b of s.billes) {
      if (b.colle) { b.x = s.x; b.y = YP - RB; b.tc += dt; b.tv = (b.tv || 0) + dt; if (b.tv > RG.invite) lancer(s); continue; }
      if (!b.calme) b.chocs = 0; b.calme += dt; b.guide = Math.max(0, (b.guide || 0) - dt); b.sansPlateau += dt;
      let ax = 0, ay = 0;
      if (p.vent && b.y > p.vent.y0 && b.y < p.vent.y1) ax += s.venta * p.vent.a;
      if (s.aimantOn) { const dx = p.aimant.x - b.x, dy = p.aimant.y - b.y, d = Math.hypot(dx, dy); if (d < 190 && d > 20) { ax += dx / d * p.aimant.f; ay += dy / d * p.aimant.f; } }
      if (ax || ay) { b.vx += ax * dt; b.vy += ay * dt; const n = b.v / Math.hypot(b.vx, b.vy); b.vx *= n; b.vy *= n; }
      // Route trop plate, ou comprimé qui tourne en rond sans rien percer : une bouffée d'air le ramène vers le plateau, par-dessus les plaquettes fermées.
      if (!b.saut && (b.calme > 4.5 || (b.calme > RG.calme && b.chocs > 3))) { b.saut = 1; dire(s, "souffle", b.x, b.y); }
      const plat = Math.abs(b.vy) < 0.3 * b.v; if (plat || (b.saut && b.vy < 0.75 * b.v)) { const sens = b.saut || Math.abs(b.vy) < 0.02 * b.v ? 1 : Math.sign(b.vy), g = (b.saut ? 3.4 : 2.6) * b.v * dt; b.vy += sens * g; const n = b.v / Math.hypot(b.vx, b.vy); b.vx *= n; b.vy *= n; }
      const y0 = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx * dt / RB;
      for (const q of s.plaq) {
        if (q.vide || Math.abs(b.x - q.x) > q.ray || Math.abs(b.y - q.y) > q.ray) continue;
        const c = Math.cos(q.ang), i = Math.sin(q.ang), dx = b.x - q.x, dy = b.y - q.y, lx = dx * c + dy * i, ly = -dx * i + dy * c; let pris = null, pd = RA + RB;
        for (const a of q.A) if (a.pv > 0) { const d = Math.hypot(lx - a.lx, ly - a.ly); if (d < pd) { pd = d; pris = a; } }
        if (pris) { const d = pd || 1, nx0 = (lx - pris.lx) / d, ny0 = (ly - pris.ly) / d, nx = nx0 * c - ny0 * i, ny = nx0 * i + ny0 * c, W = monde(q, pris); toucher(s, b, q, pris, W[0], W[1], nx, ny); if (!b.saut && s.perceT <= 0) { b.x += nx * (RA + RB - pd); b.y += ny * (RA + RB - pd); } }
      }
      if (M) {
        const cx = bornes(b.x, M.x - M.dw, M.x + M.dw), cy = bornes(b.y, YT, M.bas), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
        if (d < RB) { if (d < 0.001) { b.y = M.bas + RB; b.vy = Math.abs(b.vy); filer(b, 0.34); } else { renvoi(b, dx / d, dy / d); b.x += dx / d * (RB - d); b.y += dy / d * (RB - d); } b.chocs++; if (s.t - (M.choc || 0) > 0.2) { M.choc = s.t; dire(s, "tole", b.x, b.y); } }
        for (const t of M.tetes) if (t.pv > 0) { const tx = M.x + t.dx, ty = M.bas + 8, ex = b.x - tx, ey = b.y - ty, e = Math.hypot(ex, ey); if (e < 16 + RB && e > 0) { renvoi(b, ex / e, ey / e); b.x = tx + ex / e * (16 + RB); b.y = ty + ey / e * (16 + RB); b.calme = 0; s.touches = 0; if (s.t - t.choc > 0.25) { t.choc = s.t; t.pv--; s.serie++; s.st.serie = Math.max(s.st.serie, s.serie); if (b.direct) dire(s, "adresse", tx, ty, payer(s, PT.direct, true)); b.direct = false; if (t.pv <= 0) { s.fait++; dire(s, "tete", tx, ty, { k: s.fait, g: payer(s, PT.coup + PT.tete) }); } else dire(s, "coup", tx, ty, payer(s, PT.coup)); } } }
      }
      if (b.x < RB) { b.x = RB; if (b.vx < 0) { b.vx = -b.vx; b.chocs++; b.direct = false; dire(s, "bord", 0, b.y); } } else if (b.x > LX - RB) { b.x = LX - RB; if (b.vx > 0) { b.vx = -b.vx; b.chocs++; b.direct = false; dire(s, "bord", LX, b.y); } }
      if (b.y < YT + RB) { b.y = YT + RB; if (b.vy < 0) { b.vy = -b.vy; b.chocs++; filer(b, 0.34); dire(s, "bord", b.x, YT); } }
      if (b.vy > 0 && b.y >= YP - RB && y0 < YP - RB + 7 && Math.abs(b.x - s.x) <= s.larg / 2 + RB * 0.6) plateau(s, b);
      if (b.y > YF) {
        if (s.filet > 0) { s.filet--; b.y = YF; b.vy = -Math.abs(b.vy); b.calme = 0; b.direct = false; filer(b, 0.5); dire(s, "filet", b.x, YF); }
        else if (p.sauve && !b.touches && s.t - b.t0 < RG.sauvetage) { b.fin = 1; s.offert = 1; }
        else b.fin = 1;
      }
    }
    if (s.billes.some(b => b.fin)) {
      s.billes = s.billes.filter(b => !b.fin);
      if (!s.billes.length) {
        if (s.reussi) return fin(s, true);
        if (s.offert) { s.offert = 0; p.sauve = 0; servir(s); dire(s, "offert", s.x, YP); }
        else { s.vies--; s.perdus++; s.suite = 0; s.perceT = 0; dire(s, "perdu", s.x, YF, s.vies); if (s.vies <= 0) return fin(s, false, "plus de comprimé"); servir(s); }
      } else dire(s, "tombe", s.x, YF);
    }
    /* l'objectif et la fin */
    if (!s.reussi && avance(s) >= 0.9999) {
      const g = prime(s), r = Math.max(0, s.reste); s.pts += g; s.reussi = true; s.tOk = s.t;
      dire(s, "reussi", LX / 2, 260, { r: Math.floor(r), g: verser(s) }); s.reste = p.genre === "percer" ? RG.prolonge : 1.1;
    }
    if (s.reussi && p.genre === "percer" && !vivantes(s)) { dire(s, "net", LX / 2, 200, payer(s, PT.net)); return fin(s, true); }
    if (s.reste <= 0) return fin(s, s.reussi, s.reussi ? "" : "temps écoulé");
  }
  function pas(s, dt) { s.acc = Math.min(s.acc + dt, 0.5); while (s.acc >= DT && !s.fini) { s.acc -= DT; unPas(s); } }
  const coeur = { TIRAGES, tirage, BAR, LX, YT, YP, YF, RB, RA, LIGNE, plan, creer, unPas, pas, lancer, visee, score, avantPrimes, enVue, avance, monde, ouvrable, vivantes, angleDe, mulberry, RG, PT, NB: DESSINES.length };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }

  /* ================= Le dessin ================= */
  const { N, Y, O, P, G, W, monter, boucle, texte, trait, vib } = PharmacoSocle, CR = "#FFFBF2", H = 620, HAUT = 44, FOND = 164, DEV = 550, LONG = 560;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, ""), LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";
  const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  // Le plan de travail fuit vers le mur : le bord du fond est aux quatre cinquièmes du bord proche.
  const fuite = y => 1 + 0.25 * (1 - y / LONG), ech = y => 1.06 / fuite(y), px = (x, y) => W / 2 + (x - LX / 2) * ech(y), py = (y, z) => FOND + DEV / 1.25 - DEV * (1 - y / LONG) / fuite(y) - (z || 0) * ech(y), aplat = y => DEV / LONG / Math.pow(fuite(y), 2);
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hexa = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), teinte = (c, u) => { const v = hexa(c).map(x => Math.round(u < 0 ? x * (1 + u) : x + (255 - x) * u)); return "rgb(" + v + ")"; }, voile = (c, a) => "rgba(" + hexa(c) + "," + a + ")";
  const COUL = ["#EC7739", "#3E9B76", "#9A7BE8", "#ECC94F", "#4FA8E0", "#D8402B"], FETE = [Y, O, P, "#7BE0B0", "#B9A6F0"], JOURS = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"];
  const THEMES = [
    { sol: ["#2F6F76", "#4C9298"], rail: "#D9C9A6", vif: "#FFC870" }, { sol: ["#6B4024", "#A56A3C"], rail: "#E0B070", vif: "#FFB45A" }, { sol: ["#26262F", "#41414E"], rail: "#EC9A39", vif: "#FFA63D" },
    { sol: ["#235B8A", "#4F96C4"], rail: "#D8F0FF", vif: "#BFEBFF" }, { sol: ["#3E2F86", "#6A57B8"], rail: "#E5D8FF", vif: "#FFD98A" }, { sol: ["#4C6272", "#8199A8"], rail: "#EAF6FA", vif: "#B8F4FF" },
    { sol: ["#4B343C", "#7A5358"], rail: "#E8E0D8", vif: "#FF7A5C" }, { sol: ["#141B3C", "#26305C"], rail: "#5C6AA0", vif: "#9FC0FF" }, { sol: ["#1F2F35", "#3B5560"], rail: "#D08A4A", vif: "#B58CFF" }, { sol: ["#38291F", "#6B4C34"], rail: "#E8B23C", vif: "#FFB02E" },
  ];
  const quad = (g, x0, y0, x1, y1, z) => { g.beginPath(); g.moveTo(px(x0, y0), py(y0, z)); g.lineTo(px(x1, y0), py(y0, z)); g.lineTo(px(x1, y1), py(y1, z)); g.lineTo(px(x0, y1), py(y1, z)); g.closePath(); };
  const poly = (g, L) => { g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const deg = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return q; };
  const rond = (g, x, y, r, L) => { const q = g.createRadialGradient(x, y, 0, x, y, r); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const lueurF = (g, x, y, r, c, a) => { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = rond(g, x, y, r, [voile(c, a), voile(c, a * 0.35), voile(c, 0)]); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  const faisceau = (g, L, c, a, y0, y1) => { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, y0, 0, y1, [voile(c, a), voile(c, 0)]); poly(g, L); g.fill(); g.restore(); };
  const flacon = (g, x, y, w, h, c, type) => {                                   // verrerie de l'arrière-plan : verre, liquide, reflet
    g.save(); g.translate(x, y); const T = () => { g.beginPath(); if (type === 1) { g.moveTo(-w * 0.16, -h); g.lineTo(w * 0.16, -h); g.lineTo(w * 0.16, -h * 0.62); g.lineTo(w * 0.5, -2); g.quadraticCurveTo(w * 0.5, 0, w * 0.42, 0); g.lineTo(-w * 0.42, 0); g.quadraticCurveTo(-w * 0.5, 0, -w * 0.5, -2); g.lineTo(-w * 0.16, -h * 0.62); } else g.roundRect(-w / 2, -h * 0.8, w, h * 0.8, w * 0.2); g.closePath(); };
    T(); g.fillStyle = "rgba(230,245,255,.35)"; g.fill(); g.save(); T(); g.clip(); g.fillStyle = deg(g, -w / 2, 0, w / 2, 0, [teinte(c, -0.25), teinte(c, 0.25), teinte(c, -0.3)]); g.fillRect(-w, -h * 0.45, 2 * w, h); g.restore();
    if (type !== 1) { g.fillStyle = teinte(c, -0.45); g.fillRect(-w * 0.28, -h, w * 0.56, h * 0.22); } g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(-w * 0.3, -h * 0.7, w * 0.1, h * 0.5); g.restore();
  };

  /* ----- les dix lieux : le mur du fond, puis ce que sa lumière pose sur le plan de travail ----- */
  const MUR = [
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#F0C9A0", "#E7A97E", "#B87C6A"]); g.fillRect(0, HAUT, W, 130);
      g.save(); rr(g, 34, 52, 176, 96, 6); g.clip(); g.fillStyle = deg(g, 0, 52, 0, 148, ["#7FA9DC", "#FFD9A0", "#FF9A5E"]); g.fillRect(30, 50, 184, 100); lueurF(g, 118, 118, 80, "#FFF0B8", 0.95); g.fillStyle = "#FFF9DC"; g.beginPath(); g.arc(118, 118, 13, 0, 6.3); g.fill();
      g.fillStyle = "#B98AA0"; g.beginPath(); g.moveTo(30, 132); g.quadraticCurveTo(76, 108, 122, 130); g.quadraticCurveTo(170, 106, 216, 128); g.lineTo(216, 150); g.lineTo(30, 150); g.fill(); g.fillStyle = "#6D4A72"; for (const [x, h] of [[48, 30], [62, 40], [78, 26], [160, 34], [176, 46], [194, 32]]) { for (let k = 0; k < 3; k++) poly(g, [[x, 148 - h + k * h * 0.22], [x - 5 - k * 2.4, 148 - h * 0.55 + k * h * 0.27], [x + 5 + k * 2.4, 148 - h * 0.55 + k * h * 0.27]]), g.fill(); } g.fillStyle = "#FFF3E4"; g.fillRect(30, 143, 186, 8); g.restore();
      g.strokeStyle = "#FFF3DE"; g.lineWidth = 6; rr(g, 34, 52, 176, 96, 6); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(93, 52); g.lineTo(93, 148); g.moveTo(151, 52); g.lineTo(151, 148); g.moveTo(34, 88); g.lineTo(210, 88); g.stroke(); g.fillStyle = "rgba(90,40,60,.35)"; g.fillRect(28, 151, 188, 4); g.fillStyle = "#FFF7E8"; g.fillRect(26, 146, 192, 6);
      for (const y of [98, 146]) { g.fillStyle = "rgba(80,30,50,.3)"; g.fillRect(232, y + 5, 118, 5); g.fillStyle = "#C98F66"; g.fillRect(230, y, 122, 6); } [[244, 1, O], [266, 0, G], [287, 1, "#8FC7E8"], [309, 0, "#B9A6F0"], [332, 1, Y]].forEach(([x, t, c], i) => flacon(g, x, 98, 17, 30 + i % 2 * 6, c, t)); [[246, 0, "#E5B4D9"], [264, 0, Y], [292, 1, O], [318, 0, "#8FC7E8"], [338, 0, G]].forEach(([x, t, c], i) => flacon(g, x, 146, 15 + i % 3 * 4, 28 + i % 2 * 5, c, t)); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#4A2A18", "#7A4A28", "#4E2C18"]); g.fillRect(0, HAUT, W, 130); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const x = 4 + i * 39.4, y = 49 + j * 28.5; g.fillStyle = deg(g, 0, y, 0, y + 25, ["#B4763F", "#8A5429"]); rr(g, x, y, 36.5, 25.5, 2.5); g.fill(); g.strokeStyle = "rgba(40,15,5,.6)"; g.lineWidth = 1.2; g.stroke(); g.fillStyle = "rgba(255,220,170,.28)"; g.fillRect(x + 2, y + 1.5, 32, 1.4); g.fillStyle = CR; rr(g, x + 9, y + 5, 18, 7, 1); g.fill(); g.fillStyle = COUL[(i * 2 + j * 3) % 5]; g.fillRect(x + 11, y + 7.2, 6, 2.6); g.fillStyle = "#7A5A5A"; g.fillRect(x + 18.5, y + 7.6, 6, 1.6); g.fillStyle = "#4A2410"; g.beginPath(); g.arc(x + 18.7, y + 19, 3.3, 0, 6.3); g.fill(); g.fillStyle = "#F0C060"; g.beginPath(); g.arc(x + 18, y + 18, 2.7, 0, 6.3); g.fill(); }
      for (const x of [96, 264]) { g.strokeStyle = "#1E0E08"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, HAUT); g.lineTo(x, 64); g.stroke(); lueurF(g, x, 84, 92, "#FFC060", 0.75); poly(g, [[x - 5, 62], [x + 5, 62], [x + 19, 80], [x - 19, 80]]); g.fillStyle = deg(g, x - 19, 0, x + 19, 0, ["#1D5A46", "#3FA17C", "#174636"]); g.fill(); g.fillStyle = "#FFF4C8"; g.beginPath(); g.ellipse(x, 80, 14, 4, 0, 0, 6.3); g.fill(); } },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#1B1B26", "#383848", "#26262F"]); g.fillRect(0, HAUT, W, 130); g.strokeStyle = "#50505F"; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(i * 60, HAUT); g.lineTo(i * 60 + 30, 62); g.lineTo(i * 60 + 60, HAUT); g.stroke(); } g.fillStyle = "#5C5C6C"; g.fillRect(0, 61, W, 4); for (const x of [45, 180, 315]) { g.fillStyle = "#15151C"; rr(g, x - 12, 65, 24, 5, 2); g.fill(); g.fillStyle = "#FFF2CE"; g.fillRect(x - 9, 69, 18, 2.5); faisceau(g, [[x - 9, 71], [x + 9, 71], [x + 52, 164], [x - 52, 164]], "#FFDFA0", 0.34, 71, 164); }
      [[12, 34, 30], [46, 26, 22], [112, 30, 26], [146, 20, 20], [218, 32, 24], [252, 22, 28], [326, 30, 32]].forEach(([x, w, h], i) => { g.fillStyle = deg(g, x, 0, x + w, 0, ["#C08A50", "#8F5F30"]); g.fillRect(x - w / 2, 116 - h, w, h); g.fillStyle = "rgba(255,235,190,.6)"; g.fillRect(x - 2.5, 116 - h, 5, h); }); g.fillStyle = "#4A4A5A"; g.fillRect(0, 116, W, 4);
      for (const x of [54, 160, 266]) { const X = px(x, 0); g.fillStyle = "#EC9A39"; rr(g, X - 43, 120, 86, 46, 5); g.fill(); g.save(); rr(g, X - 43, 120, 86, 46, 5); g.clip(); g.fillStyle = "#1A1A22"; for (let k = -2; k < 9; k++) poly(g, [[X - 43 + k * 14, 128], [X - 36 + k * 14, 128], [X - 44 + k * 14, 120], [X - 51 + k * 14, 120]]), g.fill(); g.restore(); g.fillStyle = "#08080D"; g.fillRect(X - 37, 128, 74, 38); for (let k = 0; k < 8; k++) { g.fillStyle = deg(g, 0, 128, 0, 162, ["rgba(160,190,210,.75)", "rgba(90,120,150,.35)"]); g.fillRect(X - 36.5 + k * 9.2, 128, 8, 30 + (k * 7 % 5)); } } },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#3F7FAE", "#8CC6E4", "#CFEBF7"]); g.fillRect(0, HAUT, W, 130); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * 60, HAUT); g.lineTo(i * 60, FOND); g.stroke(); }
      for (const y of [104, 142]) { [[18, 26], [48, 20], [74, 30], [108, 22], [226, 28], [258, 20], [286, 26], [318, 24], [342, 20]].forEach(([x, w], i) => { const h = 16 + (i * 5 + y) % 12; g.fillStyle = ["#E9F6FC", "#A9CCE4", "#D7C8F2"][i % 3]; rr(g, x - w / 2, y - h, w, h, 2); g.fill(); g.fillStyle = COUL[i % 5]; g.globalAlpha = 0.55; g.fillRect(x - w / 2 + 3, y - h + 6, w - 6, 3); g.globalAlpha = 1; g.fillStyle = "#FFF"; g.beginPath(); g.ellipse(x, y - h, w / 2, 3, 0, 0, 6.3); g.fill(); }); g.fillStyle = "#EAF8FF"; g.fillRect(0, y, 134, 4); g.fillRect(210, y, 150, 4); for (let i = 0; i < 26; i++) { const x = i < 10 ? i * 13 + 4 : 214 + (i - 10) * 9.4; poly(g, [[x - 2, y + 4], [x + 2, y + 4], [x, y + 8 + i * 7 % 9]]); g.fill(); } }
      rr(g, 140, 72, 64, 80, 5); g.fillStyle = deg(g, 140, 0, 204, 0, ["#5E93B8", "#A8D2E8", "#5E93B8"]); g.fill(); g.strokeStyle = "#E6F7FF"; g.lineWidth = 3; g.stroke(); rr(g, 150, 82, 44, 20, 3); g.fillStyle = "#0E2B44"; g.fill(); texte(g, "-20 °C", 172, 92.5, 11, "#8FF0FF"); g.fillStyle = "#E6F7FF"; g.fillRect(192, 112, 4, 24);
      for (let i = 0; i < 24; i++) { const x = i * 15.5 + 3, h = 7 + i * 11 % 19; poly(g, [[x - 5, HAUT], [x + 5, HAUT], [x, HAUT + h]]); g.fillStyle = deg(g, x - 5, 0, x + 5, 0, ["#9ED4F0", "#FFFFFF", "#7FB8DC"]); g.fill(); } g.fillStyle = "#F4FDFF"; g.fillRect(60, 64, 240, 3.5); lueurF(g, 180, 66, 150, "#6FC4F0", 0.3); g.fillStyle = deg(g, 0, 128, 0, 166, ["rgba(255,255,255,0)", "rgba(240,252,255,.85)"]); g.fillRect(0, 128, W, 40); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#241A5C", "#4B3A98", "#7562C8"]); g.fillRect(0, HAUT, W, 130); g.globalAlpha = 0.16; for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? "#FFF" : "#120A3C"; g.fillRect(i * 15, HAUT, 7.5, 130); } g.globalAlpha = 1; g.fillStyle = "#D9A94A"; g.fillRect(0, 153, W, 3); g.fillRect(0, 58, W, 2);
      JOURS.forEach((j, i) => { const x = px(160 + (i - 3) * 40, 0), y = 104, u = i / 6; g.fillStyle = "rgba(10,4,40,.5)"; g.beginPath(); g.arc(x + 1.5, y + 3, 17.5, 0, 6.3); g.fill(); g.fillStyle = deg(g, x - 17, y - 17, x + 17, y + 17, ["#FFE9AE", "#A8762A"]); g.beginPath(); g.arc(x, y, 17, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.arc(x, y, 13.5, 0, 6.3); g.clip(); g.fillStyle = deg(g, 0, y - 14, 0, y + 14, [["#6FA8E8", "#7FB6EE", "#5FA0E8", "#6C90E0", "#7A6CD0", "#5A4AB0", "#2A2470"][i], ["#FFD9A8", "#CFEAFF", "#D8F0FF", "#FFE2B0", "#FFB080", "#E57AA0", "#6A50B0"][i]]); g.fillRect(x - 14, y - 14, 28, 28); g.fillStyle = i > 5 ? "#F4F0D8" : "#FFF3B8"; g.beginPath(); g.arc(x - 6 + 12 * u, y + 5 - 11 * Math.sin(3.14 * (0.12 + u * 0.76)), i > 5 ? 4 : 5, 0, 6.3); g.fill(); g.fillStyle = "#3E3278"; g.beginPath(); g.moveTo(x - 14, y + 9); g.lineTo(x - 7, y + 5); g.lineTo(x - 1, y + 9); g.lineTo(x + 6, y + 4); g.lineTo(x + 14, y + 9); g.lineTo(x + 14, y + 14); g.lineTo(x - 14, y + 14); g.fill(); g.restore(); rr(g, x - 14, 127, 28, 13, 4); g.fillStyle = CR; g.fill(); texte(g, j, x, 134, 10, N); }); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#DDF3F8", "#A9CBD8", "#7FA6B6"]); g.fillRect(0, HAUT, W, 130); rr(g, 22, 62, 316, 86, 4); g.fillStyle = "#4F7486"; g.fill(); g.save(); rr(g, 26, 66, 308, 78, 3); g.clip(); g.fillStyle = "#DFF8FF"; g.fillRect(26, 66, 308, 78); g.strokeStyle = "#7FAABC"; g.lineWidth = 1.3; for (let j = 0; j < 10; j++) for (let i = 0; i < 36; i++) { const x = 28 + i * 9 + (j % 2) * 4.5, y = 69 + j * 7.8; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + 4.7 * Math.cos(k * 1.0472 + 0.5236), y + 4.7 * Math.sin(k * 1.0472 + 0.5236)); g.closePath(); g.stroke(); } g.fillStyle = deg(g, 0, 66, 0, 144, ["rgba(255,255,255,.75)", "rgba(120,220,240,.12)"]); g.fillRect(26, 66, 308, 78); g.restore(); g.fillStyle = "#F4FFFF"; g.fillRect(40, 52, 280, 5); lueurF(g, 180, 56, 170, "#B8F4FF", 0.7);
      for (const c of [-1, 1]) { const x = 180 + c * 168; g.fillStyle = deg(g, x - 9, 0, x + 9, 0, ["#8FAEBB", "#F0FAFD", "#8FAEBB"]); g.fillRect(x - 9, HAUT, 18, 120); } rr(g, 140, 150, 80, 12, 3); g.fillStyle = "#1F3A48"; g.fill(); texte(g, "FLUX LAMINAIRE", 180, 156.5, 8, "#8FF0FF"); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#3A2028", "#6A3A40", "#40242C"]); g.fillRect(0, HAUT, W, 130); [[30, 52, 58], [86, 44, 40], [132, 40, 62], [184, 52, 46], [238, 44, 66], [288, 46, 42], [334, 44, 56]].forEach(([x, w, h], i) => { g.fillStyle = deg(g, x - w / 2, 0, x + w / 2, 0, ["#C99860", "#94643A"]); g.fillRect(x - w / 2, 162 - h, w, h); g.strokeStyle = "rgba(60,20,10,.5)"; g.lineWidth = 1; g.strokeRect(x - w / 2, 162 - h, w, h); g.fillStyle = "rgba(255,230,180,.4)"; g.fillRect(x - 3, 162 - h, 6, h); g.save(); g.translate(x, 162 - h * 0.45); g.rotate(i % 2 ? 0.07 : -0.06); g.fillStyle = "#FFF1E6"; rr(g, -18, -7, 36, 14, 2); g.fill(); texte(g, "RAPPEL", 0, 0.5, 9, "#C22A1C"); g.restore(); });
      g.strokeStyle = "rgba(210,215,225,.34)"; g.lineWidth = 1.1; for (let i = -8; i < 30; i++) { g.beginPath(); g.moveTo(i * 15, 60); g.lineTo(i * 15 + 104, 164); g.moveTo(i * 15 + 104, 60); g.lineTo(i * 15, 164); g.stroke(); } g.fillStyle = "#B8B8C4"; for (const x of [0, 119, 238, 356]) g.fillRect(x, 58, 4, 106); g.fillRect(0, 57, W, 4);
      g.save(); g.lineWidth = 11; g.strokeStyle = "#FFF4EC"; g.beginPath(); g.moveTo(-4, 84); g.quadraticCurveTo(90, 118, 182, 90); g.quadraticCurveTo(270, 116, 364, 80); g.stroke(); g.setLineDash([13, 13]); g.strokeStyle = "#D8402B"; g.stroke(); g.restore(); rr(g, 166, 46, 28, 6, 2); g.fillStyle = "#2A1A20"; g.fill(); g.fillStyle = "#FF6A4A"; g.beginPath(); g.arc(180, 53, 9, 0, 3.15); g.fill(); lueurF(g, 180, 58, 120, "#FF5A3C", 0.75); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#080C20", "#121A38", "#0C1228"]); g.fillRect(0, HAUT, W, 130); g.save(); rr(g, 96, 54, 168, 92, 4); g.clip(); g.fillStyle = deg(g, 0, 54, 0, 146, ["#0E1C4C", "#2A3E86", "#5668A8"]); g.fillRect(96, 54, 168, 92); for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(255,255,255," + (0.35 + i % 4 * 0.2) + ")"; g.fillRect(98 + i * i * 37 % 164, 56 + i * i * 23 % 47, 1.4, 1.4); } lueurF(g, 222, 78, 60, "#C8D8FF", 0.8); g.fillStyle = "#F6F4E4"; g.beginPath(); g.arc(222, 78, 12, 0, 6.3); g.fill(); g.fillStyle = "rgba(160,160,170,.4)"; g.beginPath(); g.arc(218, 75, 3, 0, 6.3); g.arc(226, 82, 2.2, 0, 6.3); g.fill();
      [[100, 26, 30], [124, 18, 44], [144, 24, 26], [166, 20, 38], [190, 26, 22], [214, 20, 34], [238, 28, 28]].forEach(([x, w, h], i) => { g.fillStyle = "#0A1030"; g.fillRect(x, 146 - h, w, h); g.fillStyle = "#FFD070"; for (let k = 0; k < 6; k++) if ((k * 5 + i * 3) % 4 === 0) g.fillRect(x + 4 + k % 3 * 6, 151 - h + (k >> 1) * 7, 3, 3); }); g.restore(); g.strokeStyle = "#2C3868"; g.lineWidth = 5; rr(g, 96, 54, 168, 92, 4); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(180, 54); g.lineTo(180, 146); g.stroke();
      rr(g, 18, 62, 56, 22, 3); g.fillStyle = "#0E8A58"; g.fill(); texte(g, "SORTIE", 46, 73.5, 11, "#D8FFE8"); lueurF(g, 46, 74, 66, "#2EE09A", 0.55); g.strokeStyle = "#39456F"; g.lineWidth = 2; g.beginPath(); g.moveTo(312, HAUT); g.lineTo(312, 66); g.stroke(); poly(g, [[304, 66], [320, 66], [334, 82], [290, 82]]); g.fillStyle = "#2A3558"; g.fill(); g.fillStyle = "#3C4668"; g.beginPath(); g.ellipse(312, 82, 12, 4, 0, 0, 6.3); g.fill(); },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#12181F", "#2A3842", "#1A242B"]); g.fillRect(0, HAUT, W, 130); g.strokeStyle = "rgba(140,180,200,.18)"; g.lineWidth = 1; for (let i = 0; i < 9; i++) g.strokeRect(i * 45 - 20, 58, 45, 108); for (const x of [48, 312]) { lueurF(g, x, 92, 90, "#8A5CFF", 0.6); g.fillStyle = "#26323A"; g.fillRect(x - 26, 150, 52, 14); for (let k = 0; k < 13; k++) { const y = 88 + k * 5; g.fillStyle = deg(g, x - 19, 0, x + 19, 0, ["#5E2E12", "#F2A860", "#FFD8A0", "#A85A24", "#4E240E"]); rr(g, x - 19, y, 38, 4, 2); g.fill(); } g.fillStyle = deg(g, x - 10, 0, x + 10, 0, ["#55606C", "#F4F8FC", "#4A545E"]); g.fillRect(x - 6, 74, 12, 14); g.fillStyle = rond(g, x - 4, 66, 17, ["#FFFFFF", "#B8C4D0", "#46525E"]); g.beginPath(); g.arc(x, 70, 13, 0, 6.3); g.fill(); }
      rr(g, 104, 66, 152, 74, 6); g.fillStyle = deg(g, 0, 66, 0, 140, ["#4A5A66", "#2C3842"]); g.fill(); g.strokeStyle = "#8496A2"; g.lineWidth = 1.5; g.stroke(); [[132, "#7BE0B0", 0.7], [180, Y, 2.2], [228, O, 1.4]].forEach(([x, c, a]) => { g.fillStyle = "#F4F0E4"; g.beginPath(); g.arc(x, 94, 18, 0, 6.3); g.fill(); g.strokeStyle = "#1A242C"; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(x, 94, 13, 3.4, 6); g.stroke(); g.strokeStyle = "#C22A1C"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 94); g.lineTo(x - 11 * Math.cos(a), 94 - 11 * Math.sin(a)); g.stroke(); }); for (let i = 0; i < 9; i++) { g.fillStyle = [G, Y, O][i % 3]; g.beginPath(); g.arc(120 + i * 15, 126, 3, 0, 6.3); g.fill(); } },
    g => { g.fillStyle = deg(g, 0, HAUT, 0, FOND, ["#241812", "#5A3A22", "#2E1E14"]); g.fillRect(0, HAUT, W, 130); g.strokeStyle = "#3E2A1C"; g.lineWidth = 9; for (const y of [58, 74]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.strokeStyle = "rgba(255,200,130,.35)"; g.lineWidth = 1.5; for (const y of [55, 71]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const roue = (x, y, r, c) => { g.save(); g.translate(x, y); g.fillStyle = c; for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.fillRect(-r * 0.13, -r * 1.16, r * 0.26, r * 0.3); } g.fillStyle = rond(g, -r * 0.3, -r * 0.3, r * 1.4, [teinte(c, 0.35), c, teinte(c, -0.45)]); g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); g.fillStyle = "#1E130C"; g.beginPath(); g.arc(0, 0, r * 0.28, 0, 6.3); g.fill(); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(r * 0.62 * Math.cos(k * 1.257), r * 0.62 * Math.sin(k * 1.257), r * 0.17, 0, 6.3); g.fill(); } g.restore(); }; roue(40, 122, 34, "#8A6238"); roue(94, 100, 20, "#A87A40"); roue(322, 120, 36, "#8A6238"); roue(266, 98, 20, "#A87A40"); for (const x of [140, 180, 220]) { lueurF(g, x, 124, 46, "#FF8A28", 0.75); rr(g, x - 13, 106, 26, 36, 12); g.fillStyle = deg(g, 0, 106, 0, 142, ["#FFE08A", "#FF8420"]); g.fill(); g.strokeStyle = "#1E130C"; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(x, 106); g.lineTo(x, 142); g.stroke(); } },
  ];
  const nuance = (g, y0, y1, L) => { g.fillStyle = deg(g, 0, py(y0), 0, py(y1), L); quad(g, 0, y0, LX, y1); g.fill(); };
  const lignes = (g, dx, dy, c, w) => { g.strokeStyle = c; g.lineWidth = w || 1; if (dx) for (let x = dx; x < LX; x += dx) { g.beginPath(); g.moveTo(px(x, 0), py(0)); g.lineTo(px(x, LONG), py(LONG)); g.stroke(); } if (dy) for (let y = dy; y < LONG; y += dy) { g.beginPath(); g.moveTo(px(0, y), py(y)); g.lineTo(px(LX, y), py(y)); g.stroke(); } };
  const SOL = [
    g => { lignes(g, 40, 46, "rgba(12,50,58,.4)", 1.6); lignes(g, 40, 46, "rgba(200,240,235,.1)", 0.7); for (const [x, d] of [[20, 0], [104, 0], [188, 0]]) for (const y of [70, 260]) faisceau(g, [[px(x + y * 0.2, y), py(y)], [px(x + 66 + y * 0.2, y), py(y)], [px(x + 100 + y * 0.2, y + 168), py(y + 168)], [px(x + 32 + y * 0.2, y + 168), py(y + 168)]], "#FF8A2E", 0.4, py(y), py(y + 330)); },
    g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "rgba(255,210,150,.1)" : "rgba(50,20,5,.14)"; quad(g, i * 40, 0, i * 40 + 40, LONG); g.fill(); } g.strokeStyle = "rgba(50,20,5,.2)"; g.lineWidth = 1; for (let i = 0; i < 60; i++) { const x = 4 + i * 67 % 312, y = i * 97 % 480; g.beginPath(); g.moveTo(px(x, y), py(y)); g.quadraticCurveTo(px(x + 4, y + 40), py(y + 40), px(x, y + 80), py(y + 80)); g.stroke(); } lignes(g, 40, 0, "rgba(40,15,5,.6)", 1.5); lueurF(g, 96, 230, 130, "#FFB450", 0.36); lueurF(g, 264, 230, 130, "#FFB450", 0.36); },
    g => { for (const x of [54, 160, 266]) { g.fillStyle = "rgba(8,8,14,.75)"; quad(g, x - 46, 0, x + 46, LIGNE); g.fill(); g.strokeStyle = "rgba(255,166,61,.65)"; g.lineWidth = 2; for (const c of [-46, 46]) { g.beginPath(); g.moveTo(px(x + c, 0), py(0)); g.lineTo(px(x + c, LIGNE), py(LIGNE)); g.stroke(); } } lueurF(g, 180, 240, 200, "#FFB860", 0.14); },
    g => { g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1.1; for (let i = 0; i < 16; i++) { let x = i * 53 % 320, y = i * 83 % 520; g.beginPath(); g.moveTo(px(x, y), py(y)); for (let k = 0; k < 4; k++) { x = Math.max(0, Math.min(LX, x + (i * 7 + k * 31) % 50 - 25)); y = Math.min(LONG, y + 14 + (i + k) * 5 % 16); g.lineTo(px(x, y), py(y)); } g.stroke(); } for (const [x, y, r] of [[40, 40, 90], [330, 200, 100], [30, 420, 110], [300, 560, 120]]) lueurF(g, px(x, y), py(y), r, "#DFF6FF", 0.3); g.fillStyle = deg(g, 0, 160, 0, 220, ["rgba(240,252,255,.6)", "rgba(240,252,255,0)"]); quad(g, 0, 0, LX, 110); g.fill(); },
    g => { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(20,8,70,.16)"; quad(g, 20 + i * 40, 0, 60 + i * 40, LONG); g.fill(); } g.strokeStyle = "rgba(255,217,138,.3)"; g.lineWidth = 1.2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(px(20 + i * 40, 0), py(0)); g.lineTo(px(20 + i * 40, 470), py(470)); g.stroke(); } },
    g => { g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 1; for (let i = 0; i < 90; i++) { const y = i * 6.2; g.beginPath(); g.moveTo(px(0, y), py(y)); g.lineTo(px(LX, y), py(y)); g.stroke(); } g.fillStyle = "rgba(20,40,52,.55)"; for (let j = 0; j < 3; j++) for (let i = 0; i < 16; i++) { const x = 10 + i * 20, y = 12 + j * 13; g.beginPath(); g.ellipse(px(x, y), py(y), 5.5, 2, 0, 0, 6.3); g.fill(); } faisceau(g, [[30, 164], [330, 164], [350, 520], [10, 520]], "#C8F6FF", 0.34, 160, 480); },
    g => { lignes(g, 53.3, 56, "rgba(25,10,15,.45)", 1.8); for (let i = 0; i < 30; i++) for (const c of [0, 1]) { const y = i * 20; if (y > 540) continue; g.fillStyle = i % 2 ? "#F4E9DE" : "#C9392A"; quad(g, c ? 313 : 0, y, c ? LX : 7, Math.min(LONG, y + 20)); g.fill(); } lueurF(g, 180, 190, 190, "#FF6A48", 0.34); },
    g => { lignes(g, 40, 46, "rgba(150,170,230,.12)", 1); faisceau(g, [[120, 164], [250, 164], [330, 520], [110, 520]], "#9FB8FF", 0.2, 160, 520); },
    g => { lignes(g, 80, 80, "rgba(5,12,16,.6)", 2); g.fillStyle = "rgba(200,225,235,.35)"; for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) for (const c of [6, 74]) { const x = i * 80 + c - (i ? 0 : 0), y = j * 80 + 7; if (x < LX) { g.beginPath(); g.arc(px(x, y), py(y), 1.4, 0, 6.3); g.fill(); } } const X = px(160, 166), Yy = py(166); for (let k = 0; k < 6; k++) { g.strokeStyle = k % 2 ? "#F0A860" : "#7A3E18"; g.lineWidth = 3.2; g.beginPath(); g.ellipse(X, Yy, 30 + k * 3.3, 23 + k * 2.5, 0, 0, 6.3); g.stroke(); } g.fillStyle = rond(g, X - 6, Yy - 6, 30, ["#E8F0F6", "#8A9AA6", "#3E4A54"]); g.beginPath(); g.ellipse(X, Yy, 26, 20, 0, 0, 6.3); g.fill(); lueurF(g, X, Yy, 130, "#8A5CFF", 0.3); },
    g => { g.fillStyle = "rgba(15,8,4,.4)"; for (let j = 0; j < 26; j++) for (let i = 0; i < 12; i++) { const x = 13 + i * 26.7 + (j % 2) * 13, y = 100 + j * 18; if (y < 548 && x < 314) { g.beginPath(); g.ellipse(px(x, y), py(y), 6 * ech(y), 2.3, (i + j) % 2 ? 0.7 : -0.7, 0, 6.3); g.fill(); } } lueurF(g, 180, 210, 200, "#FF9A30", 0.34); },
  ];
  function peindre(p, r, logo) {                                                 // décor fixe, peint une fois
    const th = THEMES[p.theme], c = toile(W * r, H * r), g = c.getContext("2d"); g.scale(r, r); g.lineJoin = "round"; g.fillStyle = th.sol[0]; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, HAUT, W, FOND - HAUT + 2); g.clip(); MUR[p.theme](g); g.restore();
    g.fillStyle = deg(g, 0, FOND, 0, H, [teinte(th.sol[0], -0.55), teinte(th.sol[0], -0.75)]); g.fillRect(0, FOND, W, H - FOND);
    g.save(); quad(g, 0, 0, LX, LONG + 40); g.clip(); nuance(g, 0, LONG + 40, [th.sol[0], th.sol[1], th.sol[0]]); SOL[p.theme](g);
    // le logo de l'unité, gravé dans le plan de travail
    const lx = W / 2, ly = py(335); g.save(); g.translate(lx, ly); g.scale(1, 0.8); g.globalAlpha = p.nuit ? 0.2 : 0.34; g.fillStyle = "#FFF"; g.beginPath(); g.arc(0, 0, 56, 0, 6.3); g.fill(); g.globalAlpha = p.nuit ? 0.35 : 0.62; if (logo) g.drawImage(logo, -50, -50, 100, 100); else texte(g, "P", 0, 4, 70, N); g.restore();
    g.fillStyle = deg(g, 0, FOND, 0, FOND + 26, ["rgba(5,0,25,.5)", "rgba(5,0,25,0)"]); g.fillRect(0, FOND, W, 26); g.fillStyle = deg(g, 0, py(545), 0, H, ["rgba(5,0,25,0)", "rgba(5,0,25,.75)"]); g.fillRect(0, py(545), W, 60); g.restore();
    // rampes latérales et butée du fond, en volume
    const e = 7, z = 13, haut = teinte(th.rail, 0.3), cote = teinte(th.rail, -0.35);
    for (const s of [0, 1]) { const a = s ? LX : 0, b = s ? LX + e : -e, d = s ? -1 : 1; g.fillStyle = "rgba(5,0,25,.3)"; poly(g, [[px(a, 0), py(0)], [px(a + d * 9, 0), py(0)], [px(a + d * 9, LONG), py(LONG)], [px(a, LONG), py(LONG)]]); g.fill();
      g.fillStyle = deg(g, 0, FOND, 0, H, [cote, teinte(th.rail, -0.12), cote]); poly(g, [[px(a, 0), py(0)], [px(a, 0), py(0, z)], [px(a, LONG + 30), py(LONG + 30, z)], [px(a, LONG + 30), py(LONG + 30)]]); g.fill(); g.fillStyle = deg(g, 0, FOND, 0, H, [th.rail, haut, th.rail]); poly(g, [[px(a, 0), py(0, z)], [px(b, 0), py(0, z)], [px(b, LONG + 30), py(LONG + 30, z)], [px(a, LONG + 30), py(LONG + 30, z)]]); g.fill(); g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = 1; g.beginPath(); g.moveTo(px(a, 0), py(0, z)); g.lineTo(px(a, LONG + 30), py(LONG + 30, z)); g.stroke(); }
    if (!p.machine) { g.fillStyle = deg(g, 0, FOND - 13, 0, FOND + 4, [haut, th.rail, cote]); poly(g, [[px(-e, 0), py(0, z)], [px(LX + e, 0), py(0, z)], [px(LX, YT), py(YT)], [px(0, YT), py(YT)]]); g.fill(); g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(px(-e, 0), py(0, z), px(LX + e, 0) - px(-e, 0), 1.2); }
    if (p.tapis || p.machine) { for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? "#1A1A22" : "#FFB02E"; quad(g, i * 16, LIGNE - 3, i * 16 + 16, LIGNE + 4); g.fill(); } g.fillStyle = "rgba(255,176,46,.16)"; quad(g, 0, LIGNE + 4, LX, LIGNE + 14); g.fill(); }
    // la rigole où se perd le comprimé
    g.fillStyle = "#0A0320"; quad(g, 0, YF - 9, LX, LONG + 40); g.fill(); g.strokeStyle = voile(th.vif, 0.8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(px(0, YF - 9), py(YF - 9)); g.lineTo(px(LX, YF - 9), py(YF - 9)); g.stroke();
    return c;
  }

  /* ----- les pastilles : une forme par couleur, pour qui distingue mal les teintes ----- */
  const contour = (g, k, R) => { g.beginPath(); if (k === 1) g.roundRect(-R * 1.18, -R * 0.68, R * 2.36, R * 1.36, R * 0.68); else if (k === 2) { for (let i = 0; i < 3; i++) { const a = -1.5708 + i * 2.0944; g.lineTo(R * 1.12 * Math.cos(a), R * 0.14 + R * 1.12 * Math.sin(a)); } g.closePath(); } else if (k === 4) g.roundRect(-R * 0.86, -R * 0.86, R * 1.72, R * 1.72, R * 0.34); else g.arc(0, 0, R, 0, 6.3); };
  function pastille(g, k, R, c) {
    c = c || COUL[k]; g.lineJoin = "round"; g.save(); g.translate(0, R * 0.26); contour(g, k, R); g.fillStyle = teinte(c, -0.45); g.fill(); if (k === 2) { g.strokeStyle = teinte(c, -0.45); g.lineWidth = R * 0.4; g.stroke(); } g.restore();
    contour(g, k, R); g.fillStyle = deg(g, -R, -R, R, R, [teinte(c, 0.5), c, teinte(c, -0.12)]); g.fill(); if (k === 2) { g.strokeStyle = c; g.lineWidth = R * 0.4; g.stroke(); contour(g, k, R); g.fill(); }
    if (k === 1) { g.save(); contour(g, k, R); g.clip(); g.fillStyle = "rgba(255,251,242,.92)"; g.fillRect(0, -R, R * 2, R * 2); g.restore(); }
    g.strokeStyle = teinte(c, -0.35); g.lineWidth = R * 0.16; g.lineCap = "round"; g.beginPath(); if (k === 0) { g.moveTo(-R * 0.55, 0); g.lineTo(R * 0.55, 0); } else if (k === 3) { g.moveTo(-R * 0.5, 0); g.lineTo(R * 0.5, 0); g.moveTo(0, -R * 0.5); g.lineTo(0, R * 0.5); } else if (k === 5) { g.strokeStyle = "#FFF"; g.lineWidth = R * 0.24; g.moveTo(-R * 0.4, -R * 0.4); g.lineTo(R * 0.4, R * 0.4); g.moveTo(R * 0.4, -R * 0.4); g.lineTo(-R * 0.4, R * 0.4); } g.stroke();
    g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(-R * 0.35, -R * (k === 1 ? 0.36 : 0.5), R * 0.36, R * 0.14, -0.4, 0, 6.3); g.fill();
  }

  /* ----- les objets du jeu, dessinés au centre de la toile : la partie et les cartes de règles s'en servent ----- */
  const teinte2 = c => { const v = hexa(c), m = (v[0] + v[1] + v[2]) / 3; return "#" + v.map(x => Math.round(x * 0.35 + m * 0.5).toString(16).padStart(2, "0")).join(""); };
  function dessDome(g, coul, etat) {
    g.fillStyle = "rgba(8,2,30,.34)"; g.beginPath(); g.ellipse(3.5, 6.5, 12.5, 9, 0, 0, 6.3); g.fill(); g.fillStyle = "#8C93A6"; g.beginPath(); g.ellipse(0, 3, 13, 11, 0, 0, 6.3); g.fill(); g.fillStyle = "#EEF2F8"; g.beginPath(); g.ellipse(0, 2, 12.4, 10.3, 0, 0, 6.3); g.fill();
    if (etat === "alu") { g.fillStyle = rond(g, -4, -8, 22, ["#FFFFFF", "#C9D0DE", "#7E869C", "#4F566C"]); g.beginPath(); g.ellipse(0, -1, 11.6, 11, 0, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.ellipse(0, -1, 11.6, 11, 0, 0, 6.3); g.clip(); g.strokeStyle = "rgba(60,66,90,.35)"; g.lineWidth = 0.8; for (let i = -5; i < 6; i++) { g.beginPath(); g.moveTo(i * 4.5 - 12, -13); g.lineTo(i * 4.5 + 12, 11); g.moveTo(i * 4.5 + 12, -13); g.lineTo(i * 4.5 - 12, 11); g.stroke(); } g.restore(); g.fillStyle = COUL[coul]; g.globalAlpha = 0.85; g.beginPath(); g.arc(0, -1, 4, 0, 6.3); g.fill(); g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(-4, -7, 4, 1.7, -0.5, 0, 6.3); g.fill(); return; }
    g.save(); g.translate(0, -0.5); pastille(g, coul, 7.3, etat === "ferme" ? teinte2(COUL[coul]) : 0); g.restore();
    g.fillStyle = etat === "ferme" ? rond(g, -3, -6, 19, ["rgba(120,108,170,.35)", "rgba(52,40,110,.7)", "rgba(20,10,60,.85)"]) : rond(g, -3, -6, 18, ["rgba(255,255,255,.04)", "rgba(225,240,255,.16)", "rgba(190,215,240,.62)"]); g.beginPath(); g.ellipse(0, -1, 11.6, 11, 0, 0, 6.3); g.fill(); g.strokeStyle = etat === "ferme" ? "rgba(180,170,230,.5)" : "rgba(255,255,255,.75)"; g.lineWidth = 1; g.stroke();
    g.fillStyle = etat === "ferme" ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(-4.5, -7, 4.2, 1.9, -0.55, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.3; g.beginPath(); g.arc(0, -1, 9, 0.35, 1.25); g.stroke();
    if (etat === "fendu") { g.fillStyle = "#AEB6C8"; for (const [a, l] of [[0.4, 7], [1.7, 8], [2.9, 6], [4.1, 8], [5.3, 7]]) poly(g, [[11 * Math.cos(a - 0.4), -1 + 10.5 * Math.sin(a - 0.4)], [11 * Math.cos(a + 0.4), -1 + 10.5 * Math.sin(a + 0.4)], [(11 - l) * Math.cos(a + 0.1), -1 + (10.5 - l) * Math.sin(a + 0.1)]]), g.fill(), g.strokeStyle = "#F6F9FF", g.lineWidth = 0.9, g.stroke(); }
  }
  function dessTrou(g, i) { g.fillStyle = "rgba(20,10,50,.88)"; g.beginPath(); g.arc(0, 0, 9.6, 0, 6.3); g.fill(); g.fillStyle = rond(g, 2, 3, 11, ["rgba(110,100,160,.6)", "rgba(20,10,50,0)"]); g.fill(); g.fillStyle = "#DDE3EE"; for (let j = 0; j < 7; j++) { const an = j * 0.898 + i, l = 3 + (i * 3 + j * 5) % 4; poly(g, [[11 * Math.cos(an - 0.36), 11 * Math.sin(an - 0.36)], [11 * Math.cos(an + 0.36), 11 * Math.sin(an + 0.36)], [(11 - l) * Math.cos(an + 0.12), (11 - l) * Math.sin(an + 0.12)]]); g.fillStyle = j % 2 ? "#F7FAFF" : "#98A1B6"; g.fill(); } }
  const dessCompr = g => { g.fillStyle = "#A9A2BC"; g.beginPath(); g.ellipse(0, 2.6, 9.6, 9.2, 0, 0, 6.3); g.fill(); g.fillStyle = rond(g, -3, -4, 15, ["#FFFFFF", "#FFFBF2", "#D9D2E2"]); g.beginPath(); g.arc(0, 0, 9.6, 0, 6.3); g.fill(); g.strokeStyle = "rgba(38,6,109,.55)"; g.lineWidth = 0.8; g.stroke(); };
  const dessFace = (g, logo) => { if (logo) g.drawImage(LOGO, -7.4, -7.4, 14.8, 14.8); else texte(g, "P", 0, 1, 12, N); };
  const GELULE = { large: "#3E9B76", perce: "#EC7739", double: "#C86FB4", filet: "#3F8FC4" };
  function dessGelule(g, k) { const c = GELULE[k]; rr(g, -17, -6, 34, 17, 8.5); g.fillStyle = teinte(c, -0.5); g.fill(); rr(g, -17, -9, 34, 17, 8.5); g.fillStyle = deg(g, 0, -9, 0, 8, [teinte(c, 0.45), c]); g.fill(); g.strokeStyle = "#FFF"; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = g.fillStyle = "#FFF"; g.lineWidth = 2.2; g.lineCap = "round"; g.beginPath(); if (k === "large") { g.moveTo(-9, -0.5); g.lineTo(9, -0.5); g.moveTo(-6, -4); g.lineTo(-10, -0.5); g.lineTo(-6, 3); g.moveTo(6, -4); g.lineTo(10, -0.5); g.lineTo(6, 3); g.stroke(); } else if (k === "perce") { g.moveTo(0, 5); g.lineTo(0, -6); g.moveTo(-4, -2); g.lineTo(0, -6); g.lineTo(4, -2); g.stroke(); } else if (k === "double") texte(g, "+1", 0, 0, 12, "#FFF"); else { for (let i = -2; i < 3; i++) { g.moveTo(i * 5 - 3, -4); g.lineTo(i * 5 + 3, 3); g.moveTo(i * 5 + 3, -4); g.lineTo(i * 5 - 3, 3); } g.lineWidth = 1.2; g.stroke(); } }
  function dessRebut(g) { g.fillStyle = "#2B2438"; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * 0.5236, d = i % 2 ? 12.5 : 8.5; g.lineTo(d * Math.cos(a), d * Math.sin(a)); } g.closePath(); g.fill(); g.strokeStyle = "#FF6A48"; g.lineWidth = 2.2; g.stroke(); g.beginPath(); g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); g.stroke(); }
  function dessPlateau(g, X, Yh, w, o) {                                          // o : cases, petit, large (0 à 1), forme(i), dedans(X, Yh)
    const h = 17, x0 = X - w / 2, nb = o.cases || 1, m = 7, L = (w - 2 * m) / nb; g.fillStyle = deg(g, 0, Yh + h - 4, 0, Yh + h + 11, ["#5B3BB0", "#26076D", "#150340"]); rr(g, x0, Yh + 6, w, h + 5, 9); g.fill(); g.fillStyle = deg(g, 0, Yh, 0, Yh + h, o.petit ? ["#FFB49A", "#C05A40"] : ["#FFFBF2", "#CFC4E8"]); rr(g, x0, Yh, w, h, 8); g.fill(); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke();
    for (let i = 0; i < nb; i++) { const a = x0 + m + i * L + 1, c = nb > 1 ? COUL[i] : "#8E74E0"; g.fillStyle = deg(g, 0, Yh + 3, 0, Yh + h - 3, [teinte(c, -0.55), teinte(c, nb > 1 ? 0 : -0.25)]); rr(g, a, Yh + 3.5, L - 2, h - 7, 4); g.fill(); if (nb > 1 && o.forme) { g.save(); g.translate(a + L / 2 - 1, Yh + 7); o.forme(i); g.restore(); } }
    if (nb === 1 && o.dedans) o.dedans(X, Yh); g.fillStyle = "rgba(255,255,255,.75)"; rr(g, x0 + 8, Yh + 1.2, w - 16, 1.6, 1); g.fill(); if (o.large > 0) { g.strokeStyle = "rgba(123,224,176," + o.large + ")"; g.lineWidth = 2.5; rr(g, x0 - 3, Yh - 3, w + 6, h + 16, 11); g.stroke(); }
  }

  /* ----- les règles illustrées : une petite scène par geste, en boucle ; tout dépend de s (secondes), rien de la partie ----- */
  const TIMBRES = {};
  const timbre = (g, cle, w, h, f, x, y, k) => { const a = cle + (logoOk() ? 1 : 0); let c = TIMBRES[a]; if (!c) { c = TIMBRES[a] = toile(w * 3, h * 3); const q = c.getContext("2d"); q.scale(3, 3); q.translate(w / 2, h / 2); f(q); } k = k || 1; g.drawImage(c, x - w * k / 2, y - h * k / 2, w * k, h * k); };
  const adouci = u => { u = bornes(u, 0, 1); return u * u * (3 - 2 * u); }, entre = (t, a, b) => bornes((t - a) / (b - a), 0, 1);
  const rComprime = (g, x, y, rot) => { g.fillStyle = "rgba(5,0,25,.35)"; g.beginPath(); g.ellipse(x + 3, y + 7, 9, 5, 0, 0, 6.3); g.fill(); timbre(g, "bille", 26, 26, dessCompr, x, y, 1); g.save(); g.translate(x, y); g.rotate(rot || 0); timbre(g, "face", 20, 20, q => dessFace(q, logoOk()), 0, 0, 1); g.restore(); };
  const rPastille = (g, k, x, y, e) => timbre(g, "p" + k, 28, 28, q => pastille(q, k, 8.2), x, y, e || 1);
  const rPlateau = (g, x, y, w, o) => { g.fillStyle = "rgba(5,0,25,.4)"; g.beginPath(); g.ellipse(x + 3, y + 26, w / 2 + 3, 6, 0, 0, 6.3); g.fill(); dessPlateau(g, x, y, w, Object.assign({ forme: i => rPastille(g, i, 0, 0, 0.62) }, o)); };
  const rFond = (g, i, L, H) => { const T = THEMES[i]; g.fillStyle = deg(g, 0, 0, 0, H, [T.sol[0], T.sol[1], T.sol[0]]); g.fillRect(0, 0, L, H); g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 1; for (let k = -3; k < 4; k++) { g.beginPath(); g.moveTo(L / 2 + k * 22, 0); g.lineTo(L / 2 + k * 27, H); g.stroke(); } };
  const rRampes = (g, i, L, H) => { const c = THEMES[i].rail; for (const d of [0, 1]) { g.fillStyle = teinte(c, -0.3); g.fillRect(d ? L - 7 : 5, 0, 2, H); g.fillStyle = c; g.fillRect(d ? L - 5 : 0, 0, 5, H); } };
  const rPlaque = (g, x, y, C, R, coul, etat, piege) => {                         // etat(i) : 0 trou, "" intacte, sinon l'état de la coque
    const w = C * 25 + 4, h = R * 25 + 3; g.fillStyle = "rgba(5,0,25,.4)"; rr(g, x - w / 2 + 3, y - h / 2 + 6, w, h, 5); g.fill(); g.fillStyle = piege ? "#7A1C10" : "#5C647A"; rr(g, x - w / 2, y - h / 2 + 3, w, h, 5); g.fill(); g.fillStyle = deg(g, x - w / 2, y - h / 2, x + w / 2, y + h / 2, piege ? ["#F7B2A4", "#D8513C", "#FFD2C6", "#B83322"] : ["#C2C9D8", "#F4F7FC", "#A7AFC2", "#E8EDF6"]); rr(g, x - w / 2, y - h / 2, w, h, 5); g.fill();
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const n = j * C + i, e = etat(n), X = x + (i - (C - 1) / 2) * 25, Y0 = y + (j - (R - 1) / 2) * 25; if (e === 0) timbre(g, "t" + n % 3, 28, 28, q => dessTrou(q, n % 3), X, Y0, 0.86); else timbre(g, "d" + coul + e, 34, 36, q => dessDome(q, coul, e), X, Y0 - 1, 0.86); }
  };
  const rDoigt = (g, x, y, appui) => { const R = 11 - 3.5 * appui; g.fillStyle = "rgba(255,251,242,.92)"; g.beginPath(); g.arc(x, y, R, 0, 6.3); g.fill(); g.strokeStyle = N; g.lineWidth = 2.6; g.stroke(); if (appui > 0.5) { g.strokeStyle = "rgba(255,251,242,.85)"; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, R + 4.5, 0, 6.3); g.stroke(); } };
  const rTrace = (g, L, c, w) => { g.save(); g.strokeStyle = c || "rgba(255,251,242,.75)"; g.lineWidth = w || 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.setLineDash([1, 6]); g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore(); };
  const rMarque = (g, bon, x, y, u) => { if (u <= 0) return; const k = 0.6 + 0.4 * adouci(u * 3); g.save(); g.globalAlpha = Math.min(1, u * 4); g.translate(x, y); g.scale(k, k); g.fillStyle = bon ? "#2E8B62" : "#D8402B"; g.beginPath(); g.arc(0, 0, 11, 0, 6.3); g.fill(); g.strokeStyle = "#FFF"; g.lineWidth = 2; g.stroke(); g.lineWidth = 3.4; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-5, 0.5); g.lineTo(-1.5, 4.5); g.lineTo(5.5, -4); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore(); };
  const route = (L, u) => { let T = 0; const D = L.slice(1).map((q, i) => { const d = Math.hypot(q[0] - L[i][0], q[1] - L[i][1]); T += d; return d; }); let r = bornes(u, 0, 1) * T; for (let i = 0; i < D.length; i++) { if (r <= D[i] || i === D.length - 1) { const v = D[i] ? r / D[i] : 0; return [L[i][0] + (L[i + 1][0] - L[i][0]) * v, L[i][1] + (L[i + 1][1] - L[i][1]) * v]; } r -= D[i]; } };
  const rBouts = (g, x, y, u, c) => { if (u <= 0 || u >= 1) return; for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, d = 8 + 26 * u; g.save(); g.globalAlpha = 1 - u; g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + 22 * u * u); g.rotate(a + u * 4); g.fillStyle = c || (i % 2 ? "#FFFFFF" : "#C4CCDC"); poly(g, [[-4, -2], [4, -1], [1, 4]]); g.fill(); g.restore(); } };
  const rLueur = (g, x, y, R, c, a) => lueurF(g, x, y, R, c, a);
  const rMot = (g, t, x, y, px, c) => { g.save(); g.lineJoin = "round"; g.strokeStyle = "#12033A"; g.lineWidth = 5; g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); g.restore(); };

  const SCENES = {
    glisser: th => (g, L, H, s) => {                                               // le doigt glisse sous le plateau, qui vient prendre le comprimé
      const t = s % 3, u = adouci(entre(t, 0.15, 0.95)), x = 42 + 66 * u; rFond(g, th, L, H); rRampes(g, th, L, H);
      const A = [[52, -6], [108, 62], [138, 14], [128, -14]], b = route(A, t < 1.05 ? 0.53 * entre(t, 0, 1.05) : 0.53 + 0.47 * entre(t, 1.05, 2)); rTrace(g, A.slice(0, 2)); rPlateau(g, x, 72, 56); if (t < 2.1) rComprime(g, b[0], b[1], t * 2);
      g.strokeStyle = "rgba(255,251,242,.5)"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(42, 109); g.lineTo(x, 109); g.stroke(); rDoigt(g, x, 109, t < 2.5 ? 1 : 0); rMarque(g, true, 138, 74, t < 2.6 ? entre(t, 0.95, 1.4) : 0);
    },
    lancer: th => (g, L, H, s) => {                                                // le pointillé balaie ; doigt levé, le comprimé part dans cette direction
      const t = s % 3.2, part = 0.9, a = 0.52 * Math.sin(Math.min(t, part) * 1.745) ; rFond(g, th, L, H); rRampes(g, th, L, H); const x0 = 62, y0 = 62, touche = entre(t, part, 1.75), fait = t > 1.75;
      rPlaque(g, 92, 18, 4, 1, 0, i => i === 2 && fait ? 0 : ""); const d = 38 * touche; if (!fait) for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(255,240,170," + (1 - i * 0.18) + ")"; g.beginPath(); g.arc(x0 + Math.sin(a) * (15 + i * 9), y0 - Math.cos(a) * (15 + i * 9), 2.8 - i * 0.3, 0, 6.3); g.fill(); }
      rPlateau(g, x0, 72, 56); const b = fait ? route([[92, 30], [122, 70], [130, 140]], entre(t, 1.75, 2.9)) : [x0 + Math.sin(a) * d * 1.15, y0 - Math.cos(a) * d * 0.85]; rComprime(g, b[0], b[1], t); rBouts(g, 104, 18, entre(t, 1.75, 2.5));
      const leve = adouci(entre(t, part - 0.05, part + 0.2)); rDoigt(g, x0, 109 - 4 * leve, 1 - leve); if (leve > 0) { g.strokeStyle = "#FFE680"; g.lineWidth = 3; g.lineCap = "round"; g.globalAlpha = Math.min(1, (3 - t) * 2 > 0 ? 1 : 0); g.beginPath(); g.moveTo(x0 + 22, 112); g.lineTo(x0 + 22, 98); g.moveTo(x0 + 17, 103); g.lineTo(x0 + 22, 97); g.lineTo(x0 + 27, 103); g.stroke(); g.globalAlpha = 1; }
    },
    bord: th => (g, L, H, s) => {                                                  // trois points de contact, trois départs
      const t = s % 3.6, k = Math.floor(t / 1.2) % 3, o = [2, 0, 1][k], u = (t % 1.2) / 1.2; rFond(g, th, L, H); rRampes(g, th, L, H); const P = [[[62, 74], [18, 16]], [[80, 74], [80, 12]], [[98, 74], [142, 16]]];
      P.forEach((q, i) => { rTrace(g, q, i === o ? "#FFE680" : "rgba(255,251,242,.6)", i === o ? 3.4 : 2.2); const [A, B] = q, an = Math.atan2(B[1] - A[1], B[0] - A[0]); g.save(); g.translate(B[0], B[1]); g.rotate(an); g.fillStyle = i === o ? "#FFE680" : "rgba(255,251,242,.75)"; poly(g, [[7, 0], [-4, -5], [-4, 5]]); g.fill(); g.restore(); });
      rPlateau(g, 80, 86, 66); for (const q of P) { g.fillStyle = "#FFE680"; g.strokeStyle = N; g.lineWidth = 1.4; g.beginPath(); g.arc(q[0][0], 88, 3.6, 0, 6.3); g.fill(); g.stroke(); } const b = route(P[o], u * 0.92); rComprime(g, b[0], b[1] - 2, u * 3);
    },
    percer: th => (g, L, H, s) => {                                                // il monte, l'aluminium se déchire, la pastille tombe dans le plateau
      const t = s % 3, f = t > 0.85; rFond(g, th, L, H); rRampes(g, th, L, H); rPlaque(g, 80, 32, 5, 2, 0, i => i === 0 || (i === 7 && f) ? 0 : ""); const x = 80 - 4 * entre(t, 1.2, 2.2); rPlateau(g, x, 90, 56);
      const b = t < 0.85 ? route([[104, 84], [82, 60]], entre(t, 0, 0.85)) : route([[82, 60], [48, 82], [6, 40]], entre(t, 0.85, 2.6)); if (t < 2.4) rComprime(g, b[0], b[1], t * 2); rBouts(g, 80, 44, entre(t, 0.85, 1.75)); if (f && t < 2.3) rPastille(g, 0, 80, 46 + 48 * Math.pow(entre(t, 0.95, 2.3), 1.3)); if (t >= 2.3) rPastille(g, 0, x, 98, 0.5);
    },
    trier: (th, nb) => (g, L, H, s) => {
      const t = s % 3, u = Math.pow(entre(t, 0, 1), 1.4), M = entre(t, 1, 1.4) * (t < 2.8 ? 1 : 0); rFond(g, th, L, H);
      if (nb > 2) { rRampes(g, th, L, H); rPlateau(g, 80, 78, 116, { cases: 3 }); [0, 1, 2].forEach(k => { const x = 80 + (k - 1) * 34, v = Math.pow(entre(t, k * 0.12, 0.85 + k * 0.12), 1.4); rTrace(g, [[x, 8], [x, 74]], voile("#FFFBF2", 0.5)); if (v < 1) rPastille(g, k, x, 12 + 66 * v, 1.25); }); rMarque(g, true, 80, 40, M); return; }
      g.fillStyle = "rgba(255,251,242,.5)"; g.fillRect(79, 6, 2, 108); const D = [[40, 0, -15, true], [120, 1, -15, false]]; for (const [x, k, d, bon] of D) { rTrace(g, [[x + d, 8], [x + d, 76]], voile("#FFFBF2", 0.55)); rPlateau(g, x, 82, 66, { cases: 2 }); if (t < 1) rPastille(g, k, x + d, 14 + 66 * u, 1.3); else if (bon) rPastille(g, k, x + d, 78, 0.95); else rPastille(g, k, x + d - 14 * entre(t, 1, 1.7), 78 - 22 * Math.sin(3.14 * entre(t, 1, 1.7)) + 40 * Math.pow(entre(t, 1.2, 1.9), 2), 1.1); rMarque(g, bon, x, 38, M); }
    },
    serie: th => (g, L, H, s) => {                                                 // le comprimé ricoche entre deux plaquettes, sans redescendre
      const t = s % 3.2, T = [0.45, 0.8, 1.15, 1.5], A = [[30, 112], [56, 62], [68, 44], [94, 62], [106, 44], [128, 112]], X = [[55, 74, 1], [67, 32, 2], [93, 74, 3], [105, 32, 4]]; rFond(g, th, L, H); rRampes(g, th, L, H);
      rPlaque(g, 80, 20, 5, 1, 3, i => (i === 1 && t > T[1]) || (i === 3 && t > T[3]) ? 0 : ""); rPlaque(g, 80, 84, 4, 1, 0, i => (i === 0 && t > T[0]) || (i === 2 && t > T[2]) ? 0 : "");
      const n = T.filter(v => t > v).length, i = n < 4 ? n : 4, a = n ? T[n - 1] : 0, z = n < 4 ? T[n] : 2.4, B = [A[0], [48, 66], [58, 38], [92, 66], [108, 38], [150, 120]], b = route([B[i], B[i + 1]], entre(t, a, z)); rTrace(g, B.slice(0, i + 1).concat([b]), "#FFE680", 2.6); if (t < 2.4) rComprime(g, b[0], b[1], t * 3);
      if (n) { rBouts(g, B[n][0], B[n][1], entre(t, T[n - 1], T[n - 1] + 0.6)); rMot(g, "× " + n, 134, 54, 15 + n, "#FFE680"); }
    },
    or: th => (g, L, H, s) => {
      const t = s % 3, f = t > 0.95; rFond(g, th, L, H); rRampes(g, th, L, H); rPlaque(g, 80, 24, 5, 1, 0, i => i === 3 && f ? 0 : ""); if (!f) { rLueur(g, 105, 23, 30, "#FFD23C", 0.7); g.strokeStyle = "#FFE680"; g.lineWidth = 2.6; g.beginPath(); g.arc(105, 22, 12.5, 0, 6.3); g.stroke(); }
      rTrace(g, [[62, 82], [101, 38]], "#FFE680", 3.2); rPlateau(g, 54, 90, 56); const b = f ? route([[101, 38], [140, 96], [150, 130]], entre(t, 0.95, 2.2)) : route([[62, 80], [101, 38]], entre(t, 0.1, 0.95)); rComprime(g, b[0], b[1], t * 2); rBouts(g, 105, 23, entre(t, 0.95, 1.8), "#FFE680"); if (f && t < 2.7) rMot(g, "+" + PT.or, 104, 56 - 6 * entre(t, 0.95, 2), 19, "#FFE680");
    },
    tapis: th => (g, L, H, s) => {                                                 // à gauche, vidée à temps ; à droite, la ligne franchie
      const t = s % 3, y = 26 + 22 * t; rFond(g, th, L, H); for (const x of [42, 118]) { g.fillStyle = "rgba(8,8,14,.7)"; g.fillRect(x - 33, 0, 66, 88); g.strokeStyle = "rgba(255,166,61,.55)"; g.lineWidth = 2.6; for (let k = 0; k < 4; k++) { const v = (k * 26 + s * 22) % 104 - 14; if (v > 78) continue; g.beginPath(); g.moveTo(x - 9, v); g.lineTo(x, v + 6); g.lineTo(x + 9, v); g.stroke(); } }
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#1A1A22" : "#FFB02E"; g.fillRect(i * 10, 86, 10, 6); } const n = Math.floor(entre(t, 0.25, 1.05) * 2.01), z = 16 + 12 * Math.min(t, 1.05);
      if (t < 1.05) { rPlaque(g, 42, z, 2, 1, 0, i => i < n ? 0 : ""); rComprime(g, 42 + 12 * Math.sin(t * 6), z + 28 + 4 * Math.cos(t * 12), t * 3); } else { rBouts(g, 42, z, entre(t, 1.05, 1.9)); if (t < 2.1) rComprime(g, 42 + 30 * (t - 1.05), z + 26 + 60 * (t - 1.05), t * 3); }
      const w = 48 + 34 * Math.min(1, t); g.save(); g.globalAlpha = 1 - 0.75 * entre(t, 1.5, 2.2); rPlaque(g, 118, w + 14 * Math.max(0, t - 1), 2, 1, 3, () => ""); g.restore(); rMarque(g, true, 24, 58, t < 2.8 ? entre(t, 1.05, 1.4) : 0); rMarque(g, false, 118, 48, t < 2.8 ? entre(t, 1, 1.35) : 0);
    },
    epais: (th, vent) => (g, L, H, s) => {                                         // premier coup : il plie ; second coup : il cède
      const t = s % 3.2, n = t < 0.6 ? 0 : t < 1.7 ? 1 : 2; rFond(g, th, L, H); rRampes(g, th, L, H); rPlaque(g, 80, 26, 5, 1, 4, i => i === 2 ? ["alu", "fendu", 0][n] : "alu"); if (vent) rVent(g, L, s, 48, 78); rPlateau(g, 80, 90, 58);
      const c = vent ? 15 : 0, A = [[70, 80], [80, 42], [92, 80], [80, 42], [60, 90]], p0 = t < 0.6 ? [0, 1, entre(t, 0, 0.6)] : t < 1.15 ? [1, 2, entre(t, 0.6, 1.15)] : t < 1.7 ? [2, 3, entre(t, 1.15, 1.7)] : [3, 4, entre(t, 1.7, 2.6)], b = route([A[p0[0]], A[p0[1]]], p0[2]); rComprime(g, b[0] + c * Math.sin(3.14 * p0[2]), b[1], t * 2);
      rBouts(g, 80, 26, n === 1 ? entre(t, 0.6, 1.1) : entre(t, 1.7, 2.5)); [0, 1].forEach(i => { const x = 122 + i * 19; g.fillStyle = n > i ? "#FFE680" : "rgba(12,3,48,.55)"; g.strokeStyle = "#FFFBF2"; g.lineWidth = 2; g.beginPath(); g.arc(x - 2, 62, 8.5, 0, 6.3); g.fill(); g.stroke(); texte(g, i + 1, x - 2, 62.5, 11, n > i ? N : CR); });
    },
    gelules: th => (g, L, H, s) => {                                               // la gélule verte attrapée, le plateau s'élargit ; les trois autres attendent
      const t = s % 3, f = adouci(entre(t, 0.8, 1.15)) * (1 - adouci(entre(t, 2.7, 3))); rFond(g, th, L, H); rRampes(g, th, L, H); ["perce", "double", "filet"].forEach((k, i) => { const x = 34 + i * 46, y = 22 + 3 * Math.sin(s * 2 + i); timbre(g, "b" + k, 40, 26, q => dessGelule(q, k), x, y, 1.05); });
      rPlateau(g, 80, 86, 54 + 40 * f, { large: f }); if (t < 0.85) timbre(g, "blarge", 40, 26, q => dessGelule(q, "large"), 80, 40 + 46 * Math.pow(entre(t, 0, 0.85), 1.3), 1.15); if (f > 0) { g.strokeStyle = "#7BE0B0"; g.lineWidth = 3; g.lineCap = "round"; for (const d of [-1, 1]) { const x = 80 + d * (18 + 26 * f); g.beginPath(); g.moveTo(80 + d * 12, 66); g.lineTo(x, 66); g.moveTo(x - d * 6, 60); g.lineTo(x, 66); g.lineTo(x - d * 6, 72); g.stroke(); } }
    },
    jours: (th, vent) => (g, L, H, s) => {                                         // la colonne éclairée s'ouvre, la voisine renvoie
      const t = s % 3.4, f = t > 0.75, w = 34, X = i => 80 + (i - 1.5) * w; rFond(g, th, L, H); const j = t > 2.2 ? 1 : 0; g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, 0, 0, H, ["rgba(255,200,100,.7)", "rgba(255,190,90,.05)"]); poly(g, [[X(j) - 12, 0], [X(j) + 12, 0], [X(j) + 20, H], [X(j) - 20, H]]); g.fill(); g.restore();
      g.fillStyle = "rgba(5,0,25,.4)"; rr(g, 15, 14, 136, 58, 5); g.fill(); g.fillStyle = deg(g, 12, 8, 148, 66, ["#C2C9D8", "#F4F7FC", "#A7AFC2", "#E8EDF6"]); rr(g, 12, 8, 136, 58, 5); g.fill(); g.fillStyle = "rgba(255,206,100,.8)"; g.fillRect(X(j) - w / 2, 8, w, 58);
      for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) { const e = i === 0 && (r ? f : t > 2.2) ? 0 : i === j ? "" : "ferme"; if (e === 0) timbre(g, "t" + r, 28, 28, q => dessTrou(q, r), X(i), 23 + r * 28, 0.95); else timbre(g, "d0" + e, 34, 36, q => dessDome(q, 0, e), X(i), 22 + r * 28, 0.92); }
      if (vent) rVent(g, L, s, 78, 112); rTrace(g, [[52, 114], [34, 70], [12, 108]]); rTrace(g, [[92, 114], [115, 72], [140, 108]]); const A = t < 0.75 ? route([[52, 114], [34, 70]], entre(t, 0, 0.75)) : route([[34, 70], [10, 112], [8, 134]], entre(t, 0.75, 1.9)), B = t < 0.75 ? route([[92, 114], [115, 72]], entre(t, 0, 0.75)) : route([[115, 72], [142, 112], [150, 134]], entre(t, 0.75, 1.9)); if (t < 1.8) { rComprime(g, A[0], A[1], t * 2); rComprime(g, B[0], B[1], t * 2); } rBouts(g, X(0), 51, entre(t, 0.75, 1.5)); rMarque(g, true, 34, 102, t < 2.9 ? entre(t, 0.8, 1.1) : 0); rMarque(g, false, 116, 102, t < 2.9 ? entre(t, 0.8, 1.1) : 0);
    },
    vent: th => (g, L, H, s) => {                                                  // route prévue en pointillé, route réelle poussée ; le plateau va au vrai point
      const t = s % 3, u = entre(t, 0, 1.15), x = 34 + 92 * u * u, y = -8 + 86 * u; rFond(g, th, L, H); rRampes(g, th, L, H); rVent(g, L, s, 14, 72); rTrace(g, [[34, -8], [34, 88]], "rgba(255,251,242,.6)"); g.strokeStyle = "#FFE680"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 12; i++) { const v = i / 12; g.lineTo(34 + 92 * v * v, -8 + 86 * v); } g.stroke();
      rPlateau(g, 34 + 88 * adouci(entre(t, 0.15, 1)), 88, 52); const b = t < 1.15 ? [x, y] : route([[126, 78], [96, -12]], entre(t, 1.15, 2.3)); rComprime(g, b[0], b[1], t * 2); rMarque(g, true, 80, 100, t < 2.7 ? entre(t, 1, 1.3) : 0); rMarque(g, false, 34, 100, t < 2.7 ? entre(t, 0.7, 1) * 0.99 : 0);
    },
    rouges: th => (g, L, H, s) => {                                                // à gauche on la perce, à droite on passe à côté
      const t = s % 3, f = t > 0.8; rFond(g, th, L, H); g.fillStyle = "rgba(255,251,242,.5)"; g.fillRect(79, 6, 2, 108); rPlaque(g, 40, 54, 2, 1, 5, i => i === 1 && f ? 0 : "", true); rPlaque(g, 104, 54, 1, 1, 5, () => "", true); rPlaque(g, 122, 16, 2, 1, 0, i => i === 1 && t > 1 ? 0 : "");
      const a = f ? route([[50, 80], [70, 130]], entre(t, 0.8, 1.7)) : route([[62, 118], [50, 80]], entre(t, 0, 0.8)), b = t < 1 ? route([[140, 118], [136, 42]], entre(t, 0, 1)) : route([[136, 42], [152, 80], [140, 130]], entre(t, 1, 2.2)); if (t < 1.7) rComprime(g, a[0], a[1], t * 2); if (t < 2.2) rComprime(g, b[0], b[1], t * 2); rTrace(g, [[62, 118], [50, 80]]); rTrace(g, [[140, 118], [136, 42]]); rBouts(g, 52, 54, entre(t, 0.8, 1.6), "#F7B2A4"); rBouts(g, 134, 16, entre(t, 1, 1.8));
      if (f && t < 2.8) rMot(g, "-4 s", 40, 22, 20, "#FF9A80"); rMarque(g, false, 24, 98, t < 2.8 ? entre(t, 0.85, 1.15) : 0); rMarque(g, true, 112, 98, t < 2.8 ? entre(t, 1, 1.3) : 0);
    },
    deux: (th, nuit, vent) => (g, L, H, s) => {                                          // un comprimé tombe, l'autre est repris : la partie continue
      const t = s % 3; rFond(g, th, L, H); rRampes(g, th, L, H); g.fillStyle = "#0A0320"; g.fillRect(0, 112, L, 8); const x = 92 - 40 * adouci(entre(t, 0.1, 0.9)), a = t < 1 ? route([[92, 8], [50, 66]], entre(t, 0, 1)) : route([[50, 66], [92, -12]], entre(t, 1, 2.2)), b = route([[70, 14], [132, 126]], entre(t, 0, 1.6));
      if (nuit) { g.fillStyle = "rgba(3,2,22,.72)"; g.fillRect(0, 0, L, H); rLueur(g, a[0], a[1], 46, "#FFE9B0", 0.75); if (t < 1.6) rLueur(g, b[0], b[1], 46, "#FFE9B0", 0.6); } if (vent) rVent(g, L, s, 10, 60); rTrace(g, [[92, 8], [50, 66]]); rTrace(g, [[70, 14], [128, 118]]); rPlateau(g, x, 76, 54); rComprime(g, a[0], a[1], t * 2); if (t < 1.6) rComprime(g, b[0], b[1], t * 2); rMarque(g, true, 22, 62, t < 2.7 ? entre(t, 0.95, 1.2) : 0); rMarque(g, false, 146, 92, t < 2.7 ? entre(t, 1, 1.25) : 0);
    },
    nuit: (th, alu) => (g, L, H, s) => {                                           // tout est noir, sauf autour du comprimé
      const t = s % 3.2, A = [[128, 104], [106, 46], [70, 66], [42, 46], [16, 104]], b = route(A, t / 3.2); rFond(g, th, L, H); rRampes(g, th, L, H); rPlaque(g, 80, 24, 5, 1, alu ? 4 : 3, () => alu ? "alu" : "");
      g.fillStyle = rond(g, b[0], b[1], 62, ["rgba(3,2,22,0)", "rgba(3,2,22,.12)", "rgba(3,2,22,.55)", "rgba(3,2,22,.9)"]); g.fillRect(0, 0, L, H); rLueur(g, b[0], b[1], 40, "#FFE9B0", 0.5); rTrace(g, A, "rgba(255,233,176,.45)"); rComprime(g, b[0], b[1], t * 2); rPlateau(g, bornes(b[0], 34, 126), 92, 50);
    },
    aimant: th => (g, L, H, s) => {                                                // l'anneau se remplit ; plein, la bobine tire le comprimé
      const t = s % 3.4, on = t > 0.9 && t < 2.3, u = t < 0.9 ? t / 0.9 : on ? 1 : 0; rFond(g, th, L, H); rRampes(g, th, L, H); g.save(); g.translate(82, 46); g.scale(1, 0.82); for (let k = 0; k < 4; k++) { g.strokeStyle = k % 2 ? "#F0A860" : "#7A3E18"; g.lineWidth = 3.4; g.beginPath(); g.arc(0, 0, 18 + k * 3.4, 0, 6.3); g.stroke(); } g.fillStyle = rond(g, -4, -5, 18, ["#E8F0F6", "#8A9AA6", "#3E4A54"]); g.beginPath(); g.arc(0, 0, 15, 0, 6.3); g.fill();
      if (on) for (let k = 0; k < 3; k++) { const v = ((k / 3 - s * 0.9) % 1 + 1) % 1; g.strokeStyle = "rgba(205,170,255," + 0.9 * (1 - v) + ")"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 30 + v * 46, 0, 6.3); g.stroke(); } g.strokeStyle = on ? "#E2CCFF" : "#C9A8FF"; g.lineWidth = 4.6; g.beginPath(); g.arc(0, 0, 34, -1.57, -1.57 + 6.283 * u); g.stroke(); g.restore(); rLueur(g, 82, 46, 60, "#A070FF", on ? 0.6 : 0.2 * u);
      const A = [[24, 118], [28, 92], [38, 74], [52, 66]], b = t < 0.9 ? [22, 118 - 34 * t / 0.9] : on ? (v => [22 + 118 * v, 84 - 62 * Math.sin(1.9 * v)])(entre(t, 0.9, 2.3)) : route([[140, 25], [150, -14]], entre(t, 2.3, 2.9)); rTrace(g, [[22, 116], [22, 4]], "rgba(255,251,242,.5)"); g.strokeStyle = "#FFE680"; g.lineWidth = 2.8; g.beginPath(); for (let i = 0; i <= 14; i++) { const v = i / 14; g.lineTo(22 + 118 * v, 84 - 62 * Math.sin(1.9 * v)); } g.stroke(); rComprime(g, b[0], b[1], t * 2);
    },
    roue: th => (g, L, H, s) => {
      const t = s % 3, f = t > 0.9; rFond(g, th, L, H); rRampes(g, th, L, H); g.save(); g.translate(80, 48); g.rotate(-0.55 + 0.6 * t); rPlaque(g, 0, 0, 4, 1, 2, i => i === 0 && f ? 0 : ""); g.restore(); g.strokeStyle = "#FFE680"; g.lineWidth = 3; g.lineCap = "round"; for (const d of [0, 3.1416]) { g.beginPath(); g.ellipse(80, 48, 60, 44, 0, d - 0.95, d - 0.3); g.stroke(); const a = d - 0.24; g.save(); g.translate(80 + 60 * Math.cos(a), 48 + 44 * Math.sin(a)); g.rotate(a + 1.45); g.fillStyle = "#FFE680"; poly(g, [[7, 0], [-4, -5], [-4, 5]]); g.fill(); g.restore(); }
      const b = f ? route([[45, 64], [18, 100], [10, 132]], entre(t, 0.9, 2)) : route([[74, 84], [45, 64]], entre(t, 0, 0.9)); if (t < 2) rComprime(g, b[0], b[1], t * 2); rBouts(g, 43, 46, entre(t, 0.9, 1.7)); rPlateau(g, 78, 92, 56);
    },
    tetes: (th, pv) => (g, L, H, s) => {                                           // la machine, ses trois têtes ; chaque coup éteint un voyant
      const t = s % 3, f = t > 0.8, dx = 4 * Math.sin(s * 1.2); rFond(g, th, L, H); rRampes(g, th, L, H); const x0 = 18 + dx, w = 124; g.fillStyle = "rgba(5,0,25,.45)"; rr(g, x0 + 4, 30, w, 22, 8); g.fill(); g.fillStyle = deg(g, 0, 0, 0, 44, ["#FFD070", "#E8A630", "#8E5614"]); rr(g, x0, -6, w, 48, 8); g.fill(); g.save(); g.beginPath(); g.rect(x0, 33, w, 7); g.clip(); g.fillStyle = "#1E130C"; for (let i = 0; i < 13; i++) poly(g, [[x0 + i * 11, 40], [x0 + i * 11 + 5, 40], [x0 + i * 11 + 11, 33], [x0 + i * 11 + 6, 33]]), g.fill(); g.restore();
      g.fillStyle = CR; g.strokeStyle = "#1E130C"; g.lineWidth = 2; g.beginPath(); g.arc(x0 + w / 2, 15, 14, 0, 6.3); g.fill(); g.stroke(); timbre(g, "face", 20, 20, q => dessFace(q, logoOk()), x0 + w / 2, 15, 1.55);
      [-42, 0, 42].forEach((d, i) => { const X = x0 + w / 2 + d, Y0 = 46, reste = i === 1 && f ? pv - 1 : pv; g.fillStyle = rond(g, X - 4, Y0 - 5, 20, ["#FFE0C0", "#F0602C", "#8E2410"]); g.beginPath(); g.arc(X, Y0 - (i === 1 ? 3 * (1 - entre(t, 0.8, 1)) * (f ? 1 : 0) : 0), 13.5, 0, 6.3); g.fill(); g.strokeStyle = "#1E130C"; g.lineWidth = 2; g.stroke(); for (let k = 0; k < pv; k++) { const a = -1.57 + (k - (pv - 1) / 2) * 0.62; g.fillStyle = k < reste ? "#FFF3B0" : "#3A1208"; g.beginPath(); g.arc(X + 8 * Math.cos(a), Y0 + 3 + 8 * Math.sin(a), 2.5, 0, 6.3); g.fill(); } });
      const c = x0 + w / 2, b = f ? route([[c, 68], [112, 100], [146, 60]], entre(t, 0.8, 2.3)) : route([[62, 94], [c, 68]], entre(t, 0, 0.8)); rTrace(g, [[62, 94], [80, 68]], "#FFE680", 3); rPlateau(g, 58, 95, 52); if (t < 2.3) rComprime(g, b[0], b[1], t * 2); rBouts(g, c, 58, entre(t, 0.8, 1.6), "#FFD070");
    },
    rebuts: th => (g, L, H, s) => {                                                // à gauche il s'écarte, à droite il rétrécit
      const t = s % 3, y = 10 + 72 * Math.min(1, t / 0.9), f = adouci(entre(t, 0.9, 1.15)); rFond(g, th, L, H); g.fillStyle = "rgba(255,251,242,.5)"; g.fillRect(79, 6, 2, 108); const R = (x, y0) => { g.save(); g.translate(x, y0); g.rotate(s * 1.5); g.scale(1.1, 1.1); dessRebut(g); g.restore(); };
      const x = 26 + 24 * adouci(entre(t, 0.1, 0.75)); rPlateau(g, x, 88, 42); R(16, t < 0.9 ? y : 82 + 70 * (t - 0.9)); rPlateau(g, 120, 88, 56 - 24 * f, { petit: f > 0.5 }); if (t < 0.9) R(120, y); else rBouts(g, 120, 82, entre(t, 0.9, 1.6), "#8A8298"); rMarque(g, true, 52, 48, t < 2.8 ? entre(t, 0.9, 1.2) : 0); rMarque(g, false, 120, 48, t < 2.8 ? entre(t, 0.9, 1.2) : 0);
      if (f > 0 && t < 2.8) { g.strokeStyle = "#FF9A80"; g.lineWidth = 3; g.lineCap = "round"; for (const d of [-1, 1]) { const a = 120 + d * 34, z = 120 + d * 20; g.beginPath(); g.moveTo(a, 98); g.lineTo(z, 98); g.moveTo(z + d * 5, 93); g.lineTo(z, 98); g.lineTo(z + d * 5, 103); g.stroke(); } }
    },
  };
  const rVent = (g, L, s, y0, y1) => { g.lineCap = "round"; for (let i = 0; i < 6; i++) { const u = (s * 0.45 + i * 0.37) % 1, y = y0 + (y1 - y0) * i / 5, x = -30 + u * (L + 40); g.strokeStyle = "rgba(225,250,255," + 0.85 * Math.sin(u * 3.14) + ")"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 5, x + 30, y); g.moveTo(x + 24, y - 5); g.lineTo(x + 31, y); g.lineTo(x + 24, y + 4); g.stroke(); } };
  const CHIFFRE = ["", "un", "deux", "trois", "quatre", "cinq", "six"], maj = t => t.charAt(0).toUpperCase() + t.slice(1);
  function regles(n) {
    const p = plan(n), th = p.theme, c = (titre, texte, dessin) => ({ titre, texte, dessin }), S = SCENES;
    if (n >= DESSINES.length) return [[
      () => c("Percez contre le vent", "Le vent pousse, et chaque alvéole demande deux coups.", S.epais(th, true)), () => c("Rangez en trois cases", "Ronde à gauche, gélule au centre, triangle à droite.", S.trier(th, 3)),
      () => c("Videz la plus basse", "Le tapis accélère : quatre plaquettes perdues, c'est fini.", S.tapis(th)), () => c("Suivez la lueur", "Noir complet, et deux coups pour l'aluminium épais.", S.nuit(th, true)),
      () => c("Suivez le jour allumé", "Lui seul s'ouvre, et le vent dévie le comprimé.", S.jours(th, true)), () => c("Gardez-en un en jeu", "Deux comprimés dans le vent : un seul suffit à continuer.", S.deux(th, false, true)),
      () => c("Épargnez les rouges", "Une rouge percée : 4 secondes de moins. Visez à côté.", S.rouges(th)), () => c("Suivez les deux lueurs", "Deux comprimés dans le noir : gardez-en un en jeu.", S.deux(th, true)),
      () => c("Jouez avec l'aimant", "Anneau plein : la bobine attire les comprimés.", S.aimant(th)), () => c("Éteignez les têtes", maj(CHIFFRE[p.machine ? p.machine.pv : 4]) + " coups par tête rouge, et la machine s'arrête.", S.tetes(th, p.machine ? p.machine.pv : 4)),
    ][(n - DESSINES.length) % TOURNEES.length]()];
    return [
      () => [c("Glissez le plateau", "Le plateau suit votre doigt : placez-le sous le comprimé.", S.glisser(th)), c("Lâchez pour lancer", "Le pointillé balaie : levez le doigt quand il vise bien.", S.lancer(th)), c("Visez avec le bord", "Au milieu, il monte droit. Au bord, il part de côté.", S.bord(th)), c("Percez les alvéoles", "Atteignez le nombre demandé avant la fin du temps.", S.percer(th))],
      () => [c("Rangez par forme", "La ronde dans la case ronde, la gélule dans l'autre.", S.trier(th, 2)), c("Percez en série", "Plus il en perce sans toucher le plateau, plus ça rapporte.", S.serie(th))],
      () => [c("Videz-les à temps", "Une plaquette qui passe la ligne jaune est perdue.", S.tapis(th)), c("Visez l'alvéole d'or", "Tout droit depuis le plateau : gros bonus.", S.or(th))],
      () => [c("Frappez deux fois", "Aluminium épais : il plie, puis il cède.", S.epais(th)), c("Attrapez les gélules", "Plateau large, perforant, un comprimé de plus, ou filet.", S.gelules(th))],
      () => [c("Suivez le jour allumé", "Seule la colonne éclairée s'ouvre, puis la suivante.", S.jours(th))],
      () => [c("Comptez avec le vent", "Il pousse le comprimé : placez-vous plus loin.", S.vent(th))],
      () => [c("Épargnez les rouges", "Chaque alvéole rouge percée coûte 4 secondes.", S.rouges(th)), c("Gardez-en un en jeu", "Deux comprimés : si l'un tombe, l'autre continue.", S.deux(th))],
      () => [c("Suivez la lueur", "Dans le noir, seul le comprimé éclaire les plaquettes.", S.nuit(th))],
      () => [c("Jouez avec l'aimant", "Anneau plein : la bobine attire le comprimé.", S.aimant(th)), c("Percez la roue", "Elle tourne : guettez l'alvéole qui vient à vous.", S.roue(th))],
      () => [c("Éteignez les têtes", "Quatre coups par tête rouge : trois têtes à arrêter.", S.tetes(th, 4)), c("Évitez les rebuts", "La boule noire à piquants rétrécit le plateau.", S.rebuts(th))],
    ][Math.max(0, n)]();
  }

  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), n = opt.niveau || 0, p = plan(n), s = Object.assign(creer(p, opt.graine || tirage(n)), { attend: true }), th = THEMES[p.theme];
    const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches), tactile = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;
    const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.6, 1.1];
    let fiche = !!opt.fiche, ficheT = 0, horl = 0, clos = false, tFin = 0, minuterie = 0, dit = 0, plus = 0, vuP = 0, secousse = 0, msg = "", msgC = Y, msgT = -9, decor = null, rDecor = 0, logoVu = false, compteEclats = 0;
    const eclatsBouts = [], bulles = [], envols = [], ondes = [], feux = [], traine = new Map(), sprites = {}, plaques = new Map(), eclairs = [], recolte = [];
    cv.setAttribute("aria-label", "Le casse-blisters. " + p.titre + " : " + p.objectif + ". Flèches gauche et droite pour glisser le plateau, espace pour lancer.");

    /* ----- images préparées à la définition de l'écran ----- */
    const sprite = (cle, w, h, f) => { let c = sprites[cle]; if (!c) { const q = Math.min(3, rDecor * 1.15); c = toile(w * q, h * q); c.w = w; c.h = h; const g = c.getContext("2d"); g.scale(q, q); g.translate(w / 2, h / 2); f(g); sprites[cle] = c; } return c; };
    const poser = (c, x, y, k, kh) => ctx.drawImage(c, x - c.w * k / 2, y - c.h * (kh || k) / 2, c.w * k, c.h * (kh || k));
    const halo = c => sprite("h" + c, 100, 100, g => { g.fillStyle = rond(g, 0, 0, 50, [voile(c, 0.95), voile(c, 0.42), voile(c, 0.13), voile(c, 0)]); g.fillRect(-50, -50, 100, 100); });
    const eclairer = (x, y, z, c, a, k) => { if (a < 0.02 || (ALLEGE.cran > 1 && a < 0.5)) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; const e = ech(y) * (k || 1); poser(halo(c), px(x, y), py(y, z), e, e * 0.82); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; };
    // Trois éclats par seconde au plus, toutes causes confondues ; aucun en mouvement réduit.
    const flash = (x, y, c, k, d) => { if (calme) return; while (eclairs.length && horl - eclairs[0] > 1) eclairs.shift(); if (eclairs.length >= 3) return; eclairs.push(horl); compteEclats++; feux.push({ x, y, c, k: k || 1, d: d || 0.45, t: 0 }); };
    // Une alvéole intacte : bulle de plastique bombée, pastille dessous. ferme : opercule fumé (jour pas encore venu) ; alu 2 : coque épaisse, 1 : coque fendue.
    const dome = (coul, etat) => sprite("d" + coul + etat, 34, 36, g => dessDome(g, coul, etat));
    // La plaquette : feuille d'aluminium gaufrée, tranche, ombre, trous déchirés. Repeinte seulement quand une alvéole cède.
    function plaque(q) {
      let c = plaques.get(q); if (c && c.v === q.version) return c;
      const m = 14, k = Math.min(2.6, rDecor), w = q.larg + 2 * m, h = q.haut + 2 * m; if (!c) { c = toile(w * k, h * k); c.w = w; c.h = h; plaques.set(q, c); }
      const g = c.getContext("2d"); c.v = q.version; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.translate(w / 2, h / 2); const a = q.larg / 2, b = q.haut / 2, alu = q.piege ? ["#F7B2A4", "#D8513C", "#FFD2C6", "#B83322", "#F09A88"] : ["#C2C9D8", "#F4F7FC", "#A7AFC2", "#E8EDF6", "#8E96AB"];
      const forme = () => { const M = new Set(q.A.map(z => z.c + "," + z.r)); if (M.size === q.C * q.R) return rr(g, -a, -b, 2 * a, 2 * b, 6); g.beginPath(); q.A.forEach(z => { g.roundRect(z.lx - q.pas / 2 - 2, z.ly - PITCH / 2 - 2, q.pas + 4, PITCH + 4, 6); }); };
      g.save(); g.shadowColor = "rgba(5,0,25,.6)"; g.shadowBlur = 7 * k; g.shadowOffsetX = 4 * k; g.shadowOffsetY = 7 * k; forme(); g.fillStyle = "#555D73"; g.fill(); g.restore(); g.save(); g.translate(0, 3.2); forme(); g.fillStyle = q.piege ? "#7A1C10" : "#5C647A"; g.fill(); g.restore();
      forme(); g.fillStyle = deg(g, -a, -b, a, b, alu); g.fill(); g.save(); forme(); g.clip(); g.strokeStyle = "rgba(70,78,105,.17)"; g.lineWidth = 0.7; for (let i = -a - b; i < a + b; i += 5) { g.beginPath(); g.moveTo(i, -b); g.lineTo(i + 2 * b, b); g.moveTo(i + 2 * b, -b); g.lineTo(i, b); g.stroke(); }
      if (q.piege) { g.fillStyle = "rgba(255,245,238,.5)"; for (let i = -a - b; i < a; i += 22) poly(g, [[i, b], [i + 9, b], [i + 9 + 2 * b, -b], [i + 2 * b, -b]]), g.fill(); }
      if (q.jours) for (let i = 0; i < q.C; i++) { const x = (i - (q.C - 1) / 2) * q.pas; if (i === s.jour) { g.fillStyle = "rgba(255,214,120,.75)"; g.fillRect(x - q.pas / 2, -b, q.pas, 2 * b); } }
      g.strokeStyle = "rgba(60,66,92,.45)"; g.lineWidth = 1; g.setLineDash([2.5, 2.5]); for (let i = 1; i < q.C; i++) { const x = (i - q.C / 2) * q.pas; g.beginPath(); g.moveTo(x, -b); g.lineTo(x, b); g.stroke(); } for (let j = 1; j < q.R; j++) { const y = (j - q.R / 2) * PITCH; g.beginPath(); g.moveTo(-a, y); g.lineTo(a, y); g.stroke(); } g.setLineDash([]); g.restore();
      forme(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.9; g.stroke();
      q.A.forEach((z, i) => { if (z.pv > 0) return; g.save(); g.translate(z.lx, z.ly); g.rotate(i * 1.7); dessTrou(g, i); g.restore(); });
      return c;
    }
    const compr = () => sprite("bille", 26, 26, dessCompr);
    const face = () => sprite("face" + logoVu, 20, 20, g => dessFace(g, logoVu));

    /* ----- messages, éclats, évènements du cœur ----- */
    const annoncer = (t, c) => { msg = t; msgC = c || Y; msgT = horl; };
    const bulle = (x, y, t, c) => { if (!t) return; const X = px(x, y); let Yb = py(y, 14); for (let k = 0; k < 6 && bulles.some(b => b.t < 0.8 && Math.abs(b.x - X) < 21 + 3.4 * (b.m.length + t.length) && Math.abs(b.y - Yb) < 17); k++) Yb -= 18; bulles.push({ x: X, y: Yb, t: 0, m: t, c: c || Y }); if (bulles.length > 8) bulles.shift(); };   // jamais l'une sur l'autre
    const gerbe = (x, y, k, v, C) => { if (calme) return; if (ALLEGE.cran) k = Math.ceil(k / 2); for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); eclatsBouts.push({ x: px(x, y), y: py(y, 6), vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * 0.5, t: 0, m: 0.5 + Math.random() * 0.5, r: Math.random() * 6, w: Math.random() * 16 - 8, l: 2 + Math.random() * 3.5, c: C ? C[i % C.length] : 0 }); } if (eclatsBouts.length > 110) eclatsBouts.splice(0, eclatsBouts.length - 110); };
    const NOM = { large: ["Plateau élargi", "#7BE0B0"], perce: ["Comprimé perforant", O], double: ["Un comprimé de plus", P], filet: ["Film de secours", "#8FC7E8"] };
    let tic = -9; const petit = q => { if (horl - tic > 0.08) { tic = horl; vib(q); } };
    const gain = v => { plus += v; return v ? " + " + v : ""; };                    // ce qui s'affiche est exactement ce qui est gagné en haut
    const JOUE = {
      vise: e => bulle(e.x, e.y, "Tir direct" + gain(e.v), "#8FD6FF"), rattrape: e => bulle(e.x, YP - 26, "Du bord" + gain(e.v), "#8FD6FF"), tenue: e => { annoncer(e.v.k + " renvois sans le perdre" + gain(e.v.g), "#7BE0B0"); vib("ok"); },
      plateau: e => { ondes.push({ x: e.x, y: YP, t: 0, c: th.vif, r: 24, d: 0.3 }); petit("tic"); }, bord: () => {}, lance: () => vib("coup"),
      perce: e => { gerbe(e.x, e.y, 7, 120); flash(e.x, e.y, COUL[e.v.coul], 1.1, 0.4); petit("tic"); bulle(e.x, e.y, gain(e.v.g).trim(), e.v.serie > 4 ? "#FF9BD0" : e.v.serie > 1 ? Y : CR); }, plie: e => { bulle(e.x, e.y, gain(e.v).trim(), "#CFC0F5"); gerbe(e.x, e.y, 3, 70); petit("coup"); }, refus: e => ondes.push({ x: e.x, y: e.y, t: 0, c: "#B9A6F0", r: 16, d: 0.25 }), tole: () => petit("tic"),
      serie: e => { bulle(e.x, e.y - 24, "Série × " + e.v, FETE[(e.v / 5) % 5 | 0]); vib("ok"); }, or: e => { bulle(e.x, e.y - 24, (e.v.d ? "En plein dans l'or" : "Or, par ricochet") + gain(e.v.g), Y); vib(e.v.d ? "bravo" : "ok"); flash(e.x, e.y, Y, 2.2, 0.6); gerbe(e.x, e.y, 12, 170, [Y, "#FFF3B0"]); },
      vide: e => envol(e, false), trait: e => { envol(e, true); }, jour: e => { annoncer((e.v.k >= 7 ? "Semaine terminée" : JOURS[e.v.k - 1] + " fini, place à " + JOURS[e.v.k % 7]) + gain(e.v.g), "#FFD98A"); vib("ok"); flash(e.x, e.y, "#FFD98A", 2.5, 0.6); s.plaq.forEach(q => q.version++); },
      rouge: e => { bulle(e.x, e.y, "Lot rappelé : -4 s", "#FF8A70"); gerbe(e.x, e.y, 8, 120, ["#D8402B", "#F7B2A4"]); vib("rate"); if (!calme) secousse = 0.22; }, echappe: e => { annoncer(s.machine ? "Plaquette échappée : -3 s" : "Plaquette échappée : " + e.v + " sur 4", O); vib("rate"); if (!calme) secousse = 0.2; },
      souffle: e => { ondes.push({ x: e.x, y: e.y, t: 0, c: "#D8F4FF", r: 46, d: 0.6 }); bulle(e.x, e.y, "Bouffée d'air", "#D8F4FF"); }, aimant: () => {}, dore: () => {}, pond: () => vib("tic"),
      bonus: e => { const [t, c] = NOM[e.v.k]; annoncer(t + gain(e.v.g), c); flash(e.x, e.y - 10, c, 2, 0.6); vib("ok"); }, rebut: e => { annoncer("Rebut ! Plateau rétréci", O); vib("rate"); gerbe(e.x, e.y, 8, 110, ["#6C6478", "#3E364C"]); }, esquive: () => {},
      range: e => { if (e.v.ok) { ondes.push({ x: e.x, y: YP - 4, t: 0, c: COUL[e.v.coul], r: 20, d: 0.3 }); bulle(e.x, e.y - 20, (p.cases > 1 ? "Bien rangée" : "") + gain(e.v.g), "#7BE0B0"); petit("ok"); } else { bulle(e.x, e.y - 20, "Mauvaise case", "#FF9A80"); petit("rate"); } }, cinq: e => { annoncer(e.v.k + " bien rangées d'affilée" + gain(e.v.g), "#7BE0B0"); vib("bravo"); flash(e.x, e.y, "#7BE0B0", 2.5, 0.6); },
      filet: e => { ondes.push({ x: e.x, y: YF - 10, t: 0, c: "#8FC7E8", r: 60, d: 0.5 }); annoncer("Le film l'a rattrapé", "#8FC7E8"); vib("ok"); }, tombe: () => vib("tic"), offert: () => annoncer("Faux départ : il vous est rendu", "#8FC7E8"), perdu: e => { if (e.v > 0) annoncer("Comprimé perdu, reste " + e.v, O); vib("rate"); if (!calme) secousse = 0.2; },
      coup: e => { bulle(e.x, e.y + 8, gain(e.v).trim(), CR); gerbe(e.x, e.y, 9, 150, ["#FFD070", "#FF9A40"]); flash(e.x, e.y, "#FFB040", 1.7, 0.4); vib("coup"); if (!calme) secousse = 0.12; }, adresse: e => bulle(e.x, e.y + 30, "Tir direct" + gain(e.v), Y), tete: e => { annoncer((e.v.k < 3 ? "Tête " + e.v.k + " arrêtée" : "Machine à l'arrêt") + gain(e.v.g), "#7BE0B0"); vib("boum"); gerbe(e.x, e.y, 26, 220, ["#FFD070", "#FF7A30", "#FFF"]); flash(e.x, e.y, "#FF9A40", 3.4, 0.8); if (!calme) secousse = 0.3; },
      fournee: () => { annoncer("Seconde fournée !", "#FFD98A"); vib("ok"); }, reussi: e => { annoncer("Prime d'objectif" + gain(e.v.g), "#7BE0B0"); vib("bravo"); flash(LX / 2, 260, "#7BE0B0", 6, 1); gerbe(LX / 2, 240, 34, 260, FETE); }, net: e => { annoncer("Table nette" + gain(e.v), Y); vib("bravo"); flash(LX / 2, 200, Y, 6, 1); }, fin: () => {},
    };
    function envol(e, trait) { const q = e.v.q; envols.push({ c: plaque(q), x: px(q.x, q.y), y: py(q.y), k: ech(q.y), ang: q.ang, t: 0, d: q.x > LX / 2 ? 1 : -1 }); plaques.delete(q); if (trait) { bulle(q.x, q.y, "Vidée d'un trait" + gain(e.v.g), "#7BE0B0"); flash(q.x, q.y, "#7BE0B0", 2.6, 0.6); } else bulle(q.x, q.y, "Plaquette vidée" + gain(e.v.g), CR); vib("ok"); gerbe(q.x, q.y, 14, 190); }

    /* ----- ce qui bouge ----- */
    const ombre = (x, y, rx, ry, a) => { ctx.fillStyle = "rgba(5,0,25," + (a || 0.35) + ")"; ctx.beginPath(); ctx.ellipse(px(x, y) + 3, py(y) + 4, rx * ech(y), ry * ech(y), 0, 0, 6.3); ctx.fill(); };
    function dPlaquette(q) {
      const X = px(q.x, q.y), Yy = py(q.y), e = ech(q.y), v = aplat(q.y), c = plaque(q); ctx.save(); ctx.translate(X, Yy); ctx.scale(e, v); if (q.ang) ctx.rotate(q.ang); ctx.drawImage(c, -c.w / 2, -c.h / 2, c.w, c.h);
      if (!calme && !ALLEGE.cran) { const u = ((horl * 0.16 + q.x0 / 400) % 1) * 3 - 1, a = q.larg / 2, x = a * 2 * u - a; if (x > -a - 30 && x < a + 30) { ctx.beginPath(); ctx.roundRect(-a, -q.haut / 2, 2 * a, q.haut, 6); ctx.clip(); ctx.globalCompositeOperation = "lighter"; const g = ctx.createLinearGradient(x - 24, 0, x + 24, 10); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,.4)"); g.addColorStop(1, "rgba(255,255,255,0)"); if (q.n === q.C * q.R) { ctx.fillStyle = g; ctx.fillRect(x - 26, -q.haut / 2, 52, q.haut); } } } ctx.restore();
      for (const a of q.A) if (a.pv > 0) { const [x, y] = monde(q, a), et = q.piege ? "" : q.jours && a.c !== s.jour ? "ferme" : a.max > 1 ? a.pv > 1 ? "alu" : "fendu" : "", k = ech(y), u = Math.max(0, 1 - (s.t - a.choc) / 0.18), or = s.or && s.or.a === a; if (or) eclairer(x, y, 6, "#FFD23C", calme ? 0.8 : 0.62 + 0.3 * Math.sin(horl * 3), 0.78); poser(dome(q.piege ? 5 : q.coul, et), px(x, y), py(y, 3), k * (1 + 0.1 * u), k * (0.93 - 0.2 * u)); if (or) { ctx.strokeStyle = "#FFE680"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px(x, y), py(y, 3), 13.5 * k, 12 * k, 0, 0, 6.3); ctx.stroke(); } if (a.bonus) { ctx.fillStyle = GELULE[a.bonus]; ctx.strokeStyle = "#FFF"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(px(x, y) + 7 * k, py(y, 3) - 6 * k, 3.6 * k, 0, 6.3); ctx.fill(); ctx.stroke(); } }
      if (q.jours) for (let i = 0; i < q.C; i++) { const x = q.x + (i - (q.C - 1) / 2) * q.pas, y = q.y + q.haut / 2 + 9; texte(ctx, JOURS[i], px(x, y), py(y), 9, i === s.jour ? "#FFE08A" : i < s.jour ? "#7BE0B0" : "rgba(255,255,255,.55)"); }
    }
    function dTapis() { for (const x of [54, 160, 266]) for (let i = 0; i < 9; i++) { const y = (i * 48 + s.t * p.tapis.v) % 432 - 24; if (y < 4 || y > LIGNE - 16) continue; const e = ech(y); ctx.strokeStyle = "rgba(255,166,61," + (0.18 + 0.2 * y / LIGNE) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(x - 12, y), py(y)); ctx.lineTo(px(x, y + 9), py(y + 9)); ctx.lineTo(px(x + 12, y), py(y)); ctx.stroke(); } }
    function dVent() {
      const v = s.venta, a = Math.abs(v), V = p.vent; if (a < 0.08) return; ctx.lineCap = "round"; for (let i = 0; i < (ALLEGE.cran ? 8 : 18); i++) { const y = V.y0 + 8 + (i * 47) % (V.y1 - V.y0 - 12), u = calme ? (i * 0.137) % 1 : ((horl * (0.5 + i % 4 * 0.12) * Math.sign(v) + i * 0.137) % 1 + 1) % 1, x = u * 380 - 30, l = 20 + i % 3 * 12, x0 = Math.max(0, Math.min(LX, x)), x1 = Math.max(0, Math.min(LX, x + l)); if (x1 - x0 < 3) continue; ctx.strokeStyle = "rgba(225,250,255," + 0.42 * a * Math.sin(u * 3.14) + ")"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(px(x0, y), py(y, 8)); ctx.quadraticCurveTo(px((x0 + x1) / 2, y), py(y, 14), px(x1, y), py(y, 8)); ctx.stroke(); }
      for (const c of [0, 1]) for (const y of [V.y0 + 20, V.y1 - 20]) { const x = c ? LX - 2 : 2, d = v * 20; ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(x, y), py(y, 16)); ctx.quadraticCurveTo(px(x, y) + d * 0.5, py(y, 22 - 8 * a + (calme ? 0 : 2 * Math.sin(horl * 9))), px(x, y) + d, py(y, 14 + (calme ? 0 : 3 * Math.sin(horl * 9 + 1)))); ctx.stroke(); }
    }
    function dAimant() { const A = p.aimant, X = px(A.x, A.y), Yy = py(A.y), on = s.aimantOn, u = s.aimantU || 0; ctx.save(); ctx.translate(X, Yy); ctx.scale(1, 0.8); if (on) { for (let i = 0; i < 4; i++) { const v = calme ? i / 4 : ((i / 4 - horl * 1.1) % 1 + 1) % 1; ctx.strokeStyle = "rgba(190,150,255," + 0.75 * (1 - v) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22 + v * 130, 0, 6.3); ctx.stroke(); } } else { ctx.strokeStyle = "rgba(190,150,255,.75)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 36, -1.57, -1.57 + 6.283 * Math.min(1, u)); ctx.stroke(); } ctx.restore(); eclairer(A.x, A.y, 6, "#A070FF", on ? 0.95 : 0.25 + 0.3 * u, on ? 2.2 : 1.2); }
    function dMachine() {
      const M = s.machine, y = M.bas, e = ech(y), x0 = px(M.x - M.dw, y), x1 = px(M.x + M.dw, y), b = py(y), t = b - 62, tx0 = px(M.x - M.dw, YT) - 2, tx1 = px(M.x + M.dw, YT) + 2, w = x1 - x0, fini = s.fait >= p.but;
      ctx.fillStyle = "rgba(5,0,25,.45)"; ctx.beginPath(); ctx.roundRect(x0 + 6, b - 8, w, 26, 10); ctx.fill();
      ctx.fillStyle = deg(ctx, 0, t - 26, 0, t, ["#FFDA86", "#E8A630"]); poly(ctx, [[tx0 + 8, t - 24], [tx1 - 8, t - 24], [x1, t], [x0, t]]); ctx.fill(); ctx.fillStyle = deg(ctx, 0, t, 0, b, ["#F0B440", "#D88F22", "#8E5614"]); ctx.beginPath(); ctx.roundRect(x0, t, w, b - t, [2, 2, 10, 10]); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(x0, t, w, 1.5);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, b - 12, w, 9); ctx.clip(); ctx.fillStyle = "#1E130C"; for (let i = -1; i < 22; i++) poly(ctx, [[x0 + i * 13, b - 3], [x0 + i * 13 + 6.5, b - 3], [x0 + i * 13 + 13, b - 12], [x0 + i * 13 + 6.5, b - 12]]), ctx.fill(); ctx.restore();
      const cx = (x0 + x1) / 2; for (const c of [-1, 1]) { const X = cx + c * 62; ctx.fillStyle = "#2A1C12"; ctx.beginPath(); ctx.roundRect(X - 27, t + 8, 54, 34, 5); ctx.fill(); for (let i = 0; i < 4; i++) { ctx.fillStyle = deg(ctx, 0, t + 11 + i * 7.5, 0, t + 17 + i * 7.5, ["#F4F7FC", "#7C869C"]); ctx.beginPath(); ctx.roundRect(X - 23, t + 11 + i * 7.5, 46, 6, 3); ctx.fill(); if (!fini) { ctx.fillStyle = "rgba(40,30,60,.5)"; const o = calme ? 10 : (horl * 34 * c + i * 11) % 46; ctx.fillRect(X - 23 + (o + 46) % 46, t + 11 + i * 7.5, 3, 6); } } }
      ctx.fillStyle = CR; ctx.strokeStyle = "#1E130C"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, t + 24, 21, 0, 6.3); ctx.fill(); ctx.stroke(); if (logoVu) ctx.drawImage(LOGO, cx - 18, t + 6, 36, 36); else texte(ctx, "P", cx, t + 26, 24, N);
      for (const T of M.tetes) { const X = px(M.x + T.dx, y), Yy = py(y + 8), k = e, u = calme ? 0 : Math.max(0, 1 - (s.t - T.choc) / 0.2); ctx.fillStyle = deg(ctx, X - 11, 0, X + 11, 0, ["#5B6478", "#EDF1F8", "#4B5468"]); ctx.fillRect(X - 9 * k, b - 6, 18 * k, 12); if (T.pv > 0) { eclairer(M.x + T.dx, y + 8, 0, "#FF5A30", 0.6, 0.9); ctx.fillStyle = rond(ctx, X - 5, Yy - 6 - u * 4, 24, ["#FFE0C0", "#F0602C", "#8E2410"]); ctx.beginPath(); ctx.arc(X, Yy - u * 4, 16 * k, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#1E130C"; ctx.lineWidth = 2; ctx.stroke(); for (let i = 0; i < T.max; i++) { const a = -1.57 + (i - (T.max - 1) / 2) * 0.62; ctx.fillStyle = i < T.pv ? "#FFF3B0" : "#3A1208"; ctx.beginPath(); ctx.arc(X + 9 * Math.cos(a) * k, Yy + 3 + 9 * Math.sin(a) * k - u * 4, 2.5, 0, 6.3); ctx.fill(); } } else { ctx.fillStyle = "#3B3542"; ctx.beginPath(); ctx.arc(X, Yy, 13 * k, 0, 3.15); ctx.fill(); if (!calme) for (let i = 0; i < 3; i++) { const v = (horl * 0.5 + i / 3) % 1; ctx.fillStyle = "rgba(200,190,200," + 0.35 * (1 - v) + ")"; ctx.beginPath(); ctx.arc(X + Math.sin(v * 5 + i) * 5, Yy - v * 46, 4 + v * 9, 0, 6.3); ctx.fill(); } } }
    }
    function dPastilleT(o) {
      ombre(o.x, o.y, 8, 5, 0.3); const X = px(o.x, o.y), Yy = py(o.y, 5), k = ech(o.y);
      if (o.rebut) { ctx.save(); ctx.translate(X, Yy); ctx.scale(k, k); if (!calme) ctx.rotate(o.y * 0.03); dessRebut(ctx); ctx.restore(); return; }
      if (o.bonus) { eclairer(o.x, o.y, 5, GELULE[o.bonus], 0.7, 0.8); poser(sprite("b" + o.bonus, 40, 26, g => dessGelule(g, o.bonus)), X, Yy, k); return; }
      ctx.save(); ctx.translate(X, Yy); ctx.scale(k, k * 0.95); if (!calme) ctx.rotate(Math.sin(o.r + o.y * 0.02) * 0.5); poser(sprite("p" + o.coul, 28, 28, g => pastille(g, o.coul, 8.2)), 0, 0, 1); ctx.restore();
    }
    function dComprime(b) {
      let T = traine.get(b); if (!T) traine.set(b, T = []); const X = px(b.x, b.y), z = 6 + (b.saut ? 10 : 0), Yy = py(b.y, z), k = ech(b.y), feu = s.perceT > 0; T.push(X, Yy); if (T.length > 24) T.splice(0, 2);
      if (!calme && !b.colle) for (let i = 0; i < T.length - 2; i += 2) { const u = i / T.length; ctx.fillStyle = feu ? "rgba(255,150,50," + 0.5 * u + ")" : "rgba(255,251,242," + 0.3 * u + ")"; ctx.beginPath(); ctx.arc(T[i], T[i + 1], 8 * k * (0.35 + 0.6 * u), 0, 6.3); ctx.fill(); }
      ombre(b.x + (b.saut ? 4 : 0), b.y + (b.saut ? 6 : 2), 9, 6.5, 0.42); eclairer(b.x, b.y, z, feu ? "#FF8A28" : p.nuit ? "#FFE9B0" : th.vif, feu ? 0.95 : p.nuit ? 0.8 : 0.42, feu ? 1 : p.nuit ? 1.2 : 0.75); poser(compr(), X, Yy, k * 1.1); ctx.save(); ctx.translate(X, Yy); if (!calme) ctx.rotate(b.rot * 0.35); poser(face(), 0, 0, k * 1.1); ctx.restore(); if (b.guide > 0) { ctx.strokeStyle = "rgba(123,224,176," + Math.min(1, b.guide * 2) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Yy, 13 * k, 0, 6.3); ctx.stroke(); }
      if (b.colle && !fiche) { const a = visee(b), L = []; for (let d = 26; d < 130; d += 15) L.push([b.x + Math.sin(a) * d, b.y - Math.cos(a) * d]); L.forEach(([x, y], i) => { ctx.fillStyle = "rgba(255,240,170," + (1 - i * 0.11) + ")"; ctx.beginPath(); ctx.arc(px(x, y), py(y, 6), 3.4 - i * 0.25, 0, 6.3); ctx.fill(); }); }
    }
    // Le comprimé redescend : le premier tronçon de son prochain départ, d'après l'endroit où il va toucher le plateau.
    function dTir() {
      const b = s.billes.filter(b => !b.colle && b.vy > 0 && b.y < YP - RB).sort((a, c) => c.y - a.y)[0]; if (!b || clos) return; const dt = (YP - RB - b.y) / b.vy; if (dt > 0.7) return; const m = RB, w = LX - 2 * m; let x = b.x - m + b.vx * dt; x = ((x % (2 * w)) + 2 * w) % (2 * w); if (x > w) x = 2 * w - x; x += m;
      if (Math.abs(x - s.x) > s.larg / 2 + RB * 0.6) return; const a = coeur.angleDe(bornes((x - s.x) / (s.larg / 2 + 5), -1, 1)); for (let i = 0; i < 7; i++) { const d = 14 + i * 15, X = x + Math.sin(a) * d, Y0 = YP - RB - Math.cos(a) * d; if (X < 0 || X > LX) break; ctx.fillStyle = "rgba(255,240,170," + (0.85 - i * 0.1) + ")"; ctx.beginPath(); ctx.arc(px(X, Y0), py(Y0, 6), 3 - i * 0.22, 0, 6.3); ctx.fill(); }
    }
    function dPlateau() {
      dTir();
      const y = YP + 8, X = px(s.x, y), w = s.larg * ech(y), Yh = py(YP) - 3; ctx.fillStyle = "rgba(5,0,25,.5)"; ctx.beginPath(); ctx.ellipse(X + 4, Yh + 28, w / 2 + 5, 8, 0, 0, 6.3); ctx.fill();
      dessPlateau(ctx, X, Yh, w, { cases: p.cases, petit: s.petitT > 0, large: Math.min(1, s.largeT / 2), forme: i => poser(sprite("p" + i, 28, 28, g => pastille(g, i, 8.2)), 0, 0, 0.62), dedans: (X, Y0) => { const R = recolte.slice(-Math.floor((w - 18) / 8)); R.forEach((c, i) => poser(sprite("p" + c, 28, 28, g => pastille(g, c, 8.2)), X + (i - (R.length - 1) / 2) * 8, Y0 + 8 - (i % 2), 0.42)); } });
    }
    const nuit = p.nuit ? toile(W / 4, H / 4) : null;
    function dNuit() {
      const g = nuit.getContext("2d"); g.setTransform(0.25, 0, 0, 0.25, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = s.reussi ? "rgba(3,2,22,.35)" : "rgba(3,2,22,.84)"; g.fillRect(0, FOND, W, H); g.globalCompositeOperation = "destination-out";
      const trou = (x, y, R, a) => { g.fillStyle = rond(g, x, y, R, ["rgba(0,0,0," + a + ")", "rgba(0,0,0," + a * 0.75 + ")", "rgba(0,0,0,0)"]); g.fillRect(x - R, y - R, 2 * R, 2 * R); };
      s.billes.forEach(b => trou(px(b.x, b.y), py(b.y), 98, 1)); trou(px(s.x, YP), py(YP), 74, 0.95); s.past.forEach(o => trou(px(o.x, o.y), py(o.y), 34, 0.9)); feux.forEach(f => trou(px(f.x, f.y), py(f.y), 70 + 40 * f.k, 1 - f.t / f.d)); if (s.or) { const [x, y] = monde(s.or.q, s.or.a); trou(px(x, y), py(y), 34, 0.9); } ctx.drawImage(nuit, 0, 0, W, H);
    }
    /* ----- le bandeau du haut ----- */
    const NOMS = { percer: "ALVÉOLES", ranger: "BIEN RANGÉES", vider: "PLAQUETTES", jours: "JOURS", machine: "TÊTES ARRÊTÉES" };
    function bandeau() {
      ctx.fillStyle = deg(ctx, 0, 0, 0, HAUT, ["#3A1A94", "#1C0552"]); ctx.fillRect(0, 0, W, HAUT); ctx.fillStyle = "#ECD567"; ctx.fillRect(0, HAUT - 2, W, 2); const boite = (x, w) => { ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.beginPath(); ctx.roundRect(x, 4, w, HAUT - 10, 8); ctx.fill(); }; boite(5, 62); boite(71, 180); boite(255, 100);
      const sec = Math.max(0, Math.ceil(s.reste)), al = sec <= 10 && !s.reussi && !clos; ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(20, 21, 9, 0, 6.3); ctx.stroke(); ctx.strokeStyle = al ? O : Y; ctx.beginPath(); ctx.arc(20, 21, 9, -1.57, -1.57 + 6.283 * Math.max(0, Math.min(1, s.reste / (s.reussi ? RG.prolonge : p.temps)))); ctx.stroke(); texte(ctx, sec, 48, 22, 19, al ? "#FF9A70" : CR);
      const f = Math.min(p.but, s.fait), av = avance(s); texte(ctx, s.reussi && p.genre === "percer" ? "PROLONGATION" : NOMS[p.genre], 79, 13.5, 10, "#CFC0F5", "left"); texte(ctx, f + " / " + p.but, 244, 13.5, 13, Y, "right"); ctx.fillStyle = "rgba(10,2,40,.7)"; ctx.beginPath(); ctx.roundRect(79, 23, 164, 10, 5); ctx.fill(); if (av > 0.01) { ctx.fillStyle = deg(ctx, 79, 0, 243, 0, ["#3E9B76", "#7BE0B0"]); ctx.beginPath(); ctx.roundRect(79, 23, Math.max(10, 164 * av), 10, 5); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillRect(83, 24.5, Math.max(2, 164 * av - 8), 1.8); }
      texte(ctx, "COMPRIMÉS", 348, 13.5, 10, "#CFC0F5", "right"); const nb = Math.min(6, s.vies); for (let i = 0; i < nb; i++) { poser(compr(), 342 - i * 14, 29, 0.55); poser(face(), 342 - i * 14, 29, 0.55); }
      if (p.genre === "vider") for (let i = 0; i < 4; i++) { const x = 252 + i * 10; ctx.fillStyle = i < s.echap ? "#FF6A48" : "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.roundRect(x, 25, 7.5, 8, 2); ctx.fill(); }
    }
    function conseil() { const b = s.billes.find(b => b.colle); if (!b || clos || fiche) return; const y = py(345); ctx.fillStyle = "rgba(20,4,62,.85)"; rr(ctx, 48, y - 15, 264, 30, 15); ctx.fill(); texte(ctx, tactile ? "Glissez pour viser, lâchez pour lancer" : "Cliquez ou espace pour lancer", 180, y + 1, 13, Y); }
    /* ----- la fiche du premier niveau : quatre vignettes dessinées ----- */
    function dFiche() {
      ctx.fillStyle = "rgba(12,3,48,.82)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = CR; ctx.beginPath(); ctx.roundRect(14, 54, 332, 512, 20); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, "Le casse-blisters", 180, 80, 21, N); texte(ctx, "Un comprimé qui rebondit, des plaquettes à percer", 180, 102, 12, "#4A3A86");
      const mini = (x, y, c, k, trou) => { ctx.fillStyle = "#5C647A"; ctx.beginPath(); ctx.roundRect(x - k * 13, y - 10, k * 26, 26, 5); ctx.fill(); ctx.fillStyle = deg(ctx, x - k * 13, y - 13, x + k * 13, y + 13, ["#C2C9D8", "#F4F7FC", "#A7AFC2"]); ctx.beginPath(); ctx.roundRect(x - k * 13, y - 13, k * 26, 26, 5); ctx.fill(); for (let i = 0; i < k; i++) { const X = x + (i - (k - 1) / 2) * 25; if (i === trou) { ctx.fillStyle = "#1A0A3C"; ctx.beginPath(); ctx.arc(X, y, 8, 0, 6.3); ctx.fill(); } else poser(dome(c, ""), X, y - 1, 0.85); } };
      const tray = (x, y, w, tri) => { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - w / 2, y + 4, w, 14, 7); ctx.fill(); ctx.fillStyle = CR; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 13, 6); ctx.fill(); ctx.stroke(); for (let i = 0; i < (tri ? 2 : 1); i++) { ctx.fillStyle = tri ? COUL[i] : "#8E74E0"; ctx.beginPath(); ctx.roundRect(x - w / 2 + 6 + i * (w - 12) / 2, y + 3, tri ? (w - 14) / 2 : w - 12, 7, 3); ctx.fill(); } }, bil = (x, y) => { poser(compr(), x, y, 0.9); poser(face(), x, y, 0.9); };
      const pointe = (L, c) => { ctx.save(); ctx.strokeStyle = c || O; ctx.lineWidth = 2.5; ctx.setLineDash([4, 4]); ctx.beginPath(); L.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.restore(); };
      const V = [["Glissez le plateau", tactile ? "Votre doigt, n'importe où" : "Souris, ou flèches", (x, y) => { tray(x, y + 24, 62); pointe([[x - 44, y + 52], [x + 44, y + 52]], N); for (const c of [-1, 1]) { ctx.fillStyle = N; poly(ctx, [[x + c * 56, y + 52], [x + c * 44, y + 46], [x + c * 44, y + 58]]); ctx.fill(); } bil(x, y + 4); pointe([[x, y - 8], [x, y - 40]]); }],
        ["Le point de contact", "Au bord, il part de côté", (x, y) => { tray(x, y + 34, 74); for (const u of [-1, 0, 1]) { pointe([[x + u * 30, y + 26], [x + u * 62, y - 30]], [G, O, G][u + 1]); bil(x + u * 62, y - 32); } }],
        ["Tout percer d'affilée", "Sans toucher le plateau", (x, y) => { mini(x, y - 24, 0, 4, 1); mini(x, y + 20, 3, 4, 2); pointe([[x - 50, y + 54], [x + 12, y - 4], [x - 12, y - 24], [x + 34, y + 2]]); bil(x - 50, y + 54); }],
        ["L'or, en tir direct", "Et rattrapez les pastilles", (x, y) => { poser(halo("#FFD23C"), x, y - 24, 0.8); mini(x, y - 24, 3, 1); ctx.strokeStyle = "#D9A400"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - 25, 14, 0, 6.3); ctx.stroke(); tray(x, y + 40, 70, 1); pointe([[x + 24, y + 30], [x + 4, y - 6]]); poser(sprite("p0", 28, 28, g => pastille(g, 0, 8.2)), x - 24, y + 18, 1); poser(sprite("p1", 28, 28, g => pastille(g, 1, 8.2)), x + 44, y + 6, 1); }]];
      V.forEach(([a, b, f], i) => { const x = 98 + i % 2 * 164, y = 184 + (i >> 1) * 192; ctx.fillStyle = ["#FBE3D2", "#DFF1E8", "#EAE2FB", "#FBF2CE"][i]; ctx.beginPath(); ctx.roundRect(x - 76, y - 66, 152, 180, 14); ctx.fill(); ctx.save(); ctx.strokeStyle = N; ctx.lineWidth = 2; f(x, y - 4); ctx.restore(); texte(ctx, a, x, y + 80, 14, N); texte(ctx, b, x, y + 98, 11.5, "#4A3A86"); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x - 64, y - 54, 10, 0, 6.3); ctx.fill(); texte(ctx, i + 1, x - 64, y - 53, 12, Y); });
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(70, 506, 220, 42, 21); ctx.fill(); texte(ctx, ficheT < 0.6 ? "…" : tactile ? "Touchez pour jouer" : "Cliquez pour jouer", 180, 528, 16, Y);
    }

    let pleine = 0, posee = -1;
    function dessiner(dt) {
      if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * DEFINITION[ALLEGE.cran])); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = th.sol[0]; ctx.fillRect(0, 0, W, H); return; }
      if (logoOk() !== logoVu) { logoVu = logoOk(); rDecor = 0; } if (r !== rDecor) { for (const k in sprites) delete sprites[k]; plaques.clear(); rDecor = r; decor = peindre(p, r, logoVu ? LOGO : null); imgs = cumul = 0; avant = 0; }
      ctx.fillStyle = th.sol[0]; ctx.fillRect(0, 0, W, H); ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 60) * secousse * 14, Math.cos(horl * 53) * secousse * 9); ctx.drawImage(decor, 0, 0, W, H);
      if (p.tapis) dTapis(); if (p.aimant) dAimant(); if (p.genre === "jours") { const x = 160 + (s.jour - 3) * 40; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = deg(ctx, 0, 118, 0, py(420), ["rgba(255,190,90,.42)", "rgba(255,180,80,0)"]); poly(ctx, [[px(x, 0) - 13, 141], [px(x, 0) + 13, 141], [px(x + 30, 420), py(420)], [px(x - 30, 420), py(420)]]); ctx.fill(); ctx.restore(); }
      const L = s.plaq.filter(q => !q.vide).sort((a, b) => a.y - b.y);
      ctx.save(); ctx.beginPath(); ctx.rect(-20, FOND - 13, W + 40, H); ctx.clip(); for (const q of L) if (q.y > -30) dPlaquette(q); ctx.restore(); if (s.machine) dMachine();
      for (const f of feux) eclairer(f.x, f.y, 6, f.c, 0.9 * (1 - f.t / f.d), f.k * (1 + 0.5 * f.t / f.d)); if (p.vent) dVent(); for (const o of s.past) dPastilleT(o);
      for (const o of ondes) { const u = calme ? 0.5 : o.t / o.d, e = ech(o.y); ctx.globalAlpha = 0.8 * (1 - o.t / o.d); ctx.strokeStyle = o.c; ctx.lineWidth = 3 * (1 - u) + 0.5; ctx.beginPath(); ctx.ellipse(px(o.x, o.y), py(o.y, 3), (6 + o.r * u) * e, (6 + o.r * u) * e * 0.7, 0, 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1;
      if (s.filet) { const y = YF - 12; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(143,199,232,.9)"; ctx.lineWidth = 2 + 1.5 * s.filet; ctx.beginPath(); ctx.moveTo(px(0, y), py(y, 4)); ctx.quadraticCurveTo(180, py(y, 0), px(LX, y), py(y, 4)); ctx.stroke(); ctx.restore(); }
      s.billes.filter(b => !b.colle).forEach(dComprime); dPlateau(); s.billes.filter(b => b.colle).forEach(dComprime); if (nuit) dNuit();
      for (const e of envols) { const u = e.t / 0.8, k = e.k * (1 + u * 0.5); ctx.save(); ctx.globalAlpha = Math.max(0, 1 - u * u); ctx.translate(e.x + (calme ? 0 : e.d * u * 90), e.y - (calme ? 0 : 130 * u - 60 * u * u)); if (!calme) { ctx.rotate(e.ang + e.d * u * 0.9); ctx.scale(k, k * Math.max(0.15, Math.cos(u * 4.2))); } else ctx.scale(e.k, e.k * 0.8); ctx.drawImage(e.c, -e.c.w / 2, -e.c.h / 2, e.c.w, e.c.h); ctx.restore(); }
      for (const e of eclatsBouts) { const u = Math.abs(Math.cos(e.r)); ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.t / e.m); ctx.translate(e.x, e.y); ctx.rotate(e.r * 0.7); ctx.scale(1, 0.25 + 0.75 * u); ctx.fillStyle = e.c || (u > 0.72 ? "#FFFFFF" : u > 0.35 ? "#C4CCDC" : "#7E88A0"); poly(ctx, [[-e.l, -e.l * 0.6], [e.l, -e.l * 0.3], [e.l * 0.2, e.l]]); ctx.fill(); ctx.restore(); }
      if (s.reussi && !calme) eclairer(LX / 2, 300, 0, "#7BE0B0", 0.16, 6);
      for (const b of bulles) { const u = b.t / 1.1; ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 8, x = Math.max(m, Math.min(W - m, b.x)), y = Math.max(HAUT + 44, b.y - 12 - (calme ? 0 : u * 24)); ctx.lineJoin = "round"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = 4.5; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); } ctx.globalAlpha = 1;
      if (horl - msgT < 1.6 && !clos) { ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(msg).width + 34; ctx.globalAlpha = Math.min(1, (1.6 - horl + msgT) * 4); ctx.fillStyle = "rgba(20,4,62,.92)"; ctx.beginPath(); ctx.roundRect(180 - w / 2, 51, w, 27, 13.5); ctx.fill(); ctx.strokeStyle = msgC; ctx.lineWidth = 1.5; ctx.stroke(); texte(ctx, msg, 180, 65, 15, msgC); ctx.globalAlpha = 1; }
      conseil(); if (clos) { ctx.globalAlpha = calme ? 1 : Math.min(1, tFin / 0.25); ctx.fillStyle = "rgba(18,3,58,.93)"; ctx.beginPath(); ctx.roundRect(46, 300, 268, 78, 20); ctx.fill(); const c = s.reussi ? "#7BE0B0" : O; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, s.reussi ? "Conditionnement libéré !" : s.panne.charAt(0).toUpperCase() + s.panne.slice(1), 180, 328, s.panne.length > 22 ? 17 : 20, c); texte(ctx, s.reussi ? s.perdus ? "Lot conforme" : "Lot conforme, comprimé intact" : "Objectif à " + Math.floor(100 * avance(s)) + " %", 180, 355, 13, CR); const LP = s.primes || []; if (LP.length) { ctx.fillStyle = "rgba(18,3,58,.93)"; ctx.beginPath(); ctx.roundRect(46, 384, 268, 14 + LP.length * 23, 16); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); LP.forEach((q, i) => { if (i >= vuP) return; texte(ctx, q[0], 60, 403 + i * 23, 13, CR, "left"); texte(ctx, "+ " + q[1], 300, 403 + i * 23, 14, Y, "right"); }); } ctx.globalAlpha = 1; }
      ctx.restore(); bandeau(); if (fiche) dFiche();
    }

    /* ----- commandes : doigt (glissement relatif), souris (position), clavier ----- */
    let doigt = null, touches = new Set(); const deX = e => (xDe(e) - W / 2) / ech(YP) + LX / 2;
    const debut = () => { if (fiche && ficheT > 0.6) { fiche = false; ficheT = 0; return true; } return fiche; };
    const bas = e => { if (e.button) return; try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} if (debut()) return; if (e.pointerType === "mouse") { s.cx = deX(e); lancer(s); return; } s.attend = false; if (!doigt) doigt = { id: e.pointerId, x: deX(e), c: s.x }; };
    const bouge = e => { if (fiche) return; if (e.pointerType === "mouse") { s.cx = deX(e); return; } if (doigt && doigt.id === e.pointerId) { const v = doigt.c + (deX(e) - doigt.x) * 1.15, m = s.larg / 2; s.cx = v; if (v < m || v > LX - m) { doigt.x = deX(e); doigt.c = bornes(v, m, LX - m); } } };
    const leve = e => { if (doigt && doigt.id === e.pointerId) { doigt = null; if (!fiche) lancer(s); } }, perdu = e => { if (doigt && doigt.id === e.pointerId) doigt = null; };
    const SENS = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 }, sens = () => { let d = 0; for (const t of touches) d += SENS[t]; s.dir = Math.sign(d); };
    const appui = e => { if (e.code in SENS) { e.preventDefault(); if (debut()) return; s.attend = false; touches.add(e.code); sens(); } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "Enter") { e.preventDefault(); if (e.repeat || debut()) return; lancer(s); } }, relache = e => { if (e.code in SENS) { touches.delete(e.code); sens(); } }, lache = () => { touches.clear(); s.dir = 0; doigt = null; };
    cv.addEventListener("pointerdown", bas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", perdu); window.addEventListener("keydown", appui); window.addEventListener("keyup", relache); window.addEventListener("blur", lache);
    const retirer = () => { window.removeEventListener("keydown", appui); window.removeEventListener("keyup", relache); window.removeEventListener("blur", lache); };

    let vue = -1; const annonceScore = (v, e) => { v = Math.min(v, 3000 * p.coef); e = Math.floor((e || v) / 10) * 10; if (v === dit && e === vue) return; dit = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (e) {} };
    function finir() {
      clos = true; lache(); vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = [], pl = (k, a, b) => k + " " + (k > 1 ? b : a);
      if (!s.reussi) d.push(s.panne, "objectif à " + Math.floor(100 * avance(s)) + " %"); d.push(pl(st.alveoles, "alvéole percée", "alvéoles percées")); if (st.serie > 2) d.push("série de " + st.serie + " sans plateau"); if (st.traits) d.push(pl(st.traits, "plaquette vidée d'un trait", "plaquettes vidées d'un trait")); if (st.visees) d.push(pl(st.visees, "tir direct dans l'or", "tirs directs dans l'or")); if (s.reussi && !s.perdus) d.push("aucun comprimé perdu"); if (s.reussi) d.push("pour gagner plus : " + (s.perdus ? "aucun comprimé perdu" : s.style < 0.6 * p.st0 ? "visez l'or et videz d'un trait" : "allez plus vite"));
      const t = d.join(", "); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, s.reussi ? 2600 : 1500);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins ; rendu si l'image n'y gagne rien (téléphone bridé à 30).
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul; imgs = cumul = 0; if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const vieillir = (L, dt, m) => { for (const e of L) e.t += dt; for (let i = L.length - 1; i >= 0; i--) if (L[i].t > (m || L[i].d || L[i].m)) L.splice(i, 1); };
    const arret = boucle(borne => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : borne, dt = d > 0.5 ? borne : d; avant = ici; cadence(d); horl += dt; secousse -= dt;
      if (fiche) ficheT += dt; else if (!clos && decor) {
        pas(s, dt); for (const e of s.evts) { if (e.k === "range" && e.v.ok) { recolte.push(e.v.coul); if (recolte.length > 14) recolte.shift(); } if (JOUE[e.k]) JOUE[e.k](e); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.k === "range" && !e.v.ok ? "mauvaise" : e.k, { combo: s.serie, cote: (e.x || 180) / 180 - 1 }); } s.evts.length = 0; if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ chrono: s.fini || s.reussi || !(s.reste > 0) ? 99 : s.reste });
        annonceScore(avantPrimes(s), coeur.enVue(s)); if (s.fini) finir();
      } else if (clos) tFin += dt;
      if (clos) while (vuP < (s.primes || []).length && (calme || tFin > 0.5 + vuP * 0.4)) { const v = s.primes[vuP++][1]; plus += v; vib("tic"); annonceScore(dit + v, coeur.enVue(s)); }
      for (const e of eclatsBouts) { e.vy += 460 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.r += e.w * dt; } vieillir(eclatsBouts, dt); vieillir(bulles, dt, 1.1); vieillir(ondes, dt); vieillir(feux, dt); vieillir(envols, dt, 0.8);
      if (traine.size > 6) for (const b of traine.keys()) if (!s.billes.includes(b)) traine.delete(b); if (plaques.size > 20) for (const q of plaques.keys()) if (!s.plaq.includes(q)) plaques.delete(q);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.allege = ALLEGE; stop.vue = () => ({ plus, score: dit }); Object.defineProperty(stop, "eclats", { get: () => compteEclats });                        // pour le banc d'essai seulement
    return stop;
  }

  PharmacoArcadeNiveaux.blisters = {
    stats: [{ cle: "alveoles", nom: "Alvéoles percées" }, { cle: "plaquettes", nom: "Plaquettes vidées" }, { cle: "traits", nom: "Vidées d'un trait" }, { cle: "visees", nom: "Tirs directs dans l'or" }, { cle: "rangees", nom: "Pastilles récupérées" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer, _coeur: coeur,
  };
})();
