/* Le voyage de la gélule : vol en tunnel de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   On pilote une gélule vue de derrière, du tube de remplissage à la cible. Deux gestes : glisser pour se placer dans la section du tunnel,
   toucher brièvement pour ouvrir la gélule (dans une zone verte seulement). Chaque niveau est un lieu qui a sa règle : remplissage, vagues,
   acide à traverser sans ouvrir, zones de pH, libération prolongée, sillage des globules, embranchements, valves, nuit au phare, récepteurs.
   Le courant file plus vite au milieu du conduit que le long des parois, comme dans un vrai écoulement laminaire : c'est une façon de gagner du temps.
   Pharmacie : la gélule s'ouvre dans l'intestin et n'entre jamais dans les vaisseaux ; à partir du sixième niveau, c'est la dose qui voyage, « en costume de gélule ».
   Le cœur (règles, tracé, points) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/gelule-etalon.js).
   L'image est un vrai tunnel : pour chaque point de l'écran, un rayon cherche la paroi, dont la matière, la lumière et la brume sont calculées. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), hyp = Math.hypot;
  const hasard = g => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le cœur ================= */
  // Longueurs en unités du tunnel : la gélule fait RC de rayon, le conduit R (selon le lieu). d : distance parcourue ; x à droite, y en haut.
  // ressort, frein, vlat : comment la gélule suit la place demandée ; inv : répit après un choc ; tap : pause après une ouverture.
  // Valeurs des gestes (avant élan) : porte, plein centre, dose juste ou parfaite, frôlement, valve, vague, sillage par seconde, embranchement.
  const REG = { RC: 0.3, ressort: 95, frein: 17, vlat: 7.5, inv: 1.2, tap: 0.55, porte: 10, centre: 10, juste: 25, parfaite: 55, frole: 9, valve: 14, grande: 14, vague: 12, sillage: 16, bon: 25, elan: 0.14, vitesse: 0.03, frolement: 0.5 };
  // Les lieux : R rayon, v vitesse de croisière, ec secondes entre deux étapes, vir force des virages, rp rayon des portes, suite : les étapes dans l'ordre.
  //  p porte, q porte mobile, z zone à ouvrir, l zone piégée, o globules ou billes, w vague, g gouttes, i villosités, c courant, k contre-courant,
  //  t globule porteur à suivre, e enzyme, f embranchement, v valve, r récepteurs, - répit.
  // but : p portes, d doses, w vagues, t porteurs suivis, f embranchements, v valves, e enveloppe restante en %.
  const NIV = [
    { court: "le gélulier", titre: "Le gélulier du préparatoire", objectif: "Passer 11 portes et remplir la gélule 2 fois", lieu: "verre", R: 2.1, v: 9.2, ec: 1.5, vir: 0.35, rp: 0.86, suite: "pppzppppqpzppppqppzpppp", but: { p: 11, d: 2 },
      regle: ["Tubes de verre, air pulsé : la gélule part au remplissage.", "Dans l'anneau vert, touchez : elle s'ouvre et se remplit."] },
    { court: "l'œsophage", titre: "Le grand toboggan", objectif: "Passer 11 portes et surfer 4 vagues", nouveau: "L'œsophage pousse : visez le creux de chaque vague", lieu: "oeso", R: 2.1, v: 10, ec: 1.45, vir: 0.7, rp: 0.82, suite: "ppwpqpwppopwpqwpopwppwpq", but: { p: 11, w: 4 },
      regle: ["Une gorgée d'eau, et ça glisse : l'œsophage se resserre par vagues.", "Passez dans le creux : la vague vous pousse."] },
    { court: "l'estomac", titre: "L'estomac, enveloppe intacte", objectif: "Passer 10 portes, enveloppe à 60 % au moins", nouveau: "De l'acide partout : surtout, n'ouvrez rien !", lieu: "estomac", R: 3, v: 10.4, ec: 1.5, vir: 0.4, rp: 0.86, suite: "ppgpglpgqpgglppgqgpglpgqp", but: { p: 10, e: 60 },
      regle: ["Gélule gastrorésistante : l'enveloppe tient, mais pas sans fin.", "Restez au-dessus du lac, évitez les gouttes, n'ouvrez rien."] },
    { court: "le duodénum", titre: "Le duodénum, au bon pH", objectif: "Ouvrir 5 fois en zone verte et passer 12 portes", nouveau: "Le pH remonte : ouvrez au vert, jamais à l'orange", lieu: "duo", R: 2.2, v: 10.8, ec: 1.42, vir: 0.95, rp: 0.77, suite: "pzpclpzppkqzplpcpzpkpozplqzp", but: { d: 5, p: 12 },
      regle: ["Au-dessus de pH 5,5, l'enveloppe peut s'ouvrir : anneau vert.", "Les flèches montrent le courant : compensez, ou profitez-en."] },
    { court: "l'intestin grêle", titre: "La libération prolongée", objectif: "Libérer 9 doses étalées sur le trajet", nouveau: "Une dose par zone courte, entre les villosités", lieu: "jeju", R: 2.3, v: 11.2, ec: 1.36, vir: 1, rp: 0.78, suite: "zizpizizpiziozpizizqizizp", but: { d: 9 },
      regle: ["Une dose à chaque anneau, régulièrement : c'est l'idée du prolongé.", "Les villosités ondulent : passez entre, sans les toucher."] },
    { court: "la veine porte", titre: "Le sillage des globules", objectif: "Suivre 2 globules porteurs et passer 11 portes", nouveau: "L'enveloppe reste là : la dose voyage en costume", lieu: "porte", R: 2.3, v: 11.8, ec: 1.32, vir: 1, rp: 0.73, suite: "popotpqoptopqotpopoqtoppo", but: { t: 2, p: 11 },
      regle: ["La gélule s'est ouverte : la dose voyage, en costume de gélule.", "Collez au globule doré : son sillage vous tire en avant."] },
    { court: "le foie", titre: "Le premier passage", objectif: "Prendre 4 bons embranchements, passer 9 portes", nouveau: "Le foie trie : suivez le symbole de l'ordonnance", lieu: "foie", R: 2.15, v: 12, ec: 1.28, vir: 0.75, rp: 0.73, suite: "pfeppfoepfpqefpefoppfep", but: { f: 4, p: 9 },
      regle: ["À chaque fourche, prenez le côté du symbole demandé en haut.", "Les enzymes grignotent la dose : attirez-les, puis esquivez."] },
    { court: "le cœur", titre: "Les valves du cœur", objectif: "Passer 8 valves et 8 portes", nouveau: "Les valves battent : visez leur ouverture", lieu: "coeur", R: 2.3, v: 12.4, ec: 1.3, vir: 0.8, rp: 0.75, suite: "vpvqvopvpvevpqvovpvpvqvpv", but: { v: 8, p: 8 },
      regle: ["La valve ne se ferme jamais tout à fait : visez son ouverture.", "Au milieu on accélère, au bord on retient : choisissez l'instant."] },
    { court: "la nuit", titre: "Le capillaire de nuit", objectif: "Passer 15 portes à la lueur du phare", nouveau: "Plus de lumière : le phare suit votre gélule", lieu: "nuit", R: 1.95, v: 12.6, ec: 1.26, vir: 1.1, rp: 0.72, suite: "ppqopoqpeqpoqipqoepqopqpoqp", but: { p: 15 },
      regle: ["Le plus fin des vaisseaux, tous feux éteints.", "Le phare éclaire où vous allez ; les portes luisent à peine."] },
    { court: "la cible", titre: "La cible", objectif: "Poser 7 doses sur le récepteur demandé", nouveau: "Clé et serrure : ouvrez devant le bon récepteur", lieu: "cible", R: 2.4, v: 12.8, ec: 1.3, vir: 0.85, rp: 0.74, suite: "prqorvprefrpvrqorvrpfrvrp", but: { d: 7 },
      regle: ["Trois récepteurs sur la paroi, un seul porte votre symbole.", "Approchez-vous de lui, puis ouvrez dans l'anneau."] },
  ];
  const DUREE = { p: 1, q: 1.05, z: 1.35, l: 1.3, o: 1, w: 1.25, g: 1.1, i: 1.1, c: 0, k: 0, t: 3.4, e: 1.3, f: 2.7, v: 1.15, r: 1.6, "-": 1 };
  // Après la cible, la tournée recommence, plus serrée : une étape sur cinq vient d'un autre lieu, les portes se resserrent, l'allure monte.
  const tour = n => {
    n = Math.max(0, n | 0); if (n < NIV.length) return Object.assign({ n }, NIV[n]);
    const m = n - NIV.length, B0 = NIV[1 + m % 9], k = 2 + Math.floor(m / 9), h = hasard(n * 977 + 5), u = m + 2, T = Object.assign({ n }, B0); delete T.nouveau;
    T.titre = "Prise n° " + k + " : " + B0.court; T.v = Math.min(20, B0.v * 0.35 + 12.8 * 0.65 + 0.42 * u); T.ec = Math.max(0.74, 1.26 - 0.044 * u); T.rp = Math.max(0.4, 0.74 - 0.034 * u); T.dur = Math.min(2, 1.15 + 0.05 * u);
    const autres = B0.lieu === "estomac" ? "gqow" : "voqwei"; T.suite = B0.suite.split("").map(c => c === "p" && h() < 0.4 ? "q" : c === "o" && h() < 0.4 ? autres[Math.floor(h() * autres.length)] : c).join("");
    // L'objectif monte sans jamais demander plus de 92 % de ce que le tracé propose : il reste à portée.
    const dispo = c => T.suite.split("").filter(x => ({ p: "pq", d: "zr", w: "w", t: "t", f: "f", v: "v" })[c].includes(x)).length;
    T.but = {}; for (const c in B0.but) T.but[c] = c === "e" ? 65 : Math.min(B0.but[c] + (c === "p" ? 2 : 1) + Math.floor(m / 5), Math.floor(dispo(c) * Math.min(0.92, 0.84 + 0.01 * m)));
    T.nouveau = m % 3 === 0 ? ["Même ordonnance, posologie corsée", "Des surprises venues d'autres lieux", "Portes plus étroites, allure plus vive"][Math.floor(m / 3) % 3] : undefined; if (!T.nouveau) delete T.nouveau;
    T.objectif = phrase(T.but); return T;
  };
  const MOTS = { p: ["porte", "portes"], d: ["dose", "doses"], w: ["vague", "vagues"], t: ["porteur", "porteurs"], f: ["fourche", "fourches"], v: ["valve", "valves"] };
  const phrase = b => { const L = Object.keys(b).filter(c => c !== "e").map(c => pl(b[c], MOTS[c][0], MOTS[c][1])); return "Réussir " + L.join(" et ") + (b.e ? ", enveloppe à " + b.e + " %" : ""); };

  // Le tracé : courbure en chaque demi-unité, intégrée deux fois. L'axe n'est qu'une affaire d'image ; les règles se jouent dans la section.
  const DS = 0.5;
  function tracer(T, L, h, forks) {
    const m = Math.ceil((L + 140) / DS), A = { k: [new Float64Array(m), new Float64Array(m)], c: [new Float64Array(m), new Float64Array(m)], p: [new Float64Array(m), new Float64Array(m)], m };
    for (let a = 0; a < 2; a++) {
      const w1 = 0.045 + h() * 0.02, w2 = 0.098 + h() * 0.03, f1 = h() * 6.3, f2 = h() * 6.3, amp = 0.03 * T.vir * (a ? 0.62 : 1);
      for (let i = 1; i < m; i++) { const s = i * DS; let e = doux((s - 14) / 20); for (const f of forks) if (s > f.m - 26 && s < f.m + 20) e *= 0.25; A.k[a][i] = amp * e * (0.7 * Math.sin(w1 * s + f1) + 0.5 * Math.sin(w2 * s + f2)); A.p[a][i] = A.p[a][i - 1] + A.k[a][i] * DS; A.c[a][i] = A.c[a][i - 1] + A.p[a][i - 1] * DS + A.k[a][i] * DS * DS / 2; }
    }
    return A;
  }
  const lire = (X, s) => { const u = borne(s / DS, 0, X.length - 1.001), i = Math.floor(u); return X[i] + (X[i + 1] - X[i]) * (u - i); };

  // La fourche : à u unités du départ de l'écart, chaque branche s'est éloignée de E(u) de l'axe commun. À DEC, le choix est fait.
  const ECART = (R, u) => u <= 0 ? 0 : u < 12 ? R * 1.5 * u * u / 144 : R * 1.5 + R * 0.25 * (u - 12), PENTE = (R, u) => u <= 0 ? 0 : u < 12 ? R * 1.5 * u / 72 : R * 0.25, DEC = 9.3;
  const SYMB = ["rond", "triangle", "carre", "etoile"];

  // Le lac acide de l'estomac : hauteur de sa surface sous la gélule.
  const lac = (s, d) => s.T.lieu !== "estomac" ? -99 : -1.5 + 0.34 * Math.sin(d * 0.21 - s.t * 1.1) + 0.2 * Math.sin(d * 0.093 + s.t * 0.7) + 0.35 * Math.sin(d * 0.03 + 1);
  const LACMAX = -0.62;

  function semer(T, h) {
    const E = [], RR = T.R, dur = T.dur || 1; let d = 26, px = 0, py = 0.1; const bas = T.lieu === "estomac" ? LACMAX + 0.55 : -99, courants = [];
    // Le point suivant du passage ouvert : assez loin du précédent pour qu'on se déplace, assez près pour qu'on y arrive, toujours dans le conduit.
    const point = (rmax, loin, pres) => { for (let i = 0; i < 80; i++) { const a = h() * 6.283, r = Math.sqrt(0.12 + 0.88 * h()) * rmax, x = r * Math.cos(a), y = r * Math.sin(a), e = hyp(x - px, y - py); if (y < bas || e < loin * (1 - i / 90) || e > pres) continue; if (r < 0.62 && h() < 0.8) continue; px = x; py = y; return [x, y]; } px *= 0.5; py = Math.max(bas, py * 0.5); return [px, py]; };
    const S = T.suite.split(""), balle = (m, x, y, r, f, o) => Object.assign({ g: "b", m, x, y, r, f, dg: 16 * dur }, o);
    S.forEach((c, i) => {
      const L = T.v * T.ec * DUREE[c], m = d + L * 0.5; d += L; const large = RR - REG.RC - 0.12;
      if (c === "p" || c === "q") { const [x, y] = point(Math.min(large, RR - T.rp - 0.06), 0.95, 2.5), o = { g: "p", m, x, y, r: T.rp, ax: 0, ay: 0, w: 0, f: 0 }; if (c === "q") { const a = T.lieu === "estomac" ? 0 : h() * 3.14, k = Math.min(0.5, 0.26 + 0.02 * T.n); o.ax = k * Math.cos(a); o.ay = k * Math.sin(a); o.w = 1.9 + 0.05 * Math.min(10, T.n); o.f = h() * 6.3; const e = (RR - T.rp - 0.05 - k) / Math.max(0.01, hyp(x, y)); if (e < 1) { o.x = px = x * e; o.y = py = y * e; } } E.push(o); }
      else if (c === "z" || c === "l") { const l = T.v * (T.lieu === "jeju" ? 0.54 : 0.95) / Math.sqrt(dur); E.push({ g: "z", m: m - l / 2, a: m - l / 2, b: m + l / 2, c: m, ok: c === "z", ph: c === "z" ? (T.lieu === "verre" ? 0 : (58 + Math.floor(h() * 8)) / 10) : T.lieu === "estomac" ? (15 + Math.floor(h() * 10)) / 10 : (30 + Math.floor(h() * 18)) / 10 }); }
      else if (c === "r") { const l = T.v * 0.95 / Math.sqrt(dur), a0 = h() * 6.283, y = Math.floor(h() * 3), o = Math.floor(h() * 4), rec = [0, 1, 2].map(j => ({ th: a0 + j * 2.094, s: SYMB[(o + j) % 4] })), th = rec[y].th, rr = RR * 0.55; px = rr * Math.cos(th); py = rr * Math.sin(th); E.push({ g: "z", m: m - l / 2, a: m - l / 2, b: m + l / 2, c: m, ok: true, rec, bon: y, x: px, y: py }); }
      else if (c === "o") {
        // Des globules (ou des billes, dans le tube) posés autour du passage, jamais dessus.
        const [x, y] = point(large - 0.15, 1.1, 2.4), nb = T.n < 3 ? 2 : 3 + (T.n > 7 ? 1 : 0), mis = []; for (let j = 0, e = 0; j < nb && e < 60; e++) { const r = 0.5 + h() * 0.22, a = h() * 6.283, q = Math.sqrt(h()) * (RR - r * 0.8), X = q * Math.cos(a), Z = q * Math.sin(a); if (hyp(X - x, Z - y) < r + REG.RC + 0.3 || mis.some(k => hyp(k[0] - X, k[1] - Z) < k[2] + r - 0.05)) continue; mis.push([X, Z, r]); j++; E.push(balle(m + (h() - 0.5) * 1.2, X, Z, r, 0.4, { k: "globule", px: x, py: y, tr: h() * 6.3, te: Math.floor(h() * 4) })); }
      }
      else if (c === "w") { const [x, y] = point(RR * 0.5, 0.7, 2.2); E.push({ g: "w", m, x, y, r: Math.max(0.72, 0.95 - 0.02 * T.n), f: 0.45 }); }
      else if (c === "g") { const [x, y] = point(large, 1.1, 2.6), nb = 2 + (T.n > 9 ? 1 : 0); for (let j = 0, e = 0; j < nb && e < 60; e++) { const r = 0.36, a = h() * 6.283, q = Math.sqrt(h()) * (RR - 0.6), X = q * Math.cos(a), Z = q * Math.sin(a); if (Z < LACMAX + 0.3 || hyp(X - x, Z - y) < r + REG.RC + 0.36) continue; j++; E.push(balle(m + (h() - 0.5) * 1.5, X, Z, r, 0, { k: "goutte", chute: 0.2, px: x, py: y, dg: 13 * dur })); } }
      else if (c === "i") {
        const [x, y] = point(large - 0.25, 0.9, 2.1), nb = 6; for (let j = 0; j < nb; j++) { const th = (j + h() * 0.6) * 6.283 / nb, rv = 0.17; let l = 0.75 + h() * 1.1; const ok = l => { for (let u = 0; u <= 1; u += 0.1) { const q = RR - l * u; if (hyp(q * Math.cos(th) - x, q * Math.sin(th) - y) < rv + REG.RC + 0.42) return false; } return true; }; while (l > 0.35 && !ok(l)) l -= 0.1; if (!ok(l)) continue; E.push({ g: "i", m: m + (h() - 0.5) * 1.6, th, l, r: rv, f: h() * 6.3, px: x, py: y, dg: 11 * dur }); }
      }
      else if (c === "c" || c === "k") { const n2 = (T.v * T.ec) * 2, a = Math.floor(h() * 4) * 1.5708 + 0.4; courants.push({ g: "c", m: d, a: d, b: d + n2, ang: a, k: c === "k", f: c === "k" ? 0.25 : 0.62 }); }
      else if (c === "t") { px *= 0.4; py *= 0.4; const a = d - L + T.v * 0.7, b = d - T.v * 0.5; E.push({ g: "t", m: a, a, b, w: 0.2 + h() * 0.05, w2: 0.13 + h() * 0.04, f: h() * 6.3, f2: h() * 6.3, q: RR - 1.15, suivi: 0 }); }
      else if (c === "e") { const [x, y] = point(large - 0.1, 1.3, 2.4), a = h() * 6.283; E.push(balle(m, Math.cos(a) * (RR - 0.5), Math.sin(a) * (RR - 0.5), 0.42, -0.12, { k: "enzyme", px: x, py: y, dg: 15 * dur })); }
      else if (c === "v") { const [x, y] = point(RR * 0.42, 0.25, 1.9); E.push({ g: "v", m, x, y, a0: Math.max(0.46, 0.66 - 0.012 * T.n), a1: 1.35, per: 1.05, f: h() }); }
      else if (c === "f") { const s0 = m - 10, ax = h() < 0.6 ? 0 : h() < 0.5 ? 1.5708 : h() < 0.5 ? 0.7 : -0.7, o = Math.floor(h() * 4), bon = h() < 0.5 ? -1 : 1; px = bon * Math.cos(ax) * 0.8; py = bon * Math.sin(ax) * 0.8; E.push({ g: "f", m: s0, ax, cx: Math.cos(ax), cy: Math.sin(ax), bon, sy: [SYMB[o], SYMB[(o + 1 + Math.floor(h() * 3)) % 4]], x: px * 1.6, y: py * 1.6 }); px = 0; py = 0; }
    });
    for (const c of courants) E.push(c); E.sort((a, b) => a.m - b.m); return { E, L: d + 16 };
  }
  // Ce que rapporte un élément réussi au mieux, avant élan.
  const VAL = e => e.g === "p" ? REG.porte + REG.centre : e.g === "z" ? (e.ok ? REG.parfaite : 0) : e.g === "w" ? REG.vague : e.g === "v" ? REG.valve + REG.grande : e.g === "f" ? REG.bon : e.g === "t" ? REG.sillage * 2.6 : e.g === "b" ? REG.frole * 0.4 : 0;

  function creer(n, graine) {
    const T = tour(n), h = hasard((graine || 1) * 7919 + n * 31), { E, L } = semer(T, h), F = E.filter(e => e.g === "f"), axe = tracer(T, L, h, F); let mx = 60, i = 0; for (const e of E) { const v = VAL(e); if (v) { mx += v * (1 + REG.elan * Math.min(5, Math.floor(i / 3))); if (e.g !== "b") i++; } }
    // Le bonus ne part qu'au-dessus de ce que donne l'objectif tout juste atteint.
    const b = T.but, zero = (b.p || 0) * REG.porte + (b.d || 0) * REG.juste + (b.w || 0) * REG.vague + (b.v || 0) * REG.valve + (b.f || 0) * REG.bon + (b.t || 0) * REG.sillage * 1.4;
    return { n, T, E, L, axe, zero, mx, t: 0, d: 0, v: T.v * 0.6, x: 0, y: 0.1, vx: 0, vy: 0, tx: 0, ty: 0.1, env: 100, chaine: 0, elan: 0, brut: 0, eu: { p: 0, d: 0, w: 0, t: 0, f: 0, v: 0 }, inv: 0, attente: 0, boost: 0, coup: 0, ouvre: -9, i0: 0, four: null, sillage: 0, phase: "fiche", tp: 0, fini: false, reussi: false, stats: { portes: 0, centres: 0, doses: 0, parfaites: 0, froles: 0, serie: 0 }, evt: [], msg: "", msgT: -9, msgC: 0, chocs: 0 };
  }
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c || 0; };
  function gagne(s, v, suite) { s.brut += v * (1 + REG.elan * s.elan); if (suite) { s.chaine++; s.stats.serie = Math.max(s.stats.serie, s.chaine); s.elan = Math.min(5, Math.floor(s.chaine / 3)); } }
  const casse = (s, tout) => { s.chaine = tout ? 0 : Math.floor(s.chaine / 2); s.elan = Math.min(5, Math.floor(s.chaine / 3)); };
  function choc(s, dg, m) { if (s.inv > 0) return false; s.env = Math.max(0, s.env - dg); s.inv = REG.inv; s.coup = 0.7; s.chocs++; casse(s, 1); s.evt.push(["choc", s.x, s.y]); dire(s, m || "Choc !", -1); return true; }
  // Place d'un élément mobile quand la gélule est à d : tout est réglé sur la rencontre, le passage prévu reste donc ouvert.
  const ou = (e, s) => { const a = e.m - s.d; if (e.g === "p") return [e.x + e.ax * Math.sin(e.w * s.t + e.f), e.y + e.ay * Math.sin(e.w * s.t + e.f)]; if (e.k === "goutte") return [e.x, Math.min(s.T.R - 0.2, e.y + a * e.chute)]; return [e.x, e.y]; };
  const loin = (e, s) => e.f && (e.g === "b" || e.g === "w") ? e.m - (e.m - s.d) * e.f : e.m; // distance où l'on voit l'élément
  const ouverture = (e, t) => { const u = ((t / e.per + e.f) % 1 + 1) % 1, k = u < 0.55 ? Math.sin(Math.PI * u / 0.55) : 0; return e.a0 + (e.a1 - e.a0) * doux(k * 1.15); };
  const porteur = (e, d) => [e.q * 0.8 * Math.sin(e.w * (d - e.a) * 1.0 + e.f), e.q * 0.62 * Math.sin(e.w2 * (d - e.a) * 1.0 + e.f2)];
  const zoneIci = (s, d) => s.E.find(e => e.g === "z" && !e.fait && d >= e.a - 0.4 && d <= e.b + 0.4);
  // Ouvrir la gélule. d0 : où elle était quand le doigt s'est posé (le geste n'est reconnu qu'au lever).
  function ouvrir(s, d0) {
    if (s.phase === "fiche") { if (s.tp > 0.6) partir(s); return false; } if (s.phase !== "vol" || s.attente > 0) return false; const d = d0 === undefined ? s.d : d0, z = zoneIci(s, d); s.attente = REG.tap; s.ouvre = s.t;
    if (z && z.ok) {
      z.fait = true; if (z.rec) { const a = Math.atan2(s.y, s.x), e = Math.abs(Math.atan2(Math.sin(a - z.rec[z.bon].th), Math.cos(a - z.rec[z.bon].th))); if (e > 0.8 || hyp(s.x, s.y) < s.T.R * 0.24) { z.rate = true; casse(s); s.env = Math.max(0, s.env - 5); dire(s, "Mauvais récepteur", -1); s.evt.push(["perdu", s.x, s.y]); return false; } }
      const q = Math.abs(d - z.c) / ((z.b - z.a) / 2); z.q = q; s.eu.d++; s.stats.doses++; const mot = s.T.lieu === "verre"; if (q < 0.3) { gagne(s, REG.parfaite, 1); s.stats.parfaites++; dire(s, mot ? "Remplie au milligramme !" : "Dose parfaite !", 1); s.evt.push(["parfaite", s.x, s.y]); } else { gagne(s, mel(REG.juste * 1.4, REG.juste, borne(q, 0, 1)), 1); dire(s, mot ? "Remplie" : d < z.c ? "Dose juste, un peu tôt" : "Dose juste, un peu tard", 1); s.evt.push(["dose", s.x, s.y]); } return true;
    }
    const acide = s.T.lieu === "estomac"; casse(s, acide); s.env = Math.max(0, s.env - (z || acide ? 16 : 7)); if (z) z.fait = true; dire(s, z ? "Trop acide pour ouvrir !" : acide ? "On n'ouvre rien ici !" : "Dose à côté", -1); s.evt.push([z || acide ? "acide" : "perdu", s.x, s.y]); return false;
  }
  const partir = s => { s.phase = "pret"; s.tp = 0; s.evt.push(["pret"]); };
  function arreter(s, m) { s.fini = true; s.phase = "fin"; s.reussi = !!s.arrivee && Object.keys(s.T.but).every(k => (k === "e" ? s.env : s.eu[k]) >= s.T.but[k]); s.motif = m; s.evt.push(["fin"]); }

  // Un petit pas de temps fixe.
  function petit(s, dt) {
    const T = s.T, RR = T.R; s.t += dt; s.tp += dt;
    if (s.phase === "pret") { s.d += s.v * 0.55 * dt; if (s.tp > 1.5) { s.phase = "vol"; s.evt.push(["go"]); } suivre(s, dt, RR); return; }
    if (s.phase !== "vol") return;
    s.inv = Math.max(0, s.inv - dt); s.attente = Math.max(0, s.attente - dt); s.boost = Math.max(0, s.boost - dt); s.coup = Math.max(0, s.coup - dt); const d = s.d;
    // Les courants et le sillage.
    let cx = 0, cy = 0, kv = 1; s.courant = null; s.tire = false;
    for (let i = s.i0; i < s.E.length; i++) {
      const e = s.E[i], a = e.m - d; if (a > 40) break;
      if (e.g === "c" && d > e.a && d < e.b) { const w = doux(Math.min(d - e.a, e.b - d) / 4); s.courant = e; cx += Math.cos(e.ang) * e.f * w; cy += Math.sin(e.ang) * e.f * w; if (e.k) { const q = (s.x * Math.cos(e.ang) + s.y * Math.sin(e.ang)) / RR; kv *= q > 0.05 ? mel(1, 0.62, w) : mel(1, 1.16, w); s.contre = q > 0.05; } }
      else if (e.g === "t" && d > e.a - 6 && d < e.b) { const q = porteur(e, d), l = hyp(q[0] - s.x, q[1] - s.y); if (d > e.a && l < 0.62) { s.tire = true; e.suivi += dt; kv *= 1.12; s.brut += REG.sillage * dt * (1 + REG.elan * s.elan); } }
      else if (e.k === "enzyme" && !e.fait && a < 26 && a > s.v * 0.6) { const l = hyp(s.x - e.x, s.y - e.y) || 1, q = Math.min(l, 1.5 * dt); e.x += (s.x - e.x) / l * q; e.y += (s.y - e.y) / l * q; }
    }
    // Le milieu file, le bord traîne ; l'élan accélère ; un choc freine sans jamais arrêter.
    const q = hyp(s.x, s.y) / RR, battement = T.lieu === "coeur" ? 1 + 0.12 * Math.max(0, Math.sin(s.t * 6.283 / 1.05)) : 1, but = T.v * (1.08 - 0.2 * q * q) * (1 + REG.vitesse * s.elan) * kv * battement * (s.boost > 0 ? 1.2 : 1) * (s.coup > 0 ? 0.6 : 1); s.v += (but - s.v) * Math.min(1, 4 * dt); s.d += s.v * dt; suivre(s, dt, RR, cx, cy);
    // Le lac acide.
    const la = lac(s, s.d); s.brule = s.y - REG.RC * 0.55 < la; if (s.brule) { s.env = Math.max(0, s.env - 13 * dt); if (s.t - (s.brT || -9) > 0.35) { s.brT = s.t; s.evt.push(["brule", s.x, s.y]); casse(s); dire(s, "L'acide attaque l'enveloppe", -1); } }
    // Les rencontres.
    for (let i = s.i0; i < s.E.length; i++) {
      const e = s.E[i], a = e.m - s.d; if (a > 3) break;
      if (e.g === "p" && !e.fait && a <= 0) { const p = ou(e, s), l = hyp(p[0] - s.x, p[1] - s.y); e.fait = true; e.te = s.t; if (l < e.r) { e.ok = true; s.eu.p++; s.stats.portes++; const c = l < e.r * 0.36; if (c) { s.stats.centres++; } e.pc = c; gagne(s, REG.porte + (c ? REG.centre : 0), 1); s.evt.push([c ? "centre" : "porte", p[0], p[1]]); if (c && s.chaine % 3 === 0) dire(s, "Plein centre", 1); } else { casse(s); s.evt.push(["ratee"]); } }
      else if (e.g === "b" && !e.fait) { const z = 0.16 + e.r * 0.45; if (Math.abs(a) < z) { const p = ou(e, s), l = hyp(p[0] - s.x, p[1] - s.y) - e.r - REG.RC * 0.86; e.min = Math.min(e.min === undefined ? 9 : e.min, l); if (l < 0) { e.fait = e.touche = true; choc(s, e.dg, e.k === "goutte" ? "Goutte d'acide !" : e.k === "enzyme" ? "Une enzyme a grignoté !" : "Choc !"); } } else if (a < -z) { e.fait = true; if (e.min < REG.frolement) { s.stats.froles++; gagne(s, REG.frole, 0); s.evt.push(["frole", s.x, s.y]); } } }
      else if (e.g === "i" && !e.fait) { if (Math.abs(a) < 0.34) { const l = villus(e, s, s.x, s.y) - e.r - REG.RC * 0.84; e.min = Math.min(e.min === undefined ? 9 : e.min, l); if (l < 0) { e.fait = e.touche = true; choc(s, e.dg, "Villosité touchée"); } } else if (a < 0) { e.fait = true; if (e.min < REG.frolement * 0.7) { s.stats.froles++; gagne(s, REG.frole, 0); s.evt.push(["frole", s.x, s.y]); } } }
      else if (e.g === "w" && !e.fait && a <= 0.9) { const l = hyp(e.x - s.x, e.y - s.y); e.fait = true; e.te = s.t; if (l < e.r - 0.12) { e.ok = true; s.eu.w++; s.boost = 1.1; gagne(s, REG.vague, 1); s.evt.push(["vague", s.x, s.y]); dire(s, "Vague surfée", 1); } else { choc(s, 12 * (T.dur || 1), "Contre la vague"); } }
      else if (e.g === "v" && !e.fait && a <= 0) { const o = ouverture(e, s.t), l = hyp(e.x - s.x, e.y - s.y) + REG.RC * 0.8; e.fait = true; e.te = s.t; if (l < o) { e.ok = true; s.eu.v++; const g = o > e.a1 * 0.72; gagne(s, REG.valve + (g ? REG.grande : 0), 1); s.evt.push(["valve", s.x, s.y]); dire(s, g ? "Grande ouverte !" : "De justesse", 1); } else choc(s, 14 * (T.dur || 1), "Contre la valve"); }
      else if (e.g === "z" && !e.fait && s.d > e.b + 0.4) { e.fait = true; if (e.ok) { e.passe = true; casse(s); s.evt.push(["ratee"]); dire(s, "Zone passée", 0); } }
      else if (e.g === "t" && !e.fait && s.d > e.b) { e.fait = true; if (e.suivi > (e.b - e.a) / T.v * 0.42) { e.ok = true; s.eu.t++; gagne(s, 6, 1); dire(s, "Beau sillage !", 1); s.evt.push(["porteur", s.x, s.y]); } else { casse(s); dire(s, "Porteur perdu", 0); } }
      else if (e.g === "f" && !e.fait && !s.four && a <= 0) { s.four = { e, cote: 0 }; }
      if (i === s.i0 && a < -16 && (e.fait || e.g === "c" && s.d > e.b) && s.four?.e !== e) s.i0++;
    }
    if (s.four && s.d - s.four.e.m > 36) s.four = null;
    if (s.env <= 0) return arreter(s, "vide"); if (s.d >= s.L) { s.arrivee = true; s.brut += 60 * s.env / 100; arreter(s, "bout"); }
  }
  // Distance de la gélule à une villosité, tige souple partant de la paroi.
  const villus = (e, s, x, y) => { const an = e.th + 0.09 * Math.sin(s.t * 1.7 + e.f), c = Math.cos(an), n = Math.sin(an), u = borne(x * c + y * n, s.T.R - e.l, s.T.R); return hyp(x - c * u, y - n * u); };
  function suivre(s, dt, RR, cx, cy) {
    const F = s.four, e = F && F.e, u = e ? s.d - e.m : 0, m = RR - REG.RC; let ex = e && !F.cote ? ECART(RR, u) : 0;
    // La place demandée reste dans le conduit (dans l'une des deux branches, avant le choix).
    const garde = (x, y) => { if (!ex) { const r = hyp(x, y); return r > m ? [x * m / r, y * m / r] : [x, y]; } const p = x * e.cx + y * e.cy, sg = p < 0 ? -1 : 1, X = x - sg * ex * e.cx, Y1 = y - sg * ex * e.cy, r = hyp(X, Y1); return r > m ? [sg * ex * e.cx + X * m / r, sg * ex * e.cy + Y1 * m / r] : [x, y]; };
    [s.tx, s.ty] = garde(s.tx, s.ty); const bx = s.tx + (cx || 0), by = s.ty + (cy || 0); s.vx += ((bx - s.x) * REG.ressort - s.vx * REG.frein) * dt; s.vy += ((by - s.y) * REG.ressort - s.vy * REG.frein) * dt; const q = hyp(s.vx, s.vy); if (q > REG.vlat) { s.vx *= REG.vlat / q; s.vy *= REG.vlat / q; }
    s.x += s.vx * dt; s.y += s.vy * dt; [s.x, s.y] = garde(s.x, s.y);
    if (e && !F.cote && u >= DEC) { const p = s.x * e.cx + s.y * e.cy; F.cote = p < 0 ? -1 : 1; ex = ECART(RR, u); s.x -= F.cote * ex * e.cx; s.y -= F.cote * ex * e.cy; s.tx = borne(s.tx - F.cote * ex * e.cx, -m, m); s.ty = borne(s.ty - F.cote * ex * e.cy, -m, m); e.fait = true; e.te = s.t; s.evt.push(["choix", F.cote]); if (F.cote === e.bon) { e.ok = true; s.eu.f++; gagne(s, REG.bon, 1); dire(s, "Bon embranchement", 1); s.evt.push(["bon"]); } else { casse(s, 1); s.env = Math.max(0, s.env - 9); dire(s, "Détour : mauvais symbole", -1); s.evt.push(["ratee"]); } }
  }
  function pas(s, dt) { s.reste = (s.reste || 0) + Math.min(dt, 0.25); while (s.reste >= PAS && !s.fini) { s.reste -= PAS; petit(s, PAS); } if (s.fini) s.reste = 0; }
  // Points : l'objectif tout juste atteint vaut la base du niveau ; le reste vient des gestes soignés, multipliés par l'élan.
  function avancement(s) { const b = s.T.but, L = Object.keys(b).filter(k => k !== "e").map(k => Math.min(1, s.eu[k] / b[k])); L.push(Math.min(1, s.d / s.L)); return L.reduce((a, c) => a + c, 0) / L.length; }
  const score = s => { const c = 1 + s.n / 2, p = s.arrivee && s.reussi ? 1 : Math.min(0.99, avancement(s)), b = 2000 * Math.pow(borne((s.brut - s.zero) / (s.mx * REG_MX - s.zero), 0, 1), 1.35); s.pt = Math.max(s.pt || 0, Math.round(c * p * (1000 + b) / 10) * 10); return Math.min(s.pt, 3000 * c); };
  const REG_MX = 1.04;
  /* ================= Le dessin ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "arcade/jeux/";
  const rgb = (c, a) => a === undefined ? "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")" : "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")", melR = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)];
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // brume, dens : couleur et densité du lointain ; amb : lumière ambiante ; tete : lumière portée par la gélule ; feu, pas : les lampes qui défilent ;
  // brille : reflet mouillé ; a, b, j : creux, bosse et détail de la matière ; grain : poussières ; profil : ondulation du conduit.
  const LIEUX = {
    verre: { brume: [30, 26, 92], dens: 0.021, amb: [0.52, 0.55, 0.74], tete: [0.62, 0.58, 0.54], feu: [0.95, 0.7, 0.42], pas: 13, brille: [255, 246, 226], grain: [255, 240, 205], profil: 0 },
    oeso: { brume: [104, 22, 96], dens: 0.027, amb: [0.4, 0.36, 0.44], tete: [0.66, 0.6, 0.58], feu: [0.5, 0.3, 0.42], pas: 15, brille: [255, 226, 214], grain: [255, 255, 255], profil: 0.05, per: 5.2 },
    estomac: { brume: [92, 26, 98], dens: 0.019, amb: [0.5, 0.42, 0.52], tete: [0.8, 0.72, 0.6], feu: [0.62, 0.86, 0.22], pas: 18, brille: [240, 255, 170], grain: [222, 255, 120], profil: 0.09, per: 11 },
    duo: { brume: [150, 58, 30], dens: 0.026, amb: [0.56, 0.48, 0.4], tete: [0.95, 0.86, 0.66], feu: [0.72, 0.62, 0.16], pas: 14, brille: [255, 244, 190], grain: [255, 232, 130], profil: 0.07, per: 3.4 },
    jeju: { brume: [98, 36, 128], dens: 0.027, amb: [0.55, 0.48, 0.6], tete: [0.95, 0.8, 0.82], feu: [0.5, 0.42, 0.9], pas: 14, brille: [255, 230, 250], grain: [255, 214, 240], profil: 0.05, per: 6 },
    porte: { brume: [40, 24, 118], dens: 0.024, amb: [0.5, 0.48, 0.72], tete: [0.95, 0.84, 0.72], feu: [1, 0.62, 0.22], pas: 16, brille: [255, 222, 170], grain: [255, 206, 120], profil: 0.03, per: 9 },
    foie: { brume: [84, 26, 20], dens: 0.026, amb: [0.52, 0.44, 0.42], tete: [1, 0.86, 0.7], feu: [1, 0.66, 0.2], pas: 12, brille: [255, 214, 120], grain: [255, 214, 130], profil: 0.05, per: 7 },
    coeur: { brume: [84, 8, 86], dens: 0.024, amb: [0.5, 0.36, 0.46], tete: [1, 0.8, 0.68], feu: [1.05, 0.46, 0.32], pas: 13, brille: [255, 214, 190], grain: [255, 196, 150], profil: 0.08, per: 8 },
    nuit: { brume: [4, 5, 26], dens: 0.05, amb: [0.07, 0.08, 0.17], tete: [1.5, 1.36, 1.05], feu: [0, 0, 0], pas: 16, brille: [40, 210, 205], grain: [150, 235, 255], profil: 0.03, per: 5, noir: 1 },
    cible: { brume: [10, 66, 98], dens: 0.021, amb: [0.52, 0.62, 0.7], tete: [0.86, 0.84, 0.72], feu: [1, 0.76, 0.3], pas: 15, brille: [255, 232, 150], grain: [190, 255, 240], profil: 0.06, per: 9 },
  };
  /* --- Les matières : une hauteur et une couleur par point, l'éclairage du relief cuit dedans, puis des réductions séparées en largeur et en longueur --- */
  const TN = 512, PERS = 12, MAT = {}, LV = 6, IP = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125, 0.015625, 0.0078125], mul = Math.imul;
  function bruits(g0) {
    const G0 = new Float32Array(4096), h = hasard(g0); for (let i = 0; i < 4096; i++) G0[i] = h(); const k = (x, y) => G0[(x * 73 + y * 1021 + (x * y) * 7) & 4095];
    const b = (u, v, pu, pv) => { u *= pu; v *= pv; const x = Math.floor(u), y = Math.floor(v), a = u - x, c = v - y, A = a * a * (3 - 2 * a), D = c * c * (3 - 2 * c), x0 = (x % pu + pu) % pu, x1 = (x0 + 1) % pu, y0 = (y % pv + pv) % pv, y1 = (y0 + 1) % pv; const p = k(x0, y0), q = k(x0, y1); return p + (k(x1, y0) - p) * A + (q + (k(x1, y1) - q) * A - p - (k(x1, y0) - p) * A) * D; };
    // Cellules : distance au plus proche germe et écart au second (les joints).
    const R2 = [0, 0, 0], cel = (u, v, pu, pv, ord) => { u *= pu; v *= pv; const x = Math.floor(u), y = Math.floor(v); let d1 = 9, d2 = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = ((x + i) % pu + pu) % pu, Z = ((y + j) % pv + pv) % pv, a = x + i + 0.5 + (k(X, Z) - 0.5) * ord + (ord < 0.4 && (y + j) % 2 ? 0.5 : 0) - u, c = y + j + 0.5 + (k(X + 57, Z + 31) - 0.5) * ord - v, d = a * a + c * c; if (d < d1) { d2 = d1; d1 = d; id = k(X + 11, Z + 5); } else if (d < d2) d2 = d; } R2[0] = Math.sqrt(d1); R2[1] = Math.sqrt(d2) - R2[0]; R2[2] = id; return R2; };
    return { b, cel, f: (u, v, pu, pv) => b(u, v, pu, pv) * 0.55 + b(u, v, pu * 2, pv * 2) * 0.28 + b(u, v, pu * 4, pv * 4) * 0.17 };
  }
  // Chaque lieu rend [hauteur 0 à 1, rouge, vert, bleu, brillance].
  const PI2 = 6.2832, ton = (a, b, u, k) => { const w = borne(u, 0, 1); return [(a[0] + (b[0] - a[0]) * w) * k, (a[1] + (b[1] - a[1]) * w) * k, (a[2] + (b[2] - a[2]) * w) * k]; };
  const PEAUX = {
    verre: (u, v, B1) => {
      const q = v * 3 % 1, bague = q < 0.07 || q > 0.988, rail = Math.abs((u * 8 + 0.5) % 1 - 0.5) < 0.022; if (bague) { const e = q > 0.988 ? 0 : q / 0.07, k = 0.55 + 0.55 * Math.sin(3.14 * borne(e, 0.02, 1)), bo = Math.hypot(((u * 24) % 1 - 0.5) * 1.1, (e - 0.5) * 1.2) < 0.2; return [bo ? 1 : 0.8, 206 * k, 200 * k, 238 * k, bo ? 1 : 0.8]; }
      if (rail) return [0.7, 236, 176, 84, 0.9]; const l = B1.f(u, v, 6, 5), m = B1.f(u + 0.3, v, 9, 7), c = B1.cel(u, v, 12, 9, 0.9), bok = doux((0.34 - c[0]) * 7) * (c[2] > 0.45 ? 1 : 0), T1 = c[2] > 0.82 ? [255, 176, 96] : c[2] > 0.66 ? [240, 160, 214] : [130, 220, 255], bande = Math.pow(Math.max(0, Math.sin(u * PI2 * 4 + 0.5)), 26) + 0.5 * Math.pow(Math.max(0, Math.sin(u * PI2 * 4 + 1)), 40);
      const x = ton([44, 46, 132], [104, 122, 214], l * 1.3 - 0.1 + m * 0.2, 1); return [0.3, x[0] + bok * T1[0] * 0.55 + bande * 110, x[1] + bok * T1[1] * 0.55 + bande * 118, x[2] + bok * T1[2] * 0.4 + bande * 90, 0.25 + bande * 0.6];
    },
    oeso: (u, v, B1) => { const w = B1.f(u, v, 5, 3) - 0.5, r = Math.abs(Math.sin(PI2 * (u * 5.5 + w * 0.55))), r2 = Math.abs(Math.sin(PI2 * (u * 12 - w * 0.9 + 0.2))), h = 0.72 * Math.pow(r, 0.6) + 0.18 * r2 + 0.1 * B1.b(u, v, 60, 40), x = ton([158, 40, 132], [255, 176, 186], h, 1); return [h, x[0], x[1], x[2], Math.pow(h, 6) * (0.12 + 0.7 * B1.b(u, v, 26, 14))]; },
    estomac: (u, v, B1) => { const w = B1.f(u, v, 4, 4) - 0.5, w2 = B1.f(u + 0.4, v, 5, 5) - 0.5, r = 1 - Math.abs(2 * B1.b(u + w * 0.22, v + w2 * 0.2, 11, 5) - 1), r2 = 1 - Math.abs(2 * B1.b(u + w2 * 0.15, v + w * 0.2, 19, 10) - 1), h = borne(0.68 * Math.pow(r, 1.5) + 0.25 * r2 + 0.07 * B1.b(u, v, 70, 70), 0, 1), x = ton([92, 26, 120], [250, 132, 186], h * 1.1, 1); return [h, x[0], x[1], x[2], Math.pow(h, 4) * (0.35 + B1.b(u, v, 30, 24))]; },
    duo: (u, v, B1) => { const w = B1.f(u, v, 5, 4) - 0.5, r = Math.pow(Math.abs(Math.sin(PI2 * (v * 5 + w * 0.42 + 0.02 * Math.sin(u * PI2 * 3)))), 0.55), c = B1.cel(u, v, 46, 40, 0.8), h = borne(0.7 * r + 0.3 * (0.75 - c[0]), 0, 1), x = ton([166, 58, 46], [255, 186, 104], h, 1); return [h, x[0], x[1], x[2], Math.pow(r, 6) * 0.7 * (0.75 - c[0] * 0.6)]; },
    jeju: (u, v, B1) => { const w = B1.f(u, v, 6, 5) - 0.5, c = B1.cel(u + w * 0.03, v, 34, 30, 0.75), g = Math.pow(Math.abs(Math.sin(PI2 * (v * 3 + w * 0.5))), 0.7), h = borne((0.86 - c[0] * 1.15) * (0.55 + 0.45 * g), 0, 1), x = ton([92, 34, 122], c[2] > 0.5 ? [255, 176, 214] : [244, 150, 226], h * 1.35, 1); return [h, x[0], x[1], x[2], Math.pow(h, 3) * 1.3]; },
    porte: (u, v, B1) => { const w = B1.f(u, v, 5, 4) - 0.5, c = B1.cel(u + w * 0.05, v + w * 0.05, 20, 5, 0.85), j = doux(c[1] * 5), n = B1.f(u, v, 9, 6), h = borne(0.2 + 0.62 * j * (1 - c[0] * 0.5) + 0.2 * n, 0, 1), x = ton([48, 28, 132], c[2] > 0.6 ? [176, 146, 255] : [138, 120, 246], h, 1); return [h, x[0], x[1], x[2], j * Math.pow(1 - c[0], 2) * (0.4 + n)]; },
    foie: (u, v, B1) => { const c = B1.cel(u, v, 14, 12, 0.16), j = doux(c[1] * 4.5), n = B1.f(u, v, 24, 22), h = borne(j * (0.95 - c[0] * 0.8) + 0.1 * n, 0, 1), or = 1 - doux(c[1] * 9), x = ton([118, 40, 34], c[2] > 0.5 ? [240, 134, 84] : [222, 108, 76], h * 1.1 + n * 0.12, 1); return [h, mel(x[0], 255, or * 0.8), mel(x[1], 196, or * 0.75), mel(x[2], 86, or * 0.6), or * 0.8 + 0.35 * Math.pow(h, 5)]; },
    coeur: (u, v, B1) => { const w = B1.f(u, v, 4, 3) - 0.5, w2 = B1.f(u + 0.5, v, 6, 4) - 0.5, r = 1 - Math.abs(Math.sin(PI2 * (u * 4 + w * 1.1 + 0.16 * Math.sin(v * PI2 * 2)))), q = 1 - Math.abs(Math.sin(PI2 * (u * 5 - v * 2 + w2 * 0.9))), h = borne(0.78 * Math.pow(Math.max(r, q * 0.85), 1.1) + 0.18 * B1.b(u, v, 50, 20), 0, 1), x = ton([84, 14, 116], [255, 92, 158], h * 1.2, 1), or = Math.pow(q, 9) * 0.35; return [h, mel(x[0], 255, or), mel(x[1], 190, or), mel(x[2], 110, or), Math.pow(h, 4)]; },
    nuit: (u, v, B1) => { const w = B1.f(u, v, 5, 5) - 0.5, c = B1.cel(u + w * 0.03, v + w * 0.03, 15, 12, 0.7), j = doux(c[1] * 5), n = B1.f(u, v, 30, 28), h = borne(0.25 + 0.6 * j * (1 - c[0] * 0.5) + 0.15 * n, 0, 1), x = ton([52, 46, 128], [146, 138, 238], h, 1), l = 1 - doux(c[1] * 11); return [h, x[0], x[1], x[2], l * (0.3 + 0.7 * c[2]) + (c[2] > 0.86 ? doux((0.14 - c[0]) * 12) : 0)]; },
    cible: (u, v, B1) => { const w = B1.f(u, v, 5, 4) - 0.5, c = B1.cel(u, v, 24, 20, 0.5), r = 0.5 + 0.5 * Math.sin(PI2 * (v * 2 + w * 0.8 + 0.1 * Math.sin(u * PI2 * 2))), stud = doux((0.36 - c[0]) * 7), h = borne(0.35 * r + 0.5 * stud + 0.15 * B1.b(u, v, 40, 40), 0, 1), x = ton([16, 74, 126], [70, 214, 206], r * 0.75 + w * 0.5 + stud * 0.2, 1), or = stud * (c[2] > 0.7 ? 1 : c[2] > 0.5 ? 0.35 : 0); return [h, mel(x[0], 255, or), mel(x[1], 200, or), mel(x[2], 96, or), stud * 0.8]; },
  };
  function matiere(nom) {
    if (MAT[nom]) return MAT[nom]; const f = PEAUX[nom], B1 = bruits(nom.length * 97 + nom.charCodeAt(1)), n = TN, HT = new Float32Array(n * n), T0 = [new Uint8Array(n * n), new Uint8Array(n * n), new Uint8Array(n * n), new Uint8Array(n * n)], C0 = new Float32Array(n * n * 4), rel = nom === "verre" ? 1.6 : 3.4;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const q = f(x / n, y / n, B1); HT[i] = q[0]; C0[i * 4] = q[1]; C0[i * 4 + 1] = q[2]; C0[i * 4 + 2] = q[3]; C0[i * 4 + 3] = q[4]; }
    // La lumière vient de derrière la gélule : ce qui nous fait face s'éclaire, l'envers et les creux restent dans l'ombre.
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const h = HT[i], ds = HT[((y + 2) & (n - 1)) * n + x] - HT[((y - 2) & (n - 1)) * n + x], dt = HT[y * n + ((x + 2) & (n - 1))] - HT[y * n + ((x - 2) & (n - 1))], k = borne(0.72 + ds * rel * 0.5 - Math.abs(dt) * rel * 0.12 + dt * rel * 0.1 + (h - 0.5) * 0.36, 0.2, 1.45), g = borne(C0[i * 4 + 3] * (0.55 + borne(ds * rel, -0.5, 1)), 0, 1); for (let c = 0; c < 3; c++) T0[c][i] = borne(C0[i * 4 + c] * k, 0, 255); T0[3][i] = g * 255; }
    // Réductions : NIV[a][b], a en largeur (angle), b en longueur (avance) ; chaque point garde rouge, vert, bleu et brillance.
    const M = [], serre = (S, w, h, dir) => { const W1 = dir ? w : w >> 1, H1 = dir ? h >> 1 : h; return S.map(A => { const D = new Uint8Array(W1 * H1); for (let y = 0, i = 0; y < H1; y++) for (let x = 0; x < W1; x++, i++) D[i] = dir ? (A[(y * 2) * w + x] + A[(y * 2 + 1) * w + x] + 1) >> 1 : (A[y * w + x * 2] + A[y * w + x * 2 + 1] + 1) >> 1; return D; }); };
    let L = T0; for (let a = 0; a < LV - 1; a++) { M[a] = []; let D = L; for (let b = 0; b < LV + 2; b++) { const w = n >> a, h = n >> b, P0 = new Int32Array(w * h); for (let i = 0; i < P0.length; i++) P0[i] = D[0][i] | D[1][i] << 8 | D[2][i] << 16 | D[3][i] << 24; M[a][b] = P0; if (b < LV + 1) D = serre(D, w, h, 1); } L = serre(L, n >> a, n, 0); }
    // Trois matières gardées au plus : une partie longue ne remplit pas la mémoire du téléphone.
    const L1 = Object.keys(MAT); if (L1.length > 2) delete MAT[L1[0]]; return MAT[nom] = M;
  }

  /* --- Les petits objets, sculptés une fois : un volume, une lumière, une image par orientation --- */
  const SCULPT = {};
  function sculpter(cle, n, sdf, peau, o) {
    if (SCULPT[cle]) return SCULPT[cle]; const c = toile(n, n), g = c.getContext("2d"), im = g.createImageData(n, n), D = im.data, e = 0.004, br = (o && o.br) || 0.6, verre = (o && o.verre) || 0;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const X = (x + 0.5) / n * 2.3 - 1.15, Z = 1.15 - (y + 0.5) / n * 2.3; let z = -1.2, d = 0, pres = 9, k = 0; for (; k < 40 && z < 1.2; k++) { d = sdf(X, Z, z); if (d < pres) pres = d; if (d < 0.004) break; z += d * 0.8; }
      if (d >= 0.004) { const a = borne(1 - (pres - 0.004) * n / 3.4, 0, 1); if (a > 0) { D[i] = 38; D[i + 1] = 7; D[i + 2] = 80; D[i + 3] = a * 215; } continue; }
      let nx = sdf(X + e, Z, z) - sdf(X - e, Z, z), ny = sdf(X, Z + e, z) - sdf(X, Z - e, z), nz = sdf(X, Z, z + e) - sdf(X, Z, z - e); const l = hyp(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const q = peau(X, Z, z, nx, ny, nz), df = Math.max(0, nx * -0.42 + ny * 0.66 + nz * -0.62), sp = Math.pow(Math.max(0, nx * -0.3 + ny * 0.5 - nz * 0.8), 34), bord = Math.pow(1 - Math.abs(nz), 3), k2 = 0.42 + 0.78 * df, bas = Math.max(0, -ny) * 0.2;
      for (let c1 = 0; c1 < 3; c1++) D[i + c1] = borne(q[c1] * k2 + sp * 255 * br + bord * [150, 130, 255][c1] * 0.42 + bas * [255, 140, 90][c1], 0, 255); D[i + 3] = 255 * (1 - verre * (1 - bord) * (1 - sp));
    }
    g.putImageData(im, 0, 0); return SCULPT[cle] = c;
  }
  const NB = 7, TEINTES = [[255, 128, 150], [255, 150, 108], [232, 120, 206], [255, 112, 128]];
  // Un globule : disque creusé des deux côtés, montré sous neuf inclinaisons.
  const globule = (te, f) => sculpter("g" + te + "," + f, 80, (x, y, z) => { const a = f / NB * Math.PI, c = Math.cos(a), s = Math.sin(a), Y1 = y * c - z * s, Z1 = y * s + z * c, r = hyp(x, Y1), q = r - 0.62; return (hyp(q, Z1) - 0.33 + (r < 0.62 ? -borne(0.62 - r, 0, 0.62) * 0 : 0)) < Math.abs(Z1) - 0.13 || r > 0.62 ? hyp(Math.max(0, q), Z1) - 0.33 + (r < 0.62 ? 0.2 * (1 - r / 0.62) : 0) : Math.max(Math.abs(Z1) - 0.13 - 0.2 * doux(r / 0.62), r - 0.62) * 0.8; }, () => te === 9 ? [255, 200, 74] : TEINTES[te]);
  // Une enzyme : un petit corps turquoise à deux pinces, qui s'ouvrent et se ferment.
  const enzyme = f => sculpter("e" + f, 96, (x, y, z) => { const o = 0.34 + 0.2 * f; let d = hyp(x, y + 0.22, z) - 0.5; for (const c of [-1, 1]) { const X = x * c, cx = 0.3 + o * 0.35, cy = 0.42, r = hyp(X - cx, y - cy), a = Math.atan2(y - cy, X - cx); d = Math.min(d, a > -2.6 && a < 2.3 ? hyp(r - 0.32, z) - 0.13 : 9, hyp(X - cx - 0.32 * Math.cos(2.3), y - cy - 0.32 * Math.sin(2.3), z) - 0.13, hyp(X - cx - 0.32 * Math.cos(-2.6), y - cy - 0.32 * Math.sin(-2.6), z) - 0.13); } return d * 0.85; }, (x, y) => y > 0.24 ? [255, 176, 80] : [66, 206, 186]);
  const goutte = () => sculpter("goutte", 80, (x, y, z) => { const h = borne((y + 0.3) / 1.3, 0, 1), r = 0.62 * (1 - h) * (1 - h * 0.2) + 0.03; return y < -0.3 ? hyp(x, y + 0.3, z) - 0.62 : (hyp(x, z) - r) * 0.7; }, (x, y) => ton([120, 190, 20], [226, 255, 96], 0.5 - y * 0.6, 1), { br: 1, verre: 0.25 });
  const cellule = () => sculpter("cellule", 300, (x, y, z) => { const r = hyp(x, y, z), a = Math.sin(x * 9) * Math.sin(y * 9) * Math.sin(z * 9); return (r - 0.94 - 0.04 * borne(a * 3, -1, 1)) * 0.7; }, (x, y, z) => { const a = Math.sin(x * 9) * Math.sin(y * 9) * Math.sin(z * 9); return a > 0.16 ? [255, 204, 96] : [64, 178, 190]; }, { br: 0.4 });

  const logo = typeof Image !== "undefined" ? new Image() : {}; let LOGO = null; if (typeof document !== "undefined") logo.src = ICI + "../../img/menu-pharmacogames.webp";
  // Le logo en mémoire, pour l'imprimer sur la gélule point par point ; à défaut (image absente), une croix verte.
  function lireLogo() {
    if (LOGO && (LOGO.vrai || !(logo.complete && logo.naturalWidth))) return LOGO; const n = 96, c = toile(n, n), g = c.getContext("2d", { willReadFrequently: true }); let vrai = false; g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(48, 48, 47, 0, 6.3); g.fill();
    try { if (logo.complete && logo.naturalWidth) { g.drawImage(logo, 3, 3, 90, 90); g.getImageData(0, 0, 1, 1); vrai = true; } } catch (e) { return LOGO = LOGO || { d: new Uint8ClampedArray(n * n * 4), n, vrai: true }; }
    if (!vrai) { g.fillStyle = G; g.fillRect(38, 18, 20, 60); g.fillRect(18, 38, 60, 20); } return LOGO = { d: g.getImageData(0, 0, n, n).data, n, vrai };
  }
  const F0 = 250, CAM = 3.2, YV = 58, HY = YV + (H - YV) * 0.5, LOIN = 62;
  const VERT = "#5CF0A0", OR = "#FFD66B";
  function symbole(g, q, x, y, r, c, bord) { g.fillStyle = c; g.strokeStyle = bord || N; g.lineWidth = Math.max(1, r * 0.16); g.lineJoin = "round"; g.beginPath(); if (q === "rond") g.arc(x, y, r * 0.8, 0, 6.3); else if (q === "carre") g.rect(x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44); else if (q === "triangle") { g.moveTo(x, y - r * 0.92); g.lineTo(x + r * 0.92, y + r * 0.7); g.lineTo(x - r * 0.92, y + r * 0.7); g.closePath(); } else for (let i = 0; i < 10; i++) { const a = -1.571 + i * 0.6283, l = i % 2 ? r * 0.46 : r; g[i ? "lineTo" : "moveTo"](x + l * Math.cos(a), y + l * Math.sin(a)); } g.closePath(); g.fill(); g.stroke(); }
  const TSY = { rond: "#8FE3FF", triangle: "#FFB04A", carre: "#C9B8FF", etoile: "#FFE27A" };

  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H); cv.style.touchAction = "none"; cv.style.outline = "none";
    const n = opt.niveau || 0, s = creer(n, opt.graine || 1 + Math.floor(Math.random() * 1e6)), T = s.T, L0 = LIEUX[T.lieu], RR = T.R, mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), costume = NIV.findIndex(x => x.lieu === T.lieu) > 4;
    cv.setAttribute("aria-label", "Le voyage de la gélule : " + T.titre + ". " + T.objectif + ". Glissez le doigt, bougez la souris ou utilisez les flèches pour vous placer dans le conduit ; touchez brièvement, cliquez ou appuyez sur Espace pour ouvrir la gélule dans une zone verte.");
    if (typeof opt.espion === "function") opt.espion(s);
    const M = matiere(T.lieu); let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, camX = 0, camY = 0.3, hx = 0, hy = 0, rol = 0, F = F0, voile = 0, secoue = 0, fRendu = null, onde = null, aviseT = -9, gloire = -9, feuR = -9, jauge = 100, lacet = 0, tang = 0, roule = 0, ecartV = 0;
    // Les petits objets du lieu se sculptent un par un pendant la fiche, pour ne rien ralentir en vol.
    const atelier = [], a_ = c => s.E.some(e => e.k === c || e.g === c); if (T.lieu === "cible") atelier.push(cellule); if (a_("goutte")) atelier.push(goutte); if (a_("enzyme")) atelier.push(() => enzyme(0), () => enzyme(1)); for (let f = 0; f < NB; f++) { if (a_("t")) atelier.push(() => globule(9, f)); if (a_("globule")) for (let k = 0; k < 4; k++) atelier.push(() => globule(k, f)); }
    const billes = [], grains = [], hg = hasard(5); for (let i = 0; i < 46; i++) grains.push([hg() * 44, hg() * 6.283, Math.sqrt(hg()) * (RR - 0.2), 0.5 + hg()]);

    /* --- Le conduit dans l'espace : où passe l'axe, vu de la caméra --- */
    let sc = 0, A0 = 0, B0 = 0, A1 = 0, B1 = 0, cr = 1, sr = 0; const ax = T => T, K = s.axe, pr = [0, 0];
    function centre(sa, cote) { const z = sa - sc; let x = lire(K.c[0], sa) - A0 - A1 * z - camX - hx * z, y = lire(K.c[1], sa) - B0 - B1 * z - camY - hy * z; if (fRendu && cote) { const e = ECART(RR, sa - fRendu.m); x += cote * e * fRendu.cx; y += cote * e * fRendu.cy; } pr[0] = x; pr[1] = y; return pr; }
    const cotE = () => s.four && s.four.cote ? s.four.cote : 0;
    // Un point du conduit : avance sa, place x, y dans la section ; rend [x, y à l'écran, échelle, profondeur].
    function P3(sa, x, y, cote) { const z = sa - sc; if (z < 0.5) return null; const c = centre(sa, cote === undefined ? cotE() : cote), X = c[0] + x, Z = c[1] + y, k = F / z; return [180 + (X * cr - Z * sr) * k, HY - (X * sr + Z * cr) * k, k, z]; }

    /* --- Les tranches du conduit, puis la recherche de la paroi pour chaque point de l'écran --- */
    const JM = 90, Zj = new Float64Array(JM), Xj = new Float64Array(JM), Yj = new Float64Array(JM), X2 = new Float64Array(JM), Y2 = new Float64Array(JM), Rj = new Float64Array(JM), Q2 = new Float64Array(JM), Lj = new Float64Array(JM), Sj = new Float64Array(JM), LU = new Float32Array(JM * 9), MA = new Uint8Array(JM), MB = new Uint8Array(JM); let J1 = 0, deux = false, aLac = T.lieu === "estomac";
    const vagues = s.E.filter(e => e.g === "w"), zones = s.E.filter(e => e.g === "z");
    function tranches(qe) {
      sc = s.d - CAM; A0 = lire(K.c[0], sc); B0 = lire(K.c[1], sc); A1 = lire(K.p[0], sc); B1 = lire(K.p[1], sc); cr = Math.cos(rol); sr = Math.sin(rol);
      let sa = sc + 0.55, j = 0; const V1 = vagues.filter(e => { const l = loin(e, s); return l > sc - 3 && l < sc + LOIN; }), Z1 = zones.filter(e => e.b > sc - 2 && e.a < sc + LOIN), Fb = F * qe; deux = !!(fRendu && fRendu.m < sc + LOIN - 4 && sc < fRendu.m + 34);
      for (; j < JM - 1 && sa < sc + LOIN; j++) {
        const z = sa - sc, c = centre(sa, 0); let x = c[0], y = c[1], r = RR * (1 + L0.profil * (0.5 + 0.5 * Math.sin(sa * PI2 / (L0.per || 9))) + (T.lieu === "coeur" && !calme ? 0.035 * Math.sin(s.t * 5.98 - sa * 0.12) : 0)) + 0.03;
        for (const e of V1) { const u = (sa - loin(e, s)) / 1.15, w = Math.exp(-u * u); if (w > 0.01) { r = mel(r, e.r + 0.24, w); x += e.x * w; y += e.y * w; } }
        const u = fRendu && deux ? sa - fRendu.m : -1; if (u > 0) { const e = ECART(RR, u), sg = cotE(); X2[j] = x - e * fRendu.cx; Y2[j] = y - e * fRendu.cy; x += e * fRendu.cx; y += e * fRendu.cy; } else { X2[j] = x; Y2[j] = y; }
        Zj[j] = z; Xj[j] = x; Yj[j] = y; Rj[j] = r; Q2[j] = r * r; Sj[j] = sa; if (aLac) Lj[j] = lac(s, sa);
        // Lumière : l'ambiance, la gélule, les lampes qui défilent, la zone verte ou orange, puis la brume.
        let lr = L0.amb[0], lg = L0.amb[1], lb = L0.amb[2]; const da = sa - s.d, t = 1 / (1 + (da * da) / (da > 0 ? 60 : 26)), ph = ((sa % L0.pas) + L0.pas) % L0.pas - L0.pas / 2, f = Math.exp(-ph * ph / 3.2); lr += L0.tete[0] * t + L0.feu[0] * f; lg += L0.tete[1] * t + L0.feu[1] * f; lb += L0.tete[2] * t + L0.feu[2] * f; let gl = 0.35 + t * 0.6 + f * 0.5, er = 0, eg = 0, eb = 0;
        for (const e of Z1) if (sa > e.a - 0.8 && sa < e.b + 0.8) { const w = doux(Math.min(sa - e.a + 0.8, e.b + 0.8 - sa)) * (e.fait ? (e.q !== undefined ? 0.7 : 0.15) : 0.85 + (calme ? 0 : 0.15 * Math.sin(tv * 5))), ce = Math.abs(sa - e.c) < 0.5 ? 1.5 : 1; if (e.ok) { er += 14 * w * ce; eg += 92 * w * ce; eb += 52 * w * ce; } else { er += 110 * w; eg += 44 * w; } }
        if (u > 5 && u < 13 && !cotE()) { const w = 0.5 * doux(1 - Math.abs(u - 9) / 4); lr += w; lg += w; lb += w; } for (const e of V1) { const q = (sa - loin(e, s)) / 1.1, w = Math.exp(-q * q); lr += 0.35 * w; lg += 0.35 * w; lb += 0.35 * w; }
        const fo = 1 - Math.exp(-Math.max(0, z - 5) * L0.dens * (1 + z * 0.012)), g = 1 - fo, i = j * 9; if (feuR > -5 && da > 0) { const q = (tv - feuR) * 34 - da, w = Math.exp(-q * q / 14) * borne(1.4 - (tv - feuR), 0, 1); er += 150 * w; eg += 128 * w; eb += 60 * w; }
        LU[i] = lr * g; LU[i + 1] = lg * g; LU[i + 2] = lb * g; LU[i + 3] = L0.brume[0] * fo + er * g; LU[i + 4] = L0.brume[1] * fo + eg * g; LU[i + 5] = L0.brume[2] * fo + eb * g; const k = (L0.noir ? 0.62 * g / 255 : gl * g / 255); LU[i + 6] = L0.brille[0] * k; LU[i + 7] = L0.brille[1] * k; LU[i + 8] = L0.brille[2] * k;
        // Mouvement réduit : la matière est adoucie dans la longueur, la paroi défile sans zébrures.
        MA[j] = borne(Math.round(Math.log2(Math.max(1, z * TN / (PI2 * RR) / Fb * 0.9))) + (calme ? 1 : 0), 0, LV - 2); MB[j] = borne(Math.round(Math.log2(Math.max(1, z * z / (RR * Fb) * TN / PERS * 0.75))) + (calme ? 3 : 0), 0, LV + 1);
        sa += z < 13 ? 0.5 : z < 30 ? 1 : 2; if (z >= 13) sa = Math.floor(sa + 1e-6); else sa = Math.round(sa * 2) / 2;
      }
      J1 = j;
    }
    // Dehors : le rayon (dx, dy) a-t-il quitté le conduit à la tranche j ?
    const dehors = (j, dx, dy) => { const z = Zj[j], a = dx * z - Xj[j], b = dy * z - Yj[j]; if (aLac && b < Lj[j]) return true; if (a * a + b * b <= Q2[j]) return false; if (!deux) return true; const c = dx * z - X2[j], d = dy * z - Y2[j]; return c * c + d * d > Q2[j]; };
    const QS = [0.78, 0.62, 0.48, 0.36, 0.27]; let iq = 1, moy = 9, tq = 0, lisse = true, cad = 0.016, buf = null;
    function tampon() { const w = Math.round(W * QS[iq]), h = Math.round((H - YV) * QS[iq]); if (buf && buf.w === w) return buf; const c = toile(w, h), g = c.getContext("2d"), im = g.createImageData(w, h); const cw = Math.ceil(w / 8) + 1, ch = Math.ceil(h / 8) + 1; return buf = { w, h, c, g, im, p: new Int32Array(im.data.buffer), cw, ch, gr: new Uint8Array(cw * ch) }; }
    function paroi() {
      const b = tampon(), { w, h, p, cw, ch, gr } = b, qe = w / W; tranches(qe); const fx = 1 / (F * qe), ox = -w / 2, oy = (HY - YV) * qe, n1 = TN - 1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = (x * 8 + ox) * fx, Z = (oy - y * 8) * fx, dx = X * cr + Z * sr, dy = -X * sr + Z * cr; let j = 1; while (j < J1 && !dehors(j, dx, dy)) j++; gr[y * cw + x] = j; }
      const fond0 = 255 << 24 | L0.brume[2] << 16 | L0.brume[1] << 8 | L0.brume[0], noir = L0.noir, bx = (s.x - camX) / CAM + s.vx * 0.03, by = (s.y - camY) / CAM + s.vy * 0.03, fin = iq < 4, lt = tv, kv = TN / PERS, ku = TN / PI2;
      for (let cy = 0; cy < ch - 1; cy++) for (let cx = 0; cx < cw - 1; cx++) {
        const i0 = cy * cw + cx, j0 = Math.max(1, Math.min(gr[i0], gr[i0 + 1], gr[i0 + cw], gr[i0 + cw + 1]) - 1), x1 = Math.min(w, cx * 8 + 8), y1 = Math.min(h, cy * 8 + 8);
        for (let y = cy * 8; y < y1; y++) {
          const Z = (oy - y) * fx, Zs = Z * sr, Zc = Z * cr; let i = y * w + cx * 8;
          for (let x = cx * 8; x < x1; x++, i++) {
            const X = (x + ox) * fx, dx = X * cr + Zs, dy = Zc - X * sr; let j = j0; if (dehors(j, dx, dy)) { while (j > 1 && dehors(j - 1, dx, dy)) j--; } else { do j++; while (j < J1 && !dehors(j, dx, dy)); } if (j >= J1) { p[i] = fond0; continue; }
            // Entre les tranches j - 1 et j : où exactement la paroi est-elle touchée ?
            const zb = Zj[j], za = Zj[j - 1]; let a = dx * zb - Xj[j], c = dy * zb - Yj[j], xa = dx * za - Xj[j - 1], ya = dy * za - Yj[j - 1], q; const fr = j * 9, f0 = fr - 9; let nap = false;
            let ql = 2; if (aLac && c < Lj[j]) { const e1 = ya - Lj[j - 1]; ql = e1 <= 0 ? 0 : e1 / (e1 - c + Lj[j]); if (a * a + c * c <= Q2[j]) { q = ql; nap = true; } }
            if (!nap) { let d2 = a * a + c * c, d1 = xa * xa + ya * ya; if (deux) { const a2 = dx * zb - X2[j], c2 = dy * zb - Y2[j], e2 = a2 * a2 + c2 * c2; if (e2 < d2) { a = a2; c = c2; d2 = e2; xa = dx * za - X2[j - 1]; ya = dy * za - Y2[j - 1]; d1 = xa * xa + ya * ya; } } const g2 = Math.sqrt(d2) - Rj[j], g1 = Rj[j - 1] - Math.sqrt(d1); q = g1 <= 0 ? 0 : g1 / (g1 + g2); if (ql < q) { q = ql; nap = true; } }
            const l0 = LU[f0] + (LU[fr] - LU[f0]) * q, l1 = LU[f0 + 1] + (LU[fr + 1] - LU[f0 + 1]) * q, l2 = LU[f0 + 2] + (LU[fr + 2] - LU[f0 + 2]) * q, m0 = LU[f0 + 3] + (LU[fr + 3] - LU[f0 + 3]) * q, m1 = LU[f0 + 4] + (LU[fr + 4] - LU[f0 + 4]) * q, m2 = LU[f0 + 5] + (LU[fr + 5] - LU[f0 + 5]) * q; const S1 = Sj[j - 1] + (Sj[j] - Sj[j - 1]) * q, hxx = xa + (a - xa) * q, hyy = ya + (c - ya) * q; let r, v, bl;
            if (nap) { // Le lac acide : des rides qui se croisent, un reflet qui grandit avec la distance.
              const o1 = Math.sin(S1 * 2.1 + hxx * 1.7 - lt * 2.3), o2 = Math.sin(hxx * 3.3 - S1 * 1.15 + lt * 1.7), o3 = Math.sin(S1 * 4.7 - hxx * 2.6 + lt * 3.1), o = o1 * 0.45 + o2 * 0.35 + o3 * 0.2, z1 = za + (zb - za) * q, rf = z1 / (z1 + 9), e = o > 0.62 ? (o - 0.62) * 420 : 0; r = (96 + 40 * o + 74 * rf) * l0 + m0 + e; v = (176 + 46 * o + 30 * rf) * l1 + m1 + e; bl = (26 + 16 * o + 60 * rf) * l2 + m2 + e * 0.4;
            } else {
              const ma = MA[j], mb = MB[j], tw = TN >> ma, X1 = M[ma][mb], U = (Math.atan2(hyy, hxx) * ku + TN) * IP[ma] - 0.5, V1 = (S1 + PERS) * kv * IP[mb] - 0.5, ui = U | 0, vi = V1 | 0, th = (TN >> mb) - 1, r0 = (vi & th) * tw, u0 = ui & (tw - 1); let tx = X1[r0 + u0];
              // De près, la matière est lissée entre quatre points voisins.
              if (fin && ma < 3) { const u1 = (ui + 1) & (tw - 1), r1 = ((vi + 1) & th) * tw, tb = X1[r0 + u1], tc = X1[r1 + u0], td = X1[r1 + u1], fu = (U - ui) * 256 | 0, fv = (V1 - vi) * 256 | 0, w3 = fu * fv >> 8, w1 = fu - w3, w2 = fv - w3, w0 = 256 - fu - fv + w3, m1a = 0xFF00FF; tx = ((mul(tx & m1a, w0) + mul(tb & m1a, w1) | 0) + (mul(tc & m1a, w2) + mul(td & m1a, w3) | 0) >>> 8 & m1a) | ((mul(tx >>> 8 & m1a, w0) + mul(tb >>> 8 & m1a, w1) | 0) + (mul(tc >>> 8 & m1a, w2) + mul(td >>> 8 & m1a, w3) | 0) & -16711936); }
              const gl = tx >>> 24, ht = 0.84 + hyy * 0.12; let kk = ht;
              if (noir) { const ex = dx - bx, ey = dy - by; kk = 0.16 + 1.25 / (1 + (ex * ex + ey * ey) * 15); }
              r = (tx & 255) * l0 * kk + m0 + gl * (LU[f0 + 6] + (LU[fr + 6] - LU[f0 + 6]) * q); v = (tx >> 8 & 255) * l1 * kk + m1 + gl * (LU[f0 + 7] + (LU[fr + 7] - LU[f0 + 7]) * q); bl = (tx >> 16 & 255) * l2 * kk + m2 + gl * (LU[f0 + 8] + (LU[fr + 8] - LU[f0 + 8]) * q);
            }
            p[i] = 255 << 24 | (bl > 255 ? 255 : bl) << 16 | (v > 255 ? 255 : v) << 8 | (r > 255 ? 255 : r);
          }
        }
      }
      b.g.putImageData(b.im, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = lisse ? "high" : "low"; ctx.drawImage(b.c, 0, YV, W, H - YV);
    }
    // Ce qu'un virage cache : le rayon vers un point traverse-t-il la paroi avant lui ?
    const vu = (px, py, z) => { const X = (px - 180) / F, Z = (HY - py) / F, dx = X * cr + Z * sr, dy = -X * sr + Z * cr; for (let j = 1; j < J1 && Zj[j] < z - 0.6; j++) { const zj = Zj[j], a = dx * zj - Xj[j], b = dy * zj - Yj[j]; if (a * a + b * b > Q2[j] * 1.02) { if (!deux) return false; const c = dx * zj - X2[j], d = dy * zj - Y2[j]; if (c * c + d * d > Q2[j] * 1.02) return false; } } return true; };
    // 0 : caché, 1 : à demi, 2 : entièrement visible. À demi caché, le dessin est découpé par les tranches plus proches.
    function visible(p, r) { let k = vu(p[0], p[1], p[3]) ? 1 : 0; for (let i = 0; i < 8; i++) if (vu(p[0] + r * Math.cos(i * 0.785), p[1] + r * Math.sin(i * 0.785), p[3])) k++; return k === 0 ? 0 : k === 9 ? 2 : 1; }
    function decoupe(z) { for (let j = 2; j < J1 && Zj[j] < z - 0.5; j += Zj[j] < 8 ? 3 : 2) { const k = F / Zj[j], e = Math.sqrt(Q2[j]) * k, x = Xj[j] * cr - Yj[j] * sr, y = Xj[j] * sr + Yj[j] * cr, X = 180 + x * k, Z = HY - y * k; if (hyp(X - 180, Z - HY) + 345 < e) continue; ctx.beginPath(); ctx.arc(X, Z, e, 0, 6.3); if (deux) { const x3 = X2[j] * cr - Y2[j] * sr, y3 = X2[j] * sr + Y2[j] * cr; ctx.moveTo(180 + x3 * k + e, HY - y3 * k); ctx.arc(180 + x3 * k, HY - y3 * k, e, 0, 6.3); } ctx.clip(); } }
    const rayon = sa => { let j = 1; while (j < J1 - 1 && Sj[j] < sa) j++; return Rj[j - 1] + (Rj[j] - Rj[j - 1]) * borne((sa - Sj[j - 1]) / (Sj[j] - Sj[j - 1]), 0, 1); };
    const net = z => borne(Math.exp(-Math.max(0, z - 6) * L0.dens * 0.85), 0.05, 1) * borne((LOIN - z) / 10, 0, 1);

    /* --- Ce qu'on rencontre --- */
    const halo = (x, y, r, c, a) => { if (r < 0.5) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(0.4, "rgba(" + c + "," + a * 0.35 + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); };
    function anneau(p, r, ep, c, clair, a) { const R0 = r * p[2], e = Math.max(1.6, ep * p[2]); ctx.globalAlpha = a; ctx.lineCap = "round"; for (const [w, cc, d] of [[e * 1.7 + 1, "rgba(30,8,80,.85)", 0], [e, c, 0], [e * 0.34, clair, -e * 0.2]]) { ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(p[0], p[1] + (d ? d * 0.4 : 0), R0 + (d ? d * 0.5 : 0), 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1; }
    const eclaire = (x, y) => { if (!L0.noir) return 1; const p = [180 + ((s.x - camX) / CAM + s.vx * 0.03) * F, HY - ((s.y - camY) / CAM + s.vy * 0.03) * F]; return 0.3 + 0.9 / (1 + Math.pow(hyp(x - p[0], y - p[1]) / 95, 2)); };
    let suivante = null;
    const DESS = {
      p(e, z) {
        const q = ou(e, s), p = P3(e.m, q[0], q[1]); if (!p) return; const v = visible(p, e.r * p[2]); if (!v) return; const a = net(z) * Math.min(1, eclaire(p[0], p[1])) * borne((z - 0.9) / (CAM - 0.6), 0, 1), cible = e === suivante, u = e.te ? (s.t - e.te) / 0.4 : 0; if (u > 1) return; ctx.save(); if (v === 1) decoupe(z);
        if (cible || L0.noir) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a; ctx.strokeStyle = cible ? "rgba(255,214,120,.28)" : "rgba(120,230,255,.2)"; ctx.lineWidth = Math.max(5, 0.42 * p[2]); ctx.beginPath(); ctx.arc(p[0], p[1], e.r * p[2], 0, 6.3); ctx.stroke(); ctx.globalCompositeOperation = "source-over"; }
        const c = e.fait ? (e.ok ? VERT : "#A33B52") : cible ? "#FFB43C" : e.w ? "#F08BD0" : "#EDE6FF"; anneau(p, e.r, 0.13, c, "rgba(255,255,255,.9)", a * (e.fait ? 1 - u : 1));
        // Les plots de la porte tournent lentement ; le repère du plein centre au milieu.
        const nb = 6, ro = calme ? 0 : tv * 0.8; if (p[2] > 6) for (let i = 0; i < nb; i++) { const t = ro + i * PI2 / nb, X = p[0] + Math.cos(t) * e.r * p[2], Z = p[1] + Math.sin(t) * e.r * p[2], r = 0.105 * p[2]; ctx.globalAlpha = a; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(X, Z, r * 1.25, 0, 6.3); ctx.fill(); ctx.fillStyle = cible ? "#FFF3C4" : C; ctx.beginPath(); ctx.arc(X, Z, r * 0.85, 0, 6.3); ctx.fill(); }
        if (cible && !e.fait) { const r = e.r * 0.36 * p[2]; ctx.globalAlpha = a * 0.75; ctx.strokeStyle = C; ctx.lineWidth = Math.max(1, 0.028 * p[2]); ctx.setLineDash([r * 0.4, r * 0.386]); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); } ctx.restore();
      },
      z(e, z) {
        for (const [sa, ep] of [[e.b, 0.05], [e.c, 0.13], [e.a, 0.05]]) { const p = P3(sa, 0, 0); if (!p) continue; const v = visible(p, RR * 0.97 * p[2]); if (!v) continue; ctx.save(); if (v === 1) decoupe(p[3]); const c = e.ok ? (e.fait ? (e.q !== undefined ? OR : "#7A6C96") : VERT) : "#FF8A3C"; anneau(p, rayon(sa) * 0.985, ep, c, "rgba(255,255,255,.85)", net(p[3]) * (e.fait && e.q === undefined ? 0.4 : 0.95)); ctx.restore(); }
        if (!e.rec && !e.fait) { const p = P3(e.c, 0, RR * 0.99); if (!p || p[3] < 2.2 || p[1] < YV + 10 || !vu(p[0], p[1] + 4, p[3])) return; const t = !e.ok ? "pH " + String(e.ph).replace(".", ",") + (z < 16 ? " : fermé" : "") : e.ph ? "pH " + String(e.ph).replace(".", ",") + " : ouvrir" : "Remplir", px = borne(0.36 * p[2], 8, 16); ctx.globalAlpha = net(p[3]); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + px * 1.1; ctx.fillStyle = e.ok ? "#0E7A4C" : "#C2491A"; ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(p[0] - l / 2, p[1] - px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); ctx.stroke(); texte(ctx, t, p[0], p[1] + 0.5, px, C); ctx.globalAlpha = 1; }
        if (e.rec) for (const [i, r] of e.rec.entries()) { const q = P3(e.c, RR * 0.8 * Math.cos(r.th), RR * 0.8 * Math.sin(r.th)); if (!q || !visible(q, 3)) continue; const k = Math.max(0.42 * q[2], 7), gagne0 = e.q !== undefined && i === e.bon; ctx.globalAlpha = net(q[3]) * (e.fait && !gagne0 ? 0.4 : 1); ctx.fillStyle = "rgba(20,6,60,.55)"; ctx.beginPath(); ctx.arc(q[0], q[1] + k * 0.16, k * 1.16, 0, 6.3); ctx.fill(); const g = ctx.createRadialGradient(q[0] - k * 0.3, q[1] - k * 0.4, k * 0.1, q[0], q[1], k * 1.1); g.addColorStop(0, gagne0 ? "#FFF6D0" : "#4B3AA8"); g.addColorStop(1, gagne0 ? "#E0A52E" : "#1A0A55"); ctx.fillStyle = g; ctx.strokeStyle = TSY[r.s]; ctx.lineWidth = Math.max(1.4, k * 0.14); ctx.beginPath(); ctx.arc(q[0], q[1], k, 0, 6.3); ctx.fill(); ctx.stroke(); symbole(ctx, r.s, q[0], q[1], k * 0.58, TSY[r.s], C); ctx.globalAlpha = 1; }
      },
      b(e, z) {
        const q = ou(e, s), p = P3(loin(e, s), q[0], q[1]); if (!p || p[3] < 0.7) return; const r = e.r * p[2], v = visible(p, r * 0.8); if (!v || r > 260) return; const li = eclaire(p[0], p[1]); ctx.save(); if (v === 1) decoupe(p[3]); ctx.globalAlpha = net(p[3]) * (e.touche ? 0.5 : 1) * borne((p[3] - 0.7) / 1.6, 0, 1) * borne(li, 0.3, 1); ctx.translate(p[0], p[1]);
        if (e.k === "globule") { const f = calme ? 0.3 : ((e.tr + s.t * 0.55) / Math.PI % 1), im = globule(e.te, Math.floor(f * NB)); ctx.rotate(e.tr + s.t * 0.2 * (e.te % 2 ? 1 : -1)); ctx.drawImage(im, -r * 1.21, -r * 1.21, r * 2.42, r * 2.42); }
        else if (e.k === "goutte") { ctx.globalCompositeOperation = "lighter"; halo(0, 0, r * 2.2, "190,255,60", 0.35); ctx.globalCompositeOperation = "source-over"; ctx.drawImage(goutte(), -r * 1.6, -r * 1.9, r * 3.4, r * 3.4); }
        else { const o = calme ? 1 : Math.floor((tv * 4 + e.m) % 2); ctx.rotate(Math.sin(tv * 3 + e.m) * 0.25); ctx.drawImage(enzyme(o), -r * 1.45, -r * 1.45, r * 2.9, r * 2.9); if (r > 7) for (const c of [-1, 1]) { ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = Math.max(0.8, r * 0.06); ctx.beginPath(); ctx.arc(c * r * 0.24, r * 0.12, r * 0.2, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(c * r * 0.2, r * 0.16, r * 0.09, 0, 6.3); ctx.fill(); } }
        ctx.restore();
      },
      i(e, z) { // Une villosité : un doigt souple qui sort de la paroi et ondule.
        if (z < 0.8) return; const an = e.th + 0.09 * Math.sin(s.t * 1.7 + e.f), Rv = rayon(e.m), pt = r => P3(e.m + 0.12 * (r - RR + e.l), r * Math.cos(an + (RR - r) * 0.05 * Math.sin(s.t * 1.7 + e.f)), r * Math.sin(an + (RR - r) * 0.05 * Math.sin(s.t * 1.7 + e.f))), a = pt(Rv + 0.12), b = pt(RR - e.l * 0.5), c = pt(RR - e.l + e.r); if (!a || !b || !c || !visible(c, 3) && !visible(b, 3)) return; ctx.save(); if (visible(b, e.l * 0.5 * b[2]) < 2) decoupe(z);
        ctx.globalAlpha = net(z) * borne((z - 0.8) / 1.6, 0, 1) * borne(eclaire(c[0], c[1]), 0.35, 1) * (e.touche ? 0.6 : 1); const w = e.r * c[2], dx = a[0] - c[0], dy = a[1] - c[1], l = hyp(dx, dy) || 1, ux = dx / l, uy = dy / l, F1 = L0.noir ? ["#1B1C60", "#5F6BD8", "#BFF6FF"] : ["#6A1F78", "#F08BC8", "#FFE9F6"];
        // Large au pied, ronde au bout ; un dégradé en travers lui donne son volume.
        const corps = (k, d) => { const bx = b[0] + d * -uy, by = b[1] + d * ux, W0 = w * 2.1 * k, W1 = w * 1.2 * k, W2 = w * k; ctx.beginPath(); ctx.moveTo(a[0] - uy * W0, a[1] + ux * W0); ctx.quadraticCurveTo(bx - uy * W1, by + ux * W1, c[0] - uy * W2, c[1] + ux * W2); ctx.arc(c[0], c[1], W2, Math.atan2(ux, -uy), Math.atan2(-ux, uy), false); ctx.quadraticCurveTo(bx + uy * W1, by - ux * W1, a[0] + uy * W0, a[1] - ux * W0); ctx.quadraticCurveTo(a[0] + ux * W0 * 0.7, a[1] + uy * W0 * 0.7, a[0] - uy * W0, a[1] + ux * W0); ctx.closePath(); };
        corps(1 + 1.6 / Math.max(2, w), 0); ctx.fillStyle = "#2E0A52"; ctx.fill(); const g = ctx.createLinearGradient(c[0] - uy * w * 1.5, c[1] + ux * w * 1.5, c[0] + uy * w * 1.5, c[1] - ux * w * 1.5), hd = -uy * -0.5 + ux * -0.8 > 0; for (const [q, i] of [[0, 2], [0.32, 1], [1, 0]]) g.addColorStop(hd ? q : 1 - q, F1[i]); corps(1, 0); ctx.fillStyle = g; ctx.fill(); halo(c[0], c[1], w * 0.9, "255,240,190", 0.75); ctx.restore();
      },
      w(e) { const p = P3(loin(e, s), e.x, e.y); if (!p || p[3] < 1 || e.fait) return; const v = visible(p, e.r * p[2]); if (!v) return; ctx.save(); if (v === 1) decoupe(p[3]); anneau(p, e.r, 0.07, "#8FE3FF", "#FFFFFF", net(p[3]) * 0.9); ctx.globalAlpha = net(p[3]) * 0.8; ctx.strokeStyle = "#E9FBFF"; ctx.lineWidth = Math.max(1.4, 0.06 * p[2]); ctx.lineJoin = "round"; for (let i = 0; i < 3; i++) { const u = (tv * (calme ? 0 : 0.9) + i / 3) % 1, q = P3(loin(e, s) + u * 1.6, e.x, e.y - 0.12); if (!q) continue; ctx.beginPath(); ctx.moveTo(q[0] - 0.24 * q[2], q[1] + 0.12 * q[2]); ctx.lineTo(q[0], q[1] - 0.08 * q[2]); ctx.lineTo(q[0] + 0.24 * q[2], q[1] + 0.12 * q[2]); ctx.stroke(); } ctx.restore(); },
      v(e, z) { // Une valve : trois voiles tendus depuis la paroi, en entonnoir, qui s'écartent et se resserrent.
        const a = P3(e.m, 0, 0), b = P3(e.m + 0.75, e.x, e.y); if (!a || a[3] < 0.9) return; const o = ouverture(e, s.t), u = (o - e.a0) / (e.a1 - e.a0), Ra = rayon(e.m) * 1.01 * a[2], Rb = o * b[2], v = visible(a, Ra * 0.8); if (!v) return; ctx.save(); if (v === 1) decoupe(z); ctx.globalAlpha = net(z) * borne((z - 0.9) / 1.5, 0, 1) * (z < CAM + 0.2 ? 0.5 : 1); const g = ctx.createRadialGradient(b[0], b[1], Rb * 0.9, a[0], a[1], Ra); g.addColorStop(0, "#FFF0DC"); g.addColorStop(0.1, "#FFC2B0"); g.addColorStop(0.45, "#E8608C"); g.addColorStop(1, "#7A1650");
        ctx.beginPath(); ctx.arc(a[0], a[1], Ra, 0, 6.3); ctx.moveTo(b[0] + Rb, b[1]); ctx.arc(b[0], b[1], Rb, 0, 6.3, true); ctx.fillStyle = g; ctx.fill("evenodd");
        // Les coutures entre les voiles, puis leurs nervures.
        for (let i = 0; i < 3; i++) for (const [d, w, cc] of [[0, 0.1, "rgba(70,8,60,.75)"], [0.35, 0.03, "rgba(255,225,205,.35)"], [0.7, 0.03, "rgba(255,225,205,.35)"], [1.4, 0.03, "rgba(255,225,205,.35)"], [1.75, 0.03, "rgba(255,225,205,.35)"], [1.05, 0.045, "rgba(255,240,220,.5)"]]) { const t = i * 2.094 + 0.52 + d + (1 - u) * 0.12; ctx.strokeStyle = cc; ctx.lineWidth = Math.max(1, w * a[2]); ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(t) * Ra, a[1] + Math.sin(t) * Ra); ctx.quadraticCurveTo((a[0] + b[0]) / 2 + Math.cos(t + 0.12) * (Ra + Rb) * 0.5, (a[1] + b[1]) / 2 + Math.sin(t + 0.12) * (Ra + Rb) * 0.5, b[0] + Math.cos(t) * Rb, b[1] + Math.sin(t) * Rb); ctx.stroke(); }
        ctx.strokeStyle = N; ctx.lineWidth = Math.max(2, 0.13 * b[2]); ctx.beginPath(); ctx.arc(b[0], b[1], Rb, 0, 6.3); ctx.stroke(); ctx.strokeStyle = e.fait ? (e.ok ? VERT : "#A33B52") : u > 0.6 ? VERT : u > 0.2 ? OR : "#FF9A5A"; ctx.lineWidth = Math.max(1.4, 0.075 * b[2]); ctx.stroke(); ctx.restore();
      },
      c(e) { // Le courant : des chevrons portés par le flux, vers le côté où il pousse ; à contre-courant, ils viennent vers nous.
        ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; const pasC = 3.4, dec = calme ? 0 : tv * (e.k ? -5 : 7); for (let i = 0; i < 14; i++) { let sa = e.a + (((i * pasC + dec) % (e.b - e.a)) + (e.b - e.a)) % (e.b - e.a); if (sa < sc + 2.5 || sa > sc + 34) continue; const t = e.k ? e.ang + ((i * 1.7) % 2 - 1) * 1.1 : e.ang + 1.571 + (i % 2 ? 0 : 3.14) + ((i * 0.9) % 1 - 0.5) * 0.8, r = RR * (0.62 + 0.24 * ((i * 0.618) % 1)), x = r * Math.cos(t), y = r * Math.sin(t), p = P3(sa, x, y); if (!p || !visible(p, 2)) continue; ctx.globalAlpha = net(p[3]) * 0.85; const k = p[2] * 0.3, d = e.k ? -1.571 : Math.atan2(-Math.sin(e.ang), Math.cos(e.ang)); ctx.translate(p[0], p[1]); ctx.rotate(e.k ? Math.atan2(p[1] - HY, p[0] - 180) : d); for (const [w, c] of [[k * 0.52 + 1.5, "rgba(38,7,109,.7)"], [k * 0.36, e.k ? "#FF9A7A" : "#8FE3FF"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w); ctx.beginPath(); ctx.moveTo(-k * 0.5, -k); ctx.lineTo(k * 0.5, 0); ctx.lineTo(-k * 0.5, k); ctx.stroke(); } ctx.rotate(-(e.k ? Math.atan2(p[1] - HY, p[0] - 180) : d)); ctx.translate(-p[0], -p[1]); } ctx.restore();
      },
      t(e) { // Le globule porteur et les anneaux de son sillage.
        const d = Math.max(s.d, e.a), ec = 2.7 + Math.max(0, s.d - e.b) * 1.3, sa = d + ec, q = porteur(e, Math.min(e.b, d)), p = P3(sa, q[0], q[1]); if (!p || !visible(p, 6)) return; ctx.save(); if (s.d > e.a - 6 && s.d < e.b) for (let i = 4; i > 0; i--) { const u = ((i - (calme ? 0 : tv * 1.6 % 1)) / 4), m = P3(mel(s.d + 0.4, sa - 0.4, u), mel(porteur(e, d)[0], q[0], u), mel(porteur(e, d)[1], q[1], u)); if (!m) continue; ctx.globalAlpha = 0.55 * (1 - Math.abs(u - 0.5)); ctx.strokeStyle = s.tire ? VERT : OR; ctx.lineWidth = Math.max(1.5, 0.05 * m[2]); ctx.beginPath(); ctx.arc(m[0], m[1], 0.5 * m[2], 0, 6.3); ctx.stroke(); }
        const r = 0.8 * p[2]; ctx.globalAlpha = net(p[3]); ctx.globalCompositeOperation = "lighter"; halo(p[0], p[1], r * 2.2, "255,200,80", 0.5); ctx.globalCompositeOperation = "source-over"; ctx.translate(p[0], p[1]); ctx.rotate(tv * 0.4); ctx.drawImage(globule(9, calme ? 2 : Math.floor(tv * 2.4) % NB), -r * 1.21, -r * 1.21, r * 2.42, r * 2.42); ctx.restore();
      },
      f(e, z) { // Les panneaux de la fourche, de chaque côté de l'éperon.
        if (s.d > e.m + DEC + 1) return; for (const c of [-1, 1]) { const p = P3(e.m + 9, 0, 0, c); if (!p) continue; const sy = c === e.bon ? e.sy[0] : e.sy[1], k = borne(0.62 * p[2], 13, 34), e0 = P3(e.m + 9, 0, 0, -c), d = hyp(p[0] - e0[0], p[1] - e0[1]) || 1, mini = 46, dx = (p[0] - e0[0]) / d, dy = (p[1] - e0[1]) / d, pl0 = Math.max(0, mini - d) / 2, ho = Math.max(26, 0.5 * p[2]), X = p[0] + dx * pl0 + (Math.abs(e.cx) > 0.5 ? 0 : ho * 1.5), Z = p[1] + dy * pl0 - (Math.abs(e.cx) > 0.5 ? ho : 0), a = borne((44 - z) / 8, 0, 1) * borne((z + 11 - CAM) / 4, 0, 1); ctx.globalAlpha = a; const g = ctx.createRadialGradient(X - k * 0.3, Z - k * 0.4, k * 0.1, X, Z, k); g.addColorStop(0, "#4B3AA8"); g.addColorStop(1, "#1A0A55"); ctx.fillStyle = "rgba(10,2,40,.45)"; ctx.beginPath(); ctx.arc(X, Z + k * 0.18, k * 1.1, 0, 6.3); ctx.fill(); ctx.fillStyle = g; ctx.strokeStyle = TSY[sy]; ctx.lineWidth = k * 0.12; ctx.beginPath(); ctx.arc(X, Z, k, 0, 6.3); ctx.fill(); ctx.stroke(); symbole(ctx, sy, X, Z, k * 0.56, TSY[sy], C); ctx.globalAlpha = 1; }
      },
    };
    function objets() {
      const Q = [], cache = fRendu && !cotE() ? fRendu.m + DEC : 1e9; suivante = null; for (let i = Math.max(0, s.i0 - 4); i < s.E.length; i++) { const e = s.E[i]; if (e.m > sc + LOIN + 6) break; if (e.m > cache && e.g !== "f") continue; let z = (e.g === "b" || e.g === "w" ? loin(e, s) : e.g === "z" ? e.c : e.g === "t" ? Math.max(s.d, e.a) + 2.7 : e.g === "f" ? e.m + 9 : e.m) - sc; if (e.g === "c") { if (s.d < e.b && e.a < s.d + 30) Q.push([30, e, z]); continue; } if (e.g === "t") { if (s.d > e.b + 12) continue; } else if (z < 0.3) continue; if (e.g === "p" && !e.fait && !suivante) suivante = e; if (z < LOIN) Q.push([z, e, z]); }
      Q.sort((a, b) => b[0] - a[0]); const av = Q.filter(q => q[0] >= CAM - 0.15 && q[1].g !== "f"), pres = Q.filter(q => q[0] < CAM - 0.15 || q[1].g === "f"); sortie(); poussieres(); for (const q of av) DESS[q[1].g](q[1], q[2]); gelule(); for (const q of pres) if (q[1].g !== "z" || q[2] > 1.9) DESS[q[1].g](q[1], q[2]);
    }
    // Au bout : la lumière de l'étape suivante ; à la cible, la grande cellule et ses récepteurs dorés.
    function sortie() { const p = P3(s.L + 9, 0, 0); if (!p || p[3] > LOIN) return; const v = visible(p, RR * 0.8 * p[2]); if (!v) return; ctx.save(); if (v === 1) decoupe(p[3]); const a = borne((LOIN - p[3]) / 18, 0, 1); ctx.globalAlpha = a; if (T.lieu === "cible") { const r = RR * 0.98 * p[2] * 1.2; ctx.globalCompositeOperation = "lighter"; halo(p[0], p[1], r * 1.7, "255,220,130", 0.7); ctx.globalCompositeOperation = "source-over"; ctx.drawImage(cellule(), p[0] - r, p[1] - r, r * 2, r * 2); } else { ctx.globalCompositeOperation = "lighter"; halo(p[0], p[1], RR * 1.7 * p[2], "255,240,205", 0.95); halo(p[0], p[1], RR * 0.8 * p[2], "255,255,255", 0.9); } ctx.restore(); }
    // Bulles et poussières en suspension : elles donnent la vitesse.
    function poussieres() { ctx.save(); const nb = iq > 3 || calme ? 20 : 46, tr = calme ? 0.05 : 0.05 + s.v * 0.022; ctx.lineCap = "round"; for (let i = 0; i < nb; i++) { const g = grains[i], sa = sc + 1.4 + (((g[0] - sc) % 44) + 44) % 44, x = g[2] * Math.cos(g[1]), y = g[2] * Math.sin(g[1]); if (aLac && y < lac(s, sa) + 0.1) continue; const p = P3(sa, x, y), q = P3(sa + tr, x, y); if (!p || !vu(p[0], p[1], p[3])) continue; const a = net(p[3]) * borne((p[3] - 1.4) / 2, 0, 1) * eclaire(p[0], p[1]), r = 0.035 * g[3] * p[2]; if (i % 5 === 0 && !L0.noir) { ctx.strokeStyle = rgb(L0.grain, a * 0.8); ctx.lineWidth = Math.max(0.8, r * 0.4); ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.6, 0, 6.3); ctx.stroke(); ctx.fillStyle = rgb([255, 255, 255], a * 0.7); ctx.beginPath(); ctx.arc(p[0] - r, p[1] - r, r * 0.6, 0, 6.3); ctx.fill(); } else { ctx.strokeStyle = rgb(L0.grain, a * 0.75); ctx.lineWidth = Math.max(0.8, r * 1.4); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } } ctx.restore(); }

    /* --- La gélule : un volume calculé point par point, bicolore, où se reflète la paroi --- */
    const GN = 184; let GU = 1.3; const gc = toile(GN, GN), gg = gc.getContext("2d"), gi = gg.createImageData(GN, GN), gd = gi.data;
    function volume(ouv, use) {
      const LG = lireLogo(), r1 = 0.3, r2 = 0.283, h = 0.27, g2 = ouv * 0.3, l = hyp(lacet, tang, 1), a0 = lacet / l, a1 = tang / l, a2 = 1 / l, A = 1 - a2 * a2 || 1e-6, co = Math.cos(roule), si = Math.sin(roule); let e1x = a2, e1z = -a0; { const q = hyp(e1x, e1z); e1x /= q; e1z /= q; } const e2x = a1 * e1z, e2y = a2 * e1x - a0 * e1z, e2z = -a1 * e1x;
      const cA = costume ? [98, 66, 210] : [240, 112, 48], cB = costume ? [255, 208, 92] : [255, 246, 226], pj = GU / GN, Mr = M[3][4], jj = []; for (let q = 0; q < 8; q++) { let j = 1; while (j < J1 - 1 && Sj[j] < s.d - 3 + q * 2.4) j++; jj.push(j * 9); }
      for (let y = 0, i = 0; y < GN; y++) for (let x = 0; x < GN; x++, i += 4) {
        const X = (x + 0.5) * pj - GU / 2, Z = GU / 2 - (y + 0.5) * pj, oa = X * a0 + Z * a1, C2 = X * X + Z * Z - oa * oa, Bq = -oa * a2; let t = 1e9, q = 0, dedans = false;
        // La coiffe à l'arrière (rayon un peu plus grand), le corps à l'avant ; chacun son cylindre et son dôme.
        const D1 = Bq * Bq - A * (C2 - r1 * r1), D2 = Bq * Bq - A * (C2 - r2 * r2); if (D1 > 0) { const u = (-Bq - Math.sqrt(D1)) / A, v = oa + u * a2; if (v > -h - g2 && v < 0.06 - g2) { t = u; q = 1; } } if (D2 > 0) { const w = Math.sqrt(D2), u = (-Bq - w) / A, v = oa + u * a2; if (v > (ouv ? g2 : 0) && v < h + g2 && u < t) { t = u; q = 2; } else if (ouv && v <= g2) { const u2 = (-Bq + w) / A, v2 = oa + u2 * a2; if (v2 > g2 && v2 < h + g2 && u2 < t) { t = u2; q = 2; dedans = true; } } }
        for (const k of [-1, 1]) { const r = k < 0 ? r1 : r2, m = k * (h + g2), Px = X - m * a0, Pz = Z - m * a1, Pp = -m * a2, d = r * r - Px * Px - Pz * Pz; if (d > 0) { const u = -Pp - Math.sqrt(d), v = oa + u * a2; if ((k < 0 ? v < m : v > m) && u < t) { t = u; q = k < 0 ? 3 : 4; dedans = false; } } }
        if (!q) { gd[i + 3] = 0; continue; } const v = oa + t * a2, m = q > 2 ? (q === 3 ? -1 : 1) * (h + g2) : v, r = q === 1 || q === 3 ? r1 : r2; let nx = (X - m * a0) / r, ny = (Z - m * a1) / r, nz = (t - m * a2) / r; if (dedans) { nx = -nx; ny = -ny; nz = -nz; }
        const ar = q === 1 || q === 3; let cr0 = ar ? cA[0] : cB[0], cg = ar ? cA[1] : cB[1], cb = ar ? cA[2] : cB[2], encre = 0;
        if (q === 3) { const u0 = nx * e1x + nz * e1z, v0 = nx * e2x + ny * e2y + nz * e2z, u = u0 * co - v0 * si, w = u0 * si + v0 * co; if (u * u + w * w < 0.74) { const j = (Math.min(95, (0.5 - w / 1.74) * 96 | 0) * 96 + Math.min(95, (0.5 + u / 1.74) * 96 | 0)) * 4, al = LG.d[j + 3] / 255; cr0 = mel(cr0, LG.d[j], al); cg = mel(cg, LG.d[j + 1], al); cb = mel(cb, LG.d[j + 2], al); encre = 1; } }
        else if (q === 1 && v > 0.02 - g2) { cr0 *= 0.7; cg *= 0.7; cb *= 0.7; } else if (q === 1 && Math.abs(v + 0.1 + g2) < 0.018 || q === 2 && Math.abs(v - 0.16 - g2) < 0.018) { cr0 = mel(cr0, 255, 0.75); cg = mel(cg, 214, 0.75); cb = mel(cb, 110, 0.75); }
        if (use > 0.05 && !encre) { const k = Math.sin(nx * 21 + v * 31) * Math.sin(ny * 19 - v * 23); if (k > 1.05 - use * 0.9) { cr0 *= 0.55; cg *= 0.62; cb *= 0.5; } }
        // Lumière d'en haut à gauche, lueur du conduit, puis le reflet de la paroi : le rayon renvoyé va lire la matière là où il la touche.
        const df = Math.max(0, -0.46 * nx + 0.72 * ny - 0.52 * nz), f = Math.min(1, Math.max(0, -nz)), fr = 0.09 + 0.75 * Math.pow(1 - f, 3), rx = -2 * nz * nx, ry = -2 * nz * ny, rz = 1 - 2 * nz * nz, rq = Math.max(0.12, Math.sqrt(rx * rx + ry * ry)), av0 = borne(rz / rq * RR, -3, 14), k0 = jj[borne((av0 + 3) / 2.4 | 0, 0, 7)], S1 = s.d + av0, tx = Mr[((((S1 * TN / PERS) & (TN - 1)) >> 4)) * (TN >> 3) + ((((Math.atan2(ry, rx) * TN / PI2) & (TN - 1)) >> 3))];
        const kk = dedans ? 0.4 : (0.5 + 0.7 * df) * (L0.noir ? 0.8 : 1), sp = dedans ? 0 : Math.pow(Math.max(0, -0.34 * nx + 0.62 * ny - 0.7 * nz), 60) * 240 + Math.pow(Math.max(0, 0.5 * nx - 0.2 * ny - 0.84 * nz), 40) * 46;
        gd[i] = borne(cr0 * kk * (1 - fr) + fr * ((tx & 255) * LU[k0] * 1.3 + LU[k0 + 3]) + sp, 0, 255); gd[i + 1] = borne(cg * kk * (1 - fr) + fr * ((tx >> 8 & 255) * LU[k0 + 1] * 1.3 + LU[k0 + 4]) + sp, 0, 255); gd[i + 2] = borne(cb * kk * (1 - fr) + fr * ((tx >> 16 & 255) * LU[k0 + 2] * 1.3 + LU[k0 + 5]) + sp * 0.92, 0, 255); gd[i + 3] = 255;
      }
      // Le contour : un liseré sombre à demi transparent, qui adoucit la découpe.
      for (let y = 1; y < GN - 1; y++) for (let x = 1, i = (y * GN + 1) * 4; x < GN - 1; x++, i += 4) if (gd[i + 3] === 255) { const v = (gd[i - 1] < 1) + (gd[i + 7] < 1) + (gd[i + 3 - GN * 4] < 1) + (gd[i + 3 + GN * 4] < 1); if (v) { gd[i] = gd[i] * 0.35 + 24; gd[i + 1] *= 0.3; gd[i + 2] = gd[i + 2] * 0.35 + 52; gd[i + 3] = v > 1 ? 120 : 190; } }
      gg.putImageData(gi, 0, 0);
    }
    function gelule() {
      const p = P3(s.d, s.x, s.y); if (!p) return; const ouv = s.t - s.ouvre < 0.55 ? Math.sin(Math.PI * borne((s.t - s.ouvre) / 0.55, 0, 1)) : 0, k = F / CAM * (GU = 1.3 + 0.62 * ouv); volume(ouv, 1 - jauge / 100); ctx.save();
      if (!L0.noir) { ctx.globalCompositeOperation = "lighter"; halo(p[0], p[1], 62, s.tire || s.boost > 0 ? "120,255,190" : s.elan > 2 ? "255,206,110" : "255,236,200", 0.2 + 0.05 * s.elan); ctx.globalCompositeOperation = "source-over"; }
      if (s.inv > 0 && !calme) ctx.globalAlpha = 0.72 + 0.28 * Math.cos(s.t * 12);
      // Un liseré sombre, puis le volume.
      ctx.drawImage(gc, p[0] - k / 2, p[1] - k / 2, k, k); ctx.restore();
      if (ouv > 0.1) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(p[0] + lacet * 8, p[1] - tang * 14, 40 * ouv, "255,226,130", 0.6); ctx.restore(); }
      // Les microgranules libérés.
      for (const b of billes) { const q = P3(s.d + b.z, b.x, b.y); if (!q) continue; const u = 1 - b.t / b.vie; ctx.globalAlpha = borne(u * 2, 0, 1); const r = Math.max(1, b.r * q[2]); ctx.fillStyle = "rgba(38,7,80,.8)"; ctx.beginPath(); ctx.arc(q[0], q[1], r * 1.3, 0, 6.3); ctx.fill(); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(q[0] - r * 0.3, q[1] - r * 0.35, r * 0.32, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
    }
    const grener = (nb, col, vit) => { if (iq > 3) nb = Math.ceil(nb / 2); for (let i = 0; i < nb && billes.length < 90; i++) { const a = Math.random() * 6.283, v = vit * (0.4 + Math.random() * 0.8); billes.push({ x: s.x, y: s.y + 0.1, z: 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 5, r: 0.035 + Math.random() * 0.035, c: col[i % col.length], t: 0, vie: 0.6 + Math.random() * 0.6 }); } };

    /* --- Le tableau de bord --- */
    const icone = (k, x, y) => { ctx.save(); ctx.translate(x, y); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 2.4; if (k === "p") { ctx.strokeStyle = "#FFB43C"; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 6.3); ctx.stroke(); } else if (k === "d") { ctx.rotate(-0.7); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(-8, -4, 16, 8, 4); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -4, 8, 8, [0, 4, 4, 0]); ctx.fill(); } else if (k === "w") { ctx.strokeStyle = "#8FE3FF"; ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-3.5, -7, 0, 1); ctx.quadraticCurveTo(3.5, 8, 7, -2); ctx.stroke(); } else if (k === "t") { ctx.fillStyle = OR; ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 6, 0.4, 0, 6.3); ctx.fill(); ctx.fillStyle = "#C78A1E"; ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.6, 0.4, 0, 6.3); ctx.fill(); } else if (k === "f") { ctx.strokeStyle = "#C9B8FF"; ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, 1); ctx.lineTo(-6, -6); ctx.moveTo(0, 1); ctx.lineTo(6, -6); ctx.stroke(); } else { ctx.fillStyle = "#F47CA4"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 7.5, i * 2.094 + 0.15, i * 2.094 + 1.94); ctx.fill(); } } ctx.restore(); };
    function tableau() {
      const g = ctx.createLinearGradient(0, 0, 0, YV); g.addColorStop(0, "#1B0552"); g.addColorStop(1, N); ctx.fillStyle = g; ctx.fillRect(0, 0, W, YV); ctx.fillStyle = OR; ctx.fillRect(0, YV - 1.5, W, 1.5); const Q = Object.keys(T.but).filter(k => k !== "e");
      Q.forEach((k, i) => { const x = 10 + i * 66, f = s.eu[k] >= T.but[k]; ctx.fillStyle = f ? "rgba(92,240,160,.22)" : "rgba(255,251,242,.1)"; ctx.beginPath(); ctx.roundRect(x, 7, 62, 25, 12.5); ctx.fill(); icone(k, x + 14, 19.5); texte(ctx, Math.min(99, s.eu[k]) + "/" + T.but[k], x + 26, 20.5, 14, f ? VERT : C, "left"); });
      // L'enveloppe (ou la dose, une fois la gélule ouverte) : une gélule qui se vide.
      const X = 236, l = 114, seuil = T.but.e, al = jauge < (seuil ? seuil + 12 : 30), c = al ? "#FF7A5C" : jauge > 60 ? VERT : OR; texte(ctx, (costume ? "Dose" : "Enveloppe") + " " + Math.ceil(jauge) + " %", X + l, 13, 10.5, al ? "#FFB59E" : "rgba(255,251,242,.85)", "right"); ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(X, 20, l, 11, 5.5); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(X, 20, l, 11, 5.5); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(X, 20, l * jauge / 100, 11); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(X, 21.5, l * jauge / 100, 2.6); ctx.restore(); if (seuil) { ctx.fillStyle = C; ctx.fillRect(X + l * seuil / 100 - 1, 17, 2, 17); }
      // L'élan : cinq crans.
      const ex = Q.length > 1 ? 146 : 90; texte(ctx, "Élan", ex + 36, 13, 10.5, s.elan ? OR : "rgba(255,251,242,.6)"); for (let i = 0; i < 5; i++) { ctx.fillStyle = i < s.elan ? OR : "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.moveTo(ex + i * 15, 21); ctx.lineTo(ex + 8 + i * 15, 21); ctx.lineTo(ex + 13 + i * 15, 25.5); ctx.lineTo(ex + 8 + i * 15, 30); ctx.lineTo(ex + i * 15, 30); ctx.lineTo(ex + 5 + i * 15, 25.5); ctx.closePath(); ctx.fill(); }
      const u = borne(s.d / s.L, 0, 1), y = 45; ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(12, y - 3, 336, 6, 3); ctx.fill(); ctx.fillStyle = OR; ctx.beginPath(); ctx.roundRect(12, y - 3, 336 * u, 6, 3); ctx.fill(); for (const e of s.E) if (e.g === "z" || e.g === "f" || e.g === "t") { ctx.fillStyle = e.g === "z" ? (e.ok ? VERT : "#FF8A3C") : e.g === "f" ? "#C9B8FF" : OR; ctx.beginPath(); ctx.arc(12 + 336 * (e.g === "t" ? (e.a + e.b) / 2 : e.c || e.m + 9) / s.L, y, 2.6, 0, 6.3); ctx.fill(); } ctx.save(); ctx.translate(12 + 336 * u, y); ctx.fillStyle = costume ? "#6242D2" : O; ctx.strokeStyle = C; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(-9, -5, 18, 10, 5); ctx.fill(); ctx.fillStyle = costume ? OR : C; ctx.beginPath(); ctx.roundRect(0, -5, 9, 10, [0, 5, 5, 0]); ctx.fill(); ctx.beginPath(); ctx.roundRect(-9, -5, 18, 10, 5); ctx.stroke(); ctx.restore();
      // L'ordonnance : le symbole à suivre à la prochaine fourche ou au prochain récepteur.
      const e = s.phase === "vol" && s.E.find((e, i) => i >= s.i0 && !e.fait && (e.g === "f" && e.m + DEC - s.d < 46 || e.rec && e.c - s.d < 46)); if (e && e.m + 10 > s.d) { const q = e.g === "f" ? e.sy[0] : e.rec[e.bon].s, t = e.g === "f" ? "Suivre" : "Ouvrir devant"; ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(t).width + 62; ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.strokeStyle = TSY[q]; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(180 - w / 2, 66, w, 38, 19); ctx.fill(); ctx.stroke(); texte(ctx, t, 180 - w / 2 + 16, 86, 15, C, "left"); symbole(ctx, q, 180 + w / 2 - 24, 85, 12, TSY[q], C); }
    }
    function pastille(t, y, px, fd, coul) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l0 = ctx.measureText(t).width; if (l0 > W - 40) px *= (W - 40) / l0; const l = Math.min(W - 16, l0 + 26); ctx.fillStyle = fd; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - px * 0.98, l, px * 1.96, px * 0.98); ctx.fill(); texte(ctx, t, 180, y + 1, px, coul); }
    const tient = (t, y, px, c, large) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width; texte(ctx, t, 180, y, px * Math.min(1, (large || 300) / l), c); };
    const doigtD = (x, y, bas) => { ctx.fillStyle = "rgba(38,7,109,.4)"; ctx.beginPath(); ctx.arc(x, y, bas ? 13 : 16, 0, 6.3); ctx.fill(); ctx.fillStyle = bas ? Y : C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, bas ? 8.5 : 10.5, 0, 6.3); ctx.fill(); ctx.stroke(); };
    function mini(x, y, a, ouv) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = N; ctx.lineWidth = 2; for (const c of [-1, 1]) { ctx.fillStyle = c < 0 ? O : C; ctx.beginPath(); ctx.roundRect(c < 0 ? -20 - ouv * 7 : ouv * 7, -9, 20, 18, c < 0 ? [9, 0, 0, 9] : [0, 9, 9, 0]); ctx.fill(); ctx.stroke(); } if (ouv > 0.1) for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? OR : "#FF9A5A"; ctx.beginPath(); ctx.arc(Math.cos(i * 0.9) * 22 * ouv, Math.sin(i * 0.9) * 24 * ouv, 3, 0, 6.3); ctx.fill(); } ctx.restore(); }
    // La fiche de départ : au premier niveau, les deux gestes en images ; ensuite, la consigne du lieu.
    function fiche() {
      const prem = !!opt.fiche, haut = prem ? 440 : 196, y0 = prem ? 90 : 190; ctx.fillStyle = "rgba(20,4,62,.45)"; ctx.fillRect(0, YV, W, H - YV); ctx.fillStyle = "rgba(38,7,109,.95)"; ctx.beginPath(); ctx.roundRect(14, y0, 332, haut, 20); ctx.fill(); ctx.strokeStyle = OR; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 27; tient(T.titre, y, 20, OR); y += 26; for (const t of T.regle) { tient(t, y, 12.5, C, 308); y += 19; }
      if (prem) {
        const cadre = (yy, t, L) => { ctx.fillStyle = "rgba(255,251,242,.09)"; ctx.beginPath(); ctx.roundRect(24, yy, 312, 112, 14); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(32, yy + 8, 104, 96, 10); ctx.clip(); const g = ctx.createRadialGradient(84, yy + 56, 6, 84, yy + 56, 70); g.addColorStop(0, "#150447"); g.addColorStop(1, "#6B7BE0"); ctx.fillStyle = g; ctx.fillRect(32, yy + 8, 104, 96); ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(84, yy + 56, 8 + ((i + (calme ? 0 : tv * 1.2 % 1)) * 17), 0, 6.3); ctx.stroke(); } texte(ctx, t, 148, yy + 20, 14, OR, "left"); ctx.restore(); texte(ctx, t, 148, yy + 20, 14, OR, "left"); L.forEach((q, i) => texte(ctx, q, 148, yy + 41 + i * 16, 11.3, i > 2 ? "#8FE3FF" : C, "left")); };
        y += 2; cadre(y, "1. Se placer", [tactile ? "Glissez le doigt, où vous voulez :" : "Bougez la souris, ou les flèches :", "la gélule suit votre geste.", "Traversez les anneaux orange ;", "en plein centre, ils valent double."]); { const a = tv * 1.5, X = 84 + 26 * Math.sin(a), Z = y + 52 + 15 * Math.cos(a * 0.8); ctx.strokeStyle = "#FFB43C"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(84 + 26 * Math.sin(a + 0.4), y + 52 + 15 * Math.cos(a * 0.8 + 0.3), 17, 0, 6.3); ctx.stroke(); mini(X, Z, -0.9 + 0.3 * Math.cos(a), 0); doigtD(X + 2, Z + 26, 1); }
        y += 120; cadre(y, "2. Ouvrir la gélule", [tactile ? "Touchez d'un coup bref, à un ou" : "Cliquez, ou touche Espace, quand", tactile ? "deux doigts, dans l'anneau vert." : "la gélule est dans l'anneau vert.", "Pile au trait : dose parfaite.", "Ailleurs : dose perdue !"]); { const u = tv / 2.2 % 1, z = 1 - Math.abs(u - 0.55) / 0.55, o = u > 0.52 && u < 0.86 ? Math.sin((u - 0.52) / 0.34 * 3.14) : 0; ctx.strokeStyle = VERT; ctx.lineWidth = 2 + 5 * borne(z, 0, 1); ctx.beginPath(); ctx.arc(84, y + 56, 10 + 58 * u, 0, 6.3); ctx.stroke(); mini(84, y + 54, -0.8, o); doigtD(112, y + 88, o > 0); }
        y += 126; for (const t of ["Mieux scorer : enchaînez, l'élan multiplie tout ;", "restez au milieu, on y file plus vite ; frôlez sans toucher."]) { tient(t, y, 11.5, P, 308); y += 16; }
      } else { y += 6; tient(["Mieux scorer : pleins centres, doses pile au trait,", "Mieux scorer : gardez l'élan, frôlez sans toucher,"][n % 2], y, 11.5, P, 308); y += 16; tient(["frôlements, et l'enveloppe la plus intacte possible."][0].replace("l'enveloppe la plus intacte", costume ? "la dose la plus entière" : "l'enveloppe la plus intacte"), y, 11.5, P, 308); }
      const k = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, y0 + haut - 28); ctx.scale(k, k); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(-108, -17, 216, 34, 17); ctx.fill(); texte(ctx, tactile ? "Touchez : c'est parti" : "Clic ou Espace : c'est parti", 0, 1, 15, N); ctx.restore();
    }

    /* --- Les commandes --- */
    const doigts = new Map(), xy = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * W, (e.clientY - q.top) / q.height * H]; }, touches = {}, GAIN = 1.3 * CAM / F0;
    const ajout = () => fRendu && s.four && !s.four.cote ? ECART(RR, s.d - fRendu.m) : 0, pointer = p => { const e = ajout(), f = e ? s.four.e : null, x = (p[0] - 180) / 118 * RR, y = (HY - p[1]) / 118 * RR; s.tx = x * (1 + (f ? Math.abs(f.cx) * e / RR : 0)); s.ty = y * (1 + (f ? Math.abs(f.cy) * e / RR : 0)); };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } const p = xy(e); if (s.phase === "fiche") { ouvrir(s); return; } if (e.pointerType === "mouse") { pointer(p); ouvrir(s); return; } if (doigts.size) { ouvrir(s); doigts.set(e.pointerId, { p, t: performance.now(), l: 99, d: s.d }); return; } doigts.set(e.pointerId, { p, t: performance.now(), l: 0, d: s.d, chef: 1 }); };
    const bouge = e => { if (clos) return; const p = xy(e); if (e.pointerType === "mouse") { if (s.phase !== "fiche") pointer(p); return; } const q = doigts.get(e.pointerId); if (!q) return; if (q.chef && s.phase !== "fiche") { const k = GAIN * (1 + ajout() / RR * 0.6); s.tx += (p[0] - q.p[0]) * k; s.ty -= (p[1] - q.p[1]) * k; } q.l += hyp(p[0] - q.p[0], p[1] - q.p[1]); q.p = p; };
    const enHaut = e => { const q = doigts.get(e.pointerId); if (!q) return; doigts.delete(e.pointerId); if (!clos && e.type === "pointerup" && q.chef && q.l < 10 && performance.now() - q.t < 260) ouvrir(s, q.d); if (q.chef) for (const x of doigts.values()) { x.chef = 1; break; } };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }, enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; if (!(e.key in FL) && e.key !== " " && e.key !== "Enter") return; e.preventDefault(); if (e.repeat || clos) return; if (e.key in FL) touches[e.key] = tv; else ouvrir(s); }, leve = e => { delete touches[e.key]; }, lache = () => { for (const k in touches) delete touches[k]; doigts.clear(); }, non = e => e.preventDefault();
    const EV = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]]; for (const [t, f] of EV) cv.addEventListener(t, f); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { for (const [t, f] of EV) cv.removeEventListener(t, f); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function clavier(dt) { const v = k => touches[k] === undefined ? 0 : Math.min(5.6, 2.6 + (tv - touches[k]) * 14); s.tx += (v("ArrowRight") - v("ArrowLeft")) * dt; s.ty += (v("ArrowUp") - v("ArrowDown")) * dt; }

    /* --- Une image --- */
    function camera(dt) {
      const k = Math.min(1, 7 * dt), act = s.four ? s.four.e : null; if (fRendu && act !== fRendu && fRendu.m < s.d) { const u = s.d - CAM - fRendu.m, c = ecartV; camX -= c * ECART(RR, u) * fRendu.cx; camY -= c * ECART(RR, u) * fRendu.cy; hx -= c * PENTE(RR, u) * fRendu.cx; hy -= c * PENTE(RR, u) * fRendu.cy; fRendu = null; } if (!fRendu) { const e = act || s.E.find(e => e.g === "f" && !e.fait && e.m > s.d - 1 && e.m < s.d + LOIN); if (e) fRendu = e; } if (act && s.four.cote) ecartV = s.four.cote;
      let X = s.x * 0.68, Z = s.y * 0.6 + (aLac ? 0.55 : 0.48), px = 0, py = 0; if (act) { const u = s.d - CAM - act.m, c = s.four.cote, e = ECART(RR, u), t = PENTE(RR, u + 1.5); if (c) { X += c * e * act.cx; Z += c * e * act.cy; px = c * t * act.cx; py = c * t * act.cy; } else { const q = borne((s.x * act.cx + s.y * act.cy) / RR, -1, 1) * 0.5; px = q * t * act.cx; py = q * t * act.cy; } }
      const r = (act && s.four.cote ? ECART(RR, s.d - CAM - act.m) * s.four.cote : 0), lim = RR - 0.55; camX += (X - camX) * k; camY += (Z - camY) * k; hx += (px - hx) * Math.min(1, 9 * dt); hy += (py - hy) * Math.min(1, 9 * dt); { const dx = camX - r * (act ? act.cx : 0), dy = camY - r * (act ? act.cy : 0), l = hyp(dx, dy); if ((!act || s.four.cote) && l > lim) { camX -= dx * (1 - lim / l); camY -= dy * (1 - lim / l); } }
      const kx = lire(K.k[0], s.d + 5); rol += ((calme ? 0 : borne(-kx * 5 - s.vx * 0.012, -0.16, 0.16)) - rol) * Math.min(1, 3 * dt); F += ((calme ? F0 : F0 - 26 * (s.boost > 0 || s.tire ? 1 : 0) - 4 * s.elan) - F) * Math.min(1, 3 * dt);
      lacet += (borne(s.vx * 0.1 + kx * 6, -0.7, 0.7) - lacet) * Math.min(1, 10 * dt); tang += (borne(0.46 + s.vy * 0.08, -0.1, 0.95) - tang) * Math.min(1, 10 * dt); roule = calme ? 0 : 0.16 * Math.sin(tv * 1.3) - s.vx * 0.05;
    }
    function dessiner(dt) {
      tv += dt; camera(dt); jauge += (s.env - jauge) * Math.min(1, 6 * dt); const t0 = performance.now(); ctx.save(); if (secoue > 0) { secoue -= dt; const a = calme ? 0 : secoue * 9; ctx.translate(Math.sin(tv * 47) * a, Math.cos(tv * 41) * a); } paroi();
      // Appareil lent : seule la finesse de la paroi baisse, jamais l'allure du jeu.
      cad += (Math.min(dt, 0.1) - cad) * 0.05; if (cad > 0.023) lisse = false; else if (cad < 0.0175) lisse = true; const co = performance.now() - t0; s.rendu = [QS[iq], moy]; moy += (Math.max(co, dt > 0.03 && co > 9 ? 17 : 0) - moy) * 0.06; if (tv - tq > 1.2) { if (moy > 13 && iq < QS.length - 1) { iq++; tq = tv; moy = 8; } else if (moy < 4 && iq > 0 && dt < 0.02 && tv - tq > 3) { iq--; tq = tv; } }
      ctx.beginPath(); ctx.rect(0, YV, W, H - YV); ctx.clip(); objets();
      // Les traits de vitesse au bord, quand on file.
      if (!calme && (s.boost > 0 || s.tire || s.elan > 3) && s.phase === "vol") { ctx.strokeStyle = s.tire ? "rgba(140,255,200,.35)" : "rgba(255,255,255,.3)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927 + (i * 37 % 10) * 0.03, u = (tv * 2.2 + i * 0.37) % 1, r = 150 + 190 * u; ctx.moveTo(180 + Math.cos(a) * r, HY + Math.sin(a) * r * 1.3); ctx.lineTo(180 + Math.cos(a) * (r + 34 * u + 8), HY + Math.sin(a) * (r + 34 * u + 8) * 1.3); } ctx.stroke(); }
      if (onde) { const u = (tv - onde.t) / 0.6; if (u > 1) onde = null; else if (!calme) { const p = P3(s.d, onde.x, onde.y) || [180, HY, 60]; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(" + onde.c + "," + 0.75 * (1 - u) + ")"; ctx.lineWidth = 9 * (1 - u) + 1; ctx.beginPath(); ctx.arc(p[0], p[1], 26 + 150 * doux(u) * onde.k, 0, 6.3); ctx.stroke(); ctx.restore(); } }
      // Les bords : une ombre douce ; rouge après un choc, verte quand l'acide mord.
      if (!dessiner.v) { const g = ctx.createRadialGradient(180, HY, 200, 180, HY, 370); g.addColorStop(0, "rgba(10,0,40,0)"); g.addColorStop(1, "rgba(10,0,40,.5)"); dessiner.v = g; } ctx.fillStyle = dessiner.v; ctx.fillRect(0, YV, W, H - YV); voile += ((s.brule ? 1 : borne(s.inv - 0.4, 0, 0.8)) - voile) * Math.min(1, 8 * dt); if (voile > 0.03) { const g = ctx.createRadialGradient(180, HY, 130, 180, HY, 350), c = s.brule ? "190,255,60" : "255,80,70"; g.addColorStop(0, "rgba(" + c + ",0)"); g.addColorStop(1, "rgba(" + c + "," + 0.55 * voile + ")"); ctx.fillStyle = g; ctx.fillRect(0, YV, W, H - YV); }
      ctx.restore(); tableau(); if (s.phase === "fiche") return fiche();
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(34, 150, 292, 112, 20); ctx.fill(); ctx.strokeStyle = s.reussi ? VERT : OR; ctx.lineWidth = 2; ctx.stroke(); tient(s.reussi ? (T.lieu === "cible" ? "Cible atteinte !" : "Étape validée !") : s.motif === "vide" ? (costume ? "Dose épuisée" : "Enveloppe percée") : "Objectif manqué", 184, 26, s.reussi ? VERT : OR, 270); tient(bilan(), 216, 13.5, C, 270); tient((costume ? "Dose" : "Enveloppe") + " à " + Math.ceil(s.env) + " %, plus longue série : " + s.stats.serie, 240, 12, P, 270); return; }
      if (s.phase === "pret") pastille(s.tp < 1.1 ? T.objectif : "Partez !", 150, s.tp < 1.1 ? 13.5 : 24, "rgba(38,7,109,.9)", s.tp < 1.1 ? C : OR);
      if (s.t - s.msgT < 1 && s.msg) pastille(s.msg, 132 - (calme ? 0 : 7 * (s.t - s.msgT)), 15.5, s.msgC > 0 ? "rgba(20,112,72,.95)" : s.msgC < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.88)", C);
      // Le conseil du bas : le geste attendu maintenant.
      const z = zoneIci(s, s.d + s.v * 0.55), c = z ? (z.ok ? (tactile ? "Touchez au trait vert épais" : "Clic ou Espace au trait vert épais") : "N'ouvrez pas : trop acide") : s.courant && s.courant.k ? "Contre-courant : fuyez les chevrons orange" : s.d < 60 && n < 3 ? (tactile ? "Glissez le doigt : la gélule suit" : "Souris ou flèches : la gélule suit") : ""; if (c && s.phase === "vol") pastille(c, H - 24, 13, z ? (z.ok ? "rgba(14,122,76,.94)" : "rgba(194,73,26,.94)") : "rgba(38,7,109,.86)", C);
    }
    const bilan = () => Object.keys(T.but).filter(k => k !== "e").map(k => pl(s.eu[k], MOTS[k][0], MOTS[k][1]) + (s.eu[k] < T.but[k] ? " sur " + T.but[k] : "")).join(", ");
    const HAUT = { porte: ["255,190,90", 0.5], centre: ["255,226,130", 1], dose: ["120,255,180", 1], parfaite: ["255,226,130", 1.6], vague: ["150,230,255", 1.1], valve: ["255,170,190", 1], bon: ["200,184,255", 1.2], porteur: ["255,210,110", 1.2], frole: ["180,240,255", 0.45] };
    let avant = 0; const arret = boucle(() => {
      // Temps réel : sur un appareil lent, la gélule garde son allure.
      const t0 = performance.now(), dt = avant ? Math.min(0.25, (t0 - avant) / 1000) : 1 / 60; avant = t0;
      if (!clos) {
        clavier(Math.min(dt, 0.1)); pas(s, dt);
        for (const e of s.evt.splice(0)) {
          const h = HAUT[e[0]]; if (h) onde = { t: tv, x: e[1] === undefined ? s.x : e[1], y: e[2] === undefined ? s.y : e[2], c: h[0], k: h[1] };
          if (e[0] === "porte" || e[0] === "frole") vib("tic"); else if (e[0] === "centre" || e[0] === "vague" || e[0] === "valve" || e[0] === "bon" || e[0] === "porteur") vib("ok"); else if (e[0] === "dose") { vib("ok"); grener(22, [OR, "#FF9A5A", C], 2.4); } else if (e[0] === "parfaite") { vib("bravo"); grener(40, [OR, "#FF9A5A", C, "#FF8CC8"], 3); if (!calme) feuR = tv; } else if (e[0] === "perdu" || e[0] === "acide") { vib("rate"); grener(12, ["#A9A4C6", "#7A6C96"], 1.6); } else if (e[0] === "choc") { vib("coup"); secoue = 0.45; } else if (e[0] === "brule") vib("tic"); else if (e[0] === "ratee") vib("rate"); else if (e[0] === "fin") vib(s.reussi ? "bravo" : "fin");
        }
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) { clos = true; lache(); const st = Object.assign({}, s.stats), d = bilan() + (st.centres ? ", " + pl(st.centres, "plein centre", "pleins centres") : "") + (st.parfaites ? ", " + pl(st.parfaites, "dose parfaite", "doses parfaites") : "") + ", " + (costume ? "dose" : "enveloppe") + " à " + Math.ceil(s.env) + " %"; minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail: d, stats: st }); }, 1900); }
      } else if (s.reussi) { s.d += s.v * 0.55 * dt; s.t += dt; }
      for (let i = billes.length - 1; i >= 0; i--) { const b = billes[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const r = hyp(b.x, b.y); if (r > RR - 0.05) { b.x *= (RR - 0.05) / r; b.y *= (RR - 0.05) / r; b.vz = -s.v * 0.6; } if (b.t > b.vie) billes.splice(i, 1); }
      if (atelier.length) { const t1 = performance.now(); do atelier.shift()(); while (atelier.length && performance.now() - t1 < (s.phase === "fiche" ? 12 : 4)); }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.gelule = {
    stats: [{ cle: "portes", nom: "Portes passées" }, { cle: "centres", nom: "Pleins centres" }, { cle: "doses", nom: "Doses libérées" }, { cle: "parfaites", nom: "Doses parfaites" }, { cle: "froles", nom: "Obstacles frôlés" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: { creer, pas, score, tour, ouvrir, partir, ou, loin, ouverture, porteur, villus, lac, lire, zoneIci, REG, NIV, ECART, PENTE, DEC, avancement },
  };
})();
