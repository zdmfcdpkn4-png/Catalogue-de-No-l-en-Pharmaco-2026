/* La tour de garde, version salle d'arcade : dix lieux, puis un circuit qui durcit. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Les boîtes sont de vrais solides : masse, inertie, frottement, contacts. Rien n'est joué d'avance, la tour tient ou tombe d'elle-même.
   Le cœur (moteur, règles) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/tour-etalon.js).
   Repère du cœur : x vers la droite (0 à 360), y vers le haut, le sol à 0 ; 100 unités = 1 m. */
(() => {
  const { W, monter, boucle, texte, trait, vib, N, C, Y, O, P: ROSE, V, G, R: ROUGE, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 620, PAS = 1 / 120, SOUS = 4, PI2 = Math.PI * 2;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  const metres = v => (v / 100).toFixed(1).replace(".", ",");
  const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le moteur : solides convexes, contacts souples, petits pas ================= */
  // Chaque pas (1/120 s) cherche les contacts une fois, puis avance en quatre sous-pas : c'est ce qui rend une haute pile stable.
  // hz, zeta : raideur et amortissement des contacts ; jeu : pénétration tolérée ; pousse : vitesse de sortie au plus.
  const MOT = { g: 900, hz: 110, zeta: 10, jeu: 0.12, pousse: 120, calme: 1.5, calmeW: 0.012, repos: 0.3 };
  const hs = PAS / SOUS, om = PI2 * MOT.hz, a1 = 2 * MOT.zeta + hs * om, a2 = hs * om * a1, a3 = 1 / (1 + a2), TAUX = om / a1, KM = a2 * a3, KI = a3;
  const rect = (w, h, x, y) => [[(x || 0) - w / 2, (y || 0) - h / 2], [(x || 0) + w / 2, (y || 0) - h / 2], [(x || 0) + w / 2, (y || 0) + h / 2], [(x || 0) - w / 2, (y || 0) + h / 2]];
  // Un solide à partir de ses morceaux convexes : aire, centre de gravité, inertie ; les morceaux sont recentrés.
  function solide(morceaux, o) {
    let S = 0, cx = 0, cy = 0, I = 0;
    for (const p of morceaux) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = a[0] * b[1] - a[1] * b[0]; S += c / 2; cx += (a[0] + b[0]) * c / 6; cy += (a[1] + b[1]) * c / 6; I += c * (a[0] * a[0] + a[0] * b[0] + b[0] * b[0] + a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) / 12; }
    cx /= S; cy /= S; I -= S * (cx * cx + cy * cy); const m = o.m || S * (o.dens || 1) / 2700, F = [];
    for (const p of morceaux) { const n = p.length, f = { n, lx: new Float64Array(n), ly: new Float64Array(n), ax: new Float64Array(n), ay: new Float64Array(n), wx: new Float64Array(n), wy: new Float64Array(n), nx: new Float64Array(n), ny: new Float64Array(n), x0: 0, x1: 0, y0: 0, y1: 0 }; for (let i = 0; i < n; i++) { f.lx[i] = p[i][0] - cx; f.ly[i] = p[i][1] - cy; } for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = f.lx[j] - f.lx[i], ey = f.ly[j] - f.ly[i], l = Math.hypot(ex, ey); f.ax[i] = ey / l; f.ay[i] = -ex / l; } F.push(f); }
    let bas = 1e9, haut = -1e9, demi = 0; for (const f of F) for (let i = 0; i < f.n; i++) { bas = Math.min(bas, f.ly[i]); haut = Math.max(haut, f.ly[i]); demi = Math.max(demi, Math.abs(f.lx[i])); }
    const b = { F, m, im: o.fixe ? 0 : 1 / m, ii: o.fixe ? 0 : S / (m * I), mu: o.mu || 0.6, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, dx: 0, dy: 0, da: 0, bas, haut, demi, cx, cy, x0: 0, x1: 0, y0: 0, y1: 0, ax: 0 };
    return b;
  }
  function placer(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a); b.x0 = b.y0 = 1e9; b.x1 = b.y1 = -1e9;
    for (const f of b.F) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < f.n; i++) { const x = f.wx[i] = b.x + f.lx[i] * c - f.ly[i] * s, y = f.wy[i] = b.y + f.lx[i] * s + f.ly[i] * c; f.nx[i] = f.ax[i] * c - f.ay[i] * s; f.ny[i] = f.ax[i] * s + f.ay[i] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } f.x0 = x0; f.x1 = x1; f.y0 = y0; f.y1 = y1; if (x0 < b.x0) b.x0 = x0; if (x1 > b.x1) b.x1 = x1; if (y0 < b.y0) b.y0 = y0; if (y1 > b.y1) b.y1 = y1; }
    return b;
  }
  const aller = (b, x, y, a) => { b.x = x; b.y = y; b.a = a || 0; return placer(b); };
  let _i = 0; // arête trouvée par ecart()
  function ecart(P, Q) { let best = -1e9; for (let i = 0; i < P.n; i++) { const nx = P.nx[i], ny = P.ny[i], d0 = P.wx[i] * nx + P.wy[i] * ny; let min = 1e9; for (let j = 0; j < Q.n; j++) { const d = Q.wx[j] * nx + Q.wy[j] * ny - d0; if (d < min) min = d; } if (min > best) { best = min; _i = i; } } return best; }
  // Les points de contact entre deux morceaux (deux au plus) : arête de référence, arête d'en face rognée à sa largeur.
  function toucher(a, b, fa, fb, marge, cle, S) {
    const ea = ecart(fa, fb), ia = _i; if (ea > marge) return; const eb = ecart(fb, fa), ib = _i; if (eb > marge) return;
    const inv = eb > ea + 0.05, P = inv ? fb : fa, Q = inv ? fa : fb, i = inv ? ib : ia, j = (i + 1) % P.n, nx = P.nx[i], ny = P.ny[i]; let k = 0, min = 1e9;
    for (let q = 0; q < Q.n; q++) { const d = Q.nx[q] * nx + Q.ny[q] * ny; if (d < min) { min = d; k = q; } }
    const k2 = (k + 1) % Q.n, tx = -ny, ty = nx, t0 = P.wx[i] * tx + P.wy[i] * ty, t1 = P.wx[j] * tx + P.wy[j] * ty, d0 = P.wx[i] * nx + P.wy[i] * ny;
    let ax = Q.wx[k], ay = Q.wy[k], bx = Q.wx[k2], by = Q.wy[k2], ua = ax * tx + ay * ty, ub = bx * tx + by * ty; if (Math.abs(ua - ub) < 1e-9) return;
    const rogne = t => (t - ua) / (ub - ua); let va = 0, vb = 1;                                       // la tangente décroît de a vers b : les deux arêtes tournent en sens contraire
    if (ua > t1) va = rogne(t1); if (ub < t0) vb = rogne(t0); if (va > vb) return; const px = ax, py = ay, qx = bx - ax, qy = by - ay;
    for (let e = 0; e < 2; e++) { const v = e ? vb : va, x = px + qx * v, y = py + qy * v, sep = x * nx + y * ny - d0; if (sep > marge) continue; const mx = x - nx * sep / 2, my = y - ny * sep / 2; S.push({ a, b, nx: inv ? -nx : nx, ny: inv ? -ny : ny, sep, ax: mx - a.x, ay: my - a.y, bx: mx - b.x, by: my - b.y, cle: cle * 512 + (inv ? 256 : 0) + i * 16 + k * 2 + e, pn: 0, pt: 0, kn: 0, kt: 0, mu: 0, x: mx, y: my, neuf: 1 }); }
  }
  // Un pas du monde. m : { corps, contacts, gx, gy } ; corps[i].ax : poussée du vent (accélération).
  function physique(m, choc) {
    const L = m.corps, S = [], avant = m.table, table = new Map();
    for (let i = 0; i < L.length; i++) { const a = L[i]; for (let j = i + 1; j < L.length; j++) {
      const b = L[j]; if (!a.im && !a.ii && !b.im && !b.ii) continue; const v = Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy), mg = Math.min(9, 0.6 + v * PAS); if (a.x0 > b.x1 + mg || b.x0 > a.x1 + mg || a.y0 > b.y1 + mg || b.y0 > a.y1 + mg) continue;
      const n0 = S.length; for (let p = 0; p < a.F.length; p++) for (let q = 0; q < b.F.length; q++) { const fa = a.F[p], fb = b.F[q]; if (fa.x0 > fb.x1 + mg || fb.x0 > fa.x1 + mg || fa.y0 > fb.y1 + mg || fb.y0 > fa.y1 + mg) continue; toucher(a, b, fa, fb, mg, ((a.id * 1024 + b.id) * 8 + p) * 8 + q, S); }
      if (S.length > n0) { const cp = a.id * 1024 + b.id, deja = m.paires.get(cp); let pire = 0, presse = false; for (let k = n0; k < S.length; k++) { const c = S[k], vn = (b.vx - b.w * c.by - a.vx + a.w * c.ay) * c.nx + (b.vy + b.w * c.bx - a.vy - a.w * c.ax) * c.ny; if (c.sep < 0.6 + Math.max(0, -vn) * PAS) { presse = true; pire = Math.max(pire, -vn); } } if (presse) { if ((deja === undefined || m.n - deja > 6) && choc) choc(a, b, pire); m.paires.set(cp, m.n); } }
    } }
    for (const c of S) {
      const { a, b } = c, o = avant.get(c.cle); if (o) { c.pn = o.pn; c.pt = o.pt; } table.set(c.cle, c); c.mu = Math.sqrt(a.mu * b.mu);
      const ra = c.ax * c.ny - c.ay * c.nx, rb = c.bx * c.ny - c.by * c.nx, ta = c.ax * c.nx + c.ay * c.ny, tb = c.bx * c.nx + c.by * c.ny; c.kn = 1 / (a.im + b.im + a.ii * ra * ra + b.ii * rb * rb); c.kt = 1 / (a.im + b.im + a.ii * ta * ta + b.ii * tb * tb); c.ra = ra; c.rb = rb; c.ta = ta; c.tb = tb;
    }
    for (const b of L) b.dx = b.dy = b.da = 0;
    const resoudre = biais => { for (let i = 0; i < S.length; i++) {
      const c = S[i], { a, b, nx, ny } = c;                                                             // frottement : le long de la tangente (-ny, nx)
      let vt = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx + b.w * c.tb - a.w * c.ta, p = -c.kt * vt; const lim = c.mu * c.pn, q = borne(c.pt + p, -lim, lim); p = q - c.pt; c.pt = q; a.vx += p * ny * a.im; a.vy -= p * nx * a.im; a.w -= p * c.ta * a.ii; b.vx -= p * ny * b.im; b.vy += p * nx * b.im; b.w += p * c.tb * b.ii;
      const sep = c.sep + (b.dx - a.dx) * nx + (b.dy - a.dy) * ny + b.da * c.rb - a.da * c.ra, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + b.w * c.rb - a.w * c.ra; let bi = 0, km = 1, ki = 0;
      if (sep > 0) bi = sep / hs; else if (biais) { bi = Math.max(TAUX * Math.min(0, sep + MOT.jeu), -MOT.pousse); km = KM; ki = KI; }
      p = -c.kn * km * (vn + bi) - ki * c.pn; const r = Math.max(0, c.pn + p); p = r - c.pn; c.pn = r; a.vx -= p * nx * a.im; a.vy -= p * ny * a.im; a.w -= p * c.ra * a.ii; b.vx += p * nx * b.im; b.vy += p * ny * b.im; b.w += p * c.rb * b.ii;
    } };
    for (let k = 0; k < SOUS; k++) {
      for (const b of L) { if (b.im) { b.vx += (m.gx + b.ax) * hs; b.vy += m.gy * hs; } if (b.ressort) b.w += (-b.ressort * b.a - b.frein * b.w) * b.ii * hs; }
      for (const c of S) { const { a, b, nx, ny } = c, px = c.pn * nx - c.pt * ny, py = c.pn * ny + c.pt * nx; a.vx -= px * a.im; a.vy -= py * a.im; a.w -= (c.pn * c.ra + c.pt * c.ta) * a.ii; b.vx += px * b.im; b.vy += py * b.im; b.w += (c.pn * c.rb + c.pt * c.tb) * b.ii; }
      resoudre(true); for (const b of L) { b.dx += b.vx * hs; b.dy += b.vy * hs; b.da += b.w * hs; } resoudre(false);
    }
    for (const b of L) if (b.dx || b.dy || b.da) { b.x += b.dx; b.y += b.dy; b.a += b.da; placer(b); }
    m.table = table; m.contacts = S; m.n++; if (m.n % 240 === 0) for (const [k, v] of m.paires) if (m.n - v > 240) m.paires.delete(k);
  }

  /* ================= Les colis ================= */
  // dens : masse par surface (1 : un carton ordinaire) ; mu : frottement ; expo : prise au vent ; casse : vitesse de choc qui brise le verre.
  const TYPES = {
    carton: { nom: "Carton", f: (w, h) => [rect(w, h)], dens: 1, mu: 0.62, expo: 1 },
    etui: { nom: "Étui de l'unité", f: (w, h) => [rect(w, h)], dens: 0.9, mu: 0.6, expo: 1 },
    caisse: { nom: "Caisse de bois", f: (w, h) => [rect(w, h)], dens: 2.4, mu: 0.66, expo: 1 },
    bac: { nom: "Bac plastique", f: (w, h) => [[[-w / 2 + 6, -h / 2], [w / 2 - 6, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]], dens: 0.8, mu: 0.5, expo: 1 },
    glaciere: { nom: "Glacière", f: (w, h) => [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - 8, h / 2], [-w / 2 + 8, h / 2]]], dens: 0.52, mu: 0.6, expo: 1.05 },
    bidon: { nom: "Bidon d'acier", f: (w, h) => [rect(w, h)], dens: 2.9, mu: 0.5, expo: 0.7 },
    flacon: { nom: "Flacon", f: (w, h) => [[[-w / 2, 0], [w / 2, 0], [w / 2, h - 20], [w / 2 - 9, h - 13], [-w / 2 + 9, h - 13], [-w / 2, h - 20]], rect(w - 26, 13, 0, h - 6.5)], dens: 1.2, mu: 0.55, expo: 0.8, casse: 350 },
    coffret: { nom: "Coffret d'ampoules", f: (w, h) => [rect(w, h)], dens: 1, mu: 0.58, expo: 1, casse: 330 },
    plateau: { nom: "Plateau", f: (w, h) => [rect(w, h)], dens: 1.7, mu: 0.75, expo: 0.4, plat: 1 },
    glace: { nom: "Bloc de glace", f: (w, h) => [rect(w, h)], dens: 1.5, mu: 0.05, expo: 0.8 },
    tapis: { nom: "Tapis antidérapant", f: (w, h) => [rect(w, h)], dens: 1.4, mu: 2.4, expo: 0.2, plat: 1 },
    pilulier: { nom: "Pilulier à six pans", f: (w, h) => [[[-w * 0.29, -h / 2], [w * 0.29, -h / 2], [w / 2, 0], [w * 0.29, h / 2], [-w * 0.29, h / 2], [-w / 2, 0]]], dens: 1.2, mu: 0.66, expo: 0.8 },
    croix: { nom: "La croix lumineuse", f: (w, h) => [rect(w * 0.76, 9, 0, 4.5), rect(w * 0.36, h - 9, 0, 9 + (h - 9) / 2), rect(w * 0.32, h * 0.32, -w * 0.34, h * 0.56), rect(w * 0.32, h * 0.32, w * 0.34, h * 0.56)], dens: 0.7, mu: 0.8, expo: 0.6 },
  };
  let _id = 1;
  const colis = o => { const T = TYPES[o.t], w = o.w, h = o.h, b = solide(T.f(w, h), { dens: o.dens || T.dens, mu: T.mu }); return Object.assign(b, { id: _id++, t: o.t, l: w, h, o, casse: T.casse || 0, expo: T.expo * (h / 34) / b.m, plat: !!T.plat, kg: Math.max(1, Math.round(b.m * 5)), pose: false, sol: false, dans: 0, incline: 0 }); };
  const c = (t, w, h, plus) => Object.assign({ t, w, h }, plus);

  /* ================= Les niveaux ================= */
  // T : secondes ; but : hauteur (cm) à tenir, ou nb : colis à garder sur le fléau ; suite : les colis, dans l'ordre, les mêmes pour tout le monde ;
  // stock : colis disponibles ; tr : secondes gardées par un passage sans faute ; bon : points de prime en plus, pour qu'un passage sans faute vaille 2 500 à tous les niveaux ; fin : écart au milieu encore « dans l'axe » (5 sinon) ; relais : la ligne tenue, la tour part en livraison et le reste du stock en bâtit une seconde.
  // palan : va-et-vient automatique (amp, w0, dw, wmax ; lat : part de l'élan gardée au lâcher) ; pilote : on guide soi-même (v : vitesse, bal : balancement).
  // base : les appuis ; piles : où viser ; vent, houle, roule (chariot), fleau ; vies : incidents permis.
  const NIV = [
    { titre: "La réserve", lieu: "reserve", T: 60, but: 245, retrait: 0.012, stock: 16, tr: 43, bon: 25, palan: { amp: 118, w0: 1.9, dw: 0.03, wmax: 2.5, lat: 0.1 }, base: [{ x: 180, w: 150, h: 18 }], guide: 1, vies: 5, suite: [c("carton", 88, 36), c("etui", 80, 34), c("carton", 84, 38), c("carton", 76, 34), c("etui", 82, 36), c("carton", 78, 38), c("etui", 74, 34), c("carton", 80, 36)], conseil: "Lâchez quand l'ombre est au milieu" },
    { titre: "Le quai de livraison, à l'aube", court: "le quai", lieu: "quai", T: 74, but: 262, retrait: 0.007, stock: 22, tr: 43, bon: 15, palan: { amp: 122, w0: 1.3, dw: 0.024, wmax: 2.7, lat: 0.1 }, base: [{ x: 180, w: 146, h: 18 }], guide: 1, vies: 7, suite: [c("caisse", 90, 44), c("carton", 82, 36), c("glaciere", 88, 40), c("bidon", 64, 46), c("bac", 86, 34), c("caisse", 80, 40), c("carton", 74, 44), c("etui", 82, 32)], nouveau: "Formes et poids différents : le lourd en bas", conseil: "Un colis lourd cale ce qu'il y a dessous" },
    { titre: "La balance de la pesée", court: "la pesée", lieu: "pesee", T: 80, nb: 14, fin: 5, stock: 22, relais: 1, tr: 40, bon: 60, pilote: { v: 240, bal: 0.25 }, fleau: { y: 74, w: 286, max: 0.18, raideur: 3.4e6 }, base: [], piles: [92, 268], guide: 1, vies: 3, suite: [c("carton", 66, 32, { dens: 1.1 }), c("carton", 66, 32, { dens: 1.1 }), c("bidon", 50, 40, { dens: 2.4 }), c("carton", 66, 32, { dens: 1.1 }), c("carton", 66, 32, { dens: 1.1 }), c("caisse", 68, 34, { dens: 2 }), c("etui", 66, 30, { dens: 0.8 }), c("caisse", 68, 34, { dens: 2 }), c("etui", 66, 30, { dens: 0.8 })], nouveau: "Vous pilotez le palan ; la balance livrée, on recharge", conseil: "Lisez les kilos, équilibrez les deux côtés" },
    { titre: "La verrerie", court: "la verrerie", lieu: "verre", T: 95, but: 330, retrait: 0.008, fin: 3, stock: 25, tr: 55, pilote: { v: 250, bal: 0.4 }, base: [{ x: 180, w: 140, h: 30 }], guide: 0.7, vies: 7, suite: [c("coffret", 86, 34), c("flacon", 62, 62), c("plateau", 96, 10), c("coffret", 80, 34), c("flacon", 60, 58), c("plateau", 92, 10), c("coffret", 76, 34), c("caisse", 74, 36)], nouveau: "Du verre : descendez au ras avant de lâcher", conseil: "Trop haut, trop vite : le verre casse" },
    { titre: "Le toit, en plein vent", court: "le toit", lieu: "toit", T: 95, but: 440, retrait: 0.007, fin: 4, stock: 24, relais: 1, tr: 46, bon: 35, pilote: { v: 260, bal: 0.5 }, vent: 120, base: [{ x: 180, w: 140, h: 24 }], guide: 0.6, vies: 3, suite: [c("caisse", 84, 42), c("carton", 78, 38), c("glaciere", 84, 42), c("bidon", 56, 50), c("carton", 76, 40), c("bac", 82, 34), c("caisse", 74, 38), c("glaciere", 78, 40)], nouveau: "Le vent balance la charge et pousse les colis légers", conseil: "La manche à air annonce la rafale" },
    { titre: "Le pont des deux piles", court: "le pont", lieu: "labo", T: 105, but: 370, retrait: 0.01, fin: 3, stock: 30, tr: 68, palan: { amp: 128, w0: 1.85, dw: 0.02, wmax: 2.5, lat: 0.12 }, base: [{ x: 108, w: 88, h: 30 }, { x: 252, w: 88, h: 30 }], piles: [108, 252], guide: 0.6, vies: 4, suite: [c("carton", 66, 42), c("carton", 66, 42), c("plateau", 212, 11), c("etui", 60, 40), c("etui", 60, 40), c("plateau", 208, 11), c("bac", 64, 42), c("bac", 64, 42), c("plateau", 204, 11)], nouveau: "Deux piles de même hauteur, puis un plateau en travers", conseil: "Une boîte à gauche, une à droite, puis le pont" },
    { titre: "La chambre froide", court: "la chambre froide", lieu: "froid", T: 95, but: 465, retrait: 0.008, fin: 8, stock: 26, relais: 1, tr: 54, bon: 55, palan: { amp: 112, w0: 1.6, dw: 0.025, wmax: 2.2, lat: 0.26 }, base: [{ x: 180, w: 146, h: 26, mu: 0.9 }], guide: 0.4, vies: 4, suite: [c("glace", 90, 40), c("tapis", 84, 9), c("glaciere", 86, 42), c("glace", 84, 38), c("tapis", 80, 9), c("carton", 80, 38), c("glace", 80, 38), c("carton", 76, 40)], nouveau: "La glace glisse : lâchez un peu avant le milieu", conseil: "L'élan du palan emporte le colis" },
    { titre: "Le navire-pharmacie, dans la houle", court: "le navire", lieu: "navire", T: 105, but: 450, retrait: 0.007, fin: 3, stock: 28, relais: 1, tr: 49, bon: 15, pilote: { v: 270, bal: 0.5 }, houle: { a: 0.08, per: 7.4 }, base: [{ x: 180, w: 142, h: 24 }], guide: 0.5, vies: 2, suite: [c("caisse", 86, 42), c("bidon", 58, 50), c("bac", 84, 36), c("carton", 80, 40), c("pilulier", 80, 44), c("caisse", 76, 38), c("carton", 74, 40), c("etui", 80, 34)], nouveau: "Le pont penche avec la houle, la tour aussi", conseil: "Posez quand le pont repasse à plat" },
    { titre: "La ronde de nuit", court: "la ronde de nuit", lieu: "nuit", T: 105, but: 500, retrait: 0.007, stock: 26, relais: 1, tr: 41, bon: 55, palan: { amp: 46, w0: 1.1, dw: 0.02, wmax: 1.5, lat: 0.15 }, roule: { a: 56, per: 6.6 }, base: [{ x: 180, w: 140, h: 34 }], guide: 0, vies: 2, suite: [c("carton", 84, 40), c("caisse", 80, 38), c("bac", 82, 36), c("pilulier", 80, 44), c("etui", 78, 36), c("bidon", 56, 50), c("carton", 76, 40), c("glaciere", 82, 42)], nouveau: "La tour voyage sur un chariot, au phare", conseil: "Visez là où sera le chariot" },
    { titre: "La grande tour", court: "la grande tour", lieu: "tour", T: 125, but: 440, retrait: 0.006, fin: 4, stock: 30, tr: 70, bon: 45, final: 1, pilote: { v: 290, bal: 0.5 }, vent: 85, base: [{ x: 180, w: 142, h: 24 }], guide: 0.4, vies: 3, suite: [c("caisse", 88, 44), c("bidon", 60, 52), c("carton", 80, 42), c("coffret", 82, 36), c("plateau", 96, 10), c("glaciere", 84, 42), c("pilulier", 80, 46), c("bac", 80, 38), c("carton", 72, 44)], nouveau: "Une tour à livrer, puis la grande, croix au sommet", conseil: "Au bout : la croix, posée tout en douceur" },
  ];
  const SUITE = [4, 6, 5, 8, 7, 3, 2, 9, 1];   // au-delà, le circuit reprend, plus relevé à chaque fois
  const coef = n => 1 + n / 2;
  // Le barème, en points à multiplier par le coefficient du niveau. avant : ce que rapporte la montée sans faute jusqu'à la ligne ; prime : la prime d'objectif (elle complète toujours à 1 000) ;
  // apres : les colis posés ensuite, sans faute ; puis le temps gardé et l'absence d'incident. Sans faute : 2 500. sommet : pour la grande tour, qui s'arrête à la croix.
  const BAR = { avant: 640, prime: 855, apres: 665, temps: 150, propre: [200, 180, 165, 60, 0], plafond: 960 };
  const brut = (p, i) => 28 + 4 * Math.min(6, i) + (p.fleau ? 10 : 0);   // une pose parfaite, la i-ième de suite
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); const m = NIV.length, p = Object.assign({ n }, NIV[n < m ? n : SUITE[(n - m) % SUITE.length]]), sup = Math.max(0, n - m + 1);
    p.coef = coef(n); p.piles = p.piles || [180]; p.sup = sup;
    if (sup) {
      const k = 1 + 0.05 * sup, serre = Math.max(0.72, 1 - 0.022 * sup); p.titre = "Circuit " + sup + " : " + p.court; delete p.nouveau; if (p.but) p.but = Math.round(p.but * Math.min(1.5, 0.98 + 0.04 * sup) / 10) * 10; if (p.nb) p.nb += Math.min(5, 1 + Math.floor(sup / 3)); p.stock += 3; p.guide = 0; p.vies = sup < 4 ? 3 : 2;
      p.suite = p.suite.map(o => Object.assign({}, o, { w: Math.round(o.w * (o.t === "plateau" && o.w > 150 ? 1 : serre)) })); if (p.palan) p.palan = Object.assign({}, p.palan, { w0: p.palan.w0 * k, wmax: p.palan.wmax * k }); if (p.vent) p.vent *= Math.min(1.5, k); if (p.houle) p.houle = { a: Math.min(0.12, p.houle.a * k), per: p.houle.per }; if (p.roule) p.roule = { a: p.roule.a, per: p.roule.per / Math.min(1.3, k) };
      if (sup % 3 === 1) p.nouveau = "Le circuit reprend : colis plus étroits, plus de repère";
    }
    p.objectif = p.nb ? "Garder " + p.nb + " colis en équilibre sur le fléau" : p.final ? "Deux tours de " + metres(p.but) + " m, et la croix sur la seconde" : "Monter la pile à " + metres(p.but) + " m et la tenir";
    // Ce que vaut un point de pose avant puis après la ligne, d'après la montée sans faute : autant de colis qu'il en faut pour l'atteindre, puis tout le stock.
    let h = p.base.length ? p.base[0].h : 0, k = 0, a = 0, b = 0; const but = p.nb ? p.nb : p.but, sol0 = h; for (; k < p.stock && (p.nb ? k < but : h - sol0 < p.but - sol0 - 1); k++) { const o = p.suite[k % p.suite.length]; a += brut(p, k); h += p.piles.length > 1 && o.w < 150 ? o.h / 2 : o.h; } if (p.final) { for (let i = 0; i < k; i++) a += brut(p, k + i); k *= 2; } for (let i = k; i < p.stock; i++) b += brut(p, i);
    p.k0 = BAR.avant / a; for (let q = 0; q < 8; q++) { let x = 0; for (let i = 0; i < k; i++) x += brut(p, i) * p.k0 * (1 - x / BAR.plafond); p.k0 *= BAR.avant / x; } p.k1 = b ? BAR.apres / b : p.k0; p.pas0 = k; return p;
  }

  /* ================= La partie ================= */
  const REG = { chute: 96, attente: 0.55, juge: 1.5, tenue: 1.2, fin: 5, bien: 14, corde: 150, treuil: 210, incident: 1.6 };
  function creer(n, graine) {
    const p = plan(n), s = { n, p, h: hasard((graine || 1) * 7919 + n), hv: hasard((graine || 1) * 104729 + n), pre: 0, primes: null, t: 0, acc: 0, parti: false, reste: p.T, ajout: 0, servis: 0, charge: null, attente: 0.35, cote: 1, vol: null, volT: 0, pts: 0, vu: 0, serie: 0, incidents: 0, incT: -9, avance: 0, avMax: 0, tenue: 0, reussi: false, fini: false, finT: 0, mort: 0, croix: 0,
      g: { x: 60, vx: 0, th: 0, vth: 0, ph: 0, d: 0, tx: 60, td: 0 }, haut: 0, hautVu: 0, vent: 0, rafale: 0, rafT: 4, rafS: 1, houle: 0, roule: 0, dort: 0, chuteT: -9, penche: 0, buteeOn: false, evts: [], casses: 0, balais: 0, st: { colis: 0, axe: 0, serie: 0, hauteur: 0, sansfaute: 0 } };
    const sol = aller(solide([rect(3000, 200)], { fixe: 1, mu: 0.7 }), 180, -100); sol.id = 0; sol.estSol = true; const corps = [sol]; s.bases = [];
    p.base.forEach((q, i) => { const b = aller(solide([rect(q.w, q.h)], { fixe: 1, mu: q.mu || 0.75 }), q.x, q.h / 2); b.id = 900 + i; b.base = true; b.l = q.w; b.h = q.h; s.bases.push(b); corps.push(b); });
    if (p.fleau) { const b = solide([rect(p.fleau.w, 10)], { dens: 1, mu: 0.8 }); b.im = 0; b.ii = 1 / 90000; b.ressort = p.fleau.raideur; b.frein = 8e5; b.id = 900; b.base = true; b.l = p.fleau.w; b.h = 10; aller(b, 180, p.fleau.y, 0); s.bases.push(b); s.fleau = b; corps.push(b); }
    s.m = { corps, table: new Map(), contacts: [], paires: new Map(), n: 0, gx: 0, gy: -MOT.g }; s.vif = !!(p.vent || p.houle || p.roule || p.fleau); s.haut = s.hautVu = s.bases.reduce((a, b) => Math.max(a, b.y1), 0); s.sol0 = s.haut; s.butY = p.but || 0; if (p.vent) s.rafS = s.hv() < 0.5 ? -1 : 1;
    return s;
  }
  const tour = s => s.m.corps.filter(b => b.pose && !b.sol);
  // Plus on monte, plus les colis sont étroits (retrait) ; un plateau qui fait le pont garde sa longueur.
  const serrer = (p, o, i) => p.retrait && !(o.l > 150 || o.w > 150) ? Object.assign({}, o, { w: Math.round(o.w * Math.max(0.62, 1 - p.retrait * i)) }) : o;
  const estCroix = s => !!(s.p.final && s.croix);
  const restants = s => s.p.stock - s.servis;
  const suivant = (s, k) => estCroix(s) ? c("croix", 62, 60) : serrer(s.p, s.p.suite[(s.servis + (k || 0)) % s.p.suite.length], s.servis + (k || 0));
  // Le sommet d'une pile : le colis le plus haut au-dessus d'un appui. Rend [x visé, y].
  function sommet(s, i) {
    const x0 = s.p.piles[i], base = s.bases[s.p.piles.length > 1 && !s.fleau ? i : 0], bx = s.p.roule ? base.x : x0; let y = base.y1, x = s.fleau ? 180 + (x0 - 180) * Math.cos(base.a) : bx; if (s.fleau) y = base.y + (x0 - 180) * Math.sin(base.a) + 5;
    for (const b of s.m.corps) if (b.pose && !b.sol && b.x0 < bx + 34 && b.x1 > bx - 34 && b.y1 > y) { y = b.y1; x = b.l > 150 ? bx : b.x; } return [x, y];
  }
  // Où poser le colis en main : les piles, ou le milieu entre elles pour un plateau.
  function cibles(s, b) { b = b || s.charge; const L = s.p.piles.map((_, i) => sommet(s, i)); if (b && b.l > 150) return [[L.reduce((a, q) => a + q[0], 0) / L.length, Math.max(...L.map(q => q[1]))]]; return L; }
  // La charge suspendue : son abscisse, sa vitesse, la hauteur de son dessous.
  const chargeX = s => s.g.x + (s.p.pilote ? REG.corde * Math.sin(s.g.th) : 0);
  const chargeV = s => s.p.pilote ? s.g.vx + REG.corde * Math.cos(s.g.th) * s.g.vth : s.g.vx * s.p.palan.lat;
  const chargeY = s => s.hautVu + REG.chute - s.g.d;
  // Le jour (en hauteur) entre la charge et ce qui est dessous.
  function jour(s, x, y) {
    const b = s.charge; let r = y; const w0 = x - b.demi, w1 = x + b.demi;
    for (const q of s.m.corps) { if (q.estSol || q.x1 < w0 || q.x0 > w1) continue; for (const f of q.F) { if (f.x1 < w0 || f.x0 > w1) continue; for (let i = 0; i < f.n; i++) { const j = (i + 1) % f.n; if (f.ny[i] < 0.2) continue; const xa = Math.max(w0, Math.min(f.wx[i], f.wx[j])), xb = Math.min(w1, Math.max(f.wx[i], f.wx[j])); if (xa > xb) continue; const pe = (f.wy[j] - f.wy[i]) / (f.wx[j] - f.wx[i] || 1e-9); r = Math.min(r, y - Math.max(f.wy[i] + pe * (xa - f.wx[i]), f.wy[i] + pe * (xb - f.wx[i]))); } } }
    return r;
  }
  // Où tomberait la charge lâchée maintenant.
  function arrivee(s) { const h = Math.max(0, jour(s, chargeX(s), chargeY(s))), t = Math.sqrt(2 * h / MOT.g); return chargeX(s) + chargeV(s) * t + 0.5 * (s.vent * s.charge.expo + s.m.gx) * t * t; }
  // La charge pend au bout de son câble : elle s'incline un peu quand elle balance, et se remet droite au ras de la pile.
  const angleCharge = s => s.p.pilote ? s.g.th * 0.4 * borne((s.g.j === undefined ? 60 : s.g.j) / 40, 0, 1) : borne(-s.g.vx * 0.00016, -0.05, 0.05);
  const pretALacher = s => !s.fini && !s.mort && s.reste > 0 && !!s.charge && s.attente <= 0;
  function lacher(s, posee) {
    if (!pretALacher(s)) return false; const b = s.charge, x = chargeX(s), y = chargeY(s); s.parti = true;
    aller(b, x, y - b.bas + 0.05, angleCharge(s)); b.vx = posee ? 0 : chargeV(s); b.vy = posee ? 0 : -(s.g.vd || 0); b.lot = s.servis; b.lache = s.t; b.cibles = null; b.douce = !!posee; s.m.corps.push(b); s.vol = b; s.volT = 0; s.charge = null; s.attente = REG.attente; s.dort = 0; s.g.d = s.g.td = 0; s.evts.push({ k: "lache", b, posee }); return true;
  }
  // Le pilote : le doigt déplace la cible du palan (dx) et du treuil (dy, vers le bas), en unités du jeu.
  function guider(s, dx, dy) { if (!s.p.pilote || s.fini || !s.charge) return; s.parti = true; s.g.tx = borne(s.g.tx + dx, 22, 338); s.g.td = borne(s.g.td + dy, 0, 400); }
  // Un effondrement ne compte qu'un incident, si longtemps qu'il dure ; un colis lâché après la dernière chute en compte toujours un nouveau.
  const incident = (s, b, quoi) => { b.compte = true; s.serie = 0; if (s.t - s.incT < REG.incident && !(b.lache > s.incT)) { s.incT = s.t; return; } s.incT = s.t; s.incidents++; s.evts.push({ k: "incident", x: b.x, y: b.y, quoi, reste: s.p.vies - s.incidents }); if (s.incidents >= s.p.vies && !s.mort) s.mort = 0.001; };
  const retirer = (s, b) => { const i = s.m.corps.indexOf(b); if (i >= 0) s.m.corps.splice(i, 1); s.dort = 0; };
  function briser(s, b) { if (b.brise) return; b.brise = true; s.casses++; s.evts.push({ k: "casse", x: b.x, y: b.y, w: b.l, h: b.h, b }); incident(s, b, "casse"); }
  // Le barème (s.pts, sans arrondi). Avant la ligne, chaque pose rapporte, un peu moins à mesure qu'on approche de 1 000 ; après, chaque pose paie plein tarif. Rend ce que gagne le score affiché.
  function payer(s, v) {
    const c = s.p.coef; if (s.reussi) { s.pts += v * s.p.k1 * c; return verser(s); }
    s.pts += v * s.p.k0 * c * Math.max(0, 1 - s.pre / BAR.plafond); s.pre = s.pts / c; return verser(s);
  }
  // Le score affiché et rendu (s.vu), à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : à chaque réussite, il rejoint les neuf dixièmes de ce que vaut
  // déjà le niveau, objectif et primes compris ; la fin paie le reste. Il ne redescend jamais, même niveau manqué.
  // La part promise de l'objectif et des primes s'ouvre avec la justesse des poses (`adresse`) : empiler à cadence fixe, sans regarder, n'en touche presque rien.
  const PART = 0.9, adresse = s => s.reussi ? 1 : Math.pow(borne((s.bons || 0) / (0.6 * Math.max(6, s.st.colis)), 0, 1), 2);
  function verser(s) { const d = Math.floor(s.fini ? total(s) : PART * (s.pts + (enVue(s) - s.pts) * adresse(s))) - s.vu; if (d <= 0) return 0; s.vu += d; return d; }
  function jugerPose(s, b) {
    b.pose = true; s.st.colis++; const dx = Math.abs(b.ecart === undefined ? 99 : s.p.lieu === "froid" ? b.x - b.vise : b.ecart)   /* sur la glace, c'est là où le colis s'arrête qui compte */, axe = dx <= (s.p.fin || REG.fin), bien = dx <= REG.bien; let v = 8 + (axe ? 18.5 + 3 * (1 - dx / (s.p.fin || REG.fin)) : bien ? 12 * (1 - (dx - (s.p.fin || REG.fin)) / (REG.bien - (s.p.fin || REG.fin))) + 2 : 0), mot = axe ? "Pile dans l'axe" : bien ? "Bien posé" : "";
    if (b.fele) { v = 3; mot = "Fêlé"; } if (axe) s.st.axe++; if (bien && !b.fele) { s.bons = (s.bons || 0) + 1; s.serie++; s.st.serie = Math.max(s.st.serie, s.serie); v += 4 * Math.min(6, s.serie - 1); } else s.serie = Math.floor(s.serie / 2);   /* une pose manquée ne casse que la moitié de la série ; une chute la casse toute */
    if (s.fleau && Math.abs(s.fleau.a) < 0.022) { v += 12; mot = mot ? mot + ", équilibre" : "En équilibre"; } if (b.casse && !b.fele && b.douce) v += 6;
    v = payer(s, v); s.evts.push({ k: "pose", b, x: b.x, y: b.y1, v, axe, bien, mot, serie: s.serie });
    if (s.serie && s.serie % 3 === 0 && s.ajout < 12) { s.ajout += 3; s.reste += 3; s.evts.push({ k: "temps", v: 3 }); }
  }
  // La charge de chaque appui : où passe le poids dans sa surface de contact (0 : au milieu, 1 : au bord, prêt à basculer).
  function penchant(s) {
    const M = new Map(); for (const q of s.m.contacts) { if (q.pn <= 0) continue; const h = q.ny > 0.5 ? q.b : q.ny < -0.5 ? q.a : null; if (!h || !h.pose) continue; let e = M.get(h); if (!e) M.set(h, e = [0, 0, 1e9, -1e9]); e[0] += q.pn; e[1] += q.pn * q.x; e[2] = Math.min(e[2], q.x); e[3] = Math.max(e[3], q.x); }
    let pire = 0; for (const [, e] of M) { const d = (e[3] - e[2]) / 2; if (d < 3) continue; const r = (e[1] / e[0] - (e[2] + e[3]) / 2) / d; if (Math.abs(r) > Math.abs(pire)) pire = r; } return pire;
  }
  function choc(s, a, b, v) {
    for (const [p, q] of [[a, b], [b, a]]) {
      if (p.estSol && !q.base && q.im && !q.sol) { q.sol = true; q.dans = 0; s.evts.push({ k: "sol", b: q, x: q.x, v }); if (q.casse) briser(s, q); else if (!q.croixOk) incident(s, q, "sol"); }
      if (p === s.vol && !q.estSol && p.ecart === undefined) { let d = 1e9; for (const z of s.cib || []) if (Math.abs(p.x - z[0]) < Math.abs(d)) { d = p.x - z[0]; p.vise = z[0]; } p.ecart = d; p.impact = v; s.evts.push({ k: "impact", b: p, x: p.x, y: p.y + p.bas, v }); }
      if (p.casse && !p.brise && !q.estSol) { const f = v * (q === s.vol ? borne(0.6 + 0.4 * q.m, 0.7, 1.5) : 1); if (f > p.casse) p.aBriser = true; else if (f > p.casse * 0.68 && !p.fele) { p.fele = true; s.evts.push({ k: "fele", x: p.x, y: p.y }); } }
    }
  }
  function meteo(s) {
    const p = s.p;
    if (p.vent) { s.rafT -= PAS; if (s.rafT <= 0) { if (s.rafale) { s.rafale = 0; s.rafT = 2.6 + 2.2 * s.hv(); if (s.hv() < 0.45) s.rafS = -s.rafS; } else { s.rafale = 1; s.rafT = 2 + 0.8 * s.hv(); s.evts.push({ k: "rafale", c: s.rafS }); } } const v = s.rafS * p.vent * (s.rafale ? 1 : 0.28) * (1 + 0.12 * Math.sin(s.t * 5.1)); s.vent += (v - s.vent) * PAS * 2.2; for (const b of s.m.corps) if (b.im) b.ax = s.vent * b.expo; }
    if (p.houle) { s.houle = p.houle.a * Math.min(1, s.t / 3) * (Math.sin(PI2 * s.t / p.houle.per) + 0.3 * Math.sin(PI2 * s.t / (p.houle.per * 0.43))) / 1.15; s.m.gx = MOT.g * Math.sin(s.houle); s.m.gy = -MOT.g * Math.cos(s.houle); }
    if (p.roule) { const w = PI2 / p.roule.per, k = Math.min(1, s.t / 3), x = 180 + p.roule.a * k * Math.sin(w * s.t), b = s.bases[0]; b.vx = (x - b.x) / PAS; }
  }
  // L'instant d'arrivée et l'allure de chaque charge varient un peu : taper en cadence, même au rythme du palan, ne construit rien.
  function grue(s) {
    const g = s.g, p = s.p; if (s.attente > 0 && (!s.vol || s.volT > 0.5)) s.attente -= PAS;
    if (!s.charge && !s.mort && !s.fini && s.attente <= 0 && !s.vol && s.reste > 0 && (restants(s) > 0 || estCroix(s)) && !(estCroix(s) && s.m.corps.some(b => b.t === "croix" && !b.sol))) { s.charge = colis(suivant(s)); if (!estCroix(s)) s.servis++; s.cote = -s.cote; g.ph = s.cote * Math.PI / 2 + 0.3 - 1.15 * s.h(); g.al = 0.88 + 0.24 * s.h(); g.vx = g.vth = 0; g.th = 0; g.d = g.td = 0; g.vd = 0; if (p.pilote) g.x = g.tx = 180 + s.cote * 124; s.attente = 0; s.arrive = s.t; s.evts.push({ k: "charge" }); }
    if (p.palan) { const q = p.palan, w = Math.min(q.wmax, q.w0 + q.dw * s.st.colis) * (g.al || 1); g.ph += w * PAS; const x = 180 + (s.charge && s.charge.l > 150 ? Math.min(q.amp, 96) : q.amp) * Math.sin(g.ph); g.vx = s.charge && s.t > s.arrive ? (x - g.x) / PAS : 0; g.x = x; }
    else {
      const q = p.pilote, v = borne((g.tx - g.x) * 7, -q.v, q.v), a = borne((v - g.vx) * 9, -1500, 1500); g.vx += a * PAS; const nx = g.x + g.vx * PAS; g.vth += (-(MOT.g / REG.corde) * Math.sin(g.th - s.houle) - a * q.bal / REG.corde + (s.charge ? s.vent * s.charge.expo * 0.8 : 0) / REG.corde - 2 * g.vth) * PAS; g.th += g.vth * PAS; g.x = nx;
      if (s.charge) {
        if (s.expedie && s.hautVu - s.haut > 14) g.d = g.td = 0;   /* la tour vient de partir : le treuil attend que la vue soit redescendue, sinon la charge se poserait toute seule */
        const x = chargeX(s), av = g.d, vd = borne((g.td - g.d) * 8, -260, REG.treuil); g.d = Math.max(0, g.d + vd * PAS); let j = jour(s, x, chargeY(s)); if (j < 0) { g.d = Math.max(0, g.d + j); g.td = Math.min(g.td, g.d); j = jour(s, x, chargeY(s)); } g.j = j; g.vd = Math.max(0, (g.d - av) / PAS);
        if (j < 0.7 && g.d > 4) { g.vd *= 0.5; const v0 = g.vd; if (lacher(s, true)) s.vol.vy = -Math.min(60, v0); }
      }
    }
  }
  function unPas(s) {
    if (s.fini) return; const p = s.p; s.t += PAS; if (s.parti && !s.mort) s.reste = Math.max(0, s.reste - PAS); meteo(s); s.cib = s.vol && s.vol.ecart === undefined ? cibles(s, s.vol) : null; grue(s); if (s.vol && s.vol.ecart === undefined && !s.cib) s.cib = cibles(s, s.vol);
    if ((s.dort < MOT.repos || s.vif) && !(p.final && s.reussi)) {   // la croix posée, la tour est scellée : plus rien ne la fait tomber
      physique(s.m, (a, b, v) => choc(s, a, b, v)); }
    if (s.fleau) { const f = s.fleau; if (Math.abs(f.a) > p.fleau.max) { f.a = Math.sign(f.a) * p.fleau.max; if (f.w * f.a > 0) f.w = 0; placer(f); if (!s.buteeOn) { s.buteeOn = true; s.evts.push({ k: "butee", c: Math.sign(f.a) }); incident(s, { x: 180 + 130 * Math.sign(f.a), y: f.y }, "butee"); } } else if (Math.abs(f.a) < p.fleau.max * 0.6) s.buteeOn = false; }
    let vmax = 0; const L = s.m.corps;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i]; if (!b.im) continue; if (b.aBriser && !b.brise) briser(s, b); if (b.brise) { retirer(s, b); if (s.vol === b) s.vol = null; continue; }
      const v = Math.hypot(b.vx - (p.roule ? s.bases[0].vx : 0), b.vy); vmax = Math.max(vmax, v / MOT.calme, Math.abs(b.w) / MOT.calmeW); b.vite = v;
      if (b.sol || b.x < -120 || b.x > 480) { b.dans += PAS; if (s.vol === b) s.vol = null; if (b.dans > 1.1) { if (!b.compte) incident(s, b, "sol"); retirer(s, b); } continue; }
      if (b.pose) {
        if (v > 70 && s.t - s.chuteT > 2.5 && b.y > s.sol0 + 20) { s.chuteT = s.t; s.evts.push({ k: "chute", x: b.x, y: b.y }); }
        // Un colis resté de guingois ne bloque rien : un coup de balai le retire.
        const r = Math.abs(b.a - Math.round(b.a / (Math.PI / 2)) * Math.PI / 2 - s.houle); b.incline = r > 0.3 && v < 25 ? b.incline + PAS : 0; if (b.incline > 1.4) { s.balais++; s.evts.push({ k: "balai", x: b.x, y: b.y, b }); retirer(s, b); }
      }
    }
    s.dort = vmax < 1 && !(s.vol && s.vol.ecart === undefined) ? s.dort + PAS : 0; if (s.dort >= MOT.repos && !s.vif) for (const b of L) if (b.im) b.vx = b.vy = b.w = 0;
    // Le colis lâché est jugé quand il s'est posé.
    if (s.vol) { const b = s.vol; s.volT += PAS; if (b.ecart !== undefined && (s.volT > REG.juge && b.vite < 60 || b.vite < 14 && Math.abs(b.w) < 0.25 && s.volT > 0.25)) { if (b.y > s.sol0 - 6) { s.vol = null; if (b.t === "croix") { b.croixPosee = true; } jugerPose(s, b); } else if (s.volT > 3) s.vol = null; } else if (s.volT > 3) { if (b.ecart !== undefined) b.pose = true; s.vol = null; } }   // emporté par une chute : ni point, ni attente
    // La hauteur : le plus haut colis posé et tranquille.
    let h = s.sol0, nb = 0, croix = false; for (const b of L) if (b.pose && !b.sol && b.vite < 30) { nb++; if (b.y1 > h) h = b.y1; if (b.t === "croix" && b.y - 10 > s.butY - 40) croix = true; } s.haut = h; s.st.hauteur = Math.max(s.st.hauteur, Math.round(h - s.sol0)); s.nb = nb; s.croixPosee = croix; let hv = s.sol0; for (const b of L) if (b.im && !b.sol && (b.pose || b.ecart !== undefined) && b.y1 > hv) hv = b.y1; s.hautVu += (hv - s.hautVu) * PAS * (hv > s.hautVu ? 9 : 2.5); if (hv > s.hautVu + 30) s.hautVu = hv - 30;
    s.penche = mel(s.penche, penchant(s), 0.08);
    const base = p.nb ? nb / p.nb : (h - s.sol0) / (p.but - s.sol0); let ok = base >= 1; if (p.final && !s.expedie) { s.avance = Math.min(1, base) * 0.5; if (ok && !s.mort) { if (!s.tenue) s.evts.push({ k: "tient" }); s.tenue += PAS; if (s.tenue >= REG.tenue) { s.relais = true; s.tenue = 0; } } else s.tenue = 0; ok = false; } else if (p.final) { if (ok && !s.croix) { s.croix = 1; s.evts.push({ k: "ligne" }); if (s.charge && s.charge.t !== "croix" && !s.g.d) { s.charge = null; s.servis--; s.attente = 0.3; } } s.avance = 0.5 + Math.min(1, base) * 0.35 + (croix ? 0.15 : 0); ok = croix; } else s.avance = Math.min(1, base);
    s.avMax = Math.max(s.avMax, s.avance); if (ok && !s.mort) { if (!s.tenue && !s.reussi) s.evts.push({ k: "tient" }); s.tenue += PAS; } else if (!p.final || s.expedie) s.tenue = 0;
    if (s.tenue >= REG.tenue && !s.reussi) { s.reussi = true; s.pts += prime(s); s.evts.push({ k: "but", y: h, v: verser(s) }); s.relais = p.relais && restants(s) > 1; if (p.final) s.finT = 0.001; }
    else if (!p.final && s.expedie && s.tenue >= REG.tenue && restants(s) > 1) { s.relais = true; s.tenue = 0; }   // la ligne tenue de nouveau : la tour suivante part à son tour
    if (s.relais && !s.vol && !s.mort) {                                               // la tour part, une autre commence
      s.relais = false; const T = L.filter(b => b.im && b.pose && !b.sol); s.m.corps = L.filter(b => !T.includes(b)); s.m.table = new Map(); s.m.contacts = []; s.m.paires = new Map(); s.haut = s.sol0; s.penche = 0; s.expedie = T.length; s.incT = -9; s.g.d = s.g.td = 0;
      if (s.fleau) { s.fleau.w = 0; } s.evts.push({ k: "relais", T, reste: restants(s) + (s.charge ? 1 : 0) });
    }
    if (s.mort) { s.mort += PAS; if (s.mort > 1.5) clore(s); return; }
    const enCours = s.vol || s.t - s.incT < 0.9 || (s.tenue > 0 && !s.reussi), vide = !s.charge && !s.vol && restants(s) <= 0 && !estCroix(s) && s.attente <= 0;
    if (s.finT) { s.finT += PAS; if (s.finT > 1) clore(s); } else if ((s.reste <= 0 || vide) && !enCours) { s.finT = 0.4; s.epuise = vide && s.reste > 0; }
  }
  const BOUT = [1, 0.9, 0.97, 1, 0.975, 1, 0.915, 0.965, 0.92]; // passé la troisième étoile (2 000), la part des points qui compte encore, par niveau : la quatrième se mérite
  const haute = (n, y) => y > 2000 ? 2000 + (y - 2000) * (BOUT[n] || 1) : y;
  // Les primes de fin, l'une après l'autre : au-delà de 2 000, chacune ne verse plus que sa part `BOUT`. 
  const doser = (s, L) => { const c = s.p.coef; let t = s.pts; return L.map(([mot, g]) => { const libre = Math.max(0, 2000 * c - t), v = g > libre ? libre + (g - libre) * (BOUT[2 * s.p.coef - 2] || 1) : g; t += v; return [mot, v]; }).filter(q => q[1] > 0); };
  const prime = s => Math.max((BAR.prime + (s.p.bon || 0)) * s.p.coef, 1000 * s.p.coef - s.pts);
  function primes(s) {
    const p = s.p, h = v => v * p.coef, u = s.mort ? 0 : s.reste / p.tr, x = BAR.temps;
    return [p.final ? [pl(s.st.axe, "colis", "colis") + " dans l'axe", h(BAR.apres * Math.min(1, s.st.axe / (s.st.colis * 0.94)))] : ["", 0], ["Temps gardé, " + Math.floor(s.reste) + " s", h(u > 1 ? x + 120 * Math.min(1, u - 1) : x * u)], [s.incidents ? pl(s.incidents, "incident", "incidents") : "Aucun incident", h(BAR.propre[Math.min(s.incidents, 4)])]].filter(q => q[1] > 0);
  }
  function clore(s) { if (s.fini) return; s.fini = true; if (!s.reussi) return; if (!s.incidents) s.st.sansfaute = 1; s.primes = doser(s, primes(s)); solder(s); }
  // Ce que la fin paie vraiment : chaque prime garde sa part de ce qui restait à verser. Le score d'avant les primes, leurs lignes et le score rendu font une seule somme.
  function solder(s) { const L = s.primes, tot = L.reduce((a, q) => a + q[1], 0), du = verser(s); let r = du; L.forEach(q => { q[1] = Math.min(r, Math.floor(du * q[1] / Math.max(tot, du, 1))); r -= q[1]; }); if (r > L.length || !L.length) L.unshift(["Objectif tenu", r]); else L[0][1] += r; s.primes = L.filter(q => q[1] > 0); }   // jamais plus que sa prime : le surplus revient à l'objectif
  const avantPrimes = s => s.vu - (s.primes || []).reduce((a, q) => a + q[1], 0);
  // Ce que montrent les étoiles pendant la partie : les points acquis, plus la part déjà gagnée des primes attendues au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, les points acquis.
  function enVue(s) {
    if (s.fini) return score(s); const p = s.p, x = s.reussi ? 1 - 0.25 * restants(s) / p.stock : 0.75 * s.avMax;                 // le reste vient avec les derniers colis
    return Math.min(3000 * p.coef, p.coef * haute(2 * p.coef - 2, 1 / p.coef * (s.pts + x * primes({ p, st: s.st, mort: s.mort, incidents: s.incidents, reste: Math.max(0, s.reste - (1 - x) * (p.T - 0.6 * p.tr)) }).reduce((a, q) => a + q[1], s.reussi ? 0 : prime(s)))));
  }
  function pas(s, dt) { s.acc += Math.min(dt, 0.4); let k = 0; while (s.acc >= PAS && !s.fini && k++ < 60) { s.acc -= PAS; unPas(s); } }
  const total = s => Math.min(3000 * s.p.coef, s.pts + (s.primes || []).reduce((a, q) => a + q[1], 0)), score = s => s.vu;
  const part = s => borne((score(s) / s.p.coef - 1000) / 1500, 0, 1);                 // de l'objectif tout juste tenu au sans-faute
  const TIRAGES = [0, 3, 0, 0, 2, 2, 1, 0, 0, 4];
  const tirage = n => PharmacoSocle.graineNiveau ? PharmacoSocle.graineNiveau("tour", n, TIRAGES[n]) : 1 + n;   // même vent, mêmes départs de palan pour tous, à chaque essai
  const coeur = { TIRAGES, tirage, BAR, NIV, SUITE, TYPES, REG, MOT, PAS, plan, creer, unPas, pas, lacher, guider, pretALacher, arrivee, cibles, sommet, chargeX, chargeV, chargeY, jour, score, avantPrimes, enVue, penchant, colis, tour, solide, rect, aller, physique, restants, suivant, part, angleCharge, estCroix };

  /* ================= Le dessin : outils ================= */
  const NAV = typeof document !== "undefined", ICI = NAV && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const LOGO = NAV ? new Image() : { complete: false }; if (NAV) LOGO.src = ICI + "../../img/menu-pharmacogames.webp";
  const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  const HAUT = 54, SOL = 556, FUITE = [262, 214], PROF = 0.13, POLICE = "'Bricolage Grotesque','Trebuchet MS',sans-serif";
  const toile = (w, h) => { const q = document.createElement("canvas"); q.width = Math.max(1, Math.round(w)); q.height = Math.max(1, Math.round(h)); return q; };
  const hexa = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const teinte = (c, k) => { const q = hexa(c).map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))); return "rgb(" + q + ")"; };
  const voile = (c, a) => "rgba(" + hexa(c) + "," + a + ")";
  const deg = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(i / (L.length - 1), c)); return q; };
  const pave = (g, c, x, y, w, h, r) => { g.fillStyle = c; if (r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
  const poly = (g, c, ...q) => { g.fillStyle = c; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.fill(); };
  const rond = (g, c, x, y, rx, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, 0, 0, 6.3); g.fill(); };
  const lueur = (g, x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, voile(c, a)); q.addColorStop(0.35, voile(c, a * 0.42)); q.addColorStop(1, voile(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const ligne = (g, c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); };
  const cone = (g, x, y, w0, w1, h, c, a) => { g.fillStyle = deg(g, 0, y, 0, y + h, [voile(c, a), voile(c, a * 0.35), voile(c, 0)]); g.beginPath(); g.moveTo(x - w0, y); g.lineTo(x + w0, y); g.lineTo(x + w1, y + h); g.lineTo(x - w1, y + h); g.closePath(); g.fill(); };

  /* ----- les lieux ----- */
  // Deux plans peints une fois, qui défilent moins vite que la tour quand la caméra monte : loin (0,5) et pres (0,85). y = 0 au sol, négatif vers le haut.
  // cote : d'où vient la lumière (-1 gauche, 1 droite) ; lum : sa couleur ; ombre : couleur et force ; sol : dalles ; etages : [hauteur de caméra, nom].
  const LOIN = 0.5, PRES = 0.85, CAM_MAX = 800;
  const caissettes = (g, h, x, y, w, tons, k) => { let u = x + 2; while (u < x + w - 10) { const l = 12 + h() * 16, e = (k || 34) * (0.45 + 0.5 * h()); if (u + l > x + w) break; if (h() < 0.86) { const c = tons[Math.floor(h() * tons.length)]; pave(g, c, u, y - e, l, e); pave(g, "rgba(255,255,255,.18)", u, y - e, l, 2.5); pave(g, "rgba(10,4,40,.22)", u + l - 3, y - e, 3, e); if (h() < 0.6) pave(g, "rgba(255,255,255,.55)", u + 3, y - e * 0.62, l * 0.45, e * 0.28); } u += l + 1.5; } };
  const rayonnage = (g, h, x, w, y0, y1, pas, tons, acier) => { for (let y = y0; y > y1; y -= pas) { caissettes(g, h, x, y, w, tons, pas * 0.86); pave(g, acier, x - 2, y, w + 4, 5); pave(g, "rgba(10,4,40,.35)", x, y + 5, w, 7); } for (const u of [x - 4, x + w]) { pave(g, acier, u, y1, 5, y0 - y1 + 10); pave(g, "rgba(255,255,255,.2)", u, y1, 1.5, y0 - y1 + 10); } };
  const ciel = (g, y0, L) => { g.fillStyle = deg(g, 0, y0, 0, 60, L); g.fillRect(0, y0, W, 70 - y0); };
  const etoiles = (g, h, n, y0, y1) => { for (let i = 0; i < n; i++) { const r = 0.4 + h() * 1.1; g.globalAlpha = 0.35 + 0.65 * h(); rond(g, "#FFFFFF", h() * W, y0 + h() * (y1 - y0), r); } g.globalAlpha = 1; };
  const nuage = (g, x, y, k, c, o) => { for (const [a, b, r] of [[-34, 4, 15], [-14, -6, 21], [12, -4, 24], [36, 5, 15]]) rond(g, o, x + a * k, y + b * k + 4 * k, r * k * 1.25, r * k * 0.8); for (const [a, b, r] of [[-34, 4, 15], [-14, -6, 21], [12, -4, 24], [36, 5, 15]]) rond(g, c, x + a * k - 2, y + b * k - 1, r * k * 1.15, r * k * 0.68); };
  const immeuble = (g, h, x, w, e, c, vitre, part) => { pave(g, c, x, -e, w, e + 60); pave(g, "rgba(255,255,255,.07)", x, -e, 3, e); pave(g, "rgba(0,0,0,.18)", x + w - 7, -e, 7, e); for (let y = -e + 9; y < 30; y += 13) for (let u = x + 6; u < x + w - 10; u += 11) if (h() < part) { g.globalAlpha = 0.5 + 0.5 * h(); pave(g, vitre, u, y, 5.5, 7); } g.globalAlpha = 1; };
  const poutre = (g, y, c, o) => { pave(g, c, -4, y, W + 8, 7); pave(g, c, -4, y + 34, W + 8, 7); pave(g, o, -4, y + 7, W + 8, 2.5); for (let x = -10; x < W + 20; x += 40) { ligne(g, c, 4.5, x, y + 37, x + 20, y + 4, x + 40, y + 37); } };
  const lampe = (g, x, y, l, c, corps) => { ligne(g, "rgba(20,8,60,.8)", 2, x, y - l, x, y); poly(g, corps || "#2F2358", x - 6, y - 4, x + 6, y - 4, x + 21, y + 11, x - 21, y + 11); poly(g, "rgba(255,255,255,.22)", x - 6, y - 4, x - 2, y - 4, x - 12, y + 11, x - 21, y + 11); rond(g, c, x, y + 11, 15, 4); };
  const fenetre = (g, x, y, w, h, cadre, L) => { pave(g, cadre, x - 5, y - 5, w + 10, h + 10, 4); g.fillStyle = deg(g, 0, y, 0, y + h, L); g.fillRect(x, y, w, h); pave(g, cadre, x + w / 2 - 2, y, 4, h); pave(g, cadre, x, y + h * 0.48, w, 4); poly(g, "rgba(255,255,255,.16)", x + 4, y + h - 4, x + w * 0.42, y + 3, x + w * 0.6, y + 3, x + 18, y + h - 4); };
  const tuyau = (g, x, y0, y1, r, c) => { g.fillStyle = deg(g, x - r, 0, x + r, 0, [teinte(c, -0.45), teinte(c, 0.3), c, teinte(c, -0.55)]); g.fillRect(x - r, y1, 2 * r, y0 - y1); for (let y = y0 - 60; y > y1; y -= 120) { pave(g, teinte(c, -0.3), x - r - 2, y, 2 * r + 4, 8, 2); pave(g, "rgba(255,255,255,.25)", x - r - 2, y, 2 * r + 4, 2); } };

  const LIEUX = {
    reserve: {
      cote: -1, lum: "#FFD48A", force: 0.34, ombre: ["#1B0A3C", 0.34], sol: ["#6D4A3B", "#A8764F", "#2A1530"], vig: "14,4,40", etages: [[0, "La réserve"], [115, "La mezzanine"], [260, "La charpente"], [385, "La verrière"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, [[0, "#5A3F66"], [0.35, "#43305F"], [0.6, "#2C2050"], [0.8, "#1A1740"], [0, "#0D1636"]]); g.fillRect(0, y1, W, 70 - y1);
        rayonnage(g, h, 14, 96, -18, -330, 58, ["#C58A52", "#E0B070", "#A86B44", "#8E7BC0", "#D8CBE8", "#C96F4A"], "#6C5A9C"); rayonnage(g, h, 132, 96, -18, -330, 58, ["#D09A5E", "#B57A48", "#E7C48C", "#9A86C8", "#7FA7C8"], "#6C5A9C"); rayonnage(g, h, 250, 96, -18, -330, 58, ["#C58A52", "#E0B070", "#A86B44", "#8E7BC0", "#D8CBE8"], "#6C5A9C");
        pave(g, "#3A2A66", 0, -372, W, 20); pave(g, "#8A74C4", 0, -374, W, 4); for (let x = 8; x < W; x += 24) pave(g, "#6C5A9C", x, -412, 3, 40); pave(g, "#9A86D0", 0, -414, W, 4);
        rayonnage(g, h, 30, 130, -376, -520, 48, ["#7A5B8E", "#A3795A", "#8E7BC0"], "#4C3D7C"); rayonnage(g, h, 206, 130, -376, -520, 48, ["#7A5B8E", "#A3795A", "#C99A62"], "#4C3D7C");
        g.fillStyle = deg(g, 0, -600, 0, y1, ["#22306C", "#0B1238"]); g.fillRect(16, y1, W - 32, -600 - y1); etoiles(g, h, 60, y1, -610); rond(g, "#FFF6D8", 268, -790, 19); lueur(g, 268, -790, 90, "#CFE0FF", 0.5); for (let x = 16; x <= W; x += 66) pave(g, "#2A2358", x, y1, 6, -600 - y1); for (let y = -640; y > y1; y -= 76) pave(g, "#2A2358", 0, y, W, 5);
      },
      pres(g, h, y1) { for (const x of [2, W - 20]) { g.fillStyle = deg(g, x, 0, x + 18, 0, ["#7C68B4", "#54428C", "#2C1F58"]); g.fillRect(x, y1, 18, -y1); for (let y = -20; y > y1; y -= 26) rond(g, "rgba(20,6,50,.5)", x + 9, y, 2.4); } poutre(g, -560, "#6E5CA8", "rgba(14,4,40,.5)"); poutre(g, -860, "#5A4A96", "rgba(14,4,40,.5)"); lampe(g, 64, -396, 170, "#FFF3C8"); lampe(g, 304, -396, 170, "#FFF3C8"); lampe(g, 184, -700, 110, "#FFF3C8"); },
      lumieres: [[64, -384, "#FFCF7A", 1], [304, -384, "#FFCF7A", 1], [184, -688, "#FFCF7A", 1]], poussiere: "#FFE2A8",
    },
    quai: {
      cote: 1, lum: "#FFB27A", force: 0.5, ombre: ["#3A1440", 0.32], sol: ["#8D6A78", "#C79A8C", "#4B2B50"], vig: "40,10,50", etages: [[0, "Le quai"], [155, "L'auvent"], [280, "Au-dessus des toits"], [410, "Le ciel de l'aube"]],
      loin(g, h, y1) {
        ciel(g, y1, [[0, "#3B4E9C"], [0.3, "#7A78C4"], [0.52, "#D58DB4"], [0.74, "#FFA98A"], [0.9, "#FFD79A"], [0, "#FFE9BE"]]); lueur(g, 262, -120, 270, "#FFF0B8", 0.95); rond(g, "#FFF8DC", 262, -118, 30);
        for (const [x, y, k] of [[70, -330, 1.1], [290, -400, 0.8], [150, -560, 1.2], [320, -650, 1], [50, -760, 1.1]]) nuage(g, x, y, k, "#FFE4D8", "#C786B4");
        for (let i = 0; i < 9; i++) immeuble(g, h, i * 44 - 14, 40, 46 + h() * 78, "#A9739C", "#FFE7A8", 0.3); for (let i = 0; i < 7; i++) immeuble(g, h, i * 58 - 20, 54, 26 + h() * 46, "#7B4E86", "#FFD98A", 0.35);
        pave(g, "#5E3B6E", 0, -16, W, 80); for (let i = 0; i < 10; i++) { const x = i * 40 + 6; pave(g, "#4A2C5C", x, -44, 4, 30); rond(g, "#6B3F70", x + 2, -50, 15, 17); }
      },
      pres(g, h, y1) {
        g.fillStyle = deg(g, 0, 0, 92, 0, ["#4A2A5E", "#6E4280", "#8C5688"]); g.fillRect(-2, -250, 86, 262); for (let y = -240; y < 0; y += 22) pave(g, "rgba(30,8,50,.26)", 0, y, 84, 3); pave(g, "#F0C060", 80, -250, 4, 262); pave(g, "#2E1744", 14, -176, 52, 150, 3); for (let y = -170; y < -30; y += 12) pave(g, "#4C2E62", 16, y, 48, 8); texte(g, "QUAI 2", 40, -200, 15, "#FFE0A0");
        // Le camion, arrière ouvert vers le soleil.
        pave(g, "#3B2358", 300, -132, 70, 122, 4); pave(g, "#F3E3EE", 296, -152, 70, 132, 5); g.fillStyle = deg(g, 296, 0, 330, 0, ["rgba(255,190,120,.7)", "rgba(255,190,120,0)"]); g.fillRect(296, -152, 34, 132); pave(g, O, 296, -92, 70, 12); rond(g, "#2A1440", 330, -8, 17); rond(g, "#8C7AA0", 330, -8, 7);
        poly(g, "#5B3470", -4, -300, W + 4, -268, W + 4, -252, -4, -282); poly(g, "#E58B5C", -4, -304, W + 4, -272, W + 4, -267, -4, -299); for (let x = 10; x < W; x += 46) ligne(g, "#7B4A88", 4, x, -296 + x * 0.09, x + 24, -262 + x * 0.09);
        for (const [x, y, k] of [[20, -520, 1.5], [330, -600, 1.6], [40, -760, 1.8], [320, -900, 1.7]]) nuage(g, x, y, k, "rgba(255,240,232,.92)", "rgba(214,140,180,.75)"); g.strokeStyle = "#5B2F66"; g.lineWidth = 2; for (const [x, y] of [[120, -440], [142, -452], [98, -456]]) { g.beginPath(); g.moveTo(x - 9, y - 4); g.quadraticCurveTo(x - 3, y - 7, x, y); g.quadraticCurveTo(x + 3, y - 7, x + 9, y - 4); g.stroke(); }
      },
      rayons: [262, -118, "#FFE2A0"], poussiere: "#FFE9C8",
    },
    pesee: {
      cote: -1, lum: "#D8FFF0", force: 0.3, ombre: ["#02201F", 0.36], sol: ["#1F5A58", "#2F7C74", "#0A2B31"], vig: "0,22,28", etages: [[0, "La salle de pesée"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, ["#2C7A72", "#1B5C5C", "#0F3E46", "#082A34"]); g.fillRect(0, y1, W, 70 - y1); for (let x = 0; x < W; x += 45) { pave(g, "rgba(255,255,255,.05)", x, y1, 2, 70 - y1); pave(g, "rgba(0,20,24,.25)", x + 43, y1, 2, 70 - y1); } for (let y = -60; y > y1; y -= 90) { pave(g, "rgba(0,20,24,.3)", 0, y, W, 2); pave(g, "rgba(255,255,255,.06)", 0, y + 2, W, 2); }
        for (const x of [26, 232]) { pave(g, "#0C3A40", x - 6, -330, 114, 212, 6); g.fillStyle = deg(g, x, -324, x + 102, -124, ["#BFEFE0", "#6CB8B0", "#2F7C80"]); g.fillRect(x, -324, 102, 200); for (let y = -178; y > -330; y -= 48) { pave(g, "#0C3A40", x, y, 102, 5); for (let u = x + 7; u < x + 92; u += 18) { const c = ["#E9B44C", "#D8743C", "#F3EFE0", "#7C5CC4", "#4FA88C"][Math.floor(h() * 5)], e = 20 + h() * 14; pave(g, c, u, y - e, 13, e, 3); pave(g, "rgba(255,255,255,.45)", u + 2, y - e + 2, 2.5, e - 5); pave(g, "#1C3E44", u + 3, y - e - 5, 7, 6, 1); } } poly(g, "rgba(255,255,255,.2)", x + 6, -128, x + 50, -322, x + 70, -322, x + 26, -128); }
        pave(g, "#D8E8DE", 0, -96, W, 12); pave(g, "#8FB4A8", 0, -84, W, 6); g.fillStyle = deg(g, 0, -78, 0, 10, ["#194A4C", "#0E3338"]); g.fillRect(0, -78, W, 90); for (let x = 10; x < W; x += 70) { pave(g, "rgba(255,255,255,.07)", x, -70, 60, 58, 3); pave(g, "#C9A24A", x + 24, -46, 12, 4, 2); }
        for (const x of [52, 292]) { pave(g, "#E9F4EE", x - 20, -106, 40, 11, 3); pave(g, "#17383E", x - 8, -103, 16, 5, 1); pave(g, "rgba(210,255,240,.28)", x - 17, -140, 34, 34, 3); g.strokeStyle = "rgba(235,255,250,.7)"; g.lineWidth = 1.5; g.strokeRect(x - 17, -140, 34, 34); rond(g, "#D9B24C", x, -110, 9, 2.5); }
      },
      pres(g, h, y1) { for (const x of [180]) { ligne(g, "#0A2A30", 3, x, -640, x, -470); poly(g, "#C9A24A", x - 12, -474, x + 12, -474, x + 46, -446, x - 46, -446); poly(g, "#F2DC94", x - 12, -474, x - 5, -474, x - 24, -446, x - 46, -446); rond(g, "#FBFFF0", x, -446, 38, 7); } for (const x of [-6, W - 14]) { g.fillStyle = deg(g, x, 0, x + 20, 0, ["#2E8078", "#1A5654", "#0B3438"]); g.fillRect(x, y1, 20, -y1); } },
      lumieres: [[180, -440, "#E6FFE8", 1.5]], poussiere: "#D8FFF0",
    },
    verre: {
      cote: 1, lum: "#FFC0F0", force: 0.4, ombre: ["#1A0638", 0.36], sol: ["#4A2A78", "#7A4AA8", "#1C0A40"], vig: "20,2,50", etages: [[0, "La verrerie"], [145, "La galerie"], [275, "Le vitrail"], [420, "Le dôme de verre"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, ["#4B2478", "#341A66", "#241050", "#180838"]); g.fillRect(0, y1, W, 70 - y1); const T = ["#48D0C0", "#F2A03C", "#E8588C", "#6CA8FF", "#B57CFF", "#8CDC6C"];
        for (const [y0, y2] of [[-24, -300], [-344, -470]]) { g.fillStyle = deg(g, 0, y2, 0, y0, ["#F6D8FF", "#C48CF0", "#8A54D0"]); g.fillRect(14, y2 - 6, W - 28, y0 - y2 + 10); for (let y = y0; y > y2; y -= 66) { for (let x = 24; x < W - 34; x += 26) { const c = T[Math.floor(h() * 6)], e = 30 + h() * 22, w = 14 + h() * 7, k = h(); g.globalAlpha = 0.86; g.fillStyle = deg(g, x, 0, x + w, 0, [teinte(c, -0.25), teinte(c, 0.45), c, teinte(c, -0.35)]); g.beginPath(); if (k < 0.4) { g.roundRect(x, y - e * 0.7, w, e * 0.7, 4); g.rect(x + w * 0.3, y - e, w * 0.4, e * 0.34); } else if (k < 0.7) { g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.62, y - e * 0.6); g.lineTo(x + w * 0.62, y - e); g.lineTo(x + w * 0.38, y - e); g.lineTo(x + w * 0.38, y - e * 0.6); g.closePath(); } else { g.arc(x + w / 2, y - w * 0.55, w * 0.58, 0, 6.3); g.rect(x + w * 0.36, y - e, w * 0.28, e - w); } g.fill(); g.globalAlpha = 0.55; pave(g, "#FFFFFF", x + 2.5, y - e * 0.6, 2, e * 0.4); g.globalAlpha = 1; } pave(g, "#2A1254", 10, y, W - 20, 6); pave(g, "#A77CE0", 10, y, W - 20, 1.5); } }
        for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const c = T[(i * 2 + j * 3) % 6], x = 30 + i * 50, y = -560 - j * 50; poly(g, voile(c, 0.85), x, y, x + 46, y, x + 46, y - 46, x, y - 46); poly(g, "rgba(255,255,255,.28)", x, y, x + 23, y - 23, x, y - 46); poly(g, "rgba(20,4,50,.25)", x + 46, y, x + 23, y - 23, x + 46, y - 46); }
      },
      pres(g, h, y1) { for (const x of [0, W - 16]) { g.fillStyle = deg(g, x, 0, x + 16, 0, ["#8A5CCC", "#54309C", "#2A1254"]); g.fillRect(x, y1, 16, -y1); } for (const y of [-330, -620, -900]) { pave(g, "#3A1C70", -4, y, W + 8, 14); pave(g, "#B98CF0", -4, y, W + 8, 3); } for (const [x, y, c] of [[40, -262, "#48D0C0"], [322, -250, "#F2A03C"], [322, -540, "#E8588C"], [42, -560, "#6CA8FF"], [180, -840, "#B57CFF"]]) { ligne(g, "#1A0838", 2, x, y - 70, x, y - 18); rond(g, voile(c, 0.9), x, y, 17); rond(g, teinte(c, 0.6), x - 4, y - 4, 8); pave(g, "#D8B04C", x - 5, y - 23, 10, 7, 2); } },
      lumieres: [[40, -262, "#48D0C0", 0.7], [322, -250, "#F2A03C", 0.7], [322, -540, "#E8588C", 0.7], [42, -560, "#6CA8FF", 0.7], [180, -840, "#B57CFF", 0.8]], poussiere: "#F4D0FF", taches: 1,
    },
    toit: {
      cote: -1, lum: "#FF9A54", force: 0.55, ombre: ["#2A0E3C", 0.36], sol: ["#6E4660", "#9C6470", "#33183F"], vig: "40,6,40", dehors: 1, etages: [[0, "Le toit"], [140, "Au-dessus de la ville"], [290, "Dans les nuages"], [430, "Premières étoiles"]],
      loin(g, h, y1) {
        ciel(g, y1, [[0, "#140C3C"], [0.22, "#33205E"], [0.45, "#7C3470"], [0.66, "#D8564E"], [0.84, "#FF9A48"], [0, "#FFD27A"]]); etoiles(g, h, 60, y1, -480); lueur(g, 74, -96, 260, "#FFE08A", 0.95); rond(g, "#FFF4C4", 74, -92, 36);
        for (let i = 0; i < 6; i++) { const y = -150 - i * 62; g.globalAlpha = 0.5; rond(g, i % 2 ? "#FF8A5C" : "#C2487C", 40 + h() * 280, y, 90 + h() * 60, 5 + h() * 5); rond(g, "#FFC27A", 60 + h() * 260, y + 7, 60 + h() * 50, 3); } g.globalAlpha = 1;
        for (let i = 0; i < 10; i++) immeuble(g, h, i * 40 - 16, 37, 30 + h() * 74, "#7A3458", "#FFD070", 0.32); for (let i = 0; i < 8; i++) immeuble(g, h, i * 52 - 20, 48, 12 + h() * 44, "#4A1E48", "#FFC25C", 0.4);
      },
      pres(g, h, y1) {
        pave(g, "#3C1C44", -4, -34, W + 8, 40); pave(g, "#E07A50", -4, -37, W + 8, 4); for (let x = 6; x < W; x += 30) pave(g, "#5A2C56", x, -66, 3.5, 32); pave(g, "#8A4460", -4, -68, W + 8, 4); pave(g, "#8A4460", -4, -52, W + 8, 3);
        g.fillStyle = deg(g, 292, 0, 362, 0, ["#C8705C", "#6E3A5C", "#3C1C44"]); g.fillRect(288, -108, 76, 100); for (let y = -98; y < -20; y += 10) pave(g, "rgba(30,8,40,.4)", 296, y, 60, 4); rond(g, "#33163C", 322, -112, 26, 7);
        for (const [x, y, k] of [[30, -520, 1.7], [330, -590, 1.8], [190, -650, 1.4], [40, -760, 1.9], [330, -860, 1.6]]) nuage(g, x, y, k, "rgba(255,190,150,.9)", "rgba(140,50,110,.75)");
      },
      rayons: [74, -92, "#FFC46A"], neige: 1,
    },
    labo: {
      cote: -1, lum: "#EAF6FF", force: 0.34, ombre: ["#12305C", 0.26], sol: ["#9CB8D8", "#D6E6F4", "#5C7CA8"], vig: "16,40,90", etages: [[0, "Le préparatoire"], [140, "Le plafond filtrant"], [260, "Le plenum"], [385, "La gaine technique"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, [[0, "#C6DCF0"], [0.4, "#E4F0FA"], [0.52, "#A9C4E0"], [0.75, "#5F7CAC"], [0, "#2C3F74"]]); g.fillRect(0, y1, W, 70 - y1); for (let x = 0; x < W; x += 60) pave(g, "rgba(70,110,170,.16)", x, y1, 2, 70 - y1);
        fenetre(g, 22, -286, 84, 120, "#8FB0D4", ["#8CC4F0", "#CDE8FA", "#F4FBFF"]); fenetre(g, 254, -286, 84, 120, "#8FB0D4", ["#8CC4F0", "#CDE8FA", "#F4FBFF"]);
        pave(g, "#F7FBFF", 124, -300, 112, 208, 8); pave(g, "#8FB0D4", 124, -300, 112, 12, 5); g.fillStyle = deg(g, 0, -280, 0, -150, ["#A8E4F4", "#5FB4DC"]); g.beginPath(); g.roundRect(134, -280, 92, 104, 5); g.fill(); poly(g, "rgba(255,255,255,.4)", 140, -180, 176, -278, 194, -278, 158, -180); for (const x of [158, 202]) { rond(g, "#4E7CB0", x, -196, 12); rond(g, "#23406E", x, -196, 8); } pave(g, "#C2D8EC", 134, -166, 92, 62, 4); for (let i = 0; i < 4; i++) rond(g, [G, Y, O, V][i], 148 + i * 20, -134, 5);
        pave(g, "#FFFFFF", 0, -84, W, 9); pave(g, "#8FB0D4", 0, -75, W, 5); g.fillStyle = deg(g, 0, -70, 0, 20, ["#DCEAF6", "#A4C0DC"]); g.fillRect(0, -70, W, 90); for (let x = 6; x < W; x += 60) { g.strokeStyle = "rgba(70,110,170,.3)"; g.lineWidth = 1.5; g.strokeRect(x, -64, 52, 58); pave(g, "#6C94C4", x + 18, -54, 16, 4, 2); } for (const [x, c] of [[24, G], [44, O], [64, V], [175, "#5FB4DC"], [312, Y], [332, ROSE]]) { pave(g, c, x, -108, 13, 24, 3); pave(g, "#FFFFFF", x + 2, -100, 9, 8); pave(g, "#4E6C98", x + 3, -114, 7, 7, 1); }
        for (let y = -388; y > -470; y -= 40) for (let x = 12; x < W; x += 58) { pave(g, "#FFFFFF", x, y, 50, 32, 2); g.strokeStyle = "#8CACD0"; g.lineWidth = 1; for (let u = x + 5; u < x + 50; u += 5) { g.beginPath(); g.moveTo(u, y + 2); g.lineTo(u, y + 30); g.stroke(); } }
      },
      pres(g, h, y1) { pave(g, "#EAF4FC", -4, -352, W + 8, 20); pave(g, "#7C9CC8", -4, -332, W + 8, 5); for (const x of [40, 220]) { pave(g, "#FFFFFF", x, -334, 100, 9, 4); } for (const [x, r, c] of [[14, 11, "#6C94C4"], [38, 6, O], [346, 12, "#8FA8D0"], [322, 6, G]]) tuyau(g, x, -352, y1, r, c); for (const y of [-600, -860]) { g.fillStyle = deg(g, 0, y - 46, 0, y, ["#DCE8F4", "#9CB4D4", "#54709C"]); g.beginPath(); g.roundRect(-10, y - 46, W + 20, 46, 6); g.fill(); for (let x = 20; x < W; x += 50) pave(g, "rgba(40,70,120,.35)", x, y - 46, 3, 46); } pave(g, "#A8C4E0", 0, -352, 8, 352); pave(g, "#A8C4E0", W - 8, -352, 8, 352); },
      lumieres: [[90, -326, "#FFFFFF", 1.1], [270, -326, "#FFFFFF", 1.1]], poussiere: "#FFFFFF",
    },
    froid: {
      cote: 1, lum: "#BFF4FF", force: 0.42, ombre: ["#06305C", 0.32], sol: ["#5CA0CC", "#B4E4F6", "#1C5488"], vig: "2,30,80", etages: [[0, "La chambre froide"], [140, "Les évaporateurs"], [270, "La grotte bleue"], [410, "L'aurore"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, [[0, "#8CCCE8"], [0.3, "#4C9CCC"], [0.55, "#1F5E9C"], [0.8, "#102F68"], [0, "#08163C"]]); g.fillRect(0, y1, W, 70 - y1); for (let x = 0; x < W; x += 52) { pave(g, "rgba(255,255,255,.16)", x, -350, 2, 420); pave(g, "rgba(8,40,90,.18)", x + 49, -350, 3, 420); }
        rayonnage(g, h, 12, 92, -24, -300, 56, ["#DFF4FC", "#A8D4EC", "#7CB4DC", "#F4FAFF", "#9CA8E0"], "#5C94BC"); rayonnage(g, h, 256, 92, -24, -300, 56, ["#DFF4FC", "#A8D4EC", "#7CB4DC", "#F4FAFF", "#9CA8E0"], "#5C94BC");
        pave(g, "#CDE8F4", 124, -256, 112, 260, 5); g.fillStyle = deg(g, 124, 0, 236, 0, ["#7CB8D8", "#C8ECF8", "#6CA4C8"]); g.fillRect(131, -248, 98, 250); for (let x = 135; x < 228; x += 13) { pave(g, "rgba(255,255,255,.35)", x, -248, 6, 250); pave(g, "rgba(20,70,120,.18)", x + 9, -248, 2, 250); } lueur(g, 180, -130, 120, "#FFFFFF", 0.5);
        for (let i = 0; i < 26; i++) { const x = h() * W, y = -470 - h() * 180, k = 10 + h() * 26; poly(g, ["#3C84BC", "#2C68A4", "#6CB4DC", "#1C4C88"][i % 4], x - k, y + k, x - k * 0.3, y - k, x + k * 0.7, y - k * 0.6, x + k, y + k); poly(g, "rgba(220,250,255,.25)", x - k * 0.3, y - k, x + k * 0.1, y + k * 0.4, x - k, y + k); }
        etoiles(g, h, 70, y1, -690); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 40; i++) { const x = i * 9.4, y = -760 + 40 * Math.sin(i * 0.28); g.fillStyle = deg(g, 0, y - 110, 0, y + 20, ["rgba(90,120,255,0)", i % 9 < 5 ? "rgba(70,240,190,.34)" : "rgba(150,110,255,.3)", "rgba(80,255,200,0)"]); g.fillRect(x, y - 110, 10, 130); } g.globalCompositeOperation = "source-over";
      },
      pres(g, h, y1) {
        g.fillStyle = deg(g, 0, -420, 0, -340, ["#E8F8FF", "#9CCCE4", "#5C94BC"]); g.beginPath(); g.roundRect(30, -420, 300, 74, 10); g.fill(); for (const x of [96, 180, 264]) { rond(g, "#2C5C8C", x, -383, 29); g.strokeStyle = "#D8F0FA"; g.lineWidth = 2; for (let r = 8; r < 30; r += 7) { g.beginPath(); g.arc(x, -383, r, 0, 6.3); g.stroke(); } } 
        const stalac = (y, c) => { for (let x = -4; x < W + 8;) { const w = 7 + h() * 13, l = 12 + h() * 40; g.fillStyle = deg(g, 0, y, 0, y + l, [c, "rgba(220,248,255,.35)"]); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.5, y + l); g.closePath(); g.fill(); x += w * 0.9; } }; stalac(-346, "rgba(236,252,255,.95)"); pave(g, "#CDEBF8", -4, -612, W + 8, 14); stalac(-600, "rgba(180,226,248,.9)"); pave(g, "#8CC4E4", -4, -862, W + 8, 12); stalac(-852, "rgba(150,206,240,.85)");
        for (const x of [-6, W - 12]) { g.fillStyle = deg(g, x, 0, x + 18, 0, ["#DDF4FC", "#8CC0DC", "#3C78A8"]); g.fillRect(x, y1, 18, -y1); }
      },
      lumieres: [[180, -340, "#DFFBFF", 1.4]], neige: 0.5, brume: "#E8FAFF",
    },
    navire: {
      cote: 1, lum: "#CFE0FF", force: 0.42, ombre: ["#040A2C", 0.4], sol: ["#5A3C34", "#8C6048", "#1E1430"], vig: "2,6,34", dehors: 1, mer: 1, etages: [[0, "Le pont"], [145, "La passerelle"], [280, "La hune"], [420, "Au-dessus des embruns"]],
      loin(g, h, y1) { ciel(g, y1, [[0, "#050A2A"], [0.4, "#101C54"], [0.7, "#24408C"], [0.9, "#4C74B4"], [0, "#6C94C4"]]); etoiles(g, h, 120, y1, -190); lueur(g, 276, -330, 190, "#CFE0FF", 0.7); rond(g, "#F8F6E4", 276, -330, 27); rond(g, "rgba(180,190,220,.5)", 268, -336, 6); rond(g, "rgba(180,190,220,.4)", 284, -322, 8); for (const [x, y, k] of [[80, -250, 1.2], [310, -230, 0.9], [60, -480, 1.4], [260, -600, 1.2]]) nuage(g, x, y, k, "rgba(86,116,176,.8)", "rgba(20,34,90,.8)"); },
      pres(g, h, y1) {
        for (const x of [16, 344]) { g.fillStyle = deg(g, x - 7, 0, x + 7, 0, ["#D8C09C", "#94704C", "#3C2838"]); g.fillRect(x - 7, y1, 14, -y1); } for (let y = -150; y > y1; y -= 200) { ligne(g, "rgba(200,190,210,.5)", 1.6, 16, y, 344, y - 90); ligne(g, "rgba(200,190,210,.5)", 1.6, 344, y, 16, y - 90); pave(g, "#8C6A4C", -4, y - 44, W + 8, 7, 3); }
        for (let i = 0; i < 13; i++) { const x = 30 + i * 25, y = -128 + 26 * Math.sin(i / 12 * 3.14); rond(g, [Y, O, "#7BE0B0", ROSE][i % 4], x, y, 4.5, 5.5); } g.strokeStyle = "rgba(230,220,240,.5)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(16, -136); g.quadraticCurveTo(180, -78, 344, -136); g.stroke();
        pave(g, "#E4E0EC", -4, -58, W + 8, 5, 2); pave(g, "#B8B0CC", -4, -36, W + 8, 3); for (let x = 10; x < W; x += 34) pave(g, "#C8C0D8", x, -58, 4, 58); for (const x of [58, 302]) { g.strokeStyle = "#F4F0E8"; g.lineWidth = 9; g.beginPath(); g.arc(x, -34, 15, 0, 6.3); g.stroke(); g.strokeStyle = ROUGE; g.setLineDash([12, 11.5]); g.beginPath(); g.arc(x, -34, 15, 0, 6.3); g.stroke(); g.setLineDash([]); }
      },
      phare: 1, embruns: 1,
    },
    nuit: {
      cote: -1, lum: "#FFC46A", force: 0.42, ombre: ["#000010", 0.5], sol: ["#1C1E40", "#34386C", "#080A20"], vig: "0,0,16", sombre: 0.58, etages: [[0, "L'entrepôt"], [145, "Le transstockeur"], [280, "Les passerelles"], [420, "La lucarne"]],
      loin(g, h, y1) {
        g.fillStyle = deg(g, 0, 60, 0, y1, ["#242A58", "#181C44", "#0E1130", "#080A20"]); g.fillRect(0, y1, W, 70 - y1); for (const x of [10, 128, 246]) rayonnage(g, h, x, 104, -20, -640, 52, ["#3E447C", "#5A4C84", "#6C5A5C", "#2F3870", "#7C6A94"], "#3C4278");
        for (let i = 0; i < 46; i++) { const x = 14 + h() * 330, y = -20 - Math.floor(h() * 12) * 52, c = ["#5CF0A8", "#FFB43C", "#FF5C5C", "#6CC8FF"][Math.floor(h() * 4)]; rond(g, c, x, y + 2.5, 1.7); lueur(g, x, y + 2.5, 11, c, 0.5); }
        g.fillStyle = deg(g, 0, -860, 0, -700, ["#3C5CA8", "#1C2C68"]); g.fillRect(70, -870, 220, 170); etoiles(g, h, 40, -866, -704); rond(g, "#FBF6DC", 226, -810, 17); lueur(g, 226, -810, 80, "#CFE0FF", 0.6); for (const x of [70, 142, 214, 286]) pave(g, "#141838", x, -872, 6, 176); for (const y of [-874, -788, -702]) pave(g, "#141838", 68, y, 226, 6);
      },
      pres(g, h, y1) { for (const x of [-2, W - 16]) { g.fillStyle = deg(g, x, 0, x + 18, 0, ["#4C5494", "#2C3268", "#121538"]); g.fillRect(x, y1, 18, -y1); for (let y = -30; y > y1; y -= 40) { pave(g, "#ECB43C", x + 2, y, 14, 6); pave(g, "#14142C", x + 8, y, 4, 6); } } for (const y of [-430, -700]) { pave(g, "#262C5C", -4, y, W + 8, 12); pave(g, "#5C68B0", -4, y, W + 8, 2.5); for (let x = 4; x < W; x += 20) pave(g, "#363E78", x, y - 32, 2.5, 32); pave(g, "#4C5698", -4, y - 34, W + 8, 3); } },
      gyro: 1, poussiere: "#FFD48A",
    },
    tour: {
      cote: 1, lum: "#FFD0A0", force: 0.46, ombre: ["#0C0A34", 0.38], sol: ["#3C3C74", "#646CB0", "#14143C"], vig: "6,4,40", dehors: 1, etages: [[0, "La terrasse"], [115, "Les toits de la ville"], [240, "La mer de nuages"], [370, "Les étoiles"], [505, "Tout là-haut"]],
      loin(g, h, y1) {
        ciel(g, y1, [[0, "#03041C"], [0.3, "#0C1244"], [0.5, "#2A2C7C"], [0.68, "#6C4C9C"], [0.84, "#E0788C"], [0.94, "#FFB07C"], [0, "#FFD8A0"]]); etoiles(g, h, 170, y1, -330);
        g.globalCompositeOperation = "lighter"; for (let i = 0; i < 90; i++) { const u = h(), x = u * W, y = -760 + u * 190 + (h() - 0.5) * 70; lueur(g, x, y, 24, ["#5C5CC8", "#A05CC0", "#4C8CD8"][i % 3], 0.09); } g.globalCompositeOperation = "source-over"; rond(g, "#E8A878", 74, -700, 23); g.strokeStyle = "rgba(255,220,180,.8)"; g.lineWidth = 3.5; g.beginPath(); g.ellipse(74, -700, 37, 8, -0.35, 0.35, 2.8); g.stroke(); rond(g, "rgba(120,50,80,.35)", 80, -694, 17, 15);
        for (let i = 0; i < 12; i++) immeuble(g, h, i * 34 - 14, 31, 40 + h() * 96, "#54407C", "#FFDC8C", 0.5); for (let i = 0; i < 8; i++) immeuble(g, h, i * 50 - 18, 46, 18 + h() * 52, "#2C2458", "#FFCF6C", 0.6); lueur(g, 180, 0, 260, "#FF9C6C", 0.35);
        for (const [x, y, k] of [[40, -250, 1.6], [150, -236, 1.9], [270, -256, 1.7], [350, -240, 1.6]]) nuage(g, x, y, k, "rgba(255,206,196,.92)", "rgba(150,92,160,.8)");
      },
      pres(g, h, y1) {
        pave(g, "#2A2A60", -4, -26, W + 8, 32); pave(g, "#8C94E0", -4, -29, W + 8, 3.5); g.fillStyle = "rgba(170,190,255,.16)"; g.fillRect(0, -76, W, 48); for (let x = 0; x < W + 4; x += 60) pave(g, "#6C74C4", x - 2, -78, 4, 52); pave(g, "#A4ACF0", -4, -80, W + 8, 4, 2);
        for (const x of [30, 330]) { rond(g, "#23234F", x, -34, 18, 9); for (let i = 0; i < 7; i++) rond(g, i % 2 ? "#3C7C6C" : "#2C5C5C", x - 18 + i * 6, -50 - h() * 14, 9, 11); }
        for (const [x, y, k] of [[20, -500, 2.2], [130, -480, 2], [250, -506, 2.3], [350, -486, 2.1], [70, -545, 1.4], [300, -556, 1.5]]) nuage(g, x, y, k, "rgba(255,224,214,.96)", "rgba(170,110,180,.85)");
        g.save(); g.translate(290, -960); g.rotate(-0.3); pave(g, "#D8DCF4", -9, -7, 18, 14, 3); pave(g, "#4C6CC4", -40, -6, 28, 12); pave(g, "#4C6CC4", 12, -6, 28, 12); for (let i = 0; i < 4; i++) { pave(g, "#A8C0FF", -39 + i * 7, -6, 1, 12); pave(g, "#A8C0FF", 13 + i * 7, -6, 1, 12); } g.restore();
      },
      rayons: [330, -40, "#FFB88C"], neige: 0.35,
    },
  };
  // Un plan du décor, peint une fois. Le plan lointain est plus petit puis agrandi : un léger flou, comme à l'objectif.
  function peindreLieu(L, r) { const faire = (nom, par, k, g0) => { const y1 = -(SOL + CAM_MAX * par), q = toile(W * k, (64 - y1) * k), g = q.getContext("2d"); g.setTransform(k, 0, 0, k, 0, -y1 * k); g.lineJoin = g.lineCap = "round"; L[nom](g, hasard(g0), y1); return { q, y1, par }; }; const loin = faire("loin", LOIN, Math.min(1, r * 0.55), 21), pres = faire("pres", PRES, Math.min(1.6, r), 57); return { loin, pres, sol: peindreSol(L, Math.min(2, r)) }; }
  function peindreSol(L, k) {
    const q = toile(W * k, 124 * k), g = q.getContext("2d"), [c0, c1, c2] = L.sol; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = deg(g, 0, 0, 0, 124, [c0, c1, c2]); g.fillRect(0, 0, W, 124);
    const f = (x, y) => FUITE[0] + (x - FUITE[0]) * (0.55 + y * 0.0088); g.strokeStyle = "rgba(0,0,20,.2)"; g.lineWidth = 1.2; for (let i = -10; i < 16; i++) { g.beginPath(); g.moveTo(f(i * 46, 0), 0); g.lineTo(f(i * 46, 124), 124); g.stroke(); } for (const y of [5, 13, 25, 42, 66, 98]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.strokeStyle = "rgba(255,255,255,.1)"; for (const y of [6.2, 14.2, 26.2, 43.2, 67.2, 99.2]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    lueur(g, 180, 36, 170, L.lum, L.force * 0.8); g.fillStyle = deg(g, 0, 0, 0, 16, ["rgba(0,0,20,.45)", "rgba(0,0,20,0)"]); g.fillRect(0, 0, W, 16); return q;
  }

  /* ----- les colis : une face peinte une fois par modèle, les flancs dessinés en perspective à chaque image ----- */
  const FLANC = { carton: "#C08C50", etui: "#E6DCEF", caisse: "#A06A34", bac: "#3C6CC4", glaciere: "#E4ECF4", bidon: "#2F8C84", flacon: "#5CC4B4", coffret: "#8C6CD0", plateau: "#B8C0D4", glace: "#8CD4F4", tapis: "#3A3450", pilulier: "#D8602C", croix: "#1C8A5C" }, CLAIR = { flacon: 0.55, glace: 0.72, coffret: 0.9 };
  const BANDES = [O, Y, G, V, ROSE, B], VERRES = ["#38BFA8", "#E8923C", "#7C8CF0", "#E0609C"];
  const macaron = (g, x, y, r) => { rond(g, "rgba(20,6,50,.28)", x + 0.8, y + 1.4, r + 0.6); rond(g, "#FFFFFF", x, y, r); if (logoOk()) g.drawImage(LOGO, x - r * 0.94, y - r * 0.94, r * 1.88, r * 1.88); else { rond(g, V, x, y, r * 0.8); texte(g, "P", x, y + 0.5, r * 1.1, C); } };
  const PEINT = {
    carton(g, w, h, n) {
      g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#E6BC80", "#D2A062", "#B47E44"]); g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = "rgba(110,64,24,.16)"; g.lineWidth = 0.8; for (let y = -h / 2 + 3; y < h / 2; y += 3.4) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); }
      pave(g, "rgba(255,240,206,.62)", -w / 2, -4.2, w, 8.4); pave(g, "rgba(255,255,255,.4)", -w / 2, -4.2, w, 1.4); pave(g, "rgba(90,46,14,.28)", -w / 2, 4.2, w, 1); const a = Math.min(13, h * 0.38); macaron(g, -w / 2 + a + 5, 0, a);
      const x = w / 2 - Math.min(34, w * 0.42) - 4, l = Math.min(34, w * 0.42); pave(g, "rgba(70,34,10,.3)", x + 0.8, -h / 2 + 7.2, l, h - 14, 1.5); pave(g, "#FFFDF6", x, -h / 2 + 6, l, h - 14, 1.5); texte(g, "LOT " + (n + 1), x + l / 2, -h / 2 + 12, Math.min(7.6, l * 0.22), N); for (let i = 0, u = x + 4; u < x + l - 4; i++) { const e = [1, 1.8, 0.8, 1.2][(i * 3 + n) % 4]; pave(g, "#1B0A3C", u, -h / 2 + 17.5, e, Math.max(3, h - 31)); u += e + 1.3; }
    },
    etui(g, w, h, n) { const c = BANDES[n % 6]; g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#FFFFFF", "#F6F0FA", "#D8CDE8"]); g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, [teinte(c, 0.25), c, teinte(c, -0.22)]); g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(-w / 2 + h * 1.05, -h / 2); g.quadraticCurveTo(-w / 2 + h * 0.7, 0, -w / 2 + h * 1.15, h / 2); g.lineTo(-w / 2, h / 2); g.fill(); pave(g, c, -w / 2, h / 2 - 5, w, 5); macaron(g, -w / 2 + h * 0.47, -1, h * 0.35); const x = -w / 2 + h * 1.2; if (w / 2 - x > 18) { pave(g, N, x, -h / 2 + 7, w / 2 - x - 6, 4.4, 1); pave(g, "rgba(38,7,109,.4)", x, -h / 2 + 14.5, (w / 2 - x - 6) * 0.72, 2.4, 1); pave(g, "rgba(38,7,109,.28)", x, -h / 2 + 19, (w / 2 - x - 6) * 0.5, 2.4, 1); } },
    caisse(g, w, h, n) { const k = 3, e = h / k; for (let i = 0; i < k; i++) { g.fillStyle = deg(g, 0, -h / 2 + i * e, 0, -h / 2 + (i + 1) * e, ["#D89A58", "#BC7C3E", "#8E5626"]); g.fillRect(-w / 2, -h / 2 + i * e, w, e - 1.2); pave(g, "#4C2810", -w / 2, -h / 2 + (i + 1) * e - 1.3, w, 1.3); g.strokeStyle = "rgba(80,40,12,.35)"; g.lineWidth = 0.7; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(-w / 2, -h / 2 + i * e + 3 + j * 3.4); g.bezierCurveTo(-w / 6, -h / 2 + i * e + 1 + j * 4.4, w / 6, -h / 2 + i * e + 6 + j * 2.6, w / 2, -h / 2 + i * e + 3 + j * 3.4); g.stroke(); } } for (const x of [-w / 2, w / 2 - 10]) { g.fillStyle = deg(g, x, 0, x + 10, 0, ["#E8B070", "#B47838"]); g.fillRect(x, -h / 2, 10, h); for (const y of [-h / 2 + 5, h / 2 - 6]) rond(g, "#3A2414", x + 5, y, 1.5); } macaron(g, 0, 0, h * 0.3); },
    bac(g, w, h) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#6CA4F4", "#3C74D4", "#234C9C"]); g.fillRect(-w / 2, -h / 2, w, h); for (let x = -w / 2 + 12; x < w / 2 - 8; x += 11) { pave(g, "rgba(10,30,90,.32)", x, -h / 2 + 9, 3, h - 13, 1.5); pave(g, "rgba(255,255,255,.22)", x + 3, -h / 2 + 9, 1.4, h - 13, 1); } pave(g, "#8CBCFC", -w / 2, -h / 2, w, 6); pave(g, "rgba(10,30,90,.35)", -w / 2, -h / 2 + 6, w, 1.6); macaron(g, 0, 3, h * 0.31); },
    glaciere(g, w, h) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#FFFFFF", "#F0F5FA", "#C4D2E2"]); g.fillRect(-w / 2, -h / 2, w, h); const q = hasard(5); for (let i = 0; i < 60; i++) rond(g, "rgba(120,150,190,.22)", (q() - 0.5) * w, (q() - 0.5) * h, 0.9); pave(g, "#4CA8E4", -w / 2, -h / 2 + 9, w, 4); pave(g, "rgba(20,60,120,.25)", -w / 2, -h / 2 + 13, w, 1.4); macaron(g, -w * 0.17, 5, h * 0.27); g.strokeStyle = "#3C94D8"; g.lineWidth = 2; g.lineCap = "round"; for (let i = 0; i < 3; i++) { const a = i * 1.047; g.beginPath(); g.moveTo(w * 0.18 - Math.cos(a) * 8, 5 - Math.sin(a) * 8); g.lineTo(w * 0.18 + Math.cos(a) * 8, 5 + Math.sin(a) * 8); g.stroke(); } },
    bidon(g, w, h) { g.fillStyle = deg(g, -w / 2, 0, w / 2, 0, [[0, "#17524E"], [0.18, "#3CA89C"], [0.32, "#A4ECDC"], [0.46, "#46B4A6"], [0.8, "#1E6C66"], [1, "#0E3C3A"]]); g.fillRect(-w / 2, -h / 2, w, h); for (const y of [-h / 2, -h * 0.2, h * 0.2 - 3, h / 2 - 5]) { pave(g, "rgba(255,255,255,.34)", -w / 2, y, w, 1.8); pave(g, "rgba(0,30,30,.4)", -w / 2, y + 3.4, w, 1.8); } macaron(g, 0, 0, Math.min(w, h) * 0.24); },
    flacon(g, w, h, n) { const c = VERRES[n % 4]; g.fillStyle = deg(g, -w / 2, 0, w / 2, 0, [[0, teinte(c, -0.3)], [0.14, teinte(c, 0.55)], [0.5, teinte(c, 0.25)], [0.88, c], [1, teinte(c, -0.35)]]); g.fillRect(-w / 2, -h, w, h); g.fillStyle = deg(g, 0, -h * 0.52, 0, 0, [voile(c, 0.4), teinte(c, -0.4)]); g.fillRect(-w / 2 + 3, -h * 0.52, w - 6, h * 0.52 - 3); rond(g, "rgba(255,255,255,.5)", 0, -h * 0.52, w / 2 - 4, 1.8); pave(g, "#F4F0FA", -w / 2 + 13, -h, w - 26, 13, 2); pave(g, "#A89CC8", -w / 2 + 13, -h + 9, w - 26, 4); for (let x = -w / 2 + 16; x < w / 2 - 14; x += 4) pave(g, "rgba(60,40,110,.25)", x, -h + 1, 1.2, 8); pave(g, "rgba(255,255,255,.75)", -w / 2 + 5, -h + 24, 3.4, h - 34, 2); pave(g, "#FFFDF6", -w * 0.27, -h * 0.5 + 1, w * 0.62, h * 0.4, 3); macaron(g, w * 0.04, -h * 0.3 + 1, h * 0.17); },
    coffret(g, w, h, n) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#A48CE4", "#7C5CC8", "#4C3494"]); g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = deg(g, 0, -h / 2 + 5, 0, h / 2 - 5, ["#F2FBFF", "#BCD8F4"]); g.beginPath(); g.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 3); g.fill(); const k = Math.floor((w - 14) / 10); for (let i = 0; i < k; i++) { const x = -k * 5 + i * 10 + 1.5, c = VERRES[(i + n) % 4]; if (Math.abs(x + 3.5) < 11) continue; pave(g, teinte(c, 0.3), x, -h / 2 + 12, 7, h - 20, 3); pave(g, c, x, 0, 7, h / 2 - 8, 3); pave(g, teinte(c, 0.3), x + 2, -h / 2 + 8, 3, 6, 1); pave(g, "rgba(255,255,255,.8)", x + 1.4, -h / 2 + 14, 1.4, h - 25, 1); } macaron(g, 0, 0, h * 0.3); poly(g, "rgba(255,255,255,.3)", -w / 2 + 8, h / 2 - 6, -w / 2 + 24, -h / 2 + 6, -w / 2 + 34, -h / 2 + 6, -w / 2 + 18, h / 2 - 6); },
    plateau(g, w, h) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#FFFFFF", "#C4CCE0", "#7C88A8"]); g.fillRect(-w / 2, -h / 2, w, h); pave(g, "rgba(30,40,80,.4)", -w / 2, h / 2 - 2.4, w, 2.4); for (let x = -w / 2 + 6; x < w / 2; x += 24) rond(g, "#5C6888", x, 0, 1.5); if (w > 150) { pave(g, O, -26, -h / 2 + 1.5, 52, h - 4, 2); texte(g, "PLATEAU", 0, 0.4, 7, C); } },
    glace(g, w, h) { g.fillStyle = deg(g, -w / 2, -h / 2, w / 2, h / 2, ["rgba(236,252,255,.95)", "rgba(150,218,248,.88)", "rgba(80,166,224,.92)"]); g.fillRect(-w / 2, -h / 2, w, h); const q = hasard(w); poly(g, "rgba(255,255,255,.5)", -w / 2, -h / 2, -w * 0.1, -h / 2, -w * 0.36, h / 2, -w / 2, h / 2); poly(g, "rgba(255,255,255,.26)", w * 0.12, -h / 2, w * 0.26, -h / 2, w * 0.02, h / 2, -w * 0.12, h / 2); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.9; for (let i = 0; i < 4; i++) { let x = (q() - 0.5) * w, y = (q() - 0.5) * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) g.lineTo(x += (q() - 0.5) * 20, y += (q() - 0.5) * 16); g.stroke(); } for (let i = 0; i < 12; i++) rond(g, "rgba(255,255,255,.65)", (q() - 0.5) * w * 0.9, (q() - 0.5) * h * 0.9, 0.7 + q()); g.globalAlpha = 0.85; macaron(g, w * 0.2, 0, h * 0.28); g.globalAlpha = 1; pave(g, "rgba(255,255,255,.9)", -w / 2, -h / 2, w, 2.6); },
    tapis(g, w, h) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#6C6090", "#3A3056", "#1C1432"]); g.fillRect(-w / 2, -h / 2, w, h); for (let x = -w / 2 + 3; x < w / 2 - 3; x += 7) { pave(g, O, x, -h / 2 + 2, 3.6, h - 4, 1.5); } },
    pilulier(g, w, h) { const S = [[-w * 0.29, h / 2], [w * 0.29, h / 2], [w / 2, 0], [w * 0.29, -h / 2], [-w * 0.29, -h / 2], [-w / 2, 0]], T = [O, Y, G, B, V, ROSE]; for (let i = 0; i < 6; i++) { const a = S[i], b = S[(i + 1) % 6]; poly(g, T[i], 0, 0, a[0], a[1], b[0], b[1]); } g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["rgba(255,255,255,.45)", "rgba(255,255,255,0)", "rgba(20,0,60,.4)"]); g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = "rgba(38,7,109,.6)"; g.lineWidth = 1.6; for (const q of S) { g.beginPath(); g.moveTo(0, 0); g.lineTo(q[0], q[1]); g.stroke(); } macaron(g, 0, 0, h * 0.3); },
    croix(g, w, h) { g.fillStyle = deg(g, 0, -h, 0, 0, ["#B8FFDC", "#3CE49C", "#12945C"]); g.fillRect(-w / 2, -h, w, h); pave(g, "#1C4C48", -w * 0.38, -9, w * 0.76, 9); g.strokeStyle = "#F4FFF8"; g.lineWidth = 2; const a = w * 0.18, m = -h * 0.56, e = h * 0.16; for (const k of [0.72, 0.36]) { g.beginPath(); g.moveTo(-a * k, -h + 4 + (1 - k) * 12); g.lineTo(a * k, -h + 4 + (1 - k) * 12); g.lineTo(a * k, m - e * k); g.lineTo(w / 2 - 4 - (1 - k) * 12, m - e * k); g.lineTo(w / 2 - 4 - (1 - k) * 12, m + e * k); g.lineTo(a * k, m + e * k); g.lineTo(a * k, -13); g.lineTo(-a * k, -13); g.lineTo(-a * k, m + e * k); g.lineTo(-w / 2 + 4 + (1 - k) * 12, m + e * k); g.lineTo(-w / 2 + 4 + (1 - k) * 12, m - e * k); g.lineTo(-a * k, m - e * k); g.closePath(); g.stroke(); } macaron(g, 0, m, a * 0.8); },
    base(g, w, h, n, L) { const c = L.sol[1]; g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, [teinte("#8C84B8", 0.2), "#5C5490", "#2C2458"]); g.fillRect(-w / 2, -h / 2, w, h); pave(g, voile(L.lum, 0.4), -w / 2, -h / 2, w, 2.5); for (let x = -w / 2 + 2; x < w / 2 - 4; x += 16) poly(g, "rgba(236,213,103,.9)", x, h / 2 - 2, x + 7, h / 2 - 2, x + 12, h / 2 - 8, x + 5, h / 2 - 8); },
    palette(g, w, h) { pave(g, "#3A2030", -w / 2, -h / 2, w, h); for (const x of [-w / 2, -9, w / 2 - 18]) { g.fillStyle = deg(g, 0, -h / 2, 0, h / 2, ["#D09A5C", "#8C5A2C"]); g.fillRect(x, -h / 2 + 5, 18, h - 9); } for (const [y, e] of [[-h / 2, 6], [h / 2 - 4, 4]]) { g.fillStyle = deg(g, 0, y, 0, y + e, ["#F0C488", "#B47C40"]); g.fillRect(-w / 2, y, w, e); } },
  };
  // La face d'un colis : peinte dans sa forme exacte, éclairée par le lieu, cernée d'un trait fin.
  function faire(b, t, n, L, k) {
    const m = 3, w = b.demi * 2 + 2 * m + 8, h = b.haut - b.bas + 2 * m, q = toile(w * k, h * k), g = q.getContext("2d"), ox = w / 2, oy = h - m + b.bas; g.setTransform(k, 0, 0, k, ox * k, oy * k); g.lineJoin = g.lineCap = "round";
    const forme = () => { g.beginPath(); for (const f of b.F) { for (let i = 0; i < f.n; i++) g[i ? "lineTo" : "moveTo"](f.lx[i], -f.ly[i]); g.closePath(); } };
    g.save(); forme(); g.clip(); g.save(); g.translate(-b.cx, b.cy); PEINT[t](g, b.l, b.h, n, L); g.restore(); const s = L.cote * b.demi;
    if (t !== "croix") { g.fillStyle = deg(g, s, 0, -s, 0, [voile(L.lum, 0.34 * L.force / 0.4), voile(L.lum, 0.04), voile(L.ombre[0], 0.34)]); g.fillRect(-w, -h, 2 * w, 2 * h); g.fillStyle = deg(g, 0, -b.haut, 0, -b.bas, ["rgba(255,255,255,.14)", "rgba(255,255,255,0)", voile(L.ombre[0], 0.26)]); g.fillRect(-w, -h, 2 * w, 2 * h); }
    g.restore(); forme(); g.strokeStyle = "rgba(24,6,58,.78)"; g.lineWidth = 1.7; g.stroke(); return { q, x: -ox, y: -oy, w, h };
  }

  // Les côtés visibles d'un solide, qui fuient vers le point (fx, fy).
  function flancsSur(ctx, L, b, coul, op, K, yE, fx, fy) {
    ctx.lineWidth = 1.1; ctx.strokeStyle = "rgba(24,6,58,.6)"; const base = hexa(coul), LU = hexa(L.lum), OM = hexa(L.ombre[0]);
    for (const f of b.F) for (let i = 0; i < f.n; i++) {
      const j = (i + 1) % f.n, x0 = f.wx[i], y0 = yE(f.wy[i]), x1 = f.wx[j], y1 = yE(f.wy[j]), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, nx = f.nx[i], ny = f.ny[i], v = nx * (fx - mx) - ny * (fy - my); if (v <= 0.5) continue;
      const e = borne(0.5 * ny + 0.42 * nx * L.cote + 0.08, -0.6, 0.62), q = e > 0 ? base.map((c, z) => Math.round(c + (LU[z] - c) * e)) : base.map((c, z) => Math.round(c + (OM[z] - c) * -e * 1.25));
      const a = x0 + (fx - x0) * K, c = y0 + (fy - y0) * K, d = x1 + (fx - x1) * K, g = y1 + (fy - y1) * K; ctx.globalAlpha = op; ctx.fillStyle = "rgb(" + q + ")"; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(d, g); ctx.lineTo(a, c); ctx.closePath(); ctx.fill(); ctx.stroke();
    } ctx.globalAlpha = 1;
  }

  /* ================= La partie à l'écran ================= */
  const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.5, 1], FETE = [O, Y, "#7BE0B0", ROSE, V, B];
  function jouer(el, opt) {
    const n = Math.max(0, Math.floor(opt.niveau) || 0), s = creer(n, opt.graine || tirage(n)), p = s.p, L = LIEUX[p.lieu], pilote = !!p.pilote;
    const { cv, ctx, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "La tour de garde. " + p.objectif + ". " + (pilote ? "Glissez le doigt ou la souris pour guider la charge et la descendre, lâchez pour la poser. Au clavier : flèches, puis Espace." : "Touchez l'écran, cliquez ou tapez Espace pour lâcher le colis au bon moment."));
    let clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, horl = 0, cam = 0, decor = null, rDecor = 0, tFin = 0, direct = -1, prise = null, conseilT = 0, eclat = 0, eclatC = Y, dernierEclat = -9, tremble = 0, alerte = 0, ral = 0, etage = 0, geste = !pilote, plus = 0, vuP = 0, grandi = 0, affH = 0, pleine = 0, posee = -1, vign = null;
    let envol = null; const parts = [], bulles = [], anneaux = [], flocons = [], faces = new Map(), touches = {}, KT = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    const yE = y => SOL - y + cam, lourd = () => !ALLEGE.cran;
    const face = (b, t, i) => { const k = Math.min(2.4, cv.width / W) * 1.05, cle = (t || b.t) + b.l + "/" + b.h + "/" + (/^(carton|etui|flacon|coffret)$/.test(b.t) ? i % 12 : 0); let q = faces.get(cle); if (!q) { if (faces.size > 60) faces.delete(faces.keys().next().value); faces.set(cle, q = faire(b, t || b.t, i || 0, L, k)); } return q; };
    /* ----- étincelles, mots, lumière ----- */
    const gerbe = (x, y, k, v, tons, f) => { if (calme) return; for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.3 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w + v * 0.4, t: 0, d: 0.7 + Math.random() * 0.6, r: Math.random() * 6, w: (Math.random() - 0.5) * 12, c: tons[i % tons.length], f: f === undefined ? i % 3 : f, e: 1 + Math.random() }); } if (parts.length > 160) parts.splice(0, parts.length - 160); };
    const poussiere = (x, y, w, k) => { if (calme) return; for (let i = 0; i < k; i++) { const c = i % 2 ? 1 : -1; parts.push({ x: x + c * w * 0.45, y: y + 2, vx: c * (30 + Math.random() * 70), vy: 8 + Math.random() * 26, t: 0, d: 0.5 + Math.random() * 0.3, r: 0, w: 0, c: L.brume || "#E8D8C8", f: 4, e: 3 + Math.random() * 4 }); } };
    const bulle = (x, y, m, c, px, fixe) => { bulles.push({ x: borne(x, 74, W - 74), y, t: 0, m, c: c || Y, px: px || 16, fixe }); if (bulles.length > 5) bulles.shift(); };
    const illuminer = (c, a) => { if (!calme && horl - dernierEclat > 0.4) { dernierEclat = horl; eclat = a; eclatC = c; } };                          // jamais plus de trois éclats par seconde
    const payeV = v => { plus += v; return "+ " + v; };                               // ce qui s'affiche est exactement ce qui est gagné en haut
    const JOUE = {
      charge: () => { grandi = 0; }, lache: () => vib("tic"), impact: e => { const f = Math.min(1, e.v * e.b.m / 900); poussiere(e.x, e.y, e.b.l, lourd() ? 6 : 3); if (f > 0.15) tremble = Math.max(tremble, f * 0.7); if (e.v > 60) vib("coup"); },
      pose: e => { const c = e.axe ? "#8CF5C0" : e.bien ? Y : C; bulle(e.x, e.y + 34, payeV(e.v), c, e.axe ? 25 : 19); if (e.mot) bulle(e.x, e.y + 60, e.mot, C, 13.5); if (e.axe) { anneaux.push({ x: e.x, y: e.y - e.b.h, t: 0, w: e.b.l, c }); illuminer(c, 0.6); gerbe(e.x, e.y - e.b.h, 12 + Math.min(14, e.serie * 2), 150, ["#8CF5C0", C, Y]); vib("bravo"); } else if (e.bien) vib("ok"); if (e.serie > 2) bulle(180, null, "Série de " + e.serie, "#FFB347", 15, 126); },
      temps: e => bulle(180, null, "+ " + e.v + " s", "#8FC7E8", 20, 100), incident: e => { bulle(180, null, { sol: "Colis au sol", casse: "Bris de verre", butee: "Butée touchée" }[e.quoi] || "Incident", "#FF8A6A", 20, 176); if (e.reste > 0) bulle(180, null, "encore " + pl(e.reste, "vie", "vies"), C, 13.5, 198); alerte = 1; vib("boum"); tremble = 1; prise = null; },
      casse: e => { gerbe(e.x, e.y, 26, 210, ["#D8FFF4", "#8CE8DC", "#FFFFFF", VERRES[(e.b.lot || 0) % 4]], 5); }, fele: e => bulle(e.x, e.y + 30, "Fêlé !", "#FFB08A", 15), sol: e => { poussiere(e.x, 4, 60, 8); vib("rate"); }, chute: () => { if (!calme) ral = 1.05; }, balai: e => { bulle(e.x, e.y + 20, "Coup de balai", "#8FC7E8", 14); gerbe(e.x, e.y, 10, 90, [C, B]); },
      rafale: e => bulle(180, null, e.c > 0 ? "Rafale vers la droite" : "Rafale vers la gauche", "#BFE4FF", 14, 126), butee: () => {}, tient: () => {}, ligne: () => { bulle(180, null, "Au tour de la croix !", "#8CF5C0", 20, 150); illuminer("#3CE49C", 0.7); vib("ok"); },
      relais: e => { envol = { t: 0, T: e.T }; bulle(180, null, "Tour livrée ! Encore " + pl(e.reste, "colis", "colis"), Y, 18, 200); vib("ok"); },
      but: e => { bulle(180, null, "Prime d'objectif " + payeV(e.v), "#8CF5C0", 21, 150); bulle(180, null, p.final ? "La tour est allumée !" : p.relais ? "La tour part en livraison" : "Tout le stock compte encore", C, 14, 174); for (const x of [90, 180, 270]) gerbe(x, s.hautVu + 40, 16, 230, FETE); illuminer("#8CF5C0", 1); vib("bravo"); },
    };

    /* ----- les solides en volume ----- */
    const flancs = (b, coul, op, k0) => flancsSur(ctx, L, b, coul, op, PROF * (k0 || 1), yE, FUITE[0], FUITE[1]);
    const devant = (b, t, i, op) => { const q = face(b, t, i); ctx.save(); ctx.translate(b.x, yE(b.y)); ctx.rotate(-b.a); if (op !== undefined) ctx.globalAlpha = op; ctx.drawImage(q.q, q.x, q.y, q.w, q.h); if (b.fele) { ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-b.demi * 0.5, -6); ctx.lineTo(-6, 3); ctx.lineTo(2, -8); ctx.lineTo(10, 6); ctx.lineTo(b.demi * 0.6, -3); ctx.moveTo(2, -8); ctx.lineTo(7, -18); ctx.stroke(); } if (p.nb && !b.base) { ctx.fillStyle = "rgba(20,6,60,.86)"; ctx.beginPath(); ctx.roundRect(b.l * 0.2 - 16, -8, 33, 16, 8); ctx.fill(); texte(ctx, b.kg + " kg", b.l * 0.2 + 0.5, 0.8, 10.5, Y); } ctx.restore(); };
    const silhouette = (b, dx, dy) => { for (const f of b.F) { ctx.moveTo(f.wx[0] + dx, yE(f.wy[0]) + dy); for (let i = 1; i < f.n; i++) ctx.lineTo(f.wx[i] + dx, yE(f.wy[i]) + dy); ctx.closePath(); } };

    /* ----- le décor ----- */
    function fond() {
      for (const q of [decor.loin, decor.pres]) {
        const y = SOL + cam * q.par + q.y1, k = q.q.width / W, sy = Math.max(0, -y) * k, h = Math.min(H + 20, q.q.height / k - Math.max(0, -y)); ctx.drawImage(q.q, 0, sy, q.q.width, h * k, 0, Math.max(0, y), W, h);
        if (q === decor.loin) { if (L.mer) mer(); if (L.rayons && lourd()) { const [x, yy, c] = L.rayons, Y0 = SOL + cam * LOIN + yy; if (Y0 < H + 160) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(x, Y0); for (let i = 0; i < 9; i++) { const a = i * 0.698 + (calme ? 0 : horl * 0.03), e = 0.09 + 0.04 * Math.sin(i * 2.3 + (calme ? 0 : horl * 0.5)); ctx.fillStyle = deg(ctx, 0, 0, Math.cos(a) * 420, Math.sin(a) * 420, [voile(c, 0.17), voile(c, 0)]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - e) * 420, Math.sin(a - e) * 420); ctx.lineTo(Math.cos(a + e) * 420, Math.sin(a + e) * 420); ctx.fill(); } ctx.restore(); } } }
      }
      if (L.phare && lourd()) { const a = calme ? 0.4 : horl * 0.5, c = Math.cos(a), Y0 = SOL + cam * LOIN - 176; ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(ctx, 44, Y0, 34, "#FFF4C4", 0.6 + 0.35 * Math.max(0, Math.sin(a))); ctx.fillStyle = deg(ctx, 44, 0, 44 + 380 * c, 0, [voile("#FFF4C4", 0.34), voile("#FFF4C4", 0)]); ctx.beginPath(); ctx.moveTo(44, Y0); ctx.lineTo(44 + 400 * c, Y0 - 46); ctx.lineTo(44 + 400 * c, Y0 + 30); ctx.fill(); ctx.restore(); }
      if (L.taches && lourd()) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 7; i++) lueur(ctx, 30 + i * 52 + (calme ? 0 : 8 * Math.sin(horl * 0.4 + i)), yE(0) + 10 + (i % 3) * 14, 34, ["#48D0C0", "#F2A03C", "#E8588C", "#6CA8FF"][i % 4], 0.4); ctx.restore(); }
      const y = yE(0) - 40; if (y < H) ctx.drawImage(decor.sol, 0, y, W, 124); if (y + 124 < H) { ctx.fillStyle = L.sol[2]; ctx.fillRect(0, y + 123, W, H - y - 123); }
    }
    function mer() { const y0 = SOL + cam * LOIN - 128; if (y0 > H) return; const g = ctx; for (let i = 0; i < 6; i++) { const y = y0 + i * i * 3.2 + i * 5, a = 2 + i * 1.6; g.fillStyle = ["#3C64A8", "#2C5094", "#24427F", "#1B336A", "#142756", "#0D1C42"][i]; g.beginPath(); g.moveTo(-10, H); for (let x = -10; x <= W + 20; x += 15) g.lineTo(x, y + a * Math.sin(x * (0.05 - i * 0.004) + (calme ? 0 : horl * (0.8 + i * 0.16)) + i * 1.7)); g.lineTo(W + 20, H); g.fill(); } g.globalCompositeOperation = "lighter"; for (let i = 0; i < 12; i++) { g.globalAlpha = 0.3 + 0.25 * Math.sin((calme ? 0 : horl * 2) + i * 1.9); pave(g, "#CFE0FF", 276 - 14 - i * 2 + 6 * Math.sin(i * 2 + (calme ? 0 : horl)), y0 + 5 + i * 8, 28 + i * 3, 1.8, 1); } g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; pave(g, "#101C44", 36, y0 - 46, 15, 50); pave(g, "#E8E4F0", 38, y0 - 44, 11, 16); pave(g, ROUGE, 38, y0 - 28, 11, 10); poly(g, "#0C1638", 22, y0 + 6, 28, y0 - 4, 62, y0 - 4, 74, y0 + 6); }
    function eclairages() {
      if (!lourd()) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const [x, y, c, k] of L.lumieres || []) { const Y0 = SOL + cam * PRES + y; if (Y0 < -260 || Y0 > H) continue; const q = calme ? 0 : 5 * Math.sin(horl * 0.7 + x); cone(ctx, x, Y0, 16 * k, 88 * k + q, 330, c, 0.26); lueur(ctx, x, Y0 + 2, 46 * k, c, 0.75); } ctx.restore();
    }
    // Neige, embruns, poussière dans la lumière : un voile léger, déplacé par le vent.
    for (let i = 0; i < 46; i++) flocons.push([Math.random() * W, Math.random() * H, 0.5 + Math.random(), Math.random() * 6]);
    function air(dt) {
      const nb = Math.round((L.neige ? 46 * L.neige : L.embruns ? 26 : L.poussiere ? 20 : 0) * (lourd() ? 1 : 0.4)); if (!nb) return; const vx = s.vent * 1.4; ctx.fillStyle = L.neige || L.embruns ? "#FFFFFF" : L.poussiere;
      for (let i = 0; i < nb; i++) { const q = flocons[i]; if (!calme) { q[1] += (L.neige ? 34 * q[2] : L.embruns ? -16 * q[2] : 5 * Math.sin(horl * 0.6 + q[3])) * dt; q[0] += (vx * q[2] + 7 * Math.sin(horl + q[3])) * dt; } const x = ((q[0] % W) + W) % W, y = (((q[1] + cam * 0.9) % H) + H) % H; ctx.globalAlpha = (L.neige ? 0.75 : 0.42) * (0.6 + 0.4 * Math.sin(q[3] + horl * (calme ? 0 : 1.4))); if (Math.abs(vx) > 90 && L.neige) pave(ctx, "#FFFFFF", x, y, 5 * q[2], 1.3 * q[2]); else { ctx.beginPath(); ctx.arc(x, y, (L.neige ? 1.7 : 1.1) * q[2], 0, 6.3); ctx.fill(); } } ctx.globalAlpha = 1;
    }

    /* ----- les appuis ----- */
    function appuis() {
      const g = ctx; for (const b of s.bases) {
        const w = b.l, y = yE(0), x = b.x; if (y > H + 90 && !s.fleau) continue;
        if (s.fleau) {
          const cy = yE(b.y), q = ctx.createLinearGradient(150, 0, 210, 0); ["#7C5C24", "#F4DC94", "#C99A3C", "#6C4C18"].forEach((c, i) => q.addColorStop(i / 3, c)); g.fillStyle = "rgba(0,14,20,.4)"; g.beginPath(); g.ellipse(180, y + 12, 86, 11, 0, 0, 6.3); g.fill(); pave(g, "#0B2C34", 112, y - 8, 136, 20, 5); pave(g, "#1F5A5C", 112, y - 10, 136, 6, 3); g.fillStyle = q; g.beginPath(); g.moveTo(152, y - 9); g.quadraticCurveTo(172, y - 18, 174, cy + 4); g.lineTo(186, cy + 4); g.quadraticCurveTo(188, y - 18, 208, y - 9); g.fill();
          // Le cadran et l'aiguille : on lit l'équilibre d'un coup d'œil.
          const a = b.a / p.fleau.max, dg = Math.abs(a) > 0.62; g.fillStyle = "#F4FBF6"; g.beginPath(); g.arc(180, y - 4, 40, Math.PI, 0); g.fill(); g.strokeStyle = "#0B2C34"; g.lineWidth = 2; g.stroke(); for (const [u, v, c] of [[-1, -0.62, "#F08A6A"], [-0.62, 0.62, "#A8E6C4"], [0.62, 1, "#F08A6A"]]) { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(180, y - 4, 33, -Math.PI / 2 + u * 1.2, -Math.PI / 2 + v * 1.2); g.stroke(); } g.strokeStyle = dg ? ROUGE : N; g.lineWidth = 3; g.beginPath(); g.moveTo(180, y - 5); g.lineTo(180 - Math.sin(a * 1.2) * 33, y - 4 - Math.cos(a * 1.2) * 33); g.stroke(); rond(g, "#C99A3C", 180, y - 5, 5);
          for (const c of [-1, 1]) { const X = 180 + c * 132, Y1 = yE(b.y - Math.sin(p.fleau.max) * 132 - 8), on = s.buteeOn && Math.sign(-b.a) === c; pave(g, "#14424A", X - 6, Y1, 12, y - Y1 + 4, 2); pave(g, on ? "#FF4A30" : "#8C3428", X - 9, Y1 - 5, 18, 7, 3); if (on && !calme) { g.save(); g.globalCompositeOperation = "lighter"; lueur(g, X, Y1, 40, "#FF4A30", 0.8); g.restore(); } }
          flancs(b, "#C99A3C", 1, 0.7); g.save(); g.translate(b.x, cy); g.rotate(-b.a); g.fillStyle = deg(g, 0, -5, 0, 5, ["#FFF0B8", "#D9AC4C", "#8C6420"]); g.beginPath(); g.roundRect(-w / 2, -5, w, 10, 3); g.fill(); trait(g, 1.6); g.stroke(); for (const X of [-88, 88]) { g.strokeStyle = "rgba(20,60,60,.8)"; g.lineWidth = 2; g.beginPath(); g.moveTo(X - 34, -5); g.lineTo(X - 34, -1); g.moveTo(X + 34, -5); g.lineTo(X + 34, -1); g.moveTo(X, -5); g.lineTo(X, 1); g.stroke(); } g.restore(); rond(g, "#6C4C18", 180, cy, 8); rond(g, "#FFE9A8", 179, cy - 1, 5); continue;
        }
        g.fillStyle = voile(L.ombre[0], 0.45); g.beginPath(); g.ellipse(x - L.cote * 10, y + 7, w / 2 + 18, 10, 0, 0, 6.3); g.fill(); const palette = p.lieu === "reserve" || p.lieu === "quai";
        if (p.roule) { for (const c of [-1, 1]) { rond(g, "#0A0A1E", x + c * (w / 2 - 20), y - 3, 11); rond(g, "#8C94C4", x + c * (w / 2 - 20), y - 3, 5); } }
        flancs(b, palette ? "#D0A064" : L.sol[1], 1); devant(b, palette ? "palette" : "base", 0);
        if (p.roule) { const a = calme ? 0 : horl * 5; g.save(); g.globalCompositeOperation = "lighter"; const X = x + w / 2 - 8, Y1 = y - b.h - 9; for (const c of [0, Math.PI]) { g.fillStyle = deg(g, X, 0, X + 190 * Math.cos(a + c), 0, [voile("#FFA83C", 0.32 * Math.abs(Math.cos(a))), voile("#FFA83C", 0)]); g.beginPath(); g.moveTo(X, Y1); g.lineTo(X + 200 * Math.cos(a + c), Y1 - 40); g.lineTo(X + 200 * Math.cos(a + c), Y1 + 36); g.fill(); } lueur(g, X, Y1, 40, "#FFA83C", 0.8); g.restore(); pave(g, "#FF9A2C", X - 6, Y1 - 5, 12, 11, 4); pave(g, "#FFE0A0", X - 3, Y1 - 3, 4, 6, 2); macaron(g, x, y - b.h / 2 - 1, 12); }
      }
    }
    /* ----- le palan ----- */
    function palan() {
      const g = ctx, y = HAUT + 15, ext = L.dehors, x = s.g.x, c1 = ext ? O : "#7C6CC0"; if (ext) { g.strokeStyle = teinte(O, -0.15); g.lineWidth = 2.6; g.beginPath(); for (let u = -20; u < W + 20; u += 24) { g.moveTo(u, y + 6); g.lineTo(u + 12, y - 9); g.lineTo(u + 24, y + 6); } g.stroke(); pave(g, teinte(O, 0.25), 0, y - 12, W, 4); pave(g, O, 0, y + 4, W, 5); pave(g, "rgba(40,6,40,.4)", 0, y + 8, W, 2); } else { g.fillStyle = deg(g, 0, y - 10, 0, y + 9, ["#B4A6F0", "#6C5CB4", "#34286C"]); g.fillRect(0, y - 9, W, 17); pave(g, "rgba(10,2,40,.45)", 0, y - 4, W, 6); for (let u = -6; u < W; u += 24) poly(g, "rgba(236,213,103,.75)", u, y + 7, u + 9, y + 7, u + 13, y + 3, u + 4, y + 3); }
      g.save(); g.translate(x, y); g.fillStyle = deg(g, 0, -9, 0, 14, ["#FFC48C", O, "#A83E14"]); g.beginPath(); g.roundRect(-24, -8, 48, 21, 6); g.fill(); trait(g, 1.8); g.stroke(); for (const c of [-15, 15]) { rond(g, "#2A1450", c, -9, 5.5); rond(g, "#C8BCEC", c, -9, 2.4); } macaron(g, 0, 3, 8.5); g.restore();
      if (s.mort || clos && !s.charge) return; const b = s.charge, X = b ? b.x : x + REG.corde * Math.sin(s.g.th), bY = b ? yE(b.y) : Math.max(y + 60, yE(s.hautVu + REG.chute + 40)), A = b ? b.a : s.g.th * 0.4; ctx.save(); const hb = b ? b.haut : 0, tx = X - Math.sin(A) * (hb + 12), ty = bY - Math.cos(A) * (hb + 12); const m = ctx.createLinearGradient(tx - 4, 0, tx + 4, 0); m.addColorStop(0, "#F0ECFA"); m.addColorStop(1, "#5C5088");
      ctx.strokeStyle = "rgba(20,6,50,.9)"; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = "#CFC6EA"; ctx.lineWidth = 1.6; ctx.setLineDash([4, 2]); ctx.stroke(); ctx.setLineDash([]);
      if (b) { const op = grandi; ctx.globalAlpha = op; flancs(b, FLANC[b.t], op * (CLAIR[b.t] || 1)); ctx.globalAlpha = 1; if (b.t === "croix" && !calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(ctx, X, bY, 80, "#3CE49C", 0.6); ctx.restore(); } devant(b, null, s.servis - 1, op); }
      ctx.translate(tx, ty); ctx.rotate(-A); const w = b ? (b.t === "flacon" ? b.l / 2 - 13 : b.t === "croix" ? b.l * 0.18 : b.t === "glaciere" ? b.l / 2 - 8 : b.t === "pilulier" ? b.l * 0.29 : Math.min(b.l / 2, 60)) : 26 + 8 * Math.sin(Math.min(1, s.volT * 4) * 1.57), t = b ? Math.min(16, b.h * 0.4) : 13; ctx.fillStyle = deg(ctx, 0, -4, 0, 7, ["#FFF0A8", Y, "#B4943C"]); ctx.strokeStyle = "rgba(24,6,58,.85)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(-w - 4, 1, 2 * w + 8, 7, 3); ctx.fill(); ctx.stroke(); for (const c of [-1, 1]) { ctx.beginPath(); ctx.roundRect(c > 0 ? w : -w - 5, 4, 5, t + 8, 2); ctx.fill(); ctx.stroke(); pave(ctx, "#3A2A5C", c > 0 ? w - 1 : -w - 1, t + 4, 2, 7); } rond(ctx, "#8C7CC8", 0, 0, 6.5); ctx.stroke(); rond(ctx, "#E4DCFA", -1.5, -1.5, 2.4); ctx.restore();
    }
    // Où le colis va tomber : une ombre sur la pile, un fil de lumière, un repère qui verdit quand on est dans l'axe. L'aide s'efface de niveau en niveau.
    function repere() {
      const b = s.charge; if (!b || clos || s.mort || p.guide <= 0 || grandi < 0.9) return; const X = arrivee(s), Y0 = chargeY(s), j = jour(s, chargeX(s), Y0), ys = yE(Y0 - j), Yc = yE(Y0), L2 = cibles(s); let d = 1e9; for (const q of L2) if (Math.abs(X - q[0]) < Math.abs(d)) d = X - q[0]; const ok = Math.abs(d) <= (s.p.fin || REG.fin); ctx.save(); ctx.globalAlpha = p.guide;
      if (j > 3) { ctx.fillStyle = deg(ctx, 0, Yc, 0, ys, [voile(ok ? "#8CF5C0" : L.lum, 0), voile(ok ? "#8CF5C0" : L.lum, 0.3)]); ctx.beginPath(); ctx.moveTo(chargeX(s) - b.demi, Yc); ctx.lineTo(chargeX(s) + b.demi, Yc); ctx.lineTo(X + b.demi, ys); ctx.lineTo(X - b.demi, ys); ctx.fill(); } ctx.fillStyle = "rgba(10,2,40,.42)"; ctx.beginPath(); ctx.ellipse(X, ys - 2, b.demi, 4.5, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = ok ? "#5CF0A8" : "#FFFFFF"; ctx.lineWidth = ok ? 3.4 : 2; ctx.beginPath(); ctx.moveTo(X, ys - 9); ctx.lineTo(X, ys + 3); ctx.stroke(); if (p.guide >= 0.7) for (const q of L2) { const yq = yE(q[1]); poly(ctx, ok ? "#5CF0A8" : Y, q[0] - 5, yq + 12, q[0] + 5, yq + 12, q[0], yq + 5); } ctx.restore();
    }
    function ligneBut() {
      if (p.nb || s.expedie && !p.final) return; const y = yE(s.butY), g = ctx; if (y < HAUT - 10 || y > H) return; const u = borne(s.tenue / REG.tenue, 0, 1), c = s.reussi ? "#5CF0A8" : s.tenue ? "#FFE27A" : "#FF6A4A", b = calme ? 1 : 0.75 + 0.25 * Math.sin(horl * 4);
      if (lourd()) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, y - 13, 0, y + 13, [voile(c, 0), voile(c, 0.42 * b), voile(c, 0)]); g.fillRect(0, y - 13, W, 26); g.restore(); } g.strokeStyle = c; g.lineWidth = 2; g.setLineDash(s.reussi ? [] : [9, 5]); g.beginPath(); g.moveTo(42, y); g.lineTo(W - 12, y); g.stroke(); g.setLineDash([]); for (const x of [W - 11]) { pave(g, "#241450", x, y - 9, 13, 18, 3); rond(g, c, x + 3, y, 3); }
      g.fillStyle = "rgba(24,6,58,.9)"; g.beginPath(); g.roundRect(42, y - 24, 54, 18, 9); g.fill(); texte(g, s.reussi ? "tenu" : metres(p.but) + " m", 69, y - 14.5, 12, c); if (s.tenue && !s.reussi) { g.strokeStyle = "rgba(24,6,58,.8)"; g.lineWidth = 8; g.beginPath(); g.arc(W - 30, y - 24, 14, 0, 6.3); g.stroke(); g.strokeStyle = "#8CF5C0"; g.lineWidth = 5; g.beginPath(); g.arc(W - 30, y - 24, 14, -1.57, -1.57 + 6.283 * u); g.stroke(); }
    }
    function toise() { const g = ctx; pave(g, "rgba(24,6,58,.62)", 0, HAUT, 26, H - HAUT); pave(g, "rgba(255,255,255,.35)", 25, HAUT, 1, H - HAUT); for (let m = Math.max(0, Math.floor((cam - 70) / 20)); m * 20 < cam + SOL - HAUT; m++) { const y = yE(m * 20), gr = m % 5 === 0; pave(g, "rgba(255,251,242," + (gr ? 0.95 : 0.5) + ")", 26 - (gr ? 12 : 6), y - 0.7, gr ? 12 : 6, 1.4); if (gr && m && y > HAUT + 9) texte(g, m / 5 + "", 8, y, 12, C); } const y = yE(affH), c = s.reussi ? "#5CF0A8" : Y; poly(g, c, 27, y, 37, y - 6, 37, y + 6); }

    /* ----- le tableau, la suite, le niveau à bulle ----- */
    function tableau() {
      const g = ctx; g.fillStyle = deg(g, 0, 0, 0, HAUT, ["#1A0650", "#0E0230"]); g.beginPath(); g.roundRect(-4, -10, W + 8, HAUT + 10, 14); g.fill(); pave(g, "rgba(255,255,255,.07)", 0, 0, W, 16); const boite = (x, w) => pave(g, "rgba(255,255,255,.08)", x, 5, w, 32, 7), gris = "rgba(255,251,242,.7)"; boite(7, 122); boite(136, 88); boite(231, 122); const ok = s.reussi;
      if (p.nb) { texte(g, "SUR LE FLÉAU", 14, 13, 8.5, gris, "left"); texte(g, (s.nb || 0) + "", 14, 27, 19, ok ? "#7BE0B0" : Y, "left"); texte(g, "sur " + p.nb, 122, 27, 13, C, "right"); } else { texte(g, "HAUTEUR", 14, 13, 8.5, gris, "left"); texte(g, metres(affH) + " m", 14, 27, 19, ok ? "#7BE0B0" : Y, "left"); texte(g, "sur " + metres(p.but), 122, 27, 13, C, "right"); }
      const sec = Math.max(0, s.reste), al = sec < 10 && s.parti; texte(g, sec < 10 ? sec.toFixed(1).replace(".", ",") : Math.ceil(sec) + " s", 180, 22, 23, al ? "#FF7A5A" : C); const ch = s.serie >= 3; texte(g, "SÉRIE", 238, 13, 8.5, ch ? "#FFB347" : gris, "left"); texte(g, s.serie + "", 238, 27, 19, ch ? "#FFB347" : C, "left");
      for (let i = 0; i < p.vies; i++) { const on = i < p.vies - s.incidents, x = 343 - (p.vies - 1 - i) * 18, y = 21; g.save(); g.translate(x, y); g.fillStyle = on ? deg(g, 0, -7, 0, 7, ["#F4CE90", "#C8904C"]) : "rgba(255,255,255,.12)"; g.beginPath(); g.roundRect(-7.5, -6.5, 15, 13, 2.5); g.fill(); if (on) { pave(g, "#FFF4D8", -7.5, -1.6, 15, 3.2); rond(g, ROUGE, 0, 0, 2.6); } else { g.strokeStyle = "#FF7A5A"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); g.stroke(); } g.restore(); }
      // La barre va jusqu'à la partie exceptionnelle ; le trait dit l'objectif.
      const uB = 0.34, u = ok ? uB + (1 - uB) * part(s) : uB * s.avance; pave(g, "rgba(255,255,255,.14)", 8, 42, 344, 6, 3); if (u > 0) pave(g, ok ? "#5CE0A0" : Y, 8, 42, Math.max(6, 344 * u), 6, 3); pave(g, C, 8 + 344 * uB - 1, 40, 2, 10);
      if (clos) return; const reste = restants(s); if (reste > 0 && !(p.final && s.croix)) { const o = suivant(s, 0); const q = vus[s.servis] = vus[s.servis] || colis(o); g.fillStyle = "rgba(24,6,58,.74)"; g.beginPath(); g.roundRect(W - 72, HAUT + 34, 66, 52, 10); g.fill(); texte(g, "SUIVANT", W - 39, HAUT + 43, 8, gris); const e = Math.min(0.62, 54 / q.l, 24 / q.h), a = face(q, null, s.servis); g.save(); g.translate(W - 39, HAUT + 62 + (q.t === "flacon" || q.t === "croix" ? 2 : 0)); g.scale(e, e); g.drawImage(a.q, a.x, a.y, a.w, a.h); g.restore(); texte(g, p.nb ? q.kg + " kg" : "reste " + reste, W - 39, HAUT + 80, 9, p.nb ? Y : C); }
      // Le niveau à bulle : où passe le poids. Au bord, la pile va basculer.
      if (!p.nb && geste) { const v = borne(s.penche, -1, 1), dg = Math.abs(v) > 0.72, x = 118, y = H - 27, w = 124; g.fillStyle = "rgba(24,6,58,.8)"; g.beginPath(); g.roundRect(x - 8, y - 13, w + 16, 26, 13); g.fill(); g.fillStyle = deg(g, 0, y - 7, 0, y + 7, dg ? ["#FFD0B8", "#F08A5C"] : ["#D8FFE8", "#7CDCA8"]); g.beginPath(); g.roundRect(x, y - 7, w, 14, 7); g.fill(); g.strokeStyle = "rgba(24,6,58,.65)"; g.lineWidth = 1.6; for (const c of [-1, 1]) { g.beginPath(); g.moveTo(180 + c * 13, y - 7); g.lineTo(180 + c * 13, y + 7); g.stroke(); } const X = 180 + v * 52; g.fillStyle = dg ? ROUGE : "#1E8C5C"; g.beginPath(); g.ellipse(X, y, 9, 5.6, 0, 0, 6.3); g.fill(); rond(g, "rgba(255,255,255,.7)", X - 3, y - 2, 2.4, 1.4); if (dg && !s.mort) { pave(g, "rgba(24,6,58,.8)", 132, y - 34, 96, 19, 9.5); texte(g, "Ça penche !", 180, y - 24, 12.5, "#FFB08A"); } }
      if (!p.nb && geste) picto(ctx, "equilibre", 96, H - 27, 13, C, { fond: true, vif: Math.abs(s.penche) > 0.72 });
    }
    const vus = {};
    function meteoVue() {
      if (!p.vent) return; const g = ctx, x = 128, y = HAUT + 60, v = borne(s.vent / p.vent, -1.2, 1.2), c = v < 0 ? -1 : 1, f = Math.abs(v), a = mel(1.3, 0.08, Math.min(1, f));
      pave(g, "#E8E0F4", x - 1.5, y - 20, 3, 60, 1.5); rond(g, Y, x, y - 21, 3.2); g.save(); g.translate(x, y - 14); g.scale(c, 1); g.rotate(a); for (let i = 0; i < 5; i++) { const o = calme ? 0 : Math.sin(horl * 9 - i * 1.1) * (0.6 + f) * i * 0.55; g.fillStyle = i % 2 ? "#FFFFFF" : O; g.beginPath(); g.moveTo(i * 8, -7 + i * 0.7 + o); g.lineTo(i * 8 + 8.4, -6.3 + i * 0.7 + o); g.lineTo(i * 8 + 8.4, 6.3 - i * 0.7 + o); g.lineTo(i * 8, 7 - i * 0.7 + o); g.fill(); } g.restore();
    }

    /* ----- la fiche ----- */
    function dFiche() {
      const g = ctx; g.fillStyle = "rgba(12,3,48,.76)"; g.fillRect(0, 0, W, H); trait(g, 3); g.fillStyle = C; g.beginPath(); g.roundRect(20, 66, 320, 496, 22); g.fill(); g.stroke(); texte(g, "La tour de garde", 180, 97, 22, N); const u = calme ? 0.7 : (horl * 0.55) % 1;
      const F = [["Lâcher", tactile ? "Touchez quand l'ombre est au milieu" : "Clic ou Espace, l'ombre au milieu", O], ["Monter", "Tenez la ligne rouge un court instant", G], ["Bien scorer", "Dans l'axe et en série : bien plus de points", Y], ["Gagner du temps", "Trois belles poses de suite : + 3 s", B], ["Attention", "Chaque chute coûte une vie", "#FF9A7A"]];
      F.forEach(([a, b, c], i) => { const y = 148 + i * 70; g.save(); g.translate(60, y); rond(g, c, 0, 0, 27); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); const bo = (x, yy, w, h, q) => { g.fillStyle = q || "#D9A868"; g.beginPath(); g.roundRect(x - w / 2, yy - h, w, h, 2); g.fill(); g.strokeStyle = N; g.lineWidth = 1.8; g.stroke(); };
        if (i === 0) { bo(0, 18, 26, 10); bo(0, -8 + 16 * doux(u * 2), 22, 9, C); } else if (i === 1) { for (let k = 0; k < 3; k++) bo(0, 18 - k * 10, 24 - k * 2, 9, k % 2 ? C : undefined); g.strokeStyle = u > 0.5 ? "#C8FFE0" : ROUGE; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-20, -13); g.lineTo(20, -13); g.stroke(); } else if (i === 2) { bo(0, 16, 26, 11); bo(0, 4, 26, 11, C); g.strokeStyle = "#1E8C5C"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(0, 18); g.stroke(); } else if (i === 3) { rond(g, C, 0, 1, 15); g.strokeStyle = N; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.moveTo(0, 1); g.lineTo(0, -8); g.moveTo(0, 1); g.lineTo(9 * Math.cos(u * 6.28), 1 + 9 * Math.sin(u * 6.28)); g.stroke(); } else { bo(-4, 18, 24, 9); g.save(); g.translate(9, 8); g.rotate(0.3 + 0.5 * u); bo(0, 0, 24, 9, C); g.restore(); }
        g.restore(); texte(g, a, 100, y - 11, 16.5, N, "left"); g.font = "800 12.5px " + POLICE; g.fillStyle = "#4A3A86"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(b, 100, y + 11, 230); });
      pave(g, N, 70, 502, 220, 42, 21); texte(g, ficheT < 0.6 ? "…" : tactile ? "Touchez pour jouer" : "Cliquez pour jouer", 180, 524, 16.5, Y);
    }
    // Le premier geste du palan piloté : un doigt montre le trajet, jusqu'à ce que le joueur ait essayé.
    function dGeste() { if (geste || !s.charge || fiche || clos) return; const g = ctx, u = calme ? 0.6 : (horl * 0.42) % 1, x0 = 180 + s.cote * 90, x = mel(x0, 180, doux(u * 1.8)), y = 420 + 70 * doux((u - 0.5) * 2.2); g.save(); g.globalAlpha = u > 0.9 ? (1 - u) * 10 : 0.95; g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; g.setLineDash([3, 6]); g.beginPath(); g.moveTo(x0, 420); g.lineTo(180, 420); g.lineTo(180, 490); g.stroke(); g.setLineDash([]); rond(g, "rgba(255,255,255,.3)", x, y, 22); rond(g, C, x, y, 12); g.strokeStyle = N; g.lineWidth = 2.4; g.stroke(); g.restore(); bandeau(tactile ? "Glissez, descendez, levez le doigt" : "Glissez à la souris, ou flèches et Espace", H - 27); }
    const bandeau = (t, y) => { const g = ctx; g.fillStyle = "rgba(20,6,60,.88)"; g.beginPath(); g.roundRect(30, y - 17, 300, 34, 17); g.fill(); g.font = "800 13.5px " + POLICE; g.fillStyle = Y; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 180, y + 0.5, 282); };

    /* ----- les commandes ----- */
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const passerFiche = () => { if (fiche && ficheT > 0.6) { fiche = false; vib("ok"); } };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (fiche) return passerFiche(); if (clos || prise) return; if (!pilote) { lacher(s); return; } if (!s.charge) return; const q = pos(e); prise = { id: e.pointerId, x: q[0], y: q[1], x0: q[0], y0: q[1], t: performance.now(), b: s.charge, course: 0 }; };
    const glisse = e => { if (!prise || e.pointerId !== prise.id) return; e.preventDefault(); const q = pos(e); if (s.charge !== prise.b) return; const dx = q[0] - prise.x, dy = q[1] - prise.y; prise.course += Math.hypot(dx, dy); prise.x = q[0]; prise.y = q[1]; if (prise.course > 6) { geste = true; guider(s, dx * 1.25, dy * 1.15); } };
    // Un toucher bref ne lâche rien : il faut avoir guidé la charge.
    const leve = e => { if (!prise || e.pointerId !== prise.id) return; const q = prise; prise = null; if (!clos && s.charge === q.b && q.course > 14 && performance.now() - q.t > 160) lacher(s); };
    const annule = e => { if (prise && e.pointerId === prise.id) prise = null; };
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, tir = k === " " || k === "Spacebar" || k === "Enter"; if (!tir && !KT[k]) return; e.preventDefault(); if (fiche) { if (!e.repeat) passerFiche(); return; } if (clos || e.repeat) return; if (tir || !pilote && k === "ArrowDown") { if (!pilote || geste) lacher(s); } else if (pilote) { touches[k] = 0.0001; geste = true; } };
    const relache = e => { delete touches[e.key]; }, lache = () => { for (const k in touches) delete touches[k]; prise = null; }, non = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", non); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relache); window.addEventListener("blur", lache);
    const retirerEcoutes = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", non); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relache); window.removeEventListener("blur", lache); };
    const auClavier = dt => { for (const k in touches) { touches[k] += dt; const v = (touches[k] < 0.16 ? 60 : 200) * dt; guider(s, KT[k][0] * v, KT[k][1] * v); } };

    /* ----- une image ----- */
    function dessiner(dt) {
      const rm = DEFINITION[ALLEGE.cran]; if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * rm)); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = L.sol[2]; ctx.fillRect(0, 0, W, H); return; } if (r !== rDecor) { decor = peindreLieu(L, r); faces.clear(); rDecor = r; vign = null; imgs = cumul = 0; avant = 0; }
      const viseCam = Math.max(0, s.hautVu - 262); cam += (viseCam - cam) * Math.min(1, dt * 4); affH += (Math.max(0, s.haut) - affH) * Math.min(1, dt * 9); grandi = Math.min(1, grandi + dt * 6);
      if (s.charge) { const b = s.charge; aller(b, chargeX(s), chargeY(s) - b.bas, angleCharge(s)); }
      ctx.fillStyle = L.sol[2]; ctx.fillRect(0, 0, W, H); ctx.save(); if (tremble > 0.02 && !calme) ctx.translate(Math.sin(horl * 71) * tremble * 3.4, Math.cos(horl * 59) * tremble * 2.6);
      fond(); eclairages(); ctx.save(); if (s.houle) { ctx.translate(180, yE(0)); ctx.rotate(s.houle); ctx.translate(-180, -yE(0)); }
      // L'ombre de la tour, portée sur le décor.
      const B0 = s.m.corps.filter(b => b.im), ox = -L.cote * 26, oy = 14; ctx.fillStyle = voile(L.ombre[0], L.ombre[1] * 0.8); ctx.beginPath(); for (const b of B0) silhouette(b, ox, oy); ctx.fill();
      appuis(); B0.sort((a, b) => a.y - b.y); const op = b => b.dans > 0.7 ? borne((1.1 - b.dans) / 0.4, 0, 1) : 1; for (const b of B0) flancs(b, FLANC[b.t], op(b) * (CLAIR[b.t] || 1)); for (const b of B0) devant(b, null, b.lot - 1, op(b)); if (B0.some(b => b.t === "croix") && !calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const b of B0) if (b.t === "croix") lueur(ctx, b.x, yE(b.y), s.reussi ? 190 : 80, "#3CE49C", 0.75); ctx.restore(); }
      if (envol) { envol.t += dt; const v = 40 + 900 * envol.t; for (const b of envol.T) aller(b, b.x, b.y + v * dt, b.a); if (envol.t > 1.1) envol = null; else { const o = borne((1.1 - envol.t) * 3, 0, 1); for (const b of envol.T) flancs(b, FLANC[b.t], o * (CLAIR[b.t] || 1)); for (const b of envol.T) devant(b, null, b.lot - 1, o); } }   // la tour livrée s'envole
      repere(); ctx.restore(); ligneBut();
      for (const a of anneaux) { const u = a.t / 0.55; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = a.c; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(a.x, yE(a.y), a.w * (0.5 + (calme ? 0.15 : 0.75 * u)), 7 + (calme ? 2 : 20 * u), 0, 0, 6.3); ctx.stroke(); ctx.restore(); }
      if (eclat > 0.02 && lourd()) { ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(ctx, 180, yE(s.hautVu), 260, eclatC, 0.5 * eclat); ctx.restore(); }
      meteoVue(); palan(); for (const q of parts) { ctx.save(); ctx.globalAlpha = borne((q.d - q.t) * 3, 0, 1) * (q.f === 4 ? 0.4 : 1); ctx.translate(q.x, yE(q.y)); ctx.rotate(q.r + q.w * q.t); ctx.fillStyle = q.c; if (q.f === 4) { ctx.beginPath(); ctx.arc(0, 0, q.e * (1 + 1.6 * q.t), 0, 6.3); ctx.fill(); } else if (q.f === 5) { ctx.beginPath(); ctx.moveTo(-5 * q.e, 0); ctx.lineTo(2, -3 * q.e); ctx.lineTo(4 * q.e, 3); ctx.fill(); } else if (q.f === 0) { ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.3); ctx.fill(); } else if (q.f === 1) { pave(ctx, q.c, -5, -2, 10, 4, 2); pave(ctx, C, 0, -2, 5, 4, 2); } else ctx.fillRect(-3, -2, 6, 4); ctx.restore(); }
      air(dt); if (L.sombre) { ctx.save(); const g = ctx.createRadialGradient(180, yE(s.hautVu) + 40, 70, 180, yE(s.hautVu) + 60, 330); g.addColorStop(0, "rgba(4,4,24,0)"); g.addColorStop(1, "rgba(4,4,24," + (s.reussi ? 0.3 : L.sombre) + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      if (!vign) { vign = ctx.createRadialGradient(180, 300, 210, 180, 310, 430); vign.addColorStop(0, "rgba(" + L.vig + ",0)"); vign.addColorStop(1, "rgba(" + L.vig + ",.6)"); } ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H); ctx.restore();
      if (alerte > 0) { const q = ctx.createRadialGradient(180, 320, 190, 180, 320, 400); q.addColorStop(0, "rgba(220,40,20,0)"); q.addColorStop(1, "rgba(220,40,20," + 0.5 * alerte + ")"); ctx.fillStyle = q; ctx.fillRect(0, 0, W, H); } if (ral > 0) { const q = Math.min(1, ral * 4, (1.05 - ral) * 8); pave(ctx, "rgba(8,2,30,.8)", 0, HAUT, W, 12 * q); pave(ctx, "rgba(8,2,30,.8)", 0, H - 12 * q, W, 12 * q); }
      toise(); tableau(); ctx.lineJoin = "round"; for (const b of bulles) { const v = b.t / 1.25; ctx.save(); ctx.globalAlpha = v > 0.7 ? (1 - v) / 0.3 : Math.min(1, b.t * 12); const e = calme ? 1 : 1 + 0.35 * Math.max(0, 1 - b.t * 7); ctx.translate(b.x, b.fixe || Math.max(HAUT + 40, yE(b.y) - (calme ? 0 : 26 * v))); ctx.scale(e, e); ctx.font = "800 " + b.px + "px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const l = ctx.measureText(b.m).width, k = Math.min(1, 320 / l); ctx.scale(k, k); ctx.strokeStyle = "rgba(27,5,80,.95)"; ctx.lineWidth = b.px * 0.32; ctx.strokeText(b.m, 0, 0); ctx.fillStyle = b.c; ctx.fillText(b.m, 0, 0); ctx.restore(); }
      const c = clos ? 0 : L.etages.reduce((a, q, i) => cam >= q[0] ? i : a, 0); if (c > etage) { etage = c; bulle(180, null, L.etages[c][1], "#E4DCFA", 17, H - 66); }
      dGeste(); if (!fiche && !clos && conseilT < 5 && p.conseil && s.st.colis < 1) { ctx.globalAlpha = Math.min(1, conseilT * 4, (5 - conseilT) * 3); bandeau(p.conseil, HAUT + 112); ctx.globalAlpha = 1; }
      if (clos) { const L0 = s.primes || [], dh = L0.length * 21, v = calme ? 1 : doux(tFin / 0.3), t = s.reussi ? "Tour libérée !" : s.mort ? "Trop de chutes" : s.epuise ? "Plus de colis" : "Temps écoulé"; ctx.globalAlpha = v; ctx.fillStyle = "rgba(18,3,58,.93)"; ctx.beginPath(); ctx.roundRect(44, 236, 272, 98 + dh, 22); ctx.fill(); L0.forEach((q, i) => { if (i >= vuP) return; texte(ctx, q[0], 64, 332 + i * 21, 13.5, C, "left"); texte(ctx, "+ " + q[1], 296, 332 + i * 21, 14, Y, "right"); }); ctx.strokeStyle = s.reussi ? "#7BE0B0" : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, t, 180, 270, 26, s.reussi ? "#7BE0B0" : O); texte(ctx, p.nb ? pl(s.reussi ? p.nb : s.nb || 0, "colis", "colis") + " sur le fléau" : metres(s.reussi ? st0() : s.haut) + " m pour " + metres(p.but) + " m", 180, 304, 17, C); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }
    const st0 = () => Math.max(s.haut, s.st.hauteur + s.sol0);
    function finir() {
      clos = true; prise = null; vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = []; if (!s.reussi) d.push(s.mort ? "trop de chutes" : s.epuise ? "plus de colis en stock" : "temps écoulé"); d.push(p.nb ? pl(st.colis, "colis posé", "colis posés") : "tour de " + metres(st.hauteur + s.sol0) + " m"); if (!p.nb) d.push(pl(st.colis, "colis", "colis")); if (st.axe) d.push(st.axe + " dans l'axe"); if (st.serie > 2) d.push("série de " + st.serie); if (s.incidents) d.push(pl(s.incidents, "incident", "incidents")); else if (s.reussi) d.push("aucun incident"); if (s.reussi) d.push("pour gagner plus : " + (s.incidents ? "aucune chute" : st.axe < 0.7 * st.colis ? "posez pile dans l'axe" : st.serie < 0.7 * st.colis ? "ne cassez pas la série" : "enchaînez plus vite"));
      minuterie = setTimeout(() => { arret(); liberer(); retirerEcoutes(); dire(score(s)); opt.onFin({ reussi: s.reussi, score: score(s), detail: d.join(", ").replace(/^./, c => c.toUpperCase()), stats: Object.assign({}, st) }); }, s.reussi ? 2300 : 1500);
    }
    let vue = -1; const dire = (v, e) => { e = Math.floor((e || v) / 10) * 10; if (v === direct && e === vue) return; direct = v; vue = e; if (opt.onScore) try { opt.onScore(Math.min(v, 3000 * p.coef), e); } catch (e) {} };
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins. Si l'image n'y gagne rien (téléphone bridé), le cran est rendu.
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul; imgs = cumul = 0; if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const arret = boucle(borneDt => {
      // Temps réel, et non le pas borné à 50 ms de la boucle commune : sous 20 images par seconde, la partie ralentirait.
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : borneDt, dt = d > 0.5 ? borneDt : d; avant = ici; cadence(d); horl += dt; ral = Math.max(0, ral - dt);
      if (fiche) ficheT += dt; else if (decor) {
        const lent = ral > 0 ? 0.42 : 1; if (!clos) { conseilT += dt; auClavier(dt); pas(s, dt * lent); for (const e of s.evts) { if (JOUE[e.k]) JOUE[e.k](e); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.k === "pose" && e.axe ? "axe" : e.k, { combo: s.serie }); } s.evts.length = 0; if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ chrono: s.fini || s.reussi || !(s.reste > 0) ? 99 : s.reste }); dire(coeur.avantPrimes(s), coeur.enVue(s)); if (s.fini) finir(); } else { tFin += dt; physiqueSeule(dt); while (vuP < (s.primes || []).length && (calme || tFin > 0.35 + vuP * 0.4)) { const v = s.primes[vuP++][1]; plus += v; vib("tic"); dire(direct + v, coeur.enVue(s)); } }
      }
      eclat = Math.max(0, eclat - dt * 1.9); tremble = Math.max(0, tremble - dt * 3); alerte = Math.max(0, alerte - dt * 1.2); for (const q of parts) { q.t += dt; q.vy -= (q.f === 4 ? 0 : 330) * dt; q.vx *= 1 - Math.min(0.9, (q.f === 4 ? 4 : 1.2) * dt); q.x += q.vx * dt; q.y += q.vy * dt; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].d) parts.splice(i, 1); for (const q of bulles) q.t += dt; for (let i = bulles.length - 1; i >= 0; i--) if (bulles[i].t > 1.25) bulles.splice(i, 1); for (const q of anneaux) q.t += dt; while (anneaux.length && anneaux[0].t > 0.55) anneaux.shift();
      dessiner(dt);
    });
    // Partie finie : les chutes en cours vont à leur terme derrière le panneau, sans plus rien compter.
    let resteF = 0; const physiqueSeule = dt => { if (s.fleau || p.roule || p.final && s.reussi) return; resteF += Math.min(dt, 0.05); while (resteF >= PAS) { resteF -= PAS; physique(s.m); for (const b of s.m.corps) if (b.im && b.y < 0 && !b.dans) b.dans = 0.1; } };
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirerEcoutes(); }; stop.partie = s; stop.allege = ALLEGE; stop.vue = () => ({ plus, score: direct, cam, ral, geste }); return stop;            // pour le banc d'essai seulement
  }

  /* ================= Les règles illustrées ================= */
  // Des scènes de 160 x 120 faites avec les vrais lieux, les vrais colis et le vrai moteur : chaque chute est simulée une fois (film), puis rejouée en boucle.
  // Repère d'une scène : x = 0 au milieu, y vers le haut depuis le sol, en unités du jeu ; E : échelle.
  const REGLES = (() => {
    const LR = 160, HR = 120, SOLR = 103, reserve = new Map(), garde = (cle, f) => { if (!reserve.has(cle)) reserve.set(cle, f()); return reserve.get(cle); };
    const objet = (t, w, h, dens) => garde("o" + t + w + "/" + h + "/" + dens, () => colis({ t, w, h, dens })), socle = (t, w, h) => garde("s" + t + w + "/" + h, () => Object.assign(solide([rect(w, h)], { fixe: 1, mu: 0.8 }), { t, l: w, h }));
    const visage = (b, i, nl) => garde("v" + b.t + b.l + "/" + b.h + "/" + i + nl + logoOk(), () => faire(b, b.t, i, LIEUX[nl], 2));
    // Le lieu, vu en entier, peint une fois.
    const fondDe = (nl, cam) => garde("f" + nl + cam, () => { const L = LIEUX[nl], k = 2.4, e = LR / W, q = toile(LR * k, HR * k), g = q.getContext("2d"); g.lineJoin = g.lineCap = "round"; for (const [nom, par, g0] of [["loin", LOIN, 21], ["pres", PRES, 57]]) { g.setTransform(k * e, 0, 0, k * e, 0, k * (SOLR + cam * par * e)); g.save(); L[nom](g, hasard(g0), -(SOL + CAM_MAX * par)); g.restore(); } g.setTransform(k, 0, 0, k, 0, 0); if (!cam) g.drawImage(peindreSol(L, 1.2), 0, SOLR - 14, LR, 124 * e); pave(g, "rgba(20,8,60,.26)", 0, 0, LR, HR); lueur(g, 80, 66, 90, L.lum, 0.3); return q; });
    // Un film : corps = [t, w, h, x, y, { a, vx, ax, i, dens }] ; a : instant du lâcher. Rend, pour chaque instant, la pose de chaque colis (rien avant son lâcher).
    const film = (cle, socles, corps, o) => garde("m" + cle, () => {
      o = o || {}; const g0 = o.pente || 0, m = { corps: [aller(Object.assign(solide([rect(3000, 200)], { fixe: 1, mu: 0.7 }), { id: 0 }), 0, -100)], table: new Map(), contacts: [], paires: new Map(), n: 0, gx: MOT.g * Math.sin(g0), gy: -MOT.g * Math.cos(g0) }, P = [];
      socles.forEach(([w, h, x], i) => { const b = aller(solide([rect(w, h)], { fixe: 1, mu: 0.8 }), x, h / 2); b.id = 90 + i; b.vx = o.vx || 0; m.corps.push(b); }); const B = corps.map(([t, w, h, , , q], i) => Object.assign(colis({ t, w, h, dens: q && q.dens }), { id: i + 1 }));
      for (let k = 0; k <= (o.d || 3) * 120; k++) { corps.forEach(([, , , x, y, q], i) => { const b = B[i]; if (k === Math.round((q && q.a || 0) * 120)) { aller(b, x, y - b.bas + 0.05, 0); b.vx = q && q.vx || 0; b.ax = q && q.ax || 0; m.corps.push(b); } }); physique(m); if (k % 2 === 0) P.push(B.map(b => m.corps.includes(b) ? [b.x, b.y, b.a] : null)); }
      return { corps, P };
    });
    const ici = (F, t) => F.P[Math.max(0, Math.min(F.P.length - 1, Math.round(t * 60)))];

    /* ----- les acteurs ----- */
    function boite(g, nl, b, x, y, a, i, op) { aller(b, x, y, a); if (op !== undefined) g.globalAlpha = op; flancsSur(g, LIEUX[nl], b, b.fixe || !FLANC[b.t] ? (b.t === "palette" ? "#D0A064" : LIEUX[nl].sol[1]) : FLANC[b.t], (op === undefined ? 1 : op) * (CLAIR[b.t] || 1), PROF, v => -v, 82, -250); const q = visage(b, i || 0, nl); g.save(); g.translate(b.x, -b.y); g.rotate(-b.a); g.globalAlpha = op === undefined ? 1 : op; g.drawImage(q.q, q.x, q.y, q.w, q.h); g.restore(); g.globalAlpha = 1; }
    const pied = (g, nl, x, w, h) => { const t = nl === "reserve" || nl === "quai" ? "palette" : "base"; rond(g, "rgba(10,2,40,.4)", x, 4, w / 2 + 14, 7); boite(g, nl, socle(t, w, h), x, h / 2, 0); };
    const jouerFilm = (g, nl, F, t, op, sauf) => { const P = ici(F, t); F.corps.map((c, i) => [P[i], c, i]).filter(q => q[0] && !(sauf && sauf(q[2]))).sort((a, b) => a[0][1] - b[0][1]).forEach(([p, c, i]) => boite(g, nl, objet(c[0], c[1], c[2], c[5] && c[5].dens), p[0], p[1], p[2], i, c[5] && c[5].a ? op : 1)); };
    // Le palan : chariot sur son rail, câble, pince. o.b : le colis tenu, y : son dessous ; ouvert : pince vide.
    function palanR(g, nl, haut, x, y, b, i, op, dx) {
      op = op === undefined ? 1 : op; const X = x + (dx || 0), w = b ? (b.t === "croix" ? b.l * 0.18 : b.t === "glaciere" ? b.l / 2 - 8 : Math.min(b.l / 2, 60)) : 30, h = b ? b.h : 0, yy = y + h + 9; pave(g, "#4A3A8C", -400, -haut - 5, 800, 10); pave(g, "#B4A6F0", -400, -haut - 5, 800, 3); g.globalAlpha = op; ligne(g, "rgba(20,6,50,.9)", 4.6, x, -haut + 6, X, -yy); ligne(g, "#E4DCFA", 2, x, -haut + 6, X, -yy);
      g.fillStyle = O; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 22, -haut - 9, 44, 19, 6); g.fill(); g.stroke(); macaron(g, x, -haut, 7.5); if (b) boite(g, nl, b, X, y - b.bas, 0, i, op); g.globalAlpha = op; g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.roundRect(X - w - 5, -yy, 2 * w + 10, 8, 3); g.fill(); g.stroke(); for (const c of [-1, 1]) { g.beginPath(); g.roundRect(X + c * (w + 2) - 3, -yy + 3, 6, b ? Math.min(24, h * 0.5 + 8) : 18, 2); g.fill(); g.stroke(); } g.globalAlpha = 1;
    }
    // Le doigt, en pixels de la carte : clair, cerclé de violet ; plus petit, avec une onde, quand il appuie. T : sa trace.
    function doigt(g, x, y, appui, T, op) {
      g.save(); g.globalAlpha = op === undefined ? 1 : op; if (T) { g.setLineDash([1, 6]); g.lineCap = "round"; ligne(g, "rgba(24,6,58,.75)", 6, ...T); ligne(g, C, 3.4, ...T); g.setLineDash([]); } if (appui) { g.strokeStyle = "#7B3FE4"; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 13.5, 0, 6.3); g.stroke(); g.strokeStyle = C; g.lineWidth = 2.4; g.stroke(); } const r = appui ? 8 : 11; rond(g, "rgba(20,6,60,.35)", x + 1, y + (appui ? 1.5 : 4), r + 1.5); rond(g, C, x, y, r); g.strokeStyle = "#7B3FE4"; g.lineWidth = 3.6; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); g.restore();
    }
    const LENT = 0.62;   // les chutes de la moitié droite passent au ralenti, comme dans le jeu
    const leve = (t, a, b) => t >= a && t < b;
    function verdict(g, x, y, bon, t) { if (t < 0) return; const e = 0.6 + 0.4 * doux(t / 0.18); g.save(); g.translate(x, y); g.scale(e, e); rond(g, C, 0, 0, 11.5); rond(g, bon ? "#1B8F58" : "#D2321E", 0, 0, 9.6); g.lineCap = g.lineJoin = "round"; if (bon) ligne(g, C, 3.2, -4.8, 0.4, -1.2, 4.2, 5, -3.8); else { ligne(g, C, 3.2, -3.8, -3.8, 3.8, 3.8); ligne(g, C, 3.2, 3.8, -3.8, -3.8, 3.8); } g.restore(); }
    const vie = (g, x, y, on, k) => { g.save(); g.translate(x, y); g.scale(k || 1, k || 1); g.fillStyle = on ? "#E0AC68" : "#5A4C84"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.roundRect(-7, -6, 14, 12, 2.4); g.fill(); g.stroke(); if (on) { pave(g, "#FFF4D8", -6, -1.4, 12, 2.8); rond(g, ROUGE, 0, 0, 2.4); } else { ligne(g, "#FF8A6A", 2.6, -6, -6, 6, 6); ligne(g, "#FF8A6A", 2.6, 6, -6, -6, 6); } g.restore(); };
    const fleche = (g, c, x0, y0, x1, y1, e) => { const a = Math.atan2(y1 - y0, x1 - x0), r = e * 2.4; g.lineCap = "round"; ligne(g, "rgba(24,6,58,.8)", e + 2.6, x0, y0, x1, y1); ligne(g, c, e, x0, y0, x1, y1); poly(g, c, x1 + Math.cos(a) * r, y1 + Math.sin(a) * r, x1 + Math.cos(a + 2.2) * r, y1 + Math.sin(a + 2.2) * r, x1 + Math.cos(a - 2.2) * r, y1 + Math.sin(a - 2.2) * r); };
    const axe = (g, x, y0, y1, c) => { g.setLineDash([6, 5]); ligne(g, "rgba(24,6,58,.6)", 5, x, -y0, x, -y1); ligne(g, c || "#8CF5C0", 2.6, x, -y0, x, -y1); g.setLineDash([]); };

    /* ----- la mise en scène ----- */
    const scene = (g, nl, E, f, o) => { o = o || {}; g.drawImage(fondDe(nl, o.cam || 0), 0, 0, LR, HR); g.save(); g.beginPath(); g.rect(0, 0, LR, HR); g.clip(); g.translate(LR / 2 + (o.x || 0), o.y || SOLR); g.scale(E, E); g.lineJoin = "round"; f(g); g.restore(); };
    // Deux moitiés : à gauche ce qu'il faut faire, à droite ce qu'il ne faut pas faire.
    const deux = (g, nl, E, bon, non, o) => { g.drawImage(fondDe(nl, o && o.cam || 0), 0, 0, LR, HR); for (const [x, f] of [[0, bon], [80, non]]) { g.save(); g.beginPath(); g.rect(x, 0, 80, HR); g.clip(); if (x) pave(g, "rgba(60,8,30,.3)", 80, 0, 80, HR); g.translate(x + 40, o && o.y || SOLR); g.scale(E, E); g.lineJoin = "round"; f(g); g.restore(); } pave(g, C, 78.8, 0, 2.4, HR); };
    const fin = (t, T) => borne((T - t) / 0.25, 0, 1);
    function manche(g, x, y, f, s) { g.save(); g.translate(x, y); pave(g, C, -1.6, -13, 3.2, 40, 1.5); rond(g, Y, 0, -14, 3.4); g.translate(0, -8); g.rotate(mel(1.35, 0.04, f)); for (let i = 0; i < 5; i++) { const o = Math.sin(s * 9 - i * 1.1) * f * i * 0.7; g.fillStyle = i % 2 ? C : O; g.beginPath(); g.moveTo(i * 7.4, -7 + i * 0.7 + o); g.lineTo(i * 7.4 + 7.8, -6.3 + i * 0.7 + o); g.lineTo(i * 7.4 + 7.8, 6.3 - i * 0.7 + o); g.lineTo(i * 7.4, 7 - i * 0.7 + o); g.fill(); } g.restore(); }
    // La balance : fléau penché de a, colis rangés de chaque côté : [t, w, h, dens, i], du bas vers le haut.
    function balance(g, nl, a, G, D, kg) {
      rond(g, "rgba(0,14,20,.45)", 0, 6, 96, 11); pave(g, "#0B2C34", -66, -10, 132, 16, 5); g.fillStyle = deg(g, -30, 0, 30, 0, ["#7C5C24", "#F4DC94", "#C99A3C", "#6C4C18"]); g.beginPath(); g.moveTo(-28, -9); g.quadraticCurveTo(-8, -18, -6, -74); g.lineTo(6, -74); g.quadraticCurveTo(8, -18, 28, -9); g.fill();
      const dg = Math.abs(a) > 0.05; rond(g, "#F4FBF6", 0, -34, 25); g.strokeStyle = "#0B2C34"; g.lineWidth = 2.4; g.beginPath(); g.arc(0, -34, 25, 0, 6.3); g.stroke(); for (const [u, v, c] of [[-1.3, -0.5, "#F08A6A"], [-0.5, 0.5, "#5CCB92"], [0.5, 1.3, "#F08A6A"]]) { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(0, -34, 19, -1.571 + u, -1.571 + v); g.stroke(); } ligne(g, dg ? ROUGE : N, 3.6, 0, -34, Math.sin(a * 6) * 19, -34 - Math.cos(a * 6) * 19); rond(g, "#C99A3C", 0, -34, 4.5);
      g.save(); g.translate(0, -74); g.rotate(a); g.fillStyle = deg(g, 0, -5, 0, 6, ["#FFF0B8", "#D9AC4C", "#8C6420"]); g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.roundRect(-143, -5, 286, 11, 3); g.fill(); g.stroke(); for (const [X, P] of [[-88, G], [88, D]]) { let y = 5; for (const [t, w, h, dens, i, dy] of P) { const b = objet(t, w, h, dens); boite(g, nl, b, X, y - b.bas + (dy || 0), dy ? a : 0, i); if (kg) { g.fillStyle = "rgba(20,6,60,.92)"; g.beginPath(); g.roundRect(X - 17, -y - h / 2 - 12 - (dy || 0), 34, 24, 11); g.fill(); texte(g, b.kg, X, -y - h / 2 + 0.8 - (dy || 0), 20, Y); } y += h; } } g.restore(); rond(g, "#6C4C18", 0, -74, 8); rond(g, "#FFE9A8", -1, -75, 5);
    }

    /* ----- les cartes ----- */
    const carte = (titre, texte, T, dessin, o) => { const f = (g, L, H, s) => dessin(g, ((s % T) + T) % T, s); return { titre, texte, dessin: f, o }; };
    const lignes = (g, y, c, u) => { g.setLineDash(u >= 1 ? [] : [10, 6]); ligne(g, "rgba(24,6,58,.7)", 7, -200, -y, 200, -y); ligne(g, c, 4, -200, -y, 200, -y); g.setLineDash([]); };
    const eclats = (g, x, y, t, n) => { if (t < 0 || t > 1.6) return; const h = hasard(n); for (let i = 0; i < 16; i++) { const a = h() * 3.14, v = 60 + h() * 170, e = 5 + h() * 8, X = x + Math.cos(a) * v * Math.min(t, 0.9), Y0 = Math.max(0, y + Math.sin(a) * v * t - 330 * t * t), r = h() * 6 + Math.min(t, 0.7) * 6; g.save(); g.translate(X, -Y0 - 3); g.rotate(r); g.globalAlpha = borne((1.6 - t) * 3, 0, 1); poly(g, ["#E8FFFA", "#8CE8DC", VERRES[i % 4]][i % 3], -e, 0, e * 0.4, -e * 0.7, e * 0.8, e * 0.5); g.restore(); } };
    const K = {
      lacher: () => carte("Touchez pour lâcher", "Touchez l'écran (ou Espace) : le colis tombe.", 3.2, (g, t) => {
        const nl = "reserve", F = film("lacher", [[150, 18, 0]], [["carton", 88, 36, 0, 18], ["etui", 80, 34, 0, 118, { a: 1 }]]), x = -78 * Math.cos(Math.min(t, 2) * 1.571), op = fin(t, 3.2);
        scene(g, nl, 0.56, g => { pied(g, nl, 0, 150, 18); jouerFilm(g, nl, F, t, op); palanR(g, nl, 174, x, t < 1 ? 118 : 152, t < 1 ? objet("etui", 80, 34) : null, 1, Math.min(op, t * 5)); if (t < 0.95) fleche(g, C, x + 52, -100, x + 74, -100, 4); });
        doigt(g, 132, 82, leve(t, 0.95, 1.4)); verdict(g, 22, 82, true, leve(t, 1.5, 2.95) ? t - 1.5 : -1);
      }),
      milieu: () => carte("Visez le milieu", "Au milieu, ça tient. Au bord, ça tombe : une vie perdue.", 3, (g, t) => {
        const nl = "reserve", A = film("mil", [[130, 18, 0]], [["carton", 88, 36, 0, 18], ["etui", 84, 34, 0, 130, { a: 0.1 }]]), B = film("bord", [[100, 18, -38]], [["carton", 84, 36, -38, 18], ["etui", 80, 34, 8, 124, { a: 0.05 }]]), op = fin(t, 3);
        deux(g, nl, 0.43, g => { pied(g, nl, 0, 130, 18); jouerFilm(g, nl, A, t, op); axe(g, 0, 0, 190); }, g => { pied(g, nl, -38, 100, 18); jouerFilm(g, nl, B, t * LENT, op); axe(g, -38, 0, 170, "#FFB08A"); });
        verdict(g, 14, 14, true, t - 0.7); verdict(g, 94, 14, false, t - 0.7); vie(g, 131, 13, true); vie(g, 149, 13, t < 1.1, 1.1);
      }),
      ligne: () => carte("Montez à la ligne", "Tenez la pile à la ligne rouge un court instant.", 3.2, (g, t) => {
        const nl = "reserve", F = film("ligne", [[150, 18, 0]], [["carton", 88, 36, 2, 18], ["etui", 80, 34, -3, 54], ["carton", 84, 36, 1, 158, { a: 0.15 }]]), op = fin(t, 3.2), u = borne((t - 0.7) / 1.1, 0, 1), c = u >= 1 ? "#5CF0A8" : u > 0 ? "#FFE27A" : "#FF6A4A";
        scene(g, nl, 0.58, g => { pied(g, nl, 0, 150, 18); jouerFilm(g, nl, F, t, op); lignes(g, 118, c, u); fleche(g, C, -92, -34, -92, -94, 5); });
        g.strokeStyle = "rgba(24,6,58,.85)"; g.lineWidth = 9; g.beginPath(); g.arc(136, 58, 12, 0, 6.3); g.stroke(); g.strokeStyle = "#8CF5C0"; g.lineWidth = 6; g.beginPath(); g.arc(136, 58, 12, -1.571, -1.571 + 6.283 * u); g.stroke(); if (u >= 1) verdict(g, 136, 58, true, t - 1.8);
      }),
      lourds: () => carte("Centrez les lourds", "Un colis lourd posé au bord renverse toute la pile.", 3, (g, t) => {
        const nl = "quai", P = [["glaciere", 84, 38, 0, 18], ["carton", 80, 34, 0, 56]], A = film("lo1", [[130, 18, 0]], [...P, ["caisse", 84, 42, 0, 150, { a: 0.1, i: 1 }]]), B = film("lo2", [[92, 18, -44]], [["glaciere", 80, 38, -44, 18], ["carton", 78, 34, -22, 56], ["caisse", 80, 42, 14, 138, { a: 0.05 }]]), op = fin(t, 3);
        deux(g, nl, 0.43, g => { pied(g, nl, 0, 130, 18); jouerFilm(g, nl, A, t, op); }, g => { pied(g, nl, -44, 92, 18); jouerFilm(g, nl, B, t * LENT, op); }); verdict(g, 14, 14, true, t - 0.7); verdict(g, 94, 14, false, t - 0.7);
      }),
      serie: () => carte("Enchaînez les milieux", "Trois colis bien posés de suite : 3 secondes de plus.", 3.2, (g, t) => {
        const nl = "quai", F = film("serie", [[146, 18, 0]], [["bac", 86, 30, 0, 90, { a: 0.02 }], ["carton", 82, 30, 0, 125, { a: 0.35 }], ["etui", 80, 30, 0, 160, { a: 0.68 }]]), op = fin(t, 3.2), n = [0.35, 0.68, 1.02].filter(a => t > a).length;
        scene(g, nl, 0.62, g => { g.translate(-46, 0); pied(g, nl, 0, 146, 18); jouerFilm(g, nl, F, t, op); axe(g, 0, 0, 150); });
        for (let i = 0; i < 3; i++) { const on = i < n; rond(g, "rgba(24,6,58,.85)", 106 + i * 19, 32, 9); rond(g, on ? "#1B8F58" : "#6A5C94", 106 + i * 19, 32, 7); if (on) ligne(g, C, 2.6, 102.6 + i * 19, 32.4, 105 + i * 19, 35, 109.6 + i * 19, 29); }
        const v = borne((t - 1.02) / 0.15, 0, 1); g.save(); g.translate(125, 70); g.scale(0.85 + 0.15 * v, 0.85 + 0.15 * v); rond(g, N, 0, 0, 21); rond(g, v ? "#8CF5C0" : C, 0, 0, 18); if (v) texte(g, "+ 3 s", 0, 1, 14, N); else { ligne(g, N, 3, 0, -11, 0, 0, 8, 4); } g.restore();
      }),
      glisser: () => carte("Glissez, puis lâchez", "Glissez pour guider et descendre, relâchez pour poser.", 3.4, (g, t) => {
        const nl = "pesee", h = doux(t / 0.7), v = doux((t - 0.7) / 0.75), pose = t > 1.55, a = pose ? -0.1 * (1 - doux((t - 1.55) / 0.5)) : -0.1, x = mel(4, 86, h), y0 = 74 + 5 + 0.1 * 88, y = mel(134, y0, v), b = objet("carton", 66, 34), op = fin(t, 3.4);
        scene(g, nl, 0.53, g => { g.translate(-14, 0); balance(g, nl, a, [["etui", 66, 34, undefined, 0]], pose && op > 0.5 ? [["carton", 66, 34, undefined, 1]] : []); if (!pose) palanR(g, nl, 184, x, y, b, 1, Math.min(1, t * 6)); else palanR(g, nl, 184, x, mel(y0 + 40, 134, doux((t - 1.55) / 0.6)), null, 0, op); });
        const X = mel(104, 144, h), Y1 = mel(66, 100, v); doigt(g, X, Y1, leve(t, 0.05, 1.55), [104, 66, 144, 66, 144, 100], op); verdict(g, 16, 17, true, leve(t, 1.95, 3.2) ? t - 1.95 : -1);
      }),
      equilibre: () => carte("Équilibrez le fléau", "Autant de kilos à gauche qu'à droite, et rien ne tombe.", 3.2, (g, t) => {
        const nl = "pesee", dy = Math.max(0, 70 - 450 * Math.max(0, t - 0.15) ** 2), u = borne((t - 0.54) / 0.45, 0, 1), a = -0.12 * (1 - doux(u)) * (t > 3 ? 1 : 1);
        scene(g, nl, 0.52, g => { balance(g, nl, a, [["carton", 66, 32, 1.05, 0], ["etui", 66, 32, 1.05, 1]], [["caisse", 70, 38, 1.63, 2, dy]], true); if (u >= 1) { g.setLineDash([8, 6]); ligne(g, "#5CF0A8", 4, -150, -62, 150, -62); g.setLineDash([]); } }); if (u < 0.6) fleche(g, C, 34, 92, 34, 102, 4); verdict(g, 80, 17, true, t - 1);
      }),
      verre: () => carte("Descendez au ras", "Lâché de haut, le verre casse. Posé au ras, il tient.", 3, (g, t) => {
        const nl = "verre", v = doux(t / 0.85), h0 = 66, y = mel(142, h0, v), pose = t > 0.95, B = film("verre", [[130, 30, 0]], [["caisse", 80, 36, 0, 30], ["coffret", 80, 34, 0, 150, { a: 0.4 }]]), choc = 0.4 + Math.sqrt(2 * 84 / MOT.g), op = fin(t, 3);
        deux(g, nl, 0.46, g => { pied(g, nl, 0, 130, 30); boite(g, nl, objet("caisse", 80, 36), 0, 48, 0, 0); if (pose) { boite(g, nl, objet("coffret", 80, 34), 0, h0 + 17, 0, 1); palanR(g, nl, 208, 0, mel(h0 + 34, 176, doux((t - 0.95) / 0.7)), null, 0, op); } else palanR(g, nl, 208, 0, y, objet("coffret", 80, 34), 1); },
          g => { pied(g, nl, 0, 130, 30); jouerFilm(g, nl, B, t, 1, i => i === 1 && t > choc); palanR(g, nl, 208, 0, t < 0.4 ? 150 : 178, t < 0.4 ? objet("coffret", 80, 34) : null, 1); eclats(g, 0, 78, t - choc, 11); });
        doigt(g, 64, mel(58, 92, v), t < 0.95, [64, 58, 64, 92], op); verdict(g, 14, 14, true, t - 1); verdict(g, 94, 14, false, t - 0.9);
      }),
      vent: (nl, cam) => carte("Lâchez au calme", "La manche à air se lève : attendez. Elle retombe : posez.", 3, (g, t, s) => {
        const B = film("vent", [[96, 24, -42]], [["carton", 80, 38, -42, 24], ["glaciere", 78, 40, -34, 126, { a: 0.3, ax: 620 }]]), A = film("calme", [[120, 24, 0]], [["carton", 80, 38, 0, 24], ["glaciere", 78, 40, 0, 104, { a: 0.65 }]]), op = fin(t, 3);
        deux(g, nl, 0.43, g => { pied(g, nl, 0, 120, 24); jouerFilm(g, nl, A, t, op); if (t < 0.65) palanR(g, nl, 208, 0, 104, objet("glaciere", 78, 40), 1); else palanR(g, nl, 208, 0, 144, null, 0, op); },
          g => { pied(g, nl, -42, 96, 24); jouerFilm(g, nl, B, t * LENT, op); if (t * LENT < 0.3) palanR(g, nl, 208, -58, 126, objet("glaciere", 78, 40), 1, 1, 24); else palanR(g, nl, 208, -58, 166, null, 0, op, 24); for (let i = 0; i < 5; i++) { const u = (s * 0.9 + i * 0.37) % 1, X = mel(-110, 80, u), Y1 = 40 + i * 33; g.globalAlpha = Math.sin(u * 3.14); g.lineCap = "round"; ligne(g, C, 4.5, X, -Y1, X + 34, -Y1); g.globalAlpha = 1; } });
        manche(g, 66, 40, 0, s); manche(g, 121, 33, 1, s); doigt(g, 63, 88, t < 0.65, null, op); verdict(g, 14, 14, true, t - 1); verdict(g, 94, 14, false, t - 0.7);
      }),
      piles: () => carte("Bâtissez deux piles", "Une boîte à gauche, une à droite, à la même hauteur.", 3.2, (g, t) => {
        const nl = "labo", F = film("piles", [[88, 30, -74], [88, 30, 74]], [["carton", 66, 42, -74, 30], ["carton", 66, 42, 74, 30], ["etui", 62, 40, -74, 150, { a: 0.1 }], ["etui", 62, 40, 74, 150, { a: 0.55 }]]), op = fin(t, 3.2), ok = t > 1;
        scene(g, nl, 0.5, g => { pied(g, nl, -74, 88, 30); pied(g, nl, 74, 88, 30); jouerFilm(g, nl, F, t, op); g.setLineDash([8, 7]); if (ok) { ligne(g, "rgba(24,6,58,.7)", 7, -150, -112, 150, -112); ligne(g, "#5CF0A8", 4, -150, -112, 150, -112); } g.setLineDash([]); }); for (const [x, k, a] of [[43, "1", 0.05], [117, "2", 0.5]]) { rond(g, N, x, 107, 11); rond(g, t > a ? Y : "#8C7CC8", x, 107, 9); texte(g, k, x, 107.8, 14, N); } verdict(g, 80, 30, true, t - 1);
      }),
      pont: () => carte("Posez le pont", "Le plateau se lâche au milieu, sur les deux piles.", 3.2, (g, t) => {
        const nl = "labo", F = film("pont", [[88, 30, -72], [88, 30, 72]], [["carton", 66, 42, -72, 30], ["carton", 66, 42, 72, 30], ["plateau", 212, 11, 0, 128, { a: 0.85 }]]), op = fin(t, 3.2), x = -60 * Math.cos(Math.min(t, 1.7) / 0.85 * 1.571);
        scene(g, nl, 0.5, g => { pied(g, nl, -72, 88, 30); pied(g, nl, 72, 88, 30); jouerFilm(g, nl, F, t, op); axe(g, 0, 0, t < 0.85 ? 122 : 70); palanR(g, nl, 192, x, t < 0.85 ? 128 : 139, t < 0.85 ? objet("plateau", 212, 11) : null, 0, Math.min(op, t * 5)); }); doigt(g, 80, 92, leve(t, 0.8, 1.3)); verdict(g, 80, 32, true, t - 1.02);
      }),
      glace: () => carte("Lâchez avant le milieu", "L'élan emporte le colis, et la glace glisse encore.", 3.2, (g, t) => {
        const nl = "froid", vx = 100, x0 = -49, a = 0.8, F = film("glace", [[146, 26, 0]], [["glaciere", 104, 40, 0, 26], ["glace", 78, 38, x0, 106, { a, vx }]]), op = fin(t, 3.2), x = x0 + vx * (Math.min(t, 1.9) - a);
        scene(g, nl, 0.52, g => { pied(g, nl, 0, 146, 26); jouerFilm(g, nl, F, t, op); axe(g, 0, 0, 168); palanR(g, nl, 188, x, t < a ? 106 : 144, t < a ? objet("glace", 78, 38) : null, 1, Math.min(op, t * 5)); if (t > a) { g.setLineDash([2, 8]); g.lineCap = "round"; const P = []; for (let u = 0; u <= 0.3; u += 0.05) P.push(x0 + vx * u, -(125 - 450 * u * u)); P.push(0, -84); ligne(g, "rgba(24,6,58,.8)", 7, ...P); ligne(g, Y, 4.4, ...P); g.setLineDash([]); } fleche(g, C, x0 + 6, -8, -14, -8, 4.6); });
        doigt(g, 138, 80, leve(t, a - 0.05, 1.35)); verdict(g, 20, 84, true, t - 1.7);
      }),
      houle: () => carte("Posez quand c'est plat", "Le pont penche avec la houle : attendez qu'il soit droit.", 3, (g, t, s) => {
        const nl = "navire", A = film("plat", [[128, 24, 0]], [["caisse", 84, 42, 0, 24], ["bac", 80, 36, 0, 104, { a: 0.6 }]]), pente = 0.2, B = film("penche", [[96, 24, -30]], [["caisse", 80, 42, -30, 24], ["bac", 74, 36, -2, 110, { a: 0.1 }]], { pente }), op = fin(t, 3), a = 0.1 * Math.max(0, 1 - t / 0.5);
        const flots = k => { for (let i = 0; i < 3; i++) { g.fillStyle = ["#3C64A8", "#24427F", "#142756"][i]; g.beginPath(); g.moveTo(-10, 122); for (let x = -10; x <= 170; x += 10) g.lineTo(x, 100 + i * 7 + (2 + i) * Math.sin(x * 0.07 + s * 2.1 + i * 1.8)); g.lineTo(172, 122); g.fill(); } };
        const ponton = (g, a, f) => { g.save(); g.rotate(a); g.fillStyle = deg(g, 0, 0, 0, 34, ["#C79A6C", "#7A4E3C", "#3A2240"]); g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.moveTo(-82, 0); g.lineTo(82, 0); g.lineTo(62, 34); g.lineTo(-62, 34); g.closePath(); g.fill(); g.stroke(); f(g); g.restore(); };
        deux(g, nl, 0.43, g => { ponton(g, -a, g => { pied(g, nl, 0, 128, 24); jouerFilm(g, nl, A, t, op); }); if (t < 0.6) palanR(g, nl, 200, 0, 104, objet("bac", 80, 36), 1); else palanR(g, nl, 200, 0, 140, null, 0, op); }, g => ponton(g, pente, g => { pied(g, nl, -30, 96, 24); jouerFilm(g, nl, B, t * LENT, op); }), { y: 94 });
        flots(); pave(g, C, 78.8, 90, 2.4, 30); doigt(g, 64, 82, t < 0.6, null, op); verdict(g, 14, 16, true, t - 0.95); verdict(g, 94, 16, false, t - 0.75);
      }),
      chariot: () => carte("Devancez le chariot", "Il roule : lâchez un peu avant qu'il passe dessous.", 3, (g, t) => {
        const nl = "nuit", vx = 84, X0 = -66, XL = 34, a = 0.78, F = film("chariot", [[140, 34, X0]], [["caisse", 80, 38, X0, 34, { vx }], ["pilulier", 78, 44, XL - 6, 130, { a }]], { vx, d: 2.4 }), op = Math.min(fin(t, 3), t * 5), T = Math.min(t, 1.5), x = X0 + vx * T;
        scene(g, nl, 0.52, g => { g.save(); g.globalAlpha = 0.9; g.setLineDash([7, 6]); g.strokeStyle = "#8CF5C0"; g.lineWidth = 3; g.strokeRect(XL - 70, -72, 140, 72); g.setLineDash([]); g.restore(); g.globalAlpha = op; for (const c of [-1, 1]) { rond(g, "#0A0A1E", x + c * 50, -2, 12); rond(g, "#AEB6E4", x + c * 50, -2, 5.5); } pied(g, nl, x, 140, 34); jouerFilm(g, nl, F, T, op); palanR(g, nl, 190, XL - 6, t < a ? 130 : 168, t < a ? objet("pilulier", 78, 44) : null, 1, op); if (t < 1.45) fleche(g, Y, x + 84, -20, x + 84 + 26, -20, 5); });
        doigt(g, 141, 36, leve(t, a - 0.05, 1.3)); verdict(g, 20, 36, true, t - 1.35);
      }),
      croix: () => carte("Posez la croix", "Ligne atteinte : posez la croix au sommet, en douceur.", 3.2, (g, t) => {
        const nl = "tour", v = doux(t / 0.9), pose = t > 0.95, y = mel(124, 88, v), op = fin(t, 3.2), b = objet("croix", 62, 60);
        scene(g, nl, 0.6, g => { boite(g, nl, objet("carton", 80, 42), 2, -4, 0, 3); boite(g, nl, objet("caisse", 84, 34), -1, 34, 0, 0); boite(g, nl, objet("glaciere", 80, 36), 1, 69 - 0.5, 0, 2); lignes(g, 80, "#5CF0A8", 1); if (pose) { g.save(); g.globalCompositeOperation = "lighter"; lueur(g, 0, -118, 60 + 60 * doux((t - 0.95) / 0.25), "#3CE49C", 0.75 * op); g.restore(); boite(g, nl, b, 0, 87 - b.bas, 0, 0, op); palanR(g, nl, 196, 0, 176, null, 0, op); } else palanR(g, nl, 196, 0, y, b, 0, Math.min(1, t * 6)); }, { cam: 620, y: 122 });
        doigt(g, 134, mel(50, 86, v), t < 0.95, [134, 50, 134, 86], op); verdict(g, 24, 34, true, t - 1.02);
      }),
      serre: nl => carte("Visez plus serré", "Le circuit reprend : colis étroits, plus aucun repère.", 3, (g, t) => {
        const F = film("serre", [[120, 24, 0]], [["carton", 58, 36, 0, 24], ["etui", 54, 34, 0, 60], ["carton", 52, 36, 0, 118, { a: 0.75 }]]), op = fin(t, 3), k = mel(98, 58, doux(t / 0.6));
        scene(g, nl, 0.56, g => { pied(g, nl, 0, 120, 24); jouerFilm(g, nl, F, t, op); g.setLineDash([6, 5]); g.strokeStyle = C; g.lineWidth = 2.6; g.strokeRect(-49, -60, 98, 36); g.strokeRect(-47, -94, 94, 34); g.setLineDash([]); for (const c of [-1, 1]) fleche(g, Y, c * (k / 2 + 34), -60, c * (k / 2 + 16), -60, 5); palanR(g, nl, 178, 0, t < 0.75 ? 118 : 154, t < 0.75 ? objet("carton", 52, 36) : null, 2, Math.min(op, t * 5)); }); verdict(g, 134, 30, true, t - 1.02);
      }),
      vies: nl => carte("Gardez vos deux vies", "Une chute, une vie en moins : il n'en reste que deux.", 3, (g, t) => {
        const B = film("vies", [[104, 24, -14]], [["carton", 80, 38, -14, 24], ["caisse", 74, 38, 32, 150, { a: 0.1 }]]), op = fin(t, 3); scene(g, nl, 0.56, g => { g.translate(-20, 0); pied(g, nl, -14, 104, 24); jouerFilm(g, nl, B, t, op); }); pave(g, "rgba(24,6,58,.8)", 88, 8, 66, 34, 10); vie(g, 106, 25, true, 1.7); vie(g, 136, 25, t < 1, 1.7); verdict(g, 24, 26, false, t - 0.8);
      }),
    };
    const PAR = { reserve: ["lacher", "milieu", "ligne"], quai: ["lourds", "serie"], pesee: ["glisser", "equilibre"], verre: ["verre"], toit: ["vent"], labo: ["piles", "pont"], froid: ["glace"], navire: ["houle"], nuit: ["chariot"], tour: ["croix", "vent"] };
    return n => { const p = plan(n), l = p.lieu; let L = PAR[l]; if (p.sup) { L = l === "pesee" ? ["equilibre"] : l === "quai" ? ["lourds"] : L; if (p.sup === 1) L = [L[0], "serre"]; if (p.sup === 4) L = [L[0], "vies"]; } return L.map(k => { const q = K[k](l); return { titre: q.titre, texte: q.texte, dessin: q.dessin }; }); };
  })();

  PharmacoArcadeNiveaux.tour = {
    stats: [{ cle: "colis", nom: "Colis posés" }, { cle: "axe", nom: "Pile dans l'axe" }, { cle: "sansfaute", nom: "Niveaux sans incident" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "hauteur", nom: "Plus haute tour (cm)", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles: n => REGLES(n),
    jouer,
    _coeur: coeur,
  };
})();
