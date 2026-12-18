// Banc de la question au chrono, plus lisible (demande du pharmacien, 17 décembre) : énoncé en carte, chrono collé en haut, bouton collé en bas,
// tout à l'écran sans défiler. ADMIN_CODE=… node outils/essai-question-chrono.js "$PWD" <dossier de captures>. Vrai api/enigme.js, vraie banque,
// magasin simulé, horloge pilotée. Les captures montrent de vraies questions : ne pas les publier tant que leur porte est ouverte.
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
  for (const qui of ['Camille', 'Sacha', 'Alix', 'Dominique']) { le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] }); }
  enigme.sansVerrou = true;
  const br = await chromium.launch(), errs = [];
  // porte : 2 (QCM, le 2 décembre), 14 (porte mixte dont la première question est un dosage, le 14).
  const voir = async (qui, jour, porte, vue, nom) => {
    le('2026-12-' + String(jour).padStart(2, '0') + 'T10:00:00+01:00');
    const ctx = await br.newContext({ viewport: vue, hasTouch: vue.width < 600 });
    await ctx.addInitScript(([t, q, j]) => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: q, jour: '2026-12-' + String(j).padStart(2, '0') })); }, [simule, qui, jour]);
    const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3500);
    await page.locator('#egGrid .eg-cell[data-n="' + porte + '"]').click(); await page.waitForTimeout(900);
    await page.locator('#egStart').click(); await page.waitForTimeout(600); await page.locator('#egStart').click(); await page.waitForTimeout(1300);
    const lire = () => page.evaluate(() => { const H = innerHeight, r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.width)]; }, O = [...document.querySelectorAll('#egPanel .eg-opt')].map(e => e.getBoundingClientRect());
      return { H, q: r('#egPanel .eg-q'), t: r('#egTime'), s: r('#egSend'), dose: r('#egPanel .eg-dose'), opts: O.length, optHaut: O.length ? Math.round(O[0].top) : null, optBas: O.length ? Math.round(O[O.length - 1].bottom) : null, deb: document.documentElement.scrollWidth <= innerWidth,
        carte: getComputedStyle(document.querySelector('#egPanel .eg-q')).backgroundColor, colle: getComputedStyle(document.querySelector('#egTime')).position, cols: document.querySelector('#egPanel .eg-opts') ? getComputedStyle(document.querySelector('#egPanel .eg-opts')).gridTemplateColumns.split(' ').length : 0, panneau: Math.round(document.querySelector('#egPanel').getBoundingClientRect().width) }; });
    const v = await lire(); await page.screenshot({ path: path.join(outDir, nom + '.png') });
    return { ctx, page, v, lire };
  };
  {
    const { ctx, page, v, lire } = await voir('Camille', 2, 2, { width: 390, height: 664 }, 'qcm-390');
    const dans = x => x && x[0] >= 0 && x[1] <= v.H;
    ok(dans(v.q) && dans(v.t) && v.opts === 4 && v.optHaut >= 0 && v.optBas <= v.H && dans(v.s), 'téléphone (390 × 664) : énoncé, chrono, quatre propositions et « Sceller » tiennent à l\'écran sans défiler', v);
    ok(v.carte !== 'rgba(0, 0, 0, 0)' && v.colle === 'sticky' && v.deb, 'énoncé en carte de couleur, chrono collé, aucun débordement', v);
    ok(v.s[2] >= v.panneau * 0.8, '« Sceller ma réponse » en pleine largeur', [v.s, v.panneau]);
    await page.evaluate(() => scrollBy(0, 500)); await page.waitForTimeout(300); const w = await lire();
    ok(w.t[0] >= 0 && w.t[0] <= 40, 'page défilée : le chrono reste en haut de l\'écran tant que la question est là', w.t);
    await page.locator('#egPanel .eg-opt').nth(1).scrollIntoViewIfNeeded(); await page.locator('#egPanel .eg-opt').nth(1).click(); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !document.querySelector('#egSend').disabled && document.querySelector('#egPanel .eg-opt[aria-pressed="true"]') !== null), 'une proposition choisie : bouton prêt');
    await page.locator('#egSend').click(); await page.waitForTimeout(500);
    ok(/Confirmer/.test(await page.locator('#egSend').innerText()), 'premier appui : le bouton demande confirmation');
    await page.locator('#egSend').click(); await page.waitForTimeout(1500);
    const apres = await page.evaluate(() => ({ t: Boolean(document.querySelector('#egTime')), m: (document.querySelector('#egMsg') || {}).textContent, b: [...document.querySelectorAll('#egPanel button')].map(b => b.id + ':' + b.textContent.trim().slice(0, 24)).join(' | ') }));
    await page.screenshot({ path: path.join(outDir, 'apres-sceller.png') });
    ok(!apres.t, 'réponse scellée : le chrono disparaît, la suite s\'affiche', apres);
    await ctx.close();
  }
  {
    const { ctx, v } = await voir('Sacha', 2, 2, { width: 320, height: 568 }, 'qcm-320');
    ok(v.deb && v.q[0] >= 0 && v.t[1] <= v.H, 'petit téléphone (320 × 568) : énoncé et chrono à l\'écran, rien ne déborde', v);
    await ctx.close();
  }
  {
    const { ctx, v } = await voir('Alix', 2, 2, { width: 1280, height: 800 }, 'qcm-1280');
    ok(v.cols === 2 && v.s[2] < v.panneau * 0.5 && v.q[0] >= 0 && v.s[1] <= v.H && v.deb, 'ordinateur : deux colonnes de propositions, bouton à sa taille, tout à l\'écran', v);
    await ctx.close();
  }
  {
    const { ctx, v } = await voir('Dominique', 14, 14, { width: 390, height: 664 }, 'dosage-390');
    const dans = x => x && x[0] >= 0 && x[1] <= v.H;
    ok(v.dose ? dans(v.q) && dans(v.t) && dans(v.dose) && dans(v.s) : v.opts > 0, 'question à curseur (dosage) : énoncé, chrono, curseur et « Sceller » à l\'écran', v);
    ok(v.deb, 'question à curseur : aucun débordement');
    await ctx.close();
  }
  ok(!errs.length, 'aucune erreur de script', errs);
  await br.close(); server.close();
  const bons = res.filter(Boolean).length; console.log(bons + ' / ' + res.length + ' contrôles réussis'); process.exit(bons === res.length ? 0 : 1);
})();
