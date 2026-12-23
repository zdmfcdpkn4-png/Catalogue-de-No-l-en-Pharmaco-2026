// Banc de l'habillage de Noël (noel.js) : dates à l'heure de Paris, banderole « Joyeux Noël » en ampoules, traîneau qui sème
// des cadeaux, guirlande et ses séquences, bonnets du menu, tournée plein écran, grelots, sapin, mouvement réduit, largeur. Aucun serveur de jeu : pages statiques seules.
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
    const e = await p.evaluate(() => { const B = document.querySelector('.nl-ban'), P = document.querySelector('.hero .pensee'); return { avant: B.nextElementSibling === P && B.getAttribute('role') === 'group', label: B.getAttribute('aria-label'), amp: document.querySelectorAll('.nl-mots .nl-a').length, coul: new Set([...document.querySelectorAll('.nl-mots .nl-a')].map(g => g.dataset.k)).size, mots: document.querySelectorAll('.nl-mot').length, guir: document.querySelectorAll('.nl-guir .nl-a').length, txt: B.querySelector('.nl-txt').textContent, large: document.documentElement.scrollWidth <= innerWidth, dans: B.getBoundingClientRect().right <= innerWidth && [...document.querySelectorAll('.nl-mot')].every(m => m.getBoundingClientRect().right <= B.getBoundingClientRect().right && m.getBoundingClientRect().left >= B.getBoundingClientRect().left), anime: getComputedStyle(document.querySelector('.nl-mots .nl-a .l')).animationName, seq: document.querySelector('.nl-mots').dataset.seq + document.querySelector('.nl-guir').dataset.seq, verre: Boolean(document.querySelector('#nlG0') && document.querySelector('.nl-mots .nl-a .o') && document.querySelector('.nl-mots .nl-a .q')), on: document.documentElement.classList.contains('nl-on') }; });
    t(e.avant && /^Joyeux Noël/.test(e.label) && e.on, nom + ' : banderole sous le titre, avant la citation, lisible par un lecteur d\'écran');
    t(e.mots === 2 && e.amp === 147 && e.coul === 7, nom + ' : « Joyeux Noël » en 147 ampoules de sept couleurs (' + e.amp + ', ' + e.coul + ')');
    t(e.anime === 'nlScint' && e.seq === '00' && e.verre, nom + ' : ampoules en verre à culot, première séquence : scintillement');
    t(e.guir === 30, nom + ' : guirlande de trente ampoules en haut de page');
    t(q === 'essai-24' ? /Réveillon/.test(e.txt) : /Posologie du jour/.test(e.txt), nom + ' : message du jour (' + e.txt + ')');
    t(e.large && e.dans, nom + ' : rien ne dépasse de l\'écran ni de la banderole');
    t(await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(), m = y('.hero .pm:not(.pm-haut)'); return m.top >= y('.nl-ban').bottom && m.bottom <= innerHeight && y('.hero .pensee').top >= m.bottom; }), nom + ' : menu entier au premier écran, sous la banderole et avant la citation');
    const x0 = await p.evaluate(() => document.querySelector('.nl-ban .nl-vol').getBoundingClientRect().left); await p.waitForTimeout(1500);
    t(await p.evaluate(() => document.querySelector('.nl-ban .nl-vol').getBoundingClientRect().left) !== x0 && await p.locator('.nl-ban .nl-vol .nl-av svg').count() === 1 && await p.locator('.nl-ban .nl-vol .nl-bon').count() === 1, nom + ' : le meeple en bonnet avance dans son traîneau');
    await p.waitForFunction(() => document.querySelectorAll('.nl-ban .nl-pd').length >= 5, null, { timeout: 25000 }).catch(() => {});
    t(await p.locator('.nl-ban .nl-vol .nl-ren').count() === 2 && await p.locator('.nl-ban .nl-vol .nl-cai').count() === 1 && await p.locator('.nl-ban .nl-pd').count() >= 5, nom + ' : deux rennes, meeple assis dans la caisse, traînée de poudre d\'étoiles');
    await p.waitForFunction(() => document.querySelectorAll('.nl-ban .nl-kdo').length >= 2, null, { timeout: 25000 }).catch(() => {});
    const k = await p.evaluate(() => { const B = document.querySelector('.nl-ban').getBoundingClientRect(); return [...document.querySelectorAll('.nl-ban .nl-kdo')].map(x => { const r = x.getBoundingClientRect(); return r.left >= B.left && r.right <= B.right; }); });
    t(k.length >= 2 && k.every(Boolean), nom + ' : le traîneau sème des cadeaux dans la banderole (' + k.length + ')');
    await p.waitForTimeout(2500); await p.screenshot({ path: path.join(OUT, 'noel-' + nom + '.png') });
    await p.waitForTimeout(7000); t(await p.locator('.nl-ban .nl-kdo').count() <= 8, nom + ' : les cadeaux posés s\'effacent');
    await p.context().close();
  }
  { // Séquences, bonnets du menu, tournée plein écran, grelots, sapin
    const p = await page({ viewport: { width: 390, height: 844 } }); await p.goto(base + '&noel=essai'); await p.waitForSelector('.nl-ban');
    t(await p.locator('.nl-plein .nl-gv').count() === 1 && await p.evaluate(() => getComputedStyle(document.querySelector('.nl-plein')).pointerEvents) === 'none', 'tournée : le traîneau traverse l\'écran, sans prise sur les touchers');
    await p.waitForFunction(() => document.querySelectorAll('.nl-plein .nl-gk').length >= 3, null, { timeout: 9000 }).catch(() => {});
    t(await p.locator('.nl-plein .nl-gk').count() >= 3 && await p.locator('.nl-plein .nl-fl').count() === 26, 'tournée : cadeaux lâchés et neige');
    const nb = await p.evaluate(() => [document.querySelectorAll('.pm .pm-d').length, document.querySelectorAll('.pm .pm-d .nl-bm').length]);
    t(nb[0] >= 3 && nb[0] === nb[1], 'menu : un bonnet sur chaque pièce (' + nb.join(' / ') + ')');
    await p.waitForFunction(() => document.querySelector('.nl-mots').dataset.seq === '1', null, { timeout: 9000 }).catch(() => {});
    const q1 = await p.evaluate(() => [document.querySelector('.nl-mots').dataset.seq, document.querySelector('.nl-guir').dataset.seq, getComputedStyle(document.querySelector('.nl-mots .nl-a .l')).animationName]);
    t(q1.join() === '1,1,nlPasse', 'séquences : après sept secondes, le chenillard, sur les lettres et la guirlande (' + q1.join() + ')');
    await p.waitForFunction(() => document.querySelector('.nl-mots').dataset.seq === '2', null, { timeout: 9000 }).catch(() => {});
    t(await p.evaluate(() => getComputedStyle(document.querySelector('.nl-mots .nl-a .l')).animationName) === 'nlAlt', 'séquences : puis une ampoule sur deux');
    await p.waitForSelector('.nl-plein', { state: 'detached', timeout: 9000 }).catch(() => {});
    t(await p.locator('.nl-plein').count() === 0, 'tournée : calque retiré à la fin');
    const bt = p.locator('.nl-ban .nl-son');
    t(await bt.getAttribute('aria-pressed') === 'true' && !(await p.evaluate(() => window.PharmacoNoelSon)), 'musique : activée par défaut, muette avant le premier geste');
    await p.mouse.click(200, 300); await p.waitForTimeout(400);
    t(await p.evaluate(() => window.PharmacoNoelSon === true), 'musique : elle part au premier geste sur la page');
    await bt.click();
    t(await bt.getAttribute('aria-pressed') === 'false' && await p.evaluate(() => window.PharmacoNoelSon === false && localStorage.getItem('pm-noel-son') === '0'), 'musique : le bouton la coupe, choix gardé');
    await bt.click(); await p.waitForTimeout(300);
    t(await bt.getAttribute('aria-pressed') === 'true' && await p.evaluate(() => window.PharmacoNoelSon === true && localStorage.getItem('pm-noel-son') === '1'), 'musique : un second toucher la relance');
    await bt.click(); await p.reload(); await p.waitForSelector('.nl-ban'); await p.mouse.click(200, 300); await p.waitForTimeout(300);
    t(await p.locator('.nl-ban .nl-son').getAttribute('aria-pressed') === 'false' && !(await p.evaluate(() => window.PharmacoNoelSon)), 'musique : coupée, elle le reste à la visite suivante');
    await p.goto(base + '&noel=essai#sapin'); await p.waitForSelector('#avTree svg[data-nl]', { timeout: 8000 }).catch(() => {});
    const sp = await p.evaluate(() => [document.querySelectorAll('#avTree .nl-eto').length, document.querySelectorAll('#avTree .nl-sap .nl-a').length, (document.querySelector('#avTree .nl-sap') || { dataset: {} }).dataset.seq === document.querySelector('.nl-mots').dataset.seq]);
    t(sp[0] === 1 && sp[1] >= 20 && sp[2], 'sapin : étoile au sommet et guirlande d\'ampoules, à la même séquence (' + sp.join(', ') + ')');
    await p.context().close();
    // Une fois par jour et par appareil
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(d => { const t0 = new Date(d).getTime(); Date.now = () => t0 + (performance.now() | 0); }, '2026-12-24T10:00:00Z');
    const p2 = await c.newPage(); await p2.goto(base); await p2.waitForSelector('.nl-ban'); const un = await p2.locator('.nl-plein').count();
    await p2.reload(); await p2.waitForSelector('.nl-ban'); await p2.waitForTimeout(300);
    t(un === 1 && await p2.locator('.nl-plein').count() === 0, 'tournée : une seule fois par jour sur l\'appareil');
    await c.close();
  }
  { // Mouvement réduit
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(base + '&noel=essai'); await p.waitForSelector('.nl-ban'); await p.waitForTimeout(1600);
    const e = await p.evaluate(() => ({ a: getComputedStyle(document.querySelector('.nl-mots .nl-a .l')).animationName, v: getComputedStyle(document.querySelector('.nl-ban .nl-vol')).animationName, k: document.querySelectorAll('.nl-ban .nl-kdo').length, x: document.querySelector('.nl-ban .nl-vol').getBoundingClientRect().left }));
    await p.waitForTimeout(1500);
    t(e.a === 'none' && e.v === 'none' && e.k === 4 && await p.evaluate(() => document.querySelector('.nl-ban .nl-vol').getBoundingClientRect().left) === e.x && await p.locator('.nl-ban .nl-kdo').count() === 4 && await p.locator('.nl-plein').count() === 0 && await p.locator('.nl-pd').count() === 0, 'mouvement réduit : ampoules fixes, traîneau posé, quatre cadeaux au sol, ni tournée ni poudre');
    await p.screenshot({ path: path.join(OUT, 'noel-calme.png') }); await p.context().close();
  }
  await b.close(); srv.close();
  console.log(err.length ? 'ECHECS :\n' + err.join('\n') : 'Tout est bon');
  console.log((n - err.length) + ' / ' + n + ' contrôles'); process.exit(err.length ? 1 : 0);
})();
