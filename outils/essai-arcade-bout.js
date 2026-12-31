// Salle d'arcade de bout en bout : vraie page, vrais serveurs (api/arcade.js, api/enigme.js), magasin simulé, horloge du serveur
// réglée par le banc (en-tête Date, lu par jeux-carrousel.js). Vérifie qu'aucune partie ne s'enregistre avant le 6 janvier 2027.
// Usage : ADMIN_CODE=… node outils/essai-arcade-bout.js <dépôt> <dossier des captures>. Codes et noms factices.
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
const enigme = require(path.join(repo, 'api/enigme.js')), arcade = require(path.join(repo, 'api/arcade.js')), votes = require(path.join(repo, 'api/votes.js'));
arcade.toutOuvert = true; // le calendrier des libérations a son banc : essai-arcade-lots.js
let simule = 0; enigme.maintenant = arcade.maintenant = votes.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const appels = [];
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); res.setHeader('Date', new Date(simule).toUTCString());
  if (u.pathname.startsWith('/api/')) {
    const f = { '/api/enigme': enigme, '/api/arcade': arcade, '/api/votes': votes }[u.pathname];
    if (!f) { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; if (u.pathname === '/api/arcade') appels.push(req.method + ' ' + c + ' ' + ((req.body && (req.body.action || (req.body.jeu ? 'score' : ''))) || '')); return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return f(req, res);
  }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
// L'appareil suit l'heure simulée ; le joueur est mémorisé comme le fait enigme.js.
const INIT = (t, jour) => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour })); };
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async (chemin, body) => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  le('2026-11-27T10:00:00+01:00'); await post('/api/enigme', { code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  const br = await chromium.launch();
  const ouvrir = async (iso, adresse) => {
    le(iso); appels.length = 0;
    const ctx = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await ctx.addInitScript('(' + INIT.toString() + ')(' + simule + ',"' + iso.slice(0, 10) + '")');
    const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + adresse + (adresse.includes('?') ? '&' : '?') + 'ouverture=non&rappel=non&noel=non#pharmacogames'); await page.waitForTimeout(5000);
    const vu = await page.evaluate(() => ({ salle: Boolean(document.querySelector('#ja-salle')), bornes: document.querySelectorAll('#ja-salle .it').length, affiche: Boolean(document.querySelector('.jc-une')), grille: Boolean(document.querySelector('#egGrid .eg-cell')), fichiers: performance.getEntriesByType('resource').filter(r => /\/arcade\//.test(r.name)).length }));
    return { ctx, page, errs, vu };
  };
  const depuisPage = (page, body) => page.evaluate(async b => { const r = await fetch('/api/arcade', b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : {}); return { s: r.status, j: await r.json() }; }, body);
  const SCORE = { code: C, prenom: 'Camille', jeu: 'bowling', score: 2500, niveau: 1, initiales: 'CAM', medaille: 2 }, PARTIE = { action: 'partie', code: C, prenom: 'Camille', jeu: 'bowling', score: 2500, niveau: 1, duree: 60, stats: { strikes: 3 } };

  // Avant l'annonce, à l'annonce, la veille de l'ouverture : la salle n'est pas posée, ses fichiers ne sont pas chargés, et le
  // serveur refuse tout, même demandé à la main depuis la page.
  for (const [iso, nom, affiche] of [['2026-12-27T12:00:00+01:00', 'le 27 décembre', false], ['2027-01-01T12:00:00+01:00', 'le 1er janvier', true], ['2027-01-05T23:58:00+01:00', 'le 5 janvier à 23 h 58', true]]) {
    const v = await ouvrir(iso, '/');
    ok(!v.vu.salle && v.vu.affiche === affiche && v.vu.grille && !v.vu.fichiers && !appels.length, nom + ' : pas de salle, ' + (affiche ? 'l\'annonce seule' : 'pas d\'annonce') + ', le calendrier du concours est là, aucun fichier ni appel de la salle (' + JSON.stringify(v.vu) + ' ' + appels.join(',') + ')');
    const a = await depuisPage(v.page), b = await depuisPage(v.page, SCORE), c = await depuisPage(v.page, PARTIE);
    ok([a, b, c].every(x => x.s === 403 && x.j.error === 'avenir') && !store.has('arcade.json'), nom + ' : lecture, score et partie demandés à la main refusés (403 avenir), rien d\'écrit (' + [a.s, b.s, c.s] + ')');
    ok(!v.errs.length, nom + ' : aucune erreur de page ' + v.errs.join(' ; '));
    if (affiche && nom === 'le 1er janvier') { await v.page.evaluate(() => { location.hash = ''; }); await v.page.waitForTimeout(600); const el = await v.page.$('.jc-une'); if (el) { await el.scrollIntoViewIfNeeded(); await v.page.screenshot({ path: path.join(outDir, 'annonce-1er.png') }); } }
    await v.ctx.close();
  }
  // Le 6 janvier : la salle se pose, lit le vrai serveur, et un score déposé y entre.
  const v = await ouvrir('2027-01-06T00:05:00+01:00', '/');
  ok(!v.vu.salle && v.vu.grille && !v.vu.fichiers, 'le 6 : la page Pharmacogames garde son calendrier, sans la salle');
  await v.page.click('.pm a[data-page="arcade"]'); await v.page.waitForSelector('#ja-salle', { timeout: 9000 }).catch(() => {}); await v.page.waitForTimeout(800);
  Object.assign(v.vu, await v.page.evaluate(() => ({ salle: Boolean(document.querySelector('#arcade #ja-salle')), bornes: document.querySelectorAll('#ja-salle .it').length })));
  ok(v.vu.salle && v.vu.bornes === arcade.salle.jeux.size + 1 && appels.includes('GET 200 '), 'le 6 janvier à 0 h 05 : la pastille mène à la page Arcade, salle posée, ' + v.vu.bornes + ' bornes (celles du serveur et la borne rétro), tableau lu au vrai serveur (' + appels.join(',') + ')');
  const p = await depuisPage(v.page, PARTIE), s = await depuisPage(v.page, SCORE), g = await depuisPage(v.page);
  ok(p.s === 200 && s.s === 200 && JSON.stringify(g.j.t.bowling) === '[["CAM",2500,1,2]]' && JSON.stringify(g.j.g) === '[["CAM",1,1]]', 'le 6 : partie et score acceptés, tableau et grand chelem servis (' + JSON.stringify(g.j) + ')');
  ok(!v.errs.length, 'le 6 : aucune erreur de page ' + v.errs.join(' ; '));
  const J = JSON.parse(store.get('enigme.json').body).camille;
  ok(J && !J.arcade && Object.keys(JSON.parse(store.get('arcade.json').body).j).join() === 'camille', 'le concours n\'est pas touché : la fiche du joueur ne porte rien de la salle, tout est dans arcade.json');
  await v.ctx.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  await br.close(); server.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
