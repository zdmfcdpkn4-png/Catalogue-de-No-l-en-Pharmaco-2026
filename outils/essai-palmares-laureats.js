// Mini podiums des « médaillés par catégorie » (session Palmarès) : podium complet, ex aequo en tête, trois à égalité,
// lauréat seul, à 390, 414, 430 et 1280 px. Contrôles : trois marches par carte, une ligne de légende par rang occupé,
// nom lisible (au moins 90 px de large, 4 lignes au plus), pas de défilement horizontal ; fond de gala posé sur la page Palmarès
// et retiré hors d'elle.
// node outils/essai-palmares-laureats.js [racine] [captures] [suffixe des captures]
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
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' }); le('2026-12-08T10:00:00+01:00');
  const E = par('E'), I = par('I'), X = par('X'), F3 = par('F').find(n => !F.includes(n));
  // E : 3, 2 et 1 voix (podium complet, le nom le plus long en tête) ; F : deux ex aequo à 2 voix puis une à 1 (marche 2 vide) ;
  // I : trois à égalité à 1 voix ; X : un lauréat seul.
  const B = [{ E: E[0], F: F[0], I: I[0], X: X[X.length - 1] }, { E: E[0], F: F[0], I: I[1] }, { E: E[0], F: F[1], I: I[2] }, { E: E[1], F: F[1] }, { E: E[1], F: F3 }, { E: E[2] }];
  for (const [i, cats] of B.entries()) await post({ code: 'equipe', prenom: noms[i], jeu: '', cats });
  const ATTENDU = { 'Jeune padawan': 3, 'La Team': 2, 'Agent habilité': 1, 'Expert': 1 };
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), out = [], err = []; let n = 0;
  for (const w of [390, 414, 430, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto(base + '/?ouverture=non#vote'); await p.waitForSelector('#vtFormes li'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => [...document.querySelectorAll('#vtFormes>li')].map(li => ({ cat: li.querySelector('small').textContent.split(' · ')[0], marches: li.querySelectorAll('.vt-mini>li').length, rangs: li.querySelectorAll('.vt-mrk>li').length,
      noms: [...li.querySelectorAll('.vt-mrk b')].map(b => { const lh = parseFloat(getComputedStyle(b).lineHeight) || 16; return [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height / lh)]; }), haut: Math.round(li.getBoundingClientRect().height) })));
    m.forEach(c => { n += 2; if (c.marches !== 3) err.push(w + ' px, ' + c.cat + ' : ' + c.marches + ' marches'); if (c.rangs !== ATTENDU[c.cat]) err.push(w + ' px, ' + c.cat + ' : ' + c.rangs + ' rangs au lieu de ' + ATTENDU[c.cat]);
      c.noms.forEach(([l, nl]) => { n++; if (l < 90 || nl > 4) err.push(w + ' px, ' + c.cat + ' : nom sur ' + l + ' px, ' + nl + ' lignes'); }); });
    n++; if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) err.push(w + ' px : défilement horizontal');
    out.push(w + ' px : ' + JSON.stringify(m) + ' scroll=' + await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await (await p.$('#vtFormes')).screenshot({ path: path.join(OUT, 'lau-' + w + SUF + '.png') });
    const gala = () => p.evaluate(() => document.documentElement.classList.contains('vt-on') && getComputedStyle(document.querySelector('.vt-gala')).display === 'block');
    n++; if (!(await gala())) err.push(w + ' px : fond de gala absent du palmarès');
    if (w === 390) { await p.goto(base + '/?ouverture=non#'); await p.waitForTimeout(300); n++; if (await gala()) err.push('fond de gala resté hors du palmarès'); }
    await ctx.close();
  }
  console.log(out.join('\n') + '\n' + (n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : '')); await b.close(); srv.close();
})();
