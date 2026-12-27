// Équité et progression d'une borne d'arcade, mesurées avec les joueurs simulés de son étalon (profils inventés, pas de vrais joueurs).
// Usage : node outils/arcade/equite.js <jeu> [niveaux 1,3,5,8]      étendue due à la seule graine, profils, égalités, plafond
//         node outils/arcade/equite.js <jeu> choisir [nb niveaux]  numéro de tirage à retenir par niveau (ni plus facile ni plus dur que la médiane)
//         node outils/arcade/equite.js <jeu> verifier [nb niveaux] tirage retenu comparé à trente tirages au hasard, avec un autre bruit de joueur
// Options : DE=1 (premier niveau, pour partager le travail : DE=1 … choisir 7, DE=8 … choisir 14), G=30 (graines), K=16 (parties par graine, 32 pour choisir et verifier), C=16 (tirages candidats), VOIR=1 (détail du choix), N=300 (parties par profil), JSON=1 (une ligne à relire).
// L'étalon <jeu>-etalon.js exporte `equite` : { PROFILS: { maladroit, moyen, adroit, expert }, jouer(profil, n, graine, sel, forme) => { score, reussi, t }, tirages? }.
//   sel : graine du bruit du joueur, indépendante de celle du niveau ; forme : 1 pour un joueur constant, rien pour la forme du jour.
const path = require("path"), [, , jeu, mode, nb] = process.argv, env = (k, d) => +(process.env[k] || d);
globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
// La formule de PharmacoSocle.graineNiveau (arcade/socle.js), relue dans le fichier même pour ne jamais diverger.
const source = require("fs").readFileSync(path.join(__dirname, "../../arcade/socle.js"), "utf8"), graineNiveau = Function(source.match(/function graineNiveau[^\n]*/)[0] + "\nreturn graineNiveau;")();
const E = require(path.join(__dirname, jeu + "-etalon.js")).equite, G = env("G", 30); let K = env("K", mode === "choisir" || mode === "verifier" ? 32 : 16), N = env("N", 300);
const PR = E.PROFILS, coef = n => 1 + n / 2, tri = L => L.slice().sort((a, b) => a - b), q = (L, u) => { const T = tri(L), x = u * (T.length - 1), i = Math.floor(x); return T[i] + (T[Math.min(i + 1, T.length - 1)] - T[i]) * (x - i); };
const moy = L => L.reduce((a, b) => a + b, 0) / L.length, vari = L => { const m = moy(L); return L.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, L.length - 1); }, hasard = i => 1 + (Math.imul(i + 1, 48271 * 7919) >>> 0) % 1e9;
const joue = (nom, n, graine, sel, f) => { const r = E.jouer(PR[nom], n, graine, sel, f); return { s: Math.min(3000, r.score / coef(n)), r: r.reussi ? 1 : 0, t: r.t }; };
// Étendue due à la graine : écart type entre les moyennes par graine, le bruit propre du joueur retiré (analyse de variance), puis largeur P10 à P90.
function parGraine(nom, n, graines, k, sel) {
  const M = [], V = [], R = []; let j = 0; for (const g of graines) { const L = [], Q = []; for (let i = 0; i < k; i++) { const x = joue(nom, n, g, sel + j++ * 7919, 1); L.push(x.s); Q.push(x.r); } M.push(moy(L)); V.push(vari(L)); R.push(moy(Q)); }
  const e = Math.sqrt(Math.max(0, vari(M) - moy(V) / k)); return { M, R, etendue: Math.round(2.563 * e), joueur: Math.round(2.563 * Math.sqrt(moy(V))) };
}
const graines = Array.from({ length: G }, (_, i) => hasard(i));
// Borne lente : moins de parties, pour tenir en vingt-cinq secondes environ par niveau (LENT=1 : tout jouer). Le nombre retenu est affiché.
let duree = 0; { const d = Date.now(); let i = 0; while (i < 60 && Date.now() - d < 1500) joue("adroit", i % 8, hasard(i), 7 + i++, 1); duree = (Date.now() - d) / i; }
if (mode === "choisir" || mode === "verifier") {
  if (!process.env.LENT) K = Math.min(K, Math.max(10, Math.round(25000 / (duree * (mode === "choisir" ? 124 : 68)))));
  const NB = +(nb || 12), DE = env("DE", 1) - 1, T = []; let pire = 0;
  for (let n = DE; n < NB; n++) {
    // Écart à la médiane de trente tirages au hasard, en points et en réussite (100 points pour 5 % de réussite), pour le moyen et l'adroit.
    const DEUX = ["moyen", "adroit"], sel = mode === "choisir" ? 1000 + n : 700001 + n, ref = {}; for (const nom of DEUX) { const A = parGraine(nom, n, graines, K, sel); ref[nom] = { m: q(A.M, .5), r: q(A.R, .5) }; }
    const ecart = (k, fois, s0) => { const o = { L: [], S: [] }; for (const nom of DEUX) { const A = parGraine(nom, n, [graineNiveau(jeu, n, k)], fois, s0); o.L.push(Math.round(A.M[0] - ref[nom].m)); o.S.push(Math.round(100 * (A.R[0] - ref[nom].r))); } o.e = o.L.reduce((a, x) => a + Math.abs(x), 0) + 20 * o.S.reduce((a, x) => a + Math.abs(x), 0); o.k = k; return o; };
    if (mode === "choisir") { const C = Array.from({ length: env("C", 16) }, (_, k) => ecart(k, K, sel + 3e5)).sort((a, b) => a.e - b.e).slice(0, 4).map(o => ecart(o.k, K * 4, sel + 6e5)).sort((a, b) => a.e - b.e); T.push(C[0].k); if (process.env.VOIR) console.log(n + 1, JSON.stringify(ref), JSON.stringify(C)); }
    else { const o = ecart((E.tirages || [])[n] || 0, K * 4, sel + 9e5); pire = Math.max(pire, ...o.L.map(Math.abs)); T.push((n + 1) + ": " + o.L.join("/") + " pts, " + o.S.join("/") + " %"); }
  }
  console.log(jeu, mode === "choisir" ? "tirages retenus : [" + T.join(", ") + "] (" + K + " parties par graine)" : "écart du tirage retenu à la médiane (moyen/adroit, points ramenés au niveau 1, réussite) : " + T.join(" | ") + " | pire " + pire + " (" + K + " parties par graine)");
} else {
  if (!process.env.LENT) { const part = Math.min(1, 25000 / (duree * (2 * G * K + 4 * N))); K = Math.min(K, Math.max(8, Math.round(K * part))); N = Math.min(N, Math.max(100, Math.round(N * part))); if (part < 1 && !process.env.JSON) console.log(`borne lente (${duree.toFixed(1)} ms par partie) : ${G} graines, ${K} parties par graine, ${N} par profil`); }
  const NV = (mode || "1,3,5,8").split(",").map(x => x - 1), out = { jeu, niveaux: [] };
  for (const n of NV) {
    const o = { n: n + 1 }; for (const nom of ["moyen", "adroit"]) { const A = parGraine(nom, n, graines, K, 31 + n); o["graine_" + nom] = A.etendue; o["joueur_" + nom] = A.joueur; o["reussite_" + nom] = [q(A.R, .1), q(A.R, .9)].map(x => Math.round(100 * x)); }
    for (const nom of ["maladroit", "moyen", "adroit", "expert"]) {
      const L = [], S = []; for (let i = 0; i < N; i++) { const x = joue(nom, n, E.tirages ? graineNiveau(jeu, n, E.tirages[n] || 0) : hasard(5000 + i), 91 + i * 104729); L.push(x); S.push(Math.round(x.s * coef(n) / 10) * 10); }
      const C = {}; let eg = 0; S.forEach(v => { C[v] = (C[v] || 0) + 1; }); for (const v in C) eg += C[v] * (C[v] - 1); const R = L.filter(x => x.r).map(x => x.s);
      o[nom] = { med: Math.round(q(L.map(x => x.s), .5)), p10: Math.round(q(L.map(x => x.s), .1)), p90: Math.round(q(L.map(x => x.s), .9)), reussi: Math.round(100 * moy(L.map(x => x.r))), eg: +(100 * eg / N / (N - 1)).toFixed(1), plafond: +(100 * L.filter(x => x.s >= 2999).length / N).toFixed(1), platine: +(100 * L.filter(x => x.r && x.s >= 2450).length / N).toFixed(1), t: Math.round(moy(L.map(x => x.t || 0))), rt: R.length > 20 ? 1 : 0 };
    }
    out.niveaux.push(o);
    if (!process.env.JSON) console.log("niveau " + o.n, "| étendue due à la graine (P10 à P90) : moyen", o.graine_moyen, "adroit", o.graine_adroit, "| réussite selon la graine : moyen", o.reussite_moyen.join(" à ") + " %, adroit", o.reussite_adroit.join(" à ") + " % | bruit du joueur :", o.joueur_moyen, o.joueur_adroit, "\n   " + ["maladroit", "moyen", "adroit", "expert"].map(k => `${k.padEnd(9)} médiane ${o[k].med} (${o[k].p10} à ${o[k].p90}), réussite ${o[k].reussi} %, égalités ${o[k].eg} %, plafond ${o[k].plafond} %, platine ${o[k].platine} %, ${o[k].t} s`).join("\n   "));
  }
  if (process.env.JSON) console.log(JSON.stringify(out));
}
