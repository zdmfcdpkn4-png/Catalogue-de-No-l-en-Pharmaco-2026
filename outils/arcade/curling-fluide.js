// Fluidité des joueurs du curling, mesurée : à chaque image (1/60 s, horloge pilotée), la place de chaque articulation par rapport au bassin, et la longueur des os.
// node outils/arcade/curling-fluide.js [niveau, 1]   Attendu : aucun os ne s'étire ; aucune main, aucun pied, aucune tête ne saute de plus de 13 cm d'une image à l'autre par rapport au bassin, ni le bassin de plus de 6 cm hors de la course de la pierre. L'adversaire joue deux fois plus vite : 17 et 8 cm.
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '../..'), NV = +(process.argv[2] || 1), { chromium } = require('playwright');
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
  await p.addInitScript(() => { let T = 0; const Q = []; performance.now = () => T; window.requestAnimationFrame = f => { Q.push(f); return Q.length; }; window.cancelAnimationFrame = () => {}; window.pas = () => { T += 1000 / 60; const L = Q.splice(0); L.forEach(f => f(T)); }; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=curling&muet=1'); await p.waitForFunction(() => window.pret, null, { polling: 50 });
  const D = await p.evaluate(NV => {
    const A = PharmacoArcadeNiveaux.curling, C = A._coeur; A.jouer(document.querySelector('#ja-zone'), { niveau: NV - 1, memoire: { appris: 1 }, onScore() {}, onFin() {} }); const S = A.jouer._s, V = A.jouer._v, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), M = {}, O = {}; let av = {}, ph = '', n = 0, vues = 0;
    const voir = (k, v, q) => { const m = M[k] = M[k] || { v: 0 }; if (v > m.v) { m.v = v; m.q = q; } };
    for (let i = 0; i < 1500 && S.lance < 5 && S.phase !== 'fin'; i++) {
      if (S.phase === 'vise') C.tirer(S, .05, S.x0); else if (S.phase === 'tire') { C.tirer(S, Math.min(C.uPour(S, 14.6), S.tenu * .5), S.x0 * Math.max(0, 1 - S.tenu)); if (S.tenu > 1.2) C.lacher(S); } else if (S.phase === 'glisse' && S.tb >= (S.kd + 2) * S.p.bat) { n++; if (n % 7) C.frotter(S, S.lance % 2 ? n % 2 ? 1 : -1 : 1); else S.kd++; }
      pas(); const J = V.os(); vues++; for (const k in J) { const j = J[k], a = av[k], q = S.phase + ' ' + S.t.toFixed(2);
        for (const s of [0, 1]) for (const [nom, x, y] of [['cuisse', j.hi[s], j.ge[s]], ['tibia', j.ge[s], j.pi[s]], ['bras', j.S[s], j.mu[s]], ['avant-bras', j.mu[s], j.ma[s]]]) { const l = d(x, y), o = O[nom] = O[nom] || [9, 0]; o[0] = Math.min(o[0], l); o[1] = Math.max(o[1], l); }
        if (a && d(a.B, j.B) < 1) { const db = [j.B[0] - a.B[0], j.B[1] - a.B[1], j.B[2] - a.B[2]], rel = (x, y) => Math.hypot(x[0] - y[0] - db[0], x[1] - y[1] - db[1], x[2] - y[2] - db[2]); voir(k + ' bassin', Math.hypot(db[0], db[2]), q); voir(k + ' tête', rel(j.te, a.te), q); for (const s of [0, 1]) { voir(k + ' main', rel(j.ma[s], a.ma[s]), q); voir(k + ' pied', rel(j.pi[s], a.pi[s]), q); voir(k + ' genou', rel(j.ge[s], a.ge[s]), q); voir(k + ' coude', rel(j.mu[s], a.mu[s]), q); } }
      } av = J; }
    return { M, O, vues };
  }, NV);
  let ko = 0; for (const k in D.O) { const [a, z] = D.O[k]; if (z - a > .001) { ko++; console.log('KO', k, 'de', a.toFixed(3), 'à', z.toFixed(3)); } }
  for (const k in D.M) { const m = D.M[k], lim = /bassin/.test(k) ? /adv/.test(k) ? .08 : .06 : /adv/.test(k) ? .17 : .13, x = m.v > lim; if (x) ko++; console.log((x ? 'KO ' : 'ok ') + k.padEnd(18), (100 * m.v).toFixed(1) + ' cm au plus par image', '(' + m.q + ')'); }
  console.log('curling fluidité : ' + D.vues + ' images, os ' + Object.entries(D.O).map(([k, v]) => k + ' ' + v[1].toFixed(2)).join(', ') + ', ' + (ko ? ko + ' écarts' : 'aucun saut')); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e.message).slice(0, 400)); process.exit(1); });
