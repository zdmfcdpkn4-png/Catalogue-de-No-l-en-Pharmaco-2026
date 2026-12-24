/* Le sprint du couloir, version salle d'arcade : une livraison par niveau, dix lieux, puis des tournées sans fin. Contrat : outils/arcade/CONTRAT.md.
   Le préparateur court tout seul. Sauter (bref ou tenu), glisser sous ce qui pend, second appui en l'air : salto.
   On gagne en arrivant avant l'heure. Trois piliers : le chrono, le multiplicateur (× 1 à × 4, + 0,5 par impulsion parfaite, × 1 au premier choc), les bonus de risque.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Le cœur (parcours, physique, points) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/haies-etalon.js).
   L'image est une vraie perspective : murs, sol, obstacles et premier plan sont placés dans l'espace, puis projetés. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const PAS = 1 / 120, M = 25, DEMI = 7, DEBOUT = 78, ACCROUPI = 36;      // M : px pour un mètre ; le coureur mesure 78, 36 en glissade
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Saut : impulsion, puis gravité allégée tant que le bouton reste tenu entre seuil et tenue. chute : temps à terre. salto : durée d'un tour.
  const RH = { g: 1800, saut: 420, seuil: 0.14, tenue: 0.34, gTenu: 150, chute: 0.8, tampon: 0.11, salto: 0.26, glisse: 0.5, glisseMax: 1, ras: 8, bord: 12, gainSalto: 9, sur: 26, cafe: 45, dCafe: 3.5, chariot: 430 };
  // Les points, avant le coefficient du niveau : 1 000 à l'arrivée, puis ce que vaut un parcours parfait (2 500 en tout), et les risques en plus.
  // net : obstacles franchis ; vert : impulsions parfaites ; mult : multiplicateur ; chrono : avance (elle-même multipliée) ; ras, salto, or : par obstacle, pour 22 obstacles.
  const PTS = { net: 30, vert: 480, mult: 360, chrono: 400, faute: 150, canon: 50, flacons: 30, ras: 10, salto: 3, or: 5 };
  const JUSTE = .034, CANON = [.1, .35];                                             // JUSTE (s) : écart toléré pour une impulsion parfaite ; CANON (s) : fenêtre après le signal
  // w : longueur, h : hauteur à franchir ; bas : hauteur libre dessous (à passer en glissant) ; sol : ne gêne que les pieds posés ; vr : roule vers le joueur.
  const TYPES = { petit: { w: 26, h: 24 }, fut: { w: 24, h: 30 }, haie: { w: 14, h: 38, grand: 1 }, large: { w: 56, h: 36, grand: 1 }, flaque: { w: 84, h: 1, sol: 1, grand: 1 }, trou: { w: 96, h: 1, sol: 1, trou: 1, grand: 1 },
    bas: { w: 44, bas: 46 }, long: { w: 104, bas: 46 }, roule: { w: 30, h: 30, vr: 70 }, chute: { w: 28, h: 26 }, brasb: { w: 30, h: 30, bras: 1 }, brash: { w: 30, bas: 46, bras: 1 } };
  // v : vitesse de départ (px/s), e : élan à gagner en courant sans tomber, L : mètres, t : secondes au moins entre deux obstacles, f : part de hasard,
  // m : secondes accordées au-delà d'une allure de référence, k : tirage des obstacles, z : zones du sol ou de l'air, ch : un chariot fou suit.
  const DESSINES = [
    { titre: "Le couloir de la ZAC", lieu: "couloir", v: 195, e: 55, L: 390, t: 1.3, f: .5, m: 10.5, k: { petit: 5, fut: 3, large: 1 } },
    { titre: "Le quai, au lever du soleil", nouveau: "Flaques et bords de quai : bouton tenu, saut plus long", lieu: "quai", v: 203, e: 58, L: 420, t: 1.2, f: .5, m: 4.6, k: { petit: 3, fut: 2, flaque: 2, trou: 2, large: 1 } },
    { titre: "La réserve", nouveau: "Rayonnages bas : glissez dessous, bouton de gauche", lieu: "reserve", v: 209, e: 60, L: 440, t: 1.15, f: .45, m: 3.3, k: { petit: 3, fut: 1, bas: 4, large: 1, duo: 1 } },
    { titre: "La chambre froide négative", nouveau: "Sol givré : on file plus vite. Des glaçons tombent", lieu: "froid", v: 214, e: 62, L: 470, t: 1.12, f: .4, m: -1.8, k: { petit: 2, chute: 3, bas: 2, haie: 2, long: 1 }, z: [["glace", 38]] },
    { titre: "Les toits, la nuit", nouveau: "Sauts de toit en toit, et le vent vous porte ou vous freine", lieu: "toit", v: 220, e: 64, L: 490, t: 1.08, f: .4, m: 0.6, k: { trou: 4, bas: 2, petit: 1, haie: 2, large: 1, duo: 1 }, z: [["vent", 34], ["vent", -34]] },
    { titre: "Le chariot fou du sous-sol", nouveau: "Un chariot sans frein vous suit : chaque chute le rapproche", lieu: "sous", v: 224, e: 66, L: 490, t: 1.08, f: .4, m: 1.5, ch: 1, k: { flaque: 2, bas: 3, fut: 2, haie: 2, petit: 1, duo: 1 } },
    { titre: "Le tri des colis", nouveau: "Tapis roulants et bras d'automate : en haut ou en bas ?", lieu: "tri", v: 230, e: 68, L: 510, t: 1.05, f: .36, m: 1.6, k: { brasb: 3, brash: 3, petit: 2, large: 2, duo: 1, long: 1 }, z: [["tapis", 42], ["tapis", -40]] },
    { titre: "Le parvis sous la neige", nouveau: "Des boules de neige roulent vers vous", lieu: "neige", v: 236, e: 70, L: 540, t: 1.02, f: .34, m: -1.6, k: { roule: 4, haie: 2, flaque: 1, bas: 2, petit: 1, duo: 2 }, z: [["glace", 36]] },
    { titre: "L'héliport dans la tempête", nouveau: "Rafales plus fortes, bords de piste et projecteur", lieu: "heli", v: 242, e: 72, L: 560, t: 1, f: .32, m: 1.2, k: { trou: 3, roule: 2, bas: 2, long: 1, haie: 2, duo: 2, large: 1 }, z: [["vent", 50], ["vent", -46]] },
    { titre: "La grande tournée", nouveau: "Quatre lieux d'une traite, le chariot fou aux trousses", lieu: "couloir", lieux: ["couloir", "froid", "sous", "toit"], v: 246, e: 74, L: 600, t: .98, f: .3, m: -1, ch: 1, k: { petit: 1, large: 2, haie: 2, bas: 3, long: 1, trou: 2, chute: 2, roule: 1, duo: 2 }, z: [["glace", 34]] },
  ];
  const TOURNEES = [["les toits", 4], ["le tri", 6], ["le sous-sol", 5], ["la tempête", 8], ["le froid", 3], ["quatre lieux", 9]];
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      const k = n - DESSINES.length + 1, [nom, i] = TOURNEES[(k - 1) % TOURNEES.length], D = DESSINES[i];                  // tournées sans fin : les lieux reviennent, un peu plus durs à chaque fois
      p = Object.assign({}, D, { titre: "Tournée " + (2 + Math.floor((k - 1) / TOURNEES.length)) + " : " + nom, nouveau: undefined, v: Math.min(290, 248 + 3 * k), e: Math.min(84, 74 + k), L: 580 + Math.min(120, 5 * k), t: Math.max(.86, .98 - .01 * k), f: .3, m: D.m - Math.min(1.7, .5 + .28 * k), k: Object.assign({ duo: 2, haie: 2, bas: 2, long: 1 }, D.k) });
      if (k % 2 && !p.ch) p.ch = 1;
    }
    p.n = n; p.coef = 1 + n / 2; p.vref = p.v + p.e; p.long = p.L * M;
    p.temps = Math.round(p.long / (p.v + p.e * .7) + p.m);
    p.glisse = !!(p.k.bas || p.k.long || p.k.brash); p.objectif = "Livrer à " + p.L + " m en " + p.temps + " s" + (p.ch ? ", sans être rattrapé" : "");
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

  function parcours(p, graine) {
    const h = alea(graine), L = [], F = [], Z = [], vus = {}, sac = [], v = p.vref; let der = "", x = 2.5 * v;
    for (const k in p.k) for (let i = 0; i < p.k[k]; i++) sac.push(k);
    const poser = (k, x) => { const o = Object.assign({ k, x, x0: x, i: L.length }, TYPES[k]); if (k === "trou") o.w = Math.round(p.v * (.36 + .09 * h())); vus[k] = (vus[k] || 0) + 1; o.aide = vus[k] <= 2 && (o.grand || o.bas) && p.n < 9; o.graine = h(); L.push(o); return x + o.w; };
    if (p.z) for (let a = 3.5 * v, i = 0; a < p.long - 3 * v; i++) { const [k, dv] = p.z[i % p.z.length], w = v * (2.4 + 1.6 * h()); Z.push({ k, dv, x: a, w }); a += w + v * (1.6 + 1.6 * h()); }
    // Le début montre d'abord ce qui est nouveau : chaque sorte d'obstacle passe une fois avant que le hasard prenne la main.
    const debut = Object.keys(p.k).filter(k => k !== "duo").sort((a, b) => p.k[b] - p.k[a]);
    while (x < p.long - 1.3 * v) {
      let k = debut.shift() || sac[Math.floor(h() * sac.length)]; if (k === der && !debut.length) k = sac[Math.floor(h() * sac.length)]; der = k;
      if (k === "roule") x += .45 * v;                                                // il vient à la rencontre du joueur : place laissée devant lui
      if (k === "duo") {                                                              // deux obstacles rapprochés : deux sauts brefs, ou un saut puis une glissade
        x = poser("petit", x); x += (Z.some(z => z.dv > 0 && x > z.x - v && x < z.x + z.w) ? .8 : .64) * v; x = poser(p.glisse && h() < .5 ? "bas" : "petit", x); L[L.length - 2].duo = 1;
      } else x = poser(k, x);
      x += v * (p.t + p.f * h());
    }
    // Les flacons suivent la bonne trajectoire de chaque saut ; ceux d'or demandent un grand saut là où un petit suffit.
    const flacon = (x, y, k) => F.push({ x, y, k: k || "f" });
    L.forEach((o, i) => {
      const c = o.x + o.w / 2, r = h(), suiv = L[i + 1];
      if (o.vr || o.duo) return;
      if (o.bas) { if (r < .55) for (const d of [-14, 14]) flacon(c + d, 16); }
      else if (r < .5) { const A = arc(!!o.grand), [a, b] = fenetre(o.h, !!o.grand); for (const d of [-.13, 0, .13]) { const j = Math.round(((a + b) / 2 + d) / PAS); flacon(c + d * v, (A[j] || 0) + 42); } }
      else if (r < .72 && !o.grand) flacon(c, 146, "or");
      if (suiv && suiv.x - o.x - o.w > 1.35 * v && h() < .45) { const m = (o.x + o.w + suiv.x) / 2 - .1 * v; for (const d of [-26, 0, 26]) flacon(m + d, h() < .3 ? 34 : 40); }
    });
    // Le café (élan) et la surblouse (une chute épargnée) : au-dessus d'un espace libre, à prendre en sautant.
    const bonus = (k, part) => { let m = null; const vise = p.long * part; for (let i = 0; i < L.length - 1; i++) { const a = L[i].x + L[i].w, e = L[i + 1].x - a; if (e > 1.15 * v && !L[i + 1].vr && (!m || Math.abs(a - vise) < Math.abs(m - vise))) m = a + .42 * v; } if (m) { for (let j = F.length; j--;) if (Math.abs(F[j].x - m) < 60) F.splice(j, 1); flacon(m, 60, k); } };
    if (p.n > 0) bonus("cafe", .3 + .2 * h()); if (p.n > 1) bonus("robe", .55 + .25 * h());
    F.sort((a, b) => a.x - b.x); return { L, F, Z };
  }
  // Le temps d'un parcours sans faute, et le multiplicateur moyen quand tout est parfait : ils fixent l'échelle des points.
  function reference(p, q) {
    let x = 0, t = 0; while (x < p.long) { const z = q.Z.find(z => x >= z.x && x < z.x + z.w); x += (p.v + Math.min(p.e, p.e / 11 * t) + (z && z.k !== "vent" ? z.dv : 0)) * .05; t += .05; }
    let m = 0; const nb = Math.max(1, q.L.length); for (let i = 0; i < nb; i++) m += Math.min(4, 1.5 + .5 * i); return { nb, avance: Math.max(1, p.temps - t), moy: m / nb };
  }
  function creer(n, graine, elan) {
    const p = plan(n), q = parcours(p, graine || 1), ref = reference(p, q);
    return { ref, m: elan ? 1.5 : 1, cumul: 0, fautes: 0, attente: .9 + .5 * alea((graine || 1) + 77)(), canon: 0, impact: null, p, L: q.L, F: q.F, Z: q.Z, t: 0, acc: 0, x: 0, y: 0, vy: 0, v: p.v, elan: 0, sol: true, tenu: false, lache: true, demande: -9, tSaut: -9, xSaut: 0, tPose: -9, salto: null, saltoFait: 0, glisse: false, tGlisse: -9, bas: false, demG: -9,
      arret: 0, tChute: -9, der: null, i: 0, f: 0, serie: 0, style: 0, cafe: 0, robe: 0, ch: p.ch ? RH.chariot : 0, unite: 22 / Math.max(20, q.L.length), fini: false, reussi: false, cause: "", evt: [],
      st: { franchis: 0, parfaits: 0, justesse: 0, saltos: 0, flacons: 0, serie: 0, metres: 0 } };
  }
  const dire = (s, k, q) => { if (s.evt.length < 40) s.evt.push(Object.assign({ k, x: s.x, y: s.y }, q)); };
  const mult = s => s.m;
  const marquer = (s, v) => { s.style += v; return Math.max(10, Math.round(v * s.p.coef / 10) * 10); };
  const chrono = s => PTS.chrono * borne((s.p.temps - s.t) / s.ref.avance, 0, 1.1) * Math.min(1.1, s.cumul / Math.max(1, s.st.franchis + s.fautes) / s.ref.moy);
  const score = s => Math.floor(s.p.coef * Math.min(3000, (s.reussi ? 1000 + chrono(s) : 900 * borne(s.x / s.p.long, 0, 1)) + s.style) / 10) * 10;
  // Sauter : enfoncé (true), relâché (false). Un appui juste avant l'atterrissage est gardé ; un second appui en l'air lance un salto s'il reste le temps de le boucler.
  function sauter(s, on) {
    s.tenu = !!on; if (!on || s.fini) return;
    if (s.attente > 0) { if (!s.canon) { s.canon = -1; dire(s, "faux"); } return; }                // parti avant le signal : plus de départ canon
    if (s.t < CANON[1] && s.x < 400) { if (!s.canon) { s.canon = s.t >= CANON[0] ? 1 : -1; if (s.canon > 0) dire(s, "canon", { g: marquer(s, PTS.canon) }); else dire(s, "faux"); } return; }
    s.demande = s.t;
    if (!s.sol && !s.salto && s.arret <= 0 && s.t - s.tSaut > .08) { const reste = (s.vy + Math.sqrt(s.vy * s.vy + 2 * RH.g * s.y)) / RH.g; if (reste >= RH.salto) { s.salto = { t0: s.t }; s.demande = -9; dire(s, "tour"); } }
  }
  // Glisser : un appui bref dure une demi-seconde, tenu une seconde ; en l'air, il fait redescendre plus vite.
  function glisser(s, on) { s.bas = !!on; if (on && !s.fini) s.demG = s.t; }
  const zone = s => { for (const z of s.Z) if (s.x >= z.x && s.x < z.x + z.w) return z; return null; };
  const allure = (s, z, air) => s.p.v + s.elan + (s.cafe > 0 ? RH.cafe : 0) + (z ? (z.k === "vent" ? (air ? z.dv * 1.3 : 0) : z.dv) : 0);
  function chuter(s, o, dur) {
    o.touche = true; o.quand = s.t; s.der = o;
    if (s.robe && !o.trou) { s.robe = 0; s.cumul += s.m; dire(s, "robe", { o }); return; }                     // la surblouse encaisse : on passe à travers, la série continue
    s.serie = 0; s.fautes++; s.cumul++; s.avant = s.m; s.m = 1; s.tChute = s.t; s.arret = dur; s.elan *= .25; s.cafe = 0; s.y = 0; s.vy = 0; s.sol = true; s.demande = s.demG = -9; s.salto = null; s.glisse = false; dire(s, "chute", { o });
    if (o.trou) s.xTrou = s.x, s.x = o.x + o.w + 4;                                           // tombé dans le vide : remonté de l'autre côté
  }
  // L'écart entre le geste et l'instant idéal, noté au moment du geste : + trop tôt, - trop tard. Un petit obstacle accepte le saut bref comme le grand.
  function noter(s, type) {
    let i = s.i; while (s.L[i] && (s.L[i].touche || s.L[i].x + s.L[i].w < s.x)) i++; const o = s.L[i]; if (!o || !!o.bas !== (type === "glisse")) return;
    const g = geste(s, o, !!o.grand); if (g.dans > .5) return; let e = g.dans, m = g.marge; if (!o.bas && !o.grand) { const q = geste(s, o, true); if (Math.abs(q.dans) < Math.abs(e)) { e = q.dans; m = q.marge; } }
    o.ec = e; s.impact = { t: s.t, e, q: Math.abs(e) <= JUSTE ? 2 : Math.abs(e) <= m ? 1 : 0 };
  }
  function franchir(s, o) {
    if (o.touche) return; s.serie++; s.st.franchis++; if (s.serie > s.st.serie) s.st.serie = s.serie; let ras = false; const parfait = o.ec !== undefined && Math.abs(o.ec) <= JUSTE, av = s.m;
    if (parfait) { s.st.parfaits++; s.m = Math.min(4, s.m + .5); } s.cumul += s.m;
    let g = marquer(s, (PTS.net + (parfait ? PTS.vert : 0) + PTS.mult * (s.m - 1) / (s.ref.moy - 1)) / s.ref.nb);
    if (o.bas) ras = o.entree !== undefined && o.entree < .11; else ras = o.sol ? Math.min(o.appel === undefined ? 99 : o.appel, o.pose === undefined ? 99 : o.pose) < RH.bord : o.jeu < RH.ras;
    if (ras) { s.st.justesse++; g += marquer(s, PTS.ras * s.unite); }
    dire(s, "franchi", { o, g, ras, parfait, monte: s.m > av });
  }
  function poserPied(s) {
    s.y = 0; s.vy = 0; s.sol = true; s.tPose = s.t;
    if (s.salto) { s.salto = null; const o = s.L.slice(Math.max(0, s.i - 3), s.i + 2).find(o => !o.touche && !o.bas && o.x >= s.xSaut - DEMI && o.x + o.w <= s.x + DEMI + 4 && !o.fete); if (o) { o.fete = 1; s.st.saltos++; s.elan = Math.min(s.p.e + RH.sur, s.elan + RH.gainSalto); dire(s, "salto", { g: marquer(s, PTS.salto * s.unite) }); } else dire(s, "vide"); }
  }
  function unPas(s) {
    if (s.attente > 0) { s.attente -= PAS; if (s.attente <= 0) dire(s, "partez"); return; }
    s.t += PAS; const p = s.p;
    if (s.t >= p.temps) return finir(s, false, "temps");
    if (s.ch) { const vc = p.v + p.e * .5; s.ch = Math.min(RH.chariot, s.ch + ((s.arret > 0 ? 0 : s.v) - vc) * PAS); if (s.ch <= 0) return finir(s, false, "chariot"); }
    if (s.arret > 0) { s.arret -= PAS; s.v = 0; if (s.t - s.demande > RH.tampon) s.demande = -9; return; }
    const z = zone(s); s.elan = Math.max(s.elan, Math.min(p.e, s.elan + p.e / 11 * PAS)); s.cafe = Math.max(0, s.cafe - PAS); s.v = allure(s, z, !s.sol); s.x += s.v * PAS;
    if (s.sol && s.t - s.demande <= RH.tampon && !(s.glisse && dessous(s))) { noter(s, "saut"); s.sol = false; s.glisse = false; s.vy = RH.saut; s.tSaut = s.t; s.xSaut = s.x; s.demande = -9; s.lache = false; dire(s, "saut"); }
    if (!s.sol) {
      const ts = s.t - s.tSaut; if (!s.tenu) s.lache = true; const pique = s.t - s.demG <= .25 && s.bas && !s.salto;
      s.vy -= (!s.lache && !pique && ts >= RH.seuil && ts < RH.tenue ? RH.gTenu : pique ? RH.g * 2.6 : RH.g) * PAS; s.y += s.vy * PAS; if (pique) s.demG = s.t;
      if (s.y <= 0) poserPied(s);
    }
    if (s.sol && !s.glisse && s.t - s.demG <= RH.tampon) { noter(s, "glisse"); s.glisse = true; s.tGlisse = s.t; s.demG = -9; dire(s, "glisse"); }
    if (s.glisse) { const d = s.t - s.tGlisse; if (d > RH.glisse && (!s.bas || d > RH.glisseMax) && !dessous(s)) s.glisse = false; }
    // Obstacles
    const taille = s.glisse ? ACCROUPI : DEBOUT;
    for (let i = s.i; i < s.L.length && s.L[i].x < s.x + 700; i++) {
      const o = s.L[i], loin = o.x - s.x;
      if (o.vr && loin < 1.75 * p.vref && !o.touche) { o.x -= o.vr * PAS; o.roul = (o.roul || 0) + o.vr * PAS / 15; }
      if (o.k === "chute" && o.tb === undefined && loin < 1.2 * p.vref) { o.tb = s.t; dire(s, "tombe", { o }); }
      if (loin > 60 || o.touche) continue;
      const d = o.trou ? -6 : o.sol ? 0 : DEMI, dans = o.x < s.x + d && o.x + o.w > s.x - d;
      if (o.sol) { if (!s.sol && o.appel === undefined && s.xSaut <= o.x && s.xSaut > o.x - 200) o.appel = o.x - s.xSaut; if (s.sol && s.t === s.tPose && s.x >= o.x + o.w - 7) o.pose = s.x - o.x - o.w; }
      if (!dans) continue;
      if (o.bas) { if (o.entree === undefined) o.entree = s.t - s.tGlisse; if (s.y + taille > o.bas) chuter(s, o, RH.chute); }
      else { o.jeu = Math.min(o.jeu === undefined ? 99 : o.jeu, s.y - o.h); if (o.sol ? s.sol : s.y < o.h) chuter(s, o, o.trou ? 1 : RH.chute); }
    }
    let o = s.L[s.i]; while (o && o.x + o.w < s.x - DEMI && (s.sol || !o.sol || o.touche)) { franchir(s, o); o = s.L[++s.i]; }
    // Flacons et bonus
    while (s.f < s.F.length && s.F[s.f].x < s.x - 40) s.f++;
    for (let i = s.f; i < s.F.length && s.F[i].x < s.x + 22; i++) {
      const f = s.F[i]; if (f.pris || Math.abs(f.x - s.x) > 19 || f.y < s.y - 8 || f.y > s.y + taille + 8) continue; f.pris = s.t;
      if (f.k === "cafe") { s.cafe = RH.dCafe; dire(s, "cafe", { f }); } else if (f.k === "robe") { s.robe = 1; dire(s, "enfile", { f }); } else { s.st.flacons += 1; dire(s, "flacon", { f, g: marquer(s, f.k === "or" ? PTS.or * s.unite : PTS.flacons / Math.max(12, s.F.length)) }); }
    }
    if (s.x >= p.long) finir(s, true, "");
  }
  const dessous = s => { for (let i = s.i; i < s.L.length && s.L[i].x < s.x + 20; i++) { const o = s.L[i]; if (o.bas && !o.touche && o.x < s.x + DEMI + 3 && o.x + o.w > s.x - DEMI - 3) return true; } return false; };
  function finir(s, ok, cause) { s.fini = true; s.reussi = ok; s.cause = cause; if (ok && !s.fautes) { s.net = 1; marquer(s, PTS.faute); } s.st.metres = Math.floor(Math.min(s.x, s.p.long) / M); dire(s, ok ? "arrivee" : "perdu"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS - 1e-9 && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le geste juste pour l'obstacle à venir (étalon et banc d'essai) : saut ou glissade, dans combien de secondes, avec quelle tolérance de part et d'autre.
  function geste(s, o, grand) {
    const z = zone(s), v = allure(s, z, false), zo = s.Z.find(z => o.x >= z.x && o.x < z.x + z.w) || null, va = allure(s, zo, true), vr = o.vr && !o.touche ? o.vr : 0;
    if (o.bas) return { t: "glisse", dans: (o.x - DEMI - s.x) / v - .16, marge: .15, o };
    const [a, b] = fenetre(o.sol ? 0 : o.h + 1, grand), d = o.trou ? -6 : o.sol ? 0 : DEMI;
    return { t: "saut", grand, dans: (o.x + o.w / 2 - s.x - (va + vr) * (a + b) / 2) / (v + vr), marge: (b - a) / 2 - (o.w / 2 + d) / (va + vr), o };
  }
  function conseil(s, bref) {
    let i = s.i; while (s.L[i] && (s.L[i].touche || s.L[i].x + s.L[i].w < s.x + (s.L[i].bas ? 0 : 4))) i++; const o = s.L[i], q = s.L[i + 1]; if (!o) return null; if (o.bas) return geste(s, o);
    const pt = geste(s, o, false), gd = geste(s, o, true), g2 = q && geste(s, q, !q.bas && !!q.grand), serre = q && g2.dans < gd.dans + vol(true) + .06;
    return !o.grand && (serre || o.duo || (bref && pt.marge > .03)) ? pt : gd;
  }

  /* ================= Le dessin ================= */
  // La caméra suit le coureur, de trois quarts : au-dessus de lui, et la course monte vers la droite de l'écran (PENTE), pour lire la distance avant l'obstacle. Un point de l'espace : X le long de la course, Y la hauteur, z la profondeur (0 : le coureur ; + : vers le fond).
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, ""), F = 520, OEIL = 245, HAUT = 52, PENTE = .11, MUR = 175, PRES = -305;
  const teintes = {}, teinte = (c, f) => { const k = c + f; if (teintes[k]) return teintes[k]; const n = parseInt(c.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return teintes[k] = "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; };
  const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  const tir = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };                      // hasard fixe d'un élément de décor
  // Chaque lieu : sol (loin, près), mur (haut, bas), plafond, joints du sol, lumière (couleur, côté : -1 gauche, 1 droite ; force), ombre, brillance du sol, voile d'ambiance.
  const LIEUX = {
    couloir: { sol: ["#C9BEDF", "#EFE6D2"], mur: ["#F4F0FB", "#D3C9EC"], plafond: ["#B9AEDB", "#E6E0F5"], joint: "rgba(38,7,109,.13)", lum: ["#FFFFFF", 1, .28], ombre: .26, brille: .2 },
    quai: { sol: ["#A8674F", "#6E4A5C"], ciel: ["#3E3A7C", "#C8587A", "#FFB45E"], joint: "rgba(40,10,50,.22)", lum: ["#FFC27A", 1, .5], ombre: .42, brille: .16, long: 1 },
    reserve: { sol: ["#7A5A44", "#B08B62"], mur: ["#3A2A3E", "#5B4048"], plafond: ["#1E1428", "#3A2A3E"], joint: "rgba(30,10,30,.22)", lum: ["#FFD28A", -1, .4], ombre: .4, brille: .1 },
    froid: { sol: ["#8FBFD8", "#D8F0F8"], mur: ["#DDF1FA", "#8DBBD6"], plafond: ["#6F9FC0", "#B8DCEC"], joint: "rgba(20,70,120,.14)", lum: ["#BFEBFF", -1, .5], ombre: .2, brille: .34 },
    toit: { creux: "#0D0A2E", sol: ["#27264F", "#3D3A6B"], ciel: ["#05041C", "#141241", "#3A2E74"], joint: "rgba(170,180,255,.09)", lum: ["#AFC4FF", 1, .5], ombre: .5, brille: .1 },
    sous: { sol: ["#2E2A3A", "#4E4552"], mur: ["#3A2F3F", "#5A4642"], plafond: ["#120E1C", "#2A2230"], joint: "rgba(0,0,0,.25)", lum: ["#FF9B4A", -1, .5], ombre: .5, brille: .22 },
    tri: { sol: ["#56657A", "#9AA6B4"], mur: ["#24364E", "#48607C"], plafond: ["#101C2E", "#24364E"], joint: "rgba(10,25,50,.2)", lum: ["#BFFFE0", 1, .32], ombre: .36, brille: .2 },
    neige: { sol: ["#B7C3EA", "#F2F6FF"], ciel: ["#2B3B78", "#6E7FC0", "#E9B9C8"], joint: "rgba(80,100,180,.12)", lum: ["#FFE2B0", -1, .4], ombre: .22, brille: 0 },
    heli: { creux: "#0A101A", sol: ["#1F2B3A", "#33465A"], ciel: ["#060A14", "#14202F", "#2C4052"], joint: "rgba(160,200,230,.08)", lum: ["#D6F0FF", 1, .55], ombre: .5, brille: .4 },
  };
  const MOTS = { petit: "Carton renversé !", fut: "Aïe, le bidon !", haie: "Barrière accrochée !", large: "Chariot percuté !", flaque: "Ça glisse !", trou: "Repêché par le monte-charge !", bas: "Attention la tête !", long: "Attention la tête !", roule: "Percuté !", chute: "Lot tombé du rayon !", brasb: "Le bras était en bas !", brash: "Le bras était en haut !" };
  const PORTES = ["ONCO", "HÉMATO", "GASTRO", "PNEUMO", "URO"], AFFICHES = [[O, "ON NE JOUE PAS", "LES DOSES AUX DÉS"], [B, "CHARLOTTE EXIGÉE", "MEEPLES COMPRIS"], [G, "ÉCHEC ET MAT", "AUX GERMES"], [V, "DOUBLE SIX ?", "DOUBLE CONTRÔLE !"]];

  function jouer(el, opt) {
    const demo = opt.demo, haute = () => { const b = el.previousElementSibling, w = innerWidth - 12, h = innerHeight - (b && b.classList.contains("eg-jbar") ? b.offsetHeight : 56) - 14; return borne(Math.round(W * h / w), 600, 720); }, H = demo ? 600 : haute();   // un téléphone haut reçoit une image plus haute, sans bandes vides
    const s = demo ? demo.s : creer(opt.niveau, 1 + Math.floor(Math.random() * 1e9), opt.elan), p = s.p, { cv, xDe, liberer, ctx: ctx0 } = demo ? { cv: { width: 1.4 * W, style: {}, setAttribute() {} } } : monter(el, H); let ctx = ctx0;   // demo : une carte de règles emprunte la scène, sans commandes ni toile à elle
    const media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = !demo && media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "Le sprint du couloir. Le préparateur court tout seul. Sauter : Espace, flèche haut ou " + (p.glisse ? "moitié droite de l'écran" : "toucher l'écran") + ", tenir pour un grand saut, second appui en l'air pour un salto." + (p.glisse ? " Glisser : flèche bas ou moitié gauche de l'écran." : ""));
    let fiche = !!opt.fiche, ficheT = 0, clos = false, minuterie = 0, horl = 0, tFin = 0, dit = -1, secousse = 0, eclat = -9, trainee = -9, montee = -9, vert = -9, eclatC = Y, sX = 0, XJ = p.ch ? 104 : 76, k0 = mel(.92, .8, borne(p.n / 9, 0, 1)), HZ = Math.round(H * (H > 640 ? .66 : .7)) - OEIL * k0, cam = 0, camD = 0;
    const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const grains = [], bulles = [], halos = {}, zoneVue = { z: null }, etat = { hip: 34, dos: .15, a: .3, pa: .3, b: -.3, pb: .3, tour: 0 };

    /* ----- commandes ----- */
    const doigts = new Map(), clefs = { saut: false, glisse: false }; let jSaut = false, jGlisse = false;
    const maj = () => { let a = clefs.saut, b = clefs.glisse; doigts.forEach(k => { if (k === "saut") a = true; else b = true; }); if (fiche || clos) { a = b = false; } if (a !== jSaut) { jSaut = a; sauter(s, a); } if (b !== jGlisse) { jGlisse = b; glisser(s, b); } };
    // Un nouvel appui pendant qu'un autre dure encore (deux pouces) relance quand même le geste.
    const encore = k => { if (fiche || clos) return; if (k === "saut" && jSaut) { sauter(s, false); jSaut = false; } if (k === "glisse" && jGlisse) { glisser(s, false); jGlisse = false; } };
    const partir = () => { if (fiche && ficheT > .6) { fiche = false; doigts.clear(); vib("tic"); return true; } return fiche; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (partir()) return; const k = p.glisse && (e.button === 2 || xDe(e) < W / 2) ? "glisse" : "saut"; encore(k); doigts.set(e.pointerId, k); maj(); };
    const relache = e => { if (doigts.delete(e.pointerId)) maj(); }, tout = () => { doigts.clear(); clefs.saut = clefs.glisse = false; maj(); };
    const cle = e => { const k = e.key; return k === " " || k === "Spacebar" || k === "ArrowUp" ? "saut" : k === "ArrowDown" ? "glisse" : null; };
    const enfonce = e => { if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "") || e.ctrlKey || e.metaKey || e.altKey) return; const k = cle(e); if (!k && !(fiche && e.key === "Enter")) return; e.preventDefault(); if (e.repeat || partir() || !k) return; encore(k); clefs[k] = true; maj(); };
    const leve = e => { const k = cle(e); if (k) { clefs[k] = false; maj(); } }, cache = () => { if (document.hidden) tout(); }, non = e => { if (e.cancelable) e.preventDefault(); };
    const ECOUTES = [[cv, "pointerdown", appui], [window, "pointerup", relache], [window, "pointercancel", relache], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", tout], [document, "visibilitychange", cache], [cv, "touchstart", non, { passive: false }], [cv, "touchend", non, { passive: false }]];
    if (!demo) ECOUTES.forEach(([c, n, f, o]) => c.addEventListener(n, f, o)); const retirer = () => ECOUTES.forEach(([c, n, f, o]) => c.removeEventListener(n, f, o));

    /* ----- projection et formes ----- */
    const ech = z => k0 * F / (F + z), px = (X, z) => 180 + (X - cam) * ech(z), py = (Y, z) => HZ + (OEIL - Y) * ech(z), pd = (X, z) => 180 + (X - camD) * ech(z);
    const degr = (x0, y0, x1, y1, L) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => g.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return g; };
    const quad = (a, b, c, d, coul, trait) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fillStyle = coul; ctx.fill(); if (trait) { ctx.strokeStyle = trait; ctx.lineWidth = 1.4; ctx.lineJoin = "round"; ctx.stroke(); } };
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }, rond = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 6.3); ctx.fill(); };
    const bord = (x, y, w, h, r, c, t, e) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (c) { ctx.fillStyle = c; ctx.fill(); } if (t) { ctx.strokeStyle = t; ctx.lineWidth = e || 1.4; ctx.stroke(); } };
    const ENC = "rgba(24,4,70,.85)";
    // Un pavé posé dans l'espace : dessus éclairé, flanc dans l'ombre, face avant, arêtes. D : décalage de caméra du décor (P : objets de la course).
    function pave(X0, X1, Y0, Y1, z0, z1, c, o) {
      const q = o && o.fond ? pd : px, C0 = o && o.fond ? camD : cam, t = o && o.sans ? null : ENC, A = [q(X0, z0), py(Y0, z0)], b = [q(X1, z0), py(Y0, z0)], d = [q(X1, z0), py(Y1, z0)], e = [q(X0, z0), py(Y1, z0)];
      if (Y1 < OEIL) quad(e, d, [q(X1, z1), py(Y1, z1)], [q(X0, z1), py(Y1, z1)], teinte(c, .38), t); else if (Y0 > OEIL) quad(A, b, [q(X1, z1), py(Y0, z1)], [q(X0, z1), py(Y0, z1)], teinte(c, -.5), t);
      if (X0 > C0) quad(A, e, [q(X0, z1), py(Y1, z1)], [q(X0, z1), py(Y0, z1)], teinte(c, -.36), t); if (X1 < C0) quad(b, d, [q(X1, z1), py(Y1, z1)], [q(X1, z1), py(Y0, z1)], teinte(c, -.3), t);
      quad(A, b, d, e, degr(0, e[1], 0, A[1], [teinte(c, .1), c, teinte(c, -.16)]), t); return [e[0], e[1], d[0] - e[0], A[1] - e[1]];
    }
    const halo = c => { if (halos[c]) return halos[c]; const t = document.createElement("canvas"); t.width = t.height = 96; const g = t.getContext("2d"), q = g.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, rgba(c, 1)); q.addColorStop(.35, rgba(c, .4)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(0, 0, 96, 96); return halos[c] = t; };
    const lueur = (x, y, r, c, a, ry) => { if (a <= .01 || demo && (y + (ry || r) < demo.haut || x - r > 280)) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(halo(c), x - r, y - (ry || r), 2 * r, 2 * (ry || r)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; };
    const ombre = (X, w, z, a, haut) => { const L = LIEUX[ici], k = ech(z), dx = L.long ? -26 : -L.lum[1] * 8; ctx.fillStyle = "rgba(14,4,46," + L.ombre * (a === undefined ? 1 : a) + ")"; ctx.beginPath(); ctx.ellipse(px(X, z) + (dx - (haut || 0) * .1) * k, py(0, z) + 2, (w / 2 + (L.long ? 24 : 7)) * k, (L.long ? 6 : 8) * k, 0, 0, 6.3); ctx.fill(); };
    const repete = (z, pas, marge, f) => { const k = ech(z), a = Math.floor((camD - (180 + marge) / k) / pas), b = Math.ceil((camD + (180 + marge) / k) / pas); for (let i = a; i <= b; i++) f(i, i * pas, k); };
    let ici = p.lieu;

    /* ----- les lieux ----- */
    function piece(L) {                                                             // une pièce fermée : plafond, mur du fond, sol, en perspective
      const yp = py(330, MUR), ys = py(0, MUR); rect(0, 0, W, yp, degr(0, HAUT, 0, yp, L.plafond)); rect(0, yp, W, ys - yp, degr(0, yp, 0, ys, L.mur)); sol(L);
      ctx.strokeStyle = L.joint; ctx.lineWidth = 1.2; ctx.beginPath(); repete(MUR, 130, 60, (i, X) => { ctx.moveTo(pd(X, MUR), yp); ctx.lineTo(pd(X, PRES), py(330, PRES)); }); ctx.stroke();
      rect(0, yp - 1.5, W, 3, "rgba(20,5,60,.28)");
    }
    function sol(L, loin) {
      const z1 = loin || MUR, y = py(0, z1); rect(0, y, W, H + 60 - y, degr(0, y, 0, H, L.sol)); ctx.strokeStyle = L.joint; ctx.lineWidth = 1.5; ctx.beginPath();
      repete(z1, 90, 40, (i, X) => { ctx.moveTo(pd(X, z1), y); ctx.lineTo(pd(X, PRES), py(0, PRES)); }); for (const z of [100, 20, -60, -130, -190, -240]) { ctx.moveTo(0, py(0, z)); ctx.lineTo(W, py(0, z)); } ctx.stroke();
    }
    const plinthe = (h, c) => { const y = py(h, MUR), y2 = py(0, MUR); rect(0, y, W, y2 - y, c); rect(0, y, W, 1.5, "rgba(255,255,255,.35)"); };
    const neons = (pas, c, a) => { for (const z of [70, -110]) repete(z, pas, 90, (i, X, k) => { const y = py(328, z), y2 = py(328, z + 34), x = pd(X, z), x2 = pd(X + 90, z), x3 = pd(X, z + 34), x4 = pd(X + 90, z + 34); if (y < HAUT - 20) return; quad([x, y], [x2, y], [x4, y2], [x3, y2], c, "rgba(24,4,70,.35)"); lueur((x + x2) / 2, y + 4, 90 * k, c, a, 40 * k); });
      repete(20, pas, 90, (i, X, k) => lueur(pd(X + 45, -40), py(0, -40), 95 * k, c, a * .55, 22)); };
    const nappes = (z, pas, h, c, amp) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-10, H + 60); const k = ech(z); for (let x = -10; x <= W + 10; x += 14) { const X = camD + (x - 180) / k; ctx.lineTo(x, py(h + amp * (Math.sin(X / pas) + .5 * Math.sin(X / pas * 2.3 + 1)), z)); } ctx.lineTo(W + 10, H + 60); ctx.fill(); };
    const ciel = L => { rect(0, 0, W, H + 60, L.creux || L.sol[0]); rect(0, 0, W, py(0, 2600) + 30, degr(0, HAUT, 0, HZ + 20, L.ciel)); };       // fond plein à chaque image : rien ne laisse de traînée
    // Une ligne d'immeubles : façades à fenêtres, éclairées au hasard.
    const ville = (z, pas, hm, hv, c, f, part) => repete(z, pas, pas, (i, X, k) => { const h = hm + hv * tir(i * 3 + z), w = pas * (.7 + .32 * tir(i + z)), x = pd(X, z), y = py(h, z), wp = w * k, b = py(0, z); rect(x, y, wp, b - y + 40, c); if (tir(i * 7 + z) > .6) rect(x + wp * .4, y - 14 * k * 3, 2, 14 * k * 3, c); if (!f) return; const pw = wp / 5; ctx.fillStyle = f; for (let a = 0; a < 4; a++) for (let e = 0; e < 7; e++) if (tir(i * 31 + a * 7 + e * 13 + z) < part) ctx.fillRect(x + pw * (a + .7), y + 8 + e * 11 * Math.max(.7, k * 2), pw * .5, 5 * Math.max(.7, k * 2)); });
    const tombe = (n, vx, vy, r, c, long) => { if (calme) return; for (let i = 0; i < n; i++) { const pr = .5 + tir(i) * 1.1, x = ((tir(i * 3) * 500 - horl * vx * pr - cam * .35 * pr) % 420 + 420) % 420 - 30, y = HAUT + ((tir(i * 5) * 600 + horl * vy * pr) % 545); if (long) { ctx.strokeStyle = c; ctx.lineWidth = pr; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * .03 * pr, y + long * pr); ctx.stroke(); } else rond(x + Math.sin(horl * 1.4 + i) * 5, y, r * pr, c); } };
    const brume = (y, h, c, a, v) => { for (let i = 0; i < 7; i++) { const x = ((i * 83 + (calme ? 0 : horl * v * (1 + tir(i))) - camD * .5) % 520 + 520) % 520 - 80; ctx.globalAlpha = a; ctx.drawImage(halo(c), x - 100, y - h + 6 * Math.sin(i), 200, 2 * h); } ctx.globalAlpha = 1; };
    const affiche = (i, X, Y0) => { const a = AFFICHES[((i % 4) + 4) % 4], k = ech(MUR), x = pd(X, MUR), y = py(Y0, MUR); rect(x + 3, y + 4, 92 * k, 66 * k, "rgba(24,4,70,.18)"); bord(x, y, 92 * k, 66 * k, 2, C, ENC); rect(x + 4 * k, y + 4 * k, 84 * k, 24 * k, a[0]); rond(x + 46 * k, y + 12 * k, 4 * k, C); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(x + 36 * k, y + 26 * k); ctx.quadraticCurveTo(x + 46 * k, y + 8 * k, x + 56 * k, y + 26 * k); ctx.fill(); texte(ctx, a[1], x + 46 * k, y + 40 * k, 7.6 * k, N); texte(ctx, a[2], x + 46 * k, y + 52 * k, 7.6 * k, N); };

    const DECOR = {
      couloir(L) {
        piece(L); plinthe(74, "rgba(155,132,222,.42)");
        repete(MUR, 520, 160, (i, X, k) => {
          const x = pd(X, MUR), w = 104 * k, y = py(206, MUR), b = py(0, MUR), c = [P, B, "#F0D98A"][((i % 3) + 3) % 3]; rect(x - 7 * k, y - 6 * k, w + 14 * k, b - y + 6 * k, "#8F82BE"); rect(x, y, w, b - y, degr(x, 0, x + w, 0, [teinte(c, .25), c, teinte(c, -.2)])); ctx.strokeStyle = ENC; ctx.lineWidth = 1.2; ctx.strokeRect(x, y, w, b - y); ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, b); ctx.stroke();
          for (const d of [.14, .62]) { const hx = x + w * d; bord(hx, y + 20 * k, w * .24, 60 * k, 4, degr(hx, y, hx + w * .2, y + 60 * k, ["#DFF3FF", "#7FA9CF"]), ENC, 1); } rect(x + w * .44, y + 112 * k, 2.4, 20 * k, N); rect(x + w * .54, y + 112 * k, 2.4, 20 * k, N);
          bord(x + 4 * k, y - 34 * k, w - 8 * k, 22 * k, 4, N); texte(ctx, PORTES[((i % 5) + 5) % 5], x + w / 2, y - 22.5 * k, 12 * k, Y); affiche(i, X + 200, 214); affiche(i + 1, X + 330, 208);
        });
        const y = py(88, MUR - 14); rect(0, y, W, 5, "#A67C52"); rect(0, y, W, 1.6, "#E2BE94"); neons(300, "#FFFFFF", .34);
        repete(110, 780, 120, (i, X, k) => { const x = pd(X + 260, 110), b = py(0, 110); rect(x - 13 * k, b - 26 * k, 26 * k, 26 * k, degr(x - 13, 0, x + 13, 0, [O, "#A8481E"])); for (let j = 0; j < 7; j++) { ctx.strokeStyle = j % 2 ? "#3E9B76" : "#26735A"; ctx.lineWidth = 6 * k; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, b - 26 * k); ctx.quadraticCurveTo(x + (j - 3) * 6 * k, b - 62 * k, x + (j - 3) * 14 * k, b - (74 - Math.abs(j - 3) * 8) * k); ctx.stroke(); } });
      },
      quai(L) {
        ciel(L); const sx = 262 - (calme ? 0 : cam * .006), sy = HZ - 26; lueur(sx, sy, 170, "#FFB060", .75); rond(sx, sy, 30, "#FFF0C0"); lueur(sx, sy, 60, "#FFE9A8", .8);
        for (let i = 0; i < 5; i++) { const x = ((i * 110 - camD * .02) % 480 + 480) % 480 - 60, y = 96 + 30 * tir(i); ctx.fillStyle = "rgba(255,170,130," + (.25 + .1 * i % .3) + ")"; ctx.beginPath(); ctx.ellipse(x, y + i * 14, 54, 5, 0, 0, 6.3); ctx.ellipse(x + 22, y + i * 14 - 5, 30, 5, 0, 0, 6.3); ctx.fill(); }
        nappes(2600, 700, 150, "#7A3F6E", 70); ville(1500, 260, 90, 170, "#5A2F62", "#FFD98A", .22); sol({ sol: ["#8E5560", "#6B4157"], joint: "rgba(0,0,0,0)" }, 900);
        repete(420, 560, 200, (i, X, k) => {                                          // les camions à quai, à contre-jour
          const c = ["#4B3C7C", "#C75B3C", "#3C6E70"][((i % 3) + 3) % 3], q = { fond: 1 }; ctx.fillStyle = "rgba(30,6,50,.4)"; ctx.beginPath(); ctx.ellipse(pd(X + 130, 420), py(-60, 420), 190 * k, 12 * k, 0, 0, 6.3); ctx.fill();
          pave(X, X + 230, -30, 150, 400, 520, c, q); pave(X + 238, X + 310, -30, 100, 400, 520, teinteH(c), q); const x = pd(X, 400), k2 = ech(400); bord(pd(X + 252, 400), py(86, 400), 44 * k2, 34 * k2, 3, "#FFC98A", ENC, 1); texte(ctx, ["URGENT", "2 À 8 °C", "LOTS LIBÉRÉS"][((i % 3) + 3) % 3], x + 115 * k2, py(70, 400), 22 * k2, "#FFE8C8"); for (const d of [40, 190, 275]) { rond(pd(X + d, 400), py(-34, 400), 19 * k2, "#1C0D2E"); rond(pd(X + d, 400), py(-34, 400), 8 * k2, "#9A8AA8"); }
        });
        const y = py(0, MUR); rect(0, y, W, H + 60 - y, degr(0, y, 0, H, L.sol)); repete(MUR, 40, 30, (i, X, k) => quad([pd(X, MUR), y], [pd(X + 20, MUR), y], [pd(X + 26, MUR - 26), py(0, MUR - 26)], [pd(X + 6, MUR - 26), py(0, MUR - 26)], "#F2C744"));
        ctx.strokeStyle = L.joint; ctx.lineWidth = 1.5; ctx.beginPath(); repete(MUR, 180, 40, (i, X) => { ctx.moveTo(pd(X, MUR), y); ctx.lineTo(pd(X, PRES), py(0, PRES)); }); ctx.stroke(); lueur(sx, py(0, 0), 110, "#FFB060", .4, 90);
        repete(150, 420, 60, (i, X, k) => { const x = pd(X + 90, 150), b = py(0, 150), h = py(250, 150); rect(x - 4 * k, h, 8 * k, b - h, degr(x - 4, 0, x + 4, 0, ["#2A143E", "#2A143E", "#FFB878"])); rect(x - 4 * k, h, 40 * k, 6 * k, "#2A143E"); lueur(x + 34 * k, h + 8 * k, 26 * k, "#FFE3A0", .6); });
      },
      reserve(L) {
        piece(L); const rayon = (z, pas, sombre) => repete(z, pas, 40, (i, X, k) => { const x = pd(X, z), w = pas * .92 * k; for (let e = 0; e < 5; e++) { const y = py(18 + e * 62, z); for (let j = 0; j < 4; j++) { const r = tir(i * 17 + e * 5 + j * 3 + z), bw = w / 4 - 3, bh = (26 + 24 * r) * k; if (r < .14) continue; const c = ["#C98B4E", "#B9763A", "#D9A25C", "#8FA8C8", "#C8705C"][Math.floor(r * 4.99)], x2 = x + 2 + j * w / 4; rect(x2, y - bh, bw, bh, teinte(c, -sombre)); rect(x2, y - bh, bw, 2.5, teinte(c, .35 - sombre)); if (r > .5) rect(x2 + bw * .28, y - bh * .6, bw * .4, bh * .28, teinte("#FFFBF2", -sombre)); } rect(x - 2, y, w + 4, 4 * k + 1, teinte("#5C6FB0", -sombre)); rect(x - 2, y, w + 4, 1.2, teinte("#A9B8EA", -sombre)); } for (const d of [0, 1]) rect(x - 3 + d * w, py(330, z), 6 * k, py(0, z) - py(330, z), teinte("#46579A", -sombre)); });
        const y1 = py(330, MUR), y2 = py(0, MUR); rect(0, y1, W, y2 - y1, "#1A1022"); rayon(560, 330, .62); rect(0, y1, W, y2 - y1, "rgba(40,20,40,.25)"); ctx.save(); ctx.beginPath(); rayon(MUR, 230, .12); ctx.restore();
        repete(40, 360, 140, (i, X, k) => { const x = pd(X + 120, 40), y = py(292, 40); ctx.strokeStyle = "#120A1C"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, HAUT); ctx.lineTo(x, y); ctx.stroke(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .2; quad([x - 14, y + 8], [x + 14, y + 8], [x + 105 * k, py(0, 0)], [x - 105 * k, py(0, 0)], degr(0, y, 0, py(0, 0), ["rgba(255,205,120,1)", "rgba(255,190,100,0)"])); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#3C6E70"; ctx.beginPath(); ctx.moveTo(x - 20 * k, y + 10 * k); ctx.quadraticCurveTo(x, y - 26 * k, x + 20 * k, y + 10 * k); ctx.fill(); lueur(x, y + 10 * k, 34 * k, "#FFE0A0", .9); lueur(x, py(0, -20), 110 * k, "#FFC878", .34, 26); });
        for (let i = 0; i < (calme ? 0 : 16); i++) rond(((tir(i) * 420 - cam * .6 - horl * 6) % 400 + 400) % 400 - 20, 120 + 250 * tir(i * 3) + 8 * Math.sin(horl + i), 1.1, "rgba(255,230,170,.5)");
      },
      froid(L) {
        piece(L); repete(MUR, 150, 40, (i, X, k) => { const x = pd(X, MUR), y = py(330, MUR), b = py(0, MUR); rect(x, y, 2, b - y, "rgba(40,90,140,.3)"); rect(x + 2, y, 1.5, b - y, "rgba(255,255,255,.7)"); });
        repete(MUR - 20, 430, 160, (i, X, k) => {                                      // rayonnages d'inox givrés et évaporateurs à hélices
          const z = MUR - 20; for (let e = 0; e < 3; e++) { const y = py(40 + e * 52, z), x = pd(X, z), w = 210 * k; for (let j = 0; j < 7; j++) { const r = tir(i * 9 + e * 4 + j), c = ["#5F8FC8", "#E08A5A", "#8E7AD0", "#4EA888"][Math.floor(r * 3.99)], bx = x + 6 + j * 29 * k, bh = (24 + 10 * r) * k; bord(bx, y - bh, 20 * k, bh, 3, degr(bx, 0, bx + 20 * k, 0, [teinte(c, .5), c, teinte(c, -.2)])); rect(bx + 4 * k, y - bh * .7, 12 * k, bh * .32, "#F4FBFF"); rect(bx, y - bh - 3, 20 * k, 4, "#FFFFFF"); } rect(x, y, w, 4 * k, "#7E9DB4"); rect(x, y - 1.4, w, 2, "#FFFFFF"); for (let j = 0; j < 9; j++) { const gx = x + 8 + j * 23 * k, gh = (6 + 14 * tir(i + e + j * 3)) * k; ctx.fillStyle = "rgba(235,250,255,.9)"; ctx.beginPath(); ctx.moveTo(gx - 2.5, y + 3); ctx.lineTo(gx + 2.5, y + 3); ctx.lineTo(gx, y + 3 + gh); ctx.fill(); } }
          const vx = pd(X + 320, z), vy = py(262, z); bord(vx - 62 * k, vy - 34 * k, 124 * k, 68 * k, 5, degr(0, vy - 34, 0, vy + 34, ["#F2FBFF", "#9DBFD4"]), ENC); for (const d of [-30, 30]) { rond(vx + d * k, vy, 25 * k, "#2D4C68"); ctx.save(); ctx.translate(vx + d * k, vy); ctx.rotate(calme ? 0 : horl * 5); ctx.fillStyle = "#9CC4DC"; for (let a = 0; a < 4; a++) { ctx.rotate(1.571); ctx.beginPath(); ctx.ellipse(12 * k, 0, 11 * k, 4.5 * k, .4, 0, 6.3); ctx.fill(); } ctx.restore(); rond(vx + d * k, vy, 4 * k, "#F2FBFF"); }
          for (let j = 0; j < 8; j++) { const gx = vx + (j - 3.5) * 15 * k, gh = (12 + 24 * tir(i * 3 + j)) * k; ctx.fillStyle = "rgba(214,242,255,.95)"; ctx.beginPath(); ctx.moveTo(gx - 3, vy + 34 * k); ctx.lineTo(gx + 3, vy + 34 * k); ctx.lineTo(gx, vy + 34 * k + gh); ctx.fill(); } bord(vx - 30 * k, vy + 92 * k, 60 * k, 26 * k, 4, "#10243C"); texte(ctx, "-20 °C", vx, vy + 105.5 * k, 14 * k, "#7FE8FF");
        });
        neons(340, "#CFF2FF", .4); brume(py(0, 90), 26, "#F4FCFF", .5, 12);
      },
      toit(L) {
        ciel(L); for (let i = 0; i < 60; i++) { const a = .35 + .5 * tir(i * 3); rect(tir(i) * W, HAUT + tir(i * 7) * 190, 1.6, 1.6, "rgba(235,240,255," + (calme ? a : a * (.75 + .25 * Math.sin(horl * 1.5 + i))) + ")"); }
        const lx = 286, ly = 122; lueur(lx, ly, 110, "#9FB4FF", .5); rond(lx, ly, 27, "#F4F1DE"); rond(lx - 8, ly - 5, 5, "rgba(170,170,190,.45)"); rond(lx + 9, ly + 8, 7, "rgba(170,170,190,.35)"); rond(lx + 6, ly - 11, 3, "rgba(170,170,190,.4)");
        ville(2600, 420, 330, 560, "#1B1850", "#8E86D8", .3); ville(1300, 270, 110, 300, "#141040", "#FFD98A", .34); lueur(180, HZ + 40, 260, "#6C4AB8", .35, 60); ville(640, 210, -60, 150, "#0D0A2E", "#FFC76A", .3);
        const y = py(0, MUR); rect(0, y, W, H + 60 - y, degr(0, y, 0, H, L.sol)); ctx.strokeStyle = L.joint; ctx.lineWidth = 1.5; ctx.beginPath(); repete(MUR, 110, 40, (i, X) => { ctx.moveTo(pd(X, MUR), y); ctx.lineTo(pd(X, PRES), py(0, PRES)); }); ctx.stroke(); pave(camD - 900, camD + 900, 0, 26, MUR - 14, MUR, "#4A4780", { fond: 1, sans: 1 });
        repete(120, 460, 140, (i, X, k) => { const r = ((i % 3) + 3) % 3, q = { fond: 1 }; if (r === 0) { pave(X, X + 90, 0, 62, 90, 150, "#5C6A9C", q); const x = pd(X + 45, 90), yy = py(34, 90); rond(x, yy, 22 * ech(90), "#20244C"); ctx.save(); ctx.translate(x, yy); ctx.rotate(calme ? 0 : horl * 4); ctx.strokeStyle = "#8FA2DC"; ctx.lineWidth = 4; for (let a = 0; a < 3; a++) { ctx.rotate(1.047); ctx.beginPath(); ctx.moveTo(-16 * k, 0); ctx.lineTo(16 * k, 0); ctx.stroke(); } ctx.restore(); if (!calme) for (let j = 0; j < 4; j++) { const u = (horl * .3 + j / 4) % 1; ctx.globalAlpha = .28 * (1 - u); ctx.drawImage(halo("#C8D2FF"), pd(X + 40, 120) - 20 - 30 * u + 18 * u, py(70 + 120 * u, 120) - 20 - 20 * u, 40 + 60 * u, 40 + 40 * u); } ctx.globalAlpha = 1; }
          else if (r === 1) { for (const d of [0, 70]) rect(pd(X + d, 130), py(70, 130), 5 * k, py(0, 130) - py(70, 130), "#2A2858"); const x = pd(X - 8, 130), w = 92 * k; bord(x, py(168, 130), w, 100 * k, 5, degr(x, 0, x + w, 0, ["#2C2A58", "#4C4A88", "#8C9AD8"]), ENC); ctx.fillStyle = "#3A3870"; ctx.beginPath(); ctx.moveTo(x - 3, py(168, 130)); ctx.lineTo(x + w / 2, py(204, 130)); ctx.lineTo(x + w + 3, py(168, 130)); ctx.fill(); }
          else { const x = pd(X + 30, 130), b = py(0, 130), h = py(220, 130); ctx.strokeStyle = "#5E5CA0"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x, h); for (let j = 0; j < 4; j++) { ctx.moveTo(x - (20 - j * 4), h + 12 + j * 14); ctx.lineTo(x + 20 - j * 4, h + 12 + j * 14); } ctx.stroke(); lueur(x, h, 16, "#FF4A4A", .5 + (calme ? 0 : .4 * Math.sin(horl * 2.4))); rond(x, h, 2.4, "#FF8080"); } });
      },
      sous(L) {
        piece(L); const y1 = py(330, MUR), y2 = py(0, MUR); ctx.fillStyle = "rgba(0,0,0,.16)"; for (let r = 0; r < 12; r++) { const y = y1 + r * (y2 - y1) / 12; ctx.fillRect(0, y, W, 1.3); repete(MUR, 64, 10, (i, X) => ctx.fillRect(pd(X + (r % 2) * 32, MUR), y, 1.3, (y2 - y1) / 12)); }
        repete(MUR, 400, 170, (i, X, k) => { const x = pd(X, MUR), w = 210 * k, t = py(200, MUR); ctx.fillStyle = degr(0, t - 40, 0, y2, ["#06040C", "#1C1420"]); ctx.beginPath(); ctx.moveTo(x, y2); ctx.lineTo(x, t); ctx.quadraticCurveTo(x + w / 2, t - 70 * k, x + w, t); ctx.lineTo(x + w, y2); ctx.fill(); ctx.strokeStyle = "#7A5C4C"; ctx.lineWidth = 6 * k; ctx.stroke(); lueur(x + w / 2, t + 40 * k, 60 * k, "#FF8A3A", .3); });
        for (const [h, z, r, c] of [[286, 120, 9, "#8A5A48"], [262, 130, 6, "#4F6E78"], [238, 140, 5, "#8C7A3E"]]) { const y = py(h, z), e = r * 2 * ech(z); rect(0, y - e / 2, W, e, degr(0, y - e / 2, 0, y + e / 2, [teinte(c, .4), c, teinte(c, -.6)])); repete(z, 220, 20, (i, X, k) => rect(pd(X + h, z), y - e / 2 - 2, 9 * k, e + 4, teinte(c, -.3))); }
        repete(150, 330, 160, (i, X, k) => { const x = pd(X + 90, 150), y = py(218, 150), a = horl * 2.6 + i; bord(x - 7, y - 3, 14, 8, 3, "#2A2030"); rond(x, y - 6, 6, "#FF9A2E"); const u = calme ? .5 : .5 + .4 * Math.sin(a); lueur(x, y - 6, 60 * k + 50, "#FF8A2A", u * .8); lueur(x + (calme ? 0 : Math.cos(a) * 70), py(0, 40), 90, "#FF7A20", .3 * u, 22); });
      },
      tri(L) {
        piece(L); const y2 = py(0, MUR);
        repete(MUR, 360, 60, (i, X, k) => { const x = pd(X, MUR); rect(x, py(330, MUR), 16 * k, y2 - py(330, MUR), degr(x, 0, x + 16 * k, 0, ["#7A93B4", "#2C4260"])); bord(x + 60 * k, py(300, MUR), 150 * k, 44 * k, 4, "#0C1626", "#6F8AAE"); texte(ctx, ["DÉPART 14 H", "LOT CONFORME", "PLACE AU TRI"][((i % 3) + 3) % 3], x + 135 * k, py(277, MUR), 15 * k, "#7BF0B8"); });
        const bande = (h, z, v, c) => { const y = py(h, z), k = ech(z), d = calme ? 0 : horl * v; rect(0, y, W, 12 * k, degr(0, y, 0, y + 12 * k, ["#9FB2C8", "#33455C"])); repete(z, 46, 10, (i, X) => rond(pd(X, z), y + 14 * k, 4 * k, "#1A2638")); const pas = 130, k1 = k, a0 = Math.floor((camD - d - 240 / k1) / pas), a1 = Math.ceil((camD - d + 240 / k1) / pas); for (let i = a0; i <= a1; i++) { const X = i * pas + d, r = tir(i * 5 + h), w = 40 + 30 * r, hh = 24 + 26 * tir(i + h); pave(X, X + w, h, h + hh, z, z + 34, [c, "#D9A25C", "#E8BC7C", "#8E7AD0"][Math.floor(r * 3.99)], { fond: 1 }); } };
        bande(196, 160, 55, "#C98B4E"); repete(158, 210, 20, (i, X, k) => rect(pd(X, 158), py(194, 158), 7 * k, py(0, 158) - py(194, 158), "#2B3E58")); bande(74, 130, -80, "#D8705C"); repete(128, 170, 20, (i, X, k) => rect(pd(X + 40, 128), py(72, 128), 7 * k, py(0, 128) - py(72, 128), "#2B3E58"));
        repete(100, 640, 120, (i, X, k) => { const x = pd(X + 210, 140), y = py(196, 140), a = calme ? .3 : .4 * Math.sin(horl * 1.3 + i); ctx.save(); ctx.translate(x, py(320, 140)); ctx.lineCap = "round"; for (const [l, c] of [[13, "#1B1030"], [9, O]]) { ctx.strokeStyle = c; ctx.lineWidth = l * k; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * 50 * k, 44 * k); ctx.lineTo(Math.sin(a) * 12 * k, 84 * k); ctx.stroke(); } rond(Math.sin(a) * 50 * k, 44 * k, 7 * k, Y); ctx.restore(); });
        neons(320, "#DFFFF0", .3);
      },
      neige(L) {
        ciel(L); nappes(2600, 900, 120, "#5C6BB0", 90); const f = 700; repete(f, 900, 300, (i, X) => {                                                  // l'hôpital, fenêtres allumées, toits enneigés
          pave(X, X + 520, 0, 330, f, f + 200, "#5B5590", { fond: 1, sans: 1 }); pave(X + 180, X + 340, 0, 420, f - 30, f + 200, "#6C64A6", { fond: 1, sans: 1 }); const k = ech(f); for (let a = 0; a < 11; a++) for (let e = 0; e < 5; e++) { if (a > 3 && a < 7) continue; rect(pd(X + 20 + a * 45, f), py(300 - e * 56, f), 26 * k, 32 * k, tir(i * 5 + a * 3 + e * 11) < .62 ? "#FFD98A" : "#3B3A70"); } for (const [a, b, h, z] of [[-8, 188, 336, f], [332, 528, 336, f], [172, 348, 428, f - 30]]) bord(pd(X + a, z), py(h, z), (b - a) * ech(z), 9, 4, "#F4F7FF"); const cx = pd(X + 260, f - 30), cy = py(360, f - 30); rect(cx - 4, cy - 12, 8, 24, "#FFFBF2"); rect(cx - 12, cy - 4, 24, 8, "#FFFBF2"); lueur(cx, cy, 34, "#FFE9C0", .5); lueur(pd(X + 260, f), py(30, f), 90, "#FFC878", .5, 40); });
        sol(L, 700); const y0 = py(0, 560); rect(0, y0, W, 26, "rgba(255,255,255,.25)");
        const sapin = (z, pas, dec, h, c) => repete(z, pas, 90, (i, X, k) => { const x = pd(X + dec + 60 * tir(i * 3), z), b = py(0, z), q = h * (.8 + .4 * tir(i + dec)) * k; rect(x - 3 * k, b - 12 * k, 6 * k, 14 * k, "#4A3046"); for (let j = 0; j < 4; j++) { const y = b - 10 * k - j * q * .22, w = q * (.34 - j * .07); ctx.fillStyle = teinte(c, -j * .04); ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + 5 * k, x + w, y); ctx.lineTo(x, y - q * .36); ctx.fill(); ctx.fillStyle = "#EEF3FF"; ctx.beginPath(); ctx.moveTo(x - w * .62, y - q * .125); ctx.quadraticCurveTo(x - w * .1, y - q * .05, x + w * .3, y - q * .17); ctx.lineTo(x, y - q * .36); ctx.fill(); } });
        sapin(420, 230, 30, 190, "#2F5C70"); sapin(230, 390, 160, 230, "#24604F");
        repete(170, 480, 110, (i, X, k) => { const x = pd(X + 60, 170), b = py(0, 170), h = py(228, 170); rect(x - 3.5 * k, h, 7 * k, b - h, degr(x - 3, 0, x + 3, 0, ["#5E5A9C", "#1C1846"])); bord(x - 13 * k, h - 24 * k, 26 * k, 26 * k, 5, "#FFE6A8", "#1C1846"); bord(x - 16 * k, h - 30 * k, 32 * k, 9 * k, 4, "#F4F7FF"); lueur(x, h - 12 * k, 66, "#FFD88A", .55); lueur(x, py(0, 90), 100, "#FFD88A", .35, 26); });
        ctx.fillStyle = "rgba(255,255,255,.55)"; repete(120, 260, 80, (i, X, k) => { ctx.beginPath(); ctx.ellipse(pd(X, 130), py(2, 130), 90 * k, 12 * k, 0, 0, 6.3); ctx.fill(); });
      },
      heli(L) {
        ciel(L); for (let i = 0; i < 6; i++) { const x = ((i * 97 - camD * .05 - (calme ? 0 : horl * 22)) % 560 + 560) % 560 - 100; ctx.globalAlpha = .5; ctx.drawImage(halo(i % 2 ? "#33485C" : "#1A2836"), x - 90, 60 + 26 * i % 90, 200, 90); } ctx.globalAlpha = 1;
        ville(2200, 380, 120, 330, "#0C1420", "#C8A860", .16); ville(1000, 260, -80, 150, "#0A101A", "#FFC76A", .12);
        const hx = 238 + (calme ? 0 : 26 * Math.sin(horl * .5)), hy = 142 + (calme ? 0 : 7 * Math.sin(horl * 1.3)), cible = 150 + (calme ? 0 : 80 * Math.sin(horl * .6)); ctx.globalCompositeOperation = "lighter"; quad([hx - 5, hy + 20], [hx + 5, hy + 20], [cible + 62, py(0, 30)], [cible - 62, py(0, 30)], degr(0, hy, 0, py(0, 30), ["rgba(214,240,255,.5)", "rgba(214,240,255,.06)"])); ctx.globalCompositeOperation = "source-over";
        const y = py(0, MUR); rect(0, y, W, H + 60 - y, degr(0, y, 0, H, L.sol)); pave(camD - 900, camD + 900, 0, 8, MUR - 6, MUR, "#8C2F2F", { fond: 1, sans: 1 });
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(-.06); ctx.fillStyle = "#C23B2A"; ctx.beginPath(); ctx.ellipse(0, 0, 40, 18, 0, 0, 6.3); ctx.fill(); quadL([[28, -8], [92, -12], [94, -4], [26, 8]], "#A93020"); quadL([[86, -12], [98, -28], [102, -26], [96, -4]], "#C23B2A"); ctx.fillStyle = degr(-36, -14, -8, 8, ["#E4F6FF", "#5F88A8"]); ctx.beginPath(); ctx.ellipse(-20, -3, 19, 12, .1, 0, 6.3); ctx.fill(); rect(8, -7, 5, 15, C); rect(3, -2, 15, 5, C); ctx.strokeStyle = "#0C1420"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-26, 26); ctx.lineTo(24, 26); ctx.moveTo(-12, 16); ctx.lineTo(-14, 26); ctx.moveTo(12, 16); ctx.lineTo(14, 26); ctx.moveTo(0, -18); ctx.lineTo(0, -25); ctx.stroke(); ctx.fillStyle = "rgba(200,225,240,.3)"; ctx.beginPath(); ctx.ellipse(0, -26, 78, 4.5, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = "rgba(230,245,255,.7)"; ctx.beginPath(); const ra = calme ? 60 : 78 * Math.cos(horl * 9); ctx.moveTo(-ra, -26); ctx.lineTo(ra, -26); ctx.stroke(); ctx.restore(); lueur(hx, hy + 20, 22, "#E8F8FF", .9); lueur(cible, py(0, 30), 86, "#D6F0FF", .5, 26);
        repete(-20, 760, 200, (i, X) => { ctx.strokeStyle = "rgba(240,240,225,.5)"; ctx.lineWidth = 7; const e = [[X, 150], [X, -170], [X, -10], [X + 170, -10], [X + 170, 150], [X + 170, -170]].map(([a, z]) => [pd(a, z), py(0, z)]); ctx.beginPath(); ctx.moveTo(...e[0]); ctx.lineTo(...e[1]); ctx.moveTo(...e[2]); ctx.lineTo(...e[3]); ctx.moveTo(...e[4]); ctx.lineTo(...e[5]); ctx.stroke(); });
        repete(150, 150, 30, (i, X, k) => { const x = pd(X, 150), yy = py(6, 150); rond(x, yy, 3, "#FFE9A0"); lueur(x, yy, 20, i % 2 ? "#FFD060" : "#60D0FF", .7); });
        repete(150, 620, 120, (i, X, k) => { const x = pd(X + 330, 150), h = py(230, 150), z = zone(s), sens = z && z.k === "vent" ? Math.sign(z.dv) : -.25; rect(x - 2, h, 4, py(0, 150) - h, "#7C8CA0"); for (let j = 0; j < 4; j++) { const u = calme ? 0 : 3 * Math.sin(horl * 7 + j); quad([x + sens * j * 15, h + j * 1.5 + u], [x + sens * (j + 1) * 15, h + (j + 1) * 1.5 + u], [x + sens * (j + 1) * 15, h + 15 - j * 1.5 + u], [x + sens * j * 15, h + 17 - j * 1.5 + u], j % 2 ? C : O); } });
      },
    };
    const quadL = (L, c) => { ctx.fillStyle = c; ctx.beginPath(); L.forEach(q => ctx.lineTo(q[0], q[1])); ctx.closePath(); ctx.fill(); }, teinteH = c => ({ "#4B3C7C": "#6A56A8", "#C75B3C": "#E07850", "#3C6E70": "#528E90" })[c] || c;
    const lieuA = X => p.lieux ? p.lieux[borne(Math.floor(X / p.long * p.lieux.length), 0, p.lieux.length - 1)] : p.lieu;
    function fond() {
      if (!p.lieux) { DECOR[ici](LIEUX[ici]); return; } const pas = p.long / p.lieux.length, i = Math.round(cam / pas), Xb = i * pas, x = px(Xb, 0);   // la grande tournée : un sas sépare deux lieux
      if (i <= 0 || i >= p.lieux.length || x < -330 || x > W + 330) { DECOR[ici = lieuA(cam)](LIEUX[ici]); return; }
      const bordS = [[px(Xb, -430), py(330, -430)], [px(Xb, MUR), py(330, MUR)], [px(Xb, MUR), py(0, MUR)], [px(Xb, -430), py(0, -430)]];
      const coupe = (cote, l) => { ctx.save(); ctx.beginPath(); ctx.moveTo(cote, Math.min(0, bordS[0][1])); bordS.forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(cote, Math.max(H, bordS[3][1])); ctx.clip(); ici = l; DECOR[l](LIEUX[l]); ctx.restore(); }; coupe(-2000, p.lieux[i - 1]); coupe(2000, p.lieux[i]);   // la coupure suit la perspective du sol et du plafond
      quad([px(Xb, MUR), py(330, MUR)], [px(Xb + 24, MUR), py(330, MUR)], [px(Xb + 24, MUR), py(0, MUR)], [px(Xb, MUR), py(0, MUR)], "#3A2A70"); pave(Xb, Xb + 26, 0, 330, 70, MUR, "#6A56A8"); pave(Xb, Xb + 26, 190, 330, -70, 70, "#7C68BC"); texte(ctx, "SAS", px(Xb + 13, -70), py(212, -70), 13, Y); lueur(px(Xb + 13, 0), py(180, 0), 60, i % 2 ? "#7BE0B0" : "#FFD060", .5); ici = lieuA(s.x);
    }
    function sasDevant() { if (!p.lieux) return; const pas = p.long / p.lieux.length, i = Math.round(cam / pas); if (i <= 0 || i >= p.lieux.length) return; const Xb = i * pas; if (Math.abs(px(Xb, -80) - 180) < 260) pave(Xb + 8, Xb + 16, 0, 330, -84, -74, "#8E7AD0"); }

    /* ----- le sol de la course : givre, tapis, vent, vides ----- */
    // Le couloir du joueur : bande claire, deux lignes nettes, un trait tous les deux mètres (un long tous les dix), qui défilent avec la course.
    function couloirSol() {
      const L = LIEUX[ici], a = 58, b = -58, clair = L.ombre < .3, x = z => [px(cam - 700, z), px(cam + 700, z)], A = x(a), Bz = x(b); quad([A[0], py(0, a)], [A[1], py(0, a)], [Bz[1], py(0, b)], [Bz[0], py(0, b)], clair ? "rgba(74,36,150,.17)" : "rgba(255,255,255,.13)");
      const trait = clair ? "rgba(58,20,130,.62)" : "rgba(255,255,255,.72)"; for (const z of [a, b]) { const e = 2.6 * ech(z); rect(0, py(0, z) - e / 2, W, e, trait); } ctx.fillStyle = clair ? "rgba(58,20,130,.2)" : "rgba(255,255,255,.2)"; for (const z of [118, -128, -205]) ctx.fillRect(0, py(0, z), W, 1.6);
      for (let i = Math.floor((cam - 260) / 50); i < (cam + 260) / 50; i++) { const X = i * 50, g = i % 5 === 0, z1 = g ? b : b + 26, e = g ? 5 : 3; quad([px(X, z1), py(0, z1)], [px(X + e, z1), py(0, z1)], [px(X + e, g ? a : b), py(0, g ? a : b)], [px(X, g ? a : b), py(0, g ? a : b)], g ? (clair ? "rgba(58,20,130,.3)" : "rgba(255,255,255,.3)") : trait); if (!g) quad([px(X, a), py(0, a)], [px(X + e, a), py(0, a)], [px(X + e, a - 22), py(0, a - 22)], [px(X, a - 22), py(0, a - 22)], trait); }
    }
    function zones() {
      couloirSol(); if (!s.L.slice(Math.max(0, s.i - 1), s.i + 2).some(o => o.trou && o.x < s.x + 20 && o.x + o.w > s.x - 20)) { const k = ech(0); ctx.beginPath(); ctx.ellipse(px(sX, 0), py(0, 0) + 1, 31 * k, 10 * k, 0, 0, 6.3); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = Y; ctx.lineWidth = 2.6; ctx.stroke(); }   // le repère du joueur, au sol
      for (const z of s.Z) {
        if (px(z.x, PRES) > W + 60 && px(z.x, MUR) > W || px(z.x + z.w, PRES) < -60 && px(z.x + z.w, MUR) < 0) continue; const X1 = z.x + z.w;
        if (z.k === "glace") { const a = 90, b = -110; quad([px(z.x, b), py(0, b)], [px(X1, b), py(0, b)], [px(X1, a), py(0, a)], [px(z.x, a), py(0, a)], "rgba(196,236,255,.62)", "rgba(255,255,255,.9)"); ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let X = Math.max(z.x, cam - 260); X < Math.min(X1 - 40, cam + 260); X += 1) { X = Math.ceil(X / 70) * 70; const d = tir(X) * 120 - 50; ctx.moveTo(px(X, d), py(0, d)); ctx.lineTo(px(X + 34, d + 26), py(0, d + 26)); ctx.moveTo(px(X + 12, d - 8), py(0, d - 8)); ctx.lineTo(px(X + 34, d + 8), py(0, d + 8)); } ctx.stroke(); }
        else if (z.k === "tapis") { const a = 62, b = -74; quad([px(z.x, b), py(0, b)], [px(X1, b), py(0, b)], [px(X1, a), py(0, a)], [px(z.x, a), py(0, a)], degr(0, py(0, a), 0, py(0, b), ["#1C2A3C", "#34485E"]), "#0C1626"); const d = calme ? 0 : horl * z.dv * 2 % 44; ctx.lineWidth = 3.4; ctx.strokeStyle = z.dv > 0 ? "rgba(123,240,184,.8)" : "rgba(255,150,90,.85)"; ctx.beginPath(); for (let X = Math.max(z.x + 26, Math.floor((cam - 280) / 44) * 44) + d; X < Math.min(X1 - 26, cam + 300); X += 44) { const e = z.dv > 0 ? 12 : -12; ctx.moveTo(px(X - e, a - 14), py(0, a - 14)); ctx.lineTo(px(X + e, -6), py(0, -6)); ctx.lineTo(px(X - e, b + 14), py(0, b + 14)); } ctx.stroke(); for (const q of [a, b]) { ctx.strokeStyle = "#B9C6D8"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(z.x, q), py(1, q)); ctx.lineTo(px(X1, q), py(1, q)); ctx.stroke(); } }
      }
      for (let i = Math.max(0, s.i - 3); i < s.L.length && s.L[i].x < s.x + 720; i++) {
        const o = s.L[i], X1 = o.x + o.w;
        if (o.k === "flaque") { const z = -4, k = ech(z), x = px(o.x + o.w / 2, z), y = py(0, z), w = o.w / 2 * k, L = LIEUX[ici]; ctx.fillStyle = "rgba(10,20,60,.28)"; ctx.beginPath(); ctx.ellipse(x, y + 1.5, w + 3, 15 * k, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = degr(x, y - 13, x, y + 13, L.ciel ? [L.ciel[2], "#7FB4E8", "#D8EEFF"] : ["#5F9AD0", "#A9DAF5", "#E8F8FF"]); ctx.beginPath(); ctx.ellipse(x, y, w, 13 * k, 0, 0, 6.3); ctx.ellipse(x + w * .5, y + 6 * k, w * .42, 9 * k, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(x - w * .2, y - 2, w * .5, 5 * k, 0, 3.5, 5.4); ctx.stroke(); }
        if (o.k === "trou") { const a = MUR + 2, b = PRES, pr = 170, L = LIEUX[ici], q = (X, z, Y) => [px(X, z), py(Y || 0, z)]; quad(q(o.x, b), q(X1, b), q(X1, a), q(o.x, a), degr(0, py(0, a), 0, H, L.ciel ? ["#0B0826", "#1D1746", "#4A3A7C"] : ["#0A0614", "#241A36"]));
          ctx.save(); ctx.beginPath(); for (const v of [q(o.x, b), q(X1, b), q(X1, a), q(o.x, a)]) ctx.lineTo(v[0], v[1]); ctx.clip(); const c = L.sol[0]; if (X1 > cam) quad(q(X1, a), q(X1, b), q(X1, b, -pr), q(X1, a, -pr), degr(0, HZ + 100, 0, H, [teinte(c, .12), teinte(c, -.55)])); if (o.x < cam) quad(q(o.x, a), q(o.x, b), q(o.x, b, -pr), q(o.x, a, -pr), degr(0, HZ + 100, 0, H, [teinte(c, -.2), teinte(c, -.7)])); quad(q(o.x, a), q(X1, a), q(X1, a, -pr), q(o.x, a, -pr), teinte(c, -.35)); for (let j = 0; j < 6; j++) { const x = mel(px(o.x, -60), px(X1, -60), tir(j + i * 3)), y = py(-120, 0) + 60 * tir(j * 3 + i); lueur(x, y, 9, j % 2 ? "#FFD060" : "#FF9A60", .5); } ctx.restore();
          for (const X of [o.x, X1]) for (let j = 0; j < 9; j++) { const z0 = a - j * 52, z1 = z0 - 52, d = X === o.x ? -7 : 7; if (z1 < PRES) break; quad(q(X, z0), q(X, z1), q(X + d, z1), q(X + d, z0), j % 2 ? "#26123E" : "#F2C744"); } }
      }
    }

    /* ----- les obstacles ----- */
    const reflet = (X0, X1, h, c, z) => { const L = LIEUX[ici]; if (!L.brille) return; const y = py(0, z); quad([px(X0, z), y], [px(X1, z), y], [px(X1, z), y + h * ech(z) * .55], [px(X0, z), y + h * ech(z) * .55], degr(0, y, 0, y + h * ech(z) * .55, [rgba(c, L.brille * 1.5), rgba(c, 0)])); };
    const roue = (X, z, r) => { const k = ech(z); rond(px(X, z), py(r, z), r * k, "#160A2C"); rond(px(X, z), py(r, z), r * k * .45, "#B8B0CC"); };
    const PEAU = {                                                                  // les cartons et bidons changent de matière avec le lieu
      petit: { quai: "#C98B4E", froid: "#7FB8E0", toit: "#7C86B8", sous: "#B07848", tri: "#D9A25C", neige: "#D8705C", heli: "#C8862E" }, fut: { couloir: "#5FA3D8", quai: "#3E9B76", reserve: "#D86A3A", sous: "#C8A02E", neige: "#5FA3D8" },
    };
    function objet(o) {
      const X = o.x, w = o.w, u = o.touche ? Math.min(1, (s.t - o.quand) / .25) : 0, L = LIEUX[ici], dv = o.touche && !o.bas; if (o.sol) return; const k = ech(-22);
      ctx.save(); if (dv) { const cx = px(X + w, -10), cy = py(0, -10); ctx.translate(cx + 30 * u * k, cy); ctx.rotate(.95 * u * (o.k === "large" ? .25 : 1)); ctx.translate(-cx, -cy); } else if (!o.bas) ombre(X + w / 2, w, 0);
      if (!o.bas && !dv) reflet(X, X + w, o.h, PEAU[o.k] && PEAU[o.k][ici] || "#D9A25C", -20);
      if (o.k === "petit" || o.k === "chute") {
        let h = 0; if (o.k === "chute") { const q = o.tb === undefined ? 0 : Math.min(1, (s.t - o.tb) / .42); h = 250 * (1 - q * q); if (!q) h += 0; if (ici === "froid" || ici === "neige") { const x = px(X + w / 2, 0), y = py(h, 0), kk = ech(0); if (h < 1) { for (const [d, hh, l] of [[-9, 22, 9], [0, 28, 12], [9, 19, 9]]) { ctx.fillStyle = degr(x + d - l, 0, x + d + l, 0, ["#F4FCFF", "#8FCFF0", "#4E9CCC"]); ctx.beginPath(); ctx.moveTo(x + (d - l) * kk, y); ctx.lineTo(x + (d + l) * kk, y); ctx.lineTo(x + (d + l * .4) * kk, y - hh * kk); ctx.lineTo(x + (d - l * .3) * kk, y - (hh - 5) * kk); ctx.fill(); ctx.strokeStyle = "rgba(20,70,120,.8)"; ctx.lineWidth = 1.2; ctx.stroke(); } } else { ctx.fillStyle = degr(x - 9, 0, x + 9, 0, ["#F4FCFF", "#8FCFF0", "#4E9CCC"]); ctx.beginPath(); ctx.moveTo(x - 11 * kk, y - 52 * kk); ctx.lineTo(x + 11 * kk, y - 52 * kk); ctx.lineTo(x, y); ctx.fill(); ctx.strokeStyle = "rgba(20,70,120,.8)"; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.restore(); return; } }
        const c = PEAU.petit[ici] || "#D9A25C", q = pave(X, X + w, h, h + o.h, -20, 18, c); rect(q[0] + q[2] * .42, q[1], q[2] * .16, q[3], "rgba(255,251,242,.75)"); rect(q[0] + 3, q[1] + q[3] * .58, q[2] * .3, q[3] * .28, C); rect(q[0] + 4, q[1] + q[3] * .66, q[2] * .2, 1.4, N);
        if (ici === "neige" || ici === "froid") quad([px(X, -20), py(h + o.h + 2, -20)], [px(X + w, -20), py(h + o.h + 2, -20)], [px(X + w, 18), py(h + o.h + 2, 18)], [px(X, 18), py(h + o.h + 2, 18)], "#FFFFFF");
      } else if (o.k === "fut") {
        const c = PEAU.fut[ici] || "#5FA3D8", kk = ech(0), x = px(X + w / 2, 0), r = w / 2 * kk, y = py(0, 0), t = py(o.h, 0); ctx.fillStyle = degr(x - r, 0, x + r, 0, [teinte(c, .1), teinte(c, .55), c, teinte(c, -.45)]); ctx.beginPath(); ctx.moveTo(x - r, t); ctx.lineTo(x - r, y); ctx.ellipse(x, y, r, r * .36, 0, 3.14, 0, true); ctx.lineTo(x + r, t); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ENC; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = teinte(c, .4); ctx.beginPath(); ctx.ellipse(x, t, r, r * .36, 0, 0, 6.3); ctx.fill(); ctx.stroke(); rond(x + r * .3, t, r * .2, N); rect(x - r * .62, t + (y - t) * .4, r * 1.24, (y - t) * .36, C); ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x, t + (y - t) * .43); ctx.lineTo(x + 5, t + (y - t) * .72); ctx.lineTo(x - 5, t + (y - t) * .72); ctx.fill();
      } else if (o.k === "haie") {                                                       // la barrière de chantier, une vraie haie : deux montants, une lisse rayée en travers de la piste
        for (const z of [54, -54]) { pave(X + 2, X + 12, 0, o.h - 2, z - 4, z + 4, "#8A86A8"); pave(X - 8, X + 22, 0, 4, z - 5, z + 5, "#5E5A80"); } const x0 = px(X, -56), y0 = py(o.h, -56), x1 = px(X, 56), y1 = py(o.h, 56), hh = 13 * ech(-56), h2 = 13 * ech(56); quad([x0, y0], [x1, y1], [x1, y1 + h2], [x0, y0 + hh], C); for (let j = 0; j < 7; j += 2) { const a = j / 7, b = (j + 1) / 7; quad([mel(x0, x1, a), mel(y0, y1, a)], [mel(x0, x1, b), mel(y0, y1, b)], [mel(x0, x1, b), mel(y0 + hh, y1 + h2, b)], [mel(x0, x1, a), mel(y0 + hh, y1 + h2, a)], R); } quad([px(X, -56), py(o.h, -56)], [px(X + 12, -56), py(o.h, -56)], [px(X + 12, 56), py(o.h, 56)], [px(X, 56), py(o.h, 56)], "#FFFFFF", ENC); const q = [px(X, -56), py(o.h, -56), px(X + 12, -56) - px(X, -56), hh]; rect(q[0], q[1], q[2], q[3], R); lueur(px(X + 6, -56), py(o.h + 6, -56), 13, "#FFB040", calme ? .6 : .55 + .35 * Math.sin(s.t * 6)); rond(px(X + 6, -56), py(o.h + 5, -56), 3.4, "#FFC860");
      } else if (o.k === "large") {                                                      // le chariot à bacs
        roue(X + 10, 16, 5); roue(X + w - 10, 16, 5); pave(X, X + w, 8, 13, -22, 20, "#8E86B8"); pave(X + 5, X + 27, 13, 28, -18, 14, P); pave(X + 30, X + w - 4, 13, 34, -18, 14, G); pave(X + 7, X + 25, 28, o.h, -14, 10, O); roue(X + 10, -22, 5); roue(X + w - 10, -22, 5);
      } else if (o.k === "roule") {
        const x = px(X + w / 2, 0), r = 15 * ech(0), y = py(15, 0), neige = ici === "neige", c = neige ? "#D3DEFF" : "#C98B4E"; const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, "#FFFFFF"); g.addColorStop(.5, c); g.addColorStop(1, neige ? "#5F78C4" : "#6E421E"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.strokeStyle = ENC; ctx.lineWidth = 1.4; ctx.stroke(); ctx.save(); ctx.translate(x, y); ctx.rotate(-(o.roul || 0)); ctx.strokeStyle = neige ? "rgba(90,110,190,.6)" : "rgba(60,30,10,.7)"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, r * .62, .3, 1.6); ctx.moveTo(-r * .2, -r * .5); ctx.arc(0, 0, r * .55, 4.1, 5.1); ctx.stroke(); if (!neige) { rond(0, 0, r * .32, "#3A2410"); } ctx.restore();
        if (!calme && !o.touche && o.roul) for (let j = 0; j < 3; j++) { const v = (horl * 3 + j / 3) % 1; ctx.globalAlpha = .5 * (1 - v); rond(x + r + 4 + v * 22, py(2 + 10 * v, 0), 3 + 4 * v, neige ? "#FFFFFF" : "#D8C0A0"); } ctx.globalAlpha = 1;
      } else if (o.bras) {                                                               // le bras de l'automate : il hésite, puis se fige en haut ou en bas
        const loin = (o.x - s.x) / p.vref, q = borne((1.32 - loin) / .22, 0, 1), but = o.bas ? 46 : 0, osc = 30 + (calme ? 0 : 26 * Math.sin(s.t * 5 + o.graine * 6)), Y0 = mel(osc, but, q), Y1 = Y0 + 30, c = q >= 1 ? (o.bas ? "#8E7AD0" : O) : "#8A98AC"; ombre(X + w / 2, w, 0, .7);
        pave(X + 8, X + 22, Y1, 330, -8, 8, "#6C7C92", { sans: 0 }); pave(X, X + w, Y0, Y1, -52, 52, c); const x = px(X + w / 2, -52), y = py(Y0 + 15, -52); rond(x, y, 7, N); ctx.fillStyle = Y; ctx.beginPath(); const d = q < 1 ? 0 : o.bas ? 1 : -1; if (d) { ctx.moveTo(x - 4.5, y - 2 * d); ctx.lineTo(x + 4.5, y - 2 * d); ctx.lineTo(x, y + 4 * d); } else ctx.arc(x, y, 2.4, 0, 6.3); ctx.fill(); lueur(x, y, 22, q >= 1 ? (o.bas ? "#B9A6F0" : "#FF9A50") : "#FFFFFF", .55);
      } else {                                                                           // ce qui pend : à passer en glissant. L'habit dépend du lieu.
        const b = o.bas, bal = o.touche && !calme ? Math.sin((s.t - o.quand) * 14) * Math.exp(-(s.t - o.quand) * 3) * 7 : 0, n = o.k === "long"; ombre(X + w / 2, w, 0, .6);
        if (ici === "froid") { pave(X, X + w, 128, 150, -56, 56, "#7FA8C4"); for (const z of [44, 8, -28, -54]) for (let j = 0; j < w / 11; j++) { const x = px(X + 5 + j * 11, z), k2 = ech(z), hh = b + 6 * tir(j + z); ctx.fillStyle = "rgba(190,230,250,.62)"; quad([x - 5 * k2, py(128, z)], [x + 5 * k2, py(128, z)], [x + 5 * k2 + bal, py(hh, z)], [x - 5 * k2 + bal, py(hh, z)], "rgba(176,224,248,.5)", "rgba(40,90,140,.5)"); } }
        else if (ici === "sous" || ici === "toit" || ici === "heli") { const c = ici === "sous" ? "#B0603C" : "#7F8EC8"; for (const z of [40, 0, -42]) { const y0 = py(b + 26, z), y1 = py(b, z); rect(px(X, z), y0 + bal * .3, px(X + w, z) - px(X, z), y1 - y0, degr(0, y0, 0, y1, [teinte(c, .5), c, teinte(c, -.55)])); for (const d of [2, w - 12]) { rect(px(X + d, z), y0 - 2 + bal * .3, 10 * ech(z), y1 - y0 + 4, teinte(c, -.35)); } } if (ici === "sous") { for (const d of [6, w - 14]) pave(X + d, X + d + 8, b + 26, 330, -4, 4, c); } else for (const d of [0, w - 7]) for (const z of [50, -58]) pave(X + d, X + d + 7, 0, b + 30, z - 3, z + 3, "#55608E"); if (!calme) for (let j = 0; j < 3; j++) { const v = (horl * .9 + j / 3) % 1; ctx.globalAlpha = .4 * (1 - v); ctx.drawImage(halo("#FFFFFF"), px(X + w * .5, -42) - 8 - 12 * v, py(b + 30 + 50 * v, -42) - 10, 20 + 24 * v, 20 + 20 * v); } ctx.globalAlpha = 1; }
        else { const c = ici === "neige" ? "#5E6AB0" : ici === "tri" ? "#D8A83A" : "#5C6FB0"; pave(X, X + w, b, b + 8, -54, 50, c); for (let j = 0; j < Math.floor(w / 22); j++) pave(X + 2 + j * 22, X + 20 + j * 22, b + 8, b + 26 + 14 * tir(j + o.graine * 90), -46, 30, ["#D9A25C", "#C98B4E", "#C8705C", "#7FA8D8"][Math.floor(tir(j * 3 + o.graine * 50) * 3.99)]); for (const d of [0, w - 6]) for (const z of [48, -54]) pave(X + d, X + d + 6, 0, 150, z - 2, z + 2, c); if (ici === "neige") quad([px(X, -54), py(b + 9, -54)], [px(X + w, -54), py(b + 9, -54)], [px(X + w, -54), py(b + 3, -54)], [px(X, -54), py(b + 3, -54)], "#FFFFFF"); }
        for (let j = 0; j < w / 14; j++) { const x = px(X + j * 14, -56), y = py(b, -56) + bal * .3; quad([x, y], [x + 7 * k, y], [x + 11 * k, y - 6], [x + 4 * k, y - 6], j % 2 ? "#26123E" : "#F2C744"); }
      }
      ctx.restore();
    }
    function aide(o) {
      if (!o.aide || o.touche || o.x < s.x + 34 || o.x > s.x + 620) return; const t = o.bas ? "GLISSER" : "TENIR", x = px(o.x + o.w / 2, 0), y = o.bas ? py(150, 0) : py(118, 0); if (x > W - 20) return; ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(t).width + 26; bord(x - w / 2, y - 11, w, 22, 11, N, o.bas ? P : Y, 1.6); texte(ctx, t, x + 7, y + .5, 11, o.bas ? P : Y); ctx.fillStyle = o.bas ? P : Y; ctx.beginPath(); const d = o.bas ? 1 : -1, a = x - w / 2 + 12; ctx.moveTo(a - 4.5, y - 3 * d); ctx.lineTo(a + 4.5, y - 3 * d); ctx.lineTo(a, y + 4 * d); ctx.fill();
    }
    function flacon(f) {
      if (f.pris) return; const x = px(f.x, 0), y = py(f.y + (calme ? 0 : 2.5 * Math.sin(horl * 3 + f.x)), 0), k = ech(0); if (x < -20 || x > W + 20) return;
      if (f.k === "cafe" || f.k === "robe") { lueur(x, y, 34, f.k === "cafe" ? "#FFB060" : "#7BE0F0", .75); rond(x, y, 14 * k + 2, N); rond(x, y, 14 * k, f.k === "cafe" ? "#FFE2B8" : "#D6F6FF"); if (f.k === "cafe") { bord(x - 6, y - 4, 10, 9, 2, "#7A4424"); ctx.strokeStyle = "#7A4424"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x + 5, y, 3, -1.3, 1.3); ctx.moveTo(x - 3, y - 7); ctx.lineTo(x - 2, y - 9.5); ctx.moveTo(x + 1, y - 7); ctx.lineTo(x + 2, y - 9.5); ctx.stroke(); } else { ctx.fillStyle = "#3C8EC0"; ctx.beginPath(); ctx.moveTo(x - 4, y - 7); ctx.lineTo(x + 4, y - 7); ctx.lineTo(x + 9, y - 1); ctx.lineTo(x + 5.5, y + 1.5); ctx.lineTo(x + 5, y + 8); ctx.lineTo(x - 5, y + 8); ctx.lineTo(x - 5.5, y + 1.5); ctx.lineTo(x - 9, y - 1); ctx.fill(); } return; }
      const or = f.k === "or", r = or ? 7.5 : 5; lueur(x, y, or ? 26 : 15, or ? "#FFD84A" : "#8FE8FF", or ? .85 : .55); bord(x - r, y - r * .9, 2 * r, r * 2.3, 2.4, degr(x - r, 0, x + r, 0, or ? ["#FFF6C8", "#F0C22E", "#A87A10"] : ["#F4FFFF", "#7FD0EE", "#3A86B8"]), ENC, 1.2); rect(x - r * .5, y - r * 1.6, r, r * .75, or ? "#A87A10" : N); rect(x - r * .7, y - r * .1, r * 1.4, r * .85, C);
    }

    /* ----- le coureur : un squelette dont les angles vont d'une pose à l'autre, dessiné à part, éclairé par le lieu, puis posé avec son ombre et son reflet ----- */
    const TX = 170, toile = document.createElement("canvas"), tg = toile.getContext("2d"); let rT = 0;
    function membre(g, x0, y0, a, l1, pli, l2, c, e, pied) {
      const kx = x0 + Math.sin(a) * l1, ky = y0 + Math.cos(a) * l1, fx = kx + Math.sin(a - pli) * l2, fy = ky + Math.cos(a - pli) * l2; g.lineCap = g.lineJoin = "round";
      for (const [q, w, d] of [[N, e + 3, 0], [c, e, 0], [teinte(c, .45), e * .3, -e * .22]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x0 + d, y0 + d); g.lineTo(kx + d, ky + d); g.lineTo(fx + d, fy + d); g.stroke(); }
      if (pied) { g.save(); g.translate(fx, fy); g.rotate(-(a - pli) * .65); g.strokeStyle = N; g.lineWidth = 1.8; g.fillStyle = pied; g.beginPath(); g.roundRect(-4.5, -3.5, 14, 7.5, [3, 5, 2, 3]); g.fill(); g.stroke(); g.fillStyle = O; g.fillRect(-3.5, 2, 12, 1.8); g.restore(); } return [fx, fy];
    }
    function poser(dt) {
      const e = etat, tombe = s.arret > 0, ph = s.x / 17, m = borne(s.vy / RH.saut, -1, 1), vite = borne((s.v - 190) / 160, 0, 1); let q, k = 18;
      if (s.attente > 0) q = { hip: 25, dos: .62, a: .95, pa: 1.35, b: -.55, pb: .35 };
      else if (tombe) { const v = s.t - s.tChute; q = s.der && s.der.trou ? { hip: 40, dos: -.1, a: .5, pa: 1, b: -.2, pb: .9 } : s.arret < .28 ? { hip: 24, dos: .7, a: .9, pa: 1.5, b: -.2, pb: .8 } : { hip: 11, dos: 1.42, a: -.9, pa: .35, b: -1.3, pb: .2 }; if (v < .1) k = 26; }
      else if (s.salto && !calme) q = { hip: 34, dos: .75, a: 1.5, pa: 2, b: 1.25, pb: 2 };
      else if (!s.sol) q = { hip: 34, dos: .22 - .14 * m, a: 1.12 + .25 * m, pa: .85 + .7 * m, b: -.72 - .25 * m, pb: .75 - .35 * m };
      else if (s.glisse) q = { hip: 12, dos: -.86, a: 1.5, pa: .06, b: 1.15, pb: 2.05 };
      else if (calme) q = { hip: 33, dos: .16, a: .45, pa: .25, b: -.4, pb: .35 };
      else { const f = i => { const a = ph + i * Math.PI; return [(.72 + .16 * vite) * Math.sin(a) + .06, .2 + (1.2 + .35 * vite) * Math.max(0, Math.cos(a))]; }, A = f(0), b = f(1), pose = Math.max(0, 1 - (s.t - s.tPose) / .14); q = { a: A[0], pa: A[1] + .5 * pose, b: b[0], pb: b[1] + .4 * pose, dos: .15 + .13 * vite + .16 * pose }; const bas = (a, pl) => Math.cos(a) * 17.5 + Math.cos(a - pl) * 17.5; q.hip = Math.max(bas(q.a, q.pa), bas(q.b, q.pb)) + 3.5 + 1.5 * Math.abs(Math.cos(ph)); k = s.t - s.tPose < .12 ? 26 : 60; }
      const f = Math.min(1, dt * k); for (const c in q) e[c] += (q[c] - e[c]) * f; e.tour = s.salto && !calme ? 6.283 * Math.min(1, (s.t - s.salto.t0) / RH.salto) : 0;
    }
    function peindreCoureur(g) {
      const e = etat, L = LIEUX[ici], ph = s.x / 17, court = s.sol && !s.glisse && s.arret <= 0 && !calme, hop = court ? Math.sin(ph * 2) * 1.3 : 0;
      g.save(); g.translate(0, -e.hip); if (e.tour) { g.translate(0, -10); g.rotate(e.tour); g.translate(0, 10); }
      membre(g, -1, 0, e.b, 17.5, e.pb, 17.5, "#8E7AD0", 7.5, "#E8E2F4"); membre(g, 1, 0, e.a, 17.5, e.pa, 17.5, "#6FB4E0", 7.8, C); g.rotate(e.dos);
      const pan = court ? 5 + 3.5 * Math.sin(ph * 2) : !s.sol ? 10 : s.glisse ? 2 : 3, tr = (w, c) => { g.strokeStyle = c || N; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; };
      membre(g, 1, -20, .75, 11, -.95, 11, "#D8D0EA", 5.5);                              // le bras du fond
      const gb = g.createLinearGradient(-13, 0, 13, 0); gb.addColorStop(0, "#C9C0E2"); gb.addColorStop(.45, "#FFFDF8"); gb.addColorStop(1, "#E9E4F4"); g.fillStyle = gb; tr(2); g.beginPath(); g.moveTo(-9.5, -18); g.quadraticCurveTo(-10, -26, -2, -26); g.lineTo(5, -26); g.quadraticCurveTo(11.5, -26, 11.5, -18); g.lineTo(11, 7); g.lineTo(-5, 9); g.quadraticCurveTo(-9 - pan, 12, -14 - pan, 7 + pan * .35); g.quadraticCurveTo(-11, -4, -9.5, -18); g.closePath(); g.fill(); g.stroke();
      tr(1.2, "rgba(38,7,109,.55)"); g.beginPath(); g.moveTo(7, -25); g.lineTo(3.5, -15); g.lineTo(4.5, 7); g.moveTo(-6, -5); g.lineTo(0, -5); g.lineTo(0, 1); g.stroke(); g.fillStyle = O; g.fillRect(-4.5, -9, 2, 5);
      if (s.robe) { g.globalAlpha = .55; g.fillStyle = "#6FD0F0"; g.beginPath(); g.roundRect(-11, -27, 24, 38, 7); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = "#F0C8A4"; tr(1.8); g.beginPath(); g.roundRect(-1, -31, 7, 7, 2); g.fill(); g.stroke();
      g.save(); g.translate(11, -27 + hop); if (s.glisse) g.rotate(.5); g.fillStyle = "#B9763A"; g.beginPath(); g.moveTo(0, 0); g.lineTo(5, -5); g.lineTo(31, -5); g.lineTo(26, 0); g.fill(); tr(1.6); g.stroke(); g.fillStyle = "#8A5226"; g.beginPath(); g.moveTo(26, 0); g.lineTo(31, -5); g.lineTo(31, 19); g.lineTo(26, 25); g.closePath(); g.fill(); g.stroke(); const gc = g.createLinearGradient(0, 0, 26, 25); gc.addColorStop(0, "#F0CB92"); gc.addColorStop(1, "#CF9650"); g.fillStyle = gc; g.beginPath(); g.rect(0, 0, 26, 25); g.fill(); g.stroke();   // la caisse, au logo de l'unité
      g.fillStyle = C; g.beginPath(); g.arc(13, 12.5, 11, 0, 6.3); g.fill(); if (logo.complete && logo.naturalWidth) g.drawImage(logo, 2, 1.5, 22, 22); else { g.fillStyle = O; g.fillRect(11, 6, 4, 13); g.fillRect(6.5, 10.5, 13, 4); } g.restore();
      const main = membre(g, 1, -21, .5, 11, -1.05, 12, "#F6F2FC", 6); g.fillStyle = "#6FB4E0"; tr(1.6); g.beginPath(); g.arc(main[0], main[1], 3.8, 0, 6.3); g.fill(); g.stroke();
      g.save(); g.translate(3, -34); g.rotate(-e.dos * .7); const gt = g.createRadialGradient(-2, -3, 1, 0, 0, 10); gt.addColorStop(0, "#FFE4C8"); gt.addColorStop(1, "#E2AF86"); g.fillStyle = gt; tr(2); g.beginPath(); g.arc(0, 0, 8.6, 0, 6.3); g.fill(); g.stroke(); tr(1.2); g.beginPath(); g.moveTo(-7, 2); g.lineTo(3, 1); g.stroke(); g.fillStyle = "#8FC7E8"; tr(1.5); g.beginPath(); g.roundRect(2.5, -1.5, 7.6, 8, 2.6); g.fill(); g.stroke();
      const gh = g.createLinearGradient(0, -13, 0, -1); gh.addColorStop(0, "#DCD0FF"); gh.addColorStop(1, "#9C86E0"); g.fillStyle = gh; tr(2); g.beginPath(); g.ellipse(-2, -3.6, 11.2, 8, -.12, Math.PI * .93, Math.PI * 2.07); g.closePath(); g.fill(); g.stroke(); g.fillStyle = N; g.beginPath(); g.arc(4.4, -3.2, 1.4, 0, 6.3); g.fill(); tr(1.3); g.beginPath(); if (s.arret > 0) { g.moveTo(2, -6.4); g.lineTo(6.6, -5); } else { g.moveTo(2, -5.2); g.lineTo(6.6, -6.4); } g.stroke(); g.restore(); g.restore();
    }
    function coureur() { ctx.save(); const x = px(sX, 0); ctx.transform(1, PENTE, 0, 1, 0, -PENTE * x); coureurDroit(); ctx.restore(); }   // le corps reste d'aplomb
    function coureurDroit() {
      const r = cv.width / W * k0 * 1.05; if (rT !== r) { rT = r; toile.width = toile.height = Math.ceil(TX * r); } tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, toile.width, toile.height); tg.setTransform(r, 0, 0, r, TX / 2 * r, 120 * r); peindreCoureur(tg);
      const L = LIEUX[ici], [c, cote, a] = L.lum; tg.setTransform(r, 0, 0, r, 0, 0); tg.globalCompositeOperation = "source-atop"; const g = tg.createLinearGradient(TX / 2 - 40 * cote * -1, 40, TX / 2 + 40 * cote * -1, 110); g.addColorStop(0, rgba(c, a)); g.addColorStop(.45, rgba(c, 0)); g.addColorStop(1, "rgba(20,6,60," + (L.ombre * .75) + ")"); tg.fillStyle = g; tg.fillRect(0, 0, TX, TX);
      const vide = s.arret > 0 && s.der && s.der.trou, u = vide ? 1 - s.arret / 1 : 0, X = vide ? mel(s.xTrou + 14, s.x, borne((u - .45) / .3, 0, 1)) : sX, Yv = vide ? (u < .4 ? -260 * u * u * 6.2 : mel(-250, 0, borne((u - .4) / .5, 0, 1))) : s.y, k = k0, x = px(X, 0), y = py(Yv, 0), w = TX * k, sol0 = py(0, 0);
      if (vide) { const b = py(Math.min(0, Yv) - 2, 0); if (u > .4) pave(X - 24, X + 24, Yv - 8, Yv, -22, 22, Y); if (u < .4) { ctx.save(); ctx.beginPath(); ctx.rect(px(s.der.x, 0) - 6, 0, s.der.w * k + 12, H); ctx.clip(); } ctx.drawImage(toile, x - w / 2, y - 120 * k, w, w); if (u < .4) ctx.restore(); return; }
      const surVide = s.L.slice(Math.max(0, s.i - 1), s.i + 2).some(o => o.trou && o.x < s.x && o.x + o.w > s.x); if (!surVide) { ombre(X + (s.arret > 0 ? 22 : 0), s.glisse ? 66 : Math.max(20, 44 - s.y * .2), 0, Math.max(.3, 1 - s.y / 150), s.y); if (L.brille) { ctx.save(); ctx.globalAlpha = L.brille * Math.max(0, 1 - s.y / 110); ctx.translate(x - w / 2, sol0 + s.y * k * .8 + 120 * k * .62); ctx.scale(1, -.62); ctx.drawImage(toile, 0, 0, w, w); ctx.restore(); } }
      if (!calme && (s.cafe > 0 || horl - trainee < .35)) for (let i = 3; i; i--) { ctx.globalAlpha = .13 * i; ctx.drawImage(toile, x - w / 2 - (4 - i) * 13, y - 120 * k, w, w); } ctx.globalAlpha = 1;
      if (s.robe) lueur(x, y - 40 * k, 52, "#7BE0F0", .35); ctx.drawImage(toile, x - w / 2, y - 120 * k, w, w);
      if (!calme && s.arret <= 0 && s.elan + (s.cafe > 0 ? 40 : 0) > p.e * .7) { ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const yy = y - (20 + i * 20) * k, l = 10 + ((horl * 8 + i * 1.7) % 1) * 18; ctx.beginPath(); ctx.moveTo(x - 30 - l, yy); ctx.lineTo(x - 30, yy); ctx.stroke(); } }
      if (s.arret > 0 && !calme) for (let i = 0; i < 3; i++) { const a2 = horl * 6 + i * 2.1; texte(ctx, "✦", x + 44 * k + Math.cos(a2) * 14, y - 42 * k + Math.sin(a2) * 6, 13, Y); }
      if ((ici === "froid" || ici === "neige") && !calme && s.arret <= 0) for (let i = 0; i < 3; i++) { const v = (horl * .8 + i / 3) % 1; ctx.globalAlpha = .45 * (1 - v); ctx.drawImage(halo("#FFFFFF"), x + 14 - v * 46, y - (68 + 8 * v) * k - 8, 10 + 18 * v, 10 + 14 * v); } ctx.globalAlpha = 1;
    }
    function chariotFou() {
      if (!p.ch) return; const X = sX - s.ch * .37, x = px(X, 0), tr = calme ? 0 : Math.sin(horl * 40) * .8; if (x > -90) { ombre(X - 40, 100, 0); lueur(px(X + 6, -20), py(40, -20), 60, "#FFE08A", .8); ctx.save(); ctx.translate(0, tr); roue(X - 78, 24, 8); roue(X - 14, 24, 8); pave(X - 92, X, 13, 20, -28, 26, "#7C76A0"); pave(X - 88, X - 50, 20, 58, -24, 20, "#C8705C"); pave(X - 48, X - 6, 20, 48, -24, 20, "#D9A25C"); pave(X - 80, X - 30, 58, 84, -20, 16, "#8E7AD0"); const fx = px(X - 26, -24), fy = py(34, -24); rond(fx - 6, fy, 4.6, C); rond(fx + 8, fy, 4.6, C); rond(fx - 4.5, fy + .5, 2.2, N); rond(fx + 9.5, fy + .5, 2.2, N); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx - 11, fy - 8); ctx.lineTo(fx - 2, fy - 5); ctx.moveTo(fx + 13, fy - 8); ctx.lineTo(fx + 4, fy - 5); ctx.stroke(); roue(X - 78, -28, 8); roue(X - 14, -28, 8); ctx.restore(); }
      const d = s.ch / RH.chariot, c = d < .3 ? "#FF6A4A" : d < .6 ? "#FFB040" : "#7BE0B0", cx = 17, cy = py(62, 0);                       // hors champ : sa distance en anneau, au bord, derrière le coureur
      if (x < 8 && !demo) { rond(cx, cy, 14, "rgba(18,3,58,.85)"); ctx.strokeStyle = c; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx, cy, 12, -1.57, -1.57 + 6.28 * Math.max(.05, 1 - d)); ctx.stroke(); rect(cx - 6, cy - 5, 12, 7, c); rond(cx - 4, cy + 4.5, 2, c); rond(cx + 4, cy + 4.5, 2, c); }
      if (d < .3 && !calme) { ctx.fillStyle = degr(0, 0, 46, 0, ["rgba(255,70,40," + (.4 * (1 - d / .3)) + ")", "rgba(255,70,40,0)"]); ctx.fillRect(0, HAUT, 46, H - HAUT); }
    }
    function arrivee() {
      const X = p.long + 26, x = px(X, 0); if (x > W + 160) return; pave(X, X + 16, 0, 190, 58, 74, "#6A56A8"); pave(X, X + 16, 162, 200, -58, 58, O);
    }
    function arriveeDevant() { const X = p.long + 26; if (px(X, 0) > W + 160) return; pave(X, X + 16, 0, 190, -74, -58, "#6A56A8"); pave(X - 4, X + 20, 162, 200, -78, -58, O); const y = py(181, -78), x = px(X + 8, -78); bord(x - 38, y - 11, 76, 22, 6, N, Y); texte(ctx, "RÉCEPTION", x, y + .5, 11, Y); lueur(x, py(120, 0), 80, s.reussi ? "#7BE0B0" : "#FFD060", .5); }

    // Le premier plan, tout près de l'objectif : il file plus vite que la course.
    function devant() {
      const z = -215, k = ech(z), pas = 620; repete(z, pas, 160, (i, X) => { const x = pd(X + 200 * tir(i), z), b = py(0, z) + 34, r = tir(i * 5); ctx.globalAlpha = .93;
        if (ici === "couloir" || ici === "tri" || ici === "reserve") { const c = ici === "reserve" ? "#8A5A30" : "#5B4C92"; bord(x, b - 46 * k, 74 * k, 60 * k, 4, degr(0, b - 46 * k, 0, b, [teinte(c, .15), teinte(c, -.45)])); rect(x + 28 * k, b - 46 * k, 14 * k, 60 * k, "rgba(255,255,255,.14)"); if (r > .5) bord(x + 12 * k, b - 74 * k, 44 * k, 29 * k, 3, teinte(c, -.25)); }
        else if (ici === "neige" || ici === "froid") { ctx.fillStyle = ici === "neige" ? "#FFFFFF" : "rgba(226,246,255,.9)"; ctx.beginPath(); ctx.ellipse(x, b + 8, 110 * k, 32 * k, 0, 0, 6.3); ctx.ellipse(x + 80 * k, b + 14, 80 * k, 24 * k, 0, 0, 6.3); ctx.fill(); }
        else { const c = ici === "quai" ? "#2A143E" : ici === "sous" ? "#17101E" : "#0C0A26"; bord(x, b - 58 * k, 17 * k, 80 * k, [8, 8, 0, 0], degr(x, 0, x + 17 * k, 0, [c, teinte(LIEUX[ici].lum[0], -.55), c])); rect(x, b - 42 * k, 17 * k, 8 * k, "#D8A83A"); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 9 * k, b - 46 * k); ctx.quadraticCurveTo(x + 80 * k, b - 6 * k, x + 150 * k, b - 46 * k); ctx.stroke(); bord(x + 142 * k, b - 58 * k, 17 * k, 80 * k, [8, 8, 0, 0], c); } }); ctx.globalAlpha = 1;
    }
    function temps() {
      if (ici === "neige") tombe(46, 26, 62, 1.9, "rgba(255,255,255,.9)"); if (ici === "heli") tombe(60, 150, 620, 1, "rgba(190,220,240,.38)", 17); if (ici === "froid") tombe(16, 14, 24, 1.2, "rgba(255,255,255,.85)");
      const z = zone(s); if (z && z.k === "vent" && s.arret <= 0) { const d = Math.sign(z.dv); if (!calme) { ctx.strokeStyle = "rgba(220,235,255,.55)"; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const u = (horl * (1.1 + tir(i)) + tir(i * 3)) % 1, x = d > 0 ? -60 + u * 480 : 420 - u * 480, y = 190 + 260 * tir(i * 7); ctx.globalAlpha = Math.sin(u * 3.14) * .8; ctx.beginPath(); ctx.moveTo(x - 34 * d, y); ctx.quadraticCurveTo(x, y - 5, x + 26 * d, y); ctx.stroke(); } ctx.globalAlpha = 1; } }
    }
    function voile() {
      const g = ctx.createRadialGradient(180, 330, 170, 180, 330, 380); g.addColorStop(0, "rgba(10,2,40,0)"); g.addColorStop(1, "rgba(10,2,40," + (ici === "sous" || ici === "reserve" ? .5 : .24) + ")"); ctx.fillStyle = g; ctx.fillRect(0, HAUT, W, H - HAUT);
    }
    // En entrant dans une zone, un mot bref près du coureur ; plus aucune phrase posée en permanence.
    const mot = () => { const z = zone(s); if (z === zoneVue.z) return; zoneVue.z = z; if (z) bulle(z.k === "vent" ? (z.dv > 0 ? "Vent dans le dos" : "Vent de face") : z.k === "tapis" ? (z.dv > 0 ? "Tapis rapide" : "Tapis à contresens") : "Ça glisse, plus vite", z.dv > 0 ? "#BFF5DA" : "#FFD0B0"); };
    /* ----- autour du coureur : l'arc d'impulsion et le multiplicateur ----- */
    const FEU = ["#FF5A46", "#FFB040", "#52E09A"];                                    // rouge : faute ; orange : moyen ; vert : parfait. Partout doublées d'une forme.
    const signe = (x, y, q, r) => { rond(x, y, r + 1.6, "#12033A"); rond(x, y, r, FEU[q]); ctx.strokeStyle = "#12033A"; ctx.lineWidth = r * .32; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (q === 2) { ctx.moveTo(x - r * .48, y); ctx.lineTo(x - r * .1, y + r * .4); ctx.lineTo(x + r * .5, y - r * .38); } else if (q === 1) { ctx.moveTo(x - r * .45, y); ctx.lineTo(x + r * .45, y); } else { ctx.moveTo(x - r * .38, y - r * .38); ctx.lineTo(x + r * .38, y + r * .38); ctx.moveTo(x + r * .38, y - r * .38); ctx.lineTo(x - r * .38, y + r * .38); } ctx.stroke(); };
    function autour() {
      if (clos || s.arret > 0) return; const x = px(sX, 0) + 4, y = py(42, 0), r = 62 * k0 + 6, ang = d => -1.35 - borne(d, -.22, .5) * 2.5, trace = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, ang(a), ang(b)); ctx.stroke(); };
      const I = s.impact, frais = I && s.t - I.t < .42; ctx.lineCap = "butt";
      if (s.attente > 0 || s.t < .5 && s.x < 400) { const go = s.attente <= 0, c = go ? FEU[2] : FEU[0]; for (let i = 0; i < 3; i++) { const a = -2.1 + i * .5, X = x + r * Math.cos(a), Yy = y + r * Math.sin(a); if (go) signe(X, Yy, 2, 8); else { rond(X, Yy, 9, "#12033A"); rond(X, Yy, 7, s.attente < 1.1 - i * .38 ? c : "#5A2A4A"); } } }
      else {
        const c = !frais && s.sol && !s.glisse ? conseil(s, true) : null, d = frais ? I.e : c ? c.dans : 9;
        if (d < .5 && d > -.24) { const m = frais ? .1 : Math.max(JUSTE + .02, Math.min(.16, c.marge)); ctx.globalAlpha = frais ? 1 - (s.t - I.t) / .42 : Math.min(1, (.5 - d) / .1); trace(.51, -.23, "rgba(18,3,58,.85)", 10); trace(.5, m, FEU[0], 4); trace(m, JUSTE, FEU[1], 5); trace(JUSTE, -JUSTE, FEU[2], 8); trace(-JUSTE, -m, FEU[1], 5); trace(-m, -.22, FEU[0], 4);
          const v = ang(0), q = (rr, a) => [x + rr * Math.cos(a), y + rr * Math.sin(a)], g1 = q(r + 6, v), g2 = q(r + 14, v - .09), g3 = q(r + 14, v + .09); ctx.fillStyle = FEU[2]; ctx.beginPath(); ctx.moveTo(...g1); ctx.lineTo(...g2); ctx.lineTo(...g3); ctx.fill();   // un cran marque le vert
          const [cx, cy] = q(r, ang(d)); if (frais) signe(cx, cy, I.q, 9); else { rond(cx, cy, 7, "#12033A"); rond(cx, cy, 5, "#FFFFFF"); } ctx.globalAlpha = 1; }
      }
      const u = calme ? 1 : 1 + .45 * Math.max(0, 1 - (horl - montee) / .3), mx = Math.max(25, x - 44 * k0 - 6), my = y + 16; ctx.save(); ctx.translate(mx, my); ctx.scale(u, u); bord(-21, -11, 42, 22, 11, "rgba(18,3,58,.9)", s.m >= 4 ? Y : s.m > 1 ? P : "#8C78CC", 1.8); texte(ctx, "× " + String(s.m).replace(".", ","), 0, .8, 13, s.m >= 4 ? Y : s.m > 1 ? P : "#CFC2F6"); ctx.restore();
    }

    /* ----- évènements ----- */
    const gerbe = (X, Y0, n, v, L) => { if (calme) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = v * (.3 + Math.random() * .8); grains.push({ x: px(X, 0), y: py(Y0, 0), vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * .5, t: 0, c: L[i % L.length], r: 1.6 + Math.random() * 2 }); } if (grains.length > 110) grains.splice(0, grains.length - 110); };
    const bulle = (t, c, gros) => { const base = py(s.y + (gros ? 150 : 122), 0); let y = base; for (const b of bulles) if (b.t < .7 && Math.abs(b.y - 26 * b.t / 1.15 - y) < 19) y = b.y - 26 * b.t / 1.15 - 20; bulles.push({ t: 0, m: t, c, gros, y, x: px(sX, 0) + (gros ? 40 : 20) }); if (bulles.length > 5) bulles.shift(); };
    const eclairer = c => { if (horl - eclat > .5) { eclat = horl; eclatC = c; } };                  // deux éclats par seconde au plus
    const FETE = [Y, O, P, V, "#7BE0B0"];
    const JOUE = {
      saut: () => { vib("tic"); gerbe(s.x, 2, 4, 45, ["rgba(255,255,255,.7)"]); }, glisse: () => { vib("tic"); gerbe(s.x - 10, 3, 6, 60, ["rgba(255,255,255,.75)"]); }, tombe: () => {}, tour: () => {},
      partez: () => { vert = horl; vib("ok"); bulle("Partez !", "#7BF0B8", 1); }, faux: () => bulle("Trop tôt", "#FFB0A0"), canon: e => { bulle("Départ canon ! +" + e.g, Y, 1); trainee = horl; if (!calme) secousse = .1; eclairer("#ECD567"); gerbe(s.x - 8, 4, 12, 130, [Y, "#FFFFFF"]); vib("bravo"); },
      franchi: e => {
        if (e.parfait) { trainee = horl; if (e.monte) { montee = horl; eclairer("#7BE0B0"); if (!calme) secousse = .07; } gerbe(s.x, Math.max(4, s.y), 7, 100, ["#7BF0B8", "#FFFFFF"]); vib("ok"); }
        if (e.ras) { bulle("De justesse ! +" + e.g, Y, 1); gerbe(s.x, Math.max(6, s.y), 12, 120, [Y, "#FFFFFF"]); vib("ok"); } else if (e.parfait) bulle(s.m >= 4 && e.monte ? "Parfait ! × 4" : "Parfait !", "#7BF0B8", e.monte ? 1 : 0);
      },
      salto: e => { bulle("Salto ! +" + e.g, O, 1); gerbe(s.x, 10, 18, 150, FETE); vib("bravo"); eclairer("#EC7739"); }, vide: () => bulle("Salto à vide", V),
      flacon: e => { if (e.f.k === "or") bulle("Flacon d'or ! +" + e.g, Y); gerbe(e.f.x, e.f.y, e.f.k === "or" ? 14 : 5, 100, e.f.k === "or" ? [Y, "#FFFFFF"] : ["#A8ECFF"]); if (e.f.k === "or") { vib("ok"); eclairer("#ECD567"); } },
      cafe: () => { bulle("Café : plein élan !", "#FFC890", 1); vib("ok"); eclairer("#FFB060"); }, enfile: () => { bulle("Surblouse : un choc épargné", "#A8F0FF", 1); vib("ok"); eclairer("#7BE0F0"); }, robe: e => { bulle("La surblouse encaisse !", "#A8F0FF", 1); gerbe(s.x, 40, 20, 150, ["#A8F0FF", "#FFFFFF"]); vib("coup"); },
      chute: e => { bulle(MOTS[e.o.k], "#FFB0A0", 1); if (s.avant > 1) bulle("× " + String(s.avant).replace(".", ",") + " perdu", "#FF8A70"); vib("rate"); if (!calme) secousse = .28; gerbe(s.x + 14, 24, 18, 170, ["#D9A25C", "#8FC7E8", C, O]); }, arrivee: () => { if (s.net) bulle("Sans faute !", "#7BF0B8", 1); vib("bravo"); eclairer("#7BE0B0"); gerbe(s.x + 20, 80, 46, 260, FETE); }, perdu: () => vib("fin"),
    };

    /* ----- bandeau, boutons, fiche ----- */
    function bandeau() {
      rect(0, 0, W, HAUT, degr(0, 0, 0, HAUT, ["#1A0452", N])); const r = Math.max(0, p.temps - s.t), urg = r < 8 && !s.reussi; texte(ctx, r.toFixed(1).replace(".", ",") + " s", 16, 21, 21, urg ? "#FF9A80" : Y, "left"); texte(ctx, Math.min(p.L, Math.floor(s.x / M)) + " / " + p.L + " m", W - 14, 21, 16, C, "right");
      const x0 = 18, w = W - 36, y = 41, u = borne(s.x / p.long, 0, 1), h = borne(s.t / p.temps, 0, 1); bord(x0, y - 3, w, 6, 3, "rgba(255,255,255,.16)"); bord(x0, y - 3, Math.max(6, w * u), 6, 3, u >= h - .02 ? "#7BE0B0" : O); const hx = x0 + w * h; ctx.fillStyle = "#FFB0A0"; ctx.beginPath(); ctx.moveTo(hx, y - 2); ctx.lineTo(hx - 4.5, y - 10); ctx.lineTo(hx + 4.5, y - 10); ctx.fill(); rond(x0 + w * u, y, 6.5, C); rond(x0 + w * u, y, 4.6, Y);
    }
    function boutons() {
      if (clos) return; const h = H > 640 ? 58 : 44, b = (x, w, t, on, c, bas) => { const y = H - h - 14 + (on ? 3 : 0), m = y + h / 2; if (!on) bord(x, y + 5, w, h, h / 2, "rgba(10,2,40,.55)"); bord(x, y, w, h, h / 2, on ? c : "rgba(38,7,109,.86)", c, 2); texte(ctx, t, x + w / 2 + 10, m + .5, 15, on ? N : c); ctx.fillStyle = on ? N : c; ctx.beginPath(); const X = x + w / 2 - 38, d = bas ? 1 : -1; ctx.moveTo(X - 7, m - 5 * d); ctx.lineTo(X + 7, m - 5 * d); ctx.lineTo(X, m + 6 * d); ctx.fill(); };
      if (p.glisse) { b(12, 162, "GLISSER", jGlisse, P, 1); b(186, 162, "SAUTER", jSaut, Y, 0); } else b(70, 220, "SAUTER", jSaut, Y, 0);
    }
    function dFiche() {
      ctx.fillStyle = "rgba(12,3,48,.72)"; ctx.fillRect(0, 0, W, H); bord(20, 66, 320, 472, 20, C, N, 3); texte(ctx, "Une caisse à livrer, vite", 180, 94, 19, N); ctx.textAlign = "left";
      const L = [["Saut bref, grand saut", tactile ? "Touchez. Tenez : le saut s'allonge" : "Espace. Tenu : le saut s'allonge"], ["Glisser, au niveau 3", tactile ? "À gauche de l'écran, sous ce qui pend" : "Flèche bas, sous ce qui pend"], ["De justesse", "Frôler l'obstacle rapporte bien plus"], ["Salto", "Second appui en l'air, sur un grand saut"], ["Dans le vert", "Impulsion parfaite : jusqu'à × 4"], ["À l'heure", "Arrivez avant la flèche rose du haut"]];
      L.forEach(([a, b], i) => { const y = 134 + i * 58; rond(56, y, 22, [Y, P, O, V, G, B][i]); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(56, y, 22, 0, 6.3); ctx.stroke(); ctx.save(); ctx.translate(56, y); ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = "round"; const bo = (x, yy, w, h) => { ctx.fillStyle = "#D9A25C"; ctx.fillRect(x, yy, w, h); ctx.lineWidth = 1.6; ctx.strokeRect(x, yy, w, h); ctx.lineWidth = 2.6; };
        if (i === 0) { bo(-4, 3, 8, 9); ctx.beginPath(); ctx.arc(0, 11, 14, 3.3, 6.1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(8.5, 3); ctx.lineTo(14, 8); ctx.lineTo(15, 1); ctx.stroke(); } else if (i === 1) { bo(-12, -12, 24, 8); ctx.beginPath(); ctx.moveTo(-13, 7); ctx.lineTo(10, 7); ctx.moveTo(5, 2); ctx.lineTo(11, 7); ctx.lineTo(5, 12); ctx.stroke(); } else if (i === 2) { bo(-5, 2, 10, 10); ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(14, -2); ctx.stroke(); texte(ctx, "!", 0, -10, 12, N); } else if (i === 3) { ctx.beginPath(); ctx.arc(0, 0, 11, -.6, 4.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(0, -11); ctx.lineTo(-4, -5); ctx.stroke(); } else if (i === 4) texte(ctx, "×2", 0, 1, 17, C); else { rond(0, 0, 12, C); ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.3); ctx.moveTo(0, -7); ctx.lineTo(0, 0); ctx.lineTo(6, 3); ctx.stroke(); } ctx.restore();
        texte(ctx, a, 90, y - 9, 15, N, "left"); texte(ctx, b, 90, y + 10, 12, "#4A3A86", "left"); });
      bord(70, 486, 220, 38, 19, N); texte(ctx, ficheT < .6 ? "…" : tactile ? "Touchez pour courir" : "Espace ou clic pour courir", 180, 505.5, 15, Y);
    }

    /* ----- l'image ----- */
    function dessiner(dt) {
      ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 68) * secousse * 12, Math.cos(horl * 57) * secousse * 8); ctx.save(); ctx.transform(1, -PENTE, 0, 1, 0, PENTE * px(sX, 0));
      fond(); zones(); arrivee(); const T = []; for (let i = Math.max(0, s.i - 3); i < s.L.length; i++) { const o = s.L[i]; if (px(o.x, 60) > W + 40 && px(o.x, -60) > W + 40) break; if (px(o.x + o.w, 60) < -40 && !o.vr) continue; T.push(o); }
      // Les plus loin du centre d'abord, pour que les flancs se recouvrent dans le bon ordre ; ce qui est au-dessus du coureur passe après lui.
      T.sort((a, b) => Math.abs(b.x - cam) - Math.abs(a.x - cam)); const devantLui = o => o.bas || o.k === "haie"; T.forEach(objet); for (let i = Math.max(0, s.f - 4); i < s.F.length && s.F[i].x < s.x + 700; i++) flacon(s.F[i]);
      chariotFou(); coureur(); T.filter(devantLui).forEach(o => { const a = px(o.x - 60, -20), b = px(o.x + o.w + 40, -20); if (o.x < s.x + 40 && o.x + o.w > s.x - 60 && !o.touche) { ctx.save(); ctx.beginPath(); const y = py(o.bas ? o.bas + 1 : o.h + 2, -56); if (o.bas) ctx.rect(a, HAUT, b - a, y - HAUT); else ctx.rect(a, y, px(o.x + 14, -56) - a + 8, H); ctx.clip(); if (o.bas) objet(o); else { pave(o.x + 2, o.x + 12, 0, o.h - 2, -58, -50, "#8A86A8"); } ctx.restore(); } });
      sasDevant(); arriveeDevant(); temps(); if (demo) { ctx.restore(); autour(); ctx.restore(); return; } T.forEach(aide); devant();
      for (const e of grains) { ctx.globalAlpha = Math.max(0, 1 - e.t / .7); rond(e.x, e.y, e.r, e.c); } ctx.globalAlpha = 1;
      const f = 1 - (horl - eclat) / .45; if (f > 0 && !calme) { lueur(px(sX, 0), py(50, 0), 190, eclatC, .4 * f); }
      ctx.restore(); voile(); autour();
      ctx.lineJoin = "round"; bulles.forEach((b, i) => { const u = b.t / 1.15; ctx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; ctx.font = "800 " + (b.gros ? 16 : 13) + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 8, x = borne(b.x, m, W - m), y = Math.max(HAUT + 44, b.y - (calme ? 0 : u * 26)); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 4.5; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); }); ctx.globalAlpha = 1;
      ctx.restore(); bandeau(); boutons();
      if (clos) { const u = calme ? 1 : Math.min(1, tFin / .25), c = s.reussi ? "#7BE0B0" : "#FFB080"; ctx.globalAlpha = u; bord(46, 168, 268, 78, 20, "rgba(18,3,58,.92)", c, 3); texte(ctx, s.reussi ? "Caisse livrée !" : s.cause === "chariot" ? "Rattrapé !" : "Trop tard…", 180, 196, 23, c); texte(ctx, s.reussi ? "avec " + (p.temps - s.t).toFixed(1).replace(".", ",") + " s d'avance" : s.cause === "chariot" ? "Le chariot fou a gagné" : "Il restait " + Math.ceil((p.long - s.x) / M) + " m", 180, 224, 13.5, C); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }
    function finir() {
      clos = true; doigts.clear(); clefs.saut = clefs.glisse = false; const st = s.st, d = []; if (s.reussi) d.push("livré avec " + (p.temps - s.t).toFixed(1).replace(".", ",") + " s d'avance"); else d.push(s.cause === "chariot" ? "rattrapé à " + st.metres + " m" : "horaire dépassé à " + st.metres + " m");
      d.push(pl(st.franchis, "obstacle franchi", "obstacles franchis")); if (s.net) d.push("sans faute"); if (s.canon > 0) d.push("départ canon"); if (st.parfaits) d.push(pl(st.parfaits, "impulsion parfaite", "impulsions parfaites")); if (st.justesse) d.push(st.justesse + " de justesse"); if (st.saltos) d.push(pl(st.saltos, "salto", "saltos")); if (st.serie > 3) d.push("série de " + st.serie); if (st.flacons) d.push(pl(st.flacons, "flacon", "flacons")); const t = d.join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, 1700);
    }
    if (demo) {                                                                     // les images sont calculées d'avance par le vrai cœur, puis montrées selon l'heure demandée
      const I = [], dt = 1 / 60; for (let i = 0; i <= demo.duree * 60; i++) {
        demo.jouer(s, dt); if (s.fini) { s.x += s.v * dt; s.y = Math.max(0, s.y - 260 * dt); s.sol = !s.y; s.glisse = false; s.salto = null; } const bond = s.x - sX > 60 && i; sX += (s.x - sX) * (bond ? Math.min(1, dt * 7) : 1); poser(i ? dt : 1);
        I.push({ s: Object.assign({}, s, { L: s.L.map(o => Object.assign({}, o)), F: s.F.map(o => Object.assign({}, o)), salto: s.salto && Object.assign({}, s.salto) }), e: Object.assign({}, etat), sX, h: i * dt });
      }
      return (g, t) => { const q = I[Math.min(I.length - 1, Math.floor(t * 60))]; ctx = g; Object.assign(s, q.s); Object.assign(etat, q.e); sX = q.sX; horl = q.h; cam = camD = sX + (180 - XJ) / k0; dessiner(0); return { s, x: px(sX, 0), y: py(s.y, 0), k: k0 }; };
    }
    const arret = boucle(dt => {
      horl += dt; secousse -= dt; if (fiche) ficheT += dt; else if (!clos) {
        pas(s, dt); mot(); if (!calme && s.sol && !s.arret && s.attente <= 0 && horl - (zoneVue.p || 0) > .13) { zoneVue.p = horl; gerbe(s.x - 14, 2, 1, 42, [LIEUX[ici].ombre < .3 ? "rgba(90,70,150,.45)" : "rgba(255,255,255,.5)"]); } for (const e of s.evt) if (JOUE[e.k]) JOUE[e.k](e); s.evt.length = 0; const v = score(s); if (v !== dit) { dit = v; if (opt.onScore) try { opt.onScore(v); } catch (_) {} } if (s.fini) finir();
      } else { tFin += dt; if (s.reussi) { s.x += s.v * dt * Math.max(0, 1 - tFin / 1.1); s.y = Math.max(0, s.y - 260 * dt); s.sol = !s.y; s.glisse = false; s.salto = null; } }
      const bond = s.x - sX > 60; sX += (s.x - sX) * (bond && s.arret > 0 ? Math.min(1, dt * 5) : bond ? Math.min(1, dt * 12) : 1); cam = sX + (180 - XJ) / k0; camD = calme ? 1000 : cam; if (p.lieux) camD = cam;
      for (const e of grains) { e.t += dt; e.vy += 460 * dt; e.x += e.vx * dt - s.v * k0 * dt * .5; e.y += e.vy * dt; } while (grains.length && grains[0].t > .7) grains.shift(); for (const b of bulles) b.t += dt; while (bulles.length && bulles[0].t > 1.15) bulles.shift();
      poser(dt); dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (_) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); }; stop.partie = s; return stop;                     // partie : pour le banc d'essai seulement
  }

  /* ================= Les règles illustrées ================= */
  // Une carte : la vraie scène du jeu, au ralenti, jouée par le cœur ; dessous, les boutons du jeu et le doigt. Le moment clé tombe à 1,2 s.
  // ob : [sorte, seconde du passage, réglages] ; fl : [sorte, seconde, hauteur] ; g : appuis imposés [seconde, geste, durée], sinon le geste juste du cœur.
  const LENT = .7, CLE = 1.2 * LENT;
  function carte(titre, texteC, c) {
    const T = c.T || 3, deux = c.deux; let scene = null; const appuis = [];
    const preparer = () => {
      const p = Object.assign({}, plan(0), { n: 0, lieu: c.lieu, v: 215, e: 60, vref: 215, temps: 99, long: (c.fin || 40) * 215, ch: c.ch ? 1 : 0, glisse: !!deux }), s = creer(0, 1), v = 215, x0 = c.feu ? 0 : 1000; if (c.lieux) { p.lieux = c.lieux; p.long = 2 * (x0 + v * c.sas); } if (c.fin) p.long = x0 + v * c.fin;
      s.p = p; s.attente = c.feu || 0; s.m = c.m || 1; s.x = x0; s.v = v; s.f = s.i = 0; s.ch = c.ch || 0; s.serie = c.serie || 0; s.L = (c.ob || []).map(([k, t, q], i) => { const o = Object.assign({ k, i, graine: .4 }, TYPES[k], k === "trou" ? { w: 92 } : null, q); o.x = o.x0 = x0 + (v + (o.vr || 0) + (c.zone ? c.dvs || 0 : 0)) * t - o.w / 2; return o; });
      s.F = (c.fl || []).map(([k, t, y]) => ({ k, x: x0 + v * t, y })); s.Z = c.zone ? [{ k: c.zone[0], dv: c.zone[1], x: x0 + v * c.zone[2], w: v * c.zone[3] }] : [];
      const G = (c.g || []).slice(), fait = {}; let fin = null, h = 0;
      const jouerC = (s, dt) => {
        if (fin && h >= fin[0]) { fin[1] === "saut" ? sauter(s, false) : glisser(s, false); fin = null; }
        let a = null; if (G.length && h >= G[0][0]) a = G.shift(); else if (!c.g && !s.fini && s.sol) { const q = conseil(s, true); if (q && !fait[q.o.i] && !q.o.rate && q.dans <= .01) { fait[q.o.i] = 1; a = [0, q.t, q.t === "glisse" ? .45 : q.grand ? .42 : .1]; } }
        if (a) { if (fin) { fin[1] === "saut" ? sauter(s, false) : glisser(s, false); } a[1] === "saut" ? sauter(s, true) : glisser(s, true); fin = [h + a[2], a[1]]; appuis.push([h, h + a[2], a[1], a[2] > .2]); }
        h += dt; if (s.fini) s.t += dt; else pas(s, dt); s.evt.length = 0;
      };
      scene = jouer(null, { demo: { s, haut: (c.vue || [0, 310])[1], duree: T * LENT + .02, jouer: jouerC } });
    };
    const marque = (g, x, y, oui, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = oui ? "#1E9A62" : "#D2402A"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); g.lineWidth = 2.8; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (oui) { g.moveTo(x - r * .45, y); g.lineTo(x - r * .1, y + r * .4); g.lineTo(x + r * .5, y - r * .4); } else { g.moveTo(x - r * .38, y - r * .38); g.lineTo(x + r * .38, y + r * .38); g.moveTo(x + r * .38, y - r * .38); g.lineTo(x - r * .38, y + r * .38); } g.stroke(); };
    const doigt = (g, t) => {
      const xs = k => !deux ? 92 : k === "glisse" ? 50 : 130, on = appuis.find(a => t >= a[0] && t < a[1]), av = appuis.filter(a => a[0] <= t).pop(), ap = appuis.find(a => a[0] > t);
      g.fillStyle = "#1A0452"; g.fillRect(0, 92, 160, 28);
      const bouton = (x, w, k, coul) => { const e = on && on[2] === k; g.beginPath(); g.roundRect(x, 95, w, 22, 11); g.fillStyle = e ? coul : N; g.fill(); g.strokeStyle = coul; g.lineWidth = 1.6; g.stroke(); const X = x + (deux ? 18 : 48), d = k === "glisse" ? 1 : -1; g.fillStyle = e ? N : coul; g.beginPath(); g.moveTo(X - 6, 106 - 4 * d); g.lineTo(X + 6, 106 - 4 * d); g.lineTo(X, 106 + 5 * d); g.fill(); };
      if (deux) { bouton(6, 71, "glisse", P); bouton(83, 71, "saut", Y); } else bouton(16, 128, "saut", Y);
      if (!av && !ap) return; let x = xs((av || ap)[2]); if (!on && av && ap) x = mel(xs(av[2]), xs(ap[2]), borne((t - av[1]) / Math.max(.05, ap[0] - av[1]), 0, 1)); const haut = on ? 0 : borne(Math.min(av ? t - av[1] : 9, ap ? ap[0] - t : 9) / .14, 0, 1), y = 106 - 5 * haut, r = on ? 6.5 : 6.5 + 2.5 * haut;
      if (av && t - av[0] < .4) { const u = (t - av[0]) / .4; g.globalAlpha = 1 - u; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(xs(av[2]), 106, 7 + 9 * u, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
      g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = "#FFFBF2"; g.fill(); g.strokeStyle = "#7B4FE0"; g.lineWidth = 2.4; g.stroke();
      if (on && on[3]) { g.strokeStyle = N; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.arc(x, 106, 10, -1.57, -1.57 + 6.28 * borne((t - on[0]) / (on[1] - on[0]), .05, 1)); g.stroke(); }   // l'anneau se remplit tant que le doigt reste posé
    };
    return { titre, texte: texteC, dessin(g, L, HC, sec) {
      if (!scene) preparer(); const t = (sec % T) * LENT, [x0, y0, z] = c.vue || [0, 276, .54];
      g.save(); g.beginPath(); g.rect(0, 0, 160, 92); g.clip(); g.save(); g.scale(z, z); g.translate(-x0, -y0); const q = scene(g, t); g.restore(); const x = (q.x - x0) * z, y = (q.y - y0) * z;
      if (c.plus) c.plus(g, t, x, y, q.s); if (c.signe && t >= c.signe[1]) marque(g, 146, 14, c.signe[0], 9);
      const u = Math.min(sec % T, T - sec % T); if (u < .12) { g.globalAlpha = .7 * (1 - u / .12); g.fillStyle = N; g.fillRect(0, 0, 160, 92); g.globalAlpha = 1; } g.restore(); doigt(g, t);
    } };
  }
  const pastille = (g, m, x, y, c) => { g.beginPath(); g.roundRect(x - 21, y - 9, 42, 18, 9); g.fillStyle = N; g.fill(); g.strokeStyle = c; g.lineWidth = 1.6; g.stroke(); texte(g, m, x, y + .5, 12, c); };
  const horloge = (g, t) => { const u = borne(t / 2.6, 0, 1); g.beginPath(); g.arc(20, 20, 14, 0, 6.3); g.fillStyle = "#FFFBF2"; g.fill(); g.fillStyle = "#7BE0B0"; g.beginPath(); g.moveTo(20, 20); g.arc(20, 20, 12, -1.57 + 6.28 * (.35 + .6 * u), 4.71); g.fill(); g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.arc(20, 20, 14, 0, 6.3); g.stroke(); g.lineCap = "round"; const a = 6.28 * (.35 + .6 * u); g.beginPath(); g.moveTo(20, 20); g.lineTo(20 + 10 * Math.sin(a), 20 - 10 * Math.cos(a)); g.stroke(); };
  const HAUTE = [0, 250, .485], POURSUITE = [0, 276, .54];
  const oui = [true, CLE + .1];
  const CARTES = [
    () => [carte("Touchez pour sauter", "Un appui bref, quand le point blanc entre dans le vert.", { lieu: "couloir", ob: [["petit", CLE]], signe: oui }),
      carte("Tenez pour aller loin", "Doigt posé plus longtemps : le saut s'allonge.", { lieu: "couloir", vue: HAUTE, ob: [["large", CLE]], signe: oui }),
      carte("Retouchez en l'air", "Un second appui fait un salto : plus de points.", { lieu: "couloir", vue: HAUTE, ob: [["petit", CLE]], g: [[.5, "saut", .18], [.72, "saut", .1]], plus: (g, t) => { if (t > 1.02) pastille(g, "✦✦✦", 130, 14, O); } }),
      carte("Arrivez avant l'heure", "Livrez la caisse avant que l'horloge se vide.", { lieu: "couloir", fin: .95, vue: [0, 244, .475], ob: [["petit", .5]], plus: horloge, signe: [true, 1] })],
    () => [carte("Sautez avant le vide", "Trou ou flaque : tenez, il faut un grand saut.", { lieu: "quai", vue: HAUTE, ob: [["trou", CLE]], signe: oui }),
      carte("Partez au signal", "Touchez dès que le rouge passe au vert : départ canon.", { lieu: "quai", feu: .6, g: [[.75, "saut", .1]], signe: [true, .95] })],
    () => [carte("Glissez dessous", "Bouton de gauche, sous ce qui pend.", { lieu: "reserve", deux: 1, ob: [["bas", CLE]], signe: oui }),
      carte("Prenez la surblouse", "Elle encaisse un choc à votre place.", { lieu: "reserve", deux: 1, T: 3.4, fl: [["robe", .5, 60]], ob: [["petit", 1.45, { rate: 1 }]], g: [[.25, "saut", .1]], signe: [true, 1.6] })],
    () => [carte("Filez sur le givre", "Vous glissez plus vite : sautez un peu plus tôt.", { lieu: "froid", deux: 1, zone: ["glace", 38, -.5, 4], dvs: 38, ob: [["haie", CLE]], vue: HAUTE, signe: oui }),
      carte("Guettez les glaçons", "Un glaçon tombe devant vous : sautez par-dessus.", { lieu: "froid", deux: 1, T: 3.4, ob: [["chute", 1.3]], signe: [true, 1.45] })],
    () => [carte("Volez de toit en toit", "Partez au bord et tenez jusqu'en haut.", { lieu: "toit", deux: 1, vue: HAUTE, ob: [["trou", CLE]], signe: oui }),
      carte("Méfiez-vous du vent", "De face, il raccourcit le saut : partez au bord.", { lieu: "toit", deux: 1, vue: HAUTE, zone: ["vent", -46, -.5, 4], ob: [["trou", CLE]], signe: oui })],
    () => [carte("Fuyez le chariot", "Chaque chute le rapproche. Il vous touche : perdu.", { lieu: "sous", deux: 1, ch: 330, T: 3.2, vue: POURSUITE, ob: [["fut", .62, { rate: 1 }]], signe: [false, .62] }),
      carte("Restez dans le vert", "Chaque geste parfait monte vos points, jusqu'à × 4.", { lieu: "sous", deux: 1, T: 3.4, m: 2, ob: [["petit", .5], ["bas", 1.2], ["petit", 1.95]] })],
    () => [carte("Bras en bas : sautez", "La pince barre le sol : bouton de droite.", { lieu: "tri", deux: 1, ob: [["brasb", CLE]], signe: oui }),
      carte("Bras en haut : glissez", "La pince est à hauteur de tête : bouton de gauche.", { lieu: "tri", deux: 1, ob: [["brash", CLE]], signe: oui })],
    () => [carte("Sautez la boule", "Elle roule vers vous : partez plus tôt.", { lieu: "neige", deux: 1, ob: [["roule", CLE]], signe: oui }),
      carte("Enchaînez deux sauts", "Deux obstacles serrés : deux appuis brefs.", { lieu: "neige", deux: 1, T: 3.4, ob: [["petit", .72, { duo: 1 }], ["petit", 1.46, { duo: 1 }]], signe: [true, 1.6] })],
    () => [carte("Profitez de la rafale", "Dans le dos, elle vous porte : sautez plus tôt.", { lieu: "heli", deux: 1, vue: HAUTE, zone: ["vent", 50, -.5, 4], ob: [["trou", CLE]], signe: oui }),
      carte("Rasez l'obstacle", "Passer tout près rapporte bien plus.", { lieu: "heli", deux: 1, ob: [["petit", CLE]], g: [[.65, "saut", .1]], plus: (g, t, x, y) => { if (t > .75 && t < .95) { g.strokeStyle = Y; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); for (const d of [-9, 0, 9]) { g.moveTo(x + d, y + 3); g.lineTo(x + d * 1.5, y + 8); } g.stroke(); } if (t > .95) pastille(g, "✦✦✦", 130, 14, Y); } })],
    () => [carte("Changez de lieu", "Après le sas, d'autres obstacles : levez les yeux.", { lieu: "couloir", lieux: ["couloir", "froid"], sas: CLE + .3, deux: 1, ob: [["petit", .5], ["haie", 1.9]], T: 3.4 }),
      carte("Visez le flacon d'or", "Un grand saut, là où un petit suffit : gros bonus.", { lieu: "sous", deux: 1, vue: [0, 226, .44], ob: [["petit", CLE]], fl: [["or", CLE, 146]], g: [[.52, "saut", .36]], plus: (g, t) => { if (t > CLE) pastille(g, "✦✦✦", 130, 14, Y); } })],
  ];
  const REPRISES = [
    c => carte("Gardez l'élan", "Des toits plus vite, un obstacle après chaque vide.", { lieu: "toit", vue: HAUTE, deux: 1, T: 3.6, ch: c, ob: [["trou", CLE], ["bas", 1.85]] }),
    c => carte("Lisez le bras à temps", "En bas : sautez. En haut : glissez. Et plus vite.", { lieu: "tri", deux: 1, T: 3.6, ch: c, ob: [["brasb", .75], ["brash", 1.6]] }),
    c => carte("Semez le chariot", "Il ne lâche plus : pas une chute.", { lieu: "sous", deux: 1, T: 3.4, ch: c || 260, ob: [["flaque", CLE], ["bas", 1.75]] }),
    c => carte("Sautez contre le vent", "Vent de face et boules : partez au bon moment.", { lieu: "heli", deux: 1, T: 3.4, ch: c, zone: ["vent", -46, -.5, 4], ob: [["roule", CLE]] }),
    c => carte("Filez dans le froid", "Le givre accélère, les glaçons tombent plus serrés.", { lieu: "froid", deux: 1, T: 3.6, ch: c, zone: ["glace", 38, -.5, 4], dvs: 38, ob: [["petit", .7], ["chute", 1.6]] }),
    c => carte("Repartez pour un tour", "Quatre lieux encore, plus vite, sans souffler.", { lieu: "sous", lieux: ["sous", "toit"], sas: CLE + .3, deux: 1, T: 3.4, ch: c, ob: [["fut", .5], ["trou", 1.95]] }),
  ];
  const regles = n => { n = Math.max(0, Math.floor(n) || 0); if (n < CARTES.length) return CARTES[n](); return [REPRISES[(n - CARTES.length) % REPRISES.length](plan(n).ch ? 260 : 0)]; };

  PharmacoArcadeNiveaux.haies = {
    regles,
    stats: [{ cle: "franchis", nom: "Obstacles franchis" }, { cle: "parfaits", nom: "Impulsions parfaites" }, { cle: "justesse", nom: "Passages de justesse" }, { cle: "saltos", nom: "Saltos réussis" }, { cle: "flacons", nom: "Flacons ramassés" }, { cle: "metres", nom: "Mètres parcourus" }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    jouer,
    _coeur: { RH, TYPES, M, DEMI, plan, PTS, JUSTE, CANON, creer, pas, sauter, glisser, score, mult, conseil, geste, fenetre, vol, arc, PAS },
  };
})();
