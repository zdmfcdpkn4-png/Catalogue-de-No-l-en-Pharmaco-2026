// Les bosses naturelles du ski alpin (arcade/jeux/ski.js), sans navigateur : place, équité, envol, équilibre, réception.
// Le skieur est mené par le bon conseil du cœur ; seule sa conduite sur la bosse change. Profils inventés, pas de vrais joueurs.
// Usage : node outils/arcade/ski-bosses.js [graines par niveau, 12]
const path = require('path'); globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {}; require(path.join(__dirname, '..', '..', 'arcade', 'jeux', 'ski.js'));
const J = PharmacoArcadeNiveaux.ski._coeur, K = +(process.argv[2] || 12), F = (x, d) => x.toFixed(d === undefined ? 2 : d); let nb = 0, ko = 0; const ok = (c, m) => { nb++; if (!c) { ko++; console.log('KO', m); } };
// mode : bon (il se rééquilibre), rien (doigt immobile en l'air), contre (il pousse du mauvais côté), debout (doigt levé un quart de seconde avant la crête)
function descendre(n, graine, mode) {
  const s = J.creer(n, graine, {}), R = { vols: [], abs: 0, chutes: 0, parf: 0, trav: 0, av: [], ap: [], cap: 0, vmin: 99, tabs: [] }; let k = 0, pose = null, a0 = 0, vA = 0, zA = 0;
  while (!s.fini && k++ < 90000) {
    if (s.inter) { J.suivante(s); pose = null; continue; } const c = J.conseil(s, { ras: .8, leve: .12 }), j = s.j; s.dir = c.dir; s.app = c.app; if (j.nat && mode === 'rien') s.dir = j.d0; if (j.nat && mode === 'contre') s.dir = j.d0 + j.nat.sens;
    const b = s.E.find(q => !q.fait); if (mode === 'debout' && b && (b.z - j.z) / Math.max(5, j.v) < .25 && b.z > j.z) s.app = false;
    const vol = j.nat, gv = s.gv, seuil = J.vole(s), v0 = j.v, tp = s.tPorte; J.unPas(s); if (!vol && j.nat) { a0 = j.a; R.vols.push(0); R.av.push(tp); ok(v0 >= s.seuil - .3 && j.acc > .55, 'niveau ' + (n + 1) + ' : envol sans schuss ni vitesse'); } if (j.nat) R.cap = Math.max(R.cap, Math.abs(j.a - a0)); if (vol && !j.nat) { R.vols[R.vols.length - 1] = s.airT; pose = s.tt; } if (s.gv > gv && pose !== null) { R.ap.push(s.tt - pose); pose = null; }
    for (const [q, v] of s.evt) { if (q === 'absorbe') { R.abs++; ok(j.v >= v0 - .2, 'niveau ' + (n + 1) + ' : bosse absorbée, vitesse perdue'); ok(!seuil, 'niveau ' + (n + 1) + ' : en schuss et vite, mais pas d\'envol'); } if (q === 'reception' && v.nat) v.q > 0 ? R.parf++ : R.trav++; if (q === 'chute' && v === 'equilibre') R.chutes++; } s.evt.length = 0;
  } R.s = s; return R;
}
for (const n of [0, 1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15]) {
  const lieux = new Set(), T = {}; let nE = 0; for (let g = 1; g <= K; g++) { const a = J.creer(n, g * 977, {}), b = J.creer(n, g * 977, {}); nE += a.E.length; a.E.forEach(q => lieux.add(Math.round(q.z))); ok(JSON.stringify(a.E) === JSON.stringify(b.E), 'niveau ' + (n + 1) + ' : même graine, autres bosses'); ok(a.G.every((q, i) => q.xi === b.G[i].xi), 'niveau ' + (n + 1) + ' : le tracé change'); }
  for (const m of ['bon', 'rien', 'contre', 'debout']) { const t = T[m] = { vols: [], abs: 0, chutes: 0, parf: 0, trav: 0, av: [], ap: [], cap: 0 }; for (let g = 1; g <= (m === 'bon' ? K : Math.ceil(K / 2)); g++) { const r = descendre(n, g * 977, m); t.vols.push(...r.vols); t.av.push(...r.av); t.ap.push(...r.ap); for (const k of ['abs', 'chutes', 'parf', 'trav']) t[k] += r[k]; t.cap = Math.max(t.cap, r.cap); } }
  const B = T.bon, mn = L => L.length ? Math.min(...L) : 9, L = B.vols, dernier = n >= 7;
  ok(nE >= K, 'niveau ' + (n + 1) + ' : une bosse au moins'); ok(n || nE <= K, 'niveau 1 : une bosse au plus'); ok(mn(L) >= .35 && Math.max(...L) <= .8, 'niveau ' + (n + 1) + ' : durée du vol ' + F(mn(L)) + ' à ' + F(Math.max(...L))); ok(mn(B.av) >= .5 && mn(B.ap) >= .5, 'niveau ' + (n + 1) + ' : trop près d\'une porte (' + F(mn(B.av)) + ' et ' + F(mn(B.ap)) + ' s)'); ok(B.cap < .05, 'niveau ' + (n + 1) + ' : le cap change en l\'air de ' + F(B.cap * 57.3, 1) + '°');
  ok(!T.bon.chutes, 'niveau ' + (n + 1) + ' : chute malgré le bon geste'); if (!n) ok(!T.rien.chutes && !T.contre.chutes, 'niveau 1 : une chute est possible'); if (n === 1) ok(!T.rien.chutes, 'niveau 2 : ne rien faire fait tomber'); if (dernier) ok(T.rien.chutes >= .7 * T.rien.vols.length, 'niveau ' + (n + 1) + ' : ne rien faire suffit'); ok(!T.debout.vols.length, 'niveau ' + (n + 1) + ' : il décolle debout');
  console.log(String(n + 1).padStart(2), J.plan(n).type.padEnd(9), '|', F(nE / K, 1), 'bosse(s),', lieux.size, 'places | seuil', F(J.creer(n, 1, {}).seuil * 3.6, 0), 'km/h | vol', F(mn(L)), 'à', F(Math.max(...L)), 's | porte avant', F(mn(B.av)), 'après', F(mn(B.ap)), 's | bon geste :', B.parf + '/' + L.length, 'parfaites | sans rien faire :', T.rien.parf, 'parfaites', T.rien.trav, 'de travers', T.rien.chutes, 'chutes | debout :', T.debout.abs, 'absorbées');
}
console.log('ski, bosses naturelles :', nb - ko + '/' + nb, 'contrôles'); process.exit(ko ? 1 : 0);
