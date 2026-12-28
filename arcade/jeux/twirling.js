/* La parade des seringues, version salle d'arcade : dix scènes, une chorégraphie par scène, cinq gestes, puis des tournées sans fin.
   Contrat : outils/arcade/CONTRAT.md. Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Cœur du jeu (chorégraphies, jugement des gestes, points) séparé du dessin : l'étalon outils/arcade/twirling-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const borne = (v, a, b) => v < a ? a : v > b ? b : v, arr10 = v => Math.round(v / 10) * 10;
  // parfait, bien, juste : écarts tolérés (s) autour du temps, multipliés par la largeur du niveau (fen). glisse : largeur en plus pour un geste
  // glissé. tot : en deçà, un geste en avance perd la figure ; plus tôt encore, il est dans le vide et ferme les mains (gel). deux : écart
  // admis entre les deux mains. tour0, tour : durée de la pirouette, puis de chaque tour ajouté.
  const RT = { parfait: 0.05, bien: 0.1, juste: 0.17, glisse: 1.3, lache: 1.5, tot: 0.32, gel: 0.4, deux: 0.16, tour0: 0.5, tour: 0.38, marge: 0.08,
    bQ: [0, 0.12, 0.3, 0.45], bSerie: 0.1, pasSerie: 5, maxSerie: 0.4, bTour: 0.22, rappel: 0.92, surplus: 250, avant: [600, 370], net: 2520, cal: [16, 2, -0.03, 0.1], jokers: 2, serieJoker: 25 };
  // Une chorégraphie s'écrit par phrases ; un mot par temps, les lettres d'un mot se partagent le temps (« gd » : deux moitiés).
  // g, d : rattrapage à gauche, à droite. G2, D2 : moulinet tenu deux temps. A, B : grand lancer depuis la gauche, la droite. P, Q : passe dans
  // le dos vers la droite, vers la gauche. X : les deux mains. c, k : rattrapage à gauche, à droite, de la seringue lancée haut pendant qu'on jongle.
  const SIGNES = { g: ["T", 0], d: ["T", 1], c: ["T", 0, 1], k: ["T", 1, 1], G: ["H", 0], D: ["H", 1], A: ["L", 0], B: ["L", 1], P: ["P", 0], Q: ["P", 1], X: ["X", 2] };
  const MIROIR = { g: "d", d: "g", c: "k", k: "c", G: "D", D: "G", A: "B", B: "A", P: "Q", Q: "P" };
  const DESSINES = [
    { titre: "Le gymnase", scene: "gymnase", bpm: 88, fen: 1.15, part: 0.45, ph: ["g . d . g . d .", "g . d . g d . .", "g d . g d . g .", "d d . g g . d .", "d g d . g d g .", "g d g d . g d .", "g g d d g d g ."], rap: "g d g d g d g ." },
    { titre: "Le kiosque du parc", nouveau: "Le moulinet : gardez le doigt posé, puis relâchez", geste: "H", scene: "kiosque", bpm: 96, fen: 1.08, part: 0.52, ph: ["g . d . G2 . . .", "d . g . D2 . . .", "g d g . D2 . . .", "G2 . . d D2 . . g", "d g . d G3 . . .", "D3 . . . g d g .", "G1 . D1 . g d g .", "g d g d D3 . . .", "G2 . . D2 . . g d", "d g . g D2 . . g"], rap: "G1 . D1 . G1 . D1 ." },
    { titre: "Le cabaret de l'Éprouvette", nouveau: "Le grand lancer : glissez vers le haut", geste: "L", scene: "cabaret", bpm: 100, fen: 0.98, part: 0.56, ph: ["g . d . A . . d", "g d g . B . . g", "A . . d B . . g", "d g d . G2 . . d", "B . . . g d g .", "g d g d A . . d", "D1 . g d B . . g", "A . . . d g d .", "g d g d B . . g", "D2 . . g d g d ."], rap: "A . . d B . . g" },
    { titre: "La grande parade", nouveau: "La passe dans le dos, et le pas s'accélère", geste: "P", scene: "parade", bpm: [94, 94, 98, 102, 106, 110, 110, 114, 118], fen: 0.98, part: 0.57, ph: ["g . P . d . Q .", "g d Q . g d Q .", "P d . Q g . d .", "g d g P . d g .", "P Q P . d g d .", "A . . d Q g d .", "G2 . . d Q g P .", "P d Q g P d . .", "g d gd . P d Q .", "A . . d g d g ."], rap: "P Q P Q P d g ." },
    { titre: "Le duel des solistes", nouveau: "Elle montre, vous répétez : plus d'anneaux", echo: 1, scene: "theatre", bpm: 104, fen: 0.98, part: 0.49, ph: ["g . d . g d . .", "d d . g . d g .", "g d Q . g . d .", "A . . d . g d .", "g d g . P d g .", "D2 . . g d Q . .", "g d d g A . . d", "g d P d g d . .", "D2 . . g d g d ."], rap: "g d g d P d g ." },
    { titre: "La valse sur glace", nouveau: "Trois temps, et le tempo ralentit puis repart", trois: 1, scene: "glace", bpm: [112, 112, 112, 120, 120, 128, 98, 98, 120, 128, 134, 134, 100, 120, 136], fen: 0.95, part: 0.54, ph: ["g . . d . .", "g . d g . d", "G2 . . D2 . .", "A . . d . g", "d g d g . .", "P . d Q . g", "B . . . g d", "Q g . P d .", "g d g d g .", "D2 . . g d g", "A . . d g d", "g d Q g P .", "B . . . g .", "G2 . . d Q .", "g d g d g d", "P d Q g d .", "A . . d g d"], rap: "g d g d g d" },
    { titre: "Le stade de nuit", nouveau: "Deux seringues, parfois dans les deux mains à la fois", geste: "X", scene: "stade", objets: 2, bpm: 110, fen: 0.91, part: 0.52, ph: ["g . d . g . d .", "g d g . X . . .", "X . g d X . . .", "g d g d X . d .", "P d . g X . . .", "gd . gd . X . . .", "G2 . . d X . g .", "A . . d g . X .", "gd g dg d X . X .", "X . gd g X . X .", "g d Q g d . X .", "A . . d g d X .", "gd g d g X . d ."], rap: "X . X . X X X ." },
    { titre: "Le chapiteau dans le noir", nouveau: "Le courant saute : suivez les seringues lumineuses", scene: "chapiteau", objets: 2, noir: [2, 4, 5, 7, 9, 11, 12], bpm: 112, fen: 0.92, part: 0.46, ph: ["g d . g d . g .", "g d g d X . . .", "g . d . g d g .", "A . . d Q g . .", "g d g d g d g .", "D2 . . g P d . .", "gd . g d X . . .", "g d Q g d . X .", "B . . g gd . X .", "g d gd g X . X .", "A . . d g d X .", "g d g d P d Q .", "gd g d . X . g ."], rap: "g d g d X . X ." },
    { titre: "Le grand escalier", nouveau: "La troupe entre en scène, et les contretemps aussi", scene: "escalier", objets: 2, bpm: 112, fen: 0.85, part: 0.56, ph: ["g . .d . g . .d .", ".g . .d . .g . d .", "g .d . g .d . X .", "gd . .g d X . . .", "P . .d g . .d g .", "A . . d .g .d X .", ".g d .g d . . X .", "G2 . . .d g .d . .", "gd g .d . X .g d .", ".g .d .g .d X . X .", "A . . d .g .d X .", "g .d Q g . .d X .", "X . gd g .d . X .", "D2 . . g .d . g d"], rap: "g .d . g .d . X ." },
    { titre: "La finale internationale", nouveau: "Tout le répertoire, puis trois seringues", scene: "finale", objets: 2, trio: 6, bpm: [114, 114, 118, 118, 120, 120, 120, 124, 124, 128], fen: 0.85, part: 0.52, ph: ["g d g d X . . .", "A . . d Q g P .", "gd g dg d X . X .", "D2 . . g .d . g .", "B d . c d . X .", "P Q . g .d . X .", "g d g d g d g .", "A d g k g d . .", "gd . gd . g d g .", "g d gd g d gd g .", "A d g k g d g .", "gd g d g gd . g .", "g d g d gd g d ."], rap: "gd gd gd gd g . . ." },
  ];
  const TOURNEES = [[3, "la parade"], [2, "le cabaret"], [6, "le stade"], [5, "la glace"], [1, "le kiosque"], [7, "le chapiteau"], [4, "le duel"], [8, "l'escalier"], [9, "la finale"]];
  const alea = g => () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const inverser = m => m.replace(/[a-zA-Z]/g, c => MIROIR[c] || c);

  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {                                                                        // tournées sans fin : scènes connues, phrases rebattues, un peu plus vite à chaque fois
      const k = n - DESSINES.length, t = TOURNEES[k % TOURNEES.length], d = DESSINES[t[0]], h = alea(977 + n * 31), v = 1.12 + 0.03 * k, L = d.ph.slice();
      for (let i = L.length - 1; i > 0; i--) { const j = d.trio ? i : Math.floor(h() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
      p = Object.assign({}, d, { titre: "Tournée " + (2 + Math.floor(k / TOURNEES.length)) + " : " + t[1], nouveau: undefined, geste: undefined, ph: L.concat(L.slice(0, d.echo ? 1 : 4).map(inverser)).map(x => h() < 0.5 ? inverser(x) : x), bpm: Array.isArray(d.bpm) ? d.bpm.map(b => b * Math.min(v, 1.24)) : Math.max(100, d.bpm) * Math.min(v, 1.24), fen: Math.max(0.36, 0.57 - 0.03 * k), part: Math.min(0.97, 0.94 + 0.01 * k), objets: d.objets });
    }
    p.n = n; p.coef = 1 + n / 2; p.mesure = p.trois ? 3 : 4;
    ecrire(p);
    p.objectif = (p.echo ? "Répéter juste " : "Réussir ") + p.cible + " figures sur " + p.M;
    return p;
  }
  // Une phrase devient des évènements : t (s), g (geste), m (main), dur (moulinet), haut (seringue lancée haut).
  function phrase(mots, t, b) {
    const L = []; mots.trim().split(/\s+/).forEach((mot, i) => {
      const S = mot.match(/[a-zA-Z.]\d?/g) || []; S.forEach((c, j) => { const q = SIGNES[c[0]]; if (q) L.push({ t: t + (i + j / S.length) * b, g: q[0], m: q[1], haut: !!q[2], dur: q[0] === "H" ? (+c[1] || 1) * b : 0 }); });
    });
    return { L, fin: t + mots.trim().split(/\s+/).length * b };
  }
  function ecrire(p) {
    const h = alea(20270106 + p.n * 7919), ev = [], demo = [], noirs = [], temps = [], tour = [];   // temps : pulsations [t, premier temps de la mesure]
    let t = 0; const bpm = i => Array.isArray(p.bpm) ? p.bpm[Math.min(i, p.bpm.length - 1)] : p.bpm, battre = (t0, nb, b) => { for (let i = 0; i < nb; i++) temps.push([t0 + i * b, i % p.mesure === 0]); };
    const b0 = 60 / bpm(0); battre(0, p.mesure, b0); t = p.mesure * b0; p.compte = t;
    p.ph.forEach((mots, i) => {
      const b = 60 / bpm(i), nb = mots.trim().split(/\s+/).length;
      if (p.echo) { const D = phrase(mots, t, b); demo.push(...D.L); battre(t, nb, b); tour.push([t, D.fin, 0]); t = D.fin; }
      const F = phrase(mots, t, b); F.L.forEach(e => { e.ph = i; e.b = b; }); ev.push(...F.L); battre(t, nb, b); if (p.echo) tour.push([t, F.fin, 1]);
      if (p.noir && p.noir.includes(i)) noirs.push([t - 0.15, F.fin - 0.15]);
      t = F.fin;
    });
    const bR = 60 / (bpm(99) * 1.06), R = phrase(p.rap, t + p.mesure * bR, bR); battre(t, p.mesure + p.rap.trim().split(/\s+/).length, bR); R.L.forEach(e => { e.r = 1; e.b = bR; e.ph = 99; });
    p.fin = t; p.M = ev.length; p.cible = Math.round(p.M * p.part); { let b = 0; for (let i = 1; i <= p.M + R.L.length; i++) b += 0.51 + palier(i); p.eloge = (RT.net - 1000 - RT.surplus) / b; }   // eloge : ce que paie une unité de style
    // Quelle seringue pour quelle figure : celle qui vole depuis le plus longtemps ; celle qu'on a lancée haut attend sa propre figure (c, k).
    const objets = L => { const O = [0, 1, 2].map(k => ({ k, t: -9 + k, haut: 0 })); L.forEach((e, i) => { const nb = e.r ? (p.trio ? 3 : p.objets || 1) : p.trio && e.ph >= p.trio ? 3 : p.objets || 1, prendre = f => { const c = O.slice(0, nb).filter(f).sort((a, b) => a.t - b.t)[0] || O[0]; c.t = e.t + e.dur; c.haut = 0; return c; };
      if (e.haut) e.o = prendre(o => o.haut); else { const c = prendre(o => !o.haut); e.o = c; if (e.g === "L") { const s = L.slice(i + 1, i + 6).find(x => x.haut); if (s) c.haut = 1; else c.t = e.t - 5; } if (e.g === "X") { const c2 = O.slice(0, nb).filter(o => o !== c && !o.haut).sort((a, b) => a.t - b.t)[0]; if (c2) { c2.t = e.t; e.o2 = c2.k; } } }
      e.o = e.o.k; }); };
    objets(ev.concat(R.L)); objets(demo);
    // Hauteur du rattrapage (0 sur le côté, 1 bras levé, 2 à la hanche) : elle varie la pose, jamais le geste.
    const poser = L => { let av = [0, 0]; L.forEach((e, i) => { const x = h(); let q = x < 0.5 ? 0 : x < 0.8 ? 1 : 2; if (e.g === "P") q = 2; if (e.g === "L" || e.g === "H" || e.g === "X") q = 0; const pr = L[i - 1]; if (pr && e.t - pr.t < 0.42 && e.g === "T") q = av[e.m === 2 ? 0 : e.m]; e.pos = q; if (e.m === 2) av = [q, q]; else av[e.m] = q; }); };
    poser(ev); poser(demo); poser(R.L);
    if (demo.length) ev.forEach((e, i) => { e.pos = demo[i].pos; });
    p.ev = ev; p.demo = demo; p.R = R; p.noirs = noirs; p.temps = temps; p.tour = tour;
  }

  function creer(n, mem) {
    const p = typeof n === "object" ? n : plan(n);
    return { p, t: 0, ev: p.ev.map(e => Object.assign({}, e)), i: 0, pris: 0, bonus: 0, pts: 0, du: 0, report: 0, gains: [], retards: mem ? mem.twirlingRetards = mem.twirlingRetards || [] : [], cal: 0, serie: 0, gel: -1, tenu: null, main1: null, air: null, resolu: -9, evts: [], fini: false, reussi: false, rappel: 0, jokers: Math.min(RT.jokers, (mem && mem.jokers) || 0), vides: 0, ecarts: 0,
      st: { figures: 0, parfaits: 0, tours: 0, serie: 0, rappels: 0 } };
  }
  const fenetre = (s, e) => RT.juste * s.p.fen * (e.g === "L" || e.g === "P" ? RT.glisse : 1);
  const courant = s => s.ev[s.i];
  const score = s => s.pts;
  // Le score se gagne à vue, par dizaines entières. Avant l'objectif, chaque figure paie (avant : sa réussite, puis sa qualité) et le total reste sous 1 000 ; l'objectif atteint complète
  // jusqu'à 1 000 ; ensuite chaque figure paie sa réussite et son style. Le style des figures d'avant l'objectif est une prime nommée, versée au salut. net : un numéro sans faute, sans tour ajouté.
  const BOUT = [1, 1, 0.93]; // passé la troisième étoile (2 000), la part des points qui compte encore, par niveau : la quatrième se mérite
  const haute = (n, y) => y > 2000 ? 2000 + (y - 2000) * (BOUT[n] || 1) : y;
  const verser = (s, v, max) => { const c = s.p.coef, y = s.pts / c; v = y < 2000 ? haute(s.p.n, y + v) - y : v * (BOUT[s.p.n] || 1); s.du = Math.max(-20 * c, s.du + v * c); const g = Math.max(0, Math.min(Math.max(10, arr10(s.du)), Math.floor(((max || 3000) * c - s.pts) / 10) * 10)); s.du -= g; s.pts += g; return g; };
  const style = s => Math.max(0, Math.min(arr10(s.pts < 2000 * s.p.coef ? haute(s.p.n, s.pts / s.p.coef + s.p.eloge * s.report) * s.p.coef - s.pts : s.p.eloge * s.report * s.p.coef * (BOUT[s.p.n] || 1)), 3000 * s.p.coef - s.pts));   // la prime versée au salut
  // Ce que montrent les étoiles pendant la partie : le score, plus la part déjà gagnée de ce que vaudrait l'arrivée au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, le score aussi.
  const enVue = s => { if (s.pris >= s.p.cible) return s.pts + style(s); if (s.fini) return s.pts; const x = s.pris / s.p.cible; return s.pts + x * (1000 * s.p.coef - s.pts + style(s)); };
  const saluer = s => { const g = style(s); s.report = 0; if (g > 0) { s.pts += g; s.gains.push(["Style du début", g]); } };
  const palier = serie => Math.min(RT.maxSerie, Math.floor(serie / RT.pasSerie) * RT.bSerie);
  // Tours que la seringue laisse encore le temps d'ajouter avant son retour.
  const toursLibres = (s, t) => { const a = s.air; return a ? Math.max(0, Math.floor((a.t1 - RT.marge - 0.12 - Math.max(t === undefined ? s.t : t, a.fin)) / RT.tour + 1e-6)) : 0; };

  // Un parfait paie selon sa finesse, de 0,26 à 0,56 : deux spectacles tout en parfaits ne finissent pas à égalité.
  const eclatDe = (s, e, q, t) => q < 3 ? RT.bQ[q] : RT.bQ[3] - 0.19 + 0.3 * Math.max(0, 1 - Math.abs(t - e.t - (e.g === "H" ? e.dur : 0)) / (RT.parfait * s.p.fen));
  function gagner(s, q, t, sauve) {
    const e = courant(s), b0 = s.bonus; if (!e) return 0;
    if (s.air && s.air.i === s.i) {                                               // retour d'un grand lancer : la pirouette doit être finie
      if (!sauve && s.air.fin > t + RT.marge) return perdre(s, "toupie", t);
      const plus = s.air.tours - 1; if (!sauve) { s.st.tours += s.air.tours; s.bonus += plus * RT.bTour; } if (plus > 0 && !sauve) s.evts.push({ k: "tours", nb: s.air.tours, e }); s.air = null;
    }
    e.q = q; e.fait = t; s.i++; s.pris++; s.serie++; s.st.figures++; if (q === 3) s.st.parfaits++; s.st.serie = Math.max(s.st.serie, s.serie);
    s.bonus += eclatDe(s, e, q, t) + palier(s.serie); s.resolu = t; s.main1 = null; s.tenu = null;
    const suiv = courant(s); if (e.g === "L" && suiv && !(suiv.o !== e.o && suiv.o2 !== e.o)) s.air = { i: s.i, t0: e.t, t1: suiv.t, tours: 1, fin: e.t + RT.tour0 };
    const p = s.p, db = s.bonus - b0; let g; if (s.pris <= p.cible) { g = verser(s, (RT.avant[0] + RT.avant[1] * Math.min(1, db / 0.95)) / p.cible, 990); s.report += db; } else g = verser(s, p.eloge * db + (e.r ? 0 : RT.surplus / Math.max(1, p.M - p.cible))); if (!sauve && e.ecart !== undefined && e.g !== "X") noterRetard(s, e.ecart);
    s.evts.push({ k: sauve ? "sauve" : "pris", q, e, ecart: e.ecart || 0, gain: g }); if (s.pris === p.cible) { const o = 1000 * p.coef - s.pts; s.pts += o; s.du = 0; s.gains.push(["Objectif", o]); s.evts.push({ k: "cible", gain: o }); }
    if (s.serie % 5 === 0) s.evts.push({ k: "serie", nb: s.serie });
    return q;
  }
  function perdre(s, raison, t) {
    const e = courant(s); if (!e) return 0;
    if (s.jokers > 0 && raison !== "toupie") { s.jokers--; return gagner(s, 1, t, true); }   // l'assistant, en coulisse, rattrape pour vous
    e.q = 0; e.fait = t; e.raison = raison; s.i++; s.serie = Math.floor(s.serie / 2); s.air = null; s.tenu = null; s.main1 = null; s.resolu = t;
    s.evts.push({ k: "perdu", raison, e });
    return 0;
  }
  const qualite = (s, d, k) => { const f = s.p.fen * (k || 1); d = Math.abs(d); return d <= RT.parfait * f ? 3 : d <= RT.bien * f ? 2 : 1; };
  const vide = (s, t) => { s.gel = t + RT.gel; s.vides++; s.serie = 0; s.evts.push({ k: "vide" }); return 0; };

  // Un écran ou un doigt ont un retard constant : tous les gestes sont relus à l'heure du joueur, s'il est régulier. La dispersion, elle, reste entière ; une cadence tapée sans regarder n'y gagne rien.
  function noterRetard(s, d) { const L = s.retards, C1 = RT.cal; L.push(d + s.cal); if (L.length > C1[0]) L.shift(); const n = L.length; if (n < 5) return; const m = L.reduce((a, b) => a + b, 0) / n, e = Math.sqrt(L.reduce((a, b) => a + (b - m) * (b - m), 0) / n); s.cal = borne(m * n / (n + C1[1]), C1[2], C1[3]) * borne((0.085 - e) / 0.03, 0, 1); }
  // Doigt posé ou touche enfoncée, main m (0, 1 ; 2 : les deux). Rend "attente" si le geste ne se jugera qu'au glissé.
  function bas(s, m, t) { return poser(s, m, t - s.cal); }
  function poser(s, m, t) {
    const e = courant(s); if (!e || s.fini || s.tenu || t < s.p.compte - 0.4) return 0;
    if (t < s.gel) { s.gel = t + RT.gel; s.vides++; return 0; }
    const d = t - e.t, w = fenetre(s, e), pres = d >= -Math.max(w, RT.tot);
    if (t - s.resolu < 0.1 && !(Math.abs(d) <= w * 0.75)) return 0;                // rebond du doigt, ou geste à peine trop tard : absorbé
    if (!pres) {
      const a = s.air; if (a && a.i === s.i) { a.fin = Math.max(t, a.fin) + RT.tour; a.tours++; s.evts.push({ k: "tour", nb: a.tours }); return "tour"; }
      if ((e.g === "L" || e.g === "P") && d > -0.75) return "attente";                // doigt posé d'avance pour un geste glissé : permis
      if (s.p.echo && !e.r && d < -0.9) return 0;                                 // pendant que la rivale montre, rien ne se paie
      return vide(s, t);
    }
    if (e.g === "L" || e.g === "P") return "attente";
    if (d < -w) return perdre(s, "tot", t);
    e.ecart = d;
    if (e.g === "X") {
      if (m === 2) return gagner(s, qualite(s, d), t);
      if (s.main1 && s.main1.m !== m) return gagner(s, qualite(s, (d + s.main1.t - e.t) / 2), t);
      if (!s.main1) s.main1 = { m, t }; return "attente";
    }
    if (m !== e.m) return perdre(s, "main", t);
    if (e.g === "H") { s.tenu = e; e.q0 = qualite(s, d); s.evts.push({ k: "tenir", e }); return "tenu"; }
    return gagner(s, qualite(s, d), t);
  }
  // Doigt levé, touche relâchée. enAttente : ce doigt attendait un glissé qui n'est pas venu.
  function haut(s, m, t, attendait) {
    t -= s.cal;
    const e = courant(s); if (!e || s.fini) return 0;
    if (s.tenu) { if (m !== s.tenu.m && m !== 2) return 0; const d = t - (e.t + e.dur), w = fenetre(s, e) * RT.lache; if (d < -w) return perdre(s, "lache", t); return gagner(s, Math.min(e.q0, qualite(s, d, RT.lache)), t); }
    if (attendait && (e.g === "L" || e.g === "P") && Math.abs(t - e.t) <= fenetre(s, e)) return perdre(s, "glisse", t);
    return 0;
  }
  // Geste glissé : "h" vers le haut, 0 vers la gauche, 1 vers la droite, "dos" au clavier (le sens est donné par la figure).
  function glisse(s, sens, t) {
    t -= s.cal;
    const e = courant(s); if (!e || s.fini || s.tenu || t < s.p.compte - 0.4) return 0;
    if (t < s.gel) { s.gel = t + RT.gel; s.vides++; return 0; }
    const d = t - e.t, w = fenetre(s, e);
    if (t - s.resolu < 0.12 && Math.abs(d) > w * 0.75) return 0;
    if (d < -Math.max(w, RT.tot)) { const a = s.air; if (a && a.i === s.i) return poser(s, 2, t); return s.p.echo && !e.r && d < -0.9 ? 0 : vide(s, t); }
    if (d < -w) return perdre(s, "tot", t);
    const bon = e.g === "L" ? sens === "h" : e.g === "P" ? sens === "dos" || sens === 1 - e.m : false; if (!bon) return perdre(s, "geste", t);
    e.ecart = d; return gagner(s, qualite(s, d, RT.glisse), t);
  }
  function avancer(s, dt) {
    if (s.fini) return; s.t += dt; const T = s.t - s.cal;
    for (let e; (e = courant(s));) {
      if (s.tenu) { if (T > e.t + e.dur + fenetre(s, e) * RT.lache) gagner(s, 1, s.t); else break; }
      else if (s.main1 && T > s.main1.t + RT.deux && T > e.t) perdre(s, "seule", s.t);
      else if (T > e.t + fenetre(s, e)) perdre(s, "tard", s.t);
      else break;
    }
    const p = s.p, reste = p.M - s.i;
    if (!s.reussi && s.pris >= p.cible) s.reussi = true;
    if (!s.reussi && s.pris + reste < p.cible) { s.fini = true; s.rideau = true; return; }                       // l'objectif n'est plus à portée : le rideau tombe
    if (s.t >= p.fin && !s.rappel) { if (s.pris >= RT.rappel * p.M) { s.rappel = 1; s.st.rappels = 1; s.ev.push(...p.R.L.map(e => Object.assign({}, e))); s.evts.push({ k: "rappel" }); } else s.fini = true; }
    else if (s.rappel && s.t >= p.R.fin) s.fini = true;
    if (s.fini && s.reussi) saluer(s);
  }
  const jokersApres = s => Math.min(RT.jokers, s.jokers + (s.reussi && s.st.serie >= RT.serieJoker ? 1 : 0));
  const coeur = { RT, DESSINES, plan, creer, bas, haut, glisse, avancer, score, enVue, courant, fenetre, toursLibres, palier, jokersApres, alea };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }

  /* ================= Dessin et commandes (navigateur) ================= */
  const { N, C, Y, O, P, V, G, R, B, W, monter, boucle, texte, vib } = PharmacoSocle;
  const H = 620, PIED = 512, ECH = 1.1, HAUT = 58, FOND = 418, ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, ""), LOGO = new Image();
  LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  const PI = Math.PI, lisse = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u, mix3 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), teinte = (c, k) => { const q = hex(c), v = k < 0 ? 0 : 255; k = Math.abs(k); return "#" + q.map(x => Math.round(x + (v - x) * k).toString(16).padStart(2, "0")).join(""); }, voile = (c, a) => { const q = hex(c); return "rgba(" + q[0] + "," + q[1] + "," + q[2] + "," + a + ")"; };
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const HALOS = {}, halo = c => HALOS[c] || (HALOS[c] = (() => { const t = toile(128, 128), g = t.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, voile(c, 1)); q.addColorStop(0.25, voile(c, 0.55)); q.addColorStop(0.6, voile(c, 0.14)); q.addColorStop(1, voile(c, 0)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return t; })());
  const lueur = (g, x, y, r, c, a) => { if (a <= 0.01) return; g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.min(1, a); g.drawImage(halo(c), x - r, y - r, 2 * r, 2 * r); g.restore(); };
  const lin = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(i / (L.length - 1), c)); return q; };
  const poly = (g, L, c) => { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } };
  const rond = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } };
  const ell = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } };
  const boite = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const medaillon = (g, x, y, r) => { if (logoOk()) { g.save(); rond(g, x, y, r, "#fff"); g.clip(); g.drawImage(LOGO, x - r * 1.02, y - r * 1.02, 2.04 * r, 2.04 * r); g.restore(); } else { rond(g, x, y, r, "#fff"); texte(g, "P", x, y + 1, r * 1.3, N); } };

  /* ----- Le corps : un squelette en trois dimensions (x à droite, y vers le bas, z vers la salle), en unités, pieds à 0 ----- */
  const MAIN = [[82, -178, 20], [54, -260, 14], [68, -128, 18]], BRAS = [42, 42], JAMBE = [55, 54];
  const placeMain = (m, pos) => { const q = MAIN[pos]; return [m ? q[0] : -q[0], q[1], q[2]]; };
  function coude(a, b, l1, l2, pole) {                                             // articulation entre a et b : coude ou genou, du côté du pôle
    let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d) || 1; const max = (l1 + l2) * 0.998;
    if (n > max) { b = [a[0] + d[0] * max / n, a[1] + d[1] * max / n, a[2] + d[2] * max / n]; d = d.map(x => x * max / n); n = max; }
    const u = d.map(x => x / n), k = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), s = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2]; let q = [pole[0] - s * u[0], pole[1] - s * u[1], pole[2] - s * u[2]]; const nq = Math.hypot(...q) || 1; q = q.map(x => x / nq);
    return [[a[0] + u[0] * k + q[0] * h, a[1] + u[1] * k + q[1] * h, a[2] + u[2] * k + q[2] * h], b];
  }
  const VOLS = new Map(), volume = (g, c, r) => { const k = c + "|" + Math.round(r * 2); let q = VOLS.get(k); if (!q) { q = lin(g, 0, -r, 0, r, [teinte(c, 0.42), [0.3, teinte(c, 0.14)], [0.62, c], [1, teinte(c, -0.36)]]); VOLS.set(k, q); } return q; };
  // Un membre : capsules de rayons décroissants, contour d'abord, puis volume éclairé d'en haut.
  function capsule(g, a, b, r1, r2, c, w) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(dy, dx)); if (dx < -0.01 || (Math.abs(dx) <= 0.01 && dy > 0)) g.scale(1, -1);
    const k = l > 0.1 ? borne(Math.acos(borne((r1 - r2) / l, -1, 1)), 0.6, 2.6) : PI / 2; g.beginPath(); g.arc(0, 0, r1, k, -k); g.arc(l, 0, r2, -k, k); g.closePath();
    if (w) { g.strokeStyle = N; g.lineWidth = w; g.lineJoin = "round"; g.stroke(); } else { g.fillStyle = volume(g, c, Math.max(r1, r2)); g.fill(); } g.restore();
  }
  const membre = (g, L) => { for (const q of L) capsule(g, q[0], q[1], q[2], q[3], q[4], 3); for (const q of L) capsule(g, q[0], q[1], q[2], q[3], q[4], 0); };

  // Pose : A = { x, y, e, yaw, mains: [m0, m1], pieds: [p0, p1], bas: flexion, pench: buste, hanche } ; rend les points projetés, avec leur profondeur.
  function squelette(A) {
    const c = Math.cos(A.yaw || 0), s = Math.sin(A.yaw || 0), e = A.e, f = A.bas || 0, hx = A.hanche || 0, px = A.pench || 0;
    const pr = q => { const X = q[0] * c + q[2] * s, Z = -q[0] * s + q[2] * c, k = 1 + Z * 0.0012; return [A.x + X * e * k, A.y + q[1] * e * k, Z]; };
    const bassin = [hx, -116 + f, 0], cou = [hx * 0.4 + px, -198 + f, 2], tete = [hx * 0.2 + px * 1.5, -225 + f, 4], S = { pr, bassin: pr(bassin), cou: pr(cou), tete: pr(tete), bras: [], jambe: [], c, s, e };
    for (const m of [0, 1]) {
      const d = m ? 1 : -1, ep = [cou[0] + d * 21, -188 + f, 0], ha = [hx + d * 10, -112 + f, 0], main = A.mains[m], pied = A.pieds[m];
      const B2 = coude(ep, main, BRAS[0], BRAS[1], [d * 0.75, 0.55, -0.35]), J2 = coude(ha, [pied[0], pied[1] - 8, pied[2]], JAMBE[0], JAMBE[1], [d * (A.ouvre || 0.2), 0, 0.95]);
      S.bras[m] = [ep, B2[0], B2[1]].map(pr); S.jambe[m] = [ha, J2[0], J2[1]].map(pr);
    }
    return S;
  }
  // Tenues : haut, manche (null : bras nus), bas (jupe, short, pantalon, robe, queue), jambes, bottes, coiffe.
  const TENUES = {
    gymnase: { peau: "#F0C29E", poil: "#5A2F1E", haut: "#7A5CD0", manche: "#7A5CD0", court: 1, bas: "short", tissu: "#33206F", jambe: "#F0C29E", botte: "#F4F1FB", accent: Y, coiffe: "queue" },
    kiosque: { peau: "#C68642", poil: "#1F1420", haut: "#2F6FB5", manche: "#2F6FB5", bas: "jupe", tissu: "#F7F3E6", jambe: "#F0D9BE", botte: "#FBFAFE", accent: Y, coiffe: "shako", galon: 1 },
    cabaret: { peau: "#F2CBAA", poil: "#2A1B2E", haut: "#1F1836", manche: "#1F1836", bas: "queue", tissu: "#1F1836", jambe: "#2A2146", botte: "#140E26", accent: "#C62F4B", coiffe: "haut", plastron: 1, court2: 1 },
    parade: { peau: "#8D5A3B", poil: "#140D14", haut: "#E8662E", manche: "#FBFAFE", bas: "jupe", tissu: "#FBE9B8", jambe: "#8D5A3B", botte: "#FBFAFE", accent: "#FFE07A", coiffe: "plume", galon: 1 },
    theatre: { peau: "#F2CBAA", poil: "#C2582B", haut: "#13837B", manche: null, bas: "robe", tissu: "#0F6A66", jambe: "#F2CBAA", botte: "#0E4F4D", accent: "#8FF0DC", coiffe: "chignon" },
    rivale: { peau: "#D9A071", poil: "#26132C", haut: "#B8347F", manche: null, bas: "robe", tissu: "#8F2464", jambe: "#D9A071", botte: "#5E1645", accent: "#FFC1E3", coiffe: "queue" },
    glace: { peau: "#F6D3B8", poil: "#E3B75B", haut: "#9FD8F2", manche: "#D9F1FB", bas: "robe", tissu: "#BFE6F7", jambe: "#EBCDB6", botte: "#FBFAFE", accent: "#FFFFFF", coiffe: "chignon", patin: 1 },
    stade: { peau: "#C68642", poil: "#1B1220", haut: "#FBFAFE", manche: "#FBFAFE", bas: "pantalon", tissu: "#3A2A86", jambe: "#3A2A86", botte: "#FBFAFE", accent: "#57D6F2", coiffe: "bandeau" },
    chapiteau: { peau: "#F0C29E", poil: "#3B1E16", haut: "#C9302F", manche: "#C9302F", bas: "pantalon", tissu: "#F4EBD2", jambe: "#F4EBD2", botte: "#1D1430", accent: Y, coiffe: "charlotte", galon: 1 },
    escalier: { peau: "#8D5A3B", poil: "#120B12", haut: "#E2B53A", manche: null, bas: "robe", tissu: "#F3D77A", jambe: "#8D5A3B", botte: "#C98E1F", accent: "#FFF6D8", coiffe: "aigrette" },
    troupe: { peau: "#E9B78F", poil: "#4A2A20", haut: "#7B3FA8", manche: null, bas: "robe", tissu: "#A666CF", jambe: "#E9B78F", botte: "#4E2374", accent: "#F2D7FF", coiffe: "aigrette" },
    finale: { peau: "#F2CBAA", poil: "#3A2030", haut: "#FBFAFE", manche: "#FBFAFE", bas: "jupe", tissu: "#ECD567", jambe: "#F2CBAA", botte: "#ECD567", accent: "#7A5CD0", coiffe: "plume", galon: 1 },
  };
  // v : visage { rire 0 à 1, peur 0 à 1, rx, ry regard } ; flare : évasement de la jupe (pirouette) ; t : temps des mèches et des volants.
  function artiste(g, A, T, v, flare, t) {
    const S = squelette(A), e = A.e, { c, s } = S, mains = [];
    const bras = m => { const q = S.bras[m], cM = T.manche || T.peau, coupe = T.court ? T.peau : cM; g.lineCap = "round"; membre(g, [[q[0], q[1], 7.4 * e, 6 * e, cM], [q[1], q[2], 5.9 * e, 4.6 * e, coupe]]);
      const a = Math.atan2(q[2][1] - q[1][1], q[2][0] - q[1][0]), k = 6.6 * e; if (T.galon) { capsule(g, [mix(q[1][0], q[2][0], 0.72), mix(q[1][1], q[2][1], 0.72)], [mix(q[1][0], q[2][0], 0.8), mix(q[1][1], q[2][1], 0.8)], 5.4 * e, 5.4 * e, T.accent, 0); }
      g.save(); g.translate(q[2][0], q[2][1]); g.rotate(a); g.strokeStyle = N; g.lineWidth = 2; ell(g, k * 0.45, -k * 0.75, k * 0.62, k * 0.34, "#8D78E0", -0.6); g.stroke(); ell(g, k * 0.35, 0, k * 1.12, k * 0.86, "#A493F0"); g.stroke(); ell(g, k * 0.2, -k * 0.25, k * 0.6, k * 0.28, "rgba(255,255,255,.45)"); g.strokeStyle = "rgba(38,7,109,.45)"; g.lineWidth = 1; g.beginPath(); g.moveTo(k * 0.8, -k * 0.3); g.lineTo(k * 1.35, -k * 0.28); g.moveTo(k * 0.8, k * 0.15); g.lineTo(k * 1.4, k * 0.15); g.stroke(); g.restore(); };
    const jambe = m => { const q = S.jambe[m], col = T.bas === "short" ? T.tissu : T.jambe, d = m ? 1 : -1, pied = q[2]; const L = [[q[0], q[1], 10.5 * e, 8 * e, col], [q[1], pied, 7.6 * e, 5.4 * e, T.jambe]]; if (T.bas === "short") { const mi = [mix(q[0][0], q[1][0], 0.6), mix(q[0][1], q[1][1], 0.6)]; L[0] = [mi, q[1], 8.8 * e, 7.6 * e, T.jambe]; L.push([q[0], mi, 11.5 * e, 10.5 * e, T.tissu]); }
      const X = A.pieds[m], pt = S.pr([X[0] + d * 7, X[1] - 1, X[2] + 9]), tal = [pied[0], pied[1] + 4 * e]; L.push([[mix(q[1][0], pied[0], 0.38), mix(q[1][1], pied[1], 0.38)], pied, 7.6 * e, 6 * e, T.botte]); L.push([tal, pt, 5.4 * e, 4 * e, T.botte]); membre(g, L);
      if (T.galon) capsule(g, [mix(q[1][0], pied[0], 0.4), mix(q[1][1], pied[1], 0.4)], [mix(q[1][0], pied[0], 0.44), mix(q[1][1], pied[1], 0.44)], 7.4 * e, 7.4 * e, T.accent, 0);
      if (T.patin) { g.strokeStyle = "#5E7E96"; g.lineWidth = 2.6 * e; g.beginPath(); g.moveTo(tal[0] - 5 * d * e, tal[1] + 7 * e); g.lineTo(pt[0] + 6 * d * e, pt[1] + 6 * e); g.stroke(); g.strokeStyle = "#E8F6FF"; g.lineWidth = 1; g.stroke(); } };
    const larg = (w, p) => Math.hypot(w * c, p * s) * e, b = S.bassin, k = S.cou, ty = u => mix(k[1] + 6 * e, b[1] + 6 * e, u), tx = u => mix(k[0], b[0], u);
    const torse = () => {
      const w0 = larg(23, 13), w1 = larg(14.5, 11), w2 = larg(17.5, 13);
      if (T.bas === "queue") { const w = larg(17, 13), y = b[1] + 4 * e; g.strokeStyle = N; g.lineWidth = 2; for (const d of [-1, 1]) { const x = b[0] + d * w * 0.55 - s * 8 * e, bal = Math.sin(t * 4 + d) * 2 + (flare || 0) * 16 * d; poly(g, [[x - 8 * e, y - 6 * e], [x + 8 * e, y - 6 * e], [x + (5 + bal * 0.4) * e, y + 44 * e], [x + (-4 + bal * 0.4) * e, y + 44 * e]], teinte(T.tissu, -0.2)); g.stroke(); } }
      g.beginPath(); g.moveTo(k[0] - 6 * e, k[1] - 1 * e); g.quadraticCurveTo(k[0] - w0 * 0.7, k[1] + 1 * e, k[0] - w0, ty(0.08)); g.bezierCurveTo(tx(0.3) - w0 * 1.02, ty(0.3), tx(0.6) - w1, ty(0.5), tx(0.68) - w1, ty(0.66)); g.quadraticCurveTo(tx(0.85) - w1, ty(0.86), b[0] - w2, ty(1.02)); g.lineTo(b[0] + w2, ty(1.02)); g.quadraticCurveTo(tx(0.85) + w1, ty(0.86), tx(0.68) + w1, ty(0.66)); g.bezierCurveTo(tx(0.6) + w1, ty(0.5), tx(0.3) + w0 * 1.02, ty(0.3), k[0] + w0, ty(0.08)); g.quadraticCurveTo(k[0] + w0 * 0.7, k[1] + 1 * e, k[0] + 6 * e, k[1] - 1 * e); g.closePath();
      g.strokeStyle = N; g.lineWidth = 3; g.stroke(); g.save(); g.clip(); g.translate(tx(0.5), 0); g.scale(w0, 1); g.fillStyle = cache(g, "to" + T.haut, () => lin(g, -1, 0, 1, 0, [teinte(T.haut, 0.12), [0.28, teinte(T.haut, 0.34)], [0.6, T.haut], [1, teinte(T.haut, -0.4)]])); g.fillRect(-1.6, k[1] - 6, 3.2, 200); g.restore();
      if (c > -0.05) { const X = u => tx(u) + s * 12 * e, kc = Math.max(0.08, c);                  // devant : décor du costume, puis le logo sur la poitrine
        if (T.plastron) { poly(g, [[X(0) - 8 * kc * e, ty(0)], [X(0) + 8 * kc * e, ty(0)], [X(0.7) + 3 * kc * e, ty(0.66)], [X(0.7) - 3 * kc * e, ty(0.66)]], "#FBFAFE"); poly(g, [[X(0) - 7 * kc * e, ty(0.02)], [X(0), ty(0.07)], [X(0) - 7 * kc * e, ty(0.12)]], T.accent); poly(g, [[X(0) + 7 * kc * e, ty(0.02)], [X(0), ty(0.07)], [X(0) + 7 * kc * e, ty(0.12)]], T.accent); }
        if (T.galon) { g.strokeStyle = T.accent; g.lineWidth = 2.2 * e; g.beginPath(); for (const u of [0.42, 0.56, 0.7]) { g.moveTo(X(u) - 11 * kc * e, ty(u) - 2 * e); g.lineTo(X(u) + 11 * kc * e, ty(u) - 2 * e); } g.stroke(); for (const u of [0.42, 0.56, 0.7]) for (const d of [-1, 1]) rond(g, X(u) + d * 11 * kc * e, ty(u) - 2 * e, 2 * e * Math.max(0.5, kc), teinte(T.accent, 0.35)); }
        else if (!T.plastron) { g.strokeStyle = voile(T.accent, 0.9); g.lineWidth = 1.8 * e; g.beginPath(); g.moveTo(X(0) - 17 * kc * e, ty(0.1)); g.quadraticCurveTo(X(0.5), ty(0.75), X(0) + 17 * kc * e, ty(0.1)); g.stroke(); }
        g.save(); g.translate(X(0.2) + (T.plastron ? 13 * kc * e : 0), ty(0.24)); g.scale(kc, 1); medaillon(g, 0, 0, (T.plastron ? 5.5 : 8.6) * e); g.restore(); }
      else { g.strokeStyle = voile(teinte(T.haut, -0.45), 0.8); g.lineWidth = 1.6 * e; g.beginPath(); g.moveTo(tx(0) - s * 8 * e, ty(0.06)); g.lineTo(tx(0.9) - s * 8 * e, ty(0.9)); g.stroke(); }
      if (T.bas === "jupe" || T.bas === "robe") { const y0 = ty(0.72), f = 27 + (flare || 0) * 24, yb = b[1] + (T.bas === "robe" ? 30 : 25) * e - (flare || 0) * 17 * e, wt = larg(15, 12), wb = f * e, bat = Math.sin(t * 5) * 1.6 * e, nb = 12; g.beginPath(); g.moveTo(b[0] - wt, y0); g.quadraticCurveTo(b[0] - wt - 5 * e, mix(y0, yb, 0.4), b[0] - wb + bat, yb); for (let i = 0; i < 8; i++) { const x0 = b[0] - wb + bat + (2 * wb / 8) * i, x1 = x0 + 2 * wb / 8; g.quadraticCurveTo((x0 + x1) / 2, yb + (5 + 5 * Math.sin(PI * (i + 0.5) / 8)) * e, x1, yb); } g.quadraticCurveTo(b[0] + wt + 5 * e, mix(y0, yb, 0.4), b[0] + wt, y0); g.closePath(); g.strokeStyle = N; g.lineWidth = 2.6; g.stroke();
        g.save(); g.clip(); g.translate(b[0], 0); g.scale(wb, 1); g.fillStyle = cache(g, "ju" + T.tissu, () => lin(g, -1, 0, 1, 0, [teinte(T.tissu, -0.08), [0.3, teinte(T.tissu, 0.35)], [0.62, T.tissu], [1, teinte(T.tissu, -0.38)]])); g.fillRect(-1.3, y0 - 6, 2.6, 140); g.restore();
        g.strokeStyle = voile(teinte(T.tissu, -0.5), 0.42); g.lineWidth = 1.4 * e; g.beginPath(); for (let i = 0; i < nb; i++) { const a = (A.yaw || 0) + i * 2 * PI / nb; if (Math.cos(a) < 0.05) continue; g.moveTo(b[0] + Math.sin(a) * wt, y0 + 2); g.lineTo(b[0] + Math.sin(a) * wb * 0.97, yb + 4 * e * Math.cos(a)); } g.stroke(); g.strokeStyle = T.accent; g.lineWidth = 2.4 * e; g.beginPath(); g.moveTo(b[0] - wt, y0); g.quadraticCurveTo(b[0], y0 + 5 * e, b[0] + wt, y0); g.stroke(); }
      else { g.strokeStyle = T.accent; g.lineWidth = 3 * e; g.beginPath(); g.moveTo(b[0] - w2, ty(0.95)); g.quadraticCurveTo(b[0], ty(1.0), b[0] + w2, ty(0.95)); g.stroke(); } };
    const tete = () => {
      const h = S.tete, r = 17.6 * e, x = h[0], y = h[1], dv = c > -0.15, bal = Math.sin(t * 5.3) * 3 * e - (A.vyaw || 0) * 1.4 * e; g.strokeStyle = N;
      const arriere = () => { if (T.coiffe === "queue") { const X = x - s * 13 * e; g.beginPath(); g.moveTo(X - 5 * e, y - 11 * e); g.bezierCurveTo(X - 20 * e - bal, y - 14 * e, X - 17 * e - bal, y + 14 * e, X - 9 * e - bal * 1.4, y + 25 * e); g.bezierCurveTo(X - 4 * e - bal, y + 14 * e, X + 2 * e, y + 4 * e, X + 6 * e, y - 9 * e); g.closePath(); g.lineWidth = 2.4; g.stroke(); g.fillStyle = teinte(T.poil, 0.06); g.fill(); } else if (T.coiffe === "chignon" || T.coiffe === "aigrette" || T.coiffe === "bandeau") { rond(g, x - s * 15 * e, y - (T.coiffe === "bandeau" ? 8 : 15) * e, 8 * e); g.lineWidth = 2.4; g.stroke(); g.fillStyle = T.poil; g.fill(); rond(g, x - s * 15 * e - 2 * e, y - (T.coiffe === "bandeau" ? 10 : 17) * e, 3 * e, teinte(T.poil, 0.25)); } };
      if (dv) arriere();
      membre(g, [[S.cou, [x, y + 8 * e], 5.4 * e, 5.2 * e, T.peau]]);
      ell(g, x, y, r * 0.93, r * 1.06); g.lineWidth = 3; g.stroke(); g.save(); g.translate(x, y); g.fillStyle = cache(g, "pe" + T.peau + e, () => { const q = g.createRadialGradient(-5 * e, -5 * e, 1, 0, 0, r * 1.15); q.addColorStop(0, teinte(T.peau, 0.32)); q.addColorStop(0.55, T.peau); q.addColorStop(1, teinte(T.peau, -0.24)); return q; }); ell(g, 0, 0, r * 0.93, r * 1.06); g.fill(); g.restore();
      if (dv) { const X = x + s * 13 * e, kc = Math.max(0.12, c), yy = y + 1.5 * e, peur = v.peur || 0, rire = v.rire || 0;
        for (const d of [-1, 1]) { const ex = X + d * 6.2 * kc * e, eh = (3.6 + peur * 1.6) * e; ell(g, ex, yy, 2.9 * kc * e, eh, "#fff"); rond(g, ex + (v.rx || 0) * 1.1 * kc * e, yy + (v.ry || 0) * 1.7 * e, 1.9 * e * Math.max(0.5, kc), "#1B0F33"); g.strokeStyle = teinte(T.poil, -0.2); g.lineWidth = 1.7 * e; g.beginPath(); g.moveTo(ex - 3.4 * kc * e, yy - (6.4 + peur * 2.4 - d * peur * 0.8) * e); g.quadraticCurveTo(ex, yy - (8 + peur * 2 + rire) * e, ex + 3.4 * kc * e, yy - (6.4 + peur * 2.4 + d * peur * 0.8) * e); g.stroke(); ell(g, X + d * 9.4 * kc * e, yy + 5.6 * e, 2.8 * kc * e, 1.8 * e, "rgba(230,90,90,.35)"); }
        const by = yy + 8 * e; if (peur > 0.4) { ell(g, X, by + 1 * e, 2.6 * kc * e, 3.4 * e, "#7A1F33"); } else if (rire > 0.5) { g.beginPath(); g.moveTo(X - 5.4 * kc * e, by - 1.4 * e); g.quadraticCurveTo(X, by + (3 + 7 * rire) * e, X + 5.4 * kc * e, by - 1.4 * e); g.closePath(); g.fillStyle = "#7A1F33"; g.fill(); boite(g, X - 4 * kc * e, by - 1.4 * e, 8 * kc * e, 1.9 * e, 0.6, "#fff"); } else { g.strokeStyle = "#8C2B3E"; g.lineWidth = 1.8 * e; g.beginPath(); g.moveTo(X - 4.4 * kc * e, by); g.quadraticCurveTo(X, by + 3.6 * e, X + 4.4 * kc * e, by); g.stroke(); } }
      const cal = (y0, col) => { g.beginPath(); g.ellipse(x, y - 1 * e, r * 1.02, r * 1.12, 0, PI * 1.03, PI * 1.97); g.quadraticCurveTo(x + s * 9 * e, y + y0 * e, x - r, y - 2.5 * e); g.closePath(); g.lineWidth = 2.4; g.strokeStyle = N; g.stroke(); g.fillStyle = col; g.fill(); ell(g, x - 5 * e, y - 12.5 * e, 5 * e, 2 * e, "rgba(255,255,255,.22)", -0.4); };
      if (dv) cal(-11, T.poil); else { ell(g, x, y - 1 * e, r * 1.02, r * 1.1); g.lineWidth = 2.4; g.stroke(); g.fillStyle = T.poil; g.fill(); }
      const co = T.coiffe; g.strokeStyle = N; g.lineWidth = 2.4;
      if (co === "shako" || co === "plume") { const yb = y - 9 * e, hh = 17 * e; g.beginPath(); g.moveTo(x - 14 * e, yb); g.lineTo(x - 15.5 * e, yb - hh); g.quadraticCurveTo(x, yb - hh - 6 * e, x + 15.5 * e, yb - hh); g.lineTo(x + 14 * e, yb); g.quadraticCurveTo(x, yb + 5 * e, x - 14 * e, yb); g.stroke(); g.save(); g.translate(x, 0); g.fillStyle = cache(g, "sh" + T.haut + e, () => lin(g, -15 * e, 0, 15 * e, 0, [teinte(T.haut, 0.1), [0.3, teinte(T.haut, 0.35)], [1, teinte(T.haut, -0.4)]])); g.fill(); g.restore(); g.strokeStyle = T.accent; g.lineWidth = 2.6 * e; g.beginPath(); g.moveTo(x - 14 * e, yb - 1 * e); g.quadraticCurveTo(x, yb + 4 * e, x + 14 * e, yb - 1 * e); g.stroke(); if (dv) { const X = x + s * 12 * e; rond(g, X, yb - 8.5 * e, 3.6 * e * Math.max(0.3, c), T.accent); g.beginPath(); g.ellipse(x + s * 6 * e, yb + 1 * e, 11 * e, 3.4 * e, 0, 0, PI); g.fillStyle = "#1B0F33"; g.fill(); }
        const pl = co === "plume" ? 22 : 11; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 2 * e, yb - hh - 3 * e); g.bezierCurveTo(x - 9 * e, yb - hh - pl * 0.7 * e, x - 6 * e + bal, yb - hh - pl * 1.2 * e, x + 4 * e + bal, yb - hh - pl * 1.1 * e); g.bezierCurveTo(x + 9 * e + bal, yb - hh - pl * 0.8 * e, x + 6 * e, yb - hh - 6 * e, x + 2 * e, yb - hh - 3 * e); g.closePath(); g.stroke(); g.fillStyle = co === "plume" ? "#FBFAFE" : R; g.fill(); }
      else if (co === "haut") { const yb = y - 11 * e; g.beginPath(); g.moveTo(x - 12 * e, yb); g.lineTo(x - 13 * e, yb - 22 * e); g.quadraticCurveTo(x, yb - 26 * e, x + 13 * e, yb - 22 * e); g.lineTo(x + 12 * e, yb); g.closePath(); g.stroke(); g.save(); g.translate(x, 0); g.fillStyle = cache(g, "hf" + e, () => lin(g, -13 * e, 0, 13 * e, 0, ["#3A3060", [0.3, "#5D5190"], [1, "#0F0A20"]])); g.fill(); g.restore(); g.fillStyle = T.accent; g.fillRect(x - 12 * e, yb - 6 * e, 24 * e, 4.6 * e); ell(g, x, yb, 21 * e, 4.6 * e); g.stroke(); g.fillStyle = "#1F1836"; g.fill(); ell(g, x - 5 * e, yb - 1 * e, 10 * e, 1.4 * e, "rgba(255,255,255,.25)"); }
      else if (co === "charlotte") { g.beginPath(); g.ellipse(x, y - 9 * e, 17.5 * e, 13 * e, 0, PI * 0.98, PI * 2.02); g.quadraticCurveTo(x, y - 4 * e, x - 17 * e, y - 9 * e); g.closePath(); g.stroke(); g.fillStyle = "#BFE3F5"; g.fill(); ell(g, x - 6 * e, y - 16 * e, 6 * e, 3 * e, "rgba(255,255,255,.6)", -0.4); g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = 1.2; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(x + i * 6 * e, y - 8 * e); g.lineTo(x + i * 4.6 * e, y - 13 * e); } g.stroke(); }
      else if (co === "bandeau") { g.strokeStyle = T.accent; g.lineWidth = 4 * e; g.beginPath(); g.moveTo(x - 15 * e, y - 6 * e); g.quadraticCurveTo(x + s * 6 * e, y - 13 * e, x + 15 * e, y - 6 * e); g.stroke(); }
      else if (co === "aigrette") { for (let i = -2; i <= 2; i++) { const a = i * 0.36 + bal * 0.02; g.save(); g.translate(x, y - 15 * e); g.rotate(a); ell(g, 0, -15 * e, 4.4 * e, 14 * e, i % 2 ? T.accent : teinte(T.tissu, 0.3)); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = "rgba(38,7,109,.3)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -3 * e); g.lineTo(0, -26 * e); g.stroke(); g.restore(); } rond(g, x + s * 11 * e, y - 13 * e, 3.4 * e, "#FF7FA8"); }
      if (!dv) arriere(); };
    const L = [[S.jambe[0][1][2] - 6, () => jambe(0)], [S.jambe[1][1][2] - 6, () => jambe(1)], [-0.5, torse], [0.5, tete]]; for (const m of [0, 1]) { const q = S.bras[m]; L.push([(q[1][2] + q[2][2] * 1.6) / 2.6, () => bras(m)]); mains[m] = q[2]; }
    if (T.bas === "jupe" || T.bas === "robe") { L[0][0] = Math.min(L[0][0], -1); L[1][0] = Math.min(L[1][0], -0.9); }
    L.sort((a, b2) => a[0] - b2[0]).forEach(q => q[1]()); S.mains = mains; return S;
  }
  const CACHES = new WeakMap(), cache = (g, k, f) => { let m = CACHES.get(g); if (!m) CACHES.set(g, m = {}); return m[k] || (m[k] = f()); };
  // La silhouette en fils lumineux, quand le courant est coupé.
  function neon(g, S, coul) { g.save(); g.lineCap = g.lineJoin = "round"; g.globalCompositeOperation = "lighter"; const L = [...S.bras, ...S.jambe, (() => { const a = S.bras[0][0], b = S.bras[1][0], c = S.jambe[0][0], d = S.jambe[1][0], v = 0.62, w = 0.3, m = q => [mix(q[0], S.bassin[0], w), mix(a[1], c[1], v)]; return [S.cou, a, m(a), c, d, m(b), b, S.cou]; })()]; for (const [w, a] of [[9, 0.14], [4.5, 0.3], [1.8, 0.95]]) { g.strokeStyle = voile(coul, a); g.lineWidth = w; for (const q of L) { g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } rond(g, S.tete[0], S.tete[1], 17 * S.e); g.stroke(); } g.restore(); for (const q of S.bras) { const m = q[2]; lueur(g, m[0], m[1], 26, "#B9A6F0", 0.9); } }

  /* ----- La seringue (sans aiguille, bouchon en place), en volume : des cylindres vus sous n'importe quel angle ----- */
  const LIQUIDES = ["#F28A3C", "#3FB6E8", "#E2559B"];
  function seringue(g, x, y, ax, e, k, lum) {                                       // ax : direction de l'axe, vers le bouchon
    const l = Math.max(0.05, Math.hypot(ax[0], ax[1])), z = ax[2], q = LIQUIDES[k % 3]; g.save(); g.translate(x, y); g.rotate(Math.atan2(ax[1], ax[0])); g.scale(e, e); const haut = Math.cos(Math.atan2(ax[1], ax[0])) < 0 ? -1 : 1; g.scale(1, haut);
    if (lum) { g.globalCompositeOperation = "lighter"; g.drawImage(halo(q), -52 * l - 18, -40, 104 * l + 36, 80); g.globalCompositeOperation = "source-over"; }
    const cyl = (a, b, r, col, bord, coul2) => { const m = r * Math.abs(z), x0 = a * l, x1 = b * l; g.beginPath(); g.ellipse(x0, 0, m, r, 0, PI / 2, PI * 1.5); g.ellipse(x1, 0, m, r, 0, -PI / 2, PI / 2); g.closePath(); if (bord) { g.strokeStyle = N; g.lineWidth = bord; g.stroke(); } g.fillStyle = col[0] === "#" ? volume(g, col, r) : col; g.fill(); if (m > 0.6) { g.beginPath(); g.ellipse(z > 0 ? x1 : x0, 0, m, r, 0, 0, 6.2832); g.fillStyle = coul2 || teinte(col[0] === "#" ? col : "#FFFFFF", 0.3); g.fill(); if (bord) { g.lineWidth = bord * 0.4; g.stroke(); } } };
    const L = [[-42, -39, () => cyl(-42, -39, 7, "#EDE9F8", 2.2)], [-39, -18, () => cyl(-39, -18, 2.3, "#CFC7E8", 2)], [-19, -16, () => cyl(-19, -16, 11.5, "#EDE9F8", 2.2)], [-16, 20, () => { cyl(-16, 20, 7.8, "#F4F8FD", 2.4); cyl(-3, 19, 6.6, q, 0, teinte(q, 0.3)); cyl(-7, -3, 6.8, "#3B2A6E", 0, "#5A4796"); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-14 * l, -5.6, 32 * l, 2.1); g.strokeStyle = "rgba(38,7,109,.75)"; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 6; i++) { const u = (-1 + i * 3.6) * l; g.moveTo(u, 7.4); g.lineTo(u, i % 2 ? 4.4 : 2.6); } g.stroke(); if (l > 0.45) { g.save(); g.translate(8 * l, -0.4); g.scale(l, haut); medaillon(g, 0, 0, 5.8); g.restore(); } }], [20, 26, () => cyl(20, 26, 3, "#EDE9F8", 2)], [25, 40, () => cyl(25, 40, 4.6, Y, 2.2)]];
    L.sort((a, b) => z > 0 ? a[0] - b[0] : b[0] - a[0]).forEach(u => u[2]()); g.restore();
  }

  /* ----- Les décors : chaque lieu a sa lumière, sa matière et son public ----- */
  const HABITS = ["#7A5CD0", "#EC7739", "#3E9B76", "#E5B4D9", "#8FC7E8", "#ECD567", "#D8402B", "#F4F1FB", "#4FA3D9"], PEAUX = ["#F2CBAA", "#D9A071", "#C68642", "#8D5A3B", "#F6D3B8"], POILS = ["#2A1B2E", "#5A2F1E", "#E3B75B", "#8A8596", "#1B1220", "#A3502B"];
  // Un rang de spectateurs, en bande répétable de w unités : têtes, épaules, quelques charlottes et bras levés.
  function rang(w, h, pas, t, graine, r, o) {
    const c = toile(w * r, h * r), g = c.getContext("2d"), a = alea(graine); g.scale(r, r); const nb = Math.round(w / pas), p = w / nb;
    for (let i = 0; i < nb; i++) for (const d of i === 0 ? [0, w] : [0]) {
      const x = (i + 0.5) * p + (i ? (a() - 0.5) * p * 0.3 : 0) + d, y = h - t * 1.9 + (i ? a() * t * 0.3 : 0), ha = o.ombre || HABITS[Math.floor(a() * 9)], pe = o.ombre || PEAUX[Math.floor(a() * 5)], po = o.ombre || POILS[Math.floor(a() * 6)], ch = a() < 0.22, leve = a() < (o.leve || 0);
      if (leve) for (const s of [-1, 1]) { g.strokeStyle = ha; g.lineWidth = t * 0.42; g.lineCap = "round"; g.beginPath(); g.moveTo(x + s * t * 0.85, y + t * 1.5); g.quadraticCurveTo(x + s * t * 1.5, y + t * 0.3, x + s * t * 1.05, y - t * 1.05); g.stroke(); rond(g, x + s * t * 1.05, y - t * 1.15, t * 0.27, pe); }
      g.fillStyle = ha; g.beginPath(); g.moveTo(x - t * 1.3, h); g.quadraticCurveTo(x - t * 1.25, y + t * 1.0, x - t * 0.35, y + t * 0.85); g.lineTo(x + t * 0.35, y + t * 0.85); g.quadraticCurveTo(x + t * 1.25, y + t * 1.0, x + t * 1.3, h); g.fill();
      if (o.dos) { rond(g, x, y, t * 0.78, po); if (ch) { ell(g, x, y - t * 0.2, t * 0.86, t * 0.7, o.ombre || "#BFE3F5"); } if (o.lisere) { g.strokeStyle = o.lisere; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, t * 0.76, PI * 1.12, PI * 1.88); g.stroke(); g.beginPath(); g.moveTo(x - t * 1.2, y + t * 1.3); g.quadraticCurveTo(x - t * 1.05, y + t * 0.95, x - t * 0.4, y + t * 0.88); g.moveTo(x + t * 1.2, y + t * 1.3); g.quadraticCurveTo(x + t * 1.05, y + t * 0.95, x + t * 0.4, y + t * 0.88); g.stroke(); } }
      else { rond(g, x, y, t * 0.72, pe); g.fillStyle = ch ? "#BFE3F5" : po; g.beginPath(); g.arc(x, y - t * 0.1, t * 0.75, PI * 1.02, PI * 1.98); g.fill(); if (t > 5) { rond(g, x - t * 0.26, y + t * 0.08, t * 0.09, "#1B0F33"); rond(g, x + t * 0.26, y + t * 0.08, t * 0.09, "#1B0F33"); g.strokeStyle = "#7A2A3A"; g.lineWidth = t * 0.09; g.beginPath(); g.arc(x, y + t * 0.2, t * 0.24, 0.3, PI - 0.3); g.stroke(); } }
    }
    if (o.voile) { g.globalCompositeOperation = "source-atop"; g.fillStyle = o.voile; g.fillRect(0, 0, w, h); }
    return c;
  }
  const sol3 = (g, x0, x1, y0, y1, fx, fy, pas, coul, lw) => { g.strokeStyle = coul; g.lineWidth = lw || 1; g.beginPath(); for (let x = fx - 1400; x <= fx + 1400; x += pas) { const k = (y0 - fy) / (y1 - fy); g.moveTo(fx + (x - fx) * k, y0); g.lineTo(x, y1); } g.stroke(); };
  const lattes = (g, y0, y1, fy, c, graine) => {                                   // plancher en perspective : lames vers le point de fuite, veines, joints
    const a = alea(graine), fx = 180; for (let x = -900; x < 1260; x += 46) { const k = (y0 - fy) / (y1 - fy), col = teinte(c, (a() - 0.55) * 0.22); poly(g, [[fx + (x - fx) * k, y0], [fx + (x + 46 - fx) * k, y0], [x + 46, y1], [x, y1]], col); for (let j = 0; j < 3; j++) { const u = a(), y = mix(y0, y1, u * u), q = (y - fy) / (y1 - fy); g.fillStyle = "rgba(20,6,40,.18)"; g.fillRect(fx + (x - fx) * q, y, 46 * q, 1); } } sol3(g, 0, W, y0, y1, fx, fy, 46, "rgba(30,10,30,.28)", 1); };
  const rideau = (g, x0, x1, y0, y1, c, n, bas) => { const p = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + i * p; g.fillStyle = lin(g, x, 0, x + p, 0, [teinte(c, -0.55), [0.3, c], [0.48, teinte(c, 0.24)], [0.7, c], [1, teinte(c, -0.6)]]); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + p + 0.6, y0); g.lineTo(x + p + 0.6, y1); if (bas) g.quadraticCurveTo(x + p / 2, y1 + bas, x, y1); else g.lineTo(x, y1); g.fill(); } };
  const lambrequin = (g, y, h, c, n, or) => { const p = W / n; for (let i = 0; i < n; i++) { const x = i * p; g.beginPath(); g.moveTo(x, y); g.lineTo(x + p, y); g.quadraticCurveTo(x + p, y + h * 0.55, x + p / 2, y + h); g.quadraticCurveTo(x, y + h * 0.55, x, y); g.fillStyle = lin(g, x, 0, x + p, 0, [teinte(c, -0.5), [0.4, teinte(c, 0.18)], [1, teinte(c, -0.55)]]); g.fill(); g.strokeStyle = or; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h * 0.32); g.quadraticCurveTo(x + 2, y + h * 0.62, x + p / 2, y + h); g.quadraticCurveTo(x + p - 2, y + h * 0.62, x + p, y + h * 0.32); g.stroke(); rond(g, x + p, y + h * 0.36, 3.6, or); } };
  const arbre = (g, x, y, r, c, a) => { g.fillStyle = teinte(c, -0.45); g.fillRect(x - r * 0.09, y - r * 0.2, r * 0.18, r * 1.1); for (let i = 0; i < 16; i++) { const u = a() * 6.28, d = a() * r * 0.62; rond(g, x + Math.cos(u) * d, y - r * 0.75 + Math.sin(u) * d * 0.8, r * (0.24 + a() * 0.16), teinte(c, (Math.cos(u + 2.3)) * 0.2)); } };
  const sapin = (g, x, y, h, c) => { for (let i = 0; i < 4; i++) { const u = i / 4, w = h * (0.13 + u * 0.13), y0 = y - h + u * h * 0.72; poly(g, [[x, y0], [x + w, y0 + h * 0.34], [x - w, y0 + h * 0.34]], teinte(c, -0.12 * (3 - i))); poly(g, [[x, y0], [x + w * 0.5, y0 + h * 0.2], [x - w * 0.62, y0 + h * 0.3]], voile("#EAF6FF", 0.35)); } };
  const enseigne = (g, t, x, y, px, c) => { g.save(); g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = "#2A0B1E"; g.lineWidth = 7; g.strokeText(t, x, y + 2); g.strokeStyle = c; g.lineWidth = 3; g.strokeText(t, x, y); g.fillStyle = "#FFF9E4"; g.fillText(t, x, y); g.restore(); };
  const vignette = (g, c, a) => { const q = g.createRadialGradient(180, 330, 150, 180, 330, 400); q.addColorStop(0, voile(c, 0)); q.addColorStop(1, voile(c, a)); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  const flaque = (g, x, y, a, b, c, k) => { g.save(); g.translate(x, y); g.scale(1, b / a); const q = g.createRadialGradient(0, 0, 0, 0, 0, a); q.addColorStop(0, voile(c, k)); q.addColorStop(0.7, voile(c, k * 0.45)); q.addColorStop(1, voile(c, 0)); g.fillStyle = q; g.fillRect(-a, -a, 2 * a, 2 * a); g.restore(); };

  // Une scène : fond(g, r) peint une fois ; rangs : bandes de public [y, vitesse de défilement, amplitude] ; faisceaux : projecteurs [x, y, couleur] ; vie : ce qui bouge.
  const SCENES = {
    gymnase: { nuit: 0, lampe: "#FFB84D", poudre: "#FFF2C9",
      fond(g) {
        g.fillStyle = lin(g, 0, 58, 0, FOND, ["#D9C29A", "#F1E2C0"]); g.fillRect(0, 0, W, H); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "#8A5A34" : "#A06C40"; poly(g, [[-40 + i * 74, 58], [-20 + i * 74, 58], [40 + i * 46, 96], [28 + i * 46, 96]]); g.fill(); } g.fillStyle = "#6E4526"; g.fillRect(0, 92, W, 8);
        for (const x of [22, 132, 242]) { boite(g, x - 4, 112, 104, 112, 4, "#7A5231"); g.fillStyle = lin(g, 0, 116, 0, 220, ["#BFE4F7", [0.6, "#FFF4D2"], [1, "#FFE2A6"]]); g.fillRect(x, 116, 96, 104); const a = alea(x); for (let i = 0; i < 6; i++) rond(g, x + 8 + i * 16, 222 - a() * 12, 12 + a() * 6, i % 2 ? "#8DB37A" : "#A9C88C"); g.fillStyle = "#F4E8CC"; g.fillRect(x - 4, 220, 104, 14); g.fillStyle = "#7A5231"; for (let i = 1; i < 3; i++) g.fillRect(x + i * 32 - 1.5, 116, 3, 104); g.fillRect(x, 164, 96, 3); g.fillRect(x - 6, 220, 108, 5); }
        g.fillStyle = "#EAD6AC"; g.fillRect(0, 234, W, FOND - 234); for (const x of [6, 300]) { g.fillStyle = "#8A5A34"; g.fillRect(x, 246, 5, 156); g.fillRect(x + 48, 246, 5, 156); for (let y = 252; y < 400; y += 13) { g.fillStyle = "#C48A54"; boite(g, x, y, 53, 5, 2); g.fill(); g.fillStyle = "rgba(60,30,10,.28)"; g.fillRect(x + 5, y + 5, 43, 2); } }
        boite(g, 92, 246, 176, 34, 6, "#4B2FA0"); g.strokeStyle = "#ECD567"; g.lineWidth = 2; g.stroke(); texte(g, "RÉPÉTITION GÉNÉRALE", 180, 264, 13, Y);
        g.fillStyle = "#8A5A34"; g.fillRect(70, 372, 220, 7); g.fillStyle = "#6E4526"; for (const x of [80, 180, 274]) g.fillRect(x, 378, 6, 34); g.fillStyle = "#C9B083"; g.fillRect(0, FOND - 12, W, 12);
        lattes(g, FOND, H, 250, "#CF9154", 3); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 3; ell(g, 180, 512, 128, 34); g.stroke(); g.strokeStyle = "rgba(75,47,160,.55)"; g.lineWidth = 4; g.beginPath(); g.moveTo(40, FOND); g.lineTo(-90, H); g.moveTo(320, FOND); g.lineTo(450, H); g.moveTo(0, 446); g.lineTo(W, 446); g.stroke();
        g.save(); g.globalCompositeOperation = "lighter"; for (const x of [70, 180, 290]) { poly(g, [[x - 46, 118], [x + 46, 118], [x + 150, H], [x + 6, H]], lin(g, 0, 118, 0, H, ["rgba(255,236,180,.20)", "rgba(255,226,150,.06)"])); poly(g, [[x + 34, 446], [x + 86, 446], [x + 128, 560], [x + 50, 560]], "rgba(255,240,190,.17)"); } g.restore(); vignette(g, "#5A2F1E", 0.28); },
      rangs: (r) => [{ c: rang(220, 58, 31, 11, 21, r, {}), y: 326, x: 70, w: 220, amp: 2.4 }], devant: null },
    kiosque: { nuit: 0.15, lampe: "#FFD36B", poudre: "#FFE3A8",
      fond(g) {
        const a = alea(8); g.fillStyle = lin(g, 0, 58, 0, FOND, ["#5B4A9E", [0.28, "#C5608F"], [0.6, "#FF9A5A"], [1, "#FFDA8A"]]); g.fillRect(0, 0, W, H); lueur(g, 262, 312, 190, "#FFE08A", 0.9); rond(g, 262, 312, 27, "#FFF6D0");
        for (let i = 0; i < 7; i++) { ell(g, a() * W, 120 + a() * 130, 40 + a() * 50, 4 + a() * 5, "rgba(255,214,190,.35)"); } for (let i = 0; i < 9; i++) arbre(g, i * 46 - 6, 366, 30 + a() * 20, "#8A4A62", a); g.fillStyle = lin(g, 0, 352, 0, FOND, ["#7C7A3C", "#4E5A34"]); g.fillRect(0, 352, W, 80); flaque(g, 262, 372, 110, 22, "#FFE08A", 0.5); arbre(g, 26, 384, 74, "#5A3A55", a); arbre(g, 342, 390, 64, "#54344F", a);
        g.fillStyle = "#3B2A4E"; poly(g, [[-20, 58], [380, 58], [380, 92], [180, 112], [-20, 92]]); g.fill(); for (let i = 0; i < 12; i++) poly(g, [[180, 40], [-30 + i * 36, 100 - Math.abs(i - 5.5) * -0.6], [-12 + i * 36, 100 - Math.abs(i - 5) * -0.6]], i % 2 ? "#46325C" : "#543C6C"); g.strokeStyle = "#E9C77B"; g.lineWidth = 3; g.beginPath(); for (let x = -6; x < 370; x += 24) { g.moveTo(x, 104); g.arc(x + 12, 104, 12, PI, 0, true); } g.stroke();
        for (const x of [14, 100, 260, 346]) { const w = x === 14 || x === 346 ? 11 : 7; g.fillStyle = lin(g, x - w / 2, 0, x + w / 2, 0, ["#F7E2BC", "#8E6A6A"]); g.fillRect(x - w / 2, 104, w, FOND - 90); g.fillStyle = "#E9C77B"; g.fillRect(x - w, 126, 2 * w, 4); for (const d of [-1, 1]) { g.strokeStyle = "#E9C77B"; g.lineWidth = 2; g.beginPath(); g.arc(x + d * 13, 118, 12, d > 0 ? PI : PI * 1.5, d > 0 ? PI * 1.5 : 0); g.stroke(); } }
        g.fillStyle = "#F2DDB8"; g.fillRect(0, 362, W, 5); g.fillRect(0, 408, W, 6); for (let x = 5; x < W; x += 13) { g.fillStyle = lin(g, x, 0, x + 5, 0, ["#FFF0D2", "#A98678"]); g.fillRect(x, 366, 4, 43); }
        lattes(g, FOND, H, 268, "#A8684A", 5); flaque(g, 250, 470, 170, 46, "#FFD080", 0.5); g.strokeStyle = "rgba(255,226,170,.5)"; g.lineWidth = 3; ell(g, 180, 508, 150, 44); g.stroke(); g.fillStyle = "rgba(60,20,60,.32)"; for (const x of [100, 260]) poly(g, [[x - 3, FOND], [x + 3, FOND], [x - 100, H], [x - 124, H]]), g.fill(); vignette(g, "#2E123E", 0.4); },
      rangs: r => [{ c: rang(360, 44, 24, 8, 5, r, { voile: "rgba(110,40,80,.38)" }), y: 332, amp: 2 }], devant: { ombre: "#2A1238", lisere: "#FFB36B" },
      vie(g, t, u) { for (let i = 0; i < 12; i++) { const x = 12 + i * 30.5, y = 112 + 9 * Math.sin(i * 1.05); rond(g, x, y + 9, 5.6, ["#FF8A5A", "#FFD36B", "#FF9FB5"][i % 3]); lueur(g, x, y + 9, 18, "#FFD36B", 0.4 + 0.25 * u); } } },
    cabaret: { nuit: 0.6, lampe: "#FFC86B", poudre: "#FFD9A0", proj: [[70, 66, "#FFE3B0"], [290, 66, "#FF9DB5"]],
      fond(g) {
        g.fillStyle = "#16060F"; g.fillRect(0, 0, W, H); rideau(g, 0, W, 60, FOND + 4, "#A3162F", 13); g.fillStyle = lin(g, 0, 60, 0, FOND, ["rgba(20,2,14,.72)", [0.45, "rgba(20,2,14,.12)"], [1, "rgba(20,2,14,.4)"]]); g.fillRect(0, 60, W, FOND - 56); flaque(g, 180, 300, 190, 190, "#FF9A6B", 0.3);
        boite(g, 72, 124, 216, 46, 12, "#2B0A1C"); g.strokeStyle = "#E9B84F"; g.lineWidth = 3; g.stroke(); enseigne(g, "L'ÉPROUVETTE", 180, 148, 23, "#FF5F86");
        g.save(); rideau(g, -8, 48, 60, 470, "#7D0F26", 3, 10); rideau(g, 312, 368, 60, 470, "#7D0F26", 3, 10); g.restore(); for (const d of [0, 1]) { const x = d ? 316 : 44; g.fillStyle = "#E9B84F"; boite(g, d ? 312 : 0, 300, 48, 7, 3); g.fill(); rond(g, x, 304, 6, "#F6D98A"); }
        lambrequin(g, 58, 42, "#B81C38", 6, "#E9B84F"); lattes(g, FOND, 560, 262, "#5E2C2A", 9); flaque(g, 180, 506, 170, 46, "#FFDCA0", 0.62); g.fillStyle = lin(g, 0, 556, 0, 578, ["#E9B84F", "#7A4A16"]); g.fillRect(0, 556, W, 8); g.fillStyle = "#2B0A1C"; g.fillRect(0, 564, W, 60); for (let i = 0; i < 9; i++) { g.strokeStyle = "rgba(233,184,79,.35)"; g.lineWidth = 1.5; boite(g, 6 + i * 39.5, 570, 32, 40, 6); g.stroke(); } vignette(g, "#0A0208", 0.55); },
      rangs: () => [], devant: { ombre: "#12040E", lisere: "#FF8A6B" },
      vie(g, t, u) { for (let i = 0; i < 24; i++) { const h = i < 12, x = 78 + (i % 12) * 18.5, y = h ? 124 : 170, on = (Math.floor(t * 2.4) + i) % 3 !== 0; rond(g, x, y, 2.6, on ? "#FFF2C2" : "#8A6430"); if (on) lueur(g, x, y, 9, "#FFC86B", 0.7); } for (const [x, y] of [[52, 590], [306, 594]]) { ell(g, x, y + 14, 36, 8, "#3A0E22"); g.fillStyle = "#1C0612"; g.fillRect(x - 2, y + 14, 4, 30); poly(g, [[x - 9, y - 4], [x + 9, y - 4], [x + 5, y - 17], [x - 5, y - 17]], "#FFB65E"); g.fillStyle = "#E9B84F"; g.fillRect(x - 1.5, y - 4, 3, 15); lueur(g, x, y - 8, 48, "#FF9A4A", 0.5 + 0.06 * Math.sin(t * 7 + x)); } } },
    parade: { nuit: 0, lampe: "#FFFFFF", poudre: "#FFFFFF", marche: 58,
      fond(g) { g.fillStyle = lin(g, 0, 58, 0, 330, ["#5FB6EA", "#D8F0FA"]); g.fillRect(0, 0, W, H); for (const [x, y, r] of [[60, 104, 20], [250, 92, 26], [330, 130, 16]]) for (let i = -2; i <= 2; i++) rond(g, x + i * r * 0.8, y - (2 - Math.abs(i)) * r * 0.3, r * (0.9 - Math.abs(i) * 0.18), "rgba(255,255,255,.85)"); lueur(g, 330, 70, 150, "#FFF3C2", 0.7); g.fillStyle = "#B9B3C6"; g.fillRect(0, 400, W, 26); g.fillStyle = "#8C869C"; g.fillRect(0, 424, W, 6); g.fillStyle = lin(g, 0, 430, 0, H, ["#6C6880", "#4A4660"]); g.fillRect(0, 430, W, H - 430); const a = alea(4); for (let i = 0; i < 420; i++) { g.fillStyle = a() < 0.5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.1)"; const y = 432 + a() * 188; g.fillRect(a() * W, y, 1 + (y - 430) / 60, 1 + (y - 430) / 120); } },
      rues(r) { const c = toile(720 * r, 300 * r), g = c.getContext("2d"), a = alea(77), M = [["#F2C28A", "PHARMACIE"], ["#E89A8C", "BOULANGERIE"], ["#A9C9B4", "FLEURS"], ["#D9C6E8", "LIBRAIRIE"], ["#F0DC9A", "CAFÉ DU LOT"], ["#9CC2DD", "JOUETS"], ["#EBB59E", "ÉPICERIE"], ["#C9D2A2", "COIFFEUR"]]; g.scale(r, r); M.forEach(([col, nom], i) => { const x = i * 90, h = 168 + a() * 62, y = 300 - h; g.fillStyle = lin(g, x, 0, x + 90, 0, [teinte(col, 0.18), teinte(col, -0.12)]); g.fillRect(x, y, 90, h); poly(g, [[x - 2, y], [x + 92, y], [x + 80, y - 26], [x + 10, y - 26]], "#59627E"); g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(x + 12, y - 24, 66, 5); g.fillStyle = "rgba(60,30,60,.22)"; g.fillRect(x, y, 90, 6); for (let v = 0; v < 2; v++) for (let j = 0; j < 2; j++) { const X = x + 14 + j * 36, Y2 = y + 18 + v * 52; if (Y2 > 190) continue; boite(g, X - 2, Y2 - 2, 30, 40, 3, "#FBF6EA"); g.fillStyle = lin(g, X, Y2, X + 26, Y2 + 36, ["#8FC3DE", [0.5, "#DDF2FB"], [1, "#6FA4C4"]]); g.fillRect(X, Y2, 26, 36); g.fillStyle = "#FBF6EA"; g.fillRect(X + 12, Y2, 2, 36); g.fillStyle = teinte(col, -0.4); g.fillRect(X - 8, Y2 - 2, 6, 40); g.fillRect(X + 28, Y2 - 2, 6, 40); g.fillStyle = "#4E7F4A"; for (let q = 0; q < 5; q++) rond(g, X + 1 + q * 6, Y2 + 38, 4, q % 2 ? "#5E9457" : "#D9506B"); } boite(g, x + 4, 214, 82, 18, 3, "#3A2A5E"); texte(g, nom, x + 45, 224, 10, "#FFF6D8"); for (let q = 0; q < 6; q++) { g.fillStyle = q % 2 ? "#FBFAFE" : i % 2 ? "#D8402B" : "#3E9B76"; g.beginPath(); g.moveTo(x + 5 + q * 13.4, 232); g.lineTo(x + 18.4 + q * 13.4, 232); g.lineTo(x + 18.4 + q * 13.4, 246); g.arc(x + 11.7 + q * 13.4, 246, 6.7, 0, PI); g.fill(); } g.fillStyle = "#4B5672"; g.fillRect(x + 8, 254, 74, 46); g.fillStyle = "rgba(255,240,190,.55)"; g.fillRect(x + 12, 258, 44, 42); }); return c; },
      rangs: r => [{ c: rang(360, 46, 24, 9, 31, r, { leve: 0.35 }), y: 366, amp: 3, vit: 1 }], devant: null, dalles: 1 },
    theatre: { nuit: 0.6, lampe: "#B9A6F0", poudre: "#E8DCFF", proj: [[60, 66, "#FF9AD0"], [300, 66, "#8FF0DC"]],
      fond(g) {
        g.fillStyle = lin(g, 0, 58, 0, FOND, ["#160C38", "#3A2478"]); g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 58, W, FOND - 58); g.clip(); for (let i = 0; i < 28; i++) { const a0 = PI + i * PI / 28, a1 = a0 + PI / 28; poly(g, [[180, 392], [180 + Math.cos(a0) * 420, 392 + Math.sin(a0) * 420], [180 + Math.cos(a1) * 420, 392 + Math.sin(a1) * 420]], i < 14 ? (i % 2 ? "rgba(255,120,190,.17)" : "rgba(255,120,190,.05)") : (i % 2 ? "rgba(110,240,215,.15)" : "rgba(110,240,215,.05)")); } for (const [q, c] of [[122, "#5A3FA8"], [104, "#22134F"], [96, "#6D4FC4"], [86, "#2A1860"]]) { g.beginPath(); g.arc(180, 392, q, PI, 0); g.fillStyle = c; g.fill(); } g.restore();
        texte(g, "DUEL", 180, 344, 34, "#CDBBFF"); rideau(g, -8, 40, 58, 480, "#2F1F78", 3, 10); rideau(g, 320, 368, 58, 480, "#2F1F78", 3, 10); lattes(g, FOND, 560, 262, "#3E2F66", 12);
        g.fillStyle = "#241650"; g.beginPath(); g.ellipse(66, 452, 48, 13, 0, 0, PI); g.lineTo(18, 438); g.lineTo(114, 438); g.closePath(); g.fill(); ell(g, 66, 440, 48, 13, "#6D4FC4"); ell(g, 66, 440, 42, 10.5, "#8468DE"); flaque(g, 180, 508, 150, 42, "#C9FFF2", 0.4); g.fillStyle = "#8E78D8"; g.fillRect(0, 556, W, 6); g.fillStyle = "#130A30"; g.fillRect(0, 562, W, 60); vignette(g, "#070318", 0.55); },
      rangs: () => [], devant: { ombre: "#0C0524", lisere: "#9C86F0" } },
    glace: { nuit: 0.35, lampe: "#BFF0FF", poudre: "#EAF8FF", glisse: 26, reflet: 1, neige: 1,
      fond(g) {
        const a = alea(14); g.fillStyle = lin(g, 0, 58, 0, 372, ["#0E1B4E", [0.55, "#2C4C94"], [1, "#7FA9D9"]]); g.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) rond(g, a() * W, 60 + a() * 190, 0.5 + a() * 1.1, "rgba(255,255,255," + (0.4 + a() * 0.6) + ")"); lueur(g, 82, 124, 96, "#CFE6FF", 0.75); rond(g, 82, 124, 21, "#F4FAFF"); rond(g, 76, 118, 4, "#DCE9F5"); rond(g, 89, 130, 3, "#DCE9F5");
        poly(g, [[-10, 372], [40, 262], [88, 322], [150, 228], [214, 318], [262, 252], [372, 372]], "#5C7FBD"); poly(g, [[40, 262], [58, 285], [44, 292], [34, 284]], "#EAF6FF"); poly(g, [[150, 228], [178, 268], [158, 262], [148, 278], [128, 262]], "#EAF6FF"); poly(g, [[262, 252], [286, 280], [266, 276], [246, 280]], "#EAF6FF"); poly(g, [[-10, 380], [90, 318], [190, 366], [300, 312], [372, 360], [372, 392], [-10, 392]], "#3B5B9C"); for (let i = 0; i < 17; i++) sapin(g, i * 23 - 4, 392, 52 + a() * 40, i % 2 ? "#1F4A5E" : "#28586A");
        g.fillStyle = lin(g, 0, 388, 0, 422, ["#F4FAFF", "#B8D3EC"]); g.fillRect(0, 390, W, 30); g.fillStyle = "#4B2FA0"; g.fillRect(0, 398, W, 11); for (let i = 0; i < 4; i++) texte(g, i % 2 ? "CHAÎNE DU FROID" : "LOT LIBÉRÉ", 45 + i * 92, 404, 8.5, "#FFF6D8");
        g.fillStyle = lin(g, 0, 420, 0, H, ["#A9CDEB", [0.35, "#DDF1FC"], [1, "#7FB0D8"]]); g.fillRect(0, 420, W, H - 420); flaque(g, 82, 452, 60, 40, "#FFFFFF", 0.5); g.strokeStyle = "rgba(216,64,43,.4)"; g.lineWidth = 4; ell(g, 180, 510, 132, 38); g.stroke(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1; for (let i = 0; i < 26; i++) { const x = a() * W, y = 436 + a() * 170; g.beginPath(); g.ellipse(x, y, 20 + a() * 60, 5 + a() * 12, a() - 0.5, a() * 6, a() * 6 + 1.4); g.stroke(); } vignette(g, "#0B1B4A", 0.42); },
      rangs: r => [{ c: rang(360, 34, 19, 7, 41, r, { voile: "rgba(30,50,120,.3)" }), y: 360, amp: 2 }], devant: null,
      vie(g, t) { for (let i = 0; i < 15; i++) { const x = 12 + i * 24, y = 338 + 10 * Math.sin(PI * ((i % 5) / 4)); rond(g, x, y, 2.6, ["#FFD36B", "#FF8FA8", "#9CF0D0"][i % 3]); lueur(g, x, y, 11, ["#FFD36B", "#FF8FA8", "#9CF0D0"][i % 3], 0.6 + 0.2 * Math.sin(t * 2 + i)); } } },
    stade: { nuit: 0.55, lampe: "#57D6F2", poudre: "#E6FBFF", proj: [[34, 96, "#E9F6FF"], [326, 96, "#E9F6FF"], [130, 86, "#7FE3FF"], [230, 86, "#FFB3E0"]],
      fond(g, r) {
        g.fillStyle = lin(g, 0, 58, 0, 300, ["#060A26", "#1C2560"]); g.fillRect(0, 0, W, H); poly(g, [[0, 196], [180, 232], [360, 196], [360, 420], [0, 420]], "#141A48"); [0, 1, 2, 3, 4].forEach(i => { const y = 208 + i * 38, c = rang(360, 30, 11 + i * 2, 4.2 + i * 0.9, 60 + i, r, { leve: 0.15, voile: "rgba(14,18,70," + (0.55 - i * 0.07) + ")" }); g.drawImage(c, 0, y, W, 30); g.fillStyle = "rgba(120,150,255,.22)"; g.fillRect(0, y + 30, W, 2); });
        for (const x of [34, 326]) { g.strokeStyle = "#3C4782"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 110); g.lineTo(x, 300); g.stroke(); boite(g, x - 26, 76, 52, 32, 4, "#2A3268"); for (let i = 0; i < 8; i++) { rond(g, x - 18 + (i % 4) * 12, 84 + Math.floor(i / 4) * 15, 4.6, "#FFFFFF"); } lueur(g, x, 92, 88, "#CFE4FF", 0.95); }
        boite(g, 104, 118, 152, 72, 6, "#0A0E2C"); g.strokeStyle = "#57D6F2"; g.lineWidth = 2.5; g.stroke(); g.fillStyle = lin(g, 110, 124, 250, 184, ["#3A1E8E", "#7A2E9E"]); g.fillRect(110, 124, 140, 60); medaillon(g, 140, 154, 21); texte(g, "GRANDE", 204, 145, 15, "#FFFFFF"); texte(g, "NOCTURNE", 204, 163, 14, Y);
        g.fillStyle = "#4B2FA0"; g.fillRect(0, 398, W, 20); for (let i = 0; i < 4; i++) texte(g, i % 2 ? "ZÉRO BULLE" : "DOUBLE CONTRÔLE", 42 + i * 96, 409, 9, i % 2 ? "#57D6F2" : "#FFF6D8");
        for (let i = 0; i < 9; i++) { const y0 = FOND + 202 * Math.pow(i / 9, 1.5), y1 = FOND + 202 * Math.pow((i + 1) / 9, 1.5); g.fillStyle = i % 2 ? "#23794D" : "#2C8E59"; g.fillRect(0, y0, W, y1 - y0 + 1); } g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; ell(g, 180, 510, 150, 42); g.stroke(); g.beginPath(); g.moveTo(0, 510); g.lineTo(30, 510); g.moveTo(330, 510); g.lineTo(W, 510); g.stroke(); for (const x of [90, 270]) flaque(g, x, 500, 130, 40, "#E8FFF2", 0.3); vignette(g, "#04061E", 0.5); },
      rangs: () => [], devant: null,
      vie(g, t, u, calme) { const a = alea(Math.floor(calme ? 0 : t * 1.6)); for (let i = 0; i < 9 + u * 14; i++) lueur(g, a() * W, 212 + a() * 176, 7, "#FFFFFF", 0.75); } },
    chapiteau: { nuit: 0.4, lampe: "#FFD36B", poudre: "#FFE9B8", proj: [[90, 70, "#FFE3A0"], [270, 70, "#FF9A7A"]],
      fond(g) {
        g.fillStyle = "#2A0E1C"; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 58, W, 280); g.clip(); for (let i = 0; i < 22; i++) { const x0 = -330 + i * 48, x1 = x0 + 48; poly(g, [[180, 20], [x0 + 5, 338], [x1 + 5, 338]], i % 2 ? "#C93A35" : "#F1DFB8"); } g.fillStyle = lin(g, 0, 58, 0, 338, ["rgba(40,6,20,.62)", [0.5, "rgba(40,6,20,.1)"], [1, "rgba(40,6,20,.5)"]]); g.fillRect(0, 58, W, 280); g.restore(); lambrequin(g, 330, 26, "#C93A35", 10, "#ECC65A");
        for (const x of [48, 312]) { g.fillStyle = lin(g, x - 5, 0, x + 5, 0, ["#F6D98A", "#7A5316"]); g.fillRect(x - 4, 58, 8, 360); } g.strokeStyle = "#E6D8C0"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(112, 58); g.lineTo(104, 176); g.moveTo(166, 58); g.lineTo(158, 176); g.stroke(); boite(g, 98, 174, 66, 5, 2, "#F6D98A");
        g.fillStyle = lin(g, 0, FOND - 40, 0, H, ["#3A1020", "#1C0812"]); g.fillRect(0, 352, W, 70); ell(g, 180, 508, 214, 92, "#8E1F28"); ell(g, 180, 502, 214, 90, "#D8453B"); for (let i = 0; i < 26; i++) { const a = i * 2 * PI / 26; g.save(); g.translate(180 + Math.cos(a) * 206, 502 + Math.sin(a) * 85); rond(g, 0, 0, 4.4, "#ECC65A"); g.restore(); } ell(g, 180, 504, 198, 79, "#7A4A2A"); g.save(); ell(g, 180, 506, 196, 77); g.clip(); g.fillStyle = lin(g, 0, 428, 0, 590, ["#C08A50", "#E3B678"]); g.fillRect(-20, 420, 400, 180); const a = alea(6); for (let i = 0; i < 500; i++) { g.fillStyle = a() < 0.5 ? "rgba(110,60,20,.24)" : "rgba(255,240,200,.24)"; g.fillRect(a() * W, 428 + a() * 160, 2.4, 1.2); } g.restore(); g.save(); g.translate(180, 508); g.scale(1, 0.36); g.globalAlpha = 0.32; medaillon(g, 0, 0, 96); g.restore(); vignette(g, "#12040E", 0.5); },
      rangs: r => [{ c: rang(360, 40, 21, 8, 71, r, { voile: "rgba(60,12,30,.42)" }), y: 372, amp: 2.6 }], devant: { ombre: "#160510", lisere: "#FFB36B" },
      vie(g, t, u, calme, noir) { if (noir > 0.5) return; for (let i = 0; i < 16; i++) { const x = 8 + i * 23, y = 100 + 16 * Math.abs(Math.sin(i * PI / 5)); rond(g, x, y, 3, "#FFF2C2"); lueur(g, x, y, 13, "#FFD36B", (i + Math.floor(t * 2)) % 2 || calme ? 0.8 : 0.35); } } },
    escalier: { nuit: 0.5, lampe: "#FFE9A8", poudre: "#FFF3C9", proj: [[50, 66, "#FFE9B0"], [310, 66, "#D9B3FF"], [180, 62, "#FFFFFF"]], troupe: 1,
      fond(g) {
        g.fillStyle = lin(g, 0, 58, 0, FOND, ["#1C0B3E", "#5B2A8A"]); g.fillRect(0, 0, W, H); const a = alea(33); for (let i = 0; i < 46; i++) { const x = i * 8; g.fillStyle = lin(g, 0, 60, 0, 330, [voile("#F6D98A", 0.12 + a() * 0.4), voile("#B583F0", 0.12)]); g.fillRect(x, 60, 1.4 + a() * 2.4, 270); } for (let i = 0; i < 160; i++) rond(g, a() * W, 66 + a() * 250, 0.6 + a() * 1.1, "rgba(255,240,190," + (0.3 + a() * 0.6) + ")");
        const n = 11; for (let i = 0; i < n; i++) { const u = i / n, y = 208 + 210 * Math.pow(u, 1.12), y1 = 208 + 210 * Math.pow((i + 1) / n, 1.12), w = 84 + 118 * u; g.fillStyle = lin(g, 180 - w, 0, 180 + w, 0, ["#7A5A1C", [0.3, "#FFE9A8"], [0.5, "#FFFBEA"], [0.7, "#F3D07A"], [1, "#6E4C14"]]); g.fillRect(180 - w, y, 2 * w, (y1 - y) * 0.42); g.fillStyle = lin(g, 180 - w, 0, 180 + w, 0, ["#3A1E66", [0.5, "#9C6BD8"], [1, "#331A5C"]]); g.fillRect(180 - w, y + (y1 - y) * 0.42, 2 * w, (y1 - y) * 0.58 + 0.8); }
        for (const d of [-1, 1]) { g.strokeStyle = "#E9B84F"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(180 + d * 90, 186); g.quadraticCurveTo(180 + d * 130, 290, 180 + d * 208, 396); g.stroke(); g.strokeStyle = "#FFF0BE"; g.lineWidth = 1.6; g.stroke(); for (let i = 0; i < 7; i++) { const u = i / 6; g.fillStyle = "#C98E1F"; g.fillRect(180 + d * mix(92, 176, u) - 2, mix(190, 346, u), 4, 32); } }
        boite(g, 104, 112, 152, 46, 10, "#2A0F4E"); g.strokeStyle = "#E9B84F"; g.lineWidth = 3; g.stroke(); enseigne(g, "LA REVUE", 180, 136, 25, "#E9B84F"); rideau(g, -8, 34, 58, 480, "#4E1F86", 3, 10); rideau(g, 326, 368, 58, 480, "#4E1F86", 3, 10);
        g.fillStyle = lin(g, 0, FOND, 0, 560, ["#2B1550", "#58309A"]); g.fillRect(0, FOND, W, 150); sol3(g, 0, W, FOND, 560, 180, 300, 60, "rgba(200,170,255,.18)", 1); flaque(g, 180, 440, 110, 40, "#FFEFC0", 0.32); flaque(g, 180, 508, 150, 42, "#FFF3CF", 0.5); g.fillStyle = "#E9B84F"; g.fillRect(0, 556, W, 6); g.fillStyle = "#170A30"; g.fillRect(0, 562, W, 60); vignette(g, "#0B0320", 0.5); },
      rangs: () => [], devant: { ombre: "#100622", lisere: "#FFD98A" },
      vie(g, t) { for (let i = 0; i < 20; i++) { const x = 110 + (i % 10) * 15.6, y = i < 10 ? 112 : 158, on = (Math.floor(t * 2.4) + i) % 2; rond(g, x, y, 2.4, on ? "#FFF6D8" : "#8A6430"); if (on) lueur(g, x, y, 9, "#FFD36B", 0.7); } } },
    finale: { nuit: 0.55, lampe: "#ECD567", poudre: "#FFFFFF", proj: [[40, 64, "#FFE07A"], [120, 64, "#FF9AD0"], [240, 64, "#8FF0DC"], [320, 64, "#B9A6F0"]],
      fond(g, r) {
        g.fillStyle = lin(g, 0, 58, 0, FOND, ["#0B0530", "#3A1E8E"]); g.fillRect(0, 0, W, H); [0, 1, 2].forEach(i => g.drawImage(rang(360, 28, 12 + i * 2, 4.4 + i, 90 + i, r, { leve: 0.4, voile: "rgba(30,12,100,.5)" }), 0, 290 + i * 34, W, 28));
        ell(g, 180, 214, 116, 116, "#150A48"); for (let i = 0; i < 24; i++) { const a = i * PI / 12; poly(g, [[180, 214], [180 + Math.cos(a) * 110, 214 + Math.sin(a) * 110], [180 + Math.cos(a + PI / 12) * 110, 214 + Math.sin(a + PI / 12) * 110]], i % 2 ? "#4B2FA0" : "#5E3FBE"); } g.strokeStyle = "#ECD567"; g.lineWidth = 5; ell(g, 180, 214, 113, 113); g.stroke(); g.save(); g.globalAlpha = 0.95; medaillon(g, 180, 206, 62); g.restore();
        const d = [["#D8402B", "#FFFFFF"], ["#3E9B76", "#ECD567"], ["#4FA3D9", "#FFFFFF"], ["#EC7739", "#26076D"], ["#E5B4D9", "#7A5CD0"], ["#ECD567", "#D8402B"]]; d.forEach(([a, b], i) => { const x = [6, 40, 74, 262, 296, 330][i]; g.fillStyle = a; g.fillRect(x, 96, 24, 62); g.fillStyle = b; if (i % 2) { g.fillRect(x, 117, 24, 20); } else { rond(g, x + 12, 127, 7.5, b); } g.fillStyle = "rgba(10,2,40,.22)"; g.fillRect(x + 15, 96, 4, 62); g.fillStyle = "#C9C3DA"; g.fillRect(x - 2, 93, 28, 4); });
        poly(g, [[24, FOND - 8], [336, FOND - 8], [420, 560], [-60, 560]], lin(g, 0, FOND, 0, 560, ["#2A1670", "#6D4FC4"])); sol3(g, 0, W, FOND - 8, 560, 180, 296, 52, "rgba(236,213,103,.28)", 1.2); for (const y of [430, 452, 484, 526]) { g.fillStyle = "rgba(236,213,103,.24)"; g.fillRect(0, y, W, 1.4); } flaque(g, 180, 508, 160, 44, "#FFF6CF", 0.5); g.fillStyle = "#ECD567"; g.fillRect(0, 556, W, 6); g.fillStyle = "#100640"; g.fillRect(0, 562, W, 60); vignette(g, "#06021E", 0.5); },
      rangs: () => [], devant: { ombre: "#0A0428", lisere: "#C9B8FF" },
      vie(g, t, u, calme) { if (calme) return; g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 6; i++) { const a = -PI / 2 + Math.sin(t * 0.7 + i * 1.1) * 0.9, x = i < 3 ? 14 : 346; g.strokeStyle = voile(["#57F2D0", "#FF7AC4", "#ECD567"][i % 3], 0.22 + 0.25 * u); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 420); g.lineTo(x + Math.cos(a) * 460, 420 + Math.sin(a) * 460); g.stroke(); } g.restore(); } },
  };

  const TEINTE_M = ["#FF9A4D", "#6CC8F5", "#F29BD0"], OR = "#F7DC6A", VERT = "#7BE0B0", ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.5, 1];
  const DIT = { tot: "Trop tôt", tard: "Trop tard", main: "L'autre main", glisse: "Glissez !", geste: "Autre geste", lache: "Lâché trop tôt", toupie: "Encore en rotation", seule: "Les deux mains" };
  const GESTES = {
    H: { titre: "Le moulinet", l: ["Posez le doigt quand l'anneau se referme,", "gardez-le, relâchez quand il est vide."], k: "Clavier : flèche tenue, puis relâchée" },
    L: { titre: "Le grand lancer", l: ["Glissez vers le haut, dans le temps.", "En l'air, chaque toucher ajoute un tour :", "finissez avant le retour, c'est mieux payé."], k: "Clavier : flèche du haut" },
    P: { titre: "La passe dans le dos", l: ["Glissez dans le sens des chevrons,", "dans le temps."], k: "Clavier : flèche du bas" },
    X: { titre: "Les deux mains", l: ["Touchez les deux côtés ensemble,", "ou le milieu de l'écran."], k: "Clavier : barre d'espace, ou les deux flèches" },
    E: { titre: "Le duel", l: ["Elle danse d'abord : retenez ses gestes.", "Puis répétez-les, sur la pulsation,", "sans anneaux."], k: "" },
  };
  // Prépare une suite d'évènements pour l'animation : rendez-vous de chaque main, durée des passes.
  function rendezVous(L) {
    const K = [[], []]; L.forEach((e, i) => { const s = L[i + 1], libre = s ? s.t - e.t - e.dur : 1; e.tp = Math.min(0.42, libre * 0.55); if (e.g === "X") { K[0].push({ t: e.t, f: e.t, pos: e.pos }); K[1].push({ t: e.t, f: e.t, pos: e.pos }); } else { K[e.m].push({ t: e.t, f: e.t + e.dur, pos: e.pos, e }); if (e.g === "P") K[1 - e.m].push({ t: e.t + e.tp, f: e.t + e.tp, pos: 2 }); } });
    return K;
  }
  const REPOS = [[34, -122, 12], [70, -142, 6]];
  function mainA(K, m, t, idx) {                                                   // où est la main m à l'instant t : d'un rendez-vous au suivant, par une pose de repos
    const L = K[m]; let i = idx[m] || 0; while (i < L.length && L[i].f < t) i++; while (i > 0 && L[i - 1].f >= t) i--; idx[m] = i; const p = L[i - 1], n = L[i], d = m ? 1 : -1, r0 = REPOS[(i + m) % 2], r = [r0[0] * d, r0[1], r0[2]];
    if (n && t >= n.t) { const q = placeMain(m, n.pos), a = (t - n.t) * 13; return [q[0] + Math.cos(a) * 3, q[1] + Math.sin(a) * 3, q[2]]; }
    const sortie = p ? (() => { const q = placeMain(m, p.pos), u = t - p.f; return u < 0.16 ? [q[0], q[1] + (u < 0.07 ? u / 0.07 * 11 : 11 - (u - 0.07) / 0.09 * 27), q[2]] : [q[0], q[1] - 16, q[2]]; })() : r;
    if (!n) return p ? mix3(sortie, r, lisse((t - p.f - 0.16) / 0.45)) : r;
    const but = placeMain(m, n.pos), gap = p ? n.t - p.f : 9; if (gap < 0.95) return mix3(sortie, but, lisse((t - p.f - 0.12) / Math.max(0.08, gap - 0.2)));
    const v = mix3(sortie, r, p ? lisse((t - p.f - 0.16) / 0.4) : 1); return mix3(v, but, lisse((t - n.t + 0.5) / 0.42));
  }

  const REF = m => (m ? 0.4 : -0.4), axe = (a, inc) => { const ca = Math.cos(a), sa = Math.sin(a); return [sa * Math.cos(inc), -ca, sa * Math.sin(inc)]; };
  // Le dessin d'un geste : main gauche orange, main droite bleue ; chevrons pour un glissé.
  function signe(g, e, x, y, r, a) {
    g.save(); g.globalAlpha *= a; g.lineCap = g.lineJoin = "round"; const c = e.g === "L" ? OR : e.g === "P" ? VERT : TEINTE_M[e.m]; g.strokeStyle = c; g.fillStyle = c;
    if (e.g === "L") { g.lineWidth = r * 0.32; for (const d of [-0.55, 0.1, 0.75]) { g.beginPath(); g.moveTo(x - r * 0.62, y + d * r); g.lineTo(x, y + (d - 0.55) * r); g.lineTo(x + r * 0.62, y + d * r); g.stroke(); } }
    else if (e.g === "P") { const d = e.m ? -1 : 1; g.lineWidth = r * 0.32; for (const k of [-0.75, -0.1, 0.55]) { g.beginPath(); g.moveTo(x + d * k * r, y - r * 0.62); g.lineTo(x + d * (k + 0.55) * r, y); g.lineTo(x + d * k * r, y + r * 0.62); g.stroke(); } }
    else if (e.g === "H") { g.lineWidth = r * 0.3; g.beginPath(); g.arc(x, y, r * 0.72, -PI / 2, PI * 1.1); g.stroke(); poly(g, [[x - r * 1.05, y - r * 0.05], [x - r * 0.35, y - r * 0.05], [x - r * 0.68, y - r * 0.62]], c); rond(g, x, y, r * 0.26, c); }
    else { rond(g, x, y, r * 0.5, c); if (e.g === "T" || e.g === "X") { const d = e.g === "X" ? 0 : e.m ? 1 : -1; if (d) poly(g, [[x + d * r * 1.05, y], [x + d * r * 0.6, y - r * 0.36], [x + d * r * 0.6, y + r * 0.36]], c); } }
    g.restore();
  }
  /* ----- Règles illustrées, une par niveau : petites scènes de 160 x 120 jouées par l'artiste du niveau, avec le doigt qui fait le geste ----- */
  const ROUGE = "#FF6B5E", COCHE = "#2FBF83", mod = (a, b) => { const v = (((a % b) + b) % b) + 1e-6; return v < b ? v : 0; };
  const DECORS = {}, CADRES = {}, plateau = (g, nom, x, y, e, nuit) => {                      // le décor du niveau, peint une fois, cadré sur l'artiste
    const sc = SCENES[nom], cle = nom + (logoOk() ? 1 : 0), c = DECORS[cle] || (DECORS[cle] = (() => { const r = 1.25, t = toile(W * r, H * r), q = t.getContext("2d"); q.scale(r, r); q.save(); sc.fond(q, r); q.restore(); if (sc.rues) q.drawImage(sc.rues(r), 0, 100, 720, 300); for (const b of sc.rangs(r)) { const w = b.w || 360; for (let X = b.x || 0; X < (b.x ? b.x + 1 : W); X += w) q.drawImage(b.c, X, b.y, w, b.c.height / r); } return t; })());
    const k = Math.max(0.47, e / ECH), v = nuit === undefined ? 0.34 : nuit, id = [cle, x, y, k, v].join(), m = CADRES[id] || (CADRES[id] = toile(480, 360)); if (!m.fait) { m.fait = 1; const f = g; g = m.getContext("2d"); g.scale(3, 3); g.fillStyle = "#1A0550"; g.fillRect(-1, -1, 162, 122); g.drawImage(c, borne(x - 180 * k, 160 - 360 * k, 0), y - PIED * k, 360 * k, H * k); g.fillStyle = "rgba(20,6,64," + v + ")"; g.fillRect(-1, -1, 162, 122); g = f; } g.drawImage(m, 0, 0, 160, 120); };
  const doigtR = (g, x, y, on, a, L) => {                                        // le doigt : rond clair cerclé de violet, plus petit quand il appuie
    g.save(); g.globalAlpha = a; if (L) { g.lineCap = "round"; g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 8; g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(x, y); g.stroke(); } if (on) { g.strokeStyle = "#FFFFFF"; g.lineWidth = 2; rond(g, x, y, 14.5); g.stroke(); } rond(g, x, y, on ? 8.5 : 11, "#FBF7FF"); g.strokeStyle = "#7A3FE0"; g.lineWidth = 3.2; g.stroke(); g.restore(); };
  const marque = (g, x, y, bon, k) => { k = lisse(k); if (k < 0.02) return; g.save(); g.translate(x, y); g.scale(k, k); rond(g, 0, 0, 10.5, bon ? COCHE : ROUGE); g.strokeStyle = "#FFFFFF"; g.lineWidth = 2; g.stroke(); g.lineWidth = 3.2; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-4.8, 0.4); g.lineTo(-1.2, 4); g.lineTo(5, -3.8); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore(); };
  const rampeR = (g, y, u, fort) => { boite(g, 10, y - 8, 140, 16, 8, "rgba(12,2,44,.92)"); for (let i = 0; i < 11; i++) { const d = Math.abs(i - 5), q = Math.max(0, 1 - Math.abs(d - (1 - u) * 5.4) * 0.9), v = d ? q : Math.max(q, u < 0.3 ? 1 - u / 0.3 : 0), X = 80 + (i - 5) * 12.6, r = d ? 3.2 : 5; rond(g, X, y, r, "rgba(255,255,255,.2)"); if (v > 0.03) { g.globalAlpha = v; rond(g, X, y, r + (d ? 0.6 : 1.4), d ? "#FFB84D" : fort ? OR : "#FFFFFF"); g.globalAlpha = 1; } } };
  const anneauR = (g, x, y, r, c, u, ok) => { g.strokeStyle = "rgba(18,3,58,.85)"; g.lineWidth = 5.5; rond(g, x, y, r); g.stroke(); g.strokeStyle = c; g.lineWidth = 3; g.stroke(); if (u >= 0) { const R1 = r * (1 + 1.9 * u); g.strokeStyle = "rgba(18,3,58,.6)"; g.lineWidth = 5; rond(g, x, y, R1); g.stroke(); g.strokeStyle = ok ? VERT : c; g.lineWidth = 3; g.stroke(); } };
  // Une petite chorégraphie en boucle : o = { sc décor, T durée, ev gestes [t, geste, main, seringue, durée tenue], x, y, e cadrage, options }.
  function numero(o) {
    const T = o.T, E = []; for (let j = -1; j < 3; j++) for (const q of o.ev) E.push({ t: q[0] + j * T, g: q[1], m: q[2], o: q[3] || 0, dur: q[4] || 0, pos: q[1] === "P" ? 2 : 0 });
    const K = rendezVous(E), ST = [0, 1, 2].map(k => { const L = []; for (const e of E) { if (e.o === k) L.push({ e, t: e.t, f: e.t + e.dur, mi: e.m === 2 ? 0 : e.m, mo: e.g === "P" ? 1 - e.m : e.m === 2 ? 0 : e.m }); else if (k === 1 && e.g === "X") L.push({ e, t: e.t, f: e.t, mi: 1, mo: 1 }); } return L; });
    const X0 = o.x || 80, Y0 = o.y || 170, e0 = o.e || 0.62, tenue = TENUES[o.tenue || o.sc], ecr = q => { const k = 1 + q[2] * 0.0012; return [X0 + q[0] * e0 * k, Y0 + q[1] * e0 * k]; }, yD = o.yD || 98, xD = m => o.xD ? o.xD[m] : m ? 134 : 26, AV = o.av || 0.95;
    function objet(k, u, mains) {
      const L = ST[k]; if (!L.length) return null; let i = 0; while (i < L.length - 2 && L[i + 1].t <= u) i++; const a = L[i], n = L[i + 1], d = a.mi ? 1 : -1, g = a.e.g, tp = g === "P" ? a.e.tp : 0, libre = a.f + tp, main = m => [mains[m][0], mains[m][1], mains[m][2] + 6, REF(m), 0.35];
      if (g === "H" && u < a.f) { const q = main(a.mi); q[3] += d * (u - a.t) * 14; q[4] = 0.6; return q; }
      if (tp && u < libre) { const v = (u - a.t) / tp; return [mix(68 * d, -68 * d, v), -128 + 6 * Math.sin(PI * v), 18 - 52 * Math.sin(PI * v), REF(a.mi) - d * 2 * PI * v, 0.4]; }
      const t0 = g === "L" ? a.f + 0.05 : Math.max(libre + 0.07, n.t - (o.vol || 0.85)); if (u < t0) return main(a.mo);
      const v = (u - t0) / (n.t - t0), D = n.t - t0, p0 = placeMain(a.mo, a.e.g === "P" ? 2 : a.e.pos), p1 = placeMain(n.mi, n.e.pos), h = g === "L" ? o.haut || 150 : borne(120 * D * D, 34, o.bas || 80), dx = Math.sign(p1[0] - p0[0]) || (a.mo ? 1 : -1);
      return [mix(p0[0], p1[0], v) + (p0[0] === p1[0] ? dx * 12 * Math.sin(PI * v) : 0), mix(p0[1], p1[1], v) - 4 * h * v * (1 - v), 14, REF(a.mo) + v * (REF(n.mi) - REF(a.mo) + dx * 2 * PI * Math.max(1, Math.round(D * 1.7))), mix(0.35, 0.5, Math.sin(PI * v))];
    }
    return (g, L, H2, s) => {
      const u = mod(s, T), mains = [mainA(K, 0, u, [0, 0]), mainA(K, 1, u, [0, 0])], bt = o.temps ? o.temps(u) : { u: mod(u, 0.6) / 0.6 }, nuit = o.noir ? lisse((u - o.noir[0]) / 0.2) * (1 - lisse((u - o.noir[1]) / 0.2)) : 0; let yaw = 0, sp = 0;
      for (const e of E) if (e.g === "L" && u >= e.t && u < e.t + (o.tours ? o.tours[1] : 0.75)) { const F = o.tours || [1, 0.6], v = lisse((u - e.t - 0.06) / F[1]); yaw = o.tours ? 2 * PI * F[0] * borne((u - e.t - 0.06) / F[1], 0, 1) : 2 * PI * v; sp = lisse((u - e.t - 0.08) / 0.14) * (1 - lisse((u - e.t - F[1] + 0.1) / 0.14)); }
      const A = { x: X0, y: Y0, e: e0, yaw, bas: 6 - 3.5 * Math.abs(Math.sin(PI * bt.u)), hanche: 3 * Math.sin(2 * PI * u / T), mains, pieds: [[-15, 0, 2], [15, 0, 2]] }; if (o.glisse) { const v = Math.cos(2 * PI * u / T); A.pench = 8 * v; A.pieds = [[-22 - 12 * Math.max(0, v), 0, -8], [22 + 12 * Math.max(0, -v), 0, -8]]; }
      if (sp > 0) { for (const m of [0, 1]) mains[m] = mix3(mains[m], [m ? 15 : -15, -262, 4], sp); A.pieds[1] = mix3(A.pieds[1], [9, -56, 12], sp); }
      const O3 = [0, 1, 2].map(k => objet(k, u, mains)); for (const e of E) if (e.g === "P" && u >= e.t && u < e.t + e.tp) { const q = O3[e.o], m = (u - e.t) / e.tp < 0.5 ? e.m : 1 - e.m; mains[m] = [borne(q[0], -58, 58), q[1] + 6, Math.max(-26, q[2])]; }
      if (o.fond !== 0) plateau(g, o.sc, X0, Y0, e0, o.voile); if (nuit) { g.fillStyle = "rgba(6,2,24," + 0.86 * nuit + ")"; g.fillRect(-1, -1, 162, 122); }
      const actif = E.filter(e => u >= e.t - 0.04 && u < e.t + Math.max(e.dur, 0) + 0.3); if (!o.sansCote) for (const e of actif) { const v = e.dur && u < e.t + e.dur ? 1 : 1 - borne((u - e.t - e.dur) / 0.3, 0, 1); if (e.g === "L" || e.g === "P") continue; for (const m of e.m === 2 ? [0, 1] : [e.m]) { g.fillStyle = "rgba(255,255,255," + 0.2 * v + ")"; g.fillRect(m ? 80 : 0, 0, 80, 120); } }
      const sering = f => O3.forEach((q, k) => { if (q && f(q[2] < -6)) { const z = ecr(q); seringue(g, z[0], z[1], axe(q[3], q[4]), e0 * (o.gros || 1), k, nuit > 0.4 ? 1 : 0); } });
      sering(z => z); if (nuit > 0.55) neon(g, squelette(A), "#9CF0D0"); else artiste(g, A, tenue, { rire: 0.8 }, yaw && sp ? 0.8 : 0, u); sering(z => !z);
      if (!o.sansAnneau) for (const e of E) { const d = e.t - u; if (d > AV || d < -Math.max(e.dur, 0.12)) continue; for (const m of e.m === 2 ? [0, 1] : [e.m]) { const [x, y] = ecr(placeMain(m, e.pos)), c = e.g === "L" ? OR : e.g === "P" ? VERT : TEINTE_M[e.m], r = Math.max(9.5, 24 * e0); g.save(); g.globalAlpha = Math.min(1, (AV - d) / 0.15) * (nuit > 0.5 ? 0.45 : 1);
        if (e.dur && d <= 0) { const v = -d / e.dur; g.lineCap = "round"; g.strokeStyle = "rgba(18,3,58,.85)"; g.lineWidth = 9; rond(g, x, y, 25); g.stroke(); g.strokeStyle = v > 0.9 ? VERT : c; g.lineWidth = 5.5; g.beginPath(); g.arc(x, y, 25, -PI / 2 + 2 * PI * v, PI * 1.5); g.stroke(); } else { anneauR(g, x, y, r, c, nuit > 0.5 ? -1 : Math.max(0, d / AV), d < 0.06); if (e.g !== "T") signe(g, e, x, y, r * 0.6, 1); } g.restore(); } }
      if (o.plus) o.plus(g, u, ecr, E);
      if (o.rampe) rampeR(g, 109, bt.u, bt.fort);
      if (o.doigt !== 0) { // le doigt va d'un geste au suivant ; deux doigts pour les deux mains
        const i = E.findIndex(e => e.t + e.dur + (e.g === "L" && !o.tours || e.g === "P" ? 0.36 : 0.2) > u), e = E[i], p = E[i - 1], but = e.m === 2 ? 0 : e.m, d = u - e.t, gl = e.g === "L" || e.g === "P", v = lisse((d + 0.1) / 0.26), dep = q => q.g === "L" ? [xD(q.m), yD + 8] : [xD(q.m === 2 ? 0 : q.m), yD], arr = q => q.g === "L" ? [xD(q.m), yD - 42] : q.g === "P" ? [xD(1 - q.m), yD] : dep(q); let P0 = dep(e), tr = null;
        if (gl && d > -0.1) { const q = arr(e); tr = P0; P0 = [mix(P0[0], q[0], v), mix(P0[1], q[1], v)]; } else if (p) { const w = lisse((u - p.t - p.dur - 0.2) / Math.max(0.12, Math.min(0.4, e.t - p.t - p.dur - 0.3))), q = arr(p); P0 = [mix(q[0], P0[0], w), mix(q[1], P0[1], w)]; }
        const on = gl ? d > -0.1 : d > -0.04 && d < e.dur + 0.14, a = nuit > 0.5 ? 0.85 : 1; doigtR(g, P0[0], P0[1], on, a, tr); const X2 = E.find(q => q.g === "X" && Math.abs(u - q.t) < 0.55); if (X2) doigtR(g, xD(1), yD, on && e === X2, lisse((0.55 - Math.abs(u - X2.t)) / 0.2)); }
      if (!o.sansMarque) for (const e of E) { const d = u - e.t - e.dur; if (d < 0 || d > 0.62) continue; const q = e.m === 2 ? [80, 24] : ecr(placeMain(e.m, e.pos)); marque(g, e.m === 2 ? q[0] : borne(q[0] + (e.m ? 1 : -1) * 13, 13, 147), e.m === 2 ? q[1] : Math.max(13, q[1] - 19), 1, d < 0.45 ? 0.75 + d * 4 : (0.62 - d) / 0.17); }
    };
  }
  // Gros plan sur le gant, deux moitiés d'image : f(côté) = { t instant du geste, bon, bande (largeur du bon moment) }.
  const grosPlan = (sc, T, D) => (g, L, H2, s) => { const u = mod(s, T); [0, 1].forEach(i => { const o = D[i], fin = 1.15, d = Math.min(u, o.t) - fin, x = 40 + i * 80, y = 50, v = borne(-d / 0.95, 0, 1), c = TEINTE_M[0], fait = u >= o.t; g.save(); g.beginPath(); g.rect(i * 80, 0, 80, 120); g.clip(); g.translate(i * 80, 0); plateau(g, sc, 120, 226, 0.95, 0.62); g.translate(-i * 80, 0);
    artiste(g, { x: x + 78, y: y + 169, e: 0.95, yaw: 0, bas: 4, hanche: 0, mains: [placeMain(0, 0), [60, -120, 10]], pieds: [[-15, 0, 2], [15, 0, 2]] }, TENUES[sc], { rire: 0.5 }, 0, 0); if (o.bande) { g.strokeStyle = "rgba(47,191,131,.6)"; g.lineWidth = o.bande; rond(g, x, y, 17 + o.bande / 2); g.stroke(); }
    seringue(g, x + 5 * v, y - 62 * v, axe(-0.4 + v * 5, 0.4), 0.8, 0, 0); anneauR(g, x, y, 17, c, v, v < 0.05); g.restore(); const w = fait ? 1 - borne((u - o.t - 0.9) / 0.3, 0, 1) : 0; doigtR(g, x + 2, 95, u > o.t - 0.04 && u < o.t + 0.35, 1); if (fait) marque(g, x + 25, 17, o.bon, w * Math.min(1, 0.7 + (u - o.t) * 4)); }); g.fillStyle = "#FBF7FF"; g.fillRect(79, 0, 2, 120); };
  const pastilles = (g, nb, y) => { boite(g, 40, y - 9, 80, 18, 9, "rgba(12,2,44,.88)"); for (let i = 0; i < 5; i++) { rond(g, 52 + i * 14, y, 4.6, i < nb ? OR : "rgba(255,255,255,.22)"); } };
  const pion = (g, x, y, e, bon) => { boite(g, x - 10, y - 10, 20, 20, 6, bon ? "rgba(47,191,131,.95)" : "rgba(12,2,44,.9)"); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.2; g.stroke(); if (e) poly(g, [[x + (e.m ? 5.5 : -5.5), y], [x + (e.m ? -3.5 : 3.5), y - 5.5], [x + (e.m ? -3.5 : 3.5), y + 5.5]], bon ? "#FFFFFF" : TEINTE_M[e.m]); else texte(g, "?", x, y + 0.5, 13, C); };
  function duel() {
    const T = 3.4, ev = [[0.2, "T", 0], [0.65, "T", 1]], elle = numero({ sc: "theatre", tenue: "rivale", T, ev, x: 40, y: 117, e: 0.36, doigt: 0, sansAnneau: 1, sansCote: 1, sansMarque: 1, vol: 0.45 }), vous = numero({ sc: "theatre", T, ev: [[1.15, "T", 0], [1.75, "T", 1]], x: 118, y: 117, e: 0.36, fond: 0, sansAnneau: 1, sansCote: 1, sansMarque: 1, yD: 92, xD: [92, 144], vol: 0.5 });
    return (g, L, H2, s) => { const u = mod(s, T), moi = u > 0.95 && u < 2.7; elle(g, L, H2, s); lueur(g, moi ? 118 : 40, 74, 62, moi ? "#9CF0D0" : "#FF9AD0", 0.4); vous(g, L, H2, s); [0, 1].forEach(m => { pion(g, 28 + m * 24, 14, u >= [0.2, 0.65][m] ? { m } : null, 0); const ok = u >= [1.15, 1.75][m]; pion(g, 106 + m * 24, 14, ok ? { m } : null, ok); }); poly(g, [[73, 9], [84, 14], [73, 19]], "#FFFFFF"); };
  }
  const battue = (b, d) => u => ({ u: mod(u - (d || 0), b) / b });
  const VALSE = [0, 0.4, 0.8, 1.2, 2, 2.8, 3.6], valse = u => { let i = 0; while (VALSE[i + 1] <= u) i++; return { i, u: (u - VALSE[i]) / (VALSE[i + 1] - VALSE[i]), fort: i % 3 === 0 }; };
  const auVide = (g, L, H2, s) => { const T = 3, u = mod(s, T); FIXE = FIXE || numero({ sc: "gymnase", T, ev: [[2.6, "T", 1]], doigt: 0, sansAnneau: 1, sansCote: 1, sansMarque: 1, vol: 1.9, bas: 130 }); FIXE(g, L, H2, s); const c = [0.7, 1.15, 1.6].filter(t => u >= t).length, d = Math.min(...[0.7, 1.15, 1.6].map(t => u >= t ? u - t : 9)), tb = u >= 0.7 && u < 2.7; if (d < 0.3) { g.fillStyle = "rgba(255,107,94," + 0.28 * (1 - d / 0.3) + ")"; g.fillRect(0, 0, 80, 120); }
    pastilles(g, tb ? 0 : 5, 109); if (tb) for (let i = 0; i < 5; i++) { const v = u - 0.7; if (v < 0.7) { g.globalAlpha = 1 - v / 0.7; rond(g, 52 + i * 14 + (i - 2) * 16 * v, 109 - 60 * v + 90 * v * v, 4, OR); g.globalAlpha = 1; } } doigtR(g, 26, 78, d < 0.16, 1); if (c && u < 2.5) marque(g, 26, 48, 0, Math.min(1, 0.75 + d * 3)); }; let FIXE = null;
  const CARTES = [
    () => [["Touchez le bon côté", "La seringue arrive à gauche ? Touchez à gauche.", numero({ sc: "gymnase", T: 2.6, ev: [[1.15, "T", 0], [2.4, "T", 1]] })],
      ["Attendez l'anneau", "Touchez juste quand l'anneau se ferme sur le gant.", grosPlan("gymnase", 2.8, [{ t: 0.75, bon: 0 }, { t: 1.15, bon: 1 }])],
      ["Suivez les lumières", "Elles se rejoignent au milieu : c'est le moment.", numero({ sc: "gymnase", T: 2.4, ev: [[0, "T", 1], [1.2, "T", 0]], rampe: 1, temps: battue(0.6), yD: 84, sansAnneau: 1 })],
      ["Jamais dans le vide", "Toucher sans seringue casse votre série.", auVide]],
    () => [["Tenez, puis relâchez", "Gardez le doigt posé. L'anneau est vide ? Levez-le.", numero({ sc: "kiosque", T: 3.2, ev: [[0.6, "H", 0, 0, 1.1], [2.75, "T", 1]] })],
      ["Faites une série", "Cinq gestes sans faute : chaque geste rapporte plus.", numero({ sc: "kiosque", T: 2.4, ev: [[0, "T", 0], [0.4, "T", 1], [0.8, "T", 0], [1.2, "T", 1], [1.6, "T", 0], [2, "T", 1]], av: 0.4, vol: 0.33, yD: 82, sansMarque: 1, plus(g, u) { const nb = Math.min(5, 2 + Math.floor(u / 0.4 + 0.01)); pastilles(g, nb, 109); if (nb === 5) { const k = lisse((u - 1.02) / 0.14) * (1 - lisse((u - 2.2) / 0.15)); g.save(); g.translate(137, 107); g.scale(k, k); rond(g, 0, 0, 11, OR); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(0, -5); g.lineTo(0, 5); g.stroke(); g.restore(); } } })]],
    () => [["Glissez vers le haut", "La seringue s'envole, vous faites une pirouette.", numero({ sc: "cabaret", T: 3, ev: [[1.1, "L", 0], [2.6, "T", 1]], y: 118, e: 0.42, yD: 100, xD: [24, 136], haut: 75 })],
      ["Ajoutez des tours", "En l'air, chaque toucher fait un tour de plus.", numero({ sc: "cabaret", T: 3.2, ev: [[0.2, "L", 0], [2.4, "T", 1]], y: 118, e: 0.42, xD: [24, 136], haut: 75, tours: [4, 1.9], doigt: 0, sansAnneau: 1, plus(g, u) { const t = [0.7, 1.15, 1.6], d = Math.min(...t.map(q => u >= q ? u - q : 9)), nb = u < 2.9 ? t.filter(q => u >= q).length : 0; t.forEach((q, i) => { g.strokeStyle = OR; g.lineWidth = 3; g.lineCap = "round"; g.globalAlpha = i < nb ? 1 : 0.3; const x = 137, y = 28 + i * 27; g.beginPath(); g.arc(x, y, 8, -PI * 0.35, PI * 1.35); g.stroke(); poly(g, [[x - 8.5, y - 11], [x - 0.5, y - 9.5], [x - 6, y - 3]], OR); g.globalAlpha = 1; }); doigtR(g, 26, 92, d < 0.16, 1); } })]],
    () => [["Glissez de côté", "Suivez les flèches : elle passe dans votre dos.", numero({ sc: "parade", T: 3.2, ev: [[1.05, "P", 0], [2.6, "P", 1]], yD: 104, e: 0.6, y: 156 })]],
    () => [["Regardez, puis répétez", "Elle montre ses gestes. À vous de faire les mêmes.", duel()],
      ["Jouez sans anneau", "Plus d'anneau ici : fiez-vous aux lumières.", numero({ sc: "theatre", T: 2.4, ev: [[0, "T", 1], [0.6, "T", 0], [1.2, "T", 1], [1.8, "T", 0]], rampe: 1, temps: battue(0.6), yD: 84, vol: 0.5, sansAnneau: 1, plus(g) { g.strokeStyle = "rgba(12,2,44,.8)"; g.lineWidth = 6; rond(g, 17, 17, 9.5, "rgba(12,2,44,.6)"); g.stroke(); g.strokeStyle = TEINTE_M[0]; g.lineWidth = 2.8; g.stroke(); g.strokeStyle = ROUGE; g.lineWidth = 3.6; g.lineCap = "round"; g.beginPath(); g.moveTo(7, 27); g.lineTo(27, 7); g.stroke(); } })]],
    () => [["Comptez jusqu'à trois", "Le tempo ralentit, puis repart : suivez les lumières.", numero({ sc: "glace", T: 3.6, ev: [[0, "T", 1], [1.2, "T", 0]], y: 113, e: 0.36, xD: [30, 130], glisse: 1, rampe: 1, temps: valse, yD: 82, plus(g, u) { const q = valse(u); for (let i = 0; i < 3; i++) { const on = q.i % 3 === i, r = (i ? 9 : 11) + (on ? 2 * (1 - q.u) : 0), x = 52 + i * 28; rond(g, x, 13, r * 0.9, on ? (i ? "#FFFFFF" : OR) : "rgba(12,2,44,.8)"); g.strokeStyle = "#FFFFFF"; g.lineWidth = 1.4; g.stroke(); texte(g, String(i + 1), x, 13.5, 12, on ? N : C); } } })]],
    () => [["Touchez les deux côtés", "Deux seringues ensemble : deux doigts en même temps.", numero({ sc: "stade", T: 2.6, ev: [[1.15, "X", 2]], vol: 1 })]],
    () => [["Gardez le rythme", "Noir complet : plus d'anneau, suivez ce qui brille.", numero({ sc: "chapiteau", T: 3, ev: [[0, "T", 1], [1.2, "T", 0]], noir: [0.35, 2.4], temps: battue(0.6) })]],
    () => [["Touchez à contretemps", "Certains gestes tombent entre deux lumières.", numero({ sc: "escalier", T: 2.4, ev: [[0, "T", 1], [1.2, "T", 0]], rampe: 1, temps: battue(0.6, 0.3), yD: 87, y: 172, e: 0.56, plus(g, u) { const X = t => 22 + 116 * t / 2.4; boite(g, 12, 5, 136, 17, 8.5, "rgba(12,2,44,.88)"); for (const t of [0.3, 0.9, 1.5, 2.1]) rond(g, X(t), 13.5, 4.4, "#FFFFFF"); poly(g, [[X(1.2), 7], [X(1.2) + 6.5, 13.5], [X(1.2), 20], [X(1.2) - 6.5, 13.5]], VERT); g.fillStyle = OR; g.fillRect(X(u) - 1.2, 4, 2.4, 19); } })]],
    () => [["Jonglez à trois", "Une seringue monte très haut, les autres continuent.", numero({ sc: "finale", T: 2.4, ev: [[0, "L", 0, 2], [0.4, "T", 1, 0], [0.8, "T", 0, 1], [1.2, "T", 1, 0], [1.6, "T", 0, 1], [2, "T", 1, 2]], y: 118, e: 0.42, yD: 98, xD: [22, 138], haut: 72, bas: 40, av: 0.4, tours: [0, 0.01], gros: 1.15 })]],
  ];
  const TOUTES = {}, regles = n => { n = Math.max(0, Math.floor(n) || 0); return TOUTES[n] || (TOUTES[n] = (n < CARTES.length ? CARTES[n]() : [["Soyez plus précis", "Tournée : plus vite, et le bon moment est plus court.", grosPlan(DESSINES[TOURNEES[(n - CARTES.length) % TOURNEES.length][0]].scene, 2.8, [{ t: 0.86, bon: 0, bande: 5 }, { t: 1.15, bon: 1, bande: 5 }])]]).map(c => ({ titre: c[0], texte: c[1], dessin: c[2] }))); };


  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)"), mem = opt.memoire || {};
    const n = Math.max(0, Math.floor(opt.niveau) || 0), p = plan(n), s = creer(p, mem), sc = SCENES[p.scene], tenue = TENUES[p.scene], TOUT = p.ev.concat(p.R.L), KM = rendezVous(TOUT), KD = p.demo.length ? rendezVous(p.demo) : null;
    cv.style.touchAction = "none"; cv.setAttribute("aria-label", "La parade des seringues, " + p.titre + ". " + p.objectif + ". Rattraper : flèche gauche ou droite, ou toucher ce côté, quand l'anneau se referme. Moulinet : tenir puis relâcher. Grand lancer : flèche du haut ou glisser vers le haut. Passe dans le dos : flèche du bas ou glisser dans le sens des chevrons. Deux mains : barre d'espace ou les deux côtés.");
    const cle = p.echo && p.n < 10 ? "E" : p.geste; let carte = opt.fiche ? "regles" : null, carteT = 0, clos = false, minuterie = 0, horl = 0, vu = performance.now(), dit = -1, affiche = 0, decor = null, rDecor = 0, logoVu = false, posee = 0, pleine = 0, tFin = 0;
    let chaleur = 0, or = 0, choc = 0, yawV = 0, yawB = 0, vyaw = 0, rire = 0.3, peur = 0, eclatT = -9, msg = null, bat = 0, marche = 0, noir = 0, bonusVu = 0;
    const etinc = [], bulles = [], ondes = [], epaves = [], idxM = [0, 0], idxD = [0, 0];

    /* ----- commandes ----- */
    const doigts = new Map(), date = e => s.t + borne((Math.min(performance.now(), e && e.timeStamp > 1 ? e.timeStamp : performance.now()) - vu) / 1000, -0.03, 0.25);
    const partir = () => { if (!carte) return false; if (carteT > 0.55) { carte = carte === "regles" && cle && GESTES[cle] ? cle : null; carteT = 0; vib("tic"); vu = performance.now(); } return true; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} if (e.pointerType === "mouse" && e.button > 0) return; if (partir() || clos) return; const x = xDe(e), c = courant(s), centre = c && c.g === "X" && Math.abs(x - 180) < 52, m = centre ? 2 : x < W / 2 ? 0 : 1; const r = bas(s, m, date(e)); doigts.set(e.pointerId, { m, r, L: [[e.clientX, e.clientY, performance.now()]] }); suivre(); };
    const bouge = e => { const d = doigts.get(e.pointerId); if (!d || clos || d.r !== "attente") return; const c = courant(s); if (!c || (c.g !== "L" && c.g !== "P")) return; const ici = performance.now(); d.L.push([e.clientX, e.clientY, ici]); while (d.L.length > 1 && ici - d.L[0][2] > 130) d.L.shift(); const dx = e.clientX - d.L[0][0], dy = e.clientY - d.L[0][1]; if (Math.hypot(dx, dy) < 15) return; d.r = "fait"; glisse(s, Math.abs(dy) > Math.abs(dx) ? dy < 0 ? "h" : "b" : dx > 0 ? 1 : 0, date(e)); suivre(); };
    const leve = e => { const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); if (!clos && !carte) { haut(s, d.m, date(e), d.r === "attente"); suivre(); } };
    const TOUCHES = { ArrowLeft: 0, ArrowRight: 1, f: 0, F: 0, j: 1, J: 1, ArrowUp: "h", ArrowDown: "dos", " ": 2, Enter: 9 };
    const enfonce = e => { if (!(e.key in TOUCHES) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); if (e.repeat || partir() || clos) return; const k = TOUCHES[e.key]; if (k === 9) return; if (k === "h" || k === "dos") glisse(s, k, date(e)); else bas(s, k, date(e)); suivre(); };
    const lache = e => { if (!(e.key in TOUCHES) || clos || carte) return; const k = TOUCHES[e.key]; if (k === 0 || k === 1) { haut(s, k, date(e), false); suivre(); } };
    const perte = () => { if (s.tenu && !clos) { haut(s, s.tenu.m, s.t, false); } doigts.clear(); };
    const ECOUTES = [[cv, "pointerdown", appui], [cv, "pointermove", bouge], [cv, "pointerup", leve], [cv, "pointercancel", leve], [window, "keydown", enfonce], [window, "keyup", lache], [window, "blur", perte]]; ECOUTES.forEach(([c, k, f]) => c.addEventListener(k, f)); const retirer = () => ECOUTES.forEach(([c, k, f]) => c.removeEventListener(k, f));

    /* ----- la scène en mouvement ----- */
    const oscille = t => sc.glisse ? sc.glisse * Math.sin(t * 0.85) : sc.marche ? 7 * Math.sin(t * 1.3) : 5 * Math.sin(t * 0.9), xA = t => 180 + (calme && !sc.glisse ? 0 : oscille(t)), ecran = (q, t) => [xA(t) + q[0] * ECH * (1 + q[2] * 0.0012), PIED + q[1] * ECH * (1 + q[2] * 0.0012)];
    const phase = t => { const T = p.temps; while (bat < T.length - 1 && T[bat + 1][0] <= t) bat++; while (bat > 0 && T[bat][0] > t) bat--; const a = T[bat], b = T[bat + 1] || [a[0] + 0.6]; return { i: bat, u: borne((t - a[0]) / (b[0] - a[0]), 0, 1), fort: a[1], fortS: b[1], d: b[0] - a[0] }; };
    const OBJ = [0, 1, 2].map(k => ({ k, mode: "absent", tl: 9e9, nx: null, x: 0, y: 0, z: 0, a: 0, inc: 0.35, trace: [], ax: [0, -1, 0] }));
    const suivante = k => { for (let i = s.i; i < s.ev.length; i++) { const e = s.ev[i]; if (e.o === k) return { e, m: e.m === 2 ? 0 : e.m, i }; if (e.o2 === k) return { e, m: 1, i }; } return null; };
    const planifier = (o, m, t0) => { const q = suivante(o.k); o.nx = q; o.m = m; if (!q) { o.tl = 9e9; return; } const d = q.e.t - t0; o.tl = d > 1.7 && !o.haut ? q.e.t - 1.25 : t0; };
    const lancer = (o, t, dehors) => { const q = o.nx; if (!q) return; const but = placeMain(q.m, q.e.pos); o.p0 = dehors ? [(q.m ? 1 : -1) * 205, -150, 10] : [o.x, o.y, o.z]; o.t0 = t; o.t1 = Math.max(t + 0.08, q.e.t); o.p1 = but; const T = o.t1 - o.t0; o.h = o.haut ? borne(125 * T * T, 110, p.echo ? 135 : 188) : borne(108 * T * T, dehors ? 60 : 24, p.echo ? 110 : 165); o.h = Math.max(12, Math.min(o.h, 372 + (o.p0[1] + but[1]) / 2)); const sens = but[0] === o.p0[0] ? (q.m ? 1 : -1) : Math.sign(but[0] - o.p0[0]); o.a0 = ((o.a % (2 * PI)) + 3 * PI) % (2 * PI) - PI; o.a1 = REF(q.m) + sens * 2 * PI * Math.max(1, Math.round(T * (o.haut ? 2.6 : 1.7))); o.i0 = o.inc; o.i1 = o.haut ? 1.05 : 0.42; o.mode = "vol"; o.haut2 = o.haut; o.haut = false; };
    OBJ.forEach(o => { const q = suivante(o.k); if (!q) return; o.nx = q; o.m = q.m === 1 ? 0 : 1; if (o.k === 0) { o.mode = "main"; o.a = REF(o.m); o.tl = q.e.t - 1.15; } else { o.mode = "absent"; o.tl = q.e.t - 1.1; } });
    function objets(dt) {
      const t = s.t; for (const o of OBJ) {
        if (o.mode === "main" || o.mode === "absent") { if (!o.nx && o.mode === "main") { const q = suivante(o.k); if (q) { o.nx = q; o.tl = q.e.t - 1.15; } } if (o.nx && t >= o.tl) lancer(o, t, o.mode === "absent"); }
        if (o.mode === "main") { const q = scene.mains[o.m]; o.x = q[0]; o.y = q[1]; o.z = q[2] + 5; o.a += (REF(o.m) - o.a) * Math.min(1, dt * 10); o.inc += (0.35 - o.inc) * Math.min(1, dt * 8); }
        else if (o.mode === "tenu") { const q = scene.mains[o.m]; o.x = q[0]; o.y = q[1]; o.z = q[2] + 7; o.a += dt * (o.m ? 1 : -1) * 2 * PI * (calme ? 1.1 : 2.3); o.inc += (0.62 - o.inc) * Math.min(1, dt * 8); }
        else if (o.mode === "dos") { const u = borne((t - o.t0) / o.tp, 0, 1), d = o.m0 ? -1 : 1; o.x = mix(-d * 68, d * 68, u); o.y = -128 + 6 * Math.sin(PI * u); o.z = 18 - 52 * Math.sin(PI * u); o.a += dt * d * 9; if (u >= 1) { o.mode = "main"; o.m = 1 - o.m0; planifier(o, o.m, t + 0.05); } }
        else if (o.mode === "vol") { const u = (t - o.t0) / (o.t1 - o.t0), v = Math.min(u, 1); o.x = mix(o.p0[0], o.p1[0], u) + (Math.abs(o.p1[0] - o.p0[0]) < 5 ? (o.p1[0] > 0 ? 13 : -13) * Math.sin(PI * v) : 0); o.y = mix(o.p0[1], o.p1[1], u) - 4 * o.h * u * (1 - u); o.z = mix(o.p0[2], o.p1[2], v) + (o.haut2 ? -10 : 16) * Math.sin(PI * v); o.a = mix(o.a0, o.a1, u); o.inc = mix(mix(o.i0, o.i1, Math.min(1, v * 4)), 0.35, borne((v - 0.75) * 4, 0, 1)); o.vy = ((o.p1[1] - o.p0[1]) - 4 * o.h * (1 - 2 * u)) / (o.t1 - o.t0); }
        o.ax = axe(o.a, o.inc); if (o.mode !== "absent") { const q = ecran([o.x, o.y, o.z], t); o.trace.push([q[0] + o.ax[0] * 42, q[1] + o.ax[1] * 42, q[0] - o.ax[0] * 40, q[1] - o.ax[1] * 40]); if (o.trace.length > 9) o.trace.shift(); }
      }
      for (const q of epaves) { q.t += dt; if (!q.sol) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; if (q.y > -7) { q.y = -7; if (q.vy > 120) { q.vy *= -0.32; q.vx *= 0.6; q.va *= -0.5; } else { q.sol = 1; q.a0 = q.a; } } } else { q.a += (PI / 2 - q.a) * Math.min(1, dt * 12); q.x += q.vx * dt * 0.3; } } while (epaves.length && epaves[0].t > 1.7) epaves.shift();
    }
    const scene = { mains: [[-34, -122, 12], [34, -122, 12]] };

    /* ----- ce qui arrive ----- */
    const jaillir = (x, y, nb, coul, f) => { if (calme || ALLEGE.cran > 1) return; for (let i = 0; i < nb && etinc.length < 170; i++) { const a = Math.random() * 6.28, v = f * (0.35 + Math.random() * 0.65); etinc.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - f * 0.35, t: 0, v: 0.45 + Math.random() * 0.45, c: Array.isArray(coul) ? coul[i % coul.length] : coul, r: 1.4 + Math.random() * 2 }); } };
    const confettis = nb => { if (calme || ALLEGE.cran) return; for (let i = 0; i < nb && etinc.length < 200; i++) etinc.push({ p: 1, x: Math.random() * W, y: 50 - Math.random() * 60, vx: (Math.random() - 0.5) * 30, vy: 70 + Math.random() * 80, t: 0, v: 3.4, c: HABITS[i % 9], r: 2.4 + Math.random() * 2.2, a: Math.random() * 6 }); };
    const bulle = (m, x, y, c, g) => { bulles.push({ m, x, y, c, t: 0, g: g || 14 }); if (bulles.length > 6) bulles.shift(); }, annoncer = (m, c) => { msg = { m, c: c || OR, t: 0 }; };
    const eclater = () => { if (horl - eclatT < 0.36) return false; eclatT = horl; return true; };
    const JOUE = {
      tenir: x => { vib("tic"); const o = OBJ[x.e.o]; o.mode = "tenu"; o.m = x.e.m; },
      pris: x => { const e = x.e, q = ecran(placeMain(e.m === 2 ? 0 : e.m, e.pos), s.t), L = e.m === 2 ? [q, ecran(placeMain(1, e.pos), s.t)] : [q], c = x.q === 3 ? VERT : x.q === 2 ? OR : "#FFFFFF"; vib(x.q === 3 ? "ok" : "tic"); rire = 1; or = Math.max(or, x.q === 3 ? 0.35 : 0.12);
        for (const z of L) { ondes.push({ x: z[0], y: z[1], c, t: 0, h: x.q === 3 && eclater() }); if (x.q > 1) jaillir(z[0], z[1], x.q === 3 ? 12 : 5, x.q === 3 ? [VERT, "#FFFFFF", OR] : OR, 130); } bulle(x.q === 3 ? "Parfait" + (x.gain ? " +" + x.gain : "") : (x.q === 2 ? "Bien" : "Juste") + (x.gain ? " +" + x.gain : ""), e.m === 2 ? 180 : borne(q[0], 44, 316), e.m === 2 ? 226 : q[1] - 34, c);
        [[e.o, e.m === 2 ? 0 : e.m], [e.o2, 1]].forEach(([k, m]) => { if (k === undefined) return; const o = OBJ[k], z = placeMain(m, e.pos); o.x = z[0]; o.y = z[1]; o.z = z[2] + 5; if (o.mode !== "tenu") o.a = REF(m); if (e.g === "P") { o.mode = "dos"; o.t0 = s.t; o.m0 = m; o.tp = Math.max(0.12, TOUT[s.ev.indexOf(e)].tp || 0.3); } else { o.mode = "main"; o.haut = e.g === "L"; planifier(o, m, s.t + (e.g === "L" ? 0.02 : Math.min(0.1, (e.b || 0.6) * 0.16))); } }); },
      sauve: x => { JOUE.pris(x); annoncer("Rattrapée par l'assistant !", VERT); },
      perdu: x => { const e = x.e, r = x.raison; vib("rate"); choc = calme ? 0 : 0.3; peur = 1; const q = ecran(placeMain(e.m === 2 ? 0 : e.m, e.pos), s.t); bulle(DIT[r], e.m === 2 ? 180 : borne(q[0], 58, 302), q[1] - 36, "#FF9A8A");
        [e.o, e.o2].forEach(k => { if (k === undefined) return; const o = OBJ[k]; if (o.mode !== "absent") epaves.push({ k, x: o.x, y: o.y, vx: borne(o.mode === "vol" ? (o.p1[0] - o.p0[0]) / (o.t1 - o.t0) * 0.4 : (o.x > 0 ? 30 : -30), -90, 90), vy: o.mode === "vol" ? Math.max(40, o.vy || 0) : 40, a: o.a, va: 7, t: 0 }); const z = suivante(k); o.trace.length = 0; o.haut = false; o.nx = z; o.mode = "absent"; o.tl = z ? Math.max(s.t, z.e.t - 0.95) : 9e9; }); },
      vide: () => { vib("rate"); peur = 0.7; bulle("Dans le vide", 180, 210, "#FF9A8A"); },
      tour: x => { vib("tic"); bulle("Tour " + x.nb, xA(s.t), 214, OR, 15); }, tours: x => { bulle(x.nb + " tours !", xA(s.t), 196, OR, 18); jaillir(xA(s.t), 330, 14, [OR, "#FFFFFF"], 170); },
      serie: x => { or = 0.8; if (x.nb % 10 === 0) { annoncer("Série de " + x.nb + " !"); confettis(26); vib("bravo"); } else jaillir(180, 250, 12, HABITS, 190); },
      cible: x => { or = 1; vib("bravo"); annoncer("Objectif atteint +" + x.gain, VERT); confettis(50); }, rappel: () => { or = 1; annoncer("Rappel ! Le public en redemande"); confettis(60); vib("bravo"); },
    };
    let vue = -1; function suivre() { for (const x of s.evts) { if (JOUE[x.k]) JOUE[x.k](x); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(x.k, { combo: s.serie, force: x.q === 3 ? 1 : 0.6 }), x.k === "pris" && x.e.g === "L" && PharmacoArcadeSon.evt("lance"); } s.evts.length = 0; const v = score(s), e = Math.round(enVue(s) / 10) * 10; if (v !== dit || e !== vue) { dit = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (e) {} } }

    /* ----- peinture ----- */
    const ecrire1 = (m, x, y, px, c, a) => { ctx.globalAlpha = a; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "#12033A"; ctx.lineWidth = 4.6; ctx.strokeText(m, x, y); ctx.fillStyle = c; ctx.fillText(m, x, y); ctx.globalAlpha = 1; };
    function preparer(r) { const c = toile(W * r, H * r), g = c.getContext("2d"); g.scale(r, r); sc.fond(g, r); decor = { fond: c, rangs: sc.rangs(r), rues: sc.rues ? sc.rues(r) : null, devant: null }; if (sc.devant) decor.devant = [rang(440, 52, 47, 17, 91, r, { dos: 1, ombre: teinte(sc.devant.ombre, 0.1), lisere: voile(sc.devant.lisere, 0.5) }), rang(440, 62, 58, 21, 92, r, { dos: 1, ombre: sc.devant.ombre, lisere: sc.devant.lisere }), rang(440, 80, 58, 21, 92, r, { dos: 1, ombre: sc.devant.ombre, lisere: sc.devant.lisere, leve: 0.6 })]; }
    const ombreSol = (x, y, a, b, k) => ell(ctx, x, y, a, b, "rgba(12,4,40," + k + ")");
    function faisceaux(ph) { if (!sc.proj || ALLEGE.cran > 1) return; const f = 1 - noir; if (f < 0.05) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; sc.proj.forEach(([x, y, c], i) => { const bal = calme ? 0 : Math.sin(horl * 0.6 + i * 2.1) * (26 + 30 * chaleur), xb = xA(s.t) + bal * (1 - or * 0.8), l = 34 + 12 * chaleur, a = (0.13 + 0.15 * chaleur + 0.12 * or) * f; poly(ctx, [[x - 5, y], [x + 5, y], [xb + l, PIED + 8], [xb - l, PIED + 8]], lin(ctx, x, y, xb, PIED, [voile(c, a * 1.7), voile(c, a * 0.25)])); ctx.drawImage(halo(c), x - 22, y - 22, 44, 44); ctx.save(); ctx.translate(xb, PIED + 6); ctx.scale(1, 0.26); ctx.globalAlpha = a * 1.7; ctx.drawImage(halo(c), -78, -78, 156, 156); ctx.restore(); }); ctx.restore(); }
    // La pulsation, qu'on lit sans musique : deux lumières courent sur la rampe et se rejoignent au milieu à chaque temps ; un cercle se resserre au sol.
    function pulsation(ph, rampe) {
      const u = ph.u, c = sc.lampe, x = xA(s.t), k = 1 - u, pow = Math.pow(k, 0.9); if (!rampe) { ctx.save(); ctx.strokeStyle = voile(ph.fortS ? OR : "#FFFFFF", 0.25 + 0.5 * u); ctx.lineWidth = 2 + (ph.fortS ? 1 : 0); ell(ctx, x, PIED + 4, 40 + 84 * pow, 11 + 23 * pow); ctx.stroke(); if (u < 0.3) { ctx.strokeStyle = voile(ph.fort ? OR : "#FFFFFF", (0.3 - u) * 2.6); ctx.lineWidth = 4; ell(ctx, x, PIED + 4, 40, 11); ctx.stroke(); } ctx.restore(); return; }
      const y = 563; boite(ctx, 14, y - 6, 332, 13, 6.5, "rgba(18,3,58,.86)"); for (let i = 0; i < 15; i++) { const d = Math.abs(i - 7), q = Math.max(0, 1 - Math.abs(d - k * 7.4) * 0.8), cen = d === 0 ? Math.max(q, u < 0.35 ? 1 - u / 0.35 : 0) : q, X = 26 + i * 22, r0 = d === 0 ? 5.4 : 3.2, co = d === 0 ? (ph.fort && u < 0.4 ? OR : "#FFFFFF") : c; rond(ctx, X, y, r0, "rgba(255,255,255,.16)"); if (cen > 0.03) { ctx.globalAlpha = cen; rond(ctx, X, y, r0 + (d === 0 ? 1.6 * cen : 0), co); ctx.globalAlpha = 1; if (!ALLEGE.cran) lueur(ctx, X, y, d === 0 ? 24 : 14, co, cen * 0.8); } }
    }
    function corps(t, ph, K, idx, air, yaw, o) {                                    // la pose de l'artiste à l'instant t
      const u = ph.u, reb = calme ? 0 : 3.6 * Math.abs(Math.sin(PI * u)), bas0 = 6 - reb, A = { x: o.x, y: o.y, e: o.e, yaw, bas: bas0, hanche: calme ? 0 : 4.5 * Math.sin(PI * (ph.i + u)), pench: 0, mains: [mainA(K, 0, t, idx), mainA(K, 1, t, idx)], pieds: [[-15, 0, 2], [15, 0, 2]] };
      const pas = ph.i % 2, lv = Math.sin(PI * u);
      if (o.marche && !air) { A.pieds[pas] = [(pas ? 13 : -13), -30 * lv, 16 * lv]; A.bas = 4 - 3 * lv; } else if (o.glisse) { const v = Math.cos(t * 0.85), w = Math.sin(t * 1.7); A.pench = 8 * v; A.pieds = [[-20 - 12 * Math.max(0, v), -Math.max(0, w) * 10, -8], [20 + 12 * Math.max(0, -v), -Math.max(0, -w) * 10, -8]]; A.bas = 10; } else if (!calme && !air) A.pieds[pas] = [(pas ? 15 : -15) * (1 + 0.14 * lv), -7 * lv, 2 + 5 * lv];
      if (o.tenu) { const d = o.tenu.m ? 1 : -1; A.pieds[o.tenu.m] = [d * 34, 0, 6]; A.pieds[1 - o.tenu.m] = [-d * 16, 0, 0]; A.bas = 13; A.pench = d * 5; A.ouvre = 0.7; }
      if (air) { const v = t - air.t0, m = air.m; if (v < 0.2) { A.mains[m] = mix3(placeMain(m, 0), [m ? 40 : -40, -268, 12], lisse(v / 0.12)); A.bas = 0; } if (t < air.fin + 0.08 && v > 0.1) { const w = lisse((v - 0.1) / 0.14) * (1 - lisse((t - air.fin + 0.08) / 0.16)), H1 = air.tours > 1 ? [15, -274, 4] : [15, -158, 26]; for (const j of [0, 1]) A.mains[j] = mix3(A.mains[j], [j ? H1[0] : -H1[0], H1[1], H1[2]], w); A.pieds[1] = mix3(A.pieds[1], [9, -56, 12], w); A.pieds[0] = mix3(A.pieds[0], [0, 0, 0], w); A.bas = mix(A.bas, -3, w); A.hanche *= 1 - w; } }
      return A;
    }
    const airDe = (L, t) => { for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.t > t) break; if (e.g === "L" && t < e.t + 0.75) return { t0: e.t, m: e.m, fin: e.t + 0.55, tours: 1 }; } return null; };
    function troupe(t, ph) { const L = [[-96, 366, 0.44, 0.5], [96, 366, 0.44, 0.5], [-64, 330, 0.36, 1], [64, 330, 0.36, 1]]; for (const [dx, y, e, ret] of ALLEGE.cran ? L.slice(0, 2) : L) { const tt = t - ret * ph.d, a = airDe(TOUT, tt), A = corps(tt, ph, KM, [0, 0], a, a ? 2 * PI * lisse((tt - a.t0 - 0.08) / 0.5) : 0, { x: 180 + dx, y, e }); ombreSol(A.x, y + 1, 26 * e, 6 * e, 0.4); artiste(ctx, A, TENUES.troupe, { rire: 0.8 }, a ? 0.7 : 0, tt); } }
    function rivale(t, ph) { const tr = p.tour.find(x => t >= x[0] - 0.4 && t < x[1]), sien = tr && !tr[2], a = airDe(p.demo, t), A = corps(t, ph, KD, idxD, a, a ? 2 * PI * lisse((t - a.t0 - 0.08) / 0.5) : 0, { x: 66, y: 440, e: 0.66 }); if (!sien) { A.mains = [[-28, -118, 10], [28, -118, 10]]; } if (sien) { lueur(ctx, 66, 380, 92, "#FF9AD0", 0.5); } ombreSol(66, 441, 24, 5, 0.45); const S = artiste(ctx, A, TENUES.rivale, { rire: sien ? 1 : 0.2 }, a ? 0.8 : 0, t); if (sien) { let i = p.demo.findIndex(e => e.t + e.dur >= t); const e = p.demo[i], q = p.demo[i - 1]; let P0; if (e && t >= e.t) P0 = S.mains[e.m]; else if (e) { const m0 = q ? (q.g === "P" ? 1 - q.m : q.m) : 1 - e.m, t0 = q ? q.t + q.dur : e.t - 1, u = borne((t - t0) / (e.t - t0), 0, 1), f = S.pr(placeMain(e.m, e.pos)), h = Math.min(130, 90 * (e.t - t0) ** 2 + 16); P0 = [mix(S.mains[m0][0], f[0], u), mix(S.mains[m0][1], f[1], u) - 4 * h * u * (1 - u)]; } else P0 = S.mains[1]; seringue(ctx, P0[0], P0[1], axe(t * 9, 0.5), 0.56, 2, 0); } else seringue(ctx, S.mains[1][0], S.mains[1][1], [0.2, -0.98, 0], 0.56, 2, 0); }
    function tableau(t) {                                                          // le tableau du duel : ses gestes s'affichent, puis se cachent
      const tr = p.tour.find(x => t < x[1]) || p.tour[p.tour.length - 1], i = Math.floor(p.tour.indexOf(tr) / 2), L = p.demo.filter(e => { const D = p.tour[i * 2]; return e.t >= D[0] - 0.01 && e.t < D[1] - 0.01; }), M = p.ev.map((e, j) => [e, j]).filter(x => x[0].ph === i), moi = !!tr[2], w = L.length * 34 + 14, x0 = 180 - w / 2; boite(ctx, x0, 80, w, 52, 14, "rgba(18,3,58,.86)"); ctx.strokeStyle = moi ? VERT : "#FF9AD0"; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, moi ? "À vous : répétez" : t < p.compte ? "Regardez bien" : "Elle montre", 180, 70, 12.5, moi ? VERT : "#FFC1E3");
      L.forEach((e, j) => { const x = x0 + 24 + j * 34, y = 106, passe = moi ? s.ev[M[j][1]] : null; boite(ctx, x - 14, y - 19, 28, 38, 7, passe && passe.q ? "rgba(123,224,176,.28)" : passe && passe.q === 0 ? "rgba(255,120,110,.3)" : "rgba(255,255,255,.09)"); if (!moi ? t >= e.t - 0.05 : passe && passe.q !== undefined) symbole(e, x, y, 10, 1); else texte(ctx, moi ? "?" : "·", x, y, 15, "rgba(255,255,255,.5)"); }); }
    const symbole = (e, x, y, r, a) => signe(ctx, e, x, y, r, a);
    function reperes(t) {
      if (p.echo && !s.rappel) { const e = courant(s); if (e && s.tenu) moulin(e, t); return; }
      const AV = p.n >= 8 ? 1.05 : 1.25, L = []; for (let i = s.i; i < s.ev.length && L.length < 4; i++) { const e = s.ev[i]; if (e.t - t > AV) break; L.push(e); }
      for (let i = L.length - 1; i >= 0; i--) { const e = L[i], d = e.t - t, u = borne(d / AV, 0, 1), eteint = noir > 0.5, al = (i === 0 ? 1 : i === 1 ? 0.72 : 0.42) * Math.min(1, (AV - d) / 0.16) * (eteint ? 0.42 : 1), M = e.m === 2 ? [0, 1] : [e.m]; if (e === s.tenu) { moulin(e, t); continue; }
        const P0 = M.map(m => ecran(placeMain(m, e.pos), e.t)), w = RT.parfait * p.fen * (e.g === "L" || e.g === "P" ? RT.glisse : 1), pret = Math.abs(d) <= w; ctx.save(); ctx.globalAlpha = al; if (P0.length > 1) { ctx.strokeStyle = TEINTE_M[2]; ctx.lineWidth = 3; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(P0[0][0] + 24, P0[0][1]); ctx.lineTo(P0[1][0] - 24, P0[1][1]); ctx.stroke(); ctx.setLineDash([]); }
        for (const [x, y] of P0) { const c = e.g === "L" ? OR : e.g === "P" ? VERT : TEINTE_M[e.m]; rond(ctx, x, y, 23, "rgba(18,3,58,.5)"); ctx.strokeStyle = "rgba(18,3,58,.85)"; ctx.lineWidth = 6.5; ctx.stroke(); ctx.strokeStyle = pret ? "#FFFFFF" : c; ctx.lineWidth = 3.4; ctx.stroke(); if (e.g !== "T") symbole(e, x, y, 12.5, 1); if (!eteint) { const rr = 23 + 50 * u; ctx.strokeStyle = "rgba(18,3,58,.55)"; ctx.lineWidth = 5.5; rond(ctx, x, y, rr); ctx.stroke(); ctx.strokeStyle = pret ? VERT : c; ctx.lineWidth = pret ? 5 : 3; ctx.stroke(); } if (pret && !ALLEGE.cran) lueur(ctx, x, y, 44, VERT, 0.55 * al); }
        ctx.restore(); }
    }
    function moulin(e, t) { const [x, y] = ecran(placeMain(e.m, e.pos), t), u = borne((t - e.t) / e.dur, 0, 1), c = TEINTE_M[e.m], fin = Math.abs(t - e.t - e.dur) < RT.parfait * p.fen * RT.lache; ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = "rgba(18,3,58,.8)"; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(x, y, 47, 0, 6.3); ctx.stroke(); ctx.strokeStyle = fin ? VERT : c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, 47, -PI / 2 + 2 * PI * u, PI * 1.5); if (u < 1) ctx.stroke(); if (fin || u >= 1) { ctx.strokeStyle = VERT; rond(ctx, x, y, 47); ctx.stroke(); } ctx.restore(); ecrire1(u > 0.86 ? "Relâchez" : "Tenez", x, y + 64, 14, u > 0.86 ? VERT : "#FFFFFF", 1); }
    function traces() { if (calme || ALLEGE.cran) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; for (const o of OBJ) { if (o.mode !== "vol" && o.mode !== "tenu") { if (o.mode !== "dos") o.trace.length = 0; continue; } const L = o.trace; for (let i = 1; i < L.length; i++) { const u = i / L.length; ctx.strokeStyle = voile(LIQUIDES[o.k], u * 0.34); ctx.lineWidth = 1 + 5 * u; ctx.beginPath(); ctx.moveTo(L[i - 1][0], L[i - 1][1]); ctx.lineTo(L[i][0], L[i][1]); ctx.moveTo(L[i - 1][2], L[i - 1][3]); ctx.lineTo(L[i][2], L[i][3]); ctx.stroke(); } } ctx.restore(); }
    const dObjet = (o, lum) => { const q = ecran([o.x, o.y, o.z], s.t); seringue(ctx, q[0], q[1], o.ax, ECH * 0.98 * (1 + o.z * 0.0016), o.k, lum); };

    function bandeau(t) {
      ctx.fillStyle = "#1A0550"; ctx.fillRect(0, 0, W, HAUT); boite(ctx, 6, 6, 128, 40, 9, "#33147E"); boite(ctx, 140, 6, 92, 40, 9, "#33147E"); boite(ctx, 238, 6, 116, 40, 9, "#33147E");
      const fini = s.pris >= p.cible; texte(ctx, "FIGURES", 14, 15, 8.5, "#CDBBFF", "left"); texte(ctx, String(s.pris), 14, 32, 21, fini ? VERT : OR, "left"); texte(ctx, "sur " + p.cible, 126, 33, 13, C, "right"); if (fini) texte(ctx, "atteint", 126, 15, 9, VERT, "right");
      const droit = Math.max(0, p.M - p.cible - (s.i - s.pris)); texte(ctx, s.rappel ? "RAPPEL" : "ERREURS PERMISES", 186, 15, 8.5, "#CDBBFF"); texte(ctx, s.rappel ? "bonus" : fini ? "libre" : String(droit), 186, 32, s.rappel || fini ? 15 : 21, fini ? VERT : droit < 3 ? "#FF9A8A" : C);
      texte(ctx, "SÉRIE", 246, 15, 8.5, "#CDBBFF", "left"); texte(ctx, String(s.serie), 346, 31, 21, s.serie > 9 ? OR : C, "right"); const pl = Math.round(palier(s.serie) / RT.bSerie); for (let i = 0; i < 4; i++) boite(ctx, 246 + i * 15, 27, 11, 9, 3, i < pl ? OR : "rgba(255,255,255,.16)"); for (let i = 0; i < s.jokers; i++) { rond(ctx, 300 + i * 13, 15, 5, "#A493F0"); texte(ctx, "+", 300 + i * 13, 15.5, 9, "#FFFFFF"); }
      boite(ctx, 8, 50, 344, 4.5, 2.2, "rgba(255,255,255,.18)"); if (t > 0) boite(ctx, 8, 50, Math.max(4, 344 * Math.min(1, t / (s.rappel ? p.R.fin : p.fin))), 4.5, 2.2, s.rappel ? OR : V);
    }
    const bouton = (y, m) => { boite(ctx, 72, y, 216, 42, 21, "#B99B2E"); boite(ctx, 72, y - 4, 216, 42, 21, OR); texte(ctx, carteT < 0.55 ? "…" : m, 180, y + 18, 15.5, N); };
    function cartes() {
      ctx.fillStyle = "rgba(10,2,40,.5)"; ctx.fillRect(0, HAUT, W, H - HAUT); const cadre = (y, h) => { boite(ctx, 16, y, 328, h, 20, "rgba(30,8,92,.97)"); ctx.strokeStyle = OR; ctx.lineWidth = 2.5; ctx.stroke(); };
      if (carte === "regles") { cadre(74, 462); texte(ctx, "La parade des seringues", 180, 104, 21, OR); const L = [["Rattrapez", "Touchez à gauche ou à droite", "quand l'anneau se referme sur le gant."], ["Suivez la pulsation", "Deux lumières se rejoignent", "au milieu de la rampe, à chaque temps."], ["Ne tapez pas au hasard", "Un geste dans le vide casse la série", "et ferme les mains un instant."], ["Pour scorer plus", "Gestes parfaits, longues séries,", "tours ajoutés, puis le rappel du public."]];
        L.forEach((q, i) => { const y = 164 + i * 84; boite(ctx, 30, y - 32, 66, 66, 14, "rgba(255,255,255,.1)"); const u = (carteT * 0.9) % 1; if (i === 0) { rond(ctx, 63, y + 1, 11, "rgba(255,154,77,.3)"); ctx.strokeStyle = TEINTE_M[0]; ctx.lineWidth = 3; ctx.stroke(); rond(ctx, 63, y + 1, 11 + 17 * (1 - u)); ctx.stroke(); } else if (i === 1) for (let j = 0; j < 7; j++) { const d = Math.abs(j - 3), v = Math.max(0, 1 - Math.abs(d - (1 - u) * 3.4)); rond(ctx, 39 + j * 8, y + 1, d ? 2.6 : 4, "rgba(255,255,255," + (0.2 + 0.8 * v) + ")"); } else if (i === 2) { rond(ctx, 63, y + 1, 19); ctx.strokeStyle = "#FF9A8A"; ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.moveTo(50, y + 14); ctx.lineTo(76, y - 12); ctx.stroke(); } else seringue(ctx, 63, y + 1, axe(calme ? 0.6 : carteT * 4, 0.5), 0.62, 0, 0); texte(ctx, q[0], 108, y - 20, 14.5, OR, "left"); texte(ctx, q[1], 106, y + 1, 11.7, C, "left"); texte(ctx, q[2], 106, y + 18, 11.7, C, "left"); });
        bouton(482, tactile ? "Touchez pour continuer" : "Cliquez pour continuer"); return; }
      const G0 = GESTES[carte], y0 = 128; cadre(y0, 316); texte(ctx, G0.titre, 180, y0 + 32, 22, OR); const u = (carteT * 0.62) % 1, x = 180, y = y0 + 106, a = u < 0.45 ? 1 - u / 0.45 : 0;
      const doigt = (X, Y2, on) => { ctx.save(); ctx.translate(X, Y2); ctx.rotate(-0.35); boite(ctx, -7, 0, 14, 36, 7, "#A493F0"); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); boite(ctx, -13, 24, 27, 22, 9, "#A493F0"); ctx.stroke(); ctx.restore(); if (on) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2; rond(ctx, X, Y2 + 3, 12); ctx.stroke(); } };
      if (carte === "E") { artiste(ctx, { x: 112, y: y + 54, e: 0.42, yaw: 0, bas: 4, hanche: 3 * Math.sin(carteT * 4), mains: [placeMain(0, u < 0.5 ? 1 : 0), placeMain(1, 0)], pieds: [[-15, 0, 2], [15, 0, 2]] }, TENUES.rivale, { rire: 1 }, 0, carteT); artiste(ctx, { x: 248, y: y + 54, e: 0.42, yaw: 0, bas: 4, hanche: 0, mains: u < 0.5 ? [[-34, -122, 12], [34, -122, 12]] : [placeMain(0, 1), placeMain(1, 0)], pieds: [[-15, 0, 2], [15, 0, 2]] }, TENUES.theatre, { rire: 0.6 }, 0, carteT); texte(ctx, u < 0.5 ? "elle" : "vous", u < 0.5 ? 160 : 200, y + 6, 14, u < 0.5 ? "#FFC1E3" : VERT); }
      else { const e = { g: carte, m: carte === "X" ? 2 : 0 }, X = carte === "X" ? [128, 232] : [x], c = carte === "L" ? OR : carte === "P" ? VERT : TEINTE_M[e.m]; for (const q of X) { rond(ctx, q, y, 25, "rgba(18,3,58,.7)"); ctx.strokeStyle = c; ctx.lineWidth = 3.4; ctx.stroke(); symbole(e, q, y, 13, 1); if (carte === "H" && u > 0.45) { const v = Math.min(1, (u - 0.45) / 0.45); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(q, y, 40, -PI / 2 + 2 * PI * v, PI * 1.5); if (v < 1) ctx.stroke(); } else { ctx.lineWidth = 3; rond(ctx, q, y, 25 + 30 * a); ctx.stroke(); } } const on = u > 0.43 && u < (carte === "H" ? 0.9 : 0.62), v = lisse((u - 0.43) / 0.16); for (const q of X) doigt(q + (carte === "P" ? mix(-26, 34, v) : 6), y + (carte === "L" ? mix(24, -26, v) : on ? 8 : 18), on); }
      G0.l.forEach((q, i) => texte(ctx, q, 180, y0 + 184 + i * 19, 13.4, C)); if (!tactile && G0.k) texte(ctx, G0.k, 180, y0 + 246, 11.5, "#CDBBFF"); bouton(y0 + 262, carte === "E" ? "Que le duel commence" : "En scène !");
    }

    function dessiner(dt) {
      const rm = DEFINITION[ALLEGE.cran]; if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * rm)); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = "#1A0550"; ctx.fillRect(0, 0, W, H); return; }
      if (logoOk() !== logoVu) { logoVu = logoOk(); rDecor = 0; } if (r !== rDecor) { preparer(r); rDecor = r; imgs = cumul = 0; avant = 0; }
      const t = s.t, ph = phase(t), saut = calme ? 0 : Math.abs(Math.sin(PI * ph.u)), nz = p.noirs.some(q => t > q[0] && t < q[1]); noir += ((nz ? 1 : 0) - noir) * Math.min(1, dt * 7);
      ctx.fillStyle = "#1A0550"; ctx.fillRect(0, 0, W, H); ctx.save(); if (choc > 0) ctx.translate(Math.sin(horl * 60) * choc * 9, 0); ctx.drawImage(decor.fond, 0, 0, W, H);
      if (decor.rues) { if (!calme && !carte && !clos) marche += dt * sc.marche; const x = marche % 720; for (const d of [-x, 720 - x]) if (d < W && d > -720) ctx.drawImage(decor.rues, d, 100, 720, 300); ctx.strokeStyle = "#FBFAFE"; ctx.lineWidth = 1.2; for (const y of [128, 176]) { const y1 = x0 => y + 13 * Math.sin(PI * ((x0 + marche * 0.9) % 180) / 180); ctx.beginPath(); for (let X = 0; X <= W; X += 9) ctx.lineTo(X, y1(X)); ctx.stroke(); for (let i = 0; i < 17; i++) { const X = i * 22.5 - (marche * 0.9 % 22.5), k = Math.floor((marche * 0.9 + X + 1) / 22.5); poly(ctx, [[X - 7, y1(X)], [X + 7, y1(X)], [X, y1(X) + 15]], HABITS[((k % 9) + 9) % 9]); } } }
      for (const q of decor.rangs) { const w = q.w || 360, h = q.c.height / r, dy = -saut * q.amp * (0.4 + chaleur), dx = q.vit ? -(marche % w) : 0; for (let X = (q.x || 0) + dx; X < (q.x ? q.x + 1 : W); X += w) ctx.drawImage(q.c, X, q.y + dy, w, h); }
      if (sc.dalles) { ctx.save(); ctx.beginPath(); ctx.rect(0, 430, W, H); ctx.clip(); ctx.fillStyle = "rgba(255,255,255,.8)"; for (let i = -1; i < 5; i++) { const a = i * 130 - (marche * 1.5 % 130); poly(ctx, [[a + 20, 541], [a + 84, 541], [a + 80, 549], [a + 12, 549]], "rgba(255,255,255,.75)"); } ctx.restore(); }
      if (sc.vie) { ctx.save(); sc.vie(ctx, calme ? 1 : horl, chaleur, calme, noir); ctx.restore(); }
      if (noir > 0.01) { ctx.fillStyle = "rgba(6,2,24," + 0.84 * noir + ")"; ctx.fillRect(0, HAUT, W, H); }
      faisceaux(ph); if (or > 0.02 && noir < 0.4) lueur(ctx, xA(t), 340, 210, "#FFE9A8", or * (calme ? 0.15 : 0.32));
      if (sc.troupe && noir < 0.5) troupe(t, ph); if (KD) rivale(t, ph);
      if (!carte) pulsation(ph);
      const air = s.air ? { t0: s.air.t0, m: s.ev[s.air.i - 1].m, fin: s.air.fin, tours: s.air.tours } : null, but = air ? 2 * PI * air.tours : 0; if (air) { const av = yawV; yawV += (but - yawV) * (t >= air.fin ? 1 : Math.min(1, dt / Math.max(dt, air.fin - t))); vyaw = dt > 0 ? (yawV - av) / dt : 0; yawB = yawV; } else { if (yawB) { const c = Math.ceil(yawB / (2 * PI) - 0.02) * 2 * PI; yawB += Math.min(c - yawB, dt * 14); if (c - yawB < 0.05) yawB = 0; } yawV = 0; vyaw *= Math.max(0, 1 - dt * 5); }
      const A = corps(t, ph, KM, idxM, air, air ? yawV : yawB, { x: xA(t), y: PIED, e: ECH, marche: sc.marche && !carte, glisse: sc.glisse, tenu: s.tenu }); for (const o of OBJ) if (o.mode === "dos") { const u = borne((t - o.t0) / o.tp, 0, 1), m = u < 0.5 ? o.m0 : 1 - o.m0; A.mains[m] = [borne(o.x, -58, 58), o.y + 6, Math.max(-26, o.z)]; } if (clos && s.reussi) { const w = lisse(tFin / 0.35); for (const m of [0, 1]) A.mains[m] = mix3(A.mains[m], [m ? 62 : -62, -250, 14], w); } scene.mains = A.mains;
      objets(carte ? 0 : dt);
      const flare = borne(Math.abs(vyaw) / 14, 0, 1), vise1 = OBJ.find(o => o.mode === "vol") || OBJ[0], v = { rire: clos ? (s.reussi ? 1 : 0.1) : rire, peur, rx: borne(vise1.x / 80, -1, 1), ry: borne((vise1.y + 215) / 90, -1, 1) };
      if (sc.reflet && !ALLEGE.cran) { ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(0, 2 * PIED + 8); ctx.scale(1, -1); ctx.beginPath(); ctx.rect(0, PIED - 92, W, 96); ctx.clip(); artiste(ctx, A, tenue, v, flare, horl); ctx.restore(); }
      ombreSol(A.x, PIED + 5, 46, 11, 0.34); ombreSol(A.x, PIED + 5, 28, 7, 0.3); for (const o of OBJ) if (o.mode === "vol") { const q = ecran([o.x, 0, 0], t), k = borne(1 + o.y / 420, 0.25, 1); ombreSol(q[0], PIED + 6, 15 * k, 4 * k, 0.28 * k); }
      for (const o of OBJ) if (o.mode !== "absent" && o.z < -6) dObjet(o, noir > 0.4 ? 1 : 0); let S;
      if (noir > 0.55) { S = squelette(A); neon(ctx, S, "#9CF0D0"); } else { S = artiste(ctx, A, tenue, v, flare, horl); if (noir > 0.05) { ctx.globalAlpha = noir; neon(ctx, S, "#9CF0D0"); ctx.globalAlpha = 1; } }
      traces(); for (const q of epaves) { const e = ecran([q.x, q.y, 26], t); ctx.save(); ctx.globalAlpha = q.t > 1.2 ? Math.max(0, (1.7 - q.t) * 2) : 1; seringue(ctx, e[0], e[1] + 10, axe(q.a, 0.3), ECH, q.k, 0); ctx.restore(); }
      for (const o of OBJ) if (o.mode !== "absent" && o.z >= -6) dObjet(o, noir > 0.4 ? 1 : 0);
      if (decor.devant && noir < 0.9) { const D = decor.devant, y = H - 56 - saut * 3 * chaleur; ctx.globalAlpha = 1 - noir; ctx.drawImage(D[0], -58, H - 62 - saut * 2, 440, 52); ctx.drawImage(chaleur > 0.55 ? D[2] : D[1], -20, chaleur > 0.55 ? H - 74 - saut * 3 : y, 440, chaleur > 0.55 ? 80 : 62); ctx.globalAlpha = 1; }
      if (!carte) pulsation(ph, 1);
      if (sc.neige && !calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 40; i++) { const y = 58 + ((i * 97.3 + horl * (22 + i % 5 * 8)) % 560), x = (i * 61.7 + Math.sin(horl * 0.8 + i) * 14 + 720) % W; ctx.beginPath(); ctx.arc(x, y, 0.9 + (i % 4) * 0.5, 0, 6.3); ctx.fill(); } }
      if (!carte && !clos) { reperes(t); if (p.echo && !s.rappel) tableau(t); if (s.air) { const nb = toursLibres(s), y = 212; if (nb > 0 || s.air.tours > 1) { for (let i = 0; i < Math.min(5, nb + s.air.tours - 1); i++) { const fait = i < s.air.tours - 1; rond(ctx, 180 + (i - (Math.min(5, nb + s.air.tours - 1) - 1) / 2) * 19, y, 6.5, fait ? OR : "rgba(18,3,58,.6)"); ctx.strokeStyle = OR; ctx.lineWidth = 2; ctx.stroke(); } boite(ctx, 92, y - 34, 176, 21, 10.5, "rgba(18,3,58,.85)"); texte(ctx, nb ? "Touchez : un tour de plus" : "Préparez le retour", 180, y - 23, 12.5, nb ? OR : VERT); } } }
      for (const q of ondes) { const u = q.t / 0.42; ctx.globalAlpha = 1 - u; ctx.strokeStyle = q.c; ctx.lineWidth = 5 * (1 - u) + 1; rond(ctx, q.x, q.y, 24 + 34 * lisse(u)); ctx.stroke(); ctx.globalAlpha = 1; if (q.h && !calme && !ALLEGE.cran) lueur(ctx, q.x, q.y, 74, q.c, (1 - u) * 0.8); }
      for (const q of etinc) { ctx.globalAlpha = Math.min(1, (q.v - q.t) * 3); ctx.fillStyle = q.c; if (q.p) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + q.t * 3); ctx.scale(1, Math.cos(q.t * 7 + q.a)); ctx.fillRect(-q.r, -q.r * 0.7, 2 * q.r, 1.4 * q.r); ctx.restore(); } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); } } ctx.globalAlpha = 1;
      for (const q of bulles) { const u = q.t / 0.85; ecrire1(q.m, q.x, q.y - (calme ? 0 : u * 20), q.g, q.c, u > 0.65 ? (1 - u) / 0.35 : 1); }
      if (msg && !carte && !clos) { const u = msg.t / 1.7, a = u > 0.8 ? (1 - u) / 0.2 : Math.min(1, u * 8), y = p.echo ? 156 : 84; ctx.globalAlpha = a; ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = ctx.measureText(msg.m).width + 34; boite(ctx, 180 - w / 2, y - 16, w, 32, 16, "rgba(18,3,58,.9)"); ctx.strokeStyle = msg.c; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, msg.m, 180, y + 1, 15, msg.c); ctx.globalAlpha = 1; }
      if (!carte && !clos) { const deb = t < p.compte ? 0 : s.rappel && t > p.fin && t < p.R.L[0].t - 0.05 ? 1 : -1; if (deb >= 0) { const k = p.mesure - (deb ? Math.min(p.mesure - 1, Math.floor((t - p.fin) / p.R.L[0].b)) : ph.i); if (k > 0) ecrire1(String(k), 180, 236, calme ? 60 : 78 - 22 * ph.u, OR, 1 - ph.u * 0.5); } if (nz && noir > 0.5) texte(ctx, "Coupure de courant : gardez le rythme", 180, 78, 12.5, "#9CF0D0"); }
      if (clos) { const u = calme ? 1 : lisse(tFin / 0.7); if (!s.reussi) { const y1 = HAUT + (H - HAUT) * u; ctx.save(); ctx.beginPath(); ctx.rect(0, HAUT, W, y1 - HAUT); ctx.clip(); ctx.translate(0, y1 - H); if (!decor.rideau) { decor.rideau = toile(W * r, H * r); const g = decor.rideau.getContext("2d"); g.scale(r, r); rideau(g, 0, W, 0, H - 18, "#A3162F", 11, 12); g.strokeStyle = "#E9B84F"; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 11; i++) { g.moveTo(i * W / 11, H - 22); g.quadraticCurveTo((i + 0.5) * W / 11, H - 10, (i + 1) * W / 11, H - 22); } g.stroke(); } ctx.drawImage(decor.rideau, 0, 0, W, H); ctx.restore(); } const y = s.reussi ? 88 : 270, st1 = s.gains.find(q => q[0] !== "Objectif"); ctx.globalAlpha = u; boite(ctx, 46, y, 268, st1 ? 102 : 80, 20, "rgba(18,3,58,.93)"); ctx.strokeStyle = s.reussi ? VERT : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, s.reussi ? "Numéro libéré !" : "Le rideau tombe", 180, y + 29, 22, s.reussi ? VERT : O); texte(ctx, s.pris + (s.pris > 1 ? " figures, " : " figure, ") + p.cible + " demandées", 180, y + 57, 13, C); if (st1) texte(ctx, st1[0] + " +" + st1[1], 180, y + 81, 14.5, OR); ctx.globalAlpha = 1; }
      ctx.restore(); bandeau(t); if (carte) cartes();
    }
    function finir() {
      clos = true; if (s.reussi) { confettis(60); or = 1; } mem.jokers = jokersApres(s); vib(s.reussi ? "bravo" : "fin"); const st = s.st, pl = (k, a, b) => k + " " + (k > 1 ? b : a), d = [pl(s.pris, "figure", "figures") + " sur " + s.i]; if (st.parfaits) d.push(pl(st.parfaits, "parfaite", "parfaites")); if (st.serie > 2) d.push("série de " + st.serie); if (st.tours) d.push(pl(st.tours, "tour", "tours")); if (st.rappels) d.push("rappel du public"); if (s.reussi && st.serie >= RT.serieJoker) d.push("un assistant en coulisse gagné");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: d.join(", "), stats: { figures: st.figures, parfaits: st.parfaits, tours: st.tours, rappels: st.rappels, serie: st.serie } }); }, s.reussi ? 1900 : 1700);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de décor en moins ; si l'image n'y gagne rien, le cran est rendu.
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul; imgs = cumul = 0; if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const arret = boucle(pas => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : pas, dt = d > 0.5 ? pas : d; avant = ici; cadence(d); horl += dt;   // temps réel : un appareil lent ne ralentit pas la chorégraphie
      if (carte) carteT += dt; else if (!clos && decor) { avancer(s, dt); vu = performance.now(); suivre(); if (s.fini) finir(); } else if (clos) tFin += dt;
      const but = clos && s.reussi ? 1 : borne(s.serie / 20, 0, 1); chaleur += (but - chaleur) * Math.min(1, dt * 2.5); or = Math.max(0, or - dt * 1.1); choc = Math.max(0, choc - dt); peur = Math.max(0, peur - dt * 1.4); rire += (0.35 - rire) * Math.min(1, dt * 1.2); if (msg) { msg.t += dt; if (msg.t > 1.7) msg = null; }
      for (const q of etinc) { q.t += dt; q.vy += (q.p ? 0 : 340) * dt; q.x += q.vx * dt; q.y += q.vy * dt; } for (let i = etinc.length - 1; i >= 0; i--) if (etinc[i].t >= etinc[i].v) etinc.splice(i, 1);
      for (const q of ondes) q.t += dt; while (ondes.length && ondes[0].t > 0.42) ondes.shift(); for (const q of bulles) q.t += dt; while (bulles.length && bulles[0].t > 0.85) bulles.shift();
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); }; stop.partie = s; stop.allege = ALLEGE; stop.objets = OBJ; return stop;   // les trois derniers : pour le banc d'essai seulement
  }

  PharmacoArcadeNiveaux.twirling = {
    stats: [{ cle: "figures", nom: "Figures réussies" }, { cle: "parfaits", nom: "Gestes parfaits" }, { cle: "tours", nom: "Tours de pirouette" }, { cle: "rappels", nom: "Rappels du public" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles,
    jouer,
    _coeur: coeur,
  };
})();
