// Banc de l'habillage de Noël (noel.js) : dates à l'heure de Paris, banderole « Joyeux Noël » en ampoules, traîneau qui sème
// des cadeaux, guirlande, mouvement réduit, largeur de page. Aucun serveur de jeu : pages statiques seules.
// node outils/essai-noel.js "$PWD" <dossier des captures>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/?ouverture=non&rappel=non', b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  const page = async (opts, date) => { const c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }, opts)); if (date) await c.addInitScript(d => { const t0 = new Date(d).getTime(), r = Date.now(); Date.now = () => t0 + (performance.now() | 0) + 0 * r; }, date); const p = await c.newPage(); p.on('pageerror', e => err.push('erreur de page : ' + e.message)); return p; };
  const la = p => p.evaluate(() => Boolean(document.querySelector('.nl-ban')));
  // Dates, heure de Paris
  for (const [d, attendu, nom] of [['2026-12-23T22:59:30Z', true, 'le 24 à minuit, heure de Paris'], ['2026-12-23T22:30:00Z', false, 'le 23 au soir'], ['2026-12-25T22:30:00Z', true, 'le 25 au soir'], ['2026-12-25T23:30:00Z', false, 'le 26 à 0 h 30'], ['2026-12-21T10:00:00Z', false, 'le 21']]) {
    const p = await page({}, d); await p.goto(base); await p.waitForTimeout(d.includes('22:59:30') ? 0 : 600);
    if (d.includes('22:59:30')) { t(!(await la(p)), 'le 23 à 23 h 59 : rien encore'); await p.evaluate(() => { const f = Date.now; Date.now = () => f() + 60000; }); await p.waitForFunction(() => document.querySelector('.nl-ban'), null, { timeout: 70000 }).catch(() => {}); }
    t(await la(p) === attendu, nom + ' : banderole ' + (attendu ? 'présente' : 'absente')); await p.context().close();
  }
  { const p = await page({}, '2026-12-24T10:00:00Z'); await p.goto(base + '&noel=non'); await p.waitForTimeout(500); t(!(await la(p)) && !(await p.$('.nl-guir')), '?noel=non : rien, même le 24'); await p.context().close(); }
  // Contenu, sur téléphone puis ordinateur
  for (const [nom, vp, q] of [['tel', { width: 390, height: 844 }, 'essai'], ['petit', { width: 320, height: 640 }, 'essai'], ['ordi', { width: 1280, height: 900 }, 'essai-24']]) {
    const p = await page({ viewport: vp }); await p.goto(base + '&noel=' + q); await p.waitForSelector('.nl-ban');
    const e = await p.evaluate(() => { const B = document.querySelector('.nl-ban'), P = document.querySelector('.hero .pensee'); return { avant: B.nextElementSibling === P, label: B.getAttribute('aria-label'), amp: document.querySelectorAll('.nl-a').length, coul: new Set([...document.querySelectorAll('.nl-a')].map(g => g.style.getPropertyValue('--c'))).size, mots: document.querySelectorAll('.nl-mot').length, guir: document.querySelectorAll('.nl-guir .b').length, txt: B.querySelector('.nl-txt').textContent, large: document.documentElement.scrollWidth <= innerWidth, dans: B.getBoundingClientRect().right <= innerWidth && [...document.querySelectorAll('.nl-mot')].every(m => m.getBoundingClientRect().right <= B.getBoundingClientRect().right && m.getBoundingClientRect().left >= B.getBoundingClientRect().left), anime: getComputedStyle(document.querySelector('.nl-a .h')).animationName, on: document.documentElement.classList.contains('nl-on') }; });
    t(e.avant && /^Joyeux Noël/.test(e.label) && e.on, nom + ' : banderole sous le titre, avant la citation, lisible par un lecteur d\'écran');
    t(e.mots === 2 && e.amp === 147 && e.coul === 7, nom + ' : « Joyeux Noël » en 147 ampoules de sept couleurs (' + e.amp + ', ' + e.coul + ')');
    t(e.anime === 'nlHalo', nom + ' : les ampoules rayonnent');
    t(e.guir === 30, nom + ' : guirlande de trente ampoules en haut de page');
    t(q === 'essai-24' ? /Réveillon/.test(e.txt) : /Posologie du jour/.test(e.txt), nom + ' : message du jour (' + e.txt + ')');
    t(e.large && e.dans, nom + ' : rien ne dépasse de l\'écran ni de la banderole');
    const x0 = await p.evaluate(() => document.querySelector('.nl-vol').getBoundingClientRect().left); await p.waitForTimeout(1500);
    t(await p.evaluate(() => document.querySelector('.nl-vol').getBoundingClientRect().left) !== x0 && await p.locator('.nl-vol .nl-av svg').count() === 1 && await p.locator('.nl-vol .nl-bon').count() === 1, nom + ' : le meeple en bonnet avance dans son traîneau');
    await p.waitForFunction(() => document.querySelectorAll('.nl-kdo').length >= 2, null, { timeout: 25000 }).catch(() => {});
    const k = await p.evaluate(() => { const B = document.querySelector('.nl-ban').getBoundingClientRect(); return [...document.querySelectorAll('.nl-kdo')].map(x => { const r = x.getBoundingClientRect(); return r.left >= B.left && r.right <= B.right; }); });
    t(k.length >= 2 && k.every(Boolean), nom + ' : le traîneau sème des cadeaux dans la banderole (' + k.length + ')');
    await p.waitForTimeout(2500); await p.screenshot({ path: path.join(OUT, 'noel-' + nom + '.png') });
    await p.waitForTimeout(7000); t(await p.locator('.nl-kdo').count() <= 8, nom + ' : les cadeaux posés s\'effacent');
    await p.context().close();
  }
  { // Mouvement réduit
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(base + '&noel=essai'); await p.waitForSelector('.nl-ban'); await p.waitForTimeout(1600);
    const e = await p.evaluate(() => ({ a: getComputedStyle(document.querySelector('.nl-a .h')).animationName, v: getComputedStyle(document.querySelector('.nl-vol')).animationName, k: document.querySelectorAll('.nl-kdo').length, x: document.querySelector('.nl-vol').getBoundingClientRect().left }));
    await p.waitForTimeout(1500);
    t(e.a === 'none' && e.v === 'none' && e.k === 4 && await p.evaluate(() => document.querySelector('.nl-vol').getBoundingClientRect().left) === e.x && await p.locator('.nl-kdo').count() === 4, 'mouvement réduit : ampoules fixes, traîneau posé, quatre cadeaux au sol');
    await p.screenshot({ path: path.join(OUT, 'noel-calme.png') }); await p.context().close();
  }
  await b.close(); srv.close();
  console.log(err.length ? 'ECHECS :\n' + err.join('\n') : 'Tout est bon');
  console.log((n - err.length) + ' / ' + n + ' contrôles'); process.exit(err.length ? 1 : 0);
})();
