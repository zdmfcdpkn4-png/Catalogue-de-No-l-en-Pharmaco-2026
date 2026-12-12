// Banc du rappel des gouttes et des portes (rappel.js) : ADMIN_CODE=… node outils/essai-rappel.js "$PWD" <dossier de captures>. Code d'équipe factice.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const [, , repo, outDir, mode] = process.argv; // mode : "goutte" (porte 3 non lancée) ou "porte" (lancée)
fs.mkdirSync(outDir, { recursive: true });
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: Buffer.isBuffer(body) ? body : String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
for (const k of Object.keys(enigme.casse.CASSE)) delete enigme.casse.CASSE[k]; // banc écrit avant le rappel des casse-tête (12 décembre) : voir essai-rappel-casse.js
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    if (u.pathname !== '/api/enigme') { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return enigme(req, res);
  }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
const HEURE = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; };
const INIT = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: '2026-12-04' })); if (!localStorage.getItem('pharmacotechnie-avent-2026:camille')) localStorage.setItem('pharmacotechnie-avent-2026:camille', '[1,2]'); };
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-01T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'sapin', jours: [1] }); console.log('porte 1', (await post({ code: C, prenom: 'Camille', n: 1, action: 'ouvrir' })).s);
  le('2026-12-02T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'sapin', jours: [2] });
  le('2026-12-04T10:00:00+01:00');
  const br = await chromium.launch();
  const res = [];
  const ok = (c, t) => { res.push(c); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  for (const [nom, dev] of [['tel', devices['iPhone 13']], ['ordi', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await br.newContext({ ...dev });
    await ctx.addInitScript(INIT, simule);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non'); await page.waitForTimeout(3500);
    ok(await page.evaluate(() => { const d = document.querySelector('.rp-dc'), b = document.querySelector('.rp-plus'); return d && d.inert && d.getBoundingClientRect().height < 5 && b && b.getAttribute('aria-expanded') === 'false' && document.querySelector('.rp-t').getBoundingClientRect().height > 10; }), nom + ' : rouleau replié sur le titre, détail fermé');
    await page.screenshot({ path: path.join(outDir, nom + '-0-replie.png') });
    await page.evaluate(() => document.querySelector('.rp-plus').click()); await page.waitForTimeout(1100);
    ok(await page.evaluate(() => { const d = document.querySelector('.rp-dc'); return !d.inert && d.getBoundingClientRect().height > 60 && document.querySelector('.rp-plus').getAttribute('aria-expanded') === 'true'; }), nom + ' : « Voir le détail » déroule la liste');
    ok(await page.evaluate(() => { const o = document.querySelector('.rp-oups'); return o && !o.hidden && /hors de cause/.test(o.textContent) && !/cluedo/i.test(o.textContent); }), nom + ' : première ouverture, la précision sur l\'enquête s\'affiche');
    const t = await page.locator('.rp').innerText().catch(() => '');
    console.log(nom, JSON.stringify(t));
    ok(/Camille/.test(t) && /reste 3/.test(t), nom + ' : banderole au nom du joueur, trois portes en attente');
    ok(await page.locator('.rp-l li').count() === 3 && await page.locator('.rp-c.g').count() === 2, nom + ' : trois lignes, deux gouttes à ouvrir (3 et 4), pas celle du 2');
    ok(await page.evaluate(() => { const p = document.querySelector('.hero .pensee'); return p && p.nextElementSibling && p.nextElementSibling.classList.contains('rp'); }), nom + ' : banderole juste sous la citation');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), nom + ' : pas de défilement horizontal');
    ok(await page.evaluate(() => /<svg/i.test(document.querySelector('.rp-mm>span').innerHTML)), nom + ' : le meeple du joueur trottine');
    await page.locator('.rp').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(outDir, nom + '-1-banderole.png') });
    await page.locator('.rp-c.g').first().click({ force: true }); await page.waitForTimeout(2500);
    ok(await page.evaluate(() => { const g = document.querySelector('#avTree .dp[data-d="3"] .lift'); return g && /rpBalance/.test(getComputedStyle(g).animationName); }), nom + ' : sapin, la goutte du 3 se balance avec son halo');
    ok(await page.evaluate(() => { const g = document.querySelector('#avTree .dp[data-d="2"] .lift'); return g && !/rpBalance/.test(getComputedStyle(g).animationName); }), nom + ' : sapin, la goutte du 2 (déjà ouverte) reste calme');
    await page.screenshot({ path: path.join(outDir, nom + '-2-sapin.png') });
    await page.goto(base + '/?ouverture=non#pharmacogames'); await page.waitForTimeout(3500);
    ok(await page.evaluate(() => [2, 3, 4].every(n => { const d = document.querySelector('#egGrid .eg-cell[data-n="' + n + '"] .eg-door'); return d && /rpHaloP/.test(getComputedStyle(d).animationName); })), nom + ' : calendrier, halo sur les portes 2, 3 et 4');
    ok(await page.evaluate(() => { const d = document.querySelector('#egGrid .eg-cell[data-n="1"] .eg-door'); return d && !/rpHaloP/.test(getComputedStyle(d).animationName); }), nom + ' : calendrier, pas de halo sur la porte 1 déjà lancée');
    await page.locator('#egGrid').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(outDir, nom + '-3-portes.png') });
    ok(!errs.length, nom + ' : aucune erreur de script ' + errs.join(' | '));
    await ctx.close();
  }
  // Tout ouvert : plus de banderole. Sans joueur : rien.
  for (const n of [2, 3, 4]) { await post({ code: C, prenom: 'Camille', action: 'sapin', jours: [n] }); await post({ code: C, prenom: 'Camille', n, action: 'ouvrir' }); }
  for (const [nom, init] of [['tout ouvert', true], ['sans joueur', false]]) {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    if (init) await ctx.addInitScript(INIT, simule); else await ctx.addInitScript(HEURE, simule);
    const page = await ctx.newPage(); await page.goto(base + '/?ouverture=non'); await page.waitForTimeout(3500);
    if (init) {
      // Aucune porte en attente : le rouleau sort une fois, déroulé sur la seule précision de l'enquête.
      ok(await page.evaluate(() => { const o = document.querySelector('.rp-oups'), r = document.querySelector('.rp'); return r && !r.hidden && r.classList.contains('ouv') && o && !o.hidden && /hors de cause/.test(o.textContent) && !document.querySelector('.rp-l') && /Camille, l.enquêteur/.test(document.querySelector('.rp-t').textContent); }), nom + ' : rouleau déroulé sur la seule précision, sans liste de portes');
      await page.waitForTimeout(900); await page.locator('.rp').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(outDir, 'oups-seul.png') });
      await page.evaluate(() => document.querySelector('.rp-plus').click()); await page.waitForTimeout(900);
      const replie = () => page.evaluate(() => { const r = document.querySelector('.rp'), d = document.querySelector('.rp-dc'); return Boolean(r && !r.hidden && !r.classList.contains('ouv') && d && d.inert && document.querySelector('.rp-t').getBoundingClientRect().height > 10); });
      ok(await replie(), nom + ' : la tirette replie le rouleau sans le faire disparaître');
      await page.reload(); await page.waitForTimeout(3500);
      ok(await replie(), nom + ' : visite suivante dans les 24 h, rouleau toujours là, replié');
      await page.evaluate(() => document.querySelector('.rp-plus').click()); await page.waitForTimeout(900);
      ok(await page.evaluate(() => { const o = document.querySelector('.rp-oups'); return document.querySelector('.rp').classList.contains('ouv') && o && !o.hidden; }), nom + ' : la tirette le rouvre sur la précision');
      await page.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.includes('pm-rappel-precision')) localStorage.setItem(k, String(Date.now() - 25 * 3600e3)); } });
      await page.reload(); await page.waitForTimeout(3500);
    }
    ok(await page.locator('.rp:visible').count() === 0, nom + (init ? ' : 25 h après la première ouverture, plus de rouleau' : ' : aucune banderole'));
    await ctx.close();
  }
  console.log(res.filter(Boolean).length + ' / ' + res.length + ' contrôles');
  await br.close(); server.close();
})();
