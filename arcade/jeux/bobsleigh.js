/* Le bobsleigh de la chaîne du froid, salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Deux gestes. La poussée : un appui à chaque fois que l'anneau se ferme, puis un dernier pour embarquer ; marteler ralentit.
   Le pilotage : le doigt glissé (souris, flèches) braque. Dans un virage, la vitesse fait monter l'engin sur le mur : trop haut il se retourne,
   trop bas ou mal sorti il frotte. La ligne dorée est celle d'un pilote soigneux, calculée avec les mêmes lois que le joueur.
   Dix pistes, chacune avec son engin ou sa règle, puis des coupes sans fin. Ni adversaire sur la piste, ni porte à franchir.
   Le cœur (piste, physique, règles, points) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/bobsleigh-etalon.js).
   Repère : d le long de la piste (m), q en travers, mesuré sur la glace (m, + à droite) ; le fond est plat, les murs sont des arcs de cercle. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 620, PAS = 1 / 120, GR = 9.81;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), hyp = Math.hypot, virg = (v, d) => v.toFixed(d === undefined ? 2 : d).replace(".", ",");
  const hasard = g => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le cœur ================= */
  // F0 : demi-largeur du fond plat ; RM : rayon des murs ; BAS, HAUT : longueur de glace jusqu'au bord, en ligne droite et au dehors d'un virage ; DEMI : demi-largeur de l'engin.
  const F0 = 0.7, RM = 2.6, BAS = 1.62, HAUT = 4.86, DEMI = 0.42;
  // cx : frottement de l'air ; glisse : ce qu'on y gagne sur la ligne dorée ; braque : ce que coûte un coup de volant ; givre : ce que freine la glace rugueuse, loin de la ligne ; tol : largeur de la ligne.
  const REG = { cx: 0.002, glisse: 0.17, braque: 0.5, givre: 0.8, tol: 0.52, choc: 0.34, frotte: 2.6, eau: 5.5, creep: 1.6, appui: 1.3 };
  // Les engins. A : force du braquage ; am : amortissement ; lag : temps de réponse ; fx : frottement de l'air ; bt : les temps de la poussée.
  //  p foulée, b balancier, r coup de main sur la glace, s embarquement. Chaque temps : [genre, délai depuis le précédent].
  const ENGINS = {
    bob: { nom: "la gélule à deux", A: 13.5, am: 0.9, lag: 0.12, fx: 1, bt: [["p", 0.6], ["p", 0.62], ["p", 0.57], ["p", 0.53], ["p", 0.49], ["p", 0.46], ["p", 0.44], ["s", 0.66]] },
    luge: { nom: "la luge seringue", A: 14.5, am: 0.75, lag: 0.07, fx: 0.97, bt: [["b", 0.9], ["b", 0.95], ["b", 0.88], ["r", 0.62], ["r", 0.5], ["r", 0.45], ["r", 0.42], ["s", 0.62]] },
    skel: { nom: "le skeleton ampoule", A: 12.5, am: 0.85, lag: 0.09, fx: 0.95, bt: [["p", 0.5], ["p", 0.55], ["p", 0.5], ["p", 0.46], ["p", 0.42], ["p", 0.4], ["p", 0.38], ["p", 0.37], ["s", 0.55]] },
    quatre: { nom: "le pilulier à quatre", A: 13.5, am: 1.1, lag: 0.16, fx: 0.93, bt: [["p", 0.65], ["p", 0.66], ["p", 0.61], ["p", 0.56], ["p", 0.52], ["p", 0.5], ["s", 0.6], ["s", 0.47], ["s", 0.47], ["s", 0.47]] },
  };
  // Les pistes. tr : un nombre est une ligne droite (m), [angle, rayon] un virage (degrés, + à droite). a : pente ressentie (m/s²).
  // fl : flaques [n° du virage, place dans le virage de 0 à 1, "h" en haut ou "b" en bas]. ra : radars après ces virages. se : secteurs chronométrés.
  // exc : temps d'un pilote exceptionnel. but : t temps (s), r radars, e équipiers, s secteurs au vert, l virages dorés, c virages propres d'affilée, p place.
  const EC = [[55, 40], 46, [-75, 40], 42, [90, 39], 50, [-100, 38], 46, [65, 39], 42, [-118, 38], 52, [85, 38], 74];
  const FIN = [[-60, 46], 34, [85, 40], 30, [-120, 36], 34, [75, 40], 24, [-75, 40], 40, [160, 40], 36, [-90, 36], 30, [70, 40], 70];
  const NIV = [
    { court: "la piste d'école", titre: "La piste d'école", objectif: "Dorer 2 virages sur 7, en moins de 54 s", but: { l: 2, t: 54 },
      regle: ["Une gélule sur patins, deux préparateurs, une piste douce.", "Un virage est doré quand on y suit la ligne dorée."],
      ms: [{ eng: "bob", lieu: "matin", a: 1.12, tr: [76].concat(EC) }] },
    { court: "la luge", titre: "La luge seringue", objectif: "Moins de 51 s, dont 4 virages sur la ligne dorée", nouveau: "La luge : trois balancés, quatre coups de main, couché !", but: { t: 51, l: 4 },
      regle: ["Une seringue sans aiguille, allongé dessus, pieds devant.", "Elle obéit vite : de petits gestes suffisent."],
      ms: [{ eng: "luge", lieu: "foret", a: 1.35, tr: [72, [-60, 42], 34, [70, 42], 30, [-100, 40], 44, [120, 40], 36, [-55, 38], 26, [60, 38], 40, [-130, 42], 40, [75, 40], 30, [-70, 42], 76] }] },
    { court: "le skeleton", titre: "Skeleton, tête la première", objectif: "Passer 4 radars sur 6 à la vitesse affichée", nouveau: "Au ras de la glace, six radars qui réclament de la vitesse", but: { r: 4 },
      regle: ["À plat ventre sur une ampoule, le menton au ras de la glace.", "Chaque radar affiche sa vitesse : sortez vite du virage."],
      ms: [{ eng: "skel", lieu: "gorge", a: 1.55, ra: [0, 2, 3, 5, 7, 8], tr: [76, [70, 42], 44, [-60, 38], 30, [110, 40], 50, [-85, 40], 46, [60, 38], 26, [-120, 40], 54, [65, 38], 28, [-75, 42], 50, [140, 42], 80] }] },
    { court: "le bob à quatre", titre: "Le pilulier à quatre", objectif: "Embarquer 3 équipiers et finir en moins de 52 s", nouveau: "Quatre cases, quatre équipiers : quatre embarquements", but: { t: 52, e: 3 },
      regle: ["Lourd, lent à répondre, mais lancé, plus rien ne le freine.", "Braquez tôt : il vire une fraction de seconde plus tard."],
      ms: [{ eng: "quatre", lieu: "stade", a: 1.6, tr: [84, [-70, 46], 44, [90, 44], 40, [-60, 42], 32, [130, 44], 52, [-110, 42], 44, [70, 44], 38, [-80, 42], 44, [150, 46], 50, [-65, 44], 80] }] },
    { court: "la nuit", titre: "La piste de nuit", objectif: "Mettre 3 secteurs sur 6 au vert", nouveau: "Nuit noire : un phare, des lampadaires, six secteurs", but: { s: 3 },
      regle: ["La gélule est phosphorescente, la piste beaucoup moins.", "Chaque secteur se juge seul : un raté, et on repart à zéro."],
      ms: [{ eng: "bob", lieu: "nuit", a: 1.72, se: 6, tr: [76, [80, 44], 40, [-95, 42], 36, [60, 40], 28, [-70, 40], 44, [140, 42], 46, [-85, 40], 32, [75, 42], 40, [-150, 42], 48, [90, 42], 82] }] },
    { court: "la glace qui fond", titre: "La glace fond au soleil", objectif: "Moins de 54,5 s malgré les flaques", nouveau: "Rupture du froid : des flaques en haut ou en bas des murs", but: { t: 54.5 },
      regle: ["Le soleil tape sur les murs, l'eau s'arrête dans les creux.", "Une flaque freine fort : passez au-dessus ou au-dessous."],
      ms: [{ eng: "bob", lieu: "fonte", a: 1.8, fl: [[0, 0.5, "h"], [1, 0.55, "b"], [3, 0.4, "h"], [4, 0.5, "b"], [5, 0.35, "h"], [6, 0.5, "h"], [7, 0.3, "b"], [7, 0.75, "h"], [8, 0.5, "b"], [9, 0.5, "h"]], tr: [78, [90, 46], 46, [-100, 46], 44, [60, 42], 32, [-110, 44], 44, [95, 44], 40, [-85, 44], 40, [75, 44], 40, [-170, 46], 50, [100, 44], 40, [-80, 46], 82] }] },
    { court: "les épingles", titre: "Les épingles du givre", objectif: "Dorer 7 épingles sur 9, en moins de 59,5 s", nouveau: "Des virages en épingle : le mur monte jusqu'en haut", but: { l: 7, t: 59.5 },
      regle: ["Neuf demi-tours serrés, jusqu'à trois fois votre poids.", "Entrez bas, laissez monter, redescendez avant la sortie."],
      ms: [{ eng: "luge", lieu: "givre", a: 1.65, tr: [74, [165, 36], 50, [-170, 35], 46, [175, 35], 44, [-165, 34], 50, [180, 35], 44, [-175, 34], 46, [170, 34], 44, [-180, 35], 46, [165, 34], 78] }] },
    { court: "le labyrinthe", titre: "Le labyrinthe sous la neige", objectif: "Enchaîner 8 virages sans frotter, en moins de 54 s", nouveau: "Quinze virages collés l'un à l'autre, sous la neige", but: { c: 8, t: 54 },
      regle: ["À peine sorti d'un virage, le suivant part de l'autre côté.", "Pas besoin de tout réussir : il faut huit virages de suite."],
      ms: [{ eng: "skel", lieu: "neige", a: 1.7, tr: [76, [60, 40], 16, [-70, 38], 14, [65, 38], 14, [-85, 38], 16, [75, 38], 14, [-60, 36], 14, [90, 38], 18, [-75, 38], 14, [60, 36], 14, [-95, 38], 18, [70, 38], 14, [-65, 38], 14, [85, 38], 16, [-70, 38], 14, [60, 40], 80] }] },
    { court: "le relais", titre: "Le relais des trois engins", objectif: "Boucler les trois descentes en moins de 79 s", nouveau: "Luge, skeleton, bob : tamponnez l'ordonnance à l'arrivée", but: { t: 79 },
      regle: ["Trois engins, trois morceaux de piste, un seul chrono.", "À chaque arrivée, un appui sur la ligne : le bon de relais."],
      ms: [{ eng: "luge", lieu: "foret", a: 1.8, tampon: 1, tr: [70, [-80, 40], 36, [95, 38], 34, [-120, 38], 40, [70, 38], 66] }, { eng: "skel", lieu: "gorge", a: 1.85, tampon: 1, tr: [74, [75, 38], 32, [-90, 38], 30, [130, 38], 40, [-75, 38], 66] }, { eng: "bob", lieu: "stade", a: 1.9, tr: [76, [-85, 42], 36, [150, 42], 44, [-70, 40], 30, [95, 42], 82] }] },
    { court: "la finale", titre: "La finale en deux manches", objectif: "Finir en tête au total des deux manches", nouveau: "Deux manches, quatre équipages à battre au total", but: { p: 1 }, riv: 1,
      regle: ["Au couchant puis sous les projecteurs, la même piste.", "On additionne les deux temps : gardez-en sous le patin."],
      ms: [{ eng: "bob", lieu: "couchant", a: 1.95, tr: [80].concat(FIN) }, { eng: "bob", lieu: "projos", a: 2.05, tr: [80].concat(FIN) }] },
  ];
  // Temps de référence de chaque descente pour l'objectif, mesurés par l'étalon : TPS[niveau][descente] = [objectif, pilote exceptionnel].
  const RIVAUX = [{ nom: "Les Frigos", c: "#3E9B76", d: 1.0 }, { nom: "Duo Sorbet", c: "#C9478F", d: 1.022 }, { nom: "Les Pains de glace", c: "#2F6FA8", d: 1.04 }, { nom: "Équipe Congère", c: "#D99A1E", d: 1.065 }];
  // Après la finale, les coupes : pistes tirées au sort, plus pentues, objectifs plus serrés.
  const LIEUXC = ["foret", "gorge", "nuit", "fonte", "givre", "neige", "stade", "couchant", "projos"], ENGC = ["luge", "skel", "bob", "bob", "luge", "skel", "quatre", "bob", "quatre"];
  const tour = n => {
    n = Math.max(0, n | 0); if (n < NIV.length) return Object.assign({ n, marge: 1 }, NIV[n]);
    const m = n - NIV.length, i = m % 9, k = 1 + Math.floor(m / 9), h = hasard(n * 977 + 5), lieu = LIEUXC[i], eng = ENGC[i], tr = [80], serre = lieu === "neige", nb = serre ? 14 : lieu === "givre" ? 9 : 10; let sg = h() < 0.5 ? 1 : -1;
    for (let j = 0; j < nb; j++) { const ep = lieu === "givre" || h() < 0.14; tr.push([sg * Math.round(ep ? 150 + h() * 30 : 60 + h() * 60), Math.round((serre ? 42 : 40) - Math.min(2, m * 0.25) + h() * 5)]); tr.push(j === nb - 1 ? 84 : Math.round((serre ? 17 : 30) + h() * (serre ? 5 : 16))); sg = h() < 0.88 ? -sg : sg; }
    const M = { eng, lieu, a: Math.min(2.2, 1.9 + 0.035 * m) * (serre ? 0.8 : 1), tr }; if (lieu === "fonte") M.fl = [0, 1, 3, 4, 6, 7, 9].map(j => [j, 0.5, h() < 0.5 ? "h" : "b"]); if (lieu === "gorge") M.ra = [0, 2, 4, 5, 7, 8]; if (lieu === "nuit") M.se = 6;
    const T = { n, marge: Math.max(0.22, 0.72 - 0.09 * m), court: "la coupe", titre: "Coupe n° " + (m + 1) + " : " + { foret: "la forêt", gorge: "la gorge", nuit: "la nuit", fonte: "le redoux", givre: "les épingles", neige: "les esses", stade: "le stade", couchant: "le couchant", projos: "les projecteurs" }[lieu], ms: [M], regle: ["Une piste jamais vue, plus raide que la précédente.", "Le chrono est serré : poussée, ligne, et rien qui frotte."] };
    const B0 = { gorge: { r: Math.min(6, 5 + Math.floor(m / 9)) }, nuit: { s: Math.min(6, 5 + Math.floor(m / 9)) }, givre: { l: Math.min(9, 7 + Math.floor(m / 9)) }, neige: { c: Math.min(13, 9 + Math.floor(m / 6)) } }[lieu]; T.but = B0 || { t: 0 };
    if (T.but.t === 0) { const P0 = piste(M); T.but.t = Math.round(mel(P0.tn, P0.tn * 1.055, Math.min(1, T.marge + (M.fl ? 0.4 : 0))) * 2) / 2; }
    T.objectif = T.but.t ? "Arriver en bas en moins de " + virg(T.but.t, T.but.t % 1 ? 1 : 0) + " s" : T.but.r ? "Passer " + T.but.r + " radars sur 6 à la vitesse affichée" : T.but.s ? "Mettre " + T.but.s + " secteurs sur 6 au vert" : T.but.l ? "Prendre " + T.but.l + " virages sur la ligne dorée" : "Enchaîner " + T.but.c + " virages sans frotter ni verser";
    if (m % 3 === 0) T.nouveau = ["Les coupes : une piste nouvelle à chaque niveau", "Pente plus forte, chrono plus serré", "Plus un gramme de marge sur le chrono"][Math.floor(m / 3) % 3]; return T;
  };

  /* --- La piste : courbure, bords, axe dans l'espace, puis la ligne dorée --- */
  const lire = (X, d) => { const u = borne(d, 0, X.length - 1.001), i = Math.floor(u); return X[i] + (X[i + 1] - X[i]) * (u - i); }; // un point par mètre
  const lisser = (X, r) => { const n = X.length, S = new Float64Array(n + 1), D = new Float64Array(n); for (let i = 0; i < n; i++) S[i + 1] = S[i] + X[i]; for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); D[i] = (S[b] - S[a]) / (b - a); } return D; };
  const angle = q => { const a = Math.abs(q) - F0; return a <= 0 ? 0 : Math.sign(q) * a / RM; };                                                        // pente du mur à l'endroit q
  const versX = q => { const a = angle(q); return borne(q, -F0, F0) + RM * Math.sin(a); }, versH = q => RM * (1 - Math.cos(angle(q)));
  const GARDE = [], cle = M => JSON.stringify([M.eng, M.a, M.tr, M.fl]);
  function piste(M) {
    const ck = cle(M), deja = GARDE.find(x => x.ck === ck); if (deja) return deja;
    const E = ENGINS[M.eng], vir = []; let L = 0; for (const x of M.tr) { if (typeof x === "number") L += x; else { const l = Math.abs(x[0]) * Math.PI / 180 * x[1]; vir.push({ a: L, b: L + l, s: Math.sign(x[0]), r: x[1], ang: Math.abs(x[0]) }); L += l; } }
    L = Math.round(L); const m = L + 260, k = new Float64Array(m); for (const v of vir) for (let i = Math.max(0, Math.floor(v.a) - 8); i < v.b + 8; i++) { const w = doux((i - v.a + 7) / 14) * doux((v.b + 7 - i) / 14); k[i] += v.s / v.r * w; }
    // Les bords : le mur extérieur monte dans le virage, avec un peu d'avance.
    const lg = new Float64Array(m), ld = new Float64Array(m); { const kd = new Float64Array(m), kg = new Float64Array(m); for (let i = 0; i < m; i++) { kd[i] = doux(-k[i] / 0.011); kg[i] = doux(k[i] / 0.011); } const long = X => { const D = X.slice(); for (let i = 0; i < m; i++) for (let j = 1; j < 13 && j <= i; j++) D[i] = Math.max(D[i], X[i - j]); return lisser(D, 6); }, a = long(kd), b = long(kg); for (let i = 0; i < m; i++) { ld[i] = mel(BAS, HAUT, a[i]); lg[i] = mel(BAS, HAUT, b[i]); } }
    const cap = new Float64Array(m), x = new Float64Array(m), z = new Float64Array(m), y = new Float64Array(m); for (let i = 1; i < m; i++) { cap[i] = cap[i - 1] + k[i - 1]; x[i] = x[i - 1] + Math.sin(cap[i]); z[i] = z[i - 1] + Math.cos(cap[i]); y[i] = y[i - 1] - (i < 30 ? 0.05 : i > L + 20 ? -0.02 : mel(0.07, 0.13, borne((M.a - 1) / 1.6, 0, 1))); }
    const P1 = { ck, M, E, L, m, k, lg, ld, vir, cap, x, y, z, or: new Float64Array(m), vn: new Float64Array(m), tnd: new Float64Array(m), fl: [], ra: [], tn: 0 };
    // Vitesse d'un pilote soigneux, puis place d'équilibre dans chaque virage, retenue plus bas que ce que ferait la vitesse seule.
    let v = 11.4; for (let i = 0; i < m; i++) { P1.vn[i] = v; v += (accel(P1, i, v, 0.85) - 0.2) / v; if (v < 4) v = 4; }
    let ref = new Float64Array(m); for (let i = 0; i < m; i++) { const vv = P1.vn[i], ac = vv * vv * Math.abs(k[i]) / GR, a = Math.min(Math.atan(ac) * 0.82, 0.98); ref[i] = ac < 0.12 ? 0 : -Math.sign(k[i]) * (F0 * Math.min(1, ac * 2) + RM * a); }
    for (const f of M.fl || []) { const w = vir[f[0]], d = mel(w.a, w.b, f[1]), c = ref[Math.round(d)], s = -w.s, l = 15, q0 = Math.abs(c); P1.fl.push(f[2] === "h" ? { a: d - l / 2, b: d + l / 2, s, q0: q0 - 0.05, q1: HAUT, h: 1 } : { a: d - l / 2, b: d + l / 2, s, q0: -0.6, q1: q0 + 0.02, h: 0 }); for (let i = Math.floor(d - 27); i < d + 27; i++) if (i > 0 && i < m) ref[i] += s * (f[2] === "h" ? -0.78 : 0.62) * doux((27 - Math.abs(i - d)) / 14); }
    ref = lisser(lisser(ref, 7), 6);
    // Le pilote soigneux descend une fois : sa trace, faisable par construction, devient la ligne dorée.
    const s = { P: P1, d: 0, v: 0.5, q: 0, vq: 0, br: 0, t: 0 }; let i0 = -1; s.v = P1.vn[0];
    while (s.d < m - 3 && s.t < 200) { const cmd = piloter(P1, s, ref, 0.24); s.cmd = cmd; glisser(s, PAS, null, 0.9); s.t += PAS; for (let i = Math.floor(s.d); i > i0; i--) { P1.or[i] = s.q; P1.tnd[i] = s.t; } i0 = Math.max(i0, Math.floor(s.d)); P1.vn[Math.floor(s.d)] = s.v; if (s.d < L) P1.tn = s.t; P1.fmax = Math.max(P1.fmax || 0, s.d < L ? Math.abs(cmd) : 0); P1.rubs = (P1.rubs || 0) + (s.d < L && s.mur ? 1 : 0); }
    // Le chrono part avec la poussée : ses premiers mètres sont ceux d'une bonne poussée, à pied.
    { const dp = 26, tp = 0.4 + E.bt.reduce((a, b) => a + b[1], 0), t0 = P1.tnd[dp]; for (let i = 0; i < i0; i++) P1.tnd[i] = i < dp ? tp * i / dp : tp + P1.tnd[i] - t0; P1.tn = P1.tnd[L]; s.t += tp - t0; }
    for (let i = i0; i < m; i++) { P1.or[i] = s.q * Math.exp(-(i - i0) / 10); P1.vn[i] = P1.vn[i0]; P1.tnd[i] = s.t; }
    for (const i of M.ra || []) { const w = vir[i], d = w.b + 20; P1.ra.push({ d, v: Math.floor(lire(P1.vn, d) * 3.6 * 0.945) }); }
    GARDE.push(P1); if (GARDE.length > 6) GARDE.shift(); return P1;
  }
  // L'accélération dans la pente : la glace, l'air, et le gain de la ligne dorée (net : 0 à 1).
  const accel = (P1, d, v, net) => (d > P1.L ? 0 : P1.M.a) - REG.cx * P1.E.fx * (1 - REG.glisse * net) * v * v;
  // Braquage d'un pilote qui vise la place X(d), avec un peu d'avance ; il compense la force du virage.
  function piloter(P1, s, X, av) {
    const E = P1.E, d = s.d + s.v * av, but = lire(X, d), pas = (lire(X, d + 2) - lire(X, d - 2)) / 4 * s.v, k = lire(P1.k, s.d + s.v * E.lag), a = angle(s.q + s.vq * E.lag);
    const f = -s.v * s.v * k * Math.cos(a) - GR * Math.sin(a); return borne((7 * (but - s.q - s.vq * av * 0.5) + 3.6 * (pas - s.vq) - f * 0.9 + E.am * pas) / E.A, -1, 1);
  }
  // Un pas de glisse. evt : où noter ce qui arrive (null pour le pilote soigneux).
  function glisser(s, dt, evt, net0) {
    const P1 = s.P, E = P1.E, k = lire(P1.k, s.d), a = angle(s.q), cmd = borne(s.cmd || 0, -1, 1); s.br += (cmd - s.br) * Math.min(1, dt / E.lag);
    // Aux premiers niveaux, le haut des grands murs retient un peu l'engin.
    const bordH = s.q > 0 ? lire(P1.ld, s.d) : lire(P1.lg, s.d), retient = s.aide && bordH > 3.6 ? -Math.sign(s.q) * s.aide * doux((Math.abs(s.q) - bordH + DEMI + 1.1) / 0.9) : 0;
    const force = retient - s.v * s.v * k * Math.cos(a) - GR * Math.sin(a) + E.A * s.br * borne(s.v / 10, 0.3, 1); s.vq += (force - E.am * s.vq - (Math.abs(s.q) < F0 ? s.vq * 0.4 : 0)) * dt; s.q += s.vq * dt; s.g = hyp(s.v * s.v * k * Math.sin(Math.abs(a)) + GR * Math.cos(a), 0) / GR;
    const or = Math.abs(s.q - lire(P1.or, s.d)), net = net0 === undefined ? doux((REG.tol * 1.5 - or) / (REG.tol * 0.9)) : net0; s.net = net; s.ecart = s.q - lire(P1.or, s.d);
    s.v += (accel(P1, s.d, s.v, net) - REG.braque * s.br * s.br - (net0 === undefined ? REG.givre * doux((or - 0.5) / 1.1) : 0)) * dt; s.mur = 0;
    // Les bords. En haut d'un grand mur, la force du virage emporte l'engin par-dessus : il se retourne. Ailleurs, il frotte.
    const ld = lire(P1.ld, s.d) - DEMI, lg = -lire(P1.lg, s.d) + DEMI;
    if (s.q > ld || s.q < lg) { const c = s.q > ld ? 1 : -1, bord = c > 0 ? ld : lg, vh = s.vq * c, grand = Math.abs(bord) > 3.6 && k * c < -0.012; s.mur = c; s.q = bord; if (evt) { if (grand && !(s.sauf > 0)) { s.haut = (s.haut || 0) + dt; if (vh > 2 || s.haut > 0.4) return "verse"; } if (vh > 0.25 || s.t - (s.tm || -9) > 0.5) evt(c, vh, grand); s.tm = s.t; } s.v -= Math.max(0, vh) * REG.choc; s.vq = vh > 0 ? -c * vh * 0.22 : s.vq; s.v -= REG.frotte * dt; } else s.haut = Math.max(0, (s.haut || 0) - dt);
    s.v = Math.max(3, s.v); s.d += s.v * dt; return "";
  }

  /* --- La partie --- */
  const FENETRE = { parfait: 0.05, bien: 0.11, moyen: 0.18, large: 0.27 };
  function descente(S, i) {
    const M = S.T.ms[i], P1 = piste(M), t = []; let u = 0.4; for (const b of P1.E.bt) { u += b[1]; t.push({ g: b[0], t: u, q: -1 }); }
    S.i = i; Object.assign(S, { P: P1, M, d: 0, v: 0, q: 0, vq: 0, br: 0, cmd: 0, bt: t, ib: 0, tp: 0, phase: "pret", mur: 0, haut: 0, sauf: 0, tm: -9, g: 1, net: 0, ecart: 0, iv: 0, vc: { n: 0, t: 0, f: 0 }, ir: 0, is: 0, ts: 0, tm0: 0, dans: null, tampon: M.tampon ? 0 : -1, equipe: M.eng === "quatre" ? 0 : -1, chute: 0, inter: 0 });
    const ns = M.se || 3; S.sect = Array.from({ length: ns }, (_, j) => ({ d: P1.L * (j + 1) / ns, r: 0 })); S.ref = refs(S.T, i); return S;
  }
  // Temps attendu à l'endroit d, pour atteindre l'objectif : celui du pilote soigneux, dilaté.
  const POUSSE = 5.2;
  const refs = (T, i) => { const P1 = piste(T.ms[i]), tot = T.ms.reduce((a, M) => a + piste(M).tn, 0), obj = T.but.t || (T.obj = T.obj || tot * mel(1.02, 1.09, T.marge)); return P1.tn / tot * obj; };
  function creer(n, graine) {
    const T = tour(n), S = { n, T, h: hasard((graine || 1) * 7919 + n * 31), t: 0, tot: 0, temps: [], evt: [], msg: "", msgT: -9, msgC: 0, fini: false, reussi: false, eu: { r: 0, s: 0, l: 0, c: 0, e: 0 }, frot: 0, chutes: 0, serie: 0, qp: [], onl: 0, onT: 0, bonus: 0, malus: 0, stats: { virages: 0, dores: 0, serie: 0, poussees: 0, pointe: 0, retournes: 0 } };
    S.obj = T.ms.reduce((a, M, i) => a + refs(T, i), 0); S.exc = T.ms.reduce((a, M) => a + piste(M).tn, 0) * 0.96; S.long = T.ms.reduce((a, M) => a + piste(M).L, 0);
    if (T.riv) S.riv = RIVAUX.map(r => ({ nom: r.nom, c: r.c, t: T.ms.map((M, i) => refs(T, i) * r.d * (1 + (S.h() - 0.5) * 0.008)) }));
    S.aide = Math.max(0, 17 - 1.35 * n); descente(S, 0); S.phase = "fiche"; return S;
  }
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c || 0; };
  const partir = s => { s.phase = "pret"; s.tp = 0; s.evt.push(["pret"]); };
  // Un appui. dec : temps écoulé depuis le dernier pas calculé (appareil lent).
  function appuyer(s, dec) {
    if (s.phase === "fiche") { if (s.tp > 0.6) partir(s); return; }
    if (s.phase === "pousse") {
      const b = s.bt[s.ib], e = b ? s.tp + (dec || 0) - b.t : 9; if (!b) return;
      if (Math.abs(e) > FENETRE.large) { s.v = Math.max(0.6, s.v - 0.9); s.rate = (s.rate || 0) + 1; b.gene = 1; s.tot += 0.1; s.tm0 += 0.1; s.evt.push(["faux"]); dire(s, "Hors rythme : + 0,1 s", -1); return; }
      const a = Math.abs(e); let q = a < FENETRE.parfait ? 1 : a < FENETRE.bien ? 0.8 : a < FENETRE.moyen ? 0.5 : 0; if (b.gene) q = Math.min(q, 0.3); temps(s, b, q, e); return;
    }
    if (s.phase === "glisse" && s.tampon === 0) { const e = Math.abs((s.P.L - s.d) / s.v - (dec || 0)); if (e < 1.2) { const q = e < 0.07 ? 1 : e < 0.16 ? 0.6 : e < 0.3 ? 0.25 : 0; s.tampon = 1 + q; const g = mel(-0.4, 0.8, q); s.tot -= g; dire(s, q > 0.9 ? "Tampon pile sur la ligne !" : q > 0 ? "Bon de relais tamponné" : "Tampon à côté", q > 0 ? 1 : -1); s.evt.push([q > 0 ? "tampon" : "faux"]); } }
  }
  function temps(s, b, q, e) {
    b.q = q; s.ib++; s.qp.push(q); s.evt.push([q > 0.9 ? "parfait" : q > 0.4 ? "bon" : "mou", b.g]); const mot = q > 0.9 ? "Parfait" : q > 0.7 ? "Bien" : e < 0 ? "Trop tôt" : "Trop tard";
    if (b.g === "s") { if (s.equipe >= 0) { if (q > 0.2) { s.equipe++; s.eu.e = s.equipe; s.v += 0.35 * q; dire(s, s.equipe + (s.equipe > 1 ? " équipiers à bord" : " équipier à bord"), 1); } else { s.v -= 0.5; dire(s, "Un équipier resté au départ !", -1); } } else { s.v *= mel(0.72, 1.07, q); dire(s, q > 0.9 ? "Embarquement parfait !" : q > 0.4 ? "À bord !" : "Embarquement raté de peu", q > 0.4 ? 1 : -1); } }
    else { s.v += q > 0.3 ? REG.appui * mel(0.55, 1.12, q) * (b.g === "b" ? 1.25 : 1) * (s.M.eng === "skel" ? 0.92 : 1) : 0.15; dire(s, mot, q > 0.7 ? 1 : q > 0.4 ? 0 : -1); }
    if (s.ib >= s.bt.length) { s.phase = "glisse"; s.tp = 0; if (s.equipe >= 0 && s.equipe < 4) s.leger = (4 - s.equipe) * 0.055; s.evt.push(["bord"]); if (s.qp.slice(-s.bt.length).every(x => x > 0.7)) { s.stats.poussees++; dire(s, "Poussée parfaite !", 1); s.evt.push(["elan"]); } }
  }
  function petit(s, dt) {
    s.t += dt; s.tp += dt;
    if (s.phase === "pret") { if (s.tp > 1.3) { s.phase = "pousse"; s.tp = 0; s.v = REG.creep; s.evt.push(["go"]); } return; }
    if (s.phase === "pousse") { s.tot += dt; s.tm0 += dt; s.v = Math.max(0.6, s.v + (0.18 - 0.02 * s.v) * dt); s.d += s.v * dt; const b = s.bt[s.ib]; if (b && s.tp > b.t + FENETRE.large) temps(s, b, 0, 1); return; }
    if (s.phase === "entre") { s.d += s.v * dt; s.v = Math.max(0, s.v - 7 * dt); s.q *= 1 - 2 * dt; if (s.tp > 2.6) { descente(s, s.i + 1); } return; }
    if (s.phase === "chute") {
      const d0 = s.d; s.tot += dt; s.tm0 += dt; s.v = Math.max(8.5, s.v - (s.v > 8.5 ? 11 : 0) * dt); s.d += s.v * dt; const but = borne(-lire(s.P.k, s.d) * s.v * s.v * 0.06, -1.4, 1.4); s.q += (but - s.q) * Math.min(1, 2.6 * dt); s.vq = 0; s.br = 0; s.chute -= dt; repere(s, d0); if (s.chute <= 0) { s.phase = "glisse"; s.sauf = 1.2; s.haut = 0; dire(s, "Remis d'aplomb", 0); s.evt.push(["debout"]); } fin(s); return;
    }
    if (s.phase !== "glisse") return;
    const P1 = s.P, d0 = s.d; s.tot += dt; s.tm0 += dt; s.sauf = Math.max(0, s.sauf - dt);
    const r = glisser(s, dt, (c, vh, grand) => { const w = s.vc; if (s.t - (s.tf || -9) > 0.45) { s.frot++; w.f++; if (s.serie) s.serie = 0; dire(s, grand ? "Tout en haut !" : "Ça frotte", -1); } s.tf = s.t; s.evt.push(["frotte", c, vh]); });
    // Bien trop lent : la descente s'arrête là, personne ne reste coincé en piste.
    if (s.tot > s.obj * 1.75) { s.phase = "fin"; s.fini = true; s.motif = "délai"; s.evt.push(["fin"]); return; }
    if (s.leger) s.v -= s.leger * P1.M.a * dt; if (r === "verse") return verser(s);
    s.onT += dt; if (s.net > 0.5) s.onl += dt; if (s.v * 3.6 > s.stats.pointe) s.stats.pointe = Math.floor(s.v * 3.6);
    // Les flaques.
    s.dans = null; for (const f of P1.fl) if (s.d > f.a && s.d < f.b && s.q * f.s > f.q0 && s.q * f.s < f.q1) { s.dans = f; s.v = Math.max(6, s.v - REG.eau * dt); if (!f.touche) { f.touche = 0; } if (s.fl !== f) { s.fl = f; s.eau = (s.eau || 0) + 1; dire(s, "Dans la flaque !", -1); s.evt.push(["eau"]); } }
    repere(s, d0); fin(s);
  }
  // Ce qu'on franchit : virages, radars, secteurs.
  function repere(s, d0) {
    const P1 = s.P, w = P1.vir[s.iv]; if (w && s.d > w.a) { s.vc.n++; if (s.phase === "glisse" && s.net > 0.5) s.vc.t++; }
    if (w && s.d > w.b + 6) {
      const c = s.vc, u = c.t / Math.max(1, c.n), propre = !c.f && !c.ch; s.iv++; s.vc = { n: 0, t: 0, f: 0 }; w.u = u;
      if (propre) { s.stats.virages++; s.serie++; s.eu.c = Math.max(s.eu.c, s.serie); s.stats.serie = Math.max(s.stats.serie, s.serie); } else s.serie = 0;
      if (propre && u > 0.5) { s.eu.l++; s.stats.dores++; dire(s, "Virage doré !", 1); s.evt.push(["dore"]); } else if (propre) { dire(s, s.serie > 2 ? s.serie + " virages propres" : "Virage propre", 0); s.evt.push(["propre"]); }
    }
    const r = P1.ra[s.ir]; if (r && s.d >= r.d) { s.ir++; const v = Math.floor(s.v * 3.6), ok = v >= r.v; s.flash = { t: s.t, ok, v }; if (ok) s.eu.r++; dire(s, v + " km/h" + (ok ? " : radar content !" : " : il en fallait " + r.v), ok ? 1 : -1); s.evt.push([ok ? "radar" : "rate"]); s.ok = (s.ok || []).concat(ok); }
    const c = s.sect[s.is]; if (c && s.d >= c.d) { const P0 = P1.tn, a = lire(P1.tnd, s.is ? s.sect[s.is - 1].d : 0) + (s.is ? 0 : 0), b = lire(P1.tnd, Math.min(P1.L, c.d)), tr = s.tm0 - s.ts, kk = s.ref / P0; let ref = (b - a) * kk; if (s.M.se) ref = (b - a) * (s.is ? 1.035 : 1.05) * mel(0.985, 1, borne(s.T.marge, 0, 1)); c.e = tr - ref; c.r = c.e <= 0 ? 1 : -1; if (s.M.se) { if (c.r > 0) s.eu.s++; dire(s, "Secteur " + (s.is + 1) + " : " + (c.e <= 0 ? "" : "+") + virg(c.e), c.r); s.evt.push([c.r > 0 ? "vert" : "rate"]); } else if (s.is < s.sect.length - 1) { const e = s.tm0 - lire(P1.tnd, c.d) * kk; s.ecartT = e; dire(s, "Intermédiaire : " + (e <= 0 ? "" : "+") + virg(e), e <= 0 ? 1 : -1); s.evt.push([e <= 0 ? "vert" : "inter"]); } s.is++; s.ts = s.tm0; }
  }
  function verser(s) { s.phase = "chute"; s.chute = 2.1; s.chutes++; s.stats.retournes++; s.vc.ch = 1; s.serie = 0; s.cote = Math.sign(s.q) || 1; dire(s, ["Lot retourné !", "Haut et bas inversés !", "À agiter avant l'emploi…"][(s.chutes - 1) % 3], -1); s.evt.push(["verse"]); }
  function fin(s) {
    if (s.d < s.P.L) return; if (s.tampon === 0) { s.tot += 0.6; dire(s, "Tampon oublié", -1); }
    s.temps.push(s.tot - s.temps.reduce((a, b) => a + b, 0)); s.evt.push(["arrivee"]);
    if (s.i < s.T.ms.length - 1) { s.phase = "entre"; s.tp = 0; return; }
    s.phase = "fin"; s.fini = true; s.arrivee = true; const b = s.T.but; if (s.riv) { const r = s.riv.map(x => x.t.reduce((a, c) => a + c, 0)); s.place = 1 + r.filter(x => x < s.tot).length; }
    const T = { t: () => s.tot <= b.t, r: () => s.eu.r >= b.r, e: () => s.eu.e >= b.e, s: () => s.eu.s >= b.s, l: () => s.eu.l >= b.l, c: () => s.eu.c >= b.c, p: () => s.place <= b.p }; s.reussi = Object.keys(b).every(k => T[k]()); s.evt.push(["fin"]);
  }
  function pas(s, dt) { s.reste = (s.reste || 0) + Math.min(dt, 0.25); while (s.reste >= PAS && !s.fini) { s.reste -= PAS; petit(s, PAS); } if (s.fini) s.reste = 0; }
  // Points : l'objectif tout juste atteint vaut la base ; le reste vient du temps gagné, de la ligne tenue, de la poussée et des virages sans frotter.
  const parts = s => { const nv = s.T.ms.reduce((a, M) => a + piste(M).vir.length, 0), avc = borne(s.qp.length ? s.qp.reduce((a, b) => a + b, 0) / s.qp.length : 0, 0, 1); return { temps: borne((s.obj - s.tot) / (s.obj - s.exc), 0, 1), ligne: borne((s.onT ? s.onl / s.onT : 0) * 1.25 - 0.2, 0, 1), pousse: avc, propre: borne(1 - (s.frot + 3 * s.chutes) / (nv * 0.9), 0, 1) }; };
  const score = s => { const c = 1 + s.n / 2, fait = (s.temps.length ? s.T.ms.slice(0, s.temps.length).reduce((a, M) => a + piste(M).L, 0) : 0) + (s.fini && !s.motif || s.phase === "entre" ? 0 : Math.min(s.d, s.P.L)), u = borne(fait / s.long, 0, 1), p = parts(s); const pt = s.fini && s.reussi ? 1000 + 2000 * Math.pow(0.42 * p.temps + 0.26 * p.ligne + 0.12 * p.pousse + 0.2 * p.propre, 2.6) : u * (560 + 260 * p.ligne + 60 * p.pousse + 110 * p.propre); s.pt = Math.max(s.pt || 0, Math.round(c * pt / 10) * 10); return Math.min(s.pt, 3000 * c); };

  /* ================= Le dessin ================= */
  // La piste est un vrai volume en mètres, dessiné par la carte graphique (WebGL) : glace, neige, charpentes, engins. Sans elle, un dessin plus simple prend le relais.
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "arcade/jeux/";
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, css = (c, a) => "rgba(" + c.map(x => Math.round(borne(x, 0, 1) * 255)).join(",") + "," + (a === undefined ? 1 : a) + ")";
  const unit = v => { const l = hyp(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, vec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mv = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)];
  // Les lieux. haut, hor : ciel au zénith et à l'horizon ; bru, dens : brume ; sol, cSol : place et couleur du soleil ; amb : ombre ; neige, bois, roche ; arb : sapins ; pub : public.
  const LIEUX = {
    matin: { haut: "#3F86D8", hor: "#CFE7FA", bru: "#CBE2F6", dens: 0.0042, sol: [0.55, 0.36, 0.75], cSol: [1.02, 0.9, 0.7], amb: [0.52, 0.62, 0.8], neige: "#F4F8FF", bois: "#B9763F", arb: 0.5, pub: 0.35, mont: [0.2, "#8FA9D6", "#F3F7FF"] },
    foret: { haut: "#5B8FBE", hor: "#F3E7C4", bru: "#DCE3CF", dens: 0.0058, sol: [-0.7, 0.3, 0.6], cSol: [1.08, 0.88, 0.54], amb: [0.46, 0.56, 0.62], neige: "#F1F5F4", bois: "#8A5A35", arb: 2, pub: 0.12, mont: [0.13, "#5E8A86", "#DDE9E4"] },
    gorge: { haut: "#4A4FA8", hor: "#C9B8E8", bru: "#A9A2D8", dens: 0.0066, sol: [0.35, 0.62, 0.35], cSol: [0.86, 0.78, 0.84], amb: [0.46, 0.46, 0.72], neige: "#E9EAFB", bois: "#7A5B7E", arb: 0.35, pub: 0.05, roche: "#6B5F92", mont: [0.24, "#6E68A8", "#DCD8F4"] },
    stade: { haut: "#2F78C8", hor: "#DDF0FA", bru: "#D3E6F2", dens: 0.0042, sol: [-0.5, 0.55, 0.5], cSol: [1.02, 0.95, 0.82], amb: [0.54, 0.62, 0.76], neige: "#F6F9FF", bois: "#C98A4A", arb: 0.25, pub: 1, trib: 1, mont: [0.15, "#90AED2", "#FFFFFF"] },
    nuit: { haut: "#050A2A", hor: "#1B2C66", bru: "#0E1840", dens: 0.0085, sol: [0.5, 0.5, 0.7], cSol: [0.1, 0.13, 0.24], amb: [0.1, 0.13, 0.27], neige: "#B9C8F0", bois: "#5E4A52", arb: 0.8, pub: 0.12, noir: 1, lampe: [0.92, 0.8, 0.62], phare: [1.25, 1.15, 0.92], mont: [0.16, "#131F4E", "#3A4F92"] },
    fonte: { haut: "#2C9AD0", hor: "#FFF3CF", bru: "#E6ECD8", dens: 0.0044, sol: [0.3, 0.8, 0.5], cSol: [1.06, 0.96, 0.7], amb: [0.52, 0.6, 0.66], neige: "#F3F3E4", bois: "#A9743C", arb: 0.7, pub: 0.3, herbe: "#7E9B4A", mont: [0.17, "#6FA08C", "#F2F4E6"] },
    givre: { haut: "#6AA9D8", hor: "#F3D8F0", bru: "#D9DDF6", dens: 0.0058, sol: [-0.35, 0.25, 0.85], cSol: [0.98, 0.78, 0.86], amb: [0.56, 0.66, 0.88], neige: "#EAF6FF", bois: "#8FB8DC", arb: 0.6, pub: 0.08, arche: 1, blanc: 1, mont: [0.22, "#A3B4E6", "#FFF6FF"] },
    neige: { haut: "#94A6BE", hor: "#D5DEE8", bru: "#CED9E4", dens: 0.0115, sol: [0.2, 0.8, 0.4], cSol: [0.34, 0.36, 0.4], amb: [0.72, 0.78, 0.88], neige: "#F2F5FA", bois: "#7C6250", arb: 1, pub: 0.15, flocons: 1, mont: [0.1, "#A9B8CC", "#D8E0EA"] },
    couchant: { haut: "#4A3A92", hor: "#FFB26B", bru: "#F0A584", dens: 0.0048, sol: [-0.28, 0.13, 0.95], cSol: [1.25, 0.66, 0.34], amb: [0.5, 0.42, 0.66], neige: "#F3E6F2", bois: "#8C4F3C", arb: 0.45, pub: 0.7, trib: 1, mont: [0.19, "#7A4E8E", "#FFB994"] },
    projos: { haut: "#0B0730", hor: "#43267E", bru: "#241653", dens: 0.007, sol: [0.4, 0.7, 0.5], cSol: [0.3, 0.26, 0.5], amb: [0.36, 0.31, 0.58], neige: "#D9D0F6", bois: "#6B4A86", arb: 0.2, pub: 1, trib: 1, noir: 1, lampe: [0.92, 0.9, 1.1], phare: [0.42, 0.4, 0.36], mont: [0.14, "#1D1250", "#5A3F9E"] },
  };
  const logo = typeof Image !== "undefined" ? new Image() : {}; if (typeof document !== "undefined") logo.src = ICI + "../../img/menu-pharmacogames.webp";

  /* --- Matières : une texture de bruits, une planche de panneaux, de public et de logos --- */
  function bruits() {
    const n = 256, D = new Uint8Array(n * n * 4), h = hasard(77), G0 = new Float32Array(4096); for (let i = 0; i < 4096; i++) G0[i] = h(); const k = (x, y) => G0[(x * 73 + y * 1021 + x * y * 7) & 4095];
    const b = (u, v, pu, pw) => { u *= pu; v *= pw; const x = Math.floor(u), y = Math.floor(v), a = doux(u - x), c = doux(v - y), x0 = x % pu, x1 = (x + 1) % pu, y0 = y % pw, y1 = (y + 1) % pw; return mel(mel(k(x0, y0), k(x1, y0), a), mel(k(x0, y1), k(x1, y1), a), c); };
    const cel = (u, v, p) => { u *= p; v *= p; const x = Math.floor(u), y = Math.floor(v); let d1 = 9, d2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = (x + i + p) % p, Z = (y + j + p) % p, a = x + i + k(X, Z) - u, c = y + j + k(X + 57, Z + 31) - v, d = a * a + c * c; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return Math.sqrt(d2) - Math.sqrt(d1); };
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const u = x / n, v = y / n; D[i] = 255 * (0.5 * b(u, v, 6, 6) + 0.28 * b(u, v, 13, 13) + 0.22 * b(u, v, 31, 31)); D[i + 1] = 255 * (0.5 * b(u, v, 64, 64) + 0.5 * h()); D[i + 2] = 255 * (0.6 * b(u, v, 48, 5) + 0.4 * b(u, v, 100, 9)); D[i + 3] = 255 * (1 - doux(cel(u + 0.02 * b(u, v, 20, 20), v, 9) * 14)); }
    return D;
  }
  const PANNEAUX = ["CHAÎNE DU FROID : NE PAS ROMPRE", "À CONSERVER AU FRAIS", "AGITER AVANT L'EMPLOI", "DOUBLE CONTRÔLE", "LOT LIBÉRÉ", "ENTRE +2 ET +8 °C", "GARANTI SANS AIGUILLE", "BONNES PRATIQUES DE GLISSE"], FONDP = [[N, Y], [O, C], [G, C], ["#6242D2", C], [C, N], ["#2F6FA8", C], [R, C], [Y, N]];
  function planche() {
    const c = toile(1024, 1024), g = c.getContext("2d"), police = p => "800 " + p + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    // Le logo, sur un disque crème ; à défaut d'image, une croix verte.
    g.fillStyle = C; g.beginPath(); g.arc(192, 128, 120, 0, 6.3); g.fill(); let vrai = false; try { if (logo.complete && logo.naturalWidth) { g.drawImage(logo, 74, 10, 236, 236); vrai = true; } } catch (e) { } if (!vrai) { g.fillStyle = G; g.fillRect(166, 58, 52, 140); g.fillRect(122, 102, 140, 52); }
    const bande = (t, y, h, f, e) => { g.fillStyle = f; g.fillRect(512, y, 512, h); g.fillStyle = e; g.fillRect(512, y + 3, 512, 3); g.fillRect(512, y + h - 6, 512, 3); let p = h * 0.62; g.font = police(p); const l = g.measureText(t).width; if (l > 480) p *= 480 / l; g.font = police(p); g.fillText(t, 768, y + h * 0.53); };
    PANNEAUX.forEach((t, i) => bande(t, i * 64, 64, FONDP[i][0], FONDP[i][1])); bande("DÉPART", 512, 96, G, C); bande("ARRIVÉE", 608, 96, O, C); bande("RADAR", 704, 64, R, C); bande("INTERMÉDIAIRE", 768, 64, "#6242D2", C);
    // Le public : bonnets, charlottes et écharpes, sur fond transparent.
    const h = hasard(9), CO = [O, Y, "#6242D2", G, P, "#2F6FA8", R, C]; for (let r = 0; r < 2; r++) for (let i = 0; i < 15; i++) { const x = 18 + i * 34 + r * 15 + h() * 5, y = 322 + r * 32 + h() * 8, c1 = CO[Math.floor(h() * 8)], c2 = CO[Math.floor(h() * 8)]; g.fillStyle = c1; g.beginPath(); g.roundRect(x - 15, y + 13, 30, 60, 10); g.fill(); g.fillStyle = ["#F2C9A0", "#C98E62", "#8A5A3C", "#FFDDBB"][Math.floor(h() * 4)]; g.beginPath(); g.arc(x, y, 12, 0, 6.3); g.fill(); g.fillStyle = c2; g.beginPath(); g.arc(x, y - 3, 13, 3.14, 6.29); g.fill(); g.beginPath(); g.arc(x, y - 17, 4.5, 0, 6.3); g.fill(); g.fillRect(x - 13, y + 9, 26, 6); g.fillStyle = N; g.fillRect(x - 6, y - 1, 3, 4); g.fillRect(x + 3, y - 1, 3, 4); if (h() < 0.35) { g.strokeStyle = c1; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 12, y + 22); g.lineTo(x - 20, y - 12); g.moveTo(x + 12, y + 22); g.lineTo(x + 20, y - 12); g.stroke(); } }
    g.clearRect(0, 384, 512, 40); return c;
  }
  const TX = { rien: [0.004, 0.004, 0.005, 0.005], logo: [72 / 1024, 8 / 1024, 312 / 1024, 248 / 1024], public: [2 / 1024, 288 / 1024, 510 / 1024, 383 / 1024], depart: [0.5, 512 / 1024, 1, 608 / 1024], arrivee: [0.5, 608 / 1024, 1, 704 / 1024], radar: [0.5, 704 / 1024, 1, 768 / 1024], inter: [0.5, 768 / 1024, 1, 832 / 1024] }; for (let i = 0; i < 8; i++) TX["p" + i] = [0.5, i / 16, 1, (i + 1) / 16];

  /* --- Les lots de triangles : place, direction, couleur, lueur, image --- */
  const PT = 12;
  class Lot {
    constructor(n) { this.a = new Float32Array((n || 600) * PT); this.n = 0; }
    p(x, y, z, a, b, c, col, e, u, v) { let i = this.n * PT; if (i + PT > this.a.length) { const A = new Float32Array(this.a.length * 2); A.set(this.a); this.a = A; } const A = this.a; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = a; A[i + 4] = b; A[i + 5] = c; A[i + 6] = col[0]; A[i + 7] = col[1]; A[i + 8] = col[2]; A[i + 9] = e || 0; A[i + 10] = u === undefined ? 0.0045 : u; A[i + 11] = v === undefined ? 0.0045 : v; this.n++; }
    // Quatre coins, dans l'ordre du tour ; t : morceau de la planche [u0, v0, u1, v1], premier coin en bas à gauche.
    quad(a, b, c, d, col, e, t, nn) { const n = nn || unit(vec([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]])), T = t || TX.rien, U = [[T[0], T[3]], [T[2], T[3]], [T[2], T[1]], [T[0], T[1]]], Q = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) this.p(Q[i][0], Q[i][1], Q[i][2], n[0], n[1], n[2], col, e, U[i][0], U[i][1]); }
  }
  // Un repère : origine p, axes r (droite), u (haut), f (avant). Un point local y devient un point du monde.
  const ORI = { p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, au = (o, x, y, z) => [o.p[0] + o.r[0] * x + o.u[0] * y + o.f[0] * z, o.p[1] + o.r[1] * x + o.u[1] * y + o.f[1] * z, o.p[2] + o.r[2] * x + o.u[2] * y + o.f[2] * z], sens = (o, x, y, z) => [o.r[0] * x + o.u[0] * y + o.f[0] * z, o.r[1] * x + o.u[1] * y + o.f[1] * z, o.r[2] * x + o.u[2] * y + o.f[2] * z];
  function boite(L, o, x0, x1, y0, y1, z0, z1, col, e) { const F = [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]]]; for (const f of F) L.quad(au(o, ...f[0]), au(o, ...f[1]), au(o, ...f[2]), au(o, ...f[3]), col, e, null, sens(o, ...f[4])); }
  // Un solide de révolution autour de l'axe avant : prof = [[avance, rayon], …], coul(avance, angle) ou couleur fixe.
  function tourne(L, o, cx, cy, prof, seg, coul, e, ex) { for (let i = 0; i < prof.length - 1; i++) { const [z0, r0] = prof[i], [z1, r1] = prof[i + 1], pn = (j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], dz = b[0] - a[0], dr = b[1] - a[1], l = hyp(dz, dr) || 1; return [dz / l, -dr / l]; }, n0 = pn(i), n1 = pn(i + 1); for (let s = 0; s < seg; s++) { const P4 = [], t0 = s / seg * 6.2832, t1 = (s + 1) / seg * 6.2832; for (const [t, z, r, n] of [[t0, z0, r0, n0], [t1, z0, r0, n0], [t1, z1, r1, n1], [t0, z1, r1, n1]]) { const c = Math.cos(t), q = Math.sin(t); P4.push([au(o, cx + c * r * (ex || 1), cy + q * r, z), sens(o, c * n[0], q * n[0], n[1])]); } const co = typeof coul === "function" ? coul((z0 + z1) / 2, (t0 + t1) / 2) : coul; for (const k of [0, 1, 2, 0, 2, 3]) L.p(...P4[k][0], ...P4[k][1], co, e); } } }
  const boule = (r, z, n) => { const T = []; for (let i = 0; i <= n; i++) { const a = -1.5708 + 3.1416 * i / n; T.push([z + Math.sin(a) * r, Math.max(0.001, Math.cos(a) * r)]); } return T; };
  // Un membre : un fuseau arrondi de a à b.
  function os(L, a, b, r0, r1, col, seg) { const f = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hyp(...f) || 0.001, F = [f[0] / l, f[1] / l, f[2] / l], r = unit(Math.abs(F[1]) > 0.95 ? vec([1, 0, 0], F) : vec([0, 1, 0], F)), u = vec(F, r); tourne(L, { p: a, r, u, f: F }, 0, 0, [[-r0, 0.001], [-r0 * 0.7, r0 * 0.7], [0, r0], [l, r1], [l + r1 * 0.7, r1 * 0.7], [l + r1, 0.001]], seg || 8, col); }
  function sphere(L, c, r, col, n, ey) { tourne(L, { p: c, r: [1, 0, 0], u: [0, ey || 1, 0], f: [0, 0, 1] }, 0, 0, boule(r, 0, n || 7), (n || 7) + 4, col); }

  /* --- Les engins, en mètres : x à droite, y au-dessus de la glace, z vers l'avant --- */
  const CO = { o: hex(O), c: hex(C), n: hex(N), y: hex(Y), g: hex(G), v: hex("#6242D2"), r: hex(R), gris: [0.62, 0.66, 0.76], verre: [0.74, 0.9, 0.98], ambre: [0.8, 0.42, 0.14], peau: [0.95, 0.78, 0.63], rose: hex(P) };
  function patins(L, lx, z0, z1, h) { for (const c of [-1, 1]) { boite(L, ORI, c * lx - 0.022, c * lx + 0.022, 0, 0.05, z0, z1, [0.86, 0.9, 0.96]); for (const z of [z0 + 0.25, z1 - 0.3]) boite(L, ORI, c * lx - 0.03, c * lx + 0.03, 0.04, h, z - 0.05, z + 0.05, CO.gris); } }
  // Le logo, posé sur une calotte de rayon r centrée en z, face à la caméra.
  function decal(L, cy, z, r, k, plat) { const n = 8, T = TX.logo, f = (i, j) => { const x = (i / n * 2 - 1) * k, y = (j / n * 2 - 1) * k, q = plat ? 0 : Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); return [[x * r, cy + y * r, z - (plat ? 0.012 : q * r * 1.012)], plat ? [0, 0, -1] : [x, y, -q], [mel(T[0], T[2], i / n), mel(T[3], T[1], j / n)]]; }; if (plat) { const g = (i, u) => f(n / 2 * (1 + u * Math.cos(i * 0.2618)), n / 2 * (1 + u * Math.sin(i * 0.2618))); for (let i = 0; i < 24; i++) for (const q of [g(i, 0), g(i, 1), g(i + 1, 1)]) L.p(...q[0], ...q[1], CO.c, 0, ...q[2]); return; } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = f(i + a, j + b); L.p(...q[0], ...q[1], CO.c, 0, ...q[2]); } }
  const COQUES = {
    bob: L => {
      const r = 0.43, cy = 0.5, P0 = [], a0 = 0.75; for (let i = 0; i <= 6; i++) { const a = -1.5708 + 1.5708 * i / 6; P0.push([-a0 + Math.sin(a) * r, Math.max(0.001, Math.cos(a) * r)]); } P0.push([-0.35, r], [0.06, r], [0.061, r * 1.035], [0.16, r * 1.035], [0.161, r], [0.55, r]); for (let i = 1; i <= 7; i++) { const a = 1.5708 * i / 7; P0.push([0.55 + Math.sin(a) * r * 1.5, Math.max(0.001, Math.cos(a) * r)]); }
      tourne(L, ORI, 0, cy, P0, 22, (z, t) => z > 0.1 ? CO.o : Math.sin(t) > 0.8 && z < 0.02 && z > -0.86 ? [0.2, 0.1, 0.4] : CO.c); patins(L, 0.3, -1.0, 0.95, 0.22); decal(L, cy, -a0, r, 0.74); boite(L, ORI, -0.6, 0.6, 0.62, 0.67, -0.94, -0.88, CO.n);
    },
    luge: L => { tourne(L, ORI, 0, 0.3, [[-0.72, 0.001], [-0.72, 0.29], [-0.68, 0.29], [-0.68, 0.25], [0.72, 0.25], [0.78, 0.2], [0.8, 0.09], [1.02, 0.07], [1.02, 0.001]], 18, (z, t) => z > 0.73 ? CO.o : z < -0.66 ? [0.55, 0.78, 0.92] : Math.sin(t) > 0.1 && Math.abs((z * 5) % 1) < 0.18 ? CO.n : z > -0.1 ? [0.98, 0.72, 0.36] : CO.verre); boite(L, ORI, -0.05, 0.05, 0.25, 0.35, -1.12, -0.7, CO.c); tourne(L, ORI, 0, 0.3, [[-1.16, 0.001], [-1.16, 0.28], [-1.1, 0.28], [-1.1, 0.001]], 18, CO.c); decal(L, 0.3, -1.16, 0.27, 0.98, 1); patins(L, 0.24, -0.75, 0.95, 0.16); },
    skel: L => { tourne(L, ORI, 0, 0.24, [[-0.72, 0.001], [-0.72, 0.22], [-0.66, 0.24], [0.42, 0.24], [0.56, 0.19], [0.62, 0.1], [0.72, 0.09], [0.78, 0.13], [1.02, 0.11], [1.1, 0.03], [1.11, 0.001]], 18, (z, t) => z > 0.6 && z < 0.72 ? CO.c : Math.sin(t) < -0.2 ? [0.62, 0.3, 0.1] : z < 0.05 ? CO.ambre : [0.94, 0.62, 0.26]); decal(L, 0.24, -0.72, 0.225, 0.98, 1); patins(L, 0.2, -0.7, 0.75, 0.12); boite(L, ORI, -0.36, 0.36, 0.42, 0.46, -0.6, -0.54, CO.gris); },
    quatre: L => { const T = [CO.o, CO.y, CO.g, [0.56, 0.44, 0.92]]; for (let i = 0; i < 4; i++) { const z = 0.75 - i * 0.62; boite(L, ORI, -0.41, 0.41, 0.2, 0.62, z - 0.29, z + 0.29, mv(T[i], CO.c, 0.15)); boite(L, ORI, -0.44, -0.34, 0.62, 0.74, z - 0.27, z + 0.27, T[i]); boite(L, ORI, 0.34, 0.44, 0.62, 0.74, z - 0.27, z + 0.27, T[i]); } boite(L, ORI, -0.4, 0.4, 0.5, 0.63, -1.38, 1.02, [0.24, 0.14, 0.44]); tourne(L, ORI, 0, 0.42, [[1.02, 0.3], [1.3, 0.24], [1.5, 0.1], [1.55, 0.001]], 16, CO.o, 0, 1.36); boite(L, ORI, -0.46, 0.46, 0.18, 0.92, -1.47, -1.39, CO.c); decal(L, 0.56, -1.47, 0.33, 0.98, 1); boite(L, ORI, -0.62, 0.62, 0.6, 0.65, -1.3, -1.22, CO.n); patins(L, 0.34, -1.3, 1.25, 0.22); },
  };

  /* --- La carte graphique : un seul contexte pour toute la salle, gardé d'un niveau à l'autre --- */
  const COMMUN = `precision highp float;
uniform vec3 oeil, sol, cSol, cAmb, cHaut, cHor, cBru; uniform float dens, tv; uniform sampler2D bru;
vec3 ciel(vec3 r){ float h=max(r.y,0.); vec3 c=mix(cHor,cHaut,pow(min(1.,h*1.45),.62)); float s=max(dot(r,sol),0.); return c+cSol*(pow(s,7.)*.2+pow(s,260.)*1.5); }
vec3 brume(vec3 c, vec3 p){ vec3 v=p-oeil; float z=length(v), f=1.-exp(-z*dens-z*z*dens*dens*.5); return mix(c, cBru+cSol*pow(max(dot(v/z,sol),0.),6.)*.16, f); }
#ifdef NUIT
uniform vec4 lp[4]; uniform vec3 cLp, phP, phD, cPh;
vec3 doucir(vec3 c){ return c/(1.+max(max(c.r,max(c.g,c.b))-.6,0.)*.95); }
vec3 lampes(vec3 p, vec3 n, vec3 r, float g){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 l=lp[i].xyz-p; float d=length(l); l/=d; float a=lp[i].w/(1.+d*d*.035); s+=cLp*a*(max(dot(n,l),0.)*1.3+.1+g*pow(max(dot(r,l),0.),46.)*1.6); }
 vec3 q=p-phP; float z=length(q); q/=z; float c=smoothstep(.72,.97,dot(q,phD))*smoothstep(.0,9.,z)/(1.+z*z*.0011); return s+cPh*c*(.35+.65*max(dot(n,-q),0.)+g*pow(max(dot(r,-q),0.),12.)*.5); }
#endif
`;
  const VGLACE = `attribute vec3 aP, aN; attribute vec4 aQ; attribute vec2 aE; uniform mat4 vp; varying vec3 P, Nn; varying vec4 Q; varying vec2 E; void main(){ P=aP; Nn=aN; Q=aQ; E=aE; gl_Position=vp*vec4(aP,1.); }`;
  // Q : place en travers, avance, place de la ligne dorée, distance au bord ; E : eau, ombre du toit.
  const FGLACE = COMMUN + `varying vec3 P, Nn; varying vec4 Q; varying vec2 E; uniform vec4 eng; uniform float orA, calme, blanc; uniform sampler2D pla;
void main(){
 float q=Q.x, d=Q.y; vec3 V=normalize(oeil-P); float z=length(oeil-P);
 vec4 b1=texture2D(bru, vec2(q*.11, d*.022)), b2=texture2D(bru, vec2(q*.42, d*.11)), b3=texture2D(bru, vec2(q*.6+.3, d*.012));
 float loin=abs(q-Q.z), givre=smoothstep(.45,1.5,loin+(b2.r-.5)*.9), bord=smoothstep(.5,.0,Q.w);
 givre=clamp(max(givre*(.72+blanc*.2), bord*.9),0.,1.);
 float ray=b3.b, fis=(1.-b2.a)*0.+smoothstep(.55,1.,b1.a);
 vec3 fond=mix(vec3(.10,.36,.58), vec3(.44,.74,.90), clamp(b1.r*1.5-.25,0.,1.)); fond=mix(fond, vec3(.80,.93,1.), ray*.34); fond+=vec3(.55,.62,.62)*fis*.35*(1.-givre);
 vec3 col=mix(fond, vec3(.93,.965,1.)*(.86+.2*b2.g), givre*.86);
 float t50=mod(d,50.); if(d>20.) col=mix(col, vec3(.16,.30,.78), smoothstep(.45,.3,abs(t50-25.))*.55*(1.-givre*.5));
 float eau=smoothstep(.25,.62,E.x+(b2.r-.5)*.5);
 vec3 n=normalize(Nn+ (vec3(b2.g,b3.b,b2.r)-.5)*mix(.10,.34,givre)*(1.-eau)*smoothstep(60.,6.,z)); if(eau>0.) n=normalize(n+vec3(sin(d*3.+tv*5.),0.,cos(q*7.-tv*4.))*.05*eau);
 vec3 R=reflect(-V,n); float f=.05+.95*pow(1.-max(dot(n,V),0.),4.); float gl=(1.-givre*.82);
 float omb=1.; if(E.y>.02){ float s=abs(fract(d/6.+q*.05)-.5)*2.; omb=1.-E.y*(.34+.3*smoothstep(.62,.74,s)*(1.-calme)); }
 vec2 e=vec2((q-eng.x)/eng.z,(d-eng.y)/eng.w); float sh=1.-.62*exp(-dot(e,e)*1.1);
 vec3 lum=cAmb*(.8+.35*n.y)+cSol*max(dot(n,sol),0.)*omb*.72;
 col=mix(col, vec3(.03,.20,.42)+.05*sin(d*5.+q*3.-tv*6.), eau*.95); float liser=smoothstep(.05,.35,eau)*smoothstep(.98,.6,eau); col=mix(col, vec3(1.), liser*.9);
 vec3 c=col*lum*sh; float mir=clamp(f*(gl*.85+eau*.6)+eau*.1,0.,.85); mir=mix(mir,min(mir,.3),eau); vec3 rf=ciel(normalize(vec3(R.x,abs(R.y),R.z)))*mix(1.,sh,.7); c=mix(c, rf*mix(.55,1.,omb), mir);
 c+=cSol*pow(max(dot(R,sol),0.),90.)*gl*omb*.5; c+=cSol*step(.985,b2.g*b1.g*1.35)*givre*.3*smoothstep(30.,4.,z);
#ifdef NUIT
 c+=col*lampes(P,n,R,gl*.8+eau)*sh;
#endif
 float la=smoothstep(.16,.10,loin)*orA*smoothstep(95.,45.,z); float ch=.42+.58*smoothstep(.35,.5,fract(d*.32-tv*.0+loin*1.4))*smoothstep(1.,.86,fract(d*.32+loin*1.4)); c=mix(c, vec3(1.,.80,.30)*1.12, la*ch*.86); c+=vec3(1.,.66,.16)*smoothstep(.55,.0,loin)*orA*.10;
 if(Q.w<.13){ vec3 bo=mix(vec3(.95,.97,1.), vec3(.93,.42,.18), step(.5,fract(d/6.))); c=mix(c, bo*(cAmb+cSol*.45*max(n.y,0.25)), smoothstep(.14,.10,Q.w));
#ifdef NUIT
 c+=bo*lampes(P,vec3(0.,1.,0.),R,0.)*.5*smoothstep(.14,.10,Q.w);
#endif
 }
#ifdef NUIT
 c=doucir(c);
#endif
 gl_FragColor=vec4(brume(c,P),1.); }`;
  const VOBJ = `attribute vec3 aP, aN; attribute vec4 aC; attribute vec2 aU; uniform mat4 vp, mo; varying vec3 P, Nn; varying vec4 K; varying vec2 U; void main(){ vec4 p=mo*vec4(aP,1.); P=p.xyz; Nn=mat3(mo[0].xyz,mo[1].xyz,mo[2].xyz)*aN; K=aC; U=aU; gl_Position=vp*p; }`;
  // K.a : lueur propre ; au-dessous de zéro, la matière est de la neige.
  const FOBJ = COMMUN + `varying vec3 P, Nn; varying vec4 K; varying vec2 U; uniform sampler2D pla; uniform float lustre, opa;
void main(){
 vec3 col=K.rgb, n=normalize(Nn), V=normalize(oeil-P); float z=length(oeil-P); if(lustre>0. && dot(n,V)<0.) n=-n;
 if(K.a<-.5){ vec4 b=texture2D(bru,P.xz*.017), c=texture2D(bru,P.zx*.14); float r=b.r; col*=.8+.24*r+.10*(c.g-.5); n=normalize(n+vec3(b.r-.5,0.,b.g*.4-.2+c.r*.3-.15)*.55); col+=cSol*step(.955,c.g)*.22*smoothstep(40.,5.,z); }
 else { vec4 t=texture2D(pla,U); if(K.a>9.){ if(t.a<.5) discard; col=t.rgb/t.a; } else col=col*(1.-t.a)+t.rgb; }
 float e=clamp(K.a,0.,1.)*step(K.a,9.); vec3 lum=cAmb*(.86+.24*n.y)+cSol*max(dot(n,sol),0.)*.72; vec3 c=col*lum, R=reflect(-V,n);
#ifdef NUIT
 c+=col*lampes(P,n,R,lustre);
#endif
 if(lustre>0.){ float f=.05+.75*pow(1.-max(dot(n,V),0.),3.); c=mix(c, ciel(normalize(vec3(R.x,abs(R.y)+.02,R.z))), f*lustre*.75); c+=cSol*pow(max(dot(R,sol),0.),60.)*lustre*.9; c+=vec3(1.)*pow(max(dot(n,normalize(vec3(-.35,.8,.1)+V*.4)),0.),70.)*lustre*.45; }
 if(lustre>0.) c+=col*(cAmb+cSol*.3)*.34*max(dot(n,V),0.);
#ifdef NUIT
 c=doucir(c);
#endif
 c=mix(c, col*1.25, e); gl_FragColor=vec4(brume(c,P),1.)*opa; }`;
  const VCIEL = `attribute vec2 aP; varying vec2 X; void main(){ X=aP; gl_Position=vec4(aP,.9999,1.); }`;
  const FCIEL = COMMUN + `varying vec2 X; uniform vec3 cr, cu, cf; uniform vec3 mt0, mt1; uniform float mh, noir, nua;
void main(){ vec3 r=normalize(cf+cr*X.x+cu*X.y); float az=atan(r.x,r.z)/6.28318, h=r.y; vec3 c=ciel(r);
 float n=texture2D(bru,vec2(az*3.,h*1.7+tv*.0015)).r*.6+texture2D(bru,vec2(az*6.+.2,h*4.)).r*.4; c=mix(c, cHor+cSol*.22, smoothstep(.5,.78,n)*nua*smoothstep(.0,.12,h)*smoothstep(1.,.3,h));
 if(noir>.5){ vec2 g=vec2(az*140.,h*46.); vec2 i=floor(g); float s=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5); vec2 q=fract(g)-.5; c+=vec3(.9,.95,1.)*step(.93,s)*smoothstep(.16,.02,length(q+vec2(s-.5,.2)*.5))*smoothstep(.05,.3,h)*.8; float w=texture2D(bru,vec2(az*2.+tv*.002,.3)).r; c+=vec3(.10,.55,.42)*smoothstep(.16,.0,abs(h-.38-w*.28))*w*.55*texture2D(bru,vec2(az*30.,.1)).r; }
 for(int k=0;k<2;k++){ float o=float(k), a=az*(k==0?2.:3.)+o*.37; float y=mh*(k==0?1.:.55)*(.25+1.25*pow(texture2D(bru,vec2(a,.13+o*.4)).r,1.4)+.28*(texture2D(bru,vec2(a*4.,.31)).r-.5));
  if(h<y){ float s=texture2D(bru,vec2(a*5.-h*1.3,h*2.6+o*.5)).r, s2=texture2D(bru,vec2(a*11.+h*3.,h*5.)).r; float lu=smoothstep(.42,.6,s*.7+s2*.3); vec3 m=mix(mt0,mt1,lu*smoothstep(-.02,y,h)*(k==0?1.:.75)); m=m*(.72+.5*lu*cSol); c=mix(mix(m,cBru,k==0?.45:.22), cBru, smoothstep(y,-.03,h)*.75); } }
 gl_FragColor=vec4(c,1.); }`;
  let GLX = null, sansGL = false;
  function graphique() {
    if (GLX && !GLX.perdu) return GLX; if (sansGL || typeof document === "undefined" || /[?&]relief=non/.test(location.search)) return null;
    try {
      const cv = toile(64, 64), gl = cv.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" }); if (!gl) { sansGL = true; return null; }
      const prog = (v, f, d) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, d + f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } ["aP", "aN", "aQ", "aE", "aC", "aU"].forEach((a, i) => { if (v.includes(a)) gl.bindAttribLocation(p, i, a); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace("[0]", "")] = gl.getUniformLocation(p, k); } return { p, u }; };
      const G1 = { cv, gl, P: {}, perdu: false }; G1.prog = nuit => G1.P[nuit] || (G1.P[nuit] = (d => ({ glace: prog(VGLACE, FGLACE, d), obj: prog(VOBJ, FOBJ, d), ciel: prog(VCIEL, FCIEL, d) }))(nuit ? "#define NUIT\n" : ""));
      const tex = (n, f, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); f(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mip ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mip ? gl.REPEAT : gl.CLAMP_TO_EDGE); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
      const D = bruits(); tex(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, D), true);
      G1.peindre = () => { G1.vrai = logo.complete && logo.naturalWidth > 0; if (G1.pl) gl.deleteTexture(G1.pl); G1.pl = tex(1, () => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, planche()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }); }; G1.peindre();
      G1.plein = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G1.plein); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); G1.vif = gl.createBuffer();
      cv.addEventListener("webglcontextlost", e => { e.preventDefault(); G1.perdu = true; GLX = null; }); return GLX = G1;
    } catch (e) { if (typeof console !== "undefined") console.warn("bobsleigh, dessin simple :", String(e).slice(0, 300)); sansGL = true; return null; }
  }

  /* --- La piste en volume : glace, bords, neige alentour, puis tout le décor, par tronçons de 40 m --- */
  const TR = 40, NQ = 22;
  // Repère de la piste à l'avance d : centre, droite, avant.
  const axe = (P1, d) => { const c = lire(P1.cap, d), p = (lire(P1.y, d + 2) - lire(P1.y, d - 2)) / 4, s = Math.sin(c), q = Math.cos(c), f = unit([s, p, q]), r = [q, 0, -s]; return { p: [lire(P1.x, d), lire(P1.y, d), lire(P1.z, d)], r, u: vec(f, r), f }; };
  // Un point au-dessus de la glace, à la place q, h mètres le long de la perpendiculaire.
  const surGlace = (o, q, h) => { const a = angle(q); return au(o, versX(q) - Math.sin(a) * h, versH(q) + Math.cos(a) * h, 0); };
  function construire(P1, L0) {
    if (P1.vol && P1.vol.L0 === L0) return P1.vol; const m = P1.m, h = hasard(P1.L * 7 + 3), nb = Math.floor((m - 4) / TR), NE = hex(L0.neige), glace = [], vis = [], sol = [], lampes = [], roche = L0.roche && hex(L0.roche), herbe = L0.herbe && hex(L0.herbe);
    const eau = (d, q) => { let w = 0; for (const f of P1.fl) { const u = q * f.s; w = Math.max(w, doux((d - f.a + 0.8) / 1.6) * doux((f.b + 0.8 - d) / 1.6) * doux((u - f.q0 + 0.25) / 0.5) * doux((f.q1 + 0.25 - u) / 0.5)); } return w; };
    const toit = d => { const c = Math.abs(lire(P1.k, d)); return L0.arche ? 0 : doux((c - 0.013) / 0.007); };
    // Jusqu'où va la neige de chaque côté : elle s'arrête à mi-chemin d'un autre morceau de piste.
    const EC = [0.3, 1.8, 5.5, 13, 25, 46], pts = []; for (let i = 0; i < m; i += 5) pts.push([P1.x[i], P1.z[i], i]);
    const ondule = (x, z) => 0.9 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.5 * Math.sin(x * 0.23 + z * 0.19);
    const cote = (d, c) => { const o = axe(P1, d), q = c > 0 ? lire(P1.ld, d) : lire(P1.lg, d), x0 = versX(q), h0 = versH(q), L = []; let der = null; for (let j = 0; j < 6; j++) { const e = EC[j], x = c * (x0 + 0.24 + e), X = o.p[0] + o.r[0] * x, Z = o.p[2] + o.r[2] * x; if (j > 1 && !der) for (const t of pts) if (Math.abs(t[2] - d) > 18 && hyp(t[0] - X, t[1] - Z) < (e + x0) * 1.02) { der = L[j - 1]; break; } if (der) { L.push([der[0], der[1] - 14, der[2], 1]); continue; } let y = j === 0 ? h0 - 0.02 : j === 1 ? h0 * 0.72 + 0.1 : 0.42 + ondule(X, Z) * Math.min(1, e / 12); if (j > 1 && roche) y += c * Math.sin(d * 0.011 + 1) > -0.6 ? [0, 0, 1.4, 11, 26, 34][j] * (0.8 + 0.3 * Math.sin(d * 0.07 + c) + 0.2 * Math.sin(d * 0.19)) : -[0, 0, 0.3, 2, 6, 12][j]; else if (j > 2) y += (L0.arb > 1.5 ? 2.4 : 1.6) * (j - 2) * (0.5 + 0.5 * Math.sin(d * 0.013 + c * 2)); L.push([X, o.p[1] + o.r[1] * x + y, Z, 0]); } return L; };
    for (let i = 0; i < nb; i++) {
      const d0 = i * TR, n1 = TR + 1, A = new Float32Array(n1 * (NQ + 1) * 12); let k = 0;
      for (let s = 0; s < n1; s++) { const d = Math.min(m - 2, d0 + s), o = axe(P1, d), g = -lire(P1.lg, d), r = lire(P1.ld, d), or = lire(P1.or, d), tt = toit(d); for (let j = 0; j <= NQ; j++) { const q = mel(g, r, j / NQ), a = angle(q), p = au(o, versX(q), versH(q), 0), n = sens(o, -Math.sin(a), Math.cos(a), 0); A.set([p[0], p[1], p[2], n[0], n[1], n[2], q, d, or, Math.min(q - g, r - q), eau(d, q), tt], k); k += 12; } }
      glace.push(A); const L = new Lot(4000);
      // La neige.
      for (const c of [-1, 1]) { const GR0 = []; for (let s = 0; s <= 10; s++) GR0.push(cote(Math.min(m - 3, d0 + s * 4), c)); const nn = (s, j) => { const a = GR0[Math.min(10, s + 1)][j], b = GR0[Math.max(0, s - 1)][j], e = GR0[s][Math.min(5, j + 1)], f = GR0[s][Math.max(0, j - 1)]; const v = unit(vec([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [e[0] - f[0], e[1] - f[1], e[2] - f[2]])); return v[1] < 0 ? [-v[0], -v[1], -v[2]] : v; };
        for (let s = 0; s < 10; s++) for (let j = 0; j < 5; j++) { if (GR0[s][j + 1][3] && GR0[s][j][3] && GR0[s + 1][j][3]) continue; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = GR0[s + a][j + b], n = nn(s + a, j + b); let co = NE; if (roche && j + b > 2) co = mv(roche, NE, borne((n[1] - 0.35) * 1.6 + 0.25 * Math.sin((d0 + (s + a) * 4) * 0.5), 0, 1)); if (herbe && j + b > 1) co = mv(NE, herbe, borne(0.5 + 0.9 * Math.sin(p[0] * 0.16) * Math.cos(p[2] * 0.13), 0, 0.95)); L.p(p[0], p[1], p[2], n[0], n[1], n[2], co, -1); } } }
      sol.push(L.n); decorer(P1, L0, L, d0, h, cote, toit, lampes); vis.push(L);
    }
    return P1.vol = { L0, glace, vis, sol, lampes, nb };
  }
  // Ce qui borde la piste sur un tronçon.
  function decorer(P1, L0, L, d0, h, cote, toit, lampes) {
    const BO = hex(L0.bois), BO2 = mv(BO, [0.1, 0.05, 0.25], 0.45), NE = hex(L0.neige), D = P1.L, dans = d => d >= d0 && d < d0 + TR, poser = (d, c, j, u) => { const A = cote(d, c), a = A[j], b = A[j + 1]; return a[3] || b[3] ? null : [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)]; }, bord = (d, c) => { const o = axe(P1, d), q = c > 0 ? lire(P1.ld, d) : lire(P1.lg, d); return { o, x: versX(q) * c, h: versH(q) }; };
    // Les charpentes des virages : poteaux au dehors, toit de bois qui couvre le mur, neige dessus, stalactites au bord.
    for (let d = d0; d < d0 + TR; d += 3) {
      const t = toit(d), t2 = toit(d + 3); if (t > 0.45 && t2 > 0.45) { const c = -Math.sign(lire(P1.k, d)), a = bord(d, c), b = bord(d + 3, c), pt = (q, dx, y) => au(q.o, q.x + c * dx, y, 0), Y0 = 4.4, Y1 = 5; const poteau = Math.round(d / 3) % 2 === 0; if (poteau) { os(L, pt(a, 0.55, a.h * 0.2), pt(a, 0.62, Y0), 0.13, 0.11, BO, 5); os(L, pt(a, 0.6, 3.1), pt(a, -0.9, Y0 + 0.28), 0.08, 0.07, BO2, 5); os(L, pt(a, 0.7, Y0), pt(a, -2.3, Y1), 0.09, 0.08, BO2, 5); }
        L.quad(pt(a, 0.75, Y0), pt(b, 0.75, Y0), pt(b, -2.4, Y1), pt(a, -2.4, Y1), mv(BO, BO2, Math.round(d / 3) % 2 ? 0.25 : 0.55)); L.quad(pt(a, 0.8, Y0 + 0.28), pt(b, 0.8, Y0 + 0.28), pt(b, -2.45, Y1 + 0.34), pt(a, -2.45, Y1 + 0.34), NE, -1, null, [0, 1, 0]); L.quad(pt(a, -2.45, Y1 - 0.05), pt(b, -2.45, Y1 - 0.05), pt(b, -2.47, Y1 + 0.36), pt(a, -2.47, Y1 + 0.36), NE); for (let i = 0; i < 2; i++) { const q = pt(a, -2.44, Y1), l = 0.15 + h() * 0.4, e = i * 1.4 + h(); const f = a.o.f; os(L, [q[0] + f[0] * e, q[1] - l, q[2] + f[2] * e], [q[0] + f[0] * e, q[1], q[2] + f[2] * e], 0.004, 0.05, [0.78, 0.92, 1], 4); } }
    }
    // Les arches de glace du lieu givré.
    if (L0.arche) for (let d = Math.ceil(d0 / 24) * 24; d < d0 + TR; d += 24) if (d > 40 && d < D - 20) { const o = axe(P1, d), R1 = 5.4; let q = null; for (let i = 0; i <= 10; i++) { const a = -0.25 + 3.64 * i / 10, p = au(o, -Math.cos(a) * R1, 0.6 + Math.sin(a) * 5.2, 0); if (q) os(L, q, p, 0.3, 0.3, i % 2 ? [0.7, 0.88, 1] : [0.86, 0.8, 1], 6); q = p; } }
    // Sapins.
    const nArb = Math.round(L0.arb * 26); for (let i = 0; i < nArb; i++) { const d = d0 + h() * TR, c = h() < 0.5 ? -1 : 1, j = h() < 0.45 ? 2 : h() < 0.6 ? 3 : 4, p = poser(d, c, j, h()); if (!p || d < 14 && j < 3) continue; const t = (2.6 + h() * 3.4) * (j > 2 ? 1.25 : 1), V1 = L0.blanc ? [0.7, 0.84, 0.94] : mv([0.1, 0.32, 0.3], [0.2, 0.42, 0.3], h()), o = { p, r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0] }; tourne(L, o, 0, 0, [[0, 0.12 * t / 4], [t * 0.2, 0.1 * t / 4]], 5, BO2); for (let e = 0; e < 3; e++) { const y = t * (0.14 + e * 0.27), r = t * (0.27 - e * 0.07); tourne(L, o, 0, 0, [[y, r], [y + t * 0.18, r * 0.5]], 7, V1); tourne(L, o, 0, 0, [[y + t * 0.18, r * 0.5], [y + t * 0.36, 0.01]], 7, mv(V1, NE, L0.herbe ? 0.25 : 0.72)); } }
    // Panneaux et public, sur les bords bas.
    for (let d = d0 + 4; d < d0 + TR; d += 8) for (const c of [-1, 1]) { if (d < 12 || d > D + 60 || h() < 0.42) continue; const a = bord(d, c), b = bord(d + 6, c); if (a.h > 0.8 || b.h > 0.8 || Math.abs(d - D) < 9) continue; const T = TX["p" + Math.floor(h() * 8)], P0 = (q, dx, y) => au(q.o, q.x + c * dx, y, 0), l = [P0(a, 0.5, a.h + 0.16), P0(b, 0.5, b.h + 0.16), P0(b, 0.55, b.h + 0.92), P0(a, 0.55, a.h + 0.92)]; const Q = c < 0 ? l : [l[1], l[0], l[3], l[2]], n = sens(a.o, -c, 0, 0); L.quad(Q[0], Q[1], Q[2], Q[3], CO.c, 0, c > 0 ? T : T, n); for (const q of [a, b]) os(L, P0(q, 0.6, q.h - 0.2), P0(q, 0.6, q.h + 0.9), 0.05, 0.05, BO2, 4); if (h() < L0.pub * 1.2) { const u = TX.public, e = (k, y) => [P0(a, k, a.h + y), P0(b, k, b.h + y)], f0 = e(1.2, 0.5), f1 = e(1.2, 2.05); const R0 = c > 0 ? [f0[0], f0[1], f1[1], f1[0]] : [f0[1], f0[0], f1[0], f1[1]]; L.quad(R0[0], R0[1], R0[2], R0[3], CO.c, 10, u, n); } }
    // Tribunes : gradins, public, toit de toile.
    if (L0.trib) for (const c of [-1, 1]) { const d = d0 + 8; if (d < 16 || d > D + 40 || h() < 0.4) continue; const a = bord(d, c), b = bord(d + 22, c), A = cote(d + 11, c); if (a.h > 1.1 || b.h > 1.1 || A[3][3]) continue; const P0 = (q, dx, y) => au(q.o, q.x + c * dx, y, 0), n = sens(a.o, -c, 0.2, 0); for (let r = 0; r < 4; r++) { const x = 2.6 + r * 1.15, y = 0.5 + r * 0.95, Q = (x0, y0, x1, y1, col, e, t) => { const l = [P0(a, x0, y0), P0(b, x0, y0), P0(b, x1, y1), P0(a, x1, y1)]; if (c < 0) L.quad(l[1], l[0], l[3], l[2], col, e, t, n); else L.quad(l[0], l[1], l[2], l[3], col, e, t, n); }; Q(x, y - 0.95, x, y, r % 2 ? CO.v : [0.24, 0.13, 0.5]); Q(x, y, x + 1.15, y, [0.5, 0.42, 0.7]); for (let s = 0; s < 3; s++) { const g = (u, X, Yy) => { const p0 = P0(a, X, Yy), p1 = P0(b, X, Yy); return mv(p0, p1, u); }, u0 = s / 3, u1 = (s + 0.98) / 3, T = TX.public, l = [g(u0, x + 0.4, y), g(u1, x + 0.4, y), g(u1, x + 0.4, y + 1.5), g(u0, x + 0.4, y + 1.5)], tt = h() < 0.5 ? T : [T[2], T[1], T[0], T[3]]; L.quad(l[0], l[1], l[2], l[3], CO.c, 10, tt, n); } } const Q = (x0, y0, x1, y1, col) => L.quad(P0(a, x0, y0), P0(b, x0, y0), P0(b, x1, y1), P0(a, x1, y1), col); Q(7.6, 5.6, 2.2, 6.7, CO.o); Q(7.6, 5.75, 2.2, 6.85, NE); for (const q of [a, b]) os(L, P0(q, 7.4, 0), P0(q, 7.4, 5.6), 0.12, 0.1, BO2, 5), os(L, P0(q, 7.4, 5.6), P0(q, 2.3, 6.65), 0.1, 0.07, BO2, 5); }
    // Lampadaires, la nuit.
    if (L0.lampe) for (let d = Math.ceil(d0 / 27) * 27; d < d0 + TR; d += 27) { if (d < 8) continue; const c = Math.round(d / 27) % 2 ? 1 : -1, kk = lire(P1.k, d), cc = Math.abs(kk) > 0.01 ? Math.sign(kk) : c, a = bord(d, cc), P0 = (dx, y) => au(a.o, a.x + cc * dx, y, 0), t = P0(-0.5, 5.3); os(L, P0(0.9, 0), P0(0.9, 5.3), 0.09, 0.06, [0.3, 0.26, 0.42], 5); os(L, P0(0.9, 5.3), t, 0.06, 0.05, [0.3, 0.26, 0.42], 5); sphere(L, [t[0], t[1] - 0.1, t[2]], 0.24, L0.lampe.map(x => Math.min(1, x + 0.25)), 5); for (let i = L.n - 5 * 9 * 6; i < L.n; i++) L.a[i * PT + 9] = 1; lampes.push([t[0], t[1] - 0.3, t[2], d]); }
    // Départ, intermédiaires, arrivée : des portiques.
    const portique = (d, t, col, ht) => { const o = axe(P1, d), l = 3.1; for (const c of [-1, 1]) boite(L, o, c * l - 0.2, c * l + 0.2, 0, ht + 0.9, -0.2, 0.2, col); const A = au(o, -l, ht, -0.22), B0 = au(o, l, ht, -0.22), D1 = au(o, l, ht + 1.1, -0.22), E = au(o, -l, ht + 1.1, -0.22); L.quad(A, B0, D1, E, CO.c, 0.35, t, sens(o, 0, 0, -1)); boite(L, o, -l - 0.3, l + 0.3, ht + 1.1, ht + 1.3, -0.35, 0.35, NE, -1); };
    if (dans(9)) { portique(9, TX.depart, CO.g, 3.1); const o = axe(P1, 0); for (const c of [-1, 1]) { boite(L, o, c * 5.6 - 1.6, c * 5.6 + 1.6, 0, 3, -4, 5, BO); boite(L, o, c * 5.6 - 2, c * 5.6 + 2, 3, 3.35, -4.5, 5.5, NE, -1); boite(L, o, c * 4 - 0.03, c * 4 + 0.03, 1, 2.1, -1, 1.2, [1, 0.86, 0.5], 0.7); } }
    if (dans(Math.round(D))) portique(D, TX.arrivee, CO.o, 3.2);
    for (const r of P1.ra) if (dans(r.d)) { const c = 1, a = bord(r.d, c), o = a.o; boite(L, o, a.x + 0.7, a.x + 0.86, 0, 2.7, -0.08, 0.08, CO.gris); boite(L, o, a.x - 0.35, a.x + 1.9, 2.6, 3.6, -0.12, 0.12, CO.n); const q = (x, y) => au(o, a.x + x, y, -0.14); L.quad(q(-0.3, 3.12), q(1.85, 3.12), q(1.85, 3.56), q(-0.3, 3.56), CO.c, 0.4, TX.radar, sens(o, 0, 0, -1)); }
    for (let j = 1; j < (P1.M.se || 3); j++) { const d = Math.round(D * j / (P1.M.se || 3)); if (dans(d) && Math.abs(lire(P1.k, d)) < 0.004 && lire(P1.ld, d) + lire(P1.lg, d) < 4) portique(d, TX.inter, CO.v, 3.3); }
  }

  const VERT = "#5CF0A0", OR = "#FFD66B", F2 = "800 1px 'Bricolage Grotesque','Trebuchet MS',sans-serif";
  /* --- Les équipiers --- */
  const COMBI = [["#6242D2", Y], [O, C], [G, P], ["#C9478F", C]].map(x => x.map(hex));
  function tete(L, x, y, z, i, dir) { const [c1, c2] = COMBI[i % 4]; sphere(L, [x, y, z], 0.155, c2, 7); tourne(L, { p: [x, y + 0.03, z], r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0] }, 0, 0, [[0, 0.158], [0.03, 0.175], [0.06, 0.15]], 12, c1); if (dir) sphere(L, [x, y - 0.005, z + dir * 0.075], 0.108, CO.n, 6); sphere(L, [x, y + 0.17, z], 0.045, CO.c, 5); }
  // Un coureur : hanche en (x, y, z), ph la foulée, pen l'inclinaison, mains au point visé.
  function coureur(L, x, z, ph, pen, main, i, vif) {
    const [c1, c2] = COMBI[i % 4], hy = 0.86 + 0.04 * Math.abs(Math.sin(ph)), ep = [x, hy + 0.5 * Math.cos(pen), z + 0.5 * Math.sin(pen)]; os(L, [x, hy, z], ep, 0.13, 0.17, c1, 8); tete(L, x, ep[1] + 0.25, ep[2] + 0.09, i, 1);
    for (const c of [-1, 1]) { const a = Math.sin(ph + (c > 0 ? 3.1416 : 0)) * 0.95 * vif + 0.15 * vif, fl = (0.35 + 0.95 * Math.max(0, Math.cos(ph + (c > 0 ? 3.1416 : 0)))) * vif, g = [x + c * 0.1, hy - 0.42 * Math.cos(a), z + 0.42 * Math.sin(a)], p = [g[0], Math.max(0.05, g[1] - 0.42 * Math.cos(a - fl)), g[2] + 0.42 * Math.sin(a - fl)]; os(L, [x + c * 0.09, hy, z], g, 0.1, 0.075, c1, 7); os(L, g, p, 0.072, 0.055, c2, 7); os(L, p, [p[0], p[1] - 0.01, p[2] + 0.15], 0.055, 0.045, CO.n, 6); const e = [ep[0] + c * 0.2, ep[1] - 0.02, ep[2]], m = main(c), k = [(e[0] + m[0]) / 2 + c * 0.1, (e[1] + m[1]) / 2 - 0.08, (e[2] + m[2]) / 2]; os(L, e, k, 0.065, 0.055, c1, 6); os(L, k, m, 0.055, 0.05, c2, 6); }
  }
  function assis(L, x, y, z, i, pl1) { const [c1, c2] = COMBI[i % 4]; os(L, [x * 0.3, y, z], [x, y + 0.36, z - 0.02], 0.17, 0.18, c1, 9); tete(L, x * 1.25, y + 0.6, z + 0.03, i, 1); for (const c of [-1, 1]) { const e = [x + c * 0.2, y + 0.32, z]; if (pl1) { os(L, e, [e[0] + c * 0.16, e[1] + 0.3, z - 0.02], 0.06, 0.05, c1, 6); sphere(L, [e[0] + c * 0.17, e[1] + 0.38, z], 0.06, c2, 5); } else os(L, e, [x + c * 0.2, y + 0.04, z + 0.2], 0.065, 0.055, c2, 6); } }
  function couche(L, br, i) { const [c1, c2] = COMBI[i % 4], x = br * 0.07; os(L, [x, 0.68, -0.5], [0, 0.62, 0.12], 0.17, 0.14, c1, 9); tete(L, x * 1.5, 0.78, -0.78, i, 0); for (const c of [-1, 1]) { os(L, [c * 0.09, 0.62, 0.15], [c * 0.13, 0.66, 0.6], 0.1, 0.08, c1, 7); os(L, [c * 0.13, 0.66, 0.6], [c * 0.07 - br * 0.05, 0.58, 1.08], 0.075, 0.055, c2, 7); os(L, [c * 0.07 - br * 0.05, 0.58, 1.1], [c * 0.08 - br * 0.05, 0.75, 1.17], 0.055, 0.045, CO.n, 6); os(L, [x + c * 0.2, 0.67, -0.46], [c * 0.3, 0.5, -0.02], 0.06, 0.05, c2, 6); } }
  function ventre(L, br, i, bat) { const [c1, c2] = COMBI[i % 4], x = br * 0.06; os(L, [0, 0.56, -0.1], [x, 0.6, 0.42], 0.14, 0.18, c1, 9); tete(L, x * 1.4, 0.66, 0.72, i, 1); for (const c of [-1, 1]) { const y = 0.6 + 0.05 * Math.sin(bat + c); os(L, [c * 0.08, 0.55, -0.12], [c * 0.12, 0.52, -0.58], 0.1, 0.08, c1, 7); os(L, [c * 0.12, 0.52, -0.58], [c * 0.1 - br * 0.12, y, -1.05], 0.075, 0.055, c2, 7); os(L, [c * 0.1 - br * 0.12, y, -1.07], [c * 0.1 - br * 0.12, y + 0.06, -1.22], 0.055, 0.04, CO.n, 6); os(L, [x + c * 0.2, 0.58, 0.4], [c * 0.3, 0.42, -0.1], 0.06, 0.05, c2, 6); } }

  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H); cv.style.touchAction = "none"; cv.style.outline = "none";
    const n = opt.niveau || 0, s = creer(n, opt.graine || 1 + Math.floor(Math.random() * 1e6)), T = s.T, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    cv.setAttribute("aria-label", "Bobsleigh : " + T.titre + ". " + T.objectif + ". Au départ, touchez, cliquez ou appuyez sur Espace à chaque fois qu'un repère passe dans l'anneau. En piste, glissez le doigt, bougez la souris ou utilisez les flèches gauche et droite pour braquer, et suivez la ligne dorée.");
    if (typeof opt.espion === "function") opt.espion(s);
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, secoue = 0, flou = 0, onde = null, quand = performance.now(), im = -1, P1, L0, E, fov = 58, camQ = 0, camD = 0, camA = 0, vis = 0, roulis = 0, embarque = [], laisses = [], foulee = 0, saut = 0, lien = 0, affV = 0, voile = 0;
    const grains = [], hg = hasard(5), flocons = Array.from({ length: 120 }, () => [hg(), hg(), 0.4 + hg() * 0.6]);
    const X = { vp: new Float32Array(16), e: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], fx: 1, fy: 1 };
    // Une descente : piste, lieu, volumes envoyés à la carte graphique.
    let TB = null; const jeter = () => { if (TB && !TB.G.perdu) for (const b of TB.t) TB.G.gl.deleteBuffer(b); TB = null; };
    function installer() { im = s.i; P1 = s.P; E = P1.E; L0 = LIEUX[s.M.lieu]; camQ = 0; camD = 0; camA = 0; roulis = 0; embarque = []; laisses = []; saut = 0; jeter(); }
    function volumes(G1) {
      if (TB && TB.G === G1 && TB.P1 === P1) return TB; jeter(); const gl = G1.gl, V1 = construire(P1, L0), t = [], tamp = A => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); t.push(b); return b; };
      const I = new Uint16Array(TR * NQ * 6); let k = 0; for (let i = 0; i < TR; i++) for (let j = 0; j < NQ; j++) { const a = i * (NQ + 1) + j; I.set([a, a + 1, a + NQ + 2, a, a + NQ + 2, a + NQ + 1], k); k += 6; } const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); t.push(ib);
      const LC = new Lot(3000); COQUES[s.M.eng](LC); return TB = { G: G1, P1, t, ib, nI: I.length, glace: V1.glace.map(tamp), vis: V1.vis.map(L => [tamp(L.a.subarray(0, L.n * PT)), L.n]), coque: [tamp(LC.a.subarray(0, LC.n * PT)), LC.n], lampes: V1.lampes, nb: V1.nb };
    }

    /* --- Où est l'engin, où est l'œil --- */
    const RECUL = { bob: 4.5, luge: 3.9, skel: 3.2, quatre: 5.2 }, HAUTEUR = { bob: 1.75, luge: 1.45, skel: 1.02, quatre: 1.95 };
    function repereE(dq, yaw) { const o = axe(P1, s.d), a = angle(s.q), p = surGlace(o, s.q, 0), c = Math.cos(a), q = Math.sin(a), r = [o.r[0] * c + o.u[0] * q, o.r[1] * c + o.u[1] * q, o.r[2] * c + o.u[2] * q], u = [o.u[0] * c - o.r[0] * q, o.u[1] * c - o.r[1] * q, o.u[2] * c - o.r[2] * q], cy = Math.cos(yaw), sy = Math.sin(yaw); return { p, r: [r[0] * cy - o.f[0] * sy, r[1] * cy - o.f[1] * sy, r[2] * cy - o.f[2] * sy], u, f: [o.f[0] * cy + r[0] * sy, o.f[1] * cy + r[1] * sy, o.f[2] * cy + r[2] * sy] }; }
    function camera(dt) {
      const eng = s.M.eng, pousse = s.phase === "fiche" || s.phase === "pret" || s.phase === "pousse"; vis += ((pousse ? 1 : 0) - vis) * Math.min(1, 2.2 * dt); const rec = RECUL[eng] + 1.7 * vis, hh = HAUTEUR[eng] + 0.75 * vis;
      camQ += (s.q * (calme ? 0.94 : 0.88) - camQ) * Math.min(1, 6.5 * dt); const dc = s.d - rec, oc = axe(P1, Math.max(0, dc)), av = 7.5 + s.v * 0.1, ov = axe(P1, s.d + av); if (dc < 0) for (let i = 0; i < 3; i++) oc.p[i] += oc.f[i] * dc;
      const a = angle(camQ), e = surGlace(oc, camQ, hh), cible = au(ov, versX(lire(P1.or, s.d + av) * 0.42 + s.q * (calme ? 0.78 : 0.4)), 0.75 + Math.abs(versH(s.q)) * 0.42, 0);
      // Dans un virage, l'image penche avec l'engin ; en mouvement réduit, à peine.
      const vise = -a * (calme ? 0.1 : 0.62); camA += (vise - camA) * Math.min(1, 7 * dt); roulis = camA; const f = unit([cible[0] - e[0], cible[1] - e[1], cible[2] - e[2]]); let r = unit(vec([0, 1, 0], f)), u = vec(f, r); const c = Math.cos(-camA), q = Math.sin(-camA); const r2 = [r[0] * c + u[0] * q, r[1] * c + u[1] * q, r[2] * c + u[2] * q]; u = [u[0] * c - r[0] * q, u[1] * c - r[1] * q, u[2] * c - r[2] * q]; r = r2;
      if (secoue > 0) { secoue -= dt; const z = calme ? 0 : secoue * 0.12; e[0] += Math.sin(tv * 51) * z * r[0]; e[1] += Math.cos(tv * 43) * z; e[2] += Math.sin(tv * 51) * z * r[2]; }
      const vf = calme ? 58 : 55 + borne((s.v - 12) / 24, 0, 1) * 11; fov += (vf - fov) * Math.min(1, 2.5 * dt); X.e = e; X.r = r; X.u = u; X.f = f; X.fx = 1 / Math.tan(fov * Math.PI / 360); X.fy = X.fx * W / H;
      const A = 1.0006, B0 = -0.5002; const M = X.vp; for (let i = 0; i < 3; i++) { M[i * 4] = X.fx * r[i]; M[i * 4 + 1] = X.fy * u[i]; M[i * 4 + 2] = A * f[i]; M[i * 4 + 3] = f[i]; } M[12] = -X.fx * pv(r, e); M[13] = -X.fy * pv(u, e); M[14] = -A * pv(f, e) + B0; M[15] = -pv(f, e);
    }
    // Un point du monde à l'écran : [x, y, échelle, profondeur], ou rien s'il est derrière.
    const ecran = p => { const v = [p[0] - X.e[0], p[1] - X.e[1], p[2] - X.e[2]], z = pv(v, X.f); if (z < 0.3) return null; return [180 + 180 * X.fx * pv(v, X.r) / z, H / 2 - H / 2 * X.fy * pv(v, X.u) / z, 180 * X.fx / z, z]; };

    /* --- L'engin et son équipage, refaits à chaque image --- */
    const LE = new Lot(9000), LP = new Lot(9000), LM = new Lot(3000); let ME = ORI, MP = ORI;
    function equipage(dt) {
      LE.n = LP.n = LM.n = 0; const eng = s.M.eng, br = calme ? s.br * 0.5 : s.br, enCourse = s.phase === "pousse" || s.phase === "pret" || s.phase === "fiche", v1 = Math.min(1, s.v / 5); foulee += dt * (2 + s.v * 1.1) * (s.phase === "pousse" ? 1 : 0); const yaw = borne(Math.atan2(s.vq, Math.max(6, s.v)) + br * 0.1, -0.5, 0.5); MP = repereE(0, s.phase === "chute" ? 0 : yaw); let balance = 0;
      for (const x of embarque) x.t += dt;
      if (s.phase === "chute") {
        // Retournée, la coque glisse sur le dos en tournant ; l'équipage suit, assis sur la glace, bras en l'air.
        const u = 1 - s.chute / 2.1, rl = Math.PI * doux(u * 5) + Math.PI * doux((u - 0.82) / 0.18), sp = calme ? 0 : s.cote * 6.283 * doux(u * 1.05), haut = 0.95 * doux(u * 5) * (1 - doux((u - 0.82) / 0.18)) + 0.5 * Math.sin(Math.PI * borne(u * 4, 0, 1)), c = Math.cos(rl), q = Math.sin(rl), b = MP, cs = Math.cos(sp), sn = Math.sin(sp), f = sens(b, sn, 0, cs), r0 = sens(b, cs, 0, -sn), r = [r0[0] * c + b.u[0] * q, r0[1] * c + b.u[1] * q, r0[2] * c + b.u[2] * q], u2 = [b.u[0] * c - r0[0] * q, b.u[1] * c - r0[1] * q, b.u[2] * c - r0[2] * q];
        ME = { p: au(b, 0, haut, 0.6), r, u: u2, f }; const nb = eng === "bob" ? 2 : eng === "quatre" ? s.equipe : 1, ret = doux((u - 0.8) / 0.2); for (let i = 0; i < nb; i++) { const z = mel(-0.9 - i * 0.75, -0.1 - i * 0.45, ret), x = (i % 2 ? 0.45 : -0.45) * (1 - ret) + Math.sin(tv * 7 + i) * 0.05; assis(LP, x, mel(0.14, 0.6, ret), z, i, 1); if (ret < 0.5) for (const k of [-1, 1]) os(LP, [x + k * 0.1, 0.14, z], [x + k * 0.16, 0.16 + 0.08 * Math.sin(tv * 16 + k + i), z + 0.6], 0.09, 0.06, COMBI[i][0], 6); } return;
      }
      ME = MP; const t0 = s.bt, prets = s.ib;
      if (eng === "bob" || eng === "quatre") {
        const nb = eng === "bob" ? 2 : 4; for (let i = 0; i < nb; i++) {
          const z1 = eng === "bob" ? -0.08 - i * 0.48 : 0.75 - i * 0.62, y1 = 0.6, place = eng === "bob" ? [i ? 0.3 : -0.3, -1.5] : [[-0.8, 0.35], [0.8, 0.35], [-0.3, -2], [0.32, -2]][i]; let e = embarque.find(x => x.i === i); if (!e && !enCourse && !laisses.some(x => x.i === i)) e = { i, t: 9 };
          if (e) { const u = borne(e.t / 0.42, 0, 1), k = doux(u), x = mel(place[0], 0, k), z = mel(place[1], z1, k), y = mel(0.45, y1, k) + 0.7 * Math.sin(Math.PI * k); assis(LE, x + br * 0.13, y, z, i, u < 0.8); }
          else if (enCourse) { const bras = c => eng === "quatre" && i < 2 ? [place[0] - Math.sign(place[0]) * 0.32, 0.72, place[1] + 0.35 + c * 0.1] : [c * 0.22 + place[0] * 0.85, 0.68, eng === "bob" ? -0.92 : -1.28]; coureur(LE, place[0], place[1] - 0.05, foulee + i * 0.6, 0.35 + 0.45 * v1, bras, i, 0.25 + 0.75 * v1); }
        }
      } else if (eng === "luge") {
        const e = embarque[0]; if (enCourse && !e) { const b = t0[prets], ph = b && b.g === "b" ? borne((s.tp - (prets ? t0[prets - 1].t : 0)) / (b.t - (prets ? t0[prets - 1].t : 0)), 0, 1.2) : 1; if (b && b.g === "b" && s.phase === "pousse") balance = -0.55 * Math.sin(Math.PI * ph); const [c1, c2] = COMBI[0], pen = -0.1 - balance * 0.9; os(LE, [0, 0.62, -0.2], [0, 1.02, -0.2 + pen * 0.5], 0.15, 0.18, c1, 9); tete(LE, 0, 1.27, -0.18 + pen * 0.7, 0, 1); const ra = b && b.g === "r" ? Math.sin(Math.PI * 2 * borne((s.tp - (prets ? t0[prets - 1].t : 0)) / (b.t - (prets ? t0[prets - 1].t : 0)), 0, 1)) : 0; for (const c of [-1, 1]) { os(LE, [c * 0.1, 0.58, -0.15], [c * 0.15, 0.7, 0.35], 0.1, 0.08, c1, 7); os(LE, [c * 0.15, 0.7, 0.35], [c * 0.08, 0.55, 0.85], 0.075, 0.055, c2, 7); const m = b && b.g === "b" ? [c * 0.8, 0.75, 0.35 - balance] : [c * 0.5, 0.16 + 0.35 * Math.max(0, ra), 0.1 - 0.35 * ra]; os(LE, [c * 0.2, 1, -0.2 + pen * 0.45], m, 0.06, 0.05, c2, 6); sphere(LE, m, 0.065, CO.n, 5); } }
        else couche(LE, br, 0); if (balance) ME = { p: au(MP, 0, 0, balance), r: MP.r, u: MP.u, f: MP.f };
        if (s.d < 6) for (const c of [-1, 1]) { const o = axe(P1, 0); os(LM, au(o, c * 0.85, 0.1, 0.4), au(o, c * 0.85, 0.85, 0.4), 0.05, 0.05, CO.o, 6); os(LM, au(o, c * 0.85, 0.8, 0.2), au(o, c * 0.85, 0.8, 0.65), 0.05, 0.05, CO.y, 6); }
      } else { const e = embarque[0]; if (enCourse && !e) coureur(LE, -0.5, -0.35, foulee, 0.75 + 0.35 * v1, c => c > 0 ? [-0.1, 0.5, 0.15] : [-0.62, 0.55 + 0.15 * Math.sin(foulee), 0.2 + 0.25 * Math.cos(foulee)], 0, 0.25 + 0.75 * v1); else { ventre(LE, br, 0, tv * 9); } }
      // Un équipier resté sur la glace fait signe.
      for (const x of laisses) if (s.d - x.d < 60) { const o = axe(P1, x.d), L2 = new Lot(1500); coureur(L2, x.x, 0, 0, 0.05, c => c > 0 ? [x.x + 0.45, 1.75 + 0.12 * Math.sin(tv * 8), 0.1] : [x.x - 0.3, 0.9, 0.05], x.i, 0.05); for (let i = 0; i < L2.n; i++) { const a = L2.a, j = i * PT, p = au(o, a[j], a[j + 1], a[j + 2]), nn = sens(o, a[j + 3], a[j + 4], a[j + 5]); LM.p(p[0], p[1], p[2], nn[0], nn[1], nn[2], [a[j + 6], a[j + 7], a[j + 8]], 0); } }
    }
    const matrice = (o, mir) => { const k = mir ? -1 : 1; return new Float32Array([o.r[0], o.r[1], o.r[2], 0, o.u[0] * k, o.u[1] * k, o.u[2] * k, 0, o.f[0], o.f[1], o.f[2], 0, o.p[0], o.p[1], o.p[2], 1]); }, IDENT = matrice(ORI);

    /* --- L'image en volume --- */
    const QS = [2, 1.6, 1.3, 1.05, 0.85, 0.65, 0.48]; let iq = opt.finesse !== undefined ? opt.finesse : (window.devicePixelRatio || 1) > 1.4 ? 1 : 2, moy = 16, tq = opt.finesse !== undefined ? 1e9 : 0;
    const lig = (c, L) => ({ haut: hex(L.haut), hor: hex(L.hor), bru: hex(L.bru), sol: unit(L.sol) }); let CL = null, clL = null;
    function volume(dt) {
      const G1 = graphique(); if (!G1) return false; const gl = G1.gl, t = volumes(G1); if (!G1.vrai && logo.complete && logo.naturalWidth) G1.peindre(); if (clL !== L0) { clL = L0; CL = lig(0, L0); }
      const w = Math.round(W * QS[iq]), h = Math.round(H * QS[iq]); if (G1.cv.width !== w || G1.cv.height !== h) { G1.cv.width = w; G1.cv.height = h; } gl.viewport(0, 0, w, h); gl.clearColor(...CL.bru, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const Q = G1.prog(!!L0.noir), nuit = !!L0.noir, lampes = nuit ? t.lampes.filter(l => l[3] > s.d - 16 && l[3] < s.d + 100).slice(0, 4).map(l => [l[0], l[1], l[2], 2.6 * doux((l[3] - s.d + 16) / 12) * doux((s.d + 100 - l[3]) / 22)]) : []; while (nuit && lampes.length < 4) lampes.push([0, -999, 0, 0]);
      const phP = au(MP, 0, 0.9, 1.2), phD = unit([MP.f[0] - MP.u[0] * 0.09, MP.f[1] - MP.u[1] * 0.09, MP.f[2] - MP.u[2] * 0.09]);
      const pose = p => { gl.useProgram(p.p); const u = p.u, v3 = (k, v) => { if (u[k]) gl.uniform3f(u[k], v[0], v[1], v[2]); }; v3("oeil", X.e); v3("sol", CL.sol); v3("cSol", L0.cSol); v3("cAmb", L0.amb); v3("cHaut", CL.haut); v3("cHor", CL.hor); v3("cBru", CL.bru); gl.uniform1f(u.dens, L0.dens); if (u.tv) gl.uniform1f(u.tv, calme ? 0 : tv); gl.uniform1i(u.bru, 0); if (u.pla) gl.uniform1i(u.pla, 1); if (u.vp) gl.uniformMatrix4fv(u.vp, false, X.vp); if (nuit && u.lp) { gl.uniform4fv(u.lp, new Float32Array(lampes.flat())); v3("cLp", L0.lampe); v3("phP", phP); v3("phD", phD); v3("cPh", L0.phare); } return u; };
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
      // Le ciel et les montagnes.
      let u = pose(Q.ciel); gl.depthMask(false); gl.uniform3f(u.cr, ...X.r.map(x => x / X.fx)); gl.uniform3f(u.cu, ...X.u.map(x => x / X.fy)); gl.uniform3f(u.cf, ...X.f); gl.uniform1f(u.mh, L0.mont[0]); gl.uniform3f(u.mt0, ...hex(L0.mont[1])); gl.uniform3f(u.mt1, ...hex(L0.mont[2])); gl.uniform1f(u.noir, L0.noir ? 1 : 0); gl.uniform1f(u.nua, L0.noir ? 0.15 : L0.flocons ? 1 : 0.8); gl.bindBuffer(gl.ARRAY_BUFFER, G1.plein); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      const i0 = Math.max(0, Math.floor((s.d - 14) / TR)), i1 = Math.min(t.nb - 1, Math.floor((s.d + (iq > 4 ? 130 : 210)) / TR));
      // Le décor et la neige.
      const lot = (b, nn, m, lustre, opa) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 3, 3], [4, 4, 6], [5, 2, 10]].forEach(([l, c, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, PT * 4, d * 4); }); gl.uniformMatrix4fv(Q.obj.u.mo, false, m); gl.uniform1f(Q.obj.u.lustre, lustre); gl.uniform1f(Q.obj.u.opa, opa); gl.drawArrays(gl.TRIANGLES, 0, nn); }, vif = L => { gl.bindBuffer(gl.ARRAY_BUFFER, G1.vif); gl.bufferData(gl.ARRAY_BUFFER, L.a.subarray(0, L.n * PT), gl.DYNAMIC_DRAW); return G1.vif; };
      u = pose(Q.obj); for (let i = i0; i <= i1; i++) lot(t.vis[i][0], t.vis[i][1], IDENT, 0, 1); if (LM.n) lot(vif(LM), LM.n, IDENT, 0, 1);
      // La glace.
      gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(5); u = pose(Q.glace); gl.uniform4f(u.eng, s.q, s.d + (s.phase === "chute" ? 0.4 : 0), 0.55, s.M.eng === "quatre" ? 1.9 : 1.35); gl.uniform1f(u.orA, ligneVue()); gl.uniform1f(u.calme, calme ? 1 : 0); gl.uniform1f(u.blanc, L0.blanc ? 1 : 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, t.ib); for (let i = i0; i <= i1; i++) { gl.bindBuffer(gl.ARRAY_BUFFER, t.glace[i]); [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 2, 10]].forEach(([l, c, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 48, d * 4); }); gl.drawElements(gl.TRIANGLES, t.nI, gl.UNSIGNED_SHORT, 0); }
      // Le reflet de l'engin dans la glace, puis l'engin.
      gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); u = pose(Q.obj); if (s.phase !== "chute" && iq < 6) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.opa, 0.2); lot(t.coque[0], t.coque[1], matrice(ME, 1), 0.2, 0.26); lot(vif(LE), LE.n, matrice(ME, 1), 0.2, 0.2); gl.disable(gl.BLEND); }
      gl.clear(gl.DEPTH_BUFFER_BIT); lot(t.coque[0], t.coque[1], matrice(ME), 0.85, 1); if (LE.n) lot(vif(LE), LE.n, matrice(ME), 0.35, 1); if (LP.n) lot(vif(LP), LP.n, matrice(MP), 0.35, 1);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(G1.cv, 0, 0, W, H);
      // Appareil lent : seule la finesse de l'image baisse, jamais l'allure du jeu.
      moy += (Math.min(dt, 0.12) * 1000 - moy) * 0.07; s.rendu = [QS[iq], moy]; if (tv - tq > 0.9) { if (moy > 25 && iq < QS.length - 1) { iq += moy > 45 && iq < 5 ? 2 : 1; tq = tv; moy = 18; } else if (moy < 17.6 && iq > 1 && tv - tq > 5) { iq--; tq = tv; } } return true;
    }
    const ligneVue = () => n < 2 ? 1 : n < 4 ? 0.75 : n === 4 ? 0.5 : n < 10 ? 0.55 : 0.42;

    /* --- L'image simple, sans carte graphique : la même géométrie, peinte du plus loin au plus près --- */
    function simple() {
      const L1 = L0, hz = ecran(au(axe(P1, s.d + 200), 0, 6, 0)), yh = borne(hz ? hz[1] : 260, 120, 420), g = ctx.createLinearGradient(0, 0, 0, yh); g.addColorStop(0, L1.haut); g.addColorStop(1, L1.hor); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = L1.bru; ctx.fillRect(0, yh, W, H - yh); const LU0 = L1.noir ? 0.42 : 1, NE = hex(L1.neige), BR = hex(L1.bru), nb = 8, tr = [], pas1 = 4;
      const ligne1 = d => { const o = axe(P1, d), a = -lire(P1.lg, d), b = lire(P1.ld, d), Q = []; for (let j = 0; j <= nb; j++) { const q = mel(a, b, j / nb); Q.push([ecran(au(o, versX(q), versH(q), 0)), q]); } const e = c => { const q = c > 0 ? b : a; return ecran(au(o, versX(q) + c * 26, 0.8, 0)); }; return { d, Q, G0: e(-1), D0: e(1), or: ecran(au(o, versX(lire(P1.or, d)), versH(lire(P1.or, d)) + 0.02, 0)) }; };
      const dep = Math.max(0, s.d - 2.5); for (let i = 34; i >= 0; i--) tr.push(ligne1(dep + i * pas1)); const poly = (L, c) => { if (L.some(p => !p)) return; ctx.fillStyle = c; ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
      for (let i = 0; i < tr.length - 1; i++) { const a = tr[i], b = tr[i + 1], f = borne((a.d - s.d) / 150, 0, 1), ne = mv(NE.map(x => x * LU0), BR, f), v = Math.round(a.d / pas1) % 2 ? 0.97 : 1; poly([a.G0, a.Q[0][0], b.Q[0][0], b.G0], css(ne.map(x => x * v))); poly([a.D0, a.Q[nb][0], b.Q[nb][0], b.D0], css(ne.map(x => x * v))); for (let j = 0; j < nb; j++) { const q = (a.Q[j][1] + a.Q[j + 1][1]) / 2, pe = angle(q), l = borne(0.82 + 0.25 * Math.sin(-pe) * Math.sign(L1.sol[0]) + 0.1 * Math.cos(pe), 0.5, 1.1) * LU0, li = Math.abs(q - lire(P1.or, a.d)), c0 = mv([0.42, 0.72, 0.9], [0.9, 0.95, 1], doux(li / 1.4)); let c = c0.map(x => x * l * v); for (const w of P1.fl) if (a.d > w.a && a.d < w.b + 2 && q * w.s > w.q0 && q * w.s < w.q1) c = [0.2, 0.42, 0.55]; poly([a.Q[j][0], a.Q[j + 1][0], b.Q[j + 1][0], b.Q[j][0]], css(mv(c, BR, f))); } ctx.lineWidth = 2; ctx.strokeStyle = O; for (const j of [0, nb]) if (a.Q[j][0] && b.Q[j][0]) { ctx.beginPath(); ctx.moveTo(a.Q[j][0][0], a.Q[j][0][1]); ctx.lineTo(b.Q[j][0][0], b.Q[j][0][1]); ctx.stroke(); } if (a.or && b.or) { ctx.strokeStyle = "rgba(255,206,84," + 0.9 * ligneVue() + ")"; ctx.lineWidth = Math.max(1.5, b.or[2] * 0.12); ctx.beginPath(); ctx.moveTo(a.or[0], a.or[1]); ctx.lineTo(b.or[0], b.or[1]); ctx.stroke(); } if (i % 4 === 0) for (const c of [-1, 1]) { const o = axe(P1, a.d), p = ecran(au(o, c * 9, 0.4, 0)); if (p) { const t = 4.5 * p[2]; ctx.fillStyle = css(mv([0.14, 0.36, 0.34].map(x => x * LU0), BR, f)); ctx.beginPath(); ctx.moveTo(p[0] - t * 0.3, p[1]); ctx.lineTo(p[0], p[1] - t); ctx.lineTo(p[0] + t * 0.3, p[1]); ctx.fill(); } } }
      const LC = simple.c && simple.e === s.M.eng ? simple.c : (simple.c = new Lot(3000), simple.e = s.M.eng, COQUES[s.M.eng](simple.c), simple.c), T1 = []; const lot = (L, o) => { for (let i = 0; i < L.n; i += 3) { const A = L.a, P3 = [0, 1, 2].map(k => ecran(au(o, A[(i + k) * PT], A[(i + k) * PT + 1], A[(i + k) * PT + 2]))); if (P3.some(p => !p)) continue; const nn = sens(o, A[i * PT + 3], A[i * PT + 4], A[i * PT + 5]), l = (0.62 + 0.42 * Math.max(0, pv(nn, unit(L0.sol))) + 0.12 * nn[1]) * (L0.noir ? 0.8 : 1); T1.push([(P3[0][3] + P3[1][3] + P3[2][3]), P3, [A[i * PT + 6] * l, A[i * PT + 7] * l, A[i * PT + 8] * l]]); } };
      lot(LC, ME); lot(LE, ME); lot(LP, MP); T1.sort((a, b) => b[0] - a[0]); for (const x of T1) { const c = css(x[2]); ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x[1][0][0], x[1][0][1]); ctx.lineTo(x[1][1][0], x[1][1][1]); ctx.lineTo(x[1][2][0], x[1][2][1]); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      const p = ecran(au(ME, 0, 0.5, -1.2)); if (p && logo.complete && logo.naturalWidth && s.phase !== "chute") { const r = 0.3 * p[2]; try { ctx.drawImage(logo, p[0] - r, p[1] - r, 2 * r, 2 * r); } catch (e) { } }
    }

    /* --- Ce qui se pose par-dessus l'image --- */
    const pastille = (t, y, px, fd, coul) => { ctx.font = F2.replace("1px", px + "px"); const l0 = ctx.measureText(t).width; if (l0 > W - 40) px *= (W - 40) / l0; const l = Math.min(W - 16, l0 + 26); ctx.fillStyle = fd; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - px * 0.98, l, px * 1.96, px * 0.98); ctx.fill(); texte(ctx, t, 180, y + 1, px, coul || C); };
    const tient = (t, x, y, px, c, large, al) => { ctx.font = F2.replace("1px", px + "px"); const l = ctx.measureText(t).width; texte(ctx, t, x, y, px * Math.min(1, large / l), c, al); };
    const puce = (x, y, l, t, c, fd) => { ctx.fillStyle = fd || "rgba(255,251,242,.13)"; ctx.beginPath(); ctx.roundRect(x, y, l, 22, 11); ctx.fill(); tient(t, x + l / 2, y + 12, 12.5, c || C, l - 12); };
    // L'avance ou le retard sur le temps à battre, à l'endroit où l'on est.
    const ecartT = () => s.phase === "pousse" || s.phase === "pret" || s.phase === "fiche" ? 0 : s.tm0 - lire(P1.tnd, Math.min(s.d, P1.L)) * s.ref / P1.tn, placeVue = () => { if (s.place) return s.place; const u = borne(lire(P1.tnd, Math.min(s.d, P1.L)) / P1.tn, 0, 1), t = s.tot; return 1 + s.riv.filter(r => (s.i ? r.t[0] : 0) + r.t[s.i] * u < t).length; };
    function tableau() {
      const g = ctx.createLinearGradient(0, 0, 0, 58); g.addColorStop(0, "rgba(27,5,82,.96)"); g.addColorStop(1, "rgba(38,7,109,.86)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 56); ctx.fillStyle = OR; ctx.fillRect(0, 55, W, 1.5); const b = T.but;
      const t = s.tot; texte(ctx, virg(t, 1), 10, 15, 20, C, "left"); const e = ecartT(); if (s.d > 60) texte(ctx, (e <= 0 ? "−" : "+") + virg(Math.abs(e), 1), 62, 16, 12, e <= 0 ? VERT : "#FF9A7C", "left");
      const Q = []; if (b.l) Q.push(["dorés " + s.eu.l + "/" + b.l, s.eu.l >= b.l]); if (b.c) Q.push(["série " + Math.max(s.serie, 0) + "/" + b.c, s.eu.c >= b.c]); if (b.r) Q.push(["radars " + s.eu.r + "/" + b.r, s.eu.r >= b.r]); if (b.s) Q.push(["secteurs " + s.eu.s + "/" + b.s, s.eu.s >= b.s]); if (b.e) Q.push(["à bord " + s.eu.e + "/" + b.e, s.eu.e >= b.e]); if (b.p) { const p = placeVue(); Q.push([p + (p > 1 ? "e" : "er") + " sur 5", p <= 1, p > 2]); } if (b.t) Q.push(["sous " + virg(b.t, b.t % 1 ? 1 : 0) + " s", s.fini && s.tot <= b.t, s.tot > b.t]);
      const l = Q.length > 1 ? 76 : 96; Q.slice(0, 2).forEach((q, i) => puce(102 + i * (l + 5), 5, l, q[0], q[1] ? VERT : q[2] ? "#FFB59E" : C, q[1] ? "rgba(92,240,160,.2)" : q[2] ? "rgba(255,110,80,.22)" : "")); affV += (s.v * 3.6 - affV) * 0.2; texte(ctx, Math.round(affV) + "", 326, 15, 20, OR, "right"); texte(ctx, "km/h", 353, 17, 10.5, "rgba(255,251,242,.8)", "right");
      // Le plan de la descente : une bosse par virage, dorée si elle est dorée, puis l'engin.
      const x0 = 12, l0 = 336, y = 43, xx = d => x0 + l0 * borne(d / P1.L, 0, 1); ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,251,242,.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); for (let d = 0; d <= P1.L; d += 10) ctx.lineTo(xx(d), y - borne(lire(P1.k, d) * 190, -6, 6)); ctx.stroke(); ctx.strokeStyle = OR; ctx.beginPath(); ctx.moveTo(x0, y); for (let d = 0; d <= Math.min(P1.L, s.d); d += 5) ctx.lineTo(xx(d), y - borne(lire(P1.k, d) * 190, -6, 6)); ctx.stroke();
      if (s.M.se) s.sect.forEach((c, i) => { ctx.fillStyle = c.r > 0 ? VERT : c.r < 0 ? "#FF7A5C" : "rgba(255,251,242,.6)"; const a = xx(i ? s.sect[i - 1].d : 0) + 2, e2 = xx(c.d) - 2; ctx.fillRect(a, 51, e2 - a, 3); }); P1.ra.forEach((r, i) => { const o = s.ok && s.ok[i]; ctx.fillStyle = o === true ? VERT : o === false ? "#FF7A5C" : "#FF9A5A"; ctx.beginPath(); ctx.arc(xx(r.d), 51, 2.8, 0, 6.3); ctx.fill(); });
      ctx.fillStyle = O; ctx.strokeStyle = C; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(xx(s.d), y - borne(lire(P1.k, s.d) * 190, -6, 6), 5, 0, 6.3); ctx.fill(); ctx.stroke();
    }
    // La coupe de la piste : où l'on est sur le mur, où est la ligne dorée, où commence le trop haut.
    function coupe() {
      const X0 = 180, Y0 = H - 32, k = 19, g = -lire(P1.lg, s.d), r = lire(P1.ld, s.d), pt = (q, h) => { const a = angle(q); return [X0 + (versX(q) - Math.sin(a) * h) * k, Y0 - (versH(q) + Math.cos(a) * h) * k]; }; ctx.save(); ctx.fillStyle = "rgba(38,7,109,.62)"; ctx.beginPath(); ctx.roundRect(X0 - 82, H - 104, 164, 98, 18); ctx.fill(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      const arc = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= 20; i++) { const p = pt(mel(a, b, i / 20), 0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }; arc(g, r, "#BFE6FA", 6); if (r > 3.6) arc(r - 0.75, r, "#FF6A4A", 6); if (-g > 3.6) arc(g + 0.75, g, "#FF6A4A", 6); const or = lire(P1.or, s.d + s.v * 0.12); arc(Math.max(g, or - 0.42), Math.min(r, or + 0.42), "#FFC53D", 7);
      for (const f of P1.fl) if (s.d > f.a - s.v * 1.3 && s.d < f.b) arc(borne(f.s * f.q0, g, r), borne(f.s * f.q1, g, r), "rgba(40,120,190,.9)", 4); const p = pt(s.q, 0.42), a = angle(s.q); ctx.translate(p[0], p[1]); ctx.rotate(-a + (s.phase === "chute" ? tv * 6 : 0)); ctx.fillStyle = s.net > 0.5 ? OR : O; ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-8, -6, 16, 12, 6); ctx.fill(); ctx.stroke(); ctx.restore();
      // Le volant.
      ctx.fillStyle = "rgba(255,251,242,.22)"; ctx.beginPath(); ctx.roundRect(X0 - 60, H - 15, 120, 4, 2); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(X0 + borne(s.cmd, -1, 1) * 56, H - 13, 5, 0, 6.3); ctx.fill();
    }
    // Le panneau du prochain virage : son sens et sa sévérité.
    function annonce() {
      if (s.phase !== "glisse") return; const w = P1.vir.find(v => v.a - 4 > s.d); if (!w || w.a - s.d > s.v * 1.9) return; const u = borne((s.v * 1.9 - w.a + s.d) / (s.v * 0.35), 0, 1), x = 180 + w.s * 118, y = 150, c = w.ang > 140 ? "#FF6A4A" : w.ang > 90 ? O : G; ctx.save(); ctx.globalAlpha = u; ctx.translate(x, y); ctx.fillStyle = c; ctx.strokeStyle = C; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-33, -33, 66, 66, 14); ctx.fill(); ctx.stroke(); ctx.scale(w.s, 1); ctx.strokeStyle = C; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round"; const a = Math.min(3, w.ang * Math.PI / 180), R1 = 13, cx = 6, cy = 0; ctx.beginPath(); ctx.moveTo(cx - R1, 22); ctx.lineTo(cx - R1, cy); ctx.arc(cx, cy, R1, Math.PI, Math.PI + a); ctx.stroke(); const px = cx + R1 * Math.cos(Math.PI + a), py = cy + R1 * Math.sin(Math.PI + a), t = a + Math.PI * 1.5 + Math.PI; ctx.translate(px, py); ctx.rotate(t - Math.PI); ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(3, 0); ctx.lineTo(-6, 8); ctx.stroke(); ctx.restore(); ctx.globalAlpha = u; ctx.fillStyle = "rgba(38,7,109,.8)"; ctx.beginPath(); ctx.roundRect(x - 30, y + 35, 60, 17, 8); ctx.fill(); tient(w.ang > 140 ? "épingle" : w.ang > 90 ? "long" : "court", x, y + 43, 12, C, 60); ctx.globalAlpha = 1;
    }
    const MOTS = { p: "foulée", b: "balancé", r: "coup de main", s: "embarquez !" };
    // La poussée : les repères glissent vers l'anneau ; on touche quand ils y sont.
    function rythme() {
      const x0 = 104, y = 470, vx = 158, t = s.phase === "pousse" ? s.tp : s.phase === "pret" ? s.tp - 1.3 : -1.3; ctx.fillStyle = "rgba(38,7,109,.84)"; ctx.beginPath(); ctx.roundRect(12, y - 40, 336, 92, 20); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(14, y - 38, 332, 88, 18); ctx.clip(); ctx.strokeStyle = "rgba(255,251,242,.25)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(340, y); ctx.stroke();
      s.bt.forEach((b, i) => { if (b.q >= 0) return; const x = x0 + (b.t - t) * vx, pr = i === s.ib; if (x < 30 || x > 380) return; ctx.fillStyle = b.g === "s" ? "#FF7AA8" : b.g === "b" ? "#8FE3FF" : b.g === "r" ? VERT : OR; ctx.strokeStyle = pr ? C : "rgba(255,251,242,.4)"; ctx.lineWidth = 2.5; ctx.beginPath(); if (b.g === "s") { ctx.moveTo(x, y - 17); ctx.lineTo(x + 17, y); ctx.lineTo(x, y + 17); ctx.lineTo(x - 17, y); ctx.closePath(); } else ctx.arc(x, y, 13, 0, 6.3); ctx.fill(); ctx.stroke(); });
      ctx.restore(); const d = s.bt[s.ib], pres = d ? Math.abs(d.t - t) : 9, k = lien > 0 ? lien * 10 : 0; ctx.strokeStyle = pres < 0.1 ? VERT : C; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x0, y, 21 + k, 0, 6.3); ctx.stroke(); const mot = d ? MOTS[d.g] : ""; tient(d && d.g === "s" ? "embarquez !" : mot, x0, y + 38, 13, d && d.g === "s" ? "#FF9CC0" : OR, 120); pastille(tactile ? "Touchez quand le repère est dans l'anneau" : "Clic ou Espace quand le repère est dans l'anneau", y - 56, 12.5, "rgba(38,7,109,.84)");
      const V0 = borne(s.v / 11, 0, 1); ctx.fillStyle = "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.roundRect(196, y + 31, 138, 10, 5); ctx.fill(); ctx.fillStyle = V0 > 0.8 ? VERT : OR; ctx.beginPath(); ctx.roundRect(196, y + 31, Math.max(10, 138 * V0), 10, 5); ctx.fill(); if (s.rate && tv - (s.trate || -9) < 1.2) tient("Marteler ralentit : un seul appui par repère", 180, y + 68, 12, "#FFB59E", 320);
    }
    const doigtD = (x, y, bas) => { ctx.fillStyle = bas ? Y : C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, bas ? 8.5 : 10.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
    function fiche() {
      const prem = !!opt.fiche, haut = prem ? 436 : 206, y0 = prem ? 92 : 196; ctx.fillStyle = "rgba(20,4,62,.42)"; ctx.fillRect(0, 56, W, H); ctx.fillStyle = "rgba(38,7,109,.95)"; ctx.beginPath(); ctx.roundRect(14, y0, 332, haut, 20); ctx.fill(); ctx.strokeStyle = OR; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 27; tient(T.titre, 180, y, 20, OR, 300); y += 26; for (const t of T.regle) { tient(t, 180, y, 12.5, C, 308); y += 19; }
      if (prem) {
        const cadre = (yy, t, L) => { ctx.fillStyle = "rgba(255,251,242,.09)"; ctx.beginPath(); ctx.roundRect(24, yy, 312, 112, 14); ctx.fill(); const g = ctx.createLinearGradient(0, yy + 8, 0, yy + 104); g.addColorStop(0, "#7FB4EA"); g.addColorStop(1, "#E8F5FF"); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(32, yy + 8, 104, 96, 10); ctx.fill(); texte(ctx, t, 148, yy + 20, 14, OR, "left"); L.forEach((q, i) => tient(q, 148, yy + 41 + i * 16, 11.3, i > 2 ? "#8FE3FF" : C, 182, "left")); };
        cadre(y, "1. Pousser", [tactile ? "Un appui par repère, quand il entre" : "Clic ou Espace par repère, quand il", tactile ? "dans l'anneau ; losange rose :" : "entre dans l'anneau ; losange rose :", "tout le monde embarque.", "Un appui de trop : 0,1 s de plus."]); { const u = (tv * 0.9) % 1; ctx.save(); ctx.beginPath(); ctx.roundRect(32, y + 8, 104, 96, 10); ctx.clip(); ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(36, y + 48); ctx.lineTo(132, y + 48); ctx.stroke(); for (let i = -1; i < 3; i++) { ctx.fillStyle = i === 2 ? "#FF7AA8" : O; ctx.beginPath(); ctx.arc(62 + (i + 1 - u) * 42, y + 48, 9, 0, 6.3); ctx.fill(); ctx.stroke(); } ctx.strokeStyle = u < 0.14 || u > 0.86 ? G : N; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(62, y + 48, 16, 0, 6.3); ctx.stroke(); doigtD(62, y + 82, u < 0.16 || u > 0.84); ctx.restore(); }
        y += 118; cadre(y, "2. Piloter", [tactile ? "Glissez le doigt, lâchez pour aller" : "Souris, ou flèches gauche et droite.", tactile ? "droit. Virage : on monte au mur." : "Dans un virage, on monte au mur.", "Trop haut on verse, au bord on frotte.", "La ligne dorée glisse le mieux."]); { const cx = 84, cy = y + 86, a = 1.05 + 0.32 * Math.sin(tv * 1.6); ctx.strokeStyle = "#2F7FB8"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx + 6, cy - 50, 46, 0.02, 2.2); ctx.stroke(); ctx.strokeStyle = "#FF6A4A"; ctx.beginPath(); ctx.arc(cx + 6, cy - 50, 46, 0.02, 0.24); ctx.stroke(); ctx.strokeStyle = "#FFC53D"; ctx.beginPath(); ctx.arc(cx + 6, cy - 50, 46, 0.5, 0.86); ctx.stroke(); const an = 1.5708 - a * 0.85; ctx.save(); ctx.translate(cx + 6 + 36 * Math.cos(an), cy - 50 + 36 * Math.sin(an)); ctx.rotate(an - 1.5708); ctx.fillStyle = O; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-11, -8, 22, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore(); doigtD(cx + 26 * Math.sin(tv * 1.6 + 0.5), cy + 8, 1); }
        y += 124;
      } else y += 6;
      for (const t of ["Mieux scorer : une poussée parfaite, le plus de temps", "sur la ligne dorée, et pas un frottement."]) { tient(t, 180, y, 11.5, P, 308); y += 16; }
      const k = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, y0 + haut - 28); ctx.scale(k, k); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(-112, -17, 224, 34, 17); ctx.fill(); texte(ctx, tactile ? "Touchez : en piste !" : "Clic ou Espace : en piste !", 0, 1, 15, N); ctx.restore();
    }
    // Entre deux descentes : le temps, et le classement s'il y en a un.
    function classement(y) { const L = s.riv.map(r => ({ nom: r.nom, c: r.c, t: r.t.slice(0, s.temps.length).reduce((a, b) => a + b, 0) })).concat({ nom: "Votre gélule", c: O, t: s.tot, moi: 1 }).sort((a, b) => a.t - b.t); L.forEach((r, i) => { const yy = y + i * 24; ctx.fillStyle = r.moi ? "rgba(255,214,107,.24)" : "rgba(255,251,242,.08)"; ctx.beginPath(); ctx.roundRect(44, yy - 10, 272, 21, 10); ctx.fill(); texte(ctx, i + 1 + "", 58, yy + 1, 12.5, OR); ctx.fillStyle = r.c; ctx.beginPath(); ctx.arc(76, yy, 5.5, 0, 6.3); ctx.fill(); texte(ctx, r.nom, 90, yy + 1, 12.5, C, "left"); texte(ctx, virg(r.t), 304, yy + 1, 12.5, r.moi ? OR : C, "right"); }); }
    function panneau(titre, ton, L) { const h0 = 74 + L.length * 22 + (s.riv ? 126 : 0), y0 = 128; ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(30, y0, 300, h0, 20); ctx.fill(); ctx.strokeStyle = ton; ctx.lineWidth = 2; ctx.stroke(); tient(titre, 180, y0 + 33, 25, ton, 270); L.forEach((t, i) => tient(t, 180, y0 + 66 + i * 22, 13, i ? P : C, 274)); if (s.riv) classement(y0 + 66 + L.length * 22 + 8); }

    /* --- Les commandes --- */
    const doigts = new Map(), touches = {}, xy = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * W, (e.clientY - q.top) / q.height * H]; }; let souris = null, ancre = null, clav = 0;
    // L'instant de l'appui est celui du doigt, moins le retard de l'image à l'écran : un appareil lent ne fausse pas la poussée.
    const appui = e => { const r0 = s.rate || 0, n1 = performance.now(), t = e && e.timeStamp > 0 && Math.abs(n1 - e.timeStamp) < 300 ? e.timeStamp : n1; appuyer(s, borne((t - quand) / 1000 + (s.reste || 0) - Math.min(0.08, moy / 1000 * 0.9), -0.25, 0.25)); if ((s.rate || 0) > r0) s.trate = tv; };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } const p = xy(e); appui(e); if (e.pointerType === "mouse") { souris = p[0]; return; } doigts.set(e.pointerId, p); if (doigts.size === 1) ancre = { id: e.pointerId, x: p[0], v: p[0] }; };
    // Le doigt braque d'autant qu'il s'éloigne de son point de départ ; ce point le suit s'il va trop loin, pour contrebraquer aussitôt.
    const bouge = e => { if (clos) return; const p = xy(e); if (e.pointerType === "mouse") { souris = p[0]; return; } if (!ancre || ancre.id !== e.pointerId) return; ancre.v = p[0]; const d = ancre.v - ancre.x; if (Math.abs(d) > 58) ancre.x = ancre.v - Math.sign(d) * 58; };
    const enHaut = e => { doigts.delete(e.pointerId); if (ancre && ancre.id === e.pointerId) { ancre = null; for (const [id, p] of doigts) { ancre = { id, x: p[0], v: p[0] }; break; } } };
    const FL = { ArrowLeft: 1, ArrowRight: 1 }, enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; if (!(e.key in FL) && e.key !== " " && e.key !== "Enter") return; e.preventDefault(); if (e.repeat || clos) return; if (e.key in FL) { touches[e.key] = 1; souris = null; } else appui(e); }, leve = e => { delete touches[e.key]; }, lache = () => { for (const k in touches) delete touches[k]; doigts.clear(); ancre = null; }, non = e => e.preventDefault(), sort = e => { if (e.pointerType === "mouse") souris = null; };
    const EV = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["pointerleave", sort], ["contextmenu", non]]; for (const [t, f] of EV) cv.addEventListener(t, f); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { for (const [t, f] of EV) cv.removeEventListener(t, f); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function commande(dt) { const k = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0); clav += borne(k - clav, -dt * (k ? 5.5 : 9), dt * (k ? 5.5 : 9)); if (k || Math.abs(clav) > 0.02) { s.cmd = clav; return; } const d = ancre ? (ancre.v - ancre.x) / 44 : souris !== null && !tactile ? (souris - 180) / 88 : 0, a = Math.abs(d); s.cmd = a < 0.06 ? 0 : Math.sign(d) * Math.min(1, (a - 0.06) / 0.94); }

    /* --- Une image --- */
    const givre = (nb, c, larg, vit, col) => { if (iq > 4) nb = Math.ceil(nb / 2); for (let i = 0; i < nb && grains.length < 160; i++) { const o = MP, p = au(o, c * larg + (Math.random() - 0.5) * 0.3, 0.05, -0.6 + Math.random() * 1.4), k = vit * (0.4 + Math.random()); grains.push({ p, v: [o.r[0] * -c * k * 0.7 + o.u[0] * k + o.f[0] * s.v * 0.55 + (Math.random() - 0.5) * 2, o.u[1] * k + o.r[1] * -c * k * 0.7 + Math.random() * 1.5, o.r[2] * -c * k * 0.7 + o.u[2] * k + o.f[2] * s.v * 0.55 + (Math.random() - 0.5) * 2], t: 0, vie: 0.35 + Math.random() * 0.5, r: 0.02 + Math.random() * 0.05, c: col[i % col.length] }); } };
    const BL = ["#FFFFFF", "#DDF1FF", "#BFE3FA"];
    function dessiner(dt) {
      tv += dt; if (im !== s.i || P1 !== s.P) installer(); lien = Math.max(0, lien - dt * 4); equipage(dt); camera(dt); if (!volume(dt)) { moy += (Math.min(dt, 0.12) * 1000 - moy) * 0.07; simple(); }
      // La glace qui vole.
      for (const b of grains) { const p = ecran(b.p); if (!p) continue; ctx.globalAlpha = borne((1 - b.t / b.vie) * 1.6, 0, 1); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.8, Math.min(9, b.r * p[2])), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      if (L0.flocons) { ctx.fillStyle = "rgba(255,255,255,.85)"; const cx = 180, cy = 250; for (const f of flocons) { const u = calme ? (f[1] + tv * 0.08 * f[2]) % 1 : (f[1] + tv * (0.25 + s.v * 0.035) * f[2]) % 1, a = f[0] * 6.283, r = calme ? 0 : 20 + 420 * u * u; const x = calme ? f[0] * W : cx + Math.cos(a) * r, y = calme ? 56 + u * H : cy + Math.sin(a) * r * 1.2; ctx.globalAlpha = borne(u * 2, 0, 0.9); ctx.beginPath(); ctx.arc(x, y, calme ? 1.8 : 0.8 + 2.6 * u * f[2], 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; }
      // Le vent, quand on file.
      const vi = borne((s.v - 20) / 14, 0, 1); if (!calme && vi > 0 && s.phase === "glisse") { ctx.strokeStyle = "rgba(255,255,255," + 0.34 * vi + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = i * 0.349 + (i * 37 % 10) * 0.03, u = (tv * 2.4 + i * 0.37) % 1, r = 170 + 190 * u; ctx.moveTo(180 + Math.cos(a) * r, 300 + Math.sin(a) * r * 1.3); ctx.lineTo(180 + Math.cos(a) * (r + 30 * u + 8), 300 + Math.sin(a) * (r + 30 * u + 8) * 1.3); } ctx.stroke(); }
      const pe = ecran(au(MP, 0, 0.6, 0)); if (onde && pe) { const u = (tv - onde.t) / 0.7; if (u > 1) onde = null; else { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(" + onde.c + "," + 0.7 * (1 - u) + ")"; ctx.lineWidth = 8 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(pe[0], pe[1], 34 + (calme ? 20 : 110) * doux(u) * onde.k, (34 + (calme ? 20 : 110) * doux(u) * onde.k) * 0.8, 0, 0, 6.3); ctx.stroke(); ctx.restore(); } }
      if (s.phase === "chute" && pe) for (let i = 0; i < 5; i++) { const a = i * 1.257 + (calme ? 0 : tv * 3), x = pe[0] + Math.cos(a) * 52, y = pe[1] - 62 + Math.sin(a) * 15; ctx.fillStyle = OR; ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.beginPath(); for (let j = 0; j < 10; j++) { const q = -1.571 + j * 0.6283, l = j % 2 ? 3.4 : 8; ctx.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      voile += ((s.haut > 0.05 ? 1 : 0) - voile) * Math.min(1, 6 * dt); if (voile > 0.03) { const g = ctx.createRadialGradient(180, 310, 150, 180, 310, 380); g.addColorStop(0, "rgba(255,90,60,0)"); g.addColorStop(1, "rgba(255,90,60," + 0.4 * voile + ")"); ctx.fillStyle = g; ctx.fillRect(0, 56, W, H); }
      tableau(); if (s.phase === "fiche") return fiche();
      if (clos) { const r = s.riv; return panneau(s.reussi ? (r ? "Première place !" : "Lot livré au frais !") : s.motif ? "Hors délai" : r ? s.place + "e place" : "Objectif manqué", s.reussi ? VERT : OR, [resume(), "Virages sans frotter : " + s.stats.virages + ", pointe à " + s.stats.pointe + " km/h"]); }
      if (s.phase === "entre") return panneau(s.riv ? "Manche " + (s.i + 1) : "Relais " + (s.i + 1), OR, [virg(s.temps[s.i]) + " s, " + (s.riv ? "seconde manche sous les projecteurs" : "engin suivant : " + ENGINS[T.ms[s.i + 1].eng].nom)]);
      if (s.phase === "pret" || s.phase === "pousse") { rythme(); if (s.phase === "pret") pastille(s.tp < 0.9 ? (T.ms.length > 1 ? (s.riv ? "Manche " : "Descente ") + (s.i + 1) + " sur " + T.ms.length : T.objectif) : "Poussez !", 100, s.tp < 0.9 ? 14 : 23, "rgba(38,7,109,.9)", s.tp < 0.9 ? C : OR); } else { coupe(); annonce(); }
      if (s.t - s.msgT < 1.1 && s.msg) pastille(s.msg, 96 - (calme ? 0 : 6 * (s.t - s.msgT)), 16, s.msgC > 0 ? "rgba(20,112,72,.95)" : s.msgC < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.88)");
      const r = P1.ra[s.ir]; if (r && r.d - s.d < s.v * 2.2 && r.d > s.d) pastille("Radar : " + r.v + " km/h demandés", 214, 13.5, s.v * 3.6 >= r.v ? "rgba(14,122,76,.92)" : "rgba(38,7,109,.88)");
      if (s.phase === "glisse") { let c = ""; if (s.tampon === 0 && (P1.L - s.d) / s.v < 1.6) c = tactile ? "Touchez pile sur la ligne : tampon !" : "Clic ou Espace pile sur la ligne : tampon !"; else if (n < 3 && s.d < 150) c = tactile ? "Glissez le doigt pour braquer, suivez la ligne dorée" : "Souris ou flèches pour braquer, suivez la ligne dorée"; else if (P1.fl.some(f => f.a - s.d < s.v * 1.3 && f.a > s.d)) { const f = P1.fl.find(f => f.a - s.d < s.v * 1.3 && f.a > s.d); c = f.h ? "Flaque en haut : restez bas" : "Flaque en bas : passez haut"; } if (c) pastille(c, H - 122, 13, "rgba(38,7,109,.86)"); }
    }
    const resume = () => { const b = T.but, L = [virg(s.tot) + " s"]; const m = (k, but) => k < but ? " sur " + but : ""; if (b.l) L.push(pl(s.eu.l, "virage doré", "virages dorés") + m(s.eu.l, b.l)); if (b.c) L.push(pl(s.eu.c, "virage propre", "virages propres d'affilée") + m(s.eu.c, b.c)); if (b.r) L.push(pl(s.eu.r, "radar", "radars") + m(s.eu.r, b.r)); if (b.s) L.push(pl(s.eu.s, "secteur vert", "secteurs verts") + m(s.eu.s, b.s)); if (b.e) L.push(pl(s.eu.e, "équipier", "équipiers") + " à bord"); if (b.t && s.tot > b.t) L.push("il fallait " + virg(b.t, 1)); return L.join(", "); };
    const HAL = { parfait: ["255,226,130", 0.7], bon: ["150,230,255", 0.45], bord: ["120,255,180", 1], elan: ["255,226,130", 1.6], dore: ["255,214,107", 1.2], vert: ["120,255,180", 1], radar: ["120,255,180", 1.1], tampon: ["255,190,120", 1.4] };
    let avant = 0; const arret = boucle(() => {
      // Temps réel : sur un appareil lent, l'engin garde son allure.
      const t0 = performance.now(), dt = avant ? Math.min(0.25, (t0 - avant) / 1000) : 1 / 60; avant = t0;
      if (!clos) {
        commande(Math.min(dt, 0.1)); pas(s, dt); quand = t0;
        for (const e of s.evt.splice(0)) {
          const k = e[0], h = HAL[k]; if (h) onde = { t: tv, c: h[0], k: h[1] };
          if (k === "parfait" || k === "bon" || k === "mou") { lien = 1; vib(k === "parfait" ? "ok" : "tic"); if (e[1] === "s") { const q = s.qp[s.qp.length - 1], i = s.M.eng === "quatre" ? s.ib - 7 : 0; if (s.M.eng === "quatre" && q <= 0.2) laisses.push({ i, d: s.d, x: [-0.8, 0.8, -0.3, 0.32][i] }); else { embarque.push({ i, t: 0 }); if (s.M.eng === "bob") embarque.push({ i: 1, t: -0.08 }); } } }
          else if (k === "faux" || k === "rate") vib("rate"); else if (k === "frotte") { givre(10, e[1], 0.45, 3.5, BL); if (e[2] > 0.8) { vib("coup"); secoue = 0.3; } } else if (k === "eau") { vib("tic"); givre(26, 0, 0.4, 5, ["#9AD8FF", "#5FB4E8", "#E8F8FF"]); } else if (k === "verse") { vib("boum"); secoue = 0.6; givre(50, s.cote, 0.3, 6, s.M.eng === "bob" ? [O, OR, "#FFFFFF", "#FF8CC8"] : BL); } else if (k === "dore") { vib("ok"); givre(16, 0, 0.5, 4, [OR, "#FFF1B8"]); } else if (k === "vert" || k === "radar" || k === "tampon" || k === "bord") vib("ok"); else if (k === "elan") vib("bravo"); else if (k === "fin") vib(s.reussi ? "bravo" : "fin");
        }
        if (s.phase === "glisse" && !calme && Math.abs(s.br) > 0.55 && Math.random() < dt * 40) givre(1, Math.sign(s.br), 0.35, 2.2, BL); if (s.dans && Math.random() < dt * 50) givre(2, Math.random() < 0.5 ? 1 : -1, 0.35, 4, ["#9AD8FF", "#E8F8FF"]);
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) { clos = true; lache(); const st = Object.assign({}, s.stats), d = resume() + (s.stats.dores && !T.but.l ? ", " + pl(s.stats.dores, "virage doré", "virages dorés") : "") + (s.frot ? ", " + pl(s.frot, "frottement", "frottements") : ", sans frotter") + (s.chutes ? ", " + pl(s.chutes, "retournement", "retournements") : ""); minuterie = setTimeout(() => { arret(); liberer(); retirer(); jeter(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail: d, stats: st }); }, s.riv ? 3200 : 2100); }
      } else if (!s.motif) { s.d = Math.min(P1.m - 60, s.d + s.v * dt); s.v = Math.max(0, s.v - 6 * dt); s.q *= Math.max(0, 1 - 2 * dt); }
      for (let i = grains.length - 1; i >= 0; i--) { const b = grains[i]; b.t += dt; if (b.t > b.vie) { grains.splice(i, 1); continue; } b.v[1] -= 9 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); jeter(); };
  }
  PharmacoArcadeNiveaux.bobsleigh = {
    stats: [{ cle: "virages", nom: "Virages sans frotter" }, { cle: "dores", nom: "Virages dorés" }, { cle: "serie", nom: "Virages propres d'affilée", max: 1 }, { cle: "poussees", nom: "Poussées parfaites" }, { cle: "retournes", nom: "Retournements" }, { cle: "pointe", nom: "Vitesse de pointe (km/h)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: { creer, pas, score, tour, appuyer, partir, piste, piloter, lire, angle, parts, REG, construire: M => construire(piste(M), LIEUX[M.lieu]), NIV, ENGINS, FENETRE, DEMI },
  };
})();
