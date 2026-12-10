// Banc des trois essais libres et des trois tentatives classées d'un jeu d'adresse (demande du pharmacien, 10 décembre) :
// ADMIN_CODE=… node outils/essai-tentatives.js "$PWD" <dossier de captures>. Vrai api/enigme.js sur la vraie banque, magasin simulé,
// horloge pilotée, code d'équipe factice. Serveur : compteurs et refus ; page : libellés de la porte.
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
  const qui = { code: C, prenom: 'Camille' };
  le('2026-11-27T10:00:00+01:00'); await post({ ...qui, action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-01T10:00:00+01:00');
  let r = await post(qui);
  ok(r.j.portes[0].type === 'jeu' && r.j.portes[0].essais === 3 && r.j.nbLibres === 3, 'état : le serveur annonce trois tentatives et trois essais libres', [r.j.portes[0].essais, r.j.nbLibres]);
  for (let i = 1; i <= 3; i++) { r = await post({ ...qui, n: 1, action: 'libre' }); ok(r.s === 200 && r.j.libres['1'] === i, 'essai libre ' + i + ' accepté', r); }
  r = await post({ ...qui, n: 1, action: 'libre' });
  ok(r.s === 409 && r.j.error === 'libres' && r.j.libres['1'] === 3, 'quatrième essai libre refusé (409 « libres »)', r);
  for (let i = 1; i <= 2; i++) {
    r = await post({ ...qui, n: 1, action: 'ouvrir' });
    const lance = r.s === 200 && typeof r.j.jeton === 'string';
    simule += 30000; // une partie dure
    r = await post({ ...qui, n: 1, score: 3 + i, brut: 100 * i, jeton: r.j.jeton });
    ok(lance && r.s === 200 && r.j.portes[0].scores.length === i, 'tentative ' + i + ' lancée et notée', r);
  }
  // La page, avec deux tentatives déjà jouées : la troisième est proposée, plus d'essai libre.
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([t]) => {
    const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } };
    localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: '2026-12-01' }));
  }, [simule]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3000);
  await page.locator('#egGrid .eg-cell[data-n="1"]').click(); await page.waitForTimeout(900);
  const txt = await page.locator('#egPanel').innerText();
  ok(/Lancer la tentative 3 sur 3/.test(await page.locator('#egPlay').innerText().catch(() => '')) && /3 tentatives, la meilleure compte/.test(txt), 'page : « Lancer la tentative 3 sur 3 », trois tentatives annoncées', txt.slice(0, 300));
  ok(!(await page.locator('#egTry').count()), 'page : plus d\'essai libre une fois les trois joués');
  ok(/une tentative restante|1 tentative restante/.test(await page.locator('#egGrid .eg-cell[data-n="1"]').getAttribute('aria-label') || ''), 'page : la case annonce la tentative restante', await page.locator('#egGrid .eg-cell[data-n="1"]').getAttribute('aria-label'));
  await page.screenshot({ path: path.join(outDir, 'tentative-3.png') });
  r = await post({ ...qui, n: 1, action: 'ouvrir' });
  const lance = r.s === 200;
  simule += 30000;
  r = await post({ ...qui, n: 1, score: 9, brut: 250, jeton: r.j.jeton });
  ok(lance && r.s === 200 && r.j.portes[0].scores.length === 3 && r.j.portes[0].meilleur === 9, 'troisième tentative lancée et notée, la meilleure compte', r);
  r = await post({ ...qui, n: 1, action: 'ouvrir' });
  ok(r.s === 409 && r.j.error === 'essais', 'quatrième tentative refusée (409 « essais »)', r);
  // Réglage des bancs écrits pour deux tentatives.
  enigme.tentatives(2, 2); r = await post(qui);
  ok(r.j.portes[0].essais === 2 && r.j.nbLibres === 2, 'réglage de banc : tentatives(2, 2) ramène à deux et deux');
  enigme.tentatives(0, 3); r = await post(qui);
  ok(r.j.portes[0].essais >= 1, 'réglage de banc : tentatives(0) rend la main à la banque');
  ok(!errs.length, 'aucune erreur de page ' + errs.join(' ; '));
  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
