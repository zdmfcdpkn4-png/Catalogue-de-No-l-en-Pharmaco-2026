// Carte « Les médaillés par catégorie » (session Palmarès) : un lauréat, deux ex aequo, trois à égalité, à 390, 414, 430 et 1280 px.
// Le nom du jeu doit rester lisible (au moins 100 px de large, 4 lignes au plus). node outils/essai-palmares-laureats.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir(), SUF = process.argv[4] || '';
const { post, mag, le, h } = require(path.join(R, 'outils/essai-palmares-serveur.js')); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes') { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; h({ method: q.method, body: b }, { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } }); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]);
  const par = c => G.filter(g => g.c === c).map(g => g.n).sort((a, b) => b.length - a.length);
  const F = ['Cozy Stickerville', 'FlipToons'].every(n => par('F').includes(n)) ? ['Cozy Stickerville', 'FlipToons'] : par('F').slice(0, 2);
  const noms = ['Alice', 'Bruno', 'Chloé', 'David']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' }); le('2026-12-08T10:00:00+01:00');
  // F : deux ex aequo ; E : le nom le plus long seul ; I : trois à égalité ; X : un nom court seul
  const B = [{ F: F[0], E: par('E')[0], I: par('I')[0], X: par('X').slice(-1)[0] }, { F: F[1], E: par('E')[0], I: par('I')[1], X: par('X').slice(-1)[0] }, { I: par('I')[2] }];
  for (const [i, cats] of B.entries()) await post({ code: 'equipe', prenom: noms[i], jeu: '', cats });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), out = [], err = []; let n = 0;
  for (const w of [390, 414, 430, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto(base + '/?ouverture=non#vote'); await p.waitForSelector('#vtFormes li'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => [...document.querySelectorAll('#vtFormes li')].map(li => { const d = li.querySelector('.vt-lau div'), b = d && d.querySelector('b'); if (!d) return null; const lh = parseFloat(getComputedStyle(b).lineHeight) || 18; return { cat: li.querySelector('small').textContent, larg: Math.round(d.getBoundingClientRect().width), lignes: Math.round(b.getBoundingClientRect().height / lh), haut: Math.round(li.getBoundingClientRect().height) }; }));
    m.filter(Boolean).forEach(c => { n++; if (c.larg < 100 || c.lignes > 4) err.push(w + ' px, ' + c.cat + ' : ' + c.larg + ' px, ' + c.lignes + ' lignes'); });
    n++; if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) err.push(w + ' px : défilement horizontal');
    out.push(w + ' px : ' + JSON.stringify(m) + ' scroll=' + await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await (await p.$('#vtFormes')).screenshot({ path: path.join(OUT, 'lau-' + w + SUF + '.png') });
    await ctx.close();
  }
  console.log(out.join('\n') + '\n' + (n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : '')); await b.close(); srv.close();
})();
