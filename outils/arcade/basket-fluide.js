// Fluidité du basket d'arcade : processeur bridé quatre fois, densité 3 (iPhone), en jouant ; six secondes pour que la finesse se règle, puis cinq de mesure.
// Usage : node outils/arcade/basket-fluide.js <dossier des captures> [niveaux 1,6,12] [densité 3] [bride 4]   Machine sans carte graphique : un vrai téléphone fait mieux.
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = require('os').tmpdir(), NIV = '1,6,12', DENS = '3', BRIDE = '4'] = process.argv, { chromium } = require('playwright');
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp' }, srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +DENS, hasTouch: true, isMobile: true }), p = await c.newPage(); let ko = 0; p.on('pageerror', e => { ko++; console.log('KO', e.message); });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=basket&muet=1'); await p.waitForFunction(() => window.pret); await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +BRIDE });
  for (const n of NIV.split(',').map(Number)) {
    const [ips, l, dep, allege] = await p.evaluate(async k => {
      if (window.arr) arr(); window.arr = PharmacoArcadeNiveaux.basket.jouer(document.querySelector('#ja-zone'), { niveau: k, memoire: {}, onScore() {}, onFin() {} }); arr.tenir(); const S = arr.partie, J = PharmacoArcadeNiveaux.basket._coeur, cv = document.querySelector('.pj-cv'), dep = cv.width;
      const jouer = async T => { let n = 0; const t = performance.now(); while (performance.now() - t < T) { await new Promise(requestAnimationFrame); n++; if (!S.g && J.peutTirer(S)) J.presser(S, 1); if (S.g && S.g.lache === null && S.g.t > S.tA) J.lever(S); } return n / T * 1000; }; await jouer(6000); return [await jouer(5000), cv.width, dep, arr.allege];
    }, n - 1);
    if (ips < 25) ko++; console.log(ips < 25 ? 'KO' : 'ok', `niveau ${n} : ${ips.toFixed(0)} images par seconde, toile de ${dep} à ${l} points de large${allege ? ', décor allégé' : ''}`); await p.screenshot({ path: path.join(OUT, `basket-fluide-${n}.png`) });
  }
  await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})();
