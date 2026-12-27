/* Moteur sonore de la salle d'arcade (demande du pharmacien, 26 décembre) : window.PharmacoArcadeSon. Les ambiances, jeu par jeu, sont dans arcade/sons.js.
   Musique : la boucle des jeux du concours (audio/musique-jeux-adresse.mp3), passée en direct dans des filtres et accompagnée de couches de synthèse calées
   sur sa grille. Mesuré sur le fichier : 65,619 s, 158 battements à 144,5 par minute (ou 79 à 72,2), jeu humain qui flotte de 50 ms, centre tonal de ré avec
   fa, fa dièse, sol et do de passage. Couches et notes n'emploient donc que sol, la, si, ré, mi : la gamme de bilan.js, qui tombe juste sur tous ses accords.
   Bruitages : calculés une fois, avant la partie, dans des tampons, puis rejoués par des voix en nombre fixe. Rien n'est créé d'autre pendant le jeu qu'une source
   par son, libérée à sa fin.
   Branchement : la salle appelle preparer, montee, debut, fin ; le socle passe vib, le bilan passe note, serie, coeur ; un jeu peut ajouter une ligne,
   PharmacoArcadeSon.evt(nom, { combo, force, cote }), et une autre, PharmacoArcadeSon.etat({ serie, chrono, fatigue, puissance, ecart }) : serie, la série en cours, et vitesse, dans l'unité du jeu, à chaque image ; chrono en secondes restantes, ecart de -1 à 1, le reste de 0 à 1 ; eau à 1, la tête sous l'eau : tout s'assourdit.
   Dans un même instant, evt l'emporte sur note et serie, qui l'emportent sur vib : aucun son en double. Un jeu sans ambiance garde ses sons d'avant. */
window.PharmacoArcadeSon = (() => {
  const T = window.PharmacoArcadeSons, SR = 32000, ICI = (document.currentScript || {}).src || location.href, SRC = new URL("../audio/musique-jeux-adresse.mp3", ICI).href;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), dB = x => Math.pow(10, x / 20), demi = x => Math.pow(2, x / 12);
  // Grille de la boucle : écart, en ms, entre le battement joué et un battement régulier, relevé tous les huit battements.
  const DUREE = 65.6186, NB = 158, PAS = DUREE / NB, ORIGINE = .275, ECARTS = [-44, -43, -39, -33, -25, -20, -13, -10, -5, 0, 0, 5, 5, 5, 5, -3, -7, -11, -23, -38, -44];
  const battement = k => { const q = k / 8, i = Math.floor(q); return ORIGINE + k * PAS + (ECARTS[i] + (ECARTS[i + 1] - ECARTS[i]) * (q - i)) / 1000; };
  // Paliers : coupure du filtre (Hz), volume de la musique (dB), largeur stéréo ajoutée, murmure de la foule, creux sous un bruitage (dB).
  const SAGES = [[1300, 2.3, 0, 0, 2], [1900, 2.1, 0, 0, 2], [2600, 2, 0, 0, 3], [3400, 2, .1, 0, 3]], PALIERS = [[1700, 1.5, 0, .5, 2], [3800, .5, 0, .75, 3], [8500, 0, .15, 1, 4], [15000, 0, .55, 1.35, 5]];
  const RANG = ["tic", "ok", "coup", "bravo", "boum", "fin", "rate"], VOL = .3, GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  /* --- Synthèse, une fois pour toutes --- */
  let graine = 1; const h = () => { graine = Math.imul(graine ^ graine >>> 15, 1 | graine) + 0x6D2B79F5 | 0; let t = Math.imul(graine ^ graine >>> 7, 61 | graine) ^ graine; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; };
  function composer(R, sel) {
    graine = sel + 77; const n = Math.ceil(SR * Math.max(...R.map(c => c.k === "c" ? 6 : (c.t || 0) + (c.a || 0) + c.ms)) / 1000) + 64, y = new Float32Array(n);
    for (const c of R) {
      const i0 = Math.floor(SR * (c.t || 0) / 1000); if (c.k === "c") { for (let i = 0; i < 64; i++) y[i] += c.v * h() * (1 - i / 64); continue; }
      if (c.k === "p") { const n0 = Math.max(4, SR * c.ms / 1000); for (let i = 0; i < n0; i++) y[i0 + i] += c.v * Math.sin(6.2832 * i / n0) * (1 - .5 * i / n0); continue; } // la poussée du contact : une seule ondulation, d'autant plus claquante qu'elle est brève
      const vol = c.j ? c.v * (1 + c.j * h()) : c.v; // j : dosage qui change d'une variante à l'autre, comme le point d'impact sur le cordage
      const N = Math.floor(SR * c.ms / 1000), A = Math.max(24, Math.floor(SR * (c.a || .8) / 1000)), M = Math.min(n - i0, N + A), r = Math.log(c.vers / c.de); let ph = 0, bas = 0, bande = 0;
      for (let i = 0; i < M; i++) {
        const u = Math.min(1, i / N), f = c.de * Math.exp(r * (c.k === "s" && c.de > 1.9 * c.vers ? Math.pow(u, .55) : u)), e = vol * (i < A ? i / A : Math.exp(-4.6 * (i - A) / N)) * Math.min(1, (M - i) / 96);
        if (c.k === "s") { ph += f / SR; const p = ph % 1; y[i0 + i] += e * (c.f === "t" ? 1 - 4 * Math.abs(p - .5) : c.f === "c" ? (Math.sin(6.2832 * p) + Math.sin(18.85 * p) / 3 + Math.sin(31.416 * p) / 6) * .9 : Math.sin(6.2832 * p)); }
        else { const w = 2 * Math.sin(Math.PI * Math.min(.16, f / SR)); bas += w * bande; bande += w * (h() - bas - bande / c.q); y[i0 + i] += e * bande * 1.6; }
      }
    }
    return y;
  }
  // Volume perçu, en gros : valeur efficace sur 80 ms au plus fort du son, graves sous 200 Hz comptés moitié moins (un téléphone ne les rend pas), aigus un peu plus.
  function percu(y) { let g = 0, a = 0, m = 0, s = 0; const n = Math.min(y.length, SR * .08 | 0), q = new Float32Array(y.length); for (let i = 0; i < y.length; i++) { g += .039 * (y[i] - g); a += .25 * (y[i] - a); const z = y[i] - .5 * g + .5 * (y[i] - a); q[i] = z * z; s += q[i] - (i >= n ? q[i - n] : 0); if (s > m) m = s; } return Math.sqrt(m / (SR * .08)); }
  function regler(y, cible) { let p = 0; for (let i = 0; i < y.length; i++) p = Math.max(p, Math.abs(y[i])); const k = Math.min(cible / (percu(y) || 1), .8 / (p || 1)); for (let i = 0; i < y.length; i++) y[i] *= k; return y; }
  // Un vrai son et sa synthèse, ramenés au même volume perçu, puis la synthèse dosée (0 : le vrai son seul).
  const meler = (v, y, s) => { const n = Math.max(v.length, s ? y.length : 0), z = new Float32Array(n), a = 1 / (percu(v) || 1), b = (s || 0) / (percu(y) || 1); for (let i = 0; i < n; i++) z[i] = (v[i] || 0) * a + (y[i] || 0) * b; return z; };
  // Un choc très bref n'est qu'une crête : l'arrondir lui rend du corps sans l'allonger (champ e d'un son).
  const serrer = (y, e) => { let p = 0; for (const v of y) p = Math.max(p, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(e * y[i] / p); };
  // Grain de la fièvre : un tiers du son passe en échantillons tenus et en pas grossiers, puis on arrondit. Sur les frappes seulement.
  const grain = y => { const z = new Float32Array(y.length); let t = 0, l = 0; for (let i = 0; i < y.length; i++) { if (i % 4 === 0) t = Math.round(y[i] * 14) / 14; l += .55 * (t - l); z[i] = .68 * y[i] + .42 * l; } return z; };
  function boucler(n, f, m) { m = m || SR * .5 | 0; const y = f(n + m), z = y.slice(0, n); for (let i = 0; i < m; i++) { const k = i / m; z[i] = y[i] * Math.sqrt(k) + y[n + i] * Math.sqrt(1 - k); } return z; }
  const lieu = L => boucler(SR * 4, n => { const y = new Float32Array(n); graine = 9; for (const [f, q, v, m, d, p] of L) { let bas = 0, bande = 0; const w = 2 * Math.sin(Math.PI * f / SR); for (let i = 0; i < n; i++) { bas += w * bande; bande += w * (h() - bas - bande / q); y[i] += v * bande * (1 - d * (.5 + .5 * Math.cos(6.2832 * (m * i / (SR * 4) + p)))); } } return y; });
  // La nappe d'accélération : un souffle qui bat et une quinte tenue, en boucle ; les hauteurs tombent juste au bouclage. Son rang (1 à 3) règle son volume et la fait monter de ré à sol, puis à la.
  const nappe = () => { const n = SR * 2, y = boucler(n, m => { const z = new Float32Array(m); let bas = 0, bande = 0; graine = 41; const w = 2 * Math.sin(Math.PI * 900 / SR); for (let i = 0; i < m; i++) { bas += w * bande; bande += w * (h() - bas - bande / 1.1); z[i] = .5 * bande; } return z; });
    for (let i = 0; i < n; i++) { const t = i / SR, o = .75 + .25 * Math.sin(6.2832 * 4 * t); let v = 0; for (const [f, a] of [[147, .5], [220, .4], [294, .32], [294.5, .3], [440, .2], [587.5, .1]]) { const p = t * f % 1; v += a * (1 - 4 * Math.abs(p - .5)); } y[i] = (y[i] + .5 * v) * o; } return y; };
  // La foule : une douzaine de voix inventées, chacune à sa hauteur, dans deux résonances de bouche ouverte, plus un souffle. Aucun enregistrement.
  const SF = 16000; // rien au-dessus de 2 kHz : la foule se calcule deux fois moins fin
  function foule(ms, montee, sel) {
    const n = SF * ms / 1000 | 0, y = new Float32Array(n), V = []; graine = sel; for (let k = 0; k < 11; k++) V.push([150 + 110 * (h() + 1), h() + 1, 4 + 1.5 * h(), .02 + .012 * h(), .08 * (h() + 1)]);
    let b1 = 0, l1 = 0, b2 = 0, l2 = 0; const w1 = 2 * Math.sin(Math.PI * 720 / SF), w2 = 2 * Math.sin(Math.PI * 1180 / SF);
    for (let i = 0; i < n; i++) {
      const t = i / SF; if (i % 32 === 0) for (const v of V) v[5] = v[0] * (1 + v[3] * Math.sin(6.2832 * v[2] * t) + (montee ? .22 * Math.min(1, t / .35) : 0)) / SF; let x = .9 * h(); for (const v of V) { v[1] = (v[1] + v[5]) % 1; x += .32 * (2 * v[1] - 1) * Math.min(1, Math.max(0, t - (montee ? v[4] : 0)) / .06 + (montee ? 0 : 1)); }
      l1 += w1 * b1; b1 += w1 * (x - l1 - b1 / 2.2); l2 += w2 * b2; b2 += w2 * (x - l2 - b2 / 2.6); y[i] = (b1 + .7 * b2) * (montee ? Math.min(1, t / .09) * Math.pow(1 - i / n, 1.5) : 1);
    }
    return y;
  }
  const s = (de, vers, ms, v, o) => Object.assign({ k: "s", de, vers, ms, v }, o), b = (de, vers, q, ms, v, o) => Object.assign({ k: "b", de, vers, q, ms, v }, o), c = v => ({ k: "c", v });
  // Un point : la note de la série, puis sa quinte ou son octave (l'octave sur si, dont la quinte jurerait), queue de 120 à 200 ms.
  const marche = i => GAMME[(i % 5 + 5) % 5] + 12 * Math.floor(i / 5); // la gamme, prolongée des deux côtés
  const point = (d, t) => { const f = 392 * demi(marche(d)), g = f * ((d % 5 + 5) % 5 === 2 ? 2 : 1.498), q = { bois: [90, 120, "", .12], verre: [130, 190, "", .3], bulle: [80, 130, "", 0], cuivre: [110, 160, "t", .1] }[t]; return [s(t === "bulle" ? f * .8 : f, f, q[0], .7, { f: "t", a: t === "bulle" ? 9 : 2 }), s(g, g, q[1], .55, { f: q[2], a: 3, t: 52 }), ...(q[3] ? [s(f * 2.76, f * 2.76, 60, q[3])] : []), c(.12)]; };
  const COMMUNS = { // [recette, volume en dB]
    faute: [[s(587, 580, 75, .7, { f: "c", a: 3 }), s(440, 435, 75, .7, { f: "c", a: 3, t: 75 }), s(294, 270, 170, .9, { f: "c", a: 3, t: 150 })], 0], danger: [[s(880, 880, 55, .8, { f: "t", a: 3 }), s(1175, 1175, 90, .8, { f: "t", a: 3, t: 85 })], 2],
    tic: [[c(.6), s(1175, 1160, 45, .8, { f: "t" })], -1], tac: [[c(.5), s(880, 870, 50, .8, { f: "t" })], -1], coup: [[s(220, 110, 110, .9), s(440, 330, 60, .4)], -1],
    parade: [[c(.7), s(784, 780, 170, .6), s(1163, 1150, 230, .5), s(220, 60, 90, .8)], 2], signal2: [[s(587, 587, 90, .6, { f: "t", a: 3 }), s(880, 880, 180, .6, { f: "t", a: 3, t: 70 })], -2], signal3: [[s(587, 587, 90, .6, { f: "t", a: 3 }), s(880, 880, 90, .6, { f: "t", a: 3, t: 65 }), s(1175, 1175, 230, .6, { a: 3, t: 130 }), b(700, 3600, 1.4, 260, .3, { a: 180 })], 0],
    fin: [[s(294, 294, 420, .5, { f: "t", a: 5 }), s(440, 440, 420, .5, { f: "t", a: 5, t: 60 }), s(587, 587, 520, .5, { a: 5, t: 120 }), s(1175, 1175, 420, .25, { a: 5, t: 180 })], 0], elan: [[b(700, 2300, 1.6, 85, 1, { a: 45 })], -7], frappe: [[c(1), s(220, 48, 70, 1), b(1900, 1200, 1.2, 50, .8)], 0],
    ouvert: [[b(6200, 5600, .9, 110, 1)], -12], ferme: [[b(5600, 5600, 1, 26, 1)], -15], souffle: [[b(500, 900, 1, 330, 1, { a: 170 })], -9],
  };
  const COUCHES = { bois: f => [c(.15), s(f, f, 150, .7), s(f * 3.9, f * 3.9, 40, .2)], verre: f => [s(f, f, 330, .6, { a: 3 }), s(f * 2.76, f * 2.76, 120, .15)], caoutchouc: f => [s(f * .82, f, 170, .7, { f: "t", a: 6 })], bulle: f => [s(f * .7, f, 130, .8, { a: 12 })] };
  const NOTES = [293.66, 440, 587.33, 659.26, 783.99, 880, 1174.66]; // ré, la, ré, mi, sol, la, ré

  // Borne à plusieurs tables (champ « tables ») : chacune part d'une autre marche de la gamme et change de timbre toutes les cinq, vingt couleurs dans la même tonalité.
  const TIMBRES = ["cuivre", "verre", "bulle", "bois"], TONS = [[0, 0], [1, 2], [2, 4], [-1, -3], [-2, -5]]; // [marches pour les notes, demi-tons pour les bruitages]
  const ambiance = (g, n) => { const A = T.A[g]; n = Math.max(0, n | 0); if (!A.tables) return A; const [m, d] = TONS[n % 5]; return Object.assign({}, A, { timbre: TIMBRES[Math.floor(n / 5) % 4], marches: m, ton: demi(d) }); };

  /* --- Le moteur, pour un contexte sonore donné. Tous les réglages sont datés : le même code se rend hors ligne pour les mesures. --- */
  function creer(ctx, o) {
    o = o || {}; const horloge = o.horloge || (() => ctx.currentTime), cache = {}, reels = {}, N = {}, val = new Map(), gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    // Bus : musique, couches, foule et lieu passent par « creux », baissé sous les bruitages ; joueur et alertes n'y passent jamais.
    N.maitre = gain(1); N.creux = gain(1); N.musique = gain(1); N.fond = gain(1); N.bruits = gain(1); N.alertes = gain(1); N.piste = gain(VOL); N.couches = gain(1); N.foule = gain(0); N.lieu = gain(0);
    N.filtre = ctx.createBiquadFilter(); N.filtre.type = "lowpass"; N.filtre.Q.value = .5; N.filtre.frequency.value = PALIERS[0][0]; N.relief = ctx.createBiquadFilter(); N.relief.type = "peaking"; N.relief.Q.value = .8;
    // Largeur : on n'ajoute que la différence entre gauche et droite, le centre ne bouge pas.
    N.sep = ctx.createChannelSplitter(2); N.lg = gain(0); N.ld = gain(0); N.inv = gain(-1); N.mel = ctx.createChannelMerger(2); N.sep.connect(N.lg, 0); N.sep.connect(N.ld, 1); N.lg.connect(N.mel, 0, 0); N.ld.connect(N.mel, 0, 0); N.lg.connect(N.inv); N.ld.connect(N.inv); N.inv.connect(N.mel, 0, 1);
    N.piste.connect(N.filtre); N.filtre.connect(N.relief); N.relief.connect(N.musique); N.relief.connect(N.sep); N.mel.connect(N.musique); N.couches.connect(N.musique); N.musique.connect(N.creux); N.foule.connect(N.fond); N.lieu.connect(N.fond); N.fond.connect(N.creux); N.creux.connect(N.maitre); N.bruits.connect(N.maitre); N.alertes.connect(N.maitre);
    // Limiteur : le compresseur du navigateur ajoute de lui-même un gain, annulé ensuite ; la courbe est droite jusqu'à 0,7 puis s'arrondit et ne dépasse jamais 0,86 (-1,3 dBFS).
    const L = N.limite = ctx.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 3; L.ratio.value = 14; L.attack.value = .002; L.release.value = .12; N.rendu = gain(.6); N.toit = ctx.createWaveShaper(); const K = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024, a = Math.abs(x); K[i] = Math.sign(x) * (a < .7 ? a : .7 + .16 * Math.tanh((a - .7) / .16)); } N.toit.curve = K;
    N.maitre.connect(L); L.connect(N.rendu); N.rendu.connect(N.toit); const vers = o.sortie || ctx.destination;
    const pool = (n, bus) => Array.from({ length: n }, () => { const g = gain(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) { g.connect(p); p.connect(bus); } else g.connect(bus); return { g, p, fin: 0, src: null }; });
    const VOIX = { joueur: pool(9, N.bruits), alertes: pool(4, N.alertes), couches: pool(6, N.couches), foule: pool(2, N.foule) }, vives = new Set();
    const viser = (p, v, t, tau) => { if (Math.abs((val.get(p) === undefined ? -9e9 : val.get(p)) - v) < Math.abs(v) * .01 + 1e-5) return; val.set(p, v); p.setTargetAtTime(v, t, tau); };
    const tampon = (y, sr) => { const q = ctx.createBuffer(1, y.length, sr || SR); q.getChannelData(0).set(y); return q; };
    const faire = (cle, f) => cache[cle] || (cache[cle] = f());
    const liberer = src => { vives.delete(src); try { src.disconnect(); } catch (e) {} };
    function source(buf, t, vit, boucle, sortie, pos) { const q = ctx.createBufferSource(); q.buffer = buf; q.loop = Boolean(boucle); q.playbackRate.value = vit; q.connect(sortie); q.onended = () => liberer(q); q.start(t, pos || 0); vives.add(q); return q; }
    function voix(bus, buf, t, v, vit, cote) { // la voix qui finit la première est reprise : jamais plus de voix que prévu
      const P = VOIX[bus]; let z = P[0]; for (const q of P) if (q.fin < z.fin) z = q; if (z.fin > t && z.src) { try { z.src.stop(t); } catch (e) {} } z.fin = t + buf.duration / vit; z.g.gain.setValueAtTime(v, t); if (z.p) z.p.pan.setValueAtTime(borne(cote || 0, -1, 1) * .6, t); z.src = source(buf, t, vit, false, z.g); return z;
    }

    let J = null; // la partie en cours
    const commun = k => faire("*" + k, () => tampon(regler(composer(COMMUNS[k][0], 3), .16 * dB(COMMUNS[k][1])))), note = d => { d += J.a.marches || 0; return faire("p" + J.a.timbre + d, () => tampon(regler(composer(point(d, J.a.timbre), d + 9), .12))); };
    const son = (g, A, k, i, fievre) => faire("s:" + g + ":" + k + i + (fievre ? "f" : ""), () => { const d = A.sons[k], V = reels[g] && reels[g].sons[k], y = V ? meler(V[i % V.length], composer(d.r, i * 13 + 1), A.reel.synthese) : composer(d.r, i * 13 + 1); if (d.e) serrer(y, d.e); return tampon(regler(fievre ? grain(regler(y, .3)) : y, .17 * dB(d.n))); });
    const pince = (i, m) => faire("c" + m + i, () => tampon(regler(composer(COUCHES[m](NOTES[i]), i), .05))), decor = k => faire("l" + k, () => tampon(regler(lieu(T.LIEUX[k]), .1))), houle = () => faire("*n", () => tampon(regler(nappe(), .1))), murmure = () => faire("*m", () => tampon(regler(boucler(SF * 3, n => foule(n * 1000 / SF, false, 5), SF >> 1), .1), SF)), clameur = k => faire("*o" + k, () => tampon(regler(foule(k > 2 ? 1900 : 750, true, k * 31), .1), SF));
    // Tout ce qu'une borne emploiera, par petites tâches : le calcul se fait pendant les règles, jamais en jeu.
    const taches = (g, n) => { const A = ambiance(g, n), L = []; const avec = f => () => { const v = J; J = { a: A }; try { f(); } finally { J = v; } }; for (const k in COMMUNS) L.push(avec(() => commun(k))); for (let d = 0; d <= 10; d++) L.push(avec(() => note(d))); for (const k in A.sons) for (let i = 0; i < A.sons[k].v; i++) { L.push(() => son(g, A, k, i)); if (Object.values(A.evts).some(e => e.frappe && [].concat(e.s || []).includes(k))) L.push(() => son(g, A, k, i, true)); } for (let i = 0; i < NOTES.length; i++) L.push(() => pince(i, A.couche)); L.push(() => { if (!(reels[g] && reels[g].lieu)) decor(A.lieu); }); if (A.nappe) L.push(houle); if (A.foule) { L.push(murmure); for (let k = 1; k < 4; k++) L.push(() => clameur(k)); } return L; };

    // De vrais enregistrements pour une borne (champ reel de sa table : fichier, découpes en secondes) : le fichier arrive quand il peut, ses extraits se mêlent à la synthèse et
    // remplacent l'ambiance ; tant qu'il n'est pas là, ou s'il manque, la synthèse seule joue. Le blanc que certains navigateurs laissent en tête du MP3 est sauté à l'attaque de chaque extrait.
    function reel(g, q) {
      const D = T.A[g].reel, y = q.getChannelData(0), sr = q.sampleRate; const extrait = ([t, d], colle) => { let i0 = Math.round(t * sr); if (colle) { let p = 0; const m = Math.min(y.length, i0 + d * sr | 0); for (let i = i0; i < m; i++) p = Math.max(p, Math.abs(y[i])); const lim = i0 + .08 * sr; while (i0 < lim && Math.abs(y[i0]) < .05 * p) i0++; }
        const n = Math.floor(d * SR), z = new Float32Array(n), r = sr / SR; for (let i = 0; i < n; i++) { const p = i0 + i * r, k = p | 0; z[i] = (y[k] || 0) + (p - k) * ((y[k + 1] || 0) - (y[k] || 0)); } for (let i = 1; i <= 128 && i < n; i++) z[n - i] *= i / 128; return z; };
      const R = reels[g] = { sons: {}, lieu: null }; for (const k in D.sons) { R.sons[k] = D.sons[k].map(c => extrait(c, true)); for (const c in cache) if (c.startsWith("s:" + g + ":" + k) && /^\d/.test(c.slice(("s:" + g + ":" + k).length))) delete cache[c]; }
      if (D.lieu) { const z = extrait([D.lieu[0] + .06, D.lieu[1] - .1]), m = SR * .8 | 0; R.lieu = tampon(regler(boucler(z.length - m, () => z, m), .1 * dB(D.lieu[2] || 0))); if (J && J.g === g) ambiant(g, horloge()); delete cache["l" + T.A[g].lieu]; }
    }
    function ambiant(g, t) { const f = gain(1); f.connect(N.lieu); J.fonds.push(f); if (J.souffle) try { J.souffle.stop(t); } catch (e) {} J.souffle = source(reels[g].lieu, t, 1, true, f, Math.random() * 5); }

    // Une borne chasse les sons des précédentes : ne restent que les sons communs, la foule et la montée.
    const oublier = (g, n) => { const A = ambiance(g, n), garde = new RegExp("^(\\*|s:" + g + ":|p" + A.timbre + "-?\\d|c" + A.couche + "\\d|l" + A.lieu + "$)"); for (const k in cache) if (!garde.test(k)) delete cache[k]; for (const k in reels) if (k !== g) delete reels[k]; };
    // Baisse de la musique, de la foule et du lieu sous un bruitage : descente en 6 ms, tenue, remontée douce. La plus profonde l'emporte.
    function creuser(d, tenue, t) { const q = J.creux, fin = Math.max(t + tenue, q.fin > t ? q.fin : 0), v = Math.max(d, q.fin > t ? q.d : 0), p = N.creux.gain; q.fin = fin; q.d = v; p.cancelScheduledValues(t); p.setTargetAtTime(dB(-v), t, .006); p.setTargetAtTime(1, fin, .09); }
    function appliquer(t) {
      const p = (J.a.calme ? SAGES : PALIERS)[J.palier], f = J.a.foule, e = J.etat, rapide = J.net > t ? .06 : .35, eau = e.eau || 0; // eau : la tête sous l'eau, tout s'assourdit autour du joueur
      viser(N.filtre.frequency, borne(p[0] * demi(12 * (e.puissance - .5)) * (1 - .5 * e.fatigue) * (1 - .85 * eau), eau ? 320 : 700, 15000), t, e.eau === undefined ? rapide : .1); viser(N.piste.gain, VOL * dB(p[1]), t, rapide); viser(N.lg.gain, p[2] / 2, t, .3); viser(N.ld.gain, -p[2] / 2, t, .3);
      viser(N.foule.gain, f ? .34 * f * p[3] * (1 + .35 * e.ecart) * (1 - .75 * eau) : 0, t, rapide); const w = e.vent || 0, r = e.ramasse; viser(N.lieu.gain, .22 * (J.a.vent ? .3 + 2.2 * (r === undefined ? Math.pow(w, 1.4) : Math.pow(w, 1.1) * (.55 + 1.15 * r)) : (.7 + .6 * e.puissance) * (1 - .6 * eau)), t, r === undefined ? .4 : .22); if (J.a.vent && J.souffle) viser(J.souffle.playbackRate, .7 + (r === undefined ? .7 : .45 + .5 * r) * w, t, r === undefined ? .4 : .22); // le vent de la course : plus fort et plus aigu avec la vitesse
    }
    function monter(p, t) { const avant = J.palier; if (p === avant) return; J.palier = p; if (p > avant && p > 1 && !J.a.calme && !J.a.nappe && t - J.dit > 5) { J.dit = t; voix("joueur", commun("signal" + p), t, .8, J.vit); } if (p === 3 && avant < 3) clamer(3, t); appliquer(t); }
    function clamer(k, t) { if (!J.a.foule || t < J.clame) return; J.clame = t + (k > 1 ? 2.4 : 1.2); voix("foule", clameur(k), t, .95 * (k > 1 ? 1.25 : 1), .97 + .06 * Math.random(), .5 * (Math.random() - .5)); }
    const combo = (n, t) => { const S = J.a.seuils, p = n >= S[2] ? 3 : n >= S[1] ? 2 : n >= S[0] ? 1 : 0; J.combo = n; if (p < J.palier && n > 0) return; if (p < J.palier) J.net = t + .5; J.vu = t; monter(p, t); };
    const degre = n => { const q = Math.round((n - 1) * 10 / Math.max(4, J.a.seuils[2])); return q <= 10 ? Math.max(0, q) : [7, 10, 8, 9][q % 4]; };

    // Un évènement du jeu. Rend vrai s'il est connu : les sons d'avant se taisent alors pour cet instant.
    function evt(nom, d, t) {
      const A = J.a; let e = A.evts[nom]; if (!e) return false; d = d || {}; const force = borne(d.force === undefined ? .6 : Number(d.force) || 0, 0, 1); if (e.fort && force > .8) e = A.evts[e.fort]; else if (e.doux && force < .35) e = A.evts[e.doux];
      if (e.x === "faute" || e.x === "danger") J.alerte = t; if (e.x === "faute") { J.combo = 0; J.net = t + .5; monter(0, t); } else if (d.combo !== undefined) combo(Number(d.combo) || 0, t);
      if (t - (J.der[nom] || -9) < .045) return true; J.der[nom] = t; const cote = Number(d.cote) || 0; let q = t;
      if (e.x === "parade") { creuser(16, .05, t); q = t + .045; } // un blanc avant l'impact ; le jeu, lui, n'attend pas
      for (const k of [].concat(e.s || [])) { const S = A.sons[k], i = Math.floor(Math.random() * S.v), fievre = e.frappe && J.palier === 3; voix(e.propre && e.x === "faute" ? "alertes" : "joueur", son(J.g, A, k, i, fievre), q, dB((e.n || 0) + 6 * (force - .6)), J.vit * (A.ton || 1) * (e.monte ? demi(GAMME[borne((d.rang || 1) - 1, 0, 10)]) : e.haut ? demi(GAMME[Math.min(5, degre(Math.max(1, J.combo)) >> 1)]) : 1) * (1 + S.d * (2 * Math.random() - 1)) * (1 - .05 * (force - .6)), cote); }
      const rang = d.rang === undefined ? d.combo : d.rang; if (e.gamme && rang > 0) voix("joueur", note(rang < 12 ? Math.round(rang) - 1 : [7, 10, 8, 9][Math.round(rang) % 4]), q + .03, .8 * dB(Math.min(0, e.gamme)), J.vit, cote * .5);
      if (e.p) voix("joueur", note(degre(Math.max(1, J.combo))), q + (e.s ? .03 : 0), dB(e.p === 1 ? 0 : e.p) * (e.n ? dB(e.n) : 1), J.vit, cote * .5);
      if (e.x && !e.propre) { const k = e.x === "signal" ? "signal2" : e.x; voix(e.x === "faute" || e.x === "danger" ? "alertes" : "joueur", commun(k), q, dB(e.x === "danger" ? e.n || 0 : 0), e.x === "parade" ? 1 + .06 * (Math.random() - .5) : J.vit, e.x === "danger" ? cote : 0); }
      if (e.x === "faute") creuser(8, .25, q); else if (e.x === "danger") creuser(7, .16, q); else if ((e.s || e.p) && (e.n || 0) > -4) creuser(Math.min(5, PALIERS[J.palier][4] + (e.creux || 0)), .07, q);
      if (e.foule && e.x !== "faute" && (e.foule > 1 || J.palier > 0)) clamer(e.foule === 2 ? 2 : 1, q);
      return true;
    }
    const demande = [];
    // Ce que le jeu a demandé pendant cet instant, trié une fois l'image finie : evt, sinon notes et séries, sinon vibrations.
    function vider() {
      if (!J) return void (demande.length = 0); const t = horloge(), D = demande.splice(0), A = J.a; let pris = 0, E = D.filter(x => x[0] === "evt" && A.evts[x[1]]);
      if (E.length > 3) { const f = x => !Object.keys(A.evts[x[1]]).length ? -1 : A.evts[x[1]].fond ? 0 : (/faute|danger/.test(A.evts[x[1]].x) ? 2 : A.evts[x[1]].x === "signal" ? 1.6 : ((x[2] && x[2].force) || 0) + (A.evts[x[1]].p ? .5 : 0)); E = E.sort((a, b) => f(b) - f(a)).slice(0, 3); } // trop d'évènements d'un coup : les alertes, les signaux, les points, puis les plus forts
      for (const x of E) if (evt(x[1], x[2], t) && !A.evts[x[1]].fond) pris = 1;
      for (const x of D) { if (x[0] === "coeur") { if (A.coeur === "danger") { voix("alertes", commun("coup"), t, .8, 1); creuser(3, .1, t); } else if (!A.coeur) J.coeur = t; } else if (x[0] === "etoile") { voix("joueur", note([2, 5, 10, 12][x[1] - 1] || 0), t + .12, .9, J.vit); } }
      // Règle d'or : une faute signalée par le jeu s'entend toujours, même si un autre évènement tombe au même instant.
      if (pris) { if (J.alerte !== t && D.some(x => x[0] === "vib" && x[1] === "rate") && (A.evts.rate || {}).x === "faute") evt("rate", null, t); return; }
      // Repli commun : la vibration la plus forte de l'instant, avec la matière de la borne (évènements tic, ok, coup, bravo, boum, rate, fin de sa table).
      let vb = ""; for (const x of D) if (x[0] === "vib" && RANG.indexOf(x[1]) > RANG.indexOf(vb)) vb = x[1]; const se = D.find(x => x[0] === "serie"), ev = vb && A.evts[vb];
      if (ev) { if (se) combo(se[1] + 1, t); else if (J.suivi === undefined && (vb === "ok" || vb === "bravo")) combo(J.combo + 1, t); evt(vb, null, t); if (se && !ev.p && ev.x !== "faute") voix("joueur", note(degre(se[1] + 1)), t + .03, .9, J.vit); return; }
      const M = D.filter(x => x[0] === "note" || x[0] === "serie"); if (M.length) { for (const x of M.slice(0, 6)) if (x[0] === "note") libre(t, ...x.slice(1)); else { combo(x[1] + 1, t); voix("joueur", note(degre(x[1] + 1)), t, 1, J.vit); creuser(PALIERS[J.palier][4], .07, t); } }
    }
    let libres = 0; // note libre demandée par un jeu (chaussure qui crisse, grondement de l'eau) : six à la fois au plus
    function libre(t, f, delai, d, v, type) { if (libres >= 6) return; libres++; const w = ctx.createOscillator(), g = ctx.createGain(), a = t + (delai || 0); w.type = type || "triangle"; w.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime((v || .14) * .8, a + .008); g.gain.exponentialRampToValueAtTime(.0008, a + d); w.connect(g); g.connect(N.bruits); w.onended = () => { libres--; vives.delete(w); w.disconnect(); g.disconnect(); }; w.start(a); w.stop(a + d + .02); vives.add(w); }

    /* La grille : couches et tic-tac, programmés un quart de seconde d'avance. */
    function semer(k, t, dt) {
      const p = J.palier, m = J.a.couche, e = J.etat, r = J.chrono, V = (q, a, v, cote) => voix("couches", q, a, v, J.vit, cote);
      if ((J.buf || J.muet) && J.a.calme) { if (p >= 2 && k % 8 === 0) V(pince(0, m), t, .6, -.3); if (p === 3 && k % 8 === 4) V(pince(1, m), t, .5, .3); }
      else if (J.buf || J.muet) { if (p >= 1) { V(commun("ouvert"), t + dt / 2, p === 1 ? .6 : .75, .25); if (p >= 2 && k % 2) V(commun("ferme"), t, .8, -.25); }
      if (p >= 2) { const M = k % 4; if (M === 0) V(pince(0, m), t, 1, -.4); if (M === 1) V(pince(1, m), t + dt / 2, .9, .4); if (M === 3) V(pince(2, m), t, .85, 0); }
      if (p === 3 && Math.random() < .7) V(pince(2 + Math.floor(Math.random() * 5), m), t + dt / 2, .55, Math.random() < .5 ? -.8 : .8); // tirées au sort : une couleur, jamais un air
      }
      if (e.fatigue > .65 && k % 2 === 0) voix("joueur", commun("souffle"), t, .5 + e.fatigue / 2, k % 4 ? .85 : 1.05);
      const presse = r <= 5 || t - J.coeur < 1.25; if (r <= 10 && r > 0 || presse) { const q = presse ? 1 : 2; if (k % q === 0) { voix("alertes", commun(k / q % 2 ? "tac" : "tic"), t, presse ? 1 : .75, J.vit); if (presse) creuser(3, .05, t); } }
    }
    function tic() {
      if (!J) return; const t = horloge(), e = J.etat; if (J.palier && t - J.vu > J.a.tient) { J.vu = t - J.a.tient + (J.a.chute || 4); monter(J.palier - 1, t); } // décroissance, un palier à la fois
      J.chrono = e.chrono === undefined ? 99 : e.chrono; appliquer(t);
      const but = 1 + .04 * borne((12 - J.chrono) / 12, 0, 1); // le tempo ne monte que de 4 % au plus, couches et notes comprises
      for (let i = 0; i < 40; i++) {
        const q = battement(J.k) + J.tour * DUREE, a = J.ref + (q - J.pos) / J.vit; if (a > t + .26) break; const s = battement((J.k + 1) % NB) + (J.k + 1 === NB ? DUREE : 0) + J.tour * DUREE;
        if (Math.abs(but - J.vit) > .004) { const v = J.vit + borne(but - J.vit, -.01, .005); J.ref = a; J.pos = q; J.vit = v; if (J.piste) J.piste.playbackRate.setValueAtTime(v, Math.max(a, t)); }
        if (a > t - .02) semer(J.k, Math.max(a, t), (s - q) / J.vit); if (++J.k === NB) { J.k = 0; J.tour++; }
      }
    }
    function debut(g, buf, de, n) {
      if (J) fin(0); const A = ambiance(g, n), t = horloge() + .02; J = { g, a: A, palier: 0, combo: 0, vu: t, dit: -9, net: 0, clame: 0, coeur: -9, der: {}, creux: { d: 0, fin: 0 }, vit: 1, chrono: 99, etat: { puissance: .5, fatigue: 0, ecart: 0 }, buf: null, k: 0, tour: 0, ref: t, pos: 0, fonds: [], muet: Boolean(o.sansMusique) };
      try { N.toit.connect(vers); } catch (e) {} N.maitre.gain.cancelScheduledValues(t); N.maitre.gain.setValueAtTime(1, t); N.creux.gain.cancelScheduledValues(t); N.creux.gain.setValueAtTime(1, t); val.clear(); N.relief.frequency.setValueAtTime(A.relief[0], t); N.relief.gain.setValueAtTime(A.relief[1], t); N.piste.gain.setValueAtTime(0, t); N.filtre.frequency.setValueAtTime(900, t);
      const f1 = gain(1); f1.connect(N.lieu); J.fonds.push(f1); if (reels[g] && reels[g].lieu) ambiant(g, t); else J.souffle = source(decor(A.lieu), t, A.vent ? .7 : 1, true, f1); if (A.nappe) { const f = gain(0); f.connect(N.fond); J.fonds.push(f); J.nappe = { g: f.gain, r: source(houle(), t, .8, true, f).playbackRate, v: 0 }; } if (A.foule) { const M = murmure(); for (const [cote, pos, v] of [[-.7, 0, 1], [.7, 1.7, .93]]) { const f = gain(.6), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; J.fonds.push(f); f.connect(p || N.foule); if (p) { p.pan.value = cote; p.connect(N.foule); J.fonds.push(p); } source(M, t, v, true, f, pos); } }
      appliquer(t); if (buf) piste(buf, de); tic();
    }
    // La musique part sur un battement choisi pour la borne. Un navigateur qui ne retire pas le blanc de tête du MP3 rend un tampon un peu plus long : on le saute.
    function piste(buf, de) { if (!J || J.buf) return; const t = Math.max(horloge() + .02, J.ref), k = de === undefined ? J.a.depart : null, tete = buf.duration > DUREE + .012 ? .02506 : 0, p = k === null ? de : battement(k) - .02, q = J.piste = source(buf, t, J.vit, true, N.piste, tete + p); q.loopStart = tete; q.loopEnd = tete + DUREE; J.buf = buf; J.ref = t; J.pos = p; J.tour = 0; J.k = 0; while (battement(J.k) < p - .001 && J.k < NB - 1) J.k++; }
    const ou = () => (J && J.buf ? (((horloge() - J.ref) * J.vit + J.pos) % DUREE + DUREE) % DUREE : undefined);
    function fin(d) { if (!J) return; const t = horloge(), q = d === undefined ? .18 : d, F = J.fonds; J = null; demande.length = 0; N.maitre.gain.cancelScheduledValues(t); N.maitre.gain.setTargetAtTime(0, t, Math.max(.004, q / 4)); for (const x of vives) { try { x.stop(t + q); } catch (e) {} } const clore = () => { F.forEach(f => f.disconnect()); if (!J) try { N.toit.disconnect(); } catch (e) {} }; if (!o.horloge) setTimeout(clore, q * 1000 + 60); }
    // Montée calée sur la durée du rideau, coupée net au départ.
    function montee(ms) { const t = horloge(); try { N.toit.connect(vers); } catch (e) {} N.maitre.gain.cancelScheduledValues(t); N.maitre.gain.setValueAtTime(1, t); const y = faire("*r" + ms, () => { const z = composer([b(300, 4200, 1.4, ms * 3, .7, { a: ms }), s(147, 587, ms * 3, .5, { f: "t", a: ms })], 4).slice(0, SR * ms / 1000); for (let i = 1; i <= 128; i++) z[z.length - i] *= (i - 1) / 128; /* coupée net, mais sans clic : 4 ms */ return tampon(regler(z, .13)); }); voix("joueur", y, t + .01, 1, 1); }
    const reglages = (m, br) => { const t = horloge(); N.musique.gain.setTargetAtTime(m ? 1 : 0, t, .03); for (const g of [N.bruits, N.alertes, N.fond]) g.gain.setTargetAtTime(br ? 1 : 0, t, .03); };
    return { N, taches, oublier, reel, aReel: g => Boolean(reels[g]), debut, piste, fin, montee, tic, vider, ou, reglages, demande, etat: d => { if (J) for (const k in d) { const v = Number(d[k]); if (k === "combo") { if (!v && J.combo) { J.net = horloge() + .5; J.combo = 0; monter(0, horloge()); } else if (v) combo(v, horloge()); } else if (k === "serie") { if (v !== J.suivi && v === v) { J.suivi = v; if (v) combo(v, horloge()); else if (J.combo) { J.net = horloge() + .5; J.combo = 0; monter(0, horloge()); } } } else if (k === "nappe") { const q = J.nappe, r = Math.round(borne(v || 0, 0, 3)); if (q && r !== q.v) { const t = horloge(), haut = r > q.v; q.v = r; q.g.setTargetAtTime([0, .34, .48, .65][r], t, haut ? .18 : .55); q.r.setTargetAtTime([.8, 1, 1.335, 1.498][r], t, haut ? .16 : .5); } } else if (k === "vitesse") { if (v > 0) { J.vmax = Math.max(v, (J.vmax || 0) * .9996); J.etat.puissance = .1 + .75 * v / J.vmax; } if (J.a.vent) J.etat.vent = borne(v / J.a.vent, 0, 1); } else if (d[k] !== undefined && v === v) J.etat[k] = k === "chrono" ? v : borne(v, k === "ecart" ? -1 : 0, 1); } }, vu: () => (J ? { jeu: J.g, palier: J.palier, combo: J.combo, vitesse: J.vit, musique: Boolean(J.buf) } : null), compte: () => ({ sources: vives.size, libres, tampons: Object.keys(cache).length, octets: Object.values(cache).reduce((a, q) => a + q.length * 4, 0) }) };
  }

  /* --- La salle : un seul moteur, créé au premier besoin, jamais sans contexte éveillé par un geste --- */
  let contexte = () => null, M = null, de = null, partie = null, pret = null, morceau = null, minuterie = 0, attend = false, reprise, dernierEtat = {}; const R = { musique: true, bruits: true };
  const actif = g => Boolean(T && T.A[g] && !T.A[g].attente), eveil = () => { const x = contexte(); return x && x.state === "running" ? x : null; };
  function moteur() { const x = eveil(); if (!x) return null; if (de !== x) { M = creer(x); de = x; morceau = null; M.reglages(R.musique, R.bruits); } return M; }
  function charger() { if (!R.musique || morceau || !de) return; const x = de, moi = morceau = { buf: null }; fetch(SRC).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, ko) => x.decodeAudioData(a, ok, ko))).then(q => { moi.buf = q; }).catch(() => { if (morceau === moi) morceau = null; }); }
  // Les enregistrements d'une borne, une fois par contexte sonore : jamais plus d'un essai à la fois, silence en cas d'échec.
  const enRoute = new Set(); function chargerReel(g, m) { const D = T.A[g] && T.A[g].reel, x = de; if (!D || !R.bruits || m.aReel(g) || enRoute.has(g)) return; enRoute.add(g); fetch(new URL(D.src, ICI).href).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, ko) => x.decodeAudioData(a, ok, ko))).then(q => { enRoute.delete(g); if (M === m && (pret === g || partie && partie.g === g)) m.reel(g, q); }).catch(() => { setTimeout(() => enRoute.delete(g), 20000); }); }
  function preparer(g, n) { pret = actif(g) ? g : null; const m = pret && moteur(); if (!m) return; charger(); m.oublier(g, n); chargerReel(g, m); const L = m.taches(g, n), suite = () => { if (pret !== g) return; const t = performance.now(); while (L.length && performance.now() - t < 7) L.shift()(); if (L.length) setTimeout(suite, 9); }; suite(); }
  // Un seul endroit décide si le son tourne : partie en cours, son voulu, contexte éveillé, onglet visible.
  function accorder() {
    if (!partie) return; const oui = !document.hidden && (R.musique || R.bruits), m = oui && moteur();
    if (partie.son && (!oui || !contexte() || m && partie.son !== m)) { reprise = partie.son.ou(); partie.son.fin(oui ? 0 : .1); partie.son = null; }
    if (!m) return; // contexte endormi (appel, écran verrouillé) : ses horloges sont figées, tout reprendra où il en était
    if (!partie.son) { partie.son = m; chargerReel(partie.g, m); m.debut(partie.g, null, undefined, partie.n); m.etat(dernierEtat); }
    if (R.musique) { charger(); if (morceau && morceau.buf && !partie.lance) { partie.lance = true; m.piste(morceau.buf); } else if (morceau && morceau.buf && !m.vu().musique) m.piste(morceau.buf, reprise); } m.tic();
  }
    const api = {
    creer, actif, RECETTES: COMMUNS, PALIERS, GAMME, DUREE, battement, src: SRC,
    brancher: f => { contexte = f; }, preparer,
    montee: ms => { const m = pret && R.bruits && moteur(); if (!m || document.hidden) return false; m.montee(ms); return true; },
    debut: (g, n) => { api.fin(); if (!actif(g)) return; pret = g; partie = { g, n, son: null, lance: false }; reprise = undefined; dernierEtat = {}; minuterie = setInterval(accorder, 80); accorder(); },
    fin: () => { if (!partie) return; clearInterval(minuterie); const p = partie; partie = null; if (p.son) p.son.fin(); },
    relacher: () => { api.fin(); morceau = null; pret = null; }, // le joueur quitte la salle : la musique décodée (23 Mo) est rendue
    demander: (...x) => { if (!partie || !partie.son) return Boolean(partie); if (!eveil()) return true; partie.son.demande.push(x); if (!attend) { attend = true; const m = partie.son; Promise.resolve().then(() => { attend = false; m.vider(); }); } return true; },
    evt: (nom, d) => { try { api.demander("evt", nom, d); } catch (e) {} }, etat: d => { if (!partie) return; Object.assign(dernierEtat, d); if (partie.son) partie.son.etat(d); },
    vib: n => { if (partie) api.demander("vib", RANG.includes(n) ? n : "tic"); }, note: (...a) => api.demander("note", ...a), serie: k => api.demander("serie", k | 0), coeur: () => api.demander("coeur"), etoile: r => api.demander("etoile", r),
    reglages: d => { if (d) { Object.assign(R, d); if (M) M.reglages(R.musique, R.bruits); accorder(); } return Object.assign({}, R); },
    temoin: () => ({ partie: partie && partie.g, joue: Boolean(partie && partie.son), vu: M && M.vu(), compte: M && M.compte() }),
  };
  document.addEventListener("visibilitychange", accorder);
  return api;
})();
