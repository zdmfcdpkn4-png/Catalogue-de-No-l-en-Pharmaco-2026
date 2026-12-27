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
const INIT = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: JOUR })); };
// Banc des tickets de la goutte (goutte-tickets.js) : ADMIN_CODE=… node outils/essai-goutte-tickets.js "$PWD" <dossier>. Code d'équipe factice.
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  const br = await chromium.launch();
  const ouvrir = async (d, dev) => {
    le('2026-12-' + String(d).padStart(2, '0') + 'T10:00:00+01:00');
    const ctx = await br.newContext({ ...dev, reducedMotion: 'reduce' }); await ctx.addInitScript("const JOUR='2026-12-" + String(d).padStart(2, '0') + "';(" + INIT.toString() + ")(" + simule + ")");
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#sapin'); await page.waitForTimeout(3500);
    await page.evaluate(d => avOpen(d), d); await page.waitForTimeout(4500);
    return { ctx, page, errs };
  };
  const lire = page => page.evaluate(() => { const g = document.querySelector('#avPanel > .gt'); return { la: Boolean(g), place: Boolean(g && g.previousElementSibling && g.previousElementSibling.classList.contains('ap-h')), t: [...document.querySelectorAll('.gt-t')].map(x => x.dataset.gt + ':' + (x.querySelector('.s') ? x.querySelector('.s').textContent : '') + (x.classList.contains('fait') ? ':fait' : '')), sous: [...document.querySelectorAll('.gt-t small')].map(x => x.textContent), large: document.documentElement.scrollWidth <= innerWidth + 1,
    hauts: [...document.querySelectorAll('.gt-t')].map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }) }; });
  const TEL = devices['iPhone 13'], ORDI = { viewport: { width: 1280, height: 900 } };
  for (const [nom, dev] of [['tel', TEL], ['ordi', ORDI]]) {
    const { ctx, page, errs } = await ouvrir(11, dev);
    const o = await lire(page);
    ok(o.la && o.place && o.t.join(' ') === 's:Ouverte:fait b:À ouvrir c:À résoudre', nom + ' : le 11, trois tickets sous le titre (surprise ouverte, booster à ouvrir, casse-tête à résoudre) : ' + o.t.join(' '));
    ok(await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(), a = y('#avTree'), l = y('.gt-leg'), c = y('#avPanel'); return l.top >= a.bottom && (innerWidth > 860 ? c.left >= a.right && Math.abs(c.top - a.top) < 40 : c.top >= l.bottom); }), nom + ' : légende sous l\'arbre, carte de la goutte ' + (nom === 'ordi' ? 'à côté de l\'arbre' : 'dessous'));
    ok(o.sous[0] === 'Ticket à gratter', nom + ' : le ticket de la surprise dit ce qu\'elle est (' + o.sous[0] + ')');
    ok(o.large && o.hauts.every((a, i) => o.hauts.every((b, k) => k <= i || b[1] >= a[3] - 1 || b[0] >= a[2] - 1)) && o.hauts.every(a => a[2] - a[0] > 150 && a[3] - a[1] >= 44), nom + ' : ni débordement ni chevauchement, tickets d\'au moins 44 px');
    await page.evaluate(() => document.querySelector('#avPanel > .gt').scrollIntoView({ block: 'start' })); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'goutte-' + nom + '.png') });
    await page.locator('.gt-t[data-gt="c"]').click(); await page.waitForTimeout(700);
    ok(await page.evaluate(() => { const r = document.querySelector('#avPanel > .ct-sapin').getBoundingClientRect(); return r.top > -40 && r.top < innerHeight * 0.6; }), nom + ' : le ticket du casse-tête y mène');
    ok(await page.evaluate(() => Boolean(document.querySelector('#avPanel > .ap-tk') && document.querySelector('#avPanel > .ap-bo') && document.querySelector('#avPanel > .ct-sapin'))), nom + ' : tout reste empilé dessous');
    await page.locator('#avPanel [data-bo]').click(); await page.waitForTimeout(3500);
    const o2 = await lire(page);
    ok(o2.t[1] === 'b:Ouvert:fait', nom + ' : booster ouvert, son ticket passe à « Ouvert » (' + o2.t[1] + ')');
    await page.evaluate(() => { avOpen(10); }); await page.waitForTimeout(1500); await page.evaluate(() => { avOpen(11); }); await page.waitForTimeout(3000);
    const o3 = await lire(page);
    ok(o3.t[1] === 'b:Ouvert:fait' && await page.evaluate(() => Boolean(document.querySelector('#avPanel [data-bo]'))), nom + ' : goutte rouverte, le ticket du booster reste « Ouvert » (' + o3.t[1] + ')');
    ok(!errs.length, nom + ' : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  // Une grille fausse n'arrête plus la série (13 décembre) : le ticket reste « À résoudre », puis « Série finie » une fois les trois grilles déposées.
  const sol = enigme.casse.solutionCasse('tampon'), ids = Object.keys(sol), faux = Object.assign({}, sol, { [ids[0]]: sol[ids[1]], [ids[1]]: sol[ids[0]] });
  le('2026-12-11T11:00:00+01:00');
  const dep = await post({ code: C, prenom: 'Camille', action: 'casse', grille: 'tampon', pose: faux });
  let v = await ouvrir(11, TEL), o = await lire(v.page);
  ok(dep.s === 200 && o.t[2] === 'c:À résoudre', 'première grille fausse : ticket encore « À résoudre » (' + dep.s + ' ' + o.t[2] + ')');
  await v.ctx.close();
  for (const g of ['clementines', 'calendrier']) await post({ code: C, prenom: 'Camille', action: 'casse', grille: g, pose: enigme.casse.solutionCasse(g) });
  v = await ouvrir(11, TEL); o = await lire(v.page);
  ok(o.t[2] === 'c:Série finie:fait', 'trois grilles déposées : ticket « Série finie » (' + o.t[2] + ')');
  // Repères des casse-tête sur le sapin : pastille par goutte arrivée (1er et 6 à résoudre, 11 fini), rien sur le 15 ni le 20, légende.
  const rep = await v.page.evaluate(() => ({ e: [1, 6, 11, 15, 20].map(n => { const r = document.querySelector('#avTree .dp[data-d="' + n + '"] .gt-rep'); return r ? r.dataset.e : '-'; }).join(' '), nb: document.querySelectorAll('#avTree .gt-rep').length, leg: (document.querySelector('.gt-leg') || {}).textContent || '', aria: document.querySelector('#avTree .dp[data-d="6"]').getAttribute('aria-label') }));
  ok(rep.e === 'af af ok - -' && rep.nb === 3, 'sapin : pastilles « à résoudre » sur le 1er et le 6, « fini » sur le 11, rien sur les gouttes à venir (' + rep.e + ')');
  ok(/à résoudre/.test(rep.leg) && /fini/.test(rep.leg) && /pharmadoku à résoudre/.test(rep.aria), 'sapin : légende sous l\'arbre et libellé de la goutte (' + rep.leg + ')');
  await v.page.evaluate(() => { document.getElementById('avPanel').innerHTML = ''; document.getElementById('avTree').scrollIntoView({ block: 'start' }); }); await v.page.waitForTimeout(400);
  await v.page.screenshot({ path: path.join(outDir, 'sapin-reperes.png') });
  await v.page.evaluate(() => avRedessine()); await v.page.waitForTimeout(400);
  ok(await v.page.evaluate(() => document.querySelectorAll('#avTree .gt-rep').length === 3 && document.querySelectorAll('.gt-leg').length === 1), 'sapin redessiné : pastilles reposées, une seule légende');
  await v.ctx.close();
  v = await ouvrir(24, TEL); o = await lire(v.page);
  ok(o.la && o.t.length === 3 && o.t[2] === 'x:À jouer', 'le 24 : surprise, booster et blind test « À jouer » (' + o.t.join(' ') + ')');
  ok(!v.errs.length && o.large, 'le 24 : ni erreur ni débordement ' + v.errs.join(' ; '));
  // Repères du blind test sur le sapin (demande du pharmacien, 17 décembre) : gouttes 21, 24 et 25, une fois arrivées.
  const bt = page => page.evaluate(() => ({ e: [21, 24, 25].map(n => { const r = document.querySelector('#avTree .dp[data-d="' + n + '"] .gt-rep.bt'); return r ? r.dataset.e || 'v' : '-'; }).join(' '), leg: document.querySelector('.gt-leg') ? document.querySelector('.gt-leg').textContent : '',
    a21: document.querySelector('#avTree .dp[data-d="21"]').getAttribute('aria-label'), deux: document.querySelectorAll('#avTree .dp[data-d="25"] .gt-rep').length, cote: (() => { const L = [...document.querySelectorAll('#avTree .dp[data-d="25"] .gt-rep')].map(x => [x.classList.contains('bt'), x.getBoundingClientRect().left]); const b = L.find(x => x[0]), c = L.find(x => !x[0]); return b && c ? b[1] < c[1] : null; })() }));
  let b = await bt(v.page);
  ok(b.e === 'af af -' && /Blind test à jouer/.test(b.leg) && !/Blind test fini/.test(b.leg), 'le 24, sapin : note rouge « à jouer » sur les gouttes 21 et 24, rien sur le 25 pas encore arrivé ; légende', b);
  ok(/blind test à jouer/.test(b.a21), 'le 24 : le libellé de la goutte 21 annonce le blind test à jouer', b.a21);
  await v.page.evaluate(() => document.querySelector('#avTree').parentNode.scrollIntoView()); await v.page.screenshot({ path: path.join(outDir, 'sapin-blind-24.png') });
  await v.ctx.close();
  // La séance du 21 jouée en entier : sa goutte passe au vert, celle du 24 reste rouge.
  await post({ code: C, prenom: 'Camille', action: 'sapin', jours: [21] });
  for (let i = 0; i < 10; i++) { await post({ code: C, prenom: 'Camille', action: 'blind', seance: 3, lancer: true }); simule += 4000; await post({ code: C, prenom: 'Camille', action: 'blind', seance: 3, rep: 0 }); }
  const et = await post({ code: C, prenom: 'Camille' });
  ok(JSON.stringify(et.j.blind) === '[23,24]', 'serveur : le champ « blind » ne garde que les séances pas finies (le 23, ajouté le 17 décembre, et le 24)', et.j.blind);
  v = await ouvrir(24, TEL); b = await bt(v.page);
  ok(b.e === 'ok af -' && /Blind test à jouer/.test(b.leg) && /Blind test fini/.test(b.leg) && /blind test fini/.test(b.a21), 'séance du 21 finie : note verte sur sa goutte, les deux lignes dans la légende', b);
  await v.ctx.close();
  v = await ouvrir(25, TEL); b = await bt(v.page); o = await lire(v.page);
  ok(b.e === 'ok af af' && b.deux === 2 && b.cote === true, 'le 25 : la goutte porte les deux repères, blind test à gauche, Pharmadoku à droite', b);
  ok(!v.errs.length && o.large, 'le 25 : ni erreur ni débordement ' + v.errs.join(' ; '));
  await v.page.evaluate(() => document.querySelector('#avTree').parentNode.scrollIntoView()); await v.page.screenshot({ path: path.join(outDir, 'sapin-blind-25.png') });
  await v.ctx.close();
  // Goutte du 25 pas encore ouverte (signalé par le pharmacien, 25 décembre) : le Pharmadoku est annoncé, la surprise « à ouvrir ».
  // Joueuse neuve, pour retrouver le panneau d'arrivée « Ouvrir la goutte du jour ».
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Sacha', action: 'profil', avatar: [2, 3, 4] });
  le('2026-12-25T10:00:00+01:00');
  {
    const ctx = await br.newContext({ ...TEL, reducedMotion: 'reduce' }); await ctx.addInitScript("const JOUR='2026-12-25';(" + INIT.toString().replace("prenom: 'Camille'", "prenom: 'Sacha'") + ")(" + simule + ")");
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non&noel=non#sapin'); await page.waitForTimeout(6000);
    o = await lire(page);
    const btn = await page.evaluate(() => { const b = document.querySelector('#avPanel > [data-av]'); return b ? b.textContent.trim() : ''; });
    ok(btn === 'Ouvrir la goutte du jour' && o.t.join(' ') === 's:À ouvrir c:Sous scellé x:À jouer', 'le 25, goutte pas ouverte : surprise « À ouvrir », Pharmadoku annoncé « Sous scellé », blind test (' + btn + ' / ' + o.t.join(' ') + ')');
    ok(o.large && o.hauts.every(a => a[3] - a[1] >= 44), 'le 25, goutte pas ouverte : ni débordement, tickets d\'au moins 44 px');
    await page.evaluate(() => document.querySelector('#avPanel > .gt').scrollIntoView({ block: 'start' })); await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, 'goutte-25-scellee.png') });
    await page.locator('.gt-t[data-gt="c"]').click(); await page.waitForTimeout(700);
    ok(await page.evaluate(() => { const r = document.querySelector('#avPanel > [data-av]').getBoundingClientRect(); return r.top > -40 && r.top < innerHeight * 0.7; }), 'le 25 : le ticket du Pharmadoku mène au bouton « Ouvrir la goutte du jour »');
    await page.evaluate(() => avOpen(25)); await page.waitForTimeout(6000);
    o = await lire(page);
    ok(o.t[0] === 's:Ouverte:fait' && o.t.includes('c:À résoudre') && await page.evaluate(() => Boolean(document.querySelector('#avPanel > .ct-sapin'))), 'le 25, goutte ouverte : le Pharmadoku est monté, ticket « À résoudre » (' + o.t.join(' ') + ')');
    ok(!errs.length, 'le 25 : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  v = await ouvrir(2, TEL); o = await lire(v.page);
  ok(!o.la, 'le 2 : un seul élément, pas de tickets');
  await v.ctx.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  await br.close(); server.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
