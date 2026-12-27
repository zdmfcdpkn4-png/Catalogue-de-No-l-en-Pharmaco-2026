// Planches du nageur du meeting du bain-marie : huit images d'un cycle pour chaque nage (et pour la coulée, la culbute, le virage à deux mains), dans les deux vues.
// Usage : node outils/arcade/natation-planche.js <dossier> [crawl,brasse,dos,papillon,coulee,culbute,mains]   (dix secondes environ)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), L = (process.argv[3] || 'crawl,brasse,dos,papillon,coulee,culbute,mains').split(','), { chromium } = require('playwright');
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 900 } }); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=natation&muet=1'); await p.waitForFunction(() => window.pret); await p.evaluate(() => PharmacoArcadeNiveaux.natation.regles(0)); await p.waitForTimeout(500);
  for (const n of L) {
    await p.evaluate(n => { document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#26076D;overflow:auto'; const J = PharmacoArcadeNiveaux.natation, d = document.createElement('div'); d.id = 'pl'; d.style.cssText = 'display:grid;grid-template-columns:repeat(4,416px);gap:4px;width:1676px'; document.body.append(d); for (const v of ['cote', 'quart']) for (let i = 0; i < 8; i++) { const c = document.createElement('canvas'); c.width = 832; c.height = 552; c.style.width = '416px'; const g = c.getContext('2d'); g.scale(5.2, 5.2); J._planche(g, v, n, i / 8, 'olympique'); d.append(c); } }, n);
    await p.locator('#pl').screenshot({ path: path.join(OUT, 'planche-' + n + '.png') });
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
