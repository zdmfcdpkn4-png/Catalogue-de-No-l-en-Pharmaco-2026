// Cadence du meeting du bain-marie dans Chromium : images par seconde pendant que le pilote de natation-essai.js nage, processeur bridé, dessin à deux pixels par point.
// Mesure de cette machine (rendu logiciel), pas d'un téléphone. Avec un autre natation.js en dernier argument, les deux versions passent en alternance.
// Usage : node outils/arcade/natation-cadence.js [niveaux, dès 1 : 1,2] [bridage : 4] [autre natation.js]   (neuf secondes par niveau et par version)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || '1,2').split(',').map(Number), BR = +(process.argv[3] || 4), AUTRE = process.argv[4], { chromium } = require('playwright');
const src = fs.readFileSync(path.join(__dirname, 'natation-essai.js'), 'utf8'), i = src.indexOf('const piloter = '), piloter = (0, eval)('(' + src.slice(i + 16, src.indexOf('\n(async () => {')).trim().replace(/;$/, '') + ')'); let quoi = 0;
const srv = http.createServer((q, s) => { let f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } if (quoi && f.endsWith('jeux/natation.js')) f = AUTRE; s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const k of NV) for (const v of AUTRE ? [1, 0] : [0]) {
    quoi = v; const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=natation&muet=1'); await p.waitForFunction(() => window.pret); await c.send('Emulation.setCPUThrottlingRate', { rate: BR }); await p.evaluate(piloter, [k - 1, 'touch', false]); await p.waitForTimeout(4000);
    const [ips, pire] = await p.evaluate(async () => { const L = []; let a = performance.now(); const d = a; await new Promise(r => { const f = () => { const t = performance.now(); L.push(t - a); a = t; t - d < 4500 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); L.sort((x, y) => x - y); return [L.length / 4.5, L[Math.floor(L.length * 0.95)]]; });
    console.log('niveau', k, v ? 'autre version' : 'cette version', 'bridage x' + BR, ':', ips.toFixed(0), 'images/s, 95 % des images sous', pire.toFixed(0), 'ms'); await p.evaluate(() => { arr(); }); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
