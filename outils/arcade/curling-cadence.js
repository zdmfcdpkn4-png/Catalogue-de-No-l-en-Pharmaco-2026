// Cadence du curling dans Chromium, processeur bridé : images par seconde pendant le tirage, la glisse balayée et le choc. Mesure de cette machine, pas d'un téléphone.
// [AUTRE=ancien.js] node outils/arcade/curling-cadence.js [niveaux, dès 1 : 3,8,12] [bridage, 4] [secondes, 6]   (AUTRE : seconde version, mesurée en alternance)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || '3,8,12').split(',').map(Number), BR = +process.argv[3] || 4, SEC = +process.argv[4] || 6, AUTRE = process.env.AUTRE, { chromium } = require('playwright');
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }; let version = 0;
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(AUTRE && version && /jeux.curling\.js$/.test(f) ? AUTRE : f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const k of NV) for (version of AUTRE ? [1, 0] : [0]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=curling&muet=1'); await p.waitForFunction(() => window.pret); await c.send('Emulation.setCPUThrottlingRate', { rate: BR });
    const L = await p.evaluate(async ([k, SEC]) => {
      const A = PharmacoArcadeNiveaux.curling, C = A._coeur, arr = A.jouer(document.querySelector('#ja-zone'), { niveau: k - 1, fiche: false, memoire: { appris: 1 }, onScore() {}, onFin() {} }), s = A.jouer._s, D = { tirage: [], glisse: [], reste: [] }; let der = 0;
      // pilote : tire vers la maison et balaie en rythme (nouvelle version), ou lance au bon poids (ancienne)
      const pil = setInterval(() => { if (C.tirer) { if (s.phase === 'vise') C.tirer(s, .05, s.x0); else if (s.phase === 'tire') { C.tirer(s, Math.min(C.uPour(s, 15.4), s.tenu * .5), 0); if (s.tenu > 1.2) C.lacher(s); } else if (s.phase === 'glisse' && (C.battement ? s.tb >= (s.kd + 2) * s.p.bat : performance.now() - der > 240)) { der = performance.now(); C.frotter(s, 0); } } else { if (s.phase === 'vise') { C.viser(s, 0); C.tenir(s); } else if (s.phase === 'tient' && s.u > .45) C.lacher(s); else if (s.phase === 'glisse' && performance.now() - der > 240) { der = performance.now(); C.frotter(s); } } }, 16);
      await new Promise(r => setTimeout(r, 1500)); let a = performance.now(); const d = a; await new Promise(r => { const f = () => { const t = performance.now(); (s.phase === 'glisse' && s.q.eq === 0 ? D.glisse : /vise|tire|tient|elan/.test(s.phase) ? D.tirage : D.reste).push(t - a); a = t; t - d < SEC * 1000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
      clearInterval(pil); arr(); const o = {}; for (const q in D) { const T = D[q].sort((x, y) => x - y); o[q] = T.length ? (1000 * T.length / T.reduce((x, y) => x + y, 0)).toFixed(0) + ' (pire ' + T[Math.floor(T.length * .95)].toFixed(0) + ' ms)' : '-'; } return o;
    }, [k, SEC]);
    console.log((version ? 'autre version, ' : '') + 'niveau ' + k + ', bridage x' + BR + ' : ' + Object.entries(L).map(([q, v]) => q + ' ' + v).join(', ')); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
