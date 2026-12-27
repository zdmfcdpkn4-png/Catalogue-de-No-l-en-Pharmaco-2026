// Cadence de la gymnastique du préparatoire dans Chromium : images par seconde pendant que le pilote de gym-essai.js joue, processeur bridé ou non, dessin à deux pixels par point.
// Mesure de cette machine (rendu logiciel, sans carte graphique), pas d'un téléphone ; elle varie d'une minute à l'autre si la machine est partagée.
// Usage : node outils/arcade/gym-cadence.js [niveaux, dès 1 : 1,2,3,9,11] [bridage : 4] [profil]   (profil : fonctions les plus coûteuses ; douze secondes par niveau)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || '1,2,3,9,11').split(',').map(Number), BR = (process.argv[3] || '4').split(',').map(Number), PROF = process.argv[4] === 'profil', { chromium } = require('playwright');
const src = fs.readFileSync(path.join(__dirname, 'gym-essai.js'), 'utf8'), i = src.indexOf('const piloter = '), piloter = (0, eval)('(' + src.slice(i + 16, src.indexOf('\n(async () => {')).trim().replace(/;$/, '') + ')');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const k of NV) for (const br of BR) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=gym&muet=1'); await p.waitForFunction(() => window.pret); await c.send('Emulation.setCPUThrottlingRate', { rate: br }); if (PROF) await c.send('Profiler.enable');
    await p.evaluate(piloter, [k - 1, 'touch']); await p.waitForTimeout(br > 1 ? 6000 : 1500); if (PROF) await c.send('Profiler.start');
    const [ips, pire, px] = await p.evaluate(async () => { const L = []; let a = performance.now(); const d = a; await new Promise(r => { const f = () => { const t = performance.now(); L.push(t - a); a = t; t - d < 5000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); L.sort((x, y) => x - y); return [L.length / 5, L[Math.floor(L.length * 0.95)], document.querySelector('.pj-cv').width]; });
    console.log('niveau', k, 'bridage x' + br, ':', ips.toFixed(0), 'images/s, 95 % des images sous', pire.toFixed(0), 'ms, dessin large de', px, 'pixels');
    if (PROF) { const { profile } = await c.send('Profiler.stop'), T = {}, N = {}; profile.nodes.forEach(n => { N[n.id] = n; }); profile.samples.forEach((id, j) => { const n = N[id], q = (n.callFrame.functionName || '(anonyme)') + ':' + n.callFrame.lineNumber; T[q] = (T[q] || 0) + profile.timeDeltas[j]; }); const tot = Object.values(T).reduce((x, y) => x + y, 0); console.log(Object.entries(T).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([q, t]) => '   ' + (100 * t / tot).toFixed(1) + ' % ' + q).join('\n')); }
    await p.evaluate(() => { arr(); }); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
