// Proportionnalité des scores (demande du pharmacien, 31 décembre) : le score suit-il la performance sans marche, et deux essais donnent-ils des scores différents ?
// Joueurs simulés des étalons (profils inventés, pas de vrais joueurs), même épreuve à chaque essai, comme dans la salle.
// Usage : node outils/arcade/marches.js <jeu> [niveaux 1,4,8] [essais 120] ; JSON=1 : une ligne à relire.
//   égalités : chance que deux essais finissent au même score ; paquet : part des essais sur le score le plus fréquent ; plafond : part à 3 000 ;
//   marche : plus grand trou entre deux scores voisins de réussites (au-delà du hasard, en points ramenés au niveau 1) ; pas : plus petit écart commun ;
//   suite : accord entre précision du joueur et score (1 : le score suit exactement), entre l'échec et la réussite compris.
const path = require("path"), fs = require("fs"), Module = require("module"), [, , jeu, niv, nb] = process.argv, NV = (niv || "1,4,8").split(",").map(x => x - 1), K = +(nb || 120);
globalThis.PharmacoSocle = Object.assign(globalThis.PharmacoSocle || {}, { W: 360 }); globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
const SP = {   // les étalons sans interface commune : (nom, n, graine, forme) => { score, reussi }
  aviron: "(q,n,g,f)=>{const s=course(PROFILS[q],n,f);return{score:J.score(s),reussi:s.reussi}}", athletisme: "(q,n,g,f)=>{const s=partie(PROFILS[q],n,g,f,{});return{score:J.score(s),reussi:s.reussi}}", biathlon: "(q,n,g,f)=>{const s=course(PROFILS[q],n,1,f);return{score:J.score(s),reussi:s.reussi}}",
  boxe: "(q,n,g,f)=>{const s=manche(n,pilote(PROFILS[q],f),{});return{score:s.score,reussi:s.reussi}}", duel: "(q,n,g,f)=>{const s=manche(n,pilote(PROFILS[q],f),{});return{score:s.score,reussi:s.reussi}}", judo: "(q,n,g,f)=>{const s=manche(n,pilote(PROFILS[q],f),{});return{score:s.score,reussi:s.reussi}}",
  gelule: "(q,n,g,f)=>{const s=partie(PROFILS[q],n,g,f);return{score:J.score(s),reussi:s.reussi}}", gym: "(q,n,g,f)=>{const s=partie(PROFILS[q],n,f);return{score:J.score(s),reussi:s.reussi}}", handball: "(q,n,g,f)=>{const s=partie(PROFILS[q],n,1);return{score:J.score(s),reussi:s.reussi}}",
  hockey: "(q,n,g,f)=>{const r=manche(n,joueur(PROFILS[q],f));return{score:r.v*(1+n/2),reussi:r.ok}}", kayak: "(q,n,g,f)=>{const s=descendre(PROFILS[q],n,g,f,{});return{score:J.score(s),reussi:s.reussi}}", plongeon: "(q,n,g,f)=>{const s=partie(PROFILS[q],n,g,f);return{score:J.score(s),reussi:s.reussi}}",
  rugby: "(q,n,g,f)=>{const s=jouer(PROFILS[q],n,g,f,{});return{score:J.score(s),reussi:s.reussi}}", ski: "(q,n,g,f)=>{const s=descendre(PROFILS[q],n,g,f,{});return{score:J.score(s),reussi:s.reussi}}", surf: "(q,n,g,f)=>{const s=partie(q,n,g,f);return{score:J.score(s),reussi:s.reussi}}",
  tennis: "(q,n,g,f)=>{const s=jouer(n,PROFILS[q],0);return{score:C.score(s),reussi:s.reussi}}",
};
const f0 = path.join(__dirname, jeu + "-etalon.js"), graineNiveau = Function(fs.readFileSync(path.join(__dirname, "../../arcade/socle.js"), "utf8").match(/function graineNiveau[^\n]*/)[0] + "\nreturn graineNiveau;")(); let jouer; const dire = console.log;
if (SP[jeu]) { const m = new Module(f0); m.filename = f0; m.paths = Module._nodeModulePaths(__dirname); process.argv = [process.argv[0], f0, "__rien"]; console.log = () => {}; m._compile(fs.readFileSync(f0, "utf8") + "\n;module.exports = " + SP[jeu] + ";", f0); console.log = dire; jouer = m.exports; }
else { const E = require(f0).equite; let sel = 1; jouer = (q, n, g, f) => E.jouer(E.PROFILS[q], n, graineNiveau(jeu, n, (E.tirages || [])[n] || 0), sel += 7919, f); }
const coef = n => 1 + n / 2, tri = L => L.slice().sort((a, b) => a - b), rangs = L => { const o = L.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), R = []; for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) R[o[k][1]] = (i + j - 1) / 2; i = j; } return R; };
const corr = (A, B) => { const a = rangs(A), b = rangs(B), m = (a.length - 1) / 2; let x = 0, y = 0, z = 0; a.forEach((v, i) => { x += (v - m) * (b[i] - m); y += (v - m) ** 2; z += (b[i] - m) ** 2; }); return x / Math.sqrt(y * z || 1); }, pgcd = (a, b) => b ? pgcd(b, a % b) : a;
const out = [];
for (const n of NV) {
  const o = { n: n + 1 }, tous = [];
  for (const q of ["maladroit", "moyen", "adroit", "expert"]) {
    const L = []; for (let i = 0; i < K; i++) { const f = 0.75 + 0.5 * (i + 0.5) / K, r = jouer(q, n, graineNiveau(jeu, n, 0), f); L.push({ v: Math.min(3000 * coef(n), Math.round(r.score / 10) * 10), r: !!r.reussi, f, q }); } tous.push(...L);
    const C = {}; for (const x of L) C[x.v] = (C[x.v] || 0) + 1; o[q] = { eg: +(100 * Object.values(C).reduce((a, c) => a + c * (c - 1), 0) / K / (K - 1)).toFixed(1), paquet: Math.round(100 * Math.max(...Object.values(C)) / K), diff: Object.keys(C).length, med: Math.round(tri(L.map(x => x.v))[K >> 1] / coef(n)), reussi: Math.round(100 * L.filter(x => x.r).length / K), plafond: Math.round(100 * L.filter(x => x.v >= 3000 * coef(n) - 5).length / K) };
  }
  const R = tri(tous.filter(x => x.r).map(x => x.v / coef(n))), a = Math.floor(R.length * 0.03), b = Math.ceil(R.length * 0.97), S = R.slice(a, b); let marche = 0, ou = 0; for (let i = 1; i < S.length; i++) if (S[i] - S[i - 1] > marche) { marche = S[i] - S[i - 1]; ou = S[i - 1]; } const E = tri(tous.filter(x => !x.r).map(x => x.v / coef(n)));
  o.marche = Math.round(marche); o.ou = Math.round(ou); o.pas = Math.round(R.reduce((g, v) => pgcd(g, Math.round(v * coef(n) / 10)), 0) * 10); o.echec = E.length > 5 ? Math.round(E[Math.floor(E.length * 0.95)]) : null; o.bas = R.length ? Math.round(R[Math.floor(R.length * 0.02)]) : null;
  o.suite = +corr(tous.map(x => -(["maladroit", "moyen", "adroit", "expert"].indexOf(x.q)) * -1 + (1.25 - x.f)), tous.map(x => x.v)).toFixed(2); out.push(o);
  if (!process.env.JSON) dire(jeu.padEnd(13), "niv", String(n + 1).padStart(2), "| égalités %", ["maladroit", "moyen", "adroit", "expert"].map(q => String(o[q].eg).padStart(5)).join(""), "| paquet %", ["maladroit", "moyen", "adroit", "expert"].map(q => String(o[q].paquet).padStart(4)).join(""), "| plafond %", o.adroit.plafond, o.expert.plafond, "| médianes", ["maladroit", "moyen", "adroit", "expert"].map(q => o[q].med).join(" "), "| marche", o.marche, "à", o.ou, "| pas", o.pas, "| échec haut", o.echec, "réussite basse", o.bas, "| suite", o.suite);
}
if (process.env.JSON) dire(JSON.stringify({ jeu, out })); process.exit(0);
