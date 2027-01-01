/* Le quai des caisses, jeu de la salle d'arcade : des lots à ranger dans l'armoire du quai, des rayons complets qui partent au camion. Contrat : outils/arcade/CONTRAT.md.
   Refonte demandée par le pharmacien le 27 décembre (plus de rythme, de hauteurs, de combinaisons et de combo). Principe : un rayon complet part d'un coup ; un lot entamé garde ses cases
   restantes, et tout ce qui n'a plus d'appui tombe en bloc : c'est ce qui fait les cascades. Les commandes, zones au ruban, sont des primes par-dessus les rayons.
   Création du site : lots d'une à six cases aux matières du quai (le fût rond est le seul de quatre), armoires de sept à neuf colonnes.
   Cœur du jeu (lots, chutes, règles, points) séparé du dessin : outils/arcade/caisses-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const DT = 1 / 120;
  const RG = { contact: 0.42, reprises: 9, souffle: 0.1, depart: 0.26, vite: 26, glisse: 0.024, fonte: 26, annonce: 5 };
  // Points bruts d'une réussite ; l'échelle commune vient ensuite (voir valeur).
  const PT = { rayons: [0, 100, 280, 560, 1000, 1500, 2000], chute: 0.6, cascade: 70, commande: 150, case_: 8, froid: 22, verre: 26, tasse: 15, net: 350 };
  const FORMES = {
    boite: [[0, 0]], etui: [[0, 0], [1, 0]], tube: [[0, 0], [1, 0], [2, 0]], equerre: [[0, 0], [0, 1], [1, 1]], fut: [[0, 0], [1, 0], [0, 1], [1, 1]],
    colis: [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2]], portoir: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], cornier: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], caisse: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], perche: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  };
  const tourner = c => { const h = Math.max(...c.map(q => q[1])) + 1; return c.map(([x, y]) => [h - 1 - y, x]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const POSES = {}; for (const f in FORMES) { const L = [FORMES[f]]; for (let i = 1; i < 4; i++) L.push(tourner(L[i - 1])); const vu = new Set(); POSES[f] = L.filter(c => { const k = JSON.stringify([...c].sort((a, b) => a[1] - b[1] || a[0] - b[0])); if (vu.has(k)) return false; vu.add(k); return true; }); }
  const larg = c => Math.max(...c.map(q => q[0])) + 1, haut = c => Math.max(...c.map(q => q[1])) + 1;
  const DOUX = { boite: 2, etui: 4, tube: 5, equerre: 4, fut: 4, caisse: 2 }, SAC = { boite: 2, etui: 3, tube: 4, equerre: 4, fut: 3, colis: 2, caisse: 2, perche: 2 }, GROS = { boite: 2, etui: 3, tube: 3, equerre: 3, fut: 3, colis: 3, portoir: 1, cornier: 1, caisse: 3, perche: 3 };

  // C colonnes, R rayons ; but rayons à faire partir en temps secondes ; v : descente au début puis à la fin (rayons par seconde), en pal paliers ; tol : lots sans départ qui coupent le combo ;
  // relief : hauteur du tas de départ ; monte : secondes entre deux montées du plancher ; nz commandes à la fois ; ref : points bruts d'un joueur adroit simulé, qui règlent l'échelle (2 200 environ pour lui).
  const DESSINES = [
    { titre: "Le quai du matin", theme: 0, but: 5, temps: 75, C: 7, R: 12, v: [0.7, 1.3], pal: 3, vies: 3, tol: 3, sac: DOUX, relief: 2, ref: 9600 },
    { titre: "Le camion recule", nouveau: "Le plancher monte : une palette pousse par-dessous", theme: 5, but: 7, temps: 80, C: 7, R: 12, v: [0.85, 1.6], pal: 3, vies: 3, tol: 3, sac: SAC, relief: 3, monte: 28, ref: 11700 },
    { titre: "Les commandes au ruban", nouveau: "Remplissez la zone au ruban : prime et combo", theme: 8, but: 11, temps: 85, C: 8, R: 13, v: [1, 1.9], pal: 4, vies: 3, tol: 3, sac: SAC, relief: 3, monte: 18, nz: 1, ref: 16300 },
    { titre: "Le froid d'abord", nouveau: "Glacière partie avant de fondre : prime", theme: 1, but: 10, temps: 90, C: 8, R: 13, v: [1.1, 2.1], pal: 4, vies: 2, tol: 3, sac: SAC, relief: 3, monte: 18, nz: 1, froid: 0.3, ref: 19500 },
    { titre: "La verrerie", nouveau: "Un lot posé sur le verre le casse", theme: 3, but: 11, temps: 95, C: 8, R: 13, v: [1.2, 2.3], pal: 4, vies: 2, tol: 2, sac: GROS, relief: 4, monte: 19.5, nz: 1, verre: 0.2, ref: 14800 },
    { titre: "Les poids lourds", nouveau: "Le coffre écrase la pile et bouche les trous", theme: 4, but: 18, temps: 100, C: 8, R: 13, v: [1.3, 2.6], pal: 5, vies: 2, tol: 2, sac: GROS, relief: 5, monte: 11, nz: 1, lourd: 8, ref: 17400 },
    { titre: "L'armoire tournante", nouveau: "À chaque tour, tout avance d'une colonne", theme: 2, but: 11, temps: 105, C: 8, R: 13, v: [1.4, 2.8], pal: 5, vies: 2, tol: 2, sac: GROS, relief: 3, monte: 20.5, nz: 1, tourne: 11, ref: 15500 },
    { titre: "La panne de courant", nouveau: "Seul votre lot éclaire l'armoire", theme: 6, but: 16, temps: 110, C: 8, R: 14, v: [1.5, 3], pal: 5, vies: 2, tol: 2, sac: GROS, relief: 4, monte: 15, nz: 1, nuit: 1, lourd: 10, ref: 16900 },
    { titre: "Les commandes urgentes", nouveau: "Deux rubans à la mèche : vite servi, mieux payé", theme: 7, but: 16, temps: 115, C: 9, R: 14, v: [1.6, 3.3], pal: 6, vies: 2, tol: 2, sac: GROS, relief: 5, monte: 14.5, nz: 2, delai: 20, froid: 0.2, ref: 26000 },
    { titre: "Le grand départ", nouveau: "Tout à la fois, et le plancher n'attend pas", theme: 9, but: 18, temps: 120, C: 9, R: 14, v: [1.8, 3.8], pal: 6, vies: 2, tol: 2, sac: GROS, relief: 6, monte: 11.3, nz: 2, verre: 0.12, lourd: 9, ref: 23400 },
  ];
  // Au-delà : les quais reviennent en équipe de nuit, avec une règle empruntée à un autre.
  const TOURNEES = [["Le matin à la mèche", 2, { ref: 30000, theme: 0, nz: 2, delai: 18 }], ["Le froid qui tourne", 3, { ref: 19400, tourne: 9 }], ["Le verre et le coffre", 4, { ref: 20500, lourd: 8 }], ["Le verre dans le noir", 4, { ref: 17300, theme: 6, nuit: 1 }], ["Le double recul", 1, { ref: 18000, C: 9, R: 14, monte: 9, nz: 1 }],
    ["Les coffres tournants", 5, { ref: 20800, theme: 2, tourne: 8 }], ["La panne du froid", 7, { ref: 21000, froid: 0.3 }], ["Le ruban de verre", 8, { ref: 25500, theme: 3, verre: 0.18, froid: 0 }], ["Les poids de l'aube", 5, { ref: 28100, theme: 8, monte: 11, nz: 2 }], ["Le grand départ de nuit", 9, { ref: 23100, theme: 6, nuit: 1 }]];
  const bornes = (v, a, b) => v < a ? a : v > b ? b : v;
  function plan(n, o) {
    n = Math.max(0, Math.floor(n) || 0); let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else { const k = n - DESSINES.length, [titre, base, plus] = TOURNEES[k % TOURNEES.length], t = Math.floor(k / TOURNEES.length); p = Object.assign({}, DESSINES[base], plus, { titre: titre + (t ? " " + "I".repeat(Math.min(3, t + 1)) : ""), nouveau: k < TOURNEES.length && k % 2 === 0 ? "Équipe de nuit : les règles se mélangent" : undefined, but: 19 + Math.floor(k / 2), temps: 120, vies: 2, tol: 2, sac: GROS, relief: Math.min(7, 5 + Math.floor(k / 4)) }); p.v = [Math.min(3.2, 1.8 + 0.08 * k), Math.min(6, 3.8 + 0.15 * k)]; p.monte = Math.max(8, (p.monte || 12) - 1 - 0.2 * k); }
    const long = p.temps; p.court = !!(o && o.court) && p.temps > 60; if (p.court) { const u = 60 / p.temps; p.but = Math.max(4, Math.round(p.but * u)); p.temps = 60; p.pal = Math.min(3, p.pal); }
    p.n = n; p.coef = 1 + n / 2; p.nz = p.nz || 0; p.Rm = p.but * 80; p.K = 1200 / (Math.sqrt((p.ref || 20000) * (p.court ? p.temps / long : 1) / p.Rm) - 1);  p.objectif = "Faire partir " + p.but + " rayons, puis marquer"; return p;
  }
  const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Le même ordre de lots pour tous, niveau par niveau : le tirage retenu est le plus proche de la médiane (outils/arcade/equite.js caisses choisir). Seul le tas de départ a trois variantes, tirées à chaque partie.
  const TIRAGES = [6, 1, 10, 5, 4, 7, 4, 4, 3, 15, 3, 13], tirage = n => (typeof PharmacoSocle !== "undefined" && PharmacoSocle.graineNiveau ? PharmacoSocle.graineNiveau("caisses", n, TIRAGES[n] || 0) : 1 + n * 7919);

  /* ----- l'état : grille des numéros de lot (0 vide), lots entiers ou entamés, commandes ----- */
  const dire = (s, k, v) => s.evts.push({ k, v });
  const colonne = (s, x) => ((x % s.C) + s.C) % s.C;
  const cases = (s, l) => l.cel.map(([x, y]) => [colonne(s, l.x + x), l.y + y]);
  function regriller(s) { s.g.fill(0); for (const l of s.lots) for (const [c, r] of cases(s, l)) if (r >= 0 && r < s.R) s.g[r * s.C + c] = l.id; }
  const surface = (s, c) => { for (let r = 0; r < s.R; r++) if (s.g[r * s.C + c]) return r; return s.R; };
  const lotNeuf = (s, forme, genre, rot) => ({ id: 0, forme, genre: genre || "sec", rot: rot || 0, cel: POSES[forme][rot || 0], x: 0, y: 0, dec: 0, vd: 0, ne: s.t });
  const bloc = (s, genre, L) => { const x = Math.min(...L.map(q => q[0])), y = Math.min(...L.map(q => q[1])); return { id: 0, forme: "bloc", genre, rot: 0, cel: L.map(q => [q[0] - x, q[1] - y]), x, y, dec: 0, vd: 0, ne: s.t }; };
  function ajouter(s, l) { l.id = s.num++; s.lots.push(l); s.par.set(l.id, l); return l; }
  function oter(s, l) { const i = s.lots.indexOf(l); if (i >= 0) s.lots.splice(i, 1); s.par.delete(l.id); }
  function creer(p, graine, variante) {
    const g0 = graine === undefined ? Math.floor(Math.random() * 1e9) : graine, va = (variante === undefined ? g0 : variante) % 3;
    const s = { p, C: p.C, R: p.R, h: mulberry(g0), k: mulberry(g0 * 31 + 977 * (va + 1)), va, t: 0, acc: 0, reste: p.temps, vies: p.vies, g: new Int32Array(p.C * p.R), lots: [], par: new Map(), zones: [], num: 1, zn: 1, main: null, file: [], reserve: null, change: false, sac: [], poses: 0, evts: [],
      phase: "jeu", pause: 0, dep: null, chaine: 0, fait: 0, combo: 0, elan: 0, mult: 1, brut: 0, pts: 0, palier: 0, v: p.v[0], monteT: p.monte || 0, puits: 0, tours: p.tourne || 0, tourneT: 0, zoneT: 1.2, cx: 0, glisse: 0, vite: false, fautes: 0, obj: false, fini: false, reussi: false, panne: "",
      st: { rayons: 0, cascades: 0, combo: 0, quadruples: 0, commandes: 0, lots: 0 } };
    s.puits = Math.floor(s.k() * p.C); relief(s); regriller(s); for (let i = 0; i < 3; i++) s.file.push(tirer(s)); prendre(s); return s;
  }
  // Une palette de quai : un rayon poussé par-dessous, plein sauf une case, toujours la même pendant quelques rayons (le puits).
  function palette(s, r, trou) { for (const L of [[0, trou], [trou + 1, s.C]]) if (L[1] > L[0]) { const l = ajouter(s, bloc(s, "palette", Array.from({ length: L[1] - L[0] }, (_, i) => [L[0] + i, r]))); l.y = r; } }
  function relief(s) {
    const { p, C, R } = s;
    if (p.n === 0) {                                                             // premier quai : un rayon presque prêt, et sous lui un trou coiffé d'une boîte ; quand le rayon part, la boîte tombe dans le trou : première cascade
      const m = s.va === 1, t = [1, 4, 3][s.va], v = m ? 0 : C - 1, X = c => c, seg = (r, a, b, genre) => b >= a && ajouter(s, Object.assign(bloc(s, genre || "palette", Array.from({ length: b - a + 1 }, (_, i) => [X(a + i), r])), {}));
      seg(R - 1, 0, t - 1); seg(R - 1, t + 1, C - 1); m ? seg(R - 2, 1, C - 1) : seg(R - 2, 0, C - 2); const b = ajouter(s, lotNeuf(s, "boite", "sec")); b.x = t; b.y = R - 3; s.puits = v; return;
    }
    const h = p.relief; for (let k = 0; k < Math.max(1, h - 2); k++) palette(s, R - 1 - k, s.puits);
    // Au-dessus, un relief propre à la partie : escalier, vallée ou tours.
    const crete = [c => Math.round(c / (C - 1) * 3), c => Math.round(Math.abs(c - (C - 1) / 2) / ((C - 1) / 2) * 3), c => c % 3 === 0 ? 3 : 1][s.va]; for (let c = 0; c < C; c++) { if (c === s.puits) continue; const k = Math.min(crete(c), 2 + (h > 4 ? 1 : 0)); for (let j = 0; j < k;) { const f = k - j >= 2 && s.k() < 0.6 ? "etui" : "boite", l = ajouter(s, lotNeuf(s, f, "sec", f === "etui" ? 1 : 0)); l.x = c; j += haut(l.cel); l.y = R - Math.max(1, h - 2) - j; } }
  }
  // Tout ce qui n'a plus d'appui tombe en bloc : on cherche d'abord ce qui tient (plancher, puis de proche en proche), le reste descend d'un rayon, et on recommence.
  function tasserTout(s) {
    let max = 0; const HT = 10, G = new Int32Array(s.C * (s.R + HT));               // dix rayons de marge au-dessus du bord : un lot qui dépasse porte et s'appuie comme les autres
    for (let k = 0; k < s.R + HT; k++) {
      G.fill(0); for (const l of s.lots) for (const [c, r] of cases(s, l)) if (r >= -HT && r < s.R) G[(r + HT) * s.C + c] = l.id; const tient = new Set(), file = []; for (const l of s.lots) if (l.y + haut(l.cel) >= s.R) { tient.add(l.id); file.push(l); }
      while (file.length) { const l = file.pop(); for (const [c, r] of cases(s, l)) if (r > -HT) { const i = G[(r - 1 + HT) * s.C + c]; if (i > 0 && !tient.has(i)) { tient.add(i); file.push(s.par.get(i)); } } }
      const L = s.lots.filter(l => !tient.has(l.id)); if (!L.length) break; for (const l of L) { l.y++; l.dec++; max = Math.max(max, l.dec); }
    }
    regriller(s); return max;
  }
  const cogne = (s, cel, x, y) => { const a = Math.floor(y + 1e-6), b = Math.ceil(y - 1e-6); for (const [dx, dy] of cel) { const c = x + dx; if (c < 0 || c >= s.C) return true; for (let r = a + dy; r <= b + dy; r++) { if (r >= s.R) return true; if (r >= 0 && s.g[r * s.C + c]) return true; } } return false; };
  function tombe(s, cel, x, y) { let r = Math.floor(y + 1e-6); while (!cogne(s, cel, x, r + 1)) r++; return r; }

  /* ----- les points ----- */
  // Une seule échelle : avant l'objectif, moins de 720, plus la part méritée de ce qui vient ; à l'objectif, 1 000 au moins ; ensuite chaque réussite rapproche de 3 000, sans jamais y buter.
  // Aux deux premiers quais, l'échelle se resserre au-dessus de 2 250 : la quatrième étoile s'y mérite, les trois premières n'y perdent rien.
  const haute = (p, v) => p.n > 1 || v < 2250 ? v : 2250 + (v - 2250) * [0.6, 0.85][p.n];
  const valeur = (p, brut, obj) => (obj ? Math.min(3000, haute(p, 1000 + p.K * (Math.sqrt(Math.max(1, brut / p.Rm)) - 1))) : 720 * (1 - Math.exp(-brut / (1.25 * p.Rm)))) * p.coef;
  // Le score affiché et rendu (s.pts), à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : avant l'objectif, il suit les neuf dixièmes de ce que vaut déjà
  // le quai, objectif compris ; l'objectif atteint, il vaut le barème entier. Il ne redescend jamais, même quai manqué.
  const PART = 0.9;
  function payer(s, brut) { s.brut += brut; const g = Math.max(0, Math.floor(s.obj ? valeur(s.p, s.brut, true) : PART * promis(s)) - s.pts); s.pts += g; return g; }
  const avance = s => s.obj ? 1 : Math.min(0.99, s.fait / s.p.but), score = s => s.pts;
  // Ce que montrent les étoiles : les points acquis, plus la part déjà gagnée de la prime d'objectif attendue au rythme tenu.
  function promis(s) { const v = valeur(s.p, s.brut, false); if (!s.fait) return v; const x = avance(s), b = Math.max(s.p.Rm, s.brut / x); return v + x * (valeur(s.p, b, true) - valeur(s.p, b, false)); }
  const enVue = s => s.obj || s.fini || !s.fait ? s.pts : Math.max(s.pts, promis(s));

  /* ----- les commandes : une zone au ruban, posée sur le relief ; chaque case remplie est servie, même si son rayon part ----- */
  const CRETES = [() => 0, (i, w) => i, (i, w) => w - 1 - i, (i, w) => i === 0 ? -2 : 0, (i, w) => i === w - 1 ? -2 : 0, (i, w) => i > 0 && i < w - 1 ? 1 : 0];
  function commander(s) {
    const pris = new Set(); for (const z of s.zones) for (const i of z.cel) pris.add(i % s.C); let best = null;
    for (let k = 0; k < 60; k++) {
      const w = 2 + Math.floor(s.k() * 3), c0 = Math.floor(s.k() * (s.C - w + 1)), cr = CRETES[Math.floor(s.k() * CRETES.length)], E = 4 + Math.floor(s.k() * 4), cols = Array.from({ length: w }, (_, i) => c0 + i); if (cols.some(c => pris.has(c))) continue;
      const S = cols.map(c => surface(s, c)); let L = null, v = 0; for (let base = s.R - 1; base > 3; base--) { L = cols.map((c, i) => Math.min(S[i], Math.max(3, base + cr(i, w)))); v = L.reduce((a, t, i) => a + S[i] - t, 0); if (v >= E) break; }
      if (v < 3 || v > 9) continue; let ok = true; cols.forEach((c, i) => { if (S[i] === L[i]) ok = false; if (i && Math.max(L[i], L[i - 1]) >= Math.min(S[i], S[i - 1])) ok = false; }); if (!ok) continue;
      const cel = []; cols.forEach((c, i) => { for (let r = L[i]; r < S[i]; r++) cel.push(r * s.C + c); }); const note = Math.abs(v - E) + Math.max(0, 6 - Math.min(...L)) + s.k(); if (!best || note < best.note) best = { note, cel };
    }
    if (!best) return; const z = { id: s.zn++, cel: new Set(best.cel), servi: new Set(), ne: s.t, delai: s.p.delai || 0, taille: best.cel.length }; s.zones.push(z); dire(s, "zone", z);
  }
  const restent = z => z.cel.size - z.servi.size;
  function servir(s, l) {
    for (const z of [...s.zones]) {
      for (const i of z.cel) if (s.g[i]) z.servi.add(i);
      if (!restent(z)) { s.zones = s.zones.filter(y => y !== z); s.zoneT = 2.5; s.st.commandes++; enchainer(s); const u = z.delai ? 1 + Math.max(0, 1 - (s.t - z.ne) / z.delai) : 1; dire(s, "commande", { z, mult: s.mult, g: payer(s, (PT.commande + PT.case_ * z.taille) * u * s.mult) }); }
    }
  }
  const enfoui = (s, z) => { for (const i of z.cel) if (!z.servi.has(i) && surface(s, i % s.C) < Math.floor(i / s.C)) return true; return false; };
  const deplacer = (z, f) => { const S = new Set(), C = new Set(); for (const i of z.cel) { const j = f(i); C.add(j); if (z.servi.has(i)) S.add(j); } z.cel = C; z.servi = S; };

  /* ----- le chariot : lots tirés d'un sac, trois en vue, un en réserve ----- */
  function tirer(s) {
    if (!s.sac.length) { for (const f in s.p.sac) for (let i = 0; i < s.p.sac[f]; i++) s.sac.push(f); for (let i = s.sac.length - 1; i > 0; i--) { const j = Math.floor(s.h() * (i + 1)); [s.sac[i], s.sac[j]] = [s.sac[j], s.sac[i]]; } }
    const p = s.p; let forme = s.sac.pop(), genre = "sec"; s.poses++; const u = s.h(), a = s.h(); if (p.lourd && s.poses % p.lourd === p.lourd - 1) { forme = "fut"; genre = "lourd"; } else if (p.froid && u < p.froid && forme !== "perche") genre = "froid"; else if (p.verre && u > 1 - p.verre && forme !== "caisse") genre = "verre";
    return lotNeuf(s, forme, genre, genre === "lourd" ? 0 : forme === "perche" ? 0 : Math.floor(a * POSES[forme].length));
  }
  function entrer(s, l) {
    s.main = l; l.phase = "tenu"; l.ne = s.t; l.x = Math.floor((s.C - larg(l.cel)) / 2); l.contact = 0; l.reprises = 0; l.dec = 0; l.y = 0; while (l.y > -haut(l.cel) && cogne(s, l.cel, l.x, l.y)) l.y--; l.vx = l.x; s.cx = l.x; s.glisse = 0; s.vite = false; dire(s, "prend", l);
  }
  function prendre(s) { const l = s.file.shift(); s.file.push(tirer(s)); s.change = false; entrer(s, l); }
  function garderLot(s) { const l = s.main; if (!l || s.fini || s.phase !== "jeu" || s.change) { if (l) dire(s, "refus", l); return false; } s.change = true; const r = s.reserve; s.reserve = lotNeuf(s, l.forme, l.genre, l.rot); s.main = null; if (r) entrer(s, r); else { s.file.length ? prendre(s) : 0; s.change = true; } dire(s, "reserve", s.reserve); return true; }
  // Tourner n'est jamais refusé contre un bord : le lot se décale d'une à trois colonnes, ou remonte d'un à deux rayons.
  function pivoter(s, sens) {
    const l = s.main; if (!l || s.fini || s.phase !== "jeu") return false; const P = POSES[l.forme]; if (P.length < 2) { dire(s, "tourne", l); return true; }
    const rot = (l.rot + (sens || 1) + P.length) % P.length, cel = P[rot], x0 = Math.round(l.x + (larg(l.cel) - larg(cel)) / 2 + (l.rot % 2 ? 0.01 : -0.01)), y0 = l.y + Math.max(0, Math.floor((haut(l.cel) - haut(cel)) / 2));
    for (const dy of [0, -1, -2, -3, -4]) for (const d of [0, -1, 1, -2, 2, -3, 3]) { const x = x0 + d, y = Math.min(y0, l.y + 2) + dy; if (cogne(s, cel, x, y)) continue; const v = s.cx - l.x; l.rot = rot; l.cel = cel; l.x = x; l.y = y; s.cx = bornes(x + v, 0, s.C - larg(cel)); if (l.reprises++ < RG.reprises) l.contact = 0; dire(s, "tourne", l); return true; }
    return false;
  }
  const viser = (s, x) => { if (s.main) s.cx = bornes(Math.round(x), 0, s.C - larg(s.main.cel)); };
  const ranger = s => { const l = s.main; while (l.x !== s.cx) { const d = Math.sign(s.cx - l.x); if (cogne(s, l.cel, l.x + d, l.y)) break; l.x += d; } };
  function lacher(s) { const l = s.main; if (l && !s.fini && s.phase !== "jeu") { s.retenu = true; return true; } if (!l || s.fini || s.t - l.ne < 0.06) return false; s.retenu = false; ranger(s); const y = tombe(s, l.cel, l.x, l.y), h = Math.max(0, y - l.y); dire(s, "lache", { l, de: l.y, h }); l.y = y; poser(s, h); return true; }
  // Descente au doigt : le lot suit, d'un rayon à la fois ; déjà en appui, il est posé.
  function baisser(s) { const l = s.main; if (!l || s.fini) return false; if (s.phase !== "jeu") return true; ranger(s); const y = Math.floor(l.y + 1e-6) + 1; if (cogne(s, l.cel, l.x, y)) { l.y = tombe(s, l.cel, l.x, l.y); poser(s, 0); return false; } l.y = y; l.contact = 0; return true; }

  /* ----- un lot se pose : tout ce qui s'ensuit ----- */
  const enchainer = s => { s.combo++; s.elan = s.p.tol; s.st.combo = Math.max(s.st.combo, s.combo); s.mult = Math.min(4, 1 + 0.5 * (s.combo - 1)); };
  function poser(s, h) {
    const l = s.main, p = s.p; s.main = null; l.y = Math.floor(l.y + 1e-6); s.st.lots++; s.chaine = 0; s.parti = false; ajouter(s, l); if (l.genre === "froid") l.fonte = RG.fonte; regriller(s); l.choc = 1; dire(s, "pose", { l, h, g: payer(s, PT.chute * h) });
    if (p.verre) { const V = new Set(); for (const [c, r] of cases(s, l)) if (r + 1 < s.R && r >= -1) { const b = s.par.get(s.g[(r + 1) * s.C + c]); if (b && b !== l && b.genre === "verre") V.add(b); } for (const b of V) { oter(s, b); s.fautes++; s.elan = Math.max(0, s.elan - 1); dire(s, "casse", b); } if (V.size) tasserTout(s); }
    if (l.genre === "lourd") {                                                   // le coffre écrase la pile sous lui : les lots deviennent des galettes d'une case, qui se tassent dans les trous
      const V = new Set(); for (const [c, r] of cases(s, l)) for (let v = Math.max(0, r + 1); v < s.R; v++) { const b = s.par.get(s.g[v * s.C + c]); if (b && b !== l) V.add(b); }
      let trous = 0; for (const [c, r] of cases(s, l)) for (let v = Math.max(0, r + 1); v < s.R; v++) if (!s.g[v * s.C + c]) trous++;
      if (V.size && trous) { for (const b of V) { const Q = b.cel.map(q => [b.x + q[0], b.y + q[1]]); oter(s, b); for (const [c, r] of Q) { const u = lotNeuf(s, "boite", b.genre === "palette" ? "palette" : "sec"); u.plat = true; u.ton = b.ton || b.forme; u.x = colonne(s, c); u.y = r; ajouter(s, u); } } tasserTout(s);
        for (const [c, r] of cases(s, l)) for (let v = Math.max(0, r + 1); v < s.R && !s.g[v * s.C + c]; v++) { const u = lotNeuf(s, "boite", "sec"); u.plat = true; u.ton = "boite"; u.x = c; u.y = v; s.g[v * s.C + c] = ajouter(s, u).id; } regriller(s);   // le carton écrasé s'étale dans ce qui restait vide
        dire(s, "tasse", { l, n: V.size, g: payer(s, PT.tasse * trous) }); }
    }
    servir(s, l); verifier(s);
  }
  const pleins = s => { const L = []; for (let r = 0; r < s.R; r++) { let ok = true; for (let c = 0; c < s.C; c++) if (!s.g[r * s.C + c]) { ok = false; break; } if (ok) L.push(r); } return L; };
  function verifier(s) {
    const L = pleins(s), k = s.chaine; if (!L.length) return finir(s); const p = s.p, n = L.length;
    if (!s.parti) { s.parti = true; enchainer(s); } const mult = s.mult = Math.min(4, 1 + 0.5 * (s.combo - 1) + k); s.elan = p.tol; s.st.rayons += n; s.fait += n; if (n >= 4) s.st.quadruples++; if (k) s.st.cascades++;
    let froid = 0, verre = 0; const vus = new Set(); for (const r of L) for (let c = 0; c < s.C; c++) { const b = s.par.get(s.g[r * s.C + c]); if (vus.has(b)) continue; vus.add(b); if (b.genre === "froid" && b.fonte > 0 && !b.paye) { b.paye = true; froid++; } if (b.genre === "verre" && !b.paye) { b.paye = true; verre++; } }
    const g = payer(s, (PT.rayons[Math.min(n, 6)] + PT.cascade * k) * mult + (froid * PT.froid + verre * PT.verre) * mult);
    s.dep = { L, k, n, mult, t: 0, d: RG.depart + (n > 2 ? 0.1 : 0) }; s.phase = "depart"; dire(s, "rayon", { L, n, k, mult, combo: s.combo, froid, verre, g, cases: L.flatMap(r => Array.from({ length: s.C }, (_, c) => { const b = s.par.get(s.g[r * s.C + c]); return [c, r, b.genre, b.ton || b.forme, b.id]; })) });
    if (s.fait >= p.but && !s.obj) { s.obj = true; s.reussi = true; dire(s, "objectif", { g: payer(s, 0) }); }
  }
  // Les cases du rayon s'en vont ; un lot coupé s'ouvre : chaque case qui reste devient un petit lot de la même matière, libre de tomber dans un trou.
  function partir(s) {
    const L = new Set(s.dep.L);
    for (const l of [...s.lots]) {
      const reste = l.cel.filter(q => !L.has(l.y + q[1])); if (reste.length === l.cel.length) continue; oter(s, l);
      for (const q of reste) ajouter(s, Object.assign({}, l, { forme: "bloc", ton: l.ton || l.forme, cel: POSES.boite[0], x: colonne(s, l.x + q[0]), y: l.y + q[1], dec: 0, vd: 0, choc: 0 }));
    }
    for (const z of s.zones) deplacer(z, i => { const r = Math.floor(i / s.C); if (L.has(r)) return i; let d = 0; for (const v of L) if (v > r) d++; return i + d * s.C; });
    const m = tasserTout(s); if (!s.lots.length) dire(s, "net", { g: payer(s, PT.net * s.mult) }); s.chaine++; s.phase = "tombe"; s.pause = m ? 0.1 + 0.045 * Math.sqrt(m) * 2 : 0.02;
  }
  function finir(s) {
    const p = s.p; s.phase = "jeu"; s.pause = RG.souffle; if (!s.parti) { if (s.combo && !s.libre) { s.elan--; if (s.elan <= 0) { if (s.combo > 1) dire(s, "coupe", s.combo); s.combo = 0; s.mult = 1; } } } else s.mult = Math.min(4, 1 + 0.5 * (s.combo - 1)); s.libre = false;
    for (const z of [...s.zones]) { for (const i of z.cel) if (s.g[i]) z.servi.add(i); if (enfoui(s, z) || !restent(z)) { s.zones = s.zones.filter(y => y !== z); s.zoneT = 3; dire(s, "trou", z); } }
    if (s.lots.some(b => b.y < 0)) deborder(s);
    const l = s.main; if (l && !s.fini) { while (l.y > -6 && cogne(s, l.cel, l.x, l.y)) l.y = Math.ceil(l.y - 1); if (s.retenu) lacher(s); } s.retenu = false;   // le plancher a bougé sous un lot tenu : il remonte, et la pose demandée entre-temps se fait
  }
  function deborder(s) {
    s.vies--; s.combo = 0; s.elan = 0; s.mult = 1; s.fautes++; for (const b of [...s.lots]) if (b.y < Math.floor(s.R * 0.62)) { oter(s, b); dire(s, "part", b); } tasserTout(s); s.zones = []; s.zoneT = 2; dire(s, "deborde", s.vies); if (s.vies <= 0) fin(s, s.obj, s.obj ? "" : "armoire débordée");
  }
  function leverPlancher(s) {
    const p = s.p; for (const l of s.lots) l.y--; if (s.k() < 0.22) s.puits = (s.puits + 1 + Math.floor(s.k() * (s.C - 1))) % s.C; palette(s, s.R - 1, s.puits); regriller(s); for (const z of s.zones) deplacer(z, i => i - s.C); s.zones = s.zones.filter(z => [...z.cel].every(i => i >= 0)); dire(s, "monte", s.puits);
    const l = s.main; if (l) while (l.y > -6 && cogne(s, l.cel, l.x, l.y)) l.y = Math.ceil(l.y - 1); s.montee = 0.3;
    // Un lot au-dessus du puits peut y tomber et finir un rayon : la montée se vérifie comme une pose, sans toucher à la jauge du combo.
    if (tasserTout(s)) { s.parti = false; s.libre = true; s.chaine = 0; s.phase = "tombe"; s.pause = 0.12; } else if (s.lots.some(b => b.y < 0)) deborder(s);
  }
  function tournerArmoire(s) { for (const l of s.lots) l.x = colonne(s, l.x + 1); regriller(s); for (const z of s.zones) deplacer(z, i => Math.floor(i / s.C) * s.C + (i % s.C + 1) % s.C); s.tourneT = 0.4; dire(s, "tapis"); const l = s.main; if (l) while (l.y > -6 && cogne(s, l.cel, l.x, l.y)) l.y = Math.ceil(l.y - 1); }
  function fin(s, reussi, panne) { if (s.fini) return; s.fini = true; s.reussi = reussi; s.panne = panne || ""; dire(s, "fin", reussi); }

  function unPas(s) {
    for (const l of s.lots) descendre(l); if (s.fini) return; const p = s.p, dt = DT; s.t += dt; s.reste -= dt; s.tourneT = Math.max(0, s.tourneT - dt); s.montee = Math.max(0, (s.montee || 0) - dt);
    const k = Math.min(p.pal - 1, Math.floor(s.t / p.temps * p.pal)); if (k > s.palier) { s.palier = k; s.v = p.v[0] + (p.v[1] - p.v[0]) * k / (p.pal - 1); dire(s, "palier", k + 1); }
    if (p.froid) for (const l of s.lots) if (l.fonte > 0) { l.fonte -= dt; if (l.fonte <= 0) { l.fonte = 0; l.genre = "fondu"; dire(s, "fond", l); } }
    if (p.monte) { const a = s.monteT; if (s.monteT > 0) s.monteT -= dt; if (a > RG.annonce && s.monteT <= RG.annonce) dire(s, "annonce"); if (s.monteT <= 0 && s.phase === "jeu" && s.main) { s.monteT = p.monte; leverPlancher(s); if (s.fini) return; } }
    if (p.tourne) { if (s.tours > 0) s.tours -= dt; if (s.tours <= 0 && s.phase === "jeu" && s.main) { s.tours = p.tourne; tournerArmoire(s); } }
    if (p.delai) for (const z of [...s.zones]) if (s.t - z.ne > z.delai) { s.zones = s.zones.filter(y => y !== z); s.zoneT = 1.5; dire(s, "perdue", z); }
    if (p.nz && s.zones.length < p.nz && s.phase === "jeu") { s.zoneT -= dt; if (s.zoneT <= 0) { s.zoneT = 1.5; commander(s); } }
    if (s.phase === "depart") { s.dep.t += dt; if (s.dep.t >= s.dep.d) { partir(s); s.dep = null; } }
    else if (s.phase === "tombe") { s.pause -= dt; if (s.pause <= 0) { servir(s); verifier(s); } }
    else {
      const l = s.main; if (!l) { s.pause -= dt; if (s.pause <= 0 && !s.fini) prendre(s); }
      else {
        s.glisse -= dt; if (l.x !== s.cx && s.glisse <= 0) { const d = Math.sign(s.cx - l.x); if (!cogne(s, l.cel, l.x + d, l.y)) { l.x += d; s.glisse = RG.glisse; if (l.reprises++ < RG.reprises * 2) l.contact = 0; dire(s, "glisse"); } else if (l.contact > 0.2 || s.glisse < -0.25) { s.cx = l.x; } }
        const ny = l.y + (s.vite ? Math.max(RG.vite, s.v) : s.v) * dt; if (cogne(s, l.cel, l.x, ny)) { l.y = Math.min(l.y, Math.floor(ny + 1e-6)); l.contact += dt * (s.vite ? 2.5 : 1); if (l.contact > RG.contact) { l.y = tombe(s, l.cel, l.x, l.y); poser(s, 0); } } else { l.y = ny; if (l.contact && !cogne(s, l.cel, l.x, ny + 0.5)) l.contact = 0; }
      }
    }
    if (s.main) s.main.vx += (s.main.x - s.main.vx) * Math.min(1, dt * 34);
    if (!s.fini && s.reste <= 0 && s.phase === "jeu") fin(s, s.obj, s.obj ? "" : "le camion est parti");
  }
  function descendre(l) { if (l.dec > 0) { l.vd += 90 * DT; l.dec -= l.vd * DT; if (l.dec <= 0) { l.dec = 0; l.vd = 0; l.choc = 1; } } if (l.choc) l.choc = Math.max(0, l.choc - DT * 6); }
  // Temps réel, petits pas fixes : le jeu va à la même allure sur tous les appareils.
  function pas(s, dt) { s.acc = Math.min(s.acc + dt, 0.5); while (s.acc >= DT) { s.acc -= DT; unPas(s); } }

  // Tous les emplacements d'un lot (lâché d'en haut), et ce qu'ils donneraient : pour les joueurs simulés et le pilote du banc.
  function coups(s, l) {
    const L = [], C = s.C, R = s.R, S = Array.from({ length: C }, (_, c) => surface(s, c)), y0 = l === s.main ? Math.floor(l.y) : -haut(l.cel), Z = new Set(); for (const z of s.zones) for (const i of z.cel) if (!z.servi.has(i)) Z.add(i);
    const compte = Array(R).fill(0); for (let i = 0; i < s.g.length; i++) if (s.g[i]) compte[i / C | 0]++; let vieux = 0; for (let c = 0; c < C; c++) for (let r = S[c]; r < R; r++) if (!s.g[r * C + c]) vieux++;
    POSES[l.forme].forEach((cel, rot) => { for (let x = 0; x <= C - larg(cel); x++) {
      const y = tombe(s, cel, x, Math.min(y0, -haut(cel) + 1)), e = { rot, x, y, rayons: 0, trous: 0, haut: 0, bosse: 0, dans: 0, casse: 0, deborde: false, enfouis: 0, gagne: 0, refus: false, finit: 0, puits: 0 }, T = S.slice(), K = compte.slice();
      for (const [dx, dy] of cel) { const c = x + dx, r = y + dy; if (r < 0) { e.deborde = true; continue; } T[c] = Math.min(T[c], r); K[r]++; if (Z.has(r * C + c)) e.zone = (e.zone || 0) + 1; }
      for (const [dx, dy] of cel) if (!cel.some(q => q[0] === dx && q[1] === dy + 1)) { const c = x + dx, r = y + dy; for (let v = Math.max(0, r + 1); v < R && !s.g[v * C + c]; v++) e.trous++; const b = r + 1 < R && r >= -1 && s.par.get(s.g[(r + 1) * C + c]); if (b && b.genre === "verre") e.casse = 1; }
      if (l.genre === "lourd") { let t = 0; for (const [dx] of cel) for (let v = S[x + dx]; v < R; v++) if (!s.g[v * C + x + dx]) t++; e.gagne = t / 2; e.trous = 0; }
      for (let r = 0; r < R; r++) if (K[r] >= C) e.rayons++; for (let c = 0; c < C; c++) { e.haut += R - T[c]; if (c) e.bosse += Math.min(4, Math.abs(T[c] - T[c - 1])); } e.haut -= e.rayons * C; e.max = R - Math.min(...T) - e.rayons; e.dans = e.trous ? 0 : 1; e.enfouis = e.trous; e.finit = e.rayons; e.vieux = vieux; L.push(e);
    } });
    return L;
  }
  const coeur = { TIRAGES, tirage, plan, creer, unPas, pas, viser, pivoter, lacher, baisser, garderLot, coups, score, enVue, avance, valeur, cases, larg, haut, surface, tombe, restent, lotNeuf, tasserTout, regriller, ajouter, bloc, mulberry, POSES, FORMES, RG, PT, NB: DESSINES.length };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }
  /* ================= Le dessin ================= */
  const { N, Y, O, P, G, W, monter, boucle, texte, vib } = PharmacoSocle, CR = "#FFFBF2", H = 640, HAUT = 44, PRO = 0.93;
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

  const flocon = (g, x, y, r, c) => { g.save(); g.translate(x, y); g.strokeStyle = c || "#FFF"; g.lineCap = "round"; g.lineWidth = Math.max(1.2, r * 0.2); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, u = Math.cos(a), v = Math.sin(a); g.moveTo(0, 0); g.lineTo(u * r, v * r); for (const d of [-1, 1]) { g.moveTo(u * r * 0.58, v * r * 0.58); g.lineTo(u * r * 0.58 + Math.cos(a + d * 0.9) * r * 0.32, v * r * 0.58 + Math.sin(a + d * 0.9) * r * 0.32); } } g.stroke(); g.restore(); };
  const croix = (g, x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w || r * 0.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); };
  const pion = (g, x, y, r) => { g.fillStyle = "rgba(20,4,62,.25)"; g.beginPath(); g.arc(x + r * 0.08, y + r * 0.12, r, 0, 6.3); g.fill(); g.fillStyle = CR; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); if (logoOk()) g.drawImage(LOGO, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else texte(g, "P", x, y + r * 0.08, r * 1.3, N); };
  /* ----- les lots : une matière et une couleur franche par forme ; un lot entamé laisse des cubes de sa matière ----- */
  const TON = { boite: "#DE9A4B", etui: "#F3ECFF", tube: "#F2662B", equerre: "#F0609E", fut: "#1FA77A", colis: "#FFC93C", portoir: "#22B5C9", cornier: "#8456EA", caisse: "#B56B32", perche: "#3F74EE", palette: "#9C8F86" };
  const ton = l => l.genre === "palette" ? TON.palette : l.genre === "froid" ? "#A6E1FB" : l.genre === "fondu" ? "#7FA0B8" : l.genre === "verre" ? "#7FE6DA" : l.genre === "lourd" ? "#7C89A3" : TON[l.ton || l.forme] || "#DE9A4B";
  function peindreLot(g, l, S) {
    const cel = l.cel, B = contours(cel), c = ton(l), w = larg(cel) * S, h = haut(cel) * S, f = l.ton || l.forme, entier = !l.ton && l.forme !== "bloc", bois = l.genre === "palette" || (f === "caisse" && l.genre === "sec"), sec = l.genre === "sec", rondin = entier && sec && (f === "tube" || f === "perche"), couche = w >= h, disque = entier && f === "fut" && l.genre !== "lourd";
    const R0 = disque ? S * 0.9 : rondin ? S * 0.32 : S * 0.15, m = S * 0.085, Q = coins(B, S, 0.7), I = coins(B, S, m), un = cel[Math.floor(cel.length / 2)], mx = (un[0] + 0.5) * S, my = (un[1] + 0.5) * S;
    const bande = (x, y, a, b, t) => { g.fillStyle = t; g.fillRect(x, y, a, b); };
    g.save(); tracer(g, Q, R0); g.fillStyle = deg(g, 0, 0, 0, h, [teinte(c, -0.22), teinte(c, -0.5)]); g.fill(); g.strokeStyle = "rgba(24,6,58,.92)"; g.lineWidth = 1.5; g.stroke();
    g.save(); g.translate(0, -S * 0.02); tracer(g, I, Math.max(1, R0 - m * 0.6)); g.fillStyle = rondin ? couche ? deg(g, 0, 0, 0, h, [teinte(c, 0.2), teinte(c, 0.62), c, teinte(c, -0.3)]) : deg(g, 0, 0, w, 0, [teinte(c, 0.2), teinte(c, 0.62), c, teinte(c, -0.3)]) : deg(g, 0, 0, w * 0.35, h, [teinte(c, 0.34), teinte(c, 0.06), teinte(c, -0.12)]); g.fill(); g.save(); g.clip();
    if (l.genre === "lourd") { g.fillStyle = deg(g, 0, 0, w, h, ["#D8E1F0", "#8E9BB4", "#A9B5CA", "#5B6780"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(20,26,44,.55)"; g.lineWidth = 2; boite(g, S * 0.24, S * 0.24, w - S * 0.48, h - S * 0.48, 5); g.stroke(); for (const [a, b] of [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) { g.fillStyle = "#2C3448"; g.beginPath(); g.arc(a * w, b * h, S * 0.07, 0, 6.3); g.fill(); } g.strokeStyle = "#FFC93C"; g.lineWidth = 3.4; g.beginPath(); g.arc(w / 2, h / 2, S * 0.5, 0, 6.3); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * S * 0.42, h / 2 + Math.sin(a) * S * 0.42); g.lineTo(w / 2 + Math.cos(a) * S * 0.66, h / 2 + Math.sin(a) * S * 0.66); g.stroke(); } pion(g, w / 2, h / 2, S * 0.38); }
    else if (l.genre === "froid" || l.genre === "fondu") { const v = l.genre === "froid"; for (const [x, y] of cel) { g.fillStyle = deg(g, 0, y * S, 0, (y + 1) * S, v ? ["rgba(255,255,255,.95)", "rgba(255,255,255,.1)"] : ["rgba(255,255,255,.25)", "rgba(20,40,70,.25)"]); g.fillRect(x * S, y * S, S, S * 0.55); if (v) { g.fillStyle = "rgba(255,255,255,.55)"; for (const [a, b] of [[0.2, 0.7], [0.75, 0.62], [0.5, 0.88]]) { g.beginPath(); g.arc((x + a) * S, (y + b) * S, S * 0.045, 0, 6.3); g.fill(); } } } g.fillStyle = v ? "#1F7AC9" : "rgba(30,50,80,.6)"; g.beginPath(); g.arc(mx, my, S * 0.34, 0, 6.3); g.fill(); flocon(g, mx, my, S * 0.25, v ? "#FFF" : "rgba(255,255,255,.4)"); }
    else if (l.genre === "verre") { bande(0, 0, w, h, "rgba(16,92,112,.55)"); for (const [x, y] of cel) for (const d of [0.29, 0.71]) { const X = (x + d) * S, Z = (y + 0.95) * S, k = ["#FF8A5C", "#C79BFF", "#FFD24A"][(x * 2 + y + (d > 0.5 ? 1 : 0)) % 3]; boite(g, X - S * 0.16, Z - S * 0.62, S * 0.32, S * 0.62, 3, "rgba(235,255,255,.6)"); boite(g, X - S * 0.16, Z - S * 0.36, S * 0.32, S * 0.36, 3, k); bande(X - S * 0.1, Z - S * 0.78, S * 0.2, S * 0.18, "#FFFFFF"); bande(X - S * 0.1, Z - S * 0.55, S * 0.05, S * 0.45, "rgba(255,255,255,.9)"); } g.fillStyle = "rgba(255,255,255,.3)"; for (let i = -2; i < 4; i++) { poly(g, [[i * S * 1.5, h], [i * S * 1.5 + S * 0.35, h], [i * S * 1.5 + S * 0.35 + h, 0], [i * S * 1.5 + h, 0]]); g.fill(); } }
    else if (bois) { const p = l.genre === "palette"; for (const [x, y] of cel) for (let i = 0; i < 3; i++) { bande(x * S, y * S + i * S / 3, S, S / 3 - 1.4, i % 2 ? "rgba(255,236,206,.2)" : "rgba(60,30,8,.1)"); bande(x * S, y * S + (i + 1) * S / 3 - 1.4, S, 1.4, "rgba(44,20,4,.5)"); } if (p) { g.fillStyle = "rgba(40,24,20,.55)"; for (const [x, y] of cel) for (const a of [0.2, 0.8]) for (const b of [0.17, 0.5, 0.83]) { g.beginPath(); g.arc((x + a) * S, (y + b) * S, S * 0.035, 0, 6.3); g.fill(); } } else if (entier) { g.strokeStyle = "#7E4516"; g.lineWidth = S * 0.16; g.strokeRect(S * 0.13, S * 0.13, w - S * 0.26, h - S * 0.26); g.strokeStyle = "rgba(255,220,160,.55)"; g.lineWidth = 1.2; g.strokeRect(S * 0.22, S * 0.22, w - S * 0.44, h - S * 0.44); pion(g, w / 2, h / 2, S * 0.48); } }
    else if (f === "perche") { g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = S * 0.2; g.beginPath(); for (let i = -1; i < 12; i++) couche ? (g.moveTo(i * S * 0.62, h), g.lineTo(i * S * 0.62 + S * 0.5, 0)) : (g.moveTo(0, i * S * 0.62), g.lineTo(w, i * S * 0.62 - S * 0.5)); g.stroke(); if (entier) { g.globalCompositeOperation = "multiply"; g.fillStyle = couche ? deg(g, 0, 0, 0, h, ["#FFF", "#FFF", "#C9D2F2", "#7D8CC4"]) : deg(g, 0, 0, w, 0, ["#FFF", "#FFF", "#C9D2F2", "#7D8CC4"]); g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; pion(g, w / 2, h / 2, S * 0.3); } }
    else if (rondin) { for (const u of [0.04, 0.3, 0.64, 0.86]) { const a = u === 0.04 || u === 0.86, k = a ? "rgba(90,16,0,.6)" : "rgba(255,247,230,.85)"; couche ? bande(u * w, 0, w * (a ? 0.1 : 0.06), h, k) : bande(0, u * h, w, h * (a ? 0.1 : 0.06), k); } pion(g, w / 2, h / 2, S * 0.29); }
    else if (disque) { g.fillStyle = rond(g, w * 0.38, h * 0.32, w * 0.72, [teinte(c, 0.6), c, teinte(c, -0.45)]); g.fillRect(0, 0, w, h); for (const k of [0.84, 0.66]) { g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 2.2; g.beginPath(); g.arc(w / 2, h / 2, S * k, 0, 6.3); g.stroke(); g.strokeStyle = "rgba(4,50,36,.55)"; g.beginPath(); g.arc(w / 2 + 1, h / 2 + 1.5, S * k, 0, 6.3); g.stroke(); } pion(g, w / 2, h / 2, S * 0.48); }
    else if (f === "portoir") for (const [x, y] of cel) { g.fillStyle = "rgba(4,60,74,.6)"; g.beginPath(); g.arc((x + 0.5) * S, (y + 0.5) * S, S * 0.29, 0, 6.3); g.fill(); g.fillStyle = rond(g, (x + 0.42) * S, (y + 0.4) * S, S * 0.3, ["#FFFFFF", ["#FFD24A", "#FF9CCB", "#C9B2FF"][(x + y) % 3], "#1B7F90"]); g.beginPath(); g.arc((x + 0.5) * S, (y + 0.5) * S, S * 0.215, 0, 6.3); g.fill(); }
    else if (f === "cornier") for (const [x, y] of cel) { g.fillStyle = "rgba(255,255,255,.2)"; poly(g, [[x * S, (y + 1) * S], [(x + 1) * S, y * S], [(x + 1) * S, (y + 0.42) * S], [(x + 0.42) * S, (y + 1) * S]]); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc((x + 0.24) * S, (y + 0.26) * S, S * 0.065, 0, 6.3); g.fill(); }
    else if (f === "fut") for (const [x, y] of cel) { bande(x * S, (y + 0.24) * S, S, S * 0.09, "rgba(255,255,255,.5)"); bande(x * S, (y + 0.68) * S, S, S * 0.09, "rgba(4,50,36,.4)"); }
    else {                                                                       // carton : rabats, ruban adhésif, étiquette
      const r = { etui: "#8456EA", boite: "#FFE3A6", equerre: "#FFD6E8", colis: "#FF8A3C" }[f] || "#FFE3A6"; for (const [x, y] of cel) { const nu = !cel.some(q => q[0] === x && q[1] === y - 1); if (nu) bande(x * S, y * S + S * 0.17, S, S * 0.13, r); bande((x + 0.47) * S, nu ? y * S : y * S, S * 0.06, S, "rgba(70,20,20,.1)"); } if (f === "etui") couche ? bande(w * 0.7, 0, w * 0.16, h, "#F2662B") : bande(0, h * 0.72, w, h * 0.13, "#F2662B"); if (entier) { const q = f === "etui" ? [w * (couche ? 0.36 : 0.5), h * (couche ? 0.62 : 0.42)] : f === "boite" ? [S / 2, S * 0.62] : [mx, my]; pion(g, q[0], q[1], S * (f === "boite" ? 0.25 : 0.29)); }
    }
    if (l.plat) for (let i = 1; i < 4; i++) bande(0, i * S / 4, S, 1.6, "rgba(40,16,40,.4)");
    g.restore();
    // arêtes : lumière en haut et à gauche, ombre en bas, reflet
    g.save(); tracer(g, I, Math.max(1, R0 - m * 0.6)); g.clip(); g.lineWidth = S * 0.09; g.save(); g.translate(S * 0.035, S * 0.045); tracer(g, I, Math.max(1, R0 - m * 0.6)); g.strokeStyle = "rgba(255,255,255,.72)"; g.stroke(); g.restore(); g.save(); g.translate(-S * 0.03, -S * 0.04); tracer(g, I, Math.max(1, R0 - m * 0.6)); g.strokeStyle = "rgba(30,4,60,.24)"; g.stroke(); g.restore(); g.restore();
    const [ax, ay] = cel[0]; g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse((ax + 0.27) * S + (disque ? S * 0.2 : 0), (ay + 0.17) * S + (disque ? S * 0.12 : 0), S * 0.13, S * 0.045, disque ? -0.5 : 0, 0, 6.3); g.fill(); g.restore(); g.restore();
  }
  /* ----- les dix quais : le lieu, sa lumière, la matière de l'armoire ----- */
  const camion = (g, x, y, k, c) => { g.save(); g.translate(x, y); g.scale(k, k); boite(g, 0, -46, 74, 42, 4, c); boite(g, 76, -34, 26, 30, [3, 8, 2, 2], teinte(c, -0.25)); boite(g, 84, -30, 14, 12, 2, "#BFE3F5"); pion(g, 36, -26, 13); g.fillStyle = "#1B1330"; for (const a of [16, 58, 90]) { g.beginPath(); g.arc(a, -3, 8, 0, 6.3); g.fill(); g.fillStyle = "#8D86A8"; g.beginPath(); g.arc(a, -3, 3, 0, 6.3); g.fill(); g.fillStyle = "#1B1330"; } g.restore(); };
  const mur = (g, L) => { g.fillStyle = deg(g, 0, HAUT, 0, 470, L); g.fillRect(0, HAUT, W, 440); };
  const porte = (g, x, y, w, h, fond) => { boite(g, x - 6, y - 8, w + 12, h + 8, 3, "#4C3F6A"); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fond(); g.restore(); g.fillStyle = deg(g, 0, y - 8, 0, y + 9, ["#E7E3F0", "#8E86A6", "#D8D2E6"]); g.fillRect(x - 3, y - 8, w + 6, 16); g.fillStyle = "rgba(30,20,60,.35)"; g.fillRect(x - 3, y - 1, w + 6, 1.4); g.fillRect(x - 3, y + 4, w + 6, 1.4); };
  const etagere = (g, x, y, w, L) => { L.forEach(([d, l, h, c]) => { boite(g, x + d, y - h, l, h, 2, deg(g, x + d, 0, x + d + l, 0, [teinte(c, 0.25), c, teinte(c, -0.3)])); boite(g, x + d + l * 0.2, y - h * 0.62, l * 0.6, h * 0.3, 1, "rgba(255,251,242,.8)"); }); g.fillStyle = "rgba(20,10,40,.45)"; g.fillRect(x, y + 3, w, 3); g.fillStyle = "#B8A9D8"; g.fillRect(x, y, w, 3.5); };
  const nuages = (g, L, a) => { g.fillStyle = "rgba(255,255,255," + a + ")"; for (const [x, y, r] of L) { g.beginPath(); g.ellipse(x, y, r * 1.9, r * 0.6, 0, 0, 6.3); g.ellipse(x - r * 0.4, y - r * 0.45, r * 0.8, r * 0.6, 0, 0, 6.3); g.ellipse(x + r * 0.5, y - r * 0.3, r * 0.7, r * 0.5, 0, 0, 6.3); g.fill(); } };
  const LIEUX = [
    { panneau: "#8E6CC0", cadre: "#E0913E", fond: "#4A2C5E", sol: ["#8A5A4C", "#3E2440"], vif: "#FFD27A", mur(g) { mur(g, ["#F2B58A", "#C87F6E", "#7B4B66"]); porte(g, 18, 66, 324, 330, () => { g.fillStyle = deg(g, 0, 60, 0, 260, ["#5C8FD0", "#F7C9A0", "#FFB15E"]); g.fillRect(0, 60, W, 340); lueur(g, 262, 176, 120, "#FFE0A0", 0.6); g.fillStyle = "#FFFBE0"; g.beginPath(); g.arc(262, 176, 20, 0, 6.3); g.fill(); nuages(g, [[70, 98, 14], [180, 82, 10], [316, 112, 11]], 0.55); g.fillStyle = "#A8748C"; g.beginPath(); g.moveTo(0, 220); g.quadraticCurveTo(90, 176, 190, 208); g.quadraticCurveTo(280, 184, 360, 214); g.lineTo(360, 420); g.lineTo(0, 420); g.fill(); camion(g, 4, 176, 0.62, "#FFFBF2"); }); faisceau(g, [[230, 80], [330, 80], [250, 526], [40, 526]], "#FFD890", 0.42, 80, 520); } },
    { panneau: "#2E74B8", cadre: "#BFE6F8", fond: "#123F6E", sol: ["#5E9CC4", "#1C4A78"], vif: "#BFEBFF", mur(g) { mur(g, ["#D6F1FF", "#7DBBE0", "#2A6AA0"]); for (let i = 0; i < 5; i++) { g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 2; g.strokeRect(-4 + i * 74, 40, 74, 200); } boite(g, 126, 60, 108, 44, 8, "#EAF7FD"); g.fillStyle = "#1C5A8C"; for (const x of [150, 210]) { g.beginPath(); g.arc(x, 82, 17, 0, 6.3); g.fill(); g.fillStyle = "#9FD6F2"; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.571 + 0.4) * 8, 82 + Math.sin(i * 1.571 + 0.4) * 8, 8, 4, i * 1.571 + 0.4, 0, 6.3); g.fill(); } g.fillStyle = "#1C5A8C"; } g.fillStyle = "#F4FCFF"; for (let i = 0; i < 19; i++) { const l = 9 + i * 7 % 17; poly(g, [[i * 20 - 6, HAUT], [i * 20 + 12, HAUT], [i * 20 + 3, HAUT + l]]); g.fill(); } etagere(g, 2, 160, 60, [[2, 16, 26, "#8FC7E8"], [22, 14, 20, "#FFFFFF"], [40, 16, 30, "#B9A6F0"]]); etagere(g, 298, 160, 62, [[4, 18, 28, "#FFFFFF"], [26, 14, 22, "#8FC7E8"], [44, 14, 30, "#E5B4D9"]]); for (let i = 0; i < 26; i++) flocon(g, (i * 97) % 360, 118 + (i * 53) % 330, 2.5 + i % 3, "rgba(255,255,255,.55)"); faisceau(g, [[120, 100], [240, 100], [320, 526], [40, 526]], "#E8FAFF", 0.3, 100, 500); } },
    { panneau: "#2B848A", cadre: "#C97B45", fond: "#123C40", sol: ["#4E7A78", "#173638"], vif: "#7FF0D8", mur(g) { mur(g, ["#20585A", "#2F7A78", "#123B40"]); const roue = (x, y, r, n, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, d = i % 2 ? r : r * 0.84; g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)); g.lineTo(x + d * Math.cos(a + Math.PI / n * 0.7), y + d * Math.sin(a + Math.PI / n * 0.7)); } g.closePath(); g.fill(); g.fillStyle = teinte(c.length === 7 ? c : "#888888", -0.35); g.beginPath(); g.arc(x, y, r * 0.6, 0, 6.3); g.fill(); g.fillStyle = c; for (let i = 0; i < 3; i++) { g.save(); g.translate(x, y); g.rotate(i * 1.047); g.fillRect(-r * 0.62, -r * 0.08, r * 1.24, r * 0.16); g.restore(); } g.beginPath(); g.arc(x, y, r * 0.18, 0, 6.3); g.fill(); }; roue(52, 128, 56, 14, "#B8703F"); roue(142, 92, 32, 9, "#D69A5C"); roue(318, 140, 66, 16, "#A8623A"); roue(238, 84, 26, 8, "#E0B070"); for (const [x, y] of [[20, 260], [342, 300], [14, 380], [348, 420]]) roue(x, y, 24, 8, "#8A5434"); for (const x of [90, 270]) lueur(g, x, 60, 90, "#8FFFE8", 0.45); faisceau(g, [[120, 44], [240, 44], [340, 526], [20, 526]], "#8FFFE8", 0.24, 44, 480); } },
    { panneau: "#9A5590", cadre: "#D8C7F2", fond: "#3B2466", sol: ["#8C6BB0", "#33205A"], vif: "#FFC4EC", mur(g) { mur(g, ["#FBE3F2", "#D3AEE0", "#7E5CB0"]); const V = ["#FF9DB8", "#FFD36B", "#8FE0D8", "#B9A6F0", "#FFA76B", "#9FD4F5"]; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { g.fillStyle = V[(i * 2 + j * 3) % 6]; g.globalAlpha = 0.8; g.fillRect(96 + i * 28, 52 + j * 28, 26, 26); g.globalAlpha = 1; } lueur(g, 180, 96, 130, "#FFFFFF", 0.35); for (const y of [92, 148, 214, 280, 346, 412]) for (const x of [0, 292]) etagere(g, x, y, 68, [[4, 13, 26 + y % 9, V[y % 6]], [21, 16, 20, V[(y + 2) % 6]], [41, 12, 30, V[(y + 4) % 6]], [55, 11, 19, V[(y + 1) % 6]]]); [["#FF9DB8", 60], ["#8FE0D8", 150], ["#FFD36B", 240]].forEach(([c, x]) => faisceau(g, [[x + 30, 60], [x + 74, 60], [x + 40, 526], [x - 50, 526]], c, 0.34, 60, 526)); } },
    { panneau: "#4E54A8", cadre: "#E0503A", fond: "#2B1440", sol: ["#6A3C50", "#230F30"], vif: "#FF8A5C", mur(g) { mur(g, ["#2A1450", "#4B2060", "#2A1038"]); for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255," + (0.3 + i % 4 * 0.15) + ")"; g.fillRect(i * 83 % 360, 50 + i * 37 % 70, 1.6, 1.6); } g.fillStyle = "#1A0A30"; for (const [x, w, h] of [[0, 54, 92], [54, 40, 66], [262, 46, 78], [308, 52, 104]]) { g.fillRect(x, 214 - h, w, h); g.fillStyle = "#FFD27A"; for (let i = 0; i < 12; i++) if ((i * 7 + x) % 3) g.fillRect(x + 6 + i % 3 * 14, 222 - h + (i / 3 | 0) * 17, 7, 9); g.fillStyle = "#1A0A30"; } boite(g, 128, 60, 104, 34, 6, "#D8402B"); g.strokeStyle = CR; g.lineWidth = 2; g.stroke(); texte(g, "URGENCES", 180, 78, 18, CR); for (const x of [40, 320]) { boite(g, x - 9, 98, 18, 8, 2, "#3A3050"); g.fillStyle = "#FF6A3C"; g.beginPath(); g.arc(x, 98, 9, 3.14, 6.3); g.fill(); lueur(g, x, 94, 70, "#FF6A3C", 0.8); } camion(g, 6, 268, 0.5, "#FFFBF2"); for (let i = -1; i < 10; i++) { g.fillStyle = i % 2 ? "#ECD567" : "#26163C"; poly(g, [[i * 44, 526], [i * 44 + 44, 526], [i * 44 + 64, 512], [i * 44 + 20, 512]]); g.fill(); } } },
    { panneau: "#4478BC", cadre: "#3F8FC4", fond: "#1E3A66", sol: ["#8FA6B8", "#33506E"], vif: "#FFF3B0", mur(g) { mur(g, ["#E9EEF4", "#B7C6D6", "#6E88A4"]); for (const x of [12, 194]) porte(g, x, 64, 154, 330, () => { g.fillStyle = deg(g, 0, 60, 0, 230, ["#3FA0E8", "#BFE6FA"]); g.fillRect(x, 60, 160, 340); nuages(g, [[x + 40, 96, 13], [x + 112, 122, 15]], 0.95); g.fillStyle = "#6FB87A"; g.fillRect(x, 196, 160, 210); g.fillStyle = "#8C97A6"; g.fillRect(x, 216, 160, 190); camion(g, x + 14, 222, 1.2, x < 100 ? "#EC7739" : "#7B57D6"); }); texte(g, "1", 26, 56, 15, N); texte(g, "2", 334, 56, 15, N); faisceau(g, [[40, 70], [150, 70], [110, 526], [-20, 526]], "#FFFFFF", 0.32, 70, 526); faisceau(g, [[220, 70], [330, 70], [380, 526], [250, 526]], "#FFFFFF", 0.32, 70, 526); } },
    { panneau: "#3C4E96", cadre: "#5C6AA0", fond: "#131A3E", sol: ["#26305C", "#0B1030"], vif: "#9FC0FF", mur(g) { mur(g, ["#121A40", "#1D2756", "#0C1230"]); poly(g, [[206, 52], [326, 52], [342, 116], [190, 116]]); g.fillStyle = deg(g, 0, 52, 0, 116, ["#23407E", "#5478B8"]); g.fill(); g.strokeStyle = "#0A0F28"; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(266, 52); g.lineTo(266, 116); g.stroke(); g.fillStyle = "#F4F6FF"; g.beginPath(); g.arc(296, 80, 13, 0, 6.3); g.fill(); lueur(g, 296, 80, 60, "#CFE0FF", 0.8); faisceau(g, [[200, 116], [330, 116], [230, 526], [10, 526]], "#9FC0FF", 0.24, 116, 520); boite(g, 30, 66, 70, 26, 4, "#1F9A5E"); texte(g, "SORTIE", 65, 80, 14, CR); lueur(g, 65, 80, 70, "#3EE08E", 0.65); for (const x of [120, 160]) { g.strokeStyle = "#39406A"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 44); g.lineTo(x, 66); g.stroke(); boite(g, x - 14, 66, 28, 7, 3, "#2C3560"); } } },
    { panneau: "#96705C", cadre: "#9A6A3C", fond: "#3E2A24", sol: ["#8A6038", "#38241C"], vif: "#FFC46B", mur(g) { mur(g, ["#7A5234", "#A8794A", "#5A3A26"]); g.fillStyle = "rgba(50,24,10,.4)"; for (let i = 0; i < 12; i++) g.fillRect(i * 32, 44, 2, 420); poly(g, [[0, 44], [360, 44], [360, 60], [190, 52], [170, 52], [0, 60]]); g.fillStyle = "#4A2C18"; g.fill(); const T = ["#B98B58", "#9A7248", "#C9A070", "#8D8798", "#A67C52"]; for (const x of [2, 300]) for (let j = 0; j < 9; j++) { const w = 46 + j * 13 % 12, d = j * 17 % 9; boite(g, x + d, 470 - j * 40, w, 38, 2, deg(g, 0, 470 - j * 40, 0, 508 - j * 40, [teinte(T[j % 5], 0.15), teinte(T[j % 5], -0.25)])); g.fillStyle = "rgba(255,240,210,.5)"; g.fillRect(x + d, 484 - j * 40, w, 4); if (j % 3 === 0) croix(g, x + d + w / 2, 494 - j * 40, 5, "#D8402B", 3); } g.strokeStyle = "#2A170C"; g.lineWidth = 2; g.beginPath(); g.moveTo(96, 44); g.lineTo(96, 84); g.stroke(); g.fillStyle = "#FFF3C0"; g.beginPath(); g.arc(96, 92, 9, 0, 6.3); g.fill(); lueur(g, 96, 92, 170, "#FFC46B", 0.8); faisceau(g, [[80, 90], [112, 90], [340, 526], [-40, 526]], "#FFC46B", 0.4, 90, 526); } },
    { panneau: "#357A8C", cadre: "#ECB23C", fond: "#34214E", sol: ["#8C5A48", "#33203A"], vif: "#FFB45A", mur(g) { g.fillStyle = deg(g, 0, 44, 0, 330, ["#4A2E7A", "#D8587A", "#FF9A4E", "#FFD27A"]); g.fillRect(0, 44, W, 440); lueur(g, 96, 232, 150, "#FFD27A", 0.6); g.fillStyle = "#FFF3C0"; g.beginPath(); g.arc(96, 232, 32, 0, 6.3); g.fill(); g.strokeStyle = "#3A1E4C"; g.lineWidth = 7; g.beginPath(); g.moveTo(310, 480); g.lineTo(310, 76); g.lineTo(70, 76); g.moveTo(310, 76); g.lineTo(346, 100); g.stroke(); g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(80 + i * 19, 76); g.lineTo(90 + i * 19, 90); g.lineTo(99 + i * 19, 76); } g.moveTo(80, 90); g.lineTo(310, 90); g.moveTo(130, 90); g.lineTo(130, 150); g.stroke(); boite(g, 112, 150, 36, 24, 2, "#3A1E4C"); g.fillStyle = "#5A2C58"; g.fillRect(0, 300, W, 190); ["#7B3A5C", "#A84C54", "#5E3468", "#C4603F"].forEach((c, i) => { for (const x of [0, 296]) { boite(g, x + i % 2 * 8, 300 + i * 48, 58, 44, 2, c); g.fillStyle = "rgba(20,6,40,.3)"; for (let k = 0; k < 6; k++) g.fillRect(x + i % 2 * 8 + 6 + k * 9, 304 + i * 48, 2, 36); } }); } },
    { panneau: "#4C50AE", cadre: "#EC7739", fond: "#2A1C5E", sol: ["#C9D3EE", "#5C6AA8"], vif: "#FFE08A", mur(g) { g.fillStyle = deg(g, 0, 44, 0, 420, ["#0E1248", "#2B2F80", "#6A6AC0"]); g.fillRect(0, 44, W, 440); for (let i = 0; i < 50; i++) { g.fillStyle = "rgba(255,255,255," + (0.35 + i % 5 * 0.13) + ")"; g.beginPath(); g.arc(i * 71 % 360, 50 + i * 43 % 150, 0.8 + i % 3 * 0.5, 0, 6.3); g.fill(); } g.fillStyle = "#8E96D8"; g.beginPath(); g.moveTo(0, 230); g.quadraticCurveTo(80, 170, 170, 214); g.quadraticCurveTo(270, 160, 360, 220); g.lineTo(360, 500); g.lineTo(0, 500); g.fill(); g.fillStyle = "#2A3A6A"; for (const [x, h] of [[14, 60], [40, 44], [322, 56], [348, 70]]) for (let k = 0; k < 3; k++) { poly(g, [[x, 250 - h + k * h * 0.25], [x - 9 - k * 5, 250 - h * 0.5 + k * h * 0.27], [x + 9 + k * 5, 250 - h * 0.5 + k * h * 0.27]]); g.fill(); } g.fillStyle = "#E8EDFC"; g.fillRect(0, 262, W, 270); boite(g, 6, 122, 348, 410, [16, 16, 0, 0], deg(g, 0, 122, 0, 520, ["#FF9A5E", "#EC7739", "#A8481E"])); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2.5; g.stroke(); for (const x of [22, 338]) for (let k = 0; k < 3; k++) { boite(g, x - 8, 150 + k * 26, 16, 18, 5, k === 1 ? "#FFE08A" : "#FF5A3C"); lueur(g, x, 159 + k * 26, 30, k === 1 ? "#FFE08A" : "#FF5A3C", 0.6); } } },
  ];

  /* ----- images gardées des lots, puis une armoire dessinée en relief (la partie et les cartes de règles s'en servent) ----- */
  const RESERVE = new Map();
  function image(l, S, q) {
    const k = [l.forme, l.ton || "", l.forme === "bloc" ? JSON.stringify(l.cel) : l.rot, l.genre, l.plat ? 1 : 0, S, Math.round(q * 10), logoOk() ? 1 : 0].join("|"); let c = RESERVE.get(k); if (c) return c;
    if (RESERVE.size > 420) RESERVE.clear(); const w = larg(l.cel) * S + 6, h = haut(l.cel) * S + 6; c = toile(w * q, h * q); c.w = w; c.h = h; const g = c.getContext("2d"); g.scale(q, q); g.translate(3, 3); peindreLot(g, l, S); RESERVE.set(k, c); return c;
  }
  const BORDS = new Map(); const bordsDe = cel => { const k = cel.map(q => q[0] * 10 + q[1]).join(); let B = BORDS.get(k); if (!B) { B = contours(cel); BORDS.set(k, B); } return B; };
  // geo : { X0, Y0, S, C, R, vx, vy }. Le fond est plus petit que l'ouverture : tout ce qui est devant montre son côté tourné vers le point de fuite.
  const geometrie = (C, R, S, X0, Y0) => ({ C, R, S, X0, Y0, vx: X0 + C * S / 2, vy: Y0 + R * S * 0.12 }), fuite = (o, x, y) => [o.vx + (x - o.vx) * PRO, o.vy + (y - o.vy) * PRO];
  const TEINTES = new Map(), cote = (c, u) => { const k = c + u; let v = TEINTES.get(k); if (!v) TEINTES.set(k, v = teinte(c, u)); return v; };
  function cotes(g, o, l, x, y) {
    const c = ton(l), S = o.S; if (l.genre === "verre") g.globalAlpha = 0.6;
    for (const V of coins(bordsDe(l.cel), S, 1.2)) for (let i = 0; i < V.length; i++) {
      const a = [x + V[i][0], y + V[i][1]], w = V[(i + 1) % V.length], b = [x + w[0], y + w[1]], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]), nx = dy, ny = -dx;
      if (nx * (o.vx - a[0]) + ny * (o.vy - a[1]) <= 0) continue; const p = fuite(o, a[0], a[1]), q = fuite(o, b[0], b[1]); g.fillStyle = cote(c, ny < 0 ? 0.3 : ny > 0 ? -0.6 : -0.4); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.fill();
    } g.globalAlpha = 1;
  }
  const face = (g, o, l, x, y, q) => { const c = image(l, o.S, q); g.drawImage(c, x - 3, y - 3, c.w, c.h); };
  function coffrage(g, o, t) {
    const { X0, Y0, S, C, R } = o, X1 = X0 + C * S, Y1 = Y0 + R * S, A = fuite(o, X0, Y0), B = fuite(o, X1, Y1), f = t.panneau;
    g.fillStyle = teinte(f, -0.45); g.fillRect(X0, Y0, C * S, R * S);
    g.fillStyle = deg(g, X0, 0, A[0], 0, [teinte(f, 0.1), teinte(f, -0.2)]); poly(g, [[X0, Y0], A, [A[0], B[1]], [X0, Y1]]); g.fill(); g.fillStyle = deg(g, B[0], 0, X1, 0, [teinte(f, -0.32), teinte(f, -0.05)]); poly(g, [[X1, Y0], [B[0], A[1]], B, [X1, Y1]]); g.fill(); g.fillStyle = deg(g, 0, B[1], 0, Y1, [teinte(f, -0.1), teinte(f, 0.35)]); poly(g, [[X0, Y1], [A[0], B[1]], B, [X1, Y1]]); g.fill();
    g.fillStyle = deg(g, 0, A[1], 0, B[1], [teinte(f, 0.34), teinte(f, 0.1), teinte(f, -0.12)]); g.fillRect(A[0], A[1], B[0] - A[0], B[1] - A[1]);
    g.lineWidth = 1; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) if ((i + j) % 2) { const a = fuite(o, X0 + i * S, Y0 + j * S); g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(a[0], a[1], S * PRO, S * PRO); }
    g.strokeStyle = "rgba(255,255,255,.13)"; g.beginPath(); for (let i = 1; i < C; i++) { const a = fuite(o, X0 + i * S, Y0), b = fuite(o, X0 + i * S, Y1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(X0 + i * S, Y1); } for (let j = 1; j < R; j++) { const a = fuite(o, X0, Y0 + j * S), b = fuite(o, X1, Y0 + j * S); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    g.fillStyle = rond(g, o.vx, A[1] + 30, C * S * 0.75, ["rgba(255,250,230,.3)", "rgba(255,250,230,.1)", "rgba(255,250,230,0)"]); g.fillRect(A[0], A[1], B[0] - A[0], B[1] - A[1]);
  }
  function montants(g, o, t, k) {
    const { X0, Y0, S, C, R } = o, X1 = X0 + C * S, Y1 = Y0 + R * S, c = t.cadre, e = 9 * k; for (const x of [X0 - e, X1]) { g.fillStyle = deg(g, x, 0, x + e, 0, [teinte(c, 0.6), c, teinte(c, -0.45)]); boite(g, x, Y0 - 6 * k, e, R * S + 10 * k, 3 * k); g.fill(); g.strokeStyle = N; g.lineWidth = 1.4 * k; g.stroke(); g.fillStyle = "rgba(255,255,255,.65)"; for (let r = 1; r < R; r++) { g.beginPath(); g.arc(x + e / 2, Y0 + r * S, 1.4 * k, 0, 6.3); g.fill(); } }
    g.fillStyle = deg(g, 0, Y1, 0, Y1 + 12 * k, [teinte(c, 0.5), c, teinte(c, -0.5)]); boite(g, X0 - e - 3 * k, Y1, C * S + 2 * e + 6 * k, 12 * k, 3 * k); g.fill(); g.strokeStyle = N; g.lineWidth = 1.4 * k; g.stroke();
  }
  // Une commande : lumière dans ses cases, ruban au premier plan.
  const COM = ["#FFE04D", "#5FF0C0"];
  function lumiere(g, o, L, c, a, vide) { for (const [x, y] of L) { if (!vide(x, y)) continue; g.fillStyle = voile(c, 0.32 * a); g.fillRect(o.X0 + x * o.S, o.Y0 + y * o.S, o.S, o.S); } }
  function ruban(g, o, L, c, a, phase, k) { const Q = coins(contours(L), o.S, 1.5 * k).map(V => V.map(q => [q[0] + o.X0, q[1] + o.Y0])); tracer(g, Q, o.S * 0.16); g.lineJoin = "round"; g.strokeStyle = "rgba(18,2,48," + 0.7 * a + ")"; g.lineWidth = 6 * k; g.stroke(); g.strokeStyle = voile(c, a); g.lineWidth = 3.4 * k; g.stroke(); g.setLineDash([7 * k, 9 * k]); g.lineDashOffset = -phase; g.strokeStyle = "rgba(255,255,255," + 0.9 * a + ")"; g.lineWidth = 1.6 * k; g.stroke(); g.setLineDash([]); }

  /* ----- les règles illustrées ----- */
  const regles = (() => {
    const tr = (s, d) => ((s % d) + d) % d / d, u = (t, a, b) => { const v = bornes((t - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, ch = (t, a, b) => Math.pow(bornes((t - a) / (b - a), 0, 1), 2), q = 3, S = 20, CC = 7, RR = 5;
    const L = (forme, rot, x, y, genre) => ({ forme, rot, genre: genre || "sec", cel: POSES[forme][rot], x, y }), cube = (x, y, t, genre) => ({ forme: "bloc", ton: t || "tube", rot: 0, genre: genre || "sec", cel: POSES.boite[0], x, y }), pal = (y, trou) => [[0, trou], [trou + 1, CC]].filter(v => v[1] > v[0]).map(v => ({ forme: "bloc", genre: "palette", rot: 0, cel: Array.from({ length: v[1] - v[0] }, (_, i) => [i, 0]), x: v[0], y }));
    const doigt = (g, x, y, bas, tx, ty) => { if (tx !== undefined) { g.strokeStyle = "rgba(255,251,242,.65)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke(); } g.fillStyle = "rgba(255,251,242,.96)"; g.strokeStyle = "#5B2FC0"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, bas ? 8 : 11, 0, 6.3); g.fill(); g.stroke(); };
    const signe = (g, x, y, ok) => { g.fillStyle = ok ? "#2F8F5B" : "#C8324B"; g.beginPath(); g.arc(x, y, 11, 0, 6.3); g.fill(); g.strokeStyle = CR; g.lineWidth = 3; g.lineCap = "round"; if (ok) { g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 1, y + 4.5); g.lineTo(x + 5.5, y - 4.5); g.stroke(); } else croix(g, x, y, 4.2, CR, 3); };
    const FONDS = new Map(), dire2 = (g, t, x, y, k, c) => { g.font = "800 " + k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = "#12033A"; g.lineWidth = 5; g.strokeText(t, x, y); g.fillStyle = c || "#FFE04D"; g.fillText(t, x, y); };
    const scene = (g, W0, H0, th, f) => { const t = LIEUX[th], o = geometrie(CC, RR, S, 10, 12); let F = FONDS.get(th); if (!F) { F = toile(W0 * q, H0 * q); const k = F.getContext("2d"); k.scale(q, q); k.fillStyle = deg(k, 0, 0, 0, H0, [teinte(t.vif, 0.3), teinte(t.cadre, 0.1), teinte(t.panneau, -0.2)]); k.fillRect(0, 0, W0, H0); coffrage(k, o, t); montants(k, o, t, 0.6); FONDS.set(th, F); } g.drawImage(F, 0, 0, W0, H0); const P = (l, dx, dy) => { const x = 10 + (l.x + (dx || 0)) * S, y = 12 + (l.y + (dy || 0)) * S; cotes(g, o, l, x, y); face(g, o, l, x, y, q); }; g.save(); g.beginPath(); g.rect(10, 0, 140, 112); g.clip(); f(P, o); g.restore(); };
    const file = (g, P, y, M, t, a) => { const v = ch(t, a, a + 0.2); if (t < a) M.forEach(l => P(l)); else if (v < 1) { g.globalAlpha = 1 - v; M.forEach(l => P(l, v * 5)); g.globalAlpha = 1; } if (t >= a && t < a + 0.16) { g.fillStyle = "rgba(255,255,255," + 0.6 * (1 - (t - a) / 0.16) + ")"; g.fillRect(10, 12 + y * S, 140, S); } };
    const K = {
      glisser: { titre: "Glissez, touchez", texte: "Glissez pour déplacer le lot, touchez pour le tourner.", dessin(g, a, b, s) { const t = tr(s, 3), x = u(t, 0.05, 0.4) * 3, tourne = t > 0.62; scene(g, a, b, 0, P => { P(L("caisse", 0, 4, 3)); P(L("etui", 0, 0, 4)); P(L("equerre", tourne ? 1 : 0, 0.5 + x, 0.3)); }); doigt(g, t < 0.5 ? 40 + x * 20 : 118, 74, t < 0.45 || (t > 0.55 && t < 0.7), t < 0.45 ? 40 : undefined, 74); } },
      poser: { titre: "Tirez pour poser", texte: "Un trait vif vers le bas : le lot se pose tout de suite.", dessin(g, a, b, s) { const t = tr(s, 2.6), v = ch(t, 0.3, 0.42); scene(g, a, b, 0, P => { P(L("fut", 0, 4, 3)); P(L("tube", 0, 0, 4)); P(L("colis", 0, 1, v * 2 - 0.05 + (v ? 0 : 0))); }); doigt(g, 136, 30 + u(t, 0.12, 0.32) * 54, t > 0.08 && t < 0.4, 136, 30); if (t > 0.5) signe(g, 144, 16, true); } },
      rayon: { titre: "Remplissez un rayon", texte: "Un rayon plein, sans trou : il part au camion.", dessin(g, a, b, s) { const t = tr(s, 3), v = ch(t, 0.12, 0.28); scene(g, a, b, 0, P => { const M = [L("tube", 0, 0, 4), L("etui", 0, 3, 4), cube(6, 4, "boite")]; if (t < 0.28) { M.forEach(l => P(l)); P(L("tube", 1, 5, -0.2 + v * 2.2)); } else { file(g, P, 4, [...M, cube(5, 4, "tube")], t, 0.36); const d = ch(t, 0.58, 0.68); P(cube(5, 2 + d, "tube")); P(cube(5, 3 + d, "tube")); } }); if (t > 0.4 && t < 0.94) dire2(g, "+100", 80, 78 - u(t, 0.4, 0.8) * 26, 22); if (t > 0.5) signe(g, 144, 16, true); } },
      cascade: { titre: "Cherchez la cascade", texte: "Ce qui tombe peut finir un autre rayon : points doublés.", dessin(g, a, b, s) { const t = tr(s, 3.6), v = ch(t, 0.08, 0.2), d = ch(t, 0.44, 0.56); scene(g, a, b, 0, P => { const bas = [...pal(4, 2)], M = [L("tube", 0, 0, 3), L("tube", 0, 3, 3)]; if (t < 0.6) bas.forEach(l => P(l)); if (t < 0.2) { M.forEach(l => P(l)); P(L("boite", 0, 6, -0.4 + v * 3.4)); } else file(g, P, 3, [...M, L("boite", 0, 6, 3)], t, 0.26); if (t < 0.6) P(L("boite", 0, 2, 2 + d * 2)); else file(g, P, 4, [...bas, L("boite", 0, 2, 4)], t, 0.6); }); if (t > 0.3 && t < 0.56) dire2(g, "× 1", 80, 50, 20, CR); if (t > 0.62) dire2(g, "× 2", 80, 52, 34, "#7FF0D0"); } },
      plancher: { titre: "Surveillez le plancher", texte: "Une palette pousse par-dessous : la jauge prévient.", dessin(g, a, b, s) { const t = tr(s, 3), v = u(t, 0.5, 0.62); scene(g, a, b, 5, P => { const k = -v; pal(4, 4).forEach(l => P(l, 0, k)); P(L("fut", 0, 0, 2), 0, k); P(L("tube", 0, 1.9, 3), 0.1, k); if (v) pal(5, 4).forEach(l => P(l, 0, k)); }); g.fillStyle = "rgba(20,4,62,.85)"; boite(g, 151, 30, 7, 74, 3.5); g.fill(); const h = 70 * Math.min(1, t / 0.5) * (v < 1 ? 1 : 0.05); boite(g, 152.5, 32 + 70 - h, 4, h, 2, "#FFB45A"); g.fillStyle = "#FFB45A"; for (const x of [50, 80, 110]) { const y = 118 - 5 * u(t, 0.3, 0.6); poly(g, [[x, y - 12], [x + 9, y - 2], [x - 9, y - 2]]); g.fill(); } } },
      reserve: { titre: "Gardez-en un", texte: "Touchez Réserve, ou glissez vers le haut : lot échangé.", dessin(g, a, b, s) { const t = tr(s, 3), v = u(t, 0.25, 0.5); scene(g, a, b, 5, P => { pal(4, 6).forEach(l => P(l)); pal(3, 6).forEach(l => P(l)); }); boite(g, 8, 84, 52, 32, 8, "rgba(20,4,62,.92)"); g.strokeStyle = "#B9A6F0"; g.lineWidth = 2; g.stroke(); const l = L("cornier", 0, 0, 0), c = image(l, S, q), m = image(L("perche", 0, 0, 0), S, q), k = 1 - 0.55 * v; g.drawImage(c, 62 * (1 - v) + 18 * v, 12 * (1 - v) + 86 * v, c.w * k, c.h * k); const j = 0.38 + 0.62 * v; g.drawImage(m, 14 * (1 - v) + 26 * v, 94 * (1 - v) + 16 * v, m.w * j, m.h * j); doigt(g, 34, 100, t > 0.15 && t < 0.3); if (t > 0.6) signe(g, 146, 16, true); } },
      ruban: { titre: "Servez le ruban", texte: "Zone remplie : grosse prime, et le combo monte.", dessin(g, a, b, s) { const t = tr(s, 3), v = ch(t, 0.15, 0.32); scene(g, a, b, 8, (P, o) => { const z = [[1, 3], [2, 3], [1, 4], [2, 4], [3, 4], [1, 2]]; const Z = z.filter(c => !(c[1] === 4)); P(L("tube", 0, 1, 4)); lumiere(g, o, Z, COM[0], 1, () => t < 0.32); P(L("fut", 0, 4, 3)); P(L("equerre", 0, 1, -0.2 + v * 2.2)); ruban(g, o, z, COM[0], 1, s * 14, 0.8); }); if (t > 0.42) { dire2(g, "+200", 80, 40 - u(t, 0.42, 0.8) * 10, 24); signe(g, 144, 16, true); } } },
      combo: { titre: "Tenez le combo", texte: "Un départ avant que la jauge se vide : jusqu'à × 4.", dessin(g, a, b, s) { const t = tr(s, 3.6), k = Math.min(3, Math.floor(t * 4)); scene(g, a, b, 8, P => { pal(4, 2).forEach(l => P(l)); P(L("tube", 1, 2, -0.6 + 3.4 * ch((t * 4) % 1, 0.1, 0.5) * (k < 3 ? 1 : 0))); }); boite(g, 24, 44, 112, 40, 12, "rgba(12,2,44,.92)"); dire2(g, ["× 1", "× 1,5", "× 2", "× 2,5"][k], 58, 65, 21, ["#FFFFFF", "#7BE0B0", "#FFE04D", "#FF9FD6"][k]); for (let i = 0; i < 3; i++) boite(g, 92 + i * 13, 58, 10, 13, 3, i < 3 - Math.floor(((t * 4) % 1) * 2.2) || k === 3 ? "#7BE0B0" : "rgba(255,255,255,.2)"); } },
      froid: { titre: "Expédiez le froid", texte: "Glacière partie avant la fin du cercle : prime.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = ch(t, 0.35, 0.48); scene(g, a, b, 1, P => { const M = [L("tube", 0, 0, 4, "froid"), L("etui", 0, 3, 4), L("boite", 0, 6, 4)]; if (t < 0.52) { M.forEach(l => P(l)); P(L("etui", 1, 5, -0.2 + v * 3.2)); } else { file(g, P, 4, [...M, cube(5, 4, "etui")], t, 0.54); P(cube(5, 3 + ch(t, 0.74, 0.84), "etui")); } if (t < 0.52) { g.strokeStyle = "#FFFFFF"; g.lineWidth = 3; g.beginPath(); g.arc(40, 102, 12, -1.571, -1.571 + 6.283 * (0.8 - t)); g.stroke(); } }); if (t > 0.6) { signe(g, 144, 16, true); flocon(g, 80, 52, 14, "#FFF"); } } },
      verre: { titre: "Rien sur le verre", texte: "Un lot posé dessus le casse ; intact au départ, prime.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = ch(t, 0.18, 0.4); scene(g, a, b, 3, P => { P(L("fut", 0, 4, 3)); P(L("etui", 0, 0, 4)); if (t < 0.4) P(L("etui", 0, 2, 4, "verre")); else for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "#BFFFF5" : "#FFD24A"; const d = Math.min(1, (t - 0.4) * 3) * 26, X = 70 + Math.cos(i * 0.7) * d, Y0 = 104 + Math.sin(i * 0.7) * d * 0.4; poly(g, [[X, Y0], [X + 6, Y0 + 3], [X, Y0 + 7]]); g.fill(); } P(L("colis", 0, 2, -1 + v * 2 + ch(t, 0.46, 0.56))); }); if (t > 0.42) signe(g, 144, 16, false); } },
      puits: { titre: "Gardez un puits", texte: "Quatre rayons d'un seul coup : dix fois la mise.", dessin(g, a, b, s) { const t = tr(s, 3.2), v = ch(t, 0.15, 0.36); scene(g, a, b, 3, P => { if (t < 0.4) { for (let i = 1; i < 5; i++) pal(i, 6).forEach(l => P(l)); P(L("perche", 1, 6, -3.6 + v * 3.6)); } else for (let i = 1; i < 5; i++) file(g, P, i, [...pal(i, 6), cube(6, i, "perche")], t, 0.4 + (4 - i) * 0.02); }); if (t > 0.5) dire2(g, "+1000", 80, 62, 32, "#FF9FD6"); } },
      lourd: { titre: "Lâchez le coffre", texte: "Il écrase la pile sous lui et bouche les trous.", dessin(g, a, b, s) { const t = tr(s, 3), v = ch(t, 0.15, 0.37), k = t > 0.37; scene(g, a, b, 4, P => { P(L("fut", 0, 0, 3)); P(L("etui", 0, 5, 4)); if (!k) { P(L("portoir", 0, 2, 3)); P(L("fut", 0, 2, -1.4 + v * 2.4, "lourd")); } else { for (const [x, y] of [[2, 4], [3, 4], [4, 4], [2, 3], [3, 3], [4, 3]]) { const c = cube(x, y, "portoir"); c.plat = true; P(c); } P(L("fut", 0, 2, 1 + ch(t, 0.37, 0.44) * (k ? 0 : 1), "lourd")); } }); if (t > 0.5) signe(g, 144, 16, true); } },
      tourne: { titre: "Suivez le tour", texte: "Le cercle se ferme : tout avance d'une colonne.", dessin(g, a, b, s) { const t = tr(s, 2.8), v = u(t, 0.4, 0.62); scene(g, a, b, 2, P => { for (const d of [-7, 0]) { P(L("caisse", 0, 0, 3), v + d); P(L("fut", 0, 3, 3), v + d); P(L("boite", 0, 6, 4), v + d); } }); g.strokeStyle = "rgba(20,4,62,.8)"; g.lineWidth = 8; g.beginPath(); g.arc(80, 34, 13, 0, 6.3); g.stroke(); g.strokeStyle = "#7FF0D8"; g.lineWidth = 5; g.beginPath(); g.arc(80, 34, 13, -1.571, -1.571 + 6.283 * Math.min(1, t / 0.4)); g.stroke(); g.fillStyle = CR; poly(g, [[104, 24], [120, 34], [104, 44]]); g.fill(); } },
      nuit: { titre: "Suivez la lampe", texte: "Seul votre lot éclaire : retenez la forme du tas.", dessin(g, a, b, s) { const t = tr(s, 3.4), x = 0.3 + 4.2 * (0.5 - 0.5 * Math.cos(t * 6.283)); scene(g, a, b, 6, P => { P(L("caisse", 0, 0, 3)); P(L("equerre", 0, 3, 3)); P(L("etui", 0, 5, 4)); g.fillStyle = "rgba(4,4,26,.74)"; g.fillRect(0, 0, a, b); const X = 30 + x * 20; faisceau(g, [[X - 14, 0], [X + 14, 0], [X + 36, 120], [X - 36, 120]], "#FFF0B8", 0.7, 0, 124); P(L("fut", 0, x, 0.3)); }); } },
      meche: { titre: "Battez la mèche", texte: "Plus le ruban est servi tôt, mieux il paie.", dessin(g, a, b, s) { const t = tr(s, 3); scene(g, a, b, 7, (P, o) => { const z = [[1, 3], [2, 3], [1, 4], [2, 4]], y = [[4, 4], [5, 4], [5, 3]]; lumiere(g, o, z, COM[0], 1, () => true); lumiere(g, o, y, COM[1], 1, () => true); P(L("etui", 0, 1, 4)); ruban(g, o, z, COM[0], 1, s * 14, 0.8); ruban(g, o, y, COM[1], 1, s * 14, 0.8); }); for (const [x, y, k, c] of [[50, 44, 0.75 - t * 0.7, t > 0.55 ? "#FF8A5C" : "#7BE0B0"], [110, 44, 1 - t * 0.35, "#7BE0B0"]]) { g.fillStyle = "rgba(20,4,62,.92)"; g.beginPath(); g.arc(x, y, 15, 0, 6.3); g.fill(); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 10, -1.571, -1.571 + 6.283 * Math.max(0.03, k)); g.stroke(); } } },
      palier: { titre: "Tenez l'allure", texte: "À chaque palier, les lots descendent plus vite.", dessin(g, a, b, s) { const t = tr(s, 3.6), k = Math.min(2, Math.floor(t * 3)), v = ((t * 3) % 1) * (k + 1) % 1; scene(g, a, b, 9, P => { pal(4, 3).forEach(l => P(l)); P(L("fut", 0, 4, 2)); g.fillStyle = "rgba(255,255,255,.28)"; for (let i = 0; i < 3; i++) g.fillRect(34 + i * 14, 0, 6, v * 60); P(L("tube", 0, 1, -0.4 + v * 3.3)); }); for (let i = 0; i < 3; i++) boite(g, 52 + i * 20, 6, 16, 11, 4, i <= k ? ["#7BE0B0", "#FFD84D", "#FF8A5C"][i] : "rgba(20,4,62,.6)"); } },
    };
    const N0 = [["glisser", "poser", "rayon", "cascade"], ["plancher", "reserve"], ["ruban", "combo"], ["froid"], ["verre", "puits"], ["lourd"], ["tourne"], ["nuit"], ["meche"], ["palier", "puits"]];
    const DE = [["meche"], ["froid", "tourne"], ["verre", "lourd"], ["verre", "nuit"], ["plancher"], ["lourd", "tourne"], ["nuit", "froid"], ["meche", "verre"], ["lourd", "ruban"], ["palier", "nuit"]];
    return n => { n = Math.max(0, Math.floor(n) || 0); return (n < N0.length ? N0[n] : DE[(n - N0.length) % DE.length]).map(k => K[k]); };
  })();

  /* ================= La partie ================= */
  const NOMS = ["", "Rayon parti", "Double palette !", "Triple quai !", "Camion plein !", "Convoi exceptionnel !", "Convoi exceptionnel !"], GRANDS = ["", CR, "#FFE04D", "#FF9A4B", "#FF7FC0", "#7FF0D0", "#7FF0D0"], fois = m => "× " + String(m).replace(".", ",");
  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), n = opt.niveau || 0, p = plan(n, { court: opt.court }), s = creer(p, opt.graine || tirage(n), opt.graine ? opt.graine : Math.floor(Math.random() * 3)), th = LIEUX[p.theme], S = Math.floor(Math.min(306 / p.C, 482 / p.R)), geo = geometrie(p.C, p.R, S, Math.round((W - p.C * S) / 2), 94), { X0, Y0 } = geo, X1 = X0 + p.C * S, Y1 = Y0 + p.R * S;
    const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches), tactile = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;
    const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.7, 1.2], PAD = { x: 262, y: 590, w: 92, h: 44 }, RES = { x: 6, y: 590, w: 92, h: 44 };
    let horl = 0, lance = false, clos = false, tFin = 0, minuterie = 0, dit = 0, vue = -1, secousse = 0, msg = "", msgC = Y, msgT = -9, decor = null, rDecor = 0, logoVu = false, compteEclats = 0, chariot = 180, bande = 0, pad = 0, res = 0, alerte = 0, multV = 1, multT = 9, camionT = 9, camionN = 0, heures = 0;
    const vols = [], bulles = [], mots = [], bouts = [], ondes = [], poudre = [], trainees = [], barres = []; let eclairs = [];
    cv.setAttribute("aria-label", "Le quai des caisses. " + p.titre + " : " + p.objectif + ". Flèches gauche et droite pour déplacer le lot, haut pour le tourner, bas pour l'accélérer, espace pour le poser, C pour le mettre en réserve."); cv.style.touchAction = "none";
    const cx = c => X0 + c * S, cy = r => Y0 + r * S;

    /* ----- décor peint une fois à la définition de l'écran : le lieu, adouci derrière l'armoire ----- */
    function peindre(r) {
      const c = toile(W * r, H * r), g = c.getContext("2d"); g.scale(r, r); g.fillStyle = th.sol[1]; g.fillRect(0, 0, W, H); th.mur(g); g.fillStyle = deg(g, 0, 480, 0, H, [th.sol[0], th.sol[1]]); g.fillRect(0, 500, W, H - 500); g.strokeStyle = "rgba(20,4,50,.2)"; g.lineWidth = 1.2; g.beginPath(); for (let i = -9; i < 10; i++) { g.moveTo(180 + i * 34, 500); g.lineTo(180 + i * 66, H); } g.stroke();
      g.fillStyle = "rgba(24,8,66,.34)"; g.fillRect(0, 0, W, H); g.save(); g.shadowColor = "rgba(8,0,30,.75)"; g.shadowBlur = 22 * r; g.shadowOffsetY = 6 * r; g.fillStyle = "#1A0A40"; g.fillRect(X0 - 8, Y0 - 6, p.C * S + 16, p.R * S + 16); g.restore();
      coffrage(g, geo, th); montants(g, geo, th, 1);
      /* haut : tapis des lots suivants */ g.fillStyle = deg(g, 0, 0, 0, 92, ["#34158E", "#22086A", "#1A0550"]); g.fillRect(0, 0, W, 88); boite(g, 190, 41, 164, 42, 10, "rgba(255,255,255,.1)"); boite(g, 192, 43, 56, 38, 8, "rgba(255,255,255,.14)"); g.fillStyle = deg(g, 0, 85, 0, 92, ["#FFF0A8", "#ECB23C", "#8C5A14"]); g.fillRect(0, 85, W, 6); g.fillStyle = "rgba(10,0,40,.35)"; g.fillRect(0, 91, W, 4);
      /* bas : réserve, jauge du combo, pose */ g.fillStyle = deg(g, 0, 584, 0, H, ["#2A0E78", "#1A0550"]); g.fillRect(0, 585, W, H - 585); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(0, 585, W, 1.2);
      return c;
    }

    /* ----- messages, éclats, évènements du cœur ----- */
    const annoncer = (t, c) => { msg = t; msgC = c || Y; msgT = horl; }, bulle = (x, y, t, c, k) => { bulles.push({ x, y, t: 0, m: t, c: c || Y, k: k || 15 }); if (bulles.length > 6) bulles.shift(); }, mot = (y, t, c, k, sous) => { for (const m of mots) m.t = Math.max(m.t, 0.75); mots.push({ y, t: 0, m: t, c, k, sous }); if (mots.length > 3) mots.shift(); };
    const gerbe = (x, y, k, v, C, haut0) => { if (calme) return; if (ALLEGE.cran) k = Math.ceil(k / 2); for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); bouts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * (haut0 || 0.5), t: 0, m: 0.6 + Math.random() * 0.6, r: Math.random() * 6, w: Math.random() * 16 - 8, l: 2 + Math.random() * 3.4, c: C[i % C.length] }); } if (bouts.length > 150) bouts.splice(0, bouts.length - 150); };
    const poussiere = (l, k) => { if (calme || ALLEGE.cran > 1) return; for (const [x, y] of l.cel) if (!l.cel.some(q => q[0] === x && q[1] === y + 1)) for (let i = 0; i < k; i++) poudre.push({ x: cx(l.x + x + Math.random()), y: cy(l.y + y + 1), vx: (Math.random() - 0.5) * 80, r: 2 + Math.random() * 3.5, t: 0, m: 0.3 + Math.random() * 0.2 }); if (poudre.length > 60) poudre.splice(0, poudre.length - 60); };
    const centre = l => [cx(l.x + larg(l.cel) / 2), cy(l.y - (l.dec || 0) + haut(l.cel) / 2)]; let tic = -9; const petit = q => { if (horl - tic > 0.07) { tic = horl; vib(q); } }, tremble = v => { if (!calme) secousse = Math.max(secousse, v); }, couler = v => { if (v !== multV) { multV = v; multT = 0; } };
    const JOUE = {
      glisse: () => petit("tic"), tourne: () => petit("tic"), prend: () => { bande = 1; }, refus: () => { res = -0.25; }, reserve: () => { res = 0.25; vib("tic"); },
      lache: e => { if (e.h > 1.5) { const C = {}; for (const [x, y] of e.l.cel) C[x] = Math.min(C[x] === undefined ? 99 : C[x], y); trainees.push({ t: 0, L: Object.entries(C).map(([x, y]) => [cx(e.l.x + +x), cy(e.de + y), cy(e.l.y + e.h + y)]) }); if (trainees.length > 3) trainees.shift(); } },
      pose: e => { poussiere(e.l, 2); vib("coup"); if (e.h > 5) tremble(0.05); if (e.g >= 40) bulle(centre(e.l)[0], centre(e.l)[1] - 14, "+" + e.g, "#FFF3B0", 12); }, tasse: e => { const [x, y] = centre(e.l); poussiere(e.l, 8); gerbe(x, y + S, 16, 170, ["#D9A25C", "#A98052", "#F2DFA8"]); mot(y, "Tassé !", Y, 26, "+" + e.g); vib("boum"); tremble(0.28); },
      casse: l => { const [x, y] = centre(l); gerbe(x, y, 20, 190, ["#BFFFF5", "#7FE6DA", "#FFFFFF", "#FFD24A"]); bulle(x, y, "Verre cassé", "#FFB08A", 15); vib("rate"); }, fond: l => { bulle(...centre(l), "Fondue", "#BFE3F5", 12); }, trou: () => {}, perdue: z => { const m = milieu(z); bulle(m[0], m[1], "Trop tard", "#FFB08A", 14); }, zone: () => {},
      commande: e => { const [x, y] = milieu(e.z); for (const i of e.z.cel) ondes.push({ x: cx(i % s.C), y: cy(Math.floor(i / s.C)), t: 0, c: "#FFE04D" }); gerbe(x, y, 20, 220, [Y, CR, "#5FF0C0"]); mot(y, "Commande servie !", "#FFE04D", 25, "+" + e.g); couler(e.mult); vib("bravo"); },
      rayon: e => {
        for (const [c, r, genre, forme] of e.cases) vols.push({ l: { forme: "bloc", ton: forme, genre, cel: POSES.boite[0], rot: 0 }, x: cx(c), y: cy(r), t: -(s.C - 1 - c) * 0.012, d: 0.5, k: e.n > 2 || e.k ? 1 : 0, a: (c * 7 + r * 13) % 10 / 10 }); if (vols.length > 90) vols.splice(0, vols.length - 90);
        for (const r of e.L) barres.push({ y: cy(r), t: 0, c: e.k ? "#7FF0D0" : GRANDS[e.n] }); const y = cy((e.L[0] + e.L[e.L.length - 1] + 1) / 2), fort = Math.min(4, e.n) + Math.min(3, e.k);
        gerbe(X1 - 20, y, 6 + 9 * fort, 150 + 45 * fort, [GRANDS[Math.min(5, e.n)], Y, CR, "#FF7FC0", "#5FF0C0"], 0.7); if (fort > 2) gerbe(X0 + 30, y, 8 * fort, 130 + 45 * fort, FETE, 0.8);
        const sous = "+" + e.g + (e.mult > 1 ? "  " + fois(e.mult) : ""); if (e.k) mot(y, "Cascade " + (e.k + 1) + " !", "#7FF0D0", 30 + 3 * Math.min(3, e.k), (e.n > 1 ? NOMS[e.n].replace(" !", "") + "  " : "") + sous); else mot(y, NOMS[Math.min(6, e.n)], GRANDS[Math.min(5, e.n)], [0, 21, 27, 32, 38, 40, 40][Math.min(6, e.n)], sous);
        if (e.froid) bulle(X0 + 60, y - 22, e.froid > 1 ? e.froid + " glacières à temps" : "Glacière à temps", "#A6E1FB", 13); if (e.verre) bulle(X1 - 60, y - 22, "Verre intact", "#9FF5E8", 13); if (e.n > 2 || e.k > 1) { camionT = 0; camionN = e.n; } couler(e.mult); vib(fort > 3 ? "boum" : e.n > 1 || e.k ? "bravo" : "ok"); tremble(0.05 * fort);
      },
      objectif: e => { annoncer("Objectif atteint : +" + e.g, "#7BE0B0"); heures = 1; vib("bravo"); gerbe(180, 120, 34, 260, FETE); }, net: e => { mot(Y1 - 120, "Armoire vide !", "#7BE0B0", 32, "+" + e.g); }, coupe: () => { couler(1); },
      deborde: v => { annoncer(v > 0 ? "Ça déborde ! Reste " + v + (v > 1 ? " casques" : " casque") : "Armoire débordée", "#FF9A80"); couler(1); vib("rate"); tremble(0.25); }, part: l => { const [x, y] = centre(l); vols.push({ l, x: x - larg(l.cel) * S / 2, y: y - haut(l.cel) * S / 2, t: 0, d: 0.7, b: x > 180 ? 1 : -1, a: Math.random() }); },
      palier: v => { annoncer("Palier " + v + " : ça accélère", "#FFB45A"); vib("tic"); }, annonce: () => annoncer("Le plancher va monter", "#FFB45A"), monte: () => { vib("coup"); tremble(0.08); }, tapis: () => petit("tic"),
    };
    const milieu = z => { let x = 0, y = 0; for (const i of z.cel) { x += i % s.C + 0.5; y += Math.floor(i / s.C) + 0.5; } return [cx(x / z.cel.size), cy(y / z.cel.size)]; };
    // Noms que la table des sons connaît déjà, quand leur sens reste ; les nouveaux partent sous leur propre nom, sans effet tant que la table ne les connaît pas.
    const SONS = { rayon: e => e.n > 2 || e.k ? "nette" : "livre", commande: () => "prime", objectif: () => "bonus", monte: () => "tapis", reserve: () => "echange", refus: () => "bute" }, sonner = e => { const P = window.PharmacoArcadeSon; if (!P) return; const o = { combo: s.combo, force: e.k === "rayon" ? Math.min(1, e.v.n / 4) : undefined, rang: e.k === "rayon" ? e.v.k : undefined }; P.evt(SONS[e.k] ? SONS[e.k](e.v) : e.k, o); if (e.k === "rayon") P.evt(e.v.k ? "cascade" : "rayon" + Math.min(4, e.v.n), o); else if (SONS[e.k]) P.evt("q" + e.k, o); };

    /* ----- ce qui bouge ----- */
    const q0 = () => Math.min(2.6, rDecor);
    function contenu() {
      const o = p.tourne && s.tourneT > 0 && !calme ? -(s.tourneT / 0.4) * S : 0, oy = s.montee > 0 && !calme ? s.montee / 0.3 * S : 0, T = p.tourne ? [0, -s.C, s.C] : [0], q = q0(), part = s.phase === "depart" && s.dep ? new Set(s.dep.L) : null;
      ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, s.C * S, s.R * S); ctx.clip();
      /* le multiplicateur, en grand sur le fond */ if (multV > 1) { const u = Math.min(1, multT / 0.35), z = 92 * (calme ? 1 : 1 + 0.5 * (1 - u) * (1 - u)); ctx.globalAlpha = 0.2 + 0.35 * Math.max(0, 1 - multT / 0.8); texte(ctx, fois(multV), geo.vx, Y0 + 118, z, multV >= 4 ? "#FF9FD6" : multV >= 2.5 ? "#FFD27A" : "#FFFFFF"); ctx.globalAlpha = 1; }
      const Z = s.zones.map(z => ({ z, L: [...z.cel].filter(i => !z.servi.has(i)).map(i => [i % s.C, Math.floor(i / s.C)]), T: [...z.cel].map(i => [i % s.C, Math.floor(i / s.C)]), a: Math.min(1, (s.t - z.ne) * 3) })); ctx.save(); ctx.translate(o, oy); Z.forEach((e, i) => lumiere(ctx, geo, e.L, COM[i % 2], e.a, () => true)); ctx.restore();
      if (part) { ctx.beginPath(); for (let r = -4; r < s.R; r++) if (!part.has(r)) ctx.rect(X0, cy(r), s.C * S, S); ctx.clip(); }
      const V = []; for (const l of s.lots) for (const k of T) { const x = cx(l.x + k) + o; if (x < X1 && x + larg(l.cel) * S > X0) V.push([l, x, cy(l.y - l.dec) + oy]); }
      if (ALLEGE.cran < 2) { ctx.fillStyle = "rgba(10,0,40,.2)"; for (const [l, x, y] of V) for (const [i, j] of l.cel) { const [a, b] = fuite(geo, x + i * S, y + j * S); ctx.fillRect(a + 5, b + 7, S * PRO, S * PRO); } }
      for (const [l, x, y] of V) cotes(ctx, geo, l, x, y);
      for (const [l, x, y] of V) { const c = image(l, S, q), k = calme || !l.choc ? 0 : Math.sin(l.choc * 3.14) * 0.07; if (k) ctx.drawImage(c, x - 3 - c.w * k / 2, y - 3 + c.h * k, c.w * (1 + k), c.h * (1 - k)); else ctx.drawImage(c, x - 3, y - 3, c.w, c.h); if (l.genre === "froid" && l.fonte < RG.fonte) fonte(l, x, y); }
      ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, s.C * S, s.R * S); ctx.clip();
      for (const b of barres) { const u = Math.min(1, b.t / 0.16), a = 1 - b.t / 0.42; ctx.fillStyle = deg(ctx, X0, 0, X1, 0, [voile(b.c, 0.15 * a), voile(b.c, 0.75 * a), "rgba(255,255,255," + 0.8 * a + ")"]); ctx.fillRect(X0, b.y + S * 0.5 * (b.t / 0.42) * 0.7, s.C * S * u, S * (1 - 0.7 * b.t / 0.42)); }
      if (p.tourne) { ctx.fillStyle = deg(ctx, X0, 0, X1, 0, ["rgba(6,0,24,.5)", "rgba(6,0,24,.05)", "rgba(255,255,255,.05)", "rgba(6,0,24,.05)", "rgba(6,0,24,.5)"]); ctx.fillRect(X0, Y0, s.C * S, s.R * S); }
      if (alerte > 0.02) { ctx.fillStyle = deg(ctx, 0, Y0, 0, Y0 + S * 3.4, ["rgba(255,96,60," + 0.42 * alerte + ")", "rgba(255,96,60,0)"]); ctx.fillRect(X0, Y0, s.C * S, S * 3.4); }
      ctx.save(); ctx.translate(o, oy); if (!p.nuit) rubans(Z, 1); ctx.restore(); ctx.restore(); return { Z, o, oy };
    }
    const fonte = (l, x, y) => { const u = l.fonte / RG.fonte, q = l.cel[Math.floor(l.cel.length / 2)], X = x + (q[0] + 0.5) * S, Z = y + (q[1] + 0.5) * S; ctx.strokeStyle = u < 0.3 ? "#FF8A4B" : "#FFFFFF"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Z, S * 0.39, -1.571, -1.571 + 6.283 * u); ctx.stroke(); };
    function rubans(Z, a) { Z.forEach((e, i) => { ruban(ctx, geo, e.T, COM[i % 2], e.a * a, calme ? 0 : horl * 16, 1); const h0 = Math.min(...e.T.map(c => c[1])), L = e.T.filter(c => c[1] === h0), x = cx((L[0][0] + L[L.length - 1][0] + 1) / 2), y = Math.max(Y0 + 11, cy(h0)), d = e.z.delai, w = d ? 48 : 30; boite(ctx, x - w / 2, y - 9, w, 18, 9, "rgba(20,4,62,.95)"); ctx.strokeStyle = COM[i % 2]; ctx.lineWidth = 1.6; ctx.stroke(); if (d) { const u = bornes(1 - (s.t - e.z.ne) / d, 0, 1); ctx.lineWidth = 3.4; ctx.strokeStyle = u < 0.35 ? "#FF8A5C" : "#7BE0B0"; ctx.beginPath(); ctx.arc(x - 12, y, 5.2, -1.571, -1.571 + 6.283 * u); ctx.stroke(); } texte(ctx, e.L.length, d ? x + 9 : x, y + 0.8, 12.5, CR); }); }
    function porte(etat) {
      const l = s.main; if (l) chariot = cx(l.vx + larg(l.cel) / 2);
      ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, s.C * S, s.R * S); ctx.clip();
      for (const e of trainees) { const a = 0.5 * (1 - e.t / 0.22); for (const [x, y0, y1] of e.L) { ctx.fillStyle = deg(ctx, 0, y0, 0, y1, ["rgba(255,255,255,0)", "rgba(255,255,255," + a + ")"]); ctx.fillRect(x + 3, y0, S - 6, y1 - y0); } }
      if (l && !clos) {
        const y = tombe(s, l.cel, l.x, l.y), Q = coins(bordsDe(l.cel), S, 2.4).map(V => V.map(q => [q[0] + cx(l.x), q[1] + cy(y)])), brise = p.verre && l.cel.some(([a, b]) => { const r = y + b + 1, k = r < s.R && r >= 0 && s.par.get(s.g[r * s.C + l.x + a]); return k && k.genre === "verre"; });
        if (y - l.y > 0.4) { tracer(ctx, Q, S * 0.14); ctx.fillStyle = brise ? "rgba(255,120,80,.38)" : voile(ton(l), 0.34); ctx.fill(); ctx.strokeStyle = "rgba(20,4,60,.55)"; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = brise ? "#FF9A7C" : "rgba(255,255,255,.96)"; ctx.lineWidth = 2; ctx.stroke(); if (brise) croix(ctx, cx(l.x + larg(l.cel) / 2), cy(y + haut(l.cel) / 2), S * 0.2, CR, 4); }
        const X = cx(l.vx), Yl = cy(l.y); cotes(ctx, geo, l, X, Yl); face(ctx, geo, l, X, Yl, q0()); if (l.contact > 0.04) { ctx.save(); ctx.translate(X, Yl); tracer(ctx, coins(bordsDe(l.cel), S, 1), S * 0.15); ctx.strokeStyle = "rgba(255,255,255," + Math.min(0.9, l.contact * 2.4) + ")"; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore(); }
      }
      ctx.restore();
      /* le chariot, discret, sur son rail */ boite(ctx, chariot - 17, 80, 34, 13, 5, deg(ctx, 0, 80, 0, 93, ["#8E6BF0", "#4522A8"])); ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = "#FFE04D"; for (const d of [-9, 0, 9]) { ctx.beginPath(); ctx.arc(chariot + d, 86.5, 2, 0, 6.3); ctx.fill(); }
    }
    const nuitT = p.nuit ? toile(W / 3, H / 3) : null;
    function obscurite(etat) {
      const g = nuitT.getContext("2d"), l = s.main; g.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = clos ? "rgba(3,3,24,.25)" : "rgba(3,3,24,.8)"; g.fillRect(X0 - 40, Y0, W, Y1 - Y0); g.globalCompositeOperation = "destination-out"; const trou = (x, y, r, a) => { g.fillStyle = rond(g, x, y, r, ["rgba(0,0,0," + a + ")", "rgba(0,0,0," + a * 0.7 + ")", "rgba(0,0,0,0)"]); g.fillRect(x - r, y - r, 2 * r, 2 * r); };
      if (l) { const x = cx(l.vx + larg(l.cel) / 2), y = cy(l.y + haut(l.cel) / 2), b = cy(tombe(s, l.cel, l.x, l.y) + haut(l.cel) / 2), w = larg(l.cel) * S * 0.5; trou(x, y, 96, 1); g.fillStyle = deg(g, 0, y, 0, b + 50, ["rgba(0,0,0,.6)", "rgba(0,0,0,.6)", "rgba(0,0,0,0)"]); poly(g, [[x - w, y], [x + w, y], [x + w + 30, b + 50], [x - w - 30, b + 50]]); g.fill(); trou(x, b, 100, 1); } for (const b of barres) trou(geo.vx, b.y + S / 2, 170, 1 - b.t / 0.42);
      ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, s.C * S, s.R * S); ctx.clip(); ctx.drawImage(nuitT, 0, 0, W, H); ctx.translate(etat.o, etat.oy); rubans(etat.Z, 0.95); ctx.restore();
    }
    // Le plancher : la palette qui attend sous l'armoire, avec sa case vide, et le temps qu'il lui reste.
    function plancher() {
      if (!p.monte) return; const u = 1 - bornes(s.monteT / p.monte, 0, 1), pres = s.monteT < RG.annonce, h = 10, c = pres ? "#FFB45A" : "#C9BCD8"; for (let i = 0; i < s.C; i++) { if (i === s.puits) continue; boite(ctx, cx(i) + 1, Y1 + 1.5, S - 2, h - 1.5, 2, c); }
      const x = X0 - 9 - 13, y0 = Y0 + 40, H0 = Y1 - Y0 - 60; if (x < 4) return; boite(ctx, x, y0, 8, H0, 4, "rgba(20,4,62,.7)"); boite(ctx, x + 1.5, y0 + H0 - Math.max(5, H0 * u), 5, Math.max(5, H0 * u), 2.5, pres ? "#FFB45A" : "#9FD0FF"); ctx.fillStyle = pres ? "#FFB45A" : "#9FD0FF"; poly(ctx, [[x + 4, y0 - 16], [x + 12, y0 - 5], [x - 4, y0 - 5]]); ctx.fill(); if (pres) { boite(ctx, x - 7, Y1 - 14, 22, 20, 6, "rgba(20,4,62,.95)"); texte(ctx, Math.max(1, Math.ceil(s.monteT)), x + 4, Y1 - 3.5, 14, "#FFB45A"); }
    }
    function tour() { if (!p.tourne) return; const u = 1 - bornes(s.tours / p.tourne, 0, 1), x = X1 + 9 + 9, y = Y0 + 60; if (x > 354) return; ctx.strokeStyle = "rgba(20,4,62,.7)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.3); ctx.stroke(); ctx.strokeStyle = "#7FF0D8"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x, y, 8, -1.571, -1.571 + 6.283 * u); ctx.stroke(); }
    const mini = (l, x, y, L, h, a) => { const w = larg(l.cel), k = haut(l.cel), z = Math.min(14, L / w, h / k), c = image(l, 30, 2); ctx.globalAlpha = a; ctx.drawImage(c, x - c.w * z / 60, y - c.h * z / 60, c.w * z / 30, c.h * z / 30); ctx.globalAlpha = 1; };
    function quai() {
      const d = calme ? 0 : bande * bande * 50; ctx.save(); ctx.beginPath(); ctx.rect(190, 41, 164, 42); ctx.clip(); s.file.forEach((l, i) => mini(l, 220 + i * 47 + (i ? 7 : 0) + d, 62, i ? 40 : 48, i ? 30 : 35, i ? 0.85 : 1)); ctx.restore();
      if (horl - msgT < 1.9 && !clos) { ctx.globalAlpha = Math.min(1, (1.9 - horl + msgT) * 4); boite(ctx, 6, 43, 178, 38, 10, "rgba(12,2,44,.9)"); ctx.strokeStyle = msgC; ctx.lineWidth = 1.6; ctx.stroke(); lignes(msg, 95, 62, msgC); ctx.globalAlpha = 1; }
      else { texte(ctx, "PALIER", 12, 55, 10, "#CFC0F5", "left"); for (let i = 0; i < p.pal; i++) { boite(ctx, 12 + i * 17, 64, 13, 10, 3, i <= s.palier ? ["#7BE0B0", "#C8E86B", "#FFD84D", "#FFB45A", "#FF8A5C", "#FF6F9C"][Math.round(i * 5 / Math.max(1, p.pal - 1))] : "rgba(255,255,255,.16)"); } texte(ctx, "À SUIVRE", 183, 55, 10, "#CFC0F5", "right"); }
      /* la réserve */ const u = res, e = u > 0 ? 2 : 0; boite(ctx, RES.x, RES.y + e, RES.w, RES.h, 12, s.change ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.17)"); ctx.strokeStyle = u < 0 ? "#FF8A5C" : s.change ? "rgba(255,255,255,.3)" : "#B9A6F0"; ctx.lineWidth = 1.8; ctx.stroke(); if (s.reserve) mini(s.reserve, RES.x + 46, RES.y + 27 + e, 62, 30, s.change ? 0.45 : 1); texte(ctx, "RÉSERVE", RES.x + 46, s.reserve ? RES.y + 6 + e : RES.y + 23, s.reserve ? 8.5 : 11, "#E4DAFF");
      /* la jauge du combo : ce qu'il reste de lots pour le garder */ const x = 104, w = 152; boite(ctx, x, RES.y, w, RES.h, 12, "rgba(12,2,44,.75)"); const on = s.combo > 0, c = s.mult >= 4 ? "#FF8FCB" : s.mult >= 2.5 ? "#FFC25A" : "#7BE0B0"; texte(ctx, on ? fois(s.mult) : "× 1", x + 32, RES.y + 23, on ? 24 : 20, on ? c : "rgba(255,255,255,.4)"); texte(ctx, on ? "COMBO " + s.combo : "COMBO", x + 64, RES.y + 12.5, 11, on ? CR : "rgba(255,255,255,.5)", "left"); for (let i = 0; i < p.tol; i++) { const l = 80 / p.tol; boite(ctx, x + 64 + i * l, RES.y + 22, l - 4, 12, 4, i < s.elan && on ? c : "rgba(255,255,255,.15)"); }
      /* poser */ const z = pad > 0 ? 3 : 0; boite(ctx, PAD.x, PAD.y + 4, PAD.w, PAD.h - 2, 13, "#8E3A12"); boite(ctx, PAD.x, PAD.y + z, PAD.w, PAD.h - 5, 13, deg(ctx, 0, PAD.y, 0, PAD.y + PAD.h, ["#FFB070", "#EC7739", "#CC5A20"])); ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = CR; const X = PAD.x + 20, Yp = PAD.y + z + 9; poly(ctx, [[X - 4, Yp], [X + 4, Yp], [X + 4, Yp + 9], [X + 10, Yp + 9], [X, Yp + 20], [X - 10, Yp + 9], [X - 4, Yp + 9]]); ctx.fill(); texte(ctx, "POSER", PAD.x + 60, PAD.y + z + 20, 13.5, CR);
    }
    function lignes(t, x, y, c) { ctx.font = "800 13.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; if (ctx.measureText(t).width < 166) return texte(ctx, t, x, y + 0.5, 13.5, c); const M = t.split(" "); let a = "", i = 0; for (; i < M.length; i++) { if (ctx.measureText(a + " " + M[i]).width > 160) break; a += (a ? " " : "") + M[i]; } texte(ctx, a, x, y - 7.5, 13.5, c); texte(ctx, M.slice(i).join(" "), x, y + 8.5, 13.5, c); }
    function bandeau() {
      for (const [x, w] of [[5, 58], [67, 200], [271, 84]]) boite(ctx, x, 4, w, 32, 9, "rgba(255,255,255,.11)");
      const sec = Math.max(0, Math.ceil(s.reste)), al = sec <= 10 && !clos; ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(19, 20, 8, 0, 6.3); ctx.stroke(); ctx.strokeStyle = al ? O : Y; ctx.beginPath(); ctx.arc(19, 20, 8, -1.57, -1.57 + 6.283 * bornes(s.reste / p.temps, 0, 1)); ctx.stroke(); texte(ctx, sec, 45, 21, 18, al ? "#FF9A70" : CR);
      const f = Math.min(p.but, s.fait); texte(ctx, s.obj ? "HEURES SUP : MARQUEZ !" : "RAYONS PARTIS", 74, 13, 10, s.obj ? "#7BE0B0" : "#CFC0F5", "left"); texte(ctx, s.obj ? s.fait : f + " / " + p.but, 260, 13, 13, Y, "right"); const l = 186 / p.but; for (let i = 0; i < p.but; i++) boite(ctx, 74 + i * l, 22, l - 2, 9, 3.5, i < f ? "#5FD3A0" : "rgba(10,2,40,.7)");
      for (let i = 0; i < p.vies; i++) { const x = 313 + (i - (p.vies - 1) / 2) * 24, on = i < s.vies; ctx.fillStyle = on ? "#FFC93C" : "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(x, 23, 8, 3.14, 6.3); ctx.lineTo(x + 11, 25.5); ctx.lineTo(x - 11, 25.5); ctx.fill(); if (on) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x - 1.4, 15, 2.8, 8); } }
    }
    function conseil() { if (lance || clos) return; const y = Y0 + S * 3.4; boite(ctx, 26, y, 308, 58, 16, "rgba(20,4,62,.93)"); ctx.strokeStyle = "rgba(236,213,103,.8)"; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, n && p.nouveau ? p.nouveau.length > 46 ? p.titre : p.nouveau : "Un rayon plein part au camion", 180, y + 19, 13, CR); texte(ctx, tactile ? "Glissez, touchez pour tourner, tirez pour poser" : "Souris ou flèches, clic pour tourner, espace pour poser", 180, y + 40, tactile ? 12.5 : 11, Y); }
    // Le camion qui passe devant l'armoire aux grands départs.
    function passage() { if (camionT > 1.5) return; const u = camionT / 1.5, x = calme ? 214 : -120 + 520 * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)); ctx.save(); if (calme) ctx.globalAlpha = Math.min(1, (1 - u) * 3); camion(ctx, x, 584, 1.05, camionN > 3 ? "#FF7FC0" : "#FFFBF2"); ctx.restore(); }

    let pleine = 0, posee = -1;
    function dessiner() {
      if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * DEFINITION[ALLEGE.cran])); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = th.sol[1]; ctx.fillRect(0, 0, W, H); return; } if (logoOk() !== logoVu) { logoVu = logoOk(); rDecor = 0; } if (r !== rDecor) { rDecor = r; decor = peindre(r); avant = 0; }
      ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 60) * secousse * 12, Math.cos(horl * 53) * secousse * 10); ctx.drawImage(decor, 0, 0, W, H);
      const etat = contenu(); if (p.nuit) obscurite(etat); porte(etat); plancher(); tour();
      for (const o of ondes) { ctx.fillStyle = voile(o.c, 0.5 * (1 - o.t / 0.5)); ctx.fillRect(o.x, o.y, S, S); }
      for (const e of poudre) { ctx.globalAlpha = 0.45 * (1 - e.t / e.m); ctx.fillStyle = "#FFF3DE"; ctx.beginPath(); ctx.arc(e.x, e.y - e.t * 18, e.r * (1 + e.t * 3), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      quai(); passage();
      for (const v of vols) { if (v.t < 0) { const c = image(v.l, S, q0()); ctx.drawImage(c, v.x - 3, v.y - 3, c.w, c.h); continue; } const u = v.t / v.d, c = image(v.l, S, q0()); let x = v.x, y = v.y, k = 1, a = 0; if (!calme) { if (v.b) { x += v.b * 170 * u; y += -60 * u + 260 * u * u; a = v.b * u * (1 + v.a); } else { x += 420 * u * u; y += v.k ? (v.a - 0.6) * 150 * u + 130 * u * u : 26 * u * u; k = 1 - 0.25 * u; a = (v.a - 0.4) * u * (v.k ? 2.4 : 0.8); } } ctx.save(); ctx.globalAlpha = bornes((1 - u) * 2.2, 0, 1); ctx.translate(x + c.w / 2 - 3, y + c.h / 2 - 3); if (a) ctx.rotate(a); ctx.scale(k, k); ctx.drawImage(c, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); }
      for (const e of bouts) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.t / e.m); ctx.translate(e.x, e.y); ctx.rotate(e.r); ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(e.r * 1.7))); ctx.fillStyle = e.c; ctx.fillRect(-e.l, -e.l * 0.6, e.l * 2, e.l * 1.2); ctx.restore(); }
      const ecrire = (t, x, y, k, c, e) => { ctx.font = "800 " + k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = e; ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); };
      mots.forEach((b, i) => { const u = b.t / 1.15, z = calme ? 1 : b.t < 0.12 ? 0.5 + 5 * b.t : b.t < 0.22 ? 1.1 - (b.t - 0.12) : 1; let y = bornes(b.y, Y0 + 70, Y1 - 46) - (calme ? 0 : 26 * u); for (const m of mots.slice(i + 1)) if (Math.abs(m.y - b.y) < 60) y -= 52; ctx.save(); ctx.globalAlpha = u > 0.72 ? Math.max(0, (1 - u) / 0.28) : 1; ctx.translate(180, Math.max(Y0 + 24, y)); ctx.font = "800 " + b.k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const ajuste = Math.min(1, 326 / ctx.measureText(b.m).width); ctx.scale(z * ajuste, z * ajuste); ecrire(b.m, 0, 0, b.k, b.c, 7); if (b.sous) ecrire(b.sous, 0, b.k * 0.5 + 13, 17, CR, 5); ctx.restore(); });
      for (const b of bulles) { const u = b.t / 1.15; ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; ctx.font = "800 " + b.k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const m = ctx.measureText(b.m).width / 2 + 8; ecrire(b.m, bornes(b.x, m, W - m), Math.max(Y0 + 14, b.y - (calme ? 0 : u * 30)), b.k, b.c, 5); } ctx.globalAlpha = 1;
      conseil(); if (clos) { ctx.globalAlpha = calme ? 1 : Math.min(1, tFin / 0.25); boite(ctx, 40, 276, 280, 86, 20, "rgba(18,3,58,.95)"); const c = s.reussi ? "#7BE0B0" : O; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, s.reussi ? "Le camion est plein !" : s.panne.charAt(0).toUpperCase() + s.panne.slice(1), 180, 304, 21, c); texte(ctx, s.reussi ? s.st.rayons + " rayons partis, combo " + s.st.combo : "Il manquait " + (p.but - s.fait) + (p.but - s.fait > 1 ? " rayons" : " rayon"), 180, 335, 14, CR); ctx.globalAlpha = 1; }
      ctx.restore(); bandeau();
    }

    /* ----- commandes : doigt (glisser, toucher, tirer), souris (suivre, cliquer), clavier ----- */
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }, geste = () => { if (!lance && decor) lance = true; };
    let doigt = null, souris = null; const touches = new Map(), dans = (b, x, y) => x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 5, larguer = () => { pad = 0.16; geste(); lacher(s); }, ranger1 = () => { geste(); garderLot(s); };
    const colDe = x => { const l = s.main; return l ? (x - X0) / S - larg(l.cel) / 2 : 0; }, ancrer = (d, x, y) => { d.l = s.main; d.x0 = x; d.y0 = d.ya = y; d.c = s.cx; };
    const bas = e => { if (e.button) return; e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} if (clos) return; const [x, y] = pos(e); if (dans(PAD, x, y)) return larguer(); if (dans(RES, x, y)) return ranger1(); if (doigt) return; doigt = { id: e.pointerId, x, y, t: e.timeStamp, bouge: false, pose: false, souris: e.pointerType === "mouse", P: [[e.timeStamp, y]] }; ancrer(doigt, x, y); };
    const bouge = e => {
      const [x, y] = pos(e); if (clos) return; if (e.pointerType === "mouse" && !(doigt && doigt.bouge) && y < 584) { souris = x; if (s.main) { geste(); viser(s, colDe(x)); } }
      const d = doigt; if (!d || d.id !== e.pointerId || d.pose) return; if (d.l !== s.main) ancrer(d, x, y); if (Math.hypot(x - d.x, y - d.y) > 10) d.bouge = true; d.P.push([e.timeStamp, y]); while (d.P.length > 2 && e.timeStamp - d.P[0][0] > 90) d.P.shift(); const dx = x - d.x0, dy = y - d.y0;
      if (dy < -44 && -dy > 1.5 * Math.abs(dx)) { d.pose = true; ranger1(); return; }
      // Un trait vif vers le bas pose tout de suite ; tiré lentement, le lot suit le doigt, puis se pose si l'on insiste.
      if (dy > 26 && dy > 1.4 * Math.abs(dx)) { const v = (y - d.P[0][1]) / Math.max(8, e.timeStamp - d.P[0][0]); if (v > 0.38) { d.pose = true; larguer(); return; } while (y - d.ya > S * 0.85 && s.main === d.l && d.l) { d.ya += S * 0.72; geste(); if (!baisser(s)) { d.pose = true; pad = 0.16; return; } } return; }
      if (!d.souris && Math.abs(dx) > 7) { geste(); const v = d.c + dx / (S * 0.86); if (s.main) { const m = s.C - larg(s.main.cel), c0 = s.cx; viser(s, v); if (v < -0.5 || v > m + 0.5) { d.x0 = x; d.c = bornes(v, 0, m); } if (s.cx !== c0) d.y0 = d.ya = y; } }
    };
    const leve = e => { const d = doigt; if (!d || d.id !== e.pointerId) return; doigt = null; if (!d.bouge && !d.pose && e.timeStamp - d.t < 420 && !clos) { geste(); pivoter(s, 1); } }, perdu = e => { if (doigt && doigt.id === e.pointerId) doigt = null; };
    const SENS = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
    const appui = e => { if (clos) return; if (e.code in SENS) { e.preventDefault(); souris = null; if (!touches.has(e.code)) { touches.set(e.code, 0.17); geste(); if (s.main) viser(s, s.cx + SENS[e.code]); } } else if (/^(ArrowUp|KeyW|KeyR)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) { geste(); pivoter(s, 1); } } else if (/^(ArrowDown|KeyS)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) { geste(); s.vite = true; } } else if (/^(Space|Enter)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) larguer(); } else if (/^(KeyC|ShiftLeft|ShiftRight)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) ranger1(); } }, relache = e => { touches.delete(e.code); if (/^(ArrowDown|KeyS)$/.test(e.code)) s.vite = false; }, oubli = () => { touches.clear(); doigt = null; s.vite = false; };
    cv.addEventListener("pointerdown", bas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", perdu); window.addEventListener("keydown", appui); window.addEventListener("keyup", relache); window.addEventListener("blur", oubli);
    const retirer = () => { window.removeEventListener("keydown", appui); window.removeEventListener("keyup", relache); window.removeEventListener("blur", oubli); };

    function finir() {
      clos = true; oubli(); vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = [], pl = (k, a, b) => k + " " + (k > 1 ? b : a);
      if (!s.reussi) d.push(s.panne, "objectif à " + Math.floor(100 * avance(s)) + " %"); d.push(pl(st.rayons, "rayon parti", "rayons partis")); if (st.combo > 1) d.push("combo de " + st.combo); if (st.cascades) d.push(pl(st.cascades, "cascade", "cascades")); if (st.quadruples) d.push(pl(st.quadruples, "camion plein", "camions pleins")); if (st.commandes) d.push(pl(st.commandes, "commande servie", "commandes servies"));
      const t = d.join(", "); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, 1500);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins ; rendu si l'image n'y gagne rien (téléphone bridé à 30).
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul; imgs = cumul = 0; if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const vieillir = (L, dt, m) => { for (const e of L) e.t += dt; for (let i = L.length - 1; i >= 0; i--) if (L[i].t > (m || L[i].d || L[i].m)) L.splice(i, 1); };
    const annonceScore = () => { const v = score(s), e = clos ? v : Math.floor(enVue(s) / 10) * 10; if (v === dit && e === vue) return; dit = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (x) {} };
    const arret = boucle(borne => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : borne, dt = d > 0.5 ? borne : d; avant = ici; cadence(d); horl += dt; secousse -= dt; pad -= dt; res = Math.sign(res) * Math.max(0, Math.abs(res) - dt); bande = Math.max(0, bande - dt * 6); multT += dt; camionT += dt;
      if (!lance && horl > 9) lance = true; for (const [k, v] of touches) { let r = v - dt; if (r <= 0) { if (s.main) viser(s, s.cx + SENS[k]); r = 0.045; } touches.set(k, r); }
      if (decor && (lance || clos)) pas(s, dt); if (!clos && decor) { for (const e of s.evts) { if (e.k === "prend" && souris !== null) viser(s, colDe(souris)); if (JOUE[e.k]) JOUE[e.k](e.v); sonner(e); } s.evts.length = 0; if (!s.combo) couler(1); if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ serie: s.combo, chrono: s.fini || !(s.reste > 0) ? 99 : s.reste, vitesse: s.v }); annonceScore(); if (s.fini) { finir(); annonceScore(); } } if (clos) { tFin += dt; s.evts.length = 0; }
      let hm = 0; for (let c = 0; c < s.C; c++) hm = Math.max(hm, s.R - surface(s, c)); alerte += ((hm >= s.R - 3 ? 1 : hm >= s.R - 4 ? 0.5 : 0) - alerte) * Math.min(1, dt * 4);
      for (const e of bouts) { e.vy += 560 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.r += e.w * dt; } for (const e of poudre) e.x += e.vx * dt; vieillir(bouts, dt); vieillir(poudre, dt); vieillir(bulles, dt, 1.15); vieillir(mots, dt, 1.15); vieillir(ondes, dt, 0.5); vieillir(barres, dt, 0.42); vieillir(trainees, dt, 0.22); vieillir(vols, dt);
      dessiner();
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.allege = ALLEGE; stop.geo = geo; Object.defineProperty(stop, "eclats", { get: () => compteEclats }); Object.defineProperty(stop, "lance", { get: () => lance, set: v => { lance = v; } });   // pour le banc d'essai seulement
    return stop;
  }

  PharmacoArcadeNiveaux.caisses = {
    stats: [{ cle: "rayons", nom: "Rayons partis" }, { cle: "cascades", nom: "Cascades" }, { cle: "combo", nom: "Plus gros combo", max: 1 }, { cle: "quadruples", nom: "Camions pleins" }, { cle: "commandes", nom: "Commandes servies" }, { cle: "lots", nom: "Lots posés" }],
    niveau: (n, o) => { const p = plan(n, o), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer, _coeur: coeur,
  };
})();
