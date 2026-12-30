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
const INIT = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: new D(t).toISOString().slice(0, 10) })); };
// Banc du rappel des casse-tête sur la banderole (rappel.js, champ « casse » de l'état) : ADMIN_CODE=… node outils/essai-rappel-casse.js "$PWD" <dossier>.
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  const etat = async qui => (await post({ code: C, prenom: qui })).j.casse;
  for (const qui of ['Camille', 'Sacha']) {
    le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });
    le('2026-12-01T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'sapin', jours: [1] }); await post({ code: C, prenom: qui, n: 1, action: 'ouvrir' });
  }
  le('2026-12-04T10:00:00+01:00');
  ok(JSON.stringify(await etat('Camille')) === '[1]', 'serveur : le 4, casse-tête du 1er à faire, rien pour les séances à venir');
  const br = await chromium.launch();
  const voir = async (nom, dev) => {
    const ctx = await br.newContext({ ...dev }); await ctx.addInitScript(INIT, simule);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non'); await page.waitForTimeout(3500);
    const o = await page.evaluate(() => { const r = document.querySelector('.rp'); if (!r || r.hidden) return null; const b = r.querySelector('.rp-plus'); if (b && b.getAttribute('aria-expanded') === 'false') b.click();
      return { t: r.querySelector('.rp-t').textContent, tamp: r.querySelector('.rp-tamp').textContent, cl: [...r.querySelectorAll('.rp-cl li')].map(x => x.textContent), lien: [...r.querySelectorAll('.rp-cl a.rp-c.g')].map(a => a.getAttribute('href') + ' ' + a.dataset.rp), portes: r.querySelectorAll('.rp-dc > .rp-l:not(.rp-cl):not(.rp-vl) > li, .rp-suite li').length, poso: /Posologie/.test(r.textContent), info: (r.querySelector('.rp-info') || {}).textContent || '' }; });
    await page.waitForTimeout(1100); await page.screenshot({ path: path.join(outDir, nom + '.png') });
    const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    await ctx.close(); return { o, errs, large };
  };
  // Portes 2 à 4 jamais lancées : la ligne du casse-tête s'ajoute aux portes.
  let v = await voir('tel-portes', devices['iPhone 13']);
  ok(v.o && v.o.cl.length === 1 && /Au sapin/.test(v.o.cl[0]) && /loupes rouges/.test(v.o.cl[0]) && v.o.portes === 3 && v.o.poso, 'portes en attente : la goutte du casse-tête du 1er est rappelée en plus des trois portes');
  ok(v.o && v.o.lien[0] === '#sapin #avTree', 'l\'étiquette mène au sapin, sans détail par goutte');
  ok(!v.errs.length && v.large, 'téléphone : ni erreur ni débordement ' + v.errs.join(' ; '));
  for (const n of [2, 3, 4]) { await post({ code: C, prenom: 'Camille', action: 'sapin', jours: [n] }); await post({ code: C, prenom: 'Camille', n, action: 'ouvrir' }); }
  for (const [nom, dev] of [['tel-seul', devices['iPhone 13']], ['ordi-seul', { viewport: { width: 1280, height: 900 } }]]) {
    v = await voir(nom, dev);
    ok(v.o && v.o.cl.length === 1 && !v.o.portes && !v.o.poso && /pharmadoku|hotte/i.test(v.o.t) && v.o.tamp === 'Rappelde prise', nom + ' : toutes les portes lancées, le rouleau sort pour le seul casse-tête (' + (v.o ? v.o.t : 'absent') + ')');
    ok(!v.errs.length && v.large, nom + ' : ni erreur ni débordement ' + v.errs.join(' ; '));
  }
  // La série : une première grille juste ouvre la suivante (toujours à faire) ; une grille fausse arrête la série (plus rien à rappeler).
  const sol = enigme.casse.solutionCasse('ballotin'), ids = Object.keys(sol), faux = Object.assign({}, sol, { [ids[0]]: sol[ids[1]], [ids[1]]: sol[ids[0]] });
  const d1 = await post({ code: C, prenom: 'Camille', action: 'casse', grille: 'ballotin', pose: sol });
  ok(d1.s === 200 && JSON.stringify(await etat('Camille')) === '[1]', 'première grille juste : la suivante reste à faire, la goutte est encore rappelée');
  const d2 = await post({ code: C, prenom: 'Sacha', action: 'casse', grille: 'ballotin', pose: faux });
  ok(d2.s === 200 && JSON.stringify(await etat('Sacha')) === '[1]', 'première grille fausse : la série continue, la goutte est encore rappelée (' + d2.s + ')');
  for (const g of ['guirlande', 'buche']) await post({ code: C, prenom: 'Camille', action: 'casse', grille: g, pose: enigme.casse.solutionCasse(g) });
  ok(JSON.stringify(await etat('Camille')) === '[]', 'série terminée : plus de rappel');
  v = await voir('tel-fini', devices['iPhone 13']);
  ok(!v.o || !v.o.cl.length, 'page : plus de ligne de casse-tête une fois la série terminée');
  le('2026-12-12T10:00:00+01:00');
  ok(JSON.stringify(await etat('Sacha')) === '[1,6,11]', 'serveur : le 12, séances du 1er (une grille fausse ne l\'arrête plus), du 6 et du 11 à faire (dépôt prolongé)');
  // Avis du 13 au 16 décembre : une grille fausse n'arrête plus la série.
  le('2026-12-13T10:00:00+01:00');
  v = await voir('tel-avis', devices['iPhone 13']);
  ok(v.o && /grille fausse ne bloque plus les suivantes/.test(v.o.info), 'le 13 : avis sur les casse-tête dans le rouleau (' + (v.o ? v.o.info.slice(0, 40) : 'pas de rouleau') + ')');
  le('2026-12-17T10:00:00+01:00');
  v = await voir('tel-apres', devices['iPhone 13']);
  ok(!v.o || !/grille fausse/.test(v.o.info || ''), 'le 17 : plus d\'avis sur les casse-tête (l\'avis du vote de la Hype du 17 peut rester)');
  le('2026-12-31T10:00:00+01:00');
  const e31 = JSON.stringify(await etat('Sacha')); le('2027-01-05T10:00:00+01:00');
  ok(e31 === '[1,6,11,15,20,25]' && JSON.stringify(await etat('Sacha')) === '[]', 'serveur : le 31, les six séances restent (ouvertes jusqu\'au 4 janvier) ; le 5 janvier, plus rien (' + e31 + ')');
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  await br.close(); server.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
