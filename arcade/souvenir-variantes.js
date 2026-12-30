/* La borne souvenir : une variante par niveau pour la hotte, le basket, le sprint, la tour, la parade et le septum, niveaux 2 à 10 (accord du pharmacien,
   30 décembre). Le niveau 1 reste le jeu du concours. Gestes et règles de base ne changent pas ; chaque niveau ajoute une situation nouvelle, et les réglages
   montent toujours (souvenir.js). Ces jeux sont des copies à terrain variable de jeux.js (souvenir-tir.js, -basket.js…, produites par
   outils/arcade/souvenir-extraire.js) : ce fichier fournit leurs TERRAIN et s'inscrit dans PharmacoSouvenirTerrains (souvenir-terrains.js).
   Aucun hasard d'une partie à l'autre : tout est tiré d'une graine par niveau. Rien ne s'adapte au joueur.
   Étalon : node outils/arcade/souvenir-terrains-etalon.js <tir|basket|haies|tour|twirling|seringue>. */
(() => {
  const T = window.PharmacoSouvenirTerrains, TAU = 2 * Math.PI, borne = (v, a, b) => Math.max(a, Math.min(b, v)), W = 360, rien = () => {};
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", V = "#B9A6F0", G = "#3E9B76", R = "#D8402B", B = "#8FC7E8";
  const graine = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const trait = (c, w, k) => { c.strokeStyle = k || N; c.lineWidth = w; c.lineJoin = c.lineCap = "round"; };
  const police = (c, px) => { c.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; };
  const mot = (c, m, x, y, coul, px) => { police(c, px || 10); const l = c.measureText(m).width + 16, h = (px || 10) + 8; x = borne(x, l / 2 + 6, W - l / 2 - 6); c.fillStyle = "rgba(38,7,109,.88)"; c.beginPath(); c.roundRect(x - l / 2, y - h / 2, l, h, h / 2); c.fill(); c.fillStyle = coul || Y; c.fillText(m, x, y + 0.5); };
  // Le vent ou le courant : a, accélération ou vitesse (px) ; p, période en secondes (0 : constant). derive : ce qu'il ajoute en T secondes.
  const souffle = (a, p) => t => (a ? (p ? a * Math.sin(TAU * t / p) : a) : 0);
  const fleche = (c, x, y, v, max, nom) => { const k = borne(Math.abs(v) / max, 0, 1), s = v < 0 ? -1 : 1; c.save(); c.fillStyle = "rgba(38,7,109,.86)"; c.beginPath(); c.roundRect(x - 58, y - 11, 116, 22, 11); c.fill(); police(c, 10); c.fillStyle = C; c.textAlign = "left"; c.fillText(nom, x - 50, y + 0.5); x += 30; for (let i = 0; i < 3; i++) { const q = borne(k * 3 - i, 0, 1); if (q <= 0) break; const X = x + s * (i * 9 - 9); c.globalAlpha = q; c.fillStyle = k > 0.8 ? O : Y; c.beginPath(); c.moveTo(X - s * 3, y - 5); c.lineTo(X + s * 4, y); c.lineTo(X - s * 3, y + 5); c.closePath(); c.fill(); } c.restore(); };

  /* ================= La hotte : des vagues en formation ================= */
  // v : les vagues [forme, combien, sorte, une sur] ; sorte : double (se divise en deux), triple (en trois), blinde (deux gouttes), amas (un gros, en fin de partie).
  const PLUIES = [
    { dit: "Des vols en V : commencez par la pointe", v: [["pluie", 5], ["V", 5], ["pluie", 5], ["V", 5], ["V", 5], ["pluie", 5], ["V", 7]] },
    { dit: "Des vagues : elles roulent d'un bord à l'autre", v: [["pluie", 5], ["ligne", 4], ["file", 5], ["ligne", 5], ["pluie", 4], ["file", 6], ["ligne", 5], ["file", 5]] },
    { dit: "Des spores : touchées, les grosses se divisent en deux", v: [["pluie", 5, "double", 2], ["V", 5], ["pluie", 6, "double", 2], ["diag", 5], ["pluie", 6, "double", 2], ["V", 5, "double", 5]] },
    { dit: "Des bancs en diagonale, et le courant qui les pousse", vent: [26, 9], v: [["diag", 5], ["pluie", 5, "double", 2], ["diag", 6], ["file", 5], ["pluie", 5, "double", 2], ["diag", 6]] },
    { dit: "Tempête de sable : des grains cuirassés, deux gouttes chacun", vent: [44, 7], v: [["pluie", 5, "blinde", 2], ["V", 5], ["ligne", 4, "blinde", 4], ["file", 5], ["pluie", 6, "blinde", 2], ["V", 5, "blinde", 5], ["pluie", 5]] },
    { dit: "Des files serrées, puis un gros amas à la fin", v: [["file", 6], ["ligne", 5], ["file", 6, "blinde", 3], ["diag", 6], ["file", 6, "double", 3], ["pluie", 5], ["amas", 1, 10]] },
    { dit: "Des bombes : elles éclatent en trois. L'amas en réserve d'autres", v: [["pluie", 4, "triple", 2], ["V", 5], ["pluie", 5, "triple", 2], ["ligne", 5], ["pluie", 5, "triple", 2], ["amas", 1, 13]] },
    { dit: "Des paires en orbite, des météores cuirassés, un gros amas", v: [["duo", 4], ["pluie", 5, "blinde", 2], ["duo", 6], ["diag", 6, "double", 3], ["duo", 6], ["V", 5, "blinde", 2], ["amas", 1, 15]] },
    { dit: "Le bouquet : tout ce que vous avez vu, puis l'amas du réveillon", vent: [30, 6], v: [["V", 5, "double", 5], ["file", 6, "blinde", 3], ["duo", 6], ["pluie", 5, "triple", 3], ["ligne", 5], ["diag", 6, "double", 3], ["amas", 1, 18]] },
  ];
  const ENFANTS = { double: 2, triple: 3, amas: 4 };
  function hotte(n) {
    const Q = PLUIES[n - 1], vent = souffle(...(Q.vent || [0, 0])); let total = 0; for (const [f, k, s, u] of Q.v) total += f === "amas" ? 1 + ENFANTS.amas : k + (ENFANTS[s] || 0) * Math.floor(k / u || 0);
    const faire = (f, k, h, c) => Array.from({ length: k }, (_, i) => { const m = (k - 1) / 2, u = i - m, base = { r: 13 + 2.5 * Math.floor(h() * 2), amp: 8, ph: 0 };
      if (f === "V") return Object.assign(base, { dt: Math.abs(u) * 0.36, x: c + u * 40 }); if (f === "ligne") return Object.assign(base, { dt: i * 0.12, x: 180 + u * 60, amp: 30, onde: 46 });
      if (f === "file") return Object.assign(base, { dt: i * 0.45, x: c, amp: 52, onde: 50 }); if (f === "diag") return Object.assign(base, { dt: i * 0.36, x: 180 + (c > 180 ? -1 : 1) * u * 46 });
      if (f === "duo") return Object.assign(base, { dt: Math.floor(i / 2) * 0.9, x: 90 + 180 * ((Math.floor(i / 2) * 0.62 + c / 360) % 1), amp: 30, onde: 26, ph: i % 2 ? Math.PI : 0 });
      return Object.assign(base, { dt: i * 0.8 + h() * 0.4, x: 40 + h() * 280, amp: 10 + h() * 24, ph: h() * TAU }); });
    const duree = { V: k => k * 0.5 + 0.9, ligne: k => k * 0.55, file: k => k * 0.55 + 0.5, diag: k => k * 0.5 + 0.6, duo: k => k * 0.6 + 0.5, pluie: k => k * 0.8 + 0.3 };
    return { total, dessus: (c, s) => { if (Q.vent) fleche(c, 180, 62, vent(s.t), Math.abs(Q.vent[0]), n === 4 ? "COURANT" : "VENT"); },
      pluie: REGL => { const h = graine(7100 + n), L = [], pas = 1; let t = 0, k = 0; for (const [f, nb, s, u] of Q.v) { k = (k + 1) % 3; if (f === "amas") { L.push({ t: t + 0.6, x: 180, r: 34, amp: 60, onde: 60, ph: 0, k: 1, sorte: "amas", pv: s, lent: 0.32, prime: 60 }); continue; }
        const c = 110 + h() * 140; faire(f, nb, h, c).forEach((g, i) => { const sp = s && (i + 1) % u === 0 ? s : ""; L.push({ t: t + g.dt * pas, x: borne(g.x, 36, 324), r: sp === "double" || sp === "triple" ? 19 : sp ? 16 : g.r, amp: g.amp, onde: g.onde, ph: g.ph, k: f === "pluie" ? Math.floor(h() * 3) : k, sorte: sp, pv: sp === "blinde" ? 2 : 1, lent: sp === "double" || sp === "triple" ? 0.85 : 1 }); }); t += (duree[f](nb) + 0.35) * pas; }
        // Le tout tient la durée de la pluie du concours, qui se resserre avec le niveau.
        const fin = Math.max(...L.map(g => g.t)), e = REGL.pas * 47 / fin; for (const g of L) g.t = 0.8 + g.t * e; return L.sort((a, b) => a.t - b.t); },
      bouger: (s, g, dt) => { if (Q.vent) g.x0 = borne(g.x0 + vent(s.t) * dt, g.r + 20, W - g.r - 20); if (g.vx) { g.x0 = borne(g.x0 + g.vx * dt, 32, W - 32); g.vx *= 1 - 1.6 * dt; } },
      eclater: (s, g) => { const e = ENFANTS[g.sorte]; if (!e) return; for (let i = 0; i < e; i++) { const u = i - (e - 1) / 2; s.germes.push({ x0: g.x + u * 14, x: g.x + u * 14, y: g.y - 6 + Math.abs(u) * 5, r: 10, amp: 4, ph: 0, onde: 34, k: (g.k + 1) % 3, v: Math.min(190, g.v / (g.sorte === "amas" ? 0.32 : 0.85) * 0.8), vx: u * 95, sorte: "", pv: 1, pv0: 1, prime: 0, choc: -9 }); } },
      germe: (c, g, t) => { if (!g.sorte) return; c.save(); c.translate(g.x, g.y); const vif = t - g.choc < 0.12;
        if (g.sorte === "blinde" || g.sorte === "amas") { const n0 = g.sorte === "amas" ? g.pv0 : 2, r = g.r + 8; trait(c, 5, N); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); for (let i = 0; i < n0; i++) { trait(c, 3, i < g.pv ? (vif ? C : Y) : "rgba(255,251,242,.25)"); c.lineCap = "butt"; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2 + (i + 0.06) / n0 * TAU, -Math.PI / 2 + (i + 0.94) / n0 * TAU); c.stroke(); } }
        if (g.sorte === "amas") { police(c, 17); trait(c, 4, N); c.strokeText(g.pv, 0, 12); c.fillStyle = C; c.fillText(g.pv, 0, 12); }
        if (g.sorte === "double" || g.sorte === "triple") { const e = ENFANTS[g.sorte]; for (let i = 0; i < e; i++) { const a = i / e * TAU + g.y / 40; c.fillStyle = C; trait(c, 1.6); c.beginPath(); c.arc(Math.cos(a) * g.r * 0.55, Math.sin(a) * g.r * 0.55 + 1, 4.2, 0, TAU); c.fill(); c.stroke(); } } c.restore(); } };
  }

  /* ================= Le basket : étagères, courants, gants qui défendent ================= */
  // tops, etage : hauteurs du pilulier, et tous les combien de paniers il change ; or : un comprimé doré tous les n ; arret : le pilulier s'arrête (période, part arrêtée) ;
  // gants [y, demi-longueur, amplitude, période, phase] : ils renvoient les comprimés ; vent [accélération, période] ; g : la pesanteur.
  const PANIERS = [
    { dit: "Des étagères de hauteurs très différentes", tops: [196, 138, 226], etage: 3 },
    { dit: "Un comprimé sur quatre est doré : 3 points de plus", tops: [178, 214, 150], etage: 3, or: 4, vent: [34, 14] },
    { dit: "Un gant se promène devant le pilulier : passez à côté", tops: [184, 146, 206], or: 4, gants: [[306, 30, 104, 6.5, 0]] },
    { dit: "Sous l'eau, tout retombe lentement, et le courant pousse", tops: [170, 216, 140], etage: 3, or: 4, g: 640, vent: [60, 9] },
    { dit: "Le pilulier s'arrête et repart ; un gant le protège", tops: [190, 140, 214], etage: 3, or: 4, arret: [3.4, 0.3], gants: [[300, 32, 110, 5, 1]] },
    { dit: "Deux gants se croisent : cherchez l'ouverture", tops: [176, 210, 146], etage: 3, or: 4, gants: [[322, 28, 112, 5.4, 0], [282, 28, 112, 4.2, 2]] },
    { dit: "Des rafales brûlantes, et le pilulier qui s'arrête", tops: [196, 150, 220], etage: 2, or: 4, vent: [110, 6], arret: [3, 0.3], gants: [[306, 30, 108, 4.6, 0]] },
    { dit: "Presque plus de pesanteur : dosez court", tops: [160, 222, 136], etage: 2, or: 3, g: 500, gants: [[318, 30, 116, 5, 0], [270, 26, 116, 3.8, 1.5]] },
    { dit: "La grande finale : vent, arrêts, deux gants, plus de dorés", tops: [184, 138, 222], etage: 2, or: 3, vent: [80, 5.5], arret: [2.8, 0.25], gants: [[322, 30, 114, 4.4, 0], [280, 28, 114, 3.6, 2]] },
  ];
  function basket(n) {
    const Q = PANIERS[n - 1], vent = souffle(...(Q.vent || [0, 0])), a = Q.arret, allure = t => (a ? (t % a[0] < a[0] * a[1] ? 0 : 1 / (1 - a[1]) * 0.86) : 1), gant = (g, t) => 180 + g[2] * Math.sin(TAU * t / g[3] + g[4]), somme = (f, t, D) => { let s = 0; const p = D / 24; for (let i = 0; i < 24; i++) s += f(t + (i + 0.5) * p) * p; return s; };
    return { regl: Object.assign({ tops: Q.tops }, Q.etage && { etage: Q.etage }, Q.g && { g: Q.g }), allure, course: (t, D) => (a ? somme(allure, t, D) : D), vent, derive: (t, D) => { let v = 0, x = 0; const p = D / 24; if (Q.vent) for (let i = 0; i < 24; i++) { v += vent(t + (i + 0.5) * p) * p; x += v * p; } return x; }, dore: k => !!Q.or && k % Q.or === Q.or - 1,
      defendre: (s, b, K) => { for (const g of Q.gants || []) { const x = gant(g, s.t), px = borne(b.x, x - g[1], x + g[1]), d = Math.hypot(b.x - px, b.y - g[0]), r = K.r + 7; if (d >= r || !d) continue; const nx = (b.x - px) / d, ny = (b.y - g[0]) / d, vg = TAU / g[3] * g[2] * Math.cos(TAU * s.t / g[3] + g[4]), vn = (b.vx - vg) * nx + b.vy * ny; b.x = px + nx * r; b.y = g[0] + ny * r; if (vn < 0) { b.vx -= 1.45 * vn * nx; b.vy -= 1.45 * vn * ny; b.touche = true; s.choc = s.t; b.gant = s.t; } } },
      dessus: (c, s, calme, pret, echelle) => { c.save(); for (const g of Q.gants || []) { const x = gant(g, s.t), l = g[1], vif = s.t - s.choc < 0.15; trait(c, 2.4); c.fillStyle = "rgba(38,7,109,.18)"; c.beginPath(); c.roundRect(x - l - 3, g[0] + 3, 2 * l + 14, 13, 6); c.fill();
          c.fillStyle = vif ? O : V; c.beginPath(); c.roundRect(x - l - 7, g[0] - 7, 2 * l + 14, 14, 7); c.fill(); c.stroke(); for (const k of [-1, 1]) { const X = x + k * l; c.fillStyle = B; c.beginPath(); c.roundRect(X - 9, g[0] - 11, 18, 21, 7); c.fill(); c.stroke(); for (const u of [-4.5, 0, 4.5]) { c.beginPath(); c.moveTo(X + u, g[0] - 11); c.lineTo(X + u, g[0] - 4); c.stroke(); } } }
        const or = (x, y, k) => { trait(c, 2.6, N); c.fillStyle = "rgba(236,213,103,.62)"; c.beginPath(); c.arc(x, y, 11 * k, 0, TAU); c.fill(); trait(c, 3, "#E2A90C"); c.beginPath(); c.arc(x, y, 11 * k, 0, TAU); c.stroke(); police(c, 10 * k); c.fillStyle = N; c.fillText("+3", x, y + 0.5); };
        for (const b of s.balles) if (b.or) or(b.x, b.y, echelle(b.y)); if (pret && Q.or && s.lances % Q.or === Q.or - 1) or(180, 424, echelle(424)); if (Q.vent) fleche(c, 180, 58, vent(s.t), Q.vent[0], n === 4 ? "COURANT" : "VENT"); c.restore(); } };
  }

  /* ================= Le sprint : des enchaînements à lire ================= */
  // Obstacles : w longueur, h hauteur, grand (saut maintenu), sol (ne gêne que les pieds), bas (à ne pas sauter), roule (vient à votre rencontre, px/s).
  const HAIES = { carton: { w: 26, h: 24 }, bidon: { w: 22, h: 28 }, chariot: { w: 54, h: 38, grand: 1 }, flaque: { w: 84, h: 1, sol: 1, grand: 1 }, portique: { w: 26, h: 24, bas: 134 },
    pile: { w: 30, h: 56, grand: 1, mot: "MAINTENIR", aie: "La pile s'écroule !" }, rideau: { w: 44, h: 0, bas: 92, mot: "NE SAUTEZ PAS", aie: "Dans le rideau !" }, roule: { w: 28, h: 28, roule: 55, mot: "ÇA ROULE", aie: "Percuté par le fût !" }, palette: { w: 88, h: 14, grand: 1, mot: "MAINTENIR", aie: "Pris dans la palette !" } };
  // m : motifs tirés tour à tour ; deux obstacles d'un même motif se suivent d'un saut. sols [début, longueur, vitesse, retour] : bandes qui accélèrent ou freinent.
  const COURSES = [
    { dit: "Des piles de cartons : grand saut. Le verglas accélère", sols: [2200, 700, 1.14, 3400], m: ["carton", "pile", "bidon", "carton carton", "flaque", "pile", "chariot", "bidon carton"] },
    { dit: "Des fûts roulent vers vous ; le sable freine", sols: [2600, 600, 0.86, 3600], m: ["carton", "roule", "bidon bidon", "flaque", "roule", "chariot", "carton carton", "roule"] },
    { dit: "Des rideaux pendent : dessous, on ne saute pas", m: ["carton", "rideau", "carton carton", "pile", "rideau", "flaque", "bidon", "rideau", "chariot"] },
    { dit: "Des séries de trois ; le courant porte, puis retient", sols: [1700, 600, 1.16, 2900, 0.86], m: ["carton carton carton", "flaque", "roule", "bidon carton bidon", "rideau", "pile", "carton carton"] },
    { dit: "De longues palettes à survoler, des fûts, du sable", sols: [2100, 700, 0.84, 3300], m: ["palette", "roule", "carton carton", "palette", "rideau", "pile", "roule", "flaque", "bidon bidon"] },
    { dit: "Un saut, un rideau, un saut : le tapis roulant accélère", sols: [1600, 900, 1.16, 2700], m: ["carton rideau", "pile", "bidon bidon", "rideau carton", "chariot", "roule", "carton rideau carton", "portique"] },
    { dit: "Petit saut puis grand saut, sans souffler", sols: [2000, 600, 0.86, 3100], m: ["carton pile", "flaque", "roule", "bidon palette", "rideau", "carton carton carton", "pile", "chariot"] },
    { dit: "Pesanteur réduite : on vole plus loin, on retombe plus tard", regl: { g: 1400, saut: 385, gTenu: 130 }, m: ["carton", "palette", "rideau", "pile", "roule", "carton carton", "flaque", "rideau", "bidon pile"] },
    { dit: "Le dernier couloir : tout y est, et ça va vite", sols: [1700, 700, 1.12, 2600, 0.88], m: ["carton rideau carton", "pile", "roule", "bidon palette", "rideau", "carton carton carton", "flaque", "carton pile", "chariot"] },
  ];
  function sprint(n) {
    const Q = COURSES[n - 1], S = Q.sols, zone = x => { if (!S || x < S[0]) return null; const i = Math.floor((x - S[0]) / S[3]), d = S[0] + i * S[3]; return x < d + S[1] ? [d, d + S[1], S[4] && i % 2 ? S[4] : S[2]] : null; };
    const roue = (c, x, y, r, a) => { c.save(); c.translate(x, y); c.rotate(a); trait(c, 2.4); c.fillStyle = O; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = C; c.beginPath(); c.arc(0, 0, r * 0.55, 0, TAU); c.fill(); c.stroke(); c.fillStyle = N; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(Math.cos(i * TAU / 3) * r * 0.3, Math.sin(i * TAU / 3) * r * 0.3, 1.8, 0, TAU); c.fill(); } c.restore(); };
    return { regl: Q.regl, sol: x => { const z = zone(x); return z ? z[2] : 1; }, bouger: (s, dt) => { for (let i = s.suivant; i < s.suivant + 3; i++) { const o = s.file[i]; if (o && o.roule && !o.touche && o.x - s.x < 400) { o.x -= o.roule * dt; o.tour = (o.tour || 0) - o.roule * dt / 14; } } },
      // Entre deux motifs, le même souffle qu'au concours, qui se resserre avec la distance ; dans un motif, le temps d'un petit saut et d'un appui.
      parcours: (K, longueur) => { const h = graine(8200 + n), L = [], vus = {}; let x = 430, i = 0; const debut = ["carton", "bidon", "carton"]; while (x < longueur) { const suite = (debut[i] || Q.m[(i - debut.length) % Q.m.length]).split(" "), prog = Math.min(1, x / K.plein); i++;
          suite.forEach((k, j) => { const D = HAIES[k], o = Object.assign({ k, x }, D); if (D.roule) o.x = x += 90; vus[k] = (vus[k] || 0) + 1; if ((o.grand || o.bas || o.roule) && vus[k] <= 2) o.aide = true; L.push(o); x += o.w; if (j < suite.length - 1) x += K.vmax * (o.grand ? 0.74 : 0.56) * (K.g < 1500 ? 1.12 : 1); }); x += K.ecart - K.serre * prog + h() * K.flou + (suite.length > 1 ? 40 : 0); } return L; },
      sols: (c, cam, s, calme) => { if (!S) return; for (let i = Math.max(0, Math.floor((cam - S[0]) / S[3])); S[0] + i * S[3] < cam + W; i++) { const a = S[0] + i * S[3] - cam, k = S[4] && i % 2 ? S[4] : S[2], vite = k > 1; if (a + S[1] < 0) continue; c.save(); c.beginPath(); c.rect(Math.max(0, a), 263.5, Math.min(W, a + S[1]) - Math.max(0, a), 66.5); c.clip(); c.fillStyle = vite ? "rgba(143,199,232,.75)" : "rgba(196,140,70,.55)"; c.fillRect(0, 263, W, 67);
          trait(c, 3, vite ? "rgba(255,255,255,.85)" : "rgba(110,66,20,.45)"); const g = vite && !calme ? (s.t * 120) % 46 : 0; for (let x = a - 46 + g; x < Math.min(W + 20, a + S[1]); x += 46) { c.beginPath(); if (vite) { c.moveTo(x, 270); c.lineTo(x + 9, 276); c.lineTo(x, 282); } else { c.moveTo(x, 272); c.quadraticCurveTo(x + 9, 266, x + 18, 272); c.quadraticCurveTo(x + 27, 278, x + 36, 272); } c.stroke(); } c.restore(); }
        const z = zone(s.x) || zone(s.x + 260); if (z) mot(c, (s.x < z[0] ? "DEVANT : " : "") + (z[2] > 1 ? "ÇA GLISSE" : "ÇA FREINE"), 300, 318, z[2] > 1 ? B : O); },
      obstacle: (c, o, x, s, calme) => { const k = o.touche && !o.tete ? Math.min(1, (s.t - o.quand) / 0.25) : 0, y = 262;
        if (o.k === "pile") { trait(c, 2.4); for (let i = 0; i < 3; i++) { c.save(); c.translate(x + 15 + k * (14 + i * 22), y - i * 19 * (1 - k)); c.rotate(k * (0.3 + i * 0.5)); c.fillStyle = "#E0B77A"; c.beginPath(); c.roundRect(-15 + (i === 1 ? 2 : 0), -19, 30, 19, 2); c.fill(); c.stroke(); c.fillStyle = C; c.fillRect(-3, -17.8, 6, 16.6); c.restore(); } return true; }
        if (o.k === "roule") { roue(c, x + 14, y - 14 - (k ? Math.sin(k * Math.PI) * 14 : 0), 14, calme ? 0 : o.tour || 0); return true; }
        if (o.k === "palette") { trait(c, 2.4); c.fillStyle = "#D9A866"; c.beginPath(); c.roundRect(x, y - 14, 88, 6, 2); c.fill(); c.stroke(); c.fillStyle = "#C99A5B"; for (const u of [4, 37, 70]) { c.beginPath(); c.rect(x + u, y - 8, 14, 7); c.fill(); c.stroke(); } return true; }
        if (o.k === "rideau") { const h = y - o.bas, b = o.touche && !calme ? Math.sin((s.t - o.quand) * 14) * Math.exp(-(s.t - o.quand) * 3) * 6 : 0; trait(c, 2.4); c.fillStyle = N; c.beginPath(); c.roundRect(x - 8, 66, 60, 9, 3); c.fill(); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "rgba(143,199,232,.85)" : "rgba(185,166,240,.85)"; c.beginPath(); c.moveTo(x - 4 + i * 10.6, 75); c.lineTo(x + 6 + i * 10.6, 75); c.lineTo(x + 6 + i * 10.6 + b, h); c.lineTo(x - 4 + i * 10.6 + b, h); c.closePath(); c.fill(); c.stroke(); } trait(c, 4, R); c.beginPath(); c.moveTo(x - 6 + b, h); c.lineTo(x + 50 + b, h); c.stroke(); return true; } return false; } };
  }

  /* ================= La tour : des boîtes de toutes les formes ================= */
  // gab : [largeur, hauteur, sorte] ; sorte : or (points doublés), lourd (2,6 fois plus lourd), givre (glisse à la pose) ; palette : largeur du socle ; vent [px/s, période] ;
  // palan : allure du va-et-vient ; secousse [ampleur, période, durée].
  const PALANS = { sin: Math.sin, double: p => 0.72 * Math.sin(p) + 0.28 * Math.sin(2 * p + 0.6), hache: p => { const s = Math.sin(p); return s * (1.45 - 0.45 * s * s); }, bond: p => 0.8 * Math.sin(p) + 0.2 * Math.sin(3 * p) };
  const CHANTIERS = [
    { dit: "Des planches, des cubes, et des boîtes givrées qui glissent", gab: [[92, 18], [56, 38], [84, 22], [64, 30, "givre"], [96, 18], [50, 40], [78, 26, "givre"], [70, 30]] },
    { dit: "La brise pousse la boîte pendant sa chute", vent: [46, 13], gab: [[80, 28], [66, 34], [94, 18], [58, 36], [74, 28], [88, 20], [62, 32], [70, 30]] },
    { dit: "Des boîtes hautes et étroites ; les dorées comptent double", gab: [[76, 28], [44, 48], [88, 20], [54, 30, "or"], [70, 26], [40, 50], [84, 22], [50, 30, "or"]] },
    { dit: "Le palan hésite ; le courant change de sens", palan: "double", vent: [56, 9], gab: [[78, 28], [60, 32], [92, 18], [52, 30, "or"], [70, 34], [46, 44], [84, 22], [58, 30, "givre"]] },
    { dit: "Un socle plus étroit, et des caisses très lourdes", palette: 104, gab: [[84, 24], [56, 34, "lourd"], [74, 26], [92, 18], [50, 30, "or"], [60, 36, "lourd"], [80, 22], [46, 44]] },
    { dit: "Le palan file au milieu, traîne sur les bords ; rafales", palan: "hache", palette: 112, vent: [70, 5.5], gab: [[74, 30], [48, 42], [88, 20], [54, 30, "or"], [66, 32], [92, 18], [58, 34, "lourd"], [44, 46]] },
    { dit: "Le sol tremble toutes les neuf secondes : attendez ou osez", palette: 104, secousse: [7, 9, 3], gab: [[82, 24], [58, 34, "lourd"], [70, 28], [48, 40], [52, 30, "or"], [88, 20], [62, 32, "givre"], [46, 44]] },
    { dit: "Les boîtes tombent au ralenti : lâchez bien plus tôt", palan: "bond", palette: 104, g: 900, gab: [[80, 26], [50, 40], [90, 18], [52, 30, "or"], [64, 32], [44, 46], [76, 24, "givre"], [54, 34, "lourd"]] },
    { dit: "La tour du réveillon : socle étroit, vent, secousses", palan: "double", palette: 92, vent: [64, 6], secousse: [6, 10, 3], gab: [[84, 22], [54, 34, "lourd"], [50, 30, "or"], [72, 26], [44, 46], [90, 18, "givre"], [52, 30, "or"], [60, 34]] },
  ];
  function tour(n) {
    const Q = CHANTIERS[n - 1], vent = souffle(...(Q.vent || [0, 0])), S = Q.secousse, tremble = t => S && t > 4 && (t + S[1] - 4) % S[1] < S[2];
    return { regl: Object.assign({ wmin: 34 }, Q.palette && { palette: Q.palette }, Q.g && { g: Q.g }), gabarits: Q.gab, palan: PALANS[Q.palan || "sin"], vent, derive: (t, D) => { let x = 0; const p = D / 16; if (Q.vent) for (let i = 0; i < 16; i++) x += vent(t + (i + 0.5) * p) * p; return x; }, secousse: (t, k) => (k && tremble(t) ? S[0] * 30 / Math.pow(Math.max(3, k), 1.5) : 0),
      boite: (c, b) => { const g = -b.w / 2; c.save(); c.beginPath(); c.roundRect(g + 1, -b.h + 1, b.w - 2, b.h - 2, 3); c.clip(); if (b.sorte === "or") { c.fillStyle = "rgba(240,196,60,.94)"; c.fillRect(g, -b.h, b.w, b.h); c.fillStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.moveTo(g + 8, -b.h); c.lineTo(g + 18, -b.h); c.lineTo(g + 6, 0); c.lineTo(g - 4, 0); c.fill(); police(c, 14); c.fillStyle = N; c.fillText("×2", 4, -b.h / 2 + 0.5); }
        else if (b.sorte === "lourd") { c.fillStyle = "#5B5578"; c.fillRect(g, -b.h, b.w, b.h); c.fillStyle = "#8A84A8"; c.fillRect(g, -b.h, b.w, 5); for (const x of [g + 6, -g - 6]) for (const y of [-6, -b.h + 10]) { c.fillStyle = C; c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill(); } police(c, 9); c.fillStyle = C; c.fillText("LOURD", 0, -b.h / 2 + 1.5); }
        else { c.fillStyle = "rgba(178,220,243,.94)"; c.fillRect(g, -b.h, b.w, b.h); trait(c, 1.6, C); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(Math.cos(a) * 8, -b.h / 2 + Math.sin(a) * 8); c.lineTo(-Math.cos(a) * 8, -b.h / 2 - Math.sin(a) * 8); c.stroke(); } } c.restore(); },
      dessus: (c, s) => { if (Q.vent) fleche(c, 70, 74, vent(s.t), Q.vent[0], n === 4 ? "COURANT" : "VENT"); if (S && s.t > 2) { if (tremble(s.t)) mot(c, "SECOUSSE", 292, 74, O); else { const r = s.t < 4 ? 4 - s.t : S[1] - (s.t - 4) % S[1]; if (r < 2) mot(c, "SECOUSSE DANS " + Math.ceil(r), 292, 74, Y); } } } };
  }

  /* ================= La parade : des figures, des tempos ================= */
  // actes : [part de la partie où l'acte finit, objets en jeu, tempo (écart de base, s), motif, annonce]. Motif : chaque lettre une retombée : G, D, la main ; A, les deux
  // à la fois ; un chiffre après la lettre : l'écart suivant, en quarts du tempo (4 par défaut) ; ' passe basse, " chandelle, ~ vrille.
  const PARADES = [
    { dit: "Une valse : un temps long, deux temps courts", actes: [[0.3, 1, 0.9, "G5 D4 D4"], [0.62, 1, 0.84, "D5 G3 G4 G5 D3 D4", "Plus vite !"], [1, 2, 0.66, "G4 D3 D3", "Deux à la fois"]] },
    { dit: "Des chandelles : très haut, puis des petits lancers rapides", actes: [[0.34, 1, 0.9, "D6\" D3 G3"], [0.66, 1, 0.84, "G7\" G3 D3 G3 D4", "Plus haut !"], [1, 2, 0.62, "G4 D4 G3 G3 D6", "Deux à la fois"]] },
    { dit: "Des passes basses : l'objet arrive par en dessous", actes: [[0.3, 1, 0.88, "G4' D4 G3' D5"], [0.6, 1, 0.8, "D3' G3' D6\" G4", "Contretemps"], [1, 2, 0.6, "G4 D3' G3 D4 D4'", "Deux à la fois"]] },
    { dit: "Le tempo accélère, ralentit, repart : suivez les anneaux", actes: [[0.18, 1, 0.9, "G D"], [0.34, 1, 0.74, "G D D", "On accélère"], [0.48, 1, 1.05, "D\" G", "On ralentit"], [0.74, 2, 0.6, "G D G D D", "Deux, et ça repart"], [1, 2, 0.5, "G D", "À fond !"]] },
    { dit: "Deux objets dès le début, et des vrilles", actes: [[0.34, 2, 0.68, "G4 D4~ G4 D4"], [0.68, 2, 0.6, "D3 D4~ G3 G5", "Contretemps"], [1, 2, 0.54, "G4 D3~ G3 D4 G4~ D5", "Plus vite !"]] },
    { dit: "Les deux mains à la fois quand les deux anneaux se ferment", actes: [[0.3, 2, 0.7, "G4 D4 A6"], [0.64, 2, 0.62, "D4 G4 D4 A6", "En cadence"], [1, 2, 0.56, "G3 D4 A6 D3 G4 A6", "Plus vite !"]] },
    { dit: "Des vrilles, des accords, puis trois objets", actes: [[0.3, 2, 0.66, "G4~ D4 A6"], [0.62, 2, 0.56, "D3 G3 D4~ G5 A6", "Ça chauffe"], [1, 3, 0.5, "G4 D4 G4 D5", "Trois à la fois"]] },
    { dit: "Tout flotte, puis tout s'emballe", regl: { g: 640 }, actes: [[0.24, 1, 1.2, "G4\" D4"], [0.48, 2, 0.6, "G4 D3~ D3 G4", "Rentrée dans l'atmosphère"], [0.66, 2, 0.95, "A5 G4\" D4", "Apesanteur"], [1, 3, 0.5, "G4 D3 G3 D4 D5", "Trois, à toute allure"]] },
    { dit: "La grande parade : toutes les figures, et trois objets", actes: [[0.2, 2, 0.66, "G4 D4~ A6"], [0.42, 2, 0.56, "D3' G3 D4 A6 G4~", "Contretemps"], [0.62, 3, 0.52, "G4 D4 G3 D5", "Trois à la fois"], [0.76, 2, 0.78, "A5 D6\" G4", "On respire"], [1, 3, 0.47, "G4 D3 G3 D4", "Bouquet final"]] },
  ];
  function parade(n) {
    const Q = PARADES[n - 1], FIG = { "'": "bas", "\"": "haut", "~": "vrille" }; let D = 50;
    return { regl: Object.assign({ plafond: 3000 }, Q.regl),
      choree: (duree, K) => { D = duree; const L = [], f = K.dA / 1.1, dernier = [-9, -9, -9]; let t = K.depart, k = 0; for (const [fin, nb, tempo, motif] of Q.actes) { const M = motif.split(" "); let i = 0; while (t < duree * fin && t <= duree - 0.8) { const q = M[i++ % M.length], fig = FIG[q.slice(-1)], c = +(q.match(/\d/) || [4])[0]; const mettre = (m, b) => { L.push({ t: Math.round(t * 1000) / 1000, m, b, f: fig }); dernier[b] = t; };
            // L'objet qui retombe : celui qui vole depuis le plus longtemps, jamais lancé il y a moins de 0,3 s.
            const libres = Array.from({ length: nb }, (_, b) => b).sort((a, b) => dernier[a] - dernier[b] || a - b); if (q[0] === "A") { mettre(0, libres[0]); mettre(1, libres[1]); } else mettre(q[0] === "G" ? 0 : 1, libres[0]); k++; t += Math.max(0.3, tempo * f * c / 4); } } return L; },
      figure: (b, e, u) => { b.fig = e.f; if (e.f === "bas") { b.h = Math.min(b.h, 42); b.tours = 1; } else if (e.f === "haut") { b.h = Math.min(265, b.h * 1.25); b.tours += 2; } else if (e.f === "vrille") { b.tours += 2; b.bombe = (e.m ? 1 : -1) * 54; } },
      dessus: (c, s, t) => { let i = 0; while (i < Q.actes.length - 1 && t >= D * Q.actes[i][0]) i++; const d = i ? D * Q.actes[i - 1][0] : -9; if (i && t >= d && t < d + 1.8) mot(c, Q.actes[i][4], 180, 208, Y, 14); const b = s.batons.find(q => q.etat === "vol" && q.fig && t - q.t0 < 0.55); if (b) mot(c, { bas: "Passe basse", haut: "Chandelle", vrille: "Vrille" }[b.fig], b.m1 ? 262 : 98, 262, C, 10);
        const v = s.batons.filter(q => q.etat === "vol"), a = v.length > 1 && v.find(q => v.some(p => p !== q && Math.abs(p.t1 - q.t1) < 0.01)); if (a && a.t1 - t < 0.8 && a.t1 > t) mot(c, "LES DEUX MAINS", 180, 300, O, 12); } };
  }

  /* ================= Le septum : des flacons qui se cachent ================= */
  // trajet : la course du flacon ; gardes [vertical, demi-largeur, demi-hauteur, centre, amplitude, période, phase, à partir du flacon] ; volet [période, part fermée, à partir du flacon] ;
  // deux : flacons à piquer tour à tour, à partir de ce flacon.
  const TRAJETS = { va: () => null, huit: (s, n) => [180 + n.ax * Math.sin(s.phx), 185 + 34 * Math.sin(2 * s.phx)], rond: (s, n) => [180 + n.ax * Math.sin(s.phx * 1.2), 188 + 46 * Math.cos(s.phx * 1.2)], paliers: (s, n) => { const q = s.phx / 1.2, i = Math.floor(q), u = borne((q - i) * 2.2, 0, 1), e = u * u * (3 - 2 * u), P = [[-1, 0], [1, 0], [1, 1], [-1, 1], [0, 0], [-1, 1], [1, 0]], a = P[(i + 6) % 7], b = P[i % 7]; return [180 + n.ax * (a[0] + (b[0] - a[0]) * e), 158 + 62 * (a[1] + (b[1] - a[1]) * e)]; } };
  const TIRS = [
    { dit: "Le flacon dessine des huit : visez là où il va", trajet: "huit" },
    { dit: "Un gant passe devant : lancez quand la voie est libre", gardes: [[0, 26, 60, 180, 130, 6, 0, 1]] },
    { dit: "Un volet cache le flacon par moments : attendez qu'il s'ouvre", trajet: "huit", volet: [4.2, 0.3, 1] },
    { dit: "Il tourne en rond ; deux gants montent et descendent", trajet: "rond", gardes: [[1, 24, 34, 118, 110, 5, 0, 1], [1, 24, 34, 242, 110, 6, 2, 3]] },
    { dit: "Mirage : deux flacons, piquez celui qui est éclairé, puis l'autre", deux: 1 },
    { dit: "Il s'arrête, repart, s'arrête ; un gant traverse", trajet: "paliers", gardes: [[0, 24, 90, 180, 140, 4.6, 0, 1]] },
    { dit: "Des rafales, un volet, et un gant qui monte", volet: [3.8, 0.32, 0], gardes: [[1, 30, 34, 180, 110, 4.8, 0, 2]] },
    { dit: "Deux flacons en orbite, à piquer tour à tour", trajet: "rond", deux: 0, gardes: [[0, 20, 90, 180, 150, 5, 0, 3]] },
    { dit: "La dernière tournée : deux flacons, un volet, un gant", trajet: "huit", deux: 2, volet: [4, 0.28, 0], gardes: [[0, 24, 90, 180, 140, 4.6, 1, 1]] },
  ];
  function septum(n) {
    const Q = TIRS[n - 1], deux = i => Q.deux !== undefined && i >= Q.deux, garde = (g, t) => { const d = g[4] * Math.sin(TAU * t / g[5] + g[6]); return g[0] ? [g[3], 185 + d] : [g[3] + d, 185]; }, gardes = s => (Q.gardes || []).filter(g => s.serie >= g[7]);
    // Le volet : 0 ouvert, 1 fermé ; il met un quart de seconde à coulisser.
    const volet = s => { if (!Q.volet || s.serie < Q.volet[2] || s.releve > 0) return 0; const [p, f] = Q.volet, u = s.t % p, a = p * (1 - f); return u < a - 0.25 ? 0 : u < a ? (u - a + 0.25) * 4 : u < p - 0.25 ? 1 : (p - u) * 4; };
    const autre = s => [s.cx + (s.cote ? -2 : 2) * (s.r + 14), Q.trajet ? 370 - s.cy : s.cy];
    return { placer: (s, q) => { const p = TRAJETS[Q.trajet || "va"](s, q); if (p) { s.cx = p[0]; s.cy = p[1]; } if (deux(s.serie)) { s.cx = 180 + (s.cx - 180) * 0.55 + (s.cote ? 1 : -1) * (s.r + 14); if (s.cote && Q.trajet) s.cy = 370 - s.cy; } }, deux, autre,
      pare: (s, x, y, sauf) => { if (volet(s) > 0.5 && [[s.cx, s.cy]].concat(deux(s.serie) ? [autre(s)] : []).some(p => Math.hypot(x - p[0], y - p[1]) < s.r + 8)) return "Volet fermé !"; for (const g of gardes(s)) { const p = garde(g, s.t); if (Math.abs(x - p[0]) < g[1] && Math.abs(y - p[1]) < g[2]) return "Paré par le gant !"; } if (!sauf && deux(s.serie)) { const a = autre(s); if (Math.hypot(x - a[0], y - a[1]) < s.r) return "Pas ce flacon !"; } return ""; },
      dessus: (c, s, calme) => { c.save(); c.beginPath(); c.rect(0, 49, W, 343); c.clip(); const v = volet(s), L = [[s.cx, s.cy]].concat(deux(s.serie) ? [autre(s)] : []);
        if (deux(s.serie) && s.releve <= 0) { const a = L[1]; c.fillStyle = "rgba(38,7,109,.42)"; c.beginPath(); c.arc(a[0], a[1], s.r + 2, 0, TAU); c.fill(); trait(c, 4, Y); c.beginPath(); c.arc(s.cx, s.cy, s.r + 8, 0, TAU); c.stroke(); mot(c, "CELUI-CI", s.cx, s.cy + s.r + 20, Y, 10); }
        if (v > 0) for (const [x, y] of L) { const r = s.r + 9; trait(c, 2.6); c.fillStyle = "#8A84B8"; for (const k of [-1, 1]) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.beginPath(); c.rect(k < 0 ? x - r : x + r * (1 - v), y - r, r * v, 2 * r); c.fill(); trait(c, 1.6, "rgba(255,251,242,.5)"); for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x - r, y - r + i * r / 3); c.lineTo(k < 0 ? x - r + r * v : x - r, y - r + i * r / 3); c.moveTo(x + r, y - r + i * r / 3); c.lineTo(k > 0 ? x + r - r * v : x + r, y - r + i * r / 3); c.stroke(); } c.restore(); } trait(c, 3); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); if (v > 0.6) mot(c, "FERMÉ", x, y, O, 11); }
        for (const g of gardes(s)) { const [x, y] = garde(g, s.t), w = g[1], h = g[2]; c.fillStyle = "rgba(38,7,109,.18)"; c.beginPath(); c.roundRect(x - w + 5, y - h + 7, 2 * w, 2 * h, 12); c.fill(); trait(c, 2.8); c.fillStyle = B; if (!g[0]) { c.beginPath(); c.roundRect(x - 9, 40, 18, y - h - 34, 4); c.fill(); c.stroke(); } c.fillStyle = V; c.beginPath(); c.roundRect(x - w, y - h, 2 * w, 2 * h, 12); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,251,242,.35)"; c.beginPath(); c.roundRect(x - w + 5, y - h + 5, 7, 2 * h - 10, 4); c.fill(); trait(c, 1.8, "rgba(38,7,109,.4)"); for (const u of [-0.33, 0.33]) { c.beginPath(); c.moveTo(x + u * w, y - h + 4); c.lineTo(x + u * w, y - h + Math.min(24, h)); c.stroke(); } police(c, 11); c.fillStyle = N; c.fillText("STOP", x, y + 6); } c.restore(); } };
  }

  const M = { tir: ["REGL", hotte, PLUIES, "Des vagues neuves à chaque niveau : formations, particules qui se divisent, amas"], basket: ["REGL_BASKET", basket, PANIERS, "Du neuf à chaque niveau : étagères, courants, gants qui défendent"], haies: ["REGL_HAIES", sprint, COURSES, "Un couloir neuf à chaque niveau : enchaînements, rideaux, fûts qui roulent"], tour: ["REGL_TOUR", tour, CHANTIERS, "Des boîtes neuves à chaque niveau, un socle plus étroit, du vent"], twirling: ["REGL_TWIRLING", parade, PARADES, "Une chorégraphie neuve à chaque niveau"], seringue: ["REGL_SERINGUE", septum, TIRS, "Du neuf à chaque niveau : trajets, gants, volets, deux flacons"] };
  for (const j in M) { const [cle, faire, L, dur] = M[j]; T.COPIES[j] = [cle, faire, n => [L[n - 1].dit]]; T.DUR[j] = dur; }
  window.PharmacoSouvenirVariantes = { PLUIES, PANIERS, COURSES, CHANTIERS, PARADES, TIRS };
})();
