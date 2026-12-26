/* Le curling des mortiers, jeu de la salle d'arcade : viser, doser, donner l'effet, balayer. Contrat : outils/arcade/CONTRAT.md.
   Cœur du jeu (glace, pierres, bouts, adversaires, points) séparé du dessin : outils/arcade/curling-etalon.js le charge sous Node.
   Règles du curling, simplifiées : une pierre compte si elle touche la maison et si aucune pierre adverse n'est plus près du centre ;
   qui marque un bout laisse la dernière pierre à l'autre au bout suivant ; un bout nul la garde. */
(() => {
  /* ================= Le cœur ================= */
  // Repère en mètres : x vers la droite, y vers la maison (0 au lâcher), z vers le haut. Piste raccourcie et pierres un peu grosses : lisibles au téléphone.
  // T : centre de la maison ; R : son rayon ; RS : une pierre ; LX : demi-largeur ; HOG : ligne à franchir ; FIN : au-delà, la pierre est sortie.
  const PAS = 1 / 120, T = 16, R = 1.8, RS = .23, LX = 2.35, HOG = 10, FIN = T + R + RS, A0 = 2.05, C0 = .216, TEMPS = 14, TEMPS1 = 20;   // TEMPS : secondes pour lancer ; TEMPS1 : avant le tout premier geste
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const alea = g => { let a = g >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  // La jauge : jusqu'à .72, la distance croît régulièrement (garde, maison, trop long) ; au-delà, la pierre part pour sortir les autres.
  const V1 = Math.sqrt(2 * A0 * 19.5), V2 = 13.15;
  const vDe = u => u < .72 ? Math.sqrt(2 * A0 * (9 + 10.5 * u / .72)) : mel(V1, V2, (u - .72) / .28);
  const uDe = v => { const d = v * v / (2 * A0); return d < 19.5 ? .72 * (d - 9) / 10.5 : .72 + .28 * (v - V1) / (V2 - V1); };
  // Les anneaux de la maison, du centre au bord : rayon, points des épreuves en solitaire.
  const ANNEAUX = [[.34, 5], [.78, 3], [1.28, 2], [R + RS, 1]];
  const dc = q => Math.hypot(q.x, q.y - T), dedans = q => !q.hors && dc(q) < R + RS, anneau = q => { if (q.hors) return 0; const d = dc(q), a = ANNEAUX.find(a => d < a[0]); return a ? a[1] : 0; };

  /* ----- Les adversaires ----- */
  // dx, dd : écart de visée et de longueur, en mètres ; frappe, garde : goût pour la sortie et pour les gardes.
  const ADV = {
    compresse: { nom: "Placide Compresse", mot: "Tout en douceur", c: "#EC7739", frappe: 0, garde: 0 },
    pique: { nom: "Pique Perforette", mot: "Elle sort tout", c: "#D8402B", frappe: .5, garde: -.3 },
    bouchon: { nom: "Sir Bouchon", mot: "Il se cache derrière ses gardes", c: "#3E9B76", frappe: -.1, garde: .5 },
    veilleuse: { nom: "Nora Veilleuse", mot: "Elle voit clair la nuit", c: "#E0A32E", frappe: .1, garde: .2 },
    duo: { nom: "Bille et Gélule", mot: "Toujours par deux", c: "#D65C93", frappe: .1, garde: 0 },
    lyo: { nom: "Commandant Lyo", mot: "Sec et précis", c: "#2D8FB8", frappe: .2, garde: .2 },
    etalon: { nom: "Dame Étalon", mot: "La mesure juste", c: "#C99A2E", frappe: .1, garde: .1 },
  };

  /* ----- Les niveaux ----- */
  // genre : "cible" (en solitaire, points d'anneau), "garde" (contourner), "sortie" (vider la maison), "match".
  // mu : frottement ; jauge : montées par seconde ; fant : repère d'arrivée affiché ; dx, dd : écarts de l'adversaire.
  const NIVEAUX = [
    { titre: "L'école de glisse", objectif: but => "Marquer " + but + " points en 5 pierres", lieu: "ecole", genre: "cible", pierres: 5, but: 8, k: 1.08, jauge: .5 },
    { titre: "La garde à contourner", objectif: but => "Marquer " + but + " points sans toucher la garde", nouveau: "Une pierre de garde : l'effet la contourne", lieu: "cour", genre: "garde", pierres: 5, but: 7, k: 1.26, jauge: .5 },
    { titre: "Premier match au village", objectif: () => "Battre Placide Compresse en 2 bouts", nouveau: "Un adversaire : la plus proche du centre compte", lieu: "village", genre: "match", adv: "compresse", bouts: 2, pierres: 3, dx: .37, dd: 1.2, jauge: .52, marteau: 0 },
    { titre: "La double sortie", objectif: but => "Marquer " + but + " points en vidant la maison", nouveau: "Cinq tableaux, une seule pierre pour chacun", lieu: "zac", genre: "sortie", pierres: 5, but: 10, k: .78, jauge: .54 },
    { titre: "Glace vive à moins 20", objectif: () => "Battre Pique Perforette en 2 bouts", nouveau: "La glace file : tout part plus loin", lieu: "froid", genre: "match", adv: "pique", bouts: 2, pierres: 3, mu: .8, dx: .27, dd: .9, jauge: .54, marteau: 0 },
    { titre: "Le lac gelé au couchant", objectif: () => "Battre Sir Bouchon en 2 bouts", nouveau: "Neige qui freine, bosses qui dévient", lieu: "lac", genre: "match", adv: "bouchon", bouts: 2, pierres: 3, neige: 3, bosses: 2, dx: .25, dd: .8, jauge: .56, marteau: 0 },
    { titre: "La patinoire de nuit", objectif: () => "Battre Nora Veilleuse en un bout de 5 pierres", nouveau: "Plus de repère d'arrivée : jugez à l'œil", lieu: "nuit", genre: "match", adv: "veilleuse", bouts: 1, pierres: 5, fant: false, dx: .19, dd: .62, jauge: .56, marteau: 0 },
    { titre: "Doubles mixtes", objectif: () => "Battre Bille et Gélule en 2 bouts, avec Pilon", nouveau: "Pilon lance une pierre sur trois, vous balayez", lieu: "officine", genre: "match", adv: "duo", bouts: 2, pierres: 3, mixte: true, dx: .21, dd: .7, jauge: .58, marteau: 0 },
    { titre: "Un bout à voler sous l'aurore", objectif: () => "Voler un bout de 5 pierres au commandant Lyo", nouveau: "La dernière pierre est à l'adversaire", lieu: "aurore", genre: "match", adv: "lyo", bouts: 1, pierres: 5, vol: true, neige: 2, dx: .24, dd: .85, jauge: .58, marteau: 1 },
    { titre: "La grande finale", objectif: () => "Battre Dame Étalon en 2 bouts de 4 pierres", nouveau: "La meilleure joueuse du pays, une glace un peu vive", lieu: "arene", genre: "match", adv: "etalon", bouts: 2, pierres: 4, mu: .92, dx: .17, dd: .58, jauge: .6, marteau: 1 },
  ];
  // Après la finale : la tournée, des matchs plus durs dont les règles se combinent.
  const TOURNEE = [
    { titre: "Tournée : revanche de Pique", lieu: "froid", adv: "pique", mu: .74, fant: false, nouveau: "Glace vive, et plus de repère d'arrivée" },
    { titre: "Tournée : le lac sous la neige", lieu: "lac", adv: "lyo", neige: 5, bosses: 3, nouveau: "Il a encore neigé sur le lac" },
    { titre: "Tournée : doubles à l'officine", lieu: "officine", adv: "duo", mixte: true, nouveau: "Une glace de parquet ciré, un duo plus sûr", mu: .88 },
    { titre: "Tournée : la nuit de Bouchon", lieu: "nuit", adv: "bouchon", fant: false, pierres: 4, bosses: 2, nouveau: "Dans le noir, et sur des bosses" },
    { titre: "Tournée : la belle de l'arène", lieu: "arene", adv: "etalon", mu: .82 },
  ];
  function plan(n) {
    let p;
    if (n < NIVEAUX.length) p = { ...NIVEAUX[n] };
    else { const k = n - NIVEAUX.length, t = TOURNEE[k % TOURNEE.length], d = Math.pow(.96, k); p = { genre: "match", bouts: 2, pierres: 3, jauge: Math.min(.72, .6 + .012 * k), dx: Math.max(.09, .2 * d), dd: Math.max(.3, .7 * d), marteau: 1, objectif: () => "Battre " + ADV[t.adv].nom + " en 2 bouts", ...t }; }
    p = { mu: 1, courbe: 1, fant: true, neige: 0, bosses: 0, ...p }; p.objectif = p.objectif(p.but); p.coef = 1 + n / 2; return p;
  }

  /* ----- La glace ----- */
  // Un pas d'une pierre. eff : efficacité du balayage (0 à 1) : la glace freine moins et la pierre courbe moins. vrai : les bosses agissent (le repère, lui, les ignore).
  function pas(s, q, eff, dt, vrai) {
    const v = Math.hypot(q.vx, q.vy); let a = A0 * s.p.mu * (1 - .2 * eff), lat = 0;
    for (const z of s.neige) if (z.k > .05 && Math.hypot(q.x - z.x, q.y - z.y) < z.r) a *= 1 + 1.3 * z.k * (1 - .8 * eff);
    if (vrai) for (const b of s.bosses) { const h = 1 - Math.hypot((q.x - b.x) / b.rx, (q.y - b.y) / b.ry); if (h > 0) lat += b.a * Math.min(1, h * 2) * (1 - .5 * eff); }
    if (v <= a * dt + .02) { q.vx = q.vy = 0; return false; }
    const ux = q.vx / v, uy = q.vy / v, c = q.e * C0 * s.p.courbe * (1 - .6 * eff) * Math.min(1, v / .76);
    q.vx += (-a * ux + c * uy) * dt + lat * dt; q.vy += (-a * uy - c * ux) * dt; q.x += q.vx * dt; q.y += q.vy * dt; return true;
  }
  const partir = (s, xv, e, v) => { const d = Math.hypot(xv, T); return { x: 0, y: 0, vx: v * xv / d, vy: v * T / d, e }; };
  // Trajet libre d'une pierre jusqu'à l'arrêt ou au premier contact : le repère d'arrivée, la ligne de visée et les calculs de l'adversaire s'en servent.
  function predire(s, q0, o) {
    o = o || {}; const q = { x: q0.x, y: q0.y, vx: q0.vx, vy: q0.vy, e: q0.e }, dt = o.dt || 1 / 50, L = o.trace ? [[q.x, q.y]] : null;
    for (let i = 0; i < 700; i++) {
      const y0 = q.y, x0 = q.x, va = pas(s, q, o.eff || 0, dt, o.vrai);
      if (o.y != null && q.y >= o.y) { const u = (o.y - y0) / Math.max(1e-6, q.y - y0); return { x: mel(x0, q.x, u), y: o.y, v: Math.hypot(q.vx, q.vy), L }; }
      if (L && i % 5 === 0) L.push([q.x, q.y]);
      if (o.choc) for (const z of s.P) if (z !== q0 && !z.hors && Math.hypot(z.x - q.x, z.y - q.y) < 2 * RS) return { x: q.x, y: q.y, contact: z, L };
      if (Math.abs(q.x) > LX - RS || q.y > FIN) return { x: q.x, y: q.y, hors: true, L };
      if (!va) break;
    }
    return { x: q.x, y: q.y, hors: q.y < HOG, court: q.y < HOG, L };
  }
  // Toutes les pierres : chocs entre masses égales, sorties de piste.
  function chocs(P, ev) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.hors || b.hors || !(a.vx || a.vy || b.vx || b.vy)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * RS || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, m = (2 * RS - d) / 2 + 1e-4; a.x -= nx * m; a.y -= ny * m; b.x += nx * m; b.y += ny * m;
      const w = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (w <= 0) continue;
      const J = w * .96; a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
      a.touche = b.touche = true; a.e *= .4; b.e = b.e || 0; const tg = (a.vx * -ny + a.vy * nx) * .5; a.w = (a.w || 0) * .6 - tg; b.w = (b.w || 0) + tg;
      if (ev) ev.push({ t: "choc", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: w });
    }
  }
  const dehors = q => Math.abs(q.x) > LX - RS || q.y > FIN;
  // Joue un lancer jusqu'au bout sur une copie, sans rien changer à la partie.
  function essayer(s, xv, e, v, eq) {
    const c = { p: s.p, neige: s.neige, bosses: [] }, P = s.P.filter(q => !q.hors).map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0, e: 0, eq: q.eq, o: q })), q = { ...partir(s, xv, e, v), eq }; P.push(q);
    for (let i = 0; i < 700; i++) {
      let va = false; for (const z of P) { if (z.hors || !(z.vx || z.vy)) continue; if (pas(c, z, 0, 1 / 60, false)) va = true; if (dehors(z)) z.hors = true; }
      if (!va) break; chocs(P);
    }
    for (const z of P) if (z.y < HOG) z.hors = true;
    return P;
  }

  /* ----- Compter ----- */
  function compter(P) {
    const M = P.filter(dedans).sort((a, b) => dc(a) - dc(b)); if (!M.length) return { eq: -1, n: 0, L: [] };
    const eq = M[0].eq, L = []; for (const q of M) { if (q.eq !== eq) break; L.push(q); } return { eq, n: L.length, L };
  }
  // Cachée : une autre pierre se trouve sur le chemin, entre le lâcher et elle.
  const cachee = (P, q) => P.some(g => { if (g === q || g.hors || g.y > q.y - .7) return false; const d = Math.hypot(q.x, q.y); return Math.abs(g.x * q.y - g.y * q.x) / d < 1.7 * RS; });

  /* ----- Choisir un coup : l'adversaire, l'équipier et les joueurs simulés ----- */
  // Visée et poids qui arrêtent la pierre en (x, y), ou qui la font passer par ce point à la vitesse v.
  function resoudre(s, x, y, e, v) {
    let xv = x * T / y - e * .9, w = v || Math.sqrt(2 * A0 * s.p.mu * Math.hypot(x, y));
    for (let i = 0; i < 6; i++) {
      const r = predire(s, partir(s, xv, e, w), v ? { y: y - RS } : {}), ex = x - r.x, ey = y - r.y;
      xv = borne(xv + ex * T / Math.max(8, r.y), -3.2, 3.2); if (!v) w = borne(w + ey * A0 * s.p.mu / w * .95, 4.4, V2); if (Math.abs(ex) < .01 && (v || Math.abs(ey) < .02)) break;
    }
    return { xv, v: w, e };
  }
  function valeur(s, P, eq, derniere, st) {
    const c = compter(P); let v = (c.eq === eq ? 1 : -1) * c.n;
    if (s.p.genre === "sortie") return -P.filter(q => q.eq === 1 && dedans(q)).length * 2 + (dedans(P[P.length - 1]) ? 1 : 0);
    if (s.p.genre === "garde") { const q = P[P.length - 1], g = P[0]; return (g && g.o && Math.hypot(g.x - g.o.x, g.y - g.o.y) > .02 ? -1 : 0) + anneau(q) + (cachee(P, q) ? 1 : 0); }
    for (const q of P) if (!q.hors) { const sg = q.eq === eq ? 1 : -1; if (dedans(q)) v += sg * .16 * (1 - dc(q) / (R + RS)); if (!derniere && dedans(q) && cachee(P, q)) v += sg * .3; }
    if (!derniere) { const g = P[P.length - 1]; if (!g.hors && g.y < T - R - RS && c.eq === eq) v += .25 + (st ? st.garde : 0); } return v;
  }
  function choisir(s, eq, st, o) {
    o = o || {}; const L = [], reste = s.file.filter(f => f.eq !== eq).length, der = !reste, adv = s.P.filter(q => q.eq !== eq && dedans(q)), dx = o.dx || .15, dd = o.dd || .5, r = s.rnd;
    const pose = (x, y, b) => { for (const e of [-1, 1]) L.push({ ...resoudre(s, x, y, e), x, y, b: b || 0 }); };
    pose(0, T); pose(.45, T); pose(-.45, T); pose(0, T - .5);
    if (!der && s.p.genre === "match") pose(0, T - 3.1, st ? st.garde * .6 : 0);
    const F = vDe(o.f || .86); for (const q of adv.sort((a, b) => dc(a) - dc(b)).slice(0, 3)) for (const e of [-1, 1]) for (const d of o.fin ? [0, .1, -.1, .2, -.2, .3, -.3] : [0, .14, -.14]) L.push({ ...resoudre(s, q.x + d, q.y, e, F), x: q.x, y: q.y, b: st ? st.frappe * .5 : 0, sortie: true });
    let m = null; for (const c of L) {
      // Le coup est jugé avec les écarts de celui qui lance : un coup trop fin pour lui ne vaut rien.
      const mu2 = 2 * A0 * s.p.mu; let v = 0; for (const [a, b] of [[0, 0], [dx, dd], [-dx, -dd]]) v += valeur(s, essayer(s, c.xv + a * .8, c.e, c.sortie ? c.v : Math.sqrt(Math.max(14, c.v * c.v + mu2 * b * .8)), eq), eq, der, st);
      c.val = v / 3 + c.b + r() * .02; if (!m || c.val > m.val) m = c;
    }
    return m;
  }

  /* ----- La partie ----- */
  const place = (x, y, eq) => ({ x, y, vx: 0, vy: 0, e: 0, rot: ((x * 7 + y * 3) % 6), w: 0, eq, pose: true });
  function creer(n, graine, mem, elan) {
    const p = plan(n), s = { n, p, rnd: alea(graine), mem: mem || {}, ev: [], P: [], neige: [], bosses: [], file: [], bout: 0, sc: [0, 0], marteau: p.marteau || 0, phase: "intro", t: 0, temps: 0, pts: 0, lance: 0, mult: elan ? 1.5 : 1, brut: 0, bonus: 0, office: 0,
      souffle: 1, cad: 0, depuis: 9, eff: 0, xv: 0, e: 1, u: 0, sens: 1, reste: TEMPS1, geste: false, souffles: 0, nbS: 0, st: { pastilles: 0, sorties: 0, doubles: 0, voles: 0, matchs: 0, serie: 0 }, bouts: [] };
    s.e = s.rnd() < .5 ? -1 : 1; nouveauBout(s); return s;
  }
  // Tableaux des épreuves en solitaire : pierres déjà posées avant chaque lancer.
  const GARDES = [[[.1, 11.8]], [[-.45, 12.1]], [[.5, 11.6]], [[-.15, 12.6], [.75, 11.8]], [[-.3, 11.7], [.35, 12.7]]];
  const SORTIES = [[[0, 16]], [[-.55, 15.7]], [[.35, 15.5], [.62, 16.6]], [[-.3, 15.6], [-.62, 16.7]], [[0, 15.2], [-.42, 16.2], [.42, 16.2]]];
  function tableau(s) { const k = s.lance, G = s.p.genre === "garde" ? GARDES : s.p.genre === "sortie" ? SORTIES : null; if (!G) return; const m = s.miroir; s.P = G[k % G.length].map(q => place(q[0] * m, q[1], 1)); }
  function semer(s) {
    s.neige = []; s.bosses = []; const r = s.rnd;
    for (let i = 0; i < s.p.neige; i++) s.neige.push({ x: (r() - .5) * 2.4, y: 4 + (i + r() * .7) * 8 / s.p.neige, r: .42 + r() * .3, k: 1 });
    for (let i = 0; i < s.p.bosses; i++) s.bosses.push({ x: (r() - .5) * 1.4, y: 5 + (i + r() * .6) * 7 / s.p.bosses, rx: .9 + r() * .4, ry: 1.3, a: (i % 2 ? 1 : -1) * (s.n % 2 ? 1 : -1) * (.27 + r() * .16) });
  }
  function nouveauBout(s) {
    const p = s.p; s.P = []; s.file = []; s.dep = false; s.miroir = s.rnd() < .5 ? -1 : 1; semer(s);
    if (p.genre !== "match") for (let i = 0; i < p.pierres; i++) s.file.push({ eq: 0 });
    else {
      const m = p.vol ? 1 : s.marteau; s.marteau = m;
      for (let i = 0; i < p.pierres; i++) { const moi = { eq: 0, pilon: p.mixte && i === 1 }; if (m === 0) s.file.push({ eq: 1 }, moi); else s.file.push(moi, { eq: 1 }); }
      if (p.mixte) s.P = [place(0, T + .55, m), place(0, T - 3.3, 1 - m)];   // doubles mixtes : une pierre posée d'office par équipe, dans la maison pour qui lance en dernier
    }
    s.phase = "intro"; s.t = 0; s.ev.push({ t: "bout", n: s.bout });
  }
  function departage(s) { s.P = []; s.dep = (s.dep || 0) + 1; s.file = [{ eq: 0 }, { eq: 1 }]; s.phase = "intro"; s.t = 0; s.ev.push({ t: "departage" }); }
  function suivant(s) {
    const f = s.file.shift(); if (!f) return finBout(s); s.tour = f; s.t = 0; s.souffle = Math.min(1, s.souffle + .3); s.epuise = false; s.cad = 0; s.eff = 0;
    if (f.eq === 0 && s.p.genre !== "match") tableau(s);
    if (f.eq === 1 || f.pilon) { s.phase = "pense"; return; }
    // Le balai du capitaine part du mauvais côté pour l'effet choisi, et la jauge d'un point au hasard, à une allure au hasard : appuyer en cadence sans regarder ne mène à rien.
    s.xv = s.e * (.35 + s.rnd() * 1.3); s.u = 0; s.phase = "vise"; s.reste = s.geste || s.office ? TEMPS : TEMPS1;
  }
  function lancerPierre(s, xv, e, v, eq) {
    const q = { ...partir(s, xv, e, v), rot: 0, w: e * 1.5, eq, n: s.lance }; s.P.push(q); s.q = q; s.phase = "glisse"; s.t = 0; s.avant = s.P.filter(z => z !== q && dedans(z)); s.gardes = s.P.filter(z => z !== q).map(z => [z, z.x, z.y]); s.ev.push({ t: "part", eq, v }); s.effort = 0;
  }
  // Les gestes du joueur.
  const geste = s => { if (!s.geste) { s.geste = true; s.reste = TEMPS; } };
  const viser = (s, x) => { if (s.phase === "vise") { s.xv = borne(x, -2.6, 2.6); geste(s); } };
  const effet = (s, e) => { if (s.phase === "vise") { s.e = e; geste(s); } };
  const tenir = s => { if (s.phase !== "vise") return; s.phase = "tient"; s.u = s.rnd() * .3; s.sens = 1; s.vj = s.p.jauge * (.82 + s.rnd() * .34); s.tenu = 0; geste(s); };
  // Le poids est juste si la jauge est lâchée dans le vert : arrêt près du centre, ou sortie quand il y a une pierre à sortir.
  const cibleSortie = s => s.p.genre === "sortie" || s.P.some(q => q.eq === 1 && dedans(q));
  const poids = (s, u) => { const v = vDe(u), d = v * v / (2 * A0 * s.p.mu); return u >= .78 ? cibleSortie(s) : s.p.genre !== "sortie" && Math.abs(d - T) < .8; };
  const monter1 = s => { s.mult = Math.min(4, s.mult + .5); };
  const lacher = s => { if (s.phase !== "tient") return; if (s.tenu < .22) { s.phase = "vise"; s.ev.push({ t: "bref" }); return; } s.lance++; s.dernier = s.u; s.office = 0; if (poids(s, s.u)) { monter1(s); s.ev.push({ t: "juste" }); } lancerPierre(s, s.xv, s.e, vDe(s.u), 0); };
  // Un aller du balai. Le bon rythme : de deux à cinq par seconde ; plus vite, la glace n'y gagne rien et le souffle s'en va.
  const frotter = s => { if (s.phase !== "glisse" || s.q.eq !== 0 || s.q.touche) return false; const c = 1 / Math.max(.05, s.depuis); s.cad = s.depuis > .8 ? 1.4 : mel(s.cad, c, .4); s.depuis = 0; return true; };
  const rendement = c => c < 1.1 ? 0 : c < 2 ? (c - 1.1) / .9 : c < 5 ? 1 : Math.max(.1, 1 - (c - 5) / 3);

  // Le lancer adverse passe deux fois plus vite : le joueur n'attend pas.
  function avancer(s, dt) { if (s.phase === "glisse" && s.q.eq === 1) { avancer1(s, dt * 1.2); dt *= 1.2; } avancer1(s, dt); }
  function avancer1(s, dt) {
    s.t += dt; if (s.phase !== "fin") s.temps += dt; const p = s.p;
    if (s.phase === "intro") { if (s.t > .5) suivant(s); }
    else if (s.phase === "vise" || s.phase === "tient") {
      if (s.phase === "tient") { s.tenu += dt; s.u += s.sens * s.vj * dt; if (s.u >= 1) { s.u = 1; s.sens = -1; } else if (s.u <= 0) { s.u = 0; s.sens = 1; } }
      s.reste -= dt;
      if (s.reste <= 0) { if (s.phase === "tient") lacher(s); if (s.phase !== "glisse") {   // personne : la pierre part toute seule, sans rien rapporter ; deux de suite et la partie s'arrête
        s.lance++; s.mult = 1; s.mem.serie = 0; if (++s.office > 1) { s.abandon = true; s.reussi = false; s.ev.push({ t: "mot", m: "Partie arrêtée", d: "Deux pierres sans joueur", k: "rate" }); return terminer(s); } lancerPierre(s, s.xv, s.e, vDe(.1 + s.rnd() * .2), 0); s.q.office = true; s.ev.push({ t: "mot", m: "Temps écoulé", d: "Lancer d'office", k: "rate" }); } }
    } else if (s.phase === "pense") {
      if (s.t > .3) { const f = s.tour, a = f.pilon ? { frappe: 0, garde: 0 } : ADV[p.adv], dx = f.pilon ? .2 : p.dx, dd = f.pilon ? .55 : p.dd; let c = choisir(s, f.eq, a, { dx, dd });
        const mu2 = 2 * A0 * p.mu, v = c.sortie ? c.v * (1 + gauss(s.rnd) * .03) : Math.sqrt(Math.max(19, c.v * c.v + mu2 * (gauss(s.rnd) * dd - (f.pilon ? 1 : 0)))); lancerPierre(s, c.xv + gauss(s.rnd) * dx, c.e, borne(v, 5, V2), f.eq); }
    } else if (s.phase === "glisse") glisse(s, dt);
    else if (s.phase === "pose") { if (s.t > (s.tour && s.tour.eq ? .4 : .7)) { if (s.p.genre !== "match" && s.pts >= 0 && !s.file.length) finBout(s); else suivant(s); } }
    else if (s.phase === "compte") { if (s.t > 1.5) { if (s.suite) { const f = s.suite; s.suite = null; f(); } } }
  }
  function glisse(s, dt) {
    s.depuis += dt; if (s.depuis > .28) s.cad = Math.min(s.cad, 1 / s.depuis); if (s.depuis > .7) s.cad = 0;
    const q0 = s.q; if (q0.touche || q0.hors || q0.eq) s.cad = 0;
    if (s.souffle <= 0) s.epuise = true; if (s.epuise && s.souffle > .22) s.epuise = false;
    s.eff = s.epuise ? 0 : rendement(s.cad); const c = Math.min(1, s.cad / 2.5) * .165 + Math.max(0, s.cad - 5) * .165; if (s.cad > 1) { s.souffle = Math.max(0, s.souffle - c * dt); s.effort += dt; } else s.souffle = Math.min(1, s.souffle + .05 * dt);
    if (s.eff > .3) for (const z of s.neige) if (Math.hypot(q0.x - z.x, q0.y + .3 - z.y) < z.r + .2) z.k = Math.max(0, z.k - 2.1 * s.eff * dt);
    let va = false;
    for (const q of s.P) {
      if (q.hors || !(q.vx || q.vy)) continue; if (pas(s, q, q === q0 ? s.eff : 0, dt, true)) va = true; q.rot += q.w * dt; q.w *= 1 - .12 * dt;
      if (dehors(q)) { q.hors = true; q.fuite = 0; s.ev.push({ t: "sort", x: q.x, y: q.y, q }); }
    }
    chocs(s.P, s.ev); if (va || s.t < .1) return;
    if (q0.y < HOG && !q0.hors) { q0.hors = true; q0.court = true; s.ev.push({ t: "sort", x: q0.x, y: q0.y, q: q0 }); }
    for (const q of s.P) if (q !== q0 && !q.hors && q.y < HOG - .5) q.hors = true;
    juger(s);
  }
  // La pierre s'arrête. Qualité du lancer (0 à 1,4) fois le multiplicateur : c'est ce qui fait le score, voir score().
  function juger(s) {
    const q = s.q, moi = q.eq === 0 && !q.office, p = s.p, sorties = s.avant.filter(z => z.eq !== q.eq && !dedans(z)).length, a = anneau(q); let m = null, k = "ok"; s.phase = "pose"; s.t = 0;
    if (moi) {
      s.souffles += s.souffle; s.nbS++; const cache = !q.hors && cachee(s.P, q) && a > 0; s.st.sorties += sorties; let val = a === 5 ? 1 : a === 3 ? .7 : a === 2 ? .35 : a ? .2 : 0, g = null, faute = false;
      if (a) { s.mem.serie = (s.mem.serie || 0) + 1; s.st.serie = Math.max(s.st.serie, s.mem.serie); } else if (!sorties) s.mem.serie = 0;
      if (sorties > 1) { m = sorties > 2 ? "Triple sortie !" : "Double sortie !"; k = "or"; s.st.doubles++; s.bonus += 90 * (sorties - 1); } else if (a === 5) { m = "Pile sur la pastille !"; k = "or"; } else if (sorties) m = "Sortie !"; else if (cache) m = "Bien cachée !"; else if (a === 3) m = "Près du centre"; else if (a) m = "Dans la maison"; else if (q.court) { m = "Trop court"; k = "rate"; } else if (q.hors) { m = q.y > FIN - .1 ? "Trop long" : "Sortie de piste"; k = "rate"; } else m = q.y < T - R ? "En garde" : "À côté";
      if (a === 5) s.st.pastilles++; if (sorties) val = Math.max(val, .65) + .2 * (sorties - 1) + (a ? .15 : 0); if (cache) val += .25; if (q.y < T - R && !q.hors && p.genre === "match") val = Math.max(val, .3);
      if (p.genre === "cible") g = a;
      if (p.genre === "garde") { const bouge = s.gardes.some(z => Math.hypot(z[0].x - z[1], z[0].y - z[2]) > .02); g = bouge ? 0 : a + (cache ? 1 : 0); if (bouge) { m = "Garde touchée"; k = "rate"; val = 0; } }
      if (p.genre === "sortie") { const S = s.P.filter(z => z.eq === 1 && dedans(z)).length; g = sorties * 2 + (a ? 1 : 0); if (!S && sorties) { m = sorties > 2 ? "Triple sortie !" : sorties > 1 ? "Double sortie !" : "Maison vide !"; k = "or"; val += .2; } else if (!sorties) { m = "Rien ne sort"; k = "rate"; val = 0; } }
      faute = k === "rate"; if (faute) s.mult = 1; else if (val >= .65) monter1(s);
      const rouge = s.souffle < .22, f = s.mult / (rouge ? 2 : 1), av = part(s); s.brut += Math.min(1.4, val) * f; if (g != null) { s.pts += g; s.ev.push({ t: "pts", g }); }
      const gain = Math.round((part(s) - av) * 1500 * p.coef / 10) * 10, mu = (v => String(v).replace(".", ","))(f);
      s.ev.push({ t: "mot", m, d: faute ? "Multiplicateur x1" : (g != null ? "+" + g + (g > 1 ? " points" : " point") : gain ? "+" + gain : "") + (f > 1 ? ", x" + mu : "") + (rouge ? ", essoufflé" : ""), k, x: q.x, y: q.y });
    } else if (q.eq) { const nb = s.avant.filter(z => z.eq === 0 && !dedans(z)).length; if (nb) s.ev.push({ t: "mot", m: nb > 1 ? "Aïe, deux d'un coup" : "Bien sortie", d: ADV[p.adv].nom, k: "adv" }); }
    s.ev.push({ t: "score" });
  }
  function finBout(s) {
    const p = s.p; if (p.genre !== "match") { s.reussi = s.pts >= p.but; return terminer(s); }
    if (s.dep) {
      const d = e => { const q = s.P.find(z => z.eq === e && !z.hors); return q ? dc(q) : 99; }, a = d(0), b = d(1); s.phase = "compte"; s.t = 0; s.compte = { eq: a < b ? 0 : b < a ? 1 : -1, n: 0, L: s.P.filter(z => !z.hors).sort((x, y) => dc(x) - dc(y)).slice(0, 1), dep: true };
      s.suite = () => { if (a === b && s.dep < 3) return departage(s); s.reussi = a < b; terminer(s); }; return;
    }
    const c = compter(s.P), vole = c.n && c.eq === 0 && s.marteau === 1, vol2 = c.n && c.eq === 1 && s.marteau === 0; s.compte = { ...c, vole, vol2 }; s.phase = "compte"; s.t = 0; s.bouts.push([c.eq === 0 ? c.n : 0, c.eq === 1 ? c.n : 0]);
    if (c.n) { s.sc[c.eq] += c.n; if (c.eq === 0) { s.bonus += 45 * c.n; if (vole) { s.bonus += 120; s.st.voles++; } } s.marteau = 1 - c.eq; }
    s.ev.push({ t: "compte", c: s.compte }, { t: "score" });
    s.suite = () => { s.bout++; if (s.bout < p.bouts) nouveauBout(s); else if (s.sc[0] === s.sc[1]) departage(s); else { s.reussi = s.sc[0] > s.sc[1]; terminer(s); } };
  }
  function terminer(s) { if (s.reussi && s.p.genre === "match") s.st.matchs++; s.phase = "fin"; s.t = 0; s.ev.push({ t: "fin" }); }
  // Score : 1 000 à l'objectif tout juste atteint. Au-dessus, la part du parcours parfait : chaque pierre vaut sa qualité fois le multiplicateur (x1 à x4,
  // plus un demi au poids juste, plus un demi au bon placement, retour à x1 sur une faute), plus les bonus de risque (double sortie, points par bout, bout volé).
  function part(s) { const N = s.p.pierres * (s.p.bouts || 1); let m = 1, S = 0; for (let i = 0; i < N; i++) { m = Math.min(4, m + 1); S += m; } return Math.pow(s.brut * (s.p.k || 1) / S, 1.5); }
  function score(s) {
    const p = s.p, h = part(s) * 1500 + s.bonus * .6; let v;
    if (p.genre !== "match") v = s.pts < p.but ? 950 * s.pts / p.but : 1000 + h; else v = s.phase === "fin" && s.reussi ? 1000 + h : Math.min(900, h * .8);
    return Math.round(borne(v, 0, 3000) * p.coef / 10) * 10;
  }
  const coeur = { PAS, T, R, RS, LX, HOG, FIN, A0, NIVEAUX, TOURNEE, ADV, plan, creer, avancer, viser, effet, tenir, lacher, frotter, predire, partir, resoudre, choisir, essayer, compter, cachee, dc, dedans, anneau, vDe, uDe, score, poids, cibleSortie, alea, gauss, valeur };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }

  /* ================= Le dessin ================= */
  const { W, N, C, Y, O, V, G, monter, boucle, texte, vib } = PharmacoSocle, H = 620, HAUT = 58, MOI = "#6A45D9", ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp"; const pretL = () => logo.complete && logo.naturalWidth > 0;
  let g = null, cx = 0, cy = -4, cz = 4, sp = .5, cp = .8, F = 560, YC = 330, LG = 360, Yh = 100;
  // La caméra : à la place (x, y, z), elle regarde le point (ly, lz) droit devant. P rend l'écran, l'échelle (px par mètre) et la profondeur.
  const cadrer = (x, y, z, ly, lz) => { const a = Math.atan2(z - (lz || 0), ly - y); cx = x; cy = y; cz = z; sp = Math.sin(a); cp = Math.cos(a); Yh = YC - F * sp / cp; };
  const P = (x, y, z) => { const b = y - cy, c = (z || 0) - cz, d = Math.max(.05, b * cp - c * sp); return [LG / 2 + F * (x - cx) / d, YC - F * (b * sp + c * cp) / d, F / d, b * cp - c * sp]; };
  const PRES = .5;
  function chemin(L) {                                                         // polygone en perspective, coupé devant la caméra
    const A = L.map(([x, y, z]) => { const b = y - cy, c = (z || 0) - cz; return [x - cx, b * sp + c * cp, b * cp - c * sp]; }), B = [];
    for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length]; if (p[2] >= PRES) B.push(p); if ((p[2] >= PRES) !== (q[2] >= PRES)) { const u = (PRES - p[2]) / (q[2] - p[2]); B.push([mel(p[0], q[0], u), mel(p[1], q[1], u), PRES]); } }
    g.beginPath(); B.forEach((p, i) => { const X = LG / 2 + F * p[0] / p[2], Z = YC - F * p[1] / p[2]; i ? g.lineTo(X, Z) : g.moveTo(X, Z); }); g.closePath(); return B.length > 2;
  }
  const face = (c, ...L) => { if (chemin(L)) { g.fillStyle = c; g.fill(); } };
  const sol = (c, x0, x1, y0, y1, z) => face(c, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  const pan = (c, x0, x1, y, z0, z1) => face(c, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  const cote = (c, x, y0, y1, z0, z1) => face(c, [x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]);
  const boite = (x0, x1, y0, y1, z0, z1, cd, cf, cc) => { if (y1 < cy + .4) return; if (cz > z1) sol(cd, x0, x1, y0, y1, z1); if (x0 > cx) cote(cc || cf, x0, y0, y1, z0, z1); else if (x1 < cx) cote(cc || cf, x1, y0, y1, z0, z1); pan(cf, x0, x1, y0, z0, z1); };
  const rondC = Array.from({ length: 41 }, (_, i) => [Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20)]);
  const disque = (c, x, y, r, z) => face(c, ...rondC.slice(0, 40).map(a => [x + a[0] * r, y + a[1] * r, z || 0]));
  const deg = (y0, y1, ...c) => { const d = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => d.addColorStop(i / (c.length - 1), k)); return d; };
  const degH = (x0, x1, ...c) => { const d = g.createLinearGradient(x0, 0, x1, 0); c.forEach((k, i) => d.addColorStop(i / (c.length - 1), k)); return d; };
  const trait = (c, l, a, b) => { const p = P(...a), q = P(...b); if (p[3] < PRES || q[3] < PRES) return; g.strokeStyle = c; g.lineWidth = Math.max(.7, l * (p[2] + q[2]) / 2); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  // Lueurs douces : une image par couleur, étirée à la demande.
  const lueurs = {}; function lueur(c, x, y, rx, ry, a) { if (a <= 0 || rx < .5) return; let t = lueurs[c]; if (!t) { t = lueurs[c] = document.createElement("canvas"); t.width = t.height = 64; const q = t.getContext("2d"), d = q.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, "rgba(" + c + ",1)"); d.addColorStop(.35, "rgba(" + c + ",.45)"); d.addColorStop(1, "rgba(" + c + ",0)"); q.fillStyle = d; q.fillRect(0, 0, 64, 64); } g.globalAlpha = Math.min(1, a); g.drawImage(t, x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = 1; }
  const semis = k => alea(k * 977 + 5), teinte = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; };

  /* ----- La pierre : un mortier de granit, un pilon pour poignée, le logo de la pharmacotechnie ----- */
  // sx, sy : le point au sol ; k : pixels par mètre ; inc : sinus de l'angle sous lequel on la voit (0 au ras de la glace, 1 du dessus).
  const PROFIL = [[.05, .74], [.16, .88], [.3, .97], [.44, 1], [.58, .98], [.7, .92], [.79, .82]];
  function pierre(sx, sy, k, inc, rot, c, o) {
    o = o || {}; const r = RS * k * 1.02, co = Math.sqrt(1 - inc * inc), ey = z => sy - z * r * 1.05 * co, el = (z, f, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(sx, ey(z), r * f, r * f * inc, 0, 0, 6.3); g.fill(); };
    if (r < 1.2) return; const om = o.omb || [.25, .1, .34];
    if (!o.nu) { g.globalAlpha = o.mir || .28; g.fillStyle = teinte(c, -.1); g.beginPath(); g.ellipse(sx, sy + r * (.62 * co + .1), r * .84, r * (.34 * co + inc * .7), 0, 0, 6.3); g.fill(); g.globalAlpha = om[2]; g.fillStyle = "#0B1030"; g.beginPath(); g.ellipse(sx + om[0] * r, sy + om[1] * r * inc, r * 1.12, r * 1.12 * Math.max(.2, inc), 0, 0, 6.3); g.fill(); g.globalAlpha = 1; }
    const gr = o.gr || ["#4C5468", "#8D97AC", "#C4CCDA", "#7C869C", "#3C4358"], d = g.createLinearGradient(sx - r, 0, sx + r, 0); gr.forEach((q, i) => d.addColorStop([0, .22, .4, .7, 1][i], q));
    for (const [z, f] of PROFIL) el(z, f, d);
    if (r > 9) {                                                               // la bande de choc, mate, et les grains du granit, qui tournent avec la pierre
      g.strokeStyle = "rgba(38,44,66,.45)"; g.lineWidth = r * .13 * co + .4; g.beginPath(); g.ellipse(sx, ey(.44), r * .985, r * .985 * inc, 0, .12, Math.PI - .12); g.stroke();
      for (let i = 0; i < 34; i++) { const a = i * 2.399 + rot, z = .14 + (i * .37 % 1) * .54, f = z < .3 ? .84 : z > .6 ? .9 : .95, s = Math.sin(a); if (s < .14) continue; g.fillStyle = i % 3 ? "rgba(30,34,56,.42)" : "rgba(255,255,255,.55)"; const t = r * (.026 + (i % 4) * .012); g.beginPath(); g.ellipse(sx + Math.cos(a) * r * f, ey(z) + s * r * f * inc, t * (.4 + s * .7), t, 0, 0, 6.3); g.fill(); }
      g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = r * .05; g.beginPath(); g.ellipse(sx, ey(.72), r * .9, r * .9 * inc, 0, Math.PI * .62, Math.PI * .98); g.stroke();
    }
    el(.8, .8, "#A9B3C6"); el(.81, .74, teinte(c, -.45)); el(.83, .71, c);
    if (r > 6) {
      g.save(); g.translate(sx, ey(.835)); g.scale(1, Math.max(.12, inc)); g.rotate(rot);
      if (o.logo && pretL()) { g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, r * .56, 0, 6.3); g.fill(); g.drawImage(logo, -r * .53, -r * .53, r * 1.06, r * 1.06); }
      else { g.strokeStyle = teinte(c, .55); g.lineWidth = r * .07; g.beginPath(); g.arc(0, 0, r * .5, 0, 6.3); g.stroke(); if (r > 9) { g.fillStyle = teinte(c, .6); g.fillRect(-r * .09, -r * .32, r * .18, r * .64); g.fillRect(-r * .32, -r * .09, r * .64, r * .18); } }
      g.restore();
    }
    // Le pilon : un pied sur le bord du plateau, un manche qui revient au-dessus, une tête ronde.
    const ca = Math.cos(rot), sa = Math.sin(rot), q = (u, z) => [sx + ca * u * r, ey(z) + sa * u * r * inc], A = q(-.6, .84), B = q(-.6, 1.12), D = q(-.2, 1.26), E = q(.42, 1.24), l = r * .17;
    g.lineCap = g.lineJoin = "round"; const tige = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...B, ...D); g.lineTo(...E); g.stroke(); };
    tige(l + Math.max(1, r * .07), teinte(c, -.6)); tige(l, teinte(c, .12)); g.fillStyle = teinte(c, -.6); g.beginPath(); g.arc(E[0], E[1], l * .92, 0, 6.3); g.fill(); g.fillStyle = teinte(c, .25); g.beginPath(); g.arc(E[0], E[1], l * .7, 0, 6.3); g.fill();
    if (r > 9) { g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = l * .22; g.beginPath(); g.moveTo(D[0], D[1] - l * .22); g.lineTo(E[0], E[1] - l * .22); g.stroke(); }
    if (o.lum) { g.globalAlpha = .5; g.strokeStyle = o.lum; g.lineWidth = r * .06; g.beginPath(); g.ellipse(sx, ey(.7), r * .93, r * .93 * inc, 0, Math.PI * 1.05, Math.PI * 1.75); g.stroke(); g.globalAlpha = 1; }
  }
  const incDe = q => { const h = cz, d = Math.hypot(q.y - cy, q.x - cx); return h / Math.hypot(h, d); };
  const unePierre = (q, c, o) => { const p = P(q.x, q.y); if (p[3] > .6) pierre(p[0], p[1], p[2] * (o.gros || 1), incDe(q), q.rot || 0, c, o); };

  /* ----- Le balai et les meeples ----- */
  function balai(a, b, k, c) { g.lineCap = "round"; g.strokeStyle = "#5A3A22"; g.lineWidth = .055 * k; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.strokeStyle = "#D9A566"; g.lineWidth = .034 * k; g.stroke(); g.fillStyle = "rgba(11,16,48,.25)"; g.beginPath(); g.ellipse(a[0], a[1] + .03 * k, .17 * k, .05 * k, 0, 0, 6.3); g.fill(); g.fillStyle = teinte(c, -.35); g.beginPath(); g.roundRect(a[0] - .15 * k, a[1] - .06 * k, .3 * k, .1 * k, .04 * k); g.fill(); g.fillStyle = teinte(c, .3); g.beginPath(); g.roundRect(a[0] - .15 * k, a[1] - .085 * k, .3 * k, .06 * k, .03 * k); g.fill(); }
  // Un meeple en tenue : charlotte, masque, blouse. x, y au sol ; k : px par mètre ; m : { c blouse, dos, penche, main : point tenu, saut }
  function meeple(x, y, k, m) {
    const h = .92 * k; g.save(); g.translate(x, y); g.fillStyle = "rgba(11,16,48,.24)"; g.beginPath(); g.ellipse(.05 * k, 0, .3 * k, .085 * k, 0, 0, 6.3); g.fill(); g.translate(0, -(m.saut || 0) * k); g.rotate(m.penche || 0); g.lineJoin = "round";
    const corps = () => { g.beginPath(); g.moveTo(-.25 * h, 0); g.quadraticCurveTo(-.3 * h, -.05 * h, -.22 * h, -.24 * h); g.quadraticCurveTo(-.17 * h, -.38 * h, -.4 * h, -.4 * h); g.quadraticCurveTo(-.5 * h, -.46 * h, -.4 * h, -.56 * h); g.quadraticCurveTo(-.22 * h, -.66 * h, 0, -.64 * h); g.quadraticCurveTo(.22 * h, -.66 * h, .4 * h, -.56 * h); g.quadraticCurveTo(.5 * h, -.46 * h, .4 * h, -.4 * h); g.quadraticCurveTo(.17 * h, -.38 * h, .22 * h, -.24 * h); g.quadraticCurveTo(.3 * h, -.05 * h, .25 * h, 0); g.lineTo(.08 * h, 0); g.quadraticCurveTo(0, -.16 * h, -.08 * h, 0); g.closePath(); };
    const d = g.createLinearGradient(-.4 * h, 0, .4 * h, 0); d.addColorStop(0, teinte(m.c, .3)); d.addColorStop(.55, m.c); d.addColorStop(1, teinte(m.c, -.3)); corps(); g.fillStyle = d; g.fill(); g.strokeStyle = N; g.lineWidth = Math.max(.8, .028 * h); g.stroke();
    g.fillStyle = "#F2C9A5"; g.beginPath(); g.arc(0, -.77 * h, .175 * h, 0, 6.3); g.fill(); g.stroke();
    if (!m.dos) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.roundRect(-.13 * h, -.77 * h, .26 * h, .12 * h, .04 * h); g.fill(); g.fillStyle = N; g.beginPath(); g.arc(-.065 * h, -.81 * h, .02 * h, 0, 6.3); g.arc(.065 * h, -.81 * h, .02 * h, 0, 6.3); g.fill(); }
    g.fillStyle = m.t || "#BFE6F2"; g.beginPath(); g.ellipse(0, -.86 * h, .2 * h, .12 * h, 0, Math.PI, 0); g.quadraticCurveTo(0, m.dos ? -.7 * h : -.82 * h, -.2 * h, -.86 * h); g.fill(); g.stroke(); g.restore();
  }

  /* ----- Portraits des adversaires (tableau d'affichage) ----- */
  const oeil = (x, y, r) => { g.fillStyle = N; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * .3, y - r * .35, r * .35, 0, 6.3); g.fill(); }, sourire = (x, y, r) => { g.strokeStyle = N; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); g.arc(x, y, r, .3, 2.85); g.stroke(); };
  const forme = (c, f) => { g.fillStyle = c; g.strokeStyle = N; g.lineWidth = 1.6; g.lineJoin = "round"; g.beginPath(); f(); g.fill(); g.stroke(); };
  const PORTRAITS = {
    compresse() { forme("#FFFFFF", () => g.roundRect(-11, -11, 22, 22, 4)); g.strokeStyle = "rgba(38,7,109,.18)"; g.lineWidth = 1; for (let i = -7; i < 11; i += 4) { g.beginPath(); g.moveTo(i, -10); g.lineTo(i, 10); g.moveTo(-10, i); g.lineTo(10, i); g.stroke(); } forme("#EC7739", () => g.roundRect(-12, 6, 24, 5, 2)); oeil(-4, -2, 1.9); oeil(4, -2, 1.9); sourire(0, 0, 3); },
    pique() { forme("#D9DEE8", () => { g.moveTo(-3, -4); g.lineTo(0, -15); g.lineTo(3, -4); g.closePath(); }); forme("#D8402B", () => g.roundRect(-10, -5, 20, 17, 7)); forme("#FFFBF2", () => g.roundRect(-12, 8, 24, 5, 2)); oeil(-4, 1, 2); oeil(4, 1, 2); g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-7, -3); g.lineTo(-2, -1); g.moveTo(7, -3); g.lineTo(2, -1); g.stroke(); sourire(0, 3, 2.6); },
    bouchon() { forme("#8A93A8", () => { g.moveTo(-9, 12); g.lineTo(-7, -3); g.lineTo(7, -3); g.lineTo(9, 12); g.closePath(); }); forme("#3E9B76", () => g.roundRect(-12, -10, 24, 8, 3)); oeil(-3.5, 3, 1.9); oeil(3.5, 3, 1.9); g.strokeStyle = Y; g.lineWidth = 1.2; g.beginPath(); g.arc(3.5, 3, 3.6, 0, 6.3); g.stroke(); sourire(0, 6, 2.4); },
    veilleuse() { forme("#FFE9A0", () => g.arc(0, -1, 11, 0, 6.3)); forme("#6E7A94", () => g.roundRect(-6, 8, 12, 5, 2)); oeil(-4, -1, 2.1); oeil(4, -1, 2.1); sourire(0, 1, 3); forme("#26076D", () => { g.moveTo(-10, -7); g.quadraticCurveTo(0, -18, 10, -7); g.closePath(); }); },
    duo() { g.save(); g.translate(-5, 2); g.rotate(-.35); forme("#D65C93", () => g.roundRect(-5.5, -11, 11, 21, 5.5)); g.fillStyle = "#FFFBF2"; g.beginPath(); g.roundRect(-4.6, 0, 9.2, 9, 4.5); g.fill(); oeil(-2, -4, 1.4); oeil(2, -4, 1.4); g.restore(); forme("#8FC7E8", () => g.arc(7, 5, 6.5, 0, 6.3)); oeil(5, 4, 1.4); oeil(9, 4, 1.4); sourire(7, 5, 2); },
    lyo() { forme("#DDF3FB", () => g.roundRect(-9, -6, 18, 18, 4)); g.fillStyle = "#FFFFFF"; g.fillRect(-7.6, 5, 15.2, 5.5); forme("#2D8FB8", () => g.roundRect(-11, -13, 22, 7, 2)); g.fillStyle = Y; g.beginPath(); g.arc(0, -9.5, 2, 0, 6.3); g.fill(); oeil(-3.6, -1, 1.8); oeil(3.6, -1, 1.8); g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-3, 3); g.lineTo(3, 3); g.stroke(); },
    etalon() { forme("#E9C65A", () => { g.moveTo(-10, 12); g.lineTo(-8, -3); g.quadraticCurveTo(0, -8, 8, -3); g.lineTo(10, 12); g.closePath(); }); forme("#F6DE8E", () => g.arc(0, -10, 4, 0, 6.3)); oeil(-3.6, 1, 1.9); oeil(3.6, 1, 1.9); sourire(0, 3.5, 2.8); g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(-7, 0, 1.8, 10); },
    pilon() { forme("#8E6BE8", () => g.roundRect(-5, -13, 10, 18, 5)); forme("#B9A6F0", () => g.arc(0, 6, 8, 0, 6.3)); oeil(-3, 5, 1.7); oeil(3, 5, 1.7); sourire(0, 7, 2.4); },
  };
  const portrait = (n, x, y, k) => { g.save(); g.translate(x, y); g.scale(k || 1, k || 1); PORTRAITS[n](); g.restore(); };

  /* ================= Les lieux ================= */
  // glace : couleurs du loin au près ; ann : anneaux de la maison, du bord au centre ; bord : bourrelet de la piste ; tour : sol autour ; lampes : [x, y, z, couleur, taille], reflétées par la glace ;
  // fond(t) : ciel ou murs ; decor(t) : ce qui se dresse autour, du fond vers le joueur ; dessus(t) : flocons, brume ; omb : ombre des pierres [x, y, force] ; voile : assombrit les bords.
  const loin = f => { if (Yh < -60) return; g.save(); g.translate(LG / 2 - cx * 14, Yh); f(); g.restore(); };
  const ciel = (...c) => { g.fillStyle = deg(Math.min(0, Yh - 190), Math.max(20, Yh), ...c); g.fillRect(-30, -10, 420, Math.max(30, Yh + 24)); };
  const monts = (c, h, k, s, val) => { const r = semis(k); g.fillStyle = c; g.beginPath(); g.moveTo(-320, 6); for (let x = -320, i = 0; x < 330; x += s, i++) { const f = z => val ? Math.min(1, Math.max(.04, (Math.abs(z) - 34) / val)) : 1; g.lineTo(x + s * .5, -h * (.45 + r() * .55) * f(x + s * .5)); g.lineTo(x + s, -h * (.12 + r() * .25) * f(x + s)); } g.lineTo(330, 6); g.fill(); };
  const rangs = (y0, y1, p, f) => { for (let y = y1; y >= Math.max(y0, cy + .6); y -= p) f(y, Math.round((y - y0) / p)); };
  const sapin = (x, y, h, c, n) => { const p = P(x, y); if (p[3] < .8 || p[0] < -90 || p[0] > 450) return; const k = p[2]; g.fillStyle = "#5A3A28"; g.fillRect(p[0] - .06 * k, p[1] - .3 * k, .12 * k, .3 * k); for (let i = 0; i < 4; i++) { const b = p[1] - (.2 + i * .21) * h * k, l = (1 - i * .21) * h * .3 * k, z = .36 * h * k; g.fillStyle = teinte(c, i * .07 - .08); g.beginPath(); g.moveTo(p[0] - l, b); g.quadraticCurveTo(p[0], b + l * .18, p[0] + l, b); g.lineTo(p[0], b - z); g.fill(); if (n) { g.fillStyle = n; g.beginPath(); g.moveTo(p[0] - l * .5, b - z * .42); g.lineTo(p[0], b - z); g.lineTo(p[0] + l * .34, b - z * .62); g.quadraticCurveTo(p[0], b - z * .5, p[0] - l * .5, b - z * .42); g.fill(); } } };
  const flocons = (t, n, a, v) => { g.fillStyle = "rgba(255,255,255," + a + ")"; for (let i = 0; i < n; i++) { const k = .5 + (i * .37 % 1), y = (i * 97 + t * 46 * k * (v || 1)) % (H - HAUT) + HAUT, x = (i * 61.7 + Math.sin(t * .8 + i) * 16 + t * 8 * k) % W; g.beginPath(); g.arc(x, y, .7 + k * 1.1, 0, 6.3); g.fill(); } };
  const guirlande = (x0, x1, y, z, n, C2, t) => { let pr = null; for (let i = 0; i <= n; i++) { const u = i / n, q = P(mel(x0, x1, u), y, z - 1.1 * 4 * u * (1 - u) * .5); if (q[3] < 1) return; if (pr) { g.strokeStyle = "rgba(20,14,50,.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(pr[0], pr[1]); g.lineTo(q[0], q[1]); g.stroke(); } pr = q; const c = C2[i % C2.length]; lueur(c, q[0], q[1], .3 * q[2], .3 * q[2], .55 + .15 * Math.sin(t * 1.4 + i)); g.fillStyle = "rgb(" + c + ")"; g.beginPath(); g.arc(q[0], q[1], Math.max(1, .055 * q[2]), 0, 6.3); g.fill(); } };
  const bat = (x0, x1, y, h, c, fen, toit, k) => { pan(c, x0, x1, y, 0, h); if (toit) { face(toit, [x0 - .3, y, h], [x1 + .3, y, h], [x1 - .4, y + 1, h + .9], [x0 + .4, y + 1, h + .9]); } const r = semis(k || 3), n = Math.max(1, Math.round((x1 - x0) / 1.1)), m = Math.max(1, Math.round(h / 1.15)), a = (x1 - x0) / n, b = h / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) pan(r() < .72 ? fen[0] : fen[1], x0 + a * (i + .28), x0 + a * (i + .72), y - .01, b * (j + .28), b * (j + .76)); };
  const LIEUX = {
    ecole: {
      glace: ["#CDE6F4", "#EAF6FC", "#F7FCFF"], ann: ["#6A45D9", "#FFFFFF", "#EC7739", "#ECD567"], bord: ["#26076D", "#5B3FBF"], tour: ["#A9BFD4", "#C6D7E6"], omb: [.2, .12, .3], voile: 0, lampes: [[-1.7, 6, 5, "255,255,255", 1], [1.7, 6, 5, "255,255,255", 1], [-1.7, 12, 5, "255,255,255", 1], [1.7, 12, 5, "255,255,255", 1], [0, 21, 3, "255,244,214", 1.6]],
      fond() { ciel("#5F7FA8", "#9DB8D2"); },
      decor() {
        pan("#B9CDE0", -8, 8, 24, 0, 6); for (let i = -3; i < 4; i++) { pan("#7C95B4", i * 2 - .8, i * 2 + .8, 23.9, 1.7, 4.6); pan("#E8F6FF", i * 2 - .7, i * 2 + .7, 23.8, 1.8, 4.5); pan("rgba(255,255,255,.7)", i * 2 - .7, i * 2 - .1, 23.7, 1.8, 4.5); }
        for (const s of [-1, 1]) { cote("#8FA9C6", s * 7, 0, 24, 0, 6); rangs(1, 22, 3, y => cote("#DDF0FB", s * 6.95, y, y + 2, 1.8, 4.2)); }
        for (let y = 21; y > cy + 1; y -= 3) { boite(-7, 7, y, y + .16, 5.4, 5.7, "#51688A", "#3E5478"); for (const x of [-1.7, 1.7]) boite(x - .55, x + .55, y - .1, y + .5, 5.2, 5.34, "#fff", "#FFFFFF"); }
        rangs(1, 21, 2.6, (y, i) => { for (const s of [-1, 1]) { boite(s * 4.2 - .5, s * 4.2 + .5, y, y + 1.9, 0, .8, "#F3F7FB", "#D3E0EC", "#BFD0E0"); const T2 = ["#EC7739", "#6A45D9", "#3E9B76", "#ECD567", "#8FC7E8"]; for (let j = 0; j < 3; j++) flacon(s * 4.2 - .3 + j * .3, y + .4, .8, .34, T2[(i + j) % 5]); } });
      },
    },
    cour: {
      glace: ["#D6E9F6", "#EDF7FD", "#FFFFFF"], ann: ["#3E9B76", "#FFFFFF", "#6A45D9", "#ECD567"], bord: ["#8A4B2A", "#C97B44"], tour: ["#DDE9F4", "#F4F9FD"], omb: [-.55, .3, .3], voile: 0, lampes: [[3.2, 26, 5.5, "255,226,160", 2.4]],
      fond() { ciel("#4F9BD9", "#9CCBEE", "#E9F3F8"); loin(() => { lueur("255,240,190", 96, -120, 90, 90, .9); g.fillStyle = "#FFFBE6"; g.beginPath(); g.arc(96, -120, 17, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.85)"; for (const [x, y, k] of [[-120, -150, 1], [20, -176, .7]]) { g.beginPath(); g.ellipse(x, y, 34 * k, 9 * k, 0, 0, 6.3); g.ellipse(x - 14 * k, y - 7 * k, 16 * k, 10 * k, 0, 0, 6.3); g.ellipse(x + 12 * k, y - 9 * k, 19 * k, 12 * k, 0, 0, 6.3); g.fill(); } }); },
      decor(t) {
        bat(-9, -2.2, 28, 6.2, "#E9D9BE", ["#5C86A8", "#FFE9A8"], "#FFFFFF", 4); bat(2.2, 9, 28, 6.2, "#E9D9BE", ["#5C86A8", "#FFE9A8"], "#FFFFFF", 9); bat(-2.4, 2.4, 27, 7.4, "#F6ECD8", ["#4E7898", "#FFE9A8"], "#FFFFFF", 6); pan("#26076D", -1, 1, 26.9, 0, 1.6); const q = P(0, 26.8, 6.4); g.fillStyle = "#2F9E68"; const c = .34 * q[2]; g.fillRect(q[0] - c * .36, q[1] - c, c * .72, c * 2); g.fillRect(q[0] - c, q[1] - c * .36, c * 2, c * .72);
        rangs(1, 23, 4.4, (y, i) => { sapin(-4.6 - i % 2 * .6, y, 2.6, "#3C7C5C", "#FFFFFF"); sapin(4.7 + i % 2 * .5, y + 1.4, 2.9, "#3C7C5C", "#FFFFFF"); sol("rgba(60,90,150,.16)", -4.4, -2.8, y - .4, y + .3); sol("rgba(60,90,150,.16)", 4.9, 6.6, y + 1, y + 1.7); });
        rangs(3, 21, 6, y => { for (const s of [-1, 1]) { const x = s * 3.25; trait("#26334F", .09, [x, y, 0], [x, y, 2.2]); const p = P(x, y, 2.3); g.fillStyle = "#FFF3C4"; g.beginPath(); g.arc(p[0], p[1], .17 * p[2], 0, 6.3); g.fill(); } });
      },
      dessus(t) { flocons(t, 26, .8, .7); },
    },
    village: {
      glace: ["#6E7CC0", "#A9B9E6", "#D6E2FA"], ann: ["#D8402B", "#FFF6E8", "#26076D", "#ECD567"], bord: ["#6B3A22", "#A9653A"], tour: ["#7D8AC8", "#B4C2EA"], omb: [.15, .1, .4], voile: .2, lampes: [[-2.6, 5, 3, "255,190,110", 1.4], [2.6, 8, 3, "255,190,110", 1.4], [-2.6, 11, 3, "255,190,110", 1.4], [2.6, 14, 3, "255,190,110", 1.4], [0, 23, 3, "255,200,120", 2.6]],
      fond() { ciel("#26235E", "#5A4C9C", "#D98BA0", "#FFCB93"); loin(() => { monts("#6E6BB0", 62, 5, 88); monts("#565399", 34, 8, 62); }); },
      decor(t) {
        const Ch = (x, y, l, h, c) => { boite(x - l, x + l, y, y + 2, 0, h, "#FFF", c, teinte(c, -.25)); face("#EAF1FF", [x - l - .3, y - .1, h - .1], [x, y - .1, h + 1.2], [x + l + .3, y - .1, h - .1]); face(teinte(c, -.2), [x - l + .1, y - .12, h - .1], [x, y - .12, h + .85], [x + l - .1, y - .12, h - .1]); for (const s of [-1, 1]) { const q = P(x + s * l * .5, y - .14, h * .5); lueur("255,190,90", q[0], q[1], .9 * q[2], .9 * q[2], .5); pan("#FFD98A", x + s * l * .5 - .28, x + s * l * .5 + .28, y - .15, h * .32, h * .7); } };
        Ch(-5.4, 25, 1.9, 2.4, "#8A4F34"); Ch(5.2, 26, 2, 2.6, "#7A4530"); Ch(0, 27, 1.7, 2.9, "#9A5B3A"); sapin(-2.9, 24, 3.8, "#2E5F55", "#E4EDFF"); sapin(2.9, 24, 3.4, "#2E5F55", "#E4EDFF");
        rangs(2, 20, 6, (y, i) => { for (const s of [-1, 1]) { const x = s * 4.5; boite(x - .8, x + .8, y, y + 1.4, 0, .9, "#C98A55", "#9A5B34", "#7E4728"); face(i % 2 ? "#D8402B" : "#6A45D9", [x - 1, y - .3, 1.9], [x + 1, y - .3, 1.9], [x + 1, y + 1.4, 2.4], [x - 1, y + 1.4, 2.4]); for (let j = 0; j < 4; j++) flacon(x - .55 + j * .36, y + .2, .9, .36, ["#EC7739", "#3E9B76", "#ECD567", "#E5B4D9"][j]); } });
        rangs(2, 20, 3, (y, i) => guirlande(-3.2, 3.2, y, 3.7, 9, ["255,206,110", "255,130,110", "150,220,255", "190,255,170"], t + i)); for (const s of [-1, 1]) rangs(2, 20, 3, y => trait("#4A2C20", .08, [s * 3.2, y, 0], [s * 3.2, y, 3.7]));
      },
      dessus(t) { flocons(t, 22, .75, .6); },
    },
    zac: {
      glace: ["#CFEFE6", "#E9FAF5", "#FFFFFF"], ann: ["#1FA98A", "#FFFFFF", "#D8402B", "#ECD567"], bord: ["#8FA6A8", "#DDE8E8"], tour: ["#BFD9D4", "#DCEDE9"], omb: [0, .06, .24], voile: 0, lampes: [[-1.5, 5, 4.2, "255,255,255", 1.5], [1.5, 5, 4.2, "255,255,255", 1.5], [-1.5, 10, 4.2, "255,255,255", 1.5], [1.5, 10, 4.2, "255,255,255", 1.5], [-1.5, 15, 4.2, "255,255,255", 1.4], [1.5, 15, 4.2, "255,255,255", 1.4], [0, 22, 2.4, "80,240,190", 1.6]],
      fond() { ciel("#DCEEEA", "#EFF9F6"); },
      decor(t) {
        for (let y = 20; y > cy; y -= 2.5) { face("#C9DDD8", [-6, y, 4.2], [6, y, 4.2], [6, y + 2.5, 4.2], [-6, y + 2.5, 4.2]); for (const x of [-3.8, -1.3, 1.3, 3.8]) face("#FFFFFF", [x - .9, y + .3, 4.19], [x + .9, y + .3, 4.19], [x + .9, y + 2.2, 4.19], [x - .9, y + 2.2, 4.19]); }
        pan("#EEF8F5", -6, 6, 22.5, 0, 4.2); pan("#1FA98A", -6, 6, 22.4, .95, 1.1); boite(-1.2, 1.2, 22.2, 22.5, 0, 3, "#A8C4BE", "#9FBAB5"); pan("#D7E8E4", -1.05, -.04, 22.1, .1, 2.85); pan("#D7E8E4", .04, 1.05, 22.1, .1, 2.85); for (const s of [-1, 1]) { const q = P(s * .55, 22, 2.05); g.fillStyle = "#5BD9B8"; g.beginPath(); g.arc(q[0], q[1], .3 * q[2], 0, 6.3); g.fill(); } const v = P(0, 22, 3.4); lueur("60,230,160", v[0], v[1], .8 * v[2], .5 * v[2], .8); pan("#17B27E", -.4, .4, 22, 3.25, 3.5);
        for (const s of [-1, 1]) { cote("#E4F2EE", s * 5, 0, 22.5, 0, 4.2); cote("#1FA98A", s * 4.98, 0, 22.5, .95, 1.08); rangs(1, 20, 4, (y, i) => { cote("#8FB3AD", s * 4.96, y, y + 2.8, 1.35, 3.1); cote("#BDE9F2", s * 4.94, y + .1, y + 2.7, 1.45, 3); }); }
        rangs(2, 20, 4, (y, i) => { for (const s of [-1, 1]) { const x = s * 3.9; boite(x - .5, x + .5, y, y + 1.5, .55, .85, "#F6FBFA", "#B7CBC8", "#A3BAB6"); for (const a of [-.42, .42]) trait("#8FA6A8", .05, [x + a, y + .05, 0], [x + a, y + .05, .6]); const p = P(x, y + .7, .85); if (p[3] > 1) { g.strokeStyle = "#7E9AA0"; g.lineWidth = .04 * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - 1.1 * p[2]); g.stroke(); g.fillStyle = ["#F5C6DF", "#FFE59A", "#C7E9F8"][i % 3]; g.strokeStyle = "#5B7A80"; g.lineWidth = 1; g.beginPath(); g.roundRect(p[0] - .17 * p[2], p[1] - 1.05 * p[2], .34 * p[2], .5 * p[2], .06 * p[2]); g.fill(); g.stroke(); } } });
      },
    },
    froid: {
      glace: ["#8FC3E6", "#C4E4F7", "#EAF7FF"], ann: ["#1E4E8C", "#EAF6FF", "#EC7739", "#ECD567"], bord: ["#51647A", "#A7B8C8"], tour: ["#7FA6C4", "#A8C6DC"], omb: [0, .1, .32], voile: .12, lampes: [[0, 4, 4, "215,240,255", 1.7], [0, 9, 4, "215,240,255", 1.7], [0, 14, 4, "215,240,255", 1.7], [0, 21.4, 3.2, "255,120,80", 1.3]],
      fond() { ciel("#1F3C5E", "#3E6A94"); },
      decor(t) {
        for (let y = 20; y > cy; y -= 4) { face("#33577D", [-6, y, 4.4], [6, y, 4.4], [6, y + 4, 4.4], [-6, y + 4, 4.4]); face("#EAF8FF", [-.5, y + .8, 4.38], [.5, y + .8, 4.38], [.5, y + 3, 4.38], [-.5, y + 3, 4.38]); }
        pan("#5C84A8", -6, 6, 22, 0, 4.4); for (let i = -5; i < 6; i++) pan("#4A7096", i - .02, i + .02, 21.98, 0, 4.4); boite(-2.6, 2.6, 21, 22, 2.2, 3.9, "#C6D5E0", "#9FB4C6");
        for (const x of [-1.6, 0, 1.6]) { const q = P(x, 20.9, 3.05), r = .62 * q[2]; g.fillStyle = "#1B2F47"; g.beginPath(); g.arc(q[0], q[1], r, 0, 6.3); g.fill(); g.save(); g.translate(q[0], q[1]); g.rotate(t * 5 + x); g.fillStyle = "#7F9BB3"; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(r * .48, 0, r * .42, r * .17, .4, 0, 6.3); g.fill(); } g.restore(); g.strokeStyle = "#D7E5F0"; g.lineWidth = 1; g.beginPath(); g.arc(q[0], q[1], r, 0, 6.3); g.arc(q[0], q[1], r * .55, 0, 6.3); g.stroke(); }
        const q = P(0, 20.8, 1.65); g.fillStyle = "#1B0F10"; g.fillRect(q[0] - .6 * q[2], q[1] - .25 * q[2], 1.2 * q[2], .5 * q[2]); lueur("255,110,70", q[0], q[1], .9 * q[2], .5 * q[2], .5); texte(g, "-20 °C", q[0], q[1] + 1, .34 * q[2], "#FF9A6A");
        const Cb = ["#D9A566", "#C98F50", "#EDEFF5", "#8FC7E8", "#E5B4D9"]; rangs(0, 19, 2.4, (y, i) => { for (const s of [-1, 1]) { const x = s * 4.3; for (const z of [.25, 1.35, 2.45]) { boite(x - .8, x + .8, y, y + 2.2, z - .08, z, "#DCE7F0", "#8CA3B8", "#8CA3B8"); for (let j = 0; j < 3; j++) boite(x - .7 + j * .48, x - .3 + j * .48, y + .1, y + 1.4, z, z + .5 + (i * 7 + j * 3 + z * 10 | 0) % 3 * .14, "#F5FAFF", Cb[(i + j + (z * 2 | 0)) % 5], teinte("#D9A566", -.25)); } for (const a of [-.82, .82]) trait("#D7E3EE", .07, [x + a, y, 0], [x + a, y, 3.4]); } });
      },
      dessus(t) { for (let i = 0; i < 5; i++) { const x = ((i * 97 + t * 9) % 520) - 80; lueur("225,243,255", x, Math.max(HAUT + 30, Yh + 34 + i % 2 * 22), 120, 20, .34); } flocons(t, 14, .55, .4); },
    },
    lac: {
      glace: ["#F2A06A", "#B08BB4", "#7E9CCB"], ann: ["#8E3B63", "#FFE9D2", "#EC7739", "#FFD75E"], bord: null, tour: ["#EBA680", "#A992C2"], omb: [0, 1.1, .34], voile: .14, lum: "#FFD9A0", mir: .4, lampes: [[0, 60, 5.2, "255,214,120", 9]],
      fond(t) { ciel("#3B2C74", "#9A4F8E", "#F0815E", "#FFD07A"); loin(() => { lueur("255,214,130", 0, -26, 150, 90, .95); g.fillStyle = "#FFF0B8"; g.beginPath(); g.arc(0, -26, 23, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,190,150,.55)"; for (const [x, y, l] of [[-90, -84, 74], [70, -104, 96], [-10, -128, 60], [120, -62, 54]]) { g.beginPath(); g.ellipse(x, y, l, 3.4, 0, 0, 6.3); g.fill(); } monts("#8A4A80", 62, 12, 58, 120); monts("#6B3570", 38, 15, 44, 90); g.fillStyle = "#4A2557"; g.beginPath(); g.moveTo(-330, 4); for (let x = -330; x < 330; x += 9) g.lineTo(x, -5 - (x * x % 97) / 11 - (Math.abs(x) < 60 ? -4 : 6)); g.lineTo(330, 4); g.fill(); }); },
      decor(t) {
        const ca = P(-5.6, 22, 0), k = ca[2]; boite(-7, -4.6, 21, 23, 0, 1.6, "#6B3A3A", "#4E2A3C", "#6A3A44"); face("#8A4B52", [-7.3, 20.8, 1.5], [-5.8, 20.8, 2.6], [-4.3, 20.8, 1.5]); pan("#FFD98A", -6.2, -5.4, 20.9, .5, 1.1); lueur("255,200,110", P(-5.8, 20.9, .8)[0], P(-5.8, 20.9, .8)[1], 1.1 * k, .9 * k, .6);
        rangs(1, 25, 3.4, (y, i) => { sapin(5.6 + i % 3 * .8, y, 3 + i % 2 * .7, "#3E2A56"); if (i % 2) sapin(-6.2 - i % 3 * .5, y, 3, "#3E2A56"); }); rangs(1, 21, 1.7, (y, i) => { for (const s of [-1, 1]) { const x = s * (3 + i * .37 % .8); for (let j = 0; j < 5; j++) { const b = Math.sin(t * .9 + i + j) * .04; trait("#7A4A3A", .025, [x + j * .07 * s, y, 0], [x + j * .1 * s + b, y, .7 + j % 3 * .16]); trait("#5A2E2A", .07, [x + j * .1 * s + b, y, .62 + j % 3 * .16], [x + j * .1 * s + b, y, .8 + j % 3 * .16]); } } });
      },
      sousGlace() { for (let i = 0; i < 26; i++) { const y = Math.max(0, cy + 1) + i * 1.05, q = P(Math.sin(i * 2.3) * .22, y), l = .75 + (i * .37 % 1) * .7; if (q[3] > 1) lueur("255,226,150", q[0], q[1], l * q[2], .13 * q[2], .75 - i * .017); } const r = semis(8); for (let i = 0; i < 15; i++) { let x = (r() - .5) * 6, y = r() * 19, a = r() * 6.3; for (let j = 0; j < 4; j++) { const x1 = x + Math.cos(a) * .7, y1 = y + Math.sin(a) * .8; trait("rgba(255,255,255,.34)", .02, [x, y, 0], [x1, y1, 0]); x = x1; y = y1; a += (r() - .5) * 1.5; } } },
    },
    nuit: {
      glace: ["#1D2A5E", "#2F4585", "#4C68AE"], ann: ["#3F7FE0", "#DCE8FF", "#EC5F39", "#FFE27A"], bord: ["#10122E", "#3A3F7C"], tour: ["#151B42", "#232C5E"], omb: [.1, .1, .5], voile: .42, lum: "#BFD6FF", mir: .42, nuit: 1, lampes: [[-3.4, 14, 4.6, "255,244,200", 1.7], [3.4, 14, 4.6, "255,244,200", 1.7], [1.2, 40, 14, "225,235,255", 5]],
      fond(t) { ciel("#070A26", "#121A4A", "#27346E"); loin(() => { const r = semis(21); for (let i = 0; i < 70; i++) { g.globalAlpha = .35 + .5 * r() + .1 * Math.sin(t * 1.2 + i); g.fillStyle = "#EAF1FF"; g.beginPath(); g.arc((r() - .5) * 430, -12 - r() * 190, .5 + r() * .9, 0, 6.3); g.fill(); } g.globalAlpha = 1; lueur("215,228,255", 82, -96, 74, 74, .55); g.fillStyle = "#F2F6FF"; g.beginPath(); g.arc(82, -96, 20, 0, 6.3); g.fill(); g.fillStyle = "rgba(150,170,215,.5)"; for (const [x, y, k] of [[76, -101, 5], [90, -91, 3.6], [84, -106, 2.6]]) { g.beginPath(); g.arc(x, y, k, 0, 6.3); g.fill(); } }); },
      decor(t) {
        bat(-10, -4, 30, 6.6, "#1B2250", ["#2C3674", "#FFD97A"], null, 12); bat(-3.6, 2.4, 32, 8, "#222B60", ["#2C3674", "#FFD97A"], null, 15); bat(3, 10, 30, 5.6, "#1B2250", ["#2C3674", "#FFD97A"], null, 18); const c = P(-.6, 31.9, 7.2), k = .32 * c[2]; lueur("70,240,160", c[0], c[1], k * 3.4, k * 3.4, .6); g.fillStyle = "#3BE79A"; g.fillRect(c[0] - k * .34, c[1] - k, k * .68, k * 2); g.fillRect(c[0] - k, c[1] - k * .34, k * 2, k * .68);
        rangs(2, 22, 4, (y, i) => { for (const s of [-1, 1]) { boite(s * 4.2 - .6, s * 4.2 + .6, y, y + 1.2, 0, .5, "#C9D6F5", "#3B4680", "#2C3568"); } });
        for (const s of [-1, 1]) { trait("#454C86", .1, [s * 3.4, 14, 0], [s * 3.4, 14, 4.6]); const q = P(s * 3.4, 14, 4.6), a = P(-1.9, 16), b = P(1.9, 16); if (q[3] > 1) { g.save(); g.globalCompositeOperation = "lighter"; const d = g.createLinearGradient(q[0], q[1], (a[0] + b[0]) / 2, a[1]); d.addColorStop(0, "rgba(255,244,200,.34)"); d.addColorStop(1, "rgba(255,244,200,.02)"); g.fillStyle = d; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.fill(); g.restore(); lueur("255,246,210", q[0], q[1], .8 * q[2], .8 * q[2], .95); } }
      },
      surGlace() { const q = P(0, T); g.save(); g.globalCompositeOperation = "lighter"; const p = P(0, T - 2.7), b = P(0, T + 2.7); lueur("150,170,255", q[0], q[1], 3.1 * q[2], (p[1] - b[1]) / 2, .5); g.restore(); },
    },
    officine: {
      glace: ["#D9B98A", "#EBDCC2", "#F8F1E4"], ann: ["#7A2E3A", "#FFF6E3", "#2F6B52", "#E9C65A"], bord: ["#4A2413", "#8A4F28"], tour: ["#8A5A34", "#A87446"], omb: [.1, .1, .34], voile: .24, lum: "#FFE2A8", lampes: [[0, 5, 3.6, "255,206,120", 2], [0, 10.5, 3.6, "255,206,120", 2], [0, 16, 3.6, "255,206,120", 1.8], [0, 22, 2.2, "255,214,150", 1.6]],
      fond() { ciel("#3A1D10", "#6B3A1E"); },
      decor(t) {
        for (let y = 21; y > cy; y -= 2.75) { face("#5A3018", [-5.4, y, 5], [5.4, y, 5], [5.4, y + 2.75, 5], [-5.4, y + 2.75, 5]); boite(-5.4, 5.4, y, y + .3, 4.7, 5, "#3C1E0E", "#7A4524"); }
        const B = ["#F2E6CC", "#3E6FA8", "#8E3B4A", "#4E8A62", "#D9A441"], bocal = (x, y, z, h, i, cot) => { const p = P(x, y, z); if (p[3] < .8 || p[0] < -20 || p[0] > 380) return; const w = h * .36 * p[2], hh = h * p[2]; g.fillStyle = B[i % 5]; g.beginPath(); g.roundRect(p[0] - w, p[1] - hh * .8, w * 2, hh * .8, w * .5); g.fill(); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(p[0] - w * .7, p[1] - hh * .7, w * .35, hh * .55); g.fillStyle = "#E9C65A"; g.fillRect(p[0] - w * .5, p[1] - hh, w, hh * .22); if (w > 3) { g.fillStyle = "#FFF9EA"; g.fillRect(p[0] - w * .75, p[1] - hh * .5, w * 1.5, hh * .22); } };
        pan("#6B3A1E", -5.4, 5.4, 23.5, 0, 5); for (let k = 0; k < 4; k++) { pan("#3F200F", -5.2, 5.2, 23.45, .4 + k * 1.1, 1.35 + k * 1.1); for (let i = 0; i < 17; i++) bocal(-4.8 + i * .6, 23.3, .42 + k * 1.1, .72, i * 3 + k); } boite(-1.3, 1.3, 22.6, 23.4, 0, 3.6, "#8A4F28", "#5A2E16"); pan("#FFE2A0", -1, 1, 22.5, .2, 3); pan("#8A4F28", -.05, .05, 22.45, .2, 3); pan("#8A4F28", -1, 1, 22.45, 1.6, 1.7);
        for (const s of [-1, 1]) { cote("#6B3A1E", s * 4.9, 0, 23.5, 0, 5); for (const z of [.5, 1.5, 2.5, 3.5]) { cote("#3F200F", s * 4.88, 0, 23.5, z, z + .85); } }
        rangs(0, 22, 1.1, (y, i) => { for (const s of [-1, 1]) for (let k = 0; k < 4; k++) bocal(s * 4.7, y, .52 + k, .7, i * 2 + k + (s > 0 ? 1 : 0)); if (i % 4 === 0) for (const s of [-1, 1]) boite(s * 4.55 - .16, s * 4.55 + .16, y - .5, y - .2, 0, 5, "#A9693A", "#9A5B30", "#7A4524"); });
        for (const y of [16, 10.5, 5]) { const p = P(0, y, 3.6); if (p[3] < 1) continue; const k = p[2]; trait("#E9C65A", .04, [0, y, 3.7], [0, y, 5]); g.strokeStyle = "#E9C65A"; g.lineWidth = Math.max(1, .06 * k); g.beginPath(); g.ellipse(p[0], p[1], .7 * k, .16 * k, 0, 0, 6.3); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5, x = p[0] + Math.cos(a) * .7 * k, z = p[1] + Math.sin(a) * .16 * k - .14 * k; lueur("255,210,120", x, z, .34 * k, .34 * k, .75); g.fillStyle = "#FFF6D8"; g.beginPath(); g.ellipse(x, z, .05 * k, .1 * k, 0, 0, 6.3); g.fill(); } }
      },
    },
    aurore: {
      glace: ["#1F5A66", "#3C7E90", "#74AFC0"], ann: ["#1E7F86", "#E2FBF4", "#B04FC0", "#FFE27A"], bord: ["#122C44", "#3B6F88"], tour: ["#28566B", "#5C93A6"], omb: [.05, .3, .42], voile: .3, lum: "#9CFFD8", mir: .4, lampes: [[-3, 50, 15, "90,255,190", 8], [4, 50, 17, "190,120,255", 7]],
      fond(t) {
        ciel("#050B22", "#0C2440", "#1C4F62"); loin(() => { const r = semis(33); g.fillStyle = "#EAF8FF"; for (let i = 0; i < 60; i++) { g.globalAlpha = .3 + r() * .6; g.beginPath(); g.arc((r() - .5) * 430, -20 - r() * 190, .5 + r() * .8, 0, 6.3); g.fill(); } g.globalAlpha = 1;
          g.save(); g.globalCompositeOperation = "lighter"; [["180,110,255", -58, 40, 4], ["70,220,230", -42, 40, 2], ["90,255,180", -24, 44, 0]].forEach(([c, y, h, f]) => { for (let x = -220; x < 220; x += 11) { const b = y + Math.sin(x * .018 + t * .16 + f) * 12 + Math.sin(x * .043 - t * .1 + f) * 5, a = .1 + .16 * (1 + Math.sin(x * .03 + t * .3 + f * 2)) / 2; lueur(c, x, b - h * .32, 15, h * .8, a); lueur(c, x, b, 15, 11, a * 1.1); } }); g.restore(); monts("#123248", 40, 19, 76); monts("#1B4A5E", 22, 23, 58); }); },
      decor(t) {
        boite(3.6, 6.6, 22, 24, 0, 1.8, "#E4F6FA", "#4A2F2A", "#3A231F"); face("#DDF2F6", [3.3, 21.8, 1.7], [5.1, 21.8, 3], [6.9, 21.8, 1.7]); face("#3E2722", [3.6, 21.75, 1.7], [5.1, 21.75, 2.7], [6.6, 21.75, 1.7]); pan("#FFD27A", 4.3, 5, 21.7, .7, 1.3); pan("#FFD27A", 5.4, 6, 21.7, .7, 1.3); const q = P(5.1, 21.7, 1); lueur("255,200,110", q[0], q[1], 1.9 * q[2], 1.2 * q[2], .6);
        rangs(1, 24, 3.7, (y, i) => { sapin(-4.8 - i % 2 * .9, y, 3 + i % 3 * .4, "#17423F", "#BFEBE4"); if (y < 19) sapin(5 + i % 2 * .9, y + 1, 2.8 + i % 2 * .6, "#17423F", "#BFEBE4"); });
        rangs(2, 20, 6, y => { for (const s of [-1, 1]) { const x = s * 3.1; boite(x - .14, x + .14, y, y + .28, 0, .42, "#5A4632", "#3A2C20"); const p = P(x, y + .14, .56); lueur("255,190,90", p[0], p[1], .55 * p[2], .55 * p[2], .8); g.fillStyle = "#FFE9B0"; g.beginPath(); g.ellipse(p[0], p[1], .07 * p[2], .12 * p[2], 0, 0, 6.3); g.fill(); } });
      },
      dessus(t) { flocons(t, 12, .6, .5); },
    },
    arene: {
      glace: ["#A8B8EE", "#D9E2FB", "#FFFFFF"], ann: ["#6A45D9", "#FFFFFF", "#EC7739", "#ECD567"], bord: ["#26076D", "#ECD567"], tour: ["#2C1670", "#43278F"], omb: [0, .1, .36], voile: .22, lampes: [[-2.4, 8, 6, "255,236,190", 1.5], [2.4, 8, 6, "215,200,255", 1.5], [-2.4, 15, 6, "215,200,255", 1.5], [2.4, 15, 6, "255,236,190", 1.5], [0, 23, 4, "255,220,120", 2]],
      fond() { ciel("#0F0636", "#26106A"); },
      decor(t) {
        const Q = ["#EC7739", "#ECD567", "#8FC7E8", "#E5B4D9", "#7BE0B0", "#FFFBF2", "#B9A6F0"];
        const spect = (x, y, z, i) => { const p = P(x, y, z); if (p[3] < 1.4 || p[0] < -12 || p[0] > 372) return; const r = .17 * p[2], s = Math.max(0, Math.sin(t * 2.2 + i * 1.7)) * r * .35 * joie; g.fillStyle = Q[i % 7]; g.beginPath(); g.ellipse(p[0], p[1] - s, r * 1.1, r * 1.2, 0, Math.PI, 0); g.fill(); g.fillStyle = "#F2C9A5"; g.beginPath(); g.arc(p[0], p[1] - r * 1.6 - s, r * .7, 0, 6.3); g.fill(); };
        for (let k = 5; k >= 0; k--) { boite(-7, 7, 22 + k, 23 + k, 0, .8 + k * .55, "#3B2387", "#24105E"); for (let i = 0; i < 22; i++) spect(-6.3 + i * .6, 22.4 + k, .8 + k * .55, i * 3 + k * 5); }
        const e = P(0, 28, 6.2), k = e[2]; g.fillStyle = "#0B0428"; g.fillRect(e[0] - 2.2 * k, e[1] - .85 * k, 4.4 * k, 1.7 * k); g.strokeStyle = Y; g.lineWidth = 1.5; g.strokeRect(e[0] - 2.2 * k, e[1] - .85 * k, 4.4 * k, 1.7 * k); texte(g, "FINALE", e[0], e[1], .95 * k, Y);
        for (const s of [-1, 1]) for (let r = 3; r >= 0; r--) { const x = s * (4 + r * .9); cote("#24105E", s * (3.6 + r * .9), 0, 22, 0, .7 + r * .6); face("#3B2387", [x - s * .4, 0, .7 + r * .6], [x + s * .5, 0, .7 + r * .6], [x + s * .5, 22, .7 + r * .6], [x - s * .4, 22, .7 + r * .6]); rangs(.4, 21, .95, (y, i) => spect(x, y + r * .3, .7 + r * .6, i * 5 + r * 3 + (s > 0 ? 2 : 0))); }
        for (const [x, y, c] of [[-2.4, 8, "255,236,190"], [2.4, 8, "215,200,255"], [-2.4, 15, "215,200,255"], [2.4, 15, "255,236,190"]]) { const q = P(x, y, 6), b = P(x * .2, 16); if (q[3] < 1) continue; g.save(); g.globalCompositeOperation = "lighter"; const d = g.createLinearGradient(q[0], q[1], b[0], b[1]); d.addColorStop(0, "rgba(" + c + ",.26)"); d.addColorStop(1, "rgba(" + c + ",0)"); g.fillStyle = d; g.beginPath(); g.moveTo(q[0] - 3, q[1]); g.lineTo(b[0] - 60, b[1]); g.lineTo(b[0] + 60, b[1]); g.lineTo(q[0] + 3, q[1]); g.fill(); g.restore(); lueur(c, q[0], q[1], .7 * q[2], .7 * q[2], .9); }
      },
    },
  };
  let joie = .4;
  function flacon(x, y, z, h, c) { const p = P(x, y, z); if (p[3] < .8 || p[0] < -20 || p[0] > 380) return; const k = p[2] * h, w = k * .3; g.fillStyle = "rgba(235,246,255,.92)"; g.beginPath(); g.roundRect(p[0] - w, p[1] - k * .72, w * 2, k * .72, w * .4); g.fill(); g.fillStyle = c; g.fillRect(p[0] - w, p[1] - k * .46, w * 2, k * .4); g.beginPath(); g.roundRect(p[0] - w * .6, p[1] - k, w * 1.2, k * .26, w * .2); g.fill(); }

  /* ----- La piste, la maison, les reflets ----- */
  function piste(L, t, s) {
    const loinY = T + 3.2, y0 = cy + .3, bas = Math.max(Yh + 10, HAUT);
    if (L.fond) L.fond(t); const G0 = deg(Math.max(HAUT, Yh), H, L.tour[0], L.tour[1]); sol(G0, -30, 30, y0, 500); if (L.decor) L.decor(t);
    const gl = deg(Math.max(HAUT - 40, P(0, loinY)[1]), H, ...L.glace); sol(gl, -LX, LX, y0, loinY);
    if (L.sousGlace) L.sousGlace();
    g.globalAlpha = .9; maison(L); g.globalAlpha = 1; if (L.surGlace) L.surGlace();
    const tr = L.nuit ? "rgba(190,210,255,.55)" : "rgba(38,7,109,.3)", lg = (c, w, y) => sol(c, -LX, LX, y - w, y + w); lg("rgba(216,64,43,.75)", .05, HOG); lg(tr, .02, T); lg(tr, .02, T + R); sol(tr, -.015, .015, y0, loinY); lg("rgba(62,155,118,.7)", .04, 0);
    // Les reflets : l'image de chaque lampe sous la glace, étirée par le poli, et un long voile clair vers le fond.
    g.save(); if (chemin([[-LX, y0], [LX, y0], [LX, loinY], [-LX, loinY]])) g.clip(); for (const [x, y, z, c, k] of L.lampes) { const q = P(x, y, -z); if (q[3] < 1 || q[1] > H + 160) continue; lueur(c, q[0], q[1], k * .85 * q[2], k * 2.6 * q[2], L.nuit ? .42 : .55); }
    const r = semis(4), h0 = Math.floor(cy); for (let i = 0; i < 90; i++) { const a = r(), b = r(), y = h0 + 1 + (b * 9 + ((-h0) % 9 + 9) % 9) % 9, q = P((a - .5) * 4.6, y); if (q[3] < 1) continue; g.fillStyle = i % 3 ? "rgba(255,255,255,.55)" : "rgba(60,90,160,.16)"; g.beginPath(); g.ellipse(q[0], q[1], .018 * q[2], .009 * q[2], 0, 0, 6.3); g.fill(); } g.restore();
    if (L.bord) for (const c of [-1, 1]) { const x = c * LX, b = c * .22; cote(L.bord[0], x, y0, loinY, 0, .2); face(L.bord[1], [x, y0, .2], [x + b, y0, .2], [x + b, loinY, .2], [x, loinY, .2]); } else for (const c of [-1, 1]) { sol("rgba(255,255,255,.75)", c * LX - .05, c * LX + .16, y0, loinY); }
    if (L.bord) boite(-LX - .2, LX + .2, loinY, loinY + .2, 0, .24, L.bord[1], L.bord[0]);
    if (s) terrain(s);
  }
  function maison(L, z) { const A = [R, 1.24, .74, .3]; A.forEach((r, i) => disque(L.ann[i], 0, T, r, z)); }
  function terrain(s) {
    for (const b of s.bosses) { const d = b.a > 0 ? 1 : -1; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const x = b.x + i * b.rx * .55, y = b.y + j * b.ry * .5, l = .13 * d; face("rgba(38,7,109,.34)", [x - l, y - .2], [x + l, y], [x - l, y + .2], [x - l * .2, y]); } const q = P(b.x, b.y), e = P(b.x, b.y - b.ry), f = P(b.x, b.y + b.ry); lueur("255,255,255", q[0] - 8 * d, q[1], b.rx * q[2], Math.max(3, (e[1] - f[1]) / 2), .4); }
    for (const n of s.neige) if (n.k > .05) { const r = semis(Math.round(n.x * 90 + n.y * 40) + 300); g.globalAlpha = Math.min(1, n.k * 1.3); for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * n.r * .7, k = n.r * (.32 + r() * .22) * (.6 + .4 * n.k), x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d; disque("rgba(90,120,190,.3)", x + .04, y - .05, k); disque(i % 2 ? "#FFFFFF" : "#EEF4FF", x, y, k); } g.globalAlpha = 1; }
  }

  /* ================= La partie à l'écran ================= */
  const TENIR = 430, pince = borne, pl = (n, m) => n + " " + m + (n > 1 ? "s" : "");
  const BL = "rgba(38,7,109,.88)";
  const pilule = (x, y, l, h, c, bord) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, l, h, Math.min(h / 2, 14)); g.fill(); if (bord) { g.strokeStyle = bord; g.lineWidth = 2; g.stroke(); } };
  const large = (t, px) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; return g.measureText(t).width; };
  // Trois couleurs, partout les mêmes, chacune doublée d'une forme : vert, le geste juste (cran et symbole) ; orange, moyen ; rouge, la faute (hachures).
  const VERT = "#35C27F", ORANGE = "#F29A3C", ROUGE = "#E0483A", FOND_ARC = "rgba(38,7,109,.9)";
  const arcG = (x, y, r, l, a, b, c) => { if (b - a < .004) return; g.strokeStyle = c; g.lineWidth = l; g.lineCap = "butt"; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  const hachures = (x, y, r, l, a, b) => { g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = 1.4; for (let v = a + .05; v < b - .02; v += .1) { g.beginPath(); g.moveTo(x + Math.cos(v) * (r - l / 2), y + Math.sin(v) * (r - l / 2)); g.lineTo(x + Math.cos(v + .05) * (r + l / 2), y + Math.sin(v + .05) * (r + l / 2)); g.stroke(); } };
  const cran = (x, y, r, l, a) => { g.strokeStyle = C; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - l / 2 - 2), y + Math.sin(a) * (r - l / 2 - 2)); g.lineTo(x + Math.cos(a) * (r + l / 2 + 3), y + Math.sin(a) * (r + l / 2 + 3)); g.stroke(); };
  const curseur = (x, y, r, l, a) => { const c = Math.cos(a), s = Math.sin(a); g.strokeStyle = N; g.lineWidth = 6.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x + c * (r - l * .85), y + s * (r - l * .85)); g.lineTo(x + c * (r + l * .85), y + s * (r + l * .85)); g.stroke(); g.strokeStyle = C; g.lineWidth = 3.4; g.stroke(); g.lineCap = "butt"; };
  // Le poids, en arc autour de la pierre : u de 0 (à gauche) à 1 (à droite). Les zones suivent la vitesse de la glace ; la sortie n'est verte que s'il y a une pierre à sortir.
  const A1 = Math.PI * .93, A2 = Math.PI * 2.07, angU = u => mel(A1, A2, pince(u, 0, 1));
  function jauge(s, x, y, r, l, u, vif, sortie, maisonOk) {
    const ud = d => uDe(Math.sqrt(2 * A0 * s.p.mu * Math.max(1, d))), z = (a, b, c) => arcG(x, y, r, l, angU(a), angU(b), c), h = (a, b) => hachures(x, y, r, l, angU(a), angU(b)), gd = ud(HOG + .4), m0 = ud(T - .8), m1 = ud(T + .8), fin = ud(FIN);
    g.globalAlpha = vif ? 1 : .82; arcG(x, y, r, l + 5, A1 - .05, A2 + .05, FOND_ARC); z(0, gd, ROUGE); h(0, gd); z(gd, fin, ORANGE); z(fin, .78, ROUGE); h(fin, .78); if (maisonOk) { z(m0, m1, VERT); cran(x, y, r, l, angU(ud(T))); } z(.78, 1, sortie ? VERT : ROUGE); if (sortie) cran(x, y, r, l, angU(.89)); else h(.78, 1);
    const R2 = r + l * .5 + r * .19, ps = a => [x + Math.cos(a) * R2, y + Math.sin(a) * R2], k = r / 62; if (maisonOk) { const q = ps(angU(ud(T))); for (const [c, q2] of [[N, 8.5], ["#FFFBF2", 7], ["#6A45D9", 5.4], ["#FFFBF2", 3.6], [VERT, 2]]) { g.fillStyle = c; g.beginPath(); g.arc(q[0], q[1], q2 * k, 0, 6.3); g.fill(); } }
    if (sortie) { const q = ps(angU(.89)); g.fillStyle = N; g.beginPath(); g.arc(q[0], q[1], 8.5 * k, 0, 6.3); g.fill(); g.strokeStyle = C; g.fillStyle = C; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(q[0] - 4.5 * k, q[1] + 4 * k); g.lineTo(q[0] + 1.5 * k, q[1] - 2 * k); g.stroke(); g.beginPath(); g.moveTo(q[0] + 5 * k, q[1] - 5 * k); g.lineTo(q[0] + 4 * k, q[1] + 2 * k); g.lineTo(q[0] - 2 * k, q[1] - 4 * k); g.fill(); }
    g.globalAlpha = 1; if (u != null) curseur(x, y, r, l, angU(u));
    PharmacoSocle.picto(g, "force", x + Math.cos(A1) * r - (k < 1 ? 19 : 0), y + Math.sin(A1) * r + (k < 1 ? -5 : 18), k < 1 ? 13 : 14, C, { vif, fond: true });   // au pied de l'arc : la force du lancer
  }
  // Pendant la glisse : le souffle à gauche de la pierre, le rythme du balai dessous (vert de deux à cinq coups par seconde).
  function arcsGlisse(s, x, y, r) {
    const l = 9, a = Math.PI * .98, b = Math.PI * 1.46, c = s.souffle < .22 ? ROUGE : s.souffle < .5 ? ORANGE : VERT; arcG(x, y, r, l + 5, a - .06, b + .06, FOND_ARC); arcG(x, y, r, l, a, mel(a, b, Math.max(.03, s.souffle)), c); cran(x, y, r, l, mel(a, b, .22)); if (s.souffle < .22) hachures(x, y, r, l, a, mel(a, b, s.souffle));
    const d = Math.PI * .86, e = Math.PI * .14, f = v => mel(d, e, Math.min(1, v / 9)), zz = (v, w, k) => arcG(x, y, r, l, f(w), f(v), k); arcG(x, y, r, l + 5, e - .06, d + .06, FOND_ARC); zz(0, 1.8, "#7C84A8"); zz(1.8, 5, VERT); zz(5, 6.4, ORANGE); zz(6.4, 9, ROUGE); hachures(x, y, r, l, f(9), f(6.4)); cran(x, y, r, l, f(3.4)); curseur(x, y, r, l, f(s.cad));
    PharmacoSocle.picto(g, "souffle", x + Math.cos(Math.PI * 1.22) * (r + 18), y + Math.sin(Math.PI * 1.22) * (r + 18), 14, C, { vif: s.souffle < .3, fond: true }); PharmacoSocle.picto(g, "rythme", x + Math.cos(Math.PI * .05) * (r + 2), y + Math.sin(Math.PI * .05) * (r + 2), 14, C, { vif: s.cad > 5, fond: true });
  }
  const badge = (x, y, m, u) => { const t = "x" + String(m).replace(".", ","), k = 1 + .5 * Math.max(0, u), c = m >= 3 ? Y : m > 1 ? VERT : "#FFFBF2"; g.save(); g.translate(x, y); g.scale(k, k); const l = large(t, 17) + 16; g.fillStyle = c; g.strokeStyle = N; g.lineWidth = 2.6; g.beginPath(); g.roundRect(-l / 2, -13, l, 26, 9); g.fill(); g.stroke(); texte(g, t, 0, 1, 17, N); g.restore(); };
  const fleche = (x, y, s, c, k) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3.4 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 8 * s * k, y + 10 * k); g.quadraticCurveTo(x - 7 * s * k, y - 5 * k, x + 4 * s * k, y - 6 * k); g.stroke(); g.beginPath(); g.moveTo(x + 12 * s * k, y - 6 * k); g.lineTo(x + 3 * s * k, y - 12 * k); g.lineTo(x + 3 * s * k, y); g.closePath(); g.fill(); };
  function pointille(L, c, w, t, part) {                                       // la ligne de visée, posée sur la glace
    if (!L || L.length < 2) return; let d = -(t * 1.4 % 1); const n = Math.max(2, Math.round(L.length * (part || 1))); g.lineCap = "round";
    for (let i = 1; i < n; i++) { const a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, k0 = Math.ceil(l / .25); for (let k = 0; k < k0; k++) { const m = ((d + l * k / k0) % 1 + 1) % 1; if (m > .5) continue; const u = k / k0, v = (k + 1) / k0; g.globalAlpha = Math.min(1, (n - i) / 5); trait(c, w * 1.6, [mel(a[0], b[0], u), mel(a[1], b[1], u), 0], [mel(a[0], b[0], v), mel(a[1], b[1], v), 0]); } d += l; } g.globalAlpha = 1; g.lineCap = "butt";
  }
  function repere(x, y, c, t) { const p = P(x, y), i = incDe({ x, y }), r = RS * p[2] * 1.15; if (p[3] < 1) return; g.save(); if (r > 15) g.setLineDash([r * .5, r * .3]); g.lineDashOffset = -t * 12; for (const [k, l] of [[N, 4.6], [c, 2.6]]) { g.strokeStyle = k; g.lineWidth = l; g.beginPath(); g.ellipse(p[0], p[1], r, r * Math.max(.3, i), 0, 0, 6.3); g.stroke(); } g.restore(); g.fillStyle = c; g.globalAlpha = .3; g.beginPath(); g.ellipse(p[0], p[1], r, r * Math.max(.3, i), 0, 0, 6.3); g.fill(); g.globalAlpha = 1; }

  function jouer(el, opt) {
    const n = Math.max(0, opt.niveau | 0), { cv, ctx, liberer } = monter(el, H), s = creer(n, 1 + Math.floor(Math.random() * 1e9), opt.memoire, opt.elan), p = s.p, L = LIEUX[p.lieu], A = p.adv ? ADV[p.adv] : null, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)"), tactile = mm("(pointer: coarse)");
    cv.style.touchAction = "none"; cv.style.outline = "none"; cv.setAttribute("aria-label", "Curling : flèches pour viser, haut ou bas pour l'effet, espace tenu puis lâché pour lancer, gauche et droite en alternance pour balayer. Jauges : la force du lancer en arc autour de la pierre ; pendant la glisse, le souffle à gauche, le rythme du balai dessous.");
    const cAdv = A ? A.c : "#D8402B", fondT = document.createElement("canvas"); let fini = false, t = 0, lent = 0, leger = false, hate = false, mot = null, doigt = null, brosse = 0, cote2 = 1, capX = 0, dernierFond = -9, cleFond = "", chocsV = [], eclats = [], traces = new Map(), ligne = null, cleL = "", ann = null, multAv = s.mult, multT = 9, vuAdv = false, juste = 9; const vu = s.mem.vu = s.mem.vu || {};   // aides déjà comprises : elles ne reviennent pas
    const cam = { x: 0, y: T - 5.4, z: 7.4, ly: T - .3 }, DEPART = { x: 0, y: -5.2, z: 4.4, ly: 10 }, MAISON = { x: 0, y: T - 5.6, z: 7.2, ly: T + .35 }, LARGE = { x: 0, y: T - 8.4, z: 7.4, ly: T - .4 };
    const vue = () => { const q = s.q; if (s.phase === "vise" || s.phase === "tient") return DEPART; if (s.phase === "intro") return s.t > .25 || calme ? DEPART : MAISON; if (s.phase === "pense") return LARGE; if (s.phase === "glisse" && q) { if (q.eq === 1) return q.y > T - 5 ? MAISON : LARGE; if (q.touche) return MAISON; const av = q.y + q.vy * .1, u = doux((q.y - (T - 6.1)) / 4.5), a = { x: q.x * .6, y: av - 4.5, z: 3.2, ly: av + 8.2 }; if (calme || leger) return q.y < 6.5 ? DEPART : MAISON;   // mouvement réduit ou appareil lent : deux plans fixes, le décor est gardé
      return { x: mel(a.x, 0, u), y: mel(a.y, MAISON.y, u), z: mel(a.z, MAISON.z, u), ly: mel(a.ly, MAISON.ly, u) }; } return MAISON; };
    const dire = (m, d, k, du) => { mot = { m, d, k, t: 0, du: du || 1.25 }; };
    function evenements() {
      for (const e of s.ev) {
        if (e.t === "choc") { if (e.v > .4) vib("coup"); chocsV.push({ x: e.x, y: e.y, t: 0, f: Math.min(1, e.v / 5) }); if (!calme) for (let i = 0; i < Math.min(12, 3 + e.v * 2); i++) { const a = Math.random() * 6.3, v = .5 + Math.random() * e.v * .5; eclats.push({ x: e.x, y: e.y, z: .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v + .4, vz: .8 + Math.random() * 1.6, t: 0 }); } }
        else if (e.t === "mot") { if (e.m) dire(e.m, e.d, e.k); vib(e.k === "or" ? "bravo" : e.k === "rate" ? "rate" : e.k === "adv" ? "coup" : "ok"); joie = e.k === "or" ? 1.4 : .5; if (e.k === "or" && e.x != null) ann = { x: e.x, y: e.y, t: 0 }; }
        else if (e.t === "bout" && p.genre === "match" && p.bouts > 1) dire("Bout " + (e.n + 1), s.marteau ? "Dernière pierre : " + A.nom : "Vous avez la dernière pierre", "info", 1.3);
        else if (e.t === "bout" && p.genre === "match") dire(A.nom, A.mot, "info", 1.3);
        else if (e.t === "departage") dire("Égalité !", "Une pierre chacun, la plus proche gagne", "or", 1.6);
        else if (e.t === "compte") { const c = e.c; vib(c.eq === 0 ? "bravo" : "tic"); dire(!c.n ? "Bout nul" : c.eq ? pl(c.n, "point") + " pour l'adversaire" : c.vole ? "Bout volé !" : pl(c.n, "point") + " pour vous", !c.n ? "La dernière pierre reste au même camp" : c.vole ? pl(c.n, "point") + ", sans la dernière pierre" : c.vol2 ? "Bout volé par " + A.nom : "", c.eq === 0 && c.n ? "or" : "info", 1.8); joie = c.eq === 0 ? 1.5 : .4; }
        else if (e.t === "juste") { vib("ok"); juste = 0; }
        else if (e.t === "bref") dire("Tenez plus longtemps", "Lâchez quand la jauge est dans le vert", "info", 1.2);
        else if (e.t === "part") { traces.clear(); if (!e.eq) vib("tic"); }
        else if (e.t === "score" && opt.onScore) try { opt.onScore(score(s)); } catch (x) {}
      } s.ev.length = 0;
    }
    /* ----- Dessin ----- */
    function fondFixe() {                                                      // caméra immobile : le décor est gardé quelques images ; elle suit : il est redessiné
      const cle = [cam.x, cam.y, cam.z, cam.ly].map(v => v.toFixed(3)).join(); cadrer(cam.x, cam.y, cam.z, cam.ly);
      if (fondT.width !== cv.width || fondT.height !== cv.height) { fondT.width = cv.width; fondT.height = cv.height; dernierFond = -9; }
      if (cle !== cleFond || t - dernierFond > (calme ? .5 : leger ? .3 : .09)) { g = fondT.getContext("2d"); g.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); piste(L, calme ? 1.3 : t, s); cleFond = cle; dernierFond = t; }
      g = ctx; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fondT, 0, 0); g.restore();
    }
    function scene() {
      LG = W; F = 560; YC = 285; g = ctx; fondFixe(); const moi = s.phase === "vise" || s.phase === "tient", q = s.q, op = { omb: L.omb, lum: L.lum, mir: L.mir }, Z = [];
      g.lineCap = "butt"; for (const [z, T2] of traces) for (let i = 1; i < T2.length; i++) trait(z.eq ? "rgba(255,255,255,.4)" : L.nuit || p.lieu === "aurore" ? "rgba(170,140,255,.5)" : "rgba(124,92,224,.42)", z.eq ? .06 : .09, [...T2[i - 1], 0], [...T2[i], 0]);
      if (moi) {
        const cle = s.xv.toFixed(3) + s.e + s.P.length + s.lance; if (cle !== cleL) { cleL = cle; const mu2 = 2 * A0 * p.mu, D = Math.hypot(T, s.xv); ligne = { m: predire(s, partir(s, s.xv, s.e, Math.sqrt(mu2 * D)), { trace: true, choc: true }).L, f: predire(s, partir(s, s.xv, s.e, vDe(.88)), { trace: true, choc: true }).L }; }
        const part = p.fant ? 1 : .5, cible2 = s.P.some(z => z.eq === 1 && dedans(z)); if (cible2) pointille(ligne.f, "#EC7739", .035, calme ? 0 : t, part); if (p.genre !== "sortie") pointille(ligne.m, L.nuit ? "#9FE8FF" : "#2C1BB0", .045, calme ? 0 : t, part);
        if (s.phase === "tient" && p.fant) { const r = predire(s, partir(s, s.xv, s.e, vDe(s.u)), { choc: true }); if (!r.court) repere(r.x, Math.min(r.y, FIN + .5), r.contact ? "#EC7739" : r.hors ? "#9AA2BD" : Y, t); }
      }
      if (s.phase === "glisse" && q.eq === 0 && !q.touche && !q.hors && p.fant) { const r = predire(s, q, { choc: true }); repere(r.x, Math.min(r.y, FIN + .5), r.contact ? "#EC7739" : r.hors ? "#9AA2BD" : Y, t); }
      for (const c of chocsV) { const u = c.t / .5; if (u < 1) { g.globalAlpha = (1 - u) * .8 * c.f; const o = P(c.x, c.y, .1), i = incDe(c); g.strokeStyle = "#FFFFFF"; g.lineWidth = 3 * (1 - u); g.beginPath(); g.ellipse(o[0], o[1], (.25 + u * .8) * o[2], (.25 + u * .8) * o[2] * i, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; if (!calme) lueur("255,244,210", o[0], o[1], .8 * o[2], .6 * o[2], (1 - u) * .7 * c.f); } }
      if (ann && !calme) { const u = ann.t / 1.1; if (u < 1) { const o = P(ann.x, ann.y); lueur("255,220,120", o[0], o[1], (1 + u) * 1.3 * o[2], (1 + u) * o[2], .8 * (1 - u) * Math.min(1, ann.t * 8)); } }
      // Tout ce qui tient debout, du fond vers le joueur.
      for (const z of s.P) { if (z.hors && z.fuite > .6) continue; Z.push([z.y, () => { if (z.hors) g.globalAlpha = Math.max(0, 1 - (z.fuite || 0) / .6); unePierre(z, z.eq ? cAdv : MOI, { ...op, logo: !z.eq }); g.globalAlpha = 1; }]); }
      if (moi) Z.push([0, () => { const f = { x: 0, y: s.phase === "tient" ? -.18 * Math.sin(Math.min(1.57, s.tenu * 3)) : 0, rot: .5 * s.e + (s.phase === "tient" ? s.tenu * s.e * .5 : 0) }, o = P(0, f.y), r = RS * o[2]; if (s.phase === "vise") { const b = calme ? .5 : (t * .9) % 1; g.globalAlpha = 1 - b; g.strokeStyle = Y; g.lineWidth = 3; g.beginPath(); g.ellipse(o[0], o[1] - 4, r * (1.25 + b * .6), r * (1.25 + b * .6) * .62, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; } unePierre(f, MOI, { ...op, logo: true }); }]);
      const eqC = s.tour && s.tour.eq, cc = moi || !eqC ? "#7C5CE0" : cAdv, kx = moi ? capX : 1.95, ky = moi ? T + .75 : T + 2.45; Z.push([ky, () => { const o = P(kx + (moi ? .3 : 0), ky); if (o[3] > 1) { meeple(o[0], o[1], o[2], { c: cc, saut: mot && mot.k === "or" && !calme ? Math.abs(Math.sin(t * 9)) * .16 : 0 }); if (!moi) { const h = P(kx + .28, ky - .1, .5); balai([h[0] + .12 * o[2], o[1]], h, o[2], cc); } } }]);
      if (moi) Z.push([T - .01, () => { const a = P(s.xv, T), b = P(s.xv + .16, T + .55, .75); balai([a[0], a[1]], b, a[2] * 1.5, "#EC7739"); g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 1.6; const u = calme ? 0 : Math.sin(t * 5) * 2.5; g.beginPath(); g.moveTo(a[0], a[1] - 9 + u); g.lineTo(a[0] - 7, a[1] - 20 + u); g.lineTo(a[0] + 7, a[1] - 20 + u); g.closePath(); g.fill(); g.stroke(); }]);
      if (s.phase === "glisse" && !q.touche && !q.hors && q.y < FIN - .6 && Math.hypot(q.vx, q.vy) > .25) Z.push([q.y + .45, () => {
        const c = q.eq ? cAdv : "#7C5CE0", actif = q.eq ? q.y > 6 && s.p.genre === "match" && q.y < 14 : s.cad > 1, b = q.eq ? (actif ? Math.sin(t * 13) : 0) : brosse, sx = q.x + cote2 * .82, o = P(sx, q.y + .42), tete = P(q.x + b * .17 + (actif ? 0 : cote2 * .34), q.y + (actif ? .42 : .6), actif ? 0 : .22), main = P(sx - cote2 * .2, q.y + .42, .46);
        meeple(o[0], o[1], o[2], { c, penche: -cote2 * (actif ? .24 + b * .04 : .06) }); balai([tete[0], tete[1]], [main[0] + cote2 * .2 * o[2], main[1] - .12 * o[2]], o[2], c);
        if (!q.eq && s.eff > .3 && !calme) { g.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 5; i++) { const w = (t * 3 + i * .37) % 1; g.globalAlpha = 1 - w; g.beginPath(); g.arc(tete[0] + (i - 2) * .07 * o[2] * (1 + w), tete[1] - w * .16 * o[2], .02 * o[2] * (1 + w), 0, 6.3); g.fill(); } g.globalAlpha = 1; }
        if (!q.eq && (s.cad > 5.4 || s.epuise)) { g.fillStyle = "#6CC7F2"; g.strokeStyle = N; g.lineWidth = 1; for (let i = 0; i < 2; i++) { const w = calme ? .4 : (t * 1.8 + i * .5) % 1; g.beginPath(); g.ellipse(o[0] + (i ? 1 : -1) * .3 * o[2], o[1] - (1 + w * .25) * o[2], .035 * o[2], .055 * o[2], 0, 0, 6.3); g.fill(); g.stroke(); } }
      }]);
      Z.sort((a, b) => b[0] - a[0]).forEach(z => z[1]());
      g.fillStyle = "rgba(255,255,255,.95)"; for (const e of eclats) { const o = P(e.x, e.y, e.z); if (o[3] < 1) continue; g.globalAlpha = Math.max(0, 1 - e.t / .7); g.beginPath(); g.arc(o[0], o[1], .03 * o[2], 0, 6.3); g.fill(); } g.globalAlpha = 1;
      if (s.phase === "compte" && s.compte) s.compte.L.forEach((z, i) => { const u = doux(s.t * 2.2 - i * .4); if (u <= 0) return; const a = P(0, T), b = P(z.x, z.y), o = P(z.x, z.y, .5); g.strokeStyle = Y; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(mel(a[0], b[0], u), mel(a[1], b[1], u)); g.stroke(); g.setLineDash([]); g.fillStyle = s.compte.eq ? cAdv : MOI; g.strokeStyle = C; g.lineWidth = 2.4; g.beginPath(); g.arc(o[0], o[1] - 14, 13 * u, 0, 6.3); g.fill(); g.stroke(); if (u > .7) texte(g, String(i + 1), o[0], o[1] - 13, 15, C); });
      if (L.dessus && !leger && !calme) L.dessus(t);
      if (L.voile) { const v = g.createRadialGradient(180, 330, 150, 180, 330, 420); v.addColorStop(0, "rgba(6,4,30,0)"); v.addColorStop(1, "rgba(6,4,30," + L.voile * 1.6 + ")"); g.fillStyle = v; g.fillRect(0, HAUT, W, H - HAUT); }
    }
    function plan2() {                                                         // la maison vue du dessus, pendant la visée et la glisse
      const x = W - 98, y = HAUT + 8, l = 90, h = 104, k = 17, X = v => x + l / 2 + v * k, Z = v => y + h - (v - (T - 3.7)) * k; g.save(); g.beginPath(); g.roundRect(x, y, l, h, 10); g.fillStyle = L.nuit || p.lieu === "aurore" ? "#33508F" : "#EAF3FB"; g.fill(); g.clip();
      [R, 1.24, .74, .3].forEach((r, i) => { g.fillStyle = L.ann[i]; g.beginPath(); g.arc(X(0), Z(T), r * k, 0, 6.3); g.fill(); }); g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, Z(T)); g.lineTo(x + l, Z(T)); g.moveTo(X(0), y); g.lineTo(X(0), y + h); g.stroke();
      const moi = s.phase === "vise" || s.phase === "tient"; if (moi && ligne) { const tr = (T2, c) => { g.strokeStyle = c; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); T2.forEach((a, i) => i ? g.lineTo(X(a[0]), Z(a[1])) : g.moveTo(X(a[0]), Z(a[1]))); g.stroke(); g.setLineDash([]); }; if (p.fant) { if (s.P.some(z => z.eq === 1 && dedans(z))) tr(ligne.f, "#EC7739"); if (p.genre !== "sortie") tr(ligne.m, "#2C1BB0"); } g.fillStyle = "#EC7739"; g.strokeStyle = N; g.lineWidth = 1.2; g.beginPath(); g.roundRect(X(s.xv) - 5, Z(T) - 2.6, 10, 5.2, 2); g.fill(); g.stroke(); }
      for (const z of s.P) { if (z.hors) continue; g.fillStyle = z.eq ? cAdv : MOI; g.strokeStyle = C; g.lineWidth = 1.5; g.beginPath(); g.arc(X(z.x), Z(z.y), RS * k * 1.05, 0, 6.3); g.fill(); g.stroke(); }
      if (p.fant) { let r = null; if (s.phase === "tient") r = predire(s, partir(s, s.xv, s.e, vDe(s.u)), { choc: true }); else if (s.phase === "glisse" && !s.q.touche) r = predire(s, s.q, { choc: true }); if (r) { g.strokeStyle = N; g.lineWidth = 3.4; g.beginPath(); g.arc(X(r.x), Z(r.y), 5, 0, 6.3); g.stroke(); g.strokeStyle = r.contact ? "#EC7739" : Y; g.lineWidth = 1.8; g.stroke(); } }
      g.restore(); g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.roundRect(x, y, l, h, 10); g.stroke();
    }
    function bandeau() {
      g.fillStyle = N; g.fillRect(0, 0, W, HAUT); const reste = [...(s.phase === "vise" || s.phase === "tient" || s.phase === "pense" ? [s.tour] : []), ...s.file], pion = (x, y, f, r) => { g.fillStyle = f.eq ? cAdv : f.pilon ? V : "#8E6BE8"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke(); };
      if (p.genre === "match") {
        g.fillStyle = "rgba(142,107,232,.4)"; g.beginPath(); g.roundRect(6, 6, 108, 46, 10); g.fill(); const tr = s.tour && /vise|tient|pense|glisse/.test(s.phase) ? s.tour.eq : -1; if (tr === 0) { g.strokeStyle = Y; g.lineWidth = 2.4; g.stroke(); } meeple(27, 47, 38, { c: "#8E6BE8" }); texte(g, "Vous", 48, 17, 12.5, C, "left"); texte(g, String(s.sc[0]), 98, 31, 27, Y);
        g.globalAlpha = .4; g.fillStyle = cAdv; g.beginPath(); g.roundRect(W - 114, 6, 108, 46, 10); g.fill(); g.globalAlpha = 1; if (tr === 1) { g.strokeStyle = Y; g.lineWidth = 2.4; g.stroke(); } portrait(p.adv, W - 27, 33, 1.12); texte(g, String(s.sc[1]), W - 98, 31, 27, Y); texte(g, A.nom.split(" ").pop(), W - 44, 15, large(A.nom.split(" ").pop(), 11.5) > 56 ? 9.5 : 11.5, C, "right");
        texte(g, s.dep ? "Départage" : p.bouts > 1 ? "Bout " + Math.min(p.bouts, s.bout + 1) + " sur " + p.bouts : "Bout unique", 180, 16, 13, C); const m = reste.length, e = Math.min(14, 116 / Math.max(1, m)); reste.forEach((f, i) => pion(180 + (i - (m - 1) / 2) * e, 38, f, i === 0 ? 6 : 4.6));
      } else {
        texte(g, "Pierre " + Math.min(p.pierres, s.lance + (/glisse|pose|fin/.test(s.phase) ? 0 : 1)) + " sur " + p.pierres, 12, 18, 14, C, "left"); reste.forEach((f, i) => pion(20 + i * 16, 40, f, i === 0 ? 6.4 : 5)); texte(g, s.pts + " / " + p.but, W - 12, 19, 20, s.pts >= p.but ? "#7BE0B0" : Y, "right"); const l = 190, x = W - 12 - l; g.fillStyle = "rgba(255,251,242,.2)"; g.beginPath(); g.roundRect(x, 36, l, 9, 4.5); g.fill(); g.fillStyle = s.pts >= p.but ? "#7BE0B0" : Y; g.beginPath(); g.roundRect(x, 36, Math.max(9, l * Math.min(1, s.pts / (p.but * 1.6))), 9, 4.5); g.fill(); g.fillStyle = C; g.fillRect(x + l / 1.6 - 1, 32, 2.4, 17);
      }
    }
    const gs = PharmacoSocle.gestes(opt.memoire, opt.niveau); // le geste attendu, au premier niveau et au premier essai
    const mini = (m, c, x, y) => { const l = large(m, 15) + 22, X = pince(x, l / 2 + 6, W - l / 2 - 6); pilule(X - l / 2, y - 14, l, 28, BL, c); texte(g, m, X, y + 1, 15, c); };
    function commandes() {
      const vise = s.phase === "vise", q = s.q, brosse0 = s.phase === "glisse" && q && q.eq === 0 && !q.touche && !q.hors && !q.office && q.y < T - 3;
      { const a = P(0, 0), b = q && P(q.x, q.y); gs(g, "tenir", vise && vu.viser && !mot, 284, a[1] - 22, 16); gs(g, "lacher", s.phase === "tient", 284, a[1] - 22, 16); gs(g, "cotes", brosse0, b ? pince(b[0], 70, W - 70) + (b[0] < 102 ? 92 : -88) : 0, b ? Math.min(b[1] - 8, H - 72) + 2 : 0, 16); }
      if (vise || s.phase === "tient") {
        const o = P(0, 0), x = o[0], y = o[1] - 8;
        for (const v of [-1, 1]) { const x = v < 0 ? 8 : W - 82, on = s.e === v; g.globalAlpha = vise ? 1 : .4; pilule(x, H - 50, 74, 42, on ? Y : BL, on ? N : V); fleche(x + 37, H - 28, v, on ? N : V, 1); g.globalAlpha = 1; }
        jauge(s, x, y, 64, 13, vise ? null : s.u, !vise, cibleSortie(s), p.genre !== "sortie"); badge(x + 104, y + 20, s.mult, calme ? 0 : 1 - multT / .3);
        if (vise && !mot) {                                                     // deux aides, chacune jusqu'au premier geste réussi
          if (!vu.viser) { const u = calme ? 0 : Math.sin(t * 2.4) * 26; mini("Glissez", C, 180, 378); g.strokeStyle = N; g.lineWidth = 2.4; g.fillStyle = "rgba(255,251,242,.95)"; g.beginPath(); g.arc(180 + u, 350, 9.5, 0, 6.3); g.fill(); g.stroke(); }
          else if (!vu.tenir) mini("Tenez la pierre", Y, 180, H - 29); }
        if (!vise && !vu.tenir) mini("Lâchez dans le vert", VERT, 180, H - 29); if (s.reste < 5) mini("Encore " + Math.ceil(s.reste) + " s", "#FFB08A", 180, 330);
      } else if (s.phase === "glisse" && q.eq === 0 && !q.touche && !q.hors && !q.office) {
        const o = P(q.x, q.y), r = 60, x = pince(o[0], 70, W - 70), y = Math.min(o[1] - 8, H - r - 12), pres = q.y > T - 3; g.globalAlpha = pres ? .4 : 1; arcsGlisse(s, x, y, r); if (!pres) badge(x - 78, y + 34, s.mult / (s.souffle < .22 ? 2 : 1), calme ? 0 : 1 - multT / .3); g.globalAlpha = 1;   // près de la maison, les arcs s'estompent : on regarde les pierres
        const pr = predire(s, q); let m = "", k = C; if (s.epuise) { m = "À bout de souffle"; k = "#FF9A7A"; } else if (s.cad > 5.6) { m = "Doucement !"; k = "#FF9A7A"; } else if (juste < .8) { m = "Bon poids !"; k = VERT; } else if (s.eff > .5) { m = "Bon rythme"; k = VERT; } else if (p.fant && !pr.contact && pr.y < T - .35 && p.genre !== "sortie") { m = "Balayez !"; k = Y; } if (m && (!pres || k !== VERT)) mini(m, k, x - 62, y - r - 22);
      } else if ((s.phase === "pense" || s.phase === "glisse" && q.eq === 1) && !vu.adv) mini(s.tour && s.tour.pilon ? "Pilon lance : au balai !" : "Appuyez pour accélérer", C, 180, H - 29); else if (s.phase === "pense" && s.tour.pilon) mini("Pilon lance : au balai !", V, 180, H - 29);
    }
    function panneau() {
      if (!mot) return; const u = calme ? 1 : Math.min(1, mot.t / .14), f = Math.min(1, (mot.du - mot.t) / .25), or = mot.k === "or", c = or ? "#EC7739" : mot.k === "rate" ? "#FFFBF2" : N, tx = or ? N : mot.k === "rate" ? "#B5341F" : Y, px = large(mot.m, 25) > 270 ? 19 : 25, l = Math.max(large(mot.m, px), mot.d ? large(mot.d, 13.5) : 0) + 40, h = mot.d ? 66 : 48;
      g.save(); g.globalAlpha = Math.max(0, f); g.translate(180, s.phase === "vise" || s.phase === "tient" ? 262 : 112); const k = calme ? 1 : 1 + .35 * (1 - u); g.scale(k, k); g.fillStyle = c; g.beginPath(); g.roundRect(-l / 2, -h / 2, l, h, 16); g.fill(); g.strokeStyle = mot.k === "rate" ? "#D8402B" : Y; g.lineWidth = 3; g.stroke(); texte(g, mot.m, 0, mot.d ? -10 : 1, px, tx); if (mot.d) texte(g, mot.d, 0, 16, 13.5, or ? N : mot.k === "rate" ? N : C); g.restore();
    }
    function dessiner() { scene(); const pres = s.phase === "vise" || s.phase === "tient" || s.phase === "glisse" && s.q.eq === 0 && !s.q.touche && s.q.y < T - 5; if (pres) plan2(); commandes(); bandeau(); panneau(); }

    /* ----- Le temps : durée réelle, petits pas fixes ----- */
    function vivre(dt) {
      t += dt; if (s.mult !== multAv) { if (s.mult > multAv) multT = 0; multAv = s.mult; } multT = Math.min(9, multT + dt); juste = Math.min(9, juste + dt); if (s.phase === "tient") tenuVu = true; else if (tenuVu && s.phase === "glisse") vu.tenir = true; if (s.tour && s.tour.eq && s.phase === "pose") vu.adv = true; const v = vue(), k = calme || leger ? 1 : Math.min(1, dt * (s.phase === "glisse" && s.q.eq === 0 ? 10 : 5.5)); for (const a of ["x", "y", "z", "ly"]) { cam[a] += (v[a] - cam[a]) * k; if (Math.abs(v[a] - cam[a]) < .004) cam[a] = v[a]; }
      capX += (s.xv - capX) * Math.min(1, dt * 9); brosse += ((brosseA) - brosse) * Math.min(1, dt * 22); if (mot && (mot.t += dt) > mot.du) mot = null; joie += (.4 - joie) * Math.min(1, dt * .5); if (ann) ann.t += dt;
      for (const c of chocsV) c.t += dt; chocsV = chocsV.filter(c => c.t < .5); for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z = Math.max(.02, e.z + e.vz * dt); e.vz -= 7 * dt; } eclats = eclats.filter(e => e.t < .7);
      for (const z of s.P) { if (z.hors) z.fuite = (z.fuite || 0) + dt; if (z.vx || z.vy) { let a = traces.get(z); if (!a) traces.set(z, a = [[z.x, z.y]]); const f = a[a.length - 1]; if (Math.hypot(z.x - f[0], z.y - f[1]) > .35) { a.push([z.x, z.y]); if (a.length > 26) a.shift(); } } }
    }
    let brosseA = 0, tenuVu = false, avant = performance.now(), reliquat = 0;
    const arret = boucle(() => {
      const m = performance.now(), reel = Math.min(.25, Math.max(0, (m - avant) / 1000)); avant = m; lent = reel > .026 ? lent + reel : Math.max(0, lent - .2 * reel); if (lent > 2) leger = true;
      reliquat += reel * (hate ? 3 : 1); while (reliquat >= PAS) { reliquat -= PAS; avancer(s, PAS); } evenements(); vivre(reel); dessiner();
      if (s.phase === "fin" && s.t > .9 && !fini) conclure();
    });
    function conclure() {
      fini = true; arret(); detacher(); const st = s.st, a = []; a.push(p.genre === "match" ? s.sc[0] + " à " + s.sc[1] + (s.dep ? ", départage " + (s.reussi ? "gagné" : "perdu") : "") : pl(s.pts, "point") + " pour " + p.but + " demandés");
      if (st.pastilles) a.push(st.pastilles + " sur la pastille"); if (st.sorties) a.push(pl(st.sorties, "pierre") + (st.sorties > 1 ? " sorties" : " sortie")); if (st.doubles) a.push(pl(st.doubles, "double") + (st.doubles > 1 ? " sorties" : " sortie")); if (st.voles) a.push(st.voles > 1 ? st.voles + " bouts volés" : "un bout volé"); if (s.abandon) a.push("deux pierres sans joueur"); else a.push("x" + String(s.mult).replace(".", ",") + " à la fin");
      const plus = !st.pastilles ? "la pastille" : p.genre === "match" && !st.doubles ? "une double sortie" : s.mult < 3 ? "deux lancers justes de suite" : "une pierre cachée"; vib(s.reussi ? "bravo" : "fin");
      opt.onFin({ reussi: !!s.reussi, score: score(s), detail: a.join(", ") + ". Pour marquer plus : " + plus + ".", stats: { ...st } });
    }
    /* ----- Les commandes ----- */
    const XY = e => { const c = cv.getBoundingClientRect(); return [(e.clientX - c.left) / c.width * W, (e.clientY - c.top) / c.height * H]; }, ax = [0, 1].map(() => ({ d: 0, e: 0 })); let dernierCoup = 0;
    const coup = () => { const m = performance.now(); if (m - dernierCoup < 70) return; dernierCoup = m; if (frotter(s)) { brosseA = brosseA > 0 ? -1 : 1; if (s.cad < 6) vib("tic"); } };
    const brosser = xy => ax.forEach((a, i) => { const v = xy[i]; if (!a.d) { if (Math.abs(v - a.e) > 6) { a.d = Math.sign(v - a.e); a.e = v; } return; } if ((v - a.e) * a.d > 0) a.e = v; else if ((a.e - v) * a.d > 10) { a.d = -a.d; a.e = v; coup(); } });
    const lever = e => { hate = false; if (doigt && e && e.pointerId !== doigt.id) return; if (doigt && doigt.q === "tenir") { if (e && e.type === "pointercancel") s.tenu = 0; lacher(s); } doigt = null; };
    const appui = e => {
      e.preventDefault(); if (doigt) return; try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = XY(e); doigt = { id: e.pointerId, x, y, q: "" }; ax[0] = { d: 0, e: x }; ax[1] = { d: 0, e: y };
      if (s.phase === "vise") { if (y > H - 58 && (x < 90 || x > W - 90)) { effet(s, x < 90 ? -1 : 1); vib("tic"); } else if (y > TENIR) { doigt.q = "tenir"; tenir(s); vib("tic"); } else { doigt.q = "viser"; doigt.xv = s.xv; } }
      else if (s.phase === "pense" || s.phase === "glisse" && s.q.eq === 1) hate = true;
    };
    const bouge = e => { const xy = XY(e); if (s.phase === "glisse" && s.q.eq === 0 && (doigt ? doigt.id === e.pointerId : e.pointerType === "mouse")) return brosser(xy); if (doigt && doigt.id === e.pointerId && doigt.q === "viser") { viser(s, doigt.xv + (xy[0] - doigt.x) * .0125); if (Math.abs(xy[0] - doigt.x) > 12) vu.viser = true; } };
    let barre = false, sensT = 0; const touche = e => {
      const k = e.key; if (k === " " || k === "Enter") { e.preventDefault(); if (e.repeat) return; if (s.phase === "vise") { barre = true; tenir(s); } else if (s.phase === "glisse" && s.q.eq === 0) coup(); }
      else if (/^Arrow/.test(k)) { e.preventDefault(); const d = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0; if (s.phase === "vise") { if (d) { viser(s, s.xv + d * (e.repeat ? .07 : .035)); vu.viser = true; } else effet(s, k === "ArrowUp" ? 1 : -1); } else if (d && !e.repeat && d !== sensT) { sensT = d; coup(); } }
    }, relache = e => { if ((e.key === " " || e.key === "Enter") && barre) { barre = false; lacher(s); } };
    const EC = [["pointerdown", appui], ["pointermove", bouge], ["pointerup", lever], ["pointercancel", lever], ["keydown", touche], ["keyup", relache]]; EC.forEach(([a, f]) => cv.addEventListener(a, f));
    const detacher = () => { EC.forEach(([a, f]) => cv.removeEventListener(a, f)); liberer(); };
    jouer._s = s; try { cv.focus({ preventScroll: true }); } catch (x) {}
    return () => { if (fini) return; fini = true; arret(); detacher(); };
  }

  /* ================= Règles illustrées ================= */
  // Une scène de 160 x 120 par carte : la même piste, les mêmes pierres, une caméra rapprochée. Le fond de chaque lieu est peint une fois, puis relu.
  const fondsR = {}, KR = 3;
  function carte(x, lieu, f, o) {
    const av = [g, LG, F, YC]; g = x; LG = 160; F = 290; YC = 60; o = o || {}; const c = { y: T - 13, z: 6, ly: T - 3.5, ...o }; cadrer(0, c.y, c.z, c.ly);
    const cle = lieu + c.y + c.z + c.ly; let t = fondsR[cle]; if (!t) { t = fondsR[cle] = document.createElement("canvas"); t.width = 160 * KR; t.height = 120 * KR; g = t.getContext("2d"); g.setTransform(KR, 0, 0, KR, 0, 0); g.beginPath(); g.rect(0, 0, 160, 120); g.clip(); piste(LIEUX[lieu], 1.3, null); g = x; cadrer(0, c.y, c.z, c.ly); }
    try { x.drawImage(t, 0, 0, 160, 120); f(LIEUX[lieu]); } finally { [g, LG, F, YC] = av; }
  }
  const doigtR = (x, y, bas) => { g.fillStyle = "rgba(255,251,242,.95)"; g.strokeStyle = "#6A45D9"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, bas ? 6.5 : 9.5, 0, 6.3); g.fill(); g.stroke(); if (bas) { g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 11, 0, 6.3); g.stroke(); } };
  const avis = (x, y, ok) => { g.fillStyle = ok ? "#1F9A5B" : "#D8402B"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9.5, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 2.8; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (ok) { g.moveTo(x - 4.4, y + .4); g.lineTo(x - 1.2, y + 3.8); g.lineTo(x + 4.6, y - 3.4); } else { g.moveTo(x - 3.5, y - 3.5); g.lineTo(x + 3.5, y + 3.5); g.moveTo(x + 3.5, y - 3.5); g.lineTo(x - 3.5, y + 3.5); } g.stroke(); };
  const arc = (a, b, e, u) => { u = pince(u, 0, 1); const v = 1 - (1 - u) * (1 - u); return { x: mel(a[0], b[0], v) - e * v * (1 - v) * 1.5, y: mel(a[1], b[1], v), rot: e * u * 4 }; };   // trajet d'une pierre qui courbe et ralentit
  const chemR = (a, b, e, c) => { for (let i = 1; i < 26; i += 2) { const q = arc(a, b, e, i / 26), p = P(q.x, q.y); g.fillStyle = c; g.strokeStyle = "#fff"; g.lineWidth = .8; g.beginPath(); g.ellipse(p[0], p[1], 2.3, 1.7, 0, 0, 6.3); g.fill(); g.stroke(); } };
  const pi = (q, eq, L, c) => unePierre(q, eq ? c || "#D8402B" : MOI, { omb: L.omb, mir: L.mir, logo: !eq, gros: 1.5 }), num = (q, n, c) => { const p = P(q.x, q.y, .6); g.fillStyle = c; g.strokeStyle = "#fff"; g.lineWidth = 1.6; const y = Math.max(10, p[1] - 6); g.beginPath(); g.arc(p[0], y, 8, 0, 6.3); g.fill(); g.stroke(); texte(g, n, p[0], y + .5, 11, "#FFFBF2"); };
  const balaiR = (q, b, L) => { const o = P(q.x + .8, q.y + .3), h = P(q.x + b * .17, q.y + .44), m = P(q.x + .58, q.y + .3, .5); meeple(o[0], o[1], o[2], { c: "#7C5CE0", penche: -.2 }); balai([h[0], h[1]], [m[0] + 4, m[1] - 4], o[2], "#7C5CE0"); };
  const jaugeR = (mu, u, so) => jauge({ p: { mu, lieu: "ecole" } }, 80, 101, 38, 9, u, true, !!so, !so);   // l'arc du jeu, autour de la pierre
  const RG = {
    viser: { titre: "Glissez pour viser", texte: "La pierre part vers le balai du capitaine.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const u = Math.sin(s * 1.7), X = u * 1.2; const a = P(0, 9.6), b = P(X, T); g.strokeStyle = "#2C1BB0"; g.lineWidth = 2.4; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); const o = P(X + .3, T + .8); meeple(o[0], o[1], o[2] * 1.1, { c: "#7C5CE0" }); balai([b[0], b[1]], [b[0] + 5, b[1] - 17], b[2] * 1.5, "#EC7739"); pi({ x: 0, y: 9.6, rot: .5 }, 0, L); g.strokeStyle = "rgba(106,69,217,.5)"; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 104); g.lineTo(80 + u * 34, 104); g.stroke(); doigtR(80 + u * 34, 104, true); }) },
    effet: { titre: "Choisissez l'effet", texte: "La pierre tourne et finit sa course en courbe.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const c = Math.floor(s / 2.6) % 2 ? -1 : 1, u = s % 2.6 / 2, a = [-1.05 * c, 9.6], b = [.75 * c, 15.7]; for (const e of [-1, 1]) { const on = e === c, X = e < 0 ? 4 : 116; g.fillStyle = on ? Y : BL; g.beginPath(); g.roundRect(X, 92, 40, 24, 11); g.fill(); g.strokeStyle = on ? N : V; g.lineWidth = 1.8; g.stroke(); fleche(X + 20, 105, e, on ? N : V, .7); } chemR(a, b, c * 1.6, "#2C1BB0"); pi(arc(a, b, c * 1.6, u - .1), 0, L); doigtR(c < 0 ? 38 : 122, 110, u < .25); }) },
    doser: { titre: "Lâchez au bon poids", texte: "Tenez la pierre, lâchez quand le trait est dans le vert.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3.4, u = Math.min(.486, w * .42), part = w > 1.16, q = part ? arc([0, 9.6], [0, 16], .3, (w - 1.16) / 1.7) : { x: 0, y: 9.6, rot: .3 }; pi(q, 0, L); jaugeR(1, u); if (!part) doigtR(80, 112, true); else { doigtR(104, 110, false); avis(20, 20, true); } }) },
    balayer: { titre: "Balayez en rythme", texte: "Trop court ? Frottez doucement : elle va plus loin.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const u = (s % 3.2) / 2.6, q = arc([0, 10], [0, 15.9], .2, .1 + u * .9), b = Math.sin(s * 9), r = P(0, mel(13.2, 15.9, doux(u * 1.3))), on = u < .92; g.setLineDash([4, 3]); for (const [c, w] of [[N, 3.6], [Y, 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(r[0], r[1], 9, 5, 0, 0, 6.3); g.stroke(); } g.setLineDash([]); pi(q, 0, L); if (on) balaiR(q, b, L); g.strokeStyle = "rgba(106,69,217,.5)"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(24, 106); g.lineTo(62, 106); g.stroke(); doigtR(43 + b * 17, 106, true); if (u > .8) avis(20, 20, true); }) },
    garde: { titre: "Contournez la garde", texte: "La toucher ne rapporte rien : passez en courbe.", dessin: (x, l, h, s) => carte(x, "cour", L => { const u = (s % 3) / 2.2, a = [0, 9.6], b = [.15, 16]; chemR(a, b, 3.2, "#1F9A5B"); pi({ x: 0, y: 11.9, rot: 1 }, 1, L); pi(arc(a, b, 3.2, u), 0, L); avis(P(-1.2, 12)[0] - 16, P(-1, 12)[1], true); avis(P(0, 11.9)[0] + 18, P(0, 11.9)[1] - 4, false); }) },
    cacher: { titre: "Cachez-vous derrière", texte: "À l'abri de la garde : un point de plus.", dessin: (x, l, h, s) => carte(x, "cour", L => { const k = .5 + .5 * Math.sin(s * 3), a = P(-.42, 11.9), b = P(.42, 11.9), c = P(.62, 17.6), d = P(-.62, 17.6); g.fillStyle = "rgba(62,155,118," + (.3 + .22 * k) + ")"; g.beginPath(); g.moveTo(...a.slice(0, 2)); g.lineTo(...b.slice(0, 2)); g.lineTo(...c.slice(0, 2)); g.lineTo(...d.slice(0, 2)); g.fill(); const q = arc([-1.4, 10], [0, 15.8], 1.2, (s % 3) / 1.7); pi(q, 0, L); pi({ x: 0, y: 11.6, rot: 1 }, 1, L); if (s % 3 > .9) num(q, "+1", "#1F9A5B"); }) },
    compter: { titre: "Comptez vos pierres", texte: "Plus près que la meilleure adverse : un point chacune.", dessin: (x, l, h, s) => carte(x, "village", L => { const Q = [[.2, 15.8, 0], [-.7, 16.5, 0], [.85, 15.1, 1], [-1.4, 15, 0]], m = P(0, T), r = 1.24 * m[2]; g.setLineDash([4, 3]); g.strokeStyle = "#D8402B"; g.lineWidth = 2; g.beginPath(); g.ellipse(m[0], m[1], r, r * incDe({ x: 0, y: T }), 0, 0, 6.3); g.stroke(); g.setLineDash([]); [...Q].sort((a, b) => b[1] - a[1]).forEach(q => pi({ x: q[0], y: q[1], rot: q[0] * 3 }, q[2], L, ADV.compresse.c)); const w = s % 3; if (w > .4) num({ x: .2, y: 15.8 }, "1", MOI); if (w > .8) num({ x: -.7, y: 16.5 }, "2", MOI); const z = P(-1.4, 15, .4); if (w > 1.1) avis(z[0] - 4, z[1] - 10, false); }, { y: T - 6.2, z: 6.6, ly: T - .4 }) },
    derniere: { titre: "Gardez la dernière", texte: "Qui marque un bout la laisse à l'autre au bout suivant.", dessin: (x) => 0 },
    fort: { titre: "Lancez à fond", texte: "Poids maximal : la pierre file droit et sort l'autre.", dessin: (x, l, h, s) => carte(x, "zac", L => { const w = s % 2.8, u = Math.min(.89, w * .85), v = w - 1.05, k = v < 0 ? 0 : v / .55; const a = { x: -.2, y: mel(9.6, 15.6, Math.min(1, k)), rot: 0 }, b = { x: 0, y: k > 1 ? 16 + (k - 1) * 4.2 : 16, rot: 1 }; if (k > 1) { a.y += Math.min(.4, (k - 1) * .5); a.x -= Math.min(.5, (k - 1) * .3); } if (b.y < 19) pi(b, 1, L); pi(a, 0, L); jaugeR(1, u, true); if (k > 1.4) avis(20, 20, true); if (v < 0) doigtR(80, 112, true); }) },
    double: { titre: "Sortez-en deux", texte: "Touchez la première de côté : elle chasse la seconde.", dessin: (x, l, h, s) => carte(x, "zac", L => { const w = s % 3, k = w / .7, m = pince(k - 1, 0, 9), n = pince(k - 1.5, 0, 9); const a = { x: mel(-.2, -.32, Math.min(1, k)) - m * .55, y: mel(8, 14.9, Math.min(1, k)) + m * 1.2, rot: 0 }, b = { x: -.1 + Math.min(.5, m) * 1.05 + n * .25, y: 15.300 + Math.min(.5, m) * 1.9 + n * .5, rot: 1 }, c = { x: .62 + n * 1.3, y: 16.5 + n * 2.3, rot: 2 }; for (const q of [c, b, a]) if (Math.abs(q.x) < 2.5 && q.y < 19) pi(q, q === a ? 0 : 1, L); if (k > 2.4) { avis(20, 20, true); texte(g, "x2", 42, 21, 15, "#B5341F"); } }, { y: T - 7.6, z: 6.4, ly: T - 1.2 }) },
    vif: { titre: "Lâchez plus tôt", texte: "La glace vive porte loin : le vert vient plus vite.", dessin: (x, l, h, s) => carte(x, "froid", L => { const w = s % 3, o = uDe(Math.sqrt(2 * A0 * .8 * T)), u = Math.min(o, w * .3), k = (w - o / .3) / 1.4; pi(k > 0 ? arc([0, 9.6], [0, 16], .3, k) : { x: 0, y: 9.6, rot: .3 }, 0, L); jaugeR(.8, u); const f = (v, c, w) => { const a = angU(v), r = 38; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(80 + Math.cos(a) * r * .6, 101 + Math.sin(a) * r * .6); g.lineTo(80 + Math.cos(a) * r * .84, 101 + Math.sin(a) * r * .84); g.stroke(); }; f(.486, "#D8402B", 3); g.strokeStyle = g.fillStyle = "#D8402B"; g.lineWidth = 2.4; const a0 = angU(.47), a9 = angU(o) + .16; g.beginPath(); g.arc(80, 101, 26, a9, a0); g.stroke(); g.save(); g.translate(80 + Math.cos(a9) * 26, 101 + Math.sin(a9) * 26); g.rotate(a9 - Math.PI / 2); g.beginPath(); g.moveTo(7, 0); g.lineTo(-1, -5); g.lineTo(-1, 5); g.fill(); g.restore(); if (k < 0) doigtR(80, 112, true); else if (k > .8) avis(80, 18, true); }) },
    abri: { titre: "Cachez vos pierres", texte: "Pique sort tout ce qu'elle voit : posez-vous à l'abri.", dessin: (x, l, h, s) => carte(x, "froid", L => { const w = s % 2.8, k = w / .8, r = Math.min(1, k); pi({ x: -.6, y: 15.9, rot: .4 }, 0, L); pi({ x: 1.1, y: 15.6 + (k > 1 ? (k - 1) * 3 : 0), rot: .4 }, 0, L); if (k < 1.2) pi({ x: 1.1, y: mel(9.6, 15.1, r), rot: 0 }, 1, L); pi({ x: -.45, y: 12.2, rot: 2 }, 0, L); const a = P(-.6, 15.9, .6), b = P(1.5, 15.2); avis(a[0] - 12, a[1] - 8, true); if (k > 1) avis(b[0] + 6, b[1], false); }) },
    neige: { titre: "Balayez la neige", texte: "Elle freine : frottez avant que la pierre y entre.", dessin: (x, l, h, s) => carte(x, "lac", L => { const u = (s % 3) / 2.4, q = arc([0, 9.6], [0, 15.8], .2, u), k = pince(1.1 - (q.y - 11.2) / 1.6, 0, 1); terrain({ bosses: [], neige: [{ x: 0, y: 12.9, r: .8, k }] }); pi(q, 0, L); if (u < .6) { balaiR(q, Math.sin(s * 9), L); doigtR(36 + Math.sin(s * 9) * 15, 106, true); } if (u > .8) avis(20, 20, true); }) },
    bosse: { titre: "Suivez les flèches", texte: "Une bosse pousse la pierre : visez de l'autre côté.", dessin: (x, l, h, s) => carte(x, "lac", L => { const u = (s % 3) / 2.2; terrain({ neige: [], bosses: [{ x: -.2, y: 12.4, rx: .95, ry: 1.3, a: 1 }] }); chemR([-.9, 9.6], [.1, 16], 1, "#1F9A5B"); pi(arc([-.9, 9.6], [.1, 16], 1, u), 0, L); if (u > .8) avis(20, 20, true); }) },
    oeil: { titre: "Jugez à l'œil", texte: "Plus de cercle d'arrivée : regardez-la ralentir.", dessin: (x, l, h, s) => carte(x, "nuit", L => { const u = (s % 3.2) / 2.6, q = arc([.2, 9.6], [0, 15.6], .8, u), r = P(.05, 15.2); g.setLineDash([4, 3]); g.strokeStyle = "rgba(236,213,103,.75)"; g.lineWidth = 2; g.beginPath(); g.ellipse(r[0], r[1], 9.5, 5.4, 0, 0, 6.3); g.stroke(); g.setLineDash([]); avis(r[0] + 24, r[1] - 8, false); for (let i = 1; i < 7; i++) { const z = arc([.2, 9.6], [0, 15.6], .8, u - i * .06), p = P(z.x, z.y); if (u - i * .06 > 0) { g.globalAlpha = .5 - i * .06; g.fillStyle = "#DCE8FF"; g.beginPath(); g.ellipse(p[0], p[1], 7, 4, 0, 0, 6.3); g.fill(); } } g.globalAlpha = 1; pi(q, 0, L); }) },
    pilon: { titre: "Balayez pour Pilon", texte: "Il lance votre deuxième pierre, souvent trop court.", dessin: (x, l, h, s) => carte(x, "officine", L => { const u = (s % 3.2) / 2.6, q = arc([.2, 10], [0, 15.6], .3, .06 + u); pi(q, 0, L); if (u < .92) balaiR(q, Math.sin(s * 9), L); portrait("pilon", 22, 92, 1.25); g.strokeStyle = "rgba(255,251,242,.7)"; g.lineWidth = 4; g.beginPath(); g.moveTo(108, 106); g.lineTo(142, 106); g.stroke(); doigtR(125 + Math.sin(s * 9) * 15, 106, true); }) },
    posees: { titre: "Comptez les posées", texte: "Deux pierres sont déjà en place : elles comptent.", dessin: (x, l, h, s) => carte(x, "officine", L => { const w = s % 3; pi({ x: 0, y: 16.55, rot: 1 }, 0, L); pi({ x: 0, y: 12.7, rot: 2 }, 1, L, ADV.duo.c); if (w > .5) num({ x: 0, y: 16.55 }, "1", MOI); const p = P(0, 12.7, .4), k = 1 + .1 * Math.sin(s * 4); g.strokeStyle = Y; g.lineWidth = 2.4; g.beginPath(); g.ellipse(p[0], p[1] + 4, 17 * k, 13 * k, 0, 0, 6.3); g.stroke(); }) },
    voler: { titre: "Bouchez l'entrée", texte: "Posez une garde, puis cachez-vous derrière.", dessin: (x, l, h, s) => carte(x, "aurore", L => { const w = s % 4, a = arc([.1, 9.6], [0, 12.4], .2, w / 1.2), b = arc([-.2, 9.6], [.05, 15.9], 2.6, (w - 1.4) / 1.5); if (w > 1.4) pi(b, 0, L); pi(a, 0, L); if (w > .9) num(a, "1", "#3E9B76"); if (w > 2.7) num(b, "2", MOI); }) },
    deux: { titre: "Visez deux d'un coup", texte: "Avec la dernière pierre, marquez deux ; sinon, videz tout.", dessin: (x, l, h, s) => carte(x, "arene", L => { const w = s % 3, q = arc([.3, 9.8], [.35, 15.7], .5, w / 1.6); pi({ x: -.4, y: 16.3, rot: 1 }, 0, L); pi({ x: 1.35, y: 15.5, rot: 2 }, 1, L, ADV.etalon.c); pi(q, 0, L); if (w > 1.5) num(q, "1", MOI); if (w > 1.9) num({ x: -.4, y: 16.3 }, "2", MOI); if (w > 2) avis(20, 20, true); }) },
  };
  RG.mult = { titre: "Enchaînez les justes", texte: "Poids juste, puis bien placée : de x1 à x4. Faute : x1.", dessin: (x, l, h, s) => carte(x, "nuit", L => { const w = s % 3.6, n = Math.min(4, 1 + Math.floor(w / .55) * .5), Q = [[-.5, 15.2], [.5, 16.4], [0, 15.9]]; Q.forEach((q, i) => { if (w > .3 + i * .8) pi({ x: q[0], y: q[1], rot: i * 2 }, 0, L); }); const u = pince(1 - (w % .55) / .3, 0, 1) * (n < 4 ? 1 : 0); badge(80, 88, n, .5 + u * .5); if (n >= 4) avis(122, 88, true); }) };
  // La dernière pierre : l'ordre des lancers en deux bouts, le camp qui marque passe premier au bout suivant.
  RG.derniere.dessin = (x, l, h, s) => carte(x, "village", L => {
    const w = s % 3.6; g.fillStyle = "rgba(38,7,109,.86)"; g.fillRect(0, 0, 160, 120); const c = ADV.compresse.c, ligne2 = (y, O2, n) => O2.forEach((e, i) => { if (i >= n) return; const der = i === 5, X = 20 + i * 24; g.save(); if (der) { g.strokeStyle = Y; g.lineWidth = 2.6; g.beginPath(); g.arc(X, y - 2, 14, 0, 6.3); g.stroke(); } pierre(X, y + 3, der ? 42 : 34, .62, .4, e ? c : MOI, { nu: 1, logo: !e }); g.restore(); });
    ligne2(32, [1, 0, 1, 0, 1, 0], Math.floor(w * 5) + 1); if (w > 1.3) { texte(g, "+2", 26, 62, 17, "#7BE0B0"); g.strokeStyle = Y; g.fillStyle = Y; g.lineWidth = 2.6; g.beginPath(); g.moveTo(140, 50); g.quadraticCurveTo(140, 64, 128, 66); g.lineTo(52, 66); g.stroke(); } if (w > 1.7) ligne2(94, [0, 1, 0, 1, 0, 1], Math.floor((w - 1.7) * 6) + 1);
  });
  const REGLES = [["viser", "effet", "doser", "balayer"], ["garde", "cacher"], ["compter", "derniere"], ["fort", "double"], ["vif", "abri"], ["neige", "bosse"], ["oeil", "mult"], ["pilon", "posees"], ["voler"], ["deux", "mult"]];
  const regles = n => { if (n < REGLES.length) return REGLES[n].map(k => RG[k]); const p = plan(n), L = []; if (p.mu < .95) L.push("vif"); if (!p.fant) L.push("oeil"); if (p.neige) L.push("neige"); if (p.bosses && L.length < 2) L.push("bosse"); if (p.mixte) L.push("pilon"); if (p.vol && L.length < 2) L.push("voler"); return (L.length ? L : ["deux"]).slice(0, 2).map(k => RG[k]); };

  PharmacoArcadeNiveaux.curling = {
    stats: [{ cle: "pastilles", nom: "Pierres sur la pastille" }, { cle: "sorties", nom: "Pierres sorties" }, { cle: "doubles", nom: "Doubles sorties" }, { cle: "voles", nom: "Bouts volés" }, { cle: "matchs", nom: "Matchs gagnés" }, { cle: "serie", nom: "Plus longue série utile", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer, _coeur: coeur,
  };
})();
