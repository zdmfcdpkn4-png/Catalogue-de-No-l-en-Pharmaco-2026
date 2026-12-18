// Banc du rappel des votes dans le rouleau (rappel.js ; demande du pharmacien, 6 décembre) :
// ADMIN_CODE=… node outils/essai-rappel-votes.js "$PWD" <dossier de captures>.
// Code d'équipe factice, vrai api/enigme.js sur un magasin simulé, /api/votes simulé (bulletin présent ou non), horloge simulée.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const [, , repo, outDir] = process.argv;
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
let bulletin = null, appelsVotes = 0;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    if (u.pathname === '/api/votes') { appelsVotes++; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ votes: [], mien: bulletin, ferme: '2026-12-25' })); }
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
const INIT = ([t, qui, jour]) => {
  const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } };
  localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: qui, jour }));
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  le('2026-11-27T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha']) await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });
  const br = await chromium.launch();
  const voir = async (iso, qui, nom) => {
    le(iso); appelsVotes = 0;
    const ctx = await br.newContext({ ...devices['Pixel 7'] });
    await ctx.addInitScript(INIT, [simule, qui, iso.slice(0, 10)]);
    const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non'); await page.waitForTimeout(3500);
    const o = await page.evaluate(() => { const b = document.querySelector('.rp'); return { la: Boolean(b && !b.hidden && b.firstChild), tamp: b ? (b.querySelector('.rp-tamp') || {}).textContent : '', titre: b ? (b.querySelector('.rp-t') || {}).textContent : '', votes: [...document.querySelectorAll('.rp-vl li')].map(x => x.textContent), poso: Boolean(b && b.querySelector('.rp-s:not(.rp-vo)')), portes: document.querySelectorAll('.rp-l:not(.rp-vl) li').length }; });
    if (nom) { await page.evaluate(() => { document.querySelector('.rp-plus').click(); document.querySelector('.rp').scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(1500); await page.screenshot({ path: path.join(outDir, nom + '.png') }); const su = page.locator('.rp-suite > summary'); if (await su.count()) { await su.evaluate(x => x.click()); await page.waitForTimeout(700); await page.screenshot({ path: path.join(outDir, nom + '-suite.png') }); } }
    return { o, page, ctx, errs };
  };
  // Le 6 : hors période, rien sur les votes (et aucune lecture du vote).
  let v = await voir('2026-12-06T10:00:00+01:00', 'Camille');
  ok(v.o.la && !v.o.votes.length, 'le 6 : rouleau des portes sans rappel de vote');
  await v.ctx.close();
  // Le 7, portes en attente : le rappel des deux votes s'ajoute en tête du détail.
  v = await voir('2026-12-07T10:00:00+01:00', 'Camille', '1-portes-et-votes');
  ok(v.o.la && v.o.votes.length === 2 && v.o.poso && v.o.portes > 0 && v.o.tamp === 'Rappelde prise', 'le 7, portes en attente : deux lignes de vote, posologie et portes gardées (' + v.o.tamp + ')');
  ok(/le nom, l'emblème, la devise, le jeu emblème/.test(v.o.votes[0]) && /jusqu'au 10\/12 au soir/.test(v.o.votes[0]), 'ligne Brigade : les quatre voix manquantes, clôture le 10 (' + v.o.votes[0] + ')');
  ok(/Vote de la Hype/.test(v.o.votes[1]), 'ligne Hype : vers le palmarès');
  ok(await v.page.evaluate(() => document.querySelector('.rp-vl a[href="#vote"]') && document.querySelector('.rp-vl a[data-rpv]').getAttribute('href') === '#pharmacogames'), 'liens : palmarès et Pharmacogames');
  ok(await v.page.evaluate(() => { const d = document.querySelector('.rp-suite'), u = document.querySelectorAll('.rp-dc > .rp-l:not(.rp-vl) > li'); return d && d.open && u.length === 1 && /Le 1er/.test(u[0].textContent) && d.querySelectorAll('li').length === 6 && /6 suivantes/.test(d.querySelector('summary').textContent); }), 'la porte la plus urgente (le 1er) seule en vue, les six suivantes dans un tiroir qui se déplie');
  ok(!v.errs.length, 'aucune erreur de page ' + v.errs.join(' ; '));
  await v.ctx.close();
  // Bulletin de la Hype déposé : il ne reste que la brigade.
  bulletin = { g: '', c: { E: 'x' } };
  v = await voir('2026-12-08T10:00:00+01:00', 'Camille');
  ok(v.o.votes.length === 1 && /^Brigade/.test(v.o.votes[0]), 'Hype votée : seule la ligne Brigade reste');
  await v.ctx.close(); bulletin = null;
  // Sacha a tout lancé : le rouleau sort pour les seuls votes.
  le('2026-12-09T09:00:00+01:00');
  await post({ code: C, prenom: 'Sacha', action: 'sapin', jours: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  for (let n = 1; n <= 9; n++) await post({ code: C, prenom: 'Sacha', n, action: 'ouvrir' });
  v = await voir('2026-12-09T10:00:00+01:00', 'Sacha', '2-votes-seuls');
  ok(v.o.la && v.o.votes.length === 2 && !v.o.poso && !v.o.portes && v.o.tamp === 'Rappelde vote', 'le 9, aucune porte en attente : rouleau « Rappel de vote », sans posologie');
  ok(/Sacha/.test(v.o.titre), 'accroche au pseudo (' + v.o.titre + ')');
  ok(!v.errs.length, 'aucune erreur de page ' + v.errs.join(' ; '));
  await v.ctx.close();
  // Le 10 : dernier jour. Le 11 : plus de rappel de vote.
  v = await voir('2026-12-10T22:00:00+01:00', 'Camille');
  ok(v.o.votes.length === 2, 'le 10 au soir : rappel encore là');
  await v.ctx.close();
  v = await voir('2026-12-11T08:00:00+01:00', 'Camille');
  ok(!v.o.votes.length, 'le 11 : plus de rappel de vote');
  await v.ctx.close();
  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
