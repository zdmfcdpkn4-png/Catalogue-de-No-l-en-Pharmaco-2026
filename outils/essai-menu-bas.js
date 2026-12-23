// Banc de la barre de menu du bas, du titre d'onglet, de la zone principale et de l'arrivée au sapin (menu.js). Pages statiques, sans serveur.
//   node outils/essai-menu-bas.js "$PWD"
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = process.argv[2] || path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(R, u === '/' ? 'index.html' : u); if (u.startsWith('/api/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/?ouverture=non&noel=non', b = await chromium.launch(), ko = []; let n = 0;
  const t = (c, m) => { n++; if (!c) ko.push(m); };
  const vue = p => p.evaluate(() => { const e = document.querySelector('.pmb'), c = getComputedStyle(e); return c.display !== 'none' && c.visibility === 'visible' && e.getBoundingClientRect().bottom <= innerHeight + 1; });
  const bas = async p => { await p.evaluate(() => scrollTo({ top: 1700, behavior: 'instant' })); await p.waitForTimeout(700); };
  await Promise.all([['tel', { width: 390, height: 844 }], ['petit', { width: 320, height: 640 }], ['tablette', { width: 820, height: 1180 }], ['ordi', { width: 1280, height: 900 }]].map(async ([nom, viewport]) => {
    const p = await (await b.newContext({ viewport })).newPage(); p.on('pageerror', e => ko.push(nom + ' : ' + e.message));
    await p.goto(base); await p.waitForTimeout(7000);
    t(!(await vue(p)), nom + ' : pas de barre tant que le menu de l\'en-tête est à l\'écran');
    await bas(p);
    if (nom === 'ordi') return t(!(await vue(p)), nom + ' : pas de barre sur ordinateur');
    t(await vue(p), nom + ' : barre visible plus bas');
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.pmb a:not([hidden])')].every(a => a.offsetHeight >= 44 && a.scrollWidth <= a.clientWidth + 1)), nom + ' : pièces de 44 px au moins, rien ne déborde');
    await p.focus('#q'); await p.waitForTimeout(300); t(!(await vue(p)), nom + ' : barre effacée pendant une saisie');
    await p.evaluate(() => document.activeElement.blur()); await p.evaluate(() => document.documentElement.classList.add('eg-plein')); await p.waitForTimeout(300);
    t(!(await vue(p)), nom + ' : barre effacée pendant un jeu en plein écran'); await p.evaluate(() => document.documentElement.classList.remove('eg-plein')); await p.waitForTimeout(400);
    await p.click('.pmb a[data-page="sapin"]'); await p.waitForTimeout(4500);
    const e = await p.evaluate(() => ({ h: location.hash, y: Math.abs(document.querySelector('#avent').getBoundingClientRect().top), t: document.title, m: document.querySelector('#avent').getAttribute('role') }));
    t(e.h === '#sapin' && e.y <= 2, nom + ' : la barre mène en haut du sapin (' + e.y + ' px)');
    t(/^Sapin de l'Avent · /.test(e.t) && e.m === 'main', nom + ' : titre d\'onglet et zone principale du sapin (' + e.t + ')');
    await p.evaluate(() => { location.hash = ''; }); await p.waitForTimeout(500);
    t(await p.evaluate(() => !/ · /.test(document.title) && !document.querySelector('#avent').hasAttribute('role')), nom + ' : retour au catalogue, titre et rôle rendus');
  }));
  await b.close(); srv.close(); console.log((n - ko.length) + ' / ' + n + ' contrôles' + (ko.length ? '\nECHECS : ' + ko.join('\n') : '')); process.exit(ko.length ? 1 : 0);
})();
