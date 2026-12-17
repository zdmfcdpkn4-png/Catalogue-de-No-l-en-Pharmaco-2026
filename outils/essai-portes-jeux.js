// Banc du repère des jeux d'adresse sur les portes du calendrier (demande du pharmacien, 17 décembre) :
// ADMIN_CODE=… node outils/essai-portes-jeux.js "$PWD" <dossier de captures>. Vrai api/enigme.js sur la vraie banque, magasin simulé, horloge pilotée.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [, , repo, outDir] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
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
const res = [];
const ok = (c, t, d) => { res.push(Boolean(c)); console.log((c ? 'OK    ' : 'ÉCHEC ') + t + (c || d === undefined ? '' : '  -> ' + String(JSON.stringify(d)).slice(0, 300))); };
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  const qui = { code: C, prenom: 'Camille' };
  const jouer = async (n, fois, note) => { for (let i = 0; i < fois; i++) { let r = await post({ ...qui, n, action: 'ouvrir' }); simule += 30000; r = await post({ ...qui, n, score: note, brut: 100 + i, jeton: r.j.jeton }); if (r.s !== 200) console.log('note refusée', n, r.s, r.j.error); } };
  enigme.sansVerrou = true;
  // Trois tentatives à la porte 1, une à la 3, deux à la 5 (closes le 17, prolongées), trois à la 13 et une à la 15 (ouvertes le 17).
  le('2026-12-01T10:00:00+01:00'); await jouer(1, 3, 7);
  le('2026-12-03T10:00:00+01:00'); await jouer(3, 1, 6);
  le('2026-12-05T10:00:00+01:00'); await jouer(5, 2, 8);
  le('2026-12-13T10:00:00+01:00'); await jouer(13, 3, 6);
  le('2026-12-15T10:00:00+01:00'); await jouer(15, 1, 7);
  le('2026-12-17T10:00:00+01:00');
  const br = await chromium.launch(), errs = [];
  for (const [w, nom] of [[390, 'téléphone'], [320, 'petit téléphone'], [1280, 'ordinateur']]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 900 } });
    await ctx.addInitScript(([t]) => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: '2026-12-17' })); }, [simule]);
    const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3500);
    const v = await page.evaluate(() => ({ rep: [...document.querySelectorAll('#egGrid .eg-cell')].filter(c => c.querySelector('.eg-jx')).map(c => c.dataset.n + (c.querySelector('.eg-jx.rj') ? 'R' + ((c.querySelector('.eg-jx em') || {}).textContent || '') : 'v')).join(' '),
      dedans: [...document.querySelectorAll('#egGrid .eg-jx')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width >= 14; }), deb: document.documentElement.scrollWidth <= innerWidth,
      leg: [...document.querySelectorAll('.eg-legend .lj')].map(s => s.textContent), a: n => 0 }));
    if (w === 390) {
      const sy = await page.evaluate(() => [12, 14, 17, 2].map(n => document.querySelector('#egGrid .eg-cell[data-n="' + n + '"] .eg-sym svg').innerHTML.length)); const et = (await post(qui)).j.portes;
      ok(et[11].symj === 'biathlon' && et[13].symj === 'halterophilie' && et[16].symj === 'handball' && et[17].symj === undefined && et[18].symj === undefined && new Set(sy).size === 4, 'portes mixtes : le symbole est celui de leur jeu d\'adresse (champ « symj »), jamais servi avant l\'ouverture', [et[11].symj, et[13].symj, et[16].symj, et[18].symj, sy]);
      le('2026-12-25T10:00:00+01:00'); const f25 = (await post(qui)).j.portes[24]; le('2026-12-17T10:00:00+01:00');
      ok(et[24].symj === undefined && f25.symj === 'tir', 'finale du 25 : le symbole de la hotte, jamais servi avant l\'ouverture', [et[24].symj, f25.symj]);
      ok(v.rep === '1v 3R2 5R1 6R3 8R3 10R3 11R3 12R 13v 14R 15R2 16R3 17R', 'une manette sur chaque porte parue à jeu d\'adresse, portes mixtes comprises ; aucune sur les cases de questions ni sur les portes à venir', v.rep);
      const lab = async n => await page.locator('#egGrid .eg-cell[data-n="' + n + '"]').getAttribute('aria-label');
      ok(/jeu d'adresse rejouable hors classement/.test(await lab(1)) && /jeu d'adresse rejouable hors classement/.test(await lab(13)), 'tentatives épuisées (portes 1 et 13) : manette violette, « rejouable hors classement »', await lab(1));
      ok(/1 tentative classée restante/.test(await lab(5)) && /2 tentatives classées restantes/.test(await lab(3)) && /2 tentatives classées restantes/.test(await lab(15)), 'tentatives restantes : manette orange avec leur nombre (portes 3, 5 et 15)', [await lab(3), await lab(5), await lab(15)]);
      ok(/3 tentatives classées restantes/.test(await lab(6)) && /jeu d'adresse encore classé/.test(await lab(12)), 'porte jamais jouée : trois tentatives ; porte mixte : « encore classé », sans nombre', [await lab(6), await lab(12)]);
      ok(!/jeu d'adresse/.test(await lab(2)) && !/jeu d'adresse/.test(await lab(18)), 'cases de questions et portes à venir : libellé inchangé', [await lab(2), await lab(18)]);
      ok(v.leg.length === 2 && /tentatives classées restantes/i.test(v.leg[0]) && /hors classement/i.test(v.leg[1]), 'légende : les deux manettes expliquées', v.leg);
      await page.locator('#egGrid').scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, -80)); await page.screenshot({ path: path.join(outDir, 'portes-390.png') });
    }
    ok(v.dedans && v.deb, nom + ' : les manettes tiennent dans l\'écran, rien ne déborde', v);
    await ctx.close();
  }
  ok(!errs.length, 'aucune erreur de script', errs);
  await br.close(); server.close();
  const bons = res.filter(Boolean).length; console.log(bons + ' / ' + res.length + ' contrôles réussis'); process.exit(bons === res.length ? 0 : 1);
})();
