// Cadence du plongeon dans Chromium : images par seconde, moment par moment, pendant que le pilote de plongeon-essai.js joue, processeur bridé, dessin à deux pixels par point.
// Mesure de cette machine (rendu logiciel), pas d'un téléphone. serie : entrées pures déjà faites, pour mesurer avec les effets de la série.
// Usage : node outils/arcade/plongeon-cadence.js [niveaux, dès 1 : 1,3] [bridage : 4] [serie : 3] [autre plongeon.js, à mesurer à sa place]   (quinze à vingt secondes par niveau)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || '1,3').split(',').map(Number), BR = +(process.argv[3] || 4), SERIE = +(process.argv[4] || 0), AUTRE = process.argv[5], { chromium } = require('playwright');
const src = fs.readFileSync(path.join(__dirname, 'plongeon-essai.js'), 'utf8'), i = src.indexOf('const piloter = '), piloter = (0, eval)('(' + src.slice(i + 16, src.indexOf('\n(async () => {')).trim().replace(/;$/, '') + ')');
const srv = http.createServer((q, s) => { let f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (AUTRE && f.endsWith('jeux/plongeon.js')) f = AUTRE; if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const k of NV) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=plongeon&muet=1'); await p.waitForFunction(() => window.pret); await c.send('Emulation.setCPUThrottlingRate', { rate: BR }); await p.evaluate(piloter, [k - 1, 'touch', false, false, 4]);
    const r = await p.evaluate(serie => new Promise(fin => { const s = etat(), T = {}; s.serie = serie; let a = performance.now(); const d = a, f = () => { const t = performance.now(); if (s.i || s.t > 2) (T[s.phase] = T[s.phase] || []).push(t - a); a = t; if (s.i < 2 && t - d < 24000) return requestAnimationFrame(f); arr(); fin(Object.entries(T).map(([n, L]) => { L.sort((x, y) => x - y); return n + ' ' + (1000 * L.length / L.reduce((x, y) => x + y, 0)).toFixed(0) + ' (95 % sous ' + L[Math.floor(L.length * 0.95)].toFixed(0) + ' ms)'; }).join(', ')); }; requestAnimationFrame(f); }), SERIE);
    console.log('niveau', k, 'bridage x' + BR, 'série', SERIE, ', images/s :', r); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
