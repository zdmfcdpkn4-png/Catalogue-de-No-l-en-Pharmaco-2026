/* Le curling des mortiers, jeu de la salle d'arcade : un lanceur, deux balayeurs, un choc. Contrat : outils/arcade/CONTRAT.md.
   Une pierre se joue en quatre temps : placer le lanceur à gauche ou à droite, reculer et lâcher (il part en fente), la conduire au balai (un anneau se referme, une main à gauche, une à droite),
   encaisser le choc. Placement, part du balai et glisse ralentie : demande du pharmacien, 1er janvier. Refonte du 27 décembre (demande du pharmacien : un joueur qui lance, un balayage qu'on comprend, des joueurs plus vrais).
   Cœur du jeu (glace, pierres, bouts, adversaires, points) séparé du dessin : outils/arcade/curling-etalon.js le charge sous Node.
   Règles du curling, simplifiées : une pierre compte si elle touche la maison et si aucune pierre adverse n'est plus près du centre ;
   qui marque un bout laisse la dernière pierre à l'autre au bout suivant ; un bout nul la garde ; égalité, mort subite. */
(() => {
  /* ================= Le cœur ================= */
  // Repère en mètres : x vers la droite, y vers la maison (0 au lâcher), z vers le haut. Piste raccourcie et pierres un peu grosses : lisibles au téléphone.
  // T : centre de la maison ; R : son rayon ; RS : une pierre ; LX : demi-largeur ; HOG : ligne à franchir ; FIN : au-delà, la pierre est sortie.
  // FA, FB : la glace freine de FA + FB x vitesse (départ vif, ralentissement progressif) ; sous VNET, l'arrêt est net.
  // DEP : la pierre attend 1,5 m avant la ligne de lâcher (y = 0), REC : ce que le lanceur recule en plus à force pleine.
  // CE : courbe d'une pierre lancée avec effet ; CB : poussée d'un balayage de côté ; LG1 : ce qu'un balayage droit enlève au frottement.
  // AVB : la part du balai. Le tirage juste arrête la pierre AVB mètres avant le centre : les balais font le reste (demande du pharmacien, 1er janvier). XM à XP : où le lanceur se place, à gauche ou à droite du départ ; jamais au milieu, où tirer tout droit suffirait.
  const PAS = 1 / 120, T = 16, R = 1.8, RS = .26, LX = 2.35, HOG = 10, FIN = T + R + RS, FA = 1.25, FB = .36, VNET = .6, CE = .19, CB = .9, LG1 = .38, AVB = 1.5, XM = 1.3, XP = 1.95, DEP = 1.5, REC = .55, TEMPS = 7, TEMPS1 = 14;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const alea = g => { let a = g >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  // Distance parcourue par une pierre lancée à v (glace ordinaire), et la vitesse qu'il faut pour une distance.
  const distDe = v => v / FB - FA / (FB * FB) * Math.log(1 + FB * v / FA), vPour = d => { let v = Math.sqrt(2 * FA * Math.max(.1, d)) + FB; for (let i = 0; i < 7; i++) v = Math.max(.5, v - (distDe(v) - d) * (FA + FB * v) / v); return v; };
  // La force : u de 0 à 1, la longueur du tirage. Jusqu'à .72, la distance croît régulièrement (garde, maison, trop long) ; au-delà, c'est la frappe.
  const D0 = 8.6, D1 = 19.6, UF = .72, V1 = vPour(D1), V2 = 17.5, UC = .9;
  const vDe = u => u < UF ? vPour(D0 + (D1 - D0) * u / UF) : mel(V1, V2, (u - UF) / (1 - UF));
  const uDe = v => v < V1 ? UF * (distDe(v) - D0) / (D1 - D0) : UF + (1 - UF) * (v - V1) / (V2 - V1), uPour = (s, d) => uDe(vPour(d * s.p.mu));
  // Les anneaux de la maison, du centre au bord : rayon, points des épreuves en solitaire.
  const ANNEAUX = [[.36, 5], [.82, 3], [1.3, 2], [R + RS, 1]];
  const dc = q => Math.hypot(q.x, q.y - T), dedans = q => !q.hors && dc(q) < R + RS, anneau = q => { if (q.hors) return 0; const d = dc(q), a = ANNEAUX.find(a => d < a[0]); return a ? a[1] : 0; };

  /* ----- Les adversaires ----- */
  // dx, dd (niveaux) : écart de visée et de longueur, en mètres ; frappe, garde : goût pour la sortie et pour les gardes.
  const ADV = {
    compresse: { nom: "Placide Compresse", mot: "Tout en douceur", c: "#EC7739", frappe: 0, garde: 0 },
    pique: { nom: "Pique Perforette", mot: "Elle sort tout", c: "#D8402B", frappe: .5, garde: -.3 },
    bouchon: { nom: "Sir Bouchon", mot: "Caché derrière ses gardes", c: "#3E9B76", frappe: -.1, garde: .5 },
    veilleuse: { nom: "Nora Veilleuse", mot: "Elle voit clair la nuit", c: "#E0A32E", frappe: .1, garde: .2 },
    duo: { nom: "Bille et Gélule", mot: "Toujours par deux", c: "#D65C93", frappe: .1, garde: 0 },
    lyo: { nom: "Commandant Lyo", mot: "Sec et précis", c: "#2D8FB8", frappe: .2, garde: .2 },
    etalon: { nom: "Dame Étalon", mot: "La mesure juste", c: "#C99A2E", frappe: .1, garde: .1 },
  };

  /* ----- Les niveaux ----- */
  // genre : "cible" (en solitaire, points d'anneau), "garde" (contourner), "sortie" (vider la maison), "match".
  // mu : frottement ; tremble : le bras qui fatigue quand on tient trop longtemps ; ligne : part de la trajectoire montrée ; fant : repère d'arrivée pendant la glisse ;
  // bat : temps entre deux fermetures de l'anneau (s) ; fen : largeur des fenêtres de rythme ; aide : le jeu montre le bouton utile ; special : ce que donne une chaleur pleine, une fois par bout (miroir, leste, gel) ; dx, dd : écarts de l'adversaire ; k : échelle du score.
  // pen : la glace penche un peu vers le bord d'où l'on part (m/s²) ; tirer tout droit et laisser faire ne suffit plus.
  // portes : une porte sur la glace, à franchir ; bon : un bonus posé dans la maison, à recouvrir ; or : la troisième pierre du bout compte double ; double : la dernière aussi.
  // ECH : échelle de la part libre par niveau, réglée par curling-etalon.js montee (sans faute vers 2 500). Les cinq dernières valeurs : les étapes de la tournée, qui reviennent en boucle.
  const ECH = [1.013, 1.033, .992, .948, 1.028, 1.04, .934, 1.051, 1.124, .982, .953, .997, 1.004, 1.095, 1.001, .931, .978];
  const BAT = [.6, .58, .56, .55, .54, .53, .52, .51, .5, .49, .48, .47];
  const NIVEAUX = [
    { titre: "L'école de glisse", objectif: but => "Totaliser " + but + " marques en 5 pierres", lieu: "ecole", genre: "cible", pierres: 5, but: 8, tremble: .5, ligne: 1, special: "miroir" },
    { titre: "La garde à contourner", objectif: but => "Totaliser " + but + " marques sans toucher la garde", nouveau: "Une garde : contournez-la au balai", lieu: "cour", genre: "garde", pierres: 7, but: 10, fen: 1.35, tremble: .6, ligne: .85, special: "miroir" },
    { titre: "Premier match au village", objectif: () => "Battre Placide Compresse en 2 bouts", nouveau: "Un adversaire, et une glace qui penche vers le bord", lieu: "village", genre: "match", adv: "compresse", bouts: 2, pierres: 3, dx: .36, dd: 1.12, tremble: .7, ligne: .8, special: "miroir" },
    { titre: "La double sortie", objectif: but => "Totaliser " + but + " marques en vidant la maison", nouveau: "Chaleur pleine : une pierre lestée qui pousse tout", lieu: "zac", genre: "sortie", pierres: 8, but: 13, tremble: .8, ligne: .8, special: "leste" },
    { titre: "Glace vive à moins 20", objectif: () => "Battre Pique Perforette en 2 bouts", nouveau: "La glace file, et une pierre d'or qui compte double", lieu: "froid", genre: "match", adv: "pique", bouts: 2, pierres: 4, or: true, mu: .8, dx: .35, dd: 1.15, tremble: .8, ligne: .7, special: "miroir" },
    { titre: "Le lac gelé au couchant", objectif: () => "Battre Sir Bouchon en 2 bouts", nouveau: "Neige, bosses, et le gel qui protège votre pierre", lieu: "lac", genre: "match", adv: "bouchon", bouts: 2, pierres: 4, neige: 3, bosses: 2, dx: .34, dd: 1.11, tremble: .9, ligne: .7, special: "gel" },
    { titre: "La patinoire de nuit", objectif: () => "Battre Nora Veilleuse en 2 bouts de 4 pierres", nouveau: "Dans le noir, plus de repère : des portes de lumière", lieu: "nuit", genre: "match", adv: "veilleuse", bouts: 2, pierres: 4, portes: true, fant: false, dx: .3, dd: .98, tremble: .9, ligne: .45, special: "miroir" },
    { titre: "Doubles mixtes", objectif: () => "Battre Bille et Gélule en 3 bouts, avec Pilon", nouveau: "Pilon lance une pierre sur trois ; un bonus à recouvrir", lieu: "officine", genre: "match", adv: "duo", bouts: 3, pierres: 3, mixte: true, bon: true, dx: .24, dd: .79, tremble: 1, ligne: .6, special: "leste" },
    { titre: "La surfaceuse de garde", objectif: but => "Totaliser " + but + " marques en 10 pierres", nouveau: "Un robot traverse la glace : choisissez l'instant", lieu: "cour", genre: "cible", robot: true, portes: true, bon: true, neige: 2, pierres: 10, but: 18, mu: .92, tremble: 1, ligne: .6, special: "miroir" },
    { titre: "Des bouts à voler sous l'aurore", objectif: () => "Battre le commandant Lyo en 2 bouts de 5 pierres", nouveau: "Il a la dernière pierre ; la vôtre compte double", lieu: "aurore", genre: "match", adv: "lyo", bouts: 2, pierres: 5, vol: true, double: true, neige: 2, dx: .36, dd: 1.19, tremble: 1, ligne: .55, special: "gel" },
    { titre: "La revanche de Placide", objectif: () => "Battre Placide en 3 bouts, malgré son avance", nouveau: "Deux pierres adverses sont déjà dans la maison", lieu: "village", genre: "match", adv: "compresse", bouts: 3, pierres: 3, avance: true, or: true, dx: .28, dd: .88, tremble: 1.1, ligne: .55, special: "leste" },
    { titre: "La grande finale", objectif: () => "Battre Dame Étalon en 3 bouts de 4 pierres", nouveau: "La meilleure joueuse du pays, une glace un peu vive", lieu: "arene", genre: "match", adv: "etalon", bouts: 3, pierres: 4, portes: true, double: true, neige: 2, mu: .92, dx: .195, dd: .63, tremble: 1.1, ligne: .5, special: "miroir" },
  ];
  // Après la finale : la tournée, des matchs plus durs dont les règles se combinent.
  const TOURNEE = [
    { titre: "Tournée : revanche de Pique", lieu: "froid", adv: "pique", mu: .76, fant: false, or: true, special: "leste", nouveau: "Glace vive, et plus de repère d'arrivée" },
    { titre: "Tournée : le lac sous la neige", lieu: "lac", adv: "lyo", neige: 5, bosses: 3, bon: true, special: "gel", nouveau: "Il a encore neigé sur le lac" },
    { titre: "Tournée : doubles à l'officine", lieu: "officine", adv: "duo", mixte: true, mu: .88, special: "leste", nouveau: "Parquet ciré, et un duo plus sûr" },
    { titre: "Tournée : la nuit de Bouchon", lieu: "nuit", adv: "bouchon", fant: false, bosses: 2, portes: true, special: "gel", nouveau: "Dans le noir, et sur des bosses" },
    { titre: "Tournée : la belle de l'arène", lieu: "arene", adv: "etalon", mu: .84, portes: true, double: true, special: "miroir" },
  ];
  function plan(n) {
    let p;
    if (n < NIVEAUX.length) p = { ...NIVEAUX[n] };
    else { const k = n - NIVEAUX.length, t = TOURNEE[k % TOURNEE.length], d = Math.pow(.96, k); p = { genre: "match", bouts: 3, pierres: 4, tremble: Math.min(1.6, 1.15 + .03 * k), ligne: .5, dx: Math.max(.1, .2 * d), dd: Math.max(.35, .65 * d), objectif: () => "Battre " + ADV[t.adv].nom + " en 3 bouts de 4 pierres", ...t }; }
    p = { mu: 1, fant: true, neige: 0, bosses: 0, bouts: 1, bat: BAT[Math.min(n, BAT.length - 1)], fen: Math.max(.85, 1.3 - .06 * n), aide: n < 3, pen: n > 1 ? .07 : 0, ...p }; p.k = ECH[n < ECH.length ? n : 12 + (n - 12) % 5]; p.objectif = p.objectif(p.but); p.coef = 1 + n / 2; return p;
  }

  /* ----- La glace ----- */
  // Un pas d'une pierre. b : balayage { f : dans l'axe (0 à 1), c : de côté (-1 à gauche, 1 à droite), k : puissance }. vrai : les bosses agissent (le repère, lui, les ignore).
  const RIEN = { f: 0, c: 0, k: 1 };
  function pas(s, q, b, dt, vrai) {
    const v = Math.hypot(q.vx, q.vy); let a = (FA + FB * v) * s.p.mu * Math.max(.3, 1 - LG1 * b.f * b.k), lat = 0; const st = q.pile ? .6 : 1;
    for (const z of s.neige) if (z.k > .05 && Math.hypot(q.x - z.x, q.y - z.y) < z.r) a *= 1 + 1.2 * z.k * (1 - .8 * Math.max(b.f, Math.abs(b.c)));
    for (const z of s.gel) if (q !== z.q && Math.hypot(q.x - z.x, q.y - z.y) < z.r) a *= q.eq === z.eq ? 1.6 : 3.4;
    if (s.pen) lat += s.pen;
    if (vrai) for (const z of s.bosses) { const h = 1 - Math.hypot((q.x - z.x) / z.rx, (q.y - z.y) / z.ry); if (h > 0) lat += z.a * Math.min(1, h * 2) * st; }
    if (v < VNET) a *= 2.8;
    if (v <= a * dt + .03) { q.vx = q.vy = 0; return false; }
    const ux = q.vx / v, uy = q.vy / v, g = Math.min(1, v / .9), c = (q.e * CE * (1 - .5 * b.f) + b.c * CB * b.k) * g;
    q.vx += (-a * ux + c * uy) * dt + lat * dt; q.vy += (-a * uy - c * ux) * dt; q.x += q.vx * dt; q.y += q.vy * dt; return true;
  }
  // La pierre part du plot (s.x0), à gauche ou à droite, vers le point visé (xv, T) : tirer tout droit ne mène pas au centre.
  const partir = (s, xv, e, v) => { const x0 = s.x0 || 0, d = Math.hypot(xv - x0, T); return { x: x0, y: 0, vx: v * (xv - x0) / d, vy: v * T / d, e, m: 1 }; };
  // Trajet libre d'une pierre jusqu'à l'arrêt ou au premier contact : la ligne fantôme, le repère d'arrivée et les calculs de l'adversaire s'en servent.
  function predire(s, q0, o) {
    o = o || {}; const q = { x: q0.x, y: q0.y, vx: q0.vx, vy: q0.vy, e: q0.e, eq: q0.eq, pile: q0.pile }, dt = o.dt || 1 / 50, L = o.trace ? [[q.x, q.y]] : null, b = o.b || RIEN;
    for (let i = 0; i < 600; i++) {
      const y0 = q.y, x0 = q.x, va = pas(s, q, o.bt != null && i * dt > o.bt ? RIEN : b, dt, o.vrai);
      if (o.y != null && q.y >= o.y) { const u = (o.y - y0) / Math.max(1e-6, q.y - y0); return { x: mel(x0, q.x, u), y: o.y, v: Math.hypot(q.vx, q.vy), L }; }
      if (L && i % 4 === 0) L.push([q.x, q.y]);
      if (o.choc) for (const z of s.P) if (z !== q0 && !z.hors && Math.hypot(z.x - q.x, z.y - q.y) < 2 * RS) return { x: q.x, y: q.y, contact: z, vx: q.vx, vy: q.vy, L };
      if (Math.abs(q.x) > LX - RS || q.y > FIN) return { x: q.x, y: q.y, hors: true, L };
      if (!va) break;
    }
    return { x: q.x, y: q.y, hors: q.y < HOG, court: q.y < HOG, L };
  }
  // Toutes les pierres. Chocs nerveux : presque rien ne se perd, et la pierre frappée part avec un petit supplément. Une pierre lestée ou prise dans le gel pèse plus lourd.
  const masse = (s, q) => (q.m || 1) * (s.gel && s.gel.some(z => z.q === q) ? 2.6 : 1);
  function chocs(s, P, ev) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.hors || b.hors || !(a.vx || a.vy || b.vx || b.vy)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * RS || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, m = (2 * RS - d) / 2 + 1e-4; a.x -= nx * m; a.y -= ny * m; b.x += nx * m; b.y += ny * m;
      const w = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (w <= 0) continue; const ma = masse(s, a), mb = masse(s, b), J = 1.92 * w / (1 / ma + 1 / mb), sa = Math.hypot(a.vx, a.vy), sb = Math.hypot(b.vx, b.vy), bo = w > 1.5 ? 1.14 : 1;
      a.vx -= J / ma * nx * (sb > sa ? bo : 1); a.vy -= J / ma * ny * (sb > sa ? bo : 1); b.vx += J / mb * nx * (sa >= sb ? bo : 1); b.vy += J / mb * ny * (sa >= sb ? bo : 1);
      a.touche = b.touche = true; a.e *= .3; b.e = (b.e || 0) * .3; const tg = (a.vx * -ny + a.vy * nx) * .7; a.w = (a.w || 0) * .5 - tg; b.w = (b.w || 0) + tg;
      if (ev) ev.push({ t: "choc", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: w, nx, ny });
    }
  }
  const dehors = q => Math.abs(q.x) > LX - RS || q.y > FIN;
  // Joue un lancer jusqu'au bout sur une copie, sans rien changer à la partie.
  function essayer(s, xv, e, v, eq) {
    const c = { p: s.p, neige: s.neige, bosses: [], gel: [], pen: s.pen }, P = s.P.filter(q => !q.hors).map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0, e: 0, eq: q.eq, m: 1, o: q })), q = { ...partir(s, xv, e, v), eq }; P.push(q);
    for (const z of s.gel) { const o = P.find(q => q.o === z.q); c.gel.push({ ...z, q: o || null }); }
    for (let i = 0; i < 600; i++) {
      let va = false; for (const z of P) { if (z.hors || !(z.vx || z.vy)) continue; if (pas(c, z, RIEN, 1 / 60, false)) va = true; if (dehors(z)) z.hors = true; }
      if (!va) break; chocs(c, P);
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
  // Visée et vitesse qui arrêtent la pierre en (x, y), ou qui la font passer par ce point à la vitesse v.
  function resoudre(s, x, y, e, v) {
    const x0 = s.x0 || 0; let xv = x0 + (x - x0) * T / y - e * .8, w = v || vPour(Math.hypot(x - x0, y) * s.p.mu);
    for (let i = 0; i < 6; i++) {
      const r = predire(s, partir(s, xv, e, w), v ? { y: y - RS } : {}), ex = x - r.x, ey = y - r.y;
      xv = borne(xv + ex * T / Math.max(8, r.y), -3.2, 3.2); if (!v) w = borne(w + ey * s.p.mu * (FA + FB * w) / w * .95, 4, V2); if (Math.abs(ex) < .01 && (v || Math.abs(ey) < .02)) break;
    }
    return { xv, v: w, e };
  }
  function valeur(s, P, eq, derniere, st) {
    const c = compter(P); let v = (c.eq === eq ? 1 : -1) * c.n;
    if (s.p.genre === "sortie") return -P.filter(q => q.eq === 1 && dedans(q)).length * 2 + (dedans(P[P.length - 1]) ? 1 : 0);
    if (s.p.genre === "garde" || s.p.genre === "cible") { const q = P[P.length - 1], g = P[0]; return (s.p.genre === "garde" && g && g.o && Math.hypot(g.x - g.o.x, g.y - g.o.y) > .02 ? -2 : 0) + anneau(q) + (s.p.genre === "garde" && cachee(P, q) ? 1 : 0); }
    for (const q of P) if (!q.hors) { const sg = q.eq === eq ? 1 : -1; if (dedans(q)) v += sg * .16 * (1 - dc(q) / (R + RS)); if (!derniere && dedans(q) && cachee(P, q)) v += sg * .3; }
    if (!derniere) { const g = P[P.length - 1]; if (!g.hors && g.y < T - R - RS && c.eq === eq) v += .25 + (st ? st.garde : 0); } return v;
  }
  // La vitesse w allongée (ou raccourcie) de d mètres.
  const allonger = (s, w, d) => vPour(Math.max(9, distDe(w) / s.p.mu + d) * s.p.mu);
  function choisir(s, eq, st, o) {
    o = o || {}; const L = [], reste = s.file.filter(f => f.eq !== eq).length, der = !reste, adv = s.P.filter(q => q.eq !== eq && dedans(q)), dx = o.dx || .15, dd = o.dd || .5, r = o.r || s.ra, E = o.effets || [-1, 1];
    const pose = (x, y, b) => { for (const e of E) L.push({ ...resoudre(s, x, y, e), x, y, b: b || 0 }); };
    pose(0, T); pose(.5, T); pose(-.5, T); if (E.length > 1) pose(0, T - .5);
    if (!der && s.p.genre === "match") pose(0, T - 3.1, st ? st.garde * .6 : 0);
    if (eq === 0 && s.bonus1) pose(s.bonus1.x, s.bonus1.y, .7);
    const F = vDe(UC); for (const q of adv.sort((a, b) => dc(a) - dc(b)).slice(0, 3)) for (const e of E.length > 1 ? [-1, 1] : [0]) for (const d of o.fin ? [0, .12, -.12, .24, -.24, .36, -.36] : [0, .16, -.16]) L.push({ ...resoudre(s, q.x + d, q.y, e, F), x: q.x, y: q.y, dv: d, b: st ? st.frappe * .5 : 0, sortie: true });
    let m = null; for (const c of L) {
      // Le coup est jugé avec les écarts de celui qui lance : un coup trop fin pour lui ne vaut rien.
      let v = 0; for (const [a, b] of [[0, 0], [dx, dd], [-dx, -dd]]) v += valeur(s, essayer(s, c.xv + a * .8, c.e, c.sortie || !b ? c.v : allonger(s, c.v, b * .8), eq), eq, der, st);
      c.val = v / 3 + c.b + r() * .02; if (!m || c.val > m.val) m = c;
    }
    return m;
  }

  /* ----- La partie ----- */
  const place = (x, y, eq) => ({ x, y, vx: 0, vy: 0, e: 0, m: 1, rot: ((x * 7 + y * 3) % 6), w: 0, eq, pose: true });
  // Même épreuve pour tous : numéro du tirage par niveau, médian en difficulté (outils/arcade/equite.js) ; 0 au-delà.
  const TIRAGES = [2, 3, 3, 11, 8, 1, 5, 6, 6, 4, 10, 2];
  // rnd : l'épreuve (glace, neige, robot, côté de départ), la même pour tous ; ra : l'adversaire, le partenaire et le bras du clavier, au hasard. Sans reac, une seule suite.
  function creer(n, graine, mem, elan, reac, lecon) {
    const p = plan(n), rnd = alea(graine), s = { n, p, rnd, ra: reac ? alea(reac) : rnd, mem: mem || {}, ev: [], P: [], neige: [], bosses: [], gel: [], robot: null, file: [], bout: 0, sc: [0, 0], marteau: p.marteau || 0, phase: "intro", t: 0, temps: 0, pts: 0, lance: 0, mult: elan ? 1.5 : 1, brut: 0, bonus: 0, utiles: 0, jouees: 0, sco: 0, objectif: false, office: 0, suiteJ: 0,
      eff: 0, tb: 0, kd: -1, tapT: -9, casse: 0, vert: 0, fr: { f: 0, c: 0, q: 0, t: 0 }, der: null, lf: 0, lc: 0, le: -1, lecon: !!lecon && n === 0 && !(mem && mem.appris), b: { f: 0, c: 0, k: 1 }, chaleur: 0, stock: null, arme: false, use: false, miroir: false, u: 0, xv: 0, e: 0, tenu: 0, reste: TEMPS1, geste: false, x0: 1, meneur: -1, st: { pastilles: 0, sorties: 0, doubles: 0, voles: 0, matchs: 0, serie: 0, primes: 0 } };
    nouveauBout(s); return s;
  }
  // Tableaux des épreuves en solitaire : pierres déjà posées avant chaque lancer (x, y).
  const GARDES = [[[0, 11.4]], [[-.35, 11.8]], [[.4, 11.2]], [[-.2, 12], [.9, 11.2]], [[-.35, 11], [.35, 12]], [[0, 11.8]]];
  const SORTIES = [[[0, 16]], [[-.5, 15.8]], [[.3, 15.5], [.66, 16.5]], [[-.3, 15.6], [-.7, 16.6]], [[0, 15.2], [-.46, 16.2], [.46, 16.2]], [[.1, 12.2], [.1, 15.7], [-.4, 16.6]]];
  function tableau(s) { const k = s.lance, G = s.p.genre === "garde" ? GARDES : s.p.genre === "sortie" ? SORTIES : s.p.genre === "cible" ? [[]] : null; if (!G) return; const m = s.miroirT; s.P = G[k % G.length].map(q => place(q[0] * m, q[1], 1)); s.gel = []; }
  function semer(s) {
    s.neige = []; s.bosses = []; s.gel = []; const r = s.rnd;
    for (let i = 0; i < s.p.neige; i++) s.neige.push({ x: (r() - .5) * 2.2, y: 4 + (i + r() * .7) * 8 / s.p.neige, r: .42 + r() * .3, k: 1 });
    for (let i = 0; i < s.p.bosses; i++) s.bosses.push({ x: (r() - .5) * 1.4, y: 5 + (i + r() * .6) * 7 / s.p.bosses, rx: .9 + r() * .4, ry: 1.3, a: (i % 2 ? 1 : -1) * (s.n % 2 ? 1 : -1) * (.34 + r() * .2) });
    if (s.p.robot) s.robot = { x: 0, y: 8.8, r: .52, t: r() * 6, w: 1.25, amp: 1.55 };
  }
  function nouveauBout(s) {
    const p = s.p; s.P = []; s.file = []; s.vuA = false; s.dep = 0; s.use = false; s.stock = null; s.arme = false; s.meneur = -1; s.miroirT = s.rnd() < .5 ? -1 : 1; semer(s);
    if (p.genre !== "match") for (let i = 0; i < p.pierres; i++) s.file.push({ eq: 0 });
    else {
      const m = p.vol ? 1 : s.marteau; s.marteau = m;
      for (let i = 0; i < p.pierres; i++) { const moi = { eq: 0, pilon: p.mixte && i === 1 }; if (m === 0) s.file.push({ eq: 1 }, moi); else s.file.push(moi, { eq: 1 }); }
      if (p.mixte) s.P = [place(0, T + .55, m), place(0, T - 3.3, 1 - m)];   // doubles mixtes : une pierre posée d'office par équipe, dans la maison pour qui lance en dernier
      if (p.avance) s.P = [place(-.75 * s.miroirT, T - .5, 1), place(.8 * s.miroirT, T + .7, 1)]; if (s.P.length) s.meneur = compter(s.P).eq;
    }
    if (s.lecon && !s.bout) s.file.unshift({ eq: 0, lecon: true });
    s.phase = "intro"; s.t = 0; s.ev.push({ t: "bout", n: s.bout });
  }
  function departage(s) { s.P = []; s.gel = []; s.dep++; s.meneur = -1; s.file = [{ eq: 0 }, { eq: 1 }]; s.phase = "intro"; s.t = 0; s.ev.push({ t: "departage" }); }
  function suivant(s) {
    const f = s.file.shift(); if (!f) return finBout(s); s.tour = f; s.t = 0; s.eff = 0; s.casse = 0; s.der = null; s.fr = { f: 0, c: 0, q: 0, t: 0 }; s.lf = s.lc = 0; s.le = f.lecon ? 0 : -1; s.miroir = false; s.b = { f: 0, c: 0, k: 1 }; s.arme = false; f.der = !s.file.length && (s.bout === s.p.bouts - 1 || s.dep > 0);
    if (f.eq === 0 && s.p.genre !== "match") tableau(s); if (f.der && f.eq === 0) s.ev.push({ t: "derniere" });
    s.x0 = f.lecon ? .9 : (s.rnd() < .5 ? -1 : 1) * (1.36 + s.rnd() * .28); s.pen = f.lecon ? 0 : s.p.pen * Math.sign(s.x0); if (f.eq) s.x0 = Math.sign(s.x0) * (.5 + (Math.abs(s.x0) - 1.36) * 4); s.tv = 0;   // l'adversaire part de n'importe où ; le joueur, lui, se place (placer)
    s.porte = s.bonus1 = null; if (f.eq === 0 && !f.lecon) { f.or = s.p.or && s.file.filter(z => z.eq === 0).length === s.p.pierres - 3; f.db = s.p.double && !s.file.some(z => z.eq === 0) && !s.dep; if (s.p.portes) { const y = (s.p.robot ? 4.4 : 6.2) + s.rnd() * (s.p.robot ? 2.4 : 3); s.porte = { x: borne(s.x0 * (1 - y / T) + (s.rnd() - .5) * .9, -1.6, 1.6), y, l: .62, ok: 0 }; } if (s.p.bon) { const a = s.rnd() * 6.283, d = .55 + s.rnd() * .5; s.bonus1 = { x: Math.cos(a) * d, y: T + Math.sin(a) * d }; } }
    if (f.eq === 1 || f.pilon) { s.montre = f.pilon || !s.vuA || f.der; s.vuA = s.vuA || f.eq === 1; s.phase = "pense"; return; }
    s.u = s.u0 = 0; s.xv = s.xv0 = s.x0; s.alk = .8 + s.ra() * .45; s.e = 0; s.tenu = 0; s.phase = "vise"; s.reste = s.geste || s.office ? TEMPS : TEMPS1;
  }
  function lancerPierre(s, xv, e, v, eq, o) {
    const q = { ...partir(s, xv, e, v), rot: 0, w: e ? e * 2.4 : 1.1, eq, n: s.lance, ...o }; s.P.push(q); s.q = q; q.orr = eq === 0 && !!(s.tour.or || s.tour.db); s.phase = "glisse"; s.t = 0; s.tb = 0; s.kd = -1; s.tapT = -9; s.vert = 0; s.perdu = false; s.examen = .3; s.avant = s.P.filter(z => z !== q && dedans(z)); s.gardes = s.P.filter(z => z !== q).map(z => [z, z.x, z.y]); s.ev.push({ t: "part", eq, v, pile: q.pile }); s.balaye = 0; s.frole = false;
  }
  /* Les gestes du joueur. tirer(s, u, xv) : le recul du lanceur, longueur u (0 à 1) et point visé xv (mètres, sur la ligne du centre). Le bras tremble quand on tient trop longtemps. */
  // placer(s, x) : avant de tirer, le lanceur glisse le long du départ ; la ligne part de là. Le temps de tir ne presse pas pendant qu'on se place (quatorze secondes au plus). La glace, elle, penche toujours du même côté.
  const placer = (s, x) => { if (s.phase !== "vise" || s.tour.eq) return false; s.geste = true; s.x0 = s.xv = s.xv0 = (x < 0 ? -1 : 1) * borne(Math.abs(x), XM, XP); if (s.tv < 14) s.reste = Math.max(s.reste, 5); return true; };
  const geste = s => { if (!s.geste) { s.geste = true; s.reste = TEMPS; } };
  const tirer = (s, u, xv) => { if (s.phase !== "vise" && s.phase !== "tire") return; geste(s); s.u0 = borne(u, 0, 1); s.xv0 = borne(xv, -2.6, 2.6); if (s.phase === "vise" && s.u0 > .015) { s.phase = "tire"; s.tenu = 0; } tremblement(s); };
  const crochet = (s, e) => { if (s.phase !== "tire") return; s.e = s.e === -e ? 0 : e; s.ev.push({ t: "crochet", e: s.e }); };
  function tremblement(s) { const a = doux((s.tenu - 1) / 2.6) * s.p.tremble, t = s.tenu; s.tr = a; s.u = borne(s.u0 + a * .035 * (Math.sin(t * 5.3) + .6 * Math.sin(t * 8.9 + 1)), 0, 1); s.xv = borne(s.xv0 + a * .3 * (Math.sin(t * 4.1 + 2) + .5 * Math.sin(t * 7.3)), -2.7, 2.7); }
  // Force juste : l'arrêt un peu avant le centre, à portée de balai, ou la frappe quand il y a une pierre à sortir. 2 : pile ; 1 : bonne zone ; 0 : ni l'une ni l'autre.
  const cibleSortie = s => s.p.genre === "sortie" || s.P.some(q => q.eq === 1 && dedans(q));
  const force = (s, u) => { if (cibleSortie(s) && u > .8) return Math.abs(u - UC) < .025 ? 2 : 1; if (s.p.genre === "sortie") return 0; const d = distDe(vDe(u)) / s.p.mu - T + AVB; return Math.abs(d) < .24 ? 2 : d > -1.5 && d < AVB + .6 ? 1 : 0; };
  // Justesse du lâcher, de 0 à 1 : au centimètre près, c'est elle qui départage deux bons joueurs.
  const justesse = (s, u) => borne(1 - (cibleSortie(s) && u > .8 ? Math.abs(u - UC) / .06 : Math.abs(distDe(vDe(u)) / s.p.mu - T + AVB) / .9), 0, 1);
  const monter1 = s => { s.mult = Math.min(4, s.mult + .5); };
  function lacher(s) {
    if (s.phase !== "tire") return false; if (s.u0 < .05) { s.phase = "vise"; return false; }
    const f = force(s, s.u), pile = f === 2 && !s.tour.lecon, o = { pile, just: justesse(s, s.u) }; if (!s.tour.lecon) s.lance++; s.office = 0; s.dernier = { u: s.u, xv: s.xv, f }; if (pile) { monter1(s); s.ev.push({ t: "pile" }); }
    if (s.arme && s.stock) { if (s.stock === "leste") { o.m = 3; o.leste = true; } else if (s.stock === "gel") o.gel = true; s.ev.push({ t: "special", k: s.stock }); s.stock = null; s.arme = false; }
    // Le lanceur part en fente : la pierre accélère régulièrement du recul jusqu'à la ligne, où elle a tout juste la vitesse voulue.
    const v = vDe(s.u), y0 = -DEP - REC * s.u; s.el = { eq: 0, xv: s.xv, e: s.e, v, o, y0, t: 0, te: -2 * y0 / v, u: s.u }; s.phase = "elan"; s.t = 0; s.ev.push({ t: "elan", v }); return true;
  }
  const annuler = s => { if (s.phase === "tire") { s.phase = "vise"; s.u = s.u0 = 0; s.e = 0; } }, armer = s => { if (s.stock && (s.phase === "vise" || s.phase === "tire")) { s.arme = !s.arme; return true; } return false; };
  // Le balai suit un battement régulier : un anneau se referme toutes les p.bat secondes, dès le lâcher. À chaque fermeture, un choix : à gauche, à droite, ou rien.
  // Alterner les côtés : elle va plus loin, tout droit. Rester du même côté : elle tourne de ce côté. Rien : elle ralentit.
  // Un seul appui compte par battement ; un deuxième, ou deux appuis trop rapprochés, cassent le rythme et la glace n'y gagne rien jusqu'au suivant.
  const FPILE = .06, FBON = .135;
  const battement = (s, t) => { const x = t / s.p.bat - 1, k = Math.round(x); return [k, (x - k) * s.p.bat]; };
  const peutBalayer = s => s.phase === "glisse" && s.q.eq === 0 && !s.q.touche && !s.q.office && !s.q.hors;
  function frotter(s, cote) {
    if (!peutBalayer(s)) return 0; const B = s.p.bat, d = s.der, c = cote < 0 ? -1 : cote > 0 ? 1 : d ? -d.c : 1, bi = s.mem.biais || 0, [k, e] = battement(s, s.tb - bi), vite = s.tb - s.tapT < .34 * B; s.tapT = s.tb;
    if (k < 0) return 0;
    if (k <= s.kd || vite) { s.casse = B * 1.1; s.kd = Math.max(s.kd, k); s.fr.q = s.fr.t = 0; s.vert = 0; s.der = null; s.ev.push({ t: "casse", c }); return 1; }
    const a = Math.abs(e) / s.p.fen, q = a < FPILE ? 1 : a < FBON ? .75 : .1; s.kd = k; if (Math.abs(e) < .2) s.mem.biais = borne(bi + e * .15, -.05, .1);   // le retard propre à l'écran et au doigt s'efface tout seul
    const suite = d && k - d.k < 3, meme = suite && d.c === c; s.fr = !suite ? { f: .6, c: .35 * c } : meme ? { f: .4, c } : { f: 1, c: 0 }; s.fr.q = q; s.fr.t = B * 1.12; s.der = q > .5 ? { c, k } : null; s.vert = q > .5 ? s.vert + 1 : 0;
    s.ev.push({ t: "coup", c, q, e, sens: s.fr.c ? c : 0, suite: s.vert }); if (s.le >= 0) apprendre(s, q > .5 && suite, meme); return 2;
  }
  // La pierre d'apprentissage : alterner (0), d'un seul côté (1), laisser glisser (2). On avance quand c'est fait, ou quand la pierre est trop loin.
  function apprendre(s, bon, meme) { if (bon && (s.le === 0 ? !meme : meme)) s.fait = (s.fait || 0) + 1; if (s.le === 0 && s.fait > 2) { s.le = 1; s.fait = 0; s.ev.push({ t: "lecon", n: 1 }); } else if (s.le === 1 && s.fait > 1) { s.le = 2; s.ev.push({ t: "lecon", n: 2 }); } }

  // L'allure du temps : la pierre du joueur glisse au ralenti, de plus en plus en approchant de la maison, pour laisser le temps de balayer ;
  // l'adversaire joue vite, et une pierre qui ne peut plus rien changer est expédiée.
  function allure(s) { if (s.phase !== "glisse") return 1; const q = s.q; if (s.le >= 0) return s.le < 2 ? .42 : .8; if (q.eq === 1 && !q.touche) return 2.7; if (s.perdu) return 3.2; if (q.touche || q.hors) return s.P.some(z => !z.hors && Math.hypot(z.vx, z.vy) > 1.6) ? 1 : 2.3; return mel(.72, .48, doux((q.y - 4) / 8)); }
  function avancer(s, dt) { const a = allure(s), n = Math.ceil(a); for (let i = 0; i < n; i++) avancer1(s, dt * a / n, dt / n); }
  // L'écart de l'adversaire : le côté se tire au sort, l'ampleur presque pas. Ni coup de génie ni cadeau : c'est la main du joueur qui fait le résultat.
  const ecart = s => (s.ra() < .5 ? -1 : 1) * (.85 + .35 * s.ra());
  function avancer1(s, dt, reel) {
    s.t += dt; if (s.phase !== "fin") s.temps += reel; const p = s.p; if (s.robot) { s.robot.t += dt; s.robot.x = Math.sin(s.robot.t * s.robot.w) * s.robot.amp; }
    if (s.phase === "intro") { if (s.t > .4) suivant(s); }
    else if (s.phase === "vise" || s.phase === "tire") {
      if (s.phase === "tire") { s.tenu += dt; tremblement(s); } s.reste -= dt; s.tv += dt;
      if (s.reste <= 0 && s.tour.lecon && s.phase !== "tire") { s.mem.appris = 1; return suivant(s); }
      if (s.reste <= 0 && !(s.phase === "tire" && lacher(s))) {                // personne : la pierre part toute seule, sans rien rapporter ; deux de suite et la partie s'arrête
        s.lance++; s.mult = 1; s.mem.serie = 0; if (++s.office > 1) { s.abandon = true; s.reussi = false; s.ev.push({ t: "mot", m: "Partie arrêtée", d: "Deux pierres sans joueur", k: "rate" }); return terminer(s); }
        lancerPierre(s, s.x0, 0, vDe(.05 + s.ra() * .2), 0, { office: true }); s.ev.push({ t: "mot", m: "Temps écoulé", d: "Lancer d'office", k: "rate" });
      }
    } else if (s.phase === "elan") { const l = s.el; if ((l.t += dt) >= l.te) lancerPierre(s, l.xv, l.e, l.v, l.eq, l.o);
    } else if (s.phase === "pense") {
      if (s.t > (s.montre ? .5 : .24)) { const f = s.tour, a = f.pilon ? { frappe: 0, garde: 0 } : ADV[p.adv], dx = f.pilon ? .3 : p.dx, dd = f.pilon ? .7 : p.dd, c = choisir(s, f.eq, a, { dx, dd });
        const xv = c.xv + ecart(s) * dx, v = c.sortie ? c.v * (1 + ecart(s) * .03) : borne(allonger(s, c.v, ecart(s) * dd - (f.pilon ? 1.3 : 0)), 5, V2); if (!s.montre) return lancerPierre(s, xv, c.e, v, f.eq); const u = borne(uDe(v), 0, 1), y0 = -DEP - REC * u; s.el = { eq: f.eq, xv, e: c.e, v, o: {}, y0, t: 0, te: -2 * y0 / v, u }; s.phase = "elan"; s.t = 0; }
    } else if (s.phase === "glisse") { s.tb += reel; glisse(s, dt, reel); }
    else if (s.phase === "pose") { if (s.t > (s.tour && s.tour.eq ? .26 : .42)) suivant(s); }
    else if (s.phase === "compte") { if (s.t > 1.05 && s.suite) { const f = s.suite; s.suite = null; f(); } }
  }
  // Les gestes vivent au temps du joueur (reel), la glace au temps ralenti de la pierre (dt).
  function balayer(s, dt, reel) {
    const q = s.q, b = s.b, r = s.fr; s.casse = Math.max(0, s.casse - reel); r.t -= reel;
    if (q.touche || q.hors || q.eq) { b.f = b.c = 0; s.eff = 0; return; }
    const w = Math.min(1, reel * 14), e = s.eff += ((r.t > 0 && !s.casse ? r.q : 0) - s.eff) * w; if (r.t > 0) { s.lf += (r.f - s.lf) * w; s.lc += (r.c - s.lc) * w; }
    b.c = e * s.lc; b.f = e * s.lf; b.k = s.miroir ? 2 : q.pile ? 1.12 : 1;
    if (e > .7) { s.balaye += reel; if (!s.use && s.chaleur < 1 && !s.stock) { s.chaleur = Math.min(1, s.chaleur + (r.q === 1 ? .28 : .17) * reel); if (s.chaleur >= 1) { s.use = true; s.chaleur = 0; if (s.p.special === "miroir") { s.miroir = true; s.ev.push({ t: "special", k: "miroir" }); } else { s.stock = s.p.special; s.ev.push({ t: "gagne", k: s.stock }); } } } }
    if (e > .3) for (const z of s.neige) if (Math.hypot(q.x - z.x, q.y + .4 - z.y) < z.r + .25) z.k = Math.max(0, z.k - 2.4 * e * dt);
  }
  function glisse(s, dt, reel) {
    balayer(s, dt, reel); const q0 = s.q; let va = false;
    for (const q of s.P) {
      if (q.hors || !(q.vx || q.vy)) continue; if (pas(s, q, q === q0 ? s.b : RIEN, dt, true)) va = true; q.rot += q.w * dt; q.w *= 1 - .25 * dt;
      if (dehors(q)) { q.hors = true; q.fuite = 0; s.ev.push({ t: "sort", x: q.x, y: q.y, q }); }
    }
    const R0 = s.robot; if (R0 && !q0.touche && !q0.hors) { const dx = q0.x - R0.x, dy = q0.y - R0.y, d = Math.hypot(dx, dy); if (d < R0.r + RS) { const nx = dx / d, ny = dy / d, w = q0.vx * nx + q0.vy * ny; if (w < 0) { q0.vx = (q0.vx - 1.6 * w * nx) * .6; q0.vy = (q0.vy - 1.6 * w * ny) * .6; } q0.touche = q0.devie = true; s.ev.push({ t: "choc", x: q0.x, y: q0.y, v: 4, nx: -nx, ny: -ny, robot: true }); } }
    chocs(s, s.P, s.ev);
    if (q0.eq === 0 && !q0.touche && !q0.hors) { const G = s.porte; if (G && !G.ok && q0.y >= G.y) { G.ok = Math.abs(q0.x - G.x) < G.l - .08 ? 1 : -1; if (G.ok > 0) { q0.porte = true; s.st.primes++; monter1(s); } s.ev.push({ t: "porte", ok: G.ok > 0, x: G.x, y: G.y }); } for (const z of s.gardes) if (!z[3] && z[2] < T - R && q0.y > z[2]) { z[3] = 1; if (Math.abs(q0.x - z[1]) < .95) s.frole = true; } }
    // Plus rien à espérer d'une pierre trop courte ou perdue de côté, même balayée à fond : on n'attend pas.
    if (q0.eq === 0 && !q0.touche && !q0.hors && !s.perdu && s.le < 0 && (s.examen -= dt) < 0) { s.examen = .25; const r = predire(s, q0, { b: { f: 1, c: 0, k: s.miroir ? 2 : 1 }, choc: true, dt: 1 / 30 }); if (r.court || q0.office && r.hors) s.perdu = true; }
    if (va || s.t < .1) return;
    if (q0.y < HOG && !q0.hors) { q0.hors = true; q0.court = true; s.ev.push({ t: "sort", x: q0.x, y: q0.y, q: q0 }); }
    for (const q of s.P) if (q !== q0 && !q.hors && q.y < HOG - .5) q.hors = true;
    if (q0.gel && !q0.hors) { s.gel.push({ x: q0.x, y: q0.y, r: .85, q: q0, eq: q0.eq }); s.ev.push({ t: "gel", x: q0.x, y: q0.y }); }
    juger(s);
  }
  // La pierre s'arrête. Qualité du lancer (0 à 1,5) fois le multiplicateur : c'est ce qui fait le score, voir score().
  function juger(s) {
    if (s.tour.lecon) { s.phase = "pose"; s.t = -.7; s.mem.appris = 1; s.le = -1; s.ev.push({ t: "mot", m: "C'est compris !", d: "À vous : " + s.p.pierres + " pierres", k: "ok", lecon: true }, { t: "lecon", n: 3 }); return; }
    const q = s.q, moi = q.eq === 0 && !q.office, p = s.p, sorties = s.avant.filter(z => z.eq !== q.eq && !dedans(z)).length, a = anneau(q); let m = null, k = "ok"; s.phase = "pose"; s.t = 0;
    const men = compter(s.P).eq, av0 = s.meneur; s.meneur = men; const bascule = p.genre === "match" && av0 >= 0 && men >= 0 && men !== av0;
    if (moi) {
      s.jouees++;
      const cache = !q.hors && cachee(s.P, q) && a > 0; s.st.sorties += sorties; const M1 = p.genre === "match", garde1 = M1 && !q.hors && q.y < T - R && q.y > T - 4.6 && Math.abs(q.x) < 1.1 && s.file.length > 1; let val = a === 5 ? 1 : a === 3 ? .9 : a === 2 ? (M1 ? .35 : .55) : a ? (M1 ? .15 : .25) : 0, just = q.just || 0, g = null;
      if (a || sorties) { s.mem.serie = (s.mem.serie || 0) + 1; s.st.serie = Math.max(s.st.serie, s.mem.serie); } else s.mem.serie = 0;
      if (sorties > 1) { m = sorties > 2 ? "Triple sortie !" : "Double sortie !"; k = "or"; s.st.doubles++; s.bonus += 90 * (sorties - 1); } else if (a === 5) { m = "Pastille !"; k = "or"; } else if (bascule && men === 0) { m = "Volé !"; k = "or"; } else if (sorties) m = "Sortie !"; else if (q.devie) { m = "Déviée"; k = "rate"; } else if (s.frole && a > 1 && p.genre !== "garde") m = "Contournée !"; else if (cache) m = "Bien cachée !"; else if (a === 3) m = "Tout près !"; else if (a) m = "Dans la maison"; else if (q.court) { m = "Trop court"; k = "rate"; } else if (q.hors) { m = q.y > FIN - .1 ? "Trop long" : "Sortie de piste"; k = "rate"; } else m = q.y < T - R ? "En garde" : "Trop long";
      if (a === 5) s.st.pastilles++; if (sorties) val = Math.max(val, .85) + (a ? .15 : 0) + .2 * (sorties - 1); if (cache) val += .25; else if (s.frole && a > 1) val += .15; if (garde1) { val = Math.max(val, 1 - .3 * Math.abs(q.x)); just = Math.max(just, 1 - Math.abs(q.x)); } else if (q.y < T - R && !q.hors && M1) val = Math.max(val, .3); if (bascule && men === 0) val = Math.max(val, .8);
      if (p.genre === "cible") { g = q.devie ? 0 : a; if (q.devie) val = 0; }
      if (p.genre === "garde") { const bouge = s.gardes.some(z => Math.hypot(z[0].x - z[1], z[0].y - z[2]) > .1); g = bouge ? 0 : a + (cache && a > 1 ? 1 : 0); if (bouge) { m = "Garde touchée"; k = "rate"; val = 0; } }
      if (p.genre === "sortie") { const S = s.P.filter(z => z.eq === 1 && dedans(z)).length; g = sorties * 2 + (a ? 1 : 0); if (!S && sorties) { if (sorties < 2) m = "Maison vide !"; k = "or"; val += .15; } else if (!sorties) { m = "Rien ne sort"; k = "rate"; val = 0; } }
      const B1 = s.bonus1, dou = s.tour.or || s.tour.db, cou = B1 && !q.hors && Math.hypot(q.x - B1.x, q.y - B1.y) < RS + .2; if (cou && k !== "rate") { m = "Bonus recouvert !"; k = "or"; if (g != null) g += 3; s.st.primes++; } if (dou && k !== "rate") { if (g) g *= 2; m += " x2"; }
      if (k === "rate") s.mult = Math.max(1, s.mult - .5); else if (val >= .65) monter1(s);
      if (k !== "rate") { val = (Math.min(1, val) + (s.tour.pilon ? 0 : .4 * just) + (q.porte ? .1 : 0) + (cou ? .1 : 0)) * (dou ? 2 : 1); s.utiles++; } s.brut += val * s.mult; const avant = s.objectif; if (g != null) { s.pts += g; s.ev.push({ t: "pts", g }); s.objectif = s.pts >= p.but; }
      const gain = verser(s, k !== "rate"), G = plus(gain); s.suiteJ = k === "rate" ? 0 : s.suiteJ + 1;
      s.ev.push({ t: "mot", m, d: !gain ? "" : s.objectif && !avant ? G + ", objectif atteint" : G + (g ? ", " + g + (g > 1 ? " marques" : " marque") : ""), k, x: q.x, y: q.y, serie: s.suiteJ, gain });
    } else if (q.eq) { const nb = s.avant.filter(z => z.eq === 0 && !dedans(z)).length; if (bascule && men === 1) s.ev.push({ t: "mot", m: "Il vous passe devant", d: "", k: "adv" }); else if (nb) s.ev.push({ t: "mot", m: nb > 1 ? "Aïe, deux d'un coup" : "Bien sortie", d: "", k: "adv" }); }
    if (bascule) s.ev.push({ t: "bascule", eq: men }); s.bonus1 = s.porte = null; s.ev.push({ t: "score" });
  }
  function finBout(s) {
    const p = s.p; if (p.genre !== "match") { s.reussi = s.pts >= p.but; return terminer(s); }
    if (s.dep) {
      const d = e => { const q = s.P.find(z => z.eq === e && !z.hors); return q ? dc(q) : 99; }, a = d(0), b = d(1); s.phase = "compte"; s.t = 0; s.compte = { eq: a < b ? 0 : b < a ? 1 : -1, n: 0, L: s.P.filter(z => !z.hors).sort((x, y) => dc(x) - dc(y)).slice(0, 1), dep: true };
      s.suite = () => { if (a === b && s.dep < 3) return departage(s); s.reussi = a < b; terminer(s); }; return;
    }
    const c = compter(s.P), vole = c.n && c.eq === 0 && s.marteau === 1, vol2 = c.n && c.eq === 1 && s.marteau === 0; s.compte = { ...c, vole, vol2 }; s.phase = "compte"; s.t = 0;
    if (c.n) { s.sc[c.eq] += c.n; if (c.eq === 0) { s.bonus += 45 * c.n; if (vole) { s.bonus += 120; s.st.voles++; } } s.marteau = 1 - c.eq; } s.compte.gain = verser(s);
    s.ev.push({ t: "compte", c: s.compte }, { t: "score" });
    s.suite = () => { s.bout++; if (s.bout < p.bouts) nouveauBout(s); else if (s.sc[0] === s.sc[1]) departage(s); else { s.reussi = s.sc[0] > s.sc[1]; terminer(s); } };
  }
  function terminer(s) { s.phase = "fin"; if (s.reussi && s.p.genre !== "match") { const gain = verser(s); if (gain) s.ev.push({ t: "mot", m: "Objectif tenu", d: plus(gain), k: "or", gain }); } if (s.reussi && s.p.genre === "match") { s.st.matchs++; s.objectif = true; const gain = verser(s); s.ev.push({ t: "mot", m: "Victoire !", d: plus(gain), k: "or", gain }); } s.phase = "fin"; s.t = 0; s.ev.push({ t: "fin" }); }
  // Score : une seule somme, celle du haut de l'écran ; chaque pierre y verse ce qu'elle annonce. La qualité d'une pierre fois le multiplicateur (x1 à x4 : un demi de plus
  // pour une force pile, un demi pour un bon placement, un demi de moins sur une faute), plus les bonus de risque (double sortie, points par bout, bout volé), fait la part libre.
  // Une réussite vaut 1 000 et toute la part libre. Cette somme se gagne pierre après pierre (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : chacune en
  // verse la part du chemin qu'elle fait vers l'objectif ; au match, la victoire paie le dernier cinquième. Un niveau manqué garde tout ce qu'il a gagné. Le tout fois l'échelle du niveau.
  // La puissance sous un : une pierre bien placée paie presque comme une parfaite ; mais une seule pierre moins bonne suffit à perdre la quatrième étoile.
  // Le repère est la partie sans faute de ce niveau-ci : chaque pierre réussie, force pile, multiplicateur au plus haut dès qu'il se peut, pierres doubles comprises. Le bonus ne fait que l'appoint.
  function parfait(s) { const p = s.p; if (p.parfait) return p.parfait; let S = 0, m = 1; for (let b = 0; b < p.bouts; b++) for (let i = 0; i < p.pierres; i++) { const pil = p.mixte && i === 1; m = Math.min(4, m + (pil ? .5 : 1)); S += m * ((pil ? 1 : 1.4) + (p.portes && !pil ? .06 : 0) + (p.bon && !pil ? .03 : 0)) * (p.or && i === 2 || p.double && i === p.pierres - 1 ? 2 : 1); } return p.parfait = S; }
  // Au-dessus de 90 % de cette partie, la pente double : c'est là que se joue la quatrième étoile.
  function libre(s) { const x = s.brut * s.p.k / parfait(s); return 1450 * (x < .9 ? .919 * Math.sqrt(x / .9) : Math.min(1.05, .919 + 1.7 * (x - .9))) + Math.min(80, s.bonus * .5); }
  // acquis : la part déjà gagnée, de 0 à 1. Hors match, l'objectif compte à mesure des pierres jouées : une seule belle pierre ne paie pas tout. Au match, une pierre manquée fait la moitié du chemin, payée par la suivante. PART : ce que valent le chemin fait tant que l'objectif, ou la victoire, manque ; assez pour qu'une défaite de peu vaille presque une victoire de peu, trop peu pour qui répète le même tirage.
  const PART = .8, acquis = s => { const j = Math.min(1, s.jouees / (s.p.pierres * s.p.bouts)); return s.phase === "fin" && s.objectif ? 1 : s.p.genre === "match" ? PART * (.5 * j + .5 * Math.min(1, s.utiles / (s.p.pierres * s.p.bouts))) : (s.objectif ? 1 : PART * s.pts / s.p.but) * (.3 + .7 * j); };
  const chemin1 = s => s.p.genre === "match" ? s.utiles / (s.p.pierres * s.p.bouts) : s.pts / s.p.but;
  // Ce que montrent les étoiles pendant la partie : le score, plus la part déjà gagnée de ce que vaudrait l'arrivée au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, le score aussi.
  function enVue(s) {
    if (s.phase === "fin") return s.sco; const c = s.p.coef, m = s.p.genre === "match", N = s.p.pierres * s.p.bouts, y = Math.min(1, (m ? s.utiles : Math.max(0, s.lance - (/glisse|elan/.test(s.phase) ? 1 : 0))) / N), x = s.objectif ? Math.max(y, 0.5) : Math.min(0.95, chemin1(s)), r = Object.create(s); r.brut = s.brut / Math.max(y, 0.1); r.bonus = s.bonus / Math.max(y, 0.1);
    return s.sco + x * Math.max(0, Math.min(3000, 1000 + libre(r)) * c - s.sco);
  }
  function verser(s, utile) {                                                  // utile : une pierre qui sert fait toujours monter le score ; une pierre manquée ne verse rien
    const p = s.p, l = libre(s), u = acquis(s), av = s.sco; if (utile === false) return 0;
    s.sco = Math.max(av, Math.min(3000 * p.coef, Math.max(av + (utile ? 1 : 0), Math.round((1000 * u + (.1 + .9 * u) * l) * p.coef)))); return s.sco - av;
  }
  const plus = v => "+" + v.toLocaleString("fr-FR"), score = s => s.sco;
  const coeur = { TIRAGES, AVB, XM, XP, placer, PAS, T, R, RS, LX, HOG, FIN, UC, NIVEAUX, TOURNEE, ADV, plan, creer, avancer, tirer, crochet, lacher, annuler, armer, frotter, battement, peutBalayer, DEP, REC, predire, partir, resoudre, choisir, essayer, compter, cachee, dc, dedans, anneau, vDe, uDe, uPour, vPour, distDe, allonger, force, cibleSortie, score, enVue, libre, parfait, alea, gauss, valeur, allure };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }

  /* ================= Le dessin ================= */
  const { W, N, C, Y, O, V, G, monter, boucle, texte, vib } = PharmacoSocle, H = 620, HAUT = 40, MOI = "#6A45D9", ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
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

  const teinteH = (c, k) => "#" + teinte(c, k).match(/\d+/g).map(v => (+v).toString(16).padStart(2, "0")).join("");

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

  /* ----- Les joueurs : un squelette en mètres (x à droite, y devant, z en haut), des os de longueur fixe, projeté puis habillé ----- */
  const OS = { cuisse: .45, tibia: .44, chev: .08, dos: .5, epaule: .19, hanche: .1, bras: .3, avant: .29, tete: .13 };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nor = a => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mv = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  // Deux os de a vers t, le coude ou le genou du côté de v ; trop loin, le bout s'arrête à portée : un os ne s'étire jamais.
  function plier(a, t, l1, l2, v) { const d = sous(t, a), n = Math.hypot(...d) || 1e-6, L = borne(n, Math.abs(l1 - l2) + .02, l1 + l2 - .004), k = d.map(x => x / n), c = v[0] * k[0] + v[1] * k[1] + v[2] * k[2], w = nor(add(v, k, -c)), u = (l1 * l1 - l2 * l2 + L * L) / (2 * L); return [add(add(a, k, u), w, Math.sqrt(Math.max(0, l1 * l1 - u * u))), add(a, k, L)]; }
  // p : B le bassin, H l'axe du dos, F le devant, pi les pieds [x, y, z, cap], ma les mains visées, ge et co les côtés des genoux et des coudes, T et M la tête et le haut du balai, re le regard.
  function ossature(p) {
    const H = nor(p.H), D = nor(croix(p.F, H)), A = croix(H, D), j = { B: p.B, H, D, A, C: add(p.B, H, OS.dos), S: [], hi: [], ge: [], pi: [], cap: [], mu: [], ma: [], T: p.T, M: p.M, re: nor(p.re || A) };
    [-1, 1].forEach((s, i) => { j.S.push(add(add(p.B, H, OS.dos * .92), D, s * OS.epaule)); j.hi.push(add(p.B, D, s * OS.hanche)); const f = p.pi[i], [k, a] = plier(j.hi[i], [f[0], f[1], f[2] + OS.chev], OS.cuisse, OS.tibia, p.ge ? p.ge[i] : add(A, D, s * .3)); j.ge.push(k); j.pi.push(a); j.cap.push(f[3] || 0);
      const [c, m] = plier(j.S[i], p.ma[i], OS.bras, OS.avant, p.co ? p.co[i] : add(add([0, 0, -.8], D, s * .7), A, -.3)); j.mu.push(c); j.ma.push(m); });
    j.te = add(add(j.C, nor(add(H, [0, 0, 1], .5)), .2), j.re, .03); return j;
  }
  const HABITS = {}, habit = (c, n) => HABITS[c + n] || (HABITS[c + n] = { c: teinte(c, 0), l: teinte(c, .3), o: teinte(c, -.36), t: teinte(c, -.66) });
  // Un membre : une forme effilée d'un cercle à l'autre ; un buste : l'enveloppe de quelques cercles.
  const gaine = (a, b, ra, rb) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.moveTo(a[0] - Math.sin(an) * ra, a[1] + Math.cos(an) * ra); g.arc(a[0], a[1], ra, an + 1.571, an + 4.712); g.arc(b[0], b[1], rb, an - 1.571, an + 1.571); g.closePath(); };
  function bosse(C1, e) {
    const L = []; for (const [x, y, r] of C1) for (let i = 0; i < 10; i++) L.push([x + (r + e) * Math.cos(i * .6283), y + (r + e) * Math.sin(i * .6283)]); L.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const f = Q => { const Z = []; for (const p of Q) { while (Z.length > 1 && (Z[Z.length - 1][0] - Z[Z.length - 2][0]) * (p[1] - Z[Z.length - 2][1]) - (Z[Z.length - 1][1] - Z[Z.length - 2][1]) * (p[0] - Z[Z.length - 2][0]) <= 0) Z.pop(); Z.push(p); } Z.pop(); return Z; }, E = f(L).concat(f(L.slice().reverse())), n = E.length;
    for (let i = 0; i <= n; i++) { const a = E[i % n], b = E[(i + 1) % n], X = (a[0] + b[0]) / 2, Z = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], X, Z) : g.moveTo(X, Z); } g.closePath();
  }
  // o : { c maillot, b pantalon, t charlotte, logo, gant, omb : ombre }
  function joueur(p, o) {
    const j = ossature(p), S = q => P(q[0], q[1], q[2]), b0 = S(j.B), k = b0[2]; if (b0[3] < .9 || b0[0] < -160 || b0[0] > LG + 160 || k < 4) return j;
    const fin = k > 40, A = habit(o.c, ""), J1 = habit(o.b || "#33276E", ""), PO = habit("#F2C9A5", ""), GA = habit(o.gant || "#FFF3D0", ""), CH = habit("#231A52", ""), CA = habit(o.t || "#9ED8EE", ""), L = [], lum = -1;
    // L'ombre : le squelette couché sur la glace, d'un seul tenant.
    { const om = o.omb || [.25, .1, .34], G1 = q => P(q[0] + q[2] * .3 * Math.sign(om[0] || 1), q[1] + q[2] * .22, 0), ec = r => r * k; g.fillStyle = "rgba(20,14,70," + Math.min(.3, om[2] * .75) + ")"; g.beginPath(); const tr = (a, b, r) => { const x = G1(a), y = G1(b); if (x[3] > .6 && y[3] > .6) gaine(x, y, ec(r), ec(r)); }; for (const i of [0, 1]) { tr(j.hi[i], j.ge[i], .07); tr(j.ge[i], j.pi[i], .055); tr(j.S[i], j.mu[i], .05); tr(j.mu[i], j.ma[i], .045); } tr(j.B, j.C, .16); tr(j.C, j.te, .1); if (j.T && j.M) tr(j.T, j.M, .02); g.fill(); }
    const piece = (d, c, chemin, x0, y0, x1, y1, det) => L.push({ d, c, chemin, b: [x0, y0, x1, y1], det }), tige = (a0, a1, ra, rb, c, dz, det) => { const a = S(a0), b = S(a1); if (a[3] < .6 || b[3] < .6) return; const ka = a[2], kb = b[2], an = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(an), ny = Math.cos(an), w = Math.max(ra * ka, rb * kb), sg = nx * lum - ny * .8 > 0 ? 1 : -1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; piece((a[3] + b[3]) / 2 + (dz || 0), c, e => gaine(a, b, ra * ka + e, rb * kb + e), mx + nx * w * sg, my + ny * w * sg, mx - nx * w * sg, my - ny * w * sg, det && (() => det(a, b, an, ka))); };
    const bande = (u, r, c) => (a, b, an, kk) => { const X = mel(a[0], b[0], u), Z = mel(a[1], b[1], u), n = r * kk; g.strokeStyle = c; g.lineWidth = .035 * kk; g.lineCap = "butt"; g.beginPath(); g.moveTo(X - Math.sin(an) * n, Z + Math.cos(an) * n); g.lineTo(X + Math.sin(an) * n, Z - Math.cos(an) * n); g.stroke(); };
    for (const i of [0, 1]) {
      const a = j.pi[i], f = j.cap[i], d = [Math.sin(f), Math.cos(f), p.pi[i][4] || 0], ta = [a[0] - d[0] * .07, a[1] - d[1] * .07, Math.max(.045, a[2] - .045 - d[2] * .07)], po = [a[0] + d[0] * .17, a[1] + d[1] * .17, Math.max(.035, a[2] - .05 + d[2] * .17)];
      tige(ta, po, .058, .045, CH, -.02); tige(j.ge[i], a, .075, .052, J1, 0); tige(j.hi[i], j.ge[i], .108, .078, J1, .01, 0);
    }
    const T0 = [j.hi[0], j.hi[1], add(j.B, j.H, .24), add(add(j.B, j.H, .36), j.A, .03), add(j.S[0], j.H, -.03), add(j.S[1], j.H, -.03), add(j.C, j.H, -.03)], RT = [.112, .112, .125, .14, .088, .088, .09], TP = T0.map(S), c0 = S(add(j.B, j.H, .26)), an = Math.atan2(TP[6][1] - b0[1], TP[6][0] - b0[0]), w = .2 * k, sg = -Math.sin(an) * lum - Math.cos(an) * .8 > 0 ? 1 : -1, tx = -Math.sin(an) * w * sg, ty = Math.cos(an) * w * sg;
    piece(c0[3], A, e => bosse(TP.map((q, i) => [q[0], q[1], RT[i] * q[2]]), e), c0[0] + tx, c0[1] + ty, c0[0] - tx, c0[1] - ty, () => {
      // Le bas de la veste, puis le logo, à plat sur le dos quand il nous fait face.
      const x0 = S(add(add(j.B, j.H, .1), j.D, -.13)), x1 = S(add(add(j.B, j.H, .1), j.D, .13)), xm = S(add(add(j.B, j.H, .1), j.A, -.14)); g.strokeStyle = "rgba(255,251,242,.75)"; g.lineWidth = Math.max(.8, .03 * k); g.lineCap = "round"; g.beginPath(); g.moveTo(x0[0], x0[1]); g.quadraticCurveTo(xm[0], xm[1], x1[0], x1[1]); g.stroke();
      const dos = add(add(j.B, j.H, .3), j.A, -.15), v = nor(sous([cx, cy, cz], dos)), fa = -(v[0] * j.A[0] + v[1] * j.A[1] + v[2] * j.A[2]); if (fa > .12 && k > 24) { const O2 = S(dos), U1 = S(add(dos, j.D, .1)), V1 = S(add(dos, j.H, .1)); g.save(); g.transform(U1[0] - O2[0], U1[1] - O2[1], O2[0] - V1[0], O2[1] - V1[1], O2[0], O2[1]); g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, 1.08, 0, 6.3); g.fill(); if (o.logo && pretL()) g.drawImage(logo, -1, -1, 2, 2); else { g.fillStyle = o.c; g.fillRect(-.2, -.7, .4, 1.4); g.fillRect(-.7, -.2, 1.4, .4); } g.restore(); }
    });
    for (const i of [0, 1]) { tige(j.S[i], j.mu[i], .076, .06, A, 0); tige(j.mu[i], j.ma[i], .06, .045, A, -.01, fin && bande(.8, .046, "rgba(255,251,242,.8)")); const m = S(j.ma[i]), r = .062 * m[2]; piece(m[3] - .04, GA, e => { g.moveTo(m[0] + r + e, m[1]); g.arc(m[0], m[1], r + e, 0, 6.2832); }, m[0] - r, m[1] - r, m[0] + r, m[1] + r); }
    // La tête : charlotte bouffante, visage, masque. fx : le regard vers la droite de l'image ; nu : la part de nuque qu'on voit.
    { const t = S(j.te), av = S(add(j.te, j.re, .1)), r = OS.tete * t[2], fx = borne((av[0] - t[0]) / (.1 * t[2]), -1, 1), fy = borne((av[1] - t[1]) / (.1 * t[2]), -1, 1), nu = av[3] - t[3]; tige(add(j.C, j.H, -.02), add(j.te, j.re, -.02), .06, .06, PO, .03);
      piece(t[3] - .02, PO, e => { g.moveTo(t[0] + r + e, t[1]); g.arc(t[0], t[1], r + e, 0, 6.2832); }, t[0] - r, t[1] - r, t[0] + r, t[1] + r, () => {
        const dos = nu > 0, vis = dos ? Math.max(0, Math.abs(fx) - .35) : 1; g.save(); g.beginPath(); g.arc(t[0], t[1], r * 1.02, 0, 6.3); g.clip();
        if (vis > 0) { const X = t[0] + fx * r * (dos ? .95 : .55), Z = t[1] + r * (.38 + .2 * fy); g.fillStyle = "#FFFFFF"; g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = r * .07; g.beginPath(); g.ellipse(X, Z, r * (dos ? .5 : .68), r * .42, 0, 0, 6.3); g.fill(); g.stroke(); if (!dos) { g.fillStyle = N; for (const s of [-1, 1]) { const ex = fx * .5 + s * .36 * Math.sqrt(1 - fx * fx * .8); g.beginPath(); g.ellipse(t[0] + ex * r, t[1] + r * (-.06 + .25 * fy), r * .09, r * .13, 0, 0, 6.3); g.fill(); } } else { g.fillStyle = N; g.beginPath(); g.ellipse(t[0] + fx * r * .86, t[1] - r * .02, r * .07, r * .13, 0, 0, 6.3); g.fill(); } }
        g.restore(); const R1 = r * 1.16, yA = dos ? mel(.42, -.12, Math.abs(fx)) : -.3, yB = dos ? .42 : -.3, s = fx < 0 ? -1 : 1, zav = t[1] + yA * r + fy * r * .3 * (dos ? -1 : 1), zar = t[1] + yB * r + fy * r * .3 * (dos ? -1 : 1);
        g.beginPath(); g.moveTo(t[0] + s * R1 * .96, zav); g.bezierCurveTo(t[0] + s * R1 * 1.22, t[1] - R1 * .95, t[0] + s * R1 * .55, t[1] - R1 * 1.28, t[0], t[1] - R1 * 1.18); g.bezierCurveTo(t[0] - s * R1 * .6, t[1] - R1 * 1.28, t[0] - s * R1 * 1.24, t[1] - R1 * .8, t[0] - s * R1 * .96, zar); g.quadraticCurveTo(t[0], (zav + zar) / 2 + r * .22, t[0] + s * R1 * .96, zav); g.closePath();
        g.strokeStyle = CA.t; g.lineWidth = Math.max(1, .03 * k); g.lineJoin = "round"; g.stroke(); const dg = g.createLinearGradient(t[0] - R1, t[1] - R1, t[0] + R1, t[1] + R1 * .5); dg.addColorStop(0, "#F2FCFF"); dg.addColorStop(.45, CA.c); dg.addColorStop(1, teinte(o.t || "#9ED8EE", -.25)); g.fillStyle = dg; g.fill();
        if (fin) { g.strokeStyle = "rgba(38,80,130,.35)"; g.lineWidth = r * .07; g.beginPath(); for (const u of [-.5, -.05, .42]) { g.moveTo(t[0] + u * R1 * 1.5, t[1] - R1 * .05); g.quadraticCurveTo(t[0] + u * R1 * 1.35, t[1] - R1 * .6, t[0] + u * R1 * .5, t[1] - R1 * 1.05); } g.stroke(); } }); }
    if (j.T && j.M) L.push({ d: (S(j.T)[3] + S(j.M)[3]) / 2 + (p.dBal || 0), balai: 1 });
    L.sort((a, b) => b.d - a.d); g.lineJoin = g.lineCap = "round"; const ep = borne(k * .026, .8, 3);
    // Le contour de la silhouette d'abord, d'un trait sombre ; puis les volumes, chacun éclairé du même côté.
    if (j.T && j.M) { const a = S(j.T), b = S(j.M); g.strokeStyle = N; g.lineWidth = Math.max(1.6, .045 * k) + ep * 1.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } g.fillStyle = N; g.beginPath(); for (const q of L) if (!q.balai) q.chemin(ep); g.fill();
    for (const q of L) {
      if (q.balai) { const a = S(j.T), b = S(j.M), l = Math.max(1.6, .045 * k); g.lineCap = "round"; g.strokeStyle = N; g.lineWidth = l + ep; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.strokeStyle = "#E7B765"; g.lineWidth = l; g.stroke(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = l * .3; g.beginPath(); g.moveTo(a[0] - l * .22, a[1]); g.lineTo(b[0] - l * .22, b[1]); g.stroke(); tamis(j.T, p.wT || [1, 0], o, k, ep); continue; }
      if (fin) { g.fillStyle = q.c.t; g.beginPath(); q.chemin(Math.max(.5, ep * .3)); g.fill(); } g.beginPath(); q.chemin(0); if (k > 26) { const d = g.createLinearGradient(...q.b); d.addColorStop(0, q.c.l); d.addColorStop(.36, q.c.c); d.addColorStop(.6, q.c.c); d.addColorStop(1, q.c.o); g.fillStyle = d; } else g.fillStyle = q.c.c; g.fill(); if (q.det) q.det();
    }
    g.lineCap = "butt"; return j;
  }
  // La tête du balai : un patin épais, sa mousse jaune posée sur la glace. w : son axe.
  function tamis(T1, w, o, k, ep) { const h = T1[2], a = .19, b = .06, x = [-w[1], w[0]], q = (i, m, z) => P(T1[0] + w[0] * a * i + x[0] * b * m, T1[1] + w[1] * a * i + x[1] * b * m, Math.max(0, h - .03) + z), B0 = [q(-1, -1, 0), q(1, -1, 0), q(1, 1, 0), q(-1, 1, 0)], B1 = [q(-1, -1, .035), q(1, -1, .035), q(1, 1, .035), q(-1, 1, .035)], B2 = [q(-1, -1, .085), q(1, -1, .085), q(1, 1, .085), q(-1, 1, .085)], f = (c, L) => { g.fillStyle = c; g.beginPath(); bosse(L.map(v => [v[0], v[1], .008 * k]), 0); g.fill(); }; g.fillStyle = N; g.beginPath(); bosse(B0.concat(B2).map(v => [v[0], v[1], .01 * k]), ep * .7); g.fill(); f(Y, B0.concat(B1)); f(teinte(o.c, -.3), B1.concat(B2)); f(teinte(o.c, .25), B2); }

  // Le bloc de départ : deux cales de caoutchouc vissées dans la glace.
  function bloc(x, y) { sol("rgba(20,14,70,.22)", x - .34, x + .34, y - .16, y + .1); boite(x - .3, x + .3, y - .14, y - .02, 0, .05, "#4B3A9A", "#2A1D5E"); for (const s of [-1, 1]) { const a = x + s * .16; face("#6F5BC8", [a - .11, y - .02, .05], [a + .11, y - .02, .05], [a + .11, y - .16, .2], [a - .11, y - .16, .2]); pan("#43349A", a - .11, a + .11, y - .16, 0, .2); face("rgba(255,251,242,.35)", [a - .11, y - .15, .19], [a + .11, y - .15, .19], [a + .11, y - .16, .2], [a - .11, y - .16, .2]); } }

  /* ----- Les poses ----- */
  // Le balayeur, à c (-1 à gauche, 1 à droite) de la pierre. e : { x, y : devant la pierre ; w : l'effort (0 debout, 1 en fente sur le balai) ; co : la course du balai (0 à 1) ; pas : phase du patin ; gl : l'allure (0 arrêté, 1 lancé) ; joie, tri : 0 à 1 ; t }
  function poseBalai(e, calme) {
    const c = e.c, w = e.w, gl = e.gl, jo = e.joie, tr = e.tri, X = e.x, Yb = e.y, dx = e.dx || 0, sa = calme ? 0 : Math.abs(Math.sin(e.t * 7.5)) * .13 * jo, f = e.pas % 1, pu = f < .34 ? f / .34 : 0, re = f < .34 ? 1 - 0 : 1 - doux((f - .34) / .66), po = gl * (f < .34 ? doux(pu) : re), le = gl * (f > .34 ? Math.sin(Math.PI * (f - .34) / .66) * .1 : 0), r = calme ? 0 : Math.sin(e.pas * 6.283) * .018 * gl;
    // Le bassin, le dos : debout, puis en fente, le buste au-dessus du balai.
    const bx = X + c * (1.1 - .16 * w) + dx, B = [bx, Yb - .12 - .06 * w, .86 - .15 * w - .1 * gl * (1 - w) + r + sa - .05 * tr], H = nor([-c * mel(.08, .8, w) * (1 - jo), mel(.1 + .16 * gl, .3, w) + .34 * tr - .1 * jo, 1]), C = add(B, H, OS.dos), F = nor([-c * mel(.25, .75, Math.max(w, .35)) * (1 - .6 * jo), .8, -.2 * w]), D = nor(croix(F, H));
    // Le balai : sa tête sur la glace devant la pierre, son manche calé sous l'épaule. La course part du côté du joueur, traverse le chemin de la pierre et revient.
    const la = e.lat || 0, T1 = [X + c * mel(.66, .3 + .12 * la - e.co * .42, w) + dx * (1 - w), Yb + mel(.24, .06 - .05 * e.co, w), .035 + .02 * (1 - w)], ap = add(add(C, F, .17), D, c * .05), T2 = mv(T1, [bx - c * .32, Yb + .15, 1.35 + sa], jo), di = nor(mv(sous(ap, T1), [-c * .55, .1, .9], jo)), M = add(T2, di, 1.3), bas = add(T2, di, mel(.56, .34, jo)), haut = add(T2, di, mel(.98, .5, jo)), pre = c > 0 ? 0 : 1, ma = []; ma[pre] = bas; ma[1 - pre] = jo > .02 ? mv(haut, add(C, [c * .34, .06, .66], 1), jo) : haut;
    // Les patins : le pied côté pierre glisse à plat, l'autre pousse vers l'arrière et revient.
    const gA = [X + c * (.9 - .1 * w) + dx, Yb + .06 + .2 * w + .06 * gl, sa, -c * .2], gB = [X + c * (1.22 + .06 * w + .1 * po) + dx, Yb - .2 - .2 * w - .36 * po, le + sa, c * .3, -.4 * Math.min(1, le * 9)], pi = c > 0 ? [gA, gB] : [gB, gA];
    return { B, H, F, pi, ma, T: T2, M, wT: nor([1, .25 * c, 0]), re: nor(mv(mv([-c * .75, .75, -.75], [-c * .5, 1, -.1], 1 - w), [0, .5, tr ? -1.2 : .5], Math.max(jo, tr))), dBal: -.05 };
  }
  // Le capitaine, face à nous. e : { x, y ; bx, by : où il pose son balai ; pl : balai planté (1) ou au repos (0) ; joie, tri ; t }
  function poseCap(e, calme) {
    const jo = e.joie, tr = e.tri, gu = (e.gu || 0) * (1 - jo) * (1 - tr), di2 = e.dir || 0, sa = calme ? 0 : Math.abs(Math.sin(e.t * 7)) * .14 * jo, rs = calme ? 0 : Math.sin(e.t * 1.7) * .012, B = [e.x, e.y, .87 + sa + rs - .05 * tr - .13 * gu], H = nor([(e.bx - e.x) * .16 * e.pl + .12 * di2, -.12 - .26 * tr + .12 * jo - .1 * e.pl - .3 * gu, 1]), C = add(B, H, OS.dos), T0 = mv([e.x - .42, e.y - .25, .04], [e.bx, e.by, .04], e.pl), T1 = mv(T0, [e.x - .3, e.y - .1, 1.4 + sa], jo), di = nor(mv(sous(add(C, [-.24, -.28, .02], 1), T1), [-.35, -.1, .9], jo)), g1 = add(C, mv(mv([.34, -.12, -.42], [.42, -.3, .1], e.pl), [.3 + .25 * di2, -.42, -.02 + (calme ? 0 : Math.sin(e.t * 9) * .1)], gu * .9), 1);
    return { B, H, F: [0, -1, 0], pi: [[e.x + .15, e.y, sa, 2.9], [e.x - .15, e.y - .05, sa, 3.4]], ge: [[.15, -1, .1], [-.15, -1, .1]], ma: [mv(g1, add(C, [.36, -.05, .66], 1), jo), add(T1, di, mel(.95, .5, jo))], T: T1, M: add(T1, di, 1.25), wT: [1, 0], re: nor([0, -1, tr ? -.8 * tr - .2 : -.25]), dBal: -.1 };
  }
  // Le lanceur, vu de dos. S : la pierre ; u : le recul (0 à 1) ; e : la fente (0 accroupi au bloc de départ, 1 couché sur la glace, bras tendu) ; l : la main ouverte (0 à 1) ; d : debout (0 à 1) ; an : l'axe du tir.
  function poseLancer(S1, u, e, l, d, an, xh, yh) {
    const sx = S1[0], sy = S1[1], a = Math.sin(an), R = (x, y, z) => [sx + x + a * y, sy + y, z], hk = [xh - .33, yh - 1.12, .06, .05, 1], re = 1 - e;
    // Accroupi, puis hanches hautes en reculant ; en fente, le bassin au ras de la glace, le buste allongé vers la pierre.
    const B0 = mv(R(-.44, -.58, .45), R(-.44, -.62, .7), u), B1 = R(-.4, -.93, .33), H0 = mv([.1, .5, .86], [.12, .82, .55], u), H1 = [.06, .9, .46], B2 = [sx - .3, sy - .9, .86], q = d;
    let B = mv(mv(B0, B1, e), B2, q), H = nor(mv(mv(H0, H1, e), [0, .12, 1], q)), C = add(B, H, OS.dos), F = [a, 1, .001];
    const po = R(.03, -.04, .34), lib = add(C, [.2, .5, -.1], 1), pend = add(C, [.26, .08, -.46], 1), mD = mv(mv(po, lib, l), pend, q);
    const T1 = mv(mv(R(-1.12, -.12, .04), R(-1.22, -.62, .04), e), [sx - .82, sy - .62, .04], q), h1 = mv(add(C, mv([-.4, .1, -.24], [-.52, .08, -.14], e), 1), add(C, [-.26, .24, -.1], 1), q), di = nor(sous(h1, T1)), M = add(T1, di, 1.25);
    const gG = mv(mv(R(-.62, mel(-.3, -.62, u), 0), R(-.52, -.5, 0), doux(e * 1.6)), [sx - .43, sy - .82, 0], q), gD = mv(mv(hk, R(-.26, -1.76, .02), e), [sx - .15, sy - 1.02, 0], q);
    return { B, H, F, pi: [[gG[0], gG[1], gG[2], -.12], [gD[0], gD[1], gD[2], .12, 1.1 * (1 - q) * Math.max(e, .7)]], ma: [h1, mD], ge: [mv(mv([-.45, .7, .8], [-.4, .5, .9], e), [-.15, 1, .1], q), mv(mv([.12, .45, -1], [.15, .1, -1], e), [.15, 1, .1], q)], co: [[-.4, -.5, -.6], mv([.5, -.3, -.5], [.3, -.4, -.8], q)], T: T1, M, wT: [.96, .28], re: [a, 1, mel(-.12, -.02, q) + .12 * e], dBal: .1 };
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
  let joie = .4; for (const k in LIEUX) LIEUX[k].cle = k;
  function flacon(x, y, z, h, c) { const p = P(x, y, z); if (p[3] < .8 || p[0] < -20 || p[0] > 380) return; const k = p[2] * h, w = k * .3; g.fillStyle = "rgba(235,246,255,.92)"; g.beginPath(); g.roundRect(p[0] - w, p[1] - k * .72, w * 2, k * .72, w * .4); g.fill(); g.fillStyle = c; g.fillRect(p[0] - w, p[1] - k * .46, w * 2, k * .4); g.beginPath(); g.roundRect(p[0] - w * .6, p[1] - k, w * 1.2, k * .26, w * .2); g.fill(); }

  /* ----- La piste, la maison, les reflets ----- */
  // Le bout de la piste : un panneau, et le public derrière, qui se lève sur un beau coup.
  const SLOGANS = { ecole: "Geste juste, dose juste", cour: "Livraison par la glace", village: "Marché aux flacons", zac: "Zone propre, gants mis", froid: "Chaîne du froid respectée", lac: "Dégivrage interdit", nuit: "Équipe de garde", officine: "Préparation minute", aurore: "Lot boréal, libéré", arene: "Finale des mortiers" };
  function public1(L, t) {
    const y = LOINY + .9, Q = ["#EC7739", "#ECD567", "#8FC7E8", "#E5B4D9", "#7BE0B0", "#FFFBF2", "#B9A6F0"], sombre = L.nuit || L.voile > .25;
    for (let i = 0; i < 11; i++) { const x = -2.5 + i * .5, h = 1.02 + (i * 37 % 5) * .05, s = Math.max(0, Math.sin(t * 7 + i * 1.9)) * .22 * Math.max(0, joie - .45), p = P(x, y + .35, h + s); if (p[3] < 1.4) continue; const k = p[2], c = Q[(i * 3) % 7]; g.fillStyle = N; g.beginPath(); g.ellipse(p[0], p[1] + .3 * k, .235 * k, .3 * k, 0, 0, 6.3); g.arc(p[0], p[1] - .1 * k, .165 * k, 0, 6.3); g.fill(); g.fillStyle = sombre ? teinte(c, -.25) : c; g.beginPath(); g.ellipse(p[0], p[1] + .31 * k, .205 * k, .28 * k, 0, 0, 6.3); g.fill(); g.fillStyle = "#F2C9A5"; g.beginPath(); g.arc(p[0], p[1] - .1 * k, .14 * k, 0, 6.3); g.fill(); g.fillStyle = Q[(i * 5 + 2) % 7]; g.beginPath(); g.arc(p[0], p[1] - .13 * k, .15 * k, Math.PI, 0); g.fill(); if (k > 34) { g.fillStyle = N; g.beginPath(); g.arc(p[0] - .05 * k, p[1] - .07 * k, .017 * k, 0, 6.3); g.arc(p[0] + .05 * k, p[1] - .07 * k, .017 * k, 0, 6.3); g.fill(); } if (s > .03) { g.strokeStyle = sombre ? teinte(c, -.25) : c; g.lineWidth = .08 * k; g.lineCap = "round"; g.beginPath(); for (const d of [-1, 1]) { g.moveTo(p[0] + d * .16 * k, p[1] + .16 * k); g.lineTo(p[0] + d * .24 * k, p[1] - .16 * k); } g.stroke(); g.lineCap = "butt"; } }
    boite(-2.75, 2.75, y, y + .12, 0, .72, "#5B3FBF", "#26076D"); pan(Y, -2.75, 2.75, y - .01, .66, .72); const q = P(0, y - .02, .34); if (q[3] > 2 && q[2] > 12) texte(g, SLOGANS[L.cle] || "", q[0], q[1], Math.min(.36 * q[2], 24), "#FFFBF2");
  }
  // Les bancs, de chaque côté de la maison : nos remplaçants à gauche, ceux d'en face à droite (ou les nôtres encore, quand on joue seul).
  let BANC = ["#7C5CE0", "#7C5CE0"], ambiance = 0; const IMPAIR = i => i % 2 ? 1 : -1;
  function bancs(L, t) {
    for (const s of [-1, 1]) { const x = s * (LX + .72), c = BANC[s < 0 ? 0 : 1], sg = ambiance * (c === BANC[0] ? 1 : -1); if (P(x, T + 1.6)[3] < 1.2 || cy > T) continue;
      const pers = (y, i) => { const p = P(x + s * .04, y, .42), k = p[2]; if (p[3] < 1.2) return; const ha = sg > .3 ? Math.max(0, Math.sin(t * 7 + i * 2)) * .16 * sg : 0, pe = sg < -.3 ? .1 : 0, X = p[0] - s * pe * k, Y0 = p[1] - ha * k, tr = (l, col, ...Q) => { g.strokeStyle = col; g.lineWidth = l * k; g.beginPath(); Q.forEach((q, j) => j ? g.lineTo(X + q[0] * k, Y0 + q[1] * k) : g.moveTo(X + q[0] * k, Y0 + q[1] * k)); g.stroke(); }, d = -s; g.lineCap = g.lineJoin = "round";
        for (const [e, a] of [[.045, 1], [0, 0]]) { const n = a ? N : null; tr(.15 + e, n || "#33276E", [0, 0], [d * .26, .04], [d * .28, .36]); tr(.12 + e, n || "#231A52", [d * .28, .38], [d * .36, .39]); tr(.33 + e, n || c, [0, -.06], [d * pe, -.36]); tr(.1 + e, n || teinte(c, -.2), [d * pe - .02, -.4], ...(sg > .3 ? [[-.16, -.66], [-.12, -.88]] : [[d * .16, -.2], [d * .28, -.08]])); if (sg > .3) tr(.1 + e, n || teinte(c, -.2), [d * pe + .02, -.4], [.18, -.64], [.15, -.86]); g.fillStyle = n || "#F2C9A5"; g.beginPath(); g.arc(X + d * (.05 + pe) * k, Y0 - .68 * k, (.15 + e * .5) * k, 0, 6.3); g.fill(); g.fillStyle = n || (c === BANC[0] ? "#9ED8EE" : teinte(c, .55)); g.beginPath(); g.ellipse(X + d * (.03 + pe) * k, Y0 - .74 * k, (.175 + e * .5) * k, (.14 + e * .5) * k, -d * .15, Math.PI * .96, Math.PI * 2.04); g.fill(); }
        g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(X + d * (.12 + pe) * k, Y0 - .63 * k, .075 * k, .06 * k, 0, 0, 6.3); g.fill(); g.lineCap = "butt"; };
      sol("rgba(20,14,70,.2)", x - .45, x + .45, T - 1.5, T + 1.75); boite(x - .28, x + .28, T - 1.35, T + 1.55, .3, .4, "#E7B765", "#A9713A", "#8A5A2C"); for (const y of [T + 1.3, T - 1.2]) boite(x - .22, x + .22, y, y + .1, 0, .3, "#5B3FBF", "#26076D");
      for (let i = 2; i >= 0; i--) pers(T - .95 + i * .95, i + (s > 0 ? 3 : 0));
      { const q = P(x + s * .1, T - 1.55, 0), k = q[2]; if (q[3] > 1.2) { g.fillStyle = N; g.beginPath(); g.roundRect(q[0] - .13 * k, q[1] - .4 * k, .26 * k, .42 * k, .07 * k); g.fill(); g.fillStyle = s < 0 ? "#8FC7E8" : "#FFC24B"; g.beginPath(); g.roundRect(q[0] - .1 * k, q[1] - .26 * k, .2 * k, .25 * k, .05 * k); g.fill(); g.fillStyle = "#FFFBF2"; g.fillRect(q[0] - .06 * k, q[1] - .46 * k, .12 * k, .08 * k); } }
    }
  }
  // Le décor (murs, ciel, abords) et la glace sont peints à part : le décor, plus lourd, sur une toile plus petite.
  const LOINY = T + 3.2;
  function decorer(L, t) { if (L.fond) L.fond(t); sol(deg(Math.max(HAUT, Yh), H, L.tour[0], L.tour[1]), -900, 900, cy + .3, 500); if (L.decor) L.decor(t); if (LG > 200) { public1(L, t); bancs(L, t); } }
  function glacer(L, t, s, leger) {
    const loinY = LOINY, y0 = cy + .3, gl = deg(Math.max(HAUT - 40, P(0, loinY)[1]), H, ...L.glace); sol(gl, -LX, LX, y0, loinY);
    if (L.sousGlace) L.sousGlace(); g.globalAlpha = .92; maison(L); g.globalAlpha = 1; if (L.surGlace) L.surGlace();
    const tr = L.nuit ? "rgba(190,210,255,.55)" : "rgba(38,7,109,.3)", lg = (c, w, y) => sol(c, -LX, LX, y - w, y + w); lg("rgba(216,64,43,.75)", .06, HOG); lg(tr, .02, T); sol(tr, -.015, .015, y0, loinY); lg("rgba(62,155,118,.7)", .05, 0);
    // des repères réguliers sur la glace : ils défilent, c'est eux qui donnent la vitesse
    for (let y = Math.ceil((cy + 1) / 2) * 2; y < HOG; y += 2) if (y > 0) for (const c of [-1, 1]) sol(L.nuit ? "rgba(150,180,255,.4)" : "rgba(106,69,217,.26)", c * 1.9 - .16, c * 1.9 + .16, y - .1, y + .1);
    // Les reflets : l'image de chaque lampe sous la glace, étirée par le poli.
    g.save(); if (chemin([[-LX, y0], [LX, y0], [LX, loinY], [-LX, loinY]])) g.clip(); for (const [i, [x, y, z, c, k]] of L.lampes.entries()) { if (leger > 1 && i % 2) continue; const q = P(x, y, -z); if (q[3] < 1 || q[1] > H + 160) continue; lueur(c, q[0], q[1], k * .85 * q[2], k * 2.6 * q[2], L.nuit ? .42 : .55); }
    if (!leger) { const r = semis(4), h0 = Math.floor(cy); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); for (let i = 0; i < 46; i++) { const a = r(), b = r(), y = h0 + 1 + (b * 9 + ((-h0) % 9 + 9) % 9) % 9, q = P((a - .5) * 4.6, y); if (q[3] < 1) continue; g.rect(q[0], q[1], .035 * q[2], .014 * q[2]); } g.fill(); } g.restore();
    if (L.bord) for (const c of [-1, 1]) { const x = c * LX, b = c * .22; cote(L.bord[0], x, y0, loinY, 0, .2); face(L.bord[1], [x, y0, .2], [x + b, y0, .2], [x + b, loinY, .2], [x, loinY, .2]); } else for (const c of [-1, 1]) { sol("rgba(255,255,255,.75)", c * LX - .05, c * LX + .16, y0, loinY); }
    if (L.bord) boite(-LX - .2, LX + .2, loinY, loinY + .2, 0, .24, L.bord[1], L.bord[0]);
    if (s) terrain(s);
  }
  const piste = (L, t, s) => { decorer(L, t); glacer(L, t, s); };
  function maison(L, z) { const A = [R, 1.24, .74, .3]; A.forEach((r, i) => disque(L.ann[i], 0, T, r, z)); }
  function terrain(s) {
    for (const z of s.gel || []) { disque("rgba(120,220,255,.42)", z.x, z.y, z.r); const c = P(z.x, z.y), r2 = semis(Math.round(z.x * 50) + 77); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = Math.max(1, .03 * c[2]); for (let i = 0; i < 7; i++) { const a = i * .9 + r2() * .3, q = P(z.x + Math.cos(a) * z.r * .92, z.y + Math.sin(a) * z.r * .92), m = P(z.x + Math.cos(a) * z.r * .55, z.y + Math.sin(a) * z.r * .55), n = P(z.x + Math.cos(a + .35) * z.r * .78, z.y + Math.sin(a + .35) * z.r * .78); g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(q[0], q[1]); g.moveTo(m[0], m[1]); g.lineTo(n[0], n[1]); g.stroke(); } }
    for (const b of s.bosses) { const d = b.a > 0 ? 1 : -1; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const x = b.x + i * b.rx * .55, y = b.y + j * b.ry * .5, l = .13 * d; face("rgba(38,7,109,.34)", [x - l, y - .2], [x + l, y], [x - l, y + .2], [x - l * .2, y]); } const q = P(b.x, b.y), e = P(b.x, b.y - b.ry), f = P(b.x, b.y + b.ry); lueur("255,255,255", q[0] - 8 * d, q[1], b.rx * q[2], Math.max(3, (e[1] - f[1]) / 2), .4); }
    for (const n of s.neige) if (n.k > .05) { const r = semis(Math.round(n.x * 90 + n.y * 40) + 300); g.globalAlpha = Math.min(1, n.k * 1.3); for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * n.r * .7, k = n.r * (.32 + r() * .22) * (.6 + .4 * n.k), x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d; disque("rgba(90,120,190,.3)", x + .04, y - .05, k); disque(i % 2 ? "#FFFFFF" : "#EEF4FF", x, y, k); } g.globalAlpha = 1; }
  }

  /* ================= La partie à l'écran ================= */
  const pince = borne, pl = (n, m) => n + " " + m + (n > 1 ? "s" : ""), BL = "rgba(38,7,109,.88)", virgule = v => String(v).replace(".", ",");
  const pilule = (x, y, l, h, c, bord) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, l, h, Math.min(h / 2, 14)); g.fill(); if (bord) { g.strokeStyle = bord; g.lineWidth = 2; g.stroke(); } };
  const large = (t, px) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; return g.measureText(t).width; };
  // Trois couleurs, partout les mêmes, chacune doublée d'une forme : vert, le geste juste (cran et symbole) ; orange, moyen ; rouge, la faute (hachures).
  const VERT = "#35C27F", ORANGE = "#F29A3C", ROUGE = "#E0483A", FOND_ARC = "rgba(38,7,109,.9)", GIVRE = "#7CE7FF";
  // La force : une barre à gauche de l'écran, que le curseur descend comme le doigt. Vert : la maison ; blanc : pile. Tout en bas, la frappe.
  const pictos = { maison: (x, y, k) => { for (const [c, q] of [[N, 8.5], ["#FFFBF2", 7], ["#6A45D9", 5.4], ["#FFFBF2", 3.6], [VERT, 2]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, q * k, 0, 6.3); g.fill(); } },
    sortie: (x, y, k) => { g.fillStyle = N; g.beginPath(); g.arc(x, y, 8.5 * k, 0, 6.3); g.fill(); g.strokeStyle = g.fillStyle = C; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(x - 4.5 * k, y + 4 * k); g.lineTo(x + 1.5 * k, y - 2 * k); g.stroke(); g.beginPath(); g.moveTo(x + 5 * k, y - 5 * k); g.lineTo(x + 4 * k, y + 2 * k); g.lineTo(x - 2 * k, y - 4 * k); g.fill(); } };
  function jauge(s, x, y, h, l, u, vif, sortie, maisonOk) {
    const ud = d => uPour(s, Math.max(1, d)), Z = v => y + h * pince(v, 0, 1), z = (a, b, c, ha) => { const p = Z(a), q = Z(b); if (q - p < .4) return; g.fillStyle = c; g.fillRect(x - l / 2, p, l, q - p); if (ha) { g.strokeStyle = "rgba(38,7,109,.45)"; g.lineWidth = 1.4; g.beginPath(); for (let v = p + 2; v < q - 3; v += 6) { g.moveTo(x - l / 2, v + 5); g.lineTo(x + l / 2, v); } g.stroke(); } }, gd = Math.max(0, ud(HOG + .3)), fin = Math.min(.8, ud(FIN)), k = l / 16;
    g.fillStyle = FOND_ARC; g.beginPath(); g.roundRect(x - l / 2 - 4, y - 4, l + 8, h + 8, l * .6); g.fill(); g.save(); g.beginPath(); g.roundRect(x - l / 2, y, l, h, l * .42); g.clip(); g.globalAlpha = vif ? 1 : .85; z(0, gd, ROUGE, 1); z(gd, fin, ORANGE); z(fin, .8, ROUGE, 1); if (maisonOk) { z(ud(T - AVB - 1.5), ud(T + .6), VERT); z(ud(T - AVB - .24), ud(T - AVB + .24), "#FFFFFF"); } z(.8, 1, sortie ? VERT : ROUGE, !sortie); if (sortie) z(UC - .025, UC + .025, "#FFFFFF"); g.restore();
    for (const [o, v, f] of [[maisonOk, ud(T - AVB), "maison"], [sortie, UC, "sortie"]]) if (o) { g.strokeStyle = C; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - l / 2 - 2, Z(v)); g.lineTo(x + l / 2 + 3, Z(v)); g.stroke(); pictos[f](x + l / 2 + 13 * Math.max(.7, k), Z(v), Math.max(.6, k)); }
    if (u != null) { const Y2 = Z(u); g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 2.4 * Math.max(.7, k); g.lineJoin = "round"; g.beginPath(); g.roundRect(x - l / 2 - 6 * k, Y2 - 3.6 * k, l + 12 * k, 7.2 * k, 3.4 * k); g.fill(); g.stroke(); }
  }
  // La chaleur du balai, la seule jauge de la glisse : une barre entre les deux boutons ; pleine, le coup spécial.
  function chaleur(s, x, y, l) { const v = s.miroir || s.stock ? 1 : s.use ? 0 : s.chaleur, plein = v >= 1, h = 13; g.fillStyle = FOND_ARC; g.beginPath(); g.roundRect(x - l / 2 - 3, y - h / 2 - 3, l + 6, h + 6, 9); g.fill(); if (v > .01) { g.fillStyle = plein ? GIVRE : degH(x - l / 2, x + l / 2, "#FFC24B", "#FF6A3D"); g.beginPath(); g.roundRect(x - l / 2, y - h / 2, Math.max(8, l * v), h, 6); g.fill(); g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.roundRect(x - l / 2 + 3, y - h / 2 + 2, Math.max(3, l * v - 6), 3, 1.5); g.fill(); } const X = x + l / 2 + 4; g.fillStyle = plein ? "#D9F7FF" : s.use ? "#7468A6" : "#FFFBF2"; g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.arc(X, y, 13, 0, 6.3); g.fill(); g.stroke(); symbole(s.p ? s.p.special : "miroir", X, y, 9); }
  // Un bouton de balai : le bouton commun de la salle, un balai et une flèche ; l'anneau se referme dessus. u : temps restant (1 à 0), rien si l'anneau dort.
  const dessinBalai = c => (x, k) => { x.save(); x.scale(c * k / 60, k / 60); x.lineCap = x.lineJoin = "round"; for (const [w, q] of [[9, N], [4.6, "#E7B765"]]) { x.strokeStyle = q; x.lineWidth = w; x.beginPath(); x.moveTo(-15, 16); x.lineTo(13, -20); x.stroke(); } x.fillStyle = Y; x.strokeStyle = N; x.lineWidth = 3; x.save(); x.translate(-15, 17); x.rotate(-.06); x.beginPath(); x.roundRect(-13, -5, 26, 10, 4); x.fill(); x.stroke(); x.restore(); x.lineWidth = 5.4; x.beginPath(); x.moveTo(8, 17); x.lineTo(24, 17); x.moveTo(18, 11); x.lineTo(24, 17); x.lineTo(18, 23); x.stroke(); x.restore(); };
  const fleche = c => (x, k) => { x.save(); x.scale(c * k / 60, k / 60); x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(-20, 0); x.lineTo(20, 0); x.moveTo(4, -17); x.lineTo(21, 0); x.lineTo(4, 17); for (const [w, q] of [[15, N], [7.5, "#FFFBF2"]]) { x.strokeStyle = q; x.lineWidth = w; x.stroke(); } x.restore(); }, FLECHES = { "-1": fleche(-1), 1: fleche(1) };
  const BALAIS = { "-1": dessinBalai(-1), 1: dessinBalai(1) };
  function boutonB(x, y, r, c, o) {
    if (o.u != null) { const pres = Math.abs(o.u) < o.fen, R1 = r + 5 + Math.max(0, o.u) * r * .62; g.globalAlpha = o.u > .9 ? pince((1 - o.u) / .1, 0, 1) : 1; for (const [w, q] of [[8.5, "rgba(38,7,109,.6)"], [5, pres ? "#5CF0A0" : o.conseil ? Y : "#D9CCFA"]]) { g.strokeStyle = q; g.lineWidth = w * Math.min(1, r / 34); g.beginPath(); g.arc(x, y + 2, R1, 0, 6.3); g.stroke(); } g.globalAlpha = 1; }
    PharmacoSocle.pave.bouton(g, x, y, r, { couleur: o.teinte || (o.conseil ? "jaune" : "violet"), etat: o.etat || "pret", picto: BALAIS[c] }, o.bas, { nu: true });
  }
  const badge = (x, y, m, u) => { const t = "x" + virgule(m), k = 1 + .5 * Math.max(0, u), c = m >= 3 ? Y : m > 1 ? VERT : "#FFFBF2"; g.save(); g.translate(x, y); g.scale(k, k); const l = large(t, 17) + 16; g.fillStyle = c; g.strokeStyle = N; g.lineWidth = 2.6; g.beginPath(); g.roundRect(-l / 2, -13, l, 26, 9); g.fill(); g.stroke(); texte(g, t, 0, 1, 17, N); g.restore(); };
  const mini = (m, c, x, y, px) => { const l = large(m, px || 16) + 22, X = pince(x, l / 2 + 6, LG - l / 2 - 6); pilule(X - l / 2, y - 14, l, 28, BL, c); texte(g, m, X, y + 1, px || 16, c); };
  // Le symbole d'un coup spécial : une masse, un cristal, un miroir.
  const symbole = (k, x, y, r) => { g.lineJoin = g.lineCap = "round"; g.strokeStyle = N; g.lineWidth = r * .14; if (k === "leste") { g.fillStyle = "#59637D"; g.beginPath(); g.moveTo(x - r * .62, y + r * .6); g.lineTo(x - r * .4, y - r * .2); g.lineTo(x + r * .4, y - r * .2); g.lineTo(x + r * .62, y + r * .6); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(x, y - r * .38, r * .24, 0, 6.3); g.stroke(); } else { g.strokeStyle = k === "gel" ? "#2A7FB8" : N; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 1.047 + .52, c = Math.cos(a), s = Math.sin(a); g.moveTo(x - c * r * .7, y - s * r * .7); g.lineTo(x + c * r * .7, y + s * r * .7); for (const v of [-1, 1]) { g.moveTo(x + v * c * r * .42 - s * r * .2, y + v * s * r * .42 + c * r * .2); g.lineTo(x + v * c * r * .34, y + v * s * r * .34); g.lineTo(x + v * c * r * .42 + s * r * .2, y + v * s * r * .42 - c * r * .2); } } g.stroke(); } };
  const SPECIAUX = { miroir: ["Glace miroir !", "Le balai compte double"], leste: ["Pierre lestée !", "Touchez la masse pour l'armer"], gel: ["Pierre de gel !", "Touchez le cristal pour l'armer"] };
  function pointille(L, c, w, t, part, al) {                                   // la ligne fantôme, posée sur la glace, qui file vers la maison
    if (!L || L.length < 2) return; let d = -(t * 2.2 % 1); const n = Math.max(2, Math.round(L.length * (part || 1))); g.lineCap = "round";
    for (let i = 1; i < n; i++) { const a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, k0 = Math.ceil(l / .32); for (let k = 0; k < k0; k++) { const m = ((d + l * k / k0) % 1 + 1) % 1; if (m > .56) continue; const u = k / k0, v = (k + 1) / k0, A = [mel(a[0], b[0], u), mel(a[1], b[1], u), 0], B = [mel(a[0], b[0], v), mel(a[1], b[1], v), 0]; g.globalAlpha = (al == null ? 1 : al) * Math.min(1, (n - i) / 5); trait(N, w * 2.6, A, B); trait(c, w * 1.7, A, B); } d += l; } g.globalAlpha = 1; g.lineCap = "butt";
  }
  function repere(x, y, c, t, rr, al) { const p = P(x, y), i = incDe({ x, y }), r = (rr || RS * 1.15) * p[2]; if (p[3] < 1) return; g.save(); g.globalAlpha = al || 1; if (r > 15) g.setLineDash([r * .5, r * .3]); g.lineDashOffset = -t * 12; for (const [k, l] of [[N, 4.6], [c, 2.6]]) { g.strokeStyle = k; g.lineWidth = l; g.beginPath(); g.ellipse(p[0], p[1], r, r * Math.max(.3, i), 0, 0, 6.3); g.stroke(); } g.restore(); g.fillStyle = c; g.globalAlpha = .28 * (al || 1); g.beginPath(); g.ellipse(p[0], p[1], r, r * Math.max(.3, i), 0, 0, 6.3); g.fill(); g.globalAlpha = 1; }
  // La surfaceuse de garde : un robot trapu qui traverse la glace, une bande d'eau fraîche derrière lui.
  // Une porte : deux plots lumineux et la bande à franchir ; ok : 1 franchie, -1 manquée.
  function porte(o, t) { const c = o.ok > 0 ? VERT : o.ok < 0 ? "#7C84A8" : "#FFD34D"; sol(o.ok > 0 ? "rgba(53,194,127,.4)" : "rgba(255,211,77,.3)", o.x - o.l, o.x + o.l, o.y - .1, o.y + .1); for (const s of [-1, 1]) { const x = o.x + s * (o.l + .1), a = P(x, o.y, 0), b = P(x, o.y, .62), k = a[2]; if (a[3] < 1) continue; if (o.ok >= 0) lueur(o.ok ? "91,240,166" : "255,211,77", b[0], b[1], .5 * k, .5 * k, .6); g.fillStyle = "rgba(11,16,48,.28)"; g.beginPath(); g.ellipse(a[0], a[1], .15 * k, .07 * k, 0, 0, 6.3); g.fill(); g.lineCap = "round"; for (const [w, q] of [[.17 * k, N], [.17 * k - Math.max(1.6, .05 * k), c]]) { if (w <= 0) continue; g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] - .05 * k); g.lineTo(b[0], b[1]); g.stroke(); } g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(b[0], b[1], .055 * k, 0, 6.3); g.fill(); g.lineCap = "butt"; } }
  // Le bonus à recouvrir : une pastille dorée dans la glace.
  function pastilleB(o, t) { const p = P(o.x, o.y), i = incDe(o), r = .3 * p[2]; if (p[3] < 1) return; lueur("255,220,110", p[0], p[1], r * 2.1, r * 2.1 * i, .75); for (const [k, c] of [[1.12, N], [1, "#FFC93C"], [.78, "#FFE79A"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(p[0], p[1], r * k, r * k * i, 0, 0, 6.3); g.fill(); } g.save(); g.translate(p[0], p[1]); g.scale(1, i); g.rotate(t * .8); g.fillStyle = "#8F6A08"; g.beginPath(); for (let j = 0; j < 10; j++) { const a = j * .6283, d = r * (j % 2 ? .25 : .58); g.lineTo(Math.sin(a) * d, -Math.cos(a) * d); } g.fill(); g.restore(); }
  function robot(r, t) { const x = r.x, y = r.y, d = Math.cos(r.t * r.w) > 0 ? 1 : -1; sol("rgba(255,255,255,.5)", Math.min(x, x - d * 1.3), Math.max(x, x - d * 1.3), y - .3, y + .3); sol("rgba(11,16,48,.28)", x - .62, x + .62, y - .42, y + .3); boite(x - .5, x + .5, y - .34, y + .34, .1, .52, "#8E6BE8", "#6A45D9", "#4B2FA8"); boite(x - .28, x + .28, y - .2, y + .26, .52, .82, "#FFFBF2", "#E4DAF8", "#C9BCEB"); pan("#EC7739", x - .5, x + .5, y - .35, .14, .24); const q = P(x, y - .22, .67), k = q[2]; g.fillStyle = N; g.beginPath(); g.roundRect(q[0] - .2 * k, q[1] - .09 * k, .4 * k, .18 * k, .07 * k); g.fill(); g.fillStyle = "#63F0D6"; for (const e of [-1, 1]) { g.beginPath(); g.arc(q[0] + (e * .09 + d * .04) * k, q[1], .04 * k, 0, 6.3); g.fill(); } const h = P(x, y, .92); g.fillStyle = Y; g.beginPath(); g.arc(h[0], h[1], .08 * k, 0, 6.3); g.fill(); }

  function jouer(el, opt) {
    const n = Math.max(0, opt.niveau | 0), { cv, ctx, liberer } = monter(el, H), s = creer(n, opt.graine || PharmacoSocle.graineNiveau("curling", n, TIRAGES[n]), opt.memoire, opt.elan, opt.graine ? 0 : 1 + Math.floor(Math.random() * 1e9), true), p = s.p, L = LIEUX[p.lieu], A = p.adv ? ADV[p.adv] : null, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.outline = "none"; cv.setAttribute("aria-label", "Curling : flèches gauche et droite pour placer le lanceur ; espace tenu pour reculer, gauche et droite pour viser, haut et bas pour le crochet, espace lâché pour lancer. Pendant la glisse, flèches gauche et droite quand l'anneau se referme : en alternant, la pierre va plus loin ; d'un seul côté, elle tourne de ce côté. À gauche, la force du lancer ; en bas, la chaleur du balai");
    const cAdv = A ? A.c : "#D8402B", decT = document.createElement("canvas"), decG = decT.getContext("2d", { alpha: false }), vu = s.mem.vu = s.mem.vu || {}, B = window.PharmacoBilan, son = (k, ...a) => { try { if (B && B[k]) B[k](...a); } catch (e) {} }, claque = v => { son("note", 1250 + v * 60, 0, .05, Math.min(.16, .05 + v * .012), "square"); son("note", 520, .004, .09, Math.min(.2, .06 + v * .015), "triangle"); };
    let barre = false, dirK = 0, xK = null, fini = false, t = 0, lent = 0, leger = 0, hate = false, mot = null, doigt = null, chocsV = [], eclats = [], traces = [], ligne = null, cleL = "", ann = null, multAv = s.mult, multT = 9, pileT = 9, fondu = null, geler = 0, ralenti = 0, impact = null, sec = [0, 0, 0], spec = 0, coeurT = 0, vDec = -9, cleD = "", FC = 505, dernieres = false, doubleVu = false, bord = 0, xA = s.x0, xT = null, tenue = 0, guide = null, cleG = "", sans = null;
    const cam = { x: 0, y: T - 5.4, z: 7.4, ly: T - .3, f: 560 }, DEPART = { get x() { return xA * .78; }, y: -6.9, z: 4.3, ly: 4.1, f: 590 }, MAISON = { x: 0, y: T - 5.6, z: 7.2, ly: T + .35, f: 505 }, MILIEU = { x: 0, y: .6, z: 5, ly: 13, f: 520 }, LARGE = { x: 0, y: T - 8.4, z: 7.4, ly: T - .4, f: 560 };
    const visee = () => s.phase === "vise" || s.phase === "tire", mienne = () => s.phase === "glisse" && s.q.eq === 0 && !s.q.touche && !s.q.hors;
    // L'équipe à l'écran : elle garde sa place, sa vitesse et sa pose d'une image à l'autre ; les gestes du joueur ne lui donnent que des buts.
    BANC = ["#7C5CE0", A ? cAdv : "#7C5CE0"]; ambiance = 0;
    const eqL = () => s.tour ? s.tour.eq : 0, avantL = () => visee() || s.phase === "elan" || s.phase === "pense" && s.montre && s.t > .12, HC = () => ({ p: eqL() ? cAdv : MOI });
    const HAB = e => ({ c: e ? cAdv : s.tour && s.tour.pilon && s.phase !== "glisse" ? "#8E6BE8" : "#7C5CE0", b: e ? "#2C3350" : "#33276E", t: e ? teinteH(cAdv, .55) : "#9ED8EE", logo: !e, omb: L.omb });
    const CB = { x: -1.95, y: T + 2.3, bx: -1.95, by: T, pl: 0, joie: 0, jb: 0, tri: 0, gu: 0, t: 0 };
    const CA = { gu: 0, dir: 0, x: .5, y: T + .8, bx: 0, by: T, pl: 1, joie: 0, jb: 0, tri: 0, al: 1, eq: 0, on: true, cx: 0, cy: T, vu: null };
    const EQ = [-1, 1].map(c => ({ c, x: 0, y: -.9, v: 0, w: 0, co: 0, cv: 0, cT: 0, act: 0, pas: c * .25, joie: 0, tri: 0, dx: 0, al: 1, t: 0, lat: 0, eq: 0, gl: 0, jb: 0 })), LA = { u: 0, e: 0, l: 0, d: 0, y: -DEP, x: 0, an: 0, v: 0, xh: 0, on: true, eq: 0 }, appuis = { "-1": -9, 1: -9 }; let verdict = null, repX = null, repY = 0, humeur = 0, humT = 9;
    const vue = () => {
      const q = s.q; if (avantL()) return DEPART; if (s.phase === "intro") return s.t > .15 || calme || s.lecon ? DEPART : MAISON; if (s.phase === "pense") return s.montre ? DEPART : LARGE;
      if (impact && !calme) return { x: impact.x * .7, y: impact.y - 4.6, z: 4.4, ly: impact.y + .5, f: 740 };
      if (s.phase === "glisse" && q) { if (q.eq === 1) return q.y > T - 5 || q.touche ? MAISON : s.montre && q.y < 2.2 ? DEPART : LARGE; if (q.touche || q.hors) return MAISON; if (calme) return q.y < 5.5 ? DEPART : q.y < 11.4 ? MILIEU : MAISON;   // mouvement réduit : trois plans fixes
        const v = Math.hypot(q.vx, q.vy), u = doux((q.y - (T - 5.2)) / 4.6), av = q.y + q.vy * .09, re = 1.5 * Math.exp(-s.t * 1.7); return { x: mel(q.x * .85, 0, u), y: mel(av - 4.7 - re, MAISON.y, u), z: mel(2.9 + re * .4, MAISON.z, u), ly: mel(av + 6.2 - re, MAISON.ly, u), f: mel(mel(560, 470, pince(v / 10, 0, 1)), MAISON.f, u) }; }
      return MAISON; };
    const dire = (m, d, k, du) => { mot = { m, d, k, t: 0, du: du || 1.05 }; };
    const secouer = (nx, ny, f) => { if (!calme) sec = [nx * f, -ny * f, .16]; };
    function evenements() {
      for (const e of s.ev) {
        if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt({ mot: { or: "superbe", rate: "loin", adv: "subi" }[e.k] || "place", compte: e.c && (e.c.n ? e.c.eq ? "encaisse" : "marque" : "nul"), choc: e.robot && "robot", coup: e.q <= .5 && "contretemps", porte: !e.ok && "porteRatee" }[e.t] || e.t, { combo: e.serie, rang: e.c && e.c.n, force: e.t === "choc" ? Math.min(1, 0.25 + e.v / 4) : e.t === "coup" ? 0.3 + 0.3 * e.q : 0.6, cote: e.t === "coup" ? e.c * 0.45 : (e.x || 0) / 2.2 });
        if (e.t === "choc") {
          if (e.v > .5) vib(e.v > 3 ? "boum" : "coup"); claque(e.v); chocsV.push({ x: e.x, y: e.y, t: 0, f: Math.min(1, e.v / 5) }); const adv = s.P.filter(z => z.eq !== (s.q ? s.q.eq : 0) && Math.hypot(z.vx, z.vy) > 1.3).length;
          if (!calme) { for (let i = 0; i < Math.min(16, 3 + e.v * 2.4); i++) { const a = Math.atan2(e.ny, e.nx) + (Math.random() - .5) * 2.4, v = .8 + Math.random() * e.v * .6; eclats.push({ x: e.x, y: e.y, z: .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 2.4, t: 0, r: .02 + Math.random() * .035 }); }
            if (e.v > 2.4 && !impact) { impact = { x: e.x, y: e.y, t: 0 }; geler = Math.min(.1, .035 + e.v * .008); secouer(e.nx, e.ny, Math.min(7, 1.5 + e.v * .7)); }
            if (adv > 1 && !doubleVu && e.v > .9) { doubleVu = true; ralenti = .55; son("note", 70, 0, .5, .24, "sine"); son("note", 94, .05, .45, .16, "sine"); } } }
        else if (e.t === "mot") { if (e.m) dire(e.m, e.d, e.k, e.lecon ? 1.4 : 0); humeur = e.k === "or" ? 2 : e.k === "rate" || e.k === "adv" ? -1 : e.lecon || e.gain ? 1 : 0; humT = 0; vib(e.k === "or" ? "bravo" : e.k === "rate" ? "rate" : e.k === "adv" ? "coup" : "ok"); joie = e.k === "or" ? 1.4 : .5; if (e.serie) son("serie", e.serie - 1); else if (e.k === "rate") son("note", 180, 0, .22, .1, "sawtooth"); if (e.k === "or" && e.x != null) ann = { x: e.x, y: e.y, t: 0 }; }
        else if (e.t === "bout" && p.genre === "match" && p.bouts > 1) dire("Bout " + (e.n + 1), e.n ? "" : A.nom, "info", .95); else if (e.t === "bout" && p.genre === "match") dire(A.nom, A.mot, "info", 1.05);
        else if (e.t === "departage") dire("Mort subite !", "Une pierre chacun, la plus proche gagne", "or", 1.4);
        else if (e.t === "derniere") { dernieres = true; dire("Dernière pierre", "", "info", 1); }
        else if (e.t === "compte") { const c = e.c; vib(c.eq === 0 ? "bravo" : "tic"); if (c.eq === 0) for (let i = 0; i < c.n; i++) son("serie", 2 + i); dire(!c.n ? "Bout nul" : c.eq ? pl(c.n, "point") + " pour " + A.nom.split(" ")[0] : c.vole ? "Bout volé !" : pl(c.n, "point") + " pour vous", c.gain ? plus(c.gain) + (c.vole ? ", sans la dernière pierre" : "") : "", c.eq === 0 && c.n ? "or" : "info", 1.2); joie = c.eq === 0 ? 1.5 : .4; }
        else if (e.t === "part") { traces = [{ q: s.q, L: [[s.q.x, s.q.y, 0]] }]; doubleVu = false; impact = null; if (!e.eq) { vib("tic"); son("note", 300, 0, .12, .08, "sawtooth"); son("note", 640, .05, .1, .05); LA.v = Math.min(3.8, e.v * .5); sans = p.fant ? predire(s, s.q, { choc: true }) : null; if (!calme) for (let i = 0; i < 14; i++) eclats.push({ x: s.q.x + (Math.random() - .5) * .5, y: -.1, z: .05, vx: (Math.random() - .5) * 2, vy: -Math.random() * 2.2, vz: .5 + Math.random() * 1.4, t: 0, r: .02 + Math.random() * .03 }); } }
        else if (e.t === "pile") { pileT = 0; vib("ok"); son("note", 880, 0, .12, .1); son("note", 1320, .06, .16, .08); } else if (e.t === "crochet") { vib("tic"); son("note", e.e ? 560 : 420, 0, .07, .06); }
        else if (e.t === "elan") { vib("tic"); son("note", 220, 0, .16, .06, "sawtooth"); if (ligne) fondu = { L: ligne.L, part: ligne.part, t: 0 }; }
        else if (e.t === "coup") { const E2 = EQ[e.c > 0 ? 1 : 0]; E2.cT++; E2.act = p.bat * 1.5; appuis[e.c] = t; vib(e.q > .5 ? "tic" : "rate"); if (e.q > .5) { son("note", e.q === 1 ? 1180 : 940, 0, .06, .05, "triangle"); for (let i = 0; i < (calme || leger > 1 ? 0 : e.q === 1 ? 9 : 5); i++) eclats.push({ x: s.q.x + (Math.random() - .5) * .5, y: s.q.y + .55, z: .04, vx: e.c * (.4 + Math.random() * 1.6), vy: s.q.vy * .8 + Math.random(), vz: .5 + Math.random() * 1.2, t: 0, r: .018 + Math.random() * .025 }); }
          verdict = { t: 0, c: e.c, q: e.q, e: e.e, m: e.q < .5 ? (e.e < 0 ? "Trop tôt" : "Trop tard") : e.sens ? e.suite > 1 || s.le < 0 ? e.c < 0 ? "À gauche" : "À droite" : "" : "Plus loin" }; }
        else if (e.t === "porte") { vib(e.ok ? "ok" : "rate"); if (e.ok) { son("note", 1046, 0, .12, .09); son("note", 1568, .07, .16, .08); verdict = { t: 0, c: 1, q: .4, e: 0, m: "Porte franchie", bien: 1 }; if (!calme) for (let i = 0; i < 12; i++) eclats.push({ x: e.x + (Math.random() - .5) * 1.2, y: e.y, z: .3, vx: (Math.random() - .5) * 1.4, vy: 2 + Math.random() * 3, vz: .8 + Math.random() * 1.5, t: 0, r: .02 + Math.random() * .03 }); } }
        else if (e.t === "lecon") { vib("ok"); if (e.n < 3) son("note", 780 + e.n * 200, 0, .14, .08); }
        else if (e.t === "casse") { const E2 = EQ[e.c > 0 ? 1 : 0]; E2.cT++; E2.act = .4; appuis[e.c] = t; verdict = { t: 0, c: e.c, q: 0, e: 0, m: "Trop vite" }; vib("rate"); son("note", 150, 0, .1, .08, "sawtooth"); } else if (e.t === "gagne" || e.t === "special") { const S = SPECIAUX[e.k]; spec = 1; vib("bravo"); for (const [i, f] of [[0, 660], [1, 880], [2, 1175]]) son("note", f, i * .06, .2, .09); if (e.t === "gagne" || e.k === "miroir") dire(S[0], S[1], "givre", 1.2); }
        else if (e.t === "gel") { son("note", 1760, 0, .3, .05, "sine"); }
        else if ((e.t === "score" || e.t === "fin") && opt.onScore) try { opt.onScore(score(s), Math.round(enVue(s))); } catch (x) {}
      } s.ev.length = 0;
    }
    /* ----- Dessin ----- */
    const cale = () => { LG = W; F = cam.f; YC = 285; cadrer(cam.x, cam.y, cam.z, cam.ly); };
    const finesse = () => { const m = [2.1, 1.6, 1.2, .95][leger]; if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } };
    // Le fond. Caméra immobile : décor et glace sont gardés et recopiés tels quels, repeints quelques fois par seconde pour ce qui bouge. Caméra en route : tout est repeint, à même l'écran.
    function fond() {
      finesse(); if (decT.width !== cv.width || decT.height !== cv.height) { decT.width = cv.width; decT.height = cv.height; cleD = ""; } const te = calme ? 1.3 : t, cle = [cam.x, cam.y, cam.z, cam.ly, cam.f].map(v => v.toFixed(2)).join(), fixe = cle === cleD; cleD = cle;
      if (!fixe) { vDec = -9; g = ctx; decorer(L, te); glacer(L, te, s, leger); return; }
      if (t - vDec > (calme ? .5 : [.1, .16, .25, .4][leger])) { vDec = t; g = decG; g.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); decorer(L, te); glacer(L, te, s, leger); }
      g = ctx; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(decT, 0, 0); g.restore(); cale();
    }
    function scene() {
      g = ctx; cale(); g.save(); fond(); if (sec[2] > 0) g.translate(sec[0] * sec[2] / .16, sec[1] * sec[2] / .16); const moi = visee(), q = s.q, op = { omb: L.omb, lum: L.lum, mir: L.mir }, Z = [], sombre = L.nuit || p.lieu === "aurore";
      g.lineCap = "butt"; for (const T2 of traces) { const LL = T2.L; for (let i = 1; i < LL.length; i++) { const b = LL[i], a = LL[i - 1], c = T2.q.eq ? "rgba(255,255,255,.34)" : b[2] > .3 ? "rgba(110,222,252," + (.25 + .4 * b[2]) + ")" : sombre ? "rgba(170,140,255,.45)" : "rgba(124,92,224,.34)"; trait(c, T2.q.eq ? .1 : .2, [a[0], a[1], 0], [b[0], b[1], 0]); } } g.lineCap = "butt";
      // La pierre qui marque est auréolée, en permanence.
      if (p.genre === "match" && s.phase !== "compte") { const c = compter(s.P.filter(z => !(z.vx || z.vy) || z !== q)); for (const z of c.L) { const o = P(z.x, z.y), i = incDe(z), r = RS * o[2] * 1.55, b = calme ? 0 : .06 * Math.sin(t * 4); for (const [k, w] of [[N, .15], [c.eq ? cAdv : Y, .1]]) { g.strokeStyle = k; g.lineWidth = Math.max(1.4, w * o[2]); g.beginPath(); g.ellipse(o[0], o[1], r * (1 + b), r * (1 + b) * Math.max(.3, i), 0, 0, 6.3); g.stroke(); } } }
      if (moi) viseeSol();
      if (fondu && fondu.t < .3) pointille(fondu.L, "#FFFFFF", .05 + fondu.t * .3, t, fondu.part, .7 * (1 - fondu.t / .3));   // la ligne se brouille au lâcher
      if (mienne() && !q.office && !s.perdu) glisseSol(q);
      for (const c of chocsV) { const u = c.t / .45; if (u < 1) { const o = P(c.x, c.y, .1), i = incDe(c); g.globalAlpha = (1 - u) * c.f; g.strokeStyle = "#FFFFFF"; g.lineWidth = 5 * (1 - u) + 1; g.beginPath(); g.ellipse(o[0], o[1], (.3 + u * 1.3) * o[2], (.3 + u * 1.3) * o[2] * i, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; if (!calme) lueur("255,244,210", o[0], o[1], 1.1 * o[2], .9 * o[2], (1 - u) * .8 * c.f); } }
      if (ann && !calme) { const u = ann.t / .9; if (u < 1) { const o = P(ann.x, ann.y); lueur("255,220,120", o[0], o[1], (1 + u) * 1.3 * o[2], (1 + u) * o[2], .8 * (1 - u) * Math.min(1, ann.t * 8)); } }
      if (s.bonus1) pastilleB(s.bonus1, calme ? 0 : t);
      // Tout ce qui tient debout, du fond vers le joueur.
      for (const z of s.P) { if (z.hors && z.fuite > .5) continue; Z.push([z.y, () => { if (z.hors) g.globalAlpha = Math.max(0, 1 - (z.fuite || 0) / .5); unePierre(z, z.eq ? cAdv : MOI, { ...op, logo: !z.eq, gr: z.orr ? ["#8F6408", "#E9B93A", "#FFF1B0", "#D9A21E", "#7A5406"] : z.leste ? ["#23283A", "#4B5470", "#7E89A6", "#3E4660", "#1B2031"] : z.gel ? ["#4E9CC4", "#A9E2F7", "#F0FCFF", "#8CCBE6", "#3E86AE"] : null }); g.globalAlpha = 1; }]); }
      if (avantL()) Z.push([pierreL()[1] + .1, () => { const S1 = pierreL(), f = { x: S1[0], y: S1[1], rot: .5 + s.e * (s.phase === "tire" ? s.u : 1) }, F2 = s.phase === "tire" ? force(s, s.u) : 0; if (F2 && !calme) { const o = P(f.x, f.y); lueur(F2 === 2 ? "255,255,255" : "91,240,166", o[0], o[1] - 6, 46, 30, F2 === 2 ? .95 : .6); } if (s.phase === "vise") { const o = P(f.x, f.y), r = RS * o[2], b = calme ? .5 : t * 1.1 % 1; g.globalAlpha = 1 - b; g.strokeStyle = Y; g.lineWidth = 3.4; g.beginPath(); g.ellipse(o[0], o[1] - 4, r * (1.25 + b * .7), r * (1.25 + b * .7) * .62, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; } unePierre(f, HC().p, { ...op, logo: !eqL(), gr: !eqL() && (s.tour.or || s.tour.db) ? ["#8F6408", "#E9B93A", "#FFF1B0", "#D9A21E", "#7A5406"] : s.arme || s.el && s.phase === "elan" && !eqL() && (s.el.o.leste || s.el.o.gel) ? ((s.stock || s.el.o.leste && "leste") === "leste" ? ["#23283A", "#4B5470", "#7E89A6", "#3E4660", "#1B2031"] : ["#4E9CC4", "#A9E2F7", "#F0FCFF", "#8CCBE6", "#3E86AE"]) : null }); }]);
      if (s.porte) Z.push([s.porte.y, () => porte(s.porte, t)]);
      if (s.robot) Z.push([s.robot.y, () => robot(s.robot, t)]);
      if (A) Z.push([CB.y - .2, () => { const o = P(CB.x, CB.y); if (o[3] > 1.4) joueur(poseCap({ ...CB, t: calme ? .5 : t + 1.3 }, calme), HAB(1 - CA.eq)); }]);
      if (CA.on) Z.push([CA.y - .2, () => { const o = P(CA.x, CA.y); if (o[3] > 1.4) corps(poseCap({ ...CA, t: calme ? .5 : t }, calme), HAB(CA.eq), CA.al); }]);
      equipe(Z, op);
      Z.sort((a, b) => b[0] - a[0]).forEach(z => z[1]());
      g.fillStyle = "#FFFFFF"; for (const e of eclats) { const o = P(e.x, e.y, e.z); if (o[3] < 1) continue; g.globalAlpha = Math.max(0, 1 - e.t / .7); const r = e.r * o[2]; g.beginPath(); g.moveTo(o[0], o[1] - r * 1.5); g.lineTo(o[0] + r, o[1]); g.lineTo(o[0], o[1] + r * 1.5); g.lineTo(o[0] - r, o[1]); g.fill(); } g.globalAlpha = 1;
      if (s.phase === "compte" && s.compte) s.compte.L.forEach((z, i) => { const u = doux(s.t * 3 - i * .5); if (u <= 0) return; const a = P(0, T), b = P(z.x, z.y), o = P(z.x, z.y, .5); g.strokeStyle = Y; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(mel(a[0], b[0], u), mel(a[1], b[1], u)); g.stroke(); g.setLineDash([]); g.fillStyle = s.compte.eq ? cAdv : MOI; g.strokeStyle = C; g.lineWidth = 2.4; g.beginPath(); g.arc(o[0], o[1] - 14, 13 * u, 0, 6.3); g.fill(); g.stroke(); if (u > .7) texte(g, String(i + 1), o[0], o[1] - 13, 15, C); });
      if (L.dessus && !leger && !calme) L.dessus(t);
      const vo = L.voile + (dernieres && s.tour && s.tour.der ? .16 : 0); if (vo && leger < 2) { const v = g.createRadialGradient(180, 330, 150, 180, 330, 420); v.addColorStop(0, "rgba(6,4,30,0)"); v.addColorStop(1, "rgba(6,4,30," + vo * 1.6 + ")"); g.fillStyle = v; g.fillRect(-10, 0, W + 20, H + 10); }
      g.restore();
    }
    // Où est la pierre tant que le lanceur la tient : dans l'axe du tir, plus loin derrière la ligne à mesure qu'il recule.
    function pierreL() { const l = s.el, y = s.phase === "elan" ? (LA.y1 || l.y0) * (1 - (l.t / l.te) ** 2) : -DEP - REC * LA.u; return [(s.phase === "elan" ? s.x0 : xA) + y * LA.an, y]; }
    // Un corps un peu transparent se peint à part, d'un seul tenant, puis se pose d'un coup : ses membres ne se voient pas au travers.
    let calque = null; const corps = (pose, o, al) => { if (al >= .98) return joueur(pose, o); if (al <= .03) return; if (!calque) calque = document.createElement("canvas"); if (calque.width !== cv.width || calque.height !== cv.height) { calque.width = cv.width; calque.height = cv.height; } const G2 = g, x = calque.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); g = x; try { joueur(pose, o); } finally { g = G2; } g.save(); g.globalAlpha = al; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(calque, 0, 0); g.restore(); };
    function equipe(Z, op) {
      const te = calme ? .6 : t;
      if (avantL() || s.phase === "glisse" && s.t < 1.2) { const b = avantL() ? xA : s.x0; Z.push([-DEP - 1.3, () => { if (P(b, -DEP - 1.3)[3] > 1) bloc(b - .17, -DEP - 1.24); }]); }
      if (LA.on) { const S1 = avantL() ? pierreL() : [LA.x, LA.y], d = P(S1[0], S1[1] - 1)[3], al = pince((d - 2.7) / 1.2, 0, 1); if (d > 2.7) Z.push([S1[1] - .9, () => corps(poseLancer(S1, LA.u, LA.e, LA.l, LA.d, LA.an, LA.xh, -DEP), HAB(eqL()), al)]); }
      for (const e of EQ) if (e.vis) Z.push([e.y - .25, () => { const d = P(e.x + e.c, e.y - .3)[3]; if (d < 1.2) return; corps(poseBalai({ ...e, t: te, joie: e.joie, tri: e.tri, x: e.x, w: e.w, co: calme ? .5 : (1 - Math.cos(Math.PI * e.co)) / 2, pas: calme ? .1 : e.pas }, calme), HAB(e.eq), e.al * pince((d - 1.2) / .9, 0, 1)); }]);
    }
    const this1 = { a: 0 };
    // Ce que fait l'équipe pendant dt : elle court à côté de la pierre, frotte à chaque appui, freine, se redresse et réagit.
    function animer(dt) {
      const q = s.q, v0 = avantL(), vers = (o, k, b, w) => { o[k] += (b - o[k]) * (calme ? 1 : 1 - Math.exp(-dt * w)); };
      if (v0) { if (!LA.pret) { LA.e = 0; LA.u = s.phase === "pense" ? .5 : 0; LA.an = 0; } LA.pret = LA.on = true; vers(LA, "u", s.phase === "tire" ? s.u : s.phase === "elan" ? LA.u : s.phase === "pense" ? .5 : 0, 9); LA.e = s.phase === "elan" ? doux(s.el.t / s.el.te * 1.15) : LA.e * Math.exp(-dt * 12); LA.l = LA.d = 0; LA.xh = s.phase === "elan" ? s.x0 : xA; if (s.phase !== "elan") LA.y1 = pierreL()[1]; vers(LA, "an", ((s.phase === "elan" ? s.el.xv : s.phase === "tire" ? s.xv : s.x0) - s.x0) / T, s.phase === "elan" ? 7 : 13); const S1 = pierreL(); LA.x = S1[0]; LA.y = S1[1]; LA.t = 0; if (s.phase === "elan") LA.v = 0; }
      else if (LA.on) { LA.pret = false; LA.t = (LA.t || 0) + dt; LA.e = 1; vers(LA, "l", 1, 9); LA.y += LA.v * dt; LA.x += LA.v * LA.an * dt; LA.v *= Math.exp(-dt * 1.5); LA.d = doux((LA.t - .7) / .9); if (s.phase !== "glisse") LA.on = false; } else LA.pret = false;
      const suit = v0 || s.phase === "glisse" && !q.office; humT += dt;
      { // Le capitaine : il plante son balai où il faut viser, s'écarte quand la pierre arrive, et réagit.
        const c = CA, eq = eqL(), tour = s.tour; if (tour !== c.vu && (visee() || s.phase === "pense")) { c.vu = tour; c.cx = 0; c.cy = T; if (!eq && !tour.lecon && (p.genre === "match" || p.genre === "sortie")) try { const k = coeur.choisir(s, 0, null, { dx: .3, dd: .5, r: Math.random, effets: [0] }); if (k) { c.cx = pince(k.x, -1.5, 1.5); c.cy = pince(k.y, T - 1.3, T + 1.2); } } catch (x) {} if (s.bonus1 && !eq && p.genre === "cible") { c.cx = s.bonus1.x; c.cy = s.bonus1.y; } c.eq = eq; }
        const loin2 = s.phase === "glisse" && q && (q.y > T - 6.5 || q.touche) || /pose|compte|fin/.test(s.phase); vers(c, "pl", loin2 ? 0 : 1, 6); const va = (k, b) => { c[k] += calme ? b - c[k] : pince((b - c[k]) * 5 * dt, -3.2 * dt, 3.2 * dt); }; va("x", loin2 ? 1.95 : c.cx + (c.cx > .6 ? -.52 : .52)); va("y", loin2 ? T + 2.35 : c.cy + .55); va("bx", c.cx); va("by", c.cy);
        const b = s.phase === "pose" || s.phase === "compte", moiB = humeur > 0, ad = humeur < 0; vers(c, "jb", b && humT > .1 && (c.eq ? ad : moiB) ? humeur === 2 || c.eq ? 1 : .5 : 0, 9); vers(c, "joie", c.jb, 7); vers(c, "tri", b && humT > .1 && !c.eq && ad ? 1 : 0, 6); vers(c, "gu", s.phase === "glisse" && !b ? 1 : 0, 5); vers(c, "dir", s.phase === "glisse" && !eq ? s.b.c * s.eff : 0, 6);
        const j2 = b && humT > .1 ? (c.eq ? moiB : ad) ? 1 : 0 : 0; vers(CB, "jb", j2, 9); vers(CB, "joie", CB.jb, 7); vers(CB, "tri", b && humT > .1 && !j2 && humeur ? 1 : 0, 6); vers(CB, "gu", s.phase === "glisse" ? .7 : 0, 4); CB.bx = CB.x + .4; CB.by = CB.y - .25; vers(this1, "a", b ? humeur > 0 ? 1 : humeur < 0 ? -1 : 0 : 0, 6); ambiance = this1.a; }
      for (const e of EQ) {
        const y1 = v0 ? pierreL()[1] : q ? q.y : 0, x1 = v0 ? pierreL()[0] : q ? q.x : 0, vq = v0 ? 0 : q && s.phase === "glisse" && !q.hors ? q.vy : 0, eq = s.tour ? s.tour.eq : 0, libre2 = !v0 && (s.phase !== "glisse" || q.touche || q.hors || s.perdu);
        if (v0 || s.phase === "glisse" && s.t < .15 && (e.eq !== eq || !e.vis || Math.abs(e.y - y1) > 3)) { if (!e.vis || e.eq !== eq || Math.abs(e.y - y1) > 4) { e.y = y1 + (v0 ? 1.5 : .55); e.x = x1; e.w = 0; e.v = 0; e.pose = true; } e.joie = e.tri = e.jb = 0; } e.eq = eq; e.vis = suit || s.phase === "pose" || e.vis && s.phase === "compte";
        if (v0) { vers(e, "y", y1 + (s.phase === "elan" ? 1.3 : 2.2) + (e.c > 0 ? .1 : 0), 3); vers(e, "x", xA, 3); e.v = s.phase === "elan" ? 1.6 : 0; }
        else if (!libre2) { const but = y1 + .55 + (e.c > 0 ? .1 : 0), av = e.y; e.y += vq * dt * allure(s) + (but - e.y) * Math.min(1, dt * 7); e.v = Math.max(0, (e.y - av) / Math.max(dt, .001)); e.x = x1 + (e.x - x1) * Math.exp(-dt * (e.eq ? 9 : 12)); }
        else { e.v *= Math.exp(-dt * (s.phase === "glisse" ? 2.4 : 5)); if (e.y < T + 1.4) e.y += e.v * dt; else e.v = 0; }
        if (e.eq && !libre2 && y1 > 3 && y1 < T - 1 && (e.act -= 0) < .05) { e.cT++; e.act = .3 + (e.c > 0 ? .06 : 0); }
        e.act = Math.max(0, e.act - dt); vers(e, "gl", Math.min(1, e.v / 1.6), 5); e.pas += dt * (.35 * Math.min(1, e.v) + .16 * e.v); const lim = LX + .05, bx = e.x + e.c * 1.05; bd = bx > lim ? lim - bx : bx < -lim ? -lim - bx : 0; if (e.pose) { e.dx = bd; e.pose = false; } else vers(e, "dx", bd, 8);
        vers(e, "w", libre2 || v0 ? 0 : e.act > 0 ? 1 : .42, e.act > 0 ? 12 : 6); const r = e.act <= 0 ? 0 : s.der && !e.eq && s.fr.c === e.c ? 1 : 0; vers(e, "lat", r, 8);
        { let n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (; n--;) { e.cv += ((e.cT * 2 - e.co) * 420 - e.cv * 38) * h; e.co += e.cv * h; } }     // un appui, un aller-retour : un ressort bien amorti le rattrape, sans à-coup
        vers(e, "jb", s.phase === "pose" && humeur === 2 && !eq && humT > .1 ? 1 : 0, 9); vers(e, "joie", e.jb, 6.3); vers(e, "tri", s.phase === "pose" && humeur < 0 && humT > .1 ? 1 : 0, 6);
        let al = 1; if (mienne()) { const h = P(e.x + e.c + e.dx, e.y - .1), k = h[2], cache = (X, Y2, ma) => { if (Y2 < e.y) return; const m = P(X, Y2); if (Math.abs(m[0] - h[0]) < ma * k && m[1] > h[1] - 1.5 * k && m[1] < h[1] + 8) al = .4; }; if (repX != null) cache(repX, repY, .68); for (const z of s.P) if (z !== q && !z.hors) cache(z.x, z.y, .5); } vers(e, "al", al, 8);
      }
    }
    // Pendant le tirage : la ligne fantôme, le repère d'arrivée quand le niveau le montre.
    function viseeSol() {
      // Avant le tirage : les deux places du lanceur, de part et d'autre du départ, et la ligne vers le but depuis celle qu'il occupe ; orange si une pierre la barre.
      if (s.phase === "vise" && !s.tour.lecon) {
        for (const c of [-1, 1]) { const on = Math.sign(s.x0) === c, a = Math.min(c * (XM - .2), c * (XP + .2)), b = Math.max(c * (XM - .2), c * (XP + .2)); sol(on ? "rgba(106,69,217,.34)" : "rgba(106,69,217,.16)", a, b, -DEP - 1.42, -DEP - 1.08); }
        const X = p.genre === "cible" && !s.bonus1 ? 0 : CA.cx, Y1 = p.genre === "cible" && !s.bonus1 ? T : CA.cy, cle = [s.x0, X, Y1].map(v => v.toFixed(2)).join() + s.lance; if (cle !== cleG) { cleG = cle; const c = resoudre(s, X, Y1, 0), r = predire(s, partir(s, c.xv, 0, c.v), { trace: true, choc: true, dt: 1 / 40 }); guide = { L: r.L, k: r.contact && Math.hypot(r.contact.x - X, r.contact.y - Y1) > .3 }; }
        pointille(guide.L, guide.k ? "#FFB37A" : "#FFFFFF", .05, calme ? 0 : t, p.ligne, .75);
      }
      if (s.phase !== "tire" || s.u < .03) { ligne = null; return; } const cle = s.xv.toFixed(3) + s.u.toFixed(3) + s.e; if (cle !== cleL) { cleL = cle; const r = predire(s, partir(s, s.xv, s.e, vDe(s.u)), { trace: true, choc: true, dt: 1 / 40 }); ligne = { L: r.L, r, part: p.ligne, f: force(s, s.u) }; }
      if (!ligne) return; { const S1 = pierreL(), a = [S1[0], S1[1] + .3, 0], b = [s.x0, 0, 0]; g.lineCap = "round"; trait("rgba(38,7,109,.35)", .1, a, b); trait("rgba(255,255,255,.75)", .05, a, b); g.lineCap = "butt"; } const c = ligne.f === 2 ? "#FFFFFF" : ligne.f ? "#5BF0A6" : "#FFC27A"; pointille(ligne.L, c, .055, calme ? 0 : t, p.ligne); const r = ligne.r;
      if (p.ligne >= .8 && !r.contact && !r.hors && !cibleFrappe()) { const z = ligne.b = ligne.b || predire(s, partir(s, s.xv, s.e, vDe(s.u)), { choc: true, dt: 1 / 40, b: { f: .6, c: 0, k: 1 } }), y2 = Math.min(z.y, FIN); portee(r.x, r.y, z.x, y2); repere(z.x, y2, GIVRE, calme ? 0 : t, RS, .8); } if (p.ligne >= .8 && !r.court) repere(r.x, Math.min(r.y, FIN + .5), r.contact ? "#EC7739" : r.hors ? "#9AA2BD" : c, t);
      if (p.ligne >= .8 && r.contact) { const v = Math.hypot(r.vx, r.vy), nx = r.contact.x - r.x, ny = r.contact.y - r.y, d = Math.hypot(nx, ny), w = (r.vx * nx + r.vy * ny) / d, l = Math.min(1.7, w * .22); if (v > 1.5) { const a = [r.contact.x + nx / d * .3, r.contact.y + ny / d * .3, 0], b = [r.contact.x + nx / d * (.3 + l), r.contact.y + ny / d * (.3 + l), 0]; g.lineCap = "round"; trait(N, .17, a, b); trait("#FFB37A", .1, a, b); g.lineCap = "butt"; } }
    }
    const cibleFrappe = () => s.u > .8;
    // Ce que le balai ajoute : une bande givrée, de l'arrêt sans balai à l'arrêt avec.
    function portee(x0, y0, x1, y1, c) { const d = Math.hypot(x1 - x0, y1 - y0); if (d < .12) return; const nx = (y1 - y0) / d * .16, ny = -(x1 - x0) / d * .16; face(c || "rgba(60,190,235,.38)", [x0 - nx, y0 - ny], [x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny]); }
    const metres = v => (v < 0 ? "-" : "+") + Math.abs(v).toFixed(1).replace(".", ",") + " m";
    function glisseSol(q) {
      const m = s.b, e = s.eff; if (e > .15) { const c = m.c, o = P(q.x + c * .3, q.y + .55), k = s.miroir ? 1.7 : 1; lueur("190,245,255", o[0], o[1], (.75 - Math.abs(c) * .15) * k * o[2], .34 * k * o[2], e * .95); lueur("255,255,255", o[0], o[1], .34 * o[2], .14 * o[2], e); }
      if (s.miroir) { const a = P(q.x, q.y + .3), b = P(q.x, q.y + 3.2); g.save(); g.globalCompositeOperation = "lighter"; const d = g.createLinearGradient(0, a[1], 0, b[1]); d.addColorStop(0, "rgba(124,231,255,.5)"); d.addColorStop(1, "rgba(124,231,255,0)"); face(d, [q.x - .4, q.y + .2], [q.x + .4, q.y + .2], [q.x + .55, q.y + 3.2], [q.x - .55, q.y + 3.2]); g.restore(); }
      // Où elle va s'arrêter : une zone floue au départ, qui se resserre en approchant. Le balayage la déplace en direct.
      // Chaque coup de balai la fait bouger tout de suite : une flèche dit dans quel sens.
      const r = predire(s, q, { choc: true, dt: 1 / 40, b: e > .1 ? { f: m.f, c: m.c, k: m.k } : null, bt: (Math.max(0, s.fr.t) + .12) * allure(s) }); arrivee = r; const x = r.x, y = Math.min(r.y, FIN + .5); if (repX == null) { repX = x; repY = y; }
      if (p.fant && sans && s.le < 0) {                                       // le chemin gagné au balai : l'arrêt du lancer seul, en gris, relié à l'arrêt de maintenant
        const y0 = Math.min(sans.y, FIN + .5), d = Math.hypot(repX - sans.x, repY - y0); if (d > .2) { repere(sans.x, y0, "#9AA2BD", 0, RS * .9, .7); portee(sans.x, y0, repX, repY, "rgba(60,190,235,.5)"); const o = P(repX, repY), l = metres(Math.abs(repY - y0) >= .2 ? repY - y0 : 0); if (repY - y0 > .3) { const w = large(l, 13) + 12, X = pince(o[0] + (repX > 0 ? -1 : 1) * (RS * 1.9 * o[2] + w / 2), w / 2 + 4, W - w / 2 - 96); pilule(X - w / 2, o[1] - 10, w, 20, BL); texte(g, l, X, o[1] + 1, 13, GIVRE); } } }
      if (p.fant) { const fl = pince((repY - q.y) / T, 0, 1), c = r.contact ? "#EC7739" : r.hors ? "#9AA2BD" : juste(r) ? "#5BF0A6" : Y; repere(repX, repY, c, calme ? 0 : t, RS * 1.2 + fl * .5, 1 - fl * .25);
        if (verdict && verdict.q > .5 && verdict.t < .45 && verdict.m) { const u = verdict.t / .45, d = 1 - u, s2 = /Plus/.test(verdict.m) ? [0, 1] : [verdict.c, 0], A0 = [repX + s2[0] * (.45 + .3 * u), repY + s2[1] * (.45 + .5 * u)], pt = (l, w) => [A0[0] + s2[0] * l - s2[1] * w, A0[1] + s2[1] * l * 1.6 + s2[0] * w, 0]; g.globalAlpha = Math.min(1, d * 2.4); for (const i of [0, .34]) { face(N, pt(i + .4, 0), pt(i - .08, -.34), pt(i + .08, 0), pt(i - .08, .34)); face("#5BF0A6", pt(i + .32, 0), pt(i, -.24), pt(i + .12, 0), pt(i, .24)); } g.globalAlpha = 1; } }
    }
    let arrivee = null; const juste = r => !r.hors && !r.contact && Math.hypot(r.x - CA.cx, r.y - CA.cy) < .62;
    function plan2() {                                                         // la maison vue du dessus, pendant le tirage et la glisse
      const l = 82, h = 92, x = W - l - 6, y = HAUT + 6, k = 15.4, X = v => x + l / 2 + v * k, Z = v => y + h - (v - (T - 3.6)) * k; g.save(); g.beginPath(); g.roundRect(x, y, l, h, 10); g.fillStyle = L.nuit || p.lieu === "aurore" ? "#33508F" : "#EAF3FB"; g.fill(); g.clip();
      [R, 1.24, .74, .3].forEach((r, i) => { g.fillStyle = L.ann[i]; g.beginPath(); g.arc(X(0), Z(T), r * k, 0, 6.3); g.fill(); });
      if (ligne && s.phase === "tire" && p.ligne >= .6) { for (const [c, w] of [[N, 3.6], ["#FFFFFF", 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); ligne.L.forEach((a, i) => i ? g.lineTo(X(a[0]), Z(a[1])) : g.moveTo(X(a[0]), Z(a[1]))); g.stroke(); } }
      const c = p.genre === "match" ? compter(s.P.filter(z => !(z.vx || z.vy))) : { L: [] }; for (const z of s.P) { if (z.hors) continue; g.fillStyle = z.eq ? cAdv : MOI; g.strokeStyle = c.L.includes(z) ? Y : C; g.lineWidth = c.L.includes(z) ? 2.6 : 1.4; g.beginPath(); g.arc(X(z.x), Z(z.y), RS * k, 0, 6.3); g.fill(); g.stroke(); }
      let r = null; if (s.phase === "tire" && ligne && p.ligne >= .8) r = ligne.r; else if (mienne() && p.fant) r = predire(s, s.q, { choc: true, dt: 1 / 40 }); if (r && mienne() && sans && s.le < 0) { g.strokeStyle = "#2FA9D6"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(sans.x), Z(sans.y)); g.lineTo(X(r.x), Z(r.y)); g.stroke(); g.fillStyle = "#7C84A8"; g.beginPath(); g.arc(X(sans.x), Z(sans.y), 3, 0, 6.3); g.fill(); } if (r) { g.strokeStyle = N; g.lineWidth = 3.4; g.beginPath(); g.arc(X(r.x), Z(r.y), 5, 0, 6.3); g.stroke(); g.strokeStyle = r.contact ? "#EC7739" : Y; g.lineWidth = 1.8; g.stroke(); }
      g.restore(); g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.roundRect(x, y, l, h, 10); g.stroke();
    }
    function bandeau() {                                                       // la salle montre déjà le niveau, l'objectif et le score : ici, seulement la marque du match et les pierres à jouer
      g.fillStyle = N; g.fillRect(0, 0, W, HAUT); const reste = [...(visee() || s.phase === "pense" ? [s.tour] : []), ...s.file], pion = (x, y, f, r) => { g.fillStyle = f.eq ? cAdv : f.pilon ? V : "#8E6BE8"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke(); }, m = reste.length;
      if (p.genre === "match") {
        const tr = s.tour && /vise|tire|pense|glisse/.test(s.phase) ? s.tour.eq : -1, b = (x, c, on) => { g.globalAlpha = .42; g.fillStyle = c; g.beginPath(); g.roundRect(x, 3, 84, 34, 9); g.fill(); g.globalAlpha = 1; if (on) { g.strokeStyle = Y; g.lineWidth = 2.4; g.stroke(); } }; b(5, "#8E6BE8", tr === 0); b(W - 89, cAdv, tr === 1);
        g.save(); g.translate(24, 35); meeple(0, 0, 30, { c: "#8E6BE8" }); g.restore(); texte(g, String(s.sc[0]), 66, 21, 25, Y); portrait(p.adv, W - 25, 21, .98); texte(g, String(s.sc[1]), W - 66, 21, 25, Y);
        texte(g, s.dep ? "Mort subite" : p.bouts > 1 ? "Bout " + Math.min(p.bouts, s.bout + 1) + " / " + p.bouts : "Bout unique", 180, 11, 12.5, C); const e = Math.min(14, 130 / Math.max(1, m)); reste.forEach((f, i) => pion(180 + (i - (m - 1) / 2) * e, 28, f, i === 0 ? 6 : 4.6));
      } else { { const e = Math.min(16, 106 / Math.max(1, m)); reste.forEach((f, i) => pion(16 + i * e, 20, f, i === 0 ? 7 : Math.min(5.2, e * .42))); } texte(g, s.pts + " / " + p.but, W - 12, 21, 20, s.pts >= p.but ? "#7BE0B0" : Y, "right"); const l = 120, x = W - 88 - l; g.fillStyle = "rgba(255,251,242,.2)"; g.beginPath(); g.roundRect(x, 16, l, 9, 4.5); g.fill(); g.fillStyle = s.pts >= p.but ? "#7BE0B0" : Y; g.beginPath(); g.roundRect(x, 16, Math.max(9, l * Math.min(1, s.pts / p.but)), 9, 4.5); g.fill(); }
    }
    const boutonS = () => s.stock && visee();
    // Les deux balais, sous les pouces ; au milieu, un seul mot et la chaleur du balai.
    // Deux flèches de part et d'autre du bloc de départ : le lanceur se place. La première fois, une consigne brève.
    const XF = { "-1": 108, 1: 288 }, YF = H - 40, RF = 25, aPlacer = () => s.phase === "vise" && !s.tour.lecon && !vu.place && s.lance < 2 && s.tv < 4.5;
    const placeA = x => { if (!placer(s, x)) return; if (!vu.place) vu.place = 1; xK = null; };
    const pasDe = c => { const a = s.x0, x = a + c * .22; placeA(Math.abs(x) < XM && Math.abs(a) < XM + .02 ? c * XM : Math.abs(x) < XM ? Math.sign(a) * XM : x); vib("tic"); };
    const XB = { "-1": 58, 1: W - 58 }, YB = H - 58, RB = 41;
    const LECON = ["Touchez à gauche, puis à droite,|quand l'anneau se referme", "Maintenant, d'un seul côté :|elle tourne de ce côté", "C'est parti : ne touchez plus,|laissez glisser"];
    function consigne(m, y) { const L2 = m.split("|"), l = Math.max(...L2.map(x => large(x, 15))) + 30, h = 16 + L2.length * 19; pilule(180 - l / 2, y - h / 2, l, h, BL, Y); L2.forEach((x, i) => texte(g, x, 180, y + (i - (L2.length - 1) / 2) * 19 + 1, 15, C)); }
    // Le conseil des premiers niveaux : le bouton utile maintenant. 1 à droite, -1 à gauche, 0 en alternant, 9 plus rien à faire.
    function conseil() { const q = s.q, r = arrivee; if (s.le === 0) return 0; if (s.le === 1) return 1; if (s.le === 2) return 9; if (!p.aide || !r || p.genre === "garde" && s.P[0] !== q && q.y < s.P[0].y) return null; if (r.contact && r.contact.eq) return 9; if (juste(r)) return 9; const y = Math.min(r.y, FIN); const X = r.x - CA.cx; if (Math.abs(X) > .5 && Math.abs(X) >= (CA.cy - y) * .5) return X > 0 ? -1 : 1; return y < CA.cy - .4 ? 0 : 9; }
    function commandes() {
      const q = s.q;
      if (visee()) {
        const S1 = pierreL(), o = P(S1[0], S1[1]), x = o[0], y = o[1] - 8, tire = s.phase === "tire", f = tire ? force(s, s.u) : 0; jauge(s, 27, 196, 250, 17, tire ? s.u : null, tire, cibleSortie(s), p.genre !== "sortie");
        if (s.e) { const c = s.e; for (const [w, k] of [[8, N], [4.6, GIVRE]]) { g.strokeStyle = k; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.arc(x, y - 4, 36, -Math.PI / 2 - .2 * c, -Math.PI / 2 + 1.15 * c, c < 0); g.stroke(); } const a = -Math.PI / 2 + 1.3 * c, X = x + Math.cos(a) * 36, Y3 = y - 4 + Math.sin(a) * 36; g.fillStyle = GIVRE; g.strokeStyle = N; g.lineWidth = 2; g.save(); g.translate(X, Y3); g.rotate(a + c * Math.PI / 2); g.beginPath(); g.moveTo(9, 0); g.lineTo(-4, -7); g.lineTo(-4, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); g.lineCap = "butt"; }
        if (f === 2) mini("Pile", VERT, x, y - 62); else if (s.tour.lecon && !mot) consigne(!tire ? "Posez le doigt et reculez-le :|le lanceur recule avec vous" : f ? "Lâchez ! Un peu court :|les balais feront le reste" : s.u < uPour(s, T - AVB) ? "Reculez encore,|jusqu'au vert" : "Un peu trop loin :|revenez dans le vert", 74); else if (aPlacer() && !mot) mini("Glissez : placez-vous", Y, 170, 66); else if (!tire && !mot && !vu.tir) mini("Reculez, visez, lâchez", Y, 170, 66);
        if (s.phase === "vise" && !s.tour.lecon) { for (const c of [-1, 1]) PharmacoSocle.pave.bouton(g, XF[c], YF, RF, { couleur: aPlacer() ? "jaune" : "violet", etat: "pret", picto: FLECHES[c] }, doigt && doigt.q === "fleche" && doigt.c === c, { nu: true }); }
        if (aPlacer()) { const u = calme ? .5 : .5 - .5 * Math.cos(t * 2.4), X = mel(112, 248, u), Y1 = 512; g.strokeStyle = "rgba(106,69,217,.45)"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(112, Y1); g.lineTo(248, Y1); g.stroke(); g.lineCap = "butt"; g.fillStyle = "rgba(255,251,242,.96)"; g.strokeStyle = "#6A45D9"; g.lineWidth = 3; g.beginPath(); g.arc(X, Y1, 13, 0, 6.3); g.fill(); g.stroke(); }
        else if (!tire && !vu.tir) { const u = calme ? .6 : doux((t % 1.8) / 1.1), X = 262, Y1 = 440, Y2 = Y1 + u * 86; g.strokeStyle = "rgba(106,69,217,.45)"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(X, Y1); g.lineTo(X, Y2); g.stroke(); g.lineCap = "butt"; g.fillStyle = "rgba(255,251,242,.96)"; g.strokeStyle = "#6A45D9"; g.lineWidth = 3; g.beginPath(); g.arc(X, Y2, 13, 0, 6.3); g.fill(); g.stroke(); }
        if (doigt && doigt.q === "tir" && tire && doigt.px) { g.strokeStyle = "rgba(255,251,242,.85)"; g.lineWidth = 3; g.beginPath(); g.arc(doigt.x, doigt.y, 7, 0, 6.3); g.stroke(); g.setLineDash([3, 7]); g.beginPath(); g.moveTo(doigt.x, doigt.y); g.lineTo(doigt.px[0], doigt.px[1]); g.stroke(); g.setLineDash([]); }
        if (s.tour.or || s.tour.db) mini(s.tour.or ? "Pierre d'or : x2" : "Dernière pierre : x2", Y, 170, 100, 15);
        if (s.reste < 3.2) { const u = s.reste / 3.2, X = 330, Y3 = 176; pilule(X - 21, Y3 - 21, 42, 42, BL); g.strokeStyle = s.reste < 1.5 ? "#FF9A7A" : Y; g.lineWidth = 4.4; g.beginPath(); g.arc(X, Y3, 17, -Math.PI / 2, -Math.PI / 2 + 6.283 * u); g.stroke(); texte(g, String(Math.ceil(s.reste)), X, Y3 + 1, 17, s.reste < 1.5 ? "#FF9A7A" : Y); }
        if (boutonS()) { const X = 40, Y3 = H - 44, b = calme || s.arme ? 0 : .5 + .5 * Math.sin(t * 4); if (!s.arme) lueur("124,231,255", X, Y3, 44, 44, .5 + .3 * b); g.fillStyle = s.arme ? Y : "#FFFBF2"; g.strokeStyle = N; g.lineWidth = 3.4; g.beginPath(); g.arc(X, Y3, 26, 0, 6.3); g.fill(); g.stroke(); symbole(s.stock, X, Y3, 17); if (s.arme) { g.strokeStyle = "#1F9A5B"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(X + 12, Y3 - 20); g.lineTo(X + 18, Y3 - 14); g.lineTo(X + 28, Y3 - 27); g.stroke(); g.lineCap = "butt"; } }
      } else if (mienne() && !q.office && !s.perdu) {
        const cs = conseil(), B = p.bat, tb = s.tb - (s.mem.biais || 0), k = Math.max(0, s.kd + 1, Math.ceil(tb / B - 1 - p.fen * .135 / B)), u = ((k + 1) * B - tb) / B, fen = p.fen * .135 / B, au = s.der ? -s.der.c : -1;
        for (const c of [-1, 1]) { const on = cs === c || cs === 0 && c === au; boutonB(XB[c], YB, RB, c, { u: s.casse > 0 ? null : u, fen, conseil: on, etat: cs === 9 || s.casse > 0 ? "eteint" : on && p.aide ? "conseille" : "pret", bas: t - appuis[c] < .13 }); }
        let m = "", c = C; if (s.casse > 0) { m = "Trop vite"; c = "#FF9A7A"; } else if (verdict && verdict.t < .5 && verdict.m) { m = verdict.m; c = verdict.q > .5 || verdict.bien ? "#7BE0B0" : "#FFB27A"; } else if (pileT < .7) { m = "Pile !"; c = Y; } else if (cs === 9) { m = "Laissez glisser"; c = "#7BE0B0"; }
        if (s.le >= 0) consigne(LECON[s.le], 120); if (m) mini(m, c, 180, H - 74, 17); chaleur(s, 176, H - 34, 104);
      } else if (s.phase === "pense" && s.tour.pilon) mini("Pilon lance : au balai !", V, 180, H - 32);
      if (visee() || s.phase === "elan" || mienne()) badge(36, HAUT + 26, s.mult, calme ? 0 : 1 - multT / .3);
      if (s.phase === "glisse" && s.perdu || hate && !mienne()) { g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 3; for (const i of [0, 1]) { const X = W - 46 + i * 16; g.beginPath(); g.moveTo(X, H - 42); g.lineTo(X + 16, H - 30); g.lineTo(X, H - 18); g.closePath(); g.stroke(); g.fill(); } }
    }
    function panneau() {
      if (!mot) return; const u = calme ? 1 : Math.min(1, mot.t / .12), f = Math.min(1, (mot.du - mot.t) / .2), or = mot.k === "or", gi = mot.k === "givre", c = or ? "#EC7739" : gi ? "#D9F7FF" : mot.k === "rate" ? "#FFFBF2" : N, tx = or || gi ? N : mot.k === "rate" ? "#B5341F" : Y, px = large(mot.m, 27) > 270 ? 20 : 27, l = Math.max(large(mot.m, px), mot.d ? large(mot.d, 14) : 0) + 40, h = mot.d ? 66 : 48;
      g.save(); g.globalAlpha = Math.max(0, f); g.translate(visee() && l > 200 ? 134 : 180, visee() ? 150 : 88); const k = calme ? 1 : 1 + .45 * (1 - u); g.scale(k, k); if (!calme) g.rotate(-.03); g.fillStyle = c; g.beginPath(); g.roundRect(-l / 2, -h / 2, l, h, 16); g.fill(); g.strokeStyle = mot.k === "rate" ? "#D8402B" : gi ? "#2A9FC8" : Y; g.lineWidth = 3; g.stroke(); texte(g, mot.m, 0, mot.d ? -10 : 1, px, tx); if (mot.d) texte(g, mot.d, 0, 17, 14, or || gi || mot.k === "rate" ? N : C); g.restore();
    }
    function dessiner() { scene(); if ((visee() || mienne() && s.q.y < T - 5) && s.le < 0) plan2(); commandes(); bandeau(); panneau(); }

    /* ----- Le temps : durée réelle, petits pas fixes ----- */
    function vivre(dt) {
      t += dt; if (calme || xT !== s.tour) { xT = s.tour; xA = s.x0; } else xA += (s.x0 - xA) * (1 - Math.exp(-dt * 13));
      { const c = s.phase !== "vise" ? 0 : doigt && doigt.q === "fleche" ? doigt.c : barre ? 0 : dirK; if (!c) tenue = 0; else if ((tenue += dt) > .28) { const x = s.x0 + c * 1.1 * dt; placeA(Math.abs(x) < XM ? Math.sign(s.x0) * XM : x); } }   // flèche tenue : il glisse, sans changer de côté
      if (s.mult !== multAv) { if (s.mult > multAv) multT = 0; multAv = s.mult; } multT = Math.min(9, multT + dt); pileT = Math.min(9, pileT + dt); spec = Math.max(0, spec - dt); if (fondu) fondu.t += dt; if (impact && (impact.t += dt) > .5) impact = null; sec[2] = Math.max(0, sec[2] - dt);
      const v = vue(), fixe = calme, k = fixe ? 1 : Math.min(1, dt * (impact ? 15 : mienne() ? 11 : 7)); for (const a in cam) { cam[a] += (v[a] - cam[a]) * k; if (Math.abs(v[a] - cam[a]) < .004) cam[a] = v[a]; }
      animer(dt); if (verdict) verdict.t += dt; if (mienne() && arrivee) { const k = calme ? 1 : 1 - Math.exp(-dt * 16); if (repX != null) { repX += (arrivee.x - repX) * k; repY += (Math.min(arrivee.y, FIN + .5) - repY) * k; } } else { repX = null; arrivee = null; verdict = verdict && s.phase === "glisse" ? verdict : null; } if (mot && (mot.t += dt) > mot.du) mot = null; joie += (.4 - joie) * Math.min(1, dt * .5); if (ann) ann.t += dt;
      if (dernieres && s.tour && s.tour.der && visee() && (coeurT -= dt) < 0) { coeurT = 1; son("coeur"); }
      for (const c of chocsV) c.t += dt; chocsV = chocsV.filter(c => c.t < .45); for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z = Math.max(.02, e.z + e.vz * dt); e.vz -= 8 * dt; } eclats = eclats.filter(e => e.t < .7);
      for (const z of s.P) { if (z.hors) z.fuite = (z.fuite || 0) + dt; if (z.vx || z.vy) { let a = traces.find(o => o.q === z); if (!a) traces.push(a = { q: z, L: [[z.x, z.y, 0]] }); const f = a.L[a.L.length - 1]; if (Math.hypot(z.x - f[0], z.y - f[1]) > .3) { a.L.push([z.x, z.y, z === s.q ? s.eff : 0]); if (a.L.length > 34) a.L.shift(); } } }
      if (mienne() && s.eff > .5 && (bord -= dt) < 0) { bord = .13; son("note", 2300 + Math.random() * 900, 0, .07, .012, "sine"); }
    }
    let avant = performance.now(), reliquat = 0;
    const arret = boucle(() => {
      const m = performance.now(), reel = Math.min(.25, Math.max(0, (m - avant) / 1000)); avant = m; lent = reel > .029 ? lent + Math.min(.12, reel) : Math.max(0, lent - .25 * reel); if (lent > .9 && leger < 3) { leger++; lent = 0; finesse(); }   // appareil lent : le dessin perd en finesse, par paliers, jamais le jeu
      let al = hate && !mienne() && !visee() ? 2.4 : 1; if (geler > 0) { geler -= reel; al = 0; } else if (ralenti > 0) { ralenti -= reel; al = .32; }
      reliquat += reel * al; while (reliquat >= PAS) { reliquat -= PAS; avancer(s, PAS); } evenements(); if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ vitesse: s.phase === "glisse" && s.q ? Math.hypot(s.q.vx, s.q.vy) : 0 }); vivre(reel); dessiner(); if (s.phase === "fin" && s.t > (s.reussi && p.genre === "match" ? 1.3 : .8) && !fini) conclure();
    });
    function conclure() {
      fini = true; arret(); detacher(); const st = s.st, a = []; a.push(p.genre === "match" ? s.sc[0] + " à " + s.sc[1] + (s.dep ? ", mort subite " + (s.reussi ? "gagnée" : "perdue") : "") : pl(s.pts, "marque") + " pour " + p.but + " demandés");
      if (st.pastilles) a.push(st.pastilles + " sur la pastille"); if (st.sorties) a.push(pl(st.sorties, "pierre") + (st.sorties > 1 ? " sorties" : " sortie")); if (st.doubles) a.push(pl(st.doubles, "double") + (st.doubles > 1 ? " sorties" : " sortie")); if (st.voles) a.push("un bout volé"); if (s.abandon) a.push("deux pierres sans joueur"); else a.push("x" + virgule(s.mult) + " à la fin");
      const plus = s.mult < 3 ? "une force pile, puis un bon placement" : !st.pastilles ? "la pastille" : p.genre === "match" && !st.doubles ? "une double sortie" : "une pierre cachée"; vib(s.reussi ? "bravo" : "fin");
      opt.onFin({ reussi: !!s.reussi, score: score(s), detail: a.join(", ") + ". Pour marquer plus : " + plus + ".", stats: { ...st } });
    }
    /* ----- Les commandes ----- */
    // Reculer le doigt vers le bas donne la force ; de côté, la direction, à l'opposé : le lanceur tourne autour de sa pierre. Pendant la glisse, chaque doigt posé est un coup de balai : moitié gauche, moitié droite.
    // Un coup sec de côté pendant le tirage : le crochet, qui donne l'effet.
    const XY = e => { const c = cv.getBoundingClientRect(); return [(e.clientX - c.left) / c.width * W, (e.clientY - c.top) / c.height * H]; }; let dernierCrochet = -9;
    const coup = cote => { frotter(s, cote); vu.balai = true; };
    const versTir = xy => { const dx = xy[0] - doigt.x, dy = xy[1] - doigt.y; tirer(s, (dy - 10) / 112, s.x0 - dx * .036); };
    const lever = e => { hate = false; if (doigt && e && e.pointerId !== doigt.id) return; if (doigt && doigt.q === "tir") { if (e && e.type === "pointercancel") annuler(s); else if (lacher(s)) vu.tir = true; } doigt = null; };
    const appui = e => {
      e.preventDefault(); if (mienne()) { try { cv.focus({ preventScroll: true }); } catch (x) {} return coup(XY(e)[0] < W / 2 ? -1 : 1); } if (s.phase === "elan") return; if (doigt) return; try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = XY(e); doigt = { id: e.pointerId, x, y, q: "", h: [] };
      if (s.phase === "vise") { if (boutonS() && Math.hypot(x - 40, y - H + 44) < 34) { armer(s); vib("ok"); doigt.q = "bouton"; } else { const c = s.tour.lecon ? 0 : [-1, 1].find(c => Math.hypot(x - XF[c], y - YF) < RF + 9); if (c) { doigt.q = "fleche"; doigt.c = c; pasDe(c); } else doigt.q = "tir"; } } else hate = true;
    };
    const bouge = e => {
      const xy = XY(e); if (mienne()) return; if (!doigt || doigt.id !== e.pointerId) return; if (doigt.q === "" && s.phase === "vise") { Object.assign(doigt, { q: "tir", x: xy[0], y: xy[1], h: [] }); return; } if (doigt.q === "place") {                                             // le lanceur suit le doigt ; reculer ensuite, sans lever, commence le tir
        if (s.phase !== "vise") return; if (xy[1] < doigt.yr || Math.abs(xy[0] - doigt.xr) > 26) { doigt.yr = xy[1]; doigt.xr = xy[0]; }
        if (xy[1] - doigt.yr > 24) Object.assign(doigt, { q: "tir", x: xy[0], y: xy[1] - 10, h: [], sens: 1 }); else return placeA(doigt.p0 + (xy[0] - doigt.x) * .02); }
      if (doigt.q !== "tir" || !visee()) return;
      if (s.phase === "vise" && !doigt.sens && !s.tour.lecon) { const dx = Math.abs(xy[0] - doigt.x), dy = Math.abs(xy[1] - doigt.y); if (dx > 12 && dx > 1.6 * dy) { Object.assign(doigt, { q: "place", p0: s.x0, x: xy[0], yr: xy[1], xr: xy[0] }); vib("tic"); return; } if (dy > 14) doigt.sens = 1; }
      const m = performance.now(), Hh = doigt.h; Hh.push([m, xy[0], xy[1]]); while (Hh.length > 1 && m - Hh[1][0] > 110) Hh.shift(); const f = Hh[0], dx = xy[0] - f[1], dy = xy[1] - f[2];
      if (s.phase === "tire" && s.u0 > .12 && Math.abs(dx) > 30 && Math.abs(dy) < Math.abs(dx) * .6 && m - dernierCrochet > 380) { dernierCrochet = m; crochet(s, Math.sign(dx)); doigt.x += dx; doigt.h = []; }   // le crochet ne dérègle pas la visée
      doigt.px = xy; versTir(xy);
    };
    let uK = 0, sK = 1, tK = 0, minK = 0; const cadenceK = () => { if (!barre) return; const m = performance.now(), d = Math.min(.05, (m - tK) / 1000); tK = m; if (visee()) { uK += sK * d * .55 * s.alk; if (uK > 1) { uK = 1; sK = -1; } else if (uK < .05) { uK = .05; sK = 1; } xK = (xK == null ? s.x0 : xK) + dirK * d * 2; xK = pince(xK, -2.6, 2.6); tirer(s, uK, xK); minK = requestAnimationFrame(cadenceK); } else barre = false; };
    const touche = e => {
      const k = e.key, d = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0; if (!/^Arrow|^ $|^Enter$/.test(k)) return; e.preventDefault(); if (e.repeat) return;
      if (mienne()) return coup(d); if (s.phase === "elan") return; if (k === " " || k === "Enter") { if (s.phase === "vise" && !barre) { barre = true; uK = .05; sK = 1; tK = performance.now(); cadenceK(); } else if (!visee()) hate = true; }
      else if (d) { dirK = d; if (s.phase === "vise" && !barre && !s.tour.lecon) { tenue = 0; pasDe(d); } } else if (s.phase === "tire") crochet(s, k === "ArrowUp" ? 1 : -1); else if (boutonS()) armer(s);
    }, relache = e => { if (/^Arrow(Left|Right)$/.test(e.key)) dirK = 0; if (e.key === " " || e.key === "Enter") { hate = false; if (barre) { barre = false; cancelAnimationFrame(minK); if (lacher(s)) { vu.tir = true; xK = null; } } } };
    const EC = [["pointerdown", appui], ["pointermove", bouge], ["pointerup", lever], ["pointercancel", lever], ["keydown", touche], ["keyup", relache]]; EC.forEach(([a, f]) => cv.addEventListener(a, f));
    const detacher = () => { cancelAnimationFrame(minK); EC.forEach(([a, f]) => cv.removeEventListener(a, f)); liberer(); };
    jouer._s = s; jouer._v = { get l() { return leger; }, os() { const n = {}; for (const e of EQ) if (e.vis) n[(e.c < 0 ? "gauche" : "droite") + (e.eq ? " adv." : "")] = ossature(poseBalai({ ...e, t, co: (1 - Math.cos(Math.PI * e.co)) / 2 }, false)); if (LA.on) n.lanceur = ossature(poseLancer(avantL() ? pierreL() : [LA.x, LA.y], LA.u, LA.e, LA.l, LA.d, LA.an, LA.xh, -DEP)); n.capitaine = ossature(poseCap({ ...CA, t }, false)); return n; } }; try { cv.focus({ preventScroll: true }); } catch (x) {}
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
  const HR = c => ({ c: c || "#7C5CE0", logo: !c, omb: [.25, .1, .3] });
  // Les deux balayeurs autour de la pierre q ; ph : la course du balai (-1 à 1) ; c : le côté qui frotte (0 : les deux) ; qui : un seul des deux.
  const equipeR = (q, c, ph, s, qui) => { for (const d of [-1, 1]) { if (qui && qui !== d) continue; const act = !c || c === d ? 1 : 0; joueur(poseBalai({ c: d, x: q.x, y: q.y + .75, w: act ? 1 : .35, co: act ? (1 + ph * d) / 2 : 0, pas: s * 1.6 + d * .25, gl: 1, joie: 0, tri: 0, dx: 0, t: s, lat: c ? act : 0 }, false), HR()); } };
  const lanceurR = (S1, u, e, l, b) => joueur(poseLancer(S1, u, e, l || 0, 0, (b[0] - S1[0]) / (b[1] - S1[1]), S1[0], PL), HR());
  const jaugeR = (mu, u, so) => jauge({ p: { mu, lieu: "ecole" } }, 13, 14, 84, 9, u, true, !!so, !so);   // la barre de force du jeu
  // Les deux boutons du jeu, l'anneau qui se referme, le doigt qui touche. qui(k) : le côté du k-ième battement (0 : rien). Rend le côté qui frotte et la course du balai.
  function boutonsR(s, qui, B2) { const B = B2 || .62, k = Math.floor(s / B), u = 1 - (s / B) % 1, d = qui(k), av = qui(k + 1), f = 1 - u; for (const c of [-1, 1]) { const on = av === c; g.globalAlpha = on || d === c && f < .3 ? 1 : .75; boutonB(80 + c * 58, 100, 14, c, { u: av ? u : null, fen: .16, conseil: on, bas: d === c && f < .3 }); g.globalAlpha = 1; if (d === c && f < .3 || on && u < .12) doigtR(80 + c * 58 + 8, 110, f < .3); } return { c: d, ph: d ? Math.cos(Math.min(1, f * 1.5) * 6.283) * -1 : -1 }; }
  const trainee = (L2, c) => { g.lineCap = "butt"; for (let i = 1; i < L2.length; i++) trait(c || "rgba(90,210,250,.8)", .24, [...L2[i - 1], 0], [...L2[i], 0]); };
  const GLISSE = { y: T - 14, z: 6.2, ly: T - 3.7 }, PL = 10.4, LANCE = { y: PL - 6.2, z: 4.6, ly: PL + 1.7 }, SUIT = { y: T - 10.6, z: 4.7, ly: T - 1.9 };
  const RG = {
    placer: { titre: "Placez le lanceur", texte: "Glissez de côté, puis reculez : la ligne part de là.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3.4, u = doux((w - .5) / .9), X = mel(1, -1, u), b = [-.1, 16], G = { x: .48, y: 13, rot: 1 }, bon = u > .5; for (const c of [-1, 1]) sol("rgba(106,69,217," + (Math.sign(X) === c ? .4 : .2) + ")", c * 1 - .5, c * 1 + .5, PL - .9, PL - .5); chemR([X, PL], b, 0, bon ? "#1F9A5B" : "#D8402B"); pi(G, 1, L); pi({ x: X, y: PL, rot: .3 }, 0, L); lanceurR([X, PL], 0, 0, 0, [X, 16]); doigtR(mel(122, 40, u), 108, w < 1.7); if (w > 1.7) avis(20, 20, true); else if (w < .6) { const o = P(G.x, G.y); avis(o[0] + 22, o[1] - 6, false); } }, LANCE) },
    tirer: { titre: "Reculez, visez, lâchez", texte: "Reculez le doigt jusqu'au vert : elle part à l'opposé.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3, U = uPour({ p: { mu: 1 } }, T - AVB), u = doux(w / .9), v = w - 1.3, b = [-.4, 16], a = [.75, PL], k = (b[0] - a[0]) / (b[1] - a[1]), S1 = v < 0 ? [a[0] - k * .55 * u, PL - .55 * u] : null; if (v < 0) { chemR(a, b, 0, "#1F9A5B"); pi({ x: S1[0], y: S1[1], rot: .3 }, 0, L); lanceurR(S1, u, 0, 0, b); doigtR(124 + 12 * u, 62 + 40 * u, true); } else { const q = arc(a, b, 0, v / 1.2); pi(q, 0, L); lanceurR([a[0] + k * .9 * doux(v * 2), PL + .9 * doux(v * 2)], 1, doux(v / .2), doux((v - .25) / .3), b); if (v < .5) doigtR(136, 102, false); if (v > 1) avis(38, 20, true); } jaugeR(1, U * u, 0); }, LANCE) },
    pile: { titre: "Lâchez dans le vert", texte: "Plus vous reculez, plus c'est fort. Le blanc : pile !", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3, U = uPour({ p: { mu: 1 } }, T - AVB), u = w < 1.2 ? U * doux(w / 1.05) : U, v = w - 1.3, a = [.2, PL], b = [0, 16]; if (v < 0) { const S1 = [.2, PL - .8 * u]; pi({ x: S1[0], y: S1[1], rot: .3 }, 0, L); lanceurR(S1, u * 1.3, 0, 0, b); doigtR(130, 54 + 74 * u, true); } else { pi(arc(a, b, 0, v / 1.2), 0, L); lanceurR([.2, PL + .9 * doux(v * 2)], 1, doux(v / .2), doux((v - .25) / .3), b); } jaugeR(1, u, 0); if (v > .2) avis(38, 20, true); }, LANCE) },
    devant: { titre: "Alternez les balais", texte: "Gauche, droite, au rythme. Cercle au centre ? Stop.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3.72, u = w / 3.2, q = arc([0, 10.7], [0, 15.9], 0, u), r = P(0, mel(13.4, 15.9, doux(u * 1.3))); for (const [c, k] of [[N, 3.6], [Y, 2]]) { g.strokeStyle = c; g.lineWidth = k; g.beginPath(); g.ellipse(r[0], r[1], 11, 5.4, 0, 0, 6.3); g.stroke(); } trainee([[0, 9.8], [0, q.y]]); pi(q, 0, L); const b = boutonsR(w, k => k > 4 ? 0 : k % 2 ? 1 : -1); equipeR(q, 0, b.ph, s); if (u > .85) avis(20, 20, true); }, SUIT) },
    cote: { titre: "Restez d'un côté", texte: "Toujours à droite : la pierre tourne à droite.", dessin: (x, l, h, s) => carte(x, "ecole", L => { const w = s % 3.72, u = w / 3.2, A = [-.9, 10.7], Z = [.2, 15.9], q = arc(A, Z, 2.2, u), Q = []; for (let i = 0; i <= 14; i++) { const z = arc(A, Z, 2.2, Math.min(1, u) * i / 14); Q.push([z.x, z.y]); } trainee(Q); pi(q, 0, L); const b = boutonsR(w, k => k > 4 ? 0 : 1); equipeR(q, b.c || 1, b.c ? b.ph : -1, s); if (u > .85) avis(20, 20, true); }, SUIT) },
    garde: { titre: "Contournez la garde", texte: "Passez à côté, puis ramenez la pierre au balai.", dessin: (x, l, h, s) => carte(x, "cour", L => { const w = s % 3.72, u = w / 3, a = [-.8, 10.6], b = [.15, 16], q = arc(a, b, 3, u); chemR(a, b, 3, "#1F9A5B"); pi({ x: .1, y: 12.6, rot: 1 }, 1, L); pi(q, 0, L); const z = boutonsR(w, k => k > 1 && k < 5 ? 1 : 0); if (u < .95) equipeR(q, z.c || 2, z.c ? z.ph : -1, s, 1); avis(P(.1, 12.6)[0] + 24, P(.1, 12.6)[1] - 4, false); if (u > .9) avis(20, 20, true); }, SUIT) },
    croc: { titre: "Ajoutez un crochet", texte: "Coup sec de côté avant de lâcher : la pierre courbe.", dessin: (x, l, h, s) => carte(x, "cour", L => { const w = s % 3.2, a = [-.3, PL], b = [.5, 15.9], k = doux((w - .8) / .16), v = w - 1.35, u = doux(w / .7); if (v < 0) { const X = 116 + 30 * k, Y2 = 62 + 36 * u; if (k > .3) { chemR(a, b, 2.6, "#1F9A5B"); g.strokeStyle = GIVRE; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(116, Y2 + 10); g.lineTo(X, Y2 + 10); g.stroke(); } const S1 = [a[0], PL - .55 * u]; pi({ x: S1[0], y: S1[1], rot: .3 + k }, 0, L); lanceurR(S1, u, 0, 0, b); doigtR(X, Y2, true); } else { chemR(a, b, 2.6, "#1F9A5B"); pi(arc(a, b, 2.6, v / 1.3), 0, L); lanceurR([a[0] + .1 * v, PL + .9 * doux(v * 2)], 1, doux(v / .2), doux((v - .25) / .3), b); if (v > 1) avis(20, 20, true); } }, LANCE) },
    compter: { titre: "Comptez vos pierres", texte: "Plus près que la meilleure adverse : un point chacune.", dessin: (x, l, h, s) => carte(x, "village", L => { const Q = [[.2, 15.8, 0], [-.7, 16.5, 0], [.85, 15.1, 1], [-1.4, 15, 0]], m = P(0, T), r = 1.24 * m[2]; g.setLineDash([4, 3]); g.strokeStyle = "#D8402B"; g.lineWidth = 2; g.beginPath(); g.ellipse(m[0], m[1], r, r * incDe({ x: 0, y: T }), 0, 0, 6.3); g.stroke(); g.setLineDash([]); [...Q].sort((a, b) => b[1] - a[1]).forEach(q => pi({ x: q[0], y: q[1], rot: q[0] * 3 }, q[2], L, ADV.compresse.c)); const w = s % 3; if (w > .4) num({ x: .2, y: 15.8 }, "1", MOI); if (w > .8) num({ x: -.7, y: 16.5 }, "2", MOI); const z = P(-1.4, 15, .4); if (w > 1.1) avis(z[0] - 4, z[1] - 10, false); }, { y: T - 6.2, z: 6.6, ly: T - .4 }) },
    derniere: { titre: "Gardez la dernière", texte: "Qui marque un bout la laisse à l'autre au bout suivant.", dessin: (x) => 0 },
    fort: { titre: "Reculez à fond", texte: "Zone verte du bas : la pierre frappe et sort l'autre.", dessin: (x, l, h, s) => carte(x, "zac", L => { const w = s % 2.8, u = .9 * doux(w / .9), v = w - 1.1, k = v < 0 ? 0 : v / .45, a = { x: .1, y: v < 0 ? PL - .55 * u : mel(PL, 15.5, Math.min(1, k)), rot: 0 }, b = { x: .1, y: k > 1 ? 16 + (k - 1) * 3 : 16, rot: 1 }; if (k > 1) a.x -= Math.min(.4, (k - 1) * .3); if (b.y < 19) pi(b, 1, L); pi(a, 0, L); if (v < 0) { lanceurR([.1, a.y], u, 0, 0, [.1, 16]); doigtR(132, 50 + 52 * u, true); } else lanceurR([.1, PL + .9 * doux(v * 2.4)], 1, doux(v / .16), doux((v - .2) / .3), [.1, 16]); jaugeR(1, u, true); if (k > 1 && k < 1.8) { const c = P(.05, 15.75, .1); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.ellipse(c[0], c[1], 14 * k - 6, 8 * k - 3, 0, 0, 6.3); g.stroke(); } if (k > 1.6) avis(38, 20, true); }, LANCE) },
    lest: { titre: "Gagnez la masse", texte: "Balayez juste, la chaleur monte ; pleine, armez-la.", dessin: (x, l, h, s) => carte(x, "zac", L => { const w = s % 3.4, f = Math.min(1, w / 1.1), v = (w - 1.9) / .5; chaleurR(80, 14, 76, f, "leste"); if (f >= 1) { g.fillStyle = w > 1.6 ? Y : "#FFFBF2"; g.strokeStyle = N; g.lineWidth = 2.6; g.beginPath(); g.arc(26, 96, 17, 0, 6.3); g.fill(); g.stroke(); symbole("leste", 26, 96, 11); if (w > 1.35 && w < 1.8) doigtR(26, 98, true); } const a = { x: 0, y: v > 0 ? mel(PL, 16.4, Math.min(1, v)) : PL, rot: 0 }, p2 = v > .3 ? Math.min(3, (v - .3) * 4) : 0, dk = { omb: L.omb, gros: 1.5, logo: true, gr: ["#23283A", "#4B5470", "#7E89A6", "#3E4660", "#1B2031"] }; for (const [X, Y2, d] of [[-.15, 15.900, -1], [.2, 12.4, 1]]) { const z = { x: X + d * p2 * (Y2 > 14 ? .5 : .9), y: Y2 + p2 * (Y2 > 14 ? (v > .9 ? (v - .9) * 4 : 0) : .7), rot: 1 }; if (Math.abs(z.x) < 2.4 && z.y < 19) pi(z, 1, L); } unePierre(a, MOI, w > 1.6 ? dk : { ...dk, gr: null }); }, GLISSE) },
    vif: { titre: "Reculez moins", texte: "La glace vive porte : le vert vient plus tôt.", dessin: (x, l, h, s) => carte(x, "froid", L => { const w = s % 3, U = uPour({ p: { mu: .8 } }, T - AVB), u = Math.min(U, U * doux(w)), v = w - 1.2; if (v < 0) { const S1 = [.2, PL - .7 * u]; pi({ x: .2, y: S1[1], rot: .3 }, 0, L); lanceurR(S1, u, 0, 0, [0, 16]); doigtR(130, 54 + 74 * u, true); } else { pi(arc([.2, PL], [0, 16], 0, v / 1.2), 0, L); lanceurR([.2, PL + .9 * doux(v * 2)], 1, doux(v / .2), doux((v - .25) / .3), [0, 16]); if (v > .9) avis(38, 20, true); } jaugeR(.8, u, 0); }, LANCE) },
    miroir: { titre: "Chauffez la glace", texte: "Suivez l'anneau : la barre se remplit, glace miroir !", dessin: (x, l, h, s) => carte(x, "froid", L => { const w = s % 3.2, u = w / 2.7, q = arc([0, 10.6], [0, 16], 0, u), f = Math.min(1, w / 1.3), b = Math.sin(s * 11), o = P(q.x, q.y); if (f >= 1) lueur("150,235,255", o[0], o[1] - 14, 34, 20, .95); trainee([[0, 10.6], [0, q.y]], f >= 1 ? "rgba(255,255,255,.9)" : null); pi(q, 0, L); if (u < .92) equipeR(q, 0, b, s); chaleurR(80, 107, 84, f, "miroir"); if (u > .85) avis(20, 20, true); }, GLISSE) },
    neige: { titre: "Balayez la neige", texte: "Elle freine : frottez avant que la pierre y entre.", dessin: (x, l, h, s) => carte(x, "lac", L => { const u = (s % 3) / 2.4, q = arc([0, 10.4], [0, 15.8], 0, u), k = pince(1.1 - (q.y - 11.6) / 1.4, 0, 1); terrain({ bosses: [], neige: [{ x: 0, y: 13.1, r: .8, k }] }); pi(q, 0, L); if (u < .7) { const b = boutonsR(s % 3, k => k % 2 ? 1 : -1); equipeR(q, 0, b.ph, s); } if (u > .8) avis(20, 20, true); }, GLISSE) },
    gel: { titre: "Gelez la place", texte: "Pierre de gel armée : autour d'elle, tout s'arrête.", dessin: (x, l, h, s) => carte(x, "lac", L => { const w = s % 3.4, q = arc([0, PL], [0, 15.9], 0, w / 1.2), z = (w - 1.5) / .9, dk = { omb: L.omb, gros: 1.5, logo: true, gr: ["#4E9CC4", "#A9E2F7", "#F0FCFF", "#8CCBE6", "#3E86AE"] }; if (w > 1.1) terrain({ bosses: [], neige: [], gel: [{ x: 0, y: 15.9, r: 1.05 * doux((w - 1.1) / .3) }] }); unePierre(q, MOI, dk); if (z > 0) { const a = arc([.6, PL], [.35, 14.9], 0, z); pi(a, 1, L, ADV.bouchon.c); if (z > 1) avis(P(.35, 14.9)[0] + 22, P(.35, 14.9)[1], true); } if (w < .5) { g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 2.6; g.beginPath(); g.arc(26, 96, 17, 0, 6.3); g.fill(); g.stroke(); symbole("gel", 26, 96, 11); } }, GLISSE) },
    robot: { titre: "Choisissez l'instant", texte: "Le robot traverse : lâchez quand la voie sera libre.", dessin: (x, l, h, s) => carte(x, "cour", L => { const w = s % 3.4, X = 1.5 * Math.cos(w * 1.9), v = (w - 1.25) / 1.1, o = P(0, PL), q = v > 0 ? arc([0, PL], [0, 16], 0, v) : { x: 0, y: PL, rot: .3 }; robot({ x: X, y: 13, t: w * 1.52 + 1, w: 1.25 }, s); if (v < 0) { lanceurR([0, PL - .3], .6, 0, 0, [0, 16]); doigtR(130, 92, true); const k = P(0, 13); avis(k[0], k[1] - 24, Math.abs(X) > .8 && w > .9); } pi(q, 0, L); if (v > .9) avis(20, 20, true); }, GLISSE) },
    avance: { titre: "Rattrapez l'avance", texte: "Deux pierres adverses vous attendent : sortez-les.", dessin: (x, l, h, s) => carte(x, "village", L => { const w = s % 3, k = w / .7, r = Math.min(1, k), p2 = Math.max(0, k - 1); pi({ x: .8, y: 16.6, rot: 2 }, 1, L, ADV.compresse.c); const z = { x: -.75 - p2 * .35, y: 15.5 + p2 * 1.7, rot: 1 }; if (z.y < 19) pi(z, 1, L, ADV.compresse.c); pi({ x: mel(.2, -.7, r), y: mel(9.4, 15, r) + Math.min(.3, p2 * .3), rot: k }, 0, L); if (k > 1.8) avis(P(-.75, 15.5)[0] - 24, P(-.75, 15.5)[1], true); }, { y: T - 7.6, z: 6.4, ly: T - 1.2 }) },
    bosse: { titre: "Suivez les flèches", texte: "Une bosse pousse la pierre : visez de l'autre côté.", dessin: (x, l, h, s) => carte(x, "lac", L => { const u = (s % 3) / 2.2; terrain({ neige: [], bosses: [{ x: -.2, y: 12.4, rx: .95, ry: 1.3, a: 1 }] }); chemR([-.9, 9.6], [.1, 16], 1, "#1F9A5B"); pi(arc([-.9, 9.6], [.1, 16], 1, u), 0, L); if (u > .8) avis(20, 20, true); }) },
    oeil: { titre: "Jugez à l'œil", texte: "Plus de cercle d'arrivée : regardez-la ralentir.", dessin: (x, l, h, s) => carte(x, "nuit", L => { const u = (s % 3.2) / 2.6, q = arc([.2, 9.6], [0, 15.6], .8, u), r = P(.05, 15.2); g.setLineDash([4, 3]); g.strokeStyle = "rgba(236,213,103,.75)"; g.lineWidth = 2; g.beginPath(); g.ellipse(r[0], r[1], 9.5, 5.4, 0, 0, 6.3); g.stroke(); g.setLineDash([]); avis(r[0] + 24, r[1] - 8, false); for (let i = 1; i < 7; i++) { const z = arc([.2, 9.6], [0, 15.6], .8, u - i * .06), p = P(z.x, z.y); if (u - i * .06 > 0) { g.globalAlpha = .5 - i * .06; g.fillStyle = "#DCE8FF"; g.beginPath(); g.ellipse(p[0], p[1], 7, 4, 0, 0, 6.3); g.fill(); } } g.globalAlpha = 1; pi(q, 0, L); }) },
    pilon: { titre: "Balayez pour Pilon", texte: "Il lance votre deuxième pierre, souvent trop court.", dessin: (x, l, h, s) => carte(x, "officine", L => { const u = (s % 3.2) / 2.6, q = arc([.2, 10], [0, 15.6], .3, .06 + u); pi(q, 0, L); const b = boutonsR(s % 3.2, k => k % 2 ? 1 : -1); if (u < .92) equipeR(q, 0, b.ph, s); portrait("pilon", 22, 26, 1.1); }) },
    posees: { titre: "Comptez les posées", texte: "Deux pierres sont déjà en place : elles comptent.", dessin: (x, l, h, s) => carte(x, "officine", L => { const w = s % 3; pi({ x: 0, y: 16.55, rot: 1 }, 0, L); pi({ x: 0, y: 12.7, rot: 2 }, 1, L, ADV.duo.c); if (w > .5) num({ x: 0, y: 16.55 }, "1", MOI); const p = P(0, 12.7, .4), k = 1 + .1 * Math.sin(s * 4); g.strokeStyle = Y; g.lineWidth = 2.4; g.beginPath(); g.ellipse(p[0], p[1] + 4, 17 * k, 13 * k, 0, 0, 6.3); g.stroke(); }) },
    voler: { titre: "Bouchez l'entrée", texte: "Posez une garde, puis cachez-vous derrière.", dessin: (x, l, h, s) => carte(x, "aurore", L => { const w = s % 4, a = arc([.1, 9.6], [0, 12.4], .2, w / 1.2), b = arc([-.2, 9.6], [.05, 15.9], 2.6, (w - 1.4) / 1.5); if (w > 1.4) pi(b, 0, L); pi(a, 0, L); if (w > .9) num(a, "1", "#3E9B76"); if (w > 2.7) num(b, "2", MOI); }) },
    deux: { titre: "Visez deux d'un coup", texte: "Avec la dernière pierre, marquez deux ; sinon, videz tout.", dessin: (x, l, h, s) => carte(x, "arene", L => { const w = s % 3, q = arc([.3, 9.8], [.35, 15.7], .5, w / 1.6); pi({ x: -.4, y: 16.3, rot: 1 }, 0, L); pi({ x: 1.35, y: 15.5, rot: 2 }, 1, L, ADV.etalon.c); pi(q, 0, L); if (w > 1.5) num(q, "1", MOI); if (w > 1.9) num({ x: -.4, y: 16.3 }, "2", MOI); if (w > 2) avis(20, 20, true); }) },
  };
  const GRO = ["#8F6408", "#E9B93A", "#FFF1B0", "#D9A21E", "#7A5406"], piO = (q, L) => unePierre(q, MOI, { omb: L.omb, mir: L.mir, logo: true, gros: 1.5, gr: GRO }), x2R = (x, y) => { g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 15, y - 10, 30, 20, 8); g.fill(); g.stroke(); texte(g, "x2", x, y + 1, 14, N); };
  RG.or = { titre: "Soignez la pierre d'or", texte: "Une par bout, la troisième : sa qualité compte double.", dessin: (x, l, h, s) => carte(x, "froid", L => { const w = s % 3.2, u = w / 2.4, q = arc([.2, 10.7], [0, 16], .4, u); trainee([[.2, 9.8], [q.x, q.y]], "rgba(255,214,110,.75)"); const o = P(q.x, q.y); lueur("255,220,120", o[0], o[1] - 6, 26, 18, .8); piO(q, L); if (u < .95) equipeR(q, 0, Math.sin(s * 8), s); if (u > .85) { x2R(118, 34); avis(20, 20, true); } }, SUIT) };
  RG.portes = { titre: "Passez entre les plots", texte: "Une porte franchie : un bonus, et un demi de plus.", dessin: (x, l, h, s) => carte(x, "nuit", L => { const w = s % 3.2, u = w / 2.5, q = arc([-.8, 10.6], [.1, 16], 1.6, u), G = { x: -.62, y: 12.9, l: .62, ok: q.y > 12.9 ? 1 : 0 }; chemR([-.8, 10.6], [.1, 16], 1.6, "#7BE0B0"); const f = () => pi(q, 0, L); if (q.y > 12.9) f(); porte(G, s); if (q.y <= 12.9) f(); if (G.ok) badge(124, 92, 1.5, pince(1 - (q.y - 12.9) / 1, 0, 1)); if (u > .9) avis(20, 20, true); }, SUIT) };
  RG.bonus = { titre: "Recouvrez l'étoile", texte: "Arrêtez la pierre dessus : un gros bonus.", dessin: (x, l, h, s) => carte(x, "officine", L => { const w = s % 3.2, u = w / 2.4, B1 = { x: .75, y: 15.6 }, q = arc([-.3, 10.7], [.75, 15.6], .8, u); if (u < 1) pastilleB(B1, s); pi(q, 0, L); if (u < .95) equipeR(q, 0, Math.sin(s * 8), s); if (u > .95) { const o = P(.75, 15.6); lueur("255,220,120", o[0], o[1], 36, 24, .9); pi(q, 0, L); avis(20, 20, true); } }, SUIT) };
  RG.double = { titre: "Soignez la dernière", texte: "Votre dernière pierre de chaque bout compte double.", dessin: (x, l, h, s) => carte(x, "aurore", L => { const w = s % 3.4, q = arc([.2, 10.4], [.1, 15.9], .5, w / 1.8); pi({ x: -.8, y: 15.2, rot: 1 }, 0, L); pi({ x: .9, y: 16.6, rot: 2 }, 1, L, ADV.lyo.c); for (let i = 0; i < 3; i++) { g.fillStyle = i < 2 ? "rgba(255,251,242,.35)" : "#FFC93C"; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.arc(56 + i * 24, 107, i < 2 ? 6 : 9, 0, 6.3); g.fill(); g.stroke(); } piO(q, L); if (w > 1.7) { x2R(122, 40); avis(20, 20, true); } }, SUIT) };
  RG.mult = { titre: "Enchaînez les justes", texte: "Pile et bien placée : jusqu'à x4. Une faute en retire.", dessin: (x, l, h, s) => carte(x, "nuit", L => { const w = s % 3.6, n = Math.min(4, 1 + Math.floor(w / .55) * .5), Q = [[-.5, 15.2], [.5, 16.4], [0, 15.9]]; Q.forEach((q, i) => { if (w > .3 + i * .8) pi({ x: q[0], y: q[1], rot: i * 2 }, 0, L); }); const u = pince(1 - (w % .55) / .3, 0, 1) * (n < 4 ? 1 : 0); badge(80, 88, n, .5 + u * .5); if (n >= 4) avis(122, 88, true); }) };
  const chaleurR = (x, y, l, v, k) => chaleur({ p: { special: k }, chaleur: v, stock: v >= 1 }, x, y, l);
  // La dernière pierre : l'ordre des lancers en deux bouts, le camp qui marque passe premier au bout suivant.
  RG.derniere.dessin = (x, l, h, s) => carte(x, "village", L => {
    const w = s % 3.6; g.fillStyle = "rgba(38,7,109,.86)"; g.fillRect(0, 0, 160, 120); const c = ADV.compresse.c, ligne2 = (y, O2, n) => O2.forEach((e, i) => { if (i >= n) return; const der = i === 5, X = 20 + i * 24; g.save(); if (der) { g.strokeStyle = Y; g.lineWidth = 2.6; g.beginPath(); g.arc(X, y - 2, 14, 0, 6.3); g.stroke(); } pierre(X, y + 3, der ? 42 : 34, .62, .4, e ? c : MOI, { nu: 1, logo: !e }); g.restore(); });
    ligne2(32, [1, 0, 1, 0, 1, 0], Math.floor(w * 5) + 1); if (w > 1.3) { texte(g, "+2", 26, 62, 17, "#7BE0B0"); g.strokeStyle = Y; g.fillStyle = Y; g.lineWidth = 2.6; g.beginPath(); g.moveTo(140, 50); g.quadraticCurveTo(140, 64, 128, 66); g.lineTo(52, 66); g.stroke(); } if (w > 1.7) ligne2(94, [0, 1, 0, 1, 0, 1], Math.floor((w - 1.7) * 6) + 1);
  });
  const REGLES = [["placer", "tirer", "devant", "cote"], ["garde", "croc"], ["compter", "derniere"], ["fort", "lest"], ["vif", "or"], ["neige", "gel"], ["oeil", "portes"], ["pilon", "bonus"], ["robot", "mult"], ["voler", "double"], ["avance", "miroir"], ["deux", "pile"]];
  const regles = n => { if (n < REGLES.length) return REGLES[n].map(k => RG[k]); const p = plan(n), L = []; if (p.mu < .95) L.push("vif"); if (!p.fant) L.push("oeil"); if (p.neige) L.push("neige"); if (p.bosses) L.push("bosse"); if (p.mixte) L.push("pilon"); if (p.portes) L.push("portes"); if (p.bon) L.push("bonus"); return (L.length ? L : ["deux"]).slice(0, 2).map(k => RG[k]); };

  PharmacoArcadeNiveaux.curling = {
    stats: [{ cle: "pastilles", nom: "Pierres sur la pastille" }, { cle: "sorties", nom: "Pierres sorties" }, { cle: "voles", nom: "Bouts volés" }, { cle: "matchs", nom: "Matchs gagnés" }, { cle: "serie", nom: "Plus longue série utile", max: 1 }, { cle: "primes", nom: "Portes et étoiles réussies" }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer, _coeur: coeur,
  };
})();
