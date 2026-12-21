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
// Banc des airs de Noël des grelots (action `noel` de /api/enigme, noel.js) : ADMIN_CODE=… node outils/essai-noel-airs.js "$PWD" <dossier>.
// Vrai serveur, vraie banque, magasin simulé, code d'équipe factice. Aucun titre ni mélodie n'est affiché.
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: 'Camille', action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-23T23:30:00+01:00'); let r = await post({ code: C, action: 'noel' });
  ok(r.s === 403 && r.j.error === 'avenir', 'le 23 au soir : refus « avenir »');
  le('2026-12-24T00:05:00+01:00'); r = await post({ action: 'noel' });
  ok(r.s === 401, 'sans code : refus');
  r = await post({ code: C, action: 'noel' });
  const L = r.j.noel || [];
  ok(r.s === 200 && L.length === 37, 'le 24 avec le code : les airs de Noël de la banque (' + L.length + ')');
  ok(L.every(a => Array.isArray(a.notes) && a.notes.length > 4 && a.tempo > 30 && Object.keys(a).every(k => ['notes', 'tempo', 'timbre'].includes(k))), 'chaque air : notes, tempo, timbre, rien d\'autre');
  ok(!/"t"\s*:|titre|[A-Za-zÀ-ÿ]{12,}/.test(JSON.stringify(L)), 'aucun titre dans la réponse');
  le('2026-12-25T23:50:00+01:00'); ok((await post({ code: C, action: 'noel' })).s === 200, 'le 25 au soir : servi');
  le('2026-12-26T00:10:00+01:00'); r = await post({ code: C, action: 'noel' }); ok(r.s === 403 && r.j.error === 'close', 'le 26 : refus « close »');
  // Page : un joueur identifié le 24 reçoit les airs, et la musique part au premier geste.
  le('2026-12-24T12:00:00+01:00');
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript("const JOUR='2026-12-24';(" + INIT.toString() + ")(" + simule + ")");
  const p = await ctx.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); const vus = []; p.on('request', q => { if (q.url().endsWith('/api/enigme') && /"action":"noel"/.test(q.postData() || '')) vus.push(1); });
  await p.goto(base + '/?ouverture=non&rappel=non'); await p.waitForSelector('.nl-ban'); await p.waitForTimeout(1200);
  ok(vus.length === 1, 'page du 24, joueur identifié : une lecture des airs (' + vus.length + ')');
  await p.mouse.click(200, 300); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => window.PharmacoNoelSon === true) && !err.length, 'la musique part au premier geste, sans erreur ' + err.join(' | '));
  await p.locator('.nl-ban .nl-son').click(); ok(await p.evaluate(() => window.PharmacoNoelSon === false), 'le bouton la coupe');
  await br.close(); server.close();
  const n = res.filter(Boolean).length; console.log(n + ' / ' + res.length + ' contrôles'); process.exit(n === res.length ? 0 : 1);
})();
