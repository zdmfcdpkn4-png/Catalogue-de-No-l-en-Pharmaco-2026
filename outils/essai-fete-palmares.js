// Banc du mardi 8 décembre (demande du pharmacien, 7 décembre) : points, classement et cérémonie retenus jusqu'à 6 h
// (api/enigme.js), pancarte du palmarès à 6 h (menu.js, rebours.js), fête du jour (ouverture.js : feu, banderole, habillage
// doré), rouleau de rappel signalé « Nouveau » ce jour-là (rappel.js).
// ADMIN_CODE=… node outils/essai-fete-palmares.js "$PWD" <dossier de captures>. Code d'équipe factice, horloge simulée.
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
require(path.join(repo, 'api/enigme.js')).tentatives(2, 2); // banc écrit pour deux tentatives et deux essais libres (trois depuis le 10 décembre)
const votes = require(path.join(repo, 'api/votes.js'));
let simule = 0; enigme.maintenant = () => new Date(simule); votes.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    if (u.pathname !== '/api/enigme' && u.pathname !== '/api/votes') { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return (u.pathname === '/api/votes' ? votes : enigme)(req, res);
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
  const porte = (j, n) => j.portes[n - 1];
  le('2026-11-27T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha']) await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-02T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha']) await post({ code: C, prenom: qui, action: 'sapin', jours: [1, 2] });
  for (const [qui, brut, note] of [['Camille', 120, 8], ['Sacha', 60, 5]]) { const o = await post({ code: C, prenom: qui, n: 1, action: 'ouvrir' }); simule += 20000; await post({ code: C, prenom: qui, n: 1, jeton: o.j.jeton, score: note, brut }); }
  await post({ code: C, prenom: 'Camille', n: 2, action: 'ouvrir' }); // case de questions lancée, sans réponse

  // Serveur : la nuit du 7 au 8.
  le('2026-12-07T23:30:00+01:00'); let r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).etat === 'ouverte' && porte(r.j, 2).etat === 'ouverte' && r.j.retenue === undefined, 'le 7 à 23 h 30 : portes 1 et 2 ouvertes, rien de retenu');
  le('2026-12-08T00:30:00+01:00'); r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).etat === 'ouverte' && porte(r.j, 1).pts === undefined && !porte(r.j, 1).verrou, 'le 8 à 0 h 30 : porte 1 (jeu) encore montrée ouverte, sans point, jouable (prolongation)');
  ok(porte(r.j, 2).etat === 'ouverte' && porte(r.j, 2).verrou === 'retenue' && porte(r.j, 2).pts === undefined, 'porte 2 (questions) : montrée ouverte, verrou « retenue », sans point ni solution');
  ok(r.j.retenue === 6 && r.j.total === 0 && r.j.classement.every(x => x.pts === 0) && r.j.portes.every(p => p.etat !== 'close'), 'classement à zéro, aucune porte close annoncée, libération à 6 h');
  ok(porte(r.j, 8).etat === 'ouverte' && !porte(r.j, 8).verrou || porte(r.j, 8).verrou !== 'retenue', 'la porte du 8 est ouverte comme d\'habitude');
  r = await post({ code: C, prenom: 'Sacha', n: 2, action: 'ouvrir' });
  ok(r.s === 403 && r.j.error === 'close', 'porte 2 réellement close depuis minuit : lancement refusé');
  r = await post({ code: C, prenom: 'Sacha', n: 1, action: 'ouvrir' });
  ok(r.s === 200 && r.j.jeton && porte(r.j, 1).pts === undefined, 'porte 1 : tentative tardive acceptée dès minuit, toujours sans point affiché');
  le('2026-12-08T05:59:00+01:00'); r = await post({ code: C, prenom: 'Camille' });
  ok(r.j.retenue === 6 && r.j.total === 0, '5 h 59 : toujours retenu');
  le('2026-12-08T06:00:30+01:00'); r = await post({ code: C, prenom: 'Camille' });
  ok(r.j.retenue === undefined && porte(r.j, 1).etat === 'close' && porte(r.j, 1).pts > 0 && porte(r.j, 2).etat === 'close' && !porte(r.j, 2).verrou && r.j.total > 0 && r.j.classement[0].pts > 0, '6 h : portes closes, points et classement libérés (' + r.j.total + ' points pour Camille)');

  // La page.
  const br = await chromium.launch();
  const voir = async (iso, nom, dev, reduit) => {
    le(iso);
    const ctx = await br.newContext({ ...dev, reducedMotion: reduit ? 'reduce' : 'no-preference' });
    await ctx.addInitScript(INIT, [simule, 'Camille', iso.slice(0, 10)]);
    const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?son=non'); await page.waitForTimeout(4500);
    const o = await page.evaluate(() => ({ pancarte: /Jury sous hotte/.test((document.querySelector('.pm a[data-page="vote"]') || {}).textContent || ''), piece: Boolean(document.querySelector('.pm a[data-page="vote"]:not(.att)')), or: Boolean(document.querySelector('.ov-or')), dore: document.documentElement.classList.contains('ov-dore'), band: (document.querySelector('.ov-b canvas') || { getAttribute: () => '' }).getAttribute('aria-label') || '', feu: Boolean(document.querySelector('.ov-f')), neuf: Boolean(document.querySelector('.rp.rp-neuf .rp-nv')), fleche: Boolean(document.querySelector('.rp .rp-fl')), rp: Boolean(document.querySelector('.rp') && !document.querySelector('.rp').hidden), large: document.documentElement.scrollWidth <= innerWidth }));
    if (nom) await page.screenshot({ path: path.join(outDir, nom + '.png') });
    return { o, page, ctx, errs };
  };
  const tel = devices['Pixel 7'], ordi = { viewport: { width: 1280, height: 900 } };
  let v = await voir('2026-12-08T00:30:00+01:00', '1-avant-6h', tel);
  ok(v.o.piece && v.o.pancarte && !v.o.or && !v.o.dore && !v.o.band && !v.o.feu, 'page à 0 h 30 : pancarte « Jury sous hotte » encore là, ni fête ni dorure');
  ok(v.o.rp && v.o.neuf && v.o.fleche, 'page à 0 h 30 : rouleau de rappel signalé « Nouveau », flèche vers la tirette');
  await v.page.goto(base + '/?son=non#pharmacogames'); await v.page.waitForTimeout(2500);
  await v.page.locator('#egGrid .eg-cell[data-n="2"]').click(); await v.page.waitForTimeout(700);
  ok(/Porte refermée à minuit/.test(await v.page.locator('#egPanel').innerText()) && /6 h/.test(await v.page.locator('#egPanel').innerText()), 'porte 2 : « Porte refermée à minuit », points annoncés à 6 h');
  ok(!(await v.page.locator('.pl-cer').count()), 'aucune cérémonie avant 6 h');
  ok(!v.errs.length, 'aucune erreur de page ' + v.errs.join(' ; ')); await v.ctx.close();
  for (const [nom, dev] of [['tel', tel], ['ordi', ordi]]) {
    v = await voir('2026-12-08T06:30:00+01:00', '', dev);
    let vu = false, feu = false;
    for (let i = 0; i < 30 && !vu; i++) { await v.page.waitForTimeout(500); vu = await v.page.evaluate(() => Boolean(document.querySelector('.ov-b canvas'))); }
    for (let i = 0; i < 12 && !feu; i++) { await v.page.waitForTimeout(300); feu = await v.page.evaluate(() => Boolean(document.querySelector('.ov-f'))); }
    await v.page.waitForTimeout(2500); await v.page.screenshot({ path: path.join(outDir, '2-fete-' + nom + '.png') });
    const o = await v.page.evaluate(() => ({ or: document.querySelectorAll('.ov-or i').length, dore: document.documentElement.classList.contains('ov-dore'), band: document.querySelector('.ov-b canvas').getAttribute('aria-label'), pancarte: /Jury sous hotte/.test(document.querySelector('.pm a[data-page="vote"]').textContent), large: document.documentElement.scrollWidth <= innerWidth }));
    ok(o.or > 10 && o.dore && /palmarès est ouvert/.test(o.band), nom + ' à 6 h 30 : habillage doré (' + o.or + ' confettis) et ' + o.band);
    ok(feu, nom + ' : le feu d\'artifice part après l\'explosion de la pancarte');
    ok(!o.pancarte, nom + ' : la pancarte du palmarès a sauté');
    ok(o.large, nom + ' : pas de défilement horizontal');
    await v.page.waitForTimeout(9000); await v.page.evaluate(() => scrollTo(0, 0)); await v.page.waitForTimeout(400); await v.page.screenshot({ path: path.join(outDir, '3-apres-feu-' + nom + '.png') }); await v.page.locator('.pm a[data-page="vote"]').screenshot({ path: path.join(outDir, '4-piece-' + nom + '.png') }).catch(() => {});
    ok(!(await v.page.locator('.ov-f').count()), nom + ' : le feu se retire');
    ok(!v.errs.length, nom + ' : aucune erreur de page ' + v.errs.join(' ; ')); await v.ctx.close();
  }
  v = await voir('2026-12-08T10:00:00+01:00', '', tel, true);
  ok(v.o.or && v.o.band && !v.o.feu && v.o.neuf, 'mouvement réduit : banderole et dorure fixes, pas de feu'); await v.ctx.close();
  v = await voir('2026-12-09T10:00:00+01:00', '', tel);
  ok(!v.o.or && !v.o.dore && !v.o.band && !v.o.neuf && !v.o.fleche, 'le 9 : plus de fête, plus de « Nouveau »'); await v.ctx.close();
  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
