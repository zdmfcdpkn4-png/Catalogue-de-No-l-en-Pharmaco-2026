// Banc des trois maquettes : node outils/maquettes/vote-carrousel/essai.js <dossier des captures> [tel|ordi|calme]
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const R = path.join(__dirname, '../../..'), OUT = process.argv[2] || require('os').tmpdir(), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0; const err = [], ok = (c, m) => { n++; if (!c) err.push(m); };
const nom = p => p.textContent('#nom h3'), arret = p => p.waitForTimeout(1100);
async function parcours(b, B, f, mode) {
  const tel = mode !== 'ordi', calme = mode === 'calme', ici = f + ' ' + mode;
  const c = await b.newContext({ viewport: tel ? { width: 390, height: 780 } : { width: 1280, height: 900 }, deviceScaleFactor: 2, hasTouch: tel, isMobile: tel, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage();
  p.on('pageerror', e => err.push(ici + ' ' + e.message)); p.on('response', r => { if (r.status() >= 400) err.push(ici + ' ' + r.status() + ' ' + r.url()); });
  await p.goto(B + f + '.html'); await p.waitForTimeout(calme ? 500 : 2900); await p.waitForLoadState('networkidle');
  await p.screenshot({ path: path.join(OUT, mode + '-' + f + '.png') });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), ici + ' : débordement');
  ok(await p.evaluate(() => document.querySelector('.go').getBoundingClientRect().bottom <= innerHeight), ici + ' : bouton de vote sous l\'écran');
  const r = await p.locator('#scene').boundingBox(), y = r.y + r.height / 2, x = r.x + r.width / 2; let a = await nom(p);
  // Glissé au doigt (vrais évènements tactiles) ou à la souris
  if (tel) { const s = await c.newCDPSession(p), e = (type, X) => s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X, y }] }); await e('touchStart', x + 60); for (let i = 1; i <= 9; i++) { await e('touchMove', x + 60 - i * 14); await p.waitForTimeout(16); } await e('touchEnd'); }
  else { await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 9; i++) await p.mouse.move(x - i * 16, y); await p.mouse.up(); }
  await arret(p); let z = await nom(p); ok(z !== a, ici + ' : glisser'); a = z;
  await p.click('#ap'); await arret(p); z = await nom(p); ok(z !== a, ici + ' : flèche'); await p.click('#av'); await arret(p); ok(await nom(p) === a, ici + ' : retour');
  await p.focus('#scene'); await p.keyboard.press('ArrowRight'); await arret(p); ok(await nom(p) === z, ici + ' : clavier'); await p.keyboard.press('ArrowLeft'); await arret(p);
  // Toucher une voisine l'amène au centre
  const v = { x: x + r.width * (tel ? .4 : f[0] === '2' ? .17 : .15), y: y }; if (tel) await p.touchscreen.tap(v.x, v.y); else await p.mouse.click(v.x, v.y); await arret(p); ok(await nom(p) !== a, ici + ' : toucher une voisine');
  // Vote, lecture A : catégorie et plus grande Hype ensemble
  await p.click('.go'); await p.waitForTimeout(calme ? 50 : 260); if (!calme) await p.screenshot({ path: path.join(OUT, mode + '-' + f + '-vote.png') }); await arret(p);
  a = await nom(p); ok(await p.isVisible('.go.fait') && await p.locator('.c.mien').count() === 1 && (await p.textContent('#bul .hype')).includes(a), ici + ' : vote');
  // Une autre catégorie : médaille seule possible, la Hype reste
  const cat = await p.evaluate(() => [...document.querySelectorAll('#bul [data-c]')].map(e => e.dataset.c)[0]);
  await p.click(`#cats [data-c=${cat}]`); await arret(p); await p.click('[data-a=medaille]'); await p.waitForTimeout(200);
  ok((await p.textContent('#bul .hype')).includes(a) && await p.locator('#bul b').count() === 2, ici + ' : médaille seule'); 
  ok(await p.evaluate(() => [...document.querySelectorAll('.c')].filter(e => e.style.visibility !== 'hidden').every(e => new Set([...document.querySelectorAll('.c .f b')].map(x => x.textContent)).size === 1)), ici + ' : filtre de catégorie');
  // Recherche
  await p.fill('#rech', 'botsw'); await p.click('#cats [data-c=""]'); await arret(p); ok(await nom(p) === 'Botswana', ici + ' : recherche'); await p.fill('#rech', 'zzz'); ok(await p.isVisible('#vide'), ici + ' : recherche vide'); await p.fill('#rech', ''); await arret(p);
  const h0 = await nom(p); await p.click('#de'); await p.waitForTimeout(calme ? 300 : 2900); ok(await nom(p) !== h0, ici + ' : au hasard');
  // Bulletin déjà déposé, puis lecture B
  await p.click('.labo summary'); await p.click('#lbS [data-v=deja]'); ok(await p.waitForFunction(() => document.querySelector('#nom h3').textContent === 'Toy Battle', null, { timeout: 6000 }).then(() => true, () => false) && await p.locator('#bul b').count() === 3, ici + ' : bulletin existant');
  await p.click('#lbL [data-v=B]'); ok(await p.locator('#bul .off').count() === 2 && !(await p.isVisible('#detail')), ici + ' : règle B');
  await p.click('#ap'); await arret(p); await p.click('.go'); ok(await p.locator('#bul .hype').count() === 1, ici + ' : règle B, une seule voix'); await p.click('[data-a=retirer]'); ok(await p.locator('#bul .hype').count() === 0, ici + ' : retrait');
  if (mode === 'tel') { // hauteur du nom stable : le bouton ne saute pas d'un jeu à l'autre
    const H = await p.evaluate(() => { const e = document.querySelector('#nom'), s = e.innerHTML, L = JEUX.map(g => { e.querySelector('h3').textContent = g.n; e.querySelector('h3').className = g.n.length > 34 ? 'long' : ''; return [e.offsetHeight, g.n]; }); e.innerHTML = s; const m = Math.min(...L.map(x => x[0])); return L.filter(x => x[0] > m + 1); }); ok(!H.length, ici + ' : hauteur variable ' + JSON.stringify(H)); }
  await c.close();
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), B = 'http://127.0.0.1:' + srv.address().port + '/outils/maquettes/vote-carrousel/';
  for (const m of process.argv[3] ? [process.argv[3]] : ['tel', 'ordi', 'calme']) await Promise.all(['1-vitrine', '2-centrifugeuse', '3-suspension'].map(f => parcours(b, B, f, m).catch(e => err.push(f + ' ' + m + ' ' + e.message.split('\n').slice(0, 3).join(' ')))));
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles'); err.forEach(e => console.log('- ' + e)); process.exit(err.length ? 1 : 0);
})();
